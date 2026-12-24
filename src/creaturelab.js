// PROTOTYPE - NOT FOR PRODUCTION
// Creature lab: one deep, gene-driven model per kind of animal, instead of many shallow ones.
// A kind is a set of genes (numbers, choices, colours), a painter that draws its skin onto a canvas, and a jointed body.
// The same genes always give the same animal, so species, colour forms and mutants are just different gene sets.
// First resident: the crab. `tools/build-studio.cjs` builds CreatureStudio.html, the editor for these genes.
(() => {
  'use strict';
  const TAU = Math.PI * 2, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t;
  const hashOf = text => { let h = 2166136261; for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619); return h >>> 0; };
  const rng = seed => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const hex = (h, s, l) => { // hsl 0..1 to #rrggbb
    const a = s * Math.min(l, 1 - l), f = n => { const k = (n + h * 12) % 12; return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0'); };
    return '#' + f(0) + f(8) + f(4);
  };
  const rgb = c => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
  const blend = (a, b, t) => { const p = rgb(a), q = rgb(b); return '#' + p.map((v, i) => Math.round(lerp(v, q[i], t)).toString(16).padStart(2, '0')).join(''); };

  // ---- the crab's genes ----
  const CRAB = {
    numbers: [
      ['width', 'Shell width', 1, 1.75, 1.35], ['front', 'Front roundness', 0, 1, .5], ['teeth', 'Edge teeth', 0, 1, .4], ['spine', 'Side spines', 0, 1, .2],
      ['dome', 'Dome', .15, .6, .34], ['lumps', 'Lumps', 0, 1, .3],
      ['clawSize', 'Claw size', .6, 1.8, 1], ['clawAsym', 'One big claw', 0, 1, 0], ['finger', 'Finger length', .5, 1.5, 1], ['arm', 'Arm reach', .7, 1.4, 1],
      ['leg', 'Leg length', .6, 1.5, 1], ['legThick', 'Leg thickness', .6, 1.7, 1], ['paddle', 'Swimming paddles', 0, 1, 0],
      ['eyeSize', 'Eye size', .6, 1.8, 1], ['stalk', 'Eye stalks', .3, 2.2, 1],
      ['scale', 'Mark size', .4, 2.2, 1], ['density', 'Mark density', 0, 1, .6], ['outline', 'Mark outline', 0, 1, .5], ['rim', 'Coloured rim', 0, 1, .4],
      ['bands', 'Leg bands', 0, 8, 3], ['gloss', 'Wet shine', 0, 1, .5], ['glow', 'Glow', 0, 1, 0],
    ],
    choices: { pattern: ['spots', 'blotch', 'cobble', 'plates', 'maze', 'mottle', 'plain'], legMarks: ['bands', 'spots', 'plain'] },
    colours: [['base', 'Shell'], ['mark', 'Marks'], ['edge', 'Outline / rim'], ['pale', 'Pale'], ['claw', 'Claws'], ['tip', 'Finger tips'], ['legs', 'Legs'], ['eye', 'Eyes']],
  };
  const defaults = () => {
    const g = { kind: 'crab', seed: 1, pattern: 'spots', legMarks: 'bands', base: '#f3e2c4', mark: '#d8452a', edge: '#8a2a1c', pale: '#fff6e4', claw: '#f3e2c4', tip: '#fff9ee', legs: '#f0dcc0', eye: '#1a1410' };
    for (const [k, , , , d] of CRAB.numbers) g[k] = d;
    return g;
  };
  // Crabs drawn from life, to check the engine against photographs.
  const presets = {
    'Red-spotted': { ...defaults(), seed: 11, pattern: 'spots', width: 1.3, teeth: .25, spine: 0, dome: .36, lumps: .1, scale: .8, density: .95, outline: 0, rim: 0, clawSize: 1.15, finger: 1.2, legMarks: 'spots', bands: 0, base: '#f4e6cf', mark: '#d9502e', edge: '#b23a22', pale: '#fff8ea', tip: '#fffdf5', legs: '#f4e6cf', eye: '#3a4a2a' },
    'Calico': { ...defaults(), seed: 23, pattern: 'blotch', width: 1.42, front: .8, teeth: .1, spine: 0, dome: .46, lumps: .15, scale: 1.25, density: .7, outline: .9, rim: .5, clawSize: 1.25, finger: .8, legMarks: 'bands', bands: 4, base: '#f6dfa0', mark: '#f09a2c', edge: '#c8501a', pale: '#fff3cc', claw: '#f6dfa0', tip: '#7a3a14', legs: '#f6dfa0', eye: '#2a1a10' },
    'Violet reef': { ...defaults(), seed: 5, pattern: 'mottle', width: 1.25, teeth: .15, spine: .1, dome: .28, lumps: .5, scale: .7, density: .5, outline: .2, rim: .9, clawSize: 1.55, finger: 1.3, arm: 1.2, legMarks: 'bands', bands: 3, glow: .5, base: '#2a2a5a', mark: '#3a4a2a', edge: '#b04af0', pale: '#3a3a70', claw: '#34306a', tip: '#e8e0c8', legs: '#2c2c60', eye: '#0a0a12' },
    'Mosaic': { ...defaults(), seed: 31, pattern: 'cobble', width: 1.18, front: .7, teeth: .1, spine: 0, dome: .4, lumps: .05, scale: .75, density: 1, outline: .4, rim: .2, clawSize: 1.4, finger: 1.25, legMarks: 'plain', bands: 0, base: '#f6b8c8', mark: '#e0607a', edge: '#c84a60', pale: '#ffe9d6', claw: '#f2c070', tip: '#f0a030', legs: '#f0b060', eye: '#3a2020' },
    'Harlequin': { ...defaults(), seed: 47, pattern: 'plates', width: 1.3, teeth: .3, spine: .25, dome: .32, lumps: .35, scale: 1.1, density: .7, outline: 1, rim: .6, clawSize: 1.05, finger: 1.1, paddle: 1, legMarks: 'bands', bands: 2, base: '#f2e8ea', mark: '#fbf6f4', edge: '#8a3a3a', pale: '#fffafa', claw: '#f0e0e2', tip: '#2a1a1a', legs: '#cfe0ee', eye: '#20242a' },
    'Lava': { ...defaults(), seed: 59, pattern: 'maze', width: 1.45, teeth: .2, spine: 0, dome: .3, lumps: .3, scale: .9, density: .8, outline: .3, rim: .3, clawSize: 1.1, finger: .9, legMarks: 'spots', bands: 0, base: '#b8281c', mark: '#f6d8b0', edge: '#6a120c', pale: '#f8e0c0', claw: '#c84a24', tip: '#1a0c0a', legs: '#d87a34', eye: '#1a0c0a' },
  };

  // ---- shell outline ----
  // Angle 0 is the front. Returns [x, z] on the rim for a shell of half length 1.
  function rim(g, th) {
    const c = Math.cos(th), s = Math.sin(th), a = Math.abs(th > Math.PI ? th - TAU : th);
    const e = lerp(2.6, 2, g.front);                                           // squarer or rounder front
    let x = Math.sign(c) * Math.abs(c) ** (2 / e), z = Math.sign(s) * Math.abs(s) ** (2 / e) * g.width;
    if (c < 0) { z *= 1 + c * .32; x *= .92; }                                  // narrower behind
    let k = 1;
    if (a > .28 && a < 1.5) k += g.teeth * .05 * Math.max(0, Math.sin((a - .28) * 15.5)) ** .6;   // teeth along the front sides
    if (a < .26) k += g.teeth * .025 * Math.max(0, Math.cos(a * 36));           // little teeth between the eyes
    k += g.spine * .22 * Math.exp(-(((a - 1.5) / .07) ** 2));                   // one long spine at the widest point
    return [x * k, z * k];
  }
  function shellPoint(g, rho, th) {
    const [rx, rz] = rim(g, th), x = rx * rho, z = rz * rho;
    const h = (1 - rho ** 2.6) ** .55;
    const lump = g.lumps * .2 * (Math.cos(x * 7.5 + .6) * Math.cos(Math.abs(z) * 6.2 / g.width + .4) + .5 * Math.cos(x * 15) * Math.cos(Math.abs(z) * 13 / g.width)) * (1 - rho * rho);
    return [x, g.dome * (h + lump * h), z];
  }

  // ---- painting the skin ----
  function paintShell(g, S = 512) {
    const c = document.createElement('canvas'); c.width = c.height = S;
    const x = c.getContext('2d'), rnd = rng(g.seed * 7919 + 13), W = S / 2;
    // The canvas is the shell seen from above: front at the top, the animal's midline down the middle.
    x.fillStyle = g.pattern === 'cobble' || g.pattern === 'maze' ? g.mark : g.base; x.fillRect(0, 0, S, S);
    const blob = (cx, cy, r, wob = .28, n = 9) => {
      const pts = []; for (let i = 0; i < n; i++) { const a = i / n * TAU, rr = r * (1 - wob + rnd() * wob * 2); pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * (.8 + rnd() * .4)]); }
      x.beginPath();
      for (let i = 0; i <= n; i++) { const p = pts[i % n], q = pts[(i + 1) % n], m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; if (!i) x.moveTo(m[0], m[1]); else x.quadraticCurveTo(p[0], p[1], m[0], m[1]); }
      x.closePath();
    };
    const sc = g.scale, line = S * .012 * g.outline;
    if (g.pattern === 'spots') {
      const sp = S * .062 * sc;
      for (let j = -1; j * sp * .87 < S + sp; j++) for (let i = -1; i * sp < W + sp; i++) {
        if (rnd() > .35 + g.density * .65) continue;
        const cx = i * sp + (j & 1) * sp * .5 + (rnd() - .5) * sp * .35, cy = j * sp * .87 + (rnd() - .5) * sp * .35, r = sp * (.2 + rnd() * .16);
        x.beginPath(); x.arc(cx, cy, r, 0, TAU); x.fillStyle = g.mark; x.fill();
        if (line > .3) { x.lineWidth = line; x.strokeStyle = g.edge; x.stroke(); }
      }
    } else if (g.pattern === 'blotch') {
      const n = Math.round(4 + g.density * 11);
      for (let i = 0; i < n; i++) {
        const cx = rnd() * W * 1.05, cy = S * (.06 + rnd() * .9), r = S * (.035 + rnd() * .075) * sc;
        blob(cx, cy, r); x.fillStyle = g.mark; x.fill();
        if (line > .3) { x.lineWidth = line * 1.5; x.strokeStyle = g.edge; x.stroke(); }
        x.globalAlpha = .35; blob(cx - r * .15, cy - r * .15, r * .55, .2); x.fillStyle = g.pale; x.fill(); x.globalAlpha = 1;
      }
      for (let i = 0; i < n; i++) { const cx = rnd() * W, cy = rnd() * S, r = S * .012 * sc; x.beginPath(); x.arc(cx, cy, r, 0, TAU); x.fillStyle = g.mark; x.fill(); if (line > .3) { x.lineWidth = line; x.strokeStyle = g.edge; x.stroke(); } }
    } else if (g.pattern === 'cobble') {
      const sp = S * .05 * sc;
      for (let j = -1; j * sp * .87 < S + sp; j++) for (let i = -1; i * sp < W + sp; i++) {
        const cx = i * sp + (j & 1) * sp * .5 + (rnd() - .5) * sp * .22, cy = j * sp * .87 + (rnd() - .5) * sp * .22, r = sp * (.36 + rnd() * .1);
        blob(cx, cy, r, .12, 7); x.fillStyle = blend(g.base, g.pale, rnd() * .6); x.fill();
      }
    } else if (g.pattern === 'plates') {
      // A few large plates, each ringed with the outline colour, the way a harlequin crab is put together.
      const rows = [[.16, .2, .11], [.5, .16, .1], [.2, .42, .13], [.62, .4, .12], [.38, .64, .13], [.8, .62, .08], [.2, .84, .09], [.6, .84, .1]];
      for (const [u, v, r] of rows) {
        if (rnd() > .4 + g.density * .6) continue;
        const cx = u * W, cy = v * S, rr = r * S * sc * (.85 + rnd() * .3);
        blob(cx, cy, rr, .16, 8); x.fillStyle = g.mark; x.fill(); x.lineWidth = Math.max(2, line * 2.2); x.strokeStyle = g.edge; x.stroke();
      }
      blob(W, S * .3, S * .09 * sc, .1, 8); x.fillStyle = g.mark; x.fill(); x.lineWidth = Math.max(2, line * 2.2); x.strokeStyle = g.edge; x.stroke();
    } else if (g.pattern === 'maze') {
      x.lineCap = 'round'; x.lineJoin = 'round';
      const n = Math.round(120 + g.density * 380);
      for (let i = 0; i < n; i++) {
        let px = rnd() * W * 1.05, py = rnd() * S, a = rnd() * TAU;
        x.beginPath(); x.moveTo(px, py);
        for (let k = 0; k < 4 + rnd() * 5; k++) { a += (rnd() - .5) * 2.2; px += Math.cos(a) * S * .018 * sc; py += Math.sin(a) * S * .018 * sc; x.lineTo(px, py); }
        x.lineWidth = S * (.006 + rnd() * .007) * sc; x.strokeStyle = blend(g.base, g.mark, .08 + rnd() * .2); x.globalAlpha = 1; x.stroke();
      }
      x.globalAlpha = .9;
      for (let i = 0; i < n * .5; i++) { const cx = rnd() * W, cy = rnd() * S; x.beginPath(); x.arc(cx, cy, S * .012 * sc * (.5 + rnd()), 0, TAU); x.fillStyle = g.base; x.fill(); }
      x.globalAlpha = 1;
    } else if (g.pattern === 'mottle') {
      const n = Math.round(200 + g.density * 900);
      for (let i = 0; i < n; i++) {
        const cx = rnd() * W * 1.05, cy = rnd() * S, r = S * (.006 + rnd() * .02) * sc;
        x.globalAlpha = .25 + rnd() * .5; blob(cx, cy, r, .3, 6); x.fillStyle = rnd() < .55 ? g.mark : rnd() < .5 ? g.pale : g.edge; x.fill();
      }
      x.globalAlpha = 1;
    }
    // Grain, so no area is one flat colour.
    for (let i = 0; i < 1500; i++) { x.globalAlpha = .05 + rnd() * .07; x.fillStyle = rnd() < .5 ? '#000' : '#fff'; x.fillRect(rnd() * W, rnd() * S, 1.5, 1.5); }
    x.globalAlpha = 1;
    // Mirror the left half onto the right: a crab is the same on both sides.
    x.save(); x.translate(S, 0); x.scale(-1, 1); x.drawImage(c, 0, 0, W, S, 0, 0, W, S); x.restore();
    // The grooves every crab has: an H across the middle of the back, and a seam down the rear.
    const uv = (px, pz) => [W + pz / (g.width * 1.3) * W, S / 2 - px / 1.15 * (S / 2)];
    x.lineCap = 'round'; x.strokeStyle = 'rgba(20,10,10,.28)'; x.lineWidth = S * .008;
    for (const s of [1, -1]) {
      x.beginPath(); x.moveTo(...uv(.34, .12 * s)); x.quadraticCurveTo(...uv(.05, .34 * s * g.width), ...uv(-.02, .16 * s)); x.quadraticCurveTo(...uv(-.3, .26 * s * g.width), ...uv(-.62, .2 * s * g.width)); x.stroke();
      x.beginPath(); x.moveTo(...uv(.1, .5 * s * g.width)); x.quadraticCurveTo(...uv(.2, .72 * s * g.width), ...uv(.42, .78 * s * g.width)); x.stroke();
    }
    x.beginPath(); x.moveTo(...uv(-.02, .16)); x.lineTo(...uv(-.02, -.16)); x.stroke();
    // Shade toward the rim, then the coloured rim itself.
    const path = k => { x.beginPath(); for (let i = 0; i <= 160; i++) { const r = rim(g, i / 160 * TAU), p = uv(r[0] * k, r[1] * k); i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1]); } x.closePath(); };
    x.lineJoin = 'round';
    for (let i = 0; i < 6; i++) { path(.99 - i * .03); x.strokeStyle = 'rgba(30,14,10,' + (.16 - i * .025) + ')'; x.lineWidth = S * .05; x.stroke(); }
    if (g.rim > .02) { path(.975); x.strokeStyle = g.edge; x.globalAlpha = Math.min(1, g.rim * 1.4); x.lineWidth = S * (.012 + g.rim * .03); x.stroke(); x.globalAlpha = 1; }
    // A pale sheen across the front of the dome.
    const sheen = x.createRadialGradient(W, S * .36, S * .02, W, S * .4, S * .42);
    sheen.addColorStop(0, 'rgba(255,255,255,.2)'); sheen.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = sheen; x.fillRect(0, 0, S, S);
    c.userData = { uv };
    return c;
  }
  // Limbs: the canvas runs along the limb from top to bottom.
  function paintLimb(g, base, S = 128) {
    const c = document.createElement('canvas'); c.width = S; c.height = S * 2;
    const x = c.getContext('2d'), rnd = rng(g.seed * 104729 + hashOf(base)), H = S * 2;
    x.fillStyle = base; x.fillRect(0, 0, S, H);
    if (g.legMarks === 'bands' && g.bands >= 1) {
      const n = Math.round(g.bands);
      for (let i = 0; i < n; i++) {
        const y = (i + .5) / n * H, h = H / n * .34;
        x.fillStyle = g.mark; x.fillRect(0, y - h / 2, S, h);
        if (g.outline > .1) { x.fillStyle = g.edge; x.fillRect(0, y - h / 2 - 2, S, 2 + g.outline * 3); x.fillRect(0, y + h / 2 - g.outline * 3, S, 2 + g.outline * 3); }
      }
    } else if (g.legMarks === 'spots') {
      const sp = S * .2 * g.scale;
      for (let j = 0; j * sp < H + sp; j++) for (let i = 0; i * sp < S + sp; i++) {
        if (rnd() > .4 + g.density * .6) continue;
        x.beginPath(); x.arc(i * sp + (j & 1) * sp * .5 + (rnd() - .5) * sp * .3, j * sp + (rnd() - .5) * sp * .3, sp * (.2 + rnd() * .14), 0, TAU); x.fillStyle = g.mark; x.fill();
      }
    }
    for (let i = 0; i < 500; i++) { x.globalAlpha = .05 + rnd() * .06; x.fillStyle = rnd() < .5 ? '#000' : '#fff'; x.fillRect(rnd() * S, rnd() * H, 1.5, 1.5); }
    x.globalAlpha = 1;
    const shade = x.createLinearGradient(0, 0, S, 0);
    shade.addColorStop(0, 'rgba(0,0,0,.22)'); shade.addColorStop(.3, 'rgba(0,0,0,0)'); shade.addColorStop(.7, 'rgba(255,255,255,.06)'); shade.addColorStop(1, 'rgba(0,0,0,.22)');
    x.fillStyle = shade; x.fillRect(0, 0, S, H);
    return c;
  }

  // ---- the body ----
  // T is three.js. opts.material(kind, { map, color, gloss, glow }) may supply the material (the game sends its water material).
  function crab(T, genes, opts = {}) {
    const g = { ...defaults(), ...genes }, K = .17;                             // half the shell's length, in body units
    const group = new T.Group(), disposables = [], materials = [];
    const tex = canvas => { const t = new T.CanvasTexture(canvas); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; disposables.push(t); return t; };
    const mat = (kind, p) => {
      const m = opts.material ? opts.material(kind, p) : new T.MeshLambertMaterial({ map: p.map || null, color: p.color || '#ffffff' });
      materials.push(m); return m;
    };
    const shellMap = tex(paintShell(g)), legMap = tex(paintLimb(g, g.legs)), clawMap = tex(paintLimb({ ...g, legMarks: g.pattern === 'spots' || g.pattern === 'blotch' || g.pattern === 'cobble' ? 'spots' : 'plain', scale: g.scale * (g.pattern === 'blotch' ? 1.6 : 1) }, g.claw));
    const shellMat = mat('shell', { map: shellMap, gloss: g.gloss, glow: g.glow }), legMat = mat('leg', { map: legMap, gloss: g.gloss * .7 }), clawMat = mat('claw', { map: clawMap, gloss: g.gloss });
    const paleMat = mat('pale', { color: g.pale, gloss: .2 }), tipMat = mat('tip', { color: g.tip, gloss: g.gloss }), legTip = mat('legtip', { color: blend(g.legs, g.edge, .55), gloss: .3 });
    const eyeMat = mat('eye', { color: g.eye, gloss: 1 }), sparkMat = new T.MeshBasicMaterial({ color: '#ffffff' }), jointMat = mat('joint', { color: blend(g.legs, g.edge, .12), gloss: .3 });
    materials.push(sparkMat);
    const geo = geometry => { disposables.push(geometry); return geometry; };
    const mesh = (geometry, material, parent = group) => { const m = new T.Mesh(geo(geometry), material); m.castShadow = true; parent.add(m); return m; };

    // Shell: rings out from the middle of the back; the texture is laid on from straight above.
    const rings = 30, seg = 144, pos = [], uvs = [], idx = [];
    const map = paintShell.length && ((px, pz) => [.5 + pz / (g.width * 1.3) * .5, .5 + px / 1.15 * .5]);
    for (let r = 0; r <= rings; r++) for (let s = 0; s <= seg; s++) {
      const rho = (r / rings) ** .8, p = shellPoint(g, rho, s / seg * TAU), u = map(p[0], p[2]);
      pos.push(p[0] * K, p[1] * K, p[2] * K); uvs.push(u[0], u[1]);
    }
    for (let r = 0; r < rings; r++) for (let s = 0; s < seg; s++) { const a = r * (seg + 1) + s, b = a + seg + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
    const shellGeo = new T.BufferGeometry();
    shellGeo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); shellGeo.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2)); shellGeo.setIndex(idx); shellGeo.computeVertexNormals();
    const shell = mesh(shellGeo, shellMat);
    // Underside: a shallow pale bowl.
    const under = [], uidx = [];
    for (let r = 0; r <= 8; r++) for (let s = 0; s <= 48; s++) { const rho = r / 8, q = rim(g, s / 48 * TAU); under.push(q[0] * rho * K * .985, -g.dome * .42 * Math.sqrt(1 - rho * rho) * K - .001, q[1] * rho * K * .985); }
    for (let r = 0; r < 8; r++) for (let s = 0; s < 48; s++) { const a = r * 49 + s, b = a + 49; uidx.push(a, b, a + 1, b, b + 1, a + 1); }
    const underGeo = new T.BufferGeometry(); underGeo.setAttribute('position', new T.Float32BufferAttribute(under, 3)); underGeo.setIndex(uidx); underGeo.computeVertexNormals();
    mesh(underGeo, paleMat);
    const edge = (th, k = 1) => { const q = rim(g, th); return new T.Vector3(q[0] * K * k, 0, q[1] * K * k); };

    // A limb segment lying along +x from its joint, a little flattened front to back.
    const segment = (len, r0, r1, material, flat = .62) => { const s = new T.CylinderGeometry(r1, r0, len, 12, 1); s.rotateZ(-Math.PI / 2); s.translate(len / 2, 0, 0); s.scale(1, flat, 1); return s; };
    // A curved, tapering horn through three points: fingers, feet, spines.
    const horn = (pts, r0, flat = .6, n = 10) => {
      const hp = [], hi = [], ring = 8;
      for (let i = 0; i <= n; i++) {
        const t = i / n, a = (1 - t) * (1 - t), b = 2 * t * (1 - t), c = t * t, q = [0, 1, 2].map(k => a * pts[0][k] + b * pts[1][k] + c * pts[2][k]), r = r0 * (1 - t) ** .7 + .0005;
        for (let j = 0; j <= ring; j++) { const an = j / ring * TAU; hp.push(q[0], q[1] + Math.cos(an) * r * flat, q[2] + Math.sin(an) * r); }
      }
      for (let i = 0; i < n; i++) for (let j = 0; j < ring; j++) { const a = i * (ring + 1) + j, b = a + ring + 1; hi.push(a, a + 1, b, b, a + 1, b + 1); }
      const h = new T.BufferGeometry(); h.setAttribute('position', new T.Float32BufferAttribute(hp, 3)); h.setIndex(hi); h.computeVertexNormals();
      return h;
    };
    const point = (len, r, flat = .72) => { const s = new T.ConeGeometry(r, len, 10, 1); s.rotateZ(-Math.PI / 2); s.translate(len / 2, 0, 0); s.scale(1, 1, flat); return s; };
    const ball = (r, sx = 1, sy = 1, sz = 1) => { const s = new T.SphereGeometry(r, 14, 10); s.scale(sx, sy, sz); return s; };
    const pivot = (parent, x = 0, y = 0, z = 0) => { const p = new T.Group(); p.position.set(x, y, z); parent.add(p); return p; };

    // Walking legs: four a side, each hip, thigh, knee, shin, ankle and a curved pointed foot. Broad and flat, as a crab's are,
    // and splayed so the whole leg reads from above.
    const legs = [], thick = .024 * g.legThick;
    for (const side of [1, -1]) for (let i = 0; i < 4; i++) {
      const th = (1.6 + i * .34) * side, at = edge(th, .8), fan = (-.5 + i * .4), L = g.leg * [.94, 1.06, 1, .84][i], sweep = side * (.1 + i * .08);
      const hip = pivot(group, at.x, -.004, at.z); hip.rotation.y = -(side * (Math.PI / 2 + fan));
      const lift = pivot(hip); lift.rotation.z = .3;
      mesh(segment(.2 * L, thick * 1.2, thick, legMat), legMat, lift);
      const knee = pivot(lift, .2 * L); knee.rotation.z = -.62; knee.rotation.y = -sweep;
      mesh(ball(thick * .98, 1, .66, 1), jointMat, knee);
      mesh(segment(.08 * L, thick * .95, thick * .88, legMat), legMat, knee);
      const shin = pivot(knee, .08 * L); shin.rotation.z = -.2; shin.rotation.y = -sweep;
      mesh(ball(thick * .86, 1, .66, 1), jointMat, shin);
      mesh(segment(.14 * L, thick * .86, thick * .62, legMat), legMat, shin);
      const ankle = pivot(shin, .14 * L); ankle.rotation.z = -.25; ankle.rotation.y = -sweep * 1.4;
      if (g.paddle > .5 && i === 3) mesh(ball(.055 * L, 1, .14, .6), legMat, ankle).position.x = .05 * L;
      else mesh(horn([[0, 0, 0], [.06 * L, 0, 0], [.115 * L, -.012 * L, -side * .02 * L]], thick * .6, .62), legTip, ankle);
      legs.push({ hip, lift, knee, side, i, yaw: hip.rotation.y });
    }

    // Claws: shoulder, upper arm, elbow, wrist, a fat hand, and two curved fingers that lie flat and close on each other.
    const claws = [];
    for (const side of [1, -1]) {
      const size = g.clawSize * (side > 0 ? 1 + g.clawAsym * .95 : 1 - g.clawAsym * .3), at = edge(.9 * side, .8), A = g.arm;
      const shoulder = pivot(group, at.x, 0, at.z); shoulder.rotation.y = -(side * 1.15);
      const upper = pivot(shoulder); upper.rotation.z = .1;
      mesh(segment(.13 * A, .034 * size, .04 * size, clawMat, .7), clawMat, upper);
      const elbow = pivot(upper, .13 * A); elbow.rotation.y = side * 1.6;
      mesh(ball(.042 * size, 1.1, .78, 1), clawMat, elbow).position.x = .02 * size;
      const wrist = pivot(elbow, .055 * size); wrist.rotation.y = side * .3;
      const hand = mesh(ball(.062 * size, 1.45, .66, .9), clawMat, wrist); hand.position.x = .075 * size;
      const fl = .13 * size * g.finger, w = .026 * size;
      // The fixed finger is the outer one; the inner one swings on its knuckle.
      mesh(horn([[0, 0, 0], [fl * .55, 0, side * w * .5], [fl, 0, -side * w * 1.1]], .03 * size, .6), tipMat, wrist).position.set(.13 * size, -.004 * size, -side * w);
      const thumbPivot = pivot(wrist, .125 * size, .004 * size, side * w * .9);
      mesh(horn([[0, 0, 0], [fl * .55, 0, side * w * 1.0], [fl * .98, 0, -side * w * .3]], .027 * size, .6), tipMat, thumbPivot);
      for (let k = 0; k < 4; k++) mesh(ball(.0055 * size), paleMat, wrist).position.set(.15 * size + k * fl * .15, 0, -side * w * (.55 - k * .1));
      claws.push({ shoulder, elbow, thumb: thumbPivot, side, yaw: shoulder.rotation.y, bend: elbow.rotation.y });
    }

    // Eyes on stalks, with a spark in each; two feelers between them.
    const eyes = [];
    for (const side of [1, -1]) {
      const at = edge(.34 * side, .93), stalk = pivot(group, at.x, g.dome * K * .2, at.z); stalk.rotation.z = -.5; stalk.rotation.y = -side * .3;
      const len = .03 * g.stalk, r = .017 * g.eyeSize;
      mesh(new T.CylinderGeometry(.006, .008, len, 8).translate(0, len / 2, 0), jointMat, stalk);
      mesh(ball(r, 1, 1.15, 1), eyeMat, stalk).position.y = len + r * .6;
      mesh(ball(r * .28), sparkMat, stalk).position.set(r * .5, len + r * 1.2, side * r * .3);
      eyes.push({ stalk, side });
      const feeler = mesh(new T.CylinderGeometry(.0015, .003, .05, 5).translate(0, .025, 0), jointMat); feeler.position.set(K * .98, g.dome * K * .1, side * K * .1); feeler.rotation.z = -1.1; feeler.rotation.x = side * .4;
    }
    // Mouth plates under the front edge.
    mesh(new T.BoxGeometry(.03, .016, .07), paleMat).position.set(K * .86, -.01, 0);

    let walked = 0;
    return {
      group, shell, materials, genes: g,
      // walk: 0 standing .. 1 hurrying. Each call advances the animal's own clock.
      update(dt, { walk = 0, time = 0 } = {}) {
        walked += dt * (2 + walk * 9) * (walk > .02 ? 1 : 0);
        for (const leg of legs) {
          const ph = walked + (leg.i % 2 ? Math.PI : 0) + (leg.side > 0 ? 0 : Math.PI), up = Math.max(0, Math.cos(ph)), w = Math.min(1, walk * 3);
          leg.hip.rotation.y = leg.yaw + Math.sin(ph) * .26 * w + Math.sin(time * .6 + leg.i) * .015;
          leg.lift.rotation.z = .3 + up * .34 * w + Math.sin(time * 1.1 + leg.i * 1.7) * .012;
          leg.knee.rotation.z = -.62 - up * .2 * w;
        }
        for (const c of claws) {
          c.shoulder.rotation.y = c.yaw + Math.sin(time * .7 + c.side) * .07;
          c.elbow.rotation.y = c.bend + Math.sin(time * .5 + c.side * 2) * .08;
          c.thumb.rotation.y = c.side * (.12 + .45 * Math.max(0, Math.sin(time * 1.3 + c.side * 2.2)) ** 3);
        }
        for (const e of eyes) e.stalk.rotation.z = -.5 + Math.sin(time * 2.3 + e.side) * .05 + (Math.sin(time * .37 + e.side * 3) > .96 ? .5 : 0);
        group.position.y = Math.sin(time * 1.8) * .003 + Math.abs(Math.sin(walked)) * .006 * Math.min(1, walk * 3);
      },
      dispose() { for (const d of disposables) d.dispose(); for (const m of materials) m.dispose(); },
    };
  }

  // ---- making new ones ----
  function randomCrab(seed) {
    const r = rng(seed * 2654435761 >>> 0), g = defaults(), pick = list => list[Math.floor(r() * list.length)];
    g.seed = seed;
    for (const [k, , lo, hi] of CRAB.numbers) g[k] = lerp(lo, hi, r());
    g.width = 1.1 + r() * .45; g.dome = .24 + r() * .24; g.clawSize = .8 + r() * .8; g.clawAsym = r() < .15 ? .5 + r() * .5 : 0; g.paddle = r() < .2 ? 1 : 0;
    g.spine = r() < .3 ? r() : 0; g.glow = r() < .2 ? r() * .8 : 0; g.leg = .8 + r() * .5; g.legThick = .8 + r() * .6; g.eyeSize = .8 + r() * .7; g.stalk = .6 + r() * 1; g.scale = .6 + r() * 1.1;
    g.pattern = pick(CRAB.choices.pattern); g.legMarks = pick(CRAB.choices.legMarks); g.bands = Math.round(1 + r() * 4);
    const h = r(), far = h + .35 + r() * .3, scheme = Math.floor(r() * 4);
    if (scheme === 0) Object.assign(g, { base: hex(h, .5, .86), mark: hex(far, .8, .5), edge: hex(far, .75, .3), pale: hex(h, .5, .95), legs: hex(h, .45, .82), claw: hex(h, .5, .84), tip: hex(h, .3, .96) });
    else if (scheme === 1) Object.assign(g, { base: hex(h, .5, .2), mark: hex(far, .5, .32), edge: hex(h + .12, .95, .6), pale: hex(h, .4, .34), legs: hex(h, .5, .22), claw: hex(h + .04, .55, .26), tip: hex(far, .3, .85), glow: .4 + r() * .5, rim: .7 + r() * .3 });
    else if (scheme === 2) Object.assign(g, { base: hex(h, .8, .5), mark: hex(h + .08, .9, .36), edge: hex(h + .5, .6, .2), pale: hex(h - .04, .8, .82), legs: hex(far, .6, .6), claw: hex(h + .05, .85, .55), tip: hex(h, .2, .12) });
    else Object.assign(g, { base: hex(h, .25, .7), mark: hex(far, .6, .45), edge: hex(far + .05, .5, .22), pale: hex(h, .2, .9), legs: hex(h + .5, .4, .78), claw: hex(h, .3, .74), tip: hex(far, .5, .25) });
    g.eye = r() < .7 ? '#16110e' : hex(r(), .8, .5);
    return g;
  }
  // The same animal, nudged: shape drifts a little, colours shift in hue, now and then the pattern changes.
  function mutate(genes, amount = .25, seed = 1) {
    const r = rng(seed * 40503 + 7), g = { ...genes, seed: Math.floor(r() * 1e6) };
    for (const [k, , lo, hi] of CRAB.numbers) if (r() < .7) g[k] = clamp(g[k] + (r() - .5) * (hi - lo) * amount, lo, hi);
    g.paddle = genes.paddle; g.clawAsym = r() < amount * .3 ? r() : genes.clawAsym;
    if (r() < amount) g.pattern = CRAB.choices.pattern[Math.floor(r() * CRAB.choices.pattern.length)];
    const turn = (r() - .5) * amount * 1.2;
    for (const [k] of CRAB.colours) {
      const [R, G, B] = rgb(g[k]).map(v => v / 255), mx = Math.max(R, G, B), mn = Math.min(R, G, B), l = (mx + mn) / 2, d = mx - mn;
      if (d < .02) continue;
      const s = d / (1 - Math.abs(2 * l - 1)), h = (mx === R ? ((G - B) / d + 6) % 6 : mx === G ? (B - R) / d + 2 : (R - G) / d + 4) / 6;
      g[k] = hex(((h + turn) % 1 + 1) % 1, clamp(s, 0, 1), clamp(l + (r() - .5) * amount * .2, .04, .97));
    }
    return g;
  }
  // Genes for a species the game already has: its four colours, its name's quirks, and a seed from its id.
  function crabFor(id, palette, quirks = {}) {
    const g = randomCrab(hashOf(id) % 100000);
    if (palette && palette.length >= 4) {
      const [base, dark, light, accent] = palette;
      Object.assign(g, { base, mark: accent, edge: dark, pale: light, legs: blend(base, light, .35), claw: blend(base, accent, .25), tip: light, glow: 0 });
    }
    if (quirks.fiddler) g.clawAsym = 1;
    if (quirks.bigclaw) g.clawSize = 1.6;
    if (quirks.long) { g.leg = 1.45; g.width = 1.1; g.legThick = .7; }
    return g;
  }

  globalThis.HushLab = { CRAB, defaults, presets, crab, randomCrab, mutate, crabFor, paintShell };
})();
