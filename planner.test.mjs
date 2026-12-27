// SPDX-License-Identifier: Apache-2.0
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { leastMoves, upgradeOptions } from './planner.mjs';

const report = JSON.parse(readFileSync(new URL('./evidence/report.json', import.meta.url), 'utf8'));
const { slotrule } = report.matinee.data;

test('the published C upgrade can keep Quarry in A, and upgrading F moves only Tide', () => {
  const { matinee, evening } = report;
  const baseline = matinee.result.allocation;
  const before = structuredClone(report);
  assert.equal(leastMoves(matinee.data, baseline), null);
  assert.deepEqual(leastMoves(evening.data, baseline), {
    allocation: ['C', 'A', 'B', 'D', 'E', 'F'], moves: 4
  });
  const options = upgradeOptions(matinee.data);
  assert.deepEqual(options.map(o => [o.room, o.feature, o.moves]), [
    ['F', 'HFR', 1], ['E', 'HFR', 2], ['D', 'HFR', 3], ['C', 'HFR', 4]
  ]);
  assert.deepEqual(options.map(o => o.allocation.join('')), ['FABCDE', 'EABCDF', 'DABCEF', 'CABDEF']);
  assert.deepEqual(report, before);
});

test('a removed room costs one move, filling an empty slot costs none', () => {
  const data = { slotrule, titlelist: { A: ['CC'], B: ['AD'] }, screenlist: { X: ['AD'], Y: ['CC'] } };
  assert.deepEqual(leastMoves(data, ['Closed', null]), { allocation: ['Y', 'X'], moves: 1 });
  assert.deepEqual(leastMoves(data, ['X', 'Y']), { allocation: ['Y', 'X'], moves: 2 });
});

test('equal-cost upgrades appear once each and a two-feature deficit cannot be repaired in one step', () => {
  const data = {
    slotrule, titlelist: { A: ['CC'], B: ['CC', 'CC'] },
    screenlist: { X: ['CC'], Y: ['other'], Z: [] }
  };
  const options = upgradeOptions(data);
  assert.deepEqual(options.map(o => o.room).sort(), ['Y', 'Z']);
  for (const o of options) {
    assert.equal(o.feature, 'CC');
    assert.equal(o.moves, 0);
    assert.deepEqual(o.allocation, ['X', o.room]);
  }
  assert.deepEqual(upgradeOptions({ ...data, titlelist: { A: ['CC'], B: ['AD', 'HFR'] } }), []);
});

test('every 3×3 graph and every partial baseline agree with a direct search of the six permutations', () => {
  const rooms = ['X', 'Y', 'Z'];
  const baselines = [];
  const choices = [null, ...rooms];
  for (const a of choices) for (const b of choices) for (const c of choices) {
    const used = [a, b, c].filter(r => r !== null);
    if (new Set(used).size === used.length) baselines.push(Object.freeze([a, b, c]));
  }
  assert.equal(baselines.length, 34);
  const permutations = baselines.filter(plan => !plan.includes(null));
  const titles = ['A', 'B', 'C'];
  const titlelist = Object.fromEntries(titles.map(t => [t, [t]]));
  for (let mask = 0; mask < 512; mask++) {
    const fits = (i, j) => Boolean(mask & (1 << (3 * i + j)));
    const screenlist = Object.fromEntries(rooms.map((r, j) => [r, titles.filter((_, i) => fits(i, j))]));
    const feasible = permutations.filter(plan => plan.every((r, i) => fits(i, rooms.indexOf(r))));
    for (const baseline of baselines) {
      const label = 'mask ' + mask + ' baseline ' + JSON.stringify(baseline);
      const result = leastMoves({ titlelist, screenlist, slotrule }, baseline);
      if (!feasible.length) {
        assert.equal(result, null, label);
        continue;
      }
      const cost = plan => plan.filter((r, i) => baseline[i] !== null && baseline[i] !== r).length;
      assert.ok(result && result.allocation.length === 3, label);
      assert.ok(feasible.some(plan => plan.every((r, i) => result.allocation[i] === r)), label);
      assert.equal(result.moves, cost(result.allocation), label);
      assert.equal(result.moves, Math.min(...feasible.map(cost)), label);
    }
  }
});

test('spare rooms can preserve a late booking and malformed baselines are rejected', () => {
  const data = { slotrule, titlelist: { X: [], Y: [] }, screenlist: { A: [], B: [], C: [] } };
  assert.deepEqual(leastMoves(data, ['C', 'A']), { moves: 0, allocation: ['C', 'A'] });
  for (const invalid of [null, [], ['A'], ['A', 'A'], [null, 3], new Array(2)]) {
    assert.throws(() => leastMoves(data, invalid), /baseline|room name/);
  }
});
