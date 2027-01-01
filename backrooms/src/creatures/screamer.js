// What the screamer does.
import { HURTS, CALM } from './kinds.js';
import * as sound from '../sound/audio.js';
import { game } from '../app/state.js';
import { clamp } from '../app/save.js';
import { camera, uniforms } from '../render/renderer.js';
import { mFin } from '../render/frame.js';
import { bodies, leaks, loaded, ents, vis, player, tagv } from '../live/here.js';
import { hear } from '../live/distances.js';
import { top } from '../live/collision.js';
import { senses } from './senses.js';
import { clearSpot, touch } from './pathing.js';
import { Ent } from './ent.js';
import { out } from '../live/outside.js';
import { holding } from './holds.js';
import { lose, struck } from './blows.js';
import { loud } from '../game.js';
import { runStep, run } from './run.js';
import { net } from '../app/kit.js';
import { kc } from '../player/view.js';
import { note, stats } from '../app/log.js';
import { pick } from '../live/chance.js';
import { wrap } from '../core/math.js';

const PULSE = 0.44,
  SHRIEK = 3.96,
  GULP = 2; // seconds from one wave to the next, and how long it keeps it up
function answer(e) {
  // nobody was near enough to hear it. Something further off may be on its way all the same
  if (out(e.R) < 6 || ents.length > 16 || Math.random() > 0.5) return;
  const k = bodies[5] && Math.random() < 0.6 ? 5 : 3;
  if (!bodies[k]) return;
  const c = [...game.paths.values()].filter(
      p =>
        p.h > 2 &&
        p.d > 18 &&
        p.d < 46 &&
        loaded.has(p.R.id) &&
        !vis.has(p.R.id) &&
        !p.R.lev &&
        !p.R.camp &&
        !p.R.hm &&
        !p.R.foot.length &&
        p.R.h > 1.9,
    ),
    q = c.length && pick(c).R,
    s = q && clearSpot(q, q.x, q.z);
  if (!s) return;
  const n = new Ent(k, q, s.x, s.z);
  n.st = CALM[k];
  n.home = { x: s.x, y: n.y, z: s.z, R: q };
  ents.push(n);
  note('answered');
  loud(e.x, e.z, e.R, 72);
}
export let deaf = 0,
  daze = 0;
export function shock(dt) {
  // every game does this for itself, whoever is running the creature: the noise, the waves coming off it, and what they do to you
  const U = mFin.uniforms;
  let b = null,
    bd = 34;
  deaf = Math.max(0, deaf - dt / 7);
  game.dazeT += dt;
  if (!player.alive) game.dazeK = 0;
  daze = game.dazeK * clamp(1 - (game.dazeT - 1.1) / 2.1, 0, 1);
  U.uDz.value.set(daze, game.dazeK * Math.exp(-game.dazeT * 1.9) * clamp(1.6 - game.dazeT * 0.5, 0, 1), game.dazeT);
  for (const e of ents)
    if (!e.kind) {
      const g = e.rig,
        s = e.dead ? '' : e.st,
        to = (k, v, q) => {
          g[k] = (g[k] || 0) + clamp(v - (g[k] || 0), -dt * q, dt * q);
        };
      e.gt = s === 'gulp' ? (e.gt || 0) + dt : 0;
      if (s === 'gulp') {
        if (e.gt === dt) {
          sound.inhale(hear(e.x, e.y + 1.2, e.z, e.R), GULP);
          note('screamer fills up');
        }
        to('puff', 1.05 * Math.min(1, e.gt / 1.8) ** 0.8, 3);
        to('jaw', 0.22 + 0.1 * Math.sin(e.gt * 13), 3);
      } else if (s === 'shriek') {
        const u = ((e.waves?.t || 0) / PULSE) % 1;
        to('puff', 0.42 + 0.34 * Math.exp(-u * 4), 4);
        to('jaw', 1.05 - 0.12 * u, 14);
      } else {
        to('puff', 0, 1.6);
        to('jaw', s === 'melt' ? 0.9 : 0.03 + 0.03 * Math.sin(g.t * 1.4), 1.6);
      }
      e.u.uVar.value = g.puff || 0;
    }
  for (const e of ents) {
    if (e.kind) continue;
    const on = e.st === 'shriek' && !e.dead;
    if (!on && !e.waves) continue;
    const a = hear(e.x, e.y + 1.1, e.z, e.R);
    if (on && (!e.waves || e.waves.end < 99)) {
      e.waves = { t: 0, end: 99, p: -1, v: sound.blast(a, SHRIEK, PULSE) };
      note('screamer screams');
      const L = loaded.get(e.R.id);
      if (L) L.fl = Math.max(L.fl || 0, 2.4);
      if (!loud(e.x, e.z, e.R, 72) && !e.net) answer(e);
    }
    const B = e.waves,
      k = clamp(1.15 - a.d / 17, 0, 1) * Math.pow(0.8, a.hops || 0);
    B.t += dt;
    if (on && !B.hit && player.alive && a.d < 8.5 && (a.hops || 0) < 1.6) {
      const v = clamp((8.5 - a.d) / 3, 0, 1) * Math.pow(0.75, a.hops || 0);
      if (v > 0.15) {
        B.hit = 1;
        game.dazeT = 0;
        game.dazeK = v;
        deaf = 1;
        kc.jolt = Math.max(kc.jolt, v);
        sound.ears(1);
        note('dazed');
      }
    }
    if (on) {
      B.v?.at(a);
      const p = Math.floor(B.t / PULSE);
      if (p !== B.p) {
        B.p = p;
        if (player.alive && k > 0.02) {
          kc.jolt = Math.max(kc.jolt, 0.5 * k);
          game.tear = Math.max(game.tear, 0.55 * k);
          deaf = Math.max(deaf, k);
        }
      }
    } else if (B.end === 99) {
      B.end = B.t;
      B.v?.stop();
      if (player.alive && deaf > 0.3) sound.ears(deaf);
    }
    if (B.t > B.end + 2.4) {
      e.waves = null;
      continue;
    }
    if (a.d < bd && (a.hops || 0) < 3) {
      bd = a.d;
      b = e;
    }
  }
  U.uSk.value.w = 0;
  if (!b) return;
  {
    const h = b.rig.head;
    tagv.set(h ? h[0] : b.x, h ? h[1] : b.y + 1.3, h ? h[2] : b.z, 1);
  }
  tagv.applyMatrix4(camera.matrixWorldInverse);
  const D = -tagv.z;
  if (D < 0.3) return;
  const h = 2 * Math.tan((camera.fov * Math.PI) / 360) * D;
  U.uSk.value.set(0.5 + tagv.x / (h * camera.aspect), 0.5 + tagv.y / h, 1 / h, 1);
  U.uSkA.value.set(D, b.waves.t, Math.min(b.waves.end, 90), PULSE);
}
// it is not after you. But you are in its way, or it has nowhere left to go, and it has teeth. It takes what it can in passing and never stops for more
function nip(e, d, r) {
  if (
    uniforms.uT.value < (e.bit || 0) ||
    d > r ||
    !player.alive ||
    player.grab ||
    player.hid ||
    Math.abs(e.y - player.y) > 1.2 ||
    !touch(e, player)
  )
    return;
  e.bit = uniforms.uT.value + 1;
  const l = Math.max(0.05, d),
    x = (player.x - e.x) / l,
    z = (player.z - e.z) / l;
  note('screamer bit');
  if (net.own) {
    player.wound = 1;
    lose(HURTS[0]);
    net.struck(e, x, z);
  } else struck(0, x, z);
}
export const bolt = e => {
  e.tries = (e.tries || 0) + 1;
  run(e, player.R);
  e.st = e.way.length ? 'bolt' : 'stray';
  e.t = 0;
};
export function tickRem(e, dt) {
  e.door(dt);
  e.cool = Math.max(0, (e.cool || 0) - dt);
  if (e.foe) {
    e.foe = null;
    if (e.st === 'wait' || e.st === 'fold') {
      e.st = 'wake';
      e.t = 0;
    }
  }
  if (!['wait', 'wake', 'gulp', 'shriek', 'bolt', 'stray', 'fold', 'melt'].includes(e.st)) {
    e.st = 'wait';
    e.t = 0;
  }
  const d = Math.hypot(e.x - player.x, e.z - player.z),
    a = hear(e.x, e.y + 0.8, e.z, e.R),
    g = e.rig;
  e.snd?.at(a);
  e.t += dt;
  const wet = [...leaks.values()].find(l => l.R === e.R && l.a > 0.4 && Math.hypot(l.x - e.x, l.z - e.z) < l.r);
  if (e.st === 'wait') {
    e.sp = 0;
    if (a.d < 13) e.snd?.idle(0.5);
    const cl = !e.cool && d < 17 && senses(e, 0.8);
    if (cl) {
      e.st = 'wake';
      e.t = 0;
      sound.mood({ silence: 1, dread: 0, hurt: 0 });
      game.hush = 2;
    }
  } else if (e.st === 'wake') {
    g.look = [player.x, player.y + player.eye, player.z];
    g.fold = Math.max(0, 1 - e.t * 2.6);
    if (g.flip && e.t > 0.3) {
      const f = top(e.R, e.x, e.z, 0.1, e.y - 1, 0);
      e.vy = (e.vy || 0) + 16 * dt;
      e.y -= e.vy * dt;
      if (e.y < f + 0.9) {
        g.flip = 0;
        e.y = f;
        g.feet.forEach(q => {
          q.p = null;
        });
        sound.distant('slam', a);
      }
    } else if (e.t > 0.5 && !g.flip) {
      e.st = 'gulp';
      e.t = 0;
      stats.woke++;
    }
  } else if (e.st === 'gulp') {
    e.sp = 0;
    e.moved = 0;
    g.fold = Math.max(0, g.fold - dt * 2);
    g.pain = 0.3 + e.t * 0.35;
    g.look = [player.x, player.y + player.eye, player.z];
    g.yaw += wrap(Math.atan2(player.x - e.x, player.z - e.z) - g.yaw) * Math.min(1, dt * 4);
    if (e.t > GULP) {
      e.st = 'shriek';
      e.t = 0;
    }
  } // two seconds of it filling up. That is all the warning there is
  else if (e.st === 'shriek') {
    // it stays where it is. It tells everything else where you are
    e.sp = 0;
    e.moved = 0;
    g.reach = 0;
    g.fold = 0;
    g.look = [player.x, player.y + player.eye, player.z];
    const u = (e.t / PULSE) % 1;
    g.pain = 1.1 + 1.5 * Math.exp(-u * 5);
    g.yaw += wrap(Math.atan2(player.x - e.x, player.z - e.z) - g.yaw) * Math.min(1, dt * 5);
    if (e.t > SHRIEK) {
      e.tries = 0;
      bolt(e);
    }
  } else if (e.st === 'bolt') {
    g.reach = 0;
    g.pain = 0.5;
    g.fold += (clamp((2.0 - e.door(0)) / 0.8, 0, 0.9) - g.fold) * Math.min(1, dt * 9);
    runStep(e, dt, 7.4, 'stray');
    nip(e, Math.hypot(e.x - player.x, e.z - player.z), 0.8);
  } else if (e.st === 'stray') {
    e.sp = 0;
    e.moved = 0;
    nip(e, d, 1.15);
    if ((d < 12 || (!net.own && vis.has(e.R.id))) && e.tries < 4) bolt(e);
    else {
      e.st = 'fold';
      e.t = 0;
      e.cool = 45 + Math.random() * 40;
      game.calm = Math.max(game.calm, 60);
      note('screamer gone to ground');
    }
  } else if (e.st === 'fold') {
    e.sp = 0;
    g.reach = 0;
    g.look = null;
    g.fold = Math.min(1, e.t * 0.7);
    if (e.t > 3) {
      e.st = 'wait';
      e.stuck = 0;
    }
  } else if (e.st === 'hold') holding(e, d, dt);
  if (wet && e.st !== 'melt') {
    e.st = 'melt';
    e.t = 0;
    if (player.by === e) {
      player.grab = 0;
      player.by = null;
    }
    e.snd?.scream(1.1, 1.5);
    game.calm = 160;
  } // the real thing takes the memory of it apart
  if (e.st === 'melt') {
    g.pain = 3;
    e.sp = 0;
    g.reach = 0;
    g.fold = Math.min(1.35, e.t * 0.5);
    if (e.t > 1.6) e.snd?.hush(0.7);
    e.m.position.y = -Math.max(0, e.t - 1.4) * 0.4;
    if (e.t > 4.6) {
      e.gone();
      return;
    }
  }
}
