// What the hider does.
import { floorY } from '../world/gen.js';
import * as sound from '../sound/audio.js';
import { clamp, world } from '../app/save.js';
import { shut } from '../live/streaming.js';
import { player } from '../player/player.js';
import { hear } from '../live/distances.js';
import { los } from '../render/visibility.js';
import { VIEW, glow, listen, noise, sight, torch } from './senses.js';
import { touch } from './pathing.js';
import { out } from './spawning.js';
import { comeDown, goPerch, nav, perch } from './navigate.js';
import { hideFrom, lieIn } from './stalker.js';
import { HOSTILE, RAIN, grab, holding, net, note, pick } from '../game.js';

export function tickLost(e, dt) {
  // Far off it wanders. Nearer, it hides. If it sees you it comes, but mostly it listens.
  const d = Math.hypot(e.x - player.x, e.z - player.z),
    dy = Math.abs(e.y - player.y),
    g = e.rig,
    a = hear(e.x, e.y + 0.8, e.z, e.R),
    nz = player.alive ? noise() : 0,
    heard = nz > 0 && listen(e, a) < Math.min(15, nz * 2.2),
    busy = e.st === 'hunt' || e.st === 'hold' || e.st === 'listen';
  e.t += dt;
  const front = ((player.x - e.x) * Math.sin(g.yaw) + (player.z - e.z) * Math.cos(g.yaw)) / (d || 1),
    eyes =
      player.alive &&
      !(g.face > 0.5) &&
      d < Math.min(sight(e), player.crouch > 0.5 ? 2.2 : 7) &&
      (e.on || front > VIEW) &&
      (e.R === player.R ||
        los(e.R, e.x + g.N[0] * 0.4, e.y + 0.8, e.z + g.N[2] * 0.4, player.x, player.y + player.eye * 0.8, player.z));
  e.saw = clamp((e.saw || 0) + (eyes ? dt : -dt * 0.4), 0, 1);
  if (heard || eyes) {
    e.last = { x: player.x, y: player.y, z: player.z, R: player.R };
    e.lost = 0;
  } else e.lost = (e.lost || 0) + dt;
  e.cry = (e.cry ?? 2) - dt;
  if (e.cry < 0 && !busy) {
    e.cry = 5 + Math.random() * 11;
    if (a.d < 22) sound.whimper(a);
  }
  const lying = e.st === 'await',
    near =
      !lying ||
      d < 0.9 ||
      (player.R === e.R && d < 2.5 && (nz > 1.5 || e.saw > 0.3)) ||
      (e.saw > 0.7 &&
        (d < 2.5 ||
          torch.k >
            0.5)); /* lying in wait, it lets you come to it. Creep past and it may not know. Put a light on it and it knows */
  if (
    !busy &&
    near &&
    player.alive &&
    !e.climb &&
    (e.saw > 0.5 || (lying && d >= 0.9) || (heard && (net.own ? d : a.d) < Math.min(7, nz)) || (d < 0.9 && dy < 1.2))
  ) {
    if (e.on) e.drop();
    e.per = null;
    e.to = null;
    e.st = 'hunt';
    e.t = 0;
    e.last ||= { x: player.x, y: player.y, z: player.z, R: player.R };
    sound.hiss(a, 1);
    note('hider attacked');
  }
  const crawl = ['creep', 'await', 'hide', 'perch', 'rise', 'hunt', 'hold'].includes(e.st);
  g.low = crawl;
  g.look =
    e.lost < 2 && e.last && d < 13
      ? [e.last.x, e.last.y + 1.4, e.last.z]
      : e.st === 'listen'
        ? [
            e.x + Math.sin(g.yaw + Math.sin(e.t * 1.7) * 1.3) * 3,
            e.y + 1.2 + Math.sin(e.t * 2.9) * 0.8,
            e.z + Math.cos(g.yaw + Math.sin(e.t * 1.7) * 1.3) * 3,
          ]
        : null;
  if (crawl || busy) {
    if (d < 9) e.cry = Math.max(e.cry, 4);
    if (e.st === 'await') {
      e.br = (e.br ?? 2) - dt;
      if (e.br < 0) {
        e.br = 5 + Math.random() * 4;
        if (a.d < 9) sound.whimper({ ...a, d: a.d * 1.7 });
      }
    }
    /* holding its breath, nearly: the one warning you get */ g.face = 0;
    g.fold = 0;
    if (e.st === 'hunt') {
      const got = nav(e, e.last, 4.7 * clamp(e.t * 3, 0.2, 1), dt, 0.22, 0.75, 0.5);
      e.sp = e.moved / dt;
      g.reach = clamp(1.5 - d, 0, 1);
      if (d < 0.85 && dy < 1.4 && player.alive && e.t > 0.25 && touch(e, player)) grab(e, 0.8);
      else if ((got && e.lost > 0.5) || e.lost > 7 || (e.moved < 0.001 && e.lost > 2)) {
        e.st = 'listen';
        e.t = 0;
        e.saw = 0;
      }
    } else if (e.st === 'listen') {
      e.sp = 0;
      e.moved = 0;
      g.reach = 0;
      if (heard || e.saw > 0.4) {
        e.st = 'hunt';
        e.t = 0;
        if (Math.random() < 0.6) sound.hiss(a, 0.8);
      } else if (e.t > 5) {
        e.st = 'hide';
        e.t = 0;
        e.to = null;
        note('hider lost you');
      }
    } else if (e.st === 'hold') holding(e, d, dt);
    else if (e.st === 'perch') {
      e.sp = 0;
      e.moved = 0;
      if (e.lost < 3 && e.last) e.face(e.last.x - e.x, e.last.y + 1 - e.y, e.last.z - e.z, dt, 0.8);
      if (e.lost > 16 && a.d > 11) {
        comeDown(e);
        e.st = 'down';
        e.t = 0;
      }
    } else if (e.st === 'creep') {
      const m = e.am,
        near = e.R === m.R && Math.hypot(m.x - e.x, m.z - e.z) < 0.6;
      if (near) {
        const k = Math.min(1, dt * 3),
          x = e.x,
          z = e.z;
        e.x += (m.x - e.x) * k;
        e.z += (m.z - e.z) * k;
        e.y = floorY(e.R, e.x, e.z);
        e.sp = Math.hypot(e.x - x, e.z - z) / dt;
        if (e.sp < 0.05) {
          e.st = 'await';
          e.t = 0;
          e.sp = 0;
          e.moved = 0;
          e.br = 2;
          note('hider waiting');
        }
      } else {
        nav(e, m, 2.1, dt, 0.22, 0.75, 0.5);
        e.sp = e.moved / dt;
      }
      e.jm = e.sp > 0.15 ? 0 : (e.jm || 0) + dt;
      if (e.st === 'creep' && e.jm > 3) {
        e.jm = 0;
        const t = e.t;
        if (lieIn(e)) e.t = t + 4;
      }
      if (e.st === 'creep' && e.t > 26) {
        e.st = 'hide';
        e.t = 0;
        e.to = null;
        e.noam = 60;
      }
    } else if (e.st === 'await') {
      const m = e.am;
      e.sp = 0;
      e.moved = 0;
      e.face(m.dx - e.x, 0, m.dz - e.z, dt, 1.4);
      if (!g.look) g.look = [m.dx, e.y + Math.min(1.1, m.o.h * 0.7), m.dz];
      if (e.t > 75 && d > 14) {
        e.st = 'roam';
        e.t = 1;
        e.to = null;
        e.noam = 40;
      }
    } else if (e.st === 'hide') {
      if (e.climb) {
        e.scale(dt, 2.4);
        return;
      }
      if (!e.to && !(e.noam > 0) && Math.random() < 0.6 && lieIn(e)) return;
      if (!e.to) e.to = hideFrom(e);
      if (!e.to || nav(e, e.to, 3.1, dt, 0.22, 0.75, 0.5) || e.t > 9) {
        e.per = perch(e.R, e);
        e.st = e.per ? 'rise' : 'cower';
        e.t = 0;
        e.to = null;
      }
      e.sp = e.moved / dt;
    } else if (goPerch(e, 2.2, dt, 0.75)) {
      e.st = 'perch';
      e.sp = 0;
      note('hider perched');
    } else {
      e.sp = e.moved / dt;
      if (e.t > 9 && !e.climb) {
        e.per = null;
        e.st = 'hide';
        e.t = 0;
      }
    }
    return;
  }
  g.reach = 0;
  g.face = clamp((g.face || 0) + (e.st === 'cower' ? 1.6 : -0.7) * dt, 0, 1);
  if (e.st === 'down') {
    g.low = 1;
    if (e.climb) {
      e.scale(dt, 1.8);
      e.sp = 1;
    } else {
      e.st = 'roam';
      e.to = null;
      e.t = 0;
    }
  } else if (e.st === 'roam') {
    e.noam = (e.noam ?? 8 + Math.random() * 12) - dt;
    if (e.noam < 0) {
      e.noam = 20;
      if (d < 45 && lieIn(e)) return;
    }
    if (heard && !e.climb) {
      e.st = 'hide';
      e.t = 0;
      e.to = null;
      return;
    }
    stroll(e, 0.75, dt, 1.5);
  } else {
    e.sp = 0;
    e.moved = 0;
    if (heard) e.t = 0;
    else if (e.t > 9) {
      e.st = 'roam';
      e.to = null;
      e.t = 1;
    }
  }
}
export function stroll(e, v, dt, h, w = 0.5) {
  // from room to room, for no reason anyone will find out
  if (!e.to || e.t > 26 || nav(e, e.to, v, dt, 0.24, h, w)) {
    e.sp = 0;
    e.moved = 0;
    if (e.t > 0) {
      const o = e.R.opens
        .filter(q => q.pass && q.h > h && !shut(q) && q.base <= e.R.base + 1 && !q.stair)
        .map(q => world.other(e.R, q))
        .filter(
          q =>
            q &&
            !q.way &&
            !q.foot.length &&
            !(q.hm && HOSTILE(e.kind) && !RAIN(e.kind)) &&
            !(e.dim && glow(q, q.x, q.z) > 0.3),
        );
      const hs = HOSTILE(e.kind) && o.length && out(e.R) < 7,
        q = hs ? o.reduce((a, b) => (out(b) + Math.random() * 0.5 > out(a) + 0.25 ? b : a)) : o.length ? pick(o) : e.R;
      /* nothing settles near the camp */ e.to = { x: q.x, z: q.z, y: floorY(q, q.x, q.z), R: q };
      e.t = -2 - Math.random() * 6;
    }
  }
  e.sp = e.moved / dt;
  if (e.sp < 0.02) {
    e.jam = (e.jam || 0) + dt;
    if (e.jam > 9) {
      e.jam = 0;
      e.to = null;
      e.t = 1;
    }
  } else e.jam = 0;
}
