# Hushwater Design Critique (Hard Audit of `src/world.js`, `docs/ecosystem.md`, `docs/night-report-25dec.md`)

Hushwater has a genuinely compelling premise — quiet Kurosawa-scale fishing, thirty dark lamps holding thirty sleepers, and a lone skiff pushing out from Mosslight Mooring. Right now, however, `src/world.js` reads like three different games bolted onto each other over several late-night pivots. Core progression systems have been disabled in-place without cleaning up their downstream dependencies, several exploits completely break money, healing, and XP, and at least two real bugs permanently lock or orphan content.

Below is a concrete audit backed by function names and line numbers in `src/world.js` (8,215 lines).

---

## 1. Exploits & Loopholes (Free Money, Free Repair, Free XP)

### 1.1 Free 100% Hull Repair Anywhere via Boat-Swapping (`interact("useBoat")` / `launch()`)
- **Where:** `launch()` (~L2745) and `interact("useBoat")` (L8018–8022).
- **The loophole:** `launch(id)` sets `state.boatId = id` and calls `syncHull("fill")`, restoring `boat.hull = boat.maxHull` for 0 crowns. `case "useBoat"` has **no `atPort()` check, no combat check, and no cooldown**.
- **Impact:** The moment a player owns any two hulls (e.g., starter `skiff` + second boat), swapping boats back and forth heals the hull to 100% instantly for free. Even if the UI restricts `useBoat` to ports, it still makes port repairs (`getRepairCost`, up to 1.5 crowns/HP) and `state.favour` completely obsolete; if callable at sea, it also obsoletes Hull Tar, Mender pals, and Ferryman allies.

### 1.2 Frogs Completely Shatter the Economy and XP Curve (and Have a `NaN` Glimmer Bug)
- **Where:** `frogNetable()` (L6012), `frogPay()` (L6046–6052), `maintainFrogs()` (L6067–6078).
- **The loophole:** From level 3 onward, up to 3 frogs spawn every 5–12 seconds just 420 units outside Mosslight Mooring (`shelf`, `kelp`, `marsh`, `mangrove`). Any frog with `size < 38` is caught in **one click of the net** (`frogNetable`), with zero bait, zero rhythm fight, and zero danger (frog bumps can never drop hull below 1/3, L6035).
- **The payout:**
  - `crowns = Math.round(frog.size * (fancy ? 7 : 4.5))` → **108 to 308 crowns per frog** (compare: Reef Fry = 9 crowns, level-20 rare fish ≈ 70–110 crowns).
  - `scale = Math.round(size / 4)`, `fiber = Math.round(size / 5)` → **6–11 scales and 5–9 fiber per frog**.
  - **XP bypass:** `gainXp(xpFor(12 + Math.round(frog.size * 0.7), Math.max(3, state.level)))` passes `state.level` as the frog's level! Frogs therefore **never suffer the under-level XP penalty (`XP_UNDER_SHARE`)** and **never suffer `varietyOf` diminishing returns**, even at level 49.
- **Bug on the same line:** L6048 runs `if (frog.fancy && random() < 0.3) state.glimmer += 1;`. The glimmer stock is `state.materials.glimmer`, not `state.glimmer` (`undefined + 1 === NaN`). Fancy frogs silently produce `NaN` instead of glimmer.

### 1.3 Infinite Zero-Cooldown Discounted Bait + Free Gunner's Powder from the Tinker
- **Where:** `offerOf()` (L4520–4530) and `hail()` (L4551–4570).
- **The loophole:** When the Tinker offers bait (`6 worm, 4 shrimp, 3 glow`), the price is `30 + level * 2` crowns (32–44 crowns at levels 1–7, cheaper than the port bait price of `6*2 + 4*4 + 3*6 = 46` crowns), AND `hail()` throws in a free `powder` (normally 2 plate + 1 salvage at level 5) or `tea`. Crucially, unlike `ferryman` (L4546), **`tinker` never sets `item.waved = true`**, and `hail()` resets `hailIn = 0` (L4577). Sitting next to the Tinker lets you spam `interact("hail")` infinitely to cap Gunner's Powder and buy discounted bait on the spot.

### 1.4 Infinite Cheap Ward Charms & Blessings from the Shrine Ferryman
- **Where:** `hail()` (L4541–4550) and `maintainNpcs()` (L4614).
- **The loophole:** For **one common local fish** (e.g., a 9-crown Reef Fry), the Ferryman grants a 4-minute blessing AND a free `ward` charm (normally level 8, costing 2 pearls + 1 plate). It sets `item.waved = true`, which automatically clears the moment you sail 420 units away and turn around (L4614: `if (item.waved && off > 420) item.waved = false`). A 5-second loop lets a level-1 player farm unlimited Ward Charms and keep 4-minute blessings up permanently.

### 1.5 Infinite Re-Catching of Mutant Alpha Common Animals
- **Where:** `land()` (L7623–7670).
- **The loophole:** Non-rare, non-boss catches are never removed from the world; they only get `target.restUntil = state.time + 2.6` (L7624). `land()` clears `target.shiny = false` and `target.mark = undefined`, **but never clears `target.age === "alpha"` or `target.strain` (mutant)**. If you find a single non-rare, non-heavy mutant alpha, you can sit on top of it and farm it every 2.6 seconds forever for `2x * 1.5x = 3x` materials, `2x + 8` XP, and infinite trophies.

### 1.6 Hand Weapon + Boat Cannon Double-Firing Breaks Boss DPS Scaling (and Early Weapons Are a Trap)
- **Where:** `fire()` (L4667–4689), `boatArmed()` (L4693), `armStats()` (L4694–4697), `wound()` (L4025–4027).
- **The loophole:** Once you upgrade the ship's cannon to Tier 2 (level 4) or buy a 2-gun hull, `boatArmed()` returns `true`. From then on, firing with a hand weapon equipped fires **both** the hand weapon (`armStats`: 70%–95% of `kitAt(arm.level).dps`) **and** the full boat cannon simultaneously — plus `1.6x` elemental weakness against bosses (`wound`, L4026). That yields up to **~2.5x the DPS** that `bossHealth()` (`kitAt(level).dps * secs * 2.1`) was balanced around.
- **Reverse trap:** Before `boatArmed()` is true (levels 1–3), equipping a level 2–3 hand weapon (`Reed Popper`, `Silver Needle`) suppresses the starter Swivel Gun (`if (armInHand() && !boatArmed()) return handed;`) while dealing *less* DPS than the free Swivel Gun (`kitAt(2).dps * 0.85`).

### 1.7 Minor Exploits Worth Closing
- **Net double-dips `catch` and `net` quests simultaneously:** `land(..., true)` calls both `questTick("catch", target.species)` and `questTick("net")` (L7627–7628), and `questTick` immediately rolls a replacement quest without docking (L2813). Netting home Reef Fry prints endless quest crowns and XP.
- **Real-time egg timers (`Date.now()`):** `hatchEgg()` (L6738) and `maintainEggs()` (L6774) read wall-clock `Date.now()`, so advancing the system clock hatches 8-hour God eggs immediately.
- **Free Angler Wager Glimmer:** `reelPlan()` gives 1-beat catches for fish 3+ levels under you (L7317); triggering a Rival Angler wager near low-level water lets you win 3 catches in ~15 seconds for free crowns + guaranteed Glimmer.

---

## 2. Dead Ends & Hard Locks

### 2.1 CRITICAL BUG: Free Repair Reward Permanently Breaks Port Repairs!
- **Where:** `getRepairCost()` (L2820) and `interact("repair")` (L8084–8091).
- **The bug:**
  ```js
  function getRepairCost() {
    return state.favour > 0 ? 0 : Math.ceil(...);
  }
  case "repair": {
    const cost = getRepairCost();
    if (!cost) return false;
    if (state.favour > 0) state.favour--;
  ```
- **Result:** The instant a player rescues The Kettle & Shell (`merchantInTrouble`), `state.favour` becomes `1`. Thereafter, `getRepairCost()` returns `0`, so `if (!cost) return false;` **aborts before `state.favour--` is ever reached**. The player is permanently locked out of port repairs for the entire save file (the only escape is exploiting `useBoat` or drinking Hull Tar).

### 2.2 27 of 29 Atlas Lairs Are Empty Shells, and the 31st Boss (`theveil`) Can Never Spawn
- **Where:** `generateChunk()` (L2938–2952), `lampKeepers` (L3561–3562), `lampSpot()` (L3563–3566).
- **The dead ends:**
  1. Line 2944 skips spawning every atlas lair boss except two: `if (lair.boss !== "keptone" && lair.boss !== "custodian") continue;`. Yet the atlas still generates all 27 other lair landmarks, still tells the player `"Something sleeps here: The Reef Baron"` in `sea.notes`, still renders them on the chart (`atlasNear`), and **the Mapmaker still charges crowns to mark empty lairs (`chartFor`, L4491)**! Even `STORY` step 9 tells the player `"Open the chart and sail to a lair."`
  2. `lampKeepers` filters `Object.keys(BOSSES)` excluding `abyssworm`, `custodian`, and `keptone`. There are **34** keys in `BOSSES` (11 original + 18 added + 4 sketch bosses + `abyssworm`), leaving **31** bosses in `lampKeepers` sorted by `BOSS_TIER`. Because `LAMPS = 30` (indices `0..29`), index `30` — **`theveil`** — can **never spawn at any lamp or any atlas lair**.
  3. **One-shot boss lottery:** Because each lamp keeper spawns once when `state.lamps === n` and never respawns anywhere after death, every boss's 2% mythic spoil drop and 8% tame roll is a single non-repeatable dice roll per voyage. Want a boss's mythic relic or pet? If you miss the 2% roll on its lamp, you can never fight it again on that save.

### 2.3 The Story Quests Declare Victory at Lamp 14 Instead of Lamp 30
- **Where:** `STORY` (L560) vs `LAMPS = 30` (L509) and `maintainLamp()` (L3579).
- **The dead end:** The opening animation, `LAMPS = 30`, and `CHAPTERS` build toward lighting all 30 lamps, yet the final entry of `STORY` is `[4, "Relight fourteen lamps", bosses, 14, "Then the water is quiet again."]`. Lamps 15–30 have zero story progression or chapter beats.

### 2.4 Wrecking in High-Level Water Can Trap You in a Death Spiral
- **Where:** `washUp()` (L5082–5100) and `updateSailing()` (L5144).
- **The dead end:** At level 4+, wrecking drops you 800–2,300 units in a **random direction** (not toward home or the nearest port) with **50% hull**, wipes all allies (`loseFleet()`), and takes up to 200 crowns. Because `boat.hull < boat.maxHull * 0.49` imposes a 22% speed penalty (L5144), taking a single stray hit puts you in slow-motion in deep water far from port. Meanwhile, wrecking at levels 1–3 costs 0 crowns and heals you to **100% hull** — incentivizing intentional suicide to heal early on.

### 2.5 Unreachable Egg Tiers (1,000+ Hours Expected Time)
- **Where:** `EGG_TIERS` (L584–587), `eggRoll()` (L6724–6729), `hatchEgg()` (L6738–6756).
- **The dead end:** `god` egg weight is `0.002` out of `~106` total weight in shallow water (**~1 in 53,000 eggs**), or `~1 in 24,875` in Cinderwater. At one egg every ~80 seconds (`EGG_EVERY = [50, 110]`), finding a single God egg takes on average **over 1,100 hours** of active sailing; a Legendary egg (`0.01`) takes **~235 hours**. Meanwhile, waiting 20 minutes for a Rare egg when your 10-slot pal roster is full (or you already befriended that species) dumps **1 raw fish into your hold** (`state.inventory[egg.species]++`, L6750).

---

## 3. Things That Make No Sense (Dead Code, Broken Math, Contradictions)

### 3.1 Biome Gear Gates Are Secretly Disabled (`pushBack = 0`)
- **Where:** `biomes` (L9–11), `gear` (L68–80), `updateSailing()` (L5106–5125).
- **What's wrong:** Shallow Hull ("Enter Chalk Shoals"), Windcloth Sail ("Cross the Ravel Current"), and Braced Keel ("Enter Blackglass Trench") all advertise unlocking biomes, and `updateSailing()` computes `openWater` and `inward` distance — then line 5117 hardcodes `const pushBack = 0;`. A level-1 starter skiff can sail straight into Blackglass Trench. The UI/gear text actively misleads players into spending early crowns on fake gates.

### 3.2 Half-Deleted Harpoon Haul System Leaves Three Rods and a Set Bonus Completely Non-Functional
- **Where:** `updateSailing()` (L5163), `startHaul()` (L6160), `nextHaulPhase()` (L6186), `maintainHaul()` (L6202–6239), `cast()` (L7243–7249), `sets[2]` (L1285).
- **What's wrong:** `maintainHaul()` was rewritten into a rhythm-tap minigame (`haul.at`, `haul.interval`, `haul.window`), abandoning the tug-of-war phase machine documented in `docs/ecosystem.md` §24:
  - `nextHaulPhase()` is **never called anywhere**.
  - `rod-flintjaw`, `rod-narwhal`, `relic-xuanwu-rod`, and the Whaler + Flintjaw set bonus (`sets[2]`) let you cast to lower `target.windLeft` ("Tired · switch to harpoon (3) within 18s") — **yet `maintainHaul()` never reads `haul.wind` at all**. Three major rods and an entire set bonus do literally nothing.
  - Sprinting against the pull in `updateSailing()` (L5163) burns 25 breath (`SPRINT_YANK`) to call `haulPhase(haul, "stun", 1)` — which `maintainHaul()` also ignores!

### 3.3 Gauntlets Are Disabled (`TRIAL_RATE = 0`) and Bugged If Re-Enabled
- **Where:** `TRIAL_STAGES = 2, TRIAL_RATE = 0` (L1940) vs `maintainTrial()` (L4645: `way.cleared = done === 3;`).
- **What's wrong:** Turning `TRIAL_RATE` back on will leave `way.cleared` permanently `false` because there are only 2 stages while `maintainTrial()` checks for `3`.

### 3.4 Boss Loot Tables Have Copy-Paste Relics That Obsolete the Trophy Forge (+ Duplicate Key Bug)
- **Where:** `spoils` (L970–1240), `forge` (L805–845), `wreckbearer` (L1071).
- **What's wrong:**
  - Almost every one of the 22 newer bosses uses identical boilerplate relic stats: mythic masks with `{ xp: 0.36, sight: 0.96, quiet: 0.48 }` and mythic hats with `{ hull: 480, armor: 0.29 }`. Compare that to the level-44 Trophy Forge endgame (`mask-kun`: `xp 0.25, sight 0.5, quiet 0.3`) and level-40 (`hat-choir`: `hull 360, armor 0.22`). A level-10 first lamp boss (`thousandeyes`, `tidepaladin`, `reefcolossus`) can drop a relic that beats the level-44 forge capstone.
  - Line 1071 (`wreckbearer-remains`): `{ salvage: 26, salvage: 14 }` has a duplicate JS object key; `salvage: 26` is silently overwritten by `salvage: 14`.

### 3.5 Gun Mode Math Is Lopsided, and "Manual" Rifled Barrel Still Auto-Fires
- **Where:** `GUN_MODES` (L579–580), `gunBuild()` (L1304–1311), `maintainWeapon()` (L4729).
- **What's wrong:**
  - `burst` mode has `0.55 / 0.5 = 1.10x` DPS; `single` has `1.5 / 1.6 = 0.94x` DPS plus `1.12x` range and free `pierce`; `blast` has `0.62 / 1.35 = 0.46x` DPS at `0.60x` range — less than half the DPS of `burst` for a slightly wider splash that barely matters in single-target boss fights.
  - `shopParts` `bore` ("Rifled barrel") says `"Manual."` and sets `auto: false` in `gunBuild()`, yet `maintainWeapon()` (L4729) fires automatically whenever `stats.auto || state.tool === "gun"`.

### 3.6 Old-Save XP Migration Exists But Is Never Called, and Bait Is Eaten Before Uncatchable Checks
- **Where:** `carryXp()` (L470, exported L8172) vs `create()` (L2500: `const startXp = Math.max(0, coordinate(save?.xp));`). `carryXp` is dead code inside `create()`.
- **Where:** `cast()` (L7251) deducts `state.bait[bait]--` before `fish()` (L7296) checks `if (far > 15)` ("Too strong for this rod"). You lose bait before being told the fish is uncatchable.
- **Where:** `interact("harvest", id)` (L7783) pays crowns anywhere at sea without a port ("who is paying you crowns in the middle of the ocean for gutting a fish?"), while giving zero materials because materials were already extracted automatically in `land()` (L7637).

### 3.7 Severe System Bloat & Documentation Drift
- There are **six overlapping combat/fishing progression ladders** (angler level strength, 7 shop rods + 6 forge rods + relic rods + 2 slot upgrades + 3 sets, 8 ship cannons + 3 modes + 5 shop gun parts + 29 boss gun mods, 40 hand weapons across 5 families with 4 elements, 12 harpoons, 18 hat/mask/robe forge items + ~80 boss relics) and **three overlapping follower systems** (1 active companion from 10-slot friends/pets, up to 3 mortal errand allies, and 8-slot real-time egg hatchery).
- `docs/ecosystem.md` is severely out of date against `src/world.js`: it documents the old XP curve (`14n^2 + 0.6n^3`), old variety floor (`35%` vs `65%`), old harpoon haul phases, 3-stage active gauntlets, and omits the 30-lamp constellation, frogs, eggs, and 40 hand weapons completely.

---

## 4. What I Am Unsure Of (Unverified Outside `src/world.js`)

Because this audit read only `src/world.js`, `docs/ecosystem.md`, and `docs/night-report-25dec.md` (and did not read `src/hud.js`, `src/app.js`, `src/boats.js`, or the 3D renderers):
1. **UI gating of `useBoat` and `travel`:** I am unsure whether `src/hud.js` restricts `interact("useBoat")` to docked ports only, or whether `world.travel(p)` (L8149, which has no combat/wreck check in `world.js`) is exposed during boss fights. Even if `useBoat` is port-only in the UI, it still completely bypasses port repair fees.
2. **UI gating of `interact("gift", "x,y")` and `interact("radiant", "now")`:** Both are public actions in `interact()`; I am unsure whether anything in the UI exposes `radiant("now")` or `stalker` toggles to players (they look like debug hooks left in `interact`).
3. **Hull stat curves in `src/boats.js`:** `kitAt(level)` averages `HushBoats.list`; I did not inspect `src/boats.js`, so I cannot verify whether specific mid-game hulls have weird dips (note that `docs/ecosystem.md` §21 shows `kitAt` hull actually *dropping* from 424 at level 20 to 411 at level 25, and DPS *dropping* from 115.3 at level 35 to 96.0 at level 40 — that strongly suggests poorly ordered hull stats in `src/boats.js`!).
4. **Feel of breach timing and boss readability on screen:** I cannot judge visual telegraph clarity, camera feel, or whether a 3-to-4-minute boss fight feels exciting or tedious in actual play.
5. **Whether `state.lamps` unlocks anything outside `src/world.js`:** I verified `lampSpot`/`maintainLamp` in `src/world.js`, but did not check how the HUD/star-map/ending renders lamp 30 vs `STORY` ending at lamp 14.

---

## 5. The Ten Changes That Would Most Make Hushwater Feel Complete and Addictive

1. **Fix the progression-breaking bugs immediately (`repair`, `useBoat`, `theveil`, `frogPay`, `carryXp`).**
   - In `interact("repair")`: check `state.boat.hull >= state.boat.maxHull` instead of `if (!cost)` so `state.favour` actually grants free repairs instead of permanently bricking repairs.
   - In `interact("useBoat")`: require `atPort()`, and call `syncHull()` (keep HP percentage) instead of `syncHull("fill")`.
   - Fix `frogPay()` to pay ~15–40 crowns (not 108–308), pass a real biome/size level to `xpFor()`, apply `varietyOf`, and write to `state.materials.glimmer`.
   - Call `carryXp(save)` in `create()`, fix `{ salvage: 26, salvage: 14 }` in `wreckbearer`, and align `lampKeepers` to exactly 30 bosses (giving `theveil` a real lamp or lair!).

2. **Reconcile the 30 Lamps, the Atlas Lairs, and the Story into ONE Unmistakable Spine.**
   - Right now lairs are empty landmarks and `STORY` quits at lamp 14. Either: (a) make the 30 lamps *be* the 30 real atlas lairs (no empty decoy lairs, Mapmaker points to real unlit lamps, and relit lamps can be *re-challenged* at will so players can farm boss trophies, relics, and tames), and extend `STORY` through all 5 chapters to Lamp 30 with a real ending!

3. **Cut Half the Redundant Progression Systems (Merge, Don't Add).**
   - As `night-report-25dec.md` itself notes: fold the net into the rod (already partially done via `netWorthy`), merge the Trophy Forge into the Weapon/Outfit crafting tree, and collapse the 40 generic hand weapons into **10–12 truly distinct signature weapons** (one per major mechanical archetype + element) instead of 40 stat-formula reskins.
   - Unify boat cannons and hand weapons so they don't awkwardly double-fire after level 4 or downgrade you at level 2.

4. **Make Every Boss Fight Repeatable, Shorter, and Mechanically Punchier (90–140s instead of 4 Minutes).**
   - A 3.5-to-4-minute boss fight (`BOSS_TOUGH = 2.1`) repeated 30 times is ~2 hours of pure cannon kiting before you even count sailing or retries. Lower `BOSS_TOUGH` to ~`1.25–1.45`, fix `kitAt` hull/DPS dips (check `src/boats.js`), make elemental weaknesses and staggers visually explosive, and allow players to re-summon defeated lamp keepers (e.g., offering bait/oil at a lit lamp) so 2% mythic drops and boss taming aren't one-shot heartbreak.

5. **Finish the Harpoon Haul — Or Delete the Dead Hook/Wind Mechanics.**
   - Right now `rod-flintjaw`, `rod-narwhal`, `relic-xuanwu-rod`, `sets[2]`, and sprint-yanking are broken promises because `maintainHaul` ignores `wind` and `phase`. Either restore real tug-of-war tension (riding surges, sprint-yanking to create a guaranteed crit beat, tired casts cutting required beats by 1–2) or re-write those rods' traits to genuinely affect the rhythm-beat haul.

6. **Bring Back Meaningful World Gating & Risk-Reward Voyages.**
   - Either re-enable soft biome hazards (not an annoying `pushBack` wall, but real environmental pressure: Shoals scrape un-drafted hulls, Ravel Current slows un-sailed boats by 50%, Blackglass Trench drains hull/visibility without a Braced Keel, Cinderwater heats hulls) OR remove the lying descriptions on `biomes` and `gear`. And give every voyage a real push-your-luck loop: hold capacity or a "fresh catch bonus" that rises the longer you stay at sea and cashes out when you make it safely back to port!

7. **Fix the Levelling Curve Past Level 12 & Reward Mastery, Not Grinding.**
   - Make *new* species discoveries, flawless gold-beat catches, lamp relightings, pirate base clears, and big harpoon hauls carry the bulk of XP from levels 10–50 so a player naturally hits level 45–50 by Lamp 25–30 without ever needing to grind 400 common fish. Remove `harvest` printing magic ocean crowns; let gutting at sea yield extra materials or bait instead, while whole fish sell at port.

8. **Make Companions & Eggs Worth Caring About (Fix Egg Math & Drop Perma-Wipe on Allies).**
   - Re-tune `EGG_TIERS` from impossible mobile-gacha odds (`0.002` = 1,100 hours) to exciting single-player odds (e.g., Legendary 1%, God 0.25% in deep/volcano water, hatch times 2–30 minutes of *in-game* play rather than 8-hour wall-clock waits).
   - Expand `PAL_SLOTS` or separate species friends from tamed boss pets, and stop `washUp()` from permanently deleting all recruited NPC allies on a single wreck (instead have them scatter to the nearest port to be re-hired or wait injured).

9. **Rebalance Boss Relics vs. Crafted Gear & Fix NPC Cooldowns.**
   - Differentiate boss relics with unique *behaviors* (like the first 11 bosses have — e.g., `relic-hearthrobe` mending, `relic-palestride` wave-stepping) instead of copy-pasted raw stat sticks that crush level-44 forge gear at level 10.
   - Add `item.waved = true` (and a cooldown or one-per-visit limit) to the Tinker, and cap the Ferryman's free Ward Charm to once per sea/visit so NPCs feel like rare serendipitous encounters rather than infinite vending machines.

10. **Give Each Lamp Relighting Permanent, Visible World Payoff.**
    - Right now relighting a lamp just increments `state.lamps` and points to the next star. Make every relit lamp visibly transform the sea: permanently calm/illuminate its region, act as a fast-travel / free-repair / safe-harbor lantern buoy at sea, grant a small permanent Lamplighter blessing (e.g., +3% speed, +1% catch window, or brighter lantern reach), and gradually illuminate the constellation overhead — turning the 30-lamp journey into an irresistible "just one more lamp" compulsion loop.
