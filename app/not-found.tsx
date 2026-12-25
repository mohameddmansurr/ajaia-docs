import Link from "next/link";

export default function NotFound() {
  return (
    <main className="center">
      <div className="panel">
        <h1>There is nothing at this address</h1>
        <p className="muted">The document may have been removed, or the link may be incomplete.</p>
        <Link className="button" href="/documents">Back to documents</Link>
      </div>
    </main>
  );
}
