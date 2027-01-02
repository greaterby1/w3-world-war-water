// What click and E do.
import * as sound from '../sound/audio.js';
import { save } from '../app/save.js';
import { player, ents } from '../live/here.js';
import { hide, hole, unhide } from './hiding.js';
import { note } from '../app/log.js';
import { aimed, reach } from './aim.js';
import { atBoard, handIn } from '../camp/board.js';
import { ctlAt, throwIt } from '../live/power.js';
import { HOSTILE } from '../creatures/kinds.js';
import { carry, shop, fans, fight } from '../app/kit.js';
import { say } from '../ui/say.js';
import { lower } from './inhand.js';
import { atPortal } from '../camp/harbors.js';
import { showBook } from '../ui/notebook.js';

export function act() {
  // E only ever hits things. You can keep filming while you do
  if (player.hid) return;
  if (carry.small && !player.grab) return carry.toss();
  fight.click();
}
export function kicked() {
  // a door, with a boot or a chair: open, whatever was behind it, or shut. true if there was one
  const d = aimed();
  if (!d) return false;
  const o = d.o,
    dx = o.x - player.x,
    dz = o.z - player.z,
    l = Math.hypot(dx, dz) || 1;
  if (l > 1.75) return false;
  const a = { x: o.x, y: o.yf + 1, z: o.z, d: 1.5, hops: 0.6 };
  d.j = 1.6;
  save.kicked = 1;
  if (d.lock || (d.to < 0.3 && carry.brace(o))) {
    sound.distant('knock', a);
    if (!d.lock && !shop.wedged(o.id)) carry.budge(o);
    else say(d.lock ? 'It does not give.' : 'The wedge is holding it.', 1500);
    return true;
  }
  sound.distant('slam', a);
  if (d.to >= 0.3) {
    d.to = 0.01;
    return true;
  }
  d.to = 1.51;
  d.slam = 1;
  /* not quite the usual, so that friends hear it was kicked */ note('door kicked');
  for (const e of [...ents]) {
    const x = e.x - o.x,
      z = e.z - o.z;
    if (
      !e.dead &&
      !e.pl &&
      HOSTILE(e.kind) &&
      Math.abs(e.y - o.yf) < 1 &&
      Math.hypot(x, z) < 1.15 &&
      (x * dx + z * dz) / l > -0.1
    )
      fight.blow(e, 0, player.x, player.z);
  }
  return true;
}
export function use() {
  if (player.hid) return unhide();
  if (player.grab) return fight.struggle();
  if (!player.alive) return;
  if (carry.held && !(aimed() && !carry.brace(aimed().o))) return carry.drop();
  if (atBoard()) return handIn();
  {
    const g = shop.at();
    if (g) return shop.buy(g);
  }
  const sw = ctlAt();
  if (sw) return throwIt(sw);
  {
    const f = fans.at();
    if (f) return fans.flip(f);
  }
  const g = reach();
  if (g) {
    lower('camera');
    return carry.take(g);
  }
  const w = hole(),
    d =
      w &&
      !(
        aimed()?.o &&
        Math.hypot(aimed().o.x - player.x, aimed().o.z - player.z) < Math.hypot(w.x - player.x, w.z - player.z)
      )
        ? null
        : aimed();
  if (w && !d) return hide(w);
  if (d?.lock && atPortal()) return showBook(true, 'harbors');
  if (d?.lock) {
    sound.distant('knock', { x: d.o.x, y: d.o.yf + 1, z: d.o.z, d: 2, hops: 0.6 });
    return;
  }
  if (d && carry.brace(d.o)) {
    if (shop.wedged(d.o.id)) return say(`The wedge is holding it. ${shop.left(d.o.id)} seconds.`, 1500);
    d.j = 0.6;
    sound.distant('knock', { x: d.o.x, y: d.o.yf + 1, z: d.o.z, d: 2, hops: 0.6 });
    say('Something is against the other side.', 1500);
    return;
  }
  if (d) {
    const op = d.to < 0.3;
    d.to = op ? 1.5 : player.run || player.wound > 0 ? 0.01 : 0;
    /* not quite nought means it was thrown shut, and friends hear that too */ sound.step(4, 1);
    if (op) sound.distant('door', { x: d.o.x, y: d.o.yf + 1, z: d.o.z, d: 3, hops: 1.4 });
  }
}
