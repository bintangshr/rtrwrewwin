import type { HTMLAttributes, ReactNode, TdHTMLAttributes, ThHTMLAttributes } from "react";
import { cn } from "@/lib/cn";

export function Table({ children, className, framed }: { children: ReactNode; className?: string; framed?: boolean }) {
  return (
    <div className={cn("overflow-x-auto", framed && "civic-table-wrap")}>
      <table className={cn("w-full border-collapse text-sm", className)}>{children}</table>
    </div>
  );
}

export function Th({ className, ...rest }: ThHTMLAttributes<HTMLTableCellElement>) {
  return (
    <th
      className={cn(
        "eyebrow border-b border-outline-variant/50 bg-surface-container-low/60 px-3 py-3 text-left font-normal first:pl-4 last:pr-4",
        className,
      )}
      {...rest}
    />
  );
}

export function Td({ className, ...rest }: TdHTMLAttributes<HTMLTableCellElement>) {
  return <td className={cn("border-b border-outline-variant/30 px-3 py-3.5 align-middle first:pl-4 last:pr-4", className)} {...rest} />;
}

export function Tr({ className, onClick, onKeyDown, ...rest }: HTMLAttributes<HTMLTableRowElement>) {
  if (!onClick) return <tr className={className} onKeyDown={onKeyDown} {...rest} />;
  return (
    <tr
      tabIndex={0}
      className={cn(
        "cursor-pointer hover:bg-surface-container-low focus-visible:bg-surface-container-low focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary",
        className,
      )}
      onClick={onClick}
      onKeyDown={(e) => {
        onKeyDown?.(e);
        if (e.defaultPrevented || e.target !== e.currentTarget) return;
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          e.currentTarget.click();
        }
      }}
      {...rest}
    />
  );
}
