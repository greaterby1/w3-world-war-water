// the same rooms, whichever way they are asked for
import { setSeed } from '../src/core/rng.js';
import { make, rebuild } from '../src/world/build.js';
import { refold } from '../src/world/fold.js';
import { clearPlans } from '../src/world/plans.js';
const seed = +process.argv[2] || 7,
  L = [];
for (let i = -3; i < 2; i++)
  for (let j = -2; j < 3; j++) for (const k of [0, -1]) if ((i + j + 9) % 2) L.push([i, j, k]);
const go = l => {
  refold();
  rebuild();
  clearPlans();
  setSeed(seed);
  return new Map(l.flatMap(q => make(...q).map(R => [R.id, JSON.stringify(structuredClone(R))])));
};
const a = go(L),
  b = go([...L].reverse()),
  bad = [...a].filter(([k, v]) => b.get(k) !== v).map(q => q[0]);
console.log('seed', seed, 'rooms', a.size, b.size, 'different', bad.length, bad.slice(0, 5).join(' '));
