// Getting the graphics card ready. The first time a kind of thing is drawn, the card has to work out how, and the picture stands still while it does.
// So everything that could turn up later, the flashlight's shadows first of all, is shown to it while the loading screen is still up.
import * as THREE from 'three';
import { amb6 } from '../live/streaming.js';
import { game } from '../app/state.js';
import * as S from './shaders.js';
import { camera, mk, renderer } from './renderer.js';
import { mCast, mCastI, mDepth, rtF } from './frame.js';

let did = 0;
export const kept = []; // thrown away, the card would forget them again
export function warmAll() {
  if (did) return;
  did = 1;
  const g = new THREE.BufferGeometry(),
    both = { side: THREE.DoubleSide },
    thin = { transparent: true, depthWrite: false },
    glow = { ...thin, blending: THREE.AdditiveBlending },
    amb = () => ({ uAmb: { value: amb6() } }),
    flesh = () => ({
      uB: { value: new Float32Array(384) },
      ...amb(),
      uKind: { value: 0 },
      uVar: { value: 0 },
      uSoak: { value: 1 },
      uSuit: { value: -1 },
      uEy: { value: [0, 1, 2].map(() => new THREE.Vector4()) },
    }),
    dots = new THREE.BufferGeometry(),
    specks = m => new THREE.Points(dots, m),
    plain = m => new THREE.Mesh(g, m),
    many = m => new THREE.InstancedMesh(g, m, 1),
    show = (list, to) => {
      const s = new THREE.Scene();
      s.add(...list);
      renderer.setRenderTarget(to);
      renderer.compile(s, camera);
      kept.push(s);
    };
  for (const k of ['position', 'normal']) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(9), 3));
  dots.setAttribute('position', g.attributes.position);
  const pain = { uPain: { value: 0 } };
  show([plain(mCast), many(mCastI), plain(mDepth), plain(mk(S.fleshVS, S.castFS, flesh()))], rtF);
  show(
    [
      plain(mk(S.fleshVS, S.fleshFS, flesh())),
      plain(mk(S.fleshVS, S.fleshFS, flesh(), thin)),
      plain(mk(S.doorVS, S.doorFS, amb())),
      plain(mk(S.doorVS, S.doorFS, amb(), both)),
      plain(mk(S.roomVS, S.glassFS, { uAvg: { value: 0 }, uGain: { value: 1 } }, { ...thin, ...both })),
      plain(mk(S.trailVS, S.trailFS, {}, { ...thin, ...both })),
      plain(mk(S.gateVS, S.flashFS, {}, { ...glow, ...both })),
      many(mk(S.centiVS, S.centiFS, pain)),
      many(mk(S.centiVS, S.centiFS, pain, both)),
      specks(mk(S.moteVS, S.moteFS, { uPx: { value: 720 } }, glow)),
      specks(mk(S.eyeVS, S.eyeFS, { uPx: { value: 720 } }, glow)),
      many(mk(S.fanVS, S.fanFS, {}, { ...thin, ...both })),
    ],
    game.rt,
  );
  renderer.setRenderTarget(null);
}
