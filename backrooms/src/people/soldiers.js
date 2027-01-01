// The soldiers.
import { hurtIt } from '../player/fight.js';
import { arm, fire } from '../bodies/soldier.js';
import { floorY } from '../world/gen/measure.js';
import * as shaders from '../render/shaders.js';
import * as sound from '../sound/audio.js';
import { MASS, NAME, RAIN, HOSTILE, HOUND, TURNED, PERSON } from '../creatures/kinds.js';
import { game } from '../app/state.js';
import { clamp } from '../app/save.js';
import { mk, uniforms } from '../render/renderer.js';
import { bodies, doors, loaded, ents, player } from '../live/here.js';
import { hear } from '../live/distances.js';
import { slide } from '../live/collision.js';
import { los } from '../render/visibility.js';
import { glow } from '../creatures/senses.js';
import { clearSpot } from '../creatures/pathing.js';
import { Ent } from '../creatures/ent.js';
import { nav } from '../creatures/navigate.js';
import { cry } from '../creatures/voices.js';
import { kill } from '../creatures/killing.js';
import { spray } from '../creatures/fallen.js';
import { campRoom, camped, room0 } from '../camp/places.js';
import { fright, recruit, tickScout } from './scouts.js';
import { centi, mass, reachOne, net } from '../app/kit.js';
import { rout } from '../game.js';
import { note } from '../app/log.js';
import { wrap } from '../core/math.js';

// ---- the soldier. He does not go far. He shoots until it leaves, and now and then until it doesn't

export function posted(C) {
  // half a second at a time. There is only ever one
  if (
    (game.soldT -= 0.5) > 0 ||
    ents.some(e => e.sold && !e.dead && e.pat === undefined) ||
    !bodies[10] ||
    !loaded.has(C.id) ||
    !(game.paths.get(C.id)?.d < 44)
  )
    return;
  const Y = room0('way'),
    g = Y.gate,
    late = game.sold0 && !game.seal && loaded.has(Y.id),
    s = late ? { x: g.x + g.nx * 0.35, z: g.z + g.nz * 0.35 } : clearSpot(C, C.x, C.z, 6);
  if (!s || (game.sold0 && !late)) return;
  game.sold0 = 0; /* the first one was already here, and still is if you only walked away. After a death the next one comes the way you did */
  const e = new Ent(10, late ? Y : C, s.x, s.z);
  Object.assign(e, { scout: 1, sold: 1, come: late ? 1 : 0, st: 'rest', t: -10, gl: 5, pit: 0.82, hp: 400 });
  e.u.uVar.value = 8;
  e.rig.yaw = late ? Math.atan2(g.nx, g.nz) : Math.random() * 6.28;
  arm(e, mk, shaders);
  ents.push(e);
  note(late ? 'soldier came through' : 'soldier posted');
}
export function enter(o) {
  // somebody from outside. Only one at a time fits in that corridor, and the door has to be shut behind you first
  const C = campRoom(),
    Y = room0('way'),
    g = Y.gate;
  if (
    game.seal ||
    !bodies[10] ||
    !loaded.has(Y.id) ||
    !loaded.has(C.id) ||
    player.R.way ||
    player.R.lab ||
    camped(C) ||
    !(game.paths.get(C.id)?.d < 30) ||
    ents.some(e => e.R === Y && !e.dead)
  )
    return null;
  const s = { x: g.x + g.nx * 0.35, z: g.z + g.nz * 0.35 },
    e = o.pat !== undefined ? soldier(Y, s, o.pat) : recruit(Y, s);
  e.come = 1;
  e.ct = 0;
  e.rig.yaw = Math.atan2(g.nx, g.nz);
  note(o.pat !== undefined ? 'patrol came through' : 'crew came through');
  return e;
}
export function soldier(R, s, i) {
  const e = new Ent(10, R, s.x, s.z);
  Object.assign(e, { scout: 1, sold: 1, pat: i, st: 'rest', t: -3, gl: 5, pit: 0.74 + ((i * 0.37) % 0.2), hp: 400 });
  e.u.uVar.value = 8;
  e.rig.yaw = Math.random() * 6.28;
  arm(e, mk, shaders);
  ents.push(e);
  return e;
}
export function coming(e, dt) {
  // out of the frame, down the corridor, and in through the door
  const Y = room0('way'),
    q = Y.steel,
    C = campRoom(),
    ed = Y.edges.find(k => k.opens.some(z => z.o === q || z.o.id === q.id)),
    d = doors.get(q.id);
  e.t += dt;
  e.ct = (e.ct || 0) + dt;
  e.rig.look = null;
  const far = (e.x - q.x) * ed.nx + (e.z - q.z) * ed.nz;
  let k = 0;
  if (e.R.camp && far < -1.1) {
    e.come = 0;
    e.st = 'rest';
    e.t = -4;
    e.to = null;
    return;
  }
  if (e.ct < 1.2 || (far < 1.1 && far > 0.3 && d && d.an < 1)) {
    e.sp = 0;
    e.moved = 0;
    if (d && d.lock) {
      d.lock = false;
      d.to = 1.5;
    }
  } else {
    k = far > 0.75 ? 0.6 : -1.5;
    const x = q.x + ed.nx * k,
      z = q.z + ed.nz * k;
    e.way2 = null;
    e.nv = 1;
    e.nR = e.R;
    e.nx = x;
    e.nz = z;
    e.go(x, z, 1.5, dt, 0.2, 1.5, 0.5);
    e.sp = e.moved / dt;
  }
  if (e.ct > 25) {
    const s = clearSpot(C, C.x, C.z, 6);
    if (s) {
      e.R = C;
      e.x = s.x;
      e.z = s.z;
      e.y = floorY(C, s.x, s.z);
    }
    e.come = 0;
  }
}
export function summon(o) {
  const C = campRoom(),
    near = Math.hypot(o.x - C.x, o.z - C.z) <= 42;
  for (const e of ents)
    if (
      e.sold &&
      !e.crew &&
      !e.dead &&
      !e.net &&
      !e.come &&
      e !== o &&
      (e.pat === undefined ? near : Math.hypot(o.x - e.x, o.z - e.z) < 36)
    ) {
      e.call = { x: o.x, y: o.y, z: o.z, R: o.R };
      e.ct = 0;
      e.to = null;
      note('soldier called');
    }
}
export function shotAt(o, x, z) {
  // whoever is running it decides what that does to it
  if (o.dead || !ents.includes(o)) return;
  const g = o.rig;
  g.pain = 1;
  o.hits = (o.hits || 0) + 1;
  spray(o.R, o.x, o.y + 1, o.z, Math.atan2(o.x - x, o.z - z), 3);
  if (Math.random() < 0.5) cry(o, hear(o.x, o.y + 1, o.z, o.R), 1);
  o.shots = (o.shots || 0) + 1;
  if (hurtIt(o, 13.4)) return kill(o, { kind: 10, x, z });
  /* the hound and what used to be one of us go down quickly. The rest mostly leave first */ if (o.mfl) return;
  if ((o.kind === HOUND || o.kind === TURNED) && Math.hypot(o.x - x, o.z - z) < 9) return;
  /* close to, those two keep coming, and that is what kills them */ if (
    o.hits < (o.kind === TURNED ? 4 : RAIN(o.kind) ? 5 : o.kind === HOUND ? 4 : 2)
  )
    return;
  o.hits = 0;
  o.routs = (o.routs || 0) + 1;
  rout(o, x, z, ' ran from the soldier');
}
const inLine = (e, o, d) => {
  const ux = (o.x - e.x) / d,
    uz = (o.z - e.z) / d,
    hit = p => {
      const a = (p.x - e.x) * ux + (p.z - e.z) * uz;
      return a > 0.2 && a < d + 1 && Math.abs((p.x - e.x) * uz - (p.z - e.z) * ux) < 0.5;
    };
  return (player.alive && hit(player)) || ents.some(q => q !== e && q.kind === PERSON && !q.dead && hit(q));
};
export function tickSoldier(e, dt) {
  const g = e.rig,
    C = campRoom();
  e.aimAt = null;
  if (e.come) return coming(e, dt);
  {
    const b = e.st !== 'run' && ents.find(o => o.foe === e && !o.dead && Math.hypot(o.x - e.x, o.z - e.z) < 1.7);
    e.felt = b ? (e.felt || 0) + dt : 0;
    if (e.felt > 0.6) g.yaw += clamp(wrap(Math.atan2(b.x - e.x, b.z - e.z) - g.yaw), -dt * 2, dt * 2);
  }
  /* he finds out what is behind him the hard way */ if (e.st === 'yell' || e.st === 'run') return tickScout(e, dt);
  if (mass.on && !e.R.camp) {
    const c = mass.creeping(e.R);
    if (c) {
      e.call = null;
      return fright(e, { kind: MASS, x: c.d.x, y: c.y, z: c.d.z, R: c.R });
    }
  }
  if ((e.look1 = (e.look1 ?? 0) - dt) < 0) {
    e.look1 = 0.15;
    const a = g.yaw + (g.hy?.[0] || 0),
      fx = Math.sin(a),
      fz = Math.cos(a);
    let b = null,
      m = 21;
    for (const o of ents) {
      if (
        o.dead ||
        !HOSTILE(o.kind) ||
        o.mfl ||
        (o.net && o.st === 'run') ||
        (o.kind === TURNED && o.st === 'back') ||
        Math.abs(o.y - e.y) > 6
      )
        continue;
      const x = o.x - e.x,
        z = o.z - e.z,
        d = Math.hypot(x, z);
      if (
        d > m ||
        (x * fx + z * fz) / (d || 1) < 0.34 ||
        (d > 6 && glow(o.R, o.x, o.z) < 0.06) ||
        !los(e.R, e.x, e.y + 1.5, e.z, o.x + o.rig.N[0] * 0.4, o.y + 0.9, o.z + o.rig.N[2] * 0.4)
      )
        continue;
      m = d;
      b = o;
    }
    if (!b && centi.on && centi.self.shown !== undefined && centi.self.R && !(centi.lost > uniforms.uT.value)) {
      const o = centi.self,
        x = o.x - e.x,
        z = o.z - e.z,
        d = Math.hypot(x, z);
      if (
        d < 13 &&
        Math.abs(o.y + 0.9 - e.y) < 5 &&
        (x * fx + z * fz) / (d || 1) > 0.34 &&
        (d < 4 || glow(o.R, o.x, o.z) > 0.12) &&
        los(e.R, e.x, e.y + 1.5, e.z, o.x, o.y + 0.85, o.z)
      )
        b = o;
    }
    for (const o of reachOne.targets()) {
      const x = o.x - e.x,
        z = o.z - e.z,
        d = Math.hypot(x, z);
      if (
        d < Math.min(m, 16) &&
        Math.abs(o.y - e.y) < 6 &&
        (d < 1.5 || (x * fx + z * fz) / (d || 1) > 0.34) &&
        los(e.R, e.x, e.y + 1.5, e.z, o.x, o.y, o.z)
      ) {
        m = d;
        b = o;
      }
    }
    e.mark = b;
  }
  const o = e.mark;
  if (
    o &&
    !o.dead &&
    !o.mfl &&
    !(o.net && o.st === 'run') &&
    (ents.includes(o) ||
      (o.hand && reachOne.targets().includes(o)) ||
      (o === centi.self && centi.on && !(centi.lost > uniforms.uT.value)))
  ) {
    const d = Math.max(0.3, Math.hypot(o.x - e.x, o.z - e.z)),
      off = wrap(Math.atan2(o.x - e.x, o.z - e.z) - g.yaw);
    if (e.st !== 'aim') {
      e.st = 'aim';
      e.at1 = 0.5;
      e.n1 = 0;
      note('soldier aims at ' + NAME[o.kind]);
    }
    e.t += dt;
    e.sp = 0;
    e.moved = 0;
    g.reach = 0;
    e.door(dt);
    g.yaw += off * Math.min(1, dt * 7);
    e.aimAt = [
      o.x + o.rig.N[0] * 0.4,
      o.y + (o.hand ? 0 : o.up ? 1.2 : o === centi.self ? 0.9 : 0.65),
      o.z + o.rig.N[2] * 0.4,
    ];
    g.look = e.aimAt;
    if (d < 2.4) {
      const b = { x: e.x, y: e.y, z: e.z, R: e.R };
      slide(b, ((e.x - o.x) / d) * dt * 1.5, ((e.z - o.z) / d) * dt * 1.5, 0.24, 1.5, 0.5, 0.4);
      e.moved = Math.hypot(b.x - e.x, b.z - e.z);
      Object.assign(e, b);
      e.sp = e.moved / dt;
    } // giving ground
    if ((e.at1 -= dt) < 0 && Math.abs(off) < 0.16 && e.kit.up > 0.9) {
      if (!o.hand && inLine(e, o, d)) {
        e.at1 = 0.25;
        return;
      }
      fire(e);
      sound.shot(hear(e.x, e.y + 1.4, e.z, e.R));
      e.at1 = ++e.n1 % 3 ? 0.13 : 0.7 + Math.random() * 0.5;
      if (Math.random() < clamp(1.1 - d / 30, 0.35, 0.9))
        o.hand
          ? reachOne.shot(o.i)
          : o === centi.self
            ? centi.netted
              ? net.tellAll('zs', [e.x, e.z])
              : centi.shot(e.x, e.z)
            : o.net
              ? net.shot(o, e)
              : shotAt(o, e.x, e.z);
    }
    return;
  }
  if (e.st === 'aim') {
    e.st = 'rest';
    e.t = -1.6;
    e.to = null;
  }
  if (e.call) {
    e.ct += dt;
    e.t += dt;
    g.look = null;
    g.reach = 0;
    e.door(dt);
    const got = nav(e, e.call, 3.7, dt, 0.24, 1.5, 0.5);
    e.sp = e.moved / dt;
    e.jam = e.moved < 0.002 ? (e.jam || 0) + dt : 0;
    if (got || e.ct > 30 || e.jam > 3 || (e.pat === undefined && Math.hypot(e.x - C.x, e.z - C.z) > 44)) {
      e.call = null;
      e.jam = 0;
      e.st = 'rest';
      e.t = -7;
      e.to = null;
    }
    return;
  }
  tickScout(e, dt);
}
