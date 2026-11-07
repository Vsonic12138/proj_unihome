import "dotenv/config";

import { getPayload } from "payload";
import config from "../../../../payload.config";
import { repairProductFAQCopy } from "../../lib/product-faq-copy";

async function main() {
  if (process.env.PAYLOAD_SCHEMA_PUSH === "true") {
    throw new Error("Product FAQ cleanup requires PAYLOAD_SCHEMA_PUSH=false");
  }
  const payload = await getPayload({ config });
  try {
    // Dry-run by default. Production writes use the backed-up CMS patch runner.
    const count = await repairProductFAQCopy(payload, process.argv.includes("--apply"));
    console.log(`[product-faq] ${count} localized change(s)`);
  } finally {
    await payload.db.destroy();
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
