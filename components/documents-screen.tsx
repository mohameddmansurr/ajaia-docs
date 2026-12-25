"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { api, ApiError, messageOf } from "@/lib/api-client";
import { IMPORT_EXTENSIONS, IMPORT_HINT, importProblem } from "@/lib/limits";
import type { DocumentLists, DocumentSummary } from "@/lib/types";

const when = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });

export function DocumentsScreen() {
  const router = useRouter();
  const [lists, setLists] = useState<DocumentLists | null>(null);
  const [loadError, setLoadError] = useState("");
  const [actionError, setActionError] = useState("");
  const [busy, setBusy] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    setLoadError("");
    try {
      setLists(await api<DocumentLists>("/api/documents"));
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) router.push("/login");
      else setLoadError(messageOf(e));
    }
  }, [router]);

  useEffect(() => void load(), [load]);

  /** Runs something that creates a document, then opens it. */
  async function createWith(request: () => Promise<{ id: string }>) {
    setBusy(true);
    setActionError("");
    try {
      const { id } = await request();
      router.push(`/documents/${id}`);
    } catch (e) {
      setActionError(messageOf(e));
      setBusy(false);
    }
  }

  function importFile(file: File | undefined) {
    if (fileInput.current) fileInput.current.value = ""; // so the same file can be chosen again
    if (!file) return;
    const problem = importProblem(file);
    if (problem) return setActionError(problem.message);
    const body = new FormData();
    body.set("file", file);
    void createWith(() => api("/api/import", { method: "POST", body }));
  }

  return (
    <main className="page">
      <div className="page-head">
        <h1>Documents</h1>
        <input
          ref={fileInput}
          type="file"
          hidden
          aria-label="File to import"
          accept={IMPORT_EXTENSIONS.join(",")}
          onChange={(e) => importFile(e.target.files?.[0])}
        />
        <button disabled={busy} onClick={() => fileInput.current?.click()}>Import file</button>
        <button
          className="primary"
          disabled={busy}
          onClick={() => createWith(() => api("/api/documents", { method: "POST" }))}
        >
          New document
        </button>
        <p className="import-hint small muted">{IMPORT_HINT}</p>
      </div>
      {actionError && <p className="notice error" role="alert">{actionError}</p>}

      {loadError ? (
        <div className="notice error" role="alert">
          <p>Your documents could not be loaded. {loadError}</p>
          <div className="actions"><button onClick={load}>Try again</button></div>
        </div>
      ) : (
        <>
          <Section
            title="Owned by me"
            documents={lists?.owned}
            empty="You have no documents yet. Create one to start writing."
          />
          <Section
            title="Shared with me"
            documents={lists?.shared}
            empty="Nothing has been shared with you yet."
            showOwner
          />
        </>
      )}
    </main>
  );
}

type SectionProps = { title: string; documents?: DocumentSummary[]; empty: string; showOwner?: boolean };

function Section({ title, documents, empty, showOwner }: SectionProps) {
  return (
    <section className="doc-section" aria-label={title} aria-busy={!documents}>
      <h2>{title}</h2>
      {!documents ? (
        <div className="doc-list" role="status" aria-label={`Loading ${title}`}>
          <div className="row"><div className="skeleton" style={{ width: "45%", height: 16 }} /></div>
        </div>
      ) : documents.length === 0 ? (
        <p className="empty">{empty}</p>
      ) : (
        <ul className="doc-list">
          {documents.map((d) => (
            <li key={d.id}>
              <Link href={`/documents/${d.id}`}>
                <span className="title">{d.title}</span>
                {showOwner && <span className="small muted">Owner: {d.owner.name}</span>}
                <time className="small muted" dateTime={d.updatedAt}>{when.format(new Date(d.updatedAt))}</time>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
