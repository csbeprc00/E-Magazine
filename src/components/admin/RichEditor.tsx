"use client";

import { useRef, useState } from "react";
import { EditorContent, useEditor, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Link from "@tiptap/extension-link";
import Image from "@tiptap/extension-image";
import Underline from "@tiptap/extension-underline";

type Props = { name: string; defaultValue?: string | null; label: string };

/** Word-like editor for article text. The HTML is submitted with the form under `name`. */
export default function RichEditor({ name, defaultValue, label }: Props) {
  const [html, setHtml] = useState(defaultValue || "");
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({ heading: { levels: [2, 3, 4] } }),
      Underline,
      Link.configure({ openOnClick: false, autolink: true }),
      Image,
    ],
    content: defaultValue || "",
    onUpdate: ({ editor }) => setHtml(editor.isEmpty ? "" : editor.getHTML()),
  });

  async function insertImage(file: File) {
    if (!editor) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/admin/upload", { method: "POST", body: fd });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Upload failed");
      editor.chain().focus().setImage({ src: json.url, alt: file.name.replace(/\.[^.]+$/, "") }).run();
    } catch (e) {
      alert((e as Error).message);
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  function setLink() {
    if (!editor) return;
    const previous = editor.getAttributes("link").href as string | undefined;
    const url = window.prompt("Link address (https://…). Leave empty to remove the link.", previous || "https://");
    if (url === null) return;
    if (url === "" || url === "https://") editor.chain().focus().unsetLink().run();
    else editor.chain().focus().extendMarkRange("link").setLink({ href: url }).run();
  }

  return (
    <div>
      <span className="text-sm font-semibold">{label}</span>
      <div className="mt-1 overflow-hidden rounded-md border border-[#cfd9d2] bg-white focus-within:border-[#00A63E]">
        <Toolbar editor={editor} onLink={setLink} onImage={() => fileRef.current?.click()} uploading={uploading} />
        <div className="editor-content article-body max-h-[70vh] overflow-y-auto">
          <EditorContent editor={editor} />
        </div>
      </div>
      <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && insertImage(e.target.files[0])} />
      <input type="hidden" name={name} value={html} />
    </div>
  );
}

function Toolbar({ editor, onLink, onImage, uploading }: { editor: Editor | null; onLink: () => void; onImage: () => void; uploading: boolean }) {
  if (!editor) return <div className="h-11 border-b border-[#dfe7e1] bg-[#f6f8f7]" />;
  const b = (label: string, title: string, active: boolean, run: () => void) => (
    <button
      key={title}
      type="button"
      title={title}
      onMouseDown={(e) => e.preventDefault()}
      onClick={run}
      className={`min-w-9 rounded px-2 py-1 text-sm ${active ? "bg-[#00A63E] text-white" : "hover:bg-[#e3efe7]"}`}
    >
      {label}
    </button>
  );
  const c = () => editor.chain().focus();
  return (
    <div className="flex flex-wrap gap-1 border-b border-[#dfe7e1] bg-[#f6f8f7] p-1.5">
      {b("B", "Bold", editor.isActive("bold"), () => c().toggleBold().run())}
      {b("I", "Italic", editor.isActive("italic"), () => c().toggleItalic().run())}
      {b("U", "Underline", editor.isActive("underline"), () => c().toggleUnderline().run())}
      {b("H2", "Heading", editor.isActive("heading", { level: 2 }), () => c().toggleHeading({ level: 2 }).run())}
      {b("H3", "Sub-heading", editor.isActive("heading", { level: 3 }), () => c().toggleHeading({ level: 3 }).run())}
      {b("• List", "Bullet list", editor.isActive("bulletList"), () => c().toggleBulletList().run())}
      {b("1. List", "Numbered list", editor.isActive("orderedList"), () => c().toggleOrderedList().run())}
      {b("❝ Quote", "Quote", editor.isActive("blockquote"), () => c().toggleBlockquote().run())}
      {b("🔗 Link", "Link", editor.isActive("link"), onLink)}
      {b(uploading ? "Uploading…" : "🖼 Image", "Insert image", false, onImage)}
      {b("―", "Divider", false, () => c().setHorizontalRule().run())}
      {b("↶", "Undo", false, () => c().undo().run())}
      {b("↷", "Redo", false, () => c().redo().run())}
    </div>
  );
}
