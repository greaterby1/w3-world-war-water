// Floors, ceilings and edges of a room.
import { H, RISE } from './lattice.js';

export const ceilY = (R, x, z) => R.c0 + R.cx * x + R.cz * z;
// over the hole in this room's floor (or, for the one below, under it)
export const inHole = (h, x, z, m = 0) => {
  const a = x - h.x,
    b = z - h.z;
  return Math.abs(a * h.c - b * h.s) < h.hx + m && Math.abs(a * h.s + b * h.c) < h.hz + m;
};
export function inside(R, x, z, m = 0) {
  for (const e of R.edges) if ((x - e.ax) * e.nx + (z - e.az) * e.nz < m) return false;
  return true;
}
export function floorY(R, x, z) {
  if (R.fp) return Math.max(R.lo, Math.min(R.hi, R.fp.f0 + R.fp.fx * x + R.fp.fz * z));
  if (R.dips)
    for (const d of R.dips) {
      const px = x - d.x,
        pz = z - d.z,
        a = px * d.c - pz * d.s,
        b = px * d.s + pz * d.c;
      if (Math.abs(a) < d.hx && Math.abs(b) < d.hz)
        return d.sl ? d.y + d.sl * a : d.y + Math.max(0, Math.min(d.n, Math.floor((a + d.hx) / d.tr))) * d.rs;
    }
  if (R.air && !R.pit) return R.lo - 9;
  if (R.flat) return R.lo;
  const y = H(x, z) + R.base;
  return R.step ? Math.floor(y / RISE + 0.001) * RISE : y;
}
