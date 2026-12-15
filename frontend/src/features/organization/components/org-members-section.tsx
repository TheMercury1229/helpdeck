"use client";

import { format } from "date-fns";
import {
  MailIcon,
  RotateCwIcon,
  SearchIcon,
  Trash2Icon,
  UserPlusIcon,
  UsersIcon,
  XIcon,
} from "lucide-react";
import { useMemo, useState } from "react";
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
import { Card, CardContent } from "@/components/ui/card";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group";
import { Spinner } from "@/components/ui/spinner";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { InviteMembersDialog } from "@/features/organization/components/invite-members-dialog";
import {
  useCancelInvitationMutation,
  useOrgInvitationsQuery,
  useOrgMembersQuery,
  useRemoveMemberMutation,
  useResendInvitationMutation,
} from "@/features/organization/hooks/use-org-queries";
import {
  type ActiveOrgDetails,
  formatOrgRoleLabel,
  isOrgOwnerRole,
  type OrgInvitationRecord,
  type OrgMemberRecord,
} from "@/features/organization/lib/utils";
import { getUserInitials } from "@/features/settings/lib/utils";

export function OrgMembersSection({
  organization,
  currentUserId,
}: {
  organization: ActiveOrgDetails;
  currentUserId: string;
}) {
  const [subTab, setSubTab] = useState<"members" | "invitations">("members");
  const [searchQuery, setSearchQuery] = useState("");
  const [inviteOpen, setInviteOpen] = useState(false);
  const [memberToRemove, setMemberToRemove] = useState<OrgMemberRecord | null>(
    null,
  );
  const [invitationToCancel, setInvitationToCancel] =
    useState<OrgInvitationRecord | null>(null);
  const [resendingInvitationId, setResendingInvitationId] = useState<
    string | null
  >(null);

  const membersQuery = useOrgMembersQuery({
    organizationId: organization.id,
    initialMembers: organization.members ?? [],
  });

  const members = membersQuery.data ?? [];
  const currentMembership = members.find(
    (member) => member.userId === currentUserId,
  );
  const isAdmin = isOrgOwnerRole(currentMembership?.role);

  const invitationsQuery = useOrgInvitationsQuery({
    organizationId: organization.id,
    initialInvitations: organization.invitations ?? [],
    enabled: isAdmin,
  });

  const removeMemberMutation = useRemoveMemberMutation(organization.id);
  const cancelInvitationMutation = useCancelInvitationMutation(organization.id);
  const resendInvitationMutation = useResendInvitationMutation(organization.id);

  const invitations = invitationsQuery.data ?? [];
  const pendingInvitations = useMemo(
    () => invitations.filter((invitation) => invitation.status === "pending"),
    [invitations],
  );

  const ownerCount = useMemo(
    () => members.filter((member) => isOrgOwnerRole(member.role)).length,
    [members],
  );

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredMembers = useMemo(() => {
    if (!normalizedQuery) {
      return members;
    }

    return members.filter(
      (member) =>
        member.user.name.toLowerCase().includes(normalizedQuery) ||
        member.user.email.toLowerCase().includes(normalizedQuery),
    );
  }, [members, normalizedQuery]);

  const filteredInvitations = useMemo(() => {
    if (!normalizedQuery) {
      return pendingInvitations;
    }

    return pendingInvitations.filter((invitation) =>
      invitation.email.toLowerCase().includes(normalizedQuery),
    );
  }, [pendingInvitations, normalizedQuery]);

  async function handleConfirmRemove() {
    if (!memberToRemove || removeMemberMutation.isPending) {
      return;
    }

    await removeMemberMutation.mutateAsync(memberToRemove);
    setMemberToRemove(null);
  }

  async function handleConfirmCancelInvitation() {
    if (!invitationToCancel || cancelInvitationMutation.isPending) {
      return;
    }

    await cancelInvitationMutation.mutateAsync(invitationToCancel.id);
    setInvitationToCancel(null);
  }

  async function handleResendInvitation(invitation: OrgInvitationRecord) {
    if (resendingInvitationId) {
      return;
    }

    setResendingInvitationId(invitation.id);
    try {
      await resendInvitationMutation.mutateAsync({
        email: invitation.email,
      });
    } finally {
      setResendingInvitationId(null);
    }
  }

  return (
    <>
      <Tabs
        value={subTab}
        onValueChange={(value) => setSubTab(value as "members" | "invitations")}
        className="flex flex-col gap-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <TabsList className="rounded-full">
            <TabsTrigger value="members" className="rounded-full px-3">
              <UsersIcon />
              Members
              <Badge variant="secondary">{members.length}</Badge>
            </TabsTrigger>
            {isAdmin && (
              <TabsTrigger value="invitations" className="rounded-full px-3">
                <MailIcon />
                Invitations
                <Badge variant="secondary">{pendingInvitations.length}</Badge>
              </TabsTrigger>
            )}
          </TabsList>

          {isAdmin && (
            <Button
              type="button"
              className="rounded-full"
              onClick={() => setInviteOpen(true)}
            >
              <UserPlusIcon data-icon="inline-start" />
              Invite members
            </Button>
          )}
        </div>

        <InputGroup>
          <InputGroupAddon>
            <SearchIcon />
          </InputGroupAddon>
          <InputGroupInput
            type="search"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            placeholder="Search by name or email..."
            aria-label="Search members or invitations by name or email"
          />
          {searchQuery && (
            <InputGroupAddon align="inline-end">
              <InputGroupButton
                size="icon-xs"
                aria-label="Clear search"
                onClick={() => setSearchQuery("")}
              >
                <XIcon />
              </InputGroupButton>
            </InputGroupAddon>
          )}
        </InputGroup>

        <TabsContent value="members">
          <Card>
            <CardContent>
              {filteredMembers.length === 0 ? (
                <Empty>
                  <EmptyHeader>
                    <EmptyMedia variant="icon">
                      <UsersIcon />
                    </EmptyMedia>
                    <EmptyTitle>
                      {normalizedQuery
                        ? "No matching members"
                        : "No members found"}
                    </EmptyTitle>
                    <EmptyDescription>
                      {normalizedQuery
                        ? `No members matched "${searchQuery.trim()}".`
                        : "Members belonging to this organisation will appear here."}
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
                      {isAdmin && (
                        <TableHead className="text-right">Actions</TableHead>
                      )}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredMembers.map((member) => {
                      const isOwner = isOrgOwnerRole(member.role);
                      const isSelf = member.userId === currentUserId;
                      const isSoleOwner = isOwner && ownerCount <= 1;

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
                                  {isSelf && (
                                    <Badge variant="secondary">You</Badge>
                                  )}
                                </div>
                                <span className="truncate text-xs text-muted-foreground">
                                  {member.user.email}
                                </span>
                              </div>
                            </div>
                          </TableCell>

                          <TableCell>
                            <Badge variant={isOwner ? "default" : "secondary"}>
                              {formatOrgRoleLabel(member.role)}
                            </Badge>
                          </TableCell>

                          <TableCell className="text-muted-foreground">
                            {format(new Date(member.createdAt), "MMM d, yyyy")}
                          </TableCell>

                          {isAdmin && (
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
                          )}
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {isAdmin && (
          <TabsContent value="invitations">
            <Card>
              <CardContent>
                {filteredInvitations.length === 0 ? (
                  <Empty>
                    <EmptyHeader>
                      <EmptyMedia variant="icon">
                        <MailIcon />
                      </EmptyMedia>
                      <EmptyTitle>
                        {normalizedQuery
                          ? "No matching invitations"
                          : "No pending invitations"}
                      </EmptyTitle>
                      <EmptyDescription>
                        {normalizedQuery
                          ? `No pending invitations matched "${searchQuery.trim()}".`
                          : "All sent invitations have been accepted or no invitations are pending."}
                      </EmptyDescription>
                    </EmptyHeader>
                  </Empty>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Email</TableHead>
                        <TableHead>Role</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Expires</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredInvitations.map((invitation) => {
                        const isOwner = isOrgOwnerRole(invitation.role);
                        const isExpired =
                          new Date(invitation.expiresAt) < new Date();
                        const isResending =
                          resendingInvitationId === invitation.id;

                        return (
                          <TableRow key={invitation.id}>
                            <TableCell className="font-medium">
                              {invitation.email}
                            </TableCell>

                            <TableCell>
                              <Badge
                                variant={isOwner ? "default" : "secondary"}
                              >
                                {formatOrgRoleLabel(invitation.role)}
                              </Badge>
                            </TableCell>

                            <TableCell>
                              <Badge
                                variant={isExpired ? "destructive" : "outline"}
                              >
                                {isExpired ? "Expired" : "Pending"}
                              </Badge>
                            </TableCell>

                            <TableCell className="text-muted-foreground">
                              {format(
                                new Date(invitation.expiresAt),
                                "MMM d, yyyy",
                              )}
                            </TableCell>

                            <TableCell className="text-right">
                              <div className="flex items-center justify-end gap-1">
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  disabled={Boolean(resendingInvitationId)}
                                  onClick={() => {
                                    void handleResendInvitation(invitation);
                                  }}
                                >
                                  {isResending ? (
                                    <Spinner data-icon="inline-start" />
                                  ) : (
                                    <RotateCwIcon data-icon="inline-start" />
                                  )}
                                  Resend
                                </Button>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon-sm"
                                  aria-label={`Revoke invitation for ${invitation.email}`}
                                  onClick={() =>
                                    setInvitationToCancel(invitation)
                                  }
                                >
                                  <Trash2Icon />
                                </Button>
                              </div>
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        )}
      </Tabs>

      {isAdmin && (
        <InviteMembersDialog
          organizationId={organization.id}
          open={inviteOpen}
          onOpenChange={setInviteOpen}
        />
      )}

      <AlertDialog
        open={Boolean(memberToRemove)}
        onOpenChange={(open) => {
          if (!open && !removeMemberMutation.isPending) {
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
            <AlertDialogCancel disabled={removeMemberMutation.isPending}>
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={removeMemberMutation.isPending}
              onClick={(event) => {
                event.preventDefault();
                void handleConfirmRemove();
              }}
            >
              {removeMemberMutation.isPending && (
                <Spinner data-icon="inline-start" />
              )}
              {removeMemberMutation.isPending ? "Removing..." : "Remove member"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog
        open={Boolean(invitationToCancel)}
        onOpenChange={(open) => {
          if (!open && !cancelInvitationMutation.isPending) {
            setInvitationToCancel(null);
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Revoke invitation?</AlertDialogTitle>
            <AlertDialogDescription>
              {invitationToCancel
                ? `The pending invitation for ${invitationToCancel.email} will be canceled and the invite link will stop working.`
                : ""}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={cancelInvitationMutation.isPending}>
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={cancelInvitationMutation.isPending}
              onClick={(event) => {
                event.preventDefault();
                void handleConfirmCancelInvitation();
              }}
            >
              {cancelInvitationMutation.isPending && (
                <Spinner data-icon="inline-start" />
              )}
              {cancelInvitationMutation.isPending
                ? "Revoking..."
                : "Revoke invitation"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
