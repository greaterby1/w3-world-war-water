# The Last Dry Place

An endless, solid, unreasonable building, and the last place it isn't raining.

Open `index.html` in a browser. It is one self-contained file: no server, network or assets.
Every room, texture, body and sound is generated in code.

To change it, edit `src/` and run `npm install && npm run build`.

| File | What it does |
| --- | --- |
| `src/gen.js` | The plan: cuts an infinite lattice into convex rooms, doors, slopes, light and furniture |
| `src/trace.js`, `src/bake.js` | Ray tracer and lightmap baker, run per room in web workers |
| `src/shaders.js` | Materials, floor reflections, both kinds of red, film grade |
| `src/body.js` | The bodies: meshed from distance fields, animated without keyframes |
| `src/audio.js` | Room tone, footsteps, distant sounds, rain, voices |
| `src/main.js` | Streaming, visibility, movement, inhabitants, and the director that paces events |

Add `?seed=123` to the address for a fixed building (progress is not saved).
