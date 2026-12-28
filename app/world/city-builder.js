// Builds one city island: coastline, districts, rivers, avenues, parks and the town fabric.
import { THREE, Batch, rng } from './kit.js';
import { BLOCKS, insideBlock, doorPoint } from './layout.js';
import { CITIES, DECOR, HOME_ISLANDS, project, projectPath, scaleAt, pointInPolygon, closestOnPolygon, distToPolygonEdge, distToSegment } from './geo.js';
import { LANDMARKS, shop, shopStyle, filler, tree, lamp, bench, C, eixampleBlock, tower, FIT } from './models.js';
import { NavGrid } from './nav.js';
import { detail } from './detail.js';

const shape = (pts, inset = 0, cx = 0, cz = 0) => {
  const s = new THREE.Shape();
  pts.forEach((p, i) => {
    let x = p.x, z = p.z;
    if (inset) { const dx = cx - x, dz = cz - z, L = Math.hypot(dx, dz) || 1; x += dx / L * inset; z += dz / L * inset; }
    i ? s.lineTo(x, -z) : s.moveTo(x, -z);
  });
  s.closePath();
  return s;
};

// Keep a district polygon on the island by pulling outside vertices back to the coast.
function clampPoly(pts, block, inset = 1.5) {
  return pts.map(p => {
    if (pointInPolygon(p.x, p.z, block.poly)) {
      const e = closestOnPolygon(p.x, p.z, block.poly);
      if (e.d >= inset) return p;
    }
    const e = closestOnPolygon(p.x, p.z, block.poly), dx = block.cx - e.x, dz = block.cz - e.z, L = Math.hypot(dx, dz) || 1;
    return { x: e.x + dx / L * inset, z: e.z + dz / L * inset };
  });
}

// Split a polyline into short pieces and keep the ones over this island.
function pieces(path, block, step = 1.6, closed = false) {
  const out = [];
  const pts = closed ? [...path, path[0]] : path;
  for (let i = 0; i + 1 < pts.length; i++) {
    const a = pts[i], b = pts[i + 1], len = Math.hypot(b.x - a.x, b.z - a.z), n = Math.max(1, Math.ceil(len / step));
    for (let k = 0; k < n; k++) {
      const p = { x: a.x + (b.x - a.x) * k / n, z: a.z + (b.z - a.z) * k / n }, q = { x: a.x + (b.x - a.x) * (k + 1) / n, z: a.z + (b.z - a.z) * (k + 1) / n };
      const m = { x: (p.x + q.x) / 2, z: (p.z + q.z) / 2 };
      if (insideBlock(block, m.x, m.z, .6)) out.push({ a: p, b: q, m, len: len / n, ang: Math.atan2(q.x - p.x, q.z - p.z) });
    }
  }
  return out;
}

export function buildCity(world, block) {
  const { scene, mats, gradient, heightAt, layout, names } = world;
  const city = CITIES[block.id];
  const R = rng(block.id + '-v2');

  // ---- island body + grass slab (+ satellite islets) ----
  const sh = shape(block.poly);
  const body = new THREE.ExtrudeGeometry(shape(block.poly, .8, block.cx, block.cz), { depth: 6, bevelEnabled: true, bevelSize: .6, bevelThickness: .6, bevelSegments: 2, curveSegments: 4 });
  body.rotateX(-Math.PI / 2);
  const island = new THREE.Mesh(body, detail(new THREE.MeshToonMaterial({ color: block.side, gradientMap: gradient }), 'cliff'));
  island.position.y = -6.9; island.receiveShadow = true;
  const slab = new THREE.ExtrudeGeometry(sh, { depth: .3, bevelEnabled: true, bevelSize: .7, bevelThickness: .5, bevelSegments: 3, curveSegments: 4 });
  slab.rotateX(-Math.PI / 2);
  const grassMat = detail(new THREE.MeshToonMaterial({ color: block.top, gradientMap: gradient }), 'grass');
  const grass = new THREE.Mesh(slab, grassMat);
  grass.position.y = -.8; grass.receiveShadow = true;
  scene.add(island, grass);
  for (const islet of block.islets) {
    const g = new THREE.CylinderGeometry(islet.r, islet.r * .82, 6.2, 24);
    const m = new THREE.Mesh(g, detail(new THREE.MeshToonMaterial({ color: block.side, gradientMap: gradient }), 'cliff'));
    m.position.set(islet.x, -3.35, islet.z); m.receiveShadow = true;
    const top = new THREE.Mesh(new THREE.CylinderGeometry(islet.r + .3, islet.r + .3, .5, 24), grassMat);
    top.position.set(islet.x, -.25, islet.z); top.receiveShadow = true;
    scene.add(m, top);
  }
  const foam = new THREE.Mesh(new THREE.ShapeGeometry(shape(block.poly, -2.4, block.cx, block.cz)), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .4 }));
  foam.rotation.x = -Math.PI / 2; foam.position.y = -2.0;
  scene.add(foam); world.foams.push(foam);

  const nav = new NavGrid(block, (x, z) => insideBlock(block, x, z, .9));
  const occ = nav.blocked.slice();
  const occFree = (x, z) => { const [i, j] = nav.toCell(x, z); return nav.inside(i, j) && !occ[j * nav.w + i]; };
  const occMark = (x, z, r) => { const [i0, j0] = nav.toCell(x - r, z - r), [i1, j1] = nav.toCell(x + r, z + r); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (nav.inside(i, j)) { const p = nav.toWorld(i, j); if (Math.hypot(p.x - x, p.z - z) <= r) occ[j * nav.w + i] = 1; } };
  const areaFree = (x, z, r) => { for (let a = 0; a < 8; a++) if (!occFree(x + Math.cos(a * .785) * r, z + Math.sin(a * .785) * r)) return false; return occFree(x, z); };
  const b = new Batch();
  const items = layout.items.filter(i => i.city === block.id);
  // Roads and streams stop at a landmark's own plaza instead of cutting through the building.
  const onItem = (x, z, k = .92) => items.some(i => Math.hypot(i.x - x, i.z - z) < i.r * k);
  const roadsOut = [];

  if (city) {
    // ---- districts ----
    const urban = clampPoly(projectPath(block.id, city.urban), block);
    b.extrude(shape(urban), .04, city.urbanColor, { rx: -Math.PI / 2, y: .005 });
    for (const park of city.parks) {
      const poly = clampPoly(projectPath(block.id, park.pts), block, 1.2);
      b.extrude(shape(poly), .05, park.forest ? '#6fbf55' : '#86d067', { rx: -Math.PI / 2, y: .01 });
      const xs = poly.map(p => p.x), zs = poly.map(p => p.z);
      for (let x = Math.min(...xs); x < Math.max(...xs); x += park.forest ? 2.1 : 2.8) for (let z = Math.min(...zs); z < Math.max(...zs); z += park.forest ? 2.1 : 2.8) {
        const px = x + (R() - .5) * 1.4, pz = z + (R() - .5) * 1.4;
        if (!pointInPolygon(px, pz, poly) || R() < (park.forest ? .15 : .45) || !occFree(px, pz)) continue;
        if (items.some(i => Math.hypot(i.x - px, i.z - pz) < i.r + 1.5)) continue;
        tree(b, px, pz, .65 + R() * .35, park.forest ? (R() > .4 ? 'pine' : 'round') : (block.id === 'sevilla' ? 'orange' : 'round'), R);
        occMark(px, pz, .9); nav.blockCircle(px, pz, .4);
      }
    }
    // ---- rivers: block walking except at bridges ----
    for (const river of city.rivers) {
      const ps = pieces(projectPath(block.id, river.pts), block, 1.2).filter(p => !onItem(p.m.x, p.m.z));
      const w = river.w;
      for (const p of ps) {
        b.box(w + .9, .05, p.len + .25, '#d9c79e', { x: p.m.x, z: p.m.z, y: .015, ry: p.ang });
        b.box(w, .06, p.len + .25, '#46b7f0', { x: p.m.x, z: p.m.z, y: .03, ry: p.ang });
        for (let t = 0; t <= 1; t += .5) { const x = p.a.x + (p.b.x - p.a.x) * t, z = p.a.z + (p.b.z - p.a.z) * t; nav.blockCircle(x, z, w / 2 + .3); occMark(x, z, w / 2 + .6); }
      }
      world.rivers.push({ city: block.id, pts: ps.map(p => p.m), w });
      // footbridges every few pieces
      ps.forEach((p, i) => { if (i % 8 === 4) world.bridgeAt.push({ city: block.id, x: p.m.x, z: p.m.z, ang: p.ang + Math.PI / 2, wid: 1.4, len: w + 1.5 }); });
    }
    // ---- avenues ----
    for (const road of city.roads) {
      const path = projectPath(block.id, road.pts);
      const all = pieces(path, block, 1.2, road.loop), ps = all.filter(p => !onItem(p.m.x, p.m.z));
      const w = road.w;
      for (const p of ps) {
        const y = heightAt(p.m.x, p.m.z);
        const rx = p.tilt = -Math.atan2(heightAt(p.b.x, p.b.z) - heightAt(p.a.x, p.a.z), p.len); // follow the slope
        b.box(w + .7, .05, p.len + .3, '#e6dccb', { x: p.m.x, z: p.m.z, y: y + .02, ry: p.ang, rx });
        b.box(w, .06, p.len + .3, '#6d6f7c', { x: p.m.x, z: p.m.z, y: y + .035, ry: p.ang, rx });
        for (let t = 0; t <= 1; t += .5) occMark(p.a.x + (p.b.x - p.a.x) * t, p.a.z + (p.b.z - p.a.z) * t, w / 2 + .35);
      }
      ps.forEach((p, i) => {
        const y = heightAt(p.m.x, p.m.z), nx = Math.cos(p.ang), nz = -Math.sin(p.ang);
        if (w >= 1.7 && i % 2 === 0 && i % 9 !== 4) b.box(.12, .02, p.len * .5, '#ffffff', { x: p.m.x, z: p.m.z, y: y + .085, ry: p.ang, rx: p.tilt });
        if (w >= 1.4 && i % 9 === 4) for (let k = -2; k <= 2; k++) b.box(.22, .02, w * .9, '#ffffff', { x: p.m.x + Math.sin(p.ang) * k * .4, z: p.m.z + Math.cos(p.ang) * k * .4, y: y + .085, ry: p.ang + Math.PI / 2 });
        if (road.trees && i % 3 === 1) for (const s of [-1, 1]) { const x = p.m.x + nx * s * (w / 2 + .55), z = p.m.z + nz * s * (w / 2 + .55); if (occFreeLoose(x, z)) tree(b, x, z, .5, block.id === 'sevilla' ? 'orange' : block.id === 'barcelona' && R() > .5 ? 'palm' : 'round', R); }
        if (i % 5 === 2) { const lx = p.m.x + nx * (w / 2 + .45), lz = p.m.z + nz * (w / 2 + .45); lamp(b, lx, lz, { y }); world.lamps.push({ x: lx, y, z: lz }); }
        if (road.lights && i % 3 === 0) { const x1 = p.m.x + nx * (w / 2 + .5), z1 = p.m.z + nz * (w / 2 + .5), x2 = p.m.x - nx * (w / 2 + .5), z2 = p.m.z - nz * (w / 2 + .5); xmasLights(b, x1, z1, x2, z2, y + 2.6); }
      });
      // one bridge per place where an avenue crosses a river
      const overWater = p => world.rivers.some(r => r.city === block.id && r.pts.some(q => Math.hypot(q.x - p.m.x, q.z - p.m.z) < r.w * .75 + .3));
      for (let i = 0; i < ps.length; i++) {
        if (!overWater(ps[i])) continue;
        let j = i; while (j + 1 < ps.length && overWater(ps[j + 1])) j++;
        const m = ps[(i + j) >> 1], len = (j - i + 1) * 1.2 + .8;
        for (let k = i; k <= j; k++) nav.unblockCircle(ps[k].m.x, ps[k].m.z, Math.max(1.3, w / 2 + .5));
        if (len < 9) world.bridgeAt.push({ city: block.id, x: m.m.x, z: m.m.z, ang: m.ang, wid: w + .5, len, road: true });
        i = j;
      }
      roadsOut.push({ name: road.name, w, pts: all.length ? [all[0].a, ...all.map(p => p.b)] : [], segs: ps, hide: onItem });
      function occFreeLoose(x, z) { return insideBlock(block, x, z, .8) && !items.some(it => Math.hypot(it.x - x, it.z - z) < it.r + .5); }
    }
    // Avenue bridges win; a footbridge that would sit on top of another bridge is dropped.
    const bridges = [];
    for (const br of world.bridgeAt.filter(x => x.city === block.id).sort((p, q) => !!q.road - !!p.road)) if (bridges.every(o => Math.hypot(o.x - br.x, o.z - br.z) > (o.len + br.len) / 2 + 1)) bridges.push(br);
    world.bridgeAt = world.bridgeAt.filter(x => x.city !== block.id).concat(bridges);
    for (const br of bridges) {
      const L = br.len, wid = br.wid;
      b.group({ x: br.x, z: br.z, ry: br.ang }, g => {
        if (!br.road) g.box(wid, .1, L, '#c99a62', { y: .02 }); // an avenue brings its own deck
        for (const s of [-1, 1]) g.box(.14, .45, L, '#f2e6cf', { x: s * wid / 2, y: .04 });
      });
      nav.unblockCircle(br.x, br.z, Math.max(1.3, wid / 2 + .4));
    }
    // ---- hills (terrain mounds) ----
    for (const m of world.mounds.filter(m => m.city === block.id)) {
      b.add(moundGeometry(m), m.color || shadeHex(block.top, -.07), { y: .002 });
    }
  }

  // ---- itinerary + scenery buildings (drawn with ink outlines and window frames) ----
  b.outline = .05;
  for (const it of items) {
    const y = heightAt(it.x, it.z);
    const lm = LANDMARKS[it.key];
    const fit = FIT[it.key] || 1;
    b.push({ x: it.x, y: y + .04, z: it.z, ry: it.ry || 0, s: fit });
    if (lm) lm.build(b, R);
    else { b.cyl(it.r + .2, it.r + .2, .06, '#f2e2c4', { y: .03 }, 20); shop(b, shopStyle(it.key, names.get(it.key)?.category || ''), R, block.id); }
    b.pop();
    nav.blockCircle(it.x, it.z, it.r * .8, true);
    occMark(it.x, it.z, it.r + .7);
    const d = doorPoint(it); nav.unblockCircle(d.x, d.z, 1); occMark(d.x, d.z, 1.4);
    if (!it.ry) for (const k of [1.8, 3.6, 5.4, 7.2]) occMark(d.x, d.z + k, k < 4 || HOME_ISLANDS[block.id] ? 2.4 : 1.8); // keep the camera's view of the arriving team open
    it.y = y; world.occluders.push({ x: it.x, z: it.z, r: it.r * .85, h: y + (lm?.h || 6) * .85, key: it.key }); it.h = lm?.h || 6.5;
  }
  b.outline = 0;
  for (const it of items) { const d = doorPoint(it); nav.unblockCircle(d.x, d.z, 1); }
  for (const islet of block.islets) if (islet.bridge) { const { a, b: e } = islet.bridge, n = Math.ceil(Math.hypot(e.x - a.x, e.z - a.z)); for (let k = 0; k <= n; k++) occMark(a.x + (e.x - a.x) * k / n, a.z + (e.z - a.z) * k / n, 2.6); }

  // ---- reserve a street to every door (and the railway / coach road out of town) before houses go up ----
  const street = (from, to, width) => {
    const path = nav.find(from.x, from.z, to.x, to.z);
    if (!path.length) { console.warn('[world] no way to', to); return path; }
    for (const c of nav.lastCells) {
      occMark(c.x, c.z, width);
      if (!nav.isFree(c.x, c.z)) {
        const river = world.rivers.find(r => r.city === block.id && r.pts.some(q => Math.hypot(q.x - c.x, q.z - c.z) < r.w));
        nav.unblockCircle(c.x, c.z, 1.3);
        if (river) b.box(1.7, .1, 1.7, '#c99a62', { x: c.x, z: c.z, y: .03, ry: .4 });
      }
    }
    return path;
  };
  const hub = items.find(i => !i.satellite && !i.transport) || items.find(i => !i.satellite);
  if (hub) for (const it of items) if (it !== hub) street(doorPoint(hub), doorPoint(it), 1.1);
  world.cityLines ||= {};
  for (const c of layout.connectors) {
    if (c.mode === 'plane' || (c.a !== block.id && c.b !== block.id)) continue;
    const station = layout.byKey.get(c.stations[c.a === block.id ? 0 : 1]), port = c.a === block.id ? c.from : c.to;
    if (!station) continue;
    const start = doorPoint(station), line = [start, ...street(start, port, 1.7), port];
    world.cityLines[`${c.id}|${block.id}`] = line;
    for (let i = 0; i + 1 < line.length; i++) {
      const p = line[i], q = line[i + 1], len = Math.hypot(q.x - p.x, q.z - p.z), ang = Math.atan2(q.x - p.x, q.z - p.z); if (len < .2) continue;
      b.group({ x: (p.x + q.x) / 2, z: (p.z + q.z) / 2, y: .074, ry: ang }, g => {
        g.box(2, .05, len + .8, c.mode === 'train' ? '#c9b79a' : '#7d7f8c');
        if (c.mode === 'train') { for (let k = -len / 2; k < len / 2; k += 1) g.box(1.5, .04, .22, C.wood, { z: k, y: .04 }); for (const x of [-.45, .45]) g.box(.09, .08, len + .4, '#5b5f6f', { x, y: .05 }); }
        else for (let k = -len / 2; k < len / 2; k += 2.2) g.box(.12, .02, 1, C.yellow, { z: k, y: .05 });
      });
    }
  }

  // ---- Barcelona's Eixample grid ----
  if (city?.grid) {
    const g = city.grid, ang = g.angle * Math.PI / 180, c0 = city.center;
    const region = g.region;
    const lats = region.map(p => p[0]), lons = region.map(p => p[1]);
    const mLat = 110540, mLon = 111320 * Math.cos(c0[0] * Math.PI / 180);
    const ext = Math.max((Math.max(...lats) - Math.min(...lats)) * mLat, (Math.max(...lons) - Math.min(...lons)) * mLon);
    const midLat = (Math.max(...lats) + Math.min(...lats)) / 2, midLon = (Math.max(...lons) + Math.min(...lons)) / 2;
    const inRegion = (la, lo) => { let inside = false; for (let i = 0, j = region.length - 1; i < region.length; j = i++) { const a = region[i], bb = region[j]; if ((a[0] > la) !== (bb[0] > la) && lo < (bb[1] - a[1]) * (la - a[0]) / (bb[0] - a[0]) + a[1]) inside = !inside; } return inside; };
    for (let u = -ext; u <= ext; u += g.pitch) for (let v = -ext; v <= ext; v += g.pitch) {
      const e = u * Math.cos(ang) - v * Math.sin(ang), n = u * Math.sin(ang) + v * Math.cos(ang);
      const la = midLat + n / mLat, lo = midLon + e / mLon;
      if (!inRegion(la, lo)) continue;
      const p = project(block.id, la, lo), size = Math.min(4.2, g.pitch * .82 * scaleAt(block.id, la, lo, g.pitch));
      if (size < 1.6 || !areaFree(p.x, p.z, size * .62)) continue;
      b.group({ x: p.x, y: heightAt(p.x, p.z), z: p.z, ry: ang + gridTwist(block.id, la, lo) }, gg => eixampleBlock(gg, size, R));
      occMark(p.x, p.z, size * .7); nav.blockCircle(p.x, p.z, size * .55);
    }
  }

  // ---- town fabric: buildings lining every avenue, then infill ----
  const urbanPoly = city ? clampPoly(projectPath(block.id, city.urban), block) : null;
  const place = (x, z, w, d, ry, style) => {
    const r = Math.max(w, d) * .62;
    if (!areaFree(x, z, r)) return false;
    const y = heightAt(x, z);
    b.group({ x, y, z, ry }, g => style === 'tower' ? tower(g, R, 6 + R() * 6) : filler(g, R, block.id, w, d));
    occMark(x, z, r); nav.blockRect(x, z, w * .9, d * .9); world.occluders.push({ x, z, r: Math.max(w, d) * .55, h: y + (style === 'tower' ? 12 : 5) });
    return true;
  };
  for (const road of roadsOut) for (const p of road.segs) {
    if (R() < .25) continue;
    const nx = Math.cos(p.ang), nz = -Math.sin(p.ang);
    for (const s of [-1, 1]) {
      const w = 2.4 + R() * .9, d = 2.4 + R() * .6, off = road.w / 2 + .45 + d / 2 + .25;
      const x = p.m.x + nx * s * off, z = p.m.z + nz * s * off;
      const tall = block.id === 'madrid' && Math.hypot(x - project('madrid', 40.468, -3.689).x, z - project('madrid', 40.468, -3.689).z) < 9;
      place(x, z, w, d, p.ang + (s > 0 ? -Math.PI / 2 : Math.PI / 2), tall ? 'tower' : 'house');
    }
  }
  const xs = block.poly.map(p => p.x), zs = block.poly.map(p => p.z);
  for (let x = Math.min(...xs) + 2; x < Math.max(...xs) - 2; x += 3.5) for (let z = Math.min(...zs) + 2; z < Math.max(...zs) - 2; z += 3.5) {
    const px = x + (R() - .5) * 1.2, pz = z + (R() - .5) * 1.2;
    if (!insideBlock(block, px, pz, 2.4)) continue;
    const inUrban = urbanPoly ? pointInPolygon(px, pz, urbanPoly) : true;
    const roll = R();
    if (inUrban ? roll < .2 : roll < .62) continue;
    if (!inUrban && roll < .8) { if (areaFree(px, pz, .9)) { tree(b, px, pz, .7 + R() * .35, block.id === 'granada' ? 'cypress' : block.id === 'sevilla' ? 'orange' : HOME_ISLANDS[block.id] ? 'palm' : R() > .5 ? 'pine' : 'round', R); occMark(px, pz, .9); nav.blockCircle(px, pz, .4); } continue; }
    const w = inUrban ? 2.6 + R() * 1 : 2.2 + R() * .6, d = inUrban ? 2.5 + R() * .8 : 2.2 + R() * .6;
    place(px, pz, w, d, (R() > .5 ? 0 : Math.PI / 2) + (R() - .5) * .12, 'house');
  }

  // ---- wild flowers and tufts of grass on the open lawns ----
  const petals = ['#ff8fb1', '#ffffff', '#ffd84d', '#c79bff', '#ff7a6b'];
  for (let i = 0, n = 0; i < 900 && n < 130; i++) {
    const x = block.cx + (R() - .5) * 2 * block.R, z = block.cz + (R() - .5) * 2 * block.R;
    if (!insideBlock(block, x, z, 1.4) || urbanPoly && pointInPolygon(x, z, urbanPoly) || !areaFree(x, z, .6)) continue;
    const y = heightAt(x, z), color = petals[Math.floor(R() * petals.length)]; n++;
    for (let k = 0; k < 3; k++) {
      const a = R() * 6.28, d = .12 + R() * .34, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d;
      b.cone(.07, .3 + R() * .16, k ? '#5cab48' : '#79c257', { x: px, y, z: pz, rz: (R() - .5) * .5, rx: (R() - .5) * .5 }, 4);
      if (n % 3) b.sphere(.085, color, { x: px + .05, y: y + .3 + R() * .1, z: pz, sy: .7 }, 5);
    }
  }

  // ---- Granada: Sierra Nevada on the south-east coast ----
  if (block.id === 'granada') {
    const pts = block.poly.filter(p => p.x > block.cx + block.R * .25 && p.z > block.cz - block.R * .1);
    for (let i = 0; i < Math.min(5, pts.length); i++) {
      const p = pts[Math.floor(i * pts.length / 5)], dx = block.cx - p.x, dz = block.cz - p.z, L = Math.hypot(dx, dz);
      const x = p.x + dx / L * 6, z = p.z + dz / L * 6, h = 6 + (i % 3) * 2, r = 4.5;
      if (!items.some(it => Math.hypot(it.x - x, it.z - z) < it.r + r)) { b.cone(r, h, '#8aa0b8', { x, z }, 9); b.cone(r * .47, h * .46, C.snow, { x, z, y: h * .56 }, 9); nav.blockCircle(x, z, r * .9); }
    }
  }
  // ---- island name board at the southern shore ----
  const flat = block.poly.filter(p => heightAt(p.x, p.z - 2.6) < .01 && insideBlock(block, p.x, p.z - 2.6, 1.2) && [-2.4, 0, 2.4].every(k => insideBlock(block, p.x + k, p.z - 2.6, .2) && heightAt(p.x + k, p.z - 2.6) < .01 && !onItem(p.x + k, p.z - 2.6, 1)));
  const south = (flat.length ? flat : block.poly).reduce((a, p) => p.z > a.z ? p : a);
  b.group({ x: south.x, z: south.z - 2.6 }, g => { g.box(.25, 2.2, .25, C.wood, { x: -1.8 }); g.box(.25, 2.2, .25, C.wood, { x: 1.8 }); g.box(4.6, 1.3, .25, block.accent, { y: 1.3 }); g.box(4.2, .9, .27, C.white, { y: 1.5 }); });

  const group = b.build(mats);
  scene.add(group);
  world.nav[block.id] = nav;
  world.roads[block.id] = roadsOut;
}

function xmasLights(b, x1, z1, x2, z2, y) {
  const colors = ['#ff6b6b', '#ffd23f', '#3fc5ff', '#6be675', '#ff9de2', '#ffffff'];
  for (let i = 0; i <= 6; i++) { const t = i / 6, sag = Math.sin(t * Math.PI) * .35; b.sphere(.1, colors[i % 6], { x: x1 + (x2 - x1) * t, y: y - sag, z: z1 + (z2 - z1) * t }, 5, 'light'); }
}
function gridTwist() { return 0; }
// Height of a hill at a point; near the shore it drops to the beach so it never hangs over the sea.
export function moundAt(m, x, z, d = Math.hypot(x - m.x, z - m.z)) {
  let h = mound(m, d);
  for (const p of m.pads || []) {
    const q = Math.hypot(x - p.x, z - p.z); if (q >= p.r + p.blend) continue;
    h += (p.level - h) * (1 - smooth((q - p.r) / p.blend));
  }
  if (!m.poly || h <= 0) return h;
  if (!pointInPolygon(x, z, m.poly)) return 0;
  return h * smooth((distToPolygonEdge(x, z, m.poly) - .2) / 1.3);
}
function moundGeometry(m, seg = 80, rings = 26) {
  const pos = [m.x, moundAt(m, m.x, m.z), m.z], idx = [];
  for (let s = 0; s < seg; s++) {
    const a = s / seg * Math.PI * 2, dx = Math.cos(a), dz = Math.sin(a);
    let end = m.rb;
    if (m.poly) for (let d = 0; d <= m.rb; d += .1) if (!pointInPolygon(m.x + dx * d, m.z + dz * d, m.poly) || distToPolygonEdge(m.x + dx * d, m.z + dz * d, m.poly) < .2) { end = d; break; }
    for (let i = 1; i <= rings; i++) {
      // half of the rings go to the slope at the rim, where the shape actually bends
      const flat = Math.max(0, Math.min(m.rt, end - 1.5)), d = i <= 10 ? flat * i / 10 : flat + (end - flat) * (i - 10) / (rings - 10);
      pos.push(m.x + dx * d, moundAt(m, m.x + dx * d, m.z + dz * d, d), m.z + dz * d);
    }
  }
  const at = (s, i) => 1 + (s % seg) * rings + i - 1;
  for (let s = 0; s < seg; s++) {
    idx.push(0, at(s + 1, 1), at(s, 1));
    for (let i = 1; i < rings; i++) idx.push(at(s, i), at(s + 1, i), at(s, i + 1), at(s + 1, i), at(s + 1, i + 1), at(s, i + 1));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
export function mound(m, d) { return d <= m.rt ? m.h : d >= m.rb ? 0 : m.h * (1 - smooth((d - m.rt) / (m.rb - m.rt))); }
function smooth(t) { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); }
export function shadeHex(hex, amt) { const c = new THREE.Color(hex); const hsl = {}; c.getHSL(hsl); c.setHSL(hsl.h, hsl.s, Math.max(0, Math.min(1, hsl.l + amt))); return '#' + c.getHexString(); }
export { distToSegment, DECOR };
