// Setting up the blood mass, the centipede, the Reach and the swollen’s sickness.
import { HP, hurtIt } from '../player/fight.js';
import { ceilY } from '../world/gen.js';
import * as sound from '../sound/audio.js';
import { makeMass } from './mass.js';
import { makeCenti } from './centi.js';
import { makeReach } from './reach.js';
import { makeSpew } from './spew.js';
import { game } from '../app/state.js';
import { clamp, world } from '../app/save.js';
import { mk, scene, uniforms } from '../render/renderer.js';
import { viewfinder } from '../render/frame.js';
import { doors, loaded } from '../live/streaming.js';
import { player, sting } from '../player/player.js';
import { DR, hear, lookup } from '../live/distances.js';
import { f3, lampsAt } from '../render/lamps.js';
import { inView, los, vis } from '../render/visibility.js';
import { beam, ents, glow, noise } from './senses.js';
import { touch } from './pathing.js';
import { out } from './spawning.js';
import { hurtNow, struck } from './blows.js';
import { kc } from './holds.js';
import { NAME, RAIN, cry } from './factions.js';
import { dragged, kill } from './killing.js';
import { fright } from '../people/scouts.js';
import { die, net, note, raise, say, stain3 } from '../game.js';

export const mass = makeMass({
  mk,
  loaded,
  doors,
  W: world,
  ents,
  P: player,
  D: null,
  A: sound,
  vis,
  out,
  hear,
  note: s => note(s),
  RAIN,
  kill: (e, by) => kill(e, by),
  paths: () => game.paths,
  net: () => net,
});
// ---- the director. Almost all of this leads nowhere, which is what makes the rest work.
const lightAt = (R, x, y, z) => {
  const L = loaded.get(R.id);
  if (!L) return [0.02, 0.02, 0.02];
  const u = clamp((x - R.x0) / (R.x1 - R.x0), 0, 1),
    v = clamp((z - R.z0) / (R.z1 - R.z0), 0, 1),
    k = clamp((y - R.lo) / Math.max(1, ceilY(R, x, z) - R.lo), 0, 1);
  lookup(L, 1, u, v, f3);
  const a = [...f3];
  lookup(L, 0, u, v, f3);
  const q = lampsAt(L, x, z, 1);
  return a.map((c, i) => (c * (0.4 + 0.6 * k) + f3[i] * R.fc[i] * 0.9 + f3[i] * (1 - k) * 0.35) * q);
};
export const centi = makeCenti({
  mk,
  scene,
  loaded,
  W: world,
  ents,
  P: player,
  A: sound,
  vis,
  out,
  hear,
  note: s => note(s),
  RAIN,
  NAME,
  kill: (o, by) => kill(o, by),
  die: h => die(h),
  say: (...a) => say(...a),
  struck: (...a) => struck(...a),
  sting: v => sting(v),
  hurtNow: () => hurtNow(11),
  stain: (...a) => stain3(...a),
  glow,
  noise: () => noise(),
  inView: (...a) => inView(...a),
  los,
  beam: (...a) => beam(...a),
  kc,
  net: () => net,
  cam: () => viewfinder.up,
  lower: () => raise(false),
  time: () => uniforms.uT.value,
  cry: e => {
    if (e.kind === 10) sound.shriek(hear(e.x, e.y + 1, e.z, e.R), e.pit || 1);
    else cry(e, hear(e.x, e.y + 1, e.z, e.R), 1);
  },
  light: lightAt,
});
export const reachOne = makeReach({
  struck: (...a) => struck(...a),
  hurtNow: k => hurtNow(k),
  hurtIt,
  drag: (...a) => dragged(...a),
  mk,
  scene,
  loaded,
  W: world,
  ents,
  P: player,
  A: sound,
  vis,
  out,
  hear,
  note: s => note(s),
  NAME,
  kill: (o, by) => kill(o, by),
  die: h => die(h),
  say: (...a) => say(...a),
  sting: v => sting(v),
  stain: (...a) => stain3(...a),
  glow,
  noise: () => noise(),
  los,
  shut: DR,
  kc,
  net: () => net,
  cam: () => viewfinder.up,
  lower: () => raise(false),
  time: () => uniforms.uT.value,
  cry: e => {
    if (e.kind === 10) sound.shriek(hear(e.x, e.y + 1, e.z, e.R), e.pit || 1);
    else cry(e, hear(e.x, e.y + 1, e.z, e.R), 1);
  },
  light: lightAt,
  gnash: a => sound.gnash(a),
  breathe: (a, v) => sound.breathe(a, v),
  gape: a => sound.gape(a),
  creak: a => sound.creak(a),
  knuckle: (h, v) => {
    const a = hear(h.x, h.y, h.z, h.R);
    if (a.d < 16) sound.knuckle(a, v);
  },
  pat: (h, v) => {
    const a = hear(h.x, h.y, h.z, h.R);
    if (a.d < 14) sound.pat(a, v);
  },
  foot: (p, R, slim) => {
    const a = hear(...p, R);
    if (a.d < 26) sound.plant(a, slim ? 0.3 : 0.7);
  },
});
export const spew = makeSpew({
  mk,
  scene,
  loaded,
  W: world,
  ents,
  P: player,
  A: sound,
  hear,
  note: s => note(s),
  RAIN,
  HP,
  touch,
  stain: (...a) => stain3(...a),
  kill: (o, by) => kill(o, by),
  die: h => die(h),
  struck: (...a) => struck(...a),
  fright: (q, e) => fright(q, e),
  shriek: q => sound.shriek(hear(q.x, q.y + 1.5, q.z, q.R), q.pit || 1),
  time: () => uniforms.uT.value,
  light: lightAt,
  kc,
  drag: e => {
    const l = Math.hypot(player.x - e.x, player.z - e.z) || 1;
    if (net.own) net.struck(e, (player.x - e.x) / l, (player.z - e.z) / l);
    else struck(8, ((player.x - e.x) / l) * 0.2, ((player.z - e.z) / l) * 0.2);
  },
}); // it knows which cupboard you are in
