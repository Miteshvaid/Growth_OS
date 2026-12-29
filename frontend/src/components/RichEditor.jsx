import { useState, useEffect } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Placeholder from "@tiptap/extension-placeholder";
import CodeBlockLowlight from "@tiptap/extension-code-block-lowlight";
import { common, createLowlight } from "lowlight";
import {
  Bold, Italic, Strikethrough, Code, Heading1, Heading2, Heading3,
  List, ListOrdered, Quote, Undo2, Redo2, Maximize2, Minimize2,
  FileCode, Link as LinkIcon, Minus, Download, FileDown, Check, Loader2,
} from "lucide-react";
import jsPDF from "jspdf";

const lowlight = createLowlight(common);

function htmlToMarkdown(html = "") {
  return String(html)
    .replace(/<h1[^>]*>(.*?)<\/h1>/gi, "# $1\n\n")
    .replace(/<h2[^>]*>(.*?)<\/h2>/gi, "## $1\n\n")
    .replace(/<h3[^>]*>(.*?)<\/h3>/gi, "### $1\n\n")
    .replace(/<strong[^>]*>(.*?)<\/strong>/gi, "**$1**")
    .replace(/<b[^>]*>(.*?)<\/b>/gi, "**$1**")
    .replace(/<em[^>]*>(.*?)<\/em>/gi, "*$1*")
    .replace(/<s[^>]*>(.*?)<\/s>/gi, "~~$1~~")
    .replace(/<code[^>]*>(.*?)<\/code>/gi, "`$1`")
    .replace(/<li[^>]*>(.*?)<\/li>/gi, "- $1\n")
    .replace(/<blockquote[^>]*>(.*?)<\/blockquote>/gi, "> $1\n\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/p>/gi, "\n\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&")
    .trim();
}

export default function RichEditor({
  title = "Untitled Note",
  content = "",
  onChange,
  saveStatus = "saved", // saved | saving | unsaved | conflict
  placeholder = "Write your notes, summaries, formulas, and code snippets...",
}) {
  const [focusMode, setFocusMode] = useState(false);

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        codeBlock: false,
        heading: { levels: [1, 2, 3] },
      }),
      Placeholder.configure({ placeholder, emptyEditorClass: "is-editor-empty" }),
      CodeBlockLowlight.configure({ lowlight }),
    ],
    content: content || "",
    onUpdate: ({ editor: ed }) => {
      onChange?.(ed.getHTML());
    },
  });

  useEffect(() => {
    if (!editor) return;
    if (content !== editor.getHTML()) {
      editor.commands.setContent(content || "", false);
    }
  }, [content, editor]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape" && focusMode) setFocusMode(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [focusMode]);

  const insertLink = () => {
    const url = window.prompt("Enter URL (https://...)");
    if (!url || !/^https?:\/\//i.test(url)) return;
    const text = window.prompt("Link text", url) || url;
    editor?.chain().focus().insertContent(`<a href="${url}" target="_blank" rel="noopener noreferrer">${text}</a> `).run();
  };

  const insertMathBlock = () => {
    const expr = window.prompt("Enter formula / math expression (e.g. E = mc^2 or O(n log n))");
    if (!expr) return;
    editor?.chain().focus().insertContent(`<pre><code>$$ ${expr} $$</code></pre><p></p>`).run();
  };

  const insertChecklistItem = () => {
    editor?.chain().focus().insertContent(`<p>☐ Task item — replace text</p>`).run();
  };

  const exportMarkdown = () => {
    const md = `# ${title}\n\n${htmlToMarkdown(editor?.getHTML() || "")}`;
    const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${title.replace(/[^a-z0-9-_]+/gi, "_") || "note"}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportPDF = () => {
    const doc = new jsPDF();
    doc.setFillColor(13, 17, 23);
    doc.rect(0, 0, 210, 26, "F");
    doc.setTextColor(240, 246, 252);
    doc.setFontSize(14);
    doc.text("GrowthOS Notes", 14, 16);
    doc.setTextColor(15, 23, 42);
    doc.setFontSize(18);
    const titleLines = doc.splitTextToSize(title || "Untitled Note", 180);
    doc.text(titleLines, 14, 40);
    doc.setFontSize(11);
    const plain = (editor?.getText() || "").trim();
    const lines = doc.splitTextToSize(plain || "(Empty note)", 180);
    let y = 40 + titleLines.length * 9 + 6;
    for (const line of lines) {
      if (y > 280) {
        doc.addPage();
        y = 20;
      }
      doc.text(line, 14, y);
      y += 6;
    }
    doc.save(`${title.replace(/[^a-z0-9-_]+/gi, "_") || "note"}.pdf`);
  };

  if (!editor) return null;

  const toolBtn = (active, onClick, label, Icon) => (
    <button
      type="button"
      onClick={onClick}
      title={label}
      aria-label={label}
      className={`p-1.5 rounded-md transition-colors ${
        active ? "bg-accent/20 text-accent" : "text-muted hover:text-ink hover:bg-elevated"
      }`}
    >
      <Icon className="w-3.5 h-3.5" />
    </button>
  );

  return (
    <div className={focusMode ? "fixed inset-0 z-50 bg-bg p-6 flex flex-col" : "go-card overflow-hidden flex flex-col"}>
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 border-b border-border bg-surface">
        <div className="flex flex-wrap items-center gap-0.5">
          {toolBtn(editor.isActive("heading", { level: 1 }), () => editor.chain().focus().toggleHeading({ level: 1 }).run(), "Heading 1", Heading1)}
          {toolBtn(editor.isActive("heading", { level: 2 }), () => editor.chain().focus().toggleHeading({ level: 2 }).run(), "Heading 2", Heading2)}
          {toolBtn(editor.isActive("heading", { level: 3 }), () => editor.chain().focus().toggleHeading({ level: 3 }).run(), "Heading 3", Heading3)}
          <span className="w-px h-4 bg-border mx-1" />
          {toolBtn(editor.isActive("bold"), () => editor.chain().focus().toggleBold().run(), "Bold", Bold)}
          {toolBtn(editor.isActive("italic"), () => editor.chain().focus().toggleItalic().run(), "Italic", Italic)}
          {toolBtn(editor.isActive("strike"), () => editor.chain().focus().toggleStrike().run(), "Strikethrough", Strikethrough)}
          {toolBtn(editor.isActive("code"), () => editor.chain().focus().toggleCode().run(), "Inline code", Code)}
          <span className="w-px h-4 bg-border mx-1" />
          {toolBtn(editor.isActive("bulletList"), () => editor.chain().focus().toggleBulletList().run(), "Bullet list", List)}
          {toolBtn(editor.isActive("orderedList"), () => editor.chain().focus().toggleOrderedList().run(), "Numbered list", ListOrdered)}
          {toolBtn(editor.isActive("blockquote"), () => editor.chain().focus().toggleBlockquote().run(), "Quote", Quote)}
          {toolBtn(editor.isActive("codeBlock"), () => editor.chain().focus().toggleCodeBlock().run(), "Code block", FileCode)}
          {toolBtn(false, () => editor.chain().focus().setHorizontalRule().run(), "Divider", Minus)}
          {toolBtn(false, insertLink, "Insert link", LinkIcon)}
          <button type="button" onClick={insertChecklistItem} className="px-1.5 py-1 rounded text-[11px] text-muted hover:text-ink hover:bg-elevated" title="Insert checklist item">☐</button>
          <button type="button" onClick={insertMathBlock} className="px-1.5 py-1 rounded text-[11px] font-mono text-muted hover:text-ink hover:bg-elevated" title="Insert math formula">fx</button>
          <span className="w-px h-4 bg-border mx-1" />
          {toolBtn(false, () => editor.chain().focus().undo().run(), "Undo", Undo2)}
          {toolBtn(false, () => editor.chain().focus().redo().run(), "Redo", Redo2)}
        </div>

        <div className="flex items-center gap-1.5">
          <span className="text-[11px] text-muted inline-flex items-center gap-1 mr-1">
            {saveStatus === "saving" && <><Loader2 className="w-3 h-3 animate-spin" /> Saving...</>}
            {saveStatus === "saved" && <><Check className="w-3 h-3 text-growth" /> Saved</>}
            {saveStatus === "conflict" && <span className="text-danger">Conflict</span>}
          </span>
          <button type="button" onClick={exportMarkdown} title="Export Markdown" className="p-1.5 rounded-md text-muted hover:text-ink hover:bg-elevated">
            <Download className="w-3.5 h-3.5" />
          </button>
          <button type="button" onClick={exportPDF} title="Export PDF" className="p-1.5 rounded-md text-muted hover:text-ink hover:bg-elevated">
            <FileDown className="w-3.5 h-3.5" />
          </button>
          <button type="button" onClick={() => setFocusMode((f) => !f)} title="Toggle focus writing mode" className="p-1.5 rounded-md text-muted hover:text-ink hover:bg-elevated">
            {focusMode ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* Editor Surface */}
      <div className={`px-5 py-4 overflow-y-auto bg-bg/40 ${focusMode ? "flex-1 max-w-4xl w-full mx-auto" : "min-h-[300px] max-h-[60vh]"}`}>
        <EditorContent editor={editor} />
      </div>
    </div>
  );
}
