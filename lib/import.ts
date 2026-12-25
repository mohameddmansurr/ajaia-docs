import "server-only";
import type { JSONContent } from "@tiptap/core";
import { generateJSON } from "@tiptap/html/server";
import mammoth from "mammoth";
import { marked } from "marked";
import sanitizeHtml from "sanitize-html";
import { cleanTitle, serializeContent } from "./content";
import { extensions } from "./extensions";
import { HttpError } from "./http";
import { importProblem } from "./limits";

/** Turns an uploaded file into a title and document content, or explains why it cannot. */
export async function importFile(file: File): Promise<{ title: string; contentJson: string }> {
  const problem = importProblem(file);
  if (problem) throw new HttpError(problem.status, problem.message);

  const dot = file.name.lastIndexOf(".");
  const bytes = Buffer.from(await file.arrayBuffer());
  return {
    title: cleanTitle(file.name.slice(0, dot)),
    contentJson: serializeContent(await convert(file.name.slice(dot).toLowerCase(), bytes)),
  };
}

async function convert(extension: string, bytes: Buffer): Promise<JSONContent> {
  switch (extension) {
    case ".docx":
      return fromHtml(await docxToHtml(bytes));
    case ".md":
      return fromHtml(marked.parse(decodeText(bytes), { async: false }));
    default:
      return fromPlainText(decodeText(bytes));
  }
}

async function docxToHtml(buffer: Buffer): Promise<string> {
  try {
    const { value } = await mammoth.convertToHtml(
      { buffer },
      {
        // mammoth drops underline, and treats Word's Title and Subtitle as plain text, unless told otherwise
        styleMap: ["u => u", "p[style-name='Title'] => h1:fresh", "p[style-name='Subtitle'] => h2:fresh"],
        convertImage: mammoth.images.imgElement(async () => ({ src: "" })), // not supported: skip decoding them
      },
    );
    return value;
  } catch {
    throw new HttpError(400, "This .docx file could not be read. It may be damaged or not a real Word document.");
  }
}

/** UTF-8, or UTF-16 with a byte order mark as Windows Notepad can write. Anything else is refused, not garbled. */
function decodeText(bytes: Buffer): string {
  const encoding =
    bytes[0] === 0xff && bytes[1] === 0xfe ? "utf-16le" : bytes[0] === 0xfe && bytes[1] === 0xff ? "utf-16be" : "utf-8";
  try {
    const text = new TextDecoder(encoding, { fatal: true }).decode(bytes);
    if (!text.includes("\0")) return text;
  } catch {
    // fall through to the message below
  }
  throw new HttpError(400, "This file does not contain readable text. Save it as UTF-8 and try again.");
}

function fromPlainText(text: string): JSONContent {
  const lines = text.replace(/\s+$/, "").split(/\r\n|\r|\n/);
  return {
    type: "doc",
    content: lines.map((line) => ({ type: "paragraph", content: line ? [{ type: "text", text: line }] : undefined })),
  };
}

/** The converters do no sanitising of their own, so nothing they return is used before this step. */
function fromHtml(html: string): JSONContent {
  const safe = sanitizeHtml(html, {
    allowedTags: [
      "p", "br", "hr", "h1", "h2", "h3", "h4", "h5", "h6", "ul", "ol", "li", "blockquote", "pre", "code",
      "strong", "b", "em", "i", "u", "s", "del", "a",
    ],
    allowedAttributes: { a: ["href"], ol: ["start"] },
    allowedSchemes: ["http", "https", "mailto"],
    allowProtocolRelative: false,
  });
  return generateJSON(safe, extensions);
}
