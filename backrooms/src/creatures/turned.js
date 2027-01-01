// The dead who get up again.
import * as voice from '../sound/voice.js';
import { Doll } from '../bodies/ragdoll.js';
import { floorY, inside } from '../world/gen.js';
import { occluders } from '../light/trace.js';
import { Rig } from '../bodies/body.js';
import * as sound from '../sound/audio.js';
import { game } from '../app/state.js';
import { JOIN, WID, clamp, save, world } from '../app/save.js';
import { bodies, leaks, loaded } from '../live/streaming.js';
import { player } from '../player/player.js';
import { flood, hear } from '../live/distances.js';
import { inView, los, vis } from '../render/visibility.js';
import { ents, facing, glow, senses, sight, spent } from './senses.js';
import { cellAt, clearSpot, grid, touch } from './pathing.js';
import { Ent } from './ent.js';
import { out } from './spawning.js';
import { nav } from './navigate.js';
import { seenBy } from './stalker.js';
import { grab } from './blows.js';
import { NH, NW, SPD, fright, holding, net, note, openLeak, say, stain3, stats, wrap } from '../game.js';

// What came in with the rain does not leave you where you fall. You don't see that part: only, later, the marks, and who is standing at the end of them
export const vid = n => 'voice' + (JOIN ? 'j' : WID) + n,
  pitOf = n => 0.86 + 0.5 * ((n * 0.618) % 1);
export function risen() {
  if (net.on && !net.alone(player.x, player.z, 45)) {
    const k = player.by;
    setTimeout(() => {
      if (k && ents.includes(k) && !k.dead && !k.net && !player.alive) net.give(k);
    }, 2600);
  }
  if (net.on && !net.alone(player.x, player.z, 45))
    return turnedIn({
      x: +player.x.toFixed(2),
      z: +player.z.toFixed(2),
      r: player.R.id,
      n: save.n,
      t: save.tint || 0,
      p: +pitOf(save.n).toFixed(2),
      up: 1,
    }); // your friends can see it get up where it fell
  const f = flood(player.R, player.x, player.z, 60, 1.2);
  let b = null,
    m = 1e9;
  for (const [id, l] of leaks) {
    const p = f.get(id);
    if (p && !l.R.camp && p.d < m) {
      m = p.d;
      b = p;
    }
  }
  if (!b)
    b = [...f.values()]
      .filter(
        p =>
          p.d > 4 &&
          p.d < 26 &&
          !p.R.camp &&
          !p.R.lev === !player.R.lev &&
          p.R.area > 7 &&
          p.R.h > 2 &&
          !p.R.foot.length,
      )
      .sort((p, q) => Math.abs(p.d - 12) - Math.abs(q.d - 12))[0];
  const R = b ? b.R : player.R;
  if (b && !leaks.has(R.id) && loaded.has(R.id)) openLeak(R, 90);
  const L = [[R.x, R.z, R]];
  for (let k = b; k && k.via; k = f.get(k.from)) L.push([k.via.x, k.via.z, world.room(k.from)]);
  L.push([player.x, player.z, player.R]);
  let n = 0;
  for (let i = L.length - 1; i > 0 && n < 70; i--) {
    const [ax, az, A1] = L[i],
      [bx, bz] = L[i - 1],
      l = Math.hypot(bx - ax, bz - az),
      a = Math.atan2(bx - ax, bz - az);
    for (let s = 0.2; s < l && n < 70; s += 0.38 + Math.random() * 0.3, n++) {
      const x = ax + ((bx - ax) * s) / l + (Math.random() - 0.5) * 0.16,
        z = az + ((bz - az) * s) / l + (Math.random() - 0.5) * 0.16,
        q = inside(A1, x, z, 0.1) ? A1 : inside(L[i - 1][2], x, z, 0.1) ? L[i - 1][2] : null;
      if (q && loaded.has(q.id) && cellAt(grid(q), x, z) === 0)
        stain3(x, floorY(q, x, z), z, a, 0.1 + Math.random() * 0.14, 2, q);
    }
  } // where it dragged you
  const c = clearSpot(R, R.x, R.z),
    Z = c ? { x: c.x, z: c.z, R } : player;
  turnedIn({
    x: +Z.x.toFixed(2),
    z: +Z.z.toFixed(2),
    r: Z.R.id,
    n: save.n,
    t: save.tint || 0,
    p: +pitOf(save.n).toFixed(2),
  });
  note('dragged to the rain, ' + n + ' marks');
}
export function turnedIn(d) {
  (save.turned ||= []).push(d);
  if (save.turned.length > 8) {
    const o = save.turned.shift();
    if (o.n > 0) voice.drop(vid(o.n));
  }
}
export function lay(d, p) {
  // your own body, where you left it
  const R = p.R;
  if (R.camp || !inside(R, d.x, d.z, 0.2)) return;
  const e = new Ent(10, R, d.x, d.z);
  e.pio = d.n;
  e.pit = d.p || 1;
  e.u.uVar.value = 4 + ((d.t || 0) % 4);
  e.u.uSuit.value = d.t || 0;
  e.rig.yaw = (d.x * 7) % 6.28;
  e.rig.p = [e.x, e.y, e.z];
  e.rig.update(0.016, 0);
  e.rig.furn = (R.occ || occluders(R)).filter(o => Math.hypot(o[0] - e.x, o[1] - e.z) < 2.6 + Math.max(o[4], o[5]));
  e.dead = 60;
  e.lie = 1;
  e.fallTo = (d.z * 5) % 6.28;
  e.doll = new Doll(e.rig, [Math.sin(e.fallTo), Math.cos(e.fallTo)], 1.1);
  for (let i = 0; i < 90 && !e.doll.done; i++) e.doll.step(1 / 30);
  e.doll.done = 1;
  e.doll.hit = 2;
  const c = e.doll.p[1];
  if (inside(R, c[0], c[2], 0.1)) {
    e.x = c[0];
    e.z = c[2];
  }
  stain3(e.x, floorY(R, e.x, e.z), e.z, 1, 0.5, 3, R);
  ents.push(e);
  note('your body');
}
export function wake(e, by) {
  // the same body, on its feet. by: whose game is running it, if not this one
  if (e.wake) return;
  const g = e.rig,
    c = clearSpot(e.R, e.x, e.z, 1.4) || e,
    y = Math.atan2(e.x - player.x, e.z - player.z);
  e.wake = 1;
  e.by = by;
  e.stand = Object.assign(new Rig(10, g.g), {
    clamp: g.clamp,
    lim: g.lim,
    surf: g.surf,
    yaw: y,
    p: [c.x, floorY(e.R, c.x, c.z), c.z],
  });
  for (let i = 0; i < 12; i++) e.stand.update(1 / 60, 0);
  e.u.uVar.value = 4 + (e.u.uVar.value % 4);
  if (!e.pio && !e.vk) {
    e.pio = -(save.lostN = (save.lostN || 0) + 1);
    if (!by)
      turnedIn({
        x: +c.x.toFixed(2),
        z: +c.z.toFixed(2),
        r: e.R.id,
        n: e.pio,
        t: e.u.uVar.value % 4,
        p: +(e.pit || 1).toFixed(2),
        up: 1,
      });
  }
  note('a body got up');
  sound.cloth();
}
export function rising(e, dt) {
  const g = e.stand,
    D = e.doll,
    a = hear(e.x, e.y + 0.6, e.z, e.R),
    u = D.up || 0;
  g.look = [g.p[0] + Math.sin(g.yaw) * 0.9, g.p[1] + 0.95, g.p[2] + Math.cos(g.yaw) * 0.9];
  g.update(dt, 0);
  e.u.uSoak.value = Math.min(1, e.u.uSoak.value + dt * 0.3);
  const up = D.raise(dt, g);
  for (const [t, f] of [
    [0.35, () => sound.cloth()],
    [1.3, () => sound.snap(0.35 / (1 + a.d * 0.3))],
    [2.2, () => sound.ow(a, (e.pit || 1) * 0.8, 0.45)],
    [3.1, () => sound.snap(0.5 / (1 + a.d * 0.3))],
  ])
    if (u < t && D.up >= t) f();
  if (u < 1.6 && D.up >= 1.6)
    for (const q of game.scouts)
      if (
        !q.dead &&
        !q.net &&
        Math.hypot(q.x - e.x, q.z - e.z) < 14 &&
        los(q.R, q.x, q.y + 1.6, q.z, e.x, e.y + 0.9, e.z)
      )
        fright(q, e, 1);
  if (!up) return;
  Object.assign(e, {
    x: g.p[0],
    y: g.p[1],
    z: g.p[2],
    rig: g,
    kind: 13,
    dead: 0,
    doll: null,
    stand: null,
    wake: 0,
    lie: 0,
    scout: 0,
    rise: 0,
    st: 'back',
    t: 0,
    hp: undefined,
    foe: null,
    oy: g.yaw,
    tw: 0,
    vy: 0,
    last: null,
    lost: 99,
    eyed: 1.5,
    to: null,
    route: null,
    way2: null,
    un: 0,
    sp: 0,
    moved: 0,
    vt: 5 + Math.random() * 8,
    fed: 120,
    home: farHome(e, g),
  });
  e.u.uB.value = g.m;
  e.u.uSoak.value = 1;
  game.scouts = game.scouts.filter(q => q !== e);
  const d = save.turned?.find(q => q.n === e.pio);
  if (d) d.up = 1;
  if (e.by) {
    e.net = e.by;
    e.by = null;
  }
}
function farHome(e, g) {
  // it goes off into the dark by itself, and away from the door it came in by
  let b = null,
    m = out(e.R) < 7 ? -1 : 1e9;
  if (m < 0)
    for (const p of flood(e.R, g.p[0], g.p[2], 45, 1.55).values()) {
      const s = out(p.R) - glow(p.R, p.R.x, p.R.z) * 2;
      if (p.d > 9 && !p.R.foot.length && p.R.area > 5 && !p.R.camp && s > m) {
        const c = clearSpot(p.R, p.R.x, p.R.z);
        if (c) {
          m = s;
          b = { x: c.x, y: floorY(p.R, c.x, c.z), z: c.z, R: p.R };
        }
      }
    }
  return b || { x: g.p[0], y: g.p[1], z: g.p[2], R: e.R };
}
export function returned() {
  if (!save.turned || !player.alive) return;
  for (const d of save.turned) {
    const key = 'turn' + d.n,
      p = game.paths.get(d.r);
    if (!d.up) {
      if (
        p &&
        p.d < 40 &&
        loaded.has(d.r) &&
        !(
          vis.has(d.r) &&
          inView(d.x, floorY(p.R, d.x, d.z) + 0.3, d.z) &&
          los(player.R, player.x, player.y + player.eye, player.z, d.x, floorY(p.R, d.x, d.z) + 0.3, d.z)
        ) &&
        bodies[10] &&
        net.mine(p.R) &&
        !spent.has(key) &&
        !ents.some(e => e.pio === d.n)
      ) {
        spent.add(key);
        lay(d, p);
      }
      continue;
    }
    if (
      game.calm > 0 ||
      spent.has(key) ||
      !p ||
      !bodies[13] ||
      ents.some(e => e.pio === d.n || (net.on && e.vk && e.vk === net.key(d.n))) ||
      ents.filter(e => e.kind === 13).length > 1
    )
      continue;
    let b = null,
      m = 1e9;
    for (const q of game.paths.values()) {
      const R = q.R;
      if (
        q.d < 7 ||
        q.d > 32 ||
        !loaded.has(R.id) ||
        vis.has(R.id) ||
        R.camp ||
        R.foot.length ||
        !R.lev !== !p.R.lev ||
        R.area < 5 ||
        R.h < 2 ||
        out(R) < 2 ||
        !net.mine(R)
      )
        continue;
      const s = Math.hypot(R.x - d.x, R.z - d.z);
      if (s > 28 || s > m || glow(R, R.x, R.z) > 0.32) continue;
      const c = clearSpot(R, R.x, R.z);
      if (c) {
        m = s;
        b = { R, c };
      }
    } // the nearest dark to where it happened
    if (!b) continue;
    spent.add(key);
    const e = new Ent(13, b.R, b.c.x, b.c.z);
    e.st = 'back';
    e.home = { x: e.x, y: e.y, z: e.z, R: b.R };
    e.rig.yaw = Math.random() * 6.28;
    e.pio = d.n;
    e.u.uVar.value = 4 + ((d.t || 0) % 4);
    e.u.uSuit.value = d.t || 0;
    e.pit = d.p || 1;
    ents.push(e);
    note('pioneer ' + d.n + ' again');
  }
}
export function echo1(e, a) {
  const id = e.pio > 0 ? vid(e.pio) : e.vk,
    p = e.pit || 1;
  if (!id) return sound.ow(a, p * 0.93);
  voice.sound(id, sound.decode).then(c => {
    stats.own = c ? 'yours' : 'made up';
    c ? sound.again(a, c) : sound.ow(a, p * 0.93);
  });
}
export function tickTurned(e, dt) {
  // from behind it is one of you. It would like it to stay that way until you are close enough, or stop looking
  const d = Math.hypot(e.x - player.x, e.z - player.z),
    g = e.rig,
    a = hear(e.x, e.y + 1.6, e.z, e.R),
    same = Math.abs(e.y - player.y) < 1.5;
  e.t += dt;
  g.pain = 0;
  if (e.st === 'hold') {
    holding(e, d, dt);
    save.stain = Math.min(0.98, save.stain + dt * 0.04);
    return;
  }
  const face = (x, z, k) => {
    g.yaw += wrap(Math.atan2(x, z) - g.yaw) * Math.min(1, dt * k);
  };
  e.vt = (e.vt ?? 5 + Math.random() * 25) - dt;
  if (e.vt < 0) {
    e.vt = 30 + Math.random() * 40;
    if (e.st === 'back' && a.d < 34) {
      echo1(e, a);
      note('your voice');
    }
  }
  const kn = senses(e, 1.1),
    saw = d < 30 && player.alive && seenBy(e);
  if (kn || saw) {
    e.last = { x: player.x, y: player.y, z: player.z, R: player.R };
    e.lost = 0;
  } else e.lost = (e.lost ?? 99) + dt;
  if (e.st === 'hunt') {
    g.pain = 0.5;
    g.look = [e.last.x, e.last.y + 1.5, e.last.z];
    e.door(dt);
    const got = nav(e, e.last, SPD[13] * clamp(e.t * 1.6, 0.2, 1), dt, 0.26, NH[13], NW[13]);
    e.sp = e.moved / dt;
    g.reach = clamp(2.2 - d, 0, 1);
    if (d < 0.9 && same && player.alive && touch(e, player)) grab(e, 1);
    else if ((got && e.lost > 2.5) || e.lost > 8) {
      e.st = 'back';
      e.t = 0;
      g.reach = 0;
      e.vt = Math.min(e.vt, 12);
    }
    return;
  }
  g.reach = Math.max(0, (g.reach || 0) - dt * 3);
  if (e.st === 'face') {
    e.sp = 0;
    e.moved = 0;
    g.look = [player.x, player.y + player.eye, player.z];
    face(player.x - e.x, player.z - e.z, 9);
    if (e.t > 1.05) {
      e.st = 'hunt';
      e.t = 0;
      e.last = { x: player.x, y: player.y, z: player.z, R: player.R };
      e.lost = 0;
    }
    return;
  }
  if (player.alive && same && touch(e, player) && ((saw && d < 3.2) || (kn && d < 2.4))) {
    e.st = 'face';
    e.t = 0;
    e.vt = 30 + Math.random() * 40;
    echo1(e, a);
    note('it turned round');
    if (e.pio > 0 && !net.own && !e.known) {
      e.known = 1;
      say('The suit says Pioneer ' + e.pio + '. You read their notes.', 4200);
    }
    return;
  }
  // Once you have seen it, it does not move at all. It only turns round when you have been gone a while. If you are not there it has lost you. If it ever finds itself looking at you, it knows you know
  const ahead = () => {
      g.look = [e.x + Math.sin(g.yaw) * 0.9, e.y + 0.95, e.z + Math.cos(g.yaw) * 0.9];
    },
    met =
      player.alive &&
      same &&
      facing(e) &&
      d < sight(e) &&
      (e.R === player.R || los(e.R, e.x, e.y + 1.6, e.z, player.x, player.y + player.eye * 0.8, player.z));
  if (saw && !e.spot) {
    e.spot = 1;
    e.met = 0;
    note('turned one seen');
  }
  if (e.spot) {
    e.sp = 0;
    e.moved = 0;
    e.eyed = 1;
    if (saw) {
      e.away = 0;
      e.turnAt = 2.8 + Math.random() * 2.2;
    } else e.away = (e.away || 0) + dt;
    e.met = met ? (e.met || 0) + dt : 0;
    if (e.met > 0.35) {
      e.spot = 0;
      e.st = 'face';
      e.t = 0.45;
      e.vt = 30 + Math.random() * 40;
      echo1(e, a);
      note('it knows you saw it');
      return;
    }
    if (e.away > e.turnAt) {
      const T = e.last || player,
        w = wrap(Math.atan2(T.x - e.x, T.z - e.z) - g.yaw);
      g.yaw += w * Math.min(1, dt * 2.6);
      if (e.away > e.turnAt + 3.2) {
        e.spot = 0;
        e.last = null;
        e.lost = 99;
        e.eyed = 1.5;
        note('it lost you');
      }
    }
    ahead();
    return;
  }
  if ((e.eyed = (e.eyed || 0) - dt) > 0) {
    e.sp = 0;
    e.moved = 0;
    return;
  }
  const was = { x: e.x, y: e.y, z: e.z, R: e.R },
    dim = q => glow(q.R, q.x, q.z) < 0.42,
    home = e.home,
    back = e.lost > 5 && home && (e.R !== home.R || Math.hypot(e.x - home.x, e.z - home.z) > 0.6);
  if (e.last && e.lost < 5 && d > 1) {
    if (d >= 16) g.look = [e.last.x, e.last.y + 1.5, e.last.z];
    if (e.wait > 0) {
      e.wait -= dt;
      e.sp = 0;
      e.moved = 0;
      return d < 16 ? face(e.x - player.x, e.z - player.z, 5) : undefined;
    }
    e.door(dt);
    const bw = d < 16;
    if (bw) {
      g.yaw += Math.PI;
      if (e.oy !== undefined) e.oy += Math.PI;
    }
    nav(e, e.last, 1.25, dt, 0.26, NH[13], NW[13]);
    if (bw) {
      g.yaw -= Math.PI;
      if (e.oy !== undefined) e.oy -= Math.PI;
      ahead();
    }
    /* the last of the way it comes backwards, so that whenever you look, it is only somebody's back */ if (
      !dim(e) &&
      dim(was)
    ) {
      Object.assign(e, was);
      e.moved = 0;
      e.route = null;
      e.wait = 1.5;
    }
    e.sp = e.moved / dt;
  } // it closes in, but not into the light
  else if (back) {
    g.look = null;
    e.door(dt);
    nav(e, home, 1.1, dt, 0.26, NH[13], NW[13]);
    e.sp = e.moved / dt;
    if (e.sp < 0.02 && (e.jam = (e.jam || 0) + dt) > 8) {
      e.jam = 0;
      e.home = { x: e.x, y: e.y, z: e.z, R: e.R };
    }
  } else {
    e.sp = 0;
    e.moved = 0;
    if (d < 16) face(e.x - player.x, e.z - player.z, 4);
    ahead();
  }
}
