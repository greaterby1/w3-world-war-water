# How the code is laid out

Start at `src/game.js`. It lists every part of the running game with one line on what it is for, in the order the parts start.

## Three layers

1. **Pure: `core/`, `world/`, `light/`.** About 17,000 lines. Given a seed and a position they always answer the same thing. No page,
   no graphics card, no sound, no clock, no chance. They already run inside web workers and under plain Node. `npm run check` fails if
   one of them starts to touch the browser, reaches into another layer, or rolls real dice. (`light/worker.js` is the one door
   between this layer and the page.)
2. **The game itself: `bodies/`, `live/`, `creatures/`, `people/`, `player/`, `camp/`, `director/`.** Rules and behaviour. Mostly
   plain arithmetic on plain objects, but the creatures hold three.js meshes and call sounds directly.
3. **The browser: `render/`, `sound/`, `net/`, `ui/`, `app/`.** three.js and shaders, Web Audio, WebRTC, the page.

## Rules the code follows

- **One writer.** A value that changes is written only by the file that declares it; others may read it. The few that really are
  written from several files are all in `app/state.js`, grouped by the file they belong to, and always read as `game.something`.
  When adding to that list, first ask whether one file could own it instead.
- **Ask the file that owns it.** Import a thing from where it is written. The exception is a ring: files that still call each other
  are started in order by a list (`game.js`, `gen.js`, `fold.js`, `build.js`, `bake.js`, `body.js`), and anything outside a ring has to
  come in through its list, or the parts start in the wrong order and the page stays black. `npm run check` catches that and says
  which line to change. It also counts the files in rings: that number should only go down.
- **Big systems are made first and told about the world afterwards.** `app/kit.js` makes the mass, the centipede, the Reach, carrying, moves,
  crews, the shop, the fans, fighting and the network, each with an empty plug. `creatures/giants.js`, `app/systems.js` and
  `net/session.js` fill the plugs in. So anybody can import `carry` or `net` without dragging the whole game in behind it.
- **Whoever runs a creature decides what happens to it.** With friends, every creature belongs to one player's game. `e.net` marks a
  copy of somebody else's.
- **The world does not depend on the order things load in.** Anything random about a place comes from `hash(...)` of where it is.

## Where the shared things are

Look here before writing a helper. If two files need the same sum, it belongs in one of these.

| | |
| --- | --- |
| `core/math.js` | clamp, lerp, ease, smin and the rest, and points as `[x, y, z]` |
| `world/polygon.js` | flat shapes as lists of corners: cut, measure, join |
| `world/build/joints.js` | **where walls meet**: how wide each opening is and where the plaster stops, one answer for every room at the junction |
| `world/gen/measure.js` | heights in a room, holes in its floor, which wall a doorway is in |
| `creatures/kinds.js` | **everything about a kind of creature that is a number**: health, damage, size, speed, side |
| `creatures/big.js`, `voices.js`, `run.js`, `seen.js`, `ground.js` | what several creatures do the same way |
| `live/here.js` | what is around you now: loaded rooms, doors, creatures, you |
| `live/outside.js` | how far from camp a room is, and what may live there |
| `camp/places.js` | where things are at camp |
| `player/inhand.js` | put away the camera, map or notebook: `lower('map')` |
| `app/state.js` | the few values several files write |
| `app/log.js`, `ui/say.js`, `ui/papers.js` | notes for testing, words on the screen, the map and notebook |

## Changing things

- **A creature's speed, health or damage:** its row in `creatures/kinds.js`. The centipede and the Reach keep how they move in their own files.
- **A new creature:** a row in `creatures/kinds.js`, a shape in `bodies/`, a file in `creatures/` with its `tick...`, one line in
  `creatures/minds.js`, and where it may appear in `creatures/spawning.js`.
- **What an ordinary block looks like, curved ones, and the shape of a special place:** `world/layouts.js`. What stands in the middle of a special place: `world/landmarks.js`. Small lit scenes for closed rooms are in `world/scenes.js`.
- **After touching `core/`, `world/` or `light/`:** the same seed has to give the same building unless you meant to change it.

## The main shapes of data

- **Room `R`** (made in `world/build/rooms.js`, dressed in `world/gen/`): `id` as `"ci,cj,n"`, `poly`/`inner` corner lists, `edges`, `opens`
  (doorways and windows, shared by the two rooms they join), `lights`, `props`, `foot` (what you bump into), `stairs`, `ramps`,
  `ladders`, `holes`, `h` height, `D` the kind of place, `rs` its own seed.
- **Creature `Ent`** (`creatures/ent.js`): `kind`, `R`, `x y z`, `yaw`, `st` what it is doing, `t` for how long, `hp`, `rig` its bones.
  `creatures/minds.js` says which function thinks for which kind.
- **Player** (`player/player.js`): position, speed, health, what has hold of you.

## Moving to Blood

Blood is real and interesting, and it says of itself that it is early pre-alpha with no promise of compatibility before 1.0. So this is
an order to try things in, not a reason to start rewriting everything.

In a browser Blood runs as WebAssembly. Numbers go in and out cheaply; objects do not. The pure layer suits that: it is the part that
does the heavy sums, and what comes out of it is already flat arrays (vertices, triangles, light).

1. **`core/rng.js`.** One small file. Port it, and check it gives the same numbers as the JavaScript for a few million inputs. If this is not
   exact, nothing after it can be.
2. **`light/` with `core/nets.js` and `core/thin.js`.** The best prize: the slowest work in the game, arrays in, arrays out, already in a worker.
   This is the trial that tells you whether the language is worth it. Measure a room's baking time both ways.
3. **`world/`.** The whole building. `fold` first, then `build`, then `gen`. Compare fingerprints of whole blocks against the JavaScript:
   the same seed must give the same building, or everybody's saves and shared worlds break.
4. **Creature decisions.** First separate "what it wants to do" from "move the mesh, play the sound" in each `creatures/` file.
5. **Leave for last, or for good:** `render/`, `sound/`, `net/`, `ui/`. They are mostly calls into the browser, which Blood would have to
   make through JavaScript anyway.

What will need real work, and is not done:

- **Rings of files.** The largest left are eight files or fewer: inside `world/fold`, inside `world/build`, and among the creatures.
- **Shared objects.** Rooms point at their neighbours through shared openings, and creatures point at each other. In a language with owners
  these become numbers into a list.
- **Objects that grow fields as they go.** Rooms and creatures gain fields when something happens to them. They need one fixed, written-down
  shape first.
- **Two very large functions.** `makeReach` and `makeCenti` are made of small functions inside, but those share their variables.

## Rooms that are open to each other

Every room is its own mesh with its own light, so anything that lies across a join has to be agreed on by both sides.

- **Floors.** One open floor has one finish, laid one way: `lead` and `laid` in `world/build/districts.js`. A small floor follows the big one it opens on to.
- **Blood, growths, lamps in the floor's shine.** `live/joins.js` finds every room a thing reaches and tells it. Something new that can lie on a floor or a wall goes through `reached` too.
- **Stains in a material.** Take the noise from where the point is in the world (`fb3(vP...)`), not from the wall's own measure.
- **Nothing in the frame loop draws up the building.** Use `world.beside(R, o)`, or `world.at(x, z, y, 1)`: what is not there yet comes back as null, is asked of a worker, and turns up a moment later. `world.other` and `world.room` will stop the picture while they work.

## Ways between floors

- **The shapes** (straight, landing, well, corkscrew, ramp, switchback, and steep ones for tight spots) are in `world/build/ways.js`, each in its own measure. `LIKES` there says what each kind of place builds, `RUNGS` how often it is only a ladder.
- **Where one goes** is settled in `world/build/flights.js`: it has to fit on both floors, leave every door reachable (`walks`), keep off other stairs (two near each other are settled in order, and the second keeps clear), join the same parts of the building the plan meant, and would rather stand against a wall. A ladder is for where nothing else fits.
- **Over the hole you belong to the lower room, beside it to the upper one.** `slide` in `live/collision.js` settles that. Get it wrong and people stand on nothing.
- **Ramps and corkscrews** are walked on by sums (`R.ramps`, `R.coils`); the `ghost` boxes in them are only for light and heads.
- **Yellow rooms have no rails.** There `solid` in `world/build/stairs.js` puts up a short papered wall instead. What stands up through a yellow floor is made by the room up there, so that it is in the right light.
- **After touching any of it:** `npm run build`, then `node tools/stairs-walk.cjs 7` walks up and down every one near the start, in the middle and along both sides.

## Working on it

`npm install`, then `npm run build` makes `index.html`. `npm run check` checks the layers. `npm run format` tidies the layout.
`index.html?debug&skip&seed=7` starts straight away in map 7 with `window.DBG` for looking inside.

## Friends seeing the same thing

Once a second each game sends what it has lying about: `rainNews()` in `live/rain.js` and `remains()` in `creatures/remains.js`. A game that is missing one puts it in. What is over (rain dried up, a body cleared away) is remembered by name, so an old message can't bring it back. Anything new that stays in a room should be sent the same way, not only announced when it happens.
