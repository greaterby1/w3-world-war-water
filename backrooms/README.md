# The Last Dry Place

An endless, solid, unreasonable building, and the last place it isn't raining.

Open `index.html` in a browser. It is one self-contained file: no server or assets, and no network unless you play with friends.
The flashlight casts real shadows, lights the dust in the air and bounces off what you point it at. Every room, texture, body and sound is generated in code. The echo is worked out from the shape and materials of the room you are standing in.

`old.html` is the game as it was before the new map, kept whole and playable, with its own saves and its own multiplayer rooms. Its source is commit `13be642`.
`SCARE_PLAN.md` lists what might change next.

To change it, edit `src/` and run `npm install && npm run build`.

## What you are there to do

It started raining red outside and did not stop. This building is the only dry place anyone has found. You are a pioneer. A new world starts in
a laboratory far underground, with a board that explains what you are carrying, while the place on the other side is loaded. The portal only goes one way: through it is a
white hallway, a steel door that locks behind you, and the camp, where a few survey staff in protective suits read their instruments and leave you to it.
Go out, map the place, write down what lives there, and find rooms people could live in. If you die, the next pioneer comes through the same way.

- **Q** raises your camera. Click for a picture, right-click to film (up to 45 seconds), scroll to zoom. A creature you photograph gets a page in your notebook.
- **Hold R** to survey the room you are standing in: it is fit, or it is wet, not safe, too small, unlit or not level.
- **M** is the map; scroll to zoom. It shows only rooms you have walked through and your recent trail, and it never changes, even when the building does. What you draw is yours alone, in blue, until you walk back to camp and use the board: then it is on everyone's map for good, and the staff start going by it. Die first and it is lost.
- Pick a **suit colour** in the menu, so your friends can tell who is who.
- **N** is your notebook. The game never tells you what anything is: you name it and write down what it does. It does not pause while you write. Pictures and film stay in your browser. The screen in the camp shows your totals.
- **You mark the doors as you go.** In every room you have walked through there is a blue arrow by the door (or on an open floor) that points the way home, and a tick by any other door you have used. No mark means you have not been through it. The arrows only know what you have walked, and change if you find a shorter way.
- With friends: the map never shows where anybody else is, so talk to each other. Typed messages are silent. Creatures can hear your voice.
- **Esc** opens the menu. Alone, that pauses the game. With friends nothing stops: whatever is hunting you still is.

- **Click** is for your hands: doors, lockers, switches, the shop, and picking things up and putting them down.
- **E** is for hurting things: it kicks, swings what you are holding, or throws it if it is small. Kicked doors slam open (or shut), loudly, and knock down anything small right behind them. With the camera up, click takes the picture and E still kicks. On a phone it is the HIT button.
- Chairs, stools, boxes, bins, plants, lamps and the like can be picked up. Pile them in a doorway or
  against a shut door: one chair buys a few seconds, a pile much longer. The strong ones get through soonest, and they make a noise about it.

Some stretches have no power. Somewhere in each there is a breaker on a wall with a small red light on it: **click** it to bring the lamps back, room by room. Some single dark rooms only need the switch by the door. Smilers do not stay where the lights come on.

Nothing follows you into the camp. One soldier is posted there. They stay close, shoot at anything dangerous in front of them, and go to the sound of somebody dying. Bullets kill a hound or a turned one; everything else only backs off. They can die too. Another one comes through about a minute later. For every fifty rooms on the board, fit or not, camp sends one more soldier through the portal. They walk the rooms on your map, come to anyone shouting nearby, and are replaced about three minutes after they die. Rooms you mark fit get beds and a work lamp. Two people come through and carry them there; if they die on the way, the supplies are left on the floor, and you can put them down in any room marked fit yourself for $5. Rooms they cannot walk to are done while you are out of sight. That does not make them safe, but it is lit, and most things that are not from the rain keep away. A few scouts in yellow suits walk the rooms around it. Further out, one or two people from camp sometimes walk the rooms you have already mapped. They only see what is in front of them: if that is something bad they yell and run for the camp, and the creatures hunt them like they hunt you.

The movers wear white. They come through in pairs with cots, a blanket and a lamp strapped together, carry it in both arms to a room the board says is fit, set it down and unpack from it. One who is killed drops it.

## The lie of the land

The building is made of big areas, each a couple of minutes to walk straight across: offices, homes, a hotel, a school-like warren, archives, shops, shafts,
(supermarkets with every lane closed, petrol stations under a ceiling, shuttered shopfronts), blank white rooms, and the yellow rooms, with their half walls and carpeted slopes, which go up a storey and down as well as on. There are no railings in the yellow rooms: at the edge of a drop there is a short papered wall, or nothing at all, and you can walk straight off it. A fall of one storey costs about 21 of your 100 health and two about 40, however you came to fall (`src/player/falling.js`). The yellow always starts a short walk east of the camp. Some of the homes and hotels are built around a courtyard: lawns, paths and five storeys of windows, all of it indoors.

## Wrong places

In some stretches, a dozen rooms or more at a time, the building has lost its place: furniture sunk into the walls and floor, one chair
smeared across a room, everything on the ceiling, everything the wrong size, a wall of one sign, or nothing finished. Your job is to find
them (your map has a pencilled circle or arrow, and so does the camp's screen) and hold R in enough of their rooms to put signs up. Some
floors in them will not hold you. Step off when it says so, or come out somewhere else.

## Harbors

The opposite of a wrong place: one warm, lit room where nothing starts and the rain does not get in. There is always one within a walk of the camp, and more the further you go; the notebook says roughly where the next one is. Hold R inside to secure it. After that, click the steel door in camp to open the **Harbors** page of the notebook and be sent there, or choose one to start from when you die. It only goes one way: you walk back. Something that is already after you can still follow you in. (`src/world/items/harbor.js` picks the rooms, `src/camp/harbors.js` does the rest. Friends share them.)

## Playing with friends

Choose **Play with friends** on the menu and send them the link or the code. They land in your building: same rooms, doors, creatures and jobs.
**V** turns on your microphone and **T** types. Both fade with distance, shut doors muffle voices, and creatures can hear you talk.
A friend's building is saved separately from your own. Up to eight people can join, though two to four will run best.

There is no game server. Public Nostr relays introduce the browsers to each other, then everything goes directly between them, encrypted.
That means the people you play with could work out your IP address, so only share the code with people you trust. Some strict networks (offices, schools,
some phone networks) block direct connections; there is no fallback server for those.

## Who else is in there

All of them are rare, and rarer still near the camp. Screamers and stalkers only live ten rooms out or more. There are three peoples, and they do not get on.

**Made by the building**, from what it thinks the rain did to people:

- **The screaming ones** never touch you. One long head on two borrowed arms, and a tail behind. When it notices you it spends two seconds filling with air; then the head comes apart into four jaws and it screams, so loud you can see it, and everything within about seventy metres comes to that spot. Then it runs. Be more than eight metres away, or behind something, when the two seconds are up: any closer and you will not see or hear properly for a while. Real rain destroys them.
- **The one that won't be looked at** clicks when it walks and leaves a dragged line with pinpricks either side. It crouches through doors, climbs walls and waits in high corners. Looking at it drives it off.
- **The hiders** wander when you are far and hide when they hear you. If they see you, or you are loud up close, they attack. They hunt by ear: creep, or stand still. When they have lost you they go back to somewhere dark that you have already been through, lie down beside the doorway or the crawl hole, and wait for you to come back. Listen for breathing.
- **The still ones** only stand in the dark. Come too close and they try to warn you, and point at whatever is nearest. They are harmless.

**Always here:** facelings (harmless, and they run from the rain), hounds (fast, fit through tiny doors, held off for a few seconds by a light in the eyes) and smilers (cannot leave the dark, but see you perfectly well in it). Lamps flicker near a smiler, and now and then one goes out.

**The real rain creatures:** the flayed (fast), the swollen (huge and slow) and the joined. They come in with the rain, stand in it, and are not hurt by it. Their touch burns like it does.

**The swollen** is well over two metres tall and never hurries. You hear its feet before you see it. It does not grab: it stops, heaves for
a second, then throws up a stream of red about five metres long for two and a half. It can barely turn while it does, so go round it. If any of it reaches
you, you have one second. Ten seconds after that you get up again where you fell, and it isn't you.

They leave the mass behind them if nothing stops it: one red body that pours across open floor, round corners and through doorways without caring where one room stops (`src/creatures/mass/`: `flesh.js` is the floor in 25 cm squares, `mass.js` decides which squares it takes next and which it lets go, `skin.js` draws it). It lasts ten minutes or more and knows where anyone within 30 metres is. It cannot open a door: the blood goes under and turns the room red, but it waits at the door for 20 seconds and then goes away. It cannot be shut out of a doorway it is already in. The blood runs up to 14 metres ahead of it, so you see that before you see it. Everything but the rain's own runs from it. So should you.

**Only in the yellow rooms:** the tangle, a tall thing made of cable. It stands still until it has noticed you. It will not cross out of the yellow.

**In large rooms only, very rarely:** the Reach. A black bulk more than four metres long on ten heavy limbs, with a wide grin you can make out in the dark. It walks slowly over floors, walls and ceilings; lamps within 10 m of it go out and within 20 m they shake. It hears as well as the centipede and sees further than anything else, light or no light. It comes as close as it can fit. If you are somewhere it can't go, it puts its head in through the opening and looks at you, and then its mouth opens and four hands come out, up to 30 m, through windows, crawlways and open doors. They feel around where you were last seen or heard. If one finds something the rest come, but they only ever take one thing, and it may be a scientist or a rain creature instead of you. What it catches goes limp and is dragged back by the ankles the way the arm went, through any gap the hand could use, and eaten. You can hear the arms: knuckles cracking, and palms patting about. A shut door stops the hands, and shutting one on an arm sends them all back. Bullets do not: a hand that is shot jerks and keeps coming. They move at about 4.8 m/s, faster than you run, unless you are frightened and have a clear way. It can crush itself through a doorway to get to another large room, slowly, but never to follow you.

**Overhead:** the centipede, some twenty metres of it, with something like a skull at the front. It never touches the floor and cannot use a
door. It goes over the ceilings, and from room to room through the high gaps in the walls and windows with no glass in them. It finds you by
sound and movement, and it is slow. Look for a line of greenish drool on the floor, and listen for ticking above you. It reaches down and lifts you: the first
time you tear loose, hurt; if you are already hurt, you do not. It gives up in very tall rooms. Crouch, or stand still. It wanders slowly and hunts a little faster. Look at it and it either bolts out of sight or comes straight at you; you can outrun it, but not by walking.

Stalkers and hiders attack the ones who were always here. The ones who were always here, and the stalker, attack the rain creatures, and the rain creatures attack them back. You can use that.

You have 100 HP. Each kind takes its own share of it with a blow (a hider 25, a hound 30, a turned one 33 about once a second, the rain's own 40 to 50, a smiler or a stalker 50, the Reach 50 with every bite, once a second, and 75 if its hands bring you all the way in), throws you back and leaves you bleeding for
about forty seconds. Once that stops it comes back slowly, much faster in camp. Step sideways as it winds up and it misses. When you have too little left to take the next blow, it keeps hold.
A screamer is not after you: it only snaps (15) as it bolts past or if you have it cornered, and never kills.

You can hit back, but only to buy time. E kicks; with a chair or a box in your hands it swings that instead, and it comes apart after four good hits. What it does depends on size:

| | Kick | Something heavy | Thrown bottle or canister | Then safe from it for |
|---|---|---|---|---|
| Small: hider, hound, screamer | down 2 s | down 5 s | down 2 s | 3 s |
| Medium: turned one, flayed, joined, faceling, stalker, smiler, tangle | nothing | down 3 s | down 1.5 s | 5 s |
| Big: swollen, centipede, the Reach | nothing | down 1.5 s | nothing | 10 s |

The blow that puts it down takes 10 to 20 HP, any other 3 to 6, so one of you will not kill much. They have: hider 60, faceling 80, hound 90, turned one 120, screamer 150, flayed 160, joined 180, stalker 220, smiler and
tangle 250, swollen 300. Those numbers are mostly for when they fight each other, and for the soldier, whose bullets take 13. The centipede and the Reach have none, and the blood mass cannot be hit at all. A turned one hit with any object goes flat on the floor for four seconds and has to get up again; you can go on hitting it while it is down. Creatures never stun each other.
If a hider, a hound or a turned one has hold of you, pressing E or clicking fast breaks you free, a little harder each time. Anybody can knock a creature off a friend.

The rain takes 150 HP a second: two thirds of a second from full health. Ten seconds later the body gets up again as a turned one, and the same goes for any scientist or soldier caught in it, or whose body is lying in it.

It has you for about three seconds, each kind in its own way, and then you are dead. If it was one of the rain's own, your body does not stay where it fell. The next pioneer
can find the marks, and what you became.

**Explorer mode** is a button in the menu, for when you play alone. Nothing lives in the building while it is on, apart from the staff. The rain still falls, and still hurts.

**Getting stuck.** Space is a small jump, and things can hear you land. The menu has *Get unstuck*, which puts you on the nearest clear floor (press it again for the next room), and *Give up*, which sends in the next pioneer.

**If it crashes.** The menu says so next time, with a *Copy the details* button. The details (graphics card, browser, memory, what was happening) stay in the browser unless you copy them out.

**Worlds.** *Start a new world* on the menu keeps the one you were in. Every world you have started is listed there with its own map, notebook and photos.

**The turned one.** A pioneer or a scout the rain has finished with. Whatever killed them takes them by the ankles and drags them back to the rain, and some time later the same body gets up out of it. From behind it is one of you. It keeps to the dark and comes up on you backwards, so that all you ever see is its back. Once you have seen it, it stands perfectly still. Get near and it turns on you. Walk round until it can see you and it comes, because it knows you saw it. Leave, and after a few seconds it turns round: if you are gone, it has lost you. If you are still there, it has not. Every 30 to 70 seconds it makes the sound you made when you were hurt. Press *Let it learn your voice* on the menu and that is your real voice:
three seconds of microphone, recorded only when something hurts you, kept in your browser. With friends and your microphone on, their games get the recording too. Otherwise the voice is made up.

**Money.** The board at camp pays $1 for each room nobody else had handed in, $10 for closing off a wrong place, and $15 for stopping a bad patch of rain. Finished jobs pay everyone in the building; rooms pay whoever brings them in. Money and supplies survive you.

**Points of interest.** The same board pays for pictures of things that should not be here: a creature $8 ($20 for the very big ones, $2 once they have seen it), a wrong place $6, rain indoors $5, a growth, a landmark or a harbor $4, a long drop $3, an old stain $2. Each place pays once. Looking through the camera, it says when it has one. Pictures you have not handed in are worth nothing if you die, though they stay in your notebook (`src/player/interest.js`).

**Fans.** Look at the top of a standing fan and click to turn it on or off. Look at its stand to pick it up. It keeps running while you carry it.

**The camera.** A tape camera, held in both hands. Friends see you holding it, its little screen, the light on it if your flashlight is on, and the red light when it is filming (`src/bodies/camcorder.js`, drawn by `src/render/camcorders.js`). Looking through it puts everything on tape: soft colour, hard edges, lines, grain in the dark and a slip now and then (`uCv` in the last pass). The zoom is a motor, and the picture goes soft until the lens finds its place (`motor` in `src/player/camera.js`). Pictures and films keep all of it.

**The shop.** A shelf in camp with SHOP over it. Look at a thing and click to buy it. The number keys use what you have: **1** a bottle ($2), **2** a door wedge ($5: shuts the door you face and holds it against everything, you included, for 20 seconds), **3** a ladder ($30: up to about five metres, to a high doorway, a ledge or a hole in the ceiling; 3 again beside it takes it back; creatures don't use it), **4** the floodlight ($20: lights a whole room), **5** the lure ($10: a cardboard person that talks nonsense out loud where you stand it. Creatures within about 40 metres come for it, and the first to reach it knocks it over and breaks it), **7** the rain speaker ($15 for three goes of five seconds; a light on the back goes out each time. The three rain creatures and the centipede come to you; the mass cannot hear; everything else within about 40 metres runs).

**Stopping the rain.** Every other job is a room where the rain is coming in and will not stop by itself. Pick the device up from the shop shelf, carry it there, and press **6** in that room. It takes about fifteen seconds and it is loud.

**Throwing.** Bottles, vases and canisters turn up now and then. Click picks one up, E throws it, click puts it down. It is loud where it lands, and creatures within about 30 metres that are not already watching somebody go and look. Glass breaks. A canister can be picked up and thrown again.

**What they can see.** 120 degrees in front of them, and nothing outside that. From behind they have to hear you or be close enough to touch. A sound that is close brings them. One a little further off makes them stop, turn and look your way. Crouching doesn't.

Click opens doors, and hides you in lockers and wardrobes. Get in unseen and they will search, then leave. Get in while one is
watching and it will drag you out. Crouching still under a desk hides you too, though not as well.

A shut door holds hiders and hounds, who bang and scratch at it. The stalker, facelings and rain creatures get through in
time. Standing against the door makes it last about twice as long.

F is the flashlight. Their eyes shine back in it. None of them see well in the dark, so standing still or ducking
with the light off can hide you, but they can all hear you run, and with a flashlight or floodlight on they see you as if you stood under a lamp.

Rooms you have left may not be quite the same when you return.

| Folder | What is in it |
|---|---|
| `src/game.js` | The list of every part of the running game, in the order they start. Begin here |
| `src/core/` | Random numbers from the seed, sizes, surface nets, thinning triangles |
| `src/world/` | What the building is: the plan (`fold`), rooms made from it (`build`), what stands in them (`gen`, `style`, `items`, `props`) |
| `src/light/` | Ray tracer and lightmap baker, run per room in web workers |
| `src/bodies/` | Everybody's shape and how it moves: creatures, staff, soldiers, ragdolls |
| `src/live/` | The building while you are in it: loading rooms, distances, collision, power, rain |
| `src/creatures/` | What each creature wants and does, one file each, and what they share: senses, finding a way, doors, fights |
| `src/people/` | The staff, the ones who go outside, the soldiers and crews |
| `src/player/` | You: controls, hands, vaulting, camera, hiding, dying |
| `src/camp/` | The gate, the board, the jobs, the laboratory |
| `src/director/` | What happens and when, and the places that are wrong |
| `src/render/` | The picture: shaders, lamps, what the doorways let you see, the finishing passes |
| `src/sound/` | Every sound, made on the spot, and how rooms echo |
| `src/net/` | Playing with friends (uses [Trystero](https://github.com/dmotz/trystero), MIT) |
| `src/ui/` | Menu, map, notebook, pictures |
| `src/app/` | Saves, shared values, the frame loop, starting up |

`core`, `world` and `light` never touch the browser. `npm run check` makes sure of it. How it all fits together, and what moving it to another language would take, is in [ARCHITECTURE.md](ARCHITECTURE.md).

Add `?seed=123` to the address for a fixed building (progress is not saved), and `?relay=wss://...` to use a relay of your own.

**Set pieces, crawlways and large creatures.** `src/world/scenes.js` gives a few rooms one lit thing worth stopping for (a furnace, a ring of chairs, a laid table, a red beacon) and turns the other lamps down. Narrow openings under the ceiling (`kind: 'slot'`) join some rooms: nothing on two legs can use them. The centipede goes through those and under doorways, and the Reach now counts ordinary large rooms as its own.

**Somewhere in particular.** Most of the building is ordinary. About one block in every seventy metres is a place instead (`special`, `somewhere`): a taller floor of odd shape, with one thing in the middle of it and a light of its own. There is no list of these things. `invent` in `src/world/landmarks.js` makes each one up out of what any building has (walls, doorways, stairs, furniture) and every measure of it is drawn by chance, so there are not two alike. Its lamp is marked `own` and still burns where the power is out. Parts must be plain data, because rooms are posted between threads: no `pad`.

**Doors.** A creature that cannot get at you gives up on the door after 20 seconds, walks away, and will not hear you for another 20. It still sees you if you let it.

## Vaulting and squeezing

`src/player/moves.js`. Run at a table, a rail or a half wall and jump, and you go over it with your hands on it. It looks at what is in front of you first: nothing over 1.2 m, nothing deeper than 1.6 m, and there has to be somewhere to land. A rail beside a drop counts, and the drop is still there. You cannot vault with furniture in your arms. In gaps and passages under about .78 m you turn your shoulders, slow to about three quarters, and feel along the walls hand over hand for as long as it lasts. It lets you through nothing you could not already get through. Crouched, you are 15% narrower, and you get your full width back once there is room for it.

You run at 4.4 m/s. For ten seconds after you last saw something dangerous, or were hit, you can get up to 5.2, but only by running straight for a second and a half: bump into anything, or turn hard, and you lose it. The smiler hunts at 3.5, so it can be outrun. The turned one hunts at 4.3.

Friends see all of it (`src/bodies/stunt.js`). When you vault, the whole move is sent once and their game plays it on your body: one hand planted, the body leaning over it, both legs swung past above the thing, and a landing on bent knees. In a narrow place you are seen sideways, chest to one wall, moving one hand after the other along it.

## One floor, not pieces of one

A room belongs to one tile, whole, even when it lies on several (`ownerOf`, `own`, `claim` in `src/world/fold/draft.js`). Before, each tile cut off its own share along a slanted line, which left splinters and posts where the lines met. Only what meets the end of its land, or a hole through the floors, is still cut. Each building is drawn on 60 cm squares (`onPaper` in `src/world/plans.js`), so two walls are in one line or well apart.

Where walls meet is worked out once, in `src/world/build/joints.js`, and every room that touches the junction uses the same answer. An opening ends on two shared points and both rooms build up to them, so there is nothing for a gap, an overlap or a post to come from. A wall shorter than 1.3 m with open floor all round it is not a wall, and is left out (`lone`). Do not adjust a corner from inside one room. `node tools/leaks-aimed.mjs 21 jamb` shoots at the edges of openings and counts what gets through; `node tools/posts.mjs 21` counts bits of wall standing by themselves; `node tools/order.mjs 21` checks that the rooms do not depend on the order they are asked for.

Walls may bend (`bend`, `rotunda` in `src/world/layouts.js`): a hallway that curves from one side of a block to the other, and round rooms, some with a passage round them. They are made of short straight pieces, joined like any other wall. All of them in one place are as wide as each other (`WIDTH`).

The yellow rooms are drawn as a building with a ruler (`classic` in `src/world/plans.js`), like the offices, and no longer cut up tile by tile. A big floor that meets the end of its land is built square, in steps (`square`), and a room that would lose most of itself is not built. A post left between open spans is taken away unless it holds up the head of a doorway. The other pieces of an open floor flicker, dim and stain together (`floorOf`, `lend` in `src/main.js`), and are lit by the same lamps (`gatherLights` in `src/light/bake.js`). A wall stops at its own end, for feet (`slide`) and for light (`runsOn` in `src/light/trace.js`).

A wall only pushes along its own length, never along the line it would make if it went on. After every step `slide` checks you are still inside the room it thinks you are in (`without`): if not, either you are in the next one or the step did not happen. Furniture just over an open join is felt from both sides. Two pieces of one thing that end at the same place are each made a hair bigger than the last (`part` in `src/light/bake.js`), or they fight over who is seen.
