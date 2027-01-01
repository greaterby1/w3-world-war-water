// One soldier. He keeps to the rooms round the camp, goes to wherever somebody is dying, and shoots at whatever did it until it leaves.
import * as THREE from 'three';

// a few boxes and tubes, in the form the door shader reads
export function solid(parts) {
  const p = [],
    n = [],
    c = [],
    s = [],
    ix = [];
  for (const [g, m, col] of parts) {
    const b = p.length / 3,
      G = g.clone().applyMatrix4(m),
      P = G.attributes.position,
      N = G.attributes.normal;
    for (let i = 0; i < P.count; i++) {
      p.push(P.getX(i), P.getY(i), P.getZ(i));
      n.push(N.getX(i), N.getY(i), N.getZ(i));
      c.push(0, ...col);
      s.push(P.getX(i) * 0.6, P.getY(i) * 0.3);
    }
    if (G.index) for (const q of G.index.array) ix.push(q + b);
    else for (let i = 0; i < P.count; i++) ix.push(b + i);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
  g.setAttribute('aM', new THREE.Float32BufferAttribute(c, 4));
  g.setAttribute('aS', new THREE.Float32BufferAttribute(s, 2));
  g.setIndex(ix);
  return g;
}
const at = (x, y, z, rx = 0) => new THREE.Matrix4().makeRotationX(rx).setPosition(x, y, z),
  bx = (w, h, d, x, y, z, c, rx) => [new THREE.BoxGeometry(w, h, d), at(x, y, z, rx), c],
  tb = (r, l, x, y, z, c) => [new THREE.CylinderGeometry(r, r, l, 8), at(x, y, z, Math.PI / 2), c];
const B1 = [0.03, 0.031, 0.033],
  B2 = [0.055, 0.057, 0.06],
  TAN = [0.17, 0.145, 0.1],
  VEST = [0.085, 0.092, 0.066],
  WEB = [0.06, 0.066, 0.046],
  RUB = [0.026, 0.026, 0.027],
  SHELL = [0.1, 0.108, 0.078],
  GL = [0.02, 0.05, 0.045];
// a sheet of points n across by m down, joined up. f(u, v) says where each goes
function sheet(n, m, f) {
  const p = [],
    ix = [];
  for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) p.push(...f(i / n, j / m));
  for (let j = 0; j < m; j++)
    for (let i = 0; i < n; i++) {
      const a = j * (n + 1) + i,
        b = a + 1,
        c = a + n + 1,
        d = c + 1;
      ix.push(a, c, b, b, c, d);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setIndex(ix);
  g.computeVertexNormals();
  return g;
}
const I4 = new THREE.Matrix4(),
  by = (a, b, k) => a + (b - a) * k;
// a stiff panel wrapped round the body: rows of [height, half width], z where it sits at the middle, k how hard it curves, th how thick. s: 1 in front, -1 behind
function panel(rows, z, k, th, n, col, s = 1, x0 = 0, tip = 0) {
  const m = rows.length - 1,
    at = (u, v, o) => {
      const q = v * m,
        a = Math.min(m - 1, Math.floor(q)),
        y = by(rows[a][0], rows[a + 1][0], q - a),
        w = by(rows[a][1], rows[a + 1][1], q - a),
        x = x0 + (u * 2 - 1) * w * s;
      return [x, y, s * (z - k * x * x + o + tip * (y - rows[m][0]))];
    };
  const c = (a, b) => [sheet(a, b[0], b[1]), I4, col];
  return [
    c(n, [
      m,
      (u, v) => {
        const e = Math.min(1, Math.min(u, 1 - u, v * 0.8, (1 - v) * 0.8) * 9);
        return at(u, v, th * (0.72 + 0.28 * e));
      },
    ]),
    c(n, [1, (u, v) => at(u, 0, th * 0.72 * v)]),
    c(n, [1, (u, v) => at(u, 1, th * 0.72 * (1 - v))]),
    c(1, [m, (u, v) => at(0, v, th * 0.72 * u)]),
    c(1, [m, (u, v) => at(1, v, th * 0.72 * (1 - u))]),
  ];
}
// a box with its front edges taken off, facing out along s
function pouch(w, h, d, x, y, z, col, s = 1, ry = 0) {
  const a = w / 2,
    b = h / 2,
    t = Math.min(w, h, d) * 0.24,
    P = [
      [-a, -b, 0],
      [a, -b, 0],
      [a, b, 0],
      [-a, b, 0],
      [-a, -b, d - t],
      [a, -b, d - t],
      [a, b, d - t],
      [-a, b, d - t],
      [-a + t, -b + t, d],
      [a - t, -b + t, d],
      [a - t, b - t, d],
      [-a + t, b - t, d],
    ],
    ix = [];
  const q = (i, j, k, l) => ix.push(i, j, k, i, k, l);
  q(8, 9, 10, 11);
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    q(i, j, j + 4, i + 4);
    q(i + 4, j + 4, j + 8, i + 8);
  }
  let g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P.flat(), 3));
  g.setIndex(ix);
  g = g.toNonIndexed();
  g.computeVertexNormals();
  return [g, new THREE.Matrix4().makeRotationY((s < 0 ? Math.PI : 0) + ry).setPosition(x, y, z), col];
}
const rod = (r, l, x, y, z, col, rx = 0, rz = 0, n = 8) => [
  new THREE.CylinderGeometry(r, r, l, n),
  new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, 0, rz)).setPosition(x, y, z),
  col,
];
// a band round the trunk between two heights, from angle a0 to a1 (0 is straight ahead)
const band = (y0, y1, rx, rz, a0, a1, n, col) => [
  sheet(n, 1, (u, v) => {
    const a = by(a0, a1, u);
    return [Math.sin(a) * rx, by(y1, y0, v), Math.cos(a) * rz];
  }),
  I4,
  col,
];
let made = null;
function shapes() {
  if (made) return made;
  // z runs down the barrel, the grip is at the origin
  const gun = solid([
    bx(0.034, 0.05, 0.2, 0, 0.062, 0.04, B1),
    bx(0.028, 0.034, 0.17, 0, 0.028, 0.05, B1),
    bx(0.027, 0.095, 0.036, 0, -0.018, -0.016, RUB, 0.32),
    bx(0.024, 0.07, 0.052, 0, -0.005, 0.102, B2, -0.1),
    bx(0.024, 0.07, 0.05, 0, -0.068, 0.117, B2, -0.26),
    pouch(0.042, 0.046, 0.25, 0, 0.06, 0.145, TAN),
    bx(0.046, 0.01, 0.24, 0, 0.06, 0.265, B2),
    tb(0.0095, 0.2, 0, 0.064, 0.485, B2),
    tb(0.0145, 0.06, 0, 0.064, 0.6, B1),
    tb(0.0135, 0.13, 0, 0.062, -0.115, B1),
    pouch(0.034, 0.075, 0.085, 0, 0.048, -0.25, TAN),
    bx(0.026, 0.1, 0.018, 0, 0.04, -0.255, RUB),
    bx(0.02, 0.01, 0.34, 0, 0.092, 0.13, B1),
    pouch(0.034, 0.036, 0.055, 0, 0.114, 0.025, B1),
    tb(0.014, 0.062, 0, 0.122, 0.052, GL),
    bx(0.01, 0.03, 0.01, 0, 0.108, 0.37, B1),
    rod(0.011, 0.07, 0.032, 0.062, 0.3, B1, Math.PI / 2),
    bx(0.01, 0.008, 0.06, 0, -0.004, 0.046, B1),
    rod(0.009, 0.075, 0, 0.005, 0.245, RUB, 0.12),
  ]);
  // the helmet: cut high over the ears, long at the back
  const cy = 1.722,
    rim = a => {
      const c = Math.cos(a),
        s = Math.abs(Math.sin(a));
      return 1.3 + (c > 0 ? 0.02 : 0.42) * Math.abs(c) ** 1.4 - 0.16 * s ** 4;
    },
    shell = (u, v, r = 1) => {
      const a = u * Math.PI * 2,
        t = Math.min(1, v) * rim(a);
      return [
        Math.sin(a) * Math.sin(t) * 0.121 * r,
        cy + Math.cos(t) * 0.142 * r,
        Math.cos(a) * Math.sin(t) * (Math.cos(a) > 0 ? 0.134 : 0.136) * r - 0.004,
      ];
    };
  const H = [
    [sheet(24, 8, (u, v) => shell(u, v)), I4, SHELL],
    [
      sheet(24, 1, (u, v) => {
        const p = shell(u, 1, 1 - v * 0.26);
        return p;
      }),
      I4,
      RUB,
    ],
    pouch(0.044, 0.04, 0.014, 0, 1.812, 0.1, B1),
    bx(0.03, 0.016, 0.018, 0, 1.8, 0.116, B2),
  ];
  H.push([
    sheet(10, 1, (u, v) => {
      const a = by(-1.5, 1.5, u),
        r = 1.012;
      return [
        Math.sin(a) * 0.16 * 0 + by(-0.02, 0.02, v),
        cy + Math.cos(a) * 0.142 * r,
        Math.sin(a) * 0.134 * r - 0.004,
      ];
    }),
    I4,
    WEB,
  ]); // the seam of cloth over the top
  for (const s of [-1, 1]) {
    H.push(
      bx(0.01, 0.02, 0.11, s * 0.119, 1.752, -0.006, B1),
      rod(0.036, 0.03, s * 0.108, 1.688, -0.006, B2, 0, Math.PI / 2, 12),
      rod(0.028, 0.012, s * 0.126, 1.688, -0.006, RUB, 0, Math.PI / 2, 12),
      bx(0.006, 0.08, 0.012, s * 0.098, 1.645, 0.03, WEB, -0.5),
    );
  }
  H.push(
    rod(0.0035, 0.075, 0.1, 1.655, 0.055, B1, Math.PI / 2 - 0.3),
    pouch(0.03, 0.018, 0.04, -0.124, 1.775, 0.01, B1),
    pouch(0.06, 0.034, 0.024, 0, 1.742, -0.128, WEB, -1),
  );
  const V = [
    ...panel(
      [
        [1.475, 0.092],
        [1.44, 0.118],
        [1.38, 0.148],
        [1.27, 0.152],
        [1.1, 0.15],
      ],
      0.152,
      1.75,
      0.03,
      8,
      VEST,
    ),
    ...panel(
      [
        [1.485, 0.1],
        [1.44, 0.135],
        [1.3, 0.152],
        [1.1, 0.15],
      ],
      0.148,
      1.6,
      0.03,
      8,
      VEST,
      -1,
    ),
  ];
  for (const y of [1.395, 1.35, 1.305])
    V.push(
      ...panel(
        [
          [y + 0.011, 0.128],
          [y - 0.011, 0.128],
        ],
        0.182,
        1.75,
        0.004,
        6,
        WEB,
      ),
    );
  for (const y of [1.42, 1.13])
    V.push(
      ...panel(
        [
          [y + 0.012, 0.13],
          [y - 0.012, 0.13],
        ],
        0.178,
        1.6,
        0.004,
        6,
        WEB,
        -1,
      ),
    );
  for (const s of [-1, 1]) {
    V.push(
      [
        sheet(8, 1, (u, v) => {
          const a = by(-1.25, 1.25, u);
          return [
            s * (0.108 + (v - 0.5) * -0.058 * s * s * -s),
            1.462 + Math.cos(a) * 0.062,
            Math.sin(a) * 0.15 + 0.006,
          ];
        }),
        I4,
        VEST,
      ],
      band(1.105, 1.245, 0.208, 0.172, s * 0.92, s * 2.2, 7, VEST),
      band(1.15, 1.172, 0.212, 0.176, s * 0.92, s * 2.2, 7, WEB),
      band(1.195, 1.217, 0.212, 0.176, s * 0.92, s * 2.2, 7, WEB),
    );
  }
  for (const x of [-0.088, 0, 0.088]) {
    const z = 0.176 - 1.75 * x * x,
      r = x * 3.2;
    V.push(
      pouch(0.078, 0.125, 0.04, x, 1.165, z, WEB, 1, r),
      pouch(0.082, 0.04, 0.046, x, 1.222, z, VEST, 1, r),
      pouch(0.05, 0.03, 0.022, x, 1.25, z + 0.01, B2, 1, r),
    );
  }
  V.push(
    pouch(0.052, 0.105, 0.036, 0.098, 1.365, 0.168, B1, 1, 0.3),
    rod(0.004, 0.2, 0.118, 1.5, 0.17, RUB, 0.05),
    pouch(0.038, 0.055, 0.026, -0.09, 1.395, 0.17, RUB, 1, -0.28),
    bx(0.07, 0.026, 0.006, 0.0, 1.44, 0.183, B1, -0.12),
    pouch(0.09, 0.11, 0.055, -0.196, 1.175, 0.02, WEB, 1, -1.5),
    pouch(0.07, 0.13, 0.05, 0.204, 1.17, -0.02, WEB, 1, 1.5),
  ); // radio, light, name strip, dressings
  V.push(
    pouch(0.215, 0.25, 0.085, 0, 1.285, -0.176, VEST, -1),
    pouch(0.17, 0.1, 0.04, 0, 1.225, -0.258, WEB, -1),
    pouch(0.19, 0.03, 0.012, 0, 1.352, -0.26, WEB, -1),
    rod(0.03, 0.225, 0, 1.445, -0.215, TAN, 0, Math.PI / 2, 10),
  );
  for (const x of [-0.06, 0.06]) V.push(bx(0.018, 0.07, 0.07, x, 1.44, -0.215, RUB));
  const belt = [
      band(0.985, 1.035, 0.188, 0.146, -Math.PI, Math.PI, 20, RUB),
      pouch(0.05, 0.036, 0.012, 0, 1.01, 0.142, B2),
    ],
    thigh = [
      pouch(0.06, 0.15, 0.04, -0.186, 0.77, 0.005, RUB, 1, -1.57),
      pouch(0.034, 0.06, 0.046, -0.19, 0.868, -0.016, B1, 1, -1.57),
    ];
  for (const y of [0.725, 0.815])
    thigh.push([
      sheet(14, 1, (u, v) => {
        const a = u * Math.PI * 2;
        return [-0.098 + Math.sin(a) * 0.101, y + (0.5 - v) * 0.024, -0.006 + Math.cos(a) * 0.113];
      }),
      I4,
      RUB,
    ]);
  const knee = s => [
    ...panel(
      [
        [0.565, 0.046],
        [0.545, 0.062],
        [0.5, 0.068],
        [0.455, 0.062],
        [0.425, 0.044],
      ],
      0.094,
      5.5,
      0.026,
      6,
      B2,
      1,
      0,
    ).map(([g, m, c]) => [g.translate(s * 0.098, 0, 0), m, c]),
    [
      sheet(12, 1, (u, v) => {
        const a = u * Math.PI * 2;
        return [s * 0.098 + Math.sin(a) * 0.09, 0.535 + (0.5 - v) * 0.022, Math.cos(a) * 0.096];
      }),
      I4,
      RUB,
    ],
  ];
  return (made = {
    gun,
    helm: solid(H),
    vest: solid(V),
    belt: solid(belt),
    thigh: solid(thigh),
    kneeL: solid(knee(1)),
    kneeR: solid(knee(-1)),
    flash: new THREE.PlaneGeometry(0.34, 0.34),
  });
}
const WORN = { helm: 2, vest: 1, belt: 0, thigh: 12, kneeL: 10, kneeR: 13 },
  wear = (K, g) => {
    for (const k in WORN) if (K[k]) K[k].matrix.fromArray(g.m, WORN[k] * 16);
  }; // which bone each thing is strapped to
const vA = new THREE.Vector3(),
  vB = new THREE.Vector3(),
  vC = new THREE.Vector3(),
  add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k],
  nrm = a => {
    const l = Math.hypot(...a) || 1;
    return a.map(v => v / l);
  };
export function arm(e, mk, X, armour = 1) {
  const S = shapes(),
    mat = mk(X.doorVS, X.doorFS, { uAmb: e.u.uAmb }),
    K = (e.kit = { gun: new THREE.Mesh(S.gun, mat), up: 0, kick: 0, fl: 0, mat });
  if (armour) {
    for (const k in WORN) K[k] = new THREE.Mesh(S[k], mat);
    e.u.uSoak.value = 0;
    /* it was drawing him as one of the turned, blood and all */ e.slim = 1;
  }
  K.flash = new THREE.Mesh(
    S.flash,
    (K.fm = mk(
      X.gateVS,
      X.flashFS,
      {},
      { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide },
    )),
  );
  for (const k of ['gun', 'flash', ...Object.keys(WORN)])
    if (K[k]) {
      K[k].matrixAutoUpdate = false;
      K[k].frustumCulled = false;
      e.m.add(K[k]);
    }
  K.flash.visible = false;
  return K;
}
export function disarm(e) {
  if (e.kit) {
    e.kit.mat.dispose();
    e.kit.fm.dispose();
    e.kit = null;
  }
}
// where the hands go, before the body is posed; then the things themselves, after
export function hold(e, dt, aim) {
  const K = e.kit,
    g = e.rig;
  K.up += ((aim ? 1 : 0) - K.up) * Math.min(1, dt * 7);
  K.kick *= Math.exp(-dt * 16);
  const u = K.up,
    a = g.yaw,
    f = [Math.sin(a), 0, Math.cos(a)],
    r = [-f[2], 0, f[0]],
    P = [e.x, e.y, e.z],
    o = aim || K.aim;
  if (aim) K.aim = aim;
  let grip = add(add(add(P, r, 0.115 - 0.03 * u), [0, 1, 0], 1.1 + 0.245 * u), f, 0.2 + 0.1 * u - K.kick * 0.05),
    d = nrm(add(add(f, r, -0.55), [0, -1, 0], 0.62));
  if (o && u > 0.02) {
    const t = nrm([o[0] - grip[0], o[1] - grip[1] - 0.064, o[2] - grip[2]]);
    d = nrm(d.map((v, i) => v + (t[i] - v) * u));
  }
  d = nrm(add(d, [0, 1, 0], K.kick * 0.05));
  K.g = grip;
  K.d = d;
  g.hold = [add(add(grip, d, -0.075), [0, -1, 0], 0.045), add(add(add(grip, d, 0.23), [0, -1, 0], 0.015), r, -0.03)];
}
export function carry(e, dt, floor) {
  const K = e.kit,
    g = e.rig;
  if (!K) return;
  if (e.dead) {
    K.flash.visible = false;
    wear(K, g);
    if (!K.down && K.g) {
      K.down = 1;
      K.g = [K.g[0], floor + 0.02, K.g[2]];
      const c = new THREE.Matrix4()
        .makeRotationZ(Math.PI / 2)
        .premultiply(new THREE.Matrix4().makeRotationY(g.yaw + 0.7));
      c.setPosition(...K.g);
      K.gun.matrix.copy(c);
    }
    return;
  }
  if (!K.g) return;
  vC.set(...K.d);
  vA.crossVectors(vB.set(0, 1, 0), vC).normalize();
  vB.crossVectors(vC, vA);
  K.gun.matrix.makeBasis(vA, vB, vC).setPosition(...K.g);
  wear(K, g);
  K.fl -= dt;
  K.flash.visible = K.fl > 0;
  if (K.fl > 0) {
    const m = add(add(K.g, K.d, 0.68), [0, 1, 0], 0.064);
    K.flash.matrix
      .makeBasis(vA, vB, vC)
      .multiply(new THREE.Matrix4().makeRotationZ(K.spin))
      .setPosition(...m);
  }
}
export function fire(e) {
  const K = e.kit;
  K.kick = 1;
  K.fl = 0.045;
  K.spin = Math.random() * 6.28;
}
