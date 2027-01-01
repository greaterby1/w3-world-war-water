// Being held, and getting loose.
import { KILL, eyes, pose } from '../bodies/kill.js';
import { ceilY, inside } from '../world/gen.js';
import { trace, hit } from '../light/trace.js';
import * as sound from '../sound/audio.js';
import { $, world } from '../app/save.js';
import { uniforms } from '../render/renderer.js';
import { player } from '../player/player.js';
import { DR, hear } from '../live/distances.js';
import { slide } from '../live/collision.js';
import { torch } from './senses.js';
import { echo1 } from './turned.js';
import { wrap } from '../game.js';

export function holding(e, d, dt, v = player, copy) {
  // it has somebody. The whole thing runs off one clock, for whoever is watching
  const g = e.rig,
    T = uniforms.uT.value;
  e.sp = 0;
  e.moved = 0;
  g.pain = 1;
  g.fold = 0;
  g.low = 0;
  g.face = 0;
  if (!KILL[e.kind]) return;
  if (!e.hf || !(T - (e.hAt ?? -9) < 0.4)) {
    e.ht = 0;
    const l = Math.max(0.05, d),
      s = v.yaw || 0;
    e.hf = d > 0.15 ? [(e.x - v.x) / l, (e.z - v.z) / l] : [-Math.sin(s), -Math.cos(s)];
    trace(world, v.R, v.x, v.y + 0.5, v.z, -e.hf[0], 0, -e.hf[1], 4, DR);
    e.hb = hit.t - 0.28;
    e.hc = ceilY(v.R, v.x, v.z) - v.y;
  }
  e.hAt = T;
  e.ht += dt;
  const [fx, fz] = e.hf,
    E = (e.hE = eyes(e.kind, e.ht, v, fx, fz, e.hb, e.hc)),
    q = E.c,
    a = (g.act = pose(e.kind, e.ht, E, fx, fz, v.y));
  g.reach += (a.reach - (g.reach || 0)) * Math.min(1, dt * 14);
  g.look = a.look;
  let y = Math.atan2(-fx, -fz) - g.yaw;
  g.yaw += wrap(y) * Math.min(1, dt * 12);
  if (!copy) {
    const b = { x: e.x, y: e.y, z: e.z, R: e.R },
      k = Math.min(1, dt * 7),
      on = Math.min(q.b || 0, Math.max(0, e.hb)) * 0.55;
    slide(b, (v.x + fx * (q.gap - on) - e.x) * k, (v.z + fz * (q.gap - on) - e.z) * k, 0.16, 0.6, 0.5, 0.3);
    if (inside(b.R, b.x, b.z, 0)) Object.assign(e, b);
  }
}
export const letgo = e => {
  if (e.rig.act && uniforms.uT.value - (e.hAt ?? -9) > 0.15) {
    e.rig.act = null;
    e.hE = null;
  }
};
export let kc = { k: 0, x: 0, y: 0, z: 0, roll: 0, i: 0, jolt: 0 };
export function beats(e, t) {
  const L = KILL[e.kind]?.beats || [];
  while (kc.i < L.length && t >= L[kc.i][0]) {
    const n = L[kc.i++][1],
      a = { ...hear(e.x, e.y + 1, e.z, e.R), d: 0.7 };
    if (n === 'floor') {
      sound.hit(1);
      sound.cloth();
      kc.jolt = 1;
      player.hurt = Math.max(player.hurt, 0.3);
    } else if (n === 'hit') {
      sound.hit(1);
      kc.jolt = 0.8;
      player.hurt = Math.min(0.8, player.hurt + 0.2);
    } else if (n === 'bite') {
      sound.wet(1.2);
      sound.snap(0.6);
      kc.jolt = 0.9;
      player.hurt = Math.min(1, player.hurt + 0.4);
    } else if (n === 'snap') {
      sound.snap(1.2);
      kc.jolt = 0.7;
      player.hurt = Math.min(1, player.hurt + 0.3);
    } else if (n === 'wet') {
      sound.wet(1);
      kc.jolt = 0.25;
    } else if (n === 'cloth') sound.cloth();
    else if (n === 'own') echo1(e, a);
    else if (n === 'voice') e.snd?.scream(1.2, 1);
    else if (n === 'click') sound.tick(a, 1.2);
    else if (n === 'hiss') sound.hiss(a, 1.1);
    else if (n === 'growl') sound.growl(a, 1.3);
    else if (n === 'wire') {
      sound.crackle(a, 1.6);
      kc.jolt = 0.3;
    } else if (n === 'dark' && torch.on) {
      torch.on = false;
      $('lamp').classList.remove('on');
      sound.crackle(a, 0.8);
    }
  }
}
