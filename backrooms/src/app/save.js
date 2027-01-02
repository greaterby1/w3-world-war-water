// Saves, worlds and the web address.
import { wipe } from '../ui/shots.js';
import { setSeed } from '../core/rng.js';
import { World } from '../world/gen/world.js';
import { readCode } from '../net/net.js';
import { game } from './state.js';

export const $ = id => document.getElementById(id),
  clamp = (v, a, b) => (v < a ? a : v > b ? b : v),
  query = new URLSearchParams(location.search),
  TOUCH = matchMedia('(pointer:coarse)').matches;
// ---- save
// Every world you have started is kept under its own key, and AT says which one you are in. The first one has no id
const BUILD = '2';
{
  // the building itself was rebuilt, so what was saved about the old one means nothing now. Your settings stay
  try {
    const L = localStorage,
      B = 'last-dry-place-2';
    /* the old game, in old.html, keeps its own saves under the old name */ if (L.getItem(B + ':v') !== BUILD) {
      const at = L.getItem(B + ':at'),
        old = JSON.parse(L.getItem(at ? B + ':w' + at : B) || L.getItem(B) || L.getItem('last-dry-place') || 'null'),
        pre = {};
      for (const k of ['sens', 'vol', 'bri', 'fov', 'sway', 'q', 'name', 'tint', 'ear', 'hit'])
        if (old?.[k] !== undefined) pre[k] = old[k];
      for (const k of Object.keys(L)) if ((k === B || k.startsWith(B + ':')) && k !== B + ':log') L.removeItem(k);
      if (old) {
        L.setItem(
          B,
          JSON.stringify({
            seed: (Math.random() * 1e9) | 0,
            n: 1,
            stain: 0,
            dead: [],
            edits: {},
            sens: 1,
            vol: 0.85,
            bri: 1,
            ...pre,
          }),
        );
        wipe();
      }
      L.setItem(B + ':v', BUILD);
    }
  } catch {}
}
export const HOME_KEY = 'last-dry-place-2',
  AT = HOME_KEY + ':at',
  get = k => {
    try {
      return localStorage.getItem(k);
    } catch {
      return null;
    }
  },
  worldKey = w => (w ? HOME_KEY + ':w' + w : HOME_KEY),
  WID = (w => (w && get(worldKey(w)) ? w : ''))(get(AT)),
  MINE = worldKey(WID),
  PREFS = ['sens', 'vol', 'bri', 'fov', 'sway', 'q', 'name', 'tint', 'ear', 'hit'];
export const JOIN = readCode(query.get('join')),
  KEY = JOIN ? HOME_KEY + ':' + JOIN.code : MINE;
export let save = null;
try {
  save = JSON.parse(localStorage.getItem(KEY));
} catch {}
if (JOIN && !save) {
  save = { seed: JOIN.seed, n: 1, stain: 0, dead: [], edits: {}, sens: 1, vol: 0.85, bri: 1 };
  try {
    const h = JSON.parse(localStorage.getItem(MINE));
    for (const k of PREFS) if (h?.[k] !== undefined) save[k] = h[k];
  } catch {}
} /* a friend's building is kept apart from your own */
if (!save || (query.has('seed') && !JOIN))
  save = {
    seed: query.has('seed') ? +query.get('seed') : (Math.random() * 1e9) | 0,
    n: 1,
    stain: 0,
    dead: [],
    edits: {},
    sens: 1,
    vol: 0.85,
    bri: 1,
  };
export const store = () => {
  if ((query.has('seed') && !JOIN) || game.leaving) return;
  save.at = Date.now();
  try {
    localStorage.setItem(KEY, JSON.stringify(save));
  } catch {}
};

setSeed(save.seed);
export const world = new World();
save.edits ||= {};
if ((save.gen || 0) < 12) {
  /* it is a different building: what was known about the old one is no use in this one. What was in your pockets still is */ if (
    save.gen ||
    save.x !== undefined
  ) {
    save.edits = {};
    save.dead = [];
    for (const k of [
      'x',
      'y',
      'z',
      'map',
      'lit',
      'taken',
      'loose',
      'lads',
      'turned',
      'jobs',
      'wedges',
      'job',
      'signs',
      'zones',
      'harbors',
      'berth',
      'snaps',
    ])
      delete save[k];
    for (const k in save.sold || {}) if (k[0] !== 'c') delete save.sold[k];
    save.intro = 1;
  }
  save.gen = 12;
}
save.fov ||= 62;
save.sway ??= 0.7;
Object.assign(world.edits, save.edits);
Object.assign(world.lit, (save.lit ||= {}));
