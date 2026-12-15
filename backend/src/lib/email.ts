import { BrevoClient } from "@getbrevo/brevo";
import ENV_VARS from "../config/env.config.js";
import { renderOrgInvitationEmailTemplate } from "./email-templates.js";

let brevoClient: BrevoClient | null = null;

function getBrevoClient(): BrevoClient {
    if (!ENV_VARS.BREVO_API_KEY) {
        throw new Error("BREVO_API_KEY is not configured.");
    }

    if (!brevoClient) {
        brevoClient = new BrevoClient({
            apiKey: ENV_VARS.BREVO_API_KEY,
        });
    }

    return brevoClient;
}

export async function sendOrganizationInvitationEmail(params: {
    toEmail: string;
    invitedByName: string;
    invitedByEmail: string;
    organizationName: string;
    role: string;
    inviteLink: string;
    expiresAt?: Date | string;
}): Promise<void> {
    if (!ENV_VARS.BREVO_SENDER_EMAIL) {
        throw new Error("BREVO_SENDER_EMAIL is not configured.");
    }

    const brevo = getBrevoClient();
    const { subject, htmlContent, textContent } =
        renderOrgInvitationEmailTemplate({
            organizationName: params.organizationName,
            invitedByName: params.invitedByName,
            invitedByEmail: params.invitedByEmail,
            role: params.role,
            inviteLink: params.inviteLink,
            expiresAt: params.expiresAt,
        });

    await brevo.transactionalEmails.sendTransacEmail({
        sender: {
            email: ENV_VARS.BREVO_SENDER_EMAIL,
            name: ENV_VARS.BREVO_SENDER_NAME || "HelpDeck",
        },
        to: [{ email: params.toEmail }],
        subject,
        htmlContent,
        textContent,
        tags: ["organization-invitation"],
    });
}
