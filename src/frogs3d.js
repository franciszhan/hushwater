// The great frogs: one body plan, a skin and a set of oddities grown from each seed.
// HushFrogs.build(T, { seed, size, creepy }) -> { group, pad, update(dt, frog, time), dispose() }
globalThis.HushFrogs = (() => {
  const TAU = Math.PI * 2;
  // back, deep (markings), belly and throat, accent, iris
  const COATS = [
    ['#6f9a3c', '#2f4a1e', '#e6dca0', '#c8d860', '#f2b62c'],
    ['#2c4470', '#101c38', '#b8a0d8', '#38d0c0', '#5cffd8'],
    ['#b8482c', '#5a1c14', '#f0dcb0', '#f4c860', '#ffcf40'],
    ['#33363a', '#121314', '#c8b898', '#e8642c', '#ff8a30'],
    ['#b88a3a', '#5a3c18', '#efe4b8', '#7a9a48', '#e86a20'],
    ['#8a5a9a', '#3a2048', '#e8c8d8', '#f0d048', '#ffe45a'],
  ];
  const PALLID = [['#b8a89a', '#6a3a5a', '#e4cfc8', '#a0305a', '#ff3a2a'], ['#8a9a82', '#2a342c', '#d8d8c0', '#c8e040', '#e8ff50']];

  function random(seed) {
    let s = seed >>> 0 || 1;
    return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
  }

  // The back seen from above: the canvas's u runs round the body, v from crown to belly.
  function skin(T, coat, pattern, rnd) {
    const c = document.createElement('canvas'); c.width = 256; c.height = 128;
    const g = c.getContext('2d'), [back, deep, belly, accent] = coat;
    const fade = g.createLinearGradient(0, 0, 0, 128);
    fade.addColorStop(0, back); fade.addColorStop(.55, back); fade.addColorStop(.8, belly); fade.addColorStop(1, belly);
    g.fillStyle = fade; g.fillRect(0, 0, 256, 128);
    const blot = (x, y, rx, ry, color, turn = 0) => {
      g.fillStyle = color;
      for (const wrap of [-256, 0, 256]) { g.beginPath(); g.ellipse(x + wrap, y, rx, ry, turn, 0, TAU); g.fill(); }
    };
    // old paint underneath: uneven dabs of the same colours
    for (let i = 0; i < 90; i++) { g.globalAlpha = .18; blot(rnd() * 256, rnd() * 80, 4 + rnd() * 12, 3 + rnd() * 7, rnd() < .5 ? deep : accent, rnd() * 3); }
    g.globalAlpha = 1;
    if (pattern === 'rosettes') {
      for (let i = 0; i < 14; i++) {
        const x = i * 37 % 256 + rnd() * 16, y = 10 + rnd() * 62, r = 7 + rnd() * 9;
        blot(x, y, r, r * .8, deep); blot(x, y, r * .66, r * .52, accent); blot(x, y, r * .34, r * .27, deep);
        for (let k = 0; k < 7; k++) blot(x + Math.cos(k / 7 * TAU) * r * 1.35, y + Math.sin(k / 7 * TAU) * r * 1.1, 1.8, 1.8, accent);
      }
    } else if (pattern === 'spots') {
      for (let i = 0; i < 34; i++) {
        const x = rnd() * 256, y = rnd() * 78, r = 3 + rnd() * rnd() * 15;
        blot(x, y, r * 1.25, r, accent, rnd() * 3); blot(x, y, r * .85, r * .66, deep, rnd() * 3);
      }
    } else if (pattern === 'stripes') {
      g.lineCap = 'round';
      for (let i = 0; i < 12; i++) {
        const x = i / 12 * 256 + rnd() * 8;
        for (const [width, color] of [[11 + rnd() * 6, deep], [3, accent]]) {
          g.strokeStyle = color; g.lineWidth = width; g.beginPath(); g.moveTo(x, -4);
          g.bezierCurveTo(x + 22 * rnd(), 26, x - 22 * rnd(), 48, x + (rnd() - .5) * 34, 62 + rnd() * 26); g.stroke();
        }
      }
    } else {
      // lichen: crusted patches with pale edges
      for (let i = 0; i < 22; i++) {
        const x = rnd() * 256, y = rnd() * 70, r = 6 + rnd() * 12;
        for (let k = 0; k < 9; k++) blot(x + (rnd() - .5) * r * 2, y + (rnd() - .5) * r, 2 + rnd() * 5, 2 + rnd() * 4, k % 3 ? accent : belly);
        blot(x, y, r * .4, r * .3, deep);
      }
    }
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = T.RepeatWrapping; return t;
  }

  function build(T, opts) {
    const rnd = random(opts.seed), creepy = Boolean(opts.creepy);
    const coat = creepy && rnd() < .65 ? PALLID[Math.floor(rnd() * PALLID.length)] : COATS[Math.floor(rnd() * COATS.length)];
    const pattern = ['rosettes', 'spots', 'stripes', 'lichen'][Math.floor(rnd() * 4)];
    const map = skin(T, coat, pattern, rnd), owned = [map];
    const mat = (params) => { const m = new T.MeshLambertMaterial({ flatShading: true, ...params }); owned.push(m); return m; };
    const hide = mat({ map }), limb = mat({ color: coat[0] }), dark = mat({ color: coat[1] }), pale = mat({ color: coat[2] }), bright = mat({ color: coat[3] });
    const iris = mat({ color: coat[4], emissive: new T.Color(coat[4]), emissiveIntensity: creepy ? .75 : .3 });
    const black = mat({ color: '#0c0f0c' }), white = mat({ color: '#f4f4ea', emissive: new T.Color('#8a8a80') });
    const gum = mat({ color: creepy ? '#7a1830' : '#d86a7a' }), tooth = mat({ color: '#efe6c8' });
    const mesh = (geo, material, parent, x = 0, y = 0, z = 0) => {
      const m = new T.Mesh(geo, material); m.position.set(x, y, z); m.castShadow = true; parent.add(m); owned.push(geo); return m;
    };
    const ball = (r, material, parent, x, y, z, sx = 1, sy = 1, sz = 1, seg = 10) => {
      const m = mesh(new T.SphereGeometry(r, seg, Math.max(5, seg - 3)), material, parent, x, y, z); m.scale.set(sx, sy, sz); return m;
    };

    // Everything is built one unit = half the frog's length, facing +x, then scaled.
    const group = new T.Group(), body = new T.Group(); group.add(body);
    const wide = .9 + rnd() * .3, humped = .62 + rnd() * .26;
    const trunk = ball(.74, hide, body, -.16, .5, 0, 1.16, humped / .74, wide * 1.05, 14);
    // a lumpier outline than a ball
    const p = trunk.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + Math.sin(x * 11 + y * 7) * .035 + Math.sin(z * 13 - x * 5) * .035;
      p.setXYZ(i, x * k, y * k, z * k);
    }
    trunk.geometry.computeVertexNormals();
    const head = new T.Group(); head.position.set(.56, .52, 0); body.add(head);
    ball(.52, hide, head, 0, 0, 0, 1.05, .66, wide * 1.12, 12);
    ball(.5, pale, head, .04, -.14, 0, 1.02, .46, wide * 1.08, 10);
    // the mouth, a dark seam most of the way round
    const mouth = mesh(new T.TorusGeometry(.5, .028, 4, 20, Math.PI), black, head, .05, -.06, 0);
    mouth.rotation.set(Math.PI / 2, 0, -Math.PI / 2); mouth.scale.set(wide * 1.12, 1.07, 1);
    const jaw = new T.Group(); jaw.position.set(-.1, -.12, 0); head.add(jaw);
    ball(.46, pale, jaw, .14, -.08, 0, 1.02, .34, wide, 10);
    const gape = ball(.38, gum, head, .2, -.14, 0, 1, .12, wide, 8); gape.visible = false;
    if (creepy) for (let i = -4; i <= 4; i++) {
      const a = i * .22, t = mesh(new T.ConeGeometry(.035, .13, 4), tooth, head, .05 + Math.cos(a) * .5, -.12, Math.sin(a) * .52 * wide); t.rotation.x = Math.PI;
    }
    const throat = ball(.3, pale, head, .12, -.3, 0, 1.1, .8, 1.2, 10);
    for (const side of [-1, 1]) ball(.035, black, head, .5, .1, side * .1);   // nostrils

    // eyes: bulbs standing proud of the crown, gold, with a flat pupil
    const lids = [];
    const eye = (x, y, z, r, side) => {
      const e = new T.Group(); e.position.set(x, y, z); head.add(e);
      ball(r, limb, e, -r * .16, -r * .28, -side * r * .12, 1.08, 1, 1.08, 9);
      const ball_ = ball(r * .8, iris, e, r * .12, r * .14, side * r * .12, 1, 1, 1, 9);
      ball(r * .42, black, ball_, r * .46, r * .26, side * r * .3, .55, .34, 1, 7);
      ball(r * .13, white, ball_, r * .5, r * .55, side * r * .3);
      const lid = mesh(new T.SphereGeometry(r * .86, 9, 5, 0, TAU, 0, Math.PI * .5), limb, e, r * .12, r * .14, side * r * .12);
      lid.rotation.z = -.5; lid.scale.y = .05; lids.push(lid);
    };
    const eyeR = .19 + rnd() * .09;
    for (const side of [-1, 1]) eye(.1, .28, side * .32 * wide, eyeR, side);
    if (creepy) {
      const extra = 1 + Math.floor(rnd() * 4);
      for (let i = 0; i < extra; i++) eye(-.12 - rnd() * .3, .3, (i % 2 ? 1 : -1) * (.08 + rnd() * .3), .08 + rnd() * .07, i % 2 ? 1 : -1);
    }

    // warts, horns, or a garden on the back
    const onBack = (a, b) => [-.16 + Math.cos(a) * Math.cos(b) * .82, .5 + Math.sin(b) * humped * .98, Math.sin(a) * Math.cos(b) * .76 * wide * 1.02];
    const warts = 14 + Math.floor(rnd() * 26);
    for (let i = 0; i < warts; i++) {
      const [x, y, z] = onBack(rnd() * TAU, .25 + rnd() * 1.1), r = .03 + rnd() * rnd() * .09;
      ball(r, i % 3 === 0 ? bright : i % 3 === 1 ? dark : limb, body, x, y, z, 1, .75, 1, 6);
    }
    const crown = Math.floor(rnd() * 4);
    if (crown === 0) for (const side of [-1, 1]) {
      const h = mesh(new T.ConeGeometry(.08, .42, 5), tooth, head, -.1, .42, side * .46 * wide); h.rotation.set(side * .7, 0, .45);
    } else if (crown === 1) {
      // a lotus that has taken root
      const [x, y, z] = [-.45, .5 + humped * .9, .1];
      for (let i = 0; i < 8; i++) {
        const a = i / 8 * TAU, petal = ball(.14, mat({ color: '#f2a8c4' }), body, x + Math.cos(a) * .14, y + .02, z + Math.sin(a) * .14, 1.5, .35, .8, 6);
        petal.rotation.set(0, -a, .45);
      }
      ball(.09, mat({ color: '#f4d040', emissive: new T.Color('#6a5410') }), body, x, y + .08, z);
    } else if (crown === 2) for (let i = 0; i < 6; i++) {
      const [x, y, z] = onBack(rnd() * TAU, .7 + rnd() * .6), h = .1 + rnd() * .16;
      mesh(new T.CylinderGeometry(.025, .04, h, 5), tooth, body, x, y + h / 2, z);
      ball(.08 + rnd() * .06, bright, body, x, y + h, z, 1, .5, 1, 7);
    } else for (let i = 0; i < 7; i++) {
      const spine = mesh(new T.ConeGeometry(.05, .2 + .14 * Math.sin(i / 6 * Math.PI), 4), dark, body, .28 - i * .18, .5 + humped * (1 - Math.pow((i - 2.6) / 5.5, 2)) * .98, 0); spine.rotation.z = .35;
    }

    // legs
    const stick = (parent, length, r0, r1, material) => {
      const m = mesh(new T.CylinderGeometry(r1, r0, length, 7), material, parent, length / 2, 0, 0); m.rotation.z = -Math.PI / 2;
      ball(r0 * 1.04, material, parent, 0, 0, 0, 1, 1, 1, 7);
      return m;
    };
    const foot = (parent, reach, spread, material) => {
      const web = [];
      for (let i = -2; i <= 2; i++) {
        const a = i * spread, x = Math.cos(a) * reach * (1 - Math.abs(i) * .07), z = Math.sin(a) * reach;
        const toe = mesh(new T.CylinderGeometry(.022, .048, reach, 5), material, parent, x / 2, 0, z / 2);
        toe.rotation.set(0, -a, -Math.PI / 2, 'YXZ');
        ball(.045, creepy ? tooth : bright, parent, x, 0, z, 1, .7, 1, 6);
        web.push([x * .82, z * .82]);
      }
      const shape = new T.BufferGeometry(), v = [];
      for (let i = 0; i < web.length - 1; i++) v.push(0, 0, 0, web[i + 1][0], 0, web[i + 1][1], web[i][0], 0, web[i][1]);
      shape.setAttribute('position', new T.Float32BufferAttribute(v, 3)); shape.computeVertexNormals();
      mesh(shape, mat({ color: coat[0], side: T.DoubleSide, transparent: true, opacity: .82 }), parent);
    };
    const long = creepy ? 1.3 : 1, hind = [], fore = [];
    for (const side of [-1, 1]) {
      // hind: hip, knee, ankle
      const hip = new T.Group(); hip.position.set(-.5, .4, side * .52 * wide); body.add(hip);
      stick(hip, .78 * long, creepy ? .15 : .25, .12, limb);
      ball(.13, dark, hip, .36 * long, .12, 0, 2.2, .55, 1.1, 7);
      const knee = new T.Group(); knee.position.x = .78 * long; hip.add(knee);
      stick(knee, .8 * long, .13, .07, limb);
      const ankle = new T.Group(); ankle.position.x = .8 * long; knee.add(ankle);
      foot(ankle, .46 * long, .34, limb);
      hind.push({ hip, knee, ankle, side });
      // fore: shoulder, elbow, hand
      const shoulder = new T.Group(); shoulder.position.set(.38, .34, side * .5 * wide); body.add(shoulder);
      stick(shoulder, .36 * long, creepy ? .09 : .14, .08, limb);
      const elbow = new T.Group(); elbow.position.x = .36 * long; shoulder.add(elbow);
      stick(elbow, .34 * long, .085, .06, limb);
      const hand = new T.Group(); hand.position.x = .34 * long; elbow.add(hand);
      foot(hand, .24 * long, .4, limb);
      fore.push({ shoulder, elbow, hand, side });
    }

    // the tongue, thrown along the floor of the mouth
    const tongue = new T.Group(); tongue.position.set(.4, -.14, 0); head.add(tongue); tongue.visible = false;
    const rope = mesh(new T.CylinderGeometry(.06, .09, 1, 6), gum, tongue, .5, 0, 0); rope.rotation.z = -Math.PI / 2;
    const tip = ball(.16, gum, tongue, 1, 0, 0, 1, .8, 1, 8);
    // irons stuck in its back
    const irons = [];
    for (let i = 0; i < 5; i++) {
      const [x, y, z] = onBack(2.2 + i * 1.3, .8), iron = new T.Group(); iron.position.set(x, y, z); body.add(iron);
      mesh(new T.CylinderGeometry(.022, .022, .7, 4), black, iron, 0, .35, 0);
      ball(.06, mat({ color: '#c8382a' }), iron, 0, .7, 0, 1.6, .7, .7, 6);
      iron.rotation.set(z * .5, 0, -x * .5 + .2); iron.visible = false; irons.push(iron);
    }

    // the pad it sits on, which stays behind when it goes
    const pad = new T.Group();
    const leaf = mesh(new T.CircleGeometry(1, 22, .22, TAU - .44), mat({ color: '#4f8a36', side: T.DoubleSide }), pad); leaf.rotation.x = -Math.PI / 2;
    const rim = mesh(new T.TorusGeometry(1, .045, 4, 28, TAU - .44), mat({ color: '#8ab04a' }), pad); rim.rotation.set(-Math.PI / 2, 0, .22);
    for (let i = 0; i < 9; i++) { const a = .5 + i * .66, vein = mesh(new T.BoxGeometry(.92, .012, .018), rim.material, pad, Math.cos(a) * .46, .012, Math.sin(a) * .46); vein.rotation.y = -a; }
    leaf.castShadow = false;

    const blink = 2 + rnd() * 3, phase = rnd() * 9, scale = opts.size * .53;
    let stretch = 0, squash = 0, was = 'sit', turned = null;
    const padAt = { x: null, z: null };

    function update(dt, frog, time) {
      const mood = frog.mood, k = frog.dur ? Math.max(0, Math.min(1, 1 - frog.t / frog.dur)) : 0;
      if (mood === 'sit' && was === 'leap') squash = 1;
      was = mood;
      squash = Math.max(0, squash - dt * 3.5);
      const want = mood === 'leap' ? Math.sin(Math.PI * Math.min(1, k * 1.25)) : mood === 'caught' ? .55 + .45 * Math.sin(time * 14) : 0;
      stretch += (want - stretch) * Math.min(1, dt * 16);
      // heading turns at a frog's own pace
      const face = -frog.heading;
      if (turned === null) turned = face;
      turned += Math.atan2(Math.sin(face - turned), Math.cos(face - turned)) * Math.min(1, dt * 7);
      group.position.set(frog.x, 2 + frog.z, frog.y);
      group.rotation.y = turned;
      group.scale.setScalar(scale * (mood === 'caught' ? 1 - Math.max(0, k - .6) * .9 : 1));
      const crouch = mood === 'crouch' ? Math.sin(k * Math.PI * .5) : 0, breath = Math.sin(time * 2.1 + phase);
      const flinch = Math.max(0, 1 - (time - (body.userData.hit ?? -9)) * 4);
      body.scale.set(1 + squash * .12 + crouch * .06, 1 - squash * .28 - crouch * .2 + breath * .012 + flinch * .2, 1 + squash * .12 + crouch * .08);
      body.rotation.z = mood === 'leap' ? Math.cos(Math.PI * k) * .45 : 0;
      body.rotation.x = mood === 'caught' ? Math.sin(time * 11) * .4 : 0;
      // the throat swells and falls; before a lash the whole sac fills
      const sac = mood === 'gape' ? .6 + k * 1.1 : Math.max(0, Math.sin(time * 3.1 + phase)) * .55;
      throat.scale.set(1.1 * (1 + sac * .5), .8 * (1 + sac * .7), 1.2 * (1 + sac * .5));
      const open = mood === 'lash' ? 1 : mood === 'gape' ? k * .5 : mood === 'caught' ? .8 : 0;
      jaw.rotation.z = -open * .55; gape.visible = open > .2; gape.scale.y = .12 + open * .3;
      tongue.visible = mood === 'lash';
      if (tongue.visible) {
        const out = Math.max(.01, Math.sin(Math.PI * k) * Math.max(0, (frog.reach || 180) / scale - .9));
        rope.scale.y = out; rope.position.x = out / 2; tip.position.x = out;
      }
      const shut = ((time + phase) % blink) < .14 || flinch > .2 ? 1 : 0;
      for (const lid of lids) lid.scale.y = .05 + shut * .95;
      // legs: folded at rest (knee forward along the flank, foot out to the side), shot straight back in the air
      const fold = 1 - stretch;
      for (const { hip, knee, ankle, side } of hind) {
        hip.rotation.set(0, side * (-2.72 * stretch - .75 * fold), .34 * fold - .1 * stretch, 'YZX');
        knee.rotation.set(0, side * (-2.45 * fold - .12 * stretch), -.55 * fold, 'YZX');
        ankle.rotation.set(0, side * (2.2 * fold - .05), .1 * fold, 'YZX');
        if (mood === 'caught') knee.rotation.y += Math.sin(time * 17 + side) * .6;
      }
      for (const { shoulder, elbow, hand, side } of fore) {
        shoulder.rotation.set(0, side * (-.95 * fold - 2.3 * stretch), -.55 * fold, 'YZX');
        elbow.rotation.set(0, side * (.75 * fold - .1), -.3 * fold, 'YZX');
        hand.rotation.z = .85 * fold;
      }
      const stuck = frog.maxHp - frog.hp;
      irons.forEach((iron, i) => { iron.visible = i < stuck; });
      // the pad: left where it took off, waiting where it will come down
      const at = mood === 'leap' || mood === 'crouch' ? frog.from : [frog.x, frog.y];
      if (mood !== 'caught') { padAt.x = at[0]; padAt.z = at[1]; }
      if (padAt.x !== null) pad.position.set(padAt.x, .9 + Math.sin(time * 1.4 + phase) * .5 - squash * 2, padAt.z);
      pad.scale.setScalar(opts.size * .7);
      pad.rotation.y = phase;
    }

    let lastHp = null;
    return {
      group, pad,
      update(dt, frog, time) {
        if (lastHp !== null && frog.hp < lastHp) body.userData.hit = time;
        lastHp = frog.hp;
        update(dt, frog, time);
      },
      dispose() { for (const thing of owned) thing.dispose(); },
    };
  }

  return { build };
})();
