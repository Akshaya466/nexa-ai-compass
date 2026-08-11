import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

export function StatTile({
  icon: Icon,
  label,
  value,
  hint,
  className,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  hint?: string;
  className?: string;
}) {
  return (
    <div className={cn("panel hover-lift p-4 sm:p-5", className)}>
      <div className="flex items-center gap-2 text-muted-foreground">
        <Icon className="size-4 shrink-0 text-primary" />
        <span className="min-w-0 truncate text-xs uppercase tracking-[0.14em]">{label}</span>
      </div>
      <p className="mt-3 font-display text-2xl font-semibold sm:text-3xl">{value}</p>
      {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

export function Panel({
  title,
  hint,
  action,
  children,
  className,
}: {
  title: string;
  hint?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("panel p-4 sm:p-5", className)}>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
        <div className="min-w-0">
          <h2 className="truncate text-base font-semibold">{title}</h2>
          {hint && <p className="truncate text-xs text-muted-foreground">{hint}</p>}
        </div>
        {action}
      </div>
      <div className="mt-4">{children}</div>
    </section>
  );
}

export function Tag({ children }: { children: ReactNode }) {
  return (
    <span className="rounded-full border border-border bg-secondary/60 px-2.5 py-0.5 text-xs text-muted-foreground">
      {children}
    </span>
  );
}

const statusTone: Record<string, string> = {
  Building: "border-primary/30 bg-primary/10 text-primary",
  Planning: "border-border bg-secondary text-muted-foreground",
  Review: "border-amber-400/30 bg-amber-400/10 text-amber-300",
  Shipped: "border-emerald-400/30 bg-emerald-400/10 text-emerald-300",
  New: "border-primary/30 bg-primary/10 text-primary",
  Applied: "border-border bg-secondary text-muted-foreground",
  Shortlisted: "border-emerald-400/30 bg-emerald-400/10 text-emerald-300",
  Hot: "border-orange-400/30 bg-orange-400/10 text-orange-300",
  Rising: "border-primary/30 bg-primary/10 text-primary",
  Steady: "border-border bg-secondary text-muted-foreground",
};

export function StatusBadge({ status }: { status: string }) {
  return (
    <span
      className={cn(
        "shrink-0 rounded-full border px-2.5 py-0.5 text-xs font-medium",
        statusTone[status] ?? "border-border bg-secondary text-muted-foreground",
      )}
    >
      {status}
    </span>
  );
}
