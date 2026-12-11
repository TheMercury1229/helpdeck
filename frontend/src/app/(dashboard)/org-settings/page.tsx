import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { requireUser } from "@/features/auth/lib/auth-guards";
import { OrgSettings } from "@/features/organization/components/org-settings";
import {
  type ActiveOrgDetails,
  isOrgOwnerRole,
} from "@/features/organization/lib/utils";
import { authClient } from "@/lib/auth-client";

export default async function OrgSettingsPage() {
  const [{ user }, requestHeaders] = await Promise.all([
    requireUser(),
    headers(),
  ]);

  const cookie = requestHeaders.get("cookie") ?? "";
  const fetchOptions = cookie ? { headers: { cookie } } : undefined;

  const { data: activeOrganization } = await authClient.organization
    .getFullOrganization({ fetchOptions })
    .catch(() => ({ data: null }));

  const org = activeOrganization as ActiveOrgDetails | null;
  if (!org) {
    redirect("/home");
  }

  const currentMember = org.members?.find(
    (member) => member.userId === user.id,
  );
  if (!isOrgOwnerRole(currentMember?.role)) {
    redirect("/home");
  }

  return <OrgSettings initialOrganization={org} currentUserId={user.id} />;
}
