import assert from "node:assert/strict";
import test from "node:test";
import sharp from "sharp";
import { getAllBlogPosts } from "@/content/blog";
import sitemap from "@/app/sitemap";
import { GET as deepTime } from "@/app/deep-time/route";
import { GET as atlas } from "@/app/tree/atlas/route";
import { getAll, getAllCardItems, getBySlug } from "@/lib/discoveries";
import { isIndexableHubCount } from "@/lib/hubs";
import {
  blogArticleJsonLd, blogImageUrl, canonicalUrl, discoveryArticleJsonLd, discoveryCanonicalUrl, hubSocialMetadata,
  discoverySearchImageUrl, discoverySeoTitle, itemListJsonLd,
  organizationLogoJsonLd, searchRobots,
} from "@/lib/seo";

test("thin archives stay followable and Googlebot agrees with the general directive", () => {
  for (const count of [0, 1, 2, 3, 4, 5]) {
    const robots = searchRobots(isIndexableHubCount(count));
    assert.equal(robots.index, count >= 4);
    assert.equal(robots.follow, true);
    assert.equal(robots.googleBot.index, robots.index);
    assert.equal(robots.googleBot.follow, true);
    assert.equal(robots.googleBot["max-image-preview"], "large");
  }
});

test("every discovery has the same raster image in the sitemap and article", () => {
  const pages = new Map(sitemap().map((page) => [page.url, page]));
  for (const discovery of getAll()) {
    const url = discoveryCanonicalUrl(discovery);
    const image = discoverySearchImageUrl(discovery);
    assert.doesNotMatch(image, /\.svg(?:[?#]|$)/i);
    assert.deepEqual(pages.get(url)?.images, [image], url);
    assert.deepEqual(discoveryArticleJsonLd(discovery).image, [image]);
  }
  const d = getAll()[0];
  for (const heroImage of ["/images/categories/ocean.png", "/chart.SVG?size=full"]) {
    assert.equal(discoverySearchImageUrl({ ...d, heroImage }), discoveryCanonicalUrl(d) + "/opengraph-image");
  }
});

test("monthly archives and field guides use raster previews without year-based image routes", () => {
  const { openGraph, twitter } = hubSocialMetadata(canonicalUrl("/discoveries/1951/may"));
  assert.deepEqual(openGraph.images, [canonicalUrl("/opengraph-image")]);
  assert.deepEqual(twitter.images, openGraph.images);
  for (const post of getAllBlogPosts()) {
    assert.doesNotMatch(blogImageUrl(post), /\.svg(?:[?#]|$)/i);
    assert.deepEqual(blogArticleJsonLd(post).image, [blogImageUrl(post)]);
  }
});

test("publisher logo matches the deployed file", async () => {
  const logo = organizationLogoJsonLd();
  const image = await sharp("public/logo.png").metadata();
  assert.equal(logo.url, canonicalUrl("/logo.png"));
  assert.deepEqual([image.format, image.width, image.height], ["png", 512, 512]);
  assert.deepEqual([logo.width, logo.height], [image.width, image.height]);
  assert.deepEqual(discoveryArticleJsonLd(getAll()[0]).publisher.logo, logo);
});

test("search titles respect editorial overrides and avoid repeated singular/plural tags", () => {
  for (const discovery of getAll()) {
    const title = discoverySeoTitle(discovery);
    if (discovery.searchTitle) assert.equal(title, discovery.searchTitle);
    else assert.ok(title.includes(String(discovery.year)), title);
  }
  const positronium = getBySlug("cambridge-deutsch-positronium-formation-in-gases")!;
  assert.equal(discoverySeoTitle(positronium), positronium.title + " — Positronium (1951)");
  const euclid = getBySlug("euclid-dun-aonghasa-quasar")!;
  assert.equal(discoverySeoTitle(euclid), euclid.title + " — Quasars (2026)");
  assert.equal(discoverySeoTitle({ ...euclid, title: "Black Holes in 2026", tags: ["black hole"] }), "Black Holes in 2026");
  const m87 = getBySlug("m87-black-hole-image")!;
  assert.equal(discoverySeoTitle(m87), m87.searchTitle);
});

test("the directory keeps all results while list markup and card fields are bounded", () => {
  const cards = getAllCardItems();
  assert.deepEqual(cards.map((d) => d.slug), getAll().map((d) => d.slug));
  for (const d of cards) {
    assert.ok(!("story" in d || "supportingSources" in d || "gallery" in d));
  }
  const list = itemListJsonLd("Discoveries", cards.map((d) => ({ name: d.title, path: "/discoveries/" + d.slug })));
  assert.equal(list.numberOfItems, cards.length);
  assert.equal(list.itemListElement.length, 100);
  assert.equal(list.itemListElement[99].position, 100);
});

test("interactive atlases expose social metadata and a linked non-script fallback", async () => {
  for (const get of [deepTime, atlas]) {
    const response = get();
    assert.equal(response.status, 200);
    const html = await response.text();
    assert.match(html, /max-image-preview:large/);
    assert.match(html, /name="twitter:image"/);
    assert.match(html, /property="og:image"/);
    const fallback = html.match(/<noscript>([\s\S]*?)<\/noscript>/)?.[1] ?? "";
    const links = [...fallback.matchAll(/<a href="(\/[^"]+)"/g)].map((m) => m[1]);
    assert.ok(new Set(links).size >= 8);
    for (const href of links) {
      if (href.startsWith("/discoveries/")) assert.ok(getBySlug(href.split("/")[2]), href);
    }
  }
});
