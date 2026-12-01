import { Link } from "react-router";
import { EmptyState, PageBody, PageHeader } from "@/components/ui/Page";

export function NoAccessPage() {
  return (
    <>
      <PageHeader crumbs={[{ label: "Beranda", to: "/" }, { label: "Tidak ada akses" }]} title="Tidak ada akses" />
      <PageBody>
        <div className="civic-card max-w-xl p-0">
          <EmptyState title="Menu ini tidak termasuk tugas Anda">
            Hak akses diatur Admin RW sesuai jabatan.{" "}
            <Link to="/" className="font-semibold text-primary underline">
              Kembali ke Ringkasan
            </Link>
          </EmptyState>
        </div>
      </PageBody>
    </>
  );
}

export function NotFoundPage() {
  return (
    <>
      <PageHeader crumbs={[{ label: "Beranda", to: "/" }, { label: "Tidak ditemukan" }]} title="Halaman tidak ditemukan" />
      <PageBody>
        <div className="civic-card max-w-xl p-0">
          <EmptyState title="Tautan tidak tersedia">
            Halaman ini tidak ada atau sudah dipindah.{" "}
            <Link to="/" className="font-semibold text-primary underline">
              Kembali ke Ringkasan
            </Link>
          </EmptyState>
        </div>
      </PageBody>
    </>
  );
}
