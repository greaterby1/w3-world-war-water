// The laboratory before the first trip.
import { briefDraw } from '../ui/map.js';
import { arm } from '../bodies/soldier.js';
import { floorY } from '../world/gen.js';
import * as shaders from '../render/shaders.js';
import * as sound from '../sound/audio.js';
import { game } from '../app/state.js';
import { TOUCH, clamp, save, store } from '../app/save.js';
import { mk, scene } from '../render/renderer.js';
import { viewfinder } from '../render/frame.js';
import { bad, bodies, loaded, unload } from '../live/streaming.js';
import { player } from '../player/player.js';
import { flood } from '../live/distances.js';
import { ents } from '../creatures/senses.js';
import { Ent } from '../creatures/ent.js';
import { spotOf } from '../people/staff.js';
import { note } from '../director/director.js';
import { arrive, beamFrom, gateMesh, panel, room0, say } from './arrival.js';
import { raise, showMap, wrap } from '../game.js';

// ---- before that: a room a long way underground. While you read the board, the place on the other side of the frame is being got ready, which is true in both senses
export const lab = { t: 0, on: 0, o: 0, ids: [], k: 0, chk: 0, said: 0, cls: 0, crew: [] },
  wh = document.createElement('div');
wh.style.cssText = 'position:fixed;inset:0;background:#eef6f8;opacity:0;pointer-events:none;transition:opacity .12s';
document.body.append(wh);
const LAB = [
  [1.5, () => 'Pioneer ' + save.n + '. Good. You are dry. Stay where we can see you.'],
  [7.5, () => 'It has not stopped raining up there. There is no room left down here.'],
  [13.5, () => 'Past that frame there is somewhere dry. We do not know how big it is. Go and find out.'],
  [20, () => 'Everything you are carrying is on the board. Read it while they warm it up.'],
];
export function enterLab() {
  const R = room0('lab'),
    s = R.start;
  Object.assign(player, { x: s.x, z: s.z, y: floorY(R, s.x, s.z), R, yaw: s.yaw, pitch: 0 });
  player.sy = player.y;
  lab.t = 0;
  lab.on = 0;
  lab.o = 0;
  lab.said = 0;
}
function crew(R) {
  if (lab.crew.length || !bodies[10] || !loaded.has(R.id)) return;
  const put = (x, z, yaw, v) => {
    const e = new Ent(10, R, x, z);
    e.u.uVar.value = v;
    e.rig.yaw = yaw;
    e.crew = e.show = 1;
    e.gl = 3 + Math.random() * 5;
    e.rc = 0;
    e.t = 5 + Math.random() * 9;
    e.st = 'work';
    ents.push(e);
    lab.crew.push(e);
    return e;
  };
  for (const g of R.guards) {
    const e = put(g.x, g.z, g.yaw, 8);
    e.guard = g;
    e.sold = 1;
    arm(e, mk, shaders);
  }
  [0, 2, 4, 6].forEach((i, k) => {
    const s = R.stations[i],
      c = s && spotOf(R, s);
    if (!c) return;
    const e = put(c.x, c.z, s.yaw, [3, 1, 3, 2][k]);
    e.at = s;
    e.there = 1;
  });
}
export function tickGuard(e, dt) {
  const g = e.rig,
    d = Math.hypot(player.x - e.x, player.z - e.z),
    late = lab.on && lab.t - lab.on > 38;
  e.t += dt;
  e.sp = 0;
  e.moved = 0;
  g.look = [player.x, player.y + player.eye, player.z];
  const a = wrap(Math.atan2(player.x - e.x, player.z - e.z) - e.guard.yaw);
  g.yaw += wrap(e.guard.yaw + clamp(a, -0.9, 0.9) - g.yaw) * Math.min(1, dt * 1.6);
  e.aimAt = (late && d < 14) || d < 1.1 ? [player.x, player.y + 1.25, player.z] : null;
}
function gauge(c, k, on) {
  const g = c.getContext('2d');
  g.fillStyle = '#060a09';
  g.fillRect(0, 0, 640, 128);
  g.fillStyle = on ? '#b8f5d0' : '#f0b45a';
  g.font = '500 44px "Helvetica Neue",Helvetica,Arial,sans-serif';
  g.fillText(on ? 'Open. One way.' : 'Warming up', 28, 58);
  g.textAlign = 'right';
  g.fillText(Math.round(k * 100) + '%', 612, 58);
  g.textAlign = 'left';
  g.globalAlpha = 0.25;
  g.fillRect(28, 82, 584, 20);
  g.globalAlpha = 1;
  g.fillRect(28, 82, 584 * k, 20);
}
export function tickLab(dt) {
  const R = player.R,
    g = R.gate;
  if (!loaded.has(R.id)) return;
  lab.t += dt;
  crew(R);
  if (!lab.m) {
    const p = R.board,
      q = R.gauge;
    lab.m = gateMesh(g);
    lab.b = panel(
      3.36,
      1.86,
      1536,
      850,
      p.x + Math.sin(p.yaw) * 0.066,
      p.y + 0.99,
      p.z + Math.cos(p.yaw) * 0.066,
      p.yaw,
    );
    briefDraw(lab.b.c, TOUCH);
    lab.b.tx.needsUpdate = true;
    lab.g = panel(1.7, 0.34, 640, 128, q.x, q.y, q.z, q.yaw);
    gauge(lab.g.c, 0, 0);
    lab.hum = 0;
  }
  if ((lab.chk -= dt) < 0) {
    lab.chk = 0.4;
    const Y = room0('way');
    lab.ids = [...flood(Y, Y.gate.x, Y.gate.z, 32).values()]
      .sort((a, b) => a.d - b.d)
      .slice(0, 34)
      .map(p => p.R.id);
    const n =
        lab.ids.filter(i => loaded.has(i) || (bad.get(i) || 0) > 4).length + bodies.slice(0, 4).filter(Boolean).length,
      k = n / (lab.ids.length + 4);
    lab.k = Math.max(lab.k, k);
    if (!lab.on && lab.t > 9 && (k >= 1 || lab.t > 100)) {
      lab.on = lab.t;
      lab.k = 1;
      sound.gate(5, { x: g.x, y: g.y + 1.2, z: g.z });
      setTimeout(() => {
        if (!player.R.lab) return;
        sound.chirp({ x: g.x, y: g.y + 3, z: g.z, d: 6, hops: 0 });
        sound.speaking('It is open. It only goes one way.');
        say('It is open. It only goes one way.', 5200);
      }, 1500);
    }
    gauge(lab.g.c, lab.k, lab.on);
    lab.g.tx.needsUpdate = true;
  }
  while (lab.said < LAB.length && lab.t > LAB[lab.said][0]) {
    const s = LAB[lab.said++];
    if (!lab.on) say(s[1](), 5200);
  }
  if (lab.on && lab.t - lab.on > 38 && !lab.push) {
    lab.push = 1;
    say('Walk, please.', 4200);
  }
  lab.o = lab.on ? Math.min(1, lab.o + dt / 3.2) : 0;
  lab.m.visible = lab.o > 0.01;
  lab.m.material.uniforms.uO.value = lab.o * lab.o * (3 - 2 * lab.o);
  beamFrom(g, lab.o);
  if (lab.o > 0.85 && player.alive) {
    const a = (player.x - g.x) * g.nx + (player.z - g.z) * g.nz,
      b = Math.abs((player.x - g.x) * g.nz - (player.z - g.z) * g.nx);
    if (a < 0.95 && b < 1.0) stepThrough();
  }
}
function stepThrough() {
  const id = player.R.id;
  wh.style.transition = 'none';
  wh.style.opacity = 1;
  setTimeout(() => {
    wh.style.transition = 'opacity 1.3s';
    wh.style.opacity = 0;
  }, 130);
  for (const e of [...lab.crew]) if (ents.includes(e)) e.gone();
  lab.crew.length = 0;
  for (const k of ['b', 'g']) {
    lab[k]?.off();
    lab[k] = null;
  }
  if (lab.m) {
    scene.remove(lab.m);
    lab.m.geometry.dispose();
    lab.m.material.dispose();
    lab.m = null;
  }
  if (viewfinder.up) raise(false);
  showMap(false);
  arrive();
  player.sy = player.y;
  player.vy = 0;
  if (loaded.has(id)) unload(id);
  game.sT = 0;
  game.calm = Math.max(game.calm, 90);
  note('through');
  store();
}
