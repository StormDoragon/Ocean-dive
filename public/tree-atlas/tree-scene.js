/* A perspective-projected, branching 3D scene. All points are in model space. */
(() => {
  'use strict';

  const speciesColors = {
    bacteria: [85, 223, 173],
    archaea: [239, 185, 107],
    eukaryotes: [188, 163, 244],
    life: [199, 224, 208]
  };
  const sectors = { bacteria: [-1.48, -0.35], archaea: [-0.35, 0.34], eukaryotes: [0.34, 1.50] };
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
    const byId = new Map(rawNodes.map(n => [n.id, { ...n, children: [], tips: [], height: 0 }]));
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

    function edge(start, end, owner, widthUnits, strength, fine, phase) {
      // The handles preserve the parent stem's bearing at each fork.
      const dx = end.x - start.x, dy = end.y - start.y, dz = end.z - start.z;
      const drift = (phase - 0.5) * (Math.abs(dx) + Math.abs(dy)) * (fine ? 0.16 : 0.26);
      const c1 = keep(point(start.x + dx * 0.23 + drift, start.y + dy * 0.40, start.z + dz * 0.22));
      const c2 = keep(point(start.x + dx * 0.67, start.y + dy * 0.76 + Math.abs(dx) * (fine ? 0.035 : 0.095), start.z + dz * 0.79));
      edges.push({ start, end, c1, c2, owner, widthUnits, strength, fine });
    }
    function growTuft(node) {
      const rnd = seedFor(node.id + '/crown');
      const span = node.endAngle - node.startAngle;
      const levels = clamp(Math.round(4.1 + Math.log2(1 + span * 16)), 4, 7);
      const reach = 0.24 + 0.13 * rnd();
      const opening = clamp(0.39 + span * 1.65, 0.42, 0.78);
      const shrink = 0.71;
      const firstLength = reach * (1 - shrink) / (1 - Math.pow(shrink, levels));
      function fork(p, bearing, elevation, length, level, opacity) {
        const drift = (rnd() - 0.5) * opening * 0.46;
        const twist = rnd() < 0.5 ? -1 : 1;
        const leader = rnd() < 0.5 ? -1 : 1;
        for (const side of [-1, 1]) {
          const leading = side === leader;
          const spread = opening * (leading ? 0.46 + rnd() * 0.48 : 0.96 + rnd() * 0.63);
          const direction = mix(bearing, node.angle, 0.13) + side * spread + drift;
          const nextElevation = clamp(elevation * 0.50 + side * twist * (0.14 + rnd() * 0.60), -0.94, 0.94);
          const step = length * (leading ? 1.00 + rnd() * 0.14 : 0.79 + rnd() * 0.21);
          const flat = Math.cos(nextElevation) * step;
          const next = keep(point(p.x + Math.sin(direction) * flat, p.y + Math.cos(direction) * flat, p.z + Math.sin(nextElevation) * step));
          const bright = clamp(opacity * (0.88 + rnd() * 0.25), 0.55, 1.05);
          const remaining = (levels - level + 1) / levels;
          edge(p, next, node, 0.69 + remaining * 0.72, bright, true, rnd());
          if (level === levels) node.tips.push(next);
          else fork(next, direction, nextElevation, length * (shrink + (rnd() - 0.46) * 0.12), level + 1, bright);
        }
      }
      // Organic depth and unequal sister twigs keep terminal crowns distinct.
      // The crown remains one pickable organism across all of its fine tips.
      fork(node.pos, node.angle + (rnd() - 0.5) * 0.2, (rnd() - 0.5) * 0.56, firstLength, 1, 0.97);
    }
    function layOut(node, parent, a0, a1, domain, depth) {
      const rnd = seedFor(node.id);
      const isDomain = parent === root;
      const theta = mix(a0, a1, isDomain ? 0.51 : 0.43 + rnd() * 0.14);
      const targetRadius = 0.53 + 0.19 * rnd() + 0.063 * Math.cos(theta * 3 - 0.4);
      let r = isDomain ? 0.20 + rnd() * 0.04 : parent.radius + (targetRadius - parent.radius) / (1 + node.height * 0.83);
      if (!node.children.length) r = Math.max(parent.radius + 0.045, targetRadius);
      const swing = Math.sin(theta * 3.2 + 0.3) * 0.095;
      const dz = (rnd() - 0.5) * (isDomain ? 0.26 : 0.35) * Math.min(1, 0.42 + (r - parent.radius) * 3);
      const z = clamp(parent.pos.z * 0.76 + dz + swing * r, -0.36, 0.36);
      Object.assign(node, { startAngle: a0, endAngle: a1, angle: theta, radius: r, domain, depth, pos: keep(polar(theta, r, z)) });
      named.push(node);
      edge(parent.pos, node.pos, node, isDomain ? 3.15 : 0.95 + 0.42 * Math.sqrt(node.leafCount), 1, false, rnd());
      if (isDomain) {
        node.captionAnchor = keep(polar(theta, 0.87 + 0.03 * Math.cos(theta), z));
        haveLabels.push(node);
      }
      if (!node.children.length) { growTuft(node); return; }
      const weights = node.children.map(n => Math.pow(n.leafCount, 0.89));
      const sum = weights.reduce((a, b) => a + b, 0);
      let cursor = a0;
      node.children.forEach((child, i) => {
        const next = i === weights.length - 1 ? a1 : cursor + (a1 - a0) * weights[i] / sum;
        layOut(child, node, cursor, next, domain, depth + 1);
        cursor = next;
      });
    }
    Object.assign(root, { pos: keep(point(0, 0, 0)), radius: 0, domain: 'life', depth: 0 });
    named.push(root);
    root.children.forEach((node, i) => {
      const domain = sectors[node.id] ? node.id : Object.keys(sectors)[i % 3];
      layOut(node, root, ...sectors[domain], domain, 1);
    });
    const foot = keep(point(-0.01, -0.115, 0.012));
    edge(foot, root.pos, root, 3.8, 1, false, 0.5);
    const stemByChild = new Map(edges.filter(e => !e.fine).map(e => [e.owner.id,e]));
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
      const pin = project(foot);
      ctx.fillStyle = 'rgba(183,218,191,.7)'; ctx.beginPath(); ctx.ellipse(pin.sx,pin.sy,3,1.25,0,0,Math.PI*2); ctx.fill();
      ctx.restore();
    }
    const visiblePoint = (p, margin = 6) => p.sx >= -margin && p.sx <= width + margin && p.sy >= -margin && p.sy <= height + margin;
    const overlaps = (a, b) => a.x < b.x + b.w + 4 && b.x < a.x + a.w + 4 && a.y < b.y + b.h + 3 && b.y < a.y + a.h + 3;
    function roundedBox(x, y, w, h, r) {
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(x, y, w, h, r); else ctx.rect(x, y, w, h);
    }
    function caption(node, major, occupied, accent) {
      const p = major && !accent ? node.captionAnchor : node.pos;
      if (!visiblePoint(p, major ? 0 : -6)) return;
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
      if (accent) {
        // Sister taxa can lie within a few pixels. Give each callout a free row.
        for (let row = 1; row <= occupied.length + 1; row++) {
          for (const sign of [-1,1]) positions.push([p.sx - w / 2, p.sy + sign * row * (h + 5) - h / 2]);
        }
      }
      const color = accent || speciesColors[node.domain];
      for (const [rawX, rawY] of positions) {
        const x = clamp(rawX, 5, Math.max(5, width - w - 5));
        const y = clamp(rawY, 5, Math.max(5, height - h - 5)), rect = { x,y,w,h };
        if (occupied.some(r => overlaps(r, rect))) continue;
        occupied.push(rect);
        if (major) {
          ctx.beginPath(); ctx.moveTo(p.sx, p.sy); ctx.lineTo(clamp(p.sx, x+4, x+w-4), clamp(p.sy, y+2, y+h-2));
          ctx.strokeStyle = rgba(color, 0.49); ctx.lineWidth = 0.85; ctx.stroke();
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
      points.forEach(project);
      drawFloor(project);
      const visibleDomain = comparison ? null : domainFilter;
      if (comparison) { ctx.save(); ctx.globalAlpha = 0.2; }
      latestHits = []; labelHits = [];
      for (const e of edges) e.depth = (e.start.d + e.end.d) / 2;
      edges.sort((a,b) => a.depth - b.depth);
      const lineScale = clamp(Math.pow(baseScale / 400, 0.53) * Math.pow(camera.zoom, 0.40), 0.72, 2.35);
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      const selectedNode = byId.get(selected), activePath = new Set();
      if (selectedNode && selected !== 'life') {
        let node = selectedNode;
        while (node) { activePath.add(node.id); node = byId.get(node.parent); }
      }
      // Paint tiny twigs in depth layers with shared strokes. Batching keeps
      // the same geometry responsive without issuing a draw call per twig.
      const groups = new Map();
      let depthBand = -Infinity;
      const trace = e => {
        ctx.moveTo(e.start.sx, e.start.sy);
        ctx.bezierCurveTo(e.c1.sx,e.c1.sy,e.c2.sx,e.c2.sy,e.end.sx,e.end.sy);
      };
      const flush = () => {
        for (const group of groups.values()) {
          ctx.strokeStyle=group.color; ctx.lineWidth=group.weight;
          ctx.beginPath(); group.edges.forEach(trace); ctx.stroke();
        }
        groups.clear();
      };
      for (const e of edges) {
        if (!visiblePoint(e.start, 120) && !visiblePoint(e.end, 120)) continue;
        const n=e.owner, dim=visibleDomain && n.domain!==visibleDomain && n!==root;
        if (dim && e.fine) continue;
        const band=Math.floor(e.depth * 11);
        if (band !== depthBand) { flush(); depthBand = band; }
        const path=!e.fine && selected!=='life' && activePath.has(n.id);
        const depthLight=clamp(0.79+e.depth*0.81,0.34,1);
        const bright=e.strength*depthLight*(e.fine ? 0.76 : 0.98);
        const isLit=path || (n.id===hovered && n!==root);
        const color=speciesColors[n.domain],alpha=dim ? 0.075 : isLit ? 1 : clamp(bright,0.20,1);
        const weight=Math.max(0.42,e.widthUnits*lineScale*(isLit ? 1.32 : 1)*(0.90+0.1*e.end.f));
        if (e.fine) {
          const alphaStep=Math.round(alpha*12),weightStep=Math.max(1,Math.round(weight*5));
          const groupKey=n.domain+'/'+alphaStep+'/'+weightStep;
          let group=groups.get(groupKey);
          if (!group) { group={color:rgba(color,alphaStep/12),weight:weightStep/5,edges:[]}; groups.set(groupKey,group); }
          group.edges.push(e);
        } else {
          ctx.strokeStyle=rgba(color,alpha); ctx.lineWidth=weight;
          ctx.beginPath(); trace(e); ctx.stroke();
        }
      }
      flush();
      const clearNodes = named.filter(n => !visibleDomain || n.domain === visibleDomain || n === root).sort((a,b) => a.pos.d - b.pos.d);
      for (const n of clearNodes) {
        const color = speciesColors[n.domain], p = n.pos, sprite = glowSprite(n.domain);
        const emphasized = (n.id === selected && n !== root) || n.id === hovered;
        const tips = n.tips;
        if (tips.length) {
          ctx.fillStyle = rgba(color, 0.73);
          ctx.beginPath();
          const r = clamp(0.73 * lineScale, 0.58, 1.25);
          for (let i = 0; i < tips.length; i++) {
            const t = tips[i];
            if (!visiblePoint(t)) continue;
            if (i % 7 === 0) {
              const size = 5.5 * lineScale;
              ctx.drawImage(sprite,t.sx-size/2,t.sy-size/2,size,size);
            }
            ctx.moveTo(t.sx+r,t.sy); ctx.arc(t.sx,t.sy,r,0,Math.PI*2);
            latestHits.push({ x:t.sx, y:t.sy, d:t.d, id:n.id, tip:true });
          }
          ctx.fill();
        }
        if (!visiblePoint(p)) continue;
        const radius = clamp((n === root ? 4.0 : n.depth === 1 ? 3.05 : n.children.length ? 1.95 : 1.48) * lineScale,1.2,6.5);
        const glowSize = radius * (emphasized ? 8 : 6.3);
        ctx.drawImage(sprite,p.sx-glowSize/2,p.sy-glowSize/2,glowSize,glowSize);
        ctx.beginPath(); ctx.arc(p.sx,p.sy,radius,0,Math.PI*2);
        ctx.fillStyle = rgba(color,1); ctx.fill();
        if (emphasized || n === root || n.depth === 1) {
          ctx.beginPath(); ctx.arc(p.sx,p.sy,radius+(emphasized ? 5 : 2.7),0,Math.PI*2);
          ctx.strokeStyle = rgba(color,emphasized ? 0.92 : 0.49); ctx.lineWidth=0.9; ctx.stroke();
        }
        latestHits.push({ x:p.sx, y:p.sy, d:p.d, id:n.id, tip:false });
      }
      if (comparison) {
        ctx.restore();
        for (const [edge, mask] of comparison.stems) {
          const color = mask === 1 ? routeColors[0] : mask === 2 ? routeColors[1] : mask === 4 ? routeColors[2] : sharedColor;
          ctx.beginPath(); trace(edge);
          ctx.strokeStyle = 'rgba(7,21,20,.96)'; ctx.lineWidth = 5.4; ctx.stroke();
          ctx.strokeStyle = rgba(color,1); ctx.lineWidth = 2.8; ctx.stroke();
        }
        for (const {node, color, joint} of comparison.markers) {
          const p = node.pos;
          if (!visiblePoint(p)) continue;
          ctx.beginPath(); ctx.arc(p.sx,p.sy,joint ? 6 : 4.7,0,Math.PI*2);
          ctx.fillStyle = joint ? '#0b1815' : rgba(color,1); ctx.fill();
          ctx.strokeStyle = joint ? rgba(color,1) : '#0b1815'; ctx.lineWidth = 2; ctx.stroke();
          if (joint) {
            ctx.beginPath(); ctx.arc(p.sx,p.sy,2,0,Math.PI*2); ctx.fillStyle=rgba(color,1); ctx.fill();
          }
        }
        if (labels) {
          const occupied = [];
          for (const {node,color} of comparison.markers) caption(node,true,occupied,color);
        }
      } else if (labels) {
        const occupied = [];
        haveLabels.forEach(n => { if (!domainFilter || n.domain === domainFilter) caption(n,true,occupied); });
        if (selectedNode && selectedNode !== root && selectedNode.depth > 1) caption(selectedNode,false,occupied);
        const small = width < 560;
        const cap = camera.zoom > 1.4 ? Math.floor(Math.min(22,width*height/15000)) : (small ? 0 : 3);
        let count = 0;
        for (const n of annotated) {
          if (count >= cap) break;
          if (n === root || n.depth < 2 || n === selectedNode || (domainFilter && n.domain !== domainFilter)) continue;
          if (camera.zoom < 1.40 && !highlights.has(n.id)) continue;
          if (caption(n,false,occupied)) count++;
        }
      }
      const percent = Math.round(camera.zoom * 100);
      if (percent !== lastZoom) { lastZoom=percent; hooks.onZoom?.(percent); }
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
        const radius=h.tip ? logicalPickRadius*0.78 : logicalPickRadius;
        if (distance>radius*radius) continue;
        const score=distance+(h.tip?6:0)-h.d*3;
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
        const n=stack.pop(); group.push(n.pos,...n.tips); stack.push(...n.children);
      }
      fitPoints(group,1.06,node.depth===1?2.6:3.8,0.73,0.73);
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
      fitPoints(comparison.geometry,0.55,6,0.69,0.66);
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
      const stems=new Map(), geometry=[firstSplit.pos];
      const markers=routes.map((path,i)=>({node:path[path.length-1],color:routeColors[i],joint:false}));
      for (const node of joints) markers.push({node,color:sharedColor,joint:true});
      for (const [i,path] of routes.entries()) {
        for (const node of path.slice(path.indexOf(firstSplit)+1)) {
          const edge=stemByChild.get(node.id);
          if (!stems.has(edge)) geometry.push(edge.c1,edge.c2,edge.end);
          stems.set(edge,(stems.get(edge) || 0) | (1 << i));
        }
      }
      const previousView=comparison ? comparison.previousView : {...goal};
      comparison={stems,geometry,markers,previousView};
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
      domainFilter=sectors[id] ? id : null;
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
