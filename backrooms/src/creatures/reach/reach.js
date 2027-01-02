// How the Reach lives.
import { loudness, scrap } from '../big.js';
import * as THREE from 'three';
import { floorY, ceilY, inside, wallOf } from '../../world/gen/measure.js';
import { trace, hit, occluders } from '../../light/trace.js';
import { centiVS, centiFS } from '../../render/shaders.js';
import {
  AN,
  ARM,
  AS,
  DS,
  FAT,
  FLY,
  HAUL,
  KNUCKLE,
  FINGER,
  HIPS,
  HOOD,
  LEGS,
  LO,
  LONG,
  RN,
  RS,
  UP,
  build,
  fat,
  hide,
  lip,
  skull,
} from '../../bodies/reach-shape.js';
import { REACHER, PERSON } from '../kinds.js';
import { add, bell, clamp, cross, dot, len, lerp, mix, speck, step as sst, sub, unit } from '../../core/math.js';

let shapes = null;

export function makeReach(X) {
  const { W, P, A } = X,
    self = {
      kind: REACHER,
      x: 0,
      y: 0,
      z: 0,
      R: null,
      st: 'off',
      rig: { yaw: 0, N: [0, 0, 0], pain: 0, head: null, pts: [] },
      shown: false,
    };
  let jab = 0,
    jabT = 0,
    prey1 = null,
    idle = 0,
    on = false,
    netted = 0,
    from1 = null,
    quiet = 0,
    M = null,
    D = null,
    st = 'roam',
    t = 0,
    pth = [],
    S = 0,
    v = 0,
    life = 0,
    gone = 0,
    poke = null,
    pk = 0,
    trailT = [],
    hunt = 0,
    wait = 0,
    plan = 0,
    scan = 0,
    clue = null,
    sure = 0,
    cool = 0,
    away = 0,
    gape = 0,
    look = [0, 0, 1],
    got = null,
    legs = [],
    amb = null,
    pulse = 0,
    neck = null,
    hp = null,
    hd = [0, 0, 1],
    creakT = 0,
    breath = 3,
    lock = 0,
    tight = 0,
    bite = 0,
    moved = 0;
  let dz = 0,
    firm = 0,
    sore = 0;
  const BIGSTUN = 1.5;
  const hands = Array.from({ length: 4 }, (_, i) => ({
    i,
    on: 0,
    L: 0,
    pts: [],
    st: 'in',
    todo: [],
    t: 0,
    R: null,
    x: 0,
    y: 0,
    z: 0,
    kind: REACHER,
    hand: 1,
    rig: { N: [0, 0, 0], pain: 0, yaw: 0 },
    open: 0,
  }));
  const marks = hands.map(h => ({
    hand: 1,
    i: h.i,
    kind: REACHER,
    x: 0,
    y: 0,
    z: 0,
    R: null,
    rig: { N: [0, 0, 0], pain: 0, yaw: 0 },
  }));
  // ---- where it can be
  const big = R => R && R.area > 36 && R.h > 2.65 && R.wid > 4.8,
    may = R => R && !R.camp && !R.way && !R.lab && R.odd !== 'low' && !R.leak && X.out(R) > 4,
    easy = o => o.hw > 0.95 && o.h > 2,
    door = o => o.pass && !o.stair && !o.ladder && !o.deck && o.h > 1.5 && o.hw > 0.36 && !X.shut(o);
  const C = R => clamp(R.h * 0.42, 0.72, 1.75); // how far it holds itself off whatever it is on
  const G = 0.5;
  function floorMap(R, lay) {
    // 0 clear, 1 not there, 2 something in the way that it can drag itself over. lay: 0 along the floor, 1 along the ceiling, 2 the air the hands go through
    const key = 'reach' + lay,
      n = (R.props?.length || 0) + R.props.filter(p => p.gone).length * 1000;
    if (R[key]?.n === n) return R[key];
    const nx = Math.max(1, Math.ceil((R.x1 - R.x0) / G)),
      nz = Math.max(1, Math.ceil((R.z1 - R.z0) / G)),
      c = new Uint8Array(nx * nz),
      up = new Float32Array(nx * nz),
      O = occluders(R),
      rad = lay === 2 ? 0.24 : R.wid < 3 ? 0.34 : R.wid < 5 ? 0.7 : 1.05;
    for (let j = 0; j < nz; j++)
      for (let i = 0; i < nx; i++) {
        const x = R.x0 + (i + 0.5) * G,
          z = R.z0 + (j + 0.5) * G,
          k = j * nx + i;
        if (!inside(R, x, z, rad)) {
          c[k] = 1;
          continue;
        }
        const f = floorY(R, x, z),
          h = ceilY(R, x, z),
          a = lay === 1 ? h - C(R) - 0.5 : lay ? f + 0.95 : f + C(R) - 0.3,
          b = lay === 1 ? h : lay ? f + 1.55 : f + C(R) + 0.5;
        for (const o of O) {
          if (o[7] < a || o[6] > b) continue;
          const px = x - o[0],
            pz = z - o[1],
            q = Math.hypot(
              Math.max(0, Math.abs(px * o[2] - pz * o[3]) - o[4]),
              Math.max(0, Math.abs(px * o[3] + pz * o[2]) - o[5]),
            );
          if (q < (lay === 2 ? 0.2 : 0.5)) {
            if (lay === 0 && h - o[7] > 1.1 && o[6] < f + 0.9) {
              if (c[k] !== 1) c[k] = 2;
              up[k] = Math.max(up[k], o[7] + 0.5);
            } else c[k] = 1;
          }
        }
      }
    return (R[key] = { n, nx, nz, c, up });
  }
  const cellOf = (R, g, x, z) =>
      clamp(Math.floor((z - R.z0) / G), 0, g.nz - 1) * g.nx + clamp(Math.floor((x - R.x0) / G), 0, g.nx - 1),
    spot = (R, g, k) => [R.x0 + ((k % g.nx) + 0.5) * G, R.z0 + (((k / g.nx) | 0) + 0.5) * G];
  function near(R, g, x, z, m = 3) {
    const k = cellOf(R, g, x, z);
    if (g.c[k] !== 1) return k;
    let b = -1;
    for (let q = 0; q < g.c.length; q++)
      if (g.c[q] !== 1) {
        const [a, c] = spot(R, g, q),
          d = Math.hypot(a - x, c - z);
        if (d < m) {
          m = d;
          b = q;
        }
      }
    return b;
  }
  function clear(R, g, x, z, X1, Z1) {
    const n = Math.ceil(Math.hypot(X1 - x, Z1 - z) / 0.2);
    for (let i = 1; i < n; i++) if (g.c[cellOf(R, g, lerp(x, X1, i / n), lerp(z, Z1, i / n))]) return false;
    return true;
  }
  function across(R, lay, x, z, X1, Z1) {
    // one room, one surface: corners to turn at, or nothing if it can't be done
    const g = floorMap(R, lay);
    if (clear(R, g, x, z, X1, Z1))
      return [
        [x, z],
        [X1, Z1],
      ];
    const a = near(R, g, x, z),
      b = near(R, g, X1, Z1);
    if (a < 0 || b < 0) return null;
    const cost = new Float32Array(g.c.length).fill(1e9),
      from = new Int32Array(g.c.length).fill(-1),
      Q = [[0, a]],
      [bx, bz] = spot(R, g, b);
    cost[a] = 0;
    const push = e => {
        let i = Q.push(e) - 1;
        while (i) {
          const p = (i - 1) >> 1;
          if (Q[p][0] <= Q[i][0]) break;
          [Q[p], Q[i]] = [Q[i], Q[p]];
          i = p;
        }
      },
      pop = () => {
        const r = Q[0],
          l = Q.pop();
        if (Q.length) {
          Q[0] = l;
          let i = 0;
          for (;;) {
            let m = i;
            for (const c of [2 * i + 1, 2 * i + 2]) if (c < Q.length && Q[c][0] < Q[m][0]) m = c;
            if (m === i) break;
            [Q[m], Q[i]] = [Q[i], Q[m]];
            i = m;
          }
        }
        return r;
      };
    while (Q.length) {
      const k = pop()[1];
      if (k === b) break;
      const i = k % g.nx,
        j = (k / g.nx) | 0;
      for (let q = -1; q < 2; q++)
        for (let p = -1; p < 2; p++) {
          const I = i + p,
            J = j + q;
          if ((!p && !q) || I < 0 || J < 0 || I >= g.nx || J >= g.nz) continue;
          const m = J * g.nx + I;
          if (g.c[m] === 1 || (p && q && (g.c[j * g.nx + I] === 1 || g.c[J * g.nx + i] === 1))) continue;
          const w = cost[k] + (p && q ? 1.414 : 1) * (g.c[m] === 2 ? 3 : 1);
          if (w < cost[m] - 1e-4) {
            cost[m] = w;
            from[m] = k;
            const [cx, cz] = spot(R, g, m);
            push([w + Math.hypot(cx - bx, cz - bz) / G, m]);
          }
        }
    }
    if (a !== b && from[b] < 0) return null;
    const L = [[X1, Z1]];
    for (let k = b; k >= 0; k = from[k]) {
      L.unshift(spot(R, g, k));
      if (k === a) break;
    }
    L.unshift([x, z]);
    const o = [L[0]];
    let i = 0;
    while (i < L.length - 1) {
      let k = L.length - 1;
      while (k > i + 1 && !clear(R, g, ...L[i], ...L[k])) k--;
      o.push(L[k]);
      i = k;
    }
    return o;
  }
  const pt = (R, x, y, z, nx, ny, nz, q = 0) => ({ R, x, y, z, nx, ny, nz, q }),
    stand = (R, x, z, lay) => {
      if (lay) return pt(R, x, ceilY(R, x, z) - C(R), z, 0, -1, 0);
      const g = floorMap(R, 0),
        k = cellOf(R, g, x, z),
        f = floorY(R, x, z);
      return pt(R, x, clamp(Math.max(f + C(R), g.up[k]), f + 0.5, Math.max(f + 0.5, ceilY(R, x, z) - 0.5)), z, 0, 1, 0);
    };
  function wallIn(R, x, z, X1, Z1) {
    // a piece of wall with nothing on it, to go up or down by
    const f = floorMap(R, 0),
      c = floorMap(R, 1),
      d = C(R);
    let b = null,
      m = 1e9;
    for (const e of R.edges) {
      if (e.len < 2.6) continue;
      for (let s = 1.3; s <= e.len - 1.3; s += 0.7) {
        if (e.opens.some(o => s > o.s0 - 0.9 && s < o.s1 + 0.9)) continue;
        const a = e.ax + e.ux * s + e.nx * d,
          q = e.az + e.uz * s + e.nz * d;
        if (!inside(R, a, q, 0.5) || f.c[cellOf(R, f, a, q)] || c.c[cellOf(R, c, a, q)]) continue;
        const w = Math.hypot(a - x, q - z) + Math.hypot(a - X1, q - Z1);
        if (w < m) {
          m = w;
          b = { x: a, z: q, e };
        }
      }
    }
    return b;
  }
  function web(R, x, z, squeeze, far = 90) {
    const f = new Map([[R.id, { R, d: 0, x, z, via: null, from: null }]]),
      Q = [f.get(R.id)];
    while (Q.length && f.size < 90) {
      let b = 0;
      for (let i = 1; i < Q.length; i++) if (Q[i].d < Q[b].d) b = i;
      const n = Q.splice(b, 1)[0];
      if (n.done) continue;
      n.done = 1;
      for (const o of n.R.opens) {
        if (!door(o) || (!easy(o) && !squeeze)) continue;
        const N = W.beside(n.R, o);
        if (!may(N) || !X.loaded.has(N.id) || Math.abs(N.base - n.R.base) > 1.2) continue;
        const d = n.d + Math.hypot(o.x - n.x, o.z - n.z) + (easy(o) ? 1 : 14) + (big(N) ? 0 : 6);
        if (d > far) continue;
        const h = f.get(N.id);
        if (h && h.d <= d) continue;
        const m = { R: N, d, x: o.x, z: o.z, via: o, from: n.R.id };
        f.set(N.id, m);
        Q.push(m);
      }
    }
    return f;
  }
  function through(A1, B, o) {
    const e = wallOf(A1, o),
      f = wallOf(B, o);
    if (!e || !f) return null;
    const wide = easy(o),
      y = o.yf + (wide ? Math.min(C(A1), C(B), o.h - 0.6) : Math.min(0.86, o.h * 0.46)),
      at = (n, d, q, h = y, tightly = 1) =>
        pt(q < 2 ? A1 : B, o.x + n.nx * d, h, o.z + n.nz * d, 0, 1, 0, wide ? 0 : tightly);
    if (wide) return [at(e, 1.2, 0), at(e, 0, 0), at(f, 1.2, 2)];
    return [
      at(e, 1.5, 0, lerp(y, o.yf + C(A1), 0.6), 0),
      at(e, 0.8, 0),
      at(e, 0, 0),
      at(f, 0.8, 2),
      at(f, 1.5, 2, lerp(y, o.yf + C(B), 0.6), 0),
    ];
  }
  function lay(list) {
    const raw = [];
    for (let i = 0; i < list.length - 1; i++) {
      const a = list[i],
        b = list[i + 1],
        n = Math.max(1, Math.round(Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) / DS));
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
            Math.min(a.q, b.q),
          ),
        );
      }
    }
    raw.push(list[list.length - 1]);
    return raw.map((q, i) => {
      const r = Math.min(q.q ? 2 : 6, i, raw.length - 1 - i),
        o = { ...q };
      let w = 0;
      const a = [0, 0, 0],
        n = [0, 0, 0];
      for (let k = -r; k <= r; k++) {
        const p = raw[i + k],
          m = r + 1 - Math.abs(k);
        w += m;
        a[0] += p.x * m;
        a[1] += p.y * m;
        a[2] += p.z * m;
        n[0] += p.nx * m;
        n[1] += p.ny * m;
        n[2] += p.nz * m;
      }
      [o.x, o.y, o.z] = a.map(c => c / w);
      [o.nx, o.ny, o.nz] = unit(len(n) < 0.05 ? [0, 1, 0] : n);
      return o;
    });
  }
  const end = () => Math.max(0, (pth.length - 1) * DS);
  function at(s) {
    if (pth.length < 2) return pth[0] || pt(P.R, 0, 0, 0, 0, 1, 0);
    if (s < 0) {
      const a = pth[0],
        b = pth[Math.min(3, pth.length - 1)],
        l = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) || 1,
        k = s / l;
      return { ...a, x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: a.z + (b.z - a.z) * k };
    }
    const f = clamp(s / DS, 0, pth.length - 1),
      i = Math.min(pth.length - 2, f | 0),
      u = f - i,
      a = pth[i],
      b = pth[i + 1];
    const o = pt(u < 0.5 ? a.R : b.R, 0, 0, 0, 0, 0, 0, a.q);
    for (const c of ['x', 'y', 'z', 'nx', 'ny', 'nz']) o[c] = lerp(a[c], b[c], u);
    return o;
  }
  function go(Rg, gx, gz, over, squeeze) {
    // rooms in order, and up or down a wall where it has to change
    let i = Math.min(pth.length - 1, Math.ceil(S / DS) + 2);
    while (i < pth.length - 1 && pth[i].q) i++;
    while (i < pth.length - 1 && Math.abs(pth[i].ny) < 0.9) i++;
    const a = pth[i];
    if (!a || a.q) return false;
    let A1 = a.R,
      x = a.x,
      z = a.z,
      l = a.ny < 0 ? 1 : 0;
    const f = web(A1, x, z, squeeze);
    if (!f.has(Rg.id)) return false;
    const hops = [];
    for (let k = f.get(Rg.id); k && k.via; k = f.get(k.from)) hops.unshift(k);
    const L = [a];
    const run = (R, X1, Z1, w) => {
      if (l !== w) {
        const u = wallIn(R, x, z, X1, Z1);
        if (!u) return false;
        const c = across(R, l, x, z, u.x, u.z);
        if (!c) return false;
        for (const q of c.slice(1)) L.push(stand(R, ...q, l));
        const lo = floorY(R, u.x, u.z) + C(R),
          hi = ceilY(R, u.x, u.z) - C(R);
        if (hi > lo + 0.4) {
          const a = l ? hi - 0.2 : lo + 0.2,
            b = l ? lo + 0.2 : hi - 0.2;
          L.push(pt(R, u.x, a, u.z, u.e.nx, 0, u.e.nz), pt(R, u.x, b, u.z, u.e.nx, 0, u.e.nz));
        }
        x = u.x;
        z = u.z;
        l = w;
        L.push(stand(R, x, z, l));
      }
      const c = across(R, l, x, z, X1, Z1);
      if (!c) return false;
      for (const q of c.slice(1)) L.push(stand(R, ...q, l));
      x = X1;
      z = Z1;
      return true;
    };
    for (const h of hops) {
      const T = through(A1, h.R, h.via);
      if (!T || !run(A1, T[0].x, T[0].z, 0)) return false;
      L.pop();
      L.push(...T);
      A1 = h.R;
      x = T[T.length - 1].x;
      z = T[T.length - 1].z;
    }
    if (!run(A1, gx, gz, over && A1.h > 4 ? 1 : 0) && !run(A1, gx, gz, l)) return false;
    const n = lay(L);
    if (n.length < 2) return false;
    pth.length = i;
    pth.push(...n);
    return true;
  }
  const somewhere = R => {
    const g = floorMap(R, 1),
      f = floorMap(R, 0);
    let b = null,
      m = 9;
    for (let i = 0; i < 14; i++) {
      const k = (Math.random() * g.c.length) | 0;
      if (g.c[k] || f.c[k]) continue;
      const [x, z] = spot(R, g, k),
        w = X.glow(R, x, z) + Math.random() * 0.6;
      if (w < m) {
        m = w;
        b = [x, z];
      }
    }
    return b;
  };
  // ---- what it knows
  const safe = R => !R || R.camp || R.way || R.lab,
    heardAt = q => (q === P ? X.noise() : loudness(q)),
    FOOD = new Set([3, 4, 5, 7, 8, 9, 10, 13]);
  function around() {
    const L = [],
      add2 = (q, kind, n) => {
        if (!safe(q.R)) L.push({ q, kind, n, d: hp ? Math.hypot(q.x - hp[0], q.y + 1 - hp[1], q.z - hp[2]) : 99 });
      };
    if (P.alive && !P.hid && !P.lift && !P.grab) add2(P, 0, heardAt(P));
    for (const q of X.net().ps.values()) if (q.alive && !q.hid && !q.rest) add2(q, 1, heardAt(q));
    for (const e of X.ents)
      if (!e.dead && !e.pl && !e.lifted && !e.on && !e.climb && FOOD.has(e.kind)) add2(e, 2, e.sp > 0.2 ? 3 : 0);
    return L;
  }
  const chest = q => [q.x, q.y + (q === P ? P.eye * 0.8 : q.kind === undefined ? (q.eye || 1.6) * 0.8 : 1.15), q.z];
  const sees = c => {
    if (c.d > 58 || !hp) return false;
    const h = chest(c.q),
      k = unit(sub(h, hp));
    return dot(k, unit([hd[0], hd[1] * 0.4, hd[2]])) > 0.5 && X.los(self.hR || self.R, ...hp, ...h);
  }; // a hundred and twenty degrees, and the dark is no trouble to it at all
  // ---- the hands
  const gapOf = o => {
    const y0 = Math.max(o.y0, o.pass ? o.yf : -1e9),
      h = o.y1 - y0;
    return !o.glass && !X.shut(o) && h > 0.34 && o.hw > 0.17 && !o.stair
      ? clamp(y0 + 1.2, y0 + Math.min(0.3, h * 0.5), o.y1 - Math.min(0.25, h * 0.5))
      : null;
  }; // any hole that is not a shut door
  function airway(R, x, z, far) {
    const f = new Map([[R.id, { R, d: 0, x, z, via: null }]]),
      Q = [f.get(R.id)];
    while (Q.length && f.size < 80) {
      let b = 0;
      for (let i = 1; i < Q.length; i++) if (Q[i].d < Q[b].d) b = i;
      const n = Q.splice(b, 1)[0];
      if (n.done) continue;
      n.done = 1;
      for (const o of n.R.opens) {
        const y = gapOf(o);
        if (y === null) continue;
        const N = W.beside(n.R, o);
        if (safe(N) || !X.loaded.has(N.id)) continue;
        const d = n.d + Math.hypot(o.x - n.x, o.z - n.z) + 0.3;
        if (d > far) continue;
        const h = f.get(N.id);
        if (h && h.d <= d) continue;
        const m = { R: N, d, x: o.x, z: o.z, y, via: o, from: n.R.id };
        f.set(N.id, m);
        Q.push(m);
      }
    }
    return f;
  }
  function wayTo(R, x, y, z, Rg, gx, gy, gz, far, i = 0) {
    const f = airway(R, x, z, far);
    if (!f.has(Rg.id)) return null;
    const H = [];
    for (let k = f.get(Rg.id); k && k.via; k = f.get(k.from)) H.unshift(k);
    const out = [];
    let A1 = R,
      d = 0;
    const leg = (N, X1, Y1, Z1) => {
      const c = across(A1, 2, x, z, X1, Z1);
      if (!c) return false;
      const L = c.slice(1).map((q, k) => Math.hypot(q[0] - c[k][0], q[1] - c[k][1])),
        T = L.reduce((a, b) => a + b, 0) || 1;
      let s = 0;
      c.slice(1).forEach((q, k) => {
        s += L[k];
        const last = k === L.length - 1,
          hi = last ? Y1 : Math.max(floorY(A1, ...q) + 1.25, lerp(y, Y1, s / T));
        out.push({ R: last ? N : A1, x: q[0], y: Math.min(hi, ceilY(A1, ...q) - 0.15), z: q[1] });
      });
      d += T;
      x = X1;
      y = Y1;
      z = Z1;
      return true;
    };
    for (const h of H) {
      const w = Math.min(0.45, h.via.hw - 0.16) * ((i % 2) - 0.5) * (i < 2 ? 1 : 0.4),
        e = wallOf(A1, h.via) || h.via;
      if (!leg(h.R, h.x + (e.ux || 0) * w, h.y + (i > 1 ? -0.08 : 0.06), h.z + (e.uz || 0) * w)) return null;
      A1 = h.R;
    }
    if (!leg(Rg, gx, gy, gz)) return null;
    return { L: out, d: d };
  }
  const mouth = () => (hp ? add(add(hp, hd, 0.3), [0, 1, 0], -0.17) : [0, 0, 0]);
  function tip(h) {
    let L = h.L,
      p = h.pts[0] || mouth(),
      i = 1;
    for (; i < h.pts.length; i++) {
      const q = h.pts[i],
        d = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]);
      if (d >= L) return { p: mix(p, q, L / (d || 1)), i, d: unit(sub(q, p)) };
      L -= d;
      p = q;
    }
    const n = h.pts.length;
    return { p, i: n, d: n > 1 ? unit(sub(h.pts[n - 1], h.pts[n - 2])) : hd };
  }
  const long = p => {
    let d = 0;
    for (let i = 1; i < p.length; i++)
      d += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1], p[i][2] - p[i - 1][2]);
    return d;
  };
  function send(h, R, x, y, z) {
    const g = floorMap(R, 2),
      k = near(R, g, x, z, 2);
    if (k < 0) return false;
    if (g.c[cellOf(R, g, x, z)]) [x, z] = spot(R, g, k);
    const w = wayTo(h.R, h.x, h.y, h.z, R, x, clamp(y, floorY(R, x, z) + 0.25, ceilY(R, x, z) - 0.2), z, ARM + 4, h.i);
    if (!w) return false;
    h.todo = w.L;
    return true;
  }
  function extend(h, m) {
    // along the way it has been given. The arm stays wherever the hand has been
    while (m > 1e-4 && h.todo.length) {
      const q = h.todo[0],
        d = Math.hypot(q.x - h.x, q.y - h.y, q.z - h.z);
      if (d < 0.02) {
        h.todo.shift();
        h.R = q.R;
        continue;
      }
      if (h.L >= ARM) return false;
      const s = Math.min(m, d, 0.22),
        k = s / d;
      h.x += (q.x - h.x) * k;
      h.y += (q.y - h.y) * k;
      h.z += (q.z - h.z) * k;
      h.L += s;
      m -= s;
      const l = h.pts[h.pts.length - 1],
        prev = h.pts[h.pts.length - 2] || l;
      if (Math.hypot(l[0] - prev[0], l[1] - prev[1], l[2] - prev[2]) < 0.2 && h.pts.length > 1)
        h.pts[h.pts.length - 1] = [h.x, h.y, h.z, h.R];
      else h.pts.push([h.x, h.y, h.z, h.R]);
      if (d - s < 0.02) {
        h.todo.shift();
        h.R = q.R;
        h.pts[h.pts.length - 1][3] = q.R;
      }
      for (let i = 1; i < h.pts.length - 8; i++) {
        const p = h.pts[i];
        if (p[3] === h.R && Math.hypot(p[0] - h.x, p[1] - h.y, p[2] - h.z) < 0.3) {
          h.pts.length = i + 1;
          h.pts.push([h.x, h.y, h.z, h.R]);
          h.L = long(h.pts);
          break;
        }
      }
    }
    return true;
  } // it never needs to have gone round in a circle
  function pull(h, m) {
    h.L = Math.max(0, h.L - m);
    const t = tip(h);
    [h.x, h.y, h.z] = t.p;
    if (t.i < h.pts.length) {
      h.R = h.pts[Math.max(0, t.i - 1)][3] || h.R;
      h.pts.length = t.i + 1;
      h.pts[t.i] = [...t.p, h.pts[t.i][3]];
    }
  }
  function out() {
    const m = mouth();
    for (const h of hands) {
      h.on = 1;
      h.st = 'go';
      h.pts = [
        [...m, self.hR || self.R],
        [...m, self.hR || self.R],
      ];
      h.L = 0;
      h.R = self.hR || self.R;
      [h.x, h.y, h.z] = m;
      h.todo = [];
      h.t = -h.i * 0.22;
      h.n = 0;
      h.next = 0;
      h.rig.pain = 0;
      h.open = 0.4;
    }
    st = 'reach';
    t = 0;
    X.note('the reach sends its hands');
  }
  const back = why => {
    if (got) {
      if (got.kind === 0 && P.lift === self) {
        P.lift = null;
        X.done = 0;
        X.say('It let go of you.', 3200);
      }
      if (got.kind === 2) got.q.lifted = 0;
      got = null;
    }
    for (const h of hands)
      if (h.on) {
        h.st = 'back';
        h.todo = [];
      }
    if (why) X.note('hands go back: ' + why);
  };
  function gateAt(o, R, N) {
    const e = wallOf(R, o);
    if (!e) return null;
    const y0 = Math.max(o.y0, o.pass ? o.yf : -1e9),
      h = o.y1 - y0,
      fits = o.hw > 0.37 && h > 0.8,
      my = clamp(y0 + h * 0.58, y0 + 0.42, o.y1 - 0.34);
    return {
      o,
      R,
      N,
      fits,
      k: clamp(Math.min(o.hw / 0.37, h / 0.74), 0.9, 1.95),
      at: [o.x - e.nx * (fits ? 0.85 : -0.5), my, o.z - e.nz * (fits ? 0.85 : -0.5)],
      mid: [o.x, my, o.z],
      n: [e.nx, 0, e.nz],
      r: Math.min(o.hw * 0.86, h * 0.42),
    };
  }
  // the opening it would have to put its face through to look into where you are, and where it would stand to do it
  function doorway(c, squeezeless) {
    const f = airway(c.R, c.x, c.z, 40);
    let b = null,
      m = 1e9;
    for (const n of f.values()) {
      if (!n.via || !big(n.R) || !squeezeless.has(n.R.id)) continue;
      const w = n.d + squeezeless.get(n.R.id).d * 0.25;
      if (w < m) {
        m = w;
        b = n;
      }
    }
    if (!b) return null;
    const o = b.via,
      N = f.get(b.from).R,
      e = wallOf(b.R, o);
    if (!e) return null;
    const g = floorMap(b.R, 0),
      k = near(b.R, g, o.x + e.nx * 2.3, o.z + e.nz * 2.3, 3);
    if (k < 0) return null;
    const [x, z] = spot(b.R, g, k);
    return { ...gateAt(o, b.R, N), x, z };
  }
  const reachable = c => {
    const m = mouth(),
      h = chest(c.q || c),
      w = wayTo(self.hR || self.R, ...m, c.q ? c.q.R : c.R, ...h, ARM);
    return w && w.d < ARM - 3 ? w.d : 0;
  };
  function feelFor(h, dt) {
    // a hand knows only what is right in front of it
    for (const c of around()) {
      const p = chest(c.q),
        d = Math.hypot(p[0] - h.x, p[1] - h.y, p[2] - h.z);
      if (d > 2.4 || (d > 1.1 && c.n < 1.5) || !X.los(h.R, h.x, h.y, h.z, ...p)) continue;
      return c;
    }
    return null;
  }
  function work(dt) {
    // all four of them
    let busy = 0,
      found = null;
    for (const h of hands) {
      h.t += dt;
      h.rig.pain = Math.max(0, h.rig.pain - dt);
      if (!h.on || h.t < 0) {
        if (h.on) busy++;
        continue;
      }
      busy++;
      const a0 = [h.x, h.y, h.z];
      if (h.st !== 'back')
        for (let k = 1; k < h.pts.length; k++)
          if (h.pts[k][3] !== h.pts[k - 1][3]) {
            const o = h.pts[k][3]?.opens?.find(o => o.leaf && X.shut(o) && W.other(h.pts[k][3], o) === h.pts[k - 1][3]);
            if (o) {
              back('a door shut on it');
              break;
            }
          }
      if (h.st === 'go') {
        const c = feelFor(h, dt);
        if (c && !got) found = { c, h };
        if ((h.next -= dt) < 0) {
          h.next = 0.45 + h.i * 0.07;
          const T = clue;
          if (T && h.n < 1) {
            const far = 1 + h.i * 0.35,
              a = h.i * 1.57 + T.a;
            let ok = 0;
            for (const r of [T.hot ? 0 : far, 0])
              if (send(h, T.R, T.x + Math.sin(a) * r, T.y, T.z + Math.cos(a) * r)) {
                ok = 1;
                break;
              }
            if (!ok && !h.todo.length) h.n = 1;
          }
        }
        const more = extend(h, FLY * dt * T1(h));
        if (!more) {
          if ((h.stuck = (h.stuck || 0) + dt) > 1.2) h.st = 'back';
        } else h.stuck = 0;
        if (!h.todo.length && h.t > 0.5) {
          h.n++;
          if (h.n > 7 || h.t > 26) {
            h.st = 'back';
          } else if (h.n > 0) {
            h.lull = (h.lull || 0) + dt;
            if (h.lull > 0.15 + speck(h.n, h.i) * 0.35) {
              h.lull = 0;
              const O = [
                  h.R,
                  ...h.R.opens
                    .filter(o => gapOf(o) !== null)
                    .map(o => W.other(h.R, o))
                    .filter(R => R && !safe(R) && X.loaded.has(R.id)),
                ],
                R = Math.random() < 0.6 || O.length < 2 ? h.R : O[(1 + Math.random() * (O.length - 1)) | 0],
                x = clamp(h.x + (Math.random() - 0.5) * 9, R.x0 + 0.4, R.x1 - 0.4),
                z = clamp(h.z + (Math.random() - 0.5) * 9, R.z0 + 0.4, R.z1 - 0.4);
              if (inside(R, x, z, 0.3)) send(h, R, x, floorY(R, x, z) + 0.3 + Math.random() * 1.3, z);
              X.pat(h, 0.5);
            } else h.n--;
          }
        }
      } else if (h.st === 'back') {
        pull(h, FLY * dt * 1.15);
        if (h.L <= 0.02) {
          h.on = 0;
          h.st = 'in';
        }
      } else if (h.st === 'hold') pull(h, 0);
      h.rig.yaw = Math.atan2(h.x - a0[0], h.z - a0[2]);
      h.sp = Math.hypot(h.x - a0[0], h.y - a0[1], h.z - a0[2]) / Math.max(dt, 0.001);
    }
    if (found) {
      const { c, h } = found,
        p = chest(c.q),
        d = Math.hypot(p[0] - h.x, p[1] - h.y, p[2] - h.z);
      if (!clue?.hot) X.note('a hand found ' + (c.kind === 2 ? X.NAME[c.q.kind] : 'somebody'));
      clue = { R: c.q.R, x: c.q.x, y: p[1], z: c.q.z, a: 0, hot: 1, t: 0 };
      for (const o of hands)
        if (o.on && o.st === 'go') {
          o.n = 0;
          o.next = Math.min(o.next, 0.1);
        }
      /* the others come */ if (d < 0.62 && !(c.kind === 1 && c.q.hid)) catch1(c, h);
    }
    if (got) {
      const h = hands[got.h],
        q = got.q;
      got.t += dt;
      const lost =
        got.kind === 0
          ? !P.alive || P.lift !== self
          : got.kind === 1
            ? !X.net().ps.has(q.id) || (!q.alive && got.t > 1)
            : q.dead || !X.ents.includes(q);
      if (lost) back('it lost hold');
      else {
        if (got.t > 0.45 && h.L > 0.7) pull(h, HAUL * dt * (0.75 + 0.5 * Math.abs(Math.sin(got.t * 3.1))));
        hang(h, q, got.kind, dt);
        for (const o of hands)
          if (o !== h && o.on && o.st !== 'back') {
            const near1 = Math.hypot(o.x - h.x, o.y - h.y, o.z - h.z) < 1.4;
            if (near1 || o.L < 1) {
              o.st = 'back';
            }
          }
        if (h.L <= 0.72 && got.t > 2.6) {
          bite += dt;
          if (bite > (got.kind === 1 ? 2 : 1.15)) eat(q, got.kind); /* somebody else's death is theirs to say */
        } else bite = 0;
      }
    }
    return busy;
  }
  const T1 = h => 0.85 + 0.3 * Math.abs(Math.sin(h.t * 2.4 + h.i)); // reaching, not flying
  function catch1(c, h) {
    got = { q: c.q, kind: c.kind, h: h.i, t: 0 };
    h.st = 'hold';
    h.todo = [];
    bite = 0;
    trailT = [];
    X.A.cloth();
    if (c.kind === 0) seize();
    else if (c.kind === 2) {
      c.q.lifted = 1;
      X.cry(c.q);
    }
    X.note('the reach has ' + (c.kind === 2 ? X.NAME[c.q.kind] : 'somebody'));
  }
  const seize = () => {
    P.lift = self;
    P.lt = 0;
    X.done = 1;
    P.air = 0;
    X.sting(1);
    X.A.hit(1);
    X.A.cloth();
    X.kc.jolt = 1;
    if (X.cam()) X.lower();
    X.note('the reach has you');
  };
  // Whatever it has goes limp, and is pulled feet first over exactly the ground the hand came by. Nothing it could get a hand through is too small to get you through
  function trail(h, q) {
    const T = trailT;
    if (!T.length) {
      const f = q.y + 0.3;
      T.push([h.x, h.y, h.z, h.R], [lerp(h.x, q.x, 0.6) + 0.05, Math.max(f, h.y - 0.5), lerp(h.z, q.z, 0.6), q.R]);
    }
    if (Math.hypot(T[0][0] - h.x, T[0][1] - h.y, T[0][2] - h.z) > 0.07) {
      T.unshift([h.x, h.y, h.z, h.R]);
      if (T.length > 60) T.pop();
    }
    return T;
  }
  function behind(h, d) {
    let p = [h.x, h.y, h.z, h.R];
    for (const q of trailT) {
      const l = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]);
      if (l >= d) return [...mix(p, q, d / (l || 1)), d / l > 0.5 ? q[3] : p[3]];
      d -= l;
      p = q;
    }
    return p;
  }
  const low = (p, lift) => {
    const R = p[3];
    let w = 0;
    for (const o of R.opens) {
      const y0 = Math.max(o.y0, o.pass ? o.yf : -1e9);
      if (y0 < floorY(R, clamp(p[0], R.x0, R.x1), clamp(p[2], R.z0, R.z1)) + 0.3) continue;
      w = Math.max(w, 1 - sst(0.35, 1.1, Math.hypot(p[0] - o.x, p[2] - o.z)));
    }
    const f = inside(R, p[0], p[2], -0.3) ? floorY(R, p[0], p[2]) + lift : p[1] - 0.3;
    return lerp(Math.min(f, p[1]), p[1], w);
  }; // along the floor, except where there is a sill to go over
  function hang(h, q, kind, dt) {
    if (!q) return;
    trail(h, q);
    const close = sst(2.4, 0.8, h.L),
      grip = [h.x, h.y, h.z];
    if (q !== P) {
      const e = kind === 1 ? q.e : q;
      if (!e?.rig) return;
      const B = [1.05, 1.25, 1.5, 1.7, 1.85].map(d => {
        const p = behind(h, d);
        p[1] = lerp(low(p, 0.16), Math.max(low(p, 0.1), h.y - d * 0.8), close);
        return p;
      });
      X.drag(e, grip, B, dt);
      return;
    }
    const p = behind(h, 1.0),
      y = lerp(low(p, 0.3), Math.max(low(p, 0.2), h.y - 0.55), close),
      l = (P.lt += dt);
    if (!P.ly || Math.abs(P.ly - y) > 2) P.ly = P.y + P.eye;
    P.ly += (y - P.ly) * Math.min(1, dt * (l < 0.7 ? 7 : 9));
    const X0 = P.x,
      Z0 = P.z,
      k = Math.min(1, dt * 9);
    P.x += (p[0] - P.x) * k;
    P.z += (p[2] - P.z) * k;
    P.R = p[3];
    P.crouch = 1;
    P.eye = 0.42;
    P.y = P.sy = P.ly - P.eye;
    P.vx = P.vy = P.vz = 0;
    const sp = Math.hypot(P.x - X0, P.z - Z0) / Math.max(dt, 0.001);
    P.tum = (P.tum || 0) + sp * dt; // a head being dragged turns over with the ground it goes over
    const m = sub(mouth(), [P.x, P.ly, P.z]),
      to = close > 0.25 ? m : sub(grip, [P.x, P.ly, P.z]),
      a = Math.atan2(-to[0], -to[2]) + (1 - close) * 0.55 * Math.sin(P.tum * 1.9),
      w = Math.atan2(Math.sin(a - P.yaw), Math.cos(a - P.yaw));
    P.yaw += w * Math.min(1, dt * (close > 0.25 ? 5 : 3));
    P.pitch +=
      (clamp(
        close > 0.25 ? Math.atan2(m[1], Math.hypot(m[0], m[2]) || 0.2) : 0.22 + 0.3 * Math.sin(P.tum * 2.7),
        -1.2,
        1.35,
      ) -
        P.pitch) *
      Math.min(1, dt * 4.5);
    P.roll =
      (P.roll || 0) +
      ((close > 0.25 ? 0.35 : 0.75 * Math.sin(P.tum * 1.3 + 1) + 0.25 * Math.sin(P.tum * 3.1)) - (P.roll || 0)) *
        Math.min(1, dt * 4);
    if ((P.lb = (P.lb || 0) - dt) < 0) {
      P.lb = 0.35 + Math.random() * 0.45;
      X.A.cloth();
      if (Math.random() < 0.3 && sp > 0.5) {
        X.A.hit(0.35);
        X.kc.jolt = 0.5;
      }
    }
    P.hurt = Math.max(P.hurt, Math.min(0.55, l * 0.06));
  }
  // anything standing in front of its mouth is bitten, once a second. Every game does this for its own player, whoever is running the animal
  const reached = c => {
    const m = mouth(),
      h = chest(c.q),
      d = sub(h, m),
      l = len(d);
    return (
      l < 2 &&
      (l < 0.7 || dot(unit([d[0], 0, d[2]]), unit([hd[0], 0, hd[2]])) > 0.3) &&
      X.los(self.hR || self.R, ...hp, ...h)
    );
  };
  function snap1(dt) {
    jabT -= dt;
    if (!hp || dz > 0 || (got && hands[got.h].L < 1.2) || P.lift === self) {
      jab = 0;
      prey1 = null;
      return;
    }
    if (jab > 0) {
      const was = jab;
      jab -= dt;
      if (was > 0.2 && jab <= 0.2 && prey1) {
        const c = prey1,
          q = c.q;
        prey1 = null;
        X.gnash(X.hear(...mouth(), self.hR || self.R));
        if (!reached(c)) return X.note('the reach snapped at nothing');
        const h = chest(q),
          d = unit([h[0] - hp[0], 0, h[2] - hp[2]]);
        if (q === P) {
          X.note('the reach bit you');
          if (X.hurtNow(REACHER)) {
            X.A.wet(1.2);
            X.A.snap(1.2);
            X.die('held');
          } else X.struck(REACHER, d[0] * 0.5, d[2] * 0.5);
        } else if (q.kind !== undefined) {
          X.note('the reach bit ' + X.NAME[q.kind]);
          if (q.kind === PERSON || X.hurtIt(q, 50)) X.kill(q, self);
        }
      }
      return;
    }
    if (jabT > 0) return;
    let b = null;
    if (P.alive && !P.hid && !P.lift && !P.grab && !safe(P.R)) b = { q: P, kind: 0 };
    if (b && !reached(b)) b = null;
    if (!b && !netted)
      b =
        around()
          .filter(c => c.kind === 2 && c.d < 2.6)
          .find(reached) || null;
    if (b) {
      jab = 0.45;
      jabT = 1;
      prey1 = b;
    }
  }
  function eat(q, kind) {
    const m = mouth();
    gape = 0.25;
    jabT = 2.5;
    if (kind === 0) {
      X.A.wet(1.2);
      X.A.snap(1.2);
      P.lift = null;
      if (X.hurtNow(REACHER + 1)) X.die('held');
      else {
        const d = unit([hd[0], 0, hd[2]]);
        P.y = P.sy = floorY(P.R, P.x, P.z);
        X.struck(REACHER + 1, d[0], d[2]);
        X.say('It bit, and it dropped you. Run.', 3200);
        X.note('the reach dropped you');
      }
    } else {
      const a = X.hear(...m, self.R);
      if (a.d < 26) {
        X.gnash(a);
      }
      if (kind === 2) {
        q.lifted = 0;
        q.held = 0;
        X.kill(q, self);
        X.stain(m[0], floorY(self.R, m[0], m[2]), m[2], Math.random() * 6, 0.8, 3, self.R);
      }
    }
    X.note('the reach ate ' + (kind === 2 ? X.NAME[q.kind] : 'somebody'));
    got = null;
    bite = 0;
    for (const h of hands) if (h.on) h.st = 'back';
    cool = 25;
    clue = null;
  }
  // ---- its body
  function make() {
    shapes ||= build();
    const m = (g, n) => {
      const k = new THREE.InstancedMesh(g.clone(), M.mat, n);
      k.geometry.setAttribute('iA', new THREE.InstancedBufferAttribute(new Float32Array(n * 3).fill(0.03), 3));
      k.geometry.setAttribute(
        'iS',
        new THREE.InstancedBufferAttribute(
          Float32Array.from({ length: n }, (_, i) => speck(i, 3)),
          1,
        ),
      );
      k.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      k.frustumCulled = false;
      X.scene.add(k);
      return k;
    };
    M = { mat: X.mk(centiVS, centiFS, { uPain: { value: 0 } }) };
    M.mat.side = THREE.DoubleSide;
    /* the arms are open tubes */ const s = shapes;
    Object.assign(M, {
      up: m(s.up, LEGS),
      lo: m(s.lo, LEGS),
      bulk: m(hide(), 1),
      head: m(s.head, 1),
      jaw: m(s.jaw, 1),
      arm: m(s.arm, 4 * AN),
      palm: m(s.palm, 4),
      bone: m(s.bone, 4 * FINGER),
      end: m(s.end, 20),
    });
    M.body = [M.up, M.lo, M.bulk, M.head, M.jaw];
    M.bulk.setMatrixAt(0, new THREE.Matrix4());
    M.far = [M.arm, M.palm, M.bone, M.end];
    M.all = [...M.body, ...M.far];
    amb = [0.03, 0.03, 0.03];
    legs = Array.from({ length: LEGS }, () => ({ p: null, k: 1 }));
  }
  function unmake() {
    if (!M) return;
    scrap(X.scene, M);
    M = null;
  }
  const mt = new THREE.Matrix4(),
    basis = (x, y, z, sx, sy, sz, p) =>
      mt.set(
        x[0] * sx,
        y[0] * sy,
        z[0] * sz,
        p[0],
        x[1] * sx,
        y[1] * sy,
        z[1] * sz,
        p[1],
        x[2] * sx,
        y[2] * sy,
        z[2] * sz,
        p[2],
        0,
        0,
        0,
        1,
      );
  const bone = (m, i, a, b, th, ref, k = 1) => {
    const y = sub(b, a),
      l = len(y) || 1e-3,
      u = [y[0] / l, y[1] / l, y[2] / l];
    let x = cross(u, ref);
    if (len(x) < 0.05) x = cross(u, Math.abs(u[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]);
    x = unit(x);
    m.setMatrixAt(i, basis(x, u, cross(x, u), th, l * k, th, a));
    return cross(x, u);
  };
  function frame(s) {
    const p = at(s),
      a = at(s + 0.3),
      b = at(s - 0.3),
      n = [p.nx, p.ny, p.nz];
    let z = sub([a.x, a.y, a.z], [b.x, b.y, b.z]);
    if (len(z) < 0.05) z = [Math.sin(self.rig.yaw), 0, Math.cos(self.rig.yaw)];
    z = unit(z);
    const y = unit(add(n, z, -dot(n, z))),
      x = cross(y, z);
    return { p: [p.x, p.y, p.z], x, y, z, R: p.R, q: p.q };
  }
  const wallish = o => o.glass || X.shut(o); // it can't put a leg through a window
  const step = (R, a, d, l) => {
    const m = trace(W, R, a[0], a[1], a[2], d[0], d[1], d[2], l, wallish);
    return m
      ? { p: add(a, d, Math.max(0, hit.t - 0.02)), hit: 1, t: hit.t, R: hit.R }
      : { p: add(a, d, l), hit: 0, t: l, R: hit.R };
  };
  function put(F, hip, sd, fw, slim) {
    // where a foot goes: out until there is something to hold, then down onto what it is standing on
    const w = slim ? 0.3 : 2.15,
      out = unit(
        add(
          F.x.map(c => c * sd * (slim ? 0.35 : 1)),
          F.z,
          fw * (slim ? 2.2 : 0.8),
        ),
      ),
      a = step(F.R, hip, out, w + (slim ? 0.75 * Math.abs(fw) : 0.35 * Math.abs(fw)));
    if (a.hit && a.t > 0.9) return a.p;
    const b = step(
      a.R || F.R,
      add(a.p, out, -0.03),
      F.y.map(c => -c),
      3.8,
    );
    return b.hit ? b.p : add(a.p, F.y, -C(F.R));
  }
  function body(dt) {
    if (!M) make();
    const T0 = X.time(),
      F = frame(S),
      B = frame(S - 1.6),
      H = frame(S - 3.4),
      slim = F.q || B.q || H.q;
    tight += ((slim ? 1 : 0) - tight) * Math.min(1, dt * 2.5);
    let shown = [F, B, H].some(f => X.vis.has(f.R.id));
    // the head. It is always the right way up, whatever the rest of it is standing on
    const over = F.y[1] < -0.3,
      wall = Math.abs(F.y[1]) <= 0.3,
      base = add(F.p, F.z, 0.15),
      aim = unit(look),
      want = add(
        add(base, F.z, lerp(1.12, 1.05, tight)),
        [0, 1, 0],
        over ? -0.75 : lerp(0.34, -0.05, tight) + (wall ? -0.2 : 0),
      ),
      d0 = sub(want, base),
      l0 = len(d0),
      s0 = step(F.R, base, unit(d0), l0 + 0.48),
      w1 = s0.hit ? add(base, unit(d0), Math.max(0.15, s0.t - 0.5)) : want;
    self.hR = s0.R || F.R;
    if (!hp || Math.hypot(...sub(hp, w1)) > 2.5) hp = w1;
    else hp = mix(hp, w1, Math.min(1, dt * 3.2));
    hd = unit(mix(hd, aim, Math.min(1, dt * (sure ? 3.2 : 1.6))));
    if (len(hd) < 0.5) hd = aim;
    {
      pk += clamp((poke ? 1 : 0) - pk, -dt * 0.75, dt * 0.42);
      if (poke) lastP = poke;
      if (pk > 0.001 && lastP) {
        const u = sst(0, 1, pk),
          a = sst(0, 0.55, pk),
          b = sst(0.45, 1, pk),
          L0 = lastP,
          pre = add(L0.mid, L0.n, 0.75),
          tgt = add(mix(mix(hp, pre, a), L0.at, b), [Math.sin(T0 * 0.9) * 0.03, Math.sin(T0 * 0.7) * 0.03, 0]);
        hp = tgt;
        if (b > 0.75 && L0.fits) self.hR = L0.N;
        void u;
      }
      dz = Math.max(0, dz - dt);
      const rl = Math.min(1, dz * 3);
      if (rl) hp = hp.map((c, i) => c + (i === 1 ? 0.22 : -hd[i] * 0.3) * rl * dt * 5);
      /* its head goes up and back, and rolls */ const sway =
          Math.sin(T0 * 6.5) * 0.5 * rl + 0.05 * Math.sin(T0 * 0.8) + (clue ? 0.3 * Math.sin(T0 * 0.23) : 0.08),
        z = unit([hd[0], clamp(hd[1], -0.75, 0.75), hd[2]]),
        xu = unit(cross([0, 1, 0], z)),
        yu = cross(z, xu),
        x = add(
          xu.map(q => q * Math.cos(sway)),
          yu,
          Math.sin(sway),
        ),
        y = cross(z, x),
        hk = lerp(lerp(1.95, 1.12, tight), Math.min(1.95, lastP ? lastP.k : 1.95), sst(0.25, 0.7, pk));
      M.head.setMatrixAt(0, basis(x, y, z, hk, hk, hk, hp));
      if (jab > 0) {
        const a = jab > 0.2 ? -0.25 : 1,
          t = prey1 ? unit(sub(chest(prey1.q), hp)) : hd;
        if (jab > 0.2 || jab > 0.08) hp = add(hp, t, a * dt * (jab > 0.2 ? 1 : 5));
      }
      /* back a little, and then forward */ const open = rl
        ? 0.5 + 0.35 * Math.sin(T0 * 13)
        : jab > 0
          ? jab > 0.18
            ? 1.2
            : 0.02
          : got && bite > 0
            ? 1.15 - 0.9 * sst(0.75, 1.05, bite)
            : st === 'open' || st === 'reach' || (st === 'shut' && t < 1.2)
              ? st === 'shut'
                ? 0.1
                : 1.0 + 0.04 * Math.sin(T0 * 9)
              : 0.03 + 0.02 * Math.sin(T0 * 0.6);
      gape += (open - gape) * Math.min(1, dt * (jab > 0 || (got && bite > 0.75) ? 16 : 2.4));
      const c = Math.cos(gape),
        s = Math.sin(gape),
        y2 = y.map((k, i) => k * c + z[i] * s),
        z2 = z.map((k, i) => k * c - y[i] * s),
        pv = [0, 0.02, -0.16],
        p = hp.map(
          (k, i) => k + (y[i] * pv[1] + z[i] * pv[2] - y2[i] * pv[1] - z2[i] * pv[2] - y[i] * gape * 0.05) * hk,
        );
      M.jaw.setMatrixAt(0, basis(x, y2, z2, hk * 0.985, hk, hk * 0.985, p));
      // the bulk: from the tail, along the way it came, up into the back of the head
      const nb = add(add(hp, z, -0.62 * hk), y, -0.06 * hk),
        P0 = F.p,
        c1 = add(P0, F.z, 0.45),
        c2 = pk > 0.3 && lastP ? add(add(nb, lastP.n, 0.95), [0, 1, 0], 0.05) : add(nb, z, -0.4),
        Bz = u =>
          [0, 1, 2].map(
            i => (1 - u) ** 3 * P0[i] + 3 * (1 - u) ** 2 * u * c1[i] + 3 * (1 - u) * u * u * c2[i] + u ** 3 * nb[i],
          ),
        nn = 9,
        nt = RN - nn,
        nk = nn - HOOD.length,
        C1 = [],
        RR = [];
      for (let i = 0; i < nt; i++) {
        const u = i / (nt - 1),
          s = S - LONG * (1 - u),
          p = at(s),
          g = room(s, p);
        let f = FAT * fat(u);
        f *= 1 + 0.035 * Math.sin(T0 * 1.25 - u * 3);
        C1.push([p.x, p.y, p.z]);
        RR.push(Math.min(f, g));
        if (g < f) sqz[i] = 1;
        else sqz[i] = 0;
      }
      for (let i = 1; i <= nn; i++) {
        if (i > nk) {
          C1.push(add(hp, z, 0.56 * HOOD[i - nk - 1] * hk));
          RR.push(0.3 * hk);
          continue;
        }
        const u = i / nk;
        C1.push(Bz(u));
        RR.push(Math.min(lerp(RR[nt - 1], 0.39 * hk, sst(0, 1, u)), F.q ? 0.42 : 9));
        if (pk > 0.4 && lastP) {
          const q = C1[C1.length - 1],
            d = Math.abs((q[0] - lastP.o.x) * lastP.n[0] + (q[2] - lastP.o.z) * lastP.n[2]);
          RR[RR.length - 1] = Math.min(RR[RR.length - 1], lerp(lastP.r, 9, sst(0.35, 1.3, d)));
        }
      }
      {
        const g = M.bulk.geometry,
          pa = g.attributes.position.array,
          na = g.attributes.normal.array;
        let rx = F.x,
          ry;
        for (let i = 0; i < RN; i++) {
          const a = C1[Math.max(0, i - 1)],
            b = C1[Math.min(RN - 1, i + 1)],
            t = unit(sub(b, a));
          if (i === 0) {
            const n0 = at(S - LONG);
            rx = cross([n0.nx, n0.ny, n0.nz], t);
            if (len(rx) < 0.2) rx = F.x;
          }
          {
            let q = add(rx, t, -dot(rx, t));
            if (len(q) < 0.2)
              q = cross(
                Math.abs(t[1]) < 0.8 ? [0, 1, 0] : [Math.abs(t[0]) < 0.6 ? 1 : 0, 0, Math.abs(t[0]) < 0.6 ? 0 : 1],
                t,
              );
            rx = unit(q);
          }
          /* never nothing: the skin is hung on this, and with no width there is no body */ ry = cross(t, rx);
          const r0 = RR[i],
            slope = (RR[Math.min(RN - 1, i + 1)] - RR[Math.max(0, i - 1)]) / (len(sub(b, a)) || 1);
          const hood = i - (RN - HOOD.length),
            uu = i < nt ? i / (nt - 1) : 2;
          let sock = 0;
          for (const h of HIPS) sock = Math.max(sock, bell(uu - Math.min(1, 1 - h / LONG), 0.045));
          for (let j = 0; j < RS; j++) {
            const q = ((j + 0.5) / RS) * 6.2832,
              c = Math.cos(q),
              s = Math.sin(q);
            if (hood >= 0) {
              const zn = HOOD[hood],
                kk = Math.sqrt(1 - zn * zn) * [1.1, 1.08, 0.985][hood],
                [a1, b1, c0] = skull(c * kk, s * kk, zn),
                w = sst(0.05, -0.55, s),
                o = (i * RS + j) * 3;
              for (let k = 0; k < 3; k++) {
                const A1 = hp[k] + (x[k] * a1 + y[k] * b1 + z[k] * c0) * hk,
                  B1 = p[k] + (x[k] * a1 + y2[k] * b1 + z2[k] * c0) * hk;
                pa[o + k] = lerp(A1, B1, w);
                na[o + k] = x[k] * c + lerp(y[k], y2[k], w) * s - z[k] * 0.25;
              }
              continue;
            } // the skin of the neck goes over the skull, and under it is the jaw's
            const up1 = Math.max(0, s),
              rib =
                1 +
                0.055 * Math.sin(i * 2.1 + Math.abs(c) * 2.2) * Math.abs(c) * (i < nt ? 1 : 0.4) +
                0.17 * up1 ** 14 * (i % 2) * (i < nt + 3 ? 1 : 0) +
                0.15 * sock * sst(-0.45, 0.2, s) * Math.abs(c) ** 1.5 +
                0.03 * Math.sin(j * 2.4 + i * 0.7),
              rr = r0 * rib,
              o = (i * RS + j) * 3,
              sy = s < 0 ? 0.8 : 1;
            for (let k = 0; k < 3; k++) {
              pa[o + k] = C1[i][k] + (rx[k] * c + ry[k] * s * sy) * rr;
              na[o + k] = rx[k] * c + ry[k] * s - t[k] * slope;
            }
          }
        }
        for (let d = 0; d < 2; d++)
          for (let c0 = 0; c0 < 4; c0++)
            for (let w = 0; w < 3; w++) {
              const sd = d ? 1 : -1,
                a1 = sd * (0.86 + c0 * 0.2 + (w === 1 ? 0.2 * Math.min(1, gape) * (1 - c0 / 3) : 0)),
                l = lip(a1),
                kk = Math.sqrt(Math.max(0.05, 1 - l * l)) * (w === 1 ? 0.95 : 0.99),
                q = skull(Math.sin(a1) * kk, l, Math.cos(a1) * kk),
                o = (RN * RS + d * 12 + c0 * 3 + w) * 3;
              for (let k = 0; k < 3; k++) {
                const A1 = hp[k] + (x[k] * q[0] + y[k] * (q[1] + 0.02) + z[k] * q[2]) * hk,
                  B1 = p[k] + (x[k] * q[0] + y2[k] * (q[1] - 0.02) + z2[k] * q[2]) * hk;
                pa[o + k] = lerp(A1, B1, w / 2);
                na[o + k] = x[k] * sd + z[k] * 0.4;
              }
            }
        g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = true;
      }
      if (X.vis.has(self.hR.id)) shown = true;
      self.head = { x: hp[0], y: hp[1], z: hp[2], R: self.hR, dir: hd };
    }
    // ten limbs, thick as a person where they start and nothing at the end. A foot stays where it was put until the body has left it behind
    let up = legs.filter(l => l.k < 1).length;
    for (let i = 0; i < LEGS; i++) {
      const l = legs[i],
        sd = i & 1 ? 1 : -1,
        r = i >> 1,
        off = HIPS[r],
        fw = [1.15, 0.55, 0, -0.5, -1.0][r],
        Q = frame(S - off),
        slm = Q.q || (tight > 0.5 && Q.q),
        rad = Math.min(FAT * fat(Math.min(1, 1 - off / LONG)), room(S - off, at(S - off))),
        hip = add(add(Q.p, Q.x, sd * rad * 0.72), Q.y, rad * 0.12),
        lead = clamp(v, 0, 1.4) * 0.5,
        g = () => {
          const N1 = lead > 0.05 ? frame(Math.min(end(), S - off + lead)) : Q;
          return put(N1, add(N1.p, N1.x, sd * rad * 0.5), sd, fw, slm);
        };
      if (!l.p || len(sub(l.p, hip)) > UP + LO + 0.6) {
        l.p = g();
        l.k = 1;
      } else if (l.k >= 1 && up < 3) {
        if ((l.wt = (l.wt || 0) - dt) < 0) {
          l.wt = 0.12;
          const n = g(),
            e = len(sub(n, l.p));
          if (e > (slm ? 0.5 : 1.05) + 0.25 * speck(i, 4) || (len(sub(l.p, hip)) > UP + LO - 0.3 && e > 0.25)) {
            l.a = l.p;
            l.p = n;
            l.k = 0;
            up++;
          }
        }
      }
      let f = l.p;
      if (l.k < 1) {
        l.k = Math.min(1, l.k + dt / (slm ? 0.8 : 0.55));
        const u = sst(0, 1, l.k);
        f = add(mix(l.a, l.p, u), Q.y, Math.sin(u * 3.14) * (slm ? 0.1 : 0.55));
        if (l.k === 1) X.foot(l.p, Q.R, slm);
      }
      const dx = sub(f, hip),
        D1 = len(dx) || 0.01,
        rr = clamp(D1, LO - UP + 0.05, UP + LO - 0.01),
        u = dx.map(c => c / D1),
        pole = unit(
          add(
            add(
              Q.y.map(c => c * (slm ? 0.25 : 1)),
              Q.x,
              sd * 0.55,
            ),
            Q.z,
            fw * 0.3,
          ),
        ),
        pv = unit(add(pole, u, -dot(pole, u))),
        ca = clamp((UP * UP + rr * rr - LO * LO) / (2 * UP * rr), -1, 1),
        sa = Math.sqrt(1 - ca * ca);
      let kn = [0, 1, 2].map(c => hip[c] + (u[c] * (slm ? D1 * 0.46 : UP * ca) + pv[c] * sa * (slm ? 0.12 : UP)));
      const kd = sub(kn, hip),
        kl = len(kd),
        ks = step(Q.R, Q.p, unit(sub(kn, Q.p)), len(sub(kn, Q.p)) + 0.16);
      if (ks.hit) kn = add(Q.p, unit(sub(kn, Q.p)), Math.max(0.1, ks.t - 0.15));
      void kd;
      void kl;
      const th = slm ? 0.55 : r === 4 ? 1.05 : 1,
        out1 = Q.x.map(c => c * sd);
      bone(M.up, i, hip, kn, th, Q.z);
      bone(M.lo, i, kn, f, th, cross(sub(f, kn), out1));
    }
    const p = F.p;
    self.x = p[0];
    self.y = F.y[1] < 0 ? p[1] - 1 : p[1] - 0.9;
    self.z = p[2];
    self.R = F.R;
    self.rig.yaw = Math.atan2(F.z[0], F.z[2]);
    self.rig.head = hp;
    self.shown = shown;
    self.rig.pain = Math.max(0, self.rig.pain - dt * 1.5);
    const L = X.light(F.R, p[0], p[1], p[2]);
    for (let i = 0; i < 3; i++) amb[i] += (L[i] - amb[i]) * Math.min(1, dt * 6);
    for (const m of M.body) {
      m.geometry.attributes.iA.array.fill(0);
      const a = m.geometry.attributes.iA;
      for (let i = 0; i < m.count; i++) a.setXYZ(i, ...amb);
      a.needsUpdate = true;
      m.instanceMatrix.needsUpdate = true;
      m.visible = shown;
    }
    M.mat.uniforms.uPain.value = self.rig.pain;
    arms(dt, T0);
  }
  let lastP = null;
  const sqz = [];
  function room(s, p) {
    let w = 0;
    for (const d of [-0.3, -0.15, 0, 0.15, 0.3]) w += at(s + d).q;
    const R = p.R,
      wide = Math.min(R.wid * 0.43, C(R) * 0.97, R.h * 0.45);
    return lerp(wide, 0.41, w / 5) * (1 + 0.1 * bell(w / 5 - 0.3, 0.2));
  } // what there is to fit into, there
  let armS = 0;
  // how far each joint of a finger is bent, one after the other. Going somewhere it walks on its fingertips; what it finds it shuts on
  const WALK = [-0.5, 0.5, 1.15],
    SHUT = [0.95, 2.15, 3.05];
  function fingers(h, o, x, y, z, K, T0, li) {
    const grip = sst(0.25, 1.1, h.open),
      sore = Math.min(1, h.rig.pain || 0),
      busy = h.st === 'go' ? 1 : 0.35,
      gait = h.st === 'go' && h.sp > 0.3 ? 11 : 4.5;
    KNUCKLE.forEach((k, j) => {
      const thumb = j === 4,
        beat = Math.sin(T0 * gait + j * 1.35 + h.i * 2),
        lift =
          (Math.max(0, beat) * 0.55 - 0.12) * busy * (1 - grip) + sore * (0.55 + 0.3 * Math.sin(T0 * 47 + j * 2.1)),
        out = k.out * (1 - 0.55 * grip) * (1 + 0.5 * sore) + (thumb ? 0.35 * grip : 0),
        way = c =>
          unit(
            add(
              add(
                y.map(q => q * Math.cos(c) * Math.cos(out)),
                x,
                Math.sin(out),
              ),
              z,
              -Math.sin(c),
            ),
          );
      let p = add(add(o, y, k.y * K), x, k.x * K);
      k.l.forEach((l, i) => {
        const last = i === k.l.length - 1,
          b = thumb ? i + 0.6 * grip : i,
          c =
            lerp(WALK[i] + (thumb ? 0.35 : 0), SHUT[Math.min(2, Math.round(b))] * (thumb ? 0.7 : 1), grip) -
            lift * (1 - i * 0.25),
          q = add(p, way(c), l * K);
        (last ? M.end : M.bone).geometry.attributes.iA.setXYZ(
          last ? h.i * 5 + j : h.i * FINGER + (thumb ? 8 : j * 2 + i),
          ...li,
        );
        bone(
          last ? M.end : M.bone,
          last ? h.i * 5 + j : h.i * FINGER + (thumb ? 8 : j * 2 + i),
          p,
          q,
          K * (1 - i * 0.1),
          z,
        );
        p = q;
      });
    });
  }
  function arms(dt, T0) {
    // laid out exactly where each hand has been
    let n = 0,
      any = false;
    const a = M.arm.geometry.attributes.iA,
      pa = M.palm.geometry.attributes.iA,
      Z = [0, 0, 0],
      m0 = mouth();
    for (const h of hands) {
      const live = (h.on && h.t > 0) || (st === 'open' && gape > 0.3);
      let T = null;
      if (live && h.on) {
        h.pts[0] = [...m0, h.pts[0]?.[3]];
        T = tip(h);
        let p = h.pts[0],
          left = h.L,
          i = 1,
          s = 0,
          k = 0;
        while (left > 0.01 && k < AN && i < h.pts.length) {
          let need = Math.min(AS, left),
            q = p;
          while (i < h.pts.length && need > 1e-4) {
            const d = Math.hypot(h.pts[i][0] - q[0], h.pts[i][1] - q[1], h.pts[i][2] - q[2]);
            if (d > need) {
              q = [...mix(q, h.pts[i], need / d), h.pts[i][3]];
              need = 0;
            } else {
              q = h.pts[i];
              need -= d;
              i++;
            }
          }
          const R = q[3] || h.R,
            w = Math.sin(T0 * 2.2 - s * 1.7 + h.i * 1.6) * 0.018 * Math.min(1, s) * Math.min(1, left),
            e = [q[0], q[1] + w, q[2]],
            knob = 1 + 0.42 * bell(((s + h.i * 0.37) % 1.35) - 0.68, 0.16),
            r = lerp(0.05, 0.036, s / ARM) * knob;
          const dv = sub(e, p),
            dl = Math.hypot(...dv) || 1,
            ov = Math.min(r * 0.75, 0.05) / dl;
          bone(M.arm, h.i * AN + k, add(p, dv, -ov), add(e, dv, ov), r, [0.3, 1, 0.2], 1.06);
          if ((k + (armS % 6)) % 6 === 0 || !h.lit) {
            const c = X.light(R, ...e);
            (h.c ||= [])[k] = c;
          }
          const c = h.c?.[k] || h.c?.[k - 1] || amb;
          a.setXYZ(h.i * AN + k, ...c);
          left -= AS;
          s += AS;
          p = [...e, q[3]];
          k++;
          if (X.vis.has(R.id)) any = true;
        }
        h.lit = 1;
        for (; k < AN; k++) M.arm.setMatrixAt(h.i * AN + k, basis(Z, Z, Z, 0, 0, 0, m0));
      } else {
        h.lit = 0;
        for (let k = 0; k < AN; k++) M.arm.setMatrixAt(h.i * AN + k, basis(Z, Z, Z, 0, 0, 0, m0));
      }
      // the hand on the end. While the mouth is only opening, fingers over the lip
      if (!live) {
        M.palm.setMatrixAt(h.i, basis(Z, Z, Z, 0, 0, 0, m0));
        for (let j = 0; j < FINGER; j++) M.bone.setMatrixAt(h.i * FINGER + j, basis(Z, Z, Z, 0, 0, 0, m0));
        for (let j = 0; j < 5; j++) M.end.setMatrixAt(h.i * 5 + j, basis(Z, Z, Z, 0, 0, 0, m0));
        continue;
      }
      let o, y, up;
      if (h.on) {
        o = T.p;
        h.dir = unit(mix(h.dir || T.d, h.st === 'back' ? T.d : T.d, Math.min(1, dt * 7)));
        y = h.dir;
        up = [0, 1, 0];
      } else {
        const x = unit(cross([0, 1, 0], hd)),
          s = h.i - 1.5;
        o = add(add(m0, x, s * 0.115), [0, 1, 0], (h.i & 1 ? -0.12 : 0.02) - 0.13 * gape);
        o = add(o, hd, -0.13 + 0.14 * sst(0.35, 0.9, gape));
        y = unit(add(hd, x, s * 0.12));
        up = [0, 1, 0];
        h.dir = y;
      }
      const x = unit(len(cross(y, up)) < 0.05 ? [1, 0, 0] : cross(y, up)),
        z = cross(x, y),
        K = 1.5,
        holdOn = got && got.h === h.i,
        cl = holdOn ? 1.15 : !h.on ? 0.95 : h.st === 'back' ? 0.8 : 0.22;
      h.open += (cl - h.open) * Math.min(1, dt * 7);
      M.palm.setMatrixAt(h.i, basis(x, y, z, K, K, K, o));
      const li = h.on ? X.light(h.R || self.R, ...o) : amb;
      pa.setXYZ(h.i, ...li);
      if (X.vis.has((h.R || self.R).id)) any = true;
      fingers(h, o, x, y, z, K, T0, li);
    }
    armS++;
    void n;
    for (const m of M.far) {
      m.instanceMatrix.needsUpdate = true;
      m.geometry.attributes.iA.needsUpdate = true;
      m.visible = any;
    }
  }
  // ---- what it does
  function think(dt) {
    if ((scan -= dt) < 0) {
      scan = 0.2;
      let b = null;
      for (const c of around()) {
        const see = sees(c),
          heard = c.d < Math.min(38, c.n * 3.6) && c.n > 0;
        if (!see && !heard) continue;
        const s = c.d + (c.kind === 2 ? 7 : 0) - (see ? 4 : 0);
        if (!b || s < b.s) b = { ...c, s, see };
      }
      if (b && away <= 0) {
        const p = chest(b.q);
        if (!clue && !sure)
          X.note('the reach has noticed ' + (b.kind === 2 ? X.NAME[b.q.kind] : 'you') + (b.see ? '' : ' by ear'));
        if (!clue?.hot || clue.t > 0.6)
          clue = {
            R: b.q.R,
            x: b.q.x,
            y: p[1],
            z: b.q.z,
            a: clue?.a ?? Math.random() * 6,
            t: 0,
            see: b.see,
            gx: clue?.gx,
            gz: clue?.gz,
            gate: clue?.gate,
            hot: st === 'reach' && b.see ? 1 : 0,
          };
        sure = b.see ? 1 : Math.max(sure, 0.5);
      }
    }
    if (clue) {
      clue.t += dt;
      if (clue.t > (st === 'reach' ? 30 : 24)) {
        clue = null;
        sure = 0;
      }
    }
    cool -= dt;
    away -= dt;
    hunt = clue && st === 'roam' ? hunt + dt : 0;
  }
  function act(dt) {
    const p = at(S);
    t += dt;
    if (clue) look = [clue.x - hp[0], clue.y - hp[1], clue.z - hp[2]];
    else if (st === 'roam') {
      const F = frame(S),
        w = Math.sin(t * 0.31) * 0.9;
      look = [
        F.z[0] * Math.cos(w) + F.x[0] * Math.sin(w),
        -0.12 - (F.y[1] < 0 ? 0.25 : 0),
        F.z[2] * Math.cos(w) + F.x[2] * Math.sin(w),
      ];
    }
    if (st === 'reach') {
      v = 0;
      const g = got ? hands[got.h] : hands.find(h => h.on);
      if (g?.pts[1]) {
        const q = g.pts.find((q, i) => i && Math.hypot(q[0] - hp[0], q[2] - hp[2]) > 1) || [g.x, g.y, g.z];
        look = got && g.L < 2.5 ? sub([g.x, g.y, g.z], hp) : sub(q, hp);
      }
      if (!work(dt)) {
        st = 'shut';
        t = 0;
        cool = Math.max(cool, 8);
      }
      return;
    }
    if (st === 'poke') {
      v = 0;
      if (poke?.o.leaf && X.shut(poke.o)) {
        poke = null;
        st = 'shut';
        t = 0;
        cool = 4;
        X.note('a door shut in its face');
        return;
      }
      if (t > 3.4) {
        if (clue && reachable(clue)) {
          st = 'open';
          t = 0;
          X.gape(X.hear(...hp, self.hR || self.R));
          X.note('the reach opens its mouth');
        } else {
          st = 'shut';
          t = 0;
          cool = 3;
        }
      }
      return;
    }
    if (st === 'open') {
      v = 0;
      if (t > 1.7) out();
      return;
    }
    if (st === 'shut') {
      v = 0;
      if (t > 1) poke = null;
      if (t > 1.2 && pk < 0.05) {
        st = 'roam';
        plan = 0;
      }
      return;
    }
    idle = clue && v < 0.05 ? idle + dt : 0;
    if (idle > 26) {
      idle = 0;
      clue = null;
      sure = 0;
      away = Math.max(away, 25);
      wait = 0;
      X.note('the reach gave up waiting');
    }
    if ((plan -= dt) < 0) {
      plan = 0.8;
      if (clue && away <= 0) {
        const D1 = Math.hypot(clue.x - p.x, clue.z - p.z),
          here = clue.gx !== undefined && Math.hypot(clue.gx - clue.x, clue.gz - clue.z) <= 0.6 && S >= end() - 0.3,
          face = clue.gx !== undefined && clue.gate,
          d = !p.q && cool < 0 && big(p.R) && (here || (clue.R === p.R && D1 < 5) || hunt > 22) ? reachable(clue) : 0;
        if (
          here &&
          face &&
          face.R === p.R &&
          !p.q &&
          p.ny > 0.8 &&
          cool < 0 &&
          Math.hypot(face.o.x - p.x, face.o.z - p.z) < 4.2 &&
          !(face.o.leaf && X.shut(face.o))
        ) {
          st = 'poke';
          t = 0;
          v = 0;
          poke = face;
          X.creak(X.hear(...hp, self.R));
          X.note('the reach puts its head in');
          return;
        }
        if (d) {
          hunt = 0;
          st = 'open';
          t = 0;
          v = 0;
          pth.length = Math.min(pth.length, Math.ceil(S / DS) + 2);
          X.gape(X.hear(...hp, self.R));
          X.note('the reach opens its mouth');
          return;
        }
        if (clue.gx === undefined || Math.hypot(clue.gx - clue.x, clue.gz - clue.z) > 0.6) {
          clue.gx = clue.x;
          clue.gz = clue.z;
          const f = web(p.R, p.x, p.z, false);
          let b = null,
            m = 1e9;
          clue.gate = f.has(clue.R.id) && big(clue.R) ? null : doorway(clue, f);
          if (clue.gate && go(clue.gate.R, clue.gate.x, clue.gate.z, false, false)) return;
          clue.gate = null;
          for (const n of f.values()) {
            if (!big(n.R)) continue;
            const x = clamp(clue.x, n.R.x0 + 1.6, n.R.x1 - 1.6),
              z = clamp(clue.z, n.R.z0 + 1.6, n.R.z1 - 1.6),
              w = Math.hypot(x - clue.x, z - clue.z) + n.d * 0.1;
            if (w < m) {
              m = w;
              b = [n.R, x, z];
            }
          }
          if (b) {
            const g = floorMap(b[0], 0),
              k = near(b[0], g, b[1], b[2], 8);
            if (k >= 0) {
              const [x, z] = spot(b[0], g, k);
              go(b[0], x, z, clue.see ? Math.random() < 0.5 : p.ny < 0, false);
            }
          }
        }
      } else if (S >= end() - 0.2 && (wait -= 0.8) < 0) {
        wait = 3 + Math.random() * 14;
        const f = web(p.R, p.x, p.z, true),
          c = [...f.values()].filter(n => big(n.R) && n.R !== p.R);
        if (away > 0 && c.length)
          c.sort((a, b) => Math.hypot(b.R.x - P.x, b.R.z - P.z) - Math.hypot(a.R.x - P.x, a.R.z - P.z));
        const n =
            c.length && (away > 0 || Math.random() < 0.4)
              ? away > 0
                ? c[0]
                : c[(Math.random() * c.length) | 0]
              : { R: p.R },
          q = big(n.R) && somewhere(n.R);
        if (q) {
          if (go(n.R, ...q, Math.random() < 0.65, true) && n.R !== p.R) X.note('the reach moves house');
        }
      }
    }
    const want =
      S >= end() - 0.02 || jab > 0 || (clue && away <= 0 && around().some(c => c.kind < 2 && c.d < 1.9 && reached(c)))
        ? 0
        : p.q || [1, 2, 3, 4].some(k => at(S - k).q)
          ? 0.38
          : clue
            ? 1.55
            : 0.8;
    v += clamp(want - v, -dt * 3, dt * 0.9);
    if (p.q && v > 0.3) v = Math.max(0.38, v - dt * 3);
    S = Math.min(end(), S + v * dt * (0.75 + 0.5 * Math.abs(Math.sin(t * 1.9))));
    if (want < 0.3 && want > 0 && (creakT -= dt) < 0) {
      creakT = 1 + Math.random() * 1.6;
      X.creak(X.hear(p.x, p.y, p.z, p.R));
    }
  }
  const r2 = n => Math.round(n * 100) / 100,
    STS = ['roam', 'open', 'reach', 'shut', 'poke'],
    HS = ['in', 'go', 'back', 'hold'];
  const thin = p => {
    const o = [p[0]];
    for (let i = 1; i < p.length - 1; i++) {
      const a = o[o.length - 1],
        b = p[i],
        c = p[i + 1],
        u = unit(sub(b, a)),
        w = unit(sub(c, b));
      if (dot(u, w) < 0.995 || b[3] !== c[3] || a[3] !== b[3]) o.push(b);
    }
    o.push(p[p.length - 1]);
    return o;
  };
  const api = {
    self,
    hands,
    get on() {
      return on;
    },
    get netted() {
      return netted;
    },
    get st() {
      return st;
    },
    get got() {
      return got;
    },
    get clue() {
      return clue;
    },
    get v() {
      return v;
    },
    get poke() {
      return poke;
    },
    get pk() {
      return pk;
    },
    get path() {
      return pth;
    },
    get S() {
      return S;
    },
    big,
    may,
    web,
    go,
    at,
    set D(d) {
      D = d;
    },
    get from() {
      return netted ? from1 : null;
    },
    set cool(c) {
      cool = c;
    },
    set clue(c) {
      clue = c;
    },
    holds: q => !!got && !!got.q && (got.q === q || got.q.e === q),
    inRoom: R => on && (self.R === R || hands.some(h => h.on && h.R === R)),
    start(R, x, z, force) {
      if (on || !big(R) || !may(R)) return false;
      const q = x === undefined ? somewhere(R) : [x, z];
      if (!q) return false;
      const g = floorMap(R, 0),
        a = near(R, g, q[0], q[1], 4);
      if (a < 0) return false;
      const [ax, az] = spot(R, g, a);
      let b = -1;
      for (let k = 0; k < g.c.length; k++)
        if (g.c[k] === 0) {
          const [i, j] = spot(R, g, k),
            d = Math.hypot(i - ax, j - az);
          if (d > 4.2 && d < 5.6 && clear(R, g, ax, az, i, j)) {
            b = k;
            break;
          }
        }
      if (b < 0)
        for (let k = 0; k < g.c.length; k++)
          if (g.c[k] === 0) {
            const [i, j] = spot(R, g, k),
              d = Math.hypot(i - ax, j - az);
            if (d > 2.2 && clear(R, g, ax, az, i, j)) {
              b = k;
              break;
            }
          }
      if (b < 0) return false;
      const [bx, bz] = spot(R, g, b);
      pth = lay([stand(R, bx, bz, 0), stand(R, ax, az, 0)]);
      S = end();
      on = true;
      netted = 0;
      st = 'roam';
      t = 0;
      v = 0;
      life = 420 + Math.random() * 180;
      gone = 0;
      wait = 0;
      plan = 0;
      clue = null;
      sure = 0;
      cool = 2;
      away = 0;
      got = null;
      hp = null;
      gape = 0;
      poke = null;
      pk = 0;
      lastP = null;
      hunt = 0;
      for (const l of legs) l.p = null;
      for (const h of hands) {
        h.on = 0;
        h.L = 0;
      }
      self.R = R;
      if (!force) go(R, ...(somewhere(R) || [ax, az]), true, false);
      const F = frame(S);
      hd = F.z;
      look = F.z;
      body(0.016);
      X.note('the reach');
      return true;
    },
    clear() {
      back();
      poke = null;
      pk = 0;
      lastP = null;
      if (P.lift === self) P.lift = null;
      on = false;
      netted = 0;
      pth = [];
      st = 'roam';
      clue = null;
      for (const h of hands) h.on = 0;
      unmake();
      self.R = null;
      self.st = 'off';
      hp = null;
    },
    noise(x, z, R) {
      if (!on || netted || safe(R) || !hp || Math.hypot(x - hp[0], z - hp[2]) > 38 || away > 0) return;
      if (clue?.hot && clue.t < 1) return;
      clue = { R, x, y: floorY(R, x, z) + 0.8, z, a: Math.random() * 6, t: 0, see: false };
      plan = 0;
      for (const h of hands) if (h.st === 'go') h.n = 0;
      X.note('the reach heard it land');
    },
    flee(x, z) {
      if (!on || netted || !hp || Math.hypot(x - hp[0], z - hp[2]) > 42) return;
      if (st === 'reach') back('the rain');
      away = Math.max(away, 40);
      clue = null;
      sure = 0;
      plan = 0;
      wait = 0;
      X.note('the reach ran from the rain');
    },
    fear(e) {
      if (!on || !hp || !self.R) return null;
      for (const h of hands)
        if (
          h.on &&
          h.t > 0 &&
          h.R &&
          Math.hypot(h.x - e.x, h.z - e.z) < 8 &&
          Math.abs(h.y - e.y) < 4 &&
          X.los(e.R, e.x, e.y + 1.6, e.z, h.x, h.y, h.z)
        )
          return { kind: REACHER, x: h.x, y: h.y - 1, z: h.z, R: h.R };
      return Math.hypot(hp[0] - e.x, hp[2] - e.z) < 15 && X.los(e.R, e.x, e.y + 1.6, e.z, ...hp) ? self : null;
    },
    light: () => (on && self.R ? { kind: REACHER, x: self.x, y: self.y, z: self.z } : null),
    targets: () => {
      if (!on) return [];
      const L = [];
      for (const h of hands)
        if (h.on && h.t > 0 && h.st !== 'back' && h.R) {
          const m = marks[h.i],
            held = got && got.h === h.i,
            f = h.L * (held ? 0.42 : 0.9);
          let p = null;
          if (held && h.L < 1.2) p = [...hp, self.hR || self.R];
          else {
            let d = f,
              a = h.pts[0];
            p = a;
            for (let k = 1; k < h.pts.length; k++) {
              const b = h.pts[k],
                l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
              if (l >= d) {
                p = [...mix(a, b, d / (l || 1)), b[3]];
                break;
              }
              d -= l;
              a = p = b;
            }
          }
          m.x = p[0];
          m.y = p[1];
          m.z = p[2];
          m.R = p[3] || h.R;
          L.push(m);
        }
      return L;
    }, // the arm, not the hand: what is in the hand may be you
    stun(told) {
      if (!on) return;
      if (netted) {
        if (told) dz = BIGSTUN;
        else X.net().tellAll('bs', ['r', 0]);
        return;
      }
      if (told || X.time() < firm || got) return;
      dz = BIGSTUN;
      firm = X.time() + dz + 10;
      self.rig.pain = Math.max(self.rig.pain, 0.4);
      if (hp) X.A.hiss(X.hear(...hp, self.R), 1);
      X.net().tellAll('bs', ['r', 1]);
      X.note('the reach stunned');
    },
    shot(i) {
      const h = hands[i];
      if (!on || !h?.on) return;
      h.rig.pain = 1;
      self.rig.pain = Math.max(self.rig.pain, 0.4);
      if (netted) return X.net().tellAll('rs', i);
      if (X.time() > sore) {
        sore = X.time() + 4;
        X.A.hiss(X.hear(h.x, h.y, h.z, h.R), 0.7);
        X.note('the reach was shot');
      }
    }, // it feels that, and it does not stop
    seen(test) {
      if (!on || !self.shown || !hp) return null;
      for (const c of [hp, [self.x, self.y + 1, self.z]]) if (test({ c })) return self;
      return null;
    },
    pack() {
      if (!on || netted || !self.R) return [];
      const p = at(S),
        n = a => [r2(a.x), r2(a.y), r2(a.z), r2(a.nx), r2(a.ny), r2(a.nz), a.R.id, a.q];
      return [
        STS.indexOf(st),
        r2(t),
        n(p),
        [4.5, 3, 1.5].map(k => n(at(S - k))),
        look.map(r2),
        got ? (got.kind === 0 ? X.net().me : got.kind === 1 ? got.q.id : got.q.nid || 0) : 0,
        got ? got.h : 0,
        r2(bite),
        r2(self.rig.pain),
        poke ? [poke.o.id, poke.R.id, poke.N.id] : 0,
        hands.map(h =>
          h.on && h.t > 0
            ? [
                HS.indexOf(h.st),
                h.R.id,
                r2(h.L),
                thin(h.pts)
                  .slice(0, 60)
                  .map(q => [r2(q[0]), r2(q[1]), r2(q[2]), q[3]?.id || 0]),
              ]
            : 0,
        ),
      ];
    },
    take(d, roomOf, num, from) {
      if (!Array.isArray(d) || d.length !== 11) {
        if (netted && from === from1) api.clear();
        return;
      }
      if (on && !netted) {
        if (!(from < X.net().me) || got || self.shown) return;
        api.clear();
      }
      if (netted && from !== from1 && quiet < 1.2 && !(from < from1)) return;
      const q = a => {
          const R = Array.isArray(a) && roomOf(a[6]);
          return R
            ? pt(R, num(a[0]), num(a[1]), num(a[2]), num(a[3], -1, 1), num(a[4], -1, 1), num(a[5], -1, 1), a[7] ? 1 : 0)
            : null;
        },
        p = q(d[2]),
        b = Array.isArray(d[3]) ? d[3].slice(0, 3).map(q) : [];
      if (!p || !b.length || b.includes(null) || !Array.isArray(d[4])) return;
      if (!on || !pth.length || Math.hypot(p.x - at(S).x, p.y - at(S).y, p.z - at(S).z) > 4) {
        on = true;
        pth = lay([...b, p]);
        S = end();
        hp = null;
        for (const l of legs) l.p = null;
        for (const h of hands) h.on = 0;
      } else {
        const l = pth[pth.length - 1],
          w = Math.hypot(p.x - l.x, p.y - l.y, p.z - l.z);
        if (w > DS * 0.9) pth.push(...lay([l, p]).slice(1));
        if (pth.length > 260) {
          pth.splice(0, 120);
          S -= 120 * DS;
        }
      }
      from1 = from;
      netted = 1;
      quiet = 0;
      st = STS[d[0]] || 'roam';
      t = num(d[1], 0, 1e5);
      look = d[4].slice(0, 3).map(n => num(n));
      if (look.length < 3) look = [0, 0, 1];
      self.rig.pain = Math.max(self.rig.pain, num(d[8], 0, 1));
      bite = num(d[7], 0, 9);
      {
        const k = d[9];
        if (Array.isArray(k)) {
          if (!poke || poke.o.id !== k[0]) {
            const A1 = roomOf(k[1]),
              B = roomOf(k[2]),
              o = A1 && B && A1.opens.find(o => o.id === k[0]);
            poke = o ? gateAt(o, A1, B) : null;
          }
        } else poke = null;
      }
      (Array.isArray(d[10]) ? d[10] : []).slice(0, 4).forEach((a, i) => {
        const h = hands[i];
        if (!Array.isArray(a) || !Array.isArray(a[3])) {
          h.on = 0;
          return;
        }
        const R = roomOf(a[1]),
          L = a[3].slice(0, 60).map(q => [num(q[0]), num(q[1]), num(q[2]), roomOf(q[3])]);
        if (!R || L.length < 2 || L.some(q => q.length < 4)) return;
        if (!h.on) {
          h.on = 1;
          h.t = 1;
          h.L = Math.min(1, num(a[2], 0, 40));
        }
        h.st = HS[a[0]] || 'go';
        h.pts = L;
        h.R = R;
        h.to = num(a[2], 0, 40);
      });
      const id = d[5],
        mine = id && id === X.net().me,
        hi = clamp(num(d[6], 0, 3) | 0, 0, 3);
      if (mine && P.alive && !P.lift && !X.done && hands[hi].on) {
        got = { q: P, kind: 0, h: hi, t: 0 };
        seize();
      } else if (!mine) {
        if (P.lift === self) {
          P.lift = null;
          if (P.alive) X.say('It let go of you.', 3200);
        }
        X.done = 0;
        const was = got,
          w = id ? X.net().ps.get(id) || X.ents.find(e => e.nid === id) || null : null;
        got = id
          ? was?.q === w && was
            ? was
            : ((trailT = []), { q: w, kind: w && !w.rig ? 1 : 2, h: hi, t: 0 })
          : null;
      }
    },
    inherit() {
      if (!on || !netted) return false;
      if (!X.loaded.has(self.R?.id)) {
        api.clear();
        return false;
      }
      netted = 0;
      from1 = null;
      got = null;
      if (P.lift === self) P.lift = null;
      X.done = 0;
      for (const h of hands) {
        h.todo = [];
        h.n = 0;
        if (h.on) h.st = 'back';
      }
      st = hands.some(h => h.on) ? 'reach' : 'roam';
      life = 200;
      gone = 0;
      clue = null;
      cool = 8;
      away = 0;
      plan = 0;
      X.note('the reach handed over');
      return true;
    },
    tick(dt) {
      if (!on) return;
      if (netted) return follow(dt);
      life -= dt;
      const p = at(S);
      if (!X.loaded.has(p.R.id) || Math.hypot(p.x - P.x, p.z - P.z) > 75) {
        if (X.net().pass('r', { x: p.x, z: p.z })) return;
        X.note('the reach is out of range');
        D.reach = 420 + Math.random() * 300;
        return api.clear();
      }
      gone = self.shown || hands.some(h => h.on) ? 0 : gone + dt;
      if (life < 0 && !clue) away = Math.max(away, 60);
      if (life < 0 && gone > 20 && Math.hypot(p.x - P.x, p.z - P.z) > 18) {
        D.reach = 560 + Math.random() * 420;
        X.note('the reach left');
        return api.clear();
      }
      if (dz > 0) v = 0;
      else {
        think(dt);
        act(dt);
        snap1(dt);
      }
      if (!on) return;
      body(dt);
      sounds(dt);
      const cut = Math.floor((S - LONG - 3) / DS);
      if (cut > 60) {
        pth.splice(0, cut);
        S -= cut * DS;
      }
      self.st = st === 'reach' || got ? 'hunt' : clue ? 'hunt' : 'wander';
    },
  };
  function sounds(dt) {
    if ((breath -= dt) < 0 && hp) {
      breath = 5 + Math.random() * 5;
      const a = X.hear(...hp, self.R);
      if (a.d < 24) X.breathe(a, clue ? 0.8 : 0.45);
    }
    for (const h of hands)
      if (h.on && h.t > 0) {
        const go = Math.hypot(h.x - (h.qx ?? h.x), h.y - (h.qy ?? h.y), h.z - (h.qz ?? h.z));
        h.qx = h.x;
        h.qy = h.y;
        h.qz = h.z;
        if (go > 0.15 * dt && (h.kn = (h.kn ?? 0.2) - dt) < 0) {
          h.kn = 0.3 + Math.random() * 0.75;
          X.knuckle(h, h.st === 'go' ? 0.8 : 0.55);
        }
        if (h.st === 'go' && h.n > 0 && (h.pt = (h.pt ?? 0.3) - dt) < 0) {
          h.pt = Math.random() < 0.4 ? 0.16 : 0.45 + Math.random() * 0.6;
          X.pat(h, 0.5 + Math.random() * 0.4);
        }
      }
  }
  /* on somebody else's screen */ function follow(dt) {
    quiet += dt;
    t += dt;
    if (quiet > 5) return api.clear();
    snap1(dt);
    const w = end() - S;
    v = clamp(w * 4, 0, 2.5);
    S = Math.min(end(), S + v * dt);
    for (const h of hands)
      if (h.on) {
        h.t += dt;
        h.L += clamp((h.to ?? h.L) - h.L, -dt * 5, dt * 5);
        const T = tip(h);
        [h.x, h.y, h.z] = T.p;
        h.R = h.pts[Math.min(h.pts.length - 1, T.i)][3] || h.R;
      }
    if (got && got.kind === 0 && P.lift === self && P.alive) {
      got.t += dt;
      hang(hands[got.h], P, 0, dt);
      if (hands[got.h].L < 0.95 && (P.lk = (P.lk || 0) + dt) > 1) {
        P.lk = 0;
        eat(P, 0);
      }
    } else if (got?.q && got.q !== P && hands[got.h].on) hang(hands[got.h], got.q, got.kind, dt);
    body(dt);
    sounds(dt);
  }
  return api;
}
