// One equipment cache per voyage. Scalar changes are cheap to observe directly.
// Slot and buff mutations invalidate the cache at the point of change.
(() => {
  'use strict';
  function create({state, perksOf, petBy, blessings, items}) {
    let total = null, level, boat, companion, blessing;
    function invalidate() { total = null; }
    function add(stats, scale = 1) {
      for (const [key, value] of Object.entries(stats)) total[key] = (total[key] || 0) + value * scale;
    }
    function perks() {
      if (total && level === state.level && companion === state.companion &&
          boat === state.boatId && blessing === state.blessing?.key) return total;
      level = state.level;
      boat = state.boatId;
      companion = state.companion;
      blessing = state.blessing?.key;
      const mate = petBy(companion) || companion;
      total = perksOf(mate, state.worn);
      total.speed += (level - 1) * .002;
      total.damage += (level - 1) * .004;
      if (blessing) add(blessings[blessing].stats);
      for (const buff of state.buffs) {
        const row = items[buff.id];
        if (row.stats) add(row.stats);
        if (row.boost && mate) add(perksOf(mate, null), row.boost);
      }
      return total;
    }
    function wear(slot, id) {
      if (state.worn[slot] === id) return;
      state.worn[slot] = id;
      invalidate();
    }
    return {perks, wear, invalidate};
  }
  globalThis.HushEquipment = {create};
})();
