// What the mass looks like: one surface laid over all of its squares. Each place draws the part that is inside it, lit by its own lamps
import * as THREE from 'three';
import { massVS, massFS } from '../../render/shaders.js';
import { T } from '../../core/size.js';
import { uniforms } from '../../render/renderer.js';
const N = 3, // each square is this many across when it is drawn
  TEX = 512; // the blood on the floor: one dot for each square, and it starts again after this many
const patch = (() => {
  const p = [],
    ix = [];
  for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) p.push(i / N, j / N, 0);
  for (let j = 0; j < N; j++)
    for (let i = 0; i < N; i++) {
      const a = j * (N + 1) + i;
      ix.push(a, a + N + 1, a + 1, a + 1, a + N + 1, a + N + 2);
    }
  return { p: new THREE.Float32BufferAttribute(p, 3), ix };
})();
const bytes = new Uint8Array(TEX * TEX),
  blood = new THREE.DataTexture(bytes, TEX, TEX, THREE.RedFormat, THREE.UnsignedByteType);
blood.wrapS = blood.wrapT = THREE.RepeatWrapping;
blood.minFilter = blood.magFilter = THREE.LinearFilter;
blood.needsUpdate = true;
uniforms.uMt.value = blood;

export function makeSkin(X) {
  function grow(K, n) {
    const size = Math.max(64, Math.ceil(n * 1.5)),
      g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', patch.p);
    g.setIndex(patch.ix);
    K.at = {};
    for (const k of ['iX', 'iE', 'iY', 'iT']) {
      const a = (K.at[k] = new THREE.InstancedBufferAttribute(new Float32Array(size * 4), 4));
      a.setUsage(THREE.DynamicDrawUsage);
      g.setAttribute(k, a);
    }
    K.size = size;
    K.m.geometry?.dispose();
    K.m.geometry = g;
  }
  function begin(K, L) {
    const o = K.o,
      v4 = (a, b, c, d) => new THREE.Vector4(a, b, c, d);
    let pl = L.u.uW.value,
      n = L.u.uN.value,
      roof = L.u.uCeil.value.clone();
    if (o) {
      // a doorway: between its jambs, under its lintel, as deep as the wall
      const q = (x, z, s) => v4(x, z, s - (o.x * x + o.z * z), 1);
      pl = [q(o.ux, o.uz, o.hw), q(-o.ux, -o.uz, o.hw), q(-o.uz, o.ux, T + 0.02), q(o.uz, -o.ux, T + 0.02)];
      n = 4;
      while (pl.length < 8) pl.push(v4(0, 0, 0, 0));
      roof = v4(Math.min(o.yf + o.h, K.R.c0 + K.R.cx * o.x + K.R.cz * o.z), 0, 0, 0);
    }
    K.L = L;
    K.m = new THREE.Mesh(
      undefined,
      X.mk(
        massVS,
        massFS,
        { ...L.u, uPl: { value: pl }, uPn: { value: n }, uPc: { value: roof }, uPd: { value: o ? 0 : T - 0.01 } },
        { side: THREE.DoubleSide },
      ),
    );
    K.m.frustumCulled = false;
    K.size = 0;
    L.g.add(K.m);
  }
  function end(K) {
    if (K.m) {
      K.m.removeFromParent();
      K.m.material.dispose();
      K.m.geometry?.dispose();
    }
    K.m = K.L = null;
  }
  const some = [0, 0, 0];
  // the corner between two sides of a square, shared by everything that meets there
  function corner(c, a, b) {
    const p = c.nb[a],
      q = c.nb[b],
      r = (p && p.nb[b]) || (q && q.nb[a]) || (p === null && q === null ? null : undefined);
    let n = 1,
      e = c.e,
      y = c.y,
      t = c.top;
    for (const k of [p, q, r]) {
      if (k === null) continue; // a wall
      n++;
      e += k ? k.e : 0; // or somewhere it has not been
      y += (k || c).y;
      t += (k || c).top;
    }
    some[0] = e / n;
    some[1] = y / n;
    some[2] = t / n;
  }
  const ORDER = [
    [2, 3],
    [0, 3],
    [2, 1],
    [0, 1],
  ];
  return {
    end,
    draw(K) {
      const L = X.loaded.get(K.R.id);
      if (!L) return;
      if (K.L && K.L !== L) end(K);
      if (!K.deep || (!L.g.visible && K.m)) {
        if (K.m && !K.deep) K.m.visible = false;
        return;
      }
      const S = K.cells.filter(
        c =>
          c.e > 0.01 ||
          c.nb.some((n, k) => n && (n.e > 0.01 || n.nb[(k + 1) % 4]?.e > 0.01 || n.nb[(k + 3) % 4]?.e > 0.01)),
      );
      if (!S.length) {
        if (K.m) K.m.visible = false;
        return;
      }
      if (!K.m) begin(K, L);
      if (S.length > K.size) grow(K, S.length);
      const { iX, iE, iY, iT } = K.at;
      for (let i = 0; i < S.length; i++) {
        const c = S[i];
        // up against a wall it goes on into it, and the wall cuts it off
        iX.array.set(
          [
            c.x,
            c.z,
            (c.nb[0] === null ? 1 : 0) +
              (c.nb[1] === null ? 2 : 0) +
              (c.nb[2] === null ? 4 : 0) +
              (c.nb[3] === null ? 8 : 0),
            0,
          ],
          i * 4,
        );
        for (let k = 0; k < 4; k++) {
          corner(c, ORDER[k][0], ORDER[k][1]);
          iE.array[i * 4 + k] = some[0];
          iY.array[i * 4 + k] = some[1];
          iT.array[i * 4 + k] = some[2];
        }
      }
      for (const a of [iX, iE, iY, iT]) {
        a.clearUpdateRanges();
        a.addUpdateRange(0, S.length * 4);
        a.needsUpdate = true;
      }
      K.m.geometry.instanceCount = S.length;
      K.m.visible = true;
    },
    // the blood round it
    stain(cells) {
      bytes.fill(0);
      const put = (i, j, v) => {
        const k = (j & (TEX - 1)) * TEX + (i & (TEX - 1));
        if (bytes[k] < v) bytes[k] = v;
      };
      for (const c of cells) {
        if (c.s < 0.01) continue;
        const v = Math.min(255, c.s * 255) | 0;
        put(c.i, c.j, v);
        if (!c.nb[0]) put(c.i + 1, c.j, v);
        if (!c.nb[1]) put(c.i, c.j + 1, v);
        if (!c.nb[2]) put(c.i - 1, c.j, v);
        if (!c.nb[3]) put(c.i, c.j - 1, v);
      }
      blood.needsUpdate = true;
    },
  };
}
