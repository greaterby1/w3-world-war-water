// What a mall has that no other place does: a front for every shop, whether or not there is a shop behind it.
import { M, tube, cyl } from './props.js';
import { rng, hash } from '../core/rng.js';
import { along, struct, B } from './style.js';
export const WALK = { street: 1, court: 1, hall: 1, gallery: 1, bridge: 1, pass: 1 },
  UNIT = { shop: 1, anchor: 1 };
export const TONES = [
  [0.34, 0.055, 0.045],
  [0.05, 0.2, 0.14],
  [0.06, 0.11, 0.25],
  [0.42, 0.25, 0.05],
  [0.2, 0.07, 0.17],
  [0.09, 0.09, 0.095],
  [0.05, 0.2, 0.23],
  [0.4, 0.38, 0.33],
];
const DARK = [0.05, 0.05, 0.055],
  STEEL = [0.42, 0.43, 0.44],
  WHITE = [0.72, 0.72, 0.69],
  CLOTH = [
    [0.24, 0.1, 0.1],
    [0.13, 0.16, 0.21],
    [0.34, 0.31, 0.25],
    [0.1, 0.1, 0.11],
    [0.22, 0.24, 0.17],
    [0.4, 0.39, 0.37],
    [0.3, 0.2, 0.14],
  ];
const lit = R => R.mode === 'on' || R.mode === 'gaps';
// the board over the door: a name, or where a name used to be
function board(w, y, h, c, q, on) {
  const n = 32 + q.i(0, 15),
    s = Math.min(w - 0.2, h * 0.74 * 8),
    bare = q.p(0.16),
    p = [B(0, y, 0.07, w, h, 0.14, M.plastic, c), B(0, y - 0.03, 0.075, w + 0.02, 0.03, 0.16, M.metal, STEEL)];
  if (bare)
    for (let i = 0; i < 3; i++) p.push(B((i - 1) * w * 0.2, y + h * 0.4, 0.143, 0.04, 0.04, 0.01, M.metal, DARK));
  else
    p.push(
      B(q.p(0.3) ? -(w - s) / 2 + 0.1 : 0, y + (h - s / 8) / 2, 0.143, s, s / 8, 0.006, M.sign, c, {
        sign: on ? n + 16 : n,
      }),
    );
  return p;
}
// a figure in a window. Low on detail, which is worse
export function figure(q, c, x = 0, z = 0, y = 0) {
  const t = q.r(-0.05, 0.05),
    S = [0.66, 0.63, 0.58],
    a = q.r(0.02, 0.16),
    b = q.r(0.02, 0.16),
    v = (X, Y, Z) => [x + X, y + Y, z + Z],
    p = [
      cyl(x, y, z, 0.17, 0.02, M.metal, STEEL),
      tube([v(0, 0.02, 0), v(0, 0.8, 0)], 0.012, M.metal, STEEL, 4),
      tube([v(-0.09, 0.1, 0.02), v(-0.085, 0.5, 0.02), v(-0.08, 0.9, 0)], [0.035, 0.055, 0.085], M.plastic, S, 7),
      tube([v(0.09, 0.1, -0.02), v(0.085, 0.5, 0), v(0.08, 0.9, 0)], [0.035, 0.055, 0.085], M.plastic, S, 7),
      tube([v(0, 0.82, 0), v(0, 1.02, 0), v(t, 1.28, 0.01), v(t, 1.43, 0)], [0.155, 0.13, 0.17, 0.1], M.fabric, c, 8),
      tube(
        [v(t - 0.17, 1.38, 0), v(-0.23 - a * 0.4, 1.1, a * 0.4), v(-0.21, 0.84, a)],
        [0.052, 0.042, 0.03],
        M.plastic,
        S,
        6,
      ),
      tube(
        [v(t + 0.17, 1.38, 0), v(0.23 + b * 0.4, 1.1, b * 0.4), v(0.21, 0.84, b)],
        [0.052, 0.042, 0.03],
        M.plastic,
        S,
        6,
      ),
      tube([v(t, 1.4, 0), v(t, 1.52, 0.01)], 0.045, M.plastic, S, 6),
    ];
  if (q.p(0.72))
    p.push(
      tube(
        [v(t, 1.49, 0.01), v(t, 1.55, 0.015), v(t, 1.63, 0.01), v(t, 1.7, 0), v(t, 1.735, 0)],
        [0.035, 0.078, 0.092, 0.07, 0.01],
        M.plastic,
        S,
        8,
      ),
    );
  return p;
}
// clothes on a rail
export function rack(q, w = 1.3) {
  const p = [B(0, 1.42, 0, w, 0.03, 0.03, M.metal, STEEL)],
    c = q.pick(CLOTH),
    one = q.p(0.4);
  for (const s of [-1, 1])
    p.push(
      B((s * w) / 2, 0.03, 0, 0.03, 1.42, 0.03, M.metal, STEEL),
      B((s * w) / 2, 0, 0, 0.04, 0.03, 0.46, M.metal, DARK),
    );
  for (let x = -w / 2 + 0.1; x < w / 2 - 0.06; x += q.r(0.075, 0.16)) {
    if (q.p(0.2)) {
      x += 0.16;
      continue;
    }
    const h = one ? 0.92 : q.r(0.6, 1.05);
    p.push(B(x, 1.39 - h, 0, 0.045, h, q.r(0.36, 0.46), M.fabric, one ? c : q.pick(CLOTH), { yaw: q.r(-0.12, 0.12) }));
  }
  return p;
}
export const cafe = q => {
  const c = q.pick([
    [0.36, 0.26, 0.18],
    [0.5, 0.49, 0.45],
    [0.13, 0.2, 0.17],
  ]);
  return [
    cyl(0, 0, 0, 0.24, 0.025, M.metal, DARK),
    cyl(0, 0.025, 0, 0.032, 0.7, M.metal, STEEL),
    cyl(0, 0.725, 0, 0.37, 0.035, M.ply, c),
  ];
};
// goods on the wall, from one end of the shop to the other
export function bay(kind, q, w, c) {
  const p = [B(0, 0.1, 0.02, w, 2.0, 0.04, M.slat, [0.52, 0.5, 0.45])];
  if (kind === 'clothes') {
    const h = q.r(0.6, 1);
    p.push(B(0, 1.72, 0.26, w - 0.3, 0.025, 0.025, M.metal, STEEL));
    for (const s of [-1, 1]) p.push(B(s * (w / 2 - 0.2), 1.72, 0.15, 0.025, 0.025, 0.24, M.metal, STEEL));
    const g = q.pick(CLOTH);
    for (let x = -w / 2 + 0.25; x < w / 2 - 0.2; x += q.r(0.09, 0.2))
      q.p(0.8) && p.push(B(x, 1.7 - h, 0.26, 0.045, h, 0.4, M.fabric, q.p(0.75) ? g : q.pick(CLOTH)));
  } else
    for (const y of kind === 'shoes' ? [0.45, 0.85, 1.25, 1.65] : [0.5, 1.0, 1.5]) {
      p.push(B(0, y, 0.17, w - 0.1, 0.022, 0.28, M.ply, WHITE));
      for (let x = -w / 2 + 0.25; x < w / 2 - 0.15; x += 0.32)
        if (q.p(0.5)) {
          const g = q.pick(CLOTH);
          if (kind === 'shoes')
            p.push(
              B(x, y + 0.022, 0.18, 0.085, 0.045, 0.25, M.plastic, g),
              B(x, y + 0.06, 0.12, 0.08, 0.06, 0.12, M.fabric, g),
            );
          else p.push(B(x, y + 0.022, 0.17, q.r(0.12, 0.26), q.r(0.1, 0.3), 0.18, M.plastic, q.p(0.3) ? c : g));
        }
    }
  return p;
}
// one closed front
function front(R, q, x, z, yaw, w, open) {
  const c = q.pick(TONES),
    on = lit(R) && q.p(0.42),
    H = 2.42,
    p = board(w, H, 0.44, c, q, on),
    kind = q.w({ shut: 5, show: open ? 5 : 0, paper: 2, hoard: 1.4 }),
    W = w - 0.16;
  let deep = 0.1;
  if (kind === 'shut') {
    const g = q.pick([
        [0.4, 0.405, 0.4],
        [0.3, 0.31, 0.31],
        [0.44, 0.42, 0.37],
      ]),
      y0 = q.p(0.12) ? 0.34 : 0;
    p.push(B(0, y0, 0.03, W, H - y0, 0.04, M.metal, g), B(0, y0, 0.06, W, 0.08, 0.035, M.metal, STEEL));
    for (let y = y0 + 0.2; y < H - 0.05; y += 0.24)
      p.push(
        B(
          0,
          y,
          0.052,
          W,
          0.13,
          0.016,
          M.metal,
          g.map(v => v * 1.14),
        ),
      );
    if (y0) p.push(B(0, 0, 0.02, W, y0, 0.03, M.metal, [0.006, 0.006, 0.007]));
  } else if (kind === 'show') {
    deep = 0.7;
    const back = q.pick([[0.5, 0.47, 0.41], [0.2, 0.21, 0.22], c.map(v => v * 0.8)]);
    p[0].z = 0.36;
    p[0].d = 0.72;
    p[1].z = 0.365;
    p[1].d = 0.74;
    for (const v of p.slice(2)) v.z = 0.723;
    p.push(
      B(0, 0, 0.35, W, 0.34, 0.7, M.paint, [0.3, 0.29, 0.27]),
      B(0, 0.34, 0.02, W, H - 0.34, 0.04, M.paint, back),
      B(
        0,
        H - 0.02,
        0.36,
        W - 0.3,
        0.015,
        0.07,
        M.led,
        on || (lit(R) && q.p(0.4)) ? [1, 0.92, 0.76] : [0.03, 0.03, 0.03],
      ),
    );
    for (const s of [-1, 1]) p.push(B(s * (W / 2 - 0.02), 0.34, 0.35, 0.04, H - 0.34, 0.7, M.metal, DARK));
    const n = q.i(1, 3);
    for (let i = 0; i < n; i++) p.push(...figure(q, q.pick(CLOTH), (i - (n - 1) / 2) * q.r(0.62, 0.8), 0.36, 0.34));
    if (q.p(0.4)) p.push(B(q.r(-0.6, 0.6) * W * 0.5, 0.34, 0.34, 0.4, q.r(0.2, 0.5), 0.3, M.paint, WHITE));
  } else if (kind === 'paper') {
    p.push(
      B(0, 0, 0.04, W, 0.34, 0.08, M.metal, DARK),
      B(
        0,
        0.34,
        0.03,
        W,
        H - 0.34,
        0.03,
        M.plastic,
        q.pick([
          [0.4, 0.31, 0.2],
          [0.52, 0.51, 0.47],
          [0.34, 0.36, 0.33],
        ]),
      ),
    );
    for (const s of [-1, 0, 1]) p.push(B(s * (W / 2 - 0.03), 0.34, 0.05, 0.06, H - 0.34, 0.06, M.metal, DARK));
    if (q.p(0.5)) p.push(B(q.r(-0.3, 0.3) * W, 1.3, 0.05, 0.42, 0.3, 0.008, M.plastic, WHITE));
  } else {
    p.push(B(0, 0, 0.04, W, H, 0.06, M.ply, [0.42, 0.33, 0.22]));
    for (const s of [-1, 0, 1]) p.push(B((s * W) / 3.2, 0, 0.075, 0.05, H, 0.01, M.ply, [0.33, 0.25, 0.16]));
  }
  for (const s of [-1, 1])
    p.push(
      B(
        s * (w / 2 + 0.09),
        0,
        deep / 2 + 0.02,
        0.18,
        2.86,
        deep + 0.06,
        M.paint,
        R.wall.map(v => v * 0.8),
      ),
    );
  struct(R, x, R.lo, z, yaw, p, deep > 0.3 ? { rad: 1, x: x, z: z, front: 1 } : { hang: 1, front: 1 });
}
export function mall(R, { add, free, wall }) {
  const q = rng(R.rs + 1831),
    walk = WALK[R.role],
    on = lit(R),
    E = R.edges.filter(e => e.t !== 0 && e.len > 1.6);
  if (R.h < 2.9 || R.half) return;
  const trim = TONES[hash(R.dh, 1832) % TONES.length];
  if (walk) {
    let n = 0;
    const w = 2.7,
      gap = 0.18;
    if (R.wid > 2.6)
      for (const e of E) {
        along(
          R,
          e,
          w + gap,
          w + gap,
          0,
          2.9,
          (x, z, yaw) => {
            if (n++ > 26) return;
            const open =
              R.wid > 4.6 &&
              free(x + e.nx * 0.95, z + e.nz * 0.95, 0.6) &&
              free(x + e.nx * 0.95 + e.ux * 0.8, z + e.nz * 0.95 + e.uz * 0.8, 0.5) &&
              free(x + e.nx * 0.95 - e.ux * 0.8, z + e.nz * 0.95 - e.uz * 0.8, 0.5);
            front(R, q, x, z, yaw, w, open);
          },
          0.1,
        );
      }
    for (const e of R.edges)
      if (e.len > 3 && R.wid > 3 && R.role !== 'bridge')
        struct(R, (e.ax + e.bx) / 2 + e.nx * 0.95, R.lo, (e.az + e.bz) / 2 + e.nz * 0.95, Math.atan2(e.nx, e.nz), [
          B(
            0,
            0,
            0,
            e.len - 1.9,
            0.007,
            0.3,
            M.lino,
            trim.map(v => 0.08 + v * 0.55),
          ),
        ]); // the line in the floor that goes past every door
    // a line of light along the edge of every balcony, as far as it still works
    if (R.k || R.lev)
      for (const e of R.edges)
        for (const { o } of e.opens)
          if (o.kind === 'rail' && o.hw > 0.8) {
            const p = [],
              n = Math.ceil(o.hw / 1.2),
              l = (o.hw * 2) / n;
            for (let i = 0; i < n; i++)
              p.push(
                B(
                  -o.hw + (i + 0.5) * l,
                  0,
                  0,
                  l - 0.12,
                  0.07,
                  0.03,
                  M.led,
                  on && q.p(0.86) ? [0.62, 0.56, 0.44] : [0.04, 0.04, 0.04],
                ),
              );
            struct(R, o.x - e.nx * 0.13, R.base - 0.2, o.z - e.nz * 0.13, Math.atan2(-e.nx, -e.nz), p, {
              hang: 1,
              air: 1,
            });
          }
    for (const { o } of R.edges.flatMap(e => e.opens))
      if (o.front === R.id && o.hw > 0.8) {
        const y = Math.min(o.y1 - R.base, R.h),
          low = y < R.h - 0.5,
          yy = low ? y + 0.04 : R.h - 0.56,
          c = q.pick(TONES),
          w = Math.min(o.hw * 2 + 0.1, 9),
          e = R.edges.find(e => e.opens.some(v => v.o === o)),
          p = board(w, yy, 0.46, c, q, on && q.p(0.75));
        for (const s of [-1, 1]) if (o.hw > 1.2) p.push(B(s * (o.hw - 0.07), 0, 0, 0.14, yy, 0.2, M.metal, DARK));
        struct(
          R,
          o.x + e.nx * (low ? 0.11 : 0.02),
          R.base,
          o.z + e.nz * (low ? 0.11 : 0.02),
          Math.atan2(e.nx, e.nz),
          p,
          { hang: 1, air: 1, front: 1 },
        );
      }
  } else if (UNIT[R.role] && R.area > 14) {
    const k = R.sort || 'store',
      c = trim;
    let n = 0;
    for (const e of E) {
      along(
        R,
        e,
        2.2,
        2.1,
        0,
        2.1,
        (x, z, yaw) => {
          if (n < 14 && free(x + e.nx * 0.5, z + e.nz * 0.5, 0.3) && k !== 'fuel') {
            n++;
            struct(R, x, R.lo, z, yaw, bay(k, q, 2.1, c), { rad: 0.5 });
          }
        },
        0.2,
      );
      struct(
        R,
        (e.ax + e.bx) / 2 + e.nx * 0.012,
        R.lo + 2.42,
        (e.az + e.bz) / 2 + e.nz * 0.012,
        Math.atan2(e.nx, e.nz),
        e.opens.some(o => o.o.y1 > R.lo + 2.4) ? [] : [B(0, 0, 0, e.len, 0.26, 0.02, M.plastic, c)],
        { hang: 1, air: 1 },
      );
    }
  }
}
// the inside of a small shop that sells one thing
export function trade(R, k, q, { free, add, H }, at, [a, b, c, e], th) {
  const doors = R.opens.filter(o => o.pass),
    D = doors[0];
  let n = 0;
  if (k === 'clothes') {
    for (let s = a + 1.6; s < b - 1.3; s += 2.3)
      for (let t = c + 1.5; t < e - 1.2; t += 1.75) {
        const [x, z] = at(s, t);
        if (n < 16 && q.p(0.82) && free(x, z, 0.8)) {
          n++;
          if (q.p(0.16))
            struct(R, x, H(x, z), z, D ? Math.atan2(D.x - x, D.z - z) : 0, figure(q, q.pick(CLOTH)), { rad: 0.35 });
          else struct(R, x, H(x, z), z, th + (q.p(0.8) ? 0 : Math.PI / 2), rack(q), { rad: 0.7 });
        }
      }
  } else if (k === 'cafe') {
    for (let s = a + 1.5; s < b - 1.2; s += 2.2)
      for (let t = c + 1.5; t < e - 1.2; t += 2.1) {
        const [x, z] = at(s, t);
        if (n < 14 && q.p(0.85) && free(x, z, 0.75)) {
          n++;
          struct(R, x, H(x, z), z, 0, cafe(q), { rad: 0.4 });
          const r0 = q() * 6.28;
          for (let i = 0; i < 3; i++)
            if (q.p(0.75))
              add('stool', x + Math.sin(r0 + i * 2.1) * 0.72, z + Math.cos(r0 + i * 2.1) * 0.72, q() * 6.28, {
                rad: 0.2,
              });
        }
      }
  } else {
    for (let s = a + 1.8; s < b - 1.5; s += 3) {
      const [x, z] = at(s, (c + e) / 2);
      if (free(x, z, 0.9)) add('bench', x, z, th + Math.PI / 2, { rad: 0.9 });
    }
  }
}
// what stands in the middle of the walkway: a stall with nobody in it, a fountain with nothing in it, or somewhere to sit
export function centre(n, R, q, at, turn) {
  const c = q.pick(TONES),
    p = [],
    on = lit(R) && q.p(0.5);
  let rad = 1.2;
  if (n < 6) {
    for (const s of [-1, 1])
      p.push(
        B(0, 0, s * 0.62, 2.2, 0.98, 0.06, M.ply, [0.36, 0.27, 0.18]),
        B(0, 0.98, s * 0.56, 2.3, 0.04, 0.3, M.ply, [0.3, 0.21, 0.14]),
        B(0, 0.3, s * 0.652, 1.9, 0.24, 0.006, M.sign, c, {
          sign: (on ? 48 : 32) + q.i(0, 15),
          yaw: s > 0 ? 0 : Math.PI,
        }),
      );
    p.push(B(-1.07, 0, 0, 0.06, 0.98, 1.2, M.ply, [0.36, 0.27, 0.18]));
    for (const u of [-1, 1])
      for (const v of [-1, 1]) p.push(B(u * 1.06, 0.98, v * 0.6, 0.05, 1.2, 0.05, M.metal, DARK));
    p.push(
      B(0, 2.18, 0, 2.5, 0.22, 1.6, M.plastic, c),
      B(0, 2.16, 0, 1.6, 0.02, 0.2, M.led, on ? [1, 0.9, 0.7] : [0.04, 0.04, 0.04]),
    );
    for (let i = 0; i < 5; i++)
      if (q.p(0.5))
        p.push(
          B(
            -0.8 + i * 0.4,
            1.02,
            q.pick([-1, 1]) * 0.56,
            q.r(0.1, 0.24),
            q.r(0.08, 0.26),
            0.16,
            M.plastic,
            q.pick(CLOTH),
          ),
        );
  } else if (n < 8) {
    rad = 1.35;
    for (const [r, h, m, k] of [
      [1.35, 0.42, M.concrete, [0.47, 0.46, 0.43]],
      [1.12, 0.425, M.tile, [0.16, 0.27, 0.27]],
      [0.42, 0.8, M.concrete, [0.43, 0.42, 0.39]],
      [0.72, 0.1, M.concrete, [0.47, 0.46, 0.43]],
      [0.14, 1.3, M.concrete, [0.43, 0.42, 0.39]],
    ])
      p.push(cyl(0, r === 0.72 ? 0.8 : 0, 0, r, h, m, k));
    for (let i = 0; i < 6; i++)
      p.push(
        cyl(
          q.r(0.55, 0.95) * Math.sin(i * 1.1),
          0.425,
          q.r(0.55, 0.95) * Math.cos(i * 1.1),
          0.015,
          0.004,
          M.metal,
          [0.45, 0.36, 0.16],
        ),
      );
  } else {
    rad = 0.9;
    p.push(
      cyl(
        0,
        0,
        0,
        0.95,
        0.42,
        M.fabric,
        c.map(v => v * 0.8 + 0.03),
      ),
      cyl(
        0,
        0.42,
        0,
        0.36,
        0.55,
        M.fabric,
        c.map(v => v * 0.7 + 0.03),
      ),
    );
  }
  struct(R, at.x, R.lo, at.z, turn, p, { rad });
  return true;
}
