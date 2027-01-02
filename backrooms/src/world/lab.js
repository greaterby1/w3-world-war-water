// Before the first pioneer goes through: a laboratory a long way underground, and on the other side a white corridor with a steel door at
// the end of it. And what the people at the camp carry out, later, into rooms somebody has said are fit to live in.
import { PROPS, FOOT, M, box, cyl, tube, ghost } from './props.js';
import { rng, hash } from '../core/rng.js';
const DARK = [0.05, 0.05, 0.055],
  STEEL = [0.42, 0.43, 0.44],
  GREY = [0.3, 0.32, 0.32],
  WARN = [0.62, 0.44, 0.05],
  OLIVE = [0.17, 0.185, 0.12],
  RED = [0.4, 0.045, 0.035];
export const LABW = 16.5,
  LABD = 11.5,
  LABY = -60;
Object.assign(PROPS, {
  bulkhead() {
    const p = [
      box(0, 0, 0.02, 2.5, 2.72, 0.1, M.metal, [0.22, 0.23, 0.235]),
      box(0, 0.04, 0.08, 1.9, 2.42, 0.1, M.metal, [0.36, 0.375, 0.375]),
    ];
    for (const y of [0.35, 1.2, 2.05]) p.push(box(0, y, 0.15, 1.84, 0.1, 0.05, M.metal, [0.27, 0.28, 0.28]));
    for (const s of [-1, 1]) for (const y of [0.5, 1.3, 2.1]) p.push(cyl(s * 1.06, y, 0.12, 0.07, 0.22, M.metal, DARK));
    p.push(
      tube(
        [
          [-0.26, 1.16, 0.26],
          [0, 1.42, 0.26],
          [0.26, 1.16, 0.26],
          [0, 0.9, 0.26],
          [-0.26, 1.16, 0.26],
        ],
        0.022,
        M.metal,
        RED,
        8,
      ),
      box(-0.24, 1.145, 0.245, 0.48, 0.03, 0.03, M.metal, RED),
      box(0, 2.76, 0.06, 0.3, 0.14, 0.12, M.metal, DARK),
      box(0, 2.78, 0.125, 0.22, 0.09, 0.01, M.glow, [0.9, 0.1, 0.06]),
    );
    return p;
  },
  briefing() {
    const p = [box(0, 0, 0.03, 3.5, 1.98, 0.06, M.metal, [0.13, 0.135, 0.14])];
    for (const s of [-1, 1]) p.push(box(s * 1.5, 1.98, 0.05, 0.05, 0.22, 0.05, M.metal, DARK));
    return p;
  },
  stripe(v) {
    return [box(0, 0, 0, 3.6, 0.004, 0.16, M.plastic, WARN)];
  },
  // not `rail`: that is the handrail along a wall, and the last one of a name wins
  guard() {
    const p = [ghost(0, 0, 0, 1.5, 1.0, 0.1)];
    for (const s of [-1, 1])
      p.push(
        tube(
          [
            [s * 0.72, 0, 0],
            [s * 0.72, 1.0, 0],
          ],
          0.02,
          M.metal,
          WARN,
          6,
        ),
        box(s * 0.72, 0, 0, 0.14, 0.02, 0.14, M.metal, DARK),
      );
    for (const y of [0.52, 0.99])
      p.push(
        tube(
          [
            [-0.72, y, 0],
            [0.72, y, 0],
          ],
          0.017,
          M.metal,
          WARN,
          6,
        ),
      );
    return p;
  },
  guns(v) {
    const p = [
      box(0, 0.0, 0, 1.3, 0.16, 0.34, M.metal, GREY),
      box(0, 0.16, -0.13, 1.3, 1.24, 0.04, M.metal, [0.24, 0.255, 0.25]),
      box(0, 1.02, -0.08, 1.3, 0.05, 0.08, M.metal, DARK),
    ];
    for (let i = 0; i < 6; i++) {
      if (i === 2 + (v % 3)) continue;
      const x = -0.52 + i * 0.208;
      p.push(
        box(x, 0.18, -0.02, 0.036, 0.3, 0.1, M.plastic, DARK),
        box(x, 0.46, -0.03, 0.032, 0.34, 0.065, M.metal, [0.09, 0.09, 0.095]),
        box(x, 0.56, 0.03, 0.024, 0.06, 0.12, M.plastic, DARK),
        box(x, 0.8, -0.035, 0.034, 0.22, 0.045, M.plastic, DARK),
        cyl(x, 1.02, -0.035, 0.009, 0.2, M.metal, DARK),
      );
    }
    return p;
  },
  cot(v) {
    const p = [ghost(0, 0, 0, 0.74, 0.5, 1.92)],
      C = [OLIVE, [0.2, 0.22, 0.24], [0.24, 0.2, 0.14]][v % 3];
    for (const x of [-0.34, 0.34])
      p.push(
        tube(
          [
            [x, 0.36, -0.94],
            [x, 0.36, 0.94],
          ],
          0.014,
          M.metal,
          STEEL,
          6,
        ),
      );
    for (const z of [-0.72, 0, 0.72])
      p.push(
        tube(
          [
            [-0.34, 0, z - 0.1],
            [0.34, 0.36, z + 0.1],
          ],
          0.011,
          M.metal,
          STEEL,
          5,
        ),
        tube(
          [
            [0.34, 0, z - 0.1],
            [-0.34, 0.36, z + 0.1],
          ],
          0.011,
          M.metal,
          STEEL,
          5,
        ),
      );
    p.push(
      box(0, 0.352, 0, 0.66, 0.022, 1.86, M.fabric, [0.27, 0.27, 0.21]),
      box(0, 0.374, 0.24, 0.7, 0.055, 1.3, M.fabric, C),
      box(0, 0.374, -0.7, 0.46, 0.09, 0.3, M.fabric, [0.6, 0.59, 0.55]),
    );
    if (v & 1)
      p.push(
        box(
          0,
          0.428,
          0.74,
          0.6,
          0.07,
          0.28,
          M.fabric,
          C.map(q => q * 1.25),
        ),
      );
    return p;
  },
  crate(v) {
    const c = [OLIVE, [0.25, 0.25, 0.245], [0.36, 0.3, 0.2]][v % 3],
      p = [
        box(0, 0, 0, 0.86, 0.44, 0.52, M.plastic, c),
        box(
          0,
          0.44,
          0,
          0.88,
          0.05,
          0.54,
          M.plastic,
          c.map(q => q * 0.8),
        ),
      ];
    for (const s of [-1, 1])
      p.push(
        box(s * 0.28, 0.36, 0.268, 0.06, 0.1, 0.02, M.metal, STEEL),
        box(s * 0.435, 0.24, 0, 0.02, 0.04, 0.18, M.metal, DARK),
      );
    return p;
  },
  pipes(v) {
    const p = [];
    for (let i = 0; i < 4; i++)
      p.push(
        tube(
          [
            [-3, -0.16 - (i % 2) * 0.05, (i - 1.5) * 0.17],
            [3, -0.16 - (i % 2) * 0.05, (i - 1.5) * 0.17],
          ],
          [0.055, 0.034, 0.046, 0.026][i],
          M.metal,
          [GREY, STEEL, RED, STEEL][i],
          8,
        ),
      );
    for (const x of [-2, 0, 2])
      p.push(
        box(x, -0.26, 0, 0.04, 0.03, 0.8, M.metal, DARK),
        box(x, -0.26, 0.39, 0.02, 0.26, 0.02, M.metal, DARK),
        box(x, -0.26, -0.39, 0.02, 0.26, 0.02, M.metal, DARK),
      );
    return p;
  },
});
Object.assign(FOOT, { cot: [0.74, 1.92], crate: [0.88, 0.54], guns: [1.3, 0.34], shop: [2.44, 0.5] });
const lamp = (x, z, y, ux, uz, hl, hw, L, v = 1) => ({ x, z, y, ux, uz, hl, hw, v, L });
const plain = (R, wm, wall, fm, fc, cc) => {
  R.props = [];
  R.lights = [];
  R.wrong = '';
  R.flick = false;
  R.shut = false;
  R.sup = null;
  R.mode = 'on';
  R.wm = wm;
  R.wall = wall;
  R.fm = fm;
  R.fc = fc;
  R.cm = M.plaster;
  R.cc = cc;
  R.leak = R.fluid = R.old = null;
  R.nest = R.lost = R.figure = false;
};
const work = (R, p) => {
  const nx = Math.sin(p.yaw),
    nz = Math.cos(p.yaw),
    d = { console: 0.92, rack: 0.74, probe: 0.72 }[p.k];
  return {
    x: p.x + nx * d,
    z: p.z + nz * d,
    lx: p.x,
    lz: p.z,
    ly: p.y + { console: 1.0, rack: 1.35, probe: 1.25 }[p.k],
    yaw: Math.atan2(-nx, -nz),
    k: p.k,
  };
};

export function lab(R) {
  // x runs from the sealed door to the frame
  plain(R, M.board, [0.5, 0.515, 0.505], M.concrete, [0.3, 0.305, 0.3], [0.34, 0.345, 0.34]);
  R.cx = R.cz = 0;
  R.c0 = R.lo + R.h;
  const y = R.lo,
    X = q => R.x + q,
    Z = q => R.z + q,
    W = (R.x1 - R.x0) / 2,
    D = (R.z1 - R.z0) / 2,
    E = -Math.PI / 2,
    put = (k, x, z, yaw, o = {}) => {
      const p = { k, x: X(x), z: Z(z), y, yaw, s: 1, v: 0, rad: 0.6, ...o };
      R.props.push(p);
      return p;
    };
  for (const x of [-5.6, -1.6, 2.4])
    for (const z of [-2.5, 2.5]) R.lights.push(lamp(X(x), Z(z), y + R.h - 0.02, 1, 0, 1.0, 0.12, [19, 21, 21]));
  R.lights.push(lamp(X(6.0), Z(0), y + R.h - 0.02, 0, 1, 1.3, 0.12, [17, 20.5, 21]));
  put('gate', W - 0.62, 0, E);
  R.gate = { x: X(W - 0.62), z: Z(0), y, nx: -1, nz: 0, yaw: E };
  R.gauge = { x: X(W - 0.3), z: Z(0), y: y + 2.98, yaw: E };
  R.board = put('briefing', -3.4, -D, 0, { y: y + 0.74, hang: 1 });
  put('bulkhead', -W, 0, Math.PI / 2, { hang: 1, rad: 0 });
  put('stripe', 4.4, 0, E, { hang: 1, rad: 0, y: y + 0.001 });
  put('stripe', 4.7, 0, E, { hang: 1, rad: 0, y: y + 0.001 });
  put('guard', 5.4, -2.75, E);
  put('guard', 5.4, 2.75, E);
  const S = [
    put('console', 0.6, D - 0.46, Math.PI, { v: 1 }),
    put('console', 2.3, D - 0.46, Math.PI, { v: 2 }),
    put('rack', 4.0, D - 0.36, Math.PI, { v: 1 }),
    put('rack', 4.7, D - 0.36, Math.PI, { v: 3 }),
    put('console', 1.6, -D + 0.46, 0, { v: 4 }),
    put('rack', 3.1, -D + 0.36, 0, { v: 2 }),
    put('rack', 3.8, -D + 0.36, 0, { v: 5 }),
    put('probe', 3.3, 2.1, -1.9, { rad: 0.45 }),
  ];
  put('guns', -5.6, D - 0.25, Math.PI, { v: 1 });
  put('locker', -4.2, D - 0.36, Math.PI, { v: 0 });
  put('locker', -3.2, D - 0.36, Math.PI, { v: 2 });
  put('cases', -1.9, D - 0.4, Math.PI, { v: 1 });
  put('crate', -7.2, -D + 0.5, 0.1, { v: 0 });
  put('crate', -7.25, -D + 1.2, -0.12, { v: 1 });
  put('crate', -7.2, -D + 0.55, 0.3, { v: 2, y: y + 0.49, hang: 1 });
  for (const z of [-3.9, 3.9])
    (put('pipes', -3, z, 0, { y: y + R.h, hang: 1, rad: 0 }), put('pipes', 3, z, 0, { y: y + R.h, hang: 1, rad: 0 }));
  for (const x of [-7.4, 7.4]) put('conduit', x, -D, 0, { y, hang: 1, rad: 0 });
  R.stations = S.map(p => work(R, p));
  R.start = { x: X(-6.4), z: Z(0), yaw: E };
  R.guards = [
    [5.1, -3.75, E - 0.5],
    [5.1, 3.75, E + 0.5],
    [-6.9, 2.6, 2.2],
  ].map(([x, z, yaw]) => ({ x: X(x), z: Z(z), yaw }));
}

export function way(R, o) {
  // o: the steel door. You arrive at the other end
  plain(R, M.paint, [0.8, 0.81, 0.81], M.lino, [0.7, 0.71, 0.71], [0.88, 0.88, 0.88]);
  const e = R.edges.find(q => q.opens.some(k => k.o === o)),
    H = R.lo,
    nx = -e.nx,
    nz = -e.nz,
    L = Math.min(
      ...R.edges
        .filter(q => q !== e && Math.abs(q.nx * e.nx + q.nz * e.nz) > 0.9)
        .map(q => Math.abs((o.x - q.ax) * q.nx + (o.z - q.az) * q.nz)),
    );
  const x = o.x + e.nx * (L - 0.5),
    z = o.z + e.nz * (L - 0.5),
    yaw = Math.atan2(nx, nz);
  R.props.push({ k: 'gate', x, z, y: H, yaw, s: 1, v: 0, rad: 1.5 });
  R.gate = { x, z, y: H, nx, nz, yaw };
  R.steel = o;
  for (let d = 1.0; d < L - 0.4; d += 1.45)
    R.lights.push(lamp(o.x + e.nx * d, o.z + e.nz * d, H + R.h - 0.02, e.ux, e.uz, 0.95, 0.16, [5.2, 5.7, 5.85]));
}

// what gets carried out to a room somebody has marked fit. n: how many times they have been
export function furnish(R, n, inside, floorY) {
  R.props = R.props.filter(p => !p.hm);
  for (const k of ['lights', 'L0', 'sup']) if (R[k]) R[k] = R[k].filter(l => !l.hm);
  if (!n || R.camp) return;
  const r = rng(hash(R.rs, 1201));
  const spot = (rad, edge) => {
    for (let t = 0; t < 60; t++) {
      let x,
        z,
        yaw = r() * 6.28;
      if (edge) {
        const e = r.pick(R.edges),
          s = r.r(0.5, Math.max(0.6, e.len - 0.5));
        x = e.ax + e.ux * s + e.nx * edge;
        z = e.az + e.uz * s + e.nz * edge;
        yaw = Math.atan2(e.nx, e.nz);
        if (e.opens.some(q => s + 0.8 > q.s0 && s - 0.8 < q.s1)) continue;
      } else {
        x = r.r(R.x0, R.x1);
        z = r.r(R.z0, R.z1);
      }
      if (
        !inside(R, x, z, Math.min(rad, edge || rad) - 0.04) ||
        R.props.some(p => !p.hang && Math.hypot(p.x - x, p.z - z) < rad + (p.rad || 0.5)) ||
        R.props.some(p => p.k === 'struct' && p.parts.some(q => q.w && Math.hypot(p.x - x, p.z - z) < 1.6)) ||
        R.foot.some(f => Math.hypot(f.x - x, f.z - z) < Math.hypot(f.hx, f.hz) + rad) ||
        R.opens.some(o => o.pass && Math.hypot(o.x - x, o.z - z) < o.hw + rad + 0.75) ||
        Math.abs(floorY(R, x + 0.4, z) - floorY(R, x - 0.4, z)) +
          Math.abs(floorY(R, x, z + 0.8) - floorY(R, x, z - 0.8)) >
          0.1
      )
        continue;
      return { x, z, yaw };
    }
    return null;
  };
  const add = (k, q, rad) => {
      if (q) R.props.push({ k, x: q.x, z: q.z, y: floorY(R, q.x, q.z), yaw: q.yaw, s: 1, v: r.i(0, 97), rad, hm: 1 });
      return q;
    },
    light = () => {
      const q = spot(0.36);
      if (!q) return;
      q.yaw = Math.atan2(R.x - q.x, R.z - q.z);
      add('worklamp', q, 0.35);
      const l = {
        x: q.x + Math.sin(q.yaw) * 0.16,
        z: q.z + Math.cos(q.yaw) * 0.16,
        y: floorY(R, q.x, q.z) + 1.74,
        pt: 1,
        ux: 1,
        uz: 0,
        hl: 0.14,
        hw: 0.14,
        v: 1,
        L: [21, 18, 13],
        hm: 1,
      };
      for (const k of ['lights', 'L0']) if (R[k] && !R[k].includes(l)) R[k].push(l);
    };
  light();
  const beds = Math.min(1 + n, 1 + Math.floor(R.area / 13));
  for (let i = 0; i < beds; i++) add('cot', spot(0.98, 0.99), 0.98);
  if (n > 1) {
    add('crate', spot(0.5, 0.3), 0.5);
    if (R.area > 30) light();
  }
}
