// One fixed step of the game.
import { lasts } from '../bodies/kill.js';
import { carry as bear } from '../bodies/soldier.js';
import { headY, inHole } from '../world/gen/measure.js';
import { within } from '../light/trace.js';
import * as sound from '../sound/audio.js';
import { game } from '../app/state.js';
import { $, TOUCH, clamp, save, world } from '../app/save.js';
import { uniforms } from '../render/renderer.js';
import { viewfinder } from '../render/frame.js';
import { doors, leaks, ents, vis, player, keys } from '../live/here.js';
import { hear } from '../live/distances.js';
import { slide, top } from '../live/collision.js';
import { elbow } from '../creatures/pathing.js';
import { out } from '../live/outside.js';
import { drip, lose, swiping } from '../creatures/blows.js';
import { beats, letgo } from '../creatures/holds.js';
import { kc, V } from './view.js';
import { NAME, RAIN, HOSTILE, PERSON, SWOLLEN, STALKER } from '../creatures/kinds.js';
import { dread2, skirmish } from '../creatures/factions.js';
import { haul, standUp } from '../creatures/killing.js';
import { RAINS, corpse, rained, sprawled } from '../creatures/fallen.js';
import { leaves, pound } from '../creatures/doors.js';
import { unhide } from './hiding.js';
import { tickStaff } from '../people/staff.js';
import { tickScout } from '../people/scouts.js';
import { tickSoldier } from '../people/soldiers.js';
import { TICK } from '../creatures/minds.js';
import { centi, mass, reachOne, spew, carry, moves, shop, fight, net } from '../app/kit.js';
import { due } from '../director/due.js';
import { note } from '../app/log.js';
import { crT, joy, locked, mouse, squeeze } from './controls.js';
import { gate } from '../camp/places.js';
import { say } from '../ui/say.js';
import { tickGuard } from '../camp/laboratory.js';
import { heedful, lured } from '../creatures/noises.js';
import { die, next } from './life.js';
import { guard } from '../game.js';
import { lower } from './inhand.js';
import { ran, topSpeed } from './fear.js';
import { LEDGE, SAFE, fallen, harm, speedAt } from './falling.js';

// ---- loop
export const ftm = [];
let echo = 0;
// the view follows your aim, a few hundredths of a second behind
// Healing, bleeding, and the number on the screen.
function healUp(dt, sp) {
  if (!(player.wound > 0) && player.hurt < 0.2 && player.alive && !player.grab)
    player.hp = Math.min(100, player.hp + dt * (player.R.camp ? 6 : 0.9));
  save.hp = player.alive ? Math.round(player.hp) : 100;
  {
    const n = player.alive ? Math.ceil(player.hp) : 0;
    if (n !== game.hpS) {
      game.hpS = n;
      $('hpn').textContent = n;
      $('hpb').style.width = n + '%';
      $('hp').classList.toggle('low', n <= 35);
    }
  }
  if (player.wound > 0 && player.alive && !player.grab) {
    player.wound -= dt / 40;
    if (player.wound <= 0) {
      player.wound = 0;
      say('It has stopped bleeding.', 2200);
    } else if (Math.random() < dt * (sp > 2.5 ? 1.6 : 0.5) * player.wound) drip(0.12);
  }
}

// Standing where the blood mass is.
function insideMass(dt) {
  {
    const c = player.alive && !player.R.camp && (mass.at(player, -0.1) || (player.hid && mass.fills(player.R)));
    /* it is the room, and a locker is in the room */ if (c) {
      if (!player.gulf) {
        sound.gulp(1);
        lower('camera');
      }
      player.gulf = (player.gulf || 0) + dt;
      player.hurt = Math.min(1, player.hurt + dt * 1.5);
      save.stain = Math.min(1, save.stain + dt * 0.2);
      if (player.gulf > 1.5) {
        if (player.hid) unhide();
        sound.gulp(1.4);
        die('taken in');
      }
    } else player.gulf = Math.max(0, (player.gulf || 0) - dt * 2);
  }
}

// Something has you: your head turns to it, and the time runs out.
function heldFast(dt) {
  if (player.grab && player.by && !ents.includes(player.by)) {
    player.grab = 0;
    player.by = null;
  }
  if (player.grab && player.alive) {
    player.grab = Math.min(1, player.grab + dt / lasts(player.by?.kind));
    if (player.by) beats(player.by, player.grab * lasts(player.by.kind));
    const h = player.by?.hE ? player.by.rig.act?.head : player.by?.rig.head;
    if (h) {
      const ex = kc.k > 0.1 ? kc.x : player.x,
        ey = kc.k > 0.1 ? kc.y : player.y + player.eye,
        ez = kc.k > 0.1 ? kc.z : player.z,
        w = Math.atan2(-(h[0] - ex), -(h[2] - ez));
      let a = w - player.yaw;
      a = Math.atan2(Math.sin(a), Math.cos(a));
      player.yaw += a * Math.min(1, dt * 5);
      player.pitch +=
        (clamp(Math.atan2(h[1] - ey, Math.max(0.12, Math.hypot(h[0] - ex, h[2] - ez))), -1.3, 1.4) - player.pitch) *
        Math.min(1, dt * 7);
    }
    if (player.grab >= 1) {
      die(player.by && RAIN(player.by.kind) && !player.R.camp ? 'turned' : 'held');
    }
  }
}

// The seconds after that.
function dyingNow(dt) {
  if (game.dying) {
    game.dying += dt;
    if (game.dying > (kc.k > 0.5 ? 0.05 : 0.4)) {
      game.fadeTo = 0;
      for (const e of ents) e.snd?.hush(0.05);
    }
    if (game.dying > 4.2) {
      next();
      game.dying = 0;
      kc.k = 0;
      game.wait = true;
    }
  }
}

// Doors on their way open or shut.
function swingDoors(dt) {
  for (const d of doors.values()) {
    const k = d.to - d.an;
    if (Math.abs(k) > 0.001) {
      const v = d.an;
      d.an +=
        Math.sign(k) *
        Math.min(Math.abs(k), dt * (d.to < 0.1 && d.an < 0.5 ? (d.to ? 5 : 1.7) : d.slam && d.to > 1 ? 11 : 2.6));
      if (Math.abs(d.to - d.an) < 0.001) d.slam = 0;
      if (d.to < 0.1 && v >= 0.02 && d.an < 0.02 && !d.quiet) {
        const a = hear(d.o.x, d.o.yf + 1, d.o.z, world.room(d.o.a) || player.R);
        d.to ? sound.distant('slam', { ...a }) : sound.latch(a);
      }
    }
  }
}

// Every creature thinks and moves. One that fails does not take the others with it.
function tickCreatures(dt) {
  for (const e of [...ents])
    guard(e, () => {
      if (!ents.includes(e)) return;
      if (e.held && reachOne.holds(e)) return;
      if (e.held && !e.dead) {
        if (e.pl || e.net || e.kind !== PERSON) {
          e.held = 0;
          e.doll = null;
          e.down = 0;
          e.stand = null;
          e.rig.fold = 0;
        } else if (!standUp(e, dt)) return;
      }
      if (e.down && !e.dead) {
        if (!e.lifted) {
          sprawled(e, dt);
          return;
        }
        e.down = 0;
        e.doll = e.stand = null;
      }
      if (e.lifted) {
        if (centi.holds(e) || reachOne.holds(e)) {
          e.pose(dt);
          return;
        }
        e.lifted = 0;
      }
      if (e.fed > 0) e.fed -= dt;
      if (!e.net && !e.dead && !e.pl && HOSTILE(e.kind)) {
        e.loit =
          out(e.R) < 5 && !e.foe && !['hunt', 'hold', 'lunge', 'rouse', 'face'].includes(e.st)
            ? (e.loit || 0) + dt
            : Math.max(0, (e.loit || 0) - dt);
        if (e.loit > 45 && !e.load && !vis.has(e.R.id) && Math.hypot(e.x - player.x, e.z - player.z) > 9) {
          note(NAME[e.kind] + ' left the camp alone');
          return e.gone();
        }
      }
      letgo(e);
      if (!e.dead && (e.net || e.pl)) {
        e.pl ? net.person(e, dt) : net.tick(e, dt);
        if (vis.has(e.R.id) || Math.hypot(e.x - player.x, e.z - player.z) < 30) e.pose(dt);
        return;
      }
      if (e.oy === undefined) {
        e.oy = e.rig.yaw;
        e.tw = 0;
      }
      if (e.dead) {
        corpse(e, dt);
        if (e.kit) bear(e, dt, e.y);
        if (e.doll) return;
      } else {
        if (e.kind === PERSON) {
          if (rained(e, dt)) return;
          if (e.crew) {
            e.guard ? tickGuard(e, dt) : tickStaff(e, dt);
            e.ground(dt);
            e.pose(dt);
            return;
          }
          if (e.scout) {
            const p = game.paths.get(e.R.id);
            if (!p || p.d > 60) {
              if (!net.give(e)) e.gone();
              return;
            }
            e.sold ? tickSoldier(e, dt) : tickScout(e, dt);
          } else tickStaff(e, dt);
          elbow(e, dt);
          e.ground(dt);
          e.pose(dt);
          return;
        }
        const was = { x: e.x, y: e.y, z: e.z, R: e.R };
        net.as(e, () => {
          const safe = (player.R.camp || player.R.way || player.R.lab || (player.hid && !e.knows)) && player.alive;
          if (safe) player.alive = false;
          if (fight.reel(e, dt)) {
          } else if (e.kind === SWOLLEN && spew.busy(e)) spew.tick(e, dt);
          else if (
            !swiping(e, dt) &&
            !dread2(e, dt) &&
            !skirmish(e, dt) &&
            !haul(e, dt) &&
            !lured(e, dt) &&
            !heedful(e, dt) &&
            !leaves(e, dt)
          )
            TICK[e.kind](e, dt);
          if (safe) player.alive = true;
          if (e.R.camp && ents.includes(e)) return;
          if (ents.includes(e)) {
            pound(e, dt);
            carry.heave(e, dt);
          }
        });
        if (e.R.camp && ents.includes(e)) {
          if (!vis.has(was.R.id)) {
            e.gone();
            return;
          }
          if (was.R.camp) {
            e.gone();
            return;
          }
          Object.assign(e, was);
          e.moved = 0;
          e.to = null;
        }
      }
      if (!ents.includes(e)) return;
      if ((!e.moved || (!e.sp && !e.on)) && !e.rig.flip) e.ground(dt);
      const p = game.paths.get(e.R.id);
      if (!e.dead && (!p || p.d > 60) && (e.st !== 'hunt' || e.tg)) {
        if (net.give(e)) return;
        if (e.kind === STALKER) due.stalk = 240;
        e.gone();
        return;
      }
      if (e.rig) e.pose(dt);
    });
}

// However you came to be in the air, this is how it ends.
function landed(v, floor) {
  player.y = floor;
  player.air = player.vy = 0;
  player.thump = 0.5;
  if (v <= SAFE || !player.alive) {
    player.dip = Math.min(0.2, v * 0.035);
    sound.step(player.R.fm, 0.9);
    return;
  }
  sound.distant('slam', { x: player.x, y: player.y, z: player.z, d: 1, hops: 0.6 });
  lose(harm(v));
  player.hurt = Math.max(player.hurt, clamp((v - SAFE) / 12, 0, 0.5));
  player.dip = Math.min(0.8, v * 0.07);
  note('landed hard');
}

export function sim(dt) {
  {
    const t = (keys.ArrowRight ? 1 : 0) - (keys.ArrowLeft ? 1 : 0),
      c = mouse.cx ?? 0.5,
      e = !TOUCH && mouse.free && !locked() ? clamp((c - 0.94) / 0.06, 0, 1) - clamp((0.06 - c) / 0.06, 0, 1) : 0;
    V.k += (t - V.k) * Math.min(1, dt * 9);
    if (player.alive && !player.grab) player.yaw -= (V.k * 2.1 + e * 2) * dt;
  }
  const f = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0) - (joy ? joy.dy : 0),
    s = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0) + (joy ? joy.dx : 0),
    m = Math.hypot(f, s);
  player.run =
    !viewfinder.up &&
    (keys.ShiftLeft || keys.ShiftRight || (joy && Math.hypot(joy.dx, joy.dy) > 0.97 && joy.dy < -0.8));
  const fx = -Math.sin(player.yaw),
    fz = -Math.cos(player.yaw),
    ux = m ? (fx * f - fz * s) / Math.max(1, m) : 0,
    uz = m ? (fz * f + fx * s) / Math.max(1, m) : 0;
  // you duck by yourself for low doors and low ceilings
  let low = keys.KeyC || crT;
  let head = headY(player.R, player.x, player.z) - player.y;
  for (const o of player.R.occ || [])
    if (
      o[6] > player.y + (player.crouch > 0.5 ? 0.6 : 0.9) &&
      o[6] - player.y < head &&
      Math.abs((player.x - o[0]) * o[2] - (player.z - o[1]) * o[3]) < o[4] + 0.1 &&
      Math.abs((player.x - o[0]) * o[3] + (player.z - o[1]) * o[2]) < o[5] + 0.1
    )
      head = o[6] - player.y;
  player.under = player.crouch > 0.5 && head < 1 ? 1 : 0;
  if (head < 1.74) low = Math.max(low ? 1 : 0, head < 1.2 ? 1 : 0.45);
  for (const o of player.R.opens)
    if (o.pass && o.h < 1.75 && Math.abs(o.yf - player.y) < 0.6) {
      const dx = o.x - player.x,
        dz = o.z - player.z,
        d = Math.hypot(dx, dz);
      if (d < 0.45 || (d < 1.25 && m && (dx * ux + dz * uz) / d > 0.72)) low = 1;
    }
  player.crouch += ((low ? +low : 0) - player.crouch) * Math.min(1, dt * 7);
  if (player.hid && (player.grab || !player.alive)) unhide();
  if (player.hid) {
    let a = player.yaw - player.hid.yaw;
    a = Math.atan2(Math.sin(a), Math.cos(a));
    player.yaw = player.hid.yaw + clamp(a, -0.55, 0.55);
    player.pitch = clamp(player.pitch, -0.35, 0.3);
  }
  const free = player.alive && !player.grab && !player.hid && !player.lift,
    fast = topSpeed(dt),
    running = free && player.run && player.crouch < 0.4,
    v = free
      ? (running ? fast : 2.05) * (1 - player.crouch * 0.52) * (1 - player.hurt * 0.3) * (1 - carry.weight * 0.26)
      : 0,
    vq = (moves.narrow(dt, m), moves.slow(v));
  /* you weigh something: a moment to get going, a little less to stop, and the same at any frame rate */ const grip =
    1 - Math.exp(-dt * (m ? 7.5 : 9));
  player.vx += (ux * vq - player.vx) * grip;
  player.vz += (uz * vq - player.vz) * grip;
  const ox = player.x,
    oz = player.z;
  const over = !gate.go && moves.step(dt);
  if (player.hid) player.vx = player.vz = 0;
  else if (over) {
  } else if (gate.go && player.alive && !player.grab) {
    const q = gate.go,
      g = player.R.gate;
    if (!g || q.d >= q.far - 0.01 || (q.d > 1.25 && m)) gate.go = null;
    else {
      q.d = Math.min(q.far, q.d + dt * clamp((q.far - q.d) * 2.2 + 0.12, 0.12, 1.05));
      player.x = g.x + g.nx * q.d;
      player.z = g.z + g.nz * q.d;
      player.vx = player.vz = 0;
    }
  } else
    slide(
      player,
      player.vx * dt,
      player.vz * dt,
      player.crouch > 0.5 && (player.R.D === 'gap' || player.R.role === 'crawl') ? squeeze(dt, m) : moves.radius(),
      player.crouch > 0.6 ? 0.62 : 1.72,
      0.4,
    );
  if (player.thump > 0) player.thump -= dt;
  {
    if (player.alive && player.R.air && !player.R.pit && player.y < player.R.lo - 0.02) {
      const u = player.R.under,
        q =
          u &&
          (u.find(o => within(o.p, player.x, player.z, -0.02)) || u.find(o => within(o.p, player.x, player.z, -0.4))),
        N = q ? world.room(q.id) : player.y < player.R.lo - 1 ? world.at(player.x, player.z, player.y) : null;
      if (N && N !== player.R) {
        player.R = N;
        player.hid = null;
        if (!N.air) note('fell a floor');
      }
    }
    if (player.R.pit && player.alive && player.y < player.R.lo + 0.3) die('fell');
    const h = player.R.holes?.find(h => h.dn && !h.flight && inHole(h, player.x, player.z, -0.04));
    if (h && player.alive && !player.lift && player.y < h.y1 + 0.3 && inHole(h, player.x, player.z, -0.04)) {
      player.R = world.room(h.dn);
      player.shaft = h;
      player.hid = null;
      note('fell through');
    }
    const s = player.shaft;
    if (s) {
      if (player.R.gap !== s || player.y + 1.62 < s.y0) player.shaft = null;
      else {
        const a = player.x - s.x,
          b = player.z - s.z,
          u = clamp(a * s.c - b * s.s, 0.22 - s.hx, s.hx - 0.22),
          v = clamp(a * s.s + b * s.c, 0.22 - s.hz, s.hz - 0.22);
        player.x = s.x + u * s.c + v * s.s;
        player.z = s.z - u * s.s + v * s.c;
      }
    }
  }
  const mv = Math.hypot(player.x - ox, player.z - oz),
    sp = mv / dt;
  if (!over) ran(dt, running && m > 0, ux, uz, Math.hypot(player.vx, player.vz) * dt, mv);
  const fy = top(player.R, player.x, player.z, 0.06, player.y, 0.47);
  player.sy = player.sy ?? player.y;
  let ld = null;
  for (const l of player.R.ladders) {
    const a = (player.x - l.x) * l.ux + (player.z - l.z) * l.uz,
      b = (player.x - l.x) * l.nx + (player.z - l.z) * l.nz;
    if (Math.abs(a) < 0.42 && b > -0.1 && b < 0.85 && player.y < l.y1 + 0.05 && player.y > l.y0 - 0.3) {
      ld = l;
      player.lad = -(ux * l.nx + uz * l.nz) * v;
    }
  }
  if (over) player.vy = 0;
  else if (ld && (player.lad > 0.2 || player.y > fy + 0.2)) {
    if ((ld.mine || ld.thru) && player.y < ld.y1 - 0.03) {
      const b = 0.32 - (player.x - ld.x) * ld.nx - (player.z - ld.z) * ld.nz;
      if (b > 0) {
        player.x += ld.nx * b;
        player.z += ld.nz * b;
      }
    }
    /* there may be no wall behind it to stop you */ player.vy = player.air = 0;
    const py = player.y,
      cr = player.lad > 0.2 ? 1.15 : player.lad < -0.2 ? -1.5 : 0;
    player.y = clamp(player.y + cr * dt, fy, ld.y1 + 0.02);
    player.rung = (player.rung || 0) + Math.abs(player.y - py);
    if (player.rung > 0.3) {
      player.rung = 0;
      sound.step(2, 0.8);
    }
    if (ld.up && player.y >= ld.y1 - 0.05 && cr > 0 && shop.climbed(ld)) {
    } else if (cr) {
      const a = (player.x - ld.x) * ld.ux + (player.z - ld.z) * ld.uz;
      player.x -= ld.ux * a * Math.min(1, dt * 4);
      player.z -= ld.uz * a * Math.min(1, dt * 4);
    }
  } else {
    if (!player.air && player.y > fy + LEDGE) {
      player.air = 1;
      player.vy = 0;
    }
    if (!player.air) {
      player.vy = 0;
      player.y = fy; // your feet are on the floor. What softens a step is further down, and is only for your eyes
    } else {
      if (player.vy < 0 && (head < 1.8 || !free)) player.vy = 0;
      const [down, vy] = fallen(player.vy, dt);
      if (vy > 0 && player.y - down <= fy) landed(speedAt(player.vy, player.y - fy), fy);
      else {
        player.y -= down;
        player.vy = vy;
      }
    }
  }
  // stairs are a lot of small jumps. Your knees take them up, so your eyes go up in one line
  if (player.vy || Math.abs(player.y - player.sy) > 0.8) {
    player.sy += (player.y - player.sy) * Math.min(1, dt * 60);
    player.sv = 0;
  } else {
    const w = 17,
      a = player.sy - player.y,
      b = ((player.sv || 0) + w * a) * dt,
      e = Math.exp(-w * dt);
    player.sy = player.y + (a + b) * e;
    player.sv = ((player.sv || 0) - w * b) * e;
  }
  player.dip = Math.max(0, (player.dip || 0) - dt * 1.4);
  player.dist += mv;
  if (sp > 0.25) {
    player.still = 0;
    const st = player.run ? 1.15 : player.crouch > 0.5 ? 0.5 : 0.74;
    player.bob += mv / st;
    if (player.bob > 1) {
      player.bob %= 1;
      player.foot = !player.foot;
      const l = leaks.get(player.R.id);
      sound.step(player.R.fm, sp, l && l.pud > Math.hypot(player.x - l.x, player.z - l.z));
      echo = 1;
    }
  } else {
    player.still += dt;
    if (echo && player.still > 0.55) {
      echo = 0;
      if (Math.random() < 0.07 && uniforms.uT.value > 90)
        sound.step(player.R.fm, 1.4, false, {
          x: player.x - fx * 5,
          y: player.y,
          z: player.z - fz * 5,
          d: 6,
          hops: 0.5,
        });
    }
  }
  player.eye += (1.62 - player.crouch * 0.98 - player.eye) * Math.min(1, dt * 10);
  player.lean = (player.lean || 0) + (sp - (player.lean || 0)) * Math.min(1, dt * 6);
  const l = leaks.get(player.R.id),
    wet = l && l.a > 0.15 && Math.hypot(player.x - l.x, player.z - l.z) < l.r;
  if (wet && player.alive) {
    if (!player.wet) sound.sizzle(1.2);
    player.wet = (player.wet || 0) + dt;
    if (player.wet > 0.4) {
      player.wet = 0.01;
      sound.sizzle(0.9);
    }
    player.hurt = Math.min(1, player.hurt + dt * 2);
    save.stain = Math.min(0.95, save.stain + dt * 0.4);
    if (player.hp - dt * RAINS <= 1) {
      sound.snap(1);
      sound.wet(1);
      if (player.hid) unhide();
      die('rain');
    } else lose(dt * RAINS);
  } else {
    player.wet = 0;
    player.hurt = Math.max(player.wound > 0 ? 0.16 + 0.16 * Math.min(1, player.wound * 2) : 0, player.hurt - dt * 0.22);
  }
  healUp(dt, sp);
  insideMass(dt);
  mass.tick(dt);
  centi.tick(dt);
  reachOne.tick(dt);
  spew.step(dt);
  fight.step(dt);
  heldFast(dt);
  dyingNow(dt);
  swingDoors(dt);
  tickCreatures(dt);
}
