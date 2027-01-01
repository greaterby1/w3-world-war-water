// How far from camp a room is, and what that means for what may be in it.
import { world, JOIN, save } from '../app/save.js';
import { rng } from '../core/rng.js';
import { net } from '../app/kit.js';

// How many doorways from the camp a room is. Near it there is almost nothing; what screams and what stalks only live ten rooms out and beyond
export const FAR = 10;

export const RARE = 0.63;

export const STILL = 0.68;

export let outMap = null;

export function out(R) {
  if (!outMap) {
    const c = world.chunk(0, 0).rooms.find(q => q.camp);
    outMap = new Map([[c.id, 0]]);
    let q = [c];
    for (let h = 1; h < FAR; h++) {
      const n = [];
      for (const A of q)
        for (const o of A.opens) {
          if (!o.pass) continue;
          const N = world.other(A, o);
          if (N && !outMap.has(N.id)) {
            outMap.set(N.id, h);
            n.push(N);
          }
        }
      q = n;
    }
  }
  return outMap.get(R.id) ?? FAR;
}

export function lives(R, wild) {
  const h = out(R);
  return rng(R.rs + 77).r(0, 1) < (h < 4 ? 0 : h < FAR ? (wild ? 0 : 0.22) : wild ? 0.6 : 0.8) * RARE;
}

// the swollen is one in seven
export const rainKind = v => (v < 0.43 ? 7 : v < 0.86 ? 9 : 8);

// explorer mode: alone, with nothing else in here but the staff
export const quiet = () => !!save.quiet && !JOIN && !net.on;
