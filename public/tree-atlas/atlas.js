(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const icons = {
    orbit:'<ellipse cx="12" cy="12" rx="10" ry="4.7" transform="rotate(-37 12 12)"/><circle cx="12" cy="12" r="3"/><path d="M5 5.5a9 9 0 0 1 14 11"/>',
    book:'<path d="M12 6c-3-2-6-2-9-1v14c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1Zm0 0v14"/>',
    search:'<circle cx="10.5" cy="10.5" r="6.8"/><path d="m16 16 5 5"/>',
    panel:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16"/>',
    tree:'<path d="M12 21V9m0 6L6 9m6 8 6-6"/><circle cx="5" cy="7.5" r="2"/><circle cx="12" cy="6" r="2"/><circle cx="19" cy="9.5" r="2"/>',
    bacteria:'<g transform="rotate(35 12 12)"><rect x="7" y="3" width="10" height="18" rx="5"/><path d="M10 8h2m0 4h2m-4 4h1"/></g>',
    archaea:'<path d="M7 7c1-5 9-4 10 0l2 7c1 5-4 8-8 6L5 16c-4-3-1-7 2-9Z"/><path d="M10 10h.1M14 14h.1m-5 1h.1" stroke-width="2.7"/>',
    eukaryotes:'<path d="M21 11c0 5-4 9-9 9-6 0-10-5-8-10s6-8 11-6c4 1 6 3 6 7Z"/><circle cx="12" cy="11.5" r="3"/><path d="M6.6 13.5h.1m10-5h.1"/>',
    left:'<path d="m14 6-6 6 6 6"/>',right:'<path d="m9 6 6 6-6 6"/>',close:'<path d="m6 6 12 12M18 6 6 18"/>',
    target:'<circle cx="12" cy="12" r="6.5"/><path d="M12 2v5m0 10v5M2 12h5m10 0h5"/><circle cx="12" cy="12" r="1"/>',
    info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-9h.01" stroke-width="2"/>',
    plus:'<path d="M12 5v14M5 12h14"/>',minus:'<path d="M5 12h14"/>',
    rotate:'<path d="M19 7a8 8 0 1 0 1 9m0-13v5h-5"/>',
    label:'<path d="m3 4 8-.1 10 10-7 7L3 10V4Z"/><circle cx="7.8" cy="7.9" r="1"/>',
    fit:'<path d="M8 4H4v4m12-4h4v4M4 16v4h4m12-4v4h-4"/>',
    mouse:'<rect x="6" y="2" width="12" height="20" rx="6"/><path d="M12 6v4"/>'
  };
  const makeIcon = name => '<svg viewBox="0 0 24 24" focusable="false" aria-hidden="true">'+icons[name]+'</svg>';
  document.querySelectorAll('[data-icon]').forEach(el => {el.innerHTML=makeIcon(el.dataset.icon);});
  const nodes = LIFE_DATA.nodes;
  const byId = new Map(nodes.map(n => [n.id,n]));
  const domains = ['bacteria','archaea','eukaryotes'];
  const colors = {life:'#bfdfa7',bacteria:'#55dfad',archaea:'#efb96b',eukaryotes:'#bca3f4'};
  const children = new Map(nodes.map(n => [n.id,[]]));
  nodes.forEach(n => {if(n.parent) children.get(n.parent).push(n);});
  function pathFor(id) {
    const result=[];
    for(let n=byId.get(id);n;n=byId.get(n.parent)) result.unshift(n);
    return result;
  }
  // Eukaryote ancestry also passes through Archaea. Use the closest
  // browsing group for the mutually exclusive colors and filter counts.
  const domainOf = new Map(nodes.map(n => {
    const group = pathFor(n.id).reverse().find(ancestor => domains.includes(ancestor.id));
    return [n.id, group?.id || 'life'];
  }));
  const counts = Object.fromEntries(domains.map(d => [d,nodes.filter(n => domainOf.get(n.id)===d).length]));
  counts.life=nodes.length;
  const photos = window.ATLAS_PHOTOS || [];
  const featureIds=photos.map(p=>p.id).filter(id=>byId.has(id));
  const featureRows = featureIds.length ? featureIds : ['octopus','oak','button-mushroom'];
  let featureIndex=0,selected='life',filter=null,scene,labelsOn=true;
  let kinship;
  const mobile = matchMedia('(max-width:760px)');
  const dialog=$('dialog');
  const el=(tag,cls,txt)=>{const e=document.createElement(tag); if(cls)e.className=cls;if(txt!=null)e.textContent=txt;return e;};
  function button(cls,label,action) {const b=el('button',cls,label);b.type='button';b.addEventListener('click',action);return b;}
  function glyph(domain) {const s=el('span','domain-glyph');s.style.setProperty('--color',colors[domain]);s.innerHTML=makeIcon(domain==='life'?'tree':domain);return s;}
  function link(label,url) {const a=el('a',null,label);a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a;}
  function setSidebar(open) {
    const active=Boolean(open && mobile.matches);
    $('sidebar').classList.toggle('is-open',active);
    $('scrim').hidden=!active;
    $('mobile-index').setAttribute('aria-expanded',String(active));
    if(active) $('side-close').focus();
    else if(mobile.matches && $('sidebar').contains(document.activeElement)) $('mobile-index').focus();
  }
  mobile.addEventListener('change',()=>setSidebar(false));
  function choose(id,options={}) {
    if(!byId.has(id))return;
    kinship?.close();
    selected=id;
    if(id==='life') {filter=null;scene?.reset();}
    else if(domains.includes(id)) {filter=id;scene?.setDomain(id);}
    else {
      if(filter && filter!==domainOf.get(id)){filter=null;scene?.setDomain(null);}
      scene?.select(id,true);
    }
    updateDetails();
    if(mobile.matches && !options.keepSidebar) setSidebar(false);
    if(dialog.open)dialog.close();
  }
  const domainButtons=new Map();
  for(const id of ['life',...domains]){
    const row=button('domain-row',null,()=>choose(id));
    row.append(glyph(id),el('span',null,id==='life'?'All life':byId.get(id).name),el('span','ncount',String(counts[id])));
    row.setAttribute('aria-label',(id==='life'?'All life':byId.get(id).name)+', '+counts[id]+' entries');
    domainButtons.set(id,row);$('domain-list').append(row);
  }
  for(const id of ['human','blue-whale','square-archaeon']) $('quick-finds').append(button(null,byId.get(id).name,()=>choose(id)));
  function showFeature(){
    const id=featureRows[featureIndex],n=byId.get(id),photo=photos.find(p=>p.id===id);
    $('feature-title').textContent=n.name;$('feature-latin').textContent=n.latin;
    const img=$('feature-photo');
    img.alt=photo?.alt || '';
    const breadcrumb=$('feature-lineage');
    const fallback=()=>{img.hidden=true;breadcrumb.hidden=false;breadcrumb.replaceChildren(el('span',null,'Photo unavailable'));for(const a of pathFor(id).slice(-3,-1))breadcrumb.append(el('span',null,a.name));};
    if(photo){img.onerror=fallback;img.src=photo.file;img.hidden=false;breadcrumb.hidden=true;img.style.objectPosition=photo.position||'center';}
    else{img.removeAttribute('src');fallback();}
    $('feature-card').setAttribute('aria-label','Find '+n.name+' in the tree');
  }
  $('feature-prev').onclick=()=>{featureIndex=(featureIndex+featureRows.length-1)%featureRows.length;showFeature();};
  $('feature-next').onclick=()=>{featureIndex=(featureIndex+1)%featureRows.length;showFeature();};
  $('feature-card').onclick=()=>choose(featureRows[featureIndex]);
  function updateDetails(){
    const n=byId.get(selected),path=pathFor(selected),domain=domainOf.get(selected);
    for(const [id,btn] of domainButtons)btn.setAttribute('aria-pressed',String(id===(filter||'life')));
    const scope=filter||'life';
    let scopeLabel = counts[scope] + ' lineages';
    if (selected !== 'life' && !domains.includes(selected)) {
      scopeLabel = children.get(selected).length ? '1 lineage selected' : '1 species selected';
    }
    $('scope-counter').replaceChildren(el('i'),document.createTextNode(scopeLabel));
    $('scope-counter').style.setProperty('--scope',colors[domain]);
    $('readout').textContent=path.map(p=>p.name).join(' / ');
    const isRoot=selected==='life',panel=$('inspection');panel.hidden=isRoot;$('featured').hidden=!isRoot;
    $('mobile-selection').hidden=isRoot;$('mobile-selection').innerHTML=makeIcon('info');$('mobile-selection').append(document.createTextNode(n.name+' · Details'));
    if(isRoot){panel.replaceChildren();return;}
    const label=el('div','kicker',byId.get(domain).name+' / '+(children.get(n.id).length?'Lineage':'Species'));
    label.style.color=colors[domain];
    const titles=[label,el('h2',null,n.name)];
    if(n.name!==n.latin)titles.push(el('div','latin',n.latin));
    const trail=el('nav','ancestry');trail.setAttribute('aria-label','Ancestral lineages');
    path.slice(0,-1).forEach((ancestor,i)=>{if(i)trail.append(el('i',null,'›'));trail.append(button(null,ancestor.name,()=>choose(ancestor.id,{keepSidebar:true})));});
    panel.replaceChildren(...titles,el('p',null,n.description),trail);
    const branches=children.get(n.id);
    if(branches.length){
      const list=el('div','child-list');list.append(el('div','input-group-caption','Branches to explore'));
      for(const child of branches){const b=button('child-btn',child.name,()=>choose(child.id,{keepSidebar:true}));b.insertAdjacentHTML('beforeend',makeIcon('right'));list.append(b);}
      panel.append(list);
    }
    $('sidebar').scrollTop=0;
  }
  function showDialog(title){setSidebar(false);$('dialog-title').textContent=title;dialog.setAttribute('aria-labelledby','dialog-title');$('dialog-body').replaceChildren();if(!dialog.open)dialog.showModal();return $('dialog-body');}
  function resultRow(n){
    const d=domainOf.get(n.id),row=button('result',null,()=>choose(n.id));
    const name=el('span');name.append(el('strong',null,n.name));
    if(n.name!==n.latin) name.append(el('em',null,n.latin));
    row.append(glyph(d),name,el('span','result-domain',children.get(n.id).length?'Group':'Species'));return row;
  }
  const normalize=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[-_']/g,' ').trim();
  const terms=new Map(nodes.map(n=>[n.id,[normalize(n.name),normalize(n.latin),normalize(n.id)]]));
  function findMatches(query){
    const singular=s=>s.length>3?s.replace(/s$/,''):s;
    const q=normalize(query), words=q.split(/\s+/).map(singular);
    const score=n=>{
      const t=terms.get(n.id);
      if(t.includes(q))return 0;
      if(t.some(f=>f.startsWith(q)))return 1;
      if(words.every(w=>t.some(f=>f.includes(w))))return 2;
      return 3;
    };
    return nodes.map(n=>({n,s:score(n)})).filter(o=>o.s<3).sort((a,b)=>a.s-b.s||a.n.name.localeCompare(b.n.name)).map(o=>o.n);
  }
  function catalog(guide=false){
    const body=showDialog(guide?'Field guide':'Find a lineage');
    const field=el('label','search-field');field.innerHTML=makeIcon('search');
    const input=el('input');input.type='search';input.setAttribute('aria-label','Search common or scientific names');input.placeholder='Search common or scientific names';input.autocomplete='off';field.append(input);body.append(field);
    const caption=el('div','input-group-caption'),list=el('div','search-list');caption.setAttribute('aria-live','polite');body.append(caption,list);
    const draw=()=>{
      list.replaceChildren();
      const q=input.value.trim();
      if(q){
        const result=findMatches(q);
        caption.textContent=result.length+' '+(result.length===1?'match':'matches');
        for(const n of result)list.append(resultRow(n));
        if(!result.length)list.append(el('p','empty','No matching entry. Try a broader name such as “fungi”.'));
      } else if(guide) {
        caption.textContent=nodes.length+' entries · '+nodes.filter(n=>children.get(n.id).length===0).length+' species';
        list.append(resultRow(byId.get('life')));
        for(const d of domains){
          list.append(el('h3','guide-group',byId.get(d).name));
          nodes.filter(n=>domainOf.get(n.id)===d).sort((a,b)=>a.name.localeCompare(b.name)).forEach(n=>list.append(resultRow(n)));
        }
      } else {
        caption.textContent='Try a lineage';
        ['human','octopus','oak','button-mushroom','square-archaeon','cyanobacteria'].forEach(id=>list.append(resultRow(byId.get(id))));
      }
      list.scrollTop=0;
    };
    input.addEventListener('input',draw);
    input.addEventListener('keydown',e=>{const first=list.querySelector('button');if(first&&['ArrowDown','Enter'].includes(e.key)){e.preventDefault();if(e.key==='Enter')first.click();else first.focus();}});
    list.addEventListener('keydown',e=>{if(!['ArrowDown','ArrowUp'].includes(e.key))return;e.preventDefault();const bs=[...list.querySelectorAll('button')],k=bs.indexOf(document.activeElement)+(e.key==='ArrowDown'?1:-1);if(k<0)input.focus();else bs[Math.min(k,bs.length-1)]?.focus();});
    draw();input.focus();
  }
  function about(){
    const body=showDialog('About this tree'),content=el('div','info');
    content.append(el('p',null,LIFE_DATA.note),el('h3',null,'Reading the canopy'),el('p',null,'Each branch connects two named entries in the atlas. Select a species to read its ancestry, or compare two species to follow their paths to a shared group. The atlas shows a sample of each group’s diversity.'),el('h3',null,'Scientific references'));
    const refs=el('ul');
    LIFE_DATA.sources.forEach(s=>{const li=el('li');li.append(link(s.name,s.url));refs.append(li);});content.append(refs);
    if(photos.length){content.append(el('h3',null,'Specimen photographs'));for(const p of photos){const line=el('p','credit');line.append(link(byId.get(p.id).name,p.url),document.createTextNode(' · '+p.author+' · '));line.append(p.licenseUrl?link(p.license,p.licenseUrl):document.createTextNode(p.license));line.append(document.createTextNode(' · Cropped for display.'));content.append(line);}}
    body.append(content);
  }
  $('help').onclick=()=>{const body=showDialog('Explore the tree'),c=el('div','info');for(const [action,keys] of [['Orbit','Drag or use the arrow keys'],['Zoom','Scroll, pinch, or press + / −'],['Inspect a lineage','Click or tap a branch or its label'],['Find an organism','Press / to search'],['Return to all life','Press Home in the tree']]){const row=el('div','help-row');row.append(el('span',null,action),el('span',null,keys));c.append(row);}body.append(c);};
  $('reset').onclick=$('explorer').onclick=()=>choose('life');
  $('guide').onclick=()=>catalog(true);$('search-launch').onclick=()=>catalog();
  $('about').onclick=about;$('dialog-close').onclick=()=>dialog.close();
  dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();}});
  $('mobile-index').onclick=$('mobile-selection').onclick=()=>setSidebar(true);
  $('side-close').onclick=$('scrim').onclick=()=>setSidebar(false);
  $('zoom-in').onclick=()=>scene.zoomBy(1.25);$('zoom-out').onclick=()=>scene.zoomBy(.8);
  $('labels').onclick=()=>{labelsOn=!labelsOn;scene.setLabels(labelsOn);$('labels').setAttribute('aria-pressed',String(labelsOn));};
  $('rotate').onclick=()=>scene.setRotate($('rotate').getAttribute('aria-pressed')!=='true');
  $('tree').addEventListener('keydown',e=>{
    const actions={ArrowLeft:()=>scene.rotateBy(-.13,0),ArrowRight:()=>scene.rotateBy(.13,0),ArrowUp:()=>scene.rotateBy(0,.1),ArrowDown:()=>scene.rotateBy(0,-.1),'+':()=>scene.zoomBy(1.2),'=':()=>scene.zoomBy(1.2),'-':()=>scene.zoomBy(1/1.2),Home:()=>choose('life')};
    if(actions[e.key]){e.preventDefault();actions[e.key]();}
  });
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape' && !dialog.open)setSidebar(false);
    if(e.key==='/'&&!e.ctrlKey&&!e.metaKey&&!dialog.open&&!['INPUT','TEXTAREA'].includes(e.target.tagName)){e.preventDefault();catalog();}
  });
  updateDetails();showFeature();
  scene=window.createLifeScene($('tree'),nodes,{
    onSelect:choose,
    onHover(id,x,y){const t=$('tooltip');t.hidden=!id;if(!id)return;t.textContent=byId.get(id).name;t.style.left=Math.max(4,Math.min(x+14,$('view').clientWidth-t.offsetWidth-5))+'px';t.style.top=Math.max(4,Math.min(y+14,$('view').clientHeight-t.offsetHeight-5))+'px';},
    onZoom(p){$('zoom-level').textContent=Math.round(p)+'%';},
    onMotion(on){$('rotate').setAttribute('aria-pressed',String(on));}
  });
  kinship=window.createKinship({
    nodes,
    showPaths(paths, ancestorId) {
      scene.setComparison(paths, ancestorId);
      const names = paths.map(path => byId.get(path[path.length - 1]).name).join(" · ");
      $('readout').textContent = names;
      $('scope-counter').textContent = paths.length === 2 ? "Comparing 2 species" : "Tracing 3 species";
      $('inspection').hidden = true;
      $('mobile-selection').hidden = true;
      for (const row of domainButtons.values()) row.setAttribute("aria-pressed", "false");
    },
    clearPaths() {
      scene.setComparison([], null);
      updateDetails();
    }
  });
})();
