# Hushwater: handoff notes for Claude Code

Hushwater is a browser fishing and sailing game made by two people: `franciszhan` (owns the GitHub repo) and
`rainyang3` (the person you are working with, who has edit access). It ships as one offline file, `Hushwater.html`.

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
- `src/render.js`, `src/water-effects.js`: the old 2D renderer. Unused by the build now; kept for reference.
- `assets/`: painted sprites. `assets/creatures/*.webp` are the creature posters the 3D bodies are made from.
  `assets/motion/` holds the old flipbook atlases, which the 3D renderer no longer uses.

## How the 3D renderer works

- Tilted perspective camera that follows the boat. No map, no zoom.
- Water column: every underwater material goes through `aquatic()`, which tints by depth (red absorbed first),
  hides things by scattering, and adds moving light nets. Water character (chlorophyll, silt, abyss, usual depth)
  comes from `WATERS`, blurred over a 40x40 grid so regions blend with no visible border.
- Seabed is real terrain rebuilt around the boat. Scenery (rocks, weed, sponges, coral, lily pads, reef fish) is
  instanced and placed by habitat noise: reefs, groves, open sand.
- Creatures: each painted poster is raised into a relief mesh (`bodyFor`) and animated in the vertex shader
  (spine wave plus fin beat). `swimDepth` decides how deep each one sits by habit and makes it surface for a few
  seconds at a time.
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
- The seabed between the boulders is still plainer than the reference.
- Creature bodies are reliefs: flat underneath, and limbs do not articulate.
- You can still hook a creature while it is hidden. Tying the catch to the moment it surfaces is a rules change
  that has not been made (`chooseTarget` / `cast` in `world.js`).
- Deep water with a hidden giant, the tea-stained and violet waters, and the push-back current have not been
  checked on screen, only in code or rule simulation.
- `README.md` still describes the 2D game and its controls (WASD still sails; V toggles a low-res mode).
