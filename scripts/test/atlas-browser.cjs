const assert = require("node:assert/strict");
const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");
const vm = require("node:vm");
const puppeteer = require("puppeteer-core");

const atlasPath = "/tree/atlas";
const production = "https://thenucleon.com";
const options = {timeout: 10000};
const mime = {".js":"application/javascript", ".css":"text/css", ".svg":"image/svg+xml", ".webp":"image/webp", ".jpg":"image/jpeg", ".jpeg":"image/jpeg", ".png":"image/png", ".avif":"image/avif", ".woff2":"font/woff2", ".json":"application/json"};

async function fixture(directory) {
  const root = path.resolve(directory);
  const publicRoot = path.join(root,"public");
  const source = fs.readFileSync(path.join(root,"src/app/tree/atlas/route.ts"),"utf8")
    .replace(/import\s*\{\s*canonicalUrl,\s*serializeJsonLd\s*\}\s*from\s*"@\/lib\/seo";/,"")
    .replace(/export (const dynamic|function GET)/g,"$1");
  const get = vm.runInNewContext(source+"\nGET",{Response,canonicalUrl:url=>new URL(url,production).href,serializeJsonLd:JSON.stringify});
  const server = http.createServer(async (req,res)=>{
    try {
      const route = decodeURIComponent(new URL(req.url,"http://localhost").pathname);
      if (route===atlasPath) {
        const page=get();
        res.writeHead(page.status,{"Content-Type":page.headers.get("content-type")});
        return res.end(await page.text());
      }
      const file=path.resolve(publicRoot,"."+route);
      const type=mime[path.extname(file).toLowerCase()];
      if (!file.startsWith(publicRoot+path.sep) || !type || !fs.existsSync(file)) {
        res.writeHead(404);return res.end();
      }
      res.writeHead(200,{"Content-Type":type});fs.createReadStream(file).pipe(res);
    } catch(e) {res.writeHead(500);res.end(String(e));}
  });
  await new Promise((ok,fail)=>server.once("error",fail).listen(0,"127.0.0.1",ok));
  return {url:"http://127.0.0.1:"+server.address().port+atlasPath,close:()=>new Promise(ok=>server.close(ok))};
}

// Observe the text and curves actually being painted. Original canvas methods and
// their results are preserved. A clear starts a new sample, as it does on screen.
function observeTree() {
  window.atlasDrawSample={texts:[],curves:0};
  const proto=CanvasRenderingContext2D.prototype;
  const clear=proto.clearRect,fillText=proto.fillText,bezier=proto.bezierCurveTo;
  const roundRect=proto.roundRect;
  let captionBox;
  proto.roundRect=function(x,y,w,h,...radii) {
    if (this.canvas.id==="tree") captionBox={x,y,w,h};
    return roundRect.call(this,x,y,w,h,...radii);
  };
  proto.clearRect=function(...args) {
    if (this.canvas.id==="tree") window.atlasDrawSample={texts:[],curves:0};
    return clear.apply(this,args);
  };
  proto.bezierCurveTo=function(...args) {
    if (this.canvas.id==="tree") window.atlasDrawSample.curves++;
    return bezier.apply(this,args);
  };
  proto.fillText=function(text,x,y,...rest) {
    if (this.canvas.id==="tree") {
      const box=this.measureText(text);
      window.atlasDrawSample.texts.push({
        name:String(text),captionBox,left:x-box.actualBoundingBoxLeft,right:x+box.actualBoundingBoxRight,
        top:y-box.actualBoundingBoxAscent,bottom:y+box.actualBoundingBoxDescent
      });
    }
    return fillText.call(this,text,x,y,...rest);
  };
}

async function open(page,url) {
  const res=await page.goto(url,{waitUntil:"load",timeout:45000});
  assert.equal(res?.status(),200,url);
  await page.waitForFunction(()=>typeof LIFE_DATA!=="undefined" && LIFE_DATA.nodes.length && document.querySelector("#domain-list button") && document.querySelector("#kin-form"),options);
}
const visible=(page,selector)=>page.waitForSelector(selector,{visible:true,...options});
async function use(page,selector,mobile) {
  await visible(page,selector);
  if(mobile) await page.tap(selector);
  else await page.click(selector);
}
async function confirmSelection(page,id) {
  await page.waitForFunction(()=>!document.querySelector("#dialog").open,options);
  const data=await page.evaluate(id=>{
    const nodes=new Map(LIFE_DATA.nodes.map(n=>[n.id,n]));
    const lineage=[];
    for(let n=nodes.get(id);n;n=nodes.get(n.parent))lineage.unshift(n.name);
    const readout=document.querySelector("#readout");
    return {lineage,text:readout.innerText,scope:document.querySelector("#scope-counter").textContent,
      selected:document.querySelector("#inspection h2")?.textContent,pathOverflows:readout.scrollWidth>readout.clientWidth+2 && getComputedStyle(readout).textOverflow==="ellipsis"};
  },id);
  assert.equal(data.selected,data.lineage.at(-1));
  let last=-1;
  for(const name of data.lineage){
    const i=data.text.indexOf(name,last+1);
    assert.ok(i>last,"Missing or out of order breadcrumb "+name+" in "+data.text);last=i;
  }
  assert.equal(data.pathOverflows,false,"Full breadcrumb is visibly accessible");
  assert.match(data.scope,/1 species selected/i);
}

async function inspectSearchField(page,mobile) {
  const sel="#dialog[open] input[type=search]";
  await visible(page,sel);
  const info=await page.$eval(sel,input=>{
    const row=input.closest("label")||input.parentElement;
    const box=input.getBoundingClientRect(),outer=row.getBoundingClientRect(),svg=row.querySelector("svg");
    const icon=svg?.getBoundingClientRect();
    const x=box.x+box.width/2,y=box.y+box.height/2;
    return {w:box.width,h:outer.height,icon:icon?[icon.width,icon.height]:null,focused:document.activeElement===input,
      hit:document.elementFromPoint(x,y)===input,x,y};
  });
  assert.ok(info.focused,"Search receives focus on opening");
  assert.ok(info.w>135 && info.h<75 && info.icon?.every(x=>x>0&&x<=32),"Usable input and icon dimensions: "+JSON.stringify(info));
  assert.ok(info.hit,"Input accepts a hit at its visible center");
  if(mobile) await page.touchscreen.tap(info.x,info.y);
  else await page.mouse.click(info.x,info.y);
  return sel;
}

async function checkSearch(page,mobile) {
  await use(page,"#search-launch",mobile);
  let input=await inspectSearchField(page,mobile);
  await page.keyboard.type("square archaeon");
  await visible(page,".search-list .result");
  assert.match(await page.$eval(".search-list .result",e=>e.innerText),/Square archaeon/);
  await use(page,".search-list .result",mobile);
  await confirmSelection(page,"square-archaeon");

  await page.keyboard.press("/");
  input=await inspectSearchField(page,mobile);
  await page.keyboard.type("Rhincodon typus");
  assert.equal(await page.$eval(input,e=>e.value),"Rhincodon typus");
  await page.keyboard.press("Enter");
  await confirmSelection(page,"shark");

  await use(page,"#guide",mobile);
  await inspectSearchField(page,mobile);
  assert.match(await page.$eval("#dialog-body .input-group-caption",e=>e.textContent),/65 species/i);
  await page.keyboard.type("Amphiprion ocellaris");
  assert.match(await page.$eval(".search-list .result",e=>e.innerText),/clownfish/i);
  await page.keyboard.press("ArrowDown");
  assert.ok(await page.evaluate(()=>document.activeElement.matches(".search-list .result")));
  await page.keyboard.press("Enter");
  await confirmSelection(page,"clownfish");

  await use(page,"#search-launch",mobile);
  await inspectSearchField(page,mobile);
  await page.keyboard.type("no such atlas species");
  assert.equal(await page.$$(".search-list .result").then(rows=>rows.length),0);
  await visible(page,".search-list .empty");
  await use(page,"#dialog-close",mobile);
  await use(page,"#search-launch",mobile);
  await page.keyboard.press("Escape");
  await page.waitForFunction(()=>!document.querySelector("#dialog").open,options);
}

async function index(page,mobile) {
  if(mobile && !await page.$eval("#sidebar",e=>e.classList.contains("is-open"))) await use(page,"#mobile-index",true);
}
async function checkFilters(page,mobile) {
  const domains=["Archaea","Eukaryotes","Bacteria"];
  for (const name of domains) {
    await index(page,mobile);
    const sel='#domain-list button[aria-label^="'+name+',"]';
    const count=await page.$eval(sel,e=>Number(e.querySelector(".ncount").textContent));
    assert.ok(count>0);
    await use(page,sel,mobile);
    assert.equal(await page.$eval(sel,e=>e.getAttribute("aria-pressed")),"true");
    assert.match(await page.$eval("#scope-counter",e=>e.textContent),new RegExp("\\b"+count+" lineages\\b","i"));
  }
  await use(page,"#reset",mobile);
  assert.match(await page.$eval("#scope-counter",e=>e.textContent),/120 lineages/i);
}
async function checkPhotos(page,mobile) {
  await use(page,"#reset",mobile);await index(page,mobile);
  const cards=[];
  while(cards.length<12) {
    await visible(page,"#feature-card");
    const name=await page.$eval("#feature-title",e=>e.innerText);
    if(cards.length && name===cards[0].name) break;
    assert.ok(name&&!cards.some(c=>c.name===name),"Unique carousel names");
    const photo=await page.$eval("#feature-photo",async img=>{
      await img.decode();
      const box=img.getBoundingClientRect(),src=new URL(img.currentSrc);
      const c=document.createElement("canvas");c.width=64;c.height=48;
      const ctx=c.getContext("2d");ctx.drawImage(img,0,0,64,48);
      const d=ctx.getImageData(0,0,64,48).data,colors=new Set();
      for(let i=0;i<d.length;i+=4)if(d[i+3]>127)colors.add((d[i]>>4)+","+(d[i+1]>>4)+","+(d[i+2]>>4));
      return {src:src.pathname,local:src.origin===location.origin,native:[img.naturalWidth,img.naturalHeight],
        rendered:[box.width,box.height],colors:colors.size,visible:!img.hidden&&getComputedStyle(img).visibility==="visible"};
    });
    assert.ok(photo.local&&photo.visible&&photo.colors>18&&photo.native.every(x=>x>=100)&&photo.rendered.every(x=>x>=100),
      "Locally hosted, visible, decoded photograph for "+name+" "+JSON.stringify(photo));
    cards.push({name,...photo});
    await use(page,"#feature-next",mobile);
  }
  assert.equal(cards.length,3);assert.equal(new Set(cards.map(c=>c.src)).size,3);
  assert.deepEqual(cards.map(c=>c.name).sort(),["Button mushroom","English oak","Giant Pacific octopus"].sort());
  await use(page,"#feature-prev",mobile);
  assert.equal(await page.$eval("#feature-title",e=>e.innerText),cards.at(-1).name);
  await use(page,"#about",mobile);
  const credits=await page.$$eval("#dialog-body .credit",rows=>rows.map(p=>({text:p.innerText,urls:[...p.querySelectorAll("a")].map(a=>a.href)})));
  for(const card of cards)assert.ok(credits.some(c=>c.text.includes(card.name)&&c.urls.some(url=>url.startsWith("https://"))),
    "Source and attribution for "+card.name);
  await use(page,"#dialog-close",mobile);
  console.log("Decoded photos "+JSON.stringify(cards.map(c=>({species:c.name,size:c.native,colors:c.colors}))));
}

async function checkTreeData(page) {
  const data=await page.evaluate(()=>{
    const nodes=LIFE_DATA.nodes,byId=new Map(nodes.map(n=>[n.id,n])),parents=new Set(nodes.map(n=>n.parent));
    function pathOf(id) {
      const p=[];
      for(let n=byId.get(id);n;n=byId.get(n.parent)){if(p.includes(n.id))throw Error("Cycle at "+n.id);p.unshift(n.id);}
      return p;
    }
    const paths=Object.fromEntries(nodes.map(n=>[n.id,pathOf(n.id)]));
    const leaves=nodes.filter(n=>!parents.has(n.id));
    return {count:nodes.length,species:leaves.length,parent:Object.fromEntries(nodes.map(n=>[n.id,n.parent])),
      names:Object.fromEntries(nodes.map(n=>[n.id,n.name+" "+n.latin])),paths,note:LIFE_DATA.note};
  });
  assert.equal(data.count,120);assert.equal(data.species,65);
  for(const p of Object.values(data.paths))assert.equal(p[0],"life");
  assert.equal(data.parent.eukaryotes,"asgard");assert.ok(data.paths.eukaryotes.includes("archaea"));
  assert.ok(data.paths.shark.some(id=>/chondrichthyes|sharks and rays|cartilaginous fishes/i.test(data.names[id])));
  assert.ok(data.paths.clownfish.some(id=>/actinopter|ray.finned/i.test(data.names[id])));
  const shared=(a,b)=>data.paths[a].filter(id=>data.paths[b].includes(id)).at(-1);
  assert.equal(shared("shark","blue-whale"),"jawed-vertebrates");
  assert.equal(shared("human","blue-whale"),"placentals");
  assert.match(data.note,/archae/i);
  return data;
}

async function capture(page,required) {
  await page.waitForFunction(names=>names.every(name=>window.atlasDrawSample?.texts.some(t=>t.name===name)),options,required);
  const shot=await page.evaluate(()=>{
    const rect=document.querySelector("#tree").getBoundingClientRect();
    return {...window.atlasDrawSample,width:rect.width,height:rect.height,zoom:parseInt(document.querySelector("#zoom-level").textContent)};
  });
  assert.ok(shot.width>=240 && shot.height>=85);
  assert.ok(shot.curves<=160,"Excess unnamed curves in one frame: "+shot.curves);
  for(const [i,a] of shot.texts.entries()){
    assert.ok(a.left>=-1&&a.right<=shot.width+1&&a.top>=-1&&a.bottom<=shot.height+1,"Clipped label "+a.name);
    for(const b of shot.texts.slice(i+1))assert.ok(a.left>=b.right || a.right<=b.left || a.top>=b.bottom || a.bottom<=b.top,"Overlapping canvas labels "+a.name+" and "+b.name);
  }
  return shot;
}

async function checkComparisons(page,url,mobile) {
  await open(page,url+"?compare=1");
  await visible(page,"#kin-result");
  assert.equal(await page.$eval("#kin-first",e=>e.value),"Human");
  assert.equal(await page.$eval("#kin-second",e=>e.value),"Blue whale");
  assert.equal(await page.$eval("#kin-result",e=>e.dataset.ancestor),"placentals");
  assert.match(await page.$eval("#scope-counter",e=>e.textContent),/comparing 2 species/i);
  const frame=await capture(page,["Human","Blue whale","Placental mammals"]);
  assert.ok(frame.zoom<400,"Default comparison zoom "+frame.zoom);
  console.log("Human and blue whale compared at "+frame.zoom+"%; labels "+frame.texts.map(t=>t.name).join(", "));
  await use(page,"#kin-paths summary",mobile);
  await visible(page,"#kin-path-list li");
  const paths=await page.$$eval("#kin-path-list li",els=>els.map(e=>e.innerText));
  assert.ok(paths.some(p=>/Placental mammals.*Great apes.*Human/.test(p)),JSON.stringify(paths));
  assert.ok(paths.some(p=>/Placental mammals.*Blue whale/.test(p)),JSON.stringify(paths));
  await use(page,"#kin-paths summary",mobile);
  assert.equal(await page.$eval("#kin-paths",e=>e.open),false);
  await use(page,"#labels",mobile);
  await page.waitForFunction(()=>window.atlasDrawSample.texts.length===0,options);
  await use(page,"#labels",mobile);
  await capture(page,["Human","Blue whale","Placental mammals"]);
  await open(page,url+"?compare=human&with=blue-whale");await visible(page,"#kin-result");
  await open(page,url+"?challenge=whale");await visible(page,'[data-choice="shark"]');
  assert.equal(await page.$eval("#kin-answer",e=>e.hidden),true);
  await use(page,'[data-choice="shark"]',mobile);await visible(page,"#kin-answer");
  assert.match(await page.$eval("#kin-answer",e=>e.innerText),/jawed vertebrates/i);
  assert.match(await page.$eval("#scope-counter",e=>e.textContent),/tracing 3 species/i);
  assert.equal(new URL(page.url()).searchParams.get("challenge"),"whale");
}

async function checkHumanLabels(page,mobile) {
  await use(page,"#search-launch",mobile);
  await page.keyboard.type("human");
  await use(page,".search-list .result",mobile);
  await confirmSelection(page,"human");
  await page.waitForFunction(()=>document.querySelector("#zoom-level").textContent==="310%",options);
  const intermediate = ["Jawed vertebrates","Bony vertebrates","Lobe-finned vertebrates","Tetrapods","Amniotes"];
  const ancestry = await page.$$eval("#inspection .ancestry button",links=>links.map(link=>link.textContent));
  assert.ok(intermediate.every(name=>ancestry.includes(name)),"Every intermediate group remains in the ancestry list");

  let initialGroups;
  for (const state of ["selection","zoom","orbit"]) {
    if (state==="zoom") {
      await use(page,"#zoom-in",mobile);
      await page.waitForFunction(()=>parseInt(document.querySelector("#zoom-level").textContent)>310,options);
    }
    if (state==="orbit") {
      await page.focus("#tree");
      await page.keyboard.press("ArrowRight");
      await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    }
    const shot=await capture(page,["Human"]);
    const names=shot.texts.map(label=>label.name);
    assert.ok(names.some(name=>ancestry.includes(name)),"Show a named ancestor alongside Human");
    const cluster=names.filter(name=>intermediate.includes(name));
    if (state==="selection") {
      assert.ok(cluster.length<=3,"Crowded vertebrate labels at 310%: "+cluster.join(", "));
      initialGroups=names.filter(name=>ancestry.includes(name));
    } else if (state==="zoom" && page.viewport().width===1850) {
      assert.ok(names.some(name=>ancestry.includes(name) && !initialGroups.includes(name)),
        "Zooming in should reveal additional ancestral detail at the reported viewport");
    }
    let minimumGap=Infinity;
    for (const [i,label] of shot.texts.entries()) {
      const a=label.captionBox;
      for (const other of shot.texts.slice(i+1)) {
        const b=other.captionBox;
        const horizontal=Math.max(b.x-a.x-a.w,a.x-b.x-b.w);
        const vertical=Math.max(b.y-a.y-a.h,a.y-b.y-b.h);
        minimumGap=Math.min(minimumGap,Math.hypot(Math.max(0,horizontal),Math.max(0,vertical)));
        assert.ok(horizontal>=16 || vertical>=10,
          "Crowded label backgrounds during "+state+": "+label.name+" and "+other.name);
      }
    }
    console.log("Human "+state+" at "+page.viewport().width+"px and "+shot.zoom+
      "%; nearest caption backgrounds "+Math.floor(minimumGap)+"px apart; visible: "+names.join(", "));
  }
  await use(page,"#reset",mobile);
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

async function run(browser,url,mobile) {
  const ctx=await browser.createBrowserContext(),page=await ctx.newPage(),errors=[];
  try {
    await page.setViewport(mobile?{width:390,height:844,deviceScaleFactor:1,isMobile:true,hasTouch:true}:{width:1536,height:858,deviceScaleFactor:1});
    await page.emulateMediaFeatures([{name:"prefers-reduced-motion",value:"reduce"}]);
    await page.evaluateOnNewDocument(observeTree);
    page.on("pageerror",e=>{errors.push(e.message);console.error(e.stack);});
    await open(page,url);
    await checkTreeData(page);
    await checkSearch(page,mobile);
    await checkHumanLabels(page,mobile);
    if (!mobile) {
      const original=page.viewport();
      await page.setViewport({...original,width:1850,height:1037});
      await checkHumanLabels(page,false);
      await page.setViewport(original);
    }
    await checkFilters(page,mobile);
    await checkPhotos(page,mobile);
    await checkComparisons(page,url,mobile);
    await use(page,"#reset",mobile);
    await capture(page,["Archaea","Eukaryotes"]);
    for(let i=0;i<7;i++)await use(page,"#zoom-in",mobile);
    await page.waitForFunction(()=>parseInt(document.querySelector("#zoom-level").textContent)>300,options);
    const zoom=await capture(page,[]);
    assert.ok(zoom.texts.length<=14,"Too many high-zoom labels: "+zoom.texts.length);
    const spill=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);assert.ok(spill<=1,"Page horizontal overflow");
    if(!mobile)await matrix(page);
    assert.deepEqual(errors,[]);
    console.log((mobile?"MOBILE":"DESKTOP")+" PASS: both search fields accept pointer and keyboard input, full breadcrumbs, counters, real images, taxonomy, example link, quiz and canvas labels");
  } finally {await ctx.close();}
}

(async()=>{
  const local=process.argv[2]==="--fixture"?await fixture(process.argv[3]||"."):null;
  const url=local?local.url:production+atlasPath;
  let browser;
  try{
    browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH,headless:true,timeout:30000,args:["--disable-dev-shm-usage"]});
    console.log(await browser.version(),url);
    await run(browser,url,false);await run(browser,url,true);
  } finally {if(browser)await browser.close();if(local)await local.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
