export type NewsCategory = "company" | "industry" | "media";

export type NewsListItem = {
  id: number | string;
  title: string;
  slug: string;
  category: NewsCategory;
  summary: string | null;
  publishDate: string | null;
  coverImage: {
    url: string;
    alt: string | null;
  } | null;
  externalUrl: string | null;
};

export const NEWS_LIST_PAGE_SIZE = 9;
export const NEWS_LIST_PATH_SUFFIX = "/news";
export const NEWS_LIST_MAX_PAGE = 1000;
export const WECHAT_ARTICLE_URL_PREFIX = "https://mp.weixin.qq.com/";

const WECHAT_ARTICLE_HOST = "mp.weixin.qq.com";
const WECHAT_SLUG_DATE_FORMATTER = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Shanghai",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

export type NewsCategoryTranslationKey =
  | "category.company"
  | "category.industry"
  | "category.media"
  | "category.generic";

const NEWS_CATEGORIES = ["company", "industry", "media"] as const;
const NEWS_SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

type NewsShowcaseBlockLike = Record<string, unknown> & {
  blockType?: string;
};

export function upsertNewsShowcaseBlock(
  blocks: unknown,
  copy: { title: string; description: string; limit?: number },
): NewsShowcaseBlockLike[] {
  const current = Array.isArray(blocks)
    ? (blocks.filter(
        (block): block is NewsShowcaseBlockLike =>
          Boolean(block) && typeof block === "object",
      ) as NewsShowcaseBlockLike[])
    : [];
  const existing = current.find(
    (block) => block.blockType === "newsShowcase",
  );
  const next = current.filter(
    (block) => block.blockType !== "newsShowcase",
  );
  const showcase: NewsShowcaseBlockLike = {
    ...existing,
    blockType: "newsShowcase",
    title: copy.title,
    description: copy.description,
    limit: clampNewsShowcaseLimit(copy.limit ?? existing?.limit),
  };

  let insertIndex = -1;
  for (let index = 0; index < next.length; index++) {
    if (
      next[index].blockType === "features" ||
      next[index].blockType === "productsCatalog"
    ) {
      insertIndex = index + 1;
    }
  }
  if (insertIndex < 0) {
    const aboutIndex = next.findIndex((block) => block.blockType === "about");
    insertIndex = aboutIndex >= 0 ? aboutIndex : next.length;
  }

  next.splice(insertIndex, 0, showcase);
  return next;
}

export function isValidNewsSlug(value: unknown): value is string {
  return typeof value === "string" && NEWS_SLUG_PATTERN.test(value);
}

export function getNewsPathSuffix(slug: string): string {
  return `/news/${encodeURIComponent(slug)}`;
}

export function buildNewsDetailPath(locale: string, slug: string): string {
  const resolvedLocale = locale === "en" || locale === "ja" ? locale : "zh";
  return `/${resolvedLocale}${getNewsPathSuffix(slug)}`;
}

export function parseNewsPageParam(value: unknown): number {
  const raw = Array.isArray(value) ? value[0] : value;
  const parsed =
    typeof raw === "number"
      ? raw
      : typeof raw === "string"
        ? Number(raw.trim())
        : Number.NaN;

  if (!Number.isFinite(parsed) || parsed < 1) return 1;
  // Out-of-range pages resolve to a 404 instead of an oversized DB offset.
  return Math.min(Math.floor(parsed), NEWS_LIST_MAX_PAGE + 1);
}

export function parseNewsCategoryParam(value: unknown): NewsCategory | null {
  const raw = Array.isArray(value) ? value[0] : value;
  return isNewsCategory(raw) ? raw : null;
}

export function buildNewsListPath(
  locale: string,
  options?: { page?: number; category?: NewsCategory | null },
): string {
  const resolvedLocale = locale === "en" || locale === "ja" ? locale : "zh";
  const category = options?.category ?? null;
  const page = options?.page ?? 1;
  const params = new URLSearchParams();

  if (category) params.set("category", category);
  if (page !== 1) params.set("page", String(page));

  const query = params.toString();
  return `/${resolvedLocale}${NEWS_LIST_PATH_SUFFIX}${query ? `?${query}` : ""}`;
}

/**
 * Returns the trimmed WeChat article URL when it is a plain https link on
 * `mp.weixin.qq.com`; anything else (including empty input) returns null.
 */
export function normalizeWeChatArticleUrl(value: unknown): string | null {
  if (typeof value !== "string") return null;

  const trimmed = value.trim();
  if (!trimmed) return null;
  if (/\s/.test(trimmed)) return null;

  try {
    const url = new URL(trimmed);
    if (url.protocol !== "https:") return null;
    if (url.hostname !== WECHAT_ARTICLE_HOST) return null;
    return trimmed;
  } catch {
    return null;
  }
}

export function isWeChatArticleUrl(value: unknown): value is string {
  return normalizeWeChatArticleUrl(value) !== null;
}

/**
 * WeChat link-out cards are a zh-site feature only; unknown locales resolve to
 * zh, matching `buildNewsDetailPath`.
 */
export function isWeChatNewsVisibleInLocale(locale: string): boolean {
  return locale !== "en" && locale !== "ja";
}

/**
 * Builds a stable slug for a WeChat link-out card: `wechat-YYYYMMDD-<random>`
 * where the date follows the Asia/Shanghai calendar day.
 */
export function buildWeChatSlug(date: Date, random: string): string {
  const parsed = date instanceof Date ? date : new Date(date as any);
  const valid = !Number.isNaN(parsed.getTime()) ? parsed : new Date();
  const day = WECHAT_SLUG_DATE_FORMATTER.format(valid).replace(/-/g, "");
  const suffix = String(random ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");

  return `wechat-${day}-${suffix || "0"}`;
}

function hasMeaningfulRichTextNode(node: unknown): boolean {
  if (!node || typeof node !== "object") return false;

  const record = node as Record<string, unknown>;
  if (typeof record.text === "string" && record.text.trim()) return true;

  const type = typeof record.type === "string" ? record.type : "";
  const isWrapperNode =
    !type ||
    type === "root" ||
    type === "paragraph" ||
    type === "text" ||
    type === "linebreak" ||
    type === "tab";
  if (!isWrapperNode) return true;

  const children = record.children;
  return Array.isArray(children) && children.some(hasMeaningfulRichTextNode);
}

/**
 * True when a Lexical value carries visible content: a paragraph with real text
 * or any non-text block such as an upload or list.
 */
export function hasRichTextContent(value: unknown): boolean {
  if (!value || typeof value !== "object") return false;

  const root = (value as { root?: unknown }).root;
  if (!root || typeof root !== "object") return false;

  const children = (root as { children?: unknown }).children;
  return (
    Array.isArray(children) && children.some(hasMeaningfulRichTextNode)
  );
}

/**
 * Payload `where` for public news queries: always published, optionally limited
 * by category/slug, and hiding WeChat link-out cards outside the zh site.
 */
export function buildPublicNewsWhere(args: {
  locale: string;
  category?: NewsCategory | null;
  slug?: string;
}): Record<string, unknown> {
  const { locale, category = null, slug } = args;
  const conditions: Record<string, unknown>[] = [
    { _status: { equals: "published" } },
  ];

  if (category) conditions.push({ category: { equals: category } });
  if (slug) conditions.push({ slug: { equals: slug } });
  if (!isWeChatNewsVisibleInLocale(locale)) {
    conditions.push({
      or: [{ wechatUrl: { exists: false } }, { wechatUrl: { equals: "" } }],
    });
  }

  return conditions.length === 1 ? conditions[0] : { and: conditions };
}

export function clampNewsShowcaseLimit(value: unknown): number {
  const parsed =
    typeof value === "number"
      ? value
      : typeof value === "string"
        ? Number(value)
        : Number.NaN;

  if (!Number.isFinite(parsed) || parsed < 1) return 3;
  return Math.min(Math.floor(parsed), 6);
}

export function isNewsCategory(value: unknown): value is NewsCategory {
  return NEWS_CATEGORIES.includes(value as NewsCategory);
}

export function getNewsCategoryTranslationKey(
  category: unknown,
): NewsCategoryTranslationKey {
  return isNewsCategory(category)
    ? (`category.${category}` as NewsCategoryTranslationKey)
    : "category.generic";
}

export function formatNewsDate(
  value: string | Date | null | undefined,
  locale: string,
): string {
  if (!value) return "";

  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "";

  const dateLocale =
    locale === "en" ? "en-US" : locale === "ja" ? "ja-JP" : "zh-CN";

  return new Intl.DateTimeFormat(dateLocale, {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "Asia/Shanghai",
  }).format(date);
}

export function buildPublishedNewsWhere(extra?: Record<string, unknown>) {
  const published = { _status: { equals: "published" } };
  return extra && Object.keys(extra).length > 0
    ? { and: [extra, published] }
    : published;
}

function resolveNewsCoverURL(value: unknown): string | null {
  if (typeof value === "string") return value;
  if (!value || typeof value !== "object") return null;

  const media = value as {
    url?: unknown;
    sizes?: Record<string, { url?: unknown } | undefined>;
  };
  if (typeof media.url === "string" && media.url) return media.url;

  for (const size of ["hero", "card", "thumbnail"]) {
    const url = media.sizes?.[size]?.url;
    if (typeof url === "string" && url) return url;
  }
  return null;
}

export function normalizeNewsListItem(doc: unknown): NewsListItem | null {
  if (!doc || typeof doc !== "object") return null;

  const value = doc as Record<string, any>;
  const title = typeof value.title === "string" ? value.title.trim() : "";
  const slug = typeof value.slug === "string" ? value.slug.trim() : "";
  const id = value.id;

  if (!title || !slug || (typeof id !== "number" && typeof id !== "string")) {
    return null;
  }

  const coverURL = resolveNewsCoverURL(value.coverImage);
  const coverAlt =
    value.coverImage &&
    typeof value.coverImage === "object" &&
    typeof value.coverImage.alt === "string"
      ? value.coverImage.alt
      : null;

  return {
    id,
    title,
    slug,
    category: isNewsCategory(value.category) ? value.category : "company",
    summary: typeof value.summary === "string" ? value.summary : null,
    publishDate:
      typeof value.publishDate === "string" ? value.publishDate : null,
    coverImage: coverURL ? { url: coverURL, alt: coverAlt } : null,
    externalUrl: normalizeWeChatArticleUrl(value.wechatUrl),
  };
}
