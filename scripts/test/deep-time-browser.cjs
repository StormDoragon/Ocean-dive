const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const http = require("node:http");
const path = require("node:path");
const vm = require("node:vm");
const puppeteer = require("puppeteer-core");

const production = "https://thenucleon.com";
const route = "/deep-time";
const wait = {timeout: 12000};
const mime = {
  ".css": "text/css", ".js": "application/javascript", ".json": "application/json",
  ".svg": "image/svg+xml", ".png": "image/png", ".webp": "image/webp", ".ico": "image/x-icon",
};

// Exercise the real static GET document and checked-in map assets without a Next build.
async function serve(directory) {
  const root = path.resolve(directory);
  const publicDir = path.join(root, "public");
  const code = (await fs.readFile(path.join(root, "src/app/deep-time/route.ts"), "utf8"))
    .replace(/import\s*{[^}]+}\s*from\s*["']@\/lib\/seo["'];?/, "")
    .replace(/export (const dynamic|function GET)/g, "$1");
  const get = vm.runInNewContext(code + "\nGET", {
    Response, canonicalUrl: url => new URL(url, production).href, serializeJsonLd: JSON.stringify,
  });
  const server = http.createServer(async (request, response) => {
    try {
      const pathname = decodeURIComponent(new URL(request.url, "http://localhost").pathname);
      if (pathname === route) {
        const document = await get();
        response.writeHead(document.status, {"Content-Type": document.headers.get("Content-Type")});
        return response.end(await document.text());
      }
      const file = path.resolve(publicDir, "." + pathname);
      const type = mime[path.extname(file).toLowerCase()];
      if (!file.startsWith(publicDir + path.sep) || !type) {
        response.writeHead(404);
        return response.end();
      }
      const body = await fs.readFile(file);
      response.writeHead(200, {"Content-Type": type});
      response.end(body);
    } catch (err) {
      response.writeHead(err.code === "ENOENT" ? 404 : 500);
      response.end(String(err));
    }
  });
  await new Promise((resolve, reject) => server.once("error", reject).listen(0, "127.0.0.1", resolve));
  return {url: "http://127.0.0.1:" + server.address().port + route, close: () => new Promise(resolve => server.close(resolve))};
}

async function readState(page, record, modern) {
  await page.waitForFunction(({id, name, modern}) =>
    document.querySelector("#fossil-select")?.value === id &&
    document.querySelector("#fossil-name")?.textContent.trim() === name &&
    document.querySelector(modern ? "#view-present" : "#view-ancient")?.getAttribute("aria-pressed") === "true" &&
    !document.querySelector("#map-world")?.hasAttribute("hidden") &&
    document.querySelector("#deep-time-map")?.getAttribute("aria-busy") !== "true" &&
    document.querySelector("#landmap")?.getAttribute("href"), wait, {id: record.id, name: record.name, modern});
  const state = await page.evaluate(() => {
    const get = id => document.getElementById(id);
    const map = get("deep-time-map");
    const marker = get("locality-marker");
    const localMatrix = marker.transform.baseVal.consolidate().matrix;
    const anchor = new DOMPoint(0, 0).matrixTransform(marker.getScreenCTM());
    const rect = map.getBoundingClientRect();
    return {
      marker: [localMatrix.e, localMatrix.f],
      onMap: anchor.x >= rect.left && anchor.x <= rect.right && anchor.y >= rect.top && anchor.y <= rect.bottom,
      mapWidth: rect.width, mapHeight: rect.height, source: get("landmap").getAttribute("href"),
      recordSource: get("fossil-source").href, modelSource: get("map-source").href,
      age: get("fossil-age").textContent, mapAge: get("map-age").textContent,
      locality: get("locality-name").textContent, license: get("map-license").textContent,
      alt: map.getAttribute("aria-label") || map.querySelector("title")?.textContent,
      buttons: [get("view-ancient"), get("view-present")].map(b => b.getAttribute("aria-pressed")),
    };
  });
  assert.deepEqual(state.buttons, modern ? ["false", "true"] : ["true", "false"]);
  const longitude = modern ? record.longitude : record.paleoLongitude;
  const latitude = modern ? record.latitude : record.paleoLatitude;
  const expected = [(longitude + 180) * 2, (90 - latitude) * 2];
  assert.ok(expected.every((n, i) => Number.isFinite(n) && Math.abs(n - state.marker[i]) < 0.2),
    record.id + " pin at " + state.marker + ", expected " + expected);
  assert.ok(state.onMap && state.mapWidth >= 260 && state.mapHeight >= 105, "Visible map and pin for " + record.name);
  assert.equal(state.age.trim(), record.age);
  assert.equal(state.locality.trim(), record.place);
  assert.ok(state.mapAge.trim() && state.alt?.trim());
  if (!modern) assert.ok(state.mapAge.includes(String(record.mapMa)), "Map age for " + record.id);
  assert.equal(new URL(state.recordSource).href, new URL(record.sourceUrl).href);
  assert.match(state.modelSource, /^https:\/\//);
  assert.ok(state.license.trim().length > 2, "Visible map attribution");
  return state;
}

async function click(page, id, mobile) {
  await page.waitForSelector(id, {visible: true, ...wait});
  if (mobile) await page.tap(id);
  else await page.click(id);
}

// Read back a real screenshot. Comparing the rendered map catches a broken SVG
// image even when the controls and the pin still update normally.
async function mapPixels(page) {
  const svg = await page.$("#deep-time-map");
  const image = await svg.screenshot({encoding: "base64"});
  return page.evaluate(async data => {
    const bitmap = new Image();
    bitmap.src = "data:image/png;base64," + data;
    await bitmap.decode();
    const canvas = document.createElement("canvas");
    canvas.width = 100;
    canvas.height = 50;
    const ctx = canvas.getContext("2d", {willReadFrequently: true});
    ctx.drawImage(bitmap, 0, 0, 100, 50);
    return Array.from(ctx.getImageData(0, 0, 100, 50).data);
  }, image);
}

function changedMap(first, second) {
  let changed = 0;
  for (let i = 0; i < first.length; i += 4) {
    if ([0, 1, 2].some(channel => Math.abs(first[i + channel] - second[i + channel]) > 12)) changed++;
  }
  assert.ok(changed > 125, "Land reconstruction should change a substantial area of the map; pixels changed: " + changed);
}

async function run(browser, url, mobile, checkEntry) {
  const context = await browser.createBrowserContext();
  try {
    if (!mobile) await context.overridePermissions(new URL(url).origin, ["clipboard-read", "clipboard-sanitized-write"]);
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    page.on("response", response => {
      if (new URL(response.url()).pathname.startsWith(route + "/") && response.status() >= 400) {
        errors.push(response.status() + " " + response.url());
      }
    });
    await page.setViewport(mobile
      ? {width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 1}
      : {width: 1440, height: 900, deviceScaleFactor: 1});
    if (checkEntry) {
      const listing = await page.goto(new URL("/categories/dinosaurs-fossils", url).href, {waitUntil: "load", timeout: 45000});
      assert.equal(listing.status(), 200);
      await click(page, 'main a[href="/deep-time"]', false);
      await page.waitForFunction(() => location.pathname === "/deep-time" && document.querySelector("#fossil-select"), {timeout: 35000});
      console.log("Public fossil category opens the working atlas");
    } else {
      const main = await page.goto(url, {waitUntil: "load", timeout: 40000});
      assert.equal(main.status(), 200);
    }
    await page.waitForSelector("#fossil-select option", wait);
    const data = await page.evaluate(async () => {
      const [records, maps] = await Promise.all(["/deep-time/fossils.json", "/deep-time/maps.json"]
        .map(async url => (await fetch(url)).json()));
      return {records, maps, options: Array.from(document.querySelector("#fossil-select").options, opt => opt.value)};
    });
    const {records} = data;
    assert.ok(records.length >= 3 && new Set(records.map(f => f.mapMa)).size >= 3, "Distinct fossil worlds");
    assert.deepEqual(data.options.slice().sort(), records.map(f => f.id).sort());
    const first = records.find(f => f.id === data.options[0]);
    const second = records.find(f => f.id !== first.id && f.mapMa !== first.mapMa);
    // Select a fossil through the same control a reader uses, including real
    // keyboard navigation from the first to the second option.
    await page.select("#fossil-select", first.id);
    await readState(page, first, false);
    await click(page, "#map-notes summary", mobile);
    await page.waitForSelector("#map-license", {visible: true, ...wait});
    const licenseURL = await page.$eval("#map-license", link => link.href);
    assert.match(licenseURL, /^https:\/\//);
    await click(page, "#map-notes summary", mobile);
    await page.focus("#fossil-select");
    await page.keyboard.press("Home");
    await page.keyboard.press("ArrowDown");
    await readState(page, records.find(f => f.id === data.options[1]), false);
    await page.select("#fossil-select", second.id);
    const ancient = await readState(page, second, false);
    const ancientPixels = await mapPixels(page);
    const ancientURL = page.url();
    assert.equal(new URL(ancientURL).searchParams.get("fossil"), second.id);
    await click(page, "#view-present", mobile);
    const modern = await readState(page, second, true);
    assert.notEqual(ancient.source, modern.source);
    assert.equal(modern.source, data.maps.slices[0].file);
    assert.equal(modern.modelSource, data.maps.modernSourceUrl);
    assert.equal(modern.license.trim(), data.maps.modernLicense);
    changedMap(ancientPixels, await mapPixels(page));
    assert.equal(new URL(page.url()).searchParams.get("view"), "present");
    await page.goBack({waitUntil: "domcontentloaded"});
    await readState(page, second, false);
    await page.goForward({waitUntil: "domcontentloaded"});
    await readState(page, second, true);
    await page.reload({waitUntil: "load"});
    await readState(page, second, true);
    if (!mobile) {
      await page.bringToFront();
      await click(page, "#share-fossil", false);
      const copied = await page.waitForFunction(async () => {
        const fallback = document.querySelector("#share-fallback");
        if (fallback && !fallback.hidden) return document.querySelector("#share-link").value;
        try { return (await navigator.clipboard.readText()) || false; } catch { return false; }
      }, wait);
      const sharedURL = new URL(await copied.jsonValue());
      assert.equal(sharedURL.pathname, route);
      assert.equal(sharedURL.searchParams.get("fossil"), second.id);
      assert.equal(sharedURL.searchParams.get("view"), "present");
      const receiver = await browser.createBrowserContext();
      try {
        const fresh = await receiver.newPage();
        await fresh.goto(new URL(sharedURL.pathname + sharedURL.search, url).href, {waitUntil: "load"});
        await readState(fresh, second, true);
      } finally { await receiver.close(); }
      await page.bringToFront();
    }
    await click(page, "#focus-site", mobile);
    assert.equal(await page.$eval("#focus-site", e => e.getAttribute("aria-pressed")), "true");
    await readState(page, second, true);
    await click(page, "#focus-site", mobile);
    assert.equal(await page.$eval("#focus-site", e => e.getAttribute("aria-pressed")), "false");
    await click(page, "#view-ancient", mobile);
    for (const fossil of records) {
      await page.select("#fossil-select", fossil.id);
      const state = await readState(page, fossil, false);
      assert.equal(state.source, data.maps.slices[fossil.mapMa].file);
      assert.equal(state.modelSource, data.maps.sourceUrl);
      assert.equal(state.license.trim(), data.maps.license);
      const decoded = await page.evaluate(async href => {
        const bitmap = new Image();
        bitmap.src = new URL(href, location.href).href;
        await bitmap.decode();
        return bitmap.naturalWidth > 0 && bitmap.naturalHeight > 0;
      }, state.source);
      assert.ok(decoded, "Decoded map for " + fossil.name);
    }
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    assert.ok(overflow <= 1, "Page horizontal overflow " + overflow);
    assert.deepEqual(errors, []);
    if (process.env.DEEP_TIME_SCREENSHOTS) {
      const destination = path.resolve(process.env.DEEP_TIME_SCREENSHOTS);
      await fs.mkdir(destination, {recursive: true});
      await page.select("#fossil-select", first.id);
      await readState(page, first, false);
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.screenshot({path: path.join(destination, mobile ? "phone.png" : "desktop.png"), fullPage: true});
    }
    console.log((mobile ? "Phone emulation" : "Desktop") + " passed: " + records.length +
      " fossils, reconstructed and modern pins, visible map change, keyboard selection, shared URL, browser history and source credits.");
  } finally { await context.close(); }
}

(async () => {
  const local = process.argv[2] === "--fixture" ? await serve(process.argv[3] || ".") : null;
  const url = local?.url || new URL(route, process.env.DEEP_TIME_ORIGIN || production).href;
  let browser;
  try {
    browser = await puppeteer.launch({executablePath: process.env.CHROME_PATH, headless: true, args: ["--disable-dev-shm-usage"]});
    console.log(await browser.version(), url);
    await run(browser, url, false, !local);
    await run(browser, url, true, false);
  } finally {
    if (browser) await browser.close();
    if (local) await local.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
