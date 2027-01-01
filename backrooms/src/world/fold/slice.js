// Cutting a flat plan out of five dimensions.
import { hash, hash01, noise } from '../../core/rng.js';
import { V, mid, mix } from '../shapes.js';
import { clearPlots } from '../streets.js';
import { clearPlans } from '../plans.js';
import { drafts, patches, pits, ramps, seams, spots, wells, zones } from '../fold.js';

export const L = 17,
  TAU = Math.PI * 2,
  DIR = [0, 1, 2, 3, 4].map(n => V(Math.cos((n * TAU) / 5), Math.sin((n * TAU) / 5))),
  BLOCK = 36;
export const AIR = { void: 1, pit: 1 };
export const tiles = new Map(),
  mem = new Map(),
  malls = new Map(),
  rooms = new Map(),
  raws = new Map();
export const camp = { spot: null };
export const refold = () => {
  spots.clear();
  zones.clear();
  wells.clear();
  ramps.clear();
  patches.clear();
  seams.clear();
  drafts.clear();
  pits.clear();
  clearPlots();
  clearPlans();
  camp.spot = null;
  raws.clear();
  tiles.clear();
  made.clear();
  mem.clear();
  malls.clear();
  rooms.clear();
};
export const cap = (m, n) => {
    if (m.size > n) m.clear();
  },
  smooth = t => t * t * (3 - 2 * t);
export function deep(x, z, y, id) {
  const k = Math.floor(y),
    f = smooth(y - k);
  return noise(x, z, id * 97 + k * 13 + 500) * (1 - f) + noise(x, z, id * 97 + (k + 1) * 13 + 500) * f;
} // a field with a third way to move
const gam = n => hash01(n, 7, 1200) * 0.8 + 0.1; // where the cut is made. Another seed, another cut

const corner5 = K => {
  let x = 0,
    z = 0;
  for (let n = 0; n < 5; n++) {
    x += K[n] * DIR[n].x * L;
    z += K[n] * DIR[n].z * L;
  }
  return V(x + (noise(x / 58, z / 58, 1201) - 0.5) * 17, z + (noise(x / 58 + 31, z / 58, 1202) - 0.5) * 17);
}; // and nothing was built quite straight
const made = new Map(); // a tile is looked at from every square round it, and is only worked out for the first
function make(a, b, ka, kb) {
  const key = (ka + 4096) * 8192 * 25 + (kb + 4096) * 25 + a * 5 + b;
  let t = made.get(key);
  if (!t) {
    cap(made, 40000);
    made.set(key, (t = make0(a, b, ka, kb)));
  }
  return t;
}
function make0(a, b, ka, kb) {
  const g = [0, 1, 2, 3, 4].map(gam),
    A = DIR[a],
    B = DIR[b],
    det = A.x * B.z - A.z * B.x,
    ca = ka - g[a],
    cb = kb - g[b],
    x = (ca * B.z - cb * A.z) / det,
    z = (A.x * cb - B.x * ca) / det,
    K = DIR.map((d, n) => (n === a ? ka : n === b ? kb : Math.ceil(d.x * x + d.z * z + g[n]))),
    at = (p, q) => K.map((v, n) => v + (n === a ? p : n === b ? q : 0)),
    C = [at(0, 0), at(1, 0), at(1, 1), at(0, 1)],
    p = C.map(corner5),
    id = [a, b, ka, kb].join();
  return { id, h: hash(a * 5 + b, ka, kb, 1203), p, v: C.map(c => c.join()), m: mid(p) };
}
// every tile whose middle is in one square of the drawing board. The board is only for keeping track; nothing is lined up with it
export function tilesIn(i, j) {
  const key = i + ',' + j;
  let T = tiles.get(key);
  if (T) return T;
  cap(tiles, 6000);
  T = [];
  const s = 2.5 * L,
    cx = ((i + 0.5) * BLOCK) / s,
    cz = ((j + 0.5) * BLOCK) / s,
    rad = (BLOCK * 0.71 + 58) / s;
  for (let a = 0; a < 5; a++)
    for (let b = a + 1; b < 5; b++) {
      const ga = gam(a),
        gb = gam(b),
        oa = DIR[a].x * cx + DIR[a].z * cz + ga,
        ob = DIR[b].x * cx + DIR[b].z * cz + gb;
      for (let ka = Math.ceil(oa - rad); ka <= oa + rad; ka++)
        for (let kb = Math.ceil(ob - rad); kb <= ob + rad; kb++) {
          const t = make(a, b, ka, kb);
          if (Math.floor(t.m.x / BLOCK) === i && Math.floor(t.m.z / BLOCK) === j) T.push(t);
        }
    }
  tiles.set(key, T);
  return T;
}
export const around = (p, r) => {
  const o = [];
  for (let i = Math.floor((p.x - r) / BLOCK); i <= Math.floor((p.x + r) / BLOCK); i++)
    for (let j = Math.floor((p.z - r) / BLOCK); j <= Math.floor((p.z + r) / BLOCK); j++) o.push(...tilesIn(i, j));
  return o;
};
export const beside = t =>
  (t.nb ||= t.v.map((a, n) => {
    const b = t.v[(n + 1) % 4];
    return (
      around(mix(t.p[n], t.p[(n + 1) % 4], 0.5), 19).find(q => q.id !== t.id && q.v.includes(a) && q.v.includes(b)) ||
      null
    );
  }));
