// Voyage-local projectile processing. The world owns rewards, damage and encounter state.
(() => {
  'use strict';
  function create({state, entities, species, armById, distance, shootable, wound, wormStruck, scare, damage, signal}) {
    const grid = new globalThis.HushGrid(256), scratch = [], snapshot = [];
    const hitRadius = item => item.size * (species[item.species].boss ? 0.34 : 0.3) + 12;
    let indexed = false;
    function candidates(left, top, right, bottom) {
      if (!indexed) {
        grid.rebuild(entities.values(), hitRadius);
        indexed = true;
      }
      return grid.query(left, top, right, bottom, scratch);
    }
    function maintainShots(dt) {
      if (!state.shots.length) return;
      indexed = false;
      // A hit can empty or replace the list (a wreck, a boss going down), so this walks a copy.
      snapshot.length = 0;
      for (const shot of state.shots) snapshot.push(shot);
      for (const shot of snapshot) {
        if (!state.shots.includes(shot)) continue;
        shot.age += dt;
        if (shot.flat ? !flyShot(shot, dt) : shot.age < shot.life) continue;
        const at = state.shots.indexOf(shot);
        if (at >= 0) state.shots.splice(at, 1);
        if (shot.flat) continue;
        const struck = distance(shot, state.boat) < shot.radius;
        signal("splash", "", { x: shot.x, y: shot.y, kind: shot.kind, struck, species: shot.species });
        if (struck) {
          damage(shot.damage, shot, "A shell hit the hull");
          indexed = false;
        }
      }
    }

    // A shot sweeps a segment through all relevant cells. Keep the precise segment test,
    // so however fast it goes it cannot pass through one between two frames. Returns true when it is spent.
    function flyShot(shot, dt) {
      if (shot.age <= 0) return false;
      let step = Math.min(shot.speed * Math.min(dt, shot.age), shot.range - shot.gone);
      while (step > 0) {
        let first = null, reach = step;
        const endX = shot.x + step * shot.dx, endY = shot.y + step * shot.dy;
        const nearby = candidates(Math.min(shot.x, endX), Math.min(shot.y, endY),
          Math.max(shot.x, endX), Math.max(shot.y, endY));
        for (const item of nearby) {
          const data = species[item.species];
          if (!item.visible || !shootable(item, data) || shot.hit?.includes(item.id)) continue;
          const body = item.size * (data.boss ? 0.34 : 0.3) + 12;
          const ox = item.x - shot.x, oy = item.y - shot.y;
          const along = ox * shot.dx + oy * shot.dy;
          const aside = ox * ox + oy * oy - along * along;
          if (aside > body * body) continue;
          const half = Math.sqrt(body * body - aside);
          if (along + half < 0 || along - half > reach) continue;
          first = item;
          reach = Math.max(0, along - half);
        }
        shot.x += shot.dx * reach;
        shot.y += shot.dy * reach;
        shot.gone += reach;
        step -= reach;
        if (!first) break;
        wound(first, species[first.species], shot.damage, undefined, shot);
        indexed = false; // knockback, deaths and reinforcements can change the next hit
        // `pierce` is true for a gun that goes through everything, or a count of hulls it may still go through.
        if (shot.pierce !== true) {
          if (!(shot.pierce > 0)) { burst(shot, first); return true; }
          shot.pierce--;
        }
        (shot.hit ||= []).push(first.id);
        signal("splash", "", { x: shot.x, y: shot.y, kind: "ball", struck: true, through: true, blast: shot.radius * 0.5 });
      }
      // (A hump of the worm's back stops it, and wakes what it belongs to.)
      if (shot.gone < shot.range - 0.01 && !wormStruck(shot.x, shot.y)) return false;
      burst(shot, null);
      return true;
    }

    // Where the shot ends it bursts. The blast is weaker than the ball (half, never less than one), and it frightens
    // whatever is living nearby.
    function burst(shot, direct) {
      let struck = Boolean(direct);
      if (!shot.enemy && wormStruck(shot.x, shot.y)) struck = true;
      const r = Math.max(220, shot.radius);
      const nearby = candidates(shot.x - r, shot.y - r, shot.x + r, shot.y + r);
      for (const item of nearby) {
        const data = species[item.species];
        if (!item.visible || item === direct) continue;
        const range = distance(shot, item);
        if (!data.hostile && !data.boss && !item.chief && !item.stalker) {
          if (range < 220) scare(item, 2.4);
          continue;
        }
        if (shot.arm && armById[shot.arm].cls !== "launcher") continue;
        if (!shootable(item, data) || shot.hit?.includes(item.id)) continue;
        if (range > shot.radius + item.size * (data.boss ? 0.34 : 0.3)) continue;
        struck = true;
        wound(item, data, Math.max(1, Math.ceil(shot.damage / 2)), undefined, shot);
        indexed = false;
      }
      signal("splash", "", { x: shot.x, y: shot.y, kind: "ball", struck, blast: shot.radius });
    }
    return maintainShots;
  }
  globalThis.HushProjectiles = {create};
})();
