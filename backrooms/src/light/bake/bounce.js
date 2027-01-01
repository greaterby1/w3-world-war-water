// Light off the walls.
import { trace, hit } from '../trace.js';
import { albedo, ambient, layout, texel } from './layout.js';
import { E3, direct, gatherLights } from './direct.js';

const NS = 32,
  DIRS = Array.from({ length: 64 }, (_, i) => {
    const u = ((i % 32) + 0.5) / 32,
      a = i * 2.399963,
      r = Math.sqrt(u);
    return [Math.cos(a) * r, Math.sin(a) * r, Math.sqrt(1 - u)];
  });
export const G3 = [0, 0, 0];
export function gather(W, R, p, n, rot, ns) {
  let tx = 1,
    ty = 0,
    tz = 0;
  if (Math.abs(n[0]) > 0.7) {
    tx = 0;
    tz = 1;
  }
  let bx = n[1] * tz - n[2] * ty,
    by = n[2] * tx - n[0] * tz,
    bz = n[0] * ty - n[1] * tx;
  const bl = Math.hypot(bx, by, bz);
  bx /= bl;
  by /= bl;
  bz /= bl;
  tx = by * n[2] - bz * n[1];
  ty = bz * n[0] - bx * n[2];
  tz = bx * n[1] - by * n[0];
  const cr = Math.cos(rot),
    sr = Math.sin(rot);
  G3[0] = G3[1] = G3[2] = 0;
  const st = NS / ns;
  for (let k = 0; k < ns; k++) {
    const d = DIRS[Math.floor(k * st)],
      a = d[0] * cr - d[1] * sr,
      b = d[0] * sr + d[1] * cr,
      c = d[2];
    trace(
      W,
      R,
      p[0],
      p[1],
      p[2],
      tx * a + bx * b + n[0] * c,
      ty * a + by * b + n[1] * c,
      tz * a + bz * b + n[2] * c,
      60,
    );
    const Q = hit.R,
      A = ambient(Q),
      al = albedo(Q, hit.s);
    let r = null,
      i = 0;
    if (hit.s < 3 && Q.dir) {
      let u, v, sf;
      if (hit.s < 2) {
        sf = Q.surf[hit.s];
        u = (hit.x - Q.x0) / (Q.x1 - Q.x0);
        v = (hit.z - Q.z0) / (Q.z1 - Q.z0);
      } else {
        sf = Q.surf[2 + hit.e];
        const e = Q.edges[hit.e];
        u = ((hit.x - e.ax) * e.ux + (hit.z - e.az) * e.uz) / e.len;
        v = (hit.y - Q.lo) / (Q.yt - Q.lo);
      }
      i =
        (sf.y + Math.max(0, Math.min(sf.h - 1, Math.round(v * (sf.h - 1))))) * Q.aw +
        sf.x +
        Math.max(0, Math.min(sf.w - 1, Math.round(u * (sf.w - 1))));
      r = Q.dir;
    }
    if (hit.s === 3) for (let q = 0; q < 3; q++) G3[q] += A[q] * 0.12;
    else for (let q = 0; q < 3; q++) G3[q] += (r ? r[i * 3 + q] + A[q] * 0.05 : A[q] * 0.5) * al[q];
  }
  for (let q = 0; q < 3; q++) G3[q] = (G3[q] / ns) * 1.05;
}
const P = [0, 0, 0],
  N = [0, 0, 0];
export function bakeDirect(W, R) {
  layout(R);
  if (!gatherLights(W, R).length) return;
  const ns = R.area > 160 ? 1 : 4;
  R.surf.forEach((r, k) => {
    for (let j = 0; j < r.h; j++)
      for (let i = 0; i < r.w; i++) {
        if (!texel(R, k, i, j, P, N)) continue;
        direct(W, R, P, N, (i * 7 + j * 13 + k * 5) % 64, ns);
        const o = ((r.y + j) * R.aw + r.x + i) * 3;
        R.dir[o] = E3[0];
        R.dir[o + 1] = E3[1];
        R.dir[o + 2] = E3[2];
      }
  });
}
const FILL = {
  office: [0.0095, 0.0137, 0.0126],
  warren: [0.0084, 0.0143, 0.0071],
  home: [0.013, 0.0105, 0.0088],
  basement: [0.0115, 0.012, 0.0118],
  gap: [0.005, 0.0052, 0.0048],
  shaft: [0.0125, 0.0165, 0.02],
  classic: [0.0151, 0.013, 0.0055],
  blank: [0.0105, 0.0126, 0.0122],
  archive: [0.0098, 0.0116, 0.0098],
  hotel: [0.014, 0.0098, 0.0076],
  market: [0.0098, 0.013, 0.0118],
}; // what is left when nothing is lit: enough to see that something is there, not what
export function bakeIndirect(W, R) {
  const N1 = R.aw * R.ah,
    ind = new Float32Array(N1 * 3),
    ok = new Uint8Array(N1);
  R.surf.forEach((r, k) => {
    const half = r.w > 7 && r.h > 7,
      sp = half ? 2 : 1,
      ns = R.area > 160 ? 16 : R.area > 40 ? 20 : 24; // what bounces is soft: every other point is worked out and the ones between are filled in
    for (let j = 0; j < r.h; j += sp)
      for (let i = 0; i < r.w; i += sp) {
        if (!texel(R, k, i, j, P, N)) continue;
        const q = (r.y + j) * R.aw + r.x + i,
          a = i / sp,
          b = j / sp;
        ok[q] = 1;
        gather(W, R, P, N, (((a % 3) + (b % 3) * 3) / 9) * 0.7854 * 8, ns);
        ind[q * 3] = G3[0];
        ind[q * 3 + 1] = G3[1];
        ind[q * 3 + 2] = G3[2];
      }
    if (half)
      for (let j = 0; j < r.h; j++)
        for (let i = 0; i < r.w; i++) {
          if (!(i & 1) && !(j & 1)) continue;
          const q = (r.y + j) * R.aw + r.x + i;
          let c0 = 0,
            c1 = 0,
            c2 = 0,
            n = 0;
          for (let b = j & 1 ? -1 : 0; b <= (j & 1); b += 2 - !(j & 1))
            for (let a = i & 1 ? -1 : 0; a <= (i & 1); a += 2 - !(i & 1)) {
              if (i + a >= r.w || j + b >= r.h) continue;
              const s = q + b * R.aw + a;
              if (!ok[s]) continue;
              c0 += ind[s * 3];
              c1 += ind[s * 3 + 1];
              c2 += ind[s * 3 + 2];
              n++;
            }
          if (!texel(R, k, i, j, P, N)) continue;
          if (!n) {
            gather(W, R, P, N, 0, ns);
            c0 = G3[0];
            c1 = G3[1];
            c2 = G3[2];
            n = 1;
          }
          ind[q * 3] = c0 / n;
          ind[q * 3 + 1] = c1 / n;
          ind[q * 3 + 2] = c2 / n;
        } /* marked further down, so none of these is used to make another */
    if (half)
      for (let j = 0; j < r.h; j++)
        for (let i = 0; i < r.w; i++)
          if ((i & 1 || j & 1) && texel(R, k, i, j, P, N)) ok[(r.y + j) * R.aw + r.x + i] = 1;
  });
  const out = new Float32Array(N1 * 4),
    fill =
      R.D === 'hood' && (R.role === 'yard' || R.role === 'road') ? [0.024, 0.032, 0.046] : FILL[R.D] || FILL.office;
  R.surf.forEach(r => {
    const f = (j, i, src, rad, c) => {
      let s = 0,
        w = 0;
      for (let b = -rad; b <= rad; b++)
        for (let a = -rad; a <= rad; a++) {
          const x = i + a,
            y = j + b;
          if (x < 0 || y < 0 || x >= r.w || y >= r.h) continue;
          const q = (r.y + y) * R.aw + r.x + x;
          if (!ok[q]) continue;
          s += src[q * 3 + c];
          w++;
        }
      return w ? s / w : 0;
    };
    for (let j = 0; j < r.h; j++)
      for (let i = 0; i < r.w; i++) {
        const q = (r.y + j) * R.aw + r.x + i;
        for (let c = 0; c < 3; c++)
          out[q * 4 + c] =
            fill[c] +
            f(j, i, ind, 2, c) +
            (ok[q] ? R.dir[q * 3 + c] * 0.5 + f(j, i, R.dir, 1, c) * 0.5 : f(j, i, R.dir, 1, c));
      }
    for (let j = -1; j <= r.h; j++)
      for (let i = -1; i <= r.w; i++)
        if (i < 0 || j < 0 || i === r.w || j === r.h) {
          const a = Math.max(0, Math.min(r.w - 1, i)),
            b = Math.max(0, Math.min(r.h - 1, j)),
            s = ((r.y + b) * R.aw + r.x + a) * 4,
            d = ((r.y + j) * R.aw + r.x + i) * 4;
          for (let c = 0; c < 3; c++) out[d + c] = out[s + c];
        }
  });
  return out;
}
