// Light straight from the lamps.
import { trace } from '../trace.js';

export function gatherLights(W, R) {
  // own lights, then those that could shine in through an opening or two
  if (R.gl) return R.gl;
  const out = R.lights.filter(l => l.L[1] > 0).map(l => [l, R]),
    seen = new Set([R.id]);
  // a side that is not there at all is hardly a step: one big floor in several pieces has to be lit as one floor, or you can see where the pieces are
  const rad = Math.max(R.x1 - R.x0, R.z1 - R.z0) / 2,
    todo = [[R, 0]];
  while (todo.length) {
    todo.sort((a, b) => a[1] - b[1]);
    const [Q, d] = todo.shift();
    for (const o of Q.opens) {
      const N = W.other(Q, o);
      if (!N || seen.has(N.id)) continue;
      seen.add(N.id);
      const wide = o.full && o.hw > 0.7 && !N.air,
        c = [];
      for (const l of N.lights)
        if (l.L[1] > 0) {
          const q = Math.hypot(l.x - o.x, l.z - o.z);
          if (q < 11 + (wide ? o.hw : 0) && (!d || Math.hypot(l.x - R.x, l.z - R.z) < rad + 9)) c.push([q, l]);
        }
      c.sort((a, b) => a[0] - b[0]);
      for (const [, l] of c.slice(0, d >= 1 ? 4 : 7)) out.push([l, N]);
      const n = d + (wide ? 0.34 : 1);
      if (o.hw > 0.7 && n < 1.75 && Math.hypot(o.x - R.x, o.z - R.z) < rad + 8) todo.push([N, n]);
    }
    for (const o of [...(Q.over || []), ...(Q.under || [])]) {
      const N = W.room(o.id);
      if (!N || seen.has(N.id)) continue;
      seen.add(N.id);
      const x = o.p.reduce((s, v) => s + v.x, 0) / o.p.length,
        z = o.p.reduce((s, v) => s + v.z, 0) / o.p.length;
      N.lights
        .filter(l => l.L[1] > 0)
        .map(l => [Math.hypot(l.x - x, l.z - z), l])
        .filter(q => q[0] < 14)
        .sort((a, b) => a[0] - b[0])
        .slice(0, 9)
        .forEach(q => out.push([q[1], N]));
      if (d < 2) todo.push([N, d + 1]);
    }
  }
  return (R.gl = out);
}
export const E3 = [0, 0, 0];
export function direct(W, R, p, n, sd, ns) {
  E3[0] = E3[1] = E3[2] = 0;
  const ls = gatherLights(W, R);
  for (let q = 0; q < ls.length; q++) {
    const l = ls[q][0],
      cx = l.x - p[0],
      cy = l.y - p[1],
      cz = l.z - p[2],
      d2 = cx * cx + cy * cy + cz * cz,
      A = 4 * l.hl * l.hw;
    if ((!l.pt && (l.fl ? cy >= -0.01 : cy <= 0.01)) || (l.L[1] * A * 3) / (d2 + 0.2) < 0.012) continue;
    const m = d2 < 30 ? ns : 1;
    for (let k = 0; k < m; k++) {
      const h = m === 1 ? 0.5 : m === 2 ? 0.25 + k * 0.5 : [0.375, 0.875, 0.125, 0.625][k],
        g = m === 1 ? 0.5 : m === 2 ? 0.3 + k * 0.4 : [0.125, 0.375, 0.625, 0.875][k],
        a = (h * 2 - 1) * l.hl,
        b = (g * 2 - 1) * l.hw;
      let x = cx + l.ux * a - l.uz * b,
        y = cy,
        v = 0,
        z = cz + l.uz * a + l.ux * b;
      const r2 = x * x + y * y + z * z,
        r = Math.sqrt(r2);
      x /= r;
      y /= r;
      z /= r;
      const c = x * n[0] + y * n[1] + z * n[2];
      if (c <= 0) continue;
      const w =
        (c *
          (l.pt === 2
            ? y < -0.02
              ? 0.07
              : y > 0.3
                ? 2.1
                : 0.9
            : l.pt
              ? y < -0.2
                ? 1.25
                : y > 0.75
                  ? 0.9
                  : 0.42
              : (v = l.fl ? -y : y) * (0.16 + 1.24 * v * v)) *
          A) /
        (r2 + A * 0.15) /
        m;
      if (w * l.L[1] < 0.001) continue;
      if (trace(W, R, p[0], p[1], p[2], x, y, z, r - 0.06)) continue;
      E3[0] += w * l.L[0];
      E3[1] += w * l.L[1];
      E3[2] += w * l.L[2];
    }
  }
}
