import { useEffect, useId, useRef, type ReactNode } from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/cn";

export function Modal({
  open,
  onClose,
  title,
  children,
  footer,
  size = "md",
}: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  size?: "sm" | "md" | "lg" | "xl";
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const requestClose = () => {
    if (ref.current?.querySelector('[aria-busy="true"]')) return;
    onClose();
  };

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    if (!open && el.open) el.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        requestClose();
      }}
      className={cn(
        "m-auto max-h-[90vh] w-[calc(100%-32px)] rounded-2xl border-0 bg-surface-container-lowest p-0 text-on-surface shadow-lg backdrop:bg-on-surface/50",
        { sm: "max-w-md", md: "max-w-xl", lg: "max-w-3xl", xl: "max-w-5xl" }[size],
      )}
    >
      {open && (
        <div className="flex max-h-[90vh] flex-col">
          <div className="flex items-center justify-between gap-4 border-b border-outline-variant/30 px-6 pb-3 pt-5">
            <h2 id={titleId} className="m-0 text-xl font-bold md:text-2xl">
              {title}
            </h2>
            <button type="button" onClick={requestClose} aria-label="Tutup" className="rounded-full p-2 hover:bg-surface-container">
              <X className="size-5" />
            </button>
          </div>
          <div className="overflow-y-auto px-6 py-5">{children}</div>
          {footer && <div className="flex justify-end gap-2 border-t border-outline-variant/30 px-6 py-4">{footer}</div>}
        </div>
      )}
    </dialog>
  );
}
