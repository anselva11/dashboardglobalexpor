import Link from "next/link";
import { MailCheck } from "lucide-react";
import { AuthShell } from "@/components/auth/auth-shell";
import { Button } from "@/components/ui/button";

export default function VerifyEmailPage() {
  return (
    <AuthShell
      title="Email Verification Required"
      subtitle="Verify your corporate work email address to continue."
    >
      <div className="space-y-4 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#2874C7]/10 text-[#2874C7]">
          <MailCheck className="h-6 w-6" />
        </div>
        <p className="text-xs text-slate-600 leading-relaxed">
          A verification email has been dispatched to your work email address. Please
          click the verification link in your inbox, then return to sign in.
        </p>
        <Button asChild className="w-full">
          <Link href="/auth/sign-in">Return to Sign In</Link>
        </Button>
      </div>
    </AuthShell>
  );
}
