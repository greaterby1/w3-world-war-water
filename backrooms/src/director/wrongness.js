// Places that are wrong, and what they do to you.
import { mapRoom, mapBreak, mapMark } from '../ui/map.js';
import { floorY } from '../world/gen/measure.js';
import * as sound from '../sound/audio.js';
import { game } from '../app/state.js';
import { $, clamp, store, world } from '../app/save.js';
import { viewfinder } from '../render/frame.js';
import { leaks, loaded, ents, player, keys } from '../live/here.js';
import { flood } from '../live/distances.js';
import { centi, mass, reachOne, shop, fans, net } from '../app/kit.js';
import { note } from '../app/log.js';
import { say } from '../ui/say.js';
import { MAP, rec } from '../ui/papers.js';
import { bookOn } from '../ui/notebook.js';
import { HOSTILE, PERSON } from '../creatures/kinds.js';
import { chalk, jobs } from '../app/systems.js';
import { stand } from '../game.js';
import { secure, secured, tickHarbor } from '../camp/harbors.js';

let odd = 0;
export function tickWrong(dt) {
  // inside a wrong place the picture slips now and then, and there are floors that will not take your weight
  chalk.tick(dt);
  jobs.tick(dt);
  shop.tick(dt);
  fans.tick(dt);
  tickHarbor();
  const R = player.R;
  game.tear = Math.max(0, game.tear - dt * 5);
  if (R.an && (odd -= dt) < 0) {
    odd = 5 + Math.random() * 17;
    game.tear = 0.6 + Math.random() * 0.4;
    sound.wrong(0.35);
  }
  const s = R.soft,
    on =
      s &&
      player.alive &&
      !player.grab &&
      !player.hid &&
      Math.hypot(player.x - s.x, player.z - s.z) < s.r &&
      Math.abs(player.y - floorY(R, player.x, player.z)) < 0.25;
  player.sink = clamp((player.sink || 0) + (on ? dt / 2.6 : -dt * 1.6), 0, 1);
  if (on) {
    player.vx *= 1 - Math.min(0.9, dt * 9 * player.sink);
    player.vz *= 1 - Math.min(0.9, dt * 9 * player.sink);
    game.tear = Math.max(game.tear, player.sink * 0.8);
    if (!s.said) {
      s.said = 1;
      sound.wrong(0.8);
      say('The floor is letting go of you. Get off it.', 2600);
    }
  } else if (s && player.sink === 0) s.said = 0;
  if (player.sink >= 1) through();
}
export function through() {
  // out through the floor, and into some other room
  player.sink = 0;
  game.fade = game.fadeTo = 0;
  let N = null;
  for (let i = 0; i < 90 && !N; i++) {
    const a = Math.random() * 6.283,
      d = 28 + Math.random() * 40,
      r = world.at(player.x + Math.cos(a) * d, player.z + Math.sin(a) * d);
    if (r && r.area > 12 && !r.camp && !r.an && !r.nest && !r.leak && !r.fluid && r.mode !== 'off' && r.h > 2) N = r;
  }
  if (!N) N = player.R;
  for (const e of [...ents]) if (!e.scout && e.kind !== PERSON && !e.net && !net.give(e)) e.gone();
  mapBreak(MAP);
  stand(N);
  player.sy = player.y;
  player.vy = player.vx = player.vz = 0;
  sound.wrong(1.2);
  game.wait = true;
  game.fallen = 1;
  game.paths = flood(player.R, player.x, player.z, 48);
  note('fell through');
}

export function verdict(R) {
  const L = leaks.get(R.id);
  if (mass.has(R) || mass.creeping(R) || centi.inRoom(R) || reachOne.inRoom(R)) return 'not safe';
  if (R.camp) return 'camp';
  if (R.an) return 'wrong';
  if ((L && (L.a > 0.05 || L.pud > 0.1)) || R.fluid) return 'wet';
  if (ents.some(e => !e.dead && HOSTILE(e.kind) && (e.R === R || (game.paths.get(e.R.id)?.d ?? 99) < 9)))
    return 'not safe';
  if (R.harbor) return 'harbor';
  if (R.area < 8 || R.wid < 1.9 || R.h < 2.1) return 'too small';
  if (!R.lights.some(l => l.L[1] > 1) || (loaded.get(R.id)?.avg ?? 1) < 0.035) return 'no light';
  if (R.hi - R.lo > 1.2) return 'not level';
  return 'fit';
}
export function tickRec(dt) {
  const on =
      (keys.KeyR || keys.rmb || keys.nb) &&
      !player.R.lab &&
      !viewfinder.up &&
      !bookOn &&
      game.playing &&
      player.alive &&
      !player.grab &&
      !game.wait,
    dot = $('rec');
  if (!on) {
    rec.k = 0;
    rec.id = null;
    rec.done = 0;
    dot.style.opacity = 0;
    return;
  }
  if (rec.done) return;
  const id = player.R.id;
  if (id !== rec.id) {
    rec.id = id;
    rec.k = 0;
    rec.w = 0;
  }
  if (MAP.r[id]?.v && !(player.R.harbor && !secured(id))) {
    rec.done = 1;
    say('This room is already marked: ' + MAP.r[id].v + '.', 2200);
    return;
  }
  rec.k += dt / 2.6;
  if ((rec.w -= dt) < 0) {
    rec.w = 0.55;
    sound.pencil();
  }
  dot.style.opacity = 1;
  dot.style.background = `conic-gradient(#e4e3dc ${Math.min(1, rec.k) * 360}deg,rgba(255,255,255,.14) 0)`;
  if (rec.k >= 1) {
    rec.done = 1;
    dot.style.opacity = 0;
    {
      if (mapRoom(MAP, player.R)) MAP.r[player.R.id].p = 1;
      const v = verdict(player.R),
        m = MAP.r[player.R.id];
      mapMark(m, v);
      if (v === 'wrong') {
        say(jobs.mark(player.R), 5200);
        sound.shutter && sound.thud({ d: 1, hops: 0, x: player.x, y: player.y, z: player.z }, 0.35);
      } else if (v === 'harbor') {
        delete m.p; // it is on their list the moment you have checked it
        delete m.q;
        say(secure(player.R), 5600);
        sound.chirp({ d: 1, hops: 0, x: player.x, y: player.y + 1.4, z: player.z });
      } else
        say(
          v === 'fit'
            ? 'Fit for people. It counts once it is on the board at camp.'
            : v === 'camp'
              ? 'This is where you came in.'
              : {
                  wet: 'Not fit. The rain has been here.',
                  'not safe': 'Not fit. Something is close.',
                  'too small': 'Not fit. Too small to live in.',
                  'no light': 'Not fit. No light.',
                  'not level': 'Not fit. The floor will not hold a bed.',
                }[v],
        );
      note('surveyed ' + v);
    }
    game.mapT = 0;
    store();
  }
}
