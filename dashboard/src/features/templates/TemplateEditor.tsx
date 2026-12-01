import { forwardRef, useImperativeHandle } from "react";
import { EditorContent, useEditor, useEditorState, type Editor } from "@tiptap/react";
import { Extension } from "@tiptap/core";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";
import type { Node as PMNode } from "@tiptap/pm/model";
import StarterKit from "@tiptap/starter-kit";
import TextAlign from "@tiptap/extension-text-align";
import { TableKit } from "@tiptap/extension-table";
import { AlignCenter, AlignJustify, AlignLeft, AlignRight, ListOrdered, Table } from "lucide-react";
import { cn } from "@/lib/cn";

const highlightKey = new PluginKey<DecorationSet>("variableHighlight");

/** Sorot penanda [nama_variabel] di editor (hanya tampilan; teks tetap teks biasa). */
const VariableHighlight = Extension.create({
  name: "variableHighlight",
  addProseMirrorPlugins() {
    const build = (doc: PMNode) => {
      const decorations: Decoration[] = [];
      doc.descendants((node, pos) => {
        if (!node.isText || !node.text) return;
        for (const m of node.text.matchAll(/\[[a-z][a-z0-9_]{1,39}\]/g)) {
          decorations.push(Decoration.inline(pos + m.index!, pos + m.index! + m[0].length, { class: "tpl-var" }));
        }
      });
      return DecorationSet.create(doc, decorations);
    };
    return [
      new Plugin<DecorationSet>({
        key: highlightKey,
        state: {
          init: (_, { doc }) => build(doc),
          apply: (tr, old) => (tr.docChanged ? build(tr.doc) : old),
        },
        props: { decorations: (state) => highlightKey.getState(state) },
      }),
    ];
  },
});

export type TemplateEditorHandle = { getHtml: () => string; insertVariable: (key: string) => void };

/** Kop RW di atas halaman (hanya tampilan; kop asli dibuat server saat dokumen diunduh). */
export type EditorKop = { title: string; region: string; contact: string };

export const TemplateEditor = forwardRef<TemplateEditorHandle, { initialHtml: string; kop: EditorKop; onDirty?: () => void }>(function TemplateEditor(
  { initialHtml, kop, onDirty },
  ref,
) {
  const editor = useEditor({
    extensions: [
      StarterKit.configure({ link: false, heading: { levels: [1, 2, 3] } }),
      TextAlign.configure({ types: ["heading", "paragraph"] }),
      TableKit.configure({ table: { resizable: false } }),
      VariableHighlight,
    ],
    content: initialHtml,
    onUpdate: () => onDirty?.(),
    editorProps: {
      attributes: {
        class: "tpl-page focus:outline-none",
        "aria-label": "Isi template surat",
      },
    },
  });

  useImperativeHandle(
    ref,
    () => ({
      getHtml: () => editor?.getHTML() ?? "",
      insertVariable: (key) => editor?.chain().focus().insertContent(`[${key}]`).run(),
    }),
    [editor],
  );

  return (
    <div className="flex flex-col border border-line bg-surface">
      {editor && <Toolbar editor={editor} />}
      <div className="flex justify-center overflow-x-auto p-6">
        <div className="w-full max-w-[720px] bg-white px-16 pb-14 pt-14 text-[#111] shadow-[0_2px_10px_rgba(31,34,48,0.12)]" style={{ fontFamily: "'Times New Roman', Times, serif" }}>
          <div className="flex flex-col items-center gap-0.5 pb-2.5 text-center" style={{ borderBottom: "3px double #111" }}>
            <span className="text-xl font-bold tracking-[0.04em]">{kop.title}</span>
            <span className="text-[13px]">{kop.region}</span>
            {kop.contact && <span className="text-[12px]">{kop.contact}</span>}
          </div>
          <EditorContent editor={editor} className="mt-6 min-h-[760px]" />
        </div>
      </div>
    </div>
  );
});

function Toolbar({ editor }: { editor: Editor }) {
  const s = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      bold: e.isActive("bold"),
      italic: e.isActive("italic"),
      underline: e.isActive("underline"),
      left: e.isActive({ textAlign: "left" }),
      center: e.isActive({ textAlign: "center" }),
      right: e.isActive({ textAlign: "right" }),
      justify: e.isActive({ textAlign: "justify" }),
      ordered: e.isActive("orderedList"),
    }),
  });
  const btn = (active: boolean) => cn("grid h-8 min-w-8 place-items-center px-2 text-[#1f2230] hover:bg-black/10", active && "bg-black/15");
  const sep = <span className="mx-1 h-5 w-px bg-black/20" aria-hidden />;
  // Mouse: mousedown + preventDefault menjaga seleksi di editor. Keyboard (Enter/Spasi) hanya memicu click (detail 0).
  const run = (fn: () => void) => ({
    onMouseDown: (e: React.MouseEvent) => {
      e.preventDefault();
      fn();
    },
    onClick: (e: React.MouseEvent) => {
      if (e.detail === 0) fn();
    },
  });

  return (
    <div
      role="toolbar"
      aria-label="Format teks"
      className="sticky top-[93px] z-[2] flex flex-wrap items-center gap-0.5 border-b border-line bg-[#ecebe6] px-2.5 py-1.5"
    >
      <button
        type="button"
        title="Tebal"
        aria-pressed={s.bold}
        className={cn(btn(s.bold), "text-[15px] font-extrabold")}
        {...run(() => editor.chain().focus().toggleBold().run())}
      >
        B
      </button>
      <button
        type="button"
        title="Miring"
        aria-pressed={s.italic}
        className={cn(btn(s.italic), "font-sans text-[15px] italic")}
        {...run(() => editor.chain().focus().toggleItalic().run())}
      >
        I
      </button>
      <button
        type="button"
        title="Garis bawah"
        aria-pressed={s.underline}
        className={cn(btn(s.underline), "text-[15px] underline")}
        {...run(() => editor.chain().focus().toggleUnderline().run())}
      >
        U
      </button>
      {sep}
      <button
        type="button"
        title="Rata kiri"
        aria-pressed={s.left}
        className={btn(s.left)}
        {...run(() => editor.chain().focus().setTextAlign("left").run())}
      >
        <AlignLeft className="size-4" />
      </button>
      <button
        type="button"
        title="Rata tengah"
        aria-pressed={s.center}
        className={btn(s.center)}
        {...run(() => editor.chain().focus().setTextAlign("center").run())}
      >
        <AlignCenter className="size-4" />
      </button>
      <button
        type="button"
        title="Rata kanan"
        aria-pressed={s.right}
        className={btn(s.right)}
        {...run(() => editor.chain().focus().setTextAlign("right").run())}
      >
        <AlignRight className="size-4" />
      </button>
      <button
        type="button"
        title="Rata kiri-kanan"
        aria-pressed={s.justify}
        className={btn(s.justify)}
        {...run(() => editor.chain().focus().setTextAlign("justify").run())}
      >
        <AlignJustify className="size-4" />
      </button>
      {sep}
      <button
        type="button"
        title="Daftar bernomor"
        aria-pressed={s.ordered}
        className={btn(s.ordered)}
        {...run(() => editor.chain().focus().toggleOrderedList().run())}
      >
        <ListOrdered className="size-4" />
      </button>
      <button
        type="button"
        title="Sisipkan tabel"
        className={btn(false)}
        {...run(() => editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: false }).run())}
      >
        <Table className="size-4" />
      </button>
      <span className="ml-auto font-mono text-[11px] text-[#1f2230]/60">A4 · Times New Roman 12</span>
    </div>
  );
}
