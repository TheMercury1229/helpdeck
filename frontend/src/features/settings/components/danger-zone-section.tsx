"use client";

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
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemTitle,
} from "@/components/ui/item";
import { Spinner } from "@/components/ui/spinner";
import { PasswordInput } from "@/features/auth/components/password-input";
import { authClient } from "@/lib/auth-client";

export function DangerZoneSection({
  hasCredentialAccount,
}: {
  hasCredentialAccount: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [confirmPhrase, setConfirmPhrase] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  function handleOpenChange(nextOpen: boolean) {
    setOpen(nextOpen);
    if (!nextOpen) {
      setPassword("");
      setConfirmPhrase("");
      setErrorMessage(null);
    }
  }

  const canConfirm = hasCredentialAccount
    ? password.trim().length > 0
    : confirmPhrase.trim() === "DELETE";

  async function handleDeleteAccount() {
    if (!canConfirm || isDeleting) {
      return;
    }

    setIsDeleting(true);
    setErrorMessage(null);

    const { error } = await authClient.deleteUser(
      hasCredentialAccount ? { password } : undefined,
    );

    if (error) {
      const message =
        error.message ??
        "Could not delete your account. Please sign in again and try again.";
      setErrorMessage(message);
      toast.error(message);
      setIsDeleting(false);
      return;
    }

    toast.success("Your account has been permanently deleted.");
    setOpen(false);
    router.push("/");
    router.refresh();
  }

  return (
    <section
      aria-labelledby="danger-zone-heading"
      className="flex flex-col gap-4"
    >
      <div className="flex flex-col gap-1">
        <h2
          id="danger-zone-heading"
          className="text-lg font-semibold tracking-tight text-destructive"
        >
          Danger Zone
        </h2>
        <p className="text-sm text-muted-foreground">
          Permanently delete your account and all associated resources. This
          action cannot be undone.
        </p>
      </div>

      <Item
        variant="outline"
        className="border-destructive/30 bg-destructive/5 p-4"
      >
        <ItemContent>
          <ItemTitle>Delete Account</ItemTitle>
          <ItemDescription>
            Once deleted, your account and all related data will be wiped
            permanently.
          </ItemDescription>
        </ItemContent>
        <ItemActions>
          <AlertDialog open={open} onOpenChange={handleOpenChange}>
            <AlertDialogTrigger asChild>
              <Button variant="destructive" className="rounded-full">
                Delete Account
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Delete your account?</AlertDialogTitle>
                <AlertDialogDescription>
                  This will permanently delete your profile, active sessions,
                  and associated data. This action cannot be undone.
                </AlertDialogDescription>
              </AlertDialogHeader>

              <FieldGroup>
                {hasCredentialAccount ? (
                  <Field data-invalid={Boolean(errorMessage) || undefined}>
                    <FieldLabel htmlFor="delete-account-password">
                      Enter your password to confirm
                    </FieldLabel>
                    <PasswordInput
                      id="delete-account-password"
                      autoComplete="current-password"
                      placeholder="Current password"
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        if (errorMessage) {
                          setErrorMessage(null);
                        }
                      }}
                      aria-invalid={Boolean(errorMessage)}
                      disabled={isDeleting}
                    />
                    {errorMessage && (
                      <FieldError errors={[{ message: errorMessage }]} />
                    )}
                  </Field>
                ) : (
                  <Field data-invalid={Boolean(errorMessage) || undefined}>
                    <FieldLabel htmlFor="delete-account-confirm">
                      Type DELETE to confirm
                    </FieldLabel>
                    <Input
                      id="delete-account-confirm"
                      placeholder="DELETE"
                      value={confirmPhrase}
                      onChange={(e) => {
                        setConfirmPhrase(e.target.value);
                        if (errorMessage) {
                          setErrorMessage(null);
                        }
                      }}
                      aria-invalid={Boolean(errorMessage)}
                      disabled={isDeleting}
                    />
                    {errorMessage && (
                      <FieldError errors={[{ message: errorMessage }]} />
                    )}
                  </Field>
                )}
              </FieldGroup>

              <AlertDialogFooter>
                <AlertDialogCancel disabled={isDeleting}>
                  Cancel
                </AlertDialogCancel>
                <AlertDialogAction
                  variant="destructive"
                  disabled={!canConfirm || isDeleting}
                  onClick={(event) => {
                    event.preventDefault();
                    void handleDeleteAccount();
                  }}
                >
                  {isDeleting && <Spinner data-icon="inline-start" />}
                  {isDeleting ? "Deleting..." : "Delete Account"}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </ItemActions>
      </Item>
    </section>
  );
}
