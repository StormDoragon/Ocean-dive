import { discoveries } from "@/content/catalog";
import { categories } from "@/content/categories";
import type { CategorySlug } from "@/content/types";

type AnnualHub = {
  slug: string;
  year: number;
  categorySlug?: CategorySlug;
  kind: "all" | "category" | "new-species";
};

// The catalog ships with the release. Cache only its public route metadata,
// never request data. Building the index does not sort or mutate discoveries.
function buildAnnualIndex() {
  const years = new Map<number, { categories: Set<CategorySlug>; hasNewSpecies: boolean }>();
  for (const entry of discoveries) {
    let group = years.get(entry.year);
    if (!group) {
      group = { categories: new Set<CategorySlug>(), hasNewSpecies: false };
      years.set(entry.year, group);
    }
    group.categories.add(entry.categorySlug);
    if (entry.subtopic.toLowerCase().includes("new species")) group.hasNewSpecies = true;
  }

  const hubs: AnnualHub[] = [];
  for (const [year, group] of [...years].sort(([a], [b]) => b - a)) {
    hubs.push({ slug: `scientific-discoveries-${year}`, year, kind: "all" });
    if (group.hasNewSpecies) {
      hubs.push({ slug: `new-species-discovered-${year}`, year, kind: "new-species" });
    }
    for (const { slug } of categories) {
      if (group.categories.has(slug)) {
        hubs.push({ slug: `${slug}-discoveries-${year}`, year, categorySlug: slug, kind: "category" });
      }
    }
  }
  return { hubs, bySlug: new Map(hubs.map((hub) => [hub.slug, hub])) };
}

let index: ReturnType<typeof buildAnnualIndex> | undefined;
function annualIndex() {
  return (index ??= buildAnnualIndex());
}

export function getAnnualHubs(): readonly AnnualHub[] {
  return annualIndex().hubs;
}

export function resolveAnnual(slug: string): AnnualHub | null {
  // Unrelated top-level paths can miss even before the first archive request.
  if (!slug.includes("-discoveries-") && !slug.startsWith("new-species-discovered-")) return null;
  return annualIndex().bySlug.get(slug) ?? null;
}
