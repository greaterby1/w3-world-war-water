// Flat shapes seen from above, as lists of corners { x, z } going round one way: cutting, measuring, joining.
import { corner } from './gen/lattice.js';

export const V = (x, z) => ({ x, z });

export const mix = (a, b, t) => V(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t);

export const mid = p => {
  let x = 0,
    z = 0;
  for (const v of p) {
    x += v.x / p.length;
    z += v.z / p.length;
  }
  return V(x, z);
};

export const area = p => {
  let s = 0;
  for (let i = 0; i < p.length; i++) {
    const a = p[i],
      b = p[(i + 1) % p.length];
    s += a.x * b.z - b.x * a.z;
  }
  return Math.abs(s) / 2;
};

export const pt = (i, j) => {
  const c = corner(i, j);
  return V(c[0], c[1]);
};

export const quadOf = (i, j) => [pt(i, j), pt(i + 1, j), pt(i + 1, j + 1), pt(i, j + 1)];

export function clip(p, o, nx, nz) {
  // the part of p on the n side of a line through o
  const out = [];
  for (let i = 0; i < p.length; i++) {
    const a = p[i],
      b = p[(i + 1) % p.length],
      da = (a.x - o.x) * nx + (a.z - o.z) * nz,
      db = (b.x - o.x) * nx + (b.z - o.z) * nz;
    if (da >= -1e-6) out.push(a);
    if ((da > 1e-6 && db < -1e-6) || (da < -1e-6 && db > 1e-6)) out.push(mix(a, b, da / (da - db)));
  }
  return out.filter((v, i) => {
    const w = out[(i + 1) % out.length];
    return Math.hypot(v.x - w.x, v.z - w.z) > 1e-4;
  });
}

export const both = (p, o, nx, nz) => [clip(p, o, nx, nz), clip(p, o, -nx, -nz)];

export const holds = (p, q, m = 0) => {
  const c = mid(p);
  for (let i = 0; i < p.length; i++) {
    const a = p[i],
      b = p[i + 1 < p.length ? i + 1 : 0],
      x = b.x - a.x,
      z = b.z - a.z,
      l = Math.hypot(x, z) || 1;
    if (((x * (q.z - a.z) - z * (q.x - a.x)) / l) * Math.sign((x * (c.z - a.z) - z * (c.x - a.x)) / l) < m)
      return false;
  }
  return true;
};

export const ok = p => p.length > 2 && area(p) > 0.05;

export function thick(p) {
  let m = 1e9;
  for (let i = 0; i < p.length; i++) {
    const a = p[i],
      b = p[(i + 1) % p.length],
      l = Math.hypot(b.x - a.x, b.z - a.z);
    if (l < 0.05) continue;
    let w = 0;
    for (const v of p) w = Math.max(w, Math.abs((b.x - a.x) * (v.z - a.z) - (b.z - a.z) * (v.x - a.x)) / l);
    m = Math.min(m, w);
  }
  return m;
}
