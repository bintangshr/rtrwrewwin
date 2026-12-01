# API Backlog Semua Fase — untuk BE (ikuti FE)

> **Usang.** Kontrak yang berlaku adalah API Warga v1.7: [`../architecture/api-warga-v1.7.md`](../architecture/api-warga-v1.7.md). Dokumen ini disimpan sebagai riwayat.

> FE Fase 1 **belum memanggil HTTP**. Ini kontrak yang dibutuhkan layar FE, diurutkan supaya BE bisa langsung kerja.
>
> Envelope, error, dan detail transisi: [`../frontend-architecture.md`](../frontend-architecture.md) + [`../architecture/api-contract-legacy.md`](../architecture/api-contract-legacy.md).  
> Fase produk: [`roadmap.md`](roadmap.md).

Base path: `/v1`  
Auth: Bearer session/token dari login.

---

## Prioritas 0 — Fondasi (Fase 2 start)

| Method | Path | FE screen / aksi | Catatan |
|--------|------|------------------|---------|
| POST | `/auth/login` | Login | → session + user + role + `rtId` + `capabilities[]` |
| POST | `/auth/logout` | Akun → keluar | Invalidate server-side |
| POST | `/auth/refresh` | Silent refresh | |
| GET | `/me` | Profil, shell capability | Source of truth menu |
| PATCH | `/me` | Profil (opsional F2) | Field terbatas |
| GET | `/dashboard/summary` | Beranda | Metrics role-aware: warga/RT, surat, billing, tunggakan, laporan, emergency, aktivitas |
| POST | `/me/devices` | Setelah login | Register FCM token `{ token, platform }` |
| DELETE | `/me/devices/{token}` | Logout | Hapus token |

**Roles (proposal §10):** `warga`, `rt`, `rw`, `admin` (Admin/Bendahara), `security`, `technical_admin`

> Berubah dari draft sebelumnya (`rw_admin`). FE Fase 1 masih `rwAdmin`; FE memetakan ulang saat wiring F2.

**Capabilities contoh:** `letter.submit`, `letter.review_rt`, `letter.approve_rw`, `billing.manage`, `billing.verify`, `billing.pay_rt`, `announcement.publish_rw`, `announcement.publish_rt`, `complaint.manage`, `security.manage`, `sos.trigger`, `sos.handle`, `cctv.view`, `cctv.manage`, `user.manage`, `resident.verify`, `system.manage`

### Notifikasi (MVP)

Push via **FCM** (gratis, dikirim dari server Arikaiva). Wajib untuk SOS → PIC (proposal §8).
Event lain yang disarankan: status surat berubah, tagihan baru, pengumuman baru.
WhatsApp/SMS **tidak termasuk** (proposal §18).

---

## Prioritas 1 — Surat (Fase 2–3)

| Method | Path | FE aksi |
|--------|------|---------|
| GET | `/master/letter-types` | Dropdown jenis surat + schema field |
| GET | `/letters` | List + query `status`, `q`, `rtId`, page |
| GET | `/letters/{id}` | Detail, timeline, notes, attachments, `availableActions[]`, `endorsement?` |
| POST | `/letters` | Warga submit (`typeId`, `purpose`, idempotency-key) |
| PATCH | `/letters/{id}` | Warga revisi saat status memungkinkan |
| POST | `/letters/{id}/attachments` | Multipart upload |
| DELETE | `/letters/{id}/attachments/{attachmentId}` | Hapus lampiran draft/revisi |
| POST | `/letters/{id}/transitions` | Body: `{ "action", "reason?", "fieldRefs?" }` |
| GET | `/letters/{id}/document` | Metadata + URL unduh PDF issued |

### Actions `transitions`

| Action | Role | Dari status (inti) | Ke |
|--------|------|--------------------|----|
| `return_to_citizen` | RT | ditinjau_rt / perlu_koreksi_rt | perlu_revisi_warga (**reason wajib**) |
| `escalate_to_rw` | RT | ditinjau_rt / perlu_koreksi_rt | ditinjau_rw |
| `return_to_rt` | RW | ditinjau_rw | perlu_koreksi_rt (**reason wajib**) |
| `approve_and_issue` | RW | ditinjau_rw | dokumen_terbit |

**Alias legacy:** payload/status `diteruskan_ke_rw` bila masih ada di data lama =
diperlakukan sebagai `ditinjau_rw` (antrean RW yang sama). Jangan expose sebagai step
baru di OpenAPI. `disetujui_rw` terpisah dan `ditolak` = Deferred (bukan kontrak MVP UI).

### Wajib `approve_and_issue` (Fase 3, kontrak sudah diumumkan di F2)

Response/`document` harus menyatakan pengesahan:

```json
"endorsement": {
  "approverName": "Ketua RW 08",
  "approverTitle": "Ketua Rukun Warga 08 Rewwin",
  "approvedAt": "2026-09-23T06:00:00Z",
  "hasStamp": true,
  "hasSignature": true
}
```

PDF yang diunduh **wajib** memuat **stempel RW 08** dan **TTD pejabat**.  
Tanpa aset stempel/TTD di server → API boleh `409 ASSET_MISSING` / jangan issue diam-diam tanpa pengesahan.

Opsional F3+: `GET /documents/{documentId}/verify` untuk QR.

---

## Prioritas 2 — Billing RT → RW (Fase 2)

| Method | Path | FE aksi |
|--------|------|---------|
| GET | `/areas/rts` | Master RT |
| GET | `/billing/invoices` | List (RT scoped) |
| GET | `/billing/invoices/{id}` | Detail + bukti |
| POST | `/billing/invoices` | RW buat (`rtId`, `period`, `amount` int rupiah, `dueDate`) |
| POST | `/billing/invoices/{id}/publish` | Opsional jika create ≠ publish |
| POST | `/billing/invoices/{id}/payment-confirmations` | RT + file bukti |
| POST | `/billing/invoices/{id}/transitions` | RW/Admin: `accept` \| `return` |
| GET | `/billing/summary` | Monitoring status + **tunggakan** per RT |
| GET | `/billing/reports` | Rekap/laporan per periode & RT (export opsional) |

Status: `unpaid` → `paid_pending_verify` → `paid` (+ `overdue` turunan dari jatuh tempo)  
Warga **tidak** menerima invoice default.

---

## Prioritas 3 — Pengumuman & kritik/saran (Fase 2)

| Method | Path | FE aksi |
|--------|------|---------|
| GET | `/announcements` | List Informasi (hanya yang ditargetkan ke user) |
| GET | `/announcements/{id}` | Detail |
| POST | `/announcements` | RW (semua RW) atau RT (hanya RT-nya) |
| PATCH | `/announcements/{id}` | Edit oleh pembuat |
| POST | `/announcements/{id}/publish` | Publish (jika ada draft) |
| GET | `/master/complaint-categories` | Kategori form |
| GET | `/complaints` | Riwayat |
| POST | `/complaints` | Kirim masukan/laporan (+ lampiran) |
| GET | `/complaints/{id}` | Detail |
| POST | `/complaints/{id}/transitions` | Pengurus: `in_review` \| `responded` \| `closed` |
| POST | `/complaints/{id}/responses` | Tanggapan pengurus |

Pengumuman: field `category` (`kegiatan` \| `lingkungan` \| `administrasi`) dan
`audience` `{ scope: "rw" | "rt" | "role", rtIds?, roles? }`.

Kategori laporan (proposal §6): Lingkungan, Kebersihan, Infrastruktur, Pelayanan,
Fasilitas umum, Keamanan. Complaint `type`: `kritik_saran` \| `laporan`.

---

## Prioritas 4 — Keamanan & SOS (Fase 2)

| Method | Path | FE aksi |
|--------|------|---------|
| GET | `/security/incidents` | Hub keamanan |
| POST | `/security/incidents` | Lapor kejadian |
| GET | `/security/incidents/{id}` | Detail |
| POST | `/security/incidents/{id}/transitions` | `handling` \| `closed` |
| POST | `/security/incidents/{id}/assign` | Tetapkan PIC/petugas |
| GET | `/master/incident-categories` | Kategori kejadian |
| POST | `/sos` | Kirim SOS (+ lokasi bila ada, detail) → **push FCM ke PIC** |
| GET | `/sos` | Riwayat / inbox petugas |
| POST | `/sos/{id}/acknowledge` | Petugas mulai tangani |
| POST | `/sos/{id}/resolve` | Selesai |

Incident field: `category`, `location`, `description`, `photos[]`, `status`, `assigneeId`.
Kategori contoh (proposal §7): gangguan keamanan, orang mencurigakan, kehilangan,
kerusakan fasilitas, gangguan lingkungan, keadaan darurat.

Daftar PIC penerima SOS dikonfigurasi RW (user dengan capability `sos.handle`).

---

## Prioritas 5 — CCTV (in scope, digate technical assessment)

Proposal §9: integrasi software termasuk Rp25 juta; live mengikuti kemampuan perangkat.

| Method | Path | Ket |
|--------|------|-----|
| GET | `/cctv/areas` | Pengelompokan area |
| GET | `/cctv/cameras` | Data kamera + lokasi + area + status online (filter role) |
| POST/PATCH/DELETE | `/cctv/cameras` | Admin kelola data kamera |
| GET | `/cctv/cameras/{id}/stream` | URL stream **berumur pendek** (HLS/WebRTC) bila perangkat kompatibel |

Arsitektur live yang disarankan: NVR/DVR (RTSP/ONVIF) → media server di VPS (mis. MediaMTX)
→ HLS/WebRTC ke app. Kredensial NVR hanya di server. Data kamera & akses role dikerjakan
sejak Fase 2; stream live dikerjakan setelah assessment perangkat.

---

## Prioritas 6 — Master, user & admin

| Method | Path | Ket |
|--------|------|-----|
| GET/POST/PATCH | `/users` | Admin kelola user, role, RT |
| POST | `/users/{id}/deactivate` | |
| GET/POST/PATCH | `/residents` | Master data warga |
| POST | `/residents/{id}/verify` | RT verifikasi warga di wilayahnya |
| GET | `/audit-activities` | Audit trail |
| GET | `/reports` | Laporan periode lintas modul |
| GET/PATCH | `/system/settings` | Technical Admin: konfigurasi teknis |

---

## Urutan implementasi BE yang disarankan

```text
Minggu A:  P0 Auth + /me + devices (FCM) + dashboard
Minggu B:  P1 Letters (tanpa PDF dulu, issue = status + flag) + P6 users/residents tipis
Minggu C:  P2 Billing + P3 Announcements/Complaints
Minggu D:  P4 Security/SOS (+ push PIC) + P5 data kamera + OpenAPI
Minggu E+: PDF stempel+TTD + upload keras; CCTV live setelah assessment
```

FE bisa parallel: generate client dari OpenAPI segera setelah P0+P1 stub ada.

---

## Definition of Ready untuk tiap endpoint

- [ ] Authz dicek server (bukan percaya role dari client)
- [ ] Validasi status transition
- [ ] Error code stabil (`VALIDATION_ERROR`, `FORBIDDEN`, `CONFLICT`, `NOT_FOUND`, …)
- [ ] Pagination + filter terdokumentasi
- [ ] Contoh request/response di Swagger
- [ ] Untuk issue surat: kontrak endorsement stempel+TTD jelas

---

## Yang tidak perlu dibuat sekarang

- Payment gateway charge API  
- WhatsApp/SMS gateway  
- Dukcapil / e-sign tersertifikasi  
- Pengadaan/konfigurasi hardware CCTV (tanggung jawab RW)  

Kirim pertanyaan kontrak ke SA; jangan asumsikan dari UI demo saja jika bertentangan dengan proposal/MoU.
