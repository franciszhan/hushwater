# Hushwater

Hushwater is a top-down sailing and fishing prototype for desktop browsers. A small skiff starts beside a creature it can barely fathom. Catch and harvest smaller creatures for boat upgrades, tame companions, and sail into deeper waters.

![A skiff beside Cairnback on the Sunwash Shelf](docs/preview.png)

## Play

Download [Hushwater.html](Hushwater.html) and open it in Chrome or Edge. The game runs offline and stores your voyage in the browser.

| Input | Action |
| --- | --- |
| WASD or arrow keys | Sail |
| Left click | Cast near a ripple, then click at the bite |
| Mouse wheel | Move the bobber along the line |
| Hold right mouse or press Q | Open tackle |
| O | Open the outfitter at Mosslight Mooring |
| J | Open the creature journal |
| V | Compare Painterly Pastel and Flat-shaded Pixel |

## Build

Run `node build.cjs` from the repository root to regenerate `Hushwater.html` from `src/` and `assets/`. Node.js is the only build dependency. Open the resulting file in a browser to test changes.

The simulation lives in `src/world.js`. The scene renderer draws the swells, sprites, and shoreline. `src/water-effects.js` handles wakes, paddle eddies, and impact ripples. The HUD files handle the journal, tackle, and outfitter.

The [art direction](docs/art-direction.md) and [asset manifest](docs/asset-manifest.json) record the camera, scale, palette, and provenance for future additions. Run `node build-field-guide.cjs` to build a separate offline guide with all 50 new creatures and their swim cycles.
