// Where each bit of light is stored.
import { H, floorY, ceilY, inside } from '../../world/gen/measure.js';

export function ambient(R) {
  // energy balance estimate, for surfaces we have not baked
  if (R.amb) return R.amb;
  let p = [0, 0, 0];
  for (const l of R.lights) for (let k = 0; k < 3; k++) p[k] += l.L[k] * 4 * l.hl * l.hw * (l.pt ? 6 : Math.PI);
  const A = R.area * 2 + (R.wid + R.len) * 2 * R.h;
  return (R.amb = p.map(v => v / A / 0.42));
}
export const albedo = (R, s) => (s === 0 ? R.fc : s === 1 ? R.cc : s === 2 ? R.wall : [0.35, 0.34, 0.31]);

export function layout(R) {
  const ts = R.area > 500 ? 0.5 : R.area > 160 ? 0.38 : R.area > 60 ? 0.28 : 0.2,
    W = 256,
    surf = [];
  let x = 0,
    y = 0,
    rh = 0;
  const put = (w, h) => {
    w = Math.min(w, W - 2);
    if (x + w + 2 > W) {
      x = 0;
      y += rh;
      rh = 0;
    }
    const r = { x: x + 1, y: y + 1, w, h };
    x += w + 2;
    rh = Math.max(rh, h + 2);
    return r;
  };
  const n = (d, t = ts) => Math.max(3, Math.ceil(d / t) + 1);
  let yt = -1e9;
  for (const v of R.inner) yt = Math.max(yt, ceilY(R, v.x, v.z));
  R.yt = yt;
  surf.push(put(n(R.x1 - R.x0), n(R.z1 - R.z0)), put(n(R.x1 - R.x0), n(R.z1 - R.z0)));
  for (const e of R.edges)
    surf.push(e.t === 0 ? put(3, 3) : put(n(e.len), n(yt - R.lo, Math.max(ts, (yt - R.lo) / 60))));
  R.surf = surf;
  R.aw = W;
  R.ah = y + rh;
  R.dir = new Float32Array(R.aw * R.ah * 3);
}
const flr = (R, x, z) => (R.fp ? floorY(R, x, z) : R.flat ? R.lo : H(x, z) + R.base);
export function clampIn(R, p, m) {
  for (let k = 0; k < 3; k++)
    for (const e of R.edges) {
      const d = (p[0] - e.ax) * e.nx + (p[2] - e.az) * e.nz;
      if (d < m) {
        p[0] += e.nx * (m - d);
        p[2] += e.nz * (m - d);
      }
    }
}
export function texel(R, k, i, j, p, n) {
  // world position + normal of a texel; false if far outside
  const r = R.surf[k],
    u = i / (r.w - 1),
    v = j / (r.h - 1);
  if (k === 0 && R.air && !R.pit) return false;
  if (k > 1 && R.edges[k - 2].t === 0) return false;
  if (k < 2) {
    p[0] = R.x0 + (R.x1 - R.x0) * u;
    p[2] = R.z0 + (R.z1 - R.z0) * v;
    const m = 1.6 * Math.max((R.x1 - R.x0) / (r.w - 1), (R.z1 - R.z0) / (r.h - 1));
    if (!inside(R, p[0], p[2], -m)) return false;
    clampIn(R, p, 0.04);
    if (k === 0) {
      p[1] = flr(R, p[0], p[2]) + 0.03;
      n[0] = 0;
      n[1] = 1;
      n[2] = 0;
      if (!R.flat) {
        const a = H(p[0] + 0.1, p[2]) + R.base - p[1] + 0.03,
          b = H(p[0], p[2] + 0.1) + R.base - p[1] + 0.03;
        const l = Math.hypot(a, 0.1, b);
        if (!R.step) {
          n[0] = -a / l;
          n[1] = 0.1 / l;
          n[2] = -b / l;
        }
      }
    } else {
      p[1] = ceilY(R, p[0], p[2]) - 0.05;
      n[0] = 0;
      n[1] = -1;
      n[2] = 0;
    }
  } else {
    const e = R.edges[k - 2],
      s = Math.min(e.len - 0.04, Math.max(0.04, u * e.len));
    p[0] = e.ax + e.ux * s + e.nx * 0.02;
    p[2] = e.az + e.uz * s + e.nz * 0.02;
    p[1] = Math.min(ceilY(R, p[0], p[2]) - 0.04, Math.max(flr(R, p[0], p[2]) + 0.04, R.lo + (R.yt - R.lo) * v));
    n[0] = e.nx;
    n[1] = 0;
    n[2] = e.nz;
  }
  return true;
}
