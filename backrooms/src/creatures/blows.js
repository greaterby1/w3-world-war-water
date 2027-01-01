// Hitting you: blows, damage and blood.
import * as voice from '../sound/voice.js';
import { HURTS, NAME, NH, RAIN, SPD, STALKER } from './kinds.js';
import { swing, BLOW } from '../bodies/kill.js';
import { floorY, inside } from '../world/gen/measure.js';
import * as sound from '../sound/audio.js';
import { TOUCH, save } from '../app/save.js';
import { uniforms } from '../render/renderer.js';
import { player } from '../live/here.js';
import { sting } from '../player/player.js';
import { hear } from '../live/distances.js';
import { slide } from '../live/collision.js';
import { touch } from './pathing.js';
import { cry, pitOf, vid } from './voices.js';
import { unhide } from '../player/hiding.js';
import { net } from '../app/kit.js';
import { kc } from '../player/view.js';
import { say } from '../ui/say.js';
import { stain3 } from '../live/stains.js';
import { note } from '../app/log.js';
import { wrap } from '../core/math.js';
import { lower } from '../player/inhand.js';

// It hits you until the next one would finish you. Then it keeps you
export const hurtNow = k => player.hp <= (HURTS[k] ?? 50),
  lose = n => {
    player.hp = Math.max(1, player.hp - n);
  },
  REST = { 0: 1.35, 3: 1.4, 5: 1.05, 6: 1.5, 7: 1.2, 8: 1.9, 9: 1.6, 12: 1.6, 13: 1.3, 2: 0.8 };
export function grab(e, v) {
  if (!hurtNow(e.kind)) {
    const l = Math.max(0.05, Math.hypot(player.x - e.x, player.z - e.z));
    e.sw = { t: 0, hit: 0, x: (player.x - e.x) / l, z: (player.z - e.z) / l };
    return;
  }
  e.sw = null;
  e.st = 'hold';
  e.t = 0;
  player.grab = 0.01;
  player.by = e;
  sting(v);
}
export function swiping(e, dt) {
  const s = e.sw;
  if (!s) return false;
  const g = e.rig,
    d = Math.hypot(player.x - e.x, player.z - e.z),
    l = Math.max(0.05, d),
    fx = (e.x - player.x) / l,
    fz = (e.z - player.z) / l,
    a = hear(e.x, e.y + 1, e.z, e.R);
  s.t += dt;
  e.t += dt;
  e.sp = 0;
  e.moved = 0;
  e.snd?.at(a);
  if (!player.alive) s.t = 9;
  g.look = [player.x, player.y + player.eye, player.z];
  g.fold = 0;
  g.low = 0;
  g.face = 0;
  if (s.t < 0.5) g.yaw += wrap(Math.atan2(-fx, -fz) - g.yaw) * Math.min(1, dt * 10);
  if (s.t < 0.75 && d < 3) {
    const q = (g.act = swing(e.kind, s.t, player, fx, fz));
    e.hAt = uniforms.uT.value;
    g.reach += (q.reach - (g.reach || 0)) * Math.min(1, dt * 22);
  } else g.reach = Math.max(0, (g.reach || 0) - dt * 4);
  if (s.t < BLOW && d > 0.6) {
    const ox = e.x,
      oz = e.z;
    slide(
      e,
      s.x * SPD[e.kind] * dt,
      s.z * SPD[e.kind] * dt,
      /* it has committed: get out of the line of it */ 0.2,
      NH[e.kind],
      0.5,
      0.45,
    );
    e.moved = Math.hypot(e.x - ox, e.z - oz);
    e.sp = e.moved / dt;
  }
  if (s.t >= BLOW && !s.hit) {
    s.hit = 1;
    const al = (player.x - e.x) * s.x + (player.z - e.z) * s.z,
      side = Math.abs((player.x - e.x) * s.z - (player.z - e.z) * s.x);
    if (
      player.alive &&
      (d < 0.5 || (al > -0.2 && al < 1.35 && side < 0.5)) &&
      Math.abs(e.y - player.y) < 1.7 &&
      touch(e, player)
    ) {
      note(NAME[e.kind] + ' hit');
      if (net.own) {
        player.wound = 1;
        lose(HURTS[e.kind] ?? 50);
        net.struck(e, -fx, -fz);
      } else struck(e.kind, -fx, -fz);
    } else {
      note(NAME[e.kind] + ' missed');
      sound.cloth();
    }
    cry(e, a, 0.8);
  }
  if (s.t > BLOW + REST[e.kind] * (s.hit ? 1 : 0.6)) {
    e.sw = null;
    e.last = { x: player.x, y: player.y, z: player.z, R: player.R };
    e.lost = 0;
    e.t = 0.3;
    if (e.kind === STALKER) {
      e.st = 'stalk';
      e.t = -5;
      e.nerve = 0;
      g.reach = 0;
    }
  }
  return true;
}
export function struck(k, x, z) {
  if (!player.alive || player.grab || player.R.camp) return;
  if (player.hid) unhide();
  const first = !save.hit;
  player.wound = 1;
  lose(HURTS[k] ?? 50);
  player.hurt = Math.max(player.hurt, 0.45 + (HURTS[k] ?? 50) / 150);
  player.vx += x * 6.5;
  player.vz += z * 6.5;
  kc.jolt = 1;
  kc.side = Math.random() < 0.5 ? -1 : 1;
  lower('camera');
  if (k === 5 || !k) {
    sound.wet(1);
    sound.snap(0.5);
  } else sound.hit(1.1);
  {
    const n = save.n;
    if (!voice.catchIt(vid(n), net.live(), b => net.cast(n, b)))
      sound.ow({ x: player.x, y: player.y + 1.5, z: player.z, d: 0.5, hops: 0 }, pitOf(n), 0.8);
  }
  if (RAIN(k)) {
    sound.sizzle(0.8);
    save.stain = Math.min(0.95, save.stain + 0.05);
  }
  sting(0.6);
  for (let i = 0; i < 5; i++) drip(0.5);
  if (first) {
    save.hit = 1;
    say(
      (TOUCH ? 'HIT' : 'E') +
        ' kicks. It puts the small ones down for a moment. For anything bigger, pick up a chair and press it again. When you have too little left to take a hit, whatever catches you will not let go.',
      6800,
    );
  }
}
export function drip(r) {
  const a = Math.random() * 6.283,
    X = player.x + Math.cos(a) * r * Math.random(),
    Z = player.z + Math.sin(a) * r * Math.random();
  if (inside(player.R, X, Z, 0.05))
    stain3(X, floorY(player.R, X, Z), Z, a, 0.02 + Math.random() ** 2 * 0.05, 2, player.R);
}
