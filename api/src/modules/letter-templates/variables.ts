import type { LetterFlow } from "@prisma/client";

// Penanda di template ditulis [nama_variabel]. Variabel standar diisi otomatis dari data;
// variabel lain menjadi isian yang diisi warga saat mengajukan surat.

/** Nama variabel: huruf kecil, angka, garis bawah; diawali huruf. */
export const VARIABLE_KEY = /^[a-z][a-z0-9_]{1,39}$/;

type VariableDef = { label: string; group: "Warga" | "Wilayah" | "Surat" | "Pengurus" | "Tanda tangan"; sample: string; image?: true };

export const STANDARD_VARIABLES = {
  nama: { label: "Nama kepala keluarga", group: "Warga", sample: "Budi Santoso" },
  nik: { label: "NIK kepala keluarga", group: "Warga", sample: "3201010101800001" },
  no_kk: { label: "Nomor KK", group: "Warga", sample: "3201010101900001" },
  tanggal_lahir: { label: "Tanggal lahir", group: "Warga", sample: "17 Mei 1980" },
  pekerjaan: { label: "Pekerjaan", group: "Warga", sample: "Wiraswasta" },
  alamat: { label: "Alamat lengkap", group: "Warga", sample: "Jl. Melati No. A-12, RT 01/RW 08" },
  no_rumah: { label: "Nomor rumah", group: "Warga", sample: "A-12" },
  jalan: { label: "Nama jalan", group: "Warga", sample: "Jl. Melati" },
  status_tinggal: { label: "Status tinggal", group: "Warga", sample: "Milik sendiri" },
  no_hp: { label: "Nomor HP", group: "Warga", sample: "0812-3456-7890" },
  rt: { label: "Nomor RT", group: "Wilayah", sample: "01" },
  rw: { label: "Nomor RW", group: "Wilayah", sample: "08" },
  kelurahan: { label: "Nama kelurahan", group: "Wilayah", sample: "Sukamaju" },
  kecamatan: { label: "Nama kecamatan", group: "Wilayah", sample: "Cilodong" },
  kota: { label: "Nama kota/kabupaten", group: "Wilayah", sample: "Depok" },
  nomor_surat: { label: "Nomor surat", group: "Surat", sample: "007/RW08/X/2026" },
  tanggal_surat: { label: "Tanggal surat", group: "Surat", sample: "3 Oktober 2026" },
  nama_ketua_rt: { label: "Nama Ketua RT", group: "Pengurus", sample: "Darto" },
  nama_ketua_rw: { label: "Nama penanda tangan RW", group: "Pengurus", sample: "Ketua RW 08" },
  jabatan_ttd_rw: { label: "Jabatan penanda tangan RW (Ketua RW / a.n. Ketua RW, Sekretaris)", group: "Pengurus", sample: "Ketua RW 08" },
  ttd_rt: { label: "Tanda tangan Ketua RT", group: "Tanda tangan", sample: "(TTD Ketua RT)", image: true },
  ttd_rw: { label: "Tanda tangan RW", group: "Tanda tangan", sample: "(TTD Ketua RW)", image: true },
  cap_rw: { label: "Cap RW", group: "Tanda tangan", sample: "(Cap RW)", image: true },
} satisfies Record<string, VariableDef>;

export type StandardVariable = keyof typeof STANDARD_VARIABLES;

export const isStandardVariable = (key: string): key is StandardVariable => key in STANDARD_VARIABLES;

/** Daftar untuk panel variabel di editor dashboard. */
export function standardVariableList() {
  return Object.entries(STANDARD_VARIABLES).map(([key, v]) => ({
    key,
    token: `[${key}]`,
    label: v.label,
    group: v.group,
    image: "image" in v,
  }));
}

/** Pisahkan variabel standar & variabel isian warga; nama yang tidak sah dilaporkan. */
export function classifyVariables(tags: string[]) {
  const unique = [...new Set(tags)];
  return {
    all: unique.filter((t) => VARIABLE_KEY.test(t)),
    standard: unique.filter(isStandardVariable),
    custom: unique.filter((t) => VARIABLE_KEY.test(t) && !isStandardVariable(t)),
    invalid: unique.filter((t) => !VARIABLE_KEY.test(t)),
  };
}

/** Label default isian warga dari nama variabel: "nama_usaha" → "Nama usaha". */
export const defaultFieldLabel = (key: string) => {
  const words = key.replace(/_/g, " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
};

/** Peringatan bila penanda tanda tangan tidak cocok dengan alur TTD template. */
export function flowWarnings(flow: LetterFlow, variables: string[]) {
  const has = (k: StandardVariable) => variables.includes(k);
  const warnings: string[] = [];
  const needsRt = flow === "RT_RW" || flow === "RT_ONLY";
  const needsRw = flow === "RT_RW" || flow === "RW_ONLY";
  if (needsRt && !has("ttd_rt")) warnings.push("Alur TTD melibatkan RT, tetapi template belum memuat [ttd_rt].");
  if (needsRw && !has("ttd_rw")) warnings.push("Alur TTD melibatkan RW, tetapi template belum memuat [ttd_rw].");
  if (!needsRt && has("ttd_rt")) warnings.push("Template memuat [ttd_rt], padahal alur TTD tidak melibatkan RT.");
  if (!needsRw && (has("ttd_rw") || has("cap_rw"))) {
    warnings.push("Template memuat [ttd_rw]/[cap_rw], padahal alur TTD tidak melibatkan RW.");
  }
  return warnings;
}
