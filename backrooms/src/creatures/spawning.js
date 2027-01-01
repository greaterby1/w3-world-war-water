// Who is out there, and how rare each of them is.
import { rng } from '../core/rng.js';
import { ceilY, inside } from '../world/gen.js';
import * as sound from '../sound/audio.js';
import { game } from '../app/state.js';
import { JOIN, save, world } from '../app/save.js';
import { uniforms } from '../render/renderer.js';
import { bodies, leaks, loaded } from '../live/streaming.js';
import { player } from '../player/player.js';
import { slide } from '../live/collision.js';
import { vis } from '../render/visibility.js';
import { ents, glow, spent } from './senses.js';
import { cellAt, clearSpot, grid } from './pathing.js';
import { Ent } from './ent.js';
import { NAME, centi, crew2, mass, net, note, perch, reachOne, returned, sit, staff } from '../game.js';

// How many doorways from the camp a room is. Near it there is almost nothing; what screams and what stalks only live ten rooms out and beyond
export const FAR = 10;
let outMap = null;
export function out(R) {
  if (!outMap) {
    const c = world.chunk(0, 0).rooms.find(q => q.camp);
    outMap = new Map([[c.id, 0]]);
    let q = [c];
    for (let h = 1; h < FAR; h++) {
      const n = [];
      for (const A of q)
        for (const o of A.opens) {
          if (!o.pass) continue;
          const N = world.other(A, o);
          if (N && !outMap.has(N.id)) {
            outMap.set(N.id, h);
            n.push(N);
          }
        }
      q = n;
    }
  }
  return outMap.get(R.id) ?? FAR;
}
export const rainKind = v => (v < 0.43 ? 7 : v < 0.86 ? 9 : 8); // the swollen is one in seven
export const RARE = 0.63,
  STILL = 0.68; // how often anything turns up, for every kind at once, and the still ones again on top
export function lives(R, wild) {
  const h = out(R);
  return rng(R.rs + 77).r(0, 1) < (h < 4 ? 0 : h < FAR ? (wild ? 0 : 0.22) : wild ? 0.6 : 0.8) * RARE;
}
export const quiet = () => !!save.quiet && !JOIN && !net.on; // explorer mode: alone, with nothing else in here but the staff
export function empty() {
  // whatever was already about, gone
  for (const e of [...ents])
    if (e.kind !== 10 && !e.net && !e.pl) {
      if (player.by === e) {
        player.by = null;
        player.grab = 0;
      }
      e.gone();
    }
  for (const l of leaks.values()) l.brood = l.mass = 0;
  if (centi.on) centi.clear();
  if (reachOne.on) reachOne.clear();
  if (mass.on) mass.clear();
}
export function spawn() {
  if (quiet()) return empty();
  returned();
  if (bodies.slice(0, 4).some(b => !b)) return;
  for (const [id, p] of game.paths) {
    if (p.d > 34 || p.d < 7 || !loaded.has(id) || spent.has(id)) continue;
    const R = p.R;
    if (!net.mine(R)) continue;
    if (
      R.way ||
      (!R.leak &&
        save.job?.rid !== R.id &&
        !rng(R.rs + 923).p(R.area / 60)) /* by the floor, not by the door: small rooms are not each owed something */ ||
      (R.hm && !R.leak && save.job?.rid !== R.id && rng(R.rs + 920).p(0.75))
    ) {
      spent.add(id);
      continue;
    }
    if (!R.leak && save.job?.rid !== R.id && !lives(R, R.nest)) {
      spent.add(id);
      continue;
    }
    if (R.nest && game.calm <= 0 && ents.filter(e => e.kind === 0).length < 2) {
      spent.add(id);
      const r = rng(R.rs + 4),
        hi = R.h > 3.6 && r.p(0.6),
        e = r.pick(R.edges),
        s = r.r(0.15, 0.85) * e.len;
      const x = R.fluid && !hi ? R.fluid.x + (R.x - R.fluid.x) * 0.25 : e.ax + e.ux * s + e.nx * 0.7,
        z = R.fluid && !hi ? R.fluid.z + (R.z - R.fluid.z) * 0.25 : e.az + e.uz * s + e.nz * 0.7;
      if (!inside(R, x, z, 0.3)) continue;
      const cs = hi && !R.struct.length ? { x, z } : clearSpot(R, x, z, 4);
      if (!cs) continue;
      const n = new Ent(0, R, cs.x, cs.z);
      n.rig.fold = 1;
      n.rig.yaw = Math.atan2(-e.nx, -e.nz);
      if (hi && !R.struct.length) {
        n.rig.flip = 1;
        n.y = ceilY(R, x, z) - 0.06;
      }
      n.snd = sound.voice();
      ents.push(n);
    } else if (R.lost && !ents.some(e => e.kind === 3)) {
      spent.add(id);
      const c3 = clearSpot(R, R.x, R.z);
      if (!c3) continue;
      const e = new Ent(3, R, c3.x, c3.z),
        p = Math.random() < 0.35 && !vis.has(id) ? perch(R, e) : null;
      if (p) {
        sit(e, p);
        e.st = 'perch';
        ents.push(e);
      } else if (inside(R, e.x, e.z, 0.4) && !R.foot.length) {
        e.st = 'roam';
        ents.push(e);
      } else e.gone();
    } else if (ents.length < 9 + staff.length + game.scouts.length + crew2.busy()) {
      const dk = glow(R, R.x, R.z) < 0.2,
        r = rng(R.rs + 911),
        v = r.r(0, 1),
        t = uniforms.uT.value,
        put = (k, st) => {
          spent.add(id);
          if (!bodies[k] || !inside(R, R.x, R.z, 0.35)) return;
          const b = clearSpot(R, R.x, R.z);
          if (!b) return;
          const e = new Ent(k, R, b.x, b.z);
          e.st = st;
          e.home = { x: b.x, y: e.y, z: b.z, R };
          e.rig.yaw = r.r(0, 6.28);
          ents.push(e);
          note(NAME[k]);
          return e;
        };
      if (R.leak || save.job?.rid === R.id) {
        if (r.p(R.leak ? 0.4 : 0.85) && lives(R) && game.calm <= 0) put(rainKind(v), 'stand');
        else spent.add(id);
      } else if (Math.hypot(R.x - 18, R.z - 18) < 22) spent.add(id);
      else if (R.D === 'classic' && v > 0.95 && R.area > 12 && R.h > 2.5) {
        if (lives(R) && game.calm <= 0 && !ents.some(e => e.kind === 12)) put(12, 'still');
        else spent.add(id);
      } else if (dk) {
        if (R.figure || v < 0.11) {
          spent.add(id);
          if (rng(R.rs + 733).p(STILL) && ents.filter(e => e.kind === 1).length < 2) figure(R, r);
        } else if (v < 0.205 && v >= 0.18 && R.area > 7 && R.h > 2) {
          if (!ents.some(e => e.kind === 13) && game.calm <= 0) {
            const e = put(13, 'back');
            if (e) {
              const i = r.i ? Math.floor(r.r(0, 4)) : 0;
              e.u.uVar.value = 4 + i;
              e.pit = r.r(0.8, 1.35);
            }
          }
        } else if (R.D === 'basement' && v > 0.3 && v < 0.75 && R.area > 7 && R.h > 1.9) {
          /* they are only ever down there */ if (!ents.some(e => e.kind === 6) && game.calm <= 0) put(6, 'lurk');
        } else spent.add(id);
      } else if (v < 0.016 && R.h > 1.9) {
        if (ents.filter(e => e.kind === 4).length < 2) put(4, 'idle');
      } else if (v < 0.023 && R.h > 1.2) {
        if (t > 60 && game.calm <= 0 && !ents.some(e => e.kind === 5)) put(5, 'prowl');
      } else spent.add(id);
    }
  }
  save.dead.forEach((d, i) => {
    const k = 'dead' + i;
    if (spent.has(k) || !bodies[1] || out(player.R) < 4) return;
    const near = [...game.paths.values()]
      .filter(
        p =>
          p.d < 32 &&
          p.d > 8 &&
          loaded.has(p.R.id) &&
          !p.R.lev === !(d.y > 3.2) &&
          Math.hypot(p.R.x - d.x, p.R.z - d.z) < 22 &&
          glow(p.R, p.R.x, p.R.z) < 0.2,
      )
      .sort((a, b) => Math.hypot(a.R.x - d.x, a.R.z - d.z) - Math.hypot(b.R.x - d.x, b.R.z - d.z))[0];
    if (near) {
      spent.add(k);
      figure(near.R, rng(near.R.rs + i));
    }
  }); // the ones before you, in the nearest dark
}
export function figure(R, r) {
  for (let i = 0; i < 12; i++) {
    const e = r.pick(R.edges),
      s = r.r(0.15, 0.85) * e.len,
      x = e.ax + e.ux * s + e.nx * 0.42,
      z = e.az + e.uz * s + e.nz * 0.42;
    if (!inside(R, x, z, 0.35) || e.opens.some(o => s > o.s0 - 0.4 && s < o.s1 + 0.4)) continue;
    const b = { x, z, R };
    slide(b, 0, 0, 0.3, 1.8, 0.5);
    if (Math.hypot(b.x - x, b.z - z) > 0.2 || cellAt(grid(R), x + e.nx * 0.15, z + e.nz * 0.15) % 3) continue;
    const n = new Ent(1, R, x, z);
    n.rig.yaw = Math.atan2(-e.nx, -e.nz);
    ents.push(n);
    return n;
  }
}
