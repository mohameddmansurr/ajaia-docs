import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";

type Run = (text: string, params: unknown[]) => Promise<unknown[]>;

async function connectPostgres(url: string): Promise<Run> {
  const { default: postgres } = await import("postgres");
  const local = ["localhost", "127.0.0.1"].includes(new URL(url).hostname);
  const sql = postgres(url, {
    max: 5,
    idle_timeout: 20,
    ssl: local ? false : "require",
    // Supabase's transaction pooler has no session-level prepared statements, and
    // older versions of it hang on pipelined queries.
    prepare: false,
    max_pipeline: 1,
  });
  return async (text, params) => [...(await sql.unsafe(text, params as never[]))];
}

async function connectEmbedded(): Promise<Run> {
  if (process.env.VERCEL) throw new Error("DATABASE_URL must be set on Vercel.");
  const { PGlite } = await import("@electric-sql/pglite");
  const { mkdir } = await import("node:fs/promises");
  const dir = process.env.PGLITE_DIR || path.join(process.cwd(), ".data", "pg");
  if (!dir.startsWith("memory://")) await mkdir(dir, { recursive: true });
  const db = await PGlite.create(dir);
  await db.exec(await readFile(path.join(process.cwd(), "db", "schema.sql"), "utf8"));
  return async (text, params) => (await db.query(text, params)).rows;
}

// Kept on globalThis so dev-server reloads and separate route bundles share one connection.
const store = globalThis as typeof globalThis & { __db?: Promise<Run> };

function connect(): Promise<Run> {
  store.__db ??= (process.env.DATABASE_URL ? connectPostgres(process.env.DATABASE_URL) : connectEmbedded()).catch(
    (error) => {
      store.__db = undefined; // let the next request try again
      throw error;
    },
  );
  return store.__db;
}

/** Runs one parameterised statement and returns its rows. */
export async function query<T>(text: string, params: unknown[] = []): Promise<T[]> {
  return (await (await connect())(text, params)) as T[];
}
