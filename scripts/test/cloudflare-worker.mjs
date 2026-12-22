import assert from "node:assert/strict";
import { readdir, readFile, stat } from "node:fs/promises";
import { join, sep } from "node:path";

const origin = new URL(process.argv[2] ?? "http://127.0.0.1:8787").origin;
const production = "https://thenucleon.com";
const isProduction = process.env.NUCLEON_DEPLOYMENT === "production";

function request(path, options = {}) {
  return fetch(origin + path, {
    ...options,
    redirect: "manual",
    signal: AbortSignal.timeout(30_000),
  });
}

function checkResponse(response, path) {
  assert.equal(response.status, 200, path);
  const robots = response.headers.get("x-robots-tag") ?? "";
  if (isProduction) assert.doesNotMatch(robots, /\bnoindex\b/i, path);
  else assert.match(robots, /\bnoindex\b/i, path);
}

const sitemap = await request("/sitemap.xml");
checkResponse(sitemap, "/sitemap.xml");
const urls = [...(await sitemap.text()).matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => new URL(match[1]));
assert.ok(urls.length > 0, "The sitemap must contain page URLs");
assert.equal(new Set(urls.map(({ href }) => href)).size, urls.length, "Sitemap URLs must be unique");
assert.ok(urls.some(({ pathname }) => pathname === "/tree/atlas"), "3D tree of life is listed in the sitemap");
assert.ok(urls.some(({ pathname }) => pathname === "/deep-time"), "Deep Time Earth is listed in the sitemap");

const robots = await request("/robots.txt");
checkResponse(robots, "/robots.txt");
assert.ok((await robots.text()).includes(`Sitemap: ${production}/sitemap.xml`));

const batchSize = 12;
for (let offset = 0; offset < urls.length; offset += batchSize) {
  await Promise.all(urls.slice(offset, offset + batchSize).map(async (url) => {
    assert.equal(url.origin, production, url.href);
    const response = await request(url.pathname);
    checkResponse(response, url.pathname);
    const html = await response.text();
    // Check contextual links separately so the shared footer cannot mask a missing callout.
    if (url.pathname === "/") {
      const footer = html.match(/<footer\b[^>]*>([\s\S]*?)<\/footer>/)?.[1] ?? "";
      assert.ok(footer.includes('href="/tree/atlas"'), "Footer links to the 3D atlas");
      assert.ok(footer.includes('href="/deep-time"'), "Footer links to Deep Time Earth");
    }
    const main = html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/)?.[1] ?? "";
    if (["/map", "/categories/dinosaurs-fossils", "/discovery"].includes(url.pathname)) {
      assert.ok(main.includes('href="/deep-time"'), url.pathname + " links to Deep Time Earth");
    }
    if (["/tree", "/categories/biology", "/discovery"].includes(url.pathname)) {
      assert.ok(main.includes('href="/tree/atlas"'), url.pathname + " links to the 3D atlas");
    }
    if (url.pathname === "/deep-time") {
      assert.ok(html.includes('id="deep-time-map"'), "Deep Time Earth contains the fossil map");
      const assets = ["/deep-time/deep-time.css", "/deep-time/deep-time.js", "/deep-time/fossils.json"];
      for (const path of assets) {
        const asset = await request(path);
        checkResponse(asset, path);
        if (path.endsWith(".json")) {
          assert.ok((await asset.json()).length > 0, "The fossil map has localities to explore");
        } else {
          assert.match(asset.headers.get("content-type") ?? "", path.endsWith(".css") ? /text\/css/ : /javascript/);
          await asset.body?.cancel();
        }
      }
      const mapIndex = await request("/deep-time/maps.json");
      checkResponse(mapIndex, "/deep-time/maps.json");
      const { slices } = await mapIndex.json();
      assert.ok(slices["0"], "The map has a present-day view");
      for (const { file } of Object.values(slices)) {
        assert.match(file, /^\/deep-time\/maps\/\d+\.svg$/);
        const layer = await request(file);
        checkResponse(layer, file);
        assert.match(layer.headers.get("content-type") ?? "", /image\/svg\+xml/);
        await layer.body?.cancel();
      }
    }
    if (url.pathname === "/tree") {
      assert.ok(html.includes('href="/tree/atlas?challenge=whale"'), "Catalog links to the whale challenge");
      assert.ok(html.includes('href="/tree/atlas?compare=1"'), "Catalog links to a populated comparison");
    }
    if (url.pathname === "/tree/atlas") {
      assert.ok(html.includes('href="/tree"'), "3D atlas links back to the catalog");
      assert.ok(html.includes('<canvas id="tree"'), "3D atlas canvas is present");
      const assets = [...html.matchAll(/(?:href|src)="(\/tree-atlas\/[^"]+)"/g)].map((match) => match[1]);
      assert.deepEqual(assets, ["/tree-atlas/atlas.css", "/tree-atlas/kinship.css", "/tree-atlas/life-data.js", "/tree-atlas/tree-scene.js", "/tree-atlas/kinship.js", "/tree-atlas/photos.js", "/tree-atlas/atlas.js"]);
      for (const path of assets) {
        const asset = await request(path);
        checkResponse(asset, path);
        assert.match(asset.headers.get("content-type") ?? "", path.endsWith(".css") ? /text\/css/ : /javascript/);
        await asset.body?.cancel();
      }
      for (const name of ["octopus", "oak", "button-mushroom"]) {
        const path = `/tree-atlas/photos/${name}.webp`;
        const photo = await request(path);
        checkResponse(photo, path);
        assert.match(photo.headers.get("content-type") ?? "", /image\/webp/);
        const bytes = Buffer.from(await photo.arrayBuffer());
        assert.equal(bytes.toString("ascii", 0, 4), "RIFF", path);
        assert.equal(bytes.toString("ascii", 8, 12), "WEBP", path);
      }
    }
    const canonical = html.match(/rel="canonical" href="([^"]+)"/)?.[1];
    assert.ok(canonical, `Missing canonical URL on ${url.pathname}`);
    assert.equal(new URL(canonical).href, url.href, url.pathname);
    assert.ok(/<title>[^<]+<\/title>/.test(html), `Missing title on ${url.pathname}`);
    assert.ok(/type="application\/ld\+json"/.test(html), `Missing JSON-LD on ${url.pathname}`);
  }));
}
console.log(`Verified HTTP status, canonical URLs, titles, JSON-LD, and indexing headers on ${urls.length} pages.`);

const manifest = JSON.parse(await readFile("src/generated/image-manifest.json", "utf8"));
const variant = Object.values(manifest).flat().find(({ src }) => src.startsWith("/images/resized/"));
assert.ok(variant, "Responsive image files must be generated");
const image = await request(variant.src);
checkResponse(image, variant.src);
assert.match(image.headers.get("content-type") ?? "", /^image\/webp/);
assert.match(image.headers.get("cache-control") ?? "", /\bimmutable\b/);
await image.body.cancel();

const original = Object.keys(manifest)[0];
const legacy = await request(`/_next/image?url=${encodeURIComponent(original)}&w=480&q=75`);
assert.equal(legacy.status, 307);
assert.equal(legacy.headers.get("location"), new URL(original, origin).href);
await legacy.body?.cancel();

const remote = "https://home.cern/wp-content/uploads/2026/04/Xicc-v01-00002-labels.png.webp";
const remoteLegacy = await request(`/_next/image?url=${encodeURIComponent(remote)}&w=480&q=75`);
checkResponse(remoteLegacy, "Remote legacy image");
assert.equal(remoteLegacy.headers.get("content-type"), "image/webp");
assert.equal(Buffer.from(await remoteLegacy.arrayBuffer()).toString("ascii", 8, 12), "WEBP");

const ask = await request("/api/ask");
checkResponse(ask, "/api/ask");
assert.equal((await ask.json()).mode, "local");
const answer = await request("/api/ask", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ query: "What is the deepest ocean discovery?" }),
});
checkResponse(answer, "POST /api/ask");
assert.ok(Object.keys(await answer.json()).length > 0);

const assetDir = ".open-next/assets";
const cacheDir = join(assetDir, "cdn-cgi", "_next_cache");
const fetchDir = join(cacheDir, "__fetch");
const files = (await readdir(assetDir, { recursive: true, withFileTypes: true }))
  .filter((entry) => entry.isFile() &&
    !["_headers", "_redirects", ".assetsignore"].includes(entry.name) &&
    entry.parentPath !== fetchDir && !entry.parentPath.startsWith(fetchDir + sep));
assert.ok(files.some(({ parentPath }) => parentPath.startsWith(cacheDir + sep)), "Expected the prerender cache in the deployed assets");
let largest = 0;
for (const file of files) {
  largest = Math.max(largest, (await stat(join(file.parentPath, file.name))).size);
}
assert.ok(files.length <= 20_000, "Asset count exceeds the Workers Free limit");
assert.ok(largest <= 25 * 1024 * 1024, "An asset exceeds the 25 MiB limit");
console.log(`Verified responsive images, legacy image links, and Ask. Package contains ${files.length} assets. Largest asset is ${(largest / 1024 ** 2).toFixed(2)} MiB.`);
