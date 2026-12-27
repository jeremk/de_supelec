// Turns the compiled map (BSP v30) back into editable .map sources, one per zone:
//   node tools/map/decompile.mjs maps/original/de_supelec.bsp outdir
// Used once to take over the original map; maps/src/ is now the reference and is edited by hand.
import fs from 'node:fs';
import path from 'node:path';
import { parseBSP, faceVertexIndices } from './bsp.mjs';
import { dot, cross, norm, clip, area, bounds, solid, volume, boxSides, sub } from './geom.mjs';
import { writeMap } from './mapfile.mjs';
import { zoneOf } from './zones.mjs';

const [src, outDir] = process.argv.slice(2);
const bsp = parseBSP(fs.readFileSync(src));
const SKIN = 32; // how much solid is kept behind a visible surface

// ---------------------------------------------------------------- faces, indexed by plane
const nrm = (i) => [bsp.planeNormals[i * 3], bsp.planeNormals[i * 3 + 1], bsp.planeNormals[i * 3 + 2]];
const canon = new Map(); // texinfo -> id of the first equivalent one
const keyOf = (ti) => { // the texture shift only counts modulo the texture size
  const t = bsp.texinfo[ti], m = bsp.textures[t.miptex];
  const w = (x, s) => { const r = ((x % s) + s) % s; return Math.round((s - r < 0.05 ? 0 : r) * 8); };
  return [t.miptex, ...t.s.slice(0, 3).map((x) => x.toFixed(4)), w(t.s[3], m.width), ...t.t.slice(0, 3).map((x) => x.toFixed(4)), w(t.t[3], m.height)].join();
};
const firstOf = new Map();
bsp.texinfo.forEach((_, i) => { const k = keyOf(i); if (!firstOf.has(k)) firstOf.set(k, i); canon.set(i, firstOf.get(k)); });

// The original reused the building's generic textures in the gym: give its surfaces their own names.
const GYM = { x0: -576, x1: 669, y0: 1100, y1: 3626, courtY0: 1148, courtY1: 3200 }, STOREY_TOP = 239;
function gymName(name, w) {
  const [x, y] = [0, 1].map((k) => w.reduce((t, p) => t + p[k], 0) / w.length), top = Math.max(...w.map((p) => p[2]));
  if (x < GYM.x0 - 2 || x > GYM.x1 + 2 || y < GYM.y0 || y > GYM.y1 + 2) return null;
  const end = Math.abs(y - GYM.courtY0) < 3 || Math.abs(y - GYM.courtY1) < 3;
  const side = (Math.abs(x - GYM.x0) < 3 || Math.abs(x - GYM.x1) < 3) && y < GYM.courtY1 + 10;
  const low = top < STOREY_TOP;
  if (name === 'tk_fabricblu') return 'gym_floor';
  if (name === 'enjoyblakmirror') return end ? 'gym_ochre' : null;
  if (name === 'generic99') return (end && (low || (x > -170 && x < 245))) || (side && low) ? 'gym_ochre' : null;
  if (name === 'fifties_wall03' && low) return end ? 'gym_end' : side || top < STOREY_TOP - 10 ? 'gym_side' : null;
  return null;
}
const renamed = new Map(); // "texinfo gym name" -> id beyond the real texinfos
const infos = bsp.texinfo.map((t) => ({ ...t, tex: bsp.textures[t.miptex].name }));
function surface(ti, w) {
  const g = gymName(infos[ti].tex.toLowerCase(), w);
  if (!g) return ti;
  const k = `${ti} ${g}`;
  if (!renamed.has(k)) renamed.set(k, infos.push({ ...infos[ti], tex: g }) - 1);
  return renamed.get(k);
}

function facesByPlane(m) {
  const map = new Map();
  for (let fi = m.firstface; fi < m.firstface + m.numfaces; fi++) {
    const f = bsp.faces[fi];
    let n = nrm(f.planenum), d = bsp.planeDists[f.planenum];
    if (f.side) { n = n.map((x) => -x); d = -d; }
    const w = faceVertexIndices(bsp, f).map((v) => [bsp.vertices[v * 3], bsp.vertices[v * 3 + 1], bsp.vertices[v * 3 + 2]]);
    const face = { n, d, w, ti: surface(canon.get(f.texinfo), w) };
    const k = Math.round(d);
    for (const q of [k - 1, k, k + 1]) { if (!map.has(q)) map.set(q, []); map.get(q).push(face); }
  }
  return map;
}

// Visible parts of one side: [{ ti, w }]
function exposures(side, sides, faces) {
  const out = [];
  for (const f of faces.get(Math.round(side.d)) || []) {
    if (dot(f.n, side.n) < 0.9999 || Math.abs(f.d - side.d) > 0.05) continue;
    let w = f.w;
    for (const o of sides) { if (o !== side) w = clip(w, o.n, o.d); if (!w) break; }
    if (w && area(w) > 0.5) out.push({ ti: f.ti, w });
  }
  return out;
}

// ---------------------------------------------------------------- solid leaves -> convex cells
function cells(mi) {
  const m = bsp.models[mi], out = [];
  const box = boxSides(m.mins.map((x) => x - 48), m.maxs.map((x) => x + 48));
  (function walk(num, planes) {
    if (num < 0) {
      const c = bsp.leafContents[-1 - num];
      if (c === -1) return;
      const s = solid([...planes, ...box]);
      if (s && volume(s) > 1) out.push({ ...s, contents: c });
      return;
    }
    const n = nrm(bsp.nodePlane[num]), d = bsp.planeDists[bsp.nodePlane[num]];
    walk(bsp.nodeChildren[num * 2], [...planes, { n: n.map((x) => -x), d: -d }]);
    walk(bsp.nodeChildren[num * 2 + 1], [...planes, { n, d }]);
  })(m.headnode[0], []);
  return out;
}

const uniform = (e) => e.every((x) => x.ti === e[0].ti);

function dress(c, faces) { for (const s of c.sides) s.ex = exposures(s, c.sides, faces); return c; }

// Two cells become one when they share a whole side, their union is convex and textures agree.
function tryMerge(a, b, faces) {
  if (a.contents !== b.contents) return null;
  for (let k = 0; k < 3; k++) if (a.mins[k] > b.maxs[k] + 0.05 || b.mins[k] > a.maxs[k] + 0.05) return null;
  const shared = a.sides.find((s) => b.sides.some((o) => dot(s.n, o.n) < -0.99999 && Math.abs(s.d + o.d) < 0.03));
  if (!shared) return null;
  const inside = (s, c) => c.sides.every((o) => o.w.every((p) => dot(s.n, p) <= s.d + 0.03));
  const m = solid([...a.sides.filter((s) => inside(s, b)), ...b.sides.filter((s) => inside(s, a))].map(({ n, d }) => ({ n, d })));
  if (!m) return null;
  const v = volume(m), want = volume(a) + volume(b);
  if (Math.abs(v - want) > Math.max(1, want * 1e-5)) return null;
  dress(m, faces);
  if (!m.sides.every((s) => s.ex.length === 0 || uniform(s.ex))) return null;
  m.contents = a.contents;
  return m;
}

function mergeAll(list, faces) {
  for (let again = true; again;) {
    again = false;
    list.sort((p, q) => p.mins[0] - q.mins[0]);
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; list[i] && j < list.length; j++) {
        if (!list[j]) continue;
        if (list[j].mins[0] > list[i].maxs[0] + 0.05) break;
        const m = tryMerge(list[i], list[j], faces);
        if (m) { list[i] = m; list[j] = null; again = true; j = i; }
      }
    }
    list = list.filter(Boolean);
  }
  return list;
}

const plain = (c) => c.sides.map(({ n, d }) => ({ n, d }));
const cutBox = (c, b, pad) => solid([...plain(c), ...boxSides(b.mins.map((x) => x - pad), b.maxs.map((x) => x + pad))]);

// Keep only a skin of solid behind what is visible, so the space around the building is free.
function trim(c, faces) {
  const seen = c.sides.filter((s) => s.ex.length);
  if (!seen.length) return [];
  const whole = cutBox(c, bounds(seen.flatMap((s) => s.ex.flatMap((e) => e.w))), SKIN);
  if (!whole) return [];
  const slabs = seen.map((s) => {
    const b = cutBox(whole, bounds(s.ex.flatMap((e) => e.w)), SKIN);
    return b && solid([...plain(b), { n: s.n.map((x) => -x), d: SKIN - s.d }]);
  }).filter(Boolean);
  const vol = slabs.reduce((t, s) => t + volume(s), 0);
  const parts = volume(whole) > vol * 1.3 ? slabs : [whole];
  return parts.map((p) => dress(Object.assign(p, { contents: c.contents }), faces));
}

// Cut a cell until each side shows a single texture mapping.
function splitTextures(c, faces, depth = 0) {
  const s = c.sides.find((x) => x.ex.length && !uniform(x.ex));
  if (!s || depth > 40) return [c];
  let best = null;
  for (const e of s.ex) for (let i = 0; i < e.w.length; i++) {
    const a = e.w[i], q = e.w[(i + 1) % e.w.length], dir = sub(q, a);
    if (Math.hypot(...dir) < 0.5) continue;
    const n = norm(cross(dir, s.n)), d = dot(n, a);
    let cut = 0, l = new Set(), r = new Set();
    for (const f of s.ex) {
      const x = f.w.map((p) => dot(n, p) - d), lo = Math.min(...x), hi = Math.max(...x);
      if (lo < -0.1) l.add(f.ti);
      if (hi > 0.1) r.add(f.ti);
      if (lo < -0.1 && hi > 0.1) cut++;
    }
    if (!l.size || !r.size) continue;
    const score = cut * 2 + l.size + r.size + (Math.max(...n.map(Math.abs)) > 0.9999 ? 0 : 1);
    if (!best || score < best.score) best = { score, n, d };
  }
  if (!best) return [c];
  const { n, d } = best;
  const halves = [solid([...plain(c), { n, d }]), solid([...plain(c), { n: n.map((x) => -x), d: -d }])].filter(Boolean);
  if (halves.length < 2) return [c];
  return halves.flatMap((h) => splitTextures(dress(Object.assign(h, { contents: c.contents }), faces), faces, depth + 1));
}

// ---------------------------------------------------------------- back to .map brushes
const snap = (p) => p.map((x) => (Math.abs(x - Math.round(x)) < 0.02 ? Math.round(x) : x));
function threePoints(w) { // the widest triangle keeps the plane accurate; clockwise from outside
  let best = null;
  for (let i = 0; i < w.length; i++) for (let j = i + 1; j < w.length; j++) for (let k = j + 1; k < w.length; k++) {
    const a = area([w[i], w[j], w[k]]);
    if (!best || a > best.a) best = { a, t: [w[i], w[k], w[j]] };
  }
  return best.t.map(snap);
}

function axes(n) { const k = n.map(Math.abs), i = k.indexOf(Math.max(...k)); return i === 2 ? [[1, 0, 0], [0, -1, 0]] : i === 0 ? [[0, 1, 0], [0, 0, -1]] : [[1, 0, 0], [0, 0, -1]]; }

let mixed = 0;
function toBrush(c) {
  return { mins: c.mins, maxs: c.maxs, sides: c.sides.map((s) => {
    const p = threePoints(s.w);
    if (c.contents === -6) { const [u, v] = axes(s.n); return { p, tex: 'sky', u: [...u, 0], v: [...v, 0], su: 1, sv: 1 }; }
    if (!s.ex.length) { const [u, v] = axes(s.n); return { p, tex: 'NULL', u: [...u, 0], v: [...v, 0], su: 1, sv: 1 }; }
    if (!uniform(s.ex)) mixed++;
    const areas = new Map();
    for (const e of s.ex) areas.set(e.ti, (areas.get(e.ti) || 0) + area(e.w));
    const t = infos[[...areas].sort((a, b) => b[1] - a[1])[0][0]];
    const ls = Math.hypot(...t.s.slice(0, 3)), lt = Math.hypot(...t.t.slice(0, 3));
    return { p, tex: t.tex, u: [...t.s.slice(0, 3).map((x) => x / ls), t.s[3]], v: [...t.t.slice(0, 3).map((x) => x / lt), t.t[3]], su: 1 / ls, sv: 1 / lt };
  }) };
}

function rebuild(mi, world) {
  const faces = facesByPlane(bsp.models[mi]);
  let list = cells(mi).map((c) => dress(c, faces));
  const n0 = list.length;
  list = mergeAll(list, faces);
  const n1 = list.length;
  if (world) list = list.flatMap((c) => (c.contents === -6 ? [c] : trim(c, faces)));
  list = list.flatMap((c) => (c.contents === -6 ? [c] : splitTextures(c, faces)));
  list = mergeAll(list, faces);
  if (world) console.log(`monde: ${n0} cellules, ${n1} fusionnées, ${list.length} brosses`);
  return list.map(toBrush);
}

const zones = new Map();
const zone = (name) => { if (!zones.has(name)) zones.set(name, { brushes: [], ents: [] }); return zones.get(name); };
const mid = (b) => b.mins.map((x, k) => (x + b.maxs[k]) / 2);
for (const b of rebuild(0, true)) zone(zoneOf(mid(b))).brushes.push(b);
for (const e of bsp.entities) {
  if (e.classname === 'worldspawn') continue;
  const { model, ...keys } = e;
  if (model && model[0] === '*') {
    const mi = +model.slice(1);
    const brushes = rebuild(mi, false);
    if (!brushes.length) { console.log('modèle vide', model, e.classname); continue; }
    zone(zoneOf(mid(bsp.models[mi]))).ents.push({ keys, brushes });
  } else zone(zoneOf((e.origin || '0 0 0').split(' ').map(Number))).ents.push({ keys, brushes: [] });
}
fs.mkdirSync(outDir, { recursive: true });
let total = 0;
for (const [name, z] of [...zones].sort()) {
  const order = (e) => `${e.keys.classname}`;
  z.ents.sort((a, b) => order(a).localeCompare(order(b)));
  const ents = [{ keys: { classname: 'worldspawn', mapversion: '220', message: `de_supelec: ${name}` }, brushes: z.brushes }, ...z.ents];
  const text = writeMap(ents);
  total += text.length;
  fs.writeFileSync(path.join(outDir, `${name}.map`), text);
  console.log(name.padEnd(20), z.brushes.length, 'brosses', z.ents.length, 'entités');
}
console.log('textures mélangées restantes', mixed, '-', (total / 1e6).toFixed(1), 'Mo');
