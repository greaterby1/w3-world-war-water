// The torch, and who can see or hear whom.
import { EYES0 } from '../bodies/screamer.js';
import { trace, hit } from '../light/trace.js';
import { M } from '../world/props.js';
import * as sound from '../sound/audio.js';
import { game } from '../app/state.js';
import { $, clamp, save, world } from '../app/save.js';
import { camera, uniforms } from '../render/renderer.js';
import { bodies, lerp, loaded } from '../live/streaming.js';
import { player } from '../player/player.js';
import { DR, hear, lookup } from '../live/distances.js';
import { lampsAt } from '../render/lamps.js';
import { los } from '../render/visibility.js';
import { V, net } from '../game.js';

// ---- inhabitants
export const ents = [],
  spent = new Set();

// ---- the flashlight, and who can see what by it
export const torch = { on: false, yaw: 0, pitch: 0, k: 0, d: 5 };
export function flash() {
  if (!player.alive || (player.hid && !torch.on)) return;
  torch.on = !torch.on;
  if (torch.on) torch.big = 0;
  sound.click(torch.on);
  $('lamp').classList.toggle('on', torch.on);
}
function bounce(c, v, dt) {
  // where the beam lands, and what colour that is, averaged across the beam so a door frame going by is not a jump. Nothing here is carried over from the last frame
  const a = (torch.col ||= [0, 0, 0]),
    l = Math.hypot(v.x, v.z) || 1,
    sx = -v.z / l,
    sz = v.x / l;
  let d = 0,
    n = 0;
  a[0] = a[1] = a[2] = 0;
  for (let i = 0; i < 19; i++) {
    const f = i ? (i < 7 ? 0.09 : 0.19) : 0,
      u = Math.cos(i * 1.0472 * (i < 7 ? 1 : 0.5)) * f,
      w = Math.sin(i * 1.0472 * (i < 7 ? 1 : 0.5)) * f;
    let x = v.x + sx * u,
      y = v.y + w,
      z = v.z + sz * u;
    const m = Math.hypot(x, y, z);
    trace(world, player.R, c.x, c.y, c.z, x / m, y / m, z / m, 40, DR);
    if (!i) torch.t = hit.t;
    const R = hit.R || player.R,
      q = (hit.s === 0 ? R.fc : hit.s === 2 ? R.wall : null) || [0.6, 0.6, 0.58],
      g = i ? (i < 7 ? 1 : 0.7) : 1.6;
    n += g;
    d += g / Math.max(0.3, Math.min(40, hit.t));
    a[0] += q[0] * g;
    a[1] += q[1] * g;
    a[2] += q[2] * g;
  }
  a[0] /= n;
  a[1] /= n;
  a[2] /= n;
  d = n / d;
  torch.d =
    torch.k > 0.5 && torch.d ? torch.d * Math.exp(clamp(Math.log(d / torch.d), -4, 4) * Math.min(1, dt * 9)) : d;
} // where it is never lags. Only how far off it is comes in over a few frames
export function tickTorch(dt) {
  // held low and to the right, and pointed exactly where you look
  torch.yaw = V.yaw;
  torch.pitch = V.pitch;
  torch.k += ((torch.on ? 1 : 0) - torch.k) * Math.min(1, dt * 30);
  if (torch.k < 0.01) torch.k = 0;
  const sw =
      Math.sin((player.bob + (player.foot ? 1 : 0)) * Math.PI) * 0.004 * save.sway * Math.min(1, player.lean || 0),
    y = torch.yaw + sw + Math.sin(uniforms.uT.value * 0.9) * 0.0015,
    p = torch.pitch - 0.012 + Math.abs(sw) * 0.7,
    r = player.crouch * 0.06;
  uniforms.uFd.value.set(-Math.sin(y) * Math.cos(p), Math.sin(p), -Math.cos(y) * Math.cos(p));
  const c = camera.position;
  uniforms.uFp.value.set(
    c.x + Math.cos(V.yaw) * 0.17 - Math.sin(V.yaw) * 0.1,
    c.y - 0.2 + r,
    c.z - Math.sin(V.yaw) * 0.17 - Math.cos(V.yaw) * 0.1,
    torch.k * (torch.big ? 0.85 : 1),
  );
  uniforms.uFc.value = torch.big ? 1 : 0;
  if (torch.k) {
    const v = uniforms.uFd.value;
    bounce(c, v, dt);
  }
  if (torch.k) {
    uniforms.uFg.value = Math.max(0, uniforms.uFg.value);
    const q = uniforms.uFp.value,
      v = uniforms.uFd.value,
      h = uniforms.uFh.value,
      a = torch.col,
      k = uniforms.uFt.value.lit ? Math.min(1, dt * 9) : 1,
      e = Math.max(0.1, torch.d - 0.25);
    h.set(q.x + v.x * e, q.y + v.y * e, q.z + v.z * e, 0.19);
    const t = uniforms.uFt.value;
    t.x += (a[0] - t.x) * k;
    t.y += (a[1] * 0.95 - t.y) * k;
    t.z += (a[2] * 0.84 - t.z) * k;
    t.lit = 1;
  } else uniforms.uFt.value.lit = 0;
  uniforms.uFb.value = 0.045 / (1 + torch.d * torch.d * 0.12);
  if (!torch.k) uniforms.uFh.value.w = 0;
}
export const beam = (x, y, z) => {
  if (torch.k < 0.5) return 0;
  if (net.own) {
    const dx = x - player.x,
      dy = y - player.y - player.eye + 0.2,
      dz = z - player.z,
      d = Math.hypot(dx, dy, dz) || 1,
      c = Math.cos(player.pitch);
    return (
      clamp(
        ((-dx * Math.sin(player.yaw) * c + dy * Math.sin(player.pitch) - dz * Math.cos(player.yaw) * c) / d - 0.9) /
          0.06,
        0,
        1,
      ) * clamp((30 - d) / 10, 0, 1)
    );
  }
  const o = uniforms.uFp.value,
    v = uniforms.uFd.value,
    dx = x - o.x,
    dy = y - o.y,
    dz = z - o.z,
    d = Math.hypot(dx, dy, dz) || 1;
  return clamp(((dx * v.x + dy * v.y + dz * v.z) / d - 0.9) / 0.06, 0, 1) * clamp((30 - d) / 10, 0, 1);
};
const f4 = [0, 0, 0];
export function glow(R, x, z) {
  const L = loaded.get(R.id);
  if (!L) return 0.5;
  if (L.out > uniforms.uT.value) return 0;
  /* gone dark, and not coming back for a while */ lookup(
    L,
    0,
    clamp((x - R.x0) / (R.x1 - R.x0), 0, 1),
    clamp((z - R.z0) / (R.z1 - R.z0), 0, 1),
    f4,
  );
  return clamp((f4[1] * lampsAt(L, x, z, 1, 1) - 0.03) / 0.13, 0, 1);
} // 0 in the dark, 1 under a working light
export let gV = 1;
export function sight(e) {
  // how far off this one could make you out right now
  if (e.kind === 6) return player.under && player.still > 0.4 ? 3.5 : 26; // the dark is no trouble to a smiler
  if (game.gT !== uniforms.uT.value) {
    game.gT = uniforms.uT.value;
    gV = glow(player.R, player.x, player.z);
  }
  let s = lerp(2.3, 40, gV * gV * (3 - 2 * gV));
  if (gV < 0.6) s *= (player.crouch > 0.5 ? 0.7 : 1) * (player.still > 0.4 ? 0.7 : 1);
  if (player.under) s = Math.min(s, player.still > 0.4 ? 3.5 : 8);
  if (torch.k > 0.5) s = 40;
  /* a light in your hand lights you up as well */ return s;
}
export const noise = () => Math.max((player.loud || 0) * 17, noise0()),
  noise0 = () =>
    (player.thump > 0
      ? 7
      : player.still > 0.1
        ? 0
        : player.run && player.crouch < 0.4
          ? 12
          : player.crouch > 0.5
            ? 1.3
            : 4.2) * (player.R.fm === M.carpet || player.R.fm === 21 ? 0.65 : 1); // darkness doesn't help if they can hear you
const ear = a => a.d * (1 + 0.35 * Math.max(0, (a.hops || 0) - 0.4)); // a shut door eats most of a footstep
export const VIEW = Math.cos(Math.PI / 3); // 120 degrees across, and nothing outside it. What is behind them they have to hear
export const facing = e => {
  if (e.on || e.climb) return true;
  const x = player.x - e.x,
    z = player.z - e.z;
  return x * Math.sin(e.rig.yaw) + z * Math.cos(e.rig.yaw) >= VIEW * Math.hypot(x, z);
};
export const eyeing = (e, d) =>
  player.alive &&
  facing(e) &&
  d < sight(e) &&
  (e.R === player.R ||
    los(
      e.R,
      e.x + e.rig.N[0] * 0.4,
      e.y + 0.9,
      e.z + e.rig.N[2] * 0.4,
      player.x,
      player.y + player.eye * 0.8,
      player.z,
    ));
export const listen = (e, a) => ear(net.own ? net.hop(e, e.x, e.z) : a);
export function senses(e, ears = 1) {
  // does it know where you are?
  if (!player.alive) return false;
  const d = Math.hypot(e.x - player.x, e.z - player.z, e.y - player.y);
  if (e.bored > 0) return eyeing(e, d);
  if (d < (player.under && player.still > 0.4 ? 0.7 : 1.1)) return true;
  if (
    facing(e) &&
    d < sight(e) &&
    (e.R === player.R ||
      los(
        e.R,
        e.x + e.rig.N[0] * 0.4,
        e.y + (e.rig.flip ? -0.5 : 0.9 * e.rig.N[1]),
        e.z + e.rig.N[2] * 0.4,
        player.x,
        player.y + player.eye * 0.8,
        player.z,
      ))
  )
    return true;
  const n = noise() * ears;
  return n > 0 && d < n && (net.own ? listen(e) : ear(hear(e.x, e.y + 0.8, e.z, e.R))) < n;
}
export const EYES = [
    EYES0,
    [2] /* nothing in there to shine */,
    [3, [0.043, 2.085, 0.655], [-0.043, 2.085, 0.655]],
    [2, [0.03, 1.529, 0.362], [-0.03, 1.529, 0.362]],
    [2],
    [3, [0.038, 0.923, 0.765], [-0.038, 0.923, 0.765]],
    [2],
    [2, [0.029, 1.727, 0.19], [-0.029, 1.727, 0.19]],
    [2, [0.034, 1.521, 0.2], [-0.034, 1.521, 0.2]],
    [2, [0.03, 1.675, 0.24], [-0.03, 1.675, 0.24]],
    [2],
    [2],
    [2],
    [2, [0.032, 1.703, 0.1], [-0.032, 1.703, 0.1]],
  ],
  EC = [
    [1, 0.84, 0.16],
    [0.55, 0.68, 0.85],
    [0.72, 1, 0.62],
    [1, 0.84, 0.5],
    [0, 0, 0],
    [0.55, 1, 0.3],
    [0, 0, 0],
    [1, 0.1, 0.06],
    [1, 0.1, 0.06],
    [1, 0.1, 0.06],
    0,
    0,
    0,
    [1, 0.1, 0.06],
  ],
  ER = [0.0135, 0.012, 0.0135, 0.012, 0.01, 0.011, 0.01, 0.0085, 0.0085, 0.0085, 0, 0, 0, 0.0085],
  EK = [1, 0.45, 1.25, 0.85, 0, 1.2, 0, 0.8, 0.8, 0.8, 0, 0, 0, 0.7],
  eyeAt = [];
export function eyesOf(k) {
  // seat each eye on the skin, wherever the skin turned out to be
  if (eyeAt[k]) return eyeAt[k];
  const p = bodies[k].attributes.position.array,
    n = bodies[k].attributes.normal.array;
  return (eyeAt[k] = EYES[k].slice(1).map(q => {
    let b = 9,
      i = 0;
    for (let j = 0; j < p.length; j += 3) {
      const d = (p[j] - q[0]) ** 2 + (p[j + 1] - q[1]) ** 2 + (p[j + 2] - q[2]) ** 2;
      if (d < b) {
        b = d;
        i = j;
      }
    }
    return { b: q[3], p: [p[i], p[i + 1], p[i + 2]], n: [n[i], n[i + 1], n[i + 2]] };
  }));
}
