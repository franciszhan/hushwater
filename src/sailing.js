// Helm, propulsion, current and island contact for one voyage.
(() => {
  'use strict';
  function create({state, rig, perks, sailSpeed, entities, visible, signal, distance, turn, clamp,
                   haulPhase, openWater, biomeAt, biomes, touchesIsland, tonic, rules}) {
    const {SPRINT_MAX, SPRINT_KEEL, SPRINT_TEN, SPRINT_REST, SPRINT_SPEED, SPRINT_DRAIN,
      SPRINT_YANK, SPRINT_BACK, SPRINT_GAIN, SPRINT_SPENT, DASH_SECONDS, HAUL_SAIL, HAUL_YANK,
      BUMP_SPEED, BUMP_EVERY} = rules;
    let lastGate = "", gateNoticeAt = -10;
    // The sprint: while it is wanted (Shift held: `world.sprint(true)`) and the boat is being steered, the Lamplighter
    // paddles fast: SPRINT_SPEED times the boat's speed, for SPRINT_DRAIN breath a second out of `state.sprint.energy`.
    // A second after he stops the breath comes back; run the bar dry and he is winded (`spent`): no sprint until it is
    // back over SPRINT_BACK of full, and it comes back slower. It only moves the boat: a mark that lands on it still
    // lands. Not while sinking, wrecked, with the chests up or with a fish fighting on the line.
    const helm = { x: 0, y: 0, on: false };
    const sprintMost = () => SPRINT_MAX + SPRINT_KEEL * (state.gear.keel || 0) + SPRINT_TEN * Math.floor(state.level / 10);
    const sprintOpen = () => !state.sprint.spent && state.sprint.energy > 0 && !state.reel && !state.sinking && state.wrecked <= 0 && !state.spoils;
    function sprint(on) {
      const run = state.sprint;
      run.want = Boolean(on);
      if (!run.want) state.dash.t = 0;
      return run.want && sprintOpen();
    }
    function stopSprint() {
      const run = state.sprint;
      state.dash.t = 0;
      if (!run.on) return;
      run.on = false;
      run.rest = SPRINT_REST;
      signal("sprint", "", { on: false, x: state.boat.x, y: state.boat.y, energy: run.energy, max: run.max });
    }
    // The old tap dash: now a sprint of DASH_SECONDS, along the helm if it is being steered and along the bow if not.
    function dash() {
      if (state.sprint.on || state.dash.t > 0 || !sprintOpen()) return false;
      state.dash.angle = helm.on ? Math.atan2(helm.y, helm.x) : state.boat.angle;
      state.dash.t = DASH_SECONDS;
      return true;
    }
    // The most the boat can make just now (it is slower with a line out). The tug of war measures hauling against it.
    let islandBump = 0;
    function updateSailing(dt, axes) {
      const boat = state.boat;
      let dx = clamp(Number(axes.x) || 0, -1, 1);
      let dy = clamp(Number(axes.y) || 0, -1, 1);
      // (A tapped dash with no hand on the helm goes the way the bow points.)
      const run = state.sprint, tap = state.dash;
      if (tap.t > 0 && Math.hypot(dx, dy) < 0.2) { dx = Math.cos(tap.angle); dy = Math.sin(tap.angle); }
      const magnitude = Math.min(1, Math.hypot(dx, dy));
      let speed = (146 + sailSpeed[state.gear.sail]) * rig().speed * (1 + perks().speed);
      if(state.boatId==="cutter" && ["kelp","reef"].includes(state.biome) && !run.want)speed*=1.25;
      if (boat.hull < boat.maxHull * 0.49) speed *= 0.78;
      if (state.line) speed *= state.reel ? 0.7 : state.line.phase === "towing" ? 0.17 : 0.43;
      if (state.haul) speed *= HAUL_SAIL;
      helm.x = dx; helm.y = dy; helm.on = magnitude > 0.2;
      // The bar grows a little with the keel and the level.
      run.max = sprintMost();
      run.energy = Math.min(run.energy, run.max);
      const fizz = tonic();
      const going = (run.want || tap.t > 0) && helm.on && sprintOpen();
      tap.t = Math.max(0, tap.t - dt);
      if (going !== run.on) {
        run.on = going;
        signal("sprint", "", { on: going, x: boat.x, y: boat.y, energy: run.energy, max: run.max });
      }
      if (run.on) {
        speed *= SPRINT_SPEED;
        run.rest = SPRINT_REST;
        run.energy -= SPRINT_DRAIN * (fizz ? fizz.drain : 1) * dt;
        // Against a hauled animal's pull it is a yank on the rope: the sprint (or the dive) stops dead, for a lump of breath.
        const haul = state.haul;
        if (haul && (haul.phase === "surge" || haul.phase === "dive") && (dx * haul.pull[0] + dy * haul.pull[1]) / Math.max(0.01, Math.hypot(dx, dy)) < -0.5) {
          haulPhase(haul, "stun", HAUL_YANK);
          haul.stunned = HAUL_YANK;
          haul.wind = Math.max(0, haul.wind - 0.15);
          haul.fatigue = Math.min(1, haul.fatigue + 0.35);
          haul.rope = Math.min(0.98, haul.rope + 0.06);
          run.energy -= SPRINT_YANK;
        }
        if (run.energy <= 0) {
          run.energy = 0;
          run.spent = true;
          stopSprint();
          signal("winded", "", { x: boat.x, y: boat.y, max: run.max, back: run.max * SPRINT_BACK });
        }
      } else if (run.rest > 0) run.rest = Math.max(0, run.rest - dt);
      else if (run.energy < run.max) run.energy = Math.min(run.max, run.energy + SPRINT_GAIN * (run.spent ? SPRINT_SPENT : 1) * (fizz ? fizz.gain : 1) * dt);
      if (run.spent && run.energy >= run.max * SPRINT_BACK) run.spent = false;
      const blend = 1 - Math.exp(-dt * (magnitude ? 4.5 : 3.6));
      const norm = Math.max(1, Math.hypot(dx, dy));
      boat.vx += (speed * dx / norm - boat.vx) * blend;
      boat.vy += (speed * dy / norm - boat.vy) * blend;
      if (magnitude) turn(boat, Math.atan2(dy, dx), dt, 6.2);
      const line = state.line;
      const target = entities.get(line?.targetId);
      if (line?.phase === "towing" && !state.reel && visible(target)) {
        const range = distance(boat, target);
        const force = Math.min(range * 0.23, target.size > 260 ? 120 : 62);
        if (range > 18) {
          boat.vx += (target.x - boat.x) / range * force * blend;
          boat.vy += (target.y - boat.y) / range * force * blend;
          turn(boat, Math.atan2(target.y - boat.y, target.x - boat.x), dt, 3);
        }
      }
      const pushing = false;
      // There are no walls. Water the hull is not fitted for runs against the boat like an escalator going the other way:
      // the further in it sails, the harder the current carries it back toward the last easy water.
      const here = biomeAt(boat.x, boat.y);
      const need = biomes[here].gear;
      if (!need || state.gear[need]) {
        openWater.x = boat.x;
        openWater.y = boat.y;
      }
      const inX = boat.x - openWater.x;
      const inY = boat.y - openWater.y;
      const inward = Math.hypot(inX, inY);
      // The boat may go anywhere. What decides whether it should is its hull and its gun.
      const pushBack = 0;
      const ease = 1 - Math.exp(-dt * 1.6);
      state.drift.x += ((inward > 1 ? -inX / inward * pushBack : 0) - state.drift.x) * ease;
      state.drift.y += ((inward > 1 ? -inY / inward * pushBack : 0) - state.drift.y) * ease;
      const against = Math.hypot(state.drift.x, state.drift.y);
      state.blocked = against > speed * 0.45 ? here : null;
      if (state.blocked && magnitude && (lastGate !== here || state.time - gateNoticeAt > 9)) {
        gateNoticeAt = state.time;
        lastGate = here;
        signal("notice", "The current is carrying you back. " + biomes[here].description, { biome: here, x: boat.x, y: boat.y });
      }
      // A whirlpool draws the hull in and round: nothing at its rim or its eye, strongest half way in.
      let pullX = 0, pullY = 0;
      const pool = state.event?.kind === "whirlpool" ? state.event : null;
      if (pool) {
        const ox = pool.x - boat.x, oy = pool.y - boat.y, off = Math.hypot(ox, oy);
        if (off < pool.radius && off > 1) {
          const pull = 88 * Math.sin(Math.PI * off / pool.radius);
          pullX = (ox / off - oy / off * 0.45) * pull;
          pullY = (oy / off + ox / off * 0.45) * pull;
        }
      }
      // A boss that turns the sea draws the hull toward it: lightly while it winds up, fully once it is turning.
      for (const h of state.hazards) {
        if (!h.drag || h.t < h.warn * 0.5 || h.t >= h.warn + h.live) continue;
        const ox = h.x - boat.x, oy = h.y - boat.y, off = Math.hypot(ox, oy);
        if (off > h.radius || off < 1) continue;
        const pull = h.drag * (h.t < h.warn ? 0.35 : 1);
        pullX += (ox / off - oy / off * 0.3) * pull;
        pullY += (oy / off + ox / off * 0.3) * pull;
      }
      // An animal on the iron tows the boat the way it is running.
      if (state.haul) {
        pullX += state.haul.pull[0] * state.haul.speed;
        pullY += state.haul.pull[1] * state.haul.speed;
      }
      const stepX = (boat.vx + state.drift.x + pullX + (pushing ? 26 : 0)) * dt;
      const stepY = (boat.vy + state.drift.y + pullY + (pushing ? -16 : 0)) * dt;
      let newX = boat.x + stepX;
      let newY = boat.y + stepY;
      // The hull slides along rock instead of stopping dead. (Ships, big animals and scenery are dealt with in `settleSolids`.)
      if (state.islands.some((island) => touchesIsland(island, newX, newY))) {
        const way = Math.hypot(boat.vx, boat.vy);
        if (way > BUMP_SPEED && state.time >= islandBump) signal("bump", "", { x: newX, y: newY, with: "island", speed: way, damage: 0 });
        islandBump = state.time + BUMP_EVERY;
        if (!state.islands.some((island) => touchesIsland(island, newX, boat.y))) { newY = boat.y; boat.vy *= 0.5; }
        else if (!state.islands.some((island) => touchesIsland(island, boat.x, newY))) { newX = boat.x; boat.vx *= 0.5; }
        else {
          const rock = state.islands.find((island) => touchesIsland(island, newX, newY));
          const away = Math.max(1, distance(rock, boat));
          newX = boat.x + (boat.x - rock.x) / away * 30 * dt;
          newY = boat.y + (boat.y - rock.y) / away * 30 * dt;
          boat.vx *= 0.6;
          boat.vy *= 0.6;
        }
      }
      boat.x = newX;
      boat.y = newY;
      state.biome = biomeAt(newX, newY);
    }

    return {sprintMost, sprint, stopSprint, dash, updateSailing};
  }
  globalThis.HushSailing = {create};
})();
