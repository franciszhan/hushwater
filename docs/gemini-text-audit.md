# Hushwater Player-Facing Text Audit

Audited files: `src/hud.js`, `src/hud.html`, `src/stage.js`, `src/world.js` (cross-checked against `src/main.js`, `src/world.js`, `src/chart.js`, and `src/boats.js`).
Ordered from most misleading to least misleading (25 findings).

---

### 1. Main HUD tool badge and digit hint tell players `3` selects the Gun (`"1 3"` / `"1-4"`), but `3` selects the Harpoon (`4` is Gun)

- **File and line:** `src/hud.js:879`, `src/hud.js:882` (using `toolOrder = ["rod", "harpoon", "gun"]` at `src/hud.js:64`)
- **Exact current text:**
  - `el("hud-kit-slot").textContent = String(toolOrder.indexOf(tool) + 1);` (displays `3` on the Gun icon and `2` on Harpoon)
  - `el("hud-kit-digits").textContent = open.length === toolOrder.length ? "1-4" : open.map((id) => toolOrder.indexOf(id) + 1).join(" ");` (displays `"1 3"` at levels 1–4 and `"1-4"` at level 5+)
- **Why it is wrong:** `src/main.js:17` maps `Digit1: 'rod'`, `Digit2: 'harpoon'`, `Digit3: 'harpoon'`, `Digit4: 'gun'`. Pressing `3` as shown on the Gun badge and `"1 3"` hint tries to equip the harpoon (showing a red `Lv 5` lock error at levels 1–4, or switching to Harpoon at level 5+), never the gun (`4`). It also contradicts `src/hud.js:1265` (`"(scroll or 4)"`), `src/stage.js:244` (`1` / `4`), and `src/world.js:7284` (`"switch to harpoon (3)"`).
- **Replacement text:** Display key numbers `1` (rod), `2` (harpoon), `4` (gun) on `#hud-kit-slot`, and `"1 · 4"` (before level 5) / `"1 · 2 · 4"` (from level 5) on `#hud-kit-digits`.

---

### 2. Story step 6 and the docked harpoon bar promise `H` forges the next harpoon, but `H` can never trigger `forgeHarpoon`

- **File and line:** `src/world.js:527` and `src/stage.js:401`
- **Exact current text:**
  - `src/world.js:527`: `"Press H at a port."` (for `"Forge a better harpoon"`)
  - `src/stage.js:401`: `...<kbd>H</kbd>` (on `#hud-iron`)
- **Why it is wrong:** `src/stage.js:385` only displays `#hud-iron` while `hud.isDocked()` is true, and docking opens `<dialog id="hud-yard" open>` via `yard.showModal()` (`src/hud.js:1572`). However, `src/stage.js:392` blocks the `H` listener whenever any `<dialog open>` exists (`!document.querySelector('dialog[open]')`), making `H` completely dead while docked. When undocked at a port, `#hud-iron` is hidden and `src/hud.js:1903` intercepts `H` to toggle the Controls tooltip instead. In addition, the second harpoon (`Whaler's Lance`) requires level 8 (`src/world.js:478`), which the story hint omits.
- **Replacement text:** (Once the docked shortcut/button works) `src/world.js:527`: `"At level 8, dock at any port and press H to forge the next harpoon."` (`src/stage.js:401`: `<kbd>H</kbd> Forge` once handled inside the yard dialog).

---

### 3. Story steps tell players to relight lamps by sailing to a lair or The Drowned City via the chart, but lair bosses never relight lamps and the chart does not mark lairs

- **File and line:** `src/world.js:529`, `src/world.js:533`, `src/world.js:537`
- **Exact current text:**
  - `src/world.js:529`: `"Open the chart and sail to a lair."` (for `"Relight the first lamp: bring down a great beast"`)
  - `src/world.js:533`: `"The chart marks what still sleeps."` (for `"Relight three lamps"`)
  - `src/world.js:537`: `"The Drowned City lies along the trench."` (for `"Relight six lamps"`)
- **Why it is wrong:** `src/world.js:3586-3595` (`maintainLamp`) only increments `state.lamps` when `state.slain["lamp" + n + "/keeper"]` is set—defeating a lair boss (`sea:.../boss`, including The Custodian in The Drowned City at `src/world.js:2947`) never lights a lamp. Furthermore, `src/chart.js:49-53` does not mark lairs or sleeping bosses on the Voyage Chart (only ports, player trail, and mapmaker/scout pins); lamp keepers are located via the pulsing star on the sky map (`src/stage.js:518-555`).
- **Replacement text:**
  - `src/world.js:529`: `"Follow the pulsing star on the sky map to its keeper."`
  - `src/world.js:533`: `"Each lit lamp shows the next star on the sky map."`
  - `src/world.js:537`: `"Follow the pulsing star outward to the next lamp keeper."`

---

### 4. Story step 5 tells players to `"Slam Space when the iron holds."`, which causes instant harpoon failures

- **File and line:** `src/world.js:526`
- **Exact current text:** `"From level 5. Slam Space when the iron holds."`
- **Why it is wrong:** `src/world.js:6255-6265` (`strike`) checks `Math.abs(haul.t - haul.at) > haul.window / 2` and immediately records a `"miss"` (`haul.slips++`) on any off-beat press; 3 slips (`maxSlips: 3` at `src/world.js:6195`, `6242`) end the haul and lose the catch. Mashing ("slamming") Space guarantees failure and directly contradicts `src/world.js:6248` (`"throw on the beat"`).
- **Replacement text:** `"From level 5. Press Space or Click on the beat when the iron holds."`

---

### 5. Controls tooltip says `Hold Q / RMB` opens `"Tool and bait wheel"` — wrong keys and wrong wheel contents

- **File and line:** `src/hud.html:152`
- **Exact current text:** `<span><kbd>Hold Q / RMB</kbd><svg aria-hidden="true"><use href="#h-bait-worm"/></svg>Tool and bait wheel</span>`
- **Why it is wrong:** `src/main.js:362-363` binds right-click (`event.button === 2`) to `hud.setRadial(true, ..., 'pals')` (the Pals wheel), and `src/main.js:420-427` binds `KeyQ` to `hud.setRadial(true, ..., 'items')` (the Items & Bait wheel). Neither wheel contains tools (`palChoices` and `itemChoices` at `src/hud.js:1765-1796`).
- **Replacement text:** Two separate lines: `Hold Q` — `Items and bait wheel`, and `Hold RMB` — `Companion wheel`.

---

### 6. Options Controls says `Hold RMB` opens `"Bait wheel"` and omits `Hold Q`

- **File and line:** `src/hud.js:1160`
- **Exact current text:** `definition("Hold RMB", "Bait wheel")`
- **Why it is wrong:** `src/main.js:362-363` opens the **Pals** wheel (`'pals'`) on RMB, while `src/main.js:420-427` opens the **Items and bait** wheel (`'items'`) on **Hold Q**. `Hold Q` is not listed anywhere under sea controls in `optionsView()`.
- **Replacement text:** `definition("Hold Q", "Items and bait wheel") + definition("Hold RMB", "Companion wheel")`

---

### 7. Controls tooltip and Options Controls claim `Scroll` and `1-4` select the Net (and `Click / Space` throws Net as a separate tool)

- **File and line:** `src/hud.js:1012` (paired with `src/hud.html:151`) and `src/hud.js:1159-1160`
- **Exact current text:**
  - `src/hud.js:1012`: `const tools = "Rod" + (s.level >= NET_LEVEL ? " / net" : "") + (s.level >= HARPOON_LEVEL ? " / harpoon" : "") + " / gun";` (shown beside `<kbd>Scroll / 1-4</kbd>` at `src/hud.html:151`)
  - `src/hud.js:1159-1160`: `definition("Click / Space", "Rod: cast at the cursor, then click when the float goes under. Net, harpoon: throw. Gun: fire at the cursor")` and `definition("Scroll", "Rod, net (level 3), harpoon (level 5), gun")`
- **Why it is wrong:** `src/main.js:309-313` (`switchTool`) only cycles `['rod', 'harpoon', 'gun']`, and `src/main.js:17` maps `Digit1:'rod', Digit2:'harpoon', Digit3:'harpoon', Digit4:'gun'`. Net is not a selectable tool; `src/main.js:285` throws it automatically when using the **rod** over `world.netWorthy(at.x, at.y)` targets (matching `src/world.js:523`: `"your rod learns to net"`).
- **Replacement text:**
  - `src/hud.js:1012` & `src/hud.html:151`: `Scroll / 1, 2, 4` — `"Rod" + (s.level >= HARPOON_LEVEL ? " / harpoon" : "") + " / gun"`
  - `src/hud.js:1159-1160`: `Click / Space` — `"Rod: cast (nets shoals from level 3), hook on bite, tap on surface. Harpoon: throw, then tap on the beat. Gun: fire"` and `Scroll` — `"Rod, harpoon (level 5), gun"`.

---

### 8. Controls tooltip describes Harpoon as `WASD` `"pull against a surge"` and omits pressing Space/Click on the beat

- **File and line:** `src/hud.html:148`
- **Exact current text:** `<span><kbd>WASD</kbd><svg aria-hidden="true"><use href="#h-icon-fish"/></svg>Harpoon · pull against a surge</span>`
- **Why it is wrong:** `src/world.js:6218-6250` (`maintainHaul`) has no surge phase (`nextHaulPhase` at `src/world.js:6206` is dead code). Landing a harpoon haul requires pressing **Space or Click on the beat** (`src/main.js:416`, `src/world.js:6255-6265`). Steering opposite the pull with WASD only eases slips and adds at most `1` iron of fatigue (`src/world.js:6233`), which can never reach `haul.need` (`2–8`, `src/world.js:6194`) on its own.
- **Replacement text:** `"Harpoon · steer against the pull; tap Space / Click on the beat"`

---

### 9. Story step 0 omits hooking the bite before the leaps start

- **File and line:** `src/world.js:521`
- **Exact current text:** `"Click a ripple, then press Space when it leaps."`
- **Why it is wrong:** In `src/world.js:7287-7328` (`cast`, `maintainLine`, `fish`), a cast enters `"waiting"`, then `"bite"` for 2.0–2.6 seconds. The fish never starts leaping (`startReel`) unless the player clicks or presses Space **during the bite** (`fish()`); waiting for a leap causes `"The bite passed"`.
- **Replacement text:** `"Click a ripple, click when it bites, then tap Space as it leaps."`

---

### 10. Wanderer hail card (`price()`) prints raw internal IDs/keys (`"reeffry fish"`, `"1 n"`, `"calm blessing"`, `"... text"`, `"trade rod"`, `"mod"`) and hides Tinker's bait reward

- **File and line:** `src/stage.js:276-282` (rendered into `#hud-hail` at `src/stage.js:629-632`)
- **Exact current text:** `out.push('<b>' + (n === true ? '' : n + ' ') + (typeof n === 'string' && k === 'name' ? '' : k.replace(/([A-Z])/g, ' $1').toLowerCase()) + '</b>');`
- **Why it is wrong:** `src/world.js:4418-4447` (`offerOf`) passes structured objects that `price()` formats literally:
  - Ferryman `cost: { fish, n: 1 }` renders `"<speciesId> fish"` + `"1 n"`; `gives: { blessing, name, text, seconds }` renders `"calm blessing"`, `"Calm Water"`, `"Blows fall 15% lighter on the hull. text"`, `"240 seconds"`.
  - Tinker bait `gives: { bait: { worm: 6, shrimp: 4, glow: 3 } }` is skipped completely because `typeof n === 'object'` is dropped (`""`).
  - Tinker rod `gives: { rod: "trade", name: "Tinker's Rod" }` renders `"trade rod"` + `"Tinker's Rod"`; retune `gives: { mod: true }` renders `"mod"`.
- **Replacement text:** Format known keys into player-facing text—e.g. `"1 Reef Fry → Calm Water (4 min)"`, `"6 Sea Worms · 4 Reef Shrimp · 3 Glow Slugs"`, `"Tinker's Rod"`, and `"New gun fitting"`.

---

### 11. Options Controls says `WASD / arrows` sails, without noting Left/Right arrows switch gun fire modes instead of steering when the gun is equipped

- **File and line:** `src/hud.js:1158`
- **Exact current text:** `definition("WASD / arrows", "Sail. Counter-pull during harpoon hunts. For a rod catch click or press Space as the animal surfaces")`
- **Why it is wrong:** `src/main.js:414` intercepts `ArrowLeft` and `ArrowRight` whenever `world.state.tool === 'gun'` to call `world.interact('gunMode', ...)` and returns before adding them to `held`. Arrow-key players lose left/right steering as soon as they draw the gun, and gun-mode switching is omitted from Controls.
- **Replacement text:** `definition("WASD / arrows", "Sail (Left/Right arrows switch gun modes while holding the gun). Steer against a harpoon pull")`

---

### 12. The Watchers lair cutscene card promises The Hundredth Watcher, who never spawns there

- **File and line:** `src/stage.js:6`
- **Exact current text:** `watchers: ['The Watchers', 'Ninety-nine small stones, and one that is not']`
- **Why it is wrong:** `src/world.js:566` defines `const LAIR_HOLDS = new Set(["keptone", "custodian", "theveil"]);`, and `src/world.js:2946` (`generateChunk`) skips spawning any lair boss not in `LAIR_HOLDS`. The Hundredth Watcher (`hundredth`) never spawns at The Watchers lair—it only spawns as a lamp keeper (`src/world.js:3572-3634`).
- **Replacement text:** `watchers: ['The Watchers', 'Ninety-nine small stones standing in the shallows']`

---

### 13. Chalk Shoals and Shallow Hull promise clearing hidden rock / limestone shelves, but biome pushback is disabled

- **File and line:** `src/world.js:10` (`biomes.shoal.description`) and `src/world.js:88` (`gear.draft.description`)
- **Exact current text:**
  - `src/world.js:10`: `"A shallow-draft hull clears the hidden rock"`
  - `src/world.js:88`: `"Ride high enough to make it over limestone shelves."`
- **Why it is wrong:** `src/world.js:5130` (`updateSailing`) sets `const pushBack = 0;` (`// The boat may go anywhere.`), and `src/world.js:7168-7170` (`eligibleWater`) always returns `true`. Any boat crosses Chalk Shoals unimpeded; `Shallow Hull` (`draft`) only adds `+12` max hull (`src/world.js:2727`).
- **Replacement text:**
  - `src/world.js:10`: `"Pale limestone shallows over bright sand"`
  - `src/world.js:88`: `"Reinforces the hull (+12 hull)."`

---

### 14. Companion `Line biter`, `Lucky school`, and Pet `Hunter` / `Trickster` / `Lucky` promise deleted mechanics ("tires faster" and "chance that a hook sets")

- **File and line:** `src/world.js:595-596`, `src/world.js:648`, `src/world.js:650`, `src/world.js:668`
- **Exact current text:**
  - `src/world.js:595` (`linebiter`): `"A fish on the line tires " + pct(v) + "% faster"`
  - `src/world.js:596` (`luckyschool`): `"+" + pct(v) + "% chance that a hook sets"`
  - `src/world.js:648` (`trickster`): `"... +8% that a hook sets, and three darts in ten leave a boss dazed, open to the gun for a second and a half."`
  - `src/world.js:650` (`hunter`): `"Works the fish, not the fight: a fish on the line tires 30% faster and +5% that a hook sets."`
  - `src/world.js:668` (`lucky`): `"+4% that a hook sets"`
- **Why it is wrong:** `src/world.js:7319-7328` (`fish`) sets the hook 100% of the time on a bite click (there is no hook-setting chance roll), and rod catches (`src/world.js:7356-7419`) have no fish-tiring/stamina bar. Instead, `src/world.js:7359-7363` (`startReel`) turns `perks().reel` (`* 0.32`) and `perks().luck` (`* 0.5`) into a wider breach timing window.
- **Replacement text:**
  - `linebiter`: `"+" + Math.round(v * 32) + "% wider rod timing window"`
  - `luckyschool`: `"+" + Math.round(v * 50) + "% wider rod timing window"`
  - `trickster`: `"Never where it was a moment ago: +4% wider rod timing window, and three darts in ten daze a boss for 1.5 seconds."`
  - `hunter`: `"Works the fish, not the fight: +12% wider rod timing window."`
  - `lucky`: `"+2% wider rod timing window"`

---

### 15. Companion order `Hunt` promises `"+12% that a hook or a harpoon holds"`, but it never affects harpoons

- **File and line:** `src/world.js:629`
- **Exact current text:** `"Ranges out to the nearest animal that is up and worries it: +12% that a hook or a harpoon holds. Against a boss it darts a third more often, but is in the way of a blow only two times in five."`
- **Why it is wrong:** `huntLuck(target)` (`src/world.js:2713`) is only read in `startReel()` (`src/world.js:7359`), where it widens the rod breach timing window by `0.12 * 0.5 = +6%`. Neither `harpoon()`, `startHaul()`, nor `maintainHaul()` (`src/world.js:6133-6250`) ever reads `huntLuck`.
- **Replacement text:** `"Ranges out to the nearest animal that is up and worries it: +6% wider rod timing window. Against a boss it darts a third more often, but guards only two blows in five."`

---

### 16. Companion `Lantern` and Pet `Keen eye` promise to spot rare and shiny animals further away, but `sight` only affects Legends

- **File and line:** `src/world.js:598` (`skills.lantern`) and `src/world.js:664` (`PET_TRAITS.keeneye`)
- **Exact current text:**
  - `src/world.js:598`: `"Rare and shiny animals are spotted from " + pct(v) + "% further away"`
  - `src/world.js:664`: `"Rare animals are spotted from 20% further"`
- **Why it is wrong:** The only place `perks().sight` is used is `src/world.js:6793` (`maintainSightings`), immediately after `src/world.js:6792` skips every non-legend animal: `if (!item.visible || item.spent || !data.legend || data.boss) continue;`. Rare and shiny animals are never spotted by this stat.
- **Replacement text:**
  - `src/world.js:598`: `"Legends are spotted from " + pct(v) + "% further away"`
  - `src/world.js:664`: `"Legends are spotted from 20% further"`

---

### 17. Tiring rods and the Whaler set promise `"starting wind"` and `"first surge"`, which are dead mechanics

- **File and line:** `src/world.js:1214`, `src/world.js:1217`, `src/world.js:1223`, `src/world.js:1239`
- **Exact current text:**
  - `src/world.js:1214` (`rod-flintjaw`): `"Cast on heavy prey to tire it. Harpoon within 18 seconds for 35% starting wind."`
  - `src/world.js:1217` (`rod-narwhal`): `"Tires heavy prey for 18 seconds. Their first surge starts at 20% wind."`
  - `src/world.js:1223` (`relic-xuanwu-rod`): `"Cast before harpooning. The animal starts at 20% wind for 18 seconds."`
  - `src/world.js:1239` (`sets[2]`): `"A tiring cast leaves just 15% wind. The mark lasts 30 seconds."`
- **Why it is wrong:** `maintainHaul()` (`src/world.js:6218-6250`) never reads `haul.wind` and never runs surge phases. Instead, `startHaul()` (`src/world.js:6194`) subtracts **1** from `haul.need` (irons required) when `windLeft > 0.2` (`rod-flintjaw`) or **2** when `windLeft <= 0.2` (`rod-narwhal`, `relic-xuanwu-rod`, Whaler set).
- **Replacement text:**
  - `src/world.js:1214`: `"Cast on heavy prey to tire it. Harpoon within 18 seconds to need 1 fewer iron."`
  - `src/world.js:1217` / `1223`: `"Cast on heavy prey to tire it for 18 seconds: harpooning needs 2 fewer irons."`
  - `src/world.js:1239`: `"A tiring cast cuts 2 irons needed instead of 1, and lasts 30 seconds."`

---

### 18. `Rifled barrel` says `"Manual."`, but the gun still auto-fires whenever equipped

- **File and line:** `src/world.js:1247`
- **Exact current text:** `"Manual. Combine the volley into one piercing ball. +35% reach, +25% reload time."`
- **Why it is wrong:** `src/world.js:1259` (`gunBuild`) sets `auto: !!base.auto && !single`, which only disables off-hand auto-fire (tier 5+ cannons firing while holding rod/harpoon). `src/world.js:4724` (`maintainWeapon`) still checks `if (!(stats.auto || state.tool === "gun") ...)`, so the gun keeps aiming and firing automatically whenever the gun tool is in hand.
- **Replacement text:** `"Disables off-hand auto-fire. Combines the volley into one piercing ball. +35% reach, +25% reload time."`

---

### 19. Level-up ladder (`LADDER`) misstates when first bosses appear (`Lv 10`) and what the `Lv 19` gun unlocks

- **File and line:** `src/world.js:577-578` (displayed on every level-up card at `src/hud.js:763`; same wording on `Clockwork Loader` / `Seafire Culverin` at `src/world.js:103-104`)
- **Exact current text:** `[10, "First bosses · near seas"]` (`src/world.js:577`) and `[19, "Fifth gun · fires by itself"]` (`src/world.js:578`)
- **Why it is wrong:**
  - `src/world.js:3576` (`lampSpot(0)`) places the first lamp boss at **Level 4**, and `src/world.js:566` + `2946` (`LAIR_HOLDS`) prevent any tier-0 (Lv 10–25) lair bosses from spawning.
  - `src/world.js:4724` (`maintainWeapon`) auto-fires **every** gun tier (starting at Lv 1 Swivel Gun) while the gun tool is held; Lv 19's `Clockwork Loader` (`auto: true` at `src/world.js:387`) specifically auto-fires **even while another tool is in hand**.
- **Replacement text:** `[10, "Stronger lamp keepers"]` (or `[4, "First lamp keeper"]`) and `[19, "Fifth gun · auto-fires while fishing"]`.

---

### 20. Story chapter banner and HUD tracker label the 5 story chapters `"Lamp I"`–`"Lamp V"`, contradicting the 30-lamp counter

- **File and line:** `src/stage.js:495` and `src/stage.js:507`
- **Exact current text:**
  - `src/stage.js:495`: `'<small>Lamp ' + ['I', 'II', 'III', 'IV', 'V'][story.chapter] + '</small>'`
  - `src/stage.js:507`: `'<small>Lamp ' + ['I', 'II', 'III', 'IV', 'V'][now.chapter] + ' · ' + now.title + '</small>'`
- **Why it is wrong:** `src/world.js:499` defines `const LAMPS = 30`, and `src/stage.js:555` & `727` show `n / 30 lamps` and `Lamp 1 of 30`–`Lamp 30 of 30`. Because `CHAPTERS` (`src/world.js:512-518`) has 5 story chapters, during chapter 3 (`story.chapter === 2`) the top HUD reads `"Lamp III · The Drowned City"` right above `"Relight six lamps"`.
- **Replacement text:** Replace `'Lamp '` with `'Chapter '` on both lines (`'Chapter I'`–`'Chapter V'`).

---

### 21. Story steps 1 and 14 ask players to `"Know"` / `"Record"` species, but only catches count

- **File and line:** `src/world.js:522` and `src/world.js:535`
- **Exact current text:**
  - `src/world.js:522`: `"Know three kinds of animal"` (hint: `"Each new kind goes in your journal."`)
  - `src/world.js:535`: `"Record forty kinds of animal"` (hint: `"New seas hold new kinds."`)
- **Why it is wrong:** Both steps check `(s) => count(s.caught)` (`src/world.js:522`, `535`), not `s.known`. Identifying creatures with the Field Lens sets `state.known[id] = true` (`src/world.js:7759`) and fills the journal, yet does not advance either step.
- **Replacement text:**
  - `src/world.js:522`: `"Catch three kinds of animal"`
  - `src/world.js:535`: `"Catch forty kinds of animal"`

---

### 22. Full pal-roster refusal tells players `"Let one go first."`, but no UI control exists to release a pal

- **File and line:** `src/world.js:7864` (`interact("tame")`) and `src/world.js:7883` (`interact("befriend")`)
- **Exact current text:** `"There is no room for another pal: " + PAL_SLOTS + " is all the boat can keep. Let one go first."`
- **Why it is wrong:** Although `src/world.js:7925` implements `case "release":`, neither `src/hud.js` (Companion card at `src/hud.js:1267-1275` only offers `"Call back"` and `"Swim with me"`, and `palChoices` at `src/hud.js:1765-1776` only swaps companions) nor `src/stage.js` provides any button or keybinding that calls `"release"`. Once all 10 slots are filled, players have no way to follow the instruction.
- **Replacement text:** `"Your pal roster is full (10 / 10)."` (until a `"Release"` button is added to the Companion card).

---

### 23. Barnacled variant text promises bow armour, which is never enforced on Barnacled animals

- **File and line:** `src/world.js:2043`
- **Exact current text:** `"Armoured at the bow. Only a hit from abeam or astern tells."`
- **Why it is wrong:** Bow armour is enforced against gunfire on Barnacled pirate ships in `wound()` (`src/world.js:4028`), but for Barnacled animals, `bowOn(target)` is defined at `src/world.js:4377` and never called anywhere in `cast()`, `fish()`, `harpoon()`, or `net()`. Players warned by `markLife()` (`src/world.js:4368`) maneuver behind a Barnacled fish unnecessarily.
- **Replacement text:** Keep the bow-armour text for pirate ships only (or wire `bowOn` into `cast`/`harpoon`), and for Barnacled animals use `"Thick shell plates (+3 shell plates when landed)."`

---

### 24. Boat reaction bubble flashes `"Too late"` whenever a harpoon misses or hits a small fish

- **File and line:** `src/hud.js:667` (resolving to `REACTS.late` at `src/hud.js:43`)
- **Exact current text:** `if (e.reason === "missed") return ["late", 1];` → `"Too late"` (`src/hud.js:43`)
- **Why it is wrong:** `src/world.js:6161` (`"The harpoon found only water"`) and `src/world.js:6171` (`"Too small for a harpoon. Use the rod or the net."`) both emit `{ type: "escape", reason: "missed" }`. Unlike `getaway()` (`src/hud.js:519`), `reactionFor()` does not check for harpoon throws, so missing aim or hitting a small fish displays `"Too late"` above the boat.
- **Replacement text:** Show `"Missed"` for empty harpoon throws and `"Too small"` for undersized harpoon targets, keeping `"Too late"` only for missed rod bites.

---

### 25. Glimmer refusal (`"Only shiny catches give it."`) and material description contradict other glimmer sources and non-decoration costs

- **File and line:** `src/world.js:8074` (`interact("buyDeco")`) and `src/world.js:34` (`materials.glimmer.description`)
- **Exact current text:**
  - `src/world.js:8074`: `"Not enough glimmer. Only shiny catches give it."`
  - `src/world.js:34`: `"The shine off a shiny catch. Pays for decorations"`
- **Why it is wrong:** `src/world.js` also awards glimmer from radiant catches (`+3`, line 7572), boss spoil bundles & duplicates (`+1` to `+6`, lines 858 & 874–1201), island chests (line 5987), excavations (line 6450), flotsam parcels & chests (lines 6756 & 6765), angler wagers (line 4454), fancy frogs (line 6062), and lanternlit variants (line 2046). Glimmer is also required to forge top-tier gear (`rod-keptone` line 818, `mask-kun` line 834, `robe-custodian` line 842) and build `The Hushwater` hull (`src/boats.js:46`).
- **Replacement text:**
  - `src/world.js:8074`: `"Not enough glimmer. Earn it from shiny or radiant catches, chests, wagers, and boss spoils."`
  - `src/world.js:34`: `"From shiny and radiant catches, chests, and spoils. Pays for decorations and top gear."`
