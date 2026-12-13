import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Logo } from "@/components/logo";
import { getSession } from "@/features/auth/lib/auth-guards";
import { AcceptInvitationView } from "@/features/organization/components/accept-invitation-view";

export const metadata: Metadata = {
  title: "Accept Invitation",
  description: "Review and respond to your organisation invitation.",
};

export default async function AcceptInvitationPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const session = await getSession();

  if (!session) {
    redirect(
      `/login?redirect=${encodeURIComponent(`/accept-invitation/${id}`)}`,
    );
  }

  return (
    <div className="flex min-h-svh flex-col items-center justify-center gap-6 bg-background p-6">
      <Link href="/home" className="flex items-center">
        <Logo size="md" />
      </Link>
      <AcceptInvitationView invitationId={id} userEmail={session.user.email} />
    </div>
  );
}
