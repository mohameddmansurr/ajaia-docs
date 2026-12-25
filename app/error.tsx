"use client";

export default function ErrorPage({ retry }: { error: unknown; retry: () => void }) {
  return (
    <main className="center">
      <div className="panel" role="alert">
        <h1>This page could not be loaded</h1>
        <p className="muted">Something went wrong on our side. Please try again.</p>
        <button onClick={() => retry()}>Try again</button>
      </div>
    </main>
  );
}
