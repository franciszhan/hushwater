// Hold only detached render objects. Never reuse a gameplay entity or transfer a rig's
// private animation clock to another animal. Shots and bursts can be reset across uses.
(() => {
  'use strict';
  class Pool {
    constructor(limit, ttl, dispose) {
      this.limit = limit;
      this.ttl = ttl;
      this.dispose = dispose;
      this.idle = [];
    }
    take(key) {
      for (let i = this.idle.length - 1; i >= 0; i--) {
        if (this.idle[i].key === key) return this.idle.splice(i, 1)[0].value;
      }
      return null;
    }
    release(key, value, time) {
      if (this.idle.length === this.limit) this.dispose(this.idle.shift().value);
      this.idle.push({key, value, until: time + this.ttl});
    }
    expire(time) {
      while (this.idle.length && this.idle[0].until <= time) this.dispose(this.idle.shift().value);
    }
  }

  function create() {
    const dispose = model => model.dispose();
    const swimmers = new Pool(12, 15, item => item.model.dispose());
    const schools = new Pool(3, 12, group => group.userData.fish.forEach(dispose));
    const shots = new Pool(16, 20, dispose);
    const bursts = new Pool(12, 15, dispose);
    const pools = [swimmers, schools, shots, bursts];
    return {swimmers, schools, shots, bursts, expire(time) {
      for (const pool of pools) pool.expire(time);
    }};
  }
  globalThis.HushRenderPools = {create};
})();
