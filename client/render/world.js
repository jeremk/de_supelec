// Builds three.js meshes from the BSP: textured, lightmapped (baked GoldSrc lightmaps) and
// grouped per material. Brush entities get their own meshes (breakable glass can disappear).

import * as THREE from '/vendor/three.module.js';
import { computeLightmapLayout } from '/shared/bsp.js';
import { generateTexture, isNoDraw, isSky, baseTextureName, drawSupelecLogo, drawMural, LOGO_ASPECT } from './textures.js';
import { surfaceFor, photoMaterial, FLOOR_Z, STOREY, GYM } from './materials.js';

// Quake (x fwd, y left, z up) -> three (x, y up, z = -y)
export function q2t(v, out = new THREE.Vector3()) { return out.set(v[0], v[2], -v[1]); }

const ATLAS_W = 2048;

// Large school logos on blank walls: centre (game units), outward normal (x, y), width.
const WALL_LOGOS = [
  { at: [30, 3200, 318], n: [0, -1], w: 130 }, // gym, above the goal
  { at: [-732, 2186, 325], n: [1, 0], w: 90 }, // gallery over the gym
  { at: [1163, 2200, 325], n: [-1, 0], w: 100 }, // main hall
  { at: [-147, -1098, 325], n: [0, -1], w: 100 }, // hall, counter-terrorist side
  { at: [-1290, -1055, 325], n: [0, 1], w: 100 }, // room next to it
];

// Wall panel of the hall that carried the mural (the map's own dark panel): x range, plane y, z range.
const MURAL = { x: [64, 439], y: -1098, z: [237, 378] };
// Room with the blue walls: one continuous neon frame hangs over it. x0, y0, x1, y1, height.
const NEON_FRAME = [-1331, 634, -875, 1148, 386];

const VERT = /* glsl */`
attribute vec2 lmuv;
attribute vec3 tangentS;
attribute vec3 tangentT;
varying vec2 vUv;
varying vec2 vLm;
varying vec3 vN;
varying vec3 vT;
varying vec3 vB;
varying vec3 vWorld;
void main() {
  vUv = uv;
  vLm = lmuv;
  vN = normal;
  vT = tangentS;
  vB = tangentT;
  vec4 w = modelMatrix * vec4(position, 1.0);
  vWorld = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

// Linear workflow: albedo (sRGB texture, linearised on fetch) x baked GoldSrc lightmap (linearised),
// plus normal-map relief and a little roughness-driven specular so photo materials read as real surfaces.
const FRAG = /* glsl */`
#define FLOOR_Z ${FLOOR_Z.toFixed(1)}
#define STOREY ${STOREY.toFixed(1)}
uniform sampler2D map;
uniform sampler2D lightmap;
uniform sampler2D normalMap;
uniform sampler2D roughMap;
uniform float hasNormal;
uniform float normalStrength;
uniform float specular;
uniform vec3 tint;
uniform vec2 uvScale;
uniform float opacity;
uniform float alphaTest;
uniform float minLight;
uniform float exposure;
uniform vec2 band;
uniform vec3 bandColor;
varying vec2 vUv;
varying vec2 vLm;
varying vec3 vN;
varying vec3 vT;
varying vec3 vB;
varying vec3 vWorld;
void main() {
  vec2 uv = vUv * uvScale;
  vec4 t = texture2D(map, uv);
  if (t.a < alphaTest) discard;
  vec3 albedo = t.rgb * tint;
  float relief = 1.0;
  if (band.y > band.x) { // painted strip at a given height of each storey
    float h = mod(vWorld.y - FLOOR_Z + 2.0, STOREY) - 2.0; // some floors are a unit lower
    if (h > band.x && h < band.y) { albedo = bandColor; relief = 0.0; }
  }
  // Lift the shadows (these lightmaps were baked for a brighter, gamma-space renderer) and warm the light a little.
  vec3 lm = (pow(texture2D(lightmap, vLm).rgb, vec3(0.62)) + 0.03) * vec3(1.04, 1.0, 0.92) * exposure;
  lm = max(lm, vec3(minLight));
  vec3 Nf = normalize(vN);
  vec3 N = Nf;
  float rough = 0.85;
  if (hasNormal > 0.5) {
    vec3 nm = texture2D(normalMap, uv).xyz * 2.0 - 1.0;
    nm.xy *= normalStrength * relief;
    N = normalize(normalize(vT) * nm.x + normalize(vB) * nm.y + Nf * nm.z);
    rough = texture2D(roughMap, uv).r;
  }
  // relief relative to the flat face, lit from above like most of the map's ceiling lights
  vec3 L = normalize(vec3(0.3, 1.0, 0.2));
  float flat_ = dot(Nf, L) * 0.5 + 0.5;
  float bump = dot(N, L) * 0.5 + 0.5;
  float detail = clamp(bump / max(flat_, 0.15), 0.55, 1.6);
  vec3 V = normalize(cameraPosition - vWorld);
  vec3 H = normalize(V + vec3(0.0, 1.0, 0.0));
  float gloss = 1.0 - rough;
  float spec = pow(max(dot(N, H), 0.0), mix(6.0, 90.0, gloss)) * gloss * gloss * specular;
  float lum = dot(lm, vec3(0.299, 0.587, 0.114));
  // polished surfaces catch the room's light at grazing angles
  float graze = pow(1.0 - max(dot(N, V), 0.0), 4.0) * gloss * specular * 0.5;
  vec3 col = albedo * lm * detail + vec3(spec) * lum + lm * graze;
  gl_FragColor = vec4(col, t.a * opacity);
}`;

const SKY_VERT = /* glsl */`
varying vec3 vWorld;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vWorld = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

// Real sky: equirectangular photo of a partly cloudy sky (Poly Haven, CC0), sampled by view direction.
const SKY_FRAG = /* glsl */`
uniform vec3 camPos;
uniform sampler2D skyMap;
uniform float skyRotate;
uniform float skyIntensity;
varying vec3 vWorld;
void main() {
  vec3 d = normalize(vWorld - camPos);
  float u = fract(atan(d.z, d.x) / 6.2831853 + 0.5 + skyRotate);
  float v = asin(clamp(d.y, -1.0, 1.0)) / 3.14159265 + 0.5;
  vec3 c = texture2D(skyMap, vec2(u, max(v, 0.505))).rgb;
  gl_FragColor = vec4(c * skyIntensity, 1.0);
}`;

function buildLightmapAtlas(bsp, layout) {
  // Shelf packing with a 1-luxel border around each block (edge replicated) to avoid bleeding.
  const blocks = [];
  layout.forEach((info, fi) => { if (info) blocks.push({ fi, w: info.width, h: info.height }); });
  blocks.sort((a, b) => b.h - a.h || b.w - a.w);
  let x = 4, y = 0, rowH = 4; // first 4x4 is a white block for unlit faces
  const pos = new Map();
  for (const b of blocks) {
    const bw = b.w + 2, bh = b.h + 2;
    if (x + bw > ATLAS_W) { x = 0; y += rowH; rowH = 0; }
    pos.set(b.fi, { x: x + 1, y: y + 1 });
    x += bw;
    if (bh > rowH) rowH = bh;
  }
  const H = Math.max(4, Math.ceil((y + rowH) / 4) * 4);
  const data = new Uint8Array(ATLAS_W * H * 4);
  for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) data.set([255, 255, 255, 255], (j * ATLAS_W + i) * 4);
  const L = bsp.lighting;
  for (const b of blocks) {
    const info = layout[b.fi];
    const face = bsp.faces[b.fi];
    const p = pos.get(b.fi);
    const w = info.width, h = info.height;
    for (let j = -1; j <= h; j++) {
      const sj = Math.min(h - 1, Math.max(0, j));
      for (let i = -1; i <= w; i++) {
        const si = Math.min(w - 1, Math.max(0, i));
        const src = face.lightofs + (sj * w + si) * 3;
        const dst = ((p.y + j) * ATLAS_W + (p.x + i)) * 4;
        data[dst] = L[src]; data[dst + 1] = L[src + 1]; data[dst + 2] = L[src + 2]; data[dst + 3] = 255;
      }
    }
  }
  const tex = new THREE.DataTexture(data, ATLAS_W, H, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.colorSpace = THREE.SRGBColorSpace; // GoldSrc lightmaps are gamma encoded
  tex.needsUpdate = true;
  return { tex, pos, H };
}

export class WorldRenderer {
  constructor(bsp, world, renderer, onProgress = () => {}) {
    this.bsp = bsp;
    this.world = world;
    this.group = new THREE.Group();
    this.breakableMeshes = new Map(); // brushEnt index -> Object3D
    this.lightUniforms = { exposure: { value: 1.05 } };
    const skyTex = new THREE.TextureLoader().load('/client/assets/env/sky_2k.jpg');
    skyTex.colorSpace = THREE.SRGBColorSpace;
    skyTex.minFilter = THREE.LinearFilter; // no mipmaps: avoids a seam where the longitude wraps
    skyTex.generateMipmaps = false;
    skyTex.wrapS = THREE.RepeatWrapping;
    this.skyUniforms = { camPos: { value: new THREE.Vector3() }, skyMap: { value: skyTex }, skyRotate: { value: 0.18 }, skyIntensity: { value: 1.15 } };
    this.textures = new Map();
    this.maxAniso = renderer.capabilities.getMaxAnisotropy();
    onProgress('Calcul des lightmaps…');
    const layout = computeLightmapLayout(bsp);
    this.layout = layout;
    const atlas = buildLightmapAtlas(bsp, layout);
    this.atlas = atlas;
    onProgress('Génération des textures…');
    this.build();
  }

  texture(mi, photo) {
    const key = mi + (photo ? photo.key || photo.id : '');
    let t = this.textures.get(key);
    if (t) return t;
    const mt = this.bsp.textures[mi];
    let canvasInfo;
    if (mt.pixels) {
      const cv = document.createElement('canvas');
      cv.width = mt.width; cv.height = mt.height;
      const ctx = cv.getContext('2d');
      const img = ctx.createImageData(mt.width, mt.height);
      img.data.set(mt.pixels);
      ctx.putImageData(img, 0, 0);
      canvasInfo = { canvas: cv, transparent: mt.name.startsWith('{'), light: mt.name.includes('~') };
    } else {
      canvasInfo = generateTexture(mt.name, mt.width, mt.height);
    }
    const tex = new THREE.CanvasTexture(canvasInfo.canvas);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = Math.min(8, this.maxAniso);
    tex.magFilter = THREE.LinearFilter;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.generateMipmaps = true;
    t = { tex, transparent: canvasInfo.transparent, light: canvasInfo.light, name: mt.name, width: mt.width, height: mt.height, photo };
    if (photo) {
      const pm = photoMaterial(photo.id, Math.min(8, this.maxAniso));
      t.tex = pm.color; t.normal = pm.normal; t.rough = pm.rough;
    }
    this.textures.set(key, t);
    return t;
  }

  material(texInfo, mode) {
    // mode: 'opaque' | 'alphatest' | {blend: opacity}
    const ph = texInfo.photo;
    const uniforms = {
      map: { value: texInfo.tex },
      lightmap: { value: this.atlas.tex },
      normalMap: { value: texInfo.normal || this.atlas.tex },
      roughMap: { value: texInfo.rough || this.atlas.tex },
      hasNormal: { value: texInfo.normal ? 1 : 0 },
      normalStrength: { value: ph ? ph.normal ?? 1 : 1 },
      specular: { value: ph ? ph.spec ?? 0.15 : 0.1 },
      tint: { value: new THREE.Vector3(...(ph ? ph.tint : [1, 1, 1])) },
      uvScale: { value: ph ? new THREE.Vector2(texInfo.width / ph.size, texInfo.height / ph.size) : new THREE.Vector2(1, 1) },
      opacity: { value: 1 },
      alphaTest: { value: 0 },
      minLight: { value: texInfo.light ? 1.4 : 0.0 },
      exposure: this.lightUniforms.exposure,
      band: { value: new THREE.Vector2(...(ph?.band ?? [0, 0])) },
      bandColor: { value: new THREE.Vector3(...(ph?.bandColor ?? [0, 0, 0])) },
    };
    const mat = new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader: FRAG });
    if (mode === 'alphatest' || texInfo.transparent) {
      uniforms.alphaTest.value = 0.5;
      mat.side = THREE.DoubleSide;
    }
    if (typeof mode === 'object') {
      uniforms.opacity.value = mode.blend;
      uniforms.specular.value = 0.9;
      mat.transparent = true;
      mat.depthWrite = false;
      mat.side = THREE.DoubleSide;
    }
    return mat;
  }

  // Collect faces for one model into geometry batches keyed by texture.
  buildModel(modelIndex, mode, offset) {
    const bsp = this.bsp;
    const m = bsp.models[modelIndex];
    const batches = new Map();
    const skyBatch = { pos: [], idx: [] };
    for (let fi = m.firstface; fi < m.firstface + m.numfaces; fi++) {
      const face = bsp.faces[fi];
      const ti = bsp.texinfo[face.texinfo];
      const mt = bsp.textures[ti.miptex];
      if (!mt) continue;
      const name = mt.name;
      const info = this.layout[fi];
      const indices = info ? info.indices : null;
      const verts = indices || (() => {
        const out = [];
        for (let i = 0; i < face.numedges; i++) {
          const se = bsp.surfedges[face.firstedge + i];
          out.push(se >= 0 ? bsp.edges[se * 2] : bsp.edges[-se * 2 + 1]);
        }
        return out;
      })();
      if (verts.length < 3) continue;

      // Winding: make triangle normals agree with the face plane normal. GoldSrc faces often start
      // with collinear vertices (edge splits), so use the whole polygon's Newell normal, not the
      // first triangle (whose sign is noise when it is degenerate -> culled faces = holes).
      const pn = face.planenum * 3;
      const sgn = face.side ? -1 : 1;
      const nx = bsp.planeNormals[pn] * sgn, ny = bsp.planeNormals[pn + 1] * sgn, nz = bsp.planeNormals[pn + 2] * sgn;
      const V = (k) => [bsp.vertices[verts[k] * 3] + offset[0], bsp.vertices[verts[k] * 3 + 1] + offset[1], bsp.vertices[verts[k] * 3 + 2] + offset[2]];
      let cx = 0, cy = 0, cz = 0;
      for (let k = 0; k < verts.length; k++) {
        const p = V(k), q = V((k + 1) % verts.length);
        cx += (p[1] - q[1]) * (p[2] + q[2]);
        cy += (p[2] - q[2]) * (p[0] + q[0]);
        cz += (p[0] - q[0]) * (p[1] + q[1]);
      }
      const flip = cx * nx + cy * ny + cz * nz < 0;

      if (isSky(name)) {
        const base = skyBatch.pos.length / 3;
        for (let k = 0; k < verts.length; k++) { const p = V(k); skyBatch.pos.push(p[0], p[2], -p[1]); }
        for (let k = 1; k < verts.length - 1; k++) {
          if (flip) skyBatch.idx.push(base, base + k + 1, base + k); else skyBatch.idx.push(base, base + k, base + k + 1);
        }
        continue;
      }
      if (isNoDraw(name)) continue;

      const centre = [0, 0];
      let top = -Infinity;
      for (let k = 0; k < verts.length; k++) { const p = V(k); centre[0] += p[0] / verts.length; centre[1] += p[1] / verts.length; top = Math.max(top, p[2]); }
      const photo = surfaceFor(baseTextureName(name), centre, top);
      const key = ti.miptex + (photo ? photo.key || photo.id : '');
      let batch = batches.get(key);
      if (!batch) { batch = { mi: ti.miptex, photo, pos: [], uv: [], lm: [], idx: [], nrm: [], ts: [], tt: [] }; batches.set(key, batch); }
      const base = batch.pos.length / 3;
      const lp = info ? this.atlas.pos.get(fi) : null;
      // tangent frame in three.js space: s axis, and -t axis (v = -t)
      const sl = Math.hypot(ti.s[0], ti.s[1], ti.s[2]) || 1, tl = Math.hypot(ti.t[0], ti.t[1], ti.t[2]) || 1;
      // Photo materials tile by real-world size, so undo the mapper's per-face texture scale for them.
      const su = photo ? 1 / sl : 1, tu = photo ? 1 / tl : 1;
      const tsx = ti.s[0] / sl, tsy = ti.s[2] / sl, tsz = -ti.s[1] / sl;
      const ttx = -ti.t[0] / tl, tty = -ti.t[2] / tl, ttz = ti.t[1] / tl;
      for (let k = 0; k < verts.length; k++) {
        const vi = verts[k];
        const x = bsp.vertices[vi * 3], y = bsp.vertices[vi * 3 + 1], z = bsp.vertices[vi * 3 + 2];
        const s = x * ti.s[0] + y * ti.s[1] + z * ti.s[2] + ti.s[3];
        const t = x * ti.t[0] + y * ti.t[1] + z * ti.t[2] + ti.t[3];
        batch.pos.push(x + offset[0], z + offset[2], -(y + offset[1]));
        batch.uv.push((s * su) / mt.width, (-t * tu) / mt.height);
        batch.nrm.push(nx, nz, -ny);
        batch.ts.push(tsx, tsy, tsz);
        batch.tt.push(ttx, tty, ttz);
        if (lp) {
          const lu = (lp.x + (s - info.texturemins[0] + 8) / 16) / ATLAS_W;
          const lv = (lp.y + (t - info.texturemins[1] + 8) / 16) / this.atlas.H;
          batch.lm.push(lu, lv);
        } else {
          batch.lm.push(2 / ATLAS_W, 2 / this.atlas.H);
        }
      }
      for (let k = 1; k < verts.length - 1; k++) {
        if (flip) batch.idx.push(base, base + k + 1, base + k); else batch.idx.push(base, base + k, base + k + 1);
      }
    }

    const group = new THREE.Group();
    for (const batch of batches.values()) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(batch.pos, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(batch.uv, 2));
      g.setAttribute('lmuv', new THREE.Float32BufferAttribute(batch.lm, 2));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(batch.nrm, 3));
      g.setAttribute('tangentS', new THREE.Float32BufferAttribute(batch.ts, 3));
      g.setAttribute('tangentT', new THREE.Float32BufferAttribute(batch.tt, 3));
      g.setIndex(batch.idx);
      g.computeBoundingSphere();
      g.computeBoundingBox();
      const tex = this.texture(batch.mi, batch.photo);
      const mesh = new THREE.Mesh(g, this.material(tex, mode));
      mesh.userData.ceiling = tex.photo?.id === 'slatCeiling';
      if (typeof mode === 'object') mesh.renderOrder = 2;
      else if (tex.transparent || mode === 'alphatest') mesh.renderOrder = 1;
      group.add(mesh);
    }
    if (skyBatch.idx.length) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(skyBatch.pos, 3));
      g.setIndex(skyBatch.idx);
      g.computeBoundingSphere();
      const mat = new THREE.ShaderMaterial({ uniforms: this.skyUniforms, vertexShader: SKY_VERT, fragmentShader: SKY_FRAG });
      const mesh = new THREE.Mesh(g, mat);
      group.add(mesh);
    }
    return group;
  }

  build() {
    this.group.add(this.buildModel(0, 'opaque', [0, 0, 0]));
    for (const ent of this.world.brushEnts) {
      if (!ent.visible) continue;
      let mode = 'opaque';
      // rendermode: 0 normal, 1 color, 2 texture (translucent), 3 glow, 4 solid (alpha test), 5 additive
      if (ent.rendermode === 4) mode = 'alphatest';
      else if (ent.rendermode === 2 || ent.rendermode === 5 || ent.rendermode === 1) {
        const amt = Math.max(0, Math.min(255, ent.renderamt)) / 255;
        if (amt <= 0.01) continue;
        mode = { blend: Math.max(0.25, amt) };
      }
      const obj = this.buildModel(ent.model, mode, ent.origin);
      if (ent.breakable) this.breakableMeshes.set(ent.index, obj);
      this.group.add(obj);
    }
    this.addCeilingLights();
    this.addWallLogos();
    this.addMural();
    this.addCourtLines();
  }

  // The map lights its corridors with point lights but has no visible fixtures: hang a fluorescent
  // strip on the ceiling above each of them, along the slats.
  addCeilingLights() {
    const ray = new THREE.Raycaster();
    const up = new THREE.Vector3(0, 1, 0), at = new THREE.Vector3();
    const spots = [];
    const [fx0, fy0, fx1, fy1, fz] = NEON_FRAME;
    this.group.updateMatrixWorld(true);
    const ceilings = this.group.children[0].children.filter((m) => m.userData.ceiling);
    for (const e of this.bsp.entities) {
      if (e.classname !== 'light' || !e.origin) continue;
      const o = typeof e.origin === 'string' ? e.origin.split(' ').map(Number) : e.origin;
      ray.set(q2t(o, at), up);
      ray.far = 90;
      if (o[0] >= fx0 && o[0] <= fx1 && o[1] > fy0 - 20 && o[1] < fy1 + 20) continue; // lit by the neon frame
      const hit = ray.intersectObjects(ceilings, false)[0];
      if (hit) spots.push(hit.point);
    }
    const glow = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 2.05, 1.75) });
    for (const [x, y, w, d] of [[(fx0 + fx1) / 2, fy0, fx1 - fx0 + 6, 6], [(fx0 + fx1) / 2, fy1, fx1 - fx0 + 6, 6], [fx0, (fy0 + fy1) / 2, 6, fy1 - fy0 - 6], [fx1, (fy0 + fy1) / 2, 6, fy1 - fy0 - 6]]) {
      const tube = new THREE.Mesh(new THREE.BoxGeometry(w, 3, d), glow);
      q2t([x, y, fz], tube.position);
      this.group.add(tube);
    }
    if (!spots.length) return;
    const lamps = new THREE.InstancedMesh(new THREE.BoxGeometry(96, 2, 7), glow, spots.length);
    const m = new THREE.Matrix4();
    spots.forEach((p, i) => lamps.setMatrixAt(i, m.makeTranslation(p.x, p.y - 0.9, p.z)));
    lamps.computeBoundingSphere();
    this.group.add(lamps);
  }

  addWallLogos() {
    const cv = document.createElement('canvas');
    cv.width = 1024; cv.height = Math.round(1024 * LOGO_ASPECT);
    drawSupelecLogo(cv.getContext('2d'), 16, 4, cv.width - 32); // the lettering is slightly wider than the panel
    const map = new THREE.CanvasTexture(cv);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = Math.min(8, this.maxAniso);
    const mat = new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, color: new THREE.Color(0.75, 0.73, 0.68) });
    for (const { at, n, w } of WALL_LOGOS) {
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, w * LOGO_ASPECT), mat);
      q2t([at[0] + n[0] * 0.6, at[1] + n[1] * 0.6, at[2]], mesh.position);
      mesh.rotation.y = Math.atan2(n[0], -n[1]);
      mesh.renderOrder = 1;
      this.group.add(mesh);
    }
  }

  // Painted lines of the gym floor: handball (white, red, yellow), basketball (red), volleyball (blue).
  addCourtLines() {
    const cx = 36, cy = (GYM.courtY0 + GYM.courtY1) / 2, M = 48; // units per metre: the gym fits a 40 x 20 m court
    const pos = [], col = [];
    const color = new THREE.Color();
    const quad = (hex, ...p) => { // four corners, in court metres from the centre
      color.set(hex).multiplyScalar(0.62);
      for (const k of [0, 1, 2, 0, 2, 3]) { pos.push(cx + p[k * 2] * M, GYM.floor + 0.2, -(cy + p[k * 2 + 1] * M)); col.push(color.r, color.g, color.b); }
    };
    const line = (hex, x0, y0, x1, y1, w = 0.05) => {
      const l = Math.hypot(x1 - x0, y1 - y0), nx = -(y1 - y0) / l * w / 2, ny = (x1 - x0) / l * w / 2;
      quad(hex, x0 - nx, y0 - ny, x1 - nx, y1 - ny, x1 + nx, y1 + ny, x0 + nx, y0 + ny);
    };
    const rect = (hex, x, y, w) => { line(hex, -x, -y, x, -y, w); line(hex, x, -y, x, y, w); line(hex, x, y, -x, y, w); line(hex, -x, y, -x, -y, w); };
    const arc = (hex, x, y, r, a0, a1, dashed = false, w = 0.05) => {
      const n = Math.max(6, Math.round(Math.abs(a1 - a0) * r / (dashed ? 0.3 : 0.35)));
      for (let i = 0; i < n; i++) {
        if (dashed && i % 2) continue;
        const a = a0 + (a1 - a0) * i / n, b = a0 + (a1 - a0) * (i + 1) / n;
        line(hex, x + Math.cos(a) * r, y + Math.sin(a) * r, x + Math.cos(b) * r, y + Math.sin(b) * r, w);
      }
    };
    const WHITE = '#f2ece6', RED = '#e0432a', BLUE = '#5f6f9c', YELLOW = '#e8a03a', H = Math.PI / 2;
    rect(WHITE, 10, 20);
    line(WHITE, -10, 0, 10, 0);
    rect(WHITE, 9.2, 19.2, 0.04);
    line(WHITE, 0, -4, 0, 4, 0.08);
    rect(BLUE, 4.5, 9);
    line(BLUE, -4.5, 3, 4.5, 3); line(BLUE, -4.5, -3, 4.5, -3);
    arc(RED, 0, 0, 1.8, 0, Math.PI * 2);
    for (const s of [-1, 1]) {
      const g = 20 * s, d = -s; // goal line, direction of the centre
      line(RED, -1.5, g + 6 * d, 1.5, g + 6 * d); // handball 6 m area
      arc(RED, -1.5, g, 6, H * d, H * d + H * d); arc(RED, 1.5, g, 6, H * d, 0);
      for (let x = -1.5; x < 1.5; x += 0.6) line(YELLOW, x, g + 9 * d, x + 0.3, g + 9 * d); // 9 m dashes
      const e = Math.acos(8.5 / 9); // where the 9 m arcs meet the side lines
      arc(YELLOW, -1.5, g, 9, H * d, (Math.PI - e) * d, true); arc(YELLOW, 1.5, g, 9, H * d, e * d, true);
      const b = 14 * s; // basketball end line
      line(RED, -7.5, b, 7.5, b); line(RED, -7.5, b, -7.5, 0); line(RED, 7.5, b, 7.5, 0);
      line(RED, -3, b, -1.8, b + 5.8 * d); line(RED, 3, b, 1.8, b + 5.8 * d); line(RED, -1.8, b + 5.8 * d, 1.8, b + 5.8 * d);
      arc(RED, 0, b + 5.8 * d, 1.8, 0, Math.PI * d);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    const mat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    this.group.add(new THREE.Mesh(g, mat));
  }

  addMural() {
    const w = MURAL.x[1] - MURAL.x[0], h = MURAL.z[1] - MURAL.z[0];
    const cv = document.createElement('canvas');
    cv.width = 1536; cv.height = Math.round(1536 * h / w);
    drawMural(cv.getContext('2d'), cv.width, cv.height);
    const map = new THREE.CanvasTexture(cv);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = Math.min(8, this.maxAniso);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map, color: new THREE.Color(0.6, 0.58, 0.53) }));
    q2t([(MURAL.x[0] + MURAL.x[1]) / 2, MURAL.y - 0.6, (MURAL.z[0] + MURAL.z[1]) / 2], mesh.position); // a plane faces +z, i.e. the map's -y
    this.group.add(mesh);
  }

  setBroken(index, broken) {
    const m = this.breakableMeshes.get(index);
    if (m) m.visible = !broken;
  }

  update(camera) {
    this.skyUniforms.camPos.value.copy(camera.position);
  }
}
