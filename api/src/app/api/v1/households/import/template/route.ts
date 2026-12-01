import { handler } from "@/lib/errors";
import { requireUser } from "@/lib/auth/current-user";
import { requireHouseholdManager } from "@/lib/rbac";
import { fileDownloadResponse } from "@/lib/upload";
import { XLSX_TYPE } from "@/modules/finance/file-response";
import { importTemplate } from "@/modules/households/household-import.service";

// GET /api/v1/households/import/template — template Excel import data KK (kolom NIK/No. KK berformat Teks).
export const GET = handler(async (req) => {
  const user = await requireUser(req);
  requireHouseholdManager(user);
  return fileDownloadResponse(await importTemplate(user), "template-data-warga.xlsx", XLSX_TYPE);
});
