// The ones who go outside.
import { floorY } from '../world/gen.js';
import * as sound from '../sound/audio.js';
import { MASS } from '../creatures/mass.js';
import { game } from '../app/state.js';
import { save, world } from '../app/save.js';
import { uniforms } from '../render/renderer.js';
import { bodies, leaks, loaded } from '../live/streaming.js';
import { player } from '../player/player.js';
import { flood, hear } from '../live/distances.js';
import { inView, los, vis } from '../render/visibility.js';
import { ents, glow } from '../creatures/senses.js';
import { clearSpot, crosses } from '../creatures/pathing.js';
import { Ent } from '../creatures/ent.js';
import { nav } from '../creatures/navigate.js';
import { NAME } from '../creatures/factions.js';
import { HOSTILE, MAP, centi, crew2, known, mass, net, note, pick, reachOne, say, summon, wrap } from '../game.js';

// ---- the ones who go outside. Yellow suits, never far from the door. They see what is in front of them and nothing else
game.scouts = [];
export const BEAT = 34,
  FEARS = o =>
    !o.dead && o.kind !== 4 && o.kind !== 10 && !(o.kind === 13 && o.st === 'back') /* it looks like one of them */,
  HUNTS = k => k !== 1 && k !== 4 && k !== 10 && k !== 11,
  campRoom = () => {
    const c = world.chunk(0, 0);
    return (c.home ||= c.rooms.find(R => R.camp));
  };
export const charted = (q, old) => {
  const m = MAP.r[q.id],
    v = m && known(m);
  return (
    !!m &&
    !m.p &&
    MAP.n - m.n >= old &&
    v !== 'wet' &&
    v !== 'not safe' &&
    v !== 'wrong' &&
    !leaks.has(q.id) &&
    !mass.has(q) &&
    !mass.creeping(q)
  );
};

export function follow(C) {
  // your map gets read. Now and then one or two of them come out along it, well behind you
  if (game.calm > 0 || (game.outT -= 0.5) > 0 || !bodies[10] || Math.hypot(C.x - player.x, C.z - player.z) <= 50)
    return;
  game.outT = 6;
  game.scouts = game.scouts.filter(e => ents.includes(e) && !e.dead);
  if (game.scouts.length >= 2) return;
  const c = [...game.paths.values()].filter(
    p =>
      p.d > 9 &&
      p.d < 42 &&
      charted(p.R, 7) &&
      loaded.has(p.R.id) &&
      !vis.has(p.R.id) &&
      !p.R.foot.length &&
      p.R.area > 5 &&
      p.R.h > 2 &&
      glow(p.R, p.R.x, p.R.z) > 0.12 &&
      net.mine(p.R) &&
      !ents.some(e => e.R === p.R || (!e.dead && HOSTILE(e.kind) && Math.hypot(e.x - p.R.x, e.z - p.R.z) < 14)),
  );
  if (c.length < 2) return;
  const Q = pick(c).R,
    s = clearSpot(Q, Q.x, Q.z, 3);
  if (!s) return;
  const e = recruit(Q, s);
  e.out = 1;
  e.u.uVar.value = Math.floor(Math.random() * 3);
  game.outT = 50 + Math.random() * 70;
  note('scout out on your map');
}
export function recruit(Q, s) {
  const e = new Ent(10, Q, s.x, s.z);
  e.scout = 1;
  e.u.uVar.value = 0;
  e.st = 'walk';
  e.t = 0;
  e.gl = 3;
  e.pit = 0.85 + Math.random() * 0.5;
  e.rig.yaw = Math.random() * 6.28;
  ents.push(e);
  game.scouts.push(e);
  return e;
}
export const camped = C => ents.some(e => !e.dead && HOSTILE(e.kind) && Math.hypot(e.x - C.x, e.z - C.z) < 30);
export function enlist(C) {
  // half a second at a time: keep three of them out there, and replace the lost ones after a while
  game.scouts = game.scouts.filter(e => ents.includes(e) && !e.dead);
  if (camped(C)) game.scT = Math.max(game.scT, 20);
  /* nobody goes out while something is standing outside */ if (
    (game.scT -= 0.5) > 0 ||
    game.scouts.length >= 3 ||
    !C ||
    !bodies[10] ||
    !loaded.has(C.id) ||
    Math.hypot(C.x - player.x, C.z - player.z) > 50
  )
    return;
  const s0 = clearSpot(C, C.x, C.z) || C /* the middle of it may be a table */,
    c = [...flood(C, s0.x, s0.z, BEAT, 1.6, 1).values()].filter(
      p =>
        p.d > 5 &&
        !p.R.way &&
        loaded.has(p.R.id) &&
        !vis.has(p.R.id) &&
        game.paths.has(p.R.id) &&
        p.R !== player.R &&
        !p.R.foot.length &&
        !p.R.lev &&
        glow(p.R, p.R.x, p.R.z) > 0.15 &&
        !leaks.has(p.R.id) &&
        !ents.some(e => e.R === p.R),
    );
  if (!c.length) return;
  const Q = pick(c).R,
    s = clearSpot(Q, Q.x, Q.z, 3);
  if (!s) return;
  recruit(Q, s);
  game.scT = game.scouts.length < 3 ? 2 : 0;
}
export const spots = e => {
  const y = e.R.camp ? null : reachOne.fear(e);
  if (y) return y;
  const z = centi.open();
  if (
    z &&
    Math.hypot(z.x - e.x, z.z - e.z) < 12 &&
    Math.abs(z.y - e.y) < 4 &&
    los(e.R, e.x, e.y + 1.6, e.z, z.x, z.y + 0.9, z.z)
  )
    return z;
  const c = mass.on && !e.R.camp && mass.creeping(e.R);
  return c ? { kind: MASS, x: c.d.x, y: c.y, z: c.d.z, R: c.R } : spots1(e);
};
function spots1(e) {
  // what is inside the cone in front of its face, lit well enough or close enough to make out
  const a = e.rig.yaw + (e.rig.hy?.[0] || 0),
    fx = Math.sin(a),
    fz = Math.cos(a);
  let b = null,
    m = 17;
  for (const o of ents) {
    if (!FEARS(o)) continue;
    const x = o.x - e.x,
      z = o.z - e.z,
      d = Math.hypot(x, z);
    if (d > m || (x * fx + z * fz) / (d || 1) < 0.55 || (d > 4.5 && glow(o.R, o.x, o.z) < 0.12)) continue;
    if (o.R !== e.R && Math.abs(o.y - e.y) > 6) continue;
    if (los(e.R, e.x, e.y + 1.6, e.z, o.x + o.rig.N[0] * 0.4, o.y + 0.9, o.z + o.rig.N[2] * 0.4)) {
      m = d;
      b = o;
    }
  }
  if (b) return b;
  for (const l of leaks.values())
    if (l.a > 0.1) {
      const x = l.x - e.x,
        z = l.z - e.z,
        d = Math.hypot(x, z);
      if (
        d < 9 &&
        (x * fx + z * fz) / d > 0.55 &&
        (l.R === e.R || los(e.R, e.x, e.y + 1.6, e.z, l.x, l.R.lo + 1.2, l.z))
      )
        return l;
    }
  return null;
}
export function fright(e, o, quiet) {
  // one yell, then go. Anyone who hears it goes too
  if (e.dead || e.st === 'yell' || e.st === 'run') {
    e.from = o;
    return;
  }
  e.from = o;
  e.st = 'yell';
  e.t = 0;
  e.hush = 1.6 + Math.random() * 2;
  if (!quiet) summon(e);
  note('scout ' + (quiet ? 'warned' : 'saw ' + (NAME[o.kind] || 'rain')));
  if (!quiet) {
    sound.shout(hear(e.x, e.y + 1.6, e.z, e.R), e.pit);
    for (const q of game.scouts)
      if (q !== e && !q.dead && Math.hypot(q.x - e.x, q.z - e.z) < 13)
        setTimeout(
          () => {
            if (ents.includes(q)) fright(q, o, 1);
          },
          350 + Math.random() * 500,
        );
  }
}
export function tickScout(e, dt) {
  const g = e.rig,
    C = campRoom();
  e.t += dt;
  e.sp = 0;
  e.moved = 0;
  g.reach = 0;
  g.point = 1;
  e.door(dt);
  if (!C) return;
  const ent = Math.hypot(e.x - player.x, e.z - player.z);
  if (!e.sold && e.st !== 'yell' && (e.look0 = (e.look0 ?? 0.2) - dt) < 0) {
    e.look0 = 0.2;
    const o = spots(e);
    if (o) {
      e.clear = 0;
      if (!e.R.camp) fright(e, o);
    } else e.clear = (e.clear || 0) + 0.2;
  }
  if (e.mv && e.st !== 'yell' && e.st !== 'run') return crew2.tick(e, dt);
  if (e.st === 'yell') {
    const o = e.from;
    let a = Math.atan2(o.x - e.x, o.z - e.z) - g.yaw;
    g.yaw += wrap(a) * Math.min(1, dt * 6);
    g.look = [o.x, (o.y ?? e.y) + 1, o.z];
    g.reach = 0.5 * Math.min(1, e.t * 5);
    if (e.t > 0.55) {
      e.st = 'run';
      e.t = 0;
      e.to = null;
      e.turnT = 0;
    }
    return;
  }
  if (e.st === 'run') {
    const o = e.from,
      od = o ? Math.hypot(o.x - e.x, o.z - e.z) : 99;
    g.look = null;
    if ((e.turnT -= dt) <= 0) {
      e.turnT = 0.7;
      const f = flood(e.R, e.x, e.z, 60, 1.5, 1),
        bad = o && o.R ? flood(o.R, o.x, o.z, 40, 1.5) : new Map(),
        hop = R => {
          let k = f.get(R.id),
            s = 0,
            q = k;
          while (k && k.via) {
            const them = bad.get(k.R.id)?.d ?? 60;
            if (them < k.d && !(o.R === e.R && od > 9)) s = 1;
            k = f.get(k.from);
          }
          return q ? s : 1;
        };
      let to = C;
      if (hop(C)) {
        let b = -1e9;
        for (const p of f.values()) {
          if (p.d < 5 || p.d > 34 || p.R.foot.length) continue;
          const s =
            (bad.get(p.R.id)?.d ?? 45) * 1.4 - p.d * 0.6 - Math.hypot(p.R.x - C.x, p.R.z - C.z) * 0.35 - hop(p.R) * 40;
          if (s > b) {
            b = s;
            to = p.R;
          }
        }
      }
      e.to = { x: to.x, z: to.z, y: floorY(to, to.x, to.z), R: to };
    }
    const got = nav(e, e.to, 4.2, dt, 0.22, 1.5, 0.5);
    e.sp = e.moved / dt;
    if ((e.hush -= dt) < 0) {
      e.hush = 2.4 + Math.random() * 3;
      if (od < 9 && !e.R.camp) sound.shout(hear(e.x, e.y + 1.6, e.z, e.R), e.pit * 1.12, 0.8);
    }
    if (e.moved < 0.001) {
      e.jam = (e.jam || 0) + dt;
      if (e.jam > 0.8) {
        e.jam = 0;
        e.turnT = 0;
        e.nv = 0;
      }
    } else e.jam = 0;
    if ((e.R.camp && (got || e.t > 14)) || (!e.R.camp && od > 24 && e.t > 8) || e.t > 45) {
      e.st = 'rest';
      e.t = e.R.camp ? -14 - Math.random() * 16 : -3;
      e.to = null;
      e.from = null;
    }
    return;
  }
  const gaze = s => {
    const a = g.yaw + Math.sin(uniforms.uT.value * 0.8 + e.pit * 20) * s;
    g.look = [e.x + Math.sin(a) * 4, e.y + 1.5, e.z + Math.cos(a) * 4];
  };
  if (e.out && !save.met && ent < 7 && player.alive && player.R === e.R && inView(e.x, e.y + 1.3, e.z)) {
    save.met = 1;
    say('Someone from camp. They have a copy of your map.', 4200);
  }
  if (ent < 3.2 && player.alive && player.R === e.R) {
    e.gl -= dt;
    if (e.gl < 0) {
      g.look = [player.x, player.y + player.eye, player.z];
      if (e.gl < -1.8) e.gl = 10 + Math.random() * 12;
      if (e.st === 'rest' || ent < 1.2) return;
    }
  }
  if (e.st === 'rest') {
    gaze(e.R.camp ? 0.7 : 1.5);
    if (e.t > 0 && e.R.camp && camped(C)) e.t = -6;
    if (e.t > 0) {
      e.st = 'walk';
      e.to = null;
      e.t = 0;
    }
    return;
  }
  if (!e.to) {
    const f = flood(e.R, e.x, e.z, 26, 1.6, 1),
      H = (e.hist ||= []),
      easy = p => {
        for (let k = p; k && k.via; k = f.get(k.from))
          if (
            k.via.stair ||
            k.via.hw < 0.3 ||
            k.R.foot.length ||
            Math.abs(k.R.base - e.R.base) > 0.6 ||
            leaks.get(k.R.id)?.a > 0.05
          )
            return 0;
        return 1;
      },
      o = [...f.values()].filter(p => {
        const q = p.R;
        return (
          p.h &&
          p.h < 4 &&
          !q.foot.length &&
          !q.lev === !e.R.lev &&
          !leaks.has(q.id) &&
          loaded.has(q.id) &&
          ((!q.lev && Math.hypot(q.x - C.x, q.z - C.z) < BEAT - 6) ||
            (!e.sold && charted(q, 3)) ||
            (e.pat !== undefined && crew2.beat(q))) &&
          !q.way &&
          glow(q, q.x, q.z) > 0.08 &&
          !(e.bar?.get(q.id) > uniforms.uT.value) &&
          easy(p)
        );
      }),
      n = o.filter(p => !H.includes(p.R.id)),
      c = n.length ? n : o;
    let to = null;
    for (let i = 0; i < 6 && !to && c.length; i++) {
      const p = pick(c),
        q = p.R,
        s = clearSpot(q, q.x + (Math.random() - 0.5) * 3, q.z + (Math.random() - 0.5) * 3, 2.5);
      if (!s) continue;
      if (p.via ? crosses(q, p.via.x, p.via.z, s.x, s.z) : 1) to = { x: s.x, z: s.z, y: floorY(q, s.x, s.z), R: q };
    }
    if (!to) {
      const s = clearSpot(e.R, e.R.x, e.R.z);
      to = s
        ? { x: s.x, z: s.z, y: floorY(e.R, s.x, s.z), R: e.R }
        : e.out
          ? { x: e.x, z: e.z, y: e.y, R: e.R }
          : { x: C.x, z: C.z, y: floorY(C, C.x, C.z), R: C };
    }
    H.push(to.R.id);
    if (H.length > 5) H.shift();
    e.to = to;
    e.t = 0;
    e.pace = 0;
  }
  gaze(0.45);
  e.pace = Math.min(1, (e.pace || 0) + dt * 2);
  const got = nav(e, e.to, 1.25 * e.pace, dt, 0.24, 1.5, 0.5);
  e.sp = e.moved / dt;
  if (e.sp < 0.12) {
    e.jam = (e.jam || 0) + dt;
    if (e.jam > 0.7 && e.jam - dt <= 0.7) {
      e.nv = 0;
      e.route = null;
    }
  } else e.jam = 0;
  if (got || e.t > 60 || e.jam > 2.5) {
    if (!got) (e.bar ||= new Map()).set(e.to.R.id, uniforms.uT.value + 90);
    e.jam = 0;
    e.to = null;
    e.st = 'rest';
    e.t = e.pat !== undefined ? -1.5 - Math.random() * 3 : -3 - Math.random() * 6;
  }
}
