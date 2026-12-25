// The great frogs: round, soft and large. One body plan; coat, markings, eyes and hat are grown from each seed.
// HushFrogs.build(T, { seed, size, fancy }) -> { group, pad, update(dt, frog, time), dispose() }
globalThis.HushFrogs = (() => {
  const TAU = Math.PI * 2;
  // coat, patches, belly, blush, eye ring
  const COATS = [
    ['#9cc47c', '#6fa890', '#f4e2a8', '#f09c88', '#f4d060'],   // sage
    ['#b8c878', '#8a9c50', '#f6e8b8', '#eca080', '#f0c850'],   // pear
    ['#7cc4b0', '#4a9498', '#eef0c8', '#f4a0a0', '#ffe08a'],   // mint
    ['#f09880', '#d86860', '#fbdccc', '#f46c78', '#ffd060'],   // peach
    ['#8a9a40', '#62702c', '#e8d890', '#d89060', '#e8dc70'],   // olive
    ['#5cb83c', '#3c9030', '#f8d858', '#f89860', '#ffc830'],   // leaf
    ['#d86a34', '#8c3820', '#f4dca8', '#f08050', '#ffcc38'],   // ember
    ['#f4d870', '#dca848', '#fff2cc', '#f49c80', '#ffb840'],   // butter
  ];
  const HATS = ['none', 'mushroom', 'lanterns', 'leaf', 'horns', 'flower'];

  function random(seed) {
    let s = Math.imul((seed >>> 0) ^ 0x9e3779b9, 2654435761) >>> 0 || 1;   // neighbouring seeds must not look alike
    s = (s ^ (s >>> 15)) >>> 0;
    return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
  }

  // u runs round the body, v from crown (top of the canvas) to belly.
  function skin(T, coat, mark, scales, rnd) {
    const c = document.createElement('canvas'); c.width = 256; c.height = 128;
    const g = c.getContext('2d'), [back, patch, belly, blush] = coat;
    g.fillStyle = back; g.fillRect(0, 0, 256, 128);
    const blot = (x, y, rx, ry, color, alpha = 1) => {
      g.globalAlpha = alpha; g.fillStyle = color;
      for (const wrap of [-256, 0, 256]) { g.beginPath(); g.ellipse(x + wrap, y, rx, ry, 0, 0, TAU); g.fill(); }
      g.globalAlpha = 1;
    };
    // The face is at u = .5 (the body is turned to put it forward): the belly swells up under the chin there.
    for (let x = 0; x < 256; x++) {
      const near = Math.max(0, Math.cos((x - 128) / 256 * TAU)), top = 98 - 24 * near * near;
      g.fillStyle = belly; g.fillRect(x, top, 1, 128 - top);
    }
    for (let i = 0; i < 40; i++) blot(rnd() * 256, rnd() * 70, 6 + rnd() * 14, 5 + rnd() * 9, rnd() < .5 ? patch : belly, .13);
    if (mark === 'spots') for (let i = 0; i < 16; i++) { const r = 4 + rnd() * rnd() * 11; blot(rnd() * 256, 6 + rnd() * 60, r, r * .8, patch, .85); }
    else if (mark === 'freckles') for (let i = 0; i < 90; i++) blot(rnd() * 256, rnd() * 72, 1.6, 1.4, patch, .9);
    else if (mark === 'saddle') for (const [x, y, r] of [[20, 24, 30], [70, 44, 18], [210, 30, 26], [160, 10, 20]]) blot(x, y, r, r * .6, patch, .8);
    else if (mark === 'stars') for (let i = 0; i < 26; i++) {
      const x = rnd() * 256, y = 8 + rnd() * 62, r = 2.5 + rnd() * 4; g.fillStyle = belly; g.beginPath();
      for (let k = 0; k < 8; k++) { const a = k / 8 * TAU, d = k % 2 ? r * .32 : r; g.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); }
      g.fill();
    }
    if (scales) for (let row = 0; row < 6; row++) for (let col = -5; col <= 5; col++) {
      const x = 128 + col * 11 + (row % 2) * 5.5, y = 80 + row * 8;
      g.fillStyle = (row + col) % 3 ? belly : patch; g.beginPath(); g.moveTo(x - 5.5, y); g.lineTo(x, y - 5); g.lineTo(x + 5.5, y); g.lineTo(x, y + 6); g.fill();
    }
    for (const x of [86, 170]) { blot(x, 64, 11, 7, blush, .45); blot(x, 64, 7, 4.5, blush, .5); }
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = T.RepeatWrapping; return t;
  }

  function build(T, opts) {
    const rnd = random(opts.seed);
    const coat = COATS[Math.floor(rnd() * COATS.length)];
    const hat = opts.fancy ? (rnd() < .6 ? 'mushroom' : 'lanterns') : HATS[Math.floor(rnd() * HATS.length)];
    const mark = opts.fancy ? 'stars' : ['spots', 'freckles', 'saddle', 'plain'][Math.floor(rnd() * 4)];
    const sleepy = rnd() < .22, owned = [];
    const map = skin(T, coat, mark, hat === 'horns', rnd); owned.push(map);
    const mat = (params) => { const m = new T.MeshLambertMaterial(params); owned.push(m); return m; };
    const lit = (color, glow) => mat({ color, emissive: new T.Color(color), emissiveIntensity: glow });
    const hide = mat({ map, emissive: new T.Color('#ffffff'), emissiveMap: map, emissiveIntensity: .1 });
    const limb = lit(coat[0], .1), dark = lit(coat[1], .1), pale = lit(coat[2], .12), ring = lit(coat[4], .4);
    const black = mat({ color: '#171018' }), white = lit('#ffffff', .9), pink = lit('#e8788c', .15);
    const mesh = (geo, material, parent, x = 0, y = 0, z = 0) => {
      const m = new T.Mesh(geo, material); m.position.set(x, y, z); m.castShadow = true; parent.add(m); owned.push(geo); return m;
    };
    const ball = (r, material, parent, x, y, z, sx = 1, sy = 1, sz = 1, seg = 12) => {
      const m = mesh(new T.SphereGeometry(r, seg, Math.max(6, seg - 3)), material, parent, x, y, z); m.scale.set(sx, sy, sz); return m;
    };

    // Everything is built at one unit = half the frog's length, facing +x, then scaled.
    const group = new T.Group(), body = new T.Group(); group.add(body);
    const wide = .96 + rnd() * .14, tall = .76 + rnd() * .12;
    // the blob: head and body are one, heavier behind and below
    const trunk = ball(.86, hide, body, 0, tall * .84, 0, 1, tall / .86, wide, 24);
    const p = trunk.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), flare = y < 0 ? 1 + .14 * Math.sin(Math.min(1, -y / .86) * Math.PI * .8) : 1;
      p.setXYZ(i, x * flare, y < -.5 ? -.5 + (y + .5) * .45 : y, p.getZ(i) * flare);
    }
    trunk.geometry.computeVertexNormals();
    trunk.rotation.y = Math.PI;
    const head = new T.Group(); head.position.set(0, tall * .84, 0); body.add(head);
    // a point on the blob's skin: `yaw` round from the nose, `pitch` up from the waist
    const on = (yaw, pitch, out = 1) => [Math.cos(pitch) * Math.cos(yaw) * .86 * out, Math.sin(pitch) * tall * out, Math.cos(pitch) * Math.sin(yaw) * .86 * wide * out];
    const throat = ball(.4, pale, head, .5, -.3, 0, .95, .62, 1.15, 14);

    // huge glossy eyes, set high so they read from above
    const lids = [], eyeR = .27 + rnd() * .08, up = new T.Vector3(0, 1, 0), look = new T.Vector3();
    for (const side of [-1, 1]) {
      const [x, y, z] = on(side * (.52 + rnd() * .1), .72, .96), e = new T.Group(); e.position.set(x, y, z); head.add(e);
      ball(eyeR, limb, e, -.04, -.05, 0, 1.08, 1.02, 1.08, 14);
      const gaze = new T.Group(); e.add(gaze); gaze.quaternion.setFromUnitVectors(up, look.set(.6, .78, side * .2).normalize());
      ball(eyeR * .92, ring, gaze, 0, eyeR * .2, 0, 1, .92, 1, 14);
      ball(eyeR * .74, black, gaze, 0, eyeR * .56, 0, 1, .7, 1, 14);
      ball(eyeR * .2, white, gaze, eyeR * .12, eyeR * 1.06, -side * eyeR * .28, 1, .5, 1, 8);
      ball(eyeR * .09, white, gaze, -eyeR * .24, eyeR * 1.04, side * eyeR * .2, 1, .5, 1, 6);
      const lid = mesh(new T.SphereGeometry(eyeR * .98, 14, 7, 0, TAU, 0, Math.PI * .5), limb, gaze, 0, eyeR * .22, 0);
      lid.scale.y = sleepy ? .55 : .05; lids.push(lid);
    }
    // a tiny mouth and two dots of nose
    const smile = mesh(new T.TorusGeometry(.17, .018, 5, 14, Math.PI * .7), black, head, ...on(0, .2, 1.005));
    smile.rotation.set(0, Math.PI / 2, Math.PI * 1.15, 'YXZ');
    for (const side of [-1, 1]) ball(.024, black, head, ...on(side * .1, .42, 1.005));
    const gape = ball(.16, pink, head, ...on(0, .14, .97)); gape.scale.set(.5, .1, 1.2); gape.visible = false;

    // ---- hats ----------------------------------------------------------------------------------------------------
    const crownY = tall * .9, top = new T.Group(); top.position.set(-.2, crownY, 0); head.add(top);
    const sway = [];
    if (hat === 'mushroom') {
      const capColor = opts.fancy ? '#4cc8a0' : ['#d8584c', '#e89a48', '#b878b8', '#58a890'][Math.floor(rnd() * 4)];
      const cap = lit(capColor, opts.fancy ? .5 : .15), spot = lit(opts.fancy ? '#f0ffb0' : '#fdf2dc', opts.fancy ? .9 : .25);
      top.position.set(-.42, crownY, 0); top.rotation.z = .3;
      mesh(new T.CylinderGeometry(.14, .2, .24, 10), pale, top, 0, .06, 0);
      const dome = mesh(new T.SphereGeometry(.7, 22, 9, 0, TAU, 0, Math.PI * .5), cap, top, 0, .16, 0); dome.scale.y = .58;
      const gills = mesh(new T.CircleGeometry(.69, 22), dark, top, 0, .16, 0); gills.rotation.x = Math.PI / 2;
      for (let i = 0; i < 18; i++) { const a = i / 18 * TAU; ball(.075, cap, top, Math.cos(a) * .69, .15, Math.sin(a) * .69, 1, .6, 1, 6); }
      for (let i = 0; i < 9; i++) { const a = rnd() * TAU, b = .35 + rnd() * 1.1; ball(.05 + rnd() * .06, spot, top, Math.cos(a) * Math.cos(b) * .7, .16 + Math.sin(b) * .41, Math.sin(a) * Math.cos(b) * .7, 1, .35, 1, 8); }
    } else if (hat === 'lanterns') {
      top.position.set(-.4, crownY + .16, 0); top.rotation.z = .24;
      const paper = lit('#f0a860', .25), under = mat({ color: '#e86070', side: T.BackSide, emissive: new T.Color('#e86070'), emissiveIntensity: .3 }), red = lit('#c8483c', .2), glow = lit('#ffd070', 1);
      mesh(new T.ConeGeometry(.92, .36, 20, 1, true), paper, top, 0, .12, 0);
      mesh(new T.ConeGeometry(.9, .3, 20, 1, true), under, top, 0, .08, 0);
      mesh(new T.TorusGeometry(.92, .028, 6, 28), red, top, 0, -.06, 0).rotation.x = Math.PI / 2;
      ball(.12, glow, top, 0, .36, 0, 1, 1.2, 1); mesh(new T.CylinderGeometry(.13, .13, .05, 10), red, top, 0, .25, 0);
      for (let i = 0; i < 6; i++) {
        const a = .5 + i / 6 * TAU, hang = new T.Group(); hang.position.set(Math.cos(a) * .9, -.06, Math.sin(a) * .9); top.add(hang);
        const long = .2 + (i % 3) * .1;
        mesh(new T.CylinderGeometry(.008, .008, long, 4), black, hang, 0, -long / 2, 0);
        ball(.09, i % 2 ? glow : lit('#ff9048', .8), hang, 0, -long - .08, 0, 1, 1.15, 1, 8);
        mesh(new T.CylinderGeometry(.035, .035, .05, 6), red, hang, 0, -long + .02, 0);
        sway.push(hang);
      }
    } else if (hat === 'leaf') {
      // a lily pad worn as a cape, and a little crest
      top.position.set(-.46, crownY - .12, 0); top.rotation.z = .34;
      const leaf = mat({ color: '#b89a48', side: T.DoubleSide, emissive: new T.Color('#5a4818'), emissiveIntensity: .3 });
      const cape = mesh(new T.SphereGeometry(1.08, 26, 6, .24, TAU - .48, 0, Math.PI * .3), leaf, top, 0, -.82, 0); cape.rotation.y = Math.PI; cape.scale.y = .9;
      for (let i = 0; i < 4; i++) { const c = mesh(new T.ConeGeometry(.05, .2 - i * .025, 6), lit('#f4c060', .3), top, .42 - i * .15, .2 + (i < 2 ? .03 : -.01), 0); c.rotation.z = .25; }
    } else if (hat === 'horns') {
      for (const [yaw, pitch, size] of [[-.75, .95, .2], [.75, .95, .2], [2.4, .8, .17], [-2.4, .8, .17], [3.14, 1.05, .2], [3.14, .55, .16], [1.9, .45, .13], [-1.9, .45, .13]]) {
        const [x, y, z] = on(yaw, pitch, 1.02), h = mesh(new T.ConeGeometry(size * .5, size * 1.5, 6), dark, head, x, y + size * .3, z);
        h.quaternion.setFromUnitVectors(up, look.set(x, y + .5, z).normalize());
      }
    } else if (hat === 'flower') {
      top.position.set(-.3, crownY, .24); const petal = lit('#f8b0cc', .3);
      for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; ball(.15, petal, top, Math.cos(a) * .15, .02, Math.sin(a) * .15, 1.35, .35, .85, 8).rotation.set(0, -a, .4); }
      ball(.1, lit('#ffd848', .5), top, 0, .08, 0, 1, .8, 1, 8);
    }

    // ---- stubby legs ---------------------------------------------------------------------------------------------
    const hind = [], fore = [];
    const paw = (parent, r) => {
      ball(r, limb, parent, 0, 0, 0, 1.25, .5, 1.1, 10);
      for (let i = -1; i <= 1; i++) ball(r * .46, pale, parent, r * (1.12 - Math.abs(i) * .24), -r * .06, i * r * .72, 1.05, .62, .9, 8);
    };
    for (const side of [-1, 1]) {
      const hip = new T.Group(); hip.position.set(-.3, .3, side * .7 * wide); body.add(hip);
      ball(.36, limb, hip, 0, 0, 0, 1.25, .86, .66, 14);
      if (mark === 'spots' || mark === 'saddle') ball(.13, dark, hip, -.06, .24, side * .07, 1.2, .45, 1, 8);
      const shin = new T.Group(); hip.add(shin);
      mesh(new T.CapsuleGeometry(.12, .42, 4, 8), limb, shin, .24, 0, 0).rotation.z = Math.PI / 2;
      const foot = new T.Group(); shin.add(foot); paw(foot, .19);
      hind.push({ hip, shin, foot, side });
      const arm = new T.Group(); arm.position.set(.56, .36, side * .42 * wide); body.add(arm);
      mesh(new T.CapsuleGeometry(.11, .26, 4, 8), limb, arm, 0, -.14, 0);
      const hand = new T.Group(); arm.add(hand); paw(hand, .14);
      fore.push({ arm, hand, side });
    }

    // the tongue
    const tongue = new T.Group(); tongue.position.set(...on(0, .14, .9)); head.add(tongue); tongue.visible = false;
    const rope = mesh(new T.CylinderGeometry(.06, .08, 1, 8), pink, tongue, .5, 0, 0); rope.rotation.z = -Math.PI / 2;
    const tip = ball(.15, pink, tongue, 1, 0, 0, 1, .85, 1, 10);
    // irons stuck in its back, drawn like little flags so nobody minds
    const irons = [], flag = lit('#e8503c', .4);
    for (let i = 0; i < 5; i++) {
      const [x, y, z] = on(2.2 + i * 1.05, .75, .98), iron = new T.Group(); iron.position.set(x, y + tall * .84, z); body.add(iron);
      mesh(new T.CylinderGeometry(.018, .018, .6, 5), black, iron, 0, .3, 0);
      mesh(new T.ConeGeometry(.09, .2, 4), flag, iron, .1, .52, 0).rotation.z = -Math.PI / 2;
      iron.rotation.set(z * .5, 0, -x * .5); iron.visible = false; irons.push(iron);
    }

    // the pad it sits on, which stays behind when it goes
    const pad = new T.Group();
    const leaf = mesh(new T.CircleGeometry(1, 24, .22, TAU - .44), mat({ color: '#5c9a40', side: T.DoubleSide }), pad); leaf.rotation.x = -Math.PI / 2; leaf.castShadow = false;
    const vein = mat({ color: '#9ac456' });
    mesh(new T.TorusGeometry(1, .04, 4, 28, TAU - .44), vein, pad).rotation.set(-Math.PI / 2, 0, .22);
    for (let i = 0; i < 9; i++) { const a = .5 + i * .66; mesh(new T.BoxGeometry(.92, .012, .016), vein, pad, Math.cos(a) * .46, .012, Math.sin(a) * .46).rotation.y = -a; }

    const blink = 2.4 + rnd() * 3, phase = rnd() * 9, scale = opts.size * .5;
    let stretch = 0, squash = 0, was = 'sit', turned = null, lastHp = null, lastSpun = null, hit = -9, bonk = -9;
    const padAt = { x: null, z: null };

    function update(dt, frog, time) {
      if (lastHp !== null && frog.hp < lastHp) hit = time;
      lastHp = frog.hp;
      if (frog.spun !== lastSpun) { if (frog.spun !== undefined) bonk = time; lastSpun = frog.spun; }
      const mood = frog.mood, k = frog.dur ? Math.max(0, Math.min(1, 1 - frog.t / frog.dur)) : 0;
      if (mood === 'sit' && was === 'leap') squash = 1;
      was = mood;
      squash = Math.max(0, squash - dt * 2.6);
      const want = mood === 'leap' ? Math.sin(Math.PI * Math.min(1, k * 1.2)) : mood === 'caught' ? .5 + .5 * Math.sin(time * 14) : 0;
      stretch += (want - stretch) * Math.min(1, dt * 14);
      const face = -frog.heading;
      if (turned === null) turned = face;
      turned += Math.atan2(Math.sin(face - turned), Math.cos(face - turned)) * Math.min(1, dt * 7);
      group.position.set(frog.x, 2 + frog.z, frog.y);
      group.rotation.y = turned;
      group.scale.setScalar(scale * (mood === 'caught' ? 1 - Math.max(0, k - .6) * .9 : 1));
      // jelly: it wobbles after it lands, flattens to spring, swells when struck
      const wobble = Math.sin(squash * 14) * squash, crouch = mood === 'crouch' ? Math.sin(k * Math.PI * .5) : 0;
      const breath = Math.sin(time * 2.1 + phase), flinch = Math.max(0, 1 - (time - hit) * 3), tumble = Math.max(0, 1 - (time - bonk) / .8);
      body.scale.set(1 + wobble * .2 + crouch * .1 - stretch * .06, 1 - wobble * .3 - crouch * .24 + stretch * .1 + breath * .016 + flinch * .24, 1 + wobble * .2 + crouch * .12 - stretch * .06);
      body.position.y = tumble > 0 ? .5 * (1 - Math.cos((1 - tumble) * TAU)) : 0;
      body.rotation.z = (mood === 'leap' ? Math.cos(Math.PI * k) * .38 : 0) + (tumble > 0 ? (1 - tumble) * TAU : 0);
      body.rotation.x = mood === 'caught' ? Math.sin(time * 11) * .4 : Math.sin(time * .9 + phase) * .02;
      const sac = mood === 'gape' ? .5 + k : Math.max(0, Math.sin(time * 3.1 + phase)) * .4;
      throat.scale.set(.95 * (1 + sac * .3), .62 * (1 + sac * .5), 1.15 * (1 + sac * .25));
      const open = mood === 'lash' ? 1 : mood === 'gape' ? k : mood === 'caught' ? .8 : 0;
      gape.visible = open > .15; gape.scale.y = .1 + open * .6; smile.visible = !gape.visible;
      tongue.visible = mood === 'lash';
      if (tongue.visible) {
        const out = Math.max(.01, Math.sin(Math.PI * k) * Math.max(0, (frog.reach || 180) / scale - .9));
        rope.scale.y = out; rope.position.x = out / 2; tip.position.x = out;
      }
      const shut = ((time + phase) % blink) < .13 || flinch > .3 || squash > .7;
      for (const lid of lids) lid.scale.y = shut ? 1.06 : sleepy && mood === 'sit' ? .55 : .05;
      // legs: tucked round at rest, shot out behind in the air
      for (const { hip, shin, foot, side } of hind) {
        hip.position.set(-.3 - stretch * .4, .3, side * (.7 * wide - stretch * .2));
        hip.rotation.y = side * stretch * .5;
        shin.position.set(.1 - stretch * .2, -.16, side * (.14 - stretch * .08));
        shin.rotation.y = -side * (.25 + stretch * 2.7) + (mood === 'caught' ? Math.sin(time * 17 + side) * .5 : 0);
        foot.position.set(.54, -.04, 0);
      }
      for (const { arm, hand, side } of fore) {
        arm.rotation.set(-side * (.12 + stretch * .9), 0, -stretch * 1.1);
        hand.position.set(.06, -.34, 0);
      }
      for (const [i, hang] of sway.entries()) hang.rotation.set(Math.sin(time * 2.4 + i) * .14 + stretch * .5, 0, Math.sin(time * 1.9 + i * 2) * .14);
      irons.forEach((iron, i) => { iron.visible = i < frog.maxHp - frog.hp; });
      // the pad: left where it took off
      const at = mood === 'leap' || mood === 'crouch' ? frog.from : [frog.x, frog.y];
      if (mood !== 'caught') { padAt.x = at[0]; padAt.z = at[1]; }
      if (padAt.x !== null) pad.position.set(padAt.x, .9 + Math.sin(time * 1.4 + phase) * .5 - squash * 2, padAt.z);
      pad.scale.setScalar(opts.size * .7);
      pad.rotation.y = phase;
    }

    return { group, pad, update, dispose() { for (const thing of owned) thing.dispose(); } };
  }

  return { build };
})();
