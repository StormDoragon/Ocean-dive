/* A perspective-projected, branching 3D scene. All points are in model space. */
(() => {
  'use strict';

  const speciesColors = {
    bacteria: [85, 223, 173],
    archaea: [239, 185, 107],
    eukaryotes: [188, 163, 244],
    life: [199, 224, 208]
  };
  const browseGroups = new Set(['bacteria', 'archaea', 'eukaryotes']);
  const routeColors = [[117,224,229], [255,188,114], [195,169,255]];
  const sharedColor = [241,241,201];
  const clamp = (n, lo, hi) => Math.max(lo, Math.min(n, hi));
  const mix = (a, b, t) => a + (b - a) * t;
  const point = (x, y, z) => ({ x, y, z });
  const polar = (angle, radius, z) => point(Math.sin(angle) * radius, Math.cos(angle) * radius, z);
  const rgba = (color, alpha) => 'rgba(' + color.join(',') + ',' + alpha.toFixed(3) + ')';
  function seedFor(key) {
    let seed = 2166136261;
    for (const letter of key) seed = Math.imul(seed ^ letter.charCodeAt(0), 16777619);
    return () => {
      seed |= 0;
      seed = (seed + 0x6d2b79f5) | 0;
      let value = Math.imul(seed ^ seed >>> 15, 1 | seed);
      value = value + Math.imul(value ^ value >>> 7, 61 | value) ^ value;
      return ((value ^ value >>> 14) >>> 0) / 4294967296;
    };
  }

  window.createLifeScene = function createLifeScene(canvas, rawNodes, hooks = {}) {
    const ctx = canvas.getContext('2d');
    const byId = new Map(rawNodes.map(n => [n.id, { ...n, children: [], height: 0 }]));
    const root = byId.get('life');
    for (const n of byId.values()) if (n.parent) byId.get(n.parent)?.children.push(n);
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    const points = [], edges = [], named = [], haveLabels = [];
    const homePitch = 0.23;
    const lens = 4;
    let width = 0, height = 0, baseScale = 100, frame = 0, prevTime = 0;
    let selected = 'life', domainFilter = null, labels = true, auto = false, hovered = null;
    let comparison = null;
    let destroyed = false, latestHits = [], labelHits = [], lastZoom = -1;
    let homeX = 0, homeY = 0.43, homeZ = 0;
    let logicalPickRadius = 12;
    const camera = { x: 0, y: homeY, z: 0, yaw: 0, pitch: homePitch, zoom: 1 };
    const goal = { ...camera };
    const pointers = new Map();
    let gesture = null, didDrag = false, lastPointer = null;
    const listeners = [];
    const addListener = (target, name, callback, options) => {
      target.addEventListener(name, callback, options);
      listeners.push(() => target.removeEventListener(name, callback, options));
    };
    const keep = value => { points.push(value); return value; };
    function measure(node) {
      const childCounts = node.children.map(measure);
      node.leafCount = childCounts.reduce((sum, n) => sum + n, 0) || 1;
      node.height = node.children.length ? 1 + Math.max(...node.children.map(n => n.height)) : 0;
      return node.leafCount;
    }
    measure(root);

    function branch(start, end, phase = 0.5) {
      const dx = end.x - start.x, dy = end.y - start.y, dz = end.z - start.z;
      const drift = (phase - 0.5) * (Math.abs(dx) + Math.abs(dy)) * 0.13;
      const c1 = point(start.x + dx * 0.23 + drift, start.y + dy * 0.40, start.z + dz * 0.22);
      const c2 = point(start.x + dx * 0.67, start.y + dy * 0.76, start.z + dz * 0.79);
      return { start, end, c1, c2 };
    }

    function layOut(node, parent, a0, a1, depth) {
      const rnd = seedFor(node.id);
      const theta = (a0 + a1) / 2;
      const domain = browseGroups.has(node.id) ? node.id : parent.domain;
      const target = 0.94 + 0.08 * rnd();
      const radius = parent === root ? 0.15 : parent.radius + (target - parent.radius) / (node.height + 1);
      const z = clamp(parent.pos.z * 0.72 + 0.08 * Math.sin(theta * 3) + (rnd() - 0.5) * 0.11, -0.26, 0.26);
      Object.assign(node, { radius, domain, depth, pos: keep(polar(theta, radius, z)) });
      named.push(node);
      const e = branch(parent.pos, node.pos, rnd());
      points.push(e.c1, e.c2);
      edges.push({ ...e, owner: node, weight: 1 + 0.37 * Math.sqrt(node.leafCount) });
      if (browseGroups.has(node.id) || node.id === 'asgard') haveLabels.push(node);
      placeChildren(node, a0, a1, depth + 1);
    }
    function placeChildren(node, a0, a1, depth) {
      let cursor = a0;
      for (const child of node.children) {
        const next = cursor + (a1 - a0) * child.leafCount / node.leafCount;
        layOut(child, node, cursor, next, depth);
        cursor = next;
      }
    }
    Object.assign(root, { pos: keep(point(0, 0, 0)), radius: 0, domain: 'life', depth: 0 });
    named.push(root);
    placeChildren(root, -1.54, 1.54, 1);
    const highlights = new Set(['human', 'octopus', 'oak', 'button-mushroom', 'blue-whale', 'square-archaeon']);
    const annotated = named.slice().sort((a, b) => Number(highlights.has(b.id)) - Number(highlights.has(a.id)) || a.depth - b.depth);
    let timeSeed = seedFor('background stars');
    const dust = Array.from({ length: 55 }, () => [timeSeed(), timeSeed(), timeSeed()]);
    const glowCache = new Map();
    function glowSprite(key) {
      if (glowCache.has(key)) return glowCache.get(key);
      const sprite = document.createElement('canvas');
      sprite.width = sprite.height = 48;
      const g = sprite.getContext('2d'), c = speciesColors[key];
      const gradient = g.createRadialGradient(24, 24, 0, 24, 24, 24);
      gradient.addColorStop(0, rgba(c, 0.60));
      gradient.addColorStop(0.19, rgba(c, 0.33));
      gradient.addColorStop(0.49, rgba(c, 0.09));
      gradient.addColorStop(1, rgba(c, 0));
      g.fillStyle = gradient; g.fillRect(0, 0, 48, 48);
      glowCache.set(key, sprite);
      return sprite;
    }
    function transformFactory(cam) {
      const cy = Math.cos(cam.yaw), sy = Math.sin(cam.yaw), cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
      return function transform(p) {
        const dx = p.x - cam.x, dy = p.y - cam.y, dz = p.z - cam.z;
        const u = cy * dx + sy * dz, v = -sy * dx + cy * dz;
        const d = sp * dy + cp * v;
        const perspective = lens / Math.max(1.4, lens - d);
        return { x: u * perspective, y: -(cp * dy - sp * v) * perspective, d, f: perspective };
      };
    }
    function homeFraming() {
      const initial = { x: 0, y: 0.44, z: 0, yaw: 0, pitch: homePitch };
      const transform = transformFactory(initial);
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      for (const p of points) {
        const q = transform(p);
        minX = Math.min(minX, q.x); minY = Math.min(minY, q.y);
        maxX = Math.max(maxX, q.x); maxY = Math.max(maxY, q.y);
      }
      for (let i = 0; i < 32; i++) {
        const a = i * Math.PI / 16;
        const q = transform(point(0.55 * Math.cos(a), -0.118, 0.55 * Math.sin(a)));
        maxY = Math.max(maxY, q.y);
      }
      homeX = (minX + maxX) * 0.5;
      homeY = 0.44 - (minY + maxY) * 0.5 / Math.cos(homePitch);
      homeZ = 0;
      baseScale = Math.min((width - Math.min(65, width * 0.10)) / Math.max(0.1, maxX - minX), (height - Math.min(76, height * 0.17)) / Math.max(0.1, maxY - minY));
      baseScale = Math.max(10, baseScale);
    }
    function drawFloor(project) {
      ctx.save();
      const floor = -0.118;
      for (let i = 1; i <= 4; i++) {
        const radius = [0.095, 0.20, 0.35, 0.52][i - 1];
        ctx.beginPath();
        for (let k = 0; k <= 80; k++) {
          const a = Math.PI * k / 40;
          const p = project(point(Math.cos(a) * radius, floor, Math.sin(a) * radius));
          if (k === 0) ctx.moveTo(p.sx, p.sy); else ctx.lineTo(p.sx, p.sy);
        }
        ctx.lineWidth = 0.75;
        ctx.setLineDash(i === 3 ? [2, 6] : []);
        ctx.strokeStyle = i === 4 ? 'rgba(136,185,160,.12)' : 'rgba(136,185,160,.18)';
        ctx.stroke();
      }
      ctx.setLineDash([]);
      for (let k = 0; k < 32; k++) {
        const a = 2 * Math.PI * k / 32;
        const p = project(point(Math.cos(a) * 0.52, floor, Math.sin(a) * 0.52));
        const r = k % 4 === 0 ? 0.542 : 0.527;
        const q = project(point(Math.cos(a) * r, floor, Math.sin(a) * r));
        ctx.strokeStyle = 'rgba(133,183,159,.23)'; ctx.beginPath(); ctx.moveTo(p.sx,p.sy); ctx.lineTo(q.sx,q.sy); ctx.stroke();
      }
      ctx.restore();
    }
    const visiblePoint = (p, margin = 6) => p.sx >= -margin && p.sx <= width + margin && p.sy >= -margin && p.sy <= height + margin;
    const overlaps = (a, b, gapX, gapY) => a.x < b.x + b.w + gapX && b.x < a.x + a.w + gapX && a.y < b.y + b.h + gapY && b.y < a.y + a.h + gapY;
    function roundedBox(x, y, w, h, r) {
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(x, y, w, h, r); else ctx.rect(x, y, w, h);
    }
    function caption(node, major, occupied, accent, position = node.pos, specimenPath) {
      const p = position;
      if (!visiblePoint(p, major ? 0 : -6)) return;
      // Keep neighboring knots individually inspectable. As zoom separates
      // their projected points, the same rule naturally admits more captions.
      if (specimenPath && !major && occupied.some(r => Math.hypot(r.anchorX - p.sx, r.anchorY - p.sy) < 132)) return;
      const small = width < 480, fontSize = major ? (small ? 12 : 14) : (small ? 11 : 12);
      ctx.font = (major ? '600 ' : '450 ') + fontSize + 'px system-ui, sans-serif';
      const label = node.name;
      const pad = major ? 9 : 6, w = Math.ceil(ctx.measureText(label).width) + 2 * pad + (major ? 10 : 0);
      const h = major ? (small ? 22 : 25) : 21;
      const side = p.sx > width * 0.53 ? 1 : -1;
      const lift = major ? (small ? 10 : 21) : 8;
      const positions = [
        [p.sx + (side > 0 ? lift : -w - lift), p.sy - h - lift],
        [p.sx - w / 2, p.sy - h - lift],
        [p.sx + (side < 0 ? lift : -w - lift), p.sy - h / 2],
        [p.sx - w / 2, p.sy + lift]
      ];
      if (accent && major) {
        // Sister taxa can lie within a few pixels. Give each callout a free row.
        for (let row = 1; row <= occupied.length + 1; row++) {
          for (const sign of [-1,1]) positions.push([p.sx - w / 2, p.sy + sign * row * (h + 5) - h / 2]);
        }
      }
      const color = accent || speciesColors[node.domain];
      for (const [rawX, rawY] of positions) {
        const x = clamp(rawX, 5, Math.max(5, width - w - 5));
        const y = clamp(rawY, 5, Math.max(5, height - h - 5)), rect = { x,y,w,h, anchorX:p.sx, anchorY:p.sy };
        if (occupied.some(r => overlaps(r, rect, specimenPath ? 20 : 4, specimenPath ? 14 : 3))) continue;
        if (specimenPath && !major && specimenPath.some(q =>
          q !== p && q.sx >= x-5 && q.sx <= x+w+5 && q.sy >= y-5 && q.sy <= y+h+5)) continue;
        occupied.push(rect);
        ctx.beginPath(); ctx.moveTo(p.sx, p.sy); ctx.lineTo(clamp(p.sx, x+4, x+w-4), clamp(p.sy, y+2, y+h-2));
        ctx.strokeStyle = rgba(color, major ? 0.49 : 0.32); ctx.lineWidth = 0.85; ctx.stroke();
        if (major || accent) {
          ctx.beginPath(); ctx.arc(p.sx,p.sy,1.65,0,Math.PI*2); ctx.fillStyle = rgba(color,0.87); ctx.fill();
        }
        roundedBox(x,y,w,h,major ? 5 : 3); ctx.fillStyle = major ? 'rgba(12,23,23,.92)' : 'rgba(11,20,21,.85)'; ctx.fill();
        if (major) {
          ctx.strokeStyle = rgba(color, 0.43); ctx.lineWidth = 0.8; ctx.stroke();
          ctx.beginPath(); ctx.arc(x+pad+2,y+h/2,2.45,0,Math.PI*2); ctx.fillStyle = rgba(color,1); ctx.fill();
        }
        ctx.fillStyle = major ? '#e5ebe5' : rgba(color, 0.95);
        ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
        ctx.fillText(label,x+pad+(major ? 10 : 0), y+h/2+0.5);
        labelHits.push({ ...rect, id: node.id }); return true;
      }
      return false;
    }
    function trace(e) {
      ctx.moveTo(e.start.sx, e.start.sy);
      ctx.bezierCurveTo(e.c1.sx,e.c1.sy,e.c2.sx,e.c2.sy,e.end.sx,e.end.sy);
    }
    function draw() {
      ctx.clearRect(0, 0, width, height);
      for (const [u,v,s] of dust) {
        ctx.fillStyle = 'rgba(169,210,189,' + (0.08+0.13*s) + ')';
        ctx.fillRect(u*width,v*height,s>0.93 ? 1.6 : 0.85,s>0.93 ? 1.6 : 0.85);
      }
      const transformation = transformFactory(camera), scale = camera.zoom * baseScale;
      function project(p) {
        const q = transformation(p);
        p.sx = width / 2 + q.x * scale;
        p.sy = height / 2 + q.y * scale;
        p.d = q.d; p.f = q.f;
        return p;
      }
      latestHits = [];
      labelHits = [];
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      if (comparison) {
        drawComparison(project);
      } else {
        points.forEach(project);
        drawFloor(project);
        drawTree();
      }
      const percent = Math.round(camera.zoom * 100);
      if (percent !== lastZoom) { lastZoom=percent; hooks.onZoom?.(percent); }
    }
    function drawTree() {
      for (const edge of edges) edge.depth = (edge.start.d + edge.end.d) / 2;
      edges.sort((a,b) => a.depth - b.depth);
      const lineScale = clamp(Math.pow(baseScale / 400, 0.44) * Math.pow(camera.zoom, 0.23), 0.72, 1.65);
      const activePath = new Set();
      const selectedNode = byId.get(selected);
      if (selectedNode !== root) {
        for (let node = selectedNode; node; node = byId.get(node.parent)) activePath.add(node.id);
      }
      for (const edge of edges) {
        const n = edge.owner;
        if (!visiblePoint(edge.start, 100) && !visiblePoint(edge.end, 100)
          && (Math.max(edge.start.sx,edge.end.sx) < 0 || Math.min(edge.start.sx,edge.end.sx) > width
           || Math.max(edge.start.sy,edge.end.sy) < 0 || Math.min(edge.start.sy,edge.end.sy) > height)) continue;
        const emphasized = activePath.has(n.id) || n.id === hovered;
        const dim = domainFilter && n.domain !== domainFilter && !emphasized;
        const opacity = dim ? 0.11 : emphasized ? 1 : clamp(0.76 + edge.depth * 0.42, 0.5, 0.95);
        ctx.strokeStyle = rgba(speciesColors[n.domain], opacity);
        ctx.lineWidth = edge.weight * lineScale * (emphasized ? 1.22 : 1);
        ctx.beginPath(); trace(edge); ctx.stroke();
      }
      const clearNodes = named.filter(n => !domainFilter || n.domain === domainFilter || activePath.has(n.id) || n === root).sort((a,b) => a.pos.d - b.pos.d);
      for (const n of clearNodes) {
        const color = speciesColors[n.domain], p = n.pos;
        if (!visiblePoint(p)) continue;
        const emphasized = (n.id === selected && n !== root) || n.id === hovered;
        const major = n === root || browseGroups.has(n.id);
        const radius = clamp((major ? 3.4 : n.children.length ? 2.0 : 2.65) * lineScale, 1.6, 5);
        if (major || emphasized) {
          const glowSize = radius * 6;
          ctx.drawImage(glowSprite(n.domain),p.sx-glowSize/2,p.sy-glowSize/2,glowSize,glowSize);
        }
        ctx.beginPath(); ctx.arc(p.sx,p.sy,radius,0,Math.PI*2);
        ctx.fillStyle = rgba(color,1); ctx.fill();
        if (major || emphasized) {
          ctx.beginPath(); ctx.arc(p.sx,p.sy,radius+(emphasized ? 4 : 2.1),0,Math.PI*2);
          ctx.strokeStyle = rgba(color,emphasized ? 0.92 : 0.49); ctx.lineWidth=0.9; ctx.stroke();
        }
        latestHits.push({ x:p.sx, y:p.sy, d:p.d, id:n.id });
      }
      if (!labels) return;
      const occupied = [], drawn = new Set();
      const ancestors = selectedNode.children.length ? null : Array.from(activePath, id => byId.get(id));
      const specimenPath = ancestors?.map(n => n.pos);
      function label(n, major) {
        if (!n || drawn.has(n.id) || !caption(n, major, occupied, major ? speciesColors[n.domain] : undefined, n.pos, specimenPath)) return false;
        drawn.add(n.id); return true;
      }
      if (selectedNode !== root) label(selectedNode, true);
      if (hovered) label(byId.get(hovered), true);
      const close = camera.zoom > 1.4;
      const cap = close ? clamp(Math.floor(width * height / 45000), 3, 10) : width < 560 ? 3 : 6;
      if (ancestors) {
        for (const n of ancestors) {
          if (drawn.size >= cap) break;
          label(n, false);
        }
      } else {
        for (const n of haveLabels) if (!domainFilter || n.domain === domainFilter || activePath.has(n.id)) label(n,true);
      }
      for (const n of annotated) {
        if (drawn.size >= cap) break;
        if (n === root || browseGroups.has(n.id) || (domainFilter && n.domain !== domainFilter)) continue;
        if (!close && !highlights.has(n.id)) continue;
        label(n,false);
      }
    }

    function drawComparison(project) {
      for (const p of comparison.geometry) project(p);
      for (const edge of comparison.stems) {
        ctx.beginPath(); trace(edge);
        ctx.strokeStyle = rgba(edge.color, edge.context ? 0.65 : 1);
        ctx.lineWidth = edge.context ? 1.8 : 3;
        ctx.stroke();
      }
      for (const m of comparison.markers) {
        const p = m.pos;
        if (!visiblePoint(p)) continue;
        const r = m.joint ? 6 : m.terminal ? 5 : 3.3;
        ctx.beginPath(); ctx.arc(p.sx,p.sy,r,0,2*Math.PI);
        ctx.fillStyle = m.joint ? '#14231a' : rgba(m.color,1); ctx.fill();
        ctx.strokeStyle = m.joint ? rgba(m.color,1) : '#13251a'; ctx.lineWidth = 1.8; ctx.stroke();
        if (m.joint) { ctx.beginPath(); ctx.arc(p.sx,p.sy,2,0,Math.PI*2); ctx.fillStyle=rgba(m.color,1); ctx.fill(); }
        latestHits.push({ x:p.sx, y:p.sy, d:p.d, id:m.node.id });
      }
      if (!labels) return;
      const occupied = [];
      const cap = Math.max(comparison.required, clamp(Math.floor(width * height / 9000),4,13));
      for (const m of comparison.markers) {
        if (occupied.length >= cap) break;
        caption(m.node, m.terminal || m.joint, occupied, m.color, m.pos);
      }
    }
    function schedule() {
      if (!frame && !destroyed) frame = requestAnimationFrame(tick);
    }
    function tick(now) {
      frame = 0;
      const dt = prevTime ? Math.min(0.065,(now-prevTime)/1000) : 1/60;
      prevTime = now;
      if (auto) goal.yaw += dt * 0.11;
      const factor = reduced.matches ? 1 : 1 - Math.exp(-dt * 13);
      let changing = false;
      for (const key of Object.keys(camera)) {
        const distance = goal[key] - camera[key];
        if (Math.abs(distance) < 0.0003) camera[key]=goal[key];
        else { camera[key]+=distance*factor; changing = true; }
      }
      draw();
      if (changing || auto) schedule(); else prevTime = 0;
    }
    function resize() {
      const rect = canvas.getBoundingClientRect();
      const w = Math.max(1,rect.width), h = Math.max(1,rect.height), dpr = Math.min(window.devicePixelRatio || 1,2);
      if (width===w && height===h && canvas.width===Math.round(w*dpr) && canvas.height===Math.round(h*dpr)) return;
      width=w; height=h;
      canvas.width=Math.round(w*dpr); canvas.height=Math.round(h*dpr);
      ctx.setTransform(dpr,0,0,dpr,0,0);
      homeFraming();
      if (comparison) {
        fitComparison();
      } else if (selected==='life' && !domainFilter) {
        camera.x=goal.x=homeX; camera.y=goal.y=homeY; camera.z=goal.z=homeZ;
      }
      schedule();
    }
    function setRotate(value) {
      const enabled=Boolean(value);
      if (enabled===auto) return;
      auto=enabled; hooks.onMotion?.(auto); schedule();
    }
    function setHover(id, x=0, y=0) {
      if (id!==hovered) { hovered=id; canvas.style.cursor=id ? 'pointer' : 'grab'; schedule(); }
      hooks.onHover?.(id,x,y);
    }
    function pick(x,y) {
      for (const r of labelHits) if (x>=r.x && x<=r.x+r.w && y>=r.y && y<=r.y+r.h) return r.id;
      let result=null, nearest=Infinity;
      for (const h of latestHits) {
        const dx=h.x-x, dy=h.y-y, distance=dx*dx+dy*dy;
        const radius=logicalPickRadius;
        if (distance>radius*radius) continue;
        const score=distance-h.d*3;
        if (score<nearest) { nearest=score; result=h.id; }
      }
      return result;
    }
    function frameNode(node) {
      if (!node || node===root) {
        Object.assign(goal,{ x:homeX, y:homeY, z:homeZ, yaw:goal.yaw-Math.atan2(Math.sin(goal.yaw),Math.cos(goal.yaw)), pitch:homePitch, zoom:1 });
        schedule(); return;
      }
      const group = [], stack = [node];
      while (stack.length) {
        const n = stack.pop();
        if (domainFilter && n.domain !== domainFilter) continue;
        group.push(n.pos);
        stack.push(...n.children);
      }
      // Keep the branch leading to an individual specimen visible as well.
      if (node.parent) group.push(byId.get(node.parent).pos);
      fitPoints(group, 1.0, browseGroups.has(node.id) ? 2.4 : 3.1, 0.74, 0.71);
      schedule();
    }
    function fitPoints(group,minZoom,maxZoom,widthRatio,heightRatio) {
      const bounds = { min:[Infinity,Infinity,Infinity], max:[-Infinity,-Infinity,-Infinity] };
      for (const p of group) for (const [i,k] of ['x','y','z'].entries()) {
        bounds.min[i]=Math.min(bounds.min[i],p[k]); bounds.max[i]=Math.max(bounds.max[i],p[k]);
      }
      const center = bounds.min.map((v,i)=>(v+bounds.max[i])/2);
      [goal.x,goal.y,goal.z]=center;
      const transform=transformFactory(goal);
      let w=0,h=0;
      for (const p of group) { const q=transform(p); w=Math.max(w,Math.abs(q.x)); h=Math.max(h,Math.abs(q.y)); }
      const fit=Math.min((width*widthRatio)/(2*baseScale*Math.max(w,0.05)),(height*heightRatio)/(2*baseScale*Math.max(h,0.05)));
      goal.zoom=clamp(fit,minZoom,maxZoom);
    }
    function fitComparison() {
      // The diagram reserves space for callouts around both terminal tips.
      fitPoints(comparison.geometry,0.22,2, width < 520 ? 0.65 : 0.73, height < 210 ? 0.52 : 0.66);
    }
    function clearComparison(restoreView) {
      if (!comparison) return;
      if (restoreView) Object.assign(goal,comparison.previousView);
      comparison=null;
      setHover(null); schedule();
    }
    function setComparison(paths,ancestorId) {
      if (!Array.isArray(paths) || paths.length < 2 || paths.length > 3) {
        clearComparison(true); return;
      }
      const routes = paths.map(path => Array.isArray(path) ? path.map(n => byId.get(typeof n === 'string' ? n : n?.id)) : []);
      const valid = routes.every(path => path[0]===root && path.length>1 && path.every((n,i)=>n && (!i || n.parent===path[i-1].id)));
      if (!valid || new Set(routes.map(p=>p[p.length-1])).size!==routes.length) { clearComparison(true); return; }
      function common(a,b) {
        let i=0;
        while (i+1<a.length && i+1<b.length && a[i+1]===b[i+1]) i++;
        return a[i];
      }
      const joints=new Set(), splitNodes=[];
      for (let i=0;i<routes.length;i++) {
        for (let j=i+1;j<routes.length;j++) splitNodes.push(common(routes[i],routes[j]));
      }
      const ancestor=byId.get(ancestorId);
      if (splitNodes.includes(ancestor)) joints.add(ancestor);
      splitNodes.forEach(n=>joints.add(n));
      const firstSplit=splitNodes.reduce((a,b)=>a.depth <= b.depth ? a : b);
      // Lay out the minimal connected subtree plus two actual upstream
      // ancestors. This keeps close relatives readable at the same scale as
      // distant pairs, while retaining every displayed parent-child edge.
      const commonPath = routes[0];
      const start = commonPath[Math.max(0, commonPath.indexOf(firstSplit) - 2)];
      const entries = new Map(), terminals = routes.map(path => path.at(-1));
      for (const [i,path] of routes.entries()) {
        for (const node of path.slice(path.indexOf(start))) {
          if (!entries.has(node.id)) entries.set(node.id, { node, leaves: [], mask: 0 });
          const e = entries.get(node.id);
          e.leaves.push(i); e.mask |= 1 << i;
        }
      }
      // Give sister tips adjacent slots even if visitors entered them in a
      // different order. Their route colors still follow the input order.
      const slots = new Map();
      function setSlots(node) {
        if (terminals.includes(node)) { slots.set(node.id, slots.size); return; }
        for (const child of node.children) if (entries.has(child.id)) setSlots(child);
      }
      setSlots(start);
      const levels = Math.max(...terminals.map(n => n.depth)) - start.depth;
      const geometry = [], markers = [], stems = [];
      const routeColor = mask => mask === 1 ? routeColors[0] : mask === 2 ? routeColors[1] : mask === 4 ? routeColors[2] : sharedColor;
      for (const e of entries.values()) {
        const { node, leaves, mask } = e;
        const ranks = leaves.map(i => slots.get(terminals[i].id));
        const fraction = (Math.min(...ranks) + Math.max(...ranks)) / (2 * (terminals.length - 1));
        const terminal = terminals.includes(node), joint = joints.has(node);
        const progress = terminal ? 1 : (node.depth - start.depth) / levels;
        e.pos = point((fraction - 0.5) * 1.34, progress * 0.98, (fraction - 0.5) * 0.13 + 0.07 * Math.sin(progress * Math.PI));
        geometry.push(e.pos);
        markers.push({node, pos:e.pos, color:routeColor(mask), terminal, joint});
      }
      for (const e of entries.values()) {
        if (e.node === start) continue;
        const edge = branch(entries.get(e.node.parent).pos, e.pos);
        stems.push({ ...edge, color:routeColor(e.mask), context:e.node.depth <= firstSplit.depth });
        geometry.push(edge.c1, edge.c2);
      }
      function priority(m) {
        if (m.joint) return 0;
        if (m.terminal) return 1;
        if (m.node.id === firstSplit.parent) return 2;
        if (m.node === start) return 4;
        return 3;
      }
      markers.sort((a,b) => priority(a) - priority(b));
      const previousView = comparison ? comparison.previousView : {...goal};
      comparison = {stems, geometry, markers, required: terminals.length + joints.size, previousView};
      setRotate(false); setHover(null);
      goal.yaw-=Math.atan2(Math.sin(goal.yaw),Math.cos(goal.yaw));
      goal.pitch=homePitch;
      fitComparison(); schedule();
    }
    function select(id,focus=true) {
      const node=byId.get(id);
      if (!node) return;
      clearComparison(true);
      selected=id; setHover(null);
      if (domainFilter && node!==root && node.domain!==domainFilter) domainFilter=null;
      if (focus) { setRotate(false); frameNode(node); }
      schedule();
    }
    function setDomain(id) {
      clearComparison(true);
      domainFilter=browseGroups.has(id) ? id : null;
      selected=domainFilter || 'life'; setHover(null); setRotate(false);
      frameNode(byId.get(selected)); schedule();
    }
    function zoomBy(factor) {
      if (!Number.isFinite(factor) || factor<=0) return;
      goal.zoom=clamp(goal.zoom*factor,0.5,6); schedule();
    }
    function rotateBy(yaw,pitch=0) {
      setRotate(false); goal.yaw+=yaw; goal.pitch=clamp(goal.pitch+pitch,-0.75,0.90); schedule();
    }
    function reset() {
      clearComparison(true);
      selected='life'; domainFilter=null; setRotate(false); setHover(null); frameNode(root);
    }
    function local(e) { const r=canvas.getBoundingClientRect(); return { x:e.clientX-r.left,y:e.clientY-r.top }; }
    function span() {
      const pair=Array.from(pointers.values());
      return Math.hypot(pair[0].x-pair[1].x,pair[0].y-pair[1].y);
    }
    function down(e) {
      if (e.pointerType==='mouse' && e.button!==0) return;
      const p=local(e); pointers.set(e.pointerId,p); canvas.setPointerCapture?.(e.pointerId);
      logicalPickRadius=e.pointerType==='touch' ? 23 : 14;
      if (pointers.size===1) { didDrag=false; gesture=p; lastPointer=p; }
      else if (pointers.size===2) { didDrag=true; gesture={ span:span(), zoom:goal.zoom }; }
      setHover(null); setRotate(false); canvas.style.cursor='grabbing';
    }
    function move(e) {
      const p=local(e);
      if (!pointers.has(e.pointerId)) {
        if (e.pointerType!=='touch' && pointers.size===0) setHover(pick(p.x,p.y),p.x,p.y);
        return;
      }
      pointers.set(e.pointerId,p);
      if (pointers.size===2 && gesture.span!==undefined) {
        goal.zoom=clamp(gesture.zoom*span()/Math.max(3,gesture.span),0.5,6); schedule();
      } else if (pointers.size===1 && lastPointer) {
        if (!didDrag && Math.hypot(p.x-gesture.x,p.y-gesture.y)>4) didDrag=true;
        if (didDrag) {
          const speed=4.0/Math.max(280,width);
          rotateBy((p.x-lastPointer.x)*speed,(p.y-lastPointer.y)*speed*0.75);
          camera.yaw=goal.yaw; camera.pitch=goal.pitch;
        }
        lastPointer=p;
      }
    }
    function up(e) {
      if (!pointers.has(e.pointerId)) return;
      const p=local(e), tapped=!didDrag && pointers.size===1 && e.type==='pointerup';
      pointers.delete(e.pointerId);
      if (canvas.hasPointerCapture?.(e.pointerId)) canvas.releasePointerCapture(e.pointerId);
      if (pointers.size===1) { gesture=lastPointer=Array.from(pointers.values())[0]; }
      if (pointers.size===0) { lastPointer=null; canvas.style.cursor='grab'; }
      if (tapped) { const id=pick(p.x,p.y); if (id) hooks.onSelect?.(id); }
    }
    canvas.style.touchAction='none'; canvas.style.cursor='grab';
    addListener(canvas,'pointerdown',down); addListener(canvas,'pointermove',move);
    addListener(canvas,'pointerup',up); addListener(canvas,'pointercancel',up);
    addListener(canvas,'pointerleave',()=>{ if (!pointers.size) setHover(null); });
    addListener(canvas,'wheel',e=>{
      e.preventDefault(); setHover(null); const mul=e.deltaMode===1 ? 16 : e.deltaMode===2 ? height : 1;
      zoomBy(Math.exp(-clamp(e.deltaY*mul,-250,250)*0.0018));
    },{ passive:false });
    const observer = typeof ResizeObserver==='function' ? new ResizeObserver(resize) : null;
    observer?.observe(canvas); addListener(window,'resize',resize); resize();
    return {
      select,setDomain,setComparison,zoomBy,reset,setRotate,rotateBy,
      setLabels(value) { labels=Boolean(value); schedule(); },
      destroy() { destroyed=true; cancelAnimationFrame(frame); observer?.disconnect(); listeners.forEach(fn=>fn()); }
    };
  };
})();
