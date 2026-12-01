import { useEffect } from "react";
import { Link, useRouteError } from "react-router";
import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { PageBody, PageHeader } from "@/components/ui/Page";

/** Gagal memuat potongan halaman (lazy import), biasanya karena dashboard baru saja diperbarui. */
function isStaleChunk(error: unknown) {
  const message = error instanceof Error ? error.message : String(error ?? "");
  return /dynamically imported module|Importing a module script failed|Loading chunk/i.test(message);
}

function ErrorBody({ error }: { error: unknown }) {
  const stale = isStaleChunk(error);
  return (
    <div role="alert" className="flex max-w-xl flex-col gap-3 border border-secondary bg-secondary-fixed px-5 py-4 text-sm text-on-secondary-fixed">
      <span className="flex items-center gap-2 font-semibold">
        <AlertTriangle className="size-4 flex-none" aria-hidden />
        {stale ? "Versi dashboard baru tersedia." : "Halaman ini mengalami gangguan."}
      </span>
      <span className="text-ink/80">
        {stale
          ? "Muat ulang halaman untuk memakai versi terbaru."
          : "Data Anda aman. Muat ulang halaman; bila masih terjadi, laporkan ke pengelola sistem beserta langkah yang Anda lakukan."}
      </span>
      <span className="flex flex-wrap items-center gap-3">
        <Button size="sm" variant="accent" onClick={() => window.location.reload()}>
          Muat ulang
        </Button>
        <Link to="/" className="font-semibold text-primary underline">
          Kembali ke Ringkasan
        </Link>
      </span>
    </div>
  );
}

function useLoggedRouteError() {
  const error = useRouteError();
  useEffect(() => {
    console.error(error);
  }, [error]);
  return error;
}

/** Error di dalam satu halaman: sidebar & header tetap bisa dipakai. */
export function RouteErrorPage() {
  const error = useLoggedRouteError();
  return (
    <>
      <PageHeader crumbs={[{ label: "Beranda", to: "/" }, { label: "Gangguan" }]} title="Terjadi kesalahan" />
      <PageBody>
        <ErrorBody error={error} />
      </PageBody>
    </>
  );
}

/** Error di luar kerangka dashboard (login, kerangka itu sendiri). */
export function RootErrorPage() {
  const error = useLoggedRouteError();
  return (
    <main className="flex min-h-screen items-center justify-center bg-paper p-6">
      <ErrorBody error={error} />
    </main>
  );
}
