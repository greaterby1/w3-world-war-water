// What happens, and when.
import * as THREE from 'three';
import { inside } from '../world/gen.js';
import * as shaders from '../render/shaders.js';
import * as sound from '../sound/audio.js';
import { game } from '../app/state.js';
import { save, world } from '../app/save.js';
import { mk, scene, uniforms } from '../render/renderer.js';
import { bodies, doors, leaks, loaded, pool, redo } from '../live/streaming.js';
import { player } from '../player/player.js';
import { hear, lookup } from '../live/distances.js';
import { f3 } from '../render/lamps.js';
import { inView, vis } from '../render/visibility.js';
import { ents } from '../creatures/senses.js';
import { cellAt, clearSpot, grid } from '../creatures/pathing.js';
import { Ent } from '../creatures/ent.js';
import { FAR, RARE, out, quiet } from '../creatures/spawning.js';
import { centi, mass, reachOne } from '../creatures/giants.js';
import { carry, gather, net, openLeak } from '../game.js';

export const due = {
  ev: 90,
  sil: 260,
  leak: 170,
  dark: 95,
  scare: 420,
  br: 240,
  stalk: 300,
  mass: 540,
  centi: 330,
  reach: 480,
  stop: null,
  stopWhen: 0,
};
mass.D(due);
centi.D = due;
reachOne.D = due;
export let silence = 0; // ---- the trail: one pool of reusable marks, overwritten oldest first
export const TN = 700,
  trail = { i: 0, a: new Float32Array(TN * 4), b: new Float32Array(TN * 4), R: [] };
{
  const g = new THREE.InstancedBufferGeometry(),
    q = new THREE.PlaneGeometry(2, 2);
  g.index = q.index;
  g.setAttribute('position', q.attributes.position);
  trail.ga = new THREE.InstancedBufferAttribute(trail.a, 4);
  trail.gb = new THREE.InstancedBufferAttribute(trail.b, 4);
  trail.s = new Float32Array(TN * 2);
  trail.gs = new THREE.InstancedBufferAttribute(trail.s, 2);
  g.setAttribute('aG', trail.gs);
  g.setAttribute('aT', trail.ga);
  g.setAttribute('aU', trail.gb);
  g.instanceCount = TN;
  const m = new THREE.Mesh(
    g,
    mk(
      shaders.trailVS,
      shaders.trailFS,
      {},
      {
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -4,
      },
    ),
  );
  m.frustumCulled = false;
  m.renderOrder = 3;
  scene.add(m);
}
export function stain3(x, y, z, rot, len, type, R, gx = 0, gz = 0) {
  const L = loaded.get(R.id);
  let v = 0.15;
  if (L) {
    lookup(L, 0, (x - R.x0) / (R.x1 - R.x0), (z - R.z0) / (R.z1 - R.z0), f3);
    v = f3[1];
  }
  const i = trail.i;
  trail.i = (i + 1) % TN;
  trail.a.set([x, y + 0.012, z, rot], i * 4);
  trail.b.set([Math.max(0.02, len), uniforms.uT.value, v, type], i * 4);
  trail.R[i] = R.id;
  trail.s[i * 2] = gx;
  trail.s[i * 2 + 1] = gz;
  trail.gs.needsUpdate = trail.ga.needsUpdate = trail.gb.needsUpdate = true;
}
// ---- what happens where you aren't looking
export const away = new Map();
let mt = 0;
export function unseen() {
  // every few seconds. Never touches anything you could be watching
  const t = uniforms.uT.value;
  for (const id of vis) away.set(id, t);
  if ((mt -= 1) > 0) return;
  mt = 6 + Math.random() * 10;
  if (!net.boss(player.x, player.z, 60)) return;
  const c = [...loaded.values()].filter(
    L =>
      !L.R.camp &&
      !L.R.way &&
      !L.R.lab &&
      !L.R.hm &&
      net.alone(L.R.x, L.R.z, 26) &&
      away.has(L.R.id) &&
      t - away.get(L.R.id) > 25 &&
      !vis.has(L.R.id) &&
      L.R !== player.R &&
      !redo.has(L.R.id) &&
      !mass.has(L.R) &&
      !mass.creeping(L.R) &&
      !ents.some(e => e.R === L.R),
  );
  if (!c.length) return;
  const L = pick(c),
    id = L.R.id,
    k = Math.random();
  const pud = leaks.get(id);
  if (pud && !pud.perm && pud.a <= 0 && pud.pud > 0) {
    pud.pud = Math.max(0, pud.pud - 0.12 - Math.random() * 0.5);
    if (pud.pud < 0.1) pud.pud = 0;
    save.edits['o' + id] = +pud.pud.toFixed(2);
    net.edit('o' + id, save.edits['o' + id]);
    note('cleaned');
    if (!pud.pud) {
      L.u.uPud.value = 0;
      L.u.uLk.value.w = 0;
    }
    return;
  } // someone has been mopping
  let n = 0;
  for (let i = 0; i < TN && n < 40; i++)
    if (trail.R[i] === id) {
      trail.b[i * 4] = 0;
      trail.R[i] = 0;
      n++;
    }
  if (n) {
    trail.gb.needsUpdate = true;
    note('trail cleaned');
    return;
  }
  if (k < 0.3) {
    const d = [...doors.values()].filter(
      d => !d.lock && (d.o.a === id || d.o.b === id) && !vis.has(d.o.a) && !vis.has(d.o.b),
    );
    if (d.length) {
      const q = pick(d);
      q.to = q.an = q.an > 0.5 ? (Math.random() < 0.5 ? 0 : 0.5) : 1.5;
      q.quiet = 1;
      note('door moved');
    }
  } else if (k < 0.62 && !L.R.leak && !L.R.fluid) {
    const m = (save.edits[id] || 0) + 1;
    if (m > 5) return;
    net.edit(id, m);
    reroll(id, m);
  }
}
export function reroll(id, m) {
  if (carry.touched(id)) return;
  /* not where somebody has been moving the furniture */ {
    save.edits[id] = m;
    const ks = Object.keys(save.edits).filter(k => k[0] !== 'h');
    if (ks.length > 160) delete save.edits[ks[0]];
    world.reroll(id, m);
    world.edits = { ...save.edits };
    for (const w of pool) w.postMessage({ edits: { [id]: m } });
    redo.set(id, m);
    note('edited');
  }
}
export const stats = { woke: 0, events: [] };
export const note = s => {
  stats.events.push([Math.round(uniforms.uT.value), s]);
};
function roomsAt(a, b) {
  return [...game.paths.values()].filter(p => p.h >= a && p.h <= b && p.d < 32);
}
export const pick = a => a[Math.floor(Math.random() * a.length)];
export function direct(dt) {
  if (player.R.camp || player.R.way || player.R.lab) {
    for (const k of ['ev', 'leak', 'scare', 'dark', 'br', 'stalk']) due[k] = Math.max(due[k], 9);
    return;
  } // not in here
  if (!net.boss(player.x, player.z, 60)) {
    for (const k of ['leak', 'stalk', 'mass']) due[k] = Math.max(due[k], 30);
  }
  if (quiet()) for (const k of ['scare', 'stalk', 'mass', 'centi', 'reach']) due[k] = Math.max(due[k], 60);
  const hunted = ents.some(e => !e.dead && ['wake', 'gulp', 'hunt', 'hold', 'rouse', 'bristle', 'face'].includes(e.st));
  for (const k of ['ev', 'sil', 'leak', 'dark', 'scare', 'br', 'stalk'])
    due[k] -= hunted ? 0 : k === 'stalk' || k === 'scare' ? dt * RARE : dt;
  game.calm -= dt;
  game.hush -= dt;
  if (
    due.stop &&
    ((player.still > 0.5 && due.stopWhen & 1) || (due.stopWhen & 2 && game.paths.get(due.room)?.h <= 1))
  ) {
    const s = due.stop;
    due.stop = null;
    setTimeout(s, 180 + Math.random() * 500);
  }
  if (due.ev < 0 && silence <= 0) {
    due.ev = 100 + Math.random() * 160;
    const c = pick(roomsAt(2, 4));
    if (c) {
      const R = c.R,
        k = pick([
          'door',
          'door',
          'drag',
          'pipe',
          'knock',
          'voices',
          'voices',
          'typing',
          'above',
          'phone',
          'lift',
          'pipe',
        ]),
        at =
          k === 'above'
            ? { x: player.x + 2, y: player.y + 5, z: player.z + 2, d: 5, hops: 1.8 }
            : hear(R.x, R.lo + 1, R.z, R);
      note(k);
      due.stop = sound.distant(k, at);
      due.room = R.id;
      due.stopWhen = k === 'above' || k === 'typing' ? 3 : k === 'voices' || k === 'phone' ? 2 : 0;
      if (k === 'door' && Math.random() < 0.6) {
        const ds = [...doors.values()].filter(
          q => q.an > 1 && game.paths.get(q.o.a || '')?.h >= 1 && !inView(q.o.x, q.o.yf + 1, q.o.z),
        );
        if (ds.length) pick(ds).to = 0;
      }
    }
  }
  if (due.sil < 0) {
    due.sil = 380 + Math.random() * 320;
    silence = 12 + Math.random() * 14;
    note('silence');
    if (Math.random() < 0.2)
      setTimeout(() => {
        if (player.alive)
          sound.distant('knock', {
            x: player.x - Math.sin(player.yaw + Math.PI) * 2,
            y: player.y + 1,
            z: player.z - Math.cos(player.yaw + Math.PI) * 2,
            d: 3,
            hops: 1,
          });
      }, silence * 800);
  }
  silence -= dt;
  if (due.br < 0 && player.still > 3) {
    due.br = 900 + Math.random() * 700;
    note('breath');
    sound.distant('breath', {
      x: player.x + Math.sin(player.yaw) * 0.5,
      y: player.y + 1.6,
      z: player.z + Math.cos(player.yaw) * 0.5,
      d: 0.4,
      hops: 0,
    });
  }
  if (due.dark < 0) {
    due.dark = 190 + Math.random() * 260;
    const L = loaded.get(player.R.id);
    if (L && L.avg > 0.05) {
      note('dark');
      const deep = Math.random() < 0.35;
      L.fl = deep ? 5 : 1.1;
      L.deep = deep;
      if (deep) {
        silence = Math.max(silence, 6);
        sound.distant('slam', { x: player.x, y: player.y + 3, z: player.z, d: 6, hops: 1.6 });
        if (due.scare < 0 && bodies[1]) {
          due.scare = 700 + Math.random() * 500;
          const fx = -Math.sin(player.yaw),
            fz = -Math.cos(player.yaw);
          for (const q of [5, 4, 3, 2.4]) {
            const x = player.x + fx * q,
              z = player.z + fz * q;
            if (inside(player.R, x, z, 0.4) && !cellAt(grid(player.R), x, z)) {
              const e = new Ent(1, player.R, x, z);
              e.rig.yaw = Math.atan2(player.x - x, player.z - z);
              e.k = 1;
              e.show = 1;
              ents.push(e);
              note('scare');
              setTimeout(() => sound.sting(1), 4900);
              break;
            }
          }
        }
      }
    }
  }
  {
    const e = out(player.R) < FAR - 3 && ents.find(q => q.kind === 2 && !q.dead && q.st === 'stalk');
    if (e && !vis.has(e.R.id)) {
      e.gone();
      due.stalk = 200;
    }
  } // it does not follow you home
  if (due.stalk < 0 && out(player.R) < FAR) due.stalk = 45; // the wait only counts once you are well out
  if (due.stalk < 0 && !ents.some(e => e.kind === 2) && bodies[2]) {
    const c = roomsAt(3, 7).filter(
      p =>
        out(p.R) >= FAR && p.d > 14 && loaded.has(p.R.id) && !vis.has(p.R.id) && p.R.h > 2 && p.R.area > 7 && !p.R.leak,
    );
    if (c.length && Math.random() < 0.45) stalker(pick(c).R);
    due.stalk = c.length ? 110 : 40;
  }
  if (out(player.R) >= FAR && !mass.on && !hunted) due.mass -= dt * RARE;
  if (due.mass < 0) {
    due.mass = 10;
    const fit = R =>
        loaded.has(R.id) &&
        !R.camp &&
        R.lev === player.R.lev &&
        R.area > 14 &&
        R.area < 150 &&
        out(R) >= FAR - 2 &&
        R.opens.some(o => o.pass),
      wet = [...leaks.values()].filter(
        l => l.a > 0.6 && (l.perm || l.t < l.life - 4) && fit(l.R) && (game.paths.get(l.R.id)?.d ?? 0) > 8,
      ),
      c = wet.length
        ? wet
        : roomsAt(3, 6).filter(
            p => fit(p.R) && !vis.has(p.R.id) && !p.R.leak && !leaks.has(p.R.id) && !ents.some(e => e.R === p.R),
          );
    if (c.length && game.calm <= 0 && gather(pick(c).R)) due.mass = 90;
  }
  if (out(player.R) >= FAR - 5 && !centi.on && !hunted) due.centi -= dt * RARE;
  if (due.centi < 0) {
    due.centi = 45;
    const c = roomsAt(3, 7).filter(
      p =>
        loaded.has(p.R.id) &&
        !vis.has(p.R.id) &&
        out(p.R) >= FAR - 6 &&
        p.R.h < 4.2 &&
        !p.R.leak &&
        p.R.opens.some(centi.fits),
    );
    if (c.length && game.calm <= 0 && net.boss(player.x, player.z, 60)) centi.start(pick(c).R);
  }
  if (out(player.R) >= FAR - 4 && !reachOne.on && !hunted) due.reach -= dt * RARE;
  if (due.reach < 0) {
    due.reach = 45;
    const c = [...game.paths.values()].filter(
      p =>
        p.d > 16 &&
        p.d < 55 &&
        reachOne.big(p.R) &&
        reachOne.may(p.R) &&
        loaded.has(p.R.id) &&
        !vis.has(p.R.id) &&
        out(p.R) >= FAR - 4 &&
        !leaks.has(p.R.id),
    );
    if (c.length && game.calm <= 0 && net.boss(player.x, player.z, 75)) reachOne.start(pick(c).R);
  }
  if (due.leak < 0) {
    due.leak = 400 + Math.random() * 350;
    const c = pick(
      roomsAt(Math.random() < 0.2 ? 0 : 1, 2).filter(
        p =>
          p.R.area > 9 &&
          !p.R.foot.length &&
          !leaks.has(p.R.id) &&
          loaded.has(p.R.id) &&
          out(p.R) > 4 /* never on the doorstep */,
      ),
    );
    if (c) openLeak(c.R);
  }
}
export function stalker(R) {
  if (R.camp) return null;
  const c = clearSpot(R, R.x, R.z) || R,
    e = new Ent(2, R, c.x, c.z);
  Object.assign(e, { st: 'stalk', nerve: 0, looks: 0 });
  ents.push(e);
  note('stalker');
  return e;
}
