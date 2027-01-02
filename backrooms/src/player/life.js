// Dying, and the next one of you.
import { mapBreak, mapLose } from '../ui/map.js';
import * as voice from '../sound/voice.js';
import { floorY, inside } from '../world/gen/measure.js';
import { trace, hit } from '../light/trace.js';
import { game } from '../app/state.js';
import { $, clamp, save, store, world } from '../app/save.js';
import { player, ents, spent, torch } from '../live/here.js';
import { DR } from '../live/distances.js';
import { slide } from '../live/collision.js';
import { pitOf, vid } from '../creatures/voices.js';
import { risen, turnedIn } from '../creatures/turned.js';
import { centi, mass, reachOne, net } from '../app/kit.js';
import { due } from '../director/due.js';
import { note } from '../app/log.js';
import { arrive, gone } from '../camp/arrival.js';
import { berth, land } from '../camp/harbors.js';
import { say } from '../ui/say.js';
import { loseShots } from './interest.js';
import { MAP } from '../ui/papers.js';
import { lower } from './inhand.js';

export function stand(R) {
  for (let i = 0; i < 80; i++) {
    const x = R.x0 + (R.x1 - R.x0) * Math.random(),
      z = R.z0 + (R.z1 - R.z0) * Math.random();
    if (!inside(R, x, z, 0.6)) continue;
    const b = { x, z, R };
    slide(b, 0, 0, 0.3, 1.7, 0.5);
    if (Math.hypot(b.x - x, b.z - z) > 0.02) continue;
    let best = 0;
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * 6.283;
      trace(world, R, x, floorY(R, x, z) + 1.6, z, -Math.sin(a), 0, -Math.cos(a), 60, DR);
      if (hit.t > best) {
        best = hit.t;
        player.yaw = a;
      }
    }
    Object.assign(player, { x, y: floorY(R, x, z), z, R, pitch: 0 });
    return;
  }
  Object.assign(player, { x: R.x, z: R.z, R });
}
player.hp = clamp(save.hp || 100, 1, 100);

export function die(how) {
  if (!player.alive) return;
  player.alive = false;
  game.lostN = mapLose(MAP);
  game.lostP = loseShots();
  game.lostBy = save.n;
  game.dying = 0.001;
  player.spewed = how === 'spewed' || how === 'rain' ? 1 : 0;
  if (how === 'turned') risen();
  else if (player.spewed)
    turnedIn({
      x: +player.x.toFixed(2),
      z: +player.z.toFixed(2),
      r: player.R.id,
      n: save.n,
      t: save.tint || 0,
      p: +pitOf(save.n).toFixed(2),
      up: 1,
    }); /* nothing has to carry you anywhere: ten seconds and you are up again, where you fell */
  else
    save.dead.push({
      x: +player.x.toFixed(2),
      z: +player.z.toFixed(2),
      y: +player.y.toFixed(2),
      yaw: +(player.yaw + Math.PI).toFixed(2),
    });
  if (save.dead.length > 24) save.dead.shift();
  note('die ' + how);
  player.became = how === 'turned' || player.spewed ? save.n : 0;
  store();
}
export function next() {
  player.lift = null;
  player.melt = 0;
  if (!centi.netted && !net.pass('z', player)) centi.clear();
  due.centi = 480;
  if (!reachOne.netted && !net.pass('r', player)) reachOne.clear();
  due.reach = 600;
  player.shaft = null;
  if (!mass.netted && !net.pass('m', player)) mass.clear();
  due.mass = 600;
  mapBreak(MAP);
  lower('map');
  lower('book');
  lower('camera');
  player.hid = null;
  if (!save.turned?.some(q => q.n === save.n)) voice.drop(vid(save.n));
  save.n++;
  torch.on = false;
  $('lamp').classList.remove('on');
  save.stain = 0;
  for (const e of [...ents]) if (!e.net && !e.pl && !net.give(e)) e.gone();
  player.by = null;
  player.grab = player.hurt = player.wound = 0;
  player.hp = 100;
  let R = null;
  for (let i = 0; i < 60 && !R; i++) {
    const a = Math.random() * 6.283,
      d = 50 + Math.random() * 45,
      r = world.at(player.x + Math.cos(a) * d, player.z + Math.sin(a) * d);
    if (r && r.area > 12 && !r.nest && !r.fluid && !r.leak && r.mode !== 'off' && r.h > 2) R = r;
  }
  if (!land(berth())) arrive();
  else
    setTimeout(() => {
      const s = gone();
      if (s) say(s, 5600);
    }, 4200);
  player.sy = player.y;
  player.vy = 0;
  due.stalk = 260;
  save.x = player.x;
  save.y = player.y;
  save.z = player.z;
  game.calm = 90;
  spent.clear();
  store();
}
