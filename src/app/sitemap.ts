import type { MetadataRoute } from "next";
import { getAll, getAvailableMonths } from "@/lib/discoveries";
import { categories } from "@/content/categories";
import { getAnnualDiscoveries, getLocations, getOrganizations, getSubtopics, getTags, getYears, isIndexableEntityHub, slugify } from "@/lib/hubs";
import { getAllBlogPosts } from "@/content/blog";
import { canonicalUrl, monthSlug } from "@/lib/seo";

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
    images: [d.heroImage.startsWith("http") ? d.heroImage : canonicalUrl(d.heroImage)],
    changeFrequency: "monthly",
    priority: 0.8,
  }));

  const monthRoutes: MetadataRoute.Sitemap = getAvailableMonths().map(({ year, month }) => {
    return {
      url: canonicalUrl(`/discoveries/${year}/${monthSlug(month)}`),
      changeFrequency: "monthly" as const,
      priority: 0.7,
    };
  });

  const archiveRoutes: MetadataRoute.Sitemap = getYears().flatMap((year) => {
    const all = getAnnualDiscoveries(year);
    const routes: MetadataRoute.Sitemap = [
      {
        url: canonicalUrl(`/scientific-discoveries-${year}`),
        changeFrequency: "yearly",
        priority: 0.7,
      },
    ];
    const newSpecies = all.filter((d) => d.subtopic.toLowerCase().includes("new species"));
    if (newSpecies.length > 0) {
      routes.push({
        url: canonicalUrl(`/new-species-discovered-${year}`),
        changeFrequency: "yearly",
        priority: 0.7,
      });
    }
    for (const category of categories) {
      const discoveries = getAnnualDiscoveries(year, category.slug);
      if (discoveries.length === 0) continue;
      routes.push({
        url: canonicalUrl(`/${category.slug}-discoveries-${year}`),
        changeFrequency: "yearly",
        priority: 0.7,
      });
    }
    return routes;
  });

  const subtopicRoutes: MetadataRoute.Sitemap = categories.flatMap((category) =>
    getSubtopics(category.slug).map((subtopic) => ({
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
