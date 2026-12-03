import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
export const money = (cents: number = 0, compact = false) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: compact ? 1 : 2,
    ...(compact ? { notation: "compact" as const } : {}),
  }).format(cents / 100);
export const percent = (n: number | null) =>
  n === null ? "—" : `${n.toFixed(1)}%`;
export const date = (d: string) =>
  d
    ? new Date(d).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
        timeZone: "UTC",
      })
    : "—";
export const today = () => new Date().toISOString().slice(0, 10);
export const csvCell = (value: unknown) => {
  const safe =
    typeof value === "string" && /^[=+\-@\t\r]/.test(value)
      ? "'" + value
      : String(value ?? "");
  return '"' + safe.replace(/"/g, '""') + '"';
};
