// The great frogs: round, soft and large. One body plan; coat, markings, eyes and hat are grown from each seed.
// HushFrogs.build(T, { seed, size, fancy }) -> { group, pad, update(dt, frog, time), dispose() }
globalThis.HushFrogs = (() => {
  const TAU = Math.PI * 2;
  // Each kind is one of the owner's drawings, copied as closely as a small model allows. Nothing added of our own.
  const KINDS = {
    // two round soft frogs leaning together: ringed brown eyes, peach belly, rosy sides, teal blotches
    olive:  { back: '#b4b46c', patch: '#8cb490', belly: '#f2d8a4', blush: '#e89c84', ring: '#eac766', pupil: '#3c2415', eye: .26, lid: 1.3 },
    sage:   { back: '#8cac7c', patch: '#6c9c8c', belly: '#f4d49c', blush: '#de9880', ring: '#f0d47c', pupil: '#3c2415', eye: .26, lid: 1.3 },
    // bright green with great amber eyes shut to a single line
    content:{ back: '#4f8e22', patch: '#8ab82c', belly: '#f0c864', blush: null, ring: '#f6ae08', pupil: '#2a1a02', eye: .3, lid: null, dash: true },
    // the heavy-lidded olive loaf
    loaf:   { back: '#6e7228', patch: '#5a5c1c', belly: '#d8cc88', blush: null, ring: '#8a8a30', pupil: '#180c20', eye: .24, lid: .72, glint: true },
    // teal, red-eyed, wearing a lily pad with a gold crest
    cape:   { back: '#76aa94', patch: '#4c8478', belly: '#c4cc98', blush: null, ring: '#8a2c1c', pupil: '#2a0804', eye: .17, lid: 1.3, hat: 'leaf', toe: '#2c5450', nail: '#c8482c' },
    // coral pedlar under a wide hat hung with little bottles, in a blue shawl
    pedlar: { back: '#e87a5c', patch: '#d05c54', belly: '#f49cb0', blush: '#f4a878', ring: '#f2c23c', pupil: '#241408', eye: .2, lid: 1.2, hat: 'parasol' },
    // the verdigris mushroom, sparkling
    agaric: { back: '#3c7a86', patch: '#2c5a74', belly: '#6cb0a0', blush: null, ring: '#d8e84c', pupil: '#14242a', eye: .19, lid: .9, hat: 'mushroom', toe: '#b4e0a0', stars: '#e4f498' },
    // the horned one with a belly of scales
    horned: { back: '#b4541e', patch: '#46261a', belly: '#e6d0a0', blush: null, ring: '#f2c030', pupil: '#1c0e04', eye: .2, lid: .7, hat: 'horns', toe: '#eca828', scales: true, slit: true },
  };
  const PLAIN = ['olive', 'sage', 'olive', 'sage', 'content', 'loaf', 'cape', 'horned'], FANCY = ['pedlar', 'agaric'];
  function random(seed) {
    let s = Math.imul((seed >>> 0) ^ 0x9e3779b9, 2654435761) >>> 0 || 1;   // neighbouring seeds must not look alike
    s = (s ^ (s >>> 15)) >>> 0;
    return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
  }

  // u runs round the body (.5 is the face), v from crown (top of the canvas) to belly.
  function skin(T, kind, rnd) {
    const c = document.createElement('canvas'); c.width = 512; c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = kind.back; g.fillRect(0, 0, 512, 256);
    const blot = (x, y, rx, ry, color, alpha = 1) => {
      g.globalAlpha = alpha; g.fillStyle = color;
      for (const wrap of [-512, 0, 512]) { g.beginPath(); g.ellipse(x + wrap, y, rx, ry, 0, 0, TAU); g.fill(); }
      g.globalAlpha = 1;
    };
    // soft watercolour patches, then a few clear round spots down the back
    for (let i = 0; i < 36; i++) blot(rnd() * 512, rnd() * 170, 14 + rnd() * 30, 10 + rnd() * 22, kind.patch, .16);
    for (let i = 0; i < 9; i++) { const x = 420 + rnd() * 185, r = 7 + rnd() * 11; blot(x % 512, 40 + rnd() * 90, r, r * .85, kind.patch, .75); }
    if (kind.stars) for (let i = 0; i < 46; i++) {
      const x = rnd() * 512, y = 20 + rnd() * 160, r = 4 + rnd() * 7; g.fillStyle = kind.stars; g.beginPath();
      for (let k = 0; k < 8; k++) { const a = k / 8 * TAU, d = k % 2 ? r * .3 : r; g.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); }
      g.fill();
    }
    // the big pale front, from just under the mouth down
    blot(256, 190, 118, 112, kind.belly, .5); blot(256, 194, 108, 106, kind.belly);
    if (kind.scales) for (let row = 0; row < 8; row++) for (let col = -4; col <= 4; col++) {
      const x = 256 + col * 19 + (row % 2) * 9.5, y = 122 + row * 14;
      if (Math.hypot((x - 256) / 90, (y - 200) / 96) > .95) continue;
      g.strokeStyle = '#a87c48'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(x - 9, y - 5); g.quadraticCurveTo(x, y + 14, x + 9, y - 5); g.stroke();
    }
    if (kind.blush) for (const x of [164, 348]) { blot(x, 118, 30, 20, kind.blush, .45); blot(x, 118, 19, 13, kind.blush, .75); }
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = T.RepeatWrapping; return t;
  }

  function build(T, opts) {
    const rnd = random(opts.seed), pool = opts.fancy ? FANCY : PLAIN;
    const kind = KINDS[pool[Math.floor(rnd() * pool.length)]], hat = kind.hat || 'none';
    const owned = [], map = skin(T, kind, rnd); owned.push(map);
    const mat = (params) => { const m = new T.MeshLambertMaterial(params); owned.push(m); return m; };
    const lit = (color, glow) => mat({ color, emissive: new T.Color(color), emissiveIntensity: glow });
    const hide = mat({ map, emissive: new T.Color('#ffffff'), emissiveMap: map, emissiveIntensity: .34 });
    const limb = lit(kind.back, .32), dark = lit(kind.patch, .28), pale = lit(kind.belly, .38), ring = lit(kind.ring, .45);
    const toes = kind.toe ? lit(kind.toe, .12) : limb, nails = kind.nail ? lit(kind.nail, .2) : null;
    const black = mat({ color: kind.pupil }), white = lit('#fff6e8', .6), pink = lit('#e8849c', .12);
    const mesh = (geo, material, parent, x = 0, y = 0, z = 0) => {
      const m = new T.Mesh(geo, material); m.position.set(x, y, z); m.castShadow = true; parent.add(m); owned.push(geo); return m;
    };
    const ball = (r, material, parent, x, y, z, sx = 1, sy = 1, sz = 1, seg = 12) => {
      const m = mesh(new T.SphereGeometry(r, seg, Math.max(6, seg - 3)), material, parent, x, y, z); m.scale.set(sx, sy, sz); return m;
    };

    // Everything is built at one unit = half the frog's length, facing +x, then scaled.
    const group = new T.Group(), body = new T.Group(); group.add(body);
    const wide = 1.02 + rnd() * .1, tall = .74 + rnd() * .08;
    // a soft dome: head and body are one, spreading where it rests
    const trunk = ball(.86, hide, body, 0, tall * .84, 0, 1, tall / .86, wide, 32);
    const p = trunk.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), flare = y < 0 ? 1 + .13 * Math.sin(Math.min(1, -y / .86) * Math.PI * .8) : 1;
      p.setXYZ(i, x * flare, y < -.5 ? -.5 + (y + .5) * .45 : y, p.getZ(i) * flare);
    }
    trunk.geometry.computeVertexNormals();
    const head = new T.Group(); head.position.set(0, tall * .84, 0); body.add(head);
    // a point on the dome's skin: `yaw` round from the nose, `pitch` up from the waist
    const on = (yaw, pitch, out = 1) => [Math.cos(pitch) * Math.cos(yaw) * .86 * out, Math.sin(pitch) * tall * out, Math.cos(pitch) * Math.sin(yaw) * .86 * wide * out];
    const throat = ball(.36, pale, head, .46, -.34, 0, .95, .6, 1.2, 16);

    // eyes set wide on the front of the crown
    const lids = [], eyeR = kind.eye, up = new T.Vector3(0, 1, 0), look = new T.Vector3();
    for (const side of [-1, 1]) {
      const [x, y, z] = on(side * .6, .74, .98), e = new T.Group(); e.position.set(x, y, z); head.add(e);
      ball(eyeR * 1.14, limb, e, -eyeR * .26, -eyeR * .18, 0, 1, 1, 1, 16);
      const gaze = new T.Group(); e.add(gaze); gaze.quaternion.setFromUnitVectors(up, look.set(.74, .66, side * .2).normalize());
      ball(eyeR, ring, gaze, 0, 0, 0, 1, .86, 1, 18);
      if (kind.dash) mesh(new T.BoxGeometry(eyeR * .13, eyeR * .1, eyeR * 1.05), black, gaze, 0, eyeR * .87, 0);
      else if (kind.slit) ball(eyeR * .5, black, gaze, 0, eyeR * .55, 0, .34, .68, 1.2, 12);
      else ball(eyeR * .68, black, gaze, 0, eyeR * .42, 0, 1, .7, 1, 16);
      if (kind.glint) mesh(new T.BoxGeometry(eyeR * .18, eyeR * .05, eyeR * .18), white, gaze, eyeR * .2, eyeR * .92, -side * eyeR * .16);
      // the lid is a half shell that rolls forward over the eye
      const lid = mesh(new T.SphereGeometry(eyeR * 1.07, 18, 8, 0, TAU, 0, Math.PI * .5), limb, e, 0, 0, 0);
      lids.push(lid);
    }
    // a tiny mouth and two dots of nose, between the eyes
    const smile = new T.Group(); head.add(smile);
    for (const side of [-1, 1]) mesh(new T.TorusGeometry(.052, .015, 5, 10, Math.PI * .9), black, smile, ...on(side * .058, .36, 1.014)).rotation.set(0, Math.PI / 2, Math.PI * 1.05, 'YXZ');
    for (const side of [-1, 1]) ball(.017, black, head, ...on(side * .08, .53, 1.008));
    const gape = ball(.13, pink, head, ...on(0, .3, .98)); gape.scale.set(.5, .1, 1.2); gape.visible = false;
    if (hat === 'leaf') for (const side of [-1, 1]) ball(.11, lit('#efebdc', .25), head, ...on(side * 1.12, .42, 1), 1, 1.15, .5);
    // ---- hats ----------------------------------------------------------------------------------------------------
    const crownY = tall * .9, top = new T.Group(); top.position.set(-.2, crownY, 0); head.add(top);
    const sway = [];
    if (hat === 'mushroom') {
      const capColor = '#46ae8a';
      const cap = lit(capColor, .35), spot = lit('#d8f8b0', .6);
      top.position.set(-.42, crownY, 0); top.rotation.z = .3;
      mesh(new T.CylinderGeometry(.14, .2, .24, 10), pale, top, 0, .06, 0);
      const dome = mesh(new T.SphereGeometry(.7, 22, 9, 0, TAU, 0, Math.PI * .5), cap, top, 0, .16, 0); dome.scale.y = .58;
      const gills = mesh(new T.CircleGeometry(.69, 22), dark, top, 0, .16, 0); gills.rotation.x = Math.PI / 2;
      for (let i = 0; i < 18; i++) { const a = i / 18 * TAU; ball(.075, cap, top, Math.cos(a) * .69, .15, Math.sin(a) * .69, 1, .6, 1, 6); }
      for (let i = 0; i < 9; i++) { const a = rnd() * TAU, b = .35 + rnd() * 1.1; ball(.05 + rnd() * .06, spot, top, Math.cos(a) * Math.cos(b) * .7, .16 + Math.sin(b) * .41, Math.sin(a) * Math.cos(b) * .7, 1, .35, 1, 8); }
    } else if (hat === 'parasol') {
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
      // and a blue shawl is for the pedlar, gold crown points for this one
      for (const [yaw, pitch, size] of [[-.75, .95, .2], [.75, .95, .2], [2.4, .8, .17], [-2.4, .8, .17], [3.14, 1.05, .2], [3.14, .55, .16], [1.9, .45, .13], [-1.9, .45, .13]]) {
        const [x, y, z] = on(yaw, pitch, 1.02), h = mesh(new T.ConeGeometry(size * .5, size * 1.5, 6), dark, head, x, y + size * .3, z);
        h.quaternion.setFromUnitVectors(up, look.set(x, y + .5, z).normalize());
      }
    }
    if (hat === 'parasol') {
      const shawl = mat({ color: '#5c8ca8', side: T.DoubleSide, emissive: new T.Color('#24485c'), emissiveIntensity: .3 });
      const wrap = mesh(new T.SphereGeometry(.93, 26, 6, .75, TAU - 1.5, Math.PI * .46, Math.PI * .28), shawl, head, 0, 0, 0); wrap.rotation.y = Math.PI; wrap.scale.set(1.05, tall / .86, wide * 1.05);
    }

    // ---- stubby legs ---------------------------------------------------------------------------------------------
    const hind = [], fore = [];
    const paw = (parent, r) => {
      ball(r, toes, parent, 0, 0, 0, 1.25, .5, 1.1, 10);
      for (let i = -1; i <= 1; i++) {
        ball(r * .44, toes, parent, r * (1.08 - Math.abs(i) * .22), -r * .06, i * r * .68, 1.05, .62, .9, 8);
        if (nails) ball(r * .2, nails, parent, r * (1.5 - Math.abs(i) * .22), -r * .06, i * r * .72, 1, .7, 1, 6);
      }
    };
    for (const side of [-1, 1]) {
      const hip = new T.Group(); hip.position.set(-.3, .3, side * .7 * wide); body.add(hip);
      ball(.36, limb, hip, 0, 0, 0, 1.25, .86, .66, 14);
      ball(.11, dark, hip, -.06, .26, side * .09, 1.2, .4, 1, 8);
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
      body.rotation.z = .24 + (mood === 'leap' ? Math.cos(Math.PI * k) * .38 : 0) + (tumble > 0 ? (1 - tumble) * TAU : 0);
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
      // 0 covers the pupil, more rolls it back; the content one keeps its lines and only squeezes them on a knock
      const open_ = shut ? -.4 : kind.lid ?? 1.5;
      for (const lid of lids) { lid.rotation.z = open_; lid.visible = shut || kind.lid !== null; }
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
