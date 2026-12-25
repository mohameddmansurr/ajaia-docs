// Shared by the browser and the server.
export const UNTITLED = "Untitled";
export const MAX_TITLE_LENGTH = 200;

/** Largest stored document, as JSON. Vercel functions refuse bodies above 4.5 MB. */
export const MAX_CONTENT_BYTES = 4 * 1024 * 1024;
export const CONTENT_TOO_LARGE = "This document is too large to save (limit: 4 MB).";

export const IMPORT_EXTENSIONS = [".txt", ".md", ".docx"] as const;
export const MAX_IMPORT_BYTES = 2 * 1024 * 1024;
export const IMPORT_HINT = "You can import .txt, .md and .docx files up to 2 MB.";
export const FILE_TOO_LARGE = `This file is too large. ${IMPORT_HINT}`;

/** Checked in the browser for a quick answer, and again on the server, which has the final say. */
export function importProblem(file: { name: string; size: number }): { status: number; message: string } | null {
  if (!IMPORT_EXTENSIONS.some((extension) => file.name.toLowerCase().endsWith(extension)))
    return { status: 415, message: `This file type is not supported. ${IMPORT_HINT}` };
  if (file.size > MAX_IMPORT_BYTES) return { status: 413, message: FILE_TOO_LARGE };
  if (file.size === 0) return { status: 400, message: "This file is empty." };
  return null;
}
