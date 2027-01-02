// The screen, the camera and the values every shader shares.
import * as THREE from 'three';
import { rng } from '../core/rng.js';
import { SIGNS, NEON, CREW, SHOP, NAMES } from '../world/props.js';
import { game } from '../app/state.js';
import { clamp, query, save } from '../app/save.js';

// ---- renderer
export const renderer = new THREE.WebGLRenderer({
  antialias: false,
  powerPreference: 'high-performance',
  depth: false,
  stencil: false,
});
renderer.autoClear = false;
/* asking after every one whether it went well makes the whole game wait for the answer */ renderer.debug.checkShaderErrors =
  query.has('debug');
renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
renderer.toneMapping = THREE.NoToneMapping;
document.body.prepend(renderer.domElement);
export const scene = new THREE.Scene(),
  camera = new THREE.PerspectiveCamera(72, 1, 0.04, 260);
camera.rotation.order = 'YXZ';
scene.matrixWorldAutoUpdate = true;
export const uniforms = {
  uFp: { value: new THREE.Vector4(0, 0, 0, 0) },
  uFd: { value: new THREE.Vector3(0, 0, -1) },
  uFb: { value: 0 },
  uFc: { value: 0 },
  uFm: { value: new THREE.Matrix4() },
  uFz: { value: null },
  uMt: { value: null }, // where the mass has bled

  uFg: { value: 0 },
  uFh: { value: new THREE.Vector4() },
  uFt: { value: new THREE.Vector3(1, 1, 1) },
  uSh: { value: Array.from({ length: 4 }, () => new THREE.Vector4()) },
  uT: { value: 0 },
  uDk: { value: 0 },
  uHz: { value: new THREE.Vector3() },
  uNoise: { value: null },
  uSign: { value: null },
  uQp: { value: Array.from({ length: 3 }, () => new THREE.Vector4()) },
  uQd: { value: Array.from({ length: 3 }, () => new THREE.Vector4(0, 0, -1, 0)) },
};
{
  const n = 256,
    d = new Uint8Array(n * n * 4),
    f = rng(1234);
  for (let i = 0; i < d.length; i++) d[i] = f() * 255;
  const g = (x, y, m) => {
    const i = Math.floor(x),
      j = Math.floor(y),
      u = x - i,
      v = y - j,
      a = u * u * (3 - 2 * u),
      b = v * v * (3 - 2 * v),
      q = (p, r) => d[((((r % m) + m) % m) * n + (((p % m) + m) % m)) * 4];
    return (q(i, j) * (1 - a) + q(i + 1, j) * a) * (1 - b) + (q(i, j + 1) * (1 - a) + q(i + 1, j + 1) * a) * b;
  };
  {
    const o = new Uint8Array(n * n);
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++)
        o[y * n + x] =
          g(x / 8, y / 8, 32) * 0.5 +
          g(x / 4, y / 4, 64) * 0.25 +
          g(x / 2, y / 2, 128) * 0.16 +
          d[(y * n + x) * 4] * 0.09;
    for (let i = 0; i < o.length; i++) d[i * 4 + 2] = o[i];
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++)
        d[(y * n + x) * 4 + 3] = d[(((y + 17) % n) * n + ((x + 37) % n)) * 4 + 1]; /* n3: the next layer up */
  }
  const t = new THREE.DataTexture(d, n, n);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 1;
  t.needsUpdate = true;
  uniforms.uNoise.value = t;
}
{
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 6144;
  const g = c.getContext('2d');
  g.fillStyle = '#000';
  g.fillRect(0, 0, 1024, 6144);
  g.fillStyle = '#fff';
  g.textBaseline = 'middle';
  SIGNS.forEach((s, i) => {
    g.font = '500 74px "Helvetica Neue",Helvetica,Arial,sans-serif';
    g.fillText(s, 60, i * 128 + 66, 900);
  });
  g.textAlign = 'center';
  NEON.forEach((s, i) => {
    const y = (16 + i) * 128 + 64;
    g.save();
    g.beginPath();
    g.rect(0, y - 64, 1024, 128);
    g.clip();
    g.font = 'italic 400 84px "Snell Roundhand","Segoe Script","Brush Script MT",cursive';
    g.shadowColor = '#fff';
    g.shadowBlur = 26;
    g.fillStyle = '#777';
    g.fillText(s, 512, y, 880);
    g.shadowBlur = 0;
    g.fillStyle = '#fff';
    g.fillText(s, 512, y, 880);
    g.restore();
  });
  CREW.forEach((s, i) => {
    g.font = '700 92px "Helvetica Neue",Helvetica,Arial,sans-serif';
    g.fillText(s, 512, (20 + i) * 128 + 68, 920);
  });
  NAMES.forEach((s, i) => {
    g.font = [
      '700 90px "Helvetica Neue",Helvetica,Arial,sans-serif',
      'italic 700 96px Georgia,"Times New Roman",serif',
      '400 96px Georgia,"Times New Roman",serif',
      '700 90px "Trebuchet MS",Verdana,sans-serif',
    ][(i * 7) % 4];
    g.fillText(s, 512, (32 + i) * 128 + 68, 950);
  });
  SHOP.forEach((s, i) => {
    g.font = '700 88px "Helvetica Neue",Helvetica,Arial,sans-serif';
    g.fillText(s, 512, (24 + i) * 128 + 68, 950);
  });
  const t = new THREE.CanvasTexture(c);
  t.format = THREE.RedFormat;
  /* only ever black and white, so a quarter of the memory */ t.anisotropy = 8;
  uniforms.uSign.value = t;
}
export const mk = (vs, fs, u = {}, o = {}) =>
  new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader: vs,
    fragmentShader: fs,
    uniforms: { ...uniforms, ...u },
    ...o,
  });
game.bloom = [];
game.scale = clamp(save.q || 1, 0.4, 1);
