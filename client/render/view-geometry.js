// Original first-person meshes. Y is up, the muzzle points down -Z.
// Dimensions here already include the view-model scale used by the hand poses.
import * as THREE from '/vendor/three.module.js';
import { RoundedBoxGeometry } from '/vendor/jsm/geometries/RoundedBoxGeometry.js';
import { stripReflection } from './view-light.js';
import { finish, parts } from './view-finish.js';

const PI = Math.PI;

// Tint and roughness travel with the vertices, so dozens of different pieces
// of hardware can share one draw call. A lighter bevel catches moving light.
function alloyShader(shader) {
  stripReflection(shader);
  shader.vertexShader =
    'attribute float sheen; attribute vec4 panel; varying float vSheen; varying vec4 vPanel;\n' +
    shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vSheen = sheen; vPanel = panel;');
  shader.fragmentShader =
    'varying vec4 vPanel; varying float vSheen;\n' +
    shader.fragmentShader.replace(
      '#include <roughnessmap_fragment>',
      `
      #include <roughnessmap_fragment>
      float grain = sampledDiffuseColor.g;
      // Painted wear on the four sides of a plate. Fade it on thin parts
      // and leave a band of grime just inside the highlighted lip.
      vec2 inset = vPanel.zw - abs(vPanel.xy);
      float d = min(inset.x, inset.y);
      float lip = (1. - smoothstep(0., 0.046, d)) * smoothstep(0.033, 0.095, min(vPanel.z, vPanel.w));
      float wear = smoothstep(0.62, 1., grain);
      float stain = 0.65 + 0.35 * smoothstep(0.01, 0.16, d);
      // Broad value shifts remain legible on a flat receiver at game scale.
      float slope = vPanel.y / max(vPanel.w, 0.001);
      float band = 1. - smoothstep(0., 0.46, abs(slope - 0.54));
      diffuseColor.rgb *= stain * (0.725 + 0.42 * wear + band * 0.31 + 0.09 * slope);
      diffuseColor.rgb += vec3(1.,.958,.796) * (lip * (0.012 + wear * 0.048)
        + 0.054 * smoothstep(0.961, 1., grain) + max(vSheen - 0.6, 0.) * wear * 0.44);
      roughnessFactor = clamp(0.82 - 0.69 * vSheen + (0.835 - grain) * 0.69 - lip * 0.16, 0.32, 0.93);
    `,
    );
}

export const iron = [0x55544c, 0.42],
  blue = [0x363633, 0.42],
  oxide = [0x242420, 0.21];
export const bright = [0x99978a, 0.65],
  edge = [0x797668, 0.58],
  black = [0x101113, 0.04];
export const walnut = [0x995230, 0, 'wood'],
  red = [0x512d1c, 0, 'wood'];
export const rubber = [0x1d1c19, 0, 'polymer'];
const steel = finish('steel', 0xffffff, 0.53, 0.43);
steel.onBeforeCompile = alloyShader;
const materials = {
  steel,
  wood: finish('wood', 0xffffff, 0.67),
  polymer: finish('polymer', 0xffffff, 0.61, 0.08),
};
materials.wood.onBeforeCompile = stripReflection;
for (const m of Object.values(materials)) m.vertexColors = true;

export function workshop(curved = false) {
  const batch = parts();
  const color = new THREE.Color();
  function add([tint, polish, surface = 'steel'], geometry, chamfer = false) {
    const geo = geometry.index ? geometry.toNonIndexed() : geometry;
    // Keep broad facets on tubes and a crisp split normal on every bevel.
    geo.computeVertexNormals();
    const { position: p, normal: n, uv, shade } = geo.attributes;
    const colors = new THREE.BufferAttribute(new Float32Array(p.count * 3), 3);
    if (!geo.attributes.panel) {
      // Off the plate, use a large fixed distance so the mask stays neutral.
      const panel = new THREE.BufferAttribute(new Float32Array(p.count * 4), 4);
      for (let i = 0; i < p.count; i++) panel.setXYZW(i, 0, 0, 1, 1);
      geo.setAttribute('panel', panel);
    }
    const sheen = new THREE.BufferAttribute(new Float32Array(p.count), 1);
    color.setHex(tint);
    for (let i = 0; i < p.count; i++) {
      const nx = Math.abs(n.getX(i)),
        ny = Math.abs(n.getY(i)),
        nz = Math.abs(n.getZ(i));
      const worn = chamfer && Math.max(nx, ny, nz) < 0.97 ? 1 : 0;
      const light = (shade ? shade.getX(i) : 1) * (1 + 0.38 * worn);
      colors.setXYZ(i, color.r * light, color.g * light, color.b * light);
      sheen.setX(i, polish + worn * 0.172);
      if (!shade) {
        const end = nz > nx && nz > ny;
        uv.setXY(i, (end ? p.getX(i) : p.getZ(i)) / 3.2, (!end && ny > nx ? p.getX(i) : p.getY(i)) / 2.4);
      }
    }
    geo.deleteAttribute('shade');
    geo.setAttribute('color', colors);
    geo.setAttribute('sheen', sheen);
    batch.add(materials[surface], geo);
  }
  function box(m, x, y, z, w, h, d, radius = 0, tilt = 0, roll = 0) {
    if (curved && h > 3) {
      // Subdivide along Y for the bend. The bevel runs continuously down
      // both sides of each flute, even when the magazine is rocked out.
      const a = w / 2,
        b = d / 2;
      const r = Math.min(a * 0.88, b * 0.88, radius);
      const outline = new THREE.Shape();
      outline.moveTo(a - r, b);
      for (const [u, v] of [
        [-a + r, b],
        [-a, b - r],
        [-a, -b + r],
        [-a + r, -b],
        [a - r, -b],
        [a, -b + r],
        [a, b - r],
      ])
        outline.lineTo(u, v);
      const geo = new THREE.ExtrudeGeometry(outline, { depth: h, steps: 10, bevelEnabled: false });
      add(m, geo.rotateX(-PI / 2).translate(x, y - h / 2, z), true);
      return;
    }
    const bevel = radius * 0.62;
    const geo = bevel ? new RoundedBoxGeometry(w, h, d, 1, bevel) : new THREE.BoxGeometry(w, h, d);
    if (!m[2]) {
      const { position: p, normal: n } = geo.attributes;
      const panel = new THREE.BufferAttribute(new Float32Array(p.count * 4), 4);
      // Local tangential coordinates and half-extents survive batching.
      for (let i = 0; i < p.count; i++) {
        const a = Math.abs(n.getX(i)),
          b = Math.abs(n.getY(i)),
          c = Math.abs(n.getZ(i));
        if (a >= b && a >= c) panel.setXYZW(i, p.getZ(i), p.getY(i), d / 2, h / 2);
        else if (b >= c) panel.setXYZW(i, p.getZ(i), p.getX(i), d / 2, w / 2);
        else panel.setXYZW(i, p.getX(i), p.getY(i), w / 2, h / 2);
      }
      geo.setAttribute('panel', panel);
    }
    add(m, geo.rotateX(tilt).rotateZ(roll).translate(x, y, z), !!radius);
  }
  function barrel(m, y, z, r, length, x = 0) {
    add(m, new THREE.CylinderGeometry(r, r, length, 12).rotateX(PI / 2).translate(x, y, z));
  }
  function wheel(m, x, y, z, r, length) {
    add(m, new THREE.CylinderGeometry(r, r, length, 10).rotateZ(PI / 2).translate(x, y, z));
  }
  function screw(x, y, z, r, slot = false) {
    wheel(black, x, y, z, r * 1.19, 0.029);
    wheel(edge, x - 0.021, y, z, r, 0.045);
    wheel(iron, x - 0.041, y, z, r * 0.81, 0.022);
    if (slot) box(black, x - 0.054, y, z, 0.008, r * 0.24, r * 1.55, 0, z);
  }
  // Loft rounded cross-sections with a continuous grain running along the
  // stock. Each station is [z, centre height, radius X, radius Y, occlusion].
  function shell(m, stations, power = 1, steps = 12) {
    const pos = [],
      uv = [],
      shade = [],
      idx = [];
    const curve = (t) => Math.sign(t) * Math.pow(Math.abs(t), power);
    for (const [z, y, w, h = w, ao = 1] of stations) {
      for (let i = 0; i <= steps; i++) {
        const a = (i * 2 * PI) / steps;
        const k = pos.length / 3;
        pos.push(w * curve(Math.cos(a)), y + h * curve(Math.sin(a)), z);
        shade.push(ao * (0.9 + 0.13 * Math.sin(a)));
        uv.push(z / 7, i / steps);
        if (k > steps && i < steps) idx.push(k - steps - 1, k - steps, k, k, k - steps, k + 1);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setIndex(idx);
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setAttribute('shade', new THREE.Float32BufferAttribute(shade, 1));
    add(m, geo);
    for (const end of [0, stations.length - 1]) {
      const k = end * (steps + 1),
        cap = [];
      for (let j = 1; j < steps - 1; j++) cap.push(k, k + j + (end ? 0 : 1), k + j + (end ? 1 : 0));
      geo.setIndex(cap);
      const face = geo.toNonIndexed();
      face.computeVertexNormals();
      add(m, face);
    }
  }
  // Polygon side profile extruded across the receiver. Points are [z, y].
  function profile(m, x, width, contour, radius = 0) {
    const shape = new THREE.Shape(contour.map(([z, y]) => new THREE.Vector2(-z, y)));
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: width - 2 * radius,
      bevelEnabled: !!radius,
      bevelSize: radius,
      bevelThickness: radius,
      bevelSegments: 1,
    });
    add(m, geo.rotateY(PI / 2).translate(x - width / 2 + radius, 0, 0), !!radius);
  }
  return { add, box, barrel, wheel, screw, shell, profile, build: batch.build };
}
