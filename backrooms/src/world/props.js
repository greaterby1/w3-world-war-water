// Furniture as lists of primitive parts in local space (x right, y up, z = the way it faces).
export const M = {
  paint: 0,
  carpet: 1,
  concrete: 2,
  lino: 3,
  wood: 4,
  tile: 5,
  plaster: 6,
  ply: 7,
  plastic: 8,
  metal: 9,
  fabric: 10,
  screen: 11,
  light: 12,
  leaf: 13,
  sign: 14,
  board: 15,
  dado: 16,
  slat: 17,
  paper: 18,
  glow: 19,
  steel: 26,
  led: 23,
  scope: 22,
  grille: 20,
};
export const box = (x, y, z, w, h, d, m, c, o = {}) => ({ x, y, z, w, h, d, m, c, ...o });
export const cyl = (x, y, z, r, h, m, c, o = {}) => ({ x, y, z, w: r * 2, h, d: r * 2, m, c, cyl: 1, ...o });
// Curved parts. ghost: what light and feet bump into; pad: a cushion bent over a surface f(u,w) with half-thickness t; tube: a bent rod.
export const ghost = (x, y, z, w, h, d) => ({ x, y, z, w, h, d, m: M.fabric, ghost: 1 });
export const pad = (x, y, z, w, h, d, m, c, f, t, n = 8) => ({ x, y, z, w, h, d, m, c, pad: f, t, n }); // n: how finely it is cut each way
export const tube = (pts, r, m, c, n = 7) => {
  const lo = [0, 1, 2].map(k => Math.min(...pts.map(p => p[k]))),
    hi = [0, 1, 2].map(k => Math.max(...pts.map(p => p[k])));
  return {
    x: (lo[0] + hi[0]) / 2,
    y: lo[1],
    z: (lo[2] + hi[2]) / 2,
    w: hi[0] - lo[0] + 0.02,
    h: hi[1] - lo[1] + 0.01,
    d: hi[2] - lo[2] + 0.02,
    m,
    c,
    tube: pts,
    r,
    n,
  };
};
const WHITE = [0.78, 0.78, 0.76],
  DARK = [0.05, 0.05, 0.055],
  STEEL = [0.42, 0.43, 0.44],
  OAK = [0.62, 0.49, 0.34];
const FAB = [
  [0.3, 0.35, 0.36],
  [0.42, 0.4, 0.36],
  [0.24, 0.3, 0.27],
  [0.46, 0.42, 0.33],
  [0.29, 0.3, 0.38],
];
// What can be picked up: [half width, half depth, height, how high the next thing sits on it, seconds it holds something back, weight]
export const CARRY = {
  chair: [0.27, 0.27, 1.04, 0.5, 2.6, 1],
  stool: [0.2, 0.2, 0.8, 0.46, 1.7, 0.6],
  boxes: [0.26, 0.21, 0.78, 0.78, 2.4, 0.9],
  suitcase: [0.3, 0.2, 0.62, 0.62, 1.5, 0.8],
  bin: [0.15, 0.15, 0.36, 0.36, 0.7, 0.3],
  plant: [0.19, 0.19, 0.95, 0.95, 1.5, 0.8],
  lamp: [0.15, 0.15, 1.5, 1.5, 0.8, 0.5],
  fan: [0.2, 0.16, 1.15, 1.15, 0.9, 0.5],
  cooler: [0.17, 0.17, 1.2, 1.2, 2.2, 1.2],
  bottle: [0.04, 0.04, 0.28, 0.28, 0, 0],
  vase: [0.085, 0.085, 0.29, 0.29, 0, 0],
  canister: [0.065, 0.065, 0.3, 0.3, 0, 0],
  supplies: [0.34, 0.22, 0.46, 0.46, 1.6, 0.9],
};
export const SMALL = { bottle: 1, vase: 1, canister: 2 }; // fits in one hand, and can be thrown. 1 breaks, 2 does not
export const PROPS = {
  shelf(v) {
    const p = [],
      c = v & 1 ? [0.33, 0.36, 0.36] : [0.42, 0.41, 0.37],
      b = [
        [0.46, 0.35, 0.23],
        [0.4, 0.31, 0.21],
        [0.52, 0.5, 0.44],
        [0.24, 0.29, 0.27],
      ];
    for (const x of [-0.49, 0.49])
      for (const z of [-0.21, 0.21]) p.push(box(x, 0, z, 0.035, 2.05, 0.035, M.metal, c, { n: 1 }));
    for (const y of [0.12, 0.62, 1.12, 1.62]) {
      p.push(box(0, y, 0, 0.98, 0.025, 0.45, M.metal, c));
      const k = ((v * 7 + y * 100) | 0) % 6;
      if (k === 0) continue;
      if (k < 4)
        p.push(box((k - 2) * 0.12, y + 0.025, 0, 0.62 - k * 0.06, 0.24 + (k % 2) * 0.08, 0.34, M.ply, b[(v + k) % 4]));
      if (k > 2)
        p.push(box(0.28 - (k % 2) * 0.52, y + 0.025, 0.02, 0.26, 0.2 + k * 0.02, 0.3, M.ply, b[(v + k + 1) % 4]));
    }
    return p;
  }, // somebody's records, or everybody's
  gondola(v) {
    const c = [0.6, 0.6, 0.56],
      p = [
        box(0, 0, 0, 1.28, 0.14, 0.8, M.metal, [0.3, 0.31, 0.31]),
        box(0, 0.14, 0, 1.28, 1.36, 0.04, M.metal, [0.5, 0.5, 0.46]),
      ];
    for (const s of [-1, 1])
      for (const [y, d] of [
        [0.5, 0.34],
        [0.88, 0.3],
        [1.24, 0.26],
      ])
        p.push(box(0, y, s * (d / 2 + 0.02), 1.26, 0.022, d, M.metal, c));
    if (v % 5 < 2) p.push(box(-0.3 + (v % 3) * 0.3, 0.14, 0.22, 0.34, 0.22, 0.24, M.ply, [0.5, 0.38, 0.25]));
    if (v % 7 === 1) p.push(box(0.2, 0.522, 0.18, 0.5, 0.16, 0.18, M.plastic, [0.3, 0.1, 0.08]));
    return p;
  },
  desk(v) {
    const p = [box(0, 0.73, 0, 1.5, 0.035, 0.74, M.ply, v & 1 ? WHITE : OAK)];
    for (const x of [-0.7, 0.7]) for (const z of [-0.32, 0.32]) p.push(box(x, 0, z, 0.04, 0.73, 0.04, M.metal, WHITE));
    p.push(box(0, 0.5, -0.33, 1.36, 0.2, 0.02, M.metal, WHITE));
    return p;
  },
  monitor(v) {
    return [
      box(0, 0, -0.06, 0.24, 0.015, 0.17, M.metal, STEEL),
      box(0, 0, -0.09, 0.04, 0.3, 0.03, M.metal, STEEL),
      box(0, 0.17, -0.05, 0.6, 0.35, 0.025, M.plastic, DARK),
      box(0, 0.182, -0.036, 0.575, 0.325, 0.004, M.screen, v % 7 === 0 ? [0.75, 0.82, 0.85] : [0.012, 0.013, 0.015]),
      box(0, 0, 0.19, 0.42, 0.018, 0.13, M.plastic, WHITE),
    ];
  },
  chair(v) {
    // a proper task chair: waterfall seat, curved back on a spine, five feet on castors
    const c = FAB[v % 5],
      K = [0.07, 0.07, 0.075],
      p = [
        ghost(0, 0.43, 0, 0.46, 0.07, 0.44),
        ghost(0, 0.56, -0.235, 0.42, 0.5, 0.06),
        ghost(0, 0.02, 0, 0.3, 0.07, 0.3),
        ghost(0, 0.1, 0, 0.06, 0.34, 0.06),
      ];
    p.push(
      pad(
        0,
        0.43,
        0,
        0.5,
        0.085,
        0.48,
        M.fabric,
        c,
        (u, w) => [
          u * 0.245,
          0.468 +
            0.012 * u * u +
            (w > 0.55 ? -(w - 0.55) * (w - 0.55) * 0.16 : 0) +
            (w < -0.7 ? (w + 0.7) * (w + 0.7) * 0.12 : 0),
          w * 0.235,
        ],
        0.036,
        5,
      ),
      pad(0, 0.415, 0, 0.4, 0.03, 0.38, M.plastic, DARK, (u, w) => [u * 0.19, 0.428, w * 0.18], 0.012, 2),
    );
    p.push(
      pad(
        0,
        0.56,
        -0.235,
        0.44,
        0.5,
        0.07,
        M.fabric,
        c,
        (u, w) => {
          const t = (w + 1) / 2;
          return [
            u * (0.215 - 0.035 * t * t),
            0.565 + t * 0.5,
            -0.225 - 0.045 * t - 0.03 * Math.sin(t * 3.1) * -1 + 0.055 * u * u,
          ];
        },
        0.021,
        6,
      ),
      pad(
        0,
        0.58,
        -0.265,
        0.36,
        0.44,
        0.05,
        M.plastic,
        DARK,
        (u, w) => {
          const t = (w + 1) / 2;
          return [
            u * (0.185 - 0.03 * t * t),
            0.6 + t * 0.42,
            -0.25 - 0.045 * t + 0.03 * Math.sin(t * 3.1) + 0.055 * u * u,
          ];
        },
        0.012,
        4,
      ),
    );
    p.push(
      tube(
        [
          [0, 0.415, -0.08],
          [0, 0.405, -0.22],
          [0, 0.47, -0.295],
          [0, 0.72, -0.285],
        ],
        [0.021, 0.021, 0.02, 0.015],
        M.plastic,
        DARK,
        5,
      ),
      tube(
        [
          [0, 0.1, 0],
          [0, 0.27, 0],
        ],
        0.026,
        M.plastic,
        DARK,
        6,
      ),
      tube(
        [
          [0, 0.26, 0],
          [0, 0.42, 0],
        ],
        0.015,
        M.metal,
        STEEL,
        5,
      ),
      tube(
        [
          [-0.07, 0.408, 0.02],
          [-0.24, 0.4, 0.04],
        ],
        0.006,
        M.metal,
        STEEL,
        3,
      ),
    );
    for (let i = 0; i < 5; i++) {
      const a = i * 1.2566 + (v % 7) * 0.3,
        x = Math.sin(a),
        z = Math.cos(a),
        q = a + 1.1 + i;
      p.push(
        tube(
          [
            [0, 0.115, 0],
            [x * 0.15, 0.1, z * 0.15],
            [x * 0.285, 0.072, z * 0.285],
          ],
          [0.026, 0.021, 0.015],
          M.plastic,
          DARK,
          4,
        ),
      );
      const cx = x * 0.285,
        cz = z * 0.285;
      p.push(
        tube(
          [
            [cx - Math.cos(q) * 0.021, 0.029, cz + Math.sin(q) * 0.021],
            [cx + Math.cos(q) * 0.021, 0.029, cz - Math.sin(q) * 0.021],
          ],
          0.028,
          M.plastic,
          K,
          6,
        ),
      );
    }
    if (v % 3)
      for (const s of [-1, 1])
        p.push(
          tube(
            [
              [s * 0.17, 0.425, -0.03],
              [s * 0.27, 0.43, -0.03],
              [s * 0.285, 0.47, -0.03],
              [s * 0.285, 0.645, -0.02],
            ],
            [0.014, 0.014, 0.015, 0.013],
            M.plastic,
            DARK,
            5,
          ),
          pad(
            s * 0.285,
            0.64,
            0,
            0.07,
            0.03,
            0.25,
            M.plastic,
            DARK,
            (u, w) => [s * 0.285 + u * 0.034, 0.658 - 0.006 * w * w, 0.0 + w * 0.125],
            0.012,
            2,
          ),
        );
    return p;
  },
  stool(v) {
    // the classroom kind: moulded ply on a bent steel frame
    const W = v & 1 ? [0.5, 0.37, 0.24] : OAK,
      p = [
        ghost(0, 0.43, 0, 0.38, 0.04, 0.38),
        ghost(0, 0.58, -0.185, 0.38, 0.22, 0.035),
        ghost(-0.17, 0, 0, 0.03, 0.43, 0.3),
        ghost(0.17, 0, 0, 0.03, 0.43, 0.3),
      ];
    p.push(
      pad(
        0,
        0.43,
        0,
        0.4,
        0.04,
        0.39,
        M.ply,
        W,
        (u, w) => [
          u * 0.195,
          0.452 +
            0.014 * u * u +
            (w > 0.5 ? -(w - 0.5) * (w - 0.5) * 0.12 : 0) +
            (w < -0.5 ? (w + 0.5) * (w + 0.5) * 0.06 : 0),
          w * 0.19,
        ],
        0.0075,
        5,
      ),
      pad(
        0,
        0.6,
        -0.19,
        0.4,
        0.2,
        0.04,
        M.ply,
        W,
        (u, w) => [u * 0.195, 0.69 + w * 0.095, -0.205 - 0.012 * w + 0.04 * u * u],
        0.007,
        4,
      ),
    );
    for (const s of [-1, 1])
      p.push(
        tube(
          [
            [s * 0.185, 0.012, 0.21],
            [s * 0.165, 0.4, 0.15],
            [s * 0.155, 0.432, 0.12],
            [s * 0.155, 0.432, -0.13],
            [s * 0.165, 0.46, -0.17],
            [s * 0.165, 0.77, -0.205],
          ],
          0.0105,
          M.metal,
          STEEL,
          5,
        ),
        tube(
          [
            [s * 0.16, 0.428, -0.08],
            [s * 0.165, 0.36, -0.12],
            [s * 0.19, 0.012, -0.22],
          ],
          0.0105,
          M.metal,
          STEEL,
          5,
        ),
        tube(
          [
            [s * 0.185, 0, 0.21],
            [s * 0.185, 0.022, 0.209],
          ],
          0.015,
          M.plastic,
          DARK,
          5,
        ),
        tube(
          [
            [s * 0.19, 0, -0.22],
            [s * 0.19, 0.022, -0.219],
          ],
          0.015,
          M.plastic,
          DARK,
          5,
        ),
      );
    p.push(
      tube(
        [
          [-0.155, 0.43, 0.06],
          [0.155, 0.43, 0.06],
        ],
        0.009,
        M.metal,
        STEEL,
        4,
      ),
      tube(
        [
          [-0.155, 0.43, -0.1],
          [0.155, 0.43, -0.1],
        ],
        0.009,
        M.metal,
        STEEL,
        4,
      ),
    );
    return p;
  },
  table(v) {
    const p = [box(0, 0.71, 0, 2.6, 0.04, 1.05, M.ply, v & 1 ? OAK : WHITE)];
    for (const x of [-0.95, 0.95]) p.push(box(x, 0, 0, 0.07, 0.71, 0.6, M.metal, DARK));
    return p;
  },
  sofa(v) {
    const c = FAB[v % 5];
    return [
      box(0, 0.1, 0, 1.9, 0.3, 0.85, M.fabric, c, { s: 1 }),
      box(0, 0.4, -0.33, 1.9, 0.42, 0.2, M.fabric, c),
      box(-0.87, 0.4, 0.04, 0.16, 0.2, 0.8, M.fabric, c),
      box(0.87, 0.4, 0.04, 0.16, 0.2, 0.8, M.fabric, c),
      box(-0.39, 0.4, 0.08, 0.76, 0.12, 0.66, M.fabric, c),
      box(0.39, 0.4, 0.08, 0.76, 0.12, 0.66, M.fabric, c),
    ];
  },
  bed(v) {
    return [
      box(0, 0.12, 0, 1.0, 0.2, 2.0, M.ply, OAK),
      box(0, 0.32, 0, 0.96, 0.2, 1.94, M.fabric, [0.74, 0.73, 0.69]),
      box(0, 0.4, 0.3, 1.02, 0.14, 1.36, M.fabric, FAB[v % 5]),
      box(0, 0.52, -0.76, 0.6, 0.1, 0.36, M.fabric, [0.8, 0.79, 0.76]),
      box(0, 0, -1.0, 1.0, 0.85, 0.04, M.ply, OAK),
    ];
  },
  wardrobe() {
    return cupboard(1.1, 2.0, 0.6, M.ply, OAK, [0.66, 0.53, 0.38]);
  },
  // what people brought with them
  gate() {
    const D2 = [0.13, 0.135, 0.14],
      G = [0.36, 0.38, 0.38],
      p = [box(0, 0, 0, 3.1, 0.06, 0.9, M.metal, D2), box(0, 0.06, 0.1, 2.0, 0.03, 0.66, M.metal, [0.24, 0.25, 0.25])];
    for (const s of [-1, 1]) {
      p.push(
        box(s * 1.2, 0.06, 0, 0.3, 2.34, 0.5, M.metal, G),
        box(s * 1.05, 0.06, 0.02, 0.05, 2.3, 0.56, M.metal, D2),
        box(s * 1.2, 0.3, 0.262, 0.16, 0.5, 0.02, M.scope, [0.35, 0.95, 0.6]),
        box(s * 1.2, 1.5, 0.262, 0.18, 0.24, 0.02, M.metal, D2),
      );
      for (let i = 0; i < 7; i++) p.push(box(s * 1.2, 0.95 + i * 0.075, 0.262, 0.24, 0.035, 0.035, M.metal, D2));
      for (let i = 0; i < 3; i++)
        p.push(
          tube(
            [
              [s * (1.3 + i * 0.035), 2.2, 0.16],
              [s * (1.42 + i * 0.03), 1.5, 0.24],
              [s * (1.4 + i * 0.04), 0.5, 0.22],
              [s * (1.52 + i * 0.05), 0.05, 0.34],
              [s * (1.9 + i * 0.1), 0.02, 0.5 + i * 0.14],
            ],
            0.017,
            M.plastic,
            DARK,
            6,
          ),
        );
    }
    p.push(box(0, 2.28, 0, 2.7, 0.26, 0.5, M.metal, G), box(0, 2.23, 0.02, 2.1, 0.05, 0.56, M.metal, D2));
    for (let i = 0; i < 5; i++) p.push(cyl(-0.8 + i * 0.4, 2.54, -0.05, 0.07, 0.1, M.metal, D2));
    return p;
  },
  console(v) {
    const D2 = [0.15, 0.16, 0.165],
      p = [box(0, 0.74, 0, 1.5, 0.03, 0.72, M.metal, [0.42, 0.43, 0.42])],
      S = [
        [0.42, 0.95, 0.62],
        [0.95, 0.72, 0.34],
        [0.55, 0.85, 0.95],
      ];
    for (const x of [-0.7, 0.7]) for (const z of [-0.31, 0.31]) p.push(box(x, 0, z, 0.035, 0.74, 0.035, M.metal, D2));
    p.push(box(0, 0.2, -0.28, 1.4, 0.02, 0.1, M.metal, D2));
    [-0.48, 0, 0.48].forEach((x, i) => {
      const y = i === 1 ? 1.0 : 0.86,
        z = i === 1 ? -0.22 : -0.14,
        a = -x * 0.7;
      p.push(
        box(x, y, z, 0.44, 0.3, 0.035, M.plastic, DARK, { yaw: a }),
        box(x + Math.sin(a) * 0.02, y + 0.015, z + Math.cos(a) * 0.02, 0.41, 0.27, 0.006, M.scope, S[(v + i) % 3], {
          yaw: a,
        }),
        box(x, 0.77, z - 0.03, 0.04, y - 0.76, 0.03, M.metal, D2),
      );
    });
    p.push(
      box(-0.1, 0.77, 0.16, 0.44, 0.018, 0.15, M.plastic, DARK),
      box(0.42, 0.77, 0.1, 0.3, 0.07, 0.26, M.metal, [0.34, 0.36, 0.35]),
    );
    for (let i = 0; i < 6; i++)
      p.push(cyl(0.32 + (i % 3) * 0.1, 0.84, 0.04 + (i > 2 ? 0.11 : 0), 0.016, 0.02, M.plastic, DARK));
    for (let i = 0; i < 4; i++)
      p.push(
        tube(
          [
            [-0.5 + i * 0.3, 0.76, -0.33],
            [-0.45 + i * 0.28, 0.45, -0.37],
            [-0.3 + i * 0.2, 0.03, -0.36],
          ],
          0.009,
          M.plastic,
          DARK,
          5,
        ),
      );
    return p;
  },
  rack(v) {
    const D2 = [0.12, 0.125, 0.13],
      p = [box(0, 0, 0, 0.6, 1.86, 0.52, M.metal, [0.26, 0.275, 0.28])];
    let y = 0.12;
    for (let i = 0; y < 1.7; i++) {
      const h = [0.13, 0.22, 0.09, 0.3, 0.13][(i + v) % 5];
      if (y + h > 1.8) break;
      p.push(box(0, y, 0.262, 0.54, h - 0.012, 0.014, M.metal, i % 2 ? [0.4, 0.41, 0.4] : D2));
      const t = (i * 3 + v) % 4;
      if (h > 0.2)
        p.push(
          box(-0.11, y + 0.04, 0.272, 0.24, h - 0.09, 0.006, M.scope, i % 2 ? [0.42, 0.95, 0.62] : [0.95, 0.72, 0.34]),
          cyl(0.13, y + h * 0.4, 0.28, 0.022, 0.02, M.plastic, DARK),
          cyl(0.2, y + h * 0.4, 0.28, 0.022, 0.02, M.plastic, DARK),
        );
      else if (t < 3)
        for (let q = 0; q < 5; q++)
          p.push(
            box(
              -0.2 + q * 0.06,
              y + h * 0.4,
              0.272,
              0.012,
              0.012,
              0.006,
              M.screen,
              q % 3 ? [0.55, 0.95, 0.62] : [0.95, 0.75, 0.4],
            ),
          );
      for (const s of [-1, 1]) p.push(box(s * 0.235, y + h * 0.5 - 0.03, 0.283, 0.012, 0.05, 0.03, M.metal, STEEL));
      y += h;
    }
    return p;
  },
  probe(v) {
    const p = [ghost(0, 0, 0, 0.5, 1.3, 0.5)];
    for (let i = 0; i < 3; i++) {
      const a = i * 2.094;
      p.push(
        tube(
          [
            [0, 1.05, 0],
            [Math.sin(a) * 0.34, 0, Math.cos(a) * 0.34],
          ],
          [0.014, 0.011],
          M.metal,
          STEEL,
          6,
        ),
      );
    }
    p.push(
      cyl(0, 1.0, 0, 0.035, 0.12, M.metal, DARK),
      box(0, 1.12, 0, 0.26, 0.19, 0.17, M.plastic, [0.4, 0.42, 0.36]),
      box(0, 1.15, 0.088, 0.2, 0.12, 0.006, M.scope, [0.95, 0.72, 0.34]),
      tube(
        [
          [0.09, 1.3, -0.04],
          [0.09, 1.72, -0.04],
        ],
        0.005,
        M.metal,
        STEEL,
        5,
      ),
      cyl(-0.07, 1.31, 0, 0.035, 0.05, M.metal, STEEL),
    );
    return p;
  },
  cases(v) {
    const c = [
        [0.2, 0.215, 0.19],
        [0.25, 0.25, 0.245],
      ][v & 1],
      p = [];
    for (const [x, y, w, h, d, a] of [
      [0, 0, 0.82, 0.38, 0.5, 0],
      [0.06, 0.39, 0.62, 0.3, 0.42, 0.12],
    ]) {
      p.push(box(x, y, 0, w, h, d, M.plastic, c, { yaw: a }));
      for (const s of [-1, 1])
        p.push(
          box(x + s * w * 0.3, y + h * 0.5, d / 2 + 0.004, 0.05, 0.07, 0.02, M.metal, STEEL),
          box(x + s * w * 0.3, y, 0, 0.03, h + 0.008, d + 0.016, M.plastic, DARK, { yaw: a }),
        );
    }
    return p;
  },
  worklamp() {
    const p = [ghost(0, 0, 0, 0.3, 1.6, 0.3)];
    for (let i = 0; i < 3; i++) {
      const a = i * 2.094 + 0.5;
      p.push(
        tube(
          [
            [0, 0.5, 0],
            [Math.sin(a) * 0.36, 0, Math.cos(a) * 0.36],
          ],
          0.01,
          M.metal,
          DARK,
          5,
        ),
      );
    }
    p.push(
      tube(
        [
          [0, 0.2, 0],
          [0, 1.66, 0],
        ],
        0.013,
        M.metal,
        STEEL,
        6,
      ),
      box(0, 1.62, 0, 0.34, 0.24, 0.1, M.metal, [0.2, 0.2, 0.19]),
      box(0, 1.64, 0.054, 0.3, 0.2, 0.008, M.glow, [0.8, 0.78, 0.7]),
    );
    return p;
  },
  board(v) {
    const y = v === 99 ? 1.05 : 0,
      p = [box(0, y, 0.03, 2.0, 1.14, 0.05, M.plastic, DARK)];
    if (y)
      for (const s of [-1, 1])
        p.push(
          box(s * 0.7, 0, 0, 0.05, 1.9, 0.04, M.metal, DARK),
          box(s * 0.7, 0, 0.02, 0.06, 0.03, 0.7, M.metal, DARK),
        );
    return p;
  },
  locker(v) {
    const c = [
      [0.4, 0.45, 0.43],
      [0.46, 0.44, 0.39],
      [0.33, 0.37, 0.42],
    ][v % 3];
    return cupboard(
      0.92,
      1.94,
      0.6,
      M.metal,
      c,
      c.map(x => x * 1.12),
    );
  },
  lamp(v, lit) {
    return [
      cyl(0, 0, 0, 0.15, 0.02, M.metal, DARK),
      cyl(0, 0, 0, 0.012, 1.45, M.metal, DARK),
      cyl(0, 1.38, 0, 0.19, 0.27, lit ? M.glow : M.fabric, [0.78, 0.74, 0.64]),
    ];
  },
  cabinet() {
    const p = [box(0, 0, 0, 0.48, 1.32, 0.6, M.metal, [0.55, 0.57, 0.54])];
    for (let i = 0; i < 4; i++)
      p.push(
        box(0, 0.03 + i * 0.325, 0.305, 0.45, 0.3, 0.012, M.metal, [0.6, 0.62, 0.59]),
        box(0, 0.24 + i * 0.325, 0.318, 0.12, 0.015, 0.016, M.metal, DARK),
      );
    return p;
  },
  booth() {
    const c = [0.34, 0.37, 0.36];
    return [
      box(0, 0, -0.48, 1.1, 2.2, 0.05, M.slat, c),
      box(-0.53, 0, 0, 0.05, 2.2, 1, M.slat, c),
      box(0.53, 0, 0, 0.05, 2.2, 1, M.slat, c),
      box(0, 2.15, 0, 1.1, 0.06, 1, M.plastic, DARK),
      box(0, 0.95, -0.28, 0.98, 0.03, 0.36, M.ply, OAK),
      cyl(0, 0, 0.1, 0.17, 0.55, M.fabric, FAB[1]),
    ];
  },
  plant(v) {
    const p = [cyl(0, 0, 0, 0.2, 0.4, M.plastic, WHITE), cyl(0, 0.38, 0, 0.18, 0.01, M.concrete, [0.1, 0.08, 0.06])];
    for (let i = 0; i < 13; i++) {
      const a = i * 2.4 + v,
        r = 0.025 + (i % 5) * 0.024;
      p.push(
        box(
          Math.sin(a) * r,
          0.38,
          Math.cos(a) * r,
          0.05,
          0.42 + ((i * 7) % 6) * 0.09,
          0.006,
          M.leaf,
          i % 3 ? [0.075, 0.13, 0.07] : [0.11, 0.16, 0.08],
          { yaw: a, n: 1 },
        ),
      );
    }
    return p;
  },
  counter() {
    return [
      box(0, 0.1, 0, 2.4, 0.78, 0.6, M.paint, WHITE),
      box(0, 0.88, 0.01, 2.44, 0.035, 0.64, M.concrete, [0.5, 0.5, 0.48]),
      box(0, 1.5, -0.12, 2.4, 0.7, 0.34, M.ply, OAK),
      box(0.5, 0.905, 0, 0.5, 0.02, 0.38, M.metal, STEEL),
      box(0.5, 0.92, -0.2, 0.03, 0.28, 0.03, M.metal, STEEL),
      box(0.5, 1.18, -0.12, 0.025, 0.025, 0.18, M.metal, STEEL),
    ];
  },
  fridge() {
    return [
      box(0, 0, 0, 0.7, 1.86, 0.68, M.metal, WHITE),
      box(0, 0.04, 0.345, 0.68, 1.12, 0.015, M.metal, [0.8, 0.8, 0.79]),
      box(0, 1.19, 0.345, 0.68, 0.64, 0.015, M.metal, [0.8, 0.8, 0.79]),
      box(-0.28, 0.75, 0.37, 0.025, 0.35, 0.03, M.metal, STEEL),
    ];
  },
  cooler() {
    return [box(0, 0, 0, 0.32, 1, 0.32, M.plastic, WHITE), cyl(0, 1, 0, 0.135, 0.42, M.plastic, [0.5, 0.62, 0.68])];
  },
  whiteboard() {
    return [
      box(0, 0.9, 0.02, 2.2, 1.15, 0.02, M.plastic, [0.86, 0.87, 0.87]),
      box(0, 0.87, 0.05, 2.2, 0.025, 0.07, M.metal, STEEL),
    ];
  },
  bench(v) {
    return [
      box(0, 0.4, 0, 1.8, 0.05, 0.42, M.ply, OAK),
      box(-0.7, 0, 0, 0.05, 0.4, 0.36, M.metal, DARK),
      box(0.7, 0, 0, 0.05, 0.4, 0.36, M.metal, DARK),
    ];
  },
  clock() {
    return [
      box(0, 0, 0.02, 0.32, 0.32, 0.035, M.plastic, DARK, { round: 1 }),
      box(0, 0, 0.041, 0.28, 0.28, 0.004, M.plastic, WHITE),
      box(-0.03, 0.15, 0.045, 0.1, 0.012, 0.003, M.plastic, DARK),
      box(0, 0.15, 0.045, 0.008, 0.1, 0.003, M.plastic, DARK),
    ];
  },
  sign(v) {
    return [box(0, 0, 0.015, 0.62, 0.155, 0.02, M.sign, [0.8, 0.8, 0.78], { sign: v })];
  },
  neon(v) {
    return [box(0, 0, 0.02, 2.4, 0.6, 0.01, M.sign, [0.8, 0.8, 0.78], { sign: v })];
  },
  blind(v) {
    return [
      box(0, 0, 0.015, 0.9, 2.04, 0.03, M.ply, v & 1 ? [0.55, 0.58, 0.55] : OAK),
      box(-0.47, 0, 0.02, 0.06, 2.1, 0.045, M.paint, WHITE),
      box(0.47, 0, 0.02, 0.06, 2.1, 0.045, M.paint, WHITE),
      box(0, 2.04, 0.02, 1.0, 0.06, 0.045, M.paint, WHITE),
      box(v & 2 ? 0.36 : -0.36, 0.98, 0.05, 0.11, 0.02, 0.03, M.metal, STEEL),
    ];
  },
  rail(v) {
    return [
      box(0, 0, 0.07, 1.9, 0.045, 0.04, M.ply, OAK),
      box(-0.7, -0.03, 0.03, 0.03, 0.03, 0.07, M.metal, STEEL),
      box(0.7, -0.03, 0.03, 0.03, 0.03, 0.07, M.metal, STEEL),
    ];
  },
  // greeble
  socket() {
    return [
      box(0, 0, 0.006, 0.085, 0.085, 0.012, M.plastic, WHITE),
      box(-0.014, 0.035, 0.013, 0.006, 0.018, 0.002, M.plastic, DARK),
      box(0.014, 0.035, 0.013, 0.006, 0.018, 0.002, M.plastic, DARK),
    ];
  },
  lswitch(v) {
    return [
      box(0, 0, 0.007, 0.1, 0.135, 0.014, M.plastic, WHITE),
      box(0, v ? 0.03 : 0.045, 0.019, 0.036, 0.055, 0.012, M.plastic, [0.7, 0.7, 0.68]),
      box(0, 0.018, 0.0155, 0.012, 0.008, 0.003, M.led, v ? [0.05, 0.03, 0.01] : [1.1, 0.4, 0.06]),
    ];
  },
  breaker(v) {
    const p = [
      box(0, 0, 0.055, 0.52, 0.74, 0.11, M.metal, [0.36, 0.39, 0.37]),
      box(0, 0.03, 0.114, 0.46, 0.68, 0.008, M.metal, [0.42, 0.45, 0.42]),
      box(0.2, 0.3, 0.122, 0.022, 0.06, 0.012, M.metal, DARK),
      box(0, 0.2, 0.121, 0.14, 0.3, 0.01, M.metal, [0.08, 0.08, 0.085]),
      box(0, v ? 0.36 : 0.22, 0.15, 0.055, 0.13, 0.06, M.plastic, [0.42, 0.05, 0.04]),
      box(0, v ? 0.33 : 0.32, 0.13, 0.03, 0.05, 0.04, M.metal, STEEL),
      box(-0.15, 0.6, 0.121, 0.04, 0.04, 0.012, M.led, v ? [0.08, 1.1, 0.25] : [1.7, 0.06, 0.03]),
      box(0.05, 0.585, 0.1195, 0.22, 0.07, 0.004, M.plastic, [0.62, 0.55, 0.12]),
    ];
    p.push(
      tube(
        [
          [-0.12, 0.74, 0.05],
          [-0.12, 1.02, 0.04],
        ],
        0.017,
        M.metal,
        STEEL,
        6,
      ),
      tube(
        [
          [0.12, 0.74, 0.05],
          [0.12, 1.02, 0.04],
        ],
        0.017,
        M.metal,
        STEEL,
        6,
      ),
    );
    return p;
  },
  switch() {
    return [
      box(0, 0, 0.006, 0.085, 0.085, 0.012, M.plastic, WHITE),
      box(0, 0.024, 0.015, 0.03, 0.04, 0.01, M.plastic, [0.7, 0.7, 0.68]),
    ];
  },
  thermostat() {
    return [
      box(0, 0, 0.012, 0.11, 0.08, 0.024, M.plastic, WHITE),
      box(-0.02, 0.025, 0.0245, 0.045, 0.03, 0.002, M.screen, [0.012, 0.013, 0.015]),
    ];
  },
  vent(v) {
    return [
      box(0, 0, 0.008, 0.62, 0.34, 0.016, M.metal, [0.62, 0.63, 0.6]),
      box(0, 0.025, 0.018, 0.56, 0.29, 0.006, 20, [0.55, 0.56, 0.53]),
    ];
  },
  panel(v) {
    return [
      box(0, 0, 0.006, 0.5, 0.7, 0.012, M.metal, [0.6, 0.61, 0.58]),
      box(0.2, 0.34, 0.014, 0.02, 0.035, 0.008, M.metal, DARK),
    ];
  },
  conduit(v) {
    const p = [
      cyl(0, 0, 0.03, 0.013, 2.05, M.metal, [0.55, 0.56, 0.55]),
      box(0, 1.0, 0.03, 0.11, 0.11, 0.05, M.metal, [0.5, 0.51, 0.5]),
    ];
    if (v & 1) p.push(cyl(0.05, 0, 0.03, 0.013, 2.05, M.metal, [0.55, 0.56, 0.55]));
    for (const y of [0.3, 1.7]) p.push(box(0.02, y, 0.015, 0.1, 0.02, 0.03, M.metal, DARK));
    return p;
  },
  extinguisher() {
    return [
      cyl(0, 0, 0.1, 0.07, 0.42, M.metal, [0.62, 0.63, 0.61]),
      cyl(0, 0.42, 0.1, 0.025, 0.07, M.metal, DARK),
      box(0, 0.47, 0.13, 0.035, 0.025, 0.12, M.plastic, DARK),
      box(0, 0.1, 0.015, 0.1, 0.3, 0.02, M.metal, DARK),
    ];
  }, // not red. nothing here is allowed to be red
  camera() {
    return [
      box(0, 0, 0.04, 0.05, 0.05, 0.08, M.metal, WHITE),
      box(0, -0.03, 0.13, 0.07, 0.065, 0.15, M.plastic, WHITE),
      cyl(0, -0.02, 0.2, 0.02, 0.03, M.screen, [0.012, 0.013, 0.015]),
    ];
  },
  exit() {
    return [
      box(0, 0, 0.03, 0.42, 0.17, 0.05, M.plastic, [0.1, 0.3, 0.19]),
      box(0, 0.02, 0.056, 0.37, 0.13, 0.002, M.screen, [0.55, 0.8, 0.66]),
    ];
  },
  sprinkler() {
    return [
      cyl(0, -0.012, 0, 0.035, 0.012, M.metal, WHITE),
      cyl(0, -0.05, 0, 0.009, 0.04, M.metal, STEEL),
      cyl(0, -0.056, 0, 0.02, 0.004, M.metal, STEEL),
    ];
  },
  smoke() {
    return [
      cyl(0, -0.035, 0, 0.055, 0.035, M.plastic, WHITE),
      cyl(0, -0.045, 0, 0.03, 0.01, M.plastic, [0.6, 0.6, 0.58]),
    ];
  },
  diffuser() {
    return [
      box(0, -0.012, 0, 0.58, 0.012, 0.58, M.metal, [0.68, 0.69, 0.66]),
      box(0, -0.022, 0, 0.42, 0.01, 0.42, M.metal, [0.5, 0.51, 0.49]),
      box(0, -0.03, 0, 0.24, 0.008, 0.24, M.metal, [0.62, 0.63, 0.6]),
    ];
  },
  duct(v) {
    const L = 2 + (v % 4);
    return [
      cyl(0, 0, 0, 0.001, 0.001, M.metal, STEEL),
      box(0, -0.42, 0, L, 0.32, 0.4, M.metal, [0.52, 0.54, 0.54], { big: 1 }),
      ...Array.from({ length: L }, (_, i) =>
        box(i - L / 2 + 0.5, -0.43, 0, 0.03, 0.34, 0.42, M.metal, [0.45, 0.47, 0.47]),
      ),
      box(-L / 2 + 0.3, -0.42, 0, 0.02, 0.42, 0.02, M.metal, DARK),
      box(L / 2 - 0.3, -0.42, 0, 0.02, 0.42, 0.02, M.metal, DARK),
    ];
  },
  tray(v) {
    const p = [box(0, -0.3, -0.12, 3, 0.05, 0.012, M.metal, STEEL), box(0, -0.3, 0.12, 3, 0.05, 0.012, M.metal, STEEL)];
    for (let i = 0; i < 7; i++) p.push(box(-1.35 + i * 0.45, -0.3, 0, 0.02, 0.012, 0.24, M.metal, STEEL));
    for (let i = 0; i < 4; i++)
      p.push(box(0, -0.285, -0.075 + i * 0.045, 3, 0.022, 0.022, M.plastic, i === v % 4 ? [0.16, 0.22, 0.3] : DARK));
    for (const x of [-1.2, 1.2]) p.push(box(x, -0.3, 0, 0.012, 0.3, 0.012, M.metal, DARK));
    return p;
  },
  papers(v) {
    return Array.from({ length: 2 + (v % 5) }, (_, i) =>
      box(
        Math.sin(i * 2.4 + v) * 0.25 * i * 0.4,
        0.002 + i * 0.002,
        Math.cos(i * 2.4 + v) * 0.2 * i * 0.4,
        0.21,
        0.001,
        0.297,
        M.plastic,
        [0.74, 0.74, 0.71],
        { yaw: i * 1.7 + v },
      ),
    );
  },
  mug(v) {
    return [
      cyl(0, 0, 0, 0.04, 0.09, M.plastic, v & 1 ? WHITE : [0.25, 0.33, 0.35]),
      box(0.05, 0.02, 0, 0.03, 0.05, 0.01, M.plastic, v & 1 ? WHITE : [0.25, 0.33, 0.35]),
    ];
  },
  bin(v) {
    return [cyl(0, 0, 0, 0.14, 0.32, M.plastic, DARK)];
  },
  boxes(v) {
    return [
      box(0, 0, 0, 0.5, 0.36, 0.4, M.ply, [0.5, 0.38, 0.25]),
      box(0.05, 0.36, 0, 0.42, 0.3, 0.36, M.ply, [0.52, 0.4, 0.27], { yaw: 0.3 }),
    ];
  },
};
// Something you can stand inside. The doors are louvred, so you can see out and nothing can see in
function cupboard(w, h, d, m, c, dc) {
  const p = [
      box(0, 0, 0, w, 0.06, d, m, c),
      box(0, h - 0.03, 0, w, 0.03, d, m, c),
      box(0, 0.06, -d / 2 + 0.01, w, h - 0.09, 0.02, m, c),
      box(-w / 2 + 0.01, 0.06, 0, 0.02, h - 0.09, d, m, c),
      box(w / 2 - 0.01, 0.06, 0, 0.02, h - 0.09, d, m, c),
      ghost(0, 0.06, d / 2, w - 0.04, h - 0.1, 0.03),
    ],
    dw = w / 2 - 0.035,
    z = d / 2 + 0.004;
  for (const s of [-1, 1]) {
    const x = s * (dw / 2 + 0.012);
    p.push(
      box(x, 0.07, z, dw, 1.02, 0.018, m, dc),
      box(x, h - 0.15, z, dw, 0.1, 0.018, m, dc),
      box(x - dw / 2 + 0.025, 1.09, z, 0.05, h - 1.24, 0.018, m, dc),
      box(x + dw / 2 - 0.025, 1.09, z, 0.05, h - 1.24, 0.018, m, dc),
      box(s * 0.045, 0.95, z + 0.02, 0.014, 0.17, 0.018, M.metal, STEEL),
    );
    for (let y = 1.115; y < h - 0.16; y += 0.052) p.push(box(x, y, z, dw - 0.09, 0.02, 0.014, m, dc));
  }
  return p;
}
export const FOOT = {
  shelf: [1.02, 0.48],
  gondola: [1.3, 0.84],
  gate: [3.1, 0.9],
  console: [1.5, 0.74],
  rack: [0.6, 0.56],
  cases: [0.84, 0.52],
  locker: [0.92, 0.6],
  desk: [1.5, 0.74],
  chair: [0.5, 0.5],
  stool: [0.4, 0.4],
  table: [2.6, 1.05],
  sofa: [1.9, 0.85],
  bed: [1.0, 2.0],
  wardrobe: [1.1, 0.6],
  lamp: [0.3, 0.3],
  cabinet: [0.48, 0.6],
  booth: [1.1, 1.0],
  plant: [0.4, 0.4],
  counter: [2.4, 0.62],
  fridge: [0.7, 0.7],
  cooler: [0.32, 0.32],
  bench: [1.8, 0.42],
  boxes: [0.5, 0.4],
};
// The building's grasp of language is nearly right.
export const SIGNS = [
  'Meeting Room 4',
  'Meeting Room 4',
  'Please Be Here',
  'Reception  \u2192',
  'Quiet Working',
  'Quiet',
  'Stairs (Down)',
  'Other People',
  'Kitchen 2 of 1',
  'Collaboration',
  'Visitors Only',
  'Ground Floor 9',
  'Return to Desk',
  'Mostly Safe',
  'Way Out  \u21BA',
  'Room',
];
export const SHOP = [
  'LANE CLOSED',
  'AISLE 9    EVERYTHING',
  'AISLE 9    THE REST',
  'PAY HERE FIRST',
  'SHOES & SIMILAR',
  'GIFTS FOR YOU',
  'REGULAR    0.00 9',
  'OPEN 25 HOURS',
];
export const NAMES = [
  'NEARLY TOYS',
  'The Good Pharmacy',
  'Bread',
  'EYES TESTED',
  'Photos of Others',
  'KEYS CUT HERE',
  'Hair',
  'TELEPHONES',
  'Coming Back Soon',
  'CLOSING DOWN AGAIN',
  'Food & Food',
  'YOUR ORDER IS READY',
  'Coats',
  'SHOE SHOE',
  'Gifts for Nobody',
  'PLEASE TAKE ONE',
];
export const NEON = ['welcome back again', 'do what you were', 'good people', 'we are nearly here'];
// What the survey crews before you had printed
export const CREW = ['DO NOT GO IN', 'FLOOR NOT THERE', 'THIS IS NOT A WALL', 'COUNT THE DOORS'];
