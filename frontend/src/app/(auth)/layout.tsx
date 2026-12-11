import { AuthShell } from "@/features/auth/components/auth-shell";
import { notRequireUser } from "@/features/auth/lib/auth-guards";

export default async function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await notRequireUser();

  return <AuthShell>{children}</AuthShell>;
}
