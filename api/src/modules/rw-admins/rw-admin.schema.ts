import { z } from "zod";
import {
  emailSchema,
  nameSchema,
  paginationSchema,
  passwordSchema,
  phoneSchema,
  usernameSchema,
} from "@/lib/validation";

// .strict() menolak field tak dikenal (mis. "role", "passwordHash") — mencegah mass assignment.

export const createRwAdminSchema = z
  .object({
    name: nameSchema,
    username: usernameSchema,
    phone: phoneSchema,
    email: emailSchema.optional(),
    position: z.enum(["KETUA", "SEKRETARIS", "BENDAHARA", "KEAMANAN"]).optional(),
    password: passwordSchema,
  })
  .strict();

export const updateRwAdminSchema = z
  .object({
    name: nameSchema,
    username: usernameSchema,
    phone: phoneSchema,
    email: emailSchema.nullable(),
    position: z.enum(["KETUA", "SEKRETARIS", "BENDAHARA", "KEAMANAN"]).nullable(),
    active: z.boolean(),
  })
  .partial()
  .strict()
  .refine((v) => Object.keys(v).length > 0, "Tidak ada data yang diubah.");

export const listRwAdminsQuery = paginationSchema.extend({
  q: z.string().trim().max(100).optional(),
  active: z.enum(["true", "false"]).transform((v) => v === "true").optional(),
});

export type CreateRwAdminInput = z.output<typeof createRwAdminSchema>;
export type UpdateRwAdminInput = z.output<typeof updateRwAdminSchema>;
export type ListRwAdminsQuery = z.output<typeof listRwAdminsQuery>;
