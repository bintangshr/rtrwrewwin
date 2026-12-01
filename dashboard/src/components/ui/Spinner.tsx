import { Loader2 } from "lucide-react";

export function Spinner({ label = "Memuat…" }: { label?: string }) {
  return (
    <div role="status" className="flex items-center gap-2.5 py-10 text-sm text-on-surface-variant">
      <Loader2 className="size-4 animate-spin text-primary" aria-hidden />
      {label}
    </div>
  );
}

export function FullPageSpinner() {
  return (
    <div className="grid min-h-screen place-items-center bg-background px-4">
      <Spinner label="Memuat dashboard…" />
    </div>
  );
}
