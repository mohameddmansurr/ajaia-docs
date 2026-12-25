import type { Metadata } from "next";
import { connection } from "next/server";
import { SignInList } from "@/components/sign-in-list";
import { listUsers } from "@/lib/session";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage() {
  await connection(); // read the users per request, not at build time
  const users = await listUsers();
  return (
    <main className="center">
      <div className="panel">
        <div>
          <h1>Sign in to Ajaia Docs</h1>
          <p className="muted">This demo has no passwords. Pick a user to continue.</p>
        </div>
        <SignInList users={users} />
      </div>
    </main>
  );
}
