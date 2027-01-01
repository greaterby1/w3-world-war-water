// Setting up jobs, carrying, fighting, the shop and the crews.
import { makeChalk } from '../player/chalk.js';
import * as THREE from 'three';
import { trace, hit } from '../light/trace.js';
import { PAY } from '../player/supplies.js';
import { makeJobs } from '../camp/jobs.js';
import * as shaders from '../render/shaders.js';
import * as sound from '../sound/audio.js';
import { game } from './state.js';
import { TOUCH, save, store, world } from './save.js';
import { camera, mk, scene, uniforms } from '../render/renderer.js';
import { amb6, pool, redo, shut, paint } from '../live/streaming.js';
import { bodies, loaded, ents, player } from '../live/here.js';
import { DR, flood, hear } from '../live/distances.js';
import { ambAt } from '../render/lamps.js';
import { slide, top } from '../live/collision.js';
import { los } from '../render/visibility.js';
import { glow } from '../creatures/senses.js';
import { clearSpot } from '../creatures/pathing.js';
import { folkG, grids } from '../creatures/ground.js';
import { nav } from '../creatures/navigate.js';
import { kc } from '../player/view.js';
import { HOSTILE } from '../creatures/kinds.js';
import { cry } from '../creatures/voices.js';
import { kill } from '../creatures/killing.js';
import { sprawl } from '../creatures/fallen.js';
import { campRoom, camped } from '../camp/places.js';
import { recruit } from '../people/scouts.js';
import { coming, enter, soldier } from '../people/soldiers.js';
import {
  centi,
  mass,
  reachOne,
  carryPlug,
  carry,
  movesPlug,
  moves,
  crewPlug,
  crew2,
  shopPlug,
  shop,
  fansPlug,
  fightPlug,
  fight,
  net,
} from './kit.js';
import { note } from './log.js';
import { openLeak } from '../live/rain.js';
import { aimed } from '../player/aim.js';
import { known, MAP } from '../ui/papers.js';
import { kicked } from '../player/actions.js';
import { say } from '../ui/say.js';
import { settle } from '../camp/settling.js';
import { loud, rainCall, rout } from '../creatures/noises.js';
import { calmed } from '../creatures/calm.js';
import { lower } from '../player/inhand.js';

export const chalk = makeChalk({
  W: world,
  P: player,
  M: MAP,
  scene,
  loaded,
  ambAt,
  mk: () =>
    mk(
      shaders.doorVS,
      shaders.doorFS,
      { uAmb: { value: amb6() } },
      { side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 },
    ),
});
export const jobs = makeJobs({
  save,
  W: world,
  P: player,
  scene,
  mk,
  X: shaders,
  amb6,
  ambAt,
  loaded,
  say,
  A: sound,
  note: s => note(s),
  TOUCH,
  boss: () => net.boss(player.x, player.z, 1e9),
  sent: () => net.job(),
  reward: k =>
    shop.pay(
      k === 'rain' ? PAY.rain : PAY.wrong,
      k === 'rain' ? 'The rain has stopped.' : 'That wrong place is closed off.',
    ),
  paid: () => {
    shop.pay(PAY.wrong);
    return `$${PAY.wrong} for you. You have $${save.cash}.`;
  },
});
if (!save.job) jobs.next();
// ---- other people

Object.assign(carryPlug, {
  swing: () => fight.swing,
  blow: (...a) => fight.blow(...a),
  down: (i, R) => crew2.setUp(i, R),
  wedged: id => shop.wedged(id),
  home: () => campRoom().id,
  cam: camera,
  shut: DR,
  loud: (...a) => loud(...a),
  ents,
  ambAt,
  slide,
  hear,
  A: sound,
  say: (...a) => say(...a),
  note,
  cry: (...a) => cry(...a),
  net: () => net,
  tell: m => {
    for (const w of pool) w.postMessage(m);
  },
  stale: R => {
    grids.delete(R);
    folkG.delete(R);
    if (game.pacing?.R === R) game.pacing = null;
  },
  mk: paint,
});
Object.assign(movesPlug, {
  A: sound,
  cam: camera,
  scene,
  geo: carry.geo,
  mk: paint,
  ambAt,
  top,
  shut,
  note: s => note(s),
  tell: d => net.vault?.(d),
  sway: () => 0.3 + 0.7 * Math.min(1, save.sway),
  busyHand: () => !!carry.held && !carry.small,
});
Object.assign(crewPlug, {
  bodies,
  paths: () => game.paths,
  flood,
  clearSpot,
  nav: (...a) => nav(...a),
  glow,
  net: () => net,
  hear,
  say: (...a) => say(...a),
  note,
  camp: campRoom,
  camped,
  enter,
  soldier,
  fit: m => !m.p && known(m) === 'fit',
  settle,
  settled: id => !redo.has(id),
  HOSTILE,
  recruit,
  scouts: () => game.scouts,
  ambAt,
  mk: paint,
  coming,
  pay: (...a) => shop.pay(...a),
});
Object.assign(shopPlug, {
  rainCall,
  trace: (x, y, z) => {
    const p = camera.position;
    return trace(world, player.R, p.x, p.y, p.z, x, y, z, 0.7, DR) ? hit.t : 0.7;
  },
  cam: camera,
  dot: () => mk(shaders.gateVS, shaders.dotFS, { uOn: { value: 1 } }),
  lower: () => lower('camera'),
  clear: (R, x, y, z, a, b, c) => los(R, x, y, z, a, b, c),
  centi,
  mass,
  ambAt,
  openLeak,
  hear,
  say: (...a) => say(...a),
  note,
  store: () => store(),
  loud: (...a) => loud(...a),
  aimed,
  slide,
  carry,
  jobs,
  net: () => net,
  TOUCH,
  mk: paint,
});
Object.assign(fansPlug, {
  mk: (v, f) => mk(v, f, {}, { transparent: true, depthWrite: false, side: THREE.DoubleSide }),
  carry,
  ambAt,
  los: (...a) => los(...a),
  hear,
  A: sound,
  note,
  store: () => store(),
  net: () => net,
});
Object.assign(fightPlug, {
  sprawl,
  ents,
  A: sound,
  hear,
  los,
  slide,
  kill: (...a) => kill(...a),
  rout: (...a) => rout(...a),
  cry: (...a) => cry(...a),
  calm: e => calmed(e),
  note: s => note(s),
  say: (...a) => say(...a),
  net: () => net,
  carry: () => carry,
  hostile: k => HOSTILE(k),
  now: () => uniforms.uT.value,
  kick: () => moves.kick(),
  bigs,
  whack: q => (q.hand === undefined ? (q.big === 'z' ? centi : reachOne).stun() : reachOne.shot(q.hand)),
  jolt: v => {
    kc.jolt = Math.max(kc.jolt, v);
    kc.side = -kc.side || 1;
  },
  door: () => kicked(),
});
function bigs() {
  const L = [],
    z = centi.on && !centi.holds(player) && centi.self.head;
  if (z) L.push({ big: 'z', x: z.x, y: z.y - 0.9, z: z.z });
  if (reachOne.on && reachOne.self.R) {
    const h = reachOne.self.rig.head;
    if (h) L.push({ big: 'r', x: h[0], y: h[1] - 0.9, z: h[2] });
    L.push({ big: 'r', x: reachOne.self.x, y: reachOne.self.y, z: reachOne.self.z });
    for (const m of reachOne.targets()) L.push({ big: 'r', hand: m.i, x: m.x, y: m.y - 0.9, z: m.z });
  }
  return L;
}
