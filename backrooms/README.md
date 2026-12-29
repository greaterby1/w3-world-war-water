# The Last Dry Place

An endless, solid, unreasonable building, and the last place it isn't raining.

Open `index.html` in a browser. It is one self-contained file: no server, network or assets.
Every room, texture, body and sound is generated in code.

To change it, edit `src/` and run `npm install && npm run build`.

## Who else is in there

All of them are rare.

- **The screaming ones** attack on sight, and the scream wakes any others nearby. Shut doors, tiny doors and ladders stop them, unless there is another way round.
- **The one that won't be looked at** clicks when it walks and leaves a dragged line with pinpricks either side. It crouches through doors, climbs walls and waits in high corners. Looking at it drives it off. Not checking for it is what gets you caught.
- **The lost** wander, hide their faces, or cling to dark corners holding their breath. They are harmless.
- **The still ones** face the wall. If one runs past you, rain is coming.

F is the flashlight. Their eyes shine back in it. None of them see well in the dark, so standing still or ducking
with the light off can hide you, but they can all hear you run, and a lit flashlight can be seen from across a room.

Rooms you have left may not be quite the same when you return.

| File | What it does |
| --- | --- |
| `src/gen.js` | The plan: cuts an infinite lattice into convex rooms, doors, slopes, light and furniture |
| `src/trace.js`, `src/bake.js` | Ray tracer and lightmap baker, run per room in web workers |
| `src/shaders.js` | Materials, floor reflections, both kinds of red, film grade |
| `src/body.js` | The bodies: meshed from distance fields, animated without keyframes |
| `src/audio.js` | Room tone, footsteps, distant sounds, rain, voices |
| `src/main.js` | Streaming, visibility, movement, inhabitants, and the director that paces events |

Add `?seed=123` to the address for a fixed building (progress is not saved).
