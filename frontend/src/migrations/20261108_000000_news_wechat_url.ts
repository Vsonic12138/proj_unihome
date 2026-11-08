import { MigrateUpArgs, MigrateDownArgs, sql } from "@payloadcms/db-postgres";

/**
 * Add the WeChat article URL used by 公众号 link-out news cards.
 * Idempotent: safe if columns already exist (e.g. after a previous push).
 */
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
    ALTER TABLE "news" ADD COLUMN IF NOT EXISTS "wechat_url" varchar;
    ALTER TABLE "_news_v" ADD COLUMN IF NOT EXISTS "version_wechat_url" varchar;
  `);
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
    ALTER TABLE "news" DROP COLUMN IF EXISTS "wechat_url";
    ALTER TABLE "_news_v" DROP COLUMN IF EXISTS "version_wechat_url";
  `);
}
