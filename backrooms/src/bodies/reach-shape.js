// What the Reach is made of.
import * as THREE from 'three';

export const REACHER = 15;
export const DARK = 10,
  FLICK = 20; // lamps go out this near it, and shake this near it
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v)),
  lerp = (a, b, t) => a + (b - a) * t,
  sst = (a, b, x) => {
    const t = clamp((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  };
export const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k],
  sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  len = a => Math.hypot(a[0], a[1], a[2]),
  unit = a => {
    const l = len(a) || 1;
    return [a[0] / l, a[1] / l, a[2] / l];
  },
  mix = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
export const rnd = (i, k) => {
    const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
    return v - Math.floor(v);
  },
  bell = (x, w) => Math.exp(-(x * x) / (w * w));
export const ARM = 30,
  FLY = 3,
  HAUL = 2,
  AS = 0.5,
  AN = 62,
  LEGS = 10,
  UP = 1.9,
  LO = 2.7,
  LONG = 4.6,
  FAT = 0.98,
  RN = 30,
  RS = 14,
  DS = 0.15,
  PALE = 8,
  HOLE = 7,
  INK = 9;
const BLACK = [0.007, 0.006, 0.007],
  SKIN = [0.125, 0.108, 0.098],
  GUM = [0.03, 0.027, 0.027],
  VOID = [0.003, 0.003, 0.003];

// ---- what it is made of
const mat = (x, y, z, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) =>
  new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
    new THREE.Vector3(sx, sy, sz),
  );
function fuse(parts) {
  const p = [],
    n = [],
    c = [],
    ix = [];
  for (const [g, m, col, k] of parts) {
    const b = p.length / 3,
      G = m ? g.clone().applyMatrix4(m) : g,
      P = G.attributes.position,
      Q = G.attributes.normal,
      C = g.attributes.color;
    for (let i = 0; i < P.count; i++) {
      p.push(P.getX(i), P.getY(i), P.getZ(i));
      n.push(Q.getX(i), Q.getY(i), Q.getZ(i));
      if (C) c.push(C.getW(i), C.getX(i), C.getY(i), C.getZ(i));
      else c.push(k, ...col);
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
function stick(r, sides, n = 10, open = true) {
  const g = new THREE.CylinderGeometry(1, 1, 1, sides, n, open);
  g.translate(0, 0.5, 0);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i),
      a = Math.atan2(p.getZ(i), p.getX(i)),
      k = Math.hypot(p.getX(i), p.getZ(i)) < 0.01 ? 0 : r(y, a);
    p.setX(i, Math.cos(a) * k);
    p.setZ(i, Math.sin(a) * k);
  }
  g.computeVertexNormals();
  return g;
} // a bone: along y, from 0 to 1
export function hide() {
  // one long bag of muscle. The points are put where they go every frame
  const n = RN * RS + 24,
    g = new THREE.BufferGeometry(),
    m = new Float32Array(n * 4),
    ix = [];
  for (let i = 0; i < n; i++) {
    const qa = (((i % RS) + 0.5) / RS) * 6.2832,
      qr = (i / RS) | 0;
    m.set(i < RN * RS ? [10, Math.cos(qa) * 0.8, Math.sin(qa) * 0.8, qr * 0.2] : [INK, ...mix(GUM, BLACK, 0.5)], i * 4);
  }
  for (let d = 0; d < 2; d++)
    for (let c = 0; c < 3; c++)
      for (let w = 0; w < 2; w++) {
        const a = RN * RS + d * 12 + c * 3 + w;
        ix.push(a, a + 1, a + 3, a + 1, a + 4, a + 3);
      }
  for (let i = 0; i < RN - 1; i++)
    for (let j = 0; j < RS; j++) {
      const a = i * RS + j,
        b = i * RS + ((j + 1) % RS);
      ix.push(a, b, a + RS, b, b + RS, a + RS);
    }
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('aM', new THREE.BufferAttribute(m, 4));
  g.setIndex(ix);
  return g;
}
export const lip = a => -0.235 + 0.3 * Math.pow(Math.abs(a) / 1.35, 1.7),
  GAPE = 1.32; // how high the mouth is, going round the face: up at both ends, nearly to the ears
export function skull(x, y, z) {
  // from a ball to a head: long, swept back, narrow at the crown and the chin
  const W =
      y > 0
        ? (0.325 - 0.035 * bell(y - 0.1, 0.12)) * lerp(1, 0.86, sst(0.4, 1, y))
        : lerp(0.315, 0.165, sst(-0.2, -1, y)),
    H = y > 0 ? 0.345 + 0.045 * sst(0.15, 0.8, y) : 0.37 + 0.15 * sst(-0.3, -1, y);
  return [x * W, y * H, z * (z > 0 ? 0.285 : 0.56) + (y < 0 && z > 0 ? -y * 0.07 : 0) - 0.1 * sst(0.2, 1, y)];
}
function face(part) {
  // 0 the head, 1 the jaw. Long, heavy, no nose to speak of, and a smile that is part of the bone
  const g = new THREE.SphereGeometry(1, part ? 24 : 30, part ? 14 : 20);
  g.rotateY(-Math.PI / 2);
  const p = g.attributes.position,
    col = new Float32Array(p.count * 4);
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i);
    const a = Math.atan2(x, z),
      s = Math.abs(x),
      front = sst(-0.15, 0.35, z),
      wide = sst(GAPE + 0.25, GAPE - 0.1, Math.abs(a));
    const L = lerp(-0.05, lip(a), wide);
    let in1 = 0;
    if (Math.abs(y - L) < 0.085) y = L;
    /* the lip is an edge, and the triangles keep to it */ if (part ? y > L : y < L) {
      in1 = 1;
      const d = Math.min(1, Math.abs(y - L) * 2.2);
      x *= 1 - d * 0.55;
      z = z * (1 - d * 0.6);
      y = L + (part ? -0.05 : 0.05) * d;
    } // the inside of the mouth
    let [X, Y, Z] = skull(x, y, z);
    const ex = s - 0.4,
      ey = y - 0.27,
      r = Math.sqrt(ex * ex + ey * ey * 1.1) / 0.23,
      soc = in1 ? 0 : (1 - sst(0.55, 1, r)) * front,
      rim = in1 ? 0 : bell(r - 1.1, 0.22) * front,
      cheek = in1 ? 0 : bell(s - 0.62, 0.2) * bell(y + 0.08, 0.16) * front,
      temple = in1 ? 0 : bell(s - 0.92, 0.25) * bell(y - 0.3, 0.3),
      br = in1 ? 0 : bell(s - 0.4, 0.3) * bell(y - 0.56, 0.13) * front,
      wr = in1 ? 0 : wide * bell(Math.abs(y - L) - 0.1, 0.06) * front * (0.5 + 0.5 * Math.sin(a * 17));
    Z -= soc * 0.125;
    Z += rim * 0.014 + br * 0.05 + cheek * 0.034;
    X += Math.sign(x) * (cheek * 0.034 - temple * 0.04);
    if (!in1 && y < L) X *= 1 - 0.1 * bell(y + 0.45, 0.16) * front;
    Y += 0.014 * x * front;
    Y += wr * 0.006;
    p.setXYZ(i, X, Y, Z);
    const dk = soc,
      c = in1
        ? mix(GUM, VOID, sst(0.0, 0.35, Math.abs(p.getY(i) / 0.45 - L) + (1 - Math.max(0, z)) * 0.5))
        : mix(
            [0.026, 0.0235, 0.023].map(q => q * (1 + 0.7 * br + 0.8 * cheek + 0.4 * rim)),
            VOID,
            dk,
          );
    col.set([...c, in1 ? INK : dk > 0.75 ? HOLE : INK], i * 4);
  }
  g.computeVertexNormals();
  g.setAttribute('color', new THREE.BufferAttribute(col, 4));
  return g;
}
export function build() {
  const h = [[face(0), null]],
    j = [[face(1), null]],
    fang = (l, w) => {
      const g = new THREE.CylinderGeometry(w * 0.78, w * 1.08, l, 3, 2, true);
      g.translate(0, -l / 2, 0);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const u = -p.getY(i) / l;
        p.setZ(i, p.getZ(i) * 0.6 * (1 - 0.6 * u) - u * u * 0.01);
        p.setX(i, p.getX(i) * (1 - 0.82 * u * u));
      }
      g.computeVertexNormals();
      return g;
    };
  const N = 17,
    gone1 = [4, 25],
    rot = [0.6, 0.52, 0.36];
  for (let i = 0; i < N; i++)
    for (const lo of [0, 1]) {
      if (gone1.includes(i * 2 + lo)) continue;
      const a = ((i + 0.5 + lo * 0.5 + (rnd(i, 21 + lo) - 0.5) * 0.3) / N - 0.5 - lo * 0.02) * 2 * (GAPE - 0.04),
        y = lip(a),
        k = Math.sqrt(Math.max(0.05, 1 - y * y)),
        x = Math.sin(a) * k * 1.045,
        z = Math.cos(a) * k * 1.04,
        L = (0.125 - (0.05 * Math.abs(a)) / GAPE) * (0.74 + 0.48 * rnd(i, 3 + lo)),
        [X0, Y0, Z0] = skull(x * 0.98, y, z),
        g = fang(L, (0.0265 - 0.006 * Math.abs(a)) * (0.85 + 0.35 * rnd(i, 31 + lo))),
        P0 = g.attributes.position,
        col = new Float32Array(P0.count * 4),
        tn = 0.55 + 0.6 * rnd(i, 9 + lo);
      for (let q = 0; q < P0.count; q++) {
        const u = clamp(-P0.getY(q) / L, 0, 1);
        col.set([...mix([0.085, 0.03, 0.016], rot, sst(0.0, 0.45, u)).map(v => v * tn), PALE], q * 4);
      }
      g.setAttribute('color', new THREE.BufferAttribute(col, 4));
      (lo ? j : h).push([
        g,
        mat(
          X0,
          Y0 + (lo ? -0.03 : 0.03),
          Z0 + 0.01,
          1,
          1,
          1,
          lo ? Math.PI : 0,
          lo ? Math.PI - a : a,
          (rnd(i, 5 + lo) - 0.5) * 0.3,
        ),
      ]);
    }
  for (const s of [-1, 1])
    h.push(
      [
        new THREE.SphereGeometry(0.0088, 6, 4),
        mat(s * 0.126, 0.094 + s * 0.006, 0.172, 1.25, 1.2, 1),
        [2.6, 2.5, 2.2],
        PALE,
      ],
      [new THREE.ConeGeometry(0.013, 0.062, 3), mat(s * 0.02, -0.02, 0.276, 1, 1, 0.35, -0.12, 0, s * 0.3), VOID, HOLE],
    ); // two very small lights, a long way in
  const claw = (a, k) => {
    const g = new THREE.CylinderGeometry(0.026, 0.052, 0.22, 4, 1);
    g.translate(0, 0.11, 0);
    const m = new THREE.Matrix4()
      .makeRotationZ(-k)
      .premultiply(new THREE.Matrix4().makeRotationY(a))
      .premultiply(new THREE.Matrix4().makeScale(1, 1 / LO, 1))
      .premultiply(new THREE.Matrix4().makeTranslation(0, 0.905, 0));
    return [g, m, BLACK.map(q => q * 1.6), INK];
  };
  const spur = new THREE.CylinderGeometry(0.18, 0.085, 0.2, 6, 1);
  spur.translate(0, -0.08, 0);
  return {
    up: fuse([
      [
        stick(
          (y, a) =>
            (lerp(0.255, 0.105, sst(0.05, 0.85, y)) + 0.055 * bell(y - 0.3, 0.17) + 0.05 * bell(y - 1, 0.09)) *
            (1 + 0.11 * Math.cos(a * 2 + y * 2.2)),
          7,
          5,
        ),
        null,
        BLACK,
        INK,
      ],
    ]), // a thigh, narrowing to a hard knee
    lo: fuse([
      [
        (() => {
          const g = stick(
              (y, a) =>
                (0.125 * Math.pow(1 - y, 1.1) + 0.062 + 0.045 * bell(y - 0.2, 0.12) - 0.018 * bell(y - 0.93, 0.1)) *
                (1 + 0.1 * Math.cos(a * 2 - y * 4)),
              6,
              5,
            ),
            p = g.attributes.position;
          for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + Math.sin(p.getY(i) * 3.14) * 0.1);
          g.computeVertexNormals();
          return g;
        })(),
        null,
        BLACK,
        INK,
      ],
      [spur, new THREE.Matrix4().makeScale(1, 1 / LO, 1), BLACK.map(q => q * 1.6), INK],
      claw(0.4, 0.75),
      claw(2.5, 0.75),
      claw(4.6, 0.75),
    ]),
    head: fuse(h),
    jaw: fuse(j),
    arm: fuse([[stick((y, a) => 1 + 0.1 * Math.sin(a * 2 + 1) + 0.05 * Math.cos(y * 6.283), 5, 1), null, SKIN, INK]]),
    palm: fuse([
      [
        (() => {
          const g = new THREE.SphereGeometry(1, 8, 6),
            p = g.attributes.position;
          for (let i = 0; i < p.count; i++) {
            const x = p.getX(i),
              y = p.getY(i),
              z = p.getZ(i);
            p.setXYZ(
              i,
              x * (0.062 + 0.022 * y),
              (y + 1) * 0.098,
              z * 0.026 * (1 + 0.25 * Math.cos(x * 9) * sst(0, 0.8, y)),
            );
          }
          g.computeVertexNormals();
          return g;
        })(),
        null,
        SKIN,
        INK,
      ],
    ]),
    bone: fuse([
      [
        stick(y => 0.0165 * (1 - 0.22 * y) * (1 + 0.28 * bell(y, 0.12) + 0.28 * bell(y - 1, 0.12)), 5, 2),
        null,
        SKIN,
        INK,
      ],
    ]),
  };
}
export const HIPS = [-0.1, 0.55, 1.25, 2.1, 3.0],
  fat = u => sst(0, 0.3, u) * 0.62 + 0.1 * bell(u - 0.36, 0.12) + 0.38 * bell(u - 0.88, 0.22),
  HOOD = [-0.86, -0.56, -0.2]; // tail, hips, waist, and most of it in the shoulders. HOOD: where on the skull the last rings of skin are fixed
