# Build Spec: Lightweight Collaborative Document Editor

For Claude Code. Source: Ajaia AI-Native Full Stack Developer assignment. Total budget from the start of coding: about 3 hours.

## 1. Instructions for Claude Code
1. Read this whole file first, then reply with a short plan before writing code.
2. Build in the milestone order in section 8. After each milestone, run the app and the tests, check off its acceptance criteria, and commit.
3. Do not add anything listed under "Out of scope".
4. Check current official docs for library APIs before relying on memory.
5. Write original code. Do not search for or copy other people's submissions of this assignment.
6. Never commit secrets. Use `.env.local` and provide `.env.example`.
7. When a criterion cannot be met in time, record it in SUBMISSION.md as incomplete.

## 2. Scope
**In scope:** create, rename, edit, save and reopen documents; rich text (bold, italic, underline, headings, bulleted and numbered lists); import of `.txt`, `.md`, `.docx`; sharing with another user; persistence; deployment; one or more meaningful tests.

**Out of scope:** real-time co-editing, CRDT/OT, comments, version history, export, sign-up, password reset, roles beyond owner and editor.

## 3. Stack
| Layer | Choice |
|---|---|
| App | Next.js (App Router) + TypeScript, Node runtime for API routes |
| Editor | Tiptap (`@tiptap/react`, `@tiptap/starter-kit`) |
| Database | Supabase Postgres, accessed only from the server |
| Auth | Mocked: pick a seeded user, stored in a signed httpOnly cookie |
| Validation | Zod |
| Import | `mammoth` (docx), `marked` (md), `sanitize-html` |
| Tests | Vitest |
| Deploy | Vercel |

The server secret key must never reach the browser. Enable row level security on every table with no public policies, so the public key cannot read data.

## 4. Architecture
```
Browser (Tiptap editor, document lists, share dialog)
        |  JSON over HTTPS, session cookie
Next.js API routes: authenticate > validate > authorize > act
        |  server-only client
Supabase Postgres: users, documents, document_shares
```
Keep authorization in one module (for example `lib/access.ts`) that every document route calls.

### Data model
```
users(id uuid pk, email text unique, name text)
documents(id uuid pk, owner_id uuid fk users, title text not null,
          content jsonb not null, version int not null default 1,
          created_at timestamptz, updated_at timestamptz)
document_shares(document_id uuid fk documents on delete cascade,
                user_id uuid fk users, created_at timestamptz,
                primary key (document_id, user_id))
index documents(owner_id); index document_shares(user_id)
```
Seed three users: owner, collaborator, and one with no access.

### API
| Route | Behaviour |
|---|---|
| `POST /api/session` | Sign in as a seeded user |
| `GET /api/documents` | Owned and shared lists, without `content` |
| `POST /api/documents` | Create an empty document |
| `GET /api/documents/:id` | Owner or shared user |
| `PATCH /api/documents/:id` | Title and/or content, plus `version`. Returns 409 if stale |
| `POST /api/documents/:id/shares` | Owner only, by email |
| `POST /api/import` | Multipart upload, creates a new document |

Errors: 401 not signed in; 403 signed in but no access; 404 missing; 400 invalid input; 413 file too large; 415 unsupported type.

## 5. Optimization techniques
### Editor rendering
Set `shouldRerenderOnTransaction: false` and `immediatelyRender: false` in `useEditor`. Read toolbar state with `useEditorState`, using a selector that returns only booleans, numbers and short strings.

### Autosave
- Debounce about 1 s after typing stops, with a maximum wait of 10 s during continuous typing.
- Allow one save in flight. Track `editVersion` (local edits) and `ackedVersion` (edits the server confirmed). Show "Saved" only when they are equal. These counters are separate from the database `version`.
- When a save returns, set `ackedVersion` to the edit number that was sent, not the latest one, and save again if they differ.
- Update with one statement: `... where id = ? and version = ?`, incrementing version. No row updated means 409. Do not retry a 409; ask the user to reload and keep their text on screen.
- Retry network and 5xx errors with backoff. Flush on `visibilitychange` to hidden with `fetch` `keepalive` (body limit 64 KiB). Warn on leave only while unsaved.

### Data and import
- Never load `content` in list queries.
- Store Tiptap JSON, not HTML.
- Load import libraries only in the server route. Limit uploads to 2 MB and check the extension on the server.
- Sanitize all converted HTML, then turn it into Tiptap JSON using the same extensions as the editor.
- mammoth drops underline by default: pass `styleMap: ["u => u"]`.

## 6. Acceptance criteria
### Documents and editing
- [x] AC-1 A signed-in user creates a document and lands in its editor.
- [x] AC-2 Renaming persists after refresh; an empty title is rejected or becomes "Untitled".
- [x] AC-3 Bold, italic, underline, H1, H2, bulleted and numbered lists work from the toolbar, which shows the active state.
- [x] AC-4 After refresh and after reopening from the list, text and formatting are unchanged.
- [x] AC-5 The status shows Unsaved, Saving, Saved or Error, and never Saved while edits are unconfirmed.
- [x] AC-6 A stale save from a second tab gets 409 and does not overwrite newer content.

### File import
- [x] AC-7 `.txt`, `.md` and `.docx` each create a new editable document titled from the file name.
- [x] AC-8 Headings, lists, bold, italic and underline from a `.docx` survive import.
- [x] AC-9 Unsupported, oversized or corrupt files show a clear message and create nothing.
- [x] AC-10 The UI and README state the supported types and size limit.
- [x] AC-11 Scripts and `javascript:` links in an imported file never execute.

### Sharing and access
- [x] AC-12 The owner shares by email; unknown email, self-share and duplicates are handled clearly.
- [x] AC-13 "Owned by me" and "Shared with me" are visibly separate, and shared items show the owner.
- [x] AC-14 A shared user can open and edit, but cannot share.
- [x] AC-15 A user without access gets 403 from every document route, including direct URL and API calls.

### Quality and delivery
- [x] AC-16 Automated tests cover: no access gets 403, access works after sharing, non-owner cannot share, stale version gets 409.
- [x] AC-17 Loading, empty and error states exist for the list and editor.
- [x] AC-18 A fresh clone runs by following the README only.
- [x] AC-19 The live URL passes AC-1, AC-4, AC-7, AC-13 and AC-15.
- [x] AC-20 Typing does not re-render the whole editor shell (checked in React Profiler).

## 7. Deliverables
- [x] Source code
- [x] README.md: setup, run, test, seeded accounts, supported file types
- [x] ARCHITECTURE.md: priorities and tradeoffs
- [x] AI_WORKFLOW.md: tools used, where they sped up work, output changed or rejected, how it was verified
- [x] SUBMISSION.md: what is included, working, incomplete, and next 2-4 hours
- [x] Live URL, walkthrough video (3-5 min) URL in a text file, screenshots if setup needs extra steps
- [x] One Google Drive folder with everything, link checked for reviewer access

The candidate writes AI_WORKFLOW.md from what actually happened and records the video.

## 8. Milestones
| Minutes | Work (criteria) |
|---|---|
| 0-20 | Scaffold, schema, seed, session, early deploy |
| 20-60 | Documents, editor, autosave (AC-1 to AC-6) |
| 60-100 | Sharing and access tests (AC-12 to AC-16) |
| 100-125 | Import (AC-7 to AC-11) |
| 125-150 | Deploy checks and polish (AC-17 to AC-20) |
| 150-180 | Docs, video, submit |

If behind: cut `.docx` first and keep `.txt`/`.md` (state this in the UI and README), then the keepalive flush and backoff. Never cut access checks, persistence, deployment or the README.

## 9. Resources
- [Autosave and save status](https://santoshyadav979439.medium.com/autosave-in-a-frontend-system-design-interview-the-save-status-is-the-hard-part-3459886f2b07) (member-only): stale saves, version checks
- [Tiptap re-rendering fix](https://medium.com/@faisalmujtaba/our-tiptap-editor-re-rendered-everything-on-every-keystroke-heres-how-we-stopped-it-e3d241722ffa): editor performance
- [mammoth.js](https://github.com/mwilliamson/mammoth.js): docx conversion and its security notes
- [Tiptap](https://github.com/ueberdosis/tiptap): editor library
- [Google Docs system design](https://medium.com/@rahul.dinkar/how-would-you-build-google-docs-the-frontend-system-design-round-that-trips-up-seniors-bec854ba15d3) (member-only): why real-time editing is a separate problem
- [docs.plus](https://github.com/docs-plus/docs.plus): larger Tiptap editor, for reference only
- [Supabase RLS examples](https://medium.com/@jigsz6391/supabase-row-level-security-explained-with-real-examples-6d06ce8d221c): row level security
