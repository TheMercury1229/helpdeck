import { createAccessControl } from "better-auth/plugins/access";
import {
    defaultStatements,
    memberAc,
    ownerAc,
} from "better-auth/plugins/organization/access";

export const ac = createAccessControl(defaultStatements);

export const owner = ac.newRole(ownerAc.statements);
export const member = ac.newRole(memberAc.statements);

export const ALLOWED_ORG_ROLES = new Set(["owner", "member"]);

export function isAllowedOrgRole(role: string | string[]): boolean {
    const roles = (Array.isArray(role) ? role : [role])
        .flatMap((entry) => entry.split(","))
        .map((entry) => entry.trim())
        .filter(Boolean);

    return (
        roles.length > 0 &&
        roles.every((entry) => ALLOWED_ORG_ROLES.has(entry))
    );
}
