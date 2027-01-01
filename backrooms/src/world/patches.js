// Places that grow from one point until they have had enough. Homes are small ones and there are a lot of them. A neighborhood is a rare one, put down whole.
// How big is only ever likely, never fixed: each time one could stop there is a chance that it carries on.
import { hash, noise, rng } from '../core/rng.js';
import { TUNE } from './tune.js';
import { V, holds } from './polygon.js';

const KINDS = {
  home: { grid: 104, few: 7, more: 10, on: 0.27, step: 5, full: 0.5, usual: 11, clear: 62 },
  hood: { grid: 270, few: 22, more: 9, on: 0.3, step: 7, full: 0.26, usual: 5, clear: 120 },
};
export function makePatches(X) {
  // X: what the floor plan can be asked. Nothing here may depend on what kind of place anything is
  // where one would start, before anything is known about the ground there
  const begun = new Map(),
    start = (what, a, b, k) => {
      const key = what + a + ',' + b + ',' + k;
      let s = begun.get(key);
      if (!s) {
        if (begun.size > 9000) begun.clear();
        begun.set(key, (s = start0(what, a, b, k)));
      }
      return s;
    };
  const start0 = (what, a, b, k) => {
    const K = KINDS[what],
      r = rng(hash(a, b, k, what === 'hood' ? 1701 : 1700)),
      c = V((a + r.r(0.3, 0.7)) * K.grid, (b + r.r(0.3, 0.7)) * K.grid);
    return {
      r,
      c,
      on:
        r() < Math.min(0.95, (K.full * (TUNE.w[what] ?? K.usual)) / K.usual) &&
        Math.hypot(c.x - 18, c.z - 18) > K.clear,
    };
  };
  const all = new Map(),
    at = (what, a, b, k) => {
      const key = what + a + ',' + b + ',' + k;
      let P = all.get(key);
      if (P !== undefined) return P;
      if (all.size > 9000) all.clear();
      P = null;
      const K = KINDS[what],
        { r, c, on } = start0(what, a, b, k),
        size = TUNE.size[what] ?? 1;
      if (on) {
        const others = [];
        for (let i = -2; i < 3; i++)
          for (let j = -2; j < 3; j++)
            if (i || j) {
              const o = start(what, a + i, b + j, k);
              if (o.on) others.push(o.c);
            }
        /* two that touch are one big one, so they keep off each other's ground */ let n = K.few + r() * K.more;
        while (r.p(K.on)) n += r() * K.step * 2;
        n = Math.max(1, Math.round(n * size));
        const th = r() * Math.PI,
          C = Math.cos(th),
          S = Math.sin(th),
          long = r.r(1, what === 'hood' ? 1.35 : 1.9),
          far = Math.sqrt((n * 235) / Math.PI) * long * 1.5 + 20,
          T = X.around(c, far),
          s0 = T.find(t => holds(t.p, c, -1e-6)),
          free = t =>
            others.every(o => Math.hypot(t.m.x - o.x, t.m.z - o.z) > Math.hypot(t.m.x - c.x, t.m.z - c.z) + 32) &&
            !X.mallsNear(t.m, what === 'hood' ? 24 : 12).length &&
            Math.hypot(t.m.x - 18, t.m.z - 18) > K.clear - 18;
        if (s0 && free(s0)) {
          const score = t => {
              const x = t.m.x - c.x,
                z = t.m.z - c.z;
              return (
                Math.hypot((x * C + z * S) / long, (z * C - x * S) * long) *
                (0.65 + 0.7 * noise(t.m.x / 24, t.m.z / 24, 1702 + k))
              );
            },
            got = new Map([[s0.id, s0]]),
            rim = new Map(),
            look = t => {
              for (const o of X.beside(t))
                if (o && !got.has(o.id) && !rim.has(o.id) && free(o)) rim.set(o.id, [score(o), o]);
            };
          look(s0);
          while (got.size < n && rim.size) {
            let m = null;
            for (const q of rim.values()) if (!m || q[0] < m[0] || (q[0] === m[0] && q[1].id < m[1].id)) m = q;
            rim.delete(m[1].id);
            got.set(m[1].id, m[1]);
            look(m[1]);
          }
          if (got.size > Math.min(n * 0.5, K.few)) {
            const L = [...got.values()];
            P = { id: key, c, L, r: Math.max(...L.map(t => Math.hypot(t.m.x - c.x, t.m.z - c.z))) + 17 };
          }
        }
      }
      all.set(key, P);
      return P;
    };
  const find = (what, x, z, k) => {
    const G = KINDS[what].grid,
      p = V(x, z),
      i = Math.floor(x / G),
      j = Math.floor(z / G);
    for (let a = i - 1; a <= i + 1; a++)
      for (let b = j - 1; b <= j + 1; b++) {
        const P = at(what, a, b, k);
        if (P && Math.hypot(P.c.x - x, P.c.z - z) < P.r)
          for (const t of P.L) if (Math.hypot(t.m.x - x, t.m.z - z) < 17 && holds(t.p, p, -1e-6)) return P;
      }
    return null;
  };
  return {
    hood: (x, z) => (TUNE.w.hood === 0 ? null : find('hood', x, z, 0)),
    home: (x, z, k) => (TUNE.w.home === 0 ? null : find('home', x, z, Math.floor(k / 2))),
    clear: () => {
      all.clear();
      begun.clear();
    },
  }; // homes are two floors high
}
