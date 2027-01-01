// The lattice: blocks, districts, and which land is which.
import { hash, hash01, rng, noise } from '../../core/rng.js';
import { forget } from '../shapes.js';
import { rebuild } from '../build.js';
import { S } from '../../core/size.js';

export const RISE = 0.165; // LV: storey height

export function H(x, z) {
  return 0; // one continuous ground, shared by every room, so doors always line up
  const L = noise(x / 62 + 9.3, z / 62 - 4.1, 1) * 5 + noise(x / 24, z / 24, 2) * 0.55;
  const i = Math.floor(L),
    f = L - i,
    t = Math.min(1, Math.max(0, (f - 0.27) / 0.5)),
    q = Math.min(1, Math.max(0, (Math.hypot(x - 18, z - 18) - 17) / 16)); // they put the door in the one flat place
  return (i + t * t * (3 - 2 * t)) * 1.7 * q * q * (3 - 2 * q);
}
export const H1 = H;
export const corner = (i, j) => [i * S + (hash01(i, j, 11) - 0.5) * 9, j * S + (hash01(i, j, 12) - 0.5) * 9];

// How much there is of each kind of place. w: how often one is picked. size: how far across, against the rest. start: the two that are always there, at the door.
// land: blocks (36 m) from the middle of one country to the next. tools/map.html moves these about and shows what comes of it
export const TUNE = {
  land: 4,
  w: {
    office: 24,
    warren: 13,
    home: 11,
    hood: 5,
    shaft: 6.8,
    blank: 11,
    classic: 18,
    archive: 10,
    hotel: 11,
    market: 12,
  },
  size: { market: 1.4 },
  start: { office: 1, classic: 1 },
  bare: false,
  rock: 0.25,
  basement: { w: 36, size: 1.6 },
  wells: 1,
  pits: 1,
  halves: 0,
  ramps: 1,
  blend: 1,
};
export const retune = () => {
  lands.clear();
  forget();
  rebuild();
};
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
const lands = new Map();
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
