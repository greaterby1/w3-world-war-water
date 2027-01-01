import { setSeed } from '../core/rng.js';
import { World } from '../world/gen/world.js';
import { genChunk } from '../world/gen/chunk.js';
import { bakeRoom } from './bake/room.js';
import { meshBody } from '../bodies/body.js';
import { thin } from '../core/thin.js';
import { warmMall } from '../world/fold.js';
let W,
  near = null,
  idle = 0;
const rest = () => {
  idle = 0;
  if (near && warmMall(near, 150)) idle = setTimeout(rest, 3);
};
self.onmessage = e => {
  const m = e.data;
  if (m.seed !== undefined) {
    setSeed(m.seed);
    W = new World();
    return;
  }
  if (m.body !== undefined) {
    const raw = meshBody(m.body),
      send = b =>
        postMessage({ body: m.body, ...b }, [
          b.pos.buffer,
          b.nor.buffer,
          b.W.buffer,
          b.C.buffer,
          b.I.buffer,
          ...(b.F ? [b.F.buffer] : []),
          ...(b.G ? [b.G.buffer] : []),
          ...(b.H ? [b.H.buffer] : []),
        ]);
    thin(m.body, raw)
      .catch(() => raw)
      .then(send);
    return;
  }
  if (m.chunk) {
    const c = genChunk(...m.chunk);
    postMessage({ chunk: c });
    if (!W.m.has(c.ci + ',' + c.cj + (c.k ? ',' + c.k : ''))) W.adopt(c);
    return;
  } // drawing up the next block before anybody gets there
  if (m.lit) {
    for (const k in m.lit) W.power(k, m.lit[k]);
    return;
  }
  if (m.taken) {
    W.take(...m.taken);
    return;
  }
  if (m.all) {
    for (const [r, i] of m.all) W.take(r, i);
    return;
  }
  if (m.edits) {
    for (const k in m.edits) W.reroll(k, m.edits[k]);
    return;
  }
  if (m.id) {
    near = { x: m.x, z: m.z };
    idle ||= setTimeout(rest, 30);
  }
  try {
    W.prune(m.x, m.z, 190);
    if (m.boom) throw new Error('test');
    if (m.plain) W.room(m.id).props = [];
    const r = bakeRoom(W, m.id),
      t = [r.lm.buffer, r.mesh.v.buffer, r.mesh.i.buffer];
    if (r.glass) t.push(r.glass.v.buffer, r.glass.i.buffer);
    postMessage(r, t);
  } catch (x) {
    postMessage({ fail: m.id, why: String(x?.stack || x).slice(0, 300) });
  }
};
