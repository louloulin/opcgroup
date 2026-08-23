import "./_env";
import { runAgent } from "../src/lib/agent/orchestrator";

async function main() {
  console.log("Running agent (all enabled sources)...");
  const start = Date.now();
  const result = await runAgent();
  const elapsed = ((Date.now() - start) / 1000).toFixed(1);
  console.log("elapsed:", elapsed, "s");
  console.log("result:", JSON.stringify(result, null, 2)?.slice(0, 2000));
}
main().catch(e => {
  console.error("FAIL:", e);
  process.exit(1);
});
