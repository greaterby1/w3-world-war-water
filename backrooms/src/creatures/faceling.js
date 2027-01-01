// What the faceling does.
import * as sound from '../sound/audio.js';
import { game } from '../app/state.js';
import { leaks } from '../live/streaming.js';
import { player } from '../player/player.js';
import { hear } from '../live/distances.js';
import { slide } from '../live/collision.js';
import { los } from '../render/visibility.js';
import { stroll } from './hider.js';
import { run } from '../game.js';

export function runStep(e, dt, v, then) {
  const w = e.way[0];
  if (!w) {
    e.st = then;
    e.sp = 0;
    e.t = 0;
    e.to = null;
    return;
  }
  if (e.go(w.x, w.z, v, dt, 0.22, 1.5, 0.5) || (e.moved < 0.002 && (e.jam = (e.jam || 0) + dt) > 0.5)) {
    e.way.shift();
    e.jam = 0;
  }
  e.sp = e.moved / dt;
  e.rig.look = null;
  if (e.t > 40) e.st = then;
}
export function tickFace(e, dt) {
  // the ones who work here. They mean nothing by it
  const d = Math.hypot(e.x - player.x, e.z - player.z),
    g = e.rig;
  e.t += dt;
  g.reach = 0;
  g.pain = 0;
  if (e.st === 'run') return runStep(e, dt, 4.7, 'idle');
  const l = [...leaks.values()].find(l => !l.perm && l.a > 0.05 && (l.R === e.R || game.paths.get(l.R.id)?.d < 16));
  if (l && !e.flee) {
    e.flee = 1;
    return run(e, l.R);
  }
  if (!l) e.flee = 0;
  const c =
    d < 5.5 &&
    player.alive &&
    (e.R === player.R || los(e.R, e.x, e.y + 1.6, e.z, player.x, player.y + player.eye, player.z));
  g.look = c ? [player.x, player.y + player.eye, player.z] : null;
  e.mu = (e.mu ?? 6) - dt;
  if (e.mu < 0) {
    e.mu = 9 + Math.random() * 16;
    const a = hear(e.x, e.y + 1.6, e.z, e.R);
    if (a.d < 16) sound.mumble(a);
  }
  if (c && d < 2.2) {
    e.sp = 0;
    e.moved = 0;
    let t = Math.atan2(player.x - e.x, player.z - e.z) - g.yaw;
    t = Math.atan2(Math.sin(t), Math.cos(t));
    if (Math.abs(t) > 0.3) {
      g.yaw += t * Math.min(1, dt * 1.6);
      e.sp = 0.31;
    }
    if (d < 0.55) {
      const b = { x: e.x, y: e.y, z: e.z, R: e.R };
      slide(b, (e.x - player.x) * dt * 3, (e.z - player.z) * dt * 3, 0.24, 1.5, 0.5);
      Object.assign(e, b);
    }
  } else stroll(e, 1.05, dt, 1.5);
}
