"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { useInviteMembersMutation } from "@/features/organization/hooks/use-org-queries";
import {
  type InviteMembersFormValues,
  inviteMembersSchema,
} from "@/features/organization/lib/schemas";
import { parseInviteEmails } from "@/features/organization/lib/utils";

export function InviteMembersDialog({
  organizationId,
  open,
  onOpenChange,
}: {
  organizationId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const inviteMutation = useInviteMembersMutation(organizationId);

  const form = useForm<InviteMembersFormValues>({
    resolver: zodResolver(inviteMembersSchema),
    defaultValues: {
      emails: "",
    },
  });

  const { errors } = form.formState;
  const isSubmitting = inviteMutation.isPending;

  useEffect(() => {
    if (!open) {
      form.reset({ emails: "" });
    }
  }, [open, form]);

  async function onSubmit(values: InviteMembersFormValues) {
    const emails = parseInviteEmails(values.emails);
    const result = await inviteMutation.mutateAsync({ emails });

    if (result.succeeded.length > 0 && result.failed.length === 0) {
      onOpenChange(false);
    } else if (result.failed.length > 0 && result.succeeded.length === 0) {
      form.setError("emails", {
        message: `${result.failed[0].email}: ${result.failed[0].error}`,
      });
    } else if (result.succeeded.length > 0) {
      form.setValue(
        "emails",
        result.failed.map((item) => item.email).join(", "),
      );
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Invite Members</DialogTitle>
          <DialogDescription>
            Invite colleagues to join your organisation as members.
          </DialogDescription>
        </DialogHeader>

        <form
          onSubmit={form.handleSubmit(onSubmit)}
          noValidate
          className="flex flex-col gap-4"
        >
          <FieldGroup>
            <Field data-invalid={Boolean(errors.emails) || undefined}>
              <FieldLabel htmlFor="invite-member-emails">
                Email Addresses
              </FieldLabel>
              <Textarea
                id="invite-member-emails"
                placeholder="alex@company.com, sarah@company.com"
                rows={3}
                autoFocus
                aria-invalid={Boolean(errors.emails)}
                disabled={isSubmitting}
                {...form.register("emails")}
              />
              <FieldDescription>
                Separate multiple email addresses with commas or new lines.
              </FieldDescription>
              <FieldError errors={[errors.emails]} />
            </Field>
          </FieldGroup>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={isSubmitting}
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting && <Spinner data-icon="inline-start" />}
              {isSubmitting ? "Sending..." : "Send Invitation"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
