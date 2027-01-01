// What the creatures too big for an ordinary body have in common.

// how far off somebody else playing can be heard, from what is known about them
export const loudness = q => Math.max((q.loud || 0) * 17, q.still > 0.15 ? 0 : q.run ? 12 : q.crouch > 0.5 ? 1.3 : 4.2);

// takes a body made of many copies of a few parts off the graphics card. M: { all: the meshes, mat: what they share }
export function scrap(scene, M) {
  for (const m of M.all) {
    scene.remove(m);
    m.geometry.dispose();
    m.dispose();
  }
  M.mat.dispose();
}
