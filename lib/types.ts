import type { JSONContent } from "@tiptap/core";

export type Role = "owner" | "editor";
export type Person = { name: string; email: string };

export type DocumentSummary = { id: string; title: string; updatedAt: string; owner: Person };
export type DocumentLists = { owned: DocumentSummary[]; shared: DocumentSummary[] };

export type FullDocument = DocumentSummary & {
  content: JSONContent;
  version: number;
  role: Role;
  /** People the document is shared with. Only the owner receives this. */
  sharedWith?: Person[];
};
