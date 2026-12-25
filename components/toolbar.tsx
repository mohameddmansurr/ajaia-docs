"use client";

import { useEditorState, type Editor } from "@tiptap/react";
import { Fragment, type ReactNode } from "react";

const NONE = { bold: false, italic: false, underline: false, h1: false, h2: false, bulletList: false, orderedList: false };
type Format = keyof typeof NONE;

const GROUPS: { format: Format; label: string; face: ReactNode; toggle: (editor: Editor) => void }[][] = [
  [
    { format: "bold", label: "Bold", face: <b>B</b>, toggle: (e) => e.chain().focus().toggleBold().run() },
    { format: "italic", label: "Italic", face: <i>I</i>, toggle: (e) => e.chain().focus().toggleItalic().run() },
    { format: "underline", label: "Underline", face: <u>U</u>, toggle: (e) => e.chain().focus().toggleUnderline().run() },
  ],
  [
    { format: "h1", label: "Heading 1", face: "H1", toggle: (e) => e.chain().focus().toggleHeading({ level: 1 }).run() },
    { format: "h2", label: "Heading 2", face: "H2", toggle: (e) => e.chain().focus().toggleHeading({ level: 2 }).run() },
  ],
  [
    { format: "bulletList", label: "Bulleted list", face: "• List", toggle: (e) => e.chain().focus().toggleBulletList().run() },
    { format: "orderedList", label: "Numbered list", face: "1. List", toggle: (e) => e.chain().focus().toggleOrderedList().run() },
  ],
];

export function Toolbar({ editor }: { editor: Editor | null }) {
  // Only booleans, so the toolbar re-renders when a button changes and not on every keystroke.
  const active =
    useEditorState({
      editor,
      selector: ({ editor: e }) =>
        e && {
          bold: e.isActive("bold"),
          italic: e.isActive("italic"),
          underline: e.isActive("underline"),
          h1: e.isActive("heading", { level: 1 }),
          h2: e.isActive("heading", { level: 2 }),
          bulletList: e.isActive("bulletList"),
          orderedList: e.isActive("orderedList"),
        },
    }) ?? NONE;

  return (
    <div className="toolbar" role="toolbar" aria-label="Formatting">
      {GROUPS.map((group, i) => (
        <Fragment key={i}>
          {i > 0 && <span className="divider" />}
          {group.map(({ format, label, face, toggle }) => (
            <button
              key={format}
              type="button"
              title={label}
              aria-label={label}
              aria-pressed={active[format]}
              disabled={!editor}
              onMouseDown={(e) => e.preventDefault()} // keep the text selection
              onClick={() => editor && toggle(editor)}
            >
              {face}
            </button>
          ))}
        </Fragment>
      ))}
    </div>
  );
}
