// What is done to your view from outside: being looked at from a killer’s hands, and the camera’s own little shake.

export let kc = { k: 0, x: 0, y: 0, z: 0, roll: 0, i: 0, jolt: 0 };

export const V = { yaw: 0, pitch: 0, k: 0, r: 40 };

export const nz = (t, k) =>
  (Math.sin(t * 11.3 + k) + Math.sin(t * 17.9 + k * 2.3) * 0.6 + Math.sin(t * 29.1 + k * 4.1) * 0.35) * 0.26;
