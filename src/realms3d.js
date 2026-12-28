// The three strange places (world.realms): the Sunken Village, Wreckers' Cove and the Unlit Sea. Their scenery, what they
// do to the light (`mood`), and a layer of small lights drawn over the finished painting (`glow`), so that they still
// shine when everything else has gone dark: waking algae, the glow of things under the hull,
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
              a *= uNight*woke*(.7 + .5*twinkle) * smoothstep(20., 44., distance(p.xz, uBoat));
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

    // Living light stirred up by the hull, and nothing where the water is still.
    const algae = cloud(1200, { box: 700, algae: true });
    {
      const r = rng(23);
      for (let i = 0; i < algae.n; i++) algae.set(i, r() * 700, -6, r() * 700, r() < .7 ? '#2f8cff' : '#35d8c8', 2 + r() * 4, .2 + r() * .4);
      algae.flush();
    }
    const beasts = cloud(420, { dynamic: true });
    const lamps = cloud(420, { dynamic: true });

    // What swims below: a few real bodies, far down in the water itself (deep3d.js).
    const hull = { bow: { value: new T.Vector2() }, stern: { value: new T.Vector2() } };
    const deep = globalThis.HushDeep?.create(T, { scene, aquatic, cloud, shared, hull, bedAt: kit.bedAt });

    // ---- the great eye --------------------------------------------------------------------------------------------
    // It is a sculpted thing in the world (dread3d). Here it is only shown through the dark, lit by its own iris.
    let gazer = null;
    function adoptEye(model) {
      const meshes = model.group.children.filter(o => o.isMesh);
      if (meshes.length < 3) return;
      const uniforms = { uAmount: { value: 0 }, uBall: { value: new T.Vector3() }, uLamp: { value: new T.Vector3() }, uSize: { value: 300 }, uBow: hull.bow, uStern: hull.stern, uTime: shared.uTime };
      const stone = iris => new T.ShaderMaterial({ transparent: true, depthTest: true, depthWrite: true, side: T.DoubleSide, vertexColors: true,
        uniforms: { ...uniforms, uIris: { value: iris } },
        vertexShader: 'varying vec3 vC; varying vec3 vW; void main(){ vC = color; vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }',
        fragmentShader: `uniform float uAmount, uSize, uIris, uTime; uniform vec3 uLamp, uBall; uniform vec2 uBow, uStern; varying vec3 vC, vW;
          void main(){
            vec3 n = normalize(cross(dFdx(vW), dFdy(vW))), eye = normalize(cameraPosition - vW);
            if (dot(n, eye) < 0.) n = -n;
            vec3 to = uLamp - vW; float far = length(to);
            float lamp = max(0., dot(n, to/far))*.7 + .3, fall = exp(-far*far/(uSize*uSize*.11));
            float up = max(0., dot(n, normalize(vec3(-.35, 1., -.25)))), rim = pow(1. - abs(dot(n, eye)), 2.);
            vec3 c = vC*(vec3(.05,.09,.17)*(.25 + up*1.6) + vec3(.85,.52,.14)*lamp*fall*.55) + vec3(.02,.11,.2)*rim*.22 + vec3(.002,.008,.018);
            float lit = uIris * smoothstep(.09, .26, max(vC.r, vC.g) - vC.b) * (1. - smoothstep(uSize*.2, uSize*.26, length(vW.xz - uLamp.xz)));
            // a wet ball, not a disc: bright where it faces up, falling away round its curve, with a fine grain of fibres
            vec3 ball = normalize(vW - uBall); vec2 q = vW.xz - uLamp.xz; float out1 = length(q)/(uSize*.21), turn = atan(q.y, q.x);
            float grain = .78 + .22*sin(turn*67. + sin(turn*13.)*3. + out1*9.), round1 = pow(max(0., dot(ball, eye)), 9.);
            vec3 wet = vec3(.75,.85,1.)*pow(max(0., dot(reflect(-eye, ball), normalize(vec3(-.3,1.,-.35)))), 60.)*.5;
            c = mix(c, vC*grain*mix(.16, 1.05, round1)*(1. - smoothstep(.55, 1.05, out1)*.6) + wet, lit);
            vec2 at = cameraPosition.xz + (vW.xz - cameraPosition.xz) * cameraPosition.y / max(1., cameraPosition.y - vW.y);
            vec2 ab = uBow - uStern; float t = clamp(dot(at - uStern, ab)/max(1., dot(ab,ab)), 0., 1.);
            // Only the iris shines up through the water; the socket stays down there with the rest of it.
            if (lit < .05) discard;
            gl_FragColor = vec4(c, uAmount*lit*.5*smoothstep(18., 46., distance(at, uStern + ab*t)));
            #include <colorspace_fragment>
          }` });
      const shine2 = meshes[2].material.clone(); shine2.transparent = true; shine2.opacity = .35;
      const ghosts = [stone(0), stone(1), shine2].map((material, i) => {
        if (i !== 1) material.visible = false;
        const g = new T.Mesh(meshes[i].geometry, material);
        g.matrixAutoUpdate = false; g.frustumCulled = false; g.visible = false; g.renderOrder = i === 2 ? -.5 : -1; glowScene.add(g); return g;
      });
      gazer = { model, meshes, ghosts, uniforms };
    }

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
    // Frog Village: a canal of green-lit water between timber stilt houses with steep shingle roofs, the master's shrine
    // at its head (stone frogs sitting round it, water falling off the rock behind), a pavilion where a frog band
    // plays under a great paper lantern, and a shop stacked with glowing jars.
    function frogVillage(zone) {
      const g = new T.Group(), r = rng(303), solids = [], bob = [], lights = [], folk = [];
      const X = zone.x, Z = zone.y;
      const wood = lam('#5a3c28'), beam = lam('#3a261a'), deck = lam('#7a5636'), plank = lam('#8c6840'),
        walls = ['#a88a5c', '#94764c', '#8a8a66'].map(lam), shingles = ['#3c4a44', '#4a3c34', '#34464c', '#54402c'].map(c => lam(c)), shingles2 = ['#4e5e54', '#5e4c40', '#455a60', '#68503a'].map(c => lam(c)),
        leaf = ['#2c5c38', '#376c3c', '#25503c'].map(lam), trunk = lam('#3a3026'), moss = lam('#4c7c34'), stone = lam('#c4ccb8'), stone2 = lam('#a8b4a2'), rock = ['#5a5244', '#6a5e4a', '#4a463c'].map(lam),
        red = lam('#a8321e'), cream = lam('#e8d8b0'), cloth = ['#8a2c2c', '#2c5c6c', '#8c6c24'].map(lam);
      const flat = c => new T.MeshBasicMaterial({ color: c });
      const roofs = [];   // where something heavy and springy can stand
      const warm = flat('#ffb050'), hot = flat('#ffd890'), coral = flat('#ff7038'), dim = flat('#140e0a'), water = flat('#e8fbf0');
      const add = (geo, mat, x = 0, y = 0, z = 0, parent = g) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; parent.add(m); return m; };
      const bx = (w, h, d, mat, x, y, z, parent) => add(new T.BoxGeometry(w, h, d), mat, x, y, z, parent);
      const cyl = (a, b, h, n, mat, x, y, z, parent) => add(new T.CylinderGeometry(a, b, h, n), mat, x, y, z, parent);
      const ball = (rad, mat, x, y, z, parent, sx = 1, sy = 1, sz = 1) => { const m = add(new T.SphereGeometry(rad, 14, 10), mat, x, y, z, parent); m.scale.set(sx, sy, sz); return m; };
      // a lamp that can be seen: a paper body and a halo over the painting
      const lantern = (x, y, z, parent, wx, wy, wz, size = 1, mat = warm) => {
        ball(4.2 * size, mat, x, y, z, parent, 1, 1.25, 1);
        cyl(2.2 * size, 2.2 * size, 1.6 * size, 8, beam, x, y + 5.6 * size, z, parent);
        lights.push([wx, wy, wz, mat === coral ? '#ff6a30' : '#ffac48', 17 * size]);
      };

      // A house on stilts. Its front (+x) looks onto the water.
      function house(x, z, w, d, i, face) {
        const h = new T.Group(); h.position.set(x, 0, z); h.rotation.y = face; g.add(h);
        const at = (lx, lz) => [x + Math.cos(face) * lx + Math.sin(face) * lz, z - Math.sin(face) * lx + Math.cos(face) * lz];
        for (const sx of [-1, 0, 1]) for (const sz of [-1, 1]) cyl(2.6, 3, 44, 7, beam, sx * d * .48, -4, sz * w * .46, h);
        bx(d + 22, 3.4, w + 10, deck, 9, 19, 0, h);
        for (let k = -3; k <= 3; k++) bx(1, .8, w + 10, beam, 9 + k * (d + 20) / 7, 21, 0, h);
        const tall = 24 + (i % 3) * 5;
        bx(d, tall, w, walls[i % 3], -2, 20 + tall / 2, 0, h);
        // the dark timber frame
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) bx(3, tall + 2, 3, beam, -2 + sx * d / 2, 20 + tall / 2, sz * w / 2, h);
        for (const y of [21.5, 20 + tall * .55, 20 + tall]) { bx(d + 2.4, 2, w + 2.4, beam, -2, y, 0, h); }
        for (const sz of [-1, 1]) for (const s of [-1, 1]) { const brace = bx(1.6, tall * .62, 1.6, beam, -2 + s * d * .24, 20 + tall * .3, sz * (w / 2 + .6), h); brace.rotation.z = s * .7; }
        // doorway and windows, lit from inside
        const fx = d / 2 - 1.2;
        bx(1.6, 17, 11, warm, fx, 29, -w * .12, h); bx(2.4, 19, 2, beam, fx, 30, -w * .12 - 6, h); bx(2.4, 19, 2, beam, fx, 30, -w * .12 + 6, h); bx(2.4, 2.4, 15, beam, fx, 39, -w * .12, h);
        bx(1.6, 10, 12, hot, fx, 34, w * .27, h); bx(2.4, 10, 1.2, beam, fx, 34, w * .27, h); bx(2.4, 1.2, 12, beam, fx, 34, w * .27, h);
        for (const sz of [-1, 1]) if (r() < .75) { bx(10, 9, 1.4, warm, -d * .15, 33, sz * (w / 2 + .4), h); bx(1.2, 9, 2, beam, -d * .15, 33, sz * (w / 2 + .4), h); }
        // the steep roof, two slopes of overlapping shingle courses, and gables
        const base = 20 + tall, rise = 26 + (i % 4) * 5, half = w / 2 + 12, slope = Math.hypot(half, rise), lean = Math.atan2(rise, half), long = d + 16;
        for (const side of [-1, 1]) for (let k = 0; k < 6; k++) {
          const t = (k + .5) / 6, course = bx(long + (k % 2) * 3, 2.6, slope / 6 + 3, (k % 2 ? shingles : shingles2)[i % 4], -2 + (r() - .5) * 2, base + rise * (1 - t) + 1.6, side * half * t, h);
          course.rotation.x = side * (lean - .09);
        }
        const gable = new T.Shape(); gable.moveTo(-w / 2, 0); gable.lineTo(0, rise * w / 2 / half + 3); gable.lineTo(w / 2, 0); gable.lineTo(-w / 2, 0);
        for (const sx of [-1, 1]) add(new T.ShapeGeometry(gable).rotateY(Math.PI / 2 * sx), walls[(i + 1) % 3], -2 + sx * d / 2, base, 0, h);
        ball(3.2, warm, d / 2 - 1.4, base + rise * .34, 0, h, .35, 1, 1);
        roofs.push({ x, y: z, z: base + rise + 3 });
        // crossed gable boards and an up-swept ridge
        for (const sx of [-1, 1]) for (const side of [-1, 1]) { const b = bx(2.6, 2.6, slope + 10, beam, -2 + sx * long / 2, base + rise / 2 + 3, side * half / 2, h); b.rotation.x = side * lean; }
        bx(long + 6, 3.4, 3.4, beam, -2, base + rise + 2.4, 0, h);
        for (const sx of [-1, 1]) { const tip = bx(14, 2.6, 2.6, beam, -2 + sx * (long / 2 + 7), base + rise + 6, 0, h); tip.rotation.z = sx * .55; }
        for (let k = 0; k < 4; k++) ball(3 + r() * 4, moss, (r() - .5) * d, base + rise * (.25 + r() * .5), (r() < .5 ? -1 : 1) * half * (.3 + r() * .5), h, 1.4, .45, 1);
        // porch rail and hanging lanterns
        for (let k = 0; k <= 4; k++) bx(1.8, 9, 1.8, wood, d / 2 + 18, 25, -w / 2 - 4 + k * (w + 8) / 4, h);
        bx(2, 1.8, w + 9, wood, d / 2 + 18, 29.5, 0, h);
        for (const sz of i % 2 ? [-1] : [-1, 1]) { const [wx, wz] = at(d / 2 + 14, sz * w * .44); lantern(d / 2 + 14, 40, sz * w * .44, h, wx, 40, wz, 1, i % 3 ? warm : coral); }
        solids.push({ x, y: z, r: Math.max(w, d) * .55 });
      }
      // The two banks of the canal, then more roofs stepping back behind them.
      let n = 0;
      for (const side of [-1, 1]) {
        for (const dz of [-150, -40, 80, 350]) house(X + side * (166 + r() * 16), Z + dz + (r() - .5) * 20, 52 + r() * 14, 40 + r() * 10, n++, side < 0 ? (r() - .5) * .3 : Math.PI + (r() - .5) * .3);
        for (const dz of [-230, -80, 60, 220, 420]) house(X + side * (284 + r() * 60), Z + dz + (r() - .5) * 40, 44 + r() * 16, 36 + r() * 10, n++, (side < 0 ? 0 : Math.PI) + (r() - .5) * .8);
      }
      for (const dx of [-260, 260]) house(X + dx, Z - 350, 60, 44, n++, -Math.PI / 2 + (r() - .5) * .3);

      // Plank walks along both banks, on posts, with lamp posts at the water's edge.
      for (const side of [-1, 1]) for (let dz = -190; dz <= 400; dz += 13) {
        if (dz > 140 && dz < 310) continue;
        const px = X + side * (112 + Math.sin(dz * .02) * 8), pz = Z + dz;
        bx(30, 2.2, 11.4, r() < .5 ? deck : plank, px, 7 + r() * 1.2, pz).rotation.y = (r() - .5) * .08;
        if (Math.round(dz / 13) % 3 === 0) for (const s of [-13, 13]) cyl(2, 2.4, 30, 6, beam, px + s, -6, pz);
        if (Math.round(dz / 13) % 9 === 0) { cyl(1.6, 2, 34, 6, beam, px - side * 16, 20, pz); bx(9, 1.6, 1.6, beam, px - side * 20, 37, pz); lantern(px - side * 23, 31, pz, g, px - side * 23, 31, pz, .85); }
      }

      // Moored punts with their awnings.
      for (const [dx, dz, turn, k] of [[-84, -70, .2, 0], [88, 40, -.15, 1], [-82, 330, .4, 2], [86, 390, -.3, 0]]) {
        const boat = new T.Group(); boat.position.set(X + dx, 0, Z + dz); boat.rotation.y = turn; g.add(boat);
        const hull = new T.Mesh(new T.SphereGeometry(1, 14, 7, 0, TAU, Math.PI / 2, Math.PI / 2), plank); hull.scale.set(15, 10, 36); hull.position.y = 7; hull.material.side = T.DoubleSide; boat.add(hull);
        add(new T.TorusGeometry(1, .07, 5, 22), beam, 0, 7, 0, boat).rotation.x = Math.PI / 2; boat.children.at(-1).scale.set(15, 36, 14);
        for (const s of [-1, 1]) for (const t of [-1, 1]) cyl(1, 1, 18, 5, beam, s * 10, 14, t * 11, boat);
        add(new T.CylinderGeometry(13, 13, 30, 12, 1, true, -Math.PI / 2, Math.PI), cloth[k], 0, 20, 0, boat).rotation.x = -Math.PI / 2;
        solids.push({ x: X + dx, y: Z + dz, r: 17 });
        bob.push({ m: boat, y: 0, phase: r() * TAU, tilt: 0, flat: true });
      }

      // ---- the shrine: the master on his rock under an umbrella, stone frogs sitting round him, the falls behind ----
      function statue(x, z, s, face, mat) {
        const f = new T.Group(); f.position.set(x, 4, z); f.rotation.y = face; f.scale.setScalar(s); g.add(f);
        cyl(14, 17, 8, 10, stone2, 0, 0, 0, f);
        ball(11, mat, -1, 12, 0, f, 1, 1.05, 1.1); ball(10, mat, 3, 25, 0, f, 1.05, .76, 1.2);
        for (const side of [-1, 1]) {
          ball(4.4, mat, 7, 32, side * 6.4, f); bx(1, .9, 4.6, beam, 11.3, 32.2, side * 6.4, f);
          ball(6, mat, -3, 8, side * 11, f, 1.5, .9, .8); ball(3, mat, 8, 6, side * 10, f, 1.6, .5, 1);
          const arm = cyl(2.2, 2.6, 13, 7, mat, 9, 16, side * 5, f); arm.rotation.set(side * .55, 0, .25);
        }
        ball(3, mat, 12, 18, 0, f, 1, 1.4, 1);
        bx(.8, .8, 17, beam, 12.4, 24, 0, f);
        for (let k = 0; k < 4; k++) ball(2 + r() * 2.5, moss, (r() - .6) * 12, 32 + r() * 3, (r() - .5) * 16, f, 1.3, .4, 1.1);
      }
      for (let i = 0; i < 17; i++) {
        const a = -Math.PI / 2 + (i - 8) * .33;   // an open mouth to the south
        const x = X + Math.cos(a) * 118, z = Z + Math.sin(a) * 108;
        statue(x, z, 1.3 + (i % 3) * .16 + (Math.abs(i - 8) < 3 ? .45 : 0), Math.atan2(z - Z, X - x), i % 2 ? stone : stone2);
        solids.push({ x, y: z, r: 14 });
      }
      {
        const s = new T.Group(); s.position.set(X, 22, Z); s.rotation.y = -Math.PI / 2; g.add(s);
        ball(30, stone, 0, 24, 0, s, 1, .95, 1.15); ball(27, stone, 8, 58, 0, s, 1.05, .78, 1.28);
        for (const side of [-1, 1]) {
          ball(11, stone, 20, 79, side * 17, s); bx(2, 2, 12, beam, 31, 79, side * 17, s);
          ball(16, stone, -4, 12, side * 32, s, 1.4, .8, .8); ball(8, stone, 30, 4, side * 15, s, 1.5, .6, 1.2); ball(7, stone, 25, 26, side * 24, s, .8, 2.2, .8);
        }
        bx(2, 2, 40, beam, 36, 52, 0, s);
        add(new T.TorusGeometry(31, 3.6, 6, 28), red, 0, 26, 0, s).rotation.x = Math.PI / 2;
        for (let k = 0; k < 10; k++) ball(5 + r() * 6, moss, (r() - .6) * 32, 72 + r() * 10, (r() - .5) * 36, s, 1, .45, 1);
        // the umbrella over him
        cyl(2, 2.4, 150, 8, beam, -44, 76, 0, s);
        const top = add(new T.ConeGeometry(46, 20, 18, 1, true), lam('#8c3424'), -40, 152, 0, s); top.material.side = T.DoubleSide;
        for (let k = 0; k < 9; k++) { const a = k / 9 * TAU, x = -40 + Math.cos(a) * 45, z = Math.sin(a) * 45; ball(2.6, coral, x, 138, z, s, 1, 1.3, 1); }
      }
      // The rock wall behind, its cave mouth and the water coming off it into a round basin.
      for (let i = 0; i < 19; i++) {
        const t = (i - 9) / 9, x = X + t * 230, z = Z - 210 - (1 - t * t) * 40 + r() * 16, tall = 90 + r() * 80 - Math.abs(t) * 30;
        cyl(16 + r() * 12, 30 + r() * 10, tall, 6, rock[i % 3], x, tall / 2 - 20, z).rotation.y = r() * TAU;
        ball(18 + r() * 8, moss, x, tall - 16, z, g, 1.2, .45, 1.1);
        solids.push({ x, y: z, r: 24 });
      }
      bx(50, 70, 8, dim, X, 44, Z - 212);
      for (let k = 0; k < 7; k++) { const fall = bx(5 + r() * 4, 96 + r() * 14, 2, water, X - 21 + k * 7, 42, Z - 205 + r() * 3); fall.castShadow = false; }
      for (let k = 0; k < 3; k++) add(new T.TorusGeometry(14 + k * 12, 1.2, 4, 32), water, X, 1.2, Z - 178).rotation.x = Math.PI / 2;
      add(new T.TorusGeometry(48, 5, 7, 30), stone2, X, 2, Z - 178).rotation.x = Math.PI / 2;
      for (let k = 0; k < 9; k++) lights.push([X - 24 + k * 6, 6 + r() * 30, Z - 200, '#9ef0e0', 12]);

      // ---- a frog that only sits and does its thing ----------------------------------------------------------------
      function player(breed, x, y, z, face, size, seed) {
        if (!globalThis.HushFrogs) return;
        const model = globalThis.HushFrogs.build(T, { seed, size, breed });
        const frog = { x, y: z, z: y - 2, mood: 'ride', t: 1, dur: 1, heading: face, face, from: [x, z], hp: 2, maxHp: 2, pal: 1 };
        g.add(model.group); folk.push({ model, frog });
      }

      // ---- the pavilion: a band under a great paper lantern --------------------------------------------------------
      {
        const px = X - 124, pz = Z + 224;
        bx(96, 4, 78, deck, px, 9, pz);
        for (let k = -5; k <= 5; k++) bx(1.2, .8, 78, beam, px + k * 8.6, 11.4, pz);
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) cyl(2.6, 3, 40, 7, beam, px + sx * 44, -8, pz + sz * 35);
        for (const sx of [-1, 1]) cyl(3, 3.4, 74, 8, red, px + sx * 44, 46, pz - 35);
        bx(108, 5, 6, beam, px, 84, pz - 35);
        for (let k = 0; k < 4; k++) { const c = bx(128 - k * 14, 3, 14, (k % 2 ? shingles : shingles2)[1], px, 88 + k * 6, pz - 26 - k * 7); c.rotation.x = .55; }
        for (let k = 0; k < 9; k++) bx(3.4, 9 + (k % 3) * 4, 1, k % 2 ? red : cream, px - 40 + k * 10, 76, pz - 34);
        // the great lantern and its blossom
        cyl(.8, .8, 16, 5, beam, px, 74, pz - 30);
        ball(17, hot, px, 54, pz - 30, g, 1, 1.12, 1); for (const y of [36, 72]) cyl(8, 8, 3.4, 12, beam, px, y, pz - 30);
        for (let k = 0; k < 14; k++) { const a = r() * TAU, b = r() * 1.2; ball(2.6 + r() * 2, coral, px + Math.cos(a) * Math.cos(b) * 17, 56 + Math.sin(b) * 17, pz - 30 + Math.sin(a) * Math.cos(b) * 17, g, 1, .7, 1); }
        lights.push([px, 54, pz - 30, '#ffa040', 40, .7], [px, 30, pz, '#ff8a38', 24, .5]);
        // the band: a lute, a long-necked fiddle, two drums
        const band = [['teamaster', 0, -8, Math.PI / 2, 'lute'], ['sensei', -30, 0, .9, 'fiddle'], ['dumpling', 30, 0, 2.2, 'drum'], ['ironbelly', -20, 24, -.2, 'drum'], ['archer', 24, 22, 3.3, 'lute']];
        band.forEach(([breed, dx, dz, face, tool], i) => {
          player(breed, px + dx, 11, pz + dz, face, 30, 40 + i);
          const fx = Math.cos(face), fz = Math.sin(face), t = new T.Group(); t.position.set(px + dx + fx * 13, 21, pz + dz + fz * 13); t.rotation.y = -face; g.add(t);
          if (tool === 'drum') { cyl(6.5, 6.5, 8, 14, red, 0, -5, 0, t); cyl(6, 6, .8, 14, cream, 0, -.6, 0, t); }
          else { const body = cyl(tool === 'lute' ? 6 : 3.6, tool === 'lute' ? 6 : 3.6, 3, 16, tool === 'lute' ? cream : plank, 0, 0, 0, t); body.rotation.z = Math.PI / 2; const neck = bx(1.4, 1.4, 18, beam, 0, 6, 9, t); neck.rotation.x = -.62; }
        });
        solids.push({ x: px, y: pz, r: 52 });
      }

      // ---- the jar shop ---------------------------------------------------------------------------------------------
      {
        const px = X + 122, pz = Z + 222;
        bx(84, 4, 64, deck, px, 8, pz);
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) cyl(2.6, 3, 36, 7, beam, px + sx * 38, -8, pz + sz * 28);
        for (const sx of [-1, 1]) cyl(2.4, 2.8, 58, 7, beam, px + sx * 36, 38, pz - 24);
        bx(84, 30, 3, lam('#24363a'), px, 36, pz - 30);
        for (const y of [30, 45]) bx(78, 2, 9, wood, px, y, pz - 26);
        for (let k = 0; k < 5; k++) { const c = bx(96, 2.6, 9, (k % 2 ? shingles : shingles2)[0], px, 74 - k * 1.6, pz - 30 + k * 8); c.rotation.x = .2; }
        bx(86, 14, 12, wood, px, 17, pz + 18); bx(92, 3, 16, plank, px, 25, pz + 18);
        const inside = ['#8cf080', '#ffc848', '#ff7a40', '#70e0d8', '#ffdc70'];
        const jar = (x, y, z, k, s) => { cyl(3.4 * s, 3.4 * s, 7 * s, 9, flat(inside[k % 5]), x, y + 3.5 * s, z); cyl(3 * s, 3 * s, 2 * s, 9, beam, x, y + 8 * s, z); };
        for (let k = 0; k < 9; k++) { jar(px - 34 + k * 8.5, 31, pz - 24, k, .8 + r() * .3); jar(px - 34 + k * 8.5, 46, pz - 24, k + 2, .7 + r() * .3); }
        for (const [dx, k] of [[-38, 0], [-30, 2], [-22, 1], [22, 3], [30, 4], [38, 1]]) jar(px + dx, 26.5, pz + 18, k, .95);
        for (let k = 0; k < 6; k++) { const x = px - 35 + k * 14, z = pz + 14; bx(.7, 14, .7, beam, x, 62, z); jar(x, 48, z, k, 1.1); lights.push([x, 52, z, inside[k % 5], 15]); }
        player('ronin', px, 12, pz - 2, Math.PI / 2, 42, 7);
        solids.push({ x: px, y: pz, r: 46 });
      }

      // ---- the trees over it all ------------------------------------------------------------------------------------
      for (let i = 0; i < 26; i++) {
        const a = i / 26 * TAU + r() * .2, far = 470 + r() * 110, x = X + Math.cos(a) * far, z = Z + Math.sin(a) * far;
        if (Math.abs(x - X) < 130 && z > Z) continue;
        const tall = 130 + r() * 90, lean = (r() - .5) * .2;
        cyl(7, 15, tall, 7, trunk, x, tall / 2 - 16, z).rotation.z = lean;
        for (let k = 0; k < 4; k++) { const b = r() * TAU; const branch = cyl(2.4, 4, 54, 5, trunk, x + Math.cos(b) * 20, tall * (.6 + k * .1), z + Math.sin(b) * 20); branch.rotation.set(Math.sin(b) * .9, 0, -Math.cos(b) * .9); }
        for (let k = 0; k < 6; k++) ball(22 + r() * 20, leaf[k % 3], x - lean * tall + (r() - .5) * 76, tall - 14 + r() * 26, z + (r() - .5) * 76, g, 1.2, .48, 1.2);
        solids.push({ x, y: z, r: 15 });
      }
      // Lily pads drifting in the canal, and weed glowing under it.
      for (let i = 0; i < 46; i++) {
        const x = X + (r() < .5 ? -1 : 1) * (40 + r() * 80), z = Z + 100 + r() * 340;
        const y = 1.5 + (i % 8) * .3, m = add(new T.CircleGeometry(6 + r() * 9, 14, .25, TAU - .5), leaf[i % 3], x, y, z); m.rotation.set(-Math.PI / 2, 0, r() * TAU); m.castShadow = false;
        bob.push({ m, y, amp: .3, phase: r() * TAU, tilt: 0, flat: true });
      }
      for (let i = 0; i < 130; i++) lights.push([X + (r() - .5) * 250, -3, Z - 130 + r() * 580, i % 3 ? '#38d8a8' : '#58c8ff', 3 + r() * 7, .55]);

      // One mesh for each colour of thing that stands still.
      const still = new Set(bob.map(b => b.m)); for (const f of folk) still.add(f.model.group);
      const piles = new Map(), gone = [];
      g.updateMatrixWorld(true);
      (function walk(o) {
        if (still.has(o)) return;
        if (o.isMesh) {
          const geo = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()).applyMatrix4(o.matrixWorld);
          if (!piles.has(o.material)) piles.set(o.material, []);
          piles.get(o.material).push(geo); gone.push(o);
        }
        for (const c of o.children) walk(c);
      })(g);
      for (const o of gone) { o.parent.remove(o); o.geometry.dispose(); }
      for (const [mat, list] of piles) {
        const geo = new T.BufferGeometry();
        for (const name of ['position', 'normal']) {
          const all = new Float32Array(list.reduce((n, one) => n + one.attributes[name].array.length, 0));
          let at = 0; for (const one of list) { all.set(one.attributes[name].array, at); at += one.attributes[name].array.length; }
          geo.setAttribute(name, new T.BufferAttribute(all, 3));
        }
        list.forEach(one => one.dispose());
        const m = new T.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; g.add(m);
      }
      return { g, solids, bob, lights, folk, roofs };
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
    let card = null, shown = '', wakeAt = 0, wakeNext = 0, jumped = false;
    const wake = shared.uWake.value;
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
      if (realm.id === 'frogs') return { id: 'frogs', k, night: k * .5, abyss: k * .08, sunOff: k * .55, fog: [.04, .21, .27], fogAmt: k * .34 };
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
          set = (zone.id === 'village' ? village : zone.id === 'frogs' ? frogVillage : cove)(zone);
          scene.add(set.g); built.set(zone.id, set);
        }
        if (!set) continue;
        if (set.g.visible !== near || !set.told) { set.g.visible = near; set.told = true; world.setSolids?.('realm-' + zone.id, near ? set.solids : null); if (near && set.roofs) world.setPerches?.(set.roofs); }
        if (near) for (const f of set.folk || []) f.model.update(dt, f.frog, time);
        if (near) for (const f of set.bob) { f.m.position.y = f.y + Math.sin(time * 1.3 + f.phase) * (f.amp ?? 1.7); if (!f.flat) f.m.rotation.x = Math.sin(time * .9 + f.phase) * .09; }
      }
      const hc = Math.cos(b.angle), hs = Math.sin(b.angle);
      hull.bow.value.set(b.x + hc * 34, b.y + hs * 34); hull.stern.value.set(b.x - hc * 40, b.y - hs * 40);
      // The eye. While it is open everything else is hushed.
      const gaze = state.gaze, open = gaze ? clamp(gaze.open ?? 1, 0, 1) : 0;
      shared.uHush.value = 1 - open * .93;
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
        // In the dark the bodies speak for themselves; only a faint stain goes before them.
        if (m.id === 'night') continue;
        beasts.set(n++, e.x, -14, e.y, colour, size * 1.7, a * (.62 - up * .3));
        beasts.set(n++, e.x - c * size * .2, -12, e.y - s * size * .2, colour, size * .7, a * (.55 - up * .28));
        for (const side of [-1, 1]) beasts.set(n++, e.x + c * size * .36 - s * size * .09 * side, -8, e.y + s * size * .36 + c * size * .09 * side, colour, 10 + size * .045, a * (up > .7 ? .5 : .95));
      }
      beasts.flush(n);
      // Lamps of the cove, and the boat's own lantern in the dark.
      let l = 0;
      for (const set of built.values()) if (set.g.visible) for (const [x, y, z, colour, s, a = .9] of set.lights) if (l < lamps.n - 2) lamps.set(l++, x, y, z, colour, s * (1 + Math.sin(time * 5 + x) * .08), a);
      if (night > .05) { lamps.set(l++, b.x + Math.cos(b.angle) * 34, 22, b.y + Math.sin(b.angle) * 34, '#ffb65a', 26, night * .85); }
      lamps.flush(l);
      deep?.update(dt, { boat: b, camera, time, amount: night > .35 ? clamp((night - .35) / .5, 0, 1) * shared.uHush.value : 0 });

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
      let seen = false;
      if (gazer) {
        const { model, meshes, ghosts: copies, uniforms } = gazer;
        seen = model.group.visible && model.open > .01;
        for (let i = 0; i < copies.length; i++) { copies[i].visible = seen && meshes[i].visible; if (copies[i].visible) { copies[i].matrix.copy(meshes[i].matrixWorld); copies[i].matrixWorldNeedsUpdate = true; } }
        if (seen) { copies[2].material.color.copy(meshes[2].material.color);
          const size = model.group.scale.x; uniforms.uBall.value.copy(model.group.position); uniforms.uBall.value.y -= size * .38; uniforms.uAmount.value = clamp(model.open * 2.2, 0, 1) * .97; uniforms.uSize.value = size; uniforms.uLamp.value.copy(model.group.position); uniforms.uLamp.value.y += size * .16; }
      }
      const on = lent || shared.uNight.value > .01 || beasts.points.geometry.drawRange.count > 0 || lamps.points.geometry.drawRange.count > 0 || seen;
      if (!on) return;
      algae.points.visible = shared.uNight.value > .01;
      const was = renderer.autoClear;
      renderer.autoClear = false;
      renderer.clearDepth();
      renderer.render(glowScene, camera);
      renderer.autoClear = was;
    }

    return { update, glow, mood, adopt, adoptEye };
  }

  return { create };
})();
