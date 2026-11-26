// Applies SQL migrations in ./drizzle (run automatically when the Docker container starts)
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import pg from "pg";

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is not set");

for (let attempt = 1; ; attempt++) {
  const pool = new pg.Pool({ connectionString: url });
  try {
    await migrate(drizzle(pool), { migrationsFolder: "./drizzle" });
    console.log("[migrate] database is up to date");
    await pool.end();
    break;
  } catch (err) {
    await pool.end().catch(() => {});
    if (attempt >= 15) throw err;
    console.log(`[migrate] database not ready (${err.code ?? err.message}), retry ${attempt}/15 ...`);
    await new Promise((r) => setTimeout(r, 2000));
  }
}
