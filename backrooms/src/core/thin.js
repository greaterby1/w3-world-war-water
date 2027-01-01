// Fewer triangles for the same body. The shape is worked out very finely, then every edge that hardly bends is folded away.
// What is left keeps the fine shape's normals, so it still catches the light as if it were smooth. meshoptimizer does the folding.
import { MeshoptSimplifier as S } from 'meshoptimizer/simplifier';
const NEAR = { 0: 17000, 1: 14000, 2: 14000, 3: 14000, 10: 10000 },
  MID = { 10: 6500 },
  FAR = 3000,
  TINY = {}; // triangles, close to and from across a room. TINY is for further still, but at 1100 a person comes apart into floating bits
export async function thin(kind, b) {
  if (!S.supported) return b;
  await S.ready;
  const n = b.pos.length / 3,
    A = new Float32Array(n * 5); // what else must not be smeared: which way it faces, what it is made of, how deep the crease
  for (let i = 0; i < n; i++) {
    A.set(b.nor.subarray(i * 3, i * 3 + 3), i * 5);
    A[i * 5 + 3] = b.C[i * 2];
    A[i * 5 + 4] = b.C[i * 2 + 1];
  }
  const cut = (I, want, err) =>
    I.length <= want * 3
      ? I
      : S.simplifyWithAttributes(I, b.pos, 3, A, 5, [0.35, 0.35, 0.35, 1, 0.15], null, want * 3, err)[0];
  const all = b.I.length,
    solid = b.solid || all,
    parts = [b.I.slice(0, solid), b.I.slice(solid)],
    share = k => parts[k].length / all;
  const lod = (from, want, err) =>
    from.map((I, k) => (I.length ? cut(I, Math.max(60, Math.round(want * share(k))), err) : I));
  const near = lod(parts, NEAR[kind] || 12000, 0.02),
    mid = MID[kind] && lod(near, MID[kind], 0.04),
    far = lod(mid || near, FAR, 0.08),
    tiny = TINY[kind] && lod(far, TINY[kind], 0.15),
    join = L => {
      const o = new Uint32Array(L[0].length + L[1].length);
      o.set(L[0]);
      o.set(L[1], L[0].length);
      return o;
    };
  const I = join(near),
    F = join(far),
    to = new Int32Array(n).fill(-1);
  let m = 0;
  for (const i of I) if (to[i] < 0) to[i] = m++; // the far one only ever uses corners of the near one
  const pick = (a, w) => {
    const o = new Float32Array(m * w);
    for (let i = 0; i < n; i++) if (to[i] >= 0) for (let k = 0; k < w; k++) o[to[i] * w + k] = a[i * w + k];
    return o;
  };
  return {
    ...b,
    pos: pick(b.pos, 3),
    nor: pick(b.nor, 3),
    W: pick(b.W, 4),
    C: pick(b.C, 2),
    I: I.map(i => to[i]),
    F: F.map(i => to[i]),
    solid: b.solid && near[0].length,
    solidF: b.solid && far[0].length,
    G: mid && join(mid).map(i => to[i]),
    solidG: mid && b.solid && mid[0].length,
    H: tiny && join(tiny).map(i => to[i]),
    solidH: tiny && b.solid && tiny[0].length,
  };
}
