// Runs the SQL migrations and their verify scripts on an in-memory Postgres
// (PGlite), with a small Supabase stand-in (supabase/local/supabase-stub.sql).
//
//   npm run test:sql
//
// Each migration is applied twice, to prove it is safe to re-run. Then every
// verify script runs and its PASS/FAIL table is printed. Exits with code 1 if
// anything fails.
//
// This catches most mistakes before Jacob runs anything, but it is not the
// real Supabase: the verify scripts must still be run in the SQL editor.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");
const list = (dir) =>
  fs
    .readdirSync(path.join(root, dir))
    .filter((f) => f.endsWith(".sql"))
    .sort()
    .map((f) => `${dir}/${f}`);

const db = new PGlite();
let failed = 0;

try {
  await db.exec(read("supabase/local/supabase-stub.sql"));

  for (const file of list("supabase/migrations")) {
    for (const run of [1, 2]) {
      try {
        await db.exec(read(file));
      } catch (error) {
        console.error(`✗ ${file} (run ${run}): ${error.message}`);
        process.exit(1);
      }
    }
    console.log(`✓ ${file} applied twice`);
  }

  for (const file of list("supabase/tests")) {
    let results;
    try {
      results = await db.exec(read(file));
    } catch (error) {
      console.error(`✗ ${file}: ${error.message}`);
      await db.exec("rollback").catch(() => {});
      failed++;
      continue;
    }
    const table = results.findLast((r) => r.fields.some((f) => f.name === "result"));
    if (!table) {
      console.error(`✗ ${file}: no result table`);
      failed++;
      continue;
    }
    console.log(`\n${file}`);
    for (const row of table.rows) {
      const mark = row.result === "PASS" ? "PASS" : "FAIL";
      if (mark === "FAIL") failed++;
      console.log(`  ${mark}  ${row.test}${row.detail ? `  (${row.detail})` : ""}`);
    }
  }
} finally {
  await db.close();
}

console.log(failed ? `\n${failed} failure(s)` : "\nAll SQL checks passed");
process.exit(failed ? 1 : 0);
