// Marks you leave on the walls as you go, in the same blue as the pencil on your map. By the door of every room you have been in: an arrow, pointing at the way home, and a tick by any other door you have used.
// A door with nothing beside it is one you have not been through. Only what you have walked is known, so an arrow is the shortest way you have found, not the shortest there is.
import * as THREE from 'three';
import { floorY, ceilY, inside } from '../world/gen/measure.js';
const BLUE = [0.06, 0.19, 0.58];
function drawn(L) {
  // rough strokes: [x0,y0,x1,y1]
  const p = [],
    n = [],
    c = [],
    s = [],
    ix = [];
  for (const [k, [a, b, d, e]] of L.entries()) {
    const l = Math.hypot(d - a, e - b),
      ux = (d - a) / l,
      uy = (e - b) / l,
      N = 5;
    for (let i = 0; i < N; i++) {
      const t = i / (N - 1),
        w = 0.0105 + 0.0035 * Math.sin(i * 2.3 + k * 1.7),
        j = 0.004 * Math.sin(i * 3.1 + k),
        x = a + (d - a) * t - uy * j,
        y = b + (e - b) * t + ux * j;
      for (const g of [-w, w]) {
        p.push(x - uy * g, y + ux * g, 0);
        n.push(0, 0, 1);
        c.push(0, ...BLUE);
        s.push(x, y);
      }
      if (i) {
        const q = p.length / 3;
        ix.push(q - 4, q - 3, q - 2, q - 3, q - 1, q - 2);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
  g.setAttribute('aM', new THREE.Float32BufferAttribute(c, 4));
  g.setAttribute('aS', new THREE.Float32BufferAttribute(s, 2));
  g.setIndex(ix);
  return g;
}
export function makeChalk({ W, P, M, scene, loaded, ambAt, mk }) {
  const K = (M.k ||= {}),
    live = new Map();
  let G = null,
    last = null,
    t = 0; // K: room -> [the opening that leads home, how far home is, how far since the last mark]
  const link = (A, B) => {
    let b = null,
      d = 1e9;
    for (const o of A.opens) {
      if (!o.pass || (o.a !== B.id && o.b !== B.id)) continue;
      const q = Math.hypot(o.x - P.x, o.z - P.z);
      if (q < d) {
        d = q;
        b = o;
      }
    }
    return b;
  };
  const known = R => (R.camp ? [null, 0, 0] : K[R.id]);
  function step(A, B, o) {
    const l = Math.hypot(A.x - o.x, A.z - o.z) + Math.hypot(B.x - o.x, B.z - o.z);
    for (const [Q, N] of [
      [A, B],
      [B, A],
    ]) {
      const a = known(Q),
        b = known(N);
      if (!a || N.camp || (b && b[1] <= a[1] + l + 0.01)) continue;
      const s = a[2] + l,
        draw = !o.full || s > 9;
      K[N.id] = [o.id, +(a[1] + l).toFixed(1), draw ? 0 : +s.toFixed(1)];
      wipe(N.id);
      wipe(Q.id);
    }
  }
  function walk(A, B) {
    if (A.lab || B.lab || A === B) return;
    const o = link(A, B);
    if (o) return step(A, B, o);
    for (const q of A.opens) {
      const N = q.pass && W.other(A, q),
        p = N && N !== B && link(N, B);
      if (p) {
        step(A, N, q);
        step(N, B, p);
        return;
      }
    }
  }
  const wipe = id => {
    const L = live.get(id);
    if (!L) return;
    for (const m of L) {
      scene.remove(m);
      m.material.dispose();
    }
    live.delete(id);
  };
  function spot(R, o) {
    // on the wall beside it, on the side the door does not open over
    const e = R.edges.find(e => e.opens.some(k => k.o === o));
    if (!e) return null;
    const k = e.opens.find(k => k.o === o),
      tx = o.ux * e.ux + o.uz * e.uz > 0 ? 1 : -1,
      first = (o.hinge || 1) * tx;
    if (!o.full)
      for (const sd of [first, -first])
        for (const [out, up] of [
          [0.3, 1.42],
          [0.3, 1.12],
          [0.62, 1.42],
          [0.3, 1.72],
        ]) {
          const s = sd > 0 ? k.s1 + out : k.s0 - out;
          if (s < 0.17 || s > e.len - 0.17 || e.opens.some(q => s > q.s0 - 0.16 && s < q.s1 + 0.16)) continue;
          const x = e.ax + e.ux * s,
            z = e.az + e.uz * s,
            y = floorY(R, x + e.nx * 0.1, z + e.nz * 0.1) + up;
          if (
            y > ceilY(R, x, z) - 0.15 ||
            (R.free || []).some(g => Math.hypot(g.x - x, g.z - z) < g.r + 0.15) ||
            R.props.some(
              p =>
                Math.hypot(p.x - x, p.z - z) < 0.45 + (p.w || 0) / 2 &&
                (p.hang
                  ? Math.abs((p.y || 0) - y) < 0.55
                  : p.k === 'struct' ||
                    p.k === 'locker' ||
                    p.k === 'wardrobe' ||
                    p.k === 'cabinet' ||
                    p.k === 'column'),
            )
          )
            continue;
          return {
            x: x + e.nx * 0.014,
            y,
            z: z + e.nz * 0.014,
            yaw: Math.atan2(e.nx, e.nz),
            flip: (Math.cos(Math.atan2(e.nx, e.nz)) * e.ux - Math.sin(Math.atan2(e.nx, e.nz)) * e.uz) * -sd,
          };
        }
    const x = o.x + e.nx * 0.7,
      z = o.z + e.nz * 0.7;
    if (!inside(R, x, z, 0.12)) return null;
    return { x, z, y: floorY(R, x, z) + 0.012, flat: Math.atan2(e.nz, -e.nx) };
  }
  function put(R, o, tick) {
    const q = spot(R, o);
    if (!q || (tick && q.flat !== undefined)) return null;
    G ||= [
      drawn([
        [-0.15, 0, 0.15, 0.005],
        [0.15, 0.005, 0.055, 0.085],
        [0.15, 0.005, 0.05, -0.08],
      ]),
      drawn([
        [-0.05, 0.01, -0.015, -0.045],
        [-0.015, -0.045, 0.065, 0.07],
      ]),
    ];
    const m = new THREE.Mesh(G[tick ? 1 : 0], mk());
    m.position.set(q.x, q.y, q.z);
    if (q.flat !== undefined) {
      m.rotation.set(-Math.PI / 2, 0, q.flat);
      m.scale.setScalar(1.5);
    } else {
      m.rotation.y = q.yaw;
      if (!tick && q.flip < 0) m.scale.x = -1;
    }
    m.renderOrder = 1;
    scene.add(m);
    ambAt(R, q.x, q.y + (q.flat !== undefined ? 0.2 : 0), q.z, m.material.uniforms.uAmb.value, 1);
    return m;
  }
  function make(R) {
    const me = K[R.id],
      L = [];
    if (me && !me[2]) {
      const o = R.opens.find(o => o.id === me[0]);
      if (o) L.push(put(R, o));
    }
    if (me || R.camp)
      for (const o of R.opens) {
        if (!o.pass || o.full || (me && o.id === me[0])) continue;
        const N = o.a === R.id ? o.b : o.a;
        if (K[N]) L.push(put(R, o, 1));
      }
    live.set(R.id, L.filter(Boolean));
  }
  return {
    K,
    live,
    tick(dt) {
      if (P.alive && P.R !== last) {
        if (last) walk(last, P.R);
        last = P.R;
      }
      if (!P.alive) last = null;
      if ((t -= dt) > 0) return;
      t = 0.25;
      for (const id of [...live.keys()]) if (!loaded.has(id)) wipe(id);
      let n = 0;
      for (const L of loaded.values()) {
        const R = L.R;
        if (n > 2 || live.has(R.id) || !(K[R.id] || R.camp) || R.air || Math.hypot(R.x - P.x, R.z - P.z) > 45) continue;
        make(R);
        n++;
      }
      for (const [id, L] of live) {
        const R = W.room(id);
        if (loaded.has(id))
          for (const m of L)
            if (m.visible)
              ambAt(R, m.position.x, m.position.y + 0.05, m.position.z, m.material.uniforms.uAmb.value, 0.5);
      }
    },
    show(vis) {
      for (const [id, L] of live) for (const m of L) m.visible = vis.has(id);
    },
  };
}
