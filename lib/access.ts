import "server-only";
import { z } from "zod";
import { query } from "./db";
import { HttpError } from "./http";
import type { Role } from "./types";

/** `open` covers reading and editing. `share` is for the owner only. */
export type Action = "open" | "share";

/**
 * The only place that decides who may do what with a document.
 * Every document route and page calls it before touching the document.
 */
export async function authorize(documentId: string, userId: string, action: Action): Promise<Role> {
  const missing = new HttpError(404, "This document does not exist.");
  if (!z.uuid().safeParse(documentId).success) throw missing;

  const [row] = await query<{ owner: boolean; shared: boolean }>(
    `select d.owner_id = $2 as owner,
            exists (select 1 from document_shares s where s.document_id = d.id and s.user_id = $2) as shared
       from documents d
      where d.id = $1`,
    [documentId, userId],
  );
  if (!row) throw missing;
  if (row.owner) return "owner";
  if (!row.shared) throw new HttpError(403, "You do not have access to this document.");
  if (action === "share") throw new HttpError(403, "Only the owner can share this document.");
  return "editor";
}
