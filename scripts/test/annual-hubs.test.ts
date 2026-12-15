import { strict as assert } from "node:assert";
import { test } from "node:test";
import { categories } from "../../src/content/categories";
import { getAnnualHubs, resolveAnnual } from "../../src/lib/annual-hubs";
import { getAnnualDiscoveries, getYears } from "../../src/lib/hubs";

test("the annual index matches the catalog's original route rules and order", () => {
  const expected = getYears().flatMap((year) => {
    const hubs: object[] = [{ slug: `scientific-discoveries-${year}`, year, kind: "all" }];
    if (getAnnualDiscoveries(year).some((d) => d.subtopic.toLowerCase().includes("new species"))) {
      hubs.push({ slug: `new-species-discovered-${year}`, year, kind: "new-species" });
    }
    for (const { slug } of categories) {
      if (getAnnualDiscoveries(year, slug).length > 0) {
        hubs.push({ slug: `${slug}-discoveries-${year}`, year, categorySlug: slug, kind: "category" });
      }
    }
    return hubs;
  });
  const hubs = getAnnualHubs();
  assert.deepEqual(hubs, expected);
  assert.equal(getAnnualHubs(), hubs);
  for (const hub of hubs) assert.equal(resolveAnnual(hub.slug), hub);
  for (const slug of ["", "robots.txt", "science", "scientific-discoveries-NaN",
    "missing-discoveries-2025", "new-species-discovered-2020/extra", "constructor"]) {
    assert.equal(resolveAnnual(slug), null);
  }
});
