// Hushwater: boss lairs and weather. Set pieces the boat comes upon by chance, and what falls from the sky.
// HushLairs.build(T, kind, seed, material) -> { group, update(dt, time), dispose() }     kind: 'gate' | 'watchers'
// HushWeather.create(T) -> { group, update(dt, { focus, kind, amount, wind, time }), flash, dispose() }
(() => {
  'use strict';
  const TAU = Math.PI * 2;
  const rng = seed => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

  function build(T, kind, seed = 1, material) {
    const group = new T.Group(), made = [], rnd = rng(seed * 7919 + 3);
    const M = (color, o = {}) => { const m = material ? material(color, o) : new T.MeshLambertMaterial({ color, flatShading: true, ...o }); made.push(m); return m; };
    // A bag gathers many cut pieces of one colour into a single mesh.
    const bag = () => {
      const pos = [], m4 = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), v = new T.Vector3();
      return {
        add(geometry, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) {
          const g = geometry.index ? geometry.toNonIndexed() : geometry, p = g.attributes.position;
          m4.compose(new T.Vector3(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), typeof s === 'number' ? new T.Vector3(s, s, s) : new T.Vector3(...s));
          for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m4); pos.push(v.x, v.y, v.z); }
          if (g !== geometry) g.dispose(); geometry.dispose();
          return this;
        },
        mesh(mat, parent = group) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); made.push(g); const m = new T.Mesh(g, mat); m.castShadow = true; parent.add(m); return m; },
      };
    };
    const box = (w, h, d) => new T.BoxGeometry(w, h, d), cyl = (r0, r1, h, n = 8) => new T.CylinderGeometry(r0, r1, h, n, 1), orb = (r, a = 7, b = 5) => new T.SphereGeometry(r, a, b);
    const tickers = [];

    if (kind === 'gate') {
      // The Pale Gate: a red gate standing alone in a white sea, its doors barred on whatever is kept behind them.
      const red = bag(), deep = bag(), black = bag(), gold = bag(), stone = bag(), paper = bag(), rope = bag(), wood = bag();
      for (const side of [1, -1]) {
        red.add(cyl(27, 34, 360, 8), side * 190, 110, 0);
        black.add(cyl(44, 50, 46, 8), side * 190, 8, 0).add(cyl(36, 36, 14, 8), side * 190, 286, 0);
        gold.add(cyl(35.5, 35.5, 8, 8), side * 190, 40, 0).add(cyl(30, 30, 8, 8), side * 190, 228, 0);
        // A leaning brace pillar behind each post.
        red.add(cyl(13, 16, 250, 6), side * 190, 70, -74, .2, 0, 0).add(cyl(13, 16, 250, 6), side * 190, 70, 74, -.2, 0, 0);
        red.add(box(16, 14, 150), side * 190, 150, 0);
      }
      red.add(box(480, 30, 24), 0, 236, 0);
      for (const side of [1, -1]) gold.add(box(10, 34, 28), side * 236, 236, 0);
      // The great lintel curls up at both ends, under a black roof.
      for (let i = -5; i <= 5; i++) {
        const x = i * 54, lift = 34 * (i / 5) ** 2, tilt = i / 5 * .2;
        red.add(box(56, 34, 44), x, 300 + lift, 0, 0, 0, tilt);
        black.add(box(60, 14, 62), x, 324 + lift, 0, 0, 0, tilt);
        if (Math.abs(i) === 5) gold.add(box(12, 40, 50), x + Math.sign(i) * 30, 304 + lift + 6, 0, 0, 0, tilt);
      }
      black.add(box(50, 62, 12), 0, 268, 0); gold.add(box(38, 50, 14), 0, 268, 0); black.add(box(30, 42, 16), 0, 268, 0);
      // Doors, a hand's breadth ajar, studded and sealed.
      for (const side of [1, -1]) {
        const leaf = new T.Group(); leaf.position.set(side * 160, 0, 0); leaf.rotation.y = side * -.16; group.add(leaf);
        const d = bag(), s = bag(), p = bag(), b = bag();
        d.add(box(150, 290, 14), -side * 77, 85, 0);
        b.add(box(154, 12, 18), -side * 77, 200, 0).add(box(154, 12, 18), -side * 77, 110, 0).add(box(154, 12, 18), -side * 77, 30, 0);
        for (let r = 0; r < 5; r++) for (let c = 0; c < 5; c++) s.add(orb(5, 6, 4), -side * (22 + c * 27), 52 + r * 34, 9);
        for (let k = 0; k < 4; k++) p.add(box(16, 44, 1.5), -side * (30 + rnd() * 100), 70 + rnd() * 110, 9.5, 0, 0, (rnd() - .5) * .5);
        d.mesh(M('#8a2417'), leaf); b.mesh(M('#2b211b'), leaf); s.mesh(M('#d9a53a'), leaf); p.mesh(M('#f4efe2'), leaf);
        tickers.push(time => { leaf.rotation.y = side * -(.16 + .035 * Math.max(0, Math.sin(time * .35)) ** 6 + .01 * Math.sin(time * 9) * Math.max(0, Math.sin(time * .35)) ** 12); });
      }
      wood.add(box(330, 26, 20), 0, 150, 16, 0, 0, .03);
      for (const side of [1, -1]) black.add(box(24, 44, 30), side * 120, 150, 16);
      // A heavy rope hangs across, with paper streamers.
      for (let i = 0; i < 16; i++) {
        const t = i / 15, x = -175 + t * 350, y = 214 - Math.sin(t * Math.PI) * 26, nx = -175 + (i + 1) / 15 * 350, ny = 214 - Math.sin((i + 1) / 15 * Math.PI) * 26;
        if (i < 15) rope.add(cyl(8 + Math.sin(t * Math.PI) * 5, 8 + Math.sin(t * Math.PI) * 5, Math.hypot(nx - x, ny - y) + 4, 6), (x + nx) / 2, (y + ny) / 2, 22, 0, 0, Math.atan2(ny - y, nx - x) + Math.PI / 2);
        if (i % 3 === 1) for (let k = 0; k < 3; k++) paper.add(box(12, 13, 1.5), x + (k % 2 ? 5 : -5), y - 18 - k * 12, 22, 0, 0, k % 2 ? .5 : -.5);
      }
      // Chains run from the posts down into the water.
      for (const side of [1, -1]) for (let k = 0; k < 9; k++) black.add(box(9, 16, 5), side * (176 - k * 15), 120 - k * 15, 30 + k * 9, .5, k % 2 ? .8 : 0, side * .75);
      // An avenue of stone lamps leads to it.
      const flames = [];
      for (let i = 0; i < 7; i++) for (const side of [1, -1]) {
        const x = side * (96 + i * 5), z = 170 + i * 120, lean = (rnd() - .5) * .14, h = 54 + rnd() * 18;
        stone.add(cyl(7, 10, h, 6), x, h / 2 - 12, z, lean, rnd() * TAU, lean).add(box(26, 7, 26), x, h - 10, z, lean, 0, lean).add(cyl(2, 19, 14, 4), x, h + 13, z, lean, Math.PI / 4, lean);
        flames.push([x, h - 1, z]);
        if (i % 2 === 0) red.add(cyl(4, 5, 60, 6), side * 150, 14, z + 60, (rnd() - .5) * .2, 0, (rnd() - .5) * .2);
      }
      red.mesh(M('#c8321e')); deep.mesh(M('#8a2417')); black.mesh(M('#211c1a')); gold.mesh(M('#d9a53a')); stone.mesh(M('#5d5a56')); paper.mesh(M('#f7f3e8')); rope.mesh(M('#e2d3a6')); wood.mesh(M('#3a2a1e'));
      const glow = new T.MeshBasicMaterial({ color: '#ffc86a' }), lampGeo = new T.BoxGeometry(11, 11, 11), lamps = new T.InstancedMesh(lampGeo, glow, flames.length), m4 = new T.Matrix4();
      flames.forEach((f, i) => lamps.setMatrixAt(i, m4.makeTranslation(f[0], f[1], f[2]))); made.push(glow, lampGeo); group.add(lamps);
      tickers.push(time => { glow.color.setRGB(1, .72 + .08 * Math.sin(time * 7.3), .36 + .06 * Math.sin(time * 11)); });
    } else {
      // The Hundred Watchers: little stone figures standing in the shallows, all turned to the one in the middle.
      const figure = bag();
      figure.add(cyl(5, 7.5, 15, 6), 0, 7.5, 0).add(orb(7.2, 7, 5), 0, 20, 0, 0, 0, 0, [1.05, .92, 1]).add(cyl(2.6, 2.6, 2.4, 6), 6.6, 21, 0, 0, 0, Math.PI / 2).add(cyl(2.6, 2.6, 2.4, 6), -6.6, 21, 0, 0, 0, Math.PI / 2)
        .add(cyl(1.6, 1.6, 2, 6), 2.6, 21.5, 6.6, Math.PI / 2).add(cyl(1.6, 1.6, 2, 6), -2.6, 21.5, 6.6, Math.PI / 2).add(cyl(3.6, 2.2, 2.4, 6), 0, 11, 7.4).add(box(13, 3, 5), 0, 10, 5.4);
      const holder = new T.Group(), stoneMat = M('#ffffff'), one = figure.mesh(stoneMat, holder), count = 96;
      const all = new T.InstancedMesh(one.geometry, stoneMat, count), m4 = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), c = new T.Color(), lit = [];
      for (let i = 0; i < count; i++) {
        const ring = i === 0 ? 0 : 1 + Math.floor(Math.sqrt(i / 96) * 6), r = i === 0 ? 0 : 58 + ring * 30 + (rnd() - .5) * 22, a = rnd() * TAU, x = Math.cos(a) * r, z = Math.sin(a) * r;
        const s = i === 0 ? 3.4 : .5 + rnd() * .45 + (rnd() < .08 ? .6 : 0), fallen = i && rnd() < .1, sunk = i === 0 ? 22 : rnd() * 14 * s * .4;
        e.set(fallen ? 1.2 : (rnd() - .5) * .22, i === 0 ? 0 : Math.atan2(-x, -z) + (rnd() - .5) * .3, (rnd() - .5) * .22);
        all.setMatrixAt(i, m4.compose(new T.Vector3(x, -sunk, z), q.setFromEuler(e), new T.Vector3(s, s, s)));
        const moss = rnd(); all.setColorAt(i, c.setRGB(.2 + moss * .1, .29 + moss * .1, .22 + moss * .04));
        if (!fallen && (i === 0 || rnd() < .09)) lit.push([x + Math.sin(e.y) * 7.4 * s, -sunk + 12.6 * s, z + Math.cos(e.y) * 7.4 * s, s]);
      }
      all.castShadow = true; group.add(all);
      const glow = new T.MeshBasicMaterial({ color: '#ffb648' }), flameGeo = new T.SphereGeometry(1.5, 6, 4), flames = new T.InstancedMesh(flameGeo, glow, lit.length);
      lit.forEach((f, i) => flames.setMatrixAt(i, m4.compose(new T.Vector3(f[0], f[1], f[2]), q.identity(), new T.Vector3(f[3], f[3] * 1.3, f[3]))));
      made.push(glow, flameGeo); group.add(flames);
      const pool = new T.MeshBasicMaterial({ color: '#ffb648', transparent: true, opacity: .16, blending: T.AdditiveBlending, depthWrite: false }), poolGeo = new T.CircleGeometry(1, 20), pools = new T.InstancedMesh(poolGeo, pool, lit.length);
      lit.forEach((f, i) => pools.setMatrixAt(i, m4.compose(new T.Vector3(f[0], 1.2, f[2]), q.setFromEuler(e.set(-Math.PI / 2, 0, 0)), new T.Vector3(f[3] * 22, f[3] * 22, 1))));
      made.push(pool, poolGeo); group.add(pools);
      tickers.push(time => { const k = .82 + .1 * Math.sin(time * 6.1) + .08 * Math.sin(time * 13.7); glow.color.setRGB(1, .7 * k, .28 * k); pool.opacity = .1 + .07 * k; });
    }
    return { group, kind, update(dt, time) { for (const t of tickers) t(time); }, dispose() { for (const m of made) m.dispose(); } };
  }

  // ---- weather: one cloud of small cards round the boat, recycled as it moves ----
  const KINDS = {
    rain:    { color: '#cfe2ee', size: [.9, 30], fall: 620, drift: 60, sway: 0, spin: 0, opacity: .5, top: 300, lean: true },
    snow:    { color: '#ffffff', size: [4, 4], fall: 34, drift: 22, sway: 18, spin: 1, opacity: .9, top: 240 },
    petals:  { color: '#ffc4d6', size: [6, 4.4], fall: 26, drift: 46, sway: 26, spin: 3, opacity: .95, top: 200 },
    leaves:  { color: '#d9892e', size: [8, 5], fall: 30, drift: 54, sway: 30, spin: 2.4, opacity: .95, top: 200 },
    ash:     { color: '#3a3532', size: [4, 4], fall: 16, drift: 26, sway: 14, spin: 1.5, opacity: .8, top: 220 },
    embers:  { color: '#ff8a2a', size: [3, 3], fall: -38, drift: 22, sway: 20, spin: 2, opacity: 1, top: 200, basic: true },
    mist:    { color: '#ffffff', size: [420, 300], fall: 0, drift: 14, sway: 6, spin: 0, opacity: .05, top: 30, flat: true },
    fireflies: { color: '#d8ff7a', size: [3, 3], fall: 0, drift: 8, sway: 22, spin: 0, opacity: 1, top: 60 },
  };
  function create(T, count = 900) {
    // Every card is a soft dab: bright in the middle, gone at the edge.
    const dab = document.createElement('canvas'); dab.width = dab.height = 64;
    { const x = dab.getContext('2d'), gr = x.createRadialGradient(32, 32, 2, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.55, 'rgba(255,255,255,.75)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64); }
    const soft = new T.CanvasTexture(dab);
    const group = new T.Group(), geo = new T.PlaneGeometry(1, 1), mat = new T.MeshBasicMaterial({ color: '#ffffff', map: soft, transparent: true, opacity: 0, depthWrite: false, side: T.DoubleSide, fog: false });
    const mesh = new T.InstancedMesh(geo, mat, count); mesh.frustumCulled = false; mesh.count = 0; mesh.renderOrder = 6; group.add(mesh);
    const SPAN = 1100, seeds = new Float32Array(count * 4), r = rng(77);
    for (let i = 0; i < count * 4; i++) seeds[i] = r();
    const m4 = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), p = new T.Vector3(), s = new T.Vector3();
    let now = 'rain', shown = 0, clock = 0, strike = 6, again = false;
    const api = {
      group, flash: 0, kind: now,
      update(dt, { focus, kind = null, amount = 0, wind = [1, 0], storm = 0 }) {
        clock += dt;
        // Fade out, change what falls, fade back in.
        const want = kind && KINDS[kind] ? amount : 0;
        if (kind && kind !== now && KINDS[kind]) { shown = Math.max(0, shown - dt * 1.2); if (shown <= 0) { now = kind; api.kind = now; } }
        else shown += (want - shown) * (1 - Math.exp(-dt * .8));
        const K = KINDS[now], n = Math.round(count * Math.min(1, shown) * (K.flat ? .12 : 1));
        mesh.count = n; mat.opacity = K.opacity * Math.min(1, shown * 1.5); mat.color.set(K.color);
        const wx = wind[0], wz = wind[1], lean = K.lean ? Math.atan2(K.drift, K.fall) : 0;
        for (let i = 0; i < n; i++) {
          const a = seeds[i * 4], b = seeds[i * 4 + 1], c = seeds[i * 4 + 2], d = seeds[i * 4 + 3];
          const life = (c * 97 + clock * (Math.abs(K.fall) + 6) / K.top * (.7 + d * .6)) % 1, y = K.fall < 0 ? life * K.top : K.fall === 0 ? 6 + c * K.top : (1 - life) * K.top;
          let x = a * SPAN + wx * K.drift * clock * (.6 + d * .8) + Math.sin(clock * (.6 + d) + i) * K.sway, z = b * SPAN + wz * K.drift * clock * (.6 + d * .8) + Math.cos(clock * (.5 + d) + i * 1.7) * K.sway;
          x = ((x - focus.x) % SPAN + SPAN * 1.5) % SPAN - SPAN / 2 + focus.x; z = ((z - focus.z) % SPAN + SPAN * 1.5) % SPAN - SPAN / 2 + focus.z;
          p.set(x, y, z);
          if (K.flat) e.set(-Math.PI / 2, 0, d * TAU); else if (K.lean) e.set(0, Math.atan2(wx, wz), lean * (wx || wz ? 1 : 0)); else e.set(clock * K.spin * (.5 + a) + i, clock * K.spin * (.4 + b), i);
          const tw = now === 'fireflies' ? .4 + .6 * Math.max(0, Math.sin(clock * 2 * (.5 + d) + i)) : 1;
          s.set(K.size[0] * (.7 + d * .6) * tw, K.size[1] * (.7 + a * .6) * tw, 1);
          mesh.setMatrixAt(i, m4.compose(p, q.setFromEuler(e), s));
        }
        mesh.instanceMatrix.needsUpdate = true;
        // Lightning: a double flash now and then while a storm is on.
        api.flash = Math.max(0, api.flash - dt * 3.2);
        if (storm > .3) { strike -= dt * storm; if (strike <= 0) { api.flash = 1; api.struck = true; again = true; strike = 5 + r() * 14; } }
        if (again && api.flash < .6) { api.flash = .95; again = false; }
      },
      dispose() { geo.dispose(); mat.dispose(); soft.dispose(); },
    };
    return api;
  }

  globalThis.HushLairs = { build };
  globalThis.HushWeather = { create, KINDS };
})();
