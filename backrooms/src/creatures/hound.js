// What the hound does.
import * as sound from '../sound/audio.js';
import { clamp } from '../app/save.js';
import { player } from '../player/player.js';
import { hear } from '../live/distances.js';
import { slide } from '../live/collision.js';
import { beam, senses } from './senses.js';
import { touch } from './pathing.js';
import { nav } from './navigate.js';
import { stroll } from './hider.js';
import { grab } from './blows.js';
import { holding } from './holds.js';
import { note } from '../game.js';

export function tickHound(e, dt) {
  e.door(dt); // fast, low, fits through the small doors. It does not like a light in its eyes, for a while
  const d = Math.hypot(e.x - player.x, e.z - player.z),
    g = e.rig,
    a = hear(e.x, e.y + 0.7, e.z, e.R);
  e.t += dt;
  if (e.st === 'hold') {
    holding(e, d, dt);
    if (Math.random() < dt * 1.5) sound.growl({ ...a, d: 0.7 }, 1.2);
    return;
  }
  const kn = senses(e, 1.5);
  if (kn) {
    e.last = { x: player.x, y: player.y, z: player.z, R: player.R };
    e.lost = 0;
  } else e.lost = (e.lost || 0) + dt;
  g.pain = 0;
  if (e.st === 'prowl') {
    g.look = null;
    g.reach = 0;
    if (kn && d < 17) {
      e.st = 'bristle';
      e.t = 0;
      sound.growl(a, 1.1);
      note('hound noticed');
      return;
    }
    if (Math.random() < dt * 0.07 && a.d < 20) sound.growl(a, 0.5);
    stroll(e, 1.5, dt, 0.65);
  } else if (e.st === 'bristle') {
    e.sp = 0;
    e.moved = 0;
    g.look = [e.last.x, e.last.y + 1.3, e.last.z];
    g.fold = Math.min(0.35, e.t);
    let t = Math.atan2(e.last.x - e.x, e.last.z - e.z) - g.yaw;
    t = Math.atan2(Math.sin(t), Math.cos(t));
    g.yaw += t * Math.min(1, dt * 5);
    if (e.t > 1.3) {
      g.fold = 0;
      e.st = 'hunt';
      e.t = 0;
    }
  } else {
    g.look = [e.last.x, e.last.y + 1.2, e.last.z];
    const held = d < 10 && beam(e.x, e.y + 0.8, e.z) > 0.3 && (e.daz || 0) < 4 && e.lost < 0.5;
    if (held) {
      e.daz = (e.daz || 0) + dt;
      e.sp = 0;
      e.moved = 0;
      g.pain = 1;
      g.reach = 0;
      g.fold = 0.3;
      const r = g.yaw;
      if (d < 5) {
        const b = { x: e.x, y: e.y, z: e.z, R: e.R };
        slide(b, ((e.x - player.x) / d) * dt * 1.3, ((e.z - player.z) / d) * dt * 1.3, 0.26, 0.65, 0.5, 1.4);
        e.moved = Math.hypot(b.x - e.x, b.z - e.z);
        Object.assign(e, b);
        e.sp = e.moved / dt;
      }
      g.yaw = r;
      if (Math.random() < dt * 1.2) sound.growl(a, 1);
      return;
    }
    g.fold = 0;
    e.daz = Math.max(0, (e.daz || 0) - dt * 0.25);
    const got = nav(e, e.last, 5.3 * clamp(e.t * 2, 0.2, 1), dt, 0.26, 0.65, 0.5);
    e.sp = e.moved / dt;
    g.reach = clamp(1.6 - d, 0, 1) * 0.8;
    if (d < 0.9 && Math.abs(e.y - player.y) < 1.5 && player.alive && touch(e, player)) grab(e, 1);
    else if ((got && e.lost > 2) || e.lost > 8 || (e.moved < 0.001 && e.lost > 3)) {
      e.st = 'prowl';
      e.to = null;
      e.t = 0;
      g.reach = 0;
    }
  }
}
