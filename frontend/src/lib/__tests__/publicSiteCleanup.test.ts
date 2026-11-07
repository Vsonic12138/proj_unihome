import assert from "node:assert/strict";
import fs from "node:fs/promises";
import test from "node:test";
import { isHiddenPublicRoute } from "../publicRoutes";
import { countCatalogProducts, formatProductCountCopy } from "../productCopy";
import { repairProductFAQCopy } from "../../../scripts/payload/lib/product-faq-copy";
import { lexicalFromPlainText } from "../../../scripts/payload/lib/lexical";

const locales = ["zh", "en", "ja"] as const;

test("hide only the three retired entry points across locales and URL forms", () => {
  for (const locale of locales) {
    for (const route of ["/developers", "/case-studies", "/case-studies/co-research"]) {
      assert.equal(isHiddenPublicRoute(`/${locale}${route}/?source=footer#top`), true);
      assert.equal(isHiddenPublicRoute(`https://unitc.cn/${locale}${route}`), true);
    }
    for (const route of ["/developers/open-source", "/case-studies/training-base", "/products"]) {
      assert.equal(isHiddenPublicRoute(`/${locale}${route}`), false);
    }
  }
  assert.equal(isHiddenPublicRoute("https://developer.unitc.cn"), false);
  assert.equal(isHiddenPublicRoute("https://example.com/developers"), false);
  assert.equal(isHiddenPublicRoute("https://"), false);
});

test("old CMS counts and localized seed templates reflect the displayed catalog", async () => {
  for (const locale of locales) {
    const { products } = JSON.parse(await fs.readFile(`messages/${locale}/products.json`, "utf8"));
    const { pages } = JSON.parse(await fs.readFile(`messages/${locale}/pages.json`, "utf8"));
    const count = countCatalogProducts(products.catalog);
    assert.equal(count, 6);
    assert.match(formatProductCountCopy(products.catalog.coreTitle, count), /6/);
    assert.doesNotMatch(formatProductCountCopy(pages.products.description, count), /\{count\}/);
    assert.doesNotMatch(products.faq.items.map((item) => item.a).join("\n"), /RAI[-‑]Q2|MR20/);
  }
  assert.equal(formatProductCountCopy("7款核心产品", 6), "6款核心产品");
  assert.equal(formatProductCountCopy("seven core products", 6), "6 core products");
  assert.equal(formatProductCountCopy("eight core product lines", 6), "6 core products");
  assert.equal(formatProductCountCopy("7つのコア製品", 6), "6つのコア製品");
  assert.equal(formatProductCountCopy("12V / 7 robotic arms", 6), "12V / 7 robotic arms");
  assert.equal(formatProductCountCopy("{count} Core Products", 9), "9 Core Products");
});

test("FAQ patch is dry-run by default, localized, narrow, and repeatable", async () => {
  const docs = new Map<string, any>();
  for (const locale of locales) {
    docs.set(locale, {
      id: 3,
      answer: lexicalFromPlainText({
        zh: "答案：支持大模型集成应用的产品有 3 款：RAI-P4、RAI-M4。",
        en: "Three products: RAI-P4, RAI-M4, RAI-Q2",
        ja: "回答：大規模モデル連携アプリケーションに対応する製品は 3 種類あります。RAI-P4、RAI-M4。",
      }[locale]),
      product: [{ id: 4, slug: "rai-p4" }, { id: 5, slug: "rai-q2" }],
    });
  }
  const updates: any[] = [];
  const client = {
    find: async (args: any) => {
      assert.equal(args.collection, "faq");
      assert.equal(args.fallbackLocale, false);
      const { products } = JSON.parse(await fs.readFile(`messages/${args.locale}/products.json`, "utf8"));
      assert.equal(args.where.question.equals, products.faq.items[2].q);
      return { docs: [docs.get(args.locale)] };
    },
    update: async (args: any) => {
      assert.deepEqual(Object.keys(args.data).sort(), ["answer", "product"]);
      updates.push(args);
      const current = docs.get(args.locale);
      docs.set(args.locale, { ...current, ...args.data, product: [{ id: 4, slug: "rai-p4" }] });
      return docs.get(args.locale);
    },
  } as unknown as Parameters<typeof repairProductFAQCopy>[0];

  assert.equal(await repairProductFAQCopy(client), 3);
  assert.equal(updates.length, 0);
  assert.equal(await repairProductFAQCopy(client, true), 3);
  assert.deepEqual(updates.map((update) => update.locale), locales);
  for (const update of updates) {
    const { products } = JSON.parse(await fs.readFile(`messages/${update.locale}/products.json`, "utf8"));
    assert.deepEqual(update.data.answer, lexicalFromPlainText(products.faq.items[2].a));
    assert.deepEqual(update.data.product, [4]);
  }
  assert.equal(await repairProductFAQCopy(client, true), 0);
  assert.equal(updates.length, 3);
});

test("FAQ patch preserves operator copy and aborts ambiguous matches before writing", async () => {
  let writes = 0;
  const client = {
    find: async () => ({ docs: [{
      id: 3,
      answer: lexicalFromPlainText("Current operator-authored answer"),
      product: [4],
    }] }),
    update: async () => { writes++; },
  } as unknown as Parameters<typeof repairProductFAQCopy>[0];
  assert.equal(await repairProductFAQCopy(client, true), 0);
  assert.equal(writes, 0);

  const ambiguous = {
    ...client,
    find: async (args: any) => ({ docs: args.locale === "ja" ? [{ id: 3 }, { id: 4 }] : [{
      id: 3,
      answer: lexicalFromPlainText("Three products"),
      product: [],
    }] }),
  } as unknown as Parameters<typeof repairProductFAQCopy>[0];
  await assert.rejects(repairProductFAQCopy(ambiguous, true), /Duplicate LLM FAQ in ja/);
  assert.equal(writes, 0);
});
