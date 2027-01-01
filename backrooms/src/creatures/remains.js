// Bodies, and everybody agreeing about them. Each game keeps its own copy of whatever is lying about, and about once a second says what it
// has. Whoever is missing one puts it down where the others have it, and once one has been taken away it is gone for everyone
import { PERSON, TURNED } from './kinds.js';
import { Doll } from '../bodies/ragdoll.js';
import { Ent } from './ent.js';
import { inside, floorY } from '../world/gen/measure.js';
import { occluders } from '../light/trace.js';
import { bodies, ents, loaded, player, vis } from '../live/here.js';
import { stain3 } from '../live/stains.js';
import { uniforms } from '../render/renderer.js';
import { net } from '../app/kit.js';
import { note } from '../app/log.js';
import { cents } from '../core/math.js';

const NEAR = 75,
  taken = new Map(); // which ones have been taken away, and when
export function settle(e, to) {
  // down already, with nobody having seen it fall
  const g = e.rig,
    R = e.R;
  g.p = [e.x, e.y, e.z];
  g.update(0.016, 0);
  g.furn = (R.occ || occluders(R)).filter(o => Math.hypot(o[0] - e.x, o[1] - e.z) < 2.6 + Math.max(o[4], o[5]));
  e.fallTo = to;
  e.doll = new Doll(g, [Math.sin(to), Math.cos(to)], 1.1);
  for (let i = 0; i < 90 && !e.doll.done; i++) e.doll.step(1 / 30);
  e.doll.done = 1;
  e.doll.hit = 2;
}
const follow = e => {
  const c = e.doll.p[1];
  if (inside(e.R, c[0], c[2], 0.1)) {
    e.x = c[0];
    e.z = c[2];
  }
};
function shift(e, x, z) {
  const D = e.doll,
    dx = x - D.p[1][0],
    dz = z - D.p[1][2];
  for (const q of [D.p, D.o])
    for (const p of q) {
      p[0] += dx;
      p[2] += dz;
    }
  D.done = 0;
  D.still = 0;
  e.x = x;
  e.z = z;
}
export function lingers(e, dt, age, wait) {
  // it stays until nobody, here or in anybody else's game, has looked for a while. Then whoever is nearest clears it away for everyone
  e.un = vis.has(e.R.id) || !net.alone(e.x, e.z, 30) ? 0 : (e.un || 0) + dt;
  if (Math.hypot(e.x - player.x, e.z - player.z) > NEAR + 5) return e.gone();
  if (!(e.dead > age && e.un > wait) || !net.mine(e.R)) return;
  note('body taken');
  if (e.nid) taken.set(e.nid, uniforms.uT.value);
  e.gone();
}
export const remains = tag => [
  ents
    .filter(e => e.dead > 2.5 && !e.wake && !e.pl && !e.show && !e.tow)
    .slice(0, 24)
    .map(e => [
      tag(e),
      e.kind,
      cents(e.x),
      cents(e.z),
      e.R.id,
      cents(e.rig.yaw),
      cents(e.fallTo || 0),
      cents(e.u.uVar?.value ?? 0),
      e.u.uSuit?.value ?? -1,
      cents(e.pit || 1),
      e.vk || 0,
      e.scout ? 1 : 0,
      cents(e.u.uSoak?.value ?? 0),
    ]),
  [...taken]
    .filter(([, t]) => uniforms.uT.value - t < 90)
    .slice(-30)
    .map(q => q[0]),
];
export function told([there, went], roomOf, num, arm) {
  const name = s => typeof s === 'string' && s.length < 17;
  if (Array.isArray(went))
    for (const id of went.slice(0, 30)) {
      if (!name(id) || taken.has(id)) continue;
      taken.set(id, uniforms.uT.value);
      const e = ents.find(o => o.nid === id);
      if (e?.dead && !e.wake) e.gone();
    }
  if (taken.size > 300) for (const k of [...taken.keys()].slice(0, 100)) taken.delete(k);
  if (!Array.isArray(there)) return;
  for (const a of there.slice(0, 24)) {
    if (!Array.isArray(a) || !name(a[0]) || taken.has(a[0])) continue;
    const kind = a[1] | 0,
      x = num(a[2]),
      z = num(a[3]),
      was = ents.find(o => o.nid === a[0]);
    if (was) {
      if (was.lost_ && was.dead > 4 && was.doll && !was.wake && !was.tow && !vis.has(was.R.id)) {
        const R = roomOf(a[4]);
        if (R && Math.hypot(was.x - x, was.z - z) > 0.8 && inside(R, x, z, 0.1)) {
          was.R = R;
          was.y = floorY(R, x, z);
          shift(was, x, z);
        }
      }
      continue;
    }
    const R = roomOf(a[4]);
    if (!player.alive && Math.hypot(x - player.x, z - player.z) < 3) continue; // your own, while you are still looking out of it
    if (
      kind < 0 ||
      kind > 13 ||
      kind === 11 ||
      !bodies[kind] ||
      !R ||
      !loaded.has(R.id) ||
      ents.length > 60 ||
      Math.hypot(x - player.x, z - player.z) > NEAR - 5 ||
      !inside(R, x, z, 0.05)
    )
      continue;
    const e = new Ent(kind, R, x, z);
    e.nid = a[0];
    e.lost_ = 1;
    e.dead = 12;
    e.rig.yaw = num(a[5]);
    e.pit = num(a[9], 0.5, 2, 1);
    if (name(a[10])) e.vk = a[10];
    if (kind === PERSON || kind === TURNED) {
      const v = num(a[7], 0, 9);
      e.u.uVar.value = v;
      e.u.uSuit.value = num(a[8], -1, 7, -1) | 0;
      if (a[11]) {
        e.scout = 1;
        if (v > 7.5) arm(e);
      }
      settle(e, num(a[6]));
      shift(e, x, z);
      follow(e);
    } else e.rig.fold = 1.3;
    if (e.u.uSoak) e.u.uSoak.value = num(a[12], 0, 1);
    stain3(x, floorY(R, x, z), z, 1, 0.5, 3, R);
    ents.push(e);
    note('a body somebody else knew about');
  }
}
