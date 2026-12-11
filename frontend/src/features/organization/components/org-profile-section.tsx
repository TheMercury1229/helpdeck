"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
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
  FieldDescription,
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
import { Separator } from "@/components/ui/separator";
import { Spinner } from "@/components/ui/spinner";
import { AvatarPickerDialog } from "@/features/organization/components/avatar-picker-dialog";
import { OrgAvatar } from "@/features/organization/components/org-avatar";
import {
  type OrgAvatarSeed,
  toOrgLogoValue,
} from "@/features/organization/lib/avatars";
import {
  type UpdateOrgProfileFormValues,
  updateOrgProfileSchema,
} from "@/features/organization/lib/schemas";
import type { ActiveOrgDetails } from "@/features/organization/lib/utils";
import { authClient } from "@/lib/auth-client";

export function OrgProfileSection({
  organization,
}: {
  organization: ActiveOrgDetails;
}) {
  const router = useRouter();
  const [logo, setLogo] = useState<string | null>(organization.logo ?? null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [isUpdatingAvatar, setIsUpdatingAvatar] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [confirmName, setConfirmName] = useState("");
  const [isDeleting, setIsDeleting] = useState(false);

  const form = useForm<UpdateOrgProfileFormValues>({
    resolver: zodResolver(updateOrgProfileSchema),
    defaultValues: {
      name: organization.name,
    },
  });

  useEffect(() => {
    setLogo(organization.logo ?? null);
    form.reset({
      name: organization.name,
    });
  }, [organization.name, organization.logo, form]);

  const { errors, isSubmitting, isDirty } = form.formState;
  const watchedName = form.watch("name");

  async function handleSelectAvatar(seed: OrgAvatarSeed) {
    setIsUpdatingAvatar(true);
    const nextLogo = toOrgLogoValue(seed);

    try {
      const { error } = await authClient.organization.update({
        organizationId: organization.id,
        data: {
          logo: nextLogo,
        },
      });

      if (error) {
        toast.error(error.message ?? "Failed to update organisation avatar.");
        return;
      }

      setLogo(nextLogo);
      setPickerOpen(false);
      toast.success("Organisation avatar updated.");
      router.refresh();
    } finally {
      setIsUpdatingAvatar(false);
    }
  }

  async function handleRemoveAvatar() {
    setIsUpdatingAvatar(true);
    try {
      const { error } = await authClient.organization.update({
        organizationId: organization.id,
        data: {
          logo: null,
        },
      });

      if (error) {
        toast.error(error.message ?? "Failed to remove organisation avatar.");
        return;
      }

      setLogo(null);
      toast.success("Organisation avatar removed.");
      router.refresh();
    } finally {
      setIsUpdatingAvatar(false);
    }
  }

  async function onSubmit(values: UpdateOrgProfileFormValues) {
    const { error } = await authClient.organization.update({
      organizationId: organization.id,
      data: {
        name: values.name,
      },
    });

    if (error) {
      const message = error.message ?? "Failed to update organisation.";
      toast.error(message);
      form.setError("name", { message });
      return;
    }

    form.reset({
      name: values.name,
    });
    toast.success("Organisation settings saved.");
    router.refresh();
  }

  async function handleDeleteOrg() {
    if (confirmName.trim() !== organization.name || isDeleting) {
      return;
    }

    setIsDeleting(true);
    try {
      const { error } = await authClient.organization.delete({
        organizationId: organization.id,
      });

      if (error) {
        toast.error(error.message ?? "Failed to delete organisation.");
        return;
      }

      toast.success(`${organization.name} has been deleted.`);
      setDeleteOpen(false);
      router.push("/home");
      router.refresh();
    } finally {
      setIsDeleting(false);
    }
  }

  return (
    <div className="flex flex-col gap-8">
      <section
        aria-labelledby="org-profile-heading"
        className="flex flex-col gap-6"
      >
        <div className="flex flex-col gap-3">
          <h2 id="org-profile-heading" className="text-sm font-medium">
            Organisation Logo
          </h2>
          <div className="flex items-center gap-5">
            <OrgAvatar
              name={watchedName || organization.name}
              logo={logo}
              size="xl"
            />
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="rounded-full"
                disabled={isUpdatingAvatar}
                onClick={() => setPickerOpen(true)}
              >
                {isUpdatingAvatar && <Spinner data-icon="inline-start" />}
                Change avatar
              </Button>
              {logo && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="rounded-full"
                  disabled={isUpdatingAvatar}
                  onClick={() => {
                    void handleRemoveAvatar();
                  }}
                >
                  Remove
                </Button>
              )}
            </div>
          </div>
          <p className="text-xs text-muted-foreground">
            {logo
              ? "Using a DiceBear Stack preset avatar."
              : "No avatar assigned yet. Showing organisation initials."}
          </p>
        </div>

        <form
          onSubmit={form.handleSubmit(onSubmit)}
          noValidate
          className="flex flex-col gap-6"
        >
          <FieldGroup>
            <Field data-invalid={Boolean(errors.name) || undefined}>
              <FieldLabel htmlFor="org-settings-name">
                Organisation Name
              </FieldLabel>
              <Input
                id="org-settings-name"
                aria-invalid={Boolean(errors.name)}
                disabled={isSubmitting}
                {...form.register("name")}
              />
              <FieldError errors={[errors.name]} />
            </Field>

            <Field data-disabled>
              <FieldLabel htmlFor="org-settings-slug">
                Organisation Slug
              </FieldLabel>
              <Input
                id="org-settings-slug"
                value={`/${organization.slug}`}
                disabled
                readOnly
              />
              <FieldDescription>
                Organisation slugs are fixed and cannot be changed.
              </FieldDescription>
            </Field>
          </FieldGroup>

          <div className="flex items-center gap-2">
            <Button
              type="submit"
              className="rounded-full"
              disabled={!isDirty || isSubmitting}
            >
              {isSubmitting && <Spinner data-icon="inline-start" />}
              {isSubmitting ? "Saving..." : "Save changes"}
            </Button>
            {isDirty && (
              <Button
                type="button"
                variant="ghost"
                className="rounded-full"
                disabled={isSubmitting}
                onClick={() =>
                  form.reset({
                    name: organization.name,
                  })
                }
              >
                Cancel
              </Button>
            )}
          </div>
        </form>
      </section>

      <Separator />

      <section
        aria-labelledby="org-danger-zone-heading"
        className="flex flex-col gap-4"
      >
        <div className="flex flex-col gap-1">
          <h2
            id="org-danger-zone-heading"
            className="text-lg font-semibold tracking-tight text-destructive"
          >
            Danger Zone
          </h2>
          <p className="text-sm text-muted-foreground">
            Permanently delete this organisation and remove all member
            associations.
          </p>
        </div>

        <Item
          variant="outline"
          className="border-destructive/30 bg-destructive/5 p-4"
        >
          <ItemContent>
            <ItemTitle>Delete Organisation</ItemTitle>
            <ItemDescription>
              Once deleted, {organization.name} and all its memberships cannot
              be recovered.
            </ItemDescription>
          </ItemContent>
          <ItemActions>
            <AlertDialog
              open={deleteOpen}
              onOpenChange={(next) => {
                setDeleteOpen(next);
                if (!next) {
                  setConfirmName("");
                }
              }}
            >
              <AlertDialogTrigger asChild>
                <Button variant="destructive" className="rounded-full">
                  Delete Organisation
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>
                    Delete {organization.name}?
                  </AlertDialogTitle>
                  <AlertDialogDescription>
                    This permanently deletes the organisation and removes all
                    members. This action cannot be undone.
                  </AlertDialogDescription>
                </AlertDialogHeader>

                <FieldGroup>
                  <Field>
                    <FieldLabel htmlFor="delete-org-confirm">
                      Type {organization.name} to confirm
                    </FieldLabel>
                    <Input
                      id="delete-org-confirm"
                      placeholder={organization.name}
                      value={confirmName}
                      disabled={isDeleting}
                      onChange={(e) => setConfirmName(e.target.value)}
                    />
                  </Field>
                </FieldGroup>

                <AlertDialogFooter>
                  <AlertDialogCancel disabled={isDeleting}>
                    Cancel
                  </AlertDialogCancel>
                  <AlertDialogAction
                    variant="destructive"
                    disabled={
                      confirmName.trim() !== organization.name || isDeleting
                    }
                    onClick={(event) => {
                      event.preventDefault();
                      void handleDeleteOrg();
                    }}
                  >
                    {isDeleting && <Spinner data-icon="inline-start" />}
                    {isDeleting ? "Deleting..." : "Delete Organisation"}
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </ItemActions>
        </Item>
      </section>

      <AvatarPickerDialog
        open={pickerOpen}
        onOpenChange={setPickerOpen}
        currentLogo={logo}
        isSaving={isUpdatingAvatar}
        onSelectSeed={handleSelectAvatar}
      />
    </div>
  );
}
