import { useEffect, useId, useRef, useState } from "react";
import { MoreHorizontal } from "lucide-react";
import { cn } from "@/lib/cn";

export type MenuItem = { label: string; onSelect: () => void; danger?: boolean; hidden?: boolean };

/** Menu aksi "⋯": tertutup saat klik di luar atau tekan Esc; bisa dioperasikan dengan keyboard. */
export function ActionMenu({ items, label = "Aksi lainnya" }: { items: MenuItem[]; label?: string }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const id = useId();
  const visible = items.filter((i) => !i.hidden);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => !root.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    root.current?.querySelector<HTMLButtonElement>("[role=menuitem]")?.focus();
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const onMenuKey = (e: React.KeyboardEvent) => {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    e.preventDefault();
    const buttons = [...(root.current?.querySelectorAll<HTMLButtonElement>("[role=menuitem]") ?? [])];
    const i = buttons.indexOf(document.activeElement as HTMLButtonElement);
    buttons[(i + (e.key === "ArrowDown" ? 1 : -1) + buttons.length) % buttons.length]?.focus();
  };

  return (
    <div ref={root} className="relative">
      <button
        type="button"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((o) => !o)}
        className="grid size-10 place-items-center rounded-full border border-outline-variant hover:bg-surface-container-low sm:size-8"
      >
        <MoreHorizontal className="size-4" />
      </button>
      {open && (
        <div
          id={id}
          role="menu"
          onKeyDown={onMenuKey}
          className="absolute right-0 top-9 z-20 flex min-w-48 flex-col rounded-xl border border-outline-variant/50 bg-surface-container-lowest py-1 shadow-md"
        >
          {visible.map((item) => (
            <button
              key={item.label}
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                item.onSelect();
              }}
              className={cn("px-3.5 py-2 text-left text-[13.5px] hover:bg-surface-container-low focus:bg-surface-container-low focus:outline-none", item.danger && "text-secondary")}
            >
              {item.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
