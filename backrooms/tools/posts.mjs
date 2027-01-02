// posts: bits of wall standing by themselves, no bigger than a person. Everything solid at 1.2 m, on a 4 cm grid
import { resolve } from 'node:path';
const root = process.argv[3] ? resolve(process.argv[3]) : new URL('..', import.meta.url).pathname;
const { setSeed } = await import(root + '/src/core/rng.js'),
  { make } = await import(root + '/src/world/build.js');
const seed = +process.argv[2] || 7,
  G = 0.04,
  T = 0.11;
setSeed(seed);
let n = 0,
  area = 0;
const ex = [];
for (const [i, j] of [
  [0, 0],
  [2, 1],
  [-2, -1],
  [1, -3],
  [-3, 2],
]) {
  const L = [];
  for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) L.push(...make(i + a, j + b, 0));
  const N = Math.round(44 / G),
    X = i * 36 - 4,
    Z = j * 36 - 4,
    air = new Uint8Array(N * N),
    fill = p => {
      const z0 = Math.max(0, Math.floor((Math.min(...p.map(v => v[1])) - Z) / G)),
        z1 = Math.min(N - 1, Math.ceil((Math.max(...p.map(v => v[1])) - Z) / G));
      for (let z = z0; z <= z1; z++) {
        const y = Z + (z + 0.5) * G,
          c = [];
        p.forEach((a, k) => {
          const b = p[(k + 1) % p.length];
          if (a[1] > y !== b[1] > y) c.push(a[0] + ((y - a[1]) / (b[1] - a[1])) * (b[0] - a[0]));
        });
        if (c.length < 2) continue;
        const u = Math.max(0, Math.round((Math.min(...c) - X) / G - 0.5)),
          v = Math.min(N - 1, Math.round((Math.max(...c) - X) / G - 0.5));
        for (let x = u; x <= v; x++) air[z * N + x] = 1;
      }
    };
  for (const R of L) {
    fill(R.inner.map(v => [v.x, v.z]));
    for (const e of R.edges)
      for (const o of e.opens)
        if (o.o.kind === 'rail' || (o.o.y0 < 1.2 && o.o.y1 > 1.2)) {
          const a = s => Math.max(0, Math.min(e.len, s)),
            at = (s, d) => [e.ax + e.ux * s + e.nx * d, e.az + e.uz * s + e.nz * d],
            d = -(e.t ? T + 0.03 : 0.03);
          // a room that leaves its corner open leaves the whole of it open
          fill([at(a(o.s0), 0.02), at(a(o.s1), 0.02), at(o.s1, d), at(o.s0, d)]);
        }
  }
  for (const v of air) area += v * G * G;
  for (let s = 0; s < air.length; s++) {
    if (air[s]) continue;
    const q = [s];
    air[s] = 2;
    let edge = 0;
    for (let k = 0; k < q.length; k++) {
      const x = q[k] % N,
        z = (q[k] / N) | 0;
      if (!x || !z || x === N - 1 || z === N - 1) edge = 1;
      for (const [a, b] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const m = (z + b) * N + x + a;
        if (x + a >= 0 && x + a < N && z + b >= 0 && z + b < N && !air[m]) {
          air[m] = 2;
          q.push(m);
        }
      }
    }
    const A = q.length * G * G;
    if (!edge && A > 0.006 && A < 0.3) {
      n++;
      if (ex.length < 12)
        ex.push(
          [X + (s % N) * G, Z + ((s / N) | 0) * G].map(v => v.toFixed(1)).join(',') + ' (' + A.toFixed(2) + ' m2)',
        );
    }
  }
}
console.log('seed', seed, 'floor', Math.round(area), 'm2, posts', n, '\n ', ex.join('  '));
