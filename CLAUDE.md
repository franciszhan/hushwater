# Hushwater: handoff notes for Claude Code

Hushwater is a browser fishing and sailing game made by two people: `franciszhan` (owns the GitHub repo) and
`rainyang3` (the person you are working with, who has edit access). It ships as one offline file, `Hushwater.html`.

## December 25 update

The local checkout is already a Git repository. The early setup instructions and previous design reports below are historical.
See [equipment](docs/equipment.md) and [the current catch rules](docs/ecosystem.md#6-breach) before working on gameplay.
The deprecated sprite renderer is removed. The 3D renderer still uses a canvas overlay, creature palette sources and portraits.
The offline art editors and field guide remain separate tools.

## December 25, later (rainyang3's session, on top of the Breach commit)

Rules (`world.js`), all passing `node tools/check-game.cjs`:
- Catch ladder: `reelPlan` gives 1 to 3 beats for fish at or under the player's level, 4 / 5 / 6 above it; over 5 levels above every
  beat must be clean (`need = beats`); over 10 the gaps between beats are uneven and the window tighter (`hard`); over 15 the bite is
  refused ("Too strong for this rod"). `state.reel.times[]` are the beat peaks (no longer `first + n * interval`) and
  `state.reel.moves[]` is what the animal does on each: `leap`, `dive` (pulls under) or `run` (streaks away). `breachPose` and
  `drawReelRing` in `render3d.js` draw the three moves, a chevron for the move coming, and a pip per beat.
- Harpoon: `state.haul` is now a `HAUL_MASH` (3 s) space-bar haul: `mash`, `need` (9 to 27 by level gap), `chance`; `strike()` is one
  pull (Space or click); one roll at the end. `hp` falls as the odds rise and `rope` is the clock, so the old bar still reads.
- Boss tiers: `BOSS_TIER`, `BOSS_BANDS` (10-25, 25-35, 35-45, 50), `BOSS_REACH` (distance from home per tier), `bossLevelFor`;
  a sea prefers a boss of its own tier; `LAIR_RATE[1]` raised to 0.36 so the near seas hold first-tier lairs.
- Net: also takes anything 3 levels under the player (`netable`). `HushWorld.ladder` / `nextRung`; the level card shows the next rung.
- Shell-town shop: one port in eight (`< 0.88` is a landing); the `merchant` entity sleeps (`item.asleep`), wakes inside 620, walks to
  the boat, stops alongside, never turns on the spot, goes home after 14 s alone. The renderer passes `asleep` to `HushTrader.update`.
- Yard camera: orbit counted from docking and wrapped to half a turn (`yardAt`), so no spin on entering.
- `bosses3d-b.js` is in `build.cjs`.

Added after that note (all pushed):
- Gun modes (`GUN_MODES` blast / single / burst, `state.gunMode`, `interact('gunMode', 'next'|'prev'|id)`, Left/Right arrows with the gun in
  hand; the gun aims and fires by itself while it is the tool). Chip `#hud-gunmode` in `stage.js` (`drawKit`).
- Eggs (`EGG_TIERS` six tiers, `state.eggSites`, `state.eggs`, `maintainEggs`, `netEggs`, `hatchEgg`, `interact('hatch', id)`; real-time
  timers 5 min to 8 h; legendary and god hatch a boss pal). `drawEggs` in `render3d.js`, `#hud-eggs` in `stage.js`.
- Four more bosses in the rules (wreckbearer, hulkclaw, tidepaladin, lanternwarden); bodies `src/bosses3d-d.js` + `src/bossicons-d.js`
  were still being built: add to `build.cjs` after `bosses3d-c.js` / `bossicons.js`, add `THEMES`.
- `src/trader3d.js` is the hermit crab with a shell town (25 looks, input `asleep`); docking range for a shop vessel is 270.
- `src/tackle3d.js` (`HushTackle`) is in the build before `hero3d.js`. `hero.tackle(rodId, harpoonId)` lays the real rod / harpoon model
  over the hero's grip (`place`), rod id = `state.worn.rod`, harpoon = `'h' + tier by level` (`heroHarp` in `render3d.js`; harpoons are
  NOT yet a crafted ladder in the rules or the yard). Cast has a .52 s wind-up (`castFlight.wind`, `s.castDur`), `tackleEffect` runs
  HushTackle.fx trails and impacts, `flyer` is the thrown harpoon model. Seen: the rod in his hands. Not seen: the throw, trails,
  `HushTackle.pose` swing styles (not used yet; the hero still has one cast and one throw pose).
- Harpoon ladder: `HARPOONS` (h1..h12: level, reach, pull, cost), `state.harpoonId` (saved), `interact('forgeHarpoon')` forges the next
  one at any port; reach replaces the fixed 300 and each pull counts `pull` times (`haul.iron`). `drawIron` in `stage.js` is one line at
  the foot of the yard (H forges). The hero and the thrown model use `state.harpoonId`.
- `bosses3d-d.js` and `bossicons-d.js` are in the build, with four `THEMES`. Loaded without errors; none of the four seen in a fight.
- Stalkers (`maintainStalker`, `stalk`, `startStalker`, `interact('stalker')` / `'off'`): a shark circles, charges and rams well away
  from home; `item.stalker`, shown on the chief bar as `state.foe.kind = 'stalker'`; only the gun hurts it. Seen in game.
- Rod salvage (`hookSunk`, `maintainSalvage`, `state.salvage`): a cast on floating flotsam drags it in, on a dig site winds it up.
  Tested in the rules; the line to it has not been looked at.
- Each rod casts with its own swing (`s.swing` = `HushTackle.swing(rod)`, read in the hero's `cast` pose). Runs without error; the
  differences have not been judged by eye. Harpoon throws still share one motion.
- Fixed: `breachPose` crashed on `run` beats (`burst` used before it was declared). A five-beat catch now lands in game.
- Materials already are five basic kinds plus glimmer; nothing to cut.
### 25 Dec, night session (owner gave standing autopilot: no permission pauses, keep pushing `3d-rebuild`)

- Catch and harpoon are read off one ring (`drawFocus` in `render3d.js`): no percentages. Catch: Space on leap, dive or run.
  Harpoon: slam Space, every press throws an iron; verdict after a held breath (`haul.verdict`).
- Hand weapons: `HushWorld.arms` (40, five families of eight, `parent` tree, elements, `weaknessOf`), `src/arms3d.js`,
  hero pose `arm`, yard tab "Hunter's weapons". Gun tool fires them; an up-gunned boat fires too.
- Story: `HushWorld.story` steps and `chapters`, goal line and chapter card (`drawStory`). Thirty lamps (`lampSpot`,
  `maintainLamp`, `state.lamps`), one keeper in the water at a time, constellation panel (`drawSky`), light pillars.
- Lairs: countdown of 5 to 10 s inside `BOSS_NEAR` before a boss surfaces. Drowned roads are dungeons: two guardians one at a
  time, then the boss; each fall raises an island. Warnings line and dungeon brief in `drawDanger`.
- Owner wants to watch: keep the browser pane on the test build and reload after each change; test in a second tab.
- Known: mangrove canopies hide the boat during a fight; story step for old saves completes in quick succession.
In flight when written (helpers; check for the result, then wire in): `src/trader3d.js` rebuilt as a hermit crab carrying a shell city
(input `asleep`, seed variants); new `src/tackle3d.js` (`HushTackle`: 18 rod and 12 harpoon models, swing data, line path, effects) to be
added to `build.cjs` before `hero3d.js` and driven from `heroFrame` / the cast and harpoon events; harpoons as a craftable ladder in the
rules and the yard (not started; do not restyle the partner's interface).
Not yet seen on screen: the dive and run beats, the space-bar haul bar, a first-tier boss fight, the shop waking and walking.
Still open from before: stalking sharks fought with the gun, rod salvage of sunk treasure, materials cut to 3-5 kinds (a half-written
diff of the old rules is in the session scratch only), radiant catch end to end, escape streak seen on a fish, a hand-played session,
performance pass, WebGPU trial, Tiny Glade lighting order, notice icons, soft puffs for all smoke and spray, worm fight HUD and music.

### 25 Dec, later

See `docs/night-report-25dec.md` (done / failed / left) and `docs/intro-script.md`. `src/intro.js` is a placeholder opening.

### 25 Dec, frogs and feel
Frogs are `src/frogs3d.js` (`KINDS`: one per drawing the owner gave; do not invent new designs, follow their references; they
must stay small and cute, the owner found big glossy staring eyes creepy). Rules under "the great frogs" in `world.js`.
Latest done / not done list: end of `docs/night-report-25dec.md`.

### 25 Dec, review pass with GPT and Gemini
Fixed: save/reload losses and repeats, economy loopholes, story to 30 lamps (end of `docs/night-report-25dec.md`).
Rules to keep: anything a player earned or used up must be in `serialize()`; guest entities that matter need a permanent
id (not `ev<seq>/...`) and an exemption in `pruneGuests`; declare constants used by `generateChunk` above `create`'s first
`refreshNeighborhood`.

## First-time setup (do this before anything else)

This folder holds the project files but is **not a git repository yet**: it was copied here from a cloud session
that could not push to GitHub (the Claude GitHub App is not installed on `franciszhan/hushwater`). The files are
the `3d-rebuild` work sitting on top of GitHub's `main`. Turn the folder into a repo without changing any file:

```
git init -b 3d-rebuild
git remote add origin https://github.com/franciszhan/hushwater
git fetch origin main
git update-ref refs/heads/3d-rebuild origin/main
git add -A
git commit -m "Rebuild the game in 3D: painted water world, creature bodies, habitats, currents instead of walls"
```

`git status` should then be clean and `git log` should show one new commit on top of `main`. This was rehearsed
and reproduces the intended commit exactly. If `git diff --stat origin/main` shows far more than about ten files,
`main` has moved since 23 Dec 2026: stop and rebase the work onto the new `main` instead.

Then, when the user asks for it, push with their own git credentials (`rainyang3` has edit access) and open a
pull request for the friend to review. Do not push to `main` directly.

```
git push -u origin 3d-rebuild
```

## State of the work

- GitHub `main` is the original 2D game.
- This folder is the `3d-rebuild` work: a 3D renderer replacing the 2D one, plus some world-rule changes.
  Nothing from it is on GitHub yet.

## Build and run

- `node build.cjs` regenerates `Hushwater.html` from `src/`, `assets/` and `vendor/`. Node is the only dependency.
- Never edit `Hushwater.html` by hand. It is build output, committed because the friend plays from it.
- Open `Hushwater.html` in Chrome to play. Add `?verify` to the URL to expose `globalThis.__hushwater`
  (`world`, `renderer`, `hud`) for testing; `renderer.scene` is the three.js scene.
- `tools/shoot.py` takes screenshots in headless Chromium (Playwright). Headless has no GPU, so it is slow and
  says nothing about real frame rate.

## Layout

- `src/world.js`: all game rules and state (boat, fishing, creatures, zones, upgrades). No drawing.
- `src/render3d.js`: the whole 3D renderer (three.js r170, bundled in `vendor/three.min.js`).
- `src/hud.js`, `hud.html`, `hud.css`: the DOM interface.
- `src/main.js`: input, game loop, audio, saving.
- `src/creature-catalog.js`: the 50 catalogue species.
- `src/legends.js`: twelve one-of-a-kind legend creatures and two boss portraits. Their posters are painted on a
  canvas at load time and added to `HushAssets`, so they need no image files. `docs/bestiary.md` explains the sources.
- `src/bestiary.js`: 57 more animals (crabs, turtles, crocodiles, sharks, whales...) as one table. Each row names a body
  plan (`plans.fish`, `turtle`, `crab`, `croc`, ...), a palette and switches; the plan paints the poster at load. Also
  paints the two mounts (`koimount`, `lilyraft`). To add an animal, add a row.
- `src/boats.js`: the 30 hulls (`HushBoats.list`, one per level; numbers for the rules, `look` for the renderer) and the
  decorations bought with glimmer.
- `src/music.js`: the generated ambient playlist (six pieces: key, tempo, chords, lead voice). No audio files.
- `src/scenery3d.js`: island finds (chest, trader's landing, fort, land turtles), ice floes, mangroves, coral heads, ruins on the sea floor, the crane flock, cannon shot and shell, boss arms, wreck debris.
  The renderer hands it a small kit (`aquatic`, `boulderGeometry`, `tuftGeometry`, `bedAt`, `ripple`).
- `src/creatures3d.js`: every animal's body. One real 3D model per species, built from a body plan (`plans.fish`, `shark`,
  `whale`, `eel`, `ray`, `turtle`, `crab`, `croc`, `jelly`, `squid`, `shrimp`, `star`, `frog`, `newt`, `slug`, `nautilus`,
  `clam`, `urchin`) and four colours (the bestiary row's palette, or sampled from the species' poster). `design()` picks the
  plan and extras (lure, whiskers, wings, moss...) from the species data and name. Each vertex carries its joint (`aHinge`,
  `aAxis`, `aBeat`), so the vertex shader moves fins, flippers, legs and tentacles while a wave bends the spine; `GAITS`
  holds how each plan swims. The posters are now only used in the journal and on catch cards.
- Build order matters: `hero3d.js` must come before `render3d.js` (see the list in `build.cjs`).
- `src/workshop.js` and `src/chart.js` provide the equipment close-ups and voyage chart.
- `assets/`: painted sprites. `assets/creatures/*.webp` are the creature posters the 3D bodies are made from.
  `assets/motion/` holds the old flipbook atlases, which the 3D renderer no longer uses.

## How the 3D renderer works

- Tilted perspective camera that follows the boat. No map, no zoom.
- Water column: every underwater material goes through `aquatic()`, which tints by depth (red absorbed first),
  hides things by scattering, and adds moving light nets. Water character (chlorophyll, silt, abyss, usual depth)
  comes from `WATERS`, blurred over a 40x40 grid so regions blend with no visible border.
- Seabed is real terrain rebuilt around the boat. Scenery (rocks, weed, sponges, coral, lily pads, reef fish) is
  instanced and placed by habitat noise: reefs, groves, open sand.
- Creatures: `bodyOf` asks `creatures3d.js` for a model; the swimmer loop feeds it speed and turn rate each frame, so the
  beat follows how fast the animal really moves. `swimDepth` decides how deep each one sits by habit and makes it surface
  for a few seconds at a time. Bodies are kept above the bed and above rocks and coral (`standingAt`), bottom animals walk
  over them, `entity.buried` sinks them into the sand, and `sandPuff` throws up silt when they dart, dig or crawl.
- Every frame is rendered to a target and repainted with a Kuwahara filter (`paint` material) for the oil-paint look.
- Boat: lofted hull, the Lamplighter character, single sculling oar, scarf, lantern, bird. It rides the swell and
  leaves a wake of long brushed strands (`layWake`) that follow the path it took.
- Rocks are worn boulders (`boulderGeometry`); moss and coral are clumped domes (`tuftGeometry`). Stone and moss are
  coloured in `aquatic()` by its `rock` and `moss` options. Sun glitter is `touches()` in `waterMaterial`.

## World-rule changes on this branch

- No walls. Zones that need gear no longer block; a current (`state.drift`) pushes back harder the further in the
  boat goes, toward the last open water. Islands are the only solid thing and the hull slides along them.
- Creatures over size 150 spawn only in `current` and `trench` water. The first giant moved out of the home shallows.
- The radar and region banner are hidden in CSS. A small anchor at the screen edge points to the home dock.
- Life roams and reacts (`moveEntity`): everything wanders its own patch; skittish fish dart off; elusive (rare) ones dive
  and outrun a hull that comes at them faster than a drift. Surfacing is now a world value (`item.shown`), and only
  what has come up can be hooked (`catchable`). Small common fish are up most of the time.
- Ship's gun (`gear.cannon`, `weapon`, `fire`): hold right mouse and left click, or press F. Four levels bought with
  plates, pearls and pirate salvage; the last one fires by itself. All projectiles live in `state.shots`.
- Pirates (`prowl`): raiders ram; the Corsair Cutter (mini-boss) circles and shells; the flagship The Gallows Tide
  sails with a cutter and four raiders. Sinking them gives salvage and crowns.
- Sleepers (`lurk`, `provoke`): every two-by-two block of chunks that has trench water holds one hidden boss
  (Knotmother, Pale Choir or Drowncoil). A cast wakes it; the gun fights it; it goes back to sleep if you leave.
- Landmarks (`state.landmarks`): standing stones, colonnades, a fallen colossus, drowned towns, leviathan bones,
  shipwrecks. No collision. A legend creature often keeps to one. Each legend can be caught once per voyage.
- Shipwreck: at zero hull the boat sinks for a few seconds (`state.sinking`), then `washUp` puts it somewhere else
  in open water with a whole hull. Nothing is taken.

- Eight waters. `biomeAt` adds a slow "clime" field: shelf turns to `reef` (Coral Garden) where it is warm, kelp to
  `mangrove` (Rootwater) where it is low, and far out anything but trench can be `ice` (Frostmere). 132 species in all.
- Hunt-to-progress loop: any creature can be hooked. Each has `requiredRod` (1 to 5); every rod level short of it
  multiplies the catch chance by 0.3, and `fierce` ones hit the hull when they break free. A catch gives its material at
  once (`land`), experience, and a journal count (`state.caught`). Level is `levelFor(xp)`; each level opens one hull.
- Shinies: about 1 in 25 spawns is `shiny` (bright wrong colour). Catching one gives glimmer, which buys decorations.
- Boats: `state.boatId`, `state.boats`; built and launched at the mooring or a trader's landing (`buyBoat`, `useBoat`).
  A hull changes speed, hull points, catch luck, number of guns, shot damage and how close wary fish let it come.
  Some are mounts (koi, turtle, manta, whale, lily pad): the hull is hidden and the painted animal swims under the crew.
- Islands over size 96 may carry a `feature`: `chest` (opens when the boat is close), `trader` (counts as a port),
  `fort` (a stationary hostile with a boss bar), `turtles`.
- Controls: scroll switches `state.tool` between rod and gun; left click casts/hooks or fires. The bait wheel (hold right
  mouse) no longer pauses: only an open panel does (`hud.isPaused`). Line depth is no longer adjustable.
- Creatures that dive out of sight come back up somewhere else in their patch (`surface`). Raiders now carry a light gun.
- Spawns were thinned: fewer schools and reef fish, pirate fleets only far from home (cutters past 1600, flagships past 3000).

- Nothing teleports: `surface` no longer moves a dived animal, all speeds go through `swim()`, turns are capped, and a step
  is clamped to 420 units a second. Bottom animals (`item.bottom`) bury when scared (`item.buried`, `item.act`) and cannot be
  hooked while buried; skittish fish burst and coast.
- Levels go to 50 (`xpForLevel`, `MAX_LEVEL`). Hulls open at levels 1 to 50; every gear level has a `level` and material cost.
  The gun has 8 tiers (levels 1/4/8/13/19/26/35/45; tiers 5+ fire by themselves, 7+ pierce). Sail and keel have 3 levels.
- The gun fires flat and straight (`flyShot`): the shot carries to full range and hits the first enemy in its path.
- Fishing net (`state.tool === "net"`, from level 3, `world.net`): scroll cycles rod, net, gun. It scoops small rod-1 animals
  that are up, inside a radius of 55, at most 170 away. Bigger ones tear through.
- Digs (`state.digs`, `maintainDigs`, `raise`): wrecks, caches and relics on the bed, about one per 2.6 chunks. Stop over one
  and hold E to winch it up for crowns, materials, sometimes glimmer or one of 14 curios (`state.curios`).
- HUD: hull and level bars are one block at the top left (`#hud-vitals`).

- Free sailing: no gear gates, no push-back current, no conveyor in the Ravel Current. `state.blocked` is always null and
  `state.drift` zero. Only hull, damage and weapons limit where the boat can go.
- Bosses are smaller (270 to 330), rarer (three trench blocks in ten, past 2200) and staged (`maintainBoss`): near a
  sleeper `state.dread` rises; linger inside 300 and it starts to `stalk` (`state.boss.stage`, `escape` runs 1 to 0 over
  8 seconds; sail past 440 and it lets go); then `fight`. A hook still wakes it at once. Bosses and big pirates have a `level`.
- `state.dread` (0..1) drives the look and the sound: `uStorm` (bigger, darker swell; the boat rides it), the paint
  filter's `uDread`, and `music.set({ danger, fight, speed, sinking })` (drone, heartbeat, war drums, hull and water noise).
- Creatures are up less (`showing` .14 rare, .42 small, .24 others) and the renderer fades a body out by `shown`
  (`model.fade`, a screen-door discard), so what is down is not seen even in clear shallows.
- The rod is not bought: `syncRod` sets its rank from the level (`rod` event). Turtles and anything of size 140 or more
  are `heavy`: the rod refuses them, the harpoon takes them (`world.harpoon`, tool `harpoon`, from level 5).
- On a `catch` event the renderer stands the Lamplighter up holding the animal over his head (`cheer`).
- Trading junk (`merchant`, `vessel: true`): roams open water, heaves to when the boat is near, counts as a port.
  `state.dockAt` says where the boat could dock (`home`, `island`, `ship`). `renderer.yard(on)` is the close orbiting view.
- `state.look` (hat, scarf, coat colours from `HushWorld.looks`, `interact('setLook', 'scarf=#hex')`).
- Tasks: `state.quests` holds three at a time (`catch`, `net`, `sink`, `raise`); the world pays and replaces them (`quest` event).
- The Drowned City (`metropolis` landmark): one fixed far along the trench line, a very few others past 4200. The renderer
  digs a 310-deep basin under it (`rebuildBed`), so tower roofs sit just under the keel. Four Rust Wardens (`machine`,
  cannot be caught, `plans.robot`) walk it and The Custodian (boss, level 45) sleeps at its centre.

- Interface: at sea only the vitals block, two corner buttons, the tool badge and short prompts. Tab/I opens the field
  book (Bag, Journal, Tasks, Curios, Options; picture tiles). E at a port docks into the yard (`#hud-yard`, `hud.dock`,
  `hud.isDocked`): Shipwright, Gunsmith, Rod & tackle, Sail & keel, Decorations, Lamplighter, Trade, Repair. All buying
  and building happens there. Scroll cycles rod, net, harpoon, gun.
- Not checked: the sounds by ear, the harpoon and auto-rod cards in a real game, a trading junk's yard, tasks completing.
  The Custodian still fights with the Knotmother's tentacle arms. Reef scenery and forts can appear inside the city.

- Taming and towing are gone (no `tug`, no tow speed, no passive catch). `state.fleet` (up to `FLEET_MAX` = 3 befriended
  species) swims round the boat as `state.escort`; `interact('befriend', id)` takes one from the hold,
  `interact('fleet', id)` toggles a member. `state.tow` is always null.
- Flotsam (`state.flotsam`, `maintainFlotsam`): about five barrels, crates, bottles and chests adrift near the boat;
  sailing over one takes it (`pickup` event). `maintainSightings` sends `spot` when something rare, legendary or shiny
  comes up within 430, and now and then sends a `fierce` animal through a nearby shoal (`hunt`).
- Renderer: the Lamplighter reacts with a symbol bubble (`react`, `EMOTES`); anything that is up leaves a ring on the
  surface every few seconds; a sleeping boss shows one slit eye that opens with `shown` and `watch` (`eyes`); the paint
  pass is graded per water (`TINTS`, `uTint`); pirates carry pennants, shields, a ram, lit stern castles; the home
  mooring is Mosslight Keep (tower, shed, crane, market, lantern lines) built into the `dock` group; the pixel mode is gone.
- `plans.robot` is now a moss-covered stone golem built from blocks. Creature materials are lifted out of the water
  tint (wet highlight, rim) in `deform`'s fragment hook.

- Creature look (`creatures3d.js`): `skin()` cuts hard-edged print markings (tiger, rings, grid, saddle, koi, bands, dots, mask,
  scales, blotch); `finSkin()` paints rayed fins; `eyes()` gives a bright iris, pupil and spark (`P.eye`); fish have builds
  (deep, chunky, bump, long, hump), a mouth line, gill line, tail kinds, and `o.fangs` (an underslung jaw with teeth) when
  `fierce`. `grow()` puts coral, sponges, anemones, moss, stones, crystal or ice on crabs, turtles and some fish, chosen by
  habitat in `design()`. `shapeFor` pushes the four palette colours apart before painting. Rays and whales have their own skins.
- Specimen sheet for judging bodies without the game: `node <scratch>/mkview.cjs <project> viewer.html` (not in the repo); it
  loads three, the species tables and `creatures3d.js` and lays every animal of a plan out in a grid (`?plan=fish,shark&tilt=.7`).
- The trader is no longer a junk: `buildEatery` in `render3d.js` is The Kettle & Shell, a round tea house with striped awnings
  on the back of a swimming giant turtle. It is rarer (`room(51, 7) < 0.055`) and bigger (size 210).
- `dressBoat` gives every hull a figurehead picked from the boat id (fish head, dragon, horned skull, crane, lamp curl), bands
  and a badge on the sails, and a stern pennant.

- Creature lab (`src/creaturelab.js`, `HushLab`): the new way to make animals, one deep model per kind. A kind has genes
  (numbers, choices, colours: `HushLab.CRAB`), a painter that draws the skin on a canvas seen from above and mirrored
  (`paintShell`, `paintLimb`), and a jointed body of nested groups (`crab`: shell, eight legs, two claws with closing
  fingers, eye stalks). `randomCrab(seed)`, `mutate(genes, amount, seed)`, `crabFor(id, palette, quirks)`, `presets` (six
  crabs drawn from photographs). See the next bullet for the kinds that exist.
- `CreatureStudio.html` (built by `node tools/build-studio.cjs`, offline, committed) is the editor: sliders, pattern,
  colours, random, 12 mutants, a reference picture beside the model, save by species id, download `crabs.json`.
  `lab/crabs.json` is read by `build.cjs` into `HushLabGenes`; a key that matches a species id replaces that species.
  In the game `labCrab` in `creatures3d.js` wraps a lab crab in the usual model interface; crabs without saved genes get
  genes grown from their id and palette. Helmet crabs still use the old plan. Lab crabs carry no coral growth yet.

- Lab kinds (`HushLab.kinds`: `crab`, `serpent`, `fish`, `turtle`; each has `spec` (numbers, choices, colours), `defaults`,
  `presets`, `build`, `random`; `HushLab.build(T, genes, opts)` dispatches on `genes.kind`). A gene name must not be both a
  number and a colour (that bug happened twice). The fish is one material: its canvas holds the side-on skin plus a strip of
  flat swatches (`SW`) that fins, eyes and teeth point their UVs at, so a school is cheap. Serpent and turtle use `toolkit()`
  (cut planes, `horn`, `plate`, `loft`). In the game `labBody` in `creatures3d.js` builds plans `crab`, `eel`, `fish`, `turtle` from
  the lab (`crabFor`, `serpentFor`, `fishFor`, `turtleFor` grow genes from id, palette and `design()` quirks); sharks, whales,
  rays, jellies, squid, frogs and the rest still use the old plans. The saved-genes file is `lab/creatures.json`.
- All old-plan bodies are faceted: `loft` in `creatures3d.js` lays the fine vertices on a few flat planes (chipped corners)
  and `finish` de-indexes for flat normals. `entity.strain` (a mutant) turns the palette and re-rolls the body.
- `src/lairs3d.js`: `HushLairs.build(T, kind, seed)` makes `gate` (The Pale Gate: red gate, barred doors, lamp avenue) and
  `watchers` (a field of small stone figures with lit bowls). `render3d.js` builds one for each `state.landmarks` entry of
  that kind; near a gate `pale` rises and the paint pass (`uPale`) turns everything but red to white fog. `HushWeather`
  (same file) is one instanced cloud of soft cards round the boat: rain, snow, petals, leaves, ash, embers, mist, fireflies,
  driven by `state.weather` ({ kind, amount, storm, wind }) or, without it, by the water; `flash` is lightning (`uFlash`).
- New waters `volcano` (Cinderwater), `marsh` (Reedmere), `canyon` (The Sunken Stair) and real icebergs in `ice`. Their weights
  ride a second blurred grid (`uClimes`, `climesAt`). `?verify&biome=volcano` forces the look of one water everywhere.
- Fishing is a reel fight: a hook starts `state.reel` ({ keys, index, time, limit, slips, maxSlips, pull }); arrows or WASD
  answer with `world.reel(dir)`; longer and faster the further the animal is above the rod. `HushWorld.ecology(x, y)` gives the
  area level and what lives there (`docs/ecosystem.md`). HUD: `#hud-kit` bottom left (tool, neighbours, bait), wheel on Q or
  right mouse, 1-4 pick tools, `#hud-reel` strip, `#hud-area` danger chip.

- Fishing is no longer the arrow-key reel: a weak animal lands at once; one above the player's level (or a legend, alpha,
  Colossal) fights. `state.reel` = { id, species, level, pull:[dx,dy], stamina, tension, gap, ... }; the player sails AGAINST
  `pull` to drain stamina and eases off when tension climbs; `world.reel()` is a no-op. Numbers: `docs/ecosystem.md` section 6.
- One companion (`state.companion`, `state.friends`, `FLEET_MAX` = 1, `interact('companion', id)`); each species has a passive
  skill (`HushWorld.companionSkill(id)`, 13 skills, section 11 of the ecosystem doc).
- Trophy forge: big catches, bosses and pirates leave trophies (`state.trophies`); `HushWorld.forge` is four ladders of six
  (`rod`, `hat`, `mask`, `robe`), built at a port (`interact('forge', id)`, `interact('wear', id)`, `state.worn`). The renderer
  repaints the Lamplighter from the worn pieces (`crew.dress`): woven bowl hat with glass floats, carved mask under it (seen
  when he tips his head back to show a catch), patterned robe.
- Camera moments (`zoom`, `reveal` in `render3d.js`): in close for a small catch held to the camera, out for a giant lifted
  overhead, out to about twice the view for the first sight of a lair, and out and leaning toward a boss for the whole fight.
- `src/bosses3d.js` (`HushBosses.build(T, id, seed, { material })`): eleven bosses with their own bodies, animated attacks
  (`slam`, `sweep`, `beam`, `charge`, `rain`, `ring`, `whirl`, `spit`), three damage phases and built-in effects. The renderer
  keeps them in `titans` (not `swimmers`), scale `size * .44`, and feeds `update` from the entity (`asleep`, `hp`, `attack`).
  `renderer.portrait(id)` / `HushPortrait(id)` shoots a boss once and returns an icon on a brushed seal.
- `state.hazards` (telegraphed danger shapes: circle, line, ring, cone) are drawn on the water by `danger()` in the renderer.
- `src/stage.js` (`HushStage`): letterbox bars and a brushed name card with the boss icon when a boss wakes or a lair comes
  into sight; the three-chest spoils screen (`state.spoils`, `interact('spoil', n | 'done')`); the hunt tracker (three task
  rows, top right); the boss face on the health bar. `src/radar.js` (`HushRadar`): the small see-through chart, bottom right.
- Lairs: any landmark whose kind `HushLairs.has` gets a set piece; its `mood` (tint, fog, weather) is blended in by nearness
  (`lairMood`, paint uniforms `uFog`, `uFogAmt`). The white sea of the gate is still `uPale`.
- Paint pass extras: cloud shadows drifting over the sea (`uDrift`, `uSpan`) and a nine-minute day (`uSky`, `uNight`: gold
  before dusk, a blue night with the lantern's pool round the boat, rose dawn). `?verify&hour=.8` holds the clock.
  A NaN fix lives here too: colours are clamped before `pow`, or deep blue turns the frame black.
- Reef scenery is a planted coral garden (`coralKit` in `scenery3d.js`: staghorn, table, fan, pillar, brain), one colour family
  per stretch of reef, each stand one big growth, a few middling, many small.

- `src/ships3d.js` (`HushShips.build(T, kind, seed, { material })`): `raider` (longboat with outrigger), `corsair` (war junk), `flagship` (the black
  anglerfish ship) and `fort` (sea fort on rock stacks). Four draw calls each; the ship rocks itself, so the renderer sets only position and
  `rotation.y`, then `update(dt, { time, speed, turn, hp, firing, sinking, alert, wind })`. Pirates in the swimmer loop and forts in
  `scenery3d.js` use it; `firing` is inferred from fresh entries in `state.shots` near the ship.
- Lab kinds `ray`, `shark`, `whale` (block `// >>> big kinds` in `creaturelab.js`; per-species genes in the `BIG` table of `creatures3d.js`): one mesh,
  one canvas skin, vertices moved on the CPU. `CreatureStudio.html` has the three kinds.
- Shop pictures are photographs of the real models (`HushShot(key)` in `render3d.js`: returns a data URL or null and queues the shot; when it is
  developed every element with `data-shot="key"` is filled in). Keys: `boat:<id>` (the live skiff is dressed as that hull and shot; only while
  docked) and `animal:<species>` (used by `picture()` in `hud.js` for every species whose poster is a drawn PNG; the painted webp posters stay).
  `HushTryBoat(id)` stands another hull at the dock while its tile is picked in the shipwright (`stage.js` reads the pressed tile each frame).
- The trader is a wading tortoise (`buildEatery`: shell with scutes, four stepping legs, neck, blinking head, a lantern hung before its nose;
  `userData.walk(dt, time, speed, step)`), drawn at `size / 150`, not riding the swell.
- Birds (`scenery3d.js`): eight kinds (`BIRDS`), picked by water (`skyOf`), in formations vee, echelon, line and loose; gulls, albatrosses and petrels
  curl round. A pelican, crane or albatross flock sometimes carries a parcel and drops it near the boat, calling `world.interact('gift', 'x,y')`.
  `?verify&birds=pelican!` sends that kind over and over (`!` = carrier).
- Gun tiers have their own shot (`GUNS` in `scenery3d.js`: head and tail colour, length, width, trail reach, flash colour).
- `stage.js` also holds the level-up banner (`HushStage.rise(level)`, shown when `state.level` goes up) and the first-voyage key hints
  (`#hud-coach`: sail, cast, field book, tools; progress in localStorage `hushwater-coach`).
- The home pointer (anchor on the overlay canvas) rides an inner oval and carries a chevron; lair moods tint through `uMood` (never `uTint`).

- Glade look (default): the frame is no longer smeared by one hard Kuwahara pass. `easel` keeps a depth texture; `GLADE_FILTER` in
  `render3d.js` (built by `paintShader`) leaves what is above water crisp, softens by depth under water and by distance from the boat
  (tilt-shift focus, `uFocus`), picks strokes by soft weights (no flicker), shades creases from depth and adds a small bloom (`bloomA/B`).
  `?look=old`, F2 or `HushLook('old'|'glade')` switch back to the first look (`OLD_FILTER`). The easel is at full pixel ratio in glade.
- `src/hero3d.js` (`HushHero.build(T, { oarLock })`): the Lamplighter as one 55-bone skinned figure (3 draw calls) with his own oar, rod,
  harpoon, scarf and hanging gear. `heroFrame` in `render3d.js` picks one pose a frame from the state (`row idle dock cast wait bite fight
  net harpoon gun show lift hurt swim`), dresses him from `state.worn` / `state.look` (`hero.dress`), puts the catch at `hero.hold`, starts
  the line at `hero.rodTip` and the oar ripple at `hero.bladeTip`. He is drawn at 1.5 scale. When the boat sinks he is moved to the scene,
  leaps and swims away (`heroSwim`), and is put back aboard after `washUp`. The old primitive figure remains as the fallback, hidden.
- Small life (`keepLife` in `scenery3d.js`, five instanced meshes): frogs on lily pads (`padSpots`, filled by the scenery pass in
  `render3d.js`) that leap away from the hull, dragonflies, a duck with her brood, fish that jump. Not in the rules.
- Boss fights (rules in `world.js`, bodies in `bosses3d.js`): `state.boss = { stage, health, part (damage phase 1..3), attack, ... }`, moves
  with telegraphs in `state.hazards`, three chests (`state.spoils`), one taming roll per kill (`interact('tame')`, `state.pets`, a pet as
  `state.companion = 'pet:<id>'`), companion orders (`state.order`, `interact('order')`), seas atlas (`state.sea`, `world.atlasNear`).
  Second-pass bodies: whole-body wind-ups, parts thrown off per phase. Per-boss battle music (`THEMES` in `music.js`).
- Keys: X next pal, C pal order, F2 look. HUD: order chip `#hud-order`, tame button on the spoils screen, level banner, ribbon notices.
- Shop art: `gearArt` (guns, sails, keels) and `forgeGlyph` (24 forge pieces) in `hud.js` are drawn SVG pictures; the bow gun is rebuilt
  per tier (`dressGun`, `GUN_LOOKS`).
- Sea turtles are the lab `turtle` kind rebuilt (one mesh: scuted teardrop shell, flight-stroke flippers, forms green, hawksbill,
  loggerhead, leatherback, snapper, softshell); the `SMALL` table in `creatures3d.js` says which each species is.

- Encounters, stage two (rules in `world.js`, numbers in `docs/ecosystem.md`): pirates only in the atlas's pirate seas (never near home);
  every sea outside home has a chief (a named alpha: `entity.chief`, `name`, `level`, `hp`, `style`, `threat`; while it fights
  `state.foe = { id, name, species, level, hp, maxHp, threat, attack }`, event `chief`); wanderers are friendly craft (`entity.npc` =
  angler | mapmaker | ferryman | tinker | castaway; alongside one `state.hail = { id, npc, name, text, cost, gives, can }`,
  `interact('hail')` or `interact('hail', 'no')`, event `npc`); a trial road is a landmark of kind `gauntlet` (`stages[]` with `x, y,
  radius, name, level, cleared`, `lair`, `final`) whose boss is `sealed` until its three chiefs are down (`state.trial`, event `trial`).
  `world.atlasNear(x, y, r)` lists `chiefs`, `trials`, and each sea's `npc`. Bosses and chiefs hit much harder the further they are above
  the player's level (`HushWorld.levelEdge`, `threatOf`, `rankOf`).
- What shows them: `drawEncounters` in `stage.js` (chief bar `#hud-foe`, hail card `#hud-hail` with E / N, trial pips `#hud-trial`);
  `dressChief` in `render3d.js` (broken harpoons with rags in the threat colour on a chief's back); `keepTrials` in `scenery3d.js`
  (a red lock gate before each stage, a ring on its water, a road of buoys to the lair; lamps turn gold when a stage is cleared);
  wanderers are drawn by `HushFolk` (`src/folk3d.js`, kinds rival, mapmaker, ferryman, tinker, castaway) when that file is present,
  else by the plain boat fallback. Gulls rest on the water and lift off from the hull (`keepGulls`).
- Lab kinds now also `cephalopod`, `croc`, `frog` (frogs, toads, newts, axolotls), `shrimp`, `nautilus` (block `// >>> small kinds` in
  `creaturelab.js`; `LABKIND` and the `SMALL` gene table in `creatures3d.js`). One mesh and one material each.

- Look (default `fine`; `?look=old|glade`, F2 cycles, `HushLook(name)`): `FINE_FILTER` in `render3d.js` is the first Kuwahara
  painting with a much smaller hard-edged brush on a canvas up to 1.5 times the screen (about a third of the old stroke on what is above
  water, two thirds under it), fine drawing put back by an unsharp step, strokes anchored to the sea, a soft copy of the frame (`softA`,
  `tSoft`) mixed in only at the rim of the frame (the owner wants bokeh at the very edge and faint), bloom, and sun pools (`sun` = 1 in
  the shared shader body). The sun is lower and warmer (`SUN`, hemisphere light cooler). The owner's rule: keep the old painterly
  style, no outlines, more and finer strokes; study their references against a screenshot before changing the look.
- Wheels: right mouse is the pal wheel (ten places, `palChoices`), Q the item wheel (`itemChoices`: `HushWorld.items`, `state.items`,
  `state.quick`, then bait); tools are only on scroll and 1-4. `hud.setRadial(on, x, y, 'pals' | 'items')`. Item pictures are
  `ITEM_GLYPHS` in `hud.js` (`HushItemArt(id)`); running buffs are discs under the vitals (`drawBuffs` in `stage.js`).
- Items (rules): twelve in `HushWorld.items` (tar, tea, baitoil, chum, powder, lampoil, treat, ward, horn and the three baits);
  `interact('use' | 'brew' | 'quick', ...)`, `state.buffs`, events `use`, `buff`, `brew`. Brewing has no shop page yet. Dash:
  `world.dash()` on Shift (`state.dash`). Pal roster up to `PAL_SLOTS` (10), one swimming.
- The sea moves (`render3d.js`): the hull is a float on a spring over a short chop (`hullPitch`, `hullRoll`, `hullHeave`), bow spray;
  `spray(x, z, count, power, spread, lean)` is an instanced pool of drops; fish hop, rays and whales breach (`item.leap`;
  `globalThis.__leapNow = true` forces one for testing); crabs with a stone in reach back in under it when they bury (`rockNear`,
  `item.den`). One wind (`shared.uWind`, `GUST_GLSL`, `gustAt`): gust fronts darken and ruffle the water, lift lily pads, and are
  passed to ships and wanderers. Weed, trees, the hero's scarf and the birds do not use it yet.
- The chart (`radar.js`) also shows chiefs (crown in the threat colour), wanderers (teal sail), trial locks and the mapmaker's marks.
- In progress: `src/trader3d.js` (`HushTrader`, a wading elephant with a trading post, to replace `buildEatery`), pirate crews with a
  generated name, colours, emblem and a home base per pirate sea (rules first, then flags on `ships3d.js`).

- Sun engine (`render3d.js`, the block after `nightNow`): one sun for everything. `SUN` (mutated in place) moves with the hour
  (rises at hour .94, sets at .69, 16 to 56 degrees high, lower over ice; a pale moon at night), `shared.uSunTint` (colour, and in
  `a` how much gets through: cloud, storm, ash, `state.dread`) and `shared.uSunDown` (sideways travel per unit depth after refraction).
  They drive the directional light, its colour and shadow strength, the sparks and sheen on the water (`lobe`, `sheen`, `sparkle()`
  replaced the white ovals), the light nets and shafts in `aquatic()` (`sunIn`, `beams`) and the sun pools of the paint pass
  (`uSunAmt`). `globalThis.__sunNow` shows the state; `?verify&hour=.62` is late gold light.
- Ran pass: speed blur along the boat's way (`uRush`; from about 128 units a second, so on a dash), fights graded to dark slate
  with reds and golds kept (the `uDread` block of the paint shader), headings roughened like brush and ink (SVG filters
  `#hush-ink`, `#hush-rough` made in `stage.js`). The owner's Ran references: saturated primaries on a huge muted field, deep
  blacks, tiny figures in a big landscape, huge dry-brush calligraphy with splatter, panned motion blur, fire against black smoke.
- Pirate crews (rules): every pirate sea has a crew (`sea.crew`, `world.crewOf(id)`, `entity.crewLook` = name, captain, colors
  [main, trim, sail], emblem, pattern, base) and one fort that is its base; sinking it routs the crew and gives its flag
  (`state.flags`). `drawCrews` in `stage.js` shows a card on first sight; `render3d.js` and `scenery3d.js` pass `crew` to
  `HushShips.build` (the ships do not use it yet: a helper was painting flags into `ships3d.js`, `HushShips.flag(crew, w, h)`).
- Galley tab in the yard (`yardViews.brew` in `hud.js`): brew the nine items, add one to the Q wheel.

- Harpoon drag fight (done): `state.haul` (rules: id, name, level, hp, maxHp, pull, rope, speed, phase surge|tire|dive|stun|ram,
  open, x, y), `world.strike()`, events `haul`, `strike { kind: 'iron' }`, `haulEnd`. The renderer draws the rope (`towStrand`),
  irons, spray and a braced hero; `drawHaul` in `stage.js` is the bar (strength, rope strain, the way it drags, STRIKE call).
- Crew flags (done): `HushShips.build(..., { crew })` paints colours, pattern and emblem on all four kinds; `HushShips.flag(crew, w, h)`.
- Ships under half strength burn (`burn`, `drawPyre` in `render3d.js`): black smoke down the wind, fire at the foot.

- Stroke engine (`src/strokes3d.js`, `HushStrokes`, before `scenery3d.js` in the build): paint lives on the models, not only
  in the frame filter. It rewrites three's shader chunks once at load (`common`: varying `vBrushAt` + `hbDabs`; `begin_vertex`
  writes it in world units so dabs stick to a model; `opaque_fragment`: for Lambert/Phong/Standard/Toon the sun-to-sky ratio is cut
  into bands .6 of a stop apart with every dab shifting the cut, shade goes cooler and richer, each dab has its own tone, one hard
  rim accent). The bed uses world position (`vBrushAt = vWp` in `aquatic`). `?strokes=0` off, `?strokes=2` doubled. Study behind it:
  Fortiche (hard painted light planes, coloured shadows, graphic rim lights and highlights, flat 2D effects, one hue per shot).
- Paint filter: `FINE_FILTER` has two brushes (broad, loaded from a mip of the frame, on sea and bed; small on what is above water
  or just under it). The easel texture keeps mipmaps. Motion blur only while sprinting.
- Sun on the water: `ripples()` in `waterMaterial` is eight wind waves as slopes; a glint is where the slope mirrors the sun into
  the eye (`need`), with a lobe widened by the pixel footprint, so glints slide with the waves and never blink. `glow` is the
  sun's road. The blinking `sparkle` cells are no longer used.
- Tiny Glade (installed at C:\games\steamapps\common\Tiny Glade; shaders are compiled, only data was read): time of day is
  hand-set keys of sun tint, sky low/high colour and fog; grading is mild (ev +.3, contrast 1.05, saturation 1.02, a LUT at .4);
  its pipeline has a sky-visibility volume, screen shadows, froxel fog, GI, and a painterly mode that generates and rasterises
  strokes. Not copied; the sky ambient here is still one fixed hemisphere light.
- Sprint: Shift held calls `world.sprint(true/false)` (`state.sprint = { on, want, energy, max, spent, rest }`); `#hud-breath` in
  `stage.js` is the yellow bar under the vitals (red and pulsing when winded); the item `tonic` (Ginger Fizz) restores it.
- Solid things: `world.setSolids(key, circles)` / `world.solidAt`; `keepWaters` in `scenery3d.js` registers icebergs, big floes,
  basalt stacks, standing pillars, snags and mangrove trunks under the key `waters`. The renderer answers a `bump` event with spray
  and a jolt. A depth-only lid across the gunwale (`parts.lid`) keeps the sea from drawing inside the hull.
- The trader is the wading elephant (`src/trader3d.js`, `HushTrader`); the camera stands back near it.
- Seabed relief in `seabed()`: rock spines, tide gullies, shelves, dunes; the bed grid is 89 x 89 at 20 units.

- Stroke engine, second part (`strokes3d.js`): painted normal maps (every dab leans the normal its own way; `?normals=0|2`), soft
  edges (`HushStrokes.soften(root, ms)`, called every frame on the scene: each flat-shaded geometry gets smooth corner normals and
  `aEdge` = distance to each crease + face size; the fragment shader rolls the normal over in a ragged band along creases, define
  `HB_SOFT`; `?edges=0|2`), and small lights on underwater models where the light is low (define `HB_WET`, set by `aquatic()`; `?glow=0|2`).
- `PaintStudio.html` (`node tools/build-paint-studio.cjs`, committed): the same model four times (mesh, + soft edges, + painted normals,
  + dabs and stepped light) for the crab, ships, lab animals, hero, dread bodies and plain test meshes.
- Dread (`src/dread3d.js`, `HushDread`: eye, hump, maw, coil; `drawDread` in `render3d.js`): rules give `state.gaze`, `state.worm`
  (graveyard landmark, humps one by one, head, fight as boss `abyssworm`), `world.graveyards()`. The trader is the castle crab now.
- Smoke and fire on burning ships are soft camera-facing puffs (`puffMaterial`), not lumps. Not yet seen on screen.
- Steam data study (Tiny Glade json, Wallpaper Engine particle presets): smoke = 100-200 soft overlapping cards, alpha .15-.4, grow 3x,
  fade in 20% / out 50%, darken over life, drag, no gravity; mist = ~20 huge cards at alpha .1-.2; rain = streaks along velocity + faint
  sheets; snow/dust sway ~1 Hz and flicker; every glow = hot core + faint halo 10-20x bigger; fog authored per hour (10-30x thicker at
  dawn/night, magenta dusk, blue pre-dawn); particles fade into fog and against scene depth.

- Done since the list below was written: recruits and the errand card (`#hud-errand`, R to help; allies drawn as stand-ins); sunk ships leave
  wreckage to loot (`buildFlotsam('wreck')`, finds say what they gave); `MotionStudio.html` (`node tools/build-motion-studio.cjs`) and strokes
  tied to distance travelled (`// >>> motion engine` in `creaturelab.js`); a streak in the frame behind the three fastest animals (`uSmear`);
  clearer notice wording (`REACTS` in `hud.js`); glow points only well under water.
- Type (owner's rule, 24 Dec late): every Latin word is one sans stack (Century Gothic, Avenir, Helvetica; the `hush-type-reset` block at the
  end of `hud.css` forces it), headings light, upper case, widely spaced; no rough or ink filters on type. The owner's pins: big flat fields
  of deep red or teal, lots of empty space, small tracked caps, one accent colour, a plain vertical brush mark. No splatter, no extra detail.
- In flight when this was written (check for the files, then wire them in): 18 new bosses as `src/bosses3d-b.js` and `src/bosses3d-c.js`
  (wrap `HushBosses.has/build`; add both to `build.cjs` after `bosses3d.js`), flat icons `src/bossicons.js` (`HushBossIcons.url(id, size)`,
  to replace the model portrait on the boss card and bar; add to `build.cjs` before `stage.js`), a theme per boss in `THEMES` (`music.js`),
  the rules for the 18 (rules helper, report "BOSS ROSTER DROP"), the fishing ring (rules report "REEL DROP": `state.reel` with `chance`,
  `beats`, `cue`, `hits`; `world.reel()` is the timed click; the HUD ring, white prompt and catch percentage are NOT built yet), and the
  motion helper's squid arms, PARTS lists and simpler studio.
- Played through on 24 Dec late, no errors: field book, yard, a cast to a catch, a corsair sunk to five lootable pieces, a lair by night.
  Not played: a boss fight to the chests, the worm's head, a real errand, a haul.
- 25 Dec, done and pushed: the fishing ring is drawn (`drawReelRing` in `render3d.js`, on the overlay canvas; a click calls `world.reel()` in
  `main.js`); `HushBossIcons` is the boss picture everywhere (`portrait()` returns it); 30 themes; rules for 18 new bosses (they borrow lair
  kinds and have no bodies until `src/bosses3d-b.js` / `-c.js` are finished and added to `build.cjs` after `bosses3d.js`).
- 25 Dec, UNFINISHED (owner's newest asks; continue here):
  1. Escape streak: rewritten to trail along the animal's own path (`uSmear` head + lag point, `uSmearB` older lag point + width; lag points
     in the swimmer loop). It compiles and the game runs, but it has NOT been seen on a fleeing fish yet. Test it (a test animal needs
     `visible = true` and `shown = 1` forced every frame), tune it; the owner called the old one rigid.
  2. Rare sighting: the owner wants no words; instead ONE much rarer radiant animal that glows under water, with a shimmering music cue; landing
     it pays well and that individual becomes a pal. The rules helper was asked for it (report "RADIANT DROP": `item.radiant`,
     `state.radiant`, events `radiant`, `state.offer`, `interact('radiant', 'now' | 'keep' | 'later')`). To build after it: a glow and sparkles on
     any entity with `radiant` (halo visible even when the body is down), a `radiant` layer in `music.js`, a keep/later card, and remove the
     "Rare catch nearby" bubble (`REACTS.spot` in `hud.js`).
  3. Squid and octopus arms still look dead in the game (owner). The motion helper was sent back to judge from the game camera and raise arm
     travel (cruise at least .35 body lengths) and to check what `labBody` is fed. Check its report, look in the real game.
  4. Stalking predators (sharks and others that circle, charge and are fought with the gun), rod salvage (hooking sunk crates and treasure
     with a cast), and basic materials cut to 3-5 kinds: all asked of the rules helper; renderer and HUD parts not started.
  5. The owner wants a real hand-played session and a critique, not scripted checks with screenshots.
  6. Frame rate, measured once in a visible tab on the Radeon VII: 51 fps at 1438 x 970, pixel ratio 1.25, home waters. The owner's friend asked
     whether to move to Godot or Unity: answered that almost everything here is generated in code, so a port buys little unless a Steam
     release or a frame-rate wall forces it; a fuller comparison was offered.
  `src/world.js` in the folder may be ahead of the commit (helper mid-edit): `node --check` it before taking it.
- 25 Dec, owner decisions: stay in the browser for now; once the open asks above are wrapped up, push the lighting toward Tiny Glade (order: stable soft shadows + frame blending, occlusion and contact shadows, sky and sun keyed by hour with sea bounce, fog with shafts, halo glow, one wind, water reflections/foam/caustics), with a performance pass first, and TRY three's WebGPU renderer in Chrome to see what gap it closes (untested: r170 bundle here is the WebGL build). Whether to keep brush strokes at full strength or soften them was asked and not answered. Squid/octopus arms were fixed in the lab (strips from the game camera) and pushed; not yet watched in the running game.

## Owner's asks of 24 Dec night, NOT done yet (do these next, in this order)

1. Icons and notices: "Hunter near" is not understood. Every bubble/notice must say at a glance: danger, treasure, rare sighting,
   friend. Check why treasure drops (flotsam, chests, bird parcels, dig finds) are not seen in play.
2. Fonts and graphic design are "really poor": study the owner's Pinterest pins in their Chrome first, then redo type and HUD.
3. Flickering shadows; is the game too heavy? Measure, streamline (paint filter taps, shadow map, soften sweep cost).
4. Castle crab movement (helper was redoing it: pause, settle, rise, sideways tetrapod walk, pivot). Check it in game.
5. Creature anatomy/motion audit helper was fixing the worst lab kinds (creaturelab.js, creatures3d.js): check its report, build, commit.
6. Move all other smoke/dust/splash (sandPuff, cannon smoke, chimney smoke, spray) to soft puffs; mist cards; rain streaks; per-hour fog keys.
7. Glow: add the halo layer; lighting ambience toward the owner's two Tiny Glade castle refs (warm window lights at night, snow day).
8. Recruits (rules helper part 3: state.allies, state.errand) to draw; worm: HUD/music for gaze and worm events, wreck models, no chests yet.
9. Bosses redesign toward colossal scale; ruins, shops, ships, equipment upgrades.

## Next up (asked for by the owner on 24 Dec 2026, not done yet; continue here)

1. Owner's newest asks (24 Dec, evening), partly done: check with them that the painted look is now right (broad strokes back,
   detail kept); stroke engine second pass (stepped animation on twos for characters, hand-drawn style effects for fire, smoke
   and splashes, painted specular shapes, per-model stroke size); sky ambient by time of day (authored keys like Tiny Glade's)
   and sea-colour bounce on hulls; caustics from the same waves as the glints; contact shadows; more water dynamics.
2. The rules helper was still finishing collisions (ships steering round islands, vessels and big animals as solids) and the
   docs: `src/world.js` in the folder may be ahead of the commit; run `node --check`, play it, commit it with `docs/ecosystem.md`.
   The elephant has no collision yet and its landing stage drags through the water.
3. More of Ran: a storm sky (black cloud, lightning) over fights, bigger brushed title cards with a red seal for bosses, seas
   and crews, interface icons redrawn as brush strokes, tall vertical banners in the crew colour on forts and flagships.
4. Open deep water still breaks into square blocks under the paint filter (`hard` in `FINE_FILTER` softened it only partly):
   find whether the blocks come from the Kuwahara pick or from the surface shader's own patches, and fix it.
5. Sun engine, second pass: study the two underwater films (youtube G52dUQLxPzg, YFmV_MRSD7M) further for each species' swimming;
   shafts as screen-space rays in deep water; weather kinds changing the sun more (fog = silhouettes); foam and bubbles (crest
   foam in wind, bubble trails from animals) as their own thing, separate from sun sparks.
6. Show item finds in pickups and chests; wind on weed, trees, the scarf and birds; contact shadows.
7. Not yet played through: a whole haul to the kill, a boss kill to the chests under the harder rules, a full trial road,
   even-level difficulty, the frame rate of the supersampled look on a weaker GPU.

## Direction the user has asked for

- It is an artwork game: every frame should look like a painting (thick oil strokes; Ghibli, Arcane, print).
- Calm and simple from afar, rich up close; a frame often reads as shades of one colour.
- Mystery and deep-sea dread mixed with discovery: creatures are not out in the open. You see them for seconds.
- Regions change gradually and for physical reasons, never as chunks. A continuous sailing journey with no hard stops.
- Believable world in the Avatar: The Way of Water sense: creatures fit their habitat, terrain and vegetation.
- Quality bar: the user's reference image of a small boat over clear turquoise reef water (their reference
  images are in `C:\Users\Rain\Downloads\12323 FISHING`). Match it first, then exceed it.
- The character should be distinctive.

## Known gaps and next steps

- Frame rate has only been measured on a Radeon VII (steady 60 fps). Weaker GPUs are untested. The paint filter (64 taps
  per pixel) and shadows are the likely costs; add a quality setting if it stutters.
- Creature bodies are procedural: the 50 painted species share the 18 plans, so their models do not match the unique
  silhouettes on their posters, only the colours. About 25 of 132 have been looked at in the game itself.
- Animals rise over rocks but the world does not steer them around rocks, weed, wrecks or ruins.
- A giant in water too shallow for it is drawn flattened (`squash` in the swimmer loop) rather than moved to deeper water.
- Not checked on screen: a multi-gun broadside, the piercing gun tiers, hostiles interrupting a dig, the net catching a
  shoal, the cache and relic dig sites, a brand-new save from level 1. Balance of all the new costs is a guess.
- Shots ignore islands. Dig progress is saved only when a site is finished.
- Combat balance is a first guess. Enemy damage, gun costs and boss health have had one short play-test each.
- Ruins are squashed in height to fit shallow water, so towers there are squat. They have no collision.
- Boat looks are the same lofted hull stretched and recoloured, with parts added (`dressBoat`). Bigger ships do not yet
  have their own hull shapes; only a handful of the 30 have been looked at on screen (koi, kettle, dreadnought, tea house).
- Boat prices, experience curve and rod requirements are untested guesses. No one has played from level 1 to 30.
- Mangrove trees, ice floes and forts have no collision. Trader landings sell the same things as the home mooring.
- Not checked on screen: a shiny catch end to end, decorations, land turtles, the music by ear, most new animals swimming.
- Old saves keep working but lose the Harpoon Rig (replaced by the ship's gun, which everyone starts with).
- Deep water with a hidden giant, the tea-stained and violet waters, and the push-back current have not been
  checked on screen, only in code or rule simulation.
- `README.md` still describes the 2D game and its controls (WASD still sails; V toggles a low-res mode).

### 27 Dec, three strange places
`world.realms` (village, Wreckers' Cove, the Unlit Sea; `REALMS` / `REALM_FAUNA` in `world.js`, `state.realm = { id, name, k }`).
Scenery, hour and fog, and the glow layer drawn over the finished painting (star reflections, algae, creature lights, the
great eye) are in `src/realms3d.js`; the six cove animals in `src/odd3d.js`. The worm lives only in the Unlit Sea.
`?verify&realm=village|cove|night` starts the boat at a place. Not yet played through: the worm fight in the dark, catching
a cove animal, docking at the cove trader, sailing in from outside to watch the hour change.

### 27 Dec, frog village and night sea
The Unlit Sea is the ordinary water at night (owner: everything sunk in the water with depth, like the bone skeletons; no moon,
no star field, very few animals). `src/deep3d.js` puts a few bodies in the main scene; only the eye's iris is drawn over.
Frog Village is a fourth realm (`frogs`; `?verify&realm=frogs`; `frogVillage` in `realms3d.js`). Frogs are martial-arts frogs
(`src/frogs3d.js`; original designs, smug and punchable, faces tipped up to the camera). They board the boat and chop or kick
(`board` / `strike` moods), a click or a pal knocks them off. `R` reels in, `T` uses a Repair Kit (`src/helm.js`).

- Frogs are now cel-drawn toads (one bell-shaped body, `PROFILE` in `frogs3d.js`), small (size x .36). Pals pounce on frogs and raiders. A waiting line is pulled back with R, the button, or a click far from the float (`line.phase = 'winding'`). Island and mangrove trees have roots, trunks and limbs. The deep eye stays where it opens.

### 27 Dec, the Frog Engine and the frog army
`src/frogengine.js` replaces `frogs3d.js` (same `HushFrogs` name). One anatomy (thigh, shin, ankle, webbed toes; jump
keyed from slow-motion footage), twelve breeds in `BREEDS` with outfits and weapons; `HushFrogs.missile` and `.portrait`.
`FrogStudio.html` (`node tools/build-frog-studio.cjs`) shows every breed in any pose, with frame strips.
Rules in `world.js`: `FROG_BREEDS`, `FROG_SHOTS`, `state.frogShots` (a click bats a grenade back), one frog blow per 5 s.
A caught frog, or one knocked off twice, can join as a pal (`frogPet`, kept in `state.pets`, `state.frogPal` rides the
gunwale). Owner is considering frogs as the only pals: not decided, the other pals are still in. Owner wants frogs to be
the game's face, "like the creepers in Minecraft".

### 28 Dec, swimming, the frog gang, frog-only pals
- Frogs swim (`mood: swim`, stroke keyed from underwater footage: alternate legs when lazy, both when hurried, float with eyes out).
- Gang breeds (alpha, shades, inked, punk, grinner, sunny) with cigarettes and tattoos; originals only, never copies of the owner's Naruto references. The Lily King's body is the alpha (`bosses3d.js`).
- Enemy frogs perch on the boat (`ride`), somersault into kicks, throw shuriken (click to bat back).
- Pals are frogs only (owner). Other pals sit untouched in `save.shelved`. Everyone starts with a guard frog.

### 28 Dec, later: Wicko, the village rebuilt, more frogs
- The game is now "Wicko and the Lost Lamp" (title, loading line, gunsmith header). The file is still Hushwater.html.
- Frog Village (`frogVillage` in `realms3d.js`): canal of stilt houses, shrine ringed by stone frogs, band pavilion, jar shop. Standing parts are merged by material at build.
- Five more breeds (elder, nightjar, scald, plum, oldshell), original designs inspired by the owner's gang picture. The alpha sits upright (`SUMO`).
- Flocks fly at about 200 (above every roof); lily pads are spaced in height so they do not flicker.

- "Finja" is the owner's working name for the frog pal: it swims beside the boat and climbs on the foredeck only when she lies still. Name tags and a map legend mark you and it. A waiting line is cancelled with right-click, Esc, R or the button. Befriending other animals is off.

### 28 Dec, night: shrine fight and fixes
- Frog King lives only in Frog Village: `world.summonLord()` after the three cups (`state.shrine`, dialog in `helm.js`), rooftop hops via `villageStep` and `world.setPerches` (roofs from `realms3d.js`). `village: true` keeps him out of sea lairs.
- No more timed boss drops (only alphas hunt); `LAIR_RATE` lowered.
- Finja: treads water, climbs aboard amidships after 7 s, fights from a lily pad. Lower right: frog portrait, `HushHero.portrait` head with XP ring.
- Knotmother has no separate sucker meshes (they read as chains).
- Not checked: winning the shrine fight through to the spoils; island tree roots up close. Village roofs can hide the boat.

- The game embeds `assets/opening.webm` (VP9 re-encode, 10 MB); `assets/opening.mp4` is the master. After changing the film, re-encode it. The finja swims with both hind legs together and holds its lily pad until its target is gone.

### 28 Dec, last pass
Bosses enrage at half health; 8+ levels over a boss caps the hits needed. Pirate escorts have a tenth of the lead's health and shot (`lesser`). Wanderers are shops or quests only (recruit errands disabled); shooting one starts a level 35 fight, killing it marks a Tyrant chest (`tyrantsmirk` 0.05%). The frog pal is knocked out after six hits and revives after five minutes (`pet.reviveAt`). Lily is 'Mod Boss LILY' with a katana. Not judged by eye: the dash and slice, the Smirk's darts, the Tyrant chest.
Frog pal attacks rotate chop, kick, whirl (`me.combo`). Wild frogs die to a shot or iron; only the net catches, 1 in 10 (`FROG_CATCH`), with a card (`frogcaught`). Beating LILY gifts a frog (`frogGift`, `FROG_RARITY`); the cups can call them again. Chiefs are landed the moment they die; pirates no longer retreat.
Gun hits on bosses and chiefs have a timed minimum (`CHIP_GAP`, `CHIP_HITS`), thinner the further the boss is above the boat: fights stalled around 30% once the frog pal was knocked out (Moon Eel).
