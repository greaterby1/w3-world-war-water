// Blood on the floor: one pool of marks, the oldest used again first.
import * as THREE from 'three';
import * as shaders from '../render/shaders.js';
import { mk, scene, uniforms } from '../render/renderer.js';
import { loaded } from './here.js';
import { lookup } from './distances.js';
import { f3 } from '../render/lamps.js';

export const TN = 700;

export const trail = { i: 0, a: new Float32Array(TN * 4), b: new Float32Array(TN * 4), R: [] };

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
