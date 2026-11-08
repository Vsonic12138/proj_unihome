import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import test from "node:test";

async function readMigration(filename: string) {
  return fs.readFile(
    path.resolve(process.cwd(), "src", "migrations", filename),
    "utf8",
  );
}

test("sponsor baseline migration is idempotent for existing databases", async () => {
  const source = await readMigration(
    "20260714_013300_sponsor_schema_baseline.ts",
  );

  assert.match(source, /CREATE TABLE IF NOT EXISTS "pages_blocks_sponsor_logos"/);
  assert.match(source, /duplicate_object/);
  assert.match(source, /CREATE INDEX IF NOT EXISTS/);
});

test("news wechat url migration adds both columns idempotently and is registered", async () => {
  const source = await readMigration("20261108_000000_news_wechat_url.ts");

  assert.match(
    source,
    /ALTER TABLE "news" ADD COLUMN IF NOT EXISTS "wechat_url" varchar/,
  );
  assert.match(
    source,
    /ALTER TABLE "_news_v" ADD COLUMN IF NOT EXISTS "version_wechat_url" varchar/,
  );
  assert.match(source, /DROP COLUMN IF EXISTS "wechat_url"/);
  assert.match(source, /DROP COLUMN IF EXISTS "version_wechat_url"/);

  const index = await fs.readFile(
    path.resolve(process.cwd(), "src", "migrations", "index.ts"),
    "utf8",
  );
  const entries = [
    ...index.matchAll(/^\s+name: '([^']+)',\s*$/gm),
  ].map((match) => match[1]);

  assert.equal(entries[entries.length - 1], "20261108_000000_news_wechat_url");
  assert.ok(
    index.includes(
      "import * as migration_20261108_000000_news_wechat_url from './20261108_000000_news_wechat_url';",
    ),
  );
});

test("news migration removes locked-document references before news tables", async () => {
  const source = await readMigration("20260714_013342_news_showcase.ts");
  const dropConstraint = source.indexOf(
    'DROP CONSTRAINT "payload_locked_documents_rels_news_fk"',
  );
  const dropNews = source.indexOf('DROP TABLE "news" CASCADE');

  assert.ok(dropConstraint >= 0);
  assert.ok(dropNews >= 0);
  assert.ok(dropConstraint < dropNews);
});
