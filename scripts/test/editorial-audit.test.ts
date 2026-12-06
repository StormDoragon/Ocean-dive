import assert from "node:assert/strict";
import test from "node:test";
import sitemap from "@/app/sitemap";
import { getBySlug, getFeatured, getRecent } from "@/lib/discoveries";
import { getDiscoverySources, getReviewPresentation, getSourceDirectory } from "@/lib/editorial";
import { canonicalLocationSlug, getLocations, getTags, isLocationProxy } from "@/lib/hubs";

test("only verified duplicate entries leave the index", () => {
  const nif = getBySlug("national-ignition-facility-fusion-ignition")!;
  assert.equal(nif.dateDiscovered, "2022-12-05");
  assert.match(nif.summary, /December 12.*December 13/);
  assert.ok(getDiscoverySources(nif).some((source) => source.url.includes("PhysRevLett.132.065102")));
  assert.equal(getBySlug("nif-fusion-ignition"), undefined);
  assert.equal(getBySlug("seattle-monolayer-chromium-triiodide-ferromagnetism"), undefined);
  const pages = sitemap();
  const paths = pages.map(({ url }) => new URL(url).pathname);
  for (const slug of [
    nif.slug,
    "seattle-chromium-triiodide-monolayer-ferromagnetism",
    "hunga-tonga-eruption",
    "hunga-tonga-2022-stratospheric-water-vapor-injection",
    "guangxi-homo-erectus-rainforest-teeth",
    "guangxi-cave-teeth-denisovan-and-unresolved-homo",
  ]) assert.ok(paths.includes(`/discoveries/${slug}`), slug);
  assert.equal(new Set(paths).size, paths.length);
  assert.ok(!paths.includes("/discoveries/nif-fusion-ignition"));
  assert.ok(!paths.includes("/tags/black-hole"));
  assert.ok(pages.filter((page) => page.lastModified).length < pages.length / 2);
});

test("source status and reviewer status are separate, and publishers have one display label", () => {
  const nif = getBySlug("national-ignition-facility-fusion-ignition")!;
  const review = getReviewPresentation(nif);
  assert.match(review.sourceStatus, /source linked/);
  assert.equal(review.editorialStatus, "Pending editorial review");
  const publishers = getSourceDirectory().map(({ publisher }) => publisher);
  for (const [canonical, alias] of [["Nature", "nature.com"], ["NASA", "nasa.gov"], ["arXiv", "arxiv.org"]]) {
    assert.ok(publishers.includes(canonical), canonical);
    assert.ok(!publishers.includes(alias), alias);
  }
});

test("only equivalent place names collapse, and proxy labels stay explicit", () => {
  assert.equal(canonicalLocationSlug("CERN Meyrin campus (research campus proxy)"), "cern-meyrin");
  assert.notEqual(canonicalLocationSlug("CERN Antimatter Factory, Meyrin"), "cern-meyrin");
  assert.equal(canonicalLocationSlug("Johns Hopkins Applied Physics Laboratory, Laurel (mission-team proxy)"), "johns-hopkins-applied-physics-laboratory-laurel");
  assert.notEqual(canonicalLocationSlug("Johns Hopkins University, Baltimore"), "johns-hopkins-applied-physics-laboratory-laurel");
  assert.ok(getLocations().some(({ slug, discoveries }) => slug === "cern-meyrin" && discoveries.length > 1));
  assert.equal(getTags().filter(({ slug }) => slug === "black-holes").length, 1);
  for (const slug of ["hera-dimorphos-impact-crater", "guangxi-cave-teeth-denisovan-and-unresolved-homo", "guangxi-homo-erectus-rainforest-teeth", "shenmu-shimao-burial-kinship-family-pedigrees"])
    assert.ok(isLocationProxy(getBySlug(slug)!.location.name), slug);
});

test("the featured entry can be excluded without leaving the latest list short", () => {
  const featured = getFeatured();
  const latest = getRecent(4).filter(({ slug }) => slug !== featured.slug).slice(0, 3);
  assert.equal(latest.length, 3);
  assert.ok(!latest.some(({ slug }) => slug === featured.slug));
});
