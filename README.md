# Ajaia Docs

**Live demo:** https://ajaia-docs-one-kappa.vercel.app

A small document editor. Create or import a document, format it, share it by email, and it saves as you type.

Built with Next.js, TypeScript, Tiptap and Postgres (Supabase when deployed).

## Run it

You need Node.js 22.12 or newer. You do not need a database or any account.

```bash
npm install
npm run dev
```

Open http://localhost:3000 and pick a user. The first page load takes longer while the app compiles.

Without a `DATABASE_URL`, the app uses an embedded Postgres ([PGlite](https://pglite.dev)) stored in `.data/`. It creates its tables and users on first use. Stop the app and delete `.data/` to start again from empty.

To run the production build locally, copy `.env.example` to `.env.local`, set `SESSION_SECRET` (the file shows how to generate one), then:

```bash
npm run build
npm start
```

## Demo users

There are no passwords. Pick a user on the sign-in page, and use **Switch user** to change.

| User | Email | Use it to see |
|---|---|---|
| Olivia Owner | `olivia@example.com` | Creating and sharing documents |
| Cam Collaborator | `cam@example.com` | Opening and editing a document Olivia shared |
| Nora Noaccess | `nora@example.com` | Being refused: open a document's address as Nora |

To see both sides at once, use a second browser or a private window.

## Importing files

**Import file** on the documents page accepts `.txt`, `.md` and `.docx`, up to **2 MB**. Each import creates a new document named after the file.

- Headings, bulleted and numbered lists, bold, italic, underline and web links are kept.
- Images are left out. Tables become plain text.
- Text files must be UTF-8, or UTF-16 as saved by Windows Notepad.
- Unsupported, oversized, empty or damaged files are refused with a message, and nothing is created.

## Test it

```bash
npm test
npm run typecheck
```

The tests call the real API routes against a real in-memory Postgres, so they need no setup. They cover access (401 and 403 on every document route), sharing, stale saves (409), import, hostile files, sessions and autosave timing.

## Deploy it (Supabase and Vercel)

1. Create a Supabase project. Under **Connect**, copy the **Transaction pooler** connection string (port 6543) and put your database password in it. URL-encode any special characters in the password.
2. Copy `.env.example` to `.env.local`, set `DATABASE_URL`, and run `npm run db:setup`. This creates the tables and demo users, and is safe to run again.
3. Import the repository in Vercel, or run `npx vercel`. Set two environment variables: `DATABASE_URL` and `SESSION_SECRET` (at least 32 characters).
4. Deploy. `vercel.json` runs the app in Dublin. Change `regions` if your database is somewhere else.

Both variables are for the server only. Never give them a `NEXT_PUBLIC_` prefix.

## More

- [ARCHITECTURE.md](ARCHITECTURE.md): how it works, and the tradeoffs
- [SUBMISSION.md](SUBMISSION.md): what is done, and what is not
