import { headers } from "next/headers";
import { requireUser } from "@/features/auth/lib/auth-guards";
import { AccountSettings } from "@/features/settings/components/account-settings";
import { authClient } from "@/lib/auth-client";

export default async function SettingsPage() {
  const [{ user, session }, requestHeaders] = await Promise.all([
    requireUser(),
    headers(),
  ]);

  const cookie = requestHeaders.get("cookie") ?? "";
  const fetchOptions = cookie ? { headers: { cookie } } : undefined;

  const [accountsResult, sessionsResult] = await Promise.all([
    authClient.listAccounts({ fetchOptions }).catch(() => ({ data: null })),
    authClient.listSessions({ fetchOptions }).catch(() => ({ data: null })),
  ]);

  const hasCredentialAccount = Boolean(
    accountsResult.data?.some((account) => account.providerId === "credential"),
  );

  return (
    <AccountSettings
      user={{
        id: user.id,
        name: user.name,
        email: user.email,
        image: user.image,
      }}
      hasCredentialAccount={hasCredentialAccount}
      initialSessions={sessionsResult.data ?? []}
      currentSessionToken={session.token}
    />
  );
}
