import { z } from "zod";
import { authorize } from "@/lib/access";
import { readJson, route } from "@/lib/http";
import { requireUser } from "@/lib/session";
import { shareDocument } from "@/lib/shares";

type Context = { params: Promise<{ id: string }> };

const INVALID_EMAIL = "Enter a valid email address.";
const body = z.object({ email: z.string(INVALID_EMAIL).trim().toLowerCase().pipe(z.email(INVALID_EMAIL)) });

export const POST = route(async (request: Request, { params }: Context) => {
  const user = await requireUser(request);
  const { id } = await params;
  await authorize(id, user.id, "share");
  const { email } = await readJson(request, body);
  const result = await shareDocument(id, user, email);
  return Response.json(result, { status: result.alreadyShared ? 200 : 201 });
});
