import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { StandardVariable } from "@/lib/types";

/** Panel variabel standar; klik untuk menyisipkan di posisi kursor editor. */
export function VariablePanel({ onInsert }: { onInsert: (key: string) => void }) {
  const vars = useQuery({ queryKey: ["templates", "variables"], queryFn: () => api<{ data: StandardVariable[] }>("/letter-templates/variables"), staleTime: Infinity });
  const groups = new Map<string, StandardVariable[]>();
  for (const v of vars.data?.data ?? []) groups.set(v.group, [...(groups.get(v.group) ?? []), v]);

  return (
    <div className="flex flex-col gap-2">
      <span className="text-xs text-ink/70">Sisipkan variabel (klik di posisi kursor)</span>
      {[...groups].map(([group, list]) => (
        <div key={group} className="flex flex-col gap-1">
          <span className="eyebrow">{group}</span>
          <div className="flex flex-wrap gap-1">
            {list.map((v) => (
              <button
                key={v.key}
                type="button"
                title={v.label}
                onMouseDown={(e) => {
                  e.preventDefault(); // jangan pindahkan fokus dari editor
                  onInsert(v.key);
                }}
                onClick={(e) => {
                  if (e.detail === 0) onInsert(v.key); // Enter/Spasi dari keyboard
                }}
                className="tpl-var border border-transparent hover:border-[#5a4300]"
              >
                [{v.key}]
              </button>
            ))}
          </div>
        </div>
      ))}
      <span className="text-[12px] text-muted">
        Variabel standar terisi otomatis. Untuk isian dari warga, ketik sendiri mis. <span className="font-mono">[keperluan]</span>.
      </span>
    </div>
  );
}
