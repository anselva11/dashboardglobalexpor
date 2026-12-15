"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  BarChart3,
  Factory,
  Globe,
  Building2,
  Package,
  FileSpreadsheet,
  GitCompare,
  ArrowLeftRight,
  FileCheck2,
  Handshake,
  SearchCheck,
  Briefcase,
  Ship,
  Calculator,
  FileText,
  Receipt,
  Wallet,
  FolderLock,
  Users,
  ShieldAlert,
  Settings,
  UserCircle,
  LogOut,
  Menu,
  X,
  ChevronRight,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { AuthenticatedEmployee, PermissionKey } from "@/lib/auth/session";

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  requiredPermission?: PermissionKey;
}

interface NavGroup {
  title: string;
  items: NavItem[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    title: "Executive",
    items: [
      { label: "Executive Dashboard", href: "/dashboard", icon: LayoutDashboard },
      { label: "Reports & Analytics", href: "/reports", icon: BarChart3 },
    ],
  },
  {
    title: "Master Databases",
    items: [
      { label: "Suppliers", href: "/suppliers", icon: Factory },
      { label: "Buyers", href: "/buyers", icon: Globe },
      { label: "Clients", href: "/clients", icon: Building2 },
      { label: "Products", href: "/products", icon: Package },
      { label: "HS Codes", href: "/hs-codes", icon: FileSpreadsheet },
      { label: "Supplier-Buyer Matching", href: "/matching", icon: GitCompare },
    ],
  },
  {
    title: "Trade & Operations",
    items: [
      { label: "Export-Import Trading", href: "/trading", icon: ArrowLeftRight },
      { label: "Undername Services", href: "/undername", icon: FileCheck2 },
      { label: "Brokerage", href: "/brokerage", icon: Handshake },
      { label: "Sourcing", href: "/sourcing", icon: SearchCheck },
      { label: "Transactions", href: "/transactions", icon: Briefcase },
      { label: "Shipments & Logistics", href: "/shipments", icon: Ship },
    ],
  },
  {
    title: "Commercial & Finance",
    items: [
      { label: "Service Fee Calculator", href: "/calculator", icon: Calculator },
      { label: "Quotations", href: "/quotations", icon: FileText },
      {
        label: "Invoices",
        href: "/invoices",
        icon: Receipt,
        requiredPermission: "manage_financial_data",
      },
      {
        label: "Financial Management",
        href: "/finance",
        icon: Wallet,
        requiredPermission: "manage_financial_data",
      },
      { label: "Documents", href: "/documents", icon: FolderLock },
    ],
  },
  {
    title: "Governance & System",
    items: [
      {
        label: "User Management",
        href: "/users",
        icon: Users,
        requiredPermission: "manage_users",
      },
      {
        label: "Audit Logs",
        href: "/audit-logs",
        icon: ShieldAlert,
        requiredPermission: "manage_users",
      },
      {
        label: "System Settings",
        href: "/settings",
        icon: Settings,
        requiredPermission: "manage_users",
      },
      { label: "My Profile", href: "/profile", icon: UserCircle },
    ],
  },
];

function checkAccess(employee: AuthenticatedEmployee, perm?: PermissionKey) {
  if (!perm) return true;
  if (employee.roles.includes("super_admin")) return true;
  if (perm === "manage_financial_data" && employee.roles.includes("director")) return true;
  if (perm === "manage_users" && employee.roles.includes("director")) {
    return true;
  }
  return employee.permissions.includes(perm);
}

export function DashboardShell({
  employee,
  children,
}: {
  employee: AuthenticatedEmployee;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  async function handleSignOut() {
    setSigningOut(true);
    try {
      await fetch("/api/auth/sign-out", { method: "POST" });
      router.push("/auth/sign-in");
      router.refresh();
    } finally {
      setSigningOut(false);
    }
  }

  const sidebarContent = (
    <div className="flex h-full flex-col bg-[#102B50] text-slate-100">
      {/* Brand Header */}
      <div className="flex h-16 items-center gap-3 border-b border-white/10 px-4">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-[#2874C7] text-xs font-bold text-white">
          GEI
        </div>
        <div className="min-w-0">
          <p className="truncate text-xs font-semibold tracking-wide text-white uppercase">
            PT Global Expor Indonesia
          </p>
          <p className="truncate text-[10px] text-slate-300">
            Enterprise Trade ERP
          </p>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
        {NAV_GROUPS.map((group) => {
          const visibleItems = group.items.filter((item) => {
            if (item.href === "/users" || item.href === "/settings") {
              return (
                employee.roles.includes("super_admin") ||
                employee.permissions.includes("manage_users")
              );
            }
            return checkAccess(employee, item.requiredPermission);
          });

          if (visibleItems.length === 0) return null;

          return (
            <div key={group.title}>
              <p className="mb-1.5 px-2.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                {group.title}
              </p>
              <ul className="space-y-0.5">
                {visibleItems.map((item) => {
                  const Icon = item.icon;
                  const active =
                    pathname === item.href ||
                    (item.href !== "/dashboard" && pathname.startsWith(item.href));

                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        onClick={() => setMobileOpen(false)}
                        className={cn(
                          "flex items-center justify-between rounded-md px-2.5 py-2 text-xs font-medium transition-colors",
                          active
                            ? "bg-[#2874C7] text-white shadow-xs"
                            : "text-slate-200 hover:bg-white/10 hover:text-white"
                        )}
                      >
                        <span className="flex items-center gap-2.5 truncate">
                          <Icon className="h-4 w-4 shrink-0" />
                          <span className="truncate">{item.label}</span>
                        </span>
                        {active && <ChevronRight className="h-3.5 w-3.5 shrink-0 opacity-80" />}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </nav>

      {/* Logged-in User Footer */}
      <div className="border-t border-white/10 p-3">
        <div className="mb-2 rounded-md bg-white/5 px-3 py-2">
          <p className="truncate text-xs font-medium text-white">{employee.fullName}</p>
          <p className="truncate text-[10px] text-slate-300">
            {employee.roleNames.join(", ") || "Staff"}
          </p>
        </div>
        <button
          type="button"
          onClick={handleSignOut}
          disabled={signingOut}
          className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-xs font-medium text-slate-200 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
        >
          <LogOut className="h-3.5 w-3.5" />
          <span>{signingOut ? "Signing Out..." : "Sign Out"}</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#F5F7FA]">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 lg:block no-print">{sidebarContent}</aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden no-print">
          <div
            className="fixed inset-0 bg-slate-950/50"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 w-64">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="absolute right-2 top-3 rounded p-1 text-white/80 hover:bg-white/10"
            >
              <X className="h-4 w-4" />
            </button>
            {sidebarContent}
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex flex-1 flex-col min-w-0">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-slate-200 bg-white px-4 sm:px-6 no-print">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-md p-1.5 text-slate-600 hover:bg-slate-100 lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="hidden sm:block">
              <p className="text-xs font-medium text-slate-500">
                PT Global Expor Indonesia &bull; Internal Business Management Platform
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Link
              href="/profile"
              className="flex items-center gap-2 rounded-md border border-slate-200 px-2.5 py-1 text-xs text-slate-700 hover:bg-slate-50"
            >
              <UserCircle className="h-4 w-4 text-[#102B50]" />
              <span className="hidden sm:inline font-medium">{employee.fullName}</span>
            </Link>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
