import Image from "next/image";
import Link from "next/link";

import {
  buildNewsDetailPath,
  formatNewsDate,
  type NewsListItem,
} from "@/lib/news";

type NewsCardProps = {
  locale: string;
  item: NewsListItem;
  categoryLabel: string;
  readMore: string;
  readOriginal: string;
  wechatLabel: string;
};

const CARD_CLASSES =
  "group dark:bg-gray-dark/80 flex h-full flex-col overflow-hidden rounded-2xl border border-black/5 bg-white shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-lg dark:border-white/10";

export function NewsCard({
  locale,
  item,
  categoryLabel,
  readMore,
  readOriginal,
  wechatLabel,
}: NewsCardProps) {
  const href = buildNewsDetailPath(locale, item.slug);
  const date = formatNewsDate(item.publishDate, locale);
  const isExternal = Boolean(item.externalUrl);

  const body = (
    <>
      <div className="dark:bg-dark-3 relative aspect-[16/9] overflow-hidden bg-gray-100">
        {item.coverImage ? (
          <Image
            src={item.coverImage.url}
            alt={item.coverImage.alt ?? item.title}
            fill
            className="object-cover transition duration-500 group-hover:scale-105"
            sizes="(max-width: 768px) 100vw, (max-width: 1024px) 50vw, 33vw"
          />
        ) : (
          <div className="from-primary/20 via-primary/5 absolute inset-0 bg-gradient-to-br to-transparent">
            <div className="absolute inset-0 flex items-center justify-center">
              <span className="text-primary dark:bg-dark/70 rounded-full bg-white/80 px-3 py-1 text-xs font-semibold shadow-sm backdrop-blur-sm dark:text-white">
                {categoryLabel}
              </span>
            </div>
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col p-6">
        <div className="mb-3 flex flex-wrap items-center gap-2 text-sm">
          <span className="bg-primary/10 text-primary dark:bg-primary/20 rounded-full px-3 py-1 text-xs font-medium">
            {categoryLabel}
          </span>
          {isExternal ? (
            <span className="rounded-full bg-[#07C160]/10 px-3 py-1 text-xs font-medium text-[#07C160]">
              {wechatLabel}
            </span>
          ) : null}
          {date ? (
            <time
              dateTime={item.publishDate ?? undefined}
              className="text-body-color dark:text-white/60"
            >
              {date}
            </time>
          ) : null}
        </div>

        <h3 className="text-dark group-hover:text-primary dark:group-hover:text-primary mb-3 text-lg leading-snug font-semibold transition-colors dark:text-white">
          {item.title}
        </h3>

        {item.summary ? (
          <p className="text-body-color mb-5 line-clamp-2 flex-1 text-sm leading-relaxed dark:text-white/70">
            {item.summary}
          </p>
        ) : (
          <div className="mb-5 flex-1" />
        )}

        <span className="bg-primary group-hover:bg-primary/90 mt-auto inline-flex w-fit items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold text-white transition-colors">
          {isExternal ? readOriginal : readMore}
          {isExternal ? (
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
                d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"
              />
            </svg>
          ) : (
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
          )}
        </span>
      </div>
    </>
  );

  if (item.externalUrl) {
    return (
      <a
        href={item.externalUrl}
        target="_blank"
        rel="noopener noreferrer"
        className={CARD_CLASSES}
      >
        {body}
      </a>
    );
  }

  return (
    <Link href={href} className={CARD_CLASSES}>
      {body}
    </Link>
  );
}
