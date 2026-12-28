// What lives under the Unlit Sea. Real bodies from the creature lab, swimming at their own depths and drawn over the
// finished painting: dark, edged in a little light so their shape reads, with their lamps riding on their skin. The
// deeper one is, the bluer, fainter and softer. Between them hang specks of living light from the surface down.
globalThis.HushDeep = (() => {
  'use strict';
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  // kind, preset, body length, depth, pace, colour of its light, lamps sown on the skin, how it goes
  const CAST = [
    ['shark', 'Lantern prowler', 190, 46, 58, '#56f0d8', 44, 'circle'],
    ['shark', 'Lantern prowler', 120, 96, 44, '#6ab8ff', 26, 'roam'],
    ['shark', 'Goblin shark', 270, 170, 30, '#8a7aff', 40, 'circle'],
    ['ray', 'Bluespot ribbontail', 190, 100, 34, '#4ab8ff', 52, 'roam'],
    ['serpent', 'Abyss wyrm', 430, 150, 46, '#3df0e0', 54, 'roam'],
    ['whale', 'Sperm whale', 620, 290, 22, '#3a78ff', 90, 'roam'],
    ['cephalopod', 'Firefly squid', 130, 60, 34, '#7a9aff', 40, 'roam'],
    ['cephalopod', 'Giant squid', 260, 130, 40, '#9affc8', 34, 'circle'],
    ['jelly', 'Deep crown', 62, 20, 9, '#56e6e0', 0, 'drift'],
    ['jelly', 'Ember lantern', 46, 30, 8, '#ffb048', 0, 'drift'],
    ['jelly', 'Deep crown', 90, 110, 7, '#7a8aff', 0, 'drift'],
    ...Array.from({ length: 7 }, (_, i) => ['fish', 'Fang lantern', 24 + (i % 3) * 5, 12 + (i % 4) * 4, 62, '#8affe0', 0, 'school']),
  ];

  function create(T, { scene, cloud, shared, hull }) {
    const near = 620, list = [];
    let built = 0, school = { x: 0, z: 0, a: 0 };

    // Specks hanging at every depth: what gives the black water a floor far below.
    const motes = cloud(2400, { box: 1300 });
    const lamps = cloud(1100, { dynamic: true }), halos = cloud(40, { dynamic: true });
    {
      let s = 5; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
      for (let i = 0; i < motes.n; i++) {
        const k = Math.pow(r(), .8), top = i % 16 === 0;
        motes.set(i, r() * 1300, top ? -3 - r() * 10 : -12 - k * 300, r() * 1300,
          top ? '#b8fff0' : k < .3 ? '#2fd8d0' : k < .65 ? '#2a78e8' : '#3a34b0', top ? 4 + r() * 5 : 1.4 + r() * 3.6, top ? .9 : .8 - k * .4);
      }
      motes.flush();
      motes.points.renderOrder = -2;
    }

    function skin({ map, glowMap, color, glow }, tint, depth) {
      return new T.ShaderMaterial({ transparent: true, depthTest: true, depthWrite: true, side: T.DoubleSide,
        uniforms: { tMap: { value: map || null }, tGlow: { value: glowMap || null }, uHas: { value: new T.Vector2(map ? 1 : 0, glowMap ? 1 : 0) },
          uColor: { value: new T.Color(color || '#ffffff') }, uTint: { value: new T.Color(tint) }, uDeep: { value: clamp(depth / 260, 0, 1) },
          uGlow: { value: .5 + (glow || 0) }, uAmount: { value: 0 }, uTime: shared.uTime, uBow: hull.bow, uStern: hull.stern },
        // (the water above it bends it as it moves)
        vertexShader: `uniform float uTime, uDeep; varying vec2 vUv; varying vec3 vW; void main(){ vUv = uv; vec4 w = modelMatrix*vec4(position,1.);
          w.xz += vec2(sin(w.z*.045 + uTime*1.7) + sin(w.x*.02 - uTime), cos(w.x*.04 + uTime*1.3)) * (2. + uDeep*5.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
        fragmentShader: `uniform sampler2D tMap, tGlow; uniform vec2 uHas, uBow, uStern; uniform vec3 uColor, uTint; uniform float uDeep, uGlow, uAmount, uTime; varying vec2 vUv; varying vec3 vW;
          void main(){
            vec3 n = normalize(cross(dFdx(vW), dFdy(vW))), eye = normalize(cameraPosition - vW);
            if (dot(n, eye) < 0.) n = -n;
            vec3 base = uColor * mix(vec3(1.), texture2D(tMap, vUv).rgb, uHas.x);
            base = mix(vec3(dot(base, vec3(.3,.55,.15))), base, .35);
            float up = max(0., dot(n, normalize(vec3(-.35, 1., -.25))));
            float rim = pow(1. - abs(dot(n, eye)), 2.2);
            vec3 c = base*vec3(.045,.10,.21)*(.2 + up*1.4) + vec3(.003,.012,.026) + mix(vec3(.02,.2,.42), uTint, .45)*(rim*.3 + up*up*.035);
            c += texture2D(tGlow, vUv).rgb*uHas.y*uGlow*(1.5 + .5*sin(uTime*2. + vUv.x*17.));
            c *= mix(vec3(1.), vec3(.3,.55,.95), uDeep) * (1. - uDeep*.45);
            // cut away where the hull lies over it, as seen from the eye
            vec2 at = cameraPosition.xz + (vW.xz - cameraPosition.xz) * cameraPosition.y / max(1., cameraPosition.y - vW.y);
            vec2 ab = uBow - uStern; float along = clamp(dot(at - uStern, ab)/max(1., dot(ab,ab)), 0., 1.);
            float off = smoothstep(20., 52., distance(at, uStern + ab*along));
            gl_FragColor = vec4(c, uAmount*off*mix(.86, .5, uDeep));
            #include <colorspace_fragment>
          }` });
    }

    function make([kind, preset, long, depth, pace, tint, sown, way], index) {
      const lab = globalThis.HushLab, genes = lab?.kinds?.[kind]?.presets?.[preset];
      if (!genes) return null;
      const skins = [];
      const body = lab.build(T, genes, { material: (part, p) => { const m = skin(p, tint, depth); skins.push(m); return m; } });
      body.group.traverse(o => { if (o.isMesh) { o.frustumCulled = false; if (!skins.includes(o.material)) { const m = skin({ map: o.material.map, color: o.material.color }, tint, depth); skins.push(m); o.material = m; } } });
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
      motes.points.visible = lamps.points.visible = halos.points.visible = on;
      if (!on) { for (const e of list) { e.wrap.visible = false; e.placed = false; } return; }
      // One body a frame, so that arriving does not stall.
      if (built < CAST.length) { const e = make(CAST[built], built); built++; if (e) list.push(e); }
      let n = 0, h = 0;
      const cam = camera.position;
      // How far a point under water stands from the hull, as the eye sees it.
      const clear = p => { const k = cam.y / Math.max(1, cam.y - p.y), x = cam.x + (p.x - cam.x) * k - hull.stern.value.x, z = cam.z + (p.z - cam.z) * k - hull.stern.value.y,
        ax = hull.bow.value.x - hull.stern.value.x, az = hull.bow.value.y - hull.stern.value.y, t = clamp((x * ax + z * az) / Math.max(1, ax * ax + az * az), 0, 1); return Math.hypot(x - ax * t, z - az * t) > 34; };
      school.a += Math.sin(time * .23) * dt * .5 + .12 * dt;
      school.x += Math.cos(school.a) * 62 * dt; school.z += Math.sin(school.a) * 62 * dt;
      if (Math.hypot(school.x - b.x, school.z - b.y) > near * .7) { school.x = b.x - Math.cos(school.a) * near * .55; school.z = b.y - Math.sin(school.a) * near * .55; for (const e of list) if (e.way === 'school') e.placed = false; }
      let k = 0;
      for (const e of list) {
        if (e.way === 'school') {
          const sx = school.x + Math.cos(k * 2.4) * (18 + k * 11), sz = school.z + Math.sin(k * 2.4) * (18 + k * 11); k++;
          if (!e.placed) { e.x = sx; e.z = sz; e.a = school.a; e.placed = true; }
          e.turn = Math.atan2(Math.sin(Math.atan2(sz + Math.sin(school.a) * 60 - e.z, sx + Math.cos(school.a) * 60 - e.x) - e.a), Math.cos(Math.atan2(sz + Math.sin(school.a) * 60 - e.z, sx + Math.cos(school.a) * 60 - e.x) - e.a)) * 2.4;
        } else {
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
        const y = -e.depth + Math.sin(time * .31 + e.phase) * Math.min(14, e.depth * .2);
        e.wrap.visible = true;
        e.wrap.position.set(e.x, y, e.z);
        e.wrap.rotation.y = -e.a;
        for (const m of e.skins) m.uniforms.uAmount.value = amount;
        e.body.update(dt, { walk: clamp(pace / e.long * 1.4, .15, 1), time, turn: e.turn * 3, pace, size: e.long, hooked: false, buried: 0, up: 1, depth: e.depth / e.long });
        const deep = clamp(e.depth / 260, 0, 1);
        point.set(e.x, y - 4, e.z);
        if (h < halos.n && clear(point)) halos.set(h++, point.x, point.y, point.z, e.tint, e.long * (e.way === 'school' ? 2.2 : .75 + deep * .5), amount * (e.way === 'drift' ? .24 : .07 + deep * .05));
        if (!e.spots.length) continue;
        e.wrap.updateMatrixWorld(true);
        const fade = amount * (1 - deep * .25);
        for (let i = 0; i < e.spots.length && n < lamps.n; i++) {
          const [mesh, v] = e.spots[i];
          point.fromBufferAttribute(mesh.geometry.attributes.position, v).applyMatrix4(mesh.matrixWorld);
          if (!clear(point)) continue;
          // A slow ripple of light runs from head to tail.
          const wave = .55 + .45 * Math.sin(time * 2.2 - i * .45 + e.phase), big = i % 9 === 0;
          lamps.set(n++, point.x, point.y + 1, point.z, e.tint, (big ? 17 : 7) * (1 + deep * .8) + e.long * .006, fade * wave);
        }
      }
      lamps.flush(n); halos.flush(h);
    }

    return { update };
  }

  return { create };
})();
