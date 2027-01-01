// Finding a way round the furniture.
import { onLevel } from '../world/levels.js';
import { floorY } from '../world/gen.js';
import { trace, occluders } from '../light/trace.js';
import { game } from '../app/state.js';
import { clamp, world } from '../app/save.js';
import { loaded, near2, shut } from '../live/streaming.js';
import { player } from '../player/player.js';
import { slide } from '../live/collision.js';
import { ents } from './senses.js';

// ---- finding a way round the furniture. One coarse grid per room, made once
const whole = it => {
  let q;
  while (!(q = it.next()).done);
  return q.value;
}; // the whole of something that can also be done a slice at a time
export const grids = new WeakMap(),
  GS = 0.28,
  grid = R => grids.get(R) || whole(gridBy(R));
function* gridBy(R) {
  let g;
  const nx = Math.ceil((R.x1 - R.x0) / GS) + 1,
    nz = Math.ceil((R.z1 - R.z0) / GS) + 1,
    c = new Uint8Array(nx * nz);
  g = { nx, nz, c, x: R.x0, z: R.z0, lv: R.lv && R.lv.k !== 'hall' ? R.lv : null };
  for (let j = 0; j < nz; j++, yield)
    for (let i = 0; i < nx; i++) {
      const x = g.x + i * GS,
        z = g.z + j * GS;
      if (R.edges.some(e => (x - e.ax) * e.nx + (z - e.az) * e.nz < 0.22)) c[j * nx + i] = 3;
    }
  if (!R.occ) {
    occluders(R);
    yield;
  }
  let t = 0;
  for (const o of [...(R.occ || occluders(R)), ...R.block]) {
    if (++t % 24 === 0) yield;
    const f = floorY(R, o[0], o[1]);
    if (o[8] === 1 || o[7] < f + 0.16 || o[6] > f + 1.6) continue;
    const k = o[8] === 4 || (o[8] === 2 && o[7] > f + 1.08) ? 4 : Math.min(o[4], o[5]) > 0.27 && o[7] < f + 1.2 ? 1 : 2,
      r = Math.hypot(o[4], o[5]) + 0.36,
      i0 = Math.max(0, Math.floor((o[0] - r - g.x) / GS)),
      i1 = Math.min(nx - 1, Math.ceil((o[0] + r - g.x) / GS)),
      j0 = Math.max(0, Math.floor((o[1] - r - g.z) / GS)),
      j1 = Math.min(nz - 1, Math.ceil((o[1] + r - g.z) / GS));
    for (let j = j0; j <= j1; j++)
      for (let i = i0; i <= i1; i++) {
        const x = g.x + i * GS - o[0],
          z = g.z + j * GS - o[1];
        if (Math.abs(x * o[2] - z * o[3]) < o[4] + 0.33 && Math.abs(x * o[3] + z * o[2]) < o[5] + 0.33)
          c[j * nx + i] = Math.max(c[j * nx + i], k);
      }
  }
  grids.set(R, g);
  return g;
}
export const folkG = new WeakMap(),
  folk = R => folkG.get(R) || whole(folkBy(R));
function* folkBy(R) {
  // the same for people, who are thinner than most of what lives here and do not climb over desks. id: which patch of floor each bit belongs to
  let g;
  const b = grids.get(R) || (yield* gridBy(R)),
    { nx, nz } = b,
    c = new Uint8Array(nx * nz);
  g = { nx, nz, c, x: b.x, z: b.z, id: new Uint16Array(nx * nz) };
  const L = [...(R.occ || occluders(R)), ...R.block].filter(o => {
    const f = floorY(R, o[0], o[1]);
    return o[8] !== 1 && o[7] >= f + 0.16 && o[6] <= f + 1.6;
  });
  for (let j = 0; j < nz; j++, yield)
    for (let i = 0; i < nx; i++) {
      const x = g.x + i * GS,
        z = g.z + j * GS;
      if (R.edges.some(e => (x - e.ax) * e.nx + (z - e.az) * e.nz < 0.22)) c[j * nx + i] = 3;
      else if (
        L.some(o => {
          const X = x - o[0],
            Z = z - o[1];
          return (
            Math.hypot(
              Math.max(0, Math.abs(X * o[2] - Z * o[3]) - o[4]),
              Math.max(0, Math.abs(X * o[3] + Z * o[2]) - o[5]),
            ) < 0.27
          );
        })
      )
        c[j * nx + i] = 2;
    }
  let n = 0;
  const I = g.id;
  for (let s = 0; s < c.length; s++) {
    if (c[s] || I[s]) continue;
    n++;
    const q = [s];
    I[s] = n;
    let t = 0;
    while (q.length) {
      if (++t % 400 === 0) yield;
      const k = q.pop(),
        i = k % nx,
        j = (k / nx) | 0;
      for (const [a, b] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const x = i + a,
          z = j + b,
          m = z * nx + x;
        if (x >= 0 && z >= 0 && x < nx && z < nz && !c[m] && !I[m]) {
          I[m] = n;
          q.push(m);
        }
      }
    }
  }
  folkG.set(R, g);
  return g;
}
function patches(g, x, z, r = 0.75) {
  const s = new Set(),
    k = Math.ceil(r / GS),
    i = Math.round((x - g.x) / GS),
    j = Math.round((z - g.z) / GS);
  for (let b = -k; b <= k; b++)
    for (let a = -k; a <= k; a++) {
      const X = i + a,
        Z = j + b;
      if (X >= 0 && Z >= 0 && X < g.nx && Z < g.nz && Math.hypot(g.x + X * GS - x, g.z + Z * GS - z) <= r) {
        const n = g.id[Z * g.nx + X];
        if (n) s.add(n);
      }
    }
  return s;
}

export function pace1() {
  // the floors of rooms ahead, nearest first and two milliseconds a frame, long before anybody asks to cross them
  if (
    game.pacing &&
    (!loaded.has(game.pacing.R.id) ||
      folkG.has(game.pacing.R) ||
      (game.pacing.occ && game.pacing.R.occ !== game.pacing.occ))
  )
    game.pacing = null;
  if (!game.pacing) {
    let b = null,
      m = 1e9;
    for (const L of loaded.values()) {
      const R = L.R;
      if (R.foot.length || folkG.has(R)) continue;
      const d = near2(R.id);
      if (d < m) {
        m = d;
        b = R;
      }
    }
    if (!b) return;
    game.pacing = { R: b, it: folkBy(b), occ: b.occ };
  }
  const p = game.pacing,
    t0 = performance.now();
  do {
    if (p.it.next().done) {
      const g = folkG.get(p.R);
      for (const o of p.R.opens) if (o.pass) patch1(g, o.x, o.z);
      game.pacing = null;
      return;
    }
    p.occ ||= p.R.occ;
  } while (performance.now() - t0 < 2);
}
const patch1 = (g, x, z) => {
  const c = (g.pc ||= new Map()),
    k = x + ',' + z;
  let s = c.get(k);
  if (!s) {
    if (c.size > 80) c.clear();
    c.set(k, (s = patches(g, x, z)));
  }
  return s;
}; // doors stay where they are, so this is worked out once for each, until the furniture moves
export const crosses = (R, ax, az, bx, bz) => {
  if (R.foot.length) return true;
  const g = folk(R),
    A = patch1(g, ax, az),
    B = patch1(g, bx, bz);
  for (const n of A) if (B.has(n)) return true;
  return false;
}; // can somebody walk from here to there without climbing
export const cellAt = (g, x, z) => {
  const i = Math.round((x - g.x) / GS),
    j = Math.round((z - g.z) / GS);
  return i < 0 || j < 0 || i >= g.nx || j >= g.nz ? 3 : g.c[j * g.nx + i];
};
const SOLID = o => shut(o) || !o.pass;
export function touch(e, o, R = o.R) {
  if (e.R === R) return true;
  const dx = o.x - e.x,
    dz = o.z - e.z,
    d = Math.hypot(dx, dz);
  if (d < 0.05) return true;
  for (const h of [0.3, 0.9, 1.4]) {
    const y0 = e.y + h,
      dy = o.y + h - y0,
      l = Math.hypot(d, dy);
    if (!trace(world, e.R, e.x, y0, e.z, dx / l, dy / l, dz / l, l, SOLID)) return true;
  }
  return false;
} // nothing reaches through a wall, a window or a shut door
export function clearLine(g, x, z, tx, tz, who) {
  if (who)
    for (const [a, b] of who) {
      const X = tx - x,
        Z = tz - z,
        l = X * X + Z * Z || 1e-6,
        t = clamp(((a - x) * X + (b - z) * Z) / l, 0, 1);
      if (t > 0 && Math.hypot(x + X * t - a, z + Z * t - b) < ROOM) return false;
    }
  const d = Math.hypot(tx - x, tz - z),
    n = Math.ceil(d / 0.14);
  for (let i = 1; i <= n; i++) {
    const t = i / n,
      q = cellAt(g, x + (tx - x) * t, z + (tz - z) * t);
    if (q && !(q === 3 && (d * t < 0.5 || d * (1 - t) < 0.8)) && !(d * t < 0.2)) return false;
  }
  return true;
}
export const ROOM = 0.56,
  PACE = [1, 6, 22],
  NO = 1e6; // how much space people leave each other; what it costs to go over things
export function backOut(e, tx, tz) {
  // wedged against a corner: feel for the way that is actually open
  let b = null,
    m = -1e9;
  const g = e.R.foot.length ? null : folk(e.R);
  for (let i = 0; i < 16; i++)
    for (const l of [0.3, 0.6]) {
      const a = (i * Math.PI) / 8,
        q = { x: e.x, y: e.y, z: e.z, R: e.R };
      slide(q, Math.sin(a) * l, Math.cos(a) * l, 0.24, 1.5, 0.5, e.step);
      const d = Math.hypot(q.x - e.x, q.z - e.z);
      if (q.R !== e.R || d < l * 0.6) continue;
      const s = (g && cellAt(g, q.x, q.z) ? 0 : 3) + d - Math.hypot(q.x - tx, q.z - tz) * 0.3 + Math.random() * 0.3;
      if (s > m) {
        m = s;
        b = { x: q.x, z: q.z, t: 1.1 };
      }
    }
  return b;
}
export function crowd(e) {
  const L = [];
  for (const o of ents)
    if (o !== e && o.kind === 10 && !o.dead && Math.abs(o.y - e.y) < 1 && Math.hypot(o.x - e.x, o.z - e.z) < 4)
      L.push([o.x, o.z, o]);
  if (player.alive && !player.hid && Math.abs(player.y - e.y) < 1 && Math.hypot(player.x - e.x, player.z - e.z) < 4)
    L.push([player.x, player.z, player]);
  return L.length ? L : null;
}
function edgy(g) {
  if (g.e) return g.e;
  const { nx, nz, c } = g,
    e = (g.e = new Uint8Array(nx * nz));
  for (let j = 0; j < nz; j++)
    for (let i = 0; i < nx; i++)
      for (let b = -1; b <= 1; b++)
        for (let a = -1; a <= 1; a++) {
          const I = i + a,
            J = j + b;
          if (I >= 0 && J >= 0 && I < nx && J < nz && c[J * nx + I]) e[j * nx + i] = 1;
        }
  return e;
} // next to something
export function elbow(e, dt) {
  // nobody stands inside anybody else. Whoever is in the way shuffles over
  const L = crowd(e);
  if (!L) return;
  let mx = 0,
    mz = 0;
  for (const [a, b, o] of L) {
    let x = e.x - a,
      z = e.z - b,
      d = Math.hypot(x, z);
    if (d >= 0.52) continue;
    if (d < 0.02) {
      x = Math.sin(e.pit * 9 + 1);
      z = Math.cos(e.pit * 9 + 1);
      d = 1;
    }
    const k = (0.52 - Math.min(d, 0.5)) * (o === player ? 9 : 5);
    mx += (x / d - (z / d) * 0.5) * k;
    mz += (z / d + (x / d) * 0.5) * k;
  }
  const l = Math.hypot(mx, mz);
  if (!l) return;
  const v = Math.min(1.5, l) * dt,
    b = { x: e.x, y: e.y, z: e.z, R: e.R };
  slide(b, (mx / l) * v, (mz / l) * v, 0.24, 1.5, 0.5, e.step);
  if (b.R === e.R || e.scout) {
    e.moved = (e.moved || 0) + Math.hypot(b.x - e.x, b.z - e.z);
    e.x = b.x;
    e.z = b.z;
    e.R = b.R;
    e.sp = Math.max(e.sp || 0, Math.min(1.2, e.moved / dt));
  }
}
export function findWay(g, x, z, tx, tz, who, care) {
  // A*. Over a desk only if there is no sensible way past it; over a chair almost never
  const { nx, nz, c } = g,
    soft = care ? edgy(g) : null,
    cl = (v, n) => clamp(Math.round(v / GS), 0, n - 1),
    snap = (i, j, ux, uz) => {
      let bq = -1,
        bm = 9;
      if (c[j * nx + i] < (care ? 1 : 3)) return j * nx + i;
      for (let r = 1; r < 5; r++)
        for (let b = -r; b <= r; b++)
          for (let a = -r; a <= r; a++) {
            const I = i + a,
              J = j + b;
            if (
              I >= 0 &&
              J >= 0 &&
              I < nx &&
              J < nz &&
              c[J * nx + I] < (care ? 1 : 3) &&
              (!g.lv || onLevel(g.lv, g.x + I * GS, g.z + J * GS) === onLevel(g.lv, g.x + ux, g.z + uz))
            ) {
              const q = J * nx + I;
              if (!care) return q;
              const u = Math.hypot(I * GS - ux, J * GS - uz);
              if (u < bm) {
                bm = u;
                bq = q;
              }
            }
          }
      if (bq >= 0) return bq;
      return -1;
    };
  const s = snap(cl(x - g.x, nx), cl(z - g.z, nz), x - g.x, z - g.z),
    t = snap(cl(tx - g.x, nx), cl(tz - g.z, nz), tx - g.x, tz - g.z);
  if (s < 0 || t < 0 || s === t) return null;
  const G = new Float32Array(nx * nz).fill(1e9),
    from = new Int32Array(nx * nz).fill(-1),
    H = [],
    ti = t % nx,
    tj = (t / nx) | 0,
    h = q => Math.hypot((q % nx) - ti, ((q / nx) | 0) - tj);
  const put = (f, q) => {
      let i = H.length;
      H.push([f, q]);
      while (i) {
        const p = (i - 1) >> 1;
        if (H[p][0] <= H[i][0]) break;
        [H[p], H[i]] = [H[i], H[p]];
        i = p;
      }
    },
    take = () => {
      const r = H[0],
        l = H.pop();
      if (H.length) {
        H[0] = l;
        let i = 0;
        for (;;) {
          let m = i * 2 + 1;
          if (m >= H.length) break;
          if (m + 1 < H.length && H[m + 1][0] < H[m][0]) m++;
          if (H[m][0] >= H[i][0]) break;
          [H[m], H[i]] = [H[i], H[m]];
          i = m;
        }
      }
      return r;
    };
  G[s] = 0;
  put(h(s), s);
  while (H.length) {
    const [f, q] = take();
    if (q === t) break;
    if (f > G[q] + h(q) + 1e-3) continue;
    const i = q % nx,
      j = (q / nx) | 0;
    for (let b = -1; b <= 1; b++)
      for (let a = -1; a <= 1; a++) {
        if (!a && !b) continue;
        const I = i + a,
          J = j + b;
        if (I < 0 || J < 0 || I >= nx || J >= nz) continue;
        const n = J * nx + I,
          k = c[n];
        if (k > 2 || (care && k)) continue;
        if (a && b && (c[j * nx + I] > 2 || c[J * nx + i] > 2)) continue;
        let w = G[q] + Math.hypot(a, b) * (care && k ? NO : PACE[k]);
        if (care && !k && soft[n]) w += 0.35;
        if (who)
          for (const p of who) {
            const u = Math.hypot(g.x + I * GS - p[0], g.z + J * GS - p[1]);
            if (u < ROOM + 0.12) w += 9 * (1.2 - u);
          }
        if (w < G[n] - 1e-4) {
          G[n] = w;
          from[n] = q;
          put(w + h(n), n);
        }
      }
  }
  if (from[t] < 0) return null;
  const out = [];
  for (let q = t; q !== s; q = from[q]) out.unshift([g.x + (q % nx) * GS, g.z + ((q / nx) | 0) * GS]);
  return out;
}
const raised = (R, x, z) =>
  R.ramps.some(q => {
    const a = (x - q.x) * q.c - (z - q.z) * q.s,
      b = (x - q.x) * q.s + (z - q.z) * q.c;
    return a > Math.min(q.x0, q.x1) - 0.3 && a < Math.max(q.x0, q.x1) + 0.3 && b > q.z0 - 0.3 && b < q.z1 + 0.3;
  }) ||
  (R.occ || occluders(R)).some(o => {
    const X = x - o[0],
      Z = z - o[1];
    return o[8] === 1 && Math.abs(X * o[2] - Z * o[3]) < o[4] + 0.3 && Math.abs(X * o[3] + Z * o[2]) < o[5] + 0.3;
  });
export function clearSpot(R, x, z, m = 9) {
  const g = grid(R);
  let b = null,
    bd = m;
  for (let j = 1; j < g.nz - 1; j++)
    for (let i = 1; i < g.nx - 1; i++) {
      const X = g.x + i * GS,
        Z = g.z + j * GS,
        d = Math.hypot(X - x, Z - z);
      if (d >= bd) continue;
      let ok = 1;
      for (let q = -1; q <= 1 && ok; q++)
        for (let p = -1; p <= 1; p++)
          if (g.c[(j + q) * g.nx + i + p]) {
            ok = 0;
            break;
          }
      if (ok && !(R.slope && raised(R, X, Z))) {
        bd = d;
        b = { x: X, z: Z };
      }
    }
  return b;
} // somewhere to stand with nothing in it
