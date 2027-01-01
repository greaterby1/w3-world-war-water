// Every value that changes while the game runs and that more than one file needs. Nothing else is shared and changing.
// Things with an identity of their own (the player, the creatures, the loaded rooms) live in the file that looks after them.
export const game = {
  // app/save.js
  leaving: false,

  // render/renderer.js
  rt: undefined,
  aoT: undefined,
  aoS: undefined,
  bloom: undefined,
  scale: undefined,

  // render/frame.js
  tris: 0,

  // live/streaming.js
  queue: undefined,

  // live/distances.js
  paths: undefined,

  // creatures/senses.js
  calm: 0,
  gT: -1,

  // creatures/pathing.js
  pacing: null,

  // creatures/screamer.js
  dazeT: 9,
  dazeK: 0,

  // people/scouts.js
  scouts: undefined,
  scT: 0,
  outT: 25,

  // people/soldiers.js
  soldT: 0,
  sold0: 0,

  // director/director.js
  hush: 0,
  dread: 0,

  // player/controls.js
  playing: false,
  begun: false,
  slept: false,

  // camp/arrival.js
  seal: 0, // the steel door is still standing open behind you: 1 for you, 2 for somebody coming after
  lostN: 0,
  lostBy: 0,

  // camp/settling.js
  moveT: 75,
  patT: 0,

  // ui/notebook.js
  bookT: 0,

  // app/systems.js
  gone0: 0,

  // director/wrongness.js
  tear: 0,
  fallen: 0,

  // player/life.js
  hpS: -1,
  fade: 0,
  fadeTo: 1,
  dying: 0,

  // player/simulate.js
  last: 0,
  slow: 0,
  fcount: 0,
  ft: 0,
  expo: 1,
  prevR: null,

  // ui/map-screen.js
  mapZ: 9,
  mapT: 0,

  // sound/acoustics.js
  wait: true,
  sT: 0,
  sT0: 0,
  heardAt: undefined,

  // app/crash-card.js
  longest: 0,
  beatT: 0,

  // ui/meter-screen.js
  meterT: 0,
};
