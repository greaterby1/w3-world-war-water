// What you are pointing at.
import { doors } from '../live/streaming.js';
import { player } from './player.js';
import { carry } from '../game.js';

export function aimed() {
  let b = null,
    s = 0.8;
  const fx = -Math.sin(player.yaw),
    fz = -Math.cos(player.yaw);
  for (const d of doors.values()) {
    const o = d.o;
    if (Math.abs(o.yf - player.y) > 1) continue;
    const dx = o.x - player.x,
      dz = o.z - player.z,
      l = Math.hypot(dx, dz);
    if (l > 2.1) continue;
    const k = l < 0.6 ? 0.85 : (dx * fx + dz * fz) / l;
    if (k > s) {
      s = k;
      b = d;
    }
  }
  return b;
}
export function reach() {
  if (carry.held) return null;
  const d = carry.near(),
    q0 = aimed();
  if (q0 && !(d?.s >= 0.955) && carry.brace(q0.o)) return carry.against(q0.o);
  if (!d) return null;
  const q = q0;
  return q && d.s < 0.955 ? null : d;
} // what your hands would close on
