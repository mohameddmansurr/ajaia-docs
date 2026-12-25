# Submission

## Included

| Item | Where |
|---|---|
| Source code | This repository |
| Setup, run, test, demo users, file types | [README.md](README.md) |
| Priorities and tradeoffs | [ARCHITECTURE.md](ARCHITECTURE.md) |
| How AI was used | [AI_WORKFLOW.md](AI_WORKFLOW.md) |
| Live URL | https://ajaia-docs-one-kappa.vercel.app |
| Walkthrough video | In the [Google Drive folder](https://drive.google.com/drive/folders/1Gy97j2gxtVSNzw_ppXpJgbCmuSRMK2LA?usp=sharing) |

## Working

- **Documents:** create, rename, edit, reopen. Bold, italic, underline, two heading levels, bulleted and numbered lists.
- **Autosave:** shows Unsaved, Saving, Saved or Error. Retries after an outage. An out-of-date tab is refused and keeps its text on screen.
- **Import:** `.txt`, `.md` and `.docx` up to 2 MB, with formatting kept and unsafe content removed.
- **Sharing:** by email, with separate "Owned by me" and "Shared with me" lists. Only the owner can share.
- **Access:** anyone else gets 403 from the page and from every API route.

### How it was checked

- 49 automated tests run the API routes against a real in-memory Postgres, plus the autosave timing rules.
- A scripted Microsoft Edge session went through every item above on a production build, using the deployed app's database driver against PostgreSQL 19 on the same machine.
- The live site (Vercel and Supabase) passed the browser checks for creating, editing, reopening, importing, sharing and refusing access.
- A fresh clone was installed, tested and run by following the README only.
- Typing 51 characters re-rendered the save status only, not the editor shell, title or toolbar. This was counted with React's DevTools hook, the same source the Profiler uses.

## Incomplete

- None of the acceptance criteria in [BUILD_SPEC.md](BUILD_SPEC.md) are open. Known limits are listed in [ARCHITECTURE.md](ARCHITECTURE.md).

## Next 2-4 hours

1. Let the owner see and remove people from a document.
2. Delete documents.
3. Recognise your own save after a lost response, instead of reporting a conflict.
4. Run `.docx` conversion in a separate worker with time and memory limits.
5. Add the browser checks to the repository and run them on each push.
