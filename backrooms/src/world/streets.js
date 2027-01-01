// Homes, but outdoors, except that it is not outdoors. One enormous room with streets in it, and houses along the streets with square corners and front doors. The ceiling is five metres over the roofs.
// Streets run along the seams between the tiles, so every one of them carries on into the next, and there is a house in the middle of each tile that is fat enough to hold one.
import { V, both, mid, ok } from './polygon.js';

const HALF = 3.4,
  KERB = 2.8; // from the middle of the street to a front wall, and to the edge of the garden
const plots = new Map();
export const clearPlots = () => plots.clear();
export function plotOf(t) {
  // the biggest square-cornered house that leaves the street its width
  let h = plots.get(t.id);
  if (h !== undefined) return h;
  if (plots.size > 20000) plots.clear();
  const [a, b] = t.p,
    l = Math.hypot(b.x - a.x, b.z - a.z),
    u = V((b.x - a.x) / l, (b.z - a.z) / l),
    v = V(-u.z, u.x),
    m = mid(t.p),
    W = t.p.map((p, n) => {
      const q = t.p[(n + 1) % 4],
        d = Math.hypot(q.x - p.x, q.z - p.z);
      let x = -(q.z - p.z) / d,
        z = (q.x - p.x) / d;
      if ((m.x - p.x) * x + (m.z - p.z) * z < 0) {
        x = -x;
        z = -z;
      }
      return [(m.x - p.x) * x + (m.z - p.z) * z - HALF, Math.abs(x * u.x + z * u.z), Math.abs(x * v.x + z * v.z)];
    });
  h = null;
  let best = 0;
  for (let w = 2.7; w <= 6; w += 0.15) {
    let d = 6;
    for (const [far, x, z] of W) d = Math.min(d, z > 0.01 ? (far - w * x) / z : far >= w * x ? 9 : 0);
    if (d >= 2.7 && w * d > best) {
      best = w * d;
      h = { m, u, v, w, d };
    }
  }
  plots.set(t.id, h);
  return h;
}
export function street(t, r, bsp) {
  const h = plotOf(t),
    P = [],
    c = mid(t.p);
  let rest = t.p;
  t.p.forEach((a, n) => {
    const b = t.p[(n + 1) % 4],
      d = Math.hypot(b.x - a.x, b.z - a.z);
    let x = -(b.z - a.z) / d,
      z = (b.x - a.x) / d;
    if ((c.x - a.x) * x + (c.z - a.z) * z < 0) {
      x = -x;
      z = -z;
    }
    if (!ok(rest)) return;
    const [on, edge] = both(rest, V(a.x + x * KERB, a.z + z * KERB), x, z);
    if (ok(edge)) P.push({ p: edge, role: 'road' });
    rest = on;
  });
  if (!ok(rest)) return P;
  if (!h) return [...P, { p: rest, role: 'yard' }];
  const cut = (n, d) => {
      const [out, on] = both(rest, V(h.m.x + n.x * d, h.m.z + n.z * d), n.x, n.z);
      if (ok(out)) P.push({ p: out, role: 'yard' });
      rest = on;
    },
    neg = n => V(-n.x, -n.z);
  const s = r.p(0.5) ? 1 : -1,
    yard = r.p(0.55) && h.d > 3.4 ? r.r(0.6, 1.2) : 0;
  cut(h.u, h.w);
  cut(neg(h.u), h.w);
  cut(h.v, h.d - (s > 0 ? yard : 0));
  cut(neg(h.v), h.d - (s < 0 ? yard : 0)); // not all the same depth
  return [...P, ...bsp(rest, r, 13, 0, [], 'house')];
}
