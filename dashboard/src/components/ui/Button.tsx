import { forwardRef, type ButtonHTMLAttributes } from "react";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/cn";

type Variant = "primary" | "accent" | "outline" | "ghost" | "danger" | "link";
type Size = "sm" | "md";

const VARIANTS: Record<Variant, string> = {
  primary: "bg-primary text-on-primary hover:bg-primary-container shadow-sm",
  accent: "bg-secondary text-on-secondary hover:bg-secondary-container shadow-sm",
  outline: "border border-outline-variant bg-surface-container-lowest text-on-surface hover:bg-surface-container",
  ghost: "bg-transparent text-on-surface hover:bg-surface-container",
  danger: "border border-secondary/30 bg-secondary-fixed text-on-secondary-fixed hover:bg-secondary-fixed/80",
  link: "border-0 bg-transparent px-0 text-primary underline-offset-2 hover:underline",
};
const SIZES: Record<Size, string> = {
  sm: "min-h-9 rounded-full px-3.5 text-[13px]",
  md: "min-h-11 rounded-full px-5 text-sm",
};

type Props = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: Size; loading?: boolean };

export const Button = forwardRef<HTMLButtonElement, Props>(function Button(
  { variant = "primary", size = "md", loading, disabled, className, children, type = "button", ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cn(
        "inline-flex items-center justify-center gap-2 font-[family-name:var(--font-label)] font-semibold transition-all active:scale-[0.98] disabled:opacity-50",
        VARIANTS[variant],
        variant !== "link" && SIZES[size],
        className,
      )}
      {...rest}
    >
      {loading && <Loader2 className="size-4 animate-spin" aria-hidden />}
      {children}
    </button>
  );
});
