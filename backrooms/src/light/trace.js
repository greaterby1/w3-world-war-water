// Ray tracing through convex rooms joined by openings. Used for baking light, line of sight, and exposure.
import { H, floorY, inHole } from '../world/gen/measure.js';
import { T } from '../core/size.js';
import { PROPS } from '../world/props.js';
import '../world/items/catalogue.js';
export function columnParts(p) {
  return [
    {
      x: 0,
      y: 0,
      z: 0,
      w: p.r * 2,
      h: p.h,
      d: p.r * 2,
      m: p.paper ? 18 : p.v ? 0 : 2,
      c: null,
      cyl: p.v ? 0 : 1,
      solid: 1,
    },
  ];
}
export function partsOf(p) {
  return p.k === 'column'
    ? columnParts(p)
    : p.k === 'struct'
      ? p.parts
      : p.bare
        ? PROPS[p.k](p.v, p.lit).map(q =>
            q.sign !== undefined || q.m === 11 || q.m === 22 || q.m === 20
              ? { ...q, sign: undefined, m: 6, c: BARE }
              : { ...q, m: 6, c: BARE },
          )
        : PROPS[p.k](p.v, p.lit);
}
const BARE = [0.56, 0.56, 0.555];
// occluder boxes: [x,z,cos,sin,hx,hz,y0,y1]
export function occluders(R) {
  if (R.occ) return R.occ;
  const out = [];
  for (const p of R.props) {
    if (p.gone) continue;
    const c = Math.cos(p.yaw),
      s = Math.sin(p.yaw);
    for (const q of partsOf(p)) {
      if (q.pad || q.tube) continue;
      if (p.k !== 'column' && !q.ghost && Math.max(q.w, q.d) * q.h < 0.035 && q.w * q.d < 0.05) continue;
      if (q.m === 13 || q.m === 19 || (q.sh !== undefined && q.sh !== 0)) continue;
      const lx = q.x * p.s,
        lz = q.z * p.s,
        x = p.x + lx * c + lz * s,
        z = p.z - lx * s + lz * c,
        y0 = p.up ? p.y - (q.y + q.h) * p.s : p.y + q.y * p.s,
        yw = p.yaw + (q.yaw || 0),
        k = q.cyl ? 0.89 : 1;
      out.push([x, z, Math.cos(yw), Math.sin(yw), ((q.w * p.s) / 2) * k, ((q.d * p.s) / 2) * k, y0, y0 + q.h * p.s]);
      if (q.deck) out[out.length - 1].push(1);
      else if (p.both) out[out.length - 1].push(2);
    }
  }
  if (R.loose) out.push(...R.loose);
  return (R.occ = out);
}
let hitBox = false;
function boxes(list, ox, oy, oz, dx, dy, dz, t0, best) {
  for (let i = 0; i < list.length; i++) {
    const b = list[i],
      px = ox - b[0],
      pz = oz - b[1];
    let n = t0,
      f = best;
    if (dy > 1e-9 || dy < -1e-9) {
      const a = (b[6] - oy) / dy,
        c = (b[7] - oy) / dy;
      if (a < c) {
        if (a > n) n = a;
        if (c < f) f = c;
      } else {
        if (c > n) n = c;
        if (a < f) f = a;
      }
      if (n > f) continue;
    } else if (oy < b[6] || oy > b[7]) continue;
    const lx = px * b[2] - pz * b[3],
      vx = dx * b[2] - dz * b[3];
    if (vx > 1e-9 || vx < -1e-9) {
      const a = (-b[4] - lx) / vx,
        c = (b[4] - lx) / vx;
      if (a < c) {
        if (a > n) n = a;
        if (c < f) f = c;
      } else {
        if (c > n) n = c;
        if (a < f) f = a;
      }
      if (n > f) continue;
    } else if (lx < -b[4] || lx > b[4]) continue;
    const lz = px * b[3] + pz * b[2],
      vz = dx * b[3] + dz * b[2];
    if (vz > 1e-9 || vz < -1e-9) {
      const a = (-b[5] - lz) / vz,
        c = (b[5] - lz) / vz;
      if (a < c) {
        if (a > n) n = a;
        if (c < f) f = c;
      } else {
        if (c > n) n = c;
        if (a < f) f = a;
      }
      if (n > f) continue;
    } else if (lz < -b[5] || lz > b[5]) continue;
    best = n;
    hitBox = true;
  }
  return best;
}
const CELL = 1.3;
function grid(R) {
  // flat bins over the floor plan, so a ray only meets furniture along its path
  const occ = R.occ || occluders(R);
  if (occ.length < 12) return (R.grid = 0);
  const w = Math.ceil((R.x1 - R.x0) / CELL) + 1,
    h = Math.ceil((R.z1 - R.z0) / CELL) + 1,
    c = Array.from({ length: w * h }, () => []);
  for (const b of occ) {
    const ex = Math.abs(b[2]) * b[4] + Math.abs(b[3]) * b[5],
      ez = Math.abs(b[3]) * b[4] + Math.abs(b[2]) * b[5],
      cl = (v, m) => Math.max(0, Math.min(m - 1, Math.floor(v / CELL)));
    for (let i = cl(b[0] - ex - R.x0, w); i <= cl(b[0] + ex - R.x0, w); i++)
      for (let j = cl(b[1] - ez - R.z0, h); j <= cl(b[1] + ez - R.z0, h); j++) c[j * w + i].push(b);
  }
  let hi = -1e9;
  for (const b of occ) hi = Math.max(hi, b[7]);
  return (R.grid = { w, h, c, hi });
}
function props(R, ox, oy, oz, dx, dy, dz, t0, best) {
  const G = R.grid === undefined ? grid(R) : R.grid;
  hitBox = false;
  if (!G) return boxes(R.occ, ox, oy, oz, dx, dy, dz, t0, best);
  if (oy + dy * t0 > G.hi && dy >= 0) return best;
  let x = (ox + dx * t0 - R.x0) / CELL,
    z = (oz + dz * t0 - R.z0) / CELL,
    i = Math.floor(x),
    j = Math.floor(z);
  const si = dx > 0 ? 1 : -1,
    sj = dz > 0 ? 1 : -1,
    ax = Math.abs(dx) < 1e-9 ? 1e9 : CELL / Math.abs(dx),
    az = Math.abs(dz) < 1e-9 ? 1e9 : CELL / Math.abs(dz);
  let tx = t0 + (si > 0 ? i + 1 - x : x - i) * ax,
    tz = t0 + (sj > 0 ? j + 1 - z : z - j) * az;
  for (let k = 0; k < 90; k++) {
    const te = Math.min(tx, tz);
    if (i >= 0 && j >= 0 && i < G.w && j < G.h) {
      const l = G.c[j * G.w + i];
      if (l.length) {
        best = boxes(l, ox, oy, oz, dx, dy, dz, t0, best);
        if (hitBox && best <= te) return best;
      }
    }
    if (te > best) return best;
    if (tx < tz) {
      i += si;
      tx += ax;
    } else {
      j += sj;
      tz += az;
    }
  }
  return best;
}
// a floor with a piece of it lower than the rest: down through the opening, and on to whatever is at the bottom or at the side
function sunk(R, ox, oy, oz, dx, dy, dz, t0, best) {
  const V = R.lv,
    px = ox - V.x,
    pz = oz - V.z,
    a = px * V.c - pz * V.s,
    b = px * V.s + pz * V.c,
    u = dx * V.c - dz * V.s,
    v = dx * V.s + dz * V.c;
  let t = t0;
  if (oy + dy * t0 >= R.lo) {
    t = Math.max(t0, (R.lo - oy) / dy);
    if (t >= best) return best;
    if (Math.abs(a + u * t) > V.hx || Math.abs(b + v * t) > V.hz) return t;
  } else if (Math.abs(a + u * t0) > V.hx + 0.06 || Math.abs(b + v * t0) > V.hz + 0.06) return dy < 0 ? t0 : best;
  const side = Math.min(
      u > 1e-9 ? (V.hx - a) / u : u < -1e-9 ? (-V.hx - a) / u : 1e9,
      v > 1e-9 ? (V.hz - b) / v : v < -1e-9 ? (-V.hz - b) / v : 1e9,
    ),
    out = dy > 1e-9 ? (R.lo - oy) / dy : 1e9,
    end = Math.min(best, side, out);
  const fl = t => floorY(R, ox + dx * t, oz + dz * t);
  if (dy < 0 || oy + dy * t < V.y + 2) {
    const m = Math.min(end, dy < -1e-7 ? (V.y - oy) / dy : end),
      n = Math.max(1, Math.min(24, Math.ceil(((m - t) * Math.hypot(dx, dz)) / 0.28)));
    let p = t;
    for (let i = 1; i <= n; i++) {
      const q = t + ((m - t) * i) / n - 1e-4;
      if (oy + dy * q < fl(q) - 0.004 && q > p) {
        let lo = p,
          hi = q;
        for (let k = 0; k < 5; k++) {
          const c = (lo + hi) / 2;
          if (oy + dy * c < fl(c) - 0.004) hi = c;
          else lo = c;
        }
        return lo;
      }
      p = q;
    }
    if (dy < -1e-7 && (V.y - oy) / dy <= end) return (V.y - oy) / dy;
  }
  return side < out && side < best ? Math.max(t, side) : best;
}
export const within = (p, x, z, m = 0) => {
  for (let i = 0; i < p.length; i++) {
    const a = p[i],
      b = p[(i + 1) % p.length];
    if ((x - a.x) * -(b.z - a.z) + (z - a.z) * (b.x - a.x) < m * Math.hypot(b.x - a.x, b.z - a.z)) return false;
  }
  return true;
};
export const hit = { R: null, t: 0, x: 0, y: 0, z: 0, s: 0, e: 0 }; // s: 0 floor 1 ceiling 2 wall 3 prop 4 void
// where a splinter of wall was taken away: on into whichever room comes next, if one does
export const freeAt = (R, x, z, m = 0) => {
  if (R.free) for (const g of R.free) if ((x - g.x) ** 2 + (z - g.z) ** 2 < (g.r + m) ** 2) return g;
  return null;
};
// a wall that carries on in the same line as an open side. It is a little thicker than nothing, so past its end it must not be there at all
const runsOn = (R, e) =>
  (e.on = R.edges.some(
    q =>
      q !== e &&
      q.t !== e.t &&
      q.nx * e.nx + q.nz * e.nz > 0.985 &&
      Math.min(
        Math.hypot(q.ax - e.ax - e.ux * e.len, q.az - e.az - e.uz * e.len),
        Math.hypot(e.ax - q.ax - q.ux * q.len, e.az - q.az - q.uz * q.len),
      ) < 0.35,
  ));
let slipT = 0;
function slip(W, R, ox, oy, oz, dx, dy, dz, t) {
  const g = freeAt(R, ox + dx * t, oz + dz * t),
    y = oy + dy * t;
  if (!g || y > g.y1 || y < R.lo - 0.2) return null;
  let B = null,
    bt = t + 1.1;
  for (const id of g.L) {
    const N = W.room(id);
    if (!N) continue;
    let a = t + 1e-4,
      b = 1e9;
    for (const e of N.edges) {
      const dn = dx * e.nx + dz * e.nz,
        d = (ox - e.ax) * e.nx + (oz - e.az) * e.nz;
      if (dn > 1e-7) a = Math.max(a, -d / dn);
      else if (dn < -1e-7) b = Math.min(b, -d / dn);
      else if (d < 0) {
        b = -1;
        break;
      }
    }
    if (b - a < 0.002 || a >= bt || !freeAt(R, ox + dx * a, oz + dz * a, 0.1)) continue;
    bt = a;
    B = N;
  }
  slipT = bt + 1e-4;
  return B;
}
export function trace(W, R, ox, oy, oz, dx, dy, dz, maxT, doors) {
  let t0 = 0;
  for (let hop = 0; hop < 14; hop++) {
    let tw = 1e9,
      we = -1;
    for (let i = 0; i < R.edges.length; i++) {
      const e = R.edges[i],
        dn = dx * e.nx + dz * e.nz;
      if (dn < -1e-7) {
        const t = -((ox - e.ax) * e.nx + (oz - e.az) * e.nz) / dn;
        if (t < tw) {
          if (e.on === undefined ? runsOn(R, e) : e.on) {
            const s = (ox + dx * t - e.ax) * e.ux + (oz + dz * t - e.az) * e.uz;
            if (s < -0.01 || s > e.len + 0.01) continue;
          }
          tw = t;
          we = i;
        }
      }
    }
    if (tw < t0) tw = t0;
    let best = tw,
      kind = 2;
    const cd = dy - R.cx * dx - R.cz * dz;
    if (cd > 1e-7) {
      const t = (R.c0 + R.cx * ox + R.cz * oz - oy) / cd;
      if (t < best) {
        best = Math.max(t, t0);
        kind = 1;
      }
    }
    if (R.fp) {
      const fd = dy - R.fp.fx * dx - R.fp.fz * dz;
      if (fd < -1e-7) {
        const t = (R.fp.f0 + R.fp.fx * ox + R.fp.fz * oz - oy) / fd;
        if (t < best) {
          best = Math.max(t, t0);
          kind = 0;
        }
      }
    } else if (R.flat && R.lv && R.lv.y < R.lo && (dy < -1e-7 || oy + dy * t0 < R.lo)) {
      const t = sunk(R, ox, oy, oz, dx, dy, dz, t0, best);
      if (t < best) {
        best = Math.max(t, t0);
        kind = 0;
      }
    } else if (R.flat) {
      if (dy < -1e-7) {
        const t = (R.lo - oy) / dy;
        if (t < best) {
          best = Math.max(t, t0);
          kind = 0;
        }
      }
    } else {
      const yb = oy + dy * Math.min(best, t0 + 40);
      if (Math.min(oy + dy * t0, yb) < R.hi) {
        const end = Math.min(best, maxT),
          st = Math.max(0.25, (end - t0) / 40);
        let a = t0;
        for (let t = t0; ;) {
          if (oy + dy * t < H(ox + dx * t, oz + dz * t) + R.base) {
            let lo = a,
              hi = t;
            for (let k = 0; k < 5; k++) {
              const m = (lo + hi) / 2;
              if (oy + dy * m < H(ox + dx * m, oz + dz * m) + R.base) hi = m;
              else lo = m;
            }
            best = lo;
            kind = 0;
            break;
          }
          if (t >= end) break;
          a = t;
          t = Math.min(end, t + st);
        }
      }
    }
    {
      const b = props(R, ox, oy, oz, dx, dy, dz, t0, best);
      if (hitBox) {
        best = b;
        kind = 3;
      }
    }
    if (best >= maxT) {
      hit.t = maxT;
      hit.s = 4;
      hit.R = R;
      return false;
    }
    hit.R = R;
    hit.t = best;
    hit.s = kind;
    hit.e = we;
    hit.x = ox + dx * best;
    hit.y = oy + dy * best;
    hit.z = oz + dz * best;
    if (kind < 2 && (kind ? R.over : R.under)) {
      // where a floor was left out altogether
      let N = null,
        t2 = 0;
      for (const o of kind ? R.over : R.under)
        if (within(o.p, hit.x, hit.z, -0.01)) {
          N = W.room(o.id);
          break;
        }
      if (N) {
        t2 = ((kind ? N.lo + 0.002 : N.c0 - 0.002) - oy) / dy;
        if (t2 >= maxT) {
          hit.t = maxT;
          hit.s = 4;
          return false;
        }
        R = N;
        t0 = t2 + 1e-4;
        continue;
      }
      if (!kind) hit.s = 3;
    }
    let h = null;
    if (kind < 2)
      for (const q of (kind ? R.gaps : R.holes) || [])
        if (inHole(q, hit.x, hit.z)) {
          h = q;
          break;
        }
    if (h) {
      // through the hole, if it goes in one side and comes out of the other
      if (h.pan || h.dip) {
        if (!R.lv) hit.s = 3;
      } else {
        const t2 = ((kind ? h.y1 : h.y0) - oy) / dy,
          x2 = ox + dx * t2,
          z2 = oz + dz * t2,
          N = inHole(h, x2, z2) && W.room(kind ? h.up : h.dn);
        if (N) {
          if (t2 >= maxT) {
            hit.t = maxT;
            hit.s = 4;
            return false;
          }
          R = N;
          t0 = t2 + 1e-4;
          continue;
        }
        hit.s = 3;
      }
    }
    if (kind !== 2) return true;
    const e = R.edges[we],
      s = (hit.x - e.ax) * e.ux + (hit.z - e.az) * e.uz;
    let thru = null;
    for (const k of e.opens)
      if (s > k.s0 && s < k.s1 && hit.y > k.o.y0 && hit.y < k.o.y1) {
        thru = k;
        break;
      }
    if (!thru && R.free) {
      const N = slip(W, R, ox, oy, oz, dx, dy, dz, best);
      if (N) {
        if (slipT >= maxT) {
          hit.t = maxT;
          hit.s = 4;
          return false;
        }
        R = N;
        t0 = slipT;
        continue;
      }
    }
    if (!thru || (doors ? doors(thru.o) : thru.o.leaf && thru.o.ajar === 0)) return true;
    const dn = -(dx * e.nx + dz * e.nz),
      t2 = best + (2 * (e.t ?? T)) / Math.max(dn, 0.02),
      s2 = s + (dx * e.ux + dz * e.uz) * (t2 - best),
      y2 = oy + dy * t2;
    if (
      s2 < thru.s0 ||
      s2 > thru.s1 ||
      y2 < Math.max(thru.o.y0, thru.o.pass ? thru.o.yf - 0.1 : -1e9) ||
      y2 > thru.o.y1
    ) {
      const N = R.free && slip(W, R, ox, oy, oz, dx, dy, dz, best);
      if (!N) return true;
      if (slipT >= maxT) {
        hit.t = maxT;
        hit.s = 4;
        return false;
      }
      R = N;
      t0 = slipT;
      continue;
    }
    const N = W.other(R, thru.o);
    if (!N) return true;
    R = N;
    t0 = t2 + 1e-4;
  }
  return true;
}
