// Loading rooms ahead of you and dropping them behind you.
import { knit } from '../light/knit.js';
import { glow } from '../light/glow.js';
import * as THREE from 'three';
import { solid } from '../bodies/soldier.js';
import { S } from '../core/size.js';
import { M } from '../world/props.js';
import * as shaders from '../render/shaders.js';
import workerSrc from 'worker:../light/worker.js';
import { game } from '../app/state.js';
import { TOUCH, clamp, query, save, world } from '../app/save.js';
import { camera, mk, renderer, scene, uniforms } from '../render/renderer.js';
import { mDepth, meter } from '../render/frame.js';
import { carry } from '../app/kit.js';
import { lampsOn } from './lamps-on.js';
import { meet } from './joins.js';
import { here, player, vis, loaded, pending, doors, leaks, bad, bodies } from './here.js';
import { stats } from '../app/log.js';

const yardAt = R => {
  let a = 1e9,
    b = -1e9,
    c = 1e9,
    d = -1e9;
  for (const p of R.inner) {
    const s = p.x * R.ux + p.z * R.uz,
      t = -p.x * R.uz + p.z * R.ux;
    a = Math.min(a, s);
    b = Math.max(b, s);
    c = Math.min(c, t);
    d = Math.max(d, t);
  }
  const s = (a + b) / 2,
    t = (c + d) / 2;
  return new THREE.Vector4(s * R.ux - t * R.uz, s * R.uz + t * R.ux, (b - a) / 2, (d - c) / 2);
};
export const url = URL.createObjectURL(new Blob([workerSrc], { type: 'text/javascript' })),
  nW = clamp(
    (navigator.hardwareConcurrency || 4) - 1,
    1,
    TOUCH || navigator.deviceMemory <= 4 ? 2 : 3,
  ) /* each holds its own copy of the building, so not too many */,
  pool = Array.from({ length: nW }, () => {
    const w = new Worker(url);
    w.busy = false;
    w.postMessage({ seed: save.seed });
    w.postMessage({ edits: save.edits });
    w.postMessage({ lit: (save.lit ||= {}) });
    {
      const all = Object.entries(world.taken).flatMap(([r, L]) => L.map(i => [r, i]));
      if (all.length) w.postMessage({ all });
    }
    w.onerror = e => {
      e.preventDefault?.();
      stats.err = (stats.err || 0) + 1;
      stats.last = 'worker ' + (e.message || 'died');
      w.busy = false;
      if (w.on) {
        pending.delete(w.on);
        bad.set(w.on, (bad.get(w.on) || 0) + 1);
        w.on = null;
      }
      feed();
    };
    w.onmessage = e => {
      const m = e.data;
      if (m.chunk) {
        const k = m.chunk.ci + ',' + m.chunk.cj + (m.chunk.k ? ',' + m.chunk.k : '');
        asked.delete(k);
        if (!world.m.has(k)) world.adopt(m.chunk);
        return;
      }
      w.busy = false;
      w.on = null;
      if (m.fail) {
        /* a room that would not bake must not take the way ahead with it */ console.warn('room failed', m.fail, m.why);
        pending.delete(m.fail);
        bad.set(m.fail, (bad.get(m.fail) || 0) + 1);
        return feed();
      }
      if (m.body !== undefined) {
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.BufferAttribute(m.pos, 3));
        g.setAttribute('normal', new THREE.BufferAttribute(m.nor, 3));
        g.setAttribute('aW', new THREE.BufferAttribute(m.W, 4));
        g.setAttribute('aC', new THREE.BufferAttribute(m.C, 2));
        g.setIndex(new THREE.BufferAttribute(m.I, 1));
        if (m.solid) {
          g.addGroup(0, m.solid, 0);
          g.addGroup(m.solid, m.I.length - m.solid, 1);
        }
        {
          const less = (I, n) => {
            if (!I) return g;
            const f = new THREE.BufferGeometry();
            for (const k in g.attributes) f.setAttribute(k, g.attributes[k]);
            f.setIndex(new THREE.BufferAttribute(I, 1));
            if (n) {
              f.addGroup(0, n, 0);
              f.addGroup(n, I.length - n, 1);
            }
            return f;
          };
          g.far = less(m.F, m.solidF);
          g.mid = less(m.G, m.solidG);
          g.tiny = m.H && less(m.H, m.solidH); /* under all that kit a soldier needs less of a body */
        }
        bodies[m.body] = g;
        if (m.body === 10) bodies[13] = g;
        /* the same suit */ if (!warm) {
          warm = 1;
          const q = new THREE.Scene();
          q.add(
            new THREE.Mesh(
              g,
              mk(shaders.fleshVS, shaders.fleshFS, {
                uB: { value: new Float32Array(384) },
                uAmb: { value: amb6() },
                uKind: { value: 0 },
                uVar: { value: 0 },
                uSoak: { value: 1 },
                uSuit: { value: -1 },
                uEy: { value: [0, 1, 2].map(() => new THREE.Vector4()) },
              }),
            ),
          );
          renderer.setRenderTarget(game.rt);
          renderer.compile(q, camera);
          renderer.setRenderTarget(null);
        }
        nextBody();
      } else if (!game.wait && !flip.has(m.id)) inst.push(m);
      else bring(m);
      feed();
    };
    w.onerror = e => {
      e.preventDefault?.();
      console.warn('worker', e.message);
      w.busy = false;
    };
    return w;
  });
const inst = [],
  asked = new Map(); // finished rooms wait their turn: one goes up in a frame, whatever you need to see first
function bring(m) {
  {
    pending.delete(m.id);
    if (stale.delete(m.id)) {
      /* somebody threw a switch while this was being worked out */ if (loaded.has(m.id)) {
        flip.add(m.id);
        redo.set(m.id, world.edits[m.id] || 0);
      }
    } else install(m);
  }
}
let aheadT = 0;
const send = b => pool[((b[0] + b[1] * 3) & 1023) % pool.length].postMessage({ chunk: b });
export function ahead(dt) {
  // a little at a time, so that no doorway has to wait for what is behind it
  if (inst.length) {
    let b = 0;
    for (let i = 1; i < inst.length; i++) if (near2(inst[i].id) < near2(inst[b].id)) b = i;
    bring(inst.splice(b, 1)[0]);
  }
  if ((aheadT -= dt) > 0) return;
  aheadT = 0.1;
  const now = performance.now();
  for (const [k, t] of asked) if (now - t > 9000) asked.delete(k);
  if (asked.size > 2) return;
  // what somebody has already looked for and not found comes first
  for (const [k, q] of world.wish) {
    world.wish.delete(k);
    if (world.m.has(k) || asked.has(k)) continue;
    asked.set(k, now);
    send(q);
    if (asked.size > 2) return;
  }
  const ci = Math.floor(player.x / S),
    cj = Math.floor(player.z / S);
  let b = null,
    m = 92;
  const k0 = player.R.lab ? 0 : player.R.lev;
  for (const f of [0, -1, 1, 2, -2])
    for (let i = ci - 3; i <= ci + 3; i++)
      for (let j = cj - 3; j <= cj + 3; j++) {
        const n = k0 + f,
          k = i + ',' + j + (n ? ',' + n : '');
        if (world.m.has(k) || asked.has(k)) continue;
        const d =
          Math.hypot(
            Math.max(0, i * S - player.x, player.x - (i + 1) * S),
            Math.max(0, j * S - player.z, player.z - (j + 1) * S),
          ) + [0, 24, 58][Math.abs(f)];
        if (d < m) {
          m = d;
          b = [i, j, n];
        }
      }
  if (b) {
    asked.set(b.slice(0, b[2] ? 3 : 2) + '', now);
    send(b);
  }
}
export const near2 = id => (vis.has(id) ? -1 : (game.paths.get(id)?.d ?? 99));
export let nB = 0,
  warm = 0;
export const nextBody = () => {
  if (nB < 12)
    pool[query.has('debug') ? nB % pool.length : pool.length - 1].postMessage({
      body: [10, 1, 0, 2, 3, 4, 5, 6, 7, 8, 9, 12][nB++],
    });
}; // one at a time, on one worker, once there is somewhere to stand
const geo = m => {
  const g = new THREE.BufferGeometry(),
    b = new THREE.InterleavedBuffer(m.v, 16);
  [
    ['position', 3, 0],
    ['normal', 3, 3],
    ['aL', 4, 6],
    ['aM', 4, 10],
    ['aS', 2, 14],
  ].forEach(([n, c, o]) => g.setAttribute(n, new THREE.InterleavedBufferAttribute(b, c, o)));
  g.setIndex(new THREE.BufferAttribute(m.i, 1));
  return g;
};
export const v4 = (a, b, c, d) => new THREE.Vector4(a, b, c, d),
  v3 = a => new THREE.Vector3(...a);
function install(m) {
  if ((world.edits[m.id] || 0) !== (redo.has(m.id) ? redo.get(m.id) : world.edits[m.id] || 0)) return;
  const was = loaded.get(m.id);
  const now = was && flip.delete(m.id);
  if (was) {
    redo.delete(m.id);
    if (vis.has(m.id) && !now) {
      return;
    }
    unload(m.id);
  }
  const R = world.room(m.id),
    tex = new THREE.DataTexture(m.lm, m.aw, m.ah, THREE.RGBAFormat, THREE.HalfFloatType);
  tex.magFilter = tex.minFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  const rc = s => v4((s.x + 0.5) / m.aw, (s.y + 0.5) / m.ah, (s.w - 1) / m.aw, (s.h - 1) / m.ah),
    pad = (a, n) => {
      while (a.length < n) a.push(v4(0, 0, 0, 0));
      return a.slice(0, n);
    },
    L = R.lights.filter(l => l.L[1] > 0 && !l.pt && !l.fl),
    l0 = L[0];
  const u = {
    uLM: { value: tex },
    uGain: { value: 1 },
    uIn: { value: !was && vis.has(m.id) ? 0 : 1 }, // somebody is looking at where it will be: it comes out of the haze, not out of nothing
    uAvg: { value: m.avg },
    uN: { value: Math.min(8, R.edges.length) },
    uW: {
      value: pad(
        R.edges.map(e => v4(e.nx, e.nz, -(e.ax * e.nx + e.az * e.nz), e.len)),
        8,
      ),
    },
    uW2: {
      value: pad(
        R.edges.map(e => v4(e.ax, e.az, e.ux, e.uz)),
        8,
      ),
    },
    uWr: {
      value: pad(
        m.surf.slice(2).map((s, i) => (R.edges[i].t === 0 ? v4(-1, 0, 0, 0) : rc(s))),
        8,
      ),
    },
    uFr: { value: rc(m.surf[0]) },
    uCr: { value: rc(m.surf[1]) },
    uBox: { value: v4(R.x0, R.z0, 1 / (R.x1 - R.x0), 1 / (R.z1 - R.z0)) },
    uCeil: { value: v4(R.c0, R.cx, R.cz, 0) },
    uYr: { value: v4(R.lo, 1 / (m.yt - R.lo), 0, 0) },
    uAx: { value: R.yard || R.fx === undefined ? v4(R.ux, R.uz, R.ux, R.uz) : v4(R.ux, R.uz, R.fx, R.fz) },
    uCs: {
      value: R.yard
        ? v4(R.yard.style, R.yard.r, R.yard.w, { grass: 0, dry: 1, gravel: 2 }[R.yard.soil])
        : v4(9, 0, 1, 0),
    },
    uCt: { value: R.panes ? yardAt(R) : v4(0, 0, 1e5, 1e5) },
    uFk: { value: 0 },
    uNL: { value: Math.min(48, L.length) },
    uLi: {
      value: pad(
        L.map(l => v4(l.x, l.z, 1, l.v)),
        48,
      ),
    },
    uLh: { value: new THREE.Vector2(l0?.hl || 1, l0?.hw || 1) },
    uLc: {
      value: v3(l0 ? glow(l0.L) : [0, 0, 0]),
    },
    uWall: { value: v3(R.wall) },
    uWallB: { value: v3(R.wm === M.dado ? R.wallB : [0, 0, 0]) },
    uFloorC: { value: v3(R.fc) },
    uCeilC: { value: v3(R.cc) },
    uFl: { value: [v4(0, 0, 0, 0), v4(0, 0, 0, 0)] },
    uMs: { value: v4(0, 0, 0, 0) },
    uMk: { value: 0 },
    uLk: { value: v4(0, 0, 1, 0) },
    uPud: { value: 0 },
    uP2: { value: new THREE.Vector3() },
    uNX: { value: Math.min(48, L.length) },
    uOp: {
      // how much of each side is not there
      value: Array.from({ length: 8 }, (_, i) => {
        const L = (R.edges[i]?.opens || []).filter(k => k.o.full);
        return L.length
          ? new THREE.Vector2(Math.min(...L.map(k => k.s0)), Math.max(...L.map(k => k.s1)))
          : new THREE.Vector2(1e5, -1e5);
      }),
    },
  };
  const g = new THREE.Group(),
    a = new THREE.Mesh(geo(m.mesh), mk(shaders.roomVS, shaders.roomFS, u, { side: THREE.DoubleSide }));
  a.frustumCulled = false;
  g.add(a);
  {
    const d = new THREE.Mesh(a.geometry, mDepth);
    d.frustumCulled = false;
    d.layers.set(1);
    d.renderOrder = -500;
    g.add(d);
  }
  if (m.glass) {
    const b = new THREE.Mesh(
      geo(m.glass),
      mk(
        shaders.roomVS,
        shaders.glassFS,
        { uAvg: u.uAvg, uGain: u.uGain },
        { transparent: true, depthWrite: false, side: THREE.DoubleSide },
      ),
    );
    b.frustumCulled = false;
    b.renderOrder = 5;
    g.add(b);
  }
  meter.note('room ' + (R.D || ''));
  g.visible = !!now && vis.has(m.id);
  g.matrixAutoUpdate = false;
  scene.add(g);
  loaded.set(m.id, {
    R,
    g,
    u,
    tex,
    lm: m.lm,
    aw: m.aw,
    surf: m.surf,
    avg: m.avg,
    yt: m.yt,
    gain: 1,
    tg: 1,
    born: uniforms.uT.value,
    pr: m.pr,
  });
  carry.blank(m.id);
  here.turn++;
  meet(loaded.get(m.id));
  {
    const me = loaded.get(m.id);
    for (const o of R.opens)
      if (o.one && o.hw > 0.3 && !o.stair) {
        const N = loaded.get(o.a === m.id ? o.b : o.a);
        if (N && knit(me, N, o, N.g.visible ? 1 : 0.5) && !N.g.visible) N.tex.needsUpdate = true;
      }
  } // before the first of it goes to the card
  for (const o of R.opens) if (o.leaf && !doors.has(o.id)) mkDoor(o);
  if (!R.lab && !g.visible) {
    renderer.initTexture(tex);
    warmQ.push(m.id);
  }
  if (now) lampsOn(R);
  if (R.old && !R.leak && !leaks.has(R.id)) {
    const p = save.edits['o' + R.id] ?? R.old.r;
    if (p > 0.05) leaks.set(R.id, { R, x: R.old.x, z: R.old.z, r: 0.6, a: 0, pud: p, t: 999, life: 0 });
  }
  if (R.leak && !leaks.has(R.id)) {
    const p = save.edits['o' + R.id];
    if (p === undefined) leaks.set(R.id, { R, ...R.leak, a: 1, pud: R.leak.r * 1.7, perm: 1 });
    else if (p > 0.05) leaks.set(R.id, { R, ...R.leak, a: 0, pud: p, t: 999, life: 0 });
  } // it was raining before you came; once it has stopped it stays stopped
}
export const warmQ = []; // rooms got ready ahead are drawn once behind the wall, so the graphics card has met them before you do
export function unload(id) {
  const L = loaded.get(id);
  L.g.children.forEach(c => {
    c.geometry.dispose();
    if (c.material !== mDepth) c.material.dispose();
  });
  L.tex.dispose();
  scene.remove(L.g);
  loaded.delete(id);
  here.turn++;
}
const doorGeo = (() => {
  const bs = [
      [new THREE.BoxGeometry(0.93, 2.05, 0.042), [0.465, 1.03, 0], [0.52, 0.42, 0.3]],
      [new THREE.BoxGeometry(0.13, 0.022, 0.02), [0.82, 0.98, 0.055], [0.45, 0.45, 0.46]],
      [new THREE.BoxGeometry(0.13, 0.022, 0.02), [0.82, 0.98, -0.055], [0.45, 0.45, 0.46]],
      [new THREE.BoxGeometry(0.03, 0.03, 0.11), [0.87, 0.98, 0], [0.45, 0.45, 0.46]],
    ],
    p = [],
    n = [],
    c = [],
    s = [],
    ix = [];
  for (const [g, o, col] of bs) {
    const b = p.length / 3,
      P = g.attributes.position;
    for (let i = 0; i < P.count; i++) {
      p.push(P.getX(i) + o[0], P.getY(i) + o[1], P.getZ(i) + o[2]);
      n.push(g.attributes.normal.getX(i), g.attributes.normal.getY(i), g.attributes.normal.getZ(i));
      c.push(0, ...col);
      s.push(P.getX(i), P.getY(i));
    }
    for (const q of g.index.array) ix.push(q + b);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
  g.setAttribute('aM', new THREE.Float32BufferAttribute(c, 4));
  g.setAttribute('aS', new THREE.Float32BufferAttribute(s, 2));
  g.setIndex(ix);
  return g;
})();
export const amb6 = () => Array.from({ length: 6 }, () => new THREE.Vector3(0.1, 0.1, 0.1));
// what anything loose is painted with: both sides, lit by whatever six directions it is told
export const paint = () => mk(shaders.doorVS, shaders.doorFS, { uAmb: { value: amb6() } }, { side: THREE.DoubleSide });
let steelG = null;
const steelGeo = () =>
  (steelG ||= solid(
    [
      [0.955, 2.16, 0.07, 0.48, 1.09, 0, [0.34, 0.355, 0.36]],
      [0.8, 0.05, 0.1, 0.48, 0.5, 0, [0.24, 0.25, 0.255]],
      [0.8, 0.05, 0.1, 0.48, 1.1, 0, [0.24, 0.25, 0.255]],
      [0.8, 0.05, 0.1, 0.48, 1.72, 0, [0.24, 0.25, 0.255]],
      [0.05, 0.34, 0.13, 0.87, 1.1, 0, [0.36, 0.3, 0.06]],
      [0.03, 2.0, 0.09, 0.02, 1.09, 0, [0.1, 0.1, 0.105]],
    ].map(([w, h, d, x, y, z, c]) => [new THREE.BoxGeometry(w, h, d), new THREE.Matrix4().setPosition(x, y, z), c]),
  ));
function mkDoor(o) {
  const m = new THREE.Mesh(
    o.steel ? steelGeo() : doorGeo,
    mk(shaders.doorVS, shaders.doorFS, { uAmb: { value: amb6() } }),
  );
  m.frustumCulled = false;
  const s = o.hinge;
  const lock = o.steel ? !game.seal : !o.b && !world.other(world.room(o.a), o),
    ajar = o.steel ? (game.seal ? 1.5 : 0) : o.ajar;
  m.position.set(o.x - o.ux * o.hw * s, o.yf + 0.012, o.z - o.uz * o.hw * s);
  m.scale.x = (o.hw * 2) / 0.96;
  scene.add(m);
  doors.set(o.id, { o, m, base: Math.atan2(-o.uz * s, o.ux * s), an: lock ? 0 : ajar, to: lock ? 0 : ajar, lock });
}
export const shut = o => {
  if (!o.leaf) return false;
  const d = doors.get(o.id);
  return (d ? d.an : o.ajar) < 0.3;
};
export const redo = new Map(),
  flip = new Set(),
  stale = new Set();
game.queue = [];
export function feed() {
  for (const w of pool) {
    if (w.busy) continue;
    const id = game.queue.shift();
    if (!id) return;
    if ((loaded.has(id) && !redo.has(id)) || pending.has(id)) {
      feed();
      return;
    }
    const n = bad.get(id) || 0;
    if (n > 4) {
      feed();
      return;
    }
    if (n > 1) {
      const R = world.room(id);
      R.props = [];
      R.occ = R.grid = null;
    }
    pending.add(id);
    w.busy = true;
    w.on = id;
    w.postMessage({ id, x: player.x, z: player.z, plain: n > 1 });
  }
}
