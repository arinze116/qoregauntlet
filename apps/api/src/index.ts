import { join } from "node:path";
import { JsonStore } from "./store.js";
import { CampaignWorker, repoRoot } from "./worker.js";
import { createApiServer } from "./server.js";

export { JsonStore } from "./store.js";
export { CampaignWorker } from "./worker.js";
export { createApiServer } from "./server.js";
export { reportHash, canonicalStringify } from "./hash.js";

const isMain = process.argv[1] && import.meta.url === `file://${process.argv[1]}`;
if (isMain) {
  const port = Number(process.env.API_PORT ?? 4020);
  const store = new JsonStore(process.env.QG_STORE ?? join(repoRoot, "apps", "api", "data", "store.json"));
  const worker = new CampaignWorker(store);
  const server = createApiServer(store, worker);
  server.listen(port, () => {
    console.log(`qoregauntlet-api listening on http://127.0.0.1:${port} (base path /api/v1)`);
  });
}
