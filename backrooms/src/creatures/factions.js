// Who hates whom, and their fights.
import { HP } from '../player/fight.js';
import * as sound from '../sound/audio.js';
import { clamp } from '../app/save.js';
import { player } from '../player/player.js';
import { hear } from '../live/distances.js';
import { slide } from '../live/collision.js';
import { los, vis } from '../render/visibility.js';
import { ents, glow } from './senses.js';
import { touch } from './pathing.js';
import { nav } from './navigate.js';
import { echo1 } from './turned.js';
import { HUNTS, fright, kill, mass, note, run, runStep, spew, wrap } from '../game.js';

// ---- who hates whom. Three peoples: what the building made, what was always here, and what came in out of the rain.
export const NAME = [
    'screamer',
    'still one',
    'stalker',
    'hider',
    'faceling',
    'hound',
    'smiler',
    'flayed',
    'swollen',
    'joined',
    'survey staff',
    'mass',
    'tangle',
    'turned one',
    'centipede',
    'reach',
  ],
  MADE = k => k === 0 || k === 2 || k === 3,
  HOME = k => k > 3 && k < 7,
  RAIN = k => (k > 6 && k < 10) || k === 13;
export const prey = (e, o) =>
    o.kind === 10 ? !!o.scout && !o.R.camp && !(e.fed > 0) && HUNTS(e.kind) : hates(e.kind, o.kind),
  hates = (a, b) =>
    (MADE(a) && HOME(b)) ||
    (HOME(a) && RAIN(b)) ||
    (a === 2 && RAIN(b)) ||
    (RAIN(a) && (HOME(b) || b === 2 || b === 12)) ||
    (a === 12 && RAIN(b));
export const DPS = [15, 0, 18, 8, 7, 15, 14, 15, 21, 19, 0, 0, 22, 14],
  SPD = [5, 0, 5.5, 4.2, 3.4, 5.3, 3.5, 4.1, 1.75, 3.5, 0, 0, 4.5, 4.3],
  NH = [1.15, 1.6, 0.6, 0.75, 1.5, 0.65, 1.4, 1.55, 1.7, 1.55, 1.5, 0, 1.7, 1.55],
  NW = [0.7, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.76, 0.55, 0, 0, 0.5, 0.5];
export const cry = (e, a, v = 1) => {
  if (a.d > 30) return;
  const k = e.kind;
  if (k === 0) e.snd?.scream(0.7 * v, 0.9 + Math.random() * 0.3);
  else if (k === 2) sound.tick(a, 1);
  else if (k === 3) sound.hiss(a, v);
  else if (k === 4) sound.mumble(a, v * 1.6);
  else if (k === 5) sound.growl(a, v);
  else if (k === 10) sound.shriek(a, e.pit || 1);
  else if (k === 12) sound.wail(a, v);
  else if (k === 13) {
    echo1(e, a);
    sound.gurgle(a, v * 0.5, 13);
  } else if (k > 6) sound.gurgle(a, v, k);
};
export const CALM = { 0: 'wait', 2: 'stalk', 3: 'roam', 4: 'idle', 5: 'prowl', 6: 'lurk', 12: 'walk', 13: 'back' };
export function dread2(e, dt) {
  // everything that isn't the rain's runs from the mass
  if (e.mfl) {
    e.t += dt;
    e.rig.reach = 0;
    e.rig.pain = 0;
    runStep(e, dt, e.kind === 1 ? 2.6 : 5, 'done');
    if (e.st === 'done') {
      e.st = e.mfl;
      e.mfl = null;
      e.t = 0;
      e.to = null;
      e.mc = 3;
      if (e.routed) {
        e.routed = 0;
        if (!vis.has(e.R.id)) {
          note(NAME[e.kind] + ' driven off');
          e.gone();
        }
      }
    }
    return true;
  }
  if (!mass.on || RAIN(e.kind) || e.climb) return false;
  if ((e.mc = (e.mc ?? Math.random() * 0.5) - dt) > 0 || e.kind === 10) return false;
  e.mc = 0.5;
  const c = mass.creeping(e.R);
  if (!c) return false;
  if (player.by === e) {
    player.by = null;
    player.grab = 0;
  }
  if (e.on) {
    e.drop();
    e.per = null;
  }
  e.rig.fold = 0;
  e.rig.flip = 0;
  e.foe = null;
  const st = CALM[e.kind] ?? (['run', 'hold'].includes(e.st) ? 'pose' : e.st);
  run(e, c.R);
  if (!e.way?.length) {
    e.st = st;
    e.mc = 2;
    return false;
  }
  e.mfl = st;
  cry(e, hear(e.x, e.y + 1, e.z, e.R));
  return true;
}
export function skirmish(e, dt) {
  // true while it has something better to do than you
  if (e.kind === 8 && spew.busy(e)) return false;
  if (e.kind === 1 || e.kind === 0 || ['hold', 'melt', 'run', 'pose'].includes(e.st)) return false;
  const d = Math.hypot(e.x - player.x, e.z - player.z);
  if ((e.ft = (e.ft ?? Math.random()) - dt) < 0) {
    e.ft = 0.35 + Math.random() * 0.3;
    let b = null,
      bd = e.kind === 0 && e.st === 'wait' ? 7 : 14;
    for (const o of ents) {
      if (o === e || o.dead || !prey(e, o)) continue;
      const q = Math.hypot(o.x - e.x, o.z - e.z) + Math.abs(o.y - e.y) * 2;
      if (
        q < bd &&
        (o.R === e.R ||
          los(
            e.R,
            e.x + e.rig.N[0] * 0.4,
            e.y + 0.9,
            e.z + e.rig.N[2] * 0.4,
            o.x + o.rig.N[0] * 0.4,
            o.y + 0.9,
            o.z + o.rig.N[2] * 0.4,
          ))
      ) {
        bd = q;
        b = o;
      }
    }
    if (b && player.alive && ['hunt', 'lunge'].includes(e.st) && d < bd * 0.8) b = null;
    if (e.kind === 6 && b && glow(b.R, b.x, b.z) > 0.4) b = null;
    if (b) {
      if (e.foe !== b) {
        cry(e, hear(e.x, e.y + 1, e.z, e.R));
        note(NAME[e.kind] + ' > ' + NAME[b.kind]);
      }
      e.foe = b;
      e.fm = 5;
      if (b.scout) {
        if (e.kind === 0 && ['fold', 'wait'].includes(e.st)) ((e.st = 'wake'), (e.t = 0));
      } else if (!b.foe && b.st !== 'hold') {
        if (b.kind === 4 && MADE(e.kind)) {
          if (b.st !== 'run' && bd > 1.4) run(b, e.R);
        } else if (b.kind !== 1) {
          b.foe = e;
          b.fm = 5;
        }
      }
    }
  }
  const o = e.foe;
  if (!o) return false;
  if (o.dead || !ents.includes(o) || (o.scout && o.R.camp) || (e.fm -= dt) < 0) {
    e.foe = null;
    const g = e.rig;
    g.reach = 0;
    g.pain = 0;
    g.look = null;
    e.t = 0;
    e.to = null;
    e.per = null;
    e.nerve = 0;
    e.lost = 9;
    e.st = [
      'fold',
      'wait',
      'lurk',
      'roam',
      'idle',
      'prowl',
      'lurk',
      'wander',
      'wander',
      'wander',
      0,
      0,
      'walk',
      'back',
    ][e.kind];
    if (e.kind === 2) e.t = -5;
    return false;
  }
  const g = e.rig,
    a = hear(e.x, e.y + 1, e.z, e.R);
  e.snd?.at(a);
  if (e.on || e.climb) e.drop();
  if (g.flip) {
    g.flip = 0;
    g.feet.forEach(q => {
      q.p = null;
    });
  }
  g.low = 0;
  g.face = 0;
  g.fold += (0 - g.fold) * Math.min(1, dt * 7);
  if (!e.up) e.door(dt);
  g.look = [o.x, o.y + (o.up ? 1.45 : 0.9), o.z];
  const D = Math.hypot(o.x - e.x, o.z - e.z),
    near = e.kind !== 8 && D < 0.95 && Math.abs(o.y - e.y) < 1.5 && touch(e, o);
  if (e.kind === 8) {
    e.sc = Math.max(0, (e.sc || 0) - dt);
    if (spew.begin(e, o, 1)) return true;
    if (D < 1.7) {
      e.sp = 0;
      e.moved = 0;
      g.yaw += wrap(Math.atan2(o.x - e.x, o.z - e.z) - g.yaw) * Math.min(1, dt * 9);
      return true;
    }
  }
  if (!near) {
    nav(e, { x: o.x, y: o.y, z: o.z, R: o.R }, SPD[e.kind], dt, 0.24, NH[e.kind], NW[e.kind]);
    e.sp = e.moved / dt;
    g.reach = clamp(1.8 - D, 0, 1);
    g.pain = 0;
    if (o.R === e.R) e.fm = Math.max(e.fm, 2);
    if (e.moved < 0.001) e.fm -= dt * 2;
    return true;
  }
  e.fm = 5;
  e.sp = 0;
  e.moved = 0;
  let t = Math.atan2(o.x - e.x, o.z - e.z) - g.yaw;
  t = Math.atan2(Math.sin(t), Math.cos(t));
  g.yaw += t * Math.min(1, dt * 9);
  g.reach = 0.7 + 0.3 * Math.sin(e.t * 7);
  g.pain = 1;
  e.t += dt;
  if (Math.random() < dt * 2.2) {
    sound.thud(a, 0.8);
    const k = 0.1 + Math.random() * 0.12,
      b = { x: o.x, y: o.y, z: o.z, R: o.R };
    if (!o.on && !o.climb) {
      slide(b, Math.sin(g.yaw) * k, Math.cos(g.yaw) * k, 0.24, NH[o.kind], 0.5, 0.6);
      Object.assign(o, b);
    }
  }
  if (Math.random() < dt * 0.8) cry(e, a, 0.9);
  if (o.sold) {
    o.mark = e;
    o.look1 = 0.4;
  } else if (o.scout) {
    fright(o, e);
    o.from = e;
  }
  o.hp = (o.hp ?? HP[o.kind]) - DPS[e.kind] * dt * (0.5 + Math.random());
  if (o.hp <= 0) kill(o, e);
  return true;
}
