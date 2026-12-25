import { beforeAll } from "vitest";
import { query } from "@/lib/db";
import { createSessionToken, SESSION_COOKIE } from "@/lib/session";

export const OWNER = "00000000-0000-4000-8000-000000000001";
export const COLLABORATOR = "00000000-0000-4000-8000-000000000002";
export const OUTSIDER = "00000000-0000-4000-8000-000000000003";

/**
 * Starts this file's in-memory Postgres before any test runs. It takes a few seconds, so it
 * needs its own limit: a test that times out during start-up leaves the whole run hanging.
 */
export function useDatabase() {
  beforeAll(async () => {
    await query("select 1");
  }, 60_000);
}

type Options = { as?: string; method?: string; json?: unknown; form?: FormData };

/** Builds a request the way a signed-in (or signed-out) browser would send it. */
export function request(path: string, { as, method = "GET", json, form }: Options = {}) {
  const headers = new Headers();
  if (as) headers.set("cookie", `${SESSION_COOKIE}=${createSessionToken(as)}`);
  return new Request(`http://test${path}`, { method, headers, body: form ?? (json === undefined ? undefined : JSON.stringify(json)) });
}
