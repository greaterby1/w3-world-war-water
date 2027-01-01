// A mall is one building, planned all at once: a walkway, a big shop at the end of every wing, and narrow deep ones shoulder to shoulder along it.
// Whatever does not fit is left out, and what is left out is rock. That is where the ragged outline comes from. A few ways to crawl go through the rock
import { hash, rng } from '../core/rng.js';
import { S } from '../core/size.js';
import { district } from './gen/lattice.js';
import { V, area, both, clip, holds, mid, mix, ok, pt, quadOf, thick } from './polygon.js';

const TAU = Math.PI * 2,
  add = (a, b, k = 1) => V(a.x + b.x * k, a.z + b.z * k),
  sub = (a, b) => V(a.x - b.x, a.z - b.z),
  len = a => Math.hypot(a.x, a.z),
  unit = a => {
    const l = len(a) || 1;
    return V(a.x / l, a.z / l);
  },
  left = d => V(-d.z, d.x),
  dot = (a, b) => a.x * b.x + a.z * b.z;
const built = new Map();
export const forgetMalls = () => built.clear();
export function hits(a, b, slack = 0.03) {
  // two convex pieces, truly overlapping
  if (Math.hypot(a.m.x - b.m.x, a.m.z - b.m.z) > a.r + b.r) return false;
  for (const [P, Q] of [
    [a.p, b.p],
    [b.p, a.p],
  ])
    for (let i = 0; i < P.length; i++) {
      const u = P[i],
        v = P[(i + 1) % P.length],
        l = Math.hypot(v.x - u.x, v.z - u.z);
      if (l < 0.02) continue;
      let nx = (v.z - u.z) / l,
        nz = -(v.x - u.x) / l,
        a0 = -1e9,
        a1 = 1e9,
        b0 = 1e9,
        b1 = -1e9;
      a1 = -1e9;
      a0 = 1e9;
      for (const q of P) {
        const d = q.x * nx + q.z * nz;
        a0 = Math.min(a0, d);
        a1 = Math.max(a1, d);
      }
      for (const q of Q) {
        const d = q.x * nx + q.z * nz;
        b0 = Math.min(b0, d);
        b1 = Math.max(b1, d);
      }
      if (a1 - b0 < slack || b1 - a0 < slack) return false;
    }
  return true;
}
export const know = c => {
  c.m = mid(c.p);
  c.r = Math.max(...c.p.map(v => Math.hypot(v.x - c.m.x, v.z - c.m.z)));
  return c;
};

// the blocks this one has been given, and their outer edge
export function ground(i, j) {
  const id = district(i, j).land,
    C = new Set([i + ',' + j]),
    Q = [[i, j]],
    rim = [];
  while (Q.length && C.size < 1500) {
    const [a, b] = Q.pop();
    for (const [da, db, ax, ea, eb] of [
      [1, 0, 1, a + 1, b],
      [-1, 0, 1, a, b],
      [0, 1, 0, a, b + 1],
      [0, -1, 0, a, b],
    ]) {
      const k = a + da + ',' + (b + db);
      if (C.has(k)) continue;
      if (district(a + da, b + db).land === id) {
        C.add(k);
        Q.push([a + da, b + db]);
      } else rim.push([ax, ea, eb]);
    }
  }
  const by = (p, q) => {
    for (let n = 0; n < p.length; n++) if (p[n] !== q[n]) return p[n] - q[n];
    return 0;
  };
  return { C, cells: [...C].map(k => k.split(',').map(Number)).sort(by), rim: rim.sort(by) };
} // always in the same order, whichever block asked first: everybody has to get the same building
export function blockOf(p) {
  const i = Math.floor(p.x / S),
    j = Math.floor(p.z / S);
  for (let r = 0; r < 2; r++)
    for (let a = -r; a <= r; a++)
      for (let b = -r; b <= r; b++)
        if (Math.max(Math.abs(a), Math.abs(b)) === r && holds(quadOf(i + a, j + b), p, -1e-6)) return [i + a, j + b];
  return [i, j];
}

function graph(r, c, R, reach) {
  // N: corners, E: walkways between them, ends: which corners finish in a big shop
  const N = [],
    E = [],
    ends = [],
    turn = r() * TAU,
    wing = (n, dir, half) => {
      const room = reach(N[n], dir) - half * 2 - 7;
      if (room < 13) return false;
      const L = Math.min(room, r.r(26, 74)),
        a = add(N[n], dir, L);
      if (L > 42 && r.p(0.55)) {
        const k = r.r(-0.42, 0.42),
          d2 = V(dir.x * Math.cos(k) - dir.z * Math.sin(k), dir.z * Math.cos(k) + dir.x * Math.sin(k)),
          b = add(N[n], dir, L * 0.52);
        N.push(b);
        E.push([n, N.length - 1]);
        const q = add(b, d2, Math.min(L * 0.48, Math.max(8, reach(b, d2) - half * 2 - 7)));
        N.push(q);
        E.push([N.length - 2, N.length - 1]);
      } else {
        N.push(a);
        E.push([n, N.length - 1]);
      }
      ends.push([N.length - 1, half]);
      return true;
    };
  const q = c.free ? r() : 1,
    dir = a => V(Math.cos(turn + a), Math.sin(turn + a)); // q: only the ones on the new map get to be anything else
  if (q < 0.17) {
    N.push(c);
    const n = r.i(3, 5);
    for (let i = 0; i < n; i++) wing(0, dir(((i + r.r(-0.12, 0.12)) / n) * TAU), r.r(10, 16));
    if (E.length > 1) return { N, E, ends, ring: 0 };
    N.length = E.length = ends.length = 0;
  } // a star
  else if (q < 0.33 && R > 45) {
    const L = R * 0.82,
      k = R * r.r(0.24, 0.32),
      n = r.i(2, 4);
    for (const s of [-1, 1])
      for (let i = 0; i <= n; i++) N.push(add(add(c, dir(0), (i / n - 0.5) * 2 * L * 0.8), dir(Math.PI / 2), s * k));
    for (let i = 0; i < n; i++) E.push([i, i + 1], [n + 1 + i, n + 2 + i]);
    for (let i = 0; i <= n; i++) if (!i || i === n || r.p(0.6)) E.push([i, n + 1 + i]);
    for (const i of [0, n, n + 1, 2 * n + 1]) if (r.p(0.6)) wing(i, dir(i % (n + 1) ? 0 : Math.PI), r.r(9, 13));
    return { N, E, ends, ring: 0 };
  } // a ladder
  else if (q < 0.48) {
    const n = 7,
      w = r.r(2.2, 4),
      q2 = R * r.r(0.5, 0.62);
    for (let i = 0; i < n; i++) N.push(add(c, dir((i / (n - 1) - 0.5) * w), q2));
    for (let i = 0; i < n - 1; i++) E.push([i, i + 1]);
    for (const [i, k] of [
      [0, 1],
      [n - 1, n - 2],
    ])
      if (!wing(i, unit(sub(N[i], N[k])), r.r(10, 15))) ends.push([i, r.r(8, 12)]);
    wing(3, dir(0), r.r(9, 13));
    return { N, E, ends, ring: 0 };
  } // a crescent
  else if (q < 0.6) {
    const L = Math.min(reach(c, dir(0)), reach(c, dir(Math.PI))) - 26;
    if (L > 24) {
      N.push(add(c, dir(0), -L), c, add(c, dir(0), L));
      E.push([0, 1], [1, 2]);
      ends.push([0, r.r(14, 21)], [2, r.r(14, 21)]);
      return { N, E, ends, ring: 0 };
    }
  } // one straight walk, and nowhere to turn off
  else if (q < 0.74 && R > 55) {
    const n = 9,
      q2 = R * r.r(0.46, 0.56);
    for (let i = 0; i < n; i++) N.push(add(c, dir((i / n) * TAU), q2));
    for (let i = 0; i < n; i++) E.push([i, (i + 1) % n]);
    for (let i = 0; i < n; i += 3) wing(i, dir((i / n) * TAU), r.r(9, 15));
    return { N, E, ends, ring: n };
  } // round
  if (R > 62 && r.p(0.68)) {
    // round a middle
    const n = r.i(4, 6),
      k = r.r(1, 1.4),
      q = Math.min(52, R * r.r(0.42, 0.52));
    for (let i = 0; i < n; i++) {
      const a = turn + ((i + r.r(-0.2, 0.2)) / n) * TAU,
        x = Math.cos(a) * q * k,
        z = Math.sin(a) * q;
      N.push(add(c, V(x * Math.cos(turn) - z * Math.sin(turn), z * Math.cos(turn) + x * Math.sin(turn))));
    }
    for (let i = 0; i < n; i++) E.push([i, (i + 1) % n]);
    let got = 0;
    for (let i = 0; i < n; i++)
      if (r.p(0.72) || (i > n - 3 && got < 2)) got += wing(i, unit(sub(N[i], c)), r.r(13, 20)) ? 1 : 0;
    return { N, E, ends, ring: n };
  }
  const d = V(Math.cos(turn), Math.sin(turn)),
    n = R > 70 ? 4 : 3;
  for (let i = 0; i < n; i++) {
    const t = (i / (n - 1) - 0.5) * R * 1.0,
      s = (i % 2 ? 1 : -1) * r.r(0.05, 0.2) * R;
    N.push(add(add(c, d, t), left(d), s));
  }
  for (let i = 0; i < n - 1; i++) E.push([i, i + 1]);
  for (const [i, k] of [
    [0, 1],
    [n - 1, n - 2],
  ]) {
    const u = unit(sub(N[i], N[k]));
    if (!wing(i, u, r.r(12, 18))) ends.push([i, 0]);
  }
  for (let i = 1; i < n - 1; i++)
    if (r.p(0.85)) {
      const a = unit(sub(N[i - 1], N[i])),
        b = unit(sub(N[i + 1], N[i]));
      wing(i, unit(V(-a.x - b.x, -a.z - b.z)), r.r(11, 17));
    }
  return { N, E, ends, ring: 0 };
}

export function building(i, j) {
  const D = district(i, j);
  let M = built.get(D.land);
  if (M) return M;
  if (built.size > 40) built.clear();
  const G = ground(i, j),
    inn = p => {
      const [a, b] = blockOf(p);
      return G.C.has(a + ',' + b);
    };
  built.set(D.land, (M = plan({ r: rng(hash(D.lu, D.lv, 980)), inn, cells: G.cells, rim: G.rim })));
  return M;
}
export function plan({ r, inn, cells, rim: rim0 = [], c = null, R = 0 }) {
  const reach = (p, d) => {
    let t = 0;
    while (t < 220 && inn(add(p, d, t))) t += 3;
    return t;
  };
  if (!c)
    for (const [a, b] of cells) {
      const q = mid(quadOf(a, b));
      let m = 1e9;
      for (let k = 0; k < 12; k++) m = Math.min(m, reach(q, V(Math.cos((k / 12) * TAU), Math.sin((k / 12) * TAU))));
      if (m > R) {
        R = m;
        c = q;
      }
    }
  c ||= mid(quadOf(...cells[0]));
  const free = c.free,
    g = graph(r, c, R, reach),
    W = free ? r.pick([3, 4.4, 5.2, 7]) * r.r(0.92, 1.08) : r.r(4.2, 5.8),
    big = free ? r.pick([0.75, 1, 1, 1.5]) : 1,
    Din = r.r(11, 14.5),
    P = [],
    put = (p, role, x) => {
      if (!ok(p)) return null;
      const q = know({ p, role, ...x });
      if (!p.every(inn) || P.some(o => hits(q, o))) return null;
      P.push(q);
      return q;
    };
  // where walkways meet, each keeps to its own side of the line halfway to the next one
  const at = g.N.map(() => []);
  g.E.forEach(([a, b], e) => {
    for (const [n, m] of [
      [a, b],
      [b, a],
    ])
      at[n].push({ e, a: Math.atan2(g.N[m].z - g.N[n].z, g.N[m].x - g.N[n].x) });
  });
  at.forEach(L => L.sort((p, q) => p.a - q.a));
  const trim = (p, n, e, side) => {
    const L = at[n],
      k = L.findIndex(q => q.e === e);
    if (L.length < 2) return p;
    for (const s of side ? [side] : [1, -1]) {
      const o = L[(k + s + L.length) % L.length];
      let gap = (o.a - L[k].a) * s;
      while (gap <= 1e-6) gap += TAU;
      const b = L[k].a + (s * gap) / 2;
      p = clip(p, g.N[n], Math.sin(b) * s, -Math.cos(b) * s);
      if (p.length < 3) return [];
    }
    return p;
  };
  const seg = g.E.map(([a, b], e) => {
    const A = g.N[a],
      B = g.N[b],
      l = len(sub(B, A)),
      d = unit(sub(B, A)),
      n = left(d);
    return {
      e,
      a,
      b,
      A,
      B,
      l,
      d,
      n,
      band: (t0, t1, s0, s1) => {
        const q = (t, s) => add(add(A, d, t), n, s);
        return [q(t0, s0), q(t1, s0), q(t1, s1), q(t0, s1)];
      },
      x0: at[a].length > 1 ? 40 : 0,
      x1: at[b].length > 1 ? 40 : 0,
    };
  });
  const fit = (s, p, side) => {
    p = trim(p, s.a, s.e, side);
    return p.length < 3 ? [] : trim(p, s.b, s.e, -side || 0);
  }; // side: which side of the walkway, seen from its first end
  for (const s of seg) {
    const p = fit(s, s.band(-s.x0, s.l + s.x1, -W, W), 0);
    if (ok(p)) P.push(know({ p, role: 'street', s }));
  }
  for (const [n, half] of g.ends) {
    if (!half) continue;
    const e = seg[at[n][0].e],
      out = unit(sub(g.N[n], e.b === n ? e.A : e.B)),
      l = left(out),
      o = r.r(-0.3, 0.3) * half,
      dp = half * r.r(1.5, 2.1),
      q = (t, s) => add(add(g.N[n], out, t), l, s + o);
    for (let k = 1; k > 0.45; k -= 0.18)
      if (put([q(0, -half * k), q(dp * k, -half * k), q(dp * k, half * k), q(0, half * k)], 'anchor')) break;
  }
  const lots = [];
  for (const s of seg)
    for (const side of [1, -1]) {
      const inside = g.ring && s.e < g.ring && dot(sub(c, mix(s.A, s.B, 0.5)), s.n) * side > 0,
        dp = inside ? Din : r.r(11, 19),
        svc = !inside && r.p(0.6);
      let t = -s.x0 * 0.9;
      while (t < s.l + s.x1 * 0.9) {
        const w = r.p(0.13) ? r.r(11, 17) : r.r(4.2, 8.2) * big,
          d1 = inside || svc ? dp : dp * r.r(0.72, 1.18);
        let e = t + w;
        if (s.l + s.x1 * 0.9 - e < 3) e = s.l + s.x1 * 0.9;
        const p = fit(s, s.band(t, e, W * side, (W + d1) * side), side);
        t = e;
        if (!ok(p) || area(p) < 14 || thick(p) < 2.6) continue;
        lots.push({
          p,
          s,
          side,
          d1,
          inside,
          half: () => fit(s, s.band(t - w, e, W * side, (W + d1 * 0.55) * side), side),
        });
      }
      if (svc)
        lots.push({ hall: 1, p: fit(s, s.band(-s.x0, s.l + s.x1, (W + dp) * side, (W + dp + 1.9) * side), side) });
    }
  let walk = 0;
  const hall = [];
  for (const o of lots) {
    if (o.hall) {
      hall.push(o.p);
      continue;
    }
    if (r.p(o.inside ? 0.11 : 0.05) && thick(o.p) < 9) {
      if (put(o.p, 'pass')) walk += o.inside ? 1 : 0;
      continue;
    } // a way through between two shops
    if (o.d1 > 12 && r.p(0.45)) {
      const [bk, fr] = both(
        o.p,
        add(o.s.A, o.s.n, (W + o.d1 * r.r(0.62, 0.78)) * o.side),
        o.s.n.x * o.side,
        o.s.n.z * o.side,
      );
      if (ok(fr) && put(fr, 'shop')) {
        put(bk, 'back');
        continue;
      }
    }
    if (!put(o.p, 'shop')) {
      const h = o.half();
      if (ok(h) && area(h) > 14 && thick(h) > 2.6) put(h, 'shop');
    }
  }
  for (const h of hall)
    if (h.length > 2) {
      const u = unit(sub(h[1], h[0])),
        ts = h.map(v => dot(v, u)),
        lo = Math.min(...ts),
        hi = Math.max(...ts),
        n = Math.max(1, Math.round((hi - lo) / 9));
      for (let k = 0; k < n; k++) {
        let p = clip(h, add(V(0, 0), u, lo + ((hi - lo) * k) / n), u.x, u.z);
        p = clip(p, add(V(0, 0), u, lo + ((hi - lo) * (k + 1)) / n), -u.x, -u.z);
        put(p, 'hall');
      }
    }
  if (g.ring) {
    let p = [V(c.x - 90, c.z - 90), V(c.x + 90, c.z - 90), V(c.x + 90, c.z + 90), V(c.x - 90, c.z + 90)];
    for (const s of seg.slice(0, g.ring)) {
      const sd = dot(sub(c, s.A), s.n) > 0 ? 1 : -1;
      p = clip(p, add(s.A, s.n, (W + Din) * sd), s.n.x * sd, s.n.z * sd);
    }
    if (ok(p) && area(p) > 60) {
      put(p, area(p) > 160 ? 'court' : 'back');
      if (!walk) {
        const o = P.find(
          q =>
            q.role === 'shop' &&
            P.some(w => w.role === 'court' && touch(q, w)) &&
            P.some(w => w.role === 'street' && touch(q, w)),
        );
        if (o) o.role = 'pass';
      }
    }
  }
  // stairs half way along a walkway, where the floor above has a bridge
  const long = seg.filter(s => s.l > 16).sort((a, b) => b.l - a.l),
    st = long
      .slice(0, Math.max(1, Math.min(4, Math.ceil(long.length * 0.6))))
      .map(s => ({ s, t: s.l * r.r(0.4, 0.6) }));
  if (!st.length) st.push({ s: seg[0], t: seg[0].l / 2 });
  // out through the rock. From the edge of its land to the nearest wall it can get at
  const gates = new Map(),
    rim = rim0.map(([ax, a, b]) => {
      const p = pt(a, b),
        q = ax ? pt(a, b + 1) : pt(a + 1, b);
      return { ax, a, b, p, q, th: Math.atan2((p.z + q.z) / 2 - c.z, (p.x + q.x) / 2 - c.x) };
    }),
    want = !rim.length ? 0 : Math.min(rim.length, Math.max(4, Math.round(rim.length / 3.2))),
    off = r() * TAU;
  const doors = P.filter(q => ['street', 'anchor', 'hall', 'shop', 'back'].includes(q.role)).flatMap(q =>
    q.p
      .map((a, n) => {
        const b = q.p[(n + 1) % q.p.length],
          l = len(sub(b, a)),
          d = unit(sub(b, a));
        let o = left(d);
        if (dot(sub(q.m, a), o) > 0) o = V(-o.x, -o.z);
        return { q, a, b, l, d, o, m: mix(a, b, 0.5) };
      })
      .filter(e => e.l > 2.6),
  );
  const tunnel = (from, dirIn, e, hw, role, end) => {
    const t = Math.max(hw + 0.3, Math.min(e.l - hw - 0.3, dot(sub(from, e.a), e.d))),
      to = add(e.a, e.d, t),
      out = [],
      L = len(sub(to, from));
    if (L < 1.5 || dot(e.o, unit(sub(from, to))) < 0.35 || (dirIn && dot(dirIn, unit(sub(to, from))) < 0.35))
      return null;
    const v = unit(sub(to, from)),
      k = L > 9 ? add(mix(from, to, r.r(0.35, 0.65)), left(v), r.r(-0.16, 0.16) * L) : null,
      W2 = k ? [from, k, to] : [from, to];
    let cutN = null;
    for (let n = 0; n < W2.length - 1; n++) {
      const a = W2[n],
        b = W2[n + 1],
        d = unit(sub(b, a)),
        s = left(d),
        lo = n ? 6 : 6;
      let p = [
        add(add(a, d, -lo), s, -hw),
        add(add(b, d, lo), s, -hw),
        add(add(b, d, lo), s, hw),
        add(add(a, d, -lo), s, hw),
      ];
      if (n) p = clip(p, a, cutN.x, cutN.z);
      else p = clip(p, a, end.x, end.z);
      if (n < W2.length - 2) {
        const d2 = unit(sub(W2[n + 2], b));
        cutN = unit(add(d, d2));
        p = clip(p, b, -cutN.x, -cutN.z);
      } else p = clip(p, e.a, e.o.x, e.o.z);
      if (!ok(p)) return null;
      out.push(know({ p, role }));
    }
    const f = out[0].p,
      gapOk = f.length > 2;
    if (!gapOk) return null;
    for (const q of out) {
      if (q.p.some(v => !inn(add(v, sub(q.m, v), 0.02)))) return null;
      for (const o of P) if (hits(q, o)) return null;
    }
    return out;
  };
  for (let n = 0; n < want; n++) {
    const th = off + (n / want) * TAU,
      L = rim
        .map(e => [Math.abs(Math.atan2(Math.sin(e.th - th), Math.cos(e.th - th))), e])
        .sort((a, b) => a[0] - b[0])
        .slice(0, 5);
    let done = false;
    for (const [, e] of L) {
      const key = e.ax + ',' + e.a + ',' + e.b;
      if (gates.has(key) || done) continue;
      const wide = r.p(0.38),
        hw = wide ? r.r(1.1, 1.9) : 0.5,
        t = r.r(0.3, 0.7),
        from = mix(e.p, e.q, t),
        u = unit(sub(e.q, e.p));
      let o = left(u);
      if (!inn(add(from, o, 1))) o = V(-o.x, -o.z);
      for (const d of doors
        .map(d => [len(sub(d.m, from)), d])
        .sort((a, b) => a[0] - b[0])
        .slice(0, 26)) {
        const T = tunnel(from, o, d[1], hw, wide ? 'entry' : 'crawl', o);
        if (!T) continue;
        P.push(...T);
        const cc = dot(unit(sub(T.length > 1 ? T[0].m : d[1].m, from)), o);
        gates.set(key, { t, hw: hw * 0.98, kind: wide ? 'entry' : 'crawl' });
        done = true;
        break;
      }
    }
  }
  // and some that only go from one part of it to another, which is worse
  for (let n = 0, got = 0; n < 160 && got < 12; n++) {
    const a = r.pick(doors),
      hw = 0.48;
    if (!a || a.l < 3) continue;
    const from = add(a.a, a.d, r.r(hw + 0.4, a.l - hw - 0.4)),
      L = doors.filter(d => d.q !== a.q && len(sub(d.m, from)) < 34 && dot(sub(d.m, from), a.o) > 3);
    if (!L.length) continue;
    const T = tunnel(from, a.o, r.pick(L), hw, 'crawl', a.o);
    if (T) {
      P.push(...T);
      got++;
    }
  }
  return { c, R, P, W, st, gates, seg, ring: g.ring };
}
function touch(a, b) {
  for (let i = 0; i < a.p.length; i++)
    for (let j = 0; j < b.p.length; j++) {
      const u = a.p[i],
        v = a.p[(i + 1) % a.p.length],
        p = b.p[j],
        q = b.p[(j + 1) % b.p.length],
        d = unit(sub(v, u)),
        n = left(d);
      if (Math.abs(dot(sub(p, u), n)) > 0.01 || Math.abs(dot(sub(q, u), n)) > 0.01) continue;
      const l = len(sub(v, u)),
        s = dot(sub(p, u), d),
        t = dot(sub(q, u), d);
      if (Math.min(l, Math.max(s, t)) - Math.max(0, Math.min(s, t)) > 1.2) return true;
    }
  return false;
}
export function floorPlan(M, k, top, D) {
  M.F ||= new Map();
  let F = M.F.get(k);
  if (F) return F;
  const L = [],
    r = rng(hash(D.lu, D.lv, 981, k)),
    g = 2.1,
    W = M.W;
  for (const q of M.P) {
    if (!k) {
      L.push({ p: q.p, role: q.role, tall: q.role === 'street' && top });
      continue;
    }
    if (q.role === 'crawl' || q.role === 'entry') continue;
    if (q.role !== 'street') {
      L.push({ p: q.p, role: q.role });
      continue;
    }
    const s = q.s,
      [a, m0] = both(q.p, add(s.A, s.n, W - g), s.n.x, s.n.z),
      [b, m] = both(m0, add(s.A, s.n, g - W), -s.n.x, -s.n.z);
    for (const e of [a, b]) if (ok(e)) L.push({ p: e, role: 'gallery' });
    let v = m,
      spans = M.st.filter(q => q.s === s).map(q => [q.t - 2.8, q.t + 2.8]);
    if (!spans.length && s.l > 12 && r.p(0.6)) {
      const t = s.l * r.r(0.3, 0.7);
      spans = [[t - 1.3, t + 1.3]];
    }
    for (const [t0, t1] of spans) {
      const [far, near] = both(v, add(s.A, s.d, t1), s.d.x, s.d.z),
        [br, back] = both(near, add(s.A, s.d, t0), s.d.x, s.d.z);
      if (ok(br)) L.push({ p: br, role: 'bridge' });
      if (ok(back)) L.push({ p: back, role: 'void' });
      v = far;
    }
    if (ok(v)) L.push({ p: v, role: 'void' });
  }
  M.F.set(k, (F = L));
  return F;
}
