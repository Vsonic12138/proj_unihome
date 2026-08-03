import "dotenv/config";

import { getPayload } from "payload";

import config from "../../../../payload.config";
import type { Footer, Navigation } from "../../../../src/payload-types";

const LOCALES = ["zh", "en", "ja"] as const;
type Locale = (typeof LOCALES)[number];
type NavigationItem = Navigation["items"][number];
type FooterSection = NonNullable<Footer["sections"]>[number];

const DOCUMENTATION_URL = "https://developer.unitc.cn";

const DOCUMENTATION_LABELS: Record<Locale, string> = {
  zh: "文档中心",
  en: "Documentation",
  ja: "ドキュメントセンター",
};

/**
 * 将导航/页脚中指向旧知识库的链接替换为文档中心外链。
 * 链接已是文档中心 URL 的项保持不变，因此重复执行无副作用。
 * 页面发布状态（developers 发布、developers-knowledge-base 下线）不在本脚本处理，
 * 由 Payload Admin 人工操作完成（见 docs/production-cms-patch-flow.md）。
 */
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
    }

    // eslint-disable-next-line no-console
    console.log("[migrate] documentation center links synced (navigation/footer)");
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
