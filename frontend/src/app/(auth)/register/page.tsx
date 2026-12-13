import type { Metadata } from "next";
import { RegisterForm } from "@/features/auth/components/register-form";
import { getSafeRedirectPath } from "@/features/auth/lib/redirect";

export const metadata: Metadata = {
  title: "Sign up",
  description: "Create your HelpDeck account.",
};

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ redirect?: string }>;
}) {
  const { redirect } = await searchParams;
  const redirectTo = getSafeRedirectPath(redirect) ?? undefined;

  return <RegisterForm redirectTo={redirectTo} />;
}
