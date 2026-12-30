// What the browser needs to draw the people of the campus. What they do is up to the server: crates/server/tests/campus.rs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerHooks } from 'node:module';
import { ACTS, LOOKS } from '../shared/campus.js';

const assets = new URL('../client/assets/', import.meta.url);

test('each act has its clip', () => {
  const clips = new Set(['moves.glb', 'gestures.glb'].flatMap((f) => { const b = fs.readFileSync(new URL('models/players/' + f, assets)); return JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12))).animations.map((a) => a.name); }));
  for (const a of ACTS) assert.ok(clips.has(a), a);
});

test('every character one can choose has its files', () => {
  for (const [name] of LOOKS) for (const file of [`models/players/${name}.glb`, `models/players/${name}.webp`, `models/players/${name}_n.webp`, `looks/${name}.webp`]) assert.ok(fs.existsSync(new URL(file, assets)), file);
});

test('costumes fit the bones of their wearer and leave the other students intact', async () => {
  registerHooks({ resolve: (name, context, next) => next(name.startsWith('/vendor/') ? new URL('..' + name, import.meta.url).href : name, context) });
  const { GLTFLoader } = await import('../vendor/jsm/loaders/GLTFLoader.js');
  const { costume } = await import('../client/objects/accessories.js');
  const cast = JSON.parse(fs.readFileSync(new URL('../crates/server/data/characters.json', import.meta.url)));
  for (const { model, costume: suit } of cast.filter((p) => p.costume)) {
    const data = fs.readFileSync(new URL('models/players/' + model + '.glb', assets));
    const { scene } = await new GLTFLoader().parseAsync(data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength), '');
    const inner = scene.clone(), original = scene.getObjectByProperty('isSkinnedMesh', true).geometry;
    const count = original.index.count, pieces = [];
    costume({ wears: model, inner, attach(bone, piece) {
      assert.ok(inner.getObjectByName('Bip01_' + bone)?.isBone, bone);
      assert.ok(piece.geometry.attributes.position.array.every(Number.isFinite));
      pieces.push(piece);
    } }, suit);
    assert.ok(pieces.length > 0);
    assert.equal(original.index.count, count);
    const worn = inner.getObjectByProperty('isSkinnedMesh', true).geometry;
    if (suit === 'gown') assert.ok(worn.index.count > 0 && worn.index.count < count);
  }
});
