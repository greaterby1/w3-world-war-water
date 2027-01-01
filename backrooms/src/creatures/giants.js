// Setting up the blood mass, the centipede, the Reach and the swollen’s sickness.
import { HP, NAME, RAIN, PERSON } from './kinds.js';
import { hurtIt } from '../player/fight.js';
import { ceilY } from '../world/gen/measure.js';
import * as sound from '../sound/audio.js';
import { game } from '../app/state.js';
import { clamp, world } from '../app/save.js';
import { mk, scene, uniforms } from '../render/renderer.js';
import { viewfinder } from '../render/frame.js';
import { doors, loaded, ents, vis, player } from '../live/here.js';
import { sting } from '../player/player.js';
import { DR, hear, lookup } from '../live/distances.js';
import { f3, lampsAt } from '../render/lamps.js';
import { inView, los } from '../render/visibility.js';
import { beam, glow, noise } from './senses.js';
import { touch } from './pathing.js';
import { out } from '../live/outside.js';
import { hurtNow, struck } from './blows.js';
import { kc } from '../player/view.js';
import { cry } from './voices.js';
import { dragged, kill } from './killing.js';
import { fright } from '../people/scouts.js';
import { die } from '../game.js';
import { net, massPlug, centiPlug, reachPlug, spewPlug } from '../app/kit.js';
import { say } from '../ui/say.js';
import { stain3 } from '../live/stains.js';
import { note } from '../app/log.js';
import { lower } from '../player/inhand.js';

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
// what all four are told about the world around them
const around = {
  mk,
  scene,
  loaded,
  ents,
  A: sound,
  vis,
  out,
  hear,
  note: s => note(s),
  RAIN,
  NAME,
  kill: (e, by) => kill(e, by),
  die: h => die(h),
  net: () => net,
  light: lightAt,
  say: (...a) => say(...a),
  struck: (...a) => struck(...a),
  sting: v => sting(v),
  stain: (...a) => stain3(...a),
  glow,
  noise: () => noise(),
  los,
  kc,
  cam: () => viewfinder.up,
  lower: () => lower('camera'),
  time: () => uniforms.uT.value,
  cry: e => {
    if (e.kind === PERSON) sound.shriek(hear(e.x, e.y + 1, e.z, e.R), e.pit || 1);
    else cry(e, hear(e.x, e.y + 1, e.z, e.R), 1);
  },
};
Object.assign(massPlug, around, {
  doors,
  W: world,
  P: player,
  D: null,
  paths: () => game.paths,
});
Object.assign(centiPlug, around, {
  hurtNow: () => hurtNow(11),
  inView: (...a) => inView(...a),
  beam: (...a) => beam(...a),
});
Object.assign(reachPlug, around, {
  hurtNow: k => hurtNow(k),
  hurtIt,
  drag: (...a) => dragged(...a),
  shut: DR,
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
Object.assign(spewPlug, around, {
  HP,
  touch,
  fright: (q, e) => fright(q, e),
  shriek: q => sound.shriek(hear(q.x, q.y + 1.5, q.z, q.R), q.pit || 1),
  drag: e => {
    const l = Math.hypot(player.x - e.x, player.z - e.z) || 1;
    if (net.own) net.struck(e, (player.x - e.x) / l, (player.z - e.z) / l);
    else struck(8, ((player.x - e.x) / l) * 0.2, ((player.z - e.z) / l) * 0.2);
  },
});
