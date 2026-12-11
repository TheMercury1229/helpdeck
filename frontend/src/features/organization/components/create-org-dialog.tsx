"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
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
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import {
  type CreateOrgFormValues,
  createOrgSchema,
} from "@/features/organization/lib/schemas";
import { buildOrgSlug } from "@/features/organization/lib/utils";
import { authClient } from "@/lib/auth-client";

export function CreateOrgDialog({
  open,
  onOpenChange,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated?: () => void;
}) {
  const router = useRouter();
  const form = useForm<CreateOrgFormValues>({
    resolver: zodResolver(createOrgSchema),
    defaultValues: {
      name: "",
    },
  });

  const { errors, isSubmitting } = form.formState;

  useEffect(() => {
    if (!open) {
      form.reset({ name: "" });
    }
  }, [open, form]);

  async function onSubmit(values: CreateOrgFormValues) {
    const { data, error } = await authClient.organization.create({
      name: values.name,
      slug: buildOrgSlug(values.name),
      keepCurrentActiveOrganization: false,
    });

    if (error || !data) {
      const message = error?.message ?? "Failed to create organisation.";
      toast.error(message);
      form.setError("name", { message });
      return;
    }

    toast.success(`Switched to ${data.name}.`);
    onOpenChange(false);
    onCreated?.();
    router.refresh();
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Create Organisation</DialogTitle>
          <DialogDescription>
            Enter a name for your new organisation to collaborate with your
            team.
          </DialogDescription>
        </DialogHeader>

        <form
          onSubmit={form.handleSubmit(onSubmit)}
          noValidate
          className="flex flex-col gap-4"
        >
          <FieldGroup>
            <Field data-invalid={Boolean(errors.name) || undefined}>
              <FieldLabel htmlFor="create-org-name">
                Organisation name
              </FieldLabel>
              <Input
                id="create-org-name"
                placeholder="Acme Corp"
                autoFocus
                aria-invalid={Boolean(errors.name)}
                disabled={isSubmitting}
                {...form.register("name")}
              />
              <FieldError errors={[errors.name]} />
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
              {isSubmitting ? "Creating..." : "Create Organisation"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
