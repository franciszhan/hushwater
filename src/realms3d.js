// The three strange places (world.realms): the Sunken Village, Wreckers' Cove and the Unlit Sea. Their scenery, what they
// do to the light (`mood`), and a layer of small lights drawn over the finished painting (`glow`), so that they still
// shine when everything else has gone dark: stars lying on the water, waking algae, the glow of things under the hull,
// and the great eye.
globalThis.HushRealmFx = (() => {
  'use strict';
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const rng = seed => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

  function create(T, kit) {
    const { scene, aquatic } = kit;
    const lam = color => aquatic(new T.MeshLambertMaterial({ color, flatShading: true }));
    const glowScene = new T.Scene();

    // ---- soft points ----------------------------------------------------------------------------------------------
    const shared = { uTime: { value: 0 }, uScale: { value: 600 }, uCentre: { value: new T.Vector2() }, uBoat: { value: new T.Vector2() }, uNight: { value: 0 }, uHush: { value: 1 },
      uWake: { value: Array.from({ length: 14 }, () => new T.Vector3(0, 0, 0)) } };
    // `box` > 0: the points repeat every `box` units round the boat, so a small cloud covers an endless sea.
    function cloud(n, { box = 0, algae = false, dynamic = false, hard = 0 } = {}) {
      const geo = new T.BufferGeometry();
      const pos = new T.BufferAttribute(new Float32Array(n * 3), 3), col = new T.BufferAttribute(new Float32Array(n * 3), 3),
        size = new T.BufferAttribute(new Float32Array(n), 1), seed = new T.BufferAttribute(new Float32Array(n), 1), alpha = new T.BufferAttribute(new Float32Array(n), 1);
      if (dynamic) for (const a of [pos, col, size, alpha]) a.setUsage(T.DynamicDrawUsage);
      geo.setAttribute('position', pos); geo.setAttribute('color', col); geo.setAttribute('aSize', size); geo.setAttribute('aSeed', seed); geo.setAttribute('aAlpha', alpha);
      const material = new T.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, blending: T.AdditiveBlending,
        uniforms: { ...shared, uBox: { value: box }, uAlgae: { value: algae ? 1 : 0 }, uHard: { value: hard } },
        vertexShader: `attribute vec3 color; attribute float aSize, aSeed, aAlpha; uniform float uTime, uScale, uBox, uAlgae, uNight, uHush; uniform vec2 uCentre, uBoat; uniform vec3 uWake[14];
          varying vec3 vColor; varying float vA;
          void main() {
            vec3 p = position;
            if (uBox > 0.) p.xz = mod(p.xz - uCentre + uBox*.5, uBox) - uBox*.5 + uCentre;
            p.x += sin(uTime*.7 + aSeed*31.)*2.5; p.z += cos(uTime*.55 + aSeed*17.)*2.;
            float a = aAlpha, big = aSize;
            float twinkle = .55 + .45*sin(uTime*(.8 + aSeed*2.6) + aSeed*63.);
            if (uAlgae > .5) {
              // Still water keeps them nearly dark. What the hull has just stirred burns, and fades behind it.
              float woke = 0.;
              for (int i = 0; i < 14; i++) { float d = distance(p.xz, uWake[i].xy); woke = max(woke, uWake[i].z*exp(-d*d/(52.*52.))); }
              a *= uNight*(.18 + .2*twinkle + woke*1.9) * smoothstep(20., 44., distance(p.xz, uBoat));
              big *= 1. + woke*1.2;
            } else if (uBox > 0.) a *= uNight*twinkle;
            vec4 mv = modelViewMatrix*vec4(p,1.);
            gl_Position = projectionMatrix*mv;
            gl_PointSize = clamp(big*uScale/max(1.,-mv.z), 1., 420.);
            vColor = color; vA = a*uHush*(uBox > 0. ? smoothstep(uBox*.5, uBox*.34, distance(p.xz, uCentre)) : 1.);
          }`,
        fragmentShader: `uniform float uHard; varying vec3 vColor; varying float vA;
          void main() { vec2 q = gl_PointCoord - .5; float d = length(q)*2.;
            float soft = exp(-d*d*4.5) - exp(-4.5); float core = smoothstep(.55,.15,d);
            float k = mix(soft, soft*.45 + core, uHard);
            if (k*vA < .004) discard; gl_FragColor = vec4(vColor*k*vA, 1.); }` });
      const points = new T.Points(geo, material);
      points.frustumCulled = false;
      glowScene.add(points);
      const tint = new T.Color();
      return { points, n, pos, col, size, seed, alpha,
        set(i, x, y, z, colour, s, a) { pos.setXYZ(i, x, y, z); tint.set(colour); col.setXYZ(i, tint.r, tint.g, tint.b); size.setX(i, s); alpha.setX(i, a); seed.setX(i, (i * .61803) % 1); },
        flush(count = n) { pos.needsUpdate = col.needsUpdate = size.needsUpdate = alpha.needsUpdate = seed.needsUpdate = true; geo.setDrawRange(0, count); } };
    }

    // Stars lying on the black water, and a broken road of moonlight.
    const stars = cloud(1500, { box: 1500, hard: 1 });
    {
      const r = rng(11);
      for (let i = 0; i < stars.n; i++) {
        const bright = r() < .035;
        stars.set(i, r() * 1500, .5, r() * 1500, bright ? '#fff6e0' : r() < .5 ? '#bcd4ff' : '#e8f0ff', bright ? 7 + r() * 5 : 1.6 + r() * 2.6, bright ? .95 : .25 + r() * .5);
      }
      stars.flush();
    }
    // Living light in the water: long curling threads of it, with loose specks between.
    const algae = cloud(5200, { box: 1100, algae: true });
    {
      const r = rng(23);
      let i = 0;
      while (i < 3800) {
        let x = r() * 1100, z = r() * 1100, a = r() * TAU;
        const len = 40 + Math.floor(r() * 70), tone = r() < .7 ? '#1f7dff' : r() < .6 ? '#21e6d0' : '#6a5cff';
        for (let k = 0; k < len && i < 3800; k++, i++) {
          a += (r() - .5) * .5 + Math.sin(k * .13) * .09; x += Math.cos(a) * 4.2; z += Math.sin(a) * 4.2;
          algae.set(i, x + (r() - .5) * 16, -3, z + (r() - .5) * 16, tone, 4 + r() * 9, .25 + r() * .55);
        }
      }
      for (; i < algae.n; i++) algae.set(i, r() * 1100, -3, r() * 1100, r() < .8 ? '#3aa0ff' : '#8affe0', 2 + r() * 4, .3 + r() * .6);
      algae.flush();
    }
    // Great slow blooms of it, far down.
    const blooms = cloud(70, { box: 1500 });
    {
      const r = rng(31);
      for (let i = 0; i < blooms.n; i++) blooms.set(i, r() * 1500, -40, r() * 1500, r() < .75 ? '#0a3cae' : '#06726e', 90 + r() * 190, .12 + r() * .16);
      blooms.flush();
    }
    const beasts = cloud(420, { dynamic: true });
    const lamps = cloud(120, { dynamic: true });
    const fliers = cloud(260, { dynamic: true });

    // ---- the moon on the water, and something vast going by underneath ------------------------------------------
    const hull = { bow: { value: new T.Vector2() }, stern: { value: new T.Vector2() } };
    const moon = new T.Mesh(new T.PlaneGeometry(150, 250).rotateX(-Math.PI / 2), new T.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, blending: T.AdditiveBlending, uniforms: { uTime: shared.uTime, uAmount: { value: 0 }, uBow: hull.bow, uStern: hull.stern },
      vertexShader: 'varying vec2 vUv; varying vec2 vAt; void main(){ vUv = uv; vec4 w = modelMatrix*vec4(position,1.); vAt = w.xz; gl_Position = projectionMatrix*viewMatrix*w; }',
      fragmentShader: `uniform float uTime, uAmount; uniform vec2 uBow, uStern; varying vec2 vUv, vAt;
        void main(){ vec2 p = vec2((vUv.x-.5)*150., (1.-vUv.y)*250.);   // p.y runs from the moon towards the eye
          float wob = sin(p.y*.22 + uTime*1.7)*1.1 + sin(p.y*.09 - uTime)*1.6;
          float d = length(vec2(p.x + wob*smoothstep(30.,60.,p.y), p.y - 34.));
          float disc = smoothstep(22.,14.,d)*(.9 + .1*sin(p.y*.5 + uTime*2.)); float halo = exp(-d*d/1100.)*.3*smoothstep(1.,.55,abs(vUv.x-.5)*2.)*smoothstep(0.,26.,p.y);
          float along = smoothstep(52.,70.,p.y)*(1.-smoothstep(120.,250.,p.y)); float wide = 7. + (p.y-52.)*.2;
          float band = smoothstep(.45,.95, sin(p.y*.55 - uTime*2.1 + sin(p.x*.11 + p.y*.07)*2.4));
          float road = along*band*exp(-pow((p.x + wob*3.)/wide,2.))*(.55+.45*sin(p.x*.5 + uTime*3. + p.y));
          vec2 ab = uBow-uStern; float t = clamp(dot(vAt-uStern,ab)/max(1.,dot(ab,ab)),0.,1.); float off = smoothstep(14.,30., distance(vAt, uStern+ab*t));
          gl_FragColor = vec4(vec3(.72,.82,1.)*(disc*.85 + halo + road*.5*smoothstep(1.,.6,abs(vUv.x-.5)*2.))*uAmount*off, 1.); }` }));
    moon.frustumCulled = false; moon.visible = false; glowScene.add(moon);
    const whale = cloud(900, { dynamic: true }), flesh = [];
    {
      const r = rng(47);
      // A long body, two great side fins and a forked tail, dusted with its own light: thicker along the edges and spine.
      const half = u => u > -.34 ? .15 * Math.pow(Math.max(0, 1 - Math.pow((u - .1) / .4, 2)), .6) : .018;
      while (flesh.length < 620) { const u = -.34 + r() * .84, edge = r() < .55, v = half(u) * (edge ? (r() < .5 ? -1 : 1) * (.9 + r() * .1) : (r() * 2 - 1) * .5); flesh.push([u, v, edge ? .85 : .4]); }
      for (let i = 0; i < 160; i++) { const t = r(), side = i % 2 ? 1 : -1; flesh.push([.16 - t * .22 - r() * .05 * (1 - t), side * (half(.16 - t * .22) + t * .2), .8 - t * .3]); }
      for (let i = 0; i < 118; i++) { const t = r(), side = i % 2 ? 1 : -1; flesh.push([-.34 - t * .13 - r() * .035, side * (.012 + t * .17), .85 - t * .3]); }
      flesh.push([.42, .07, 3], [.42, -.07, 3]);
    }
    let swim = null, swimIn = 5;

    // ---- the great eye --------------------------------------------------------------------------------------------
    function painted(draw) {
      const c = document.createElement('canvas'); c.width = c.height = 512;
      draw(c.getContext('2d'));
      const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
    }
    const irisMap = painted(g => {
      const r = rng(5);
      g.filter = 'blur(2px)';
      const ring = g.createRadialGradient(256, 256, 40, 256, 256, 250);
      ring.addColorStop(0, '#2a1800'); ring.addColorStop(.3, '#e8b02a'); ring.addColorStop(.46, '#b8560e'); ring.addColorStop(.66, '#46200a'); ring.addColorStop(.8, '#0d2a20'); ring.addColorStop(1, '#000000');
      g.fillStyle = ring; g.beginPath(); g.arc(256, 256, 250, 0, TAU); g.fill();
      for (let i = 0; i < 520; i++) {
        const a = r() * TAU, from = 55 + r() * 50, to = from + 20 + r() * 90;
        g.strokeStyle = r() < .5 ? 'rgba(255,214,90,' + (.1 + r() * .4) + ')' : 'rgba(40,10,0,' + (.2 + r() * .5) + ')';
        g.lineWidth = 1 + r() * 5; g.beginPath(); g.moveTo(256 + Math.cos(a) * from, 256 + Math.sin(a) * from); g.lineTo(256 + Math.cos(a + (r() - .5) * .14) * to, 256 + Math.sin(a + (r() - .5) * .14) * to); g.stroke();
      }
    });
    const pupilMap = painted(g => {
      g.filter = 'blur(5px)'; g.fillStyle = '#000';
      g.beginPath(); g.moveTo(256, 62); g.bezierCurveTo(318, 160, 318, 352, 256, 450); g.bezierCurveTo(194, 352, 194, 160, 256, 62); g.fill();
      g.filter = 'none'; g.filter = 'blur(3px)'; g.fillStyle = 'rgba(190,230,255,.55)'; g.beginPath(); g.ellipse(222, 190, 6, 10, .5, 0, TAU); g.fill(); g.filter = 'none';
    });
    const flat = (map, blending, order) => {
      // (It lies under the boat, so it is cut away where the hull is.)
      const material = new T.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, blending, uniforms: { tMap: { value: map }, uAmount: { value: 0 }, uBow: hull.bow, uStern: hull.stern },
        vertexShader: 'varying vec2 vUv; varying vec2 vAt; void main(){ vUv = uv; vec4 w = modelMatrix*vec4(position,1.); vAt = w.xz; gl_Position = projectionMatrix*viewMatrix*w; }',
        fragmentShader: 'uniform sampler2D tMap; uniform float uAmount; uniform vec2 uBow, uStern; varying vec2 vUv, vAt; void main(){ vec4 c = texture2D(tMap, vUv); vec2 ab = uBow - uStern; float t = clamp(dot(vAt - uStern, ab)/max(1., dot(ab,ab)), 0., 1.); float off = distance(vAt, uStern + ab*t); gl_FragColor = vec4(c.rgb, c.a*uAmount*smoothstep(15., 34., off));\n#include <colorspace_fragment>\n }' });
      const m = new T.Mesh(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), material);
      m.renderOrder = order; m.visible = false; glowScene.add(m); return m;
    };
    const iris = flat(irisMap, T.AdditiveBlending, 2), pupil = flat(pupilMap, T.NormalBlending, 3);

    // ---- scenery ----------------------------------------------------------------------------------------------------
    const built = new Map();
    const box = (w, h, d, mat, x = 0, y = 0, z = 0, ry = 0, rz = 0) => { const m = new T.Mesh(new T.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.rotation.set(0, ry, rz); m.castShadow = true; return m; };
    function roof(w, h, d, mat) {
      const s = new T.Shape(); s.moveTo(-d / 2 - 5, 0); s.lineTo(0, h); s.lineTo(d / 2 + 5, 0); s.lineTo(-d / 2 - 5, 0);
      const geo = new T.ExtrudeGeometry(s, { depth: w + 8, bevelEnabled: false }); geo.translate(0, 0, -(w + 8) / 2); geo.rotateY(Math.PI / 2);
      const m = new T.Mesh(geo, mat); m.castShadow = true; return m;
    }
    function village(zone) {
      const g = new T.Group(), r = rng(101), solids = [], bob = [], lights = [];
      const walls = ['#8a7a62', '#6e6a58', '#9a8a70', '#7a5a46'].map(lam), roofs = ['#b4553a', '#5c8a80', '#8c7048', '#c08440'].map(lam), ridge = lam('#d8c49a'),
        wood = lam('#6a4e32'), pale = lam('#8c7656'), dark = new T.MeshBasicMaterial({ color: '#0b1214' }), moss = lam('#56703a'), cloth = lam('#b8ad90');
      // Houses in loose lanes round the empty rock, each leaning its own way and drowned to its own depth.
      // (Room is left where the village's lodgers lie; see the island in world.js.)
      const stood = Array.from({ length: 8 }, (_, i) => [zone.x + Math.cos(i * 2.4 + .5) * (165 + (i % 3) * 55), zone.y + Math.sin(i * 2.4 + .5) * (165 + (i % 3) * 55)]);
      for (let i = 0, tries = 0; i < 58 && tries < 900; tries++) {
        const a = r() * TAU, far = 150 + Math.sqrt(r()) * 450, x = zone.x + Math.cos(a) * far, z = zone.y + Math.sin(a) * far;
        // Lanes wide enough for a skiff, and a way in from the south.
        if (stood.some(p => Math.hypot(p[0] - x, p[1] - z) < 96) || (Math.abs(x - zone.x) < 92 && z > zone.y + 100)) continue;
        stood.push([x, z]); i++;
        const w = 40 + r() * 34, d = 32 + r() * 20, h = 34 + r() * 26, sunk = h * (.16 + r() * .42), house = new T.Group();
        house.add(box(w, h, d, walls[i % 4], 0, h / 2, 0));
        const rise = 20 + r() * 14, top = roof(w, rise, d, roofs[(i * 3) % 4]); top.position.y = h; house.add(top);
        // The ridge beam, battens down both slopes, a window in the roof that may still be lit.
        house.add(box(w + 12, 3.4, 3.4, ridge, 0, h + rise, 0));
        const lean = Math.atan2(rise, d / 2 + 5), slope = Math.hypot(rise, d / 2 + 5);
        for (let k = 0; k <= 3; k++) for (const side of [-1, 1]) if (r() < .85) {
          const batten = box(1.8, 1.6, slope * .96, wood, -w / 2 + k * w / 3, h + rise / 2 + 1.2, side * (d / 4 + 2.5)); batten.rotation.x = side * lean; house.add(batten);
        }
        { const side = r() < .5 ? -1 : 1, lit = i % 3 === 0;
          house.add(box(13, 11, 9, walls[(i + 2) % 4], w * .16, h + rise * .55, side * d * .26));
          house.add(box(7, 6, 1.4, lit ? new T.MeshBasicMaterial({ color: '#ffc061' }) : dark, w * .16, h + rise * .55, side * (d * .26 + 4.8))); }
        for (let k = 0; k < 3; k++) for (const side of [-1, 1]) if (r() < .8) house.add(box(8, 11, 1, dark, -w * .32 + k * w * .32, h * .68, side * (d / 2 + .4)));
        if (r() < .5) house.add(box(9, 26, 9, walls[(i + 1) % 4], w * .28, h + 18, 0));
        if (r() < .7) for (let k = 0; k < 4; k++) house.add(box(10 + r() * 14, 3, 9 + r() * 10, moss, (r() - .5) * w * .8, h + 4 + r() * 8, (r() - .5) * d * .6, r() * 3));
        house.position.set(x, -sunk, z); house.rotation.set((r() - .5) * .22, r() * TAU, (r() - .5) * .24);
        if (i % 4 === 1) for (let k = 0; k < 7; k++) g.add(box(3, 16 + r() * 10, 3, wood, x - 40 + k * 8 + r() * 3, 2, z + d / 2 + 22 + r() * 6, 0, (r() - .5) * .5));
        // A lamp nobody has put out, in one window in three.
        if (i % 3 === 0) lights.push([x, h * .62 - sunk + 4, z + d * .3, i % 2 ? '#ffb648' : '#ff8a3a', 20]);
        g.add(house); solids.push({ x, y: z, r: Math.max(w, d) * .48 });
      }
      // The bell tower, gone over to one side.
      { const t = new T.Group(); t.add(box(40, 96, 40, walls[1], 0, 48, 0)); for (const sx of [-1, 1]) for (const sz of [-1, 1]) t.add(box(6, 30, 6, wood, sx * 16, 110, sz * 16));
        const cap = new T.Mesh(new T.ConeGeometry(34, 34, 4), roofs[1]); cap.position.y = 142; cap.rotation.y = Math.PI / 4; t.add(cap);
        const bell = new T.Mesh(new T.CylinderGeometry(6, 13, 17, 8), lam('#8a7a38')); bell.position.y = 109; t.add(bell);
        t.position.set(zone.x - 215, -30, zone.y - 120); t.rotation.set(.08, .5, .21); g.add(t); solids.push({ x: zone.x - 215, y: zone.y - 120, r: 28 }); }
      // Broken walks on stilts.
      for (let w = 0; w < 7; w++) {
        const a = w * .9 + r(), far = 170 + r() * 330, x = zone.x + Math.cos(a) * far, z = zone.y + Math.sin(a) * far, run = a + Math.PI / 2;
        for (let k = 0; k < 14; k++) {
          const px = x + Math.cos(run) * k * 9, pz = z + Math.sin(run) * k * 9;
          if (r() < .18) continue;
          g.add(box(7.6, 2.2, 26 + r() * 6, pale, px, 7 + Math.sin(k * .7 + w) * 2 - (r() < .12 ? 7 : 0), pz, -run, (r() - .5) * .14));
          if (k % 3 === 0) for (const side of [-12, 12]) g.add(box(3.4, 34, 3.4, wood, px - Math.sin(run) * side, -6, pz + Math.cos(run) * side));
        }
      }
      // What floats: planks, barrels, the backs of boats, masts with their rags.
      for (let i = 0; i < 110; i++) {
        const a = r() * TAU, far = 100 + r() * 560, x = zone.x + Math.cos(a) * far, z = zone.y + Math.sin(a) * far, pick = r();
        let m;
        if (pick < .5) m = box(16 + r() * 30, 2, 4 + r() * 4, r() < .5 ? wood : pale);
        else if (pick < .72) { m = new T.Mesh(new T.CylinderGeometry(6, 6, 13, 9), wood); m.rotation.z = Math.PI / 2; }
        else if (pick < .86) m = box(10 + r() * 8, 9, 10 + r() * 8, pale);
        else if (pick < .94) { m = new T.Mesh(new T.SphereGeometry(1, 9, 5, 0, TAU, 0, Math.PI / 2), lam(r() < .5 ? '#7a3a28' : '#2e5a60')); m.scale.set(30 + r() * 18, 11, 12 + r() * 4); }
        else { m = new T.Group(); m.add(box(70, 4, 4, wood)); const rag = new T.Mesh(new T.PlaneGeometry(30, 22, 4, 3), cloth); rag.material.side = T.DoubleSide; rag.rotation.x = -Math.PI / 2; rag.position.set(10, 0, 12); m.add(rag); }
        m.position.set(x, .6, z); m.rotation.y = r() * TAU;
        g.add(m); bob.push({ m, y: .6, phase: r() * TAU, tilt: m.rotation.z });
      }
      return { g, solids, bob, lights };
    }
    function cove(zone) {
      const g = new T.Group(), r = rng(202), solids = [], bob = [], lights = [];
      const rock = ['#2e3a36', '#3a443a', '#242e30', '#444a3e'].map(lam), wood = lam('#4a3626'), old = lam('#6a5236'), sail = lam('#8a8064'), moss = lam('#3e5a34');
      sail.side = T.DoubleSide;
      // A ring of broken stacks, open on one side. Those on the near side are kept low, to see over them.
      for (let i = 0; i < 74; i++) {
        const a = i / 74 * TAU + (r() - .5) * .07;
        if (Math.abs(Math.atan2(Math.sin(a - .4), Math.cos(a - .4))) < .55) continue;
        const far = zone.r - 40 + r() * 130, x = zone.x + Math.cos(a) * far, z = zone.y + Math.sin(a) * far;
        const near = clamp(Math.sin(a), 0, 1), wide = 34 + r() * 46, tall = (70 + r() * 170) * (1 - Math.min(1, near * 1.7) * .84);
        const stack = new T.Mesh(new T.CylinderGeometry(wide * (.25 + r() * .4), wide, tall, 5 + Math.floor(r() * 3), 2), rock[i % 4]);
        stack.position.set(x, tall / 2 - 24, z); stack.rotation.set((r() - .5) * .2, r() * TAU, (r() - .5) * .2); stack.castShadow = true; g.add(stack);
        if (r() < .6) { const cap = new T.Mesh(new T.IcosahedronGeometry(wide * .4, 0), moss); cap.position.set(x, tall - 26, z); cap.scale.y = .45; g.add(cap); }
        solids.push({ x, y: z, r: wide * .9 });
      }
      // Great hulls, broken on the rocks and against each other.
      for (let i = 0; i < 9; i++) {
        const a = i * .71 + 1.3, far = 190 + r() * 270, x = zone.x + Math.cos(a) * far, z = zone.y + Math.sin(a) * far, long = 110 + r() * 110, wide = long * .17, ship = new T.Group();
        const shell = new T.Mesh(new T.SphereGeometry(1, 14, 7, 0, TAU, Math.PI / 2, Math.PI / 2), old);
        shell.scale.set(long / 2, wide * 1.5, wide); shell.position.y = wide * 1.1; shell.material.side = T.DoubleSide; ship.add(shell);
        for (let k = 0; k < 9; k++) {
          const t = -.82 + k * .205, half = Math.sqrt(Math.max(0, 1 - t * t)) * wide;
          const rib = new T.Mesh(new T.TorusGeometry(half, 2.2, 5, 10, Math.PI), wood); rib.rotation.set(Math.PI, Math.PI / 2, 0); rib.position.set(t * long / 2, wide * 1.15, 0); ship.add(rib);
          if (r() < .6) for (const side of [-1, 1]) if (r() < .7) ship.add(box(3, 8 + r() * 26, 3, wood, t * long / 2, wide * 1.2 + 8, side * half));
        }
        for (let k = 0; k < 2; k++) if (r() < .8) {
          const mast = box(5, 90 + r() * 70, 5, wood, -long * .18 + k * long * .38, 60, 0, 0, (r() - .5) * .7); ship.add(mast);
          const yard = box(64, 3, 3, wood, mast.position.x, 82, 0, Math.PI / 2 + (r() - .5)); ship.add(yard);
          const rag = new T.Mesh(new T.PlaneGeometry(56, 46, 6, 4), sail), p = rag.geometry.attributes.position;
          for (let v = 0; v < p.count; v++) if (p.getY(v) < -8) p.setY(v, p.getY(v) + r() * 26);
          rag.geometry.computeVertexNormals(); rag.position.set(mast.position.x, 58, 2); rag.rotation.y = yard.rotation.y; ship.add(rag);
        }
        ship.position.set(x, -wide * (.5 + r() * .8), z); ship.rotation.set((r() - .5) * .55, r() * TAU, (r() - .5) * .32);
        g.add(ship); solids.push({ x, y: z, r: wide * 1.2 });
        if (i % 2 === 0) lights.push([x, wide * 1.4, z, '#ff9a3a', 30]);
      }
      // The traders' rock: awnings, stilts and strings of lamps.
      const cx = zone.x + 250, cz = zone.y - 120;
      for (let i = 0; i < 6; i++) {
        const a = i / 6 * TAU, x = cx + Math.cos(a) * 92, z = cz + Math.sin(a) * 92;
        g.add(box(46, 3, 30, old, x, 9, z, -a)); for (const s of [-18, 18]) g.add(box(4, 34, 4, wood, x + Math.cos(a) * s, -6, z + Math.sin(a) * s));
        if (i % 2 === 0) { const tent = new T.Mesh(new T.ConeGeometry(24, 24, 4), lam(['#8a3a2a', '#2e5a5a', '#8a6a2a'][i / 2])); tent.position.set(x, 37, z); g.add(tent); g.add(box(3, 24, 3, wood, x, 20, z)); }
        for (let k = 0; k < 5; k++) { const t = (k + .5) / 5, b = a + t * TAU / 6; lights.push([cx + Math.cos(b) * 92, 30 - Math.sin(t * Math.PI) * 8, cz + Math.sin(b) * 92, k % 2 ? '#ffb648' : '#ff6a3a', 13]); }
      }
      for (let i = 0; i < 60; i++) {
        const a = r() * TAU, far = 90 + r() * 480, m = box(12 + r() * 30, 2, 3 + r() * 4, r() < .5 ? wood : old, zone.x + Math.cos(a) * far, .6, zone.y + Math.sin(a) * far, r() * TAU);
        g.add(m); bob.push({ m, y: .6, phase: r() * TAU, tilt: 0 });
      }
      return { g, solids, bob, lights };
    }

    // ---- the animals' own lights --------------------------------------------------------------------------------
    // Their glowing markings are drawn a second time over the painting, so the murk cannot put them out.
    const shine = new T.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: .8, depthTest: false, depthWrite: false, blending: T.AdditiveBlending, fog: false, toneMapped: false, side: T.DoubleSide });
    const ghosts = new Set();
    function adopt(model) {
      const own = model.group.children[1];
      if (!own) return model;
      const ghost = new T.Mesh(own.geometry, shine);
      ghost.matrixAutoUpdate = false; ghost.frustumCulled = false; ghost.visible = false;
      glowScene.add(ghost);
      const pair = { ghost, own, group: model.group }, drop = model.dispose.bind(model);
      ghosts.add(pair);
      model.dispose = () => { glowScene.remove(ghost); ghosts.delete(pair); drop(); };
      return model;
    }

    // ---- per frame ------------------------------------------------------------------------------------------------
    let card = null, shown = '', wakeAt = 0, wakeNext = 0, jumpIn = 3, jumped = false;
    const wake = shared.uWake.value, leaps = [];
    function announce(realm) {
      const id = realm && realm.k > .55 ? realm.id : '';
      if (id === shown) return;
      shown = id;
      if (!id) return;
      if (!card) {
        card = document.createElement('div'); card.id = 'realm-card';
        card.style.cssText = 'position:fixed;left:50%;top:19%;transform:translateX(-50%);z-index:6;pointer-events:none;color:#f4f1e4;font:400 30px/1 "Palatino Linotype",serif;letter-spacing:.42em;text-transform:uppercase;text-shadow:0 2px 18px #000;opacity:0;transition:opacity 1.8s;white-space:nowrap';
        document.body.append(card);
      }
      card.textContent = realm.name; card.style.opacity = '1';
      clearTimeout(card.timer); card.timer = setTimeout(() => { card.style.opacity = '0'; }, 4200);
    }
    // What the place does to the hour and the air. `k` eases in from its far edge.
    function mood(state) {
      const realm = state.realm;
      if (!realm) return null;
      const k = realm.k * realm.k * (3 - 2 * realm.k);
      if (realm.id === 'night') return { id: 'night', k, night: clamp(k * 1.5, 0, 1), abyss: clamp((k - .15) / .8, 0, 1), sunOff: clamp(k * 1.3, 0, 1), fog: [.03, .05, .09], fogAmt: 0 };
      if (realm.id === 'cove') return { id: 'cove', k, night: k * .78, abyss: k * .34, sunOff: k * .75, fog: [.07, .15, .13], fogAmt: k * .46 };
      return { id: 'village', k, night: k * .56, abyss: k * .08, sunOff: k * .6, fog: [.10, .19, .18], fogAmt: k * .55 };
    }

    function update(dt, { state, world, time, camera, height, dim }) {
      const b = state.boat, zones = world.realms || [], m = mood(state);
      // For looking at a place without sailing to it: `?verify&realm=village|cove|night` starts the boat at its edge.
      if (!jumped) {
        jumped = true;
        const query = new URLSearchParams(globalThis.location?.search || ''), want = query.has('verify') && zones.find(z => z.id === query.get('realm'));
        if (want) Object.assign(b, { x: want.x, y: want.y + (want.id === 'night' ? 1000 : 330), angle: -Math.PI / 2, vx: 0, vy: 0 });
      }
      shared.uTime.value = time;
      shared.uScale.value = height / (2 * Math.tan(camera.fov * Math.PI / 360));
      shared.uCentre.value.set(b.x, b.y); shared.uBoat.value.set(b.x, b.y);
      const night = m && m.id === 'night' ? m.abyss : 0;
      shared.uNight.value = night;
      announce(state.realm);
      // Scenery is made when a place comes near and kept after.
      for (const zone of zones) {
        if (zone.id === 'night') continue;
        const near = Math.hypot(zone.x - b.x, zone.y - b.y) < zone.r + 1400;
        let set = built.get(zone.id);
        if (near && !set) {
          set = (zone.id === 'village' ? village : cove)(zone);
          scene.add(set.g); built.set(zone.id, set);
        }
        if (!set) continue;
        if (set.g.visible !== near || !set.told) { set.g.visible = near; set.told = true; world.setSolids?.('realm-' + zone.id, near ? set.solids : null); }
        if (near) for (const f of set.bob) { f.m.position.y = f.y + Math.sin(time * 1.3 + f.phase) * 1.7; f.m.rotation.x = Math.sin(time * .9 + f.phase) * .09; }
      }
      const hc = Math.cos(b.angle), hs = Math.sin(b.angle);
      hull.bow.value.set(b.x + hc * 34, b.y + hs * 34); hull.stern.value.set(b.x - hc * 40, b.y - hs * 40);
      moon.visible = night > .02;
      moon.position.set(b.x - 185, .4, b.y + 30);
      moon.material.uniforms.uAmount.value = night * (1 - (state.gaze ? clamp(state.gaze.open ?? 1, 0, 1) : 0));
      // The eye. While it is open everything else is hushed.
      const gaze = state.gaze, open = gaze ? clamp(gaze.open ?? 1, 0, 1) : 0;
      shared.uHush.value = 1 - open * .93;
      iris.visible = pupil.visible = open > .01;
      if (gaze && open > .01) {
        const s = (gaze.size || 420) * .66, lid = clamp(open * 1.15, .02, 1), breathe = 1 + Math.sin(time * .9) * .025;
        // It lies a little off to one side, so the skiff rides over the rim of the pupil and both are seen.
        const ex = gaze.x - s * .2, ez = gaze.y + s * .13;
        iris.position.set(ex, -8, ez); iris.scale.set(s * breathe, 1, s * .76 * lid * breathe);
        iris.material.uniforms.uAmount.value = clamp(open * 1.4, 0, 1) * (.52 + Math.sin(time * .9) * .05);
        const toBoat = Math.max(1, Math.hypot(b.x - ex, b.y - ez));
        pupil.position.set(ex + (b.x - ex) / toBoat * s * .07, -8, ez + (b.y - ez) / toBoat * s * .06);
        pupil.scale.set(s * .56 * (1 - open * .15), 1, s * .56 * lid); pupil.material.uniforms.uAmount.value = clamp(open * 1.4, 0, 1);
      }
      // What the hull stirs: a new mark every eighth of a second while it moves, each burning out over some seconds.
      const speed = Math.hypot(b.vx || 0, b.vy || 0);
      for (const w of wake) w.z = Math.max(0, w.z - dt * .16);
      wakeAt += dt;
      if (wakeAt > .42) { wakeAt = 0; wake[wakeNext].set(b.x - Math.cos(b.angle) * 30, b.y - Math.sin(b.angle) * 30, clamp(.25 + speed / 130, 0, 1)); wakeNext = (wakeNext + 1) % wake.length; }
      // Under the hull, the glow comes before the animal: a soft stain of its colour, then two points that might be eyes.
      let n = 0;
      if (m) for (const e of [...state.creatures, ...state.schools]) {
        if (n > beasts.n - 4) break;
        if (!e.lurk && m.id !== 'night') continue;
        const d = Math.hypot(e.x - b.x, e.y - b.y);
        if (d > 760 || e.worm) continue;
        const colour = globalThis.HushOdd?.glow?.[e.species] || globalThis.HushWorld?.species?.[e.species]?.palette?.[3] || '#6adcff';
        const size = e.size || 90, up = clamp(e.shown ?? 0, 0, 1), far = clamp((760 - d) / 260, 0, 1), pulse = .72 + .28 * Math.sin(time * 1.4 + (e.phase || 0) * 9);
        const c = Math.cos(e.angle || 0), s = Math.sin(e.angle || 0), a = far * pulse * (.3 + m.k * .7);
        beasts.set(n++, e.x, -14, e.y, colour, size * 1.7, a * (.62 - up * .3));
        beasts.set(n++, e.x - c * size * .2, -12, e.y - s * size * .2, colour, size * .7, a * (.55 - up * .28));
        for (const side of [-1, 1]) beasts.set(n++, e.x + c * size * .36 - s * size * .09 * side, -8, e.y + s * size * .36 + c * size * .09 * side, colour, 10 + size * .045, a * (up > .7 ? .5 : .95));
      }
      beasts.flush(n);
      // Lamps of the cove, and the boat's own lantern in the dark.
      let l = 0;
      for (const set of built.values()) if (set.g.visible) for (const [x, y, z, colour, s] of set.lights) if (l < lamps.n - 2) lamps.set(l++, x, y, z, colour, s * (1 + Math.sin(time * 5 + x) * .08), .9);
      if (night > .05) { lamps.set(l++, b.x + Math.cos(b.angle) * 34, 22, b.y + Math.sin(b.angle) * 34, '#ffb65a', 26, night * .85); }
      lamps.flush(l);
      // Now and then something longer than the boat by far slides under it, lit by what it disturbs.
      let v = 0;
      if (night > .6 && !(state.gaze?.open > .05)) {
        if (!swim && (swimIn -= dt) <= 0) {
          const heading = Math.random() * TAU, c = Math.cos(heading), s = Math.sin(heading), aside = (Math.random() - .5) * 120;
          swim = { x: b.x - c * 560 - s * aside, z: b.y - s * 560 + c * aside, c, s, t: 0, long: 300 + Math.random() * 130 };
        }
        if (swim) {
          swim.t += dt;
          const gone = swim.t * 62, cx = swim.x + swim.c * gone, cz = swim.z + swim.s * gone, L = swim.long;
          if (gone > 1150) { swim = null; swimIn = 14 + Math.random() * 22; }
          else for (const [u, across, a] of flesh) {
            const bend = Math.sin(swim.t * 1.5 - (.5 - u) * 5) * .05 * Math.pow(.6 - u, 2) * L * 2;
            const x = cx + swim.c * u * L - swim.s * (across * L + bend), z = cz + swim.s * u * L + swim.c * (across * L + bend);
            if (Math.hypot(x - b.x, z - b.y) < 36) continue;
            whale.set(v++, x, -30, z, a > 2 ? '#e8ffff' : a > .6 ? '#2fe6e0' : '#2a78ff', a > 2 ? 16 : 5 + (v % 7), Math.min(1, a) * .62 * night * (.75 + .25 * Math.sin(swim.t * 3 + v)));
          }
        }
      } else swim = null;
      whale.flush(v);

      // Fish that leave the black water in a streak of their own light.
      let f = 0;
      if (night > .5 && open < .1) {
        jumpIn -= dt;
        if (jumpIn <= 0 && leaps.length < 4) {
          jumpIn = 1.5 + Math.random() * 5;
          const a = Math.random() * TAU, far = 90 + Math.random() * 280, heading = Math.random() * TAU;
          leaps.push({ x: b.x + Math.cos(a) * far, z: b.y + Math.sin(a) * far, vx: Math.cos(heading) * (60 + Math.random() * 60), vz: Math.sin(heading) * (60 + Math.random() * 60), t: 0, life: .9 + Math.random() * .7, high: 26 + Math.random() * 46 });
        }
      }
      for (let i = leaps.length - 1; i >= 0; i--) {
        const p = leaps[i]; p.t += dt;
        if (p.t > p.life + .7) { leaps.splice(i, 1); continue; }
        for (let k = 0; k < 46 && f < fliers.n; k++) {
          const t = p.t - k * .014;
          if (t < 0 || t > p.life) continue;
          const u = t / p.life;
          fliers.set(f++, p.x + p.vx * t, 4 * p.high * u * (1 - u), p.z + p.vz * t, k < 6 ? '#c8fff4' : '#1fd8d0', 13 - k * .22, (1 - k / 46) * .8);
        }
      }
      fliers.flush(f);
      return m;
    }

    // Over the finished picture.
    function glow(renderer, camera) {
      let lent = false;
      for (const g of ghosts) {
        g.ghost.visible = Boolean(g.group.parent) && g.group.visible;
        if (g.ghost.visible) { g.ghost.matrix.copy(g.own.matrixWorld); g.ghost.matrixWorldNeedsUpdate = true; lent = true; }
      }
      shine.opacity = .8 * shared.uHush.value;
      const on = lent || shared.uNight.value > .01 || beasts.points.geometry.drawRange.count > 0 || lamps.points.geometry.drawRange.count > 0 || iris.visible;
      if (!on) return;
      stars.points.visible = algae.points.visible = blooms.points.visible = shared.uNight.value > .01;
      const was = renderer.autoClear;
      renderer.autoClear = false;
      renderer.render(glowScene, camera);
      renderer.autoClear = was;
    }

    return { update, glow, mood, adopt };
  }

  return { create };
})();
