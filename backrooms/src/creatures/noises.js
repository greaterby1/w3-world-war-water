// What a noise does to everything that hears it.
import { swing } from '../bodies/kill.js';
import { floorY, ceilY } from '../world/gen/measure.js';
import { clamp, world } from '../app/save.js';
import { uniforms } from '../render/renderer.js';
import { player, ents } from '../live/here.js';
import { flood, hear } from '../live/distances.js';
import { glow, listen, noise, senses } from './senses.js';
import { clearSpot } from './pathing.js';
import { nav } from './navigate.js';
import { bolt } from './screamer.js';
import {
  CALM,
  NAME,
  NH,
  NW,
  SPD,
  HOSTILE,
  STILL_ONE,
  PERSON,
  STALKER,
  SMILER,
  TURNED,
  TANGLE,
  SWOLLEN,
  SCREAMER,
} from './kinds.js';
import { cry } from './voices.js';
import { unhand } from './killing.js';
import { TICK } from './minds.js';
import { run } from './run.js';
import { centi, reachOne, shop } from '../app/kit.js';
import { note } from '../app/log.js';
import { wrap } from '../core/math.js';

// ---- something made a noise over there
export function rout(o, x, z, why) {
  // it leaves, and once nobody can see it, it is gone
  const g = o.rig;
  if (player.by === o) {
    player.by = null;
    player.grab = 0;
  }
  if (o.on || o.climb) {
    o.drop();
    o.per = null;
  }
  g.fold = 0;
  g.flip = 0;
  o.foe = null;
  o.sw = null;
  o.lure = null;
  o.hark = null;
  if (o.load) unhand(o);
  const st = CALM[o.kind] ?? (o.kind === STILL_ONE ? 'pose' : 'wander'),
    R = world.at(x, z, o.y + 0.5, 1) || o.R;
  run(o, R);
  if (!o.way?.length) {
    o.st = st;
    o.t = 0;
    o.to = null;
    return;
  }
  o.mfl = st;
  o.routed = 1;
  o.lost = 9;
  note(NAME[o.kind] + why);
}
export function rainCall(x, z, R) {
  // it sounds like the rain. What the rain made comes to it, and nothing else stays to find out
  const own = k => k > 6 && k < 10;
  loud(x, z, R, 42, own);
  if (!R.camp && !R.way) {
    centi.noise(x, z, R);
    reachOne.flee(x, z);
  }
  const f = flood(R, x, z, 42, 0.3);
  for (const e of [...ents]) {
    if (
      e.net ||
      e.pl ||
      e.dead ||
      e.mfl ||
      e.lifted ||
      e.kind === PERSON ||
      e.show ||
      own(e.kind) ||
      ['hold', 'melt', 'bolt'].includes(e.st)
    )
      continue;
    const p = f.get(e.R.id);
    if (!p || Math.max(p.h ? p.d : 0, Math.hypot(e.x - x, e.z - z)) > 40) continue;
    if (!e.kind && ['gulp', 'shriek'].includes(e.st)) {
      e.tries = 0;
      bolt(e);
    } else rout(e, x, z, ' ran from the rain');
  }
}
export function loud(x, z, R, far = 34, only) {
  // glass, or a tank bouncing. Everything that hears it and isn't already looking at somebody goes to see
  if (R.camp || R.way || R.lab) return 0;
  if (!only) {
    centi.noise(x, z, R);
    reachOne.noise(x, z, R);
  }
  const f = flood(R, x, z, far, 0.3),
    c = clearSpot(R, x, z, 3) || { x, z };
  let n = 0;
  for (const e of ents) {
    if (only && !only(e.kind)) continue;
    if (
      e.net ||
      e.pl ||
      e.dead ||
      e.load ||
      e.mfl ||
      e.foe ||
      e.lifted ||
      e.sw ||
      e.spot ||
      !e.kind ||
      !HOSTILE(e.kind) ||
      !TICK[e.kind] ||
      ['hold', 'wake', 'rouse', 'bristle', 'face', 'melt', 'flee'].includes(e.st)
    )
      continue;
    if (['hunt', 'lunge'].includes(e.st) && (e.kind === STALKER ? e.blind : e.lost) < 1.2) continue;
    if (
      (e.kind === SMILER && glow(R, c.x, c.z) > 0.4) ||
      (e.kind === TURNED && glow(R, c.x, c.z) > 0.42) ||
      (e.kind === TANGLE && R.D !== 'classic')
    )
      continue;
    const p = f.get(e.R.id);
    if (!p || Math.max(p.h ? p.d : 0, Math.hypot(e.x - x, e.z - z)) > far - 2) continue;
    const l = {
      x: c.x,
      y: floorY(R, c.x, c.z),
      z: c.z,
      R,
      t: 0,
      w: 0.3 + Math.random() * 0.6,
      at: 0,
      go: 0,
      v: far > 40 ? 0.85 : 0.55,
    };
    if (e.lure) {
      l.w = e.lure.w;
      l.go = e.lure.go;
    }
    e.lure = l;
    e.route = null;
    n++;
  }
  if (n) note(n + ' went to look');
  return n;
}
const IDLE = {
  0: ['search'],
  5: ['prowl'],
  6: ['lurk'],
  7: ['wander', 'home', 'stand'],
  8: ['wander', 'home', 'stand'],
  9: ['wander', 'home', 'stand'],
  12: ['still', 'walk'],
};
export function heedful(e, dt) {
  // it heard something, not well enough to come: it stops, and turns round to look. If you are still standing there, that is that
  e.hq2 = (e.hq2 || 0) - dt;
  if (!IDLE[e.kind]?.includes(e.st) || e.on || e.climb || e.rig.flip) {
    e.hark = null;
    return false;
  }
  if (senses(e, 1.5)) {
    e.hark = null;
    return false;
  }
  const n = player.alive ? noise() : 0;
  if (
    n > 2 &&
    !(e.bored > 0) &&
    (e.hark || e.hq2 < 0) &&
    Math.hypot(e.x - player.x, e.z - player.z) < n * 2.6 &&
    listen(e, hear(e.x, e.y + 0.8, e.z, e.R)) < n * 2.6
  ) {
    if (!e.hark) {
      e.hark = { t: 0 };
      note(NAME[e.kind] + ' turned to listen');
    }
    e.hark.x = player.x;
    e.hark.y = player.y + 1.4;
    e.hark.z = player.z;
  }
  const h = e.hark;
  if (!h) return false;
  h.t += dt;
  if (h.t > 2.8) {
    e.hark = null;
    e.hq2 = 3 + Math.random() * 3;
    e.rig.look = null;
    return false;
  }
  const g = e.rig;
  e.sp = 0;
  e.moved = 0;
  e.snd?.at(hear(e.x, e.y + 1, e.z, e.R));
  g.reach = 0;
  g.look = [h.x, h.y, h.z];
  if (h.t > 0.25) g.yaw += wrap(Math.atan2(h.x - e.x, h.z - e.z) - g.yaw) * Math.min(1, dt * 3);
  return true;
}
function maul(e, dt) {
  // it has found who was talking
  const b = e.kind ? shop.decoy(e) : null;
  if (!b) {
    e.bt = 0;
    return false;
  }
  const g = e.rig,
    l = Math.hypot(b.x - e.x, b.z - e.z) || 0.05,
    fx = (e.x - b.x) / l,
    fz = (e.z - b.z) / l;
  e.bt = (e.bt || 0) + dt;
  e.sp = 0;
  e.moved = 0;
  e.snd?.at(hear(e.x, e.y + 1, e.z, e.R));
  g.look = [b.x, b.y + 1.5, b.z];
  g.yaw += wrap(Math.atan2(-fx, -fz) - g.yaw) * Math.min(1, dt * (e.kind === SWOLLEN ? 1.5 : 6));
  const s = e.bt - 0.45;
  if (s > 0 && s < 0.75) {
    const q = (g.act = swing(e.kind, s, { x: b.x, y: b.y, z: b.z, eye: 1.6 }, fx, fz));
    e.hAt = uniforms.uT.value;
    g.reach += (q.reach - (g.reach || 0)) * Math.min(1, dt * 22);
  }
  if (s > 0.28) {
    cry(e, hear(e.x, e.y + 1, e.z, e.R), 1);
    shop.strike(b, -fx, -fz);
    e.bt = 0;
    note(NAME[e.kind] + ' broke the lure');
  }
  return true;
}
export function lured(e, dt) {
  // true while it is on its way there, or standing about where it was
  const l = e.lure;
  if (!l) return false;
  const g = e.rig,
    done = () => {
      e.lure = null;
      e.route = null;
      e.to = null;
      e.per = null;
      e.t = 0;
      e.sp = 0;
      e.moved = 0;
      e.lost = 9;
      e.last = null;
      e.nerve2 = 0;
      e.saw = 0;
      e.nt = 0;
      g.reach = 0;
      g.look = null;
      e.st = CALM[e.kind] ?? 'wander';
      if (e.kind === SCREAMER) {
        e.st = 'search';
        e.srch = 3;
      }
      if (e.kind === STALKER) e.mem = { x: e.x, y: e.y, z: e.z, R: e.R };
    };
  if (senses(e, 1)) {
    const st = e.st;
    done();
    if (e.kind === SCREAMER && st === 'wait') {
      e.st = 'wait';
    }
    e.last = { x: player.x, y: player.y, z: player.z, R: player.R };
    e.lost = 0;
    if (e.kind === STALKER) e.mem = e.last;
    return false;
  } // that was you
  if (l.w <= 0 && maul(e, dt)) return true;
  l.t += dt;
  e.snd?.at(hear(e.x, e.y + 1, e.z, e.R));
  g.reach = 0;
  g.pain = 0;
  const turn = k => {
    g.yaw += wrap(Math.atan2(l.x - e.x, l.z - e.z) - g.yaw) * Math.min(1, dt * k);
  };
  if (l.w > 0) {
    l.w -= dt;
    e.sp = 0;
    e.moved = 0;
    if (!e.on && !e.climb && !g.flip) {
      g.look = [l.x, l.y + 1, l.z];
      turn(3);
    }
    return true;
  }
  if (!l.go) {
    l.go = 1;
    if (e.on || e.climb) e.drop();
    if (g.flip) {
      g.flip = 0;
      g.feet.forEach(q => {
        q.p = null;
      });
    }
    e.per = null;
    e.to = null;
    g.low = 0;
    g.face = 0;
  }
  if (e.kind === STALKER) {
    if (!e.climb) {
      const h = Math.min(e.door(dt), ceilY(e.R, e.x, e.z) - e.y);
      g.fold += (clamp((2.42 - h) / 1.71, 0.06, 1) - g.fold) * Math.min(1, dt * 8);
    }
  } else {
    g.fold += (0 - g.fold) * Math.min(1, dt * 5);
    if (!e.up) e.door(dt);
  }
  if (l.t > (l.v > 0.6 ? 40 : 26)) {
    done();
    return true;
  }
  if (!l.at) {
    const was = { x: e.x, y: e.y, z: e.z, R: e.R },
      dim = e.kind === SMILER ? 0.4 : e.kind === TURNED ? 0.42 : 9;
    g.look = [l.x, l.y + 0.6, l.z];
    if (
      nav(e, l, SPD[e.kind] * (l.v || 0.55), dt, 0.26, NH[e.kind], NW[e.kind]) ||
      (!e.climb && e.R === l.R && Math.hypot(e.x - l.x, e.z - l.z) < 1.1)
    )
      l.at = 0.001;
    if (
      (glow(e.R, e.x, e.z) > dim && glow(was.R, was.x, was.z) <= dim) ||
      (e.kind === TANGLE && e.R.D !== 'classic' && was.R.D === 'classic')
    ) {
      Object.assign(e, was);
      e.moved = 0;
      e.route = null;
      l.at = 0.001;
    }
    e.sp = e.moved / dt;
    return true;
  }
  l.at += dt;
  e.sp = 0;
  e.moved = 0;
  const s = g.yaw + Math.sin(l.at * 1.5) * 1.1;
  g.yaw += Math.sin(l.at * 0.9 + e.x) * dt * 0.7;
  g.look = [e.x + Math.sin(s) * 2.5, e.y + 0.9 + Math.sin(l.at * 1.1) * 0.5, e.z + Math.cos(s) * 2.5];
  if (l.at > 7) done();
  return true;
}
