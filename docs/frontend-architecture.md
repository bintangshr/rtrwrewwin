# Frontend architecture (Flutter)

> Stack aktual: **Flutter** (Android + Web/PWA), bukan Kotlin/Compose.
> Dokumen lama Compose dipindah ke [api-contract-legacy.md](architecture/api-contract-legacy.md) sebagai referensi kontrak API saja.

## Struktur kode

```text
lib/
├── app/                 # MaterialApp, GoRouter, AppShell
├── core/
│   ├── demo/            # DemoStore (composition root tipis)
│   ├── models/
│   ├── theme/
│   └── widgets/         # shared UI (+ states/)
└── features/
    ├── auth/
    ├── home/
    ├── letters/         # data / domain / presentation
    ├── billing/
    ├── announcements/
    ├── complaints/
    ├── security/
    ├── sos/
    ├── cctv/
    └── profile/
```

Tiap fitur punya **demo repository sendiri**. `DemoStore` hanya menggabungkan session + repo.

## Kontrak API

- Backlog BE: [phases/api-backlog.md](phases/api-backlog.md)
- Envelope & transisi detail (legacy extract): [architecture/api-contract-legacy.md](architecture/api-contract-legacy.md)
- Roadmap fase: [phases/roadmap.md](phases/roadmap.md)
- FE checklist: [phases/fe-uiux-backlog.md](phases/fe-uiux-backlog.md)

## Aturan clean code FE

1. Satu tanggung jawab per file (screen ≠ painter ≠ repository).
2. Domain model di `domain/models`; data demo di `data/*_demo_repository.dart`.
3. UI state bersama di `core/widgets/states/`.
4. Jangan god-object: jangan taruh semua modul di satu `DemoStore` method list.
5. Import via barrel `app_states.dart` boleh; implementasinya tetap terpisah.

## Permission model

| Fase | Sumber kebenaran menu/aksi |
|------|----------------------------|
| **1 (sekarang)** | `AppRole` hardcode (`canSeeLetters`, dll.) + DemoStore |
| **2+** | `GET /me` → `capabilities[]`; FE map capability → route/CTA |

Jangan asumsikan BE mengirim capability sebelum FE wiring Fase 2 selesai.
