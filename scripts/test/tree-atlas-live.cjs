const assert = require("node:assert/strict");
const puppeteer = require("puppeteer-core");

const origin = "https://thenucleon.com";
const canvas = "#tree";
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

async function frame(page) {
  return page.evaluate(async () => {
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const copy = document.createElement("canvas");
    copy.width = 192;
    copy.height = 128;
    const context = copy.getContext("2d", { willReadFrequently: true });
    context.drawImage(document.querySelector("#tree"), 0, 0, copy.width, copy.height);
    return Array.from(context.getImageData(0, 0, copy.width, copy.height).data);
  });
}
function difference(a, b) {
  let changed = 0;
  for (let i = 0; i < a.length; i += 4) {
    // Compare visible RGB against black, plus alpha, to ignore invisible pixels.
    const visibleChannel = c => Math.abs(a[i+c] * a[i+3] - b[i+c] * b[i+3]) / 255;
    if (Math.max(visibleChannel(0), visibleChannel(1), visibleChannel(2), Math.abs(a[i+3]-b[i+3])) > 10) changed++;
  }
  return changed / (a.length / 4);
}
const percent = n => Number((n * 100).toFixed(2));
async function zoom(page) {
  return page.$eval("#zoom-level", el => parseInt(el.textContent, 10));
}
async function settleZoom(page, value) {
  await page.waitForFunction(n => Math.abs(parseInt(document.querySelector("#zoom-level").textContent, 10) - n) <= 1, { timeout: 7000 }, value);
}
async function check(browser, touch) {
  const context = await browser.createBrowserContext();
  const page = await context.newPage();
  await page.setCacheEnabled(false);
  const label = touch ? "Touch emulation" : "Desktop mouse";
  const errors = [], assetResponses = new Map();
  page.on("pageerror", error => errors.push(error.message));
  page.on("response", response => {
    const url = new URL(response.url());
    if (url.origin === origin && url.pathname.startsWith("/tree-atlas/")) assetResponses.set(url.pathname, response.status());
  });
  try {
    await page.setViewport(touch
      ? {width: 390, height: 844, deviceScaleFactor: 1, isMobile: true, hasTouch: true}
      : {width: 1365, height: 868, deviceScaleFactor: 1, isMobile: false, hasTouch: false});
    await page.emulateMediaFeatures([{name: "prefers-reduced-motion", value: "reduce"}]);
    const response = await page.goto(origin + "/tree/atlas", {waitUntil: "load", timeout: 30000});
    assert.equal(response.status(), 200);
    assert.equal(page.url(), origin + "/tree/atlas");
    await page.waitForFunction(() => document.querySelector("#scope-counter")?.textContent.includes("115 lineages"), {timeout: 12000});
    for (const name of ["atlas.css", "life-data.js", "tree-scene.js", "atlas.js"]) assert.equal(assetResponses.get("/tree-atlas/"+name), 200, name);
    assert.equal(await page.$eval("#rotate", el => el.getAttribute("aria-pressed")), "false");
    assert.equal(await zoom(page), 100);
    const bounds = await (await page.$(canvas)).boundingBox();
    const x = Math.round(bounds.x + bounds.width * .5), y = Math.round(bounds.y + bounds.height * .53);
    const base = await frame(page);
    assert.ok(base.filter((v,i) => i % 4 === 3 && v > 12).length > 200, "Visible initial tree");
    assert.equal(difference(base, await frame(page)), 0, "Initial canvas is stable");
    let changed, restored;
    if (!touch) {
      const distance = Math.min(145, Math.floor(bounds.width * .25));
      const drag = async (from, to) => {
        await page.mouse.move(from,y);
        await page.mouse.down();
        await page.mouse.move(to,y,{steps:16});
        await page.mouse.up();
        await page.mouse.move(0,0);
      };
      await drag(x, x + distance);
      changed = difference(base, await frame(page));
      assert.ok(changed > .015, "Drag must move the rendered tree: " + changed);
      assert.equal(await zoom(page),100);
      await drag(x + distance, x);
      restored = difference(base, await frame(page));
      assert.ok(restored < .005, "Inverse drag should restore the original tree: " + restored);
      console.log(JSON.stringify({test:label, viewport:[1365,868], dragCssPixels:distance, changedPixelsPercent:percent(changed), reverseDifferencePercent:percent(restored), zoom:await zoom(page)}));
    } else {
      const client = await page.createCDPSession();
      const points = span => [{id:1,x:x-span/2,y},{id:2,x:x+span/2,y}];
      const gesture = async (type,touchPoints) => client.send("Input.dispatchTouchEvent",{type,touchPoints});
      const browserView = () => page.evaluate(() => [window.visualViewport.scale, window.scrollX, window.scrollY]);
      const startView = await browserView();
      await gesture("touchStart",points(80));
      for (const span of [96,112,128,144,160]) { await gesture("touchMove",points(span)); await sleep(35); }
      await settleZoom(page,200);
      const expandedZoom = await zoom(page);
      changed = difference(base, await frame(page));
      assert.ok(changed > .015, "Pinch must change the rendered tree: " + changed);
      assert.deepEqual(await browserView(), startView, "Tree pinch should leave the browser viewport stationary");
      for (const span of [144,128,112,96,80]) { await gesture("touchMove",points(span)); await sleep(35); }
      await gesture("touchEnd",[]);
      await settleZoom(page,100);
      restored = difference(base, await frame(page));
      assert.ok(restored < .005, "Reverse pinch should restore the original tree: " + restored);
      assert.deepEqual(await browserView(), startView);
      console.log(JSON.stringify({test:label, viewport:[390,844], touchSpanCssPixels:[80,160,80], zoomPercent:[100,expandedZoom,await zoom(page)], changedPixelsPercent:percent(changed), reverseDifferencePercent:percent(restored), browserScale:startView[0]}));
    }
    assert.deepEqual(errors, [], "Browser script exceptions");
    console.log(label+" passed, all four first-party assets loaded, no uncaught page errors.");
  } finally { await context.close(); }
}
(async () => {
  const browser = await puppeteer.launch({executablePath:process.env.CHROME_PATH,headless:true,timeout:25000,args:["--disable-dev-shm-usage"]});
  try {console.log(await browser.version());await check(browser,false);await check(browser,true);} finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
