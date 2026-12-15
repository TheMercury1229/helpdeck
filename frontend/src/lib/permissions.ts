import { createAccessControl } from "better-auth/plugins/access";
import {
  defaultStatements,
  memberAc,
  ownerAc,
} from "better-auth/plugins/organization/access";

export const ac = createAccessControl(defaultStatements);

export const owner = ac.newRole(ownerAc.statements);
export const member = ac.newRole(memberAc.statements);

export type OrgRole = "owner" | "member";
