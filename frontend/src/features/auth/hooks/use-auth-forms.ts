"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import {
  type LoginFormValues,
  loginSchema,
  type RegisterFormValues,
  registerSchema,
} from "@/features/auth/lib/schemas";

export function useLoginForm() {
  const form = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: "",
      password: "",
    },
  });

  function onSubmit(values: LoginFormValues) {
    console.log("Login submit:", values);
  }

  function onGoogleContinue() {
    console.log("Continue with Google (login)");
  }

  return {
    form,
    onSubmit,
    onGoogleContinue,
  };
}

export function useRegisterForm() {
  const form = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      name: "",
      email: "",
      password: "",
      confirmPassword: "",
    },
  });

  function onSubmit(values: RegisterFormValues) {
    console.log("Register submit:", values);
  }

  function onGoogleContinue() {
    console.log("Continue with Google (register)");
  }

  return {
    form,
    onSubmit,
    onGoogleContinue,
  };
}
