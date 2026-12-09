import type { Metadata } from "next";
import { LoginForm } from "@/features/auth/components/login-form";

export const metadata: Metadata = {
  title: "Login",
  description: "Login to your HelpDeck account.",
};

export default function LoginPage() {
  return <LoginForm />;
}
