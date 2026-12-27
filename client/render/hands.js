// Fingerless leather gloves. Poses are in scaled weapon space, before bob,
// recoil or reload. The support hand stays on the grip with either barrel.
import * as THREE from '/vendor/three.module.js';
import { finish, parts } from './view-finish.js';

const X = [1, 0, 0],
  Y = [0, 1, 0],
  Z = [0, 0, 1];
const poses = {
  // Grip [centre x, y, z, half-width, half-depth], optional index reach,
  // then underside of the fore-end [x, y, z, half-width].
  ak47: { grip: [0, 1.1, 2.13, 0.38, 0.5], index: 0.55, rest: [0, 2.41, -6.15, 0.65] },
  m4a1: { grip: [0, 0.94, 1.91, 0.46, 0.64], index: 0.26, rest: [0, 2.65, -6.055, 0.684] },
  mp5: { grip: [0, 0.72, 1.822, 0.45, 0.603], index: 0.277, rest: [0, 2.356, -5.551, 0.65] },
  awp: { grip: [0, -0.16, 1.34, 0.49, 0.52], index: 0.04, rest: [0, 1.49, -8.19, 0.709] },
  glock: { grip: [0, 0.12, 0.52, 0.52, 0.85] },
  usp: { grip: [0, 0.13, 0.59, 0.69, 0.95] },
  p228: { grip: [0, 0.07, 0.71, 0.609, 0.935] },
  fiveseven: { grip: [0, 0.1, 0.766, 0.568, 0.931] },
  elite: { grip: [0, 0.068, 0.797, 0.594, 0.984] },
  deagle: { grip: [0, 0.06, 0.76, 0.76, 1.05] },
};

// Each fore-end has its own support point. The moving parts of a gun
// use the same local axes as the hand and never scale with the camera.
for (const [id, z, y, reach, width] of [
  ['m3', 1.85, 1.88, -7.21, 0.732],
  ['xm1014', 1.85, 1.87, -7.31, 0.69],
  ['mac10', 0.61, 1.71, -3.55, 0.44],
  ['tmp', 0.61, 1.635, -3.92, 0.486],
  ['ump45', 1.85, 2.38, -5.616, 0.722],
  ['p90', 0.586, 1.916, -5.578, 0.836],
  ['galil', 1.85, 2.335, -6.32, 0.79],
  ['famas', 0.051, 2.17, -5.957, 0.829],
  ['aug', 0.051, 1.733, -5.204, 0.493],
  ['sg552', 1.85, 2.376, -5.533, 0.744],
  ['sg550', 1.85, 2.336, -7.72, 0.727],
  ['scout', 0.731, 1.718, -7.62, 0.762],
  ['g3sg1', 1.85, 2.081, -7.941, 0.714],
  ['m249', 1.85, 2.031, -7.079, 0.886],
])
  poses[id] = { grip: [0, id === 'scout' ? -0.084 : 0.764, z, 0.457, 0.657], index: z - 1.534, rest: [0, y, reach, width] };
const cache = new Map();
const sleeves = [null, finish('cloth', 0x786042, 0.84), finish('cloth', 0x364355, 0.84)];
export function hands(id, team) {
  if (!cache.has(id)) cache.set(id, buildHands(id));
  const result = cache.get(id).clone();
  result.traverse((mesh) => {
    if (mesh.material === sleeves[1]) mesh.material = sleeves[team] || sleeves[2];
  });
  return result;
}

function buildHands(id) {
  let batch = parts();
  const rifle = !!poses[id]?.rest;
  const hide = finish('leather', 0x211f17, 0.72);
  const pad = finish('leather', 0x302d22, 0.77);
  const trim = finish('cloth', 0x171710, 0.85);
  const thread = finish('cloth', 0x665d46, 0.78);
  const skin = finish('skin', 0x9c7a50, 0.81);
  skin.vertexColors = true;
  const nail = finish('skin', 0xa88155, 0.78);
  const sleeve = sleeves[1];

  // Join elliptical sections along a centreline. A fixed reference axis
  // keeps seams on the same side as the knuckles bend around a grip.
  function loft(material, rings, axis = X, steps = 8, forearm = false) {
    const points = rings.map((r) => new THREE.Vector3(...r));
    const pos = [],
      uv = [],
      indices = [],
      colors = [];
    let length = 0;
    for (let i = 0; i < rings.length; i++) {
      const [, , , w, h = w] = rings[i];
      const p = points[i];
      if (i) length += p.distanceTo(points[i - 1]);
      const along = new THREE.Vector3()
        .subVectors(points[Math.min(i + 1, rings.length - 1)], points[Math.max(0, i - 1)])
        .normalize();
      const up = new THREE.Vector3().crossVectors(along, new THREE.Vector3(...axis)).normalize();
      const side = new THREE.Vector3().crossVectors(up, along);
      for (let j = 0; j <= steps; j++) {
        const a = (2 * Math.PI * j) / steps;
        let radius = 1,
          vein = 0,
          tone = 1;
        if (forearm) {
          // Extensor tendons and a shallow winding vein, fading towards the sleeve.
          const t = i / (rings.length - 1);
          vein = Math.max(0, 1 - Math.abs(a - 1.52 - 0.24 * Math.sin(t * 7) - 0.48 * t) * 5.2) * Math.sin(t * Math.PI);
          tone += 0.151 * Math.cos(5 * a + t * 1.9) + 0.085 * Math.sin(7 * a + t);
          radius += 0.045 * Math.cos(a * 3 + t) + 0.031 * Math.sin(a * 6 - 2 * t) + 0.032 * vein;
        }
        const v = p
          .clone()
          .addScaledVector(side, w * radius * Math.cos(a))
          .addScaledVector(up, h * radius * Math.sin(a));
        pos.push(v.x, v.y, v.z);
        uv.push(j / steps, length / (forearm ? 8 : 3.8));
        if (material === skin) {
          // Contact shade below a cuff or a hem, also in low quality.
          const shade = tone * (rings[i][5] ?? (i === 0 ? 0.42 : i === 1 ? 0.76 : 1));
          colors.push(shade * (1 - 0.23 * vein), shade * (1 - 0.08 * vein), shade);
        }
        if (i && j < steps) {
          const k = i * (steps + 1) + j;
          indices.push(k - steps - 1, k - steps, k, k, k - steps, k + 1);
        }
      }
    }
    // Cap open sections. The thumb and knuckles can be seen end-on.
    const last = (rings.length - 1) * (steps + 1);
    for (let j = 1; j < steps - 1; j++) {
      if (rings[0][3]) indices.push(0, j + 1, j);
      if (rings.at(-1)[3]) indices.push(last, last + j, last + j + 1);
    }
    const geo = new THREE.BufferGeometry();
    geo.setIndex(indices);
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    if (colors.length) geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    batch.add(material, geo);
  }
  function oval(m, x, y, z, w, h, d, tilt = 0) {
    batch.add(m, new THREE.SphereGeometry(1, 12, 8).scale(w, h, d).rotateX(tilt).translate(x, y, z));
  }

  function arm(x, y, z, left) {
    const dx = left ? (rifle ? -1.225 : -0.94) : 0.48;
    const ring = (t, r) => [x + t * dx, y - t * 0.632, z + t, r, r * 0.91];
    const armRings = Array.from({ length: 16 }, (_, i) => {
      const t = i / 15;
      return [
        ...ring(-0.068 + t * 5.86, 1.084 + t * 0.524 + 0.147 * Math.sin(t * Math.PI)),
        Math.min(1, 0.23 + 5.34 * t, 0.21 + 7 * (1 - t)),
      ];
    });
    loft(skin, armRings, X, 16, true);
    loft(
      hide,
      [ring(-0.88, 0.69), ring(-0.41, 1.16), ring(-0.134, 1.198), ring(0.24, 1.224), ring(0.392, 1.283), ring(0.465, 1.221)],
      X,
      16,
    );
    loft(trim, [ring(0.291, 1.283), ring(0.333, 1.32), ring(0.489, 1.325), ring(0.553, 1.057)], X, 16);
    loft(pad, [ring(0.336, 1.307), ring(0.363, 1.343), ring(0.46, 1.351), ring(0.49, 1.321)], X, 16);
    loft(thread, [ring(0.456, 1.352), ring(0.483, 1.352)], X, 16);
    loft(
      sleeve,
      [
        ring(5.32, 1.397),
        ring(5.4, 1.872),
        ring(6.11, 1.851),
        ring(6.26, 1.768),
        ring(7.21, 1.931),
        ring(12, 2.05),
        ring(19, 2.25),
      ],
      X,
      16,
    );
  }

  // Thumb along the visible side of the gun. Raised hem, exposed joint,
  // crease at the last knuckle, and a short nail set into the pad.
  function thumb(x, y, z, size = 1) {
    const ring = (u, v, t, r) => [x + u * size, y + v * size, z + t * size, r * size, 0.88 * r * size];
    loft(hide, [
      ring(0.95, -1.21, 1.97, 0.12),
      ring(0.79, -0.91, 1.68, 0.48),
      ring(0.49, -0.57, 1.38, 0.62),
      ring(0.23, -0.44, 1.01, 0.63),
      ring(0.065, -0.16, 0.61, 0.51),
      ring(0.02, -0.045, 0.27, 0.41),
      ring(0, 0, 0, 0.35),
    ]);
    loft(pad, [ring(0.045, -0.09, 0.41, 0.46), ring(0.035, -0.065, 0.33, 0.455), ring(0.03, -0.06, 0.29, 0.43)]);
    // The thumb web joins the palm on the near side.
    if (id !== 'knife') oval(hide, x + 0.14, y - 0.76, z + 0.8, 0.58, 0.72, 0.86, 0.33);
    loft(trim, [ring(0, -0.04, 0.14, 0.39), ring(0, 0, 0, 0.38), ring(0, 0, -0.045, 0.32)]);
    loft(skin, [
      ring(0, -0.01, 0.06, 0.34),
      ring(0, 0.035, -0.24, 0.35),
      ring(0.015, 0.08, -0.42, 0.31),
      ring(0.035, 0.08, -0.48, 0.29),
      ring(0.07, 0.105, -0.58, 0.315),
      ring(0.14, 0.12, -0.94, 0.265),
      ring(0.19, 0.12, -1.08, 0.185),
      ring(0.21, 0.12, -1.15, 0),
    ]);
    oval(nail, x - 0.118 * size, y + 0.222 * size, z - 0.777 * size, 0.072 * size, 0.098 * size, 0.207 * size);
  }

  function triggerHand([x, y, z, width, front], pistol, index) {
    const r = pistol ? 0.83 : 0.58;
    loft(hide, [
      [x + r, y, z - 0.51, 0.41, 0.94],
      [x + r, y, z + 0.33, 0.59, 1.24],
      [x + 0.51, y, z + 1.04, 0.89, 1.29],
      [x + 0.36, y - 0.17, z + 1.55, 1.02, 1.14],
      [x + 0.43, y - 0.49, z + 2.04, 0.93, 0.93],
      [x + 0.75, y - 0.79, z + 2.4, 0.75, 0.7],
    ]);
    arm(x + 0.67, y - 0.69, z + 2.27, false);
    const thumbHeight = pistol ? 1.04 : id === 'awp' ? 0.404 : 0.973;
    thumb(x - width - 0.247, y + thumbHeight, z + (pistol ? 0.69 : 0.32), 0.969);
    oval(hide, x - 0.21, y + 0.14, z + 1.51, 0.85, 1.08, 0.81);
    oval(pad, x - 0.35, y + 0.26, z + 1.54, 0.72, 0.97, 0.76);
    // The index sits higher and reaches farther forward than the curled fingers.
    for (let i = 0; i < 4; i++) {
      const h = y + 0.87 - i * 0.56;
      const t = z - front + (i - 1) * (pistol ? 0.13 : 0.21);
      const side = x - width - 0.2;
      if (!i) {
        const reach = index ?? t - 0.25;
        loft(
          hide,
          [
            [x + r, h, z + 0.24, 0.34],
            [x + r, h, t, 0.33],
            [x + r - 0.09, h, reach + 0.14, 0.29],
          ],
          Y,
        );
        loft(
          skin,
          [
            [x + r, h, reach + 0.21, 0.28],
            [x + 0.31, h, reach, 0.255],
            [x, h, reach, 0.23],
            [x - 0.19, h, reach + 0.06, 0.16],
            [x - 0.22, h, reach + 0.11, 0],
          ],
          Y,
        );
        continue;
      }
      loft(
        hide,
        [
          [x + r, h, z + 0.36, 0.34],
          [x + r + 0.05, h, t + 0.39, 0.32],
          [x + r - 0.08, h, t, 0.335],
          [x + 0.09, h, t - 0.23, 0.32],
        ],
        Y,
      );
      loft(
        skin,
        [
          [x + 0.2, h, t - 0.22, 0.28],
          [x - 0.14, h, t - 0.245, 0.289],
          [side + 0.21, h, t - 0.16, 0.29],
          [side, h, t + 0.09, 0.29],
          [side - 0.01, h, t + 0.33, 0.265],
          [side, h, t + 0.39, 0.25],
          [side, h, t + 0.49, 0.26],
          [side + 0.055, h + 0.03, t + 0.74, 0.185],
          [side + 0.09, h + 0.03, t + 0.85, 0],
        ],
        Y,
      );
      oval(nail, side - 0.202, h + 0.025, t + 0.56, 0.045, 0.14, 0.174);
    }
    if (!pistol || id === 'elite') return;
    // The second hand cups the knuckles below the trigger guard.
    loft(hide, [
      [x - 1.07, y - 0.38, z - 1.31, 0.2, 0.7],
      [x - 1.25, y - 0.43, z - 0.7, 0.48, 1.08],
      [x - 1.19, y - 0.51, z + 0.34, 0.74, 1.12],
      [x - 0.95, y - 0.74, z + 1.07, 0.96, 1.05],
      [x - 1.02, y - 1.08, z + 1.75, 0.85, 0.8],
    ]);
    thumb(x - 1.22, y + 0.439, z - 0.341, 0.786);
    oval(hide, x - 0.98, y - 0.34, z + 1.35, 0.83, 0.99, 0.89);
    oval(trim, x - 1.63, y - 0.38, z + 0.15, 0.41, 0.86, 0.81, 0.35);
    oval(pad, x - 1.7, y - 0.36, z + 0.15, 0.38, 0.74, 0.73, 0.35);
    for (let i = 0; i < 7; i++) {
      const t = i / 6;
      oval(thread, x - 2.065 + (t - 0.5) ** 2 * 0.31, y + 0.03 - 0.49 * t, z - 0.29 + t, 0.04, 0.018, 0.052, 0.45);
    }
    for (let i = 0; i < 4; i++) {
      const h = y + 0.23 - i * 0.54,
        t = z - 1.23 + i * 0.11;
      oval(pad, x - 1.35, h, t + 0.31, 0.385, 0.29, 0.62);
      loft(
        hide,
        [
          [x - 1.32, h, t + 0.28, 0.32],
          [x - 1.17, h, t - 0.17, 0.29],
          [x - 0.87, h, t - 0.3, 0.28],
        ],
        Y,
      );
      loft(
        skin,
        [
          [x - 0.98, h, t - 0.29, 0.24],
          [x - 0.41, h, t - 0.38, 0.25],
          [x + 0.44, h, t - 0.33, 0.22],
          [x + 0.95, h, t + 0.06, 0],
        ],
        Y,
      );
    }
    arm(x - 1.11, y - 1.12, z + 1.86, true);
  }

  function cradle([x, y, z, r]) {
    // A broad, tapered gauntlet with a short rolled edge at the wrist.
    // The palm cups the bottom and the thumb rests high against the near face.
    const u = x - r;
    arm(u - 0.79, y - 1.001, z + 1.527, true);
    loft(hide, [
      [u - 0.14, y + 0.13, z - 1.632, 0.213, 0.392],
      [u - 0.244, y + 0.119, z - 1.271, 0.425, 0.786],
      [u - 0.379, y - 0.096, z - 0.72, 0.695, 1.034],
      [u - 0.356, y - 0.248, z + 0.18, 0.902, 1.187],
      [u - 0.478, y - 0.601, z + 1.021, 1.154, 1.204],
      [u - 0.62, y - 0.878, z + 1.523, 1.147, 1.092],
      [u - 0.911, y - 1.13, z + 1.978, 0.962, 0.906],
    ]);
    loft(pad, [
      [u - 0.581, y + 0.214, z - 1.034, 0.103, 0.31],
      [u - 0.879, y - 0.016, z - 0.42, 0.112, 0.554],
      [u - 1.044, y - 0.242, z + 0.26, 0.124, 0.586],
      [u - 1.313, y - 0.646, z + 0.891, 0.097, 0.533],
      [u - 1.48, y - 0.876, z + 1.26, 0.072, 0.165],
    ]);
    // The cuff stitches lie at an angle to the grain of the leather.
    for (let i = 0; i < 7; i++) {
      const t = i / 7;
      oval(thread, u - 1.008 - 0.668 * t, y - 0.03 - 0.482 * t, z - 0.19 + 1.411 * t, 0.032, 0.027, 0.065, 0.36);
    }
    for (let i = 0; i < 4; i++) {
      const t = z - 1.137 + i * 0.71,
        top = y + 1.032 - i * 0.045;
      const a = x + r + 0.228;
      loft(
        hide,
        [
          [u - 0.351, y - 0.32, t, 0.447],
          [x, y - 0.398, t, 0.417],
          [a - 0.146, y - 0.213, t, 0.391],
          [a, y + 0.27, t, 0.351],
        ],
        Z,
      );
      loft(
        skin,
        [
          [a - 0.07, y + 0.093, t, 0.337],
          [a, y + 0.59, t, 0.329],
          [a - 0.04, top, t, 0.294],
          [a - 0.284, top + 0.286, t, 0.274],
          [a - 0.539, top + 0.4, t, 0.19],
          [a - 0.713, top + 0.45, t, 0],
        ],
        Z,
      );
    }
    loft(hide, [
      [u - 0.401, y - 0.488, z + 1.492, 0.628],
      [u - 0.51, y + 0.133, z + 0.631, 0.682],
      [u - 0.49, y + 0.529, z - 0.113, 0.568],
      [u - 0.44, y + 0.853, z - 0.682, 0.456],
    ]);
    loft(trim, [
      [u - 0.45, y + 0.797, z - 0.598, 0.469],
      [u - 0.412, y + 0.929, z - 0.731, 0.453],
    ]);
    loft(skin, [
      [u - 0.439, y + 0.872, z - 0.632, 0.413],
      [u - 0.377, y + 1.094, z - 0.891, 0.411],
      [u - 0.285, y + 1.28, z - 1.126, 0.349],
      [u - 0.209, y + 1.444, z - 1.263, 0.26],
      [u - 0.132, y + 1.461, z - 1.413, 0.181],
    ]);
  }

  function knifeGrip() {
    // Closed fist around a horizontal handle. The blade is rolled separately.
    arm(0.86, -0.56, 2.25, false);
    loft(hide, [
      [0.52, -0.1, -0.59, 0.55, 0.66],
      [0.59, -0.13, -0.18, 0.79, 0.94],
      [0.64, -0.17, 0.77, 0.93, 1.01],
      [0.64, -0.27, 1.55, 1.08, 1.02],
      [0.54, -0.39, 2.04, 1.04, 0.93],
      [0.84, -0.59, 2.64, 0.69, 0.65],
    ]);
    for (let i = 0; i < 4; i++) {
      const t = -0.41 + i * 0.636;
      const x = -0.71 + 0.012 * i;
      loft(
        hide,
        [
          [0.69, -0.47, t, 0.37],
          [0.06, -0.83, t, 0.36],
          [x + 0.21, -0.79, t, 0.35],
          [x, -0.55, t, 0.334],
          [x - 0.079, -0.26, t, 0.334],
          [x - 0.08, -0.13, t, 0.326],
        ],
        Z,
      );
      loft(
        trim,
        [
          [x - 0.077, -0.219, t, 0.352],
          [x - 0.08, -0.084, t, 0.324],
        ],
        Z,
      );
      loft(
        skin,
        [
          [x - 0.08, -0.208, t, 0.29],
          [x - 0.07, -0.133, t, 0.299],
          [x - 0.09, -0.06, t, 0.311],
          [x - 0.072, 0.04, t, 0.289],
          [x - 0.042, 0.14, t, 0.31],
          [x + 0.06, 0.37, t, 0.29],
          [x + 0.34, 0.52, t, 0.23],
          [x + 0.52, 0.53, t, 0],
        ],
        Z,
      );
    }
    loft(hide, [
      [0.8, 0.29, -0.32, 0.44],
      [0.33, 0.54, 0.16, 0.56],
      [0.14, 0.56, 1.04, 0.69],
      [0.07, 0.28, 1.92, 0.59],
      [0.48, -0.21, 2.39, 0.51],
    ]);
    thumb(-0.43, 0.86, 0.48, 0.94);
  }

  function grenadeGrip() {
    // In the inspection view the palm follows the canister, with exposed
    // fingertips curling back around its far side.
    const ball = id === 'hegrenade';
    const radius = ball ? 1.52 : 1.17;
    arm(0.796, -0.981, 2.338, false);
    loft(hide, [
      [radius + 0.081, -0.24, -0.597, 0.318, 0.841],
      [radius + 0.271, -0.166, -0.089, 0.491, 1.245],
      [radius + 0.191, -0.221, 0.647, 0.678, 1.298],
      [radius - 0.114, -0.391, 1.253, 0.914, 1.159],
      [0.783, -0.754, 1.981, 1.029, 1.008],
      [0.768, -0.891, 2.515, 0.846, 0.719],
    ]);
    for (let i = 0; i < 4; i++) {
      const y = 0.683 - i * 0.606;
      const r = ball ? radius * Math.sqrt(1 - (y / 1.94) ** 2) : radius;
      const ring = (angle, d) => [(r + 0.236) * Math.cos(angle), y - 0.09 * Math.sin(angle), (r + 0.236) * Math.sin(angle), d];
      const joint = -1.372 + i * 0.04;
      loft(hide, [ring(0.155, 0.392), ring(-0.355, 0.404), ring(-0.874, 0.364), ring(joint, 0.314)], Y);
      loft(trim, [ring(joint + 0.1, 0.34), ring(joint - 0.02, 0.327)], Y);
      loft(
        skin,
        [
          ring(joint, 0.308),
          ring(-1.718, 0.317),
          ring(-2.127, 0.292),
          ring(-2.512 + i * 0.05, 0.257),
          ring(-2.611 + i * 0.05, 0),
        ],
        Y,
      );
    }
    thumb(-0.831, 0.623, ball ? 1.279 : 0.938, 0.872);
  }

  function followThrough() {
    arm(0.6, -0.79, 1.81, false);
    loft(hide, [
      [0.59, -0.75, 2.1, 0.65],
      [0.59, -0.52, 1.36, 1.026, 0.87],
      [0.51, -0.11, 0.6, 1.04, 0.48],
      [0.43, 0, 0.012, 1.18, 0.39],
      [0.41, 0, -0.13, 0.99, 0.18],
    ]);
    for (let i = 0; i < 4; i++) {
      const x = -0.443 + i * 0.559,
        reach = [1.6, 1.78, 1.67, 1.28][i];
      const joint = (t, r) => [x + (i - 1.6) * 0.178 * t, -0.16 * t * t, -reach * t, r, r * 0.92];
      loft(hide, [joint(-0.15, 0.329), joint(0.18, 0.298), joint(0.4, 0.267)]);
      loft(trim, [joint(0.33, 0.29), joint(0.41, 0.277)]);
      loft(skin, [joint(0.38, 0.258), joint(0.58, 0.265), joint(0.88, 0.213), joint(0.97, 0.186), joint(1.03, 0)]);
    }
    loft(
      hide,
      [
        [0.176, -0.33, 1.122, 0.566],
        [-0.543, -0.43, 0.689, 0.491],
        [-0.821, -0.508, 0.148, 0.327],
      ],
      Y,
    );
    loft(
      skin,
      [
        [-0.781, -0.51, 0.196, 0.302],
        [-1.126, -0.654, -0.153, 0.311],
        [-1.239, -0.684, -0.447, 0.267],
        [-1.241, -0.681, -0.619, 0],
      ],
      Y,
    );
  }
  if (id === 'open') followThrough();
  else if (id === 'knife') knifeGrip();
  else if (['hegrenade', 'flashbang', 'smokegrenade'].includes(id)) grenadeGrip();
  else if (id === 'c4') {
    for (const side of [-1, 1]) {
      arm(side * 2.79, -0.81, 2.4, side < 0);
      oval(hide, side * 2.53, -0.35, 1.69, 0.87, 1.13, 1.65);
      loft(skin, [
        [side * 2.5, 0.69, 1.9, 0.4],
        [side * 2.12, 1.14, 1.54, 0.36],
        [side * 2.01, 1.34, 0.77, 0.31],
        [side * 2, 1.31, 0.55, 0],
      ]);
    }
  } else {
    const pose = poses[id];
    triggerHand(pose.grip, !pose.rest, pose.index);
    if (rifle) {
      const result = batch.build();
      batch = parts();
      cradle(pose.rest);
      const support = batch.build();
      support.name = 'support';
      // Pivot at the centre of the grip to transfer this hand to the magazine.
      support.position.fromArray(pose.rest);
      for (const mesh of support.children) mesh.position.sub(support.position);
      result.add(support);
      return result;
    }
  }
  return batch.build();
}
