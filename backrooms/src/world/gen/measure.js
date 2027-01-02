// Floors, ceilings and edges of a room.

export const ceilY = (R, x, z) => R.c0 + R.cx * x + R.cz * z;
// over the hole in this room's floor (or, for the one below, under it)
export const inHole = (h, x, z, m = 0) => {
  const a = x - h.x,
    b = z - h.z;
  return Math.abs(a * h.c - b * h.s) < h.hx + m && Math.abs(a * h.s + b * h.c) < h.hz + m;
};
// how high it is over this spot, for somebody's head: under a stairwell that is the ceiling of the floor above
export function headY(R, x, z) {
  for (const g of R.gaps) if (inHole(g, x, z, 0.02)) return g.top ?? g.y1 + 2;
  for (const s of R.slots || [])
    if (inHole(s, x, z, 0.02)) {
      const k = ((x - s.x) * s.c - (z - s.z) * s.s) / s.hx;
      return s.y0 + (s.y1 - s.y0) * Math.max(0, Math.min(1, (k + 1) / 2));
    }
  return ceilY(R, x, z);
}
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

// LV: storey height
export const RISE = 0.165;

export function H(x, z) {
  return 0; // one continuous ground, shared by every room, so doors always line up
}

export const H1 = H;

// which wall of this room an opening is in
export const wallOf = (R, o) => {
  for (const e of R.edges) for (const k of e.opens) if (k.o === o || k.o.id === o.id) return e;
  return null;
};

export function extent(p, ux, uz) {
  let a = 1e9,
    b = -1e9,
    c = 1e9,
    d = -1e9;
  for (const q of p) {
    const s = q.x * ux + q.z * uz,
      t = -q.x * uz + q.z * ux;
    a = Math.min(a, s);
    b = Math.max(b, s);
    c = Math.min(c, t);
    d = Math.max(d, t);
  }
  return [a, b, c, d];
}

// is there a floor here
export const holed = (R, x, z, m = 0) => R.holes.some(h => inHole(h, x, z, m));
