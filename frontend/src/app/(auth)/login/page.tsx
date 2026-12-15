import type { Metadata } from "next";
import { LoginForm } from "@/features/auth/components/login-form";
import { getSafeRedirectPath } from "@/features/auth/lib/redirect";

export const metadata: Metadata = {
  title: "Login",
  description: "Login to your HelpDeck account.",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ redirect?: string }>;
}) {
  const { redirect } = await searchParams;
  const redirectTo = getSafeRedirectPath(redirect) ?? undefined;

  return <LoginForm redirectTo={redirectTo} />;
}
