// A whole room, built and lit.
import { H as H9, RISE, floorY, ceilY } from '../../world/gen/measure.js';
import { T } from '../../core/size.js';
import { glow } from '../glow.js';
import { partsOf, within } from '../trace.js';
import { M, CARRY } from '../../world/props.js';
import { clampIn } from './layout.js';
import { E3, direct } from './direct.js';
import { G3, bakeDirect, bakeIndirect, gather } from './bounce.js';
import { Mesh, clamp01, clipCell, half, less, rectOf, ringOf, stands } from './mesh.js';

// how thick a floor is. A wall goes down to the ceiling underneath, where the wall down there has come up a hair past it. Any less and there is a crack all round
const SLAB = 0.35;
export function buildRoom(W, R) {
  const H = (x, z) => (R.fp ? floorY(R, x, z) : H9(x, z) + R.base);
  const ms = new Mesh(),
    gl = new Mesh(),
    uvS = (k, u, v) => {
      const r = R.surf[k];
      return [(r.x + 0.5 + u * (r.w - 1)) / R.aw, (r.y + 0.5 + v * (r.h - 1)) / R.ah, 0, 0];
    };
  const fuv = (k, x, z) => uvS(k, (x - R.x0) / (R.x1 - R.x0), (z - R.z0) / (R.z1 - R.z0)),
    poly = R.inner.map(p => [p.x, p.z]);
  const clampX = x => Math.max(R.x0, Math.min(R.x1, x)),
    clampZ = z => Math.max(R.z0, Math.min(R.z1, z));
  // floor
  if (R.flat)
    for (const pl of R.air && !R.pit
      ? []
      : R.holes
        ? R.holes.reduce((L, h) => less(L, rectOf(h)), [poly]).filter(stands(poly))
        : R.hole
          ? ringOf(poly, R.hole)
          : [poly]) {
      const b = pl.map(p =>
        ms.vert(p[0], R.fp ? H(p[0], p[1]) : R.lo, p[1], 0, 1, 0, fuv(0, p[0], p[1]), R.fm, R.fc, 0, 0),
      );
      for (let i = 1; i < b.length - 1; i++) ms.i.push(b[0], b[i + 1], b[i]);
    }
  else {
    const g = R.area > 300 ? 0.9 : 0.5,
      nrm = (x, z) => {
        const a = (H(x + 0.1, z) - H(x - 0.1, z)) / 0.2,
          b = (H(x, z + 0.1) - H(x, z - 0.1)) / 0.2,
          l = Math.hypot(a, 1, b);
        return [-a / l, 1 / l, -b / l];
      };
    for (let x = Math.floor(R.x0 / g) * g; x < R.x1; x += g)
      for (let z = Math.floor(R.z0 / g) * g; z < R.z1; z += g) {
        const c = clipCell(poly, x, x + g, z, z + g);
        if (c.length < 3) continue;
        if (!R.step) {
          const b = c.map(p => {
            const n = nrm(p[0], p[1]);
            return ms.vert(p[0], H(p[0], p[1]), p[1], n[0], n[1], n[2], fuv(0, p[0], p[1]), R.fm, R.fc, 0, 0);
          });
          for (let i = 1; i < b.length - 1; i++) ms.i.push(b[0], b[i + 1], b[i]);
          continue;
        }
        for (let i = 1; i < c.length - 1; i++) {
          // slice by contour: the slope becomes stairs that follow the hill
          const tri = [c[0], c[i], c[i + 1]].map(p => [p[0], p[1], H(p[0], p[1])]),
            lo = Math.floor(Math.min(...tri.map(p => p[2])) / RISE + 0.001),
            hi = Math.floor(Math.max(...tri.map(p => p[2])) / RISE + 0.001);
          for (let k = lo; k <= hi; k++) {
            let p = tri;
            const cl = (s, v) => {
              const o = [];
              for (let q = 0; q < p.length; q++) {
                const a = p[q],
                  b = p[(q + 1) % p.length],
                  da = s * (a[2] - v),
                  db = s * (b[2] - v);
                if (da >= 0) o.push(a);
                if (da >= 0 !== db >= 0) {
                  const t = da / (da - db);
                  o.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, v]);
                }
              }
              p = o;
            };
            if (k > lo) cl(1, k * RISE);
            if (k < hi && p.length) cl(-1, (k + 1) * RISE);
            if (p.length < 3) continue;
            const y = k * RISE;
            const b = p.map(q => ms.vert(q[0], y, q[1], 0, 1, 0, fuv(0, q[0], q[1]), R.fm, R.fc, 0, 0));
            for (let q = 1; q < b.length - 1; q++) ms.i.push(b[0], b[q + 1], b[q]);
            if (k < hi) {
              const e = p.filter(q => Math.abs(q[2] - (k + 1) * RISE) < 1e-6);
              if (e.length >= 2) {
                const [A, B] = e,
                  n = nrm(A[0], A[1]),
                  l = Math.hypot(n[0], n[2]) || 1,
                  nx = n[0] / l,
                  nz = n[2] / l,
                  c2 = R.fc.map(q => q * 0.78);
                const q = [
                  [A, y],
                  [B, y],
                  [B, y + RISE],
                  [A, y + RISE],
                ].map(([o, yy]) => ms.vert(o[0], yy, o[1], nx, 0, nz, fuv(0, o[0], o[1]), R.fm, c2, 0, 0));
                ms.quad(...q);
              }
            }
          }
        }
      }
  }
  for (const pl of R.gaps
    ? [...R.gaps.map(rectOf), ...(R.slots || []).map(rectOf), ...(R.over || []).map(o => o.p)]
        .reduce(less, [poly])
        .filter(stands(poly))
    : R.gap
      ? ringOf(poly, R.gap)
      : [poly]) {
    const b = pl.map(p => ms.vert(p[0], ceilY(R, p[0], p[1]), p[1], 0, -1, 0, fuv(1, p[0], p[1]), R.cm, R.cc, 0, 0));
    for (let i = 1; i < b.length - 1; i++) ms.i.push(b[0], b[i], b[i + 1]);
  }
  // light at a free point, for anything that isn't a lightmapped surface
  const pt = [0, 0, 0],
    nn = [0, 0, 0],
    vl = (x, y, z, nx, ny, nz) => {
      if (R.bare) return [1, 1, 1, 1];
      pt[0] = x + nx * 0.025;
      pt[1] = y + ny * 0.025;
      pt[2] = z + nz * 0.025;
      nn[0] = nx;
      nn[1] = ny;
      nn[2] = nz;
      const Q = R;
      clampIn(R, pt, 0.015);
      pt[1] = Math.max(pt[1], H(pt[0], pt[2]) + 0.02);
      direct(W, Q, pt, nn, 5, R.lights.length > 6 ? 1 : 2);
      const a = E3[0],
        b = E3[1],
        c = E3[2];
      gather(W, Q, pt, nn, 0, 8);
      return [a + G3[0], b + G3[1], c + G3[2], 1];
    };
  for (const h of R.holes || (R.hole ? [R.hole] : [])) {
    const c = [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ].map(([a, b]) => [h.x + a * h.hx * h.c + b * h.hz * h.s, h.z - a * h.hx * h.s + b * h.hz * h.c]); // the thickness of the floor, seen from the cut
    for (let i = 0; i < 4; i++) {
      if (h.dip && i & 1) continue;
      let [ax, az] = c[i],
        [bx, bz] = c[(i + 1) % 4];
      if (h.dip) {
        let u = 0,
          v = 1;
        for (const e of R.edges) {
          const t = (e.t ? T : 0) + 0.004,
            p = (ax - e.ax) * e.nx + (az - e.az) * e.nz + t,
            q = (bx - e.ax) * e.nx + (bz - e.az) * e.nz + t;
          if (p < 0 && q < 0) v = -1;
          else if (p < 0) u = Math.max(u, p / (p - q));
          else if (q < 0) v = Math.min(v, p / (p - q));
        }
        if (v - u < 0.01) continue;
        [ax, az, bx, bz] = [ax + (bx - ax) * u, az + (bz - az) * u, ax + (bx - ax) * v, az + (bz - az) * v];
      }
      const low = h.lip && i === 3 ? h.y1 - 0.104 : h.y0,
        l = Math.hypot(bx - ax, bz - az),
        nx = -(bz - az) / l,
        nz = (bx - ax) / l,
        v = (x, y, z, d, s) => {
          const L = vl(x + nx * 0.2, h.y1 + 0.1, z + nz * 0.2, nx, 0, nz).map((q, i) => (i < 3 ? q * d : q));
          return ms.vert(x, y, z, nx, 0, nz, L, M.concrete, [0.34, 0.335, 0.32], s, y - h.y1 + 2);
        };
      ms.quad(v(ax, low, az, 0.55, 0), v(bx, low, bz, 0.55, l), v(bx, h.y1, bz, 1, l), v(ax, h.y1, az, 1, 0));
    }
  }
  for (const h of R.slots || []) {
    const at = (a, b) => [h.x + a * h.hx * h.c + b * h.hz * h.s, h.z - a * h.hx * h.s + b * h.hz * h.c],
      L = h.hx * 2,
      sl = Math.hypot(L, h.y1 - h.y0),
      nx = (h.c * (h.y1 - h.y0)) / sl,
      nz = (-h.s * (h.y1 - h.y0)) / sl,
      ny = -L / sl; // the sloping underside over a flight, and the two sides of it
    const v = (a, b, y, X, Y, Z) => {
        const [x, z] = at(a, b),
          q = vl(x + X * 0.2, Math.min(y, h.y0) - 0.15, z + Z * 0.2, X, Y, Z);
        return ms.vert(x, y, z, X, Y, Z, q, M.concrete, [0.34, 0.335, 0.32], (a + 1) * h.hx, y - h.y1 + 2);
      },
      B = 1.004;
    ms.quad(
      v(-B, -B, h.y0 - 0.003, nx, ny, nz),
      v(B, -B, h.y1, nx, ny, nz),
      v(B, B, h.y1, nx, ny, nz),
      v(-B, B, h.y0 - 0.003, nx, ny, nz),
    );
    for (const g of [-1, 1]) {
      const X = -g * h.s,
        Z = -g * h.c,
        p = v(-B, g, h.y0 - 0.003, X, 0, Z),
        q = v(B, g, h.y0 - 0.003, X, 0, Z),
        t = v(B, g, h.y1 + 0.004, X, 0, Z);
      ms.i.push(...(g < 0 ? [p, q, t] : [p, t, q]));
    }
  }
  // where a floor was left out overhead there is no ceiling, and so no seam to close: whatever was put there would hang in the open like a hair.
  // The pieces of a side, from a to b, that have a ceiling on both sides of them
  const roofed = (e, a, b) => {
    const H = [R, ...e.opens.filter(o => o.s1 > a && o.s0 < b).map(o => W?.other(R, o.o))].flatMap(Q => Q?.over || []);
    if (!H.length) return [[a, b]];
    const cut = [a, b];
    for (const { p } of H)
      p.forEach((u, i) => {
        const v = p[(i + 1) % p.length],
          d = q => (q.x - e.ax) * e.nx + (q.z - e.az) * e.nz,
          s = q => (q.x - e.ax) * e.ux + (q.z - e.az) * e.uz,
          m = d(u),
          n = d(v);
        for (const t of [s(u), s(v), m * n < 0 ? s(u) + ((s(v) - s(u)) * m) / (m - n) : a])
          if (t > a && t < b) cut.push(t);
      });
    cut.sort((p, q) => p - q);
    return cut
      .slice(1)
      .map((q, i) => [cut[i], q])
      .filter(([p, q]) => {
        const m = (p + q) / 2;
        return q - p > 0.01 && !H.some(h => within(h.p, e.ax + e.ux * m, e.az + e.uz * m, -0.05));
      });
  };
  // walls
  R.edges.forEach((e, k) => {
    const cu = [0, e.len],
      vs = [];
    for (const o of e.opens) cu.push(Math.max(0, o.s0), Math.min(e.len, o.s1));
    if (!R.flat) for (let s = 1; s < e.len; s++) cu.push(s);
    cu.sort((a, b) => a - b);
    const pos = s => [e.ax + e.ux * s, e.az + e.uz * s],
      s9 = e.ax * e.ux + e.az * e.uz, // measured from the same place for every piece of one wall, so the paper does not start again
      V = (s, y, d = 0) => {
        const [x, z] = pos(s + d);
        return ms.vert(
          x,
          y,
          z,
          e.nx,
          0,
          e.nz,
          uvS(2 + k, s / e.len, Math.max(0, (y - R.lo) / (R.yt - R.lo))),
          R.wm,
          R.wall,
          s + s9,
          y - H(x, z),
        );
      };
    for (let i = 0; i < cu.length - 1; i++) {
      const a = cu[i],
        b = cu[i + 1];
      if (b - a < 1e-4) continue;
      const m = (a + b) / 2,
        hs = e.opens
          .filter(o => m > o.s0 && m < o.s1)
          .map(o => [o.o.y0, o.o.y1])
          .sort((p, q) => p[0] - q[0]),
        [ax, az] = pos(a),
        [bx, bz] = pos(b),
        ca = ceilY(R, ax, az),
        cb = ceilY(R, bx, bz);
      let y = R.lo - SLAB;
      for (const [y0, y1] of hs) {
        if (y0 > y) ms.quad(V(a, y, -0.004), V(a, y0, -0.004), V(b, y0, 0.004), V(b, y, 0.004));
        y = Math.max(y, y1);
      }
      // a hair of overlap, or light leaks through the seams
      const top = (a, b) => {
        const [ax, az] = pos(a),
          [bx, bz] = pos(b);
        ms.quad(
          V(a, y, -0.004),
          V(a, ceilY(R, ax, az) + 0.005, -0.004),
          V(b, ceilY(R, bx, bz) + 0.005, 0.004),
          V(b, y, 0.004),
        );
      };
      if (!hs.length || Math.max(ca, cb) - y > 0.02) top(a, b);
      else for (const [p, q] of roofed(e, a, b)) top(p, q); // no wall is left over the opening, only the seam between two ceilings
    }
    // somebody bricked it up behind
    for (const { o, s0, s1 } of e.opens) {
      const N = o.id !== undefined && W && o.pass && !R.air ? W.other(R, o) : null;
      if (!N || N.air || N.edges.some(f => f.opens.some(q => q.o.id === o.id))) continue;
      const P = (s, y) =>
          ms.vert(
            e.ax + e.ux * s - e.nx * e.t,
            y,
            e.az + e.uz * s - e.nz * e.t,
            e.nx,
            0,
            e.nz,
            uvS(2 + k, clamp01(s / e.len), clamp01((y - R.lo) / (R.yt - R.lo))),
            R.wm,
            R.wall,
            s,
            y - R.lo,
          ),
        y0 = Math.min(o.y0, R.lo - SLAB),
        y1 = o.y1 + 0.006;
      ms.quad(P(s0, y0), P(s0, y1), P(s1, y1), P(s1, y0));
    }
    if (e.t !== 0)
      for (const { o, s0: l0, s1: l1, j0, j1 } of e.opens) {
        // our half of the wall's thickness: from our side of it to the line down the middle, where the other room's half ends on the very same two points
        const s0 = Math.max(0, Math.min(e.len, l0)),
          s1 = Math.max(0, Math.min(e.len, l1)),
          [x0, z0] = pos(s0),
          [x1, z1] = pos(s1),
          dir = o.ux * e.ux + o.uz * e.uz > 0 ? o.hw : -o.hw,
          X0 = o.x - o.ux * dir,
          Z0 = o.z - o.uz * dir,
          X1 = o.x + o.ux * dir,
          Z1 = o.z + o.uz * dir,
          ox = -e.nx * T,
          oz = -e.nz * T,
          c = R.wall.map(v => v * 0.97),
          y0 = o.pass ? o.yf - 0.3 : o.y0,
          y1 = o.y1;
        const q = (p, n, mat, col, st) => {
          const mx = (p[0][0] + p[2][0]) / 2,
            my = o.pass ? Math.max((p[0][1] + p[2][1]) / 2, o.yf + 0.3) : (p[0][1] + p[2][1]) / 2,
            mz = (p[0][2] + p[2][2]) / 2;
          const l = p.map(v =>
            vl(
              v[0] * 0.8 + mx * 0.2 - ox * 0.5,
              Math.max(o.yf + 0.05, v[1] * 0.85 + my * 0.15),
              v[2] * 0.8 + mz * 0.2 - oz * 0.5,
              ...n,
            ),
          );
          ms.quad(...p.map((v, i) => ms.vert(v[0], v[1], v[2], ...n, l[i], mat, col, st ? v[0] : 0, v[1] - o.yf)));
        };
        const jamb = (x, z, X, Z, g) => {
          // square to the cut, and facing into the opening
          const l = Math.hypot(X - x, Z - z);
          return l < 0.01 ? [e.ux * g, 0, e.uz * g] : [(-(Z - z) / l) * g, 0, ((X - x) / l) * g];
        };
        const out = R.D === 'hood' && R.role !== 'house' && o.full;
        const na = jamb(x0, z0, X0, Z0, 1),
          nb = jamb(x1, z1, X1, Z1, -1);
        if (j0 && (!out || s0 > 0.06))
          q(
            [
              [x0, y0, z0],
              [X0, y0, Z0],
              [X0, y1, Z0],
              [x0, y1, z0],
            ],
            na,
            M.paint,
            c,
          );
        if (j1 && (!out || s1 < e.len - 0.06))
          q(
            [
              [x1, y0, z1],
              [x1, y1, z1],
              [X1, y1, Z1],
              [X1, y0, Z1],
            ],
            nb,
            M.paint,
            c,
          );
        // the underside of what is over it. If it goes all the way up that is the ceiling, and there may not be one
        for (const [a, b] of y1 > Math.max(ceilY(R, x0, z0), ceilY(R, x1, z1)) - 0.02
          ? roofed(e, s0, s1)
          : [[s0, s1]]) {
          const u = (a - s0) / (s1 - s0 || 1),
            v = (b - s0) / (s1 - s0 || 1),
            at = (p, q, t) => p + (q - p) * t;
          q(
            [
              [at(x0, x1, u), y1, at(z0, z1, u)],
              [at(X0, X1, u), y1, at(Z0, Z1, u)],
              [at(X0, X1, v), y1, at(Z0, Z1, v)],
              [at(x0, x1, v), y1, at(z0, z1, v)],
            ],
            [0, -1, 0],
            M.paint,
            c,
          );
        }
        if (o.pass && R.air && W?.other(R, o)?.air) {
          // nobody walks through here: there is no floor on either side of it
        } else if (o.pass) {
          const same = Math.abs(o.base - R.base) < 0.5,
            H = (x, z) => H9(x, z) + o.base,
            h = same ? (x, z) => floorY(R, x, z) : () => -99,
            g = o.kind === 'normal' ? [0.33, 0.32, 0.3] : R.fc;
          const n = Math.max(1, Math.ceil((o.hw * 2) / 0.5));
          for (let i = 0; i < n; i++) {
            const a = i / n,
              b = (i + 1) / n,
              xa = x0 + (x1 - x0) * a,
              za = z0 + (z1 - z0) * a,
              xb = x0 + (x1 - x0) * b,
              zb = z0 + (z1 - z0) * b,
              Xa = X0 + (X1 - X0) * a,
              Za = Z0 + (Z1 - Z0) * a,
              Xb = X0 + (X1 - X0) * b,
              Zb = Z0 + (Z1 - Z0) * b,
              lf = (x, z) => fuv(0, x + e.nx * 0.05, z + e.nz * 0.05),
              v = (x, y, z) => ms.vert(x, y, z, 0, 1, 0, lf(x, z), R.fm, g, 0, 0),
              sk = (x, y, z, s) =>
                same
                  ? v(x, y, z)
                  : ms.vert(
                      x,
                      y,
                      z,
                      e.nx,
                      0,
                      e.nz,
                      uvS(2 + k, clamp01((s0 + (s1 - s0) * s) / e.len), clamp01((y - R.lo) / (R.yt - R.lo))),
                      M.paint,
                      [0.5, 0.5, 0.48],
                      s,
                      1,
                    ),
              HA = H(xa, za),
              HB = H(xb, zb),
              ga = Math.max(HA, h(xa, za)),
              gb = Math.max(HB, h(xb, zb));
            ms.quad(v(xa, ga, za), v(xb, gb, zb), v(Xb, H(Xb, Zb), Zb), v(Xa, H(Xa, Za), Za));
            ms.quad(
              sk(xa, ga, za, a),
              sk(xb, gb, zb, b),
              sk(xb, same ? gb - 0.4 : o.yf - 0.4, zb, b),
              sk(xa, same ? ga - 0.4 : o.yf - 0.4, za, a),
            );
            const up = same && R.flat && Math.abs(o.yf - R.lo) < 0.02 ? -0.004 : 0.02;
            /* a lip is for floors that do not meet */ ms.quad(
              v(Xa, HA + up, Za),
              v(Xb, HB + up, Zb),
              v(Xb, HB - 0.4, Zb),
              v(Xa, HA - 0.4, Za),
            );
          }
        } else
          q(
            [
              [x0, y0, z0],
              [x1, y0, z1],
              [X1, y0, Z1],
              [X0, y0, Z0],
            ],
            [0, 1, 0],
            M.paint,
            c,
          );
        if (o.kind === 'normal') {
          const fy = o.yf,
            col = [0.7, 0.7, 0.67];
          for (const [sx, w] of [
            [s0 - 0.035, 0.07],
            [s1 + 0.035, 0.07],
          ])
            bx(
              e.ax + e.ux * sx + e.nx * 0.012,
              fy - 0.2,
              e.az + e.uz * sx + e.nz * 0.012,
              w,
              o.h + 0.2,
              0.024,
              Math.atan2(e.nx, e.nz),
              M.metal,
              col,
            );
          bx(
            (x0 + x1) / 2 + e.nx * 0.012,
            o.y1,
            (z0 + z1) / 2 + e.nz * 0.012,
            o.hw * 2 + 0.14,
            0.07,
            0.024,
            Math.atan2(e.nx, e.nz),
            M.metal,
            col,
          );
        }
        if (o.glass && o.a === R.id) {
          const n = Math.max(1, Math.round((o.hw * 2) / 1.15)),
            yaw = Math.atan2(e.nx, e.nz),
            col = [0.09, 0.09, 0.095];
          for (let i = 0; i <= n; i++) {
            const s = -o.hw + (o.hw * 2 * i) / n;
            bx(o.x + o.ux * s, o.y0, o.z + o.uz * s, 0.04, o.y1 - o.y0, 0.06, yaw, M.metal, col);
          }
          bx(o.x, o.y0, o.z, o.hw * 2, 0.05, 0.06, yaw, M.metal, col);
          bx(o.x, o.y1 - 0.05, o.z, o.hw * 2, 0.05, 0.06, yaw, M.metal, col);
          const g = (sx, y) =>
            gl.vert(
              o.x + o.ux * sx * o.hw,
              y,
              o.z + o.uz * sx * o.hw,
              e.nx,
              0,
              e.nz,
              [0, 0, 0, 0],
              0,
              [0, 0, 0],
              sx * o.hw,
              y - o.yf + (o.win ? 50 : 0),
            );
          gl.quad(g(-1, o.y0), g(1, o.y0), g(1, o.y1), g(-1, o.y1));
        }
      }
  });
  function bx(x, y, z, w, h, d, yaw, m, c) {
    part({ x: 0, y: 0, z: 0, w, h, d, m, c }, { x, y, z, yaw, s: 1 });
  }
  // two different floors meet: a strip of metal over the join, the way anybody would finish it
  if (W && !R.bare)
    for (const o of R.opens)
      if (o.full && o.pass && !o.stair && !o.seam && o.a === R.id && o.hw > 0.3) {
        const N = W.other(R, o);
        if (
          N &&
          !N.air &&
          !N.pit &&
          Math.abs(N.lo - R.lo) < 0.01 &&
          (N.fm !== R.fm || N.fc.some((c, i) => Math.abs(c - R.fc[i]) > 0.03))
        )
          bx(o.x, R.lo, o.z, o.hw * 2, 0.009, 0.08, Math.atan2(-o.uz, o.ux), M.metal, [0.34, 0.335, 0.32]);
      }
  // props
  // Curved parts are lit from six directions at once and shaded by which way they face, so they cost less than boxes and look round
  let cubeP = null,
    cubes = null;
  function curved(q, p, pc, ps, k, col, id, up) {
    const w = (x, y, z) => [p.x + (x * pc + z * ps) * k, p.y + y * k * up, p.z + (-x * ps + z * pc) * k],
      nw = n => [n[0] * pc + n[2] * ps, n[1] * up, -n[0] * ps + n[2] * pc];
    if (cubeP !== p) {
      cubeP = p;
      cubes = {};
    }
    const cy = q.y + q.h / 2,
      zone = cy < 0.3 ? 0 : cy < 0.56 ? 1 : 2,
      Lc = (cubes[zone] ||= [
        [0.3, 0, 0],
        [-0.3, 0, 0],
        [0, 0.13, 0],
        [0, -0.09, 0],
        [0, 0, 0.3],
        [0, 0, -0.33],
      ].map((o, i) => {
        const c = [
            [0, 0.2, 0],
            [0, 0.45, 0],
            [0, 0.8, -0.2],
          ][zone],
          n = [
            [1, 0, 0],
            [-1, 0, 0],
            [0, 1, 0],
            [0, -1, 0],
            [0, 0, 1],
            [0, 0, -1],
          ][i],
          a =
            zone === 0 && i === 3
              ? [0, 0.03, 0.24]
              : zone === 0 && i === 2
                ? [0, 0.15, 0.24]
                : zone === 2 && i === 2
                  ? [0, 1.14, -0.24]
                  : zone === 2 && i === 4
                    ? [0, 0.82, -0.1]
                    : zone === 2 && i === 3
                      ? [0, 0.7, -0.4]
                      : zone === 1 && i === 5
                        ? [0, 0.45, -0.33]
                        : [c[0] + o[0], c[1] + o[1], c[2] + o[2]],
          g = w(...a);
        return vl(g[0], g[1], g[2], ...nw(n));
      }));
    const V = (P, n, u, v) => {
      const l = Math.hypot(...n) || 1;
      n = n.map(x => x / l);
      const g = w(...P),
        m = nw(n),
        L = [0, 0, 0, 0];
      for (let a = 0; a < 3; a++) {
        const c = Lc[a * 2 + (n[a] > 0 ? 0 : 1)],
          t = n[a] * n[a];
        for (let b = 0; b < 4; b++) L[b] += (c[b] || 0) * t;
      }
      return ms.vert(g[0], g[1], g[2], ...m, L, id, col, u, v);
    };
    if (q.pad) {
      const n = q.n,
        f = q.pad,
        e = 1e-3,
        G = [];
      for (const sd of q.half ? [q.half] : [1, -1]) {
        const g = [];
        for (let j = 0; j <= n; j++)
          for (let i = 0; i <= n; i++) {
            const sq = x => Math.sin((x * Math.PI) / 2),
              a = sq((i / n) * 2 - 1),
              b = sq((j / n) * 2 - 1),
              u = a * Math.sqrt(1 - 0.16 * b * b * b * b),
              v = b * Math.sqrt(1 - 0.16 * a * a * a * a),
              P = f(u, v),
              Pu = f(u + e, v),
              Pv = f(u, v + e),
              A = Pu.map((x, h) => (x - P[h]) / e),
              B = Pv.map((x, h) => (x - P[h]) / e);
            let N = [A[1] * B[2] - A[2] * B[1], A[2] * B[0] - A[0] * B[2], A[0] * B[1] - A[1] * B[0]];
            const l = Math.hypot(...N),
              la = Math.hypot(...A),
              lb = Math.hypot(...B);
            N = N.map(x => (x / l) * sd * ((q.d < q.h && N[2] < 0) || (q.d >= q.h && N[1] < 0) ? -1 : 1));
            const pr = Math.sqrt(Math.max(0, (1 - a ** 8) * (1 - b ** 8))),
              eu = Math.abs(a) ** 7 * Math.sign(a) * 1.6,
              ev = Math.abs(b) ** 7 * Math.sign(b) * 1.6;
            g.push(
              V(
                P.map((x, h) => x + N[h] * q.t * pr),
                N.map((x, h) => x + (A[h] / la) * eu + (B[h] / lb) * ev),
                u * la,
                v * lb,
              ),
            );
          }
        for (let j = 0; j < n; j++)
          for (let i = 0; i < n; i++) {
            const a = j * (n + 1) + i;
            // cut from the corner inwards: cut across, the corner of both skins is one and the same triangle
            if (i < n / 2 === j < n / 2) ms.quad(g[a], g[a + 1], g[a + n + 2], g[a + n + 1]);
            else ms.quad(g[a + 1], g[a + n + 2], g[a + n + 1], g[a]);
          }
      }
      return;
    }
    const T = q.tube,
      n = q.n,
      rs = i => (Array.isArray(q.r) ? q.r[i] : q.r);
    let prev = null,
      len = 0;
    const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
      un = a => {
        const l = Math.hypot(...a) || 1;
        return a.map(x => x / l);
      };
    let sx = null;
    T.forEach((c, i) => {
      const a = T[Math.max(0, i - 1)],
        b = T[Math.min(T.length - 1, i + 1)],
        d = un(b.map((x, h) => x - a[h]));
      if (!sx) sx = un(cross(d, Math.abs(d[1]) > 0.8 ? [1, 0, 0] : [0, 1, 0]));
      const dt = sx[0] * d[0] + sx[1] * d[1] + sx[2] * d[2];
      sx = un(sx.map((x, h) => x - d[h] * dt));
      const sy = cross(d, sx);
      if (i) len += Math.hypot(...c.map((x, h) => x - T[i - 1][h]));
      const ring = [];
      for (let j = 0; j <= n; j++) {
        const t = (j / n) * 6.28319,
          N = sx.map((x, h) => x * Math.cos(t) + sy[h] * Math.sin(t));
        ring.push(
          V(
            c.map((x, h) => x + N[h] * rs(i)),
            N,
            t * rs(i),
            len,
          ),
        );
      }
      if (prev) for (let j = 0; j < n; j++) ms.quad(prev[j], ring[j], ring[j + 1], prev[j + 1]);
      if (!q.nc && (!i || i === T.length - 1)) {
        const s = i ? 1 : -1,
          N = d.map(x => x * s),
          m = V(
            c.map((x, h) => x + N[h] * rs(i) * 0.25),
            N,
            0,
            0,
          ),
          e = [];
        for (let j = 0; j <= n; j++) {
          const t = (j / n) * 6.28319;
          e.push(
            V(
              c.map((x, h) => x + (sx[h] * Math.cos(t) + sy[h] * Math.sin(t)) * rs(i)),
              N,
              0,
              0,
            ),
          );
        }
        for (let j = 0; j < n; j++) ms.i.push(m, e[j], e[j + 1]);
      }
      prev = ring;
    });
  }
  // a box with its upper edges rounded off: cushions, mattresses, the arms of things
  function rounded(q, { a, b, hh, y0, w, c, s, id, col, k }) {
    const e = Math.min(q.bev * k, a * 0.9, b * 0.9, hh * 0.9),
      nw = (x, y, z) => [x * c + z * s, y, -x * s + z * c],
      top = [
        [-1, 1],
        [1, 1],
        [1, -1],
        [-1, -1],
      ].map(([i, j]) => [i * (a - e), j * (b - e), vl(...w(i * (a - e) * 0.84, y0 + hh, j * (b - e) * 0.84), 0, 1, 0)]),
      up = (x, z, l, n) => ms.vert(...w(x, y0 + hh, z), ...n, l, id, col, x, z);
    ms.quad(...top.map(([x, z, l]) => up(x, z, l, [0, 1, 0])));
    [
      [0, 1, 0, 1],
      [1, 0, 1, 2],
      [0, -1, 2, 3],
      [-1, 0, 3, 0],
    ].forEach(([nx, nz, i, j]) => {
      const n = nw(nx, 0, nz),
        m = nw(nx * 0.5, 0.866, nz * 0.5),
        W2 = nx ? b : a,
        at = [-1, 1].map(g => (nx ? [nx * a, -nx * g * b] : [nz * g * a, nz * b])),
        L = [0.08, 0.92].map(f =>
          at.map(([x, z]) => vl(...w(nx ? x : x * 0.84, y0 + (hh - e) * f, nx ? z * 0.84 : z), ...n)),
        ),
        V = (g, y, l) => ms.vert(...w(at[g][0], y, at[g][1]), ...n, l, id, col, g * 2 * W2, y - y0),
        lo = [V(0, y0, L[0][0]), V(1, y0, L[0][1])],
        hi = [V(0, y0 + hh - e, L[1][0]), V(1, y0 + hh - e, L[1][1])];
      ms.quad(lo[0], lo[1], hi[1], hi[0]);
      ms.quad(hi[0], hi[1], up(top[j][0], top[j][1], top[j][2], m), up(top[i][0], top[i][1], top[i][2], m));
    });
  }
  function part(q, p, nth = 0) {
    // nth: two pieces of one thing often end at the very same place, and then they fight over who is seen. Each is a hair bigger than the one before
    const sh = q.sh || 0,
      gr = p.k === 'struct' ? Math.min(nth, 8) * 0.0012 + (R.props.indexOf(p) & 3) * 0.0005 : Math.min(nth, 8) * 0.0007;
    const pc = Math.cos(p.yaw),
      ps = Math.sin(p.yaw),
      yw = p.yaw + (q.yaw || 0),
      c = Math.cos(yw),
      s = Math.sin(yw),
      k = p.s,
      col = q.c || (q.m === 2 ? [0.55, 0.55, 0.53] : R.wall),
      up = p.up ? -1 : 1;
    const bxx = p.x + (q.x * pc + q.z * ps) * k,
      bz = p.z + (-q.x * ps + q.z * pc) * k,
      y0 = up > 0 ? p.y + q.y * k : p.y - (q.y + q.h) * k,
      hh = q.h * k + gr,
      a = (q.w * k) / 2 + gr,
      b = (q.d * k) / 2 + gr,
      tall = Math.max(1, Math.min(8, Math.round(hh / 1.1)));
    const id = q.sign !== undefined ? 100 + q.sign : q.own ? R.wm : q.m;
    if (q.ghost) return;
    if (q.pad || q.tube) return curved(q, p, pc, ps, k, col, id, up);
    if (q.cyl) {
      const n = a > 0.25 ? 18 : a > 0.1 ? 12 : a > 0.03 ? 8 : 6;
      for (let j = 0; j < tall; j++) {
        const ring = [];
        for (let i = 0; i <= n; i++) {
          const t = (i / n) * 6.28319,
            nx = Math.cos(t),
            nz = Math.sin(t),
            r = [];
          for (const f of [j / tall, (j + 1) / tall]) {
            const y = y0 + hh * f;
            r.push(
              ms.vert(
                bxx + nx * a,
                y,
                bz + nz * a,
                nx,
                0,
                nz,
                i === n
                  ? ring[0].l[r.length]
                  : null ||
                      (r.l || (r.l = []),
                      (r.l[r.length] = vl(
                        bxx + nx * a,
                        Math.min(y0 + hh - 0.03, Math.max(y0 + 0.05, y)),
                        bz + nz * a,
                        nx,
                        0,
                        nz,
                      ))),
                id,
                col,
                t * a,
                y - y0,
              ),
            );
          }
          if (i === n) r.l = ring[0].l;
          ring.push(r);
        }
        for (let i = 0; i < n; i++) ms.quad(ring[i][0], ring[i][1], ring[i + 1][1], ring[i + 1][0]);
      }
      if (p.k !== 'column')
        for (const f of [0, 1]) {
          const l = vl(bxx, y0 + hh * f, bz, 0, f ? 1 : -1, 0),
            b0 = [];
          for (let i = 0; i < n; i++) {
            const t = (i / n) * 6.28319;
            b0.push(
              ms.vert(
                bxx + Math.cos(t) * a,
                y0 + hh * f,
                bz + Math.sin(t) * a,
                0,
                f ? 1 : -1,
                0,
                l,
                id,
                col,
                Math.cos(t) * a,
                Math.sin(t) * a,
              ),
            );
          }
          for (let i = 1; i < n - 1; i++) f ? ms.i.push(b0[0], b0[i + 1], b0[i]) : ms.i.push(b0[0], b0[i], b0[i + 1]);
        }
      return;
    }
    const w = (lx, y, lz) => [bxx + lx * c + lz * s, y + lx * sh, bz - lx * s + lz * c],
      thin = Math.max(q.w, q.d, q.h) * k < 0.12 || q.n;
    const face = (nx, ny, nz, f, W2, H2) => {
      // f(u,v) -> local point
      // a wall at the edge of a drop has one side hanging out over it, which is not in this room. What light there is on it is what there is just over the top
      const lit = q.ly !== undefined && nz < 0 ? (x, y, z, ...n) => vl(x, p.y + q.ly, z, ...n) : vl;
      if (id === M.scope) {
        const Nw = [nx * c + nz * s, ny, -nx * s + nz * c],
          L = [nz > 0 ? W2 : 0, H2, Math.abs(Math.sin(bxx * 12.9 + y0 * 78.2 + bz * 37.7) * 43758.5) % 1, 1];
        return ms.quad(
          ...[
            [0, 0],
            [1, 0],
            [1, 1],
            [0, 1],
          ].map(([u, v]) => ms.vert(...w(...f(u, v)), ...Nw, L, id, col, u * W2, v * H2)),
        );
      }
      const Nw = [nx * c + nz * s, ny, -nx * s + nz * c],
        cs = [
          [0, 0],
          [1, 0],
          [1, 1],
          [0, 1],
        ].map(([u, v]) => f(u, v));
      let L;
      if (q.own)
        L = [
          [0.04, 0.06],
          [0.96, 0.06],
          [0.96, 0.94],
          [0.04, 0.94],
        ].map(([u, v]) => {
          const g = w(...f(u, v));
          let m = null;
          for (const d of [0.02, 0.16, 0.36]) {
            const l = vl(g[0] + Nw[0] * d, g[1], g[2] + Nw[2] * d, ...Nw);
            if (!m || l[1] > m[1]) m = l;
          }
          return m;
        }); /* part of it may be sunk in the wall next door */
      else if (thin || Math.min(W2, H2) < 0.03) {
        const m = f(0.5, 0.5),
          l = lit(...w(...m), ...Nw);
        L = [l, l, l, l];
      } else
        L = [
          [0.08, 0.08],
          [0.92, 0.08],
          [0.92, 0.92],
          [0.08, 0.92],
        ].map(([u, v]) => lit(...w(...f(u, v)), ...Nw));
      const nu = q.big ? Math.ceil(W2 / 0.7) : 1,
        nv = q.big ? Math.ceil(H2 / 0.7) : 1;
      if (nu * nv > 1) {
        const g = [];
        for (let j = 0; j <= nv; j++)
          for (let i = 0; i <= nu; i++) {
            const u = i / nu,
              v = j / nv,
              k = [0.02 + 0.96 * u, 0.02 + 0.96 * v],
              a = w(...f(u, v));
            g.push(ms.vert(...a, ...Nw, lit(...w(...f(...k)), ...Nw), id, col, u * W2, v * H2));
          }
        for (let j = 0; j < nv; j++)
          for (let i = 0; i < nu; i++) {
            const a = j * (nu + 1) + i;
            ms.quad(g[a], g[a + 1], g[a + nu + 2], g[a + nu + 1]);
          }
        return;
      }
      const st = [
        [0, 0],
        [W2, 0],
        [W2, H2],
        [0, H2],
      ];
      ms.quad(
        ...cs.map((q1, i) => {
          const g = w(...q1);
          return ms.vert(
            g[0],
            g[1],
            g[2],
            ...Nw,
            L[i],
            id,
            col,
            q.sign !== undefined ? st[i][0] / W2 : st[i][0],
            q.sign !== undefined ? st[i][1] / H2 : st[i][1],
          );
        }),
      );
    };
    const Y = v => y0 + hh * v,
      // an end cut on the slant, to meet the next piece at a corner: m0 and m1, how far it moves for every metre across
      m0 = q.m0 || 0,
      m1 = q.m1 || 0,
      X = (u, z) => -a + 2 * a * u + z * (m0 * (1 - u) + m1 * u),
      Z = u => -b + 2 * b * u;
    if (q.own || q.flat) return face(0, 0, 1, (u, v) => [X(u, b), Y(v), b], 2 * a, hh);
    if (q.bev) return rounded(q, { a, b, hh, y0, w, c, s, id, col, k });
    if (a * hh > 0.0004) {
      face(0, 0, 1, (u, v) => [X(u, b), Y(v), b], 2 * a, hh);
      // what hangs on a wall has a back nobody sees. What hangs in the open (air, both) has one that shows
      if (!p.hang || p.both || p.air) face(0, 0, -1, (u, v) => [X(1 - u, -b), Y(v), -b], 2 * a, hh);
    }
    if (b * hh > 0.0004) {
      if (q.fan) {
        // the two long sides of a wedge
        const l = Math.hypot(1, m1);
        face(1 / l, 0, -m1 / l, (u, v) => [X(1, Z(1 - u)), Y(v), Z(1 - u)], 2 * b, hh);
        face(-1 / l, 0, -m1 / l, (u, v) => [X(0, Z(u)), Y(v), Z(u)], 2 * b, hh);
      } else {
        if (!m1) face(1, 0, 0, (u, v) => [a, Y(v), Z(1 - u)], 2 * b, hh);
        if (!m0) face(-1, 0, 0, (u, v) => [-a, Y(v), Z(u)], 2 * b, hh);
      }
    }
    if (a * b > 0.0002) {
      face(0, 1, 0, (u, v) => [X(u, Z(1 - v)), y0 + hh, Z(1 - v)], 2 * a, 2 * b);
      if (y0 > R.lo + 0.1) face(0, -1, 0, (u, v) => [X(u, Z(v)), y0, Z(v)], 2 * a, 2 * b);
    }
  }
  const pr = [];
  R.props.forEach((p, pi) => {
    if (p.gone) return;
    const from = ms.i.length;
    let nth = 0;
    for (const q of partsOf(p)) {
      if (p.k === 'column' && !q.cyl) {
        const n = Math.max(1, Math.round(q.h / 1.5));
        for (let i = 0; i < n; i++) part({ ...q, y: (q.h / n) * i, h: q.h / n }, p);
      } else part(q, p, nth);
      nth++;
    }
    if (CARRY[p.k] && !p.up) pr.push(pi, from, ms.i.length - from);
  });
  for (const l of R.lights)
    if (!l.pt) {
      // fittings: a thin dark frame and the diffuser
      const S = l.fl ? -1 : 1,
        y = (a, b) => (l.fl ? floorY(R, a, b) : ceilY(R, a, b)),
        on = l.L[1] > 0,
        f = (hl, hw, dy, m, c) => {
          const v = [
            [-1, -1],
            [1, -1],
            [1, 1],
            [-1, 1],
          ].map(([a, b]) => {
            const x = l.x + l.ux * a * hl - l.uz * b * hw,
              z = l.z + l.uz * a * hl + l.ux * b * hw;
            return ms.vert(
              x,
              y(x, z) - dy * S,
              z,
              0,
              -S,
              0,
              [...c, 1],
              m,
              m === M.light ? c : [0.5, 0.5, 0.5],
              a * hl,
              b * hw,
            );
          });
          ms.quad(...(l.fl ? v.reverse() : v));
        };
      f(l.hl + 0.025, l.hw + 0.025, 0.006, M.metal, [0.1, 0.1, 0.1]);
      f(l.hl, l.hw, 0.014, M.light, on ? glow(l.L) : [0.0, 0.0, 0.0]);
    }
  if (R.panes)
    for (const p of R.panes) {
      const v = [
        [-1, 0],
        [1, 0],
        [1, 1],
        [-1, 1],
      ].map(([a, b]) => {
        const x = p.x + (p.ux * a * p.w) / 2 + p.nx * 0.012,
          z = p.z + (p.uz * a * p.w) / 2 + p.nz * 0.012;
        return ms.vert(
          x,
          p.y + b * p.h,
          z,
          p.nx,
          0,
          p.nz,
          vl(p.x + p.nx * 0.05, p.y + p.h / 2, p.z + p.nz * 0.05, p.nx, 0, p.nz),
          24,
          [p.on / 4, p.v, Math.round(p.w * 20) + p.h / 4],
          (a + 1) / 2,
          b,
        );
      });
      ms.quad(...v);
    }
  const pack = m => ({ v: new Float32Array(m.v), i: new Uint32Array(m.i) });
  return { mesh: pack(ms), pr, glass: gl.n ? pack(gl) : null };
}
export function bakeRoom(W, id) {
  const R = W.room(id);
  if (!R.dir) bakeDirect(W, R);
  for (const o of R.opens)
    if (o.one && o.hw > 0.7) {
      const N = W.other(R, o);
      if (N && !N.dir && N.area < 120) bakeDirect(W, N);
    } /* what the light does next door has to be known as exactly as what it does here, or the floor changes colour at the join */
  const lm = bakeIndirect(W, R),
    n = R.aw * R.ah,
    h = new Uint16Array(n * 4);
  let av = 0,
    m = 0;
  for (let i = 0; i < n * 4; i++) h[i] = half(lm[i]);
  const r = R.surf[0];
  for (let j = 0; j < r.h; j += 2)
    for (let i = 0; i < r.w; i += 2) {
      av += lm[((r.y + j) * R.aw + r.x + i) * 4 + 1];
      m++;
    }
  const g = buildRoom(W, R);
  return { id, aw: R.aw, ah: R.ah, surf: R.surf, yt: R.yt, lm: h, avg: av / m, ...g };
}

// One thing on its own, for when somebody picks it up
export function thing(k, v) {
  const R = {
    bare: 1,
    base: 0,
    inner: [],
    edges: [],
    props: [{ k, x: 0, y: 0, z: 0, yaw: 0, s: 1, v }],
    lights: [],
    flat: true,
    lo: -9,
    aw: 1,
    ah: 1,
    surf: [
      { x: 0, y: 0, w: 1, h: 1 },
      { x: 0, y: 0, w: 1, h: 1 },
    ],
    x0: 0,
    x1: 1,
    z0: 0,
    z1: 1,
    wall: [0.6, 0.6, 0.6],
    c0: 9,
    cx: 0,
    cz: 0,
  };
  return buildRoom(null, R).mesh;
}
