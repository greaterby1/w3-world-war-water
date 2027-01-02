// The camp.
import { M } from '../props.js';
import { H1, ceilY, floorY, inside } from './measure.js';

export function clearStairs(R) {
  if (!R.foot.length) return;
  // nothing hangs in the way of one either
  const own = new Set(R.struct),
    hung = p =>
      (p.up || (p.y || 0) >= R.lo + 0.3) &&
      !own.has(p) &&
      p.k !== 'column' &&
      R.foot.some(
        f =>
          f.well &&
          Math.abs((p.x - f.x) * f.ux + (p.z - f.z) * f.uz) < f.hx + big(p) &&
          Math.abs(-(p.x - f.x) * f.uz + (p.z - f.z) * f.ux) < f.hz + big(p),
      );
  const big = p =>
      (({ table: 0.95, desk: 0.75, sofa: 0.9, bed: 0.95, boxes: 0.6 })[p.k] || Math.max(0.33, p.rad || 0)) * (p.s || 1),
    under = p =>
      !p.hang &&
      !p.lv &&
      p.k !== 'column' &&
      R.foot.some(
        f =>
          f.y0 < p.y + 0.8 &&
          f.y1 > p.y + 0.3 &&
          Math.abs((p.x - f.x) * f.ux + (p.z - f.z) * f.uz) < f.hx + big(p) &&
          Math.abs(-(p.x - f.x) * f.uz + (p.z - f.z) * f.ux) < f.hz + big(p),
      ),
    low = (R.props = R.props.filter(p => !hung(p))),
    out = low.filter(p => under(p) && p.y < floorY(R, p.x, p.z) + 0.3);
  if (out.length)
    R.props = R.props.filter(
      p =>
        !out.includes(p) &&
        !out.some(
          o =>
            p.y > o.y + 0.2 &&
            p.y < o.y + 1.3 &&
            p.k !== 'struct' &&
            p.k !== 'column' &&
            Math.hypot(p.x - o.x, p.z - o.z) < 0.8,
        ),
    );
} // nothing stands on a staircase
// Where you come in. The only room in the building that people brought anything to
// the board, and a desk under it, before anything else is given a wall. The desk is what keeps the rest of the furniture off it
function mapDesk(R, r, add, kept, H) {
  for (let t = 0; t < 300; t++) {
    const e = r.pick(R.edges),
      room = t < 200 ? 1.35 : 1.1;
    if (e.len < room * 2) continue;
    const s = r.r(room, e.len - room),
      x = e.ax + e.ux * s,
      z = e.az + e.uz * s,
      dx = x + e.nx * 0.44,
      dz = z + e.nz * 0.44,
      y = H(dx, dz);
    if (
      kept(x, z, 1.1) ||
      y + 2.5 > ceilY(R, x, z) ||
      e.opens.some(q => s + 1.1 > q.s0 - 0.12 && s - 1.1 < q.s1 + 0.12)
    )
      continue; // no windows behind it either
    if (
      R.props.some(p => Math.hypot(p.x - x, p.z - z) < room + (p.rad || 0.5)) ||
      R.opens.some(o => o.pass && Math.hypot(o.x - dx, o.z - dz) < o.hw + 1.35) ||
      !inside(R, x + e.nx * 1.5, z + e.nz * 1.5, 0.4) ||
      [-0.75, 0.75].some(k => Math.abs(H(dx + e.ux * k, dz + e.uz * k) - y) > 0.05) ||
      R.foot.some(f => Math.hypot(f.x - x, f.z - z) < Math.hypot(f.hx, f.hz) + 1.2)
    )
      continue;
    const yaw = Math.atan2(e.nx, e.nz);
    add('desk', dx, dz, yaw, { rad: 1.25, v: 1 });
    add('board', x, z, yaw, { y: y + 1.18, hang: 1 });
    return true;
  }
}
export function camp(R, r, { add, wall, hang, kept }) {
  const H = (x, z) => H1(x, z) + R.base;
  R.props = [];
  R.wrong = '';
  R.flick = false;
  R.wm = M.paint;
  R.wall = [0.6, 0.62, 0.6];
  R.fm = M.concrete;
  R.fc = [0.36, 0.36, 0.35];
  R.lights = R.lights.filter(l => !l.pt);
  for (const l of R.lights) {
    const k = 6.4 / (4 * l.hl * l.hw + 0.1);
    l.v = 0.8;
    l.L = [k * 0.92, k, k * 0.9];
  }
  const spot = (rad, m = rad, door = 1.5) => {
    let b = null,
      bd = -1;
    for (let t = 0; t < 160; t++) {
      const x = r.r(R.x0, R.x1),
        z = r.r(R.z0, R.z1);
      if (!inside(R, x, z, m)) continue;
      let d = 9;
      for (const p of R.props) if (!p.hang) d = Math.min(d, Math.hypot(p.x - x, p.z - z) - rad - (p.rad || 0.5));
      for (const o of R.opens) if (o.pass) d = Math.min(d, Math.hypot(o.x - x, o.z - z) - o.hw - door);
      if (d > bd) {
        bd = d;
        b = [x, z];
      }
    }
    return bd > 0 ? b : null;
  };
  for (let t = 0; t < 12 && !R.props.length; t++) wall('shop', 1, { s: 1 });
  if (!R.props.length) {
    const p = spot(1.3, 1.4, 0.8) || spot(1.2, 1.25, 0.2);
    if (p) add('shop', p[0], p[1], Math.atan2(R.x - p[0], R.z - p[1]), { rad: 1.25 });
  }
  R.shop = R.props.find(p => p.k === 'shop');
  if (R.shop) {
    const p = R.shop;
    R.lights.push({
      x: p.x + Math.sin(p.yaw) * 0.42 - Math.cos(p.yaw) * 0.2,
      z: p.z + Math.cos(p.yaw) * 0.42 + Math.sin(p.yaw) * 0.2,
      y: p.y + 1.93,
      pt: 1,
      ux: 1,
      uz: 0,
      hl: 0.14,
      hw: 0.14,
      v: 1,
      L: [9, 8.2, 6.6],
    });
  }
  mapDesk(R, r, add, kept, H);
  wall('console', 4, { s: 1 });
  wall('rack', 4, { s: 1 });
  wall('locker', 2, { s: 1 });
  wall('cases', 2, { s: 1 });
  wall('crate', 4, { s: 1 });
  wall('guns', 1, { s: 1 });
  {
    const a = Math.atan2(R.ux, R.uz) + (r.p(0.5) ? Math.PI / 2 : 0);
    let o = null;
    for (let t = 0; t < 60 && !o; t++) {
      const x = r.r(R.x0, R.x1),
        z = r.r(R.z0, R.z1),
        row = [-1.8, -0.6, 0.6, 1.8].map(k => [x + Math.cos(a) * k, z - Math.sin(a) * k]);
      if (
        row.every(
          ([x, z]) =>
            inside(R, x, z, 1.9) &&
            !R.props.some(p => !p.hang && Math.hypot(p.x - x, p.z - z) < 1.1 + (p.rad || 0.5)) &&
            !R.opens.some(o => o.pass && Math.hypot(o.x - x, o.z - z) < 2.4 + o.hw),
        )
      )
        o = row;
    }
    for (const [x, z] of o || []) add('cot', x, z, a, { rad: 0.62 });
  }
  for (let t = 0, n = 0; t < 40 && n < 2; t++) {
    const x = r.r(R.x0, R.x1),
      z = r.r(R.z0, R.z1);
    if (
      !inside(R, x, z, 1.4) ||
      R.props.some(p => !p.hang && Math.hypot(p.x - x, p.z - z) < 1.1 + (p.rad || 0.5)) ||
      R.opens.some(o => o.pass && Math.hypot(o.x - x, o.z - z) < 1.9 + o.hw)
    )
      continue;
    add('probe', x, z, r() * 6.28, { rad: 0.45 });
    n++;
  }
  for (let t = 0, n = 0; t < 40 && n < 3; t++) {
    const x = r.r(R.x0, R.x1),
      z = r.r(R.z0, R.z1);
    if (
      !inside(R, x, z, 0.5) ||
      R.props.some(p => !p.hang && Math.hypot(p.x - x, p.z - z) < 0.7 + (p.rad || 0.5)) ||
      R.opens.some(o => o.pass && Math.hypot(o.x - x, o.z - z) < 1.3 + o.hw)
    )
      continue;
    add('worklamp', x, z, Math.atan2(R.x - x, R.z - z), { rad: 0.35 });
    const p = R.props[R.props.length - 1];
    R.lights.push({
      x: x + Math.sin(p.yaw) * 0.16,
      z: z + Math.cos(p.yaw) * 0.16,
      y: p.y + 1.74,
      pt: 1,
      ux: 1,
      uz: 0,
      hl: 0.14,
      hw: 0.14,
      v: 1,
      L: [21, 18, 13],
    });
    n++;
  }
  for (let t = 0; t < 4 && R.props.filter(p => p.k === 'console' || p.k === 'rack').length < 4; t++) {
    const p = spot(0.8, 1.3, 1.1);
    if (p) add('console', p[0], p[1], Math.atan2(R.x - p[0], R.z - p[1]) + (r.p(0.5) ? 0.5 : -0.4), { rad: 0.95 });
  }
  let up = R.props.some(p => p.k === 'board');
  for (let t = 0; t < 6 && !up; t++) {
    up = !!hang('board', 1.18, 2.1);
  }
  if (!up) {
    const p = spot(0.7, 0.75, 0.9) || spot(0.5, 0.5, 0.3);
    if (p) add('board', p[0], p[1], Math.atan2(R.x - p[0], R.z - p[1]), { v: 99, rad: 0.9, hang: 0 });
  }
  R.board = R.props.find(p => p.k === 'board');
  R.stations = R.props
    .filter(p => ['console', 'rack', 'probe', 'board'].includes(p.k))
    .map(p => {
      const nx = Math.sin(p.yaw),
        nz = Math.cos(p.yaw),
        d = { console: 0.92, rack: 0.74, probe: 0.72, board: 1.38 }[p.k];
      return {
        x: p.x + nx * d,
        z: p.z + nz * d,
        lx: p.x,
        lz: p.z,
        ly: p.y + { console: 1.0, rack: 1.35, probe: 1.25, board: p.v === 99 ? 1.7 : 0.55 }[p.k],
        yaw: Math.atan2(-nx, -nz),
        k: p.k,
      };
    })
    .filter(s => inside(R, s.x, s.z, 0.35));
}
