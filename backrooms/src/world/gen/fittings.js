// Lamps, switches, wiring and power.
import { partsOf } from '../../light/trace.js';
import { hash, rng } from '../../core/rng.js';
import { ceilY, floorY, inside } from './measure.js';

// Some blocks have lost their power, and somewhere in each there is a breaker. Some single rooms were only ever switched off
// What hangs on a wall has no back to it. Where there is no wall after all it would float, and only be there from in front
const LOOSE = { struct: 1, mug: 1, tray: 1, papers: 1, column: 1 };
export function backed(R, p) {
  if (!p.hang || p.both || p.up || LOOSE[p.k]) return true;
  const P = partsOf(p).filter(q => q.w && !q.ghost);
  if (!P.length) return true;
  const fx = Math.sin(p.yaw),
    fz = Math.cos(p.yaw),
    lo = (p.y || 0) + Math.min(...P.map(q => q.y)),
    hi = (p.y || 0) + Math.max(...P.map(q => q.y + q.h)),
    w = Math.max(...P.map(q => Math.abs(q.x) + q.w / 2)) * (p.s || 1);
  if (hi - lo < 0.05) return true;
  for (const e of R.edges) {
    if (e.nx * fx + e.nz * fz < 0.97 || Math.abs((p.x - e.ax) * e.nx + (p.z - e.az) * e.nz) > 0.22) continue;
    const m = (p.x - e.ax) * e.ux + (p.z - e.az) * e.uz;
    if (m < -0.5 || m > e.len + 0.5) continue;
    for (const u of [-0.8, 0, 0.8]) {
      const s = m + u * w,
        x = e.ax + e.ux * s,
        z = e.az + e.uz * s;
      if (
        s < 0 ||
        s > e.len ||
        e.opens.some(k => s > k.s0 && s < k.s1 && hi > k.o.y0 + 0.02 && lo < k.o.y1 - 0.02) ||
        (R.free || []).some(g => Math.hypot(g.x - x, g.z - z) < g.r)
      )
        return false;
    }
    return true;
  }
  return true;
}
export const blackout = (ci, cj) => Math.max(Math.abs(ci), Math.abs(cj)) > 1 && rng(hash(ci, cj, 977)).p(0.17);
function onWall(R, k, r, byDoor) {
  // a place for a hand to find it: on a bare bit of wall you can walk up to
  const L = [];
  for (const e of R.edges)
    for (const o of e.opens)
      if (o.o.pass && Math.abs(o.o.yf - floorY(R, o.o.x, o.o.z)) < 0.5)
        for (const s of [o.s0 - 0.24, o.s1 + 0.24]) L.push([e, s]);
  if (!byDoor) L.length = 0;
  for (let i = 0; i < 40; i++) {
    const e = r.pick(R.edges);
    L.push([e, r.r(0.5, Math.max(0.6, e.len - 0.5))]);
  }
  const w = byDoor ? 0.1 : 0.34;
  for (const [e, s] of L) {
    if (s < w + 0.06 || s > e.len - w - 0.06 || e.opens.some(q => s + w > q.s0 - 0.04 && s - w < q.s1 + 0.04)) continue;
    const x = e.ax + e.ux * s,
      z = e.az + e.uz * s,
      fy = floorY(R, x + e.nx * 0.4, z + e.nz * 0.4),
      px = x + e.nx * 0.55,
      pz = z + e.nz * 0.55;
    if ((R.free || []).some(g => Math.hypot(g.x - x, g.z - z) < g.r + w)) continue;
    if (!inside(R, px, pz, 0.3) || ceilY(R, x, z) < fy + 1.95) continue;
    if (
      R.foot.some(
        f =>
          f.y1 > fy - 0.3 &&
          f.y0 < fy + 2 &&
          Math.abs((px - f.x) * f.ux + (pz - f.z) * f.uz) < f.hx + 0.5 &&
          Math.abs(-(px - f.x) * f.uz + (pz - f.z) * f.ux) < f.hz + 0.5,
      )
    )
      continue;
    if (
      R.props.some(
        p =>
          p.k !== 'struct' &&
          (p.hang
            ? !p.air && Math.abs(p.y - fy - 1.3) < 1.2 && Math.hypot(p.x - x, p.z - z) < w + 0.4
            : Math.hypot(p.x - px, p.z - pz) < 0.35 + (p.rad || 0.5)),
      )
    )
      continue;
    R.props.push({
      k,
      x,
      z,
      y: fy + (k === 'breaker' ? 1.05 : 1.12),
      yaw: Math.atan2(e.nx, e.nz),
      s: 1,
      v: 0,
      hang: 1,
    });
    return { x, z, y: fy + 1.25, nx: e.nx, nz: e.nz };
  }
  return null;
}
export function wire(ci, cj, rooms, k = 0) {
  const id = 'b' + ci + ',' + cj + (k ? ',' + k : ''),
    r = rng(hash(ci, cj, 979, k));
  let put = null;
  if (blackout(ci, cj)) {
    const g = rooms
      .filter(
        R =>
          R.kind !== 'bare' &&
          R.lev === k &&
          !R.lab &&
          !R.leak &&
          !R.fluid &&
          !R.nest &&
          !R.an &&
          !R.foot.length &&
          !R.half &&
          R.area > 7 &&
          R.h > 2.1 &&
          R.opens.some(o => o.pass),
      )
      .sort((a, b) => a.rs - b.rs);
    for (const R of g.slice(0, 8))
      if ((put = onWall(R, 'breaker', r))) {
        R.ctl = { id, big: 1, ...put };
        break;
      }
  }
  for (const R of rooms) {
    if (R.lab || (R.kind === 'bare' && !put)) continue;
    if (put) R.pw = id;
    else if (R.shut && !R.camp && !R.an && Math.hypot(R.x - 18, R.z - 18) > 20 && rng(hash(R.rs, 981)).p(0.6)) {
      const c = onWall(R, 'lswitch', rng(hash(R.rs, 983)), 1);
      if (c) {
        R.pw = 's' + R.id;
        R.ctl = { id: R.pw, ...c };
      }
    }
    if (R.pw) {
      R.L0 = R.lights;
      R.mode0 = R.mode;
      power(R, 0);
    }
  }
}
export function power(R, on) {
  // the same lamps either way. Only what comes out of them changes
  const big = R.pw[0] === 'b';
  R.on = on ? 1 : 0;
  if (on) {
    R.lights = R.sup ? [...R.sup, ...R.L0.filter(l => l.pt)] : R.L0;
    R.mode = 'on';
  } else if (big) {
    const n = R.L0.filter(l => !l.pt),
      keep = n.length && R.area > 24 && hash(R.rs, 985) % 3 === 0 ? hash(R.rs, 987) % n.length : -1;
    R.lights = n.map((l, i) =>
      i === keep ? { ...l, v: l.v && 0.3, L: l.L.map(v => v * 0.07) } : { ...l, v: 0, L: [0, 0, 0] },
    );
    R.mode = 'off';
  } else {
    R.lights = R.L0;
    R.mode = R.mode0;
  }
  for (const p of R.props) {
    if (p.k === 'lamp' && (p.lit || p.was)) {
      p.was = 1;
      p.lit = on || !big ? 1 : 0;
    }
    if (p.k === 'breaker' || p.k === 'lswitch') p.v = R.on;
  }
}
