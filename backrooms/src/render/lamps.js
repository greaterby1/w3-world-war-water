// Lamps failing around things that disturb them, and how bright a spot is.
import { floorY } from '../world/gen/measure.js';
import { trace } from '../light/trace.js';
import * as sound from '../sound/audio.js';
import { REACHER, SMILER } from '../creatures/kinds.js';
import { DARK, FLICK } from '../bodies/reach-shape.js';
import { clamp, world } from '../app/save.js';
import { leaks, loaded, ents } from '../live/here.js';
import { DR, hear, lookup, seen } from '../live/distances.js';
import { reachOne } from '../app/kit.js';
import { note } from '../app/log.js';

// ---- lamps failing one at a time around things that disturb them
export function lampsAt(L, x, z, up, steady) {
  // the shader's sum, for creatures. steady: ignore the flicker, count only lamps that are really out
  if (!L.fk) return 1;
  let a = 0,
    b = 0;
  for (let i = 0; i < L.lamp.length; i++) {
    const p = L.u.uLi.value[i],
      q = L.lamp[i],
      h = L.R.c0 + L.R.cx * p.x + L.R.cz * p.y - floorY(L.R, x, z) - up,
      m = h * h + 0.6,
      w = (p.w * m) / (m + (p.x - x) ** 2 + (p.y - z) ** 2) ** 2;
    a += w * (steady ? (q.off > 0 ? 0 : 1) : q.g);
    b += w;
  }
  return 0.05 + (0.95 * a) / Math.max(b, 1e-6);
}
const HEX = { 15: [1, FLICK], 12: [0.55, 6], 6: [1, 10], 2: [0.4, 7], 1: [0.3, 5] }; // who does it: how strongly, how far
export function haunt(dt) {
  const src = ents.filter(e => HEX[e.kind] && !e.dead),
    big = reachOne.light();
  if (big) src.push(big);
  for (const L of loaded.values()) {
    if (!src.length && !L.fk) continue;
    const R = L.R,
      n = L.u.uNL.value;
    if (!n) continue;
    const nr = src.filter(e => {
      const r = HEX[e.kind][1];
      return (
        Math.abs(e.y - floorY(R, clamp(e.x, R.x0, R.x1), clamp(e.z, R.z0, R.z1))) < (e.kind === REACHER ? 9 : 3) &&
        e.x > R.x0 - r &&
        e.x < R.x1 + r &&
        e.z > R.z0 - r &&
        e.z < R.z1 + r
      );
    });
    if (!nr.length && !L.fk) continue;
    L.lamp ||= Array.from({ length: n }, () => ({ g: 1, to: 1, t: 0, off: 0 }));
    L.fk = 0;
    const lit = L.lamp.filter(q => q.off <= 0).length;
    for (let i = 0; i < n; i++) {
      const p = L.u.uLi.value[i],
        q = L.lamp[i];
      let s = 0;
      for (const e of nr) {
        const [k, r] = HEX[e.kind],
          d = Math.hypot(e.x - p.x, e.z - p.y);
        s = Math.max(s, k * clamp(1.25 - d / r, 0, 1));
        if (e.kind === REACHER && d < DARK) {
          if (q.off <= 0 && Math.random() < dt * 5) {
            q.off = 1.5 + Math.random() * 2;
            if (Math.random() < 0.4)
              sound.lamp(hear(p.x, floorY(R, clamp(p.x, R.x0, R.x1), clamp(p.y, R.z0, R.z1)) + 2.4, p.y, R));
          } else if (q.off > 0) q.off = Math.max(q.off, 1);
        }
        if (e.kind === SMILER && d < r * 0.8 && q.off <= 0) (e.lampsNear ||= []).push([d, L, i, lit, n]);
      }
      if (q.off > 0) {
        q.off -= dt;
        q.to = 0;
        if (q.off <= 0) {
          q.to = 1;
          q.wake = 1.1;
        }
      } else {
        q.wake = Math.max(0, (q.wake || 0) - dt);
        if ((q.t -= dt) < 0) {
          if (q.to < 1) {
            q.to = 1;
            q.t = 0.04 + Math.random() * (q.wake ? 0.12 : 0.5 + 2.2 * (1 - s));
          } else if (Math.random() < Math.max(s, q.wake ? 0.9 : 0)) {
            q.to = Math.random() < 0.3 ? 0.08 : 0.3 + Math.random() * 0.45;
            q.t = 0.03 + Math.random() * 0.11;
          } else q.t = 0.1 + Math.random() * 0.3;
        }
      }
      q.g += (q.to - q.g) * Math.min(1, dt * (q.to < q.g ? 45 : 28));
      if (q.off <= 0 && q.to === 1 && q.g > 0.995) q.g = 1;
      if (q.g < 1 || q.off > 0 || s > 0) L.fk = 1;
      p.z = q.g;
    }
    L.u.uFk.value = L.fk;
  }
  for (const e of src)
    if (e.kind === SMILER) {
      const c = e.lampsNear;
      e.lampsNear = null;
      if ((e.lampT = (e.lampT ?? 5 + Math.random() * 8) - dt) > 0) continue;
      e.lampT = 1;
      const o = (c || [])
        .filter(q => q[4] > 1 && q[3] > 1 && q[4] - q[3] < Math.max(1, Math.floor(q[4] / 4)))
        .sort((a, b) => a[0] - b[0])[0];
      if (!o) continue;
      e.lampT = 16 + Math.random() * 20;
      const [, L, i] = o,
        p = L.u.uLi.value[i];
      L.lamp[i].off = 22 + Math.random() * 28;
      note('lamp out');
      sound.lamp(hear(p.x, floorY(L.R, p.x, p.y) + 2.4, p.y, L.R));
    }
} // one lamp, now and then, and never a room's last
export const f3 = [0, 0, 0];
export function ambAt(R, x, y, z, out, k) {
  const L = loaded.get(R.id);
  if (!L) return;
  lookup(L, 0, (x - R.x0) / (R.x1 - R.x0), (z - R.z0) / (R.z1 - R.z0), f3);
  const lk = lampsAt(L, x, z, 1);
  for (let i = 0; i < 3; i++) f3[i] *= lk;
  const set = (i, a) => {
    if (!Number.isFinite(a[0] + a[1] + a[2])) return;
    /* one bad reading would stay in the average for ever, and paint it black */ if (
      !Number.isFinite(out[i].x + out[i].y + out[i].z)
    ) {
      out[i].x = a[0];
      out[i].y = a[1];
      out[i].z = a[2];
    }
    out[i].x += (a[0] - out[i].x) * k;
    out[i].y += (a[1] - out[i].y) * k;
    out[i].z += (a[2] - out[i].z) * k;
  };
  set(2, f3);
  set(
    3,
    f3.map((v, i) => v * R.fc[i]),
  );
  [
    [1, 0, 0],
    [-1, 0, 0],
    [0, 0, 1],
    [0, 0, -1],
  ].forEach((d, i) => {
    trace(world, R, x, y, z, ...d, 40, DR);
    const c = seen();
    set(
      [0, 1, 4, 5][i],
      [0, 1, 2].map(q => c[q] * 0.75 * lk + f3[q] * 0.3),
    );
  });
  for (const l of leaks.values())
    if (l.R === R) {
      const d2 = (x - l.x) ** 2 + (z - l.z) ** 2,
        g = (0.42 * l.a * l.r * l.r) / (2 + d2 * 0.8),
        w = Math.min(1, l.a) * Math.exp(-d2 / (l.r * l.r * 7));
      for (const q of out) {
        q.x += (q.x * -0.38 * w + g * 0.55) * k;
        q.y += (q.y * -0.7 * w + g * 0.03) * k;
        q.z += (q.z * -0.74 * w + g * 0.02) * k;
      } /* the same light the room gets */
    }
}
