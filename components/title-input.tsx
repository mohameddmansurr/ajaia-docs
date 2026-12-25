"use client";

import { useEffect, useState } from "react";
import { MAX_TITLE_LENGTH, UNTITLED } from "@/lib/limits";

export function TitleInput({ initial, onChange }: { initial: string; onChange: (title: string) => void }) {
  const [title, setTitle] = useState(initial);

  useEffect(() => {
    document.title = `${title.trim() || UNTITLED} · Ajaia Docs`;
  }, [title]);

  function change(value: string) {
    setTitle(value);
    onChange(value);
  }

  return (
    <input
      type="text"
      className="title-input"
      aria-label="Document title"
      value={title}
      maxLength={MAX_TITLE_LENGTH}
      onChange={(e) => change(e.target.value)}
      onBlur={() => !title.trim() && change(UNTITLED)}
      onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
    />
  );
}
