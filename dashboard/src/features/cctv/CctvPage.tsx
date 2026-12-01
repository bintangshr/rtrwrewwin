import { PageBody, PageHeader } from "@/components/ui/Page";
import { CctvCommand } from "./CctvCommand";

export function CctvPage() {
  return (
    <>
      <PageHeader crumbs={[{ label: "Beranda", to: "/" }, { label: "Pusat Komando" }]} title="Pusat Komando CCTV & Keamanan" />
      <PageBody>
        <CctvCommand />
      </PageBody>
    </>
  );
}
