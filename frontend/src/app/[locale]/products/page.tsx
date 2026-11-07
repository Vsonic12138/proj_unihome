import PageIntro from "@/components/Common/PageIntro";
import ProductsFAQ from "@/components/Products/FAQ";
import {
  tryGetPageBySlug,
  tryGetPayloadClient,
  tryGetProductsCatalog,
  tryGetFAQs,
  toPayloadLocale,
} from "@/lib/payload";
import { buildAlternates } from "@/lib/seo";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { draftMode } from "next/headers";
import { unstable_noStore as noStore } from "next/cache";
import BlockRenderer from "@/components/payload/BlockRenderer";
import { countCatalogProducts, formatProductCountCopy } from "@/lib/productCopy";

export const dynamic = "force-dynamic";

type PageParams = {
  params: Promise<{ locale: string }>;
};

export async function generateMetadata({
  params,
}: PageParams): Promise<Metadata> {
  const { locale } = await params;
  const isPreview = (await draftMode()).isEnabled;
  if (isPreview) noStore();

  const payload = await tryGetPayloadClient();
  const payloadLocale = toPayloadLocale(locale);
  if (!payload) return {};

  const page = await tryGetPageBySlug({
    payload,
    locale: payloadLocale,
    slug: "products",
    depth: 1,
    draft: isPreview,
  });
  if (!page) return {};
  const title = page.seo?.title ?? page.title;
  const catalog = await tryGetProductsCatalog({ payload, locale: payloadLocale });
  const description = formatProductCountCopy(
    page.seo?.description ?? "",
    countCatalogProducts(catalog),
  );

  return {
    title: title ?? undefined,
    description: description ?? undefined,
    alternates: buildAlternates({ locale, pathSuffix: "/products" }),
  };
}

const ProductsPage = async ({ params }: PageParams) => {
  const { locale } = await params;
  const isPreview = (await draftMode()).isEnabled;
  if (isPreview) noStore();

  const payload = await tryGetPayloadClient();
  const payloadLocale = toPayloadLocale(locale);

  const t = await getTranslations({ locale, namespace: "products" });
  const faqData = t.raw("faq");

  const faqItems = await tryGetFAQs({
    payload,
    locale: payloadLocale,
  });

  if (!payload) return notFound();
  const [page, catalog] = await Promise.all([
    tryGetPageBySlug({
      payload,
      locale: payloadLocale,
      slug: "products",
      depth: 3,
      draft: isPreview,
    }),
    tryGetProductsCatalog({ payload, locale: payloadLocale }),
  ]);
  if (!page?.title) return notFound();

  const introTitle = (page as any)?.intro?.title ?? page.title;
  const introDescription = formatProductCountCopy(
    (page as any)?.intro?.description ?? page.seo?.description ?? "",
    countCatalogProducts(catalog),
  );

  return (
    <>
      <PageIntro
        title={introTitle}
        description={introDescription}
      />
      {Array.isArray((page as any)?.blocks) ? (
        <BlockRenderer locale={locale} blocks={(page as any).blocks} productsCatalog={catalog} />
      ) : null}
      {faqItems && faqItems.length > 0 && (
        <ProductsFAQ copy={{ title: faqData.title ?? "常见问题", items: faqItems }} />
      )}
    </>
  );
};

export default ProductsPage;
