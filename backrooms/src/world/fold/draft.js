// Walls and rooms of one tile.
import { hash, hash01, rng } from '../../core/rng.js';
import { V, area, both, clip, holds, mid, ok, thick } from '../polygon.js';
import { along, net, tight } from '../shapes.js';
import { hits, know } from '../mall.js';
import { plotOf, street } from '../streets.js';
import { PLANNED, carve } from '../plans.js';
import { around, beside, cap } from './slice.js';
import { level, storeyOf, wells, zonesBy } from './fields.js';
import { bare, kindOf, land, landAt, ramps, town, zoneStair } from './land.js';
import { mallsNear, storey } from './malls.js';
import { raw, spans } from '../fold.js';

// ---- between two tiles
export const STYLE = {
    hotel: { w: 0.85, bends: (r, l) => (l > 9 && r.p(0.5) ? 1 : 0), sway: 1.6, room: [3.7, 4.1], deep: 6 },
    basement: { w: 1.25, bends: (r, l) => (l > 10 && r.p(0.35) ? 1 : 0), sway: 1.4, room: [4.5, 10], deep: 8 },
    warren: {
      w: 0.78,
      bends: (r, l) => Math.max(1, Math.round(l / 2.9)),
      wave: 11,
      sway: 1.7,
      room: [4.6, 9.5],
      deep: 6.6,
    },
    gap: { w: 0.68, bends: (r, l) => (l > 8 && r.p(0.45) ? 1 : 0), sway: 1.5, room: [3, 6], deep: 3 },
  },
  OPEN = { classic: 1, blank: 1 };
export const drawn = (t, k) => {
  const q = kindOf(t, k);
  return !!PLANNED[q];
};
// where a way in can go, when what is on one side was drawn first: at the end of a corridor if one comes out here, or else into the widest room
export function gate(t, n, k) {
  const G = gate0(t, n, k),
    o = beside(t)[n];
  if (!G.length || G[0].plan || G[0].hw > 30) return G;
  const x = drawn(t, k),
    y = drawn(o, k);
  if (x === y) return G;
  const a = t.p[n],
    b = t.p[(n + 1) % 4],
    l = Math.hypot(b.x - a.x, b.z - a.z),
    F = raw(x ? t : o, k);
  if (!F) return G;
  const S = spans(F, a, b).filter(s => s[1] - s[0] > 1.1),
    camp = kindOf(t, k) === 'camp' || kindOf(o, k) === 'camp';
  if (camp) {
    const got = [];
    for (const [f, w] of [
      [0.2, 9],
      [0.8, 9],
      [0.5, 3.4],
    ]) {
      const q = S.map(s => {
        const c = Math.max(s[0] + 0.75, Math.min(s[1] - 0.75, f * l));
        return [Math.abs(c - f * l) - (s[4] === 'hall' ? 1.5 : 0), c, s];
      })
        .filter(e => e[2][1] - e[2][0] > 1.5 && e[1] > 1.2 && e[1] < l - 1.2 && got.every(g => Math.abs(g - e[1]) > 3))
        .sort((p, q) => p[0] - q[0])[0];
      if (q && q[0] < w) got.push(q[1]);
    }
    if (got.length) return got.map(c => ({ t: c / l, hw: 0.6 }));
  }
  /* home has ways out on every side */ const H = S.filter(s => s[4] === 'hall'),
    L = H.length ? H : S.sort((p, q) => q[1] - q[0] - p[1] + p[0]).slice(0, 1);
  return L.map(s => ({ t: (s[0] + s[1]) / 2 / l, hw: Math.min(G[0].hw, (s[1] - s[0]) / 2) }));
}
function gate0(t, n, k) {
  const o = beside(t)[n],
    A = kindOf(t, k),
    B = o && kindOf(o, k);
  if (!B || !A) return [];
  const u = t.v[n],
    v = t.v[(n + 1) % 4],
    h = hash(...(u < v ? [str(u), str(v)] : [str(v), str(u)]), k, 1240),
    r = rng(h),
    f = q => (u < v ? q : 1 - q);
  if (A === 'camp' || B === 'camp') return [{ t: 0.5, hw: 0.6 }];
  if (A === 'gap' || B === 'gap') return r.p(0.8) ? [{ t: f(r.r(0.35, 0.65)), hw: 0.5 }] : [];
  if (A === 'hood' && B === A) return [{ t: 0.5, hw: 40 }];
  if (A === B && drawn(t, k) && drawn(o, k)) return [{ t: 0.5, hw: 40, plan: 1 }];
  if (A === B && OPEN[A])
    return r.p(0.12)
      ? []
      : [
          {
            t: f(r.r(0.4, 0.6)),
            hw:
              tight((t.p[n].x + t.p[(n + 1) % 4].x) / 2, (t.p[n].z + t.p[(n + 1) % 4].z) / 2, k) > 0.47
                ? r.r(0.6, 1.1)
                : r.r(2, 5),
          },
        ];
  if (A === B)
    return A === 'hotel' || r.p(0.8) ? [{ t: f(r.r(0.36, 0.64)), hw: A === 'office' || A === 'warren' ? 1 : 0.8 }] : [];
  return r.p(PLANNED[A] && PLANNED[B] ? 0.9 : 0.76) ? [{ t: f(r.r(0.36, 0.64)), hw: r.p(0.35) ? 1.6 : 0.85 }] : [];
}
export const str = s => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h | 0;
};
const heart = t => V(t.m.x + (hash01(t.h, 1, 1250) - 0.5) * 0.9, t.m.z + (hash01(t.h, 2, 1250) - 0.5) * 0.9);
export const stairs = (t, k) => {
  const m = (t.up ||= new Map());
  if (!m.has(k)) m.set(k, stairs0(t, k));
  return m.get(k);
};
const stairs0 = (t, k) => {
  if (kindOf(t, k) === 'hotel' || kindOf(t, k + 1) === 'hotel' || drawn(t, k) || drawn(t, k + 1)) {
    const h = heart(t);
    let shut = 0;
    for (const Z of new Set([...zonesBy(t.m, 22, k), ...zonesBy(t.m, 22, k + 1)])) {
      if (k >= Z.base && k < Z.top) {
        const s = zoneStair(Z, k);
        if (holds(t.p, s)) return s;
      }
      if (holds(Z.p, h, -1)) shut = 1;
    }
    for (const Z of new Set([...wells.by(t.m, 22, k), ...wells.by(t.m, 22, k + 1)])) {
      if (k >= Z.base && k < Z.top && wells.climbs(Z, k)) {
        const s = zoneStair(Z, k);
        if (holds(t.p, s)) return s;
      }
      if (holds(Z.p, h, -1)) shut = 1;
    }
    for (const Z of [...ramps.by(t.m, 22, k), ...ramps.by(t.m, 22, k + 1)])
      if (
        Math.abs((h.x - Z.c.x) * Z.d.x + (h.z - Z.c.z) * Z.d.z) < Z.r + 1.4 &&
        Math.abs((h.z - Z.c.z) * Z.d.x - (h.x - Z.c.x) * Z.d.z) < 3.1
      )
        shut = 1;
    if (shut) return null;
  }
  return plainStairs(t, k);
};
const plainStairs = (t, k) => {
  if (k === -1 && town(t, 0)) return plotOf(t) && hash01(t.h, k, 1251) < 0.65 ? heart(t) : null;
  const a = kindOf(t, k),
    b = kindOf(t, k + 1);
  return a &&
    b &&
    a !== 'gap' &&
    b !== 'gap' &&
    a !== 'camp' &&
    hash01(t.h, k, 1251) <
      (a === 'basement' || b === 'basement'
        ? 0.34
        : a === 'shaft' || b === 'shaft'
          ? 0.46
          : a === 'classic' || b === 'classic'
            ? 0.4
            : 0.27)
    ? heart(t)
    : null;
};

// ---- inside one
function bsp(quad, r, size, lean, out = [], role = 'cell', d = 0) {
  const A = area(quad);
  if (d > 8 || A < size * r.r(0.6, 2)) {
    out.push({ p: quad, role });
    return out;
  }
  let l = 0,
    u = null;
  quad.forEach((a, n) => {
    const b = quad[(n + 1) % quad.length],
      q = Math.hypot(b.x - a.x, b.z - a.z);
    if (q > l) {
      l = q;
      u = V((b.x - a.x) / q, (b.z - a.z) / q);
    }
  });
  const g = quad.map(v => v.x * u.x + v.z * u.z),
    lo = Math.min(...g),
    hi = Math.max(...g),
    t = lo + (hi - lo) * r.r(0.3, 0.7),
    c = mid(quad),
    th = (r() - 0.5) * lean,
    [a, b] = both(
      quad,
      V(c.x + u.x * (t - c.x * u.x - c.z * u.z), c.z + u.z * (t - c.x * u.x - c.z * u.z)),
      u.x * Math.cos(th) - u.z * Math.sin(th),
      u.z * Math.cos(th) + u.x * Math.sin(th),
    );
  if (!ok(a) || !ok(b) || Math.min(thick(a), thick(b)) < 1.9) {
    out.push({ p: quad, role });
    return out;
  }
  bsp(a, r, size, lean, out, role, d + 1);
  bsp(b, r, size, lean, out, role, d + 1);
  return out;
} // well inside, so there can be no argument about whose it is
// what a floor would be if nobody had dug holes in it
export const drafts = new Map(),
  pits = new Map();
// ---- whose is it. A room that lies on several tiles used to be cut up between them, along lines that have nothing to do with it.
// Now it is drawn whole, by one of them, and the others leave it alone. Only what meets the end of the land, or a hole through the floors, is still cut
const halls = (p, r, k, kind) => [
  ...(kind === 'hotel' ? zonesBy(p, r, k).map(z => storeyOf(z, k)) : []),
  ...wells.by(p, r, k).map(z => wells.floor(z, k)),
  ...ramps.by(p, r, k).map(z => ramps.floor(z, k)),
];
export const owners = new Map();
// do these two flat shapes lie over each other
export const lap = (p, q, m) => {
  const c = mid(q);
  let o = p;
  for (let n = 0; n < q.length && o.length > 2; n++) {
    const a = q[n],
      b = q[(n + 1) % q.length],
      l = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    let x = -(b.z - a.z) / l,
      z = (b.x - a.x) / l;
    if ((c.x - a.x) * x + (c.z - a.z) * z < 0) {
      x = -x;
      z = -z;
    }
    o = clip(o, V(a.x - x * m, a.z - z * m), x, z);
  }
  return o.length > 2 && area(o) > 0.02;
};
function ownerOf(c, t, k, kind, Z) {
  const id = k + kind + land(t, k).h + '|' + c.key;
  let o = owners.get(id);
  if (o !== undefined) return o;
  cap(owners, 60000);
  o = null;
  const m = mid(c.W),
    r = Math.max(...c.W.map(v => Math.hypot(v.x - m.x, v.z - m.z))),
    T = around(m, r + 20).filter(q => Math.hypot(q.m.x - m.x, q.m.z - m.z) < r + 20 && lap(c.W, q.p, 0));
  if (
    T.length &&
    T.every(q => kindOf(q, k) === kind && level(q) === level(T[0])) &&
    !Z.some(z => lap(c.W, z.p, 0.3)) &&
    !mallsNear(m, r + 4).some(M => storey(M, k).some(q => hits(know({ p: c.W }), q.m ? q : know(q), 0.05)))
  ) {
    const S = T.filter(q => [stairs(q, k), stairs(q, k - 1)].some(s => s && holds(c.W, s, -0.4))),
      at = S[0] || landAt(m);
    if (S.length < 2 && at && T.includes(at) && c.W.every(v => Math.hypot(v.x - at.m.x, v.z - at.m.z) < 35)) o = at;
  }
  owners.set(id, o);
  return o;
}
function own(D, t, k, kind, Z) {
  const away = [],
    mine = [],
    P = [];
  for (const c of D.P) {
    const o = c.role === 'solid' ? null : ownerOf(c, t, k, kind, Z);
    if (!o) P.push(c);
    else if (o.id === t.id) {
      const q = { ...c, p: c.W, whole: 1 };
      P.push(q);
      mine.push(q);
    } else away.push([c.W, o, c.key]);
  }
  const { doors, low } = D.reach(mine),
    K = new Map(P.map(c => [c.key, c])),
    theirs = new Set(away.map(q => q[2]));
  return {
    P,
    // a way through to a whole room that is drawn by another tile, or out of one that is drawn here, has only one end in this drawing. Is there really somebody at the other?
    doors: doors.flatMap(d => {
      const a = K.get(d.a),
        b = K.get(d.b);
      if (!a && !b) return [];
      return (a?.whole || b?.whole || theirs.has(d.a) || theirs.has(d.b)) && D.sound(d) ? [{ ...d, ok: 1 }] : [d];
    }),
    low: low.filter(([a, b, c, d]) => {
      const p = V((a + c) / 2, (b + d) / 2);
      return mine.some(q => holds(q.p, p)) || (D.keep(V(a, b)) && D.keep(V(c, d)) && !away.some(q => holds(q[0], p)));
    }),
    away,
  };
}
// the tile that drew what is at this point, when that is not the tile the point is on
export const claim = (p, k) => {
  const t = landAt(p),
    F = t && draft(t, k),
    a = F?.away?.find(([w]) => holds(w, p));
  return a ? [a[1]] : t ? [t] : [];
};
export function draft(t, k) {
  const key = t.id + '|' + k;
  let F = drafts.get(key);
  if (F !== undefined) return F;
  cap(drafts, 16000);
  const kind = kindOf(t, k);
  if (!kind) {
    drafts.set(key, null);
    return null;
  }
  const r = rng(hash(t.h, k, 1260)),
    G = drawn(t, k) ? [] : t.p.map((_, n) => gate(t, n, k)),
    E = G.flatMap((g, n) => g.map(q => along(t.p[n], t.p[(n + 1) % 4], q.t))),
    C = heart(t),
    st = [
      [stairs(t, k - 1), -1],
      [stairs(t, k), 1],
    ]
      .filter(q => q[0])
      .map(([p, d]) => ({ ...p, d })),
    S = STYLE[kind];
  let P, low, doors, away;
  if (kind === 'camp') P = [{ p: t.p, role: 'camp' }];
  else if (kind === 'hood') P = street(t, r, bsp);
  else if (PLANNED[kind]) {
    const Z = halls(t.m, 50, k, kind);
    let D = own(bare(t, k), t, k, kind, Z);
    ({ away } = D);
    if (Z.length) D = carve(D, Z, t, k);
    ({ P, low, doors } = D);
  } else if (S)
    P = net(t.p, C, E, r, S).map(c => ({
      ...c,
      role:
        c.role === 'way'
          ? kind === 'gap'
            ? 'crawl'
            : 'hall'
          : kind === 'gap'
            ? thick(c.p) > 2 && area(c.p) < 28 && r.p(0.1)
              ? 'cell'
              : 'solid'
            : 'cell',
    }));
  else if (kind === 'classic') P = bsp(t.p, r, 26, 0.3, [], 'open');
  else if (kind === 'blank') P = bsp(t.p, r, 95, 0.7, [], 'open');
  else P = bsp(t.p, r, kind === 'home' ? 15 : 34, 0.1);
  const near = mallsNear(t.m, 24).map(M => [M, storey(M, k)]);
  if (near.length) {
    P = P.map(know).filter(c => {
      for (const [M, Q] of near) for (const q of Q) if (hits(c, q.m ? q : know(q), 0.05)) return false;
      return true;
    });
    if (!P.length) {
      drafts.set(key, null);
      return null;
    }
  }
  drafts.set(key, (F = { P, low, doors, G, E, C, st, r, kind, away }));
  return F;
}
