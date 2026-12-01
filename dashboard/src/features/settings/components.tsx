import type { ReactNode } from "react";
import { Switch } from "@/components/ui/Field";

/** Judul sub-halaman Setting + keterangan singkat. */
export function SettingsSection({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return (
    <section className="civic-card max-w-[820px] gap-4 p-5 md:p-6">
      <div className="flex flex-col gap-1 border-b border-outline-variant/40 pb-2.5">
        <h2 className="m-0 text-2xl font-bold">{title}</h2>
        {description && <span className="text-[13.5px] text-on-surface-variant">{description}</span>}
      </div>
      {children}
    </section>
  );
}

/** Baris pengaturan dengan sakelar di kanan. */
export function ToggleRow({
  title,
  description,
  checked,
  onChange,
  disabled,
}: {
  title: string;
  description?: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 border-b border-outline-variant/30 py-3">
      <span className="flex flex-col gap-0.5">
        <span className="text-sm font-semibold">{title}</span>
        {description && <span className="text-[12.5px] text-ink/60">{description}</span>}
      </span>
      <Switch checked={checked} onChange={onChange} label={title} disabled={disabled} />
    </div>
  );
}

/** Label kecil bergaris bawah untuk sub-bagian (mis. "Sesi aktif"). */
export function SubHeading({ children }: { children: ReactNode }) {
  return <span className="eyebrow border-b border-outline-variant pb-2">{children}</span>;
}
