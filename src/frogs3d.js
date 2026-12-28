// The martial toads. Drawn like cel animation: one smooth bell-shaped body with a great jaw, flat clean colour, tiny
// heavy-lidded eyes high up, a very wide thick mouth, a toad's sit and a short open vest. Small, and very sure of themselves.
// HushFrogs.build(T, { seed, size, fancy }) -> { group, pad, update(dt, frog, time), dispose() }
globalThis.HushFrogs = (() => {
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const mix = (a, b, t) => a + (b - a) * t;
  // skin, front (chin and belly), dark (thighs, markings), lip, vest, trim; the face; and what each is known by
  const KINDS = {
    dumpling: { skin: '#f2a88c', front: '#fde6c4', dark: '#b85c58', lip: '#c24a50', vest: '#6c3c6e', trim: '#3c2040', face: 'smug',  mark: 'rings', cheeks: 1 },
    brick:    { skin: '#c0453a', front: '#ecc894', dark: '#6e2220', lip: '#5c1c1c', vest: '#7a9468', trim: '#3c4c34', face: 'grump', mark: 'bars', warts: 1, scar: 1 },
    jade:     { skin: '#5cb888', front: '#eef0c4', dark: '#2c6450', lip: '#2e5c3c', vest: '#3a3a44', trim: '#c83c30', face: 'smirk', mark: 'drop', straw: 1 },
    elder:    { skin: '#8c84a8', front: '#e4dce4', dark: '#4c4468', lip: '#3c3050', vest: '#a8342c', trim: '#e8c050', face: 'sage',  mark: 'none', brows: 1, long: 1 },
    indigo:   { skin: '#4a74b4', front: '#cfe4ec', dark: '#24406c', lip: '#1c2e54', vest: '#e89a28', trim: '#7a4210', face: 'grump', mark: 'dots', goggles: 1 },
    lime:     { skin: '#a4cc44', front: '#fbf6d0', dark: '#587c24', lip: '#6c8420', vest: null,      trim: '#e05c34', face: 'smug',  mark: 'rings', cheeks: 1 },
    // the fancy ones
    gold:     { skin: '#e2cfa4', front: '#f2e6c8', dark: '#c8402c', lip: '#b83024', vest: '#c8942c', trim: '#6c1c14', face: 'smirk', mark: 'bars', gold: 1 },
    night:    { skin: '#343c54', front: '#b8c0d0', dark: '#161a28', lip: '#8c2c4c', vest: '#2c7c74', trim: '#e8c050', face: 'sage',  mark: 'drop', gold: 1, long: 1 },
  };
  const PLAIN = ['dumpling', 'brick', 'jade', 'elder', 'indigo', 'lime'], FANCY = ['gold', 'night'];
  function random(seed) {
    let s = Math.imul((seed >>> 0) ^ 0x9e3779b9, 2654435761) >>> 0 || 1;
    s = (s ^ (s >>> 15)) >>> 0;
    return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
  }
  // The one outline of the body, bottom to crown: height, half-depth (nose to back), half-width, how far forward it sits.
  const PROFILE = [
    [0, .02, .02, 0], [.05, .42, .5, 0], [.22, .6, .7, -.02], [.45, .6, .68, -.02], [.66, .52, .62, .02], [.82, .56, .76, .07],
    [.98, .66, .94, .12], [1.14, .65, .9, .12], [1.3, .54, .74, .08], [1.43, .38, .54, .03], [1.52, .2, .3, 0], [1.56, .01, .01, 0],
  ];
  function ring(y) {
    let i = 1;
    while (i < PROFILE.length - 1 && PROFILE[i][0] < y) i++;
    const p = PROFILE[Math.max(0, i - 2)], a = PROFILE[i - 1], b = PROFILE[i], c = PROFILE[Math.min(PROFILE.length - 1, i + 1)];
    const t = clamp((y - a[0]) / Math.max(1e-4, b[0] - a[0]), 0, 1), t2 = t * t, t3 = t2 * t;
    return [1, 2, 3].map(k => .5 * (2 * a[k] + (b[k] - p[k]) * t + (2 * p[k] - 5 * a[k] + 4 * b[k] - c[k]) * t2 + (3 * a[k] - p[k] - 3 * b[k] + c[k]) * t3));
  }

  function build(T, opts) {
    const rnd = random(opts.seed), pool = opts.fancy ? FANCY : PLAIN;
    const kind = KINDS[pool[Math.floor(rnd() * pool.length)]];
    const owned = [];
    const ramp = new T.DataTexture(new Uint8Array([150, 150, 150, 255, 215, 215, 215, 255, 255, 255, 255, 255]), 3, 1, T.RGBAFormat);
    ramp.minFilter = ramp.magFilter = T.NearestFilter; ramp.needsUpdate = true; owned.push(ramp);
    const cel = (color, more = {}) => { const m = new T.MeshToonMaterial({ color, gradientMap: ramp, emissive: new T.Color(color), emissiveIntensity: .08, ...more }); owned.push(m); return m; };
    const flat = color => { const m = new T.MeshBasicMaterial({ color }); owned.push(m); return m; };
    const skin = cel(kind.skin), front = cel(kind.front), dark = cel(kind.dark), lip = cel(kind.lip), trim = cel(kind.trim);
    const white = flat('#fffbee'), black = flat('#1c1208');
    const mesh = (geo, material, parent, x = 0, y = 0, z = 0) => {
      const m = new T.Mesh(geo, material); m.position.set(x, y, z); m.castShadow = true; parent.add(m); owned.push(geo); return m;
    };
    const ball = (r, material, parent, x, y, z, sx = 1, sy = 1, sz = 1) => {
      const m = mesh(new T.SphereGeometry(r, 16, 12), material, parent, x, y, z); m.scale.set(sx, sy, sz); return m;
    };
    const cheek = (th, y) => kind.cheeks ? .2 * Math.exp(-((Math.abs(th) - .95) ** 2) / .1 - ((y - .94) ** 2) / .012) : 0;
    // a point on the skin: `th` round from the nose, `y` up
    const at = (th, y, out = 1) => {
      const [a, c, fwd] = ring(y), puff = 1 + cheek(th, y);
      return new T.Vector3((Math.cos(th) * a * puff + fwd) * out + (out - 1) * .02, y, Math.sin(th) * c * puff * out);
    };
    // The surface between two heights and two angles, a hair proud of the skin if asked.
    function sheet(y0, y1, th0, th1, out, nu, nv, paint) {
      const pos = [], col = [], idx = [], hue = new T.Color();
      for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
        const y = y0 + (y1 - y0) * j / nv, th = th0 + (th1 - th0) * i / nu, p = at(th, y, out);
        pos.push(p.x, p.y, p.z);
        if (paint) { hue.set(paint(th, y)); col.push(hue.r, hue.g, hue.b); }
      }
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + nu + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
      const geo = new T.BufferGeometry();
      geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
      if (paint) geo.setAttribute('color', new T.Float32BufferAttribute(col, 3));
      geo.setIndex(idx); geo.computeVertexNormals();
      return geo;
    }
    const line = (points, r, material, parent) => {
      const curve = new T.CatmullRomCurve3(points);
      mesh(new T.TubeGeometry(curve, points.length * 3, r, 6), material, parent);
      ball(r, material, parent, ...points[0].toArray()); ball(r, material, parent, ...points[points.length - 1].toArray());
    };

    const group = new T.Group(), rig = new T.Group(), body = new T.Group(); group.add(rig); rig.add(body);
    // ---- the body: chin and belly in the pale colour, everything else in the coat ----------------------------------
    const paint = (th, y) => {
      const a = Math.abs(Math.atan2(Math.sin(th), Math.cos(th))), edge = y < .9 ? 1.05 + .2 * Math.sin(y * 4) : 1.3 - (y - .9) * 3;
      return y < 1.0 && a < edge ? kind.front : kind.skin;
    };
    const coat = new T.MeshToonMaterial({ vertexColors: true, gradientMap: ramp, emissive: new T.Color(kind.skin), emissiveIntensity: .03, side: T.DoubleSide }); owned.push(coat);
    mesh(sheet(0, 1.56, -Math.PI, Math.PI, 1, 96, 80, paint), coat, body);
    // the short open vest, with its turned collar
    if (kind.vest) {
      const cloth = cel(kind.vest, { side: T.DoubleSide });
      mesh(sheet(.24, .8, .62, TAU - .62, 1.07, 48, 12), cloth, body);
      line(Array.from({ length: 25 }, (_, i) => at(.62 + (TAU - 1.24) * i / 24, .8, 1.08)), .045, trim, body);
      for (const th of [.62, -.62]) line(Array.from({ length: 7 }, (_, i) => at(th, .24 + .56 * i / 6, 1.08)), .035, trim, body);
    } else line(Array.from({ length: 33 }, (_, i) => at(TAU * i / 32, .36, 1.03)), .06, trim, body);
    // the mark on the belly
    const mark = (cy, pts) => line(pts.map(([th, y]) => at(th, cy + y, 1.025)), .028, dark, body);
    if (kind.mark === 'rings') mark(.42, Array.from({ length: 13 }, (_, i) => [Math.cos(i / 12 * TAU) * .24, Math.sin(i / 12 * TAU) * .12]));
    if (kind.mark === 'bars') for (const y of [.34, .48]) mark(y, [[-.3, .02], [0, -.02], [.3, .02]]);
    if (kind.mark === 'drop') mark(.42, [[0, .16], [-.17, -.02], [-.1, -.11], [.1, -.11], [.17, -.02], [0, .16]]);
    if (kind.mark === 'dots') for (const th of [-.24, 0, .24]) { const p = at(th, .42 + (th ? 0 : .08), 1.01); ball(.05, dark, body, p.x, p.y, p.z, .4, 1, 1); }
    if (kind.warts) for (let i = 0; i < 16; i++) { const th = Math.PI + (rnd() - .5) * 3.4, y = .5 + rnd() * .9, p = at(th, y, .99); ball(.06 + rnd() * .05, dark, body, p.x, p.y, p.z); }
    // ---- the face ---------------------------------------------------------------------------------------------------
    const face = kind.face;
    const bend = t => face === 'grump' ? .96 - .14 * t * t : face === 'sage' ? .93 - .05 * t * t : face === 'smirk' ? .9 + .1 * t * t + .07 * t : .89 + .15 * t * t;
    line(Array.from({ length: 17 }, (_, i) => { const t = i / 8 - 1; return at(t * 1.2, bend(t), 1.025); }), face === 'smug' ? .05 : .042, lip, body);
    for (const side of [-1, 1]) { const p = at(side * .13, 1.17, 1.02); ball(.024, black, body, p.x, p.y, p.z); }
    if (kind.cheeks) for (const side of [-1, 1]) { const p = at(side * .93, .96, 1.015); ball(.09, cel('#f47c78'), body, p.x, p.y, p.z, .3, .6, 1); }
    if (kind.scar) line([at(.75, 1.36, 1.04), at(.62, 1.18, 1.04), at(.66, 1.04, 1.04)], .022, front, body);
    const gape = new T.Group(); body.add(gape); gape.visible = false;
    { const p = at(0, .86, .99); ball(.2, flat('#5c1422'), gape, p.x, p.y, 0, .45, .8, 1.8); ball(.13, cel('#e8707c'), gape, p.x + .05, p.y - .08, 0, .5, .45, 1.5); }
    const blep = new T.Group(); body.add(blep); blep.visible = false;
    { blep.position.copy(at(.3, bend(.25), 1.04)); ball(.09, cel('#e8707c'), blep, .03, -.08, 0, .5, 1.3, 1); }
    // eyes: two small domes on the crown, the lid lying heavy across them
    const eyes = [];
    for (const side of [-1, 1]) {
      const e = new T.Group(); e.position.copy(at(side * .66, 1.36, .93)); e.rotation.y = -side * .42; e.rotation.z = .18; body.add(e);
      ball(.2, skin, e, -.05, -.02, 0);
      const ballAt = new T.Group(); ballAt.position.set(.07, .02, 0); e.add(ballAt);
      ball(.15, white, ballAt, 0, 0, 0, .85, 1, 1.05);
      const pupil = ball(.05, black, ballAt, .123, -.02, 0, .35, face === 'grump' ? .9 : .55, face === 'grump' ? .9 : 1.7);
      const lid = mesh(new T.SphereGeometry(.162, 20, 10, 0, TAU, 0, Math.PI * .5), skin, ballAt); lid.scale.set(.88, 1, 1.08);
      const edge = mesh(new T.TorusGeometry(.161, .017, 5, 20, Math.PI), dark, lid); edge.rotation.set(Math.PI / 2, 0, -Math.PI / 2);
      const shut = mesh(new T.TorusGeometry(.09, .022, 5, 12, Math.PI), black, ballAt, .145, -.03, 0); shut.rotation.y = Math.PI / 2; shut.visible = false;
      if (kind.brows) { const b = new T.Group(); b.position.set(.1, .17, side * .03); e.add(b); ball(.08, white, b, 0, 0, 0, .8, .5, 1.9); ball(.05, white, b, -.02, -.07, side * .17, .7, 1.5, .8); }
      eyes.push({ lid, pupil, shut, side });
    }
    // ---- what each is known by -------------------------------------------------------------------------------------
    if (kind.straw) line([at(-.62, bend(-.5), 1.04), at(-.7, .84, 1.5)], .024, cel('#d8c060'), body);
    if (kind.long) for (const side of [-1, 1]) line([at(side * .5, .84, 1.02), at(side * .55, .66, 1.12), at(side * .62, .5, 1.16)], .045, white, body);
    if (kind.goggles) {
      line(Array.from({ length: 25 }, (_, i) => at(TAU * i / 24, 1.44, 1.05)), .04, black, body);
      for (const side of [-1, 1]) { const p = at(side * .28, 1.46, 1.07), r = mesh(new T.TorusGeometry(.1, .028, 6, 16), trim, body, p.x, p.y, p.z); r.rotation.y = Math.PI / 2; ball(.09, cel('#9cd8e8'), body, p.x, p.y, p.z, .25, 1, 1); }
    }
    if (kind.gold) for (const side of [-1, 1]) { const p = at(side * 1.45, 1.02, 1.03); mesh(new T.TorusGeometry(.08, .024, 6, 14), cel('#f4c440'), body, p.x, p.y - .08, p.z); }
    // ---- a toad's legs: forelegs straight down, great thighs out to the sides ----------------------------------------
    const toes = (parent, r, splay = .75) => {
      ball(r, skin, parent, 0, 0, 0, 1.15, .5, 1);
      for (let i = -1; i <= 1; i++) {
        const x = Math.cos(i * splay) * r * 1.9, z = Math.sin(i * splay) * r * 1.9;
        const f = mesh(new T.CapsuleGeometry(r * .24, r * 1.3, 3, 6), skin, parent, x * .6, -r * .1, z * .6); f.rotation.set(0, -i * splay, Math.PI / 2, 'YZX');
        ball(r * .34, skin, parent, x, -r * .12, z);
      }
    };
    // a tapering limb hanging down from its joint
    const limb = (parent, top, end, long, material) => { mesh(new T.CylinderGeometry(top, end, long, 12), material, parent, 0, -long / 2, 0); ball(top, material, parent, 0, 0, 0); ball(end, material, parent, 0, -long, 0); };
    const fore = [], hind = [];
    for (const side of [-1, 1]) {
      const shoulder = new T.Group(); shoulder.position.set(.36, .68, side * .5); body.add(shoulder);
      limb(shoulder, .12, .085, .34, skin);
      const elbow = new T.Group(); elbow.position.y = -.34; shoulder.add(elbow);
      limb(elbow, .085, .07, .3, skin);
      const hand = new T.Group(); hand.position.y = -.32; elbow.add(hand); toes(hand, .1);
      fore.push({ shoulder, elbow, hand, side });
      const hip = new T.Group(); hip.position.set(-.18, .34, side * .56); rig.add(hip);
      ball(.27, skin, hip, .2, 0, 0, 1.45, .95, .72); ball(.2, dark, hip, .26, -.07, side * .03, 1.35, .6, .9);
      const knee = new T.Group(); knee.position.set(.46, 0, side * .04); hip.add(knee);
      const shin = new T.Group(); shin.rotation.z = Math.PI / 2; knee.add(shin); limb(shin, .13, .07, .46, dark);
      const foot = new T.Group(); foot.position.x = .46; knee.add(foot); toes(foot, .14);
      hind.push({ hip, knee, foot, side });
    }
    // the tongue lash
    const tongue = new T.Group(); tongue.position.copy(at(0, .9, 1)); body.add(tongue); tongue.visible = false;
    const pink = cel('#e8707c');
    const rope = mesh(new T.CylinderGeometry(.06, .08, 1, 8), pink, tongue, .5, 0, 0); rope.rotation.z = -Math.PI / 2;
    const tip = ball(.14, pink, tongue, 1, 0, 0, 1, .85, 1);
    // the star a blow leaves
    const star = new T.Group(); rig.add(star); star.visible = false;
    const flash = new T.MeshBasicMaterial({ color: '#fff0a0', transparent: true, depthTest: false }); owned.push(flash);
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + .4, ray = mesh(new T.ConeGeometry(.09, .62, 4), flash, star, 0, Math.cos(a) * .36, Math.sin(a) * .36); ray.rotation.x = a; ray.renderOrder = 12; ray.castShadow = false; }
    // irons stuck in its back, drawn like little flags so nobody minds
    const irons = [], flag = cel('#e8503c');
    for (let i = 0; i < 5; i++) {
      const th = 2.1 + i * .52, iron = new T.Group(); iron.position.copy(at(th, 1.0, .95)); body.add(iron);
      mesh(new T.CylinderGeometry(.02, .02, .55, 5), black, iron, 0, .27, 0);
      mesh(new T.ConeGeometry(.09, .2, 4), flag, iron, .1, .48, 0).rotation.z = -Math.PI / 2;
      iron.rotation.set(Math.sin(th) * .7, 0, -Math.cos(th) * .7); iron.visible = false; irons.push(iron);
    }
    // the pad it sits on, which stays behind when it goes
    const pad = new T.Group();
    const leaf = mesh(new T.CircleGeometry(1, 24, .22, TAU - .44), cel('#5c9a40', { side: T.DoubleSide }), pad); leaf.rotation.x = -Math.PI / 2; leaf.castShadow = false;
    const vein = cel('#9ac456');
    for (let i = 0; i < 7; i++) { const a = .5 + i * .84; mesh(new T.BoxGeometry(.9, .012, .018), vein, pad, Math.cos(a) * .45, .012, Math.sin(a) * .45).rotation.y = -a; }

    // ---- moving ---------------------------------------------------------------------------------------------------
    // Small: half what they were.
    const phase = rnd() * 9, scale = opts.size * .36;
    let stretch = 0, squash = 0, was = 'sit', turned = null, lastHp = null, lastSpun = null, hit = -9, bonk = -9, lean = .3;
    const padAt = { x: null, z: null };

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
      const board = mood === 'board', strike = mood === 'strike', kick = frog.move === 'kick', idle = mood === 'sit';
      const swing = strike ? Math.min(1, k * 3) : 0, ready = board ? Math.min(1, k * 2.5) : 0;
      // sitting about, they turn to whoever is looking
      const turnTo = idle ? -Math.PI / 2 + Math.sin(phase * 7) * .6 : -frog.heading;
      if (turned === null) turned = turnTo;
      turned += Math.atan2(Math.sin(turnTo - turned), Math.cos(turnTo - turned)) * Math.min(1, dt * 7);
      group.position.set(frog.x, 2 + frog.z, frog.y);
      group.rotation.y = turned;
      group.scale.setScalar(scale * (mood === 'caught' ? 1 - Math.max(0, k - .6) * .9 : 1));
      const wobble = Math.sin(squash * 14) * squash, crouch = mood === 'crouch' ? Math.sin(k * Math.PI * .5) : 0;
      const breath = Math.sin(time * 2.1 + phase), flinch = Math.max(0, 1 - (time - hit) * 3), tumble = Math.max(0, 1 - (time - bonk) / .8);
      body.scale.set(1 + wobble * .18 + crouch * .1 - stretch * .08, 1 - wobble * .26 - crouch * .2 + stretch * .14 + breath * .018 + flinch * .24, 1 + wobble * .18 + crouch * .12 - stretch * .08);
      // leaning back shows the whole face to a camera that looks down on it
      const tilt = mood === 'leap' ? Math.cos(Math.PI * k) * .5 : board ? (kick ? .3 + ready * .3 : .3) : strike ? (kick ? .75 : -.1) : mood === 'crouch' ? .1 : .5;
      lean += (tilt - lean) * Math.min(1, dt * 12);
      rig.rotation.z = tumble > 0 ? (1 - tumble) * TAU : 0;
      rig.position.y = tumble > 0 ? .5 * (1 - Math.cos((1 - tumble) * TAU)) : strike && kick ? .3 * (1 - k * .5) : board && kick ? ready * .15 : 0;
      // a slow pleased nod, a tongue out, chin on hand
      const nod = idle && (face === 'smug' || face === 'sage') && ((time * .5 + phase) % 6) < 1.8;
      const raspberry = idle && (face === 'smirk' || face === 'smug') && ((time + phase * 1.7) % 7) < 1.1;
      const mull = idle && face !== 'grump' && ((time + phase) % 11) < 4;
      body.rotation.z = lean + (nod ? .08 + Math.sin(time * 8) * .03 : 0);
      body.rotation.x = mood === 'caught' ? Math.sin(time * 11) * .4 : Math.sin(time * .8 + phase) * .025;
      const shout = strike || mood === 'gape' || mood === 'caught' || mood === 'lash';
      gape.visible = shout; blep.visible = !shout && raspberry; blep.rotation.x = Math.sin(time * 26) * .3;
      tongue.visible = mood === 'lash';
      if (tongue.visible) {
        const out = Math.max(.01, Math.sin(Math.PI * k) * Math.max(0, (frog.reach || 180) / scale - .9));
        rope.scale.y = out; rope.position.x = out / 2; tip.position.x = out;
      }
      const laughing = nod || (strike && face === 'smug') || flinch > .3;
      // how far the lid is rolled: 0 is half shut, up is wide, down is shut
      const rest = face === 'grump' ? -.12 : face === 'sage' ? -.45 : face === 'smirk' ? -.05 : .1;
      const blink = ((time + phase) % 3.6) < .12 || squash > .7;
      for (const { lid, pupil, shut, side } of eyes) {
        lid.rotation.set(face === 'grump' ? -side * .5 : face === 'smirk' && side > 0 ? -.12 : 0, 0, laughing || blink ? -1.57 : mood === 'leap' ? .75 : rest);
        lid.visible = pupil.visible = !laughing; shut.visible = laughing;
      }
      for (const { shoulder, elbow, hand, side } of fore) {
        // at rest the arms come straight down to the ground, whatever the body leans
        let z = -lean + .12, ez = 0, x = -side * .08;
        if (mull && side === -1) { z = 1.0 - lean; ez = 2.2; x = .28; }
        if (mood === 'leap') { z = mix(z, 2.0, stretch); x = -side * .5; }
        const chopping = !kick && side === 1;
        if (board) { if (chopping) { z = mix(z, 2.7, ready); ez = mix(0, .4, ready); x = -.15; } else { z = mix(z, 1.3, ready); ez = mix(0, 1.5, ready); } }
        if (strike) { if (chopping) { z = mix(2.7, 1.2, swing); ez = mix(.4, 0, swing); x = .1; } else { z = kick ? 2.3 : .5; ez = kick ? .3 : 1.6; x = -side * .8; } }
        if (mood === 'caught') { z = 2.4 + Math.sin(time * 15 + side * 2) * .6; x = -side * .6; }
        // A blow is thrown with the whole limb out clear of that round body, and longer than it sits.
        const big = board ? ready : strike ? 1 : 0, mine = !kick && side === 1;
        shoulder.scale.setScalar(1 + big * (mine ? .9 : .25));
        shoulder.position.set(.36 + big * (mine ? .3 : .05), .68 + big * (mine ? .2 : 0), side * (.5 + big * (mine ? .42 : .2)));
        if (mine && big) x = -side * .55;
        shoulder.rotation.set(x, 0, z); elbow.rotation.z = ez; hand.rotation.z = z > 1.6 ? -z - ez + 1.2 : -z - ez - lean;
      }
      for (const { hip, knee, foot, side } of hind) {
        const kicking = kick && side === (frog.seat > 0 ? 1 : -1) && (board || strike);
        // rest: thigh up and out, shin folded back under it, long toes turned out
        let hz = mix(.55, 2.9, stretch), hy = -side * mix(.75, .1, stretch), kz = mix(-2.35, -.1, stretch), fz = mix(1.8, 0, stretch), fy = -side * .3;
        if (kicking && board) { hz = mix(hz, 1.1, ready); kz = mix(kz, -2.6, ready); hy = -side * .2; }
        if (kicking && strike) { hz = mix(1.1, .15, swing); kz = mix(-2.6, 0, swing); fz = 1.35; fy = 0; hy = side * .05; }
        if (mood === 'caught') kz += Math.sin(time * 17 + side) * .6;
        const big = kicking ? (board ? ready : 1) : 0;
        hip.scale.setScalar(1 + big * .7);
        hip.position.set(-.18 + big * .55, .34 + big * .12, side * (.56 + big * .3));
        hip.rotation.set(0, hy, hz, 'YZX'); knee.rotation.z = kz; foot.rotation.set(0, fy, fz, 'ZYX');
      }
      star.visible = strike && k < .7;
      if (star.visible) { star.position.set(kick ? 1.5 : 1.35, kick ? .5 : .8, kick ? (frog.seat > 0 ? .5 : -.5) : .55); star.scale.setScalar(.6 + swing * .8); star.rotation.x = time * 6; flash.opacity = 1 - Math.max(0, k - .35) * 2.8; }
      irons.forEach((iron, i) => { iron.visible = i < frog.maxHp - frog.hp; });
      const from = mood === 'leap' || mood === 'crouch' ? frog.from : [frog.x, frog.y];
      if (mood !== 'caught' && !board && !strike) { padAt.x = from[0]; padAt.z = from[1]; }
      pad.visible = !board && !strike;
      if (padAt.x !== null) pad.position.set(padAt.x, .9 + Math.sin(time * 1.4 + phase) * .5 - squash * 2, padAt.z);
      pad.scale.setScalar(opts.size * .46);
      pad.rotation.y = phase;
    }

    return { group, pad, update, dispose() { for (const thing of owned) thing.dispose(); } };
  }

  return { build };
})();
