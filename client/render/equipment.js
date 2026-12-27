// Rigid equipment parts shared by the player, world and armory.
import * as THREE from '/vendor/three.module.js';
import { workshop, iron, edge, oxide, blue, bright, rubber, black } from './view-geometry.js';
const army = [0x4b5030, 0, 'polymer'],
  tape = [0x323326, 0, 'polymer'];
const reds = [0x943326, 0.11],
  yellow = [0xc4a447, 0.16],
  green = [0x537046, 0.05];
const cache = new Map();
export const props = { hegrenade: 'Grenade HE', flashbang: 'Flashbang', smokegrenade: 'Fumigène', shield: 'Bouclier tactique' };

function pack() {
  const b = workshop();
  b.box(tape, 0, 0, 0, 4.729, 2.079, 6.124, 0.239);
  for (const x of [-1.128, 1.128]) {
    b.box(army, x, 0.34, 0, 2.19, 1.943, 6.331, 0.135);
    for (const z of [-2.496, 2.51]) b.box(rubber, x, 0.189, z, 2.247, 2.361, 0.504, 0.036);
  }
  b.box(blue, 0, 1.382, -0.202, 3.456, 0.359, 4.45, 0.113);
  b.box(oxide, 0, 1.576, -1.481, 2.957, 0.117, 1.169, 0.057);
  b.box([0x26452c, 0], 0, 1.647, -1.481, 2.717, 0.046, 0.86);
  for (let i = 0; i < 4; i++) {
    const x = (i - 1.5) * 0.562 + (i > 1 ? 0.078 : -0.078);
    for (const dz of [-0.279, 0.279]) b.box([0x9ca85f, 0], x, 1.679, -1.481 + dz, 0.318, 0.019, 0.061);
    for (const dx of [-0.169, 0.169]) b.box([0x9ca85f, 0], x + dx, 1.679, -1.481, 0.051, 0.019, 0.566);
  }
  for (const dz of [-0.106, 0.106]) b.box(yellow, 0, 1.689, -1.481 + dz, 0.065, 0.02, 0.065);
  for (let i = 0; i < 12; i++) {
    const x = (i % 3) * 0.59 - 0.939,
      z = Math.floor(i / 3) * 0.558 - 0.422;
    b.box(black, x, 1.593, z, 0.534, 0.124, 0.492, 0.053);
    b.box(i === 11 ? reds : iron, x, 1.679, z, 0.439, 0.092, 0.405, 0.039);
    b.box(edge, x, 1.731, z, 0.177, 0.015, 0.059);
  }
  for (let i = 0; i < 7; i++) b.box(black, 0.99, 1.584, 0.203 + i * 0.174, 0.633, 0.063, 0.071);
  for (const x of [-1.513, 1.513])
    for (const z of [-2.24, 1.837]) b.add(iron, new THREE.CylinderGeometry(0.074, 0.091, 0.044, 8).translate(x, 1.586, z));
  b.box(reds, 0.979, 1.612, -0.301, 0.548, 0.154, 0.264, 0.057);
  return b.build();
}

function grenade(id) {
  const b = workshop(),
    he = id === 'hegrenade',
    flash = id === 'flashbang';
  const band = he ? reds : flash ? yellow : green;
  const drum = (m, y, a, d, h, n = 12) => b.add(m, new THREE.CylinderGeometry(a, d, h, n).translate(0, y, 0));
  if (he) {
    b.add(army, new THREE.SphereGeometry(1.537, 14, 9).scale(1, 1.176, 1));
    drum(tape, 0, 1.553, 1.553, 0.127, 14);
    // Match the longitudinal facets of the body so the band stays flush.
    b.add(band, new THREE.SphereGeometry(1.552, 14, 2, 0, Math.PI * 2, 0.914, 0.215).scale(1, 1.176, 1));
    drum(tape, -1.469, 1.053, 0.809, 0.269, 14);
  } else {
    drum(flash ? blue : army, -0.05, 1.158, 1.158, 3.61);
    for (const y of [-1.833, -1.66, 1.577, 1.763]) drum(oxide, y, 1.238, 1.238, 0.107);
    drum(band, 1.269, 1.181, 1.181, 0.269);
    drum(band, -1.287, 1.181, 1.181, 0.167);
    if (flash)
      for (let i = 0; i < 12; i++) {
        const a = (i * Math.PI) / 6;
        for (let j = 0; j < 4; j++)
          b.add(
            black,
            new THREE.CylinderGeometry(0.16, 0.16, 0.08, 8)
              .rotateX(Math.PI / 2)
              .translate(0, -0.781 + j * 0.524, 1.118)
              .rotateY(a + Math.PI / 12),
          );
      }
    else for (const y of [-0.961, -0.814, 0.798, 0.941]) drum(tape, y, 1.173, 1.173, 0.059);
  }
  const top = he ? 1.505 : 1.877;
  drum(oxide, top, 0.672, 0.928, 0.368);
  b.box(iron, 0, top + 0.388, 0, 0.902, 0.564, 0.874, 0.109);
  b.box(edge, 0, top + 0.699, 0.379, 0.74, 0.179, 1.879, 0.062, -0.141);
  b.box(blue, 0, top - 0.706, 1.491, 0.647, 0.182, 2.602, 0.055, 1.393);
  b.wheel(oxide, 0, top + 0.423, 0.091, 0.129, 1.358);
  const model = b.build();
  const pin = workshop();
  pin.add(iron, new THREE.TorusGeometry(0.622, 0.058, 6, 20).rotateY(1.29));
  const ring = pin.build();
  ring.name = 'ring';
  ring.position.set(-0.818, top - 0.093, 0.208);
  model.add(ring);
  return model;
}
function shield() {
  const b = workshop();
  b.box(blue, 0, -1.913, 0, 9.712, 11.38, 0.568, 0.367);
  b.box(blue, 0, 6.511, 0, 9.641, 2.268, 0.573, 0.257);

  for (const s of [-1, 1]) {
    b.box(blue, s * 4.116, 4.592, 0, 1.537, 2.11, 0.569, 0.181);
    b.box(oxide, s * 4.823, 0, 0.063, 0.365, 14.806, 0.743, 0.114);
    b.box(iron, s * 3.47, 4.553, 0, 0.326, 1.947, 0.829, 0.097);
    b.box(iron, 0, 4.572 + s * 0.908, 0, 7.199, 0.33, 0.879, 0.061);
    for (let i = 0; i < 9; i++) b.barrel(edge, -6.61 + i * 1.632, 0.341, 0.094, 0.113, s * 4.359);
    b.box(oxide, s * 1.684, -0.881, 0.892, 0.446, 3.642, 0.479, 0.112);
    for (const t of [-1, 1]) b.box(iron, s * 1.684, -0.881 + t * 1.621, 0.581, 0.896, 0.602, 0.871, 0.1);
  }
  b.box(oxide, 0, -5.921, 0.331, 7.676, 0.471, 0.096, 0.067);
  for (const x of [-3.88, 3.88]) {
    for (const y of [3.62, 5.51]) b.barrel(edge, y, 0.301, 0.094, 0.123, x);
    for (let i = 0; i < 6; i++) b.box(oxide, x, 0.42 - i * 0.39, 0.277, 0.768, 0.061, 0.045);
  }
  const model = b.build();
  const glass = new THREE.Mesh(
    new THREE.BoxGeometry(6.782, 1.714, 0.148),
    new THREE.MeshStandardMaterial({
      color: 0x688894,
      roughness: 0.23,
      metalness: 0.42,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
    }),
  );
  glass.position.y = 4.594;
  glass.name = 'visor';
  model.add(glass);
  return model;
}
export function equipment(id) {
  if (id !== 'c4' && !Object.hasOwn(props, id)) return null;
  if (!cache.has(id)) cache.set(id, id === 'c4' ? pack() : id === 'shield' ? shield() : grenade(id));
  return cache.get(id).clone();
}
