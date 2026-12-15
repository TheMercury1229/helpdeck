import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { authClient } from "@/lib/auth-client";

export async function getSession() {
  const cookie = (await headers()).get("cookie");
  if (!cookie) {
    return null;
  }

  try {
    const { data } = await authClient.getSession({
      fetchOptions: {
        headers: { cookie },
      },
    });
    return data;
  } catch {
    return null;
  }
}

export async function requireUser() {
  const session = await getSession();
  if (!session) {
    redirect("/");
  }
  return session;
}

export async function notRequireUser() {
  const session = await getSession();
  if (session) {
    redirect("/home");
  }
}
