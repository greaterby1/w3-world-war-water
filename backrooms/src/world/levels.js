// Floors that do not stay where they are. A piece of the floor lower than the rest, a piece higher than the rest, and corridors that sink or climb and come back again.
// All of it is inside one room and decided after the doors and the stairs are, so no two rooms ever have to agree about it. If there is no room for it the floor is flat.
import { rng, hash } from '../core/rng.js';
import { TUNE } from './tune.js';
import { M } from './props.js';

const RISE = 0.17,
  TREAD = 0.3,
  HEAD = 2.02;
const HOW = {
  classic: [0.5, 0.5],
  office: [0.34, 0.45],
  hotel: [0.6, 0.7],
  blank: [0.4, 0.55],
  shaft: [0.3, 0.5],
  archive: [0.25, 0.3],
  home: [0.25, 0.5],
  warren: [0.3, 0.5],
  basement: [0.4, 0.6],
}; // how often, and how often it is down and not up
const dist = (K, x, z) => {
  const a = (x - K.x) * K.c - (z - K.z) * K.s,
    b = (x - K.x) * K.s + (z - K.z) * K.c;
  return Math.hypot(Math.max(0, Math.abs(a) - K.hx), Math.max(0, Math.abs(b) - K.hz));
};
const at = (K, a, b) => [K.x + a * K.c + b * K.s, K.z - a * K.s + b * K.c];
const wallTo = (K, e) =>
  Math.min(
    ...[
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ].map(([a, b]) => {
      const [x, z] = at(K, a * K.hx, b * K.hz);
      return (x - e.ax) * e.nx + (z - e.az) * e.nz;
    }),
  );
const doorsOff = (R, K, m) =>
  R.opens.every(o => {
    if (o.kind === 'rail' || o.kind === 'glass') return true;
    for (let i = -4; i <= 4; i++)
      if (dist(K, o.x + (o.ux * o.hw * i) / 4, o.z + (o.uz * o.hw * i) / 4) < m) return false;
    return true;
  });
const footOff = (R, K, m) =>
  R.foot.every(f => {
    for (let i = -3; i <= 3; i++)
      for (let j = -2; j <= 2; j++)
        if (
          dist(
            K,
            f.x + (f.ux * f.hx * i) / 3 - (f.uz * f.hz * j) / 2,
            f.z + (f.uz * f.hx * i) / 3 + (f.ux * f.hz * j) / 2,
          ) < m
        )
          return false;
    const [a, b] = [(K.x - f.x) * f.ux + (K.z - f.z) * f.uz, -(K.x - f.x) * f.uz + (K.z - f.z) * f.ux];
    return Math.abs(a) > f.hx + m || Math.abs(b) > f.hz + m;
  });
const rail = (R, K, a, b, hx, hz, y0, y1) => {
  const [x, z] = at(K, a, b);
  R.block.push([x, z, K.c, K.s, hx, hz, y0, y1, y1 - y0 > 0.45 ? 4 : 0]);
}; // cannot be seen. It is what makes an edge something you can step off and not something you can walk up
const keepOff = (R, K, m) =>
  R.foot.push({ x: K.x, z: K.z, ux: K.c, uz: -K.s, hx: K.hx + m, hz: K.hz + m, y0: R.lo - 2, y1: R.lo + 1.2, lv: 1 });

// below(K): how far down there is to go before it comes through somebody's ceiling
export const onLevel = (V, x, z) => dist(V, x, z) <= 0;
export function lay(R, below) {
  if (
    !(TUNE.levels ?? 1) ||
    !R.flat ||
    R.air ||
    R.pit ||
    R.camp ||
    R.lab ||
    R.fp ||
    R.kind === 'bare' ||
    Math.hypot(R.x - 18, R.z - 18) < 24
  )
    return;
  const r = rng(hash(R.rs, 2601));
  if (R.wid < 3.5 && R.len > 8) return hall(R, r, below);
  const how = HOW[R.D];
  if (
    !how ||
    R.wid < 4.6 ||
    R.area < 26 ||
    ['hall', 'gallery', 'bridge', 'landing', 'entry', 'pass', 'tank', 'crawl'].includes(R.role) ||
    !r.p(how[0])
  )
    return;
  const first = r.p(how[1]);
  for (const down of [first, !first])
    for (let t = 0; t < 16; t++) {
      const turn = r.p(0.5),
        L = turn ? R.wid : R.len,
        W = turn ? R.len : R.wid,
        ux = turn ? -R.uz : R.ux,
        uz = turn ? R.ux : R.uz,
        K = {
          x: R.x,
          z: R.z,
          c: ux,
          s: -uz,
          hx: r.r(1.6, Math.min(4.6, Math.max(1.7, L / 2 - 1))),
          hz: r.r(1.3, Math.min(3.9, Math.max(1.4, W / 2 - 1))),
        };
      if (r.p(0.5)) {
        K.c = -K.c;
        K.s = -K.s;
      }
      K.x += ux * r.r(-0.5, 0.5) * Math.max(0, L - K.hx * 2) - uz * r.r(-0.5, 0.5) * Math.max(0, W - K.hz * 2);
      K.z += uz * r.r(-0.5, 0.5) * Math.max(0, L - K.hx * 2) + ux * r.r(-0.5, 0.5) * Math.max(0, W - K.hz * 2);
      if (!down && r.p(0.6)) stage(R, r, K);
      if (
        !R.edges.every(e => {
          const d = wallTo(K, e);
          return d > 0.95 || (!down && K.e === e && d > -0.02);
        }) ||
        !doorsOff(R, K, 1.25) ||
        !footOff(R, K, 0.9)
      )
        continue;
      const most = down ? Math.min(1.36, below(K)) : Math.min(1.2, R.h - HEAD),
        n = Math.min(Math.floor(most / RISE + 0.01), r.i(3, 8), Math.floor((K.hx * 2 - 1.3) / TREAD));
      if (n < 2) continue;
      const run = (n - 1) * TREAD,
        D = n * RISE;
      if (down) {
        const y = R.lo - D;
        R.lv = { k: 'pit', ...K, n, run, y, r: r.i(0, 99999) };
        R.holes.push({ x: K.x, z: K.z, c: K.c, s: K.s, hx: K.hx, hz: K.hz, y1: R.lo, y0: y - 0.08, pan: 1, skip: 1 });
        const [sx, sz] = at(K, K.hx - run / 2, 0);
        R.dips = [
          { x: sx, z: sz, c: K.c, s: K.s, hx: run / 2, hz: K.hz, y: y + RISE, n: n - 2, rs: RISE, tr: TREAD },
          { x: K.x, z: K.z, c: K.c, s: K.s, hx: K.hx, hz: K.hz, y, n: 0, rs: 0, tr: 1 },
        ];
        for (const g of [-1, 1]) rail(R, K, -run / 2, g * (K.hz - 0.02), K.hx - run / 2, 0.02, y, R.lo);
        rail(R, K, 0.02 - K.hx, 0, 0.02, K.hz, y, R.lo);
        keepOff(R, K, 0.12);
      } else {
        const wide = r.p(0.4) || K.hz < 1.7 ? K.hz : r.r(0.8, K.hz - 0.3),
          off = wide === K.hz ? 0 : r.pick([-1, 0, 1]) * (K.hz - wide),
          F = { ...K };
        [F.x, F.z] = at(K, (run + 0.9) / 2, 0);
        F.hx = K.hx + (run + 0.9) / 2;
        if (
          !R.edges.every(e => wallTo(F, e) > (K.e === e ? -0.02 : 0.1)) ||
          !doorsOff(R, F, 0.5) ||
          !footOff(R, F, 0.3)
        )
          continue;
        const y = R.lo + D;
        R.lv = { k: 'stage', ...K, n, run, y, wide, off, r: r.i(0, 99999), up: 1 };
        for (const g of [-1, 1]) rail(R, K, 0, g * (K.hz + 0.02), K.hx, 0.02, R.lo, y);
        rail(R, K, -K.hx - 0.02, 0, 0.02, K.hz, R.lo, y);
        for (const g of [-1, 1]) {
          const a = off + g * wide,
            b = g * K.hz,
            w = Math.abs(b - a) / 2;
          if (w > 0.05) rail(R, K, K.hx + 0.02, (a + b) / 2, 0.02, w, R.lo, y);
          rail(R, K, K.hx + run / 2, off + g * wide, run / 2, 0.02, R.lo, R.lo + D * 0.6);
        }
        keepOff(R, F, 0.1);
      }
      return;
    }
}
function stage(R, r, K) {
  // up against a wall with nothing in it
  const E = R.edges.filter(e => e.t && e.len > K.hz * 2 + 0.6 && !e.opens.length);
  if (!E.length) return;
  const e = r.pick(E),
    s = r.r(K.hz + 0.2, e.len - K.hz - 0.2);
  K.e = e;
  K.c = e.nx;
  K.s = -e.nz;
  K.x = e.ax + e.ux * s + e.nx * (K.hx - 0.01);
  K.z = e.az + e.uz * s + e.nz * (K.hx - 0.01);
}

function hall(R, r, below) {
  // from one wall to the other, over a stretch with no doors in it
  if (!HOW[R.D] || R.wid < 1.25 || !r.p(0.6)) return;
  for (const e of R.edges) {
    if (e.len < 6 || !e.t) continue;
    const f = R.edges.find(f => f !== e && f.t && f.nx * e.nx + f.nz * e.nz < -0.9999 && f.len > 5);
    if (!f) continue;
    const W = (f.ax - e.ax) * e.nx + (f.az - e.az) * e.nz;
    if (W < 1.2 || W > 3.5) continue;
    const g = (x, z) => (x - e.ax) * e.ux + (z - e.az) * e.uz,
      a0 = Math.max(0, Math.min(g(f.ax, f.az), g(f.bx, f.bz))) + 0.35,
      a1 = Math.min(e.len, Math.max(g(f.ax, f.az), g(f.bx, f.bz))) - 0.35,
      cut = [
        [-9, a0],
        [a1, 1e3],
      ];
    for (const q of [e, f])
      for (const o of q.opens) {
        const u = g(q.ax + q.ux * o.s0, q.az + q.uz * o.s0),
          v = g(q.ax + q.ux * o.s1, q.az + q.uz * o.s1);
        cut.push([Math.min(u, v) - 0.4, Math.max(u, v) + 0.4]);
      }
    for (const o of R.foot) {
      const u = g(o.x, o.z),
        m = Math.hypot(o.hx, o.hz) + 0.2;
      cut.push([u - m, u + m]);
    }
    cut.sort((p, q) => p[0] - q[0]);
    let best = null,
      end = -9;
    for (const [u, v] of cut) {
      if (u - end > 5 && (!best || u - end > best[1] - best[0])) best = [end, u];
      end = Math.max(end, v);
    }
    if (!best) continue;
    const L = Math.min(best[1] - best[0], r.r(8, 15)),
      s = best[0] + r() * (best[1] - best[0] - L),
      flat = r.r(0.6, Math.min(3, L * 0.3)),
      sl = r.r(0.13, 0.19),
      down = r.p(0.55),
      c = e.ux,
      sn = -e.uz,
      mid = s + L / 2,
      K = {
        x: e.ax + e.ux * mid + (e.nx * W) / 2,
        z: e.az + e.uz * mid + (e.nz * W) / 2,
        c,
        s: sn,
        hx: L / 2,
        hz: W / 2,
      };
    for (const d of [down, !down]) {
      const most = d ? below(K) : R.h - HEAD,
        H = Math.min(most, ((L - flat) / 2) * sl, 0.95);
      if (H < 0.3) continue;
      const run = (L - flat) / 2;
      R.lv = { k: 'hall', ...K, run, flat, y: R.lo + (d ? -H : H), H, up: d ? 0 : 1 };
      const p = q => {
        const [x, z] = at(K, (q * (flat + run)) / 2, 0);
        return { x, z };
      };
      if (d) {
        R.holes.push({
          x: K.x,
          z: K.z,
          c,
          s: sn,
          hx: K.hx,
          hz: K.hz - 0.004,
          y1: R.lo,
          y0: R.lo - H - 0.1,
          dip: 1,
          skip: 1,
        });
        R.dips = [-1, 1].map(q => ({ ...p(q), c, s: sn, hx: run / 2, hz: W, y: R.lo - H / 2, sl: (q * H) / run }));
        R.dips.push({ x: K.x, z: K.z, c, s: sn, hx: flat / 2 + 0.01, hz: W, y: R.lo - H, n: 0, rs: 0, tr: 1 });
      } else
        for (const q of [-1, 1])
          R.ramps.push({
            x: K.x,
            z: K.z,
            c,
            s: sn,
            x0: (q * flat) / 2,
            x1: q * K.hx,
            y0: R.lo + H,
            y1: R.lo,
            z0: -K.hz,
            z1: K.hz,
          });
      keepOff(R, K, 0.05);
      return;
    }
  }
}

// what it is made of. After the room knows what its floor is
export function build(R) {
  const V = R.lv;
  if (!V) return;
  const yaw = Math.atan2(V.s, V.c),
    fl = [R.fm, R.fc],
    face =
      R.D === 'classic'
        ? [M.paper, R.wall]
        : R.D === 'hotel'
          ? [M.wood, [0.34, 0.22, 0.14]]
          : [M.concrete, [0.42, 0.42, 0.4]],
    P = [],
    box = (x, y, z, w, h, d, o) => P.push({ x, y, z, w, h, d, m: fl[0], c: fl[1], ...o }),
    nose = [0.4, 0.39, 0.36];
  if (V.k === 'pit') {
    box(0, V.y - 0.14, 0, V.hx * 2, 0.14, V.hz * 2, { big: 1, deck: 1 });
    for (let i = 1; i < V.n; i++) {
      const x = V.hx - V.run + (i - 0.5) * TREAD;
      box(x, V.y - 0.02, 0, TREAD, i * RISE + 0.02, V.hz * 2 - 0.004, { deck: 1, big: 1 });
    }
    for (const g of [-1, 1])
      P.push(
        {
          x: 0,
          y: R.lo - 0.03,
          z: g * (V.hz + 0.02),
          w: V.hx * 2 + 0.08,
          h: 0.036,
          d: 0.05,
          m: M.metal,
          c: nose,
          deck: 1,
        },
        { x: g * (V.hx + 0.02), y: R.lo - 0.03, z: 0, w: 0.05, h: 0.036, d: V.hz * 2, m: M.metal, c: nose, deck: 1 },
      );
  } else if (V.k === 'stage') {
    const D = V.y - R.lo;
    box(0, R.lo - 0.05, 0, V.hx * 2, D + 0.03, V.hz * 2, { big: 1, deck: 1, m: face[0], c: face[1] });
    box(0, V.y - 0.02, 0, V.hx * 2 + 0.03, 0.02, V.hz * 2 + 0.03, { big: 1, deck: 1 });
    for (let i = 1; i < V.n; i++)
      box(V.hx + (V.n - 1 - i + 0.5) * TREAD, R.lo - 0.05, V.off, TREAD, i * RISE + 0.05, V.wide * 2, {
        deck: 1,
        big: 1,
      });
  } else {
    const y = V.y;
    box(0, y - 0.12, 0, V.flat, 0.12, V.hz * 2, { big: 1, deck: 1 });
    for (const q of [-1, 1])
      box((q * (V.flat + V.run)) / 2, (y + R.lo) / 2 - 0.12, 0, V.run + 0.004, 0.12, V.hz * 2, {
        big: 1,
        sh: (q * (R.lo - y)) / V.run,
      });
  }
  R.props.push({ k: 'struct', x: V.x, z: V.z, y: 0, yaw, s: 1, v: 0, parts: P, rad: 0, hang: 1, both: 1, lv: 1 }); // both: it stands free, so all four sides of it show
  R.occ = null;
  if (V.k === 'hall') return;
  if (R.fluid && dist(V, R.fluid.x, R.fluid.z) < 1.2) R.fluid = null;
  if (V.k === 'stage') {
    const g = (V.run + 0.9) / 2,
      F = { ...V, x: V.x + g * V.c, z: V.z - g * V.s, hx: V.hx + g };
    R.props = R.props.filter(p => p.hang || p.lv || p.up || (p.rad || 0) < 0.3 || dist(F, p.x, p.z) > p.rad + 0.85);
  } // always room to walk round it
  R.props = R.props.filter(p => !p.up || dist(V, p.x, p.z) > (p.rad || 0.4) + (V.up ? 1.2 : 0));
  if (R.an) return;
  // somebody arranged it, or nobody did
  const q = rng(V.r),
    y = V.y,
    lo = V.k === 'pit' ? -V.hx : -V.hx,
    hi = V.k === 'pit' ? V.hx - V.run : V.hx,
    cx = (lo + hi) / 2,
    w = hi - lo,
    put = (k, a, b, ta, tb, o = {}) => {
      const [x, z] = at(V, a, b),
        [tx, tz] = at(V, ta, tb);
      R.props.push({ k, x, z, y, yaw: Math.atan2(tx - x, tz - z), s: 1, v: q.i(0, 97), rad: 0.4, lv: 1, ...o });
    };
  const kind = q.w(
    V.k === 'pit'
      ? { none: 3, ring: 3, lounge: R.D === 'hotel' || R.D === 'office' || R.D === 'home' ? 6 : 1, one: 1.6 }
      : { none: 3, one: 3, rows: 1.6, bed: 0.8 },
  );
  if (kind === 'ring') {
    const m = q.i(5, 8),
      a = Math.min(w / 2 - 0.5, 1.7),
      b = Math.min(V.hz - 0.5, 1.7);
    if (a > 0.7 && b > 0.7)
      for (let i = 0; i < m; i++) {
        const t = (i / m) * 6.283 + 0.3;
        if (q.p(0.9)) put('chair', cx + Math.cos(t) * a, Math.cos(0) * Math.sin(t) * b, cx, 0);
      }
  } else if (kind === 'lounge') {
    if (V.hz > 1.5 && w > 2.3) {
      for (const g of [-1, 1]) put('sofa', cx, g * (V.hz - 0.55), cx, 0, { rad: 0.9 });
      if (V.hz > 1.9) put('table', cx, 0, cx, 1, { rad: 0.7 });
    }
  } else if (kind === 'one')
    put(
      q.pick(V.k === 'pit' ? ['chair', 'chair', 'lamp', 'stool'] : ['chair', 'chair', 'stool']),
      cx + (V.k === 'stage' ? -0.2 : 0),
      0,
      V.k === 'stage' ? 9 : cx + q.r(-1, 1),
      V.k === 'stage' ? 0 : q.r(-1, 1),
    );
  else if (kind === 'rows') {
    for (let a = lo + 0.6; a < hi - 0.7; a += 0.95)
      for (let b = 0.5 - V.hz; b < V.hz - 0.4; b += 0.8) put('chair', a, b, a + 9, b);
  } // facing you
  else if (kind === 'bed' && w > 2.6 && V.hz > 1.3) put('bed', cx, 0, cx + 1, 0, { rad: 1 });
}
