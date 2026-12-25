"use client";

import { EditorContent, useEditor, type Editor } from "@tiptap/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type MouseEvent } from "react";
import { saveDocument } from "@/lib/api-client";
import { Autosaver } from "@/lib/autosave";
import { extensions } from "@/lib/extensions";
import type { FullDocument } from "@/lib/types";
import { SheetSkeleton } from "./document-screen";
import { SaveNotice, SaveStatusText } from "./save-status";
import { ShareButton } from "./share-button";
import { TitleInput } from "./title-input";
import { Toolbar } from "./toolbar";

type Props = { doc: FullDocument; onReload: () => void };

/**
 * The editor shell. It must not re-render while someone types: the title, the save status and
 * the toolbar each hold their own state, and the text itself lives in Tiptap.
 */
export function DocumentEditor({ doc, onReload }: Props) {
  const router = useRouter();
  const title = useRef(doc.title);
  const editorRef = useRef<Editor | null>(null);

  const [saver] = useState(
    () =>
      new Autosaver({
        version: doc.version,
        read: () => ({ title: title.current, content: editorRef.current?.getJSON() ?? doc.content }),
        send: (snapshot, version) => saveDocument(doc.id, { ...snapshot, version }),
      }),
  );

  const editor = useEditor({
    extensions,
    content: doc.content,
    immediatelyRender: false,
    shouldRerenderOnTransaction: false,
    editorProps: { attributes: { "aria-label": "Document text", role: "textbox", "aria-multiline": "true" } },
    onCreate: ({ editor }) => void (editorRef.current = editor),
    onUpdate: () => saver.edit(),
  });

  useEffect(() => {
    saver.open();
    const onHide = () => {
      if (document.visibilityState === "hidden") void saver.flush();
    };
    const onLeave = (event: BeforeUnloadEvent) => {
      if (saver.hasUnsavedEdits) event.preventDefault();
    };
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("beforeunload", onLeave);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("beforeunload", onLeave);
      saver.close(); // leaving through the app, for example with the Back button
    };
  }, [saver]);

  // Someone else saved first. Keep this text readable and copyable, but stop taking edits.
  useEffect(
    () =>
      saver.subscribe(() => {
        if (saver.getState().status === "conflict") editorRef.current?.setEditable(false);
      }),
    [saver],
  );

  /** Saves before going back, so the list shows the new title. Asks first if saving fails. */
  async function leave(event: MouseEvent) {
    if (!saver.hasUnsavedEdits || event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    if ((await saver.flush()) || window.confirm("Some changes are not saved. Leave without them?")) {
      router.push("/documents");
    }
  }

  return (
    <>
      <header className="topbar">
        <Link href="/documents" className="button" onClick={leave}>Documents</Link>
        <div className="grow title-slot">
          <TitleInput initial={doc.title} onChange={(value) => ((title.current = value), saver.edit())} />
        </div>
        <SaveStatusText saver={saver} />
        {doc.role === "owner" ? (
          <ShareButton doc={doc} />
        ) : (
          <span className="small muted">Shared by {doc.owner.name}</span>
        )}
      </header>
      <Toolbar editor={editor} />
      <main className="sheet-wrap">
        <SaveNotice saver={saver} onReload={onReload} />
        {editor ? <div className="sheet"><EditorContent editor={editor} /></div> : <SheetSkeleton />}
      </main>
    </>
  );
}
