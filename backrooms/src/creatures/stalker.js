// What the stalker does.
import { floorY, ceilY, inside } from '../world/gen.js';
import * as sound from '../sound/audio.js';
import { clamp, world } from '../app/save.js';
import { leaks, loaded, shut } from '../live/streaming.js';
import { player } from '../player/player.js';
import { flood, hear } from '../live/distances.js';
import { inView, los, vis } from '../render/visibility.js';
import { beam, gV, glow, senses } from './senses.js';
import { clearSpot, touch } from './pathing.js';
import { comeDown, goPerch, nav, perch } from './navigate.js';
import { due, grab, holding, net, note } from '../game.js';

// The stalker. It wants to be behind you, and it wants you not to know. Look at it and it goes; stop checking and it comes.
export function visibleTo(e) {
  return (
    Math.hypot(e.x - player.x, e.z - player.z) < 2 ||
    glow(e.R, e.x + e.rig.N[0] * 0.5, e.z + e.rig.N[2] * 0.5) > 0.12 ||
    beam(e.x + e.rig.N[0] * 0.4, e.y + (e.up ? 1.2 : 1.4) * e.rig.N[1], e.z + e.rig.N[2] * 0.4) > 0.15
  );
} // you can't scare off what you can't make out
export const eyed = (x, y, z) => {
  if (!net.own) return inView(x, y, z);
  const dx = x - player.x,
    dy = y - player.y - player.eye,
    dz = z - player.z,
    d = Math.hypot(dx, dy, dz) || 1,
    c = Math.cos(player.pitch);
  return (
    d < 45 && (-dx * Math.sin(player.yaw) * c + dy * Math.sin(player.pitch) - dz * Math.cos(player.yaw) * c) / d > 0.66
  );
};
export function seenBy(e) {
  if ((!net.own && !vis.has(e.R.id)) || !visibleTo(e)) return false;
  if (e.on || e.climb) {
    const n = e.rig.N,
      x = e.x + n[0] * 0.45,
      y = e.y + n[1] * 0.45,
      z = e.z + n[2] * 0.45;
    return eyed(x, y, z) && los(player.R, player.x, player.y + player.eye, player.z, x, y, z);
  }
  for (const h of [1.5, 0.8])
    if (eyed(e.x, e.y + h, e.z) && los(player.R, player.x, player.y + player.eye, player.z, e.x, e.y + h, e.z))
      return true;
  return false;
}
export function hideFrom(e) {
  const f = flood(e.R, e.x, e.z, 34, 0.6);
  let b = null,
    bs = -1e9;
  for (const p of f.values()) {
    if (!p.h && player.R === e.R) continue;
    const q = p.R,
      d = Math.hypot(q.x - player.x, q.z - player.z),
      hid = !los(player.R, player.x, player.y + player.eye, player.z, q.x, floorY(q, q.x, q.z) + 1, q.z),
      s = (hid ? 22 : 0) - p.d * 0.8 + Math.min(d, 18) * 0.7 + Math.random() * 4;
    if (s > bs) {
      bs = s;
      b = q;
    }
  }
  return b ? { x: b.x, y: floorY(b, b.x, b.z), z: b.z, R: b } : null;
}
// Somewhere dark, just inside a doorway or a crawl hole that you have used and may use again
export const walked = [];
export function ambush(e) {
  const f = flood(e.R, e.x, e.z, 32, 0.6),
    been = new Set(walked),
    c = [];
  for (const p of f.values()) {
    const R = p.R;
    if (!been.has(R.id) || !loaded.has(R.id) || R.way || R.camp || R.lab || R.foot.length || R.leak) continue;
    let bar = 0;
    for (let k = p; k && k.via; k = f.get(k.from)) if (shut(k.via)) bar = 8;
    const here = player.alive && R === player.R;
    for (const ed of R.edges)
      for (const k of ed.opens) {
        const o = k.o;
        if (!o.pass || o.stair || o.deck || Math.abs(o.yf - R.lo) > 1) continue;
        const N = world.other(R, o);
        if (!N || !been.has(N.id)) continue;
        for (const s of [-1, 1]) {
          const t = s < 0 ? k.s0 - 0.9 : k.s1 + 0.9;
          if (
            t < 0.45 ||
            t > ed.len - 0.45 ||
            ed.opens.some(q => q !== k && q.o.pass && t > q.s0 - 0.7 && t < q.s1 + 0.7)
          )
            continue;
          const x = ed.ax + ed.ux * t + ed.nx * 0.55,
            z = ed.az + ed.uz * t + ed.nz * 0.55;
          if (!inside(R, x, z, 0.4)) continue;
          const g = glow(R, x, z);
          if (
            g > 0.3 ||
            Math.hypot(x - player.x, z - player.z) < 5 ||
            (here && los(R, player.x, player.y + player.eye, player.z, x, floorY(R, x, z) + 0.5, z))
          )
            continue;
          c.push({
            x,
            z,
            R,
            o,
            bx: ed.ux * s * 0.6,
            bz: ed.uz * s * 0.6,
            dx: o.x + ed.nx * 0.35,
            dz: o.z + ed.nz * 0.35,
            s:
              (o.h < 1.1 ? 3 : 0) -
              g * 10 +
              (t < 1.3 || t > ed.len - 1.3 ? 1 : 0) -
              p.d * 0.12 -
              bar +
              Math.random() * 3,
          });
        }
      }
  }
  c.sort((a, b) => b.s - a.s);
  for (const q of c.slice(0, 5)) {
    const a = clearSpot(q.R, q.x, q.z, 0.4);
    if (a && clearSpot(q.R, a.x + q.bx, a.z + q.bz, 0.35))
      return { x: a.x, z: a.z, y: floorY(q.R, a.x, a.z), R: q.R, dx: q.dx, dz: q.dz, o: q.o };
  }
  return null;
}
export const lieIn = e => {
  const s = !e.climb && !e.on && walked.length > 1 ? ambush(e) : null;
  if (!s) return false;
  e.am = s;
  e.st = 'creep';
  e.t = 0;
  e.to = null;
  e.per = null;
  note('hider lies in wait');
  return true;
};
export function tickStalk(e, dt) {
  const d = Math.hypot(e.x - player.x, e.z - player.z),
    dy = Math.abs(e.y - player.y),
    g = e.rig,
    sn = player.alive && seenBy(e),
    a = hear(e.x, e.y + 0.5, e.z, e.R);
  e.t += dt;
  e.see = sn ? (e.see || 0) + dt : 0;
  g.look = d < 14 ? [player.x, player.y + player.eye, player.z] : null;
  if (!e.on && !e.climb) {
    const hr = Math.min(e.door(dt), ceilY(e.R, e.x, e.z) - e.y);
    g.fold += (clamp((2.42 - hr) / 1.71, 0.06, 1) - g.fold) * Math.min(1, dt * 8);
  }
  const kn = e.st !== 'perch' && senses(e, 1.8);
  if (kn || !e.mem) {
    e.mem = { x: player.x, y: player.y, z: player.z, R: player.R };
    e.blind = 0;
  } else e.blind = (e.blind || 0) + dt;
  const me = e.mem,
    bolt = () => {
      e.st = 'flee';
      e.t = 0;
      e.looks++;
      e.nerve = 0;
      e.hide = hideFrom(e);
      e.per = null;
      note('stalker seen');
    };
  const pace = v => {
    e.pt = (e.pt ?? 1) - dt;
    if (e.pt < 0) {
      e.go_ = !e.go_;
      e.pt = e.go_ ? 0.7 + Math.random() * 2.2 : 0.25 + Math.random() * 1.1;
    }
    return e.go_ === false && d > 5 ? 0 : v * (0.8 + 0.35 * Math.sin(g.t * 1.7));
  }; // it moves like something listening
  if (e.on || e.climb) {
    g.fold += ((e.on ? 0.8 : 0.5) - g.fold) * Math.min(1, dt * 5);
  }
  if (e.st === 'stalk') {
    if (e.see > 0.16) return bolt();
    e.nerve += dt * (e.blind > 2 ? -0.3 : d < 9 ? 1 : 0.25);
    if (e.blind > 3 && !e.climb && Math.hypot(e.x - me.x, e.z - me.z) < 1.3 && Math.abs(e.y - me.y) < 1.5) {
      e.sr = (e.sr ?? 2) - dt;
      if (e.sr < 0) {
        e.sr = 1.5 + Math.random() * 4;
        const c = [...flood(e.R, e.x, e.z, 16, 0.6).values()].filter(p => p.h),
          q = c.length
            ? c.reduce(
                (a, p) => {
                  const s = Math.hypot(p.R.x - player.x, p.R.z - player.z) + Math.random() * 14;
                  return s < a[0] ? [s, p.R] : a;
                },
                [1e9, null],
              )[1]
            : null;
        if (q) e.mem = { x: q.x, y: floorY(q, q.x, q.z), z: q.z, R: q };
      }
    }
    const behind = Math.sin(player.yaw) * (e.x - player.x) + Math.cos(player.yaw) * (e.z - player.z) > 0;
    if (e.nerve > 30 && d < 5.5 && dy < 1.5 && !e.climb && e.blind < 1 && (behind || e.R !== player.R || gV < 0.35)) {
      e.st = 'lunge';
      e.t = 0;
    } else if (d < 3.4 && e.R === player.R && !e.climb && e.blind < 1) {
      e.sp = 0;
      e.moved = 0;
    } else {
      const v = pace(d > 16 ? 3.8 : d > 7 ? 2.3 : 1.25);
      if (v) {
        nav(e, me, v, dt, 0.26, 0.6, 0.5);
        e.sp = e.moved / dt;
      } else {
        e.sp = 0;
        e.moved = 0;
      }
    }
  } else if (e.st === 'flee') {
    if (!e.hide || nav(e, e.hide, 7, dt, 0.24, 0.6, 0.5) || e.t > 7) {
      if (!sn) {
        e.per = e.climb ? null : perch(e.R, e);
        e.st = e.per ? 'rise' : 'lurk';
        e.t = -(6 + Math.random() * 16);
      } else if (e.t > 7) {
        e.hide = hideFrom(e);
        e.t = 0;
      }
    }
    e.sp = e.moved / dt;
  } else if (e.st === 'rise') {
    if (e.see > 0.4) {
      e.drop();
      return bolt();
    }
    if (goPerch(e, 3, dt, 0.6)) {
      e.st = 'perch';
      e.t = -(14 + Math.random() * 30);
      e.sp = 0;
      note('stalker perched');
    } else {
      e.sp = e.moved / dt;
      if (e.t > 14) {
        e.drop();
        e.st = 'lurk';
        e.t = -4;
      }
    }
  } else if (e.st === 'perch') {
    e.sp = 0;
    e.moved = 0;
    e.face(player.x - e.x, player.y + 1 - e.y, player.z - e.z, dt, 1.6);
    if (e.see > 0.7 && d < 13) {
      e.drop();
      return bolt();
    }
    if (e.R === player.R && d < 2.6 && !sn && e.nerve > 14) {
      e.drop();
      e.st = 'lunge';
      e.t = -0.6;
      note('stalker dropped');
    } else if (e.R === player.R && d < 8) e.nerve += dt;
    if (e.t > 0) {
      if (e.looks > 3 && !sn) {
        due.stalk = 420 + Math.random() * 420;
        note('stalker left');
        return e.gone();
      }
      comeDown(e);
      e.st = 'stalk';
      e.t = 0;
    }
  } else if (e.st === 'lurk') {
    e.sp = 0;
    e.moved = 0;
    if (e.see > 0.3) return bolt();
    if (e.t > 0) {
      if (e.looks > 3 && !sn) {
        due.stalk = 420 + Math.random() * 420;
        note('stalker left');
        return e.gone();
      }
      e.st = 'stalk';
    }
  } else if (e.st === 'lunge') {
    if (e.see > 0.1 && d > 2 && e.t > 0) return bolt();
    nav(e, me, 6, dt, 0.24, 0.6, 0.5);
    e.sp = e.moved / dt;
    g.reach = clamp(2 - d, 0, 1);
    if (d < 0.85 && dy < 1.4 && player.alive && touch(e, player)) grab(e, 0.7);
    else if (e.t > 3) {
      e.st = 'stalk';
      e.nerve = 3;
      g.reach = 0;
    }
  } else if (e.st === 'hold') holding(e, d, dt);
  if (e.st !== 'hold') g.reach = e.st === 'lunge' ? g.reach : 0;
  if (e.sp < 0.3 && Math.random() < dt * 0.5 && a.d < 18) sound.tick(a, 0.5);
  for (const l of leaks.values())
    if (l.R === e.R && l.a > 0.3 && e.st !== 'flee' && Math.hypot(l.x - e.x, l.z - e.z) < l.r + 1) {
      if (player.by === e) {
        player.grab = 0;
        player.by = null;
      }
      bolt();
    }
}
