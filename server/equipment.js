// The server owns flight, impacts and exposure. Clients receive only poses,
// blast effects and their own flash duration in the regular snapshot.
import { HITGROUP, SHIELD, SMOKE_LIFE, TICK_DT, WEAPON_INDEX } from '../shared/constants.js';
import { angleVectors } from '../shared/pmove.js';
import { eyePosition } from '../shared/sim.js';
import { rayPlayer } from '../shared/hitzones.js';

const precision = (v) => Math.round(v * 10) / 10;
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const offset = (a, b, t) => a.map((v, i) => v + b[i] * t);

// Intersect the actual plate before the player. A standing target still
// exposes the lower legs. Turning away exposes the back, even when raised.
export function shieldHit(start, dir, target, range) {
  if (!target.guarded) return null;
  const { forward, right } = angleVectors(0, target.yaw);
  const approach = dot(forward, dir);
  if (approach > -0.22) return null;
  const local = start.map((v, i) => v - target.origin[i]);
  const t = Math.max(0, (SHIELD.forward - dot(local, forward)) / approach);
  if (t > range || dot(local, forward) < 0) return null;
  const hit = offset(local, dir, t);
  const center = target.ducked ? SHIELD.crouched - 18 : SHIELD.standing - 36;
  if (Math.abs(dot(hit, right)) > SHIELD.halfWidth || Math.abs(hit[2] - center) > SHIELD.halfHeight) return null;
  return { t, shield: true };
}

export function exposure(world, source, player) {
  const eye = eyePosition(player.sim);
  const delta = source.map((v, i) => v - eye[i]);
  const distance = Math.hypot(...delta);
  if (distance >= 1500 || world.traceLine(source, eye).fraction < 1) return null;
  const facing = dot(delta, angleVectors(player.pitch, player.yaw).forward) >= distance * 0.5;
  const strength = 4 * (1 - distance / 1500);
  return { e: 'blind', alpha: facing ? 1 : 0.78, hold: strength / (facing ? 1.5 : 3.5), fade: strength * (facing ? 3 : 1.75) };
}

export class GrenadeField {
  constructor(room) {
    this.room = room;
    this.active = new Map();
    this.next = 1;
  }
  clear() {
    this.active.clear();
  }
  launch(player, ev, cmd) {
    const pitch = -10 + cmd.pitch * (cmd.pitch < 0 ? 8 / 9 : 10 / 9);
    const { forward } = angleVectors(pitch, cmd.yaw);
    const speed = Math.min(750, (90 - pitch) * 6);
    const start = this.room.world.traceLine(ev.eye, offset(ev.eye, forward, 16));
    const pos = offset(ev.eye, forward, Math.max(0, start.fraction * 16 - 1));
    const g = {
      id: this.next++,
      kind: ev.weapon,
      owner: player,
      team: player.team,
      pos,
      velocity: offset(player.sim.velocity, forward, speed),
      born: this.room.time,
      rest: false,
      smoke: 0,
      lastBounce: -Infinity,
    };
    this.active.set(g.id, g);
    this.room.broadcastEvent({ e: 'lob', w: g.kind, p: player.id });
    return g;
  }
  move(g) {
    const { world, time, players } = this.room;
    const v = g.velocity;
    v[2] -= (g.kind === 'hegrenade' ? 440 : 400) * TICK_DT;
    const speed = Math.hypot(...v);
    if (speed < 0.01) return;
    const dir = v.map((x) => x / speed);
    const tr = world.traceLine(g.pos, offset(g.pos, v, TICK_DT));
    let distance = speed * TICK_DT * tr.fraction;
    let normal = tr.fraction < 1 ? tr.normal : null;
    for (const p of players.values()) {
      if (!p.alive || (p === g.owner && time - g.born < 250)) continue;
      const hit = rayPlayer(g.pos, dir, p.sim.origin, p.sim.usehull === 1, distance);
      if (hit) {
        distance = hit.t;
        normal = dir.map((n) => -n);
      }
    }
    g.pos = offset(g.pos, dir, distance);
    if (!normal) return;
    g.pos = offset(g.pos, normal, 0.35);
    const incoming = dot(v, normal);
    const floor = normal[2] > 0.7;
    const bounce = floor ? 0.44 : 0.54;
    const friction = floor ? 0.77 : 0.87;
    for (let i = 0; i < 3; i++) v[i] = (v[i] - incoming * normal[i]) * friction - incoming * normal[i] * bounce;
    if (floor && Math.abs(v[2]) < 36) {
      v[2] = 0;
      if (Math.hypot(v[0], v[1]) < 25) g.rest = true;
    }
    if (incoming < -65 && time - g.lastBounce > 100) {
      this.room.broadcastEvent({ e: 'bounce', at: g.pos.map(precision), w: g.kind });
      g.lastBounce = time;
    }
  }
  detonate(g) {
    const room = this.room;
    const pos = g.pos;
    const owner = room.players.get(g.owner.id) === g.owner && g.owner.team === g.team ? g.owner : null;
    room.broadcastEvent({ e: 'detonation', at: pos.map(precision), w: g.kind });
    if (g.kind === 'smokegrenade') {
      g.smoke = room.time;
      return;
    }
    this.active.delete(g.id);
    for (const p of room.players.values()) {
      if (!p.alive) continue;
      if (g.kind === 'flashbang') {
        const blind = exposure(room.world, pos, p);
        if (blind) room.sendPrivate(p, blind);
      } else {
        // Classic HE damage penetrates walls. The game's friendly-fire
        // rule still applies if the thrower disconnects or changes team.
        if (g.team === p.team && owner !== p) continue;
        const distance = Math.hypot(...pos.map((v, i) => v - p.sim.origin[i]));
        const damage = 100 * (1 - distance / 350);
        if (damage >= 1) room.applyDamage(p, owner, damage, g.kind, HITGROUP.GENERIC, pos, 0.5);
      }
    }
    if (g.kind === 'hegrenade') {
      for (const b of room.world.brushEnts) {
        if (!b.breakable || b.broken) continue;
        const d = Math.hypot(...pos.map((v, i) => Math.max(b.mins[i] - v, 0, v - b.maxs[i])));
        if (d > 180) continue;
        b.hp -= 100 * (1 - d / 180);
        if (b.hp <= 0) {
          b.broken = true;
          room.worldVersion++;
          room.broadcastEvent({ e: 'glass', i: b.index, p: pos.map(precision) });
        }
      }
    }
  }
  step() {
    const now = this.room.time;
    for (const g of this.active.values()) {
      if (g.smoke) {
        if (now - g.smoke >= SMOKE_LIFE * 1000) this.active.delete(g.id);
        continue;
      }
      if (!g.rest) this.move(g);
      // Smoke waits for the canister to settle. Discard out-of-map objects.
      if (now - g.born >= 1500 && (g.kind !== 'smokegrenade' || g.rest)) this.detonate(g);
      else if (now - g.born > 10000) this.active.delete(g.id);
    }
  }
  snapshot() {
    return Array.from(this.active.values(), (g) => [
      g.id,
      WEAPON_INDEX[g.kind],
      ...g.pos.map(precision),
      g.born,
      g.smoke,
      +g.rest,
    ]);
  }
}
