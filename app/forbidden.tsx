import Link from "next/link";

export default function Forbidden() {
  return (
    <main className="center">
      <div className="panel">
        <h1>You do not have access to this document</h1>
        <p className="muted">Ask its owner to share it with you, or switch to another user.</p>
        <Link className="button" href="/documents">Back to documents</Link>
      </div>
    </main>
  );
}
