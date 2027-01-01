// From a distance field to a skin: surface nets, and how sharply the skin turns at each point of it
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  nrm = a => {
    const l = Math.hypot(a[0], a[1], a[2]) || 1;
    return [a[0] / l, a[1] / l, a[2] / l];
  },
  cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export function nets(f, cav, n, lo, h) {
  const id = (i, j, k) => (k * n[1] + j) * n[0] + i;
  const vi = new Int32Array(f.length).fill(-1),
    P = [],
    C = [],
    I = [],
    cn = [];
  for (let c = 0; c < 8; c++) cn.push([c & 1, (c >> 1) & 1, c >> 2]);
  for (let k = 0; k < n[2] - 1; k++)
    for (let j = 0; j < n[1] - 1; j++)
      for (let i = 0; i < n[0] - 1; i++) {
        if (f[id(i, j, k)] > 0.05) continue;
        let m = 0;
        const v = cn.map(([a, b, c], q) => {
          const g = f[id(i + a, j + b, k + c)];
          if (g < 0) m |= 1 << q;
          return g;
        });
        if (!m || m === 255) continue;
        let s = [0, 0, 0],
          w = 0;
        for (let a = 0; a < 8; a++)
          for (const bt of [1, 2, 4]) {
            const b = a | bt;
            if (b === a || v[a] < 0 === v[b] < 0) continue;
            const t = v[a] / (v[a] - v[b]);
            for (let q = 0; q < 3; q++) s[q] += cn[a][q] + (cn[b][q] - cn[a][q]) * t;
            w++;
          }
        vi[id(i, j, k)] = P.length;
        P.push([lo[0] + (i + s[0] / w) * h, lo[1] + (j + s[1] / w) * h, lo[2] + (k + s[2] / w) * h]);
        C.push(cav[id(i, j, k)]);
      }
  for (let k = 1; k < n[2] - 1; k++)
    for (let j = 1; j < n[1] - 1; j++)
      for (let i = 1; i < n[0] - 1; i++) {
        const a = f[id(i, j, k)] < 0;
        for (let ax = 0; ax < 3; ax++) {
          const d = [ax === 0, ax === 1, ax === 2].map(Number),
            b = f[id(i + d[0], j + d[1], k + d[2])] < 0;
          if (a === b) continue;
          const u = (ax + 1) % 3,
            w = (ax + 2) % 3,
            g = (x, y) => {
              const c = [i, j, k];
              c[u] -= x;
              c[w] -= y;
              return vi[id(...c)];
            },
            q = [g(0, 0), g(1, 0), g(1, 1), g(0, 1)];
          if (q.some(x => x < 0)) continue;
          if (a) I.push(q[0], q[1], q[2], q[0], q[2], q[3]);
          else I.push(q[0], q[2], q[1], q[0], q[3], q[2]);
        }
      }
  const N = P.map(() => [0, 0, 0]);
  for (let q = 0; q < I.length; q += 3) {
    const c = cross(sub(P[I[q + 1]], P[I[q]]), sub(P[I[q + 2]], P[I[q]]));
    for (let r = 0; r < 3; r++) for (let s = 0; s < 3; s++) N[I[q + r]][s] += c[s];
  }
  return { P, C, I, N };
}
export function curve(P, nor, I, CC) {
  const nv = P.length;
  {
    const k = new Float32Array(nv),
      w = new Float32Array(nv);
    for (let q = 0; q < I.length; q += 3)
      for (let r = 0; r < 3; r++) {
        const a = I[q + r],
          b = I[q + ((r + 1) % 3)],
          e = nrm(sub(P[b], P[a]));
        k[a] += e[0] * nor[a * 3] + e[1] * nor[a * 3 + 1] + e[2] * nor[a * 3 + 2];
        w[a]++;
        k[b] -= e[0] * nor[b * 3] + e[1] * nor[b * 3 + 1] + e[2] * nor[b * 3 + 2];
        w[b]++;
      }
    let c = k.map((x, i) => x / (w[i] || 1));
    for (let it = 0; it < 3; it++) {
      const n = new Float32Array(nv),
        m = new Float32Array(nv);
      for (let q = 0; q < I.length; q += 3)
        for (let r = 0; r < 3; r++) {
          const a = I[q + r],
            b = I[q + ((r + 1) % 3)];
          n[a] += c[b];
          n[b] += c[a];
          m[a]++;
          m[b]++;
        }
      c = c.map((x, i) => x * 0.4 + (n[i] / (m[i] || 1)) * 0.6);
    }
    for (let q = 0; q < nv; q++) CC[q * 2 + 1] = Math.max(-1, Math.min(1, c[q] * 4));
  }
}
