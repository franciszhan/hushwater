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

## 25 Dec, latest round (all pushed)

### Done
- Eggs lie on the seafloor, are marked when near, and are hooked and wound up with the rod.
- A weapon is always carried (slung, or held and kicking). Each family fires its own thing with a comic word: glove on a
  spring, laser, lobbed grenades, arrows, wobbling blobs. A shot knocks a frog head over heels. The firing crash is fixed.
- Frogs: small, built from your seven drawings (two round soft ones, the content green one, the heavy-lidded loaf, the
  lily-pad cape, the lantern-hat pedlar, the mushroom one, the horned one). They hop, and can be netted or harpooned.
  Their bumps are gentle and never take the hull under a third.
- From the ChatGPT art critique: calmer water, blue-violet shade, a large shadow passing below now and then, hit-stop and
  spray on a perfect stroke, lanterns left by every relit lamp (and one more off home), the hull leaning out of turns,
  corner HUD dimming after a few seconds of cruising.

### Checked
- Rules check passes. In the browser: eight weapons fired, frogs netted and harpooned, an egg wound up, no errors.
- 35 s with frogs constantly spawned and removed: scene objects 4290 to 4292 (no leak), 50 fps.
- A scripted angler reached level 29 in 209 game minutes (400 catches). It never bought upgrades, and with the starter gun
  it did not finish the second lamp keeper (13 to 25% left after 90 s).

### Not done, or not confirmed
- The frogs have not been judged by you; the shadow below is faint.
- From the critique, not done: brushstrokes that follow forms, more material on the boat, hold-to-load casting, a distinct
  fight per species, steering during a harpoon fight, different mechanics per weapon.
- Opening at PUPARIA quality: still a labelled placeholder (needs your AI video accounts).
- Skydive: not tried in play. Starting it from here restarted the Claude session twice; you would need to start it.
- Escape streak never seen on a fleeing fish; rod swing differences not judged by eye.
- Tiny Glade lighting, colossal scale for the newer bosses, balance past level 10 by hand: partly or not done.
- Pull request to `main`: not opened (needs your GitHub sign-in).

## 25 Dec, two-hour pass with GPT and Gemini (all pushed)

### Added
- Brushstrokes follow contours and the current; planked hulls with rope coil, brass studs and cleats.
- Each weapon family behaves differently (burst, knockback, pierce, long-range bonus, slow); fish families have their own
  reel rhythms; steering against a harpooned fish helps; holding the mouse or Space loads a longer cast; bosses are bigger.
- A painted seven-shot opening (by Gemini) replaces the placeholder. Watched through once: no errors.

### Fixed
- Saves and reloads: a fallen lamp keeper stayed fallen only sometimes; unopened chests, floating trophies, event ids,
  bottle charts, hatched pals and carried items were lost; chiefs, shinies and wrecks could be repeated or dodged.
- Money and healing: port repairs locked for good after a rescue; swapping boats healed for free; the tinker sold without
  end; the shrine handed out a charm on every visit; one alpha could be landed again and again.
- Progress: The Veil could never appear; the story stopped at 14 of 30 lamps; the mapmaker sold empty lairs; the two best
  eggs averaged about a thousand hours.
- Traps: the next keeper surfaced on the heels of the last; early hand weapons were weaker than the gun they replaced;
  sprinting against a harpooned fish cost breath and did nothing; bait was eaten on fish too strong to hook.

### After the two agents' last reports
- In-game text now matches the rules (keys, story hints, rod and companion traits, hail prices). H forges in the yard;
  3 picks the gun. Nothing answers under the chest screen; the intro pauses the sea.
- A bot that dodges beat 21 of the 30 lamp keepers on a first try; losses bunched at levels 14 to 22, so the early
  "shorter fight" ramp now reaches full strength at the twelfth lamp instead of the sixth.

### Added last
- Keeper rematches: cast at a lit lantern to call its keeper back for 120 crowns plus 12 per level. Same fight and three
  chests, another taming roll, no lamp to light. So a rare drop is no longer a single roll per voyage. (New rule, chosen
  without you: delete `lanternStruck` in `world.js` if you do not want it.)

### Still open
- Balance past level 10 has not been played by hand (the boss figures above are a bot's).
- Hand weapon and ship's cannon fire together once the ship is up-gunned (left as designed).
- The streak behind a fleeing animal was being drawn over its own body; its points are fixed, but it is still too faint
  to confirm in screenshots. Schools of fish never streak.
- A sunken city tower seen from above can read as a column of black blocks, like a rendering fault.
- Gemini's design suggestions (cut overlapping progression systems, repeatable bosses): `docs/gemini-critique.md`.

## 25 Dec, morning: owner's play notes

- Wave, gust and glint patterns no longer swing with the turning wind (far from home they swept fast and ran backwards); cloud shadows and fog banks lie on the sea itself.
- Lily pads flutter slower and less; seabed rebuilds reuse depths.
- Loading or waking after a wreck in water more than 8 levels above you puts you at the home mooring.
- Great frogs keep to Reedmere and Rootwater and only lunge at a boat that is in them.
- Not reproduced: a long 15 fps stretch seen once right after loading; later loads held 57 to 60 fps.

## 25 Dec, fixes after the patch notes

- Drowned city windows are glassy teal, not black.
- The fleeing streak now draws for fast fish (its length limit rejected them); it is subtle.
- Eight lamp bosses that were far harder than their neighbours have less health. Light hulls (lily pad, kite) still lose boss fights a sturdy hull wins.
- Stutter while sailing is NOT fixed: frames of 60 to 140 ms as new water loads (standing still is a steady 60 fps). Two attempts made no measurable difference and were removed.

## 25 Dec, bug pass with GPT

Fixed: alphas and mutants paid ordinary rewards; a wager lost its stake on reload; keepers and stalkers counted as raiders; reloading could move a boat away from a hooked fish, a paid rematch, a port or a lair; frogs could jump onto shore; a cancelled egg hung half raised; old saves lost part-earned levels; the ?trial save started at the wrong level. A story lamp no longer sends you home on reload.
