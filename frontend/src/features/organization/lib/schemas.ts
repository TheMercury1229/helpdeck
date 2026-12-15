import { z } from "zod";
import { parseInviteEmails } from "@/features/organization/lib/utils";

export const createOrgSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Organisation name must be at least 2 characters.")
    .max(80, "Organisation name must be at most 80 characters."),
});

export type CreateOrgFormValues = z.infer<typeof createOrgSchema>;

export const updateOrgProfileSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Organisation name must be at least 2 characters.")
    .max(80, "Organisation name must be at most 80 characters."),
});

export type UpdateOrgProfileFormValues = z.infer<typeof updateOrgProfileSchema>;

const emailValidator = z.email();

export const inviteMembersSchema = z.object({
  emails: z
    .string()
    .trim()
    .min(1, "Enter at least one email address.")
    .superRefine((raw, ctx) => {
      const emails = parseInviteEmails(raw);
      if (emails.length === 0) {
        ctx.addIssue({
          code: "custom",
          message: "Enter at least one email address.",
        });
        return;
      }

      const invalid = emails.filter(
        (email) => !emailValidator.safeParse(email).success,
      );
      if (invalid.length > 0) {
        ctx.addIssue({
          code: "custom",
          message: `Invalid email address: ${invalid[0]}`,
        });
      }
    }),
});

export type InviteMembersFormValues = z.infer<typeof inviteMembersSchema>;
