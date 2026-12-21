import type { MetadataRoute } from "next";
import { getAll, getAvailableMonths } from "@/lib/discoveries";
import { categories } from "@/content/categories";
import {
  getAnnualHubs,
  getLocations,
  getOrganizations,
  getSubtopics,
  getTags,
  isIndexableEntityHub,
  isIndexableHubCount,
} from "@/lib/hubs";
import { getAllBlogPosts } from "@/content/blog";
import { canonicalUrl, discoverySearchImageUrl, monthSlug } from "@/lib/seo";

export default function sitemap(): MetadataRoute.Sitemap {
  const staticRoutes: MetadataRoute.Sitemap = [
    "",
    "/sitemap",
    "/discovery",
    "/ask",
    "/discoveries",
    "/timeline",
    "/depth",
    "/tree",
    "/tree/atlas",
    "/deep-time",
    "/categories",
    "/map",
    "/about",
    "/sources",
    "/editorial-standards",
    "/methodology",
    "/corrections",
    "/authors/the-nucleon-editorial-team",
  ].map((path) => ({
    url: canonicalUrl(path),
    changeFrequency: "weekly",
    priority: path === "" ? 1 : 0.7,
  }));

  const categoryRoutes: MetadataRoute.Sitemap = categories.map((c) => ({
    url: canonicalUrl(`/categories/${c.slug}`),
    changeFrequency: "weekly",
    priority: 0.6,
  }));

  // Advertise only recorded substantive revisions; import/publication batches are not edits.
  const blogRoutes: MetadataRoute.Sitemap = getAllBlogPosts().map((post) => ({
    url: canonicalUrl(`/discovery/${post.slug}`),
    lastModified: post.dateUpdated,
    changeFrequency: "monthly",
    priority: 0.6,
  }));

  const discoveryRoutes: MetadataRoute.Sitemap = getAll().map((d) => ({
    url: canonicalUrl(`/discoveries/${d.slug}`),
    lastModified: d.dateUpdated,
    images: [discoverySearchImageUrl(d)],
    changeFrequency: "monthly",
    priority: 0.8,
  }));

  const monthRoutes: MetadataRoute.Sitemap = getAvailableMonths()
    .filter(({ count }) => isIndexableHubCount(count))
    .map(({ year, month }) => ({
      url: canonicalUrl(`/discoveries/${year}/${monthSlug(month)}`),
      changeFrequency: "monthly",
      priority: 0.7,
    }));

  const archiveRoutes: MetadataRoute.Sitemap = getAnnualHubs()
    .filter(isIndexableEntityHub)
    .map(({ slug }) => ({
      url: canonicalUrl(`/${slug}`),
      changeFrequency: "yearly",
      priority: 0.7,
    }));

  const subtopicRoutes: MetadataRoute.Sitemap = categories.flatMap((category) =>
    getSubtopics(category.slug).filter(isIndexableEntityHub).map((subtopic) => ({
      url: canonicalUrl(`/${category.slug}/${subtopic.slug}`),
      changeFrequency: "monthly" as const,
      priority: 0.6,
    })),
  );

  const organizationRoutes: MetadataRoute.Sitemap = [
    { url: canonicalUrl("/organizations"), changeFrequency: "monthly" as const, priority: 0.5 },
    ...getOrganizations().filter(isIndexableEntityHub).map((organization) => ({
      url: canonicalUrl(`/organizations/${organization.slug}`),
      changeFrequency: "monthly" as const,
      priority: 0.5,
    })),
  ];

  const locationRoutes: MetadataRoute.Sitemap = [
    { url: canonicalUrl("/locations"), changeFrequency: "monthly" as const, priority: 0.5 },
    ...getLocations().filter(isIndexableEntityHub).map((location) => ({
      url: canonicalUrl(`/locations/${location.slug}`),
      changeFrequency: "monthly" as const,
      priority: 0.5,
    })),
  ];

  const tagRoutes: MetadataRoute.Sitemap = [
    { url: canonicalUrl("/tags"), changeFrequency: "monthly" as const, priority: 0.5 },
    ...getTags().filter(isIndexableEntityHub).map((tag) => ({
      url: canonicalUrl(`/tags/${tag.slug}`),
      changeFrequency: "monthly" as const,
      priority: 0.4,
    })),
  ];

  return [
    ...staticRoutes,
    ...blogRoutes,
    ...categoryRoutes,
    ...monthRoutes,
    ...archiveRoutes,
    ...subtopicRoutes,
    ...organizationRoutes,
    ...locationRoutes,
    ...tagRoutes,
    ...discoveryRoutes,
  ];
}
