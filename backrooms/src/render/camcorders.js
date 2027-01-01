// Draws the camera in the hands of every friend who is looking through one.
import * as THREE from 'three';
import { mk, scene } from './renderer.js';
import { ambAt } from './lamps.js';
import * as shaders from './shaders.js';
import { shape } from '../bodies/camcorder.js';
import { amb6 } from '../live/streaming.js';
import { ents } from '../live/here.js';

const made = new Map(); // whose it is: the mesh
export function showCams(dt) {
  for (const e of ents) {
    const c = e.cam;
    if (!c || c.x === undefined) continue;
    let m = made.get(e);
    if (!m) {
      m = new THREE.Mesh(undefined, mk(shaders.doorVS, shaders.doorFS, { uAmb: { value: amb6() } }));
      m.frustumCulled = false;
      m.rotation.order = 'YXZ';
      scene.add(m);
      made.set(e, m);
    }
    // the light on it blinks, as they do
    m.geometry = shape(c.rec && c.t % 1 < 0.6, c.lamp);
    c.t = (c.t || 0) + dt;
    m.position.set(c.x, c.y, c.z);
    m.rotation.set(-c.pitch, c.yaw, 0);
    m.visible = e.m.visible && c.k > 0.15;
    ambAt(e.R, c.x, c.y, c.z, m.material.uniforms.uAmb.value, c.lit ? Math.min(1, dt * 6) : 1);
    c.lit = 1;
  }
  for (const [e, m] of made)
    if (!e.cam || !ents.includes(e)) {
      scene.remove(m);
      m.material.dispose();
      made.delete(e);
    }
}
