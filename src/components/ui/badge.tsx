import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium",
  {
    variants: {
      variant: {
        default: "border-slate-200 bg-slate-100 text-slate-800",
        navy: "border-[#102B50]/20 bg-[#102B50]/10 text-[#102B50]",
        blue: "border-[#2874C7]/20 bg-[#2874C7]/10 text-[#2874C7]",
        success: "border-emerald-200 bg-emerald-50 text-emerald-800",
        warning: "border-amber-200 bg-amber-50 text-amber-800",
        danger: "border-red-200 bg-red-50 text-red-800",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export function statusBadgeVariant(
  status: string | null | undefined
): BadgeProps["variant"] {
  const s = (status ?? "").toUpperCase();
  if (
    ["ACTIVE", "VERIFIED", "APPROVED", "PAID", "COMPLETED", "DELIVERED", "COMPLIANT_APPROVED", "MATCHED"].includes(s)
  ) {
    return "success";
  }
  if (
    ["PENDING_APPROVAL", "PENDING_REVIEW", "PENDING", "IN_PROGRESS", "PARTIAL", "UNDER_REVIEW", "NEGOTIATION", "EXECUTING", "IN_TRANSIT", "SEARCHING"].includes(s)
  ) {
    return "warning";
  }
  if (
    ["REJECTED", "SUSPENDED", "CANCELLED", "OVERDUE", "NON_COMPLIANT_REJECTED"].includes(s)
  ) {
    return "danger";
  }
  if (["DRAFT", "UNPAID", "UNVERIFIED", "NOT_STARTED"].includes(s)) {
    return "default";
  }
  return "blue";
}
