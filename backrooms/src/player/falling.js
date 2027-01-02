// Coming down. There is one way to be in the air, whether you jumped, walked off an edge, let go of a ladder or came over a rail, and one way to land.
export const G = 14,
  LEDGE = 0.5, // less than this is a step, and you walk down it
  SAFE = 5.6, // how fast you can come down and not feel it: a jump off a table
  HARM = 4.5; // for every metre a second over that. One storey is about twenty, two about forty

// how far you come down in this moment, and how fast you are going after it
export const fallen = (v, dt) => [v * dt + (G * dt * dt) / 2, v + G * dt];
// how fast you are going when you have come h further down. It goes by the height and not by the moment, or a slow computer would fall harder
export const speedAt = (v, h) => Math.sqrt(v * v + 2 * G * Math.max(0, h));
export const harm = v => Math.max(0, v - SAFE) * HARM;
