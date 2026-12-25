import { z } from "zod";
import { query } from "@/lib/db";
import { HttpError, readJson, route } from "@/lib/http";
import { createSessionToken, sessionCookie, type User } from "@/lib/session";

const signIn = z.object({ email: z.string("Choose a user to sign in as.").trim().toLowerCase() });

export const POST = route(async (request: Request) => {
  const { email } = await readJson(request, signIn);
  const [user] = await query<User>("select id, email, name from users where email = $1", [email]);
  if (!user) throw new HttpError(400, "That is not one of the demo users.");
  return Response.json({ user }, { headers: { "Set-Cookie": sessionCookie(createSessionToken(user.id)) } });
});

export const DELETE = route(async () => new Response(null, { status: 204, headers: { "Set-Cookie": sessionCookie("") } }));
