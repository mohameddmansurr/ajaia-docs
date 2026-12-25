import { z } from "zod";
import { authorize } from "@/lib/access";
import { cleanTitle, serializeContent } from "@/lib/content";
import { getDocument, updateDocument } from "@/lib/documents";
import { HttpError, readJson, rejectLargeBody, route } from "@/lib/http";
import { CONTENT_TOO_LARGE, MAX_CONTENT_BYTES } from "@/lib/limits";
import { requireUser } from "@/lib/session";
import { listShares } from "@/lib/shares";

type Context = { params: Promise<{ id: string }> };

const changes = z
  .object({
    version: z.int("A document version is required.").positive().max(2_147_483_647),
    title: z.string("The title must be text.").optional(),
    content: z.unknown().optional(),
  })
  .refine((c) => c.title !== undefined || c.content !== undefined, "Nothing to save.");

export const GET = route(async (request: Request, { params }: Context) => {
  const user = await requireUser(request);
  const { id } = await params;
  const role = await authorize(id, user.id, "open");
  const sharedWith = role === "owner" ? await listShares(id) : undefined;
  return Response.json({ ...(await getDocument(id)), role, sharedWith });
});

export const PATCH = route(async (request: Request, { params }: Context) => {
  const user = await requireUser(request);
  const { id } = await params;
  await authorize(id, user.id, "open");
  rejectLargeBody(request, MAX_CONTENT_BYTES, CONTENT_TOO_LARGE);
  const { version, title, content } = await readJson(request, changes);
  const saved = await updateDocument(id, version, {
    title: title === undefined ? undefined : cleanTitle(title),
    contentJson: content === undefined ? undefined : serializeContent(content),
  });
  if (!saved) throw new HttpError(409, "This document was changed somewhere else since you opened it.");
  return Response.json(saved);
});
