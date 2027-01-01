// Deaths, and what the rain takes back.
import * as voice from '../sound/voice.js';
import { Doll } from '../bodies/ragdoll.js';
import { floorY, inside } from '../world/gen/measure.js';
import { occluders } from '../light/trace.js';
import { Rig } from '../bodies/body.js';
import * as sound from '../sound/audio.js';
import { LYING } from './spew.js';
import { game } from '../app/state.js';
import { clamp, save, world } from '../app/save.js';
import { uniforms } from '../render/renderer.js';
import { leaks, loaded, ents, player } from '../live/here.js';
import { flood, hear } from '../live/distances.js';
import { senses } from './senses.js';
import { clearSpot } from './pathing.js';
import { out } from '../live/outside.js';
import { nav } from './navigate.js';
import { vid, cry } from './voices.js';
import { NAME, NH, NW, RAIN, HUNTS, TURNED, SWOLLEN, STALKER, PERSON } from './kinds.js';
import { due } from '../director/due.js';
import { fright, summon } from '../game.js';
import { openLeak } from '../live/rain.js';
import { net } from '../app/kit.js';
import { stain3 } from '../live/stains.js';
import { note } from '../app/log.js';

let riseT = 0;
/* one body in ten minutes gets up. The rest stay down */ export function kill(o, by) {
  if (o.pl) return;
  if (o.net) {
    net.killed(o, by);
    o.net = null;
    o.lost_ = 1;
  }
  o.dead = 0.001;
  if (o.pio && save.turned) {
    save.turned = save.turned.filter(q => q.n !== o.pio);
    if (o.pio > 0) voice.drop(vid(o.pio));
  }
  if (o.scout && by) {
    by.fed = 150;
    for (const q of ents) if (HUNTS(q.kind) && Math.hypot(q.x - o.x, q.z - o.z) < 20) q.fed = Math.max(q.fed || 0, 90);
  }
  if (
    o.scout &&
    by?.kind === TURNED &&
    !o.lost_ &&
    !o.R.camp &&
    ents.filter(q => q.kind === TURNED || q.rise || q.want || q.spot).length < 3
  ) {
    o.want = 1; // it takes them where it was taken. Never more than three of them about
    o.u.uSoak.value = 0;
    o.u.uVar.value = 4 + (o.u.uVar.value % 4);
  }
  if (
    o.scout &&
    by &&
    RAIN(by.kind) &&
    by.kind !== TURNED &&
    by.kind !== SWOLLEN &&
    uniforms.uT.value > riseT &&
    !ents.some(q => q.kind === TURNED || q.rise || q.want) &&
    !o.lost_ &&
    !o.R.camp
  ) {
    riseT = uniforms.uT.value + 600;
    o.want = 1;
    o.u.uSoak.value = 0;
    o.u.uVar.value = 4 + (o.u.uVar.value % 4);
  }
  if (
    o.scout &&
    by?.kind === 8 &&
    !o.lost_ &&
    !o.R.camp &&
    ents.filter(q => q.kind === TURNED || q.want || q.spot).length < 3
  ) {
    o.spot = LYING;
    o.u.uSoak.value = 0;
    o.u.uVar.value = 4 + (o.u.uVar.value % 4);
  }
  /* what it brings up does the rain's work by itself */ note(
    (by.rain ? 'the rain' : NAME[by.kind]) + ' killed ' + NAME[o.kind],
  );
  if (player.by === o) {
    player.by = null;
    player.grab = 0;
  }
  o.snd?.scream?.(0.9, 0.7);
  setTimeout(() => o.snd?.hush(0.5), 500);
  cry(o, hear(o.x, o.y + 1, o.z, o.R), 1.2);
  if (o.kind === STALKER) due.stalk = 500;
  if (o.scout) {
    o.fallTo = by ? Math.atan2(o.x - by.x, o.z - by.z) : 0;
    if (o.sold) {
      game.soldT = 60;
      game.sold0 = 1;
    } else {
      game.scT = 100 + Math.random() * 90;
      summon(o);
    }
    for (const q of game.scouts)
      if (q !== o && !q.dead && Math.hypot(q.x - o.x, q.z - o.z) < 16)
        setTimeout(() => {
          if (ents.includes(q)) fright(q, by, 1);
        }, 400);
  }
}
// ---- whoever the rain's own creatures kill, they take back to it. By the ankles, walking backwards. The rain does the rest
export function rainFor(o) {
  const f = flood(o.R, o.x, o.z, 60, 1.6, false, true);
  let b = null,
    m = 1e9;
  /* never by way of the camp */ for (const [id, l] of leaks) {
    const p = f.get(id);
    if (p && loaded.has(id) && !l.R.camp && (l.perm || (l.a > 0.3 && l.t < l.life)) && p.d < m) {
      m = p.d;
      b = l;
    }
  }
  if (!b) {
    let q = null;
    m = 1e9;
    for (const p of f.values()) {
      const R = p.R;
      if (
        p.d < 5 ||
        p.d > 34 ||
        !loaded.has(R.id) ||
        R.camp ||
        R.foot.length ||
        R.area < 8 ||
        R.h < 2 ||
        leaks.get(R.id)
      )
        continue;
      const v = Math.abs(p.d - 13) + (out(R) < 4 ? 30 : 0) + (R.lev !== o.R.lev ? 12 : 0);
      if (v < m) {
        m = v;
        q = R;
      }
    }
    if (!q) return null;
    b = openLeak(q, 200);
    net.leak(q, 200, b.k);
    note('the rain came for a body');
  } // there is none near, so it comes in where they are going
  const via = f.get(b.R.id)?.via,
    vx = via ? b.x - via.x : 0,
    vz = via ? b.z - via.z : 0,
    vl = Math.hypot(vx, vz) || 1,
    c = clearSpot(b.R, b.x + (vx / vl) * 0.8, b.z + (vz / vl) * 0.8, 1.6) || clearSpot(b.R, b.x, b.z, 1.6) || b;
  /* a step past the middle, so that what it is pulling ends up there */ return {
    x: c.x,
    y: floorY(b.R, c.x, c.z),
    z: c.z,
    R: b.R,
    l: b,
  };
}
const ankles = o => {
  const p = o.doll.p,
    a = p[15],
    b = p[19];
  return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
};
export function unhand(e, how) {
  const o = e.load;
  e.load = null;
  e.got = 0;
  e.tgt = null;
  e.rig.reach = 0;
  e.rig.look = null;
  e.t = 0;
  e.to = null;
  e.route = null;
  if (o) o.tow = 0;
  if (how) note(how);
}
export function haul(e, dt) {
  const o = e.load;
  if (!o) return false;
  const g = e.rig;
  e.ht2 = (e.ht2 || 0) + dt;
  if (!ents.includes(o) || !o.dead || !o.doll || o.wake || e.foe || e.ht2 > 150) {
    unhand(e);
    return false;
  }
  if (player.alive && senses(e)) {
    unhand(e, 'dropped a body for you');
    return false;
  } // the living come first
  const a = ankles(o),
    d = Math.hypot(a[0] - e.x, a[2] - e.z),
    T = (e.tgt ||= rainFor(o));
  if (!T) {
    o.want = 0;
    unhand(e);
    return false;
  }
  if (!T.l.perm) T.l.life = Math.max(T.l.life, T.l.t + 40);
  g.fold = 0;
  g.pain = 0.15;
  e.t += dt;
  e.door(dt);
  if (!e.got) {
    g.look = a;
    g.reach = clamp(1.5 - d, 0, 1);
    if (d > 0.75) {
      nav(e, { x: a[0], y: o.y, z: a[2], R: o.R }, 1.7, dt, 0.24, NH[e.kind], NW[e.kind]);
      e.sp = e.moved / dt;
      e.gt = 0;
      e.nr = d < 1.3 && e.moved < 0.002 ? (e.nr || 0) + dt : 0;
      if (e.nr < 1) return true;
    }
    e.sp = 0;
    e.moved = 0;
    if ((e.gt = (e.gt || 0) + dt) > 0.9) {
      e.got = 1;
      sound.cloth();
      note(NAME[e.kind] + ' took a body');
    }
    return true;
  }
  if ((e.jam = (e.moved < 0.002 && !e.block) || Math.hypot(o.x - e.x, o.z - e.z) > 3.4 ? (e.jam || 0) + dt : 0) > 7) {
    e.jam = 0;
    o.ask = 12;
    if ((o.jams = (o.jams || 0) + 1) > 2) o.want = 0;
    unhand(e, 'could not get a body through');
    return true;
  }
  const lag = Math.hypot(o.x - e.x, o.z - e.z),
    v = 1.15 * clamp((2.5 - lag) / 0.7, 0.12, 1);
  g.yaw += Math.PI;
  if (e.oy !== undefined) e.oy += Math.PI;
  const there = nav(e, T, v, dt, 0.24, NH[e.kind], NW[e.kind]);
  g.yaw -= Math.PI;
  if (e.oy !== undefined) e.oy -= Math.PI;
  e.sp = e.moved / dt;
  g.look = [a[0], Math.max(a[1], e.y + 0.5), a[2]];
  g.reach = 1; // it never takes its eyes off what it is carrying
  if (e.on || e.climb) e.drop();
  if (there || (e.R === T.R && Math.hypot(e.x - T.x, e.z - T.z) < 0.45)) {
    unhand(e, 'laid a body in the rain');
    o.laid = 1;
    if (e.kind === TURNED) {
      e.st = 'back';
      e.vt = 6;
    } else {
      e.st = 'stand';
      e.home = { x: T.x, y: T.y, z: T.z, R: T.R };
    }
  }
  return true;
}
export function towed(o, dt) {
  const D = o.doll;
  if (!D || o.lie) return;
  let h = null;
  for (const q of ents) if (!q.dead && (q.net ? q.lnid && q.lnid === o.nid : q.load === o && q.got)) h = q;
  if (h) {
    o.want = 1;
    o.rise = 0;
    o.tow = 1;
    const S = h.rig.S.L.filter(l => l.hang),
      pt = h.rig.pts;
    if (!pt || S.length < 2) return;
    const H2 = S.slice(0, 2).map(l => pt[l.ids[2]][1]),
      k =
        Math.hypot(H2[0][0] - D.p[15][0], H2[0][2] - D.p[15][2]) +
          Math.hypot(H2[1][0] - D.p[19][0], H2[1][2] - D.p[19][2]) <
        Math.hypot(H2[1][0] - D.p[15][0], H2[1][2] - D.p[15][2]) +
          Math.hypot(H2[0][0] - D.p[19][0], H2[0][2] - D.p[19][2])
          ? 0
          : 1,
      G2 = [H2[k], H2[1 - k]].map(p => [p[0], Math.min(p[1], h.y + 0.85), p[2]]);
    D.done = 0;
    D.still = 0;
    D.t = 1;
    D.hit = 2;
    D.pull = [
      [15, G2[0], 0.22],
      [19, G2[1], 0.22],
      [16, [G2[0][0], G2[0][1] + 0.1, G2[0][2]], 0.06],
      [20, [G2[1][0], G2[1][1] + 0.1, G2[1][2]], 0.06],
    ];
    const Cr = (h.crumb ||= []);
    if (!Cr.length || Math.hypot(Cr[0][0] - h.x, Cr[0][1] - h.z) > 0.12) {
      Cr.unshift([h.x, h.z]);
      if (Cr.length > 40) Cr.pop();
    }
    for (const [i, back] of [
      [0, 1.5],
      [1, 1.7],
      [2, 2.0],
      [3, 2.15],
    ]) {
      let d = 0,
        k = 0;
      while (k + 1 < Cr.length && d < back) {
        d += Math.hypot(Cr[k + 1][0] - Cr[k][0], Cr[k + 1][1] - Cr[k][1]);
        k++;
      }
      if (d >= back) D.pull.push([i, [Cr[k][0], D.p[i][1], Cr[k][1]], 0.035]);
    } // round corners it goes the way it was pulled, not across them
    const c = D.p[1];
    if (!inside(o.R, c[0], c[2], 0))
      for (const q of o.R.opens) {
        const N = q.pass && world.other(o.R, q);
        if (N && inside(N, c[0], c[2], 0) && Math.abs(floorY(N, c[0], c[2]) - c[1]) < 1) {
          o.R = N;
          break;
        }
      }
    if ((o.fu = (o.fu || 0) - dt) < 0) {
      o.fu = 0.25;
      o.rig.furn =
        Math.hypot(o.x - h.x, o.z - h.z) > 2.3
          ? []
          : (o.R.occ || occluders(o.R)).filter(q => Math.hypot(q[0] - o.x, q[1] - o.z) < 2.6 + Math.max(q[4], q[5]));
    }
    o.y = floorY(o.R, clamp(o.x, o.R.x0, o.R.x1), clamp(o.z, o.R.z0, o.R.z1));
    o.sp = 0.4;
    o.door(dt);
    o.sp = 0;
    const b = D.p[3],
      l = (o.sm ||= [b[0], b[2]]),
      m = Math.hypot(b[0] - l[0], b[2] - l[1]);
    if (m > 0.22) {
      if (m < 1 && inside(o.R, b[0], b[2], 0.08))
        stain3(
          (b[0] + l[0]) / 2,
          floorY(o.R, b[0], b[2]),
          (b[2] + l[1]) / 2,
          Math.atan2(b[0] - l[0], b[2] - l[1]),
          m * 0.85 + 0.1,
          2,
          o.R,
        );
      o.sm = [b[0], b[2]];
      if (Math.random() < 0.22) sound.cloth(0.5);
    }
    return;
  }
  if (o.tow || (D.pull && !D.up)) {
    o.tow = 0;
    o.fu = 0;
    D.pull = null;
    D.t = 2;
    D.done = 0;
  }
  if (!o.want || o.lost_) return; // somebody else's game sees to it
  const l = leaks.get(o.R.id);
  if (l && l.a > 0.3 && Math.hypot(o.x - l.x, o.z - l.z) < l.r + (o.laid ? 3.4 : 1.7)) {
    if (!o.rise) {
      o.rise = o.dead + 9 + Math.random() * 5;
      note('a body in the rain');
    }
    if (!l.perm) l.life = Math.max(l.life, l.t + 25);
    return;
  }
  o.rise = 0;
  if (o.dead > 2.6 && (o.ask = (o.ask || 0) - dt) < 0) {
    o.ask = 0.6;
    let b = null,
      m = 15;
    for (const q of ents)
      if (RAIN(q.kind) && !q.dead && !q.net && !q.load && !q.foe && !q.sw && q.st !== 'hold') {
        const d = Math.hypot(q.x - o.x, q.z - o.z) + Math.abs(q.y - o.y) * 3;
        if (d < m && !(player.alive && senses(q))) {
          m = d;
          b = q;
        }
      }
    if (b) {
      b.load = o;
      b.got = 0;
      b.crumb = null;
      b.jam = 0;
      b.tgt = null;
      b.ht2 = 0;
      b.gt = 0;
      b.nr = 0;
      b.route = null;
      b.way2 = null;
    }
  }
}
export function dragged(e, grip, B, dt) {
  // limp, and pulled by the ankles: the feet at the hand, the rest of it strung out along the way it came
  const g = e.rig,
    c = B[0];
  e.held = 1;
  e.sp = 0;
  e.moved = 0;
  e.stand = null;
  e.R = c[3];
  if (e.kind !== PERSON) {
    e.x = c[0];
    e.z = c[2];
    e.y = c[1] - 0.1;
    g.fold = 1.2;
    g.reach = 1;
    g.pain = 1;
    g.yaw = Math.atan2(c[0] - grip[0], c[2] - grip[2]);
    e.pose(dt);
    return;
  }
  if (!e.doll) {
    if (!g.pts) {
      g.p = [e.x, e.y, e.z];
      g.update(1 / 60, 0);
    }
    e.doll = new Doll(g, [0, 0], 0);
    e.doll.hit = 2;
  }
  const D = e.doll,
    l = g.lim;
  g.furn = [];
  D.up = 0;
  D.done = 0;
  D.still = 0;
  D.t = 1;
  D.pull = [
    [15, grip, 0.34],
    [19, [grip[0], grip[1] - 0.05, grip[2]], 0.28],
    [16, [grip[0], grip[1] + 0.12, grip[2]], 0.08],
    [20, [grip[0], grip[1] + 0.1, grip[2]], 0.08],
    ...B.map((p, i) => [i, p, 0.1]),
  ];
  g.lim = () => {};
  D.step(dt);
  g.lim = l;
  const q = D.p[1];
  e.x = q[0];
  e.z = q[2];
  e.y = floorY(e.R, clamp(e.x, e.R.x0, e.R.x1), clamp(e.z, e.R.z0, e.R.z1));
}
export function standUp(e, dt) {
  // it let go. True once they are on their feet
  const D = e.doll;
  if (!D) {
    e.held = 0;
    return true;
  }
  if (!e.stand) {
    const g = e.rig,
      c = clearSpot(e.R, e.x, e.z, 1.6) || e;
    D.pull = null;
    e.lifted = 0;
    e.x = c.x;
    e.z = c.z;
    e.y = floorY(e.R, c.x, c.z);
    e.door(0);
    e.stand = Object.assign(new Rig(10, g.g), {
      clamp: g.clamp,
      lim: g.lim,
      surf: g.surf,
      yaw: g.yaw,
      p: [e.x, e.y, e.z],
    });
    for (let i = 0; i < 12; i++) e.stand.update(1 / 60, 0);
  }
  e.stand.update(dt, 0);
  if (!D.raise(dt, e.stand)) return false;
  e.rig.yaw = e.stand.yaw;
  e.held = 0;
  e.doll = null;
  e.stand = null;
  e.st = 'rest';
  e.t = 0;
  e.to = null;
  return true;
}
