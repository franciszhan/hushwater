# Hushwater

Hushwater is a painted sailing and fishing game for desktop browsers. Explore procedural waters in 3D,
land fish as they surface, hunt heavy animals with a harpoon and build a collection of rods, hulls and cannon parts.

## Play

Download [Hushwater.html](Hushwater.html) and open it in Chrome or Edge. The game runs offline and stores your voyage in
the browser.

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

Run `node tools/check-game.cjs` for the gameplay regression checks. `CLAUDE.md` contains historical handoff notes. `docs/ecosystem.md` holds the numbers: what lives where,
levels, the fight, companions, the forge. `CreatureStudio.html` (built by `node tools/build-studio.cjs`) is an offline
editor for creature bodies.

Add `?verify` to the game's address to expose `globalThis.__hushwater` (`world`, `renderer`, `hud`) for testing;
`?verify&biome=volcano` forces one water's look and `?verify&hour=.8` holds the time of day.
