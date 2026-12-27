// Leaves of the outdoor trees (env_tree entities; their trunks are part of the map). Each crown is a cloud of
// leafy cards, all drawn in one instanced call per kind of tree.
import * as THREE from '/vendor/three.module.js';
import { crown } from '/shared/trees.js';

const KINDS = {
  oak: { cards: 26, card: 0.95, leaf: [104, 116, 64], needle: false },
  pine: { cards: 26, card: 0.8, leaf: [66, 84, 64], needle: true },
  poplar: { cards: 24, card: 1.5, leaf: [114, 124, 70], needle: false },
};

function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

function leafTexture({ leaf, needle }, seed) {
  const N = 256, cv = document.createElement('canvas'), r = rng(seed);
  cv.width = cv.height = N;
  const c = cv.getContext('2d');
  c.fillStyle = `rgba(${leaf.map((v) => Math.round(v * 0.7)).join()},0)`;
  c.fillRect(0, 0, N, N);
  for (let i = 0; i < 900; i++) {
    const a = r() * Math.PI * 2, d = Math.pow(r(), 0.62) * N * 0.47, k = 0.55 + (i / 900) * 0.55 + (r() - 0.5) * 0.2;
    c.fillStyle = `rgb(${leaf.map((v) => Math.min(255, v * k)).join()})`;
    c.save();
    c.translate(N / 2 + Math.cos(a) * d, N / 2 + Math.sin(a) * d * 0.9);
    c.rotate(needle ? a + (r() - 0.5) : r() * Math.PI);
    c.beginPath();
    c.ellipse(0, 0, needle ? 12 : 7 + r() * 4, needle ? 1.8 : 3.5 + r() * 2, 0, 0, Math.PI * 2);
    c.fill();
    c.restore();
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Crown of unit height, foot at the origin. Its normals point outwards from the middle: the light wraps around it.
function crownGeometry(kind, { cards, card }) {
  const { r: R, z0, z1 } = crown(kind, 1), r = rng(kind.length * 97), pos = [], nrm = [], uv = [], idx = [];
  const mid = (z0 + z1) / 2, half = (z1 - z0) / 2;
  const q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), n = new THREE.Vector3();
  for (let i = 0; i < cards; i++) {
    const t = (i + 0.5) / cards, a = i * 2.39996, up = 1 - 2 * t; // spread over the crown
    const wide = kind === 'pine' ? (1 - up) / 2 * 0.95 + 0.05 : Math.sqrt(Math.max(0, 1 - up * up));
    const s = R * card * (kind === 'pine' ? 0.45 + wide * 0.6 : 0.8 + r() * 0.35), k = 0.62;
    const c = [Math.cos(a) * wide * R * k, mid + up * (half - s * 0.42), Math.sin(a) * wide * R * k];
    e.set((r() - 0.5) * 1.1, r() * Math.PI, (r() - 0.5) * 0.8);
    q.setFromEuler(e);
    const b = pos.length / 3;
    for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      p.set(x * s, y * s, 0).applyQuaternion(q);
      pos.push(c[0] + p.x, c[1] + p.y, c[2] + p.z);
      n.set((c[0] + p.x * 0.5) / R, (c[1] + p.y * 0.5 - mid) / half, (c[2] + p.z * 0.5) / R).normalize();
      nrm.push(n.x, n.y, n.z);
      uv.push((x + 1) / 2, (y + 1) / 2);
    }
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

const VERT = /* glsl */`
varying vec2 vUv;
varying vec3 vN;
varying vec3 vTone;
void main() {
  vUv = uv;
  vN = normalize(mat3(instanceMatrix) * normal);
  vTone = instanceColor;
  gl_Position = projectionMatrix * viewMatrix * instanceMatrix * vec4(position, 1.0);
}`;
const FRAG = /* glsl */`
uniform sampler2D map;
uniform vec3 sunDir;
varying vec2 vUv;
varying vec3 vN;
varying vec3 vTone;
void main() {
  vec4 t = texture2D(map, vUv);
  if (t.a < 0.45) discard;
  vec3 N = normalize(vN);
  float sun = max(dot(N, sunDir) * 0.7 + 0.3, 0.0), sky = N.y * 0.5 + 0.5;
  gl_FragColor = vec4(t.rgb * vTone * (sun * vec3(1.25, 1.12, 0.85) + (0.16 + sky * 0.42) * vec3(0.8, 0.95, 1.05)), 1.0);
}`;

export function buildTrees(entities) {
  const group = new THREE.Group();
  const env = entities.find((e) => e.classname === 'light_environment');
  const [pitch, yaw] = (env?.angles || '-45 45 0').split(/\s+/).map((x) => (Number(x) * Math.PI) / 180);
  const sunDir = new THREE.Vector3(-Math.cos(yaw) * Math.cos(pitch), -Math.sin(pitch), Math.sin(yaw) * Math.cos(pitch));
  const trees = entities.filter((e) => e.classname === 'env_tree');
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), at = new THREE.Vector3(), size = new THREE.Vector3(), tone = new THREE.Color(), r = rng(5);
  for (const [kind, look] of Object.entries(KINDS)) {
    const list = trees.filter((e) => e.kind === kind);
    if (!list.length) continue;
    const mat = new THREE.ShaderMaterial({ uniforms: { map: { value: leafTexture(look, kind.length) }, sunDir: { value: sunDir } }, vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide });
    const mesh = new THREE.InstancedMesh(crownGeometry(kind, look), mat, list.length);
    list.forEach((e, i) => {
      const [x, y, z] = e.origin.split(/\s+/).map(Number), h = Number(e.height);
      q.setFromAxisAngle(up, (Number(e.angles.split(/\s+/)[1]) * Math.PI) / 180);
      mesh.setMatrixAt(i, m.compose(at.set(x, z, -y), q, size.set(h, h, h)));
      const k = 0.85 + r() * 0.3;
      mesh.setColorAt(i, tone.setRGB(k * (0.92 + r() * 0.2), k, k * (0.85 + r() * 0.2)));
    });
    mesh.computeBoundingSphere();
    group.add(mesh);
  }
  return group;
}
