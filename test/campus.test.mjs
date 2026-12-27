// Checks on the open campus: the way out by the south door, the halls of residence, no hole outdoors.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openMap, assertUpToDate, reachable, stroll, near, assertNoHole } from './map-tools.mjs';

const campus = openMap('campus');

test('the campus map is up to date with maps/src', () => assertUpToDate(campus));

test('from the hall, through the south door, to the halls of residence and back', () => {
  const way = [[49, -1300, 274], [130, -1492, 274], [49, -1640, 274], [49, -2300, 275], [-900, -2450, 275], [-1640, -2420, 275], [-2700, -2480, 270], [-4100, -2440, 100], [-7000, -2380, 98], [-7180, -1510, 98], [-7400, -1510, 98], [-9000, -1510, 98]];
  near(stroll(campus, ...way), 62);
  near(stroll(campus, ...way.toReversed()), 237);
});

test('the wood lies three metres down: its bank is walked down and up again', () => {
  const down = [[-6500, 762, 98], [-6500, 300, 40], [-6500, -100, -20]];
  near(stroll(campus, ...down), -58);
  near(stroll(campus, ...down.toReversed()), 61);
});

test('residence II: in by one living room, through the landing, out by the other, and into a bedroom', () => {
  const x = -4824, y = -1606; // middle of the block
  const through = [[x + 90, y - 500, 98], [x + 54, y - 430, 98], [x + 25, y - 385, 98], [x + 85, y - 330, 98], [x + 85, y - 200, 98], [x - 32, y - 110, 98], [x - 32, y + 110, 98], [x + 85, y + 200, 98], [x + 85, y + 330, 98], [x + 25, y + 385, 98], [x + 54, y + 430, 98], [x + 90, y + 500, 98]];
  near(stroll(campus, ...through), 60);
  const room = [[x + 85, y + 200, 98], [x + 130, y + 172, 98], [x + 240, y + 172, 98], [x + 240, y + 240, 98]];
  near(stroll(campus, ...room), 62);
});

test('nothing catches a player who slides along the wall of a residence corridor, past its closed doors', () => {
  near(stroll(campus, [-7400, -1510, 98], [-8200, -1510, 98], [-8600, -1300, 98]), 62);
});

test('no hole outdoors: whatever a player looks at is drawn', () => {
  const walk = reachable(campus, 48);
  assert.ok(walk.some(([x, y]) => x < -11000 && y > 4000), 'the far corner can be reached');
  assertNoHole(campus, walk);
});
