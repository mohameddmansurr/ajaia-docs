"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, messageOf } from "@/lib/api-client";

/** The bar on list pages: who is signed in, and a way to switch user. */
export function TopBar({ userName }: { userName: string }) {
  const router = useRouter();
  const [error, setError] = useState("");

  async function signOut() {
    try {
      await api("/api/session", { method: "DELETE" });
      router.push("/login");
      router.refresh();
    } catch (e) {
      setError(messageOf(e));
    }
  }

  return (
    <header className="topbar">
      <Link href="/documents" className="brand grow">Ajaia Docs</Link>
      {error && <span className="small" role="alert">{error}</span>}
      <span className="small muted">{userName}</span>
      <button onClick={signOut}>Switch user</button>
    </header>
  );
}
