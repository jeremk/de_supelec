// Checks on the compiled map: it matches its sources, has no hole, and every part of it can be reached.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { parseMap, FACE_INTS, FACE_FLOATS } from '../shared/mapdata.js';
import { World } from '../shared/collision.js';
import { BTN } from '../shared/constants.js';
import { newPlayerState, playerMove, moveFromButtons } from '../shared/pmove.js';
import { build, readSources } from '../tools/map/compile.mjs';

const map = parseMap(fs.readFileSync(new URL('../maps/de_supelec.dsm', import.meta.url)));
const world = new World(map);

let seed = 7;
const rnd = (a, b) => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return a + (((t ^ (t >>> 14)) >>> 0) / 4294967296) * (b - a); };

// Everywhere a player can walk, climb or drop to from the spawns, on a coarse grid of standing positions.
function reachable() {
  const G = 16, key = (x, y, z) => `${x},${y},${Math.round(z / 8)}`;
  const seen = new Map(), queue = [];
  const drop = (x, y, z) => { const t = world.playerTrace([x, y, z], [x, y, z - 400], 0); return t.startsolid || t.fraction === 1 ? null : t.endpos[2]; };
  const push = (x, y, z) => { const g = drop(x, y, z); if (g === null) return; const k = key(x, y, g); if (!seen.has(k)) { seen.set(k, [x, y, g]); queue.push([x, y, g]); } };
  for (const s of [...world.spawns[1], ...world.spawns[2]]) push(Math.round(s.origin[0] / G) * G, Math.round(s.origin[1] / G) * G, s.origin[2] + 1);
  while (queue.length) {
    const [x, y, z] = queue.pop();
    for (const [dx, dy] of [[G, 0], [-G, 0], [0, G], [0, -G]]) for (const up of [0.1, 18, 44]) {
      const a = [x, y, z + up];
      if (world.playerTrace([x, y, z], a, 0).fraction < 1) break;
      if (world.playerTrace(a, [x + dx, y + dy, a[2]], 0).fraction === 1) { push(x + dx, y + dy, a[2]); break; }
    }
  }
  return [...seen.values()];
}
const walk = reachable();

test('the compiled map is up to date with maps/src', () => {
  const textures = JSON.parse(fs.readFileSync(new URL('../maps/textures.json', import.meta.url), 'utf8'));
  const fresh = build(readSources(), textures);
  for (const k of ['planes', 'brushes', 'verts', 'faceInts', 'faceFloats']) assert.deepEqual(Buffer.from(map[k].buffer), Buffer.from(fresh[k].buffer), `${k}: run npm run map`);
  assert.deepEqual(map.entities, fresh.entities);
});

// Walks a player through way points with the game's own movement code.
function stroll(...points) {
  const ps = newPlayerState();
  ps.origin = [...points[0]];
  for (const p of points.slice(1)) {
    let n = 0;
    while (Math.hypot(p[0] - ps.origin[0], p[1] - ps.origin[1]) > 12 && n++ < 1500) {
      const yaw = (Math.atan2(p[1] - ps.origin[1], p[0] - ps.origin[0]) * 180) / Math.PI;
      playerMove(ps, { buttons: BTN.FORWARD, ...moveFromButtons(BTN.FORWARD, 250), pitch: 0, yaw }, world, { maxspeed: 250 });
    }
    assert.ok(n < 1500, `stuck at ${ps.origin.map(Math.round)} on the way to ${p}`);
  }
  return ps.origin[2] - 36;
}
const near = (a, b) => assert.ok(Math.abs(a - b) < 4, `height ${a}, expected ${b}`);

test('the stairs are walked up and down', () => {
  const ways = {
    'RU east': [[610, -620, 54], [610, -1130, 274]],
    'RU west': [[-600, -620, 54], [-600, -1130, 274]],
    'gym south, west flight': [[50, 860, 54], [50, 1095, 157], [-90, 1095, 157], [-90, 840, 274]],
    'gym south, east flight': [[50, 860, 54], [50, 1095, 157], [190, 1095, 157], [190, 840, 274]],
    'gym north': [[-60, 3365, 54], [175, 3365, 166], [175, 3260, 166], [-50, 3260, 275]],
  };
  for (const w of Object.values(ways)) {
    near(stroll(...w), w[w.length - 1][2] - 37);
    near(stroll(...w.toReversed()), 17);
  }
});

test('the library and the Janet theatre are open, from the blue hall and from the gym gallery', () => {
  const stage = [[-1120, 3150, 274], [-1120, 3300, 274], [-1360, 3900, 274], [-1360, 4150, 274], [-1360, 4990, 113], [-1330, 5040, 113], [-1123, 5090, 129]];
  const fromHall = [[-940, 1150, 274], [-940, 1340, 274], [-1070, 1340, 274], [-1070, 3140, 274], ...stage];
  near(stroll(...fromHall), 93);
  near(stroll(...fromHall.toReversed()), 237);
  const fromGallery = [[-660, 3440, 274], [-1000, 3440, 274], [-886, 3900, 274], [-886, 4150, 274], [-886, 5040, 113]];
  near(stroll(...fromGallery), 77);
  near(stroll(...fromGallery.toReversed()), 237);
});

test('behind the counter of the pizza stand, through the gap on its right', () => {
  const way = [[49, -1300, 274], [17, -1150, 274], [17, -1040, 274], [-60, -920, 274], [-250, -920, 274]];
  near(stroll(...way), 237);
  near(stroll(...way.toReversed()), 237);
});

test('the four lecture theatres by the south entrance: in from the hall, down the aisle to the last row, on to the next one', () => {
  const ways = {
    'Ferrie': [[-463, -1300, 274], [-463, -1500, 274], [-505, -1540, 274], [-505, -2080, 274]],
    'its twin': [[561, -1300, 274], [561, -1500, 274], [603, -1540, 274], [603, -2080, 274]],
    'Mesny': [[-1010, -1175, 274], [-1060, -1152, 274], [-1100, -1138, 274], [-1220, -1130, 274], [-1225, -1227, 274], [-1300, -1227, 274], [-1810, -1227, 274]],
    'Boucherot': [[1160, -1174, 274], [1350, -1174, 274], [1360, -1258, 274], [1435, -1258, 274], [1950, -1258, 274]],
  };
  for (const w of Object.values(ways)) {
    near(stroll(...w), 237);
    near(stroll(...w.toReversed()), 237);
  }
  near(stroll([-1040, -1500, 274], [-1040, -1710, 274], [-1200, -1710, 274]), 237);
  near(stroll([1138, -1500, 274], [1138, -1710, 274], [1340, -1710, 274]), 237);
});

test('sliding along a wall never catches on the joint between two brushes', () => {
  const box = (x0, x1) => [1, 0, 0, x1, -1, 0, 0, -x0, 0, 1, 0, 0, 0, -1, 0, 32, 0, 0, 1, 100, 0, 0, -1, 0]; // wall behind y = 0
  const wall = new World({
    entities: [], models: [{ mins: [0, -32, 0], maxs: [200, 0, 100], firstbrush: 0, numbrushes: 2 }],
    planes: Float32Array.from([...box(0, 100), ...box(100, 200)]), brushes: Int32Array.from([0, 6, 6, -2, 6, 6, 6, -2]),
    brushBounds: Float32Array.from([0, -32, 0, 100, 0, 100, 100, -32, 0, 200, 0, 100]),
  });
  // resting against the wall, drifting towards it by a hair while moving past the joint at x = 100
  assert.equal(wall.playerTrace([50, 16.031, 50], [60, 16.0305, 50], 0).fraction, 1);
  assert.equal(wall.playerTrace([80, 16.031, 50], [90, 16.0305, 50], 0).fraction, 1);
  assert.ok(wall.playerTrace([50, 20, 50], [50, 10, 50], 0).fraction < 0.5);
});

test('no hole: whatever a player looks at is drawn', () => {
  const byPlane = new Map(), m = map.models[0];
  for (let f = m.firstface; f < m.firstface + m.numfaces; f++) {
    const o = f * FACE_FLOATS, n = [...map.faceFloats.subarray(o, o + 3)], v = map.faceInts[f * FACE_INTS];
    const w = Array.from({ length: map.faceInts[f * FACE_INTS + 1] }, (_, i) => [...map.verts.subarray((v + i) * 3, (v + i) * 3 + 3)]);
    const k = Math.round(n[0] * w[0][0] + n[1] * w[0][1] + n[2] * w[0][2]);
    for (const q of [k - 1, k, k + 1]) { if (!byPlane.has(q)) byPlane.set(q, []); byPlane.get(q).push({ n, w }); }
  }
  const drawn = (p, n) => (byPlane.get(Math.round(p[0] * n[0] + p[1] * n[1] + p[2] * n[2])) || []).some((f) => {
    if (f.n[0] * n[0] + f.n[1] * n[1] + f.n[2] * n[2] < 0.999) return false;
    return f.w.every((a, i) => {
      const b = f.w[(i + 1) % f.w.length], e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], r = [p[0] - a[0], p[1] - a[1], p[2] - a[2]], l = Math.hypot(...e);
      return l < 3 || ((e[1] * r[2] - e[2] * r[1]) * n[0] + (e[2] * r[0] - e[0] * r[2]) * n[1] + (e[0] * r[1] - e[1] * r[0]) * n[2]) / l > -0.3;
    });
  });
  const holes = [];
  for (let i = 0; i < 60000; i++) {
    const p = walk[Math.floor(rnd(0, walk.length))], eye = [p[0], p[1], p[2] + 28];
    const a = rnd(0, Math.PI * 2), z = rnd(-1, 1), c = Math.sqrt(1 - z * z);
    const t = world.sets[0].trace(eye, [eye[0] + Math.cos(a) * c * 9000, eye[1] + Math.sin(a) * c * 9000, eye[2] + z * 9000], null);
    if (t.fraction === 1 || !drawn(t.endpos, t.normal)) holes.push(`${eye.map(Math.round)} -> ${t.fraction === 1 ? 'outside' : t.endpos.map(Math.round)}`);
  }
  assert.deepEqual(holes.slice(0, 20), [], `${holes.length} rays see through`);
});
