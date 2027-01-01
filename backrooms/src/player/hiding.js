// Lockers, and being in one.
import * as sound from '../sound/audio.js';
import { player, ents, torch } from '../live/here.js';
import { flash, senses } from '../creatures/senses.js';
import { cellAt, grid } from '../creatures/ground.js';
import { clearSpot } from '../creatures/pathing.js';
import { V } from './view.js';
import { note } from '../app/log.js';

// ---- somewhere to hide
const HOLES = { wardrobe: 0.3, locker: 0.3 };
export function hole() {
  let b = null,
    s = 0.8;
  if (!player.R) return b;
  for (const p of player.R.props) {
    if (!HOLES[p.k] || p.up || p.s < 0.9 || p.s > 1.15 || Math.abs(p.y - player.y) > 0.6) continue;
    const nx = Math.sin(p.yaw),
      nz = Math.cos(p.yaw),
      dx = p.x - player.x,
      dz = p.z - player.z,
      l = Math.hypot(dx, dz);
    if (l > 1.75 || -(dx * nx + dz * nz) < 0.2) continue;
    const k = (-Math.sin(player.yaw) * dx - Math.cos(player.yaw) * dz) / l;
    if (k > s) {
      s = k;
      b = p;
    }
  }
  return b;
}
export function hide(p) {
  const nx = Math.sin(p.yaw),
    nz = Math.cos(p.yaw);
  for (const e of ents) e.knows = player.alive && !e.dead && (senses(e) || (e.st === 'hunt' && e.lost < 0.8));
  player.hid = { p, x: p.x + nx * 0.78 * p.s, z: p.z + nz * 0.78 * p.s, yaw: p.yaw + Math.PI };
  player.ox = player.x;
  player.oz = player.z;
  player.x = p.x + nx * 0.02;
  player.z = p.z + nz * 0.02;
  player.ox -= player.x;
  player.oz -= player.z;
  /* you step in, and see it */ player.vx = player.vz = 0;
  player.yaw = player.hid.yaw;
  player.pitch = 0;
  player.lean = 0;
  V.r = 5;
  if (torch.on) flash();
  sound.thud({ x: player.x, y: player.y + 1, z: player.z, d: 1, hops: 0.4 }, 0.5);
  sound.cloth();
  note('hid');
}
export function unhide() {
  const h = player.hid;
  player.hid = null;
  const c = cellAt(grid(player.R), h.x, h.z) ? clearSpot(player.R, h.x, h.z, 1.2) || h : h;
  player.ox = player.x - c.x;
  player.oz = player.z - c.z;
  player.x = c.x;
  player.z = c.z;
  player.still = 0;
  for (const e of ents) e.knows = 0;
  sound.thud({ x: player.x, y: player.y + 1, z: player.z, d: 1, hops: 0.4 }, 0.4);
}
