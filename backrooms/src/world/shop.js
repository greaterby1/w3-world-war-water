// Shops. Bright, wide, a little too high, and nobody on the tills.
import { PROPS, FOOT, M, box, cyl, tube, ghost } from './props.js';
import { rng, hash } from '../core/rng.js';
let insideOf;
const WHITE = [0.72, 0.72, 0.69],
  DARK = [0.05, 0.05, 0.055],
  STEEL = [0.42, 0.43, 0.44],
  RUB = [0.075, 0.075, 0.08],
  KERB = [0.46, 0.455, 0.43];
export const LIVERY = [
  [0.34, 0.055, 0.045],
  [0.05, 0.2, 0.14],
  [0.06, 0.11, 0.25],
  [0.42, 0.25, 0.05],
]; // one colour to a district, on everything that can be painted
const TIN = [
  [0.4, 0.12, 0.09],
  [0.44, 0.36, 0.16],
  [0.16, 0.26, 0.32],
  [0.5, 0.49, 0.44],
  [0.18, 0.28, 0.16],
];
// what is still on the shelves: not much, and all of it the same
const stock = (v, y, d, w = 1.2, n = 5) => {
  const p = [],
    c = TIN[v % 5];
  for (let i = 0; i < n; i++)
    if ((v * 7 + i * 13 + ((y * 50) | 0)) % 11 < 4)
      p.push(box(-w / 2 + ((i + 0.5) * w) / n, y, d, (w / n) * 0.82, 0.15 + ((v + i) % 3) * 0.03, 0.15, M.plastic, c));
  return p;
};
const ITEMS = {
  // a till, its belt, and the lit box on a pole. It runs along x; you would stand on the +z side
  checkout(v) {
    const c = LIVERY[v % 4],
      shut = 1,
      p = [
        box(0, 0.08, 0, 2.3, 0.74, 0.6, M.metal, [0.5, 0.5, 0.47]),
        box(0, 0, 0, 2.2, 0.08, 0.5, M.plastic, DARK),
        box(0, 0.52, 0.304, 2.3, 0.16, 0.012, M.plastic, c),
        box(-0.42, 0.82, 0.06, 1.36, 0.022, 0.44, M.plastic, RUB),
        box(0.72, 0.82, 0, 0.8, 0.03, 0.6, M.metal, STEEL),
        box(0, 0.82, -0.29, 2.3, 0.05, 0.03, M.metal, STEEL),
        box(0, 0.82, 0.29, 2.3, 0.05, 0.03, M.metal, STEEL),
        box(0.42, 0.85, -0.16, 0.34, 0.1, 0.28, M.plastic, DARK),
        box(0.42, 0.95, -0.18, 0.03, 0.2, 0.03, M.plastic, DARK),
        box(0.42, 1.1, -0.17, 0.34, 0.24, 0.035, M.plastic, DARK, { yaw: 0.5 }),
        box(0.2, 0.85, 0.16, 0.11, 0.16, 0.07, M.plastic, DARK),
        cyl(1.02, 0.85, -0.22, 0.022, 1.36, M.metal, STEEL),
        box(1.02, 2.1, -0.22, 0.6, 0.26, 0.14, M.plastic, [0.3, 0.3, 0.29]),
        box(1.02, 2.14, -0.147, 0.56, 0.1, 0.006, M.sign, c, { sign: 24 }),
        box(1.02, 2.14, -0.293, 0.56, 0.1, 0.006, M.sign, c, { sign: 24, yaw: Math.PI }),
      ];
    if (shut) p.push(box(-0.86, 0.844, 0.06, 0.06, 0.16, 0.36, M.plastic, c));
    return p;
  },
  // the bar across a lane nobody is serving
  lanebar(v) {
    const c = LIVERY[v % 4];
    return [
      cyl(-0.52, 0, 0, 0.1, 0.03, M.metal, STEEL),
      cyl(0.52, 0, 0, 0.1, 0.03, M.metal, STEEL),
      cyl(-0.52, 0.03, 0, 0.022, 0.95, M.metal, STEEL),
      cyl(0.52, 0.03, 0, 0.022, 0.95, M.metal, STEEL),
      box(0, 0.84, 0, 1.04, 0.05, 0.03, M.plastic, c),
      box(0, 0.52, 0, 1.04, 0.05, 0.03, M.plastic, c),
      ghost(0, 0, 0, 1.04, 0.95, 0.08),
      box(0, 0.62, 0.022, 0.94, 0.165, 0.008, M.sign, c, { sign: 24 }),
      box(0, 0.62, -0.022, 0.94, 0.165, 0.008, M.sign, c, { sign: 24, yaw: Math.PI }),
    ];
  },
  aisle(v) {
    const c = LIVERY[v % 4];
    return [
      box(0, 0, 0, 1.7, 0.34, 0.05, M.plastic, c),
      box(0, 0.06, 0.028, 1.62, 0.21, 0.006, M.sign, c, { sign: 25 + ((v >> 2) % 2) }),
      box(0, 0.06, -0.028, 1.62, 0.21, 0.006, M.sign, c, { sign: 25 + ((v >> 2) % 2), yaw: Math.PI }),
      cyl(-0.7, 0.34, 0, 0.008, 0.62, M.metal, STEEL),
      cyl(0.7, 0.34, 0, 0.008, 0.62, M.metal, STEEL),
    ];
  },
  // an open cold cabinet, still running
  chiller(v) {
    const p = [
      box(0, 0, 0, 1.5, 0.3, 0.74, M.metal, [0.54, 0.54, 0.52]),
      box(0, 0.3, -0.34, 1.5, 1.74, 0.05, M.metal, [0.6, 0.61, 0.6]),
      box(0, 2.0, -0.05, 1.5, 0.16, 0.62, M.metal, [0.54, 0.54, 0.52]),
      box(0, 2.005, 0.262, 1.46, 0.13, 0.008, M.plastic, LIVERY[(v >> 3) % 4]),
      box(0, 1.985, 0.12, 1.36, 0.015, 0.04, M.led, [0.42, 0.5, 0.5]),
    ];
    for (const s of [-1, 1]) p.push(box(s * 0.735, 0.3, -0.05, 0.03, 1.7, 0.62, M.metal, WHITE));
    for (const [y, d] of [
      [0.32, 0.34],
      [0.74, 0.26],
      [1.14, 0.22],
      [1.54, 0.18],
    ]) {
      if (y > 0.4) p.push(box(0, y, -0.3 + d, 1.44, 0.02, d * 2, M.metal, [0.52, 0.53, 0.53]));
      p.push(...stock(v + ((y * 10) | 0), y + 0.02, -0.12, 1.38, 7));
    }
    return p;
  },
  cart(v) {
    const p = [],
      wire = (x, y, z, w, h, d) => p.push(box(x, y, z, w, h, d, M.metal, [0.5, 0.51, 0.51]));
    p.push(ghost(0, 0.12, 0, 0.52, 0.86, 0.8));
    for (const s of [-1, 1]) {
      for (const y of [0.5, 0.62, 0.74, 0.86]) wire(s * (0.21 + y * 0.05), y, 0, 0.01, 0.01, 0.74);
      for (let i = 0; i < 6; i++) wire(s * 0.24, 0.5, -0.36 + i * 0.145, 0.008, 0.37, 0.008);
      wire(s * 0.2, 0.15, 0.02, 0.024, 0.024, 0.72);
      wire(s * 0.2, 0.15, -0.3, 0.024, 0.36, 0.024);
      p.push(
        cyl(s * 0.2, 0.02, -0.32, 0.035, 0.1, M.plastic, DARK),
        cyl(s * 0.17, 0.02, 0.34, 0.035, 0.1, M.plastic, DARK),
      );
    }
    for (let i = 0; i < 6; i++) wire(-0.2 + i * 0.08, 0.5, 0, 0.007, 0.007, 0.74);
    for (const y of [0.5, 0.62, 0.74, 0.86]) {
      wire(0, y, 0.37, 0.46, 0.01, 0.01);
      wire(0, y, -0.37, 0.46, 0.01, 0.01);
    }
    p.push(box(0, 0.97, -0.44, 0.5, 0.032, 0.032, M.plastic, LIVERY[(v >> 3) % 4]));
    for (const s of [-1, 1]) wire(s * 0.24, 0.86, -0.41, 0.018, 0.13, 0.06);
    return p;
  },
  // a shopfront, down for the night
  shutter(v) {
    const c = LIVERY[(v >> 3) % 4],
      p = [
        box(0, 0, 0.02, 2.5, 2.16, 0.04, M.metal, [0.4, 0.405, 0.4]),
        box(0, 2.16, 0.07, 2.7, 0.42, 0.14, M.plastic, c),
        box(0, 2.21, 0.143, 2.5, 0.31, 0.006, M.sign, c, { sign: [28, 29, 31, 27][v % 4] }),
      ];
    for (const s of [-1, 1]) p.push(box(s * 1.3, 0, 0.05, 0.1, 2.16, 0.1, M.metal, STEEL));
    for (let y = 0.1; y < 2.1; y += 0.095) p.push(box(0, y, 0.046, 2.5, 0.058, 0.018, M.metal, [0.47, 0.475, 0.465]));
    p.push(box(0, 0.02, 0.06, 2.5, 0.07, 0.03, M.metal, STEEL), box(0.0, 0.1, 0.075, 0.22, 0.03, 0.02, M.metal, DARK));
    return p;
  },
  pump(v) {
    const c = LIVERY[(v >> 3) % 4],
      p = [
        box(0, 0, 0, 0.74, 0.1, 0.46, M.metal, DARK),
        box(0, 0.1, 0, 0.7, 1.02, 0.42, M.metal, WHITE),
        box(0, 1.12, 0, 0.74, 0.46, 0.46, M.plastic, c),
        box(0, 1.58, 0, 0.78, 0.05, 0.5, M.metal, STEEL),
      ];
    for (const s of [-1, 1]) {
      const y = s > 0 ? 0 : Math.PI;
      p.push(
        box(0, 1.2, s * 0.233, 0.5, 0.26, 0.008, M.screen, [0.03, 0.045, 0.04], { yaw: y }),
        box(0, 0.84, s * 0.213, 0.56, 0.07, 0.006, M.sign, c, { sign: 30, yaw: y }),
      );
      for (const x of [-0.16, 0.16])
        p.push(
          box(x, 0.46, s * 0.225, 0.13, 0.26, 0.05, M.plastic, DARK),
          box(x, 0.6, s * 0.27, 0.035, 0.17, 0.05, M.plastic, x < 0 ? [0.1, 0.28, 0.13] : DARK),
          tube(
            [
              [x, 0.5, s * 0.26],
              [x + 0.05 * s, 0.2, s * 0.33],
              [x + 0.2 * s, 0.07, s * 0.3],
              [x * 2.4, 0.22, s * 0.25],
              [x * 2.4, 1.1, s * 0.22],
            ],
            0.013,
            M.plastic,
            DARK,
            6,
          ),
        );
    }
    return p;
  },
  island(v) {
    const p = [box(0, 0, 0, 4.4, 0.15, 1.0, M.concrete, KERB)];
    for (const s of [-1, 1])
      p.push(
        cyl(s * 2.02, 0.15, 0, 0.075, 0.86, M.metal, LIVERY[(v >> 3) % 4]),
        cyl(s * 2.02, 0.72, 0, 0.079, 0.1, M.plastic, WHITE),
      );
    return p;
  },
  // the roof a petrol station has. Under another roof
  canopy(v) {
    const c = LIVERY[(v >> 3) % 4],
      p = [box(0, 3.05, 0, 6.6, 0.44, 4.6, M.metal, [0.6, 0.6, 0.58])];
    for (const s of [-1, 1]) {
      p.push(
        box(s * 1.35, 0.15, 0, 0.22, 2.9, 0.22, M.metal, [0.55, 0.55, 0.53]),
        box(0, 3.03, s * 2.31, 6.66, 0.48, 0.03, M.plastic, c),
        box(s * 3.31, 3.03, 0, 0.03, 0.48, 4.62, M.plastic, c),
        box(s * 1.2, 3.12, s * 2.328, 2.3, 0.29, 0.006, M.sign, c, { sign: 31, yaw: s > 0 ? 0 : Math.PI }),
        box(s * 2.2, 3.04, 0, 0.5, 0.012, 0.5, M.led, [0.75, 0.82, 0.78]),
      );
    }
    return p;
  },
  post(v) {
    return [
      cyl(0, 0, 0, 0.06, 0.92, M.metal, DARK),
      cyl(0, 0.92, 0, 0.085, 0.2, v ? M.led : M.plastic, v ? [0.95, 0.72, 0.44] : WHITE),
      cyl(0, 1.12, 0, 0.1, 0.03, M.metal, DARK),
    ];
  },
  totem(v) {
    const c = LIVERY[(v >> 3) % 4],
      p = [
        box(0, 0, 0, 1.3, 0.12, 0.5, M.concrete, KERB),
        box(0, 0.12, 0, 1.2, 2.75, 0.22, M.metal, [0.56, 0.56, 0.54]),
        box(0, 2.28, 0, 1.24, 0.55, 0.25, M.plastic, c),
      ];
    for (const s of [-1, 1]) {
      const y = s > 0 ? 0 : Math.PI;
      for (let i = 0; i < 4; i++)
        p.push(
          box(0, 0.95 + i * 0.3, s * 0.114, 1.08, 0.135, 0.006, M.sign, [0.06, 0.06, 0.065], { sign: 30, yaw: y }),
        );
      p.push(box(0, 2.48, s * 0.129, 1.16, 0.145, 0.006, M.sign, c, { sign: 31, yaw: y }));
    }
    return p;
  },
};
{
  const bare = PROPS.gondola;
  ITEMS.gondola = v => {
    const p = bare(v),
      c = LIVERY[(v >> 3) % 4];
    p.push(box(0, 1.5, 0, 1.28, 0.07, 0.06, M.plastic, c));
    for (const s of [-1, 1])
      for (const [y, d] of [
        [0.14, 0.22],
        [0.522, 0.19],
        [0.902, 0.17],
        [1.262, 0.15],
      ])
        p.push(...stock(v + (s > 0 ? 3 : 0) + ((y * 9) | 0), y, s * d));
    return p;
  };
}
Object.assign(PROPS, ITEMS);
Object.assign(FOOT, { chiller: [1.54, 0.78], cart: [0.56, 0.9], totem: [1.3, 0.5] });

import { TUNE } from './gen.js';
import { trade } from './mall-fronts.js';
export const shopKind = R => {
  const q = rng(hash(R.rs, 931));
  if (R.area < 210) {
    if (R.role === 'shop' || R.role === 'anchor')
      return R.area > 105 && q.p(0.5)
        ? q.p(0.3)
          ? 'fuel'
          : 'mart'
        : q.w({ clothes: 4, cafe: 3, shoes: 2, store: 3.5 });
    return 'arcade';
  }
  return R.area > 105 && R.wid > 8 ? (q.p(0.3) ? 'fuel' : 'mart') : R.area > 34 && q.p(0.42) ? 'arcade' : 'store';
};
export function shop(R, T, D) {
  insideOf = T.inside;
  const { add, free, wall, hang, H, kept, inside, ceil, mess } = T,
    [a, b, c, e] = T.ext,
    r = rng(hash(R.rs, 932)),
    th = Math.atan2(R.ux, R.uz),
    kind = shopKind(R),
    liv = D % 4,
    V = () => liv * 8 + r.i(0, 7) + 32 * r.i(0, 2),
    V4 = () => liv + 4 * r.i(0, 20);
  const at = (s, t) => [s * R.ux - t * R.uz, s * R.uz + t * R.ux];
  // room for a whole box, not just for its middle
  const fits = (x, z, yaw, hw, hd, m = 0.12) => {
    const cu = Math.cos(yaw),
      su = Math.sin(yaw),
      y0 = H(x, z),
      nu = Math.max(1, Math.ceil(hw / 0.45)),
      nv = Math.max(1, Math.ceil(hd / 0.45));
    for (let i = -nu; i <= nu; i++)
      for (let j = -nv; j <= nv; j++) {
        const u = (i / nu) * hw,
          w = (j / nv) * hd,
          X = x + cu * u + su * w,
          Z = z - su * u + cu * w;
        if (!free(X, Z, m) || Math.abs(H(X, Z) - y0) > 0.04) return false;
      }
    return true;
  };
  const gondolas = (s0, s1, max, gap, keepP, from = 1) => {
    const rows = [],
      w2 = (c + e) / 2,
      ny = Math.max(0, Math.floor((e - c - 2.2) / gap)),
      run = Math.max(6.5, (max / (ny + 1)) * 1.45);
    if (s1 - s0 > run) from > 0 ? (s1 = s0 + run) : (s0 = s1 - run);
    let n = 0;
    for (let i = 0; i <= ny; i++) {
      const t = w2 + (i - ny / 2) * gap;
      let k = 0;
      for (let s = s0 + 0.8; s < s1 - 0.7 && n < max; s += 1.29) {
        if (++k % 7 === 0) {
          s += 0.9;
          continue;
        }
        const [x, z] = at(s, t);
        if (
          !r.p(keepP - mess * 0.35) ||
          !inside(R, x, z, 1) ||
          !free(x, z, 0.4) ||
          Math.abs(H(x + 0.6, z) - H(x - 0.6, z)) + Math.abs(H(x, z + 0.6) - H(x, z - 0.6)) > 0.08
        )
          continue;
        add('gondola', x, z, th + Math.PI / 2 + (r.p(mess * 0.3) ? r.r(-0.5, 0.5) : 0), { rad: 0.62, v: V() });
        n++;
      }
      rows.push(t);
    }
    return rows;
  };
  const carts = n => {
    for (let t = 0; t < 30 && n > 0; t++) {
      const [x, z] = at(r.r(a + 1, b - 1), r.r(c + 1, e - 1));
      if (free(x, z, 0.55)) {
        add('cart', x, z, r() * 6.28, { rad: 0.5, v: V() });
        n--;
      }
    }
  };
  R.sort = kind;
  if (kind === 'clothes' || kind === 'cafe' || kind === 'shoes') {
    trade(R, kind, r, T, at, T.ext, th);
    wall('counter', 1);
    if (kind === 'cafe') wall('chiller', 1, { v: V() });
  } else if (kind === 'fuel') {
    const n = Math.max(1, Math.min(3, Math.round((b - a) / 12)));
    let done = 0;
    for (let i = 0; i < n * 5 && done < n; i++) {
      const s = a + ((b - a) * ((i % n) + 0.5)) / n + (i >= n ? r.r(-2.5, 2.5) : 0),
        t = (c + e) / 2 + (i >= n ? r.r(-2, 2) : 0),
        [x, z] = at(s, t),
        yaw = th + Math.PI / 2;
      if (!fits(x, z, yaw, 2.25, 0.55)) continue;
      const y = H(x, z),
        v = V(),
        roof =
          [-1, 1].every(p =>
            [-1, 1].every(q => {
              const X = x + Math.cos(yaw) * 3.4 * p + Math.sin(yaw) * 2.4 * q,
                Z = z - Math.sin(yaw) * 3.4 * p + Math.cos(yaw) * 2.4 * q;
              return (
                inside(R, X, Z, 0.15) && ceil(X, Z) - y > 3.75 && !R.foot.some(f => Math.hypot(f.x - X, f.z - Z) < 2.6)
              );
            }),
          ) && !R.half;
      add('island', x, z, yaw, { rad: 2.2, v });
      for (const q of [-0.72, 0.72])
        add('pump', x + Math.cos(yaw) * q, z - Math.sin(yaw) * q, yaw, { rad: 0.5, v, y: y + 0.15 });
      done++;
      if (roof) {
        add('canopy', x, z, yaw, { rad: 1, v });
        if (R.mode !== 'off')
          for (const q of [-2.2, 2.2])
            R.lights.push({
              x: x + Math.cos(yaw) * q,
              z: z - Math.sin(yaw) * q,
              y: y + 2.9,
              pt: 1,
              ux: 1,
              uz: 0,
              hl: 0.16,
              hw: 0.16,
              v: 1,
              L: [13, 14.5, 13.5],
            });
      }
    }
    wall('totem', 1, { v: V() });
    wall('chiller', r.i(1, 3), { v: V() });
    wall('counter', 1);
    for (let i = 0; i < 2; i++) hang('shutter', 0, 2.7, { v: V() });
    carts(r.i(0, 2));
  } else if (kind === 'mart') {
    // the tills go by the way in
    const near = q => R.opens.filter(o => o.pass && Math.abs(o.x * R.ux + o.z * R.uz - q) < 7).length,
      front = near(a) >= near(b) ? 1 : -1,
      s0 = front > 0 ? a : b,
      lane = s0 + front * 4.6;
    let k = 0,
      last = null;
    for (let t = c + 2.2; t < e - 2.6; t += 2.15) {
      const [x, z] = at(lane, t),
        yaw = th + Math.PI / 2 + (front > 0 ? 0 : Math.PI);
      if (!fits(x, z, yaw, 1.15, 0.32)) {
        last = null;
        continue;
      }
      add('checkout', x, z, yaw, { rad: 1.0, v: V4() });
      if (last !== null && k % 4 !== 3) {
        const [X, Z] = at(lane + front * 0.55, (last + t) / 2);
        add('lanebar', X, Z, th, { rad: 0.5, v: V4() });
      }
      last = t;
      k++;
    }
    const lo = front > 0 ? lane + 2.6 : a,
      hi = front > 0 ? b : lane - 2.6,
      rows = gondolas(lo, hi, 76, 2.75, 0.95, front);
    for (let i = 0; i + 1 < rows.length; i++) {
      const [x, z] = at(front > 0 ? lo + 2 : hi - 2, (rows[i] + rows[i + 1]) / 2),
        y = ceil(x, z);
      if (
        y - H(x, z) > 3.4 &&
        inside(R, x, z, 1) &&
        !R.lights.some(l => Math.hypot(l.x - x, l.z - z) < 1.3) &&
        !R.foot.some(f => Math.hypot(f.x - x, f.z - z) < 3)
      )
        add('aisle', x, z, th, { y: y - 0.96, hang: 1, both: 1, rad: 0.01, v: V4() });
    }
    wall('chiller', r.i(2, 6), { v: V() });
    {
      const [x, z] = at(s0 + front * 1.5, r.r(c + 2, e - 3));
      for (let i = 0; i < 4; i++) {
        const X = x - R.uz * i * 0.3,
          Z = z + R.ux * i * 0.3;
        if (inside(R, X, Z, 0.6) && (i || free(X, Z, 0.7)))
          add('cart', X, Z, Math.atan2(-R.uz, R.ux), { rad: 0.5, v: V() });
        else break;
      }
    }
    carts(r.i(1, 3));
  } else if (kind === 'arcade') {
    wall('chiller', r.i(0, 1), { v: V() });
    for (let i = 0; i < 2; i++) {
      const [x, z] = at(a + ((b - a) * (i + 0.5)) / 2, (c + e) / 2);
      if (fits(x, z, th + Math.PI / 2, 0.9, 0.25)) add('bench', x, z, th + Math.PI / 2, { rad: 0.9 });
    }
    wall('plant', r.i(1, 3));
    carts(r.i(0, 1));
  } else {
    gondolas(a + 0.4, b - 0.4, 20, 2.7, 0.9);
    wall('counter', r.i(0, 1));
    wall('chiller', r.i(1, 3), { v: V() });
    if (r.p(0.4)) hang('shutter', 0, 2.7, { v: V() });
    carts(r.i(0, 2));
  }
  // every door has to lead to every other one. If the shelving is in the way, some of it was never put up
  for (let g = 0; g < 12; g++) {
    const cut = blocked(R, H);
    if (!cut) break;
    let bi = -1,
      bd = 1e9;
    R.props.forEach((p, i) => {
      if (
        !['gondola', 'checkout', 'lanebar', 'cart', 'chiller', 'counter', 'totem', 'plant', 'bench', 'stool'].includes(
          p.k,
        ) &&
        !(p.k === 'struct' && !p.hang && p.rad > 0.3)
      )
        return;
      const d = Math.hypot(p.x - cut[0], p.z - cut[1]);
      if (d < bd) {
        bd = d;
        bi = i;
      }
    });
    if (bi < 0) break;
    R.props.splice(bi, 1);
  }
  if (r.p(0.3) && R.h > 2.8) hang('neon', 1.9, 2.5, { v: 16 + r.i(0, 3) });
}
// Paint the furniture on squared paper and walk it. Gives back somewhere between a door you can reach and one you cannot
const SIZE = {
  gondola: [0.64, 0.42],
  checkout: [1.15, 0.32],
  lanebar: [0.62, 0.1],
  cart: [0.3, 0.46],
  island: [2.2, 0.5],
  totem: [0.65, 0.25],
  bench: [0.9, 0.21],
};
function blocked(R, H) {
  const ds = R.opens.filter(o => o.pass && !o.ladder);
  if (ds.length < 2 || R.foot.length) return null;
  const q = 0.25,
    nx = Math.ceil((R.x1 - R.x0) / q) + 1,
    nz = Math.ceil((R.z1 - R.z0) / q) + 1,
    g = new Uint8Array(nx * nz),
    pad = 0.26;
  for (let b = 0; b < nz; b++)
    for (let a = 0; a < nx; a++) if (insideOf(R, R.x0 + a * q, R.z0 + b * q, 0.24)) g[b * nx + a] = 1;
  for (const p of R.props) {
    if (p.hang || p.top || p.k === 'pump' || p.k === 'canopy') continue;
    const f = SIZE[p.k] || (FOOT[p.k] ? [FOOT[p.k][0] / 2, FOOT[p.k][1] / 2] : [p.rad || 0.3, p.rad || 0.3]),
      hw = f[0] * p.s + pad,
      hd = f[1] * p.s + pad,
      c = Math.cos(p.yaw),
      s = Math.sin(p.yaw),
      m = Math.hypot(hw, hd);
    for (let b = Math.max(0, Math.floor((p.z - m - R.z0) / q)); b < Math.min(nz, (p.z + m - R.z0) / q + 1); b++)
      for (let a = Math.max(0, Math.floor((p.x - m - R.x0) / q)); a < Math.min(nx, (p.x + m - R.x0) / q + 1); a++) {
        const dx = R.x0 + a * q - p.x,
          dz = R.z0 + b * q - p.z;
        if (Math.abs(dx * c - dz * s) < hw && Math.abs(dx * s + dz * c) < hd) g[b * nx + a] = 0;
      }
  }
  const near = o => {
    let k = -1,
      m = 1.2;
    const a0 = Math.round((o.x - R.x0) / q),
      b0 = Math.round((o.z - R.z0) / q);
    for (let b = b0 - 5; b <= b0 + 5; b++)
      for (let a = a0 - 5; a <= a0 + 5; a++)
        if (a >= 0 && b >= 0 && a < nx && b < nz && g[b * nx + a]) {
          const d = Math.hypot(a - a0, b - b0) * q;
          if (d < m) {
            m = d;
            k = b * nx + a;
          }
        }
    return k;
  };
  const S = ds.map(near),
    i0 = S.findIndex(v => v >= 0);
  if (i0 < 0) return null;
  const Q = [S[i0]];
  g[S[i0]] = 2;
  while (Q.length) {
    const k = Q.pop(),
      a = k % nx;
    for (const e of [a ? k - 1 : -1, a < nx - 1 ? k + 1 : -1, k - nx, k + nx])
      if (g[e] === 1) {
        g[e] = 2;
        Q.push(e);
      }
  }
  for (let i = 0; i < S.length; i++) if (S[i] >= 0 && g[S[i]] !== 2) return [ds[i].x, ds[i].z];
  return null;
}
