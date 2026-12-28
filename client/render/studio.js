// Imported Studio v10 models. All vertex data and clips are decoded
// offline. One active rig updates two small buffers, also used for shadows.
import * as T from '/vendor/three.module.js';
import { stripReflection } from './view-light.js';
import { WEAPONS, THROW_WINDUP, THROW_RECOVERY } from '/shared/constants.js';

let library;
const rigs = new Map(),
  statics = new Map(),
  materials = new Map();
export function hasStudio(id, kind = 'v') {
  return !!library?.models[id]?.[kind];
}
function decodePack(buffer) {
  const base = new DataView(buffer).getUint32(0, true);
  const pack = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, base - 4)));
  if (pack.version !== 1) throw Error('Unknown model version');
  const read = (Type, [offset, length]) => new Type(buffer, base + offset, length);
  for (const entry of Object.values(pack.models))
    for (const model of Object.values(entry)) {
      for (const field of ['positions', 'normals', 'uv']) model[field] = read(Float32Array, model[field]);
      model.joints = read(Uint8Array, model.joints);
      model.indices = read(Uint16Array, model.indices);
      for (const clip of model.clips) clip.track = read(Float32Array, clip.track);
    }
  for (const texture of pack.textures) texture.pixels = read(Uint8Array, texture.pixels);
  return pack;
}

export async function loadStudio() {
  if (library) return;
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
  for (const url of local ? ['/local-models.bin', '/weapons.bin'] : ['/weapons.bin']) {
    try {
      const response = await fetch(url);
      if (response.status === 204) continue;
      if (!response.ok) throw Error('HTTP ' + response.status);
      library = decodePack(await response.arrayBuffer());
      return;
    } catch (err) {
      console.warn('Pack de modèles indisponible', url, err);
    }
  }
}

function material(group, firstPerson) {
  const skin = /view_(glove|skin|finger)/.test(group.name);
  const wood = /wood|forearm/.test(group.name);
  const key = [group.texture, group.masked, skin, wood, firstPerson].join('/');
  if (materials.has(key)) return materials.get(key);
  const { w, h, pixels } = library.textures[group.texture];
  const rgba = new Uint8Array(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    const index = pixels[i],
      pal = w * h + index * 3;
    rgba[4 * i] = pixels[pal];
    rgba[4 * i + 1] = pixels[pal + 1];
    rgba[4 * i + 2] = pixels[pal + 2];
    rgba[4 * i + 3] = group.masked && index === 255 ? 0 : 255;
  }
  const map = new T.DataTexture(rgba, w, h);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.generateMipmaps = true;
  map.anisotropy = 4;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.magFilter = T.LinearFilter;
  map.colorSpace = T.SRGBColorSpace;
  map.needsUpdate = true;
  const mat = new T.MeshStandardMaterial({
    map,
    side: T.DoubleSide,
    roughness: skin ? 0.86 : wood ? 0.62 : 0.49,
    metalness: skin || wood ? 0 : 0.19,
    alphaTest: group.masked ? 0.5 : 0,
    envMapIntensity: skin ? 0.28 : 0.65,
  });
  if (firstPerson && !skin) mat.onBeforeCompile = stripReflection;
  materials.set(key, mat);
  return mat;
}

const viewSpace = new T.Matrix4().set(0, 1, 0, 0, 0, 0, 1, 0, -1, 0, 0, 0, 0, 0, 0, 1);
const knifeSpace = new T.Matrix4().set(0, -1, 0, 0, 0, 0, 1, 0, -1, 0, 0, 0, 0, 0, 0, 1);
const worldSpace = new T.Matrix4().makeRotationX(-Math.PI / 2);
const unit = new T.Vector3(1, 1, 1);
const v = new T.Vector3(),
  q = new T.Quaternion(),
  next = new T.Quaternion();

// GoldSrc binds each position and each normal to one joint. Normals can use
// a different joint. Interpolate the parent-relative rotations, then compose.
class Pose {
  constructor(model, space, dynamic = false) {
    this.data = model;
    this.space = space;
    this.bones = model.parents.map(() => new T.Matrix4());
    const geometry = new T.BufferGeometry();
    for (const attr of ['position', 'normal']) {
      const a = new T.BufferAttribute(new Float32Array(model.positions.length), 3);
      if (dynamic) a.setUsage(T.DynamicDrawUsage);
      geometry.setAttribute(attr, a);
    }
    geometry.setAttribute('uv', new T.BufferAttribute(model.uv, 2));
    // A reflected coordinate system also reverses face orientation.
    const indices = space.determinant() < 0 ? model.indices.slice() : model.indices;
    if (indices !== model.indices)
      for (let i = 0; i < indices.length; i += 3) {
        const a = indices[i];
        indices[i] = indices[i + 1];
        indices[i + 1] = a;
      }
    geometry.setIndex(new T.BufferAttribute(indices, 1));
    const mats = [];
    for (const group of model.groups) {
      geometry.addGroup(group.start, group.count, mats.length);
      mats.push(material(group, dynamic));
    }
    this.mesh = new T.Mesh(geometry, mats);
    this.mesh.frustumCulled = !dynamic;
    this.mesh.castShadow = this.mesh.receiveShadow = true;
  }

  sample(clip, t) {
    const frame = clip.fixed ? 0 : T.MathUtils.clamp(t, 0, 1) * (clip.frames - 1);
    if (this.last === clip && this.frame === frame) return;
    this.last = clip;
    this.frame = frame;
    const { parents, joints, positions, normals } = this.data;
    const { track } = clip;
    const offset = Math.floor(frame),
      f = frame - offset;
    const stride = parents.length * 7;
    for (let i = 0; i < parents.length; i++) {
      const a = offset * stride + 7 * i,
        b = f === 0 ? a : a + stride;
      v.set(
        track[a] + f * (track[b] - track[a]),
        track[a + 1] + f * (track[b + 1] - track[a + 1]),
        track[a + 2] + f * (track[b + 2] - track[a + 2]),
      );
      q.fromArray(track, a + 3).slerp(next.fromArray(track, b + 3), f);
      this.bones[i].compose(v, q, unit).premultiply(parents[i] === -1 ? this.space : this.bones[parents[i]]);
    }
    const { position, normal } = this.mesh.geometry.attributes;
    for (let i = 0, j = 0; i < positions.length; i += 3, j += 2) {
      v.fromArray(positions, i).applyMatrix4(this.bones[joints[j]]).toArray(position.array, i);
      v.fromArray(normals, i)
        .transformDirection(this.bones[joints[j + 1]])
        .toArray(normal.array, i);
    }
    position.needsUpdate = normal.needsUpdate = true;
  }
}

export function studioFov(aspect) {
  return Math.max(70, (2 * Math.atan(1 / aspect) * 180) / Math.PI);
}

function find(data, name) {
  return data.clips.find((c) => c.name === name);
}

class StudioView extends Pose {
  constructor(id) {
    const data = library.models[id].v;
    super(data, id === 'knife' ? knifeSpace : viewSpace, true);
    this.id = id;
    this.def = WEAPONS[id];
    this.mesh.name = 'v_' + id;
  }
  clip(name) {
    if (this.def.silencer && !this.silenced) {
      const bare = find(this.data, name + '_unsil');
      if (bare) return bare;
    }
    return find(this.data, name);
  }
  start(silenced) {
    this.silenced = silenced;
    this.clock = this.idle = 0;
    this.wasThrowing = false;
    this.serial = 0;
    this.empty = false;
    this.side = 0;
    this.playing = this.clip('draw') || this.clip('deploy');
    this.length = this.def.deploy || 0.75;
    this.sample(this.playing || this.data.clips[0], 0);
  }
  fire(clipLeft) {
    // The original clips are named before the view is mirrored.
    const dual = this.id === 'elite';
    this.side = dual ? this.serial % 2 : 0;
    const prefix = dual ? 'shoot_' + (this.side ? 'right' : 'left') : 'shoot';
    let shot = clipLeft === 0 ? this.clip('shoot_empty') || this.clip('shootlast') : null;
    if (dual && clipLeft < 2) shot = this.clip(prefix + 'last');
    this.empty = clipLeft === 0 && !!shot;
    const variant = dual ? 1 + (Math.floor(this.serial / 2) % 5) : 1 + (this.serial % 3);
    this.playing = shot || this.clip(prefix + variant) || this.clip(prefix) || this.clip(prefix + '1');
    this.serial++;
    this.clock = 0;
    if (this.playing) this.length = (this.playing.frames - 1) / this.playing.fps;
  }
  slash(kind) {
    this.playing = kind === 'stab' ? this.clip('stab') : this.clip('midslash' + (1 + (this.serial++ % 2)));
    this.clock = 0;
    this.length = kind === 'stab' ? 1.1 : 0.7;
  }
  muzzle(out) {
    const index = this.def.silencer && !this.silenced ? 2 : this.side;
    const a = this.data.attachments[index] || this.data.attachments[0];
    if (!a) return out.set(0, 0, -12);
    return out.set(a[1], a[2], a[3]).applyMatrix4(this.bones[a[0]]);
  }
  update(dt, state) {
    if (this.wasThrowing && state.throwAge < 0) this.start(this.silenced);
    this.wasThrowing = state.throwAge >= 0;
    this.idle += dt;
    this.clock += dt;
    let clip, t;
    if (state.silencerProgress >= 0) {
      clip = this.clip(this.silenced ? 'add_silencer' : 'detach_silencer');
      t = state.silencerProgress;
    } else if (state.plantProgress >= 0) {
      clip = this.clip('pressbutton');
      t = state.plantProgress;
    } else if (state.throwAge >= 0) {
      // The first and last frames are off screen. Keep the throwing
      // gesture near release while preserving the original follow-through.
      clip = this.clip('throw');
      t = 0.32 + (0.68 * state.throwAge) / THROW_RECOVERY;
    } else if (state.pinAge >= 0) {
      clip = this.clip('pullpin');
      t = state.pinAge / THROW_WINDUP;
    } else if (state.reloading) {
      this.empty = false;
      this.serial = 0;
      t = state.progress;
      clip = this.clip('reload');
      if (this.def.kind === 'shotgun') {
        if (t < 0.18) {
          clip = this.clip('start_reload');
          t /= 0.18;
        } else if (t > 0.79) {
          clip = this.clip('after_reload');
          t = (t - 0.79) / 0.21;
        } else {
          clip = this.clip('insert');
          t = (((t - 0.18) / 0.61) * Math.max(1, state.missing)) % 1;
        }
      }
    }
    if (clip) this.playing = null;
    else if (this.playing && (this.empty || this.clock < this.length)) {
      clip = this.playing;
      t = this.clock / this.length;
    } else {
      clip = this.clip('idle') || this.data.clips[0];
      t = ((this.idle * clip.fps) / Math.max(1, clip.frames - 1)) % 1;
    }
    this.sample(clip, t);
  }
}

// A page displays a single first-person rig. Switching weapons reuses the
// buffers warmed up by that page, including its material and shader cache.
export function studioView(id) {
  if (!hasStudio(id)) return null;
  if (!rigs.has(id)) rigs.set(id, new StudioView(id));
  return rigs.get(id);
}

// The player models were exported against different reference skeletons.
// Map each pose to the game's coordinate system (muzzle -Z, up +Y).
const playerSpace = new T.Matrix4().set(0, 0, 1, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1);
const align = {
  knife: [-0.44, 0],
  mp5: [0, 0.05],
  mac10: [-0.3, 0],
  xm1014: [-0.04, 0.06],
  m249: [-0.19, 0.05],
  ump45: [0.11, 0.08],
  p90: [0.12, 0.08],
  tmp: [0.11, 0.06],
  aug: [0.14, 0.18],
  famas: [0.14, 0.18],
  sg552: [0.14, 0.16],
  elite: [0, -0.04],
};
const centers = {
  ak47: 0.62,
  m4a1: 0.65,
  awp: 0.68,
  aug: 0.71,
  famas: 0.71,
  p90: 0.68,
  mp5: 0.58,
  knife: 0.77,
  mac10: 0.58,
  ump45: 0.58,
  tmp: 0.76,
};
function makeHeld(id, data, silenced) {
  const kind = WEAPONS[id].kind;
  const pistol = kind === 'pistol',
    grenade = kind === 'grenade',
    device = id === 'c4';
  const axis = ['knife', 'mp5', 'mac10', 'xm1014'].includes(id) ? viewSpace : playerSpace;
  const [pitch, yaw] = align[id] || (pistol ? [0.12, 0.1] : [0.14, 0.18]);
  const space = grenade || device ? worldSpace : new T.Matrix4().makeRotationFromEuler(new T.Euler(pitch, yaw, 0)).multiply(axis);
  const pose = new Pose(data, space);
  pose.sample(data.clips[0], 0);
  const mesh = pose.mesh,
    geo = mesh.geometry,
    pos = geo.attributes.position;
  // The two Berettas are exported on opposite sides of the player origin.
  // Keep the right-hand geometry and instance it at the second wrist.
  if (id === 'elite') {
    const indices = geo.index.array;
    const one = [];
    for (let i = 0; i < indices.length; i += 3)
      if (pos.getZ(indices[i]) < 0) one.push(indices[i], indices[i + 1], indices[i + 2]);
    if (!one.length) return pose.mesh;
    for (let i = 0; i < pos.count; i++) if (pos.getZ(i) > 0) pos.setXYZ(i, pos.getX(one[0]), pos.getY(one[0]), pos.getZ(one[0]));
    geo.setIndex(one);
    geo.groups[0].count = one.length;
  }
  geo.computeBoundingBox();
  const box = geo.boundingBox,
    size = box.getSize(new T.Vector3()),
    center = box.getCenter(new T.Vector3());
  // The player USP has a fixed suppressor. Collapse that extension to the
  // end of the slide when the silencer is off. Keep the grip stationary.
  if (id === 'usp' && !silenced) {
    for (let i = 0; i < pos.count; i++) pos.setZ(i, Math.max(box.min.z + 5.8, pos.getZ(i)));
  }
  if (!grenade && !device) {
    center.z = box.min.z + size.z * (centers[id] ?? (id === 'usp' ? 0.85 : pistol ? 0.76 : 0.62));
    center.y = box.min.y + size.y * (pistol ? 0.37 : id === 'knife' ? 0.5 : 0.36);
  }
  geo.translate(-center.x, -center.y, -center.z);
  const root = new T.Group();
  root.name = 'p_' + id;
  root.add(mesh);
  if (id === 'elite') {
    const left = mesh.clone();
    left.position.x = -11;
    root.add(left);
  }
  return root;
}

export function studioHeld(id, silenced = false) {
  const data = library?.models[id]?.p;
  if (!data) return null;
  const key = 'p_' + id + (silenced && id === 'usp' ? '_sil' : '');
  if (!statics.has(key)) statics.set(key, makeHeld(id, data, silenced));
  return statics.get(key).clone();
}

export function studioDropped(id) {
  const data = library?.models[id]?.w;
  if (!data) return null;
  const key = 'w_' + id;
  if (!statics.has(key)) {
    const pose = new Pose(data, worldSpace);
    pose.sample(data.clips[0], 0);
    const mesh = pose.mesh;
    mesh.name = key;
    mesh.geometry.computeBoundingBox();
    const box = mesh.geometry.boundingBox;
    const center = box.getCenter(new T.Vector3());
    mesh.geometry.translate(-center.x, -box.min.y, -center.z);
    statics.set(key, mesh);
  }
  return statics.get(key).clone();
}
