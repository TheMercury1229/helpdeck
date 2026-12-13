"use client";

import { format } from "date-fns";
import { AlertCircleIcon, CheckIcon, LogOutIcon, XIcon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import {
  OrgQueryError,
  useAcceptInvitationMutation,
  useInvitationDetailsQuery,
  useRejectInvitationMutation,
} from "@/features/organization/hooks/use-org-queries";
import { authClient } from "@/lib/auth-client";

export function AcceptInvitationView({
  invitationId,
  userEmail,
}: {
  invitationId: string;
  userEmail: string;
}) {
  const router = useRouter();
  const [isSwitchingAccount, setIsSwitchingAccount] = useState(false);

  const invitationQuery = useInvitationDetailsQuery(invitationId);
  const acceptMutation = useAcceptInvitationMutation();
  const rejectMutation = useRejectInvitationMutation();

  const isMutating = acceptMutation.isPending || rejectMutation.isPending;

  async function handleSwitchAccount() {
    if (isSwitchingAccount) {
      return;
    }

    setIsSwitchingAccount(true);
    const { error } = await authClient.signOut();
    if (error) {
      toast.error(error.message ?? "Failed to sign out.");
      setIsSwitchingAccount(false);
      return;
    }

    router.push(
      `/login?redirect=${encodeURIComponent(`/accept-invitation/${invitationId}`)}`,
    );
    router.refresh();
  }

  if (invitationQuery.isPending) {
    return (
      <Card className="w-full max-w-md">
        <CardHeader>
          <Skeleton className="h-6 w-48" />
          <Skeleton className="h-4 w-56" />
        </CardHeader>
        <CardContent>
          <Skeleton className="h-4 w-64" />
        </CardContent>
        <CardFooter className="justify-end gap-2">
          <Skeleton className="h-8 w-20" />
          <Skeleton className="h-8 w-32" />
        </CardFooter>
      </Card>
    );
  }

  if (invitationQuery.isError || !invitationQuery.data) {
    const queryError = invitationQuery.error;
    const isWrongRecipient =
      queryError instanceof OrgQueryError &&
      queryError.code === "YOU_ARE_NOT_THE_RECIPIENT_OF_THE_INVITATION";

    return (
      <Card className="w-full max-w-md">
        <CardContent className="pt-6">
          <Empty>
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <AlertCircleIcon />
              </EmptyMedia>
              <EmptyTitle>
                {isWrongRecipient
                  ? "Different account signed in"
                  : "Invitation unavailable"}
              </EmptyTitle>
              <EmptyDescription>
                {isWrongRecipient
                  ? `Signed in as ${userEmail}, which does not match this invitation.`
                  : (queryError?.message ??
                    "This invitation may have expired, been revoked, or already been used.")}
              </EmptyDescription>
            </EmptyHeader>
            <EmptyContent className="flex-row flex-wrap justify-center">
              {isWrongRecipient && (
                <Button
                  type="button"
                  disabled={isSwitchingAccount}
                  onClick={() => {
                    void handleSwitchAccount();
                  }}
                >
                  {isSwitchingAccount ? (
                    <Spinner data-icon="inline-start" />
                  ) : (
                    <LogOutIcon data-icon="inline-start" />
                  )}
                  Switch account
                </Button>
              )}
              <Button asChild variant="outline">
                <Link href="/home">Go to Dashboard</Link>
              </Button>
            </EmptyContent>
          </Empty>
        </CardContent>
      </Card>
    );
  }

  const invitation = invitationQuery.data;

  return (
    <Card className="w-full max-w-md">
      <CardHeader>
        <CardTitle>Join {invitation.organizationName}</CardTitle>
        <CardDescription>Invited by {invitation.inviterEmail}</CardDescription>
      </CardHeader>

      <CardContent>
        <p className="text-xs text-muted-foreground">
          Signed in as {userEmail} &middot; Expires{" "}
          {format(new Date(invitation.expiresAt), "MMM d, yyyy")}
        </p>
      </CardContent>

      <CardFooter className="justify-end gap-2">
        <Button
          type="button"
          variant="outline"
          disabled={isMutating}
          onClick={() => rejectMutation.mutate(invitationId)}
        >
          {rejectMutation.isPending ? (
            <Spinner data-icon="inline-start" />
          ) : (
            <XIcon data-icon="inline-start" />
          )}
          {rejectMutation.isPending ? "Declining..." : "Decline"}
        </Button>
        <Button
          type="button"
          disabled={isMutating}
          onClick={() => acceptMutation.mutate(invitationId)}
        >
          {acceptMutation.isPending ? (
            <Spinner data-icon="inline-start" />
          ) : (
            <CheckIcon data-icon="inline-start" />
          )}
          {acceptMutation.isPending ? "Accepting..." : "Accept Invitation"}
        </Button>
      </CardFooter>
    </Card>
  );
}
