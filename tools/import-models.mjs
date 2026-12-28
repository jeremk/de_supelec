// Convert a local GoldSrc Studio v10 library. Read geometry and animation data
// only. Model events, sounds and embedded paths are never used by the game.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { Euler, Quaternion } from 'three';
import { WEAPON_IDS } from '../shared/constants.js';

export function buildPack(directory) {
  const chunks = [];
  let length = 0;
  function store(view) {
    const offset = length;
    const bytes = Buffer.from(view.buffer, view.byteOffset, view.byteLength);
    const pad = (4 - (bytes.length % 4)) % 4;
    chunks.push(bytes, Buffer.alloc(pad));
    length += bytes.length + pad;
    if (length > 160 * 1024 * 1024) throw Error('Oversized pack');
    return [offset, view.length];
  }

  function check(ok, field) {
    if (!ok) throw Error('Invalid or unsupported Studio model: ' + field);
  }

  const textures = [];
  function convert(file) {
    const data = fs.readFileSync(file);
    const int = (p) => data.readInt32LE(p);
    const short = (p) => data.readInt16LE(p);
    const byte = (p) => data.readUInt8(p);
    const float = (p) => {
      const n = data.readFloatLE(p);
      check(Number.isFinite(n), 'coordinate');
      return n;
    };
    const name = (p, n = 32) =>
      data
        .toString('latin1', p, p + n)
        .split('\0')[0]
        .toLowerCase();
    const vector = (p) => [float(p), float(p + 4), float(p + 8)];
    const table = (at, stride, read) => {
      const count = int(at),
        base = int(at + 4);
      check(count >= 0 && count <= 256 && base >= 0 && base + stride * count <= data.length, 'table at ' + at);
      return Array.from({ length: count }, (_, i) => read(base + stride * i, i));
    };
    check(name(0, 4) === 'idst' && int(4) === 10 && int(172) === 1 && int(140) > 0, 'header');
    const bones = table(140, 112, (p, i) => {
      const parent = int(p + 32);
      check(parent >= -1 && parent < i, 'bone parent');
      return { parent, value: [...vector(p + 64), ...vector(p + 76)], scale: [...vector(p + 88), ...vector(p + 100)] };
    });
    const attachments = table(212, 88, (p) => {
      const joint = int(p + 36);
      check(joint >= 0 && joint < bones.length, 'attachment');
      return [joint, ...vector(p + 40)];
    });
    // One run contains a literal prefix followed by repeats of its last value.
    const euler = new Euler(0, 0, 0, 'ZYX'),
      q = new Quaternion();
    const clips = table(164, 176, (p) => {
      const frames = int(p + 56),
        fps = float(p + 32);
      check(frames > 0 && frames <= 1024 && fps > 0 && int(p + 120) === 1 && int(p + 156) === 0, 'sequence');
      const track = new Float32Array(frames * bones.length * 7);
      for (const [j, bone] of bones.entries()) {
        const a = int(p + 124) + j * 12;
        const channels = bone.value.map((base, c) => {
          const offset = data.readUInt16LE(a + c * 2);
          const channel = new Float32Array(frames).fill(base);
          if (!offset) return channel;
          let cursor = a + offset;
          for (let k = 0; k < frames;) {
            const valid = byte(cursor),
              total = byte(cursor + 1);
            check(valid > 0 && valid <= total, 'animation run');
            for (let t = 0; t < total && k < frames; t++, k++)
              channel[k] = base + bone.scale[c] * short(cursor + 2 * Math.min(valid, t + 1));
            cursor += 2 + valid * 2;
          }
          return channel;
        });
        const [x, y, z, rx, ry, rz] = channels;
        for (let f = 0; f < frames; f++) {
          const at = (f * bones.length + j) * 7;
          track[at] = x[f];
          track[at + 1] = y[f];
          track[at + 2] = z[f];
          q.setFromEuler(euler.set(rx[f], ry[f], rz[f], 'ZYX')).toArray(track, at + 3);
        }
      }
      // Constant poses need neither repeated samples in the file nor
      // vertex-buffer uploads on every idle frame.
      const stride = bones.length * 7;
      const fixed = track.every((v, i) => v === track[i % stride]);
      return { name: name(p), frames, fps, fixed, track: store(fixed ? track.subarray(0, stride) : track) };
    });
    const skins = table(180, 80, (p) => {
      const w = int(p + 68),
        h = int(p + 72),
        start = int(p + 76),
        size = w * h + 768;
      check(w > 0 && h > 0 && w <= 2048 && h <= 2048 && start >= 0 && start + size <= data.length, 'palette');
      const pixels = data.subarray(start, start + size);
      let id = textures.findIndex((t) => t.w === w && t.h === h && t.pixels.equals(pixels));
      if (id === -1) id = textures.push({ w, h, pixels }) - 1;
      return { id, name: name(p, 64), masked: !!(int(p + 64) & 64), w, h };
    });
    const pos = [],
      norm = [],
      uv = [],
      joints = [],
      indices = [],
      groups = [];
    table(204, 76, (p) => {
      const base = int(p + 72);
      check(int(p + 64) === 1 && int(base + 72) <= 256, 'body group');
      for (let j = 0; j < int(base + 72); j++) {
        const m = int(base + 76) + 20 * j;
        const skin = skins[short(int(200) + 2 * int(m + 8))];
        check(skin, 'skin');
        const start = indices.length;
        let cursor = int(m + 4);
        const vertices = new Map();
        for (let count = short(cursor); count; count = short(cursor)) {
          cursor += 2;
          const strip = [];
          for (let k = 0; k < Math.abs(count); k++, cursor += 8) {
            const vi = short(cursor),
              ni = short(cursor + 2),
              u = short(cursor + 4),
              v = short(cursor + 6);
            const key = [vi, ni, u, v].join(',');
            if (!vertices.has(key)) {
              const a = byte(int(base + 84) + vi),
                b = byte(int(base + 96) + ni);
              check(
                vi >= 0 &&
                  vi < int(base + 80) &&
                  ni >= 0 &&
                  ni < int(base + 92) &&
                  a < bones.length &&
                  b < bones.length &&
                  pos.length < 65535 * 3,
                'vertex',
              );
              vertices.set(key, pos.length / 3);
              pos.push(...vector(int(base + 88) + vi * 12));
              norm.push(...vector(int(base + 100) + ni * 12));
              joints.push(a, b);
              uv.push(u / skin.w, v / skin.h);
            }
            strip.push(vertices.get(key));
            // Reverse the clockwise Studio winding for WebGL.
            if (k < 2) continue;
            if (count < 0) indices.push(strip[k - 1], strip[0], strip[k]);
            else if (k % 2) indices.push(strip[k - 2], strip[k - 1], strip[k]);
            else indices.push(strip[k - 1], strip[k - 2], strip[k]);
          }
        }
        groups.push({
          start,
          count: indices.length - start,
          texture: skin.id,
          name: skin.name,
          masked: skin.masked,
          part: name(p, 64),
        });
      }
    });
    check(pos.length && clips.length, 'mesh');
    return {
      parents: bones.map((b) => b.parent),
      attachments,
      clips,
      groups,
      positions: store(Float32Array.from(pos)),
      normals: store(Float32Array.from(norm)),
      uv: store(Float32Array.from(uv)),
      joints: store(Uint8Array.from(joints)),
      indices: store(Uint16Array.from(indices)),
    };
  }

  const models = {};
  for (const id of WEAPON_IDS) {
    const key = id === 'glock' ? 'glock18' : id;
    if (id === 'shield') continue;
    const sources = {};
    for (const kind of ['v', 'p', 'w']) {
      const file = path.join(directory, key, kind + '_' + key + '.mdl');
      if (!fs.existsSync(file)) continue;
      try {
        sources[kind] = convert(file);
      } catch (err) {
        throw Error(file + ': ' + err.message);
      }
    }
    if (sources.v) models[id] = sources;
  }
  check(Object.keys(models).length, 'no first-person models found');
  const index = Buffer.from(
    JSON.stringify({ version: 1, models, textures: textures.map(({ w, h, pixels }) => ({ w, h, pixels: store(pixels) })) }),
  );
  const header = Buffer.alloc(4 + Math.ceil(index.length / 4) * 4, 32);
  header.writeUInt32LE(header.length);
  index.copy(header, 4);
  return { buffer: Buffer.concat([header, ...chunks]), models: Object.keys(models).length, textures: textures.length };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const publish = process.argv[3] === '--public';
  if (!process.argv[2] || process.argv.length !== (publish ? 4 : 3)) {
    throw Error('Usage: node tools/import-models.mjs <directory> [--public]');
  }
  const pack = buildPack(process.argv[2]);
  const root = fileURLToPath(new URL(publish ? '../models/' : '../.local/', import.meta.url));
  fs.mkdirSync(root, { recursive: true });
  const dest = path.join(root, publish ? 'weapons.bin.gz' : 'models.bin');
  const output = publish ? gzipSync(pack.buffer, { level: 9 }) : pack.buffer;
  fs.writeFileSync(dest + '.tmp', output);
  fs.renameSync(dest + '.tmp', dest);
  console.log(pack.models, 'models,', pack.textures, 'textures,', output.length, 'bytes in', dest);
}
