// What your own body does with the place: over a rail with a hand on it, and sideways through a gap that was not made for anybody.
import * as THREE from 'three';
import { inside, ceilY } from '../world/gen.js';
import { occluders, trace, hit } from '../light/trace.js';
import { PROPS, M, box, tube } from '../world/props.js';
import { along } from '../bodies/stunt.js';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)),
  ease = t => t * t * (3 - 2 * t),
  T = 0.11;
const SUIT = [0.6, 0.44, 0.05],
  GLOVE = [0.045, 0.045, 0.05];
// a hand, palm down at the origin, fingers along -z, and the sleeve going back along +z
PROPS.glove = v => {
  const s = v & 1 ? 1 : -1,
    p = [
      tube(
        [
          [-0.021, 0.02, 0.055],
          [-0.024, 0.021, 0],
          [-0.024, 0.017, -0.045],
        ],
        [0.021, 0.023, 0.019],
        M.fabric,
        GLOVE,
        7,
      ),
      tube(
        [
          [0.021, 0.02, 0.055],
          [0.024, 0.021, 0],
          [0.024, 0.017, -0.045],
        ],
        [0.021, 0.023, 0.019],
        M.fabric,
        GLOVE,
        7,
      ),
      box(0, 0.004, 0.003, 0.05, 0.034, 0.09, M.fabric, GLOVE),
    ];
  [-0.036, -0.0125, 0.0115, 0.034].forEach((x, i) => {
    const L = [0.058, 0.074, 0.07, 0.052][s > 0 ? 3 - i : i];
    p.push(
      tube(
        [
          [x, 0.017, -0.04],
          [x * 1.12, 0.018, -0.04 - L * 0.5],
          [x * 1.18, 0.008, -0.04 - L],
        ],
        [0.0115, 0.0105, 0.0085],
        M.fabric,
        GLOVE,
        6,
      ),
    );
  });
  p.push(
    tube(
      [
        [-s * 0.03, 0.015, 0.03],
        [-s * 0.062, 0.014, 0.0],
        [-s * 0.074, 0.009, -0.034],
      ],
      [0.014, 0.013, 0.01],
      M.fabric,
      GLOVE,
      6,
    ),
    tube(
      [
        [0, 0.02, 0.045],
        [0, 0.024, 0.115],
      ],
      [0.031, 0.037],
      M.fabric,
      GLOVE,
      9,
    ),
    tube(
      [
        [0, 0.024, 0.1],
        [0, 0.026, 0.13],
      ],
      [0.044, 0.045],
      M.fabric,
      [0.03, 0.03, 0.03],
      9,
    ),
    tube(
      [
        [0, 0.026, 0.125],
        [0, 0.034, 0.3],
        [0, 0.05, 0.52],
      ],
      [0.043, 0.053, 0.064],
      M.fabric,
      SUIT,
      9,
    ),
  );
  return p;
};
// a boot, sole to the front, and the leg going back from it
PROPS.boot = () => {
  const B = [0.17, 0.115, 0.07],
    K = [0.05, 0.047, 0.045];
  return [
    tube(
      [
        [0, -0.085, 0.012],
        [0, 0.03, 0.006],
        [0, 0.175, 0.016],
      ],
      [0.05, 0.056, 0.046],
      M.fabric,
      K,
      8,
    ),
    tube(
      [
        [0, -0.075, 0.055],
        [0, 0.03, 0.052],
        [0, 0.165, 0.048],
      ],
      [0.052, 0.054, 0.04],
      M.fabric,
      B,
      9,
    ),
    tube(
      [
        [0, -0.05, 0.06],
        [0, -0.045, 0.17],
        [0, -0.03, 0.3],
      ],
      [0.06, 0.06, 0.068],
      M.fabric,
      B,
      9,
    ),
    tube(
      [
        [0, -0.03, 0.28],
        [0, -0.03, 0.31],
      ],
      [0.074, 0.074],
      M.fabric,
      K,
      9,
    ),
    tube(
      [
        [0, -0.03, 0.3],
        [0, -0.02, 0.52],
        [0, 0, 0.95],
      ],
      [0.07, 0.084, 0.105],
      M.fabric,
      SUIT,
      9,
    ),
  ];
};
export function makeMoves(X) {
  // X: { W, P, A, cam, scene, mk, geo, ambAt, top, shut, note, busyHand }
  const { W, P } = X;
  let why = '',
    V = null,
    tick = false,
    early = 0,
    kq = 0,
    wd = 9,
    scan = 0,
    dir = [0, -1],
    tilt = 0,
    dip = 0,
    nod = 0,
    side = 1;
  const hands = [0, 1].map(i => ({
    i,
    k: 0,
    on: 0,
    p: new THREE.Vector3(),
    n: new THREE.Vector3(0, 1, 0),
    from: new THREE.Vector3(),
    t: 1,
    m: null,
  }));
  const cover = (o, x, z, r) => {
    const px = x - o[0],
      pz = z - o[1];
    return Math.abs(px * o[2] - pz * o[3]) < o[4] + r && Math.abs(px * o[3] + pz * o[2]) < o[5] + r;
  };
  // how high you would have to lift your feet at a spot. 99 is a wall
  function near(R) {
    let L = nb.get(R);
    if (!L) {
      const f = L => L.filter(o => Math.hypot(o[0] - P.x, o[1] - P.z) < 3.3 + Math.hypot(o[4], o[5]));
      nb.set(R, (L = [f(R.occ || occluders(R)), f(R.block)]));
    }
    return L;
  }
  const nb = new Map(); // only what is within reach is looked at
  function need(R, x, z, y, r) {
    let h = 0;
    const [OC, BL] = near(R);
    for (const o of OC)
      if (o[7] > y + 0.12 && o[6] < y + 1.9 && cover(o, x, z, r)) h = Math.max(h, o[6] > y + 1.55 ? 0 : o[7] - y);
    for (const o of BL)
      if (o[8] !== 3 && o[7] > y + 0.12 && o[6] < y + 1.5 && cover(o, x, z, r)) h = Math.max(h, o[7] - y);
    for (const e of R.edges) {
      const d = (x - e.ax) * e.nx + (z - e.az) * e.nz;
      if (d > r) continue;
      const t = (x - e.ax) * e.ux + (z - e.az) * e.uz;
      if (t < -r || t > e.len + r) continue;
      const k = e.opens.find(k => t > k.s0 + 0.1 && t < k.s1 - 0.1 && (k.o.pass || k.o.kind === 'rail'));
      if (!k) return 99;
      if (k.o.kind === 'rail') {
        if (Math.abs(d) < 0.14) h = Math.max(h, 1.02 + k.o.yf - y);
      } else if (X.shut(k.o) || k.o.y1 < y + 1.5 || k.o.yf > y + 0.5) return 99;
    }
    return h;
  }
  const next = (R, x, z) => {
    for (const e of R.edges) {
      const d = (x - e.ax) * e.nx + (z - e.az) * e.nz;
      if (d > -T) continue;
      const t = (x - e.ax) * e.ux + (z - e.az) * e.uz,
        k = e.opens.find(k => t > k.s0 && t < k.s1 && (k.o.pass || k.o.kind === 'rail'));
      if (k) return W.other(R, k.o) || R;
    }
    return R;
  };
  // the way you are going, or the way you are looking if it has already stopped you. If that is no good at an angle, a little to one side
  function plan(far) {
    const sp = Math.hypot(P.vx, P.vz),
      a = sp > 1.2 ? Math.atan2(P.vx, P.vz) : P.yaw + Math.PI;
    nb.clear();
    let first = '';
    for (const o of [0, 0.32, -0.32, 0.62, -0.62]) {
      const q = line(far, Math.sin(a + o), Math.cos(a + o));
      if (q) return q;
      if (!o) {
        first = why;
        if (!why) break;
      }
    }
    why = first;
    return null;
  }
  function line(far, dx, dz) {
    // what is in front of you, and where your feet come down on the other side of it
    const y = P.y,
      S = 0.06;
    let R = P.R,
      a = -1,
      b = -1;
    why = '';
    let H = 0,
      clear = 0;
    const Rs = [];
    for (let i = 0; i < 48; i++) {
      const t = i * S,
        x = P.x + dx * t,
        z = P.z + dz * t;
      R = next(R, x, z);
      Rs.push(R);
      const h = need(R, x, z, y, a < 0 ? 0.06 : 0.2);
      if (h > 1.22) {
        why = 'tall ' + h.toFixed(2) + ' past ' + (a >= 0 ? (t - a).toFixed(1) : 'nothing');
        return null;
      }
      if (h > 0.42) {
        if (a < 0) {
          if (t > far) return null;
          a = t;
        }
        b = t;
        clear = 0;
        H = Math.max(H, h);
        if (t - a > 1.6 || ceilY(R, x, z) - y - h < 0.85) {
          why = 'deep or low';
          return null;
        }
      } else if (a >= 0) {
        clear += S;
        if (clear > 0.16) {
          return { a, b, e: t, H, dx, dz, Rs, S };
        }
      } else if (t > far) return null;
    }
    return null;
  }
  function vault(far = 1.35) {
    if (V || !P.run || !P.alive || P.grab || P.hid || P.lift || P.under || P.crouch > 0.5 || X.busyHand()) return false;
    const q = plan(far);
    if (!q) return false;
    const R1 = q.Rs[q.Rs.length - 1],
      x1 = P.x + q.dx * q.e,
      z1 = P.z + q.dz * q.e,
      f = R1.air ? -1e9 : X.top(R1, x1, z1, 0.06, P.y, 0.5);
    V = {
      ...q,
      x0: P.x,
      z0: P.z,
      y0: P.y,
      y1: P.y - f < 0.6 ? f : P.y - 0.05,
      t: 0,
      T: clamp(q.e / 3.9, 0.42, 0.85) + q.H * 0.11,
    };
    P.air = 0;
    P.vy = 0;
    side = -side;
    tilt = 0;
    const px = -q.dz,
      pz = q.dx;
    for (const h of hands) {
      const g = (h.i ? 1 : -1) * (h.i === (side > 0 ? 1 : 0) ? 0.17 : 0.27),
        u = q.b - q.a > 0.5 ? Math.min(Math.max(q.a + 0.52, 0.72), q.b - 0.08) : (q.a + q.b) / 2 + 0.05;
      plant(h, P.x + q.dx * u + px * g, P.y + q.H + 0.012, P.z + q.dz * u + pz * g, 0, 1, 0);
      h.on = 1;
    }
    X.A.cloth();
    X.tell([V.x0, V.z0, V.y0, V.y1, V.dx, V.dz, V.e, V.a, V.b, V.H, V.T, side]);
    X.note('vaulted');
    return true;
  }
  function plant(h, x, y, z, nx, ny, nz) {
    h.from.copy(h.p);
    h.p.set(x, y, z);
    h.n.set(nx, ny, nz);
    h.t = h.on ? 0 : 1;
  }
  function step(dt) {
    // true while your feet are off the floor and it has charge of where you are
    if (early > 0) {
      early -= dt;
      if (P.air && !V && (tick = !tick)) vault(0.8);
    }
    if (!V) return false;
    if (!P.alive || P.grab || P.hid || P.lift) {
      V = null;
      P.tuck = 0;
      return false;
    }
    const was = V.t;
    V.t = Math.min(1, V.t + dt / V.T);
    const t = V.t,
      s = along(t),
      d = V.e * s,
      up = ease(clamp(t / 0.46, 0, 1)) * (1 - ease(clamp((t - 0.6) / 0.4, 0, 1)));
    if (was < 0.22 && t >= 0.22) {
      X.A.thud({ x: P.x, y: P.y + V.H, z: P.z, d: 0.8, hops: 0.3 }, 0.35);
    }
    P.R = V.Rs[Math.min(V.Rs.length - 1, Math.round(d / V.S))];
    P.x = V.x0 + V.dx * d;
    P.z = V.z0 + V.dz * d;
    P.y = V.y0 + (V.y1 - V.y0) * ease(t) + V.H * up;
    P.sy = P.y;
    P.eye = 1.62 - (V.H * 0.62 + 0.1) * up;
    P.tuck = up * 0.8;
    tilt = side * 0.055 * up * X.sway();
    dip = -0.05 * up;
    nod = -0.5 * Math.sin(Math.PI * Math.pow(t, 0.6)) * (1 - t * 0.4);
    P.vx = V.dx * 3.4;
    P.vz = V.dz * 3.4;
    if (t > 0.62) for (const h of hands) h.on = 0;
    if (t >= 1) {
      P.tuck = 0;
      V = null;
      P.thump = 0.5;
      P.dip = 0.07;
      X.A.step(P.R.fm, 1.6);
    }
    return true;
  }
  // ---- narrow places
  const reachTo = (x, y, z, dx, dz) => (trace(W, P.R, x, y, z, dx, 0, dz, 0.7, X.shut) ? { t: hit.t } : null);
  function width() {
    const y = P.y + Math.min(1.15, P.eye * 0.72),
      px = -dir[1],
      pz = dir[0];
    let w = 9;
    for (const q of [-0.16, 0, 0.16]) {
      const x = P.x + dir[0] * q,
        z = P.z + dir[1] * q;
      if (q && !inside(P.R, x, z, 0)) {
        /* half way through the wall itself */
      }
      const a = reachTo(x, y, z, px, pz),
        b = reachTo(x, y, z, -px, -pz);
      if (a && b) w = Math.min(w, a.t + b.t);
    }
    return w;
  }
  // a gap in a wall is over in one step, so it has to be noticed on the way in
  function gapNear() {
    let w = 9;
    for (const o of P.R.opens) {
      if (!o.pass || o.leaf || o.hw > 0.39) continue;
      const dx = o.x - P.x,
        dz = o.z - P.z,
        a = Math.abs(dx * o.ux + dz * o.uz),
        b = Math.abs(dx * o.uz - dz * o.ux);
      if (a < o.hw + 0.1 && b < 0.5 && Math.abs(o.yf - P.y) < 0.6 && (b < 0.2 || dx * dir[0] + dz * dir[1] > 0))
        w = Math.min(w, o.hw * 2);
    }
    return w;
  }
  function narrow(dt, m) {
    const sp = Math.hypot(P.vx, P.vz);
    if (sp > 0.3) {
      dir = [P.vx / sp, P.vz / sp];
    }
    if ((scan -= dt) < 0) {
      scan = 0.06;
      wd = V || P.air || !P.alive || P.hid || P.lift ? 9 : Math.min(width(), gapNear());
    }
    const on = wd < (kq > 0.3 ? 0.84 : 0.78);
    kq = clamp(kq + (on ? dt * 5 : -dt * 3.5), 0, 1);
    return kq;
  }
  function feel() {
    // one hand after the other along the walls. It goes on for as long as the gap does, and stops when you stop
    const y = P.y + P.eye * 0.8,
      px = -dir[1],
      pz = dir[0],
      other = i => hands[1 - i];
    for (const h of hands) {
      const s = h.i ? 1 : -1,
        ahead = (h.p.x - P.x) * dir[0] + (h.p.z - P.z) * dir[1];
      if (h.on && ahead > 0.3 && ahead < 0.8) continue;
      if (h.on && other(h.i).on && other(h.i).t < 0.7) continue;
      const u = h.on ? 0.6 : 0.42 + h.i * 0.16,
        x = P.x + dir[0] * u,
        z = P.z + dir[1] * u;
      let g = null;
      for (const v of [u, 0.34]) {
        const X0 = P.x + dir[0] * v,
          Z0 = P.z + dir[1] * v;
        g = reachTo(X0, y, Z0, px * s, pz * s);
        if (g) {
          plant(
            h,
            X0 + px * s * (g.t - 0.012),
            y + (h.i ? 0.04 : -0.03),
            Z0 + pz * s * (g.t - 0.012),
            -px * s,
            0,
            -pz * s,
          );
          break;
        }
      }
      if (!g) {
        h.on = 0;
        continue;
      }
      if (h.on) X.A.cloth();
      h.on = 1;
    }
  }
  const v1 = new THREE.Vector3(),
    v2 = new THREE.Vector3(),
    v3 = new THREE.Vector3(),
    rest = new THREE.Vector3(),
    sh = new THREE.Vector3(),
    at = new THREE.Vector3(),
    mt = new THREE.Matrix4();
  function leg(dt) {
    if (!(pu > 0) || V) {
      pu = 0;
      if (boot) boot.visible = false;
      return;
    }
    pu -= dt;
    const c = X.cam,
      k = 1 - pu / 0.48,
      out = k < 0.36 ? ease(k / 0.36) : 1 - ease((k - 0.36) / 0.64),
      y = Math.atan2(-Math.sin(P.yaw), -Math.cos(P.yaw)),
      sy = Math.sin(y),
      cy = Math.cos(y); // out from the hip and back, whichever way you are looking up or down
    if (!boot) {
      boot = new THREE.Mesh(X.geo('boot', 0), X.mk());
      boot.frustumCulled = false;
      boot.matrixAutoUpdate = false;
      X.scene.add(boot);
    }
    const L = (f, u, r) =>
        new THREE.Vector3(c.position.x + sy * f - cy * r, c.position.y + u, c.position.z + cy * f + sy * r),
      foot = L(0.2 + 0.78 * out, -1.05 + 0.7 * out, 0.09),
      hip = L(-0.04, -0.8, 0.17);
    nod = Math.max(nod, 0.05 * out);
    v3.subVectors(hip, foot).normalize();
    v1.set(0, 1, 0).cross(v3).normalize();
    v2.crossVectors(v3, v1);
    mt.makeBasis(v1, v2, v3).setPosition(foot);
    boot.matrix.copy(mt);
    boot.matrixWorld.copy(mt);
    boot.visible = true;
    X.ambAt(P.R, P.x, P.y + 1, P.z, boot.material.uniforms.uAmb.value, 1);
  }
  function draw(dt) {
    const c = X.cam,
      squeezed = kq > 0.35 && !V && P.alive && !P.grab;
    if (squeezed) {
      if (!X.busyHand()) feel();
    } else if (!V) for (const h of hands) h.on = 0;
    leg(dt);
    if (!V) {
      nod -= nod * Math.min(1, dt * 9);
      const a = Math.sin((P.bob + (P.foot ? 1 : 0)) * Math.PI);
      tilt += (kq * (0.035 + 0.03 * a) * side * X.sway() - tilt) * Math.min(1, dt * 8);
      dip += (-kq * 0.03 * (1 + a) - dip) * Math.min(1, dt * 8);
    }
    c.rotation.z += tilt;
    c.rotation.x = Math.max(c.rotation.x + nod, Math.min(c.rotation.x, -0.75));
    c.position.y += dip;
    c.updateMatrixWorld();
    for (const h of hands) {
      h.k = clamp(h.k + (h.on ? dt * (V ? 11 : 6.5) : -dt * 5), 0, 1);
      h.t = Math.min(1, h.t + dt * 4.2);
      if (h.k <= 0) {
        if (h.m) h.m.visible = false;
        continue;
      }
      if (!h.m) {
        h.m = new THREE.Mesh(X.geo('glove', h.i), X.mk());
        h.m.frustumCulled = false;
        h.m.matrixAutoUpdate = false;
        X.scene.add(h.m);
      }
      const s = h.i ? 1 : -1;
      rest
        .set(s * 0.3, -0.62, -0.1)
        .applyQuaternion(c.quaternion)
        .add(c.position);
      sh.set(s * 0.23, -0.36, 0.1)
        .applyQuaternion(c.quaternion)
        .add(c.position);
      at.lerpVectors(h.from, h.p, ease(h.t));
      if (h.t < 1) at.addScaledVector(h.n, Math.sin(h.t * Math.PI) * 0.07);
      at.lerpVectors(rest, at, ease(h.k));
      v3.subVectors(sh, at).normalize();
      const lift = v3.dot(h.n);
      if (lift > 0.55) v3.addScaledVector(h.n, 0.55 - lift).normalize();
      v2.copy(h.n).addScaledVector(v3, -h.n.dot(v3)).normalize();
      v1.crossVectors(v2, v3);
      mt.makeBasis(v1, v2, v3).setPosition(at);
      h.m.matrix.copy(mt);
      h.m.matrixWorld.copy(mt);
      h.m.visible = true;
      X.ambAt(P.R, P.x, P.y + 1.2, P.z, h.m.material.uniforms.uAmb.value, h.lit ? 0.15 : 1);
      h.lit = 1;
    }
  }
  // ---- crouched, you are a little smaller all round. You do not get your shoulders back until there is room for them
  let pu = 0,
    boot = null;
  const kick = () => {
    pu = 0.48;
  };
  let rad = 0.24;
  const free = r =>
    P.R.edges.every(e => {
      const d = (P.x - e.ax) * e.nx + (P.z - e.az) * e.nz;
      if (d >= r - 0.004) return true;
      const t = (P.x - e.ax) * e.ux + (P.z - e.az) * e.uz;
      return e.opens.some(k => k.o.pass && t > k.s0 && t < k.s1);
    }) && !(P.R.occ || []).some(o => o[7] > P.y + 0.4 && o[6] < P.y + 1.6 && cover(o, P.x, P.z, r - 0.004));
  const radius = () => {
    const c = P.crouch > 0.5;
    if (c) rad = 0.204;
    else if (rad < 0.24 && free(0.24)) rad = 0.24;
    return rad;
  };
  return {
    kick,
    vault,
    step,
    narrow,
    draw,
    radius,
    early: () => {
      early = 0.45;
    },
    slow: v => v + (Math.min(v * 0.75, 2.7) - v) * kq,
    get busy() {
      return !!V;
    },
    get why() {
      return why;
    },
    get kq() {
      return kq;
    },
    get wd() {
      return wd;
    },
    hands,
  };
}
