// How each of them stands.

// Anatomy. Bodies here are carved from cross-sections (chest, waist, calf, skull) set on a standing skeleton,
// then ruined in whatever way each one was ruined. Everything is a signed distance, meshed once by body.js.
export const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k],
  sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  len = a => Math.hypot(a[0], a[1], a[2]);
export const nrm = a => {
    const l = len(a) || 1;
    return [a[0] / l, a[1] / l, a[2] / l];
  },
  cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
// hip, sh: joint heights. w, hw: how far out the shoulders and hips are. z: stoop. n: where the skull sits on the neck
export const FOLK = {
  1: { hip: 0.95, sh: 1.46, w: 0.176, hw: 0.09, z: 0, n: 1.605, arm: [0.36, 0.36, 0.1], foot: 1 },
  3: { hip: 0.92, sh: 1.34, w: 0.15, hw: 0.08, z: 0.2, n: 1.475, arm: [0.33, 0.34, 0.1], foot: 1 },
  4: { hip: 0.95, sh: 1.45, w: 0.178, hw: 0.09, z: 0.01, n: 1.595, arm: [0.33, 0.31, 0.09], foot: 1 },
  6: { hip: 1.06, sh: 1.55, w: 0.15, hw: 0.075, z: 0.15, n: 1.655, arm: [0.44, 0.45, 0.11], foot: 1 },
  7: { hip: 1.0, sh: 1.53, w: 0.172, hw: 0.086, z: 0.07, n: 1.675, arm: [0.34, 0.33, 0.1], foot: 1 },
  8: { hip: 0.88, sh: 1.38, w: 0.235, hw: 0.135, z: 0.08, n: 1.475, arm: [0.3, 0.29, 0.09], foot: 1 },
  12: { hip: 1.2, sh: 2.02, w: 0.185, hw: 0.085, z: 0.1, n: 2.145, arm: [0.6, 0.6, 0.14], foot: 1 },
  9: { hip: 0.97, sh: 1.49, w: 0.18, hw: 0.092, z: 0.11, n: 1.625, arm: [0.33, 0.32, 0.095], foot: 1 },
};
export function stand(kind, B, limb) {
  const o = FOLK[kind],
    mid = (o.hip + o.sh) / 2 - 0.02,
    hz = o.z * 1.35;
  B.push(
    { a: [0, o.hip, 0], b: [0, mid, o.z * 0.25], r0: 0.1, r1: 0.1 },
    { a: [0, mid, o.z * 0.25], b: [0, o.sh + 0.06, o.z], r0: 0.1, r1: 0.08 },
    { a: [0, o.n, hz], b: [0, o.n + 0.13, hz + 0.02], r0: 0.08, r1: 0.08, head: 2 },
  );
  for (const s of [1, -1])
    limb(
      [s * o.w, o.sh - 0.012, o.z * 0.85],
      [s * 0.3, -0.95, 0.03],
      kind === 7 && s < 0 ? [0.38, 0.44, 0.12] : o.arm,
      [0.05, 0.04, 0.03, 0.02],
      1,
      { hang: 1 },
    );
  const h = o.hip - 0.01 - 0.085;
  for (const s of [1, -1])
    limb([s * o.hw, o.hip - 0.01, 0], [s * 0.09, -1, 0], [h * 0.505, h * 0.495, 0.085], [0.08, 0.05, 0.04, 0.03], 0, {
      foot: [s * (o.hw + 0.02), 0.0],
    });
  if (kind === 9)
    limb([0.07, 1.42, 0.0], [0.62, 0.45, -0.5], [0.31, 0.3, 0.09], [0.05, 0.04, 0.03, 0.02], 1, { free: 1 });
}
export function houndBones(B, limb) {
  B.push(
    { a: [0, 0.7, -0.44], b: [0, 0.75, -0.05], r0: 0.1, r1: 0.1 },
    { a: [0, 0.75, -0.05], b: [0, 0.78, 0.34], r0: 0.1, r1: 0.1 },
    { a: [0, 0.78, 0.34], b: [0, 0.92, 0.62], r0: 0.07, r1: 0.06 },
    { a: [0, 0.92, 0.62], b: [0, 0.86, 0.87], r0: 0.07, r1: 0.05, head: 1 },
  );
  for (const s of [1, -1])
    limb([s * 0.105, 0.74, 0.31], [s * 0.22, -0.93, 0.22], [0.34, 0.33, 0.17], [0.05, 0.04, 0.03, 0.02], 1, {
      foot: [s * 0.16, 0.42],
    });
  for (const s of [1, -1])
    limb([s * 0.085, 0.69, -0.42], [s * 0.2, -0.93, -0.24], [0.34, 0.36, 0.19], [0.06, 0.04, 0.03, 0.02], 0, {
      foot: [s * 0.15, -0.52],
    });
}
