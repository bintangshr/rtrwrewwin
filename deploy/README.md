# Deploy produksi Rewwin (API + dashboard)

Host publik aplikasi: `http://localhost:5173`  
API: `http://localhost:4000/api/v1`  
Upstream Node tipikal: `127.0.0.1:4000` (PM2), SPA dashboard di `/var/www/.../dashboard/dist`.

## Prasyarat server

- Node.js 20+, PostgreSQL, LibreOffice (konversi DOCX→PDF surat template)
- Nginx dengan TLS (contoh: [`nginx.conf`](./nginx.conf))
- Env produksi: salin dari `api/.env.example`, **jangan** pakai localhost di `CORS_ORIGINS` / `PUBLIC_VERIFY_URL`; `COOKIE_SECURE=true`
- Direktori `api/storage/` writable oleh user proses API (file privat terenkripsi)

## Urutan rilis API

1. **Backup** Postgres + folder `storage/` (wajib sebelum migrasi).
2. Sync kode (rsync/git) ke path deploy API.
3. `cd api && npm ci && npx prisma generate`
4. `npm run db:deploy` — **bukan** `db:migrate` di produksi.
5. `npm run build`
6. Restart proses (contoh PM2: `pm2 restart rw08-api`)
7. Smoke:
   - `GET /api/v1/health` → `{ "status":"ok", "database":"ok" }`
   - `POST /api/v1/warga/letters/external` tanpa auth → **401** (bukan 404)
8. Rollback: restore DB + storage dari backup; redeploy commit sebelumnya; `pm2 restart`.

## Dashboard (SPA)

```bash
cd dashboard && npm ci && npm run build
rsync -avz --delete dist/ user@host:/var/www/rw08/dashboard/dist/
```

Produksi: biarkan `VITE_API_URL` kosong agar same-origin `/api/v1`.

## Monitoring & rate limit

- Pasang uptime check HTTP 200 pada `GET /api/v1/health` (interval ≤ 1 menit) + alert ke pengelola.
- Rate limit API saat ini **in-memory per proses**. Multi-instance PM2: pakai sticky session atau satu instance sampai Redis/shared store diimplementasi.
- Audit unduhan PDF sumber tercatat sebagai `LETTER_SOURCE_VIEW`.

## APK mobile

Build release di luar CI (lihat `mobile/README.md`): butuh `android/key.properties`, HTTPS `API_BASE_URL`, version di `pubspec.yaml`. Tag Git + catat SHA APK saat rilis ke warga.

## Catatan host

- `localhost` = entry publik app (nginx → API :4000 + SPA).
- Hostname VPS lain (mis. `mail.example.local`) hanya infrastruktur; aplikasi ini tidak mengirim email SMTP dari API.
