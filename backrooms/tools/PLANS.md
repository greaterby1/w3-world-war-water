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

1. **Half levels**: floors that sit half a storey (1.9 m) up or down from their neighbours, joined by short stairs.
2. **Long ramps** between floors that creatures can walk as well as people. Never ladders for creatures.
3. **Biomes that blend across floors**: stairs or a ramp that slowly turn into somewhere else, not a hard change at the door.
4. Fix before it goes in the game: malls planned all at once (worst block about 900 ms when last measured), generation time overall, small shaft areas and upper hotel floors nobody can reach (0.2 to 2% of space on seeds 3, 7, 11), a few stairs joined at one end only.
5. Brutalist area; better layouts for yellow rooms, warrens and basements. Then what is in the rooms. Then the game itself.

Every change: same map whatever order it loads in, no doors to nowhere, the live generator untouched, flat floors only, nothing that repeats.
