// The martial-arts frogs: squat, smug and very sure of themselves. One body plan; coat, face, jacket and headgear are
// grown from each seed. They sit like little old masters, rest chin on hand, stick their tongues out, and chop and kick.
// HushFrogs.build(T, { seed, size, fancy }) -> { group, pad, update(dt, frog, time), dispose() }
globalThis.HushFrogs = (() => {
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  // Each kind: coat, blotches, belly, lips, the face it pulls, what it wears.
  const KINDS = {
    master:  { back: '#8ea83a', patch: '#5c7428', belly: '#eee0a0', lips: '#c9b45a', face: 'smug',    gi: '#e8e2d0', belt: '#20242a', head: 'knot' },
    doubter: { back: '#b9c25c', patch: '#86903c', belly: '#f0eab0', lips: '#c8b868', face: 'deadpan', gi: null,      belt: null,      head: 'none' },
    grump:   { back: '#b8502c', patch: '#6c2c1c', belly: '#eccb90', lips: '#7a2c18', face: 'grump',   gi: '#2c3038', belt: '#c8a040', head: 'none' },
    brat:    { back: '#4f9a3c', patch: '#2f6a2c', belly: '#f2d466', lips: '#c89030', face: 'blep',    gi: null,      belt: '#d8602c', head: 'hood' },
    monk:    { back: '#5c98a0', patch: '#3a6c80', belly: '#e8dcb0', lips: '#2c5058', face: 'smug',    gi: '#d88a28', belt: '#7a3418', head: 'beads' },
    drifter: { back: '#8c6c9c', patch: '#5c4470', belly: '#e8d4c0', lips: '#54305c', face: 'grump',   gi: '#4c6450', belt: '#2a2018', head: 'straw' },
    // the fancy ones
    champion:{ back: '#e87c74', patch: '#b84c58', belly: '#fce4c4', lips: '#a83848', face: 'smug',    gi: '#f4ecd8', belt: '#d8a020', head: 'knot', gold: true },
    elder:   { back: '#5a8a7a', patch: '#38605c', belly: '#dce8c0', lips: '#2c4a48', face: 'deadpan', gi: '#8a2c34', belt: '#e0b848', head: 'straw', gold: true },
  };
  const PLAIN = ['master', 'doubter', 'grump', 'brat', 'monk', 'drifter'], FANCY = ['champion', 'elder'];
  function random(seed) {
    let s = Math.imul((seed >>> 0) ^ 0x9e3779b9, 2654435761) >>> 0 || 1;   // neighbouring seeds must not look alike
    s = (s ^ (s >>> 15)) >>> 0;
    return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
  }

  // The hide: u runs round (.5 is the front), v from crown to under-side.
  function skin(T, kind, rnd, front) {
    const c = document.createElement('canvas'); c.width = 256; c.height = 128;
    const g = c.getContext('2d');
    g.fillStyle = kind.back; g.fillRect(0, 0, 256, 128);
    const blot = (x, y, rx, ry, color, alpha = 1) => {
      g.globalAlpha = alpha; g.fillStyle = color;
      for (const wrap of [-256, 0, 256]) { g.beginPath(); g.ellipse(x + wrap, y, rx, ry, 0, 0, TAU); g.fill(); }
      g.globalAlpha = 1;
    };
    for (let i = 0; i < 14; i++) blot(rnd() * 256, rnd() * 70, 5 + rnd() * 12, 4 + rnd() * 9, kind.patch, .8);
    blot(128, front[0], front[1], front[2], kind.belly, .55); blot(128, front[0] + 2, front[1] - 5, front[2] - 4, kind.belly);
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = T.RepeatWrapping; return t;
  }

  function build(T, opts) {
    const rnd = random(opts.seed), pool = opts.fancy ? FANCY : PLAIN;
    const kind = KINDS[pool[Math.floor(rnd() * pool.length)]];
    const owned = [];
    const mat = params => { const m = new T.MeshLambertMaterial(params); owned.push(m); return m; };
    const lit = (color, glow = .3, more = {}) => mat({ color, emissive: new T.Color(color), emissiveIntensity: glow, ...more });
    const painted = front => { const map = skin(T, kind, rnd, front); owned.push(map); return mat({ map, emissive: new T.Color('#ffffff'), emissiveMap: map, emissiveIntensity: .32 }); };
    const hide = painted([100, 62, 52]), face = painted([112, 74, 44]);
    const limb = lit(kind.back), dark = lit(kind.patch, .25), lips = lit(kind.lips, .3), toe = lit(kind.belly, .28);
    const black = mat({ color: '#17100a' }), white = lit('#fdf6e2', .55), pink = lit('#e8708c', .3);
    const mesh = (geo, material, parent, x = 0, y = 0, z = 0) => {
      const m = new T.Mesh(geo, material); m.position.set(x, y, z); m.castShadow = true; parent.add(m); owned.push(geo); return m;
    };
    const ball = (r, material, parent, x, y, z, sx = 1, sy = 1, sz = 1, seg = 12) => {
      const m = mesh(new T.SphereGeometry(r, seg, Math.max(6, seg - 4)), material, parent, x, y, z); m.scale.set(sx, sy, sz); return m;
    };
    const stick = (r, long, material, parent) => { const m = mesh(new T.CapsuleGeometry(r, long, 3, 8), material, parent, long / 2, 0, 0); m.rotation.z = Math.PI / 2; return m; };

    // Built at about one unit = half its length, facing +x, then scaled.
    const group = new T.Group(), body = new T.Group(); group.add(body);
    // ---- belly and jacket -----------------------------------------------------------------------------------------
    ball(1, hide, body, 0, .62, 0, .66, .62, .76, 28);
    if (kind.gi) {
      const cloth = lit(kind.gi, .22, { side: T.DoubleSide });
      const coat = mesh(new T.SphereGeometry(1, 28, 10, Math.PI + .62, TAU - 1.24, Math.PI * .16, Math.PI * .5), cloth, body, 0, .63, 0);
      coat.scale.set(.7, .66, .8);
    }
    if (kind.belt) {
      const band = lit(kind.belt, .25), ring = mesh(new T.TorusGeometry(1, .09, 6, 30), band, body, 0, .4, 0);
      ring.rotation.x = Math.PI / 2; ring.scale.set(.63, .73, .8);
      ball(.1, band, body, .66, .4, 0, .8, 1, 1.2, 8);
      for (const side of [-1, 1]) mesh(new T.BoxGeometry(.05, .34, .09), band, body, .69, .24, side * .09).rotation.x = -side * .35;
    }
    // ---- the head, and the face it pulls --------------------------------------------------------------------------
    const head = new T.Group(); head.position.set(.1, 1.3, 0); body.add(head);
    const A = .66, B = .55, C = .88;
    ball(1, face, head, 0, 0, 0, A, B, C, 30);
    const on = (yaw, pitch, out = 1) => new T.Vector3(Math.cos(pitch) * Math.cos(yaw) * A * out, Math.sin(pitch) * B * out, Math.cos(pitch) * Math.sin(yaw) * C * out);
    const smug = kind.face === 'smug' || kind.face === 'blep';
    // great soft cheeks
    for (const side of [-1, 1]) {
      const at = on(side * 1.02, -.34, .86);
      ball(smug ? .33 : .25, face, head, at.x, at.y, at.z, 1, .82, 1, 16);
      if (smug) { const b = on(side * .82, -.2, 1.17); ball(.09, lit('#f08878', .4), head, b.x, b.y, b.z, .35, .6, 1, 8); }
    }
    // the eyes stand up on the crown
    const eyes = [];
    const R = kind.face === 'deadpan' ? .235 : .205;
    for (const side of [-1, 1]) {
      const e = new T.Group(); e.position.set(.3, .46, side * .38); e.rotation.y = -side * .24; e.rotation.z = .12; head.add(e);
      ball(R * 1.16, limb, e, -R * .28, -R * .1, 0, 1, 1, 1, 14);
      ball(R, white, e, 0, 0, 0, .9, 1, 1, 16);
      const pupil = ball(kind.face === 'deadpan' ? R * .2 : R * .3, black, e, R * .86, -R * .08, 0, .5, kind.face === 'deadpan' ? 1 : .55, kind.face === 'deadpan' ? 1 : 1.6, 8);
      const lid = mesh(new T.SphereGeometry(R * 1.09, 18, 8, 0, TAU, 0, Math.PI * .5), limb, e);
      const rim = mesh(new T.TorusGeometry(R * 1.09, R * .09, 5, 20, Math.PI), dark, lid); rim.rotation.set(Math.PI / 2, 0, -Math.PI / 2, 'XYZ');
      // closed with laughing: an upturned line
      const shutLine = mesh(new T.TorusGeometry(R * .55, R * .09, 5, 12, Math.PI), black, e, R * 1.12, -R * .1, 0); shutLine.rotation.y = Math.PI / 2; shutLine.visible = false;
      eyes.push({ lid, pupil, shutLine, side });
    }
    for (const side of [-1, 1]) { const n = on(side * .09, .22, 1.01); ball(.028, black, head, n.x, n.y, n.z); }
    // one long mouth from cheek to cheek
    const bend = t => kind.face === 'grump' ? -.14 - .34 * t * t : kind.face === 'deadpan' ? -.13 - .02 * t * t : -.3 + .24 * t * t + .07 * t;
    const curve = new T.CatmullRomCurve3(Array.from({ length: 13 }, (_, i) => { const t = i / 6 - 1; return on(t * .98, bend(t), 1.035); }));
    const lipR = kind.face === 'deadpan' ? .065 : .036;
    mesh(new T.TubeGeometry(curve, 30, lipR, 7), lips, head);
    for (const t of [-1, 1]) { const p = on(t * .98, bend(t), 1.035); ball(lipR, lips, head, p.x, p.y, p.z); }
    if (kind.face === 'deadpan') mesh(new T.TubeGeometry(new T.CatmullRomCurve3(curve.points.map(p => p.clone().multiplyScalar(1.03))), 30, .012, 5), black, head);
    // wide open, for a shout
    const gape = ball(.2, lit('#7a2030', .2), head, on(0, -.3, .96).x, on(0, -.3, .96).y, 0, .5, .7, 1.5); gape.visible = false;
    // the tongue it sticks out at you
    const blep = new T.Group(); const bp = on(.18, bend(.18), 1.03); blep.position.copy(bp); head.add(blep);
    ball(.1, pink, blep, .08, -.09, 0, .7, 1.25, 1, 10); blep.visible = false;
    // ---- headgear -------------------------------------------------------------------------------------------------
    const sway = [];
    if (kind.head === 'knot') {
      const hair = lit('#2a2420', .15), tie = lit('#c8382c', .3);
      ball(.17, hair, head, -.2, .6, 0, 1, .9, 1); ball(.1, hair, head, -.3, .78, 0);
      mesh(new T.TorusGeometry(.1, .035, 5, 12), tie, head, -.26, .7, 0).rotation.x = Math.PI / 2;
      for (const side of [-1, 1]) { const h = new T.Group(); h.position.set(-.34, .68, side * .06); head.add(h); mesh(new T.BoxGeometry(.42, .03, .09), tie, h, -.2, 0, 0); h.rotation.y = side * .4; sway.push(h); }
    } else if (kind.head === 'straw') {
      const straw = lit('#d8b45c', .25), h = new T.Group(); h.position.set(-.3, .52, 0); h.rotation.z = .5; head.add(h);
      mesh(new T.ConeGeometry(.66, .28, 18, 1, true), lit('#d8b45c', .25, { side: T.DoubleSide }), h, 0, .12, 0);
      mesh(new T.TorusGeometry(.66, .025, 5, 24), straw, h, 0, -.02, 0).rotation.x = Math.PI / 2;
      mesh(new T.TorusGeometry(.24, .03, 5, 16), lit('#8a2c24', .25), h, 0, .17, 0).rotation.x = Math.PI / 2;
    } else if (kind.head === 'hood') {
      // a frog in a frog hood
      const cloth = lit('#2f7a3a', .22, { side: T.DoubleSide });
      const hood = mesh(new T.SphereGeometry(1, 24, 10, -1.75, 3.5, 0, Math.PI * .68), cloth, head, -.06, .03, 0); hood.scale.set(A * 1.12, B * 1.14, C * 1.1);
      for (const side of [-1, 1]) { ball(.13, cloth, head, -.3, .6, side * .34); ball(.055, black, head, -.19, .64, side * .34); }
    } else if (kind.head === 'beads') {
      const bead = lit('#7a4a24', .2);
      for (let i = 0; i < 13; i++) { const a = -1.9 + i * .317; ball(.085, bead, body, Math.cos(a) * .66, 1.0 - Math.cos(a) * .2, Math.sin(a) * .72); }
    }
    if (kind.gold) { const c = lit('#f4c440', .5); for (const side of [-1, 1]) mesh(new T.TorusGeometry(.085, .025, 6, 12), c, head, -.02, -.06, side * (C + .02)); }
    // a fighting staff across the back of some
    if (rnd() < .4 && kind.gi) {
      const staff = new T.Group(); staff.position.set(-.66, .95, 0); staff.rotation.x = .85; body.add(staff);
      mesh(new T.CylinderGeometry(.045, .045, 2.1, 6), lit('#8a5c30', .2), staff);
      for (const y of [-.9, .9]) mesh(new T.CylinderGeometry(.06, .06, .18, 6), lit('#b83028', .3), staff, 0, y, 0);
    }
    // ---- arms and legs, jointed -----------------------------------------------------------------------------------
    const paw = (parent, r) => {
      ball(r, toe, parent, 0, 0, 0, 1.2, .55, 1.1, 10);
      for (let i = -1; i <= 1; i++) ball(r * .48, toe, parent, r * (1.25 - Math.abs(i) * .25), 0, i * r * .8, 1.3, .65, .8, 8);
    };
    const hind = [], fore = [];
    for (const side of [-1, 1]) {
      const hip = new T.Group(); hip.position.set(-.16, .42, side * .6); body.add(hip);
      ball(.27, limb, hip, .25, 0, 0, 1.3, .85, .8, 14);
      const knee = new T.Group(); knee.position.set(.55, 0, 0); hip.add(knee);
      ball(.14, limb, knee, 0, 0, 0); stick(.11, .5, limb, knee);
      const foot = new T.Group(); foot.position.set(.55, 0, 0); knee.add(foot); paw(foot, .19);
      hind.push({ hip, knee, foot, side });
      const shoulder = new T.Group(); shoulder.position.set(.22, .98, side * .68); body.add(shoulder);
      ball(.14, kind.gi ? lit(kind.gi, .22) : limb, shoulder, 0, 0, 0);
      const upper = new T.Group(); upper.rotation.z = -Math.PI / 2; shoulder.add(upper); stick(.095, .36, limb, upper);
      const elbow = new T.Group(); elbow.position.set(0, -.4, 0); shoulder.add(elbow);
      const lower = new T.Group(); lower.rotation.z = -Math.PI / 2; elbow.add(lower); stick(.08, .34, limb, lower);
      const hand = new T.Group(); hand.position.set(0, -.4, 0); elbow.add(hand); paw(hand, .13);
      fore.push({ shoulder, elbow, hand, side });
    }
    // the tongue lash
    const tongue = new T.Group(); tongue.position.copy(on(0, -.2, .95)); head.add(tongue); tongue.visible = false;
    const rope = mesh(new T.CylinderGeometry(.06, .08, 1, 8), pink, tongue, .5, 0, 0); rope.rotation.z = -Math.PI / 2;
    const tip = ball(.15, pink, tongue, 1, 0, 0, 1, .85, 1, 10);
    // the star a blow leaves
    const star = new T.Group(); body.add(star); star.visible = false;
    const flash = new T.MeshBasicMaterial({ color: '#fff0a0', transparent: true, depthTest: false }); owned.push(flash);
    for (let i = 0; i < 4; i++) { const ray = mesh(new T.ConeGeometry(.09, .62, 4), flash, star); const a = i * Math.PI / 2 + .4; ray.position.set(0, Math.cos(a) * .36, Math.sin(a) * .36); ray.rotation.x = a; ray.renderOrder = 12; ray.castShadow = false; }
    // irons stuck in its back, drawn like little flags so nobody minds
    const irons = [], flag = lit('#e8503c', .4);
    for (let i = 0; i < 5; i++) {
      const a = 2.2 + i * .9, x = Math.cos(a) * .55, z = Math.sin(a) * .65, iron = new T.Group(); iron.position.set(x, 1.05, z); body.add(iron);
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

    // ---- moving ---------------------------------------------------------------------------------------------------
    const phase = rnd() * 9, scale = opts.size * .64, thinker = kind.face === 'deadpan' || rnd() < .15;
    let stretch = 0, squash = 0, was = 'sit', turned = null, lastHp = null, lastSpun = null, hit = -9, bonk = -9;
    const padAt = { x: null, z: null };
    const mix = (a, b, t) => a + (b - a) * t;

    function update(dt, frog, time) {
      if (lastHp !== null && frog.hp < lastHp) hit = time;
      lastHp = frog.hp;
      if (frog.spun !== lastSpun) { if (frog.spun !== undefined) bonk = time; lastSpun = frog.spun; }
      const mood = frog.mood, k = frog.dur ? clamp(1 - frog.t / frog.dur, 0, 1) : 0;
      if (mood === 'sit' && was === 'leap') squash = 1;
      was = mood;
      squash = Math.max(0, squash - dt * 2.6);
      const want = mood === 'leap' ? Math.sin(Math.PI * Math.min(1, k * 1.2)) : mood === 'caught' ? .5 + .5 * Math.sin(time * 14) : 0;
      stretch += (want - stretch) * Math.min(1, dt * 14);
      // sitting about, they turn to face whoever is looking: you should get the full benefit of the expression
      const turnTo = mood === 'sit' || mood === 'gape' && kind.face !== 'grump' ? -Math.PI / 2 + Math.sin(phase * 7) * .55 : -frog.heading;
      if (turned === null) turned = turnTo;
      turned += Math.atan2(Math.sin(turnTo - turned), Math.cos(turnTo - turned)) * Math.min(1, dt * 7);
      const board = mood === 'board', strike = mood === 'strike', kick = frog.move === 'kick';
      // the blow lands in the first third; the rest is holding the pose, very pleased with itself
      const swing = strike ? Math.min(1, k * 3) : 0, ready = board ? Math.min(1, k * 2.5) : 0;
      group.position.set(frog.x, 2 + frog.z, frog.y);
      group.rotation.y = turned;
      group.scale.setScalar(scale * (mood === 'caught' ? 1 - Math.max(0, k - .6) * .9 : 1));
      const wobble = Math.sin(squash * 14) * squash, crouch = mood === 'crouch' ? Math.sin(k * Math.PI * .5) : 0;
      const breath = Math.sin(time * 2.1 + phase), flinch = Math.max(0, 1 - (time - hit) * 3), tumble = Math.max(0, 1 - (time - bonk) / .8);
      body.scale.set(1 + wobble * .2 + crouch * .1 - stretch * .06, 1 - wobble * .3 - crouch * .22 + stretch * .1 + breath * .014 + flinch * .24, 1 + wobble * .2 + crouch * .12 - stretch * .06);
      body.position.y = tumble > 0 ? .5 * (1 - Math.cos((1 - tumble) * TAU)) : board && kick ? ready * .18 : strike && kick ? .32 * (1 - k * .5) : 0;
      body.rotation.z = (mood === 'leap' ? Math.cos(Math.PI * k) * .36 : 0) + (tumble > 0 ? (1 - tumble) * TAU : 0) +
        (kick ? ready * .32 + swing * .5 : (board ? ready * .24 : 0) - swing * .42);
      body.rotation.x = mood === 'caught' ? Math.sin(time * 11) * .4 : Math.sin(time * .9 + phase) * .02;
      // what it does while waiting: chin on hand, a slow knowing nod, a raspberry
      const idle = mood === 'sit', mull = idle && thinker && ((time + phase) % 9) < 5.5;
      const nod = idle && smug && ((time * .5 + phase) % 6) < 1.6, raspberry = idle && ((time + phase * 1.7) % 7) < 1.1 && kind.face !== 'deadpan';
      // chin up: the camera is high above, and the whole face has to be turned to it (it also reads as looking down their nose)
      const chin = idle || board || mood === 'gape' || mood === 'lash' ? .72 : strike ? .5 : mood === 'crouch' ? .45 : .2;
      head.rotation.z += (chin + (nod ? .14 + Math.sin(time * 9) * .05 : 0) - head.rotation.z) * Math.min(1, dt * 9);
      head.rotation.x = mull ? .14 : nod ? -.1 : 0;
      const shout = strike || mood === 'gape' || mood === 'caught' || mood === 'lash';
      gape.visible = shout; blep.visible = !shout && (raspberry || kind.face === 'blep') && mood !== 'leap';
      blep.rotation.x = raspberry ? Math.sin(time * 30) * .25 : 0;
      tongue.visible = mood === 'lash';
      if (tongue.visible) {
        const out = Math.max(.01, Math.sin(Math.PI * k) * Math.max(0, (frog.reach || 180) / scale - .9));
        rope.scale.y = out; rope.position.x = out / 2; tip.position.x = out;
      }
      // eyes: how far the lid has rolled down. 0 is half shut, up is wide, down is shut.
      const laughing = nod || (strike && smug) || flinch > .3;
      const open = kind.face === 'deadpan' ? .85 : kind.face === 'grump' ? .04 : -.1;
      const blink = ((time + phase) % 3.4) < .12 || squash > .7;
      for (const { lid, pupil, shutLine, side } of eyes) {
        lid.rotation.set(kind.face === 'grump' ? -side * .6 : 0, 0, laughing || blink ? -1.55 : mood === 'leap' ? .7 : open);
        lid.visible = !laughing; pupil.visible = !laughing; shutLine.visible = laughing;
      }
      // legs: folded at rest, thrown out behind in the air, one thrust forward to kick
      for (const { hip, knee, foot, side } of hind) {
        const kicking = kick && side === (frog.seat > 0 ? 1 : -1) && (board || strike);
        let hz = mix(.6, 3.0, stretch), hy = -side * mix(.5, 0, stretch), kz = mix(-2.5, -.1, stretch), fz = mix(1.9, 0, stretch);
        if (kicking && board) { hz = mix(hz, 1.05, ready); kz = mix(kz, -2.7, ready); }
        if (kicking && strike) { hz = mix(1.05, .25, swing); kz = mix(-2.7, -.05, swing); fz = 1.3; hy = 0; }
        if (mood === 'caught') kz += Math.sin(time * 17 + side) * .6;
        hip.rotation.set(0, hy, hz); knee.rotation.z = kz; foot.rotation.z = fz;
      }
      for (const { shoulder, elbow, hand, side } of fore) {
        let z = .5, ez = .5, x = -side * .16;
        if (mull && side === -1) { z = .95; ez = 1.95; x = .3; }
        if (mood === 'leap') { z = mix(z, 2.1, stretch); ez = mix(ez, .1, stretch); x = -side * .5; }
        const chopping = !kick && side === 1;
        if (board) { if (chopping) { z = mix(z, 2.95, ready); ez = mix(ez, .5, ready); x = -.1; } else { z = mix(z, 1.3, ready); ez = mix(ez, 1.4, ready); } }
        if (strike) { if (chopping) { z = mix(2.95, .95, swing); ez = mix(.5, .05, swing); x = .12; } else { z = kick ? 2.2 : .4; ez = kick ? .3 : 1.6; x = -side * .7; } }
        if (mood === 'caught') { z = 2.4 + Math.sin(time * 15 + side * 2) * .6; x = -side * .6; }
        shoulder.rotation.set(x, 0, z); elbow.rotation.z = ez; hand.rotation.z = -z - ez > -2 ? 0 : -.4;
      }
      star.visible = strike && k < .7;
      if (star.visible) { star.position.set(kick ? 1.75 : 1.55, kick ? .8 : .95, kick ? (frog.seat > 0 ? .4 : -.4) : .55); star.scale.setScalar(.6 + swing * .8); star.rotation.x = time * 6; flash.opacity = 1 - Math.max(0, k - .35) * 2.8; }
      for (const [i, h] of sway.entries()) { h.rotation.z = Math.sin(time * 3 + i * 2) * .16 - stretch * .3; }
      irons.forEach((iron, i) => { iron.visible = i < frog.maxHp - frog.hp; });
      // the pad: left where it took off, and none under one that is aboard
      const at = mood === 'leap' || mood === 'crouch' ? frog.from : [frog.x, frog.y];
      if (mood !== 'caught' && !board && !strike) { padAt.x = at[0]; padAt.z = at[1]; }
      pad.visible = !board && !strike;
      if (padAt.x !== null) pad.position.set(padAt.x, .9 + Math.sin(time * 1.4 + phase) * .5 - squash * 2, padAt.z);
      pad.scale.setScalar(opts.size * .7);
      pad.rotation.y = phase;
    }

    return { group, pad, update, dispose() { for (const thing of owned) thing.dispose(); } };
  }

  return { build };
})();
