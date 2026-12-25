"use client";

import { useRef, useState, type FormEvent } from "react";
import { api, messageOf } from "@/lib/api-client";
import type { FullDocument, Person } from "@/lib/types";

/** Shown to the owner only. The server enforces the same rule. */
export function ShareButton({ doc }: { doc: FullDocument }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [people, setPeople] = useState(doc.sharedWith ?? []);
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);

  function open() {
    setResult(null);
    dialog.current?.showModal();
  }

  async function share(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setResult(null);
    try {
      const { person, alreadyShared } = await api<{ person: Person; alreadyShared: boolean }>(
        `/api/documents/${doc.id}/shares`,
        { method: "POST", json: { email } },
      );
      setPeople((list) => (list.some((p) => p.email === person.email) ? list : [...list, person]));
      setResult({
        ok: true,
        text: alreadyShared ? `${person.name} already has access.` : `Shared with ${person.name}. They can edit.`,
      });
      setEmail("");
    } catch (e) {
      setResult({ ok: false, text: messageOf(e) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button className="primary" onClick={open}>Share</button>
      <dialog ref={dialog} aria-labelledby="share-title">
        <div className="dialog-body">
          <h2 id="share-title">Share this document</h2>
          <form className="share-form" onSubmit={share} noValidate>
            <label htmlFor="share-email">Email of the person to add</label>
            <div className="fields">
              <input
                id="share-email"
                type="email"
                autoComplete="off"
                placeholder="cam@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
              <button className="primary" disabled={busy || !email.trim()}>{busy ? "Sharing…" : "Share"}</button>
            </div>
          </form>
          <div role="status">
            {result && <p className={result.ok ? "notice" : "notice error"}>{result.text}</p>}
          </div>
          <ul className="people" aria-label="People with access">
            <li><span>{doc.owner.name}</span><span className="muted">Owner</span></li>
            {people.map((p) => (
              <li key={p.email}><span>{p.name}</span><span className="muted">Can edit</span></li>
            ))}
          </ul>
          <button onClick={() => dialog.current?.close()}>Done</button>
        </div>
      </dialog>
    </>
  );
}
