import "./_env";
import { runAgent } from "../src/lib/agent/orchestrator";
const sourceId = process.argv[2];
(async () => {
  const r = await runAgent(sourceId);
  console.log(JSON.stringify(r, null, 2));
  process.exit(r.every((x) => x.ok) ? 0 : 1);
})();
