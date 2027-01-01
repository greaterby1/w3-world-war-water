// How the centipede lives.
import * as THREE from 'three';
import { T, floorY, ceilY, inside, inHole } from '../../world/gen.js';
import { trace, hit, occluders } from '../../light/trace.js';
import { centiVS, centiFS } from '../../render/shaders.js';
import {
  BIG,
  C,
  CENTI,
  DS,
  FL,
  FN,
  G,
  KEEP,
  LEN,
  N,
  NECK,
  PITCH,
  REACH,
  SLIME,
  build,
  clamp,
  fuse,
  lerp,
  mat,
  rnd,
  shapes,
} from '../../bodies/centi-shape.js';

export function makeCenti(X) {
  // X: what it needs from the rest of the game
  const { W, P } = X,
    self = { kind: CENTI, x: 0, y: 0, z: 0, R: null, rig: { N: [0, 0, 0], pain: 0 }, st: 'off' };
  let on = false,
    D = null,
    dz = 0,
    firm = 0;
  const BIGSTUN = 1.5;
  let pth = [],
    s0 = 0,
    S = 0,
    v = 0,
    st = 'roam',
    t = 0,
    life = 0,
    last = null,
    scan = 0,
    plan = 0,
    stare = 0,
    gone = 0,
    cool = 0,
    drop = null,
    hurt = 0,
    tall = 0,
    wait = 0,
    dripT = 3,
    puddle = null,
    tickT = 0,
    goal = null,
    away = 0,
    from1 = null,
    seenNow = false,
    unseenT = 0,
    cps = null,
    netted = 0,
    quiet = 0,
    pulse = 0,
    M = null,
    legs = [],
    amb = null,
    sinceMsg = 0,
    slipT = 0,
    mute = 0,
    jaw = 0.1,
    rear = 0,
    sag = 0.5,
    face = [0, 0, 0],
    face2 = [0, 0, 0];
  const p3 = [0, 0, 0],
    q3 = [0, 0, 0],
    unit = a => {
      const l = Math.hypot(a[0], a[1], a[2]) || 1;
      a[0] /= l;
      a[1] /= l;
      a[2] /= l;
      return a;
    },
    cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  // ---- the building, as it sees it: ceilings, and the holes between them
  const grids = new WeakMap();
  function roof(R) {
    let g = grids.get(R);
    if (g && g.occ === R.occ && R.occ) return g;
    const all = R.occ || occluders(R),
      occ = all.filter(o => o[7] > R.lo + Math.min(1.9, R.h - 0.5));
    for (const p of R.props)
      if (p.up && !p.gone && p.k === 'tray')
        occ.push([p.x, p.z, Math.cos(p.yaw), Math.sin(p.yaw), 1.5 * p.s, 0.15 * p.s, p.y - 0.4, p.y]);
    const nx = Math.ceil((R.x1 - R.x0) / G) + 1,
      nz = Math.ceil((R.z1 - R.z0) / G) + 1,
      c = new Uint8Array(nx * nz);
    g = { occ: R.occ, nx, nz, c, n: 0 };
    for (let j = 0; j < nz; j++)
      for (let i = 0; i < nx; i++) {
        const x = R.x0 + i * G,
          z = R.z0 + j * G,
          y = ceilY(R, x, z);
        let k = inside(R, x, z, 0.56) ? 0 : 1;
        if (!k && R.gap && inHole(R.gap, x, z, 0.45)) k = 1;
        if (!k)
          for (const o of occ) {
            if (o[7] < y - 0.7) continue;
            const a = x - o[0],
              b = z - o[1];
            if (Math.abs(a * o[2] - b * o[3]) < o[4] + 0.46 && Math.abs(a * o[3] + b * o[2]) < o[5] + 0.46) {
              k = 1;
              break;
            }
          }
        if (!k) {
          g.n++;
          for (const l of R.lights)
            if (!l.pt && Math.hypot(x - l.x, z - l.z) < l.hl + 0.25) {
              k = 2;
              break;
            }
        }
        c[j * nx + i] = k;
      }
    grids.set(R, g);
    return g;
  }
  const near = (R, x, z) => {
    const g = roof(R);
    let b = -1,
      m = 1e9;
    for (let k = 0; k < g.c.length; k++) {
      if (g.c[k] === 1) continue;
      const d = (R.x0 + (k % g.nx) * G - x) ** 2 + (R.z0 + ((k / g.nx) | 0) * G - z) ** 2;
      if (d < m) {
        m = d;
        b = k;
      }
    }
    return b;
  };
  function crawl(R, x0, z0, x1, z1) {
    // the shortest way over a ceiling, round what hangs from it and round the lamps if it can
    const g = roof(R),
      a = near(R, x0, z0),
      b = near(R, x1, z1);
    if (a < 0 || b < 0) return null;
    const { nx, nz, c } = g,
      self1 = new Uint8Array(nx * nz);
    if (pth.length > 2)
      for (let s = S - 1.2; s > S - LEN; s -= 0.3) {
        const o = at(s, f3);
        if (o.R !== R) continue;
        const i = Math.round((o.x - R.x0) / G),
          j = Math.round((o.z - R.z0) / G);
        for (let q = -2; q <= 2; q++)
          for (let p = -2; p <= 2; p++)
            if (i + p >= 0 && j + q >= 0 && i + p < nx && j + q < nz && p * p + q * q < 6)
              self1[(j + q) * nx + i + p] = 1;
      }
    const cost = new Float32Array(nx * nz).fill(1e9),
      from = new Int32Array(nx * nz).fill(-1),
      bx = b % nx,
      bz = (b / nx) | 0,
      H = k => Math.hypot((k % nx) - bx, ((k / nx) | 0) - bz),
      heap = [[H(a), a]];
    cost[a] = 0;
    const push = e => {
        let i = heap.push(e) - 1;
        while (i) {
          const p = (i - 1) >> 1;
          if (heap[p][0] <= heap[i][0]) break;
          [heap[p], heap[i]] = [heap[i], heap[p]];
          i = p;
        }
      },
      pop = () => {
        const r = heap[0],
          l = heap.pop();
        if (heap.length) {
          heap[0] = l;
          let i = 0;
          for (;;) {
            let m = i * 2 + 1;
            if (m >= heap.length) break;
            if (m + 1 < heap.length && heap[m + 1][0] < heap[m][0]) m++;
            if (heap[m][0] >= heap[i][0]) break;
            [heap[m], heap[i]] = [heap[i], heap[m]];
            i = m;
          }
        }
        return r;
      };
    while (heap.length) {
      const k = pop()[1];
      if (k === b) break;
      const i = k % nx,
        j = (k / nx) | 0;
      for (let dj = -1; dj <= 1; dj++)
        for (let di = -1; di <= 1; di++) {
          if (!di && !dj) continue;
          const x = i + di,
            z = j + dj;
          if (x < 0 || z < 0 || x >= nx || z >= nz) continue;
          const m = z * nx + x;
          if (c[m] === 1 || (di && dj && (c[j * nx + x] === 1 || c[z * nx + i] === 1))) continue;
          const w = cost[k] + (di && dj ? 1.414 : 1) * (c[m] === 2 ? 4 : 1) * (self1[m] ? 6 : 1);
          if (w < cost[m] - 1e-4) {
            cost[m] = w;
            from[m] = k;
            push([w + H(m), m]);
          }
        }
    }
    if (a !== b && from[b] < 0) return null;
    const out = [];
    for (let k = b; k >= 0; k = from[k]) {
      out.unshift([R.x0 + (k % nx) * G, R.z0 + ((k / nx) | 0) * G]);
      if (k === a) break;
    }
    return out;
  }
  const fits = o =>
      (!o.pass || (!o.leaf && !o.stair && !o.ladder && !o.deck)) &&
      o.kind !== 'rail' &&
      !o.glass &&
      !o.win &&
      o.y1 - o.y0 > 0.55 &&
      o.hw > 0.4,
    room = R => R && !R.camp && !R.way && !R.lab && R.odd !== 'low' && X.out(R) > 1;
  const side = (R, o) => {
    for (const e of R.edges) for (const k of e.opens) if (k.o === o || k.o.id === o.id) return e;
    return null;
  };
  function web(R, x, z, far = 46) {
    // every room it can get to from here, and by which hole
    const f = new Map([[R.id, { R, d: 0, x, z, via: null, from: null }]]),
      q = [f.get(R.id)];
    while (q.length && f.size < 70) {
      let b = 0;
      for (let i = 1; i < q.length; i++) if (q[i].d < q[b].d) b = i;
      const n = q.splice(b, 1)[0];
      if (n.done) continue;
      n.done = 1;
      for (const o of n.R.opens) {
        if (!fits(o)) continue;
        const Q = W.other(n.R, o);
        if (!room(Q) || !roof(Q).n) continue;
        const d = n.d + Math.hypot(o.x - n.x, o.z - n.z) + Math.max(0, n.R.h - 3) + Math.max(0, Q.h - 3) + 1;
        if (d > far) continue;
        const h = f.get(Q.id);
        if (h && h.d <= d) continue;
        const m = { R: Q, d, x: o.x, z: o.z, via: o, from: n.R.id };
        f.set(Q.id, m);
        q.push(m);
      }
    }
    return f;
  }
  // ---- laying the path
  const pt = (R, x, y, z, nx, ny, nz, g = 0, w = 1.25) => ({ R, x, y, z, nx, ny, nz, g, w }),
    ceil = (R, x, z, g = 0) => pt(R, x, ceilY(R, x, z) - C, z, 0, -1, 0, g);
  function through(A, B, o) {
    // down the wall, over the lip, along the top of the gap, and up the other side
    const out = [],
      K = Math.min(C, (o.y1 - o.y0) / 2 - 0.02),
      one = R => {
        const e = side(R, o),
          nx = e.nx,
          nz = e.nz,
          at = (d, y, a, b, c, g) =>
            pt(R, o.x + nx * d, y, o.z + nz * d, a, b, c, g, g > 1 ? Math.min(1.25, o.hw - 0.05) : 1.25),
          cy = ceilY(R, o.x + nx * (T + 0.4), o.z + nz * (T + 0.4)) - C,
          y1 = o.y1;
        return cy - y1 > 0.3
          ? [
              ceil(R, o.x + nx * (T + 1.05), o.z + nz * (T + 1.05), 1),
              at(T + C + 0.28, cy, nx * 0.3, -0.9, nz * 0.3, 1),
              at(T + C, cy - 0.28, nx * 0.9, -0.3, nz * 0.9, 1),
              at(T + C, y1 + 0.06, nx, 0, nz, 1),
              at(T + C - 0.02, y1 - 0.1, nx * 0.7, -0.7, nz * 0.7, 1),
              at(T - 0.04, y1 - K, 0, -1, 0, 2),
            ]
          : [
              ceil(R, o.x + nx * (T + 1.05), o.z + nz * (T + 1.05), 1),
              at(T + 0.3, y1 - K, 0, -1, 0, 1),
              at(T - 0.04, y1 - K, 0, -1, 0, 2),
            ];
      };
    out.push(...one(A), ...one(B).reverse());
    return out;
  }
  function lay(list) {
    // a string of points becomes an even path with its corners rounded off
    const raw = [];
    for (let i = 0; i < list.length - 1; i++) {
      const a = list[i],
        b = list[i + 1],
        d = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z),
        n = Math.max(1, Math.round(d / DS));
      for (let k = 0; k < n; k++) {
        const u = k / n;
        raw.push(
          pt(
            u < 0.5 ? a.R : b.R,
            lerp(a.x, b.x, u),
            lerp(a.y, b.y, u),
            lerp(a.z, b.z, u),
            lerp(a.nx, b.nx, u),
            lerp(a.ny, b.ny, u),
            lerp(a.nz, b.nz, u),
            Math.max(a.g, b.g) && Math.min(a.g, b.g) ? Math.max(a.g, b.g) : u < 0.5 ? a.g : b.g,
            Math.min(a.w, b.w),
          ),
        );
      }
    }
    raw.push(list[list.length - 1]);
    const sm = raw.map((q, i) => {
      const r = Math.min(q.g ? 2 : 8, i, raw.length - 1 - i),
        o = { ...q, x: 0, y: 0, z: 0, nx: 0, ny: 0, nz: 0 };
      let w = 0;
      for (let k = -r; k <= r; k++) {
        const p = raw[i + k],
          m = r + 1 - Math.abs(k);
        w += m;
        for (const c of ['x', 'y', 'z', 'nx', 'ny', 'nz']) o[c] += p[c] * m;
      }
      for (const c of ['x', 'y', 'z']) o[c] /= w;
      const l = Math.hypot(o.nx, o.ny, o.nz) || 1;
      o.nx /= l;
      o.ny /= l;
      o.nz /= l;
      return o;
    });
    const out = [sm[0]];
    let a = sm[0],
      need = DS;
    for (let i = 1; i < sm.length; i++) {
      const b = sm[i];
      let d = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
      while (d >= need) {
        const u = need / d,
          m = { ...b };
        for (const c of ['x', 'y', 'z', 'nx', 'ny', 'nz']) m[c] = lerp(a[c], b[c], u);
        out.push(m);
        a = m;
        d = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
        need = DS;
      }
      need -= 0;
      if (d < 1e-6) a = b;
    }
    return out;
  }
  function chain(R, x, z, f, goalId, gx, gz) {
    // rooms and holes in order, then the ceiling between them
    const hops = [];
    for (let k = f.get(goalId); k && k.via; k = f.get(k.from)) hops.unshift(k);
    const L = [];
    let A = R,
      ax = x,
      az = z;
    const over = (Q, bx, bz) => {
      const c = crawl(Q, ax, az, bx, bz);
      if (!c) return false;
      for (const [i, j] of c) L.push(ceil(Q, i, j));
      return true;
    };
    for (const h of hops) {
      const T3 = through(A, h.R, h.via),
        a = T3[0],
        b = T3[T3.length - 1];
      if (!over(A, a.x, a.z)) return null;
      L.push(...T3);
      A = h.R;
      ax = b.x;
      az = b.z;
    }
    if (!over(A, gx, gz)) return null;
    return L;
  }
  function climbOver(n) {
    // where it has to cross itself, it goes over the top
    const L = n.map(p => {
      if (p.g) return 0;
      let k = 0;
      for (let s = S - 1.5; s > S - LEN - 1; s -= 0.25) {
        const o = at(s, f3);
        if (o.R !== p.R || o.air) continue;
        const d = Math.hypot(o.x - p.x, o.z - p.z);
        if (d < 1.25 && Math.abs(o.y - p.y) < 0.6) k = Math.max(k, clamp((1.25 - d) / 0.4, 0, 1));
      }
      return k;
    });
    n.forEach((p, i) => {
      let a = 0,
        w = 0;
      for (let k = -5; k <= 5; k++)
        if (L[i + k] !== undefined) {
          a += L[i + k];
          w++;
        }
      p.y -= (0.6 * a) / w;
    });
    return n;
  }
  const end = () => s0 + (pth.length - 1) * DS,
    idx = s => clamp((s - s0) / DS, 0, pth.length - 1);
  function at(s, o = {}) {
    if (pth.length < 2)
      return Object.assign(o, { x: 0, y: 0, z: 0, nx: 0, ny: -1, nz: 0, w: 0.4, g: 0, air: 0, R: P.R });
    const f = idx(s),
      i = Math.min(pth.length - 2, f | 0),
      u = f - i,
      a = pth[i],
      b = pth[i + 1];
    for (const c of ['x', 'y', 'z', 'nx', 'ny', 'nz', 'w']) o[c] = lerp(a[c], b[c], u);
    o.R = u < 0.5 ? a.R : b.R;
    o.g = a.g;
    o.air = b.air || 0;
    return o;
  }
  function route(Rg, gx, gz) {
    // from where its head will be in a moment. It never leaves a gap half way
    let i = Math.ceil(idx(S)) + 5;
    while (i < pth.length - 1 && pth[i].g) i++;
    i = Math.min(i, pth.length - 1);
    const a = pth[i];
    if (a.g) return false;
    const f = web(a.R, a.x, a.z);
    if (!f.has(Rg.id)) return false;
    const L = chain(a.R, a.x, a.z, f, Rg.id, gx, gz);
    if (!L || !L.length) return false;
    const lead = Math.max(0, i - 9),
      keep = pth.slice(lead, i + 1);
    while (L.length > 1 && Math.hypot(L[0].x - a.x, L[0].z - a.z) < 0.6) L.shift();
    const n = lay([...keep, ...L]);
    if (n.length < 2) return false;
    climbOver(n);
    pth.length = lead;
    pth.push(...n);
    goal = { R: Rg, x: gx, z: gz };
    return true;
  }
  // ---- what it knows
  let mood = 0,
    moodT = 0,
    balk = 0,
    ran = 0,
    shy = 0; // 1 away from your eyes, 2 straight at them
  const loudness = q =>
      q === P ? X.noise() : Math.max((q.loud || 0) * 17, q.still > 0.15 ? 0 : q.run ? 12 : q.crouch > 0.5 ? 1.3 : 4.2),
    safe = R => R.camp || R.way || R.lab;
  function prey() {
    const L = [];
    const add = (q, kind, n) => {
      if (!q.R || safe(q.R)) return;
      const d =
        Math.hypot(q.x - self.x, q.z - self.z) +
        (Math.abs(q.y - (self.y - 1.7)) > 2.8 ? 6 : 0) +
        (q.R === self.R ? 0 : 2);
      L.push({ q, kind, d, n, heard: d < Math.min(36, n * 3.5) || (q.R === self.R && d < 9 && n > 0) });
    };
    if (P.alive && !P.hid) add(P, 0, loudness(P));
    for (const q of X.net().ps.values()) if (q.alive && !q.hid && !q.rest) add(q, 1, loudness(q));
    for (const e of X.ents)
      if (
        !e.dead &&
        !e.pl &&
        !e.crew &&
        !e.lifted &&
        (e.kind === 10 || X.RAIN(e.kind)) &&
        e.kind !== 8 &&
        !e.on &&
        !e.climb
      )
        add(e, 2, e.sp > 0.2 ? 2.6 : 0);
    return L;
  }
  const canReach = q =>
    q.R === self.R && ceilY(q.R, q.x, q.z) - floorY(q.R, q.x, q.z) < REACH && q.y < self.y - 0.5 && roofed(q);
  const roofed = q => {
    const g = roof(q.R),
      k = near(q.R, q.x, q.z);
    return k >= 0 && Math.hypot(q.R.x0 + (k % g.nx) * G - q.x, q.R.z0 + ((k / g.nx) | 0) * G - q.z) < 1.2;
  };
  function watched() {
    const o = {};
    for (const s of [S, S - 2.2, S - 4.8]) {
      at(s, o);
      const x = o.x + o.nx * 0.1,
        y = o.y + o.ny * 0.1,
        z = o.z + o.nz * 0.1,
        d = Math.hypot(x - P.x, y - P.y - 1.6, z - P.z);
      if (d > 20 || !P.alive || safe(P.R) || !X.inView(x, y, z)) continue;
      if (d > 3 && X.beam(x, y, z) < 0.1 && X.glow(o.R, x, z) < 0.3) continue;
      if (X.los(P.R, P.x, P.y + P.eye, P.z, x, y, z)) return d;
    }
    return 0;
  }
  // ---- having somebody
  const chest = q =>
    q === P
      ? [P.x, P.y + P.eye, P.z]
      : [q.x, q.y + (q.kind === undefined ? q.eye || 1.6 : 1.55 * (q.pit && q.kind === 10 ? 1 : 1)), q.z];
  function strike(q, kind) {
    const o = at(S),
      b = at(S - 0.4),
      t0 = unit([o.x - b.x, o.y - b.y, o.z - b.z]),
      h = chest(q);
    pth.length = Math.max(2, Math.ceil(idx(S)) + 1);
    S = Math.min(S, end());
    drop = { q, kind, s: S, a: [o.x, o.y, o.z], t0, h: [h[0], h[1] + 0.42, h[2]], L: 0, t: 0, got: 0, R: o.R, w: o.w };
    st = 'drop';
    t = 0;
    v = 0;
    mood = 0;
    if (X.hear) {
      const a = X.hear(o.x, o.y, o.z, o.R);
      for (let i = 0; i < 6; i++) setTimeout(() => on && X.A.tick(a, 0.5), i * 55);
      X.A.hiss(a, 0.35);
    }
    X.note('centipede strikes');
  }
  function hang() {
    // the part of the path that goes down through the air. It follows you, but not as fast as you can move
    const d = drop,
      A = d.a,
      H = d.h,
      n0 = pth.findIndex(p => p.air);
    if (n0 >= 0) pth.length = n0;
    const up = Math.min(2.4, (A[1] - H[1]) * 0.6),
      c1 = [A[0] + d.t0[0] * 0.9, A[1] + Math.min(0, d.t0[1]) * 0.3, A[2] + d.t0[2] * 0.9],
      c2 = [H[0], H[1] + up, H[2]],
      B = u =>
        [0, 1, 2].map(
          i => (1 - u) ** 3 * A[i] + 3 * (1 - u) ** 2 * u * c1[i] + 3 * (1 - u) * u * u * c2[i] + u ** 3 * H[i],
        );
    let a = A,
      L = 0;
    const M = 90,
      pts = [A];
    for (let i = 1; i <= M; i++) pts.push(B(i / M));
    let need = DS;
    for (let i = 1; i <= M; i++) {
      const b = pts[i];
      let e = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      while (e >= need) {
        const u = need / e;
        a = [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)];
        L += DS;
        const k = clamp(1 - (a[1] - H[1]) / Math.max(0.2, A[1] - H[1]), 0, 1),
          f = pt(d.R, ...a, lerp(0, -d.t0[0], k), lerp(-1, -0.02, k), lerp(0, -d.t0[2], k), 0, d.w);
        f.air = 1;
        pth.push(f);
        e = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      }
    }
    d.L = L;
  }
  const freeUp = () => {
    const q = drop?.q;
    if (!q) return;
    if (drop.kind === 0 && P.lift === self) P.lift = null;
    if (drop.kind === 2) q.lifted = 0;
    drop.got = 0;
  };
  function dangle(q, dt) {
    // whoever it is hangs from the end of it
    const h = self.head,
      eye = q === P ? P.eye : 1.5;
    const x = h.x,
      y = Math.min(h.y - 0.5, ceilY(h.R, h.x, h.z) - 0.62) - eye,
      z = h.z,
      f = floorY(q.R, x, z);
    q.x = x;
    q.z = z;
    q.y = Math.max(f, y);
    if (q === P) {
      P.sy = P.y;
      P.vy = P.vx = P.vz = 0;
    } else if (q.rig) {
      q.rig.yaw += dt * Math.sin(t * 7) * 2.2;
      q.sp = 0;
      q.moved = 0;
      q.rig.reach = 1;
      q.rig.pain = 1;
      q.vy = 0;
      q.oy = undefined;
    }
  }
  function mine(dt) {
    // you, held. The same on every screen: the first time you get loose, the second time there is not enough of you to
    const l = (P.lt += dt);
    dangle(P, dt);
    X.kc.jolt = Math.max(X.kc.jolt, 0.25 + 0.35 * Math.abs(Math.sin(l * 9)));
    P.pitch += (clamp(1.05 + Math.sin(l * 5) * 0.15, -1, 1.3) - P.pitch) * Math.min(1, dt * 6);
    P.yaw += Math.sin(l * 6.3) * dt * 0.9;
    P.hurt = Math.min(P.bad ? 1 : 0.7, P.hurt + dt * (P.bad ? 0.5 : 0.28));
    if ((P.lb = (P.lb || 0) - dt) < 0) {
      P.lb = 0.28 + Math.random() * 0.3;
      X.A.cloth();
      if (Math.random() < 0.5) X.A.wet(0.35);
      if (P.bad && l > 1.2) X.A.snap(0.8);
    }
    if (P.bad ? l > 3.1 : l > 2.05) {
      if (P.bad) {
        X.A.wet(1.2);
        X.A.snap(1.1);
        X.die('held');
        return;
      }
      const a = Math.random() * 6.28;
      P.lift = null;
      X.struck(CENTI, Math.sin(a) * 0.3, Math.cos(a) * 0.3);
      X.say('You tore loose. It is still up there.', 3600);
      if (drop) {
        drop.got = 0;
        drop.q = null;
      }
    }
  }
  const seize = () => {
    P.lift = self;
    P.lt = 0;
    P.lb = 0;
    P.bad = X.hurtNow();
    P.air = 0;
    X.sting(1);
    X.A.hit(1);
    X.A.cloth();
    X.kc.jolt = 1;
    if (X.cam()) X.lower();
    X.note('centipede has you');
  };
  // ---- its body
  function make() {
    const s = shapes || build(),
      m = (g, n) => {
        const k = new THREE.InstancedMesh(g.clone(), M.mat, n);
        k.geometry.setAttribute('iA', new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3));
        k.geometry.setAttribute(
          'iS',
          new THREE.InstancedBufferAttribute(
            Float32Array.from({ length: n }, (_, i) => (n === N * 2 ? rnd(i >> 1, 3) : rnd(i, 3))),
            1,
          ),
        );
        k.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        k.frustumCulled = false;
        X.scene.add(k);
        return k;
      };
    M = { mat: X.mk(centiVS, centiFS, { uPain: { value: 0 } }) };
    Object.assign(M, {
      a: m(s.a, N),
      b: m(s.b, N),
      c: m(s.c, N),
      up: m(s.up, N * 2),
      lo: m(s.lo, N * 2),
      head: m(s.head, 1),
      jaw: m(s.jaw, 1),
      feel: m(s.feel, FN + 4),
    });
    M.all = [M.a, M.b, M.c, M.up, M.lo, M.head, M.jaw, M.feel];
    amb = new Float32Array((N + 1) * 3).fill(0.02);
    legs = Array.from({ length: N * 2 }, () => ({ p: null, a: null, b: null, k: 1, s: 0 }));
  }
  function unmake() {
    if (!M) return;
    for (const m of M.all) {
      X.scene.remove(m);
      m.geometry.dispose();
      m.dispose();
    }
    M.mat.dispose();
    M = null;
  }
  const mt = new THREE.Matrix4(),
    e9 = mt.elements,
    basis = (x, y, z, sx, sy, sz, p) => {
      e9[0] = x[0] * sx;
      e9[1] = x[1] * sx;
      e9[2] = x[2] * sx;
      e9[3] = 0;
      e9[4] = y[0] * sy;
      e9[5] = y[1] * sy;
      e9[6] = y[2] * sy;
      e9[7] = 0;
      e9[8] = z[0] * sz;
      e9[9] = z[1] * sz;
      e9[10] = z[2] * sz;
      e9[11] = 0;
      e9[12] = p[0];
      e9[13] = p[1];
      e9[14] = p[2];
      e9[15] = 1;
      return mt;
    };
  const bone = (m, i, a, b, th, ref) => {
    const y = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
      l = Math.hypot(...y) || 1e-3;
    unit(y);
    const x = unit(cross(y, ref)),
      z = cross(x, y);
    m.setMatrixAt(i, basis(x, y, z, th, l, th, a));
  };
  const f0 = {},
    f1 = {},
    f2 = {},
    f3 = {};
  function frame(s) {
    at(s, f0);
    at(s + 0.24, f1);
    at(s - 0.24, f2);
    const z = unit([f1.x - f2.x, f1.y - f2.y, f1.z - f2.z]),
      n = [f0.nx, f0.ny, f0.nz],
      d = n[0] * z[0] + n[1] * z[1] + n[2] * z[2],
      y = unit([n[0] - z[0] * d, n[1] - z[1] * d, n[2] - z[2] * d]);
    let sq = 0;
    for (const k of [-0.45, -0.25, 0, 0.25, 0.45]) sq += at(s + k, f2).g === 2 ? 0.2 : 0;
    const F = { p: [f0.x, f0.y, f0.z], z, y, x: cross(y, z), R: f0.R, w: f0.w, air: f0.air, g: f0.g, sq };
    const u = clamp((S - s) / 2.9, 0, 1);
    if (rear > 0.01 && u < 1) {
      // the front of it comes away from the ceiling and turns over to look at you
      const c = Math.min(1, rear) * (1 - u) ** 1.7,
        dir = [face[0] - F.p[0], face[1] - F.p[1], face[2] - F.p[2]];
      F.p = F.p.map((q, i) => q + (i === 1 ? -sag : face2[i] * 0.35) * c);
      if (c > 0.14) F.air = 1;
      const b = Math.min(1, rear) * (1 - u) ** 1.1,
        l = unit(dir),
        zz = unit(z.map((q, i) => lerp(q, l[i], b * 0.92) + (i === 1 ? -b * (1 - b) * 1.1 : 0))),
        up = unit([lerp(y[0], 0, b), lerp(y[1], 1, b) || 0.01, lerp(y[2], 0, b)]);
      let a = up;
      if (Math.abs(lerp(y[1], 1, b)) < 0.55) {
        const s1 = cross(y, z),
          m = 1 - Math.abs(lerp(y[1], 1, b)) / 0.55;
        a = unit(up.map((q, i) => q + s1[i] * m * 1.2));
      }
      const e = a[0] * zz[0] + a[1] * zz[1] + a[2] * zz[2];
      F.z = zz;
      F.y = unit(a.map((q, i) => q - zz[i] * e));
      F.x = cross(F.y, F.z);
    }
    return F;
  }
  function ground(F, sd, w, fw) {
    // where one foot goes: out to the side until something is in the way, then down onto whatever it is standing on
    const o = [F.p[0] + F.z[0] * fw, F.p[1] + F.z[1] * fw, F.p[2] + F.z[2] * fw],
      d = F.x.map(k => k * sd);
    const y = Math.min(o[1], ceilY(F.R, o[0], o[2]) - 0.05);
    if (F.g < 2 && trace(W, F.R, o[0], y, o[2], d[0], d[1], d[2], w + 0.02) && hit.t > 0.05)
      return { p: [hit.x - d[0] * 0.012, hit.y, hit.z - d[2] * 0.012], on: 1 };
    const q = [o[0] + d[0] * w, o[1] + d[1] * w, o[2] + d[2] * w];
    if (
      F.g < 2 &&
      trace(W, F.R, q[0], Math.min(q[1], ceilY(F.R, q[0], q[2]) - 0.02), q[2], -F.y[0], -F.y[1], -F.y[2], 1.1)
    )
      return { p: [hit.x + F.y[0] * 0.01, hit.y + F.y[1] * 0.01, hit.z + F.y[2] * 0.01], on: 1 };
    return { p: q.map((k, i) => k - F.y[i] * (C - 0.03)), on: 0 };
  }
  // two feelers, one of them snapped off short. They go ahead of it: every joint is stopped by whatever is in the way, slides along it, and the tip pats at the surface
  const fe = [[], []];
  let tapT = 0;
  function feel(F, hk, dt, T0) {
    let n = 0;
    for (const sd of [1, -1]) {
      const L = fe[sd > 0 ? 0 : 1],
        len = sd > 0 ? FN : 4,
        base = F.p.map((c, q) => c + (F.x[q] * sd * 0.13 + F.y[q] * 0.155 + F.z[q] * 0.28) * hk),
        sw = Math.sin(T0 * 1.15 + sd * 1.3),
        pat = Math.sin(T0 * (v > 0.1 ? 5.2 : 2.6) + sd * 2),
        fresh = L.length !== len + 1 || Math.hypot(L[0].p[0] - base[0], L[0].p[1] - base[1], L[0].p[2] - base[2]) > 1.2;
      if (fresh) {
        L.length = 0;
        for (let i = 0; i <= len; i++) L.push({ p: [...base], c: 0 });
      }
      // the base itself may be just outside the room it thinks it is in while the head is in a gap: begin from the neck, which never is
      let R = F.R,
        p = base;
      {
        const o = at(S - 0.3, f3),
          d = [base[0] - o.x, base[1] - o.y, base[2] - o.z],
          l = Math.hypot(...d) || 1;
        unit(d);
        if (trace(W, o.R, o.x, o.y, o.z, d[0], d[1], d[2], l + 0.03)) {
          const k = Math.max(0, hit.t - 0.03);
          p = [o.x + d[0] * k, o.y + d[1] * k, o.z + d[2] * k];
        }
        R = hit.R || o.R;
      }
      L[0].p = p;
      let any = 0;
      for (let i = 1; i <= len; i++) {
        const u = i / FN,
          out = sd * (0.85 * Math.exp(-u * 3.2) + 0.3 * sw * Math.sin(u * 2.6) + 0.1),
          up = 0.75 * Math.exp(-u * 5) - 0.95 * u * u - (0.3 + 0.3 * pat) * u * u;
        let d = unit([0, 1, 2].map(q => F.z[q] + F.x[q] * out + F.y[q] * up)),
          left = FL,
          q = p,
          touch = 0;
        for (let k = 0; k < 3 && left > 0.01; k++) {
          const got = trace(W, R, q[0], q[1], q[2], d[0], d[1], d[2], left + 0.035);
          R = hit.R;
          if (!got) {
            q = q.map((c, w) => c + d[w] * left);
            break;
          }
          const m = Math.max(0, hit.t - 0.035),
            nn =
              hit.s === 0
                ? [0, 1, 0]
                : hit.s === 1
                  ? [0, -1, 0]
                  : hit.s === 2 && hit.e >= 0
                    ? [R.edges[hit.e].nx, 0, R.edges[hit.e].nz]
                    : d.map(c => -c);
          q = q.map((c, w) => c + d[w] * m);
          left -= m;
          touch = 1;
          const e = d[0] * nn[0] + d[1] * nn[1] + d[2] * nn[2];
          let t = d.map((c, w) => c - nn[w] * e * 1.04),
            l = Math.hypot(...t);
          if (l < 0.12) {
            t = cross(
              nn,
              F.x.map(c => c * sd),
            );
            if (Math.hypot(...t) < 0.1) t = cross(nn, F.y);
          }
          d = unit(t);
        }
        const o = L[i],
          k = fresh ? 1 : Math.min(1, dt * lerp(16, 8, u));
        let w = o.p.map((c, z) => c + (q[z] - c) * k);
        const g = [w[0] - p[0], w[1] - p[1], w[2] - p[2]],
          gl = Math.hypot(...g); // easing towards it may cut a corner, and then it is simply where it should be
        if (
          gl > FL * 1.3 ||
          gl < FL * 0.25 ||
          (gl > 0.01 && (unit(g), trace(W, L[i - 1].R || F.R, p[0], p[1], p[2], g[0], g[1], g[2], gl + 0.015)))
        )
          w = q;
        o.R = R;
        if (touch && !o.c) any = 1;
        o.c = touch;
        const r0 = lerp(0.034, 0.008, (i - 1) / FN);
        bone(M.feel, n++, p, w, r0 * (sd < 0 && i === len ? 1.15 : 1), F.y);
        o.p = w;
        p = w;
      }
      if (any && (tapT -= dt) < 0) {
        tapT = 0.16 + Math.random() * 0.3;
        const a = X.hear(p[0], p[1], p[2], R);
        if (a.d < 12) X.A.tick(a, 0.1);
      }
    }
    while (n < FN + 4) bone(M.feel, n++, F.p, F.p, 0, F.y);
  }
  function body(dt) {
    // plates along the path, and eighty feet
    if (!M) make();
    dz = Math.max(0, dz - dt);
    const rl = Math.min(1, dz * 3);
    {
      const o = at(S, f3),
        q = P,
        d = Math.hypot(q.x - o.x, q.z - o.z),
        look =
          !drop &&
          !o.g &&
          P.alive &&
          o.R === P.R &&
          d < 9 &&
          d > 1.1 &&
          ((netted && v < 0.75) || (seenNow && v < 0.75) || (last && last.t < 3 && v < 0.75)) &&
          away <= 0 &&
          !at(S - 1.2, f3).g &&
          !at(S - 2.4, f3).g;
      at(S, o);
      const room = o.y - floorY(o.R, o.x, o.z);
      sag += (clamp(room - 2.35, 0.05, 1.5) * clamp((d - 1) / 1.5, 0, 1) - sag) * Math.min(1, dt * 1.5);
      rear += clamp((look ? 1 : 0) - rear, -dt * (drop ? 3.4 : 0.9), dt * 0.75);
      if (look || rear < 0.05) {
        const k = rear < 0.05 ? 1 : Math.min(1, dt * 2.6),
          t = [q.x, q.y + (q.eye || 1.6), q.z],
          m = d || 1;
        for (let i = 0; i < 3; i++) {
          face[i] += (t[i] - face[i]) * k;
        }
        face2 = [(q.x - o.x) / m, 0, (q.z - o.z) / m];
      }
    }
    const T0 = X.time();
    let shown = false,
      foot = 0;
    for (let i = 0; i < N; i++) {
      const s = S - NECK - i * PITCH,
        F = frame(s),
        tw = i / N,
        k = lerp(BIG, 1, F.sq) * Math.min(1, 0.8 + tw * 1.3) * (tw > 0.7 ? 1 - (tw - 0.7) * 1.9 : 1),
        br = 1 + 0.03 * Math.sin(T0 * 2.1 - i * 0.5);
      if (X.vis.has(F.R.id)) shown = true;
      const torn = i > 1 && i < N - 6 && rnd(i, 1) < 0.24,
        tilt = (rnd(i, 2) - 0.5) * 0.16,
        fx = F.x.map((c, q) => c * Math.cos(tilt) + F.y[q] * Math.sin(tilt)),
        fy = F.y.map((c, q) => c * Math.cos(tilt) - F.x[q] * Math.sin(tilt)),
        wd = 0.94 + 0.12 * rnd(i, 4),
        m = torn ? M.c : i & 1 ? M.b : M.a;
      for (const o of [M.a, M.b, M.c])
        o.setMatrixAt(
          i,
          o === m
            ? basis(fx, fy, F.z, k * br * wd, k * br * (F.sq > 0.5 ? 0.92 : 1), 1.12, F.p)
            : basis(F.x, F.y, F.z, 0, 0, 0, F.p),
        );
      const last2 = i === N - 1,
        fore = i < 3,
        W0 = (last2 ? 0.4 : fore ? 0.95 : 0.84 + 0.1 * Math.sin(tw * 3.1)) * k,
        fan = last2 ? -1.3 : lerp(0.42, -0.46, tw),
        stride = 0.72;
      for (const sd of [-1, 1]) {
        const j = i * 2 + (sd > 0 ? 1 : 0),
          L = legs[j],
          cut = rnd(j, 7) < 0.17 && !fore ? 1 : rnd(j, 8) < 0.12 ? 2 : 0,
          hip = F.p.map((c, q) => c + F.x[q] * sd * 0.27 * k - F.y[q] * 0.05);
        let tip;
        if (F.air || !F.R) {
          const cl = drop?.got && i < 7 ? 1 : 0,
            ph = T0 * (st === 'drop' && !drop?.got ? 13 : 4) - i * 0.9 + sd;
          tip = cl
            ? hip.map(
                (c, q) =>
                  c +
                  F.x[q] * sd * (0.1 + 0.08 * Math.sin(ph)) +
                  F.z[q] * 0.55 -
                  F.y[q] * (0.62 + 0.08 * Math.sin(ph * 1.3)),
              )
            : hip.map(
                (c, q) =>
                  c + F.x[q] * sd * 0.68 + F.z[q] * (0.2 + 0.26 * Math.sin(ph)) - F.y[q] * (0.36 + 0.16 * Math.cos(ph)),
              );
          L.p = null;
          L.k = 1;
        } else {
          const due = L.p && Math.abs(s + fan * 0.5 - L.s) > stride * 0.5,
            turn = (Math.floor((s / PITCH) * 0.5 + i * 0.25 + (sd > 0 ? 0.5 : 0)) & 1) === 0;
          if (!L.p || L.far > 1.45) {
            const g = ground(F, sd, Math.min(W0, F.w), fan * 0.5);
            L.p = g.p;
            L.s = s + fan * 0.5;
            L.k = 1;
            L.on = g.on;
          } else if (due && L.k >= 1 && (turn || Math.abs(s + fan * 0.5 - L.s) > stride * 0.85)) {
            const dir = Math.sign(s + fan * 0.5 - L.s),
              Fn = frame(clamp(s + dir * stride * 0.45, s0 + 0.1, end() - 0.02)),
              g = Fn.air ? { p: L.p, on: 1 } : ground(Fn, sd, Math.min(W0, Fn.w), fan * 0.5);
            L.a = L.p;
            L.p = g.p;
            L.on = g.on;
            L.s = s + fan * 0.5 + dir * stride * 0.45;
            L.k = 0;
          }
          if (L.k < 1) {
            L.k = Math.min(1, L.k + dt / Math.min(0.17, 0.26 / Math.max(v, 0.1)));
            if (L.k === 1 && L.on) foot++;
            const u = L.k * L.k * (3 - 2 * L.k),
              h = Math.sin(u * Math.PI) * 0.15;
            tip = L.p.map((c, q) => lerp(L.a[q], c, u) + F.y[q] * h);
          } else tip = L.p;
        }
        if (rl && i < 9) {
          const u = Math.sin(T0 * 17 + i * 1.3 + sd) * 0.5 + 0.5;
          tip = tip.map(
            (c, q) => c + (F.x[q] * sd * 0.12 + F.z[q] * 0.22 * Math.sin(T0 * 11 + i) + F.y[q] * 0.55 * u) * rl,
          );
        }
        /* the front of it lets go and scrabbles */ const dx = tip.map((c, q) => c - hip[q]),
          l = Math.hypot(...dx);
        L.far = l;
        const A = (last2 ? 0.75 : fore ? 0.62 : 0.54) * k,
          B = (last2 ? 1.0 : fore ? 0.8 : 0.68) * k,
          r = clamp(l, Math.abs(B - A) + 0.02, A + B - 0.004);
        if (l > r) for (let q = 0; q < 3; q++) dx[q] *= r / l;
        const u = unit([...dx]),
          pole = [0, 1, 2].map(q => F.y[q] * 0.9 + F.x[q] * sd * 0.35),
          pd = pole[0] * u[0] + pole[1] * u[1] + pole[2] * u[2],
          pv = unit(pole.map((c, q) => c - u[q] * pd)),
          ca = clamp((A * A + r * r - B * B) / (2 * A * r), -1, 1),
          sa = Math.sqrt(1 - ca * ca),
          knee = hip.map((c, q) => c + (u[q] * ca + pv[q] * sa) * A),
          end2 = hip.map((c, q) => c + u[q] * r);
        if (cut === 1) {
          bone(
            M.up,
            j,
            hip,
            hip.map((c, q) => c + (knee[q] - c) * 0.42),
            k * 1.1,
            F.z,
          );
          bone(M.lo, j, hip, hip, 0, F.z);
        } else {
          bone(M.up, j, hip, knee, k * 1.12, F.z);
          bone(M.lo, j, knee, cut === 2 ? knee.map((c, q) => c + (end2[q] - c) * 0.38) : end2, k * 1.12, F.z);
        }
      }
    }
    const F = frame(S - 0.3),
      hk = lerp(BIG, 0.98, F.sq),
      sw = st === 'drop' || drop ? 0 : Math.sin(T0 * 0.7) * 0.13 * (v < 0.1 ? 1.6 : 1) + Math.sin(T0 * 15) * 0.42 * rl;
    {
      const x = F.x.map((c, q) => c * Math.cos(sw) - F.z[q] * Math.sin(sw)),
        z = F.z.map((c, q) => c * Math.cos(sw) + F.x[q] * Math.sin(sw));
      M.head.setMatrixAt(0, basis(x, F.y, z, hk, hk, hk, F.p));
      const open = rl
        ? 0.55 + 0.4 * Math.sin(T0 * 19)
        : drop
          ? drop.got
            ? 0.34 + 0.08 * Math.sin(T0 * 11)
            : 0.95
          : 0.1 + 0.05 * Math.sin(T0 * 0.9) + Math.max(0, Math.sin(T0 * 0.37) - 0.9) * 3;
      jaw = lerp(jaw, open, Math.min(1, dt * 9));
      const c = Math.cos(jaw),
        q = Math.sin(jaw),
        y2 = F.y.map((k, i) => k * c + z[i] * q),
        z2 = z.map((k, i) => k * c - F.y[i] * q);
      M.jaw.setMatrixAt(
        0,
        basis(
          x.map((k, i) => k * 0.995 + y2[i] * 0.1),
          y2,
          z2,
          hk,
          hk,
          hk,
          F.p.map((k, i) => k + (z[i] * 0.06 - F.y[i] * 0.105 + z2[i] * 0.17 + x[i] * 0.014) * hk),
        ),
      );
    }
    if (X.vis.has(F.R.id)) shown = true;
    feel(
      {
        ...F,
        x: F.x.map((c, q) => c * Math.cos(sw) - F.z[q] * Math.sin(sw)),
        z: F.z.map((c, q) => c * Math.cos(sw) + F.x[q] * Math.sin(sw)),
      },
      hk,
      dt,
      T0,
    );
    self.head = { x: F.p[0], y: F.p[1], z: F.p[2], R: F.R, dir: F.z, air: !!at(S, f3).air };
    // the light on each piece, looked up where it is. Half a dozen a frame is plenty
    for (let q = 0; q < 6; q++) {
      const i = (pulse = (pulse + 1) % (N + 1)),
        a = at(i === N ? S : S - NECK - i * PITCH, f0),
        c = X.light(a.R, a.x, a.y, a.z);
      for (let b = 0; b < 3; b++) amb[i * 3 + b] = c[b];
    }
    const put = (m, n, f) => {
      const a = m.geometry.attributes.iA;
      for (let i = 0; i < n; i++) {
        const k = f(i) * 3;
        a.array[i * 3] = amb[k];
        a.array[i * 3 + 1] = amb[k + 1];
        a.array[i * 3 + 2] = amb[k + 2];
      }
      a.needsUpdate = true;
    };
    put(M.a, N, i => i);
    put(M.b, N, i => i);
    put(M.c, N, i => i);
    put(M.up, N * 2, i => i >> 1);
    put(M.lo, N * 2, i => i >> 1);
    put(M.head, 1, () => N);
    put(M.jaw, 1, () => N);
    put(M.feel, FN + 4, () => N);
    for (const m of M.all) {
      m.instanceMatrix.needsUpdate = true;
      m.visible = shown;
    }
    M.mat.uniforms.uPain.value = self.rig.pain;
    self.rig.pain = Math.max(0, self.rig.pain - dt * 1.5);
    self.x = F.p[0];
    self.y = F.p[1] - 0.9;
    self.z = F.p[2];
    self.R = F.R;
    self.shown = shown;
    // what you hear of it: fingernails on plaster, a few at a time, and not every one
    tickT -= dt;
    if (foot && tickT < 0 && (mute = !mute || foot > 2)) {
      const o = at(S - NECK - Math.random() ** 2 * LEN * 0.8, f1),
        a = X.hear(o.x, o.y, o.z, o.R);
      if (a.d < 22) {
        X.A.tick(a, 0.22 + 0.14 * Math.random());
        if (Math.random() < 0.4) setTimeout(() => on && X.A.tick(a, 0.11), 30 + Math.random() * 40);
      }
      tickT = 0.055 + Math.random() * 0.11;
    }
  }
  function drool(dt) {
    // it runs from the jaw in strings, thin and greenish. A line of round spots under wherever it has been, and a puddle where it has waited
    if ((dripT -= dt) > 0 || !self.head || self.head.air) return;
    const h = self.head,
      stop = v < 0.12;
    dripT = stop ? 0.5 + Math.random() * 0.9 : 0.55 + Math.random() * 1.1;
    const x = h.x + h.dir[0] * 0.72 + (Math.random() - 0.5) * 0.16,
      z = h.z + h.dir[2] * 0.72 + (Math.random() - 0.5) * 0.16;
    if (at(S).g) return;
    trace(W, h.R, h.x, h.y - 0.2, h.z, 0, -1, 0, 40);
    trace(W, h.R, x, h.y - 0.3, z, 0, -1, 0, 40);
    if (hit.s !== 0 && hit.s !== 3) return;
    const R = hit.R,
      y = hit.y,
      fall = Math.sqrt((2 * hit.t) / 9.8),
      flat = hit.s === 0;
    drops.push({ x, y: h.y - 0.3, z, v: 0, to: y });
    setTimeout(() => {
      if (!X.loaded.has(R.id)) return;
      const a = X.hear(x, y, z, R);
      if (a.d < 16) X.A.plip(a, 0.7);
      if (!flat) return;
      const near2 = puddle && Math.hypot(puddle.x - x, puddle.z - z) < 0.55 && puddle.R === R;
      if (near2) {
        puddle.n++;
        X.stain(puddle.x, y, puddle.z, Math.random() * 6.28, Math.min(0.72, 0.24 + puddle.n * 0.04), 5, R);
      } else {
        puddle = { x, z, R, n: 0 };
        X.stain(x, y, z, Math.random() * 6.28, 0.15 + Math.random() * 0.11, 4, R);
        for (let i = 0; i < 6; i++) {
          const b = Math.random() * 6.28,
            d = 0.16 + Math.random() * 0.3,
            X1 = x + Math.sin(b) * d,
            Z1 = z + Math.cos(b) * d;
          if (inside(R, X1, Z1, 0.05)) X.stain(X1, floorY(R, X1, Z1), Z1, b, 0.03 + Math.random() * 0.045, 4, R);
        }
      }
    }, fall * 1000);
  }
  const drops = [];
  function strings(dt) {
    // the drool itself on its way down
    if (!M) return;
    if (!M.drip) {
      const g = fuse([[new THREE.SphereGeometry(1, 8, 6), mat(0, 0, 0), [0.27, 0.34, 0.1], SLIME]]);
      M.drip = new THREE.InstancedMesh(g, M.mat, 16);
      g.setAttribute('iA', new THREE.InstancedBufferAttribute(new Float32Array(48).fill(0.1), 3));
      g.setAttribute('iS', new THREE.InstancedBufferAttribute(new Float32Array(16), 1));
      M.drip.frustumCulled = false;
      X.scene.add(M.drip);
      M.all.push(M.drip);
    }
    for (let i = drops.length; i--;) {
      const d = drops[i];
      d.v += 9.8 * dt;
      d.y -= d.v * dt;
      if (d.y < d.to) drops.splice(i, 1);
    }
    if (drops.length > 15) drops.splice(0, drops.length - 15);
    const a = M.drip.geometry.attributes.iA,
      X3 = [1, 0, 0],
      Y3 = [0, 1, 0],
      Z3 = [0, 0, 1];
    for (let i = 0; i < 16; i++) {
      const d = i ? drops[i - 1] : null;
      let q = d ? [d.x, d.y, d.z] : [0, 0, 0],
        l = d ? 0.03 + d.v * 0.018 : 0,
        w = d ? 0.011 : 0;
      if (!i && self.head && !self.head.air) {
        const h = self.head,
          k = 0.1 + 0.22 * (0.5 + 0.5 * Math.sin(X.time() * 1.7));
        q = [h.x + h.dir[0] * 0.7, h.y + h.dir[1] * 0.7 - 0.2 - k, h.z + h.dir[2] * 0.7];
        l = k;
        w = 0.008;
      }
      M.drip.setMatrixAt(i, basis(X3, Y3, Z3, w, l, w, q));
      a.setXYZ(i, amb[N * 3], amb[N * 3 + 1], amb[N * 3 + 2]);
    }
    a.needsUpdate = true;
    M.drip.instanceMatrix.needsUpdate = true;
    M.drip.visible = !!self.shown;
  }
  function flee(secs) {
    away = Math.max(away, secs);
    last = null;
    plan = 0;
    st = 'roam';
    t = 0;
  }
  const spotIn = R => {
    const g = roof(R),
      k = [];
    for (let i = 0; i < 12; i++) {
      const j = (Math.random() * g.c.length) | 0;
      if (g.c[j] === 0) k.push(j);
    }
    if (!k.length) {
      const j = near(R, R.x, R.z);
      if (j < 0) return null;
      k.push(j);
    }
    let b = null,
      m = 9;
    for (const j of k) {
      const x = R.x0 + (j % g.nx) * G,
        z = R.z0 + ((j / g.nx) | 0) * G,
        l = X.glow(R, x, z) + Math.random() * 0.25;
      if (l < m) {
        m = l;
        b = [x, z];
      }
    }
    return b;
  };
  function decide() {
    // where to go next
    const o = at(S),
      f = web(o.R, o.x, o.z);
    if (away > 0) {
      let b = null,
        m = -1e9;
      for (const n of f.values()) {
        const s = Math.hypot(n.R.x - P.x, n.R.z - P.z) - n.d * 0.3;
        if (s > m) {
          m = s;
          b = n.R;
        }
      }
      if (b && (b !== goal?.R || S > end() - 0.3)) {
        const q = spotIn(b);
        if (q) route(b, ...q);
      }
      return;
    }
    if (last) {
      const R = last.R;
      if (f.has(R.id) && ceilY(R, last.x, last.z) - floorY(R, last.x, last.z) < REACH) {
        if (
          !goal ||
          goal.R !== R ||
          Math.hypot(goal.x - last.x, goal.z - last.z) > 0.55 ||
          (S > end() - 0.1 && last.fresh)
        ) {
          last.fresh = 0;
          route(R, last.x, last.z);
        }
        return;
      }
      let b = null,
        m = 1e9;
      for (const n of f.values()) {
        const Q = n.R,
          tl = Q.h > REACH ? 3 : 0,
          d =
            Math.hypot(clamp(last.x, Q.x0, Q.x1) - last.x, clamp(last.z, Q.z0, Q.z1) - last.z) +
            Math.abs(Q.base - R.base) * 1.5 +
            n.d * 0.06 +
            tl;
        if (Q !== R && d < m) {
          m = d;
          b = n;
        }
      }
      if (f.has(R.id)) tall += 1;
      if (tall > 14) {
        tall = 0;
        X.note('centipede gave up on a tall room');
        flee(70);
        return;
      }
      if (b && goal?.R !== b.R) {
        const g = roof(b.R),
          k = near(b.R, last.x, last.z);
        if (k >= 0) route(b.R, b.R.x0 + (k % g.nx) * G, b.R.z0 + ((k / g.nx) | 0) * G);
      }
      return;
    }
    if (S > end() - 0.15 && (wait -= 1) < 0) {
      wait = 1 + Math.random() * 5;
      const c = [...f.values()].filter(n => n.d < 22 && n.R !== o.R);
      const n =
          c.length && Math.random() < 0.8
            ? c.sort((a, b) => X.glow(a.R, a.R.x, a.R.z) - X.glow(b.R, b.R.x, b.R.z) + (Math.random() - 0.5) * 1.2)[0]
            : f.get(o.R.id),
        q = spotIn(n.R);
      if (q) route(n.R, ...q);
    }
  }
  function hide() {
    // out of the light, or out of the room, or at least out of your eyes
    const o = at(S),
      f = web(o.R, o.x, o.z, 14);
    let b = null,
      m = 1e9;
    for (const n of f.values()) {
      if (n.R === o.R) {
        const g = roof(n.R);
        for (let i = 0; i < 14; i++) {
          const j = (Math.random() * g.c.length) | 0;
          if (g.c[j]) continue;
          const x = n.R.x0 + (j % g.nx) * G,
            z = n.R.z0 + ((j / g.nx) | 0) * G,
            y = ceilY(n.R, x, z) - 0.2;
          if (X.los(P.R, P.x, P.y + P.eye, P.z, x, y, z)) continue;
          const d = Math.hypot(x - o.x, z - o.z);
          if (d < m) {
            m = d;
            b = [n.R, x, z];
          }
        }
      } else if (n.d < m) {
        const q = spotIn(n.R);
        if (q) {
          m = n.d;
          b = [n.R, ...q];
        }
      }
    }
    return !!b && route(...b) !== false;
  }
  const api = {
    self,
    get on() {
      return on;
    },
    get netted() {
      return netted;
    },
    get st() {
      return st;
    },
    get S() {
      return S;
    },
    get mood() {
      return mood;
    },
    web,
    fits,
    set D(d) {
      D = d;
    },
    at,
    strike,
    get path() {
      return pth;
    },
    get last() {
      return last;
    },
    get drop() {
      return drop;
    },
    get feelers() {
      return fe;
    },
    open: () => (on && drop && self.head && st !== 'roam' ? self : null),
    holds: q => drop?.got && drop.q === q,
    // it can only begin where there is somewhere to have come from
    start(R, any) {
      if (on || !room(R) || !roof(R).n) return false;
      const f = web(R, R.x, R.z, 50);
      if (f.size < 3) return false;
      const c = [...f.values()].filter(n => n.R !== R && (any || !X.vis.has(n.R.id))).sort((a, b) => b.d - a.d);
      for (const n of c) {
        const a = spotIn(n.R),
          b = spotIn(R);
        if (!a || !b) continue;
        const g = web(n.R, a[0], a[1], 70);
        if (!g.has(R.id)) continue;
        const L = chain(n.R, a[0], a[1], g, R.id, b[0], b[1]);
        if (!L || L.length < 3) continue;
        const p = lay(L);
        if ((p.length - 1) * DS < LEN + 0.5) continue;
        pth = p;
        s0 = 0;
        S = Math.max(LEN + 0.3, end() * 0.7);
        for (const q of legs) q.p = null;
        on = true;
        netted = 0;
        st = 'roam';
        t = 0;
        life = 330 + Math.random() * 160;
        last = null;
        away = 0;
        drop = null;
        hurt = 0;
        cool = 4;
        tall = 0;
        stare = 0;
        goal = null;
        gone = 0;
        wait = 0;
        puddle = null;
        self.rig.pain = 0;
        body(0);
        X.note('centipede');
        return true;
      }
      return false;
    },
    ahead() {
      const out = [];
      if (!on || netted || drop) return out;
      for (let i = Math.ceil(idx(S)) + 1; i < pth.length && out.length < 90; i++) {
        const p = pth[i];
        out.push([
          +p.x.toFixed(2),
          +p.y.toFixed(2),
          +p.z.toFixed(2),
          +p.nx.toFixed(1),
          +p.ny.toFixed(1),
          +p.nz.toFixed(1),
          p.R.id,
          p.g,
        ]);
        if (!p.g) return out;
      }
      return [];
    }, // if it is half way through a gap, the rest of the way through
    inherit(rest, roomOf, num) {
      // whoever was running it has stopped, died or gone, and it was near you: carry on from exactly where it is
      if (!on || !netted) return false;
      const w = at(S, {});
      if (pth.length < 2 || !X.loaded.has(w.R.id)) {
        api.clear();
        return false;
      }
      const n = [];
      for (let s = S - LEN - 0.3; s <= S; s += DS) {
        const o = at(s, {});
        n.push(
          Object.assign(
            pt(
              o.R,
              o.x,
              o.y,
              o.z,
              o.nx,
              o.ny,
              o.nz,
              !inside(o.R, o.x, o.z, 0.3) || o.y < ceilY(o.R, o.x, o.z) - C - 0.75 ? 1 : 0,
            ),
            { air: o.air },
          ),
        );
      }
      let k = n.findIndex(p => p.air);
      let hung = k > 0,
        more = [];
      if (k < 0) k = n.length;
      const S1 = (k - 1) * DS;
      if (!hung && Array.isArray(rest))
        for (const a of rest.slice(0, 90)) {
          const R = Array.isArray(a) && roomOf(a[6]);
          if (!R) {
            more = [];
            break;
          }
          more.push(
            pt(
              R,
              num(a[0]),
              num(a[1]),
              num(a[2]),
              num(a[3], -1, 1),
              num(a[4], -1, 1),
              num(a[5], -1, 1),
              num(a[7], 0, 2),
            ),
          );
        }
      if (
        more.length &&
        (more[more.length - 1].g || Math.hypot(more[0].x - w.x, more[0].y - w.y, more[0].z - w.z) > 0.9)
      )
        more = [];
      if (!more.length) while (k > 0 && n[k - 1].g) k--;
      if (k < 40) {
        api.clear();
        return false;
      }
      if (!more.length && k < n.length) {
        hung = true;
        for (let q = k; q < n.length; q++) n[q].air = 1;
      }
      /* no way on that anybody knows of: it backs out */ n.push(...more);
      {
        const a = n[0],
          b = n[4],
          l = Math.hypot(a.x - b.x, a.z - b.z) || 1,
          ux = ((a.x - b.x) / l) * DS,
          uz = ((a.z - b.z) / l) * DS;
        for (let q = 0; q < (hung ? 70 : 0); q++) {
          const p = n[0];
          if (p.g || !inside(p.R, p.x + ux, p.z + uz, 0.5)) break;
          n.unshift({ ...p, x: p.x + ux, z: p.z + uz });
          k++;
        }
      }
      if (P.lift === self) P.lift = null;
      X.done = 0;
      pth = n;
      s0 = 0;
      S = hung ? end() : Math.min(end(), S1);
      cps = null;
      netted = 0;
      from1 = null;
      drop = hung
        ? { q: null, kind: 9, s: (k - 1) * DS, t: 3, got: 0, ht: 0, R: n[k - 1].R, h: [w.x, w.y, w.z], L: 0 }
        : null;
      st = hung ? 'back' : 'roam';
      v = 0;
      t = 0;
      life = 150 + Math.random() * 120;
      last = null;
      away = 0;
      cool = 5;
      tall = stare = gone = wait = hurt = 0;
      plan = 1;
      goal = null;
      X.note('centipede handed over');
      return true;
    },
    get from() {
      return netted ? from1 : null;
    },
    clear() {
      freeUp();
      if (P.lift === self) P.lift = null;
      drop = null;
      on = false;
      netted = 0;
      pth = [];
      cps = null;
      unmake();
      self.R = null;
      self.st = 'off';
    },
    noise(x, z, R) {
      const o = self;
      if (!on || netted || drop || away > 0 || safe(R) || Math.hypot(x - o.x, z - o.z) > 34) return;
      last = { x, z, R, t: 0, fresh: 1 };
      tall = 0;
      plan = 0;
      X.note('centipede heard it land');
    },
    stun(told) {
      if (!on) return;
      if (netted) {
        if (told) dz = BIGSTUN;
        else X.net().tellAll('bs', ['z', 0]);
        return;
      }
      if (told || X.time() < firm || drop?.got) return;
      dz = BIGSTUN;
      firm = X.time() + dz + 10;
      cool = Math.max(cool, dz + 1.2);
      if (drop) st = 'back';
      self.rig.pain = 1;
      X.A.hiss?.(X.hear(self.x, self.y + 0.9, self.z, self.R), 1);
      X.net().tellAll('bs', ['z', 1]);
      X.note('centipede stunned');
    },
    shot(x, z) {
      if (!on) return;
      self.rig.pain = 1;
      if (netted) {
        return;
      }
      if (++hurt < 3) return;
      hurt = 0;
      X.note('centipede driven off');
      if (drop) {
        freeUp();
        drop.t = 9;
        st = 'back';
      }
      away = Math.max(away, 75);
      last = null;
      plan = 0;
    },
    seen(test) {
      if (!on || !self.shown) return null;
      for (const s of [S, S - 2, S - 5, S - 9]) {
        const o = at(s, {});
        if (!X.vis.has(o.R.id) || (X.beam(o.x, o.y, o.z) < 0.08 && X.glow(o.R, o.x, o.z) < 0.12)) continue;
        if (test({ c: [o.x + o.nx * 0.12, o.y + o.ny * 0.12, o.z + o.nz * 0.12] })) return self;
      }
      return null;
    },
    glints: () =>
      on && self.shown && !drop
        ? [
            [0.105, 0.085, 0.26],
            [-0.098, 0.095, 0.26],
          ].map(q => {
            M.head.getMatrixAt(0, mt);
            const w = k => e9[k] * q[0] + e9[k + 4] * q[1] + e9[k + 8] * q[2] + e9[k + 12],
              l = Math.hypot(e9[8], e9[9], e9[10]);
            return [w(0), w(1), w(2), e9[8] / l, e9[9] / l, e9[10] / l];
          })
        : [], // something at the back of the sockets
    near: () => (on && self.head ? X.hear(self.head.x, self.head.y, self.head.z, self.head.R).d : 99),
    inRoom: R => on && (self.R === R || (pth.length && [2, 5, 9, 14].some(k => at(S - k).R === R))),
    // ---- on somebody else's screen it is the same animal, strung on two dozen points of the first one
    pack() {
      if (!on || netted) return [];
      const out = [
        st === 'roam' ? 0 : st === 'drop' ? 1 : 2,
        +S.toFixed(2),
        drop?.got
          ? drop.kind === 0
            ? X.net().me
            : drop.kind === 1
              ? drop.q.id
              : drop.kind === 2
                ? drop.q.nid || 0
                : 0
          : 0,
        +self.rig.pain.toFixed(1),
      ];
      const o = {};
      for (let i = 0; i < 25; i++) {
        at(S + 0.25 - (i * (LEN + 0.4)) / 24, o);
        out.push([
          +o.x.toFixed(2),
          +o.y.toFixed(2),
          +o.z.toFixed(2),
          +o.nx.toFixed(1),
          +o.ny.toFixed(1),
          +o.nz.toFixed(1),
          o.R.id,
          o.air || 0,
        ]);
      }
      return out;
    },
    take(d, roomOf, num, from) {
      if (!Array.isArray(d) || d.length !== 29) {
        if (netted && from === from1) api.clear();
        return;
      }
      if (on && !netted) {
        if (!(from < X.net().me) || drop || self.shown) return;
        api.clear();
      }
      /* there is one of these. If two games each made one, the same one gives way everywhere */ if (
        netted &&
        from !== from1 &&
        quiet < 1.2 &&
        !(from < from1)
      )
        return;
      const L = [];
      for (const a of d.slice(4)) {
        if (!Array.isArray(a)) return;
        const R = roomOf(a[6]);
        if (!R) return;
        L.unshift(
          Object.assign(
            pt(R, num(a[0]), num(a[1]), num(a[2]), num(a[3], -1, 1), num(a[4], -1, 1), num(a[5], -1, 1), 2, 0.8),
            { air: a[7] ? 1 : 0 },
          ),
        );
      }
      const s = num(d[1], 0, 1e7);
      if (!on) {
        on = true;
        netted = 1;
        cps = L;
        S = s;
        for (const q of legs) q.p = null;
      }
      from1 = from;
      netted = 1;
      quiet = 0;
      const old = cps;
      cps = L;
      cps.old = old?.length === L.length ? cps.now || old : L;
      cps.s = s;
      cps.S0 = S;
      cps.t = 0;
      st = ['roam', 'drop', 'back'][d[0]] || 'roam';
      if (num(d[3], 0, 1) > 0.8) self.rig.pain = 1;
      const h = d[2];
      const me = h && h === X.net().me;
      if (me && !P.lift && P.alive && !X.done) {
        X.done = 1;
        drop = { got: 1, kind: 0, q: P };
        seize();
      }
      if (!me) {
        X.done = 0;
        if (P.lift === self) P.lift = null;
        drop = h ? { got: 1, kind: 9 } : st === 'drop' ? { got: 0, kind: 9 } : null;
      }
    },
    tick(dt) {
      if (!on) return;
      t += dt;
      if (netted) return follow(dt);
      life -= dt;
      cool -= dt;
      away -= dt;
      const o = at(S);
      if (!X.loaded.has(o.R.id) && Math.hypot(o.x - P.x, o.z - P.z) > 50) {
        if (X.net().pass('z', o)) return;
        X.note('centipede out of range');
        D.centi = 420 + Math.random() * 300;
        return this.clear();
      }
      if (life < 0 && away < 0 && !drop) away = 200;
      gone = self.shown ? 0 : gone + dt;
      if (away > 0 && gone > 25 && Math.hypot(o.x - P.x, o.z - P.z) > 16) {
        X.note('centipede left');
        D.centi = 560 + Math.random() * 420;
        return this.clear();
      }
      if (!drop && dz > 0) v = 0;
      else if (!drop) {
        // ---- on the ceiling
        const eye = watched();
        seenNow = !!eye;
        stare = eye ? stare + dt : Math.max(0, stare - dt * 0.8);
        unseenT = eye ? 0 : unseenT + dt;
        if ((scan -= dt) < 0) {
          scan = 0.2;
          let b = null;
          if (away <= 0)
            for (const c of prey())
              if (c.heard) {
                const s = c.d + (c.kind === 2 ? 5 : 0);
                if (!b || s < b.s) b = { ...c, s };
              }
          if (b) {
            if (!last) {
              X.note('centipede hears ' + (b.kind === 2 ? 'something' : 'you'));
            }
            if (!(b.q.R === last?.R)) tall = 0;
            last = { x: b.q.x, z: b.q.z, R: b.q.R, t: 0, fresh: 1 };
          } else if (last) last.t += 0.2;
          if (last && last.t > 13) {
            last = null;
            wait = 3;
          }
          if (cool < 0 && !o.g && away <= 0)
            for (const c of prey()) {
              const q = c.q,
                d = Math.hypot(q.x - o.x, q.z - o.z),
                y = o.y - chest(q)[1];
              if (
                d < 2.3 &&
                y > 0.12 &&
                y < REACH &&
                canReach(q) &&
                (c.n > 0 || (mood === 2 && q === P) || (last && last.t < 1 && d < 1.2))
              ) {
                strike(q, c.kind);
                break;
              }
            }
          if (drop) return;
        }
        shy -= dt;
        if (away > 0) mood = 0;
        else if (eye && !mood) {
          mood = cool < 1.5 && shy < 0 && Math.random() < (eye < 5 ? 0.7 : 0.5) ? 2 : 1;
          balk = 0;
          moodT = mood === 2 ? 7 : 5;
          ran = 0;
          plan = 0;
          X.A.hiss(X.hear(o.x, o.y, o.z, o.R), 0.3);
          X.note(mood === 2 ? 'centipede charges' : 'centipede bolts');
        } // looked at: it is gone, or it is coming
        if (mood && (moodT -= dt) < 0) {
          mood = 0;
          plan = 0;
        }
        if (mood === 2) {
          if (eye) last = { x: P.x, z: P.z, R: P.R, t: 0, fresh: 1 };
          else if (unseenT > 3) mood = 0;
          balk = v < 0.3 ? balk + dt : 0;
          if (balk > 0.7) {
            mood = 1;
            moodT = 5;
            plan = 0;
            balk = 0;
            ran = 0;
            shy = 12;
            last = null;
          } /* it can't get at you from there */
        }
        if (mood === 1) {
          last = null;
          if (S > end() - 0.1 && !eye) {
            mood = 0;
            plan = 0;
          }
        }
        const keen = last && away <= 0;
        if (!keen && S > end() - 0.5) {
          wait = Math.min(wait, 1);
          plan = Math.min(plan, 0.3);
        }
        if ((plan -= dt) < 0) {
          plan = keen ? 0.4 : 0.8;
          if (mood === 1) {
            if (S > end() - 0.6 || !ran) {
              ran = 1;
              const L = [...web(o.R, o.x, o.z, 34).values()]
                .filter(n => n.R !== o.R && n.d > 5)
                .map(n => [
                  n,
                  (X.vis.has(n.R.id) ? 25 : 0) + (n.R === P.R ? 30 : 0) + Math.abs(n.d - 14) + Math.random() * 6,
                ])
                .sort((a, b) => a[1] - b[1]);
              let ok = false;
              for (const [n] of L.slice(0, 4)) {
                const c = spotIn(n.R);
                if (c && route(n.R, ...c)) {
                  ok = true;
                  break;
                }
              }
              if (!ok && !hide()) {
                const c = spotIn(o.R);
                if (c) route(o.R, ...c);
              }
            }
          } /* all twenty metres of it, not only the head */ else decide();
        }
        const want =
            S > end() - 0.02
              ? 0
              : (away > 0 ? 3 : mood === 1 ? 4 : mood === 2 ? 3 : keen ? 1.3 : 0.8) * (o.g && mood ? 0.75 : 1),
          gait = 1 + 0.08 * Math.sin(t * 2.3);
        v += clamp(want * gait - v, -dt * 9, dt * (mood ? 9 : 3));
        S = Math.min(end(), S + v * dt);
      } else {
        const d = drop,
          q = d.q;
        d.t += dt;
        if (st === 'drop') {
          if (q && (q.dead || q.alive === false || !q.R)) d.q = null;
          if (d.t < 0.42) {
            hang();
            S = d.s;
          } else if (!d.got) {
            if (d.q && d.t < 1.1) {
              const h = chest(d.q),
                dx = h[0] - d.h[0],
                dz = h[2] - d.h[2],
                l = Math.hypot(dx, dz),
                m = Math.min(l, 1.25 * dt);
              if (l > 1e-4 && inside(d.R, d.h[0] + (dx / l) * m, d.h[2] + (dz / l) * m, 0.3)) {
                d.h[0] += (dx / l) * m;
                d.h[2] += (dz / l) * m;
              }
              d.h[1] += clamp(h[1] + 0.42 - d.h[1], -dt, dt);
              hang();
            }
            S = Math.min(end(), S + dt * 7.5);
            if (S >= end() - 0.02) {
              const h = d.q && chest(d.q),
                o = at(S);
              if (
                h &&
                Math.hypot(h[0] - o.x, h[2] - o.z) < 0.75 &&
                Math.abs(h[1] - o.y) < 1 &&
                d.q.R === d.R &&
                !(d.q === P && (P.hid || P.lift || P.grab)) &&
                !(d.kind === 1 && d.q.hid)
              ) {
                d.got = 1;
                d.ht = 0;
                if (d.kind === 0) seize();
                else if (d.kind === 2) {
                  d.q.lifted = 1;
                  X.cry(d.q);
                }
                X.note('centipede caught ' + (d.kind === 2 ? X.NAME[q.kind] : 'somebody'));
              } else {
                X.note('centipede missed');
                X.A.cloth();
                st = 'back';
              }
            }
          } else {
            d.ht += dt;
            const top = Math.min(end(), d.s + Math.min(0.95, d.L * 0.5));
            S = Math.max(top, S - dt * (d.ht < 0.35 ? 0.4 : 2.5));
            if (d.kind === 1 && d.ht > 2.5) {
              d.got = 0;
              st = 'back';
            }
            if (d.kind === 2 && d.q) {
              if (X.RAIN(d.q.kind) && Math.random() < dt * 0.5) {
                self.rig.pain = 1;
                X.stain(d.h[0], floorY(d.R, d.h[0], d.h[2]), d.h[2], 0, 0.3, 3, d.R);
                freeUp();
                st = 'back';
                away = 40;
              } else if (d.ht > 2.4) {
                const e = d.q;
                freeUp();
                X.kill(e, self);
                d.q = null;
                st = 'back';
              }
            }
            if (d.kind === 0 && P.lift !== self) {
              d.got = 0;
              st = 'back';
            }
            if (!d.q) {
              d.got = 0;
              st = 'back';
            }
          }
        }
        if (st === 'back') {
          S = Math.max(d.s, S - dt * 3);
          if (S <= d.s + 0.001) {
            const n = pth.findIndex(p => p.air);
            if (n >= 0) pth.length = Math.max(2, n);
            S = Math.min(S, end());
            const ate = d.t > 2.9;
            drop = null;
            st = 'roam';
            v = 0;
            cool = ate ? 15 : 4.5;
            plan = ate ? 5 : 1.2;
            if (ate) last = null;
            goal = null;
          }
        }
        v = st === 'drop' ? 3 : 1;
      }
      body(dt);
      if (drop?.got) {
        if (drop.kind === 0 && P.lift === self && P.alive) mine(dt);
        else if (drop.kind === 0 && P.lift === self) dangle(P, dt);
        else if (drop.kind === 2 && drop.q) {
          dangle(drop.q, dt);
          drop.q.rig.head && 0;
        }
      }
      drool(dt);
      strings(dt);
      const cut = drop ? 0 : Math.floor((S - KEEP - s0) / DS);
      if (cut > 40) {
        pth.splice(0, cut);
        s0 += cut * DS;
      }
      self.st = st === 'roam' ? (last ? 'hunt' : 'wander') : 'hold';
    },
  };
  function follow(dt) {
    quiet += dt;
    if (quiet > 5) return api.clear();
    const c = cps;
    c.t = Math.min(1, c.t + dt / 0.2);
    const n = c.map((p, i) => {
      const o = c.old[i];
      const far = Math.hypot(o.x - p.x, o.y - p.y, o.z - p.z) > 1.6;
      return far
        ? p
        : {
            ...p,
            x: lerp(o.x, p.x, c.t),
            y: lerp(o.y, p.y, c.t),
            z: lerp(o.z, p.z, c.t),
            nx: lerp(o.nx, p.nx, c.t),
            ny: lerp(o.ny, p.ny, c.t),
            nz: lerp(o.nz, p.nz, c.t),
          };
    });
    c.now = n;
    const was = S;
    S = Math.abs(c.s - c.S0) > 3 ? c.s : lerp(c.S0, c.s, c.t);
    v = Math.abs(S - was) / Math.max(dt, 0.001); // one curve through all of them
    const L = [],
      cr = (a, b, d, e, u) =>
        0.5 * (2 * b + (d - a) * u + (2 * a - 5 * b + 4 * d - e) * u * u + (3 * b - a - 3 * d + e) * u * u * u);
    for (let i = 0; i < n.length - 1; i++) {
      const a = n[Math.max(0, i - 1)],
        b = n[i],
        d = n[i + 1],
        e = n[Math.min(n.length - 1, i + 2)];
      for (let k = 0; k < 5; k++) {
        const u = k / 5,
          o = { ...(u < 0.5 ? b : d) };
        for (const q of ['x', 'y', 'z']) o[q] = cr(a[q], b[q], d[q], e[q], u);
        for (const q of ['nx', 'ny', 'nz']) o[q] = lerp(b[q], d[q], u);
        o.g = 0;
        L.push(o);
      }
    }
    L.push(n[n.length - 1]);
    const step = (LEN + 0.4) / (L.length - 1),
      M2 = Math.round((LEN + 0.4) / DS);
    pth = [];
    for (let i = 0; i <= M2; i++) {
      const f = (i * DS) / step,
        a = Math.min(L.length - 2, f | 0),
        u = Math.min(1, f - a),
        o = { ...L[a] };
      for (const q of ['x', 'y', 'z', 'nx', 'ny', 'nz']) o[q] = lerp(L[a][q], L[a + 1][q], u);
      const l = Math.hypot(o.nx, o.ny, o.nz) || 1;
      o.nx /= l;
      o.ny /= l;
      o.nz /= l;
      pth.push(o);
    }
    s0 = S + 0.25 - LEN - 0.4;
    body(dt);
    if (P.lift === self) P.alive ? mine(dt) : dangle(P, dt);
    drool(dt);
    strings(dt);
    self.st = st === 'roam' ? 'wander' : 'hold';
  }
  return api;
}
