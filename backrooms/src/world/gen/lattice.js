// The lattice: blocks, districts, and which land is which.
import { hash, hash01, rng } from '../../core/rng.js';
import { S } from '../../core/size.js';
import { TUNE } from '../tune.js';

export const corner = (i, j) => [i * S + (hash01(i, j, 11) - 0.5) * 9, j * S + (hash01(i, j, 12) - 0.5) * 9];

// Each kind of place is a country of its own: a couple of minutes to cross on foot, longer once you count the corners. The door opens into
// the offices, and the famous rooms are always east of there. Inside a country the paint and the carpet change from wing to wing
export function district(ci, cj) {
  let c = cellOf(ci, cj);
  if (
    ![
      [1, 0],
      [0, 1],
      [-1, 0],
      [0, -1],
    ].some(([a, b]) => {
      const q = cellOf(ci + a, cj + b);
      return q[0] === c[0] && q[1] === c[1];
    })
  )
    c = cellOf(ci + 1, cj); // no block on its own
  return {
    type: kindOf(c[0], c[1]),
    lu: c[0],
    lv: c[1],
    land: c[0] + ',' + c[1],
    h: hash(c[0], c[1], 23, hash(Math.floor(ci / 3), Math.floor(cj / 3), 24)),
  };
}
function cellOf(ci, cj) {
  const LAND = TUNE.land,
    sized = Object.values(TUNE.size).some(q => q !== 1),
    n = sized ? 3 : 2,
    gi = Math.floor(ci / LAND),
    gj = Math.floor(cj / LAND);
  let best = 1e9,
    U = 0,
    V = 0;
  for (let a = -n; a <= n; a++)
    for (let b = -n; b <= n; b++) {
      const u = gi + a,
        v = gj + b,
        set = !v && (u === 0 || u === 1),
        x = (set ? u * 0.8 : u + (hash01(u, v, 21) - 0.5) * 0.44) * LAND,
        y = (set ? 0 : v + (hash01(u, v, 22) - 0.5) * 0.44) * LAND,
        k = set ? TUNE.start[u ? 'classic' : 'office'] : sized ? (TUNE.size[kindOf(u, v)] ?? 1) : 1,
        d = ((x - ci) ** 2 + (y - cj) ** 2) / (k * k);
      if (d < best) {
        best = d;
        U = u;
        V = v;
      }
    }
  return [U, V];
}
// no country has the same kind as a neighbour, so none of them run together or repeat
export const lands = new Map();
let landSeed = null;
function kindOf(u, v) {
  const s = hash(9, 9, 25);
  if (s !== landSeed || lands.size > 4000) {
    lands.clear();
    landSeed = s;
  }
  const key = u + ',' + v;
  if (lands.has(key)) return lands.get(key);
  let t;
  if (!v && !u) t = 'office';
  else if (!v && u === 1) t = 'classic';
  else {
    const pass = (u & 1) + (v & 1) * 2,
      no = new Set();
    if (Math.abs(u) < 2 && Math.abs(v) < 2) no.add('office');
    if (Math.abs(u - 1) < 2 && Math.abs(v) < 2) no.add('classic');
    for (let a = -1; a <= 1; a++)
      for (let b = -1; b <= 1; b++)
        if ((a || b) && ((u + a) & 1) + ((v + b) & 1) * 2 < pass) no.add(kindOf(u + a, v + b));
    const w = {};
    for (const k in TUNE.w) if (!no.has(k) && TUNE.w[k] > 0) w[k] = TUNE.w[k];
    t = rng(hash(u, v, 23)).w(Object.keys(w).length ? w : TUNE.w);
  }
  lands.set(key, t);
  return t;
} // regions with a whole other building on top
