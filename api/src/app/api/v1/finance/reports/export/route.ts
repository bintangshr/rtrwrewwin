import { handler } from "@/lib/errors";
import { requireUser } from "@/lib/auth/current-user";
import { fileDownloadResponse, safeFileName } from "@/lib/upload";
import { parseQuery } from "@/lib/validation";
import { XLSX_TYPE } from "@/modules/finance/file-response";
import { exportQuery } from "@/modules/finance/finance.schema";
import { exportReport } from "@/modules/finance/report.service";

// GET /api/v1/finance/reports/export?from=YYYY-MM&to=YYYY-MM — Excel: ringkasan bulanan + daftar transaksi (maks. 24 bulan).
export const GET = handler(async (req) => {
  const user = await requireUser(req);
  const { from, to } = parseQuery(req, exportQuery);
  const file = await exportReport(user, from, to);
  return fileDownloadResponse(file.buffer, safeFileName(file.name, "laporan-keuangan", ".xlsx"), XLSX_TYPE);
});
