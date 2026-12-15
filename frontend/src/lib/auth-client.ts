import { organizationClient } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";
import { ac, member, owner } from "@/lib/permissions";

export const authClient = createAuthClient({
  baseURL: process.env.NEXT_PUBLIC_BACKEND_BASE_URL,
  plugins: [
    organizationClient({
      ac,
      roles: {
        owner,
        member,
      },
    }),
  ],
});
