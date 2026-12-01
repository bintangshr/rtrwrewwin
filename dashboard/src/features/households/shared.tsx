import type { ReactNode } from "react";
import { isRwFull } from "@/lib/format";
import type { Me } from "@/lib/types";

/** Ketua RW (semua RT) serta Ketua & Sekretaris RT (RT sendiri) mengelola data warga; Sekretaris RW, Bendahara & staf hanya melihat. */
export const canManageHouseholds = (me: Me) => isRwFull(me) || (me.role === "RT_ADMIN" && (me.position === "KETUA" || me.position === "SEKRETARIS"));
/** Melihat NIK lengkap & foto KTP (tercatat di audit log). */
export const canViewIdentity = (me: Me) => canManageHouseholds(me);

/** Judul bagian bernomor seperti desain form ("01 Kepala keluarga"). */
export function NumberedSection({
  no,
  title,
  description,
  action,
  children,
}: {
  no: string;
  title: string;
  description?: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-3.5">
      <div className="flex items-baseline justify-between gap-3 border-b border-outline-variant pb-2">
        <div className="flex items-baseline gap-3">
          <span className="font-mono text-xs text-ink/60">{no}</span>
          <div className="flex flex-col gap-0.5">
            <h2 className="m-0 text-[23px]">{title}</h2>
            {description && <span className="text-[13px] text-ink/60">{description}</span>}
          </div>
        </div>
        {action}
      </div>
      <div className="civic-card gap-4 p-5 md:p-6">{children}</div>
    </section>
  );
}

/** Pasangan label–nilai untuk tampilan baca. */
export function InfoItem({ label, children, mono }: { label: string; children: ReactNode; mono?: boolean }) {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-xs text-ink/60">{label}</span>
      <span className={mono ? "font-mono text-sm" : "text-sm font-semibold"}>{children || <span className="font-normal text-faint">–</span>}</span>
    </div>
  );
}

export const RESIDENCE_LABEL = { OWNED: "Milik sendiri", RENTED: "Kontrak" } as const;
