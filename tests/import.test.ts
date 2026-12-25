import { readFileSync } from "node:fs";
import type { JSONContent } from "@tiptap/core";
import { describe, expect, it } from "vitest";
import * as collection from "@/app/api/documents/route";
import * as item from "@/app/api/documents/[id]/route";
import { POST } from "@/app/api/import/route";
import { OUTSIDER, OWNER, request, useDatabase } from "./helpers";

useDatabase();

const fixture = (name: string) => readFileSync(new URL(`./fixtures/${name}`, import.meta.url));

function upload(name: string, body: string | Uint8Array<ArrayBuffer>, as: string | undefined = OWNER) {
  const form = new FormData();
  form.set("file", new File([body], name));
  return POST(request("/api/import", { as, method: "POST", form }));
}

async function imported(name: string, body: string | Uint8Array<ArrayBuffer>) {
  const response = await upload(name, body);
  expect(response.status).toBe(201);
  const { id } = await response.json();
  const doc = await (await item.GET(request("/", { as: OWNER }), { params: Promise.resolve({ id }) })).json();
  return { title: doc.title as string, version: doc.version as number, blocks: doc.content.content as JSONContent[] };
}

const plain = (node: JSONContent): string => node.text ?? (node.content ?? []).map(plain).join("");
/** One line per block: its type, heading level and text. */
const outline = (blocks: JSONContent[]) =>
  blocks.map((b) => `${b.type}${b.attrs?.level ?? ""}: ${b.type?.endsWith("List") ? b.content!.map(plain).join(" | ") : plain(b)}`);
/** Text of every run that carries the mark. */
const marked = (nodes: JSONContent[], mark: string): string[] =>
  nodes.flatMap((n) => (n.marks?.some((m) => m.type === mark) ? [n.text!] : marked(n.content ?? [], mark)));

describe("import", () => {
  it("keeps every line of a .txt file as plain text", async () => {
    const doc = await imported("meeting notes.txt", "First\r\n\r\n<b>not bold</b> # not a heading\n");
    expect(doc.title).toBe("meeting notes");
    expect(outline(doc.blocks)).toEqual(["paragraph: First", "paragraph: ", "paragraph: <b>not bold</b> # not a heading"]);
    expect(marked(doc.blocks, "bold")).toEqual([]);
  });

  it("reads UTF-16 text as Windows Notepad saves it", async () => {
    const doc = await imported("n.txt", new Uint8Array(Buffer.from("\ufeffcafé", "utf16le")));
    expect(outline(doc.blocks)).toEqual(["paragraph: café"]);
  });

  it("converts Markdown structure and formatting", async () => {
    const doc = await imported("README.v2.MD", "# One\n\n## Two\n\n**bold** *italic* <u>under</u>\n\n- a\n- b\n\n3. c\n4. d\n");
    expect(doc.title).toBe("README.v2");
    expect(outline(doc.blocks)).toEqual([
      "heading1: One", "heading2: Two", "paragraph: bold italic under", "bulletList: a | b", "orderedList: c | d",
    ]);
    expect(doc.blocks[4].attrs?.start).toBe(3);
    for (const [mark, text] of [["bold", "bold"], ["italic", "italic"], ["underline", "under"]])
      expect(marked(doc.blocks, mark)).toEqual([text]);
  });

  it("keeps headings, lists, bold, italic and underline from a .docx file", async () => {
    const doc = await imported("Project brief.docx", new Uint8Array(fixture("formatted.docx")));
    expect(doc.title).toBe("Project brief");
    expect(outline(doc.blocks)).toEqual([
      "heading1: Project brief", "heading2: Goals", "paragraph: bold italic underlined",
      "bulletList: first bullet | second bullet", "orderedList: step one | step two",
    ]);
    for (const [mark, text] of [["bold", "bold"], ["italic", "italic"], ["underline", "underlined"]])
      expect(marked(doc.blocks, mark)).toEqual([text]);
  });

  it("removes scripts, handlers and unsafe links from Markdown", async () => {
    const { blocks } = await imported(
      "hostile.md",
      [
        "<script>alert(1)</script>", "<img src=x onerror=alert(1)>", "<iframe src='https://evil.test'></iframe>",
        "[a](javascript:alert(1)) [b](JaVaScRiPt:alert(1)) <a href='&#106;avascript:alert(1)' onclick='alert(1)'>c</a>",
        "[d](data:text/html,x) [e](vbscript:x) [safe](https://example.com)",
      ].join("\n\n"),
    );
    expect(JSON.stringify(blocks)).not.toMatch(/script|onerror|onclick|iframe|data:|alert/i);
    expect(marked(blocks, "link")).toContain("safe");
  });

  it("removes unsafe links from a .docx file and keeps typed-in HTML as text", async () => {
    const { blocks } = await imported("hostile.docx", new Uint8Array(fixture("hostile.docx")));
    expect(JSON.stringify(blocks)).not.toContain("javascript:");
    expect(plain(blocks[0])).toBe("click me");
    expect(plain(blocks[1])).toContain("<script>");
  });
});

describe("import refusals", () => {
  const count = async (as: string) =>
    (await (await collection.GET(request("/", { as }))).json()).owned.length as number;

  it.each([
    ["an unsupported type", "photo.png", "x", 415, /\.txt, \.md and \.docx/],
    ["no extension", "notes", "x", 415, /not supported/],
    ["an oversized file", "big.txt", "x".repeat(2 * 1024 * 1024 + 1), 413, /2 MB/],
    ["a corrupt .docx", "broken.docx", "this is not a zip file", 400, /could not be read/],
    ["a truncated .docx", "cut.docx", new Uint8Array(fixture("formatted.docx").subarray(0, 900)), 400, /could not be read/],
    ["a binary file named .txt", "binary.txt", new Uint8Array([0x89, 0x50, 0xff, 0x00, 0x1a]), 400, /readable text/],
    ["an empty file", "empty.md", "", 400, /empty/],
    ["a small file that grows too large", "lines.txt", "a\n".repeat(400_000), 413, /too large/],
  ])("explains %s and creates nothing", async (_, name, body, status, message) => {
    const before = await count(OUTSIDER);
    const response = await upload(name, body as string, OUTSIDER);
    expect(response.status).toBe(status);
    expect((await response.json()).error).toMatch(message);
    expect(await count(OUTSIDER)).toBe(before);
  });

  it("needs a signed-in user and a file", async () => {
    const form = new FormData();
    form.set("file", new File(["x"], "a.txt"));
    expect((await POST(request("/", { method: "POST", form }))).status).toBe(401);
    expect((await POST(request("/", { as: OWNER, method: "POST", form: new FormData() }))).status).toBe(400);
    expect((await POST(request("/", { as: OWNER, method: "POST", json: {} }))).status).toBe(400);
  });
});
