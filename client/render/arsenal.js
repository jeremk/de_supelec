// New first-person models. All lengths are artistic, in view-camera units.
// Parts travel as rigid objects. Static detail is batched by finish.
import * as THREE from '/vendor/three.module.js';
import { workshop, iron, blue, oxide, bright, edge, black, rubber, red } from './view-geometry.js';
import { magazine } from './rifles.js';

const olive = [0x444732, 0, 'polymer'],
  sage = [0x626044, 0, 'polymer'],
  nylon = [0x30302b, 0, 'polymer'];
const charcoal = [0x292a28, 0.36],
  pewter = [0x676863, 0.45],
  slate = [0x414341, 0.4];
const brass = [0xa3854f, 0.58],
  amber = [0x6e5532, 0.18, 'polymer'];
const PI = Math.PI;
const prototypes = new Map();
const lensMaterial = new THREE.MeshStandardMaterial({ color: 0x17203b, metalness: 0.43, roughness: 0.22, envMapIntensity: 0.72 });

function part(builder, name) {
  const child = builder.build();
  child.name = name;
  return child;
}
function assemble(b, y, z, view, ...children) {
  const g = b.build();
  g.userData.muzzle = [0, y, z];
  // Rest pose: position and three Euler angles.
  if (view) g.userData.view = view;
  for (const child of children) if (child) g.add(child);
  return g;
}
function ring(b, m, y, z, r, thick = 0.075) {
  b.add(m, new THREE.TorusGeometry(r, thick, 5, 14).translate(0, y, z));
}
function sight(b, y, z, round = false) {
  b.box(blue, 0, y + 0.38, z, 0.45, 0.92, 0.39, 0.05);
  b.wheel(iron, 0, y + 0.59, z, 0.13, 0.72);
  if (round) ring(b, oxide, y + 1.089, z, 0.394);
  else for (const s of [-1, 1]) b.box(blue, s * 0.244, y + 1.063, z, 0.121, 0.591, 0.393, 0.024, 0, -0.16 * s);
  b.box(iron, 0, y + 0.986, z, 0.094, 0.496, 0.121);
  b.box(bright, 0, y + 1.199, z + 0.064, 0.092, 0.091, 0.012);
}
function aperture(b, y, z, w = 0.48) {
  b.box(slate, 0, y + 0.069, z, 1.08, 0.164, 1.047, 0.046);
  b.box(oxide, 0, y + 0.194, z, 0.746, 0.283, 0.716, 0.044);
  ring(b, iron, y + 0.492, z, 0.191, 0.093);
  for (const s of [-1, 1]) {
    b.profile(
      blue,
      s * w,
      0.131,
      [
        [z - 0.537, y + 0.109],
        [z - 0.176, y + 0.674],
        [z + 0.206, y + 0.674],
        [z + 0.46, y + 0.347],
        [z + 0.46, y + 0.106],
      ],
      0.024,
    );
    b.wheel(oxide, s * (w + 0.062), y + 0.342, z, 0.19, 0.12);
  }
  b.screw(-w - 0.151, y + 0.342, z, 0.12, true);
}
function ventedBarrel(b, y, tip, end, r = 0.225) {
  b.barrel(blue, y, (end + tip) / 2, r, end - tip);
  b.barrel(oxide, y, tip + 0.499, r + 0.098, 0.997);
  for (const d of [0.062, 0.812, 0.982, 1.276]) b.barrel(iron, y, tip + d, r + 0.122, 0.062);
  b.barrel(black, y, tip - 0.012, r * 0.907, 0.038);
  for (let i = 0; i < 8; i++) {
    const a = (PI * i) / 4;
    b.box(black, Math.sin(a) * (r + 0.09), y + Math.cos(a) * (r + 0.09), tip + 0.439, 0.105, 0.039, 0.514, 0, 0, -a);
  }
}
function handle(b, z = 1.851, material = rubber) {
  b.box(material, 0, 0.734, z, 0.912, 3.124, 1.229, 0.153, -0.252);
  b.box(oxide, 0, -0.791, z + 0.381, 0.963, 0.158, 1.264, 0.041, -0.057);
  b.box(oxide, 0, 1.285, z - 1.534, 0.428, 0.153, 2.14, 0.045);
  b.box(blue, 0, 1.854, z - 2.54, 0.441, 1.25, 0.152, 0.037, -0.124);
  b.box(iron, 0, 1.998, z - 1.433, 0.247, 0.896, 0.151, 0.053, 0.271);
  for (let i = 0; i < 7; i++) b.box(nylon, -0.453, 0.9 - i * 0.192, z - 0.041 + i * 0.049, 0.033, 0.054, 0.855, 0.012, -0.03);
  b.screw(-0.466, -0.51, z + 0.329, 0.137, true);
}
function stock(b, from, to, y = 3.1, m = nylon) {
  b.shell(
    m,
    [
      [from, y, 0.406, 0.515, 0.55],
      [from + 0.312, y, 0.536, 0.676],
      [from + 1.42, y - 0.12, 0.565, 0.762],
      [to - 0.443, y - 0.655, 0.693, 1.577],
      [to, y - 0.705, 0.677, 1.606, 0.69],
    ],
    0.71,
    10,
  );
  b.box(rubber, 0, y - 0.683, to, 1.384, 3.216, 0.362, 0.142);
  for (let i = 0; i < 12; i++) b.box(nylon, 0, y + 0.594 - i * 0.231, to + 0.181, 1.204, 0.088, 0.055, 0.019);
  b.box(oxide, 0, y - 1.837, to - 1.244, 0.597, 0.178, 0.513, 0.052, 0.241);
  b.wheel(iron, 0, y - 1.956, to - 1.245, 0.116, 0.621);
}
function lock(b, x, y, z, length = 2.25) {
  b.box(black, x, y, z, 0.082, 0.599, length, 0.048);
  b.box(iron, x - 0.047, y + 0.017, z - 0.081, 0.048, 0.439, length - 0.294, 0.038);
  b.box(edge, x - 0.069, y + 0.154, z - 0.064, 0.018, 0.049, length - 0.311);
  b.box(oxide, x - 0.078, y + 0.012, z + length / 2 - 0.465, 0.041, 0.399, 0.101);
}
function dial(b, x, y, z, r) {
  b.wheel(oxide, x, y, z, r, 0.23);
  b.wheel(iron, x - 0.121, y, z, r * 0.79, 0.06);
  for (let i = 0; i < 16; i++) {
    const a = (i * PI) / 8;
    b.box(i % 4 ? blue : edge, x, y + r * Math.cos(a), z + r * Math.sin(a), 0.197, 0.056, 0.061, 0, a);
  }
  b.screw(x - 0.168, y, z, r * 0.409, true);
}
function grooves(b, material, x, y, first, last, n, h, len, angle = 0) {
  for (let i = 0; i < n; i++) b.box(material, x, y, first + (i * (last - first)) / (n - 1), 0.072, h, len, 0.013, angle);
}
function rail(b, y, from, to) {
  b.box(charcoal, 0, y, 0.5 * (from + to), 0.895, 0.184, to - from, 0.023);
  const count = Math.floor((to - from) / 0.28);
  for (let i = 0; i < count; i++) b.box(iron, 0, y + 0.112, from + 0.14 + ((to - from) * i) / count, 0.963, 0.143, 0.181, 0.028);
}
function optic(b, base, y, start, end, r, finish = oxide, compact = false) {
  const length = end - start,
    mid = (start + end) / 2;
  const barrel = r * (compact ? 0.699 : 0.531);
  b.shell(
    finish,
    [
      [start, y, r * 1.082],
      [start + 0.131, y, r * 1.154],
      [start + length * 0.153, y, r * 1.154],
      [start + length * 0.287, y, barrel],
      [mid + length * 0.171, y, barrel],
      [end - 1.624, y, r * 0.945],
      [end - 0.541, y, r * 0.951],
    ],
    1,
    12,
  );
  for (const z of [mid - 0.147 * length, mid + 0.136 * length]) {
    b.box(slate, 0, (y + base) / 2, z, barrel * 1.978, y - base, 0.609, 0.039);
    b.barrel(blue, y, z, barrel + 0.173, 0.537);
    b.box(iron, 0, y - 0.048, z, barrel * 2 + 0.612, 0.151, 0.563, 0.029);
    b.screw(-barrel - 0.307, y - 0.05, z, 0.081);
  }
  b.barrel(black, y, start - 0.01, r * 0.94, 0.023);
  b.barrel(blue, y, start + 0.174, r * 1.192, 0.073);
  const knob = compact ? 0.252 : 0.411;
  dial(b, -barrel - 0.109, y, mid, knob);
  for (const [t, h, s] of [
    [0, 0.35, 0.9],
    [0.2, 0.18, 1.083],
    [0.313, 0.08, 0.937],
  ])
    b.add(t === 0 ? oxide : slate, new THREE.CylinderGeometry(s * knob, s * knob, h, 14).translate(0, y + barrel + t, mid));
  for (let i = 0; i < 24; i++) {
    const a = (i * PI) / 12;
    b.box(
      i % 6 ? charcoal : pewter,
      r * 0.967 * Math.sin(a),
      y + r * 0.967 * Math.cos(a),
      end - 1.038,
      0.095,
      0.059,
      0.579,
      0,
      0,
      -a,
    );
  }
  // Faceted hood around recessed, coated glass.
  for (let i = 0; i < 10; i++) {
    const a = ((i + 0.5) * PI) / 5;
    b.box(finish, r * 0.879 * Math.sin(a), y + r * 0.879 * Math.cos(a), end - 0.351, 0.627 * r, r * 0.184, 0.728, 0.027, 0, -a);
    b.box(rubber, r * 0.815 * Math.sin(a), y + r * 0.815 * Math.cos(a), end - 0.354, 0.57 * r, 0.126 * r, 0.658, 0.013, 0, -a);
  }
  const lens = new THREE.Mesh(
    new THREE.SphereGeometry(1, 18, 10).scale(r * 0.792, r * 0.792, 0.109).translate(0, y, end - 0.43),
    lensMaterial,
  );
  return lens;
}
function clip(x, y, z, w, h, d, curve = false) {
  const mag = magazine(curve);
  mag.position.set(x, y, z);
  mag.scale.set(w, h, d);
  return mag;
}

// Low, stepped slides for the compact pistols. The paired pistols have an open top.
function pistol(id) {
  const pair = id === 'elite',
    compact = id === 'p228',
    w = pair ? 0.596 : compact ? 0.611 : 0.555;
  const z = pair ? -6.511 : compact ? -4.895 : -6.017,
    end = compact ? 1.724 : 1.886;
  const h = compact ? 3.27 : pair ? 3.104 : 2.983;
  const b = workshop(),
    s = workshop(),
    frame = compact ? slate : pair ? charcoal : olive;
  const finish = pair ? pewter : compact ? charcoal : blue;
  b.profile(
    frame,
    0,
    w * 1.846,
    [
      [z + 0.256, 1.882],
      [z + 0.296, 1.502],
      [-2.28, 1.324],
      [-0.396, 1.21],
      [0.22, -1.778],
      [2.251, -1.728],
      [end - 0.363, 1.276],
      [end + 0.344, 1.529],
      [end + 0.282, 1.911],
    ],
    0.046,
  );
  b.box(pair ? red : rubber, 0, -0.058, 0.909, w * 2.045, 3.456, 1.839, 0.236, -0.228);
  b.box(oxide, 0, -1.823, 1.297, w * 2.102, 0.177, 2.074, 0.067);
  b.box(frame, 0, 0.31, -1.171, 0.563, 0.161, 2.206, 0.075);
  b.box(frame, 0, 0.86, -2.238, 0.556, 1.143, 0.206, 0.06, -0.142);
  b.box(oxide, 0, 1.008, -1.129, 0.264, 0.784, 0.152, 0.033, 0.287);
  b.barrel(pair ? bright : iron, h - 0.389, z * 0.5, 0.325, -z + 0.141);
  b.barrel(black, h - 0.389, z - 0.078, 0.213, 0.031);
  const mid = (end + z) / 2;
  b.box(black, 0, 1.942, mid, w * 1.886, 0.095, end - z - 0.47);
  for (const x of [-1, 1]) {
    b.screw(x * w * 1.024, 0.784, 0.798, 0.108, true);
    b.screw(x * w * 1.024, -1.157, 1.222, 0.108, true);
    // Shallow grip checkering catches the edge light at grazing angles.
    for (let i = 0; i < 14; i++) {
      const y = 0.46 - i * 0.096;
      b.box(pair ? red : nylon, x * w * 1.023, y, 0.91 - (y + 0.055) * 0.229, 0.023, 0.041, 1.387, 0.009, -0.05);
    }
    b.box(oxide, x * w, 1.653, -0.411, 0.122, 0.179, 1.381, 0.024);
    b.wheel(iron, x * w, 1.638, -1.679, 0.152, 0.122);
  }
  if (pair) {
    s.box(iron, 0, 2.193, mid, 2 * w, 0.439, end - z, 0.071);
    for (const sign of [-1, 1])
      s.profile(
        finish,
        sign * (w - 0.117),
        0.237,
        [
          [z, 2.232],
          [z, 2.894],
          [z + 0.598, 2.894],
          [z + 0.843, 2.59],
          [-1.761, 2.59],
          [-1.367, 3.072],
          [1.463, 3.072],
          [end, 2.745],
          [end, 2.28],
        ],
        0.029,
      );
    s.box(finish, 0, h - 0.447, z + 0.264, w * 1.882, 0.849, 0.563, 0.076);
    s.box(finish, 0, h - 0.367, 0.377, 0.879, 0.744, 2.851, 0.105);
    s.barrel(oxide, h - 0.383, z - 0.037, 0.384, 0.061);
    b.box(oxide, 0, 2.027, end + 0.156, 0.306, 0.738, 0.301, 0.063, -0.64);
  } else {
    s.profile(
      finish,
      0,
      2 * w,
      [
        [z, 2.021],
        [z + 0.058, h - 0.428],
        [z + 0.488, h - 0.19],
        [end - 0.313, h - 0.084],
        [end, h - 0.409],
        [end, 2.062],
      ],
      0.063,
    );
    s.shell(
      compact ? blue : slate,
      [
        [z, h - 0.418, w * 0.657, 0.251],
        [z + 0.374, h - 0.391, w * 0.894, 0.343],
        [end - 0.406, h - 0.371, w * 0.97, 0.397],
        [end, h - 0.439, w * 0.879, 0.277],
      ],
      compact ? 0.683 : 0.437,
      8,
    );
    s.box(black, 0, h - 0.016, -1.276, 0.776, 0.066, 1.526, 0.027);
    s.box(compact ? iron : oxide, 0, h + 0.017, -1.329, 0.674, 0.039, 1.349, 0.016);
    lock(s, -w, h - 0.464, -1.334, 1.391);
    if (compact) {
      b.wheel(blue, -w, 1.746, 0.413, 0.213, 0.191);
      b.box(black, -w - 0.079, 1.672, 0.717, 0.166, 0.201, 0.815, 0.035, 0.132);
      b.box(blue, 0, 2.343, end + 0.186, 0.353, 0.972, 0.291, 0.053, -0.481);
      for (let j = 0; j < 5; j++) b.box(pewter, 0, 2.494 + j * 0.075, end + 0.256 - j * 0.039, 0.314, 0.038, 0.077);
    } else {
      grooves(s, oxide, -w, 2.428, z + 0.659, z + 1.844, 6, 0.544, 0.091, 0.339);
      s.box(nylon, 0, 2.403, end, 0.697, 0.73, 0.154, 0.133);
      for (let i = 0; i < 5; i++) s.box(black, 0, 2.149 + i * 0.117, end + 0.08, 0.515, 0.052, 0.023);
      b.box(sage, -0.563, 1.72, -1.059, 0.194, 0.229, 0.719, 0.071);
    }
  }
  grooves(s, oxide, -w - 0.012, 2.407, 0.425, end - 0.216, compact ? 11 : 8, 0.771, 0.064, compact ? 0 : 0.258);
  s.box(black, 0, h + 0.081, z + 0.361, 0.151, 0.253, 0.382, 0.027);
  s.box(oxide, 0, h - 0.016, end - 0.434, 1.007, 0.207, 0.503, 0.043);
  for (const sign of [-1, 1]) {
    s.box(black, sign * 0.327, h + 0.122, end - 0.352, 0.277, 0.3, 0.432, 0.036);
    s.barrel([0xbeb99a, 0], h + 0.17, end - 0.133, 0.041, 0.025, sign * 0.294);
  }
  return assemble(b, h - 0.389, z - 0.105, null, part(s, 'slide'));
}

function shotgun(id) {
  const auto = id === 'xm1014',
    b = workshop(),
    p = workshop();
  const tip = auto ? -14.572 : -16.681,
    y = 3.046;
  stock(b, 2.638, 8.885, 2.768, auto ? nylon : rubber);
  handle(b);
  b.barrel(blue, y, (tip - 2.6) / 2, 0.383, -tip - 2.6);
  b.barrel(black, y, tip - 0.024, 0.288, 0.053);
  b.barrel(iron, y, tip + 0.139, 0.411, 0.269);
  b.barrel(oxide, y - 0.759, (tip + 0.087) / 2, 0.321, -tip - 4.067);
  b.barrel(iron, y - 0.759, tip + 2.146, 0.397, 0.514);
  for (const i of [1.964, 2.071, 2.182, 2.294]) b.barrel(blue, y - 0.759, tip + i, 0.419, 0.055);
  b.box(blue, 0, 2.711, tip + 3.095, 0.87, 1.608, 0.565, 0.223);
  b.screw(-0.438, 2.711, tip + 3.095, 0.126, true);
  b.profile(
    auto ? slate : charcoal,
    0,
    1.289,
    [
      [-3.423, 3.371],
      [2.43, 3.421],
      [3.308, 2.91],
      [3.483, 2.152],
      [2.202, 1.95],
      [-3.432, 1.9],
    ],
    0.084,
  );
  b.shell(
    auto ? slate : blue,
    [
      [-3.418, 3.097, 0.533, 0.476],
      [-3.105, 3.112, 0.653, 0.541],
      [2.113, 3.11, 0.653, 0.541],
      [2.662, 3.052, 0.611, 0.434],
      [3.521, 2.608, 0.462, 0.451],
    ],
    0.63,
    10,
  );
  b.box(black, -0.654, 2.273, 0.044, 0.069, 0.084, 5.669, 0.02);
  lock(b, -0.662, 2.985, -1.406, 2.916);
  const bolt = workshop();
  bolt.barrel(pewter, 3.038, -1.54, 0.327, 2.476, -0.436);
  bolt.wheel(oxide, -0.874, 2.955, -1.982, 0.113, 0.426);
  bolt.wheel(iron, -1.145, 2.955, -1.982, 0.161, 0.234);
  for (const z of [-3.067, 0.535, 2.614]) b.screw(-0.666, 2.519, z, 0.091);
  const front = auto ? -9.489 : -10.492;
  p.shell(
    auto ? nylon : rubber,
    [
      [front, 2.503, 0.536, 0.643],
      [front + 0.33, 2.506, 0.644, 0.749],
      [-5.063, 2.457, 0.695, 0.746],
      [-4.703, 2.5, 0.554, 0.663],
    ],
    0.715,
  );
  if (auto) {
    rail(b, 3.678, -2.78, 1.578);
    aperture(b, 3.739, 1.97);
    sight(b, 3.142, tip + 1.539);
    for (const s of [-1, 1]) grooves(p, oxide, 0.633 * s, 2.541, -8.948, -5.244, 8, 0.527, 0.136, -0.504);
  } else {
    for (let i = 0; i < 15; i++) p.barrel(nylon, 2.482, front + 0.501 + i * 0.347, 0.774, 0.175);
    b.box(iron, 0, 3.471, -8.487, 0.287, 0.103, 15.823, 0.029);
    for (let i = 0; i < 13; i++) b.box(oxide, 0, 3.412, -14.654 + i * 0.883, 0.236, 0.162, 0.272);
    b.box(oxide, 0, 3.627, tip + 0.665, 0.136, 0.271, 0.361, 0.025);
    b.barrel([0x9a3620, 0.08], 3.72, tip + 0.799, 0.057, 0.238);
    b.box(oxide, 0, 3.634, 1.774, 0.326, 0.096, 1.153, 0.031);
  }
  return assemble(b, y, tip, [6.313, -6.947, -9.6, 0.028, 0.239, -0.027], part(p, 'foregrip'), part(bolt, 'bolt'));
}

// Short submachine guns. A wraparound wire stock, an integral shroud,
// a slab-sided polymer receiver and a top magazine each have their own outline.
function machinePistol(id) {
  const mac = id === 'mac10',
    b = workshop(),
    y = 3.288;
  handle(b, 0.61);
  const end = mac ? 2.283 : 2.477,
    front = mac ? -4.198 : -5.108;
  if (mac) {
    ventedBarrel(b, y, -5.911, front + 0.052, 0.291);
    b.box(slate, 0, 3.151, -0.947, 1.581, 1.463, 6.53, 0.078);
    b.box(blue, 0, 2.284, -0.742, 1.641, 0.548, 6.231, 0.103);
    b.box(oxide, 0, 3.91, -0.821, 1.298, 0.099, 5.864, 0.041);
    b.box(black, 0, 3.977, -1.092, 0.376, 0.045, 4.683, 0.015);
    const bolt = workshop();
    for (const [h, r] of [
      [4.01, 0.21],
      [4.12, 0.282],
      [4.271, 0.316],
    ]) {
      bolt.add(oxide, new THREE.CylinderGeometry(r, r, 0.156, 10).translate(0, h, -2.23));
    }
    bolt.box(black, 0, 4.357, -2.23, 0.135, 0.026, 0.596);
    for (const s of [-1, 1]) {
      b.barrel(iron, 2.483, -0.349, 0.091, 6.408, s * 0.888);
      b.box(blue, s * 0.87, 2.509, 1.481, 0.216, 0.471, 0.673, 0.054);
      b.box(iron, s * 0.837, 2.981, end + 0.321, 0.214, 1.119, 0.224, 0.064, 0.286);
      b.box(blue, s * 0.434, 4.107, 1.838, 0.13, 0.668, 0.494, 0.046);
    }
    b.wheel(iron, 0, 3.486, end + 0.482, 0.119, 1.866);
    b.box(oxide, 0, 3.396, end, 1.237, 0.864, 0.346, 0.024);
    b.box(iron, 0, 3.244, end + 0.17, 0.846, 0.182, 0.089);
    b.box(oxide, 0, 4.008, 1.889, 0.613, 0.288, 0.185);
    ring(b, oxide, 4.247, 1.897, 0.161);
    b.box(blue, 0, 4.124, -3.826, 0.176, 0.546, 0.224);
    lock(b, -0.794, 3.316, -1.217, 2.21);
    for (const [h, z] of [
      [3.52, -3.742],
      [3.233, 1.888],
      [2.608, -2.615],
    ])
      b.screw(-0.794, h, z, 0.119, true);
    b.box(rubber, 0, 1.682, -3.684, 0.613, 1.976, 0.548, 0.144, -0.111);
    ring(b, oxide, 1.824, -4.205, 0.224);
    return assemble(
      b,
      y,
      -5.911,
      [5.203, -6.69, -9.538, 0.042, 0.401, -0.047],
      clip(0, 0.422, 0.735, 0.775, 1.032, 0.656),
      part(bolt, 'bolt'),
    );
  }
  b.shell(
    nylon,
    [
      [front, 3.034, 0.61, 0.664],
      [front + 0.38, 3.057, 0.728, 0.898],
      [1.993, 3.016, 0.744, 0.951],
      [end, 2.974, 0.634, 0.781],
    ],
    0.39,
    12,
  );
  b.box(rubber, 0, 2.207, -1.228, 1.442, 0.573, 7.263, 0.165);
  b.box(blue, 0, 3.894, -1.319, 1.093, 0.244, 7.035, 0.068);
  b.barrel(oxide, y, -7.496, 0.668, 5.203);
  for (const z of [-9.968, -9.752, -6.159, -5.82, -5.57]) b.barrel(slate, y, z, 0.691, 0.091);
  b.barrel(black, y, -10.109, 0.29, 0.049);
  b.box(rubber, 0, 1.27, -3.916, 0.852, 2.857, 1.075, 0.231, -0.167);
  b.box(oxide, 0, 0.124, -3.743, 0.996, 0.29, 1.231, 0.094);
  aperture(b, 3.956, 1.47, 0.454);
  b.box(oxide, 0, 4.199, -4.61, 0.192, 0.522, 0.335);
  lock(b, -0.746, 3.292, -0.886, 1.657);
  grooves(b, black, -0.695, 3.273, -4.389, -2.464, 6, 0.396, 0.13, 0.226);
  for (const z of [-4.592, -2.184, 1.716]) b.screw(-0.735, 2.69, z, 0.127);
  b.wheel(blue, -0.769, 2.617, 0.395, 0.239, 0.147);
  b.box(oxide, -0.844, 2.524, 0.727, 0.189, 0.195, 0.785, 0.043, 0.24);
  b.box(oxide, 0, 3.389, 2.531, 1.744, 0.308, 0.428, 0.047);
  return assemble(b, y, -10.109, [5.123, -6.932, -9.379, 0.006, 0.311, -0.024], clip(0, 0.44, 0.702, 0.744, 1.192, 0.658));
}

function ump() {
  const b = workshop();
  handle(b);
  ventedBarrel(b, 3.188, -10.8, -7.583, 0.308);
  b.profile(
    nylon,
    0,
    1.391,
    [
      [-8.212, 3.711],
      [-7.571, 4.142],
      [2.364, 4.093],
      [2.798, 3.648],
      [2.867, 2.213],
      [1.928, 1.853],
      [-2.747, 1.853],
      [-3.45, 2.352],
      [-7.982, 2.352],
    ],
    0.086,
  );
  b.box(blue, 0, 1.853, -2.318, 1.351, 1.06, 1.712, 0.089, 0.082);
  b.box(rubber, 0, 1.382, -2.333, 1.41, 0.172, 1.83, 0.036, 0.091);
  rail(b, 4.153, -4.5, 1.419);
  aperture(b, 4.127, 1.928);
  sight(b, 3.181, -7.631, true);
  b.barrel(oxide, 3.819, -5.939, 0.329, 3.228);
  b.wheel(iron, -0.643, 3.816, -6.496, 0.115, 0.719);
  b.box(rubber, -0.892, 3.911, -6.627, 0.383, 0.416, 0.578, 0.084, -0.294);
  b.box(slate, -0.713, 2.963, -5.681, 0.181, 0.552, 3.611, 0.046);
  grooves(b, oxide, -0.818, 2.971, -7.266, -4.227, 9, 0.657, 0.211);
  b.box(black, -0.696, 3.564, -5.763, 0.066, 0.196, 3.479);
  lock(b, -0.699, 3.548, -1.851, 2.617);
  b.box(oxide, -0.703, 2.886, -0.17, 0.093, 0.071, 4.881);
  for (const z of [-3.491, -0.377, 1.967]) b.screw(-0.706, 2.586, z, 0.116);
  dial(b, -0.754, 2.37, 1.037, 0.271);
  b.box(oxide, -0.924, 2.297, 1.436, 0.178, 0.201, 0.757, 0.039, 0.258);
  b.box(oxide, 0, 3.031, 2.756, 1.543, 1.788, 0.649, 0.164);
  b.box(rubber, 0, 3.342, 5.268, 1.038, 0.92, 5.428, 0.192);
  b.box(nylon, 0, 1.635, 5.284, 0.767, 0.556, 5.148, 0.118, 0.399);
  b.box(rubber, 0, 2.138, 7.936, 1.071, 3.626, 0.558, 0.138);
  return assemble(b, 3.188, -10.8, [5.891, -7.532, -9.701, 0.054, 0.306, -0.051], clip(0, 1.478, -2.335, 0.896, 1.292, 0.752));
}

function p90() {
  const b = workshop();
  ventedBarrel(b, 3.327, -9.05, -7.661, 0.328);
  b.shell(
    nylon,
    [
      [-7.976, 3.209, 0.579, 0.525],
      [-7.547, 3.128, 0.894, 0.817],
      [-4.363, 2.985, 0.968, 0.966],
      [1.124, 2.937, 0.962, 1.048],
      [3.66, 2.428, 1.046, 1.532],
      [5.87, 2.353, 0.95, 1.624],
    ],
    0.57,
    10,
  );
  b.profile(
    nylon,
    0,
    1.307,
    [
      [-6.488, 2.658],
      [-6.114, 1.107],
      [-5.641, 0.634],
      [-0.676, 0.134],
      [2.027, -0.752],
      [5.943, -0.774],
      [5.943, 1.207],
      [3.599, 1.44],
      [2.239, 0.193],
      [0.507, 0.829],
      [-4.49, 1.277],
      [-4.637, 2.583],
    ],
    0.121,
  );
  b.box(rubber, 0, 2.051, 5.812, 1.974, 4.991, 0.552, 0.286);
  handle(b, 0.586);
  b.box(oxide, 0, 3.461, -3.613, 1.764, 0.656, 7.878, 0.11);
  b.box(blue, -0.936, 3.654, -4.326, 0.167, 0.403, 4.825, 0.052);
  b.box(black, -1.038, 3.643, -4.342, 0.062, 0.17, 4.471, 0.04);
  b.box(iron, -1.164, 3.645, -5.323, 0.465, 0.364, 0.887, 0.071);
  for (const z of [-6.953, -2.204, 0.744, 2.299, 4.104]) b.screw(-0.946, 2.857, z, 0.129, true);
  for (const x of [-0.812, 0.812]) {
    b.profile(
      charcoal,
      x,
      0.276,
      [
        [-7.538, 3.576],
        [-7.375, 4.769],
        [-6.461, 5.766],
        [-3.093, 5.657],
        [-2.363, 3.721],
        [-3.017, 3.719],
        [-3.52, 5.13],
        [-6.053, 5.163],
        [-6.839, 3.596],
      ],
      0.057,
    );
    b.box(slate, x, 5.745, -4.672, 0.309, 0.281, 3.549, 0.044);
  }
  b.box(blue, 0, 5.155, -4.918, 1.881, 0.231, 3.013, 0.052);
  b.box(oxide, 0, 5.584, -4.848, 1.296, 0.927, 3.186, 0.167);
  b.box(black, 0, 5.61, -3.203, 1.202, 0.816, 0.131, 0.104);
  b.barrel([0x263244, 0.604], 5.631, -3.11, 0.299, 0.115);
  b.barrel([0xa2512b, 0.281], 5.647, -3.045, 0.036, 0.016);
  // Long amber cassette and brass seen between the translucent ribs.
  const mag = workshop();
  mag.box(amber, 0, 4.144, -0.83, 1.454, 0.624, 8.514, 0.082);
  for (let i = 0; i < 24; i++) mag.wheel(i % 4 ? brass : amber, 0, 4.211, -4.797 + i * 0.303, 0.133, 1.49);
  mag.box([0x735637, 0.271], 0, 4.408, -0.972, 1.269, 0.122, 7.483, 0.046);
  for (const x of [-0.65, 0.65]) mag.box(amber, x, 4.459, -0.813, 0.111, 0.097, 8.311, 0.024);
  for (const z of [-4.804, -3.681, -0.764, 1.796, 3.246]) mag.box(oxide, 0, 4.206, z, 1.615, 0.739, 0.172, 0.043);
  mag.box(black, 0, 4.117, 3.543, 1.723, 0.83, 0.727, 0.125);
  return assemble(b, 3.327, -9.05, [6.526, -7.658, -10.248, -0.014, 0.361, -0.087], part(mag, 'cassette'));
}

// Service rifles. Keep the high carry bridge and the narrow integral optic
// separate from the stock so the windows read clearly in silhouette.
function bullpup(id) {
  const aug = id === 'aug',
    b = workshop(),
    body = aug ? olive : nylon,
    y = 3.325;
  const tip = aug ? -12.825 : -13.77;
  ventedBarrel(b, y, tip, -5.173, 0.24);
  b.barrel(oxide, y, -8.742, 0.386, 0.889);
  b.barrel(slate, y, -9.173, 0.448, 0.138);
  if (!aug) for (let i = 0; i < 8; i++) b.barrel(iron, y, -10.695 + 0.243 * i, 0.305, 0.117);
  b.shell(
    body,
    [
      [-6.147, 3.124, 0.59, 0.511],
      [-5.633, 3.067, 0.722, 0.817],
      [-2.423, 2.994, 0.779, 0.926],
      [0.331, 2.847, 0.882, 1.04],
      [2.378, 2.588, 0.843, 1.363],
      [5.28, 2.436, 0.795, 1.597],
      [7.112, 2.179, 0.792, 1.931],
    ],
    aug ? 0.76 : 0.457,
    12,
  );
  b.box(rubber, 0, 2.205, 7.23, 1.585, 3.956, 0.518, 0.192);
  handle(b, 0.051, body);
  b.box(body, 0, 1.192, 3.573, 1.446, 1.042, 2.56, 0.088);
  b.box(oxide, 0, 0.749, 3.561, 1.507, 0.208, 2.597, 0.042);
  const mag = clip(0, 0.956, 3.527, 1.044, 0.976, 1.095);
  lock(b, -0.854, 3.128, 2.974, 2.49);
  b.box(oxide, -0.764, 2.824, -2.083, 0.077, 0.078, 4.413);
  for (const z of [-4.477, -1.655, 0.568, 1.473, 4.232]) b.screw(-0.783, 2.815, z, 0.124, true);
  let glass;
  if (aug) {
    b.profile(
      olive,
      0,
      0.653,
      [
        [-2.916, 2.496],
        [-2.625, 0.031],
        [-2.167, -0.603],
        [0.033, -0.762],
        [0.014, -0.375],
        [-1.937, -0.159],
        [-2.144, 0.174],
        [-2.415, 2.368],
      ],
      0.068,
    );
    b.box(sage, 0, 1.45, -5.188, 0.963, 2.662, 0.994, 0.182, -0.251);
    b.box(olive, 0, 0.218, -4.899, 1.08, 0.332, 1.153, 0.127, -0.233);
    b.shell(
      slate,
      [
        [-8.23, y, 0.394, 0.547],
        [-7.841, y, 0.567, 0.679],
        [-1.742, y, 0.655, 0.835],
        [-1.554, y, 0.571, 0.774],
      ],
      0.62,
      10,
    );
    b.box(black, -0.628, 3.591, -4.649, 0.112, 0.296, 4.835, 0.033);
    b.box(blue, -1.031, 3.834, -6.493, 0.955, 0.388, 0.903, 0.097, 0, 0.374);
    for (const z of [-5.932, -1.775])
      b.profile(
        slate,
        0,
        0.624,
        [
          [z - 0.569, 3.787],
          [z - 0.08, 5.364],
          [z + 0.69, 5.374],
          [z + 0.227, 3.774],
        ],
        0.058,
      );
    b.barrel(slate, 5.286, -3.447, 0.48, 6.177);
    b.barrel(iron, 5.286, -6.255, 0.571, 0.737);
    b.box(blue, 0, 5.755, -3.312, 0.276, 0.177, 6.121, 0.027);
    b.box(oxide, 0, 5.984, -5.937, 0.129, 0.344, 0.302, 0.036);
    dial(b, -0.464, 5.262, -1.39, 0.311);
    b.barrel(oxide, 5.286, -0.071, 0.553, 0.848);
    ring(b, blue, 5.286, 0.379, 0.459, 0.092);
    glass = new THREE.Mesh(
      new THREE.SphereGeometry(1, 14, 10).scale(0.375, 0.375, 0.058).translate(0, 5.286, 0.341),
      lensMaterial,
    );
  } else {
    b.shell(
      charcoal,
      [
        [-8.067, 3.236, 0.667, 0.796],
        [-7.689, 3.192, 0.764, 0.917],
        [-2.697, 3.06, 0.786, 0.949],
      ],
      0.533,
      10,
    );
    for (const x of [-0.416, 0.416]) {
      b.profile(
        blue,
        x,
        0.204,
        [
          [-7.812, 3.662],
          [-7.175, 5.856],
          [-6.676, 6.206],
          [1.271, 6.154],
          [2.189, 5.671],
          [2.727, 3.643],
          [1.667, 3.532],
          [1.078, 5.394],
          [-6.296, 5.436],
          [-6.864, 3.683],
        ],
        0.061,
      );
      b.box(iron, x, 6.187, -2.846, 0.248, 0.129, 7.876, 0.023);
      b.barrel(oxide, 4.438, -4.531, 0.089, 5.978, x * 1.902);
    }
    b.box(charcoal, 0, 5.546, -2.748, 0.919, 0.28, 8.118, 0.051);
    b.box(oxide, 0, 5.633, 1.376, 1.071, 0.68, 0.852, 0.052);
    b.box(black, 0, 4.813, 1.862, 1.156, 1.784, 0.74, 0.066, -0.212);
    b.box(blue, 0, 6.026, -6.862, 0.176, 0.781, 0.157);
    ring(b, oxide, 6.243, 1.337, 0.178, 0.085);
    dial(b, -0.584, 5.578, 1.264, 0.238);
    b.box(slate, 0, 4.339, -2.317, 0.351, 0.76, 0.822, 0.035);
    b.box(black, 0, 4.748, -2.489, 1.169, 0.221, 0.752, 0.082);
    grooves(b, black, -0.759, 3.232, -7.568, -4.659, 10, 0.521, 0.125, -0.164);
    b.box(nylon, 0, 3.752, 4.728, 1.647, 0.68, 3.66, 0.142);
  }
  return assemble(
    b,
    y,
    tip,
    aug ? [6.139, -7.682, -9.383, 0.055, 0.269, -0.054] : [6.281, -7.882, -9.661, 0.073, 0.306, -0.056],
    mag,
    glass,
  );
}

function galil() {
  const b = workshop(),
    y = 3.39;
  ventedBarrel(b, y, -14.577, -7.667);
  b.barrel(iron, 3.902, -8.619, 0.22, 3.644);
  b.box(blue, 0, 3.665, -10.494, 0.571, 0.856, 0.452, 0.04, -0.326);
  sight(b, 3.846, -10.464, true);
  b.barrel(oxide, y, -10.527, 0.338, 1.023);
  b.box(slate, 0, 2.998, -0.506, 1.352, 1.793, 6.855, 0.067);
  b.shell(
    blue,
    [
      [-3.642, 3.875, 0.552, 0.548],
      [-3.421, 3.897, 0.678, 0.684],
      [2.364, 3.897, 0.678, 0.684],
      [2.89, 3.729, 0.626, 0.571],
    ],
    0.578,
    10,
  );
  b.box(oxide, -0.693, 3.357, -0.558, 0.067, 0.168, 6.712);
  b.box(iron, -0.712, 3.285, -0.5, 0.036, 0.061, 6.478);
  lock(b, -0.699, 3.734, -1.699, 3.066);
  const bolt = workshop();
  bolt.wheel(iron, -0.966, 3.707, -2.493, 0.124, 0.643);
  bolt.add(iron, new THREE.CylinderGeometry(0.107, 0.117, 0.695, 8).translate(-1.215, 4.032, -2.493));
  bolt.add(oxide, new THREE.CylinderGeometry(0.198, 0.197, 0.279, 10).translate(-1.215, 4.42, -2.493));
  for (let i = 0; i < 4; i++) b.barrel(charcoal, 3.938, -2.589 + 1.393 * i, 0.678, 0.075);
  b.profile(
    oxide,
    -0.724,
    0.097,
    [
      [-2.241, 2.76],
      [1.7, 3.149],
      [2.159, 3.082],
      [2.315, 2.627],
      [-2.271, 2.593],
    ],
    0.031,
  );
  for (const [h, z] of [
    [3.06, -3.528],
    [2.516, -3.491],
    [2.616, -0.521],
    [2.848, 1.731],
    [3.233, 2.628],
  ])
    b.screw(-0.712, h, z, 0.092);
  b.shell(
    nylon,
    [
      [-9.597, 3.288, 0.629, 0.816],
      [-9.251, 3.331, 0.729, 0.983],
      [-4.128, 3.242, 0.802, 0.998],
      [-3.617, 3.25, 0.691, 0.956],
    ],
    0.523,
    10,
  );
  for (const x of [-0.73, 0.73]) {
    grooves(b, black, x, 3.799, -8.996, -4.304, 6, 0.272, 0.565);
    b.box(blue, x, 3.063, -6.644, 0.19, 0.131, 5.216, 0.035);
    b.box(oxide, x, 2.785, -6.644, 0.16, 0.088, 5.216, 0.035);
  }
  b.box(blue, 0, 3.332, -9.42, 1.48, 1.876, 0.276, 0.131);
  b.box(blue, 0, 2.145, -1.882, 1.341, 0.332, 2.291, 0.068);
  aperture(b, 4.495, 1.821);
  handle(b);
  b.box(oxide, 0, 3.12, 3, 1.459, 1.899, 0.708, 0.166);
  b.barrel(blue, 3.496, 5.993, 0.339, 5.888);
  b.box(iron, 0, 1.82, 5.926, 0.495, 0.536, 6.154, 0.077, 0.261);
  b.box(rubber, 0, 2.364, 8.821, 0.772, 3.077, 0.56, 0.123);
  return assemble(
    b,
    y,
    -14.577,
    [6.552, -7.426, -9.382, 0.033, 0.322, -0.047],
    clip(0, 2.147, -1.941, 1.016, 1.142, 1.029, true),
    part(bolt, 'bolt'),
  );
}

function sig(id) {
  const long = id === 'sg550',
    b = workshop(),
    y = 3.297,
    tip = long ? -17.638 : -11.277;
  const front = long ? -11.719 : -7.822,
    mid = (front - 3.154) / 2;
  ventedBarrel(b, y, tip, front + 0.46, 0.248);
  b.barrel(oxide, y, front - 0.246, 0.315, 1.361);
  b.box(slate, 0, 3.659, front - 0.216, 0.69, 1.039, 0.646, 0.057);
  sight(b, 3.508, front - 0.132, true);
  b.shell(
    long ? olive : nylon,
    [
      [front, 3.213, 0.634, 0.782],
      [front + 0.171, 3.183, 0.696, 0.878],
      [-3.561, 3.22, 0.774, 0.949],
      [-3.126, 3.266, 0.679, 0.848],
    ],
    0.624,
    10,
  );
  for (const s of [-1, 1]) {
    b.box(charcoal, s * 0.714, 3.161, mid, 0.137, 0.098, -front - 3.486, 0.023);
    grooves(b, oxide, s * 0.671, 3.738, front + 0.558, -3.819, long ? 10 : 6, 0.239, 0.442);
    grooves(b, long ? sage : slate, s * 0.729, 2.887, front + 0.472, -3.733, long ? 13 : 7, 0.5, 0.109);
    if (long) b.barrel(blue, 2.786, -8.356, 0.087, 6.82, s * 0.798);
  }
  b.box(slate, 0, 2.781, -0.056, 1.338, 1.363, 6.654, 0.078);
  b.box(oxide, 0, 3.238, -0.014, 1.427, 0.097, 6.532);
  b.shell(
    iron,
    [
      [-3.532, 3.629, 0.508, 0.547],
      [-3.034, 3.629, 0.668, 0.721],
      [2.953, 3.629, 0.668, 0.721],
      [3.49, 3.553, 0.541, 0.646],
    ],
    0.537,
    10,
  );
  b.box(blue, 0, 2.132, -1.933, 1.364, 0.692, 2.325, 0.067);
  lock(b, -0.679, 3.722, -1.286, 2.671);
  b.box(black, -0.697, 3.648, 1.291, 0.114, 0.239, 2.537, 0.064);
  const bolt = workshop();
  bolt.wheel(blue, -0.981, 3.676, -0.08, 0.141, 0.698);
  bolt.box(rubber, -1.297, 3.676, -0.068, 0.241, 0.397, 0.621, 0.115);
  b.box(blue, -0.679, 2.736, -1.264, 0.088, 0.259, 2.447, 0.051);
  for (const z of [-3.099, -0.445, 1.376, 2.772]) b.screw(-0.689, 2.622, z, 0.133, true);
  b.wheel(blue, -0.698, 2.439, 0.527, 0.226, 0.14);
  b.box(oxide, -0.788, 2.467, 0.884, 0.127, 0.19, 0.943, 0.042, -0.159);
  b.box(oxide, 0, 4.336, -0.662, 1.091, 0.229, 5.203, 0.068);
  const lens = long ? optic(b, 4.332, 5.496, -7.161, 2.616, 0.947) : optic(b, 4.328, 5.28, -4.657, 0.532, 0.719, blue, true);
  if (!long) aperture(b, 4.293, 2.361);
  handle(b, 1.853, long ? olive : rubber);
  b.box(blue, 0, 3.156, 3.413, 1.471, 1.854, 0.414, 0.091);
  if (long) stock(b, 3.381, 9.12, 3.456, olive);
  else {
    b.barrel(nylon, 3.512, 5.988, 0.481, 5.229);
    b.box(nylon, 0, 1.897, 6.118, 0.779, 0.538, 5.348, 0.086, 0.271);
    b.box(rubber, 0, 2.183, 8.632, 0.947, 3.763, 0.429, 0.109);
  }
  return assemble(
    b,
    y,
    tip,
    long ? [6.449, -7.898, -10.144, 0.017, 0.188, -0.054] : [6.129, -7.699, -9.498, 0.031, 0.288, -0.028],
    clip(0, 1.963, -1.974, 1.01, long ? 0.777 : 1.074, 1.076),
    part(bolt, 'bolt'),
    lens,
  );
}

function marksman(id) {
  const scout = id === 'scout',
    b = workshop(),
    y = 3.032,
    tip = scout ? -16.814 : -17.451;
  ventedBarrel(b, y, tip, -7.984, scout ? 0.219 : 0.264);
  const bolt = workshop();
  let mag;
  if (scout) {
    // Long wedge, wide integral bipod panels, short forward optic.
    b.profile(
      nylon,
      0,
      1.429,
      [
        [-10.738, 2.833],
        [-4.441, 3.012],
        [2.278, 2.886],
        [3.385, 2.341],
        [7.835, 2.485],
        [7.782, -0.535],
        [5.067, -0.038],
        [1.618, 0.784],
        [0.774, -1.259],
        [0.028, -1.223],
        [-0.346, 0.897],
        [-3.772, 1.054],
        [-4.409, 1.479],
        [-10.736, 1.782],
      ],
      0.134,
    );
    b.profile(
      slate,
      -0.742,
      0.128,
      [
        [-10.688, 2.683],
        [-3.861, 2.738],
        [-4.662, 1.61],
        [-10.679, 1.879],
      ],
      0.048,
    );
    b.box(oxide, -0.809, 2.298, -7.13, 0.056, 0.101, 6.426);
    b.box(rubber, 0, 2.369, 5.741, 1.512, 0.791, 3.449, 0.137);
    b.box(oxide, 0, 1.131, 7.867, 1.499, 3.161, 0.391, 0.111);
    for (const z of [-10.328, -4.917, -2.548, 1.92]) b.screw(-0.787, 2.003, z, 0.157, true);
    b.barrel(blue, y, -3.882, 0.506, 13.336);
    b.box(black, -0.424, 3.069, -0.238, 0.304, 0.652, 2.761, 0.119);
    rail(b, 3.545, -8.549, 1.906);
    bolt.barrel(pewter, 3.056, -0.293, 0.288, 2.877, -0.391);
    bolt.barrel(iron, 3.053, 1.843, 0.469, 1.527);
    bolt.box(slate, -0.937, 2.782, 1.624, 1.96, 0.252, 0.297, 0.077, 0, 0.344);
    bolt.add(oxide, new THREE.IcosahedronGeometry(0.397, 1).scale(1.113, 1.141, 1.23).translate(-1.884, 2.399, 1.636));
    b.box(oxide, 0, 3.548, 2.298, 0.723, 0.305, 0.686, 0.037);
    b.box([0x85352a, 0], 0, 3.719, 2.341, 0.318, 0.039, 0.137);
    b.box(blue, 0, 0.122, -1.013, 0.47, 0.134, 1.891, 0.048);
    b.box(blue, 0, 0.545, -1.943, 0.47, 0.942, 0.14, 0.039, -0.164);
    b.box(iron, 0, 0.654, -0.914, 0.21, 0.61, 0.139, 0.036, 0.181);
    b.box(oxide, 0, 0.879, -2.962, 1.134, 0.673, 1.672, 0.073);
  } else {
    handle(b);
    stock(b, 2.93, 9.25, 3.311, nylon);
    b.box(rubber, 0, 3.361, 6.282, 1.569, 1.145, 3.717, 0.197);
    b.shell(
      olive,
      [
        [-11.213, 3.004, 0.565, 0.683],
        [-10.887, 2.98, 0.616, 0.796],
        [-4.58, 2.92, 0.748, 0.913],
        [-3.861, 2.955, 0.701, 0.883],
      ],
      0.685,
      10,
    );
    b.barrel(slate, 3.723, -7.211, 0.231, 8.448);
    b.wheel(iron, -0.546, 3.762, -9.173, 0.143, 0.998);
    b.box(black, -0.892, 3.868, -9.251, 0.461, 0.352, 0.695, 0.132);
    sight(b, 3.227, -11.565, true);
    b.box(oxide, 0, 2.716, -0.668, 1.285, 1.174, 7.339, 0.087);
    b.barrel(blue, 3.358, -0.699, 0.68, 7.614);
    for (const x of [-0.654, 0.654]) {
      b.barrel(iron, 2.902, -0.714, 0.132, 7.219, x);
      b.barrel(oxide, 2.61, -0.712, 0.069, 7.207, x);
      b.barrel(blue, 2.323, -8.662, 0.134, 5.867, x);
      grooves(b, black, x, 3.182, -10.511, -5.22, 7, 0.231, 0.377);
    }
    b.box(nylon, 0, 2.047, -1.872, 1.408, 1.077, 2.216, 0.057);
    b.box(blue, 0, 1.559, -1.901, 1.464, 0.182, 2.305, 0.043);
    lock(b, -0.688, 3.448, -1.814, 2.62);
    b.box(iron, 0, 4.087, -0.742, 1.424, 0.283, 4.623, 0.051);
    for (const z of [-3.99, -0.469, 1.396, 2.821]) b.screw(-0.695, 2.434, z, 0.118);
    aperture(b, 3.941, 2.239);
    bolt.box(pewter, -0.745, 3.51, -2.18, 0.058, 0.239, 1.661, 0.039);
    mag = clip(0, 1.715, -1.826, 1.138, 0.839, 1.057);
  }
  const lens = scout ? optic(b, 3.553, 4.601, -8.717, 0.556, 0.789, slate) : optic(b, 4.143, 5.414, -6.699, 2.948, 1.034);
  return assemble(
    b,
    y,
    tip,
    scout ? [6.691, -7.421, -9.633, 0.004, 0.226, -0.011] : [6.713, -7.968, -10.398, 0.009, 0.214, -0.033],
    part(bolt, 'bolt'),
    mag,
    lens,
  );
}

function heavy() {
  const b = workshop(),
    y = 3.29;
  ventedBarrel(b, y, -15.025, -3.753, 0.295);
  b.barrel(oxide, 2.655, -7.611, 0.257, 8.293);
  sight(b, 3.664, -11.831);
  b.box(blue, 0, 3.174, -11.865, 0.861, 1.496, 0.559, 0.093);
  b.shell(
    nylon,
    [
      [-9.772, 2.943, 0.716, 0.769],
      [-9.33, 2.904, 0.818, 0.877],
      [-4.18, 2.872, 0.916, 0.929],
      [-3.624, 2.917, 0.929, 0.933],
    ],
    0.494,
    10,
  );
  b.box(oxide, 0, 3.886, -6.754, 1.481, 0.571, 5.397, 0.14);
  for (const s of [-1, 1]) {
    grooves(b, black, s * 0.72, 3.923, -9.112, -4.396, 9, 0.224, 0.362);
    grooves(b, rubber, s * 0.831, 2.885, -9.068, -4.461, 12, 1.214, 0.219);
    b.barrel(iron, 2.213, -8.592, 0.102, 6.474, s * 0.883);
  }
  b.box(slate, 0, 3.117, -0.541, 1.891, 2.297, 7.625, 0.124);
  b.box(blue, 0, 4.17, -0.545, 2.143, 0.378, 7.496, 0.089);
  b.box(black, -0.96, 3.713, -1.423, 0.189, 0.666, 2.853);
  b.wheel(iron, 0, 4.413, -3.889, 0.23, 2.276);
  b.box(oxide, -0.979, 2.398, 0.003, 0.162, 0.122, 6.229);
  for (const z of [-3.621, 0.572, 1.681, 2.712]) b.screw(-0.968, 2.881, z, 0.146, true);
  handle(b);
  stock(b, 3.019, 8.749, 3.243);
  for (const s of [-1, 1]) {
    b.box(oxide, s * 0.951, 3.563, 1.711, 0.066, 0.494, 2.553, 0.068);
    b.box(iron, s * 0.992, 3.419, 1.759, 0.08, 0.09, 2.429, 0.018);
    b.wheel(blue, s * 1.05, 3.576, 1.048, 0.135, 0.302);
    b.box(iron, s * 1.218, 3.578, 1.212, 0.226, 0.21, 0.656, 0.062);
    b.box(rubber, s * 0.96, 2.662, 2.957, 0.071, 0.519, 0.162, 0.031);
    b.barrel(oxide, 1.948, -8.472, 0.085, 6.525, s * 0.867);
    b.box(blue, s * 0.853, 2.051, -5.356, 0.448, 0.225, 0.646, 0.037);
  }
  b.box(blue, 0, 1.839, -2.747, 1.728, 0.485, 2.799, 0.051);
  const lid = workshop();
  lid.profile(
    iron,
    0,
    1.831,
    [
      [-3.998, 4.271],
      [-3.179, 4.819],
      [1.283, 4.787],
      [2.403, 4.451],
      [2.405, 4.319],
    ],
    0.068,
  );
  for (const x of [-0.618, 0.618]) lid.box(blue, x, 4.81, -0.841, 0.193, 0.077, 4.273, 0.031);
  lid.box(oxide, 0, 4.811, -0.951, 0.764, 0.069, 3.926, 0.033);
  for (let i = 0; i < 8; i++) lid.box(iron, 0, 4.85, -1.424 + i * 0.271, 0.646, 0.056, 0.073);
  const cover = part(lid, 'lid');
  cover.position.set(0, 4.402, -3.919);
  for (const m of cover.children) m.position.sub(cover.position);
  aperture(b, 4.419, 2.261, 0.596);
  dial(b, -0.826, 4.722, 2.289, 0.369);
  const drum = workshop();
  drum.box(olive, 0, -0.679, -1.947, 3.344, 4.49, 3.922, 0.162);
  drum.box(sage, 0, 1.392, -1.947, 3.412, 0.343, 4.018, 0.079);
  drum.box(blue, 0, 1.673, -1.947, 3.428, 0.165, 4.081, 0.039);
  for (const z of [-3.482, -2.479, -1.402, -0.399]) drum.box(olive, -1.706, -0.69, z, 0.092, 3.53, 0.185, 0.041);
  for (const s of [-1, 1]) {
    drum.box(nylon, s * 1.688, 1.107, -3.276, 0.143, 0.803, 0.478, 0.038);
    drum.box(iron, s * 1.782, 1.106, -3.274, 0.075, 0.266, 0.293, 0.035);
    drum.box(sage, s * 1.669, -2.617, -1.947, 0.1, 0.102, 3.556, 0.022);
  }
  const belt = workshop();
  for (let i = 0; i < 8; i++) {
    const a = 0.319 * i,
      x = -1.131 - 1.189 * Math.sin(a),
      h = 3.646 - 1.144 * (1 - Math.cos(a));
    belt.barrel(brass, h, -1.495, 0.161, 1.973, x);
    belt.barrel(bright, h, -0.491, 0.179, 0.069, x);
    belt.barrel(iron, h, -0.443, 0.069, 0.035, x);
    belt.add([0x935137, 0.64], new THREE.CylinderGeometry(0.04, 0.112, 0.576, 8).rotateX(-PI / 2).translate(x, h, -2.764));
    for (const z of [-1.719, -1.022]) belt.barrel(oxide, h, z, 0.193, 0.223, x);
  }
  return assemble(b, y, -15.025, [6.911, -7.862, -9.76, 0.039, 0.274, -0.069], cover, part(drum, 'bin'), part(belt, 'belt'));
}

const makers = {
  p228: pistol,
  fiveseven: pistol,
  elite: pistol,
  m3: shotgun,
  xm1014: shotgun,
  mac10: machinePistol,
  tmp: machinePistol,
  ump45: ump,
  p90,
  galil,
  famas: bullpup,
  aug: bullpup,
  sg552: sig,
  sg550: sig,
  scout: marksman,
  g3sg1: marksman,
  m249: heavy,
};
export function extraGun(id) {
  if (!Object.hasOwn(makers, id)) return null;
  if (!prototypes.has(id)) prototypes.set(id, makers[id](id));
  return prototypes.get(id).clone();
}

// Other players and dropped guns share a baked, single-draw version.
// No reflections from the local player's view camera in the world pass.
const worldPrototypes = new Map();
const worldFinish = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.66, metalness: 0.19 });
export function worldGun(id) {
  if (!Object.hasOwn(makers, id)) return null;
  if (!worldPrototypes.has(id)) {
    const source = extraGun(id);
    const pistol = !!source.getObjectByName('slide');
    const scale = pistol ? 1.098 : 1.602;
    const grip = ['mac10', 'tmp', 'p90', 'scout'].includes(id) ? 0.65 : ['aug', 'famas'].includes(id) ? 0.05 : 1.85;
    source.position.set(0, pistol ? -0.13 : -0.754, pistol ? -0.673 : -grip);
    source.updateMatrixWorld(true);
    const geometry = new THREE.BufferGeometry(),
      pos = [],
      colors = [],
      v = new THREE.Vector3();
    source.traverse((m) => {
      if (!m.isMesh) return;
      const { position, color } = m.geometry.attributes,
        idx = m.geometry.index;
      const fallback = m.material.color;
      for (let j = 0; j < (idx?.count ?? position.count); j++) {
        const i = idx ? idx.getX(j) : j;
        v.fromBufferAttribute(position, i).applyMatrix4(m.matrixWorld).multiplyScalar(scale);
        pos.push(v.x, v.y, v.z);
        if (color) colors.push(color.getX(i), color.getY(i), color.getZ(i));
        else colors.push(fallback.r, fallback.g, fallback.b);
      }
    });
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geometry.computeVertexNormals();
    const root = new THREE.Group(),
      mesh = new THREE.Mesh(geometry, worldFinish);
    root.add(mesh);
    if (id === 'elite') {
      mesh.position.x = 0.914;
      const other = mesh.clone();
      other.position.x = -0.914;
      root.add(other);
    }
    root.userData.muzzle = v.fromArray(source.userData.muzzle).applyMatrix4(source.matrixWorld).multiplyScalar(scale).toArray();
    worldPrototypes.set(id, root);
  }
  return worldPrototypes.get(id).clone();
}
