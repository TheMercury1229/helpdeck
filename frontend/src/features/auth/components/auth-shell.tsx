import Image from "next/image";
import Link from "next/link";
import type * as React from "react";
import { Logo } from "@/components/logo";

export function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid h-svh overflow-hidden lg:grid-cols-[3fr_2fr]">
      <div className="no-scrollbar flex h-full min-h-0 flex-col gap-4 overflow-y-auto p-6 md:p-10">
        <div className="flex justify-center md:justify-start">
          <Link href="/" className="inline-flex items-center">
            <Logo size="sm" />
          </Link>
        </div>
        <div className="flex flex-1 items-center justify-center py-8">
          <div className="w-full max-w-md">{children}</div>
        </div>
      </div>
      <div className="relative hidden lg:block">
        <Image
          src="/login-pattern.jpg"
          alt="HelpDeck brand pattern"
          fill
          sizes="(min-width: 1024px) 40vw, 0vw"
          preload
          className="object-cover"
        />
      </div>
    </div>
  );
}
