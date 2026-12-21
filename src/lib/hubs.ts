import { categories } from "@/content/categories";
import { getCategoryGuide } from "@/content/category-guides";
import { getAll } from "@/lib/discoveries";
import type { CategorySlug, Discovery } from "@/content/types";

export function slugify(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function canonicalTagSlug(tag: string): string {
  const slug = slugify(tag);
  return slug === "black-hole" ? "black-holes" : slug;
}

const sharedLocations: Record<string, string> = {
  "space-telescope-science-institute-baltimore": "Space Telescope Science Institute, Baltimore",
  "johns-hopkins-applied-physics-laboratory-laurel": "Johns Hopkins Applied Physics Laboratory, Laurel",
  "cern-meyrin": "CERN, Meyrin",
  "cern-antimatter-factory-meyrin": "CERN Antimatter Factory, Meyrin",
};

export function canonicalLocationSlug(name: string): string {
  const slug = slugify(name);
  if (/^space-telescope-science-institute-baltimore(?:-maryland(?:-usa)?)?(?:-.*-proxy)?$/.test(slug))
    return "space-telescope-science-institute-baltimore";
  if (/^johns-hopkins-applied-physics-laboratory-laurel(?:-maryland)?(?:-.*-proxy)?$/.test(slug))
    return "johns-hopkins-applied-physics-laboratory-laurel";
  if (/^cern-meyrin-campus(?:-.*-proxy)?$/.test(slug))
    return "cern-meyrin";
  if (slug === "cern-antimatter-factory-meyrin-experiment-site-proxy")
    return "cern-antimatter-factory-meyrin";
  return slug;
}

export function isLocationProxy(name: string): boolean {
  return /\bproxy\b|regional (?:(?:fossil|provenance) )?marker/i.test(name);
}

export function getDiscoveriesForSubtopic(
  categorySlug: CategorySlug,
  subtopicSlug: string,
): Discovery[] {
  return getAll().filter(
    (d) => d.categorySlug === categorySlug && slugify(d.subtopic) === subtopicSlug,
  );
}

export function getSubtopics(categorySlug: CategorySlug) {
  const category = categories.find((c) => c.slug === categorySlug);
  if (!category) return [];
  return category.subtopics
    .map((name) => ({ name, slug: slugify(name), discoveries: getDiscoveriesForSubtopic(categorySlug, slugify(name)) }))
    .filter((subtopic) => subtopic.discoveries.length > 0);
}

export function getYears(): number[] {
  return [...new Set(getAll().map((d) => d.year))].sort((a, b) => b - a);
}

/** Smaller archives stay accessible to readers, but are excluded from search. */
export const MIN_INDEXABLE_HUB_ENTRIES = 4;

export function isIndexableHubCount(count: number): boolean {
  return count >= MIN_INDEXABLE_HUB_ENTRIES;
}

export function isIndexableEntityHub(hub: { discoveries: Discovery[] }): boolean {
  return isIndexableHubCount(hub.discoveries.length);
}

export function getOrganizations() {
  const grouped = new Map<string, Discovery[]>();
  for (const discovery of getAll()) {
    const entries = grouped.get(discovery.discoveringOrg) ?? [];
    entries.push(discovery);
    grouped.set(discovery.discoveringOrg, entries);
  }
  return [...grouped.entries()]
    .map(([name, discoveries]) => ({ name, slug: slugify(name), discoveries }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export function getLocations() {
  const grouped = new Map<string, Discovery[]>();
  for (const discovery of getAll()) {
    const slug = canonicalLocationSlug(discovery.location.name);
    const entries = grouped.get(slug) ?? [];
    entries.push(discovery);
    grouped.set(slug, entries);
  }
  return [...grouped.entries()]
    .map(([slug, discoveries]) => ({
      name: sharedLocations[slug] ?? discoveries[0].location.name,
      slug,
      lat: discoveries[0].location.lat,
      lng: discoveries[0].location.lng,
      country: discoveries[0].location.country,
      discoveries,
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export function getTags() {
  const grouped = new Map<string, { name: string; slug: string; discoveries: Discovery[] }>();
  for (const discovery of getAll()) {
    for (const tag of discovery.tags) {
      const slug = canonicalTagSlug(tag);
      if (!slug) continue;
      const hub = grouped.get(slug) ?? { name: slug === "black-holes" ? "Black holes" : tag, slug, discoveries: [] };
      if (!hub.discoveries.includes(discovery)) hub.discoveries.push(discovery);
      grouped.set(slug, hub);
    }
  }
  return [...grouped.values()].sort((a, b) => a.name.localeCompare(b.name));
}

export function getCategoryContext(categorySlug: CategorySlug) {
  const category = categories.find((c) => c.slug === categorySlug);
  if (!category) return null;
  return {
    category,
    guide: getCategoryGuide(categorySlug),
    discoveries: getAll().filter((d) => d.categorySlug === categorySlug),
    subtopics: getSubtopics(categorySlug),
  };
}

export function getAnnualDiscoveries(year: number, categorySlug?: CategorySlug): Discovery[] {
  return getAll().filter((d) => d.year === year && (!categorySlug || d.categorySlug === categorySlug));
}

interface AnnualHub {
  slug: string;
  year: number;
  kind: "all" | "category" | "new-species";
  categorySlug?: CategorySlug;
  discoveries: Discovery[];
}

/** The page, metadata and sitemap must count the same entries for each archive. */
export function getAnnualHubs(): AnnualHub[] {
  const byYear = new Map<number, Discovery[]>();
  for (const discovery of getAll()) {
    const entries = byYear.get(discovery.year) ?? [];
    entries.push(discovery);
    byYear.set(discovery.year, entries);
  }

  const hubs: AnnualHub[] = [];
  for (const [year, discoveries] of byYear) {
    hubs.push({ slug: `scientific-discoveries-${year}`, year, kind: "all", discoveries });
    const newSpecies = discoveries.filter((d) => d.subtopic.toLowerCase().includes("new species"));
    if (newSpecies.length) {
      hubs.push({ slug: `new-species-discovered-${year}`, year, kind: "new-species", discoveries: newSpecies });
    }
    for (const category of categories) {
      const entries = discoveries.filter((d) => d.categorySlug === category.slug);
      if (entries.length) {
        hubs.push({
          slug: `${category.slug}-discoveries-${year}`,
          year,
          kind: "category",
          categorySlug: category.slug,
          discoveries: entries,
        });
      }
    }
  }
  return hubs;
}
