// Uniform grid for broad-phase queries. Each object belongs to one cell by its center.
// Pad queries by the largest indexed radius and restore source order for ties and side effects.
(() => {
  'use strict';
  class Grid {
    constructor(width) {
      this.width = width;
      this.cells = new Map();
      this.entries = [];
      this.free = [];
      this.padding = 0;
    }
    rebuild(items, radius) {
      for (const bucket of this.cells.values()) {
        bucket.length = 0;
        this.free.push(bucket);
      }
      this.cells.clear();
      this.padding = 0;
      let order = 0;
      for (const item of items) {
        const key = Math.floor(item.x / this.width) + ',' + Math.floor(item.y / this.width);
        let bucket = this.cells.get(key);
        if (!bucket) this.cells.set(key, bucket = this.free.pop() || []);
        const entry = this.entries[order] || (this.entries[order] = {order});
        entry.item = item;
        entry.radius = radius(item);
        this.padding = Math.max(this.padding, entry.radius);
        bucket.push(entry);
        order++;
      }
      this.entries.length = order;
    }
    query(left, top, right, bottom, out) {
      out.length = 0;
      const x0 = Math.floor((left - this.padding) / this.width), x1 = Math.floor((right + this.padding) / this.width);
      const y0 = Math.floor((top - this.padding) / this.width), y1 = Math.floor((bottom + this.padding) / this.width);
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const bucket = this.cells.get(x + ',' + y);
        if (!bucket) continue;
        for (const entry of bucket) {
          const {item, radius} = entry;
          if (item.x + radius < left || item.x - radius > right || item.y + radius < top || item.y - radius > bottom) continue;
          out.push(entry);
        }
      }
      if (out.length > 1) out.sort((a, b) => a.order - b.order);
      for (let i = 0; i < out.length; i++) out[i] = out[i].item;
      return out;
    }
  }
  globalThis.HushGrid = Grid;
})();
