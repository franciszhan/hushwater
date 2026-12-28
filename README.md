# Hushwater

Hushwater is a painted sailing and fishing game for desktop browsers. Explore procedural waters in 3D,
land fish as they surface, hunt heavy animals with a harpoon and build a collection of rods, hulls and cannon parts.

## Play

Download [Hushwater.html](Hushwater.html) and open it in Chrome or Edge. The game runs offline and stores your voyage in
the browser. The opening plays on first launch and when you start a new voyage. Click or press Space or Enter to advance one shot. Escape skips the film. To replay without starting over, add `?intro` to the URL or [replay locally](http://127.0.0.1:8765/?intro).

| Input | Action |
| --- | --- |
| WASD or arrow keys | Sail |
| Left click | Use the tool in hand: cast and hook, throw the net, throw the harpoon, fire the gun |
| M or click the minimap | Open the chart. Drag to pan, scroll to zoom and click explored water to see common catches |
| Mouse wheel | Scroll up to zoom in or down to zoom out, from the normal sailing view to the widest boss view |
| Number keys | 1 rod (automatically nets small shoals from level 3), 2 harpoon from level 5, 3 or 4 gun |
| Q, or hold right mouse | Bait wheel |
| F | Fire the gun |
| E | Dock at a port (home mooring, trader's island, the tea house); hold E over a dig site to winch it up |
| Tab or I | Field book: bag, companion, journal, tasks, curios, options |
| Esc | Close a panel, cast off |

## Breach and equipment

Cast into open water for a local catch, or aim at a surfaced animal. A distant click casts as far as the rod reaches.
Expect roughly 5–11 seconds in open water or 3–7 seconds for a visible fish. Matching bait shortens the wait.
When the float dives, click to hook the fish. Watch the ring on a small fish and click or press Space as it leaps.
Aim for the peak for gold. Larger creatures run and dive, and some hunters rush the hull. Wait through a false rise
and pull on the real cue. Heavy harpoon targets still fight on a moving rope.

Open **Tab → Tasks** for the current goal, automatic rewards and the last four payouts. **Bag** explains where to
spend crowns and how to use the materials you collect.

On the **M** chart, soft borders separate habitats. Click explored water to see the three most common local rod
catches before bait bonuses. Choose **Mark course** to follow a bearing on the minimap. Shift-click to place
a waypoint directly, or right-click to clear it. Recall to the mooring or set a second home beside a distant port.
Dock to refill your recall.

At the yard, open **Rod & tackle → Rod case** for individual rods, shared slot crafts and automatic equipment sets.
The wandering tinker carries two additional rods. **Gunsmith → Inspect cannon & swap parts** opens a rotatable
close-up with barrel, breech and shot choices. See [equipment rules](docs/equipment.md).

For a separate level 14 test save, append `?trial` to the game URL. Press E at spawn. The regular voyage
keeps its original storage key.

## Build

Run `node build.cjs` from the repository root to regenerate `Hushwater.html` from `src/`, `assets/` and `vendor/`.
Node.js is the only build dependency. Never edit `Hushwater.html` by hand.

For local play, `node tools/serve.cjs` serves the build at [127.0.0.1:8765](http://127.0.0.1:8765/).
It compresses the page, streams [the opening](assets/opening.mp4) on demand and serves portraits as the HUD asks for them. The downloaded HTML includes the film and portraits for offline use. Both open in the original Fine look.

After changing creature art, models or the portrait camera, rebuild the HTML, run `node tools/bake-portraits.cjs`,
then rebuild again to include the new portraits. This optional art step uses Playwright with Chromium and Sharp. It saves lossless images and the colors sampled from the original artwork under `assets/portraits/`.
New species can still use the original on-demand painter until their first bake.

### Simulation modules

The game and the Node tests load the same files in the order listed in `tools/simulation-files.cjs`.
`world.js` owns voyage state, the update order, save data and encounter outcomes. Edit the relevant module for these systems.

| Module | Responsibility |
| --- | --- |
| `src/sailing.js` | Helm, sprint, currents and hull contact with islands |
| `src/breach.js` | Breach sequence, hit windows, grading and landing bonuses |
| `src/equipment.js` | Cached companion, gear, conditioning, blessing and buff effects |
| `src/navigation.js` | Creature steering and obstacle avoidance |
| `src/projectiles.js` | Swept hits, piercing, splash and projectile lifetime |
| `src/spatial.js` | Ordered grid queries for navigation and projectiles |
| `src/render-pools.js` | Bounded reuse of detached animal rigs and weapon effects |

Use `equipment.wear` for slot changes and invalidate the cache when the buff list changes.
Temporary pools and spatial grids belong to the running game and stay out of saves.
Run `node tools/check-systems.cjs` for cache, steering, projectile and pooling checks.

Run `node tools/check-game.cjs` for gear and gameplay regression checks and `node tools/check-voyage.cjs` for catches, tasks, saves, boss impacts and encounter distribution. With Playwright and Chromium installed, run `node tools/check-chart.cjs` for habitat previews, fog, waypoints and recall.

`CLAUDE.md` contains historical handoff notes. `docs/ecosystem.md` holds the numbers: what lives where,
levels, the fight, companions, the forge. `CreatureStudio.html` (built by `node tools/build-studio.cjs`) is an offline
editor for creature bodies.

Add `?verify` to the game's address to expose `globalThis.__hushwater` (`world`, `renderer`, `hud`) for testing;
`?verify&biome=volcano` forces one water's look and `?verify&hour=.8` holds the time of day.
