// Points of interest: what a picture is of, and what the camp will pay to see it.
import * as THREE from 'three';
import { trace, hit } from '../light/trace.js';
import { save, world } from '../app/save.js';
import { camera } from '../render/renderer.js';
import { viewfinder } from '../render/frame.js';
import { leaks, player } from '../live/here.js';
import { DR } from '../live/distances.js';
import { beam, glow } from '../creatures/senses.js';
import { CENTI, MASS, REACHER } from '../creatures/kinds.js';
import { S } from '../core/size.js';

// What they pay, once for each. A creature they have seen before is still worth a little
export const WORTH = {
  creature: 8,
  big: 20,
  again: 2,
  wrong: 6,
  rain: 5,
  growth: 4,
  landmark: 4,
  harbor: 4,
  drop: 3,
  stain: 2,
};
save.snaps ||= [];
save.sold ||= {};
const MOST = 24,
  to = new THREE.Vector3();
const near = (p, r) => !!p && Math.hypot(hit.x - p.x, hit.z - p.z) < r;
// what is at the end of one line of sight
function spot() {
  const R = hit.R,
    at = (k, id, name) => ({ key: k[0] + id, name, pay: WORTH[k] });
  const l = leaks.get(R.id);
  if (l && l.a > 0.3 && near(l, l.r + 1)) return at('rain', R.id, 'rain indoors');
  if (near(R.fluid, R.fluid?.r + 0.6)) return at('growth', R.id, 'a growth');
  if (R.an) return at('wrong', R.an.id, 'a wrong place');
  if (R.harbor) return at('harbor', R.id, 'a harbor');
  if (near(R.spot, 2.2)) return at('landmark', Math.round(R.spot.x) + ',' + Math.round(R.spot.z), 'a landmark');
  if (hit.s !== 1 && player.y - hit.y > 3)
    return at('drop', Math.floor(hit.x / S) + ',' + Math.floor(hit.z / S), 'a long drop');
  if (near(R.old, R.old?.r + 0.4)) return { key: 'o' + R.id, name: 'an old stain', pay: WORTH.stain };
  return null;
}
// e is the creature in the picture, if there is one. It always counts for more than the room it is in
export function subject(e) {
  if (e) {
    const big = e.kind === CENTI || e.kind === MASS || e.kind === REACHER,
      key = 'c' + e.kind;
    return { key, name: 'a creature', pay: save.sold[key] ? WORTH.again : big ? WORTH.big : WORTH.creature };
  }
  const o = camera.position,
    from = player.hid || player;
  let b = null;
  for (const [u, v] of [
    [0, 0],
    [0, -0.3],
    [-0.35, 0],
    [0.35, 0],
    [0, 0.3],
  ]) {
    to.set(u, v, 0.5).unproject(camera).sub(o).normalize();
    if (!trace(world, player.R, from.x, o.y, from.z, to.x, to.y, to.z, 22 * viewfinder.z, DR) || !hit.R || hit.s === 4)
      continue;
    if (glow(hit.R, hit.x, hit.z) < 0.05 && beam(hit.x, hit.y, hit.z) < 0.08) continue;
    const s = spot();
    if (s && !save.sold[s.key] && !(b && b.pay >= s.pay)) b = s;
  }
  return b;
}
const have = s => save.snaps.some(q => q.key === s.key);
// Kept with your map until you are back: worth nothing to anybody out here
export function keepShot(s, id) {
  if (!s || have(s) || save.snaps.length >= MOST) return '';
  save.snaps.push({ ...s, id });
  return ` It is ${s.name}. Worth $${s.pay} at camp.`;
}
export const wanted = s => (s && !have(s) ? `Point of interest: ${s.name}, $${s.pay}` : s ? 'You have this one' : '');
export const unsold = () => save.snaps.length;
export const pictures = n => n + (n === 1 ? ' picture' : ' pictures');
export function sell() {
  let sum = 0;
  const n = save.snaps.length;
  for (const s of save.snaps) {
    sum += s.pay;
    save.sold[s.key] = 1;
  }
  save.snaps.length = 0;
  save.seenN = (save.seenN || 0) + n;
  return { n, sum };
}
export function loseShots() {
  const n = save.snaps.length;
  save.snaps.length = 0;
  return n;
}
