// The big spaces, placed before any floor is. Each is one shape standing up through several storeys, and every floor it passes is cut back to it: a way round, or windows, or nothing at all.
// Shafts, rooms two and three floors high, and the ones with no bottom.
import { hash, hash01, rng } from '../core/rng.js';
import { TUNE } from './tune.js';
import { V, both, holds, ok } from './polygon.js';

const GRID = 38,
  TAU = Math.PI * 2,
  LOW = -5,
  HIGH = 6;
export const sides = (p, c) =>
  p.map((u, i) => {
    const v = p[(i + 1) % p.length],
      l = Math.hypot(v.x - u.x, v.z - u.z);
    let x = -(v.z - u.z) / l,
      z = (v.x - u.x) / l;
    if ((c.x - u.x) * x + (c.z - u.z) * z > 0) {
      x = -x;
      z = -z;
    }
    return [u, x, z, l];
  }); // a corner, and which way is out
export const round = (r, c, rx, rz, th, n, wob = 0.22) => {
  const t0 = r() * TAU,
    C = Math.cos(th),
    S = Math.sin(th);
  return Array.from({ length: n }, (_, i) => {
    const t = t0 + ((i + r.r(-wob, wob)) * TAU) / n,
      x = rx * Math.cos(t),
      z = rz * Math.sin(t);
    return V(c.x + x * C - z * S, c.z + x * S + z * C);
  });
};
export function makeWells(X) {
  // X: what the floor plan can be asked
  const all = new Map(),
    at = (a, b) => {
      const key = a + ',' + b;
      let Z = all.get(key);
      if (Z !== undefined) return Z;
      if (all.size > 4000) all.clear();
      Z = null;
      const r = rng(hash(a, b, 1500));
      for (let go = 0; go < 7 && !Z; go++) {
        const c = V((a + r.r(0.36, 0.64)) * GRID, (b + r.r(0.36, 0.64)) * GRID),
          s = r.pick([0, 0, 0, -1, -1, -2, -3, 1]),
          luck = r(),
          q = r(),
          R = r.r(4.8, 9.5),
          R2 = R * r.r(0.7, 1),
          n = 5 + Math.floor(r() * 4),
          want = r.pick([3, 3, 4, 4, 5, 6, 8]),
          T = X.around(c, 34),
          here = p => T.find(t => Math.hypot(t.m.x - p.x, t.m.z - p.z) < 26 && holds(t.p, p, -1e-6)),
          t = here(c);
        if (!t || !X.drawn(t, s)) continue;
        const kind = X.kindOf(t, s),
          deep = kind === 'shaft';
        if (luck > (deep ? 1 : kind === 'classic' ? 0.92 : 0.62) * (TUNE.wells ?? 1)) continue;
        const tall = !deep && q < 0.5,
          th = X.angle(kind, t, s),
          C = Math.cos(th),
          S = Math.sin(th),
          k = Math.min(R, R2) * 0.3,
          p = tall
            ? [
                [-R + k, -R2],
                [R - k, -R2],
                [R, k - R2],
                [R, R2 - k],
                [R - k, R2],
                [k - R, R2],
                [-R, R2 - k],
                [-R, k - R2],
              ].map(([x, z]) => V(c.x + x * C - z * S, c.z + x * S + z * C))
            : round(r, c, R, R2, th, n);
        if (X.mallsNear(c, R + 8).length || p.some(v => Math.hypot(v.x - 18, v.z - 18) < 22)) continue;
        const e = sides(p, c);
        if (Math.min(...e.map(([u, x, z]) => (u.x - c.x) * x + (u.z - c.z) * z)) < 3.6) continue;
        const dots = [c];
        for (const f of [0.55, 1, 1 + 2.5 / R])
          p.forEach((v, i) => {
            const w = p[(i + 1) % p.length];
            for (const m of [0, 0.33, 0.67]) {
              const x = v.x + (w.x - v.x) * m,
                z = v.z + (w.z - v.z) * m;
              dots.push(V(c.x + (x - c.x) * f, c.z + (z - c.z) * f));
            }
          });
        const on = [...new Set(dots.map(here))];
        if (on.includes(undefined) || !X.level(on)) continue;
        const fits = k => k >= LOW && k <= HIGH && on.every(t => X.drawn(t, k)) && !X.halls(c, R + 3, k).length;
        if (!fits(s)) continue;
        const n2 = tall ? (r.p(0.7) ? 2 : 3) : want;
        let base = s,
          top = s;
        while (top - base + 1 < n2 && fits(top + 1)) top++;
        while (top - base + 1 < n2 && fits(base - 1)) base--;
        if (top - base < 1) continue;
        Z = {
          id: 'W' + key,
          c,
          p,
          e,
          base,
          top,
          r: R + 1,
          tall,
          pit: !tall && top - base > 1 && q > 0.72,
          h: hash(a, b, 1501),
        };
      }
      all.set(key, Z);
      return Z;
    };
  // what one floor of it is made of
  const floor = (Z, k) => {
    const m = (Z.f ||= new Map());
    let q = m.get(k);
    if (q) return q;
    const parts = [],
      n = k - Z.base,
      bottom = !n && !Z.pit,
      w = hash01(Z.h, k, 1502),
      hole = Z.pit && n === 1 ? 'pit' : 'void',
      way = !bottom && (n || !Z.pit) && (Z.tall ? w < 0.3 : w < 0.68 || hole === 'pit');
    if (Z.pit && !n) parts.push({ p: Z.p, role: 'solid', chute: 1, key: Z.id });
    else if (bottom) parts.push({ p: Z.p, role: 'well', key: Z.id });
    else {
      let rest = Z.p;
      if (way)
        Z.e.forEach(([u, x, z], i) => {
          const [out, on] = both(rest, V(u.x - x * 1.9, u.z - z * 1.9), x, z);
          if (ok(out)) parts.push({ p: out, role: 'gallery', key: Z.id + 'g' + i });
          rest = on;
        });
      if (way && hash01(Z.h, k, 1503) < 0.3) {
        const a = hash01(Z.h, k, 1504) * Math.PI,
          x = Math.cos(a),
          z = Math.sin(a),
          [l, o] = both(rest, V(Z.c.x + x * 0.8, Z.c.z + z * 0.8), x, z),
          [b, g] = both(o, V(Z.c.x - x * 0.8, Z.c.z - z * 0.8), x, z);
        for (const [p, i] of [
          [l, 'a'],
          [g, 'b'],
        ])
          if (ok(p)) parts.push({ p, role: hole, key: Z.id + 'v' + i });
        if (ok(b)) parts.push({ p: b, role: 'bridge', key: Z.id + 'b' });
      } else if (ok(rest)) parts.push({ p: rest, role: hole, key: Z.id + 'v' });
    } // sometimes there is a way straight over it
    m.set(
      k,
      (q = { id: Z.id, p: Z.p, e: Z.e, parts, way: way || bottom, edge: way ? 'gallery' : bottom ? 'well' : '' }),
    );
    return q;
  };
  const by = (p, r, k) => {
    const o = [];
    for (let a = Math.floor((p.x - r - 10) / GRID); a <= Math.floor((p.x + r + 10) / GRID); a++)
      for (let b = Math.floor((p.z - r - 10) / GRID); b <= Math.floor((p.z + r + 10) / GRID); b++) {
        const Z = at(a, b);
        if (Z && k >= Z.base && k <= Z.top && Math.hypot(Z.c.x - p.x, Z.c.z - p.z) < Z.r + r) o.push(Z);
      }
    return o;
  };
  const stands = (Z, k) => floor(Z, k).way;
  return {
    by,
    floor,
    stands,
    clear: () => all.clear(),
    climbs: (Z, k) => stands(Z, k) && stands(Z, k + 1) && hash01(Z.h, k, 1505) < 0.75,
  };
}
