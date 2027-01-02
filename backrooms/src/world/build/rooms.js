// One finished room.
import { hash, hash01 } from '../../core/rng.js';
import { LV } from '../../core/size.js';
import { lay } from '../levels.js';
import { land } from '../fold.js';
import { spotOf } from '../plans.js';
import { AIR, NARROW, area, both } from './outline.js';
import { inside, lidAt, openings, tall, through, yAt } from './joints.js';
import { floor, idOf, under } from './floors.js';
import { SELLS, WET, district, height, laid, sky } from './districts.js';
import { flight, goesOn, holesIn, planned } from './flights.js';
import { banister, climb, few, lip } from '../build.js';

// The edges of a drop. It may be drawn in several pieces, and where one piece meets the next is not an edge
function rim(V) {
  const o = [],
    L = [V];
  for (let i = 0; i < L.length && i < 12; i++) {
    const E = holesIn(L[i]);
    openings(L[i]).forEach((l, n) => {
      for (const q of l) {
        if (q.what === 'rail') o.push({ x: q.x, z: q.z, ux: E[n].ux, uz: E[n].uz, hw: q.w / 2 });
        else if (q.q.role === 'void' && !L.includes(q.q) && Math.hypot(q.x - V.at.x, q.z - V.at.z) < 14) L.push(q.q);
      }
    });
  }
  return o;
}
// some of the drops in the yellow rooms have nothing round them at all. All of one or none of it, and never where the fall would kill you
function unguarded(V) {
  if (V.role !== 'void' || !V.key) return false;
  sky(V);
  return (
    V.under.length > 0 &&
    V.under.every(o => !AIR[o.R.role] && o.R.role !== 'solid') &&
    hash(...(V.key.match(/-?\d+/g) || [0]).map(Number), V.F.k, 1731) % 100 < 40
  );
}
export function room(P, ci, cj) {
  const F = P.F,
    id = idOf(P),
    n = +id.split(',')[2],
    k = F.k,
    kind = F.kind,
    poly = P.poly,
    m = poly.length,
    A = area(poly);
  sky(P);
  const h = P.role === 'camp' ? 3.45 : P.role === 'way' ? 2.9 : height(P);
  const beyond = new Map(); // the drop on the other side of an edge
  // which sides are open to somebody
  const G = openings(P),
    E = holesIn(P).map((e, i) => ({ ...e, opens: G[i] }));
  const base = F.base;
  for (const e of E) {
    for (const o of e.opens) {
      const { x, z, w } = o,
        Q = o.q,
        qid = idOf(Q),
        me = id < qid,
        h2 = hash(
          Math.round(x * 4 + z * 4) >> 2,
          hash(+(me ? id : qid).split(',')[2], +(me ? qid : id).split(',')[2], 1720),
        ),
        pick = n => hash01(h2, n, 1721),
        ya = yAt(P, x, z),
        yb = yAt(Q, x, z),
        top = Math.min(lidAt(P, x, z), lidAt(Q, x, z)),
        flip = Math.abs(e.ux) > Math.abs(e.uz) ? e.ux < 0 : e.uz < 0;
      const v = {
        x,
        z,
        ux: flip ? -e.ux : e.ux,
        uz: flip ? -e.uz : e.uz,
        hw: w / 2,
        pass: 1,
        glass: 0,
        leaf: 0,
        kind: 'open',
        hinge: pick(1) < 0.5 ? 1 : -1,
        ajar: [0, 1.45, 1.5, 1.2, 0.5][Math.floor(pick(2) * 5)],
        a: me ? id : qid,
        b: me ? qid : id,
      };
      let yf = Math.max(ya, yb);
      if (kind === 'market' && Q.F.kind === kind) {
        const u = SELLS[P.role],
          s = SELLS[Q.role];
        if (u === 1 && s === 2) v.front = id;
        else if (u === 2 && s === 1) v.front = qid;
      }
      if (Math.abs(ya - yb) > 0.05 && o.what !== 'rail' && o.what !== 'edge' && !AIR[P.role] && !AIR[Q.role]) {
        v.stair = 1;
        const s = [...F.steps, ...Q.F.steps]
          .filter(s => Math.hypot(s.mx - x, s.mz - z) < 1.2)
          .sort((a, b) => Math.hypot(a.mx - x, a.mz - z) - Math.hypot(b.mx - x, b.mz - z));
        if (s.some(q => q.half)) yf = (ya + yb) / 2;
        else if (s[0]) yf = s[0].up > 0 ? Math.max(ya, yb) : Math.min(ya, yb);
        else {
          v.deck = 1;
          v.stair = 0;
        }
      }
      const air = o.open || through(P, Q, o.what, x, z),
        /* one room, where the land under it changes */ low = P.role === 'crawl' || Q.role === 'crawl';
      let y1 = top;
      if (o.what === 'slot') {
        v.pass = 0;
        v.kind = 'slot';
      } else if (o.what === 'rail') {
        v.pass = 0;
        v.kind = 'rail';
        beyond.set(v, AIR[P.role] ? P : Q);
        yf = AIR[P.role] ? yb : ya;
        if ((AIR[P.role] ? Q : P).F.kind === 'classic' && unguarded(AIR[P.role] ? P : Q)) v.bare = 1;
      } else if (o.what === 'window') {
        v.pass = 0;
        v.kind = 'glass';
        v.glass = 1;
      } else if (o.what === 'edge') {
        v.deck = 1;
        v.kind = 'edge';
        yf = P.role === 'pit' ? yb : ya;
      } else if (!air) {
        if (!tall(P, Q, w)) {
          y1 = Math.min(top, yf + (low ? 1.12 : w > 1.3 ? 2.3 : 2.08));
          if (!low && w < 1.2 && w > 0.85 && !v.stair) {
            v.kind = 'normal';
            const K = [kind, Q.F.kind];
            if (
              pick(3) < (K.includes('hotel') || K.includes('hood') ? 0.8 : 0.5) &&
              !K.includes('classic') &&
              !K.includes('gap')
            ) {
              v.leaf = 1;
              v.hw = Math.min(w / 2, 0.48);
            }
          } else if (!low && w > 1.2) v.kind = 'wide';
          else if (low) v.kind = 'tiny';
        }
      }
      if (o.what === 'steel') {
        Object.assign(v, { leaf: 1, steel: 1, ajar: 0, kind: 'normal', hw: Math.min(w / 2, 0.66) });
        y1 = yf + 2.2;
      }
      if (v.stair) y1 = Math.min(top, Math.max(y1, yf + 1.95));
      v.base = yf;
      v.yf = yf;
      v.y0 = v.kind === 'slot' ? top - 0.06 - 0.62 - 0.16 * pick(4) : v.glass ? yf + 0.85 : v.pass ? yf - 0.35 : yf;
      v.y1 = v.kind === 'slot' ? top - 0.06 : v.glass ? Math.min(top - 0.2, yf + 2.05) : Math.min(y1, top);
      if (AIR[P.role] && AIR[Q.role]) {
        v.y0 = Math.max(ya, yb) - 0.35;
        v.pass = 1;
        v.deck = 1;
      }
      v.h = v.y1 - yf;
      const level = Math.abs(lidAt(P, x, z) - lidAt(Q, x, z)) < 0.05;
      v.full = o.open && level;
      // one ceiling, with or without a floor under it: what is lit on one side of this is lit the same on the other
      v.one = level && (v.full || v.kind === 'rail' || v.kind === 'edge' || !!(AIR[P.role] && AIR[Q.role])) ? 1 : 0;
      v.seam =
        kind !== Q.F.kind /* a trim and a beam where one kind of place becomes another, and nowhere else */ ? 1 : 0;
      o.o = v;
    }
  }
  // doors between the same two rooms are told apart by where they are along the wall
  const by = new Map();
  for (const e of E)
    for (const o of e.opens)
      (by.get(o.o.a + '~' + o.o.b) || by.set(o.o.a + '~' + o.o.b, []).get(o.o.a + '~' + o.o.b)).push(o.o);
  for (const [q, l] of by)
    l.sort((a, b) => a.x + a.z * 1.371 - b.x - b.z * 1.371).forEach((o, i) => {
      o.id = 'n' + q + '~' + i;
    });
  // walls have a thickness, except where there is no wall
  const { t: set, inner: inn } = inside(P);
  let ux = 1,
    uz = 0,
    bl = 0;
  for (const e of E)
    if (e.l > bl) {
      bl = e.l;
      ux = e.ux;
      uz = e.uz;
    }
  if (P.lie) {
    const [c, s] = P.lie,
      m = q => {
        let a = 1e9,
          b = -1e9;
        for (const v of inn) {
          const t = q ? v.z * c - v.x * s : v.x * c + v.z * s;
          a = Math.min(a, t);
          b = Math.max(b, t);
        }
        return b - a;
      };
    if (m(1) > m(0)) {
      ux = -s;
      uz = c;
    } else {
      ux = c;
      uz = s;
    }
  }
  /* everything in a building lies the way the building does, or the tiles turn where two pieces of floor meet */ let a = 1e9,
    b = -1e9,
    c = 1e9,
    d = -1e9,
    x0 = 1e9,
    x1 = -1e9,
    z0 = 1e9,
    z1 = -1e9;
  for (const v of inn) {
    const s = v.x * ux + v.z * uz,
      t = -v.x * uz + v.z * ux;
    a = Math.min(a, s);
    b = Math.max(b, s);
    c = Math.min(c, t);
    d = Math.max(d, t);
    x0 = Math.min(x0, v.x);
    x1 = Math.max(x1, v.x);
    z0 = Math.min(z0, v.z);
    z1 = Math.max(z1, v.z);
  }
  const wid = Math.min(b - a, d - c),
    len = Math.max(b - a, d - c),
    D = kind === 'camp' ? 'office' : kind,
    first = laid(P, q => openings(q).flatMap(l => l.map(o => o.q))),
    lie = first.lie || P.lie,
    // the finish goes by the piece of land, so a hall and the rooms off it are done the same
    land0 = first.F.who.t?.m || first.at,
    dh = district(kind, land0.x, land0.z, k),
    slim = (wid < 2.9 && len > wid * 2.2) || (NARROW[P.role] && wid < 3.2),
    rs = hash(ci, cj, 52, n),
    bare =
      AIR[P.role] ||
      P.slope ||
      P.role === 'landing' ||
      P.role === 'bridge' ||
      P.role === 'crawl' ||
      kind === 'gap' ||
      !!WET[P.role];
  const R = {
    id,
    n,
    ci,
    cj,
    lev: k,
    base,
    poly,
    drum: (P.key || '').includes('@'),
    pk: P.key || '',
    spot: P.F.who.t && P.key?.includes('*') ? spotOf(kind, land(P.F.who.t, k).h, P.key) : null,
    area: A,
    x: P.at.x,
    z: P.at.z,
    ux,
    uz,
    wid,
    len,
    role: P.role,
    kind: bare ? 'bare' : slim ? 'corridor' : A > 260 && D !== 'classic' && D !== 'market' && D !== 'hood' ? 'hall' : D,
    D,
    dh,
    h,
    odd: kind === 'gap' || P.role === 'crawl' ? 'low' : '',
    struct: [],
    block: [],
    fx: lie ? lie[0] : ux,
    fz: lie ? lie[1] : uz,
    stairs: [],
    ramps: [],
    ladders: [],
    foot: [],
    rs,
    inner: inn,
    x0,
    x1,
    z0,
    z1,
    flat: true,
    step: false,
    lo: base,
    hi: base,
    cx: 0,
    cz: 0,
    opens: [],
    holes: [],
    gaps: [],
    wells: [],
  };
  R.edges = E.map((l, i) => {
    const p = inn[i],
      q = inn[(i + 1) % m],
      len = Math.hypot(q.x - p.x, q.z - p.z),
      ok = len > 0.02,
      ux = ok ? (q.x - p.x) / len : l.ux,
      uz = ok ? (q.z - p.z) / len : l.uz;
    const e = {
      ax: p.x,
      az: p.z,
      bx: q.x,
      bz: q.z,
      ux,
      uz,
      nx: -uz,
      nz: ux,
      t: set[i],
      len: Math.max(0.01, len),
      opens: [],
    };
    for (const { o, j0, j1, d } of l.opens) {
      // from one end of it to the other, which at an open corner may lie past the end of this side
      const s = (o.x - p.x) * ux + (o.z - p.z) * uz;
      e.opens.push({ o, s0: s - o.hw, s1: s + o.hw, j0, j1, d });
      R.opens.push(o);
    }
    // with nothing at the corner, it is open right into the corner, however sharp that is
    for (const o of e.opens) {
      if (!o.j0 && !e.opens.some(q => q !== o && q.s0 < o.s0)) o.s0 = Math.min(o.s0, 0);
      if (!o.j1 && !e.opens.some(q => q !== o && q.s1 > o.s1)) o.s1 = Math.max(o.s1, e.len);
    }
    // nothing of this side to be seen, and so nothing to light
    e.none =
      !e.t &&
      e.opens.every(q => q.o.full) &&
      e.opens.reduce((s, q) => s + Math.min(e.len, q.s1) - Math.max(0, q.s0), 0) > e.len - 0.01;
    return e;
  });
  R.c0 = base + h;
  if (P.slope) {
    const q = P.slope;
    R.fp = { f0: q.y - q.g * (q.x * q.dx + q.z * q.dz), fx: q.g * q.dx, fz: q.g * q.dz };
    const Y = inn.map(v => R.fp.f0 + R.fp.fx * v.x + R.fp.fz * v.z);
    R.lo = Math.min(...Y);
    R.hi = Math.max(...Y);
    R.cx = R.fp.fx;
    R.cz = R.fp.fz;
    R.c0 = R.fp.f0 + 2.6;
    R.h = 2.6;
    R.base = R.lo;
  }
  if (P.role === 'pit') {
    R.pit = 1;
    R.air = 1;
    R.lo = R.hi = R.base = base - LV * 2 + 0.6;
    R.h = base + h - R.lo;
  } else if (P.role === 'void') {
    R.air = 1;
  }
  R.over = P.over.length ? P.over.map(o => ({ id: idOf(o.R), p: o.p })) : null;
  R.under = P.under.length ? P.under.map(o => ({ id: idOf(o.R), p: o.p })) : null;
  // the way up and the way down
  const who = F.who,
    st = F.link ? [] : planned(who, k);
  for (const s of st) {
    if (s.ramp) continue;
    const f = flight(who, s, s.d > 0 ? k : k - 1);
    if (!f || (s.d > 0 ? f.low : f.up) !== P) continue;
    climb(R, f, s.d > 0, idOf(f.low), idOf(f.up), goesOn(who, s, f));
  }
  if (!F.link) for (const s of F.steps) if (under(F, s.x + s.dx * 0.3, s.z + s.dz * 0.3) === P) few(R, s, base);
  for (const e of R.edges)
    for (const o of e.opens)
      if (o.o.kind === 'rail' && !R.air) banister(R, e, o, rim(beyond.get(o.o)));
      else if (o.o.kind === 'edge' && !R.pit) lip(R, e, o);
  if (who.t && !F.link)
    lay(R, K => {
      const B = floor(who, k - 1),
        q = [
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, 1],
        ].map(([a, b]) => ({
          x: K.x + a * (K.hx + 0.1) * K.c + b * (K.hz + 0.1) * K.s,
          z: K.z - a * (K.hx + 0.1) * K.s + b * (K.hz + 0.1) * K.c,
        }));
      let d = 1.6;
      if (B)
        for (const o of B.L) {
          const p = both(o.poly, area(q) < 0 ? q.slice().reverse() : q);
          if (p && Math.abs(area(p)) > 0.02) d = Math.min(d, o.slope || o.role === 'ramp' ? 0 : LV - height(o) - 0.16);
        }
      return d;
    });
  R.hole = R.holes.find(h => h.dn) || null;
  R.gap = R.gaps[0] || null;
  return R;
}
export function edgesOf(P) {
  const o = [];
  P.poly.forEach((a, i) => {
    const b = P.poly[(i + 1) % P.poly.length],
      l = Math.hypot(b.x - a.x, b.z - a.z);
    o.push({ a, b, nx: -(b.z - a.z) / l, nz: (b.x - a.x) / l, what: 'door' });
  });
  return o;
}
