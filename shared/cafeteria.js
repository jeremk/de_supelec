// The server decides when an interaction starts. Both sides move the same solid
// door from those timestamps, including for a player who joins mid-slide.
import { traceAABB } from './collision.js';
import { angleVectors } from './pmove.js';
import { PLAYER_MAXS } from './constants.js';
import { eyePosition } from './sim.js';

export const POUR_MS = 3400;
const SLIDE_MS = 550, REACH = 80;

export class Cafeteria {
  constructor(world) {
    this.world = world;
    this.state = {};
    this.door = world.brushEnts.find(b => b.keys.targetname === 'cafe_service');
    this.targets = [];
    if (!this.door) return;
    this.frame = { id: 'door', min: [...this.door.mins], max: [...this.door.maxs] };
    this.targets.push(this.frame);
    // The machines face the hall (+Y). Include the spout and a little
    // tolerance above the controls, so aiming straight ahead works too.
    for (const e of world.map.entities) {
      if (e.kind !== 'coffeeBar') continue;
      const [x, y, z] = e.origin.split(' ').map(Number);
      const filter = e.look === 'filter', cx = x + (filter ? 14 : 14.5), w = filter ? 12 : 18;
      this.targets.push({ id: filter ? 'filter' : 'espresso',
        min: [cx - w, y - 33, z], max: [cx + w, y, z + 31] });
    }
  }

  action(st, view, now) {
    if (!this.door) return null;
    const eye = eyePosition(st);
    for (const { id, min, max } of this.targets) {
      if (min.some((v, i) => eye[i] < v - REACH || eye[i] > max[i] + REACH)) continue;
      const { forward } = angleVectors(view.pitch, view.yaw);
      const end = eye.map((v, i) => v + REACH * forward[i]);
      const hit = traceAABB(eye, end, min, max);
      if (!hit || hit.startsolid || this.world.traceLine(eye, end).fraction + 0.001 < hit.fraction) continue;
      if (id === 'door') {
        if (now - this.state.slide < SLIDE_MS) return null;
        return this.state.open ? 'close' : 'open';
      }
      return now - this.state[id] < POUR_MS ? null : id;
    }
    return null;
  }

  // The door slides into the wall along -Y. Keep the broad phase bounds
  // together with the origin used by the detailed traces.
  move(now) {
    if (!this.door) return;
    const { slide, open } = this.state;
    const t = slide == null ? 1 : Math.max(0, Math.min(1, (now - slide) / SLIDE_MS));
    const { min, max } = this.frame;
    const offset = (min[1] - max[1]) * (open ? t : 1 - t);
    this.door.origin[1] = offset;
    this.door.mins[1] = min[1] + offset;
    this.door.maxs[1] = max[1] + offset;
  }

  // Check the whole opening, not just the moving edge, before advancing.
  occupied(players) {
    const { min, max } = this.frame;
    for (const p of players.values()) {
      if (!p.alive) continue;
      const ext = PLAYER_MAXS[p.sim.usehull];
      if (p.sim.origin.every((v, i) => v + ext[i] > min[i] && v - ext[i] < max[i])) return true;
    }
    return false;
  }

  use(action, now, players) {
    if (action === 'open' || action === 'close') {
      if (action === 'close' && this.occupied(players)) return false;
      this.state.open = action === 'open';
      this.state.slide = now;
    } else this.state[action] = now;
    return true;
  }

  step(now, players) {
    const s = this.state;
    if (s.slide == null) return false;
    const reopen = !s.open && this.door.origin[1] !== 0 && this.occupied(players);
    if (reopen) {
      s.open = true;
      s.slide = now - Math.max(0, SLIDE_MS - (now - s.slide));
    }
    this.move(now);
    return reopen;
  }
}
