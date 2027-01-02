// Going to a point in any room, and up walls.
import { floorY, ceilY } from '../world/gen/measure.js';
import { T } from '../core/size.js';
import { occluders } from '../light/trace.js';
import { clamp, world } from '../app/save.js';
import { loaded } from '../live/here.js';
import { flood, lookup } from '../live/distances.js';
import { f3 } from '../render/lamps.js';
import { los } from '../render/visibility.js';
import { PERSON, STALKER, HOSTILE, RAIN } from './kinds.js';
import { shut } from '../live/streaming.js';
import { glow } from './senses.js';
import { out } from '../live/outside.js';
import { pick } from '../live/chance.js';

export function perch(R, e) {
  // the darkest high place in a room that can't be seen from its doorways
  const L = loaded.get(R.id);
  if (R.h < 2.3 || !L) return null;
  const doorsIn = R.opens.filter(o => o.pass && Math.abs(o.yf - R.lo) < 1.5),
    av = Math.max(0.02, L.avg || 0.3);
  let best = null,
    bs = -1e9;
  for (const ed of R.edges) {
    if (ed.len < 1.3) continue;
    const at = t => [ed.ax + ed.ux * t, ed.az + ed.uz * t],
      shut = (t, y0, y1) =>
        ed.opens.some(k => t > k.s0 - 0.5 && t < k.s1 + 0.5 && k.o.y1 > y0 && k.o.y0 < y1) ||
        R.foot.some(f => {
          const p = at(t);
          return Math.hypot(p[0] - f.x, p[1] - f.z) < Math.hypot(f.hx, f.hz) + 0.4 && f.y1 > y0 && f.y0 < y1;
        }),
      c = [
        [0.5, 0.5],
        [ed.len - 0.5, ed.len - 0.5],
      ];
    for (const k of ed.opens)
      if (k.o.pass)
        for (const t of [k.s0 - 0.75, k.s1 + 0.75])
          if (t > 0.4 && t < ed.len - 0.4) c.push([(k.s0 + k.s1) / 2, t, k.o.y1 + 0.5]);
    for (const [t, tc, min] of c) {
      const [x, z] = at(t),
        [bx, bz] = at(tc),
        f = floorY(R, bx + ed.nx * 0.1, bz + ed.nz * 0.1),
        y = Math.min(ceilY(R, x + ed.nx * 0.1, z + ed.nz * 0.1) - 0.45, f + 8);
      if (y < f + 1.75 || (min && y < min) || shut(tc, f, y) || (!min && shut(t, f, y))) continue;
      {
        const ax = bx + ed.nx * 0.95,
          az = bz + ed.nz * 0.95,
          q = (o, x, z, m) =>
            Math.abs((x - o[0]) * o[2] - (z - o[1]) * o[3]) < o[4] + m &&
            Math.abs((x - o[0]) * o[3] + (z - o[1]) * o[2]) < o[5] + m;
        if (
          (R.occ || occluders(R)).some(
            o =>
              o[7] > f + 0.3 &&
              o[6] < y &&
              ((o[6] < f + 1.4 && q(o, ax, az, 0.3)) || q(o, bx + ed.nx * 0.38, bz + ed.nz * 0.38, 0.12)),
          )
        )
          continue;
      }
      const px = x + ed.nx * 0.4,
        pz = z + ed.nz * 0.4;
      lookup(L, 1, clamp((px - R.x0) / (R.x1 - R.x0), 0, 1), clamp((pz - R.z0) / (R.z1 - R.z0), 0, 1), f3);
      let s = (-f3[1] / av) * 1.5 + Math.random() * 0.5 + Math.min(y - f, 5) * 0.12;
      for (const o of doorsIn) if (los(R, px, y, pz, o.x + ed.nx * 0.02, o.yf + 1.6, o.z + ed.nz * 0.02)) s -= 1.4;
      if (los(R, px, y, pz, R.x, floorY(R, R.x, R.z) + 1.2, R.z)) s += 0.5;
      if (s > bs) {
        bs = s;
        const n = [ed.nx, 0, ed.nz],
          a = [bx + ed.nx * 0.95, bz + ed.nz * 0.95];
        best = {
          x,
          y,
          z,
          n,
          R,
          base: { x: a[0], z: a[1], y: f, R },
          pts: [
            { p: [a[0], floorY(R, ...a), a[1]], n: [0, 1, 0] },
            { p: [bx, f + 0.8, bz], n },
            { p: [bx, y, bz], n },
            ...(t !== tc ? [{ p: [x, y, z], n }] : []),
          ],
        };
      }
    }
  }
  return best;
}
export function sit(e, p) {
  Object.assign(e, { x: p.x, y: p.y, z: p.z, on: p.n, per: p, climb: null });
  e.rig.N = [...p.n];
  e.rig.nT = p.n;
  e.rig.cr = 1;
  e.rig.yaw = Math.atan2(p.n[0], p.n[2]);
  e.oy = undefined;
} // head down
export function goPerch(e, v, dt, h) {
  // returns true once settled
  if (e.on) return true;
  if (e.climb) return e.scale(dt, v * 0.8);
  const p = e.per;
  if (!p) return true;
  if (nav(e, p.base, v, dt, 0.24, h, 0.5) || (e.R === p.R && Math.hypot(e.x - p.base.x, e.z - p.base.z) < 0.5))
    e.climb = { pts: p.pts, i: 0 };
  return false;
}
export function comeDown(e) {
  const p = e.per;
  if (e.on && p) {
    e.climb = { pts: [...p.pts].reverse(), i: 0 };
    e.on = null;
  }
  e.per = null;
}
export function nav(e, to, v, dt, r, h, w) {
  if (e.climb) {
    e.scale(dt, Math.min(v, 3.2));
    return false;
  } // head for a point in any room, through doorways and up stairs. to: {x,y,z,R}
  let tx = to.x,
    tz = to.z,
    ty = to.y,
    on = e.R === to.R;
  if (!on) {
    if (!e.route || e.rt < 0 || e.rR !== e.R) {
      const f = flood(e.R, e.x, e.z, 70, h, e.kind === PERSON, !!e.load, to.R.id);
      let k = f.get(to.R.id);
      while (k && k.h > 1) k = f.get(k.from);
      e.route = k ? k.via : null;
      e.rt = e.kind === PERSON && k && e.st !== 'run' && !(e.jam > 0.5) ? 1.6 + Math.random() * 0.8 : 0.5;
      e.rR = e.R;
    }
    e.rt -= dt;
    if (e.route) {
      const o = e.route,
        ed = e.R.edges.find(q => q.opens.some(k => k.o.id === o.id));
      if (ed) {
        const lat = Math.abs((e.x - o.x) * o.ux + (e.z - o.z) * o.uz),
          k = lat > o.hw * 0.6 ? 0.5 : -0.45;
        tx = o.x + ed.nx * k;
        tz = o.z + ed.nz * k;
        ty = o.yf;
      }
    }
  }
  if (!on && e.route?.well && !e.climb) {
    const h = e.route.well,
      dn = h.up === e.R.id,
      L = dn ? [...h.way].reverse() : h.way,
      a = L[0],
      N = world.room(dn ? h.dn : h.up);
    tx = a[0];
    tz = a[2];
    ty = a[1];
    if (N && Math.hypot(tx - e.x, tz - e.z) < 0.4 && Math.abs(e.y - ty) < 0.6) {
      e.climb = { pts: L.slice(1).map(p => ({ p, n: [0, 1, 0] })), i: 0, R: N };
      e.way2 = null;
      return false;
    }
  } // stairs are taken one end to the other
  else if (ty > e.y + 1.1 && e.R.stairs.length) {
    const s = e.R.stairs.reduce((a, b) => (Math.abs(b.y - ty) < Math.abs(a.y - ty) ? b : a));
    if (e.onS && e.y < s.y - 0.25) {
      tx = s.top.x;
      tz = s.top.z;
    } else if (e.y < s.y - 0.6) {
      tx = s.foot.x;
      tz = s.foot.z;
      if (Math.hypot(tx - e.x, tz - e.z) < 0.4) e.onS = 1;
    }
  } else e.onS = 0;
  if (
    e.kind === STALKER &&
    !on &&
    e.route &&
    ty > e.y + 1.1 &&
    !e.R.stairs.length &&
    Math.hypot(tx - e.x, tz - e.z) < 1.5
  ) {
    const o = e.route,
      ed = e.R.edges.find(q => q.opens.some(k => k.o.id === o.id)),
      N = world.beside(e.R, o);
    if (ed && N) {
      const n = [ed.nx, 0, ed.nz],
        x = o.x + ed.nx * T,
        z = o.z + ed.nz * T;
      e.climb = {
        pts: [
          { p: [x, e.y + 0.8, z], n },
          { p: [x, o.yf - 0.1, z], n },
          { p: [o.x - ed.nx * 0.5, o.yf, o.z - ed.nz * 0.5], n: [0, 1, 0] },
        ],
        i: 0,
        R: N,
      };
      return false;
    }
  } // that one doesn't need stairs
  const got = e.go(tx, tz, v, dt, r, h, w);
  return got && on && Math.abs(e.y - to.y) < 1;
}

export function stroll(e, v, dt, h, w = 0.5) {
  // from room to room, for no reason anyone will find out
  if (!e.to || e.t > 26 || nav(e, e.to, v, dt, 0.24, h, w)) {
    e.sp = 0;
    e.moved = 0;
    if (e.t > 0) {
      const o = e.R.opens
        .filter(q => q.pass && q.h > h && !shut(q) && q.base <= e.R.base + 1 && !q.stair)
        .map(q => world.beside(e.R, q))
        .filter(
          q =>
            q &&
            !q.way &&
            !q.foot.length &&
            !(q.hm && HOSTILE(e.kind) && !RAIN(e.kind)) &&
            !(e.dim && glow(q, q.x, q.z) > 0.3),
        );
      const hs = HOSTILE(e.kind) && o.length && out(e.R) < 7,
        q = hs ? o.reduce((a, b) => (out(b) + Math.random() * 0.5 > out(a) + 0.25 ? b : a)) : o.length ? pick(o) : e.R;
      /* nothing settles near the camp */ e.to = { x: q.x, z: q.z, y: floorY(q, q.x, q.z), R: q };
      e.t = -2 - Math.random() * 6;
    }
  }
  e.sp = e.moved / dt;
  if (e.sp < 0.02) {
    e.jam = (e.jam || 0) + dt;
    if (e.jam > 9) {
      e.jam = 0;
      e.to = null;
      e.t = 1;
    }
  } else e.jam = 0;
}
