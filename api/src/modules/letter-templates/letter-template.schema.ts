import { z } from "zod";
import { paginationSchema } from "@/lib/validation";
import { MAX_TEMPLATE_HTML } from "./html";
import { VARIABLE_KEY } from "./variables";

const nameSchema = z.string().trim().min(3, "Nama template minimal 3 karakter.").max(120);
const descriptionSchema = z.string().trim().max(500);
const flowSchema = z.enum(["RT_RW", "RW_ONLY", "RT_ONLY"], "Alur TTD harus RT_RW, RW_ONLY, atau RT_ONLY.");
const htmlSchema = z.string().min(1, "Isi template wajib diisi.").max(MAX_TEMPLATE_HTML, "Isi template terlalu panjang.");

/** Definisi isian warga untuk variabel non-standar. */
export const fieldSchema = z
  .object({
    key: z.string().regex(VARIABLE_KEY, "Nama variabel tidak valid."),
    label: z.string().trim().min(2, "Label minimal 2 karakter.").max(80),
    required: z.boolean(),
    type: z.enum(["text", "textarea", "date", "number"], "Tipe isian harus text, textarea, date, atau number."),
    maxLength: z.number().int().min(1).max(2000).optional(),
  })
  .strict();
export type TemplateField = z.output<typeof fieldSchema>;

/** Data pendamping unggahan .docx (dikirim sebagai isian multipart). */
export const uploadTemplateSchema = z
  .object({ name: nameSchema, description: descriptionSchema.optional(), flow: flowSchema.default("RT_RW") })
  .strict();

export const createEditorTemplateSchema = z
  .object({ name: nameSchema, description: descriptionSchema.optional(), flow: flowSchema, htmlBody: htmlSchema })
  .strict();

export const updateTemplateSchema = z
  .object({
    name: nameSchema,
    description: descriptionSchema.nullable(),
    flow: flowSchema,
    active: z.boolean(),
    htmlBody: htmlSchema,
    fields: z.array(fieldSchema).max(50),
  })
  .partial()
  .strict()
  .refine((v) => Object.keys(v).length > 0, "Tidak ada data yang diubah.");

export const listTemplatesQuery = paginationSchema.extend({
  q: z.string().trim().max(100).optional(),
  active: z.enum(["true", "false"]).transform((v) => v === "true").optional(),
  source: z.enum(["DOCX", "EDITOR"]).optional(),
});

export type UploadTemplateInput = z.output<typeof uploadTemplateSchema>;
export type CreateEditorTemplateInput = z.output<typeof createEditorTemplateSchema>;
export type UpdateTemplateInput = z.output<typeof updateTemplateSchema>;
export type ListTemplatesQuery = z.output<typeof listTemplatesQuery>;
