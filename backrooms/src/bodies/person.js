// The survey staff. Creatures in here are grown; people are tailored: every part is a lofted surface with its own
// cross-sections, cut like the real garment, with the cloth's folds in the geometry.
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k],
  sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  nrm = a => {
    const l = Math.hypot(...a) || 1;
    return [a[0] / l, a[1] / l, a[2] / l];
  };
const st = (a, b, x) => {
    const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  },
  bell = (x, c, w) => Math.exp(-(((x - c) / w) ** 2)),
  ridge = a => Math.pow(0.5 + 0.5 * Math.sin(a), 2.2) - 0.35;
export const ARM = { root: [0.174, 1.437, -0.005], dir: nrm([0.24, -0.97, 0.02]), ls: [0.29, 0.265, 0.1] },
  LEG = { root: [0.096, 0.93, 0], ls: [0.425, 0.415, 0.09] },
  HY = 0.1; // HY: the head is drawn 10 cm high, then lowered
// Torso and hood, bottom to top: y, half width, front, back, z
const TORSO = [
  [0.8, 0.012, 0.012, 0.012, 0.0],
  [0.808, 0.06, 0.06, 0.065, 0],
  [0.825, 0.112, 0.092, 0.102, 0],
  [0.86, 0.16, 0.118, 0.13, 0],
  [0.91, 0.18, 0.128, 0.143, 0],
  [0.97, 0.18, 0.128, 0.138, 0],
  [1.02, 0.166, 0.121, 0.122, 0],
  [1.045, 0.158, 0.116, 0.114, 0],
  [1.075, 0.172, 0.134, 0.126, 0],
  [1.13, 0.177, 0.138, 0.13, 0],
  [1.22, 0.176, 0.136, 0.13, 0],
  [1.32, 0.186, 0.14, 0.134, 0],
  [1.39, 0.19, 0.134, 0.134, -0.002],
  [1.44, 0.188, 0.12, 0.126, -0.004],
  [1.475, 0.18, 0.106, 0.116, -0.004],
  [1.505, 0.15, 0.093, 0.101, -0.003],
  [1.535, 0.108, 0.086, 0.091, 0.0],
  [1.565, 0.09, 0.084, 0.088, 0.003],
  [1.6, 0.087, 0.084, 0.092, 0.004],
  [1.65, 0.09, 0.09, 0.098, 0.002],
  [1.7, 0.0925, 0.094, 0.102, 0],
  [1.74, 0.091, 0.092, 0.102, -0.001],
  [1.775, 0.082, 0.083, 0.094, -0.003],
  [1.8, 0.067, 0.068, 0.079, -0.005],
  [1.818, 0.045, 0.046, 0.054, -0.006],
  [1.827, 0.02, 0.02, 0.024, -0.007],
  [1.829, 0.001, 0.001, 0.001, -0.007],
];
const SLEEVE = [
  [-0.062, 0.002],
  [-0.06, 0.02],
  [-0.05, 0.041],
  [-0.03, 0.057],
  [0, 0.067],
  [0.05, 0.072],
  [0.12, 0.072],
  [0.2, 0.07],
  [0.29, 0.068],
  [0.36, 0.067],
  [0.42, 0.065],
  [0.45, 0.059],
  [0.475, 0.05],
  [0.487, 0.043],
  [0.5, 0.036],
];
const TROUSER = [
  [0.955, 0.07, 0.078, 0.085],
  [0.93, 0.084, 0.092, 0.1],
  [0.87, 0.094, 0.106, 0.116],
  [0.8, 0.096, 0.108, 0.114],
  [0.7, 0.093, 0.102, 0.106],
  [0.6, 0.087, 0.096, 0.097],
  [0.505, 0.081, 0.092, 0.086],
  [0.43, 0.081, 0.086, 0.09],
  [0.37, 0.083, 0.087, 0.092],
  [0.335, 0.08, 0.083, 0.087],
  [0.312, 0.066, 0.068, 0.07],
  [0.3, 0.052, 0.054, 0.056],
  [0.285, 0.046, 0.048, 0.05],
];
const along = (T, x) => {
  const up = T[1][0] > T[0][0] ? 1 : -1;
  let i = 0;
  while (i < T.length - 2 && (T[i + 1][0] - x) * up < 0) i++;
  const p = T[Math.max(0, i - 1)],
    a = T[i],
    b = T[i + 1],
    q = T[Math.min(T.length - 1, i + 2)],
    w = b[0] - a[0],
    t = Math.max(0, Math.min(1, (x - a[0]) / w));
  return a.map((v, k) => {
    if (!k) return x;
    let m0 = i ? ((b[k] - p[k]) / (b[0] - p[0])) * w : b[k] - v,
      m1 = i < T.length - 2 ? ((q[k] - v) / (q[0] - a[0])) * w : b[k] - v;
    const d = b[k] - v;
    if (m0 * d <= 0) m0 = 0;
    else if (Math.abs(m0) > 3 * Math.abs(d)) m0 = 3 * d;
    if (m1 * d <= 0) m1 = 0;
    else if (Math.abs(m1) > 3 * Math.abs(d)) m1 = 3 * d;
    const t2 = t * t,
      t3 = t2 * t;
    return v * (2 * t3 - 3 * t2 + 1) + m0 * (t3 - 2 * t2 + t) + b[k] * (3 * t2 - 2 * t3) + m1 * (t3 - t2);
  });
}; // smooth, and never overshoots a cut line
const steps = (a, b, n, dense = []) => {
  const o = [];
  for (let i = 0; i <= n; i++) o.push(a + ((b - a) * i) / n);
  return [...o, ...dense].sort((x, y) => (x - y) * (b > a ? 1 : -1));
};
const oval = (t, n) => {
  const c = Math.cos(t),
    s = Math.sin(t),
    f = 2 / n;
  return [Math.sign(s) * Math.abs(s) ** f, Math.sign(c) * Math.abs(c) ** f];
};

export function person() {
  const P = [],
    N = [],
    C = [],
    W = [],
    I = [];
  // rows of points -> a smooth surface. mid(j) is the middle of a row, to tell out from in
  const skin = (rows, mid, mat, par, wt, ao, open) => {
    const b = P.length,
      h = rows.length,
      n = rows[0].length,
      at = (j, i) => rows[Math.max(0, Math.min(h - 1, j))][open ? Math.max(0, Math.min(n - 1, i)) : (i + n) % n];
    for (let j = 0; j < h; j++)
      for (let i = 0; i < n; i++) {
        const c = at(j, i);
        let v = nrm(cross(sub(at(j, i + 1), at(j, i - 1)), sub(at(j + 1, i), at(j - 1, i))));
        if (Math.hypot(...v) < 0.5) v = nrm(sub(c, mid(j)));
        if (dot(v, sub(c, mid(j))) < 0) v = v.map(q => -q);
        P.push(c);
        N.push(v);
        C.push(mat + (ao ? Math.max(0.02, Math.min(0.96, ao(j, i))) : 0.96), par(j, i));
        W.push(...wt(c, j));
      }
    for (let j = 0; j < h - 1; j++)
      for (let i = 0; i < (open ? n - 1 : n); i++) {
        const a = b + j * n + i,
          c = b + j * n + ((i + 1) % n),
          d = c + n,
          e = a + n,
          f = cross(sub(P[d], P[a]), sub(P[e], P[c])),
          v = add(add(N[a], N[d]), add(N[c], N[e]));
        if (dot(f, v) > 0) I.push(a, c, d, a, d, e);
        else I.push(a, d, c, a, e, d);
      }
  };
  const blend = (a, b, t) => [a, b, 1 - t, t],
    zero = () => 0;
  // ---- the coverall, pelvis to crown, in one piece
  {
    const ys = steps(0.8, 1.829, 104, [0.803, 0.812, 0.818, 0.8225, 0.8255, 0.8275]),
      M = 72,
      D = [],
      rows = ys.map((y, j) => {
        const [, a, f, k, z0] = along(TORSO, y);
        return Array.from({ length: M }, (_, i) => {
          const t = (i / M) * 6.28319,
            [ox, oz] = oval(t, y > 1.52 ? 2 : 2.35),
            fr = Math.cos(t),
            sd = Math.abs(Math.sin(t));
          let d =
            0.0065 * ridge(t * 13 + 2 * Math.sin(t * 3)) * bell(y, 1.045, 0.035) +
            0.006 *
              ridge(y * 118 + 1.9 * Math.sin(t * 2 + 0.7) + Math.sin(t * 5)) *
              (bell(y, 1.1, 0.045) + 0.55 * bell(y, 0.975, 0.04)); // gathered at the waist, and hanging over it
          d +=
            0.0055 * ridge((y - 1.4) * 46 + sd * 5.5 + 0.8 * Math.sin(t * 4)) * bell(y, 1.36, 0.1) * st(0.35, 0.95, sd); // pulled from the armpits
          d +=
            0.006 *
            ridge((y - 0.84) * 60 - sd * 5 + Math.sin(t * 3 + 1)) *
            bell(y, 0.875, 0.05) *
            st(0.15, 0.7, 1 - sd + 0.3);
          d +=
            0.0035 *
            Math.sin(y * 21 + 2.3 * Math.sin(t + 1.1)) *
            Math.sin(t * 2 + y * 7) *
            st(0.84, 0.95, y) *
            (1 - st(1.42, 1.52, y));
          d +=
            0.0048 *
            ridge(y * 92 + 1.5 * Math.cos(t) + 0.9 * Math.sin(t * 3)) *
            bell(y, 1.545, 0.032) *
            (1.1 - 0.3 * fr);
          d += 0.0018 * ridge(t * 7 + y * 30) * bell(y, 1.64, 0.06) * st(0.2, -0.3, fr);
          d *= st(0.806, 0.84, y) * (1 - st(1.72, 1.79, y));
          (D[j] ||= [])[i] = d;
          let x = ox * (a + d),
            z = z0 + oz * ((fr > 0 ? f : k) + d);
          if (fr > 0) {
            const e = Math.hypot(x / 0.057, (y + HY - 1.778) / 0.071);
            z -= 0.045 * st(1.0, 0.82, e);
          }
          return [x, y, z];
        });
      });
    skin(
      rows,
      j => [0, ys[j] < 0.82 ? 0.87 : ys[j] > 1.79 ? 1.72 : ys[j], 0],
      10,
      (j, i) => ys[j],
      (c, j) => {
        const y = c[1];
        if (y > 1.49) return blend(1, 2, st(1.49, 1.6, y));
        if (y < 1.2) return blend(0, 1, st(0.99, 1.14, y));
        return blend(1, c[0] > 0 ? 3 : 6, 0.3 * st(0.12, 0.19, Math.abs(c[0])) * st(1.3, 1.44, y));
      },
      (j, i) => 0.52 + D[j][i] * 120,
    );
  }
  for (const s of [-1, 1]) {
    // ---- sleeve
    const d = [ARM.dir[0] * s, ARM.dir[1], ARM.dir[2]],
      r0 = [ARM.root[0] * s, ARM.root[1], ARM.root[2]],
      u = nrm(cross(d, [0, 0, 1])),
      v = nrm(cross(u, d)),
      ph = s > 0 ? 0 : 2.4,
      b = s > 0 ? 3 : 6,
      L1 = ARM.ls[0],
      L2 = L1 + ARM.ls[1],
      at = (t, a, r, ry = r, n = 2) => {
        const [x, z] = oval(a, n);
        return [0, 1, 2].map(k => r0[k] + d[k] * t + u[k] * x * r + v[k] * z * ry);
      };
    const armW = (c, t) =>
      t < L1 + 0.07 ? blend(b, b + 1, st(L1 - 0.055, L1 + 0.055, t)) : blend(b + 1, b + 2, st(L2 - 0.02, L2 + 0.02, t));
    {
      const ts = steps(-0.062, 0.5, 62, [-0.0615, -0.0605, -0.058, -0.055]),
        M = 44,
        D = [],
        rows = ts.map((t, j) => {
          const [, r] = along(SLEEVE, t);
          return Array.from({ length: M }, (_, i) => {
            const a = (i / M) * 6.28319;
            let q =
              0.0072 *
              ridge(t * 122 + 1.8 * Math.sin(a + ph) + 0.7 * Math.sin(a * 3)) *
              bell(t, 0.295, 0.06) *
              (1 + 0.5 * Math.cos(a));
            q +=
              0.0052 *
              ridge(t * 47 + a * 2 + ph + 0.8 * Math.sin(a * 2)) *
              (0.45 * bell(t, 0.15, 0.1) + 0.8 * bell(t, 0.02, 0.05) + 0.6 * bell(t, 0.4, 0.06));
            q +=
              0.0055 * ridge(a * 9 + 1.4 * Math.sin(a * 2 + ph)) * bell(t, 0.432, 0.018) +
              0.0055 * ridge(t * 150 + 1.4 * Math.sin(a * 2 + ph)) * bell(t, 0.415, 0.025);
            q *= st(-0.055, -0.01, t);
            (D[j] ||= [])[i] = q;
            return at(t, a, r + q);
          });
        });
      skin(
        rows,
        j => at(Math.max(-0.01, ts[j]), 0, 0),
        11,
        j => ts[j],
        (c, j) => armW(c, ts[j]),
        (j, i) => 0.52 + D[j][i] * 115,
      );
    }
    // ---- gauntlet and hand: palm to the thigh, fingers a little curled
    {
      const G = [
          [0.449, 0.062, 0.062],
          [0.446, 0.067, 0.067],
          [0.452, 0.069, 0.069],
          [0.46, 0.067, 0.067],
          [0.48, 0.056, 0.056],
          [0.515, 0.045, 0.046],
          [0.545, 0.035, 0.0385],
          [0.562, 0.03, 0.037],
          [0.585, 0.0265, 0.04],
          [0.612, 0.0235, 0.0445],
          [0.636, 0.0215, 0.046],
          [0.65, 0.0185, 0.0445],
          [0.658, 0.011, 0.036],
          [0.66, 0.001, 0.001],
        ],
        M = 32,
        rows = [];
      const tt = [];
      G.forEach((g, k) => {
        const m = k < G.length - 1 && k > 2 ? 3 : 1;
        for (let q = 0; q < m; q++) {
          const w = q / m,
            h = G[Math.min(G.length - 1, k + 1)],
            t = g[0] + (h[0] - g[0]) * w;
          tt.push(t);
          rows.push(
            Array.from({ length: M }, (_, i) => {
              const a = (i / M) * 6.28319,
                e = 0.0022 * ridge(t * 190 + Math.sin(a * 2 + ph)) * bell(t, 0.545, 0.02);
              return at(t, a, g[1] + (h[1] - g[1]) * w + e, g[2] + (h[2] - g[2]) * w + e, t > 0.57 ? 2.5 : 2);
            }),
          );
        }
      });
      skin(
        rows,
        j => at(tt[j] + (j < 3 ? 0.03 : 0), 0, 0),
        13,
        j => tt[j],
        (c, j) => armW(c, tt[j]),
        (j, i) => 0.75,
      );
      const hand = (o, dirs, ls, r) => {
        const pts = [o];
        dirs.forEach((q, k) => pts.push(add(pts[k], nrm(q), ls[k])));
        const R = [];
        const mids = [];
        const K = 5;
        for (let k = 0; k < ls.length; k++)
          for (let q = 0; q < K; q++) {
            const w = q / K,
              c = add(pts[k], sub(pts[k + 1], pts[k]), w);
            const pd = nrm(dirs[Math.max(0, k - (w < 0.5 ? 1 : 0))]),
              nd = nrm(dirs[Math.min(ls.length - 1, k + (w >= 0.5 ? 1 : 0))]),
              D = nrm(
                add(
                  pd.map(x => x * (w < 0.5 ? 0.5 - w : 1.5 - w)),
                  nd.map(x => x * (w < 0.5 ? 0.5 + w : w - 0.5)),
                ),
              ),
              g = (k + w) / ls.length;
            R.push([c, D, r * (1 - 0.22 * g) * (1 + 0.07 * bell(w, 0, 0.22) * (k ? 1 : 0))]);
          }
        const e = pts[ls.length],
          D = nrm(dirs[ls.length - 1]);
        for (const [q, m] of [
          [0, 0.77],
          [0.35, 0.7],
          [0.65, 0.54],
          [0.86, 0.32],
          [0.95, 0.02],
        ])
          R.push([add(e, D, q * r), D, r * m]);
        skin(
          R.map(([c, D, m]) => {
            const x = nrm(cross(D, [0.3, 0.1, 1])),
              y = cross(D, x);
            return Array.from({ length: 12 }, (_, i) => {
              const a = (i / 12) * 6.28319;
              return [0, 1, 2].map(k => c[k] + (x[k] * Math.cos(a) + y[k] * Math.sin(a)) * m);
            });
          }),
          j => R[Math.min(j, R.length - 6)][0],
          13,
          () => 0.6,
          () => [b + 2, b + 2, 1, 0],
          () => 0.78,
        );
      };
      const inn = u.map(x => x * (dot(u, [s, 0, 0]) > 0 ? -1 : 1));
      [
        [0.032, 0.07, 0.0],
        [0.0108, 0.079, 0.1],
        [-0.0112, 0.075, 0.18],
        [-0.032, 0.06, 0.3],
      ].forEach(([z, l, c], k) => {
        const o = [0, 1, 2].map(q => r0[q] + d[q] * 0.64 + v[q] * z * 1.02);
        hand(
          o,
          [add(add(d, inn, 0.1 + c * 0.4), v, z * 1.4), add(d, inn, 0.42 + c), add(d, inn, 0.85 + c * 1.3)],
          [l * 0.46, l * 0.31, l * 0.23],
          k === 3 ? 0.01 : 0.0116,
        );
      });
      hand(
        [0, 1, 2].map(q => r0[q] + d[q] * 0.578 + v[q] * 0.026 + inn[q] * 0.006),
        [
          add(
            add(
              d.map(x => x * 0.72),
              v,
              0.72,
            ),
            inn,
            0.25,
          ),
          add(add(d, v, 0.3), inn, 0.22),
          add(add(d, v, 0.08), inn, 0.25),
        ],
        [0.034, 0.03, 0.022],
        0.0138,
      );
    }
    // ---- trouser leg
    const lb = s > 0 ? 9 : 12,
      legW = y =>
        y > 0.7
          ? blend(lb, 0, 0.55 * st(0.84, 0.95, y))
          : y > 0.25
            ? blend(lb, lb + 1, st(0.57, 0.44, y))
            : blend(lb + 1, lb + 2, st(0.17, 0.1, y));
    {
      const ys = steps(0.955, 0.285, 72),
        M = 48,
        D = [],
        rows = ys.map((y, j) => {
          const [, w, f, k] = along(TROUSER, y);
          return Array.from({ length: M }, (_, i) => {
            const a = (i / M) * 6.28319,
              [x, z] = oval(a, 2.15),
              bk = Math.cos(a) < 0 ? 1 : 0.55;
            let q = 0.0078 * ridge(y * 96 + 2 * Math.sin(a + ph) + 0.6 * Math.sin(a * 3)) * bell(y, 0.5, 0.065) * bk;
            q +=
              0.0058 *
              ridge(y * 40 - a * 2 + ph + 0.9 * Math.sin(a * 2)) *
              (0.7 * bell(y, 0.78, 0.09) + 0.5 * bell(y, 0.62, 0.06));
            q +=
              0.0088 * ridge(y * 132 + 1.7 * Math.sin(a * 2 + ph) + 0.8 * Math.sin(a * 3 + 1)) * bell(y, 0.358, 0.04) +
              0.006 * ridge(a * 10 + Math.sin(a * 3 + ph)) * bell(y, 0.316, 0.018);
            q *= st(0.95, 0.88, y);
            (D[j] ||= [])[i] = q;
            let X = s * LEG.root[0] + x * (w + q);
            if (y > 0.45) {
              const lim = 0.0035 + 0.012 * st(0.8, 0.5, y);
              if (X * s < lim) X = s * (lim + 0.0);
            }
            return [X, y, z * ((z > 0 ? f : k) + q) - 0.004];
          });
        });
      skin(
        rows,
        j => [s * LEG.root[0], ys[j], 0],
        12,
        j => ys[j],
        (c, j) => legW(ys[j]),
        (j, i) => 0.52 + D[j][i] * 100,
      );
    }
    // ---- rubber boot: shaft, foot, sole
    const X = s * LEG.root[0],
      turn = s * 0.14,
      foot = (x, y, z) => [X + x * Math.cos(turn) + z * Math.sin(turn), y, z * Math.cos(turn) - x * Math.sin(turn)];
    {
      const S = [
          [0.296, 0.056, 0.06],
          [0.299, 0.063, 0.067],
          [0.306, 0.065, 0.069],
          [0.313, 0.064, 0.068],
          [0.314, 0.0585, 0.062],
          [0.3, 0.056, 0.06],
        ].reverse(),
        body = [
          [0.27, 0.059, 0.064, 0],
          [0.22, 0.056, 0.062, -0.002],
          [0.17, 0.05, 0.056, -0.004],
          [0.13, 0.046, 0.053, -0.004],
          [0.1, 0.0445, 0.054, 0.0],
          [0.07, 0.042, 0.056, 0.002],
          [0.045, 0.04, 0.055, 0.002],
        ],
        all = [...S.map(q => [...q, 0]), ...body];
      const M = 32;
      skin(
        all.map(([y, w, k, z0]) =>
          Array.from({ length: M }, (_, i) => {
            const a = (i / M) * 6.28319,
              e = 0.0025 * ridge(y * 170 + 1.2 * Math.sin(a)) * bell(y, 0.125, 0.025);
            return foot(Math.sin(a) * (w + e), y, z0 + Math.cos(a) * (k + e));
          }),
        ),
        j => [X, all[j][0], 0],
        14,
        j => all[j][0],
        c => legW(c[1]),
        () => 0.8,
      );
    }
    {
      const F = [
          [-0.074, 0.004, 0.03],
          [-0.071, 0.02, 0.052],
          [-0.062, 0.031, 0.072],
          [-0.04, 0.0385, 0.092],
          [-0.005, 0.041, 0.108],
          [0.03, 0.0415, 0.11],
          [0.06, 0.0425, 0.096],
          [0.09, 0.046, 0.081],
          [0.12, 0.049, 0.071],
          [0.145, 0.048, 0.064],
          [0.165, 0.042, 0.056],
          [0.18, 0.031, 0.046],
          [0.188, 0.017, 0.036],
          [0.19, 0.003, 0.026],
        ],
        M = 28;
      skin(
        F.map(([z, w, t]) =>
          Array.from({ length: M }, (_, i) => {
            const [x, y] = oval((i / M) * 6.28319, 2.6);
            return foot(x * w, (t + 0.01) / 2 + (y * (t - 0.01)) / 2, z);
          }),
        ),
        j => foot(0, 0.04, Math.max(-0.05, Math.min(0.16, F[j][0]))),
        14,
        () => 0.05,
        () => [lb + 2, lb + 2, 1, 0],
        () => 0.8,
      );
      const o = i => {
        const a = (i / 40) * 6.28319,
          z = Math.cos(a),
          w = 0.044 + 0.008 * z - 0.006 * bell(z, -0.1, 0.35);
        return [
          Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** 0.8 * w,
          0.058 + Math.sign(z) * Math.abs(z) ** 0.86 * 0.136,
        ];
      };
      skin(
        [
          [0, 0.97],
          [0.001, 1],
          [0.017, 1.0],
          [0.021, 0.985],
          [0.0215, 0.9],
        ].map(([y, k]) =>
          Array.from({ length: 40 }, (_, i) => {
            const [x, z] = o(i);
            return foot(x * k, y, 0.058 + (z - 0.058) * k);
          }),
        ),
        () => foot(0, 0.01, 0.058),
        15,
        () => 0,
        () => [lb + 2, lb + 2, 1, 0],
      );
    }
  }
  // ---- the face, seen through the window
  {
    const gz = (x, y, cx, cy, rx, ry) => Math.exp(-(((x - cx) / rx) ** 2) - ((y - cy) / ry) ** 2),
      face = (x, y) => {
        let z =
          0.1045 -
          10.5 * x * x -
          60 * x ** 4 * 20 -
          6 * Math.max(0, y - 1.822) ** 2 * 3 -
          5 * Math.max(0, 1.745 - y) ** 2;
        const a = Math.abs(x);
        z +=
          0.0235 *
          Math.exp(-((x / (0.0075 + 0.1 * Math.max(0, 1.806 - y))) ** 2)) *
          st(1.818, 1.768, y) *
          st(1.747, 1.758, y);
        z += 0.006 * gz(a, y, 0.026, 1.829, 0.024, 0.009);
        z -= 0.01 * gz(a, y, 0.033, 1.806, 0.017, 0.0125);
        z += 0.0042 * gz(a, y, 0.0325, 1.803, 0.0105, 0.0075);
        z += 0.005 * gz(a, y, 0.044, 1.776, 0.016, 0.013);
        return z;
      };
    const nx = 44,
      ny = 52,
      rows = Array.from({ length: ny }, (_, j) => {
        const f = (j / (ny - 1)) * 2 - 1,
          y = 1.778 + f * 0.0735,
          w = 0.06 * Math.sqrt(Math.max(0.02, 1 - f * f * 0.96));
        return Array.from({ length: nx }, (_, i) => {
          const x = ((i / (nx - 1)) * 2 - 1) * w;
          return [x, y - HY, face(x, y)];
        });
      });
    skin(
      rows,
      j => [0, rows[j][0][1], -0.2],
      16,
      () => 0,
      () => [2, 2, 1, 0],
      null,
      true,
    );
  }
  const m = mask(P.map(p => [p[0], p[1] + HY, p[2]]).filter(p => p[1] > 1.6)),
    nv = P.length;
  for (let i = 0; i < m.P.length; i++) {
    P.push([m.P[i][0], m.P[i][1] - HY, m.P[i][2]]);
    N.push(m.N[i]);
    C.push(m.C[i], 0);
    W.push(2, 2, 1, 0);
  }
  const all = [...I, ...m.I.map(q => q + nv)],
    solid = [],
    glass = [];
  for (let i = 0; i < all.length; i += 3) (C[all[i] * 2] === 8 ? glass : solid).push(all[i], all[i + 1], all[i + 2]);
  return {
    solid: solid.length,
    pos: new Float32Array(P.flat()),
    nor: new Float32Array(N.flat()),
    W: new Float32Array(W),
    C: new Float32Array(C),
    I: new Uint32Array([...solid, ...glass]),
  };
}

// The mask: rubber frame, window, inner cup, filter, straps. Material numbers ride in aC.x: 2 rubber, 3 filter, 4 grille, 5 strap, 6 plate, 7 buckle, 8 glass
function mask(V) {
  const P = [],
    N = [],
    C = [],
    I = [],
    skin = (x, y) => {
      let w = 0,
        m = 0;
      for (const p of V) {
        if (p[2] < 0.02) continue;
        const d = Math.hypot(p[0] - x, p[1] - y);
        if (d < 0.016) {
          const k = 1 / (d + 0.003);
          m += p[2] * k;
          w += k;
        }
      }
      return w ? m / w : 0.05;
    };
  const rad = (t, y) => {
    const sx = Math.sin(t),
      cz = Math.cos(t);
    let m = 0,
      w = 0;
    for (const p of V) {
      const dy = Math.abs(p[1] - y);
      if (dy > 0.02) continue;
      const z = p[2] - 0.03,
        r = Math.hypot(p[0], z);
      if (r > 0.17) continue;
      const a = Math.acos(Math.max(-1, Math.min(1, (p[0] * sx + z * cz) / r)));
      if (a > 0.25) continue;
      const k = 1 / (a * 0.09 + dy + 0.004);
      m += r * k;
      w += k;
    }
    return w ? m / w : 0.09;
  };
  const sheet = (rows, mat, hint, loop) => {
    const b = P.length,
      h = rows.length,
      n = rows[0].length,
      at = (j, i) => rows[Math.max(0, Math.min(h - 1, j))][loop ? (i + n) % n : Math.max(0, Math.min(n - 1, i))];
    for (let j = 0; j < h; j++)
      for (let i = 0; i < n; i++) {
        const c = at(j, i),
          o = sub(c, hint);
        let v = nrm(cross(sub(at(j, i + 1), at(j, i - 1)), sub(at(j + 1, i), at(j - 1, i))));
        if (dot(v, o) < 0) v = v.map(q => -q);
        P.push(c);
        N.push(v);
        C.push(mat);
      }
    for (let j = 0; j < h - 1; j++)
      for (let i = 0; i < (loop ? n : n - 1); i++) {
        const a = b + j * n + i,
          c = b + j * n + ((i + 1) % n),
          d = c + n,
          e = a + n,
          f = cross(sub(P[d], P[a]), sub(P[e], P[c])),
          v = add(N[a], N[d]);
        if (dot(f, v) > 0) I.push(a, c, d, a, d, e);
        else I.push(a, d, c, a, e, d);
      }
  };
  const M = 48,
    cy = 1.778,
    back = [0, cy, -0.02],
    out = Array.from({ length: M }, (_, i) => {
      const t = (i / M) * 6.28319,
        s = Math.sin(t),
        c = Math.cos(t);
      return [
        s * (0.067 - 0.016 * Math.max(0, -c) ** 1.3 - 0.004 * Math.max(0, c) ** 3),
        c > 0 ? c * 0.076 : c * 0.084,
      ];
    }),
    sk = out.map(([x, y]) => skin(x, cy + y));
  for (let k = 0; k < 6; k++) {
    const q = [...sk];
    for (let i = 0; i < M; i++) sk[i] = Math.max(q[i] * 0.999, (q[(i + 1) % M] + q[(i + M - 1) % M]) / 2);
  }
  const ring = (s, f) => out.map(([x, y], i) => [x * s, cy + y * s, f(sk[i], y * s, x * s)]),
    front = (x, y) => 0.15 - x * x * 7.5 - Math.max(0, y) ** 2 * 3.5 - Math.max(0, -y) * 0.06,
    mx = (z, x, y, k) => z + (front(x, y) - z) * k;
  sheet([ring(1.02, z => z - 0.016), ring(1.07, z => z + 0.002), ring(1.045, z => z + 0.01)], 2, back, 1);
  sheet(
    [
      ring(1.045, z => z + 0.01),
      ring(0.97, z => z + 0.016),
      ring(0.9, (z, y, x) => mx(z + 0.014, x, y, 0.22) + 0.006),
      ring(0.86, (z, y, x) => mx(z + 0.014, x, y, 0.3) + 0.005),
    ],
    2,
    back,
    1,
  );
  sheet(
    [
      ring(0.86, (z, y, x) => mx(z + 0.014, x, y, 0.3) + 0.005),
      ring(0.845, (z, y, x) => mx(z + 0.014, x, y, 0.3) - 0.003),
    ],
    2,
    [0, cy, 0.4],
    1,
  );
  sheet(
    [
      ring(0.855, (z, y, x) => mx(z + 0.014, x, y, 0.3)),
      ring(0.76, (z, y, x) => mx(z + 0.014, x, y, 0.58)),
      ring(0.62, (z, y, x) => mx(z + 0.014, x, y, 0.85)),
      ring(0.42, (z, y, x) => front(x, y)),
      ring(0.2, (z, y, x) => front(x, y)),
      ring(0.01, () => front(0, 0)),
    ],
    8,
    back,
    1,
  );
  {
    const c2 = 1.744,
      q = Array.from({ length: 32 }, (_, i) => {
        const t = (i / 32) * 6.28319,
          s = Math.sin(t),
          c = Math.cos(t);
        return [s * (0.04 - 0.02 * Math.max(0, c) ** 1.3), c > 0 ? c * 0.042 : c * 0.05];
      }),
      z0 = q.map(([x, y]) => skin(x, c2 + y)),
      r = (s, f) => q.map(([x, y], i) => [x * s, c2 + y * s, z0[i] + (0.136 - z0[i]) * f]);
    sheet(
      [r(1, -0.05), r(1, 0.08), r(0.93, 0.22), r(0.8, 0.62), r(0.62, 0.9), r(0.35, 1), r(0.01, 1.02)],
      2,
      [0, c2, 0],
      1,
    );
  } // inner cup, over the nose and mouth
  const disc = (c, d, r, len, mat, face, rib) => {
    const u = nrm(cross(d, [0, 1, 0.01])),
      v = cross(d, u),
      K = 28,
      R = (r, l) =>
        Array.from({ length: K }, (_, i) => {
          const t = (i / K) * 6.28319,
            p = add(c, d, l);
          return p.map((q, k) => q + (u[k] * Math.cos(t) + v[k] * Math.sin(t)) * r);
        });
    sheet([R(r, 0), R(r, len)], mat, add(c, d, len / 2), 1);
    sheet([R(r * 0.5, 0), R(r, 0)], mat, add(c, d, len), 1);
    sheet([R(r, len), R(r * 0.93, len + 0.003)], mat, c, 1);
    sheet([R(r * 0.93, len + 0.003), R(r * 0.88, len + 0.0005), R(r * 0.34, len + 0.0005)], face, c, 1);
    sheet([R(r * 0.34, len + 0.0005), R(r * 0.32, len - 0.003), R(0.0006, len - 0.003)], 2, c, 1);
    for (let k = 0; k < (rib || 0); k++) {
      const a = len * (0.14 + k * 0.13);
      sheet(
        [R(r, a), R(r + 0.0022, a + 0.001), R(r + 0.0022, a + 0.003), R(r, a + 0.004)],
        mat,
        add(c, d, a + 0.002),
        1,
      );
    }
  };
  {
    const d = nrm([0, -0.42, 0.91]),
      c = [0, 1.722, 0.112];
    disc(c, d, 0.026, 0.038, 2, 2);
    disc(add(c, d, 0.036), d, 0.043, 0.046, 3, 6, 4);
  }
  for (const s of [-1, 1]) disc([s * 0.043, 1.733, 0.092], nrm([s * 0.72, -0.12, 0.68]), 0.0165, 0.013, 2, 4);
  const box = (c, u, v, w, a, b, h) => {
    for (const [x, y, z, A] of [
      [u, v, w, [a, b, h]],
      [v, w, u, [b, h, a]],
      [w, u, v, [h, a, b]],
    ])
      for (const s of [-1, 1]) {
        const pt = (i, j) => c.map((p, n) => p + x[n] * A[0] * i + y[n] * A[1] * j + z[n] * A[2] * s);
        sheet(
          [
            [pt(-1, -1), pt(1, -1)],
            [pt(-1, 1), pt(1, 1)],
          ],
          7,
          c,
        );
      }
  };
  for (const [a0, y0, y1, w] of [
    [0.92, 1.822, 1.842, 0.0075],
    [0.78, 1.738, 1.772, 0.0075],
  ]) {
    const n = 44,
      rs = Array.from({ length: n }, (_, i) => {
        const t = a0 + ((6.28319 - 2 * a0) * i) / (n - 1),
          k = Math.min(1, (3.14159 - Math.abs(t - 3.14159) - a0) / 1.5),
          y = y0 + (y1 - y0) * k;
        return [t, y, rad(t, y)];
      });
    for (let k = 0; k < 4; k++)
      for (let i = 1; i < n - 1; i++) rs[i][2] = Math.max(rs[i][2], (rs[i - 1][2] + rs[i + 1][2]) / 2);
    const L = (dy, o) => rs.map(([t, y, r]) => [Math.sin(t) * (r + o), y + dy, 0.03 + Math.cos(t) * (r + o)]);
    sheet([L(-w, -0.004), L(-w, 0.0035)], 5, [0, y0 + 0.1, 0.03]);
    sheet([L(-w, 0.0035), L(w, 0.0035)], 5, [0, y1, 0.03]);
    sheet([L(w, 0.0035), L(w, -0.004)], 5, [0, y0 - 0.1, 0.03]);
    for (const i of [4, n - 5]) {
      const [t, y, r] = rs[i],
        o = [Math.sin(t), 0, Math.cos(t)];
      box(
        [o[0] * (r + 0.005), y, 0.03 + o[2] * (r + 0.005)],
        [Math.cos(t), 0, -Math.sin(t)],
        [0, 1, 0],
        o,
        0.011,
        0.0115,
        0.0035,
      );
    }
  }
  {
    const c0 = [0, 1.8, 0],
      n = 24,
      rs = Array.from({ length: n }, (_, i) => {
        const t = 0.72 + (2.05 * i) / (n - 1),
          dy = Math.sin(t),
          dz = Math.cos(t);
        let m = 0;
        for (const p of V) {
          if (Math.abs(p[0]) > 0.014 || p[1] < 1.7) continue;
          const y = p[1] - c0[1],
            r = Math.hypot(y, p[2]);
          if (r < 0.15 && (y * dy + p[2] * dz) / r > 0.985) m = Math.max(m, r);
        }
        return [dy, dz, m || 0.1];
      }),
      L = (x, o) => rs.map(([a, b, r]) => [x, c0[1] + a * (r + o), b * (r + o)]);
    sheet([L(-0.0075, 0.0035), L(0.0075, 0.0035)], 5, c0);
    for (const s of [-1, 1]) sheet([L(s * 0.0075, -0.004), L(s * 0.0075, 0.0035)], 5, [-s, 1.8, 0]);
    const [a, b, r] = rs[3];
    box([0, c0[1] + a * (r + 0.005), b * (r + 0.005)], [1, 0, 0], [0, b, -a], [0, a, b], 0.0115, 0.011, 0.0035);
  }
  return { P, N, C, I };
}
// two bones and a hinge: where the elbow or knee goes
export function hinge(a, t, l1, l2, pole) {
  let d = sub(t, a),
    L = Math.hypot(...d) || 0.001;
  const m = (l1 + l2) * 0.9985;
  d = d.map(x => x / L);
  L = Math.max(Math.abs(l1 - l2) + 0.02, Math.min(m, L));
  const x = (L * L + l1 * l1 - l2 * l2) / (2 * L),
    h = Math.sqrt(Math.max(0, l1 * l1 - x * x)),
    p = nrm(
      sub(
        pole,
        d.map(q => q * dot(pole, d)),
      ),
    );
  return [a, add(add(a, d, x), p, h), add(a, d, L)];
}
