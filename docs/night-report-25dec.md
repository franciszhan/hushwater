# Night session, 25 Dec 2026 (branch `3d-rebuild`, all pushed)

Running report: what was done, what failed, what is left. Test build: `node build.cjs`, open `Hushwater.html?verify`.

## Done
- Catch on a zoomed ring: Space (or click) on leap, dive, run. No percentages. A new voyage's first three fish need at
  most three presses. Harpoon: slam Space, each press throws an iron.
- Forty hand weapons from creature materials (yard tab "Hunter's weapons"); the boat gun fires too.
- Thirty lamps in order, one boss system: five chapters of six, the sixth lamp of each with two guardians first and land
  rising. The lamps lie along a winding constellation; a faint star map sits above the radar.
- Boss countdown (5 to 10 s), danger lines, story goal line. Stray lairs no longer hold a boss; random drowned roads off.
- Yard tabs appear only once they are useful.
- Experience curve lowered (level 30 needs 7,059 experience). The 300-catch estimate was wrong, see the end. Gentler first lamp keepers.
- Opening: six painted pictures (`src/intro.js`), Space turns the page, Escape skips; shown once and on a new voyage.
- Rocking follows depth, weather and speed; brushed ripples off a resting hull; painted bubbles and spray.
- Trench Louse is a colossus (walking legs, twisting body, lifting plates). Mangrove crowns thin over the boat.
- Goal line readable over bright water.

## Failed or weak
- Chrome could not screenshot YouTube (another extension blocks it); PUPARIA was watched in the built-in browser, by
  seeking, without sound.
- ChatGPT / AI video was not used. The opening is painted in the game instead. No sign-ins or payments were made.
- A scripted player never won a fight it did not equip for, and could not stand in for a hand-played level 1 to 30.
- Catching was driven by scripted key presses; screenshot delay is too slow for timing by hand.
- Ripples round a resting boat are faint. The louse's legs are hard to read when it is deep.
- One commit (`rocking`) went out with a render crash; fixed in the next commit.

## Later the same day
- Opening is labelled "placeholder"; shot-by-shot script and AI tool plan in `docs/intro-script.md`.
- Glow fish works end to end (it had been choosing animals far too high in level to hook).
- Shop crab sleeps inside its shell until you are close, comes out and walks over; naps with a peek, stretches, waddles,
  rests. Yard camera no longer circles. The small motions were not watched up close.
- Smoke and silt are soft cards. (The first version drew squares; fixed.)
- Watched in the game: a lamp fight to the chests, a harpoon haul, gun modes, the countdown. Eggs tested in the rules.
- Lamp lit now gets its own card; name cards are shorter. Drowned towns have broken roofs and walls.
- 59 fps at 1366 x 970, pixel ratio 1.25, on this machine.

- Played since: the sixth lamp (both guardians, both islands, the Drowned Bell) and the worm up to its fight.
- The worm (and any strong boss) could end a small hull in one blow; a single blow is now at most 60% of it.
- Lamp light pillar softened (it was a flat slab); not seen clearly since.
- The Fathomless has about 9,800 health: a long fight with the gun alone. Balance not judged.

- The story goal no longer stays on the first lessons once a lamp is lit. Haze changes with the hour.

- Scripted climb re-run: level 14 after 279 catches (172 game minutes); it never reached 30. Repeating species pays so little
  that levelling stalls, though the script also fishes poorly. Levelling past 12 needs tuning by hand-play.
- It never beat the first lamp in 90 s with the starter gun (19 to 31% left); first keepers now have less health, not re-run.

## Left
- Opening: final AI render (your accounts needed), or a better in-game version.
- Weather: separate mist banks. (Haze by the hour is in; rain streaks already existed.) Escape streak never seen on a fish.
- Boss size and looks for the newer bosses (only a few seen).
- Newer items never seen: weapon holds other than the blaster, rod swings, mangrove thinning during a fight.
- Balance beyond level 10; weaker GPUs; WebGPU trial; Tiny Glade lighting order.
- Too many systems: fold the net into the rod and the trophy forge into the weapon tree.
- Pull request to `main`: not opened (needs your GitHub sign-in).
