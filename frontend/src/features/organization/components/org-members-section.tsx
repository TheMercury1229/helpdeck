"use client";

import { format } from "date-fns";
import { Trash2Icon, UsersIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  type ActiveOrgDetails,
  getPrimaryOrgRole,
  isOrgOwnerRole,
  type OrgMemberRecord,
} from "@/features/organization/lib/utils";
import { getUserInitials } from "@/features/settings/lib/utils";
import { authClient } from "@/lib/auth-client";
import type { OrgRole } from "@/lib/permissions";

export function OrgMembersSection({
  organization,
  currentUserId,
}: {
  organization: ActiveOrgDetails;
  currentUserId: string;
}) {
  const router = useRouter();
  const [updatingMemberId, setUpdatingMemberId] = useState<string | null>(null);
  const [memberToRemove, setMemberToRemove] = useState<OrgMemberRecord | null>(
    null,
  );
  const [isRemoving, setIsRemoving] = useState(false);

  const members = organization.members ?? [];
  const ownerCount = members.filter((m) => isOrgOwnerRole(m.role)).length;

  async function handleRoleChange(member: OrgMemberRecord, nextRole: OrgRole) {
    const currentRole = getPrimaryOrgRole(member.role);
    if (currentRole === nextRole || updatingMemberId) {
      return;
    }

    setUpdatingMemberId(member.id);
    try {
      const { error } = await authClient.organization.updateMemberRole({
        organizationId: organization.id,
        memberId: member.id,
        role: nextRole,
      });

      if (error) {
        toast.error(error.message ?? "Failed to update member role.");
        return;
      }

      toast.success(
        `Updated ${member.user.name}'s role to ${nextRole === "owner" ? "Owner" : "Member"}.`,
      );
      router.refresh();
    } finally {
      setUpdatingMemberId(null);
    }
  }

  async function handleConfirmRemove() {
    if (!memberToRemove || isRemoving) {
      return;
    }

    setIsRemoving(true);
    try {
      const { error } = await authClient.organization.removeMember({
        organizationId: organization.id,
        memberIdOrEmail: memberToRemove.id,
      });

      if (error) {
        toast.error(error.message ?? "Failed to remove member.");
        return;
      }

      toast.success(
        `Removed ${memberToRemove.user.name} from the organisation.`,
      );
      setMemberToRemove(null);
      router.refresh();
    } finally {
      setIsRemoving(false);
    }
  }

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle>Members &amp; Access</CardTitle>
          <CardDescription>
            Manage who belongs to {organization.name} and their role (Owner or
            Member).
          </CardDescription>
        </CardHeader>

        <CardContent>
          {members.length === 0 ? (
            <Empty>
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <UsersIcon />
                </EmptyMedia>
                <EmptyTitle>No members found</EmptyTitle>
                <EmptyDescription>
                  Members belonging to this organisation will appear here.
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Member</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Joined</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {members.map((member) => {
                  const primaryRole = getPrimaryOrgRole(member.role);
                  const isSelf = member.userId === currentUserId;
                  const isSoleOwner =
                    primaryRole === "owner" && ownerCount <= 1;
                  const isUpdatingThis = updatingMemberId === member.id;

                  return (
                    <TableRow key={member.id}>
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <Avatar size="default">
                            <AvatarImage
                              src={member.user.image ?? undefined}
                              alt={member.user.name}
                            />
                            <AvatarFallback>
                              {getUserInitials(
                                member.user.name,
                                member.user.email,
                              )}
                            </AvatarFallback>
                          </Avatar>
                          <div className="flex min-w-0 flex-col">
                            <div className="flex items-center gap-2">
                              <span className="truncate font-medium">
                                {member.user.name}
                              </span>
                              {isSelf && <Badge variant="secondary">You</Badge>}
                            </div>
                            <span className="truncate text-xs text-muted-foreground">
                              {member.user.email}
                            </span>
                          </div>
                        </div>
                      </TableCell>

                      <TableCell>
                        <Select
                          value={primaryRole}
                          disabled={isSoleOwner || isUpdatingThis}
                          onValueChange={(value) => {
                            void handleRoleChange(member, value as OrgRole);
                          }}
                        >
                          <SelectTrigger
                            size="sm"
                            aria-label={`Role for ${member.user.name}`}
                            className="w-28"
                          >
                            {isUpdatingThis ? <Spinner /> : <SelectValue />}
                          </SelectTrigger>
                          <SelectContent>
                            <SelectGroup>
                              <SelectItem value="owner">Owner</SelectItem>
                              <SelectItem value="member">Member</SelectItem>
                            </SelectGroup>
                          </SelectContent>
                        </Select>
                      </TableCell>

                      <TableCell className="text-muted-foreground">
                        {format(new Date(member.createdAt), "MMM d, yyyy")}
                      </TableCell>

                      <TableCell className="text-right">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          disabled={isSoleOwner || isSelf}
                          aria-label={`Remove ${member.user.name}`}
                          onClick={() => setMemberToRemove(member)}
                        >
                          <Trash2Icon />
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <AlertDialog
        open={Boolean(memberToRemove)}
        onOpenChange={(open) => {
          if (!open && !isRemoving) {
            setMemberToRemove(null);
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove member?</AlertDialogTitle>
            <AlertDialogDescription>
              {memberToRemove
                ? `${memberToRemove.user.name} (${memberToRemove.user.email}) will lose access to ${organization.name}.`
                : ""}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isRemoving}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={isRemoving}
              onClick={(event) => {
                event.preventDefault();
                void handleConfirmRemove();
              }}
            >
              {isRemoving && <Spinner data-icon="inline-start" />}
              {isRemoving ? "Removing..." : "Remove member"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
