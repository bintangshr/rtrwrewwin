import { z } from "zod";
import { PERMISSION_KEYS } from "@/lib/rbac";

/** Isi satu baris: { "letter.sign_rt": true, ... } — hanya kunci izin yang dikenal. */
const permissionRow = z.partialRecord(z.enum(PERMISSION_KEYS), z.boolean()).refine((row) => Object.keys(row).length > 0, "Minimal satu izin diisi.");

/**
 * PUT /rts/:id/permissions — ubah sebagian izin.
 *  • `limit` (khusus Admin RW): batas izin yang boleh dipakai di RT ini. Ketua RT otomatis mendapat semua izin dalam batas ini.
 *  • `SEKRETARIS` / `BENDAHARA` (Admin RW atau Ketua RT): izin jabatan, harus dalam batas.
 * Contoh: { "limit": { "cctv.view_rt": false }, "SEKRETARIS": { "complaint.handle": true } }
 */
export const updatePermissionsSchema = z
  .object({ limit: permissionRow, SEKRETARIS: permissionRow, BENDAHARA: permissionRow })
  .partial()
  .strict()
  .refine((v) => Object.keys(v).length > 0, "Tidak ada izin yang diubah.");

export type UpdatePermissionsInput = z.output<typeof updatePermissionsSchema>;
