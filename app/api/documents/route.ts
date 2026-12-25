import { EMPTY_DOCUMENT, serializeContent } from "@/lib/content";
import { createDocument, listDocuments } from "@/lib/documents";
import { route } from "@/lib/http";
import { UNTITLED } from "@/lib/limits";
import { requireUser } from "@/lib/session";

export const GET = route(async (request: Request) => {
  const user = await requireUser(request);
  return Response.json(await listDocuments(user.id));
});

export const POST = route(async (request: Request) => {
  const user = await requireUser(request);
  const created = await createDocument(user.id, UNTITLED, serializeContent(EMPTY_DOCUMENT));
  return Response.json(created, { status: 201 });
});
