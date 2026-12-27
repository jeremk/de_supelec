// Weapons: Quaternius gun models (CC0 1.0, via poly.pizza).

import * as THREE from '/vendor/three.module.js';
import { equipment, props } from './equipment.js';
import { studioHeld, hasStudio } from './studio.js';
import { worldGun } from './arsenal.js';
import { GLTFLoader } from '/vendor/jsm/loaders/GLTFLoader.js';

// Weapon models are normalised to: barrel along -z, up +y, grip at the origin, real size in game units (inches).
// axis: long axis in the source file; muzzle: which end of it is the muzzle; grip: [fraction from the muzzle, height fraction];
// sil: silencer size (length, radius) for the guns that take one.
const GUNS = {
  ak47: { len: 35, axis: 'x', muzzle: 1, grip: [0.6, 0.3] },
  m4a1: { len: 33, axis: 'x', muzzle: 1, grip: [0.6, 0.3], sil: [6.5, 0.8] },
  awp: { len: 46, axis: 'x', muzzle: 1, grip: [0.68, 0.35] },
  mp5: { len: 26, axis: 'x', muzzle: 1, grip: [0.58, 0.3] },
  glock: { len: 7.5, axis: 'x', muzzle: 1, grip: [0.75, 0.3] },
  usp: { len: 8.5, axis: 'x', muzzle: 1, grip: [0.75, 0.3], sil: [5.5, 0.62] },
  deagle: { len: 10.5, axis: 'x', muzzle: 1, grip: [0.75, 0.3] },
  knife: { len: 11, axis: 'y', muzzle: 1, grip: [0.78, 0.5] },
};

let assets = null;

export function assetsReady() { return !!assets; }

export async function loadAssets() {
  const loader = new GLTFLoader();
  const ids = Object.keys(GUNS).filter(id => !hasStudio(id, 'p'));
  const guns = await Promise.all(ids.map((id) => loader.loadAsync(`/client/assets/models/guns/${id}.glb`)));
  const gunProtos = {};
  ids.forEach((id, i) => { gunProtos[id] = normaliseGun(guns[i].scene, GUNS[id]); });
  assets = { guns: gunProtos };
  return assets;
}

function normaliseGun(scene, spec) {
  scene.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(scene);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  const centered = new THREE.Group();
  centered.add(scene);
  scene.position.sub(center);
  const rot = new THREE.Group();
  rot.add(centered);
  let longSize;
  if (spec.axis === 'x') { rot.rotation.y = spec.muzzle < 0 ? -Math.PI / 2 : Math.PI / 2; longSize = size.x; }
  else { rot.rotation.x = spec.muzzle > 0 ? -Math.PI / 2 : Math.PI / 2; longSize = size.y; }
  const s = spec.len / longSize;
  rot.scale.setScalar(s);
  const proto = new THREE.Group();
  proto.add(rot);
  proto.updateMatrixWorld(true);
  const b2 = new THREE.Box3().setFromObject(rot);
  const gripZ = b2.min.z + (b2.max.z - b2.min.z) * spec.grip[0];
  const gripY = b2.min.y + (b2.max.y - b2.min.y) * spec.grip[1];
  rot.position.set(-(b2.min.x + b2.max.x) / 2, -gripY, -gripZ);
  // muzzle: where bullets and the flash come out (gun space); moves to the silencer tip when one is fitted
  const bore = boreAt(proto);
  proto.userData.bore = bore;
  proto.userData.muzzle = bore.slice();
  if (spec.sil) proto.userData.sil = { at: bore, len: spec.sil[0], r: spec.sil[1] };
  proto.traverse((o) => {
    if (!o.isMesh) return;
    const conv = (m) => {
      const nm = m.clone();
      const n = (m.name || '').toLowerCase();
      const metal = /metal|black|grey|gray|main|dark/.test(n) && !/wood/.test(n);
      nm.metalness = metal ? 0.65 : 0.05;
      nm.roughness = metal ? 0.38 : 0.62;
      if (/glass/.test(n)) { nm.metalness = 0.2; nm.roughness = 0.1; }
      return nm;
    };
    o.material = Array.isArray(o.material) ? o.material.map(conv) : conv(o.material);
  });
  return proto;
}

// Centre of the muzzle face: the middle of the vertices in the front-most slice of the gun (barrel along -z).
function boreAt(proto) {
  proto.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(proto);
  const front = box.min.z + (box.max.z - box.min.z) * 0.03;
  const slice = new THREE.Box3();
  const v = new THREE.Vector3();
  proto.traverse((o) => {
    if (!o.isMesh) return;
    const pos = o.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld);
      if (v.z <= front) slice.expandByPoint(v);
    }
  });
  if (slice.isEmpty()) return [0, box.max.y * 0.7, box.min.z];
  return [(slice.min.x + slice.max.x) / 2, (slice.min.y + slice.max.y) / 2, box.min.z];
}

const imported = new Map();
export function gunMesh(id, silenced = false) {
  const key = id + (silenced ? ':sil' : '');
  if (imported.has(key)) return imported.get(key).clone();
  const original = studioHeld(id, silenced);
  if (original) {
    if (id !== 'c4' && !Object.hasOwn(props, id)) {
      const muzzle = boreAt(original);
      original.userData.muzzle = muzzle;
      if (id === 'm4a1' && silenced) {
        original.userData.sil = { at: muzzle, len: 5, r: 0.77 };
        setSilencer(original, true);
      }
    }
    imported.set(key, original);
    return original.clone();
  }
  if (Object.hasOwn(props, id)) {
    const model = equipment(id);
    model.scale.setScalar(id === 'shield' ? 3.5 : 1.34);
    return model;
  }
  if (!assets || !assets.guns[id]) return worldGun(id);
  const g = assets.guns[id].clone(true);
  if (silenced) setSilencer(g, true);
  return g;
}

const silencerGeos = new Map();
const silencerMat = new THREE.MeshStandardMaterial({ color: '#1d1e20', roughness: 0.42, metalness: 0.75 });

// Screws a silencer on the muzzle of a gun from gunMesh() (or removes it).
export function setSilencer(gun, on) {
  const cur = gun.getObjectByName('silencer');
  const spec = gun.userData.sil;
  if (!on) {
    if (cur) gun.remove(cur);
    if (gun.userData.bore) gun.userData.muzzle = gun.userData.bore.slice();
    return;
  }
  if (cur || !spec) return;
  gun.userData.muzzle = [spec.at[0], spec.at[1], spec.at[2] - spec.len + 0.4];
  const key = spec.len + ':' + spec.r;
  if (!silencerGeos.has(key)) {
    const geo = new THREE.CylinderGeometry(spec.r, spec.r, spec.len, 20, 1);
    geo.rotateX(Math.PI / 2); // along z
    silencerGeos.set(key, geo);
  }
  const m = new THREE.Mesh(silencerGeos.get(key), silencerMat);
  m.name = 'silencer';
  // overlaps the barrel tip a little so it looks screwed on
  m.position.set(spec.at[0], spec.at[1], spec.at[2] - spec.len / 2 + 0.4);
  gun.add(m);
}
