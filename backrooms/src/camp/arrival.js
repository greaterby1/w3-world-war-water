// Where you start, and the gate.
import { boardDraw } from '../ui/map.js';
import * as THREE from 'three';
import { floorY, inside } from '../world/gen.js';
import * as shaders from '../render/shaders.js';
import * as sound from '../sound/audio.js';
import { game } from '../app/state.js';
import { $, TOUCH, query, save, world } from '../app/save.js';
import { mk, scene, uniforms } from '../render/renderer.js';
import { doors, loaded, v4 } from '../live/streaming.js';
import { player } from '../player/player.js';
import { hear } from '../live/distances.js';
import { vis } from '../render/visibility.js';
import { ents, torch } from '../creatures/senses.js';
import { cellAt, grid } from '../creatures/pathing.js';
import { campRoom } from '../people/scouts.js';
import { rooms } from './board.js';
import { MAP, NOTES, enterLab, jobs, shop, stand, tickLab } from '../game.js';

// ---- life and death
export function place0() {
  const q = query.get('at');
  if (q) {
    const [x, z, y, p] = q.split(',').map(Number);
    const hy = q.split(',')[4],
      R = world.at(x, z, hy ? +hy : undefined);
    if (R) return Object.assign(player, { x, z, y: floorY(R, x, z), R, yaw: y || 0, pitch: p || 0 });
  }
  if (save.x !== undefined) {
    const R = world.at(save.x, save.z, save.y);
    if (R?.lab) return enterLab();
    if (R && !R.way)
      return (
        Object.assign(player, {
          x: save.x,
          y: save.y ?? floorY(R, save.x, save.z),
          z: save.z,
          yaw: save.yaw || 0,
          pitch: 0,
          R,
        }) && 0
      );
  }
  if (save.x === undefined && !save.intro && !query.has('skip')) return enterLab();
  arrive();
}
// ---- the way in
export const gate = { t: 99, m: null, b: null, tx: null, bt: 0, said: 0 },
  GT = 6,
  room0 = k => world.chunk(0, 0).rooms.find(q => q[k]);
export let seal = 0,
  sealT = 0; // seal: the steel door is still standing open behind you
export function arrive() {
  const R = room0('way'),
    g = R?.gate;
  if (!g) return stand(campRoom());
  let far = 1.25;
  for (let d = 1.4; d <= 2.6; d += 0.15) {
    const X = g.x + g.nx * d,
      Z = g.z + g.nz * d;
    if (!inside(R, X, Z, 0.4) || cellAt(grid(R), X, Z)) break;
    far = d;
  }
  gate.go = { d: 0.2, far };
  const x = g.x + g.nx * 0.2,
    z = g.z + g.nz * 0.2;
  Object.assign(player, { x, z, y: floorY(R, x, z), R, yaw: Math.atan2(-g.nx, -g.nz), pitch: 0 });
  player.vx = player.vz = 0;
  player.bob = 0;
  gate.t = 0;
  gate.said = 0;
  gate.snd = 0;
  seal = 1;
  sealT = 0;
  save.intro = 1;
  const d = doors.get(R.steel.id);
  if (d) {
    d.lock = false;
    d.to = d.an = 1.5;
  }
}
export function say(s, ms = 4200) {
  const c = $('cap');
  c.textContent = s;
  c.className = 'show';
  clearTimeout(say.h);
  say.h = setTimeout(() => {
    c.className = '';
  }, ms);
}

const LINES = [
  [
    7.5,
    () => {
      const k = game.lostN;
      game.lostN = 0;
      return k ? `Pioneer ${game.lostBy} did not come back, and neither did their map. ${rooms(k)} lost.` : '';
    },
  ],
  [
    13,
    () =>
      jobs.text() ||
      (TOUCH ? 'Find rooms that people could live in.' : 'Find rooms that people could live in. Your map is on M.'),
  ],
  [
    20,
    () => 'Bring your map back to the board in here. Until then nobody else has it, and if you die it goes with you.',
  ],
];
export const gateMesh = g => {
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(2.04, 2.15),
    mk(
      shaders.gateVS,
      shaders.gateFS,
      { uO: { value: 0 }, uGt: { value: v4(g.x, g.z, Math.cos(g.yaw), -Math.sin(g.yaw)) } },
      { side: THREE.DoubleSide },
    ),
  );
  m.position.set(g.x + g.nx * 0.02, g.y + 1.165, g.z + g.nz * 0.02);
  m.rotation.y = g.yaw;
  scene.add(m);
  return m;
};
export const panel = (w, h, cw, ch, x, y, z, yaw, fs = shaders.boardFS) => {
  const c = document.createElement('canvas');
  c.width = cw;
  c.height = ch;
  const tx = new THREE.CanvasTexture(c);
  tx.anisotropy = 4;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mk(shaders.gateVS, fs, { t: { value: tx } }, {}));
  m.position.set(x, y, z);
  m.rotation.y = yaw;
  scene.add(m);
  return {
    c,
    tx,
    m,
    off() {
      scene.remove(m);
      m.geometry.dispose();
      m.material.dispose();
      tx.dispose();
    },
  };
};
export const beamFrom = (g, o) => {
  if (o > 0 && !torch.k) {
    uniforms.uFp.value.set(
      g.x - g.nx * 0.5,
      g.y + 1.5,
      g.z - g.nz * 0.5,
      1.15 * Math.sqrt(o) * (0.92 + 0.08 * Math.sin(uniforms.uT.value * 31)),
    );
    uniforms.uFd.value.set(g.nx, -0.1, g.nz).normalize();
    uniforms.uFb.value = 0.1 * o;
    uniforms.uFg.value = -1;
    uniforms.uFh.value.w = 0;
  } else if (uniforms.uFg.value < 0) uniforms.uFg.value = 0;
}; // its light goes ahead of you, and then it doesn't
export function tickGate(dt) {
  if (player.R.lab) return tickLab(dt);
  const R = campRoom(),
    Y = room0('way'),
    g = Y.gate,
    near = loaded.has(R.id) && vis.has(R.id),
    here = loaded.has(Y.id) && vis.has(Y.id);
  if (here && !gate.m) gate.m = gateMesh(g);
  if (near && !gate.b && R.board) {
    const p = R.board;
    gate.b = panel(
      1.92,
      1.05,
      1024,
      560,
      p.x + Math.sin(p.yaw) * 0.058,
      p.y + 0.57 + (p.v === 99 ? 1.05 : 0),
      p.z + Math.cos(p.yaw) * 0.058,
      p.yaw,
    );
    gate.bt = 0;
  }
  shop.front(R, near, (...a) => panel(...a, shaders.tagFS));
  if (gate.b) {
    gate.b.m.visible = near;
    if (near && (gate.bt -= dt) < 0) {
      gate.bt = 2;
      boardDraw(gate.b.c, MAP, NOTES, save.n, jobs.text(), save.done);
      gate.b.tx.needsUpdate = true;
    }
  }
  if (gate.t < 60) {
    if (!gate.snd && game.playing) {
      gate.snd = 1;
      sound.gate(GT - gate.t, { x: g.x, y: g.y + 1.2, z: g.z });
    }
    gate.t += dt;
    while (!seal && player.alive && gate.said < LINES.length && gate.t > LINES[gate.said][0] && sealT > 5) {
      const s = LINES[gate.said++][1]();
      if (s) say(s, 4600);
    }
  }
  {
    const inb = ents.some(e => e.come && !e.dead && e.R.way);
    if (inb && !seal) {
      seal = 2;
      gate.re = 3;
      const a = hear(g.x, g.y + 1.2, g.z, Y);
      sound.distant('slam', a);
      const d = doors.get(Y.steel.id);
      if (d) {
        d.lock = false;
        d.to = 1.5;
      }
    }
    gate.inb = inb;
    gate.re = Math.max(0, (gate.re || 0) - dt);
  }
  const o = gate.t >= GT ? Math.min(1, gate.re / 1.6) : 1 - Math.pow(gate.t / GT, 2.6);
  if (gate.m) {
    gate.m.visible = here && o > 0;
    gate.m.material.uniforms.uO.value = o;
  }
  if (gate.t < GT || here) beamFrom(g, o);
  // and a steel door, which is the part that means it
  sealT += dt;
  if (seal) {
    const q = Y.steel,
      d = doors.get(q.id);
    if (
      d &&
      !player.R.way &&
      !gate.inb &&
      (seal === 1 || !ents.some(e => (e.sold || e.mv) && Math.hypot(e.x - q.x, e.z - q.z) < 1.05)) &&
      Math.hypot(player.x - q.x, player.z - q.z) > (seal === 1 ? 1.7 : 1.1)
    ) {
      if (d.to) d.to = 0;
      if (d.an < 0.03) {
        const mine = seal === 1;
        seal = 0;
        sealT = 0;
        d.an = 0;
        d.lock = true;
        const a = { x: q.x, y: q.yf + 1.2, z: q.z, d: Math.hypot(player.x - q.x, player.z - q.z), hops: 0 };
        sound.clang(mine ? a : hear(q.x, q.yf + 1.2, q.z, R));
        d.j = 1;
        if (mine)
          setTimeout(() => {
            sound.chirp({ ...a, y: q.yf + 2.3 });
            sound.speaking('Bring the next one.');
            say('\u201cBring the next one.\u201d', 3600);
          }, 1100);
      }
    }
  }
}
