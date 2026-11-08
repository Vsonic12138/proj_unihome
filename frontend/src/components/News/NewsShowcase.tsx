import Link from "next/link";

import SectionTitle from "@/components/Common/SectionTitle";
import { NewsCard } from "@/components/News/NewsCard";
import type { NewsCategory, NewsListItem } from "@/lib/news";

type NewsShowcaseProps = {
  locale: string;
  title: string;
  description?: string | null;
  items: NewsListItem[];
  copy: {
    readMore: string;
    readOriginal: string;
    wechatLabel: string;
    categoryLabels: Record<NewsCategory, string>;
  };
  viewAll?: { href: string; label: string };
};

export function NewsShowcase({
  locale,
  title,
  description,
  items,
  copy,
  viewAll,
}: NewsShowcaseProps) {
  if (items.length === 0) return null;

  return (
    <section id="news" className="py-16 md:py-20 lg:py-28">
      <div className="container">
        <SectionTitle
          title={title}
          paragraph={description ?? ""}
          center
          mb="48px"
        />

        <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => (
            <NewsCard
              key={item.id}
              locale={locale}
              item={item}
              categoryLabel={copy.categoryLabels[item.category]}
              readMore={copy.readMore}
              readOriginal={copy.readOriginal}
              wechatLabel={copy.wechatLabel}
            />
          ))}
        </div>

        {viewAll ? (
          <div className="mt-12 flex justify-center">
            <Link
              href={viewAll.href}
              className="inline-flex items-center gap-2 rounded-full border border-primary px-6 py-3 text-sm font-semibold text-primary transition hover:bg-primary hover:text-white"
            >
              {viewAll.label}
              <svg
                className="h-4 w-4"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                aria-hidden
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M9 5l7 7-7 7"
                />
              </svg>
            </Link>
          </div>
        ) : null}
      </div>
    </section>
  );
}
