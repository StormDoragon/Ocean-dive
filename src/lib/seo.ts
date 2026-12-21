import type { Discovery } from "@/content/types";
import type { BlogPost } from "@/content/blog";
import { isPlaceholderImage } from "@/lib/images";
import { site } from "@/lib/site";

/** The site URL without a trailing slash, for stable canonical URLs. */
export const siteUrl = site.url.replace(/\/$/, "");

export function canonicalUrl(path: string): string {
  const normalizedPath = path === "/" ? "" : `/${path.replace(/^\/+/, "")}`;
  return `${siteUrl}${normalizedPath}`;
}

export function absoluteImageUrl(src: string): string {
  return /^https?:\/\//i.test(src) ? src : canonicalUrl(src);
}

/** Prevent a content string from terminating the JSON-LD script element. */
export function serializeJsonLd(value: unknown): string {
  return JSON.stringify(value).replace(/</g, "\\u003c");
}

export function discoveryCanonicalUrl(discovery: Discovery): string {
  return canonicalUrl(`/discoveries/${discovery.slug}`);
}

export function searchRobots(index = true) {
  return {
    index,
    follow: true,
    googleBot: {
      index,
      follow: true,
      "max-image-preview": "large" as const,
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  };
}

export function organizationLogoJsonLd() {
  return {
    "@type": "ImageObject",
    url: canonicalUrl("/logo.png"),
    width: 512,
    height: 512,
  };
}

// A year in /discoveries/[slug]/[month] is not an article slug. Explicit
// images prevent Next from using a non-existent /discoveries/YYYY/twitter-image.
export function hubSocialMetadata(canonical: string) {
  const images = [canonicalUrl("/opengraph-image")];
  return {
    openGraph: { type: "website" as const, url: canonical, images },
    twitter: { card: "summary_large_image" as const, images },
  };
}

function rasterImageUrl(src: string | undefined): string | undefined {
  if (!src || isPlaceholderImage(src) || /\.svg(?:[?#]|$)/i.test(src)) return undefined;
  return absoluteImageUrl(src);
}

export function discoverySearchImageUrl(discovery: Discovery): string {
  return rasterImageUrl(discovery.heroImage) ?? discoveryCanonicalUrl(discovery) + "/opengraph-image";
}

export function blogImageUrl(post: BlogPost): string {
  const src = post.heroImage?.placeholder ? undefined : post.heroImage?.src;
  return rasterImageUrl(src) ?? canonicalUrl("/opengraph-image");
}

// Compare words rather than substrings ("ion" and "formation" are distinct).
function titleWords(value: string): string[] {
  return (value.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []).map((word) =>
    word.replace(/ies$/, "y").replace(/(ch|sh|x|ss)es$/, "$1").replace(/(?<![usi])s$/, ""),
  );
}

const genericTags = new Set([
  "archaeology", "astronomy", "biology", "discovery", "earth science", "new species",
  "ocean", "physics", "research", "science", "space", "species descriptions", "taxonomy", "technology",
]);

export function discoverySeoTitle(discovery: Discovery): string {
  if (discovery.searchTitle) return discovery.searchTitle;
  const { title, year, scientificName, tags } = discovery;
  const words = new Set(titleWords(title));
  const dated = words.has(String(year)) ? "" : " (" + year + ")";
  const entity = [scientificName, ...tags].find((name) =>
    name && !genericTags.has(name.toLowerCase()) &&
    title.length + name.length + dated.length + 3 <= 90 &&
    titleWords(name).some((word) => !words.has(word)),
  );
  if (!entity) return title + dated;
  const label = entity === scientificName ? entity :
    (entity[0].toUpperCase() + entity.slice(1)).replace(/\b(ai|cern|dart|dna|jwst|rna)\b/gi, (term) => term.toUpperCase());
  return title + " — " + label + dated;
}

export function discoveryLastModified(discovery: Discovery): string | undefined {
  const { datePublished, dateUpdated } = discovery;
  if (datePublished && dateUpdated && dateUpdated < datePublished) return datePublished;
  return dateUpdated ?? datePublished;
}

export function monthLabel(month: number): string {
  return new Intl.DateTimeFormat("en-US", { month: "long", timeZone: "UTC" }).format(
    new Date(Date.UTC(2020, month - 1, 1)),
  );
}

export function monthSlug(month: number): string {
  return monthLabel(month).toLowerCase();
}

export function monthNumberFromSlug(slug: string): number | undefined {
  const normalized = slug.toLowerCase();
  const month = Array.from({ length: 12 }, (_, index) => index + 1).find(
    (value) => monthSlug(value) === normalized,
  );
  return month;
}

export function discoveryArticleJsonLd(discovery: Discovery) {
  const canonical = discoveryCanonicalUrl(discovery);
  const primarySource = discovery.primarySourceUrl ?? discovery.paperUrl;
  const citations = [
    ...new Set(
      [
        primarySource,
        ...(discovery.supportingSources?.map((source) => source.url) ?? []),
      ].filter((url): url is string => Boolean(url)),
    ),
  ];

  return {
    "@type": "Article",
    "@id": `${canonical}#article`,
    url: canonical,
    headline: discovery.title,
    description: discovery.summary,
    image: [discoverySearchImageUrl(discovery)],
    datePublished: discovery.datePublished,
    dateModified: discoveryLastModified(discovery),
    mainEntityOfPage: canonical,
    author: {
      "@type": "Organization",
      name: site.name,
      url: siteUrl,
    },
    publisher: {
      "@type": "Organization",
      name: site.name,
      url: siteUrl,
      logo: organizationLogoJsonLd(),
    },
    ...(citations.length ? { citation: citations } : {}),
    about: {
      "@type": "Thing",
      name: discovery.scientificName ?? discovery.title,
    },
    locationCreated: {
      "@type": "Place",
      name: discovery.location.name,
      geo: {
        "@type": "GeoCoordinates",
        latitude: discovery.location.lat,
        longitude: discovery.location.lng,
      },
    },
  };
}

export function blogCanonicalUrl(post: BlogPost): string {
  return canonicalUrl(`/discovery/${post.slug}`);
}

export function blogArticleJsonLd(post: BlogPost) {
  const canonical = blogCanonicalUrl(post);
  return {
    "@type": "BlogPosting",
    "@id": `${canonical}#article`,
    url: canonical,
    headline: post.title,
    image: [blogImageUrl(post)],
    description: post.description,
    datePublished: post.datePublished,
    dateModified: post.dateUpdated ?? post.datePublished,
    mainEntityOfPage: canonical,
    ...(post.tags?.length ? { keywords: post.tags.join(", ") } : {}),
    author: {
      "@type": "Organization",
      name: site.name,
      url: siteUrl,
    },
    publisher: {
      "@type": "Organization",
      name: site.name,
      url: siteUrl,
      logo: organizationLogoJsonLd(),
    },
  };
}

export function faqPageJsonLd(faqs: Array<{ question: string; answer: string }>) {
  return {
    "@type": "FAQPage",
    mainEntity: faqs.map((faq) => ({
      "@type": "Question",
      name: faq.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: faq.answer,
      },
    })),
  };
}

export function breadcrumbJsonLd(
  items: Array<{ name: string; path: string }>,
) {
  return {
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: canonicalUrl(item.path),
    })),
  };
}

export function itemListJsonLd(
  name: string,
  items: Array<{ name: string; path: string }>,
) {
  return {
    "@type": "ItemList",
    name,
    numberOfItems: items.length,
    itemListElement: items.slice(0, 100).map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      url: canonicalUrl(item.path),
    })),
  };
}
