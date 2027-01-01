// A body with nobody in it: 21 points, bones that keep their length, joints that only go one way. Verlet, so it can't blow up.
const len = a => Math.hypot(a[0], a[1], a[2]),
  sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  unit = a => {
    const l = len(a) || 1;
    return [a[0] / l, a[1] / l, a[2] / l];
  };
const turn = (v, x, c) => {
  const k = 1 / (1 + c),
    d = dot(x, v) * k,
    w = cross(x, v);
  return [v[0] * c + w[0] + x[0] * d, v[1] * c + w[1] + x[1] * d, v[2] * c + w[2] + x[2] * d];
}; // x: axis * sin, c: cos
const RAD = [
  0.115, 0.115, 0.1, 0.08, 0.085, 0.085, 0.055, 0.045, 0.05, 0.085, 0.055, 0.045, 0.05, 0.11, 0.07, 0.06, 0.07, 0.11,
  0.07, 0.06, 0.07,
];
const UPPER = [1, 2, 3, 5, 9],
  LOWER = [0, 1, 13, 17];
const AT = f => [
  f(0).a,
  f(0).b,
  f(1).b,
  f(2).a,
  f(2).b,
  ...[3, 6, 9, 12].flatMap(i => [f(i).a, f(i).b, f(i + 1).b, f(i + 2).b]),
];
export class Doll {
  constructor(rig, dir, force) {
    // takes over from wherever the walk had got to
    const B = rig.S.B,
      q = rig.pts,
      at = (p, f) => [
        f(0).a,
        f(0).b,
        f(1).b,
        f(2).a,
        f(2).b,
        ...[3, 6, 9, 12].flatMap(i => [f(i).a, f(i).b, f(i + 1).b, f(i + 2).b]),
      ];
    const rest = at(0, i => B[i]);
    this.p = at(0, i => ({ a: q[i][0], b: q[i][1] })).map(v => [...v]);
    this.o = this.p.map(v => [...v]);
    this.rig = rig;
    this.t = 0;
    this.push = [dir[0] * force, dir[1] * force];
    this.still = 0;
    this.done = 0;
    this.acc = 0;
    this.hit = 0;
    const v = 0.0083;
    this.p.forEach((p, i) => {
      const h = Math.max(0, p[1] - rig.p[1]) / 1.6;
      this.o[i][0] -= dir[0] * force * h * v;
      this.o[i][2] -= dir[1] * force * h * v;
    });
    for (const i of [14, 18]) {
      this.o[i][0] += Math.sin(rig.yaw) * -1.1 * v;
      this.o[i][2] += Math.cos(rig.yaw) * -1.1 * v;
    }
    this.p.forEach((p, i) => {
      this.o[i][0] += (Math.random() - 0.5) * 0.006;
      this.o[i][2] += (Math.random() - 0.5) * 0.006;
    });
    const L = (this.L = []),
      add = (a, b, lo) => L.push([a, b, len(sub(rest[a], rest[b])), lo || 0]);
    for (const S of [UPPER, LOWER])
      for (let i = 0; i < S.length; i++) for (let j = i + 1; j < S.length; j++) add(S[i], S[j]);
    add(3, 4);
    for (const i of [5, 9, 13, 17]) for (let k = 0; k < 3; k++) add(i + k, i + k + 1);
    add(4, 1, 0.95);
    add(4, 5, 0.8);
    add(4, 9, 0.8);
    add(0, 2, 0.95);
    add(13, 5, 0.93);
    add(17, 9, 0.93);
    add(13, 15, 0.66);
    add(17, 19, 0.66);
    add(14, 1, 0.8);
    add(18, 1, 0.8);
    add(14, 2, 0.72);
    add(18, 2, 0.72);
    add(5, 7, 0.5);
    add(9, 11, 0.5);
    L.push(
      [14, 18, 0.17, 1],
      [15, 19, 0.15, 1],
      [16, 20, 0.15, 1],
      [6, 0, 0.25, 1],
      [10, 0, 0.25, 1],
      [7, 1, 0.2, 1],
      [11, 1, 0.2, 1],
    ); // the last ones only stop things closing up
    this.bones = [
      [0, 0, 1],
      [1, 1, 2],
      [2, 3, 4],
      ...[5, 9, 13, 17].flatMap((r, l) => [0, 1, 2].map(k => [3 + l * 3 + k, r + k, r + k + 1])),
    ];
    this.M = this.bones.map(([b, i, j]) => ({
      d: unit(sub(this.p[j], this.p[i])),
      c: [0, 4, 8].map(k => unit([rig.m[b * 16 + k], rig.m[b * 16 + k + 1], rig.m[b * 16 + k + 2]])),
    }));
  }
  step(dt) {
    if (this.done) return;
    this.t += dt;
    this.acc = Math.min(0.05, this.acc + dt);
    let mv = 0;
    while (this.acc >= 1 / 120) {
      this.acc -= 1 / 120;
      mv = this.tick(1 / 120);
    }
    if (mv && mv < 0.0004) {
      if ((this.still += dt) > 0.5) this.done = 1;
    } else if (mv) this.still = 0;
    if (this.t > 9) this.done = 1;
    this.write();
  }
  tick(h) {
    const P = this.p,
      O = this.o,
      rig = this.rig;
    let mv = 0;
    P.forEach((p, i) => {
      const o = O[i];
      for (let k = 0; k < 3; k++) {
        let v = (p[k] - o[k]) * 0.994;
        v = Math.max(-0.07, Math.min(0.07, v));
        o[k] = p[k];
        p[k] += v - (k === 1 ? 9.8 * h * h : 0);
      }
    });
    if (this.t < 0.7)
      for (const i of [2, 3, 4, 5, 9]) {
        P[i][0] += this.push[0] * 1.3 * h * h;
        P[i][2] += this.push[1] * 1.3 * h * h;
      } // already going over
    if (this.pull)
      for (const [i, g, s] of this.pull)
        for (let k = 0; k < 3; k++) {
          const d = (g[k] - P[i][k]) * s;
          P[i][k] += d;
          O[i][k] += d * 0.8;
        }
    for (let n = 0; n < 10; n++) {
      for (const [a, b, r, lo] of this.L) {
        const p = P[a],
          q = P[b],
          d = sub(q, p),
          l = len(d) || 1e-5;
        if (lo && l >= r * lo) continue;
        const e = ((l - (lo ? r * lo : r)) / l) * 0.5;
        for (let k = 0; k < 3; k++) {
          p[k] += d[k] * e;
          q[k] -= d[k] * e;
        }
      }
      if (n % 3 === 0) {
        const joint = (a, b, c, side, s) => {
          const f = unit(cross(side, sub(P[1], P[0]))),
            A = P[a],
            C = P[c],
            M = P[b],
            m = [(A[0] + C[0]) / 2, (A[1] + C[1]) / 2, (A[2] + C[2]) / 2],
            k = dot(sub(M, m), f) * s;
          if (k < 0.004) {
            const e = (0.004 - k) * s * 0.5;
            for (let i = 0; i < 3; i++) {
              M[i] += f[i] * e;
              A[i] -= f[i] * e * 0.5;
              C[i] -= f[i] * e * 0.5;
            }
          }
        };
        const hs = sub(P[13], P[17]),
          ss = sub(P[5], P[9]);
        joint(13, 14, 15, hs, 1);
        joint(17, 18, 19, hs, 1);
        joint(5, 6, 7, ss, -1);
        joint(9, 10, 11, ss, -1);
      }
      if (n > 5) for (let i = 0; i < P.length; i++) this.solid(P[i], O[i], RAD[i], i);
    }
    P.forEach((p, i) => {
      mv += len(sub(p, O[i]));
    });
    return mv / P.length;
  }
  solid(p, o, r, i) {
    const rig = this.rig,
      y0 = p[1];
    if (i !== 5 && i !== 9) {
      const x = p[0],
        z = p[2];
      rig.lim(p);
      p[1] = y0;
      if (p[0] !== x || p[2] !== z) {
        o[0] += (p[0] - o[0]) * 0.4;
        o[2] += (p[2] - o[2]) * 0.4;
      }
    }
    for (const q of rig.furn || []) {
      if (p[1] - r > q[7] || p[1] + r < q[6]) continue;
      const px = p[0] - q[0],
        pz = p[2] - q[1],
        a = px * q[2] - pz * q[3],
        b = px * q[3] + pz * q[2],
        ea = q[4] + r - Math.abs(a),
        eb = q[5] + r - Math.abs(b),
        et = q[7] + r - p[1];
      if (ea <= 0 || eb <= 0) continue;
      if (et < ea && et < eb) {
        p[1] += et;
        this.rub(p, o, 0.35);
      } else if (ea < eb) {
        const s = Math.sign(a || 1) * ea;
        p[0] += s * q[2];
        p[2] -= s * q[3];
      } else {
        const s = Math.sign(b || 1) * eb;
        p[0] += s * q[3];
        p[2] += s * q[2];
      }
    }
    const f = rig.g(p[0], p[2]) + r;
    if (p[1] < f) {
      if (i < 5 && f - p[1] > 0.004 && !this.hit) this.hit = 1;
      p[1] = f;
      this.rub(p, o, 0.3);
      o[1] = Math.max(o[1], p[1] - 0.0005);
    }
  }
  knock(x, z, v) {
    if (this.up) return;
    this.done = 0;
    this.still = 0;
    this.t = Math.min(this.t, 3);
    this.p.forEach((p, i) => {
      const k = (v / 120) * (i < 13 ? 1 : 0.5);
      this.o[i][0] -= x * k;
      this.o[i][1] -= k * 0.8;
      this.o[i][2] -= z * k;
    });
  } // somebody hit it where it lay
  rub(p, o, k) {
    o[0] += (p[0] - o[0]) * k;
    o[2] += (p[2] - o[2]) * k;
  }
  // Something else has hold of it now. It is lifted by the middle, like a coat off a floor: chest first, everything else hanging; then the feet find the ground, and last of all the head comes up
  raise(dt, to, fast = 1) {
    // to: the same body, standing. Returns true once it is
    if (!this.up) {
      this.up = 0.001;
      this.from = this.p.map(v => [...v]);
      this.done = 0;
      this.push = [0, 0];
      this.acc = 0;
    }
    const u = (this.up += dt * fast),
      g = AT(i => ({ a: to.pts[i][0], b: to.pts[i][1] })),
      S = (a, b) => {
        const k = Math.max(0, Math.min(1, (u - a) / (b - a)));
        return k * k * (3 - 2 * k);
      },
      mix = (i, k, y) => this.from[i].map((v, n) => v + (g[i][n] - v) * (n === 1 ? y : k)),
      pull = (this.pull = []);
    if (u < 1.3) {
      if (Math.random() < dt * 7) {
        const i = [8, 12, 16, 20, 4, 7][(Math.random() * 6) | 0];
        for (let k = 0; k < 3; k++) this.o[i][k] -= (Math.random() - (k === 1 ? 0.1 : 0.5)) * 0.018;
      }
    }
    if (u > 1) {
      const c = S(1, 3.4),
        h = S(1.7, 3.9),
        f = S(1.5, 2.9);
      pull.push(
        [2, mix(2, S(1, 3), c), 0.1],
        [1, mix(1, S(1.2, 3.2), S(1.2, 3.7)), 0.08],
        [0, mix(0, S(1.4, 3.3), h), 0.08],
      );
      for (const i of [15, 19, 16, 20]) pull.push([i, mix(i, f, f), 0.05 + 0.12 * f]);
      for (const i of [14, 18]) pull.push([i, mix(i, h, h), 0.03 * h]);
      for (const i of [5, 9]) pull.push([i, mix(i, c, c), 0.06 * c]);
    }
    this.acc = Math.min(0.05, this.acc + dt);
    while (this.acc >= 1 / 120) {
      this.acc -= 1 / 120;
      this.tick(1 / 120);
    }
    this.write();
    const k = S(4.1, 5.2);
    if (k > 0) blend(this.rig.m, to.m, k);
    return u > 5.2;
  }
  write() {
    // carry each bone's own twist along with it; the trunk takes its twist from the shoulders and hips
    const P = this.p,
      m = this.rig.m,
      B = this.rig.S.B;
    this.bones.forEach(([b, i, j], n) => {
      const M = this.M[n],
        d = unit(sub(P[j], P[i])),
        c = dot(M.d, d),
        x = cross(M.d, d);
      if (c > -0.99) M.c = M.c.map(v => turn(v, x, c));
      M.d = d;
      if (n < 3) {
        const s = n ? sub(P[5], P[9]) : sub(P[13], P[17]),
          k = dot(s, d),
          w = unit([s[0] - d[0] * k, s[1] - d[1] * k, s[2] - d[2] * k]),
          X = M.c[0],
          a = Math.atan2(dot(cross(X, w), d), dot(X, w)) * (n === 2 ? 0.06 : 0.5),
          ca = Math.cos(a),
          sa = Math.sin(a);
        M.c = M.c.map(v => {
          const u = cross(d, v),
            q = dot(d, v) * (1 - ca);
          return [v[0] * ca + u[0] * sa + d[0] * q, v[1] * ca + u[1] * sa + d[1] * q, v[2] * ca + u[2] * sa + d[2] * q];
        });
      }
      const Y = unit(M.c[1]),
        k = dot(M.c[0], Y),
        X = unit([M.c[0][0] - Y[0] * k, M.c[0][1] - Y[1] * k, M.c[0][2] - Y[2] * k]),
        Z = cross(X, Y);
      M.c = [X, Y, Z];
      const r = B[b].a,
        q = P[i];
      m.set(
        [
          ...X,
          0,
          ...Y,
          0,
          ...Z,
          0,
          q[0] - X[0] * r[0] - Y[0] * r[1] - Z[0] * r[2],
          q[1] - X[1] * r[0] - Y[1] * r[1] - Z[1] * r[2],
          q[2] - X[2] * r[0] - Y[2] * r[1] - Z[2] * r[2],
          1,
        ],
        b * 16,
      );
    });
    this.rig.head = P[4];
  }
}

function blend(a, b, k) {
  // every bone the short way round from one pose to the other
  for (let o = 0; o + 16 <= a.length; o += 16) {
    const X = [0, 1, 2].map(i => a[o + i] + (b[o + i] - a[o + i]) * k),
      Y0 = [4, 5, 6].map(i => a[o + i] + (b[o + i] - a[o + i]) * k);
    if (!(len(X) > 0.05 && len(Y0) > 0.05)) {
      if (k > 0.5) for (let i = 0; i < 16; i++) a[o + i] = b[o + i];
      continue;
    }
    const Y = unit(Y0),
      d = dot(X, Y),
      x = unit([X[0] - Y[0] * d, X[1] - Y[1] * d, X[2] - Y[2] * d]),
      z = cross(x, Y);
    for (let i = 0; i < 3; i++) {
      a[o + i] = x[i];
      a[o + 4 + i] = Y[i];
      a[o + 8 + i] = z[i];
      a[o + 12 + i] += (b[o + 12 + i] - a[o + 12 + i]) * k;
    }
  }
}
