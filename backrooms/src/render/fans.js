// The fans. The blades are not modelled: every fan's are one flat square with the blades painted on it by the card, and all of them go in a single draw.
import * as THREE from 'three';
import { fanVS, fanFS } from './shaders.js';
const HUB = 1.05,
  MOST = 48,
  ID = /^-?\d{1,5},-?\d{1,5},-?\w{1,6}#\d{1,4}$/;
export function makeFans(X) {
  // X: { W, P, save, loaded, vis, scene, mk, carry, ambAt, los, hear, A, note, store, net }
  const { W, P, save, loaded, vis, scene } = X,
    on = (save.fans ||= {}),
    spin = new Map(),
    had = new WeakMap();
  let list = [],
    T = 0,
    m = null,
    near = null;
  const amb = Array.from({ length: 6 }, () => new THREE.Vector3()),
    M = new THREE.Matrix4(),
    aS = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 2), 2),
    aL = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 3), 3);
  function make() {
    const g = new THREE.PlaneGeometry(0.42, 0.42);
    g.setAttribute('aS', aS);
    g.setAttribute('aL', aL);
    m = new THREE.InstancedMesh(g, X.mk(fanVS, fanFS), MOST);
    m.frustumCulled = false;
    m.count = 0;
    scene.add(m);
  }
  const inRoom = R => {
    let L = had.get(R.props);
    if (!L) {
      L = [];
      R.props.forEach((p, i) => {
        if (p.k === 'fan') L.push(i);
      });
      had.set(R.props, L);
    }
    return L;
  };
  function gather() {
    list = [];
    const add = (id, R, x, y, z, yaw, s, v, it) => {
      if (list.length < MOST)
        list.push({
          id,
          R,
          x: x + Math.sin(yaw) * 0.046 * s,
          y: y + HUB * s,
          z: z + Math.cos(yaw) * 0.046 * s,
          yaw,
          s: Math.abs(s),
          v,
          it,
        });
    };
    for (const L of loaded.values()) {
      const R = L.R;
      if (!R.props) continue;
      for (const i of inRoom(R)) {
        const p = R.props[i];
        if (!p.gone) add(R.id + '#' + i, R, p.x, p.y, p.z, p.yaw, p.up ? -p.s : p.s, p.v);
      }
    }
    for (const i of X.carry.items.values())
      if (i.k === 'fan' && i.m) {
        const R = i.held ? (i.mine ? P.R : i.by?.e?.R) : i.rooms.map(r => loaded.get(r)?.R).find(Boolean);
        if (R) add(i.id, R, i.x, i.y, i.z, i.yaw, 1, i.v, i);
      }
    if (list.length && !m) make();
    if (!m) return;
    m.count = list.length;
    m.visible = list.length > 0;
    list.forEach((f, n) => {
      place(f, n);
      X.ambAt(f.R, f.x, f.y, f.z, amb, 1);
      let r = 0,
        g = 0,
        b = 0;
      for (const c of amb) {
        r += c.x / 6;
        g += c.y / 6;
        b += c.z / 6;
      }
      aL.setXYZ(n, r, g, b);
      const s = spin.get(f.id);
      aS.setXY(n, s ? s.a : f.v, s ? s.v : 0);
    });
    m.instanceMatrix.needsUpdate = aL.needsUpdate = aS.needsUpdate = true;
  }
  function place(f, n) {
    if (f.it?.m && (f.it.held || f.it.fall > 0)) {
      const q = f.it.m.position,
        a = f.it.m.rotation.y;
      f.x = q.x + Math.sin(a) * 0.046;
      f.y = q.y + HUB;
      f.z = q.z + Math.cos(a) * 0.046;
      f.yaw = a;
    }
    M.makeRotationY(f.yaw);
    if (f.s !== 1) M.scale(new THREE.Vector3(f.s, f.s, f.s));
    M.setPosition(f.x, f.y, f.z);
    m.setMatrixAt(n, M);
  }
  function set(id, v) {
    if (v) {
      on[id] = 1;
      const k = Object.keys(on);
      if (k.length > 200) delete on[k[0]];
    } else delete on[id];
  }
  function at() {
    // looking at the top of it, not the stand: the stand is for picking up
    if (!P.alive || P.grab || P.hid || X.carry.held || !list.length) return null;
    const cp = Math.cos(P.pitch),
      fx = -Math.sin(P.yaw) * cp,
      fy = Math.sin(P.pitch),
      fz = -Math.cos(P.yaw) * cp;
    let b = null,
      s = 0.93;
    for (const f of list) {
      if (f.it?.held) continue;
      const dx = f.x - P.x,
        dz = f.z - P.z,
        ey = P.y + P.eye,
        dy = f.y - ey,
        d = Math.hypot(dx, dy, dz);
      if (d > 1.9 || d < 0.1) continue;
      const q = (dx * fx + dy * fy + dz * fz) / d;
      if (q <= s) continue;
      const my = f.y - 0.42 - ey,
        l = Math.hypot(dx, my, dz);
      if ((dx * fx + my * fy + dz * fz) / l > q || (f.R !== P.R && !X.los(P.R, P.x, ey, P.z, f.x, f.y, f.z))) continue;
      s = q;
      b = f;
    }
    return b;
  }
  function flip(f) {
    const v = on[f.id] ? 0 : 1;
    set(f.id, v);
    X.A.click(!!v);
    X.net().kit(['f', f.id, v]);
    X.note('fan ' + (v ? 'on' : 'off'));
    X.store();
  }
  function got(id, v) {
    if (typeof id === 'string' && ID.test(id)) set(id, v ? 1 : 0);
  }
  function tick(dt) {
    if ((T -= dt) < 0) {
      T = 0.4;
      gather();
    }
    let q = null,
      qd = 9,
      any = false,
      moved = false;
    list.forEach((f, n) => {
      const live = on[f.id];
      let s = spin.get(f.id);
      if (!live && !s && !f.it?.held && !(f.it?.fall > 0)) return;
      if (f.it && (f.it.held || f.it.fall > 0)) {
        place(f, n);
        moved = true;
      }
      if (live && !s) spin.set(f.id, (s = { a: f.v, v: 0 }));
      if (!s) return;
      s.v += ((live ? 1 : 0) - s.v) * (1 - Math.exp(-dt * (live ? 1.1 : 0.55)));
      if (!live && s.v < 0.012) {
        spin.delete(f.id);
        s.v = 0;
      }
      s.a = (s.a + s.v * dt * 34) % 6.2832;
      aS.setXY(n, s.a, s.v);
      any = true;
      const d = Math.hypot(f.x - P.x, f.y - P.y - P.eye, f.z - P.z) - (f.id === near ? 0.5 : 0);
      if (d < qd && s.v > 0.02) {
        qd = d;
        q = f;
        q.sv = s.v;
      }
    });
    if (any) aS.needsUpdate = true;
    if (moved) m.instanceMatrix.needsUpdate = true;
    near = q ? q.id : null;
    X.A.whir(q ? X.hear(q.x, q.y, q.z, q.R) : null, q ? q.sv : 0);
  } // only ever the nearest one makes a sound
  return {
    at,
    flip,
    got,
    tick,
    isOn: f => !!on[f.id],
    pack: () => Object.keys(on).slice(-200),
    get list() {
      return list;
    },
    get mesh() {
      return m;
    },
  };
}
