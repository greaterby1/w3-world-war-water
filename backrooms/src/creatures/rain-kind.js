// What the flayed, the swollen and the joined do.
import * as sound from '../sound/audio.js';
import { clamp, save } from '../app/save.js';
import { leaks, player } from '../live/here.js';
import { hear } from '../live/distances.js';
import { senses } from './senses.js';
import { touch } from './pathing.js';
import { nav, stroll } from './navigate.js';
import { grab } from './blows.js';
import { holding } from './holds.js';
import { NAME, NH, NW, SPD, SWOLLEN } from './kinds.js';
import { note } from '../app/log.js';
import { spew } from '../app/kit.js';
import { wrap } from '../core/math.js';

export function tickRain(e, dt) {
  // the real thing. The rain is where it lives now
  if (e.kind === SWOLLEN) {
    if (spew.busy(e)) return spew.tick(e, dt);
    e.sc = Math.max(0, (e.sc || 0) - dt);
  }
  const d = Math.hypot(e.x - player.x, e.z - player.z),
    g = e.rig,
    a = hear(e.x, e.y + 1.4, e.z, e.R),
    l = leaks.get(e.home?.R.id),
    wet = l && l.a > 0.05;
  e.t += dt;
  g.pain = 0.25;
  e.gu = (e.gu ?? 3) - dt;
  if (e.gu < 0) {
    e.gu = (e.st === 'hunt' ? 1.4 : 5) + Math.random() * 4;
    if (a.d < 24) sound.gurgle(a, e.st === 'hunt' ? 1.1 : 0.7, e.kind);
  }
  if (e.st === 'hold') {
    holding(e, d, dt);
    player.hurt = Math.min(1, player.hurt + dt * 1.5);
    save.stain = Math.min(0.98, save.stain + dt * 0.06);
    if (Math.random() < dt * 2) sound.sizzle(0.7);
    return;
  }
  const kn = senses(e, 1.4);
  if (kn) {
    e.last = { x: player.x, y: player.y, z: player.z, R: player.R };
    e.lost = 0;
  } else e.lost = (e.lost || 0) + dt;
  if (e.st !== 'hunt' && e.st !== 'rouse' && kn && d < 16) {
    e.st = 'rouse';
    e.t = 0;
    sound.gurgle(a, 1.4, e.kind);
    note(NAME[e.kind] + ' noticed');
  }
  if (e.st === 'rouse') {
    e.sp = 0;
    e.moved = 0;
    g.look = [player.x, player.y + player.eye, player.z];
    g.pain = 1;
    let t = Math.atan2(player.x - e.x, player.z - e.z) - g.yaw;
    t = Math.atan2(Math.sin(t), Math.cos(t));
    g.yaw += t * Math.min(1, dt * 3);
    if (e.t > 1) {
      e.st = 'hunt';
      e.t = 0;
    }
  } else if (e.st === 'hunt') {
    g.pain = 0.6;
    g.look = [e.last.x, e.last.y + 1.4, e.last.z];
    const fat = e.kind === SWOLLEN,
      near = fat && d < 1.7 && e.lost < 0.5;
    if (fat && spew.begin(e, player, player.alive && (e.lost < 0.5 || (player.hid && e.knows)))) return;
    if (near) g.yaw += wrap(Math.atan2(player.x - e.x, player.z - e.z) - g.yaw) * Math.min(1, dt * 9);
    if (near) e.moved = 0;
    const got = near ? false : nav(e, e.last, SPD[e.kind] * clamp(e.t, 0.2, 1), dt, 0.26, NH[e.kind], NW[e.kind]);
    e.sp = e.moved / dt;
    g.reach = fat ? 0 : clamp(2.4 - d, 0, 1);
    if (!fat && d < 0.9 && Math.abs(e.y - player.y) < 1.5 && player.alive && touch(e, player)) grab(e, 1.1);
    else if ((got && e.lost > 3) || e.lost > 9) {
      e.st = wet ? 'home' : 'wander';
      e.to = null;
      e.t = 0;
      g.reach = 0;
    }
  } else if (e.st === 'home') {
    g.look = null;
    g.reach = 0;
    if (!wet) {
      e.st = 'wander';
      return;
    }
    if (nav(e, e.home, 1.3, dt, 0.26, NH[e.kind], NW[e.kind]) || e.t > 40) {
      e.st = 'stand';
      e.t = 0;
    }
    e.sp = e.moved / dt;
  } else if (e.st === 'stand') {
    e.sp = 0;
    e.moved = 0;
    g.reach = 0;
    g.look = [e.x + Math.sin(g.yaw) * 0.7, e.y + 4.5, e.z + Math.cos(g.yaw) * 0.7];
    if (l && !wet && l.t > 20) {
      e.st = 'wander';
      e.t = 0;
      e.to = null;
    }
  } // face up, mouth open, drinking it
  else {
    g.look = null;
    g.reach = 0;
    if (wet && l.a > 0.5) {
      e.st = 'home';
      e.t = 0;
      return;
    }
    stroll(e, 0.8, dt, NH[e.kind], NW[e.kind]);
  }
}
