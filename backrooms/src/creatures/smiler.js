// What the smiler does.
import * as sound from '../sound/audio.js';
import { clamp } from '../app/save.js';
import { player } from '../player/player.js';
import { hear } from '../live/distances.js';
import { los, vis } from '../render/visibility.js';
import { facing, glow, senses, torch } from './senses.js';
import { touch } from './pathing.js';
import { nav } from './navigate.js';
import { stroll } from './hider.js';
import { grab } from './blows.js';
import { holding } from './holds.js';
import { SPD } from './factions.js';
import { note } from '../game.js';

export function tickSmile(e, dt) {
  // only the dark holds it up. It cannot follow you into the light
  const d = Math.hypot(e.x - player.x, e.z - player.z),
    g = e.rig,
    a = hear(e.x, e.y + 1.5, e.z, e.R);
  e.t += dt;
  e.dim = 1;
  e.cool = (e.cool || 0) - dt;
  if (e.st === 'hold') return holding(e, d, dt);
  const c =
      player.alive &&
      d < 26 &&
      (e.R === player.R || los(e.R, e.x, e.y + 1.6, e.z, player.x, player.y + player.eye, player.z)),
    fr = facing(e) || e.st === 'hunt',
    kn = c && ((torch.k > 0.5 && fr) || senses(e, 1.3));
  if (kn || (c && fr && d < 10)) e.last = { x: player.x, y: player.y, z: player.z, R: player.R };
  e.lost = kn ? 0 : (e.lost ?? 9) + dt;
  if (c && (fr || e.lost < 4)) {
    g.look = [player.x, player.y + player.eye, player.z];
    let t = Math.atan2(player.x - e.x, player.z - e.z) - g.yaw;
    t = Math.atan2(Math.sin(t), Math.cos(t));
    g.yaw += t * Math.min(1, dt * 1.5);
  } else g.look = null;
  if (glow(e.R, e.x, e.z) > 0.55 && !vis.has(e.R.id)) {
    e.gone();
    return;
  }
  if (e.st === 'lurk') {
    e.sp = 0;
    e.moved = 0;
    g.reach = 0;
    e.nt = kn && e.cool < 0 ? (e.nt || 0) + dt : 0;
    if (e.nt > 1.8) {
      e.st = 'hunt';
      e.t = 0;
      e.edge = 0;
      note('smiler moved');
      sound.hiss(a, 0.5);
    } else if (!c && e.t > 8) stroll(e, 0.8, dt, 1.4);
    return;
  }
  const was = { x: e.x, y: e.y, z: e.z, R: e.R },
    got = nav(e, e.last, SPD[6] * clamp(e.t, 0.15, 1), dt, 0.24, 1.4, 0.5);
  if (glow(e.R, e.x, e.z) > 0.4) {
    Object.assign(e, was);
    e.moved = 0;
    e.edge += dt;
    if (Math.random() < dt * 5) sound.tick(a, 0.35);
  }
  e.sp = e.moved / dt;
  g.reach = clamp(1.7 - d, 0, 1);
  if (
    d < 0.85 &&
    Math.abs(e.y - player.y) < 1.4 &&
    player.alive &&
    glow(player.R, player.x, player.z) < 0.45 &&
    touch(e, player)
  )
    grab(e, 1);
  else if (e.edge > 5 || (got && e.lost > 1) || e.lost > 5) {
    e.st = 'lurk';
    e.t = 0;
    e.nt = 0;
    e.cool = e.edge > 5 ? 10 : 2;
    g.reach = 0;
  }
}
