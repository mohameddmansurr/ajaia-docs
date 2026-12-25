"use client";

import { useSyncExternalStore } from "react";
import type { Autosaver, SaveStatus } from "@/lib/autosave";

const LABELS: Record<SaveStatus, string> = {
  saved: "Saved",
  unsaved: "Unsaved",
  saving: "Saving…",
  error: "Error",
  conflict: "Error",
};

type Saver = Pick<Autosaver<never>, "subscribe" | "getState" | "flush">;
type Props = { saver: Saver };

const useSaveState = (saver: Saver) =>
  useSyncExternalStore(saver.subscribe, saver.getState, saver.getState);

export function SaveStatusText({ saver }: Props) {
  const { status } = useSaveState(saver);
  return <span className="save-status" data-status={status} role="status">{LABELS[status]}</span>;
}

/** Explains a failed save. Shows nothing while all is well. */
export function SaveNotice({ saver, onReload }: Props & { onReload: () => void }) {
  const { status, message } = useSaveState(saver);
  if (status === "conflict") {
    return (
      <div className="notice error" role="alert">
        <p>
          {message} Your last changes are not saved. Copy anything you need from the text below, then reload to get
          the latest version.
        </p>
        <div className="actions"><button onClick={onReload}>Reload document</button></div>
      </div>
    );
  }
  if (!message) return null;
  return (
    <div className="notice error" role="alert">
      <p>Your latest changes are not saved. {message}</p>
      <div className="actions"><button onClick={() => saver.flush()}>Save now</button></div>
    </div>
  );
}
