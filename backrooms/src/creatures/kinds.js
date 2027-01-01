// What sets one kind of creature apart from another, in numbers. One row each: change something here and it changes everywhere.
//
// name    what the log and the map call it
// side    made by the building, at home in it, or brought in by the rain. It decides who attacks whom
// hp      how much it takes to bring it down. You have 100
// hurts   one blow to you. If that would be the last of you, it takes hold instead
// rest    seconds it needs after a blow before it can come again
// size    small, medium or big: how long a kick or a chair puts it down for
// speed   metres a second, hunting
// turn    the fastest it can turn, in radians a second
// fights  what it takes off another creature, a second
// tall, wide   the gaps it fits through, in metres
// calm    what it goes back to doing when there is nothing to hunt
// door    what it does with a door you shut on it. v: how hard, gap: how often, open: seconds until it is through (0: never)
//
// To add a creature: a number below, a row here, its body in bodies/, what it does in a file of its own, and that in minds.js
export const SCREAMER = 0,
  STILL_ONE = 1,
  STALKER = 2,
  HIDER = 3,
  FACELING = 4,
  HOUND = 5,
  SMILER = 6,
  FLAYED = 7,
  SWOLLEN = 8,
  JOINED = 9,
  PERSON = 10,
  MASS = 11,
  TANGLE = 12,
  TURNED = 13,
  CENTI = 14,
  REACHER = 15;
export const KINDS = [
  {
    name: 'screamer',
    side: 'made',
    hp: 150,
    hurts: 15,
    rest: 1.35,
    size: 'small',
    speed: 5,
    turn: 4.6,
    fights: 15,
    tall: 1.15,
    wide: 0.7,
    calm: 'wait',
    door: { v: 1.1, gap: 0.42, open: 0 },
  }, // 0
  { name: 'still one', hp: 10, speed: 0, turn: 1.7, fights: 0, tall: 1.6, wide: 0.5 }, // 1
  {
    name: 'stalker',
    side: 'made',
    hp: 220,
    hurts: 50,
    rest: 0.8,
    size: 'medium',
    speed: 5.5,
    turn: 3.8,
    fights: 18,
    tall: 0.6,
    wide: 0.5,
    calm: 'stalk',
    door: { v: 0.5, gap: 0.9, open: 3.4, claw: 1 },
  }, // 2
  {
    name: 'hider',
    side: 'made',
    hp: 60,
    hurts: 25,
    rest: 1.4,
    size: 'small',
    speed: 4.2,
    turn: 3.6,
    fights: 8,
    tall: 0.75,
    wide: 0.5,
    calm: 'roam',
    door: { v: 0.3, gap: 1.3, open: 0 },
  }, // 3
  {
    name: 'faceling',
    side: 'home',
    hp: 80,
    size: 'medium',
    speed: 3.4,
    turn: 2.2,
    fights: 7,
    tall: 1.5,
    wide: 0.5,
    calm: 'idle',
    door: { v: 0.22, gap: 2.4, open: 3 },
  }, // 4
  {
    name: 'hound',
    side: 'home',
    hp: 90,
    hurts: 30,
    rest: 1.05,
    size: 'small',
    speed: 5.3,
    turn: 5,
    fights: 15,
    tall: 0.65,
    wide: 0.5,
    calm: 'prowl',
    door: { v: 0.7, gap: 0.5, open: 0, claw: 1 },
  }, // 5
  {
    name: 'smiler',
    side: 'home',
    hp: 250,
    hurts: 50,
    rest: 1.5,
    size: 'medium',
    speed: 3.5,
    turn: 3,
    fights: 14,
    tall: 1.4,
    wide: 0.5,
    calm: 'lurk',
  }, // 6
  {
    name: 'flayed',
    side: 'rain',
    hp: 160,
    hurts: 40,
    rest: 1.2,
    size: 'medium',
    speed: 4.1,
    turn: 2.8,
    fights: 15,
    tall: 1.55,
    wide: 0.5,
    door: { v: 1, gap: 0.65, open: 7 },
  }, // 7
  {
    name: 'swollen',
    side: 'rain',
    hp: 300,
    hurts: 50,
    rest: 1.9,
    size: 'big',
    speed: 1.75,
    turn: Math.PI / 4,
    fights: 21,
    tall: 1.7,
    wide: 0.76,
    door: { v: 1.9, gap: 1.35, open: 5 },
  }, // 8
  {
    name: 'joined',
    side: 'rain',
    hp: 180,
    hurts: 40,
    rest: 1.6,
    size: 'medium',
    speed: 3.5,
    turn: 2.3,
    fights: 19,
    tall: 1.55,
    wide: 0.55,
    door: { v: 0.9, gap: 0.33, open: 6 },
  }, // 9
  { name: 'survey staff', hp: 40, speed: 0, turn: 2.4, fights: 0, tall: 1.5, wide: 0 }, // 10
  { name: 'mass', hurts: 60, speed: 0, turn: 1, fights: 0, tall: 0, wide: 0 }, // 11
  {
    name: 'tangle',
    hp: 250,
    hurts: 45,
    rest: 1.6,
    size: 'medium',
    speed: 4.5,
    turn: 2.6,
    fights: 22,
    tall: 1.7,
    wide: 0.5,
    calm: 'walk',
    door: { v: 1.2, gap: 0.8, open: 5 },
  }, // 12
  {
    name: 'turned one',
    side: 'rain',
    hp: 120,
    hurts: 33,
    rest: 0.59,
    size: 'medium',
    speed: 4.3,
    turn: 2.6,
    fights: 14,
    tall: 1.55,
    wide: 0.5,
    calm: 'back',
    door: { v: 0.5, gap: 1.1, open: 6 },
  }, // 13
  { name: 'centipede' }, // 14
  { name: 'reach', hurts: 50 }, // 15
];

const column = f => KINDS.map(f);
export const NAME = column(k => k.name),
  HP = column(k => k.hp),
  HURTS = column(k => k.hurts),
  REST = column(k => k.rest),
  SIZE = column(k => ({ small: 0, medium: 1, big: 2 })[k.size]),
  SPD = column(k => k.speed),
  TURN = column(k => k.turn),
  DPS = column(k => k.fights),
  NH = column(k => k.tall),
  NW = column(k => k.wide),
  CALM = column(k => k.calm),
  KNOCK = column(k => k.door);
export const SWALLOWED = 16; // pulled all the way into the Reach's mouth: a blow of its own
HURTS[SWALLOWED] = 75;

// ---- who is against whom
export const MADE = k => KINDS[k]?.side === 'made',
  HOME = k => KINDS[k]?.side === 'home',
  RAIN = k => KINDS[k]?.side === 'rain';
export const hates = (a, b) =>
  (MADE(a) && HOME(b)) ||
  (HOME(a) && RAIN(b)) ||
  (a === STALKER && RAIN(b)) ||
  (RAIN(a) && (HOME(b) || b === STALKER || b === TANGLE)) ||
  (a === TANGLE && RAIN(b));
export const HUNTS = k => k !== STILL_ONE && k !== FACELING && k !== PERSON && k !== MASS;
export const HOSTILE = k => k !== STILL_ONE && k !== FACELING && k !== PERSON;
export const FEARS = o =>
  !o.dead && o.kind !== FACELING && o.kind !== PERSON && !(o.kind === TURNED && o.st === 'back');
