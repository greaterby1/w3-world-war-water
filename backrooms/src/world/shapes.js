// Places with a shape of their own. gen.js slices a block with straight cuts, which makes boxes whatever it is told. These start from the way through instead,
// and let the rooms be whatever is left beside it. Still convex pieces with openings between them, so everything else that knows about rooms can use them.
import { hash, hash01, noise, rng } from '../core/rng.js';
import { S, TUNE, corner, district } from './gen.js';
import { building, forgetMalls } from './mall.js';

export const SHAPED = { market: 1, warren: 1, classic: 1, gap: 1 };
export const V = (x, z) => ({ x, z }),
  mix = (a, b, t) => V(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t),
  pt = (i, j) => {
    const c = corner(i, j);
    return V(c[0], c[1]);
  };
export const area = p => {
  let s = 0;
  for (let i = 0; i < p.length; i++) {
    const a = p[i],
      b = p[(i + 1) % p.length];
    s += a.x * b.z - b.x * a.z;
  }
  return Math.abs(s) / 2;
};
export const mid = p => {
  let x = 0,
    z = 0;
  for (const v of p) {
    x += v.x / p.length;
    z += v.z / p.length;
  }
  return V(x, z);
};
export const holds = (p, q, m = 0) => {
  const c = mid(p);
  for (let i = 0; i < p.length; i++) {
    const a = p[i],
      b = p[i + 1 < p.length ? i + 1 : 0],
      x = b.x - a.x,
      z = b.z - a.z,
      l = Math.hypot(x, z) || 1;
    if (((x * (q.z - a.z) - z * (q.x - a.x)) / l) * Math.sign((x * (c.z - a.z) - z * (c.x - a.x)) / l) < m)
      return false;
  }
  return true;
};
export function clip(p, o, nx, nz) {
  // the part of p on the n side of a line through o
  const out = [];
  for (let i = 0; i < p.length; i++) {
    const a = p[i],
      b = p[(i + 1) % p.length],
      da = (a.x - o.x) * nx + (a.z - o.z) * nz,
      db = (b.x - o.x) * nx + (b.z - o.z) * nz;
    if (da >= -1e-6) out.push(a);
    if ((da > 1e-6 && db < -1e-6) || (da < -1e-6 && db > 1e-6)) out.push(mix(a, b, da / (da - db)));
  }
  return out.filter((v, i) => {
    const w = out[(i + 1) % out.length];
    return Math.hypot(v.x - w.x, v.z - w.z) > 1e-4;
  });
}
export const both = (p, o, nx, nz) => [clip(p, o, nx, nz), clip(p, o, -nx, -nz)],
  ok = p => p.length > 2 && area(p) > 0.05;
export function thick(p) {
  let m = 1e9;
  for (let i = 0; i < p.length; i++) {
    const a = p[i],
      b = p[(i + 1) % p.length],
      l = Math.hypot(b.x - a.x, b.z - a.z);
    if (l < 0.05) continue;
    let w = 0;
    for (const v of p) w = Math.max(w, Math.abs((b.x - a.x) * (v.z - a.z) - (b.z - a.z) * (v.x - a.x)) / l);
    m = Math.min(m, w);
  }
  return m;
}

// ---- how many floors a country has, and what is on each. Three up or down is where it tails off, not where it stops
const tail = (r, n) => {
  while (n < 3 && r.p(0.45)) n++;
  while (n >= 3 && r.p(0.16)) n++;
  return n;
};
const stacks = new Map();
export const forget = () => {
  stacks.clear();
  gaps.clear();
  forgetMalls();
};
export function stack(i, j) {
  const D = district(i, j),
    key = D.land + D.type;
  let s = stacks.get(key);
  if (s) return s;
  const r = rng(hash(D.lu, D.lv, 900)),
    f = new Map([[0, D.type]]);
  if (D.type === 'market') {
    const up = tail(r, 1);
    for (let k = 1; k <= up; k++) f.set(k, 'market');
    if (r.p(0.8)) {
      const n = tail(r, 1),
        w = r.p(0.65) ? 'warren' : 'classic';
      for (let k = 1; k <= n; k++) f.set(-k, k === 1 || r.p(0.7) ? w : w === 'warren' ? 'classic' : 'warren');
    }
  } else if (D.type === 'warren') {
    const up = r.p(0.6) ? tail(r, 1) : 0,
      dn = r.p(0.75) ? tail(r, 1) : 0;
    for (let k = 1; k <= up; k++) f.set(k, 'warren');
    for (let k = 1; k <= dn; k++) f.set(-k, k > 1 && r.p(0.35) ? 'classic' : 'warren');
  } else if (D.type === 'classic' && r.p(0.3)) f.set(-1, 'warren'); // the famous ones go on for ever sideways. They do not go up
  if (!SHAPED[D.type]) f.old = 1;
  stacks.set(key, (s = f));
  return s;
}
// not everywhere has anything in it. Along the edges of a country some blocks are rock, with a way to crawl through
const gaps = new Map();
export function gapAt(i, j) {
  const q = i + ',' + j;
  let g = gaps.get(q);
  if (g !== undefined) return g;
  if (gaps.size > 60000) gaps.clear();
  const D = district(i, j);
  g =
    D.type !== 'market' &&
    Math.abs(i) + Math.abs(j) > 1 &&
    hash01(i, j, 990) < (TUNE.rock ?? 0.3) &&
    [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ].some(([a, b]) => district(i + a, j + b).land !== D.land);
  gaps.set(q, g);
  return g;
}
export const floorOf = (i, j, k) => (!k && gapAt(i, j) ? 'gap' : stack(i, j).get(k)); // 0..1: how solid it is here

// ---- where ways cross from one block to the next. Both sides ask the same question and get the same answer
const sides = (ax, i, j) =>
  ax
    ? [
        [i - 1, j],
        [i, j],
      ]
    : [
        [i, j - 1],
        [i, j],
      ];
const chosen = (i, j) => (hash01(i, j, 901) < 0.5 ? 0 : 1); // each block always keeps one of these two, which joins the whole country up
export function gate(ax, i, j, k = 0) {
  // [{t: along the side, hw, kind}]
  const [[a, b], [c, d]] = sides(ax, i, j),
    A = stack(a, b),
    B = stack(c, d),
    ka = floorOf(a, b, k),
    kb = floorOf(c, d, k),
    r = rng(hash(i, j, 910 + ax, k));
  if (!ka || !kb || (k && (A.old || B.old))) return [];
  if (!SHAPED[ka] && !SHAPED[kb]) return null; // neither side is one of these: gen.js knows
  if ((ka === 'market') !== (kb === 'market')) {
    if (k) return [];
    const g = building(...(ka === 'market' ? [a, b] : [c, d])).gates.get(ax + ',' + i + ',' + j);
    return g ? [g] : [];
  } // it decided where its own ways in are
  if (ka === 'gap' || kb === 'gap') return [{ t: r.r(0.3, 0.7), hw: 0.5, kind: 'crawl' }];
  if (ka !== kb) return [{ t: r.p(0.5) ? 0.27 : 0.73, hw: r.p(0.4) ? 1.6 : 0.8, kind: 'door' }];
  const keep = chosen(c, d) === ax;
  if (ka === 'market') return [];
  if (ka === 'warren') {
    const L = [];
    if (keep || r.p(0.55)) L.push({ t: r.r(0.2, 0.32), hw: 0.8, kind: 'way' });
    if (!L.length || r.p(0.5)) if (keep || r.p(0.75)) L.push({ t: r.r(0.68, 0.8), hw: 0.8, kind: 'way' });
    return L;
  }
  const L = [
    [0.05, 0.3],
    [0.36, 0.64],
    [0.7, 0.95],
  ]
    .filter((_, n) => n === 1 || r.p(0.8))
    .map(([a, b]) => {
      const x = a + (b - a) * r.r(0, 0.3),
        y = b - (b - a) * r.r(0, 0.3);
      return { t: (x + y) / 2, hw: (y - x) * S * 0.47, kind: 'open' };
    });
  return L;
}
// ---- a way: from a middle point out to each crossing, bending as it goes. What it leaves is cut up into rooms
export function net(quad, C, ends, r, o) {
  // ends: points on the edge of quad. o: w half width, bends, sway, room [min, max], deep
  const out = [];
  if (!ends.length) return [{ p: quad, role: 'room' }];
  const A = ends.map(e => ({ e, a: Math.atan2(e.z - C.z, e.x - C.x) })).sort((p, q) => p.a - q.a),
    n = A.length;
  A.forEach((q, i) => {
    let sec = quad;
    if (n > 1)
      for (const s of [1, -1]) {
        const o2 = A[(i + s + n) % n];
        let gap = (o2.a - q.a) * s;
        while (gap <= 1e-6) gap += Math.PI * 2;
        const b = q.a + (s * gap) / 2;
        sec = clip(sec, C, Math.sin(b) * s, -Math.cos(b) * s);
      }
    if (!ok(sec)) return;
    const len = Math.hypot(q.e.x - C.x, q.e.z - C.z),
      m = len > o.w * 5 ? o.bends(r, len) : 0,
      ux = (q.e.x - C.x) / len,
      uz = (q.e.z - C.z) / len,
      P = [C];
    const ph = r() * 6.28,
      turns = (r.r(0.55, 1.15) * len) / (o.wave || 1e9),
      one = r.p(0.5) ? 1 : -1;
    for (let k = 1; k <= m; k++) {
      const u = k / (m + 1),
        t = u * len,
        s = (o.wave ? Math.sin(ph + u * turns * 6.28) * Math.min(1, u * 3, (1 - u) * 3) : one * r.r(0.35, 1)) * o.sway;
      P.push(V(C.x + ux * t - uz * s, C.z + uz * t + ux * s));
    }
    P.push(q.e);
    let rest = sec;
    for (let k = 0; k < P.length - 1; k++) {
      const a = P[k],
        b = P[k + 1],
        l = Math.hypot(b.x - a.x, b.z - a.z) || 1,
        dx = (b.x - a.x) / l,
        dz = (b.z - a.z) / l;
      let here = rest;
      if (k < P.length - 2) {
        const c = P[k + 2],
          l2 = Math.hypot(c.x - b.x, c.z - b.z) || 1;
        let nx = dx + (c.x - b.x) / l2,
          nz = dz + (c.z - b.z) / l2;
        const h = Math.hypot(nx, nz);
        nx /= h;
        nz /= h;
        [rest, here] = both(rest, b, nx, nz);
      }
      if (!ok(here)) continue;
      const L = V(a.x - dz * o.w, a.z + dx * o.w),
        R = V(a.x + dz * o.w, a.z - dx * o.w);
      let [left, mid2] = both(here, L, -dz, dx),
        right;
      [right, mid2] = both(mid2, R, dz, -dx);
      if (ok(mid2)) out.push({ p: mid2, role: 'way', a, b, dx, dz, first: k === 0 });
      for (const [q2, s] of [
        [left, 1],
        [right, -1],
      ])
        if (ok(q2)) rooms(q2, a, dx, dz, s, r, o, out);
    }
  });
  return out;
}
// two pieces that make one good shape between them are one room. Bends leave a lot of thin wedges, and nobody builds those
function hull(P) {
  P = P.slice().sort((a, b) => a.x - b.x || a.z - b.z);
  const half = L => {
    const h = [];
    for (const v of L) {
      while (
        h.length > 1 &&
        (h[h.length - 1].x - h[h.length - 2].x) * (v.z - h[h.length - 2].z) -
          (h[h.length - 1].z - h[h.length - 2].z) * (v.x - h[h.length - 2].x) <=
          1e-4
      )
        h.pop();
      h.push(v);
    }
    h.pop();
    return h;
  };
  return [...half(P), ...half(P.reverse())];
}
export function merge(L, role, max) {
  const C = L.filter(c => c.role === role),
    rest = L.filter(c => c.role !== role),
    memo = new Map();
  let id = 0;
  const know = c => {
    c.A = area(c.p);
    c.T = thick(c.p);
    c.id = id++;
    c.m = mid(c.p);
    c.r = Math.max(...c.p.map(v => Math.hypot(v.x - c.m.x, v.z - c.m.z)));
    return c;
  };
  C.forEach(know);
  const join = (a, b) => {
    const k = a.id < b.id ? a.id * 4096 + b.id : b.id * 4096 + a.id;
    let q = memo.get(k);
    if (q !== undefined) return q;
    q = null;
    if (a.A + b.A <= max && Math.hypot(a.m.x - b.m.x, a.m.z - b.m.z) < a.r + b.r) {
      const h = hull([...a.p, ...b.p]),
        A = area(h);
      if (A - a.A - b.A < 1e-4 * A) q = { h, T: thick(h) };
    }
    memo.set(k, q);
    return q;
  };
  for (;;) {
    let best = null,
      bs = 0;
    for (const a of C) {
      if (a.T > 3.6 && a.A > max * 0.3) continue;
      for (const b of C) {
        if (a === b) continue;
        const q = join(a, b);
        if (!q) continue;
        const g = q.T - a.T + 4 - Math.min(4, a.T);
        if (g > bs) {
          bs = g;
          best = [a, b, q];
        }
      }
    }
    if (!best) break;
    const [a, b, q] = best;
    C.splice(C.indexOf(b), 1);
    a.p = q.h;
    know(a);
  }
  return [...rest, ...C];
}
function rooms(p, a, dx, dz, s, r, o, out) {
  // side rooms: sliced across the way, then once more behind if they run too deep
  const f = v => (v.x - a.x) * dx + (v.z - a.z) * dz,
    g = v => ((v.x - a.x) * -dz + (v.z - a.z) * dx) * s;
  let lo = Math.min(...p.map(f)),
    hi = Math.max(...p.map(f)),
    rest = p,
    at = lo;
  while (hi - at > o.room[1] * 1.15) {
    at += Math.min(r.r(...o.room), hi - at - o.room[0] * 0.7);
    const k = V(a.x + dx * at, a.z + dz * at),
      [on, was] = both(rest, k, dx, dz);
    if (ok(was)) deep(was);
    rest = on;
    if (!ok(rest)) return;
  }
  deep(rest);
  function deep(q) {
    const d = Math.max(...q.map(g));
    if (d > o.w + o.deep * 1.45) {
      const c = o.w + o.deep * r.r(0.8, 1.15),
        m = V(a.x - dz * c * s, a.z + dx * c * s),
        [back, front] = both(q, m, -dz * s, dx * s);
      if (ok(front)) out.push({ p: front, role: 'room' });
      if (ok(back)) out.push({ p: back, role: 'back' });
    } else out.push({ p: q, role: 'room' });
  }
}

export const along = (a, b, t) => mix(a, b, t);
export const quadOf = (i, j) => [pt(i, j), pt(i + 1, j), pt(i + 1, j + 1), pt(i, j + 1)];
const EDGE = (i, j) => [
  [0, i, j, pt(i, j), pt(i + 1, j)],
  [1, i + 1, j, pt(i + 1, j), pt(i + 1, j + 1)],
  [0, i, j + 1, pt(i, j + 1), pt(i + 1, j + 1)],
  [1, i, j, pt(i, j), pt(i, j + 1)],
];

// ---- which pieces touch, and what is between them
const WAY = { road: 1, yard: 1, street: 1, gallery: 1, bridge: 1, hall: 1, pass: 1, crawl: 1, entry: 1 };
export const tight = (x, z, k) => noise(x / 36, z / 36, 1650 + k); // some stretches are close and some are open, and you walk from the one into the other
export function joinUp(L, kind, i, j, k, st, sides0) {
  const r = rng(hash(i, j, 970, k));
  const R = L.map((c, n) => {
    const cc = mid(c.p);
    return {
      n,
      poly: c.p,
      gk: c.gk,
      chute: c.chute,
      box: [
        Math.min(...c.p.map(v => v.x)) - 0.05,
        Math.min(...c.p.map(v => v.z)) - 0.05,
        Math.max(...c.p.map(v => v.x)) + 0.05,
        Math.max(...c.p.map(v => v.z)) + 0.05,
      ],
      role: c.role,
      tall: c.tall,
      area: area(c.p),
      edges: c.p.map((a, m) => {
        const b = c.p[(m + 1) % c.p.length],
          len = Math.hypot(b.x - a.x, b.z - a.z),
          ux = (b.x - a.x) / len,
          uz = (b.z - a.z) / len;
        let nx = -uz,
          nz = ux;
        if ((cc.x - a.x) * nx + (cc.z - a.z) * nz < 0) {
          nx = -nx;
          nz = -nz;
        }
        return { ax: a.x, az: a.z, len, ux, uz, nx, nz, opens: [] };
      }),
    };
  });
  for (const q of R)
    if (
      !WAY[q.role] &&
      !q.gk &&
      q.role !== 'pit' &&
      q.role !== 'void' &&
      q.role !== 'open' &&
      (q.area < 3 || thick(q.poly) < (q.role === 'cell' ? 2.15 : 1.3)) &&
      !st.some(s => holds(q.poly, s))
    )
      q.role = 'solid'; // too thin to stand in: the wall is just thick there
  const pairs = [];
  for (let a = 0; a < R.length; a++)
    for (let b = a + 1; b < R.length; b++)
      if (
        R[a].box[0] < R[b].box[2] &&
        R[b].box[0] < R[a].box[2] &&
        R[a].box[1] < R[b].box[3] &&
        R[b].box[1] < R[a].box[3]
      )
        for (const e of R[a].edges)
          for (const f of R[b].edges) {
            if (e.nx * f.nx + e.nz * f.nz > -0.9999 || Math.abs((f.ax - e.ax) * e.nx + (f.az - e.az) * e.nz) > 0.01)
              continue;
            const s = (f.ax - e.ax) * e.ux + (f.az - e.az) * e.uz,
              t = s + (e.ux * f.ux + e.uz * f.uz) * f.len,
              lo = Math.max(0, Math.min(s, t)),
              hi = Math.min(e.len, Math.max(s, t));
            if (hi - lo > 0.3) pairs.push({ a: R[a], b: R[b], e, f, lo, hi, w: hi - lo });
          }
  const up = R.map((_, n) => n),
    root = n => (up[n] === n ? n : (up[n] = root(up[n]))),
    open = (p, s0, s1, what) => {
      p.done = 1;
      p.e.opens.push([s0, s1, what]);
      const g = s => (p.e.ax + p.e.ux * s - p.f.ax) * p.f.ux + (p.e.az + p.e.uz * s - p.f.az) * p.f.uz,
        a = g(s0),
        b = g(s1);
      p.f.opens.push([Math.min(a, b), Math.max(a, b), what]);
      if (what !== 'rail' && what !== 'edge' && what !== 'slot') up[root(p.a.n)] = root(p.b.n);
    };
  const gap = (p, w) => {
    if (kind === 'classic' && p.w < 2) return open(p, p.lo, p.hi, 'sky');
    /* a door frame with no wall round it is not a door */ w = Math.min(w, p.w - 0.3);
    const s = p.lo + 0.15 + r() * (p.w - 0.3 - w);
    open(p, s, s + w, 'door');
  };
  for (const p of pairs) {
    const A = p.a.role,
      B = p.b.role;
    if (A === 'solid' || B === 'solid') {
      p.done = 1;
      continue;
    }
    if (p.a.gk && p.a.gk === p.b.gk) {
      open(p, p.lo, p.hi, A === 'pit' || B === 'pit' ? 'edge' : 'sky');
      continue;
    }
    if (A === 'pit' || B === 'pit') {
      p.done = 1;
      continue;
    }
    if (A === 'void' || B === 'void') {
      if (A === B) open(p, p.lo, p.hi, 'sky');
      else if (WAY[A] || WAY[B]) open(p, p.lo, p.hi, 'rail');
      else p.done = 1;
    } else if (WAY[A] && WAY[B]) open(p, p.lo, p.hi, 'sky');
  }
  const doors = pairs
    .filter(
      p =>
        !p.done &&
        p.w > 1.3 &&
        ((p.a.role === 'yard' && p.b.role === 'house') || (p.b.role === 'yard' && p.a.role === 'house')),
    )
    .map(p => [r(), p])
    .sort((a, b) => a[0] - b[0])
    .map(q => q[1]);
  if (doors.length) {
    const two = r.p(0.4) ? 2 : 1;
    doors.forEach((p, n) => {
      if (n < two) gap(p, 1);
      else p.done = 1;
    });
  } // a front door, and sometimes a back one
  const RAW = { crawl: 1, entry: 1 };
  for (const p of pairs)
    if (
      !p.done &&
      p.w > 0.6 &&
      (RAW[p.a.role] || RAW[p.b.role]) &&
      !(WAY[p.a.role] && WAY[p.b.role]) &&
      kind === 'market'
    ) {
      p.done = 0;
      open(p, p.lo + 0.04, p.hi - 0.04, 'door');
    } // a tunnel comes straight through whatever wall it meets
  if (kind === 'classic')
    for (const p of pairs) {
      if (p.done || p.w < 1.2) continue;
      const x = r(),
        n = tight(p.e.ax, p.e.az, k),
        a = n > 0.53 ? 0.1 : n > 0.42 ? 0.26 : 0.5,
        b = a + (n > 0.53 ? 0.16 : 0.32);
      if (x < a) open(p, p.lo, p.hi, 'sky');
      else if (x < b) {
        const w = p.w * r.r(0.35, 0.75),
          end = r.p(0.75) ? (r.p(0.5) ? p.lo : p.hi - w) : p.lo + (p.w - w) * r(),
          near = 0.7;
        /* a wall, or no wall. Not a stick */ open(
          p,
          end - p.lo < near ? p.lo : end,
          p.hi - end - w < near ? p.hi : end + w,
          'sky',
        );
      }
    }
  for (const p of pairs
    .filter(
      p => !p.done && p.w > 1.15 && p.a.role !== 'house' && p.b.role !== 'house' && WAY[p.a.role] !== WAY[p.b.role],
    )
    .sort((a, b) => b.w - a.w)) {
    const q = WAY[p.a.role] ? p.b : p.a;
    if (q.got) continue;
    if (q.role === 'back' && r.p(0.5)) continue;
    q.got = 1;
    if (q.role === 'shop') {
      const w = p.w * r.r(0.45, 0.85),
        s = p.lo + (p.w - w) / 2;
      open(p, s, s + w, 'door');
    } else gap(p, 0.95);
  }
  for (const p of pairs
    .filter(p => !p.done && p.w > 1.15)
    .map(p => [r(), p])
    .sort((a, b) => a[0] - b[0])
    .map(q => q[1]))
    if (
      (p.a.role !== 'void' && p.b.role !== 'void' && root(p.a.n) !== root(p.b.n)) ||
      r.p(kind === 'warren' ? 0.14 : 0.06)
    )
      gap(p, 0.95);
  if (kind === 'warren' || kind === 'basement' || kind === 'classic')
    for (const p of pairs)
      if (!p.done && p.w > 2 && p.a.role !== 'void' && p.b.role !== 'void' && r.p(0.24)) {
        const w = Math.min(p.w - 0.5, r.r(1.1, 2.2)),
          s = p.lo + 0.25 + r() * (p.w - 0.5 - w);
        open(p, s, s + w, 'slot');
      } // up under the ceiling, where nothing on two legs can use it
  if (kind !== 'market' && !sides0) for (const [ax, a, b] of EDGE(i, j)) rimOpen(R, ax, a, b, gate(ax, a, b, k) || []);
  return { kind, rooms: R, stairs: st, root };
}
const rimOpen = (R, ax, a, b, G) => sideOpen(R, pt(a, b), ax ? pt(a, b + 1) : pt(a + 1, b), G);
export function sideOpen(R, p, q, G) {
  const len = Math.hypot(q.x - p.x, q.z - p.z),
    ux = (q.x - p.x) / len,
    uz = (q.z - p.z) / len;
  for (const g of G) {
    const s0 = g.t * len - g.hw,
      s1 = g.t * len + g.hw;
    for (const c of R)
      if (c.role !== 'solid')
        for (const e of c.edges) {
          if (Math.abs(e.ux * uz - e.uz * ux) > 0.001 || Math.abs((e.ax - p.x) * uz - (e.az - p.z) * ux) > 0.02)
            continue;
          const o = (p.x - e.ax) * e.ux + (p.z - e.az) * e.uz,
            sg = e.ux * ux + e.uz * uz,
            x = o + sg * s0,
            y = o + sg * s1,
            lo = Math.max(0, Math.min(x, y)),
            hi = Math.min(e.len, Math.max(x, y));
          if (hi - lo > 0.3) {
            e.opens.push([lo, hi, c.role === 'void' || c.role === 'pit' ? 'sky' : 'out']);
            c.out = 1;
            (g.to ||= []).push(c.n);
          }
        }
  }
}
