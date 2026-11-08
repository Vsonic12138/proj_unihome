import "dotenv/config";

import type { MigrateUpArgs } from "@payloadcms/db-postgres";
import { getPayload } from "payload";

import config from "../../../payload.config";
import { up as migrateNewsWechatUrl } from "../../../src/migrations/20261108_000000_news_wechat_url";

const NEWS_WECHAT_MIGRATION = "20261108_000000_news_wechat_url";

type DbWithDrizzle = {
  drizzle: {
    execute: (query: unknown) => Promise<unknown>;
  };
  destroy: () => Promise<void>;
};

async function main() {
  const payload = await getPayload({ config });
  const db = payload.db as unknown as DbWithDrizzle;

  try {
    const existing = await payload.find({
      collection: "payload-migrations",
      where: {
        name: {
          equals: NEWS_WECHAT_MIGRATION,
        },
      },
      limit: 1,
      depth: 0,
      overrideAccess: true,
    });

    if (existing.docs.length > 0) {
      console.log(
        `[cms:news-wechat-migrate] Already applied: ${NEWS_WECHAT_MIGRATION}`,
      );
      return;
    }

    const latest = await payload.find({
      collection: "payload-migrations",
      limit: 1,
      sort: "-batch",
      depth: 0,
      overrideAccess: true,
    });
    const latestBatch = Number(latest.docs[0]?.batch ?? 0);
    const nextBatch =
      Number.isFinite(latestBatch) && latestBatch > 0 ? latestBatch + 1 : 1;

    console.log(
      `[cms:news-wechat-migrate] Applying ${NEWS_WECHAT_MIGRATION} (batch=${nextBatch})`,
    );
    await migrateNewsWechatUrl({
      db: db.drizzle,
      payload,
      req: undefined as never,
    } as unknown as MigrateUpArgs);

    await payload.create({
      collection: "payload-migrations",
      data: {
        name: NEWS_WECHAT_MIGRATION,
        batch: nextBatch,
      },
      overrideAccess: true,
    });

    console.log(`[cms:news-wechat-migrate] Applied ${NEWS_WECHAT_MIGRATION}`);
  } finally {
    await db.destroy();
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
