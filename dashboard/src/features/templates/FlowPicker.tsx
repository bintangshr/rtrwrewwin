import { FLOW_LABEL } from "@/lib/format";
import type { LetterFlow } from "@/lib/types";
import { Segmented } from "@/components/ui/Page";

const NOTES: Record<LetterFlow, string> = {
  RT_RW: "Ditandatangani Ketua RT, lalu Ketua RW.",
  RW_ONLY: "Langsung ke Ketua RW, tanpa tanda tangan RT.",
  RT_ONLY: "Selesai setelah ditandatangani Ketua RT.",
};

/** Pilihan alur tanda tangan template. */
export function FlowPicker({ value, onChange }: { value: LetterFlow; onChange: (v: LetterFlow) => void }) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-xs text-ink/70">Alur tanda tangan</span>
      <Segmented
        label="Alur tanda tangan"
        value={value}
        onChange={onChange}
        options={(Object.keys(FLOW_LABEL) as LetterFlow[]).map((f) => ({ value: f, label: FLOW_LABEL[f] }))}
      />
      <span className="text-[12.5px] text-muted">{NOTES[value]}</span>
    </div>
  );
}
