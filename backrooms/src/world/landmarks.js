// What stands in the middle of somewhere in particular. There is no list of them: each is made up on the spot, out of what that kind of place is made of anyway.
// Lengths of its own walls, its own doorways and stairs and chairs, all the size they ought to be, and put where nobody would put them, by nothing but a handful of numbers.
// Where the spots are is settled in the floor plan (layouts.js). Only streets and malls, which are planned another way, find their own
import { rng, hash } from '../core/rng.js';
import { M } from './props.js';
import { B, struct, along } from './hang.js';
import { DARK, STEEL, WHITE } from './style.js';

const P = Math.PI,
  OAK = [0.36, 0.25, 0.16],
  PINE = [0.55, 0.43, 0.28],
  BRASS = [0.42, 0.32, 0.15],
  CREAM = [0.66, 0.64, 0.57],
  RUST = [0.3, 0.2, 0.15],
  GREY = [0.36, 0.36, 0.35];
// what there is to make it of, and what might have been left round it. WALL is whatever the walls are there
const WALL = 0,
  STUFF = {
    classic: [
      [WALL, WALL, WALL, [M.wood, OAK], [M.paint, CREAM]],
      ['chair', 'stool', 'lamp', 'boxes'],
    ],
    office: [
      [WALL, [M.metal, STEEL], [M.ply, PINE], [M.plastic, CREAM]],
      ['chair', 'chair', 'desk', 'bin', 'plant', 'boxes'],
    ],
    hotel: [
      [WALL, [M.wood, OAK], [M.wood, OAK], [M.metal, BRASS], [M.fabric, [0.3, 0.07, 0.06]]],
      ['chair', 'lamp', 'suitcase', 'plant', 'stool'],
    ],
    home: [
      [WALL, [M.wood, PINE], [M.wood, OAK], [M.fabric, [0.34, 0.3, 0.22]], [M.paint, WHITE]],
      ['chair', 'stool', 'lamp', 'boxes', 'plant'],
    ],
    archive: [
      [[M.metal, GREY], [M.ply, PINE], [M.metal, [0.24, 0.29, 0.27]], WALL],
      ['boxes', 'boxes', 'stool', 'lamp'],
    ],
    warren: [
      [WALL, WALL, [M.metal, GREY], [M.wood, OAK], [M.fabric, [0.4, 0.42, 0.38]]],
      ['stool', 'chair', 'boxes', 'bin'],
    ],
    shaft: [
      [
        [M.concrete, GREY],
        [M.concrete, [0.5, 0.5, 0.48]],
        [M.metal, RUST],
        [M.metal, STEEL],
      ],
      ['boxes', 'stool'],
    ],
    blank: [
      [WALL, WALL, [M.plaster, WHITE], [M.plaster, [0.1, 0.1, 0.1]]],
      ['chair', 'stool', 'lamp'],
    ],
    basement: [
      [[M.concrete, GREY], [M.metal, RUST], [M.metal, STEEL], WALL],
      ['boxes', 'stool', 'bin'],
    ],
    market: [
      [
        [M.plastic, CREAM],
        [M.metal, STEEL],
        [M.wood, PINE],
        [M.plastic, [0.34, 0.12, 0.1]],
      ],
      ['plant', 'chair', 'bin', 'stool'],
    ],
    road: [
      [
        [M.metal, GREY],
        [M.wood, OAK],
        [M.metal, RUST],
      ],
      ['boxes', 'chair', 'suitcase', 'lamp'],
    ],
    yard: [
      [
        [M.wood, PINE],
        [M.metal, RUST],
        [M.wood, OAK],
      ],
      ['chair', 'stool', 'lamp', 'boxes'],
    ],
  };
// metres between the points, and how many have anything at them
const SITE = { road: [27, 0.6], yard: [27, 0.55], market: [31, 0.6] };

const plain = R =>
  !(R.camp || R.lab || R.way || R.air || R.pit || R.fp || R.cx || R.cz || R.wrong === 'up' || R.odd === 'low');
// Is there room for something this wide. A spot from the floor plan has nothing but floor round it, whatever piece of that floor belongs to whom
function room(R, kept, x, z, rad, spot) {
  for (const e of R.edges)
    if ((x - e.ax) * e.nx + (z - e.az) * e.nz < rad + (spot || e.t === 0 ? 0.05 : 0.95)) return false;
  if (kept(x, z, rad + 0.75)) return false;
  for (const f of R.foot)
    if (
      Math.abs((x - f.x) * f.ux + (z - f.z) * f.uz) < f.hx + rad + 0.75 &&
      Math.abs(-(x - f.x) * f.uz + (z - f.z) * f.ux) < f.hz + rad + 0.75
    )
      return false;
  for (const o of R.opens) {
    if (!o.pass) continue;
    const t = Math.max(-o.hw, Math.min(o.hw, (x - o.x) * o.ux + (z - o.z) * o.uz)),
      d = Math.hypot(o.x + o.ux * t - x, o.z + o.uz * t - z);
    if (d < rad + (!o.leaf && (spot || o.hw > 1.3) ? 0.05 : 1.2)) return false;
  }
  return R.props.every(p => p.hang || Math.hypot(p.x - x, p.z - z) >= rad + (p.rad || 0.5) + 0.2);
}
const within = (R, x, z) => R.edges.every(e => (x - e.ax) * e.nx + (z - e.az) * e.nz >= 0);
export function landmark(R, { add, kept, keep }) {
  if (!plain(R) || R.h < 2.3 || R.panes) return;
  const where = [],
    S = SITE[R.D === 'hood' ? R.role : R.D];
  if (R.spot) {
    // the piece the middle of it is in, and no other, or there would be two
    if (within(R, R.spot.x, R.spot.z))
      where.push({ ...R.spot, h: hash(R.spot.n, 2990), rad: [2.45, 2.1, 1.8, 1.5, 1.2], spot: 1 });
  } else if (S)
    for (let i = Math.floor(R.x0 / S[0]); i <= Math.floor(R.x1 / S[0]); i++)
      for (let j = Math.floor(R.z0 / S[0]); j <= Math.floor(R.z1 / S[0]); j++) {
        const r = rng(hash(i, j, 2900));
        if (r.p(S[1]))
          where.push({
            x: (i + r.r(0.2, 0.8)) * S[0],
            z: (j + r.r(0.2, 0.8)) * S[0],
            ux: R.ux,
            uz: R.uz,
            h: hash(i, j, 2901),
            rad: [1.4, 1.1, 0.85],
          });
      }
  for (const s of where) {
    const q = rng(s.h);
    for (const rad of s.rad)
      for (let t = 0; t < 18; t++) {
        const f = s.spot ? Math.min(1, t / 9) : 0,
          j = t ? (s.spot ? 0.5 : 2.4 * Math.min(1, t / 6)) : 0,
          x = s.x + (R.x - s.x) * f + q.r(-j, j),
          z = s.z + (R.z - s.z) * f + q.r(-j, j);
        if (!within(R, x, z) || !room(R, kept, x, z, rad, s.spot)) continue;
        invent(R, x, z, rad, s, rng(hash(s.h, 1)), add);
        keep?.push({ x, z, c: 1, s: 0, hx: rad, hz: rad });
        return;
      }
  }
}

// ---- what it is built of: the things any building has, and as big as they always are. It is only where they have been put, and how often
// A length of wall from the floor to the ceiling, maybe with a hole in it the size of a door, or of a window, or of nothing in particular
// m0 and m1: how its two ends are cut, where another piece comes up to them
function wallPiece(q, K, w, d, h, hole, m0 = 0, m1 = 0) {
  const [m, c, o] = K.wall,
    p = [];
  if (!hole || w < hole.w + 1) return [B(0, 0, 0, w, h, d, m, c, { ...o, m0, m1 })];
  // what is left on either side of it is a piece of wall, and not a post
  const a = hole.w,
    lo = hole.y,
    hi = Math.min(h - 0.06, hole.y + hole.h),
    side = (w - a) / 2;
  for (const g of [-1, 1])
    p.push(B(g * (a / 2 + side / 2), 0, 0, side, h, d, m, c, { ...o, ...(g < 0 ? { m0 } : { m1 }) }));
  if (h - hi > 0.02) p.push(B(0, hi, 0, a, h - hi, d, m, c, o));
  if (lo > 0.05) p.push(B(0, 0, 0, a, lo, d, m, c, o));
  if (hole.trim) {
    const [n, e] = K.trim,
      t = 0.06;
    for (const g of [-1, 1]) p.push(B(g * (a / 2 - t / 2), lo, 0, t, hi - lo, d + 0.05, n, e));
    p.push(B(0, hi - t, 0, a, t, d + 0.05, n, e));
    if (lo > 0.05) p.push(B(0, lo, 0, a, t * 0.7, d + 0.1, n, e));
  }
  return p;
}
// that, turned round and moved
const moved = (parts, x, z, yaw) => {
  const c = Math.cos(yaw),
    n = Math.sin(yaw);
  return parts.map(p => ({ ...p, x: x + p.x * c + p.z * n, z: z - p.x * n + p.z * c, yaw: (p.yaw || 0) + yaw }));
};
function invent(R, x, z, rad, s, q, add) {
  const key = R.D === 'hood' ? R.role : R.D,
    [mats, left] = STUFF[key] || STUFF.classic,
    pick = () => {
      const m = q.pick(mats);
      return m === WALL ? K.wall : m;
    },
    K = { wall: [R.D === 'hood' ? M.wood : (R.wm ?? M.paint), R.wall || CREAM, { big: 1 }] };
  if (!mats.includes(WALL)) K.wall = [...q.pick(mats), { big: 1 }];
  K.trim = q.p(0.5) ? [M.wood, OAK] : [M.paint, CREAM];
  const top = Math.min(R.h, 5) + 0.01,
    yaw = Math.atan2(s.ux, s.uz) + (q.i(0, 3) * P) / 2 + (q.p(0.16) ? q.r(-0.6, 0.6) : 0), // squared up with the building, nearly always
    C = Math.cos(yaw),
    S = Math.sin(yaw),
    W = (a, b) => [x + a * C + b * S, z - a * S + b * C],
    inR = (a, b, m) => R.edges.every(e => (a - e.ax) * e.nx + (b - e.az) * e.nz > m),
    out = [],
    put = (p, a, b, t) => out.push(...moved(p, a, b, t)),
    sort = q.w(
      R.D === 'hood' || R.D === 'market'
        ? { crowd: 4, steps: 1, round: 0.8 }
        : { line: 2.2, round: 2.2, steps: 1.8, maze: 1.6, crowd: 2.2 },
    ),
    hole = q.p(0.8)
      ? q.p(0.62)
        ? { w: q.r(0.72, 1.15), h: q.r(1.85, 2.15), y: 0, trim: q.p(0.6) }
        : { w: q.r(0.3, 1.3), h: q.r(0.35, 1.25), y: q.r(0.3, 1.3), trim: q.p(0.6) }
      : null,
    thick = q.p(0.7) ? q.r(0.1, 0.22) : q.r(0.25, 0.5),
    low = q.p(0.25) ? q.r(0.35, 0.85) * top : top; // not all of it goes right up
  let open = rad * 0.6, // how near the furniture may come
    n = 0;
  if (sort === 'line') {
    // one behind another, and each of them a little less than the one before
    n = Math.max(2, Math.round((2 * rad) / q.r(0.72, 1.5)));
    const w0 = Math.min(2 * rad * 0.9, hole ? hole.w + q.r(1, 2) : q.r(1.4, 2.8)),
      less = q.p(0.5) ? q.r(0.5, 0.95) : 1,
      slip = q.p(0.35) ? q.r(-0.5, 0.5) : 0,
      turn = q.p(0.25) ? q.r(-0.22, 0.22) : 0;
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1),
        k = 1 + (less - 1) * t,
        h = low * (less < 1 && q.p(0.9) ? k : 1),
        o = hole && { ...hole, w: hole.w * k, h: hole.h * k, y: hole.y * k };
      put(wallPiece(q, K, w0 * k, thick, h, o), slip * (i - (n - 1) / 2), (t * 2 - 1) * (rad - thick), turn * i);
    }
    open = rad;
  } else if (sort === 'round') {
    // the same piece of wall all the way round, facing in
    n = q.i(3, 6);
    const r = rad - thick / 2 - 0.05,
      rr = r * Math.cos(P / n),
      k = Math.tan(P / n),
      w = 2 * rr * k,
      miss = q.i(0, n - 1),
      odd = q.p(0.3) ? q.i(0, n - 1) : -1;
    for (let i = 0; i < n; i++) {
      if (i === miss) continue; // there is always a way in
      const a = (i / n) * 2 * P,
        cut = g => ((i + g + n) % n === miss ? 0 : g * k);
      put(
        wallPiece(q, K, w, thick, low, i === odd ? null : hole, cut(-1), cut(1)),
        Math.sin(a) * rr,
        Math.cos(a) * rr,
        a,
      );
    }
    open = rad;
  } else if (sort === 'steps') {
    // stairs. They go up to the ceiling, or to nothing, or round and round
    const straight = q.p(0.5),
      w = straight ? q.r(0.8, Math.min(2.2, rad * 1.5)) : rad * q.r(0.55, 0.8),
      goal = q.p(0.7) ? top - 0.02 : q.r(0.45, 0.85) * top,
      up = q.r(0.17, 0.27),
      [m, c, o] = q.p(0.5) ? K.wall : [...pick().slice(0, 2), {}],
      [tm, tc] = q.p(0.5) ? [M.wood, OAK] : pick();
    n = Math.min(17, Math.ceil(goal / up));
    const go = straight ? Math.min(0.29, (2 * rad - 0.1) / n) : (q.r(0.55, 1.25) * 2 * P) / n,
      pole = q.r(0.06, 0.2);
    for (let i = 0; i < n; i++) {
      const h = (goal * (i + 1)) / n,
        sunk = Math.max(0.02, h - 0.05);
      if (straight) {
        const b = (i - (n - 1) / 2) * go;
        out.push(
          B(0, 0, b, w, sunk, go + 0.005, m, c, o),
          B(0, sunk, b + 0.012, w + 0.06, h - sunk, go + 0.03, tm, tc),
        );
      } else {
        const a = i * go,
          r = pole + w / 2;
        // the further up, the thinner it is underneath, so that you can see through to the other side
        put(
          [
            B(
              0,
              Math.max(0, h - 0.32),
              0,
              w,
              Math.min(h, 0.32) - 0.04,
              Math.max(0.26, r * Math.abs(go) * 1.2),
              m,
              c,
              o,
            ),
          ],
          Math.cos(a) * r,
          -Math.sin(a) * r,
          a,
        );
        put(
          [B(0, h - 0.04, 0, w + 0.04, 0.045, Math.max(0.3, r * Math.abs(go) * 1.3), tm, tc)],
          Math.cos(a) * r,
          -Math.sin(a) * r,
          a,
        );
      }
    }
    if (!straight) out.push(B(0, 0, 0, pole * 2, top, pole * 2, M.wood, OAK, { cyl: 1 }));
    // you can look at it. Nobody goes up it, because there is a ceiling in the way
    const a = straight ? w / 2 : pole + w * 0.8,
      b = straight ? (n * go) / 2 : pole + w * 0.8;
    R.block.push([x, z, C, S, a, b, R.lo, R.lo + R.h, 0]);
    open = rad;
  } else if (sort === 'maze') {
    // one wall that goes this way and that, at right angles, and shuts nothing in
    const g = q.r(1.15, Math.max(1.2, Math.min(1.9, rad * 0.8))),
      high = q.p(0.7) ? top : q.r(0.3, 0.9) * top,
      on = (a, b) => Math.hypot(a * g, b * g) < rad - 0.08,
      at = [[0, 0]],
      turns = [];
    for (let t = q.i(3, 9), d = q.i(0, 3); t > 0; t--) {
      const [a, b] = at[at.length - 1],
        L = [0, 1, 1, 3, 3]
          .map(k => (d + k) % 4)
          .filter(k => {
            const u = a + [1, 0, -1, 0][k],
              v = b + [0, 1, 0, -1][k];
            return on(u, v) && !at.some(p => p[0] === u && p[1] === v);
          });
      if (!L.length) break;
      d = q.pick(L);
      at.push([a + [1, 0, -1, 0][d], b + [0, 1, 0, -1][d]]);
      turns.push(d);
    }
    n = 0;
    for (let i = 0; i < turns.length; i++) {
      let k = i;
      while (turns[k + 1] === turns[i]) k++;
      const [a, b] = at[i],
        [u, v] = at[k + 1],
        dx = Math.sign(u - a),
        dz = Math.sign(v - b),
        // which side of this piece a neighbour runs off on
        side = (x, z) => (x * -dz + z * dx > 0 ? 1 : -1),
        D = k => [[1, 0, -1, 0][k], [0, 1, 0, -1][k]],
        was = i ? D(turns[i - 1]) : null,
        then = k + 1 < turns.length ? D(turns[k + 1]) : null;
      put(
        wallPiece(
          q,
          K,
          Math.hypot(u - a, v - b) * g,
          0.13,
          high,
          q.p(0.6) ? hole : null,
          was ? side(-was[0], -was[1]) : 0,
          then ? -side(then[0], then[1]) : 0,
        ),
        ((a + u) / 2) * g,
        ((b + v) / 2) * g,
        Math.atan2(-dz, dx),
      );
      n++;
      i = k;
    }
    open = rad;
  } else {
    // nothing is built here. It is just that all of them are in the one place, and all of them look the same way
    open = 0;
  }
  for (const p of out) {
    const [i, j] = W(p.x, p.z);
    if (!inR(i, j, 0.02)) p.out = 1;
  }
  const parts = out.filter(p => !p.out);
  R.show = sort + n;
  R.site = [x, z];
  if (parts.length) struct(R, x, R.lo, z, yaw, parts, { rad });
  // somebody left a light on
  const hue = q
      .pick([
        [1, 0.8, 0.45],
        [1, 0.62, 0.3],
        [0.95, 0.95, 0.85],
        [0.62, 0.85, 1],
        [0.7, 1, 0.72],
        [1, 0.9, 0.62],
      ])
      .map(v => v * q.r(0.92, 1.08)),
    // inside it if it has an inside, and otherwise behind it, so that what you see first is the shape of it
    la0 = q() * 2 * P,
    lr = sort === 'round' ? 0 : sort === 'crowd' ? q.r(0, 0.5) * rad : rad * q.r(0.6, 1),
    lh = q.r(0.62, 0.86) * Math.min(top, 3.6),
    // where there is floor under it
    [lx, lz] =
      [0, 2.1, 4.2, 1, 3.1, 5.2]
        .map(a => W(Math.sin(la0 + a) * lr, Math.cos(la0 + a) * lr))
        .find(p => inR(...p, 0.3)) || W(0, 0);
  if (inR(lx, lz, 0.3)) {
    const w = q.r(0.12, 0.42);
    if (!R.over?.length)
      struct(
        R,
        lx,
        R.lo,
        lz,
        yaw,
        [
          B(0, lh + 0.14, 0, 0.02, Math.max(0.04, R.h - lh - 0.14), 0.02, M.metal, DARK),
          B(0, lh + 0.02, 0, w, 0.12, w, M.metal, DARK, q.p(0.6) ? { cyl: 1 } : {}),
          B(
            0,
            lh,
            0,
            w * 0.8,
            0.02,
            w * 0.8,
            M.glow,
            hue.map(v => v * 0.9),
          ),
        ],
        { hang: 1, air: 1 },
      );
    R.lights.push({
      x: lx,
      y: R.lo + lh - 0.06,
      z: lz,
      pt: 1,
      own: 1, // on a wire of its own: it burns when the rest of the building is out
      ux: 1,
      uz: 0,
      hl: 0.17,
      hw: 0.17,
      v: 1,
      L: hue.map(v => v * q.r(34, 62) * 0.89),
    });
  }
  // and what has come to look
  const many = sort === 'crowd' ? q.i(5, 22) : q.p(0.5) ? q.i(1, 5) : 0;
  if (!many) return;
  const same = q.p(sort === 'crowd' ? 0.85 : 0.6) ? q.pick(left) : null,
    rows = q.p(0.45),
    step = q.r(0.78, 1.15),
    cols = Math.ceil(Math.sqrt(many) * q.r(0.7, 1.5)),
    from = q() * 2 * P,
    look = [Math.sin(from) * rad * 3, Math.cos(from) * rad * 3],
    away = q.p(0.2) ? P : 0,
    at = [];
  for (let i = 0; i < many; i++) {
    let a, b;
    if (sort === 'crowd' && rows) {
      a = ((i % cols) - (cols - 1) / 2) * step;
      b = (Math.floor(i / cols) - (Math.ceil(many / cols) - 1) / 2) * step;
    } else {
      // rings, filled from the inside
      let k = i,
        ring = sort === 'crowd' ? 1 : 2,
        fit = 0;
      const r0 = open + 0.48;
      for (let g = 0; ; g++) {
        fit = Math.max(1, Math.floor((2 * P * (r0 + g * 0.85)) / 0.85));
        if (k < fit) {
          ring = g;
          break;
        }
        k -= fit;
      }
      const t = from + ((k + (ring & 1) / 2) / fit) * 2 * P;
      a = Math.sin(t) * (r0 + ring * 0.85);
      b = Math.cos(t) * (r0 + ring * 0.85);
    }
    const [u, v] = W(a, b);
    if (!inR(u, v, 0.42) || at.some(p => Math.hypot(p[0] - u, p[1] - v) < 0.62)) continue;
    if (R.opens.some(o => o.pass && Math.hypot(o.x - u, o.z - v) < 0.9 + (o.leaf ? 0.4 : 0))) continue;
    if (R.props.some(p => p.post && Math.hypot(p.x - u, p.z - v) < p.rad + 0.35)) continue;
    at.push([u, v]);
    const d = rows && sort === 'crowd' ? Math.atan2(look[0], look[1]) : Math.atan2(-a, -b);
    add(same || q.pick(left), u, v, yaw + d + away + (q.p(0.08) ? q.r(-1.5, 1.5) : 0), { rad: 0.3, v: q.i(0, 97) });
  }
}
// the lamps of a place are turned down a little, so that the one light in the middle can be seen from the way in
export function hush(R) {
  if (!R.pk?.includes('!') || R.camp || R.lab) return;
  const r = rng(hash(R.spot?.n ?? 7, 2951)),
    k = r.r(0.45, 0.85),
    f = l => (l.pt || !l.v ? l : { ...l, q: k, L: l.L.map(v => v * k) });
  R.lights = R.lights.map(f);
  if (R.sup) R.sup = R.sup.map(f);
}

// ---- what the walls are like in a few of the wings, and only those. Flat against the wall, so nobody has to walk round it
export function walls(R) {
  if (!plain(R) || R.h < 2.3 || R.panes) return;
  const q = rng(hash(R.rs, 2961)),
    lane = R.kind === 'corridor' || R.role === 'hall',
    wing = hash(R.dh, 2962),
    E = R.edges.filter(e => e.t !== 0 && e.len > 1.6),
    h = R.h;
  let n = 0;
  const on = (step, w, y0, y1, p, most, fn) => {
    for (const e of E)
      along(
        R,
        e,
        step,
        w,
        y0,
        y1,
        (x, z, yaw) => {
          if (
            n < most &&
            q.p(p) &&
            !R.props.some(o => !o.hang && Math.hypot(o.x - x, o.z - z) < w / 2 + (o.rad || 0.3) + 0.12)
          ) {
            n++;
            fn(x, z, yaw, e);
          }
        },
        0.2,
      );
  };
  const at = (x, z, yaw, y, p) => struct(R, x, R.lo + y, z, yaw, p, { hang: 1 });
  if (R.D === 'shaft' && R.wid > 1.75 && wing % 3 === 0) {
    // ribs, from the floor to the roof
    const c = R.wall.map(v => v * 0.8);
    on(2.6, 0.36, 0, h, 1, 8, (x, z, yaw) =>
      at(x, z, yaw, 0, [
        B(0, -0.02, 0.07, 0.32, h + 0.03, 0.16, M.concrete, c),
        B(0, h - 0.5, 0.13, 0.32, 0.5, 0.28, M.concrete, c),
      ]),
    );
  } else if (R.D === 'hotel' && lane && R.wid > 1.45 && wing % 3 === 0) {
    // pilasters, so that a long one is measured out and you can see how far it goes
    const w = R.wallB || OAK;
    on(3.1, 0.24, 0, h, 1, 8, (x, z, yaw) =>
      at(x, z, yaw, 0, [
        B(0, 0, 0.035, 0.2, h, 0.07, M.wood, w),
        B(0, h - 0.16, 0.06, 0.28, 0.16, 0.13, M.wood, w),
        B(0, 0, 0.05, 0.25, 0.16, 0.1, M.wood, w),
      ]),
    );
  } else if (R.D === 'classic' && lane && R.wid > 1.45 && wing % 3 === 0) {
    // the same in paper, in the wings where the halls were meant to look like something
    on(2.7, 0.3, 0, h, 1, 8, (x, z, yaw) =>
      at(x, z, yaw, 0, [B(0, -0.02, 0.045, 0.26, h + 0.03, 0.09, R.wm, R.wall, { big: 1 })]),
    );
  } else if (R.D === 'basement' && h > 2.3 && E.length > 1 && !R.over?.length) {
    // pipes across the ceiling from one side to the other
    const a = Math.atan2(R.ux, R.uz),
      w = R.wid - 0.3;
    if (q.p(0.6) && R.inner.length === 4)
      for (let i = 0; i < q.i(1, 3); i++) {
        const s = q.r(-0.35, 0.35) * R.len,
          x = R.x + R.ux * s,
          z = R.z + R.uz * s,
          d = q.r(0.07, 0.2);
        if (R.lights.every(l => Math.hypot(l.x - x, l.z - z) > 0.8))
          struct(
            R,
            x,
            R.lo + h - 0.3,
            z,
            a,
            [B(0, 0, 0, w, d, d, M.metal, q.pick([[0.3, 0.2, 0.15], STEEL, [0.2, 0.27, 0.25]]))],
            { hang: 1, air: 1 },
          );
      }
  }
  if ((R.D === 'hotel' || R.D === 'home') && lane && R.wid > 1.3 && R.len > 2.5 && R.inner.length === 4) {
    // a strip of carpet down the middle, as far as the next corner
    if (wing % 2 && !R.lv && !R.holes.length && !R.foot.length && !R.ramps.length) {
      const c = [
          [0.24, 0.06, 0.055],
          [0.07, 0.13, 0.12],
          [0.25, 0.17, 0.07],
        ][wing % 3],
        w = Math.min(1.1, R.wid * 0.5);
      struct(
        R,
        R.x,
        R.lo,
        R.z,
        Math.atan2(R.ux, R.uz),
        [
          B(
            0,
            0,
            0,
            w,
            0.008,
            R.len - 0.06,
            M.fabric,
            c.map(v => v * 1.7 + 0.03),
          ),
          B(0, 0.001, 0, w - 0.14, 0.01, R.len - 0.06, M.fabric, c),
        ],
        { hang: 1 },
      );
    }
  }
}
