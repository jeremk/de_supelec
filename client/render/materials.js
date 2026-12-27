// Materials for the map's surfaces: redrawn campus materials (campus.js) and photo-scanned CC0 ones
// (ambientCG.com and polyhaven.com, CC0 1.0), mapped onto the map's original texture names.
// tint multiplies the albedo; size is the real-world size (game units, ~1 inch) covered by one repeat of the photo,
// so tiling is right whatever the original texture's declared size and aspect.

import * as THREE from '/vendor/three.module.js';
import { isCampus, campusMaterial } from './campus.js';

const PLINTH = { band: [-2, 4], bandColor: [0.2, 0.19, 0.17] }; // grey skirting board of the panelled walls

export const PHOTO = {
  fifties_wall03: { id: 'PaintedPlaster017', size: 128, tint: [0.98, 0.92, 0.82], normal: 0.2, spec: 0.1 },
  generic99: { id: 'PaintedPlaster017', size: 128, tint: [0.95, 0.93, 0.88], normal: 0.2, spec: 0.1 },
  murblanc: { id: 'PaintedPlaster017', size: 128, tint: [1, 0.97, 0.9], normal: 0.2, spec: 0.1 },
  murrouge: { id: 'redPanel', size: 96, tint: [1, 1, 1], normal: 1, spec: 0.5, ...PLINTH },
  murorange: { id: 'ochrePanel', size: 96, tint: [1, 1, 1], normal: 1, spec: 0.5, ...PLINTH },
  murvert: { id: 'olivePanel', size: 96, tint: [1, 1, 1], normal: 1, spec: 0.5, ...PLINTH },
  tnnl_crt1b: { id: 'stoneFloor', size: 128, tint: [1, 1, 1], normal: 0.5, spec: 0.8 },
  c1a1_flr2c: { id: 'stoneFloor', size: 128, tint: [1, 1, 1], normal: 0.5, spec: 0.8 },
  ikgrndte: { id: 'Tiles043', size: 128, tint: [0.9, 0.62, 0.45], normal: 1, spec: 0.25 },
  core_urban_027: { id: 'slatCeiling', size: 80, tint: [1, 1, 1], normal: 0.8, spec: 0.25 },
  tk_fabricblu: { id: 'darkFloor', size: 192, tint: [1, 1, 1], normal: 0.4, spec: 1.7 },
  cstrike_fj2dock: { id: 'WoodFloor051', size: 85, tint: [0.9, 0.85, 0.8], normal: 1, spec: 0.3 },
  c1a4_silo2b: { id: 'Concrete034', size: 128, tint: [0.9, 0.9, 0.88], normal: 1 },
  cstrike_ca2st: { id: 'Concrete034', size: 128, tint: [0.95, 0.92, 0.86], normal: 1 },
  generic102b: { id: 'Concrete034', size: 128, tint: [0.78, 0.78, 0.76], normal: 1 },
  c1a0_labglu: { id: 'Concrete034', size: 128, tint: [0.88, 0.88, 0.86], normal: 1 },
  c3a2a_tnk1b: { id: 'PaintedPlaster017', size: 128, tint: [0.2, 0.22, 0.42], normal: 0.25, spec: 0.25 },
  generic015m: { id: 'Metal032', size: 64, tint: [0.8, 0.8, 0.8], normal: 1, spec: 0.6 },
  tnnl_flr1: { id: 'Concrete034', size: 128, tint: [1.25, 1.0, 0.72], normal: 1 }, // faceted block next to the stands
  metal_bord01: { id: 'metal_plate', size: 60, tint: [0.85, 0.85, 0.85], normal: 1, spec: 0.6 },
  // Poly Haven (CC0)
  core_urban_090: { id: 'woodPanel', size: 96, tint: [1, 1, 1], normal: 0.7, spec: 0.35 },
  c1a3_dr1: { id: 'corrugated_iron', size: 80, tint: [0.85, 0.87, 0.88], normal: 1, spec: 0.5 },
  c1a3_dr1a: { id: 'corrugated_iron', size: 80, tint: [0.85, 0.87, 0.88], normal: 1, spec: 0.5 },
  lab1_door01: { id: 'metal_plate', size: 60, tint: [0.75, 0.8, 0.85], normal: 1, spec: 0.5 },
  c1a3firedr01: { id: 'woodPanel', size: 96, tint: [1.15, 1.1, 1.05], normal: 0.7, spec: 0.35 },
  c1a1_dr1b: { id: 'woodPanel', size: 96, tint: [1, 1, 1], normal: 0.7, spec: 0.35 },
  tk_fabric: { id: 'Concrete034', size: 128, tint: [1.0, 0.86, 0.68], normal: 1 },
};

// Storeys of the building: floors at 17 and 237. "band" repaints a strip of wall, in units above the floor.
export const FLOOR_Z = 17, STOREY = 220;
Object.assign(PHOTO.c3a2a_tnk1b, { band: [35, 42], bandColor: [0.5, 0.47, 0.38] }); // pale handrail of the blue walls

// Colours of the real gym: brick-red floor, pale walls, ochre goal panels and gallery fronts.
const gallery = { band: [140, STOREY], bandColor: [0.6, 0.33, 0.035] };
Object.assign(PHOTO, {
  gym_side: { id: 'PaintedPlaster017', size: 128, tint: [0.98, 0.86, 0.74], normal: 0.2, spec: 0.1, ...gallery },
  gym_end: { id: 'woodPanel', size: 96, tint: [1.05, 1, 1], normal: 0.7, spec: 0.25, ...gallery },
  gym_ochre: { id: 'PaintedPlaster017', size: 128, tint: [0.95, 0.52, 0.055], normal: 0.2, spec: 0.15 },
  gym_floor: { id: 'sportsFloor', size: 160, tint: [1, 1, 1], normal: 0.5, spec: 0.6 },
});

// Library, the hall before it and the Janet lecture theatre.
Object.assign(PHOTO, {
  inox: { id: 'Metal032', size: 64, tint: [1, 1, 1], normal: 0.4, spec: 1 },
  bib_panel: { id: 'creamPanel', size: 96, tint: [1, 1, 1], normal: 1, spec: 0.3, ...PLINTH },
  bib_yellow: { id: 'PaintedPlaster017', size: 128, tint: [0.98, 0.72, 0.16], normal: 0.2, spec: 0.15 },
  bib_table: { id: 'PaintedPlaster017', size: 128, tint: [0.98, 0.9, 0.74], normal: 0.05, spec: 0.5 },
  bib_wood: { id: 'paleWood', size: 64, tint: [1.0, 0.86, 0.68], normal: 0.4, spec: 0.35 },
  bib_frame: { id: 'woodPanel', size: 96, tint: [0.72, 0.62, 0.55], normal: 0.3, spec: 0.4 },
  janet_wood: { id: 'paleWood', size: 128, tint: [1, 1, 1], normal: 0.7, spec: 0.3 },
  janet_stage: { id: 'WoodFloor051', size: 85, tint: [1.35, 1.2, 0.95], normal: 0.6, spec: 0.5 },
  janet_beam: { id: 'WoodFloor051', size: 85, tint: [0.42, 0.3, 0.22], normal: 1, spec: 0.2 },
  grass: { id: 'grass', size: 256, tint: [1.45, 1.3, 1.3], normal: 0.6, spec: 0.02 },
});

const loader = new THREE.TextureLoader();
const cache = new Map();
let maxSize = Infinity;

// Photos wider than this are scaled down before they reach the GPU. Call before the first photoMaterial().
export function limitTextureSize(px) { maxSize = px; }

function shrink(t) {
  const { width: w, height: h } = t.image;
  const k = maxSize / Math.max(w, h);
  if (k >= 1) return;
  const c = document.createElement('canvas');
  c.width = Math.round(w * k); c.height = Math.round(h * k);
  c.getContext('2d').drawImage(t.image, 0, 0, c.width, c.height);
  t.image = c;
}

function load(url, srgb, maxAniso) {
  const t = loader.load(url, shrink);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = maxAniso;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  return t;
}

export function photoMaterial(id, maxAniso = 8) {
  let m = cache.get(id);
  if (!m && isCampus(id)) {
    m = campusMaterial(id, maxAniso);
    cache.set(id, m);
  }
  if (!m) {
    const base = `/client/assets/tex/${id}`;
    m = {
      color: load(`${base}_color.jpg`, true, maxAniso),
      normal: load(`${base}_normal.jpg`, false, maxAniso),
      rough: load(`${base}_roughness.jpg`, false, maxAniso),
    };
    cache.set(id, m);
  }
  return m;
}
