import fs from "node:fs/promises";
import path from "node:path";
import type { Payload } from "payload";
import { lexicalFromPlainText } from "./lexical";

const locales = ["zh", "en", "ja"] as const;
const legacyAnswer = /产品有\s*3\s*款|Three\s+products|次の\s*3\s*つ|製品は\s*3\s*種類|RAI[-‑]Q2/i;

function textOf(value: unknown): string {
  if (!value || typeof value !== "object") return "";
  const node = value as { text?: string; children?: unknown[]; root?: unknown };
  return [node.text ?? "", textOf(node.root), ...(node.children ?? []).map(textOf)]
    .join(" ");
}

export async function repairProductFAQCopy(
  payload: Pick<Payload, "find" | "update">,
  apply = false,
) {
  // Plan all locales first; locale fallback must not overwrite translations.
  const changes = [];
  for (const locale of locales) {
    const messages = JSON.parse(await fs.readFile(
      path.resolve("messages", locale, "products.json"), "utf8",
    ));
    const copy = messages.products.faq.items[2];
    const result = await payload.find({
      collection: "faq",
      locale,
      fallbackLocale: false,
      where: { question: { equals: copy.q } },
      limit: 2,
      depth: 1,
      overrideAccess: true,
    });
    if (result.docs.length > 1) throw new Error(`Duplicate LLM FAQ in ${locale}`);
    const faq = result.docs[0];
    if (!faq) continue;
    const product = (faq.product ?? []).filter((item) =>
      typeof item !== "object" || item.slug !== "rai-q2",
    ).map((item) => typeof item === "object" ? item.id : item);
    const hasOldProduct = product.length !== (faq.product ?? []).length;
    const hasOldAnswer = legacyAnswer.test(textOf(faq.answer));
    if (!hasOldAnswer && !hasOldProduct) continue;
    changes.push({
      id: faq.id,
      locale,
      data: {
        ...(hasOldAnswer ? { answer: lexicalFromPlainText(copy.a) } : {}),
        ...(hasOldProduct ? { product } : {}),
      },
    });
  }
  for (const change of changes) {
    console.log(`[product-faq] ${apply ? "apply" : "dry-run"}: ${change.locale}, FAQ ${change.id}`);
    if (apply) await payload.update({
      collection: "faq",
      ...change,
      overrideAccess: true,
    });
  }
  return changes.length;
}
