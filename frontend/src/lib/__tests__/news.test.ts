import assert from "node:assert/strict";
import test from "node:test";

import {
  buildNewsDetailPath,
  buildNewsListPath,
  buildPublicNewsWhere,
  buildPublishedNewsWhere,
  buildWeChatSlug,
  clampNewsShowcaseLimit,
  formatNewsDate,
  getNewsPathSuffix,
  getNewsCategoryTranslationKey,
  hasRichTextContent,
  isNewsCategory,
  isValidNewsSlug,
  isWeChatArticleUrl,
  isWeChatNewsVisibleInLocale,
  NEWS_LIST_MAX_PAGE,
  NEWS_LIST_PATH_SUFFIX,
  NEWS_LIST_PAGE_SIZE,
  normalizeNewsListItem,
  normalizeWeChatArticleUrl,
  parseNewsCategoryParam,
  parseNewsPageParam,
  upsertNewsShowcaseBlock,
  WECHAT_ARTICLE_URL_PREFIX,
} from "../news";

test("buildNewsDetailPath always keeps frontend routes locale-prefixed", () => {
  assert.equal(buildNewsDetailPath("en", "launch"), "/en/news/launch");
  assert.equal(buildNewsDetailPath("invalid", "launch"), "/zh/news/launch");
  assert.equal(
    buildNewsDetailPath("ja", "legacy launch"),
    "/ja/news/legacy%20launch",
  );
  assert.equal(getNewsPathSuffix("legacy launch"), "/news/legacy%20launch");
});

test("isValidNewsSlug accepts URL-safe slugs only", () => {
  assert.equal(isValidNewsSlug("product-launch-2026"), true);
  assert.equal(isValidNewsSlug("Product Launch"), false);
  assert.equal(isValidNewsSlug("launch/2026"), false);
  assert.equal(isValidNewsSlug("launch?draft=true"), false);
});

test("parseNewsPageParam falls back to the first page for invalid input", () => {
  assert.equal(parseNewsPageParam(undefined), 1);
  assert.equal(parseNewsPageParam(""), 1);
  assert.equal(parseNewsPageParam("abc"), 1);
  assert.equal(parseNewsPageParam("0"), 1);
  assert.equal(parseNewsPageParam("-3"), 1);
  assert.equal(parseNewsPageParam("2"), 2);
  assert.equal(parseNewsPageParam("2.8"), 2);
  assert.equal(parseNewsPageParam(["3", "5"]), 3);
  assert.equal(parseNewsPageParam([]), 1);
  assert.equal(parseNewsPageParam("1e20"), NEWS_LIST_MAX_PAGE + 1);
});

test("parseNewsCategoryParam keeps known categories and rejects the rest", () => {
  assert.equal(parseNewsCategoryParam("company"), "company");
  assert.equal(parseNewsCategoryParam("media"), "media");
  assert.equal(parseNewsCategoryParam(["industry", "media"]), "industry");
  assert.equal(parseNewsCategoryParam("other"), null);
  assert.equal(parseNewsCategoryParam(undefined), null);
  assert.equal(parseNewsCategoryParam(""), null);
});

test("buildNewsListPath prefixes the locale and omits default params", () => {
  assert.equal(NEWS_LIST_PATH_SUFFIX, "/news");
  assert.equal(NEWS_LIST_PAGE_SIZE, 9);
  assert.equal(buildNewsListPath("x"), "/zh/news");
  assert.equal(buildNewsListPath("en", { page: 1 }), "/en/news");
  assert.equal(buildNewsListPath("ja", { category: null }), "/ja/news");
  assert.equal(
    buildNewsListPath("en", { page: 2, category: "media" }),
    "/en/news?category=media&page=2",
  );
  assert.equal(
    buildNewsListPath("zh", { category: "company" }),
    "/zh/news?category=company",
  );
  assert.equal(buildNewsListPath("en", { page: 3 }), "/en/news?page=3");
});

test("clampNewsShowcaseLimit uses the configured 1-6 range", () => {
  assert.equal(clampNewsShowcaseLimit(undefined), 3);
  assert.equal(clampNewsShowcaseLimit("invalid"), 3);
  assert.equal(clampNewsShowcaseLimit(0), 3);
  assert.equal(clampNewsShowcaseLimit(1), 1);
  assert.equal(clampNewsShowcaseLimit("4"), 4);
  assert.equal(clampNewsShowcaseLimit(12), 6);
});

test("news categories expose stable translation keys", () => {
  assert.equal(isNewsCategory("company"), true);
  assert.equal(isNewsCategory("industry"), true);
  assert.equal(isNewsCategory("media"), true);
  assert.equal(isNewsCategory("other"), false);
  assert.equal(getNewsCategoryTranslationKey("company"), "category.company");
  assert.equal(getNewsCategoryTranslationKey("unknown"), "category.generic");
});

test("formatNewsDate formats supported locales and rejects invalid values", () => {
  const value = "2026-07-14T12:00:00.000Z";

  assert.equal(formatNewsDate(value, "zh"), "2026年7月14日");
  assert.equal(formatNewsDate(value, "en"), "July 14, 2026");
  assert.equal(formatNewsDate(value, "ja"), "2026年7月14日");
  assert.equal(formatNewsDate("invalid", "zh"), "");
  assert.equal(formatNewsDate(null, "en"), "");
});

test("formatNewsDate keeps CMS publish dates stable across server timezones", () => {
  assert.equal(
    formatNewsDate("2026-07-13T16:30:00.000Z", "zh"),
    "2026年7月14日",
  );
});

test("buildPublishedNewsWhere combines extra filters with published status", () => {
  assert.deepEqual(buildPublishedNewsWhere({ slug: { equals: "launch" } }), {
    and: [
      { slug: { equals: "launch" } },
      { _status: { equals: "published" } },
    ],
  });
  assert.deepEqual(buildPublishedNewsWhere(), {
    _status: { equals: "published" },
  });
});

test("normalizeNewsListItem maps complete docs and drops incomplete docs", () => {
  assert.deepEqual(
    normalizeNewsListItem({
      id: 1,
      title: " Launch ",
      slug: "launch",
      category: "company",
      summary: "Summary",
      publishDate: "2026-07-14T12:00:00.000Z",
      coverImage: { url: "/media/launch.jpg", alt: "Cover" },
    }),
    {
      id: 1,
      title: "Launch",
      slug: "launch",
      category: "company",
      summary: "Summary",
      publishDate: "2026-07-14T12:00:00.000Z",
      coverImage: { url: "/media/launch.jpg", alt: "Cover" },
      externalUrl: null,
    },
  );

  assert.equal(normalizeNewsListItem({ title: "No slug" }), null);
  assert.equal(normalizeNewsListItem({ slug: "no-title" }), null);
});

test("normalizeNewsListItem exposes a WeChat article URL as externalUrl", () => {
  const item = normalizeNewsListItem({
    id: "wechat-1",
    title: "公众号文章",
    slug: "wechat-20261108-abc123",
    category: "company",
    wechatUrl: "  https://mp.weixin.qq.com/s/abcdef  ",
  });
  assert.equal(item?.externalUrl, "https://mp.weixin.qq.com/s/abcdef");

  const internal = normalizeNewsListItem({
    id: 2,
    title: "Launch",
    slug: "launch",
    wechatUrl: "https://example.com/s/abcdef",
  });
  assert.equal(internal?.externalUrl, null);
});

test("normalizeWeChatArticleUrl accepts only https mp.weixin.qq.com links", () => {
  assert.equal(WECHAT_ARTICLE_URL_PREFIX, "https://mp.weixin.qq.com/");

  assert.equal(
    normalizeWeChatArticleUrl("https://mp.weixin.qq.com/s/abcdef"),
    "https://mp.weixin.qq.com/s/abcdef",
  );
  assert.equal(
    normalizeWeChatArticleUrl(" https://mp.weixin.qq.com/s/abcdef \n"),
    "https://mp.weixin.qq.com/s/abcdef",
  );
  assert.equal(normalizeWeChatArticleUrl("http://mp.weixin.qq.com/s/abcdef"), null);
  assert.equal(
    normalizeWeChatArticleUrl("https://mp.weixin.qq.com.evil.com/s/abcdef"),
    null,
  );
  assert.equal(
    normalizeWeChatArticleUrl("https://evil.com/https://mp.weixin.qq.com/s/ab"),
    null,
  );
  assert.equal(
    normalizeWeChatArticleUrl("https://mp.weixin.qq.com/s/ab cd"),
    null,
  );
  assert.equal(normalizeWeChatArticleUrl(""), null);
  assert.equal(normalizeWeChatArticleUrl("   "), null);
  assert.equal(normalizeWeChatArticleUrl(undefined), null);
  assert.equal(normalizeWeChatArticleUrl(null), null);
  assert.equal(normalizeWeChatArticleUrl(42), null);
});

test("isWeChatArticleUrl narrows valid WeChat links only", () => {
  assert.equal(isWeChatArticleUrl("https://mp.weixin.qq.com/s/abcdef"), true);
  assert.equal(isWeChatArticleUrl("https://mp.weixin.qq.com/"), true);
  assert.equal(isWeChatArticleUrl("http://mp.weixin.qq.com/s/abcdef"), false);
  assert.equal(isWeChatArticleUrl(""), false);
  assert.equal(isWeChatArticleUrl(undefined), false);
});

test("isWeChatNewsVisibleInLocale keeps WeChat cards on the zh site only", () => {
  assert.equal(isWeChatNewsVisibleInLocale("zh"), true);
  assert.equal(isWeChatNewsVisibleInLocale("unknown"), true);
  assert.equal(isWeChatNewsVisibleInLocale("en"), false);
  assert.equal(isWeChatNewsVisibleInLocale("ja"), false);
});

test("buildWeChatSlug derives an Asia/Shanghai date and a safe suffix", () => {
  assert.equal(
    buildWeChatSlug(new Date("2026-11-07T18:00:00Z"), "AbC123"),
    "wechat-20261108-abc123",
  );
  assert.equal(
    buildWeChatSlug(new Date("2026-11-07T15:59:59Z"), "x-y_z"),
    "wechat-20261107-xyz",
  );
  assert.equal(
    buildWeChatSlug(new Date("2026-11-07T18:00:00Z"), ""),
    "wechat-20261108-0",
  );

  for (const random of ["AbC123", "x-y_z", ""]) {
    assert.equal(
      isValidNewsSlug(buildWeChatSlug(new Date("2026-11-07T18:00:00Z"), random)),
      true,
      random,
    );
  }
});

test("buildPublicNewsWhere hides WeChat cards outside the zh site", () => {
  const wechatExclusion = {
    or: [{ wechatUrl: { exists: false } }, { wechatUrl: { equals: "" } }],
  };

  assert.deepEqual(buildPublicNewsWhere({ locale: "zh" }), {
    _status: { equals: "published" },
  });
  assert.deepEqual(buildPublicNewsWhere({ locale: "en" }), {
    and: [{ _status: { equals: "published" } }, wechatExclusion],
  });
  assert.deepEqual(buildPublicNewsWhere({ locale: "en", category: "media" }), {
    and: [
      { _status: { equals: "published" } },
      { category: { equals: "media" } },
      wechatExclusion,
    ],
  });
  assert.deepEqual(
    buildPublicNewsWhere({ locale: "zh", category: "company", slug: "launch" }),
    {
      and: [
        { _status: { equals: "published" } },
        { category: { equals: "company" } },
        { slug: { equals: "launch" } },
      ],
    },
  );
  assert.deepEqual(buildPublicNewsWhere({ locale: "ja", slug: "launch" }), {
    and: [
      { _status: { equals: "published" } },
      { slug: { equals: "launch" } },
      wechatExclusion,
    ],
  });
});

test("hasRichTextContent detects real rich text and ignores empty values", () => {
  const paragraph = (text: string) => ({
    root: {
      type: "root",
      children: [
        { type: "paragraph", children: [{ type: "text", text }] },
      ],
    },
  });

  assert.equal(hasRichTextContent(paragraph("Hello")), true);
  assert.equal(hasRichTextContent(paragraph("   ")), false);
  assert.equal(hasRichTextContent({ root: { children: [] } }), false);
  assert.equal(
    hasRichTextContent({
      root: {
        type: "root",
        children: [
          {
            type: "paragraph",
            children: [{ type: "text", text: "" }, { type: "linebreak" }],
          },
        ],
      },
    }),
    false,
  );
  assert.equal(
    hasRichTextContent({
      root: {
        type: "root",
        children: [
          {
            type: "paragraph",
            children: [
              { type: "list", children: [{ type: "listitem", children: [] }] },
            ],
          },
        ],
      },
    }),
    true,
  );
  assert.equal(
    hasRichTextContent({
      root: { type: "root", children: [{ type: "upload", value: 1 }] },
    }),
    true,
  );
  assert.equal(hasRichTextContent(null), false);
  assert.equal(hasRichTextContent("text"), false);
  assert.equal(hasRichTextContent({}), false);
});

test("upsertNewsShowcaseBlock inserts after the product area and is idempotent", () => {
  const initial = [
    { blockType: "hero" },
    { blockType: "features" },
    { blockType: "about" },
    { blockType: "contact" },
  ];
  const copy = {
    title: "Latest News",
    description: "Updates",
    limit: 3,
  };

  const first = upsertNewsShowcaseBlock(initial, copy);
  assert.deepEqual(
    first.map((block) => block.blockType),
    ["hero", "features", "newsShowcase", "about", "contact"],
  );

  const second = upsertNewsShowcaseBlock(first, copy);
  assert.equal(
    second.filter((block) => block.blockType === "newsShowcase").length,
    1,
  );
  assert.deepEqual(second, first);
});
