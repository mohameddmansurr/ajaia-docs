"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { api, messageOf } from "@/lib/api-client";
import type { FullDocument } from "@/lib/types";
import { DocumentEditor } from "./document-editor";

/** Loads one document and shows the editor, a loading state, or what went wrong. */
export function DocumentScreen({ id }: { id: string }) {
  const [doc, setDoc] = useState<FullDocument | null>(null);
  const [error, setError] = useState("");
  const [loads, setLoads] = useState(0);

  useEffect(() => {
    let current = true;
    api<FullDocument>(`/api/documents/${id}`).then(
      (loaded) => current && setDoc(loaded),
      (e) => current && setError(messageOf(e)),
    );
    return () => void (current = false);
  }, [id, loads]);

  const reload = useCallback(() => {
    setDoc(null);
    setError("");
    setLoads((n) => n + 1);
  }, []);

  if (doc) return <DocumentEditor key={loads} doc={doc} onReload={reload} />;

  return (
    <>
      <header className="topbar"><Link href="/documents" className="button">Documents</Link></header>
      <main className="sheet-wrap">
        {error ? (
          <div className="notice error" role="alert">
            <p>This document could not be opened. {error}</p>
            <div className="actions"><button onClick={reload}>Try again</button></div>
          </div>
        ) : (
          <SheetSkeleton />
        )}
      </main>
    </>
  );
}

export function SheetSkeleton() {
  return (
    <div className="sheet" role="status" aria-label="Loading document">
      {["60%", "95%", "88%", "92%", "40%"].map((width) => (
        <div key={width} className="skeleton" style={{ width, height: 16, marginBottom: 16 }} />
      ))}
    </div>
  );
}
