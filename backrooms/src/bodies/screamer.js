// The screamer. Somebody's arms, dragging the rest of it: a long wet body with no legs, a neck, and one head that comes apart along both diagonals.
// Bones: 0 belly, 1 chest, 2 neck, 3 skull, 4-9 arms, 10-14 tail, then 15-18 the four jaws, 19-22 two tongues (root and tip), which hang off bone 3.
import { nets, curve } from '../core/nets.js';
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k],
  sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  len = a => Math.hypot(a[0], a[1], a[2]);
const nrm = a => {
    const l = len(a) || 1;
    return [a[0] / l, a[1] / l, a[2] / l];
  },
  cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  ss = (a, b, x) => {
    const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
const TAIL = [
    [0, 0.26, -0.35],
    [0, 0.19, -0.65],
    [0, 0.14, -0.95],
    [0, 0.1, -1.25],
    [0, 0.07, -1.55],
    [0, 0.05, -1.85],
  ],
  TR = [0.17, 0.145, 0.115, 0.08, 0.05, 0.03],
  HS = 1.22;
const O = [0, 1.345, 0.465],
  place = p => [O[0] + p[0] * HS, O[1] + p[1] * HS, O[2] + p[2] * HS]; // the head's own space: forwards is z
const JAW = [
    [1, 1],
    [-1, 1],
    [-1, -1],
    [1, -1],
  ].map(([x, y], i) => ({
    u: [x * Math.SQRT1_2, y * Math.SQRT1_2],
    t: [y * Math.SQRT1_2, -x * Math.SQRT1_2],
    l: y > 0 ? 1 : 0.93,
    b: 15 + i,
  })),
  HINGE = [0.078, 0.075]; // each one is carved pointing up and then turned to its own diagonal
const petal = (J, p) => [
  J.t[0] * p[0] + J.u[0] * p[1],
  J.t[1] * p[0] + J.u[1] * p[1],
  HINGE[1] + (p[2] - HINGE[1]) * J.l,
];
const ROOT = s => [s * 0.017, -0.004, 0.05],
  MID = s => [s * 0.03, -0.11, 0.5]; // where a tongue starts, and where it begins to hang
const EYE = [
  [0.112, 0.044, 0.052, 0.0235],
  [0.121, -0.004, 0.07, 0.02],
  [-0.11, 0.048, 0.054, 0.0225],
  [-0.119, -0.001, 0.072, 0.019],
]; // two a side, one over the other, in the gaps between the jaws
export const EYES0 = [3, ...EYE.map(e => place([e[0] * 1.14, e[1], e[2] + 0.006]))];
export function screamerBones(B, limb) {
  B.push(
    { a: TAIL[0], b: [0, 0.48, 0], r0: 0.1, r1: 0.1 },
    { a: [0, 0.48, 0], b: [0, 0.9, 0.26], r0: 0.1, r1: 0.1 },
    { a: [0, 0.9, 0.26], b: [0, 1.335, 0.435], r0: 0.1, r1: 0.1 },
    { a: [0, 1.335, 0.435], b: [0, 1.335, 0.695], r0: 0.1, r1: 0.1, head: 1 },
  );
  for (const s of [1, -1])
    limb([s * 0.165, 0.845, 0.2], [s * 0.36, -0.86, 0.3], [0.47, 0.5, 0.22], [0.05, 0.04, 0.03, 0.02], 1, {
      foot: [s * 0.47, 0.5],
    });
  for (let i = 0; i < 5; i++) B.push({ a: TAIL[i], b: TAIL[i + 1], r0: 0.1, r1: 0.1 });
}
export function meshScreamer(S) {
  const B = S.B;
  let sd = 11;
  const q = () => {
      const v = Math.sin(++sd * 12.9898) * 43758.5453;
      return v - Math.floor(v);
    },
    v = (a, b) => a + (b - a) * q(),
    out = { pos: [], nor: [], W: [], C: [], I: [] };
  // parts. tube: cross-sections [x, y, z, sideways, over, under] along a curve; ball; web: a thin sheet between three points
  const box = (ps, R) => ({
    lo: [0, 1, 2].map(i => Math.min(...ps.map(p => p[i])) - R),
    hi: [0, 1, 2].map(i => Math.max(...ps.map(p => p[i])) + R),
  });
  const tube = (K, o = {}) => {
    const n = K.length - 1,
      sub8 = o.n || 5,
      R = [],
      at = (i, t) => {
        const a = K[Math.max(0, i - 1)],
          b = K[i],
          c = K[i + 1],
          d = K[Math.min(n, i + 2)];
        return b.map((_, k) => {
          const m0 = (c[k] - a[k]) / 2,
            m1 = (d[k] - b[k]) / 2,
            t2 = t * t,
            t3 = t2 * t,
            r = b[k] * (2 * t3 - 3 * t2 + 1) + m0 * (t3 - 2 * t2 + t) + c[k] * (3 * t2 - 2 * t3) + m1 * (t3 - t2);
          return k > 2 ? Math.max(0.0008, r) : r;
        });
      };
    for (let i = 0; i < n; i++) for (let j = 0; j < sub8; j++) R.push(at(i, j / sub8));
    R.push(K[n]);
    const seg = [];
    for (let i = 0; i < R.length - 1; i++) {
      const a = R[i],
        b = R[i + 1],
        d = nrm(sub(b, a)),
        L = len(sub(b, a));
      if (L < 1e-5) continue;
      const u = nrm(
          sub(
            o.side || [1, 0, 0],
            d.map(x => x * dot(o.side || [1, 0, 0], d)),
          ),
        ),
        f = cross(d, u);
      seg.push({
        ...box([a, b], Math.max(a[3], a[4], a[5], b[3], b[4], b[5])),
        d: (x, y, z) => {
          x -= a[0];
          y -= a[1];
          z -= a[2];
          const t0 = x * d[0] + y * d[1] + z * d[2],
            t = Math.max(0, Math.min(L, t0)),
            w = t / L,
            m = k => a[k] + (b[k] - a[k]) * w,
            X = x * u[0] + y * u[1] + z * u[2],
            Z = x * f[0] + y * f[1] + z * f[2],
            rx = m(3),
            rz = Z > 0 ? m(4) : m(5),
            l = Math.hypot(X, Z),
            Q = Math.hypot(X / rx, Z / rz),
            r = Q > 1e-4 ? l * (1 - 1 / Q) : -Math.min(rx, rz),
            ov = t0 - t;
          return ov ? Math.hypot(Math.max(r, 0), ov) : Math.max(r, -Math.min(rx, rz));
        },
      });
    }
    return {
      seg,
      k: o.k ?? 0.02,
      b: o.b,
      lo: [0, 1, 2].map(i => Math.min(...seg.map(s => s.lo[i]))),
      hi: [0, 1, 2].map(i => Math.max(...seg.map(s => s.hi[i]))),
    };
  };
  const ball = (c, r, o = {}) => {
    const s = {
      ...box([c], Math.max(...r)),
      d: (x, y, z) => {
        x -= c[0];
        y -= c[1];
        z -= c[2];
        const a = Math.hypot(x / r[0], y / r[1], z / r[2]);
        return a < 1e-4
          ? -Math.min(...r)
          : (a * (a - 1)) / Math.hypot(x / r[0] / r[0], y / r[1] / r[1], z / r[2] / r[2]);
      },
    };
    return { seg: [s], k: o.k ?? 0.02, b: o.b, lo: s.lo, hi: s.hi };
  };
  const cap = (a, b, r0, r1, o) =>
    tube(
      [
        [...a, r0, r0, r0],
        [...b, r1, r1, r1],
      ],
      { n: 1, ...o },
    );
  const web = (a, b, c, r, o = {}) => {
    const ab = sub(b, a),
      bc = sub(c, b),
      ca = sub(a, c),
      N = nrm(cross(ab, sub(c, a))),
      e = [
        [a, ab],
        [b, bc],
        [c, ca],
      ],
      s = {
        ...box([a, b, c], r),
        d: (x, y, z) => {
          const p = [x, y, z];
          let inn = true,
            m = 9;
          for (const [o, d] of e) {
            const w = sub(p, o);
            if (dot(cross(d, w), N) < 0) inn = false;
            const t = Math.max(0, Math.min(1, dot(w, d) / dot(d, d)));
            m = Math.min(
              m,
              len(
                sub(
                  w,
                  d.map(x => x * t),
                ),
              ),
            );
          }
          return (inn ? Math.abs(dot(sub(p, a), N)) : m) - r;
        },
      };
    return { seg: [s], k: o.k ?? 0.006, b: o.b, lo: s.lo, hi: s.hi };
  };
  const smin = (a, b, k) => {
    const t = Math.max(k - Math.abs(a - b), 0) / k;
    return Math.min(a, b) - t * t * k * 0.25;
  };
  // mesh one lot of parts at its own fineness, and hang it on its bones. mat: 0 skin, 3 tongue and gums, 5 teeth and nails, 7 fin, 9 eye
  function lay(parts, h, mat, { xf, flip, cuts = [], rough = 0, code } = {}) {
    const lo = [0, 1, 2].map(i => Math.min(...parts.map(p => p.lo[i])) - 0.03),
      hi = [0, 1, 2].map(i => Math.max(...parts.map(p => p.hi[i])) + 0.03),
      n = lo.map((a, i) => Math.ceil((hi[i] - a) / h) + 1),
      f = new Float32Array(n[0] * n[1] * n[2]).fill(0.1),
      g = new Float32Array(f.length).fill(0.1),
      cav = new Float32Array(f.length);
    const paint = (a, b, m, fn) => {
      const l = a.map((x, i) => Math.max(0, Math.floor((x - m - lo[i]) / h))),
        u = b.map((x, i) => Math.min(n[i] - 1, Math.ceil((x + m - lo[i]) / h)));
      for (let k = l[2]; k <= u[2]; k++)
        for (let j = l[1]; j <= u[1]; j++)
          for (let i = l[0], id = (k * n[1] + j) * n[0] + i; i <= u[0]; i++, id++)
            fn(id, lo[0] + i * h, lo[1] + j * h, lo[2] + k * h);
    };
    for (const p of parts) {
      const M = 0.03;
      for (const s of p.seg)
        paint(s.lo, s.hi, M, (id, x, y, z) => {
          const d = s.d(x, y, z);
          if (d < g[id]) g[id] = d;
        });
      paint(p.lo, p.hi, M, id => {
        if (g[id] < 0.1) {
          f[id] = p.k > 0.001 ? smin(f[id], g[id], p.k) : Math.min(f[id], g[id]);
          g[id] = 0.1;
        }
      });
    }
    if (rough)
      paint(lo, hi, 0, (id, x, y, z) => {
        if (Math.abs(f[id]) < 0.03)
          f[id] += rough * Math.sin(x * 41 + y * 17) * Math.sin(y * 37 - z * 23) * Math.sin(z * 43 + x * 11);
      });
    for (const c of cuts)
      for (const s of c.seg)
        paint(s.lo, s.hi, 0.03, (id, x, y, z) => {
          const d = s.d(x, y, z);
          if (d > 0.03) return;
          f[id] = -smin(-f[id], d, c.k);
          if (c.dark) cav[id] = Math.max(cav[id], c.dark * Math.max(0, Math.min(1, 1 - (d + 0.002) / 0.012)));
        });
    const { P, C, I, N } = nets(f, cav, n, lo, h),
      nv = P.length,
      nor = new Float32Array(nv * 3),
      CC = new Float32Array(nv * 2),
      W = [],
      pos = [],
      base = out.pos.length / 3;
    for (let i = 0; i < nv; i++) nor.set(nrm(N[i]), i * 3);
    curve(P, nor, I, CC);
    for (let i = 0; i < nv; i++) {
      const p = P[i];
      let bd = 9,
        bp = parts[0];
      for (const c of parts) {
        if ([0, 1, 2].some(k => p[k] < c.lo[k] - 0.03 || p[k] > c.hi[k] + 0.03)) continue;
        for (const s of c.seg) {
          if ([0, 1, 2].some(k => p[k] < s.lo[k] - 0.02 || p[k] > s.hi[k] + 0.02)) continue;
          const d = s.d(...p);
          if (d < bd) {
            bd = d;
            bp = c;
          }
        }
      }
      W.push(...bp.b(p));
      if (code) CC[i * 2 + 1] = code(p);
      CC[i * 2] = mat || C[i];
      pos.push(...(xf ? xf(p) : p));
      if (xf) {
        const o = xf([0, 0, 0]),
          m = nrm(sub(xf([nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2]]), o));
        nor.set(m, i * 3);
      }
    }
    for (const [k, a] of [
      ['pos', pos],
      ['nor', nor],
      ['W', W],
      ['C', CC],
    ])
      for (const x of a) out[k].push(x);
    for (let i = 0; i < I.length; i += 3)
      out.I.push(base + I[i], base + I[i + (flip ? 2 : 1)], base + I[i + (flip ? 1 : 2)]);
  }
  function cones(L, { xf = p => p, flip } = {}) {
    const M = 8;
    for (const { K, b } of L) {
      const n = K.length - 1,
        N3 = 3,
        base = out.pos.length / 3,
        at = (i, t) =>
          K[i].map((a, k) => {
            const c = K[i + 1][k],
              p = (K[i - 1] || K[i])[k],
              q = (K[i + 2] || K[i + 1])[k],
              m0 = (c - p) / 2,
              m1 = (q - a) / 2,
              t2 = t * t,
              t3 = t2 * t;
            return a * (2 * t3 - 3 * t2 + 1) + m0 * (t3 - 2 * t2 + t) + c * (3 * t2 - 2 * t3) + m1 * (t3 - t2);
          }),
        R = [];
      for (let i = 0; i < n; i++) for (let j = 0; j < N3; j++) R.push(at(i, j / N3));
      R.push(K[n]);
      const O = xf([0, 0, 0]);
      R.forEach((c, i) => {
        const d = nrm(sub(R[Math.min(R.length - 1, i + 1)], R[Math.max(0, i - 1)])),
          u = nrm(cross(d, Math.abs(d[0]) > 0.8 ? [0, 0, 1] : [1, 0, 0])),
          f = cross(d, u),
          sl =
            (R[Math.max(0, i - 1)][3] - R[Math.min(R.length - 1, i + 1)][3]) /
            Math.max(1e-4, len(sub(R[Math.min(R.length - 1, i + 1)], R[Math.max(0, i - 1)])));
        for (let k = 0; k < M; k++) {
          const a = (k / M) * 6.28319,
            e = add(
              u.map(x => x * Math.cos(a)),
              f,
              Math.sin(a),
            ),
            p = add(c, e, Math.max(0.0004, c[3]));
          out.pos.push(...xf(p));
          out.nor.push(...nrm(sub(xf(add(e, d, sl)), O)));
          out.W.push(...b(p));
          out.C.push(5, 0);
        }
      });
      for (let i = 0; i < R.length - 1; i++)
        for (let k = 0; k < M; k++) {
          const a = base + i * M + k,
            b1 = base + i * M + ((k + 1) % M),
            c = a + M,
            e = b1 + M;
          out.I.push(...(flip ? [a, c, b1, b1, c, e] : [a, b1, c, b1, e, c]));
        }
    }
  } // teeth and nails: too fine for a grid, so each is turned on its own
  // ---- the body
  const J = [...TAIL.slice().reverse(), [0, 0.48, 0], [0, 0.9, 0.26], [0, 1.335, 0.435]],
    JB = [14, 13, 12, 11, 10, 0, 1, 2];
  const along = (b, p) => {
    const d = sub(b.b, b.a),
      l = len(d),
      w = sub(p, b.a),
      t = dot(w, d) / l;
    return [t, Math.sqrt(Math.max(0, dot(w, w) - t * t)), l];
  };
  const onArm = p => {
    const a = p[0] > 0 ? 4 : 7,
      [t, d] = along(B[a], p),
      w = 0.7 * ss(-0.05, 0.13, t) * (1 - ss(0.052, 0.1, d));
    return [a, w];
  };
  const spine = p => {
    const [a, w] = onArm(p);
    if (w > 0.03) return [1, a, 1 - w, w];
    let b = 0,
      bd = 9,
      bt = 0;
    for (let i = 0; i < 8; i++) {
      const d = sub(J[i + 1], J[i]),
        t = Math.max(0, Math.min(1, dot(sub(p, J[i]), d) / dot(d, d))),
        l = len(sub(p, add(J[i], d, t)));
      if (l < bd) {
        bd = l;
        b = i;
        bt = t;
      }
    }
    const o = bt > 0.5 ? Math.min(7, b + 1) : Math.max(0, b - 1),
      k = 0.5 * (1 - ss(0, 0.45, bt > 0.5 ? 1 - bt : bt));
    return [JB[b], JB[o], 1 - k, k];
  };
  const arm = s => p => {
    const a = s > 0 ? 4 : 7,
      [t2, ,] = along(B[a + 2], p),
      [t1, , l1] = along(B[a + 1], p),
      [t0, d0, l0] = along(B[a], p);
    if (t1 > l1 * 0.5) {
      const w = ss(-0.03, 0.03, t2);
      return [a + 1, a + 2, 1 - w, w];
    }
    if (t0 > l0 * 0.5) {
      const w = ss(-0.05, 0.05, t1);
      return [a, a + 1, 1 - w, w];
    }
    const w = Math.max(ss(-0.05, 0.13, t0) * (1 - ss(0.075, 0.17, d0)), ss(0.12, 0.2, t0));
    return [1, a, 1 - w, w];
  };
  const skin = [],
    nails = [],
    t = (y, z, a, b, c) => [0, y, z, a, b, c];
  skin.push(
    tube(
      [
        t(0.05, -1.85, 0.012, 0.012, 0.012),
        t(0.07, -1.55, 0.042, 0.046, 0.038),
        t(0.1, -1.25, 0.07, 0.074, 0.062),
        t(0.14, -0.95, 0.102, 0.108, 0.09),
        t(0.19, -0.65, 0.132, 0.14, 0.118),
        t(0.26, -0.35, 0.15, 0.16, 0.14),
        t(0.4, -0.1, 0.152, 0.158, 0.15),
        t(0.6, 0.08, 0.162, 0.15, 0.16),
        t(0.78, 0.185, 0.178, 0.142, 0.16),
        t(0.92, 0.265, 0.15, 0.122, 0.135),
        t(1.06, 0.325, 0.112, 0.1, 0.104),
        t(1.2, 0.38, 0.098, 0.092, 0.092),
        t(1.3, 0.42, 0.096, 0.092, 0.092),
        t(1.365, 0.455, 0.08, 0.076, 0.076),
      ],
      { b: spine, n: 6 },
    ),
  );
  for (let i = 0; i < 7; i++) {
    const y = 0.56 + i * 0.052,
      z = 0.055 + i * 0.032;
    for (const s of [-1, 1]) {
      const K = [];
      for (let k = 0; k < 6; k++) {
        const a = 0.55 + k * 0.42,
          R = 0.172 - Math.abs(i - 4) * 0.006;
        K.push([
          s * Math.sin(a) * R,
          y - Math.cos(a) * -0.05 - k * 0.016,
          z - Math.cos(a) * R * 0.8,
          0.012,
          0.012,
          0.012,
        ]);
      }
      skin.push(tube(K, { b: spine, k: 0.026, n: 2, side: [0, 1, 0] }));
    }
  } // ribs
  for (let i = 0; i < 26; i++) {
    const a = i / 25,
      k = a * 7.7,
      j = Math.min(7, k | 0),
      w = k - j,
      p = add(J[j], sub(J[j + 1], J[j]), w),
      d = nrm(sub(J[j + 1], J[j])),
      up = [0, d[2], -d[1]],
      R =
        [0.03, 0.05, 0.075, 0.108, 0.14, 0.16, 0.15, 0.115, 0.09][j] * (1 - w) +
        [0.05, 0.075, 0.108, 0.14, 0.16, 0.15, 0.115, 0.09, 0.09][j] * w,
      c = add(p, up, R * 0.92),
      l = 0.02 + 0.03 * Math.sin(Math.min(1, a * 1.1) * 3.1);
    skin.push(cap(c, add(add(c, up, l), d, -l * 0.9), 0.013, 0.004, { b: spine, k: 0.018 }));
  } // the ridge down its back
  for (const s of [1, -1]) {
    const a = s > 0 ? 4 : 7,
      b = arm(s),
      [A, E, H] = [B[a], B[a + 1], B[a + 2]],
      P = (o, x, r, f = r, g = r) => [...add(o.a, sub(o.b, o.a), x), r, f, g];
    skin.push(
      cap([s * 0.06, 0.93, 0.2], [s * 0.17, 0.86, 0.19], 0.05, 0.056, { b: spine, k: 0.05 }),
      tube(
        [
          P(A, -0.1, 0.05),
          P(A, 0.04, 0.062),
          P(A, 0.22, 0.058, 0.066, 0.054),
          P(A, 0.5, 0.043, 0.05, 0.04),
          P(A, 0.82, 0.034),
          P(A, 1, 0.036),
        ],
        { b, k: 0.04 },
      ),
      tube(
        [
          P(E, -0.02, 0.034),
          P(E, 0.06, 0.04, 0.046, 0.036),
          P(E, 0.26, 0.04, 0.044, 0.036),
          P(E, 0.55, 0.029),
          P(E, 0.85, 0.021, 0.024, 0.02),
          P(E, 1, 0.022),
        ],
        { b, k: 0.02 },
      ),
      tube(
        [
          P(H, -0.02, 0.021),
          P(H, 0.35, 0.026, 0.02, 0.02),
          P(H, 0.8, 0.036, 0.02, 0.022),
          P(H, 1, 0.034, 0.017, 0.018),
        ],
        { b, k: 0.016 },
      ),
      ball(add(E.a, [0, 0.004, -0.012]), [0.034, 0.036, 0.036], { b, k: 0.02 }),
    );
    for (let i = 0; i < 5; i++) {
      const x = (i - 2) * 0.55 + s * 0.12,
        th = i === (s > 0 ? 0 : 4),
        L = th ? 0.1 : 0.165 - Math.abs(i - 2) * 0.013,
        d = nrm([Math.sin(x * 0.62), 0, Math.cos(x * 0.62)]),
        r = add(H.b, [d[0] * 0.03, 0.012, d[2] * 0.02]),
        k1 = add(add(r, d, L * 0.42), [0, 0.026, 0]),
        k2 = add(add(r, d, L * 0.78), [0, 0.01, 0]),
        e = add(add(r, d, L), [0, -0.012, 0]);
      skin.push(
        tube(
          [
            [...r, 0.013, 0.013, 0.013],
            [...k1, 0.0135, 0.0135, 0.0135],
            [...k2, 0.011, 0.011, 0.011],
            [...e, 0.008, 0.008, 0.008],
          ],
          { b, k: 0.01, n: 3 },
        ),
      );
      nails.push({
        b,
        K: [
          [...add(e, d, -0.01), 0.0085, 0.0085, 0.0085],
          [...add(add(e, d, 0.02), [0, -0.004, 0]), 0.006, 0.006, 0.006],
          [...add(add(e, d, 0.046), [0, -0.018, 0]), 0.001, 0.001, 0.001],
        ],
      });
    }
  }
  lay(skin, 0.0128, 0, { rough: 0.0034 });
  cones(nails);
  // ---- the head
  const b = () => [3, 3, 1, 0],
    o = { xf: place };
  const SK = [
    tube(
      [
        [0, -0.006, -0.12, 0.078, 0.07, 0.074],
        [0, 0.006, -0.055, 0.108, 0.098, 0.092],
        [0, 0.004, 0.02, 0.118, 0.108, 0.104],
        [0, 0, 0.075, 0.108, 0.102, 0.1],
        [0, 0, 0.112, 0.088, 0.086, 0.086],
      ],
      { b, n: 6 },
    ),
    tube(
      [
        [0, 0.092, -0.07, 0.013, 0.013, 0.013],
        [0, 0.112, 0.0, 0.015, 0.014, 0.014],
        [0, 0.102, 0.07, 0.01, 0.01, 0.01],
      ],
      { b, k: 0.03 },
    ),
  ];
  for (const J of JAW) SK.push(ball(petal(J, [0, 0.078, 0.062]), [0.044, 0.044, 0.05], { b, k: 0.035 })); // the muscle that opens each of them
  for (const e of EYE) {
    const m = Math.sign(e[0]);
    for (const [q2, w] of [
      [1, 0.0088],
      [-1, 0.0064],
    ])
      SK.push(
        tube(
          [
            [e[0] - m * 0.012, e[1] + q2 * e[3] * 0.92, e[2] - 0.034, w * 0.8, w * 0.8, w * 0.8],
            [e[0] + m * 0.008, e[1] + q2 * e[3] * 1.12, e[2], w, w, w],
            [e[0] - m * 0.012, e[1] + q2 * e[3] * 0.8, e[2] + 0.032, w * 0.7, w * 0.7, w * 0.7],
          ],
          { b, k: 0.012, n: 3 },
        ),
      );
  }
  lay(SK, 0.0092, 0, {
    ...o,
    rough: 0.0016,
    cuts: [
      ...EYE.map(e => ({
        dark: 0.25,
        ...ball([e[0] * 1.06, e[1], e[2] + 0.002], [e[3] * 0.74, e[3] * 0.7, e[3] * 0.9], { k: 0.005 }),
      })),
      { ...ball([0, 0, 0.13], [0.066, 0.066, 0.115], { k: 0.012 }), dark: 1 },
    ],
  });
  const ring = (R, z, w, h) => {
    const K = [];
    for (let i = 0; i <= 14; i++) {
      const a = (i / 14) * 6.28319,
        q2 = R * (1 + 0.07 * Math.sin(a * 5 + z * 90)),
        t2 = w * (1 + 0.3 * Math.sin(a * 7 + z * 50));
      K.push([Math.cos(a) * q2, Math.sin(a) * q2, z, t2, t2, t2]);
    }
    return tube(K, { b, n: 2, k: h, side: [0, 0, 1] });
  };
  lay(
    [
      ring(0.074, 0.108, 0.014, 0.012),
      ring(0.06, 0.085, 0.013, 0.012),
      ring(0.046, 0.058, 0.012, 0.012),
      ring(0.03, 0.036, 0.012, 0.012),
    ],
    0.0084,
    3,
    o,
  ); // a throat, in rings, going down
  const OUT = [
    [0, 0.052, 0.04, 0.054, 0.034, 0.022],
    [0, 0.056, 0.1, 0.06, 0.034, 0.018],
    [0, 0.054, 0.17, 0.058, 0.031, 0.015],
    [0, 0.047, 0.26, 0.048, 0.027, 0.013],
    [0, 0.037, 0.35, 0.037, 0.022, 0.011],
    [0, 0.026, 0.43, 0.026, 0.018, 0.01],
    [0, 0.015, 0.49, 0.015, 0.014, 0.009],
    [0, 0.001, 0.525, 0.005, 0.006, 0.006],
  ];
  const edge = (z, m) => {
    const Q = OUT,
      i = Math.max(
        0,
        Q.findIndex((r, k) => k === Q.length - 2 || Q[k + 1][2] > z),
      ),
      t = Math.max(0, Math.min(1, (z - Q[i][2]) / (Q[i + 1][2] - Q[i][2]))),
      r = Q[i].map((a, k) => a + (Q[i + 1][k] - a) * t);
    return [m * r[3] * 0.84, r[1] - r[5] * 0.15, z];
  };
  for (const J of JAW) {
    const xf = p => place(petal(J, p)),
      jb = p => {
        const w = ss(0.035, 0.115, p[2]);
        return [3, J.b, 1 - w, w];
      },
      jo = { xf },
      up = J.u[1] > 0;
    const skinJ = [
      tube(OUT, { b: jb, n: 6 }),
      tube(
        [
          [0, 0.084, 0.08, 0.01, 0.01, 0.01],
          [0, 0.083, 0.18, 0.011, 0.01, 0.01],
          [0, 0.066, 0.3, 0.009, 0.008, 0.008],
          [0, 0.042, 0.42, 0.007, 0.006, 0.006],
        ],
        { b: jb, k: 0.026 },
      ),
    ];
    for (let i = 0; i < 5; i++) {
      const z = 0.12 + i * 0.062,
        w = 0.046 - i * 0.006;
      for (const m of [-1, 1])
        skinJ.push(
          tube(
            [
              [0, OUT[1][1] + 0.03 - i * 0.009, z + 0.02, 0.006, 0.006, 0.006],
              [m * w * 0.6, OUT[1][1] + 0.018 - i * 0.008, z + 0.01, 0.007, 0.007, 0.007],
              [m * w * 1.02, OUT[1][1] - 0.002 - i * 0.007, z - 0.012, 0.005, 0.005, 0.005],
            ],
            { b: jb, k: 0.014, n: 3 },
          ),
        );
    } // plates down the back of it
    lay(skinJ, 0.009, 0, { ...jo, rough: 0.0014 });
    const gum = [
      tube(
        [
          [0, 0.04, 0.05, 0.046, 0.012, 0.016],
          [0, 0.043, 0.11, 0.051, 0.012, 0.016],
          [0, 0.042, 0.18, 0.048, 0.012, 0.014],
          [0, 0.036, 0.27, 0.039, 0.01, 0.012],
          [0, 0.028, 0.36, 0.029, 0.008, 0.01],
          [0, 0.019, 0.44, 0.018, 0.007, 0.008],
          [0, 0.01, 0.485, 0.009, 0.005, 0.005],
        ],
        { b: jb, n: 5 },
      ),
    ];
    for (let i = 0; i < 9; i++) {
      const z = 0.1 + i * 0.038,
        w = 0.044 - i * 0.0038,
        y = 0.032 - i * 0.0024;
      gum.push(
        tube(
          [
            [-w, y + 0.006, z - 0.008, 0.0036, 0.0036, 0.0036],
            [0, y - 0.006, z + 0.01, 0.005, 0.005, 0.005],
            [w, y + 0.006, z - 0.008, 0.0036, 0.0036, 0.0036],
          ],
          { b: jb, k: 0.008, n: 3, side: [0, 0, 1] },
        ),
      );
    }
    lay(gum, 0.0086, 3, jo);
    const te = [],
      tooth = (p, d, l, w) =>
        te.push({
          b: jb,
          K: [
            [...add(p, d, -0.012), w],
            [...add(p, d, l * 0.4), w * 0.82],
            [...add(add(p, d, l), [0, 0, -l * 0.2]), 0.0007],
          ],
        });
    for (let i = 0; i < 16; i++)
      for (const m of [-1, 1]) {
        const z = 0.105 + i * 0.0245 + v(-0.003, 0.003),
          big = i % 4 === 2 ? 1.55 : 1;
        tooth(edge(z, m), nrm([m * 0.16, -1, 0.16]), v(0.017, 0.023) * big * (1 - i * 0.012), 0.005 * big ** 0.5);
      }
    for (let i = 0; i < 6; i++)
      tooth(
        [v(-0.012, 0.012), 0.026 - i * 0.0028, 0.15 + i * 0.05],
        nrm([v(-0.1, 0.1), -1, -0.35]),
        v(0.012, 0.017),
        0.004,
      ); // a row down the middle, pointing back the way it all goes
    tooth([0, 0.006, 0.498], nrm([0, -1, 0.28]), 0.062, 0.009);
    for (const m of [-1, 1]) tooth([m * 0.011, 0.012, 0.47], nrm([m * 0.3, -1, 0.12]), 0.036, 0.0068);
    cones(te, jo);
  }
  // skin between one jaw and the next. Shut, it is folded away; open, it is a sail
  JAW.forEach((A, k) => {
    const Bq = JAW[(k + 1) % 4],
      n = 12,
      m = 10,
      mid = [(A.u[0] + Bq.u[0]) / 2, (A.u[1] + Bq.u[1]) / 2, 0];
    for (const side of [1, -1]) {
      const base = out.pos.length / 3;
      for (let i = 0; i <= n; i++)
        for (let j = 0; j <= m; j++) {
          const u = j / m,
            bow = 4 * u * (1 - u),
            z = 0.055 + (i / n) * (0.215 - 0.095 * bow + 0.012 * Math.sin(u * 19 + k)),
            ea = [A, Bq].map(J => {
              const s = J.t[0] * mid[0] + J.t[1] * mid[1] > 0 ? 1 : -1,
                e = edge(Math.min(0.27, z), s);
              return petal(J, [e[0], e[1] + 0.006, e[2]]);
            }),
            p = ea[0].map((x, q2) => x + (ea[1][q2] - x) * u),
            w = ss(0.035, 0.115, z);
          out.pos.push(...place(add(p, nrm(mid), -0.004 * bow + side * 0.0014)));
          out.nor.push(...nrm(mid).map(x => x * side));
          const h = w * (1 - u),
            h2 = w * u;
          if (w > 0.98 || h + h2 > 0.5) out.W.push(A.b, Bq.b, 1 - u, u);
          else out.W.push(3, u < 0.5 ? A.b : Bq.b, 1 - Math.max(h, h2), Math.max(h, h2));
          out.C.push(7, 0);
        }
      const flip = cross(sub(place(petal(Bq, [0, 1, 0])), place(petal(A, [0, 1, 0]))), [0, 0, 1]);
      const ccw = dot(flip, mid) * side > 0;
      for (let i = 0; i < n; i++)
        for (let j = 0; j < m; j++) {
          const a = base + i * (m + 1) + j,
            c = a + m + 1;
          out.I.push(...(ccw ? [a, a + 1, c, a + 1, c + 1, c] : [a, c, a + 1, a + 1, c, c + 1]));
        }
    }
  });
  // two tongues, with somewhere to be
  for (const s of [1, -1]) {
    const T = s > 0 ? 19 : 21,
      tg = p => {
        const w = ss(0.4, 0.6, p[2] - p[1] * 0.9);
        return [T, T + 1, 1 - w, w];
      },
      x = s,
      K = [
        [...ROOT(s), 0.022, 0.02, 0.02],
        [x * 0.02, -0.01, 0.15, 0.026, 0.021, 0.021],
        [x * 0.024, -0.026, 0.27, 0.027, 0.02, 0.02],
        [x * 0.028, -0.058, 0.39, 0.026, 0.019, 0.019],
        [x * 0.03, -0.115, 0.485, 0.024, 0.02, 0.02],
        [x * 0.034, -0.205, 0.535, 0.022, 0.019, 0.019],
        [x * 0.046, -0.305, 0.53, 0.02, 0.017, 0.017],
        [x * 0.052, -0.395, 0.505, 0.018, 0.015, 0.015],
        [x * 0.046, -0.465, 0.52, 0.017, 0.013, 0.013],
        [x * 0.038, -0.51, 0.555, 0.016, 0.012, 0.012],
      ].map(r => [r[0], r[1], r[2], ...r.slice(3).map(x => x * 0.74)]),
      e = K[9],
      tn = [
        tube(K, { b: tg, n: 6 }),
        tube(
          [
            [e[0], e[1], e[2], 0.016, 0.012, 0.012],
            [e[0], e[1] - 0.022, e[2] + 0.024, 0.025, 0.011, 0.011],
            [e[0], e[1] - 0.036, e[2] + 0.046, 0.022, 0.009, 0.009],
          ],
          { b: tg, k: 0.012, n: 3 },
        ),
      ],
      tc = [];
    for (let i = 0; i < 5; i++) {
      const x = (i - 2) * 0.01 * s,
        sp = (i - 2) * 0.22 * s,
        thumb = i === 0,
        r = [e[0] + x * (thumb ? 1.5 : 1), e[1] - (thumb ? 0.02 : 0.036), e[2] + (thumb ? 0.024 : 0.046)],
        L = thumb ? 0.04 : 0.066 - Math.abs(i - 2.5) * 0.006,
        d = nrm([Math.sin(sp) * (thumb ? 1.7 : 1), -0.62, 0.78]),
        k1 = add(add(r, d, L * 0.5), [0, 0.006, 0.004]),
        f = add(r, d, L);
      tn.push(
        tube(
          [
            [...r, 0.0078, 0.0078, 0.0078],
            [...k1, 0.0076, 0.0076, 0.0076],
            [...f, 0.0056, 0.0056, 0.0056],
          ],
          { b: tg, k: 0.005, n: 3 },
        ),
      );
      tc.push({
        b: tg,
        K: [
          [...add(f, d, -0.006), 0.005],
          [...add(add(f, d, 0.012), [0, -0.002, 0]), 0.0036],
          [...add(add(f, d, 0.028), [0, -0.01, -0.002]), 0.0007],
        ],
      });
    } // each ends in a hand
    lay(tn, 0.0076, 3, o);
    cones(tc, o);
  }
  // fins: long spines, and skin between them eaten away at the edges
  for (const s of [1, -1]) {
    const fin = [],
      sp = [
        [-0.1, 0.4, -0.42],
        [0.42, 0.31, -0.42],
        [0.92, 0.25, -0.4],
        [1.4, 0.215, -0.36],
        [1.88, 0.2, -0.34],
        [2.36, 0.17, -0.3],
      ].map(([a, L, z], i) => {
        const u = [Math.sin(a) * s, Math.cos(a)],
          r = [u[0] * 0.088 + s * 0.012, 0.004 + u[1] * 0.084, -0.034 - i * 0.002],
          d = nrm([u[0], u[1], z * 1.25]);
        return { r, tip: add(add(r, d, L), [0, L * L * 0.22, -L * L * 0.5]), mid: add(r, d, L * 0.52), d, L };
      });
    sp.forEach((c, i) => {
      fin.push(
        tube(
          [
            [...c.r, 0.0115, 0.0115, 0.0115],
            [...c.mid, 0.0075, 0.0075, 0.0075],
            [...add(c.mid, sub(c.tip, c.mid), 0.6), 0.005, 0.005, 0.005],
            [...c.tip, 0.0028, 0.0028, 0.0028],
          ],
          { b, n: 5, k: 0.008 },
        ),
      );
      const n = sp[i + 1];
      if (!n) return;
      const m = (a, b, w) => add(a, sub(b, a), w),
        A = add(c.r, c.d, c.L * 0.8),
        Bb = add(n.r, n.d, n.L * 0.84),
        V = m(add(c.r, c.d, c.L * 0.5), add(n.r, n.d, n.L * 0.56), 0.5),
        Va = m(add(c.r, c.d, c.L * 0.6), V, 0.55),
        Vb = m(add(n.r, n.d, n.L * 0.66), V, 0.55);
      fin.push(
        web(c.r, A, Va, 0.0042, { b }),
        web(c.r, Va, V, 0.0042, { b }),
        web(c.r, V, n.r, 0.0042, { b }),
        web(n.r, V, Vb, 0.0042, { b }),
        web(n.r, Vb, Bb, 0.0042, { b }),
      );
    });
    lay(fin, 0.0086, 7, o);
  }
  lay(
    EYE.map(e => ball(e, [e[3] * 0.84, e[3] * 0.86, e[3] * 1.04], { b, k: 0 })),
    0.0056,
    9,
    {
      ...o,
      code: p => {
        let m = 9,
          x = 0;
        for (const e of EYE) {
          const d = len(sub(p, e));
          if (d < m) {
            m = d;
            x = (p[2] - e[2] - 0.3 * e[3]) / e[3];
          }
        }
        return x;
      },
    },
  );
  return {
    pos: new Float32Array(out.pos),
    nor: new Float32Array(out.nor),
    W: new Float32Array(out.W),
    C: new Float32Array(out.C),
    I: new Uint32Array(out.I),
  };
}
// matrix M, then a turn round an axis (or two, one after the other) and a stretch, about a point fixed in the rest pose
const rot = (a, w) => {
    const c = Math.cos(w),
      s = Math.sin(w),
      k = 1 - c,
      [x, y, z] = a;
    return [
      c + x * x * k,
      y * x * k + z * s,
      z * x * k - y * s,
      x * y * k - z * s,
      c + y * y * k,
      z * y * k + x * s,
      x * z * k + y * s,
      y * z * k - x * s,
      c + z * z * k,
    ];
  },
  mul3 = (A, B) =>
    [0, 1, 2].flatMap(c => [0, 1, 2].map(r => A[r] * B[c * 3] + A[3 + r] * B[c * 3 + 1] + A[6 + r] * B[c * 3 + 2]));
function hang(m, from, to, p, R, s = 1) {
  if (s !== 1) R = R.map(x => x * s);
  const M = m.slice(from * 16, from * 16 + 16),
    T = [0, 1, 2].map(i => p[i] - R[i] * p[0] - R[3 + i] * p[1] - R[6 + i] * p[2]);
  for (let k = 0; k < 4; k++)
    for (let i = 0; i < 4; i++) {
      const v = k < 3 ? [R[k * 3], R[k * 3 + 1], R[k * 3 + 2]] : T;
      m[to * 16 + k * 4 + i] = M[i] * v[0] + M[4 + i] * v[1] + M[8 + i] * v[2] + (k > 2 ? M[12 + i] : 0);
    }
}
const XA = [1, 0, 0],
  YA = [0, 1, 0],
  ZA = [0, 0, 1];
function swell(m, i, a, d, s) {
  const o = i * 16,
    k = s - 1,
    S = [0, 1, 2].map(c => [0, 1, 2].map(r => (c === r ? s : 0) - k * d[c] * d[r])),
    T = [0, 1, 2].map(r => a[r] - S[0][r] * a[0] - S[1][r] * a[1] - S[2][r] * a[2]),
    M = m.slice(o, o + 16);
  for (let c = 0; c < 4; c++)
    for (let r = 0; r < 3; r++) {
      const v = c < 3 ? S[c] : T;
      m[o + c * 4 + r] = M[r] * v[0] + M[4 + r] * v[1] + M[8 + r] * v[2] + (c > 2 ? M[12 + r] : 0);
    }
} // fatter, never longer
export function poseScreamer(g, dt, boneMat) {
  const B = g.S.B,
    m = g.m,
    P = g.p,
    cy = Math.cos(g.yaw),
    sy = Math.sin(g.yaw),
    fo = Math.min(1, g.fold),
    pu = g.puff || 0,
    jw = g.jaw || 0,
    t = g.t,
    root = g.pts[0][0];
  // the tail goes where the body has been. Curled up, it comes round to meet it
  const L = 0.302,
    T = (g.tail ||= []);
  if (!T.length || len(sub(T[0], root)) > 1.5)
    for (let i = 0; i < 5; i++) T[i] = [root[0] - sy * L * (i + 1), root[1], root[2] - cy * L * (i + 1)];
  let p = root;
  for (let i = 0; i < 5; i++) {
    const q = T[i],
      r = TR[i + 1],
      w = Math.sin(t * 5.5 - i * 1.15) * Math.min(0.5, (g.ts || 0) * 0.12) * dt * 3.2;
    if (fo > 0.3) {
      const a = g.yaw + Math.PI + (i + 1) * 0.62,
        k = Math.min(1, dt * 3) * fo;
      q[0] += (P[0] + Math.sin(a) * 0.4 - q[0]) * k;
      q[2] += (P[2] + Math.cos(a) * 0.4 - q[2]) * k;
    }
    q[0] += cy * w;
    q[2] -= sy * w;
    g.clamp?.(q);
    const y = g.flip ? P[1] - r : g.g(q[0], q[2]) + r;
    q[1] += (y - q[1]) * Math.min(1, dt * 9);
    if (!g.flip && q[1] < y) q[1] = y;
    T[i] = add(p, nrm(sub(q, p)), L);
    p = T[i];
  }
  {
    const x = root[0],
      z = root[2];
    if (g.tx !== undefined && dt > 0)
      g.ts = (g.ts || 0) + (Math.min(8, Math.hypot(x - g.tx, z - g.tz) / dt) - (g.ts || 0)) * Math.min(1, dt * 4);
    g.tx = x;
    g.tz = z;
  }
  p = root;
  T.forEach((q, i) => {
    g.pts[10 + i] = [p, q];
    const d = sub(q, p);
    boneMat(m, 10 + i, B[10 + i].a, B[10 + i].b, p, q, Math.atan2(-d[0], -d[2]));
    p = q;
  });
  // full of air: the neck and the chest take most of it
  if (pu > 0.004) {
    const f = 1 + 0.02 * Math.sin(t * 38) * pu;
    [
      [0, 0.42],
      [1, 0.52],
      [2, 0.85],
      [10, 0.28],
      [11, 0.14],
    ].forEach(([i, k]) => swell(m, i, B[i].a, nrm(sub(B[i].b, B[i].a)), (1 + k * pu) * f));
  }
  const h = (g.hd2 ||= [0, 0, 0, 0]),
    u = (g.hd3 ||= [0, 0, 0, 0]);
  if ((g.hdT = (g.hdT || 0) - dt) < 0) {
    g.hdT = 0.2 + Math.random() * 1.5;
    for (let i = 0; i < 4; i++) u[i] = Math.random() < 0.4 ? Math.random() * 0.16 : 0;
    g.tw2 = (Math.random() - 0.5) * 0.3;
  }
  for (let i = 0; i < 4; i++) h[i] += (u[i] - h[i]) * Math.min(1, dt * 9);
  g.tw1 = (g.tw1 || 0) + ((g.tw2 || 0) - (g.tw1 || 0)) * Math.min(1, dt * 6);
  const sh = jw > 0.7 ? 0.03 : 0;
  hang(
    m,
    3,
    3,
    O,
    mul3(
      rot(ZA, g.tw1 + Math.sin(t * 53) * sh),
      rot(XA, -pu * 0.3 * (1 - Math.min(1, jw * 0.8)) + Math.sin(t * 47) * sh),
    ),
  ); // it cocks its head while it thinks about it
  JAW.forEach((J, i) =>
    hang(
      m,
      3,
      J.b,
      place(petal(J, [0, HINGE[0], HINGE[1]])),
      rot(
        [J.t[0], J.t[1], 0],
        -(jw * 1.02 + h[i] * (1 - Math.min(1, jw)) + Math.sin(t * (57 + i * 5) + i * 2) * sh * 1.7),
      ),
    ),
  ); // never quite together
  g.tong = (g.tong || 0) + ((jw > 0.6 ? 1 : 0) - (g.tong || 0)) * Math.min(1, dt * (jw > 0.6 ? 7 : 11));
  [1, -1].forEach((s, i) => {
    const w = t * 9 + i * 1.7,
      k = Math.max(0.02, g.tong),
      r = place(ROOT(s)),
      q = place(MID(s));
    hang(m, 3, 19 + i * 2, r, mul3(rot(YA, s * 0.16 + 0.13 * Math.sin(w)), rot(XA, 0.08 * Math.sin(w * 0.7))), k);
    hang(
      m,
      19 + i * 2,
      20 + i * 2,
      q,
      mul3(
        mul3(rot(YA, 0.15 * Math.sin(w * 1.1 - 0.8)), rot(XA, -0.12 + 0.34 * Math.sin(w * 0.8 + 1))),
        rot(ZA, 0.3 * Math.sin(w * 0.9 - 0.8)),
      ),
    );
  });
}
