import { describe, expect, it } from "vitest";
import * as collection from "@/app/api/documents/route";
import * as item from "@/app/api/documents/[id]/route";
import { OWNER, request, useDatabase } from "./helpers";

useDatabase();

const ctx = (id: string) => ({ params: Promise.resolve({ id }) });
const doc = (text: string) => ({ type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text }] }] });

async function create() {
  const response = await collection.POST(request("/api/documents", { as: OWNER, method: "POST" }));
  expect(response.status).toBe(201);
  return ((await response.json()) as { id: string }).id;
}
const get = async (id: string) => (await item.GET(request("/", { as: OWNER }), ctx(id))).json();
const patch = (id: string, json: unknown) => item.PATCH(request("/", { as: OWNER, method: "PATCH", json }), ctx(id));

describe("documents", () => {
  it("creates an empty document that can be edited, renamed and reopened", async () => {
    const id = await create();
    expect(await get(id)).toMatchObject({ title: "Untitled", version: 1, role: "owner" });
    expect((await patch(id, { version: 1, title: "  Plan ", content: doc("hello") })).status).toBe(200);
    expect(await get(id)).toMatchObject({ title: "Plan", version: 2, content: doc("hello") });
  });

  it("refuses a stale save with 409 and keeps the newer content", async () => {
    const id = await create();
    expect((await patch(id, { version: 1, content: doc("newer") })).status).toBe(200);
    expect((await patch(id, { version: 1, content: doc("stale") })).status).toBe(409);
    expect((await get(id)).content).toEqual(doc("newer"));
  });

  it("lets only one of two simultaneous saves win", async () => {
    const id = await create();
    const results = await Promise.all(["a", "b", "c"].map((t) => patch(id, { version: 1, content: doc(t) })));
    expect(results.map((r) => r.status).sort()).toEqual([200, 409, 409]);
  });

  it("turns an empty title into Untitled", async () => {
    const id = await create();
    await patch(id, { version: 1, title: "   " });
    expect((await get(id)).title).toBe("Untitled");
  });

  it("rejects invalid input with 400 and changes nothing", async () => {
    const id = await create();
    const bad = [
      {},
      { version: 1 },
      { title: "no version" },
      { version: 1, content: "text" },
      { version: 1, content: { type: "paragraph" } },
      { version: 1, content: { type: "doc", content: [{ type: "script" }] } },
    ];
    for (const json of bad) expect((await patch(id, json)).status, JSON.stringify(json)).toBe(400);
    expect((await get(id)).version).toBe(1);
  });

  it("stores text Postgres would refuse, without the characters it cannot hold", async () => {
    const id = await create();
    expect((await patch(id, { version: 1, title: "a\0b", content: doc("x\0y \ud83d z") })).status).toBe(200);
    expect(await get(id)).toMatchObject({ title: "ab", content: doc("xy \ufffd z") });
  });

  it("lists documents without their content", async () => {
    await create();
    const { owned } = await (await collection.GET(request("/api/documents", { as: OWNER }))).json();
    expect(Object.keys(owned[0]).sort()).toEqual(["id", "owner", "title", "updatedAt"]);
  });

  it("answers 404 for ids that do not exist", async () => {
    for (const id of ["not-an-id", crypto.randomUUID()])
      expect((await item.GET(request("/", { as: OWNER }), ctx(id))).status).toBe(404);
  });
});
