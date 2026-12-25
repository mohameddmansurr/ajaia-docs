import { createDocument } from "@/lib/documents";
import { HttpError, rejectLargeBody, route } from "@/lib/http";
import { importFile } from "@/lib/import";
import { FILE_TOO_LARGE, MAX_IMPORT_BYTES } from "@/lib/limits";
import { requireUser } from "@/lib/session";

const FORM_OVERHEAD = 64 * 1024; // boundaries and part headers around the file

export const POST = route(async (request: Request) => {
  const user = await requireUser(request);
  rejectLargeBody(request, MAX_IMPORT_BYTES + FORM_OVERHEAD, FILE_TOO_LARGE);
  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) throw new HttpError(400, "Choose a file to import.");
  const { title, contentJson } = await importFile(file);
  return Response.json(await createDocument(user.id, title, contentJson), { status: 201 });
});
