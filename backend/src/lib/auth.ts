import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { APIError } from "better-auth/api";
import { organization } from "better-auth/plugins";
import { asc, eq } from "drizzle-orm";
import crypto from "node:crypto";
import ENV_VARS from "../config/env.config.js";
import db from "../db/db.js";
import { member } from "../db/schemas/auth.schema.js";
import { sendOrganizationInvitationEmail } from "./email.js";
import { getAuthTrustedOrigins } from "./origins.js";
import {
    ac,
    isAllowedOrgRole,
    member as memberRole,
    owner,
} from "./permissions.js";

function buildDefaultOrgSlug(displayName: string): string {
    const slugBase =
        displayName
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/^-+|-+$/g, "") || "org";
    const suffix = crypto.randomBytes(4).toString("hex");
    return `${slugBase}-${suffix}`;
}

export const auth = betterAuth({
    database: drizzleAdapter(db, {
        provider: "pg",
    }),
    emailAndPassword: {
        enabled: true,
    },
    user: {
        deleteUser: {
            enabled: true,
        },
    },
    socialProviders: {
        google: {
            clientId: ENV_VARS.GOOGLE_CLIENT_ID as string,
            clientSecret: ENV_VARS.GOOGLE_CLIENT_SECRET as string,
        },
    },
    trustedOrigins: getAuthTrustedOrigins(),
    advanced: {
        trustedProxyHeaders: true,
    },
    databaseHooks: {
        user: {
            create: {
                after: async (createdUser) => {
                    const displayName =
                        createdUser.name?.trim() ||
                        createdUser.email?.split("@")[0]?.trim() ||
                        "User";
                    const name = `${displayName}'s org`;
                    const slug = buildDefaultOrgSlug(displayName);

                    try {
                        await auth.api.createOrganization({
                            body: {
                                name,
                                slug,
                                userId: createdUser.id,
                            },
                        });
                    } catch (error) {
                        console.error(
                            "Failed to create default organization for user:",
                            createdUser.id,
                            error,
                        );
                    }
                },
            },
        },
        session: {
            create: {
                before: async (createdSession) => {
                    if (createdSession.activeOrganizationId) {
                        return;
                    }

                    const [membership] = await db
                        .select({ organizationId: member.organizationId })
                        .from(member)
                        .where(eq(member.userId, createdSession.userId))
                        .orderBy(asc(member.createdAt))
                        .limit(1);

                    if (!membership) {
                        return;
                    }

                    return {
                        data: {
                            ...createdSession,
                            activeOrganizationId: membership.organizationId,
                        },
                    };
                },
            },
        },
    },
    plugins: [
        organization({
            ac,
            roles: {
                owner,
                member: memberRole,
            },
            creatorRole: "owner",
            async sendInvitationEmail(data) {
                const clientUrl = (
                    ENV_VARS.CLIENT_URL || "http://localhost:3000"
                ).replace(/\/+$/, "");
                const inviteLink = `${clientUrl}/accept-invitation/${data.id}`;
                console.log(
                    `[Org Invitation] Email: ${data.email} | Org: ${data.organization.name} | Invite Link: ${inviteLink}`,
                );

                try {
                    await sendOrganizationInvitationEmail({
                        toEmail: data.email,
                        invitedByName: data.inviter.user.name,
                        invitedByEmail: data.inviter.user.email,
                        organizationName: data.organization.name,
                        role: data.role,
                        inviteLink,
                        expiresAt: data.invitation.expiresAt,
                    });
                } catch (error) {
                    console.error(
                        "Failed to send organization invitation email:",
                        error,
                    );
                    throw error;
                }
            },
            organizationHooks: {
                beforeAddMember: async ({ member: newMember }) => {
                    if (!isAllowedOrgRole(newMember.role)) {
                        throw new APIError("BAD_REQUEST", {
                            message:
                                "Only 'owner' and 'member' roles are supported.",
                        });
                    }
                },
                beforeUpdateMemberRole: async ({ newRole }) => {
                    if (!isAllowedOrgRole(newRole)) {
                        throw new APIError("BAD_REQUEST", {
                            message:
                                "Only 'owner' and 'member' roles are supported.",
                        });
                    }
                },
                beforeCreateInvitation: async ({ invitation }) => {
                    if (invitation.role !== "member") {
                        throw new APIError("BAD_REQUEST", {
                            message: "Invitations can only assign the 'member' role.",
                        });
                    }
                },
            },
        }),
    ],
});