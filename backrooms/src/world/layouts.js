// What fills one block of a building, and the few blocks that are somewhere in particular.
// Most of a place is ordinary: a route that lines up with the routes of the blocks round it, and rooms off that route. What kind of ordinary changes from wing to wing.
// About one block every seventy metres is a place instead: a way in, a tall floor laid out round one thing, and that thing in the middle of it
import { V } from './polygon.js';

const rect = (x0, x1, y0, y1, role, o) => ({ p: [V(x0, y0), V(x1, y0), V(x1, y1), V(x0, y1)], role, ...o });

// half how wide a passage is. The same in all of one place, so that where one block hands it on to the next there is no step in the wall
const WIDTH = {
  classic: 1.4,
  blank: 1.5,
  shaft: 1.25,
  warren: 0.84,
  basement: 1.15,
  home: 0.78,
  office: 0.95,
  hotel: 0.9,
  archive: 0.95,
};

// ---- drawing with a ruler. Boxes are laid one over another, the last on top, and what shows is cut into as few clean rectangles as it will go into
export function mosaic(x0, x1, y0, y1, boxes, tag0 = '') {
  const line = (a, b, v) => {
      const o = [a, b];
      for (const q of v) if (q > a + 0.02 && q < b - 0.02 && !o.some(e => Math.abs(e - q) < 0.02)) o.push(q);
      return o.sort((p, q) => p - q);
    },
    X = line(
      x0,
      x1,
      boxes.flatMap(b => [b[0], b[1]]),
    ),
    Y = line(
      y0,
      y1,
      boxes.flatMap(b => [b[2], b[3]]),
    ),
    n = X.length - 1,
    m = Y.length - 1,
    T = [];
  for (let j = 0; j < m; j++)
    for (let i = 0; i < n; i++) {
      const x = (X[i] + X[i + 1]) / 2,
        y = (Y[j] + Y[j + 1]) / 2;
      let t = tag0;
      for (const b of boxes) if (x > b[0] && x < b[1] && y > b[2] && y < b[3]) t = b[4];
      T.push(t);
    }
  // cut right across, each time where it does least harm: through as little plain floor as it can, and never leaving a strip nobody could walk down
  const out = [],
    at = (i, j) => T[j * n + i],
    any = (i0, i1, j0, j1) => {
      for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) if (at(i, j) !== 'solid') return 1;
      return 0;
    },
    cut = (a, b, c, d) => {
      const t = at(a, c);
      let all = 1;
      for (let j = c; j < d && all; j++) for (let i = a; i < b; i++) if (at(i, j) !== t) all = 0;
      if (all) return void out.push([X[a], X[b], Y[c], Y[d], t]);
      let best = null,
        bs = 1e9;
      const weigh = (v, lo, hi, p, q, up) => {
        v += (lo < 1.25 ? 9 * any(...p) : 0) + (hi < 1.25 ? 9 * any(...q) : 0);
        if (v < bs - 1e-9) {
          bs = v;
          best = up;
        }
      };
      for (let i = a + 1; i < b; i++) {
        let same = 0;
        for (let j = c; j < d; j++) if (at(i - 1, j) === at(i, j)) same += Y[j + 1] - Y[j];
        if (same < Y[d] - Y[c] - 0.01) weigh(same, X[i] - X[a], X[b] - X[i], [a, i, c, d], [i, b, c, d], [1, i]);
      }
      for (let j = c + 1; j < d; j++) {
        let same = 0;
        for (let i = a; i < b; i++) if (at(i, j - 1) === at(i, j)) same += X[i + 1] - X[i];
        if (same < X[b] - X[a] - 0.01) weigh(same, Y[j] - Y[c], Y[d] - Y[j], [a, b, c, j], [a, b, j, d], [0, j]);
      }
      if (best[0]) {
        cut(a, best[1], c, d);
        cut(best[1], b, c, d);
      } else {
        cut(a, b, c, best[1]);
        cut(a, b, best[1], d);
      }
    };
  cut(0, n, 0, m);
  // what was cut for nothing goes back together
  const eq = (p, q) => Math.abs(p - q) < 1e-6;
  for (let again = 1; again;) {
    again = 0;
    for (let i = 0; i < out.length; i++)
      for (let j = out.length - 1; j > i; j--) {
        const p = out[i],
          q = out[j];
        if (p[4] !== q[4] || p[4] === 'star') continue;
        const x = eq(p[2], q[2]) && eq(p[3], q[3]) && (eq(p[1], q[0]) || eq(p[0], q[1])),
          y = eq(p[0], q[0]) && eq(p[1], q[1]) && (eq(p[3], q[2]) || eq(p[2], q[3]));
        if (!x && !y) continue;
        out[i] = [Math.min(p[0], q[0]), Math.max(p[1], q[1]), Math.min(p[2], q[2]), Math.max(p[3], q[3]), p[4]];
        out.splice(j, 1);
        again = 1;
      }
  }
  return out;
}
// the way through: from one side to the other with a turn or more in it, and a branch to every gate above and below
function route(x0, x1, y0, y1, r, G, w, turns = 1) {
  const o = [],
    P = [[x0, G.w]],
    X = [];
  for (let n = 0; n < turns; n++) X.push(x0 + ((x1 - x0) * (n + r.r(0.35, 0.65))) / turns);
  let y = G.w;
  X.forEach((x, n) => {
    const to = n === X.length - 1 ? G.e : (y > (y0 + y1) / 2 ? y0 : y1) * 0.5 + ((y0 + y1) / 2) * 0.5 + r.r(-1.5, 1.5);
    P.push([x, y], [x, to]);
    y = to;
  });
  P.push([x1, G.e]);
  const leg = (a, b) =>
    o.push([
      Math.max(x0, Math.min(a[0], b[0]) - (a[0] === b[0] ? w : 0)),
      Math.min(x1, Math.max(a[0], b[0]) + (a[0] === b[0] ? w : 0)),
      Math.max(y0, Math.min(a[1], b[1]) - w),
      Math.min(y1, Math.max(a[1], b[1]) + w),
      'way',
    ]);
  for (let n = 1; n < P.length; n++) leg(P[n - 1], P[n]);
  const at = x => {
    for (let n = 1; n < P.length; n++) if (P[n][1] === P[n - 1][1] && x <= P[n][0] + 1e-9) return P[n][1];
    return G.e;
  };
  for (const x of G.s) o.push([x - w, x + w, y0, at(x) + w * 0.5, 'way']);
  for (const x of G.n) o.push([x - w, x + w, at(x) - w * 0.5, y1, 'way']);
  return o;
}
// rooms out of what the route left over. lim: how small is small enough, side: the least a wall may be
function chop([a, b, c, d], r, lim, side, put, n = 0) {
  const w = b - a,
    h = d - c;
  if (Math.min(w, h) < 1.45) return put(a, b, c, d, 1);
  if (n > 6 || w * h < r.r(...lim) || Math.max(w, h) < side * 2) return put(a, b, c, d, 0);
  const f = r.r(0.34, 0.66);
  if (w > h * r.r(0.85, 1.15)) {
    const m = Math.max(a + side, Math.min(b - side, a + w * f));
    chop([a, m, c, d], r, lim, side, put, n + 1);
    chop([m, b, c, d], r, lim, side, put, n + 1);
  } else if (h >= side * 2) {
    const m = Math.max(c + side, Math.min(d - side, c + h * f));
    chop([a, b, c, m], r, lim, side, put, n + 1);
    chop([a, b, m, d], r, lim, side, put, n + 1);
  } else put(a, b, c, d, 0);
}
// one floor with things standing in it
const field = (x0, x1, y0, y1, boxes, role = 'open', g = 0) =>
  mosaic(x0, x1, y0, y1, boxes, role).map(([a, b, c, d, t]) =>
    rect(a, b, c, d, t, t === 'solid' ? {} : { g, ...(t === 'way' ? { role, way: 1 } : {}) }),
  );
// a route and its rooms
function along(x0, x1, y0, y1, r, G, w, turns, lim, side, o = {}) {
  const out = [];
  for (const q of mosaic(x0, x1, y0, y1, [...route(x0, x1, y0, y1, r, G, w, turns), ...(o.boxes || [])], 'rest')) {
    const [a, b, c, d, t] = q;
    if (t === 'way') out.push(rect(a, b, c, d, o.way || 'hall', { g: 0, way: 1 }));
    else if (t === 'rest') {
      if (o.rest?.(q, out)) continue;
      chop(q, r, lim, side, (a, b, c, d, thin) =>
        out.push(rect(a, b, c, d, thin || r.p(o.solid || 0) ? 'solid' : o.room || 'cell')),
      );
    } else out.push(rect(a, b, c, d, t, t === 'solid' ? {} : { g: 1 }));
  }
  return out;
}

// ---- lengths of wall and pillars, put down by chance and then, sometimes, folded over so that one side answers the other.
// Two of them either touch on purpose or leave room to walk between, so nothing is ever shut in
function strew([x0, x1, y0, y1], r, n, o) {
  const b = [],
    fold = r.w({ none: o.none ?? 1, x: 1, y: 1, both: 1.2, turn: 0.8 }),
    mx = (x0 + x1) / 2,
    my = (y0 + y1) / 2,
    gap = 1.5,
    clear = q =>
      q[0] > x0 + gap - 0.01 &&
      q[1] < x1 - gap + 0.01 &&
      q[2] > y0 + gap - 0.01 &&
      q[3] < y1 - gap + 0.01 &&
      (o.keep || []).every(k => q[1] < k[0] || q[0] > k[1] || q[3] < k[2] || q[2] > k[3]),
    apart = (p, q) => p[1] < q[0] - gap || p[0] > q[1] + gap || p[3] < q[2] - gap || p[2] > q[3] + gap,
    X = q => [2 * mx - q[1], 2 * mx - q[0], q[2], q[3]],
    Y = q => [q[0], q[1], 2 * my - q[3], 2 * my - q[2]];
  for (let t = 0; t < n * 9 && b.length < n; t++) {
    const v = r(),
      x = r.r(x0 + gap, x1 - gap),
      y = r.r(y0 + gap, y1 - gap),
      set = [];
    {
      // a wall, and perhaps another one off the end of it
      const l = r.r(...o.long),
        h = v > 1 - o.fat ? r.r(0.5, 1.5) : 0.14,
        up = r.p(0.5);
      set.push(up ? [x - h, x + h, y, y + l] : [x, x + l, y - h, y + h]);
      if (h < 0.2 && r.p(0.45)) {
        const m = r.r(1.2, o.long[1] * 0.7),
          s = r.p(0.5),
          e = r.p(0.5);
        set.push(
          up
            ? [s ? x - h : x - m, s ? x + m : x + h, e ? y : y + l - 2 * h, e ? y + 2 * h : y + l]
            : [e ? x : x + l - 2 * h, e ? x + 2 * h : x + l, s ? y - h : y - m, s ? y + m : y + h],
        );
      }
    }
    const all = [set];
    if (fold === 'x' || fold === 'both') all.push(...all.map(L => L.map(X)));
    if (fold === 'y' || fold === 'both') all.push(...all.map(L => L.map(Y)));
    if (fold === 'turn') all.push(set.map(q => X(Y(q))));
    const fits = all.every(
      (L, i) =>
        L.every(clear) &&
        b.every(p => L.every(q => apart(p, q))) &&
        all.every((O, j) => j <= i || O.every(p => L.every(q => apart(p, q)))),
    );
    if (fits) for (const L of all) b.push(...L);
  }
  return b.map(q => [...q, 'solid']);
}

// ---- nothing says a wall has to be straight.
// A passage that bends from one side to the other, and rooms along it with one curved wall. It is drawn in upright slices: how high the passage is at each, and what is left above it and below it
const flip = L => L.map(c => ({ ...c, p: c.p.map(v => V(v.z, v.x)).reverse() }));
function bend(x0, x1, y0, y1, r, G, w, o) {
  const W = x1 - x0,
    edge = w * 1.2 + 0.3,
    top = Math.max(y0 + edge - Math.min(G.w, G.e), -W * 0.3),
    far = Math.min(y1 - edge - Math.max(G.w, G.e), W * 0.3),
    amp = Math.abs(top) > far !== r.p(0.25) ? top * r.r(0.5, 1) : far * r.r(0.5, 1),
    mid = x => {
      const u = (x - x0) / W;
      return G.w + (G.e - G.w) * u * u * (3 - 2 * u) + amp * Math.sin(Math.PI * u) ** 2;
    },
    half = x => w * Math.hypot(1, (mid(x + 0.05) - mid(x - 0.05)) / 0.1),
    X = [x0, x1],
    lanes = [...G.s.map(x => [x - w, x + w, -1]), ...G.n.map(x => [x - w, x + w, 1])];
  for (const [a, b] of lanes) for (const q of [a, b]) if (!X.some(e => Math.abs(e - q) < 0.02)) X.push(q);
  X.sort((a, b) => a - b);
  if (X[0] < x0 - 0.01 || X.some((x, n) => n && x - X[n - 1] < 0.9)) return null; // two gates too near each other to draw a line between
  for (let n = X.length - 1; n; n--) {
    const a = X[n - 1],
      l = X[n] - a,
      m = Math.max(1, Math.round(l / 1.7));
    X.splice(n, 0, ...Array.from({ length: m - 1 }, (_, i) => a + (l * (i + 1)) / m));
  }
  const out = [],
    Y = X.map(x => [x, mid(x), half(x)]);
  let g = 1;
  for (let n = 1; n < Y.length; n++) {
    const [a, m, h] = Y[n - 1],
      [b, M, H] = Y[n];
    if (m - h < y0 || M - H < y0 || m + h > y1 || M + H > y1) return null;
    out.push({ p: [V(a, m - h), V(b, M - H), V(b, M + H), V(a, m + h)], role: o.way, g: 0, way: 1, bent: 1 });
  }
  for (const up of [-1, 1]) {
    let left = 0;
    for (let n = 1; n < Y.length; n++) {
      const [a, m, h] = Y[n - 1],
        [b, M, H] = Y[n],
        p = up < 0 ? [V(a, y0), V(b, y0), V(b, M - H), V(a, m - h)] : [V(a, m + h), V(b, M + H), V(b, y1), V(a, y1)],
        deep = up < 0 ? Math.min(m - h, M - H) - y0 : y1 - Math.max(m + h, M + H),
        x = (a + b) / 2;
      if (lanes.some(l => l[2] === up && x > l[0] && x < l[1])) {
        if (deep > 0.05) out.push({ p, role: o.way, g: 0, way: 1, bent: 1 });
        left = 0;
      } else if (deep < 1.3) {
        if (area4(p) > 0.05) out.push({ p, role: 'solid' });
        left = 0;
      } else {
        // as many slices as the room is wide
        if (left < 1) {
          left = r.i(...o.wide);
          g++;
        }
        left--;
        out.push({ p, role: o.room, g, bent: 1 });
      }
    }
  }
  return out;
}
const area4 = p => {
  let s = 0;
  p.forEach((a, n) => {
    const b = p[(n + 1) % p.length];
    s += a.x * b.z - b.x * a.z;
  });
  return Math.abs(s) / 2;
};
// A round room in a square block. Sometimes a passage goes all the way round it. What is outside that is shared out like a cake
function rotunda(x0, x1, y0, y1, r, G, w, o) {
  const W = x1 - x0,
    H = y1 - y0,
    R = Math.min(W, H) / 2 - r.r(1.3, 2.4),
    ring = R > 5 && r.p(0.6),
    cx = x0 + R + 1.3 + (W - 2 * R - 2.6) * r(),
    cy = y0 + R + 1.3 + (H - 2 * R - 2.6) * r(),
    n = Math.max(10, Math.min(18, Math.round((2 * Math.PI * R) / 2.1))),
    off = r() * 6.28,
    dir = Array.from({ length: n }, (_, i) => [
      Math.cos(off + (i * 2 * Math.PI) / n),
      Math.sin(off + (i * 2 * Math.PI) / n),
    ]),
    on = k => dir.map(([x, z]) => V(cx + x * k, cy + z * k)),
    O = on(R),
    I = ring ? on(R - w * 2) : O,
    E = dir.map(([x, z]) => {
      const t = Math.min(
        x > 1e-9 ? (x1 - cx) / x : x < -1e-9 ? (x0 - cx) / x : 1e9,
        z > 1e-9 ? (y1 - cy) / z : z < -1e-9 ? (y0 - cy) / z : 1e9,
      );
      return V(cx + x * t, cy + z * t);
    }),
    at = p => Math.atan2(p.z - cy, p.x - cx),
    out = [
      {
        p: I,
        role: ring ? o.room : o.way === 'hall' ? 'cell' : 'open',
        g: ring ? 1 : 0,
        bent: 1,
        ...(ring ? {} : { way: 1 }),
      },
    ],
    L = [];
  for (let i = 0; i < n; i++) {
    const k = (i + 1) % n,
      a = E[i],
      b = E[k],
      c = [V(x0, y0), V(x1, y0), V(x1, y1), V(x0, y1)]
        .map(v => [v, (at(v) - at(a) + 12.5664) % 6.28319])
        .filter(q => q[1] > 1e-4 && q[1] < (2 * Math.PI) / n - 1e-4)
        .sort((p, q) => p[1] - q[1])
        .map(q => q[0]),
      p = [O[i], a, ...c, b, O[k]];
    if (ring) out.push({ p: [I[i], O[i], O[k], I[k]], role: o.way, g: 0, way: 1, bent: 1 });
    // how much of its outside is on the way in
    const touch = (side, g) => {
      let s = 0;
      for (let m = 1; m < p.length - 2; m++) {
        const u = p[m],
          v = p[m + 1],
          [f, lo, hi] = side === 'w' || side === 'e' ? ['x', u.z, v.z] : ['z', u.x, v.x],
          line = { w: x0, e: x1, s: y0, n: y1 }[side];
        if (Math.abs(u[f] - line) < 1e-6 && Math.abs(v[f] - line) < 1e-6)
          s = Math.max(s, Math.min(Math.max(lo, hi), g + w) - Math.max(Math.min(lo, hi), g - w));
      }
      return s;
    };
    L.push({
      p,
      touch,
      deep: Math.min(Math.hypot(a.x - O[i].x, a.z - O[i].z), Math.hypot(b.x - O[k].x, b.z - O[k].z)),
    });
  }
  const gates = G
    ? [['w', G.w], ['e', G.e], ...G.s.map(x => ['s', x]), ...G.n.map(x => ['n', x])]
    : [
        ['s', cx + r.r(-0.6, 0.6) * R],
        ['n', cx + r.r(-0.6, 0.6) * R],
      ];
  for (const [side, g] of gates) {
    const T = L.map(q => q.touch(side, g)),
      best = Math.max(...T);
    if (best < 0.85) return null;
    L[T.indexOf(best)].gate = 1;
  }
  const from = L.findIndex(q => q.gate);
  let left = 0,
    g = 2;
  for (let i = 0; i < n; i++) {
    const q = L[(from + i) % n];
    if (q.gate) {
      out.push({ p: q.p, role: o.way, g: 0, way: 1, bent: 1 });
      left = 0;
    } else if (q.deep < 1.3) {
      out.push({ p: q.p, role: 'solid' });
      left = 0;
    } else {
      if (left < 1) {
        left = r.i(2, 3);
        g++;
      }
      left--;
      out.push({ p: q.p, role: o.room, g, bent: 1 });
    }
  }
  return out;
}
// how often, and how much of it is round rooms
const CURVED = {
  classic: [0.24, 0.4, 'open', 'open'],
  blank: [0.34, 0.5, 'open', 'cell'],
  shaft: [0.26, 0.2, 'hall', 'cell'],
  warren: [0.5, 0.15, 'hall', 'cell'],
  basement: [0.36, 0.45, 'hall', 'cell'],
  home: [0.14, 0.5, 'hall', 'cell'],
  office: [0.2, 0.6, 'hall', 'cell'],
  hotel: [0.2, 0.55, 'hall', 'cell'],
  archive: [0.18, 0.6, 'hall', 'cell'],
};
export function curved(x0, x1, y0, y1, r, Q, kind) {
  const [p, round, way, room] = CURVED[kind] || [0],
    w = WIDTH[kind];
  if (!r.p(p)) return null;
  const o = { way, room, wide: kind === 'warren' || kind === 'home' ? [2, 3] : [2, 5] };
  if (r.p(round) && Math.min(x1 - x0, y1 - y0) > 10.5) {
    const L = rotunda(x0, x1, y0, y1, r, Q.G, w, o);
    if (L) return L;
  }
  if (Q.G) return bend(x0, x1, y0, y1, r, Q.G, w, o);
  // between two straight corridors: from one to the other
  const W = x1 - x0,
    e = w * 1.3 + 0.4,
    L = bend(y0, y1, x0, x1, r, { w: r.r(x0 + e, x0 + W * 0.5), e: r.r(x0 + W * 0.5, x1 - e), s: [], n: [] }, w, o);
  return L && flip(L);
}

// ---- the ordinary blocks that are new. Each answers with its pieces, or with nothing if it would rather be one of the older ones. Q.wing: 0 to 1, slowly changing across the land
export const WINGS = {
  // somebody's house: a hall, a living room with the kitchen open to it, and bedrooms and a bathroom off the hall
  home(x0, x1, y0, y1, r, Q) {
    let lived = 0;
    return along(x0, x1, y0, y1, r, Q.G, WIDTH.home, 1, Q.wing < 0.4 ? [9, 17] : [13, 26], 2.5, {
      rest([a, b, c, d], out) {
        const w = b - a,
          h = d - c;
        if (lived || w * h < 24 || Math.min(w, h) < 3.1) return 0;
        lived = 1;
        const f = r.r(0.56, 0.68),
          s = r.p(0.5) ? f : 1 - f;
        if (w > h) {
          const m = a + w * s;
          out.push(rect(a, m, c, d, 'cell', { g: 1 }), rect(m, b, c, d, 'cell', { g: 1 }));
        } else {
          const m = c + h * s;
          out.push(rect(a, b, c, m, 'cell', { g: 1 }), rect(a, b, m, d, 'cell', { g: 1 }));
        }
        return 1;
      },
    });
  },
  // a burrow. The passage cannot go ten steps without turning, and what is off it gets bigger and smaller as you go
  warren(x0, x1, y0, y1, r, Q) {
    const W = x1 - x0,
      H = y1 - y0,
      v = Q.wing + r.r(-0.1, 0.1);
    if (v > 0.72 && Math.min(W, H) > 11 && r.p(0.55)) {
      // a hollow with the passage running through it, and small rooms all round
      const a = x0 + W * r.r(0.26, 0.34),
        b = x1 - W * r.r(0.26, 0.34),
        c = y0 + H * r.r(0.24, 0.32),
        d = y1 - H * r.r(0.24, 0.32);
      return along(x0, x1, y0, y1, r, Q.G, WIDTH.warren, 1, [7, 16], 2.1, {
        boxes: [[a, b, c, d, 'cell']],
        solid: 0.08,
      });
    }
    return along(x0, x1, y0, y1, r, Q.G, WIDTH.warren, r.i(2, 3), v < 0.38 ? [6, 13] : [11, 30], v < 0.38 ? 2 : 2.4, {
      solid: 0.07,
    });
  },
  // pipes and plant. A service tunnel, rooms off it, and now and then a hall that used to hold water
  basement(x0, x1, y0, y1, r, Q) {
    const W = x1 - x0,
      H = y1 - y0,
      v = Q.wing + r.r(-0.12, 0.12);
    if (v > 0.62) return field(x0, x1, y0, y1, [], 'tank');
    if (v < 0.3) {
      // long stores side by side, with the tunnel cutting across them
      const n = Math.max(2, Math.round(H / 4.6)),
        b = [];
      for (let i = 1; i < n; i++) {
        const y = y0 + (H * (i + r.r(-0.18, 0.18))) / n;
        if (!r.p(0.16)) b.push([x0, x1, y - 0.25, y + 0.25, 'solid']);
      }
      const o = [];
      for (const [a, e, c, d, t] of mosaic(
        x0,
        x1,
        y0,
        y1,
        [...b, ...route(x0, x1, y0, y1, r, Q.G, WIDTH.basement, 1)],
        'rest',
      ))
        if (t === 'way') o.push(rect(a, e, c, d, 'hall', { g: 0, way: 1 }));
        else if (t === 'solid') o.push(rect(a, e, c, d, 'solid'));
        else
          chop([a, e, c, d], r, [38, 70], 3.2, (a, b, c, d, thin) =>
            o.push(rect(a, b, c, d, thin || (b - a) * (d - c) < 4 ? 'solid' : 'cell')),
          );
      return o;
    }
    return along(x0, x1, y0, y1, r, Q.G, WIDTH.basement, W > 20 ? 2 : 1, [20, 75], 3.3, { solid: 0.1 });
  },
  // yellow
  classic(x0, x1, y0, y1, r, Q) {
    const W = x1 - x0,
      H = y1 - y0,
      v = Q.wing + r.r(-0.09, 0.09);
    if (Math.min(W, H) < 9) return null;
    if (v > 0.84) {
      // hardly any walls at all: short lengths of them, standing about in the open, and nothing they belong to
      return field(
        x0,
        x1,
        y0,
        y1,
        strew([x0, x1, y0, y1], r, Math.round((W * H) / r.r(26, 60)), {
          fat: 0,
          long: [1.8, r.r(4, 9)],
          none: 6,
        }),
      );
    }
    if (v > 0.43)
      // a broad way through, and big plain rooms standing open to each other on both sides of it
      return along(x0, x1, y0, y1, r, Q.G, WIDTH.classic, 1, [52, 122], 4.8, { way: 'open', room: 'open' }).map(
        (c, n) => (c.way || c.role === 'solid' ? c : { ...c, g: n + 2 }),
      );
    return null;
  },
  // white
  blank(x0, x1, y0, y1, r, Q) {
    const W = x1 - x0,
      H = y1 - y0,
      v = Q.wing + r.r(-0.1, 0.1);
    if (Math.min(W, H) < 12) return null;
    if (v > 0.66) {
      // slabs as long as a street, and alleys between them that you can see right down
      const b = [],
        n = Math.max(2, Math.round(H / 7));
      for (let i = 0; i < n; i++) {
        const y = y0 + (H * (i + 0.5)) / n,
          t = r.r(0.4, 1.3),
          gap = x0 + W * (i & 1 ? r.r(0.55, 0.75) : r.r(0.25, 0.45)),
          w = r.r(1.3, 2.2);
        b.push([x0 + 2.2, gap - w, y - t, y + t, 'solid'], [gap + w, x1 - 2.2, y - t, y + t, 'solid']);
      }
      return field(x0, x1, y0, y1, b);
    }
    if (v < 0.36) return along(x0, x1, y0, y1, r, Q.G, WIDTH.blank, 1, [34, 110], 4, { solid: 0.06 });
    return null;
  },
  shaft(x0, x1, y0, y1, r, Q) {
    return Q.wing < 0.3 ? along(x0, x1, y0, y1, r, Q.G, WIDTH.shaft, 1, [30, 90], 3.8) : null;
  },
  archive(x0, x1, y0, y1, r, Q) {
    const W = x1 - x0,
      H = y1 - y0,
      v = Q.wing + r.r(-0.08, 0.08);
    if (v > 0.55 && W > 9 && H > 7 && r.p(0.62)) {
      // stacks, in long rows one way or the other. Some were taken away, some stop short, and here and there is a way through them
      const b = [],
        on = r.p(0.62),
        [a0, a1, c0, c1] = on ? [x0, x1, y0, y1] : [y0, y1, x0, x1],
        t = r.r(0.2, 0.5),
        n = Math.max(2, Math.round((c1 - c0 - 1.4) / r.r(2.3, 3.9))),
        cuts = Array.from({ length: a1 - a0 > 9 ? r.i(0, 2) : 0 }, () => r.r(a0 + 3, a1 - 3)),
        gone = r.p(0.5) ? r.r(0.1, 0.35) : 0.03;
      for (let i = 0; i < n; i++) {
        if (r.p(gone)) continue;
        const y = c0 + 0.9 + ((c1 - c0 - 1.8) * (i + 0.5)) / n,
          p = a0 + (r.p(0.25) ? r.r(1.5, (a1 - a0) * 0.45) : 1.5),
          q = a1 - (r.p(0.25) ? r.r(1.5, (a1 - a0) * 0.45) : 1.5);
        if (q - p > 1) b.push(on ? [p, q, y - t, y + t, 'solid'] : [y - t, y + t, p, q, 'solid']);
      }
      for (const x of cuts) b.push(on ? [x - 0.8, x + 0.8, y0, y1, 'open'] : [x0, x1, x - 0.8, x + 0.8, 'open']);
      return field(x0, x1, y0, y1, b);
    }
    if (v < 0.36 && W > 11 && r.p(0.45)) {
      // a reading room, and the vaults at either end of it
      const e = W * r.r(0.2, 0.28),
        m = (y0 + y1) / 2;
      const o = field(x0 + e, x1 - e, y0, y1, []);
      for (const [a, b] of [
        [x0, x0 + e],
        [x1 - e, x1],
      ])
        o.push(rect(a, b, y0, m, 'cell'), rect(a, b, m, y1, 'cell'));
      return o;
    }
    return null;
  },
  office(x0, x1, y0, y1, r, Q) {
    const W = x1 - x0,
      H = y1 - y0,
      v = Q.wing + r.r(-0.08, 0.08);
    if (v > 0.6 && W > 15 && H > 11 && r.p(0.5)) {
      // the managers: a carpeted way round the inside, offices along the outside of it, and a boardroom in the middle
      const t = 0.8,
        e = r.r(3.4, 4),
        a = x0 + e,
        b = x1 - (r.p(0.35) ? 0 : r.r(3.2, 6)),
        c = y0 + (r.p(0.25) ? 0 : r.r(2.8, 3.9)),
        d = y1 - (r.p(0.25) ? 0 : r.r(2.8, 3.9)),
        x = a + (b - a) * r.r(0.3, 0.7);
      if (d - c < 2 * t * 2 + 1.6) return null;
      const o = [];
      for (const [p, q, s, u, g] of mosaic(
        x0,
        x1,
        y0,
        y1,
        [
          [a, b, c, d, 'way'],
          [a + 2 * t, b - 2 * t, c + 2 * t, d - 2 * t, 'board'],
          [x - 0.9, x + 0.9, y0, c, 'way'],
          [x - 0.9, x + 0.9, d, y1, 'way'],
        ],
        'rest',
      ))
        if (g === 'way') o.push(rect(p, q, s, u, 'open', { g: 0 }));
        else if (g === 'board') o.push(rect(p, q, s, u, Math.min(q - p, u - s) < 2 ? 'solid' : 'cell'));
        else
          chop([p, q, s, u], r, [14, 22], 3, (a, b, c, d, thin) => o.push(rect(a, b, c, d, thin ? 'solid' : 'cell')));
      return o;
    }
    return null;
  },
  hotel(x0, x1, y0, y1, r, Q) {
    const W = x1 - x0,
      H = y1 - y0,
      v = Q.wing + r.r(-0.08, 0.08);
    if (v > 0.66 && W > 15 && r.p(0.6)) {
      // where the corridor opens out: somewhere to sit, right through from one corridor to the next, and bedrooms at either side
      const w = r.r(3, 4.4),
        m = x0 + W * r.r(0.36, 0.64),
        o = field(m - w, m + w, y0, y1, []);
      for (const [a, b] of [
        [x0, m - w],
        [m + w, x1],
      ]) {
        const n = Math.max(1, Math.round((b - a) / 4.4)),
          y = y0 + H * r.r(0.44, 0.56);
        for (let i = 0; i < n; i++) {
          const p = a + ((b - a) * i) / n,
            q = a + ((b - a) * (i + 1)) / n;
          o.push(rect(p, q, y0, y, 'cell'), rect(p, q, y, y1, 'cell'));
        }
      }
      return o;
    }
    return null;
  },
};

// ---- somewhere in particular. A floor made of one, two or three oblongs run together, whatever standing in it, and a clear circle that the rest of it is about
const MOOD = {
  office: 0.1,
  classic: 0.08,
  hotel: 0.05,
  home: 0,
  archive: 0.25,
  blank: 0.4,
  shaft: 0.4,
  warren: 0.1,
  basement: 0.3,
}; // how much of what stands in it is as thick as a room
export function somewhere(x0, x1, y0, y1, r, Q, kind) {
  const W = x1 - x0,
    H = y1 - y0,
    M = MOOD[kind];
  if (!M || Math.min(W, H) < 9.2) return null;
  const most = kind === 'blank' || kind === 'basement' ? [27, 20] : [20, 15],
    fw = Math.min(W - 0.7, r.r(0.62, 1) * most[0]),
    fh = Math.min(H - 0.7, Math.max(8, r.r(0.62, 1) * most[1])),
    a = x0 + 0.35 + (W - 0.7 - fw) * r(),
    b = a + fw,
    c = y0 + 0.35 + (H - 0.7 - fh) * r(),
    d = c + fh,
    floor = [[a, b, c, d]];
  for (let n = r.i(0, 2); n > 0; n--) {
    // a part of it that goes off to one side
    const side = r.p(0.5),
      s = r.r(3, 6.5),
      u = side ? r.r(a, b - s) : r.r(c, d - s);
    floor.push(
      side ? [u, u + s, r.p(0.5) ? y0 + 0.35 : c, d] : [r.p(0.5) ? x0 + 0.35 : a, r.p(0.5) ? x1 - 0.35 : b, u, u + s],
    );
  }
  const boxes = floor.map(q => [...q, 'open']),
    w = Q.G ? WIDTH[kind] : r.r(0.85, 1.35),
    clamp = (v, lo, hi) => Math.max(lo + w, Math.min(hi - w, v)),
    G = Q.G || {
      s: [r.r(a + w, b - w), ...(r.p(0.4) ? [r.r(a + w, b - w)] : [])],
      n: [r.r(a + w, b - w), ...(r.p(0.4) ? [r.r(a + w, b - w)] : [])],
    },
    lane = (g, at, out) => {
      // from a gate to the floor. If the gate is off to one side, it runs along the outside wall first
      const t = clamp(g, a, b),
        [p, q] = out < 0 ? [y0, at] : [at, y1];
      boxes.push([t - w, t + w, p, q, 'open']);
      if (Math.abs(t - g) > 0.05)
        boxes.push([
          Math.min(t, g) - w,
          Math.max(t, g) + w,
          ...(out < 0 ? [y0, Math.min(at, y0 + 2 * w)] : [Math.max(at, y1 - 2 * w), y1]),
          'open',
        ]);
    },
    cross = (g, at, out) => {
      const t = clamp(g, c, d),
        [p, q] = out < 0 ? [x0, at] : [at, x1];
      boxes.push([p, q, t - w, t + w, 'open']);
      if (Math.abs(t - g) > 0.05)
        boxes.push([
          ...(out < 0 ? [x0, Math.min(at, x0 + 2 * w)] : [Math.max(at, x1 - 2 * w), x1]),
          Math.min(t, g) - w,
          Math.max(t, g) + w,
          'open',
        ]);
    };
  for (const x of G.s) lane(x, c, -1);
  for (const x of G.n) lane(x, d, 1);
  if (Q.G) {
    cross(G.w, a, -1);
    cross(G.e, b, 1);
  }
  // the thing itself is in the middle, or somewhere down one end
  const s = Math.min(2.6, fw / 2 - 1.6, fh / 2 - 1.6),
    mid = r.p(0.45),
    sx = mid ? (a + b) / 2 : r.r(a + s + 1.5, Math.max(a + s + 1.5, b - s - 1.5)),
    sy = mid || fh < 2 * s + 3.2 ? (c + d) / 2 : r.r(c + s + 1.5, Math.max(c + s + 1.5, d - s - 1.5)),
    near = [sx - s - 1, sx + s + 1, sy - s - 1, sy + s + 1];
  boxes.push(
    ...strew([a, b, c, d], r, Math.round((fw * fh) / r.r(24, 90)), {
      fat: M,
      long: [1.6, 5.5],
      none: 0.5,
      keep: [near],
    }),
  );
  boxes.push([sx - s, sx + s, sy - s, sy + s, 'star']);
  const out = [];
  for (const q of mosaic(x0, x1, y0, y1, boxes, 'rest')) {
    const [a, b, c, d, t] = q;
    if (t === 'rest')
      chop(q, r, [16, 40], 2.8, (a, b, c, d, thin) =>
        out.push(rect(a, b, c, d, thin || Math.min(b - a, d - c) < 2.1 ? 'solid' : 'cell')),
      );
    else if (t === 'solid') out.push(rect(a, b, c, d, 'solid'));
    else out.push(rect(a, b, c, d, 'open', { g: 0, way: 1, spot: t === 'star' ? 2 : 1 }));
  }
  return out;
}
