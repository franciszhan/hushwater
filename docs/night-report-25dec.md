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
- Experience curve: about 300 catches to level 30 (was about 1,350). Gentler first lamp keepers.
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

## Left
- Glow (radiant) fish end to end; escape streak; weather, smoke, mist, rain, per-hour fog; worm fight music and chests.
- Boss looks and colossal size for the newer bosses; ruins, shops, ships.
- Never seen on screen: harpoon haul end to end, gun modes, eggs, weapon holds other than the blaster, countdown,
  island rise, a lamp keeper or guardian fight.
- Balance beyond level 10; performance on weaker GPUs; WebGPU trial; Tiny Glade lighting order.
- Still too many systems (rod, net, harpoon, gun, hand weapons, boat cannon, items, pals, eggs, forges): candidates to
  cut or fold together are net into rod, and the trophy forge into the weapon tree.
- Pull request to `main`: not opened (needs your GitHub sign-in).
