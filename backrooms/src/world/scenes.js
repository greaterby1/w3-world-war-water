// Now and then a room has one thing in it that is worth stopping for. A light, and something in the light. Few parts, one or two lamps, and never the same way twice.
import { rng, hash } from '../core/rng.js';
import { M } from './props.js';
import { B, struct } from './hang.js';
import { DARK, STEEL } from './style.js';
const glow = (R, x, y, z, L, h = 0.16) => R.lights.push({ x, y, z, pt: 1, ux: 1, uz: 0, hl: h, hw: h, v: 1, L });
const SHOW = {
  home: ['telly', 'supper', 'supper', 'crib'],
  hood: ['telly'],
  basement: ['furnace', 'furnace', 'cage', 'ring', 'drip'],
  shaft: ['beacon', 'beacon', 'cage', 'turbine'],
  warren: ['cage', 'ring', 'drip'],
  blank: ['door', 'door', 'rows', 'lone'],
  office: ['screens', 'lone'],
  archive: ['reader', 'reader', 'lone'],
  hotel: ['supper', 'telly'],
  classic: ['door', 'rows', 'lone'],
};
const OFTEN = {
  basement: 0.42,
  shaft: 0.4,
  home: 0.3,
  warren: 0.26,
  blank: 0.34,
  office: 0.12,
  archive: 0.2,
  hotel: 0.14,
  classic: 0.1,
};
export function scene(R, { add, free }) {
  if (
    R.show ||
    R.camp ||
    R.lab ||
    R.way ||
    R.lv ||
    R.air ||
    R.fp ||
    R.dark ||
    R.wrong === 'up' ||
    R.kind === 'corridor' ||
    R.kind === 'hall' ||
    R.role === 'hall' ||
    R.wid < 3.3 ||
    R.area < 13 ||
    R.h < 2.2 ||
    R.odd === 'low'
  )
    return;
  const q = rng(hash(R.rs, 2701)),
    L = SHOW[R.D];
  if (!L || !q.p(OFTEN[R.D] || 0)) return;
  let at = null;
  for (let t = 0; t < 30 && !at; t++) {
    const u = q.r(-0.3, 0.3) * R.len,
      v = q.r(-0.3, 0.3) * R.wid,
      x = R.x + R.ux * u - R.uz * v,
      z = R.z + R.uz * u + R.ux * v;
    if (free(x, z, t < 16 ? 1.5 : 1.15)) at = [x, z];
  }
  if (!at) return;
  const [x, z] = at,
    y = R.lo,
    yaw = Math.atan2(R.x - x || 0.01, R.z - z || 0.01) + q.r(-0.5, 0.5),
    c = Math.cos(yaw),
    s = Math.sin(yaw),
    W = (a, b) => [x + a * c + b * s, z - a * s + b * c],
    put = (k, a, b, t, o = {}) => {
      const [i, j] = W(a, b);
      add(k, i, j, yaw + t, { y, rad: 0.4, ...o });
    },
    top = R.h,
    kind = q.pick(L),
    lampAt = (a, b, h, L, h1) => {
      const [i, j] = W(a, b);
      glow(R, i, y + h, j, L, h1);
    };
  const quiet = k => {
    for (const l of R.lights) l.L = l.L.map(v => v * k);
  }; // the rest of the room goes down, so this is what you look at
  const pendant = (h, tone, L) => {
    struct(
      R,
      x,
      y,
      z,
      yaw,
      [
        B(0, h + 0.16, 0, 0.02, Math.max(0.05, top - h - 0.16), 0.02, M.metal, DARK),
        B(0, h, 0, 0.46, 0.16, 0.46, M.metal, tone, { cyl: 1 }),
        B(0, h - 0.03, 0, 0.2, 0.05, 0.2, M.glow, [0.95, 0.78, 0.5], { cyl: 1 }),
      ],
      { hang: 1 },
    );
    glow(R, x, y + h - 0.1, z, L);
  };
  R.show = kind;
  if (kind === 'telly') {
    quiet(0.22);
    struct(
      R,
      ...[W(0, -0.9)[0], y, W(0, -0.9)[1]],
      yaw,
      [
        B(0, 0, 0, 1.1, 0.42, 0.42, M.wood, [0.26, 0.18, 0.12]),
        B(0, 0.42, -0.02, 0.74, 0.54, 0.44, M.plastic, DARK),
        B(0, 0.48, 0.205, 0.62, 0.42, 0.012, M.led, [0.42, 0.58, 0.74]),
      ],
      { rad: 0.6 },
    );
    lampAt(0, -0.5, 0.75, [9, 14, 22]);
    put('chair', q.r(-0.3, 0.3), 0.95, Math.PI, { v: 0 });
  } else if (kind === 'supper') {
    quiet(0.3);
    put('table', 0, 0, 0, { rad: 0.9, v: 1 });
    for (const [a, b, t] of [
      [-0.55, 0.85, Math.PI],
      [0.55, 0.85, Math.PI],
      [-0.55, -0.85, 0],
      [0.55, -0.85, 0],
    ])
      if (q.p(0.9)) put('chair', a, b, t + q.r(-0.15, 0.15), { v: 1 });
    struct(
      R,
      x,
      y + 0.76,
      z,
      yaw,
      [-0.55, 0.55].flatMap(a =>
        [-0.22, 0.22].map(b => B(a, 0, b, 0.22, 0.015, 0.22, M.tile, [0.8, 0.8, 0.76], { cyl: 1 })),
      ),
      { hang: 1 },
    );
    if (top > 2.3) pendant(1.72, [0.34, 0.12, 0.09], [22, 14, 6.5]);
  } else if (kind === 'crib') {
    quiet(0.25);
    struct(
      R,
      x,
      y,
      z,
      yaw,
      [
        B(0, 0.3, 0, 1.2, 0.08, 0.62, M.fabric, [0.62, 0.62, 0.58]),
        ...[-1, 1].flatMap(g => [
          B(0, 0.86, g * 0.32, 1.24, 0.05, 0.04, M.wood, [0.66, 0.6, 0.5]),
          B(g * 0.61, 0.1, 0, 0.04, 0.8, 0.66, M.wood, [0.66, 0.6, 0.5]),
          ...[-0.45, -0.27, -0.09, 0.09, 0.27, 0.45].map(a =>
            B(a, 0.3, g * 0.32, 0.02, 0.56, 0.02, M.wood, [0.66, 0.6, 0.5]),
          ),
        ]),
      ],
      { rad: 0.8 },
    );
    lampAt(1.0, 0.2, 0.35, [14, 9, 4.5], 0.1);
    struct(
      R,
      W(1.0, 0.2)[0],
      y,
      W(1.0, 0.2)[1],
      yaw,
      [B(0, 0, 0, 0.12, 0.2, 0.12, M.glow, [0.9, 0.7, 0.45], { cyl: 1 })],
      { rad: 0.1 },
    );
  } else if (kind === 'furnace') {
    quiet(0.5);
    const h = Math.min(2, top - 0.25),
      I = [0.17, 0.15, 0.14];
    struct(
      R,
      x,
      y,
      z,
      yaw,
      [
        B(0, 0, 0, 1.9, 0.16, 1.3, M.concrete, [0.26, 0.25, 0.24]),
        B(0, 0.16, 0, 1.6, h - 0.16, 1.05, M.metal, I),
        B(0, 0.34, 0.53, 1.0, 0.62, 0.05, M.metal, DARK),
        ...[0, 1, 2, 3].map(i => B(0, 0.42 + i * 0.13, 0.56, 0.8, 0.055, 0.012, M.glow, [1, 0.42, 0.1])),
        B(-0.45, h, -0.1, 0.42, Math.max(0.05, top - h), 0.42, M.metal, [0.24, 0.17, 0.13], { cyl: 1 }),
        B(0.45, h, 0.1, 0.18, Math.max(0.05, top - h), 0.18, M.metal, STEEL, { cyl: 1 }),
      ],
      { rad: 1.05 },
    );
    lampAt(0, 0.95, 0.62, [58, 21, 4.5], 0.2);
    put('chair', q.r(-0.5, 0.5), 2.1, Math.PI + q.r(-0.3, 0.3), { v: 1 });
  } else if (kind === 'cage') {
    quiet(0.55);
    const C = [];
    for (let i = -4; i <= 4; i++)
      C.push(
        B(i * 0.25, 0, 1, 0.025, Math.min(2.1, top - 0.1), 0.025, M.metal, STEEL),
        B(i * 0.25, 0, -1, 0.025, Math.min(2.1, top - 0.1), 0.025, M.metal, STEEL),
      );
    struct(
      R,
      x,
      y,
      z,
      yaw,
      [...C, B(0, 1.0, 1, 2, 0.04, 0.03, M.metal, STEEL), B(0, 1.0, -1, 2, 0.04, 0.03, M.metal, STEEL)],
      { rad: 1.2 },
    );
    put('chair', 0, 0, q.r(-0.4, 0.4), { v: 1 });
    struct(
      R,
      x,
      y + top - 0.3,
      z,
      yaw,
      [
        B(0, 0.06, 0, 0.02, 0.24, 0.02, M.metal, DARK),
        B(0, -0.06, 0, 0.09, 0.12, 0.09, M.glow, [0.95, 0.8, 0.55], { cyl: 1 }),
      ],
      { hang: 1 },
    );
    glow(R, x, y + top - 0.4, z, [34, 24, 12], 0.13);
  } else if (kind === 'ring') {
    quiet(0.4);
    const n = q.i(6, 9),
      rr = Math.min(1.5, R.wid / 2 - 0.6);
    for (let i = 0; i < n; i++) {
      const t = (i / n) * 6.283;
      if (q.p(0.94)) put('chair', Math.sin(t) * rr, Math.cos(t) * rr, t + Math.PI, { v: 1 });
    }
    struct(
      R,
      x,
      y,
      z,
      yaw,
      [
        B(0, 0, 0, 0.3, 0.32, 0.3, M.metal, DARK, { cyl: 1 }),
        B(0, 0.3, 0, 0.22, 0.03, 0.22, M.glow, [1, 0.5, 0.16], { cyl: 1 }),
      ],
      { rad: 0.3 },
    );
    lampAt(0, 0, 0.5, [40, 19, 6], 0.14);
  } else if (kind === 'drip') {
    quiet(0.5);
    struct(
      R,
      x,
      y,
      z,
      yaw,
      [
        B(0, 0, 0, 1.7, 0.5, 0.8, M.tile, [0.62, 0.63, 0.6]),
        B(0, 0.48, 0, 1.5, 0.03, 0.6, M.lino, [0.05, 0.05, 0.055]),
      ],
      { rad: 1 },
    );
    struct(
      R,
      x,
      y + top - 0.05,
      z,
      yaw,
      [
        B(0, -0.7, 0, 0.05, 0.7, 0.05, M.metal, [0.3, 0.22, 0.16]),
        B(0.7, -0.16, 0, 0.3, 0.1, 0.3, M.glow, [0.8, 0.95, 0.9], { cyl: 1 }),
      ],
      { hang: 1 },
    );
    lampAt(0.7, 0, top - 0.3, [20, 27, 25], 0.15);
  } else if (kind === 'beacon') {
    quiet(0.4);
    const h = Math.min(2.5, top - 0.3);
    struct(
      R,
      x,
      y,
      z,
      yaw,
      [
        B(0, 0, 0, 0.7, 0.14, 0.7, M.concrete, [0.3, 0.3, 0.29]),
        B(0, 0.14, 0, 0.16, h - 0.3, 0.16, M.metal, STEEL, { cyl: 1 }),
        B(0, h - 0.16, 0, 0.34, 0.04, 0.34, M.metal, DARK, { cyl: 1 }),
        B(0, h - 0.12, 0, 0.22, 0.2, 0.22, M.glow, [1, 0.13, 0.07], { cyl: 1 }),
      ],
      { rad: 0.5 },
    );
    glow(R, x, y + h, z, [70, 8, 4.5], 0.15);
  } else if (kind === 'turbine') {
    quiet(0.5);
    const r = Math.min(1.05, top / 2 - 0.15),
      P = [
        B(0, 0, 0, r * 2.2, 0.2, 1.2, M.concrete, [0.3, 0.3, 0.29]),
        B(-r - 0.1, 0.2, 0, 0.12, r * 2 + 0.1, 0.9, M.metal, STEEL),
        B(r + 0.1, 0.2, 0, 0.12, r * 2 + 0.1, 0.9, M.metal, STEEL),
        B(0, r * 2 + 0.3, 0, r * 2 + 0.32, 0.1, 0.9, M.metal, STEEL),
      ];
    for (let i = 0; i < 9; i++) P.push(B(((i - 4) * r) / 4.6, 0.24, 0, 0.04, r * 2, 0.5, M.metal, DARK, { yaw: 0.7 }));
    struct(R, x, y, z, yaw, P, { rad: 1.2 });
    lampAt(0, -1.1, r + 0.2, [30, 40, 46], 0.2);
  } else if (kind === 'door') {
    quiet(0.6);
    const F = [0.8, 0.78, 0.7];
    struct(
      R,
      x,
      y,
      z,
      yaw,
      [
        B(-0.53, 0, 0, 0.1, 2.1, 0.14, M.wood, F),
        B(0.53, 0, 0, 0.1, 2.1, 0.14, M.wood, F),
        B(0, 2.05, 0, 1.16, 0.1, 0.14, M.wood, F),
        B(-0.2, 0.01, 0.42, 0.92, 2.02, 0.045, M.wood, [0.42, 0.27, 0.16], { yaw: -1.05 }),
      ],
      { rad: 0.75 },
    );
    lampAt(0, -0.75, 1.0, [40, 34, 24], 0.16);
  } // it does not lead anywhere
  else if (kind === 'rows') {
    quiet(0.6);
    for (let a = -1; a <= 1; a++)
      for (let b = 0; b < 3; b++) {
        const [i, j] = W(a * 0.72, b * 0.95 - 0.6);
        if (free(i, j, 0.3)) put('chair', a * 0.72, b * 0.95 - 0.6, Math.PI, { v: 1, rad: 0.28 });
      }
    if (top > 2.3) pendant(top - 0.5, DARK, [30, 26, 20]);
  } else if (kind === 'lone') {
    quiet(0.35);
    put('chair', 0, 0, q.r(-0.4, 0.4), { v: 1 });
    if (top > 2.3) pendant(Math.min(top - 0.35, 2.35), DARK, [34, 29, 21]);
  } else if (kind === 'reader') {
    quiet(0.3);
    put('desk', 0, 0, 0, { rad: 0.8 });
    put('chair', 0, 0.8, Math.PI, { v: 0 });
    struct(
      R,
      W(-0.45, -0.1)[0],
      y + 0.74,
      W(-0.45, -0.1)[1],
      yaw,
      [
        B(0, 0, 0, 0.16, 0.02, 0.16, M.metal, DARK, { cyl: 1 }),
        B(0, 0.02, 0, 0.02, 0.3, 0.02, M.metal, DARK),
        B(0, 0.3, 0.06, 0.34, 0.09, 0.14, M.glow, [0.35, 0.75, 0.42]),
      ],
      { hang: 1 },
    );
    lampAt(-0.45, 0.05, 1.0, [16, 19, 9], 0.13);
  } else if (kind === 'screens') {
    quiet(0.18);
    for (let a = -1; a <= 1; a++)
      for (const g of [-1, 1]) {
        const [i, j] = W(a * 0.8, g * 0.35);
        struct(
          R,
          i,
          y + 0.74,
          j,
          yaw + (g > 0 ? 0 : Math.PI),
          [
            B(0, 0.1, 0, 0.52, 0.34, 0.04, M.plastic, DARK),
            B(0, 0.12, 0.024, 0.47, 0.29, 0.006, M.led, [0.55, 0.68, 0.72]),
            B(0, 0, 0, 0.05, 0.1, 0.05, M.plastic, DARK),
          ],
          { hang: 1 },
        );
      }
    struct(
      R,
      x,
      y,
      z,
      yaw,
      [
        B(0, 0.7, 0, 2.6, 0.04, 1.5, M.ply, [0.5, 0.47, 0.42]),
        ...[-1, 1].map(g => B(g * 1.2, 0, 0, 0.05, 0.7, 1.3, M.metal, DARK)),
      ],
      { rad: 1.3 },
    );
    lampAt(0, 0.8, 1.05, [7, 11, 13], 0.2);
    lampAt(0, -0.8, 1.05, [7, 11, 13], 0.2);
  }
}
// lamps in wire guards along the walls of the places nobody was meant to see. They stay on when nothing else does
export function bulkheads(R, along) {
  if (
    !['basement', 'shaft'].includes(R.D) ||
    R.camp ||
    R.lab ||
    R.way ||
    R.air ||
    R.dark ||
    R.h < 2.15 ||
    R.wrong === 'up'
  )
    return;
  const q = rng(hash(R.rs, 2702)),
    warm = R.D === 'basement',
    red = hash(R.dh, 2703) % 5 === 0;
  let n = 0;
  const most = R.area > 60 ? 4 : R.area > 20 ? 2 : 1;
  for (const e of [...R.edges].sort((a, b) => b.len - a.len))
    if (e.t !== 0 && e.len > 1.6)
      along(
        R,
        e,
        5.2,
        0.3,
        1.75,
        2.1,
        (x, z, yaw) => {
          if (n >= most || !q.p(0.66)) return;
          n++;
          struct(
            R,
            x,
            R.lo + 1.86,
            z,
            yaw,
            [
              B(0, 0, 0.03, 0.3, 0.18, 0.05, M.metal, DARK),
              B(
                0,
                0.03,
                0.075,
                0.22,
                0.12,
                0.05,
                M.glow,
                red ? [1, 0.16, 0.08] : warm ? [1, 0.66, 0.32] : [0.72, 0.9, 1],
              ),
            ],
            { hang: 1 },
          );
          glow(
            R,
            x + Math.sin(yaw) * 0.22,
            R.lo + 1.95,
            z + Math.cos(yaw) * 0.22,
            red ? [30, 4.5, 2.5] : warm ? [27, 16, 6] : [15, 21, 25],
            0.13,
          );
        },
        0.25,
      );
}
