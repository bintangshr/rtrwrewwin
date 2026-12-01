# Billing RT → RW — Analisa dan Rekomendasi

Status: **sebagian sudah dikerjakan Backend di `main`, dokumen ini jadi riwayat analisa.**
Per API v1.7 (8 Okt 2026): setoran RT ke RW dihitung per KK (rincian item × jumlah KK), nominal
item bisa berbeda per RT, dan status setoran per tahun. Semuanya hanya di dashboard pengurus.
Iuran warga (IPL) dihapus sejak v1.6, jadi bagian di bawah yang menyebut `IplRate` dan pola IPL
warga tidak berlaku lagi. Acuan yang berlaku adalah kode `api/` di `main`.

## 1. Kondisi sekarang

- Setiap RT punya tarif IPL sendiri (`IplRate`) yang sudah dipecah jadi dua komponen:
  `securityAmount` (keamanan) dan `cleaningAmount` (kebersihan), berlaku mulai bulan tertentu.
- Uang IPL masuk ke kas RT (`Transaction` dengan `rtId` wajib). RW belum punya buku kas sendiri.
- KK bisa dibebaskan dari IPL (fitur "bebas IPL" di dashboard).
- Laporan keuangan RT bisa ditutup per bulan (`FinanceReport`), lalu dibuka ulang.
- `RW_ADMIN` saat ini sengaja tidak melihat modul Keuangan RT.

Artinya, uang warga sudah terkumpul di RT. Billing RT → RW adalah cara RT menyetor bagian
untuk layanan yang dikelola bersama di tingkat RW, misalnya gaji satpam, pos jaga, pengangkutan
sampah, dan operasional sekretariat.

## 2. Pilihan rumus

| Rumus | Kelebihan | Masalah |
| --- | --- | --- |
| **A. Nominal tetap per RT** | Paling sederhana | Tidak adil: RT dengan 40 KK membayar sama dengan RT 150 KK |
| **B. Per KK aktif** | Adil, mudah dijelaskan, angka bisa diperkirakan | Butuh jumlah KK yang rapi dan dibekukan saat tagihan dibuat |
| **C. Persentase IPL yang terkumpul** | RT tidak terbebani saat warganya menunggak | Pemasukan RW naik-turun tiap bulan, padahal gaji satpam tetap. RT yang malas menagih justru setor lebih sedikit. Rawan sengketa angka |

## 3. Rekomendasi: per KK aktif, dengan komponen yang bisa diatur

Pakai **rumus B** sebagai dasar, tapi dibuat dari beberapa **komponen** supaya kebijakan RW bisa
berubah tanpa mengubah kode.

```
Tagihan RT per bulan = Σ komponen
  komponen per KK : tarif × jumlah KK aktif yang ditagih
  komponen tetap  : nominal tetap per RT
```

Contoh pengaturan yang mungkin dipakai RW 08:

| Komponen | Jenis | Tarif |
| --- | --- | --- |
| Keamanan (satpam & pos jaga) | per KK | Rp 25.000 |
| Kebersihan (angkutan sampah) | per KK | Rp 10.000 |
| Operasional sekretariat RW | tetap per RT | Rp 50.000 |

RT 03 dengan 120 KK aktif, 4 di antaranya bebas IPL:
`(25.000 + 10.000) × 116 + 50.000 = Rp 4.110.000`

Kenapa rumus ini:
- **Biaya RW sifatnya tetap.** Gaji satpam tidak turun saat warga menunggak, jadi pemasukan RW juga
  harus bisa diperkirakan.
- **Risiko tunggakan ada di pihak yang menagih.** RT yang paling dekat dengan warga, jadi RT yang
  menanggung dan menagih tunggakan warganya.
- **Mudah diperiksa RT.** Jumlah KK dan tarif tertulis di tagihan, RT bisa mencocokkan dengan data warganya.
- **Lentur.** Kalau nanti RW memutuskan nominal tetap saja, cukup isi satu komponen jenis tetap.
  Kalau memang ingin persentase, bisa ditambah jenis komponen ketiga di versi berikutnya.

### Siapa yang dihitung sebagai "KK aktif"

Disarankan: KK berstatus aktif di RT tersebut pada **tanggal tagihan dibuat**, tidak termasuk
KK yang ditandai pindah. Untuk KK bebas IPL, tiap komponen punya pengaturan
`termasukBebasIpl` (default: tidak ditagih). Alasannya, kalau RT tidak menerima IPL dari KK itu,
tidak adil RT tetap menyetor untuknya. RW bisa mengubahnya kalau kebijakannya berbeda.

Jumlah KK **dibekukan** di baris tagihan. Kalau ada warga pindah di tengah bulan, tagihan bulan itu
tidak berubah, baru berpengaruh di bulan berikutnya.

## 4. Alur

```
Admin/Bendahara RW mengatur komponen & tarif (berlaku mulai bulan X)
  ↓
Generate tagihan periode YYYY-MM untuk semua RT  →  status DRAFT
  ↓
Admin memeriksa, bisa generate ulang selama masih DRAFT
  ↓
Terbitkan  →  status TERBIT, RT mendapat notifikasi
  ↓
Bendahara/Ketua RT membayar (transfer + bukti, atau tunai dicatat Bendahara RW)  →  pembayaran MENUNGGU
  ↓
Bendahara RW memverifikasi
  ├─ Disetujui  →  tagihan LUNAS, kas RT keluar & kas RW masuk tercatat otomatis
  └─ Ditolak    →  RT melihat alasannya, lalu mengirim ulang
```

Status tagihan: `DRAFT` → `ISSUED` → `PAID`, ditambah `VOID` untuk tagihan yang dibatalkan dengan alasan.
Tagihan `ISSUED` yang lewat jatuh tempo ditampilkan sebagai **terlambat** (dihitung, tidak disimpan).

Status pembayaran mengikuti pola IPL yang sudah ada: `PENDING`, `APPROVED`, `REJECTED`, `CANCELLED`, `VOID`.

### Aturan bayar

- Satu pembayaran boleh melunasi beberapa tagihan sekaligus, **selalu mulai dari yang terlama**,
  sama seperti IPL warga.
- **Tidak ada bayar sebagian** di versi pertama. Satu tagihan lunas penuh atau belum.
  Bayar sebagian membuat pencocokan kas jauh lebih rumit dan jarang benar-benar dibutuhkan.
- RT bisa membatalkan pembayaran selama belum diverifikasi.
- Pembayaran yang sudah disetujui hanya bisa dibatalkan (`VOID`) oleh Bendahara RW dengan alasan,
  dan transaksi kas di kedua sisi ikut dibalik.

### Koreksi tagihan

Tagihan yang sudah terbit tidak diubah langsung. Kalau salah, Bendahara RW membatalkan (`VOID`)
dengan alasan, lalu menerbitkan tagihan pengganti. Riwayat keduanya tetap terlihat oleh RT.

## 5. Siapa melakukan apa

| Aksi | Admin/Bendahara RW | Ketua RW | Ketua RT | Bendahara RT | Sekretaris RT |
| --- | --- | --- | --- | --- | --- |
| Atur komponen & tarif | ✓ | lihat | – | – | – |
| Generate & terbitkan tagihan | ✓ | lihat | – | – | – |
| Lihat tagihan RT sendiri | ✓ | ✓ | ✓ | ✓ | – |
| Bayar & unggah bukti | catat tunai | – | ✓ | ✓ | – |
| Verifikasi pembayaran | ✓ | – | – | – | – |
| Pantau semua RT & tunggakan | ✓ | ✓ | – | – | – |
| Laporan & export | ✓ | ✓ | RT sendiri | RT sendiri | – |

Hak RT memakai izin yang sudah ada, `finance.manage`. Hak RW memakai izin baru
`rw.billing.manage` dan `rw.billing.verify` (lihat kontrak API).

## 6. Data yang dibutuhkan

```prisma
enum RwBillComponentKind { PER_HOUSEHOLD  FLAT }
enum RwBillStatus        { DRAFT  ISSUED  PAID  VOID }

model RwBillComponent {          // tarif, berlaku mulai bulan tertentu
  id               String  @id @db.Uuid
  rwId             String  @db.Uuid
  name             String          // "Keamanan"
  kind             RwBillComponentKind
  amount           Int             // rupiah, per KK atau per RT
  includeExempt    Boolean @default(false)
  effectiveFrom    String          // YYYY-MM
  effectiveTo      String?         // null = masih berlaku
  createdById      String  @db.Uuid
}

model RwBill {
  id           String       @id @db.Uuid
  code         Int          @unique @default(autoincrement())   // RWB-000001
  rtId         String       @db.Uuid
  period       String                                            // YYYY-MM
  amount       Int
  dueDate      DateTime     @db.Date
  status       RwBillStatus @default(DRAFT)
  householdCount Int                                             // dibekukan saat generate
  voidReason   String?
  replacesId   String?      @db.Uuid                             // tagihan pengganti
  paymentId    String?      @db.Uuid
  issuedAt     DateTime?
  paidAt       DateTime?
  version      Int          @default(0)
  lines        RwBillLine[]
  @@unique([rtId, period, status])   // lihat catatan di bawah
}

model RwBillLine {               // rincian per komponen, salinan saat generate
  id          String @id @db.Uuid
  billId      String @db.Uuid
  name        String
  kind        RwBillComponentKind
  unitAmount  Int
  quantity    Int                // jumlah KK, atau 1 untuk tetap
  amount      Int
}

model RwBillPayment {            // pola sama dengan IplPayment
  id, code, rtId, billIds[], amount, method, status,
  paidAt, proofKey, proofType, note, reviewNote,
  recordedById, reviewedById, reviewedAt,
  rtTransactionId, rwTransactionId, version
}
```

Catatan untuk Backend:
- Keunikan yang sebenarnya diinginkan adalah **satu tagihan tidak-VOID per RT per periode**. Prisma
  tidak mendukung unique bersyarat, jadi pakai partial unique index lewat SQL migration:
  `CREATE UNIQUE INDEX ... ON rw_bills (rt_id, period) WHERE status <> 'VOID'`.
- **RW butuh buku kas sendiri.** `Transaction.rtId` saat ini wajib. Pilihannya: tabel `RwTransaction`
  terpisah (disarankan, tidak mengganggu laporan RT yang sudah jalan), atau `rtId` dibuat opsional
  dengan `rwId`. Tambahkan `TransactionSource.RW_BILLING` supaya setoran ke RW terlihat jelas di kas RT.
- Kalau periode kas RT sudah ditutup, setoran yang disetujui dicatat di tanggal persetujuan,
  bukan di periode tagihan, supaya laporan yang sudah ditutup tidak berubah.
- Semua nominal dalam rupiah bulat (`Int`), tanpa desimal.
- Pakai `version` untuk optimistic locking, sama seperti `IplPayment`, supaya verifikasi ganda
  oleh dua orang tidak dobel.

## 7. Kasus tepi yang perlu dites QA

1. Generate dua kali untuk periode yang sama tidak membuat tagihan ganda.
2. Tarif berubah mulai bulan depan, sementara tagihan bulan ini tetap memakai tarif lama.
3. KK pindah RT di tengah bulan: tagihan bulan itu tetap, bulan berikutnya ikut berubah.
4. RT baru dibentuk di tengah tahun: tagihan dimulai dari bulan RT itu dibuat.
5. RT tanpa KK aktif: komponen per KK bernilai 0, komponen tetap tetap ditagih.
6. Bayar tiga bulan sekaligus: harus urut dari bulan terlama. Melompati bulan ditolak.
7. Dua Bendahara RW menyetujui pembayaran yang sama bersamaan: hanya satu yang berhasil.
8. Pembayaran disetujui lalu di-VOID: tagihan kembali `ISSUED`, kas RT dan RW sama-sama dibalik.
9. Bukti transfer berupa PDF dan foto, maksimal 5 MB, berkas lain ditolak.
10. Ketua RT dari RT lain tidak bisa melihat atau membayar tagihan RT ini.

## 8. Tampilan

- **Dashboard web, Bendahara RW:** pengaturan komponen, generate dan terbitkan, daftar tagihan per RT
  dengan status dan umur tunggakan (0–30, 31–60, >60 hari), antrean verifikasi, laporan dan export Excel.
- **Dashboard web, Bendahara/Ketua RT:** tab "Setoran ke RW" di Keuangan RT, berisi tagihan,
  rincian per komponen, tombol bayar, unggah bukti, dan riwayat.
- **Aplikasi warga:** tidak ada. Billing RT → RW adalah urusan pengurus.

## 9. Yang perlu diputuskan pengurus RW

1. Komponen apa saja yang ditagih ke RT, dan berapa tarifnya.
2. KK bebas IPL ikut ditagih atau tidak.
3. Tanggal jatuh tempo setoran tiap bulan.
4. Rekening tujuan setoran RW.
5. Mulai berlaku dari periode mana, dan apakah ada tunggakan lama yang perlu dimasukkan manual.
