# QA Conflict Resolution — Sep 2026

Resolusi audit Senior QA vs FE/docs. Baseline: branch `fe_dev`.

| ID | Conflict | Resolusi | Bukti |
|----|----------|----------|-------|
| **B1** | D-01 APK-only vs FE PWA | **Approved:** Flutter Android + PWA | `docs/open-decisions.md` D-01 |
| **B2** | State machine docs ≠ FE | **Kunci FE:** escalate→`ditinjau_rw`; approve_and_issue→`dokumen_terbit`+endorsement; `ditolak`/`disetujui_rw` Deferred | `open-decisions` D-05, `phases/api-backlog.md`, FE letter transitions |
| **B3** | Open decisions Open padahal UI jalan | D-01/D-05/D-06(pengesahan)/D-10/D-13 dikunci atau Deferred | `open-decisions.md` |
| **M1** | Role PIC/Teknis vs Security | **Diganti proposal baru:** warga/rt/rw/admin/security/technical_admin | requirements + D-10 |
| **M2** | IA “Layanan” vs “Surat/Keamanan” | Spec & flows diselaraskan ke nav FE | design-spec, user-flows |
| **M3** | QR wajib di spec | QR = Deferred F3+ | D-13, api-backlog |
| **M4** | Legacy Compose tanpa disclaimer | Header LEGACY ONLY + pointer Flutter | `architecture/api-contract-legacy.md` |
| **M5** | Stempel/TTD overclaim | Banner UAT + copy unduh “PDF belum digenerate” | DemoBanner, login, letter detail/docs section |
| **M6** | capabilities vs role hardcode | Eksplisit Fase 1 role / Fase 2 capabilities | frontend-architecture.md |

### Update proposal baru (25 Sep 2026)

CCTV (integrasi software), SOS + notifikasi PIC (FCM), security reporting, dan Technical
Admin kini **dalam scope** Rp25 juta. Server dikelola Arikaiva (Rp500 ribu/bulan).
Lihat `open-decisions.md` D-10, D-14–D-18.

### FE follow-ups (dilakukan)

- `diteruskanKeRw` = legacy alias (`label`/`isInRwQueue`/`canonical`); tidak di filter chip.
- Timeline `perluKoreksiRt` kembali ke tahap RT.
- Repository coerce alias → `ditinjauRw` pada transition.
