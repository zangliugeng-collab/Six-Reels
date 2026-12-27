// SPDX-License-Identifier: Apache-2.0
import test from 'node:test';
import assert from 'node:assert/strict';
import { schedule } from './solver.mjs';

const policy = Object.freeze({ slot: 'matinee', capacity: 1, mode: 'all', unknown: 'deny' });
const run = (titlelist, screenlist) => schedule({ titlelist, screenlist, slotrule: policy });

test('a late title can force two earlier titles to move', () => {
  const result = run(
    { A: ['a'], B: ['b'], C: ['c'] },
    { X: ['a', 'c'], Y: ['a', 'b'], Z: ['b'] }
  );
  assert.deepEqual(result.allocation, ['Y', 'Z', 'X']);
  assert.equal(result.count, 3);
  assert.equal(result.upper, 3);
  assert.equal(result.witness, null);
});

test('recomputes eligibility after feature changes without mutating the inputs or old result', () => {
  const titles = { Film: ['3D', 'CC'], Short: ['CC'] };
  const screens = { Main: ['3D', 'CC'], Side: ['CC'] };
  const before = structuredClone({ titles, screens });
  const first = run(titles, screens);
  assert.deepEqual({ titles, screens }, before);
  assert.deepEqual(first.allocation, ['Main', 'Side']);
  assert.deepEqual(run(titles, screens), first);

  screens.Main.pop();
  const outage = run(titles, screens);
  assert.deepEqual(outage.edges, [[], ['Side']]);
  assert.deepEqual(outage.allocation, [null, 'Side']);
  assert.deepEqual(outage.witness, { titles: ['Film'], rooms: [], short: 1 });

  titles.Short[0] = '3D';
  screens.Side.push('3D');
  const restored = run(titles, screens);
  assert.deepEqual(restored.allocation, ['Side', 'Main']);
  assert.equal(restored.witness, null);
  assert.deepEqual(first.edges, [['Main'], ['Main', 'Side']]);
});

test('empty requirements allow any room, duplicates are harmless and unknown features fail closed', () => {
  const result = run(
    { Plain: [], Dub: ['AD', 'AD'], Unknown: ['ad'] },
    { Small: [], Large: ['AD'] }
  );
  assert.deepEqual(result.edges, [['Small', 'Large'], ['Large'], []]);
  assert.deepEqual(result.allocation, ['Small', 'Large', null]);
  assert.deepEqual(result.witness, { titles: ['Unknown'], rooms: [], short: 1 });
});

test('certificate isolates a crowded subset even when there are spare rooms', () => {
  const result = run(
    { A: ['IMAX'], B: ['IMAX'], C: ['IMAX'], D: ['CC'] },
    { Only: ['IMAX'], Other: ['CC'], Spare1: [], Spare2: [], Spare3: [] }
  );
  assert.equal(result.count, 2);
  assert.equal(result.upper, 2);
  assert.deepEqual(result.witness, { titles: ['A', 'B', 'C'], rooms: ['Only'], short: 2 });
});

test('accepts both size limits, including rectangular schedules', () => {
  const dozen = Object.fromEntries(Array.from({ length: 12 }, (_, i) => ['item' + i, []]));
  const crowded = run(dozen, { Only: [] });
  assert.equal(crowded.count, 1);
  assert.equal(crowded.witness.short, 11);
  assert.deepEqual(crowded.witness.titles, Object.keys(dozen));
  assert.equal(run({ Single: [] }, dozen).count, 1);
  const full = run(dozen, dozen);
  assert.equal(new Set(full.allocation).size, 12);
  assert.equal(full.count, 12);
  assert.equal(full.witness, null);
});

test('rejects unsupported or absent policies', () => {
  for (const slotrule of [
    undefined, null, {}, { ...policy, slot: '' }, { ...policy, capacity: 2 },
    { ...policy, capacity: '1' }, { ...policy, mode: 'any' }, { ...policy, unknown: 'allow' }
  ]) {
    assert.throws(() => schedule({ titlelist: { A: [] }, screenlist: { X: [] }, slotrule }),
      /Unsupported show policy/);
  }
});

test('rejects empty and oversized blocks on either side', () => {
  const tooMany = Object.fromEntries(Array.from({ length: 13 }, (_, i) => [i, []]));
  for (const invalid of [{}, tooMany]) {
    assert.throws(() => run(invalid, { X: [] }), RangeError);
    assert.throws(() => run({ A: [] }, invalid), RangeError);
  }
});

test('rejects malformed rows and invalid features on either side', () => {
  for (const row of [null, '3D', {}, [''], ['3D', 1], [null], [false], [[]]]) {
    assert.throws(() => run({ A: row }, { X: [] }), /Invalid feature row/);
    assert.throws(() => run({ A: [] }, { X: row }), /Invalid feature row/);
  }
});

const shows = ['A', 'B', 'C'];
const rooms = ['X', 'Y', 'Z'];

// Every title can take any of three rooms or stay unscheduled. Try all 64
// possibilities directly against the input bits, independent of solver output.
function bruteForce(hasEdge) {
  const options = [null, ...rooms];
  let best = 0;
  for (const a of options) for (const b of options) for (const c of options) {
    const pick = [a, b, c];
    const used = pick.filter(r => r !== null);
    if (new Set(used).size !== used.length) continue;
    if (pick.every((room, i) => room === null || hasEdge(shows[i], room))) {
      best = Math.max(best, used.length);
    }
  }
  return best;
}

test('all 512 three-by-three graphs agree with brute force and certify their optimum', () => {
  for (let graph = 0; graph < 512; graph++) {
    const label = 'graph ' + graph.toString(2).padStart(9, '0');
    const hasEdge = (t, r) => Boolean(graph & (1 << (3 * shows.indexOf(t) + rooms.indexOf(r))));
    // One distinct requirement per title encodes any possible adjacency matrix.
    const titles = Object.fromEntries(shows.map(t => [t, [t]]));
    const screens = Object.fromEntries(rooms.map(r => [r, shows.filter(t => hasEdge(t, r))]));
    const result = run(titles, screens);
    const best = bruteForce(hasEdge);
    assert.deepEqual(result.shows, shows, label);
    assert.deepEqual(result.rooms, rooms, label);
    assert.deepEqual(result.edges, shows.map(t => rooms.filter(r => hasEdge(t, r))), label);
    assert.equal(result.count, best, label);
    assert.equal(result.upper, best, label);
    assert.equal(result.allocation.length, 3, label);
    const assigned = result.allocation.filter(r => r !== null);
    assert.equal(assigned.length, best, label);
    assert.equal(new Set(assigned).size, best, label);
    result.allocation.forEach((r, i) => {
      if (r !== null) assert.ok(rooms.includes(r) && hasEdge(shows[i], r), label);
    });

    const w = result.witness;
    if (best === 3) {
      assert.equal(w, null, label);
      continue;
    }
    assert.ok(w, label);
    assert.ok(w.titles.every(t => shows.includes(t)), label);
    assert.equal(new Set(w.titles).size, w.titles.length, label);
    const neighbors = subset => rooms.filter(r => subset.some(t => hasEdge(t, r)));
    assert.deepEqual([...w.rooms].sort(), neighbors(w.titles), label);
    assert.equal(w.short, w.titles.length - w.rooms.length, label);
    assert.equal(w.short, 3 - best, label);
    // Every smaller nonempty subset of three titles is a singleton or a pair.
    for (const t of shows) {
      for (const subset of [[t], shows.filter(other => other !== t)]) {
        if (subset.length < w.titles.length) {
          assert.ok(subset.length - neighbors(subset).length < w.short, label);
        }
      }
    }
  }
});

test('tables must be mappings',()=>{
  for(const bad of [null, [['X']], 'string']) {
    assert.throws(()=>run(bad,{A:[]}),/mapping/);
    assert.throws(()=>run({Film:[]},bad),/mapping/);
  }
});
