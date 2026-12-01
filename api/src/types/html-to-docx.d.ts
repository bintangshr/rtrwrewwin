declare module "html-to-docx" {
  type DocumentOptions = {
    orientation?: "portrait" | "landscape";
    margins?: { top?: number; right?: number; bottom?: number; left?: number; header?: number; footer?: number };
    title?: string;
    creator?: string;
    font?: string;
    fontSize?: number;
    header?: boolean;
    footer?: boolean;
    pageNumber?: boolean;
    table?: { row?: { cantSplit?: boolean } };
  };
  export default function HTMLtoDOCX(
    htmlString: string,
    headerHTMLString?: string | null,
    documentOptions?: DocumentOptions,
    footerHTMLString?: string | null,
  ): Promise<Buffer | ArrayBuffer | Blob>;
}
