"use client";

import { CheckIcon, ChevronsUpDownIcon, PlusCircleIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";
import { Spinner } from "@/components/ui/spinner";
import { CreateOrgDialog } from "@/features/organization/components/create-org-dialog";
import { OrgAvatar } from "@/features/organization/components/org-avatar";
import type { OrgSummary } from "@/features/organization/lib/utils";
import { authClient } from "@/lib/auth-client";

export function OrgSwitcher({
  initialOrganizations,
  initialActiveOrganization,
}: {
  initialOrganizations: OrgSummary[];
  initialActiveOrganization: OrgSummary | null;
}) {
  const router = useRouter();
  const { isMobile } = useSidebar();
  const [createOpen, setCreateOpen] = useState(false);
  const [switchingOrgId, setSwitchingOrgId] = useState<string | null>(null);

  const { data: listData } = authClient.useListOrganizations();
  const { data: activeData } = authClient.useActiveOrganization();

  const organizations: OrgSummary[] = listData ?? initialOrganizations;
  const activeOrg: OrgSummary | null = activeData ?? initialActiveOrganization;

  async function handleSelectOrg(org: OrgSummary) {
    if (switchingOrgId || org.id === activeOrg?.id) {
      return;
    }

    setSwitchingOrgId(org.id);
    try {
      const { error } = await authClient.organization.setActive({
        organizationId: org.id,
      });

      if (error) {
        toast.error(error.message ?? "Failed to switch organisation.");
        return;
      }

      toast.success(`Switched to ${org.name}.`);
      router.refresh();
    } finally {
      setSwitchingOrgId(null);
    }
  }

  return (
    <>
      <SidebarMenu>
        <SidebarMenuItem>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <SidebarMenuButton
                size="lg"
                tooltip={activeOrg?.name ?? "Select organisation"}
                aria-label="Switch organisation"
                className="data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground"
              >
                <OrgAvatar
                  name={activeOrg?.name}
                  logo={activeOrg?.logo}
                  size="default"
                  className="shrink-0"
                />
                <div className="grid flex-1 text-left text-sm leading-tight">
                  <span className="truncate font-medium">
                    {activeOrg?.name ?? "No organisation"}
                  </span>
                  <span className="truncate text-xs text-muted-foreground">
                    {activeOrg ? `/${activeOrg.slug}` : "Create or select one"}
                  </span>
                </div>
                {switchingOrgId ? (
                  <Spinner className="ml-auto" />
                ) : (
                  <ChevronsUpDownIcon className="ml-auto" />
                )}
              </SidebarMenuButton>
            </DropdownMenuTrigger>

            <DropdownMenuContent
              className="w-(--radix-dropdown-menu-trigger-width) min-w-60 rounded-lg"
              side={isMobile ? "bottom" : "right"}
              align="end"
              sideOffset={6}
            >
              <DropdownMenuGroup>
                <DropdownMenuLabel>Organisations</DropdownMenuLabel>
                {organizations.length === 0 ? (
                  <DropdownMenuItem disabled>
                    No organisations yet
                  </DropdownMenuItem>
                ) : (
                  organizations.map((org) => {
                    const isActive = org.id === activeOrg?.id;
                    const isSwitchingThis = switchingOrgId === org.id;

                    return (
                      <DropdownMenuItem
                        key={org.id}
                        disabled={Boolean(switchingOrgId)}
                        onSelect={() => {
                          void handleSelectOrg(org);
                        }}
                        className="gap-2 p-2"
                      >
                        <OrgAvatar
                          name={org.name}
                          logo={org.logo}
                          size="sm"
                          className="shrink-0"
                        />
                        <span className="flex-1 truncate font-medium">
                          {org.name}
                        </span>
                        {isSwitchingThis ? (
                          <Spinner className="ml-auto" />
                        ) : isActive ? (
                          <CheckIcon className="ml-auto text-primary" />
                        ) : null}
                      </DropdownMenuItem>
                    );
                  })
                )}
              </DropdownMenuGroup>

              <DropdownMenuSeparator />

              <DropdownMenuGroup>
                <DropdownMenuItem
                  onSelect={() => setCreateOpen(true)}
                  className="gap-2 p-2"
                >
                  <PlusCircleIcon />
                  <span>New organisation</span>
                </DropdownMenuItem>
              </DropdownMenuGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        </SidebarMenuItem>
      </SidebarMenu>

      <CreateOrgDialog open={createOpen} onOpenChange={setCreateOpen} />
    </>
  );
}
