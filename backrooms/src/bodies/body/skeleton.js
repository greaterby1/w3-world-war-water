// Bones.
import { ARM, LEG } from '../person.js';
import { FOLK, stand, houndBones } from '../sculpt.js';
import { screamerBones } from '../screamer.js';
import { flesh } from '../body.js';

// Bodies: an SDF of capsules around a skeleton, meshed once, then skinned to procedurally animated chains.
export const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k],
  sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  len = a => Math.hypot(a[0], a[1], a[2]),
  nrm = a => {
    const l = len(a) || 1;
    return [a[0] / l, a[1] / l, a[2] / l];
  },
  mixv = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const WALKS = k => k !== 0 && k !== 2 && k !== 5; // on two legs
export const DRESSED = k => k === 1 || k === 4 || k === 10;
// People, and what is left of them. y: hip, shoulder; w: shoulder width; z: how far they stoop
export const TALL = 1.34; // how much bigger the swollen is than a person
export const SCULPT = k => k === 5 || !!FOLK[k],
  HINGED = k => k === 10 || !!FOLK[k];
export function skeleton(kind) {
  const B = [],
    L = [],
    F = [];
  const limb = (root, dir, ls, rs, par, o = {}) => {
    const ids = [];
    let p = root;
    ls.forEach((l, i) => {
      const q = add(p, nrm(dir), l);
      ids.push(B.length);
      B.push({ a: p, b: q, r0: rs[i], r1: rs[i + 1] });
      p = q;
    });
    const d = nrm(dir),
      side = nrm(cross(d, [0, 1, 0]));
    for (let i = 0; i < (o.f || 0); i++) {
      const t = i / (o.f - 1) - 0.5,
        e = add(add(p, d, o.fl * (1 - Math.abs(t) * 0.4)), side, t * o.fs);
      F.push({ a: add(p, side, t * o.fs * 0.3), b: e, r0: 0.017, r1: 0.0105, bone: ids[ids.length - 1] });
    }
    L.push({ ids, root, par, ls, dir: nrm(dir), ...o });
  };
  if (kind === 10) {
    // somebody ordinary
    B.push(
      { a: [0, 0.93, 0], b: [0, 1.12, 0], r0: 0.1, r1: 0.1 },
      { a: [0, 1.12, 0], b: [0, 1.52, 0], r0: 0.1, r1: 0.1 },
      { a: [0, 1.545, 0], b: [0, 1.7, 0], r0: 0.08, r1: 0.08, head: 2 },
    );
    for (const s of [1, -1])
      limb(
        [ARM.root[0] * s, ARM.root[1], ARM.root[2]],
        [ARM.dir[0] * s, ARM.dir[1], ARM.dir[2]],
        ARM.ls,
        [0.07, 0.06, 0.04, 0.03],
        1,
        { hang: 1 },
      );
    for (const s of [1, -1])
      limb([LEG.root[0] * s, LEG.root[1], 0], [0, -1, 0], LEG.ls, [0.09, 0.08, 0.05, 0.05], 0, {
        foot: [s * 0.1, 0.0],
      });
    return { B, L, F };
  }
  if (SCULPT(kind)) {
    FOLK[kind] ? stand(kind, B, limb) : houndBones(B, limb);
    return { B, L, F, kind };
  }
  if (kind === 0) {
    screamerBones(B, limb);
    return { B, L, F, kind };
  }
  if (kind === 2) {
    // the one that will not be looked at: almost nothing but reach
    B.push(
      { a: [0, 1.32, -0.44], b: [0, 1.42, -0.06], r0: 0.062, r1: 0.046 },
      { a: [0, 1.42, -0.06], b: [0, 1.8, 0.2], r0: 0.05, r1: 0.098 },
      { a: [0, 1.8, 0.2], b: [0, 2.12, 0.42], r0: 0.034, r1: 0.027 },
      { a: [0, 2.12, 0.42], b: [0, 2.03, 0.74], r0: 0.074, r1: 0.042, head: 1 },
    );
    limb([0.14, 1.77, 0.19], [1, 0, 0.4], [0.82, 0.98, 0.82], [0.044, 0.027, 0.022, 0.016], 1, {
      f: 4,
      fl: 0.27,
      fs: 0.16,
      foot: [0.55, 1.05],
    });
    limb([-0.14, 1.77, 0.19], [-1, 0, 0.4], [0.86, 0.94, 0.82], [0.044, 0.027, 0.022, 0.016], 1, {
      f: 4,
      fl: 0.27,
      fs: 0.16,
      foot: [-0.62, 0.95],
    });
    for (const s of [1, -1])
      limb([s * 0.06, 1.42, -0.06], [s, 0, 0], [0.84, 0.92, 0.66], [0.042, 0.026, 0.021, 0.014], 0, {
        f: 2,
        fl: 0.15,
        fs: 0.08,
        foot: [s * 1.0, 0.05],
      });
    for (const s of [1, -1])
      limb([s * 0.07, 1.33, -0.4], [s, 0, -0.6], [0.88, 0.92, 0.62], [0.046, 0.028, 0.021, 0.014], 0, {
        f: 2,
        fl: 0.15,
        fs: 0.08,
        foot: [s * 0.72, -0.98],
      });
  } else if (kind === 3) {
    // the lost: folded over themselves, holding their faces
    B.push(
      { a: [0, 0.92, -0.05], b: [0, 1.17, 0.05], r0: 0.11, r1: 0.095 },
      { a: [0, 1.17, 0.05], b: [0, 1.38, 0.26], r0: 0.115, r1: 0.085 },
      { a: [0, 1.42, 0.36], b: [0, 1.44, 0.5], r0: 0.08, r1: 0.092, head: 2 },
    );
    for (const s of [1, -1])
      limb([s * 0.16, 1.33, 0.22], [s, 0, 0], [0.31, 0.33, 0.27], [0.044, 0.032, 0.027, 0.02], 1, {
        f: 4,
        fl: 0.17,
        fs: 0.1,
        hang: 1,
      });
    for (const s of [1, -1])
      limb([s * 0.1, 0.9, -0.04], [s * 0.8, -1, 0], [0.45, 0.44, 0.02], [0.07, 0.048, 0.035, 0.035], 0, {
        f: 3,
        fl: 0.15,
        fs: 0.08,
        foot: [s * 0.13, 0.03],
      });
  }
  const web = (x, y, z, bone, r) => {
    for (const s of [-1, 1]) F.push({ a: [0, y, z], b: [x * s, y, z], r0: r, r1: r * 0.8, bone });
  }; // girdles, so the limbs grow out of the body
  if (kind === 2) {
    web(0.13, 1.77, 0.19, 1, 0.055);
    web(0.07, 1.36, -0.3, 0, 0.05);
  } else if (kind === 3) {
    web(0.14, 1.33, 0.22, 1, 0.06);
    web(0.08, 0.92, -0.04, 0, 0.085);
    F.push({ a: [0, 1.34, 0.24], b: [0, 1.42, 0.38], r0: 0.045, r1: 0.045, bone: 1 });
  } else {
    web(0.15, 0.9, 0.32, 1, 0.07);
    web(0.1, 0.79, -0.35, 0, 0.075);
  }
  flesh(B, L, F, kind);
  return { B, L, F, kind };
}
