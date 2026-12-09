import type { Metadata } from "next";
import { RegisterForm } from "@/features/auth/components/register-form";

export const metadata: Metadata = {
  title: "Sign up",
  description: "Create your HelpDeck account.",
};

export default function RegisterPage() {
  return <RegisterForm />;
}
