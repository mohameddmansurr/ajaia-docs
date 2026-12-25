// Creates the tables and seed users in the database named by DATABASE_URL.
import { existsSync, readFileSync } from "node:fs";
import postgres from "postgres";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");

const url = process.env.DATABASE_URL;
if (!url) {
  console.log("DATABASE_URL is not set. The local embedded database sets itself up on first use.");
  process.exit(0);
}

const local = ["localhost", "127.0.0.1"].includes(new URL(url).hostname);
const sql = postgres(url, { max: 1, prepare: false, max_pipeline: 1, ssl: local ? false : "require", onnotice: () => {} });
try {
  await sql.unsafe(readFileSync(new URL("../db/schema.sql", import.meta.url), "utf8"));
  const users = await sql.unsafe("select email from users order by email");
  console.log(`Database ready. Seeded users: ${users.map((u) => u.email).join(", ")}`);
} finally {
  await sql.end();
}
