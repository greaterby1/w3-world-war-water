// Every piece of a floor works out its own light, and two pieces never come to quite the same answer. Where they meet that is a hard line across the carpet.
// So once both are there each one is brought half way to the other at the join, and left alone again two steps further in.
const f32 = new Float32Array(1),
  i32 = new Int32Array(f32.buffer),
  D = 2.2;
const enc = v => {
  f32[0] = Math.min(v, 60000);
  const x = i32[0],
    e = ((x >> 23) & 255) - 112;
  return e <= 0 ? 0 : (e << 10) | ((x >> 13) & 1023);
};
const dec = h => {
  const e = (h >> 10) & 31,
    f = h & 1023;
  return e ? 2 ** (e - 15) * (1 + f / 1024) : f * 5.96e-8;
};
const at = (L, s, u, v, c) => {
  const x = Math.max(0, Math.min(1, u)) * (s.w - 1),
    y = Math.max(0, Math.min(1, v)) * (s.h - 1),
    i = Math.min(s.w - 2, x | 0),
    j = Math.min(s.h - 2, y | 0),
    a = x - i,
    b = y - j,
    g = (p, q) => dec(L.lm[((s.y + q) * L.aw + s.x + p) * 4 + c]);
  return (g(i, j) * (1 - a) + g(i + 1, j) * a) * (1 - b) + (g(i, j + 1) * (1 - a) + g(i + 1, j + 1) * a) * b;
};
const half = (a, b) => Math.max(-1.8, Math.min(1.8, Math.log((b + 0.003) / (a + 0.003)))),
  fade = d => {
    const k = 1 - Math.min(1, Math.max(0, d) / D);
    return k * k * (3 - 2 * k);
  };
function pull(L, s, k) {
  // k(i, j) -> how strongly, and which three factors
  for (let j = -1; j <= s.h; j++)
    for (let i = -1; i <= s.w; i++) {
      const g = k(Math.max(0, Math.min(s.w - 1, i)), Math.max(0, Math.min(s.h - 1, j)));
      if (!g) continue;
      const q = ((s.y + j) * L.aw + s.x + i) * 4;
      for (let c = 0; c < 3; c++) L.lm[q + c] = enc(dec(L.lm[q + c]) * Math.exp(g.w * g[c]));
    }
}
const G = [0, 0, 0];
G.w = 0;
function flat(A, B, o, k, m0) {
  // floor (0) or ceiling (1), along the length of the opening
  const n = Math.max(3, Math.ceil((o.hw * 2) / 0.3) + 1),
    T = [],
    uv = (L, x, z) => [(x - L.R.x0) / (L.R.x1 - L.R.x0), (z - L.R.z0) / (L.R.z1 - L.R.z0)];
  for (let i = 0; i < n; i++) {
    const s = ((i / (n - 1)) * 2 - 1) * (o.hw - 0.05),
      x = o.x + o.ux * s,
      z = o.z + o.uz * s,
      a = uv(A, x, z),
      b = uv(B, x, z);
    T.push([0, 1, 2].map(c => half(at(A, A.surf[k], a[0], a[1], c), at(B, B.surf[k], b[0], b[1], c))));
  }
  if (T.every(t => Math.abs(t[1]) < 0.012)) return 0;
  for (const [L, sg] of [
    [A, m0],
    [B, m0 - 1],
  ]) {
    if (!sg) continue;
    const R = L.R,
      s = L.surf[k],
      dx = (R.x1 - R.x0) / (s.w - 1),
      dz = (R.z1 - R.z0) / (s.h - 1);
    pull(L, s, (i, j) => {
      const x = R.x0 + dx * i - o.x,
        z = R.z0 + dz * j - o.z,
        a = x * o.ux + z * o.uz,
        over = Math.max(0, Math.abs(a) - o.hw),
        d = Math.hypot(over, x * o.uz - z * o.ux);
      if (d >= D) return null;
      const f = Math.max(0, Math.min(n - 1.001, ((a / o.hw) * 0.5 + 0.5) * (n - 1))),
        m = f | 0,
        t = f - m;
      for (let c = 0; c < 3; c++) G[c] = sg * (T[m][c] * (1 - t) + T[m + 1][c] * t);
      G.w = fade(d);
      return G;
    });
  }
  return 1;
}
function side(A, B, x, z, m0) {
  // a wall that runs on past the join
  const ends = L =>
    L.R.edges
      .flatMap((e, i) =>
        e.t === 0 || e.len < 0.15
          ? []
          : [
              [e, i, 0, e.ax, e.az],
              [e, i, 1, e.ax + e.ux * e.len, e.az + e.uz * e.len],
            ],
      )
      .filter(q => Math.hypot(q[3] - x, q[4] - z) < 0.3);
  let n = 0;
  for (const [e, i, p] of ends(A))
    for (const [f, j, q] of ends(B)) {
      if (e.nx * f.nx + e.nz * f.nz < 0.985) continue;
      const s = A.surf[i + 2],
        r = B.surf[j + 2],
        lo = Math.max(A.R.lo, B.R.lo),
        hi = Math.min(A.yt, B.yt),
        N = 9,
        T = [];
      for (let h = 0; h < N; h++) {
        const y = lo + ((hi - lo) * h) / (N - 1);
        T.push(
          [0, 1, 2].map(c =>
            half(at(A, s, p, (y - A.R.lo) / (A.yt - A.R.lo), c), at(B, r, q, (y - B.R.lo) / (B.yt - B.R.lo), c)),
          ),
        );
      }
      for (const [L, S, E, end, sg] of [
        [A, s, e, p, m0],
        [B, r, f, q, m0 - 1],
      ])
        if (sg)
          pull(L, S, (u, v) => {
            const d = Math.abs(u / (S.w - 1) - end) * E.len;
            if (d >= D) return null;
            const y = L.R.lo + ((L.yt - L.R.lo) * v) / (S.h - 1),
              g = Math.max(0, Math.min(N - 1.001, ((y - lo) / (hi - lo)) * (N - 1))),
              m = g | 0,
              t = g - m;
            for (let c = 0; c < 3; c++) G[c] = sg * (T[m][c] * (1 - t) + T[m + 1][c] * t);
            G.w = fade(d);
            return G;
          });
      n = 1;
    }
  return n;
}
export function knit(A, B, o, m0 = 0.5) {
  // how much of the way A comes: all of it, if somebody is already looking at B. True if anything was moved
  const a = A.R,
    b = B.R;
  let n = 0;
  if (!a.air && !b.air && Math.abs(a.lo - b.lo) < 0.05 && a.flat && b.flat) n |= flat(A, B, o, 0, m0);
  if (Math.abs(a.c0 - b.c0) < 0.05 && !a.cx && !a.cz && !b.cx && !b.cz) n |= flat(A, B, o, 1, m0);
  for (const s of [-1, 1]) n |= side(A, B, o.x + o.ux * o.hw * s, o.z + o.uz * o.hw * s, m0);
  return !!n;
}
