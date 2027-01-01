// Where one floor runs into another. Two things happen round the same point: a long ramp goes from one floor to the next, and one of the two floors takes on what the other is, and only slowly goes back to being itself.
import { hash, noise, rng } from '../core/rng.js';
import { TUNE } from './tune.js';
import { V, holds } from './polygon.js';
import { sides } from './wells.js';

const GRID = 72,
  LAND = 2.6,
  HALF = 1.7;
export function makeSeams() {
  // which floor gives way to which, and where. Asks nothing of the floor plan, so the floor plan can ask it anything
  const all = new Map(),
    cell = (a, b) => {
      const key = a + ',' + b;
      let L = all.get(key);
      if (L) return L;
      if (all.size > 4000) all.clear();
      const r = rng(hash(a, b, 1600)),
        p = r.p(0.5) ? 1 : 0;
      L = [];
      for (const n of [-4, -2, 0, 2]) {
        const c = V((a + r.r(0.42, 0.58)) * GRID, (b + r.r(0.42, 0.58)) * GRID),
          k = n + p,
          R = r.r(20, 34),
          up = r.p(0.5),
          on = r.p(0.8);
        if (Math.hypot(c.x - 18, c.z - 18) > 75)
          L.push({
            c,
            k,
            R,
            to: up ? k + 1 : k,
            from: up ? k : k + 1,
            on,
            h: hash(a, b, n, 1601),
            id: 'R' + key + ',' + k,
          });
      }
      all.set(key, L);
      return L;
    };
  const near = (x, z, r) => {
    const o = [];
    for (let a = Math.floor((x - r) / GRID); a <= Math.floor((x + r) / GRID); a++)
      for (let b = Math.floor((z - r) / GRID); b <= Math.floor((z + r) / GRID); b++) o.push(...cell(a, b));
    return o;
  };
  // under 1 the floor is the other one's; from there to 1.6 it is getting back to itself
  const at = (x, z, k) => {
    if (!(TUNE.blend ?? 1)) return null;
    let m = null;
    for (const S of near(x, z, 56)) {
      if (!S.on || S.to !== k) continue;
      const s =
        Math.hypot(S.c.x - x, S.c.z - z) / (S.R * (TUNE.blend ?? 1) * (0.72 + noise(x / 19, z / 19, 1602) * 0.56));
      if (s < 1.6 && (!m || s < m.s)) m = { s, from: S.from };
    }
    return m;
  };
  return { near, at, clear: () => all.clear() };
}
export function makeRamps(X) {
  // X: what the floor plan can be asked
  const all = new Map(),
    fit = S => {
      let Z = all.get(S.id);
      if (Z !== undefined) return Z;
      if (all.size > 6000) all.clear();
      Z = null;
      const r = rng(S.h),
        k = S.k;
      if (r() < 0.85 * (TUNE.ramps ?? 1))
        for (let go = 0; go < 30 && !Z; go++) {
          const c = V(S.c.x + r.r(-16, 16), S.c.z + r.r(-16, 16)),
            half = (go < 16 ? r.r(12, 14.5) : 10.4) + LAND,
            q = r.p(0.5) ? 1 : 0,
            back = r.p(0.5) ? -1 : 1,
            T = X.around(c, half + 20),
            here = p => T.find(t => Math.hypot(t.m.x - p.x, t.m.z - p.z) < 26 && holds(t.p, p, -1e-6)),
            t = here(c);
          if (!t || !X.drawn(t, k) || !X.drawn(t, k + 1)) continue;
          const th = X.angle(X.kindOf(t, k), t, k) + (q * Math.PI) / 2,
            d = V(Math.cos(th) * back, Math.sin(th) * back),
            at = (s, w) => V(c.x + d.x * s - d.z * w, c.z + d.z * s + d.x * w),
            box = (a, b) => [at(a, -HALF), at(b, -HALF), at(b, HALF), at(a, HALF)];
          const dots = [];
          for (let s = -half - 2; s <= half + 2; s += 2)
            for (const w of [-HALF - 0.8, 0, HALF + 0.8]) dots.push(at(s, w));
          const on = [...new Set(dots.map(here))];
          if (
            on.includes(undefined) ||
            !X.level(on) ||
            on.some(t => !X.drawn(t, k) || !X.drawn(t, k + 1)) ||
            X.mallsNear(c, half + 4).length
          )
            continue;
          const p = box(-half, half);
          if (
            [k, k + 1].some(n =>
              [...X.wells(c, half + 2, n), ...X.halls(c, half + 2, n)].some(W =>
                dots.some(v => holds(W.p, v, -1) || Math.hypot(v.x - W.c.x, v.z - W.c.z) < W.r),
              ),
            )
          )
            continue;
          const out = (e, n) =>
            [at(e * (half + 1), 0), at(e * (half - LAND / 2), HALF + 1), at(e * (half - LAND / 2), -HALF - 1)].filter(
              v => X.floor(here(v) || t, v, n),
            ).length > 1;
          if (!out(-1, k) || !out(1, k + 1)) continue;
          /* it has to come out somewhere */ const lo = -half + LAND,
            hi = half - LAND,
            run = hi - lo;
          Z = {
            id: S.id,
            k,
            c,
            p,
            e: sides(p, c),
            r: Math.hypot(half, HALF),
            d,
            a: at(lo, 0),
            b: at(hi, 0),
            run,
            mid: at(0, 0),
            floors: new Map(
              [
                [
                  k,
                  [
                    [-half, lo, 'landing'],
                    [lo, lo + run * 0.6, 'ramp'],
                    [lo + run * 0.6, half, 'solid'],
                  ],
                ],
                [
                  k + 1,
                  [
                    [-half, lo + run * 0.4, 'solid'],
                    [lo + run * 0.4, hi, 'ramp'],
                    [hi, half, 'landing'],
                  ],
                ],
              ].map(([n, L]) => [
                n,
                {
                  id: S.id,
                  p,
                  e: null,
                  edge: '',
                  ramp: 1,
                  parts: L.map(([a, b, role], i) => ({ p: box(a, b), role, key: S.id + 'r' + i })),
                },
              ]),
            ),
          };
          for (const f of Z.floors.values()) f.e = Z.e;
        }
      all.set(S.id, Z);
      return Z;
    };
  const by = (p, r, k) => {
    const o = [];
    for (const S of X.near(p.x, p.z, r + 32))
      if (S.k === k || S.k === k - 1) {
        const Z = fit(S);
        if (Z && Math.hypot(Z.c.x - p.x, Z.c.z - p.z) < Z.r + r) o.push(Z);
      }
    return o;
  };
  return { by, floor: (Z, k) => Z.floors.get(k), clear: () => all.clear() };
}
