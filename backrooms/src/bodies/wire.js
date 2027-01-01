// The one that lives in the yellow rooms. There is no body in it: only cable, wound round the idea of somebody tall.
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
export function tangle(S) {
  const { B, L } = S,
    P = [],
    N = [],
    C = [],
    W = [],
    I = [];
  let sd = 771;
  const q = () => {
      const v = Math.sin(++sd * 12.9898) * 43758.5453;
      return v - Math.floor(v);
    },
    v = (a, b) => a + (b - a) * q(),
    pick = a => a[Math.floor(q() * a.length)];
  // a cable: through its points, smoothed, with a little sag and kink. wt(p, t): which bones carry it. kind: sheath colour
  const cable = (K, r, wt, kind = 0, tip = 0.5, sides = 5) => {
    const n = Math.max(4, (K.length - 1) * 4),
      pts = [];
    for (let i = 0; i <= n; i++) {
      const u = (i / n) * (K.length - 1),
        j = Math.min(K.length - 2, u | 0),
        t = u - j,
        a = K[Math.max(0, j - 1)],
        b = K[j],
        c = K[j + 1],
        d = K[Math.min(K.length - 1, j + 2)];
      pts.push(
        [0, 1, 2].map(
          k =>
            0.5 *
            (2 * b[k] +
              (c[k] - a[k]) * t +
              (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t +
              (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t),
        ),
      );
    }
    let u = null;
    const b0 = P.length / 3,
      m = v(0.2, 0.9);
    pts.forEach((p, i) => {
      const T = nrm(sub(pts[Math.min(n, i + 1)], pts[Math.max(0, i - 1)]));
      if (!u) u = nrm(cross(T, Math.abs(T[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]));
      u = nrm(
        sub(
          u,
          T.map(x => x * dot(u, T)),
        ),
      );
      const w = cross(T, u),
        t = i / n,
        R = r * (1 - (1 - tip) * ss(0.6, 1, t));
      const bw = wt(p, t);
      for (let k = 0; k < sides; k++) {
        const a = (k / sides) * 6.2832,
          nn = add(
            u.map(x => x * Math.cos(a)),
            w,
            Math.sin(a),
          );
        P.push(...add(p, nn, R));
        N.push(...nn);
        C.push(kind + m * 0.9, t);
        W.push(...bw);
      }
    });
    for (let i = 0; i < n; i++)
      for (let k = 0; k < sides; k++) {
        const a = b0 + i * sides + k,
          b = b0 + i * sides + ((k + 1) % sides);
        I.push(a, b, b + sides, a, b + sides, a + sides);
      }
  }; // sheath: whole part of C.x
  const sheath = () => (q() < 0.06 ? 2 : q() < 0.1 ? 1 : 0),
    axis = b => {
      const d = sub(b.b, b.a),
        l = len(d);
      return { a: b.a, d: nrm(d), l };
    };
  L.forEach((l, li) => {
    const [A, D, E] = l.ids.map(i => axis(B[i])),
      arm = l.hang,
      U = A.l,
      F = D.l,
      tot = U + F,
      at = t => (t < U ? add(A.a, A.d, t) : add(D.a, D.d, t - U)),
      s = Math.sign(A.a[0]);
    const wt = p => {
      const t = dot(sub(p, A.a), A.d),
        t1 = dot(sub(p, D.a), D.d);
      if (t1 > F * 0.5) {
        const w = ss(F - 0.04, F + 0.04, t1);
        return [l.ids[1], l.ids[2], 1 - w, w];
      }
      if (t1 > -0.1 && t > U * 0.6) {
        const w = ss(-0.07, 0.07, t1);
        return [l.ids[0], l.ids[1], 1 - w, w];
      }
      const w = ss(-0.12, 0.1, t);
      return [l.par, l.ids[0], 1 - w, w];
    };
    const pr = t => {
        const k = t / tot,
          joint = Math.exp(-(((t - U) / 0.055) ** 2));
        return (arm ? 0.04 - 0.02 * k : 0.062 - 0.034 * k) * (1 + 0.22 * joint) * (0.85 + 0.15 * Math.sin(t * 21 + li));
      },
      off = (t, a, r) => {
        const f = [0, 0, 1],
          x = nrm(
            cross(
              at(t + 0.01).map((c, i) => c - at(t)[i]),
              f,
            ),
          ),
          z = nrm(cross(x, nrm(sub(at(t + 0.01), at(t)))));
        return add(add(at(t), x, Math.cos(a) * r), z, Math.sin(a) * r);
      };
    const n = arm ? 13 : 17;
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * 6.283 + v(-0.2, 0.2),
        tw = v(-5, 5),
        K = [],
        j0 = v(-0.06, 0.02),
        k = i % 4 === 0 ? 0.4 : 1;
      for (let j = 0; j <= 13; j++) {
        const t = j0 + ((tot + 0.03 - j0) * j) / 13;
        K.push(off(Math.max(-0.05, t), a0 + (tw * t) / tot + v(-0.25, 0.25), pr(Math.max(0, t)) * k * v(0.8, 1.12)));
      }
      cable(K, v(0.0055, 0.0105) * (arm ? 0.9 : 1), wt, sheath(), 1);
    }
    for (let i = 0; i < (arm ? 9 : 8); i++) {
      const t = v(0.02, tot * 0.9),
        K = [],
        a = v(0, 6.28),
        w = v(0.05, 0.16),
        o = v(0.02, 0.075);
      for (let j = 0; j <= 5; j++)
        K.push(off(Math.min(tot, t + (w * j) / 5), a + j * 0.3, pr(t) + o * Math.sin((j / 5) * 3.14)));
      cable(K, v(0.003, 0.0055), wt, sheath(), 1, 4);
    } // loops that worked loose
    for (let i = 0; i < 3; i++) {
      const t = pick([U * 0.4, U, U + F * 0.5, U * 0.75]),
        K = [];
      for (let j = 0; j <= 10; j++) K.push(off(t + j * 0.0035, j * 1.75, pr(t) * 1.12));
      cable(K, 0.005, wt, 0, 1, 4);
    } // and turns that hold it together
    for (let i = 0; i < (arm ? 4 : 3); i++) {
      const p = at(v(0.05, tot * 0.8)),
        dr = v(0.08, 0.34),
        K = [0, 1, 2, 3].map(j => add(p, [v(-0.02, 0.02) + s * 0.02 * j, (-dr * j) / 3, v(-0.03, 0.03) - 0.035]));
      const w = wt(p);
      cable(K, v(0.0028, 0.005), () => w, sheath(), 0.4, 4);
    }
    const e = E.a,
      dd = E.d;
    if (arm) {
      const f = [0, 0, 1],
        x = nrm(cross(dd, f));
      [
        [0.034, 1],
        [0.014, 1.12],
        [-0.01, 1.06],
        [-0.032, 0.86],
        [0.045, 0.62],
      ].forEach(([z, ln], k) => {
        for (let c = 0; c < 3; c++) {
          const g = v(-0.004, 0.004),
            K = [
              add(add(e, dd, -0.05), x, v(-0.012, 0.012)),
              add(add(e, dd, 0.05), f, z * 0.7 + g),
              add(add(add(e, dd, 0.14), f, z * 1.2 + g), x, -s * 0.01),
              add(add(add(e, dd, 0.14 + 0.12 * ln), f, z * 1.5 + g), x, -s * (0.03 + k * 0.004)),
              add(add(add(e, dd, 0.14 + 0.2 * ln), f, z * 1.45 + g), x, -s * 0.075),
            ];
          cable(K, 0.0062, () => [l.ids[2], l.ids[2], 1, 0], c ? 0 : sheath(), 0.25);
        }
      });
    } else
      for (let i = 0; i < 11; i++) {
        const a = (i / 11) * 6.283 + v(-0.2, 0.2),
          fw = Math.max(0, Math.cos(a)),
          R = 0.055 + 0.13 * fw + v(0, 0.03),
          b = E.a,
          g = [b[0] + Math.sin(a) * R * 0.8, 0.012, b[2] + Math.cos(a) * R];
        cable(
          [
            add(b, [Math.sin(a) * 0.02, 0.05, Math.cos(a) * 0.02]),
            add(b, [Math.sin(a) * 0.032, -0.02, Math.cos(a) * 0.036]),
            [b[0] + Math.sin(a) * R * 0.5, 0.03, b[2] + Math.cos(a) * R * 0.55],
            g,
          ],
          v(0.007, 0.0105),
          () => [l.ids[2], l.ids[2], 1, 0],
          sheath(),
          0.3,
        );
      }
  });
  // the trunk: long, hollow, and you can see the wall through it
  const hip = B[0].a[1],
    sh = L[0].root[1],
    z1 = B[1].b[2],
    mid = B[0].b[1],
    tw = p => {
      const y = p[1];
      if (y > sh) {
        const w = ss(sh + 0.03, B[2].a[1] + 0.02, y);
        return [1, 2, 1 - w, w];
      }
      const w = ss(mid - 0.14, mid + 0.14, y);
      return [0, 1, 1 - w, w];
    },
    zc = y => z1 * ss(hip, sh, y) * 0.95,
    rx = y => {
      const t = (y - hip) / (sh - hip);
      return 0.105 - 0.055 * Math.exp(-(((t - 0.33) / 0.22) ** 2)) + 0.085 * Math.exp(-(((t - 0.88) / 0.2) ** 2));
    };
  for (let i = 0; i < 44; i++) {
    const a0 = (i / 44) * 6.283,
      t0 = v(-4, 4),
      K = [],
      y0 = hip - 0.06,
      k = i % 5 === 0 ? 0.45 : 1;
    for (let j = 0; j <= 11; j++) {
      const y = y0 + ((sh + 0.06 - y0) * j) / 11,
        a = a0 + (t0 * j) / 11 + v(-0.2, 0.2),
        R = rx(y) * k * v(0.82, 1.1) * (j === 11 ? 0.55 : 1);
      K.push([Math.cos(a) * R, y, zc(y) + Math.sin(a) * R * 0.72]);
    }
    cable(K, v(0.006, 0.012), tw, sheath(), 1);
  }
  for (let i = 0; i < 9; i++)
    for (const s of [-1, 1]) {
      const y = mid + 0.06 + (i * (sh - mid - 0.06)) / 9,
        K = [];
      for (let k = 0; k <= 6; k++) {
        const a = Math.PI / 2 - s * (0.15 + k * 0.46),
          R = rx(y) * 1.16;
        K.push([Math.cos(a) * R, y - 0.035 * Math.sin((k / 6) * 3.14), zc(y) + Math.sin(a) * R * 0.8]);
      }
      cable(K, 0.0075, tw, 0, 1);
    } // it knows about ribs
  for (const s of [-1, 1])
    for (let i = 0; i < 11; i++)
      cable(
        [
          [s * v(0.0, 0.05), sh + v(0.0, 0.08), z1 + v(-0.05, 0.05)],
          [s * v(0.08, 0.12), sh + v(-0.01, 0.055), z1 + v(-0.05, 0.05)],
          add(L[s > 0 ? 0 : 1].root, [v(-0.02, 0.02), v(-0.02, 0.03), v(-0.035, 0.035)]),
          add(L[s > 0 ? 0 : 1].root, [s * 0.03, -0.14, v(-0.03, 0.03)]),
        ],
        v(0.006, 0.01),
        p => (Math.abs(p[0]) > L[0].root[0] * 0.8 ? [1, L[s > 0 ? 0 : 1].ids[0], 0.5, 0.5] : [1, 1, 1, 0]),
        sheath(),
        1,
      );
  for (let i = 0; i < 9; i++) {
    const a = v(-1, 1) + Math.PI,
      y = v(hip + 0.1, sh),
      R = rx(y),
      p = [Math.sin(a) * R, y, zc(y) + Math.cos(a) * R * 0.8],
      d = v(0.2, 0.75),
      w = tw(p);
    cable(
      [
        p,
        add(p, [p[0] * 0.4, -d * 0.2, -0.06]),
        add(p, [p[0] * 0.5, -d * 0.6, -0.05]),
        add(p, [p[0] * 0.4 + v(-0.05, 0.05), -d, -0.03]),
      ],
      v(0.004, 0.0075),
      () => w,
      sheath(),
      0.4,
      4,
    );
  }
  // a neck, and what it carries: a hive of loops round a hole that is always pointed at you
  const H = B[2],
    hc = [0, H.a[1] + 0.09, H.a[2] + 0.035],
    hw = p => {
      const w = ss(sh + 0.04, H.a[1], p[1]);
      return [1, 2, 1 - w, w];
    };
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * 6.283,
      tn = v(-1.5, 1.5);
    cable(
      [0, 1, 2, 3].map(j => {
        const t = j / 3,
          R = 0.05 - 0.014 * Math.sin(t * 3.14),
          g = a + tn * t;
        return [Math.cos(g) * R, sh + 0.01 + (hc[1] - 0.04 - sh) * t, z1 + (hc[2] - 0.02 - z1) * t + Math.sin(g) * R];
      }),
      v(0.006, 0.01),
      hw,
      sheath(),
      1,
    );
  }
  const only = () => [2, 2, 1, 0];
  for (let i = 0; i < 46; i++) {
    const ax = nrm([v(-1, 1), v(-1, 1), v(-0.35, 0.35)]),
      u = nrm(cross(ax, [0, 0, 1])),
      w = cross(ax, u),
      K = [],
      R = v(0.86, 1.12),
      a0 = v(0, 6.28),
      n = 9,
      sp = v(0.6, 1.05);
    for (let j = 0; j <= n; j++) {
      const a = a0 + (j / n) * 6.283 * sp,
        d = add(
          u.map(x => x * Math.cos(a)),
          w,
          Math.sin(a),
        );
      let p = [d[0] * 0.098 * R, d[1] * 0.15 * R, d[2] * 0.118 * R];
      if (p[2] > 0.02) {
        const m = Math.hypot(p[0] / 0.062, (p[1] + 0.01) / 0.088);
        if (m < 1) {
          const k = 1 / Math.max(0.25, m);
          p = [p[0] * k, (p[1] + 0.01) * k - 0.01, p[2] * 0.82];
        }
      }
      K.push(add(hc, p, v(0.96, 1.05)));
    }
    cable(K, v(0.0045, 0.0095), only, sheath(), 1);
  }
  for (let i = 0; i < 5; i++) {
    const K = [];
    for (let j = 0; j <= 12; j++) {
      const a = (j / 12) * 6.6 + i,
        R = 1 + v(-0.06, 0.1);
      K.push(add(hc, [Math.cos(a) * 0.064 * R, Math.sin(a) * 0.09 * R - 0.01, 0.088 - 0.01 * i + v(-0.006, 0.006)]));
    }
    cable(K, v(0.006, 0.01), only, i === 1 ? 2 : 0, 1);
  } // the rim of it
  for (let i = 0; i < 12; i++) {
    const a = v(0, 6.28),
      p = add(hc, [Math.cos(a) * 0.06, Math.sin(a) * 0.08, 0.05]);
    cable(
      [
        p,
        add(p, [-Math.cos(a) * 0.012, -Math.sin(a) * 0.015, 0.03]),
        add(p, [-Math.cos(a) * 0.034, -Math.sin(a) * 0.045, 0.022]),
      ],
      0.0035,
      only,
      0,
      0.15,
      4,
    );
  } // it points inward
  for (let i = 0; i < 12; i++) {
    const a = v(0, 6.28),
      p = add(hc, [Math.sin(a) * 0.08, v(-0.05, 0.13), Math.cos(a) * 0.06 - 0.05]),
      d = v(0.12, 0.42);
    cable(
      [
        p,
        add(p, [p[0] * 0.5, v(-0.01, 0.05), -0.05]),
        add(p, [p[0] * 0.8, -d * 0.5, -0.07]),
        add(p, [p[0] * 0.7 + v(-0.03, 0.03), -d, -0.05]),
      ],
      v(0.003, 0.006),
      p2 => (p2[1] < sh + 0.02 ? [1, 2, 0.6, 0.4] : [2, 2, 1, 0]),
      sheath(),
      0.4,
      4,
    );
  }
  return {
    pos: new Float32Array(P),
    nor: new Float32Array(N),
    W: new Float32Array(W),
    C: new Float32Array(C),
    I: new Uint32Array(I),
  };
}
