// Reads and writes Valve 220 .map files (the format of TrenchBroom, Hammer and J.A.C.K.).
import { cross, sub, norm, dot } from './geom.mjs';

const num = (x) => { const r = Math.round(x); return String(Math.abs(x - r) < 0.0005 ? r + 0 : +x.toFixed(4)); };
const vec = (v) => v.map(num).join(' ');

// entities: [{ keys, brushes: [{ sides: [{ p: 3 points, tex, u: [x,y,z,offset], v, su, sv }] }] }]
export function writeMap(entities, header = '') {
  let out = '// Game: Half-Life\n// Format: Valve\n' + header.replace(/^(?=.)/gm, '// ');
  entities.forEach((e, i) => {
    out += `// entity ${i}\n{\n`;
    for (const [k, v] of Object.entries(e.keys)) out += `"${k}" "${v}"\n`;
    (e.brushes || []).forEach((b, j) => {
      out += `// brush ${j}\n{\n`;
      for (const s of b.sides) out += `${s.p.map((q) => `( ${vec(q)} )`).join(' ')} ${s.tex} [ ${s.u.map((x) => +x.toFixed(5)).join(' ')} ] [ ${s.v.map((x) => +x.toFixed(5)).join(' ')} ] 0 ${+s.su.toFixed(5)} ${+s.sv.toFixed(5)}\n`;
      out += '}\n';
    });
    out += '}\n';
  });
  return out;
}

const N = '(-?[\\d.eE+-]+)', P = `\\(\\s*${N}\\s+${N}\\s+${N}\\s*\\)`, A = `\\[\\s*${N}\\s+${N}\\s+${N}\\s+${N}\\s*\\]`;
const SIDE = new RegExp(`^${P}\\s*${P}\\s*${P}\\s+(\\S+)\\s+${A}\\s*${A}\\s+${N}\\s+${N}\\s+${N}`);

// Sides also get their plane: { n, d }, n outwards.
export function readMap(text, file = '') {
  const ents = [];
  let ent = null, brush = null;
  text.split(/\r?\n/).forEach((raw, ln) => {
    const l = raw.trim();
    if (!l || l.startsWith('//')) return;
    if (l === '{') { if (!ent) ents.push(ent = { keys: {}, brushes: [], file }); else ent.brushes.push(brush = { sides: [], line: ln + 1 }); return; }
    if (l === '}') { if (brush) brush = null; else ent = null; return; }
    if (l[0] === '"') { const m = l.match(/^"([^"]*)"\s+"([^"]*)"/); ent.keys[m[1]] = m[2]; return; }
    const m = brush && l.match(SIDE);
    if (!m) throw new Error(`${file}:${ln + 1}: ligne incomprise: ${l}`);
    const f = (i) => parseFloat(m[i]);
    const p = [[f(1), f(2), f(3)], [f(4), f(5), f(6)], [f(7), f(8), f(9)]];
    brush.sides.push({ p, ...planeOf(p), tex: m[10], u: [f(11), f(12), f(13), f(14)], v: [f(15), f(16), f(17), f(18)], su: f(20), sv: f(21) });
  });
  return ents;
}

// The three points turn clockwise seen from outside (Quake convention).
export function planeOf(p) {
  const n = norm(cross(sub(p[2], p[0]), sub(p[1], p[0])));
  for (let k = 0; k < 3; k++) if (Math.abs(Math.abs(n[k]) - 1) < 1e-7) { const s = Math.sign(n[k]); n.fill(0); n[k] = s; }
  return { n, d: dot(n, p[0]) };
}
