import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import Decimal from "decimal.js";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatCurrency(
  value: number | string | Decimal | null | undefined,
  currency = "USD"
): string {
  const num = value === null || value === undefined ? 0 : Number(value.toString());
  const safe = Number.isFinite(num) ? num : 0;
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: currency || "USD",
      minimumFractionDigits: currency === "IDR" ? 0 : 2,
      maximumFractionDigits: currency === "IDR" ? 0 : 2,
    }).format(safe);
  } catch {
    return `${currency} ${safe.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }
}

export function formatNumber(
  value: number | string | Decimal | null | undefined,
  decimals = 2
): string {
  const num = value === null || value === undefined ? 0 : Number(value.toString());
  const safe = Number.isFinite(num) ? num : 0;
  return safe.toLocaleString("en-US", {
    minimumFractionDigits: 0,
    maximumFractionDigits: decimals,
  });
}

export function formatDate(value: Date | string | null | undefined): string {
  if (!value) return "—";
  const d = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function generateReferenceCode(prefix: string): string {
  const now = new Date();
  const y = now.getFullYear().toString().slice(-2);
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  const rand = Math.random().toString(36).substring(2, 6).toUpperCase();
  return `${prefix}-${y}${m}${d}-${rand}`;
}

export type Serialized<T> = T extends Date
  ? string
  : T extends Decimal
  ? string
  : T extends Array<infer U>
  ? Array<Serialized<U>>
  : T extends object
  ? { [K in keyof T]: Serialized<T[K]> }
  : T;

/**
 * Safely converts Prisma Decimals & Dates into plain JSON-serializable values
 * for passing from Server Components / Actions to Client Components.
 */
export function serializeData<T>(data: T): Serialized<T> {
  return JSON.parse(
    JSON.stringify(data, (_key, val) => {
      if (val && typeof val === "object" && val.constructor?.name === "Decimal") {
        return val.toString();
      }
      return val;
    })
  ) as Serialized<T>;
}
