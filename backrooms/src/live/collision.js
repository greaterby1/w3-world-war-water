// Moving without going through anything.
import { floorY, inHole } from '../world/gen/measure.js';
import { T } from '../core/size.js';
import { freeAt, occluders } from '../light/trace.js';
import { clamp, world } from '../app/save.js';
import { shut } from './streaming.js';
import { player } from './here.js';

// ---- movement and collision, shared by you and everything else
export function top(R, x, z, m, y, up) {
  // the highest thing underfoot that could be stepped onto from height y
  let t = floorY(R, x, z);
  for (const q of R.ramps) {
    const px = x - q.x,
      pz = z - q.z,
      a = px * q.c - pz * q.s,
      b = px * q.s + pz * q.c,
      k = (a - q.x0) / (q.x1 - q.x0);
    if (k < -0.02 || k > 1.25 || b < q.z0 - m || b > q.z1 + m) continue;
    const h = q.y0 + (q.y1 - q.y0) * k;
    if (h > t && h <= y + up) t = h;
  }
  for (const o of R.occ || occluders(R)) {
    if (o[7] <= t || o[7] > y + up) continue;
    const px = x - o[0],
      pz = z - o[1];
    if (Math.abs(px * o[2] - pz * o[3]) < o[4] + m && Math.abs(px * o[3] + pz * o[2]) < o[5] + m) t = o[7];
  }
  return t;
}
// does this wall stop at a corner where the next side is open
const without = (R, x, z, m) => R.edges.some(e => (x - e.ax) * e.nx + (z - e.az) * e.nz < -m);
export function slide(b, dx, dz, r, h, wmin, climb = 0.45) {
  // b: {x,y,z,R}
  let bumped = null;
  const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.08));
  if (b.y === undefined) b.y = floorY(b.R, b.x, b.z);
  const push = (o, y) => {
    if (o[7] < y + (o.it && climb < 1.9 ? Math.min(climb, 0.45) : climb) || o[6] > y + Math.min(h, 1.6)) return;
    const px = b.x - o[0],
      pz = b.z - o[1],
      lx = px * o[2] - pz * o[3],
      lz = px * o[3] + pz * o[2],
      cx = clamp(lx, -o[4], o[4]),
      cz = clamp(lz, -o[5], o[5]),
      ex = lx - cx,
      ez = lz - cz,
      q = Math.hypot(ex, ez);
    if (q >= r) return;
    let mx, mz;
    if (q > 1e-5) {
      const k = (r - q) / q;
      mx = ex * k;
      mz = ez * k;
    } else {
      const a = o[4] - Math.abs(lx),
        c = o[5] - Math.abs(lz);
      if (a < c) {
        mx = (a + r) * Math.sign(lx || 1);
        mz = 0;
      } else {
        mx = 0;
        mz = (c + r) * Math.sign(lz || 1);
      }
    }
    b.x += mx * o[2] + mz * o[3];
    b.z += -mx * o[3] + mz * o[2];
  };
  for (let s = 0; s < n; s++) {
    const wx = b.x,
      wz = b.z,
      wr = b.R;
    b.x += dx / n;
    b.z += dz / n;
    const y = Math.max(b.y, floorY(b.R, b.x, b.z));
    const fg = freeAt(b.R, b.x, b.z, r);
    let by = null;
    for (let it = 0; it < 2; it++)
      for (const e of b.R.edges) {
        const d = (b.x - e.ax) * e.nx + (b.z - e.az) * e.nz;
        if (d >= r) continue;
        const t = (b.x - e.ax) * e.ux + (b.z - e.az) * e.uz;
        let pass = null;
        if (fg && fg.y1 > y + h - 0.3) {
          const q = clamp(t, 0, e.len);
          if (
            Math.hypot(e.ax + e.ux * q - fg.x, e.az + e.uz * q - fg.z) < fg.r &&
            !e.opens.some(k => t > k.s0 && t < k.s1)
          )
            continue;
        } // there was a splinter of wall here, and there is not any more
        for (const k of e.opens)
          if (
            k.o.pass &&
            !(k.o.kind === 'edge' && b !== player) &&
            t > k.s0 - 0.06 &&
            t < k.s1 + 0.06 &&
            k.o.yf < y + 0.55 &&
            y < k.o.y1 - 0.5
          ) {
            if (k.o.h < h || k.o.hw * 2 < wmin || shut(k.o)) bumped = k.o;
            else pass = k;
          }
        if (pass) {
          if (pass.o.full && !it) (by ||= []).push(b.R, pass.o);
          const m = Math.min(r, pass.o.hw - 0.02),
            c = clamp(t, pass.s0 + (pass.s0 < 0.08 ? 0.03 : m), pass.s1 - (pass.s1 > e.len - 0.08 ? 0.03 : m));
          /* only the post of an opening can hold you off. Where it runs right to the corner the walls there do that themselves */ if (
            d < r * 0.8 &&
            !(
              fg &&
              Math.hypot(
                e.ax + e.ux * (c > t ? pass.s0 : pass.s1) - fg.x,
                e.az + e.uz * (c > t ? pass.s0 : pass.s1) - fg.z,
              ) < fg.r
            ) &&
            e.t !== 0 &&
            !(c > t
              ? e.opens.some(q => q !== pass && q.o.pass && Math.abs(q.s1 - pass.s0) < 0.05)
              : e.opens.some(q => q !== pass && q.o.pass && Math.abs(q.s0 - pass.s1) < 0.05))
          ) {
            b.x += e.ux * (c - t);
            b.z += e.uz * (c - t);
          }
          if (d < -T) {
            const N = world.other(b.R, pass.o);
            if (N) {
              b.R = N;
              b.via = pass.o;
              break;
            }
          }
        } else if (
          (t < 0 && e.opens.some(k => k.o.pass && k.s0 < 0.06 && !shut(k.o))) ||
          (t > e.len && e.opens.some(k => k.o.pass && k.s1 > e.len - 0.06 && !shut(k.o)))
        )
          continue; // an open side does not go on past its own end
        else if ((t < 0 || t > e.len) && d > -e.t - 0.03) {
          const cx = t < 0 ? e.ax : e.ax + e.ux * e.len,
            cz = t < 0 ? e.az : e.az + e.uz * e.len,
            x = b.x - cx,
            z = b.z - cz,
            q = Math.hypot(x, z);
          if (q < r && q > 1e-4) {
            b.x += (x / q) * (r - q);
            b.z += (z / q) * (r - q);
          }
        } // round the end of it, not along a line that goes on for ever
        else {
          b.x += e.nx * (r - d);
          b.z += e.nz * (r - d);
        }
      }
    if (fg && !b.R.edges.every(e => (b.x - e.ax) * e.nx + (b.z - e.az) * e.nz > -e.t))
      for (const id of fg.L) {
        const N = world.room(id);
        if (N && N !== b.R && N.edges.every(e => (b.x - e.ax) * e.nx + (b.z - e.az) * e.nz > -e.t - 0.001)) {
          b.R = N;
          break;
        }
      }
    const y2 = Math.max(b.y, floorY(b.R, b.x, b.z));
    for (const o of b.R.occ || occluders(b.R)) push(o, y2);
    if (climb < 1) for (const o of b.R.block) if (o[8] !== 3 && (!o.hole || b !== player)) push(o, y2);
    /* only you are careless enough to walk into a hole */ if (by)
      for (let i = 0; i < by.length; i += 2)
        for (const N of [by[i], world.other(by[i], by[i + 1])])
          if (N && N !== b.R && !N.air) {
            for (const o of N.occ || occluders(N)) push(o, y2);
            if (climb < 1) for (const o of N.block) if (o[8] !== 3 && !o.hole) push(o, y2);
          } /* what stands just over the join, in the other half of the same floor */
    if (without(b.R, b.x, b.z, 0.16)) {
      let N = null;
      for (const o of b.R.opens)
        if (o.pass && !shut(o) && Math.hypot(o.x - b.x, o.z - b.z) < o.hw + 1) {
          const Q = world.other(b.R, o);
          if (Q && !Q.air && Q.edges.every(e => (b.x - e.ax) * e.nx + (b.z - e.az) * e.nz > -e.t - 0.001)) {
            N = Q;
            break;
          }
        }
      if (N) b.R = N;
      else if (without(b.R, b.x, b.z, 0.34) && !without(wr, wx, wz, 0.34)) {
        b.R = wr;
        b.x = wx;
        b.z = wz;
      }
    } // round a corner and out of the room: either this is the next one, or that step did not happen
    if (b.R.wells)
      for (const o of b.R.wells) {
        const h = o.well;
        if (b.R.id === h.up) {
          if (inHole(h, b.x, b.z, -0.28) && b.y < h.y1 + 0.3) {
            b.R = world.room(h.dn);
            break;
          }
        } else if (b.y > h.y1 - 0.16 && !inHole(h, b.x, b.z, -0.24) && Math.hypot(b.x - h.x, b.z - h.z) < h.hx + 1) {
          b.R = world.room(h.up);
          break;
        }
      } // on and off the stairs
    b.y = Math.max(b.y, top(b.R, b.x, b.z, 0.02, b.y, climb)); // stepping up happens as you go, so stairs work at any speed
  }
  return bumped;
}
