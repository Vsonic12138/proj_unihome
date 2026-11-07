type Catalog = { series: Array<{ items: Array<{ slug: string }> }> };

export function countCatalogProducts(catalog: Catalog): number {
  return new Set(catalog.series.flatMap((series) => series.items.map((p) => p.slug)))
    .size;
}

// Resolve new CMS placeholders and legacy seeded counts without rewriting
// unrelated technical specifications or operators' custom copy.
export function formatProductCountCopy(copy: string, count: number): string {
  return copy
    .replaceAll("{count}", String(count))
    .replace(/\d+\s*(款核心产品|つのコア製品)/g, `${count}$1`)
    .replace(
      /\b(?:\d+|seven|eight)\s+(core product(?: lines|s)?)/gi,
      (_, phrase: string) => `${count} ${phrase.replace(/product lines/i, "products")}`,
    );
}
