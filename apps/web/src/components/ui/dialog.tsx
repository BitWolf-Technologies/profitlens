"use client";
import { Dialog as Primitive } from "radix-ui";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";
export function Dialog({
  open,
  onOpenChange,
  title,
  description,
  children,
  wide = false,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  wide?: boolean;
}) {
  return (
    <Primitive.Root open={open} onOpenChange={onOpenChange}>
      <Primitive.Portal>
        <Primitive.Overlay className="fixed inset-0 z-50 bg-olive-950/50 backdrop-blur-[2px]" />
        <Primitive.Content
          className={cn(
            "fixed left-1/2 top-1/2 z-50 flex max-h-[calc(100dvh_-_2rem)] w-[calc(100%_-_2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-2xl",
            wide && "max-w-2xl",
          )}
        >
          <Primitive.Title className="shrink-0 pr-8 text-xl font-semibold tracking-tight">
            {title}
          </Primitive.Title>
          <Primitive.Description className="mt-1 shrink-0 text-sm text-[var(--subtle)]">
            {description ||
              "Changes are saved to your isolated fictional workspace."}
          </Primitive.Description>
          <Primitive.Close
            aria-label="Close dialog"
            className="absolute right-4 top-4 rounded p-1 hover:bg-[var(--muted)]"
          >
            <X size={19} />
          </Primitive.Close>
          <div
            className="scrollbar mt-6 min-h-0 overflow-y-auto overscroll-contain pr-1"
            role="region"
            aria-label={`${title} content`}
            tabIndex={0}
          >
            {children}
          </div>
        </Primitive.Content>
      </Primitive.Portal>
    </Primitive.Root>
  );
}
