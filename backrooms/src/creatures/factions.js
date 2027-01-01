// Who hates whom, and their fights.
import {
  HP,
  NAME,
  MADE,
  RAIN,
  hates,
  DPS,
  SPD,
  NH,
  NW,
  CALM,
  HUNTS,
  PERSON,
  STILL_ONE,
  SWOLLEN,
  SCREAMER,
  SMILER,
  FACELING,
  STALKER,
} from './kinds.js';
import * as sound from '../sound/audio.js';
import { clamp } from '../app/save.js';
import { player, vis, ents } from '../live/here.js';
import { hear } from '../live/distances.js';
import { slide } from '../live/collision.js';
import { los } from '../render/visibility.js';
import { glow } from './senses.js';
import { touch } from './pathing.js';
import { nav } from './navigate.js';
import { cry } from './voices.js';
import { fright, kill } from '../game.js';
import { runStep, run } from './run.js';
import { spew, mass } from '../app/kit.js';
import { note } from '../app/log.js';
import { wrap } from '../core/math.js';

export const prey = (e, o) =>
  o.kind === PERSON ? !!o.scout && !o.R.camp && !(e.fed > 0) && HUNTS(e.kind) : hates(e.kind, o.kind);
export function dread2(e, dt) {
  // everything that isn't the rain's runs from the mass
  if (e.mfl) {
    e.t += dt;
    e.rig.reach = 0;
    e.rig.pain = 0;
    runStep(e, dt, e.kind === STILL_ONE ? 2.6 : 5, 'done');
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
  if ((e.mc = (e.mc ?? Math.random() * 0.5) - dt) > 0 || e.kind === PERSON) return false;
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
  if (e.kind === SWOLLEN && spew.busy(e)) return false;
  if (e.kind === STILL_ONE || e.kind === SCREAMER || ['hold', 'melt', 'run', 'pose'].includes(e.st)) return false;
  const d = Math.hypot(e.x - player.x, e.z - player.z);
  if ((e.ft = (e.ft ?? Math.random()) - dt) < 0) {
    e.ft = 0.35 + Math.random() * 0.3;
    let b = null,
      bd = e.kind === SCREAMER && e.st === 'wait' ? 7 : 14;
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
    if (e.kind === SMILER && b && glow(b.R, b.x, b.z) > 0.4) b = null;
    if (b) {
      if (e.foe !== b) {
        cry(e, hear(e.x, e.y + 1, e.z, e.R));
        note(NAME[e.kind] + ' > ' + NAME[b.kind]);
      }
      e.foe = b;
      e.fm = 5;
      if (b.scout) {
        if (e.kind === SCREAMER && ['fold', 'wait'].includes(e.st)) ((e.st = 'wake'), (e.t = 0));
      } else if (!b.foe && b.st !== 'hold') {
        if (b.kind === FACELING && MADE(e.kind)) {
          if (b.st !== 'run' && bd > 1.4) run(b, e.R);
        } else if (b.kind !== STILL_ONE) {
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
    if (e.kind === STALKER) e.t = -5;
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
    near = e.kind !== SWOLLEN && D < 0.95 && Math.abs(o.y - e.y) < 1.5 && touch(e, o);
  if (e.kind === SWOLLEN) {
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
