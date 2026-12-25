export class ApiError extends Error {
  /** `status` is 0 when no response arrived. */
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

/** Calls our JSON API from the browser and turns every failure into an ApiError. */
export async function api<T>(url: string, init: RequestInit & { json?: unknown } = {}): Promise<T> {
  const { json, ...rest } = init;
  if (json !== undefined) {
    rest.body = JSON.stringify(json);
    rest.headers = { "Content-Type": "application/json" };
  }
  let response: Response;
  try {
    response = await fetch(url, { cache: "no-store", ...rest });
  } catch {
    throw new ApiError(0, "Could not reach the server. Check your connection and try again.");
  }
  if (response.status === 204) return undefined as T;
  const body = await response.json().catch(() => null);
  if (!response.ok) throw new ApiError(response.status, body?.error ?? "Something went wrong. Please try again.");
  return body as T;
}

export const messageOf = (error: unknown) =>
  error instanceof ApiError ? error.message : "Something went wrong. Please try again.";

// Browsers refuse a keepalive request with a body over 64 KiB.
const KEEPALIVE_LIMIT = 60 * 1024;

/** Saves a document. `keepalive` lets a small save finish even if the tab is closed meanwhile. */
export function saveDocument(id: string, changes: { title: string; content: unknown; version: number }) {
  const body = JSON.stringify(changes);
  return api<{ version: number }>(`/api/documents/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body,
    keepalive: new TextEncoder().encode(body).length < KEEPALIVE_LIMIT,
  });
}
