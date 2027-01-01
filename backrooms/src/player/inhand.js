// What you are holding up in front of you: the camera, the map, the notebook. Each says here how it is put away, so that anything can
// put it away without knowing how: lower('map').
const away = new Map();

export const lowers = (what, how) => away.set(what, how);

export function lower(...what) {
  for (const w of what) away.get(w)?.();
}
