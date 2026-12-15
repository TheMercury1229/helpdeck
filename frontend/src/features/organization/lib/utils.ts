import type { OrgRole } from "@/lib/permissions";

export interface OrgSummary {
  id: string;
  name: string;
  slug: string;
  logo?: string | null;
  createdAt?: Date | string;
}

export interface OrgMemberRecord {
  id: string;
  organizationId: string;
  userId: string;
  role: string;
  createdAt: Date | string;
  user: {
    id: string;
    name: string;
    email: string;
    image?: string | null;
  };
}

export interface OrgInvitationRecord {
  id: string;
  organizationId: string;
  email: string;
  role?: string | null;
  status: string;
  expiresAt: Date | string;
  createdAt: Date | string;
  inviterId: string;
}

export interface InvitationDetailsRecord extends OrgInvitationRecord {
  organizationName: string;
  organizationSlug: string;
  inviterEmail: string;
}

export interface ActiveOrgDetails extends OrgSummary {
  members: OrgMemberRecord[];
  invitations?: OrgInvitationRecord[];
}

export function parseRoleList(role?: string | null): string[] {
  if (!role) {
    return [];
  }

  return role
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);
}

export function isOrgOwnerRole(role?: string | null): boolean {
  return parseRoleList(role).includes("owner");
}

export function getPrimaryOrgRole(role?: string | null): OrgRole {
  return isOrgOwnerRole(role) ? "owner" : "member";
}

export function formatOrgRoleLabel(role?: string | null): string {
  return isOrgOwnerRole(role) ? "Owner" : "Member";
}

export function buildOrgSlug(name: string): string {
  const base =
    name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "org";
  const suffix = Math.random().toString(36).slice(2, 8);
  return `${base}-${suffix}`;
}

export function parseInviteEmails(raw: string): string[] {
  const tokens = raw
    .split(/[\s,;]+/)
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);

  return Array.from(new Set(tokens));
}
