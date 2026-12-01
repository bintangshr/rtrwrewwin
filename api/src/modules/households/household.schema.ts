import { z } from "zod";
import {
  birthDateSchema,
  dateSchema,
  kkNumberSchema,
  nameSchema,
  nikSchema,
  paginationSchema,
  passwordSchema,
  phoneSchema,
  requiredIdSchema,
} from "@/lib/validation";

// .strict() menolak field tak dikenal — mencegah mass assignment (mis. rtId, status, nikHash).

/** Satu anggota keluarga — TANPA NIK. */
const memberSchema = z
  .object({
    name: nameSchema,
    relation: z.enum(["SPOUSE", "CHILD", "PARENT", "IN_LAW", "SIBLING", "GRANDCHILD", "NEPHEW", "RELATIVE", "OTHER"], "Status hubungan tidak dikenal."),
    dob: birthDateSchema.optional(),
  })
  .strict();
const memberListSchema = z.array(memberSchema).max(30, "Maksimal 30 anggota keluarga.");

const houseNoSchema = z.string().trim().min(1, "No. rumah wajib diisi.").max(20);
const streetSchema = z.string().trim().max(150);

/**
 * Pengurus menyiapkan data KK (NIK dicocokkan saat warga daftar di aplikasi). Admin RW memilih RT; pengurus RT selalu RT-nya sendiri.
 * Akun aplikasi opsional: bila No. HP + password awal diisi, akun langsung dibuat (warga wajib ganti password saat login pertama).
 */
export const createHouseholdSchema = z
  .object({
    rtId: requiredIdSchema("RT").optional(),
    nik: nikSchema,
    headName: nameSchema,
    kkNumber: kkNumberSchema.optional(),
    houseNo: houseNoSchema.optional(),
    street: streetSchema.optional(),
    phone: phoneSchema.optional(),
    password: passwordSchema.optional(),
    members: memberListSchema.optional(),
  })
  .strict()
  .refine((v) => !v.phone === !v.password, { path: ["password"], message: "No. HP dan password awal diisi bersamaan (atau kosongkan keduanya)." });

const rentalSchema = z
  .object({
    ownerName: nameSchema,
    ownerPhone: phoneSchema.optional(),
    startDate: dateSchema.optional(),
    endDate: dateSchema,
  })
  .strict()
  .refine((r) => !r.startDate || r.startDate <= r.endDate, {
    path: ["endDate"],
    message: "Tanggal berakhir kontrak harus setelah tanggal mulai.",
  });

/** Data yang dilengkapi warga lewat aplikasi (dan bisa juga diubah pengurus). */
const detailFields = {
  kkNumber: kkNumberSchema,
  headDob: birthDateSchema.nullable(),
  job: z.string().trim().max(100).nullable(),
  houseNo: houseNoSchema,
  street: streetSchema.nullable(),
  residenceStatus: z.enum(["OWNED", "RENTED"], "Status tinggal harus OWNED atau RENTED."),
  /** Wajib bila residenceStatus = RENTED; null untuk menghapus data kontrak. */
  rental: rentalSchema.nullable(),
};

const nonEmpty = (v: object) => Object.keys(v).length > 0;

export const wargaUpdateHouseholdSchema = z
  .object(detailFields)
  .partial()
  .strict()
  .refine(nonEmpty, "Tidak ada data yang diubah.");

/**
 * Pengurus boleh juga membetulkan nama & no. HP (no. HP = login warga).
 * NIK hanya bisa dibetulkan selama warga belum punya akun aplikasi (NIK dipakai untuk login & pencocokan).
 */
export const rtUpdateHouseholdSchema = z
  .object({ ...detailFields, nik: nikSchema, headName: nameSchema, phone: phoneSchema })
  .partial()
  .strict()
  .refine(nonEmpty, "Tidak ada data yang diubah.");

/** Anggota keluarga — TANPA NIK. Dikirim sebagai daftar lengkap (menggantikan yang lama). */
export const membersSchema = z.object({ members: memberListSchema }).strict();

export const moveHouseholdSchema = z
  .object({
    movedAt: dateSchema.optional(),
    note: z.string().trim().min(5, "Keterangan pindah minimal 5 karakter.").max(500),
  })
  .strict();

export const listHouseholdsQuery = paginationSchema.extend({
  rtId: z.uuid("RT tidak valid.").optional(),
  q: z.string().trim().max(100).optional(),
  status: z.enum(["ACTIVE", "MOVED"]).default("ACTIVE"),
  complete: z.enum(["true", "false"]).transform((v) => v === "true").optional(),
  /** true = sudah punya akun aplikasi; false = belum daftar di aplikasi. */
  activated: z.enum(["true", "false"]).transform((v) => v === "true").optional(),
  /** PENDING = pendaftaran dari aplikasi yang menunggu persetujuan RT (tanpa ini, daftar hanya berisi warga yang diakui). */
  registration: z.enum(["PENDING"]).optional(),
});

/** Daftar dari aplikasi warga: nama, NIK & No. HP kepala keluarga, RT, dan password buatan sendiri. */
export const registerSchema = z
  .object({
    headName: nameSchema,
    nik: nikSchema,
    phone: phoneSchema,
    rtId: requiredIdSchema("RT"),
    password: passwordSchema,
  })
  .strict();
export type RegisterInput = z.output<typeof registerSchema>;

export const rejectRegistrationSchema = z.object({ reason: z.string().trim().min(5, "Alasan minimal 5 karakter.").max(300) }).strict();

/** Satu baris import Excel (setelah dibaca dari sel). */
export const importRowSchema = z.object({
  rt: z.string().trim().max(20).optional(),
  nik: nikSchema,
  headName: nameSchema,
  kkNumber: kkNumberSchema.optional(),
  houseNo: houseNoSchema.optional(),
  street: streetSchema.optional(),
});
export type ImportRow = z.output<typeof importRowSchema>;

export type CreateHouseholdInput = z.output<typeof createHouseholdSchema>;
export type UpdateHouseholdInput = z.output<typeof rtUpdateHouseholdSchema>;
export type MembersInput = z.output<typeof membersSchema>;
export type MoveHouseholdInput = z.output<typeof moveHouseholdSchema>;
export type ListHouseholdsQuery = z.output<typeof listHouseholdsQuery>;
