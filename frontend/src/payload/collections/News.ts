import type { CollectionConfig } from "payload";

import { getPublicServerUrl } from "../../lib/seo";
import {
  buildWeChatSlug,
  hasRichTextContent,
  isWeChatArticleUrl,
  isValidNewsSlug,
} from "../../lib/news";

function resolveSiblingValue(
  siblingData: unknown,
  data: unknown,
  key: string,
): unknown {
  const source = (siblingData ?? data) as Record<string, unknown> | undefined;
  return source?.[key];
}

export const News: CollectionConfig = {
  slug: "news",
  labels: {
    singular: { zh: "新闻", en: "News Article", ja: "ニュース記事" },
    plural: { zh: "新闻", en: "News", ja: "ニュース" },
  },
  access: {
    read: ({ req }) => {
      if (req.user) return true;
      return { _status: { equals: "published" } };
    },
  },
  admin: {
    group: { zh: "运营与服务", en: "Operations & Services", ja: "運営とサービス" },
    components: {
      edit: {
        PublishButton: "./src/payload/admin/PublishControls#PublishControls",
        UnpublishButton: false,
      },
    },
    defaultColumns: ["title", "category", "wechatUrl", "publishDate", "_status"],
    preview: (doc, { locale }) => {
      const secret = process.env.PREVIEW_SECRET;
      const slug = String((doc as any)?.slug ?? "").trim();
      const resolvedLocale = ["zh", "en", "ja"].includes(String(locale))
        ? String(locale)
        : "zh";
      const base = getPublicServerUrl();

      if (!secret || !slug || !base) return null;

      const url = new URL("/api/preview", base);
      url.searchParams.set("secret", secret);
      url.searchParams.set("collection", "news");
      url.searchParams.set("slug", slug);
      url.searchParams.set("locale", resolvedLocale);
      return url.toString();
    },
    useAsTitle: "title",
  },
  versions: {
    drafts: true,
  },
  fields: [
    {
      name: "title",
      type: "text",
      localized: true,
      required: true,
      label: { zh: "标题", en: "Title", ja: "タイトル" },
    },
    {
      name: "slug",
      type: "text",
      required: false,
      unique: true,
      index: true,
      validate: (value, { siblingData, data }) => {
        if (isValidNewsSlug(value)) return true;
        // 公众号跳转卡片留空时由 beforeValidate 在服务端自动生成，表单校验需放行。
        const isBlank = typeof value !== "string" || value.trim() === "";
        if (
          isBlank &&
          isWeChatArticleUrl(resolveSiblingValue(siblingData, data, "wechatUrl"))
        ) {
          return true;
        }
        return "Slug must use lowercase letters, numbers, and single hyphens only.";
      },
      hooks: {
        beforeValidate: [
          ({ value, data, siblingData }) => {
            if (typeof value === "string" && value.trim()) return value;
            if (
              !isWeChatArticleUrl(
                resolveSiblingValue(siblingData, data, "wechatUrl"),
              )
            ) {
              return value;
            }

            const publishDate = resolveSiblingValue(
              siblingData,
              data,
              "publishDate",
            );
            const date = new Date(
              typeof publishDate === "string" || publishDate instanceof Date
                ? publishDate
                : Date.now(),
            );
            const random = crypto.randomUUID().replace(/-/g, "").slice(0, 6);

            return buildWeChatSlug(date, random);
          },
        ],
      },
      label: { zh: "标识", en: "Slug", ja: "スラッグ" },
      admin: {
        description: {
          zh: "仅使用小写英文字母、数字和连字符，例如 company-launch-2026。公众号跳转卡片可留空，保存时会自动生成 wechat-YYYYMMDD-xxxxxx 形式的标识。",
          en: "Use lowercase letters, numbers, and hyphens only, for example company-launch-2026. WeChat link cards may leave this blank; the slug is generated automatically as wechat-YYYYMMDD-xxxxxx.",
          ja: "小文字英字、数字、ハイフンのみ使用してください（例：company-launch-2026）。WeChatリンクカードでは空のままで構いません。保存時に wechat-YYYYMMDD-xxxxxx 形式で自動生成されます。",
        },
      },
    },
    {
      name: "wechatUrl",
      type: "text",
      hooks: {
        beforeChange: [
          ({ value }) => {
            if (typeof value !== "string") return null;
            const trimmed = value.trim();
            return trimmed === "" ? null : trimmed;
          },
        ],
      },
      validate: (value) =>
        value === null ||
        value === undefined ||
        value === "" ||
        isWeChatArticleUrl(value) ||
        "WeChat article URL must be an https link on https://mp.weixin.qq.com/.",
      label: {
        zh: "公众号文章链接",
        en: "WeChat article URL",
        ja: "WeChat記事URL",
      },
      admin: {
        description: {
          zh: "填写后，该新闻在官网显示为跳转卡片，点击打开公众号原文；仅在中文站显示，正文可留空。必须以 https://mp.weixin.qq.com/ 开头。",
          en: "When filled in, this news item is shown on the website as a link card that opens the original WeChat article. It appears on the Chinese site only, and the content body may stay empty. The URL must start with https://mp.weixin.qq.com/.",
          ja: "入力すると、このニュースはWebサイト上でWeChat原文を開くリンクカードとして表示されます。中国語サイトのみに表示され、本文は空欄のままで構いません。URLは https://mp.weixin.qq.com/ で始まる必要があります。",
        },
      },
    },
    {
      name: "category",
      type: "select",
      required: true,
      index: true,
      label: { zh: "分类", en: "Category", ja: "カテゴリ" },
      options: [
        {
          value: "company",
          label: { zh: "公司动态", en: "Company News", ja: "企業ニュース" },
        },
        {
          value: "industry",
          label: { zh: "行业动态", en: "Industry News", ja: "業界ニュース" },
        },
        {
          value: "media",
          label: { zh: "媒体报道", en: "Media Coverage", ja: "メディア掲載" },
        },
      ],
    },
    {
      name: "coverImage",
      type: "upload",
      relationTo: "media",
      label: { zh: "封面图", en: "Cover Image", ja: "カバー画像" },
    },
    {
      name: "summary",
      type: "textarea",
      localized: true,
      label: { zh: "摘要", en: "Summary", ja: "概要" },
    },
    {
      name: "content",
      type: "richText",
      localized: true,
      required: false,
      validate: (value, { siblingData, data }) => {
        const wechatUrl = resolveSiblingValue(siblingData, data, "wechatUrl");
        if (isWeChatArticleUrl(wechatUrl)) return true;
        return (
          hasRichTextContent(value) ||
          "Content is required unless a WeChat article URL is set."
        );
      },
      label: { zh: "正文", en: "Content", ja: "本文" },
    },
    {
      name: "publishDate",
      type: "date",
      required: true,
      index: true,
      label: { zh: "发布日期", en: "Publish Date", ja: "公開日" },
      admin: {
        date: { pickerAppearance: "dayAndTime" },
      },
    },
    {
      name: "seo",
      type: "group",
      label: { zh: "搜索引擎优化", en: "SEO", ja: "SEO" },
      fields: [
        {
          name: "title",
          type: "text",
          localized: true,
          label: { zh: "SEO 标题", en: "SEO Title", ja: "SEOタイトル" },
        },
        {
          name: "description",
          type: "textarea",
          localized: true,
          label: { zh: "SEO 描述", en: "SEO Description", ja: "SEO説明" },
        },
        {
          name: "image",
          type: "upload",
          relationTo: "media",
          label: { zh: "SEO 图片", en: "SEO Image", ja: "SEO画像" },
        },
      ],
    },
  ],
};
