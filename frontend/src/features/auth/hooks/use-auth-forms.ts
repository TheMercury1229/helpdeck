"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { getSafeRedirectPath } from "@/features/auth/lib/redirect";
import {
  type LoginFormValues,
  loginSchema,
  type RegisterFormValues,
  registerSchema,
} from "@/features/auth/lib/schemas";
import { authClient } from "@/lib/auth-client";

async function startGoogleSignIn(
  errorPath: string,
  redirectPath: string,
  setLoading: (loading: boolean) => void,
) {
  setLoading(true);
  try {
    const origin = window.location.origin;
    const { error } = await authClient.signIn.social({
      provider: "google",
      callbackURL: `${origin}${redirectPath}`,
      errorCallbackURL: `${origin}${errorPath}`,
    });

    if (error) {
      toast.error(error.message ?? "Failed to continue with Google.");
      setLoading(false);
    }
  } catch {
    toast.error("Failed to continue with Google.");
    setLoading(false);
  }
}

export function useLoginForm(redirectTo?: string) {
  const router = useRouter();
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const targetPath = getSafeRedirectPath(redirectTo) ?? "/home";

  const form = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: "",
      password: "",
    },
  });

  async function onSubmit(values: LoginFormValues) {
    const { error } = await authClient.signIn.email({
      email: values.email,
      password: values.password,
    });

    if (error) {
      const message = error.message ?? "Invalid email or password.";
      toast.error(message);
      form.setError("root", { message });
      return;
    }

    toast.success("Signed in successfully.");
    router.push(targetPath);
    router.refresh();
  }

  function onGoogleContinue() {
    const errorPath =
      targetPath === "/home"
        ? "/login"
        : `/login?redirect=${encodeURIComponent(targetPath)}`;
    return startGoogleSignIn(errorPath, targetPath, setIsGoogleLoading);
  }

  return {
    form,
    isPending: form.formState.isSubmitting || isGoogleLoading,
    isSubmitting: form.formState.isSubmitting,
    isGoogleLoading,
    onSubmit,
    onGoogleContinue,
  };
}

export function useRegisterForm(redirectTo?: string) {
  const router = useRouter();
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const targetPath = getSafeRedirectPath(redirectTo) ?? "/home";

  const form = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      name: "",
      email: "",
      password: "",
      confirmPassword: "",
    },
  });

  async function onSubmit(values: RegisterFormValues) {
    const { error } = await authClient.signUp.email({
      name: values.name,
      email: values.email,
      password: values.password,
    });

    if (error) {
      const message = error.message ?? "Unable to create your account.";
      toast.error(message);
      form.setError("root", { message });
      return;
    }

    toast.success("Account created successfully.");
    router.push(targetPath);
    router.refresh();
  }

  function onGoogleContinue() {
    const errorPath =
      targetPath === "/home"
        ? "/register"
        : `/register?redirect=${encodeURIComponent(targetPath)}`;
    return startGoogleSignIn(errorPath, targetPath, setIsGoogleLoading);
  }

  return {
    form,
    isPending: form.formState.isSubmitting || isGoogleLoading,
    isSubmitting: form.formState.isSubmitting,
    isGoogleLoading,
    onSubmit,
    onGoogleContinue,
  };
}
