# Hushwater opening

The game plays [the seven-shot film](../assets/opening.mp4) at 1080p and 24 fps. The 46.5-second cut includes the constellation and reflections. [The player](../src/intro.js) times the captions and next-shot controls to the video clock. The original painted scenes take over if video playback fails.

Use `?intro` to replay, Space, Enter or click for the next shot, and Escape to skip. Rebuild with `node build.cjs` after replacing the MP4. Keep the cue lengths in `PAGES` aligned with the edit.

## Earlier nine-shot proposal

The following production notes predate the final cut.

## Look (paste at the top of every image prompt)
> Hand-painted animation frame, dense brush and ink detail, gouache texture, no vector flatness, no 3D-render gloss.
> Deep indigo night, one band of vermilion and amber at the horizon, warm lantern light against cold water.
> Original characters and creatures. Quiet, still, enormous scale, tiny figure.

Our own world only: the Lamplighter (woven bowl hat, scaled indigo coat, pole lantern, one-oar skiff). Do not prompt with a
living artist's or a film's name; describe the qualities instead.

## Shots

| # | s | Picture | Camera and motion | Sound | Line on screen |
|---|---|---|---|---|---|
| 1 | 9 | Flat sea to the horizon at dusk. Thirty lamp-stars light one by one in a long winding constellation. | Very slow tilt up. Water barely moves. | One held glass note, a bell per lamp. | Thirty lamps once held the night over this water. |
| 2 | 8 | Underwater: a wall of barnacled scales, then we understand it is a closed eyelid as wide as a village. Silt drifts. | Slow pull back. The lid rises a little with a breath. | Very low breathing. | Under each of them, something great lay asleep. |
| 3 | 9 | An iron lamp on a post in the sea, flame guttering, gut-oil can dry. | Locked off, close. Flame shrinks to a red wick; thread of smoke. | Wind, then silence when it dies. | Then the oil ran out. |
| 4 | 7 | From the air: lamps winking out one after another across a black sea; drowned roofs under the surface. | High, drifting. | Each lamp ends with a soft knock. | One by one, the lamps went dark. |
| 5 | 8 | The eyelid again. It opens. Amber iris, slit pupil, the reflection of a tiny dead lamp in it. | Locked, then a 10% push in. Nothing else moves for two seconds first. | Music stops; one deep swell. | And what slept opened its eyes. |
| 6 | 8 | Black swell; coils and a hundred jointed legs break the surface and slide under again. | Low at water level, rain. | Rain, chitin clicks. | (none) |
| 7 | 9 | The Lamplighter from behind on a jetty, coat pattern like moth wings, filling the lantern with a steady hand. | Slow arc to quarter profile; hair and coat in the wind. | Oil pouring, a match. | One lamp-keeper is left. |
| 8 | 9 | The small skiff putting out, lantern lit, one oar, fish shoaling gold under the hull. | Side track, then the boat leaves the frame's centre and grows small. | Oar, water, theme begins. | One small boat. |
| 9 | 8 | Wide: the dead constellation over the sea; the first star flickers, waiting. The boat heads for it. | Crane up and hold. | Theme holds, one bell. | Fish to live. Grow to face what wakes. Light them again, to the very last. |

## How to make it
1. **Character and world sheets first.** Generate the Lamplighter (front, side, back, close hands), the lamp post, the skiff and
   the sleeper's eye. Pick one of each and reuse them as reference images in every later generation.
2. **One keyframe per shot** (two for shots with real movement: first and last frame), in any strong image model with
   reference support. Feed it a real screenshot of the game too, so the film and the game match.
3. **Animate with image-to-video** using start and end frames, 5 to 10 seconds a clip, one motion per clip. Regenerate rather
   than extend. Keep motion small: slow camera, one living thing.
4. **Edit** in DaVinci Resolve (free): cut on the bells, one colour grade over all shots, light film grain, titles in the
   game's type (Century Gothic, spaced capitals).
5. **Sound**: record from the game's generated music, or commission; add water, wind and chitin foley.
6. Export 1080p H.264 under about 25 MB and play it in place of the canvas plates (`src/intro.js`), Escape still skipping.
   A file that size ends the single-file game's small size, so ship it beside `Hushwater.html` with the plates as fallback.

## Tools to try (researched 25 Dec 2026)
The comparisons are mostly written by vendors and disagree, so test one shot (number 5) in two or three before paying.
- Image-to-video with start/end frames and reference images: **Runway**, **Kling**, **Vidu** (up to 15 reference images),
  **Seedance**, **Luma Dream Machine**; **Wan** is open source and said to keep a drawn look in motion.
- Pricing was not current in any source: check each vendor's plan page.

Sources: [hyperframes image-to-video comparison](https://hyperframes.studio/blog/ai-image-to-video-tools-compared),
[itechguides on consistent anime casts](https://www.itechguides.com/how-to-keep-an-anime-cast-consistent/),
[orelon workflow guide](https://orelon.ai/blog/anime-shorts-ai-video-workflow-guide),
[screenweaver pipeline](https://www.screenweaver.ai/blog/ai-anime-production-pipeline),
[domer on character consistency](https://domer.io/blog/character-consistency-ai-short-films-multi-image-fusion),
[openart comparison](https://openart.ai/blog/best-ai-video-generators-for-anime/).

Accounts, payment and accepting each tool's licence terms are yours to do; with those signed in, the shots can be generated
from this table. Check that the plan you pick allows use in a game you may sell.
