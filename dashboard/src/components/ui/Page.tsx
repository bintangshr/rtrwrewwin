import type { ReactNode } from "react";
import { Link } from "react-router";
import { AlertTriangle, Clock, Inbox } from "lucide-react";
import { ApiError } from "@/lib/api";
import { cn } from "@/lib/cn";
import { Button } from "./Button";

export type Crumb = { label: string; to?: string };

export function PageHeader({ crumbs, title, aside }: { crumbs: Crumb[]; title: ReactNode; aside?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="flex min-w-0 flex-col gap-2">
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-[12.5px]">
          {crumbs.map((c, i) => (
            <span key={i} className="flex items-center gap-1.5">
              {i > 0 && <span className="text-outline">/</span>}
              {c.to && i < crumbs.length - 1 ? (
                <Link to={c.to} className="text-on-surface-variant underline underline-offset-[3px] hover:text-primary">
                  {c.label}
                </Link>
              ) : (
                <span aria-current={i === crumbs.length - 1 ? "page" : undefined} className="font-semibold text-on-surface">
                  {c.label}
                </span>
              )}
            </span>
          ))}
        </nav>
        <h1 className="m-0 text-2xl font-extrabold leading-tight tracking-tight text-on-surface md:text-3xl">{title}</h1>
      </div>
      {aside}
    </div>
  );
}

export function PageBody({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("flex flex-col gap-6 pt-6", className)}>{children}</div>;
}

export function SectionHeader({ title, action }: { title: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-outline-variant/40 pb-3">
      <h2 className="m-0 text-xl font-bold text-on-surface md:text-2xl">{title}</h2>
      {action}
    </div>
  );
}

export type Stat = { label: string; value: ReactNode; note?: ReactNode; accent?: boolean; onClick?: () => void };

export function StatStrip({ stats }: { stats: Stat[] }) {
  const cols =
    stats.length <= 1 ? "lg:grid-cols-1" : stats.length === 2 ? "lg:grid-cols-2" : stats.length === 3 ? "lg:grid-cols-3" : "lg:grid-cols-4";
  return (
    <div className={cn("grid grid-cols-1 gap-4 sm:grid-cols-2", cols)}>
      {stats.map((s, i) => {
        const Tag = s.onClick ? "button" : "div";
        return (
          <Tag
            key={i}
            {...(s.onClick
              ? {
                  type: "button" as const,
                  onClick: s.onClick,
                  "aria-label": `${s.label}${typeof s.value === "string" || typeof s.value === "number" ? `: ${s.value}` : ""}`,
                }
              : {})}
            className={cn(
              "relative flex flex-col gap-1.5 overflow-hidden rounded-2xl bg-surface-container-lowest p-5 text-left shadow-sm transition-shadow hover:shadow-md",
              s.onClick && "cursor-pointer",
            )}
          >
            <span className="eyebrow">{s.label}</span>
            <span className={cn("text-3xl font-extrabold leading-none tracking-tight md:text-4xl", s.accent ? "text-secondary" : "text-on-surface")}>
              {s.value}
            </span>
            {s.note && <span className="text-[12.5px] text-on-surface-variant">{s.note}</span>}
          </Tag>
        );
      })}
    </div>
  );
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: { value: T; label: ReactNode }[];
  value: T;
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="inline-flex flex-wrap gap-1 rounded-full bg-surface-container-low p-1"
      onKeyDown={(e) => {
        const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
        if (!step) return;
        e.preventDefault();
        const next = (Math.max(0, options.findIndex((o) => o.value === value)) + step + options.length) % options.length;
        onChange(options[next].value);
        (e.currentTarget.children[next] as HTMLElement | undefined)?.focus();
      }}
    >
      {options.map((o, i) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={o.value === value}
          tabIndex={o.value === value || (i === 0 && !options.some((x) => x.value === value)) ? 0 : -1}
          onClick={() => onChange(o.value)}
          className={cn(
            "min-h-11 rounded-full px-3.5 py-1.5 text-[13px] font-semibold transition-colors sm:min-h-[34px]",
            o.value === value ? "bg-primary text-on-primary shadow-sm" : "text-on-surface-variant hover:bg-surface-container",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function EmptyState({
  title,
  children,
  action,
}: {
  title: string;
  children?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="civic-empty">
      <Inbox className="size-6 text-outline" aria-hidden />
      <p className="m-0 text-xl font-bold leading-snug text-on-surface">{title}</p>
      {children && <div className="text-sm text-on-surface-variant">{children}</div>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const message = error instanceof ApiError ? error.message : "Terjadi kesalahan saat memuat data.";
  return (
    <div role="alert" className="civic-callout civic-callout-urgent flex items-center justify-between gap-4">
      <span className="flex items-center gap-2">
        <AlertTriangle className="size-4" aria-hidden />
        {message}
      </span>
      {onRetry && (
        <Button size="sm" variant="outline" onClick={onRetry}>
          Coba lagi
        </Button>
      )}
    </div>
  );
}

export function PendingNotice({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="civic-callout flex items-start gap-2.5 text-[13.5px]">
      <Clock className="mt-0.5 size-4 flex-none text-primary" aria-hidden />
      <span className="flex flex-col gap-0.5">
        <strong>{title}</strong>
        <span className="text-on-surface-variant">{children}</span>
      </span>
    </div>
  );
}

export function Pagination({
  page,
  pageSize,
  total,
  onChange,
}: {
  page: number;
  pageSize: number;
  total: number;
  onChange: (page: number) => void;
}) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (pages <= 1) return null;
  return (
    <div className="flex items-center justify-between gap-3 text-[13px] text-on-surface-variant">
      <span>
        {(page - 1) * pageSize + 1}–{Math.min(page * pageSize, total)} dari {total}
      </span>
      <div className="flex gap-2">
        <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => onChange(page - 1)}>
          ← Sebelumnya
        </Button>
        <Button size="sm" variant="outline" disabled={page >= pages} onClick={() => onChange(page + 1)}>
          Berikutnya →
        </Button>
      </div>
    </div>
  );
}
