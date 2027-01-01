// The big systems: one of each, made before anything else so that every file can ask for them. Each has a plug, an object it takes its
// surroundings from. Only what it cannot be made without is in the plug here. The rest is put in by creatures/giants.js, app/systems.js
// and net/session.js, before the first frame. So a system never imports the game, and can be tried out alone with a plug of its own
import { makeMass } from '../creatures/mass/mass.js';
import { world, save, $ } from './save.js';
import { player, ents, doors, loaded, vis, leaks, torch, spent } from '../live/here.js';
import { makeCenti } from '../creatures/centi/centi.js';
import * as sound from '../sound/audio.js';
import { makeReach } from '../creatures/reach/reach.js';
import { makeSpew } from '../creatures/spew.js';
import { scene } from '../render/renderer.js';
import { makeCarry } from '../player/carry.js';
import { makeMoves } from '../player/moves.js';
import { MAP } from '../ui/papers.js';
import { makeCrew } from '../people/crew.js';
import { makeShop } from '../player/supplies.js';
import { makeFans } from '../render/fans.js';
import { makeFight } from '../player/fight.js';
import { makeNet } from '../net/net.js';

export const massPlug = {};

export const mass = makeMass(massPlug);

export const centiPlug = { W: world, P: player };

export const centi = makeCenti(centiPlug);

export const reachPlug = { W: world, P: player, A: sound };

export const reachOne = makeReach(reachPlug);

export const spewPlug = { W: world, ents, P: player, A: sound };

export const spew = makeSpew(spewPlug);

export const carryPlug = { W: world, P: player, save, loaded, vis, doors, scene };

export const carry = makeCarry(carryPlug);

export const movesPlug = { W: world, P: player };

export const moves = makeMoves(movesPlug);

export const crewPlug = { W: world, P: player, ents, save, MAP, loaded, vis, leaks, carry, scene, A: sound };

export const crew2 = makeCrew(crewPlug);

export const shopPlug = { W: world, P: player, F: torch, save, scene, loaded, vis, leaks, A: sound, doors, $ };

export const shop = makeShop(shopPlug);

export const fansPlug = { W: world, P: player, save, loaded, vis, scene };

export const fans = makeFans(fansPlug);

export const fightPlug = { P: player };

export const fight = makeFight(fightPlug);

export const netPlug = { P: player, F: torch, W: world, A: sound, ents, doors, spent, save, MAP };

export const net = makeNet(netPlug);
