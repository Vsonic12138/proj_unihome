import "dotenv/config";

import { getPayload } from "payload";

import config from "../../../../payload.config";
import type { Footer, Navigation } from "../../../../src/payload-types";

const LOCALES = ["zh", "en", "ja"] as const;
type Locale = (typeof LOCALES)[number];
type NavigationItem = Navigation["items"][number];
type FooterSection = NonNullable<Footer["sections"]>[number];

const DOCUMENTATION_URL = "https://developer.unitc.cn";
const RETIRED_PAGE_SLUG = "developers-knowledge-base";
const DEVELOPER_PAGE_SLUG = "developers";

const DOCUMENTATION_LABELS: Record<Locale, string> = {
  zh: "文档中心",
  en: "Documentation",
  ja: "ドキュメントセンター",
};

function replaceDocumentationLink(
  items: NavigationItem[] | null | undefined,
  locale: Locale,
): NavigationItem[] {
  return (items ?? []).map((item) => ({
    ...item,
    ...(item.href === "/developers/knowledge-base"
      ? { label: DOCUMENTATION_LABELS[locale], href: DOCUMENTATION_URL }
      : {}),
    ...(item.children
      ? { children: replaceDocumentationLink(item.children, locale) }
      : {}),
  }));
}

function replaceFooterDocumentationLink(
  sections: FooterSection[] | null | undefined,
  locale: Locale,
): FooterSection[] {
  return (sections ?? []).map((section) => ({
    ...section,
    links: (section.links ?? []).map((link) =>
      link.href === "/developers/knowledge-base"
        ? { ...link, label: DOCUMENTATION_LABELS[locale], href: DOCUMENTATION_URL }
        : link,
    ),
  }));
}

async function main() {
  const payload = await getPayload({ config });

  try {
    const retiredPages = await payload.find({
      collection: "pages",
      where: { slug: { equals: RETIRED_PAGE_SLUG } },
      draft: true,
      overrideAccess: true,
      limit: 1,
    });
    const retiredPage = retiredPages.docs[0];
    const developerPages = await payload.find({
      collection: "pages",
      where: { slug: { equals: DEVELOPER_PAGE_SLUG } },
      draft: true,
      overrideAccess: true,
      limit: 1,
    });
    const developerPage = developerPages.docs[0];

    for (const locale of LOCALES) {
      const navigation = await payload.findGlobal({
        slug: "navigation",
        locale,
        depth: 0,
        overrideAccess: true,
      });
      await payload.updateGlobal({
        slug: "navigation",
        locale,
        overrideAccess: true,
        data: {
          items: replaceDocumentationLink(navigation.items, locale),
        },
      });

      const footer = await payload.findGlobal({
        slug: "footer",
        locale,
        depth: 0,
        overrideAccess: true,
      });
      await payload.updateGlobal({
        slug: "footer",
        locale,
        overrideAccess: true,
        data: {
          sections: replaceFooterDocumentationLink(footer.sections, locale),
        },
      });

      if (retiredPage) {
        await payload.update({
          collection: "pages",
          id: retiredPage.id,
          locale,
          draft: false,
          overrideAccess: true,
          data: {
            _status: "draft",
          },
        });
      }

      if (developerPage) {
        await payload.update({
          collection: "pages",
          id: developerPage.id,
          locale,
          draft: false,
          overrideAccess: true,
          data: {
            _status: "published",
          },
        });
      }
    }

    // eslint-disable-next-line no-console
    console.log(
      `[migrate] ${retiredPage ? "retired" : "did not find"} ${RETIRED_PAGE_SLUG}; ${developerPage ? "published" : "did not find"} ${DEVELOPER_PAGE_SLUG}; updated documentation links`,
    );
  } finally {
    await Promise.race([
      payload.db.destroy?.(),
      new Promise((resolve) => setTimeout(resolve, 3000)),
    ]);
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    // eslint-disable-next-line no-console
    console.error(error);
    process.exit(1);
  });
