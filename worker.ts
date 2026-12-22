import "dotenv/config";
import { initDb, pool } from "./db.js";

await initDb();
console.log("NEXUS background worker online.");
// Durable job polling is intentionally a separate process. It does not execute store mutations
// until a verified Shopify shop, scoped tool, policy check and owner approval are present.
while (true) {
  await new Promise(resolve => setTimeout(resolve, 15_000));
  await pool.query(
    "update agent_jobs set status='queued' where status='running' and created_at < now() - interval '15 minutes'"
  );
}
