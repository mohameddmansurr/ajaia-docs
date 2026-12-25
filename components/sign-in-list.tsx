"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, messageOf } from "@/lib/api-client";

type Props = { users: { id: string; name: string; email: string }[] };

export function SignInList({ users }: Props) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function signIn(email: string) {
    setBusy(true);
    setError("");
    try {
      await api("/api/session", { method: "POST", json: { email } });
      router.push("/documents");
      router.refresh();
    } catch (e) {
      setError(messageOf(e));
      setBusy(false);
    }
  }

  return (
    <>
      {error && <p className="notice error" role="alert">{error}</p>}
      <ul className="user-list">
        {users.map((user) => (
          <li key={user.id}>
            <button disabled={busy} onClick={() => signIn(user.email)}>
              <span>
                {user.name}
                <span className="muted small">{user.email}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}
