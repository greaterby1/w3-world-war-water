// What makes a place look like somebody built it: a grid of columns, beams where one space opens into the next, and the fittings that belong to each sort of place, evenly spaced.
// It is all plain boxes, lit when the room is, so it costs next to nothing to draw
import { M, tube } from './props.js';
import { rng, hash, noise } from '../core/rng.js';
import { mall, centre } from './mall-fronts.js';
export const B = (x, y, z, w, h, d, m, c, o) => ({ x, y, z, w, h, d, m, c, ...o }),
  DARK = [0.12, 0.12, 0.12],
  STEEL = [0.42, 0.43, 0.42],
  WHITE = [0.72, 0.71, 0.67];
export const joined = R => R.edges.some(e => e.t === 0 || e.opens.some(q => q.o.pass && !q.o.leaf && q.o.hw > 1.1));
// the light goes by the part of the building, not by the room
export function zone(R, r) {
  if (!joined(R) && r.p(0.45)) return null;
  const v = noise(R.x / 21, R.z / 21, 1800 + (R.lev || 0) * 5) + r.r(-0.05, 0.05);
  if (R.D === 'classic') return v < 0.2 ? 'off' : v < 0.34 ? 'gaps' : 'on';
  if (R.D === 'basement') return v < 0.34 ? 'off' : v < 0.5 ? 'one' : v < 0.66 ? 'gaps' : 'on';
  if (R.D === 'market') return v < 0.2 ? 'off' : v < 0.34 ? 'gaps' : 'on';
  return v < 0.27 ? 'off' : v < 0.36 ? 'one' : v < 0.46 ? 'gaps' : 'on';
}
export const struct = (R, x, y, z, yaw, parts, o = {}) => {
  const p = { k: 'struct', x, z, y, yaw, s: 1, v: 0, parts, rad: 0, ...o };
  R.props.push(p);
  return p;
};
// evenly along a wall, wherever there is wall
export function along(R, e, step, w, y0, y1, fn, gap = 0.15) {
  const n = Math.floor((e.len - 0.5) / step);
  if (n < 1) return;
  for (let i = 0; i < n; i++) {
    const s = e.len / 2 + (i - (n - 1) / 2) * step;
    if (
      s < w / 2 + 0.1 ||
      s > e.len - w / 2 - 0.1 ||
      e.opens.some(
        q => s + w / 2 > q.s0 - gap && s - w / 2 < q.s1 + gap && q.o.y1 > R.lo + y0 - 0.05 && q.o.y0 < R.lo + y1,
      )
    )
      continue;
    const x = e.ax + e.ux * s,
      z = e.az + e.uz * s;
    if (
      R.foot.some(
        f =>
          Math.abs((x - f.x) * f.ux + (z - f.z) * f.uz) < f.hx + w / 2 + 0.1 &&
          Math.abs(-(x - f.x) * f.uz + (z - f.z) * f.ux) < f.hz + w / 2 + 0.1,
      ) ||
      R.props.some(p => p.hang && Math.abs(p.y - R.lo - y0) < 2 && Math.hypot(p.x - x, p.z - z) < w / 2 + 0.5)
    )
      continue;
    fn(x, z, Math.atan2(e.nx, e.nz), i, s);
  }
}
const lanes = R => R.kind === 'corridor' || R.kind === 'hall' || R.role === 'hall' || R.wid < 3.4;
export const lobby = R => R.D === 'hotel' && R.area > 32 && !lanes(R) && !R.dark && !R.camp && !R.lab;
function globes(R, q) {
  // the big rooms of a hotel have lamps that hang, so that the ceiling is lit as well and not only what is under it
  if (R.wrong === 'up' || R.h < 2.3) return;
  const drop = Math.min(1.5, Math.max(0.3, R.h - 2.35)),
    v = hash(R.dh, 1814) % 3,
    L = R.lights.filter(l => !l.pt);
  R.lights = R.lights.filter(l => l.pt);
  for (const l of L) {
    const top = l.y + 0.02,
      on = l.L[1] > 0,
      y = top - drop,
      glow = on ? [M.glow, [0.86, 0.7, 0.46]] : [M.fabric, [0.44, 0.38, 0.3]],
      P = [
        B(0, drop - 0.03, 0, 0.16, 0.03, 0.16, M.metal, [0.3, 0.24, 0.14], { cyl: 1 }),
        B(0, 0.1, 0, 0.025, Math.max(0.02, drop - 0.1), 0.025, M.metal, [0.3, 0.24, 0.14]),
      ];
    if (v === 0) P.push(B(0, -0.12, 0, 0.3, 0.24, 0.3, ...glow, { cyl: 1 }));
    else if (v === 1)
      P.push(
        B(0, -0.02, 0, 0.56, 0.07, 0.56, M.metal, [0.3, 0.24, 0.14], { cyl: 1 }),
        B(0, -0.1, 0, 0.5, 0.08, 0.5, ...glow, { cyl: 1 }),
      );
    else
      P.push(
        B(0, 0.02, 0, 0.9, 0.03, 0.04, M.metal, [0.3, 0.24, 0.14]),
        ...[-0.4, 0, 0.4].map(x => B(x, -0.12, 0, 0.13, 0.15, 0.13, ...glow, { cyl: 1 })),
      );
    struct(R, l.x, y, l.z, Math.atan2(-l.uz, l.ux), P, { hang: 1 });
    if (on)
      R.lights.push({
        x: l.x,
        z: l.z,
        y: y - 0.04,
        pt: 1,
        ux: l.ux,
        uz: l.uz,
        hl: 0.17,
        hw: 0.17,
        v: l.v,
        L: [25, 16.4, 8.6].map(c => c * Math.max(0.75, l.v) * q.r(0.92, 1.08)),
      });
  }
}
const clear = (e, y) => !e.opens.some(q => q.o.y1 > y),
  solid = e => e.t !== 0;
export function columns(R, free, H, ceil) {
  if (R.area < 55 || ['classic', 'hood', 'market', 'home'].includes(R.D) || R.camp || R.lab) return;
  const d = rng(R.dh + 77),
    g = d.r(5.4, 7),
    rad = d.r(0.17, 0.27),
    sq = d.p(0.65) ? 1 : 0,
    ux = R.ux,
    uz = R.uz,
    S = R.inner.map(v => v.x * ux + v.z * uz),
    T = R.inner.map(v => -v.x * uz + v.z * ux); // the grid belongs to the building, so it carries on from one space into the next
  for (let i = Math.ceil(Math.min(...S) / g); i * g < Math.max(...S); i++)
    for (let j = Math.ceil(Math.min(...T) / g); j * g < Math.max(...T); j++) {
      const s = i * g,
        t = j * g,
        x = s * ux - t * uz,
        z = s * uz + t * ux;
      if (!free(x, z, rad + 0.3)) continue;
      R.props.push({
        k: 'column',
        x,
        z,
        y: H(x, z) - 0.02,
        yaw: Math.atan2(ux, uz),
        s: 1,
        v: sq,
        r: rad,
        h: ceil(x, z) - H(x, z) + 0.02,
        rad: rad + 0.15,
      });
    }
}
export function beams(R) {
  // over the line where one space becomes another. Each belongs to one of the two
  for (const e of R.edges)
    for (const { o } of e.opens) {
      if (o.a !== R.id || !o.full || !o.pass || o.stair || o.hw < 1 || R.D === 'hood' || R.role === 'ramp') continue;
      const L = Math.hypot(o.ux, o.uz) ? o.hw * 2 : 0;
      const al = Math.abs(o.ux * (R.fx ?? R.ux) + o.uz * (R.fz ?? R.uz));
      if (
        !o.seam &&
        ((al > 0.01 && al < 0.9999) ||
          /* a beam across the grain of the building only shows where the pieces are */ R.D === 'classic' ||
          hash(R.dh, 1811) % 3 === 0)
      )
        continue;
      const c = R.wall.map(v => v * 0.92),
        y = R.c0 - R.base,
        p = [B(0, y - 0.3, 0, L, 0.31, 0.26, M.paint, c)];
      if (o.seam) {
        p.push(B(0, 0, 0, L, 0.008, 0.09, M.metal, STEEL));
        for (const s of [-1, 1])
          if (
            o.hw > 1.4 &&
            !(R.free || []).some(g => Math.hypot(o.x + o.ux * s * o.hw - g.x, o.z + o.uz * s * o.hw - g.z) < g.r)
          )
            p.push(B(s * (o.hw - 0.09), 0, 0, 0.18, y - 0.3, 0.26, M.paint, c));
      }
      struct(R, o.x, R.base, o.z, Math.atan2(-o.uz, o.ux), p, { hang: 1, air: 1 });
    }
}
const sconce = (R, x, z, yaw, y, on, tone) => {
  struct(
    R,
    x,
    R.lo + y,
    z,
    yaw,
    [
      B(0, 0, 0.02, 0.11, 0.2, 0.03, M.metal, [0.3, 0.24, 0.14]),
      B(0, 0.03, 0.09, 0.15, 0.19, 0.11, on ? M.glow : M.fabric, on ? [0.86, 0.7, 0.46] : [0.44, 0.38, 0.3]),
    ],
    { hang: 1 },
  );
  if (on)
    R.lights.push({
      x: x + Math.sin(yaw) * 0.2,
      z: z + Math.cos(yaw) * 0.2,
      y: R.lo + y + 0.14,
      pt: 1,
      ux: 1,
      uz: 0,
      hl: 0.13,
      hw: 0.13,
      v: 1,
      L: tone,
    });
};
const pipe = (R, e, y, d, c, q) => {
  if (!clear(e, R.lo + y - 0.12)) return;
  const x = (e.ax + e.bx) / 2 + e.nx * (d / 2 + 0.06),
    z = (e.az + e.bz) / 2 + e.nz * (d / 2 + 0.06),
    L = e.len - 0.02,
    p = [B(0, 0, 0, L, d, d, M.metal, c)];
  for (let s = -L / 2 + 0.5; s < L / 2; s += 1.9) p.push(B(s, -0.02, 0, 0.05, d + 0.04, d + 0.04, M.metal, DARK));
  if (q.p(0.6))
    for (const s of e.opens.length ? [] : [q.r(-0.4, 0.4) * L]) p.push(B(s, -y, 0, d * 0.8, y, d * 0.8, M.metal, c));
  struct(R, x, R.lo + y, z, Math.atan2(e.nx, e.nz), p, { hang: 1, air: 1 });
};
// furniture stands in groups, the way people leave it, and the groups are never the same twice
function island(R, q, add, free, at) {
  const turn = at.yaw,
    put = (k, u, v, y, rad, o) => {
      const c = Math.cos(turn),
        s = Math.sin(turn),
        x = at.x + u * c + v * s,
        z = at.z - u * s + v * c;
      if (free(x, z, rad * 0.55)) add(k, x, z, turn + y, { rad: rad * 0.5, ...o });
    },
    P = Math.PI,
    v = q.i(0, 4);
  if (R.D === 'hotel' || R.D === 'home' || R.D === 'hood') {
    const c = q.pick([
      [0.24, 0.1, 0.09],
      [0.13, 0.17, 0.16],
      [0.27, 0.21, 0.12],
    ]);
    struct(R, at.x, R.lo, at.z, turn, [
      B(0, 0, 0, 3.4, 0.012, 2.6, M.fabric, c),
      B(
        0,
        0.001,
        0,
        3.0,
        0.013,
        2.2,
        M.fabric,
        c.map(t => t * 1.45),
      ),
    ]);
    struct(
      R,
      at.x,
      R.lo,
      at.z,
      turn,
      [
        B(0, 0.34, 0, 1.1, 0.05, 0.6, M.ply, [0.3, 0.2, 0.13]),
        B(-0.45, 0, 0, 0.06, 0.34, 0.5, M.ply, [0.2, 0.14, 0.1]),
        B(0.45, 0, 0, 0.06, 0.34, 0.5, M.ply, [0.2, 0.14, 0.1]),
      ],
      { rad: 0.6 },
    );
    put('sofa', 0, -1.35, 0, 0.9, { v });
    if (q.p(0.7)) put('sofa', 0, 1.35, P, 0.9, { v });
    else put('chair', 0.3, 1.25, P + 0.3, 0.5);
    put('lamp', 1.35, -1.3, 0, 0.3, { v: 0 });
    if (q.p(0.5)) put('plant', -1.45, -1.2, 0, 0.4);
  } else if (R.D === 'blank' || R.D === 'warren') {
    const n = q.i(2, 4),
      b = q.p(0.5) ? 'bench' : 'chair',
      w = b === 'bench' ? 2 : 0.62,
      m = b === 'bench' ? 2 : 5;
    for (let i = 0; i < n; i++)
      for (let j = 0; j < m; j++) if (!q.p(0.06)) put(b, (j - (m - 1) / 2) * w, i * 1.3 - n * 0.6, 0, 0.4, { v: 1 });
  } else if (R.D === 'market') {
    const n = q.i(0, 9);
    if (n > 3 && centre(n, R, q, at, turn)) {
      if (n > 5) for (const s of [-1, 1]) put('bench', 0, s * 1.9, s > 0 ? 0 : P, 0.5);
    } else {
      struct(
        R,
        at.x,
        R.lo,
        at.z,
        turn,
        [
          B(0, 0, 0, 2.6, 0.5, 1.1, M.paint, [0.5, 0.49, 0.45]),
          B(0, 0.5, 0, 2.7, 0.05, 1.2, M.ply, [0.36, 0.26, 0.18]),
        ],
        { rad: 1.2 },
      );
      for (const u of [-0.8, 0, 0.8])
        add('plant', at.x + Math.cos(turn) * u, at.z - Math.sin(turn) * u, u, {
          y: R.lo + 0.3,
          rad: 0,
          s: q.r(0.9, 1.3),
        });
      put('bench', 0, 1.1, 0, 0.5);
      put('bench', 0, -1.1, P, 0.5);
    }
  } else if (R.D === 'office') {
    put('table', 0, 0, 0, 1.2, { v: 1 });
    for (const [a, b] of [
      [-0.8, 1],
      [0, 1],
      [0.8, 1],
      [-0.8, -1],
      [0, -1],
      [0.8, -1],
    ])
      if (q.p(0.8)) put('chair', a, b * 0.95, b > 0 ? P : 0, 0.35, { v });
  }
}
export function islands(R, { add, free }) {
  if (
    R.area < 46 ||
    !['hotel', 'home', 'blank', 'market', 'warren', 'office'].includes(R.D) ||
    R.camp ||
    R.lab ||
    R.way ||
    R.kind === 'corridor'
  )
    return;
  const q = rng(R.rs + 1813),
    n = lobby(R) ? Math.min(6, 1 + Math.floor(R.area / 34)) : Math.min(4, 1 + Math.floor(R.area / 75)),
    base = Math.atan2(-R.uz, R.ux);
  let k = 0;
  for (let t = 0; t < 26 && k < n; t++) {
    const x = q.r(R.x0, R.x1),
      z = q.r(R.z0, R.z1);
    if (!free(x, z, 1.7)) continue;
    island(R, q, add, free, { x, z, yaw: base + (q.i(0, 3) * Math.PI) / 2 + (q.p(0.2) ? q.r(-0.3, 0.3) : 0) });
    k++;
  }
}
export function furnish(R, { add, free, wall, hang }) {
  // what belongs here
  const q = rng(R.rs + 1807),
    E = R.edges.filter(e => solid(e) && e.len > 2.2),
    lit = R.mode === 'on' || R.mode === 'gaps',
    far = R.h > 2.15;
  if (R.odd === 'low' || R.camp || R.lab || R.way) return;
  let n = 0;
  if (R.D === 'hotel') {
    const lane = lanes(R),
      v = hash(R.dh, 1812) % 4;
    if (lobby(R)) globes(R, q);
    for (const e of E) {
      if (lane)
        along(R, e, 3.4, 1.1, 0, 2.1, (x, z, yaw) => {
          if (free(x + e.nx * 0.7, z + e.nz * 0.7, 0.1)) add('blind', x, z, yaw, { y: R.lo, hang: 1, v });
        });
      along(
        R,
        e,
        lane ? 1.7 : 2.9,
        0.3,
        1.5,
        1.95,
        (x, z, yaw) => {
          if (n < 7) {
            const on = lit && q.p(0.8);
            sconce(R, x, z, yaw, 1.58, on, [7.5, 4.7, 2.2]);
            if (on) n++;
          }
        },
        0.3,
      );
      if (!lane)
        along(R, e, 2.9, 0.5, 1.3, 1.9, (x, z, yaw) => {
          if (q.p(0.5)) add('frame', x, z, yaw, { y: R.lo + 1.4, hang: 1 });
        });
    }
    if (R.area > 34) {
      wall('sofa', q.i(1, 3));
      wall('plant', q.i(1, 3));
    }
    if (lane && R.wid > 2) wall(q.pick(['plant', 'bench']), 1);
  } else if (R.D === 'home' || R.D === 'hood') {
    for (const e of E)
      along(R, e, 2.4, 0.5, 1.3, 1.9, (x, z, yaw) => {
        if (q.p(0.35)) add('frame', x, z, yaw, { y: R.lo + 1.38, hang: 1 });
      });
    if (R.area > 16) wall(q.pick(['cabinet', 'plant', 'lamp', 'wardrobe']), 1);
  } else if (R.D === 'archive') {
    if (R.wid > 2.1 && R.wid < 4.6 && R.len > 4)
      for (const e of E.filter(e => Math.abs(e.ux * R.ux + e.uz * R.uz) > 0.9).slice(0, R.wid > 3 ? 2 : 1))
        along(
          R,
          e,
          1.04,
          1.02,
          0,
          2.2,
          (x, z, yaw) => {
            const a = x + e.nx * 0.29,
              b = z + e.nz * 0.29;
            if (n < 22 && free(a, b, 0.3)) {
              add('shelf', a, b, yaw, { rad: 0.45 });
              n++;
            }
          },
          0.5,
        );
    if (R.area > 26) wall('cabinet', q.i(2, 6));
  } else if (R.D === 'basement') {
    const C = q.pick([
      [0.3, 0.2, 0.15],
      [0.33, 0.34, 0.33],
      [0.2, 0.27, 0.25],
    ]);
    if (far)
      for (const e of E.slice(0, 4))
        if (q.p(0.7)) {
          pipe(R, e, R.h - 0.3, 0.17, C, q);
          if (q.p(0.5)) pipe(R, e, R.h - 0.5, 0.09, [0.36, 0.24, 0.13], q);
        }
    if (R.area > 15)
      for (const e of E)
        if (n < 2 && e.len > 3)
          along(
            R,
            e,
            2.8,
            2,
            0,
            2,
            (x, z, yaw) => {
              const a = x + e.nx * 0.62,
                b = z + e.nz * 0.62;
              if (n < 2 && q.p(0.55) && free(a, b, 0.85)) {
                n++;
                const c = q.pick([
                  [0.22, 0.29, 0.26],
                  [0.34, 0.33, 0.3],
                  [0.3, 0.17, 0.13],
                ]);
                struct(
                  R,
                  a,
                  R.lo,
                  b,
                  yaw,
                  [
                    B(0, 0, 0, 1.6, 0.12, 1, M.concrete, [0.3, 0.3, 0.29]),
                    B(0, 0.12, 0, 1.35, 1.35, 0.8, M.metal, c),
                    B(-0.35, 1.47, 0, 0.26, Math.max(0.1, R.h - 1.5), 0.26, M.metal, C),
                    B(0.32, 1.47, 0, 0.12, Math.max(0.1, R.h - 1.5), 0.12, M.metal, C),
                    B(0.15, 0.45, 0.41, 0.6, 0.5, 0.02, M.metal, DARK),
                    B(-0.42, 1.05, 0.41, 0.2, 0.2, 0.03, M.plastic, WHITE),
                    B(-0.42, 0.75, 0.42, 0.07, 0.07, 0.03, M.glow, [0.7, 0.12, 0.06]),
                  ],
                  { rad: 0.85 },
                );
              }
            },
            0.6,
          );
    if (R.area > 9) {
      wall('shelf', q.i(0, 3));
      wall('locker', q.i(0, 2));
      wall('boxes', q.i(0, 2), { rad: 0.35 });
    }
  } else if (R.D === 'warren' || R.D === 'shaft') {
    if (far && q.p(0.55)) for (const e of E.slice(0, 2)) pipe(R, e, R.h - 0.26, 0.12, [0.44, 0.45, 0.4], q);
    if (R.D === 'shaft' && R.area > 20) {
      wall('cabinet', q.i(0, 3));
      wall('boxes', q.i(0, 3), { rad: 0.35 });
    }
    if (R.D === 'warren' && R.kind !== 'warren' && R.wid > 2.4) wall('bench', q.i(0, 2));
  } else if (R.D === 'office') {
    if (R.area > 50) {
      wall('plant', q.i(1, 3));
      wall('cabinet', q.i(1, 4));
      wall('sofa', q.i(0, 1));
    }
    for (const e of E)
      along(R, e, 3.6, 0.7, 1.2, 1.9, (x, z, yaw) => {
        if (q.p(0.3)) add('frame', x, z, yaw, { y: R.lo + 1.42, hang: 1 });
      });
  } else if (R.D === 'market') mall(R, { add, free, wall });
  else if (R.D === 'blank' && R.area > 24) {
    const k = q.pick(['bench', 'plant', 'sofa', 0, 0]);
    if (k) wall(k, q.i(1, 4));
  }
}
// nothing in there has had a day of sun, so the trees are only the shape of trees
const tree = (R, x, z, q) => {
  const h = q.r(3.2, 4.8),
    lean = q.r(-0.25, 0.25),
    top = [lean, h * 0.62, q.r(-0.2, 0.2)],
    C = q.pick([
      [0.19, 0.16, 0.14],
      [0.22, 0.2, 0.18],
      [0.15, 0.12, 0.1],
    ]),
    p = [tube([[0, -0.1, 0], [lean * 0.3, h * 0.3, 0], top], [0.13, 0.1, 0.075], M.wood, C, 6)];
  for (let i = 0; i < 6; i++) {
    const a = i * 2.4 + q.r(-0.3, 0.3),
      f = q.r(0.45, 1),
      L = q.r(0.7, 1.35),
      b = [lean * f, h * 0.62 * f, top[2] * f],
      m = [b[0] + Math.sin(a) * L * 0.55, b[1] + L * 0.5, b[2] + Math.cos(a) * L * 0.55],
      e = [b[0] + Math.sin(a + 0.25) * L, b[1] + L * q.r(1, 1.5), b[2] + Math.cos(a + 0.25) * L],
      g = a + q.pick([-0.9, 0.9]);
    p.push(
      tube([b, m, e], [0.055, 0.036, 0.012], M.wood, C, 4),
      tube(
        [m, [m[0] + Math.sin(g) * L * 0.5, m[1] + L * 0.45, m[2] + Math.cos(g) * L * 0.5]],
        [0.028, 0.01],
        M.wood,
        C,
        3,
      ),
    );
  }
  struct(R, x, R.lo, z, q() * 6, p, { rad: 0.3 });
};
const hedge = (R, x, z, yaw, L, q) =>
  struct(R, x, R.lo, z, yaw, [B(0, -0.05, 0, L, q.r(0.6, 0.95), 0.5, M.carpet, [0.09, 0.13, 0.07])], { rad: 0.4 });
export function street(R) {
  // houses have windows, eaves and a lamp by the door. The street has its own lamps
  const q = rng(R.rs + 1809);
  let n = 0;
  for (const e of R.edges) {
    if (!solid(e)) continue;
    const yaw = Math.atan2(e.nx, e.nz),
      gone = e.opens.filter(k => k.o.h > 2.6).sort((a, b) => a.s0 - b.s0),
      runs = [];
    let at = 0;
    for (const k of [...gone, { s0: e.len, s1: e.len }]) {
      if (k.s0 - at > 1.5) runs.push([at, k.s0]);
      at = Math.max(at, k.s1);
    } // each length of house front
    for (const [u, v] of runs) {
      const L = v - u,
        m = (u + v) / 2,
        x = e.ax + e.ux * m,
        z = e.az + e.uz * m,
        doors = e.opens.filter(k => k.o.h <= 2.6 && k.s0 > u - 0.05 && k.s1 < v + 0.05);
      if (!doors.length && !q.p(0.85)) continue;
      const wood = q.pick([
        [0.3, 0.22, 0.17],
        [0.24, 0.25, 0.25],
        [0.33, 0.29, 0.22],
      ]);
      struct(
        R,
        x + e.nx * 0.22,
        R.lo + 2.78,
        z + e.nz * 0.22,
        yaw,
        [
          B(
            0,
            0,
            0.02,
            L,
            0.07,
            0.56,
            M.wood,
            wood.map(c => c * 0.7),
          ),
          B(0, 0.07, -0.03, L, 0.17, 0.46, M.wood, wood),
          B(
            0,
            0.24,
            -0.09,
            L,
            0.17,
            0.34,
            M.wood,
            wood.map(c => c * 0.88),
          ),
          B(
            0,
            0.41,
            -0.15,
            L,
            0.17,
            0.22,
            M.wood,
            wood.map(c => c * 0.78),
          ),
        ],
        { hang: 1, air: 1 },
      );
      struct(
        R,
        x + e.nx * 0.03,
        R.lo,
        z + e.nz * 0.03,
        yaw,
        [
          B(0, 2.55, 0, L, 0.23, 0.05, M.paint, WHITE),
          ...[-1, 1].map(g => B(g * (L / 2 - 0.07), 0, 0, 0.13, 2.6, 0.05, M.paint, WHITE)),
        ],
        { hang: 1 },
      );
      along(
        R,
        {
          ...e,
          ax: e.ax + e.ux * u,
          az: e.az + e.uz * u,
          len: L,
          opens: e.opens.map(k => ({ o: k.o, s0: k.s0 - u, s1: k.s1 - u })),
        },
        2.1,
        1.1,
        0.8,
        2.3,
        (a, b, y) => {
          const on = q.p(0.5);
          struct(
            R,
            a,
            R.lo + 0.95,
            b,
            y,
            [
              B(0, 0, 0.02, 1.02, 1.22, 0.04, M.paint, WHITE),
              B(
                0,
                0.06,
                0.045,
                0.9,
                1.1,
                0.01,
                on ? M.glow : M.plastic,
                on
                  ? q.pick([
                      [0.62, 0.44, 0.22],
                      [0.55, 0.42, 0.26],
                      [0.3, 0.4, 0.46],
                    ])
                  : [0.045, 0.055, 0.065],
              ),
              B(0, 0.06, 0.055, 0.035, 1.1, 0.02, M.paint, WHITE),
              B(0, 0.6, 0.055, 0.9, 0.035, 0.02, M.paint, WHITE),
              B(0, -0.05, 0.07, 1.14, 0.05, 0.14, M.paint, WHITE),
            ],
            { hang: 1 },
          );
        },
        0.3,
      );
      for (const d of doors)
        if (n < 3) {
          n++;
          const s = (d.s0 + d.s1) / 2 + 0.85;
          if (s < v - 0.2) sconce(R, e.ax + e.ux * s, e.az + e.uz * s, yaw, 1.85, q.p(0.75), [10, 7, 3.6]);
        }
    }
  }
  const bare = (x, z, m) =>
    !R.props.some(p => !p.air && !p.hang && Math.hypot(p.x - x, p.z - z) < m) &&
    R.opens.every(o => o.kind === 'open' || Math.hypot(o.x - x, o.z - z) > m + o.hw);
  if (R.role === 'road') {
    const L = R.len,
      ya = Math.atan2(-R.uz, R.ux),
      p = [];
    for (let s = -L / 2 + 1.2; s < L / 2 - 1; s += 2.6)
      p.push(B(s, 0, 0, 1.3, 0.006, 0.11, M.paint, [0.62, 0.6, 0.52]));
    if (p.length && R.wid > 2.5) struct(R, R.x, R.lo, R.z, ya, p, { hang: 1 });
  } else if (R.area > 9) {
    const e = R.edges.filter(e => e.t === 0).sort((a, b) => b.len - a.len)[0];
    if (e && R.area > 22) {
      const x = (e.ax + e.bx) / 2 + e.nx * 0.7,
        z = (e.az + e.bz) / 2 + e.nz * 0.7;
      struct(
        R,
        x,
        R.lo,
        z,
        Math.atan2(-e.nx, -e.nz),
        [
          B(0, 0, 0, 0.22, 0.3, 0.22, M.metal, DARK),
          B(0, 0.3, 0, 0.09, 3.9, 0.09, M.metal, DARK),
          B(0, 4.15, 0.4, 0.07, 0.06, 0.9, M.metal, DARK),
          B(0, 4.07, 0.75, 0.2, 0.08, 0.42, M.glow, [0.95, 0.74, 0.42]),
        ],
        { rad: 0.25 },
      );
      R.lights.push({
        x: x - e.nx * 0.75,
        z: z - e.nz * 0.75,
        y: R.lo + 3.98,
        pt: 2,
        ux: 1,
        uz: 0,
        hl: 0.2,
        hw: 0.2,
        v: 1,
        L: [104, 64, 27],
      });
    }
    for (let i = 0, k = Math.min(3, Math.ceil(R.area / 40)); i < k; i++) {
      const v = q.pick(R.inner),
        t = q.r(0.25, 0.55),
        x = v.x + (R.x - v.x) * t,
        z = v.z + (R.z - v.z) * t;
      if (bare(x, z, 1.5)) tree(R, x, z, q);
    }
    for (const e of R.edges)
      if (solid(e))
        along(
          R,
          e,
          2.4,
          1.7,
          0,
          1,
          (x, z, yaw) => {
            const a = x + e.nx * 0.42,
              b = z + e.nz * 0.42;
            if (q.p(0.4) && bare(a, b, 1.2)) hedge(R, a, b, yaw, 1.6, q);
          },
          0.8,
        );
  }
}
// where a room is upside down, its lamps are in the floor and shine up
export function lampsDown(R, floor, holed) {
  const on = l =>
    !holed(R, l.x, l.z, l.hl + 0.05) &&
    !R.foot.some(
      f =>
        Math.abs((l.x - f.x) * f.ux + (l.z - f.z) * f.uz) < f.hx + l.hl &&
        Math.abs(-(l.x - f.x) * f.uz + (l.z - f.z) * f.ux) < f.hz + l.hl,
    );
  for (const l of new Set([...R.lights, ...(R.sup || []), ...(R.L0 || [])]))
    if (!l.pt && on(l) && Math.abs(floor(R, l.x + l.hl, l.z) - floor(R, l.x - l.hl, l.z)) < 0.02) {
      l.fl = 1;
      l.y = floor(R, l.x, l.z) + 0.02;
    }
}
