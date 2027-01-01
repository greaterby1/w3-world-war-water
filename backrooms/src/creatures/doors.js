// What each of them does with a door you shut on it.
import * as sound from '../sound/audio.js';
import { doors } from '../live/streaming.js';
import { player } from '../player/player.js';
import { hear } from '../live/distances.js';
import { los } from '../render/visibility.js';
import { eyeing } from './senses.js';
import { CALM, NAME, cry } from './factions.js';
import { runStep } from './faceling.js';
import { carry, note, run, stats } from '../game.js';

// ---- what each of them does with a door you shut on it. v: how hard, gap: how often, open: seconds until it is through (0 = never)
const KNOCK = [
  { v: 1.1, gap: 0.42, open: 0 },
  null,
  { v: 0.5, gap: 0.9, open: 3.4, claw: 1 },
  { v: 0.3, gap: 1.3, open: 0 },
  { v: 0.22, gap: 2.4, open: 3 },
  { v: 0.7, gap: 0.5, open: 0, claw: 1 },
  null,
  { v: 1, gap: 0.65, open: 7 },
  { v: 1.9, gap: 1.35, open: 5 },
  { v: 0.9, gap: 0.33, open: 6 },
  null,
  null,
  { v: 1.2, gap: 0.8, open: 5 },
  { v: 0.5, gap: 1.1, open: 6 },
];
function tire(e, dt, at) {
  // nobody is kept in a room for ever. It has had enough of this door, and it goes somewhere else
  if (!at) {
    e.siege = Math.max(0, (e.siege || 0) - dt * 0.12);
    return false;
  }
  e.siege = (e.siege || 0) + dt;
  if (e.siege < 20) return false;
  e.siege = 0;
  e.dw = 0;
  e.block = null;
  e.bored = 20;
  run(e, player.R);
  e.st = CALM[e.kind] ?? 'wander';
  if (e.kind === 0 && !e.rig.fold) {
    e.st = 'search';
    e.srch = 6;
  }
  e.lost = 99;
  e.to = null;
  e.saw = 0;
  e.rig.reach = 0;
  e.rig.pain = 0;
  note(NAME[e.kind] + ' gave up on the door');
  return true;
}
export function leaves(e, dt) {
  // walking away from it, and not listening, unless you let it see you
  if (!(e.bored > 0)) return false;
  e.bored -= dt;
  if (eyeing(e, Math.hypot(e.x - player.x, e.z - player.z, e.y - player.y))) {
    e.bored = 0;
    e.way = null;
    return false;
  }
  if (!e.way?.length || ['hunt', 'hold', 'lunge', 'melt'].includes(e.st)) return false;
  e.t += dt;
  e.rig.reach = 0;
  e.rig.pain = 0;
  e.door(dt);
  const st = e.st;
  runStep(e, dt, 1.7, st);
  return true;
}
export function pound(e, dt) {
  const o = e.block,
    k = KNOCK[e.kind],
    d = o && o.leaf && doors.get(o.id);
  if (!k || !d || d.an >= 0.3 || e.climb || e.on || Math.hypot(o.x - e.x, o.z - e.z) > 1.6) {
    e.dw = Math.max(0, (e.dw || 0) - dt * 0.5);
    tire(
      e,
      dt,
      e.hvI ||
        (e.st === 'hunt' &&
          e.R !== player.R &&
          e.moved < dt * 0.3 &&
          Math.hypot(e.x - player.x, e.z - player.z) < 4 &&
          !los(e.R, e.x, e.y + 0.9, e.z, player.x, player.y + player.eye * 0.8, player.z)),
    );
    return;
  }
  if (tire(e, dt, 1)) return;
  const g = e.rig,
    held = player.alive && Math.hypot(player.x - o.x, player.z - o.z) < 1 && player.R !== e.R;
  e.dw = (e.dw || 0) + dt * (held ? 0.5 : 1);
  e.kn = (e.kn ?? 0.2) - dt;
  g.look = [o.x, o.yf + 1.35, o.z];
  g.reach = Math.max(0.35, 1 - Math.abs(e.kn - 0.08) * 5); // lean on it and it takes twice as long
  if (e.kn < 0) {
    e.kn = k.gap * (0.75 + Math.random() * 0.5);
    const a = hear(o.x, o.yf + 1.2, o.z, e.R),
      v = k.v * (0.8 + Math.random() * 0.4);
    d.j = Math.min(1.6, v);
    k.claw ? sound.scratch(a, k.v * 1.5) : sound.bang(a, v);
    if (Math.random() < 0.22) cry(e, a, 0.8);
    stats.knock = (stats.knock || 0) + 1;
  }
  if (k.open && e.dw > k.open + carry.brace(o) && !d.lock) {
    e.dw = 0;
    e.siege = 0;
    d.to = 1.5;
    e.block = null;
    if (k.v > 0.8) {
      d.j = 1.6;
      sound.distant('slam', hear(o.x, o.yf + 1, o.z, e.R));
      note(NAME[e.kind] + ' broke in');
    } else note(NAME[e.kind] + ' opened a door');
  }
}
