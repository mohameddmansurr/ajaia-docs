import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { query } from "./db";
import { HttpError } from "./http";

export type User = { id: string; email: string; name: string };

export const SESSION_COOKIE = "session";
const MAX_AGE_SECONDS = 60 * 60 * 24 * 7;

function secret(): string {
  const value = process.env.SESSION_SECRET;
  if (value && value.length >= 32) return value;
  if (process.env.NODE_ENV === "production") throw new Error("SESSION_SECRET must be set to at least 32 characters.");
  return "development-only-secret-do-not-deploy";
}

const sign = (payload: string) => createHmac("sha256", secret()).update(payload).digest("base64url");

export function createSessionToken(userId: string, now = Date.now()): string {
  const payload = `${userId}.${Math.floor(now / 1000) + MAX_AGE_SECONDS}`;
  return `${payload}.${sign(payload)}`;
}

/** Returns the user id if the token is genuine and has not expired. */
export function verifySessionToken(token: string | undefined, now = Date.now()): string | null {
  const [userId, expires, signature, ...rest] = token?.split(".") ?? [];
  if (!userId || !expires || !signature || rest.length) return null;
  const expected = Buffer.from(sign(`${userId}.${expires}`));
  const actual = Buffer.from(signature);
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return null;
  return Number(expires) * 1000 > now ? userId : null;
}

export function sessionCookie(token: string): string {
  const secure = process.env.NODE_ENV === "production" && process.env.VERCEL ? "; Secure" : "";
  const maxAge = token ? MAX_AGE_SECONDS : 0;
  return `${SESSION_COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure}`;
}

export async function userFromToken(token: string | undefined): Promise<User | null> {
  const id = verifySessionToken(token);
  if (!id) return null;
  const [user] = await query<User>("select id, email, name from users where id = $1", [id]);
  return user ?? null;
}

/** For API routes: the signed-in user, or a 401. */
export async function requireUser(request: Request): Promise<User> {
  const cookies = request.headers.get("cookie") ?? "";
  const token = cookies
    .split(/;\s*/)
    .find((c) => c.startsWith(`${SESSION_COOKIE}=`))
    ?.slice(SESSION_COOKIE.length + 1);
  const user = await userFromToken(token);
  if (!user) throw new HttpError(401, "Please sign in.");
  return user;
}

export const listUsers = () => query<User>("select id, email, name from users order by id");
