// Your hands and feet, and how much everything can take. You are not here to win. A kick or a chair buys you seconds: small things go down for a while,
// bigger ones for less, and then for a time nothing you do will stop them again. What you take off them is next to nothing, unless there are a few of you.
import { dazed } from '../bodies/stagger.js';
export const HP = {
  0: 150,
  1: 10,
  2: 220,
  3: 60,
  4: 80,
  5: 90,
  6: 250,
  7: 160,
  8: 300,
  9: 180,
  10: 40,
  12: 250,
  13: 120,
}; // you have 100. This is what they spend on each other
export const HURTS = { 0: 15, 2: 50, 3: 25, 5: 30, 6: 50, 7: 40, 8: 50, 9: 40, 11: 60, 12: 45, 13: 30, 15: 50, 16: 75 }; // one blow to you. If that would be the last of you, it takes hold instead
export const SIZE = { 0: 0, 3: 0, 5: 0, 2: 1, 4: 1, 6: 1, 7: 1, 9: 1, 12: 1, 13: 1, 8: 2 }; // small, medium, big
export const KICK = 0,
  THING = 1,
  STUN = [
    [2, 0, 0],
    [5, 3, 1.5],
    [2, 1.5, 0],
  ],
  SAFE = [3, 5, 10]; // seconds down, by what hit it and how big it is; then seconds it cannot be put down again
export const FLAT = 4; // a turned one goes over like the man it was, and has to get up again
const HARM = [
  [10, 3],
  [20, 6],
  [10, 5],
]; // if it put it down, and if it did not
const GRIP = { 3: 5, 5: 6, 13: 7 }; // what you can get out of the hands of by yourself, and how many clicks that is
const NEAR = 1.6,
  LATE = 0.74,
  clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const hurtIt = (e, n) => (e.hp = (e.hp ?? HP[e.kind] ?? 1e9) - n) <= 0;
export function makeFight(X) {
  // X: { P, ents, A, hear, los, slide, kill, rout, calm, note, say, net, carry, hostile, free, now, kick, bigs, whack }
  const { P } = X;
  let cool = 0,
    tire = 0,
    t = -1,
    T = 0.4,
    land = 0.14,
    heavy = false,
    sg = 0,
    tries = 0,
    last = -999,
    gap = 0,
    by = null;
  const told = {};
  const once = (k, s) => {
    if (!told[k]) {
      told[k] = 1;
      X.say(s, 3600);
    }
  };
  function front() {
    const fx = -Math.sin(P.yaw),
      fz = -Math.cos(P.yaw);
    let b = null,
      m = NEAR;
    const at = (e, x, y, z, far, up, lo) => {
      const dx = x - P.x,
        dz = z - P.z,
        d = Math.hypot(dx, dz);
      if (d > far || d >= m + (far - NEAR) || Math.abs(y - P.y) > up || (d > 0.35 && (dx * fx + dz * fz) / d < 0.45))
        return;
      if (d > 0.5 && !X.los(P.R, P.x, P.y + 1.1, P.z, x, y + lo, z)) return;
      m = d - (far - NEAR);
      b = e;
    };
    for (const e of X.ents)
      if (!e.dead && !e.pl && !e.lifted && X.hostile(e.kind)) at(e, e.x, e.y, e.z, NEAR, 1.7, 0.7);
    for (const q of X.bigs()) at(q, q.x, q.y, q.z, 2, 2.4, 0);
    return b;
  }
  function click() {
    // E: a kick, or whatever is in your hands, and it goes whether there is anything there or not
    if (P.grab) {
      struggle();
      return true;
    }
    if (!P.alive || P.hid || P.lift || P.under || X.carry().small) return false;
    const held = X.carry().held;
    if (cool > 0 || t >= 0) return true;
    heavy = !!held;
    T = heavy ? 0.62 : 0.48;
    land = heavy ? 0.3 : 0.17;
    t = 0;
    cool = (heavy ? 0.9 : 0.65) + tire * 0.6;
    tire = Math.min(1, tire + (heavy ? 0.3 : 0.22));
    X.A.cloth();
    if (!heavy) X.kick();
    return true;
  }
  function strike() {
    const e = front();
    if (!e) {
      if (X.door()) {
        X.jolt(0.3);
        P.loud = 1;
      }
      return;
    }
    X.A.hit(heavy ? 1 : 0.6);
    P.loud = Math.max(P.loud || 0, heavy ? 0.6 : 0.4);
    X.jolt(heavy ? 0.35 : 0.2);
    const how = heavy ? THING : KICK;
    if (e.big) {
      if (heavy) X.whack(e);
      else once('big', 'It did not even notice. Hit it with something.');
    } else {
      if (!heavy && SIZE[e.kind]) once('mid', 'It hardly felt that. You need something in your hands.');
      blow(e, how, P.x, P.z);
    }
    if (heavy) X.carry().wear();
  }
  function struggle() {
    const e = P.by,
      K = e && GRIP[e.kind];
    if (!K || !P.alive || gap > 0 || P.grab > LATE) return;
    if (by !== e) {
      by = e;
      sg = 0;
    }
    gap = 0.07;
    sg += 1 / (K + tries * 3);
    X.A.cloth();
    X.jolt(0.25);
    if (sg < 1) return;
    tries = X.now() - last < 90 ? tries + 1 : 1;
    last = X.now();
    P.by = null;
    P.grab = 0;
    by = null;
    sg = 0;
    P.hurt = Math.max(P.hurt, 0.5);
    P.loud = 1;
    X.A.hit(1);
    X.note('broke free');
    X.say('You got loose. Move.', 2400);
    blow(e, KICK, P.x, P.z, 1);
    cool = 0.25;
    X.kick();
  }
  // whoever is running the creature decides what it does to it. loose: you were in its hands, and that always puts it down
  function blow(e, how, x, z, loose) {
    const sz = SIZE[e.kind];
    if (sz === undefined || e.dead || !X.ents.includes(e)) return;
    if (e.net) {
      e.rig.pain = 1;
      return X.net().blow(e, how, loose);
    }
    const flat = e.kind === 13 && how !== KICK && !loose,
      s = loose ? 2 : flat ? FLAT : STUN[how][sz],
      down = s > 0 && (loose || X.now() >= (e.firm || 0));
    e.rig.pain = 1;
    if (down) {
      if (e.st === 'hold') {
        if (P.by === e) {
          P.by = null;
          P.grab = 0;
        }
        X.net().free(e);
        X.calm(e);
      }
      put(e, s, x, z);
      if (flat) X.sprawl(e, Math.atan2(e.bx, e.bz));
    } else if (e.doll && !e.stand) {
      const l = Math.hypot(e.x - x, e.z - z) || 1;
      e.doll.knock((e.x - x) / l, (e.z - z) / l, how ? 2.6 : 1.9);
    }
    if (hurtIt(e, HARM[how][down ? 0 : 1])) return X.kill(e, { kind: 10, x, z });
    if (e.kind === 3 && e.hp <= HP[3] / 2 && Math.random() < 0.4) e.flee1 = [x, z];
  }
  function put(e, s, x, z) {
    const l = Math.hypot(e.x - x, e.z - z) || 1;
    if (e.on || e.climb) {
      e.drop();
      e.per = null;
    }
    e.sw = null;
    e.hE = null;
    if (['heave', 'spew', 'spent'].includes(e.st)) X.calm(e);
    if (!e.kind && ['gulp', 'shriek', 'wake'].includes(e.st)) {
      e.st = 'stray';
      e.t = 0;
      e.tries = 0;
    } /* that shuts it up */
    e.dz = s;
    e.firm = X.now() + s + SAFE[SIZE[e.kind]];
    e.bv = SIZE[e.kind] ? 1.6 : 3.4;
    e.bx = (e.x - x) / l;
    e.bz = (e.z - z) / l;
    X.cry(e, X.hear(e.x, e.y + 1, e.z, e.R), 1);
    X.note('stunned ' + e.kind);
  }
  function reel(e, dt) {
    // for a moment that is all it can think about
    if (!(e.dz > 0)) {
      if (e.rb) dazed(e, dt, X.now());
      return false;
    }
    e.dz -= dt;
    e.sp = 0;
    e.moved = 0;
    if (e.bv > 0.1) {
      X.slide(e, e.bx * e.bv * dt, e.bz * e.bv * dt, 0.24, 0.75, 0.5, 0.45);
      e.bv *= Math.exp(-dt * 7);
    }
    dazed(e, dt, X.now());
    if (e.dz <= 0 && e.flee1) {
      const [x, z] = e.flee1;
      e.flee1 = null;
      X.rout(e, x, z, ' was driven off');
    }
    return true;
  }
  function step(dt) {
    cool -= dt;
    gap -= dt;
    tire = Math.max(0, tire - dt * 0.22);
    if (!P.grab) {
      by = null;
      sg = 0;
    } else sg = Math.max(0, sg - dt * 0.12);
    if (X.now() - last > 90) tries = 0;
    if (t < 0) return;
    if (P.grab || !P.alive) {
      t = -1;
      return;
    }
    const was = t;
    t += dt;
    if (was < land && t >= land) strike();
    if (t >= T) t = -1;
  }
  return {
    click,
    struggle,
    blow,
    reel,
    step,
    front,
    get grip() {
      return P.alive && P.grab && P.grab <= LATE && GRIP[P.by?.kind] ? 1 + sg : 0;
    },
    get swing() {
      return heavy && t >= 0 ? clamp(t / T, 0, 1) : -1;
    },
  };
}
