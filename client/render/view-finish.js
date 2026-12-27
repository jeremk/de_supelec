// Close-up finishes for the player's own weapons. The GLBs and materials on
// other players and on the ground stay shared and untouched.
import * as THREE from '/vendor/three.module.js';
import { mergeGeometries } from '/vendor/jsm/utils/BufferGeometryUtils.js';

const surfaces = new Map();

// A continuous grain along the weapon, small scuffs across it. Seed the
// noise so switching weapons never moves a scratch or a wood fibre.
function surface(kind) {
  if (surfaces.has(kind)) return surfaces.get(kind);
  const n = kind === 'wood' ? 512 : 256,
    data = new Uint8ClampedArray(n * n * 4);
  const waves = (x) => Math.sin(2 * Math.PI * x);
  let seed = 193;
  const rand = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  for (let j = 0; j < n; j++) {
    const streak = rand() - 0.5;
    for (let i = 0; i < n; i++) {
      const u = i / n,
        v = j / n,
        grit = rand() + rand() - 1;
      const k = 4 * (j * n + i);
      let value;
      if (kind === 'wood') {
        const t = v + 0.031 * waves(u + v) + 0.009 * waves(3 * u - 2 * v) + 0.003 * waves(6 * u + 3 * v);
        const bands = waves(12 * t + 0.22 * waves(4 * t - u));
        const pores = waves(78 * t + 0.28 * waves(19 * t + u));
        value = 172 + 23 * waves(5 * t) + 33 * bands - 28 * bands ** 4 + 17 * pores + 24 * grit + 9 * streak;
        data[k] = value + 13;
        data[k + 1] = value * 1.37 - 66;
        data[k + 2] = value * 1.57 - 81;
        data[k + 3] = 255;
        continue;
      } else if (kind === 'cloth') {
        value = 207 + 25 * waves((i + j) / 4) + 12 * waves((i - j) / 8) + 29 * grit;
      } else if (kind === 'polymer') {
        value = 185 + 41 * grit + 9 * waves(2 * v + waves(u));
      } else if (kind === 'leather') {
        const fold = waves(6 * v + 0.68 * waves(u * 3 + v));
        value = 161 + 85 * grit + 42 * fold + 27 * waves(8 * u + 2 * v) - 76 * Math.pow(fold, 12);
      } else if (kind === 'skin') {
        value = 207 + 17 * grit + 28 * waves(5 * u + 0.12 * waves(v)) + 12 * waves(11 * u + 0.09 * waves(v * 2));
      } else {
        value = 211 + 26 * grit + 21 * streak + 6 * waves(u + 3 * v) + 4 * waves(5 * u - v);
      }
      data[k] = data[k + 1] = data[k + 2] = value;
      data[k + 3] = 255;
    }
  }
  if (kind === 'skin') {
    // Short, fine hairs along the forearm.
    for (let i = 0; i < 160; i++) {
      const x = rand() * n,
        y = rand() * n,
        len = 2 + rand() * 6;
      for (let j = 0; j < len; j++) {
        const k = 4 * ((Math.floor(y + j) % n) * n + (Math.floor(x + j * 0.36) % n));
        data.fill(data[k] * (0.61 + (j / len) * 0.39), k, k + 3);
      }
    }
  }
  if (kind === 'steel') {
    for (let i = 0; i < 185; i++) {
      const x = rand() * n,
        y = rand() * n,
        slope = (rand() - 0.5) * 0.55;
      const len = 2 + rand() ** 3 * 45;
      for (let j = 0; j < len; j++) {
        const k = 4 * (((Math.floor(y + j * slope) + n) % n) * n + (Math.floor(x + j) % n));
        data.fill(i % 4 ? 252 : 149, k, k + 3);
      }
    }
  }
  // Linear greyscale doubles as height. Mipmaps keep the weave quiet in motion.
  const tex = new THREE.DataTexture(new Uint8Array(data.buffer), n, n);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.generateMipmaps = true;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  surfaces.set(kind, tex);
  return tex;
}

export function finish(kind, color, roughness, metalness = 0) {
  const map = surface(kind);
  const bumpScale = { steel: 0.011, wood: 0.015, polymer: 0.01, leather: 0.031, cloth: 0.013, skin: 0.005 }[kind];
  return new THREE.MeshStandardMaterial({ color, map, bumpMap: map, bumpScale, roughness, metalness });
}

// Batch the small parts (including glove seams and pads) by material.
export function parts() {
  const byMaterial = new Map();
  return {
    add(material, geometry) {
      if (!byMaterial.has(material)) byMaterial.set(material, []);
      byMaterial.get(material).push(geometry);
    },
    build() {
      const group = new THREE.Group();
      for (const [material, list] of byMaterial) {
        group.add(new THREE.Mesh(mergeGeometries(list), material));
      }
      return group;
    },
  };
}
