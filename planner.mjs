// SPDX-License-Identifier: Apache-2.0
import { schedule } from './solver.mjs';

// The baseline follows the new title order. Null means no room was promised.
// A closed room may occur in the baseline even if it is gone from screenlist.
export function leastMoves(data, baseline) {
  const { rooms, shows, edges, count } = schedule(data);
  if (!Array.isArray(baseline) || baseline.length !== shows.length ||
      Array.from(baseline).some(r => r !== null && typeof r !== 'string')) {
    throw new TypeError('Expected one room name or null per title');
  }
  const booked = baseline.filter(r => r !== null);
  if (new Set(booked).size !== booked.length) throw new Error('Duplicate baseline room');
  if (count < shows.length) return null;

  // A mask identifies the occupied rooms. Prefixes using the same rooms have
  // identical options for the remaining titles, so retain only the cheapest.
  const bits = new Map(rooms.map((room, j) => [room, 1 << j]));
  let states = new Map([[0, { moves: 0, allocation: [] }]]);
  for (const [i, options] of edges.entries()) {
    const next = new Map();
    for (const [used, plan] of states) {
      for (const room of options) {
        const bit = bits.get(room);
        if (used & bit) continue;
        const mask = used | bit;
        const moves = plan.moves + Number(baseline[i] !== null && baseline[i] !== room);
        if (next.has(mask) && next.get(mask).moves <= moves) continue;
        next.set(mask, { moves, allocation: [...plan.allocation, room] });
      }
    }
    states = next;
  }
  // Rectangular blocks may end with several different sets of occupied rooms.
  return [...states.values()].reduce((a, b) => a.moves <= b.moves ? a : b);
}

// Counterfactuals only. Never modify retrieved records or their receipts.
export function upgradeOptions(data) {
  const { rooms, allocation } = schedule(data);
  const features = new Set(Object.values(data.titlelist).flat());
  const options = [];
  for (const room of rooms) {
    const current = data.screenlist[room];
    for (const feature of features) {
      if (current.includes(feature)) continue;
      const screenlist = { ...data.screenlist, [room]: [...current, feature] };
      const plan = leastMoves({ ...data, screenlist }, allocation);
      if (plan) options.push({ room, feature, ...plan });
    }
  }
  return options.sort((a, b) => a.moves - b.moves);
}
