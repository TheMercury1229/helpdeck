"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Spinner } from "@/components/ui/spinner";
import {
  type ProfileFormValues,
  profileSchema,
} from "@/features/settings/lib/schemas";
import {
  getUserInitials,
  uploadProfileAvatar,
} from "@/features/settings/lib/utils";
import { authClient } from "@/lib/auth-client";

export interface SettingsUser {
  id: string;
  name: string;
  email: string;
  image?: string | null;
}

export function ProfileSection({ user }: { user: SettingsUser }) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(
    user.image ?? null,
  );
  const [isUpdatingPhoto, setIsUpdatingPhoto] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  const form = useForm<ProfileFormValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      name: user.name,
    },
  });

  const { errors, isSubmitting, isDirty } = form.formState;
  const initials = getUserInitials(form.watch("name") || user.name, user.email);

  async function handlePhotoChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) {
      return;
    }

    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setIsUpdatingPhoto(true);
    setUploadProgress(0);

    try {
      const uploadedUrl = await uploadProfileAvatar({
        file,
        userId: user.id,
        abortSignal: controller.signal,
        onProgress: (percent) => setUploadProgress(percent),
      });

      const { error } = await authClient.updateUser({
        image: uploadedUrl,
      });

      if (error) {
        toast.error(error.message ?? "Failed to save profile picture.");
        return;
      }

      setAvatarUrl(uploadedUrl);
      toast.success("Profile picture updated.");
      router.refresh();
    } catch (err) {
      if (controller.signal.aborted) {
        return;
      }
      toast.error(
        err instanceof Error ? err.message : "Failed to upload image.",
      );
    } finally {
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
      }
      setIsUpdatingPhoto(false);
      setUploadProgress(null);
    }
  }

  async function handleRemovePhoto() {
    setIsUpdatingPhoto(true);
    try {
      const { error } = await authClient.updateUser({
        image: null,
      });

      if (error) {
        toast.error(error.message ?? "Failed to remove profile picture.");
        return;
      }

      setAvatarUrl(null);
      toast.success("Profile picture removed.");
      router.refresh();
    } finally {
      setIsUpdatingPhoto(false);
    }
  }

  async function onSubmit(values: ProfileFormValues) {
    if (values.name === user.name) {
      toast.info("No profile changes to save.");
      return;
    }

    const { error } = await authClient.updateUser({
      name: values.name,
    });

    if (error) {
      const message = error.message ?? "Failed to update profile.";
      toast.error(message);
      form.setError("name", { message });
      return;
    }

    form.reset({ name: values.name });
    toast.success("Profile updated.");
    router.refresh();
  }

  return (
    <section
      aria-labelledby="personal-info-heading"
      className="flex flex-col gap-5"
    >
      <div className="flex flex-col gap-1">
        <h2
          id="personal-info-heading"
          className="text-lg font-semibold tracking-tight"
        >
          Personal Information
        </h2>
        <p className="text-sm text-muted-foreground">
          Update your display name and profile picture.
        </p>
      </div>

      <div className="flex items-center gap-4">
        <Avatar className="size-16 shrink-0">
          <AvatarImage src={avatarUrl ?? undefined} alt={user.name} />
          <AvatarFallback className="text-xl font-medium">
            {initials}
          </AvatarFallback>
        </Avatar>
        <div className="flex flex-col items-start gap-1.5">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="sr-only"
            aria-label="Upload profile picture"
            onChange={handlePhotoChange}
          />
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="rounded-full"
              disabled={isUpdatingPhoto}
              onClick={() => fileInputRef.current?.click()}
            >
              {isUpdatingPhoto && <Spinner data-icon="inline-start" />}
              {isUpdatingPhoto && uploadProgress !== null
                ? `Uploading ${uploadProgress}%`
                : "Change photo"}
            </Button>
            {avatarUrl && !isUpdatingPhoto && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="rounded-full"
                onClick={handleRemovePhoto}
              >
                Remove
              </Button>
            )}
          </div>
          {isUpdatingPhoto && uploadProgress !== null ? (
            <Progress value={uploadProgress} className="w-40" />
          ) : (
            <p className="text-xs text-muted-foreground">
              PNG, JPG, or WebP. Max 5MB.
            </p>
          )}
        </div>
      </div>

      <form
        onSubmit={form.handleSubmit(onSubmit)}
        noValidate
        className="flex flex-col gap-5"
      >
        <FieldGroup>
          <Field data-invalid={Boolean(errors.name) || undefined}>
            <FieldLabel htmlFor="settings-full-name">Full Name</FieldLabel>
            <Input
              id="settings-full-name"
              autoComplete="name"
              aria-invalid={Boolean(errors.name)}
              disabled={isSubmitting}
              {...form.register("name")}
            />
            <FieldError errors={[errors.name]} />
          </Field>

          <Field data-disabled>
            <FieldLabel htmlFor="settings-email">Email Address</FieldLabel>
            <Input
              id="settings-email"
              type="email"
              value={user.email}
              disabled
              readOnly
            />
            <FieldDescription>
              Email addresses are linked to your login credentials.
            </FieldDescription>
          </Field>
        </FieldGroup>

        {isDirty && (
          <div className="flex items-center gap-2">
            <Button
              type="submit"
              className="rounded-full"
              disabled={isSubmitting}
            >
              {isSubmitting && <Spinner data-icon="inline-start" />}
              {isSubmitting ? "Saving..." : "Save changes"}
            </Button>
            <Button
              type="button"
              variant="ghost"
              className="rounded-full"
              disabled={isSubmitting}
              onClick={() => form.reset({ name: user.name })}
            >
              Cancel
            </Button>
          </div>
        )}
      </form>
    </section>
  );
}
