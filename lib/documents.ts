import "server-only";
import type { JSONContent } from "@tiptap/core";
import { query } from "./db";
import type { DocumentLists, DocumentSummary, FullDocument } from "./types";

// Callers check access first (see lib/access.ts). Nothing here does.

type SummaryRow = { id: string; title: string; updatedAt: Date; ownerName: string; ownerEmail: string };

const SUMMARY_COLUMNS = `d.id, d.title, d.updated_at as "updatedAt", u.name as "ownerName", u.email as "ownerEmail"`;

const toSummary = (row: SummaryRow): DocumentSummary => ({
  id: row.id,
  title: row.title,
  updatedAt: row.updatedAt.toISOString(),
  owner: { name: row.ownerName, email: row.ownerEmail },
});

/** Never selects `content`: lists stay small however long the documents are. */
export async function listDocuments(userId: string): Promise<DocumentLists> {
  const rows = await query<SummaryRow & { owned: boolean }>(
    `select ${SUMMARY_COLUMNS}, d.owner_id = $1 as owned
       from documents d join users u on u.id = d.owner_id
      where d.owner_id = $1
         or d.id in (select document_id from document_shares where user_id = $1)
      order by d.updated_at desc`,
    [userId],
  );
  return {
    owned: rows.filter((r) => r.owned).map(toSummary),
    shared: rows.filter((r) => !r.owned).map(toSummary),
  };
}

export async function createDocument(ownerId: string, title: string, contentJson: string): Promise<{ id: string }> {
  const [row] = await query<{ id: string }>(
    "insert into documents (owner_id, title, content) values ($1, $2, $3::text::jsonb) returning id",
    [ownerId, title, contentJson],
  );
  return row;
}

export async function getDocument(id: string): Promise<Omit<FullDocument, "role" | "sharedWith">> {
  const [row] = await query<SummaryRow & { content: JSONContent; version: number }>(
    `select ${SUMMARY_COLUMNS}, d.content, d.version
       from documents d join users u on u.id = d.owner_id
      where d.id = $1`,
    [id],
  );
  return { ...toSummary(row), content: row.content, version: row.version };
}

/**
 * Saves only if the caller has seen the latest version. The check and the write are one
 * statement, so two simultaneous saves cannot both succeed. Returns null when stale.
 */
export async function updateDocument(
  id: string,
  version: number,
  changes: { title?: string; contentJson?: string },
): Promise<{ version: number } | null> {
  const [row] = await query<{ version: number }>(
    `update documents
        set title = coalesce($3::text, title),
            content = coalesce($4::text::jsonb, content),
            version = version + 1,
            updated_at = now()
      where id = $1 and version = $2
      returning version`,
    [id, version, changes.title ?? null, changes.contentJson ?? null],
  );
  return row ?? null;
}
