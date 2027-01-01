// Dust in the torch beam, and eyes that catch the light.
import * as THREE from 'three';
import * as shaders from './shaders.js';
import { game } from '../app/state.js';
import { clamp } from '../app/save.js';
import { mk, scene, uniforms } from './renderer.js';
import { viewfinder } from './frame.js';
import { EC, EK, ER, EYES, beam, eyesOf } from '../creatures/senses.js';
import { ents, torch } from '../live/here.js';
import { centi } from '../app/kit.js';

export const moteM = new THREE.Points(
  new THREE.BufferGeometry().setAttribute(
    'position',
    new THREE.BufferAttribute(
      Float32Array.from({ length: 900 * 3 }, () => Math.random()),
      3,
    ),
  ),
  mk(
    shaders.moteVS,
    shaders.moteFS,
    { uPx: { value: 720 } },
    { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending },
  ),
);
moteM.frustumCulled = false;
moteM.renderOrder = 4;
scene.add(moteM);
export const ES = { 2: 2, 3: 2, 5: 1, 7: 3, 8: 3, 9: 3, 13: 3 },
  EN = 48,
  eyeP = new Float32Array(EN * 3),
  eyeE = new Float32Array(EN * 4),
  eyeC = new Float32Array(EN * 3),
  eyeG = new THREE.BufferGeometry();
eyeG.setAttribute('position', new THREE.BufferAttribute(eyeP, 3));
eyeG.setAttribute('aE', new THREE.BufferAttribute(eyeE, 4));
eyeG.setAttribute('aC', new THREE.BufferAttribute(eyeC, 3));
const eyeM = new THREE.Points(
  eyeG,
  mk(
    shaders.eyeVS,
    shaders.eyeFS,
    { uPx: { value: 720 } },
    { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending },
  ),
);
eyeM.frustumCulled = false;
eyeM.renderOrder = 5;
scene.add(eyeM);
export function tickEyes(dt) {
  // light goes in and comes straight back to whoever is holding it
  let i = 0;
  eyeM.material.uniforms.uPx.value = game.rt.height * viewfinder.z;
  const o = uniforms.uFp.value;
  for (const e of ents) {
    e.bl = (e.bl ?? 3) - dt;
    if (e.bl < -0.13) e.bl = 1.5 + Math.random() * 7;
    if (!e.m.visible || torch.k < 0.02 || e.bl < 0 || e.rig.face > 0.5) continue;
    const m = e.rig.m,
      B = e.rig.S.B[EYES[e.kind][0]],
      hd = [B.b[0] - B.a[0], B.b[1] - B.a[1], B.b[2] - B.a[2]];
    if (e.up) {
      hd[1] = 0;
      hd[2] = 1;
    }
    const l = Math.hypot(...hd);
    for (const y of eyesOf(e.kind)) {
      if (i >= EN) break;
      const b = (y.b ?? EYES[e.kind][0]) * 16,
        [a, c, d] = y.p,
        v = [0, 1, 2].map(k => y.n[k] * 0.35 + (hd[k] / l) * 0.65),
        x = m[b] * a + m[b + 4] * c + m[b + 8] * d + m[b + 12],
        Y = m[b + 1] * a + m[b + 5] * c + m[b + 9] * d + m[b + 13],
        z = m[b + 2] * a + m[b + 6] * c + m[b + 10] * d + m[b + 14],
        vx = m[b] * v[0] + m[b + 4] * v[1] + m[b + 8] * v[2],
        vy = m[b + 1] * v[0] + m[b + 5] * v[1] + m[b + 9] * v[2],
        vz = m[b + 2] * v[0] + m[b + 6] * v[1] + m[b + 10] * v[2],
        dx = o.x - x,
        dy = o.y - Y,
        dz = o.z - z,
        D = Math.hypot(dx, dy, dz),
        f = clamp(((vx * dx + vy * dy + vz * dz) / D / Math.hypot(vx, vy, vz) + 0.02) / 0.4, 0, 1),
        s = (beam(x, Y, z) * f * torch.k * EK[e.kind] * 9) / (1 + D * 0.05);
      if (s < 0.01) continue;
      eyeP.set([x, Y, z], i * 3);
      eyeE.set([ER[e.kind], s, ES[e.kind] || 0, 0], i * 4);
      eyeC.set(EC[e.kind], i * 3);
      i++;
    }
  }
  if (torch.k > 0.02)
    for (const q of centi.glints()) {
      const dx = o.x - q[0],
        dy = o.y - q[1],
        dz = o.z - q[2],
        D = Math.hypot(dx, dy, dz) || 1,
        f = clamp(((q[3] * dx + q[4] * dy + q[5] * dz) / D - 0.25) / 0.5, 0, 1),
        s = (beam(q[0], q[1], q[2]) * f * torch.k * 4) / (1 + D * 0.05);
      if (i >= EN || s < 0.01) continue;
      eyeP.set([q[0], q[1], q[2]], i * 3);
      eyeE.set([0.011, s, 3, 0], i * 4);
      eyeC.set([0.7, 0.86, 1], i * 3);
      i++;
    }
  eyeG.setDrawRange(0, i);
  eyeM.visible = i > 0;
  if (i) for (const k of ['position', 'aE', 'aC']) eyeG.attributes[k].needsUpdate = true;
}
