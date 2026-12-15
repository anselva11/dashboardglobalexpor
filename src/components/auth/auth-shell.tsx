import React from "react";
import { ShieldCheck, Globe2, Lock } from "lucide-react";

interface AuthShellProps {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}

export function AuthShell({ title, subtitle, children }: AuthShellProps) {
  return (
    <div className="flex min-h-screen flex-col lg:flex-row bg-[#F5F7FA]">
      {/* Corporate Left Brand Panel */}
      <div className="hidden lg:flex lg:w-[44%] flex-col justify-between bg-[#102B50] p-10 text-white">
        <div>
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-md bg-[#2874C7] font-bold text-white shadow-sm">
              GEI
            </div>
            <div>
              <p className="text-sm font-semibold tracking-wide uppercase">
                PT Global Expor Indonesia
              </p>
              <p className="text-xs text-slate-300">
                Enterprise Trading &amp; Export-Import Platform
              </p>
            </div>
          </div>

          <div className="mt-16 max-w-md space-y-4">
            <h2 className="text-2xl font-semibold leading-snug tracking-tight">
              Centralized International Trade, Undername &amp; Financial Operations
            </h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              Authorized internal portal for managing verified suppliers, international
              buyers, customs HS codes, export-import contracts, undername compliance,
              quotations, invoices, and executive reporting.
            </p>
          </div>
        </div>

        <div className="space-y-4 border-t border-white/15 pt-6 text-xs text-slate-300">
          <div className="flex items-center gap-3">
            <ShieldCheck className="h-4 w-4 text-[#60A5FA]" />
            <span>Role-Based Access Control &amp; PostgreSQL Row Level Security</span>
          </div>
          <div className="flex items-center gap-3">
            <Globe2 className="h-4 w-4 text-[#60A5FA]" />
            <span>Multi-Currency Decimal Accounting &amp; Compliance Audit Trails</span>
          </div>
          <div className="flex items-center gap-3">
            <Lock className="h-4 w-4 text-[#60A5FA]" />
            <span>Super Administrator approval required for all employee accounts</span>
          </div>
        </div>
      </div>

      {/* Right Auth Form Panel */}
      <div className="flex flex-1 flex-col items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md">
          <div className="mb-6 flex items-center gap-2.5 lg:hidden">
            <div className="flex h-9 w-9 items-center justify-center rounded-md bg-[#102B50] font-bold text-white">
              GEI
            </div>
            <div>
              <p className="text-sm font-semibold text-[#102B50]">
                PT Global Expor Indonesia
              </p>
              <p className="text-[11px] text-slate-500">Enterprise Management ERP</p>
            </div>
          </div>

          <div className="rounded-lg border border-slate-200 bg-white p-7 shadow-sm">
            <div className="mb-6">
              <h1 className="text-xl font-semibold text-[#102B50]">{title}</h1>
              <p className="mt-1 text-xs text-slate-500">{subtitle}</p>
            </div>
            {children}
          </div>

          <p className="mt-6 text-center text-[11px] text-slate-400">
            &copy; {new Date().getFullYear()} PT Global Expor Indonesia. Authorized Personnel Only.
          </p>
        </div>
      </div>
    </div>
  );
}
