import { describe, expect, it } from "vitest";
import { DELETE, POST } from "@/app/api/session/route";
import { createSessionToken, requireUser, verifySessionToken } from "@/lib/session";
import { query } from "@/lib/db";
import { useDatabase } from "./helpers";

useDatabase();

const post = (body: unknown) =>
  POST(new Request("http://test/api/session", { method: "POST", body: JSON.stringify(body) }));

describe("session", () => {
  it("signs in a seeded user with a signed httpOnly cookie", async () => {
    const response = await post({ email: "Olivia@Example.com" });
    expect(response.status).toBe(200);
    const cookie = response.headers.get("set-cookie")!;
    expect(cookie).toMatch(/HttpOnly/);
    const request = new Request("http://test", { headers: { cookie: cookie.split(";")[0] } });
    expect((await requireUser(request)).name).toBe("Olivia Owner");
  });

  it("rejects unknown users and malformed input", async () => {
    expect((await post({ email: "stranger@example.com" })).status).toBe(400);
    expect((await post({})).status).toBe(400);
  });

  it("rejects a tampered or expired token", () => {
    const token = createSessionToken("user-a");
    expect(verifySessionToken(token)).toBe("user-a");
    expect(verifySessionToken(token.replace("user-a", "user-b"))).toBeNull();
    expect(verifySessionToken(token, Date.now() + 8 * 24 * 3600 * 1000)).toBeNull();
    expect(verifySessionToken("nonsense")).toBeNull();
  });

  it("clears the cookie on sign-out", async () => {
    expect((await DELETE()).headers.get("set-cookie")).toMatch(/Max-Age=0/);
  });
});

describe("schema", () => {
  it("has row level security on, so a role without policies reads nothing", async () => {
    await query("create role visitor");
    await query("grant select on users, documents, document_shares to visitor");
    await query("set role visitor");
    const rows = await query("select * from users");
    await query("reset role");
    expect(rows).toEqual([]);
    expect(await query("select * from users")).toHaveLength(3);
  });
});
