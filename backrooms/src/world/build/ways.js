// The shapes a way between two floors can have: what it stands on, what it needs cut out of the floor above, and every step and rail of it.
// Nothing here knows about rooms. All of it is in the way's own measure: x is the way you set off, z is to the right of that, heights are from the lower floor.
// m is 1, or -1 for the same thing seen in a mirror.
const TAU = Math.PI * 2,
  CUT = 0.42, // how far up a straight one the hole in the floor above begins
  POST = 0.05;
export const CLEAR = 0.75; // floor you need at either end of it, to get on and off

// box: [x0, x1, z0, z1]
const flip = (b, m) => (m > 0 ? b : [b[0], b[1], -b[3], -b[2]]);
// a run of treads from x, z in the direction yaw (0 along x, 1 along z, 2 back along x, 3 back along z)
const DIR = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
];
function treads(W, x, z, q, n, tr, wide, rs, from) {
  const [a, b] = DIR[q];
  for (let i = 0; i < n; i++)
    W.steps.push({
      x: x + a * (i + 0.5) * tr,
      z: z + b * (i + 0.5) * tr,
      w: a ? tr : wide,
      d: a ? wide : tr,
      y: from + (i + 1) * rs,
      h: rs,
    });
}
const blank = (shape, hole) => ({
  shape,
  hole,
  steps: [],
  rails: [],
  strings: [],
  slopes: [],
  posts: [],
  guard: [],
  way: [],
});

function straight(H, run, w, ramp) {
  const cut = run * CUT,
    W = blank(ramp ? 'ramp' : 'straight', [cut, run, -w - 0.04, w + 0.04]),
    n = Math.round(H / 0.19),
    rs = H / n;
  W.body = [0, run, -w, w];
  W.cut = cut;
  W.run = run;
  if (ramp) W.slopes.push({ x0: 0, y0: 0, x1: run, y1: H, z0: -w, z1: w });
  else treads(W, 0, 0, 0, n, run / n, w * 2 - 0.06, rs, 0);
  for (const g of [-1, 1]) {
    W.rails.push([0.1, ramp ? 0 : rs, g * (w - 0.03), run - 0.04, H, g * (w - 0.03)]);
    W.strings.push([0, 0, g * (w - 0.02), run, H, g * (w - 0.02)]);
    W.guard.push([cut, g * (w + 0.07), run, g * (w + 0.07)]);
  }
  W.guard.push([cut - 0.03, -w - 0.07, cut - 0.03, w + 0.07]);
  W.way = [
    [-0.5, 0, 0],
    [0, 0, 0],
    [run, H, 0],
    [run + 0.5, H, 0],
  ];
  W.out = [1, 0];
  return W;
}
// up, round on a landing, and back over the way you came
function back(H, L, wide, land, ramp) {
  const gap = 0.1,
    half = wide + gap / 2,
    mid = (wide + gap) / 2,
    far = L + land,
    W = blank(ramp ? 'switchback' : 'landing', [0, far + 0.04, -half - 0.04, half + 0.04]),
    n = Math.round(H / 0.19 / 2),
    rs = H / n / 2;
  W.body = [0, far, -half, half];
  if (ramp)
    W.slopes.push(
      { x0: 0, y0: 0, x1: L, y1: H / 2, z0: -half, z1: -gap / 2 },
      { x0: 0, y0: H, x1: L, y1: H / 2, z0: gap / 2, z1: half },
    );
  else {
    treads(W, 0, -mid, 0, n, L / n, wide, rs, 0);
    treads(W, L, mid, 2, n, L / n, wide, rs, H / 2);
  }
  W.steps.push({ x: L + land / 2, z: 0, w: land, d: half * 2, y: H / 2, h: 0.16, flat: 1 });
  const lo = ramp ? 0 : rs,
    e = half - 0.03;
  W.rails.push(
    [0.1, lo, -e, L, H / 2, -e],
    [L, H / 2, -e, far - 0.03, H / 2, -e],
    [far - 0.03, H / 2, -e, far - 0.03, H / 2, e],
    [far - 0.03, H / 2, e, L, H / 2, e],
    [L, H / 2, e, 0.06, H, e],
    [0.1, lo, -0.03, L, H / 2, -0.03],
    [L, H / 2, 0.03, 0.06, H, 0.03],
  );
  for (const z of [-half + 0.02, -gap / 2 - 0.02]) W.strings.push([0, 0, z, L, H / 2, z]);
  for (const z of [half - 0.02, gap / 2 + 0.02]) W.strings.push([L, H / 2, z, 0, H, z]);
  for (const g of [-1, 1]) W.posts.push([far - 0.06, g * (half - 0.06), H / 2 - 0.16]);
  W.guard.push(
    [0, -half - 0.07, far + 0.07, -half - 0.07],
    [0, half + 0.07, far + 0.07, half + 0.07],
    [far + 0.07, -half - 0.07, far + 0.07, half + 0.07],
  );
  // over the foot of it. Not there when another one sets off from here
  W.shut = [[-0.03, -half - 0.07, -0.03, 0]];
  W.way = [
    [-0.55, 0, -mid],
    [0, 0, -mid],
    [L, H / 2, -mid],
    [L + land / 2, H / 2, -mid],
    [L + land / 2, H / 2, mid],
    [L, H / 2, mid],
    [0, H, mid],
    [-0.55, H, mid],
  ];
  W.out = [-1, 0];
  return W;
}
// round the four sides of a well you can see down
function square(H, wide, n, tr) {
  const I = n * tr,
    S = I + wide * 2,
    o = -S / 2,
    N = (n + 1) * 4,
    rs = H / N,
    W = blank('well', [-0.04, S + 0.04, o - 0.04, -o + 0.04]),
    // the corners, in the order you come to them
    C = [
      [0, o],
      [S - wide, o],
      [S - wide, -o - wide],
      [0, -o - wide],
    ],
    c = wide / 2;
  W.body = [0, S, o, -o];
  const Y = q => q * (n + 1) * rs;
  treads(W, wide, o + c, 0, n, tr, wide, rs, Y(0));
  treads(W, S - c, o + wide, 1, n, tr, wide, rs, Y(1));
  treads(W, S - wide, -o - c, 2, n, tr, wide, rs, Y(2));
  treads(W, c, -o - wide, 3, n, tr, wide, rs, Y(3));
  for (let q = 1; q <= 4; q++) {
    const [x, z] = C[q % 4];
    W.steps.push({ x: x + c, z: z + c, w: wide, d: wide, y: Y(q), h: 0.16, flat: 1 });
  }
  const e = 0.03,
    a = e,
    b = S - e,
    l = o + e,
    r = -o - e,
    i0 = wide - e,
    i1 = S - wide + e,
    j0 = o + wide - e,
    j1 = -o - wide + e;
  W.rails.push(
    // outside
    [wide, rs, l, i1, Y(1), l],
    [i1, Y(1), l, b, Y(1), l],
    [b, Y(1), l, b, Y(1), j0],
    [b, Y(1), j0, b, Y(2), j1],
    [b, Y(2), j1, b, Y(2), r],
    [b, Y(2), r, i1, Y(2), r],
    [i1, Y(2), r, i0, Y(3), r],
    [i0, Y(3), r, a, Y(3), r],
    [a, Y(3), r, a, Y(3), j1],
    [a, Y(3), j1, a, H, j0],
    // and inside
    [i0, rs, j0, i1, Y(1), j0],
    [i1, Y(1), j0, i1, Y(2), j1],
    [i1, Y(2), j1, i0, Y(3), j1],
    [i0, Y(3), j1, i0, H, j0],
  );
  // the last landing is over the place you set off from, and this side of it is the edge of something
  W.shut = [[i0, j0, i0, l]];
  // straight on from the head of another one you are already standing at the corner
  W.join = [
    [c, 0, o - 0.55],
    [c, 0, o + c],
  ];
  W.strings.push(
    [wide, 0, o + 0.02, S - wide, Y(1) - rs, o + 0.02],
    [wide, 0, o + wide - 0.02, S - wide, Y(1) - rs, o + wide - 0.02],
    [S - 0.02, Y(1), o + wide, S - 0.02, Y(2) - rs, -o - wide],
    [S - wide + 0.02, Y(1), o + wide, S - wide + 0.02, Y(2) - rs, -o - wide],
    [S - wide, Y(2), -o - 0.02, wide, Y(3) - rs, -o - 0.02],
    [S - wide, Y(2), -o - wide + 0.02, wide, Y(3) - rs, -o - wide + 0.02],
    [0.02, Y(3), -o - wide, 0.02, H - rs, o + wide],
    [wide - 0.02, Y(3), -o - wide, wide - 0.02, H - rs, o + wide],
  );
  for (let q = 1; q < 4; q++) {
    const x = C[q][0] + (q < 3 ? wide - 0.06 : 0.06),
      z = C[q][1] + (q > 1 ? wide - 0.06 : 0.06);
    W.posts.push([x, z, Y(q) - 0.16]);
  }
  W.guard.push(
    [-0.07, o - 0.07, -0.07, -o + 0.07],
    [-0.07, -o + 0.07, S + 0.07, -o + 0.07],
    [S + 0.07, o - 0.07, S + 0.07, -o + 0.07],
    [wide + 0.03, o - 0.07, S + 0.07, o - 0.07],
  );
  W.way = [
    [-0.55, 0, o + c],
    [wide, 0, o + c],
    [S - wide, Y(1), o + c],
    [S - c, Y(1), o + c],
    [S - c, Y(1), o + wide],
    [S - c, Y(2), -o - wide],
    [S - c, Y(2), -o - c],
    [S - wide, Y(2), -o - c],
    [wide, Y(3), -o - c],
    [c, Y(3), -o - c],
    [c, Y(3), -o - wide],
    [c, H, o + wide],
    [c, H, o],
    [c, H, o - 0.55],
  ];
  W.out = [0, -1];
  return W;
}
// a corkscrew: once round and a bit, about a post. You leave it at right angles to the way you came
const DOOR = (75 * Math.PI) / 180; // how much of the circle is left open to get on by, and off by
function corkscrew(H, r) {
  const n = Math.round(H / 0.19) - 1,
    rs = H / (n + 1),
    A = TAU * 1.25 - DOOR,
    da = A / n,
    a0 = Math.PI + DOOR / 2,
    e = r + 0.05,
    W = blank('corkscrew', [-e, e, -e, e]),
    P = (t, q) => [Math.cos(a0 + t) * q, Math.sin(a0 + t) * q],
    rim = r - 0.02;
  W.body = [-r, r, -r, r];
  W.coil = { r, a0, da, n, rs, A, end: A + DOOR, H };
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) * da,
      [x0, z0] = P(t - da / 2, rim),
      [x1, z1] = P(t + da / 2, rim),
      // you can only get at it where it begins. Everywhere else the rail goes down to the floor, until it is well over your head
      low = t < TAU - DOOR - 0.01;
    W.rails.push([x0, (i + 0.5) * rs, z0, x1, (i + 1.5) * rs, z1, low ? 2 : 3]);
  }
  const edge = (t, y, k) => {
    const [x0, z0] = P(t, 0.1),
      [x1, z1] = P(t, rim);
    return [x0, y, z0, x1, y, z1, k];
  };
  W.back = edge(-DOOR, 0, 0); // behind you as you get on
  W.stop = edge(A + DOOR, H, 0); // in front of you as you get off
  // and the corners of the hole that the round thing does not fill
  for (const [t, g] of [
    [A, -1],
    [A + DOOR, 1],
  ]) {
    const [x, z] = P(t, rim);
    W.rails.push([x, H, z, g * Math.sign(x * g) * 0.53, H, -e, 0]);
  }
  W.guard.push(
    [-e - 0.03, -e - 0.03, -e - 0.03, e + 0.03],
    [-e - 0.03, e + 0.03, e + 0.03, e + 0.03],
    [e + 0.03, -e - 0.03, e + 0.03, e + 0.03],
    [-e - 0.03, -e - 0.03, -0.53, -e - 0.03],
    [0.53, -e - 0.03, e + 0.03, -e - 0.03],
  );
  W.steps.push({ x: 0, z: -(e + 0.62) / 2, w: 1, d: e - 0.62, y: H, h: 0.06, flat: 1 });
  W.way = [[-r - 0.5, 0, 0]];
  const walk = r * 0.6;
  W.way.push([-walk, 0, 0]);
  for (let t = 0; t <= A + 0.01; t += A / 12)
    W.way.push([P(t, walk)[0], Math.min(n, t / da + 0.5) * rs, P(t, walk)[1]]);
  W.way.push([0, H, -walk], [0, H, -r - 0.5]);
  W.out = [0, -1];
  return W;
}

// every size of every shape, the best first
const H0 = 3.8,
  MADE = new Map();
const SIZES = {
  straight: [() => straight(H0, 5.6, 0.72), () => straight(H0, 5, 0.64), () => straight(H0, 4.5, 0.55)],
  landing: [() => back(H0, 2.8, 0.95, 1.05), () => back(H0, 2.5, 0.84, 0.9), () => back(H0, 2.1, 0.76, 0.78)],
  well: [() => square(H0, 0.95, 5, 0.28), () => square(H0, 0.84, 5, 0.26)],
  corkscrew: [() => corkscrew(H0, 1.2), () => corkscrew(H0, 1.06), () => corkscrew(H0, 0.94)],
  // where there is no room for anything better
  steep: [() => straight(H0, 3.9, 0.52), () => straight(H0, 3.4, 0.5), () => straight(H0, 2.9, 0.5)],
  ramp: [() => straight(H0, 9.4, 0.85, 1), () => straight(H0, 8.2, 0.75, 1)],
  switchback: [() => back(H0, 5.2, 1.05, 1.15, 1), () => back(H0, 4.5, 0.95, 1, 1)],
};
function mirror(W) {
  const seg = s => [s[0], s[1], -s[2], s[3], s[4], -s[5], ...s.slice(6)],
    flat = s => [s[0], -s[1], s[2], -s[3], ...s.slice(4)];
  return {
    ...W,
    hole: flip(W.hole, -1),
    body: flip(W.body, -1),
    steps: W.steps.map(s => ({ ...s, z: -s.z })),
    slopes: W.slopes.map(s => ({ ...s, z0: -s.z1, z1: -s.z0 })),
    rails: W.rails.map(seg),
    strings: W.strings.map(seg),
    posts: W.posts.map(([x, z, h]) => [x, -z, h]),
    guard: W.guard.map(flat),
    shut: W.shut?.map(flat),
    back: W.back && seg(W.back),
    stop: W.stop && seg(W.stop),
    way: W.way.map(([x, y, z]) => [x, y, -z]),
    join: W.join?.map(([x, y, z]) => [x, y, -z]),
    out: [W.out[0], -W.out[1]],
  };
}
export function shapes(kind) {
  let L = MADE.get(kind);
  if (!L) {
    L = SIZES[kind].map(f => {
      const W = f();
      // the floor it takes up below and above, with room to get on and off it
      const [x0, x1, z0, z1] = W.body,
        [a0, a1, b0, b1] = W.hole;
      W.low = [x0 - CLEAR, x1, z0, z1];
      W.high = W.out[1] ? [a0, a1, b0 - CLEAR, b1] : W.out[0] > 0 ? [a0, a1 + CLEAR, b0, b1] : [a0 - CLEAR, a1, b0, b1];
      return kind === 'straight' || kind === 'ramp'
        ? [W]
        : [W, mirror(W)].map((q, i) => ({
            ...q,
            m: i ? -1 : 1,
            low: flip(q.low, i ? -1 : 1),
            high: flip(q.high, i ? -1 : 1),
          }));
    });
    MADE.set(kind, L);
  }
  return L;
}
// what each kind of place builds, and how often
export const LIKES = {
  office: { landing: 6, straight: 2, well: 2, corkscrew: 1, ramp: 1, switchback: 1.5 },
  classic: { straight: 4, landing: 3, ramp: 2.5, switchback: 2, well: 2, corkscrew: 1.5 },
  hotel: { well: 5, landing: 4, straight: 2, corkscrew: 1.5 },
  blank: { ramp: 4, switchback: 3, landing: 2, straight: 2, well: 1, corkscrew: 1 },
  shaft: { corkscrew: 5, well: 3, landing: 2 },
  archive: { corkscrew: 6, landing: 3, straight: 1.5, well: 1 },
  home: { straight: 4, landing: 4, corkscrew: 2, well: 1 },
  hood: { straight: 4, landing: 4, corkscrew: 2 },
  warren: { corkscrew: 4, landing: 3, straight: 2, switchback: 1.5 },
  basement: { switchback: 3, ramp: 2.5, landing: 3, corkscrew: 2, straight: 1 },
  market: { straight: 5, landing: 3, ramp: 2, corkscrew: 1 },
};
// and how often nobody has built anything but a ladder
export const RUNGS = { shaft: 0.16, warren: 0.1, basement: 0.14, archive: 0.05, office: 0.03 };
// how high a corkscrew is at a spot this far from its post, for somebody whose feet can reach `most`
export function coilY(q, x, z, most) {
  const a = (x - q.x) * q.c - (z - q.z) * q.s,
    b = ((x - q.x) * q.s + (z - q.z) * q.c) * q.m,
    d = Math.hypot(a, b);
  if (d > q.r + 0.03 || d < POST * 0.5) return -1e9;
  let t = (Math.atan2(b, a) - q.a0) % TAU,
    y = -1e9;
  if (t < 0) t += TAU;
  for (; t < q.end; t += TAU) {
    const h = q.y + (t < q.A ? Math.floor(t / q.da) + 1 : q.n + 1) * q.rs;
    if (h <= most) y = Math.max(y, h);
  }
  return y;
}
