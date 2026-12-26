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
| Mouse wheel, or 1 to 4 | Switch tool: rod, net, harpoon, gun |
| Q, or hold right mouse | Bait wheel |
| F | Fire the gun |
| E | Dock at a port (home mooring, trader's island, the tea house); hold E over a dig site to winch it up |
| Tab or I | Field book: bag, companion, journal, tasks, curios, options |
| Esc | Close a panel, cast off |

## Breach and equipment

Once the float dives, click to hook the fish. The camera follows the animal. Click anywhere or press Space during
each leap. Aim for the apex for gold. White and gold count equally toward securing the catch. You can miss one leap
on ordinary gear. Harpoon hunts retain the moving rope fight.

Press **M** to see the chart. Click a waypoint, recall to the mooring or set a second home beside a distant port.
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
then rebuild again to include the new portraits. Only this optional art step uses Playwright with Chromium and
Sharp. It saves lossless images and the colors sampled from the original artwork under `assets/portraits/`.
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

Run `node tools/check-game.cjs` for the gameplay regression checks. `CLAUDE.md` contains historical handoff notes. `docs/ecosystem.md` holds the numbers: what lives where,
levels, the fight, companions, the forge. `CreatureStudio.html` (built by `node tools/build-studio.cjs`) is an offline
editor for creature bodies.

Add `?verify` to the game's address to expose `globalThis.__hushwater` (`world`, `renderer`, `hud`) for testing;
`?verify&biome=volcano` forces one water's look and `?verify&hour=.8` holds the time of day.
