// Stairs between storeys, and the holes they need.
import { hash01 } from '../../core/rng.js';
import { S } from '../../core/size.js';
import { tilesIn } from '../fold/slice.js';
import { mallsNear } from '../fold/malls.js';
import { AIR, area, both, flights, has } from './outline.js';
import { back, floor, links, over, sides } from './floors.js';
import { room } from '../build.js';

// ---- stairs. Always on top of one another when a stairwell goes on up, so there is somewhere to walk round
export const BARE = { landing: 1, bridge: 1, gallery: 1, crawl: 1 },
  RUNS = [3.7, 3.2, 2.7],
  WIDE = 0.5,
  DROP = 0.48; // half the width of a flight; half the width of a hole with a ladder in it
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
  const L = A.L.filter(q => !AIR[q.role] && !q.slope && !BARE[q.role] && has(q.poly, s.x, s.z, -6)),
    U = B.L.filter(q => !AIR[q.role] && !q.slope && !BARE[q.role] && has(q.poly, s.x, s.z, -6)),
    below = A.stairs.some(q => q.d < 0 && !q.ramp && Math.hypot(q.x - s.x, q.z - s.z) < 0.1)
      ? flight(who, s, k - 1)
      : null;
  const axis = R =>
      (R.ax ||= R.poly
        .map((a, i) => {
          const b = R.poly[(i + 1) % R.poly.length],
            l = Math.hypot(b.x - a.x, b.z - a.z);
          return [l, (b.x - a.x) / l, (b.z - a.z) / l];
        })
        .sort((a, b) => b[0] - a[0])[0]),
    P = [];
  const clear = (R, q, a, b, w) =>
    R.segs.every(g => {
      const x = (g.a.x + g.b.x) / 2 + g.nx * 0.55 - q.x,
        z = (g.a.z + g.b.z) / 2 + g.nz * 0.55 - q.z,
        i = x * q.dx + z * q.dz,
        j = -x * q.dz + z * q.dx;
      return Math.hypot(g.a.x - g.b.x, g.a.z - g.b.z) > 2.6 || i < a - 0.3 || i > b + 0.3 || Math.abs(j) > w + 0.35;
    });
  const fits = (R, q, a, b, w, m) =>
      [
        [a, -w],
        [a, w],
        [b, -w],
        [b, w],
      ].every(([i, j]) => has(R.poly, q.x + q.dx * i - q.dz * j, q.z + q.dz * i + q.dx * j, m)),
    quads = R => {
      const e = axis(R),
        D = [
          [e[1], e[2]],
          [-e[1], -e[2]],
          [-e[2], e[1]],
          [e[2], -e[1]],
        ];
      if (hash01(Math.round(s.x * 10), Math.round(s.z * 10), 1710) < 0.5) D.reverse();
      return D;
    };
  // the plan only says roughly where. The nearest place to it with room on both floors, and nobody's door behind it
  for (const a of L)
    for (const b of U) {
      const p = both(a.poly, b.poly);
      if (!p || area(p) < 3) continue;
      const [, u, v] = axis(a);
      for (let i = -14; i <= 14; i++)
        for (let j = -14; j <= 14; j++) {
          const x = s.x + (u * i - v * j) * 0.45,
            z = s.z + (v * i + u * j) * 0.45;
          if (has(p, x, z, 0.4)) P.push([i * i + j * j + (a.role === 'hall' ? 9 : 0), x, z, a, b]);
        }
    }
  P.sort((a, b) => a[0] - b[0]);
  // and you have to be able to get past it, on one side or the other. Where a room carries on without a wall, that is no obstacle
  const open = (R, x, z) =>
      R.segs.some(
        g =>
          g.what === 'sky' &&
          Math.abs((x - g.a.x) * g.nx + (z - g.a.z) * g.nz) < 0.6 &&
          Math.hypot(x - (g.a.x + g.b.x) / 2, z - (g.a.z + g.b.z) / 2) <
            Math.hypot(g.a.x - g.b.x, g.a.z - g.b.z) / 2 + 0.1,
      ),
    past = (R, q, a, b, w) =>
      [-1, 1].some(g =>
        [a, (a + b) / 2, b].every(i => {
          const j = g * (w + 0.36),
            x = q.x + q.dx * i - q.dz * j,
            z = q.z + q.dz * i + q.dx * j;
          return has(R.poly, x, z, 0.4) || open(R, x, z);
        }),
      );
  const free = (q, r) => !below || Math.hypot(q.x - below.mx, q.z - below.mz) > r + below.r;
  if (below) {
    const q = { x: below.x, z: below.z, dx: below.dx, dz: below.dz, run: below.run, cut: below.cut },
      a = below.up,
      b = !below.turn && U.find(R => fits(R, q, q.cut, q.run + 0.85, WIDE + 0.08, 0.16));
    if (
      b &&
      fits(a, q, -0.75, q.run, WIDE + 0.08, 0.16) &&
      clear(a, q, -0.5, q.run, WIDE) &&
      clear(b, q, q.cut, q.run, WIDE) &&
      past(a, q, 0, q.run, WIDE) &&
      past(b, q, q.cut, q.run, WIDE)
    )
      f = { ...q, low: a, up: b };
  }
  if (!f)
    out: for (const [, x, z, a, b] of P)
      for (const [dx, dz] of quads(a))
        for (const run of RUNS) {
          const q = { x: x - (dx * run) / 2, z: z - (dz * run) / 2, dx, dz },
            cut = run * 0.42;
          if (
            !free({ x, z }, run / 2 + 1) ||
            !fits(a, q, -0.75, run, WIDE + 0.08, 0.16) ||
            !fits(b, q, cut, run + 0.85, WIDE + 0.08, 0.16) ||
            !clear(a, q, -0.5, run, WIDE) ||
            !clear(b, q, cut, run, WIDE) ||
            !past(a, q, 0, run, WIDE) ||
            !past(b, q, cut, run, WIDE)
          )
            continue;
          f = { ...q, run, cut, low: a, up: b };
          break out;
        }
  if (!f)
    all: for (const [, x, z, a, b] of P)
      for (const [dx, dz] of quads(a)) {
        const v = { x, z, dx, dz },
          ok = R =>
            [
              [-1, -1],
              [1, -1],
              [1, 1],
              [-1, 1],
            ].every(([a, b]) =>
              has(R.poly, x + dx * a * DROP - dz * b * DROP, z + dz * a * DROP + dx * b * DROP, 0.16),
            ) &&
            has(R.poly, x + dx * 1.1, z + dz * 1.1, 0.3) &&
            R.segs.every(
              g =>
                Math.hypot((g.a.x + g.b.x) / 2 + g.nx * 0.4 - x, (g.a.z + g.b.z) / 2 + g.nz * 0.4 - z) > DROP + 0.5 ||
                Math.hypot(g.a.x - g.b.x, g.a.z - g.b.z) > 3,
            );
        if (!free(v, 1.4) || !ok(a) || !ok(b) || !past(b, v, -DROP, DROP, DROP)) continue;
        f = { ...v, turn: 1, low: a, up: b };
        break all;
      } // no length for a flight: a ladder
  if (f) {
    Object.assign(f, {
      k,
      y0: A.base,
      y1: B.base,
      r: f.turn ? 1 : f.run / 2 + 0.6,
      mx: f.turn ? f.x : f.x + (f.dx * f.run) / 2,
      mz: f.turn ? f.z : f.z + (f.dz * f.run) / 2,
    });
  }
  flights.set(id, f);
  return f;
}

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
      } else if (o.s1 - o.s0 > 0.3) J.push({ ...o });
    }
    e.opens = J;
  }
  return (P.E = E);
}
