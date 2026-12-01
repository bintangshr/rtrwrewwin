import type { Prisma } from "@prisma/client";
import QRCode from "qrcode";
import { randomBytes } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { decrypt } from "@/lib/crypto";
import { env } from "@/lib/env";
import { formatDateId, formatDateOnlyId } from "@/lib/format";
import { trimPngToInk } from "@/lib/png-trim";
import { getPrivateFile } from "@/lib/storage";
import { renderDocx } from "@/modules/letter-templates/docx";
import { templateDocx } from "@/modules/letter-templates/letter-template.service";
import type { TemplateField } from "@/modules/letter-templates/letter-template.schema";
import { currentRw } from "@/modules/settings/rw-profile.service";
import { imageMarker, insertImages, type DocImage } from "./docx-images";
import { SIGNATURE_SIZE } from "@/modules/settings/letter-settings.service";

async function loadTrimmedPng(key: string) {
  return trimPngToInk(await getPrivateFile(key));
}

// Menyusun isi surat: template + data warga + wilayah + nomor + tanda tangan (+ QR untuk surat final).

export const renderInclude = {
  template: true,
  household: { include: { rentals: { orderBy: { endDate: "desc" }, take: 1 } } },
  rt: { select: { id: true, code: true } },
  rtSignature: true,
  rwSignature: true,
  rtSignedBy: { select: { name: true, position: true } },
  rwSignedBy: { select: { name: true, position: true } },
} satisfies Prisma.LetterRequestInclude;

export type LetterForRender = Prisma.LetterRequestGetPayload<{ include: typeof renderInclude }>;

const RESIDENCE = { OWNED: "Milik sendiri", RENTED: "Kontrak / sewa" } as const;
const localPhone = (p: string) => p.replace(/^\+62/, "0");

export const verifyUrl = (hash: string) => `${env().PUBLIC_VERIFY_URL.replace(/\/$/, "")}/${hash}`;

/** Nama penanda tangan bila sudah TTD; bila belum, nama pejabat aktif saat ini. */
async function officerNames(letter: LetterForRender) {
  const [ketuaRt, ketuaRw] = await Promise.all([
    letter.rtSignedBy
      ? null
      : prisma.user.findFirst({ where: { rtId: letter.rtId, position: "KETUA", active: true, deletedAt: null }, select: { name: true } }),
    letter.rwSignedBy
      ? null
      : prisma.user.findFirst({
          where: { role: "RW_ADMIN", active: true, deletedAt: null },
          orderBy: [{ position: "asc" }, { createdAt: "asc" }], // KETUA lebih dulu
          select: { name: true },
        }),
  ]);
  return { rt: letter.rtSignedBy?.name ?? ketuaRt?.name ?? "", rw: letter.rwSignedBy?.name ?? ketuaRw?.name ?? "" };
}

/** Penanda posisi untuk pratinjau geser (dicari di HTML hasil render dokumen di browser). */
export const PLACEMENT_TOKENS = { ttd_rt: "[[TTD_RT]]", ttd_rw: "[[TTD_RW]]", cap_rw: "[[CAP_RW]]", ttd_rt_signed: "[[TTD_RT_OK]]" } as const;

type DocSlot = { dxCm: number; dyCm: number; scale: number };
export type DocPlacement = { rt?: DocSlot; rw?: DocSlot; stamp?: DocSlot };
export const docSlot = (v: unknown): DocSlot | null => {
  const s = v as Partial<DocSlot> | null | undefined;
  return s && typeof s.dxCm === "number" && typeof s.dyCm === "number" && typeof s.scale === "number" ? (s as DocSlot) : null;
};

/**
 * mode "placement": dokumen untuk dialog geser. TTD yang sudah ada tetap tampil; posisi TTD yang akan dibubuhkan
 * (dan cap saat tahap RW) diganti penanda teks PLACEMENT_TOKENS.
 */
async function buildData(letter: LetterForRender, mode: "preview" | "final" | "placement") {
  const rw = await currentRw();
  const h = letter.household;
  const rtNo = letter.rt.code.replace(/\D/g, "").padStart(2, "0");
  const rwNo = rw.name.replace(/\D/g, "").padStart(2, "0");
  const kota = `${rw.kotaType === "KABUPATEN" ? "Kab." : "Kota"} ${rw.kota}`;
  const officers = await officerNames(letter);
  const pending = (who: string) => (mode === "final" ? "" : `(menunggu TTD ${who})`);
  const signingRt = mode === "placement" && letter.status === "WAIT_RT";
  const signingRw = mode === "placement" && letter.status === "WAIT_RW";
  // Nonce per render: isian warga yang mengetik @@IMG_ttd_rw@@ tidak bisa menempatkan TTD/cap.
  const nonce = randomBytes(8).toString("hex");
  const mark = (key: string) => imageMarker(`${key}_${nonce}`);
  const scrub = (v: string) => v.replace(/@@IMG_[A-Za-z0-9_]+@@/g, "");

  const data: Record<string, string> = {
    nama: h.headName,
    nik: decrypt(h.headNikEnc),
    no_kk: h.kkNumberEnc ? decrypt(h.kkNumberEnc) : "",
    tanggal_lahir: h.headDob ? formatDateOnlyId(h.headDob) : "",
    pekerjaan: h.job ?? "",
    alamat: [[h.street, h.houseNo && `No. ${h.houseNo}`].filter(Boolean).join(" "), `RT ${rtNo}/RW ${rwNo}`, `Kel. ${rw.kelurahan}`, `Kec. ${rw.kecamatan}`, kota]
      .filter(Boolean)
      .join(", "),
    no_rumah: h.houseNo ?? "",
    jalan: h.street ?? "",
    status_tinggal: h.residenceStatus ? RESIDENCE[h.residenceStatus] : "",
    no_hp: h.phone ? localPhone(h.phone) : "",
    rt: rtNo,
    rw: rwNo,
    kelurahan: rw.kelurahan,
    kecamatan: rw.kecamatan,
    kota: rw.kota,
    nomor_surat: letter.number ?? (mode === "final" ? "" : "(nomor terbit setelah surat ditandatangani)"),
    tanggal_surat: formatDateId(letter.finalizedAt ?? new Date()),
    nama_ketua_rt: officers.rt,
    nama_ketua_rw: officers.rw,
    // Disahkan Sekretaris RW saat Ketua RW berhalangan → "a.n. Ketua RW 08, Sekretaris".
    jabatan_ttd_rw: letter.rwSignedBy?.position === "SEKRETARIS" ? `a.n. Ketua ${rw.name}, Sekretaris` : `Ketua ${rw.name}`,
    // Pratinjau geser: TTD RT yang sudah ada ditandai teks (browser tidak menampilkan gambar melayang Word).
    ttd_rt: letter.rtSignature ? (signingRw ? PLACEMENT_TOKENS.ttd_rt_signed : mark("ttd_rt")) : signingRt ? PLACEMENT_TOKENS.ttd_rt : pending("RT"),
    ttd_rw: letter.rwSignature ? mark("ttd_rw") : signingRw ? PLACEMENT_TOKENS.ttd_rw : pending("RW"),
    cap_rw: letter.rwSignature && rw.stampKey ? mark("cap_rw") : signingRw && rw.stampKey ? PLACEMENT_TOKENS.cap_rw : "",
  };

  // Isian warga (variabel non-standar). Tipe tanggal diformat Indonesia.
  const fields = letter.template.fields as TemplateField[];
  const values = (letter.data ?? {}) as Record<string, string>;
  for (const f of fields) {
    const v = values[f.key] ?? "";
    data[f.key] = scrub(f.type === "date" && /^\d{4}-\d{2}-\d{2}$/.test(v) ? formatDateOnlyId(new Date(`${v}T00:00:00Z`)) : v);
  }
  for (const k of Object.keys(data)) if (k !== "ttd_rt" && k !== "ttd_rw" && k !== "cap_rw") data[k] = scrub(data[k]);

  // Ukuran diatur Admin RW (Setting → Tanda tangan); lebar TTD dibatasi agar TTD panjang tidak melebar.
  // Gambar melayang di posisi penanda (lihat docx-images), jadi ukurannya tidak menggeser teks surat.
  // Posisi per surat (digeser penanda tangan di pratinjau) menggantikan setelan bawaan untuk TTD/cap itu.
  const placed = (letter.signPlacement ?? {}) as DocPlacement;
  const sig = (slot: DocSlot | null) => {
    const scale = slot?.scale ?? 1;
    return {
      heightCm: rw.signatureHeightCm * scale,
      maxWidthCm: rw.signatureHeightCm * SIGNATURE_SIZE.signatureWidthRatio * scale,
      offsetXCm: slot ? slot.dxCm : rw.signatureOffsetXCm,
      offsetYCm: slot ? slot.dyCm : rw.signatureOffsetYCm,
    };
  };
  const images: DocImage[] = [];
  if (letter.rtSignature) {
    images.push({
      key: `ttd_rt_${nonce}`,
      png: await loadTrimmedPng(letter.rtSignature.imageKey),
      ...sig(docSlot(placed.rt)),
      anchor: "baseline",
    });
  }
  if (letter.rwSignature) {
    images.push({
      key: `ttd_rw_${nonce}`,
      png: await loadTrimmedPng(letter.rwSignature.imageKey),
      ...sig(docSlot(placed.rw)),
      anchor: "baseline",
    });
  }
  const stampSlot = docSlot(placed.stamp);
  const stampScale = stampSlot?.scale ?? 1;
  // Cap di lapisan atas agar menimpa tanda tangan bila berdekatan (tetap center).
  if (letter.rwSignature && rw.stampKey) {
    images.push({
      key: `cap_rw_${nonce}`,
      png: await getPrivateFile(rw.stampKey),
      heightCm: rw.stampSizeCm * stampScale,
      maxWidthCm: rw.stampSizeCm * stampScale,
      layer: 10,
      offsetXCm: stampSlot ? stampSlot.dxCm : rw.stampOffsetXCm,
      offsetYCm: stampSlot ? stampSlot.dyCm : rw.stampOffsetYCm,
      anchor: "center",
    });
  }

  return { data, images, rw };
}

/**
 * Pratinjau: tanda tangan yang sudah ada ikut tampil, sisanya bertanda "(menunggu TTD …)".
 * Final: nomor surat & tanggal terbit terisi, ditambah QR verifikasi di akhir dokumen.
 */
export async function renderLetterDocx(letter: LetterForRender, mode: "preview" | "final" | "placement"): Promise<Buffer> {
  const { data, images, rw } = await buildData(letter, mode);
  const filled = renderDocx(await templateDocx(letter.template), data);

  const appended = [];
  if (mode === "final" && letter.verifyHash && letter.number) {
    const url = verifyUrl(letter.verifyHash);
    const qr = await QRCode.toBuffer(url, { type: "png", margin: 1, width: 300, errorCorrectionLevel: "M" });
    appended.push({ png: qr, widthCm: 2.2, caption: `Dokumen elektronik ${rw.name} · No. ${letter.number} · Periksa keaslian: ${url}` });
  }
  return insertImages(filled, images, appended);
}
