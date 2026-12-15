"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import type {
  InvitationDetailsRecord,
  OrgInvitationRecord,
  OrgMemberRecord,
} from "@/features/organization/lib/utils";
import { authClient } from "@/lib/auth-client";

export const orgQueryKeys = {
  all: ["organization"] as const,
  members: (organizationId: string) =>
    ["organization", organizationId, "members"] as const,
  invitations: (organizationId: string) =>
    ["organization", organizationId, "invitations"] as const,
  invitation: (invitationId: string) =>
    ["organization", "invitation", invitationId] as const,
};

export class OrgQueryError extends Error {
  code?: string;

  constructor(message: string, code?: string) {
    super(message);
    this.name = "OrgQueryError";
    this.code = code;
  }
}

export function useOrgMembersQuery({
  organizationId,
  initialMembers,
}: {
  organizationId: string;
  initialMembers?: OrgMemberRecord[];
}) {
  return useQuery({
    queryKey: orgQueryKeys.members(organizationId),
    initialData: initialMembers,
    enabled: Boolean(organizationId),
    queryFn: async () => {
      const { data, error } = await authClient.organization.listMembers({
        query: {
          organizationId,
          limit: 100,
        },
      });

      if (error) {
        throw new OrgQueryError(
          error.message ?? "Failed to load members.",
          error.code,
        );
      }

      return ((data as { members?: OrgMemberRecord[] } | null)?.members ??
        []) as OrgMemberRecord[];
    },
  });
}

export function useOrgInvitationsQuery({
  organizationId,
  initialInvitations,
  enabled = true,
}: {
  organizationId: string;
  initialInvitations?: OrgInvitationRecord[];
  enabled?: boolean;
}) {
  return useQuery({
    queryKey: orgQueryKeys.invitations(organizationId),
    initialData: initialInvitations,
    enabled: Boolean(organizationId) && enabled,
    queryFn: async () => {
      const { data, error } = await authClient.organization.listInvitations({
        query: {
          organizationId,
        },
      });

      if (error) {
        throw new OrgQueryError(
          error.message ?? "Failed to load invitations.",
          error.code,
        );
      }

      return ((data as OrgInvitationRecord[] | null) ??
        []) as OrgInvitationRecord[];
    },
  });
}

export function useInviteMembersMutation(organizationId: string) {
  const queryClient = useQueryClient();
  const router = useRouter();

  return useMutation({
    mutationFn: async ({ emails }: { emails: string[] }) => {
      const results = await Promise.all(
        emails.map(async (email) => {
          const { error } = await authClient.organization.inviteMember({
            email,
            role: "member",
            organizationId,
          });
          return {
            email,
            error: error ? (error.message ?? "Failed to invite.") : null,
          };
        }),
      );

      const failed = results.filter((result) => result.error !== null);
      const succeeded = results.filter((result) => result.error === null);

      return { failed, succeeded };
    },
    onSuccess: async ({ failed, succeeded }) => {
      await queryClient.invalidateQueries({
        queryKey: orgQueryKeys.invitations(organizationId),
      });
      router.refresh();

      if (succeeded.length > 0 && failed.length === 0) {
        toast.success(
          succeeded.length === 1
            ? `Invitation sent to ${succeeded[0].email}.`
            : `Sent ${succeeded.length} invitations.`,
        );
      } else if (succeeded.length > 0 && failed.length > 0) {
        toast.warning(
          `Sent ${succeeded.length} invitation(s). Failed for ${failed[0].email}: ${failed[0].error}`,
        );
      } else if (failed.length > 0) {
        toast.error(`${failed[0].email}: ${failed[0].error}`);
      }
    },
    onError: (err) => {
      toast.error(
        err instanceof Error ? err.message : "Failed to send invitations.",
      );
    },
  });
}

export function useResendInvitationMutation(organizationId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ email }: { email: string }) => {
      const { data, error } = await authClient.organization.inviteMember({
        email,
        role: "member",
        organizationId,
        resend: true,
      });

      if (error) {
        throw new OrgQueryError(
          error.message ?? "Failed to resend invitation.",
          error.code,
        );
      }

      return data;
    },
    onSuccess: async (_, variables) => {
      await queryClient.invalidateQueries({
        queryKey: orgQueryKeys.invitations(organizationId),
      });
      toast.success(`Invitation resent to ${variables.email}.`);
    },
    onError: (err) => {
      toast.error(
        err instanceof Error ? err.message : "Failed to resend invitation.",
      );
    },
  });
}

export function useCancelInvitationMutation(organizationId: string) {
  const queryClient = useQueryClient();
  const router = useRouter();

  return useMutation({
    mutationFn: async (invitationId: string) => {
      const { error } = await authClient.organization.cancelInvitation({
        invitationId,
      });

      if (error) {
        throw new OrgQueryError(
          error.message ?? "Failed to revoke invitation.",
          error.code,
        );
      }
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: orgQueryKeys.invitations(organizationId),
      });
      router.refresh();
      toast.success("Invitation revoked.");
    },
    onError: (err) => {
      toast.error(
        err instanceof Error ? err.message : "Failed to revoke invitation.",
      );
    },
  });
}

export function useRemoveMemberMutation(organizationId: string) {
  const queryClient = useQueryClient();
  const router = useRouter();

  return useMutation({
    mutationFn: async (member: OrgMemberRecord) => {
      const { error } = await authClient.organization.removeMember({
        organizationId,
        memberIdOrEmail: member.id,
      });

      if (error) {
        throw new OrgQueryError(
          error.message ?? "Failed to remove member.",
          error.code,
        );
      }

      return member;
    },
    onSuccess: async (member) => {
      await queryClient.invalidateQueries({
        queryKey: orgQueryKeys.members(organizationId),
      });
      router.refresh();
      toast.success(`Removed ${member.user.name} from the organisation.`);
    },
    onError: (err) => {
      toast.error(
        err instanceof Error ? err.message : "Failed to remove member.",
      );
    },
  });
}

export function useInvitationDetailsQuery(invitationId: string) {
  return useQuery({
    queryKey: orgQueryKeys.invitation(invitationId),
    enabled: Boolean(invitationId),
    retry: false,
    queryFn: async () => {
      const { data, error } = await authClient.organization.getInvitation({
        query: {
          id: invitationId,
        },
      });

      if (error || !data) {
        throw new OrgQueryError(
          error?.message ?? "This invitation is invalid or has expired.",
          error?.code,
        );
      }

      return data as InvitationDetailsRecord;
    },
  });
}

export function useAcceptInvitationMutation() {
  const queryClient = useQueryClient();
  const router = useRouter();

  return useMutation({
    mutationFn: async (invitationId: string) => {
      const { data, error } = await authClient.organization.acceptInvitation({
        invitationId,
      });

      if (error) {
        throw new OrgQueryError(
          error.message ?? "Failed to accept invitation.",
          error.code,
        );
      }

      return data;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: orgQueryKeys.all,
      });
      toast.success("Invitation accepted.");
      router.push("/home");
      router.refresh();
    },
    onError: (err) => {
      toast.error(
        err instanceof Error ? err.message : "Failed to accept invitation.",
      );
    },
  });
}

export function useRejectInvitationMutation() {
  const queryClient = useQueryClient();
  const router = useRouter();

  return useMutation({
    mutationFn: async (invitationId: string) => {
      const { data, error } = await authClient.organization.rejectInvitation({
        invitationId,
      });

      if (error) {
        throw new OrgQueryError(
          error.message ?? "Failed to decline invitation.",
          error.code,
        );
      }

      return data;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: orgQueryKeys.all,
      });
      toast.success("Invitation declined.");
      router.push("/home");
      router.refresh();
    },
    onError: (err) => {
      toast.error(
        err instanceof Error ? err.message : "Failed to decline invitation.",
      );
    },
  });
}
