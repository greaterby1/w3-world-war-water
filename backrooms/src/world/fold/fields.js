// Which land each tile belongs to.
import { hash, noise, rng } from '../../core/rng.js';
import { TUNE } from '../tune.js';
import { V, area, both, holds, ok } from '../polygon.js';
import { makeWells } from '../wells.js';
import { makePatches } from '../patches.js';
import { makeSeams } from '../ramps.js';
import { planOf } from '../plans.js';
import { L, TAU, around, beside, camp, cap, deep, mem, tilesIn } from './slice.js';
import { drawn, kindOf, land, town } from '../fold.js';
import { mallsNear } from './malls.js';

// ---- what is where
const PLAIN = ['office', 'classic', 'warren', 'hotel', 'archive', 'blank', 'shaft'];
const DEEP = [...PLAIN, 'basement'],
  many = k => (k === 'basement' ? TUNE.basement?.w || 0 : TUNE.w[k]),
  big = k => (k === 'basement' ? TUNE.basement?.size : TUNE.size[k]) ?? 1; // a basement is a place like any other, only never higher than two floors down
function field(x, z, k0) {
  const y = k0 * 0.42 + 3;
  const w = TUNE.land * 36,
    X = x + (noise(x / (w * 0.55), z / (w * 0.55), 1210) - 0.5) * w * 0.9,
    Z = z + (noise(x / (w * 0.55), z / (w * 0.55), 1211) - 0.5) * w * 0.9;
  let best = 'office',
    second = 'office',
    bv = -9,
    sv = -9;
  const mean = PLAIN.reduce((s, k) => s + TUNE.w[k], 0) / PLAIN.length || 1;
  (k0 <= -2 && k0 >= -5 ? DEEP : PLAIN).forEach((k, n) => {
    if (!many(k)) return;
    const s = w * 0.62 * big(k),
      v = deep(X / s + n * 7.3, Z / s - n * 3.1, y, n) + Math.log(many(k) / mean) * 0.13 + (big(k) - 1) * 0.1;
    if (v > bv) {
      second = best;
      sv = bv;
      best = k;
      bv = v;
    } else if (v > sv) {
      second = k;
      sv = v;
    }
  });
  if (sv < -5) second = best;
  if (Math.abs(deep(X / (w * 1.15), Z / (w * 1.15), y, 40) - 0.5) < 0.021) {
    const k = PLAIN[Math.floor(noise(x / (w * 3), z / (w * 3), 1212) * 24) % PLAIN.length];
    return TUNE.w[k] ? k : best;
  } // one that winds through all the others
  const ring = deep(X / (w * 0.5), Z / (w * 0.5), y, 41);
  return ring > 0.8 ? best : ring > 0.69 ? second : best; // and some that close round the middle of another
}
const reachUp = (x, z, s) => {
  const v = noise(x / 95, z / 95, 1220 + s);
  return v < 0.42 ? 0 : v < 0.58 ? 1 : v < 0.69 ? 2 : v < 0.78 ? 3 : v < 0.84 ? 4 : 5;
}; // three is where it tails off
const campTile = () =>
  (camp.spot ||= (q => (q.some(t => area(t.p) > L * L * 0.8) ? q.filter(t => area(t.p) > L * L * 0.8) : [...q]))(
    tilesIn(0, 0),
  ).sort((a, b) => Math.hypot(a.m.x - 18, a.m.z - 18) - Math.hypot(b.m.x - 18, b.m.z - 18))[0]); // the nearest fat one
export const spawnAt = () => campTile().m;
export const patches = makePatches({ around, beside: t => beside(t), mallsNear: (p, r) => mallsNear(p, r) }),
  seams = makeSeams();
// near where two floors run into each other, one of them is the other for a while
function place(x, z, k) {
  const q = place0(x, z, k),
    s = q && q !== 'home' && q !== 'hood' && seams.at(x, z, k);
  if (!s || s.s >= 1) return q;
  const f = place0(x, z, s.from);
  return !f ||
    f === 'home' ||
    f === 'hood' ||
    f === 'gap' ||
    (f === 'basement' && (k > -2 || k < -5)) ||
    (k > 1 && f === 'classic')
    ? q
    : f;
}
// how far a spot has got towards being somewhere else: what, and how much
export function turning(p, k, kind) {
  const s = seams.at(p.x, p.z, k);
  if (!s) return null;
  const own = place0(p.x, p.z, k),
    f = place0(p.x, p.z, s.from),
    [to, m] = s.s < 1 ? [own, 0.5 * s.s * s.s] : [f, (0.5 * (1.6 - s.s)) / 0.6];
  return to &&
    to !== 'gap' &&
    to !== 'hood' &&
    f !== 'home' &&
    own !== 'home' &&
    to !== kind &&
    kind === (s.s < 1 ? f : own)
    ? { to, f: m }
    : null;
}
function place0(x, z, k) {
  const d = Math.hypot(x - 18, z - 18);
  let q = null;
  if (!k && patches.hood(x, z)) return 'hood';
  if (!k && d < TUNE.land * 14 * TUNE.start.office) return 'office';
  if (
    !k &&
    Math.hypot(x - 18 - TUNE.land * 14 * (TUNE.start.office + TUNE.start.classic), z - 18) <
      TUNE.land * 14 * TUNE.start.classic
  )
    return 'classic';
  // there is always something over the yellow rooms, and something under them
  if (!k || Math.abs(k) <= reachUp(x, z, k > 0 ? 0 : 1) || (Math.abs(k) === 1 && place0(x, z, 0) === 'classic')) {
    q = field(x, z, k);
    if (patches.home(x, z, k)) return 'home';
    if (k > 1 && q === 'classic') q = 'blank';
    if (d > 45 && deep(x / 62, z / 62, k * 0.8 + 2, 42) > 1 - (TUNE.rock ?? 0.3) * 0.95) q = 'gap';
  }
  return q;
}
export function glance(x, z) {
  const p = V(x, z);
  for (const M of mallsNear(p, 1))
    for (const q of M.P) if (Math.hypot(q.m.x - x, q.m.z - z) < q.r && holds(q.p, p)) return 'market';
  return place(x, z, 0);
}
export const glanceDown = (x, z) => place(x, z, -2); // from far off: what is here, without working out the tiles
export function first(t, k) {
  const key = t.id + '|' + k;
  let q = mem.get(key);
  if (q !== undefined) return q;
  cap(mem, 90000);
  q =
    !k && t.id === campTile().id
      ? 'camp'
      : k > 0 && k <= 2 + (noise(t.m.x / 90, t.m.z / 90, 1290) > 0.5) && first(t, 0) === 'hotel'
        ? 'hotel'
        : k && Math.abs(k) <= 2 + 3 * noise(t.m.x / 80, t.m.z / 80, k > 0 ? 1292 : 1293) && first(t, 0) === 'shaft'
          ? 'shaft'
          : place(t.m.x, t.m.z, k); // a hotel is a tower, and a shaft with nothing over or under it is only a round room

  mem.set(key, q);
  return q;
}
export const wide = (t, k, kind, n, at) => kindOf(t, k) === kind && noise(t.m.x / 27 + n, t.m.z / 27, 1291) > at,
  tank = (t, k) => wide(t, k, 'basement', 40, 0.63); // the open parts
// the halls of a hotel. One is only put where there is hotel all the way round it, and then it goes up through every floor there is
export const HALLS = 62,
  zones = new Map(),
  inTile = (T, p) => T.find(q => Math.hypot(q.m.x - p.x, q.m.z - p.z) < 26 && holds(q.p, p, -1e-6));
function zoneAt(a, b, base) {
  const key = a + ',' + b + ',' + base;
  let Z = zones.get(key);
  if (Z !== undefined) return Z;
  cap(zones, 4000);
  Z = null;
  const r = rng(hash(a, b, base, 1430)),
    T0 = V((a + 0.5) * HALLS, (b + 0.5) * HALLS),
    T = around(T0, 48);
  if (T.some(t => first(t, base) === 'hotel'))
    for (let n = 0; n < 9 && !Z; n++) {
      // it takes a few goes to find somewhere it fits
      const c = V(T0.x + r.r(-0.17, 0.17) * HALLS, T0.z + r.r(-0.17, 0.17) * HALLS),
        f = [1, 0.8, 0.62][(n / 3) | 0],
        rx = r.r(12, 20.5) * f,
        rz = r.r(9, 14.5) * f,
        kind = r(),
        t = inTile(T, c);
      if (!t || kindOf(t, base) !== 'hotel' || mallsNear(c, rx + 12).length) continue;
      const th = planOf('hotel', land(t, base).h).th,
        C = Math.cos(th),
        S = Math.sin(th),
        at = (x, z) => V(c.x + x * C - z * S, c.z + x * S + z * C),
        q = kind < 0.3 ? 1.2 : Math.min(rx, rz) * r.r(0.2, 0.5);
      const p = [
          [-rx + q, -rz],
          [rx - q, -rz],
          [rx, -rz + q],
          [rx, rz - q],
          [rx - q, rz],
          [-rx + q, rz],
          [-rx, rz - q],
          [-rx, -rz + q],
        ].map(v => at(...v)),
        dots = []; // square to the building, with the corners taken off: a little, or a lot
      for (const g of [0.35, 0.7, 1, 1 + 4 / rz, 1 + 8 / rz])
        for (let i = 0; i < 24; i++)
          dots.push(at(rx * g * Math.cos((i * TAU) / 24), rz * g * Math.sin((i * TAU) / 24)));
      for (const v of p) dots.push(v, V(c.x + (v.x - c.x) * 1.35, c.z + (v.z - c.z) * 1.35));
      const all = [...new Set(dots.map(v => inTile(T, v) || around(v, 24).find(q => holds(q.p, v, -1e-6))))],
        fits = k => all.every(q => q && kindOf(q, k) === 'hotel');
      if (!fits(base) || !same(all)) continue;
      let top = base;
      if (!base) while (top < 6 && fits(top + 1)) top++;
      const e = p.map((u, i) => {
        const v = p[(i + 1) % p.length],
          l = Math.hypot(v.x - u.x, v.z - u.z);
        let x = -(v.z - u.z) / l,
          z = (v.x - u.x) / l;
        if ((c.x - u.x) * x + (c.z - u.z) * z > 0) {
          x = -x;
          z = -z;
        }
        return [u, x, z, l];
      });
      Z = { c, p, e, top, base, r: Math.max(rx, rz) + 1, id: 'Z' + key };
    }
  zones.set(key, Z);
  return Z;
}
export const zonesBy = (p, r, k) => {
  const o = [],
    base = k < 0 ? k : 0;
  for (let a = Math.floor((p.x - r - 34) / HALLS); a <= Math.floor((p.x + r + 34) / HALLS); a++)
    for (let b = Math.floor((p.z - r - 34) / HALLS); b <= Math.floor((p.z + r + 34) / HALLS); b++) {
      const Z = zoneAt(a, b, base);
      if (Z && Z.top >= k && Math.hypot(Z.c.x - p.x, Z.c.z - p.z) < Z.r + r) o.push(Z);
    }
  return o;
};
export const storeyOf = (Z, k) => {
  const m = (Z.f ||= new Map());
  let q = m.get(k);
  if (q) return q;
  const parts = [];
  if (k === Z.base) parts.push({ p: Z.p, role: 'lobby', key: Z.id });
  else {
    let rest = Z.p;
    Z.e.forEach(([u, x, z], n) => {
      const [out, on] = both(rest, V(u.x - x * 2.2, u.z - z * 2.2), x, z);
      if (ok(out)) parts.push({ p: out, role: 'gallery', key: Z.id + 'g' + n });
      rest = on;
    });
    if (ok(rest)) parts.push({ p: rest, role: 'void', key: Z.id + 'v' });
  }
  m.set(k, (q = { id: Z.id, p: Z.p, e: Z.e, edge: k === Z.base ? 'lobby' : 'gallery', parts }));
  return q;
};
// half a storey up or down. The whole building steps together, cellar to roof, so there is always the same height between a floor and its ceiling
export const level = t => {
  if (t.lv !== undefined) return t.lv;
  const { x, z } = t.m,
    v = noise(x / 58, z / 58, 1610),
    a = 0.13 * (TUNE.halves ?? 1);
  return (t.lv =
    !a || Math.hypot(x - 18, z - 18) < 42 || Math.abs(v - 0.5) < 0.27 - a || mallsNear(t.m, 42).length || town(t, 0)
      ? 0
      : v > 0.5
        ? 1
        : -1);
};
export const same = L => L.every(t => level(t) === level(L[0]));
export const wells = makeWells({
  level: same,
  around,
  kindOf: (t, k) => kindOf(t, k),
  drawn: (t, k) => drawn(t, k),
  mallsNear: (p, r) => mallsNear(p, r),
  halls: (p, r, k) => zonesBy(p, r, k),
  angle: (kind, t, k) => planOf(kind, land(t, k).h).th,
});
