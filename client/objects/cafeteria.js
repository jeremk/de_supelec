// The cafeteria in the south hall. Local y starts at the customer's edge
// of the worktop and goes towards the staff. All dimensions in inches.
import { TAU } from './shape.js';
import { WHITE, DARK, STEEL, RIM, RUBBER, LEAF2, C } from './colors.js';
import { cafeUV } from './cafe-print.js';

function box(m, color, a, b, radius = 0) {
  m.use(color);
  m.block(a, b, radius, { fine: 1 });
}

function shadow(m, x, y, z, width, depth = width) {
  m.use('contact');
  m.sheet((u, v) => [x + width * (u - 0.5), y + depth * (v - 0.5), z + 0.025], 1, 1, { uv: (u, v) => [u, v] });
}

function print(m, name, x, y, z, w, h) {
  m.use('cafe');
  m.sheet((u, v) => [x + (u - 0.5) * w, y, z + v * h], 1, 1, { uv: (u, v) => cafeUV(name, u, v) });
}

// A printed band wrapped around a cup or a bottle.
function band(m, name, x, y, z, radius, top, height) {
  m.use('cafe');
  m.sheet((u, v) => {
    const a = TAU * u, d = radius + (top - radius) * v;
    return [x + d * Math.cos(a), y + d * Math.sin(a), z + v * height];
  }, 12, 1, { uv: (u, v) => cafeUV(name, u, v) });
}

function muffin(m, r, x, y, z, dark) {
  const size = 0.96 + 0.12 * r(), phase = r() * TAU, count = m.coarse ? 8 : 13;
  shadow(m, x + 0.12, y + 0.23, z, 5.85, 6);
  // Pleated liners with a dark rim below the overhanging crust.
  band(m, dark ? 'brown' : 'gold', x, y, z, 1.52 * size, 1.97 * size, 2.45);
  const rings = [[1.94, 2.32, -0.5], [2.26, 2.67, 0.15], [1.84, 3.48, 0.76], [1.06, 3.98, 0.93]];
  const first = m.b.pos.length / 3, face = dark ? 'cocoa' : 'vanilla';
  for (const [radius, h, nz] of rings) {
    for (let i = 0; i < count; i++) {
      const a = i * TAU / count, c = Math.cos(a), s = Math.sin(a);
      const d = radius * size * (0.945 + 0.1 * r()), n = Math.sqrt(1 - nz * nz);
      const uv = cafeUV(face, 0.5 + radius * Math.cos(a + phase) * 0.216, 0.5 + radius * Math.sin(a + phase) * 0.216);
      m.vertex([x + c * d, y + s * d, z + h + 0.18 * r()], [c * n, s * n, nz], uv);
    }
  }
  const cap = m.vertex([x, y, z + 4.2 + 0.2 * r()], [0, 0, 1], cafeUV(face, 0.5, 0.5));
  for (let i = 0; i < count; i++) {
    let a = first + i, b = first + (i + 1) % count;
    for (let k = 1; k < rings.length; k++, a += count, b += count)
      m.b.idx.push(a, b, b + count, a, b + count, a + count);
    m.b.idx.push(a, b, cap);
  }
  // Some chips stick out of the crumb even in silhouette.
  if (!m.coarse) for (let j = 0; j < 5; j++) {
    const a = phase + 2.4 * j, d = 0.45 + 1.19 * r(), s = 0.14 + 0.09 * r();
    const u = x + d * Math.cos(a), v = y + d * Math.sin(a), h = z + 4.34 - 0.24 * d * d;
    box(m, C.glassBrown, [u - s, v - s, h - 0.22], [u + s, v + s, h + 0.13]);
  }
}

// Split baguette. Round off just the ends and curve the cut crust over the fillings.
function sandwich(m, r, x, y, z, ham) {
  const length = 12.1 + r() * 0.7, tilt = (r() - 0.5) * 0.17, phase = r() * TAU;
  const point = (u, depth, h) => {
    const dx = (u - 0.5) * length;
    return [x + dx - depth * tilt, y + depth + tilt * dx, z + h];
  };
  shadow(m, x, y, z, length * 1.4, 6);
  m.use('cafe');
  for (const top of [false, true]) {
    m.sheet((u, v) => {
      const a = (top ? v : v - 1) * Math.PI;
      const end = Math.min(1, Math.max(0, Math.min(u, 1 - u)) * 7);
      const radius = Math.sqrt(end * (2 - end)) * (1 + 0.035 * Math.sin(u * 18 + phase));
      const cut = top ? 2.25 + 0.12 * Math.sin(u * 10 + phase) : 1;
      return point(u, -1.82 * radius * Math.cos(a), cut + radius * Math.sin(a) * (top ? 1.75 : 0.97));
    }, 10, 6, { uv: (u, v) => cafeUV('crust', u, v) });
  }
  function filling(material, h, height, width, ripple) {
    const leaf = material === 'lettuce';
    m.use(leaf ? LEAF2 : 'cafe');
    m.sheet((u, v) => {
      const a = v * TAU, fold = Math.sin(31 * u + phase + Math.cos(a));
      const edge = Math.min(1, Math.min(u, 1 - u) * 10);
      return point(0.035 + u * 0.93, -(width + ripple * fold) * edge * Math.cos(a),
        h + height * Math.sin(a) + ripple * Math.sin(43 * u + phase) * Math.cos(a));
    }, leaf ? 22 : 14, 6, { uv: () => leaf ? [0, 0] : cafeUV(material, 0.5, 0.5) });
  }
  filling(ham ? 'ham' : 'chicken', 1.36, 0.53, 1.87, 0.18);
  if (!ham) filling('tomato', 1.82, 0.24, 1.98, 0.08);
  filling(ham ? 'cheese' : 'lettuce', 2.06, 0.29, 2.03, ham ? 0.12 : 0.29);
}

// The curved glass lives in the two func_breakable entities of cafeteria.map.
// These rails, trays and lights stay put when the glass shatters.
function pastryCase(m, r, look) {
  const savoury = look === 'sandwichs';
  box(m, RIM, [-48, -0.6, 0], [48, 35, 2.1], 0.4);
  box(m, STEEL, [-47.8, -0.9, 0.3], [47.8, 0, 1.7]);
  box(m, 'glow', [-47, -0.95, 1.7], [47, -0.5, 2.1]);
  const rim = [[0, 1], [0, 9], [1, 15], [3, 20], [6, 24], [10, 27], [15, 29], [35, 29]];
  for (const s of [-1, 1]) {
    const x = s * 47.4;
    box(m, RIM, [x - 0.7, 32, 1], [x + 0.7, 35, 29], 0.2);
    m.use(STEEL); m.tube(rim.map(([y, z]) => [x, y, z]), 0.68, 7, 1.4);
    m.use(DARK); m.tube(rim.map(([y, z]) => [x - s * 0.59, y + 0.18, z - 0.22]), 0.32, 5, 1);
    // End supports for the middle shelf.
    box(m, STEEL, [x - 0.5, 4, 13.5], [x + 0.5, 33, 14.6]);
    box(m, STEEL, [s * 24 - 0.5, 32, 2], [s * 24 + 0.5, 34, 28]);
  }
  box(m, STEEL, [-48, 14.2, 28.5], [48, 16, 29.5], 0.32);
  box(m, STEEL, [-48, 31, 28], [48, 35, 29.5], 0.3);
  box(m, 'glow', [-46, 14.7, 27.9], [46, 16, 28.6]);
  box(m, 'glow', [-46, 8, 13.3], [46, 9.5, 14]);
  for (const upper of [false, true]) {
    const z = upper ? 15 : 2.5, edge = upper ? 6 : 1;
    box(m, C.grey, [-47, edge, z - 1], [47, 34.9, z], 0.26);
    box(m, STEEL, [-47, edge - 0.2, z - 1.35], [47, edge + 0.4, z + 0.18], 0.13);
    for (const s of [-1, 1]) {
      const x = s * 23, dark = s < 0;
      box(m, RIM, [x - 22.2, edge + 1, z], [x + 22.2, 31, z + 0.65], 0.25);
      box(m, C.card, [x - 21.6, edge + 1.8, z + 0.63], [x + 21.6, 30, z + 0.72]);
      if (savoury) {
        for (let row = 0; row < 4; row++) for (let i = -1; i <= 1; i++) {
          sandwich(m, r, x + i * 13.9 + r() * 0.4, edge + 4.8 + row * 5.55, z + 0.72, dark);
        }
      } else for (let row = 0; row < 2; row++) for (let i = 0; i < 7; i++) {
        const mx = x + (i - 3) * 5.84 + (r() - 0.5) * 0.66;
        const my = edge + 5.4 + row * 7.2 + r() * 0.53;
        muffin(m, r, mx, my, z + 0.72, dark);
      }
      if (upper) {
        const tag = savoury ? (dark ? 'hamTag' : 'chickenTag') : (dark ? 'chocolateTag' : 'vanillaTag');
        const half = savoury ? 10 : 7;
        box(m, C.black, [x - half, 4.9, z - 2.95], [x + half, 5.6, z + 0.35], 0.13);
        print(m, tag, x, 4.85, z - 2.91, half * 2 - 0.1, 3.22);
      }
    }
  }
}

function cups(m, x, y, z, count) {
  const rim = 0.39 * count;
  shadow(m, x, y, z, 5.5);
  if (count > 1) band(m, 'cups', x, y, z, 1.94, 1.94, rim);
  m.use(WHITE);
  m.turn([x, y, z], [[1.94, rim], [1.32, 4.1 + rim], [0, 4.1 + rim]], 12);
}

function grinder(m, x) {
  shadow(m, x, 19, 0, 13, 23);
  box(m, RUBBER, [x - 5, 11, 0], [x + 5, 28, 1.6], 0.6);
  box(m, C.paintBlack, [x - 4.6, 16, 1], [x + 4.6, 27, 16], 1.2);
  m.use(RIM); m.turn([x, 21, 15], [[4, 0], [5, 1], [5, 3], [3, 3]], 16);
  band(m, 'beans', x, 21, 18, 3, 6, 9.5);
  m.use(C.glassBrown); m.turn([x, 21, 27.5], [[6, 0], [6, 1], [0, 1]], 16);
  m.use(C.black); m.turn([x, 21, 28], [[6.2, 0], [6.2, 1], [5, 1.5], [0, 1.5]], 16);
  box(m, STEEL, [x - 2, 12, 8], [x + 2, 17, 15], 0.6);
  box(m, C.black, [x - 2.4, 11.6, 11], [x + 2.4, 13, 14.8], 0.3);
}

// Two brewing groups, portafilters, hot water wand and cup warmer.
function espresso(m, x) {
  shadow(m, x, 17.5, 0, 46, 34);
  box(m, RUBBER, [x - 16, 6, 0], [x + 16, 32, 2], 0.7);
  box(m, C.paintBlack, [x - 16, 17, 1.5], [x + 16, 32, 23], 1.6);
  box(m, STEEL, [x - 14, 16.7, 2], [x + 14, 18, 15], 0.4);
  box(m, RIM, [x - 16, 6.5, 1.7], [x + 16, 18, 3], 0.4);
  for (let i = -15; i <= 15; i++) box(m, STEEL, [x + i, 7, 3], [x + i + 0.52, 16.6, 3.2]);
  box(m, C.paintBlack, [x - 16.5, 6.5, 14], [x + 16.5, 31.7, 24], 1.36);
  box(m, STEEL, [x - 16, 6.35, 18], [x + 16, 8, 22.8], 0.5);
  box(m, STEEL, [x - 16, 7.2, 23.8], [x + 16, 31, 24.5], 0.3);
  for (const s of [-1, 1]) {
    const u = x + s * 6;
    box(m, DARK, [u - 4.6, 6, 18.5], [u + 4.6, 7, 22.2], 0.35);
    for (let i = -2; i <= 2; i++) {
      box(m, i ? C.lens : 'screen', [u + i * 1.68 - 0.6, 5.86, 19.5], [u + i * 1.68 + 0.6, 6.1, 21.1]);
    }
    m.use(STEEL);
    m.turn([u, 11, 10], [[0, 0], [0.55, 0], [0.55, 1.5], [2.4, 1.8], [3, 3.3], [3, 4.1]], 14);
    m.tube([[u, 9, 12.5], [u + s * 0.85, 6.1, 12]], 0.46);
    m.tube([[x + s * 13.5, 11, 15], [x + s * 14, 9, 11], [x + s * 15, 7, 5]], 0.32);
    m.use(RUBBER);
    m.tube([[u + s * 0.85, 6.1, 12], [u + s * 2.9, 0.8, 11], [u + s * 3, 0.6, 11]], 0.8);
    m.turn([x + s * 13.5, 5.5, 20.3], [[0, 0], [1.8, 0], [1.8, 1.5]], 12, 1);
    m.use(WHITE);
    m.turn([u, 11, 3.25], [[0, 0], [2.8, 0.1], [2.9, 0.4], [1.2, 0.35], [1.2, 0.5], [1.8, 2.8], [1.62, 2.8], [1.4, 1.65], [0, 1.6]], 14);
    m.tube([[u + s * 1.4, 11, 5.45], [u + s * 2.55, 11, 5.6], [u + s * 2.4, 11, 4.4], [u + s * 1.35, 11, 4.4]], 0.18);
  }
  m.use(STEEL);
  m.tube([[x - 15, 25, 24.5], [x - 15, 25, 27], [x + 15, 25, 27], [x + 15, 25, 24.5]], 0.32);
  m.turn([x, 6.05, 16.4], [[0, 0], [1.73, 0], [1.73, 0.65]], 18, 1);
  m.use(WHITE);
  m.turn([x, 5.94, 16.4], [[0, 0], [1.42, 0]], 18, 1);
  m.use(C.tail);
  m.tube([[x, 5.86, 16.4], [x + 0.74, 5.86, 17.27]], 0.1, 5);
  for (let i = 0; i < 5; i++) cups(m, x - 11.8 + i * 5.8, 16, 24.5, 1);
}

function coffeeBar(m, r, look) {
  if (look === 'filter') {
    shadow(m, -14, 17, 0, 32, 33);
    // Tall stainless filter brewer, cup below the tap and paper napkins.
    box(m, C.black, [-24, 6, 0], [-4, 29, 1.7], 0.4);
    box(m, DARK, [-23, 18, 1.7], [-5, 29, 29], 1.2);
    m.use(STEEL);
    m.turn([-14, 15, 7], [[0, 0], [7, 0.7], [7.6, 2], [7.6, 19], [6, 20], [0, 20]], 22);
    m.use(C.paintBlack);
    for (const z of [8, 23, 26]) m.turn([-14, 15, z], [[7.5, 0], [7.86, 0.3], [7.86, 1.3], [7.4, 1.55]], 22);
    box(m, C.glassBrown, [-24, 6, 26.5], [-4, 29, 30], 1.3);
    box(m, RIM, [-15, 4.4, 7.9], [-13, 9, 11], 0.45);
    box(m, RUBBER, [-14.7, 3.7, 10.8], [-13.3, 5.6, 13.9], 0.25);
    m.use(STEEL);
    m.tube([[-18.4, 8.6, 10], [-18.4, 7.3, 10], [-18.4, 7.3, 22], [-18.4, 8.6, 22]], 0.36);
    for (const s of [-1, 1]) {
      const x = -14 + s * 8;
      m.use(RUBBER);
      m.tube([[x, 15, 22.8], [x + s * 1.8, 15, 22.8], [x + s * 1.8, 15, 17.1], [x, 15, 17.1]], 0.66);
    }
    m.use(WHITE);
    m.turn([-14, 5.4, 1.7], [[0, 0], [1.32, 0], [1.77, 2.72], [1.62, 2.72], [1.38, 1.12], [0, 1.12]], 16);
    box(m, STEEL, [-17, 2, 1.35], [-11, 7, 1.7], 0.15);
    for (let i = 0; i < 3; i++) cups(m, 7 + i * 5.4, 19, 0, 14 - 3 * i);
    box(m, C.paper, [5, 3, 0], [14, 11, 3], 0.42);
    for (let i = 0; i < 4; i++) box(m, WHITE, [5.1, 2.83, i * 0.65], [13.9, 9, i * 0.65 + 0.48]);
  } else {
    grinder(m, -37);
    espresso(m, -14.5);
    shadow(m, 12, 16, 0, 18, 19);
    box(m, C.card, [6, 9, 0], [18, 23, 5], 0.4);
    for (let i = 0; i < 10; i++) box(m, WHITE, [6.6 + i, 10, 5], [7.1 + i, 22, 7 + r()]);
    for (let i = 0; i < 3; i++) cups(m, 25 + i * 5.7, 12 + i * 1.6, 0, [22, 16, 9][i]);
  }
}

function drinksCooler(m) {
  box(m, C.paintBlack, [-20, 0, 0], [20, 23, 48], 1.8);
  box(m, C.paintWhite, [-18.4, -0.2, 5], [18.4, 1, 45.7], 0.55);
  // A deep, cool white lining just behind the rows of drinks.
  box(m, 'screen', [-17, -0.3, 6], [17, 0.1, 44]);
  for (const s of [-1, 1]) {
    const x = s * 18;
    box(m, C.black, [x - 1.9, -9, 0], [x + 1.9, 2, 47.8], 1);
    box(m, 'screen', [x - 0.32, -9, 6], [x + 0.32, -8.8, 44]);
  }
  box(m, C.paintBlack, [-20, -9, 44], [20, 5, 48], 0.85);
  box(m, C.black, [-20, -9, 0], [20, 4, 5.8], 0.6);
  for (let i = 0; i < 4; i++) box(m, RIM, [-17, -9.13, 1 + i], [11, -9, 1.23 + i]);
  box(m, 'screen', [13, -9.2, 2], [17, -9, 4.1]);
  for (let j = 0; j < 4; j++) {
    const z = 6.5 + j * 9.45;
    box(m, STEEL, [-17, -8.6, z - 0.9], [17, -0.4, z], 0.17);
    box(m, 'screen', [-16.7, -8.6, z - 0.35], [16.7, -8, z]);
    for (let k = -4; k <= 4; k++) {
      const x = k * 3.46;
      if (j === 1) {
        m.use(STEEL);
        m.turn([x, -5, z], [[1.2, 0], [1.55, 0.25], [1.55, 6.4], [1.33, 6.7], [0, 6.7]], 10);
        band(m, k < 2 ? 'soda' : 'juice', x, -5, z + 0.3, 1.57, 1.57, 6.1);
      } else {
        const water = j === 3;
        m.use(water ? C.lens : j === 2 ? C.glassGreen : C.glassBrown);
        m.turn([x, -5, z], [[1.38, 0], [1.5, 0.4], [1.46, 5.4], [0.73, 6.5], [0.7, 7.7]], 10);
        band(m, water ? 'water' : 'juice', x, -5, z + 1.9, 1.51, 1.51, 3);
        m.use(water ? C.shellBlue : C.book4);
        m.turn([x, -5, z + 7.6], [[0.8, 0], [0.8, 0.88], [0, 0.88]], 8);
      }
    }
  }
  m.use('coolerGlass');
  m.sheet((u, v) => [-17 + 34 * u, -9 + v * 0.1, 5 + v * 40], 1, 1, { uv: () => [0, 0] });
  m.use(STEEL);
  m.tube([[-16.5, -9, 12], [-16.5, -11.2, 12], [-16.5, -11.2, 36], [-16.5, -9, 36]], 0.57);
}

// Joinery, back wall and suspended strip lights, relative to the centre of the counter.
function fitout(m) {
  const cream = 'ash';
  box(m, RIM, [-187.5, -0.5, 0.1], [187.5, 0, 5]);
  for (const [a, b, pastry] of [[-187.5, -153.5], [-153.5, -57.5, true], [-57.5, 4.5], [4.5, 100.5, true], [100.5, 187.5]]) {
    const top = pastry ? 32 : 38;
    m.use(cream); m.block([a, -0.86, 4.9], [b, 35, top - 1], 0.28, { fine: 1, grain: 2 });
    box(m, STEEL, [a, -1.02, 4.5], [b, -0.55, 5.1]);
    if (pastry) {
      box(m, RIM, [a, -1.65, 12], [b, -0.9, top]);
      box(m, WHITE, [a + 0.75, -2.05, 12.6], [b - 0.75, -1.2, 27.2], 0.45);
      box(m, cream, [a + 1, -2.18, 27.3], [b - 1, -1.4, 31.9], 0.32);
      box(m, 'glow', [a + 1, -2.25, 30.9], [b - 1, -1.5, 31.55]);
      for (let k = 0; k < 2; k++) box(m, STEEL, [a + 1, -2.3, 27.4 + k], [b - 1, -1.5, 27.72 + k]);
    } else {
      box(m, STEEL, [a, -1.25, 35.6], [b, 35.2, 37.25], 0.35);
      box(m, WHITE, [a, -2, 37.12], [b, 35.8, 38], 0.3);
      if (b - a > 40) box(m, C.card, [(a + b) / 2, -0.94, 5], [(a + b) / 2 + 0.18, -0.8, 35.7]);
    }
  }
  // Existing worktops on both sides of the recess are 37 inches off the floor.
  for (const [a, b] of [[-187, -75.5], [8.5, 187]]) {
    box(m, STEEL, [a, 117, 36.3], [b, 153, 37.25], 0.22);
    for (let x = a; x < b; x += 28) {
      box(m, cream, [x, 117.5, 4], [Math.min(b, x + 27.6), 118, 36]);
      box(m, RIM, [x + 3, 116.9, 31], [Math.min(b, x + 11), 118, 31.65]);
    }
  }
  for (const x of [-187.2, 187.2]) box(m, WHITE, [x - 0.29, 34.8, 92], [x + 0.29, 154, 140]);
  box(m, WHITE, [187, 29, 37], [187.45, 154, 92]);
  // Brushed valance, tiled backsplash, service hatch and a cafe clock.
  box(m, cream, [-187, 141, 93], [187, 153.5, 113], 0.45);
  box(m, RIM, [-187, 140.4, 91.3], [187, 153, 93], 0.26);
  for (let j = 0; j < 5; j++) box(m, 2, [-186, 153.3, 40 + j * 10], [186, 153.6, 40.2 + j * 10]);
  for (let i = -18; i <= 18; i++) box(m, 2, [10 * i, 153.3, 37.5], [10 * i + 0.2, 153.6, 90]);
  box(m, RIM, [-67, 151, 24], [-3, 153, 91.3]);
  box(m, C.black, [-65, 150.6, 25], [-5, 151.2, 89.5]);
  box(m, 'oak', [-67.8, 136, 37], [-2, 153, 38.5], 0.22);
  box(m, 'oak', [-66, 142, 64], [-3, 151, 65.2]);
  for (let i = 0; i < 5; i++) cups(m, -16 - i * 5, 145, 65.2, 4 + i);
  m.use(DARK);
  m.turn([-36, 140.5, 102], [[0, -0.6], [8.6, -0.6], [8.6, 0.7]], 32, 1);
  m.use('cafe');
  m.sheet((u, v) => [-36 + 7.6 * v * Math.cos(TAU * u), 139.8, 102 + 7.6 * v * Math.sin(-TAU * u)], 32, 1,
    { uv: (u, v) => cafeUV('clock', 0.5 + 0.5 * v * Math.cos(TAU * u), 0.5 + 0.5 * v * Math.sin(-TAU * u)) });
  box(m, 'oak', [-176, 150, 43], [-133, 153, 86], 0.45);
  print(m, 'menu', -154.5, 149.9, 44.5, 40, 40);
  for (const x of [-106, 42, 90]) {
    const w = x === -106 ? 14 : 21;
    for (const z of [40, 62]) {
      box(m, 'oak', [x - w, 139, z], [x + w, 153.5, z + 1.15], 0.2);
      for (let i = -2; i < 3; i++) cups(m, x + i * 5.3, 145, z + 1.15, 6 + (i + 2) * 2);
    }
  }
  // Syrup pumps on the far end of the service bench.
  for (let i = 0; i < 4; i++) {
    const x = 170 + i * 3.8;
    shadow(m, x, 129, 37.25, 4.7);
    m.use(i % 2 ? C.glassBrown : C.glassGreen);
    m.turn([x, 129, 37.25], [[1.52, 0], [1.7, 0.6], [1.7, 8], [0.65, 9.5], [0.65, 11.5]], 12);
    m.use(i % 2 ? C.card : C.paper);
    m.turn([x, 129, 37.25], [[1.74, 2.2], [1.74, 6.7]], 12);
    m.use(WHITE);
    m.tube([[x, 129, 48.5], [x, 129, 50.2], [x - 1.35, 128, 50.2]], 0.22, 6);
  }
  for (const x of [-186, 186]) box(m, cream, [x - 1.5, -1, 38], [x + 1.5, 40, 137], 0.35);
  for (const x of [-122, 0, 122]) {
    for (const d of [-33, 33]) box(m, RIM, [x + d, 13, 98], [x + d + 0.28, 13.28, 141]);
    box(m, STEEL, [x - 46, 9.5, 98], [x + 46, 17.5, 100.6], 0.35);
    box(m, 'glow', [x - 45, 10, 95.7], [x + 45, 17, 98.2], 0.4);
  }
}

export default {
  pastryCase: { name: 'Vitrine de la cafétéria', on: 'floor', looks: ['muffins', 'sandwichs'], draw: pastryCase },
  coffeeBar: { name: 'Service du café', on: 'floor', looks: ['espresso', 'filter'], draw: coffeeBar },
  drinksCooler: { name: 'Vitrine à boissons', on: 'floor', looks: [''], draw: drinksCooler },
  cafeFitout: { name: 'Comptoir de la cafétéria', on: 'floor', looks: [''], draw: fitout },
};
