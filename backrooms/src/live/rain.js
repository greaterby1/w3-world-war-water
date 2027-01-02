// Rain coming in.
import * as THREE from 'three';
import { floorY, ceilY } from '../world/gen/measure.js';
import * as shaders from '../render/shaders.js';
import * as sound from '../sound/audio.js';
import { game } from '../app/state.js';
import { clamp, save, world } from '../app/save.js';
import { camera, mk, renderer, scene, uniforms } from '../render/renderer.js';
import { bodies, doors, here, leaks, loaded, ents, vis, player } from './here.js';
import { hear } from './distances.js';
import { reached } from './joins.js';
import { slide } from './collision.js';
import { inView } from '../render/visibility.js';
import { Ent } from '../creatures/ent.js';
import { lives, quiet, rainKind } from './outside.js';
import { NAME } from '../creatures/kinds.js';
import { run } from '../creatures/run.js';
import { mass, net } from '../app/kit.js';
import { note } from '../app/log.js';
import { cents } from '../core/math.js';

const wetT = new Map();
/* how long each rain that was already here has left */ export function openLeak(R, far, long) {
  if (R.camp || R.harbor) return;
  note('leak');
  const w0 = leaks.get(R.id);
  if (w0?.m) {
    scene.remove(w0.m);
  }
  const l = {
    R,
    x: R.x,
    z: R.z,
    r: clamp(R.wid * 0.28, 0.5, 1.9),
    a: 0,
    pud: 0,
    life: far || long || 75 + Math.random() * 60,
    t: 0,
    k: ((Math.random() * 1e9) | 0) + 1,
  };
  leaks.set(R.id, l);
  if (far) return l;
  net.leak(R, l.life, l.k);
  for (const o of R.opens) {
    const d = doors.get(o.id);
    if (d && Math.random() < 0.5)
      setTimeout(
        () => {
          d.to = 0;
        },
        5000 + Math.random() * 3000,
      );
  }
  if (quiet()) return l;
  if (
    uniforms.uT.value > 240 &&
    Math.random() < 0.22 &&
    !long &&
    lives(R) &&
    !game.scouts.some(q => !q.dead && Math.hypot(q.x - R.x, q.z - R.z) < 16)
  )
    l.brood = rainKind(Math.random());
  if (bodies[4] && Math.random() < 0.6) {
    const e = new Ent(4, R, R.x + 0.4, R.z);
    e.flee = 1;
    slide(e, 0, 0, 0.25, 1.6, 0.5);
    run(e, R);
    ents.push(e);
  }
  return l;
}
const rainGeo = (() => {
  const n = 1100,
    g = new THREE.InstancedBufferGeometry(),
    q = new THREE.PlaneGeometry(2, 1);
  g.index = q.index;
  g.setAttribute('position', q.attributes.position);
  const a = new Float32Array(n * 4).map(() => Math.random());
  g.setAttribute('aR', new THREE.InstancedBufferAttribute(a, 4));
  g.instanceCount = n;
  return g;
})();
let rainW = 0;
function warmRain() {
  // everything the first drop needs, ready before there is one. The mesh is kept, so the graphics card never forgets how
  if (rainW === 2) return;
  if (!rainW) {
    rainW = 1;
    const m = new THREE.Mesh(
      rainGeo,
      mk(
        shaders.rainVS,
        shaders.rainFS,
        {
          uLk: { value: new THREE.Vector4() },
          uY: { value: new THREE.Vector2() },
          uLit: { value: 0 },
          uFt: { value: 0 },
          uFig: { value: new THREE.Vector4() },
        },
        { transparent: true, depthWrite: false, side: THREE.DoubleSide },
      ),
    );
    m.frustumCulled = false;
    renderer.setRenderTarget(game.rt);
    renderer.compile(m, camera);
    renderer.setRenderTarget(null);
    warmRain.m = m;
  }
  if (sound.warm()) rainW = 2;
}
function rainMan(l, p, dt, dir) {
  // sometimes the rain is running down somebody. There is nobody there
  const f = l.m.material.uniforms.uFig.value;
  l.m.material.uniforms.uFt.value = l.ft;
  const d = Math.hypot(player.x - l.x, player.z - l.z),
    can = l.a > 0.8 && dir === 1 && vis.has(l.R.id) && l.R.h > 2.2 && l.r > 0.8;
  l.man ??= Math.random() < 0.45 ? 5 + Math.random() * 12 : 1e9;
  if (!l.on) {
    f.w = Math.max(0, f.w - dt * 2.2);
    if (can && d > 4.2 && d < 16 && f.w <= 0 && (l.man -= dt) < 0) {
      l.on = 9 + Math.random() * 9;
      f.x = l.x + ((l.x - player.x) / d) * l.r * 0.3;
      f.y = l.z + ((l.z - player.z) / d) * l.r * 0.3;
      f.z = Math.atan2(player.x - f.x, player.z - f.y) + (Math.random() < 0.5 ? Math.PI : 0);
      note('somebody in the rain');
    }
  } else {
    l.on -= dt;
    f.w = Math.min(1, f.w + dt * 0.4);
    let t = Math.atan2(player.x - f.x, player.z - f.y) - f.z;
    t = Math.atan2(Math.sin(t), Math.cos(t));
    f.z += clamp(t, -dt * 0.35, dt * 0.35);
    if (l.on < 0 || d < 3 || !can) {
      l.on = 0;
      l.man = 40 + Math.random() * 60;
    }
  }
}
export function gather(R) {
  const l = leaks.get(R.id);
  if (l && l.a > 0.6) {
    l.mass = 1;
    if (l.perm) wetT.set('r' + R.id, (l.left = Math.max(l.left || 0, 60)));
    else l.life = Math.max(l.life, l.t + 45);
    return l;
  }
  const n = openLeak(R, 0, 110);
  if (n) n.mass = 1;
  return n;
} // the rain comes first. What stands up out of the pool is made of it
// what has soaked into one floor goes on across the join into the next: the room beside it is told where it is
export function floorOf(R) {
  if (R.floorIds) return R.floorIds;
  const S = new Set([R]);
  let all = true;
  for (const Q of S) {
    if (S.size > 14) break;
    for (const o of Q.opens)
      if (o.full && o.pass && !o.stair && o.hw > 0.7) {
        const N = world.beside(Q, o);
        if (N && !N.air) S.add(N);
        else if (!N) all = false;
      }
  }
  S.delete(R);
  const L = [...S].map(N => N.id);
  if (all) R.floorIds = L; // not worth remembering while some of it is still to come
  return L;
} // the other pieces of the same open floor
// ---- everybody has the same rain. Each game says now and then what is falling where, and for how much longer
const dried = new Map(); // the ones that are over, so that nobody starts them again
export const rainNews = () =>
  [...leaks.values()]
    .filter(l => l.perm || l.over || (l.k && l.t < l.life))
    .slice(0, 40)
    .map(l => [
      l.R.id,
      l.k || 0,
      l.perm ? 1 : 0,
      l.over ? 1 : 0,
      Math.round(l.perm ? Math.min(l.left ?? 999, 999) : l.t),
      Math.round(l.life ?? 0),
      cents(l.pud),
      l.big ? 1 : 0,
    ]);
export function rainTold(d, roomOf, num) {
  for (const a of d.slice(0, 40)) {
    if (!Array.isArray(a)) continue;
    const R = roomOf(a[0]),
      [, k, perm, over] = a,
      t = num(a[4], 0, 9999),
      life = num(a[5], 0, 9999),
      pud = num(a[6], 0, 6);
    if (!R || R.camp || R.harbor || !loaded.has(R.id) || (k && dried.has(k))) continue;
    let l = leaks.get(R.id);
    if (over) {
      // it has been stopped there, so it stops here
      if (l?.perm) Object.assign(l, { perm: 0, big: 0, over: 1, life, t: Math.min(t, life) });
      continue;
    }
    if (perm) {
      if (l?.perm && !l.big && !a[7] && l.left > t) l.left = t;
      continue;
    } // it comes with the room, or with the job
    if (l?.perm || l?.over || !k || t >= life) continue;
    if (!l || l.a <= 0 || l.t > l.life) {
      if (l && l.t < 1) continue;
      l = openLeak(R, life);
      if (l) Object.assign(l, { k, t, life, pud });
      continue;
    }
    if (k < l.k) l.k = k;
    if (life - t > l.life - l.t + 3) {
      l.t = Math.max(l.t, t);
      l.life = l.t + life - t;
    }
  }
}
const lent = new Map(),
  second = new Set();
function lend(l, id, L) {
  if (!l.nb || l.nbAt !== here.turn) {
    l.nbAt = here.turn;
    const near = (full, far) =>
      reached(l.R, l.x, l.z, far, full)
        .filter(N => !N.air && Math.abs(N.lo - l.R.lo) < 0.1)
        .map(N => N.id);
    l.nb = near(1, Math.max(l.pud, l.r * 2.3, 1) + 1.9); // where there is no wall between: all of it
    l.nd = near(0, Math.max(l.pud, l.r * 2.3, 1) + 1.9); // and through a door, what is on the floor
    l.nf = new Set(floorOf(l.R));
  }
  for (const n of l.nb) {
    const M = loaded.get(n);
    if (!M || leaks.has(n) || (lent.has(n) && lent.get(n) !== id && leaks.has(lent.get(n)))) continue;
    lent.set(n, id);
    if (l.nf.has(n)) M.low = L.low;
    M.u.uLk.value.copy(L.u.uLk.value);
    M.u.uPud.value = l.pud;
  }
  // somewhere that has one of its own, or somebody else's, can still have the edge of this one on its floor
  for (const n of l.nd) {
    const M = loaded.get(n);
    if (!M || lent.get(n) === id || l.pud <= M.u.uP2.value.z) continue;
    M.u.uP2.value.set(l.x, l.z, l.pud);
    second.add(n);
  }
}
export function tickLeaks(dt) {
  warmRain();
  for (const n of second) loaded.get(n)?.u.uP2.value.set(0, 0, 0);
  second.clear();
  for (const [n, id] of lent)
    if (!leaks.has(id) || leaks.has(n) || !loaded.has(n)) {
      lent.delete(n);
      const M = loaded.get(n);
      if (M && !leaks.has(n)) {
        M.low = 1;
        M.u.uLk.value.set(0, 0, 0, 0);
        M.u.uPud.value = 0;
      }
    }
  for (const [id, l] of leaks) {
    const L = loaded.get(id),
      p = game.paths.get(id);
    if (l.perm && L && p && p.d < 45) {
      const k = 'r' + id;
      l.left ??= wetT.get(k) ?? 80 + Math.random() * 130;
      wetT.set(k, (l.left -= dt));
      if (l.left <= 0) {
        l.perm = 0;
        l.over = 1;
        l.life = 20;
        l.t = 17;
        save.edits['o' + id] = +l.pud.toFixed(2);
        net.edit('o' + id, save.edits['o' + id]);
        note('rain stopped');
      }
    }
    if (!l.perm) {
      l.t += dt;
      l.a =
        l.t < l.life
          ? l.t < 7
            ? 0.03 * Math.min(1, l.t / 3)
            : clamp((l.t - 6.7) / 9, 0.03, 1)
          : Math.max(0, 1 - (l.t - l.life) / 8);
      if (l.a > 0) l.pud = Math.min(l.r * 2.3, l.pud + dt * l.a * 0.035 * Math.max(0, 3 - l.pud / l.r));
    }
    if (!l.perm && l.k && l.t > l.life + 6) dried.set(l.k, 1);
    // It starts with a few drops and the lamps going down. It comes in breaths. When it is over it stops where it is, in the air, and goes back up
    const end = l.perm ? -9 : l.t - l.life,
      dir = end < -2.5 ? 1 : end < 0 ? -end / 2.5 : end < 1.6 ? 0 : -Math.min(1, (end - 1.6) / 2) * 0.9,
      br = 0.5 + 0.5 * Math.sin(uniforms.uT.value * 1.05 + l.x);
    l.ft = (l.ft ?? Math.random() * 50) + dt * dir;
    const den = l.a * (l.a > 0.1 && dir === 1 ? 0.62 + 0.38 * br : 1);
    if (L) {
      const k = Math.min(1, (l.t ?? 99) / 5) * (l.a > 0 ? Math.min(1, l.a * 2 + (end < 0 ? 1 : 0)) : 0);
      L.low = 1 - k * (0.36 + 0.12 * br + (!l.perm && l.t < 9 && Math.random() < 0.12 ? 0.3 : 0));
      if (!l.perm && l.t < 8 && l.t > dt * 2 && !l.hush && vis.has(id)) {
        l.hush = 1;
        game.hush = 5;
      }
    }
    if (l.m) rainMan(l, p, dt, dir);
    if (L && (l.a > 0 || l.pud > 0)) {
      L.u.uLk.value.set(l.x, l.z, l.r, den);
      L.u.uPud.value = l.pud;
      if (l.a <= 0 && l.pud > 0) L.u.uLk.value.w = 0.0001;
      lend(l, id, L);
    }
    if (l.a > 0 && L && !l.m) {
      const g = rainGeo;
      l.m = new THREE.Mesh(
        g,
        mk(
          shaders.rainVS,
          shaders.rainFS,
          {
            uLk: L.u.uLk,
            uY: { value: new THREE.Vector2(floorY(l.R, l.x, l.z), ceilY(l.R, l.x, l.z)) },
            uLit: { value: L.avg },
            uFt: { value: l.ft },
            uFig: { value: new THREE.Vector4(0, 0, 0, 0) },
          },
          { transparent: true, depthWrite: false, side: THREE.DoubleSide },
        ),
      );
      l.m.frustumCulled = false;
      l.m.renderOrder = 6;
      scene.add(l.m);
    }
    if (l.mass && l.a > 0.9 && l.pud > l.r * 0.9) {
      l.mass = 0;
      mass.start(l.R);
    }
    if (l.a > 0.02 && mass.forming(l.R)) {
      if (!l.perm) l.life = Math.max(l.life, l.t + 5);
      l.pud = Math.max(l.r * 0.5, l.pud - dt * l.r * 0.11);
    }
    if (l.brood && l.a > 0.6 && bodies[l.brood] && L && !inView(l.x, l.R.lo + 1, l.z)) {
      const e = new Ent(l.brood, l.R, l.x, l.z);
      e.st = 'stand';
      e.home = { x: l.x, y: e.y, z: l.z, R: l.R };
      ents.push(e);
      note(NAME[l.brood] + ' came with the rain');
      l.brood = 0;
    }
    if (l.m) l.m.visible = vis.has(id) && l.a > 0.01;
    if ((l.a <= 0 && l.t > 5) || !L) {
      if (l.m) {
        scene.remove(l.m);
        l.m.material.dispose();
        l.m = null;
      }
    }
    sound.rain(
      id,
      p ? hear(l.x, player.y + 1, l.z, l.R) : { x: 0, y: 0, z: 0, d: 99, hops: 6 },
      p && L ? den * (0.25 + 0.75 * Math.abs(dir)) * clamp((40 - p.d) / 12, 0, 1) : 0,
    );
    if (!L && (!p || p.d > 90)) {
      if (l.pud > 0 && !l.perm) save.edits['o' + id] = +l.pud.toFixed(2);
      sound.rain(id, 0, 0);
      leaks.delete(id);
    }
  }
}
