import assert from "node:assert/strict";
import test from "node:test";

import { NewsShowcaseBlock } from "../blocks/NewsShowcaseBlock";
import { News } from "../collections/News";

function fieldByName(fields: any[], name: string): any {
  return fields.find((field) => field?.name === name);
}

test("News localizes editorial copy but keeps routing metadata shared", () => {
  const fields = News.fields as any[];

  for (const name of ["title", "summary", "content"]) {
    assert.equal(fieldByName(fields, name)?.localized, true, name);
  }

  for (const name of ["slug", "category", "coverImage", "publishDate"]) {
    assert.notEqual(fieldByName(fields, name)?.localized, true, name);
  }

  assert.equal(typeof fieldByName(fields, "slug")?.validate, "function");

  const wechatUrl = fieldByName(fields, "wechatUrl");
  assert.ok(wechatUrl, "wechatUrl");
  assert.equal(wechatUrl.type, "text");
  assert.notEqual(wechatUrl.localized, true);
  assert.equal(wechatUrl.required, undefined);
  assert.equal(typeof wechatUrl.validate, "function");
  assert.equal(typeof wechatUrl.hooks?.beforeChange?.[0], "function");

  assert.notEqual(fieldByName(fields, "content")?.required, true);
  assert.equal(typeof fieldByName(fields, "content")?.validate, "function");

  const seo = fieldByName(fields, "seo");
  assert.equal(fieldByName(seo.fields, "title")?.localized, true);
  assert.equal(fieldByName(seo.fields, "description")?.localized, true);
  assert.equal(
    typeof News.versions === "object" &&
      News.versions !== null &&
      "drafts" in News.versions,
    true,
  );
});

test("News exposes all CMS labels in Chinese, English, and Japanese", () => {
  const labels = News.labels as any;
  assert.ok(labels?.singular?.zh);
  assert.ok(labels?.singular?.en);
  assert.ok(labels?.singular?.ja);

  for (const name of ["slug", "wechatUrl", "category", "content"]) {
    const field = fieldByName(News.fields as any[], name);
    for (const locale of ["zh", "en", "ja"]) {
      assert.ok(field?.label?.[locale], `${name}.label.${locale}`);
    }
  }

  const wechatDescription = fieldByName(News.fields as any[], "wechatUrl")
    ?.admin?.description;
  for (const locale of ["zh", "en", "ja"]) {
    assert.ok(wechatDescription?.[locale], `wechatUrl.description.${locale}`);
  }

  const category = fieldByName(News.fields as any[], "category");
  assert.deepEqual(
    category.options.map((option: any) => option.value),
    ["company", "industry", "media"],
  );
  for (const option of category.options) {
    assert.ok(option.label.zh);
    assert.ok(option.label.en);
    assert.ok(option.label.ja);
  }
});

test("NewsShowcaseBlock localizes copy and constrains its item count", () => {
  const fields = NewsShowcaseBlock.fields as any[];
  assert.equal(fieldByName(fields, "title")?.localized, true);
  assert.equal(fieldByName(fields, "description")?.localized, true);

  const limit = fieldByName(fields, "limit");
  assert.equal(limit.defaultValue, 3);
  assert.equal(limit.min, 1);
  assert.equal(limit.max, 6);
});

test("News slug may stay blank only for WeChat link-out cards", () => {
  const slug = fieldByName(News.fields as any[], "slug");
  const wechatUrl = "https://mp.weixin.qq.com/s/Cdkb_JgT6o4WgjzqkrWWnA";

  assert.notEqual(slug.required, true);
  assert.equal(
    slug.validate("", { siblingData: { wechatUrl }, data: {} }),
    true,
  );
  assert.equal(
    slug.validate(undefined, { siblingData: { wechatUrl }, data: {} }),
    true,
  );
  assert.equal(
    typeof slug.validate("", { siblingData: {}, data: {} }),
    "string",
  );
  assert.equal(
    typeof slug.validate("", {
      siblingData: { wechatUrl: "https://example.com/s/x" },
      data: {},
    }),
    "string",
  );
  assert.equal(
    slug.validate("company-launch-2026", { siblingData: {}, data: {} }),
    true,
  );
  assert.equal(
    typeof slug.validate("Bad Slug", { siblingData: { wechatUrl }, data: {} }),
    "string",
  );
});
