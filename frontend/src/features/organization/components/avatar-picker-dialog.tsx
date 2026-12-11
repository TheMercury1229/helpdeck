"use client";

import { CheckIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Spinner } from "@/components/ui/spinner";
import {
  getDicebearStackDataUri,
  ORG_AVATAR_SEEDS,
  type OrgAvatarSeed,
  parseOrgAvatarSeed,
} from "@/features/organization/lib/avatars";
import { cn } from "@/lib/utils";

export function AvatarPickerDialog({
  open,
  onOpenChange,
  currentLogo,
  isSaving,
  onSelectSeed,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  currentLogo?: string | null;
  isSaving?: boolean;
  onSelectSeed: (seed: OrgAvatarSeed) => Promise<void> | void;
}) {
  const initialSeed = parseOrgAvatarSeed(currentLogo) ?? ORG_AVATAR_SEEDS[0];
  const [selectedSeed, setSelectedSeed] = useState<OrgAvatarSeed>(initialSeed);

  useEffect(() => {
    if (open) {
      setSelectedSeed(parseOrgAvatarSeed(currentLogo) ?? ORG_AVATAR_SEEDS[0]);
    }
  }, [open, currentLogo]);

  async function handleConfirm() {
    await onSelectSeed(selectedSeed);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Choose Avatar</DialogTitle>
          <DialogDescription>
            Select an avatar for your organisation.
          </DialogDescription>
        </DialogHeader>

        <fieldset className="grid grid-cols-2 gap-3.5 py-1 sm:grid-cols-4">
          <legend className="sr-only">Organisation avatar presets</legend>
          {ORG_AVATAR_SEEDS.map((seed) => {
            const isSelected = selectedSeed === seed;
            const src = getDicebearStackDataUri(seed);

            return (
              <button
                key={seed}
                type="button"
                aria-pressed={isSelected}
                aria-label={`Select ${seed} avatar`}
                disabled={isSaving}
                onClick={() => setSelectedSeed(seed)}
                className={cn(
                  "group relative flex flex-col items-center gap-1.5 rounded-xl border p-2 transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  isSelected
                    ? "border-primary bg-primary/5 ring-1 ring-primary"
                    : "border-border hover:border-foreground/30 hover:bg-muted/50",
                )}
              >
                <div className="relative aspect-square w-full overflow-hidden rounded-lg bg-muted">
                  <Avatar className="size-full rounded-lg after:rounded-lg">
                    <AvatarImage
                      src={src}
                      alt={`${seed} stack avatar`}
                      className="rounded-lg"
                    />
                    <AvatarFallback className="rounded-lg">
                      {seed.slice(0, 2).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  {isSelected && (
                    <span className="absolute top-1.5 right-1.5 flex size-5 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-xs">
                      <CheckIcon className="size-3" />
                    </span>
                  )}
                </div>
                <span className="text-xs font-medium text-muted-foreground group-aria-pressed:text-foreground">
                  {seed}
                </span>
              </button>
            );
          })}
        </fieldset>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            disabled={isSaving}
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button
            type="button"
            disabled={isSaving}
            onClick={() => {
              void handleConfirm();
            }}
          >
            {isSaving && <Spinner data-icon="inline-start" />}
            {isSaving ? "Saving..." : "Select"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
