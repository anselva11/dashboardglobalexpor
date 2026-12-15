import Link from "next/link";
import { Clock } from "lucide-react";
import { AuthShell } from "@/components/auth/auth-shell";
import { Button } from "@/components/ui/button";

export default function PendingApprovalPage() {
  return (
    <AuthShell
      title="Pending Administrator Approval"
      subtitle="Your registration is verified and awaiting Super Administrator authorization."
    >
      <div className="space-y-4 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-amber-100 text-amber-700">
          <Clock className="h-6 w-6" />
        </div>
        <p className="text-xs text-slate-600 leading-relaxed">
          For corporate security, all new PT Global Expor Indonesia accounts start in{" "}
          <strong>Pending Approval</strong> status. Once the Super Administrator
          approves your account and assigns your role, you will be able to access
          the dashboard.
        </p>
        <Button asChild variant="outline" className="w-full">
          <Link href="/auth/sign-in">Return to Sign In</Link>
        </Button>
      </div>
    </AuthShell>
  );
}
