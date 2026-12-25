import "server-only";
import { query } from "./db";
import { HttpError } from "./http";
import type { User } from "./session";
import type { Person } from "./types";

// Callers check access first (see lib/access.ts). Nothing here does.

export const listShares = (documentId: string) =>
  query<Person>(
    `select u.name, u.email
       from document_shares s join users u on u.id = s.user_id
      where s.document_id = $1
      order by s.created_at, u.name`,
    [documentId],
  );

/** Gives the user with this email access. Sharing twice is harmless and reported as such. */
export async function shareDocument(
  documentId: string,
  owner: User,
  email: string,
): Promise<{ person: Person; alreadyShared: boolean }> {
  if (email === owner.email) throw new HttpError(400, "You already own this document.");
  const [user] = await query<User>("select id, name, email from users where email = $1", [email]);
  if (!user) throw new HttpError(404, `No user has the email ${email}.`);
  const added = await query(
    `insert into document_shares (document_id, user_id) values ($1, $2)
     on conflict do nothing
     returning user_id`,
    [documentId, user.id],
  );
  return { person: { name: user.name, email: user.email }, alreadyShared: added.length === 0 };
}
