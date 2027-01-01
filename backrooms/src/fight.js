// Your hands, and how much everything can take. Small things can be shoved, hit with a chair, driven off and put down. What came in with the rain
// takes far more, and only loses its footing now and then. The rest can be hurt but does not stop for it, and noise brings company.
export const HP = { 0: 150, 2: 220, 3: 60, 4: 80, 5: 90, 6: 250, 7: 160, 8: 300, 9: 180, 12: 250, 13: 120 }; // you have 100
export const HURTS = { 0: 15, 2: 50, 3: 25, 5: 30, 6: 50, 7: 40, 8: 50, 9: 40, 11: 60, 12: 45, 13: 30 }; // one blow. If that would be the last of you, it takes hold instead
const FIST = 15; // and a chair is two and a half of them
export const hurtIt = (e, n) => (e.hp = (e.hp ?? HP[e.kind] ?? 1e9) - n) <= 0;
const SMALLER = { 3: { stag: 1.05, grip: 5, flees: 1 }, 5: { stag: .7, grip: 6 }, 13: { stag: .8, grip: 7 }, 7: { stag: .8 }, 9: { stag: .8 } };
const REACH = 1.6, LATE = .74, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export function makeFight(X) { // X: { P, ents, A, hear, los, slide, kill, rout, calm, note, say, net, carry, weight, hostile, free, now, hands }
  const { P } = X; let cool = 0, tire = 0, t = -1, T = .4, land = .14, hit = 1, heavy = false, sg = 0, tries = 0, last = -999, gap = 0, by = null, told = 0;
  function front() { const fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw); let b = null, m = REACH; for (const e of X.ents) { if (e.dead || e.pl || e.lifted || !X.hostile(e.kind)) continue; const dx = e.x - P.x, dz = e.z - P.z, d = Math.hypot(dx, dz); if (d > m || Math.abs(e.y - P.y) > 1.7 || (d > .35 && (dx * fx + dz * fz) / d < .45)) continue; if (d > .5 && !X.los(P.R, P.x, P.y + 1.1, P.z, e.x, e.y + .7, e.z)) continue; m = d; b = e; } return b; }
  function click(air) { // true if your hands were busy with this, and the click is not for anything else
    if (P.grab) { struggle(); return true; } if (!P.alive || P.hid || P.lift || X.carry().small) return false; const held = X.carry().held, e = front(); if (!e && (held || !air || !X.free())) return false; if (cool > 0 || t >= 0) return true;
    heavy = !!held; hit = heavy ? 1.6 + X.weight(held.k) : 1; T = heavy ? .62 : .38; land = heavy ? .30 : .13; t = 0; cool = (heavy ? .85 : .5) + tire * .5; tire = Math.min(1, tire + (heavy ? .3 : .2)); X.A.cloth(); if (!heavy) X.hands(); return true; }
  function strike() { const e = front(); if (!e) return; X.A.hit(heavy ? 1 : .6); P.loud = Math.max(P.loud || 0, heavy ? .6 : .4); X.jolt(heavy ? .35 : .2); if (!SMALLER[e.kind] && !told) { told = 1; X.say('It did not even notice.', 2600); } blow(e, hit, P.x, P.z); if (heavy) X.carry().wear(); }
  function struggle() { const e = P.by, K = e && SMALLER[e.kind]; if (!K?.grip || !P.alive || gap > 0 || P.grab > LATE) return; if (by !== e) { by = e; sg = 0; } gap = .07; sg += 1 / (K.grip + tries * 3); X.A.cloth(); X.jolt(.25); if (sg < 1) return;
    tries = X.now() - last < 90 ? tries + 1 : 1; last = X.now(); P.by = null; P.grab = 0; by = null; sg = 0; P.hurt = Math.max(P.hurt, .5); P.loud = 1; X.A.hit(1); X.note('broke free'); X.say('You got loose. Move.', 2400); blow(e, 1, P.x, P.z, 1); cool = .25; X.hands(); }
  // whoever is running the creature decides what it does to it
  function blow(e, n, x, z, loose) { if (!HP[e.kind] || e.dead || !X.ents.includes(e)) return; if (e.net) { e.rig.pain = 1; return X.net().blow(e, n, loose); } const K = SMALLER[e.kind], dead = hurtIt(e, n * FIST), l = Math.hypot(e.x - x, e.z - z) || 1;
    if (e.st === 'hold') { if (P.by === e) { P.by = null; P.grab = 0; } X.net().free(e); X.calm(e); loose = 1; } if (dead) return X.kill(e, { kind: 10, x, z }); if (!K) { e.rig.pain = 1; return; } if (!loose && !K.grip && X.now() < (e.firm || 0)) return; /* the second one in a row does nothing to these */
    if (e.on || e.climb) { e.drop(); e.per = null; } e.sw = null; e.rig.act = null; e.hE = null; e.dz = loose ? 1.9 : K.stag * (n > 1.5 ? 1.4 : 1); e.firm = X.now() + e.dz + 3.5; e.bv = n > 1.5 ? 4.2 : 3; e.bx = (e.x - x) / l; e.bz = (e.z - z) / l; X.cry(e, X.hear(e.x, e.y + 1, e.z, e.R), 1);
    if (K.flees && e.hp <= HP[e.kind] / 2 && !loose && Math.random() < .4) { e.dz = .35; e.flee1 = [x, z]; } }
  function reel(e, dt) { // it has been hit, and for a moment that is all it can think about
    if (!(e.dz > 0)) return false; e.dz -= dt; e.sp = 0; e.moved = 0; const g = e.rig; g.pain = 1; g.reach = Math.max(0, (g.reach || 0) - dt * 5); if (e.bv > .1) { X.slide(e, e.bx * e.bv * dt, e.bz * e.bv * dt, .24, .75, .5, .45); e.bv *= Math.exp(-dt * 7); } if (e.dz <= 0) { g.pain = 0; if (e.flee1) { const [x, z] = e.flee1; e.flee1 = null; X.rout(e, x, z, ' was driven off'); } } return true; }
  function step(dt) { cool -= dt; gap -= dt; tire = Math.max(0, tire - dt * .22); if (!P.grab) { by = null; sg = 0; } else sg = Math.max(0, sg - dt * .12); if (X.now() - last > 90) tries = 0; if (t < 0) return; if (P.grab || !P.alive) { t = -1; return; } const was = t; t += dt; if (was < land && t >= land) strike(); if (t >= T) t = -1; }
  return { click, struggle, blow, reel, step, front, get grip() { return P.alive && P.grab && P.grab <= LATE && SMALLER[P.by?.kind]?.grip ? 1 + sg : 0; }, get swing() { return heavy && t >= 0 ? clamp(t / T, 0, 1) : -1; } };
}
