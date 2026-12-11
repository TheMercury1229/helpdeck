"use client";

import {
  LayoutDashboardIcon,
  LayoutGridIcon,
  Settings2Icon,
  SettingsIcon,
  TicketIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Logo } from "@/components/logo";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  SidebarSeparator,
  useSidebar,
} from "@/components/ui/sidebar";
import { OrgSwitcher } from "@/features/organization/components/org-switcher";
import {
  type ActiveOrgDetails,
  isOrgOwnerRole,
  type OrgSummary,
} from "@/features/organization/lib/utils";
import { authClient } from "@/lib/auth-client";
import { cn } from "@/lib/utils";

const MAIN_NAV_ITEMS = [
  {
    title: "Dashboard",
    url: "/home",
    icon: LayoutDashboardIcon,
  },
  {
    title: "Apps",
    url: "/workspace",
    icon: LayoutGridIcon,
  },
  {
    title: "Tickets",
    url: "/ticket",
    icon: TicketIcon,
  },
] as const;

const SETTINGS_NAV_ITEMS = [
  {
    title: "Settings",
    url: "/settings",
    icon: SettingsIcon,
  },
] as const;

export function AppSidebar({
  userId,
  initialOrganizations,
  initialActiveOrganization,
}: {
  userId: string;
  initialOrganizations: OrgSummary[];
  initialActiveOrganization: ActiveOrgDetails | null;
}) {
  const pathname = usePathname();
  const { state, isMobile } = useSidebar();
  const isCollapsed = state === "collapsed" && !isMobile;

  const { data: activeOrgData } = authClient.useActiveOrganization();
  const activeOrg =
    (activeOrgData as ActiveOrgDetails | null | undefined) ??
    initialActiveOrganization;

  const currentMember = activeOrg?.members?.find(
    (member) => member.userId === userId,
  );
  const canManageOrg = isOrgOwnerRole(currentMember?.role);

  const isItemActive = (url: string) =>
    pathname === url || pathname.startsWith(`${url}/`);

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="h-14 shrink-0 justify-center border-b border-sidebar-border p-2">
        <Link
          href="/home"
          className={cn(
            "flex h-9 items-center overflow-hidden rounded-md outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring",
            isCollapsed ? "justify-center px-0" : "px-2",
          )}
        >
          <Logo variant={isCollapsed ? "icon" : "full"} size="sm" />
        </Link>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              {MAIN_NAV_ITEMS.map((item) => (
                <SidebarMenuItem key={item.url}>
                  <SidebarMenuButton
                    asChild
                    isActive={isItemActive(item.url)}
                    tooltip={item.title}
                  >
                    <Link href={item.url}>
                      <item.icon />
                      <span>{item.title}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <SidebarSeparator />

        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              {SETTINGS_NAV_ITEMS.map((item) => (
                <SidebarMenuItem key={item.url}>
                  <SidebarMenuButton
                    asChild
                    isActive={isItemActive(item.url)}
                    tooltip={item.title}
                  >
                    <Link href={item.url}>
                      <item.icon />
                      <span>{item.title}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
              {canManageOrg && (
                <SidebarMenuItem>
                  <SidebarMenuButton
                    asChild
                    isActive={isItemActive("/org-settings")}
                    tooltip="Org Settings"
                  >
                    <Link href="/org-settings">
                      <Settings2Icon />
                      <span>Org Settings</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              )}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="border-t border-sidebar-border p-2">
        <OrgSwitcher
          initialOrganizations={initialOrganizations}
          initialActiveOrganization={activeOrg}
        />
      </SidebarFooter>

      <SidebarRail />
    </Sidebar>
  );
}
