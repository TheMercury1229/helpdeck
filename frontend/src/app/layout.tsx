import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { RootProvider } from "@/components/providers";
import { cn } from "@/lib/utils";

const inter = Inter({ subsets: ["latin"], variable: "--font-sans" });

export const metadata: Metadata = {
  title: {
    default: "HelpDeck — Drop-in AI Support Chat with Human Handoff",
    template: "%s | HelpDeck",
  },
  description:
    "HelpDeck is a multi-tenant AI customer support platform. Create apps, upload docs, and embed a RAG-powered React chat widget with automatic human handoff, AI ticket summaries, and email replies.",
  applicationName: "HelpDeck",
  keywords: [
    "HelpDeck",
    "AI customer support",
    "RAG chatbot",
    "embeddable chat widget",
    "human handoff",
    "multi-tenant support",
    "React chat SDK",
  ],
  openGraph: {
    title: "HelpDeck — Drop-in AI Support Chat with Human Handoff",
    description:
      "Drop-in AI support chat for any website, with human handoff. Multi-tenant RAG support platform with an embeddable React widget, AI ticket summaries, and role-based team dashboard.",
    siteName: "HelpDeck",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "HelpDeck — Drop-in AI Support Chat with Human Handoff",
    description: "Drop-in AI support chat for any website, with human handoff.",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={cn("h-full", "antialiased", "font-sans", inter.variable)}
      suppressHydrationWarning
    >
      <body className="min-h-full flex flex-col">
        <RootProvider>{children}</RootProvider>
      </body>
    </html>
  );
}
