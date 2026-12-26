// Boat and creature steering. Only the search for potential obstacles can run at lower frequency.
// The exact turn, slide, movement and collision tests still run on every step.
(() => {
  'use strict';
  const FAR = 1250, INTERVAL = 0.1, MARGIN = 48;
  const radius = island => island.radius + 26;
  function create({state, species, turn, clamp}) {
    const grid = new globalThis.HushGrid(384);
    const distant = new WeakMap(), immediate = [];
    let islands, count, revision = 0;
    function canDefer(item) {
      const dx = item.x - state.boat.x, dy = item.y - state.boat.y;
      if (dx * dx + dy * dy <= FAR * FAR) return false;
      const data = species[item.species];
      return data && !data.hostile && !data.boss && !data.vessel && !data.rare &&
        !item.chief && !item.stalker && !item.mark && !item.radiant && !item.npc && !item.ally &&
        !item.alarm && !item.ram && !item.leaving && !item.leader && !item.route &&
        !(item.lured > state.time) && state.line?.targetId !== item.id && state.haul?.id !== item.id;
    }
    function obstacles(item, reach) {
      // Islands stay fixed until a chunk change or a new island rises.
      if (islands !== state.islands || count !== state.islands.length) {
        islands = state.islands;
        count = islands.length;
        grid.rebuild(islands, radius);
        revision++;
      }
      const {x, y} = item;
      if (!canDefer(item)) {
        if (count <= 6) return islands;
        return grid.query(x - reach, y - reach, x + reach, y + reach, immediate);
      }
      let cache = distant.get(item);
      if (!cache) {
        cache = {candidates: []};
        distant.set(item, cache);
      }
      // Speed changes and displacement can exhaust the margin before the next search.
      if (cache.revision !== revision || state.time >= cache.until ||
          Math.max(Math.abs(x - cache.x), Math.abs(y - cache.y)) + reach > cache.reach) {
        const pad = reach + MARGIN;
        grid.query(x - pad, y - pad, x + pad, y + pad, cache.candidates);
        cache.x = x;
        cache.y = y;
        cache.reach = pad;
        cache.until = state.time + INTERVAL;
        cache.revision = revision;
      }
      return cache.candidates;
    }

    // Nothing in the water ever jumps: a body moves by its speed and turns by a bounded rate, and that is all.
    // Rock in the way bends its course along the shore; it slides past instead of stopping to spin.
    function advance(item, aim, speed, dt, agility) {
      if (item.slowUntil > state.time) speed *= 0.65;
      const look = 34 + speed * 0.5;
      const nearby = obstacles(item, Math.max(look, Math.abs(speed * dt)));
      let beside = false;
      for (const island of nearby) {
        const clear = island.radius + 26;
        const dx = item.x - island.x, dy = item.y - island.y, d = Math.hypot(dx, dy) || 1;
        if (d > clear + look) continue;
        const out = Math.atan2(dy, dx);
        if (Math.cos(aim - out) > 0.25 && d > clear) continue;
        // It keeps to the side it first chose, so it does not dither in front of the rock.
        if (item.dodgeAt !== island.id) { item.dodge = Math.sin(aim - out) >= 0 ? 1 : -1; item.dodgeAt = island.id; }
        aim = out + item.dodge * (Math.PI / 2) * (1 - clamp((clear - d) / 24, 0, 1) * 0.85);
        beside = true;
        break;
      }
      if (!beside) item.dodgeAt = null;
      turn(item, aim, dt, agility, (1.3 + agility * 0.9) * (item.size > 300 ? 0.5 : 1));
      let stepX = Math.cos(item.angle) * speed * dt, stepY = Math.sin(item.angle) * speed * dt;
      for (const island of nearby) {
        const clear = island.radius + 26;
        const dx = item.x - island.x, dy = item.y - island.y, d = Math.hypot(dx, dy) || 1;
        const next = Math.hypot(dx + stepX, dy + stepY);
        if (next >= clear || next >= d) continue;
        // Take out the part of the step that goes into the rock. What is left runs along it.
        const inward = (stepX * dx + stepY * dy) / d;
        stepX -= dx / d * inward;
        stepY -= dy / d * inward;
      }
      item.x += stepX;
      item.y += stepY;
    }

    // Speed is eased as well, so a start, a stop or a dart is a change of pace and never a skip.
    function swim(item, aim, pace, dt, agility, snap = 4) {
      item.v += (pace - item.v) * (1 - Math.exp(-dt * snap));
      advance(item, aim, item.v, dt, agility);
    }
    return {advance, swim};
  }
  globalThis.HushNavigation = {create};
})();
