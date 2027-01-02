// Treads, rails and ladders.
import { M as MAT } from '../props.js';
import { HALF } from './outline.js';
import { height } from './districts.js';
import { DROP, spot } from './flights.js';

// ---- the carpentry. Boxes, and as few as will do
export const MET = [0.16, 0.16, 0.165],
  frame = (x, z, yaw, parts) => ({
    k: 'struct',
    x,
    z,
    y: 0,
    yaw,
    s: 1,
    parts,
    rad: 0,
    hang: 1,
    ...(parts.some(q => q.paper) ? { both: 1 } : {}),
  });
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
// In the yellow rooms nobody ever put up a railing. There is a short wall, papered like the rest, or there is nothing
const YEL = R => R.D === 'classic',
  THICK = 0.14,
  ON = 0.11, // where it comes to a wall it goes on a little, into it
  CAP = [0.7, 0.65, 0.46];
function parapet(p, x0, x1, y0, y1, z, d = THICK, sunk = 0.02, o = {}) {
  const L = x1 - x0,
    sh = (y1 - y0) / L,
    at = { x: (x0 + x1) / 2, z, ...(sh ? { sh } : {}), ...o },
    y = (y0 + y1) / 2;
  p.push(
    { ...at, y: y - sunk, w: L, h: 0.95 + sunk, d, m: MAT.paper, c: CAP, paper: 1, ...(sh ? {} : { big: 1 }) },
    { ...at, y: y + 0.95, w: L, h: 0.03, d: d + 0.03, m: MAT.paint, c: CAP },
  );
}
// one side of a stair, or of the hole it comes up through. out: which way is away from the hole
const side = (R, p, x0, x1, y0, y1, z, out = 0, posts = 1) =>
  YEL(R) ? parapet(p, x0, x1, y0, y1, z + out * 0.05, 0.1, y0 === y1 ? 0.02 : 0.3) : bar(p, x0, x1, y0, y1, z, posts);
// the paper is not chosen until the room is furnished
export function repaper(R) {
  for (const s of R.struct)
    for (const q of s.parts)
      if (q.paper) {
        q.m = R.wm;
        q.c = R.wall;
      }
}
function rungs(R, f, from, lo, up) {
  // no room for stairs: a hole, and a ladder up one side of it. Nothing that lives here will use it
  const c = f.dx,
    s = -f.dz,
    at = (a, b) => [f.x + f.dx * a - f.dz * b, f.z + f.dz * a + f.dx * b],
    yaw = Math.atan2(-f.dz, f.dx),
    hole = {
      x: f.x,
      z: f.z,
      c,
      s,
      hx: DROP,
      hz: DROP,
      up,
      dn: lo,
      y1: f.y1,
      y0: f.y0 + height(f.low),
      top: f.y1 + height(f.up),
      flight: 1,
    },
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
  R.foot.push({
    x: f.x,
    z: f.z,
    ux: f.dx,
    uz: f.dz,
    hx: DROP + 1,
    hz: DROP + 0.35,
    y0: f.y0 - 0.2,
    y1: f.y1 + 1.5,
    well: 1,
  });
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
    for (const g of [-1, 1]) side(R, p, YEL(R) ? -DROP - 0.13 : -DROP, DROP, f.y1, f.y1, g * w, g);
    // the ladder comes up through the floor, wide enough to step off between its two sides
    for (const g of [-1, 1]) {
      const C = [0.42, 0.43, 0.42];
      p.push(
        { x: DROP - 0.02, y: f.y1, z: g * 0.36, w: 0.035, h: 1.1, d: 0.035, m: MAT.metal, c: C },
        { x: DROP + 0.12, y: f.y1 + 1.08, z: g * 0.36, w: 0.3, h: 0.035, d: 0.035, m: MAT.metal, c: C },
        { x: DROP + 0.25, y: f.y1, z: g * 0.36, w: 0.035, h: 1.1, d: 0.035, m: MAT.metal, c: C },
      );
    }
    side(R, q, -DROP, DROP, f.y1, f.y1, -w, -1, 0);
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
const LIPS = 0.1, // how thin the floor is where the slope meets it
  SLAB = 0.14; // how thick a ramp is
// is a side of the hole above right beside this piece of the way up?
function along([a, b, c, d], x, z, ux, uz, L) {
  const l = Math.hypot(c - a, d - b),
    t = q => (q[0] - x) * ux + (q[1] - z) * uz;
  return (
    Math.abs((c - a) * uz - (d - b) * ux) < 0.05 * l &&
    Math.abs((a - x) * uz - (b - z) * ux) < 0.2 &&
    Math.max(t([a, b]), t([c, d])) > L * 0.5 &&
    Math.min(t([a, b]), t([c, d])) < L * 0.9
  );
}
// where a short wall comes to another, both are cut on the line half way between them. (ux, uz) is the way this one sets off from there. null: it ends by itself
function bevel(all, x, y, z, ux, uz) {
  for (const [a, h, b, c, k, d] of all)
    for (const [q, w, r, vx, vz] of [
      [a, h, b, c - a, d - b],
      [c, k, d, a - c, b - d],
    ]) {
      if (Math.abs(q - x) > 0.01 || Math.abs(r - z) > 0.01 || Math.abs(w - y) > 0.05) continue;
      const l = Math.hypot(vx, vz),
        dot = (vx * ux + vz * uz) / l;
      if (dot > 0.99) continue; // this one
      const n = (vz * ux - vx * uz) / l; // how far round to the side it goes
      return Math.abs(n) < 0.05 ? 0 : Math.max(-1.5, Math.min(1.5, (1 + dot) / n));
    }
  return null;
}
// a rail from one point to another, and what stops you walking through it.
// how: 0 stands on what it stands on. 2 goes down to the floor as well. 3 is over somebody's head. Otherwise it goes down as long as there is no room to walk under
function rail(R, f, p, [x0, y0, z0, x1, y1, z1, how = 1], all, lid) {
  const L = Math.hypot(x1 - x0, z1 - z0),
    ux = (x1 - x0) / L,
    uz = (z1 - z0) / L,
    sl = (y1 - y0) / L,
    at = t => [x0 + ux * t, z0 + uz * t];
  if (lid.solid) solid(f, p, [x0, y0, z0, x1, y1, z1, how], all, lid, lid.split ? -1 : 0);
  else metal(f, p, x0, y0, z0, x1, y1, z1, L, sl, Math.atan2(-uz, ux), at);
  const m = Math.ceil(L / 0.6),
    X = f.dx * ux - f.dz * uz,
    Z = f.dz * ux + f.dx * uz;
  for (let i = 0; i < m; i++) {
    const a = y0 + (sl * L * i) / m,
      b = y0 + (sl * L * (i + 1)) / m,
      u = Math.min(a, b) - (how ? (how === 3 ? 0.3 : 0.45) : 0),
      [x, z] = spot(f, ...at((L * (i + 0.5)) / m));
    R.block.push([
      x,
      z,
      X,
      -Z,
      L / m / 2,
      0.03,
      f.y0 + (how === 2 || (how === 1 && u < 1.65) ? 0 : u),
      f.y0 + Math.max(a, b) + 0.9,
    ]);
  }
}
// The same as a short wall. half: what stands up through the floor above is in the light of that floor, so that room makes it (1), and this one stops where it begins (-1). 0 is all of it
function solid(f, p, [x0, y0, z0, x1, y1, z1, how = 1], all, lid, half) {
  const L = Math.hypot(x1 - x0, z1 - z0),
    ux = (x1 - x0) / L,
    uz = (z1 - z0) / L,
    sl = (y1 - y0) / L,
    over = sl > 0 ? Math.max(0, Math.min(L, (lid.H - 0.98 - y0) / sl)) : y0 > lid.H - 0.5 ? 0 : L;
  // up there the side of the hole may be there already
  const spare = sl > 0 && lid.some(g => along(g, x0, z0, ux, uz, L)),
    s = half > 0 ? over : 0,
    e = half < 0 || spare ? over : L;
  if (e - s < 0.05 || (half > 0 && spare)) return;
  const a = s ? 0 : bevel(all, x0, y0, z0, ux, uz),
    b = e < L ? 0 : bevel(all, x1, y1, z1, -ux, -uz),
    u = s - (a === null && !sl ? 0.03 : 0),
    v = e + (b === null && !sl ? 0.03 : 0),
    m = (u + v) / 2;
  parapet(p, 0, v - u, f.y0 + y0 + sl * u, f.y0 + y0 + sl * v, z0 + uz * m, 0.1, sl ? 0.3 : how ? 0.17 : 0.02, {
    x: x0 + ux * m,
    yaw: Math.atan2(-uz, ux),
    ...(a ? { m0: a } : {}),
    ...(b ? { m1: b } : {}),
  });
}
function metal(f, p, x0, y0, z0, x1, y1, z1, L, sl, yaw, at) {
  for (const h of [0.95, 0.48]) {
    const t = h > 0.9 ? 0.05 : 0.025;
    p.push({
      x: (x0 + x1) / 2,
      y: f.y0 + (y0 + y1) / 2 + h,
      z: (z0 + z1) / 2,
      w: L + (sl ? 0 : 0.03),
      h: t,
      d: t,
      yaw,
      m: MAT.metal,
      c: MET,
      sh: sl,
    });
  }
  const n = Math.max(1, Math.round(L / 1.4));
  for (let i = L < 0.5 ? 1 : 0; i <= n; i++) {
    const [x, z] = at((L * i) / n);
    p.push({ x, y: f.y0 + y0 + (sl * L * i) / n, z, w: 0.035, h: 0.95, d: 0.035, yaw, m: MAT.metal, c: MET });
  }
}
// where it comes out above, and everything that room has to know
function hatch(R, f, lo, up, from) {
  const W = f.W,
    [a0, a1, b0, b1] = W.hole,
    [hx, hz] = spot(f, (a0 + a1) / 2, (b0 + b1) / 2),
    way = (f.on && W.join ? [...W.join, ...W.way.slice(1)] : W.way).map(([x, y, z]) => {
      const [X, Z] = spot(f, x, z);
      return [X, f.y0 + y, Z];
    }),
    out = way[way.length - 1],
    [ox, oz] = [f.dx * W.out[0] - f.dz * W.out[1], f.dz * W.out[0] + f.dx * W.out[1]],
    hole = {
      x: hx,
      z: hz,
      c: f.dx,
      s: -f.dz,
      hx: (a1 - a0) / 2,
      hz: (b1 - b0) / 2,
      up,
      dn: lo,
      y1: f.y1,
      y0: from ? R.c0 : f.y0 + height(f.low),
      top: f.y1 + height(f.up),
      flight: 1,
      shape: W.shape,
      way,
    };
  const o = {
    id: 'w' + lo + '~' + up,
    base: f.y1,
    x: out[0] - ox * 0.5,
    z: out[2] - oz * 0.5,
    ux: -oz,
    uz: ox,
    hw: 0.5,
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
  return hole;
}
const rect = (R, f, [a, b, c, d], m, y0, y1) => {
  const [x, z] = spot(f, (a + b) / 2, (c + d) / 2);
  R.foot.push({ x, z, ux: f.dx, uz: f.dz, hx: (b - a) / 2 + m, hz: (d - c) / 2 + m, y0, y1, well: 1 });
};
// more: another one sets off from the head of this one
export function climb(R, f, from, lo, up, more) {
  if (!f.W) return rungs(R, f, from, lo, up);
  const W = f.W,
    H = f.y1 - f.y0,
    c = f.dx,
    s = -f.dz,
    yaw = Math.atan2(-f.dz, f.dx),
    hole = hatch(R, f, lo, up, from),
    p = [],
    // over a straight one your head gets to the ceiling well before the hole in the floor above begins. So the ceiling is cut back over the lower steps, and slopes up to meet it
    x0 = W.cut ? Math.max(0.12, ((hole.y0 - f.y0 - 2.02) * W.run) / H) : 9,
    lay = (x, z, hx, hz, y0, y1) => R.block.push([...spot(f, x, z), c, s, hx, hz, y0, y1, 3]);
  hole.lip = W.cut ? x0 < W.cut - 0.05 : false;
  if (!from) {
    R.holes.push(hole);
    const round = [...W.guard, ...(more ? [] : W.shut || [])].map(([a, b, d, e]) => [a, H, b, d, H, e, 0]);
    for (const q of round) rail(R, f, p, q, round, Object.assign([], { H, solid: YEL(R) }));
    if (YEL(R))
      for (const q of [...W.rails, ...(W.stop && !more ? [W.stop] : [])])
        solid(f, p, q, W.rails, Object.assign([...W.guard], { H }), 1);
    R.struct.push({ ...frame(f.x, f.z, yaw, p), both: 1 });
    lay((W.hole[0] + W.hole[1]) / 2, (W.hole[2] + W.hole[3]) / 2, hole.hx, hole.hz, f.y1, f.y1 + 1.5);
    rect(R, f, W.high, 0.3, f.y1 - 0.3, f.y1 + 2);
    return;
  }
  const [m, cc] = tread(R);
  for (const q of W.steps)
    p.push({
      x: q.x,
      y: f.y0 + q.y - q.h,
      z: q.z,
      w: q.w,
      h: q.h,
      d: q.d,
      m,
      c: cc,
      deck: 1,
      ...(q.flat ? { big: 1 } : {}),
    });
  for (const q of W.slopes) {
    const L = q.x1 - q.x0,
      sl = (q.y1 - q.y0) / L,
      z = (q.z0 + q.z1) / 2,
      d = q.z1 - q.z0,
      up = sl > 0;
    p.push({ x: (q.x0 + q.x1) / 2, y: f.y0 + (q.y0 + q.y1) / 2 - SLAB, z, w: L, h: SLAB, d, sh: sl, m, c: cc, big: 1 });
    for (let x = q.x0 + 0.35; x < q.x1 - 0.1; x += 0.6)
      p.push({
        x,
        y: f.y0 + q.y0 + sl * (x - q.x0) - 0.004,
        z,
        w: 0.028,
        h: 0.014,
        d: d - 0.16,
        sh: sl,
        m: MAT.metal,
        c: [0.3, 0.29, 0.27],
      });
    // what light, and the top of your head, run into
    const n = Math.ceil(L / 0.45);
    for (let i = 0; i < n; i++) {
      const a = q.y0 + (sl * L * i) / n,
        b = q.y0 + (sl * L * (i + 1)) / n,
        top = Math.min(a, b) - 0.03;
      if (top > 0.02)
        p.push({
          x: q.x0 + (L * (i + 0.5)) / n,
          y: f.y0 + Math.max(0, top - SLAB),
          z,
          w: L / n,
          h: Math.min(SLAB, top),
          d,
          m,
          c: cc,
          deck: 1,
          ghost: 1,
        });
    }
    // measured from the top, so that it is over when you get there
    const [x, z2] = spot(f, 0, 0);
    R.ramps.push({
      x,
      z: z2,
      c,
      s,
      x0: up ? q.x1 : q.x0,
      x1: up ? q.x0 : q.x1,
      y0: f.y0 + Math.max(q.y0, q.y1),
      y1: f.y0 + Math.min(q.y0, q.y1),
      z0: q.z0,
      z1: q.z1,
    });
  }
  for (const [a, y, b, d, v, e] of W.strings) {
    const L = Math.hypot(d - a, e - b);
    p.push({
      x: (a + d) / 2,
      y: f.y0 + (y + v) / 2 - 0.14,
      z: (b + e) / 2,
      w: L,
      h: 0.2,
      d: 0.05,
      yaw: Math.atan2(b - e, d - a),
      m: MAT.metal,
      c: MET,
      sh: (v - y) / L,
    });
  }
  for (const [x, z, h] of W.posts) p.push({ x, y: f.y0, z, w: 0.07, h, d: 0.07, m: MAT.metal, c: MET });
  const split = f.up.F.kind === 'classic',
    lid = Object.assign([...W.guard], { H, split, solid: split || YEL(R) });
  for (const q of W.rails) rail(R, f, p, q, W.rails, lid);
  // the room above has drawn this one. Here it only has to stop you
  if (W.shut && !more)
    for (const [a, b, d, e] of W.shut)
      rail(R, f, p, [a, H, b, d, H, e, 0], [], Object.assign([], { H, split: true, solid: true }));
  if (W.coil) {
    const q = W.coil,
      r0 = 0.05,
      r1 = q.r,
      b = (r1 - r0) / 2,
      rm = (r0 + r1) / 2;
    if (!f.on) rail(R, f, p, W.back, W.rails, lid);
    if (!more) rail(R, f, p, W.stop, W.rails, lid);
    const wedge = (t, da, y) => {
      const g = (q.a0 + t) * W.m,
        k = Math.tan(da / 2),
        o = { x: Math.cos(g) * rm, z: Math.sin(g) * rm, yaw: Math.PI / 2 - g, m, c: cc };
      p.push({ ...o, y: f.y0 + y - 0.05, w: rm * k * 2, h: 0.05, d: b * 2, m0: -k, m1: k, fan: 1 });
      // what light and heads run into: two boxes that stay inside it
      for (const [u, v] of [
        [0.3, 0.62],
        [0.62, 1],
      ]) {
        const a = r1 * u,
          e = r1 * v * 0.99,
          n = (a + e) / 2;
        p.push({
          x: Math.cos(g) * n,
          z: Math.sin(g) * n,
          yaw: o.yaw,
          y: f.y0 + y - 0.055,
          w: a * k * 2,
          h: 0.05,
          d: e - a,
          m,
          c: cc,
          deck: 1,
          ghost: 1,
        });
      }
    };
    for (let i = 0; i < q.n; i++) wedge((i + 0.5) * q.da, q.da * 1.03, (i + 1) * q.rs);
    for (let i = 0; i < 4; i++) wedge(q.A + ((i + 0.5) * (q.end - q.A)) / 4, ((q.end - q.A) / 4) * 1.01, H - 0.002);
    p.push({ x: 0, y: f.y0, z: 0, w: 0.1, h: H + (more ? 0 : 1), d: 0.1, cyl: 1, m: MAT.metal, c: MET, ghost: 0 });
    const [x, z] = spot(f, 0, 0);
    R.block.push([x, z, c, s, 0.045, 0.045, f.y0, f.y1 + 1]);
    (R.coils ||= []).push({ ...q, x, z, c, s, m: W.m, y: f.y0 });
  }
  R.struct.push({ ...frame(f.x, f.z, yaw, p), both: 1 });
  if (hole.lip) {
    const [x, z] = spot(f, (x0 + W.cut) / 2, 0);
    (R.slots ||= []).push({ x, z, c, s, hx: (W.cut - x0) / 2, hz: hole.hz, y0: R.c0, y1: f.y1 - LIPS });
  }
  R.gaps.push(hole);
  const a = hole.way[0],
    b = hole.way[hole.way.length - 1];
  R.stairs.push({ foot: { x: a[0], z: a[2] }, top: { x: b[0], z: b[2] }, y: f.y1, well: 1 });
  rect(R, f, W.low, 0.3, f.y0 - 0.2, f.y1 + 1);
  const [u, v, e, g] = W.body;
  lay((u + v) / 2 + 0.1, (e + g) / 2, (v - u) / 2 - 0.1, (g - e) / 2, f.y0, f.y0 + 1.5);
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
      side(R, p, 0.06, run - 0.1, base + H, base + rs, g * (w - 0.03));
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
      side(R, p, 0.06, run, base, base, g * (w + 0.04), g);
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
// Where this edge of a drop ends, and another begins, both are cut on the one line half way between them: how far along that goes for every metre across.
// null if nothing begins there. (x, z) is the end of it, and g which end
function slant(e, o, rim, g) {
  const [x, z] = [e.ax + e.ux * (g ? o.s1 : o.s0), e.az + e.uz * (g ? o.s1 : o.s0)],
    s = g ? -1 : 1;
  for (const r of rim) {
    if (Math.hypot(r.x - o.o.x, r.z - o.o.z) < 0.05) continue; // this one
    for (const k of [-1, 1]) {
      if (Math.hypot(r.x + r.ux * r.hw * k - x, r.z + r.uz * r.hw * k - z) > 0.08) continue;
      const dx = e.ux * s - r.ux * k,
        dz = e.uz * s - r.uz * k,
        a = dx * e.ux + dz * e.uz,
        b = dx * e.nx + dz * e.nz;
      return Math.abs(b) < 0.02 ? 0 : Math.max(-1.5, Math.min(1.5, a / b));
    }
  }
  return null;
}
// rim: every edge there is round the whole of the drop, whoever's piece of it that is
export function banister(R, e, o, rim) {
  const p = [],
    y = o.o.yf;
  if (YEL(R)) {
    const a = slant(e, o, rim, 0),
      b = slant(e, o, rim, 1),
      x0 = o.s0 - (a === null ? ON : 0),
      x1 = o.s1 + (b === null ? ON : 0),
      cut = { ly: o.o.bare ? y + 0.05 : y + 1.1, ...(a ? { m0: a } : {}), ...(b ? { m1: b } : {}) };
    if (!o.o.bare) parapet(p, x0, x1, y, y, 0, THICK, 0, cut);
    // and the edge of the floor, which is there either way
    p.push({
      x: (x0 + x1) / 2,
      y: y - 0.37, // a little past the ceiling underneath. Level with it the two would be in the same place, and short of it there is a gap
      z: 0,
      w: x1 - x0,
      h: o.o.bare ? 0.372 : 0.37,
      d: o.o.bare ? 0.08 : THICK,
      m: MAT.paint,
      c: CAP,
      ...cut,
    });
    R.struct.push({ ...frame(e.ax, e.az, Math.atan2(e.nx, e.nz), p), both: 1 });
    return;
  }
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
