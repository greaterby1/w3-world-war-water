// Treads, rails and ladders.
import { M as MAT } from '../props.js';
import { HALF } from './outline.js';
import { height } from './districts.js';
import { DROP, WIDE } from './flights.js';

// ---- the carpentry. Boxes, and as few as will do
export const MET = [0.16, 0.16, 0.165],
  frame = (x, z, yaw, parts) => ({ k: 'struct', x, z, y: 0, yaw, s: 1, parts, rad: 0, hang: 1 });
const TREAD = {
    hotel: [MAT.wood, [0.36, 0.24, 0.16]],
    home: [MAT.wood, [0.42, 0.32, 0.21]],
    market: [MAT.lino, [0.5, 0.5, 0.46]],
    hood: [MAT.wood, [0.42, 0.32, 0.21]],
  },
  tread = R => TREAD[R.D] || [MAT.concrete, [0.42, 0.42, 0.4]];
const bar = (p, x0, x1, y0, y1, z, posts = 1) => {
  const L = x1 - x0,
    sl = (y1 - y0) / L;
  for (const h of [0.95, 0.48])
    p.push({
      x: (x0 + x1) / 2,
      y: (y0 + y1) / 2 + h,
      z,
      w: L,
      h: h > 0.9 ? 0.05 : 0.025,
      d: h > 0.9 ? 0.05 : 0.025,
      m: MAT.metal,
      c: MET,
      sh: sl,
    });
  const n = posts ? Math.max(1, Math.round(L / 1.5)) : 0;
  if (n)
    for (let i = 0; i <= n; i++)
      p.push({ x: x0 + (L * i) / n, y: y0 + (sl * L * i) / n, z, w: 0.035, h: 0.95, d: 0.035, m: MAT.metal, c: MET });
};
function rungs(R, f, from, lo, up) {
  // no room for stairs: a hole, and a ladder up one side of it. Nothing that lives here will use it
  const c = f.dx,
    s = -f.dz,
    at = (a, b) => [f.x + f.dx * a - f.dz * b, f.z + f.dz * a + f.dx * b],
    yaw = Math.atan2(-f.dz, f.dx),
    hole = { x: f.x, z: f.z, c, s, hx: DROP, hz: DROP, up, dn: lo, y1: f.y1, y0: f.y0 + height(f.low), flight: 1 },
    [hx, hz] = at(DROP, 0),
    [ox, oz] = at(DROP + 0.5, 0),
    o = {
      id: 'w' + lo + '~' + up,
      base: f.y1,
      x: hx,
      z: hz,
      ux: -f.dz,
      uz: f.dx,
      hw: DROP,
      yf: f.y1,
      y0: f.y1,
      y1: f.y1 + 2,
      h: 2,
      kind: 'well',
      pass: 1,
      glass: 0,
      leaf: 0,
      hinge: 1,
      ajar: 0,
      a: lo,
      b: up,
      stair: 1,
      ladder: 1,
      well: hole,
    };
  R.opens.push(o);
  R.wells.push(o);
  hole.way = [
    [f.x, f.y0, f.z],
    [hx, f.y1, hz],
    [ox, f.y1, oz],
  ];
  R.foot.push({ x: f.x, z: f.z, ux: f.dx, uz: f.dz, hx: DROP + 0.75, hz: DROP + 0.3, y0: f.y0 - 0.2, y1: f.y1 + 1.5 });
  if (from) {
    hole.y0 = R.c0;
    const L = f.y1 - f.y0,
      p = [],
      C = [0.42, 0.43, 0.42];
    for (const z of [-0.21, 0.21])
      p.push({ x: DROP - 0.05, y: f.y0, z, w: 0.035, h: L - 0.01, d: 0.035, m: MAT.metal, c: C, ghost: 0 });
    for (let y = 0.3; y < L - 0.1; y += 0.3)
      p.push({ x: DROP - 0.05, y: f.y0 + y, z: 0, w: 0.022, h: 0.022, d: 0.42, m: MAT.metal, c: C });
    R.struct.push(frame(f.x, f.z, yaw, p));
    R.gaps.push(hole);
    const [x, z] = at(DROP - 0.05, 0);
    R.ladders.push({ x, z, ux: -f.dz, uz: f.dx, nx: -f.dx, nz: -f.dz, y0: f.y0, y1: f.y1, thru: 1 });
  } else {
    R.holes.push(hole);
    const p = [],
      q = [],
      w = DROP + 0.03;
    for (const g of [-1, 1]) bar(p, -DROP, DROP, f.y1, f.y1, g * w);
    bar(q, -DROP, DROP, f.y1, f.y1, -w, 0);
    R.struct.push(frame(f.x, f.z, yaw, p), frame(f.x, f.z, yaw + Math.PI / 2, q));
    const box = (a, b, w, d, only) => {
      const [x, z] = at(a, b);
      R.block.push([x, z, c, s, w / 2, d / 2, f.y1, f.y1 + 0.95, ...(only ? [3] : [])]);
    };
    box(0, -w, DROP * 2, 0.06);
    box(0, w, DROP * 2, 0.06);
    box(-w, 0, 0.06, DROP * 2);
    box(0, 0, DROP * 2, DROP * 2, 1);
  }
}
const LIPS = 0.1; // how thin the floor is where the slope meets it
export function climb(R, f, from, lo, up) {
  if (f.turn) return rungs(R, f, from, lo, up); // local x runs up the stairs
  const yaw = Math.atan2(-f.dz, f.dx),
    c = f.dx,
    s = -f.dz,
    at = i => [f.x + f.dx * i, f.z + f.dz * i],
    H = f.y1 - f.y0,
    half = (f.run - f.cut) / 2,
    [hx, hz] = at(f.cut + half),
    hole = {
      x: hx,
      z: hz,
      c,
      s,
      hx: half,
      hz: WIDE + 0.04,
      up,
      dn: lo,
      y1: f.y1,
      y0: f.y0 + height(f.low),
      head: { x: f.x + f.dx * f.run, z: f.z + f.dz * f.run, dx: f.dx, dz: f.dz },
      flight: 1,
      way: [[...at(-0.5)], [...at(0)], [...at(f.run)], [...at(f.run + 0.5)]].map(([x, z], i) => [
        x,
        i < 2 ? f.y0 : f.y1,
        z,
      ]),
    };
  const o = {
    id: 'w' + lo + '~' + up,
    base: f.y1,
    x: hole.head.x,
    z: hole.head.z,
    ux: -f.dz,
    uz: f.dx,
    hw: WIDE,
    yf: f.y1,
    y0: f.y1,
    y1: f.y1 + 2,
    h: 2,
    kind: 'well',
    pass: 1,
    glass: 0,
    leaf: 0,
    hinge: 1,
    ajar: 0,
    a: lo,
    b: up,
    stair: 1,
    well: hole,
  };
  R.opens.push(o);
  R.wells.push(o);
  const [mx, mz] = at(f.run / 2);
  if (from) {
    const n = Math.round(H / 0.19),
      rs = H / n,
      tr = f.run / n,
      [m, cc] = tread(R),
      p = [];
    hole.y0 = R.c0;
    for (let i = 0; i < n; i++)
      p.push({ x: (i + 0.5) * tr, y: f.y0 + i * rs, z: 0, w: tr, h: rs, d: WIDE * 2 - 0.06, m, c: cc, deck: 1 });
    for (const g of [-1, 1]) {
      p.push({
        x: f.run / 2,
        y: f.y0 + H / 2 - 0.14,
        z: g * (WIDE - 0.02),
        w: f.run,
        h: 0.2,
        d: 0.05,
        m: MAT.metal,
        c: MET,
        sh: H / f.run,
      });
      bar(p, 0.1, f.run - 0.04, f.y0 + rs, f.y1, g * (WIDE - 0.03));
    }
    R.struct.push(frame(f.x, f.z, yaw, p));
    // your head gets to the ceiling well before the hole in the floor above begins. So the ceiling is cut back over the lower steps, and slopes up to meet it
    const c0 = R.c0 - f.y0,
      x0 = Math.max(0.12, ((c0 - 2.02) * f.run) / H);
    if ((hole.lip = x0 < f.cut - 0.05)) {
      const m = (x0 + f.cut) / 2,
        [sx, sz] = at(m);
      (R.slots ||= []).push({ x: sx, z: sz, c, s, hx: (f.cut - x0) / 2, hz: hole.hz, y0: R.c0, y1: f.y1 - LIPS });
    }
    R.gaps.push(hole);
    const [fx, fz] = at(-0.45),
      [tx, tz] = at(f.run + 0.3);
    R.stairs.push({ foot: { x: fx, z: fz }, top: { x: tx, z: tz }, y: f.y1 });
    R.foot.push({
      x: mx,
      z: mz,
      ux: f.dx,
      uz: f.dz,
      hx: f.run / 2 + 0.8,
      hz: WIDE + 0.35,
      y0: f.y0 - 0.2,
      y1: f.y1 + 1,
    });
    const [bx, bz] = at(f.run / 2 + 0.3);
    R.block.push([bx, bz, c, s, f.run / 2 - 0.3, WIDE, f.y0, f.y0 + 1.5, 3]);
    for (const g of [-1, 1])
      for (let i = 0; i < 6; i++) {
        const L = f.run - 0.7,
          a = 0.35 + (L * i) / 6,
          w = a + L / 6,
          u = f.y0 + (H * a) / f.run - 0.45,
          [qx, qz] = at((a + w) / 2);
        R.block.push([
          qx - f.dz * g * (WIDE + 0.02),
          qz + f.dx * g * (WIDE + 0.02),
          c,
          s,
          L / 12,
          0.03,
          u - f.y0 < 1.65 ? f.y0 : u,
          f.y0 + (H * w) / f.run + 0.9,
        ]);
      }
  } // you can walk under the high end of it
  else {
    hole.lip = Math.max(0.12, ((height(f.low) - 2.02) * f.run) / H) < f.cut - 0.05;
    R.holes.push(hole);
    const p = [],
      a = -half,
      b = half;
    for (const g of [-1, 1]) bar(p, a, b, f.y1, f.y1, g * (hole.hz + 0.03));
    const q = [];
    bar(q, -hole.hz, hole.hz, f.y1, f.y1, 0, 0);
    R.struct.push(
      frame(hx, hz, yaw, p),
      frame(f.x + f.dx * (f.cut - 0.03), f.z + f.dz * (f.cut - 0.03), yaw + Math.PI / 2, q),
    );
    for (const g of [-1, 1])
      R.block.push([
        hx - f.dz * g * (hole.hz + 0.04),
        hz + f.dx * g * (hole.hz + 0.04),
        c,
        s,
        half,
        0.04,
        f.y1,
        f.y1 + 0.95,
      ]);
    const [ex, ez] = at(f.cut - 0.04);
    R.block.push([ex, ez, c, s, 0.04, hole.hz, f.y1, f.y1 + 0.95]);
    R.block.push([hx, hz, c, s, half, hole.hz, f.y1, f.y1 + 1.5, 3]);
    const [gx, gz] = at(f.cut + half + 0.4);
    R.foot.push({ x: gx, z: gz, ux: f.dx, uz: f.dz, hx: half + 0.6, hz: hole.hz + 0.3, y0: f.y1 - 0.3, y1: f.y1 + 2 });
  }
}
export function few(R, s, base) {
  // the short ones, between two levels of the same floor
  const run = s.half ? 1.5 : 3,
    H = s.half ? HALF / 2 : HALF,
    n = Math.round(H / 0.165),
    rs = H / n,
    tr = run / n,
    w = s.w,
    [m, c] = tread(R),
    p = [],
    yaw = Math.atan2(-s.dz, s.dx),
    cc = s.dx,
    ss = -s.dz,
    x = s.x + (s.dx * run) / 2,
    z = s.z + (s.dz * run) / 2; // local x goes away from the doorway
  for (let i = 0; i < n; i++) {
    const lo = s.up > 0 ? base : base - H - 0.12,
      top = s.up > 0 ? base + H - i * rs : base - H + i * rs,
      y = Math.max(lo, top - rs);
    p.push({ x: (i + 0.5) * tr, y, z: 0, w: tr, h: top - y, d: w * 2, m, c, deck: 1 });
    if (y - lo > 0.03) p.push({ x: (i + 0.5) * tr, y: lo, z: 0, w: tr, h: y - lo, d: w * 2 - 0.03, m, c });
  } /* a step, and what it stands on: in one piece the light on it smears */
  // meeting the wall at an angle leaves a corner between the first step and the doorway. It belongs to the doorway
  const back = 2 * Math.max(0, (s.x - s.mx) * s.dx + (s.z - s.mz) * s.dz),
    wedge = back > 0.11;
  if (wedge)
    p.push({
      x: -back / 2,
      y: (s.up > 0 ? base + H : base - H) - 0.13,
      z: 0,
      w: back,
      h: 0.126,
      d: w * 2,
      m,
      c,
      deck: 1,
    });
  if (s.up > 0) {
    for (const g of [-1, 1]) {
      bar(p, 0.06, run - 0.1, base + H, base + rs, g * (w - 0.03));
      R.block.push([x - s.dz * g * w, z + s.dx * g * w, cc, ss, run / 2 - 0.2, 0.03, base, base + H + 0.8]);
    }
    R.stairs.push({
      foot: { x: s.x + s.dx * (run + 0.35), z: s.z + s.dz * (run + 0.35) },
      top: { x: s.x - s.dx * 0.3, z: s.z - s.dz * 0.3 },
      y: base + H,
    });
  } else {
    if (wedge)
      (R.dips ||= []).push({
        x: s.x - (s.dx * back) / 2,
        z: s.z - (s.dz * back) / 2,
        c: cc,
        s: ss,
        hx: back / 2 + 0.03,
        hz: w,
        y: base - H,
        n: 0,
        rs,
        tr,
      });
    const q = wedge ? back / 2 : 0;
    R.holes.push({
      x: x - s.dx * q,
      z: z - s.dz * q,
      c: cc,
      s: ss,
      hx: run / 2 + q,
      hz: w,
      y1: base,
      y0: base - H - 0.1,
      dip: 1,
      skip: 1,
    });
    (R.dips ||= []).push({ x, z, c: cc, s: ss, hx: run / 2 + 0.02, hz: w, y: base - H, n, rs, tr });
    for (const g of [-1, 1]) {
      bar(p, 0.06, run, base, base, g * (w + 0.04));
      R.block.push([x - s.dz * g * (w + 0.05), z + s.dx * g * (w + 0.05), cc, ss, run / 2, 0.04, base, base + 0.95]);
    }
  }
  R.struct.push(frame(s.x, s.z, yaw, p));
  R.foot.push({
    x: s.x + s.dx * (run / 2 + 0.3),
    z: s.z + s.dz * (run / 2 + 0.3),
    ux: s.dx,
    uz: s.dz,
    hx: run / 2 + 0.7,
    hz: w + 0.3,
    y0: base - H - 0.2,
    y1: base + H + 2,
  });
}
export function banister(R, e, o) {
  const p = [],
    y = o.o.yf;
  bar(p, o.s0 + 0.03, o.s1 - 0.03, y, y, 0.05);
  p.push({
    x: (o.s0 + o.s1) / 2,
    y: y - 0.02,
    z: 0.03,
    w: o.s1 - o.s0,
    h: 0.1,
    d: 0.06,
    m: MAT.concrete,
    c: [0.4, 0.4, 0.385],
  });
  R.struct.push(frame(e.ax, e.az, Math.atan2(e.nx, e.nz), p));
}
export function lip(R, e, o) {
  R.struct.push(
    frame(e.ax, e.az, Math.atan2(e.nx, e.nz), [
      {
        x: (o.s0 + o.s1) / 2,
        y: o.o.yf,
        z: 0.16,
        w: o.s1 - o.s0,
        h: 0.012,
        d: 0.24,
        m: MAT.metal,
        c: [0.62, 0.46, 0.06],
      },
    ]),
  );
  (R.brink ||= []).push(o.o);
}
// a painted line, and nothing else
