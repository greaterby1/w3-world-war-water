# When the new map goes into the game

- **Large rooms draw the Reach.** Home streets first of all, then malls, hotel lobbies, basement tanks and brutalist halls: it spawns near them, wanders back to them, and hunts best in them.
- **Home streets** are a rare find: only in home areas at least twice the usual size, and only one in three of those. They are one room, three floors high: ceiling 5 m above the roofs, nothing on the two floors above. Big and fast creatures (the Reach, hounds, the centipede) roam them. Houses can be entered and about six in ten have stairs down to a basement.
- Basements are 2 to 5 floors down, and also straight under home streets from 1 down. Smilers only live in basements.
- Creatures use stairs and ramps, never ladders. One that hears you on another floor goes to that floor and lurks near you.
- Everyone's saved maps start again.
- Every area is one building with its own direction and style (`src/plans.js`). Next layer after the rooms: what is in them.
- **Pits kill.** A fall into a `pit` is death, for players and for anything that walks. The warning has to be there to be noticed: a dark edge, air moving, a sound that does not come back. Creatures walk round them unless pushed. Falling down a `void` lands on the floor below instead.
- Big spaces (`src/wells.js`) are placed before the floors and each floor is cut round them: shafts, tall rooms, and some with no bottom. `chute` marks solid rock round a pit passing through a lower floor. Openings called `rail` and `window` can be seen across but not walked through, `edge` can be walked off.

# Still to do in the tuner, in this order

Done: **half levels**, **long ramps**, **biomes that blend across floors**. For the game:
- `plot` gives each tile `lev` (-1, 0, 1: half a storey, 1.9 m, the same for every floor of that tile), `steps` (`x,z` start, `dx,dz` direction, `w` half width, 3 m long or 1.5 m if `half`, `up` 1 if they climb towards the doorway) and `ramps`.
- A ramp (`src/ramps.js`) is 3.4 m wide and 15 to 24 m long for one storey, flat landing at each end, walls along the sides. Floor `k` holds the bottom 60%, floor `k+1` the top 60%; the overlap is the same piece of ramp. Creatures walk it.
- `turning(point, floor, kind)` says what a spot is turning into and how far (0 to .5): fade wallpaper, carpet, lamps and furniture by it.

**Homes and neighborhoods** (`src/patches.js`) are two biomes. Homes: about 7 to 17 pieces, two floors high, lots of them. Neighborhood (`hood`): one cluster of about 22 to 31, rare, two open floors above, basements under the houses. The sizes are soft: each can carry on growing with a falling chance, there is no limit. Blending and tidying never touch either.

1. Fix before it goes in the game: malls planned all at once (worst block about 900 ms when last measured), generation time overall, small shaft areas and upper hotel floors nobody can reach (1.4 to 4.3% of space on seeds 3, 7, 11, worst in hotels where a half level cuts through), a few stairs joined at one end only.
2. Brutalist area (layouts for yellow rooms, homes, warrens and basements are done: `src/world/layouts.js`). Then what is in the rooms. Then the game itself.

Every change: same map whatever order it loads in, no doors to nowhere, the live generator untouched, flat floors only, nothing that repeats.
