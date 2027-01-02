// Joining tiles into rooms, and sweeping up scraps.
import { hash01 } from '../../core/rng.js';
import { V, both, holds, ok } from '../polygon.js';
import { along, joinUp, sideOpen } from '../shapes.js';
import { carve, fitDoors } from '../plans.js';
import { AIR, around, beside, raws } from './slice.js';
import { level, tank } from './fields.js';
import { kindOf } from './land.js';
import { OPEN, claim, lap, draft, drawn, gate } from './draft.js';
import { meets, pitOf } from './pits.js';
import { under } from '../fold.js';

export function raw(t, k) {
  const key = t.id + '|' + k;
  let F = raws.get(key);
  if (F !== undefined) return F;
  const Q = draft(t, k);
  if (!Q) {
    raws.set(key, null);
    return null;
  }
  const { G, E, C, st, r, kind } = Q;
  let { P, low, doors } = Q,
    D = Q;
  const own = pitOf(t, k),
    holes = own ? [{ ...own, parts: [{ p: own.p, role: 'pit', key: own.id }] }] : [];
  // a whole room may lie over or under somebody else's hole
  const big = P.filter(c => c.whole),
    far = big.length
      ? around(t.m, 48).filter(q => q.id !== t.id && drawn(q, k) && big.some(c => lap(c.p, q.p, 0)))
      : [];
  for (const q of [t, ...far])
    for (let n = q === t ? 1 : 0; n < 4; n++) {
      if (drawn(q, k + n) !== drawn(t, k)) break;
      const Z = pitOf(q, k + n);
      if (Z && Z.d >= n && !holes.some(h => meets(h.p, Z.e)) && (q === t || big.some(c => meets(c.p, Z.e))))
        holes.push({ ...Z, parts: q === t ? [{ p: Z.p, role: 'solid', chute: 1, key: Z.id }] : [] });
    }
  if (holes.length && doors) {
    ({ P, doors, low } = carve(
      D,
      holes.map(h => ({ ...h, hole: 1 })),
      t,
      k,
    ));
  } else
    for (const h of holes) {
      P = P.flatMap(c => {
        if (!meets(c.p, h.e)) return [c];
        const o = [];
        let rest = c.p;
        for (const [u, x, z] of h.e) {
          const [a, b] = both(rest, u, x, z);
          if (ok(a)) o.push({ ...c, p: a, gk: c.gk || h.id });
          rest = b;
        }
        if (ok(rest)) o.push({ ...h.parts[0], p: rest, gk: h.id });
        return o;
      });
    }
  if (low && holes.length)
    low = low.filter(([a, b, c, d]) =>
      holes.every(h => Math.hypot((a + c) / 2 - h.c.x, (b + d) / 2 - h.c.z) > h.r + 1.4),
    );
  F = doors
    ? fitDoors(P, doors, k, st)
    : joinUp(
        P.map(c => ({ p: c.p, role: c.role, gk: c.gk, chute: c.chute })),
        OPEN[kind] ? 'classic' : kind,
        t.h,
        1,
        k,
        st,
        true,
      );
  F.kind = kind;
  F.st = st;
  F.low = low;
  if (kind === 'basement') F.pipes = pipes(t, k, P, E, C, r);
  F.G = G;
  raws.set(key, F);
  if (doors) F.G = t.p.map((_, n) => gate(t, n, k));
  return F;
}
// where the pipes run: along the ceilings of the halls, and straight across the open tanks
function pipes(t, k, P, E, C, r) {
  const o = [],
    put = (a, b, w, s) => {
      const l = Math.hypot(b.x - a.x, b.z - a.z);
      if (l < 0.5) return;
      const x = (-(b.z - a.z) / l) * s,
        z = ((b.x - a.x) / l) * s;
      o.push([a.x + x, a.z + z, b.x + x, b.z + z, w]);
    };
  if (tank(t, k)) {
    const n = hash01(t.h, k, 1295) < 0.5 ? 0 : 1;
    for (let q = 1; q < 6; q++)
      put(along(t.p[n], t.p[n + 1], q / 6), along(t.p[(n + 3) % 4], t.p[(n + 2) % 4], q / 6), q % 2 ? 0.3 : 0.16, 0);
  } else
    for (const e of E) {
      const way = P.filter(c => c.a && c.role === 'hall' && Math.hypot(e.x - c.b.x, e.z - c.b.z) < 0.01);
      for (const c of way) {
        put(c.a, c.b, 0.28, -0.8);
        put(c.a, c.b, 0.14, 0.85);
        if (r.p(0.5)) put(c.a, c.b, 0.1, 0.55);
      }
    }
  return o;
}
export const stands = (F, s) => F && F.rooms.some(R => R.role !== 'solid' && !AIR[R.role] && holds(R.poly, s, -0.01));
export function spans(F, a, b) {
  const l = Math.hypot(b.x - a.x, b.z - a.z),
    ux = (b.x - a.x) / l,
    uz = (b.z - a.z) / l,
    o = [];
  for (const c of F.rooms)
    if (c.role !== 'solid')
      for (const e of c.edges) {
        if (Math.abs(e.ux * uz - e.uz * ux) > 0.001 || Math.abs((e.ax - a.x) * uz - (e.az - a.z) * ux) > 0.02) continue;
        const s = (e.ax - a.x) * ux + (e.az - a.z) * uz,
          q = s + (e.ux * ux + e.uz * uz) * e.len;
        o.push([Math.min(s, q), Math.max(s, q), !!AIR[c.role], c.base || c.key, c.role]);
      }
  return o;
}
// the tile with its doors in it. A door is only cut where there is a floor on both sides, and what ends up with no way in is not a room, it is just wall
export function opened(t, k) {
  const F = raw(t, k);
  if (!F || F.way) return F;
  F.way = new Set();
  t.p.forEach((a, n) => {
    const o = beside(t)[n],
      Q = o && raw(o, k);
    if (!Q) return;
    const b = t.p[(n + 1) % 4],
      l = Math.hypot(b.x - a.x, b.z - a.z),
      A = spans(F, a, b),
      B = spans(Q, a, b);
    if (!F.G[n][0]?.plan)
      for (const u of A)
        for (const v of B)
          if (u[3] === v[3] && 'WR'.includes(u[3]?.[0] || '-')) {
            const s = Math.max(u[0], v[0]),
              e = Math.min(u[1], v[1]);
            if (e - s > 0.3) sideOpen(F.rooms, a, b, [{ t: (s + e) / 2 / l, hw: (e - s) / 2 }]);
          }
    /* a big space does not care whose floor it is passing */ if (level(t) !== level(o)) {
      step(F, Q, t, o, n, k);
      return;
    }
    if (!F.G[n].length) return;
    if (F.G[n][0].plan) {
      for (const u of A)
        for (const v of B)
          if (u[3] === v[3]) {
            const s = Math.max(u[0], v[0]),
              e = Math.min(u[1], v[1]);
            if (e - s > 0.3) sideOpen(F.rooms, a, b, [{ t: (s + e) / 2 / l, hw: (e - s) / 2 }]);
          }
      return;
    }
    let ways = 0;
    for (const u of A)
      for (const v of B)
        if ((u[4] === 'hall' && u[3]) || (v[4] === 'hall' && v[3])) {
          const s = Math.max(u[0], v[0]),
            e = Math.min(u[1], v[1]);
          if (e - s > 0.9 && !u[2] && !v[2]) {
            ways++;
            sideOpen(F.rooms, a, b, [
              { t: (s + e) / 2 / l, hw: Math.min(F.G[n][0].hw < 0.6 ? 0.5 : 0.95, (e - s) / 2) },
            ]);
          }
        }
    if (ways) return; // a corridor that comes to the edge goes through it
    if (F.G[n][0].hw < 30 && drawn(t, k) && drawn(o, k)) {
      let m = null;
      for (const u of A)
        for (const v of B) {
          const s = Math.max(u[0], v[0]),
            e = Math.min(u[1], v[1]);
          if (e - s < 1.2 || u[2] || v[2]) continue;
          const g = Math.round((e - s) * 10),
            x = a.x + ((b.x - a.x) * (s + e)) / 2 / l;
          if (!m || g > m[2] || (g === m[2] && x < m[3] - 0.01)) m = [s, e, g, x];
        }
      if (m) sideOpen(F.rooms, a, b, [{ t: (m[0] + m[1]) / 2 / l, hw: 0.5 }]);
      return;
    }
    for (const g of F.G[n]) {
      const lo = Math.max(0, g.t * l - g.hw),
        hi = Math.min(l, g.t * l + g.hw);
      for (const u of A)
        for (const v of B) {
          if (u[2] || v[2]) continue;
          const s = Math.max(lo, u[0], v[0]),
            e = Math.min(hi, u[1], v[1]);
          if (e - s > 0.62) sideOpen(F.rooms, a, b, [{ t: (s + e) / 2 / l, hw: (e - s) / 2 }]);
        }
    }
  });
  for (const R of F.rooms)
    if (R.role !== 'solid' && !AIR[R.role] && (R.out || F.kind === 'camp')) F.way.add(F.root(R.n));
  return F;
}

// The land cuts through rooms wherever it likes, and leaves scraps. A scrap that goes nowhere is wall; one that people walk through belongs to the room next to it.
// Worked out from how things stood before anything was changed, so it does not matter which side is asked first
export const sameRoom = (a, b) => !!(a.base || a.key) && (a.base || a.key) === (b.base || b.key);
const SCRAP = {
    home: 6,
    hotel: 3.6,
    office: 5,
    archive: 5,
    blank: 7,
    shaft: 6,
    gap: 12,
    warren: 0.8,
    basement: 0.8,
    classic: 5,
    hood: 0.8,
  },
  FIXED = { ramp: 1, landing: 1, way: 1, camp: 1, pit: 1, void: 1, solid: 1 };
export function state(t, k) {
  const F = opened(t, k);
  if (!F) return null;
  if (F.was) return F.was;
  const was = (F.was = {
    F,
    t,
    k,
    L: F.rooms.map(R => ({
      R,
      t,
      k,
      id: t.id + '.' + R.n,
      role: R.role,
      ways: R.edges.flatMap((e, i) =>
        e.opens
          .filter(o => o[2] !== 'slot')
          .map(([a, b, what]) => ({
            e,
            i,
            a,
            b,
            what,
            x: e.ax + (e.ux * (a + b)) / 2,
            z: e.az + (e.uz * (a + b)) / 2,
            nx: e.nx,
            nz: e.nz,
          })),
      ),
    })),
  });
  for (const c of was.L)
    c.held =
      FIXED[c.role] ||
      c.ways.some(w => w.what === 'rail' || w.what === 'edge') ||
      [...F.st, ...(F.steps || [])].some(q => holds(c.R.poly, V(q.x, q.z), -0.05));
  return was;
}
function over(c, w) {
  if (w.c !== undefined) return w.c;
  const p = V(w.x - w.nx * 0.04, w.z - w.nz * 0.04),
    at = S => S && S.L.find(q => q !== c && q.role !== 'solid' && holds(q.R.poly, p, -0.001));
  let q = at(state(c.t, c.k));
  if (!q) for (const o of beside(c.t)) if (o && (q = at(state(o, c.k)))) break;
  if (!q) for (const o of claim(p, c.k)) if (o !== c.t && (q = at(state(o, c.k)))) break;
  return (w.c = q || null);
}
function patch(c) {
  // everything that is one space with this, unless that is plenty
  if (c.g !== undefined) return c.g;
  const kind = kindOf(c.t, c.k),
    lim = SCRAP[kind];
  if (!lim || c.role === 'solid') return (c.g = null);
  const L = [c],
    out = new Set();
  let A = 0,
    held = 0;
  for (let n = 0; n < L.length; n++) {
    const q = L[n];
    A += q.R.area;
    if (q.held) held = 1;
    if (A >= lim || L.length > 9) return (c.g = null);
    for (const w of q.ways) {
      const o = over(q, w);
      if (!o) continue;
      const full =
        kindOf(o.t, o.k) === kind &&
        (w.what === 'sky' || (w.what === 'out' && (w.b - w.a > 2.3 || sameRoom(q.R, o.R))));
      if (full) {
        if (!L.includes(o)) L.push(o);
      } else out.add(o);
    }
  }
  for (const o of L) out.delete(o);
  const G = { L, out: [...out], held, A };
  for (const o of L) o.g = G;
  return G;
}
const leaf = G => G && !G.held && new Set(G.out.map(o => o.id)).size < 2,
  gone = G => G && !G.held && (leaf(G) || G.out.filter(o => !leaf(patch(o))).length < 2);
export function sweep(t, k) {
  const S = state(t, k),
    all = drawn(t, k);
  if (!S || !SCRAP[kindOf(t, k)]) return;
  for (const c of S.L) {
    const G = patch(c);
    if (!G) continue;
    if (gone(G) || (G.A < 0.8 && !G.held)) /* nothing that small is a room */ {
      c.R.role = 'solid';
      continue;
    }
    if (!all) continue;
    let b = null;
    for (const w of c.ways) {
      const o = over(c, w);
      if (!o || o.t !== t || w.what !== 'door' || FIXED[o.role] || G.L.includes(o) || gone(patch(o))) continue;
      const f = o.R.edges.find(
        f =>
          f.nx * w.nx + f.nz * w.nz < -0.999 &&
          Math.abs((f.ax - w.e.ax) * w.nx + (f.az - w.e.az) * w.nz) < 0.01 &&
          w.x * f.ux + w.z * f.uz > f.ax * f.ux + f.az * f.uz - 0.01 &&
          w.x * f.ux + w.z * f.uz < f.ax * f.ux + f.az * f.uz + f.len + 0.01,
      );
      if (!f) continue;
      const e = w.e,
        s = (f.ax - e.ax) * e.ux + (f.az - e.az) * e.uz,
        q = s + (e.ux * f.ux + e.uz * f.uz) * f.len,
        lo = Math.max(0, Math.min(s, q)),
        hi = Math.min(e.len, Math.max(s, q));
      if (hi - lo > 1 && (!b || hi - lo > b.hi - b.lo)) b = { e, f, lo, hi };
    }
    if (b) {
      const { e, f, lo, hi } = b,
        g = v => (e.ax + e.ux * v - f.ax) * f.ux + (e.az + e.uz * v - f.az) * f.uz,
        A = Math.min(g(lo), g(hi)),
        B = Math.max(g(lo), g(hi));
      e.opens = e.opens.filter(o => o[1] < lo + 0.02 || o[0] > hi - 0.02);
      f.opens = f.opens.filter(o => o[1] < A + 0.02 || o[0] > B - 0.02);
      e.opens.push([lo, hi, 'sky']);
      f.opens.push([A, B, 'sky']);
    }
  }
}
// between two levels half a storey apart. Ten steps, three metres of floor, and they go on whichever side has room for them without standing in front of somebody's door
function runs(F, m, x, z, w, ux, uz, RUN = 3) {
  const S = [];
  for (const f of [0.15, RUN / 3, (RUN * 2) / 3, RUN])
    for (const g of [-1, 0, 1]) S.push(V(m.x + x * f + ux * g * (w - 0.06), m.z + z * f + uz * g * (w - 0.06)));
  let R0 = null;
  for (const s of S) {
    const R = under(F, s);
    if (!R || R.role === 'ramp' || (R0 && R !== R0 && !(R.role === 'hall' && R0.role === 'hall'))) return false;
    R0 ||= R;
  }
  if (
    F.st.some(s => {
      const a = (s.x - m.x) * x + (s.z - m.z) * z,
        b = (s.x - m.x) * ux + (s.z - m.z) * uz;
      return a < RUN + 1.2 && Math.abs(b) < w + 1.2;
    })
  )
    return false;
  return !F.rooms.some(
    R =>
      R.role !== 'solid' &&
      R.edges.some(
        e =>
          Math.abs(e.nx * x + e.nz * z) < 0.7 &&
          e.opens.some(
            ([a, b, q]) =>
              q !== 'out' &&
              [a + 0.1, (a + b) / 2, b - 0.1].some(g => {
                const X = e.ax + e.ux * g - m.x,
                  Z = e.az + e.uz * g - m.z,
                  i = X * x + Z * z,
                  j = X * ux + Z * uz;
                return i > 0.1 && i < RUN - 0.1 && Math.abs(j) < w + 0.25;
              }),
          ),
      ),
  );
}
// the steps go the way the room goes, not square to whatever line they happen to start from
function seat(F, m, x, z, w, ux, uz, len = 3) {
  const R = under(F, V(m.x + x * 0.25, m.z + z * 0.25));
  if (!R) return null;
  const e = R.edges.reduce((a, b) => (b.len > a.len + 0.01 ? b : a)),
    D = [[x, z]];
  for (const [i, j] of [
    [e.ux, e.uz],
    [-e.uz, e.ux],
  ]) {
    const c = i * x + j * z;
    if (Math.abs(c) > 0.5 && Math.abs(c) < 0.999) D[R.role === 'hall' ? 'unshift' : 'push'](c > 0 ? [i, j] : [-i, -j]);
  }
  for (const [i, j] of D) {
    const c = i * x + j * z,
      h = w * c,
      q = (h * Math.sqrt(Math.max(0, 1 - c * c))) / c + (c < 0.999 ? 0.05 : 0),
      o = V(m.x + i * q, m.z + j * q);
    if (h >= 0.5 && runs(F, o, i, j, h, -j, i, len)) return { x: o.x, z: o.z, dx: i, dz: j, w: h };
  }
  return null;
}
// worked out once for the pair of them, always from the same side, so they cannot disagree
function step(F, Q, t, o, n, k) {
  const flip = t.id > o.id,
    a = t.p[n],
    b = t.p[(n + 1) % 4],
    l = Math.hypot(b.x - a.x, b.z - a.z),
    m = flip ? beside(o).findIndex(q => q?.id === t.id) : n;
  F.steps ||= [];
  const own = flip ? Q : F,
    had = ((own.met ||= [])[m] ||= flip ? steps(Q, F, o, t, m, k) : steps(F, Q, t, o, m, k));
  /* kept, because rooms nobody can reach are walled up later */ for (const s of had) {
    if (!s.half || s.own === t.id) sideOpen(F.rooms, a, b, [{ t: Math.hypot(s.mx - a.x, s.mz - a.z) / l, hw: s.hw }]);
    if (s.own === t.id) F.steps.push(s);
  }
}
function steps(F, Q, t, o, n, k) {
  const a = t.p[n],
    b = t.p[(n + 1) % 4],
    l = Math.hypot(b.x - a.x, b.z - a.z),
    A = spans(F, a, b),
    B = spans(Q, a, b),
    out = [],
    G = F.G[n],
    up = level(t) - level(o);
  if (!G.length || Math.abs(up) > 1) return out;
  const ux = (b.x - a.x) / l,
    uz = (b.z - a.z) / l;
  let x = -uz,
    z = ux;
  if ((t.m.x - a.x) * x + (t.m.z - a.z) * z < 0) {
    x = -x;
    z = -z;
  }
  const free = G[0].plan || G[0].hw > 30 || (drawn(t, k) && drawn(o, k)),
    open = (OPEN[F.kind] && OPEN[Q.kind]) || (G[0].hw > 30 && !G[0].plan),
    rock = F.kind === 'gap' || Q.kind === 'gap',
    L = [];
  for (const u of A)
    for (const v of B) {
      if (u[2] || v[2]) continue;
      for (const g of free ? [{ t: 0.5, hw: 1e3 }] : G) {
        const s = Math.max(u[0], v[0], g.t * l - g.hw),
          e = Math.min(u[1], v[1], g.t * l + g.hw);
        if (e - s < (rock ? 0.8 : 1.1)) continue;
        const c = (s + e) / 2,
          halls = (u[4] === 'hall') + (v[4] === 'hall'),
          px = a.x + ux * c;
        for (const f of halls || rock || open ? [0] : [0, -0.3, 0.3])
          L.push({
            c: c + f * (e - s),
            w: rock
              ? Math.min(0.68, (e - s) / 2)
              : open
                ? (e - s) / 2
                : Math.min(halls === 2 ? 1.6 : 0.95, (e - s) / 2 - (f ? 0.2 * (e - s) : 0)),
            g: halls * 1000 + Math.round((e - s) * 10) - Math.abs(f) * 100,
            halls,
            x: Math.round(px * 100),
          });
      }
    }
  L.sort((p, q) => q.g - p.g || p.x - q.x);
  let got = 0;
  for (const q of L) {
    if (
      q.w < (rock ? 0.4 : 0.5) ||
      (got && q.halls < 2 && !open) ||
      got > 3 ||
      out.some(e => Math.abs(e.c - q.c) < e.hw + q.w + 0.25)
    )
      continue;
    const m = V(a.x + ux * q.c, a.z + uz * q.c),
      put = (e, mine, half, wide) =>
        out.push({
          ...e,
          mx: m.x,
          mz: m.z,
          hw: Math.min(q.w, e.w ?? q.w, wide ?? 9),
          c: q.c,
          half,
          up: up < 0 === !!mine ? 1 : -1,
          own: mine ? t.id : o.id,
        });
    if (rock) {
      const mine = F.kind === 'gap' && (Q.kind !== 'gap' || up < 0),
        g = mine ? 1 : -1;
      got++;
      put({ x: m.x, z: m.z, dx: x * g, dz: z * g, w: q.w }, mine);
      continue;
    }
    const mine = n => seat(F, m, x, z, q.w, ux, uz, n),
      theirs = n => seat(Q, m, -x, -z, q.w, ux, uz, n),
      e = up < 0 ? mine() : theirs(),
      f = e || (up < 0 ? theirs() : mine());
    if (f) {
      got++;
      put(f, !!e === up < 0);
      continue;
    }
    const g = mine(1.5),
      h = g && theirs(1.5);
    if (h) {
      got++;
      {
        const w = Math.min(g.w, h.w);
        put(g, true, 1, w);
        put(h, false, 1, w);
      }
    } /* no room on either side: half of them on each */
  }
  return out;
} // up: 1 if they climb towards the doorway, -1 if they go down to it
