"use client";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  useReactTable,
  getCoreRowModel,
  flexRender,
  type ColumnDef,
} from "@tanstack/react-table";
import {
  ChevronLeft,
  ChevronRight,
  Search,
  ArrowUpDown,
  Loader2,
  AlertCircle,
  Inbox,
  Check,
  X,
  Download,
} from "lucide-react";
import { Button } from "./ui/button";
import { Dialog } from "./ui/dialog";
import { cn } from "@/lib/utils";
export function Badge({
  children,
  tone,
}: {
  children: React.ReactNode;
  tone?: string;
}) {
  const label = typeof children === "string" ? children : "";
  const state =
    tone ||
    (["approved", "paid", "completed", "done"].includes(label)
      ? "green"
      : ["rejected", "critical"].includes(label)
        ? "red"
        : ["pending", "issued", "warning", "on-hold"].includes(label)
          ? "amber"
          : "blue");
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded px-2 py-1 text-[10px] font-semibold capitalize whitespace-nowrap",
        state === "green"
          ? "bg-forest-500/10 text-brand dark:text-forest-400"
          : state === "red"
            ? "bg-red-500/10 text-red-600 dark:text-red-400"
            : state === "amber"
              ? "bg-amber-500/10 text-amber-700 dark:text-amber-400"
              : "bg-accent/15 text-secondary dark:text-accent",
      )}
    >
      <span className="h-1 w-1 rounded-full bg-current" />
      {children}
    </span>
  );
}
export function Loading() {
  return (
    <div role="status" aria-label="Loading data" className="grid gap-5">
      <div className="h-10 w-64 animate-pulse rounded bg-[var(--border)]" />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[1, 2, 3, 4].map((n) => (
          <div
            key={n}
            className="h-32 animate-pulse rounded-lg bg-[var(--border)]"
          />
        ))}
      </div>
      <div className="h-72 animate-pulse rounded-lg bg-[var(--border)]" />
    </div>
  );
}
export function ErrorState({
  error,
  retry,
}: {
  error: Error;
  retry: () => void;
}) {
  return (
    <div
      role="alert"
      className="panel flex flex-col items-center gap-3 p-10 text-center"
    >
      <AlertCircle className="text-red-500" />
      <h2 className="font-semibold">We couldn’t load this view</h2>
      <p className="max-w-lg text-sm text-[var(--subtle)]">{error.message}</p>
      <Button onClick={retry} variant="outline">
        Try again
      </Button>
    </div>
  );
}
export function Empty({
  title = "Nothing here yet",
  detail = "Add a record or adjust your filters to get started.",
}: {
  title?: string;
  detail?: string;
}) {
  return (
    <div className="flex flex-col items-center gap-2 px-6 py-14 text-center">
      <Inbox className="mb-2 text-[var(--subtle)]" size={26} />
      <h3 className="font-medium">{title}</h3>
      <p className="text-xs text-[var(--subtle)]">{detail}</p>
    </div>
  );
}
export interface Field {
  name: string;
  label: string;
  type?:
    "text" | "number" | "date" | "email" | "password" | "select" | "textarea";
  options?: { value: string; label: string }[];
  required?: boolean;
  min?: number;
  max?: number;
  step?: number;
  hint?: string;
}
export function FormDialog({
  open,
  setOpen,
  title,
  fields,
  initial = {},
  submit,
  description,
}: {
  open: boolean;
  setOpen: (v: boolean) => void;
  title: string;
  fields: Field[];
  initial?: any;
  submit: (data: any) => Promise<void>;
  description?: string;
}) {
  return (
    <Dialog
      open={open}
      onOpenChange={setOpen}
      title={title}
      description={description}
      wide
    >
      <RecordForm
        key={open ? "open" : "closed"}
        fields={fields}
        initial={initial}
        submit={async (data) => {
          await submit(data);
          setOpen(false);
        }}
        cancel={() => setOpen(false)}
      />
    </Dialog>
  );
}
export function RecordForm({
  fields,
  initial = {},
  submit,
  cancel,
}: {
  fields: Field[];
  initial?: any;
  submit: (data: any) => Promise<void>;
  cancel?: () => void;
}) {
  const shape: any = {};
  fields.forEach((f) => {
    shape[f.name] =
      f.type === "number"
        ? z
            .number()
            .min(f.min ?? 0)
            .max(f.max ?? 100000000)
        : f.required === false
          ? z.string().max(2000)
          : f.type === "email"
            ? z.email()
            : z.string().trim().min(1, "This field is required").max(2000);
  });
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(z.object(shape)),
    defaultValues: Object.fromEntries(
      fields.map((f) => [
        f.name,
        initial[f.name] ??
          (f.type === "select"
            ? f.options?.[0]?.value || ""
            : f.type === "number"
              ? 0
              : ""),
      ]),
    ),
  });
  const [error, setError] = useState("");
  return (
    <form
      onSubmit={handleSubmit(async (data) => {
        try {
          setError("");
          await submit(data);
        } catch (e) {
          setError((e as Error).message);
        }
      })}
      className="space-y-5"
    >
      <div className="grid gap-4 sm:grid-cols-2">
        {fields.map((f) => (
          <div
            key={f.name}
            className={f.type === "textarea" ? "sm:col-span-2" : ""}
          >
            <label
              htmlFor={`f-${f.name}`}
              className="mb-1.5 block text-xs font-medium"
            >
              {f.label}
              {f.required !== false && (
                <span className="ml-1 text-brand">*</span>
              )}
            </label>
            {f.type === "select" ? (
              <select
                id={`f-${f.name}`}
                {...register(f.name)}
                aria-invalid={!!errors[f.name]}
              >
                {!f.options?.length && (
                  <option value="">No available records</option>
                )}
                {f.options?.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            ) : f.type === "textarea" ? (
              <textarea id={`f-${f.name}`} {...register(f.name)} rows={3} />
            ) : (
              <input
                id={`f-${f.name}`}
                type={f.type || "text"}
                min={f.min}
                max={f.max}
                step={f.step || (f.type === "number" ? 1 : undefined)}
                {...register(f.name, { valueAsNumber: f.type === "number" })}
                aria-invalid={!!errors[f.name]}
                aria-describedby={errors[f.name] ? `e-${f.name}` : undefined}
              />
            )}{" "}
            {f.hint && (
              <p className="mt-1 text-[10px] text-[var(--subtle)]">{f.hint}</p>
            )}
            {errors[f.name] && (
              <p id={`e-${f.name}`} className="mt-1 text-xs text-red-500">
                {String(errors[f.name]?.message)}
              </p>
            )}
          </div>
        ))}
      </div>
      {error && (
        <p
          role="alert"
          className="rounded-md bg-red-500/10 p-3 text-xs text-red-600"
        >
          {error}
        </p>
      )}
      <div className="flex justify-end gap-2 border-t border-[var(--border)] pt-4">
        {cancel && (
          <Button type="button" variant="outline" onClick={cancel}>
            Cancel
          </Button>
        )}
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting && <Loader2 size={15} className="animate-spin" />}
          {isSubmitting ? "Saving…" : "Save changes"}
        </Button>
      </div>
    </form>
  );
}
export function Confirm({
  open,
  setOpen,
  title,
  detail,
  action,
  destructive = false,
}: {
  open: boolean;
  setOpen: (v: boolean) => void;
  title: string;
  detail: string;
  action: () => Promise<void>;
  destructive?: boolean;
}) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  return (
    <Dialog
      open={open}
      onOpenChange={setOpen}
      title={title}
      description={detail}
    >
      <div className="flex justify-end gap-2">
        {error && (
          <p role="alert" className="text-xs text-red-500">
            {error}
          </p>
        )}
        <Button variant="outline" onClick={() => setOpen(false)}>
          Cancel
        </Button>
        <Button
          variant={destructive ? "destructive" : "default"}
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            try {
              await action();
              setOpen(false);
            } catch (e) {
              setError((e as Error).message);
            } finally {
              setBusy(false);
            }
          }}
        >
          {busy ? "Working…" : "Confirm"}
        </Button>
      </div>
    </Dialog>
  );
}
export function ReviewButtons({
  row,
  canReview,
  onDecision,
}: {
  row: any;
  canReview: boolean;
  onDecision: (row: any, status: string) => void;
}) {
  if (row.status !== "pending" || !canReview) return null;
  return (
    <div className="flex justify-end gap-1">
      <Button
        variant="outline"
        size="sm"
        aria-label={`Approve ${row.description || row.note || "entry"}`}
        onClick={() => onDecision(row, "approved")}
      >
        <Check size={13} />
        Approve
      </Button>
      <Button
        variant="ghost"
        size="icon"
        aria-label="Reject entry"
        onClick={() => onDecision(row, "rejected")}
      >
        <X size={14} />
      </Button>
    </div>
  );
}
export function DataTable({
  columns,
  items,
  total,
  page,
  pages,
  setPage,
  sort,
  setSort,
  order,
  setOrder,
  q,
  setQ,
  status,
  setStatus,
  statuses = [],
  searchLabel = "Search records…",
}: {
  columns: ColumnDef<any, any>[];
  items: any[];
  total: number;
  page: number;
  pages: number;
  setPage: (n: number) => void;
  sort: string;
  setSort: (s: string) => void;
  order: string;
  setOrder: (s: string) => void;
  q: string;
  setQ: (s: string) => void;
  status?: string;
  setStatus?: (s: string) => void;
  statuses?: string[];
  searchLabel?: string;
}) {
  const table = useReactTable({
    data: items,
    columns,
    getCoreRowModel: getCoreRowModel(),
  });
  return (
    <div className="panel overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="relative w-full sm:w-72">
          <Search
            size={15}
            className="absolute left-3 top-3 text-[var(--subtle)]"
          />
          <input
            aria-label={searchLabel}
            placeholder={searchLabel}
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
            className="pl-9 text-xs"
          />
        </div>
        <div className="flex items-center gap-3">
          {setStatus && (
            <select
              aria-label="Filter by status"
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(1);
              }}
              className="w-36 text-xs"
            >
              <option value="">All statuses</option>
              {statuses.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          )}
          <span className="text-xs text-[var(--subtle)]">
            {total.toLocaleString()} records
          </span>
        </div>
      </div>
      <div className="scrollbar overflow-x-auto">
        <table>
          <thead>
            {table.getHeaderGroups().map((g) => (
              <tr key={g.id}>
                {g.headers.map((h) => (
                  <th key={h.id}>
                    {"accessorKey" in h.column.columnDef &&
                    h.column.getCanSort() ? (
                      <button
                        className="flex items-center gap-2"
                        onClick={() => {
                          setSort(h.column.id);
                          setOrder(
                            sort === h.column.id && order === "asc"
                              ? "desc"
                              : "asc",
                          );
                          setPage(1);
                        }}
                      >
                        {flexRender(h.column.columnDef.header, h.getContext())}
                        <ArrowUpDown size={10} />
                      </button>
                    ) : (
                      flexRender(h.column.columnDef.header, h.getContext())
                    )}
                  </th>
                ))}
              </tr>
            ))}
          </thead>
          <tbody>
            {table.getRowModel().rows.map((r) => (
              <tr key={r.id}>
                {r.getVisibleCells().map((c) => (
                  <td key={c.id}>
                    {flexRender(c.column.columnDef.cell, c.getContext())}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        {!items.length && <Empty />}
      </div>
      <div className="flex items-center justify-between border-t border-[var(--border)] px-5 py-3">
        <span className="text-[11px] text-[var(--subtle)]">
          Page {page} of {Math.max(1, pages)}
        </span>
        <div className="flex gap-1">
          <Button
            variant="outline"
            size="icon"
            aria-label="Previous page"
            disabled={page <= 1}
            onClick={() => setPage(page - 1)}
          >
            <ChevronLeft size={15} />
          </Button>
          <Button
            variant="outline"
            size="icon"
            aria-label="Next page"
            disabled={page >= pages}
            onClick={() => setPage(page + 1)}
          >
            <ChevronRight size={15} />
          </Button>
        </div>
      </div>
    </div>
  );
}
export function DownloadButton({
  href,
  label = "Export report",
}: {
  href: string;
  label?: string;
}) {
  return (
    <Button asChild variant="outline">
      <a href={href} download>
        <Download size={15} />
        {label}
      </a>
    </Button>
  );
}
