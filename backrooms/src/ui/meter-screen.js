// The F8 numbers.
import * as THREE from 'three';
import { game } from '../app/state.js';
import { $ } from '../app/save.js';
import { uniforms } from '../render/renderer.js';
import { meter } from '../render/frame.js';
import { loaded } from '../live/streaming.js';
import { vis } from '../render/visibility.js';
import { ents } from '../creatures/senses.js';
import { say } from '../camp/arrival.js';
import { net } from '../net/session.js';
import { card } from '../app/crash-card.js';

// when there is room to spare it asks for a little more picture; if that costs too much it goes back and waits longer before asking again
export const seenM = new THREE.Matrix4(),
  seenF = new THREE.Frustum(),
  seenS = new THREE.Sphere();
export const tune = { easy: 0, rest: 8, from: 0, age: 0 };
export let meterOn = false;
export const mstat = () => ({
  scale: game.scale,
  dots: game.rt.width + 'x' + game.rt.height,
  screen: innerWidth + 'x' + innerHeight,
  tris: game.tris,
  loaded: loaded.size,
  seen: vis.size,
  ents: ents.length,
  friends: net.n || 0,
  shadows: uniforms.uFg.value,
  card,
  cores: navigator.hardwareConcurrency,
  browser: navigator.userAgent,
});
addEventListener('keydown', async e => {
  if (e.code !== 'F8' || e.repeat) return;
  e.preventDefault();
  meterOn = !meterOn;
  game.meterT = 0;
  $('meter').hidden = !meterOn;
  if (meterOn) return;
  try {
    await navigator.clipboard.writeText(JSON.stringify(meter.report(mstat()), null, 1));
    say('Copied. Paste it to whoever is fixing the game.', 4000);
  } catch {
    say('This browser would not let it be copied.', 3000);
  }
});
