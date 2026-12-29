// Furniture as lists of primitive parts in local space (x right, y up, z = the way it faces).
export const M = { paint: 0, carpet: 1, concrete: 2, lino: 3, wood: 4, tile: 5, plaster: 6, ply: 7, plastic: 8, metal: 9, fabric: 10, screen: 11, light: 12, leaf: 13, sign: 14, board: 15, dado: 16, slat: 17, paper: 18, glow: 19, grille: 20 };
const box = (x, y, z, w, h, d, m, c, o = {}) => ({ x, y, z, w, h, d, m, c, ...o });
const cyl = (x, y, z, r, h, m, c, o = {}) => ({ x, y, z, w: r * 2, h, d: r * 2, m, c, cyl: 1, ...o });
const WHITE = [.78, .78, .76], DARK = [.05, .05, .055], STEEL = [.42, .43, .44], OAK = [.62, .49, .34];
const FAB = [[.30, .35, .36], [.42, .40, .36], [.24, .30, .27], [.46, .42, .33], [.29, .30, .38]];
export const PROPS = {
  desk(v) { const p = [box(0, .73, 0, 1.5, .035, .74, M.ply, v & 1 ? WHITE : OAK)]; for (const x of [-.7, .7]) for (const z of [-.32, .32]) p.push(box(x, 0, z, .04, .73, .04, M.metal, WHITE)); p.push(box(0, .5, -.33, 1.36, .2, .02, M.metal, WHITE)); return p; },
  monitor(v) { return [box(0, 0, -.06, .24, .015, .17, M.metal, STEEL), box(0, 0, -.09, .04, .3, .03, M.metal, STEEL), box(0, .17, -.05, .6, .35, .025, M.plastic, DARK), box(0, .182, -.036, .575, .325, .004, M.screen, v % 7 === 0 ? [.75, .82, .85] : [.012, .013, .015]), box(0, 0, .19, .42, .018, .13, M.plastic, WHITE)]; },
  chair(v) { const c = FAB[v % 5], p = [box(0, .43, 0, .48, .07, .46, M.fabric, c), box(0, .56, -.23, .44, .5, .05, M.fabric, c), box(0, .38, -.25, .06, .3, .03, M.plastic, DARK), cyl(0, .08, 0, .025, .36, M.metal, STEEL)]; for (let i = 0; i < 3; i++) p.push(box(0, .05, 0, .6, .03, .045, M.plastic, DARK, { yaw: i * Math.PI / 3 })); return p; },
  stool(v) { const p = [box(0, .44, 0, .4, .03, .4, M.ply, OAK), box(0, .47, -.185, .4, .38, .025, M.ply, OAK)]; for (const x of [-.17, .17]) for (const z of [-.17, .17]) p.push(box(x, 0, z, .03, .44, .03, M.metal, DARK)); return p; },
  table(v) { const p = [box(0, .71, 0, 2.6, .04, 1.05, M.ply, v & 1 ? OAK : WHITE)]; for (const x of [-.95, .95]) p.push(box(x, 0, 0, .07, .71, .6, M.metal, DARK)); return p; },
  sofa(v) { const c = FAB[v % 5]; return [box(0, .1, 0, 1.9, .3, .85, M.fabric, c, { s: 1 }), box(0, .4, -.33, 1.9, .42, .2, M.fabric, c), box(-.87, .4, .04, .16, .2, .8, M.fabric, c), box(.87, .4, .04, .16, .2, .8, M.fabric, c), box(-.39, .4, .08, .76, .12, .66, M.fabric, c), box(.39, .4, .08, .76, .12, .66, M.fabric, c)]; },
  bed(v) { return [box(0, .12, 0, 1.0, .2, 2.0, M.ply, OAK), box(0, .32, 0, .96, .2, 1.94, M.fabric, [.74, .73, .69]), box(0, .4, .3, 1.02, .14, 1.36, M.fabric, FAB[v % 5]), box(0, .52, -.76, .6, .1, .36, M.fabric, [.8, .79, .76]), box(0, 0, -1.0, 1.0, .85, .04, M.ply, OAK)]; },
  wardrobe() { return [box(0, 0, 0, 1.1, 2.0, .56, M.ply, OAK), box(-.27, .06, .29, .52, 1.88, .015, M.ply, [.66, .53, .38]), box(.27, .06, .29, .52, 1.88, .015, M.ply, [.66, .53, .38]), box(-.05, .95, .305, .015, .2, .02, M.metal, STEEL), box(.05, .95, .305, .015, .2, .02, M.metal, STEEL)]; },
  lamp(v, lit) { return [cyl(0, 0, 0, .15, .02, M.metal, DARK), cyl(0, 0, 0, .012, 1.45, M.metal, DARK), cyl(0, 1.38, 0, .19, .27, lit ? M.glow : M.fabric, [.78, .74, .64])]; },
  cabinet() { const p = [box(0, 0, 0, .48, 1.32, .6, M.metal, [.55, .57, .54])]; for (let i = 0; i < 4; i++) p.push(box(0, .03 + i * .325, .305, .45, .3, .012, M.metal, [.6, .62, .59]), box(0, .24 + i * .325, .318, .12, .015, .016, M.metal, DARK)); return p; },
  booth() { const c = [.34, .37, .36]; return [box(0, 0, -.48, 1.1, 2.2, .05, M.slat, c), box(-.53, 0, 0, .05, 2.2, 1, M.slat, c), box(.53, 0, 0, .05, 2.2, 1, M.slat, c), box(0, 2.15, 0, 1.1, .06, 1, M.plastic, DARK), box(0, .95, -.28, .98, .03, .36, M.ply, OAK), cyl(0, 0, .1, .17, .55, M.fabric, FAB[1])]; },
  plant(v) { const p = [cyl(0, 0, 0, .2, .4, M.plastic, WHITE), cyl(0, .38, 0, .18, .01, M.concrete, [.1, .08, .06])]; for (let i = 0; i < 13; i++) { const a = i * 2.4 + v, r = .025 + (i % 5) * .024; p.push(box(Math.sin(a) * r, .38, Math.cos(a) * r, .05, .42 + (i * 7 % 6) * .09, .006, M.leaf, i % 3 ? [.075, .13, .07] : [.11, .16, .08], { yaw: a, n: 1 })); } return p; },
  counter() { return [box(0, .1, 0, 2.4, .78, .6, M.paint, WHITE), box(0, .88, .01, 2.44, .035, .64, M.concrete, [.5, .5, .48]), box(0, 1.5, -.12, 2.4, .7, .34, M.ply, OAK), box(.5, .905, 0, .5, .02, .38, M.metal, STEEL), box(.5, .92, -.2, .03, .28, .03, M.metal, STEEL), box(.5, 1.18, -.12, .025, .025, .18, M.metal, STEEL)]; },
  fridge() { return [box(0, 0, 0, .7, 1.86, .68, M.metal, WHITE), box(0, .04, .345, .68, 1.12, .015, M.metal, [.8, .8, .79]), box(0, 1.19, .345, .68, .64, .015, M.metal, [.8, .8, .79]), box(-.28, .75, .37, .025, .35, .03, M.metal, STEEL)]; },
  cooler() { return [box(0, 0, 0, .32, 1, .32, M.plastic, WHITE), cyl(0, 1, 0, .135, .42, M.plastic, [.5, .62, .68])]; },
  whiteboard() { return [box(0, .9, .02, 2.2, 1.15, .02, M.plastic, [.86, .87, .87]), box(0, .87, .05, 2.2, .025, .07, M.metal, STEEL)]; },
  bench(v) { return [box(0, .4, 0, 1.8, .05, .42, M.ply, OAK), box(-.7, 0, 0, .05, .4, .36, M.metal, DARK), box(.7, 0, 0, .05, .4, .36, M.metal, DARK)]; },
  clock() { return [box(0, 0, .02, .32, .32, .035, M.plastic, DARK, { round: 1 }), box(0, 0, .041, .28, .28, .004, M.plastic, WHITE), box(-.03, .15, .045, .1, .012, .003, M.plastic, DARK), box(0, .15, .045, .008, .1, .003, M.plastic, DARK)]; },
  sign(v) { return [box(0, 0, .015, .62, .155, .02, M.sign, [.8, .8, .78], { sign: v })]; },
  neon(v) { return [box(0, 0, .02, 2.4, .6, .01, M.sign, [.8, .8, .78], { sign: v })]; },
  blind(v) { return [box(0, 0, .015, .9, 2.04, .03, M.ply, v & 1 ? [.55, .58, .55] : OAK), box(-.47, 0, .02, .06, 2.1, .045, M.paint, WHITE), box(.47, 0, .02, .06, 2.1, .045, M.paint, WHITE), box(0, 2.04, .02, 1.0, .06, .045, M.paint, WHITE), box(v & 2 ? .36 : -.36, .98, .05, .11, .02, .03, M.metal, STEEL)]; },
  rail(v) { return [box(0, 0, .07, 1.9, .045, .04, M.ply, OAK), box(-.7, -.03, .03, .03, .03, .07, M.metal, STEEL), box(.7, -.03, .03, .03, .03, .07, M.metal, STEEL)]; },
  // greeble
  socket() { return [box(0, 0, .006, .085, .085, .012, M.plastic, WHITE), box(-.014, .035, .013, .006, .018, .002, M.plastic, DARK), box(.014, .035, .013, .006, .018, .002, M.plastic, DARK)]; },
  switch() { return [box(0, 0, .006, .085, .085, .012, M.plastic, WHITE), box(0, .024, .015, .03, .04, .01, M.plastic, [.7, .7, .68])]; },
  thermostat() { return [box(0, 0, .012, .11, .08, .024, M.plastic, WHITE), box(-.02, .025, .0245, .045, .03, .002, M.screen, [.012, .013, .015])]; },
  vent(v) { return [box(0, 0, .008, .62, .34, .016, M.metal, [.62, .63, .6]), box(0, .025, .018, .56, .29, .006, 20, [.55, .56, .53])]; },
  panel(v) { return [box(0, 0, .006, .5, .7, .012, M.metal, [.6, .61, .58]), box(.2, .34, .014, .02, .035, .008, M.metal, DARK)]; },
  conduit(v) { const p = [cyl(0, 0, .03, .013, 2.05, M.metal, [.55, .56, .55]), box(0, 1.0, .03, .11, .11, .05, M.metal, [.5, .51, .5])]; if (v & 1) p.push(cyl(.05, 0, .03, .013, 2.05, M.metal, [.55, .56, .55])); for (const y of [.3, 1.7]) p.push(box(.02, y, .015, .1, .02, .03, M.metal, DARK)); return p; },
  extinguisher() { return [cyl(0, 0, .1, .07, .42, M.metal, [.62, .63, .61]), cyl(0, .42, .1, .025, .07, M.metal, DARK), box(0, .47, .13, .035, .025, .12, M.plastic, DARK), box(0, .1, .015, .1, .3, .02, M.metal, DARK)]; }, // not red. nothing here is allowed to be red
  camera() { return [box(0, 0, .04, .05, .05, .08, M.metal, WHITE), box(0, -.03, .13, .07, .065, .15, M.plastic, WHITE), cyl(0, -.02, .2, .02, .03, M.screen, [.012, .013, .015])]; },
  exit() { return [box(0, 0, .03, .42, .17, .05, M.plastic, [.10, .30, .19]), box(0, .02, .056, .37, .13, .002, M.screen, [.55, .8, .66])]; },
  sprinkler() { return [cyl(0, -.012, 0, .035, .012, M.metal, WHITE), cyl(0, -.05, 0, .009, .04, M.metal, STEEL), cyl(0, -.056, 0, .02, .004, M.metal, STEEL)]; },
  smoke() { return [cyl(0, -.035, 0, .055, .035, M.plastic, WHITE), cyl(0, -.045, 0, .03, .01, M.plastic, [.6, .6, .58])]; },
  diffuser() { return [box(0, -.012, 0, .58, .012, .58, M.metal, [.68, .69, .66]), box(0, -.022, 0, .42, .01, .42, M.metal, [.5, .51, .49]), box(0, -.03, 0, .24, .008, .24, M.metal, [.62, .63, .6])]; },
  duct(v) { const L = 2 + v % 4; return [cyl(0, 0, 0, .001, .001, M.metal, STEEL), box(0, -.42, 0, L, .32, .4, M.metal, [.52, .54, .54], { big: 1 }), ...Array.from({ length: L }, (_, i) => box(i - L / 2 + .5, -.43, 0, .03, .34, .42, M.metal, [.45, .47, .47])), box(-L / 2 + .3, -.42, 0, .02, .42, .02, M.metal, DARK), box(L / 2 - .3, -.42, 0, .02, .42, .02, M.metal, DARK)]; },
  tray(v) { const p = [box(0, -.3, -.12, 3, .05, .012, M.metal, STEEL), box(0, -.3, .12, 3, .05, .012, M.metal, STEEL)]; for (let i = 0; i < 7; i++) p.push(box(-1.35 + i * .45, -.3, 0, .02, .012, .24, M.metal, STEEL)); for (let i = 0; i < 4; i++) p.push(box(0, -.285, -.075 + i * .045, 3, .022, .022, M.plastic, i === v % 4 ? [.16, .22, .3] : DARK)); for (const x of [-1.2, 1.2]) p.push(box(x, -.3, 0, .012, .3, .012, M.metal, DARK)); return p; },
  papers(v) { return Array.from({ length: 2 + v % 5 }, (_, i) => box(Math.sin(i * 2.4 + v) * .25 * i * .4, .002 + i * .002, Math.cos(i * 2.4 + v) * .2 * i * .4, .21, .001, .297, M.plastic, [.74, .74, .71], { yaw: i * 1.7 + v })); },
  mug(v) { return [cyl(0, 0, 0, .04, .09, M.plastic, v & 1 ? WHITE : [.25, .33, .35]), box(.05, .02, 0, .03, .05, .01, M.plastic, v & 1 ? WHITE : [.25, .33, .35])]; },
  bin(v) { return [cyl(0, 0, 0, .14, .32, M.plastic, DARK)]; },
  boxes(v) { return [box(0, 0, 0, .5, .36, .4, M.ply, [.5, .38, .25]), box(.05, .36, 0, .42, .3, .36, M.ply, [.52, .4, .27], { yaw: .3 })]; },
};
export const FOOT = { desk: [1.5, .74], chair: [.5, .5], stool: [.4, .4], table: [2.6, 1.05], sofa: [1.9, .85], bed: [1.0, 2.0], wardrobe: [1.1, .56], lamp: [.3, .3], cabinet: [.48, .6], booth: [1.1, 1.0], plant: [.4, .4], counter: [2.4, .62], fridge: [.7, .7], cooler: [.32, .32], bench: [1.8, .42], boxes: [.5, .4] };
// The building's grasp of language is nearly right.
export const SIGNS = ['Meeting Room 4', 'Meeting Room 4', 'Please Be Here', 'Reception  \u2192', 'Quiet Working', 'Quiet', 'Stairs (Down)', 'Other People', 'Kitchen 2 of 1', 'Collaboration', 'Visitors Only', 'Ground Floor 9', 'Return to Desk', 'Mostly Safe', 'Way Out  \u21BA', 'Room'];
export const NEON = ['welcome back again', 'do what you were', 'good people', 'we are nearly here'];
