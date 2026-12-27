// First-person long guns. Coordinates describe the visible side of each
// receiver, including the ejection port on the camera side.
import * as THREE from '/vendor/three.module.js';
import { workshop, iron, blue, oxide, bright, edge, black, rubber, walnut, red } from './view-geometry.js';

const PI = Math.PI;
const prototypes = new Map();

export function magazine(ak) {
  const { box, build } = workshop(true);
  const depth = ak ? 1.93 : 1.69;
  // Bend all the channels and the floor plate together after batching.
  box(ak ? blue : iron, 0, -2.02, 0, 0.94, 4.12, depth, 0.09);
  for (const s of [-1, 1]) {
    box(iron, 0, -2, (s * depth) / 2, 0.91, 4.04, 0.12, 0.04);
    box(oxide, s * 0.47, -2, 0, 0.04, 3.47, depth - 0.16, 0.018);
    for (let i = -2; i <= 2; i++) {
      const z = (i * (depth - 0.54)) / 4;
      box(iron, s * 0.488, -2.08, z, 0.085, 3.29, ak ? 0.18 : 0.14, 0.04);
    }
  }
  for (const y of [-0.29, -3.88, -4.06]) box(iron, 0, y, 0, 1.07, 0.115, depth + 0.14, 0.041);
  const group = build();
  for (const mesh of group.children) {
    const g = mesh.geometry;
    const p = g.attributes.position,
      n = g.attributes.normal;
    const bend = ak ? 0.166 : 0.052;
    for (let i = 0; i < p.count; i++) {
      const a = p.getY(i) * bend,
        r = 1 / bend + p.getZ(i);
      const ny = n.getY(i),
        nz = n.getZ(i);
      p.setY(i, r * Math.sin(a));
      p.setZ(i, r * Math.cos(a) - 1 / bend);
      n.setY(i, ny * Math.cos(a) + nz * Math.sin(a));
      n.setZ(i, nz * Math.cos(a) - ny * Math.sin(a));
    }
  }
  group.name = 'magazine';
  group.position.set(0, ak ? 2.49 : 1.93, ak ? -1.99 : -1.79);
  return group;
}

function ak47() {
  const { add, box, barrel, wheel, screw, shell, profile, build } = workshop();

  // Laminated stock with a narrow wrist, a rising comb and a recessed tang.
  shell(
    walnut,
    [
      [2.78, 3.04, 0.48, 0.56, 0.23],
      [2.98, 3.04, 0.51, 0.59, 0.62],
      [3.23, 3.03, 0.52, 0.61],
      [3.84, 2.92, 0.55, 0.64],
      [4.29, 2.83, 0.58, 0.72],
      [4.53, 2.75, 0.62, 0.89],
      [4.92, 2.64, 0.67, 1.07],
      [5.87, 2.48, 0.72, 1.27],
      [8.44, 2.05, 0.85, 1.71],
      [8.58, 2.04, 0.84, 1.7, 0.57],
    ],
    0.72,
  );
  shell(
    oxide,
    [
      [8.56, 2.04, 0.85, 1.72],
      [8.72, 2.04, 0.86, 1.7],
    ],
    0.72,
  );
  box(blue, 0, 3.61, 3.39, 0.37, 0.1, 1.21, 0.037, 0.11);
  for (const z of [3.25, 3.78]) {
    const y = 3.68 - (z - 3.39) * 0.11;
    add(edge, new THREE.CylinderGeometry(0.1, 0.124, 0.045, 16).translate(0, y, z));
    box(black, 0, y + 0.025, z, 0.15, 0.009, 0.031);
  }
  box(red, 0, 1.18, 2.02, 0.83, 2.54, 1.08, 0.21, -0.31);
  box(oxide, 0, 1.49, 0.42, 0.4, 0.13, 1.81, 0.061);
  box(oxide, 0, 1.94, -0.44, 0.4, 1.02, 0.15, 0.055, -0.21);
  box(iron, 0, 1.97, 0.83, 0.2, 0.91, 0.14, 0.05, 0.33);

  // Deep, slab-sided receiver and the exposed carrier. A dark recess behind
  // the carrier stays visible during recoil and when the lever is pulled.
  box(iron, 0, 3.02, -0.75, 1.17, 1.64, 7.34, 0.044);
  box(blue, 0, 2.26, -0.81, 1.235, 0.165, 7.18, 0.023);
  box(blue, -0.58, 2.9, -2.01, 0.085, 0.27, 1.55, 0.034);
  for (const [y, z] of [
    [3.46, -4.09],
    [2.65, -3.93],
    [2.66, -3.45],
    [3.32, -3.17],
    [2.67, -0.69],
    [2.78, 1.22],
    [2.81, 2.52],
    [3.25, 2.52],
  ])
    screw(-0.585, y, z, 0.083);
  // Faceted cover has an uninterrupted spine with a stepped cut for the bolt.
  shell(
    [0x65645f, 0.5],
    [
      [-3.19, 3.985, 0.526, 0.59, 0.46],
      [-3.05, 3.985, 0.6, 0.615],
      [2.38, 3.985, 0.6, 0.615],
      [2.72, 3.91, 0.589, 0.51],
      [2.94, 3.8, 0.504, 0.352, 0.66],
    ],
    0.72,
    10,
  );
  box(black, -0.596, 3.758, -0.46, 0.109, 0.784, 4.65);
  box(oxide, -0.602, 3.536, 1.337, 0.143, 0.33, 2.35);
  box(edge, -0.618, 3.289, -0.386, 0.085, 0.103, 4.776, 0.042);
  profile(
    blue,
    -0.638,
    0.071,
    [
      [-2.51, 2.73],
      [-2.25, 2.9],
      [1.68, 3.23],
      [2.17, 3.17],
      [2.364, 2.8],
      [1.9, 2.656],
      [-2.42, 2.633],
    ],
    0.026,
  );
  box(iron, -0.701, 2.878, -0.67, 0.079, 0.091, 3.306, 0.031, -0.076);
  box(blue, -0.67, 3.95, 1.52, 0.093, 0.484, 2.86, 0.028);
  box(edge, -0.712, 4.12, 1.4, 0.033, 0.044, 2.38);
  box(iron, 0, 3.71, -3.09, 1.268, 1.66, 0.536, 0.07);
  box(oxide, 0, 3.85, 2.913, 0.655, 0.371, 0.18, 0.048);
  box(iron, 0, 3.88, 3.04, 0.513, 0.298, 0.26, 0.059);
  const carrier = workshop();
  carrier.box([0x9b978a, 0.56], -0.666, 3.805, -1.571, 0.17, 0.611, 2.33, 0.077);
  carrier.box(bright, -0.665, 3.706, -0.136, 0.132, 0.365, 0.576, 0.023);
  carrier.box(iron, -0.942, 3.739, -2.27, 0.69, 0.269, 0.316, 0.044);
  carrier.box(edge, -1.287, 3.783, -2.347, 0.232, 0.552, 0.489, 0.039, 0.15);
  const bolt = carrier.build();
  bolt.name = 'bolt';

  // Tangent leaf, index marks, notched ears and slider.
  box(blue, 0, 3.9, -3.76, 1.02, 1.17, 1.66, 0.14);
  wheel(iron, 0, 4.24, -4.25, 0.21, 1.15);
  screw(-0.585, 4.24, -4.25, 0.118, true);
  box(oxide, 0, 4.55, -3.39, 0.745, 0.147, 2.05, 0.032, -0.058);
  for (let i = 0; i < 10; i++) {
    const z = i * 0.145 - 4.11;
    box(bright, 0, 4.632 + 0.058 * (z + 3.39), z, i % 2 ? 0.32 : 0.56, 0.013, 0.03);
  }
  for (const s of [-1, 1]) {
    box(iron, s * 0.313, 4.73, -2.43, 0.409, 0.442, 0.24, 0.046);
    box(iron, s * 0.392, 4.53, -3.76, 0.248, 0.43, 0.38, 0.05);
    for (let j = 0; j < 4; j++) box(edge, s * 0.52, 4.42 + 0.074 * j, -3.76, 0.022, 0.022, 0.28);
  }
  box(edge, 0, 4.69, -3.76, 0.97, 0.091, 0.32, 0.03);

  // Split handguard. Narrow black line between the two pieces of walnut.
  barrel(blue, 3.8, -8.42, 0.214, 8.86);
  barrel(iron, 4.18, -6.99, 0.218, 5.41);
  for (const [y, h, w] of [
    [3.094, 0.767, 0.72],
    [4.36, 0.54, 0.671],
  ]) {
    shell(
      walnut,
      [
        [-8.26, y, w * 0.84, h * 0.86, 0.38],
        [-7.79, y, w * 0.92, h * 0.93, 0.92],
        [-7.19, y, w, h],
        [-6.22, y, w * 1.03, h * 1.03],
        [-5.48, y, w, h],
        [-4.82, y, w * 0.97, h * 0.97],
        [-4.56, y, w * 0.91, h * 0.96, 0.55],
        [-4.4, y, w * 0.84, h * 0.9, 0.32],
      ],
      0.51,
      10,
    );
  }
  for (const z of [-8.095, -4.53]) {
    shell(
      blue,
      [
        [z - 0.111, 3.555, 0.607, 1.109],
        [z - 0.067, 3.555, 0.673, 1.192],
        [z + 0.07, 3.555, 0.673, 1.192],
        [z + 0.104, 3.555, 0.609, 1.116],
      ],
      0.54,
      10,
    );
  }
  box(oxide, -0.499, 3.802, -6.272, 0.24, 0.101, 3.532);
  box(blue, -0.654, 3.78, -4.63, 0.124, 0.368, 0.647, 0.04);
  screw(-0.726, 3.79, -4.726, 0.096, true);
  box(blue, 0, 4.177, -8.37, 0.515, 0.583, 0.644, 0.105);
  // Gas block, rod and protected front post.
  barrel(oxide, 3.52, -9.93, 0.066, 4.61);
  for (const z of [-8.32, -9.41, -11.64, -12.43]) barrel(iron, 3.8, z, 0.285, 0.24);
  for (const z of [-8.29, -8.51, -8.73, -8.95, -9.17]) barrel(blue, 4.18, z, 0.246, 0.114);
  box(blue, 0, 4, -9.68, 0.53, 0.6, 0.93, 0.11, -0.65);
  barrel(oxide, 3.8, -12.771, 0.268, 0.5);
  profile(
    blue,
    0,
    0.364,
    [
      [-12.18, 3.737],
      [-12.024, 4.927],
      [-11.646, 4.927],
      [-11.306, 3.737],
    ],
    0.035,
  );
  wheel(iron, 0, 4.896, -11.77, 0.15, 0.76);
  add(iron, new THREE.TorusGeometry(0.31, 0.055, 8, 24, 1.57 * PI).rotateZ(0.715 * PI).translate(0, 5.199, -11.77));
  box(oxide, 0, 5.108, -11.77, 0.078, 0.445, 0.092);
  const group = build();
  group.add(magazine(true), bolt);
  group.userData.muzzle = [0, 3.8, -13.02];
  return group;
}

const parkerized = [0x505045, 0.34],
  graphite = [0x444339, 0.41];
const nylon = [0x272621, 0, 'polymer'];

function m4a1() {
  const { add, box, barrel, wheel, screw, shell, profile, build } = workshop();

  // Sliding stock, exposed buffer tube and notched castle nut.
  barrel(graphite, 3.35, 3.63, 0.433, 2.6);
  box(oxide, 0, 3, 3.24, 0.45, 0.51, 1.53, 0.068);
  for (const [z, r, len] of [
    [2.55, 0.61, 0.16],
    [2.74, 0.536, 0.26],
    [2.92, 0.49, 0.07],
    [3.32, 0.46, 0.065],
  ]) {
    barrel(oxide, 3.35, z, r, len);
  }
  for (let i = 0; i < 10; i++) {
    const a = i * 0.2 * PI;
    box(parkerized, 0.53 * Math.sin(a), 3.35 + 0.53 * Math.cos(a), 2.74, 0.21, 0.077, 0.23, 0.02, 0, -a);
  }
  shell(nylon, [
    [3.71, 3.35, 0.52, 0.53, 0.4],
    [3.79, 3.35, 0.606, 0.61, 0.88],
    [3.95, 3.35, 0.63, 0.635],
    [4.02, 3.35, 0.6, 0.61],
    [7.89, 3.35, 0.622, 0.62],
    [8.17, 3.35, 0.66, 0.64],
    [8.29, 3.35, 0.67, 0.64, 0.7],
  ]);
  box(nylon, 0, 2.71, 6.11, 0.86, 0.62, 4.65, 0.086);
  box(nylon, 0, 1.58, 6.78, 0.79, 0.52, 4.19, 0.089, 0.53);
  box(nylon, 0, 1.83, 7.98, 1.18, 3.54, 0.51, 0.17);
  box(rubber, 0, 1.93, 8.29, 1.31, 4, 0.37, 0.163);
  box(rubber, 0, 2.41, 5.26, 1, 0.35, 2.67, 0.089, -0.119);
  screw(-0.505, 2.38, 4.65, 0.119);
  for (let j = 0; j < 6; j++) box(rubber, -0.445, 2.746, 4.36 + j * 0.159, 0.077, 0.28, 0.077, 0.03, -0.21);

  // Forged upper with a rounded shoulder, lower, flared magwell and fence.
  box(parkerized, 0, 2.71, -0.044, 1.043, 1.055, 5.05, 0.091);
  box(oxide, 0, 3.161, -0.07, 1.083, 0.106, 5.12, 0.04);
  shell(
    graphite,
    [
      [-2.85, 3.55, 0.51, 0.51, 0.32],
      [-2.63, 3.55, 0.574, 0.523],
      [2.26, 3.55, 0.574, 0.523],
      [2.52, 3.55, 0.507, 0.48, 0.65],
    ],
    0.66,
  );
  box(parkerized, 0, 2.34, -1.78, 1.24, 1.546, 2.13, 0.128);
  box(graphite, 0, 1.64, -1.78, 1.35, 0.231, 2.19, 0.075, 0.082);
  box(graphite, -0.621, 2.34, -2.58, 0.12, 1.23, 0.124, 0.052);
  box(graphite, -0.588, 2.27, -0.87, 0.13, 1.25, 0.22, 0.06);
  box(graphite, -0.53, 2.66, -0.353, 0.083, 0.257, 0.636, 0.04);
  screw(-0.582, 2.66, -0.18, 0.07);
  box(oxide, -0.653, 2.441, -1.477, 0.123, 0.524, 0.501, 0.082);
  box(graphite, -0.725, 2.441, -1.477, 0.085, 0.395, 0.351, 0.049);
  for (let i = 0; i < 4; i++) box(edge, -0.772, 2.32 + i * 0.084, -1.477, 0.021, 0.033, 0.253);
  box(rubber, 0, 0.84, 1.91, 0.92, 3.05, 1.18, 0.236, -0.33);
  box(graphite, 0, 1.427, 0.33, 0.45, 0.151, 2.19, 0.072, -0.084);
  box(oxide, 0, 1.97, 0.475, 0.255, 0.91, 0.152, 0.047, 0.34);
  for (const [y, z, r] of [
    [3.1, -2.61, 0.109],
    [3, 2.139, 0.155],
    [2.429, 0.78, 0.087],
    [2.479, 1.98, 0.074],
  ]) {
    screw(-0.542, y, z, r);
  }
  // Selector, stop paddle and raised witness lines.
  wheel(oxide, -0.548, 2.82, 1.38, 0.202, 0.127);
  wheel(iron, -0.619, 2.82, 1.38, 0.152, 0.052);
  box(oxide, -0.649, 2.824, 1.635, 0.12, 0.16, 0.583, 0.05);
  for (let i = 0; i < 5; i++) box(edge, -0.713, 2.824, 1.56 + i * 0.068, 0.018, 0.113, 0.019);
  // Long dust cover, brass deflector and forward assist on the visible side.
  box(oxide, -0.56, 3.568, -0.92, 0.158, 0.723, 3.056, 0.045);
  box(parkerized, -0.642, 3.545, -0.954, 0.067, 0.569, 2.861, 0.041);
  for (const z of [-2.276, -1.828, -0.659, 0.153, 0.384]) {
    box(edge, -0.698, 3.55, z, 0.065, 0.531, 0.06, 0.019);
  }
  box(graphite, -0.701, 3.515, -1.262, 0.075, 0.423, 1.017, 0.025);
  barrel(blue, 3.223, -0.879, 0.064, 3.231, -0.692);
  for (const z of [-2.07, -0.11, 0.438]) barrel(iron, 3.223, z, 0.085, 0.354, -0.69);
  profile(
    iron,
    -0.694,
    0.367,
    [
      [0.478, 3.334],
      [0.59, 3.932],
      [0.8, 3.948],
      [1.016, 3.358],
    ],
    0.031,
  );
  const assist = (m, r, len, x, z) =>
    add(
      m,
      new THREE.CylinderGeometry(r, r, len, 10)
        .rotateX(PI / 2)
        .rotateY(-0.34)
        .translate(x, 3.36, z),
    );
  assist(parkerized, 0.282, 1.453, -0.665, 1.698);
  assist(oxide, 0.226, 0.365, -0.962, 2.541);
  assist(graphite, 0.274, 0.202, -1.056, 2.756);

  // Removable carry handle. Two rails leave a real sight channel between them.
  box(oxide, 0, 4.015, -0.225, 1.037, 0.208, 4.96, 0.052);
  box(graphite, 0, 4.185, -0.173, 1.103, 0.178, 4.749, 0.038);
  profile(
    graphite,
    0,
    0.714,
    [
      [-2.442, 4.23],
      [-2.34, 5.043],
      [-2.03, 5.297],
      [-1.77, 5.297],
      [-1.77, 5.009],
      [-1.994, 4.842],
      [-2.052, 4.23],
    ],
    0.037,
  );
  box(graphite, 0, 5.094, -0.358, 0.696, 0.168, 3.421, 0.047);
  for (const side of [-1, 1]) {
    box(iron, side * 0.324, 5.196, -0.325, 0.087, 0.198, 3.39, 0.031);
    profile(
      graphite,
      side * 0.401,
      0.215,
      [
        [1.112, 4.616],
        [1.003, 5.042],
        [1.154, 5.468],
        [2.208, 5.468],
        [2.465, 5.208],
        [2.465, 4.708],
      ],
      0.035,
    );
  }
  profile(
    graphite,
    0,
    1.003,
    [
      [0.564, 4.207],
      [0.739, 4.817],
      [0.468, 5.23],
      [1.209, 5.284],
      [1.408, 4.792],
      [2.254, 4.785],
      [2.521, 4.162],
    ],
    0.035,
  );
  box(blue, -0.541, 4.102, -0.385, 0.076, 0.112, 4.304, 0.021);
  for (const z of [-2.29, -1.955, -0.24, 0.22, 0.55]) wheel(black, -0.575, 4.114, z, 0.06, 0.06);
  box(graphite, 0, 5.117, 2.226, 0.811, 0.604, 0.382, 0.063);
  box(oxide, 0, 5.151, 2.421, 0.618, 0.33, 0.029);
  box(oxide, 0, 4.588, 2.339, 0.977, 0.571, 0.389, 0.05, 0.216);
  // Rear peep, windage wheel and knurled elevation drum.
  add(iron, new THREE.TorusGeometry(0.157, 0.082, 10, 28).translate(0, 5.435, 1.927));
  box(oxide, 0, 5.137, 1.922, 0.258, 0.35, 0.188, 0.069);
  wheel(oxide, 0, 5.069, 1.922, 0.13, 1.24);
  wheel(oxide, -0.575, 5.091, 1.833, 0.314, 0.204);
  wheel(iron, -0.687, 5.091, 1.833, 0.241, 0.036);
  wheel(black, -0.71, 5.091, 1.833, 0.078, 0.016);
  for (let i = 0; i < 5; i++) {
    const a = PI * i * 0.4;
    wheel(black, -0.71, 5.091 + Math.cos(a) * 0.154, 1.833 + Math.sin(a) * 0.154, 0.035, 0.018);
  }
  wheel(graphite, 0.646, 5.069, 1.922, 0.326, 0.213);
  add(oxide, new THREE.CylinderGeometry(0.609, 0.609, 0.263, 32).translate(0, 4.573, 1.935));
  for (let i = 0; i < 32; i++) {
    const a = (PI * i) / 16;
    add(
      i % 4 ? graphite : edge,
      new THREE.BoxGeometry(0.057, 0.214, 0.065).translate(0, 4.573, 0.606).rotateY(a).translate(0, 0, 1.935),
    );
  }
  box(oxide, 0, 3.864, 2.585, 1.569, 0.248, 0.443, 0.081);
  box(iron, -0.673, 3.893, 2.328, 0.226, 0.205, 0.674, 0.06);
  for (let i = 0; i < 5; i++) box(graphite, -0.633 + i * 0.308, 3.87, 2.806, 0.147, 0.166, 0.033);

  // Tapered, two-piece ribbed polymer handguard with vent slots.
  barrel(iron, 3.35, -8.328, 0.211, 10.92);
  barrel(oxide, 3.35, -2.879, 0.792, 0.353);
  for (let i = 0; i < 4; i++) barrel(graphite, 3.35, -2.776 - i * 0.106, 0.824, 0.05);
  shell(
    nylon,
    [
      [-7.814, 3.35, 0.595, 0.612, 0.45],
      [-7.595, 3.35, 0.645, 0.657],
      [-3.34, 3.35, 0.746, 0.753],
      [-3.03, 3.35, 0.691, 0.716, 0.61],
    ],
    0.89,
  );
  for (let i = 0; i < 10; i++) {
    const z = -7.532 + i * 0.467;
    const r = 0.666 + 0.01 * i;
    shell(
      graphite,
      [
        [z - 0.096, 3.35, r, r, 0.39],
        [z - 0.063, 3.35, r + 0.064],
        [z + 0.054, 3.35, r + 0.064],
        [z + 0.095, 3.35, r, r, 0.5],
      ],
      0.69,
      10,
    );
    if (i < 9) box(black, 0, 3.355 + r, z + 0.228, 0.405, 0.05, 0.222, 0.023);
  }
  barrel(oxide, 3.35, -7.816, 0.677, 0.169);
  for (const z of [-8.061, -9.434, -10.999, -13.1]) barrel(graphite, 3.35, z, 0.303, 0.236);
  box(graphite, 0, 4.228, -8.031, 0.311, 1.857, 0.21, 0.046);
  box(graphite, 0, 4.247, -8.875, 0.277, 2.163, 0.228, 0.038, 0.58);
  box(graphite, 0, 5.073, -8.234, 0.684, 0.266, 0.61, 0.063);
  for (const s of [-1, 1]) box(iron, s * 0.335, 5.329, -8.254, 0.12, 0.581, 0.406, 0.043, 0, -s * 0.27);
  box(oxide, 0, 5.306, -8.251, 0.079, 0.421, 0.134);
  barrel(oxide, 3.35, -13.621, 0.29, 0.838);
  for (const z of [-14.03, -13.402, -13.266]) barrel(iron, 3.35, z, 0.32, 0.062);
  for (let i = 0; i < 8; i++) {
    const a = (PI * i) / 4;
    box(black, Math.sin(a) * 0.283, 3.35 + Math.cos(a) * 0.283, -13.711, 0.095, 0.047, 0.371, 0, 0, -a);
  }
  const group = build();
  group.add(magazine(false), suppressor());
  group.userData.muzzle = [0, 3.35, -14.06];
  return group;
}

function suppressor() {
  const { barrel, build } = workshop();
  barrel(oxide, 0, 0, 0.515, 4.16);
  barrel(graphite, 0, 1.84, 0.561, 0.526);
  for (const z of [2.02, 1.91, 1.8, 1.69, 1.28, -1.37, -1.73, -2]) {
    barrel(iron, 0, z, z > 1.49 ? 0.58 : 0.535, 0.049);
  }
  const group = build();
  group.name = 'suppressor';
  group.position.set(0, 3.35, -15.86);
  return group;
}

function awp() {
  const { build, box, barrel, wheel, screw, profile, shell, add } = workshop();
  const green = [0x444632, 0, 'polymer'],
    darkGreen = [0x282b1e, 0, 'polymer'];
  const tube = [0x1d1d19, 0.29],
    mount = [0x37362e, 0.28];
  // Long, horizontal comb. In silhouette the forend, action and stock
  // form one straight edge below the exposed bolt and its guide.
  profile(
    green,
    0,
    1.502,
    [
      [-10.181, 2.52],
      [-9.729, 2.712],
      [2.015, 2.585],
      [2.804, 2.112],
      [6.926, 2.195],
      [7.563, 1.128],
      [7.642, -0.507],
      [6.849, -0.699],
      [3.269, 0.19],
      [2.002, 0.184],
      [1.83, -1.552],
      [0.898, -1.552],
      [0.511, 0.737],
      [-2.552, 0.674],
      [-3.036, 1.162],
      [-9.832, 1.45],
    ],
    0.095,
  );
  box(tube, 0, 0.587, -1.963, 1.174, 0.65, 1.886, 0.106);
  box(mount, 0, 0.228, -1.963, 1.212, 0.124, 1.914, 0.044);
  box(oxide, 0, -0.164, -0.216, 0.487, 0.139, 1.813, 0.048);
  box(oxide, 0, 0.241, -1.015, 0.485, 0.875, 0.134, 0.035, -0.164);
  box(iron, 0, 0.379, -0.068, 0.243, 0.714, 0.123, 0.039, 0.172);
  for (const z of [-8.65, -3.135, 4.314, 6.596]) screw(-0.766, 1.728, z, 0.11, true);
  box(darkGreen, -0.761, 2.256, -5.079, 0.069, 0.183, 8.52, 0.02);
  profile(
    green,
    -0.802,
    0.135,
    [
      [-9.597, 2.147],
      [-3.717, 2.147],
      [-3.473, 2.032],
      [-9.482, 1.948],
    ],
    0.026,
  );
  for (const z of [-9.583, -6.322, -3.604, -0.149, 1.282, 3.126]) screw(-0.77, 1.793, z, 0.13, true);
  box(darkGreen, 0, 1.081, -1.674, 1.593, 0.87, 2.13, 0.088);
  box(oxide, 0, 0.811, -1.676, 1.633, 0.167, 2.165, 0.043);
  barrel(tube, 2.938, -12.256, 0.271, 12.349);
  barrel(blue, 2.938, -17.976, 0.318, 0.898);
  box(oxide, 0, 3.336, -18.022, 0.359, 0.396, 0.36, 0.047);
  for (const side of [-1, 1]) box(tube, side * 0.149, 3.614, -18.022, 0.104, 0.37, 0.35);
  box(mount, 0, 1.944, -10.152, 1.615, 0.984, 0.473, 0.053);
  box(tube, 0, 1.354, -9.957, 1.721, 0.192, 0.905, 0.02);
  screw(-0.823, 2.011, -10.147, 0.194);
  // Receiver and a short spiral catch at the root of the swept bolt handle.
  barrel(blue, 2.865, -6.514, 0.401, 5.749);
  box(oxide, 0, 2.906, -0.93, 1.189, 0.969, 5.797, 0.141);
  box(black, -0.605, 2.96, -1.705, 0.115, 0.702, 3.531, 0.059);
  box(mount, 0, 3.415, -1.773, 1.22, 0.23, 5.153, 0.052);
  box(mount, 0, 3.238, 0.876, 1.308, 0.474, 1.015, 0.07);
  screw(-0.644, 3.265, 0.695, 0.103);
  const carriage = workshop();
  carriage.barrel([0x8e8a73, 0.417], 2.958, -1.706, 0.286, 3.63, -0.431);
  carriage.box(iron, -0.681, 2.878, -1.267, 0.097, 0.108, 2.792, 0.028);
  carriage.barrel(iron, 2.989, 1.395, 0.522, 1.218);
  carriage.box(edge, 0, 3.118, 1.921, 0.929, 0.648, 1.255, 0.153);
  carriage.box(blue, 0, 3.042, 2.548, 0.718, 0.454, 0.082, 0.027);
  carriage.barrel(bright, 3.042, 2.61, 0.081, 0.072);
  carriage.box(iron, -0.993, 2.503, 1.315, 1.98, 0.253, 0.322, 0.052, 0, 0.515);
  carriage.add(tube, new THREE.DodecahedronGeometry(0.464).scale(1.026, 1.122, 1.075).translate(-1.949, 1.931, 1.369));
  const bolt = carriage.build();
  bolt.name = 'bolt';
  // Wide polygonal objective, stepped rings, windage and elevation turrets.
  const y = 4.462;
  shell(
    tube,
    [
      [-7.91, y, 1.155],
      [-7.754, y, 1.222],
      [-6.43, y, 1.222],
      [-5.117, y, 0.64],
      [-4.94, y, 0.572],
      [-0.124, y, 0.572],
      [0.557, y, 0.846],
      [2.657, y, 0.905],
    ],
    1,
    10,
  );
  for (const z of [-4.475, -0.846]) {
    box(tube, 0, 3.768, z, 1.216, 0.53, 0.656, 0.04);
    shell(
      mount,
      [
        [z - 0.412, y, 0.68],
        [z - 0.347, y, 0.78],
        [z + 0.365, y, 0.78],
        [z + 0.431, y, 0.681],
      ],
      0.68,
      8,
    );
    box(blue, 0, y, z, 1.673, 0.157, 0.716, 0.025);
  }
  for (const [z, r] of [
    [-7.64, 1.243],
    [-6.591, 1.244],
    [-3.416, 0.605],
    [0.557, 0.87],
    [1.987, 0.956],
  ]) {
    barrel(oxide, y, z, r, 0.095);
  }
  box(mount, 0, y, -2.726, 1.248, 1.268, 1.287, 0.13);
  function dial(m, r, h, dist) {
    add(m, new THREE.CylinderGeometry(r, r, h, 16).translate(0, y + dist, -2.726));
    wheel(m, -dist, y, -2.726, r, h);
  }
  dial(tube, 0.558, 0.274, 0.734);
  dial(mount, 0.612, 0.224, 0.938);
  dial(oxide, 0.55, 0.071, 1.081);
  dial(black, 0.324, 0.033, 1.127);
  for (let i = 0; i < 32; i++) {
    const a = (PI * i) / 16;
    add(
      i % 4 ? blue : edge,
      new THREE.BoxGeometry(0.052, 0.151, 0.042).translate(0, 0.939, 0.611).rotateY(a).translate(0, y, -2.726),
    );
    box(i % 4 ? blue : edge, -0.94, y + Math.cos(a) * 0.608, -2.726 + Math.sin(a) * 0.608, 0.162, 0.039, 0.06, 0, a);
  }
  // Fine grip grooves on the focusing ring.
  for (let i = 0; i < 32; i++) {
    const a = (PI * i) / 16;
    box(tube, Math.sin(a) * 0.926, y + Math.cos(a) * 0.926, 2.246, 0.102, 0.079, 0.431, 0.014, 0, -a);
  }
  // Hollow, eight-sided eyecup. The glass sits well behind the dark lip.
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) * PI) / 4;
    box(tube, Math.sin(a) * 0.889, y + Math.cos(a) * 0.889, 2.939, 0.842, 0.236, 1.24, 0.018, 0, -a);
    box([0x09090a, 0, 'polymer'], Math.sin(a) * 0.797, y + Math.cos(a) * 0.797, 2.847, 0.73, 0.116, 1.277, 0.018, 0, -a);
  }
  barrel(black, y, 2.671, 0.844, 0.115);
  const group = build();
  // A grazing reflection from the coated lens moves with the view.
  const glass = new THREE.MeshStandardMaterial({ color: 0x1b224d, roughness: 0.24, metalness: 0.34, envMapIntensity: 0.61 });
  glass.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
      vec3 reflected = reflect(-normalize(vViewPosition), normal);
      float glint = dot(reflected, normalize(vec3(0.69, -0.29, 0.69)));
      outgoingLight += vec3(0.035,0.088,0.14) * smoothstep(0.986,1.,glint);
      #include <opaque_fragment>
    `,
    );
  };
  const lens = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 12).scale(0.633, 0.633, 0.128).translate(0, y, 2.749), glass);
  group.add(bolt, lens);
  group.userData.muzzle = [0, 2.938, -18.43];
  return group;
}

function mp5() {
  const { box, barrel, wheel, profile, screw, shell, add, build } = workshop();
  barrel(blue, 3.268, -8.351, 0.252, 5.33);
  for (const z of [-10.885, -10.184, -9.958, -8.807]) barrel(oxide, 3.268, z, 0.352, 0.123);
  box(oxide, 0, 3.575, -8.416, 0.64, 1.262, 0.556, 0.135);
  wheel(blue, 0, 3.996, -8.417, 0.163, 0.798);
  add(blue, new THREE.TorusGeometry(0.485, 0.077, 6, 16).translate(0, 4.52, -8.422));
  box(oxide, 0, 4.268, -8.417, 0.118, 0.56, 0.12);
  barrel(blue, 3.948, -5.325, 0.233, 5.82);
  barrel(iron, 3.948, -7.763, 0.305, 0.164);
  wheel(iron, -0.407, 3.969, -6.793, 0.115, 0.713);
  box(rubber, -0.766, 3.969, -6.793, 0.373, 0.356, 0.597, 0.14);
  shell(
    rubber,
    [
      [-8.093, 3.18, 0.492, 0.526],
      [-7.799, 3.179, 0.583, 0.632],
      [-4.634, 3.056, 0.742, 0.893],
      [-3.771, 3.023, 0.788, 0.951],
      [-3.587, 3.091, 0.759, 0.843],
    ],
    0.631,
    8,
  );
  screw(-0.565, 3.152, -7.735, 0.142);
  box(blue, 0, 3.261, -0.516, 1.106, 1.204, 6.37, 0.183);
  barrel(blue, 3.681, -0.527, 0.564, 6.295);
  for (const y of [2.961, 3.255]) barrel(iron, y, -0.473, 0.096, 5.926, -0.527);
  box(black, -0.578, 3.685, -1.976, 0.046, 0.594, 2.089, 0.017);
  box(iron, -0.601, 3.658, -2.13, 0.053, 0.472, 1.65, 0.046);
  box(oxide, 0, 2.262, -1.715, 1.219, 1.19, 1.729, 0.073);
  const mag = magazine(false);
  mag.scale.set(0.728, 1.227, 0.703);
  mag.position.set(0, 1.997, -1.775);
  profile(
    nylon,
    0,
    1.059,
    [
      [-0.91, 2.802],
      [2.871, 2.77],
      [2.865, 1.792],
      [1.97, 1.629],
      [2.64, -0.61],
      [1.493, -0.764],
      [0.84, 1.828],
      [-0.88, 1.851],
    ],
    0.052,
  );
  box(oxide, 0, 1.208, 0.019, 0.34, 0.16, 1.889, 0.077);
  box(iron, 0, 1.589, 0.176, 0.183, 0.513, 0.153, 0.036, 0.224);
  box(oxide, 0, 1.668, -0.862, 0.372, 0.911, 0.155, 0.033);
  wheel(oxide, -0.533, 2.371, 1.319, 0.254, 0.128);
  box(iron, -0.635, 2.262, 1.617, 0.145, 0.156, 0.871, 0.054, 0.32);
  screw(-0.558, 2.421, -0.57, 0.105, true);
  box(oxide, 0, 3.301, 2.614, 1.261, 1.686, 0.539, 0.101);
  box(blue, 0, 3.049, 5.12, 1.042, 1.342, 4.729, 0.19);
  box(rubber, 0, 2.407, 7.486, 1.121, 3.06, 0.31, 0.082);
  for (let i=0; i<10; i++) box(blue, 0, 1.137 + i*0.277, 7.642, 1.011, 0.1, 0.048);
  box(iron, 0, 4.192, 1.358, 1.091, 0.388, 1.685, 0.086);
  add(oxide, new THREE.CylinderGeometry(0.571, 0.651, 0.552, 16).rotateX(-0.212).translate(0, 4.572, 1.416));
  for (let i = 0; i < 16; i++) {
    const a = (PI * i) / 8;
    add(
      blue,
      new THREE.BoxGeometry(0.099, 0.29, 0.058).translate(0, 0, 0.604).rotateY(a).rotateX(-0.212).translate(0, 4.521, 1.424),
    );
  }
  for (const z of [1.046, 1.821]) barrel(black, 4.685, z, 0.102, 0.431);
  const group = build();
  group.add(mag);
  group.userData.muzzle = [0, 3.268, -11.015];
  return group;
}

const builders = { ak47, m4a1, awp, mp5 };
export function rifle(id) {
  if (!builders[id]) return null;
  if (!prototypes.has(id)) prototypes.set(id, builders[id]());
  return prototypes.get(id).clone();
}
