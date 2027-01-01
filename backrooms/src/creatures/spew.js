// The swollen does not take hold of anybody. It stops, heaves, and brings up what it has been drinking.
// The one running it decides when and where it aims. Everybody's own game decides whether it reached them, so nobody is hit by something they did not see.
import * as THREE from 'three';
import { inside, floorY, ceilY } from '../world/gen/measure.js';
import { trace, hit } from '../light/trace.js';
import { centiVS, centiFS } from '../render/shaders.js';
import { wrap } from '../core/math.js';
import { PERSON, SWOLLEN } from './kinds.js';
const HEAVE = 0.95,
  POUR = 2.4,
  SPENT = 1.7,
  REACH = 5,
  FAST = 8.5,
  DROPS = 84,
  ROPE = 34;
export const SLOW = (15 * Math.PI) / 180,
  LYING = 10; // how fast it can turn while it is at it, how big it is, how long what it hits stays down
export function makeSpew(X) {
  const { W, P, A, ents } = X,
    drops = [],
    melts = [];
  let lit = [0, 0, 0],
    mesh = null,
    mat = null,
    n0 = 0;
  const mouth = e => {
    const h = e.rig.head || [e.x, e.y + 2, e.z],
      y = e.rig.yaw;
    return [h[0] + Math.sin(y) * 0.16, h[1] - 0.1, h[2] + Math.cos(y) * 0.16];
  };
  const busy = e => e.st === 'heave' || e.st === 'spew' || e.st === 'spent';
  // can it reach o from where it stands? The stream goes where the body points, a little wider the further it gets
  function lands(e, o, far) {
    const s = Math.sin(e.rig.yaw),
      c = Math.cos(e.rig.yaw),
      dx = o.x - e.x,
      dz = o.z - e.z,
      al = dx * s + dz * c,
      sd = Math.abs(dx * c - dz * s);
    return al > -0.1 && al < far && sd < 0.34 + 0.09 * al && o.y - e.y < 1.7 && o.y - e.y > -2.4 && X.touch(e, o);
  }
  function begin(e, o, seen) {
    if ((e.sc || 0) > 0 || !seen) return false;
    const dx = o.x - e.x,
      dz = o.z - e.z,
      d = Math.hypot(dx, dz);
    if (
      d > REACH - 0.5 ||
      Math.abs(o.y - e.y) > 1.6 ||
      Math.abs(wrap(Math.atan2(dx, dz) - e.rig.yaw)) > 0.32 ||
      !X.touch(e, o)
    )
      return false;
    e.st = 'heave';
    e.t = 0;
    e.at = o;
    X.note('swollen heaves');
    return true;
  }
  function tick(e, dt) {
    // its own thinking while it is at it: it can lean after you, slowly, and that is all
    const g = e.rig,
      o = e.at || P;
    e.t += dt;
    e.sp = 0;
    e.moved = 0;
    g.pain = 1;
    e.lost = 0;
    if (e.st !== 'spent' && (o === P || (ents.includes(o) && !o.dead))) {
      const a = wrap(Math.atan2(o.x - e.x, o.z - e.z) - g.yaw);
      g.yaw += Math.max(-SLOW * dt, Math.min(SLOW * dt, a));
    }
    if (e.st === 'heave' && e.t > HEAVE) {
      e.st = 'spew';
      e.t = 0;
      if (o === P && P.hid && e.knows && P.alive) X.drag(e);
    } else if (e.st === 'spew' && e.t > POUR) {
      e.st = 'spent';
      e.t = 0;
    } else if (e.st === 'spent' && e.t > SPENT) {
      e.st = o === P && P.alive ? 'hunt' : 'wander';
      e.last = { x: P.x, y: P.y, z: P.z, R: P.R };
      e.t = 0;
      e.to = null;
      e.at = null;
      e.sc = 1.2;
    }
    if (e.st === 'spew')
      for (const q of ents)
        if (
          q !== e &&
          !q.dead &&
          !q.pl &&
          !X.RAIN(q.kind) &&
          !q.crew &&
          !q.R.camp &&
          lands(e, q, Math.min(REACH, e.t * FAST))
        ) {
          if (q.kind === PERSON) {
            if (q.scout && !melts.some(m => m.o === q)) {
              melts.push({ o: q, by: e, t: 1 });
              X.fright(q, e);
              X.shriek(q);
            }
          } else {
            q.hp = (q.hp ?? X.HP[q.kind]) - 90 * dt;
            if (q.hp <= 0) X.kill(q, e);
          }
        }
  }
  // how it holds itself, for anybody's copy of it
  function pose(e, dt) {
    const g = e.rig;
    if (e.st !== e.sp0) {
      e.sp0 = e.st;
      e.sT = 0;
      e.sn = 0;
      const a = X.hear(e.x, e.y + 1.8, e.z, e.R);
      if (!e.dead) {
        if (e.st === 'heave') A.retch(a, HEAVE);
        else if (e.st === 'spew') A.spew(a, POUR);
      }
    }
    e.sT = (e.sT || 0) + dt;
    if (!busy(e) || e.dead) {
      if (e.sPose) {
        e.sPose = 0;
        g.act = null;
        g.reach = 0;
      }
      return;
    }
    e.sPose = 1;
    e.hAt = X.time();
    const t = e.sT,
      s = Math.sin(g.yaw),
      c = Math.cos(g.yaw),
      gulp = e.st === 'heave' ? Math.max(0, Math.sin((t / HEAVE) * 9.42)) * (0.4 + t) : 0,
      out = e.st === 'spew' ? 1 : 0,
      shake = out * (Math.sin(t * 31) + Math.sin(t * 47)) * 0.012,
      top = Math.min(e.y + 2.18, ceilY(e.R, e.x, e.z) - 0.16);
    const f = e.st === 'heave' ? -0.1 + gulp * 0.16 : out ? 0.5 : 0.42,
      y = e.st === 'heave' ? top - e.y - 0.1 - gulp * 0.12 : out ? 1.86 : 1.62,
      up = e.st === 'heave' ? -0.3 + gulp * 0.3 : out ? 0.1 : 0.75,
      at = (sd, h, z) => [e.x + c * sd + s * z, e.y + h, e.z - s * sd + c * z];
    g.act = {
      lean: e.st === 'heave' ? -0.1 + gulp * 0.28 : out ? 0.34 + shake * 2 : 0.52,
      head: [e.x + s * f + c * shake, e.y + y, e.z + c * f - s * shake],
      up: [s * up, 1, c * up],
      tilt: shake * 4,
      look: at(0, y, 5),
      hands: [at(-0.4, 1.2 - gulp * 0.06, 0.56 + f * 0.25), at(0.4, 1.16 - gulp * 0.06, 0.56 + f * 0.25)],
    };
    g.look = g.act.look;
    g.reach = 1;
  }
  function let1(R, p, v, r, wet) {
    if (drops.length >= DROPS) return;
    const l = Math.hypot(v[0], v[2]);
    trace(W, R, p[0], p[1], p[2], v[0] / l, 0, v[2] / l, 7);
    drops.push({ R, p, v, r, to: hit.t - 0.04, l, g: 0, wet, s: Math.random() });
  }
  function pour(e, dt) {
    // what comes up
    if (e.dead) return;
    const m = mouth(e),
      s = Math.sin(e.rig.yaw),
      c = Math.cos(e.rig.yaw);
    let R = e.R;
    if (!inside(R, m[0], m[2], 0.02)) {
      const l = Math.hypot(m[0] - e.x, m[2] - e.z) || 1;
      trace(W, R, e.x, m[1], e.z, (m[0] - e.x) / l, 0, (m[2] - e.z) / l, l);
      if (hit.t < l) {
        m[0] = e.x + s * Math.max(0, hit.t - 0.05);
        m[2] = e.z + c * Math.max(0, hit.t - 0.05);
      }
      R = hit.R || R;
    }
    if (e.st === 'spew' && e.sT < POUR) gush(e, m, R, s, c);
    if (e.st === 'spew' && e.sT < POUR) {
      const k = Math.min(1, e.sT * 6) * Math.min(1, (POUR - e.sT) * 4) * (0.8 + 0.2 * Math.sin(e.sT * 23));
      e.sn = (e.sn || 0) + dt * 95 * (0.35 + 0.65 * k);
      while (e.sn > 1) {
        e.sn--;
        const a = (Math.random() + Math.random() - 1) * 0.15,
          v = FAST * (0.62 + 0.38 * Math.random()) * (0.35 + 0.65 * k),
          cs = Math.cos(a),
          sn = Math.sin(a),
          b = Math.random() * dt * v;
        let1(
          R,
          [
            m[0] + s * b + (Math.random() - 0.5) * 0.07,
            m[1] + (Math.random() - 0.5) * 0.06,
            m[2] + c * b + (Math.random() - 0.5) * 0.07,
          ],
          [(s * cs + c * sn) * v, 0.5 + Math.random() * 1.1, (c * cs - s * sn) * v],
          0.01 + Math.random() ** 3 * 0.034,
          Math.random() < 0.22,
        );
      }
    } else if (e.st === 'spent' || (e.st === 'heave' && e.sT > 0.4)) {
      if (Math.random() < dt * 14)
        let1(
          R,
          [m[0], m[1] - 0.03, m[2]],
          [s * 0.5 + (Math.random() - 0.5) * 0.2, 0, c * 0.5 + (Math.random() - 0.5) * 0.2],
          0.012 + Math.random() * 0.016,
          Math.random() < 0.2,
        );
    }
  }
  // the body of it: one rope of fluid, thick and uneven, that follows the curve a thrown thing follows. rope: [x, y, z, along x, y, z, thickness, length]
  const rope = [];
  function gush(e, m, R, s, c) {
    const t = e.sT,
      k = Math.min(1, t * 5),
      v0 = 7.4 * (0.5 + 0.5 * k) * (0.97 + 0.03 * Math.sin(t * 19)),
      vy = 0.55,
      x = [m[0], m[1], m[2]];
    trace(W, R, m[0], m[1], m[2], s, 0, c, 7);
    const wall = hit.t - 0.06,
      T = 0.74,
      dt = T / ROPE,
      late = Math.max(0, t - (POUR - 0.35));
    let px = x;
    for (let i = 1; i <= ROPE; i++) {
      const u = i * dt;
      if (u > t + 0.02) break;
      const al = Math.min(v0 * u, wall),
        y = m[1] + vy * u - 4.9 * u * u,
        w = (Math.sin(u * 21 - t * 27) * 0.035 * u) / T + Math.sin(u * 47 - t * 41) * 0.018 * u,
        q = [m[0] + s * al + c * w, y + Math.sin(u * 33 - t * 33) * 0.02 * (u / T), m[2] + c * al - s * w];
      if (u > late * 1.9 && rope.length < ROPE * 2) {
        const d = [q[0] - px[0], q[1] - px[1], q[2] - px[2]],
          l = Math.hypot(...d);
        if (l > 0.002)
          rope.push([
            (q[0] + px[0]) / 2,
            (q[1] + px[1]) / 2,
            (q[2] + px[2]) / 2,
            d[0] / l,
            d[1] / l,
            d[2] / l,
            (0.052 + (0.07 * u) / T) * (0.72 + 0.5 * Math.sin(u * 38 - t * 44) ** 2) * (0.5 + 0.5 * k),
            l * 0.95,
            R,
          ]);
      }
      px = q;
      if (al >= wall || y < floorY(R, q[0], q[2])) break;
    }
  }
  function make() {
    const g = new THREE.IcosahedronGeometry(1, 1),
      n = g.attributes.position.count,
      a = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) a.set([6, 0.34, 0.012, 0.01], i * 4);
    g.setAttribute('aM', new THREE.BufferAttribute(a, 4));
    g.setAttribute('normal', g.attributes.position.clone());
    g.setAttribute('iA', new THREE.InstancedBufferAttribute(new Float32Array((DROPS + ROPE) * 3), 3));
    g.setAttribute('iS', new THREE.InstancedBufferAttribute(new Float32Array(DROPS + ROPE), 1));
    mat = X.mk(centiVS, centiFS, { uPain: { value: 0 } });
    mesh = new THREE.InstancedMesh(g, mat, DROPS + ROPE);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.visible = false;
    X.scene.add(mesh);
  }
  const M4 = new THREE.Matrix4(),
    Q = new THREE.Quaternion(),
    up = new THREE.Vector3(0, 0, 1),
    D = new THREE.Vector3(),
    S = new THREE.Vector3(),
    O = new THREE.Vector3();
  function fall(dt) {
    if (!mesh) {
      if (!drops.length && !rope.length) return;
      make();
    }
    for (let i = drops.length; i--;) {
      const d = drops[i],
        v = d.v;
      v[1] -= 9.8 * dt;
      if (d.to > 0) {
        d.p[0] += v[0] * dt;
        d.p[2] += v[2] * dt;
        d.to -= d.l * dt;
        if (d.to <= 0) {
          v[0] = v[2] = 0;
          v[1] *= 0.2;
        }
      } else v[1] = Math.max(v[1], -1.6);
      /* down the wall */ d.p[1] += v[1] * dt;
      if (!inside(d.R, d.p[0], d.p[2], 0))
        for (const o of d.R.opens) {
          const N = o.pass && X.W.other(d.R, o);
          if (N && inside(N, d.p[0], d.p[2], 0)) {
            d.R = N;
            break;
          }
        }
      const fl = floorY(d.R, d.p[0], d.p[2]);
      if (d.p[1] > fl + 0.01 && (d.g += dt) < 3) continue;
      if (d.wet && X.loaded.has(d.R.id) && inside(d.R, d.p[0], d.p[2], 0.06)) {
        X.stain(
          d.p[0],
          fl,
          d.p[2],
          Math.random() * 6.28,
          0.07 + d.r * 3 + Math.random() ** 2 * 0.2,
          Math.random() < 0.3 ? 3 : 2,
          d.R,
        );
        if (Math.random() < 0.3) {
          const a = X.hear(d.p[0], fl, d.p[2], d.R);
          if (a.d < 14) A.plip(a, 0.8);
        }
      }
      drops.splice(i, 1);
    }
    const nr = Math.min(ROPE, rope.length);
    mesh.visible = drops.length + nr > 0;
    if (!mesh.visible) return;
    const iA = mesh.geometry.attributes.iA;
    drops.forEach((d, i) => {
      const l = Math.hypot(...d.v);
      D.set(d.v[0], d.v[1], d.v[2]);
      if (l < 0.01) D.set(0, -1, 0);
      else D.multiplyScalar(1 / l);
      Q.setFromUnitVectors(up, D);
      const k = 1 + Math.min(1.5, l * 0.18);
      S.set(d.r / Math.sqrt(k), d.r / Math.sqrt(k), d.r * k);
      mesh.setMatrixAt(i, M4.compose(O.set(...d.p), Q, S));
      if (!d.a || n0 % 8 === i % 8) d.a = X.light(d.R, d.p[0], d.p[1], d.p[2]);
      iA.setXYZ(i, ...d.a);
    });
    n0++;
    for (let i = 0; i < nr; i++) {
      const q = rope[i],
        j = drops.length + i;
      Q.setFromUnitVectors(up, D.set(q[3], q[4], q[5]));
      S.set(q[6], q[6], q[7]);
      mesh.setMatrixAt(j, M4.compose(O.set(q[0], q[1], q[2]), Q, S));
      if (i % 6 === 0) lit = X.light(q[8], q[0], q[1], q[2]);
      iA.setXYZ(j, ...lit);
    }
    rope.length = 0;
    mesh.count = drops.length + nr;
    mesh.instanceMatrix.needsUpdate = iA.needsUpdate = true;
  }
  function step(dt) {
    for (const e of ents)
      if (e.kind === SWOLLEN && busy(e) && !e.dead) {
        pour(e, dt);
        if (
          e.st === 'spew' &&
          P.alive &&
          !P.melt &&
          !P.hid &&
          !P.grab &&
          !P.lift &&
          !P.R.camp &&
          !P.R.lab &&
          lands(e, P, Math.min(REACH, (e.sT || 0) * FAST))
        ) {
          const l = Math.hypot(P.x - e.x, P.z - e.z) || 1;
          X.struck(8, ((P.x - e.x) / l) * 0.5, ((P.z - e.z) / l) * 0.5);
          P.melt = 1;
          A.wet(1.3);
          X.note('swollen reached you');
        }
      }
    if (P.melt) {
      if (!P.alive) P.melt = 0;
      else {
        P.melt -= dt;
        P.hurt = Math.min(1, P.hurt + dt * 2);
        X.kc.jolt = Math.max(X.kc.jolt, 0.5);
        if (Math.random() < dt * 5) A.sizzle(0.9);
        if (P.melt <= 0) {
          P.melt = 0;
          A.snap(1);
          X.die('spewed');
        }
      }
    }
    for (let i = melts.length; i--;) {
      const m = melts[i];
      if (!ents.includes(m.o) || m.o.dead) {
        melts.splice(i, 1);
        continue;
      }
      if ((m.t -= dt) <= 0) {
        melts.splice(i, 1);
        X.kill(m.o, m.by);
      }
    }
    fall(dt);
  }
  return { busy, begin, tick, pose, step, drops, melts };
}
