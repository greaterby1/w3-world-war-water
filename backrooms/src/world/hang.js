// Putting a built thing along a wall.

// evenly along a wall, wherever there is wall
export function along(R, e, step, w, y0, y1, fn, gap = 0.15) {
  const n = Math.floor((e.len - 0.5) / step);
  if (n < 1) return;
  for (let i = 0; i < n; i++) {
    const s = e.len / 2 + (i - (n - 1) / 2) * step;
    if (
      s < w / 2 + 0.1 ||
      s > e.len - w / 2 - 0.1 ||
      e.opens.some(
        q => s + w / 2 > q.s0 - gap && s - w / 2 < q.s1 + gap && q.o.y1 > R.lo + y0 - 0.05 && q.o.y0 < R.lo + y1,
      )
    )
      continue;
    const x = e.ax + e.ux * s,
      z = e.az + e.uz * s;
    if (
      R.foot.some(
        f =>
          Math.abs((x - f.x) * f.ux + (z - f.z) * f.uz) < f.hx + w / 2 + 0.1 &&
          Math.abs(-(x - f.x) * f.uz + (z - f.z) * f.ux) < f.hz + w / 2 + 0.1,
      ) ||
      R.props.some(p => p.hang && Math.abs(p.y - R.lo - y0) < 2 && Math.hypot(p.x - x, p.z - z) < w / 2 + 0.5)
    )
      continue;
    fn(x, z, Math.atan2(e.nx, e.nz), i, s);
  }
}

export const struct = (R, x, y, z, yaw, parts, o = {}) => {
  const p = { k: 'struct', x, z, y, yaw, s: 1, v: 0, parts, rad: 0, ...o };
  R.props.push(p);
  return p;
};

export const B = (x, y, z, w, h, d, m, c, o) => ({ x, y, z, w, h, d, m, c, ...o });
