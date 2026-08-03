import PageIntro from "@/components/Common/PageIntro";
import BlockRenderer from "@/components/payload/BlockRenderer";
import { notFound } from "next/navigation";
import {
  tryGetPageBySlug,
  tryGetPayloadClient,
  toPayloadLocale,
} from "@/lib/payload";
import { buildAlternates } from "@/lib/seo";
import { getTranslations } from "next-intl/server";
import type { Metadata } from "next";
import { draftMode } from "next/headers";
import { unstable_noStore as noStore } from "next/cache";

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
    slug: "developers",
    depth: 1,
    draft: isPreview,
  });
  if (!page) return {};
  const title = page.seo?.title ?? page.title;
  const description = page.seo?.description;

  return {
    title: title ? `${title} | Startup` : undefined,
    description: description ?? undefined,
    alternates: buildAlternates({ locale, pathSuffix: "/developers" }),
  };
}

const DeveloperServicesPage = async ({ params }: PageParams) => {
  const { locale } = await params;
  const isPreview = (await draftMode()).isEnabled;
  if (isPreview) noStore();

  const payload = await tryGetPayloadClient();
  const payloadLocale = toPayloadLocale(locale);
  if (!payload) return notFound();

  const page = await tryGetPageBySlug({
    payload,
    locale: payloadLocale,
    slug: "developers",
    depth: 2,
    draft: isPreview,
  });
  if (!page?.title || !page?.seo?.description) return notFound();

  const t = await getTranslations({ locale, namespace: "pages" });
  const documentationCenter = {
    label: t("developerServices.documentationCenter.label"),
    newTabLabel: t("developerServices.documentationCenter.newTabLabel"),
  };
  return (
    <>
      <PageIntro
        title={page.title}
        description={page.seo.description}
      />
      <div className="container -mt-4 pb-8 md:-mt-8 md:pb-12">
        <a
          href="https://developer.unitc.cn"
          target="_blank"
          rel="noopener noreferrer"
          aria-label={documentationCenter.newTabLabel}
          className="inline-flex items-center justify-center rounded-md bg-primary px-6 py-3 text-base font-medium text-white transition-colors hover:bg-primary/90"
        >
          {documentationCenter.label}
        </a>
      </div>
      {Array.isArray((page as any).blocks) ? (
        <BlockRenderer locale={locale} blocks={(page as any).blocks} />
      ) : null}
    </>
  );
};

export default DeveloperServicesPage;
