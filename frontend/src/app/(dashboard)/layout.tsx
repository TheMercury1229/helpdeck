import { cookies, headers } from "next/headers";
import type * as React from "react";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { requireUser } from "@/features/auth/lib/auth-guards";
import { AppSidebar } from "@/features/dashboard/components/app-sidebar";
import { DashboardHeader } from "@/features/dashboard/components/dashboard-header";
import type {
  ActiveOrgDetails,
  OrgSummary,
} from "@/features/organization/lib/utils";
import { authClient } from "@/lib/auth-client";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [{ user }, cookieStore, requestHeaders] = await Promise.all([
    requireUser(),
    cookies(),
    headers(),
  ]);

  const cookie = requestHeaders.get("cookie") ?? "";
  const fetchOptions = cookie ? { headers: { cookie } } : undefined;

  const [orgsResult, activeOrgResult] = await Promise.all([
    authClient.organization
      .list({ fetchOptions })
      .catch(() => ({ data: null })),
    authClient.organization
      .getFullOrganization({ fetchOptions })
      .catch(() => ({ data: null })),
  ]);

  const defaultOpen = cookieStore.get("sidebar_state")?.value !== "false";

  return (
    <SidebarProvider defaultOpen={defaultOpen}>
      <AppSidebar
        userId={user.id}
        initialOrganizations={(orgsResult.data as OrgSummary[] | null) ?? []}
        initialActiveOrganization={
          (activeOrgResult.data as ActiveOrgDetails | null) ?? null
        }
      />
      <SidebarInset>
        <DashboardHeader
          user={{
            name: user.name,
            email: user.email,
            image: user.image,
          }}
        />
        <div className="flex flex-1 flex-col gap-6 p-6">{children}</div>
      </SidebarInset>
    </SidebarProvider>
  );
}
