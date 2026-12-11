"use client";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  getOrgAvatarSrc,
  getOrgInitials,
} from "@/features/organization/lib/avatars";
import { cn } from "@/lib/utils";

export function OrgAvatar({
  name,
  logo,
  size = "default",
  className,
  fallbackClassName,
}: {
  name?: string | null;
  logo?: string | null;
  size?: "sm" | "default" | "lg" | "xl";
  className?: string;
  fallbackClassName?: string;
}) {
  const src = getOrgAvatarSrc(logo);
  const initials = getOrgInitials(name);
  const avatarSize = size === "xl" ? "default" : size;

  return (
    <Avatar
      size={avatarSize}
      className={cn(
        "overflow-hidden rounded-lg after:rounded-lg",
        size === "xl" && "size-24 rounded-2xl after:rounded-2xl",
        className,
      )}
    >
      <AvatarImage
        src={src}
        alt={name ?? "Organisation"}
        className="rounded-[inherit]"
      />
      <AvatarFallback
        className={cn(
          "rounded-[inherit] bg-primary/15 font-medium text-primary",
          size === "xl" && "text-2xl",
          fallbackClassName,
        )}
      >
        {initials}
      </AvatarFallback>
    </Avatar>
  );
}
