# Architecture

```
Browser: Tiptap editor, document lists, share dialog
   |  JSON over HTTPS, signed session cookie
Next.js API routes: authenticate > authorize > validate > act
   |  SQL, server only
Postgres: users, documents, document_shares
```

## Priorities

1. **Never lose or overwrite someone's text**, and never claim it is saved when it is not.
2. **Never show a document to someone without access.**
3. **Keep it small.** Real-time editing, comments and version history are out of scope.

## Where things are

| File | Job |
|---|---|
| `lib/access.ts` | The only place that decides who may open or share a document |
| `lib/autosave.ts` | When to save, and what the status may say. No React, so its timing is unit tested |
| `lib/extensions.ts` | What a document can contain. Shared by the editor, import and server validation |
| `lib/content.ts` | Checks that saved content is a valid document |
| `lib/import.ts` | File to sanitized HTML to Tiptap JSON |
| `lib/db.ts` | One `query()` function over Supabase or the embedded Postgres |
| `db/schema.sql` | Tables, indexes, row level security, demo users |

## Decisions

### Saving

Each save carries the document `version` it started from. The check and the write are one statement, `update ... where id = $1 and version = $2`, so two simultaneous saves cannot both succeed. The loser gets a 409. The app does not retry it: it stops editing, keeps the text on screen to copy, and offers to reload.

The browser keeps two counters of its own: edits made, and edits the server confirmed. "Saved" appears only when they match, so a slow response cannot mark newer typing as saved. Saves wait for a one-second pause, or ten seconds of non-stop typing, and only one is in flight at a time. Network and server errors retry with growing delays.

**Tradeoff:** two people editing at once is detected, not merged. Merging needs CRDTs or operational transforms, a different and much larger project.

### Access

Every document route and the document page call `authorize()` before doing anything else. A refused user gets 403 and a missing document gets 404, as the brief asks. This does tell a signed-in user that a document id exists. Answering 404 for both would hide that. Ids are random UUIDs, so they cannot be guessed.

Row level security is on for every table with no policies, so Supabase's public key can read nothing.

### Database access

The server runs plain SQL over a Postgres connection instead of using the Supabase client. The same statements then run against the embedded Postgres, so tests exercise real SQL and a fresh clone works without an account. The cost is a second driver to keep in step.

### Import

Mammoth and marked do not sanitize what they produce. Their HTML goes through an allowlist, then becomes Tiptap JSON using the editor's own schema. Anything the editor does not know cannot get through, and documents are never stored or rendered as raw HTML.

### Editor speed

The title, save status and toolbar each hold their own state, and the text lives in Tiptap. Typing does not re-render the editor shell.

## Known limits

- **Sign-in is a mock.** Anyone who can reach the site can be any demo user.
- **A lost response can look like a conflict.** If a save succeeds but its response never arrives, the retry gets a 409. Nothing is overwritten, but the user has to reload.
- **Edits over about 60 KB may be lost if the tab is closed at once.** Browsers only guarantee small requests after a page closes. The app warns before leaving while anything is unsaved.
- **Import runs inside the request.** A crafted `.docx` within 2 MB could still use a lot of memory. With untrusted users, it should run in a separate worker with a time limit.
- **The Supabase connection is encrypted, but its certificate is not verified.** Doing so means shipping Supabase's CA certificate.
- **There is no rate limiting.**
