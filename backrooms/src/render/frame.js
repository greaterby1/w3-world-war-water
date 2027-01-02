// One picture: torch shadows, bloom, shading in corners, the final grade.
import { Meter } from '../core/meter.js';
import * as THREE from 'three';
import * as shaders from './shaders.js';
import { game } from '../app/state.js';
import { TOUCH, save } from '../app/save.js';
import { camera, mk, renderer, scene, uniforms } from './renderer.js';
import { bodies, loaded, torch } from '../live/here.js';
import { note } from '../app/log.js';

const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
quad.frustumCulled = false;
const qs = new THREE.Scene();
qs.add(quad);
const qc = new THREE.Camera();
const mCalm = mk(
  shaders.quadVS,
  shaders.calmFS,
  { t: { value: null }, px: { value: new THREE.Vector2() } },
  { depthTest: false, depthWrite: false },
);
export const mDown = mk(
    shaders.quadVS,
    shaders.downFS,
    { t: { value: null }, px: { value: new THREE.Vector2() }, th: { value: 0 } },
    { depthTest: false, depthWrite: false },
  ),
  mUp = mk(
    shaders.quadVS,
    shaders.upFS,
    { t: { value: null }, b: { value: null }, px: { value: new THREE.Vector2() } },
    { depthTest: false, depthWrite: false },
  ),
  mAO = mk(
    shaders.quadVS,
    shaders.aoFS,
    {
      d: { value: null },
      uPr: { value: new THREE.Vector4() },
      uCw: { value: camera.matrixWorld },
      px: { value: new THREE.Vector2() },
    },
    { depthTest: false, depthWrite: false },
  ),
  mFin = mk(
    shaders.quadVS,
    shaders.finalFS,
    {
      ao: { value: null },
      aopx: { value: new THREE.Vector2() },
      t: { value: null },
      b: { value: null },
      b0: { value: null },
      uExp: { value: 1 },
      uTear: { value: 0 },
      uHurt: { value: 0 },
      uStain: { value: 0 },
      uFade: { value: 0 },
      uAsp: { value: 1 },
      uGrab: { value: 0 },
      uSk: { value: new THREE.Vector4() },
      uSkA: { value: new THREE.Vector4() },
      uDz: { value: new THREE.Vector3() },
      uCv: { value: new THREE.Vector4(0, 0, 1, 0) },
      uAA: { value: new THREE.Vector2() },
    },
    { depthTest: false, depthWrite: false },
  );
export const viewfinder = {
  up: false,
  k: 0,
  z: 1,
  zt: 1,
  v: 0,
  soft: 0,
  hunt: 9,
  off: 0,
  from: 1,
  shot: 0,
  film: null,
  seen: {},
  n: 0,
};
// z: how far it is zoomed, zt: how far it means to be, v: how fast the motor is going. soft: how far out of focus, hunt: seconds since it began to look for it
export const fovNow = () => {
  const f = innerWidth < innerHeight ? Math.min(90, save.fov + 20) : save.fov;
  return (Math.atan(Math.tan((f * Math.PI) / 360) / viewfinder.z) * 360) / Math.PI;
};
const MAXPX = TOUCH ? 1.1e6 : 1.7e6;
let sizeT = 0; // a big screen is drawn at this many dots at most: past it, memory and heat go up and nothing looks better
export const meter = new Meter(renderer);

export function size() {
  const w = innerWidth,
    h = innerHeight,
    pr =
      Math.min(devicePixelRatio || 1, TOUCH ? 1.25 : 1.5) *
      Math.min(1, Math.sqrt(MAXPX / (w * h * Math.min(devicePixelRatio || 1, TOUCH ? 1.25 : 1.5) ** 2))) *
      game.scale,
    pw = Math.max(2, (w * pr) | 0),
    ph = Math.max(2, (h * pr) | 0);
  renderer.setPixelRatio(1);
  renderer.setSize(pw, ph, false);
  meter.resized();
  camera.aspect = w / h;
  camera.fov = fovNow();
  camera.updateProjectionMatrix();
  game.rt?.dispose();
  game.bloom.forEach(b => b.forEach(t => t && t.dispose()));
  const o = { type: THREE.HalfFloatType, depthBuffer: false };
  game.rt = new THREE.WebGLRenderTarget(pw, ph, {
    type: THREE.HalfFloatType,
    samples: game.scale < 0.8 ? 0 : 2,
    depthBuffer: true,
    depthTexture: new THREE.DepthTexture(pw, ph, THREE.UnsignedIntType),
  });
  game.aoT?.dispose();
  game.aoT = new THREE.WebGLRenderTarget(Math.max(2, (pw * 0.4) | 0), Math.max(2, (ph * 0.4) | 0), {
    type: THREE.HalfFloatType,
    depthBuffer: false,
  });
  game.aoS?.dispose();
  game.aoS = game.aoT.clone();
  game.bloom = [];
  for (let i = 1; i < 6; i++)
    game.bloom.push([
      new THREE.WebGLRenderTarget(Math.max(2, pw >> i), Math.max(2, ph >> i), o),
      i > 1 && new THREE.WebGLRenderTarget(Math.max(2, pw >> i), Math.max(2, ph >> i), o),
    ]);
  mFin.uniforms.uAsp.value = w / h;
  /* the card smooths edges a little, the last pass does the rest: together that is cheaper than the card doing all of it */ mFin.uniforms.uAA.value.set(
    1 / pw,
    1 / ph,
  );
}
addEventListener('resize', () => {
  clearTimeout(sizeT);
  sizeT = setTimeout(size, 120);
});
size();
// What the flashlight can't reach: the same rooms drawn once more from where your hand is, depth only
// Some graphics cards hand back a depth picture that is wrong, and then the flashlight thinks everything is in shadow. So the first few are checked against a ray, and if they do not agree it does without
let castOk = 0,
  castBad = 0,
  castT = 0,
  proofM = null;
const rt1 = new THREE.WebGLRenderTarget(1, 1),
  px1 = new Uint8Array(4);
function proof() {
  castT = performance.now();
  proofM ||= (() => {
    const s = new THREE.Scene(),
      m = new THREE.Mesh(
        new THREE.PlaneGeometry(2, 2),
        new THREE.ShaderMaterial({
          glslVersion: THREE.GLSL3,
          uniforms: { uFz: uniforms.uFz },
          depthTest: false,
          depthWrite: false,
          vertexShader: 'void main(){gl_Position=vec4(position.xy,0.,1.);}',
          fragmentShader:
            'precision highp float;precision highp sampler2D;uniform sampler2D uFz;out vec4 o;void main(){float z=textureLod(uFz,vec2(.5),0.).r*2.-1.;o=vec4(4.8/(30.08-z*29.92)/30.);}',
        }),
      );
    m.frustumCulled = false;
    s.add(m);
    return s;
  })();
  renderer.setRenderTarget(rt1);
  renderer.render(proofM, camF);
  renderer.readRenderTargetPixels(rt1, 0, 0, 1, 1, px1);
  const d = (px1[0] / 255) * 30,
    t = Math.min(torch.t, 30);
  if (t < 1) return;
  if (d < t * 0.35 - 0.15) {
    if (++castBad > 3) {
      uniforms.uFg.value = 0;
      note('no torch shadows');
    }
  } else castOk++;
}
export const stare = { y: 0, p: 0, t: 0 };
export const mDepth = mk(shaders.depthVS, shaders.depthFS, {}, { side: THREE.DoubleSide, colorWrite: false });
camera.layers.enable(1);
const SZ = TOUCH ? 512 : 768;
export const rtF = new THREE.WebGLRenderTarget(SZ, SZ, {
    depthBuffer: true,
    depthTexture: new THREE.DepthTexture(SZ, SZ, THREE.UnsignedIntType),
  }),
  mCast = mk(shaders.castVS, shaders.castFS),
  mCastI = mk(shaders.castIVS, shaders.castFS);
const camF = new THREE.PerspectiveCamera(60, 1, 0.08, 30);
uniforms.uFz.value = rtF.depthTexture;
renderer.setRenderTarget(rtF);
renderer.clear();
renderer.setRenderTarget(null);
export function castTorch() {
  if (!torch.k || uniforms.uFg.value < 0) return;
  if (game.scale < (torch.flat ? 0.62 : 0.45)) {
    torch.flat = 1;
    uniforms.uFg.value = 0;
    return;
  }
  torch.flat = 0;
  /* and not to and fro as the picture gets finer and coarser */ const p = uniforms.uFp.value,
    d = uniforms.uFd.value;
  {
    const v = torch.big ? 104 : 60;
    if (camF.fov !== v) {
      camF.fov = v;
      camF.updateProjectionMatrix();
    }
  }
  camF.position.set(p.x, p.y, p.z);
  camF.lookAt(p.x + d.x, p.y + d.y, p.z + d.z);
  camF.updateMatrixWorld();
  uniforms.uFm.value.multiplyMatrices(camF.projectionMatrix, camF.matrixWorldInverse);
  uniforms.uFz.value = null;
  const put = [],
    fine = [];
  for (const m of scene.children) {
    if (!m.visible || !m.material) continue;
    put.push(m, m.material);
    const e = m.userData.e;
    if (e && bodies[e.kind]?.far && m.geometry !== bodies[e.kind].far && m.geometry !== bodies[e.kind].tiny) {
      fine.push(m, m.geometry);
      m.geometry = bodies[e.kind].far;
    }
    /* nobody counts the fingers on a shadow */ const clear = Array.isArray(m.material)
      ? m.material[0].transparent
      : m.material.transparent;
    if (e)
      m.material = m.userData.cast ||= Array.isArray(m.material)
        ? m.material.map(() => mk(shaders.fleshVS, shaders.castFS, e.u))
        : mk(shaders.fleshVS, shaders.castFS, e.u);
    else if (clear || m.isPoints || m.material.blending === THREE.AdditiveBlending) m.visible = false;
    else m.material = m.isInstancedMesh ? mCastI : mCast;
  }
  for (const L of loaded.values())
    if (L.g.visible)
      for (const m of L.g.children) {
        if (m.material === mDepth) continue;
        put.push(m, m.material);
        if (m.material.transparent) m.visible = false;
        else m.material = mDepth;
      } // only how far away they are
  renderer.setRenderTarget(rtF);
  renderer.clear();
  renderer.render(scene, camF);
  for (let i = 0; i < put.length; i += 2) {
    put[i].material = put[i + 1];
    put[i].visible = true;
  }
  for (let i = 0; i < fine.length; i += 2) fine[i].geometry = fine[i + 1];
  uniforms.uFz.value = rtF.depthTexture;
  uniforms.uFg.value = castBad > 3 ? 0 : 1;
  if (castBad < 4 && castOk < 3 && torch.t && performance.now() - castT > 700) proof();
}
const pass = (m, to) => {
  quad.material = m;
  renderer.setRenderTarget(to);
  renderer.render(qs, qc);
};
export function present() {
  {
    const u = mAO.uniforms,
      n = camera.near,
      f = camera.far,
      t = Math.tan((camera.fov * Math.PI) / 360);
    u.d.value = game.rt.depthTexture;
    u.uPr.value.set(t * camera.aspect, t, -(f + n) / (f - n), (-2 * f * n) / (f - n));
    u.px.value.set(1 / game.aoT.width, 1 / game.aoT.height);
    pass(mAO, game.aoT);
    mCalm.uniforms.t.value = game.aoT.texture;
    mCalm.uniforms.px.value.copy(u.px.value);
    pass(mCalm, game.aoS);
    mFin.uniforms.ao.value = game.aoS.texture;
    mFin.uniforms.aopx.value.copy(u.px.value);
  }
  let s = game.rt.texture;
  game.bloom.forEach((b, i) => {
    mDown.uniforms.t.value = s;
    mDown.uniforms.px.value.set(0.5 / b[0].width, 0.5 / b[0].height);
    mDown.uniforms.th.value = i ? 0 : 0.9;
    pass(mDown, b[0]);
    s = b[0].texture;
  });
  for (let i = game.bloom.length - 2; i > 0; i--) {
    mUp.uniforms.t.value = s;
    mUp.uniforms.b.value = game.bloom[i][0].texture;
    mUp.uniforms.px.value.set(1 / game.bloom[i + 1][0].width, 1 / game.bloom[i + 1][0].height);
    pass(mUp, game.bloom[i][1]);
    s = game.bloom[i][1].texture;
  }
  mFin.uniforms.t.value = game.rt.texture;
  mFin.uniforms.b.value = s;
  mFin.uniforms.b0.value = game.bloom[0][0].texture;
  pass(mFin, null);
}
