// Rain on the living, bodies going limp, bodies lying down.
import { Doll } from '../bodies/ragdoll.js';
import { floorY, inside } from '../world/gen/measure.js';
import { occluders } from '../light/trace.js';
import { Rig } from '../bodies/body.js';
import * as sound from '../sound/audio.js';
import { LYING } from './spew.js';
import { game } from '../app/state.js';
import { clamp } from '../app/save.js';
import { leaks, vis, player } from '../live/here.js';
import { hear } from '../live/distances.js';
import { inView, los } from '../render/visibility.js';
import { clearSpot } from './pathing.js';
import { quiet } from '../live/outside.js';
import { rising, wake } from './turned.js';
import { kill, towed } from './killing.js';
import { fright } from '../game.js';
import { net } from '../app/kit.js';
import { stain3 } from '../live/stains.js';
import { note } from '../app/log.js';
import { PERSON, TURNED } from './kinds.js';

export const RAINS = 55;
/* HP a second: under two seconds from whole to gone */ function inRain(e) {
  const l = leaks.get(e.R.id);
  return l && l.a > 0.15 && Math.hypot(e.x - l.x, e.z - l.z) < l.r ? l : null;
}
export function rained(e, dt) {
  // scientists and soldiers last no longer in it than you do. True if that was the end of this one
  const l = e.scout && !e.crew && !e.R.camp && inRain(e);
  if (!l) {
    e.rw = Math.max(0, (e.rw || 0) - dt * 0.3);
    return false;
  }
  const was = e.rw || 0;
  e.rw = was + dt;
  e.rig.pain = 1;
  if (!was) sound.sizzle(0.9 / (1 + Math.hypot(e.x - player.x, e.z - player.z) * 0.25));
  if (was < 0.25 && e.rw >= 0.25) fright(e, { kind: 8, x: l.x, y: e.y, z: l.z, R: e.R });
  if (e.rw < 1.8) return false;
  kill(e, { kind: 10, x: l.x, z: l.z, rain: 1 });
  soak(e);
  return true;
}
function soak(e) {
  if (e.spot || e.wake || e.lost_ || quiet()) return;
  e.want = 0;
  e.rise = 0;
  e.spot = e.dead + LYING;
  e.u.uSoak.value = 0;
  e.u.uVar.value = 4 + (e.u.uVar.value % 4);
  note('the rain has one');
}
function limp(e, dt) {
  // whoever it was is gone. What is left goes where its weight takes it
  const g = e.rig;
  e.dead += dt;
  if (!e.doll) {
    if (!g.pts) {
      g.p = [e.x, e.y, e.z];
      g.update(1 / 60, 0);
    }
    g.furn = (e.R.occ || occluders(e.R)).filter(o => Math.hypot(o[0] - e.x, o[1] - e.z) < 2.6 + Math.max(o[4], o[5]));
    e.doll = new Doll(g, [Math.sin(e.fallTo || 0), Math.cos(e.fallTo || 0)], 1.3);
    spray(e.R, e.x, e.y + 1.2, e.z, e.fallTo || 0, 16);
  }
  if (e.wake) return rising(e, dt);
  if (!e.spot && !e.lie && !e.tow && !e.lost_ && !e.pl && (e.scout || e.pio || e.vk) && net.mine(e.R) && inRain(e))
    soak(e);
  if (e.want || e.nid) towed(e, dt);
  if (e.spot) {
    e.u.uSoak.value = Math.min(0.8, e.u.uSoak.value + dt * 0.11);
    if (e.dead > e.spot && net.mine(e.R)) {
      e.spot = 0;
      return wake(e);
    }
  }
  if (e.rise) e.u.uSoak.value = Math.min(0.8, e.u.uSoak.value + dt * 0.09);
  if (e.rise && e.dead > e.rise && net.mine(e.R)) return wake(e);
  if (e.lie) {
    const d = Math.hypot(e.x - player.x, e.z - player.z),
      see =
        vis.has(e.R.id) &&
        inView(e.x, e.y + 0.3, e.z) &&
        los(player.R, player.x, player.y + player.eye, player.z, e.x, e.y + 0.4, e.z);
    if (see) e.met = 1;
    e.lt = !see && e.met ? (e.lt || 0) + dt : 0;
    if (
      player.alive &&
      game.calm <= 0 &&
      net.mine(e.R) &&
      ((d < 3.4 && see) || (d < 1.9 && e.R === player.R) || (e.met && e.lt > 2.5 && d < 16))
    )
      return wake(e);
  }
  const D = e.doll;
  D.step(dt);
  const c = D.p[1];
  if (inside(e.R, c[0], c[2], 0.1)) {
    e.x = c[0];
    e.z = c[2];
  }
  if (D.hit === 1) {
    D.hit = 2;
    sound.thud(hear(e.x, e.y, e.z, e.R), 1.1);
    spray(e.R, D.p[2][0], e.y + 0.3, D.p[2][2], Math.random() * 6.28, 7);
  }
  if (D.hit && e.dead < 9 && (e.bl = (e.bl || 0) - dt) < 0) {
    e.bl = 0.38 + e.dead * 0.06;
    bleed(e, D);
  }
  e.un = vis.has(e.R.id) ? 0 : (e.un || 0) + dt;
  if (e.dead > 45 && e.un > 15 && !e.lie && !e.rise && !e.tow) {
    note('body taken');
    e.gone();
  }
}
export function spray(R, x, y, z, a, n) {
  for (let i = 0; i < n; i++) {
    const b = a + (Math.random() + Math.random() - 1) * 1.1,
      d = 0.25 + Math.random() ** 1.5 * 1.7,
      X = x + Math.sin(b) * d,
      Z = z + Math.cos(b) * d;
    if (
      !inside(R, X, Z, 0.08) ||
      (R.occ || []).some(
        o =>
          o[7] > floorY(R, X, Z) + 0.1 &&
          Math.abs((X - o[0]) * o[2] - (Z - o[1]) * o[3]) < o[4] + 0.03 &&
          Math.abs((X - o[0]) * o[3] + (Z - o[1]) * o[2]) < o[5] + 0.03,
      )
    )
      continue;
    stain3(X, floorY(R, X, Z), Z, b, 0.025 + Math.random() ** 2 * 0.1, 2, R);
  }
}
function bleed(e, D) {
  // it wells up under the body itself, for as long as the body is still finding its place and a little after
  const R = e.R,
    k = (e.bled = (e.bled || 0) + 1),
    q = D.p[[2, 1, 2, 5, 9, 1][k % 6]],
    late = clamp(e.dead / 8, 0, 1),
    a = Math.random() * 6.28,
    d = Math.random() * (0.1 + 0.22 * late);
  let x = q[0] + Math.sin(a) * d,
    z = q[2] + Math.cos(a) * d;
  const gx = (floorY(R, x + 0.2, z) - floorY(R, x - 0.2, z)) / 0.4,
    gz = (floorY(R, x, z + 0.2) - floorY(R, x, z - 0.2)) / 0.4;
  x -= gx * late * 2.2;
  z -= gz * late * 2.2; // downhill
  if (!inside(R, x, z, 0.12)) return;
  const r = 0.22 + 0.3 * late + Math.random() * 0.12,
    f = floorY(R, x, z),
    flat = [0, 1.57, 3.14, 4.71].every(
      b =>
        Math.abs(floorY(R, x + Math.sin(b) * r, z + Math.cos(b) * r) - f - (gx * Math.sin(b) + gz * Math.cos(b)) * r) <
        0.02,
    );
  stain3(x, f, z, a, flat ? r : 0.16, 3, R, gx, gz);
}
function tumble(e, a, v) {
  const g = e.rig;
  if (!g.pts) {
    g.p = [e.x, e.y, e.z];
    g.update(1 / 60, 0);
  }
  if (e.on || e.climb) e.drop();
  g.furn = (e.R.occ || occluders(e.R)).filter(o => Math.hypot(o[0] - e.x, o[1] - e.z) < 2.6 + Math.max(o[4], o[5]));
  e.doll = new Doll(g, [Math.sin(a), Math.cos(a)], v);
}
function falls(e, dt) {
  const D = e.doll;
  D.step(dt);
  const c = D.p[1];
  if (inside(e.R, c[0], c[2], 0.1)) {
    e.x = c[0];
    e.z = c[2];
  }
  e.y = floorY(e.R, clamp(e.x, e.R.x0, e.R.x1), clamp(e.z, e.R.z0, e.R.z1));
  if (D.hit === 1) {
    D.hit = 2;
    sound.thud(hear(e.x, e.y, e.z, e.R), 1);
  }
}
export function sprawl(e, a) {
  e.down = (((a % 6.283) + 6.283) % 6.283) + 0.001;
  e.stand = null;
  e.rb = null;
  const g = e.rig;
  g.act = null;
  g.look = null;
  g.reach = 0;
  g.fold = 0;
  g.pain = 0;
  g.face = 0;
  g.point = 0;
  tumble(e, a, 2.3);
  note('turned one knocked flat');
}
export function sprawled(e, dt) {
  // flat on its back, and then, in no time at all, not
  const g = e.rig,
    D = e.doll;
  e.dz -= dt;
  e.sp = 0;
  e.moved = 0;
  if (e.dz > 2.6) return falls(e, dt);
  if (!e.stand) {
    const t = e.net && e.to,
      c = t && Math.hypot(t.x - e.x, t.z - e.z) < 2 ? t : clearSpot(e.R, e.x, e.z, 1.6) || e;
    e.x = c.x;
    e.z = c.z;
    e.y = floorY(e.R, c.x, c.z);
    e.stand = Object.assign(new Rig(g.kind, g.g), {
      clamp: g.clamp,
      lim: g.lim,
      surf: g.surf,
      yaw: g.yaw,
      p: [e.x, e.y, e.z],
    });
    for (let i = 0; i < 12; i++) e.stand.update(1 / 60, 0);
    sound.cloth();
  }
  const u = D.up || 0;
  e.stand.update(dt, 0);
  const up = D.raise(dt, e.stand, 2);
  if (u < 2.6 && D.up >= 2.6) sound.snap(0.4 / (1 + Math.hypot(e.x - player.x, e.z - player.z) * 0.3));
  if (!up) return;
  g.yaw = e.stand.yaw;
  g.feet?.forEach?.(f => {
    f.p = null;
  });
  e.oy = undefined;
  e.down = 0;
  e.dz = 0;
  e.doll = e.stand = null;
}
export function corpse(e, dt) {
  // it stays where it fell, until you have looked away for a while
  const g = e.rig;
  if (e.kind === PERSON) return limp(e, dt);
  if (e.kind === TURNED) {
    e.dead += dt;
    e.dz = 0;
    e.stand = null;
    if (!e.doll) tumble(e, e.fallTo || 0, 1.3);
    const D = e.doll;
    if (D.up) {
      D.up = 0;
      D.pull = null;
    }
    falls(e, dt);
    e.un = vis.has(e.R.id) ? 0 : (e.un || 0) + dt;
    if (e.dead > 25 && e.un > 12) {
      note('body taken');
      e.gone();
    }
    return;
  }
  e.dead += dt;
  e.sp = 0;
  e.moved = 0;
  g.look = null;
  g.reach = 0;
  g.face = 0;
  g.pain = Math.max(0, 1 - e.dead);
  if (e.on || e.climb) e.drop();
  g.flip = 0;
  if (e.up) g.low = 1;
  else g.fold = Math.min(1.3, g.fold + dt * 1.6);
  e.un = vis.has(e.R.id) ? 0 : (e.un || 0) + dt;
  if (e.dead > 25 && e.un > 12) {
    note('body taken');
    e.gone();
  }
}
