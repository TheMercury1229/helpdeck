"use client";

import { ShieldIcon, UserIcon } from "lucide-react";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DangerZoneSection } from "@/features/settings/components/danger-zone-section";
import { PasswordSection } from "@/features/settings/components/password-section";
import {
  ProfileSection,
  type SettingsUser,
} from "@/features/settings/components/profile-section";
import {
  type SessionRecord,
  SessionsSection,
} from "@/features/settings/components/sessions-section";

export function AccountSettings({
  user,
  hasCredentialAccount,
  initialSessions,
  currentSessionToken,
}: {
  user: SettingsUser;
  hasCredentialAccount: boolean;
  initialSessions: SessionRecord[];
  currentSessionToken: string;
}) {
  return (
    <div className="flex w-full max-w-2xl flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">
          Account Settings
        </h1>
        <p className="text-sm text-muted-foreground">
          Manage your personal details, security credentials, and active
          sessions.
        </p>
      </div>

      <Tabs defaultValue="profile" className="gap-6">
        <TabsList className="rounded-full">
          <TabsTrigger value="profile" className="rounded-full px-3">
            <UserIcon />
            Profile Settings
          </TabsTrigger>
          <TabsTrigger value="sessions" className="rounded-full px-3">
            <ShieldIcon />
            Active Sessions
          </TabsTrigger>
        </TabsList>

        <TabsContent value="profile" className="flex flex-col gap-8">
          <ProfileSection user={user} />
          <Separator />
          <PasswordSection hasCredentialAccount={hasCredentialAccount} />
          <Separator />
          <DangerZoneSection hasCredentialAccount={hasCredentialAccount} />
        </TabsContent>

        <TabsContent value="sessions">
          <SessionsSection
            initialSessions={initialSessions}
            currentSessionToken={currentSessionToken}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}
