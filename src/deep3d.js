// What lives under the Unlit Sea: a few great bodies far down in the water itself, so that the water dims and blues them by
// their depth like anything else sunk there. Only a few lamps on their skin are drawn over the top.
globalThis.HushDeep = (() => {
  'use strict';
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  // kind, preset, body length, depth, pace, colour of its light, lamps sown on the skin, how it goes
  const CAST = [
    ['shark', 'Lantern prowler', 180, 48, 46, '#56f0d8', 28, 'circle'],
    ['shark', 'Goblin shark', 250, 120, 28, '#7a8aff', 16, 'roam'],
    ['whale', 'Sperm whale', 520, 210, 18, '#3a78ff', 22, 'roam'],
    ['jelly', 'Deep crown', 60, 30, 8, '#56e6e0', 0, 'drift'],
  ];

  function create(T, { scene, aquatic, cloud, shared, hull, bedAt }) {
    const near = 900, list = [];
    let built = 0;

    const lamps = cloud(120, { dynamic: true });

    // The animal's own paint and lights, in a material the water can tint.
    function skin({ map, glowMap, color }) {
      return aquatic(new T.MeshLambertMaterial({ map: map || null, color: new T.Color(color || '#ffffff').multiplyScalar(.8), flatShading: true, side: T.DoubleSide,
        emissive: new T.Color(glowMap ? '#ffffff' : '#000000'), emissiveMap: glowMap || null, emissiveIntensity: .7 }));
    }

    function make([kind, preset, long, depth, pace, tint, sown, way], index) {
      const lab = globalThis.HushLab, genes = lab?.kinds?.[kind]?.presets?.[preset];
      if (!genes) return null;
      const skins = [];
      const body = lab.build(T, genes, { material: (part, p) => { const m = skin(p); skins.push(m); return m; } });
      body.group.traverse(o => { if (o.isMesh) { o.frustumCulled = false; if (!skins.includes(o.material)) { const m = skin({ map: o.material.map, color: o.material.color }); skins.push(m); o.material = m; } } });
      const wrap = new T.Group(), tilt = new T.Group();
      body.group.scale.setScalar(kind === 'serpent' ? 1.05 / body.genes.length : 1);
      tilt.add(body.group); wrap.add(tilt); wrap.scale.setScalar(long);
      // A jelly goes bell upward.
      if (kind === 'jelly') tilt.rotation.z = 1.15;
      wrap.visible = false; scene.add(wrap);
      // Places on its back and flanks for lamps to sit.
      const spots = [];
      if (sown) {
        const meshes = [];
        body.group.traverse(o => { if (o.isMesh) meshes.push(o); });
        const all = meshes.reduce((s, o) => s + o.geometry.attributes.position.count, 0);
        for (const o of meshes) {
          const p = o.geometry.attributes.position, take = Math.max(1, Math.round(sown * p.count / all));
          for (let i = 0, tries = 0; i < take && tries < take * 6; tries++) {
            const v = (tries * 7919 + index * 131) % p.count;
            if (p.getY(v) < -.002 && tries < take * 4) continue;
            spots.push([o, v]); i++;
          }
        }
      }
      return { kind, body, wrap, skins, spots, long, depth, pace, tint: new T.Color(tint), way, x: 0, z: 0, a: 0, turn: 0, phase: index * 1.7, placed: false };
    }

    // Somewhere round the boat, heading roughly across it.
    function place(e, b, first) {
      const from = Math.random() * TAU, far = first ? 210 + Math.random() * 260 : near - 90;
      e.x = b.x + Math.cos(from) * far; e.z = b.y + Math.sin(from) * far;
      e.a = from + Math.PI + (Math.random() - .5) * 1.5;
      e.spin = Math.random() < .5 ? -1 : 1;
      e.placed = true;
    }

    const point = new T.Vector3();
    function update(dt, { boat: b, camera, time, amount }) {
      const on = amount > .02;
      lamps.points.visible = on;
      if (!on) { for (const e of list) { e.wrap.visible = false; e.placed = false; } return; }
      // One body a frame, so that arriving does not stall.
      if (built < CAST.length) { const e = make(CAST[built], built); built++; if (e) list.push(e); }
      let n = 0;
      const cam = camera.position;
      // How far a point under water stands from the hull, as the eye sees it.
      const clear = p => { const k = cam.y / Math.max(1, cam.y - p.y), x = cam.x + (p.x - cam.x) * k - hull.stern.value.x, z = cam.z + (p.z - cam.z) * k - hull.stern.value.y,
        ax = hull.bow.value.x - hull.stern.value.x, az = hull.bow.value.y - hull.stern.value.y, t = clamp((x * ax + z * az) / Math.max(1, ax * ax + az * az), 0, 1); return Math.hypot(x - ax * t, z - az * t) > 34; };
      for (const e of list) {
        {
          if (!e.placed) place(e, b, true);
          const dx = e.x - b.x, dz = e.z - b.y, far = Math.hypot(dx, dz);
          if (far > near) place(e, b, false);
          if (e.way === 'circle') {
            // Round and round the boat, drawing in and falling back.
            const ring = 250 + e.depth * .5 + Math.sin(time * .17 + e.phase) * 90, round = Math.atan2(dz, dx) + e.spin * (Math.PI / 2 + clamp((far - ring) / 150, -.9, .9));
            e.turn = clamp(Math.atan2(Math.sin(round - e.a), Math.cos(round - e.a)), -.8, .8);
          } else e.turn = Math.sin(time * .2 + e.phase) * .18;
        }
        e.a += e.turn * dt;
        const pace = e.pace * (e.way === 'drift' ? .6 + .4 * Math.sin(time * 1.1 + e.phase) : 1);
        e.x += Math.cos(e.a) * pace * dt; e.z += Math.sin(e.a) * pace * dt;
        // (never through the bottom)
        const y = -Math.min(e.depth, Math.max(14, bedAt(e.x, e.z) - 24)) + Math.sin(time * .31 + e.phase) * Math.min(10, e.depth * .2);
        e.wrap.visible = true;
        e.wrap.position.set(e.x, y, e.z);
        e.wrap.rotation.y = -e.a;
        e.body.update(dt, { walk: clamp(pace / e.long * 1.4, .15, 1), time, turn: e.turn * 3, pace, size: e.long, hooked: false, buried: 0, up: 1, depth: e.depth / e.long });
        const deep = clamp(e.depth / 260, 0, 1);
        if (!e.spots.length) continue;
        e.wrap.updateMatrixWorld(true);
        const fade = amount * (.7 - deep * .45);
        for (let i = 0; i < e.spots.length && n < lamps.n; i++) {
          const [mesh, v] = e.spots[i];
          point.fromBufferAttribute(mesh.geometry.attributes.position, v).applyMatrix4(mesh.matrixWorld);
          if (!clear(point)) continue;
          // A slow ripple of light runs from head to tail.
          const wave = .55 + .45 * Math.sin(time * 2.2 - i * .45 + e.phase), big = i % 9 === 0;
          lamps.set(n++, point.x, point.y + 1, point.z, e.tint, (big ? 10 : 5) * (1 + deep * .9), fade * wave);
        }
      }
      lamps.flush(n);
    }

    return { update };
  }

  return { create };
})();
