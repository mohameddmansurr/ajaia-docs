# Submission

## Included

| Item | Where |
|---|---|
| Source code | This repository |
| Setup, run, test, demo users, file types | [README.md](README.md) |
| Priorities and tradeoffs | [ARCHITECTURE.md](ARCHITECTURE.md) |
| How AI was used | AI_WORKFLOW.md (**to be added**) |
| Live URL | **to be added** |
| Walkthrough video link | **to be added** |

## Working

- **Documents:** create, rename, edit, reopen. Bold, italic, underline, two heading levels, bulleted and numbered lists.
- **Autosave:** shows Unsaved, Saving, Saved or Error. Retries after an outage. An out-of-date tab is refused and keeps its text on screen.
- **Import:** `.txt`, `.md` and `.docx` up to 2 MB, with formatting kept and unsafe content removed.
- **Sharing:** by email, with separate "Owned by me" and "Shared with me" lists. Only the owner can share.
- **Access:** anyone else gets 403 from the page and from every API route.

### How it was checked

- Automated tests run the API routes against a real in-memory Postgres.
- A scripted Microsoft Edge session went through every item above on a production build.
- That build used the same Postgres driver as the deployed app, connected over TCP to a local Postgres-compatible server (PGlite). It has not yet run against Supabase itself.
- Typing 51 characters re-rendered the save status only, not the editor shell, title or toolbar. This was counted with React's DevTools hook, the same source the Profiler uses.

## Incomplete

- **Deployment.** The app has not been deployed, so nothing has been checked on a live URL. The steps are in the README.

## Next 2-4 hours

1. Let the owner see and remove people from a document.
2. Delete documents.
3. Recognise your own save after a lost response, instead of reporting a conflict.
4. Run `.docx` conversion in a separate worker with time and memory limits.
5. Add the browser checks to the repository and run them on each push.
