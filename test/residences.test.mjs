// Checks on the match map of the halls of residence.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openMap, assertUpToDate, reachable, assertNoHole } from './map-tools.mjs';

const res = openMap('residences');
const walk = reachable(res, 32);

test('the map is up to date with maps/src', () => assertUpToDate(res));

test('ten free spawns a side, both sites within reach of both teams, and nobody leaves the ground', () => {
  for (const team of [1, 2]) {
    assert.equal(res.world.spawns[team].length, 10);
    for (const { origin: o } of res.world.spawns[team]) {
      assert.ok(!res.world.playerTrace([o[0], o[1], o[2] + 1], [o[0], o[1], o[2] + 1], 0).startsolid, `spawn ${o}`);
      assert.ok(walk.some((p) => Math.hypot(p[0] - o[0], p[1] - o[1]) < 64), `spawn ${o} is cut off`);
    }
  }
  assert.equal(res.world.bombTargets.length, 2);
  for (const site of res.world.bombTargets) assert.ok(walk.some((p) => res.world.inBombTarget(p) === site));
  const out = walk.filter(([x, y]) => x < -10300 || x > -3230 || Math.abs(y) > 2700);
  assert.deepEqual(out.slice(0, 5), []);
});

test('no hole: whatever a player looks at is drawn', () => assertNoHole(res, walk));
