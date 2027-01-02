// Playing with friends, talk and chat.
import { mapBoard } from '../ui/map.js';
import * as voice from '../sound/voice.js';
import { dazed } from '../bodies/stagger.js';
import { makeSecret, hushed } from '../ui/secret.js';
import { CARRY } from '../world/props.js';
import { arm } from '../bodies/soldier.js';
import { inside } from '../world/gen/measure.js';
import { trace, hit } from '../light/trace.js';
import * as shaders from '../render/shaders.js';
import * as sound from '../sound/audio.js';
import { game } from '../app/state.js';
import { $, JOIN, clamp, query, save, store, world } from '../app/save.js';
import { mk, uniforms } from '../render/renderer.js';
import { bodies, leaks, loaded, ents, pv, vis, player, keys, tagv } from '../live/here.js';
import { shut } from '../live/streaming.js';
import { DR, flood, hear } from '../live/distances.js';
import { los } from '../render/visibility.js';
import { glow } from '../creatures/senses.js';
import { clearSpot } from '../creatures/pathing.js';
import { Ent } from '../creatures/ent.js';
import { empty } from '../creatures/spawning.js';
import { out } from '../live/outside.js';
import { struck } from '../creatures/blows.js';
import { echo1, cry } from '../creatures/voices.js';
import { wake } from '../creatures/turned.js';
import { holding } from '../creatures/holds.js';
import { CALM, NH, PERSON } from '../creatures/kinds.js';
import { kill } from '../creatures/killing.js';
import { sprawl } from '../creatures/fallen.js';
import { shotAt } from '../people/soldiers.js';
import { viewfinder } from '../render/frame.js';
import { centi, mass, reachOne, carry, moves, crew2, shop, fans, fight, netPlug, net } from '../app/kit.js';
import { reroll } from '../live/reroll.js';
import { gather, openLeak, rainNews, rainTold } from '../live/rain.js';
import { remains, told } from '../creatures/remains.js';
import { pin } from '../camp/board.js';
import { rooms, MAP } from '../ui/papers.js';
import { setPower } from '../live/power.js';
import { settle } from '../camp/settling.js';
import { calmed } from '../creatures/calm.js';
import { chatL, heard1, showChat } from '../ui/chat.js';
import { jobs } from '../app/systems.js';
import { quietUI } from '../game.js';

Object.assign(netPlug, {
  sprawl,
  dazed: (e, dt) => dazed(e, dt, uniforms.uT.value),
  bigStun: (k, on) => (k === 'z' ? centi : reachOne).stun(on),
  blow: (...a) => fight.blow(...a),
  kq: () => moves.kq,
  wall: (R, x, y, z, dx, dz) => (trace(world, R, x, y, z, dx, 0, dz, 0.8, shut) ? hit.t : null),
  fans: () => fans,
  struck: (k, x, z) => struck(k, x, z),
  sag: () => (player.by?.hE ? clamp((player.y + player.eye - player.by.hE.y) / 1.1, 0, 1) : 0),
  hold: (e, v, dt) => holding(e, Math.hypot(e.x - v.x, e.z - v.z), dt, v, 1),
  Ent,
  bodies,
  hear,
  flood,
  shut,
  inside,
  v: 26,
  crew: () => crew2,
  onBoard: () => mapBoard(MAP),
  pin: (l, f, q) => {
    pin(l, f);
    if (f) {
      heard1(l[0][1] === 'harbor' ? `${q.name} secured a harbor.` : `${q.name} added ${rooms(l.length)} to the map.`);
    }
  },
  arm: e => {
    e.sold = 1;
    arm(e, mk, shaders);
  },
  shot: (e, x, z) => shotAt(e, x, z),
  carry: () => carry,
  shop: () => shop,
  relay: query.get('relay'),
  lamps: { p: uniforms.uQp.value, d: uniforms.uQd.value },
  told: heard1,
  cry: (...a) => cry(...a),
  kill: (e, by) => kill(e, by),
  eyes: () => {
    game.gT = -1;
  },
  calm: calmed,
  wake: (e, by) => wake(e, by),
  fell: e => {
    const a = hear(e.x, e.y + 1, e.z, e.R);
    if (e.kind === PERSON) sound.shriek(a, e.pit || 1);
    else cry(e, a, 1.2);
  },
  scouts: e => game.scouts.push(e),
  echo: (e, a) => echo1(e, a),
  voice: (id, b) => voice.give(id, b),
  reach: (R, x, y, z, a, b, c) => {
    trace(world, R, x, y, z, a, b, c, 40, DR);
    return hit.t;
  },
  leak: (R, l, k) => {
    if (!loaded.has(R.id) || leaks.get(R.id)?.a > 0.1) return;
    const n = openLeak(R, l);
    if (n && k) n.k = k;
  },
  news: tag => [rainNews(), ...remains(tag)],
  newsTold: ([r, ...b], roomOf, num) => {
    if (Array.isArray(r)) rainTold(r, roomOf, num);
    told(b, roomOf, num, e => netPlug.arm(e));
  },
  edit: (id, n, now) => {
    if (id[0] === 'h') return settle(id.slice(1), Math.min(2, n), now);
    if (vis.has(id) || player.R.id === id) return false;
    reroll(id, n);
    return true;
  },
  power: (id, on) => setPower(id, on),
  big: { z: centi, m: mass, r: reachOne },
  reachPack: () => reachOne.pack(),
  reachTake: (d, r, n, q) => reachOne.take(d, r, n, q),
  reachShot: i => reachOne.shot(i),
  mass: (l, r, n, q) => mass.take(l, r, n, q),
  massPack: () => mass.pack(),
  filming: () => (viewfinder.up ? (viewfinder.film ? 2 : 1) : 0),
  centiPack: () => centi.pack(),
  centi: (d, r, n, q) => centi.take(d, r, n, q),
  centiShot: (x, z) => centi.shot(x, z),
  jobs: { pack: () => jobs.pack(), take: (d, r, n) => jobs.take(d, r, n) },
  chat: (q, s) => {
    const e = q.e || q;
    if (!q.R) return;
    const a = hear(e.x, e.y + 1.5, e.z, q.R),
      d = a.d + a.hops * 3;
    if (d > 34) return;
    chatL.push([q.name, d < 15 ? s : [...s].map(c => (c === ' ' || Math.random() > (d - 15) / 21 ? c : '.')).join('')]);
    showChat();
  },
  ui: () => netUI(),
}); // too far off, and you only catch some of it
export function netUI() {
  if (!net) return;
  quietUI();
  const c = JOIN?.code || save.code,
    on = net.on;
  $('host').style.display = on || JOIN ? 'none' : '';
  $('joinf').style.display = on || JOIN ? 'none' : '';
  $('code').textContent = on ? c : '';
  $('copy').style.display = on ? '' : 'none';
  $('mic').style.display = on ? '' : 'none';
  $('mic').textContent = net.mic ? 'Turn microphone off' : 'Turn microphone on';
  const nm = [...net.ps.values()].map(q => q.name);
  $('nets').textContent = !on
    ? net.status === 'failed'
      ? 'Could not connect: ' + net.err
      : ''
    : nm.length
      ? 'In here with you: ' + nm.join(', ') + (game.begun ? '. Nothing stops while this menu is open.' : '')
      : JOIN
        ? 'Looking for your friend. They need to have their game open.'
        : 'Waiting for friends. Send them the code, or the link.';
  $('micb').style.display = on ? '' : 'none';
  $('micb').classList.toggle('on', net.mic);
  $('talkb').style.display = on ? '' : 'none';
}
export const link = () =>
  location.protocol === 'file:'
    ? save.code || JOIN?.code
    : location.origin + location.pathname + '?join=' + (JOIN?.code || save.code);
export async function talk() {
  try {
    const v = await net.talk();
    heard1(
      v
        ? 'Your microphone is on. The nearer they are, the better they hear you. So does everything else. If you are hurt, the game keeps 3 seconds of it, here and with your friends.'
        : 'Your microphone is off.',
    );
  } catch (e) {
    heard1(
      e?.name === 'NotAllowedError'
        ? 'Your browser is not letting the game use a microphone. You can still type.'
        : 'No microphone found. You can still type.',
    );
  }
}
const secret = makeSecret({
  out,
  dark: R => {
    const L = loaded.get(R.id);
    if (L) {
      L.fl = 240;
      L.deep = true;
      L.told = 1;
      L.gain = 0.015;
      L.out = uniforms.uT.value + 239;
    }
  },
  P: player,
  ents,
  bodies,
  loaded,
  vis,
  paths: () => game.paths,
  glow,
  clearSpot,
  centi,
  reach: reachOne,
  mass,
  gather: R => {
    const l = gather(R);
    if (l && !l.perm) {
      l.t = Math.max(l.t, 20);
      l.a = 1;
      l.life = Math.max(l.life, l.t + 90);
    }
    if (l) {
      l.pud = Math.max(l.pud, l.r * 1.6);
      l.mass = 0;
    }
    return l && mass.start(l.R, 17);
  },
  empty: () => empty(),
  leak: R => openLeak(R, 0, 120),
  wet: R => !!leaks.get(R.id),
  tall: k => NH[k],
  things: Object.keys(CARRY).filter(k => k !== 'supplies'),
  give: k => carry.give(k, (Math.random() * 97) | 0),
  wakeUp: () => {
    game.calm = 0;
    if (save.quiet) {
      save.quiet = 0;
      quietUI();
      store();
    }
  },
  put: (k, R, c) => {
    const e = new Ent(k, R, c.x, c.z);
    e.st = CALM[k] ?? (k === 1 ? 'pose' : 'wander');
    e.home = { x: c.x, y: e.y, z: c.z, R };
    e.rig.yaw = Math.random() * 6.28;
    if (!k) {
      e.rig.fold = 1;
      e.snd = sound.voice();
    }
    if (k === 13) {
      e.u.uVar.value = 4 + ((Math.random() * 4) | 0);
      e.pit = 0.8 + Math.random() * 0.5;
    }
    ents.push(e);
    return true;
  },
});
export function chatOpen(v, first = '') {
  const i = $('say');
  if (v && ((!net.on && !first) || !game.playing)) return;
  talkOn = v;
  i.classList.toggle('on', v);
  if (v) {
    for (const k in keys) keys[k] = 0;
    i.value = first;
    i.focus();
  } else i.blur();
}
export let talkOn = false;
$('say').addEventListener('keydown', e => {
  e.stopPropagation();
  if (e.code === 'Escape') {
    e.preventDefault();
    chatOpen(false);
  }
  if (e.key === 'Enter') {
    const v = $('say').value,
      s = hushed(v) ? secret(v) : net.on ? net.chat(v) : 0;
    if (s) {
      chatL.push(['You', s]);
      showChat();
      if (player.alive) player.still = Math.min(player.still, 0.05);
    }
    chatOpen(false);
  }
});
$('say').addEventListener('keyup', e => e.stopPropagation());
$('say').addEventListener('blur', () => {
  if (talkOn) chatOpen(false);
});
export function tags() {
  let i = 0;
  const box = $('tags');
  if (net.n)
    for (const q of net.ps.values()) {
      const e = q.e;
      if (!e || !e.m.visible || !vis.has(e.R.id) || Math.hypot(e.x - player.x, e.z - player.z) > 14) continue;
      tagv.set(e.x, e.y + q.eye + 0.38, e.z, 1).applyMatrix4(pv);
      if (tagv.w < 0.2 || !los(player.R, player.x, player.y + player.eye, player.z, e.x, e.y + 1.5, e.z)) continue;
      let s = box.children[i];
      if (!s) {
        s = document.createElement('span');
        box.append(s);
      }
      i++;
      if (s.textContent !== q.name) s.textContent = q.name;
      s.classList.toggle('on', q.said > 0.015);
      s.style.transform = `translate(${(((tagv.x / tagv.w + 1) / 2) * innerWidth).toFixed(1)}px,${(((1 - tagv.y / tagv.w) / 2) * innerHeight).toFixed(1)}px) translate(-50%,-100%)`;
      s.style.display = '';
    }
  for (; i < box.children.length; i++) box.children[i].style.display = 'none';
}
