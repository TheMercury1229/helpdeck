"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { KeyRoundIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import { PasswordInput } from "@/features/auth/components/password-input";
import {
  type ChangePasswordFormValues,
  changePasswordSchema,
} from "@/features/settings/lib/schemas";
import { authClient } from "@/lib/auth-client";

export function PasswordSection({
  hasCredentialAccount,
}: {
  hasCredentialAccount: boolean;
}) {
  const router = useRouter();
  const form = useForm<ChangePasswordFormValues>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: {
      currentPassword: "",
      newPassword: "",
      confirmNewPassword: "",
      revokeOtherSessions: true,
    },
  });

  const { errors, isSubmitting } = form.formState;

  async function onSubmit(values: ChangePasswordFormValues) {
    const { error } = await authClient.changePassword({
      currentPassword: values.currentPassword,
      newPassword: values.newPassword,
      revokeOtherSessions: values.revokeOtherSessions,
    });

    if (error) {
      const message = error.message ?? "Failed to update password.";
      toast.error(message);
      form.setError("currentPassword", { message });
      return;
    }

    form.reset({
      currentPassword: "",
      newPassword: "",
      confirmNewPassword: "",
      revokeOtherSessions: values.revokeOtherSessions,
    });
    toast.success("Password updated successfully.");
    router.refresh();
  }

  return (
    <section
      aria-labelledby="password-security-heading"
      className="flex flex-col gap-5"
    >
      <div className="flex flex-col gap-1">
        <h2
          id="password-security-heading"
          className="text-lg font-semibold tracking-tight"
        >
          Password &amp; Security
        </h2>
        <p className="text-sm text-muted-foreground">
          Ensure your account is using a long, random password to stay secure.
        </p>
      </div>

      {!hasCredentialAccount ? (
        <Alert>
          <KeyRoundIcon />
          <AlertTitle>Password managed by external provider</AlertTitle>
          <AlertDescription>
            Your account signs in with Google, so password management is handled
            through your Google account.
          </AlertDescription>
        </Alert>
      ) : (
        <form
          onSubmit={form.handleSubmit(onSubmit)}
          noValidate
          className="flex flex-col gap-5"
        >
          <FieldGroup>
            <Field data-invalid={Boolean(errors.currentPassword) || undefined}>
              <FieldLabel htmlFor="settings-current-password">
                Current Password
              </FieldLabel>
              <PasswordInput
                id="settings-current-password"
                autoComplete="current-password"
                placeholder="Enter your current password"
                aria-invalid={Boolean(errors.currentPassword)}
                disabled={isSubmitting}
                {...form.register("currentPassword")}
              />
              <FieldError errors={[errors.currentPassword]} />
            </Field>

            <Field data-invalid={Boolean(errors.newPassword) || undefined}>
              <FieldLabel htmlFor="settings-new-password">
                New Password
              </FieldLabel>
              <PasswordInput
                id="settings-new-password"
                autoComplete="new-password"
                placeholder="Minimum 8 characters"
                aria-invalid={Boolean(errors.newPassword)}
                disabled={isSubmitting}
                {...form.register("newPassword")}
              />
              <FieldError errors={[errors.newPassword]} />
            </Field>

            <Field
              data-invalid={Boolean(errors.confirmNewPassword) || undefined}
            >
              <FieldLabel htmlFor="settings-confirm-new-password">
                Confirm New Password
              </FieldLabel>
              <PasswordInput
                id="settings-confirm-new-password"
                autoComplete="new-password"
                placeholder="Re-enter your new password"
                aria-invalid={Boolean(errors.confirmNewPassword)}
                disabled={isSubmitting}
                {...form.register("confirmNewPassword")}
              />
              <FieldError errors={[errors.confirmNewPassword]} />
            </Field>

            <Controller
              control={form.control}
              name="revokeOtherSessions"
              render={({ field }) => (
                <Field orientation="horizontal">
                  <Checkbox
                    id="settings-revoke-other-sessions"
                    checked={field.value}
                    onCheckedChange={(checked) =>
                      field.onChange(checked === true)
                    }
                    disabled={isSubmitting}
                  />
                  <FieldLabel
                    htmlFor="settings-revoke-other-sessions"
                    className="font-normal"
                  >
                    Log out of all other devices after changing password
                  </FieldLabel>
                </Field>
              )}
            />
          </FieldGroup>

          <div>
            <Button
              type="submit"
              className="rounded-full"
              disabled={isSubmitting}
            >
              {isSubmitting && <Spinner data-icon="inline-start" />}
              {isSubmitting ? "Updating..." : "Update password"}
            </Button>
          </div>
        </form>
      )}
    </section>
  );
}
