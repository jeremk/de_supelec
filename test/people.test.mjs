// What the browser needs to draw the people of the campus. What they do is up to the server: crates/server/tests/campus.rs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerHooks } from 'node:module';
import { ACTS, LOOKS } from '../shared/campus.js';
import { read, readClips } from '../tools/characters/fold.mjs';

const assets = new URL('../client/assets/', import.meta.url);

test('each act has its clip', () => {
  const clips = new Set(['moves.glb', 'gestures.glb'].flatMap((f) => readClips(new URL('models/players/' + f, assets)).map((c) => c.name)));
  for (const a of ACTS) assert.ok(clips.has(a), a);
});

test('every character one can choose has its files', () => {
  for (const [name] of LOOKS) for (const file of [`models/players/${name}.glb`, `models/players/${name}.webp`, `models/players/${name}_n.webp`, 'looks.webp']) assert.ok(fs.existsSync(new URL(file, assets)), file);
});

test('costumes fit the bones of their wearer and leave the other students intact', async () => {
  registerHooks({ resolve: (name, context, next) => next(/^\/(shared|vendor)\//.test(name) ? new URL('..' + name, import.meta.url).href : name, context) });
  globalThis.Path2D ??= class {};
  const { GLTFLoader } = await import('../vendor/jsm/loaders/GLTFLoader.js');
  const { levelsOf, Person } = await import('../client/render/players.js');
  const { costume } = await import('../client/objects/accessories.js');
  const cast = JSON.parse(fs.readFileSync(new URL('../crates/server/data/characters.json', import.meta.url)));
  for (const { model, costume: suit } of cast.filter((p) => p.costume)) {
    const data = read(new URL('models/players/' + model + '.glb', assets));
    const gltf = await new GLTFLoader().parseAsync(data, '');
    const inner = gltf.scene.clone(), mesh = inner.getObjectByProperty('isSkinnedMesh', true);
    const levels = await levelsOf(gltf, mesh.geometry), counts = levels.map((g) => g.index.count), pieces = [];
    const wearer = { wears: model, inner, mesh, levels, attach(bone, piece) {
      assert.ok(inner.getObjectByName('Bip01_' + bone)?.isBone, bone);
      assert.ok(piece.geometry.attributes.position.array.every(Number.isFinite));
      pieces.push(piece);
    } };
    costume(wearer, suit);
    assert.ok(pieces.length > 0);
    assert.equal(levels.length, 4);
    for (const i of [0, 1, 2, 3, 0]) {
      Person.prototype.detail.call(wearer, i);
      assert.equal(levels[i].index.count, counts[i], 'other students keep their clothes');
      assert.equal(mesh.geometry.attributes.position, levels[i].attributes.position);
      const count = mesh.geometry.index.count;
      if (suit === 'gown') assert.ok(count > 0 && count < counts[i], 'no hoodie through the gown at level ' + i);
      else assert.equal(count, counts[i]);
    }
  }
});
