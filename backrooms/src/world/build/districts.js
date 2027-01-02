// Which place a room belongs to, and how high it is.
import { hash, hash01, noise } from '../../core/rng.js';
import { LV } from '../../core/size.js';
import { beside } from '../fold/slice.js';
import { AIR, HALF, LID, both, has, neat } from './outline.js';
import { floor, over } from './floors.js';

// how high it is. Whatever is open to something is as high as what it is open to
export const SELLS = { street: 1, court: 1, hall: 1, gallery: 1, pass: 1, bridge: 1, shop: 2, anchor: 2 }; // which side of it has the sign
export const WET = { road: 1, yard: 1 },
  HIGH = {
    office: 2.85,
    classic: 2.75,
    warren: 2.4,
    home: 2.42,
    hood: LV * 3 - 0.4,
    hotel: 2.5,
    archive: 3.1,
    market: LID,
    blank: 3.2,
    shaft: LID,
    basement: 2.75,
    gap: 1.2,
    camp: 2.85,
  };
export const district = (kind, x, z, k) =>
  hash(
    Math.floor(x / 130 + noise(x / 50, z / 50, 1701) * 0.5),
    Math.floor(z / 130 + noise(x / 50, z / 50, 1702) * 0.5),
    1700 + k * 7,
    kind.length * 31 + kind.charCodeAt(0) + kind.charCodeAt(1),
  );
function trenches(F) {
  return (F.sunk ||= F.steps.filter(s => s.up < 0));
}
export function sky(R) {
  // what of the floor above is missing over it, and what of the floor below is missing under it
  if (R.over) return;
  R.over = [];
  R.under = [];
  const F = R.F;
  if (F.link) return;
  const U = floor(F.who, F.k + 1),
    D = AIR[R.role] && R.role !== 'pit' ? floor(F.who, F.k - 1) : null;
  if (U)
    for (const V of U.L)
      if (V.role === 'void') {
        const p = neat(both(R.poly, V.poly));
        if (p) R.over.push({ R: V, p });
      }
  if (D)
    for (const B of D.L) {
      const p = B.role !== 'pit' && neat(both(R.poly, B.poly));
      if (p) R.under.push({ R: B, p });
    }
}
const plot = q => /^b(-?\d+),(-?\d+)/.exec(q.key || ''),
  high = kind => HIGH[kind] ?? 2.7;
// a room may lie on several pieces of land, and has one ceiling all the same
function whole(R) {
  const F = R.F,
    same = R => R.F.L.filter(q => q.g === R.g),
    L = same(R);
  if (!F.who.t) return L;
  const seen = new Set(L);
  for (let n = 0; n < L.length && L.length < 3000; n++) {
    const q = L[n];
    if (!q.key || AIR[q.role]) continue;
    for (const s of q.segs)
      if (s.what === 'sky') {
        // the same floor, drawn by somebody else
        const o = over(q, s);
        if (
          o &&
          o.F !== q.F &&
          o.F.kind === q.F.kind &&
          !AIR[o.role] &&
          o.key &&
          // and they have to say so too, or the answer would depend on which of the two was asked
          o.segs.some(u => u.what === 'sky' && over(o, u) === q)
        )
          for (const m of same(o))
            if (!seen.has(m)) {
              seen.add(m);
              L.push(m);
            }
      }
    for (const t of beside(q.F.who.t)) {
      const G = t && floor({ t }, q.F.k);
      if (!G || G.kind !== q.F.kind || Math.abs(G.base - q.F.base) > 0.05) continue;
      for (const o of G.L)
        if (
          !seen.has(o) &&
          o.key === q.key &&
          !AIR[o.role] &&
          q.segs.some(
            s =>
              s.what === 'out' &&
              o.segs.some(
                u =>
                  u.what === 'out' &&
                  u.nx * s.nx + u.nz * s.nz < -0.99 &&
                  Math.hypot(u.a.x + u.b.x - s.a.x - s.b.x, u.a.z + u.b.z - s.a.z - s.b.z) / 2 <
                    Math.max(
                      0.3,
                      Math.hypot(s.a.x - s.b.x, s.a.z - s.b.z) / 2,
                      Math.hypot(u.a.x - u.b.x, u.a.z - u.b.z) / 2,
                    ),
              ),
          )
        )
          for (const m of same(o))
            if (!seen.has(m)) {
              seen.add(m);
              L.push(m);
            }
    }
  }
  return L;
}
// One open floor is one floor: it is laid in one thing and one way round, however many rooms it was drawn as. Whoever comes first among them says what
export function lead(R) {
  const F = R.F;
  if (F.link) return R;
  F.lead ||= new Map();
  const got = F.lead.get(R.g);
  if (got) return got;
  const L = whole(R),
    name = q => [q.F.k, ...(q.F.who.t ? [q.at.x, q.at.z] : [0, q.n || 0])],
    first = L.reduce((a, b) => {
      const p = name(a),
        q = name(b),
        i = p.findIndex((v, i) => v !== q[i]);
      return i < 0 || p[i] < q[i] ? a : b;
    });
  first.floor = L.reduce((n, q) => n + q.area, 0); // how much there is of it
  for (const q of L) (q.F.lead ||= new Map()).set(q.g, first);
  return first;
}
// and a small floor off a big one is done like the one it opens on to. beside: who is through the doors of a room
export function laid(R, beside) {
  const a = lead(R);
  if (R.F.link || a.floor > 90) return a;
  if (a.laid) return a.laid;
  let b = a;
  for (const m of whole(R))
    for (const q of beside(m)) {
      if (q.F.link || q.F.kind !== R.F.kind || AIR[q.role]) continue;
      const c = lead(q);
      if (c.floor > b.floor + 0.01) b = c;
    }
  return (a.laid = b);
}
export function height(R) {
  const F = R.F;
  if (F.link) return R.role === 'crawl' ? 1.45 : 2.5;
  F.h ||= new Map();
  let h = F.h.get(R.g);
  if (h) return h;
  const L = whole(R),
    kind = F.kind;
  h = kind === 'hood' && !L.some(q => WET[q.role]) ? 2.6 : high(kind);
  if (kind === 'gap' && L.some(q => q.role === 'cell')) h = 2.15;
  if (kind === 'basement' && L.some(q => q.role === 'tank')) h = LID;
  const m = L.map(plot);
  if (m[0] && m.every(q => q && q[0] === m[0][0]) && !['classic', 'hood', 'market', 'gap', 'camp'].includes(kind))
    h += (hash01(+m[0][1], +m[0][2], F.k, 1705) - 0.5) * 0.36; // the rooms of one block are all as high as each other
  if (L.some(q => q.key?.includes('!'))) h = Math.max(h, Math.min(LID, h + 0.75)); // somewhere in particular has more air over it
  L.forEach(sky);
  const up = q => q.F.steps.some(s => s.up > 0 && has(q.poly, s.x + s.dx * 0.4, s.z + s.dz * 0.4)),
    under1 = q => {
      const U = floor(q.F.who, q.F.k + 1);
      return U && trenches(U).some(s => [0.2, 1.5, 2.8].some(d => has(q.poly, s.x + s.dx * d, s.z + s.dz * d, -0.6)));
    };
  if (L.some(q => q.over.length || q.role === 'void' || up(q))) h = Math.max(LID, L.some(q => q.over.length) ? 0 : h);
  else if (L.some(under1)) h = Math.min(h, LID - HALF);
  for (const q of L) (q.F.h ||= new Map()).set(q.g, h);
  return h;
}
