import assert from "node:assert/strict";
import test from "node:test";
import { blogPosts } from "../../src/content/blog";
import { discoveries } from "../../src/content/catalog";
import { getDepthZones } from "../../src/lib/ocean";
import {
  defenseDiscoverySlugs,
  defenseGuideSlug,
  oceanDiscoverySlugs,
  oceanGuideSlug,
  referenceReadingByDiscoverySlug,
} from "../../src/content/reference-reading";

test("two distinct flagship reading paths cover exactly 15 real records", () => {
  assert.equal(oceanDiscoverySlugs.length, 9);
  assert.equal(defenseDiscoverySlugs.length, 6);
  assert.equal(new Set([...oceanDiscoverySlugs, ...defenseDiscoverySlugs]).size, 15);
  const records = new Map(discoveries.map((record) => [record.slug, record]));
  for (const [slug, note] of Object.entries(referenceReadingByDiscoverySlug)) {
    const record = records.get(slug);
    assert.ok(record, `Missing discovery: ${slug}`);
    assert.ok((record.primarySourceUrl ?? record.paperUrl)?.startsWith("https://"), `Missing primary source: ${slug}`);
    assert.ok(note.measurement.length > 15 && note.interpretation.length > 80);
    assert.ok(note.guideSlug === oceanGuideSlug || note.guideSlug === defenseGuideSlug);
  }
});

test("guide lists and per-record backlinks match", () => {
  for (const guideSlug of [oceanGuideSlug, defenseGuideSlug]) {
    const guide = blogPosts.find((post) => post.slug === guideSlug);
    assert.ok(guide, `Missing guide ${guideSlug}`);
    const expected = Object.entries(referenceReadingByDiscoverySlug)
      .filter(([, note]) => note.guideSlug === guideSlug)
      .map(([slug]) => slug);
    assert.deepEqual(guide.relatedDiscoverySlugs, expected);
    assert.ok(guide.sources && guide.sources.length >= 3);
  }
});

test("YR4 record cites NASA's dated status determination, not only a preprint", () => {
  const record = discoveries.find((entry) => entry.slug === "jwst-rules-out-2024-yr4-lunar-impact");
  assert.equal(record?.dateDiscovered, "2026-03-05");
  assert.equal(record?.primarySourceUrl, "https://science.nasa.gov/blogs/planetary-defense/2026/03/05/new-nasa-asteroid-observations-eliminate-chance-of-2032-lunar-impact/");
  assert.ok(record?.paperUrl?.startsWith("https://arxiv.org/"));
});

test("colossal squid uses observation date, not announcement date", () => {
  const record = discoveries.find((entry) => entry.slug === "juvenile-colossal-squid-filmed");
  const guide = blogPosts.find((post) => post.discoverySlug === record?.slug);
  assert.equal(record?.dateDiscovered, "2025-03-09");
  assert.ok(record?.story.howFound.includes("April 15"));
  assert.ok(record?.story.howFound.includes("eight arms"));
  assert.ok(guide?.keyFacts?.some((fact) => fact.label === "Announced" && fact.value.includes("April 15")));
});

test("river and lake wrecks are separated from marine depth-zone examples", () => {
  const sunlight = getDepthZones().find((zone) => zone.key === "sunlight");
  assert.ok(sunlight);
  const freshwater = sunlight.freshwaterDiscoveries.map((d) => d.slug);
  assert.ok(freshwater.includes("lubeck-trave-seventeenth-century-lime-cargo-wreck"));
  assert.ok(freshwater.includes("manitowoc-lake-michigan-j-c-ames-tug-wreck"));
  assert.ok(sunlight.discoveries.every((d) => !freshwater.includes(d.slug)));
});
