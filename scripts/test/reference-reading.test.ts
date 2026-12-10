import assert from "node:assert/strict";
import test from "node:test";
import { blogPosts } from "../../src/content/blog";
import { discoveries } from "../../src/content/catalog";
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
