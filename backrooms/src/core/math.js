// The small sums everything else is made of. Nothing in here knows about the game.

// ---- single numbers
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const ease = t => t * t * (3 - 2 * t); // 0 to 1, slow at both ends
// how far x has got from a to b, eased: 0 before a, 1 after b
export const step = (a, b, x) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
export const bell = (x, w) => Math.exp(-(x * x) / (w * w));
export const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)); // an angle, brought back to between -pi and pi
export const cents = v => Math.round(v * 100) / 100; // two decimals, for what is saved or sent
// always the same number between 0 and 1 for the same pair
export const speck = (i, k) => {
  const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
  return v - Math.floor(v);
};

// the smaller of two, with the corner between them rounded off over a width of k
export const smin = (a, b, k) => {
  const t = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - t * t * k * 0.25;
};

// ---- points and directions, as [x, y, z]
export const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const len = a => Math.hypot(a[0], a[1], a[2]);
export const unit = a => {
  const l = len(a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
export const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
