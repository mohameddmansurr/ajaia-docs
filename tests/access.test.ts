import { beforeEach, describe, expect, it } from "vitest";
import * as collection from "@/app/api/documents/route";
import * as item from "@/app/api/documents/[id]/route";
import * as shares from "@/app/api/documents/[id]/shares/route";
import { COLLABORATOR, OUTSIDER, OWNER, request, useDatabase } from "./helpers";

useDatabase();

const CAM = "cam@example.com";
const content = { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "edited" }] }] };

let id: string;
const ctx = () => ({ params: Promise.resolve({ id }) });
const open = (as?: string) => item.GET(request("/", { as }), ctx());
const save = (as?: string, version = 1) => item.PATCH(request("/", { as, method: "PATCH", json: { version, content } }), ctx());
const share = (as: string | undefined, email: unknown) =>
  shares.POST(request("/", { as, method: "POST", json: { email } }), ctx());
const lists = async (as: string) => (await collection.GET(request("/", { as }))).json();

beforeEach(async () => {
  const response = await collection.POST(request("/", { as: OWNER, method: "POST" }));
  id = (await response.json()).id;
});

describe("without access", () => {
  it("gets 403 from every document route", async () => {
    expect((await open(OUTSIDER)).status).toBe(403);
    expect((await save(OUTSIDER)).status).toBe(403);
    expect((await share(OUTSIDER, "nora@example.com")).status).toBe(403);
  });

  it("learns nothing about the document from the refusal or the list", async () => {
    expect(await (await open(OUTSIDER)).json()).toEqual({ error: "You do not have access to this document." });
    const { owned, shared } = await lists(OUTSIDER);
    expect([...owned, ...shared]).toEqual([]);
  });

  it("is still refused after the document is shared with somebody else", async () => {
    await share(OWNER, CAM);
    expect((await open(OUTSIDER)).status).toBe(403);
    expect((await save(OUTSIDER)).status).toBe(403);
  });

  it("gets 401 everywhere when signed out", async () => {
    expect((await open()).status).toBe(401);
    expect((await save()).status).toBe(401);
    expect((await share(undefined, CAM)).status).toBe(401);
    expect((await collection.GET(request("/"))).status).toBe(401);
    expect((await collection.POST(request("/", { method: "POST" }))).status).toBe(401);
  });
});

describe("after sharing", () => {
  it("the collaborator can open and edit, and sees the owner in the shared list", async () => {
    expect((await open(COLLABORATOR)).status).toBe(403);
    expect((await share(OWNER, CAM)).status).toBe(201);

    const opened = await open(COLLABORATOR);
    expect(opened.status).toBe(200);
    expect(await opened.json()).toMatchObject({ role: "editor", owner: { name: "Olivia Owner" } });
    expect((await save(COLLABORATOR)).status).toBe(200);
    expect((await (await open(OWNER)).json()).content).toEqual(content);

    const { owned, shared } = await lists(COLLABORATOR);
    expect(owned).toEqual([]);
    expect(shared[0]).toMatchObject({ id, owner: { name: "Olivia Owner", email: "olivia@example.com" } });
  });

  it("the collaborator cannot share, nor see who else has access", async () => {
    await share(OWNER, CAM);
    const response = await share(COLLABORATOR, "nora@example.com");
    expect(response.status).toBe(403);
    expect((await response.json()).error).toBe("Only the owner can share this document.");
    expect((await open(OUTSIDER)).status).toBe(403);
    expect((await (await open(COLLABORATOR)).json()).sharedWith).toBeUndefined();
  });

  it("a stale save by either person gets 409", async () => {
    await share(OWNER, CAM);
    expect((await save(COLLABORATOR, 1)).status).toBe(200);
    expect((await save(OWNER, 1)).status).toBe(409);
    expect((await save(OWNER, 2)).status).toBe(200);
    expect((await save(COLLABORATOR, 2)).status).toBe(409);
  });
});

describe("sharing input", () => {
  it("accepts an email in any case and with spaces around it", async () => {
    expect((await share(OWNER, "  Cam@Example.com ")).status).toBe(201);
  });

  it("explains unknown emails, invalid emails and self-sharing", async () => {
    const unknown = await share(OWNER, "ghost@example.com");
    expect(unknown.status).toBe(404);
    expect((await unknown.json()).error).toContain("ghost@example.com");
    for (const email of ["olivia@example.com", "not an email", "", 5]) expect((await share(OWNER, email)).status).toBe(400);
    expect((await (await open(OWNER)).json()).sharedWith).toEqual([]);
  });

  it("reports a duplicate without adding it twice", async () => {
    await share(OWNER, CAM);
    const again = await share(OWNER, CAM);
    expect(again.status).toBe(200);
    expect((await again.json()).alreadyShared).toBe(true);
    expect((await (await open(OWNER)).json()).sharedWith).toEqual([{ name: "Cam Collaborator", email: CAM }]);
  });
});
