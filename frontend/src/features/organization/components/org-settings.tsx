"use client";

import { Building2Icon, UsersIcon } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { OrgMembersSection } from "@/features/organization/components/org-members-section";
import { OrgProfileSection } from "@/features/organization/components/org-profile-section";
import type { ActiveOrgDetails } from "@/features/organization/lib/utils";
import { authClient } from "@/lib/auth-client";

export function OrgSettings({
  initialOrganization,
  currentUserId,
}: {
  initialOrganization: ActiveOrgDetails;
  currentUserId: string;
}) {
  const { data: activeData } = authClient.useActiveOrganization();
  const organization: ActiveOrgDetails =
    (activeData as ActiveOrgDetails | null | undefined) ?? initialOrganization;

  return (
    <div className="flex w-full max-w-3xl flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">
          Organisation Settings
        </h1>
        <p className="text-sm text-muted-foreground">
          Manage your organisation profile, members, and access roles.
        </p>
      </div>

      <Tabs defaultValue="profile" className="gap-6">
        <TabsList className="rounded-full">
          <TabsTrigger value="profile" className="rounded-full px-3">
            <Building2Icon />
            Organisation Profile
          </TabsTrigger>
          <TabsTrigger value="members" className="rounded-full px-3">
            <UsersIcon />
            Members &amp; Invitations
          </TabsTrigger>
        </TabsList>

        <TabsContent value="profile">
          <OrgProfileSection organization={organization} />
        </TabsContent>

        <TabsContent value="members">
          <OrgMembersSection
            organization={organization}
            currentUserId={currentUserId}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}
