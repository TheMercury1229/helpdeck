"use client";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { ModeToggle } from "@/components/ui/mode-toggle";
import { toast } from "sonner";

export default function Home() {
  const showToast = () => {
    toast.success("Toast clicked");
  };
  return (
    <div className="w-full h-full flex items-center justify-center gap-3 flex-col">
      <Button onClick={showToast}>Hello</Button>
      <ModeToggle />
    </div>
  );
}
