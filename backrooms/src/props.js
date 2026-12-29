// Furniture as lists of primitive parts in local space (x right, y up, z = the way it faces).
export const M = { paint: 0, carpet: 1, concrete: 2, lino: 3, wood: 4, tile: 5, plaster: 6, ply: 7, plastic: 8, metal: 9, fabric: 10, screen: 11, light: 12, leaf: 13, sign: 14, board: 15, dado: 16, slat: 17 };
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
  lamp() { return [cyl(0, 0, 0, .15, .02, M.metal, DARK), cyl(0, 0, 0, .012, 1.45, M.metal, DARK), cyl(0, 1.38, 0, .19, .27, M.fabric, [.78, .74, .64])]; },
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
  boxes(v) { return [box(0, 0, 0, .5, .36, .4, M.ply, [.5, .38, .25]), box(.05, .36, 0, .42, .3, .36, M.ply, [.52, .4, .27], { yaw: .3 })]; },
};
export const FOOT = { desk: [1.5, .74], chair: [.5, .5], stool: [.4, .4], table: [2.6, 1.05], sofa: [1.9, .85], bed: [1.0, 2.0], wardrobe: [1.1, .56], lamp: [.3, .3], cabinet: [.48, .6], booth: [1.1, 1.0], plant: [.4, .4], counter: [2.4, .62], fridge: [.7, .7], cooler: [.32, .32], bench: [1.8, .42], boxes: [.5, .4] };
// The building's grasp of language is nearly right.
export const SIGNS = ['Meeting Room 4', 'Meeting Room 4', 'Please Be Here', 'Reception  \u2192', 'Quiet Working', 'Quiet', 'Stairs (Down)', 'Other People', 'Kitchen 2 of 1', 'Collaboration', 'Visitors Only', 'Ground Floor 9', 'Return to Desk', 'Mostly Safe', 'Way Out  \u21BA', 'Room'];
export const NEON = ['welcome back again', 'do what you were', 'good people', 'we are nearly here'];
