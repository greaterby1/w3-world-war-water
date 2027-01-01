// What the still one does.
import * as sound from '../sound/audio.js';
import { clamp } from '../app/save.js';
import { leaks, ents, vis, player } from '../live/here.js';
import { hear } from '../live/distances.js';
import { inView, los } from '../render/visibility.js';
import { glow } from './senses.js';
import { eyed } from './seen.js';
import { net } from '../app/kit.js';
import { stats } from '../app/log.js';
import { STILL_ONE, FACELING, PERSON } from './kinds.js';

const danger = e => {
  let b = null,
    m = 34;
  for (const o of ents)
    if (o !== e && !o.dead && o.kind !== STILL_ONE && o.kind !== FACELING && o.kind !== PERSON) {
      const q = Math.hypot(o.x - e.x, o.z - e.z);
      if (q < m) {
        m = q;
        b = [o.x, o.y + 1, o.z];
      }
    }
  for (const l of leaks.values())
    if (l.a > 0.1) {
      const q = Math.hypot(l.x - e.x, l.z - e.z);
      if (q < m) {
        m = q;
        b = [l.x, l.R.lo + 1.4, l.z];
      }
    }
  return b;
};
export function tickFig(e, dt) {
  // it keeps to the dark. Come too close and it tries to tell you something, and points
  const d = Math.hypot(e.x - player.x, e.z - player.z, e.y - player.y),
    g = e.rig;
  e.t += dt;
  e.sp = 0;
  e.moved = 0;
  const v =
      (e.m.visible && vis.has(e.R.id) && inView(e.x, e.y + 1, e.z)) ||
      (net.own &&
        eyed(e.x, e.y + 1, e.z) &&
        los(player.R, player.x, player.y + player.eye, player.z, e.x, e.y + 1.2, e.z)),
    lit = glow(e.R, e.x, e.z) > 0.3;
  e.un = v ? 0 : (e.un || 0) + dt;
  if (v) e.met = 1;
  if ((lit && (!v || e.show)) || (e.met && e.un > 1.6 && d < 14)) {
    e.gone();
    return;
  }
  const c = d < 7 && (e.R === player.R || los(e.R, e.x, e.y + 1.7, e.z, player.x, player.y + player.eye, player.z));
  if (c) {
    e.k = Math.min(1, (e.k || 0) + dt * 0.25);
    const dir = [Math.sin(g.yaw), 0, Math.cos(g.yaw)];
    g.look = [
      e.x + dir[0] * 5 * (1 - e.k) + (player.x - e.x) * e.k,
      e.y + 1.7,
      e.z + dir[2] * 5 * (1 - e.k) + (player.z - e.z) * e.k,
    ];
  }
  let reach = 0;
  if (c && d < 4.2 && player.alive) {
    e.k = 1;
    const u = clamp(1 - (d - 0.8) / 3.4, 0, 1);
    let t = Math.atan2(player.x - e.x, player.z - e.z) - g.yaw;
    t = Math.atan2(Math.sin(t), Math.cos(t));
    if (Math.abs(t) > 0.5) {
      g.yaw += t * Math.min(1, dt * 2.5);
      e.sp = 0.31;
    }
    e.wn = (e.wn ?? 0.15) - dt;
    if (e.wn < 0) {
      e.wn = 2.3 - u * 1.1 + Math.random() * 0.6;
      sound.warn(hear(e.x, e.y + 1.7, e.z, e.R), u);
      e.q = danger(e);
      stats.warn = (stats.warn || 0) + 1;
    }
    g.point = 1;
    g.pain = u * 0.5;
    if (e.q && (e.t * 0.4) % 1 < 0.62) {
      g.look = e.q;
      reach = 1;
    } else
      g.look = [player.x + Math.sin(e.t * 9) * 0.5 * u, player.y + player.eye, player.z + Math.cos(e.t * 9) * 0.5 * u];
  } else g.pain = 0;
  g.reach += (reach - g.reach) * Math.min(1, dt * 4);
}
