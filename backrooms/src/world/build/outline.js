// Tidy outlines from the plan.
import { LV } from '../../core/size.js';

export const HALF = 1.3,
  LID = LV - 0.35; // half a storey, near enough: any more and you would crack your head on the way up
export const AIR = { void: 1, pit: 1 },
  FLOORS = 1e5,
  SLOTS = 500,
  NARROW = { hall: 1, crawl: 1, entry: 1, pass: 1, gallery: 1, bridge: 1, landing: 1, ramp: 1, nook: 0 };
export const floorOf = n => (n < FLOORS ? 0 : Math.floor(n / FLOORS) - 8),
  nameOf = (k, slot, n) => (k + 8) * FLOORS + slot * SLOTS + n;
export const area = p => {
    let s = 0;
    for (let i = 0; i < p.length; i++) {
      const a = p[i],
        b = p[(i + 1) % p.length];
      s += a.x * b.z - b.x * a.z;
    }
    return s / 2;
  },
  mid = p => {
    let x = 0,
      z = 0,
      s = 0;
    for (let i = 0; i < p.length; i++) {
      const a = p[i],
        b = p[(i + 1) % p.length],
        w = a.x * b.z - b.x * a.z;
      s += w;
      x += (a.x + b.x) * w;
      z += (a.z + b.z) * w;
    }
    return { x: x / s / 3, z: z / s / 3 };
  };
export const has = (p, x, z, m = 0) => {
  for (let i = 0; i < p.length; i++) {
    const a = p[i],
      b = p[(i + 1) % p.length],
      l = Math.hypot(b.x - a.x, b.z - a.z);
    if (((x - a.x) * -(b.z - a.z) + (z - a.z) * (b.x - a.x)) / l < m) return false;
  }
  return true;
};
export const keep = (p, x, z, nx, nz) => {
  const o = [];
  for (let i = 0; i < p.length; i++) {
    const a = p[i],
      b = p[(i + 1) % p.length],
      d = (a.x - x) * nx + (a.z - z) * nz,
      e = (b.x - x) * nx + (b.z - z) * nz;
    if (d >= 0) o.push(a);
    if (d >= 0 !== e >= 0) {
      const t = d / (d - e);
      o.push({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t });
    }
  }
  return o;
};
export const both = (p, q) => {
  let r = p;
  for (let i = 0; i < q.length && r.length; i++) {
    const a = q[i],
      b = q[(i + 1) % q.length],
      l = Math.hypot(b.x - a.x, b.z - a.z);
    r = keep(r, a.x, a.z, -(b.z - a.z) / l, (b.x - a.x) / l);
  }
  return r.length > 2 && area(r) > 0.04 ? r : null;
};
export const neat = p =>
  p &&
  (q => (q.length > 2 ? q : null))(
    p.filter((a, i) => {
      const b = p[(i + 1) % p.length];
      return Math.hypot(a.x - b.x, a.z - b.z) > 0.004;
    }),
  ); // the same corner twice is no corner
export const tidy = p => {
  let q = p.filter((a, i) => {
    const b = p[(i + 1) % p.length];
    return Math.hypot(a.x - b.x, a.z - b.z) > 0.012;
  });
  q = q.filter((b, i) => {
    const a = q[(i + q.length - 1) % q.length],
      c = q[(i + 1) % q.length],
      l = Math.hypot(c.x - a.x, c.z - a.z) || 1;
    return Math.abs((b.x - a.x) * (c.z - a.z) - (b.z - a.z) * (c.x - a.x)) / l > 0.004;
  });
  return q;
};

export const memo = new Map(),
  flights = new Map(),
  chunks = new Map();
export const rebuild = () => {
  memo.clear();
  flights.clear();
  chunks.clear();
};
// Two pieces that are open to each other along the whole of a shared side, and make a convex shape together, are one room. It is one thing to draw instead of two
export function weld(L) {
  const same = (a, b) => Math.hypot(a.x - b.x, a.z - b.z) < 0.012;
  let go = true;
  const V = p => {
    const n = p.length;
    for (let i = 0; i < n; i++) {
      const a = p[i],
        b = p[(i + 1) % n],
        c = p[(i + 2) % n];
      if ((b.x - a.x) * (c.z - b.z) - (b.z - a.z) * (c.x - b.x) < -0.003) return false;
    }
    return true;
  };
  while (go) {
    go = false;
    for (let a = 0; a < L.length && !go; a++) {
      const A = L[a];
      if (A.fix) continue;
      for (const s of A.segs) {
        if (s.what !== 'sky') continue;
        const mx = (s.a.x + s.b.x) / 2 - s.nx * 0.03,
          mz = (s.a.z + s.b.z) / 2 - s.nz * 0.03,
          b = L.findIndex(q => q !== A && !q.fix && has(q.poly, mx, mz));
        if (b < 0) continue;
        const B = L[b];
        if (!!AIR[A.role] !== !!AIR[B.role] || A.role === 'pit' || B.role === 'pit' || A.area + B.area > 210) continue;
        const p = A.poly,
          q = B.poly,
          i = p.findIndex((v, i) => q.some((w, j) => same(v, q[(j + 1) % q.length]) && same(p[(i + 1) % p.length], w)));
        if (i < 0) continue;
        const j = q.findIndex((w, j) => same(p[i], q[(j + 1) % q.length]) && same(p[(i + 1) % p.length], w)),
          u = [];
        for (let n = 1; n < p.length; n++) u.push(p[(i + n) % p.length]);
        u.push(p[i]);
        const f = [];
        for (let n = 2; n < q.length; n++) f.push(q[(j + n) % q.length]);
        const poly = tidy([...u, ...f]);
        if (poly.length < 3 || poly.length > 7 || !V(poly)) continue;
        const on = s => {
          const x = (s.a.x + s.b.x) / 2,
            z = (s.a.z + s.b.z) / 2,
            a = p[i],
            b = p[(i + 1) % p.length],
            l = Math.hypot(b.x - a.x, b.z - a.z);
          return (
            Math.abs((x - a.x) * (b.z - a.z) - (z - a.z) * (b.x - a.x)) / l < 0.02 &&
            (x - a.x) * (b.x - a.x) + (z - a.z) * (b.z - a.z) > 0 &&
            (x - b.x) * (a.x - b.x) + (z - b.z) * (a.z - b.z) > 0
          );
        };
        const big = A.area >= B.area ? A : B;
        L[Math.min(a, b)] = {
          n: Math.min(A.n, B.n),
          role: big.role,
          tall: A.tall || B.tall,
          key: A.key,
          lie: big.lie || A.lie || B.lie,
          poly,
          area: A.area + B.area,
          segs: [...A.segs.filter(s => !on(s)), ...B.segs.filter(s => !on(s))],
        };
        L.splice(Math.max(a, b), 1);
        go = true;
        break;
      }
    }
  }
  return L;
}
export const segsOf = R => {
  const o = [];
  for (const e of R.edges)
    for (const [s0, s1, what] of e.opens)
      o.push({
        a: { x: e.ax + e.ux * s0, z: e.az + e.uz * s0 },
        b: { x: e.ax + e.ux * s1, z: e.az + e.uz * s1 },
        nx: e.nx,
        nz: e.nz,
        what,
      });
  return o;
};
