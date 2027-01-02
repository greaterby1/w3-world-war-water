// Ramps, wells and the kind of each place.
import { hash } from '../../core/rng.js';
import { V, area, holds } from '../polygon.js';
import { makeRamps } from '../ramps.js';
import { planOf, planTile } from '../plans.js';
import { around, beside } from './slice.js';
import { first, same, seams, wells, zonesBy } from './fields.js';
import { drawn, str } from '../fold.js';
import { mallsNear } from './malls.js';

// which piece of land a point is on. Asked very often, so the few that could be the answer are kept for every square of ground
export const spots = new Map(),
  SPOT = 4;
export const landAt = p => {
  const i = Math.floor(p.x / SPOT),
    j = Math.floor(p.z / SPOT),
    key = i * 100003 + j;
  let L = spots.get(key);
  if (!L) {
    if (spots.size > 30000) spots.clear();
    const x = i * SPOT,
      z = j * SPOT;
    L = around(V(x + SPOT / 2, z + SPOT / 2), 28).filter(q => {
      let a = 1e9,
        b = 1e9,
        c = -1e9,
        d = -1e9;
      for (const v of q.p) {
        a = Math.min(a, v.x);
        b = Math.min(b, v.z);
        c = Math.max(c, v.x);
        d = Math.max(d, v.z);
      }
      return a < x + SPOT + 0.01 && c > x - 0.01 && b < z + SPOT + 0.01 && d > z - 0.01;
    });
    spots.set(key, L);
  }
  for (const q of L) {
    // the sides of a tile, as a point and the way in from it
    q.ins ||= q.p.map((a, n) => {
      const b = q.p[(n + 1) % 4],
        l = Math.hypot(b.x - a.x, b.z - a.z) || 1,
        x = -(b.z - a.z) / l,
        z = (b.x - a.x) / l,
        s = (q.m.x - a.x) * x + (q.m.z - a.z) * z < 0 ? -1 : 1;
      return [x * s, z * s, (a.x * x + a.z * z) * s - 1e-6];
    });
    const [a, b, c, d] = q.ins;
    if (
      p.x * a[0] + p.z * a[1] >= a[2] &&
      p.x * b[0] + p.z * b[1] >= b[2] &&
      p.x * c[0] + p.z * c[1] >= c[2] &&
      p.x * d[0] + p.z * d[1] >= d[2]
    )
      return q;
  }
  return null;
};
export const bare = (t, k) => {
  const kind = kindOf(t, k),
    who = p => {
      const o = landAt(p);
      return o ? kindOf(o, k) : null;
    },
    f = p => who(p) === kind;
  f.live = p => {
    const q = who(p);
    return !!q && q !== 'gap';
  };
  return planTile(kind, land(t, k).h, t, f);
};
export const ramps = makeRamps({
  floor: (t, p, k) => drawn(t, k) && bare(t, k).P.some(c => c.role !== 'solid' && area(c.p) > 5 && holds(c.p, p)),
  level: same,
  near: seams.near,
  around,
  kindOf: (t, k) => kindOf(t, k),
  drawn: (t, k) => drawn(t, k),
  mallsNear: (p, r) => mallsNear(p, r),
  halls: (p, r, k) => zonesBy(p, r, k),
  wells: (p, r, k) => wells.by(p, r, k),
  angle: (kind, t, k) => planOf(kind, land(t, k).h).th,
});
export const zoneStair = (Z, k) => {
  const L = Z.e.map((e, n) => [e[3], n]).sort((a, b) => Math.round((b[0] - a[0]) * 100) || a[1] - b[1]),
    [u, x, z, l] = Z.e[L[(k + Z.base) & 1][1]],
    dx = -z,
    dz = x,
    s = holds(Z.p, V(u.x + (dx * l) / 2 - x * 0.3, u.z + (dz * l) / 2 - z * 0.3)) ? 1 : -1;
  return V(u.x + (dx * s * l) / 2 - x * 1.05, u.z + (dz * s * l) / 2 - z * 1.05);
};
// everything joined to this tile that is the same sort of place. Whichever tile asks, the answer is the same
const MOST = 1500;
export function land(t, k) {
  const at = q => (q.c ||= new Map()),
    had = at(t).get(k);
  if (had) return had;
  const kind = kindOf(t, k),
    seen = new Map([[t.id, t]]),
    Q = [t];
  for (let q = 0; q < Q.length && Q.length < MOST; q++)
    for (const o of beside(Q[q]))
      if (o && !seen.has(o.id) && kindOf(o, k) === kind) {
        seen.set(o.id, o);
        Q.push(o);
      }
  let id = '';
  if (Q.length < MOST) for (const q of Q) if (!id || q.id < id) id = q.id;
  const L = { n: Q.length, h: hash(str(id + kind), k, 1311) };
  for (const q of Q) at(q).set(k, L);
  return L;
}
export const town = (t, k) => !k && kindOf(t, 0) === 'hood'; // streets, under one roof
// a scrap of somewhere is not a place either: it goes to whatever is round it
const OWNSIZE = { home: 1, hood: 1 };
/* these have had all they are getting */ function scrap(t, k, q) {
  if (OWNSIZE[q]) return q;
  const base = o => {
    const m = (o.bk ||= new Map());
    if (m.has(k)) return m.get(k);
    let v = first(o, k);
    if (v && v !== 'camp') {
      const N = beside(o).map(e => e && first(e, k));
      if (!N.includes(v)) v = N.find(e => e && e !== 'gap' && e !== 'camp' && !OWNSIZE[e]) || v;
    }
    m.set(k, v);
    return v;
  };
  q = base(t);
  if (!q || q === 'camp') return q;
  const seen = new Set([t.id]),
    Q = [t],
    rim = [];
  for (let n = 0; n < Q.length; n++)
    for (const o of beside(Q[n])) {
      if (!o || seen.has(o.id)) continue;
      const v = base(o);
      if (v === q) {
        seen.add(o.id);
        Q.push(o);
        if (Q.length > 5) return q;
      } else if (v && v !== 'camp' && v !== 'gap' && !OWNSIZE[v]) rim.push(v);
    }
  if (!rim.length) return q;
  const c = {};
  for (const v of rim) c[v] = (c[v] || 0) + 1;
  return Object.keys(c).sort((a, b) => c[b] - c[a] || (a < b ? -1 : 1))[0];
}
export function kindOf(t, k = 0) {
  if (t.k?.has(k)) return t.k.get(k);
  let q = first(t, k);
  if (q === 'hood') {
    (t.k ||= new Map()).set(k, q);
    return q;
  }
  if (k && k > -3 && k < 3 && town(t, 0)) {
    q = k > 0 ? null : 'basement';
    (t.k ||= new Map()).set(k, q);
    return q;
  }
  /* it is three floors high, and the houses have cellars */ q = scrap(t, k, q);
  (t.k ||= new Map()).set(k, q);
  return q;
} // one tile alone is not a place
