// How bright a ceiling light looks to somebody looking straight at it. A lamp that hardly lights the room must not shine white:
// that is what gives a picture away. Healthy ones all look about the same, the way they do when they are too bright to look at.
export const glow = L => {
  const m = Math.max(...L);
  if (!(m > 0)) return [0, 0, 0];
  const k = Math.min(1, m / 6),
    b = Math.min(9, 2.4 * k * k + m * 0.35);
  return L.map(v => (v / m) * b);
};
