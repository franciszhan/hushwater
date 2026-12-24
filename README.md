# Hushwater

Hushwater is a painted sailing and fishing game for desktop browsers. A masked fisherman in a small skiff sails an endless
sea of reefs, kelp, mangrove, marsh, ice, volcanic water and sunken stairs. Catch what comes up, fight what is stronger
than you by sailing against it, forge gear from trophies, keep one companion at your side, and find the lairs where the
great ones sleep.

![A skiff beside Cairnback on the Sunwash Shelf](docs/preview.png)

(The picture is from the first, 2D version. The game is now 3D.)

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

A hooked animal that is above your level fights: it runs, and you tire it by sailing the other way. Ease off when the
line strains. Bosses mark the water before they strike; sail out of the mark.

## Build

Run `node build.cjs` from the repository root to regenerate `Hushwater.html` from `src/`, `assets/` and `vendor/`.
Node.js is the only build dependency. Never edit `Hushwater.html` by hand.

`CLAUDE.md` describes every source file and rule in detail. `docs/ecosystem.md` holds the numbers: what lives where,
levels, the fight, companions, the forge. `CreatureStudio.html` (built by `node tools/build-studio.cjs`) is an offline
editor for creature bodies.

Add `?verify` to the game's address to expose `globalThis.__hushwater` (`world`, `renderer`, `hud`) for testing;
`?verify&biome=volcano` forces one water's look and `?verify&hour=.8` holds the time of day.
