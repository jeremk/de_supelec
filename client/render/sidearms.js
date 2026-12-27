// First-person pistols share a grip rig but each has its own slide, sights,
// hammer and barrel. Everything on the moving slide is batched together.
import { workshop, iron, blue, oxide, edge, black, rubber } from './view-geometry.js';

const cache = new Map();
const nickel = [0x908b79, 0.58],
  polished = [0xb6b29a, 0.61];
const notch = [0xd2cba8, 0.08];
const polymer = [0x302e26, 0, 'polymer'];

function pistol(id, silenced) {
  const de = id === 'deagle',
    usp = id === 'usp';
  const w = de ? 0.729 : usp ? 0.61 : 0.519;
  const front = de ? -6.79 : usp ? -5.867 : -5.341;
  const back = de ? 1.932 : usp ? 1.904 : 1.748;
  const bore = de ? 3.029 : usp ? 2.691 : 2.581;
  const top = de ? 3.673 : usp ? 3.236 : 3.091;
  const frame = workshop(),
    slide = workshop();
  const base = de ? nickel : polymer;
  const side = de ? nickel : usp ? blue : [0x3c3b34, 0.44];
  const neck = de ? -0.472 : -0.235;
  // Raked grip, beavertail, trigger guard and recoil spring housing.
  frame.profile(
    base,
    0,
    w * 1.72,
    [
      [front + 0.203, 1.94],
      [back - 0.21, 1.947],
      [back + 0.137, 1.56],
      [back - 0.211, 1.211],
      [back + 0.46, -1.859],
      [0.215, -1.966],
      [neck, 1.273],
      [-2.341, 1.269],
      [-2.622, 1.403],
      [front + 0.19, 1.503],
    ],
    0.052,
  );
  frame.box(rubber, 0, -0.092, 0.947, w * 1.959, 3.407, de ? 1.871 : 1.591, 0.134, -0.223);
  frame.box(oxide, 0, -1.842, 1.373, w * 2.113, 0.239, 2.074, 0.027, -0.061);
  frame.box(base, 0, 0.275, -1.287, 0.529, 0.158, 2.188, 0.051);
  frame.box(base, 0, 0.814, -2.324, 0.53, 1.144, 0.217, 0.068, -0.093);
  frame.box(blue, 0, 0.953, -1.068, 0.273, 0.83, 0.151, 0.047, 0.225);
  frame.box(oxide, 0, 1.983, (back + front) / 2, w * 1.838, 0.11, back - front - 0.187, 0.017);
  frame.barrel(blue, bore, (front - 0.882) / 2, 0.343, -front + 0.882);
  frame.barrel(de ? edge : oxide, bore, front, 0.38, 0.111);
  frame.barrel(iron, bore - 0.76, front + 0.551, 0.196, 1.107);
  frame.screw(-w * 0.91, 1.567, -1.646, 0.089);
  frame.box(oxide, -w * 0.927, 1.659, -0.418, 0.161, 0.157, 1.354, 0.035);
  for (let i = 0; i < 4; i++) frame.box(iron, -w * 0.927 - 0.082, 1.658, -0.043 + i * 0.076, 0.046, 0.092, 0.034);
  const mid = (back + front) / 2,
    length = back - front;
  if (de) {
    // Fixed triangular rib and long cutout above the forward slide.
    frame.shell(
      polished,
      [
        [front, bore, 0.414, 0.523],
        [front + 0.169, bore, 0.511, 0.605],
        [-3.016, bore, 0.547, 0.655],
        [-2.513, bore, 0.654, 0.665],
      ],
      0.8,
      8,
    );
    frame.box(nickel, 0, top - 0.068, front + 2.052, 0.61, 0.189, 4.114, 0.038);
    frame.profile(
      oxide,
      -0.538,
      0.089,
      [
        [front + 0.31, 2.749],
        [front + 0.31, 3.073],
        [-3.211, 3.081],
        [-2.918, 2.786],
      ],
      0.015,
    );
    slide.box(nickel, 0, 2.33, mid, w * 2, 0.608, length - 0.066, 0.124);
    slide.profile(
      nickel,
      0,
      1.451,
      [
        [-3.241, 2.388],
        [-2.328, 3.496],
        [back - 0.443, 3.528],
        [back, 2.951],
        [back, 2.338],
      ],
      0.031,
    );
    slide.shell(
      polished,
      [
        [-2.343, 3.269, 0.696, 0.361],
        [1.271, 3.269, 0.691, 0.397],
        [1.73, 3.094, 0.646, 0.297],
      ],
      0.738,
      8,
    );
    slide.box(black, -0.678, 3.172, -1.338, 0.169, 0.571, 1.094, 0.035);
    slide.box(edge, -0.778, 3.132, -1.432, 0.05, 0.39, 0.713, 0.051);
    slide.box(black, 0, top - 0.029, -1.416, 0.774, 0.081, 1.357, 0.026);
    slide.box(blue, 0, top + 0.003, -1.458, 0.641, 0.033, 1.171, 0.011);
    slide.box(oxide, 0, top - 0.012, 0.553, 0.784, 0.058, 0.832, 0.015);
    slide.wheel(oxide, -0.761, 3.103, 0.893, 0.183, 0.127);
    slide.box(blue, -0.846, 3.224, 1.152, 0.147, 0.188, 0.76, 0.045, -0.373);
    slide.screw(-0.798, 3.031, 0.168, 0.073);
  } else {
    slide.box(side, 0, (top + 2.04) / 2, mid, w * 2, top - 2.04, length, usp ? 0.192 : 0.109);
    slide.box(blue, 0, top - 0.04, mid, w * 1.486, 0.081, length - 0.107, 0.021);
    slide.box(black, 0, top, -1.135, w * 1.486, 0.047, 1.526, 0.018);
    slide.box(usp ? iron : oxide, 0, top + 0.016, -1.195, w * 1.319, 0.032, 1.338);
    slide.box(black, -w, top - 0.242, -1.142, 0.063, 0.466, 1.433, 0.013);
    slide.box(iron, -w - 0.03, top - 0.261, -1.222, 0.042, 0.353, 1.105, 0.03);
    if (usp) {
      frame.wheel(oxide, -0.623, 1.774, 0.738, 0.144, 0.131);
      frame.box(blue, -0.685, 1.839, 1.067, 0.152, 0.147, 0.801, 0.029, -0.16);
      frame.barrel(blue, bore, front - 0.113, 0.293, 0.279);
      for (let i = 0; i < 4; i++) frame.box(oxide, 0, 1.468, front + 0.918 + i * 0.331, 1.128, 0.167, 0.115, 0.019);
    }
  }
  for (let i = 0; i < (de ? 10 : 8); i++) {
    slide.box(
      de ? iron : oxide,
      -w - 0.015,
      de ? 2.395 : 2.537,
      back - 0.305 - i * (de ? 0.181 : 0.144),
      0.039,
      de ? 0.594 : 0.791,
      0.064,
      0.012,
      usp ? 0.272 : de ? 0.256 : 0,
    );
  }
  // Square backsight with a distinctly open notch and two tiny painted dots.
  const sight = back - (de ? 0.914 : 0.454);
  slide.box(oxide, 0, top + 0.031, sight, w * 1.649, 0.122, 0.561, 0.048);
  for (const s of [-1, 1]) {
    slide.box(black, s * w * 0.579, top + 0.148, sight + 0.069, w * 0.583, 0.191, 0.426, 0.045);
    if (!de) slide.barrel(notch, top + 0.149, sight + 0.292, 0.044, 0.023, s * w * 0.559);
  }
  (de ? frame : slide).box(oxide, 0, top + 0.128, front + 0.376, 0.168, 0.259, 0.372, 0.054);
  if (de || usp) {
    slide.box(oxide, 0, 2.651, back - 0.02, 0.582, 1.168, 0.13, 0.061);
    for (const s of [-1, 1])
      slide.profile(
        side,
        s * w * 0.608,
        0.229,
        [
          [back - 0.569, top - 0.163],
          [back + 0.123, top - 0.648],
          [back + 0.127, 2.189],
          [back - 0.341, 2.073],
        ],
        0.044,
      );
    frame.box(de ? edge : blue, 0, 2.231, back + 0.145, 0.38, 0.915, 0.271, 0.068, -0.36);
    for (let i = 0; i < 5; i++) frame.box(black, 0, 2.217 + i * 0.072, back + 0.292 - i * 0.025, 0.32, 0.031, 0.028);
    frame.box(side, 0, 1.765, back + 0.145, 0.934, 0.216, 0.552, 0.081, -0.191);
  } else {
    slide.box(black, 0, 2.537, back, 0.719, 0.766, 0.094, 0.132);
    for (let i = 0; i < 7; i++) slide.box(blue, 0, 2.284 + i * 0.083, back + 0.049, 0.569, 0.027, 0.019);
  }
  let tip = front - (usp ? 0.249 : 0.055);
  if (usp && silenced) {
    frame.barrel(oxide, bore, tip - 2.328, 0.563, 4.914);
    for (const d of [0.134, 0.314, 0.517, 4.052, 4.434, 4.736]) frame.barrel(iron, bore, tip - d, 0.588, 0.061);
    tip -= 4.785;
  }
  const group = frame.build(),
    moving = slide.build();
  moving.name = 'slide';
  group.add(moving);
  group.userData.muzzle = [0, bore, tip];
  return group;
}

function knife() {
  const { build, box, profile, wheel, barrel } = workshop();
  barrel(rubber, 0, 0.051, 0.523, 3.71);
  for (let i = 0; i < 12; i++) barrel(oxide, 0, 1.631 - i * 0.264, 0.565, 0.119);
  barrel(blue, 0, 1.984, 0.681, 0.219);
  box(blue, 0, 0, -1.859, 0.729, 2.187, 0.298, 0.092, -0.131);
  wheel(oxide, -0.36, 0, -1.831, 0.19, 0.078);
  // Clipped point, spine, primary grind and contrasting sharpened edge.
  profile(
    blue,
    0,
    0.213,
    [
      [-1.956, 0.814],
      [-6.483, 0.777],
      [-8.932, 0.323],
      [-7.16, -0.591],
      [-6.11, -0.843],
      [-2.031, -0.843],
    ],
    0.027,
  );
  for (const s of [-1, 1]) {
    profile(iron, s * 0.128, 0.05, [
      [-2.32, 0.191],
      [-6.525, 0.239],
      [-8.89, 0.316],
      [-7.104, -0.567],
      [-6.061, -0.806],
      [-2.32, -0.806],
    ]);
    profile(polished, s * 0.158, 0.032, [
      [-2.342, -0.667],
      [-6.179, -0.67],
      [-7.201, -0.462],
      [-8.922, 0.321],
      [-7.144, -0.6],
      [-6.117, -0.838],
      [-2.342, -0.838],
    ]);
    profile(oxide, s * 0.134, 0.042, [
      [-2.789, 0.544],
      [-6.504, 0.545],
      [-7.087, 0.381],
      [-2.94, 0.352],
    ]);
  }
  const group = build();
  group.rotation.z = 0.221;
  group.scale.y = 1.14;
  group.userData.muzzle = [0, 0, -8.93];
  return group;
}

export function sidearm(id, silenced) {
  const key = id + (silenced ? '-sil' : '');
  if (!cache.has(key)) cache.set(key, id === 'knife' ? knife() : pistol(id, silenced));
  return cache.get(key).clone();
}
