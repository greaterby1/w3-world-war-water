// Where the floor of a room can be stood on.
import { floorY } from '../world/gen/measure.js';
import { occluders } from '../light/trace.js';

// ---- finding a way round the furniture. One coarse grid per room, made once
// the whole of something that can also be done a slice at a time
export const whole = it => {
  let q;
  while (!(q = it.next()).done);
  return q.value;
};

export const grids = new WeakMap();

export const folkG = new WeakMap();

export const GS = 0.28;

export function* gridBy(R) {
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

export const grid = R => grids.get(R) || whole(gridBy(R));

export const cellAt = (g, x, z) => {
  const i = Math.round((x - g.x) / GS),
    j = Math.round((z - g.z) / GS);
  return i < 0 || j < 0 || i >= g.nx || j >= g.nz ? 3 : g.c[j * g.nx + i];
};

export function patches(g, x, z, r = 0.75) {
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

// doors stay where they are, so this is worked out once for each, until the furniture moves
export const patch1 = (g, x, z) => {
  const c = (g.pc ||= new Map()),
    k = x + ',' + z;
  let s = c.get(k);
  if (!s) {
    if (c.size > 80) c.clear();
    c.set(k, (s = patches(g, x, z)));
  }
  return s;
};

export function* folkBy(R) {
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

export const folk = R => folkG.get(R) || whole(folkBy(R));

// can somebody walk from here to there without climbing
export const crosses = (R, ax, az, bx, bz) => {
  if (R.foot.length) return true;
  const g = folk(R),
    A = patch1(g, ax, az),
    B = patch1(g, bx, bz);
  for (const n of A) if (B.has(n)) return true;
  return false;
};
