// Everything you can hear, and all the rest of the game needs to know about it. Nothing here is a recording: it is all worked out as it plays.
// The sound card: starting it, the volume, and the small tools every sound is built with
export { live, volume, suspend, init } from './engine.js';
// What the room you are in does to a sound: its echo, its tone, and how frightened it is
export { room, mood, listener } from './room.js';
// Where a sound is. Distance, doorways, how many can play at once, and one mouth to a creature
export { count } from './place.js';
// Everything out there that has a throat
export {
  warn,
  growl,
  hiss,
  gurgle,
  mumble,
  crackle,
  wail,
  blast,
  inhale,
  voice,
  tick,
  stomp,
  retch,
  spew,
  pat,
  knuckle,
  plant,
  gape,
  creak,
  breathe,
  gnash,
} from './creatures.js';
// Staff, friends and you: voices that belong to somebody
export {
  shout,
  babble,
  falseRain,
  shriek,
  ow,
  whimper,
  person,
  awake,
  meter,
  decode,
  again,
  speaking,
} from './people.js';
// The place itself: doors, lamps, machines, things falling, and what you hear from far away
export {
  plip,
  bang,
  latch,
  scratch,
  thud,
  distant,
  wrong,
  gate,
  beep,
  lamp,
  shot,
  smash,
  clank,
  clang,
  chirp,
  whir,
} from './building.js';
// What you hear from yourself: feet, cloth, the camera, and being hurt
export {
  step,
  tape,
  shutter,
  zoomMotor,
  focusTick,
  focusLock,
  camPower,
  filmBeep,
  click,
  cloth,
  gulp,
  snap,
  hit,
  wet,
  sting,
  sizzle,
  pencil,
  ears,
} from './you.js';
// The rain, and what stands up out of it
export { warm, rain, rains, mass } from './rain.js';
export { lamps, strike } from './lamps.js';
