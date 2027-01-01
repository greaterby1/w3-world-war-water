// Deterministic hashing: the whole world is a pure function of the seed.
let SEED = 1;
export const setSeed = s => {
  SEED = s | 0;
};
export function hash(a, b = 0, c = 0, d = 0) {
  let h = SEED ^ 0x9e3779b9;
  for (const v of [a | 0, b | 0, c | 0, d | 0]) {
    h = Math.imul(h ^ v, 0x85ebca6b);
    h ^= h >>> 13;
    h = Math.imul(h, 0xc2b2ae35);
    h ^= h >>> 16;
  }
  return h >>> 0;
}
export const hash01 = (a, b, c, d) => hash(a, b, c, d) / 4294967296;
export function rng(seed) {
  let s = seed >>> 0;
  const f = () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  f.r = (a, b) => a + (b - a) * f();
  f.i = (a, b) => Math.floor(a + (b - a + 1) * f());
  f.p = p => f() < p;
  f.pick = arr => arr[Math.floor(f() * arr.length)];
  f.w = o => {
    let t = 0;
    for (const k in o) t += o[k];
    let x = f() * t;
    for (const k in o) if ((x -= o[k]) < 0) return k;
    return Object.keys(o)[0];
  };
  return f;
}
const q = t => t * t * t * (t * (t * 6 - 15) + 10);
export function noise(x, z, k = 0) {
  const i = Math.floor(x),
    j = Math.floor(z),
    u = q(x - i),
    v = q(z - j);
  const a = hash01(i, j, k, 77),
    b = hash01(i + 1, j, k, 77),
    c = hash01(i, j + 1, k, 77),
    d = hash01(i + 1, j + 1, k, 77);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
