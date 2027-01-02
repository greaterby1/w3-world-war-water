// Where walls meet.
// A wall belongs to the rooms on both sides of it, and a corner to everybody who can see it. So nobody works out a corner for himself: how wide an opening is, and where the plaster stops, is settled here once, on the line between the two rooms, and everybody builds up to those same points.
// A room is then its inside (every wall set in by half its thickness) and one short passage through each opening, from the inside to the line. All the passages end on shared points, so there is nothing for a slit or a post to come from.
import { T } from '../../core/size.js';
import { AIR, NARROW } from './outline.js';
import { idOf } from './floors.js';
import { height } from './districts.js';
import { holesIn } from './flights.js';

const NEAR = 0.03, // the same point
  LOOSE = 1.3, // and one shorter than this, with nothing at its other end, holds nothing up
  STUB = 0.36; // a wall shorter than this beside an opening as high as the room is a post nobody can account for
export const yAt = (Q, x, z) =>
  Q.slope ? Q.slope.y + Q.slope.g * ((x - Q.slope.x) * Q.slope.dx + (z - Q.slope.z) * Q.slope.dz) : Q.F.base;
export const lidAt = (Q, x, z) =>
  yAt(Q, x, z) + (Q.slope ? 2.6 : Q.role === 'camp' ? 3.45 : Q.role === 'way' ? 2.9 : height(Q));
// one room, where the land under it changes
export const through = (P, Q, what, x, z) =>
  what === 'sky' ||
  what === 'mid' ||
  (what === 'out' &&
    !!P.key &&
    P.key === Q.key &&
    P.F.kind === Q.F.kind &&
    !!P.F.who.t &&
    !!Q.F.who.t &&
    Math.abs(yAt(P, x, z) - yAt(Q, x, z)) < 0.05);
// too wide to have a lintel
export const tall = (P, Q, w) => {
  const a = P.F.kind,
    same = a === Q.F.kind;
  return (
    (w > 2.3 || (NARROW[P.role] && NARROW[Q.role]) || (w > 1.2 && same && (a === 'classic' || a === 'blank'))) &&
    (same || w >= 4)
  );
};
const SHUT = { slot: 1, window: 1, steel: 1 };
// no wall here at all, from the floor to the ceiling. A railing is not a wall, and nor is a step in the ceiling: it needs nobody to hold it up
function gap(P, Q, what, x, z, w) {
  if (SHUT[what]) return false;
  if (Math.abs(yAt(P, x, z) - yAt(Q, x, z)) > 0.049) return false;
  return what === 'edge' || what === 'rail' || through(P, Q, what, x, z) || tall(P, Q, w);
}
const slotOk = (P, Q) =>
  !AIR[P.role] &&
  !AIR[Q.role] &&
  !P.slope &&
  !Q.slope &&
  P.role !== 'crawl' &&
  Q.role !== 'crawl' &&
  Math.abs(P.F.base - Q.F.base) < 0.05 &&
  Math.min(height(P), height(Q)) > 2.2;

// The openings a room shares with rooms that come after it. Both have to have it, or it is a wall
function mine(P) {
  if (P.mine) return P.mine;
  const L = (P.mine = []),
    id = idOf(P);
  holesIn(P).forEach((e, i) => {
    for (const o of e.opens) {
      const Q = o.q;
      if (id >= idOf(Q)) continue;
      const g = (x, z) => (x - e.a.x) * e.ux + (z - e.a.z) * e.uz;
      let B = null;
      holesIn(Q).forEach((f, j) => {
        if (f.nx * e.nx + f.nz * e.nz > -0.98) return;
        for (const q of f.opens) {
          if (q.q !== P) continue;
          const u = g(f.a.x + f.ux * q.s0, f.a.z + f.uz * q.s0),
            v = g(f.a.x + f.ux * q.s1, f.a.z + f.uz * q.s1),
            lo = Math.max(o.s0, Math.min(u, v)),
            hi = Math.min(o.s1, Math.max(u, v));
          if (hi - lo > (o.what === 'sky' && q.what === 'sky' ? 0.04 : 0.3) && (!B || hi - lo > B.hi - B.lo))
            B = { lo, hi, j, f, what: q.what };
        }
      });
      if (!B) continue;
      let { lo, hi } = B;
      const what = o.what === 'sky' ? B.what : o.what;
      if (what === 'slot' && !slotOk(P, Q)) continue;
      const m = (lo + hi) / 2,
        open = gap(P, Q, what, e.a.x + e.ux * m, e.a.z + e.uz * m, hi - lo),
        f = B.f,
        u = g(f.a.x, f.a.z),
        v = u + (f.ux * e.ux + f.uz * e.uz) * f.l,
        // as far as the two of them lie along each other
        a = Math.max(0, Math.min(u, v)),
        b = Math.min(e.l, Math.max(u, v));
      const n = [lo - a < (open ? STUB : 0), b - hi < (open ? STUB : 0)];
      if (n[0]) lo = a;
      if (n[1]) hi = b;
      L.push({ P, Q, i, j: B.j, what, e, lo, hi, lo0: lo, hi0: hi, a, b, open, n });
    }
  });
  // nobody hangs a door next to an open archway into the same room
  return (P.mine = L.filter(
    J =>
      J.open ||
      SHUT[J.what] ||
      J.hi - J.lo > 1.3 ||
      !L.some(
        K => K.open && K.Q === J.Q && K.i === J.i && K.hi - K.lo > 1.5 && Math.max(K.lo - J.hi, J.lo - K.hi) < 2.5,
      ),
  ));
}
// all of a room's openings, by side
function joins(P) {
  if (P.joins) return P.joins;
  const E = holesIn(P),
    L = (P.joins = E.map(() => [])),
    seen = new Set();
  for (const J of mine(P)) L[J.i].push(J);
  for (const e of E)
    for (const { q } of e.opens)
      if (!seen.has(q)) {
        seen.add(q);
        if (idOf(q) < idOf(P)) for (const J of mine(q)) if (J.Q === P) L[J.j].push(J);
      }
  return L;
}
// and with them the short walls that turned out not to be there
function all(P) {
  if (P.all) return P.all;
  const L = (P.all = joins(P).map(l => l.map(grow)));
  for (const c of lone(P)) {
    const J = idOf(P) < idOf(c.Q) ? c.J : lone(c.Q).find(q => q.Q === P && q.i === c.j)?.J;
    if (J) L[c.i].push(J);
  }
  return L;
}
const pt = (J, s) => ({ x: J.e.a.x + J.e.ux * s, z: J.e.a.z + J.e.uz * s });

// From v, where an opening running along (ux, uz) ends, round through P to whatever is next: the way it runs, how far round it is, and who is behind it if it is open too
function next(P, v, ux, uz, plan) {
  const E = holesIn(P),
    n = E.length;
  let A = null;
  for (let i = 0; i < n && !A; i++)
    if (Math.hypot(E[i].a.x - v.x, E[i].a.z - v.z) < NEAR) {
      const q = E[(i + n - 1) % n],
        l = E[i];
      A = [
        { x: -q.ux, z: -q.uz, i: (i + n - 1) % n },
        { x: l.ux, z: l.uz, i },
      ];
    }
  if (!A)
    for (let i = 0; i < n && !A; i++) {
      const e = E[i],
        d = (v.x - e.a.x) * e.nx + (v.z - e.a.z) * e.nz,
        s = (v.x - e.a.x) * e.ux + (v.z - e.a.z) * e.uz;
      if (Math.abs(d) < 0.05 && s > 0 && s < e.l && Math.abs(e.ux * ux + e.uz * uz) > 0.98)
        A = [
          { x: -e.ux, z: -e.uz, i },
          { x: e.ux, z: e.uz, i },
        ];
    }
  if (!A) return null;
  const k = A[0].x * ux + A[0].z * uz > A[1].x * ux + A[1].z * uz ? 1 : 0,
    to = A[k],
    by = A[1 - k],
    turn = Math.acos(Math.max(-1, Math.min(1, to.x * by.x + to.z * by.z)));
  let on = null;
  for (const J of (plan ? joins(P) : all(P))[to.i]) {
    if (!J.open) continue;
    if (plan !== 1) grow(J);
    const s = (v.x + to.x * 0.06 - J.e.a.x) * J.e.ux + (v.z + to.z * 0.06 - J.e.a.z) * J.e.uz;
    if (s > (plan === 1 ? J.lo0 : J.lo) - 0.01 && s < (plan === 1 ? J.hi0 : J.hi) + 0.01) on = J;
  }
  return { turn, x: to.x, z: to.z, on };
}
// Is there anything at v but the end of the one wall that runs off along (ux, uz)? If not: the room on the other side of that wall
function loose(R, v, ux, uz, plan = 1) {
  let a = 0;
  for (let k = 0; k < 9; k++) {
    const q = next(R, v, ux, uz, plan);
    if (!q) return null;
    a += q.turn;
    if (!q.on) return a > 6.2 && a < 6.4 ? R : null;
    R = q.on.P === R ? q.on.Q : q.on.P;
    ux = q.x;
    uz = q.z;
  }
  return null;
}
// Where two rooms touch along less than LOOSE, and everything round both ends of that is open, there is no wall: it would be a post in the middle of a floor
function short(P) {
  if (P.short) return P.short;
  const E = holesIn(P),
    L = joins(P),
    out = (P.short = []);
  if (AIR[P.role] || P.slope || P.role === 'crawl') return out;
  E.forEach((e, i) => {
    const at = v => (v.x - e.a.x) * e.ux + (v.z - e.a.z) * e.uz,
      S = L[i]
        .map(J => {
          grow(J);
          const a = at(pt(J, J.lo)),
            b = at(pt(J, J.hi));
          return [Math.min(a, b), Math.max(a, b)];
        })
        .sort((a, b) => a[0] - b[0]);
    let lo = 0;
    for (const [a, b] of [...S, [e.l, e.l]]) {
      if (a - lo > NEAR && a - lo < LOOSE) {
        const u = { x: e.a.x + e.ux * lo, z: e.a.z + e.uz * lo },
          v = { x: e.a.x + e.ux * a, z: e.a.z + e.uz * a },
          Q = loose(P, u, e.ux, e.uz, 2);
        if (Q && Q !== P && Q === loose(P, v, -e.ux, -e.uz, 2)) out.push({ i, Q, u, v, lo, hi: a });
      }
      lo = Math.max(lo, b);
    }
  });
  return out;
}
// the ones both rooms agree about
function lone(P) {
  if (P.lone) return P.lone;
  P.lone = [];
  for (const c of short(P)) {
    const o = short(c.Q).find(
      q =>
        q.Q === P &&
        Math.hypot(q.u.x - c.v.x, q.u.z - c.v.z) < NEAR * 2 &&
        Math.hypot(q.v.x - c.u.x, q.v.z - c.u.z) < NEAR * 2,
    );
    if (!o || Math.abs(yAt(P, c.u.x, c.u.z) - yAt(c.Q, c.u.x, c.u.z)) > 0.049) continue;
    const { lo, hi } = c;
    P.lone.push({
      ...c,
      j: o.i,
      J: {
        P,
        Q: c.Q,
        i: c.i,
        j: o.i,
        what: 'sky',
        e: holesIn(P)[c.i],
        lo,
        hi,
        lo0: lo,
        hi0: hi,
        a: lo,
        b: hi,
        open: true,
        n: [true, true],
        grown: 1,
      },
    });
  }
  return P.lone;
}
// does one of those begin where this opening ends? Then there is no wall at that end either
const meets = (J, v) =>
  lone(J.P).some(
    c => Math.hypot(c.u.x - v.x, c.u.z - v.z) < NEAR * 2 || Math.hypot(c.v.x - v.x, c.v.z - v.z) < NEAR * 2,
  );
// An opening that stops a little short of a corner nothing else comes to goes all the way. Settled from the plan as it was drawn, so that it does not matter who is asked first
function grow(J) {
  if (J.grown || !J.open) return J;
  J.grown = 1;
  const { e } = J,
    // whatever else is in that bit of wall, seen from either side
    bare = (a, b) =>
      [J.P, J.Q].every(R =>
        joins(R).every(L =>
          L.every(K => {
            if (K === J || Math.abs((K.e.a.x - e.a.x) * e.nx + (K.e.a.z - e.a.z) * e.nz) > 0.1) return true;
            if (Math.abs(K.e.ux * e.nx + K.e.uz * e.nz) > 0.05) return true;
            const g = s => (K.e.a.x + K.e.ux * s - e.a.x) * e.ux + (K.e.a.z + K.e.uz * s - e.a.z) * e.uz,
              u = g(K.lo0),
              v = g(K.hi0);
            return Math.max(u, v) < a + 0.02 || Math.min(u, v) > b - 0.02;
          }),
        ),
      ),
    lo = !J.n[0] && J.lo0 - J.a < LOOSE && bare(J.a, J.lo0) && loose(J.P, pt(J, J.a), e.ux, e.uz),
    hi = !J.n[1] && J.b - J.hi0 < LOOSE && bare(J.hi0, J.b) && loose(J.P, pt(J, J.b), -e.ux, -e.uz);
  if (lo) J.lo = J.a;
  if (hi) J.hi = J.b;
  J.n = [J.n[0] || lo, J.n[1] || hi];
  return J;
}
// How far from v the plaster reaches along an opening: round through the rooms on one side of it until there is a wall, then on the other
function reach(J, v, ux, uz) {
  const g = [J.P, J.Q].map(R => {
    let a = 0,
      dx = ux,
      dz = uz;
    for (let k = 0; k < 9; k++) {
      const q = next(R, v, dx, dz);
      if (!q) return null;
      a += q.turn;
      if (!q.on) return a;
      if (a > 6.2) return null;
      R = q.on.P === R ? q.on.Q : q.on.P;
      dx = q.x;
      dz = q.z;
    }
    return null;
  });
  if (g[0] === null || g[1] === null) return 0; // open all the way round
  const [a, b] = g,
    all = a + b,
    d = t => (t < 3.05 ? T / Math.max(0.1, Math.sin(t)) : 1e9);
  if (all > 6.2) {
    // the end of a wall that stops there: square, and as far past the point as it is thick, whichever way it is looked at
    const t = Math.min(a, b);
    return Math.min(d(t), t > 1.58 ? T / -Math.cos(t) : 1e9, T * 2.5);
  }
  if (Math.abs(all - Math.PI) < 0.7 && a < 3.05 && b < 3.05) return (d(a) + d(b)) / 2; // a wall that turns a little
  return all < Math.PI ? Math.min(Math.max(d(a), d(b)), 1.2) : Math.min(d(a), d(b), T * 2);
}
// both ends of an opening with no wall over it, as far as the plaster leaves it
function ends(J) {
  if (J.ends) return J.ends;
  grow(J);
  J.n = [J.n[0] || meets(J, pt(J, J.lo)), J.n[1] || meets(J, pt(J, J.hi))];
  const { e } = J,
    a = J.n[0] ? reach(J, pt(J, J.lo), e.ux, e.uz) : 0,
    b = J.n[1] ? reach(J, pt(J, J.hi), -e.ux, -e.uz) : 0;
  return (J.ends = { a, b });
}
// The inside of a room: its corners, and how far each side is set in
export function inside(P) {
  if (P.ins) return P.ins;
  const E = holesIn(P),
    L = all(P),
    m = E.length,
    // what is at each end of each side: how far the plaster reaches, or null for a wall
    at = E.map((e, i) =>
      [e.a, { x: e.a.x + e.ux * e.l, z: e.a.z + e.uz * e.l }].map(v => {
        for (const J of L[i]) {
          if (!J.open) continue;
          const k = ends(J),
            p = pt(J, J.lo),
            q = pt(J, J.hi);
          if (J.n[0] && Math.hypot(p.x - v.x, p.z - v.z) < NEAR * 2) return k.a;
          if (J.n[1] && Math.hypot(q.x - v.x, q.z - v.z) < NEAR * 2) return k.b;
        }
        return null;
      }),
    ),
    t = E.map((e, i) =>
      L[i].length && L[i].every(J => J.open) && L[i].reduce((s, J) => s + J.hi - J.lo, 0) > e.l - 0.13 ? 0 : T,
    );
  // somebody's corner comes out between two open sides: the shorter one is built like a wall with a hole in it, and the corner is square
  for (let i = 0; i < m; i++) {
    const q = (i + m - 1) % m;
    if (!t[i] && !t[q] && at[i][0] > 0.01 && at[q][1] > 0.01) t[E[i].l < E[q].l ? i : q] = T;
  }
  // where side k and side i meet, once both are set in
  const corner = (k, i) => {
    const q = E[k],
      l = E[i],
      cr = q.ux * l.uz - q.uz * l.ux;
    if ((k + 1) % m === i) {
      if (!t[i] && t[k] && (at[k][1] === null || at[i][0] > 0.01) && at[i][0] !== null)
        return { x: l.a.x + l.ux * at[i][0], z: l.a.z + l.uz * at[i][0] };
      if (t[i] && !t[k] && (at[i][0] === null || at[k][1] > 0.01) && at[k][1] !== null)
        return { x: l.a.x - q.ux * at[k][1], z: l.a.z - q.uz * at[k][1] };
    }
    const a = { x: l.a.x + l.nx * t[i], z: l.a.z + l.nz * t[i] };
    if (Math.abs(cr) < 0.02) return a;
    const b = { x: q.a.x + q.nx * t[k], z: q.a.z + q.nz * t[k] },
      s = ((a.x - b.x) * l.uz - (a.z - b.z) * l.ux) / cr;
    return { x: b.x + q.ux * s, z: b.z + q.uz * s };
  };
  // a side so short that the plaster from either side of it meets is not there any more
  const live = E.map((_, i) => i);
  let inner;
  for (;;) {
    const c = live.map((i, n) => corner(live[(n + live.length - 1) % live.length], i));
    let worst = -1,
      by = 0.03;
    live.forEach((i, n) => {
      const a = c[n],
        b = c[(n + 1) % c.length],
        d = (b.x - a.x) * E[i].ux + (b.z - a.z) * E[i].uz;
      if (d < by && !L[i].length) {
        by = d;
        worst = n;
      }
    });
    if (worst < 0 || live.length < 4) {
      inner = E.map((_, i) => c[live.findIndex(k => k >= i)] || c[0]);
      break;
    }
    live.splice(worst, 1);
  }
  return (P.ins = { t, inner, at });
}
const TRIM = 0.07;
// The opening itself, for good. Null if the plaster has closed it
function settle(J) {
  if (J.done !== undefined) return J.done;
  const k = J.open ? ends(J) : null;
  let { lo, hi } = J;
  if (k) {
    lo += k.a;
    hi -= k.b;
  } else {
    // a door stands clear of the corners of both rooms, and moves over rather than get any narrower
    let a = -1e9,
      b = 1e9;
    for (const [R, i] of [
      [J.P, J.i],
      [J.Q, J.j],
    ]) {
      const { inner } = inside(R),
        g = v => (v.x - J.e.a.x) * J.e.ux + (v.z - J.e.a.z) * J.e.uz,
        u = g(inner[i]),
        v = g(inner[(i + 1) % inner.length]);
      a = Math.max(a, Math.min(u, v));
      b = Math.min(b, Math.max(u, v));
    }
    const w = hi - lo;
    if (w < 1.7 && J.what !== 'slot' && J.what !== 'window') {
      const r = Math.max(0, Math.min(TRIM, (b - a - w) / 2));
      const c = Math.max(a + r + w / 2, Math.min(b - r - w / 2, (lo + hi) / 2));
      lo = Math.max(a, c - w / 2);
      hi = Math.min(b, c + w / 2);
    } else {
      lo = Math.max(lo, a);
      hi = Math.min(hi, b);
    }
  }
  if (hi - lo < (J.open ? 0.05 : 0.3)) return (J.done = null);
  const a = pt(J, lo),
    b = pt(J, hi);
  return (J.done = { a, b, w: Math.round((hi - lo) * 1e4) / 1e4 });
}
// What a room needs to know about its openings. j0, j1: is there plaster at that end, seen from in here
export function openings(P) {
  const E = holesIn(P),
    L = all(P);
  return E.map((e, i) => {
    const o = [];
    for (const J of L[i]) {
      const S = settle(J);
      if (!S) continue;
      const g = v => (v.x - e.a.x) * e.ux + (v.z - e.a.z) * e.uz,
        q = J.P === P ? J.Q : J.P,
        back = J.P !== P,
        k = J.open ? ends(J) : null,
        bare = n => {
          // nothing at this end: not a corner of anything, and the next side is as open as this one
          if (!J.open || !J.n[n] || (n ? k.b : k.a) > 0.001) return 0;
          const v = pt(J, n ? J.hi : J.lo),
            s = n ? -1 : 1;
          return next(P, v, J.e.ux * s, J.e.uz * s)?.on ? 1 : 0;
        },
        free = [bare(0), bare(1)];
      if (back) free.reverse();
      const a = g(S.a),
        b = g(S.b);
      o.push({
        s0: Math.min(a, b),
        s1: Math.max(a, b),
        what: J.what,
        q,
        open: J.open,
        j0: free[0] ? 0 : 1,
        j1: free[1] ? 0 : 1,
        x: (S.a.x + S.b.x) / 2,
        z: (S.a.z + S.b.z) / 2,
        w: S.w,
        d: inside(q).t[back ? J.i : J.j],
      });
    }
    return o.sort((a, b) => a.s0 - b.s0);
  });
}
