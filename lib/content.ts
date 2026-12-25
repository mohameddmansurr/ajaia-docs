import "server-only";
import { getSchema, type JSONContent } from "@tiptap/core";
import { Node } from "@tiptap/pm/model";
import { extensions } from "./extensions";
import { HttpError } from "./http";
import { CONTENT_TOO_LARGE, MAX_CONTENT_BYTES, MAX_TITLE_LENGTH, UNTITLED } from "./limits";

const schema = getSchema(extensions);

export const EMPTY_DOCUMENT: JSONContent = { type: "doc", content: [{ type: "paragraph" }] };

/** Postgres text and jsonb cannot hold NUL characters or unpaired surrogates. */
export const storable = (text: string) => text.replaceAll("\0", "").toWellFormed();

export const cleanTitle = (title: string) => storable(title).trim().slice(0, MAX_TITLE_LENGTH) || UNTITLED;

/** Checks that `value` is a document our editor can open and returns it as JSON text for the database. */
export function serializeContent(value: unknown): string {
  // Refuse huge input before the much slower validation below.
  if ((JSON.stringify(value)?.length ?? 0) > MAX_CONTENT_BYTES) throw new HttpError(413, CONTENT_TOO_LARGE);
  let doc: Node;
  try {
    doc = Node.fromJSON(schema, value as JSONContent);
    doc.check();
  } catch {
    throw new HttpError(400, "The document content is not valid.");
  }
  if (doc.type !== schema.topNodeType) throw new HttpError(400, "The document content is not valid.");
  const json = JSON.stringify(doc.toJSON(), (_, v) => (typeof v === "string" ? storable(v) : v));
  if (Buffer.byteLength(json) > MAX_CONTENT_BYTES) throw new HttpError(413, CONTENT_TOO_LARGE);
  return json;
}
