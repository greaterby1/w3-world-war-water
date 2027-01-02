// Stairs between storeys, and the holes they need.
import { hash01 } from '../../core/rng.js';
import { S } from '../../core/size.js';
import { tilesIn } from '../fold/slice.js';
import { mallsNear } from '../fold/malls.js';
import { inside as plan, mallFloor, mallStairs } from '../fold.js';
import { AIR, area, both, flights, has } from './outline.js';
import { back, floor, links, over, sides, under } from './floors.js';
import { LIKES, RUNGS, shapes } from './ways.js';
import { room } from '../build.js';

// ---- stairs. On top of one another when a stairwell goes on up, if there is any way to do that
export const BARE = { landing: 1, bridge: 1, gallery: 1, crawl: 1 },
  DROP = 0.48; // half the width of a hole with a ladder in it
const SHUT = { slot: 1, rail: 1, window: 1, edge: 1 },
  STEP = 0.45, // how closely to look for a place
  NEAR = 14, // and how many of those to either side
  WIDE = 28, // when there is nothing
  FAR = WIDE * STEP,
  GAP = 0.27, // half of somebody, and a little over
  RAIL = 0.1, // how far the rail round a hole stands out from it
  SIZE = 5; // rooms are looked over on a grid of this many to the metre
// from the way's own measure to the building's
export const spot = (q, a, b) => [q.x + q.dx * a - q.dz * b, q.z + q.dz * a + q.dx * b];
const box = (q, [a, b, c, d]) =>
  [
    [a, c],
    [b, c],
    [b, d],
    [a, d],
  ].map(([i, j]) => spot(q, i, j));
// do two turned boxes keep this far apart
const apart = (A, B, m) =>
  [A, B].some(P =>
    [0, 1, 2, 3].some(i => {
      const [ax, az] = P[i],
        [bx, bz] = P[(i + 1) % 4],
        l = Math.hypot(bx - ax, bz - az) || 1,
        nx = (bz - az) / l,
        nz = -(bx - ax) / l,
        d = ([x, z]) => x * nx + z * nz;
      return Math.min(...A.map(d)) > Math.max(...B.map(d)) + m || Math.min(...B.map(d)) > Math.max(...A.map(d)) + m;
    }),
  );
const axis = R =>
  (R.ax ||= R.poly
    .map((a, i) => {
      const b = R.poly[(i + 1) % R.poly.length],
        l = Math.hypot(b.x - a.x, b.z - a.z);
      return [l, (b.x - a.x) / l, (b.z - a.z) / l];
    })
    .sort((a, b) => b[0] - a[0])[0]);
const fits = (R, q, b, m) => box(q, b).every(([x, z]) => has(R.poly, x, z, m));
// nobody's door opens on to the side of it
const clear = (R, q, [a, b, c, d]) =>
  R.segs.every(g => {
    if (SHUT[g.what] || Math.hypot(g.a.x - g.b.x, g.a.z - g.b.z) > 2.6) return true;
    const x = (g.a.x + g.b.x) / 2 + g.nx * 0.55 - q.x,
      z = (g.a.z + g.b.z) / 2 + g.nz * 0.55 - q.z,
      i = x * q.dx + z * q.dz,
      j = -x * q.dz + z * q.dx;
    return i < a - 0.3 || i > b + 0.3 || j < c - 0.35 || j > d + 0.35;
  });
// where in an empty room somebody could stand. It is asked about again and again, and never changes
const bare = R => {
  if (R.bareOf === R.poly) return R.bare0;
  const P = R.poly,
    X = P.map(v => v.x),
    Z = P.map(v => v.z),
    x0 = Math.min(...X),
    z0 = Math.min(...Z),
    nx = Math.ceil((Math.max(...X) - x0) * SIZE) + 1,
    nz = Math.ceil((Math.max(...Z) - z0) * SIZE) + 1,
    g = new Uint8Array(nx * nz);
  for (let j = 0; j < nz; j++)
    for (let i = 0; i < nx; i++) if (has(P, x0 + i / SIZE, z0 + j / SIZE, 0.11 + GAP - 0.02)) g[j * nx + i] = 1;
  R.bareOf = P;
  return (R.bare0 = { x0, z0, nx, nz, g });
};
// with something this size standing in the room, can you still walk from every way in to every other, and to the foot (or the head) of it
function walks(R, q, b, x1, z1, more) {
  const { x0, z0, nx, nz, g: empty } = bare(R),
    g = empty.slice(),
    all = [[q, b], ...(more || [])];
  for (const [q, b] of all) {
    // only the part of the grid it could reach
    const C = box(q, [b[0] - GAP, b[1] + GAP, b[2] - GAP, b[3] + GAP]),
      X = C.map(c => c[0]),
      Z = C.map(c => c[1]),
      i0 = Math.max(0, Math.floor((Math.min(...X) - x0) * SIZE) - 1),
      i1 = Math.min(nx - 1, Math.ceil((Math.max(...X) - x0) * SIZE) + 1),
      j0 = Math.max(0, Math.floor((Math.min(...Z) - z0) * SIZE) - 1),
      j1 = Math.min(nz - 1, Math.ceil((Math.max(...Z) - z0) * SIZE) + 1);
    for (let j = j0; j <= j1; j++)
      for (let i = i0; i <= i1; i++) {
        const x = x0 + i / SIZE,
          z = z0 + j / SIZE,
          a = (x - q.x) * q.dx + (z - q.z) * q.dz,
          c = -(x - q.x) * q.dz + (z - q.z) * q.dx;
        if (!(a < b[0] - GAP || a > b[1] + GAP || c < b[2] - GAP || c > b[3] + GAP)) g[j * nx + i] = 0;
      }
  }
  const near = (x, z, r) => {
    let k = -1,
      m = r;
    const ci = Math.round((x - x0) * SIZE),
      cj = Math.round((z - z0) * SIZE),
      n = Math.ceil(r * SIZE);
    for (let j = Math.max(0, cj - n); j <= Math.min(nz - 1, cj + n); j++)
      for (let i = Math.max(0, ci - n); i <= Math.min(nx - 1, ci + n); i++) {
        const d = Math.hypot(x0 + i / SIZE - x, z0 + j / SIZE - z);
        if (g[j * nx + i] && d < m) {
          m = d;
          k = j * nx + i;
        }
      }
    return k;
  };
  const from = near(x1, z1, 0.45);
  if (from < 0) return false;
  const Q = [from];
  g[from] = 2;
  for (let n = 0; n < Q.length; n++) {
    const k = Q[n],
      i = k % nx;
    for (const t of [i && k - 1, i < nx - 1 && k + 1, k - nx, k + nx]) if (t > 0 && g[t] === 1) (Q.push(t), (g[t] = 2));
  }
  return R.segs.every(s => {
    if (SHUT[s.what]) return true;
    const l = Math.hypot(s.a.x - s.b.x, s.a.z - s.b.z);
    if (l < 0.7) return true;
    // the middle of it has to be clear, and if it is wide, more than one part of it
    const w = Math.min(0.5, l / 2 - 0.35),
      at = (t, d, r) => near(s.a.x + (s.b.x - s.a.x) * t + s.nx * d, s.a.z + (s.b.z - s.a.z) * t + s.nz * d, r);
    for (const t of [0.5 - w / l, 0.5, 0.5 + w / l]) {
      const k = at(t, 0.42, 0.3);
      if (k < 0 || g[k] !== 2) return false;
    }
    if (l > 2.4)
      for (const t of [0.25, 0.75]) {
        const k = at(t, 0.5, 0.8);
        if (k >= 0 && g[k] !== 2) return false;
      }
    return true;
  });
}
// every way up and down the plan wants on a floor
export const planned = (who, k) => (who.t ? floor(who, k)?.stairs : mallStairs(who.m, k)) || [];
const wider = ([a, b, c, d]) => [a - RAIL, b + RAIL, c - RAIL, d + RAIL],
  LID = [-DROP - RAIL, DROP + RAIL, -DROP - RAIL, DROP + RAIL], // a hole with a ladder in it
  ROOMY = [-1.1, 1.3, -0.8, 0.8]; // and what you need round it
const same = (a, b) => Math.hypot(a.x - b.x, a.z - b.z) < 0.1,
  climbs = (who, k, s, d) => planned(who, k).some(q => q.d === d && !q.ramp && same(q, s));
export function flight(who, s, k) {
  // from floor k to the one above it
  const id = (who.t ? who.t.id : 'm' + who.m.id) + '|' + s.x.toFixed(1) + ',' + s.z.toFixed(1) + '|' + k;
  let f = flights.get(id);
  if (f !== undefined) return f;
  if (flights.size > 6000) flights.clear();
  f = null;
  const A = floor(who, k),
    B = floor(who, k + 1);
  if (!A || !B) {
    flights.set(id, null);
    return null;
  }
  // it has to go between the same two parts of the building as the plan meant, or whoever was to get in by it cannot
  const part = (F, n) => {
      const p = who.t ? plan(who.t, n) : mallFloor(who.m, n),
        R = under(F, s.x, s.z);
      if (!R || !p?.root) return () => true;
      // places with a way out of their own are as good as each other
      const r = p.root(R.n);
      return q => p.root(q.n) === r || !!(p.way?.has(r) && p.way.has(p.root(q.n)));
    },
    inA = part(A, k),
    inB = part(B, k + 1),
    may = q => !AIR[q.role] && !q.slope && !BARE[q.role],
    L = A.L.filter(q => may(q) && inA(q) && has(q.poly, s.x, s.z, -FAR)),
    U = B.L.filter(q => may(q) && inB(q) && has(q.poly, s.x, s.z, -FAR)),
    below = climbs(who, k, s, -1) ? flight(who, s, k - 1) : null,
    // and of two that could be in each other's way, one is settled first and the other keeps clear of it
    first = q => q.x * 1.371 + q.z < s.x * 1.371 + s.z,
    before = n =>
      [n - 1, n].flatMap(j =>
        planned(who, n)
          .filter(q => !q.ramp && !same(q, s) && first(q) && q.d === (j === n ? 1 : -1))
          .map(q => flight(who, q, j))
          .filter(Boolean)
          .map(f => [
            f,
            f.W ? (j === n ? f.W.body : wider(f.W.hole)) : LID,
            box(f, f.W ? (j === n ? f.W.low : f.W.high) : ROOMY),
          ]),
      ),
    near1 = before(k),
    near2 = before(k + 1),
    taken = below && box(below, below.W ? below.W.high : ROOMY),
    luck = n => hash01(Math.round(s.x * 10) + k * 7919, Math.round(s.z * 10), 1710 + n);
  // would this one do here. It is asked of both floors
  const ok = (a, b, q, W, on) => {
    if (!fits(a, q, W.low, 0.17) || !fits(b, q, W.high, 0.17)) return false;
    const C = box(q, W.low),
      D = box(q, W.high);
    if (taken && !on && (!apart(C, taken, 0.5) || !apart(D, taken, 0.5))) return false;
    if (near1.some(q => !apart(C, q[2], 0.2)) || near2.some(q => !apart(D, q[2], 0.2))) return false;
    return clear(a, q, W.low) && clear(b, q, W.high);
  };
  const past = (a, b, q, W, on) => {
    const i = W.way[0],
      o = W.way[W.way.length - 1],
      also = [...near1, ...(below && !on ? [[below, below.W ? wider(below.W.hole) : LID]] : [])];
    return (
      walks(a, q, W.body, ...spot(q, i[0], i[2]), also) && walks(b, q, wider(W.hole), ...spot(q, o[0], o[2]), near2)
    );
  };
  // straight on up from the last one
  if (below?.W) {
    const W = below.W,
      q = { x: below.x, z: below.z, dx: below.dx, dz: below.dz };
    if (W.coil) {
      // where you got off the last one is where you get on to this one
      q.dx = -below.dz * W.m;
      q.dz = below.dx * W.m;
    }
    const a = below.up,
      b = U.find(R => ok(a, R, q, W, 1));
    if (b && past(a, b, q, W, 1)) f = { ...q, W, low: a, up: b, on: 1 };
  }
  if (!f) {
    // the plan only says roughly where
    const places = (from, to) => {
      const P = [];
      for (const a of L)
        for (const b of U) {
          const p = both(a.poly, b.poly);
          if (!p || area(p) < 3) continue;
          const [, u, v] = axis(a);
          for (let i = -to; i <= to; i++)
            for (let j = -to; j <= to; j++) {
              if (Math.max(Math.abs(i), Math.abs(j)) < from) continue;
              const x = s.x + (u * i - v * j) * STEP,
                z = s.z + (v * i + u * j) * STEP;
              if (has(p, x, z, 0.4)) P.push([i * i + j * j + (a.role === 'hall' ? 9 : 0), x, z, a, b]);
            }
        }
      return P.sort((a, b) => a[0] - b[0]);
    };
    let P = places(0, NEAR);
    const close = P;
    const like = LIKES[A.kind] || LIKES.office,
      // what this kind of place likes, in an order of its own
      order = ['straight', 'landing', 'well', 'corkscrew', 'ramp', 'switchback']
        .map((kind, i) => [like[kind] ? Math.pow(luck(i), 1 / like[kind]) : luck(i) - 1, kind])
        .sort((a, b) => b[0] - a[0])
        .map(q => q[1]);
    order.push('steep');
    if (luck(8) < (RUNGS[A.kind] || 0)) order.unshift('ladder');
    const turns = R => {
      const e = axis(R),
        D = [
          [e[1], e[2]],
          [-e[1], -e[2]],
          [-e[2], e[1]],
          [e[2], -e[1]],
        ];
      if (luck(9) < 0.5) D.reverse();
      return D;
    };
    // up against a wall is a better place than the middle of the floor: how many sides of it are
    const lean = (R, q, b) => {
      const m = 0.42,
        X = (b[0] + b[1]) / 2,
        Z = (b[2] + b[3]) / 2;
      return (
        [
          [X, b[2] - m],
          [X, b[3] + m],
        ].some(([i, j]) => !has(R.poly, ...spot(q, i, j))) + (!has(R.poly, ...spot(q, b[1] + m, Z)) ? 1 : 0)
      );
    };
    // and then right up against it
    const snug = (a, b, q, W) => {
      for (const [i, j] of [
        [0, -1],
        [0, 1],
        [1, 0],
      ]) {
        if (
          has(
            a.poly,
            ...spot(
              q,
              i ? W.body[1] + 0.42 : (W.body[0] + W.body[1]) / 2,
              j < 0 ? W.body[2] - 0.42 : j ? W.body[3] + 0.42 : (W.body[2] + W.body[3]) / 2,
            ),
          )
        )
          continue;
        for (let n = 0; n < 8; n++) {
          const [x, z] = spot(q, i * 0.05, j * 0.05),
            t = { ...q, x, z };
          if (!ok(a, b, t, W)) break;
          q = t;
        }
      }
      return q;
    };
    const ladder = () => {
      for (const [, x, z, a, b] of P)
        for (const [dx, dz] of turns(a)) {
          const v = { x, z, dx, dz },
            t = [-DROP, DROP, -DROP, DROP],
            fine = R =>
              fits(R, v, t, 0.16) &&
              has(R.poly, x + dx * 1.1, z + dz * 1.1, 0.3) &&
              R.segs.every(
                g =>
                  Math.hypot((g.a.x + g.b.x) / 2 + g.nx * 0.4 - x, (g.a.z + g.b.z) / 2 + g.nz * 0.4 - z) > DROP + 0.5 ||
                  Math.hypot(g.a.x - g.b.x, g.a.z - g.b.z) > 3,
              ),
            C = box(v, ROOMY);
          if (
            (taken && !apart(C, taken, 0.2)) ||
            [...near1, ...near2].some(q => !apart(C, q[2], 0.2)) ||
            !fine(a) ||
            !fine(b)
          )
            continue;
          if (!walks(b, v, LID, ...spot(v, DROP + 0.5, 0), near2)) continue;
          return { ...v, low: a, up: b };
        }
      return null;
    };
    const find = kind => {
      for (const Ws of shapes(kind)) {
        let best = null,
          m = 1e9,
          n = 0;
        for (const [d, x, z, a, b] of P) {
          if (d * 0.05 - 4 > m || n > 24) break;
          for (const [dx, dz] of turns(a))
            for (const W of Ws) {
              const X = (W.body[0] + W.body[1]) / 2,
                q = { x: x - dx * X, z: z - dz * X, dx, dz };
              if (!ok(a, b, q, W)) continue;
              n++;
              const v = d * 0.05 - lean(a, q, W.body) * 1.2 - lean(b, q, W.hole) * 0.8;
              if (v >= m) continue;
              const t = snug(a, b, q, W),
                h = past(a, b, t, W) ? t : past(a, b, q, W) ? q : null;
              if (!h) continue;
              m = v;
              best = { ...h, W, low: a, up: b };
            }
        }
        if (best) return best;
      }
      return null;
    };
    const any = () => {
      for (const kind of order) if ((f = kind === 'ladder' ? ladder() : find(kind))) return f;
      return null;
    };
    // near by, then further off, and a ladder when there is no room for stairs in either
    if (!any()) {
      const off = places(NEAR + 1, WIDE);
      P = off;
      if (!any()) {
        P = close;
        f = ladder();
        P = off;
        f ||= ladder();
      }
    }
  }
  if (f) Object.assign(f, { k, y0: A.base, y1: B.base });
  flights.set(id, f);
  return f;
}
// does another one set off from the head of this one
export const goesOn = (who, s, f) => climbs(who, f.k + 1, s, 1) && !!flight(who, s, f.k + 1)?.on;

// ---- the rooms themselves
export function make(ci, cj, k) {
  const L = [],
    add = F => {
      if (F) for (const R of F.L) L.push(R);
    };
  for (const t of tilesIn(ci, cj)) add(floor({ t }, k));
  for (const M of mallsNear({ x: (ci + 0.5) * S, z: (cj + 0.5) * S }, 60)) {
    for (const F of [floor({ m: M }, k), k ? null : links(M)])
      if (F) for (const R of F.L) if (Math.floor(R.at.x / S) === ci && Math.floor(R.at.z / S) === cj) L.push(R);
  }
  return L.map(R => {
    const Q = room(R, ci, cj);
    if (R.role === 'camp') Q.camp = true;
    if (R.role === 'way') Q.way = 1;
    return Q;
  });
}
// which sides are open to somebody
export function holesIn(P) {
  if (P.E) return P.E;
  const poly = P.poly,
    m = poly.length;
  const segs = [];
  for (const s of sides(P)) {
    const q = over(P, s);
    if (q && !(AIR[q.role] && AIR[P.role] && s.what !== 'sky'))
      for (const t of back(q, P, s)) segs.push({ ...s, ...t, q });
  }
  const E = poly.map((a, i) => {
    const b = poly[(i + 1) % m],
      l = Math.hypot(b.x - a.x, b.z - a.z),
      ux = (b.x - a.x) / l,
      uz = (b.z - a.z) / l;
    return { a, l, ux, uz, nx: -uz, nz: ux, opens: [] };
  });
  for (const s of segs) {
    let b = null,
      bd = 0.05;
    for (const e of E) {
      const d = Math.max(
        Math.abs((s.a.x - e.a.x) * e.nx + (s.a.z - e.a.z) * e.nz),
        Math.abs((s.b.x - e.a.x) * e.nx + (s.b.z - e.a.z) * e.nz),
      );
      if (d < bd) {
        const c = ((s.a.x + s.b.x) / 2 - e.a.x) * e.ux + ((s.a.z + s.b.z) / 2 - e.a.z) * e.uz;
        if (c > 0 && c < e.l) {
          bd = d;
          b = e;
        }
      }
    }
    if (!b) continue;
    const g = p => (p.x - b.a.x) * b.ux + (p.z - b.a.z) * b.uz,
      u = g(s.a),
      v = g(s.b);
    b.opens.push({ s0: Math.max(0, Math.min(u, v)), s1: Math.min(b.l, Math.max(u, v)), what: s.what, q: s.q });
  }
  for (const e of E) {
    e.opens.sort((a, b) => a.s0 - b.s0);
    const J = [];
    for (const o of e.opens) {
      const p = J[J.length - 1];
      if (p && p.q === o.q && p.what === o.what && o.s0 - p.s1 < 0.03) p.s1 = Math.max(p.s1, o.s1);
      else if (p && o.s0 < p.s1 - 0.02) {
        if (o.s1 - p.s1 > 0.5) J.push({ ...o, s0: p.s1 });
      } else if (o.s1 - o.s0 > (o.what === 'sky' ? 0.04 : 0.3)) J.push({ ...o });
    }
    e.opens = J;
  }
  return (P.E = E);
}
