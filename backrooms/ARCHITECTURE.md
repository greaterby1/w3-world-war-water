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
- **Earlier parts are imported from the file that owns them. Later parts are imported through `game.js`** (or `gen.js`, `fold.js`,
  `build.js`, `bake.js`, `body.js` inside their folders). So an import from a hub means "this calls something that starts after me".
  Those are the loops in the design, and they are easy to find because they are all written the same way. Only functions may use them
  while starting up is still going on.
- **Big systems are handed what they need.** `makeCarry(X)`, `makeReach(X)`, `makeNet(X)` and the rest take their surroundings as `X`
  and give back a small object of functions. They import nothing from the running game.
- **Whoever runs a creature decides what happens to it.** With friends, every creature belongs to one player's game. `e.net` marks a
  copy of somebody else's.
- **The world does not depend on the order things load in.** Anything random about a place comes from `hash(...)` of where it is.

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

- **Loops between files.** `world/gen`, `world/build` and `world/fold` call each other, and so do most creature files through `game.js`.
- **Shared objects.** Rooms point at their neighbours through shared openings, and creatures point at each other. In a language with owners
  these become numbers into a list.
- **Objects that grow fields as they go.** Rooms and creatures gain fields when something happens to them. They need one fixed, written-down
  shape first.
- **Two very large functions.** `makeReach` and `makeCenti` are made of small functions inside, but those share their variables.

## Working on it

`npm install`, then `npm run build` makes `index.html`. `npm run check` checks the layers. `npm run format` tidies the layout.
`index.html?debug&skip&seed=7` starts straight away in map 7 with `window.DBG` for looking inside.
