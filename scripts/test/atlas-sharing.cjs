const puppeteer=require("puppeteer-core");
const assert=require("node:assert/strict");
const origin="https://thenucleon.com";
const atlas=origin+"/tree/atlas";
const wait={timeout:12000,visible:true};

async function readCopy(page,expected) {
  await page.evaluate(()=>navigator.clipboard.writeText("atlas-check-empty"));
  await page.click("#kin-share");
  const observed=await page.waitForFunction(async()=>{
    const status=document.querySelector("#kin-share-status").textContent.trim();
    if(status==="Link copied.") return {url:await navigator.clipboard.readText(),status};
    const box=document.querySelector("#kin-share-url");
    return box&&!box.hidden&&box.value?{url:box.value,status}:false;
  },{timeout:10000});
  const result=await observed.jsonValue();
  assert.equal(result.url,expected);
  return result;
}
async function go(page,url) {
  const res=await page.goto(url,{waitUntil:"domcontentloaded",timeout:25000});
  assert.equal(res.status(),200,url);
}
(async()=>{
  const browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH,headless:true,timeout:20000});
  try {
    const sender=await browser.createBrowserContext(),recipient=await browser.createBrowserContext();
    await sender.overridePermissions(origin,["clipboard-read","clipboard-sanitized-write"]);
    const p=await sender.newPage(),q=await recipient.newPage();
    await p.bringToFront();
    await go(p,atlas+"?compare=1");
    await p.waitForSelector("#kin-result[data-ancestor=placentals]",wait);
    assert.equal(await p.$eval("#scope-counter",e=>e.textContent.trim()),"Comparing 2 species");
    const pair=await readCopy(p,atlas+"?compare=human&with=blue-whale");
    await go(q,pair.url);
    await q.waitForSelector("#kin-result[data-ancestor=placentals]",wait);
    assert.equal(await q.$eval("#kin-ancestor",e=>e.textContent.trim()),"Placental mammals");
    assert.deepEqual(await q.$$eval("#kin-form input",els=>els.map(e=>e.value)),["Human","Blue whale"]);
    console.log("Public comparison link received in separate browser context:",JSON.stringify(pair));

    await p.bringToFront();await go(p,atlas+"?challenge=whale");
    await p.waitForSelector('[data-choice="human"]',wait);
    await p.click('[data-choice="human"]');await p.waitForSelector("#kin-answer",wait);
    const challenge=await readCopy(p,atlas+"?challenge=whale");
    await go(q,challenge.url);
    await q.waitForSelector('[data-choice="shark"]',wait);
    assert.equal(await q.$eval("#kin-answer",e=>e.hidden),true);
    assert.equal(await q.$eval("#kin-verdict",e=>e.textContent.trim()),"");
    console.log("Public solved challenge link received unanswered in separate browser context:",JSON.stringify(challenge));
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
