import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";

import PageIntro from "@/components/Common/PageIntro";
import { NewsCard } from "@/components/News/NewsCard";
import {
  NEWS_LIST_MAX_PAGE,
  NEWS_LIST_PATH_SUFFIX,
  buildNewsListPath,
  parseNewsCategoryParam,
  parseNewsPageParam,
  type NewsCategory,
} from "@/lib/news";
import {
  toPayloadLocale,
  tryGetNewsPage,
  tryGetPayloadClient,
} from "@/lib/payload";
import { buildAlternates } from "@/lib/seo";

export const dynamic = "force-dynamic";

type NewsListPageProps = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{
    page?: string | string[];
    category?: string | string[];
  }>;
};

const FILTER_CATEGORIES: NewsCategory[] = ["company", "industry", "media"];

export async function generateMetadata({
  params,
}: NewsListPageProps): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "news" });

  return {
    title: t("list.title"),
    description: t("list.description"),
    alternates: buildAlternates({
      locale,
      pathSuffix: NEWS_LIST_PATH_SUFFIX,
    }),
  };
}

export default async function NewsListPage({
  params,
  searchParams,
}: NewsListPageProps) {
  const { locale } = await params;
  const query = await searchParams;
  const t = await getTranslations({ locale, namespace: "news" });

  const payload = await tryGetPayloadClient();
  if (!payload) notFound();

  const page = parseNewsPageParam(query.page);
  const category = parseNewsCategoryParam(query.category);
  if (page > NEWS_LIST_MAX_PAGE) notFound();

  const { items, totalPages, totalDocs } = await tryGetNewsPage({
    payload,
    locale: toPayloadLocale(locale),
    page,
    category,
  });

  if (page > totalPages && totalDocs > 0) notFound();

  const categoryLabels: Record<NewsCategory, string> = {
    company: t("category.company"),
    industry: t("category.industry"),
    media: t("category.media"),
  };
  const filters: Array<{ category: NewsCategory | null; label: string }> = [
    { category: null, label: t("list.all") },
    ...FILTER_CATEGORIES.map((value) => ({
      category: value,
      label: categoryLabels[value],
    })),
  ];

  return (
    <>
      <PageIntro title={t("list.title")} description={t("list.description")} />

      <section className="pb-16 md:pb-20 lg:pb-28">
        <div className="container">
          <nav
            aria-label={t("list.filterLabel")}
            className="mb-10 flex flex-wrap items-center justify-center gap-3"
          >
            {filters.map((filter) => {
              const isActive = filter.category === category;
              return (
                <Link
                  key={filter.category ?? "all"}
                  href={buildNewsListPath(locale, {
                    category: filter.category,
                  })}
                  aria-current={isActive ? "page" : undefined}
                  className={`rounded-full px-5 py-2 text-sm font-semibold transition ${
                    isActive
                      ? "bg-primary text-white"
                      : "bg-primary/10 text-primary hover:bg-primary/20"
                  }`}
                >
                  {filter.label}
                </Link>
              );
            })}
          </nav>

          {items.length > 0 ? (
            <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-3">
              {items.map((item) => (
                <NewsCard
                  key={item.id}
                  locale={locale}
                  item={item}
                  categoryLabel={categoryLabels[item.category]}
                  readMore={t("showcase.readMore")}
                  readOriginal={t("showcase.readOriginal")}
                  wechatLabel={t("source.wechat")}
                />
              ))}
            </div>
          ) : (
            <p className="text-body-color py-10 text-center text-base dark:text-white/60">
              {t("list.empty")}
            </p>
          )}

          {totalPages > 1 ? (
            <nav
              aria-label={t("list.paginationLabel")}
              className="mt-12 flex flex-wrap items-center justify-center gap-4"
            >
              {page > 1 ? (
                <Link
                  href={buildNewsListPath(locale, { page: page - 1, category })}
                  className="border-primary text-primary hover:bg-primary inline-flex items-center gap-2 rounded-full border px-5 py-2 text-sm font-semibold transition hover:text-white"
                >
                  {t("list.prev")}
                </Link>
              ) : (
                <span className="border-primary/40 text-primary/40 inline-flex cursor-not-allowed items-center gap-2 rounded-full border px-5 py-2 text-sm font-semibold opacity-60">
                  {t("list.prev")}
                </span>
              )}

              <span className="text-body-color text-sm font-medium dark:text-white/60">
                {t("list.pageStatus", { page, total: totalPages })}
              </span>

              {page < totalPages ? (
                <Link
                  href={buildNewsListPath(locale, { page: page + 1, category })}
                  className="border-primary text-primary hover:bg-primary inline-flex items-center gap-2 rounded-full border px-5 py-2 text-sm font-semibold transition hover:text-white"
                >
                  {t("list.next")}
                </Link>
              ) : (
                <span className="border-primary/40 text-primary/40 inline-flex cursor-not-allowed items-center gap-2 rounded-full border px-5 py-2 text-sm font-semibold opacity-60">
                  {t("list.next")}
                </span>
              )}
            </nav>
          ) : null}
        </div>
      </section>
    </>
  );
}
