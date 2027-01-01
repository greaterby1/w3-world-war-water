// The heartbeat.
import { world } from './save.js';
import { renderer } from '../render/renderer.js';
import { loaded } from '../live/streaming.js';
import { player } from '../player/player.js';
import { ents } from '../creatures/senses.js';
import { stats } from '../director/director.js';
import { broke, lost, step } from '../game.js';

let trouble = 0;
export function frame(ms) {
  // one bad frame is only one bad frame
  requestAnimationFrame(frame);
  if (lost) return;
  try {
    step(ms);
    trouble = Math.max(0, trouble - 0.2);
  } catch (e) {
    renderer.setRenderTarget(null);
    stats.err = (stats.err || 0) + 1;
    stats.last = String(e?.stack || e).slice(0, 400);
    if (trouble < 3) console.warn('frame', e);
    if (++trouble > 240) {
      trouble = -1e9;
      broke('Something went wrong in here. Your notes and map are saved.');
    }
  }
}
// Rooms far behind you are forgotten here too. They come back exactly the same if you do
export function letGo() {
  const keep = new Set([world.chunk(0, 0)]),
    add = R => {
      if (R) for (const c of world.m.values()) if (c.rooms.includes(R)) keep.add(c);
    };
  add(player.R);
  for (const L of loaded.values()) add(L.R);
  for (const e of ents) {
    add(e.R);
    add(e.home?.R);
  }
  const was = world.m.size;
  world.prune(player.x, player.z, 230, keep);
  return was - world.m.size;
}
