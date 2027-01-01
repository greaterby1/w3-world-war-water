// Whether you can really make something out, and where you have been.
import { player, vis } from '../live/here.js';
import { inView, los } from '../render/visibility.js';
import { net } from '../app/kit.js';
import { beam, glow } from './senses.js';

// Somewhere dark, just inside a doorway or a crawl hole that you have used and may use again
export const walked = [];

export const eyed = (x, y, z) => {
  if (!net.own) return inView(x, y, z);
  const dx = x - player.x,
    dy = y - player.y - player.eye,
    dz = z - player.z,
    d = Math.hypot(dx, dy, dz) || 1,
    c = Math.cos(player.pitch);
  return (
    d < 45 && (-dx * Math.sin(player.yaw) * c + dy * Math.sin(player.pitch) - dz * Math.cos(player.yaw) * c) / d > 0.66
  );
};

// The stalker. It wants to be behind you, and it wants you not to know. Look at it and it goes; stop checking and it comes.
// you can't scare off what you can't make out
export function visibleTo(e) {
  return (
    Math.hypot(e.x - player.x, e.z - player.z) < 2 ||
    glow(e.R, e.x + e.rig.N[0] * 0.5, e.z + e.rig.N[2] * 0.5) > 0.12 ||
    beam(e.x + e.rig.N[0] * 0.4, e.y + (e.up ? 1.2 : 1.4) * e.rig.N[1], e.z + e.rig.N[2] * 0.4) > 0.15
  );
}

export function seenBy(e) {
  if ((!net.own && !vis.has(e.R.id)) || !visibleTo(e)) return false;
  if (e.on || e.climb) {
    const n = e.rig.N,
      x = e.x + n[0] * 0.45,
      y = e.y + n[1] * 0.45,
      z = e.z + n[2] * 0.45;
    return eyed(x, y, z) && los(player.R, player.x, player.y + player.eye, player.z, x, y, z);
  }
  for (const h of [1.5, 0.8])
    if (eyed(e.x, e.y + h, e.z) && los(player.R, player.x, player.y + player.eye, player.z, e.x, e.y + h, e.z))
      return true;
  return false;
}
