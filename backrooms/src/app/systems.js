// Setting up jobs, carrying, fighting, the shop and the crews.
import { makeChalk } from '../player/chalk.js';
import { makeCarry } from '../player/carry.js';
import { makeMoves } from '../player/moves.js';
import { makeFight } from '../player/fight.js';
import * as THREE from 'three';
import { trace, hit } from '../light/trace.js';
import { makeFans } from '../render/fans.js';
import { makeShop, PAY } from '../player/supplies.js';
import { makeJobs } from '../camp/jobs.js';
import * as shaders from '../render/shaders.js';
import * as sound from '../sound/audio.js';
import { makeCrew } from '../people/crew.js';
import { game } from './state.js';
import { $, TOUCH, save, store, world } from './save.js';
import { camera, mk, scene, uniforms } from '../render/renderer.js';
import { viewfinder } from '../render/frame.js';
import { amb6, bodies, doors, leaks, loaded, pool, redo, shut } from '../live/streaming.js';
import { player } from '../player/player.js';
import { DR, flood, hear } from '../live/distances.js';
import { ambAt } from '../render/lamps.js';
import { slide, top } from '../live/collision.js';
import { los, vis } from '../render/visibility.js';
import { ents, glow, torch } from '../creatures/senses.js';
import { clearSpot, folkG, grids } from '../creatures/pathing.js';
import { nav } from '../creatures/navigate.js';
import { kc } from '../creatures/holds.js';
import { CALM, cry } from '../creatures/factions.js';
import { kill } from '../creatures/killing.js';
import { sprawl } from '../creatures/fallen.js';
import { campRoom, camped, recruit } from '../people/scouts.js';
import { coming, enter, soldier } from '../people/soldiers.js';
import { centi, mass, reachOne } from '../creatures/giants.js';
import { note } from '../director/director.js';
import { openLeak } from '../live/rain.js';
import { aimed } from '../player/aim.js';
import { known } from '../camp/board.js';
import { kicked } from '../player/actions.js';
import { say } from '../camp/arrival.js';
import { settle } from '../camp/settling.js';
import { MAP } from '../ui/notebook.js';
import { raise } from '../player/camera.js';
import { loud, rainCall, rout } from '../creatures/noises.js';
import { net } from '../game.js';

export const HOSTILE = k => k !== 1 && k !== 4 && k !== 10;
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

export const SUITS = [
  ['Yellow', '#c9a21c'],
  ['Orange', '#c8752a'],
  ['Lime', '#a6b23c'],
  ['White', '#cfcec8'],
  ['Red', '#b3282a'],
  ['Blue', '#2c62ad'],
  ['Purple', '#7a4a9c'],
  ['Pink', '#c96f93'],
];
export const chatL = [],
  showChat = () => {
    const c = $('chat');
    c.replaceChildren(
      ...chatL.slice(-5).map(q => {
        const p = document.createElement('p'),
          b = document.createElement('b');
        if (q[0]) {
          b.textContent = q[0] + ' ';
          p.append(b);
        }
        p.append(q[1]);
        return p;
      }),
    );
    c.classList.add('on');
    clearTimeout(showChat.t);
    showChat.t = setTimeout(() => c.classList.remove('on'), 9000);
  },
  heard1 = s => {
    chatL.push(['', s]);
    showChat();
  };
export const carry = makeCarry({
  swing: () => fight.swing,
  blow: (...a) => fight.blow(...a),
  down: (i, R) => crew2.setUp(i, R),
  wedged: id => shop.wedged(id),
  home: () => campRoom().id,
  cam: camera,
  shut: DR,
  loud: (...a) => loud(...a),
  W: world,
  P: player,
  ents,
  save,
  loaded,
  vis,
  doors,
  scene,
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
  mk: () => mk(shaders.doorVS, shaders.doorFS, { uAmb: { value: amb6() } }, { side: THREE.DoubleSide }),
});
export const moves = makeMoves({
  W: world,
  P: player,
  A: sound,
  cam: camera,
  scene,
  geo: carry.geo,
  mk: () => mk(shaders.doorVS, shaders.doorFS, { uAmb: { value: amb6() } }, { side: THREE.DoubleSide }),
  ambAt,
  top,
  shut,
  note: s => note(s),
  tell: d => net.vault?.(d),
  sway: () => 0.3 + 0.7 * Math.min(1, save.sway),
  busyHand: () => !!carry.held && !carry.small,
});
export const crew2 = makeCrew({
  W: world,
  P: player,
  ents,
  save,
  MAP,
  loaded,
  vis,
  leaks,
  bodies,
  paths: () => game.paths,
  flood,
  clearSpot,
  nav: (...a) => nav(...a),
  glow,
  net: () => net,
  carry,
  scene,
  A: sound,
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
  mk: () => mk(shaders.doorVS, shaders.doorFS, { uAmb: { value: amb6() } }, { side: THREE.DoubleSide }),
  coming,
  pay: (...a) => shop.pay(...a),
});
export const shop = makeShop({
  rainCall,
  trace: (x, y, z) => {
    const p = camera.position;
    return trace(world, player.R, p.x, p.y, p.z, x, y, z, 0.7, DR) ? hit.t : 0.7;
  },
  cam: camera,
  dot: () => mk(shaders.gateVS, shaders.dotFS, { uOn: { value: 1 } }),
  lower: () => viewfinder.up && raise(false),
  clear: (R, x, y, z, a, b, c) => los(R, x, y, z, a, b, c),
  centi,
  mass,
  W: world,
  P: player,
  F: torch,
  save,
  scene,
  ambAt,
  loaded,
  vis,
  leaks,
  openLeak,
  hear,
  A: sound,
  say: (...a) => say(...a),
  note,
  store: () => store(),
  loud: (...a) => loud(...a),
  doors,
  aimed,
  slide,
  carry,
  jobs,
  net: () => net,
  TOUCH,
  $,
  mk: () => mk(shaders.doorVS, shaders.doorFS, { uAmb: { value: amb6() } }, { side: THREE.DoubleSide }),
});
export const fans = makeFans({
  W: world,
  P: player,
  save,
  loaded,
  vis,
  scene,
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
export const fight = makeFight({
  sprawl,
  P: player,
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
export function calmed(e) {
  e.st = CALM[e.kind] ?? (e.kind === 1 ? 'pose' : 'wander');
  if (e.kind === 0 && !e.rig.fold) {
    e.st = 'search';
    e.srch = 6;
  }
  e.t = 0;
  e.to = null;
  e.lost = 9;
  e.rig.reach = 0;
  e.rig.pain = 0;
  e.saw = 0;
  e.spot = 0;
}
