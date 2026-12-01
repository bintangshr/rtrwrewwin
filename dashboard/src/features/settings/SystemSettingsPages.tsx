import { useState, type ReactNode } from "react";
import { Link } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { useMe } from "@/auth/AuthProvider";
import { api } from "@/lib/api";
import type { RtSummary } from "@/lib/types";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { ErrorState, PageBody, PageHeader, PendingNotice } from "@/components/ui/Page";
import { RowsSkeleton } from "@/components/ui/Skeleton";
import { CctvPending } from "@/features/cctv/CctvPending";
import { SettingsSection } from "./components";

function Shell({ label, children }: { label: string; children: ReactNode }) {
  return (
    <>
      <PageHeader crumbs={[{ label: "Beranda", to: "/" }, { label: "Setting" }, { label }]} title={label} />
      <PageBody>{children}</PageBody>
    </>
  );
}

/** Daftar RT dari API (hanya baca). Penambahan RT dilakukan tim teknis saat penyiapan wilayah. */
export function RegionSettingsPage() {
  const me = useMe();
  const rts = useQuery({ queryKey: ["rts"], queryFn: () => api<{ data: RtSummary[] }>("/rts") });
  return (
    <Shell label="Wilayah & RT">
      <SettingsSection title="Wilayah & RT" description={`Daftar RT di bawah ${me.rw?.name ?? "RW"}. Pengurus diatur di menu Admin RT.`}>
        {rts.isPending && <RowsSkeleton header={false} columns="70px minmax(0,1fr) 80px 90px" rows={8} label="Memuat RT…" />}
        {rts.isError && <ErrorState error={rts.error} onRetry={() => rts.refetch()} />}
        <div className="flex flex-col">
          {rts.data?.data.map((r) => (
            <div key={r.id} className="grid grid-cols-[70px_minmax(0,1fr)_80px_auto] items-center gap-3 border-b border-outline-variant/30 py-3 text-sm">
              <span className="font-bold">{r.code}</span>
              <span>Ketua: {r.officers.KETUA?.name ?? <span className="text-muted">belum diisi</span>}</span>
              <span className="text-muted">{r.householdCount} KK</span>
              <Link to="/admin-rt" className="text-[13px] font-bold text-primary hover:underline">
                Pengurus →
              </Link>
            </div>
          ))}
        </div>
        <p className="m-0 text-[13px] text-muted">Perlu menambah atau menggabungkan RT? Hubungi tim teknis Rewwin agar data warga & keuangan ikut dipindahkan dengan benar.</p>
      </SettingsSection>
    </Shell>
  );
}

const WARGA_EVENTS = [
  ["Surat", "Surat selesai ditandatangani, perlu diperbaiki, atau ditolak"],
  ["Pengaduan", "Status pengaduan berubah, beserta catatan pengurus"],
  ["Pengumuman", "Pengumuman baru dari RT / RW"],
  ["Akun", "Pendaftaran di aplikasi disetujui pengurus"],
  ["Darurat", "Peringatan darurat dari warga lain se-RW"],
] as const;

const notifSupported = () => typeof window !== "undefined" && "Notification" in window && window.isSecureContext;

/** Pengaturan notifikasi yang benar-benar berlaku: izin notifikasi browser untuk peringatan darurat + daftar notifikasi warga. */
export function NotificationsSettingsPage() {
  const me = useMe();
  const watchesEmergencies = me.modules.includes("emergencies");
  const [permission, setPermission] = useState<NotificationPermission | "unsupported">(() => (notifSupported() ? Notification.permission : "unsupported"));
  const enable = async () => setPermission(await Notification.requestPermission());

  return (
    <Shell label="Notifikasi">
      {watchesEmergencies && (
        <SettingsSection title="Peringatan darurat di dashboard" description="Muncul sebagai notifikasi browser selama dashboard terbuka, termasuk saat tab lain sedang dipakai.">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-outline-variant/30 pb-3 text-sm">
            <span className="flex items-center gap-2">
              Status di browser ini:
              <Badge>
                {permission === "granted" ? "Aktif" : permission === "denied" ? "Diblokir" : permission === "unsupported" ? "Tidak didukung" : "Belum diaktifkan"}
              </Badge>
            </span>
            {permission === "default" && <Button onClick={enable}>Aktifkan notifikasi</Button>}
          </div>
          {permission === "denied" && (
            <p className="m-0 text-[13px] text-muted">
              Notifikasi diblokir browser. Buka ikon gembok di samping alamat situs → Notifikasi → Izinkan, lalu muat ulang halaman.
            </p>
          )}
          {permission === "unsupported" && (
            <p className="m-0 text-[13px] text-muted">Browser ini tidak mendukung notifikasi (atau situs tidak dibuka lewat HTTPS). Banner merah tetap tampil di atas halaman.</p>
          )}
        </SettingsSection>
      )}

      <SettingsSection title="Notifikasi ke warga" description="Dikirim otomatis ke kotak notifikasi aplikasi warga dan sebagai push ke HP-nya.">
        <div className="flex flex-col">
          {WARGA_EVENTS.map(([title, detail]) => (
            <div key={title} className="flex flex-col gap-0.5 border-b border-outline-variant/30 py-2.5 text-sm">
              <span className="font-semibold">{title}</span>
              <span className="text-[13px] text-muted">{detail}</span>
            </div>
          ))}
        </div>
      </SettingsSection>

      <div className="max-w-[820px]">
        <PendingNotice title="Belum tersedia">
          Notifikasi untuk pengurus di HP (push), pilihan kejadian per pengurus, serta pengiriman lewat WhatsApp / Email menunggu dukungan server.
        </PendingNotice>
      </div>
    </Shell>
  );
}

export function CctvSettingsPage() {
  return (
    <Shell label="Integrasi CCTV">
      <CctvPending />
    </Shell>
  );
}
