const assert = require("node:assert/strict");
const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");
const vm = require("node:vm");
const puppeteer = require("puppeteer-core");

const routePath = "/tree/atlas";
const production = "https://thenucleon.com";
const timeout = {timeout: 9000};

// The preview serves the same GET handler, markup, and assets as the feature
// branch. Only the two SEO helpers are supplied by this minimal server.
async function serveFixture(directory) {
  const root = path.resolve(directory);
  let source = fs.readFileSync(path.join(root, "src/app/tree/atlas/route.ts"), "utf8");
  source = source.replace(/import\s*\{\s*canonicalUrl,\s*serializeJsonLd\s*\}\s*from\s*"@\/lib\/seo";/,"");
  source = source.replace(/export (const dynamic|function GET)/g, "$1");
  const sandbox = {Response, canonicalUrl: url => new URL(url, production).href, serializeJsonLd: JSON.stringify};
  const get = vm.runInNewContext(source + "\nGET", sandbox);
  const server = http.createServer(async (request, response) => {
    try {
      const url = new URL(request.url, "http://localhost");
      if (url.pathname === routePath) {
        const page = get();
        response.writeHead(page.status, { "Content-Type": page.headers.get("content-type") });
        return response.end(await page.text());
      }
      if (url.pathname !== "/icon.svg" && !/^\/tree-atlas\/[a-zA-Z0-9.-]+\.(?:js|css|svg)$/.test(url.pathname)) {
        response.writeHead(404);return response.end();
      }
      const type = {".js":"application/javascript", ".css":"text/css", ".svg":"image/svg+xml"}[path.extname(url.pathname)];
      const body = fs.readFileSync(path.join(root,"public",url.pathname.slice(1)));
      response.writeHead(200,{ "Content-Type":type });response.end(body);
    } catch(error) { response.writeHead(500);response.end(String(error)); }
  });
  await new Promise((resolve,reject)=>server.once("error",reject).listen(0,"127.0.0.1",resolve));
  return {url:"http://127.0.0.1:" + server.address().port + routePath, close:()=>new Promise(resolve=>server.close(resolve))};
}

async function open(page, url) {
  const response = await page.goto(url, {waitUntil:"load",timeout:35000});
  assert.equal(response.status(), 200, url);
  await page.waitForFunction(()=>{
    const scope=document.querySelector("#scope-counter")?.textContent || "";
    return /115 lineages|[23] species/.test(scope) && document.querySelector("#kinship-open");
  },timeout);
}
async function shown(page, css) {
  return page.evaluate(selector=>{
    const e=document.querySelector(selector);return !!(e && e.getClientRects().length);
  },css);
}
async function waitShown(page, css) {
  return page.waitForSelector(css,{visible:true,...timeout});
}
async function sharedLink(page) {
  await page.click("#kin-share");
  const link=await page.waitForFunction(async()=>{
    const fallback=document.querySelector("#kin-share-url");
    if(fallback && fallback.getClientRects().length && fallback.value) return fallback.value;
    try {return (await navigator.clipboard.readText()) || false;} catch {return false;}
  },timeout);
  return String(await link.jsonValue());
}
async function setInput(page, selector, value) {
  await page.$eval(selector,(e,s)=>{e.value=s;e.dispatchEvent(new Event("input",{bubbles:true}));e.dispatchEvent(new Event("change",{bubbles:true}));},value);
}
async function pair(page, one, two, ancestor) {
  await waitShown(page, "#kin-first");
  await setInput(page,"#kin-first",one);await setInput(page,"#kin-second",two);
  await page.click("#kin-submit");
  await page.waitForFunction(id=>document.querySelector("#kin-result")?.dataset.ancestor===id,timeout,ancestor);
}
async function frame(page) {
  return page.evaluate(async()=>{
    const tree=document.querySelector("#tree");
    const copy=document.createElement("canvas");copy.width=192;copy.height=128;
    const ctx=copy.getContext("2d",{willReadFrequently:true});
    const start=performance.now();
    let sample;
    // Resizing the panel can clear the canvas backing buffer before its scheduled repaint.
    do {
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
      const r=tree.getBoundingClientRect();
      ctx.clearRect(0,0,192,128);ctx.drawImage(tree,0,0,192,128);
      const pixels=ctx.getImageData(0,0,192,128).data;
      let painted=0;for(let i=3;i<pixels.length;i+=4)if(pixels[i]>30)painted++;
      sample={w:r.width,h:r.height,buffer:[tree.width,tree.height],painted,pixels};
    } while(sample.painted<=300 && performance.now()-start<2500);
    return {...sample,pixels:[...sample.pixels]};
  });
}
function drawn(image) {
  assert.ok(image.w>=210 && image.h>=90,"Canvas must remain visible and usable: "+image.w+"x"+image.h);
  assert.ok(image.painted>300,"Canvas must contain rendered tree geometry: "+image.painted+" painted pixels, "+image.w+"x"+image.h+" CSS, "+image.buffer.join("x")+" backing buffer");
}
function difference(a,b) {
  let changed=0;
  for(let i=0;i<a.pixels.length;i+=4) {
    const am=a.pixels[i+3]/255,bm=b.pixels[i+3]/255;
    if([0,1,2].some(j=>Math.abs(a.pixels[i+j]*am-b.pixels[i+j]*bm)>12))changed++;
  }
  return changed/(a.pixels.length/4);
}
async function checkGuess(page, choice) {
  assert.equal(await shown(page,"#kin-answer"),false,"Opened or shared quiz starts unsolved");
  const before=await frame(page);drawn(before);
  await page.click('[data-choice="'+choice+'"]');
  await waitShown(page,"#kin-answer");
  assert.match(await page.$eval("#kin-answer",x=>x.textContent),/placental mammal/i);
  const verdict=await page.$eval("#kin-verdict",e=>e.textContent);
  assert.ok(choice==="human" ? /correct/i.test(verdict) : !/\bcorrect\b/i.test(verdict), "Feedback matches the guess: " + verdict);
  const after=await frame(page);drawn(after);
  assert.ok(difference(before,after)>.006,"Answer highlights should visibly alter the canopy");
}

async function matrix(page) {
  // Use a fresh instance of the actual UI in a blank tab. Keep real DOM form
  // submission and selection logic while isolating the bulk loop from the
  // renderer and the browser's navigation flood limit. The end-to-end cases
  // exercise real navigation, rendering, and sharing outside this matrix.
  const assets=await page.evaluate(async()=>{
    const sourceUrl=[...document.scripts].map(s=>s.src).find(s=>s && new URL(s).pathname.endsWith("/kinship.js"));
    if(!sourceUrl)throw Error("No production kinship.js script");
    const response=await fetch(sourceUrl);
    if(!response.ok) throw Error("Could not retrieve served kinship.js");
    return {source:await response.text(),nodes:LIFE_DATA.nodes};
  });
  const harness=await page.browserContext().newPage();
  await harness.setContent('<button id="kinship-open">Open</button><div id="kinship"></div>');
  await harness.addScriptTag({content:assets.source});
  const result=await harness.evaluate(nodes=>{
    const win=window,doc=document;
    win.history.pushState=()=>{};win.history.replaceState=()=>{};
    const byId=new Map(nodes.map(n=>[n.id,n]));
    const parents=new Set(nodes.map(n=>n.parent));const leaves=nodes.filter(n=>!parents.has(n.id));
    const pathOf=n=>{const ids=[];while(n){ids.unshift(n.id);n=byId.get(n.parent);}return ids;};
    let received, checked=0;const failures=[];
    win.createKinship({nodes,showPaths:(paths,ancestor)=>{received={paths,ancestor};},clearPaths:()=>{}});
    doc.querySelector("#kinship-open").click();doc.querySelector("#kin-mode-compare").click();
    const assign=(css,node)=>{const inp=doc.querySelector(css);inp.value=node.name;inp.dispatchEvent(new win.Event("input",{bubbles:true}));inp.dispatchEvent(new win.Event("change",{bubbles:true}));};
    for(let i=0;i<leaves.length;i++)for(let j=i+1;j<leaves.length;j++) {
      const a=leaves[i],b=leaves[j],pa=pathOf(a),pb=pathOf(b);
      const shared=pa.filter(id=>pb.includes(id)).at(-1);
      received=null;assign("#kin-first",a);assign("#kin-second",b);doc.querySelector("#kin-submit").click();
      const stated=doc.querySelector("#kin-result")?.dataset.ancestor;
      if(stated!==shared||received?.ancestor!==shared||JSON.stringify(received.paths)!==JSON.stringify([pa,pb])) {
        failures.push([a.id,b.id,shared,stated,received?.ancestor]);if(failures.length>=3)break;
      }
      checked++;
    }
    return {species:leaves.length,pairs:checked,failures};
  },assets.nodes);
  await harness.close();
  assert.equal(result.species,65);assert.deepEqual(result.failures,[]);assert.equal(result.pairs,2080);
  console.log("PAIR MATRIX "+JSON.stringify(result));
}

async function run(browser, atlas, mobile) {
  const context=await browser.createBrowserContext(),page=await context.newPage(),errors=[];
  try {
    await page.setViewport(mobile?{width:390,height:844,isMobile:true,hasTouch:true,deviceScaleFactor:1}:{width:1365,height:868,deviceScaleFactor:1});
    await page.emulateMediaFeatures([{name:"prefers-reduced-motion",value:"reduce"}]);
    const siteOrigin=new URL(atlas).origin;
    await context.overridePermissions(siteOrigin,["clipboard-read","clipboard-sanitized-write"]);
    await page.bringToFront();
    page.on("pageerror",e=>{errors.push(e.message);console.error("Atlas page error: "+e.stack);});
    if (!mobile && siteOrigin === production) {
      const landing = await page.goto(production + "/tree", {waitUntil:"domcontentloaded",timeout:35000});
      assert.equal(landing.status(), 200);
      const link = 'a[href="/tree/atlas?challenge=whale"]';
      await page.waitForSelector(link, {visible:true,...timeout});
      await page.click(link);
      await waitShown(page,'[data-choice="shark"]');
      assert.equal(new URL(page.url()).searchParams.get("challenge"),"whale");
      assert.equal(await shown(page,"#kin-answer"),false);
      console.log("CATALOG PASS: public Tree of Life link opens an unanswered challenge");
    }
    await open(page,atlas);
    await page.click("#kinship-open");await waitShown(page,'[data-choice="human"]');
    assert.equal(new URL(page.url()).searchParams.get("challenge"),"whale");
    await checkGuess(page,mobile?"shark":"human");
    // A solved quiz's URL must still be an unsolved challenge for its recipient.
    const shareURL=await sharedLink(page);
    assert.equal(shareURL,siteOrigin+routePath+"?challenge=whale");
    await open(page,shareURL);await waitShown(page,'[data-choice="shark"]');
    await checkGuess(page,mobile?"human":"shark");
    await page.click("#kin-mode-compare");
    await pair(page,"Homo sapiens","Blue whale","placentals");
    const b=new URL(page.url());assert.equal(b.searchParams.get("compare"),"human");assert.equal(b.searchParams.get("with"),"blue-whale");
    await page.evaluate(()=>navigator.clipboard.writeText(""));
    assert.equal(await sharedLink(page),b.href);
    await open(page,b.href);await waitShown(page,"#kin-result");
    assert.equal(await page.$eval("#kin-result",e=>e.dataset.ancestor),"placentals");
    await pair(page,"Rhincodon typus","blue-whale","vertebrates");
    await pair(page,"Human","Giant Pacific octopus","bilaterians");
    await waitShown(page,"#kin-result");
    const front=await frame(page);drawn(front);
    const zoomBefore=await page.$eval("#zoom-level",e=>parseInt(e.textContent));
    await page.click(zoomBefore>=500?"#zoom-out":"#zoom-in");
    await page.waitForFunction(z=>parseInt(document.querySelector("#zoom-level").textContent)!==z,timeout,zoomBefore);
    await setInput(page,"#kin-first","human");await setInput(page,"#kin-second","Homo sapiens");
    await page.click("#kin-submit");await waitShown(page,"#kin-error");
    assert.ok(await page.$eval("#kin-error",e=>!!e.textContent.trim()),"Duplicate choices give feedback");
    const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
    assert.ok(overflow<=1,"No horizontal overflow");
    await page.click("#kin-close");
    assert.equal(await shown(page,"#kin-result"),false);
    assert.equal(new URL(page.url()).searchParams.has("compare"),false);
    await open(page,atlas);await page.click("#kinship-open");await waitShown(page,'[data-choice="human"]');
    await page.goBack({waitUntil:"domcontentloaded",timeout:10000});await page.waitForFunction(()=>!new URL(location.href).searchParams.has("challenge"),timeout);
    assert.equal(await shown(page,'[data-choice="human"]'),false,"Browser back closes quiz");
    if(!mobile)await matrix(page);
    assert.deepEqual(errors,[],"No uncaught page errors");
    console.log((mobile?"MOBILE":"DESKTOP")+" PASS: hidden reveal, both answers, scientific/common names, comparison links, distinct species, history, rendered canvas and zoom");
  } finally {await context.close();}
}

(async()=>{
  const fixture=process.argv[2]==="--fixture"?await serveFixture(process.argv[3]||"."):null;
  const atlas=fixture?fixture.url:production+routePath;
  let browser;
  try {
    browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH,headless:true,timeout:25000,args:["--disable-dev-shm-usage"]});
    console.log(await browser.version(),atlas);
    await run(browser,atlas,false);await run(browser,atlas,true);
  } finally {if(browser)await browser.close();if(fixture)await fixture.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
