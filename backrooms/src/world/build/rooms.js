// One finished room.
import { hash, hash01 } from '../../core/rng.js';
import { T, LV } from '../../core/size.js';
import { lay } from '../levels.js';
import { mallStairs } from '../fold.js';
import { M as MAT } from '../props.js';
import { AIR, NARROW, area, both, has } from './outline.js';
import { floor, idOf, under } from './floors.js';
import { SELLS, WET, district, height, sky } from './districts.js';
import { flight, holesIn } from './flights.js';
import { banister, climb, few, frame, lip } from '../build.js';

// Where every wall that met at a corner has been left out, what is left of the corner is a splinter standing in the open. Somebody has to hold the ceiling up there: it is made into a proper square pillar.
// Everybody whose floor it stands on works it out from the same drawing, and builds the part of it that is on their side
const REACH = 0.62,
  STOPS = { rail: 1, slot: 1, window: 1 },
  wideOf = (P, o) => {
    const w = o.s1 - o.s0,
      c = (o.s0 + o.s1) / 2;
    return w < 1.2 && w > 0.85 && o.what !== 'sky'
      ? [c - 0.48, c + 0.48, 1]
      : [o.s0, o.s1, w < 1.7 && o.what !== 'sky' ? 1 : 0];
  };
function round(P, x, z) {
  const L = [P];
  for (let n = 0; n < L.length && L.length < 12; n++)
    for (const e of holesIn(L[n]))
      for (const o of e.opens)
        if (!L.includes(o.q)) {
          const t = Math.max(0, Math.min(e.l, (x - e.a.x) * e.ux + (z - e.a.z) * e.uz));
          if (Math.hypot(e.a.x + e.ux * t - x, e.a.z + e.uz * t - z) < REACH) L.push(o.q);
        }
  return L.filter(Q => holesIn(Q).every(e => (x - e.a.x) * e.nx + (z - e.a.z) * e.nz > -REACH));
}
// nothing over it either: the ceiling goes straight on, and there is no beam
function bare2(P, o) {
  const Q = o.q,
    k = P.F.kind;
  if (AIR[P.role] || AIR[Q.role] || P.slope || Q.slope) return true;
  if (Math.abs(height(P) - height(Q)) > 0.049) return false;
  return tallWay(P, o);
}
function tallWay(P, o) {
  const Q = o.q,
    k = P.F.kind,
    w = o.s1 - o.s0;
  return (
    o.what === 'sky' ||
    o.what === 'mid' ||
    (!!P.key && P.key === Q.key && k === Q.F.kind) ||
    ((w > 2.3 ||
      (NARROW[P.role] && NARROW[Q.role]) ||
      (w > 1.2 && k === Q.F.kind && (k === 'classic' || k === 'blank'))) &&
      !(k !== Q.F.kind && w < 4))
  );
}
function splinters(P) {
  if (P.spl) return P.spl;
  const out = (P.spl = []);
  if (AIR[P.role] || P.slope || P.role === 'crawl' || P.F.kind === 'hood' || P.F.kind === 'gap') return out;
  const E = holesIn(P),
    C = [];
  for (const e of E) {
    C.push([e.a.x, e.a.z]);
    for (const o of e.opens) for (const s of [o.s0, o.s1]) C.push([e.a.x + e.ux * s, e.a.z + e.uz * s]);
  }
  for (let [x, z] of C) {
    let B = null,
      L;
    for (let it = 0; it < 2; it++) {
      L = round(P, x, z);
      B = null;
      if (L.some(Q => AIR[Q.role] || Q.slope || Math.abs(Q.F.base - P.F.base) > 0.05)) break;
      const pt = [];
      let bad = 0;
      for (const Q of L)
        for (const e of holesIn(Q)) {
          const d = (x - e.a.x) * e.nx + (z - e.a.z) * e.nz;
          if (Math.abs(d) >= REACH) continue;
          const m = (x - e.a.x) * e.ux + (z - e.a.z) * e.uz,
            r = Math.sqrt(REACH * REACH - d * d),
            S = e.opens.filter(o => !STOPS[o.what]).map(o => wideOf(Q, o));
          for (const s of [m - r, m + r]) if (s > 0 && s < e.l && !S.some(o => s > o[0] && s < o[1])) bad = 1;
          const lo = Math.max(0, m - r),
            hi = Math.min(e.l, m + r);
          if (hi <= lo) continue;
          const K = e.l - S.reduce((a, o) => a + o[1] - o[0], 0) < 0.13 && e.opens.every(o => bare2(Q, o));
          let at = lo;
          for (const o of [...S, [hi, hi]]) {
            if (Math.min(o[0], hi) - at > 0.004) pt.push([e, at], [e, Math.min(o[0], hi)]);
            at = Math.max(at, o[1]);
          }
          if (!K) for (const o of S) for (const s of [o[0], o[1]]) if (s >= lo && s <= hi) pt.push([e, s]);
        }
      if (bad || !pt.length) break;
      const v = Array.from({ length: 24 }, (_, i) => [
        x + Math.cos(i * 0.2618) * REACH,
        z + Math.sin(i * 0.2618) * REACH,
      ]);
      if (v.some(([a, b]) => !L.some(Q => has(Q.poly, a, b, -0.03)))) break;
      const p = pt.map(([e, s]) => [e.a.x + e.ux * s, e.a.z + e.uz * s]),
        X = p.map(q => q[0]),
        Z = p.map(q => q[1]);
      x = Math.round((Math.min(...X) + Math.max(...X)) * 25) / 50;
      z = Math.round((Math.min(...Z) + Math.max(...Z)) * 25) / 50;
      B = { x, z, pt, p, L };
    }
    if (!B || out.some(q => Math.hypot(q.x - x, q.z - z) < 0.5)) continue;
    let u = null;
    for (const [e] of B.pt) {
      const n = e.uz < -1e-6 || (Math.abs(e.uz) <= 1e-6 && e.ux < 0) ? [-e.ux, -e.uz] : [e.ux, e.uz];
      if (!u || e.l > u[2] + 0.01 || (Math.abs(e.l - u[2]) <= 0.01 && n[0] > u[0])) u = [...n, e.l];
    }
    const [ux, uz] = u,
      g = ([a, b]) => [(a - x) * ux + (b - z) * uz, -(a - x) * uz + (b - z) * ux],
      q = B.p.map(g),
      box = [
        Math.min(...q.map(v => v[0])) - 0.125,
        Math.max(...q.map(v => v[0])) + 0.125,
        Math.min(...q.map(v => v[1])) - 0.125,
        Math.max(...q.map(v => v[1])) + 0.125,
      ],
      clear = [],
      need = B.L.some(Q =>
        holesIn(Q).some(e =>
          e.opens.some(o => {
            const s = Math.max(o.s0, Math.min(o.s1, (x - e.a.x) * e.ux + (z - e.a.z) * e.uz));
            return (
              Math.hypot(e.a.x + e.ux * s - x, e.a.z + e.uz * s - z) < REACH &&
              (STOPS[o.what] || wideOf(Q, o)[2] || !tallWay(Q, o))
            );
          }),
        ),
      ); // no way through may be made any narrower than a door
    for (const Q of B.L)
      for (const e of holesIn(Q))
        for (const o of e.opens) {
          if (STOPS[o.what]) continue;
          const [a, b, small] = wideOf(Q, o),
            i = small ? 0.015 : 0.28;
          for (let k = 0; k <= 8; k++) {
            const s = a + i + ((b - a - i * 2) * k) / 8;
            for (const h of [-0.13, 0, 0.13]) clear.push(g([e.a.x + e.ux * s + e.nx * h, e.a.z + e.uz * s + e.nz * h]));
          }
        }
    if (!need && hash01(Math.round(x * 2), Math.round(z * 2), P.F.k, 1733) > 0.1) {
      out.push({ x, z, ux, uz, gone: 1, box, y1: Math.min(...B.L.map(Q => height(Q))), L: B.L });
      continue;
    } // nothing leans on it, so it goes
    const hits = b => clear.some(([s, t]) => s > b[0] && s < b[1] && t > b[2] && t < b[3]),
      grow = [0, 1, 2, 3];
    for (const i of grow) {
      const d = i & 1 ? 1 : -1;
      for (let k = 0; k < 12 && hits(box); k++) {
        const t = box.slice();
        t[i] -= d * 0.03;
        if (t[i & 2 ? 3 : 1] - t[i & 2 ? 2 : 0] < 0.12) break;
        if (
          clear.filter(([s, r]) => s > t[0] && s < t[1] && r > t[2] && r < t[3]).length <
          clear.filter(([s, r]) => s > box[0] && s < box[1] && r > box[2] && r < box[3]).length
        )
          box[i] = t[i];
        else break;
      }
    }
    for (let k = 0; k < 14; k++)
      for (const i of grow) {
        if (box[i & 2 ? 3 : 1] - box[i & 2 ? 2 : 0] > 0.38) continue;
        const t = box.slice();
        t[i] += (i & 1 ? 1 : -1) * 0.02;
        if (!hits(t)) box[i] = t[i];
      }
    out.push({
      x: x + ((box[0] + box[1]) / 2) * ux - ((box[2] + box[3]) / 2) * uz,
      z: z + ((box[0] + box[1]) / 2) * uz + ((box[2] + box[3]) / 2) * ux,
      ux,
      uz,
      hx: (box[1] - box[0]) / 2,
      hz: (box[3] - box[2]) / 2,
      L: B.L,
    });
  }
  return out;
}
function pillars(P) {
  const near = new Set([P]);
  for (let n = 0; n < 2; n++)
    for (const Q of [...near]) for (const e of holesIn(Q)) for (const o of e.opens) near.add(o.q);
  const all = [];
  for (const Q of near) for (const c of splinters(Q)) all.push(c);
  all.sort((a, b) => a.x - b.x || a.z - b.z);
  const keep = [];
  for (const c of all) if (!keep.some(k => Math.hypot(k.x - c.x, k.z - c.z) < 0.5)) keep.push(c);
  return keep.filter(c => c.L.includes(P));
}
function pillar(R, P, c) {
  // the sides of it that this room can see, each only as far as the room goes
  const h = R.h,
    p = [{ x: 0, y: 0, z: 0, w: c.hx * 2, h, d: c.hz * 2, m: MAT.paint, ghost: 1 }],
    yaw = Math.atan2(-c.uz, c.ux); // local x is along u, local z across it
  for (const [n, a, b] of [
    [0, c.hx, c.hz],
    [1, c.hz, c.hx],
    [2, c.hx, c.hz],
    [3, c.hz, c.hx],
  ]) {
    const w = (n * Math.PI) / 2,
      s = Math.sin(w),
      k = Math.cos(w),
      at = t => {
        const X = t * k + b * s,
          Z = -t * s + b * k;
        return [c.x + X * c.ux - Z * c.uz, c.z + X * c.uz + Z * c.ux];
      };
    let lo = -a,
      hi = a;
    const [ax, az] = at(-a),
      [bx, bz] = at(a);
    for (const e of holesIn(P)) {
      const u = (ax - e.a.x) * e.nx + (az - e.a.z) * e.nz,
        v = (bx - e.a.x) * e.nx + (bz - e.a.z) * e.nz;
      if (u < 0 && v < 0) {
        lo = 1;
        hi = 0;
        break;
      }
      if (u < 0) lo = Math.max(lo, -a + (2 * a * u) / (u - v));
      else if (v < 0) hi = Math.min(hi, -a + (2 * a * u) / (u - v));
    }
    if (hi - lo < 0.01) continue;
    const t = (lo + hi) / 2;
    p.push({
      x: t * k + (b - 0.02) * s,
      y: 0,
      z: -t * s + (b - 0.02) * k,
      w: hi - lo,
      h,
      d: 0.04,
      yaw: w,
      m: MAT.paint,
      own: 1,
    });
  }
  if (p.length < 2) p.length = 1;
  const f = frame(c.x, c.z, yaw, p);
  f.y = R.lo;
  f.pillar = 1;
  R.struct.push(f);
  R.foot.push({ x: c.x, z: c.z, ux: c.ux, uz: c.uz, hx: c.hx + 0.22, hz: c.hz + 0.22, y0: R.lo - 0.2, y1: R.lo + h });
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
  // which sides are open to somebody
  const E = holesIn(P).map(e => ({ ...e }));
  const flat = !P.slope,
    base = F.base,
    opens = [],
    yAt = (Q, x, z) =>
      Q.slope ? Q.slope.y + Q.slope.g * ((x - Q.slope.x) * Q.slope.dx + (z - Q.slope.z) * Q.slope.dz) : Q.F.base,
    lidAt = (Q, x, z) => yAt(Q, x, z) + (Q.slope ? 2.6 : Q.role === 'camp' ? 3.45 : Q.role === 'way' ? 2.9 : height(Q));
  for (const e of E) {
    const J = e.opens.map(o => ({ ...o }));
    const K = J.filter(
      o =>
        o.what !== 'slot' ||
        (!AIR[P.role] &&
          !AIR[o.q.role] &&
          !P.slope &&
          !o.q.slope &&
          P.role !== 'crawl' &&
          o.q.role !== 'crawl' &&
          Math.abs(P.F.base - o.q.F.base) < 0.05 &&
          Math.min(height(P), height(o.q)) > 2.2),
    );
    e.opens = K;
    for (const o of K) {
      const c = (o.s0 + o.s1) / 2,
        x = e.a.x + e.ux * c,
        z = e.a.z + e.uz * c,
        w = o.s1 - o.s0,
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
      const air =
          o.what === 'sky' ||
          o.what === 'mid' ||
          (o.what === 'out' &&
            !!P.key &&
            P.key === Q.key &&
            F.kind === Q.F.kind &&
            F.who.t &&
            Q.F.who.t &&
            Math.abs(ya - yb) < 0.05),
        /* one room, where the land under it changes */ low = P.role === 'crawl' || Q.role === 'crawl';
      let y1 = top;
      if (o.what === 'slot') {
        v.pass = 0;
        v.kind = 'slot';
      } else if (o.what === 'rail') {
        v.pass = 0;
        v.kind = 'rail';
        yf = AIR[P.role] ? yb : ya;
      } else if (o.what === 'window') {
        v.pass = 0;
        v.kind = 'glass';
        v.glass = 1;
      } else if (o.what === 'edge') {
        v.deck = 1;
        v.kind = 'edge';
        yf = P.role === 'pit' ? yb : ya;
      } else if (!air) {
        const ways = NARROW[P.role] && NARROW[Q.role],
          big = w > 2.3 || ways || (w > 1.2 && F.kind === Q.F.kind && (kind === 'classic' || kind === 'blank'));
        if (!big || (F.kind !== Q.F.kind && w < 4)) {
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
              v.hw = 0.48;
            }
          } else if (!low && w > 1.2) v.kind = 'wide';
          else if (low) v.kind = 'tiny';
        }
      }
      if (o.what === 'steel') {
        Object.assign(v, { leaf: 1, steel: 1, ajar: 0, kind: 'normal', hw: 0.66 });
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
      v.full =
        v.y1 > top - 0.02 &&
        Math.abs(lidAt(P, x, z) - lidAt(Q, x, z)) < 0.05 &&
        (Math.abs(ya - yb) < 0.05 || v.kind === 'rail');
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
  E.forEach((e, i) => {
    e.thin =
      e.opens.length &&
      e.opens.every(o => o.o.full && o.o.kind !== 'rail') &&
      e.opens.reduce((s, o) => s + o.s1 - o.s0, 0) > e.l - 0.13;
  });
  const ln = E.map(e => {
      const t = e.thin ? 0 : T;
      return { ...e, t, ax: e.a.x + e.nx * t, az: e.a.z + e.nz * t };
    }),
    inn = ln.map((l, i) => {
      const q = ln[(i + m - 1) % m],
        cr = q.ux * l.uz - q.uz * l.ux;
      if (Math.abs(cr) < 0.02) return { x: l.ax, z: l.az };
      const t = ((l.ax - q.ax) * l.uz - (l.az - q.az) * l.ux) / cr;
      return { x: q.ax + q.ux * t, z: q.az + q.uz * t };
    });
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
    dh = district(kind, P.at.x, P.at.z, k),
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
    fx: P.lie ? P.lie[0] : ux,
    fz: P.lie ? P.lie[1] : uz,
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
  R.edges = ln.map((l, i) => {
    const p = inn[i],
      q = inn[(i + 1) % m],
      e = {
        ax: p.x,
        az: p.z,
        bx: q.x,
        bz: q.z,
        ux: l.ux,
        uz: l.uz,
        nx: l.nx,
        nz: l.nz,
        t: l.t,
        len: Math.max(0.01, Math.hypot(q.x - p.x, q.z - p.z)),
        opens: [],
      };
    for (const { o } of l.opens) {
      const s = (o.x - p.x) * l.ux + (o.z - p.z) * l.uz;
      e.opens.push({ o, s0: Math.max(0, s - o.hw), s1: Math.min(e.len, s + o.hw) });
      R.opens.push(o);
    }
    e.opens = e.opens.filter(o => o.s1 > o.s0 + 0.05);
    /* the last few centimetres before a corner are only the thickness of the wall round it. Left standing, they are a post nobody can account for */ for (const o of e.opens)
      if (o.o.full && o.o.pass) {
        const n = R.D === 'classic' || R.D === 'blank' ? 0.36 : 0.2;
        if (o.s0 < n && !e.opens.some(p => p !== o && p.s0 < o.s0)) o.s0 = 0;
        if (e.len - o.s1 < n && !e.opens.some(p => p !== o && p.s1 > o.s1)) o.s1 = e.len;
      }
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
    st = F.link ? [] : who.t ? F.stairs : mallStairs(who.m, k);
  for (const s of st) {
    if (s.ramp) continue;
    const f = flight(who, s, s.d > 0 ? k : k - 1);
    if (!f || (s.d > 0 ? f.low : f.up) !== P) continue;
    climb(R, f, s.d > 0, idOf(f.low), idOf(f.up));
  }
  if (!F.link) for (const s of F.steps) if (under(F, s.x + s.dx * 0.3, s.z + s.dz * 0.3) === P) few(R, s, base);
  for (const e of R.edges)
    for (const o of e.opens)
      if (o.o.kind === 'rail' && !R.air) banister(R, e, o);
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
  if (!R.air && !P.slope)
    for (const c of pillars(P))
      if (c.gone)
        (R.free ||= []).push({
          x: c.x,
          z: c.z,
          r: REACH,
          ux: c.ux,
          uz: c.uz,
          box: c.box,
          y1: base + c.y1,
          L: c.L.map(idOf),
        });
      else pillar(R, P, c);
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
