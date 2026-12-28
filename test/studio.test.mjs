// A synthetic three-vertex model exercises import and runtime without any game assets.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { Vector3 } from 'three';
import { buildPack } from '../tools/import-models.mjs';

const hooks = registerHooks({
  resolve(url, context, next) {
    if (url === '/vendor/three.module.js') return next('three', context);
    if (url.startsWith('/shared/')) return next(new URL('..' + url, import.meta.url).href, context);
    return next(url, context);
  },
});
const { loadStudio, studioView, studioDropped, studioHeld, hasStudio } = await import('../client/render/studio.js');
const publicStudio = await import('../client/render/studio.js?public');
hooks.deregister();

function fixture() {
  const b = Buffer.alloc(2600);
  const i = (p, n) => b.writeInt32LE(n, p),
    s = (p, n) => b.writeInt16LE(n, p),
    f = (p, n) => b.writeFloatLE(n, p);
  const table = (at, offset) => {
    i(at, 1);
    i(at + 4, offset);
  };
  b.write('IDST');
  i(4, 10);
  i(72, b.length);
  table(140, 244);
  i(244 + 32, -1);
  f(244 + 88, 0.5);
  table(164, 356);
  i(172, 1);
  b.write('idle', 356);
  f(356 + 32, 30);
  i(356 + 56, 3);
  i(356 + 120, 1);
  i(356 + 124, 532);
  // Two explicit samples followed by one repetition.
  s(532, 12);
  b[544] = 2;
  b[545] = 3;
  s(546, 4);
  s(548, 8);
  table(180, 550);
  b.write('sample.bmp', 550);
  i(550 + 68, 1);
  i(550 + 72, 1);
  i(550 + 76, 630);
  b[631] = 200;
  i(200, 1400);
  table(204, 1404);
  i(1404 + 64, 1);
  i(1404 + 72, 1480);
  i(1480 + 72, 1);
  i(1480 + 76, 1592);
  i(1480 + 80, 3);
  i(1480 + 84, 1612);
  i(1480 + 88, 1616);
  f(1628, 1);
  f(1644, 1);
  i(1480 + 92, 1);
  i(1480 + 96, 1652);
  i(1480 + 100, 1656);
  f(1664, 1);
  i(1592, 1);
  i(1596, 1668);
  s(1668, 3);
  s(1678, 1);
  s(1686, 2);
  table(212, 1700);
  f(1740, 1);
  return b;
}

test('Studio import validates data, shares palettes and interpolates a mirrored weapon and its muzzle', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'studio-test-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  fs.mkdirSync(path.join(dir, 'ak47'));
  const save = (type, b) => fs.writeFileSync(path.join(dir, 'ak47', type + '_ak47.mdl'), b);
  const data = fixture();
  data[545] = 0;
  save('v', data);
  assert.throws(() => buildPack(dir), /animation run/);
  data[545] = 3;
  for (const kind of ['v', 'p', 'w']) save(kind, data);
  const pack = buildPack(dir);
  assert.equal(pack.models, 1);
  assert.equal(pack.textures, 1);
  globalThis.location = new URL('http://localhost:3000/');
  t.after(() => {
    delete globalThis.location;
  });
  t.mock.method(globalThis, 'fetch', async () => new Response(pack.buffer));
  await loadStudio();
  assert.ok(hasStudio('ak47'));
  assert.equal(studioView('usp'), null);
  const rig = studioView('ak47');
  rig.start(false);
  const geometry = rig.mesh.geometry;
  assert.deepEqual([...geometry.index.array], [0, 1, 2]);
  assert.equal(geometry.attributes.position.getZ(0), -2);
  rig.sample(rig.data.clips[0], 0.25);
  assert.equal(geometry.attributes.position.getZ(0), -3);
  assert.equal(rig.muzzle(new Vector3()).z, -4);
  rig.sample(rig.data.clips[0], 1);
  assert.equal(geometry.attributes.position.getZ(0), -4);
  const one = studioDropped('ak47'),
    two = studioDropped('ak47');
  assert.notEqual(one, two);
  assert.equal(one.geometry, two.geometry);
  assert.equal(one.geometry.boundingBox.min.y, 0);
  assert.equal(studioHeld('ak47').name, 'p_ak47');
});

test('a remote client loads the shared pack without probing localhost or personal files', async (t) => {
  globalThis.location = new URL('https://game.example/');
  t.after(() => { delete globalThis.location; });
  const calls = [];
  t.mock.method(globalThis, 'fetch', async (url) => {
    calls.push(url);
    const { gunzipSync } = await import('node:zlib');
    return new Response(gunzipSync(fs.readFileSync(new URL('../models/weapons.bin.gz', import.meta.url))));
  });
  await publicStudio.loadStudio();
  await publicStudio.loadStudio();
  assert.deepEqual(calls, ['/weapons.bin']);
  const rig = publicStudio.studioView('ak47');
  rig.start(false);
  rig.update(0.1, { reloading: true, progress: 0.4 });
  assert.equal(rig.last.name, 'reload');
  assert.ok(rig.mesh.geometry.attributes.position.array.every(Number.isFinite));
  assert.equal(publicStudio.studioHeld('ak47').name, 'p_ak47');
  assert.equal(publicStudio.studioDropped('ak47').name, 'w_ak47');
});
