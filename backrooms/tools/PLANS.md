# When the new map goes into the game

- **Large rooms draw the Reach.** Home streets first of all, then malls, hotel lobbies, basement tanks and brutalist halls: it spawns near them, wanders back to them, and hunts best in them.
- **Home streets** are a rare find: only in home areas at least twice the usual size, and only one in three of those. They are one room, three floors high: ceiling 5 m above the roofs, nothing on the two floors above. Big and fast creatures (the Reach, hounds, the centipede) roam them. Houses can be entered and about six in ten have stairs down to a basement.
- Basements are 2 to 5 floors down, and also straight under home streets from 1 down. Smilers only live in basements.
- Creatures use stairs and ramps, never ladders. One that hears you on another floor goes to that floor and lurks near you.
- Everyone's saved maps start again.
- Every area is one building with its own direction and style (`src/plans.js`). Next layer after the rooms: what is in them.
- **Pits kill.** A fall into a `pit` is death, for players and for anything that walks. The warning has to be there to be noticed: a dark edge, air moving, a sound that does not come back. Creatures walk round them unless pushed. Falling down a `void` lands on the floor below instead.
- Big spaces (`src/wells.js`) are placed before the floors and each floor is cut round them: shafts, tall rooms, and some with no bottom. `chute` marks solid rock round a pit passing through a lower floor. Openings called `rail` and `window` can be seen across but not walked through, `edge` can be walked off.
