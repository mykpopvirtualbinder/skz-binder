import { config } from "dotenv";
config({ path: ".env.local" });
config({ path: ".env" });

import { createServiceRoleClient } from "../lib/supabase-admin";
import { refreshItemHolderCounts } from "../lib/item-holder-counts";

async function main() {
  const result = await refreshItemHolderCounts(createServiceRoleClient());
  console.log(JSON.stringify(result));
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
