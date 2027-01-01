// Dividers, shelving and cubicles.
import { M } from '../props.js';
import { ceilY, inside } from './measure.js';

// Walls that stop short. Half walls, stubs, openings you look through but cannot walk through, and floors that climb for no reason.
// The yellow rooms are full of them; everywhere else has a few
export function partitions(R, r, keep, H) {
  const cl = R.D === 'classic',
    mat = cl ? M.paper : M.paint,
    col = R.wall,
    solid = [],
    before = keep.length;
  let made = 0;
  const rect = (x, z, yaw, hx, hz) => ({ x, z, c: Math.cos(yaw), s: Math.sin(yaw), hx, hz, yaw }),
    pts = k => {
      const o = [],
        n = Math.ceil(k.hx / 0.3),
        m = Math.max(1, Math.ceil(k.hz / 0.3));
      for (let i = -n; i <= n; i++)
        for (let j = -m; j <= m; j++) {
          const u = (k.hx * i) / n,
            v = (k.hz * j) / m;
          o.push([k.x + u * k.c + v * k.s, k.z - u * k.s + v * k.c]);
        }
      return o;
    };
  const near = (k, x, z) => {
    const px = x - k.x,
      pz = z - k.z;
    return Math.hypot(
      Math.max(0, Math.abs(px * k.c - pz * k.s) - k.hx),
      Math.max(0, Math.abs(px * k.s + pz * k.c) - k.hz),
    );
  };
  const fits = (k, high, tight, room = 1.15) => {
    const Q = pts(k);
    if (Q.some(q => !inside(R, q[0], q[1], -0.02))) return false;
    for (const o of R.opens)
      for (const a of [-1, 0, 1])
        if (near(k, o.x + o.ux * o.hw * a, o.z + o.uz * o.hw * a) < (o.pass ? room : 0.3)) return false;
    if (
      Q.some(q =>
        R.foot.some(
          f =>
            Math.abs((q[0] - f.x) * f.ux + (q[1] - f.z) * f.uz) < f.hx + 0.8 &&
            Math.abs(-(q[0] - f.x) * f.uz + (q[1] - f.z) * f.ux) < f.hz + 0.8,
        ),
      )
    )
      return false;
    if (!tight && Q.some(q => keep.some(j => near(j, q[0], q[1]) < 1.05))) return false;
    return !(high && R.lights.some(l => near(k, l.x, l.z) < Math.max(l.hl, l.hw) + 0.12));
  };
  const joined = extra => {
    const w = Math.ceil((R.x1 - R.x0) / 0.3) + 1,
      h = Math.ceil((R.z1 - R.z0) / 0.3) + 1,
      id = new Int16Array(w * h),
      A = [...solid, ...extra];
    for (let j = 0; j < h; j++)
      for (let i = 0; i < w; i++) {
        const x = R.x0 + i * 0.3,
          z = R.z0 + j * 0.3;
        if (!inside(R, x, z, 0.25) || A.some(k => near(k, x, z) < 0.36)) id[j * w + i] = -1;
      }
    let n = 0,
      big = 0;
    for (let s = 0; s < id.length; s++) {
      if (id[s]) continue;
      n++;
      let c = 0;
      const q = [s];
      id[s] = n;
      while (q.length) {
        const k = q.pop(),
          i = k % w,
          j = (k / w) | 0;
        c++;
        for (const [a, b] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ]) {
          const x = i + a,
            y = j + b,
            m = y * w + x;
          if (x >= 0 && y >= 0 && x < w && y < h && !id[m]) {
            id[m] = n;
            q.push(m);
          }
        }
      }
      if (c > 6) big++;
    }
    return big <= 1;
  }; // never cut a room in two
  const span = k => {
    const Q = pts(k),
      y = Q.map(q => H(q[0], q[1])),
      t = Q.map(q => ceilY(R, q[0], q[1]));
    return [Math.min(...y), Math.max(...y), Math.max(...t), Math.min(...t)];
  };
  const put = (k, parts) =>
    R.props.push({ k: 'struct', x: k.x, z: k.z, y: 0, yaw: k.yaw, s: 1, parts, rad: 0.01, hang: 1, both: 1 });
  const slab = (k, y0, y1, u = 0, w = k.hx * 2, o = {}) => ({
      x: u,
      y: y0,
      z: 0,
      w,
      h: y1 - y0,
      d: k.hz * 2,
      m: mat,
      c: col,
      big: 1,
      ...o,
    }),
    cap = (k, y, u = 0, w = k.hx * 2) => ({
      x: u,
      y,
      z: 0,
      w: w + 0.03,
      h: 0.03,
      d: k.hz * 2 + 0.03,
      m: M.paint,
      c: cl ? [0.7, 0.65, 0.46] : [0.66, 0.66, 0.62],
    });
  function strip() {
    // a stretch of floor along one wall that goes up, and sometimes comes down again
    for (let t = 0; t < 70; t++) {
      const isle = t > 9 || t % 3 === 2,
        e0 = r.pick(R.edges),
        h = r.r(0.36, 0.92),
        D = r.r(1.3, 1.9),
        run = h / r.r(0.18, 0.28),
        W = r.r(1, 3.4),
        two = r.p(0.4),
        tot = W + run * (two ? 2 : 1),
        fl0 = r.r(-0.5, 0.5),
        e = isle
          ? {
              ax: R.x - e0.ux * (tot / 2 + 0.3) + e0.nx * (fl0 * R.wid * 0.4 - D / 2),
              az: R.z - e0.uz * (tot / 2 + 0.3) + e0.nz * (fl0 * R.wid * 0.4 - D / 2),
              ux: e0.ux,
              uz: e0.uz,
              nx: e0.nx,
              nz: e0.nz,
              len: tot + 0.6,
            }
          : e0;
      if (e.len < tot + 0.5 || ceilY(R, R.x, R.z) - R.hi < h + 1.95) continue;
      const s = r.r(0.2, e.len - tot - 0.2),
        dir = r.p(0.5) ? 1 : -1,
        yaw = Math.atan2(e.nx, e.nz),
        at = (u, v) => [e.ax + e.ux * u + e.nx * v, e.az + e.uz * u + e.nz * v],
        mid = at(s + tot / 2, D / 2 + 0.08),
        K = rect(mid[0], mid[1], yaw, tot / 2, D / 2 + 0.07);
      if (!fits(K, 0, 0, 0.85) || (isle && pts(K).some(q => !inside(R, q[0], q[1], 0.95)))) continue;
      const [lo, hi] = span(K);
      if (hi - lo > 0.34) continue;
      const fy = lo,
        ends = two ? [-1, 1] : [dir],
        ent = ends.map(q => {
          const p = at(s + tot / 2 + q * (tot / 2 + 0.6), D / 2);
          return rect(p[0], p[1], yaw, 0.6, D / 2);
        });
      if (
        ent.some(k =>
          pts(k).some(
            q =>
              !inside(R, q[0], q[1], 0.05) ||
              keep.some(j => near(j, q[0], q[1]) < 0.1) ||
              R.foot.some(f => Math.hypot(q[0] - f.x, q[1] - f.z) < Math.hypot(f.hx, f.hz) + 0.5),
          ),
        ) ||
        !joined([K])
      )
        continue;
      const ax = [e.ax, e.az],
        P = { k: 'struct', x: ax[0], z: ax[1], y: 0, yaw, s: 1, parts: [], rad: 0.01, hang: 1, both: 1 },
        l0 = two || dir < 0 ? s + run : s,
        l1 = l0 + W,
        top = hi + h,
        fl = [R.fm, R.fc],
        th = 0.14,
        foot = ends.map(q => {
          const p = at((q > 0 ? l1 : l0) + q * run, D / 2);
          return Math.min(H(p[0], p[1]), top - 0.25);
        });
      P.parts.push({
        x: (l0 + l1) / 2,
        y: fy - 0.1,
        z: D / 2,
        w: W,
        h: top - fy + 0.1,
        d: D,
        m: fl[0],
        c: fl[1],
        big: 1,
        deck: 1,
      });
      for (const [i, q] of ends.entries()) {
        const u0 = q > 0 ? l1 : l0,
          u1 = u0 + q * run,
          y1 = foot[i];
        R.ramps.push({
          x: ax[0],
          z: ax[1],
          c: Math.cos(yaw),
          s: Math.sin(yaw),
          x0: u0,
          x1: u1,
          y0: top,
          y1,
          z0: 0,
          z1: D,
        });
        P.parts.push({
          x: (u0 + u1) / 2,
          y: (top + y1) / 2 - 0.12,
          z: D / 2,
          w: run + 0.01,
          h: 0.12,
          d: D,
          m: fl[0],
          c: fl[1],
          sh: (-q * (top - y1)) / run,
          big: 1,
        });
      }
      const wy = top + r.pick([0.62, 0.78, 0.95]);
      P.parts.push(
        { x: s + tot / 2, y: fy - 0.1, z: D + th / 2, w: tot, h: wy - fy + 0.1, d: th, m: mat, c: col, big: 1 },
        {
          x: s + tot / 2,
          y: wy,
          z: D + th / 2,
          w: tot + 0.03,
          h: 0.03,
          d: th + 0.03,
          m: M.paint,
          c: cl ? [0.7, 0.65, 0.46] : [0.66, 0.66, 0.62],
        },
      );
      if (isle)
        P.parts.push(
          { x: s + tot / 2, y: fy - 0.1, z: -th / 2, w: tot, h: wy - fy + 0.1, d: th, m: mat, c: col, big: 1 },
          {
            x: s + tot / 2,
            y: wy,
            z: -th / 2,
            w: tot + 0.03,
            h: 0.03,
            d: th + 0.03,
            m: M.paint,
            c: cl ? [0.7, 0.65, 0.46] : [0.66, 0.66, 0.62],
          },
        );
      if (!two) {
        const u = dir > 0 ? s : s + tot;
        P.parts.push({
          x: u + (dir * th) / 2,
          y: fy - 0.1,
          z: D / 2,
          w: th,
          h: wy - fy + 0.1,
          d: D,
          m: mat,
          c: col,
          big: 1,
        });
      }
      R.props.push(P);
      solid.push(K);
      keep.push(K, ...ent);
      R.slope = 1;
      made++;
      return;
    }
  }
  if (R.wid > 3.2 && R.area > 16 && r.p(cl ? 0.7 : 0.06)) strip();
  const want = cl ? Math.min(6, Math.round((R.area / 15) * r.r(0.6, 1.25))) : R.area > 24 && r.p(0.24) ? r.i(1, 2) : 0;
  for (let i = 0, t = 0; i < want && t < want * 14; t++) {
    const kind = r.w(cl ? { half: 5, full: 3.4, window: 2, beam: 1.1, el: 2 } : { half: 2, full: 2, beam: 0.5 }),
      e = r.pick(R.edges),
      att = r.p(kind === 'full' ? 0.8 : 0.62) || kind === 'beam',
      th = r.pick([0.14, 0.2, 0.2, 0.3]),
      mx = R.wid * 0.62;
    const L = r.r(1.1, Math.max(1.3, Math.min(kind === 'beam' ? 7 : 5.2, mx))),
      a = Math.atan2(e.nx, e.nz) - Math.PI / 2,
      s = r.r(0.9, Math.max(0.91, e.len - 0.9)),
      sk = r.p(0.12) ? r.r(-0.4, 0.4) : 0;
    let k;
    if (att)
      k = rect(e.ax + e.ux * s + e.nx * (L / 2 - 0.01), e.az + e.uz * s + e.nz * (L / 2 - 0.01), a, L / 2, th / 2);
    else k = rect(r.r(R.x0, R.x1), r.r(R.z0, R.z1), a + (r.p(0.5) ? Math.PI / 2 : 0) + sk, L / 2, th / 2);
    if (kind === 'beam') {
      if (R.h < 2.6 || !fits(k, 1, 1)) continue;
      const [, hi, ct, cb] = span(k);
      if (cb - 0.38 < hi + 2.1) continue;
      put(k, [slab(k, cb - r.r(0.22, 0.42), ct + 0.01)]);
      i++;
      continue;
    }
    if (!fits(k, kind === 'full' || kind === 'window') || (!att && pts(k).some(q => !inside(R, q[0], q[1], 0.75))))
      continue;
    const [lo, hi, ct, cb] = span(k),
      y0 = lo - 0.12,
      hh = hi + r.pick([0.92, 1.05, 1.05, 1.3]),
      ex = [];
    if (kind === 'el') {
      const q = r.p(0.5) ? 1 : -1,
        l2 = r.r(0.8, 2.4),
        ux = k.c,
        uz = -k.s,
        vx = k.s,
        vz = k.c,
        j = rect(
          k.x + ux * (L / 2 - th / 2) + vx * q * (l2 / 2 + th / 2),
          k.z + uz * (L / 2 - th / 2) + vz * q * (l2 / 2 + th / 2),
          k.yaw + Math.PI / 2,
          l2 / 2,
          th / 2,
        );
      if (!fits(j, 0)) continue;
      ex.push(j);
    }
    if (!joined([k, ...ex])) continue;
    if (kind === 'full') put(k, [slab(k, y0, ct + 0.01)]);
    else if (kind === 'window' && L > 1.7 && cb > hi + 2.2) {
      const p = r.r(0.22, 0.5);
      put(k, [
        slab(k, y0, hh),
        slab(k, cb - r.r(0.3, 0.5), ct + 0.01, 0, L - p * 2),
        slab(k, y0, ct + 0.01, L / 2 - p / 2, p),
        slab(k, y0, ct + 0.01, -L / 2 + p / 2, p),
        cap(k, hh, 0, L - p * 2 - 0.04),
      ]);
    } else {
      put(k, [slab(k, y0, hh), cap(k, hh)]);
      for (const j of ex) put(j, [slab(j, y0, hh), cap(j, hh - 0.0005)]);
    }
    solid.push(k, ...ex);
    keep.push(k, ...ex);
    made++;
    i++;
  }
  return made;
}
