// From bones to a skin.
import { person } from '../person.js';
import { tangle } from '../wire.js';
import { FOLK, sculpt } from '../sculpt.js';
import { nets, curve } from '../../core/nets.js';
import { meshScreamer } from '../screamer.js';
import { DRESSED, SCULPT, add, cross, dot, len, nrm, skeleton, sub } from './skeleton.js';

// Nothing alive is a tube. Bones stay thin; muscle bellies, tendons, ribs and knuckles are laid over them, no two sides the same.
export function flesh(B, L, F, kind) {
  let n = kind * 57;
  const q = () => {
      const v = Math.sin(++n * 12.9898) * 43758.5453;
      return v - Math.floor(v);
    },
    v = (a, b) => a + (b - a) * q(),
    cap = (a, b, r0, r1, bone) => F.push({ a, b, r0, r1, bone, fine: 1 }),
    gaunt = kind === 2 || kind === 6 ? 0.8 : kind === 3 ? 0.85 : kind > 6 ? 1.12 : 1,
    o = 0;
  L.forEach((l, li) =>
    l.ids.forEach((id, k) => {
      const c = B[id],
        d = nrm(sub(c.b, c.a)),
        ln = len(sub(c.b, c.a));
      if (ln < 0.1) return;
      const s = nrm(cross(d, Math.abs(d[1]) > 0.9 ? [0, 0, 1] : [0, 1, 0])),
        u = cross(s, d),
        at = (t, x, y) => add(add(add(c.a, d, ln * t), s, x), u, y),
        r = c.r0;
      c.r0 *= 0.74;
      c.r1 *= 0.8;
      c.limb = 1;
      const m = k === 0 ? 3 : k === 1 ? 2 : 1;
      for (let i = 0; i < m; i++) {
        const an = i * 2.2 + v(-0.4, 0.4) + li,
          o = r * v(0.42, 0.62),
          x = Math.cos(an) * o,
          y = Math.sin(an) * o,
          t0 = v(0.02, 0.12),
          t1 = t0 + v(0.2, 0.3),
          t2 = t1 + v(0.14, 0.28),
          w = r * v(0.5, 0.68) * gaunt;
        cap(at(t0, x * 0.6, y * 0.6), at(t1, x, y), w * 0.62, w, id);
        cap(at(t1, x, y), at(t2, x * 0.8, y * 0.8), w, w * 0.5, id);
        cap(at(t2, x * 0.8, y * 0.8), at(0.98, x * 0.9, y * 0.9), w * 0.3, r * 0.15, id);
      }
      cap(at(0.97, 0, r * 0.3), at(1.0, 0, r * 0.42), r * 0.52, r * 0.4, id);
      cap(at(0.95, r * 0.35, 0), at(0.99, r * 0.4, 0), r * 0.34, r * 0.3, id); // the knob of the joint, and never quite centred
    }),
  );
  const T = B[1],
    z = kind === 0 || kind === 5 ? 1 : 0,
    rib = kind === 2 || kind === 6 ? 0.088 : kind === 3 ? 0.1 : kind === 5 ? 0.112 : kind === 9 ? 0.14 : 0.118,
    ax = nrm(sub(T.b, T.a)),
    side = [1, 0, 0],
    fr = nrm(cross(side, ax));
  T.r1 *= 0.86;
  if (kind !== 8)
    for (let i = 0; i < 7; i++) {
      const c = add(T.a, sub(T.b, T.a), 0.22 + i * 0.115),
        k = Math.sin((0.3 + i * 0.1) * Math.PI * 0.92);
      for (const s of [-1, 1]) {
        const w = rib * (0.72 + 0.36 * k) * v(0.96, 1.04),
          dr = -0.012 - i * 0.001 + v(-0.004, 0.004);
        let p = null;
        for (let a = 0; a <= 5; a++) {
          const th = -2.7 + a * 0.95,
            x = Math.cos(th - Math.PI / 2) * w * s * 1.02,
            y = Math.sin(th - Math.PI / 2) * w * 0.92,
            e = add(add(add(c, side, Math.abs(x) * s), fr, y), ax, dr * a);
          if (p) cap(p, e, 0.0072, 0.0072, 1);
          p = e;
        }
      }
    } // ribs
  for (const bi of [0, 1, 2]) {
    const b = B[bi],
      d = sub(b.b, b.a),
      up = z ? [0, 1, 0] : mul(fr, -1),
      m = bi === 2 ? 3 : 6;
    for (let i = 0; i < m; i++) {
      const t = (i + 0.5) / m,
        p = add(add(b.a, d, t), up, (b.r0 + (b.r1 - b.r0) * t) * (bi === 1 ? 0.98 : 0.92));
      cap(p, add(p, up, 0.012 * v(0.7, 1.3)), 0.0125, 0.008, bi);
    }
  } // the spine, showing
  if (kind === 2) {
    for (const s of [-1, 1]) {
      cap([s * 0.035, 1.7, 0.03], [s * v(0.1, 0.115), 1.79, 0.11], 0.012, 0.022, 1);
      cap([0, 1.835, 0.235], [s * 0.15, 1.8, 0.205], 0.011, 0.013, 1);
      cap([s * 0.02, 1.41, -0.31], [s * 0.085, 1.375, -0.42], 0.016, 0.024, 0);
      cap([s * 0.028, 2.1, 0.43], [s * 0.02, 1.84, 0.235], 0.01, 0.009, 2);
      cap([s * 0.034, 2.105, 0.53], [s * 0.026, 2.055, 0.66], 0.018, 0.01, 3);
      cap([s * 0.03, 2.15, 0.5], [s * 0.026, 2.12, 0.6], 0.012, 0.008, 3);
    }
    cap([0, 1.97, 0.345], [0, 1.95, 0.335], 0.016, 0.014, 2);
  } else if (kind === 3)
    for (const s of [-1, 1]) {
      cap([s * 0.04, 1.2, 0.0], [s * v(0.12, 0.135), 1.36, 0.15], 0.012, 0.026, 1);
      cap([0, 1.36, 0.33], [s * 0.16, 1.35, 0.25], 0.011, 0.014, 1);
      cap([s * 0.03, 0.95, -0.08], [s * 0.12, 0.97, -0.02], 0.018, 0.024, 0);
    }
  // hands: palm bones, knuckles, three-jointed fingers that never lie straight
  for (let i = F.length - 1; i >= 0; i--) {
    const f = F[i];
    if (f.fine || Math.abs(f.r0 - 0.017) > 1e-6) continue;
    F.splice(i, 1);
    const d = sub(f.b, f.a),
      l = len(d),
      dn = [0, -1, 0],
      bow = v(0.05, 0.3) * l,
      g = (t, y) => add(add(f.a, d, t), dn, y),
      sl = kind === 2 ? 0.86 : 1;
    const p = [g(0, 0), g(0.34, -bow * 0.25), g(0.62, -bow * 0.1), g(0.84, bow * 0.35), g(1, bow * 0.95)];
    const w = [0.0125, 0.0105, 0.0095, 0.0082, 0.0045].map(x => x * sl * v(0.93, 1.08));
    for (let k = 0; k < 4; k++) {
      cap(p[k], p[k + 1], w[k], w[k + 1], f.bone);
      if (k) cap(p[k], add(p[k], dn, -0.003), w[k] * 1.28, w[k] * 1.2, f.bone);
    }
  }
}
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
export function meshBody(kind) {
  if (kind === 10) return person();
  if (kind === 12) return tangle(skeleton(12));
  if (!kind) return meshScreamer(skeleton(0));
  const U = SCULPT(kind) ? sculpt(kind, skeleton(kind)) : null;
  const S = skeleton(kind),
    caps = [...S.B.map((b, i) => ({ ...b, bone: i })), ...S.F],
    h = U ? (kind === 5 ? 0.0098 : kind === 8 ? 0.0088 : 0.0076) : 0.0122;
  let lo = [9, 9, 9],
    hi = [-9, -9, -9];
  if (U)
    for (const p of U.parts)
      for (let k = 0; k < 3; k++) {
        lo[k] = Math.min(lo[k], p.lo[k] - 0.03);
        hi[k] = Math.max(hi[k], p.hi[k] + 0.03);
      }
  else
    for (const c of caps)
      for (const p of [c.a, c.b])
        for (let k = 0; k < 3; k++) {
          lo[k] = Math.min(lo[k], p[k] - 0.13);
          hi[k] = Math.max(hi[k], p[k] + 0.13);
        }
  const n = lo.map((v, k) => Math.ceil((hi[k] - v) / h) + 1),
    f = new Float32Array(n[0] * n[1] * n[2]).fill(0.12),
    cav = new Float32Array(f.length),
    id = (i, j, k) => (k * n[1] + j) * n[0] + i;
  const smin = (a, b, k) => {
    const t = Math.max(k - Math.abs(a - b), 0) / k;
    return Math.min(a, b) - t * t * k * 0.25;
  };
  const wob = (x, y, z) => Math.sin(x * 41 + y * 17) * Math.sin(y * 37 - z * 23) * Math.sin(z * 43 + x * 11);
  let ct = 0;
  const cdn = (c, x, y, z) => {
    const a = c.a,
      b = c.b,
      ux = b[0] - a[0],
      uy = b[1] - a[1],
      uz = b[2] - a[2];
    x -= a[0];
    y -= a[1];
    z -= a[2];
    const t = (ct = Math.max(0, Math.min(1, (x * ux + y * uy + z * uz) / (ux * ux + uy * uy + uz * uz))));
    x -= ux * t;
    y -= uy * t;
    z -= uz * t;
    return Math.sqrt(x * x + y * y + z * z) - (c.r0 + (c.r1 - c.r0) * t);
  };
  const paint = (a, b, m, fn) => {
    const l = [0, 1, 2].map(k => Math.max(0, Math.floor((Math.min(a[k], b[k]) - m - lo[k]) / h))),
      u = [0, 1, 2].map(k => Math.min(n[k] - 1, Math.ceil((Math.max(a[k], b[k]) + m - lo[k]) / h)));
    for (let k = l[2]; k <= u[2]; k++)
      for (let j = l[1]; j <= u[1]; j++)
        for (let i = l[0]; i <= u[0]; i++) fn(id(i, j, k), [lo[0] + i * h, lo[1] + j * h, lo[2] + k * h]);
  };
  if (U) {
    // limb by limb, so a hand never melts into the hip it hangs beside
    const g = new Float32Array(f.length);
    for (const G of [...new Set(U.parts.map(p => p.g))].sort((a, b) => a - b)) {
      g.fill(0.12);
      const ps = U.parts.filter(p => p.g === G),
        a = [9, 9, 9],
        b = [-9, -9, -9];
      for (const p of ps) {
        for (let k = 0; k < 3; k++) {
          a[k] = Math.min(a[k], p.lo[k]);
          b[k] = Math.max(b[k], p.hi[k]);
        }
        paint(p.lo, p.hi, 0.035, (q, x) => {
          const d = p.d(x[0], x[1], x[2]);
          if (d < 0.1) g[q] = smin(g[q], d, p.k);
        });
      }
      paint(a, b, 0.04, q => {
        if (g[q] < 0.1) f[q] = smin(f[q], g[q], G === 9 ? 0.022 : 0.026);
      });
    }
    const cl = DRESSED(kind);
    for (let k = 0, q = 0; k < n[2]; k++)
      for (let j = 0; j < n[1]; j++)
        for (let i = 0; i < n[0]; i++, q++) {
          const d = f[q];
          if (d > 0.03 || d < -0.03) continue;
          const x = lo[0] + i * h,
            y = lo[1] + j * h,
            z = lo[2] + k * h,
            ax = Math.abs(x);
          if (cl) {
            if (y > 0.09 && y < FOLK[kind].sh + 0.02 && !(ax > 0.24 && y < 0.9)) {
              const e = (c, w) => Math.exp(-(((y - c) / w) ** 2)),
                arm = ax > 0.2 ? 1 : 0;
              f[q] =
                d +
                0.0032 *
                  Math.sin(y * 105 + Math.sin(x * 40 + z * 31) * 1.6) *
                  (arm
                    ? 0.4 + 1.2 * e(1.13, 0.06)
                    : 0.25 + 0.9 * e(0.52, 0.07) + 0.9 * e(0.13, 0.05) + 0.5 * e(0.9, 0.05) + 0.5 * e(1.06, 0.05));
            }
          } else
            f[q] =
              d +
              wob(x, y, z) * (kind === 6 ? 0.0016 : kind === 5 ? 0.0024 : kind === 7 ? 0.0026 : 0.004) +
              (kind === 7 || kind === 9
                ? 0.0013 * Math.sin((ax * 1.6 + z) * 330 + Math.sin(y * 19) * 3) * (y < FOLK[kind].n - 0.07 ? 1 : 0)
                : 0);
        }
    for (const c of U.cuts) {
      const w = Math.min(...c.r);
      paint(c.c, c.c, Math.max(...c.r) + 0.03, (q, p) => {
        const x = (p[0] - c.c[0]) / c.r[0],
          y = (p[1] - c.c[1]) / c.r[1],
          z = (p[2] - c.c[2]) / c.r[2],
          a = Math.hypot(x, y, z),
          b = Math.hypot(x / c.r[0], y / c.r[1], z / c.r[2]) || 1,
          d = Math.max(-w, (a * (a - 1)) / b);
        if (d > 0.03) return;
        f[q] = -smin(-f[q], d, c.k);
        if (c.dark) cav[q] = Math.max(cav[q], c.dark * Math.max(0, Math.min(1, 1 - (d + 0.002) / 0.012)));
      });
    }
    for (const p of U.parts)
      if (p.k <= 0.003)
        paint(p.lo, p.hi, 0.012, (q, x) => {
          const d = p.d(x[0], x[1], x[2]);
          if (d < 0.012) {
            f[q] = Math.min(f[q], d);
            if (d < 0.004) cav[q] = p.k < 0.0015 ? cav[q] * 0.3 : 0;
          }
        }); // eyes and teeth sit in front of the dark
  } else
    for (const c of caps)
      paint(c.a, c.b, c.fine ? c.r0 + c.r1 + 0.035 : 0.2, (q, p) => {
        let d = cdn(c, p[0], p[1], p[2]);
        if (d > 0.12 + (c.fine ? 0.03 : 0.09)) return;
        const t = ct;
        const am = DRESSED(kind)
          ? 0.002
          : kind === 2 || kind === 5
            ? 0.005
            : kind === 3 || kind === 6
              ? 0.004
              : kind > 6
                ? 0.011
                : 0.009;
        if (!kind && c.bone < 2 && c.r0 > 0.06) {
          const ax = kind ? p[1] : p[2];
          d += Math.sin(ax * 78) * (kind === 2 ? 0.007 : kind ? 0.0025 : 0.009) * Math.max(0, 1 - Math.abs(t - 0.5));
          if (!kind) d += 0.025 * Math.exp(-(p[0] * p[0]) * 300) * (p[1] < 0.85 ? 1 : -0.6);
        }
        if (c.r0 > 0.025) d += wob(p[0], p[1], p[2]) * am;
        if (!kind && c.r0 > 0.02 && !c.head && !c.limb && !c.fine)
          d -= 0.012 * Math.exp(-Math.pow((Math.min(t, 1 - t) * len(sub(c.b, c.a))) / 0.035, 2));
        f[q] = smin(
          f[q],
          d,
          c.fine
            ? c.r0 < 0.013
              ? 0.012
              : 0.02
            : c.limb
              ? 0.03
              : c.r0 < 0.02
                ? 0.018
                : c.head
                  ? 0.05
                  : kind
                    ? 0.08
                    : 0.055,
        );
      });
  if (kind === 2) {
    const m2 = [0, 2.03, 0.68];
    paint(m2, m2, 0.3, (q, p) => {
      const d = (Math.hypot(p[0] / 0.016, (p[1] - 2.02) / 0.088, (p[2] - 0.74) / 0.2) - 1) * 0.016;
      f[q] = Math.max(f[q], -d);
      cav[q] = Math.max(cav[q], Math.max(0, Math.min(1, 1 - (d + 0.002) / 0.018)));
      for (const s of [-1, 1]) {
        const e = (Math.hypot((p[0] - s * 0.047) / 0.02, (p[1] - 2.095) / 0.017, (p[2] - 0.575) / 0.026) - 1) * 0.017;
        if (e < 0.02) {
          const k = 0.012,
            t = Math.max(k - Math.abs(-e - f[q]), 0) / k;
          f[q] = Math.max(f[q], -e) + t * t * k * 0.25;
        }
      }
    });
  }
  const { P, C, I, N } = nets(f, cav, n, lo, h),
    nv = P.length;
  const pos = new Float32Array(nv * 3),
    nor = new Float32Array(nv * 3),
    W = new Float32Array(nv * 4),
    CC = new Float32Array(nv * 2);
  const ss = (a, b, x) => {
      const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
      return t * t * (3 - 2 * t);
    },
    along2 = (b, p) => {
      const d = sub(b.b, b.a),
        l = len(d),
        v = sub(p, b.a),
        t = dot(v, d) / l;
      return [t, Math.sqrt(Math.max(0, dot(v, v) - t * t)), l];
    };
  const bind = p => {
    let bd = 9,
      bp = null;
    for (const c of U.parts) {
      if (
        p[0] < c.lo[0] - 0.03 ||
        p[0] > c.hi[0] + 0.03 ||
        p[1] < c.lo[1] - 0.03 ||
        p[1] > c.hi[1] + 0.03 ||
        p[2] < c.lo[2] - 0.03 ||
        p[2] > c.hi[2] + 0.03
      )
        continue;
      const d = c.d(p[0], p[1], p[2]);
      if (d < bd) {
        bd = d;
        bp = c;
      }
    }
    const B = S.B,
      L = S.L,
      G = bp ? bp.g : 0,
      o = FOLK[kind];
    if (kind === 9 && p[0] < -0.09 && p[1] > o.sh + 0.03 && G !== 1 && G !== 2) return [1, 1, 1, 0];
    if (G === 9) return [o ? 2 : 3, o ? 1 : 2, 1, 0];
    if (G > 0) {
      const l = L[G - 1],
        [t, , ln] = along2(B[l.ids[0]], p),
        [t1, , l1] = along2(B[l.ids[1]], p);
      if (t1 > l1 * 0.5) {
        const w = ss(l1 - 0.025, l1 + 0.025, t1);
        return [l.ids[1], l.ids[2], 1 - w, w];
      }
      if (t > ln * 0.55 || t1 > 0) {
        const w = ss(-0.05, 0.05, t1);
        return [l.ids[0], l.ids[1], 1 - w, w];
      }
      const w = ss(-0.09, 0.09, t);
      return [l.par, l.ids[0], 1 - w, w];
    }
    let bi = -1,
      bw = 0;
    L.forEach(l => {
      const [t, d] = along2(B[l.ids[0]], p),
        w = ss(-0.09, 0.09, t) * (1 - ss(0.075, 0.15, d));
      if (w > bw) {
        bw = w;
        bi = l;
      }
    });
    if (bw > 0.04) return [bi.par, bi.ids[0], 1 - bw, bw];
    if (!o) {
      const z = p[2];
      if (z > 0.2) {
        const w = ss(0.24, 0.44, z);
        return [1, 2, 1 - w, w];
      }
      const w = ss(-0.17, 0.07, z);
      return [0, 1, 1 - w, w];
    }
    const m = B[0].b[1],
      y = p[1];
    if (y > o.sh) {
      const w = ss(o.sh + 0.07, o.n, y);
      return [1, 2, 1 - w, w];
    }
    const w = ss(m - 0.1, m + 0.1, y);
    return [0, 1, 1 - w, w];
  };
  if (U)
    for (let q = 0; q < nv; q++) {
      pos.set(P[q], q * 3);
      nor.set(nrm(N[q]), q * 3);
      W.set(bind(P[q]), q * 4);
      CC[q * 2] = C[q];
    }
  else
    for (let q = 0; q < nv; q++) {
      const nn = nrm(N[q]);
      pos.set(P[q], q * 3);
      nor.set(nn, q * 3);
      let a = [9, 0],
        b = [9, 0];
      const [px, py, pz] = P[q];
      caps.forEach(c => {
        const d = cdn(c, px, py, pz) + (c.bone > 3 && c.r0 < 0.02 ? 0.004 : 0);
        if (c.bone === a[1] && a[0] < 9) {
          if (d < a[0]) a[0] = d;
          return;
        }
        if (d < a[0]) {
          b = a;
          a = [d, c.bone];
        } else if (d < b[0]) b = [d, c.bone];
      });
      const t = Math.max(0, 0.5 - (b[0] - a[0]) / 0.09);
      W.set([a[1], b[1], 1 - t, t], q * 4);
      CC[q * 2] = C[q];
    }
  curve(P, nor, I, CC);
  return { pos, nor, W, C: CC, I: new Uint32Array(I) };
}
