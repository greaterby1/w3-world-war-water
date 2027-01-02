// Everything one frame does, in order.
import { mapNew } from '../ui/map.js';
import { NAMES as THING } from '../player/carry.js';
import * as THREE from 'three';
import { inside } from '../world/gen/measure.js';
import { trace } from '../light/trace.js';
import * as sound from '../sound/audio.js';
import { game } from './state.js';
import { $, TOUCH, clamp, query, save, store, world } from './save.js';
import { camera, renderer, scene, uniforms } from '../render/renderer.js';
import { castTorch, mFin, meter, present, size, stare, viewfinder } from '../render/frame.js';
import { ahead, feed, flip, nB, nextBody, pool, redo, unload, warmQ } from '../live/streaming.js';
import { bodies, doors, loaded, pending, ents, torch, vis, player } from '../live/here.js';
import { grow } from '../live/joins.js';
import { DR, flood, seen } from '../live/distances.js';
import { ambAt, haunt } from '../render/lamps.js';
import { far, look, lookAhead, soon, want } from '../render/visibility.js';
import { tickTorch } from '../creatures/senses.js';
import { moteM, tickEyes } from '../render/eyes.js';
import { pace1 } from '../creatures/pathing.js';
import { spawn } from '../creatures/spawning.js';
import { daze, deaf, shock } from '../creatures/screamer.js';
import { kc, V, nz } from '../player/view.js';
import { eyes, gait } from '../player/gait.js';
import { RAIN, PERSON, TURNED, SCREAMER } from '../creatures/kinds.js';
import { hole } from '../player/hiding.js';
import { hire } from '../people/staff.js';
import { campRoom, gate } from '../camp/places.js';
import { enlist, follow } from '../people/scouts.js';
import { posted } from '../people/soldiers.js';
import { reachOne, carry, moves, crew2, shop, fans, fight, net } from './kit.js';
import { direct, silence, unseen } from '../director/director.js';
import { stats } from './log.js';
import { floorOf, tickLeaks } from '../live/rain.js';
import { running } from '../player/controls.js';
import { aimed, reach } from '../player/aim.js';
import { atBoard, campNote, tickPins } from '../camp/board.js';
import { rooms, MAP } from '../ui/papers.js';
import { ctlAt, tickPower } from '../live/power.js';
import { tickGate } from '../camp/arrival.js';
import { say } from '../ui/say.js';
import { lab } from '../camp/laboratory.js';
import { movers } from '../camp/settling.js';
import { bookOn } from '../ui/notebook.js';
import { pictures, unsold } from '../player/interest.js';
import { atPortal } from '../camp/harbors.js';
import { showCams } from '../render/camcorders.js';
import { afterFrame, tickCam } from '../player/camera.js';
import { tags } from '../net/session.js';
import { tickRec, tickWrong } from '../director/wrongness.js';
import { ftm, sim } from '../player/simulate.js';
import { wrap } from '../core/math.js';
import { mapOn, tickMap } from '../ui/map-screen.js';
import { acoustics, tubes } from '../sound/acoustics.js';
import { letGo } from './loop.js';
import { beat } from './crash-card.js';
import { meterOn, mstat } from '../game.js';
import { seenF, seenM, seenS, tune } from '../render/tuning.js';
import { jobs, chalk } from './systems.js';

// How many rooms to keep. Each is about a fifth of a megabyte, and throwing one away that you are about to look at again costs far more
const KEEP = TOUCH || navigator.deviceMemory <= 4 ? 130 : 240;

// Twice a second: distances, who keeps the camp, what is near enough to matter.
function halfSecond(go1, dt) {
  if ((game.sT -= dt) < 0) {
    game.sT = 0.5;
    game.paths = flood(player.R, player.x, player.z, 48);
    if (!game.wait) {
      const C = campRoom();
      if (player.R.lab ? !net.n : net.boss(C.x, C.z, 50)) {
        hire();
        if (go1 && !player.R.lab) {
          enlist(C);
          posted(C);
        }
      } else if (net.n)
        for (const e of [...ents])
          if (
            e.kind === PERSON &&
            !e.crew &&
            e.pat === undefined &&
            !e.mv &&
            !e.net &&
            !e.pl &&
            !e.dead &&
            Math.hypot(C.x - player.x, C.z - player.z) < 60
          )
            e.gone();
      if (go1 && player.alive && !player.R.lab) follow(C);
    }
    if (go1 && !game.wait && !player.R.lab) {
      movers();
      {
        const lead = net.boss(player.x, player.z, 1e9);
        crew2.patrols(lead);
        if (lead && net.n && (game.patT -= 0.5) < 0) {
          game.patT = 8;
          net.tellAll('pt', crew2.pack());
        }
      }
      crew2.furnishing(0.5);
      spawn();
      unseen();
    }
    for (const [id, L] of loaded)
      if (
        loaded.size > KEEP * 0.5 &&
        !game.paths.has(id) &&
        !vis.has(id) &&
        !soon.has(id) &&
        Math.hypot(L.R.x - player.x, L.R.z - player.z) > 58
      )
        unload(id);
    if (loaded.size > KEEP)
      for (const [id] of [...loaded]
        .filter(([id]) => !vis.has(id) && !soon.has(id) && !redo.has(id) && (game.paths.get(id)?.d ?? 99) > 26)
        .sort((a, b) => (game.paths.get(b[0])?.d ?? 99) - (game.paths.get(a[0])?.d ?? 99))
        .slice(0, loaded.size - KEEP + 12))
        unload(id);
    for (const [id, d] of doors)
      if (!loaded.has(d.o.a) && !loaded.has(d.o.b) && Math.hypot(d.o.x - player.x, d.o.z - player.z) > 60) {
        scene.remove(d.m);
        d.m.material.dispose();
        doors.delete(id);
      }
    world.prune(player.x, player.z, 240);
    save.x = player.hid ? player.hid.x : player.x;
    save.y = player.y;
    save.z = player.hid ? player.hid.z : player.z;
    save.yaw = player.yaw;
    if (go1 && player.alive && Math.random() < 0.1) store();
  }
}

// Where your eyes are this frame: breathing, steps, stumbling, being held.
function placeEyes(dt) {
  gait(dt);
  const T = uniforms.uT.value,
    sin = Math.sin(V.yaw),
    cos = Math.cos(V.yaw),
    sh = player.grab ? 0.004 + kc.jolt * 0.05 : player.hurt * 0.007,
    R0 = cos * eyes.side - sin * eyes.on,
    R1 = -sin * eyes.side - cos * eyes.on;
  {
    const k = Math.exp(-dt * 7);
    player.ox = (player.ox || 0) * k;
    player.oz = (player.oz || 0) * k;
  }
  camera.position.set(
    player.x + player.ox + R0,
    (player.sy ?? player.y) +
      player.eye -
      (player.dip || 0) -
      (player.sink || 0) ** 1.5 * 1.35 +
      eyes.up +
      nz(T * 1.6, 0) * sh,
    player.z + player.oz + R1,
  );
  camera.rotation.set(
    V.pitch + eyes.pitch + nz(T * 1.6, 2) * sh,
    V.yaw + eyes.yaw + nz(T * 1.6, 5) * sh,
    eyes.roll + player.hurt * Math.sin(T * 2) * 0.02 + (player.roll || 0),
  );
  if (player.lift !== reachOne.self && player.roll) {
    player.roll *= Math.exp(-dt * (player.alive ? 2.5 : 0));
    player.ly = 0;
    if (Math.abs(player.roll) < 0.002) player.roll = 0;
  }
  {
    const e = player.by,
      E = (player.grab || game.dying) && e?.hE;
    if (E) {
      kc.k += (1 - kc.k) * Math.min(1, dt * 12);
      kc.x = E.x;
      kc.y = E.y;
      kc.z = E.z;
      kc.roll = E.c.roll || 0;
    } else {
      kc.k = game.dying ? kc.k : Math.max(0, kc.k - dt * 3);
      kc.i = 0;
    }
    kc.jolt *= Math.exp(-dt * 7);
    if (kc.k < 0.1 && kc.jolt > 0.01) {
      camera.rotation.z += kc.jolt * 0.11 * (kc.side || 1);
      camera.rotation.x += kc.jolt * 0.06;
      camera.rotation.y += kc.jolt * 0.08 * (kc.side || 1);
    }
    if (kc.k > 0) {
      const k = kc.k;
      camera.position.x += (kc.x - camera.position.x) * k;
      camera.position.y += (kc.y - camera.position.y) * k;
      camera.position.z += (kc.z - camera.position.z) * k;
      camera.rotation.z += kc.roll * k;
      camera.position.y += nz(T * 9, 1) * kc.jolt * 0.05;
      camera.rotation.z += nz(T * 8, 3) * kc.jolt * 0.14;
    }
  }
  if (game.dying && kc.k < 0.5) {
    camera.position.y -= Math.min(1.1, game.dying * game.dying * 3);
    camera.rotation.z += Math.min(0.9, game.dying * 1.5);
  }
  moves.draw(dt);
  tickCam(dt);
  camera.updateMatrixWorld();
}

// Which rooms to load next, most wanted first.
function chooseRooms() {
  if (!game.dying) {
    const pr = [...game.paths.values()]
      .filter(p => p.d < 40 && !loaded.has(p.R.id) && !pending.has(p.R.id))
      .map(p => [
        p.d *
          (1.25 -
            (0.35 * ((p.R.x - player.x) * -Math.sin(player.yaw) + (p.R.z - player.z) * -Math.cos(player.yaw))) /
              (Math.hypot(p.R.x - player.x, p.R.z - player.z) || 1)),
        p,
      ])
      .sort((a, b) => a[0] - b[0])
      .map(q => q[1])
      .slice(0, Math.max(0, 60 - loaded.size + far()))
      .map(p => p.R.id);
    game.queue = [
      ...new Set([
        ...[...flip]
          .filter(i => loaded.has(i) && redo.has(i) && !pending.has(i))
          .sort((a, b) => (game.paths.get(a)?.d ?? 99) - (game.paths.get(b)?.d ?? 99)),
        ...want
          .filter(i => !pending.has(i))
          .map(i => {
            const R = world.room(i);
            return [Math.hypot(R.x - player.x, R.z - player.z) - Math.sqrt(R.area) * 0.5, i];
          })
          .sort((a, b) => a[0] - b[0])
          .map(q => q[1])
          .slice(0, 14),
        ...(loaded.size < KEEP ? [...soon.keys()] : [])
          .filter(i => !loaded.has(i) && !pending.has(i) && world.of(i))
          .map(i => {
            const R = world.of(i);
            return [Math.hypot(R.x - player.x, R.z - player.z) - Math.sqrt(R.area) * 0.5, i];
          })
          .sort((a, b) => a[0] - b[0])
          .map(q => q[1])
          .slice(0, 8),
        ...pr,
        ...(player.R.lab ? lab.ids.filter(i => !loaded.has(i) && !pending.has(i)) : []),
        ...[...redo.keys()].filter(i => loaded.has(i) && !vis.has(i) && !pending.has(i)),
      ]),
    ];
    feed();
  }
}

// Lamps in the rooms that are loaded.
function flickerLamps(dt) {
  const fr = Math.random();
  /* one floor flickers as one */ for (const L of loaded.values()) {
    if (L.fl > 0) {
      if (!L.told) {
        L.told = 1;
        for (const id of floorOf(L.R)) {
          const M = loaded.get(id);
          if (M && !(M.fl > 0)) {
            M.fl = L.fl;
            M.deep = L.deep;
            M.told = 1;
          }
        }
      }
      L.fl -= dt;
      if (L.fl <= 0) L.told = 0;
      L.tg = L.deep ? (L.fl > 0.25 ? 0.015 : 1) : fr < 0.25 ? 0.25 : 1;
      if (L.fl <= 0) L.tg = 1;
      L.gain += (L.tg - L.gain) * Math.min(1, dt * 30);
    } else {
      const f =
        L.R.flick && !floorOf(L.R).length && Math.sin(uniforms.uT.value * 0.7 + L.R.rs) > 0.3 && Math.random() < 0.3
          ? 0.35 + Math.random() * 0.4
          : 1;
      L.gain += (f - L.gain) * Math.min(1, dt * 26);
    }
    L.u.uGain.value = L.gain * (L.dim ?? 1) * (L.low ?? 1);
    if (L.u.uIn.value < 1) L.u.uIn.value = game.wait ? 1 : Math.min(1, L.u.uIn.value + dt * 2.2);
    if (L.grows.length) grow(L);
  }
}

// Which bodies are worth drawing, and how finely.
function showBodies(dt) {
  seenM.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
  seenF.setFromProjectionMatrix(seenM);
  for (const e of ents) {
    const away = Math.hypot(e.x - player.x, e.z - player.z) / viewfinder.z,
      man = e.kind === PERSON || e.kind === TURNED;
    seenS.center.set(e.x, e.y + (man ? 0.9 : 0.6), e.z);
    seenS.radius = man ? 1.7 : 3.2;
    e.m.visible =
      (vis.has(e.R.id) || away * viewfinder.z < 4) &&
      (seenF.intersectsSphere(seenS) || (away * viewfinder.z < 5 && torch.k > 0.02));
    if (bodies[e.kind]?.far) {
      const b = bodies[e.kind],
        w = e.lod || 0,
        k =
          b.tiny && away > (w > 2 ? 16 : 17.5)
            ? 3
            : away > (w > 1 ? 8 : 9)
              ? 2
              : b.mid && (e.slim || away > (w > 0 ? 3.6 : 4.2))
                ? 1
                : 0;
      e.lod = k;
      e.m.geometry = k === 3 ? b.tiny : k === 2 ? b.far : k ? b.mid : b;
    }
    /* a simpler body across the room, unless you zoom in on it */ if (e.m.visible)
      ambAt(
        e.R,
        e.x + e.rig.N[0] * 0.5,
        e.y + (e.rig.flip ? -0.6 : 0.8 * e.rig.N[1]),
        e.z + e.rig.N[2] * 0.5,
        e.u.uAmb.value,
        Math.min(1, dt * 8),
      );
  }
}

// Which of its two rooms a door stands in just now. Only ever one of the two, so nothing else of the building has to be put up to find out
function sideOf(o, x, z) {
  const A = world.of(o.a),
    b = o.b || o.nb,
    B = b && world.of(b);
  return B && inside(B, x, z, 0) ? B : A || B;
}
// The nearest bodies' shadows, and the doors.
function showShadows(dt) {
  const sh4 = ents
    .filter(e => e.m.visible)
    .sort((a, b) => Math.hypot(a.x - player.x, a.z - player.z) - Math.hypot(b.x - player.x, b.z - player.z));
  uniforms.uSh.value.forEach((v, i) => {
    const e = sh4[i];
    e
      ? v.set(
          e.x,
          e.z,
          e.up ? 0.42 : 0.75 - e.rig.fold * 0.2,
          e.rig.flip || e.on || e.climb ? 0 : e.st === 'melt' ? 0.3 : 0.62,
        )
      : v.set(0, 0, 1, 0);
  });
  for (const d of doors.values())
    if (d.m.visible) {
      d.j = Math.max(0, (d.j || 0) - dt * 4.5);
      d.m.rotation.y = d.base + (d.an + d.j * 0.035 * (0.6 + Math.sin(uniforms.uT.value * 88))) * d.o.hinge;
      if (!d.lit || Math.random() < 0.05) {
        const c = d.m.position,
          x = c.x + Math.cos(d.m.rotation.y) * 0.5,
          z = c.z - Math.sin(d.m.rotation.y) * 0.5,
          R = sideOf(d.o, x, z);
        if (R && loaded.has(R.id)) {
          ambAt(R, x, c.y + 1.1, z, d.m.material.uniforms.uAmb.value, d.lit ? 0.5 : 1);
          d.lit = 1;
        }
      }
    }
}

// Your eyes adjust, but not to everything.
function adaptEyes(go1, dt) {
  // your eyes adjust, but not all the way
  {
    let l = 0;
    for (let i = 0; i < 12; i++) {
      const a = ((i % 6) + (i > 5 ? 0.5 : 0)) * 1.0472,
        b = i > 5 ? -0.55 : 0.12;
      trace(
        world,
        player.R,
        player.hid ? player.hid.x : player.x,
        player.y + player.eye,
        player.hid ? player.hid.z : player.z,
        Math.sin(a) * Math.cos(b),
        Math.sin(b),
        Math.cos(a) * Math.cos(b),
        50,
        DR,
      );
      l += Math.log(seen()[1] + 0.012 * torch.k + 0.006);
    }
    /* all round you, the same whichever way you face: turning your head must never change how bright anything is */ const t =
      clamp(0.13 / (Math.exp(l / 12) + 0.05), 0.9, 1.35);
    game.expo += (t - game.expo) * Math.min(1, dt * 0.8);
    if (game.wait || !go1) game.expo = t;
  }
}

// What the last pass does to the picture: brightness, hurt, stains, fading.
function gradePicture(dt) {
  const day = gate.t < 6 ? 1.5 * Math.exp(-gate.t * 1.1) : 0;
  /* eyes still set for outdoors */ const U = mFin.uniforms;
  U.uExp.value = game.expo * save.bri * (1 + day);
  {
    const w = Math.abs(wrap(player.yaw - stare.y)) + Math.abs(player.pitch - stare.p);
    stare.y = player.yaw;
    stare.p = player.pitch;
    stare.t = w > 0.004 || player.still < 0.2 ? 0 : stare.t + dt;
  }
  uniforms.uDk.value =
    stare.t > 0.8 ||
    viewfinder.up ||
    viewfinder.z > 1.05 ||
    uniforms.uFp.value.w > 0 ||
    uniforms.uQp.value.some(q => q.w > 0)
      ? 0
      : 0.006 / U.uExp.value;
  /* only while nobody has a light on, and never where somebody is really looking */ U.uTear.value = game.tear;
  U.uHurt.value = player.grab || game.dying ? Math.min(0.34, player.hurt) : player.hurt;
  U.uCv.value.set(viewfinder.k < 0.004 ? 0 : viewfinder.k, viewfinder.soft, viewfinder.z, viewfinder.film ? 1 : 0);
  U.uStain.value = save.stain;
  U.uFade.value = game.fade;
  U.uGrab.value = player.grab && 0.16 + 0.34 * player.grab * player.grab;
}

// How close the nearest thing is, and what that does to the sound.
function feelDread(dt) {
  let near = 0;
  for (const e of ents)
    if (!e.dead && (e.kind === SCREAMER || e.st === 'hunt' || e.st === 'lunge' || RAIN(e.kind))) {
      const p = game.paths.get(e.R.id);
      if (p) {
        const c = clamp(1 - (p.d + 2) / 32, 0, 1);
        near = Math.max(near, e.foe ? c * 0.5 : e.st === 'hunt' ? 0.45 + 0.55 * c : c);
      } /* after somebody else is not after you */
    }
  game.dread +=
    (Math.max(near, player.R.mode === 'off' ? 0.25 : 0, save.stain * 0.4) - game.dread) * Math.min(1, dt * 0.5);
  sound.mood({
    silence: silence > 0 || game.hush > 0 ? 1 : 0,
    dread: game.dread,
    hurt: Math.max(
      player.hurt * 0.55,
      daze * 0.9,
      deaf * 0.62 * (1 - Math.min(1, ents.some(e => e.waves?.end === 99) ? 0.75 : 0)),
      player.alive ? 0 : 0.95,
    ),
  });
}

// Where your ears are.
function placeEars() {
  const fw = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
  sound.listener(camera.position, fw);
}

// What the dot and the words in the middle say.
function showHints(go1) {
  {
    const u =
        go1 &&
        !bookOn &&
        !mapOn &&
        (!viewfinder.up || (aimed() && !player.hid)) &&
        (player.hid || carry.held || aimed() || hole() || reach() || ctlAt() || fans.at() || atBoard() || shop.at())
          ? 1
          : 0,
      sg = u && !player.hid && !carry.held && shop.at(),
      bd = u && !player.hid && !carry.held && atBoard(),
      sw = u && !player.hid && !carry.held ? ctlAt() : null,
      hd = carry.held,
      gr = u && !hd && !player.hid ? reach() : null;
    $('dot').style.opacity = u && !player.hid ? 0.7 : 0;
    $('hint').style.opacity = u && !TOUCH ? 0.85 : 0;
    if (u)
      $('hintt').textContent = player.hid
        ? 'Get out'
        : sg && !bd
          ? shop.tag(sg)
          : bd
            ? mapNew(MAP)
              ? `Hand in ${rooms(mapNew(MAP))}${unsold() ? ' and ' + pictures(unsold()) : ''}`
              : unsold()
                ? `Hand in ${pictures(unsold())}`
                : 'Map, up to date'
            : sw
              ? sw.big
                ? 'Breaker'
                : 'Light switch'
              : u && fans.at()
                ? fans.isOn(fans.at())
                  ? 'Turn the fan off'
                  : 'Turn the fan on'
                : hd
                  ? aimed() && !carry.brace(aimed().o)
                    ? 'Door'
                    : carry.small
                      ? 'Put down. E throws it'
                      : 'Put down. E swings it'
                  : gr
                    ? 'Pick up the ' + THING[gr.k]
                    : hole() && !aimed()
                      ? 'Hide'
                      : aimed() && carry.brace(aimed().o)
                        ? shop.wedged(aimed().o.id)
                          ? 'Wedged'
                          : 'Blocked'
                        : atPortal()
                          ? 'Go to a harbor'
                          : viewfinder.up
                            ? 'Kick the door'
                            : save.kicked
                              ? 'Door'
                              : 'Door. E kicks it';
    const foe = !TOUCH && !player.grab && !player.hid && !carry.small && go1 && !bookOn && !mapOn && fight.front(),
      kk = foe || fight.grip || viewfinder.up ? 'E' : 'Click';
    if ($('hintk').textContent !== kk) $('hintk').textContent = kk;
    if (foe) {
      $('hint').style.opacity = 0.95;
      $('hintt').textContent = hd ? 'Swing' : 'Kick';
    }
    if (fight.grip) {
      $('hint').style.opacity = 1;
      $('hintt').textContent =
        (TOUCH ? 'Tap fast to break free ' : 'or click, fast, to break free ') +
        '|'.repeat(Math.round((fight.grip - 1) * 10));
    }
  }
}

// The haze at the end of a long view: one colour for all of it, from where you stand. It follows slowly, so no doorway changes it all at once
const hazeK = new THREE.Color();
const hazeC = new THREE.Vector3();
function haze(dt) {
  const L = loaded.get(player.R.id),
    h = uniforms.uHz.value;
  if (!L) return;
  const c = L.u.uLc.value,
    k = (L.avg * L.u.uGain.value * 0.12) / Math.max(c.y, 0.01);
  hazeC.set(c.x * k, c.y * k, c.z * k);
  if (!Number.isFinite(hazeC.x + hazeC.y + hazeC.z)) return;
  h.lerp(hazeC, game.wait ? 1 : 1 - Math.exp(-dt * 1.6));
}
// Draws the world into the picture that the finishing passes work on.
function drawRooms() {
  moteM.visible = torch.k > 0.02 && uniforms.uFg.value >= 0;
  moteM.material.uniforms.uPx.value = game.rt.height * viewfinder.z;
  renderer.setRenderTarget(game.rt);
  /* where a room is not ready yet there is haze, not a black hole */ renderer.setClearColor(
    hazeK.setRGB(uniforms.uHz.value.x, uniforms.uHz.value.y, uniforms.uHz.value.z),
    1,
  );
  renderer.clear();
  renderer.render(scene, camera);
}

// how closely the picture follows your hand. A finger on glass jumps about more than a mouse does
const KEEN = TOUCH ? 40 : 75;

export function step(ms) {
  if (game.begun && !game.playing && game.slept !== !net.n) sound.suspend((game.slept = !net.n));
  const go1 = running();
  meter.begin(ms);
  const raw = (ms - game.last) / 1000 || 0.016,
    dt = Math.min(0.05, raw);
  game.last = ms;
  try {
    net.frame(Math.min(raw, 0.25), go1);
  } catch (x) {
    stats.err = (stats.err || 0) + 1;
    stats.last = 'net ' + String(x?.stack || x).slice(0, 400);
    if (stats.err < 6) console.warn(x);
  }
  /* whatever a friend's game sends, this one still draws its frame */ if (!go1 && !query.has('at')) {
    if (game.fcount++ % 8 && !game.wait) return;
  }
  if (raw < 60 && !document.hidden) game.longest = Math.max(game.longest, raw);
  if ((game.beatT -= raw) < 0) {
    game.beatT = 4;
    if (!document.hidden) {
      beat();
      if (!game.wait) letGo();
    }
  }
  if (go1) {
    uniforms.uT.value += dt;
    if (!game.wait) {
      sim(dt);
      direct(dt);
      tickWrong(dt);
    }
  }
  if (game.prevR !== player.R) {
    game.prevR = player.R;
    if (player.R.hm && !save.seenH && go1) {
      save.seenH = 1;
      say('They have moved beds in here. It is lit. That is not the same as safe.', 4600);
    }
    const R = player.R;
    game.heardAt = [player.x, player.z];
    sound.room(acoustics(R));
    game.sT = 0;
  } else if (Math.hypot(player.x - game.heardAt[0], player.z - game.heardAt[1]) > 2.5) {
    game.heardAt = [player.x, player.z];
    sound.room(acoustics(player.R), 1);
  }
  ahead(dt);
  pace1();
  halfSecond(go1, dt);
  if (game.wait || (!player.alive && !game.dying)) {
    V.yaw = player.yaw;
    V.pitch = player.pitch;
    V.r = KEEN;
  } else {
    V.r = Math.min(KEEN, V.r + dt * (V.r < 12 ? 9 : 90));
    const k = 1 - Math.exp(-dt * V.r);
    V.yaw += wrap(player.yaw - V.yaw) * k;
    V.pitch += (player.pitch - V.pitch) * k;
  }
  placeEyes(dt);
  if (!player.alive) torch.on = false;
  tickTorch(dt);
  tickEyes(go1 ? dt : 0);
  look();
  if (!game.dying) lookAhead(dt);
  jobs.show(vis);
  chalk.show(vis);
  chooseRooms();
  if (game.wait) {
    const near = [...vis].filter(i => (game.paths.get(i)?.h ?? 9) < 3);
    if (
      near.every(i => loaded.has(i)) &&
      near.length &&
      (!(player.R.camp || player.R.way || player.R.lab) || bodies[10] || (uniforms.uT.value > 1 && game.sT0++ > 900))
    ) {
      game.wait = false;
      if (nB < 2) for (let i = query.has('debug') ? pool.length : 1; i--;) nextBody();
      player.alive = true;
      game.fadeTo = 1;
      if (game.fallen) {
        game.fallen = 0;
        say('You are somewhere else. Your map does not know how.', 5200);
      }
      setTimeout(() => {
        $('n').className = '';
      }, 3200);
    }
  }
  haunt(go1 && !game.wait ? dt : 0);
  flickerLamps(dt);
  haze(dt);
  showBodies(dt);
  showShadows(dt);
  carry.frame(go1 ? dt : 0);
  crew2.frame(go1 && !game.wait ? dt : 0);
  showCams(go1 ? dt : 0);
  tickLeaks(go1 ? dt : 0);
  if (go1 && !game.wait) tickPower(dt);
  tickMap(go1 ? dt : 0);
  if (go1 && !game.wait) {
    tickPins();
    campNote();
  }
  tickGate(go1 && !game.wait ? dt : 0);
  tickRec(dt);
  adaptEyes(go1, dt);
  game.fade += (game.fadeTo - game.fade) * Math.min(1, dt * (game.fadeTo ? (gate.t < 4 ? 3 : 1.1) : 5));
  gradePicture(dt);
  tubes();
  feelDread(dt);
  placeEars();
  showHints(go1);
  if (warmQ.length && !game.dying) {
    const L = loaded.get(warmQ.shift());
    if (L) {
      L.g.visible = true;
      meter.note('first look at ' + (L.R.D || 'a room'));
    }
  }
  tags();
  meter.part('shadow');
  castTorch();
  meter.part('rooms');
  drawRooms();
  game.tris = renderer.info.render.triangles;
  meter.part('finish');
  shock(dt);
  present();
  meter.part(null);
  afterFrame(go1 ? dt : 0);
  if (go1 && !game.wait) {
    meter.end(raw, player.R.D || 'camp');
    if (meterOn && (game.meterT -= raw) < 0) {
      game.meterT = 0.5;
      $('meter').textContent = meter.text(mstat());
    }
  }
  game.ft += (dt - game.ft) * 0.05;
  if (go1 && !game.wait && !query.has('at') && !query.has('full') && raw < 4 && !document.hidden) {
    ftm.push(raw);
    if (ftm.length >= 45 || (raw > 0.25 && ftm.length > 5 && ftm.filter(q => q > 0.25).length > 4)) {
      const span = ftm.reduce((a, b) => a + b, 0),
        m = ftm.sort((a, b) => a - b)[Math.floor(ftm.length * 0.8)];
      ftm.length = 0;
      game.slow = m > 1 / 45 ? game.slow + 1 : 0;
      tune.age += span;
      if (game.slow > (m > 1 / 28 ? 0 : 1) && game.scale > 0.4) {
        if (tune.from && tune.age < 12) {
          game.scale = tune.from;
          tune.rest = Math.min(240, tune.rest * 2);
        } /* that was too much to ask */ else
          game.scale = Math.max(0.4, game.scale * clamp(Math.sqrt(1 / 58 / m), 0.62, 0.9));
        tune.from = 0;
        tune.easy = 0;
        save.q = game.scale;
        game.slow = 0;
        size();
      } else {
        if (tune.from && tune.age >= 12) {
          tune.from = 0;
          save.q = game.scale;
        }
        const g = meter.gpuMs;
        tune.easy = m < 1 / 54 && (g === null || g * 1.35 < 15) ? tune.easy + span : 0;
        if (
          game.scale < 1 &&
          !tune.from &&
          tune.easy > tune.rest &&
          !player.grab &&
          !game.dying &&
          !ents.some(e => e.st === 'hunt')
        ) {
          tune.from = game.scale;
          tune.age = tune.easy = 0;
          game.scale = game.scale * 1.16 > 0.97 ? 1 : game.scale * 1.16;
          size();
        }
      }
    }
  } // the slowest few of 45 do not count, so one stutter never costs you sharpness. But one late frame in five is not smooth, whatever the middle one says
}
