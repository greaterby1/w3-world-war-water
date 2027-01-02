// The room as triangles.

const f32 = new Float32Array(1),
  i32 = new Int32Array(f32.buffer);
export function half(v) {
  f32[0] = Math.min(v, 60000);
  const x = i32[0],
    e = ((x >> 23) & 255) - 112;
  if (e <= 0) return 0;
  return (e << 10) | ((x >> 13) & 1023);
}

// ---- mesh -----------------------------------------------------------------------------
// vertex: pos3 nrm3 light4(uv or rgb, w=1 for rgb) mat4(id, tint) st2
export class Mesh {
  constructor() {
    this.v = [];
    this.i = [];
    this.n = 0;
  }
  vert(x, y, z, nx, ny, nz, l, m, c, s, t) {
    this.v.push(x, y, z, nx, ny, nz, l[0], l[1], l[2], l[3], m, c[0], c[1], c[2], s, t);
    return this.n++;
  }
  quad(a, b, c, d) {
    this.i.push(a, b, c, a, c, d);
  }
}
export function clipCell(poly, x0, x1, z0, z1) {
  let p = poly;
  const cl = (ax, k, v) => {
    const o = [];
    for (let i = 0; i < p.length; i++) {
      const a = p[i],
        b = p[(i + 1) % p.length],
        da = k * (a[ax] - v),
        db = k * (b[ax] - v);
      if (da >= 0) o.push(a);
      if (da >= 0 !== db >= 0) {
        const t = da / (da - db);
        o.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
      }
    }
    p = o;
  };
  cl(0, 1, x0);
  if (p.length) cl(0, -1, x1);
  if (p.length) cl(1, 1, z0);
  if (p.length) cl(1, -1, z1);
  return p;
}

export function ringOf(poly, h) {
  // the floor, less the piece somebody took out of it
  const loc = poly.map(([x, z]) => [(x - h.x) * h.c - (z - h.z) * h.s, (x - h.x) * h.s + (z - h.z) * h.c]),
    B = 1e3,
    { hx, hz } = h,
    on = (p, a) => {
      const o = [];
      p.forEach((q, i) => {
        const n = p[(i + 1) % p.length];
        o.push(q);
        if (Math.abs(q[0] - a) < 1e-6 && Math.abs(n[0] - a) < 1e-6)
          for (const v of n[1] > q[1] ? [-hz, hz] : [hz, -hz]) if ((v - q[1]) * (v - n[1]) < 0) o.push([a, v]);
      });
      return o;
    };
  return [
    on(clipCell(loc, -B, -hx, -B, B), -hx),
    on(clipCell(loc, hx, B, -B, B), hx),
    clipCell(loc, -hx, hx, -B, -hz),
    clipCell(loc, -hx, hx, hz, B),
  ]
    .filter(p => p.length > 2)
    .map(p => p.map(([a, b]) => [h.x + a * h.c + b * h.s, h.z - a * h.s + b * h.c]));
}
// A hole that goes up to the side of a room never goes quite up to it, and what was left between them is a hair of floor or ceiling with nothing behind it
export const stands = poly => p =>
  !poly.some((a, i) => {
    const b = poly[(i + 1) % poly.length],
      l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (l < 0.02) return false; // two corners in one place are not a side, and everything would be in line with them
    return p.every(v => Math.abs((v[0] - a[0]) * (b[1] - a[1]) - (v[1] - a[1]) * (b[0] - a[0])) / l < 0.015);
  });
export const less = (polys, q) =>
  polys.flatMap(p => {
    // what is left of a floor once a shape has been taken out of it
    const o = [];
    let r = p;
    for (let i = 0; i < q.length && r.length > 2; i++) {
      const a = q[i],
        b = q[(i + 1) % q.length],
        l = Math.hypot(b.x - a.x, b.z - a.z),
        nx = -(b.z - a.z) / l,
        nz = (b.x - a.x) / l,
        cl = k => {
          const g = [];
          for (let j = 0; j < r.length; j++) {
            const u = r[j],
              v = r[(j + 1) % r.length],
              d = k * ((u[0] - a.x) * nx + (u[1] - a.z) * nz),
              e = k * ((v[0] - a.x) * nx + (v[1] - a.z) * nz);
            if (d >= 0) g.push(u);
            if (d >= 0 !== e >= 0) {
              const t = d / (d - e);
              g.push([u[0] + (v[0] - u[0]) * t, u[1] + (v[1] - u[1]) * t]);
            }
          }
          return g;
        },
        out = cl(-1);
      if (out.length > 2) o.push(out);
      r = cl(1);
    }
    return o;
  });
export const rectOf = h =>
  [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ].map(([a, b]) => ({ x: h.x + a * h.hx * h.c + b * h.hz * h.s, z: h.z - a * h.hx * h.s + b * h.hz * h.c }));
export const clamp01 = v => Math.max(0, Math.min(1, v));
