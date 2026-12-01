# Rewwin — paket buat tugas

Isinya source lengkap biar bisa dijalanin **di laptop sendiri**.  
Bukan akses production. Jangan disambungin ke server RW yang live.

## Isi

| Folder | Apa |
|---|---|
| `api/` | Backend (Next.js + Prisma + PostgreSQL) |
| `dashboard/` | Web pengurus |
| `mobile/` | App warga (Flutter) |
| `docs/` | Kontrak API, arsitektur, dll |
| `deploy/` | Contoh nginx (buat belajar aja) |

## Setup cepat

Butuh: Node.js, PostgreSQL lokal, Flutter (buat mobile).

### 1. API

```bash
cd api
npm install
cp .env.example .env
# isi DATABASE_URL → postgres lokal, DB rw08_tugas
# isi JWT_ACCESS_SECRET, DATA_ENCRYPTION_KEY, NIK_HMAC_KEY:
npm run keys:generate
# tempel hasilnya ke .env

npm run db:migrate -- --name init
npm run db:seed
npm run dev
# http://localhost:4000/api/v1/health
```

Akun seed (password = `SEED_DEFAULT_PASSWORD` di `.env`, default `rw08-dev-123`):
- `admin.rw08`
- `ketua.rt01` / `sekretaris.rt01` / `bendahara.rt01`

Login pertama biasanya minta ganti password.

### 2. Dashboard

```bash
cd dashboard
npm install
cp .env.example .env   # sudah ke localhost:4000
npm run dev            # http://localhost:5173
```

### 3. Mobile

```bash
cd mobile
flutter pub get
# emulator Android → API di host:
flutter run --dart-define=API_BASE_URL=http://10.0.2.2:4000/api/v1
```

`applicationId` sudah `com.mahasiswa.rewwin` biar nggak nabrak APK production.

## Tolong jangan

- Nyambung ke domain / server production
- Nyebar paket ini tanpa bilang dulu
- Pake data warga beneran
- Pake keystore / Firebase production RW

Push FCM: bikin Firebase sendiri, taruh `google-services.json` (ada contoh `.example`).

## Catatan

DB lokal namanya `rw08_tugas` (di `.env.example`) biar jelas beda sama kebiasaan prod.  
Secret (`.env`, keystore) nggak ikut di zip — harus generate sendiri.
