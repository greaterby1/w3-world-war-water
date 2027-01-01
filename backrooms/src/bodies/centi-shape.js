// What the centipede is made of.
import * as THREE from 'three';

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v)),
  lerp = (a, b, t) => a + (b - a) * t;
export const CENTI = 14,
  REACH = 12; // from the ceiling to the floor. In a room taller than this even it can't get to you
export const N = 52,
  PITCH = 0.375,
  NECK = 0.62,
  BIG = 1.38,
  FN = 13,
  FL = 0.2,
  LEN = NECK + N * PITCH,
  DS = 0.1,
  C = 0.345,
  G = 0.3,
  KEEP = LEN + 1.5; // twenty metres of it, and as thick as the smallest door you can crawl through
export const mat = (x, y, z, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) =>
  new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
    new THREE.Vector3(sx, sy, sz),
  );
function curve(pts, r0, r1, n = 12) {
  const c = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))),
    g = new THREE.TubeGeometry(c, n, 1, 7, false),
    p = g.attributes.position,
    q = new THREE.Vector3();
  for (let i = 0; i <= n; i++) {
    const m = c.getPointAt(i / n),
      r = lerp(r0, r1, i / n);
    for (let j = 0; j <= 7; j++) {
      const k = i * 8 + j;
      q.fromBufferAttribute(p, k).sub(m).multiplyScalar(r).add(m);
      p.setXYZ(k, q.x, q.y, q.z);
    }
  }
  g.computeVertexNormals();
  return g;
}
function shell(w, h, l, taper = 0) {
  // one plate: domed, wider behind than in front, with a lip that rides over the next
  const g = new THREE.SphereGeometry(1, 22, 14),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i);
    const f = (v, k) => Math.sign(v) * Math.pow(Math.abs(v), k),
      ry = Math.sqrt(Math.max(0, 1 - y * y)) || 1e-4,
      cx = f(x / ry, 0.62),
      cz = f(z / ry, 0.5);
    const k = Math.pow(ry, 0.55);
    x = cx * k;
    z = cz * k;
    const back = 0.5 - z * 0.5;
    p.setXYZ(
      i,
      x * w * (1 - taper * (1 - back)),
      (y > 0 ? y * (1 + 0.22 * Math.exp(-((Math.abs(x) - 0.55) ** 2) * 18)) : y * 0.75) * h * (0.82 + 0.3 * back),
      z * l,
    );
  }
  g.computeVertexNormals();
  return g;
}
const RED = [0.15, 0.04, 0.024],
  DARK = [0.07, 0.024, 0.018],
  BONE = [0.4, 0.325, 0.205],
  VOID = [0.012, 0.008, 0.007],
  TOOTH = [0.52, 0.41, 0.21],
  HORN = [0.055, 0.022, 0.014]; // everything is modelled with its back to +y and its head to +z
function skull() {
  // a person's, or near enough: too long, too many teeth, and stretched over something that was never a person
  const g = new THREE.SphereGeometry(1, 92, 64);
  g.rotateX(Math.PI / 2);
  const p = g.attributes.position,
    col = new Float32Array(p.count * 4),
    b = (x, y, z, X, Y, Z, r) => Math.exp(-((x - X) ** 2 + (y - Y) ** 2 + (z - Z) ** 2) / (r * r)),
    st = (a, c, x) => {
      const t = clamp((x - a) / (c - a), 0, 1);
      return t * t * (3 - 2 * t);
    },
    wob = (x, y, z) =>
      Math.sin(x * 11 + z * 7) * Math.sin(y * 13 - z * 5 + 1) * 0.5 +
      Math.sin(x * 23 - y * 19 + z * 17) * 0.3 +
      Math.sin(z * 37 + x * 31 + y * 7) * 0.2;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i),
      a = Math.abs(x),
      sd = Math.sign(x),
      n = wob(x, y, z);
    const w = z > 0 ? lerp(0.262, 0.15, z ** 3) : lerp(0.262, 0.24, z * z),
      h = y > 0 ? lerp(0.3, 0.195, Math.max(0, z) ** 3) : lerp(0.125, 0.105, Math.abs(z)),
      l = z > 0 ? 0.455 : 0.36;
    let X = x * w,
      Y = y * h,
      Z = z * l;
    // round sockets that go back a long way, one of them bigger and lower than the other, and a hole where the nose was
    const ex = a - (sd > 0 ? 0.5 : 0.47),
      ey = y - (sd > 0 ? 0.3 : 0.34) + ex * (sd > 0 ? 0.28 : 0.12),
      big = sd > 0 ? 0.285 : 0.245,
      sr = (Math.sqrt(ex * ex * 0.92 + ey * ey * 1.25) / big) * (1 + 0.05 * n),
      front = st(0.3, 0.55, z),
      soc = (1 - st(0.62, 1.0, sr)) * front,
      rim = bell2(sr - 1.12, 0.2) * front,
      nx = Math.max(0, a - 0.035 - Math.max(0, 0.24 - y) * 0.34),
      ns = Math.sqrt(nx * nx * 5 + (y - 0.08) ** 2 * 0.9) / 0.16,
      nose = (1 - st(0.55, 1.0, ns)) * st(0.6, 0.85, z) * (1 - 0.55 * bell2(x, 0.022)),
      brow = b(a, y, z, 0.44, 0.68, 0.62, 0.24),
      cheek = b(a, y, z, 0.84, -0.1, 0.56, 0.24),
      under = b(a, y, z, 0.6, -0.42, 0.7, 0.22),
      temple = b(a, y, z, 0.97, 0.3, 0.26, 0.34),
      crest = Math.exp(-((x / 0.06) ** 2)) * Math.max(0, y) * st(0.55, 0.2, z),
      sut = bell2(z + 0.1 + 0.05 * Math.sin(x * 34) + 0.02 * Math.sin(x * 71), 0.022) * Math.max(0, y);
    const hx = x + 0.44,
      hy = y - 0.78,
      hz = z + 0.1,
      hr = Math.sqrt(hx * hx + hy * hy * 0.6 + hz * hz * 0.55) / (0.27 + 0.05 * Math.sin(Math.atan2(hz, hx) * 5)),
      hole = 1 - st(0.8, 1.0, hr),
      dent = bell2(hr - 1.15, 0.3) * st(0, 0.4, y);
    const f = 1 + n * 0.016 + rim * 0.035 + crest * 0.05 - dent * 0.05 - sut * 0.02 - under * 0.1;
    X = X * f + sd * (cheek * 0.03 - temple * 0.034 - soc * 0.01);
    Y = Y * f + brow * 0.026 - (sd < 0 ? 0.01 * st(0, 1, z) : 0);
    Z = Z * f + brow * 0.022 - soc * 0.15 - nose * 0.075;
    if (hole > 0) {
      X += 0.06 * hole;
      Y -= 0.085 * hole;
    }
    p.setXYZ(i, X, Y, Z);
    const dk = Math.max(soc * 1.05, nose, hole),
      grime = clamp(
        0.35 * temple +
          0.5 * under +
          0.45 * bell2(sr - 1.05, 0.35) * front +
          0.6 * dent +
          0.4 * sut +
          0.6 * Math.max(0, n) +
          0.25 * bell2(ns - 1.1, 0.5) * st(0.6, 0.85, z) +
          0.35 * st(0.1, -0.7, y) +
          0.4 * st(-0.3, -0.9, z),
        0,
        1,
      ),
      c = [0.42, 0.335, 0.205].map((q, k) => lerp(q, [0.115, 0.058, 0.024][k], grime) * (1 - 0.985 * clamp(dk, 0, 1)));
    col[i * 4] = c[0];
    col[i * 4 + 1] = c[1];
    col[i * 4 + 2] = c[2];
    col[i * 4 + 3] = dk > 0.8 ? 7 : 3;
  }
  g.computeVertexNormals();
  g.setAttribute('color', new THREE.BufferAttribute(col, 4));
  return g;
}
export const rnd = (i, k) => {
  const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
  return v - Math.floor(v);
}; // the same injuries every time. It is one animal
const bell2 = (x, w) => Math.exp(-(x * x) / (w * w));
// what each piece is made of, for the shader: 1 armour, 2 wet flesh, 3 bone and teeth, 4 leg, 5 eye, 6 drool, 7 black
export const ARM = 1,
  WET = 2,
  OLD = 3,
  LEG = 4,
  LIT = 5,
  SLIME = 6,
  HOLE = 7;
export function fuse(parts) {
  const p = [],
    n = [],
    c = [],
    ix = [];
  for (const [g, m, col, k, tint] of parts) {
    const b = p.length / 3,
      L = g.attributes.position,
      G = g.clone().applyMatrix4(m),
      P = G.attributes.position,
      Q = G.attributes.normal,
      C = g.attributes.color;
    for (let i = 0; i < P.count; i++) {
      p.push(P.getX(i), P.getY(i), P.getZ(i));
      n.push(Q.getX(i), Q.getY(i), Q.getZ(i));
      if (C) c.push(C.getW(i), C.getX(i), C.getY(i), C.getZ(i));
      else {
        const t = tint ? tint(L.getX(i), L.getY(i), L.getZ(i)) : 1;
        c.push(k, ...(Array.isArray(t) ? t : col.map(q => q * t)));
      }
    }
    if (G.index) for (const q of G.index.array) ix.push(q + b);
    else for (let i = 0; i < P.count; i++) ix.push(b + i);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
  g.setAttribute('aM', new THREE.Float32BufferAttribute(c, 4));
  g.setIndex(ix);
  return g;
}
function loft(rows, sides, f) {
  // a closed skin: f(along 0..1, round -pi..pi) gives where, what colour and what of
  const p = [],
    c = [],
    ix = [],
    W = sides + 1;
  for (let i = 0; i <= rows; i++)
    for (let j = 0; j <= sides; j++) {
      const o = f(i / rows, ((j / sides) * 2 - 1) * Math.PI);
      p.push(...o.p);
      c.push(...o.c, o.k);
      if (i < rows && j < sides) {
        const a = i * W + j;
        ix.push(a, a + 1, a + W, a + 1, a + W + 1, a + W);
      }
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(c, 4));
  g.setIndex(ix);
  g.computeVertexNormals();
  const n = g.attributes.normal;
  for (let i = 0; i <= rows; i++) {
    const a = i * W,
      b = a + sides,
      v = [n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)],
      l = Math.hypot(...v) || 1;
    for (const q of [a, b]) n.setXYZ(q, v[0] / l, v[1] / l, v[2] / l);
  }
  return g;
}
const sd3 = s => (s > 0 ? 0.112 : 0.122);
const sst = (a, b, x) => {
    const t = clamp((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  },
  mixc = (a, b, t) => a.map((q, i) => q + (b[i] - q) * t),
  bell = (x, w) => Math.exp(-(x * x) / (w * w));
export let shapes = null;
export function build() {
  const I4 = mat(0, 0, 0),
    spike = (x, y, z, r, l, rx, rz, col = HORN, k = LEG) => [
      new THREE.ConeGeometry(r, l, 7).translate(0, l * 0.42, 0),
      mat(x, y, z, 1, 1, 1, rx, 0, rz),
      col,
      k,
      (a, b) => (b < l * 0.1 ? 1.9 : 1),
    ];
  function seg(sd, base, rim, bare) {
    // one length of it: a roof of armour, folded skin down each side, and a ribbed belly plate
    const warts = Array.from({ length: 34 }, (_, i) => [
        (rnd(i, sd) * 2 - 1) * 1.55,
        0.16 + 0.74 * rnd(i, sd + 1),
        0.5 + rnd(i, sd + 2),
      ]),
      F = (u, a) => {
        // u runs from the front edge to the back lip. a is 0 at the spine
        const A = Math.abs(a),
          top = 1 - sst(1.6, 1.72, A),
          bel = sst(2.22, 2.34, A),
          side = (1 - top) * (1 - bel),
          ca = Math.cos(a),
          sa = Math.sin(a),
          sq = (v, e) => Math.sign(v) * Math.pow(Math.abs(v), e);
        let x = 0.292 * sq(sa, 0.82),
          y = (ca > 0 ? 0.172 : 0.15) * sq(ca, 0.86),
          z = 0.235 - u * 0.5,
          d = 0;
        const lip = sst(0.72, 0.94, u),
          end = sst(0.95, 1, u),
          fr = 1 - sst(0, 0.16, u);
        if (top > 0) {
          d += top * (0.016 + 0.03 * lip - 0.014 * fr);
          d -= top * 0.013 * (bell(A - 0.56, 0.045) + 0.8 * bell(u - 0.24, 0.035) * (A < 1.4 ? 1 : 0));
          d += top * 0.014 * bell(a, 0.1);
          d += top * 0.016 * bell(A - 1.52, 0.09);
          d += top * 0.004 * Math.sin(A * 21 + Math.sin(u * 9) * 1.5) * sst(0.5, 0.9, u);
          for (const [wa, wu, ws] of warts) {
            const q = (a - wa) ** 2 * 60 + (u - wu) ** 2 * 260;
            if (q < 5) d += top * 0.009 * ws * Math.exp(-q);
          }
          z -= top * lip * (0.03 * Math.abs(Math.sin(a * 5.5 + sd)) + 0.035 * bell(A - 1.45, 0.16));
        }
        d += side * (-0.03 + 0.013 * Math.sin(A * 34) + 0.008 * Math.sin(u * 26 + A * 8));
        if (bel > 0) {
          d +=
            bel *
            (0.004 + 0.012 * lip - 0.011 * bell(Math.abs(u - 0.5) - 0.24, 0.035) - 0.012 * bell(Math.PI - A, 0.05));
        }
        let k = 1;
        if (bare && top > 0.5) {
          d += -0.04 + 0.01 * Math.sin(u * 40 + a * 3) + 0.008 * Math.sin(a * 23 + u * 11);
          k = 0;
        }
        d -= end * 0.075 + (u === 0 ? 0.06 : 0);
        const l = Math.hypot(sa * 0.9, ca) || 1;
        x += ((sa * 0.9) / l) * d;
        y += (ca / l) * d;
        let c = mixc(
          base,
          rim,
          clamp(0.85 * bell(A - 1.55, 0.13) + 0.55 * lip * (1 - end) + 0.25 * bell(A - 0.56, 0.03), 0, 1),
        );
        if (!k) c = mixc([0.3, 0.038, 0.034], [0.17, 0.016, 0.018], 0.5 + 0.5 * Math.sin(a * 23 + u * 11));
        c = mixc(c, [0.235, 0.07, 0.052], side);
        c = mixc(
          c,
          mixc(
            [0.4, 0.285, 0.125],
            [0.12, 0.06, 0.03],
            clamp(bell(Math.abs(u - 0.5) - 0.24, 0.05) + lip * 0.7 + bell(Math.PI - A, 0.06), 0, 1),
          ),
          bel,
        );
        const ao = lerp(0.16, 1, sst(0.02, 0.34, u)) * (1 - 0.55 * side) * (1 - 0.75 * end);
        return { p: [x, y, z], c: c.map(q => q * ao), k: side > 0.5 || !k ? WET : ARM };
      };
    const P = [[loft(19, 54, F), I4]];
    for (const s of [-1, 1]) {
      P.push(
        spike(s * 0.3, 0.03, -0.2, 0.03, 0.17, -1.95, s * -0.55),
        spike(s * 0.285, 0.035, -0.06, 0.017, 0.075, -1.6, s * -0.9),
        [
          new THREE.SphereGeometry(1, 14, 10),
          mat(s * 0.262, -0.06, 0.02, 0.06, 0.058, 0.092),
          [0.2, 0.105, 0.05],
          LEG,
          (x, y, z) => 0.55 + 0.6 * Math.max(0, y),
        ],
        [new THREE.TorusGeometry(0.017, 0.008, 6, 12), mat(s * 0.272, 0.012, 0.1, 1, 1, 1, 0, s * 1.4), HORN, LEG],
        [new THREE.SphereGeometry(0.015, 8, 6), mat(s * 0.27, 0.012, 0.1), VOID, HOLE],
      );
      for (let i = 0; i < 7; i++)
        P.push(
          spike(
            s * (0.292 + 0.008 * rnd(i, sd)),
            0.045 + 0.02 * rnd(i, sd + 5),
            0.14 - i * 0.055,
            0.0035,
            0.05 + 0.05 * rnd(i, sd + 6),
            -1.2 - rnd(i, sd + 7),
            s * (-1 - 0.5 * rnd(i, sd + 8)),
            HORN,
          ),
        );
    }
    for (let i = 0; i < 6; i++)
      if (!bare) {
        const a = -1.15 + i * 0.46 + 0.1 * rnd(i, sd);
        P.push(
          spike(
            0.3 * Math.sin(a) * 0.95,
            0.205 * Math.cos(a),
            -0.235,
            0.012,
            0.05 + 0.03 * rnd(i, sd + 9),
            -1.75,
            -a * 0.5,
          ),
        );
      }
    return P;
  }
  const plate = (sd, base, rim) => fuse(seg(sd, base, rim)),
    raw = seg(31, DARK, DARK, 1); // where the armour has come away, there are ribs in it, and a backbone
  for (let i = 0; i < 4; i++)
    for (const s of [-1, 1])
      if (!(s > 0 && i === 2))
        raw.push([
          curve(
            [
              [s * 0.012, 0.168, -0.17 + i * 0.11],
              [s * 0.11, 0.17, -0.165 + i * 0.11],
              [s * 0.215, 0.11, -0.15 + i * 0.11 + s * 0.01],
              [s * 0.275, 0.005, -0.13 + i * 0.11],
            ],
            0.021,
            0.012,
            16,
          ),
          I4,
          BONE,
          OLD,
        ]);
  for (let i = 0; i < 5; i++)
    raw.push(
      [new THREE.SphereGeometry(0.036, 12, 9), mat(0, 0.168, -0.19 + i * 0.095, 0.9, 1.1, 1.05), BONE, OLD],
      [new THREE.ConeGeometry(0.012, 0.06, 6), mat(0, 0.205, -0.2 + i * 0.095, 1, 1, 1, -0.5), BONE, OLD],
    );
  raw.push(
    [shell(0.13, 0.03, 0.12, 0.4), mat(0.2, 0.115, -0.14, 1, 1, 1, 0.3, 0.5, -0.75), DARK, ARM],
    [shell(0.09, 0.026, 0.09, 0.4), mat(-0.23, 0.1, 0.15, 1, 1, 1, -0.4, -0.7, 0.9), RED, ARM],
  );
  const limb = (r, spurs, claw) => {
    const g = loft(30, 12, (u, a) => {
      let q = r(u);
      q *= 1 + 0.1 * Math.cos(a * 2) + 0.05 * Math.cos(a * 5 + u * 3);
      const jt = claw ? bell(u - 0.52, 0.025) + bell(u, 0.05) : bell(u, 0.05) + bell(u - 0.97, 0.04),
        tip = claw ? sst(0.78, 0.96, u) : 0;
      let c = mixc([0.34, 0.2, 0.072], [0.105, 0.04, 0.018], clamp(jt * 0.9 + tip + 0.35 * bell(u - 0.28, 0.1), 0, 1));
      c = mixc(c, [0.03, 0.012, 0.008], tip * 0.8);
      return {
        p: [q * Math.sin(a) + (claw ? 0.03 * sst(0.5, 1, u) ** 2 : 0), u, q * Math.cos(a)],
        c: c.map(v => v * (1 - 0.45 * bell(u, 0.06))),
        k: LEG,
      };
    });
    const P = [[g, I4]];
    for (const [u, a, l] of spurs)
      P.push(
        spike(r(u) * 0.8 * Math.sin(a), u, r(u) * 0.8 * Math.cos(a), 0.0085, l, Math.cos(a) * 1.0, -Math.sin(a) * 1.0),
      );
    return fuse(P);
  };
  const up = limb(
      u =>
        0.03 +
        0.026 * bell(u - 0.22, 0.24) -
        0.01 * sst(0.3, 0.8, u) +
        0.02 * bell(u - 0.97, 0.05) +
        0.01 * bell(u - 0.03, 0.04) -
        0.034 * sst(0.985, 1, u),
      [
        [0.35, 2.6, 0.07],
        [0.55, -2.7, 0.06],
        [0.75, 2.9, 0.08],
        [0.88, -2.2, 0.09],
        [0.9, 1.0, 0.06],
      ],
    ),
    lo = limb(
      u =>
        (0.026 + 0.01 * bell(u - 0.14, 0.16)) * (1 - 0.62 * sst(0.18, 0.55, u)) * (1 - 0.93 * sst(0.56, 1, u)) +
        0.012 * bell(u - 0.52, 0.028) +
        0.01 * bell(u - 0.02, 0.03),
      [
        [0.18, 2.7, 0.06],
        [0.3, -2.6, 0.06],
        [0.44, 2.5, 0.07],
        [0.49, -2.8, 0.08],
        [0.66, 2.9, 0.035],
        [0.78, -2.9, 0.03],
      ],
      1,
    );
  // the head. The teeth stand in gums and the gums sit on the jawbones, and all three follow one curve
  const arc = (u, k = 1) => [0.14 * Math.sin(u * 1.45) * k, 0.2 + 0.432 * Math.cos(u * 1.1) - u * u * 0.05],
    bow = (y, r, k = 1, dz = 0, e = 1) =>
      curve(
        Array.from({ length: 13 }, (_, i) => {
          const u = (i / 6 - 1) * e,
            [x, z] = arc(u, k);
          return [x, y, z + dz];
        }),
        r,
        r,
        40,
      ),
    hook = (l, r) =>
      curve(
        [
          [0, 0.02, 0],
          [0, -l * 0.35, 0.006],
          [0, -l * 0.75, 0.002],
          [0, -l, -0.014],
        ],
        r,
        r * 0.1,
        9,
      ),
    tooth = (x, y) => clamp(0.35 + -y * 14, 0.35, 1);
  const old = (x, y, z) => {
    const n = 0.5 + 0.5 * Math.sin(x * 31 + z * 17) * Math.sin(y * 43 + z * 29 + x * 9),
      k = clamp(0.95 - 0.75 * n * n, 0.3, 1);
    return [BONE[0] * k, BONE[1] * k * (0.88 + 0.12 * k), BONE[2] * k * (0.7 + 0.3 * k)];
  };
  const P = [
      [skull(), mat(0, 0.03, 0.2), BONE, OLD],
      [bow(-0.012, 0.038, 0.95, -0.022, 1.08), I4, BONE, OLD, old],
      [bow(-0.044, 0.022, 1, -0.002, 1.05), mat(0, 0, 0), [0.105, 0.034, 0.026], WET],
      [shell(0.128, 0.03, 0.2), mat(0, -0.03, 0.4), [0.2, 0.035, 0.035], WET],
      [
        loft(12, 40, (u, a) => {
          const q = 1 + 0.05 * Math.sin(a * 9 + u * 5) + 0.06 * Math.sin(u * 22);
          return {
            p: [0.225 * Math.sin(a) * q * (1 + 0.1 * u), 0.165 * Math.cos(a) * q - 0.01, 0.02 - u * 0.34],
            c: [0.16 - 0.05 * Math.sin(a * 9 + u * 5), 0.03, 0.026].map(v => v * (0.35 + 0.65 * Math.sin(u * 2.6))),
            k: WET,
          };
        }),
        I4,
      ],
    ],
    J = [];
  J.push(
    [
      curve(
        [
          ...Array.from({ length: 11 }, (_, i) => {
            const u = 1 - i / 5,
              [x, z] = arc(u, 0.97);
            return [x, -0.036, z - 0.24];
          }),
        ],
        0.038,
        0.038,
        40,
      ),
      I4,
      BONE,
      OLD,
      old,
    ],
    [bow(-0.006, 0.021, 0.95, -0.236, 1.02), I4, [0.105, 0.034, 0.026], WET],
    [shell(0.112, 0.026, 0.2), mat(0, -0.034, 0.16), [0.18, 0.04, 0.036], WET],
    [
      curve(
        [
          [0, -0.02, -0.02],
          [0.01, 0.01, 0.12],
          [-0.01, 0.022, 0.26],
          [0.025, 0.006, 0.37],
        ],
        0.04,
        0.014,
        14,
      ),
      mat(0, 0, 0, 1, 0.62, 1),
      [0.3, 0.07, 0.075],
      WET,
    ],
  );
  for (const s of [-1, 1]) {
    J.push([
      curve(
        [
          [s * 0.134, -0.036, 0.108],
          [s * 0.168, -0.03, 0.0],
          [s * 0.2, 0.01, -0.11],
          [s * 0.213, 0.085, -0.19],
        ],
        0.038,
        0.03,
        18,
      ),
      I4,
      BONE,
      OLD,
      old,
    ]);
    P.push([
      new THREE.SphereGeometry(s > 0 ? 0.024 : 0.013, 14, 12),
      mat(s * 0.112, sd3(s), 0.395, 0.6, 1.1, 0.8),
      [0.95, 0.62, 0.06],
      LIT,
    ]);
    P.push([
      curve(
        [
          [s * 0.2, 0.02, 0.02],
          [s * 0.265, 0.0, 0.2],
          [s * 0.235, -0.01, 0.36],
          [s * 0.14, 0.004, 0.47],
        ],
        0.03,
        0.026,
        18,
      ),
      I4,
      BONE,
      OLD,
      old,
    ]); // cheekbone
    for (let i = 0; i < 4; i++)
      P.push([
        curve(
          [
            [s * (0.205 - i * 0.018), 0.0 - i * 0.008, 0.16 + i * 0.075],
            [s * (0.218 - i * 0.018), -0.075, 0.15 + i * 0.08],
            [s * (0.185 - i * 0.012), -0.15, 0.13 + i * 0.07],
          ],
          0.014 - i * 0.001,
          0.007,
          10,
        ),
        I4,
        [0.3, 0.055, 0.045],
        WET,
      ]); // what still holds the jaw on
    const hk = (x, y, z) => mixc([0.26, 0.075, 0.028], [0.03, 0.012, 0.008], sst(0.3, 0.72, z));
    if (s < 0)
      P.push(
        [
          curve(
            [
              [-0.2, -0.08, -0.1],
              [-0.42, -0.1, 0.06],
              [-0.47, -0.13, 0.27],
            ],
            0.092,
            0.07,
            18,
          ),
          I4,
          RED,
          ARM,
        ],
        [
          new THREE.ConeGeometry(0.066, 0.12, 9),
          mat(-0.47, -0.14, 0.32, 1, 1, 0.8, 1.5, 0, 0.25),
          [0.32, 0.05, 0.045],
          WET,
        ],
        [new THREE.ConeGeometry(0.034, 0.16, 5), mat(-0.445, -0.15, 0.335, 1, 1, 1, 1.35, 0, -0.2), HORN, ARM],
      );
    else
      P.push(
        [
          curve(
            [
              [s * 0.2, -0.08, -0.1],
              [s * 0.43, -0.11, 0.1],
              [s * 0.47, -0.16, 0.42],
              [s * 0.27, -0.2, 0.7],
              [s * 0.07, -0.2, 0.82],
            ],
            0.092,
            0.007,
            34,
          ),
          I4,
          RED,
          ARM,
          hk,
        ],
        ...[0.3, 0.42, 0.54].map((z, i) => spike(s * [0.455, 0.455, 0.395][i], -0.16, z, 0.021, 0.085, 0.3, s * 1.45)),
      );
    P.push([new THREE.SphereGeometry(0.044, 12, 9), mat(s * 0.13, 0.165, 0.27), HORN, LEG]);
    for (let i = 0; i < 10; i++) {
      const u = (i + 0.5) / 10,
        L = (i === 2 ? 0.125 : i === 0 ? 0.07 : 0.088 - i * 0.004) * (0.85 + 0.3 * rnd(i, 40 + s)),
        lean = 0.16 * (rnd(i, 50 + s) - 0.5);
      const [x, z] = arc(u * s);
      if (!(s < 0 ? i === 1 || i === 5 : i === 4))
        P.push([hook(L, 0.0155), mat(x, -0.052, z, 1, 1, 1, 0.05 + lean, -u * s * 1.3, lean), TOOTH, OLD, tooth]);
      const [X, Z] = arc((u * 0.96 + 0.02) * s, 0.95);
      if (!(s > 0 && i === 3) && !(s < 0 && i === 6))
        J.push([
          hook(L * 0.92, 0.0145),
          mat(X, 0.0, Z - 0.236, 1, 1, 1, Math.PI + 0.06 + lean, u * s * 1.3, lean),
          TOOTH,
          OLD,
          tooth,
        ]);
    }
  }
  return (shapes = {
    a: plate(3, [0.062, 0.022, 0.015], [0.3, 0.135, 0.036]),
    b: plate(17, [0.105, 0.03, 0.017], [0.34, 0.165, 0.05]),
    c: fuse(raw),
    up,
    lo,
    feel: fuse([
      [new THREE.CylinderGeometry(0.82, 1, 1, 9, 1).translate(0, 0.5, 0), I4, HORN, LEG],
      [new THREE.SphereGeometry(1, 9, 7), new THREE.Matrix4().makeScale(1.22, 0.13, 1.22), [0.1, 0.04, 0.018], LEG],
    ]),
    head: fuse(P),
    jaw: fuse(J),
  });
}
