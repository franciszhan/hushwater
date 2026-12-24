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
  // Any colour that comes in (short hex, rgb(), a three.js colour, nothing at all) is read; a bad one is a mid grey, never black.
  const rgb = c => {
    if (c && typeof c === 'object' && 'r' in c) return [Math.round(c.r * 255), Math.round(c.g * 255), Math.round(c.b * 255)];
    const s = String(c || '').trim();
    let m = /^#([0-9a-f]{6})/i.exec(s);
    if (m) return [parseInt(m[1].slice(0, 2), 16), parseInt(m[1].slice(2, 4), 16), parseInt(m[1].slice(4, 6), 16)];
    m = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/i.exec(s);
    if (m) return [parseInt(m[1] + m[1], 16), parseInt(m[2] + m[2], 16), parseInt(m[3] + m[3], 16)];
    m = /^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)/i.exec(s);
    if (m) return [Math.min(255, +m[1]) | 0, Math.min(255, +m[2]) | 0, Math.min(255, +m[3]) | 0];
    return [128, 132, 128];
  };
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
    // Brush strokes fanning out from the middle of the back, so the skin is painted and not printed.
    x.lineCap = 'round';
    for (let i = 0; i < 320; i++) {
      const px = rnd() * W, py = rnd() * S, a = Math.atan2(py - S * .5, px - W) + (rnd() - .5) * .9, len = S * (.02 + rnd() * .05);
      x.beginPath(); x.moveTo(px, py); x.quadraticCurveTo(px + Math.cos(a + .4) * len * .5, py + Math.sin(a + .4) * len * .5, px + Math.cos(a) * len, py + Math.sin(a) * len);
      x.lineWidth = S * (.004 + rnd() * .012); x.strokeStyle = rnd() < .5 ? '#1a0e0a' : '#fff8ee'; x.globalAlpha = .06 + rnd() * .13; x.stroke();
    }
    x.globalAlpha = 1;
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
    x.lineCap = 'round';
    for (let i = 0; i < 90; i++) {
      const px = rnd() * S, py = rnd() * H, len = S * (.15 + rnd() * .4);
      x.beginPath(); x.moveTo(px, py); x.lineTo(px + (rnd() - .5) * S * .08, py + len);
      x.lineWidth = S * (.01 + rnd() * .03); x.strokeStyle = rnd() < .5 ? '#1a0e0a' : '#fff8ee'; x.globalAlpha = .05 + rnd() * .1; x.stroke();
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
    const facet = geometry => { const f = geometry.index ? geometry.toNonIndexed() : geometry; if (f !== geometry) geometry.dispose(); f.computeVertexNormals(); return f; };
    const chip = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7 + g.seed) * 43758.5453; return v - Math.floor(v); };
    const mesh = (geometry, material, parent = group) => { const m = new T.Mesh(geo(facet(geometry)), material); m.castShadow = true; parent.add(m); return m; };

    // Shell: rings out from the middle of the back; the texture is laid on from straight above.
    const rings = 10, seg = 48, pos = [], uvs = [], idx = [];
    const map = paintShell.length && ((px, pz) => [.5 + pz / (g.width * 1.3) * .5, .5 + px / 1.15 * .5]);
    for (let r = 0; r <= rings; r++) for (let s = 0; s <= seg; s++) {
      const rho = (r / rings) ** .8, p = shellPoint(g, rho, s / seg * TAU), u = map(p[0], p[2]);
      if (r > 0 && r < rings) p[1] *= 1 + (chip(r, Math.min(s, seg - s)) - .5) * .09;      // each plane cut a little off true, the same on both sides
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
    const segment = (len, r0, r1, material, flat = .62) => { const s = new T.CylinderGeometry(r1, r0, len, 6, 1); s.rotateZ(-Math.PI / 2); s.translate(len / 2, 0, 0); s.scale(1, flat, 1); return s; };
    // A curved, tapering horn through three points: fingers, feet, spines.
    const horn = (pts, r0, flat = .6, n = 5) => {
      const hp = [], hi = [], ring = 5;
      for (let i = 0; i <= n; i++) {
        const t = i / n, a = (1 - t) * (1 - t), b = 2 * t * (1 - t), c = t * t, q = [0, 1, 2].map(k => a * pts[0][k] + b * pts[1][k] + c * pts[2][k]), r = r0 * (1 - t) ** .7 + .0005;
        for (let j = 0; j <= ring; j++) { const an = j / ring * TAU; hp.push(q[0], q[1] + Math.cos(an) * r * flat, q[2] + Math.sin(an) * r); }
      }
      for (let i = 0; i < n; i++) for (let j = 0; j < ring; j++) { const a = i * (ring + 1) + j, b = a + ring + 1; hi.push(a, a + 1, b, b, a + 1, b + 1); }
      const h = new T.BufferGeometry(); h.setAttribute('position', new T.Float32BufferAttribute(hp, 3)); h.setIndex(hi); h.computeVertexNormals();
      return h;
    };
    const point = (len, r, flat = .72) => { const s = new T.ConeGeometry(r, len, 10, 1); s.rotateZ(-Math.PI / 2); s.translate(len / 2, 0, 0); s.scale(1, 1, flat); return s; };
    const ball = (r, sx = 1, sy = 1, sz = 1) => { const s = new T.SphereGeometry(r, 7, 5); s.scale(sx, sy, sz); return s; };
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
      // Bristles along the back edge of the shin.
      for (let q = 0; q < 3; q++) { const h = mesh(horn([[0, 0, 0], [.009, 0, 0], [.02, 0, 0]], thick * .22, .6, 3), legTip, shin); h.position.set((.03 + q * .035) * L, 0, side * thick * .7); h.rotation.y = -side * 1.2; }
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
      // A crest of knuckles along the top of the hand.
      for (let q = 0; q < 4; q++) mesh(ball(.009 * size, 1.2, .9, 1), tipMat, wrist).position.set((.035 + q * .028) * size, .036 * size, side * .012 * size);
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
    // Real spines where the rim has teeth, one long one at the widest point, and knobs on the back: the same on both sides.
    const knobMat = mat('knob', { color: blend(g.base, g.edge, .32), gloss: g.gloss }), spineMat = mat('spine', { color: blend(g.base, g.pale, .55), gloss: g.gloss }), rs = rng(g.seed * 31 + 3);
    const spike = (th, len, r) => { const a = edge(th, .97), b = edge(th, 1.1), sp = pivot(group, a.x, .003, a.z); sp.rotation.y = -Math.atan2(b.z - a.z, b.x - a.x + .006); mesh(horn([[0, 0, 0], [len * .5, .002, 0], [len, 0, 0]], r, .55, 4), spineMat, sp); };
    if (g.teeth > .15) for (let k = 0; k < 5; k++) for (const side of [1, -1]) spike((.42 + k * .21) * side, .014 + g.teeth * .022, .009 + g.teeth * .006);
    if (g.spine > .1) for (const side of [1, -1]) spike(1.5 * side, .03 + g.spine * .075, .012 + g.spine * .008);
    for (let k = 0, n = Math.round(g.lumps * 10); k < n; k++) {
      const rho = .22 + rs() * .58, th = rs() * Math.PI, r = .007 + rs() * .009;
      for (const side of [1, -1]) { const q = shellPoint(g, rho, th * side); mesh(ball(r, 1, .7, 1), knobMat).position.set(q[0] * K, q[1] * K, q[2] * K); }
    }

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
    const spec = kindOf(genes).spec, r = rng(seed * 40503 + 7), g = { ...genes, seed: Math.floor(r() * 1e6) };
    for (const [k, , lo, hi] of spec.numbers) if (r() < .7) g[k] = clamp(g[k] + (r() - .5) * (hi - lo) * amount, lo, hi);
    if (g.kind === 'serpent') g.fins = genes.fins; else { g.paddle = genes.paddle; g.clawAsym = r() < amount * .3 ? r() : genes.clawAsym; }
    if (r() < amount) g.pattern = spec.choices.pattern[Math.floor(r() * spec.choices.pattern.length)];
    const turn = (r() - .5) * amount * 1.2;
    for (const [k] of spec.colours) {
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


  // =====================================================================================================================
  // Serpent: a long jointed body with a painted skin, a head with a jaw that opens, hood, crest, horns, whiskers, fins.
  // =====================================================================================================================
  const SERPENT = {
    numbers: [
      ['length', 'Length', .8, 2.2, 1.5], ['girth', 'Girth', .6, 1.7, 1], ['taper', 'Tail taper', .2, 1, .7], ['head', 'Head size', .7, 1.7, 1.15], ['snout', 'Snout length', .3, 1.6, .9],
      ['hood', 'Hood', 0, 1.6, .9], ['crest', 'Crest height', 0, 1.6, .7], ['horn', 'Horns', 0, 1.6, .5], ['whisker', 'Whiskers', 0, 1.6, .8], ['fang', 'Fangs', 0, 1.5, .5],
      ['fins', 'Fin pairs', 0, 3, 1], ['finSize', 'Fin size', .5, 1.8, 1], ['tailFan', 'Tail fan', 0, 1.7, .8], ['eyeSize', 'Eye size', .6, 1.8, 1], ['coil', 'Coil', .2, 1.5, .8],
      ['scale', 'Mark size', .5, 2, 1], ['density', 'Mark count', .3, 1.8, 1], ['outline', 'Outline', 0, 1, .6], ['plates', 'Belly plates', 0, 1, .7], ['gloss', 'Gloss', 0, 1, .4], ['glow', 'Glow', 0, 1, 0]],
    choices: { pattern: ['koi', 'tiger', 'bands', 'diamonds', 'rings', 'speckle', 'plain'], crestKind: ['sail', 'spines', 'ribbon'] },
    labels: { pattern: 'Skin marks', crestKind: 'Crest' },
    colours: [['base', 'Skin'], ['mark', 'Marks'], ['mark2', 'Second marks'], ['edge', 'Outline'], ['belly', 'Belly'], ['fin', 'Fins'], ['bone', 'Horns / teeth'], ['eye', 'Eyes']],
  };
  const serpentDefaults = () => {
    const g = { kind: 'serpent', seed: 1, pattern: 'koi', crestKind: 'sail', base: '#f4efe6', mark: '#e2542a', mark2: '#1c1a1e', edge: '#3a1d16', belly: '#fff8ea', fin: '#f08a4a', bone: '#fff4dc', eye: '#f2c230' };
    for (const [k, , , , d] of SERPENT.numbers) g[k] = d;
    return g;
  };
  const serpentPresets = {
    'Koi cobra': { ...serpentDefaults(), seed: 4 },
    'Tiger eel': { ...serpentDefaults(), seed: 9, pattern: 'tiger', crestKind: 'spines', base: '#f09a2c', mark: '#1d1512', mark2: '#fff0d0', edge: '#1d1512', belly: '#fde9c4', fin: '#c8501c', bone: '#fff4dc', eye: '#e8f060', hood: .1, fang: 1.3, horn: 0, whisker: .3, crest: 1, length: 1.7, girth: 1.1, fins: 1, density: 1.2 },
    'Reef ribbon': { ...serpentDefaults(), seed: 14, pattern: 'bands', crestKind: 'ribbon', base: '#2a5fd0', mark: '#ffd23a', mark2: '#0e1c4a', edge: '#0e1c4a', belly: '#bfe0ff', fin: '#ffd23a', bone: '#ffffff', eye: '#ff7a3a', hood: 0, fang: 0, horn: 0, whisker: 1.2, crest: 1.3, length: 2, girth: .7, fins: 0, tailFan: 1.3, taper: .9, coil: 1.2 },
    'Abyss wyrm': { ...serpentDefaults(), seed: 21, pattern: 'rings', crestKind: 'spines', base: '#161a2c', mark: '#3df0e0', mark2: '#0a0c16', edge: '#3df0e0', belly: '#2a3050', fin: '#2bd0c8', bone: '#bff8f0', eye: '#3df0e0', hood: .4, fang: 1.5, horn: 1.4, whisker: 1.4, crest: .9, length: 1.9, girth: 1.2, glow: .8, fins: 2, outline: .3 },
    'Moss adder': { ...serpentDefaults(), seed: 33, pattern: 'diamonds', crestKind: 'sail', base: '#7a9a3a', mark: '#2e4a1e', mark2: '#e8d88a', edge: '#1e2e14', belly: '#e8e2b0', fin: '#b8c85a', bone: '#f4ecc8', eye: '#ff5a2a', hood: 1.4, fang: .8, horn: .8, whisker: 0, crest: .4, length: 1.3, girth: 1.3, fins: 0, tailFan: 0, taper: 1 },
  };

  // The skin, unrolled: along the body left to right, the ridge of the back at the top edge, the belly in the middle; the
  // lower half is the mirror of the upper, so both flanks match.
  function paintSkin(g, W = 1024, H = 256) {
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const x = c.getContext('2d'), rnd = rng(g.seed * 7919 + 11), H2 = H / 2, sc = g.scale, n = v => Math.max(1, Math.round(v * g.density));
    x.fillStyle = g.base; x.fillRect(0, 0, W, H); x.lineJoin = 'round';
    const edge = () => { if (g.outline > .05) { x.lineWidth = 1.5 + g.outline * 4; x.strokeStyle = g.edge; x.stroke(); } };
    const blob = (cx, cy, rx, ry, colour) => {
      const k = 10, rad = []; for (let i = 0; i < k; i++) rad.push(.68 + rnd() * .5);
      x.beginPath(); for (let i = 0; i <= k; i++) { const a = i / k * TAU, r = rad[i % k]; x[i ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * rx * r, cy + Math.sin(a) * ry * r); }
      x.closePath(); x.fillStyle = colour; x.fill(); edge();
    };
    const poly = (pts, colour) => { x.beginPath(); pts.forEach((p, i) => x[i ? 'lineTo' : 'moveTo'](p[0], p[1])); x.closePath(); x.fillStyle = colour; x.fill(); edge(); };
    if (g.pattern === 'koi') {
      for (let i = 0, m = n(11); i < m; i++) blob(W * (.1 + .88 * (i + rnd() * .6) / m), rnd() < .6 ? rnd() * H2 * .22 : H2 * (.2 + rnd() * .42), W * .03 * sc * (.6 + rnd()), H2 * .3 * sc * (.6 + rnd() * .8), rnd() < .62 ? g.mark : g.mark2);
    } else if (g.pattern === 'tiger') {
      for (let i = 0, m = n(26); i < m; i++) {
        const cx = W * (.08 + .9 * i / m), wd = W * .012 * sc * (.7 + rnd() * .6), len = H2 * (.42 + rnd() * .36), j = (rnd() - .5) * wd * 2;
        poly([[cx - wd, -4], [cx + wd, -4], [cx + wd * .6 + j, len * .5], [cx + (rnd() - .5) * wd * 3, len], [cx - wd * .6 + j, len * .5]], g.mark);
        if (i % 3 === 1) { const bx = cx + W * .45 / m; poly([[bx - wd * .4, H2 * .74], [bx + wd * .4, H2 * .74], [bx, H2 * (.4 + rnd() * .15)]], g.mark2); }
      }
    } else if (g.pattern === 'bands') {
      for (let i = 0, m = n(12); i < m; i++) { const cx = W * (.1 + .88 * i / m), wd = W * .022 * sc; poly([[cx - wd, -4], [cx + wd, -4], [cx + wd * .7, H2 * .76], [cx - wd * .7, H2 * .76]], i % 2 ? g.mark2 : g.mark); }
    } else if (g.pattern === 'diamonds') {
      for (let i = 0, m = n(13); i < m; i++) {
        const cx = W * (.1 + .88 * i / m), a = W * .03 * sc, b = Math.min(H2 * .7, H2 * .5 * sc);
        poly([[cx - a, -4], [cx + a, -4], [cx, b]], g.mark); poly([[cx - a * .45, -4], [cx + a * .45, -4], [cx, b * .45]], g.mark2);
      }
    } else if (g.pattern === 'rings') {
      for (let i = 0, m = n(16); i < m; i++) {
        const cx = W * (.1 + .88 * (i + rnd() * .4) / m), cy = H2 * (.18 + rnd() * .34), rx = W * .016 * sc, ry = H2 * .2 * sc;
        x.beginPath(); x.ellipse(cx, cy, rx, ry, 0, 0, TAU); x.fillStyle = g.mark2; x.fill(); x.lineWidth = 3 + sc * 4; x.strokeStyle = g.mark; x.stroke();
      }
    } else if (g.pattern === 'speckle') {
      for (let i = 0, m = n(170); i < m; i++) { x.beginPath(); x.arc(W * (.08 + rnd() * .92), rnd() * H2 * .74, (2 + rnd() * 5) * sc, 0, TAU); x.fillStyle = rnd() < .6 ? g.mark : g.mark2; x.fill(); }
    }
    // Belly plates.
    const y0 = H2 * .76; x.fillStyle = g.belly; x.fillRect(0, y0, W, H2 - y0);
    x.globalAlpha = g.plates; x.strokeStyle = blend(g.belly, g.edge, .45); x.lineWidth = 2;
    for (let px = 0; px < W; px += W / 72) { x.beginPath(); x.moveTo(px, y0); x.lineTo(px + 5, H2); x.stroke(); }
    x.globalAlpha = 1; x.beginPath(); x.moveTo(0, y0); x.lineTo(W, y0); edge();
    x.fillStyle = g.edge; x.globalAlpha = .55; x.fillRect(0, 0, W, 3); x.globalAlpha = 1;
    // Brush strokes along the body.
    x.lineCap = 'round';
    for (let i = 0; i < 380; i++) {
      const px = rnd() * W, py = rnd() * H2, len = W * (.01 + rnd() * .03);
      x.beginPath(); x.moveTo(px, py); x.quadraticCurveTo(px + len * .5, py + (rnd() - .5) * 8, px + len, py + (rnd() - .5) * 5);
      x.lineWidth = 1.5 + rnd() * 5; x.strokeStyle = rnd() < .5 ? '#1a0e0a' : '#fff8ee'; x.globalAlpha = .05 + rnd() * .12; x.stroke();
    }
    x.globalAlpha = 1;
    x.save(); x.translate(0, H); x.scale(1, -1); x.drawImage(c, 0, 0, W, H2, 0, 0, W, H2); x.restore();
    return c;
  }
  // The head from above: snout to the right, mirrored about the middle line.
  function paintHead(g, S = 256) {
    const c = document.createElement('canvas'); c.width = c.height = S;
    const x = c.getContext('2d'), rnd = rng(g.seed * 104729 + 5), M = S / 2;
    x.fillStyle = g.base; x.fillRect(0, 0, S, S); x.lineJoin = 'round';
    const edge = () => { if (g.outline > .05) { x.lineWidth = 2 + g.outline * 4; x.strokeStyle = g.edge; x.stroke(); } };
    if (g.pattern !== 'plain') { x.beginPath(); x.moveTo(S * .06, M + 2); x.lineTo(S * .14, S * .3); x.lineTo(S * .34, S * .24); x.lineTo(S * .58, S * .34); x.lineTo(S * .74, M + 2); x.closePath(); x.fillStyle = g.mark; x.fill(); edge(); }
    x.beginPath(); x.moveTo(S * .42, S * .2); x.lineTo(0, S * .1); x.lineTo(0, S * .17); x.closePath(); x.fillStyle = g.mark2; x.fill();
    x.fillStyle = blend(g.base, g.edge, .45); x.fillRect(S * .88, 0, S * .12, M);
    x.fillStyle = g.edge; x.beginPath(); x.arc(S * .9, S * .36, S * .018, 0, TAU); x.fill();
    x.beginPath(); x.moveTo(S * .2, S * .06); x.lineTo(S, S * .12); x.lineWidth = 3; x.strokeStyle = g.edge; x.globalAlpha = .7; x.stroke(); x.globalAlpha = 1;
    x.lineCap = 'round';
    for (let i = 0; i < 90; i++) {
      const px = rnd() * S, py = rnd() * M, len = S * (.03 + rnd() * .07);
      x.beginPath(); x.moveTo(px, py); x.lineTo(px + len, py + (rnd() - .5) * 8);
      x.lineWidth = 1.5 + rnd() * 5; x.strokeStyle = rnd() < .5 ? '#1a0e0a' : '#fff8ee'; x.globalAlpha = .05 + rnd() * .12; x.stroke();
    }
    x.globalAlpha = 1;
    x.save(); x.translate(0, S); x.scale(1, -1); x.drawImage(c, 0, 0, S, M, 0, 0, S, M); x.restore();
    return c;
  }

  // What every lab body is put together with: cut planes, pivots, horns, plates and lofted sections.
  function toolkit(T, opts, seed) {
    const group = new T.Group(), disposables = [], materials = [];
    const tex = canvas => { const t = new T.CanvasTexture(canvas); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; disposables.push(t); return t; };
    const mat = (kind, p) => { const m = opts.material ? opts.material(kind, p) : new T.MeshLambertMaterial({ map: p.map || null, color: p.color || '#ffffff' }); materials.push(m); return m; };
    const facet = geometry => { const f = geometry.index ? geometry.toNonIndexed() : geometry; if (f !== geometry) geometry.dispose(); f.computeVertexNormals(); return f; };
    const mesh = (geometry, material, parent = group) => { const f = facet(geometry); disposables.push(f); const m = new T.Mesh(f, material); m.castShadow = true; parent.add(m); return m; };
    const pivot = (parent, px = 0, py = 0, pz = 0) => { const p = new T.Group(); p.position.set(px, py, pz); parent.add(p); return p; };
    const chip = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7 + seed) * 43758.5453; return v - Math.floor(v); };
    const ball = (r, sx = 1, sy = 1, sz = 1) => { const s = new T.SphereGeometry(r, 7, 5); s.scale(sx, sy, sz); return s; };
    const build = (pos, idx, uv) => { const b = new T.BufferGeometry(); b.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); if (uv) b.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); b.setIndex(idx); return b; };
    const horn = (pts, r0, flat = .6, n = 5, ring = 5) => {
      const hp = [], hi = [];
      for (let i = 0; i <= n; i++) {
        const t = i / n, a = (1 - t) * (1 - t), b = 2 * t * (1 - t), cc = t * t, q = [0, 1, 2].map(k => a * pts[0][k] + b * pts[1][k] + cc * pts[2][k]), r = r0 * (1 - t) ** .7 + .0004;
        for (let j = 0; j <= ring; j++) { const an = j / ring * TAU; hp.push(q[0], q[1] + Math.cos(an) * r * flat, q[2] + Math.sin(an) * r); }
      }
      for (let i = 0; i < n; i++) for (let j = 0; j < ring; j++) { const a = i * (ring + 1) + j, b = a + ring + 1; hi.push(a, a + 1, b, b, a + 1, b + 1); }
      return build(hp, hi);
    };
    // A thin slab cut to an outline drawn in the XY plane (star-shaped about its middle), seen from both sides.
    const plate = (pts, thick = .004) => {
      const n = pts.length, cx = pts.reduce((s, p) => s + p[0], 0) / n, cy = pts.reduce((s, p) => s + p[1], 0) / n, pos = [], idx = [];
      for (const z of [thick / 2, -thick / 2]) { pos.push(cx, cy, z * 1.6); for (const p of pts) pos.push(p[0], p[1], z); }
      for (let i = 0; i < n; i++) { const a = 1 + i, b = 1 + (i + 1) % n, o = n + 1; idx.push(0, a, b, o, o + b, o + a, a, o + a, o + b, a, o + b, b); }
      // The outline may run either way round: make both faces by adding the reverse of every triangle.
      for (let i = 0, m = idx.length; i < m; i += 3) idx.push(idx[i], idx[i + 2], idx[i + 1]);
      return build(pos, idx);
    };
    // A body section through stations { x, w, top, bot, key }: K flat sides, each corner chipped the same on both flanks.
    const loft = (stations, K, uvOf) => {
      const pos = [], uv = [], idx = [], back = stations[stations.length - 1].x < stations[0].x;
      stations.forEach((s, si) => { for (let j = 0; j <= K; j++) {
        const a = j / K * TAU, cy = Math.cos(a), f = s.key === undefined ? 1 : 1 + (chip(s.key, Math.min(j % K, K - j % K)) - .5) * .14, p = [s.x, (cy > 0 ? s.top : s.bot) * cy * f, Math.sin(a) * s.w * f];
        pos.push(p[0], p[1], p[2]); const u = uvOf(s, j / K, p); uv.push(u[0], u[1]);
      } });
      for (let si = 0; si < stations.length - 1; si++) for (let j = 0; j < K; j++) { const a = si * (K + 1) + j, b = a + K + 1; if (back) idx.push(a, b, a + 1, a + 1, b, b + 1); else idx.push(a, a + 1, b, a + 1, b + 1, b); }
      return build(pos, idx, uv);
    };
    return { group, tex, mat, mesh, pivot, chip, ball, horn, plate, loft, materials, dispose() { for (const d of disposables) d.dispose(); for (const m of materials) m.dispose(); } };
  }

  function serpent(T, genes, opts = {}) {
    const g = { ...serpentDefaults(), ...genes }, k = toolkit(T, opts, g.seed), { group, mat, tex, mesh, pivot, ball, horn, plate, loft, chip } = k;
    const N = 22, L = g.length, seg = L / N, R = .036 * g.girth, K = 8;
    const skinMat = mat('skin', { map: tex(paintSkin(g)), gloss: g.gloss, glow: g.glow }), headMat = mat('head', { map: tex(paintHead(g)), gloss: g.gloss, glow: g.glow * .5 });
    const bellyMat = mat('belly', { color: g.belly, gloss: .2 }), finMat = mat('fin', { color: g.fin, gloss: .3 }), finDark = mat('findark', { color: blend(g.fin, g.edge, .45), gloss: .3 });
    const hornMat = mat('horn', { color: g.bone, gloss: .6 }), eyeMat = mat('eye', { color: g.eye, gloss: 1 }), darkMat = mat('dark', { color: '#0c0a0c', gloss: 1 }), sparkMat = new T.MeshBasicMaterial({ color: '#ffffff' });
    k.materials.push(sparkMat);
    const hoodAt = t => g.hood * 1.7 * Math.exp(-(((t - .1) / .075) ** 2));
    const ry = t => R * (.82 + .18 * Math.min(1, t / .14)) * (1 - g.taper * t ** 1.7 * .93) * (1 - .35 * Math.min(1, hoodAt(t)));
    const rz = t => R * (.82 + .18 * Math.min(1, t / .14)) * (1 - g.taper * t ** 1.7 * .93) * (1 + hoodAt(t));
    const station = (t, px, key) => ({ x: px, w: rz(t), top: ry(t), bot: ry(t) * .78, key, t });

    const root = pivot(group, L * .44, 0, 0), joints = [], fins = [];
    let parent = root, first = null;
    const crestH = t => .055 * g.crest * Math.sin(Math.PI * clamp((t - .04) / .92, 0, 1)) ** .6;
    for (let i = 0; i < N; i++) {
      const joint = pivot(parent, i ? -seg : 0, 0, 0), t0 = i / N, t1 = (i + 1) / N;
      const body = mesh(loft([station(t0, seg * .08, i), station(t1, -seg, i + 1)], K, (s, v) => [s.t, v]), skinMat, joint);
      if (!first) first = body;
      // Crest along the back.
      if (g.crest > .08 && t0 > .03) {
        const h0 = crestH(t0) * (g.crestKind === 'ribbon' && i % 2 ? .5 : 1), h1 = crestH(t1) * (g.crestKind === 'ribbon' && i % 2 ? 1 : g.crestKind === 'ribbon' ? .5 : 1), tint = i % 2 ? finMat : finDark;
        if (g.crestKind === 'spines') mesh(horn([[0, 0, 0], [-seg * .2, h0 * .9, 0], [-seg * .7, h0 * 1.6, 0]], .011 * g.girth, .5, 4), i % 2 ? hornMat : finDark, joint).position.set(-seg * .2, ry(t0) * .9, 0);
        else mesh(plate([[seg * .04, ry(t0) * .8], [seg * .04 - h0 * .3, ry(t0) + h0], [-seg - h1 * .3, ry(t1) + h1], [-seg, ry(t1) * .8]], .005), tint, joint);
      }
      joints.push(joint); parent = joint;
    }
    // Paired fins.
    for (let p = 0, np = Math.round(g.fins); p < np; p++) {
      const i = Math.round(N * [.2, .46, .7][p]), t = i / N, s = g.finSize * (1 - p * .2);
      for (const side of [1, -1]) {
        const fp = pivot(joints[i], -seg * .4, -ry(t) * .2, side * rz(t) * .9); fp.rotation.x = side * 1.15;
        mesh(plate([[0, 0], [-.025 * s, .012 * s], [-.11 * s, .06 * s], [-.135 * s, .105 * s], [-.06 * s, .115 * s], [.005 * s, .05 * s]], .005), finMat, fp);
        mesh(plate([[-.01 * s, .02 * s], [-.1 * s, .075 * s], [-.09 * s, .085 * s]], .008), finDark, fp);
        fins.push({ fp, side, p });
      }
    }
    // Tail fan.
    let tail = null;
    if (g.tailFan > .08) {
      const s = g.tailFan; tail = pivot(joints[N - 1], -seg * .9, 0, 0);
      mesh(plate([[.02, .012], [-.05 * s, .07 * s], [-.15 * s, .095 * s], [-.1 * s, 0], [-.15 * s, -.095 * s], [-.05 * s, -.07 * s], [.02, -.012]], .005), finMat, tail);
      mesh(plate([[0, .006], [-.12 * s, .06 * s], [-.08 * s, 0], [-.12 * s, -.06 * s], [0, -.006]], .009), finDark, tail);
    }

    // Head: a cut skull over a jaw that opens.
    const hl = .12 * g.head * (.7 + .45 * g.snout), hw = R * 1.55 * g.head, hh = R * 1.2 * g.head, neckW = rz(0), neckH = ry(0);
    const head = pivot(root, 0, 0, 0), uvHead = (s, v, p) => [clamp(p[0] / hl, 0, 1), .5 + p[2] / (hw * 2.3)];
    const skull = [[-.02, neckW, neckH, neckH * .5], [.3, hw, hh, hh * .22], [.5, hw * .92, hh * .86, hh * .2], [.78, hw * .6, hh * .5, hh * .16], [1, hw * .34, hh * .26, hh * .1], [1.03, .002, .002, .002]];
    mesh(loft(skull.map(([s, w, top, bot], i) => ({ x: s * hl, w, top, bot, key: 100 + i })), K, uvHead), headMat, head);
    const jaw = pivot(head, hl * .08, -hh * .16, 0);
    const jawRows = [[0, neckW * .8, .004, neckH * .55], [.3, hw * .86, .004, hh * .34], [.7, hw * .55, .004, hh * .22], [.9, hw * .3, .004, hh * .12], [.93, .002, .002, .002]];
    mesh(loft(jawRows.map(([s, w, top, bot], i) => ({ x: s * hl, w, top, bot, key: 120 + i })), K, () => [.5, .5]), bellyMat, jaw);
    for (let q = 0; q < 4; q++) for (const side of [1, -1]) mesh(horn([[0, 0, 0], [0, .006, 0], [0, .014, 0]], .004, 1, 3, 4), hornMat, jaw).position.set(hl * (.42 + q * .11), 0, side * hw * (.5 - q * .08));
    // Eyes under a brow, with a slit pupil and a spark.
    const er = .016 * g.eyeSize * g.head;
    for (const side of [1, -1]) {
      const e = pivot(head, hl * .42, hh * .5, side * hw * .66);
      mesh(ball(er, 1, 1, .8), eyeMat, e); mesh(ball(er * .5, .45, 1, .6), darkMat, e).position.set(er * .2, er * .15, side * er * .52);
      mesh(ball(er * .2), sparkMat, e).position.set(er * .45, er * .5, side * er * .6);
      mesh(horn([[0, 0, 0], [-er * 1.4, er * .5, 0], [-er * 3, er * .2, side * er * .6]], er * .7, .5, 4), finDark, e).position.set(er * 1.3, er * .75, 0);
    }
    for (const side of [1, -1]) mesh(ball(.004 * g.head, 1.4, .6, 1), darkMat, head).position.set(hl * .93, hh * .2, side * hw * .16);
    // Horns sweep back from the crown.
    if (g.horn > .1) for (const side of [1, -1]) {
      const h = g.horn;
      mesh(horn([[0, 0, 0], [-.03 * h, .045 * h, side * .01], [-.1 * h, .05 * h, side * .035 * h]], .012 * g.head, .8, 6), hornMat, head).position.set(hl * .22, hh * .7, side * hw * .5);
      if (h > .9) mesh(horn([[0, 0, 0], [-.02 * h, .02 * h, side * .02], [-.05 * h, .012 * h, side * .05 * h]], .008 * g.head, .8, 4), hornMat, head).position.set(hl * .12, hh * .45, side * hw * .85);
    }
    // Fangs hang from the upper lip.
    if (g.fang > .1) for (const side of [1, -1]) mesh(horn([[0, 0, 0], [.004, -.018 * g.fang, 0], [-.006, -.04 * g.fang, 0]], .006 * g.head, .8, 4), hornMat, head).position.set(hl * .8, -hh * .1, side * hw * .3);
    // Whiskers trail from the snout.
    const whiskers = [];
    if (g.whisker > .1) for (const side of [1, -1]) {
      const w = pivot(head, hl * .86, 0, side * hw * .34), len = .16 * g.whisker;
      mesh(horn([[0, 0, 0], [len * .3, .01, side * len * .5], [-len * .5, -.01, side * len * .9]], .005 * g.head, .8, 7, 4), finMat, w);
      whiskers.push({ w, side });
    }

    let phase = g.seed % 7;
    return {
      group, shell: first, materials: k.materials, genes: g,
      update(dt, { walk = 0, time = 0 } = {}) {
        phase += dt * (1.1 + walk * 5.5);
        const amp = .21 * g.coil;
        for (let i = 1; i < N; i++) {
          const env = Math.min(1, i / 4);
          joints[i].rotation.y = amp * env * Math.sin(phase - i * .55);
          joints[i].rotation.z = .035 * env * Math.sin(phase * .7 - i * .4);
        }
        root.rotation.y = -amp * .9 * Math.cos(phase - .5);
        head.rotation.y = amp * .5 * Math.sin(phase + .6);
        jaw.rotation.z = -(.06 + .16 * Math.max(0, Math.sin(time * .9 + g.seed)) ** 4);
        for (const f of fins) f.fp.rotation.x = f.side * (1.15 + .3 * Math.sin(phase * 1.3 - f.p * 1.2));
        for (const w of whiskers) w.w.rotation.y = w.side * .15 * Math.sin(time * 1.4 + w.side);
        if (tail) tail.rotation.y = .35 * Math.sin(phase - N * .55);
      },
      dispose() { k.dispose(); },
    };
  }

  function randomSerpent(seed) {
    const r = rng(seed * 2246822519 >>> 0), g = serpentDefaults(), pick = list => list[Math.floor(r() * list.length)];
    g.seed = seed;
    for (const [key, , lo, hi] of SERPENT.numbers) g[key] = lerp(lo, hi, r());
    g.fins = Math.floor(r() * 4); g.hood = r() < .45 ? .5 + r() * 1.1 : r() * .25; g.horn = r() < .4 ? .4 + r() * 1.2 : 0; g.glow = 0; g.fang = r() < .5 ? r() * 1.5 : 0;
    g.length = 1 + r() * 1.1; g.girth = .7 + r() * .8; g.gloss = .3 + r() * .4; g.outline = .3 + r() * .6;
    g.pattern = pick(SERPENT.choices.pattern); g.crestKind = pick(SERPENT.choices.crestKind);
    const h = r(), far = h + .4 + r() * .25, scheme = Math.floor(r() * 3);
    if (scheme === 0) Object.assign(g, { base: hex(h, .35, .9), mark: hex(far, .85, .52), mark2: hex(h + .6, .3, .12), edge: hex(far, .6, .2), belly: hex(h, .4, .96), fin: hex(far + .05, .8, .62), bone: hex(h, .3, .95) });
    else if (scheme === 1) Object.assign(g, { base: hex(h, .8, .52), mark: hex(h + .55, .4, .1), mark2: hex(h + .1, .7, .86), edge: hex(h + .55, .5, .1), belly: hex(h + .06, .7, .86), fin: hex(far, .75, .5), bone: hex(h, .2, .95) });
    else Object.assign(g, { base: hex(h, .4, .14), mark: hex(far, .95, .6), mark2: hex(h, .5, .06), edge: hex(far, .95, .6), belly: hex(h, .35, .26), fin: hex(far, .8, .5), bone: hex(far, .5, .86), glow: .5 + r() * .4, outline: .3 });
    g.eye = hex(r(), .9, .55);
    return g;
  }
  function serpentFor(id, palette, quirks = {}) {
    const g = randomSerpent(hashOf(id) % 100000);
    if (palette && palette.length >= 4) {
      const [base, dark, light, accent] = palette;
      Object.assign(g, { base, mark: accent, mark2: dark, edge: blend(dark, '#000000', .4), belly: light, fin: blend(accent, light, .3), bone: light, glow: quirks.glow ? .7 : 0 });
    }
    return g;
  }

  // ---- every kind in one place ----
  const kinds = {
    crab: { name: 'Crab', spec: { ...CRAB, labels: { pattern: 'Shell marks', legMarks: 'Leg marks' } }, defaults, presets, build: crab, random: randomCrab, view: 1 },
    serpent: { name: 'Serpent', spec: SERPENT, defaults: serpentDefaults, presets: serpentPresets, build: serpent, random: randomSerpent, view: 1.25 },
  };
  const kindOf = genes => kinds[genes && genes.kind] || kinds.crab;
  const build = (T, genes, opts) => kindOf(genes).build(T, genes, opts);

  // =====================================================================================================================
  // Fish: one painted skin and one material for the whole animal, so a school costs little. A rigid head with a jaw, a
  // spine of bending sections that carry the back and belly fins, a tail, and two fins that row.
  // =====================================================================================================================
  const FISH = {
    numbers: [
      ['depth', 'Body depth', .5, 1.9, 1], ['width', 'Body width', .5, 1.6, 1], ['headSize', 'Head size', .7, 1.5, 1], ['snout', 'Snout', 0, 1.5, .5], ['jaw', 'Jaw and teeth', 0, 1.5, .3],
      ['hump', 'Hump', 0, 1.2, .2], ['stalk', 'Tail stalk', .5, 1.6, 1], ['eyeSize', 'Eye size', .6, 2, 1.1], ['dorsal', 'Back fin height', 0, 1.8, 1], ['dorsalLen', 'Back fin length', .3, 1.3, .9],
      ['anal', 'Belly fin', 0, 1.6, .8], ['pectoral', 'Side fins', .3, 2, 1], ['tail', 'Tail size', .5, 1.8, 1], ['fork', 'Tail fork', 0, 1, .5], ['streamer', 'Streamers', 0, 1.5, 0],
      ['whisker', 'Whiskers', 0, 1.5, 0], ['lure', 'Lure', 0, 1.5, 0], ['spines', 'Spines', 0, 1.5, 0],
      ['scale', 'Mark size', .5, 2, 1], ['density', 'Mark count', .3, 1.8, 1], ['outline', 'Outline', 0, 1, .5], ['shade', 'Pale belly', 0, 1, .7], ['gloss', 'Gloss', 0, 1, .4], ['glow', 'Glow', 0, 1, 0]],
    choices: { pattern: ['bars', 'lines', 'spots', 'koi', 'clown', 'scales', 'tiger', 'saddle', 'plain'], finKind: ['rayed', 'sail', 'spiky', 'veil'] },
    labels: { pattern: 'Skin marks', finKind: 'Fins' },
    colours: [['base', 'Skin'], ['mark', 'Marks'], ['mark2', 'Second marks'], ['edge', 'Outline'], ['under', 'Belly'], ['fin', 'Fins'], ['finTip', 'Fin tips'], ['eye', 'Eyes']],
  };
  const fishDefaults = () => {
    const g = { kind: 'fish', seed: 1, pattern: 'bars', finKind: 'rayed', base: '#f3a22c', mark: '#20304e', mark2: '#fff3d6', edge: '#1c2238', under: '#fff0cf', fin: '#f6c24a', finTip: '#e2542a', eye: '#f7e06a' };
    for (const [k, , , , d] of FISH.numbers) g[k] = d;
    return g;
  };
  const fishPresets = {
    'Reef bar': { ...fishDefaults(), seed: 3, depth: 1.35 },
    'Clown': { ...fishDefaults(), seed: 5, pattern: 'clown', base: '#f06a1e', mark: '#1a1414', mark2: '#fffaf0', edge: '#1a1414', under: '#f8a04a', fin: '#f58a2a', finTip: '#1a1414', eye: '#20140e', depth: 1.15, tail: .8, fork: .05, dorsal: .8 },
    'Koi': { ...fishDefaults(), seed: 8, pattern: 'koi', base: '#f6f1e8', mark: '#e4502a', mark2: '#1c1a1e', edge: '#40201a', under: '#fffaf0', fin: '#f4e6d4', finTip: '#e4502a', eye: '#20140e', depth: .9, width: 1.3, whisker: .8, tail: 1.3, fork: .7, finKind: 'veil' },
    'Fang lantern': { ...fishDefaults(), seed: 13, pattern: 'spots', base: '#231a34', mark: '#56e6e0', mark2: '#120e1c', edge: '#56e6e0', under: '#3a2c50', fin: '#3a2c58', finTip: '#56e6e0', eye: '#d8fff8', depth: 1.3, headSize: 1.4, jaw: 1.4, lure: 1.2, eyeSize: .8, dorsal: .5, tail: .8, glow: .8, outline: .2, finKind: 'spiky' },
    'Lionfin': { ...fishDefaults(), seed: 21, pattern: 'tiger', base: '#f4e2c8', mark: '#a8321e', mark2: '#5a1a12', edge: '#5a1a12', under: '#fff4e0', fin: '#e8c8a0', finTip: '#a8321e', eye: '#f0b030', depth: 1.1, dorsal: 1.7, pectoral: 1.9, spines: 1.2, finKind: 'spiky', tail: 1.1, fork: .1 },
    'Moon disc': { ...fishDefaults(), seed: 34, pattern: 'lines', base: '#dfe9f4', mark: '#3466c8', mark2: '#f4d23a', edge: '#1a2c5a', under: '#ffffff', fin: '#f4d23a', finTip: '#3466c8', eye: '#101828', depth: 1.85, width: .6, dorsal: 1.5, anal: 1.5, streamer: 1.2, snout: 1.1, tail: .9, finKind: 'sail' },
    'Needle': { ...fishDefaults(), seed: 55, pattern: 'lines', base: '#58c8b0', mark: '#1e5a6a', mark2: '#e8fff0', edge: '#143a44', under: '#effff6', fin: '#9ae8d0', finTip: '#1e5a6a', eye: '#f4e06a', depth: .5, width: .7, snout: 1.5, dorsal: .5, dorsalLen: .4, tail: 1, fork: 1, stalk: .6 },
  };

  // Skin seen from the side, snout at the left. The lowest strip holds flat colours for fins, eyes and teeth.
  const SW = { fin: 0, finDark: 1, finTip: 2, eye: 3, dark: 4, white: 5, under: 6, glow: 7 };
  function paintFish(g, W = 512, H = 256, B = 64) {
    const c = document.createElement('canvas'); c.width = W; c.height = H + B;
    const x = c.getContext('2d'), rnd = rng(g.seed * 6151 + 29), sc = g.scale, n = v => Math.max(1, Math.round(v * g.density)), M = H / 2;
    x.fillStyle = g.base; x.fillRect(0, 0, W, H); x.lineJoin = 'round';
    const edge = () => { if (g.outline > .05) { x.lineWidth = 1.5 + g.outline * 3.5; x.strokeStyle = g.edge; x.stroke(); } };
    const poly = (pts, colour) => { x.beginPath(); pts.forEach((p, i) => x[i ? 'lineTo' : 'moveTo'](p[0], p[1])); x.closePath(); x.fillStyle = colour; x.fill(); edge(); };
    const blob = (cx, cy, rx, ry, colour) => { const k = 9, pts = []; for (let i = 0; i < k; i++) { const a = i / k * TAU, r = .68 + rnd() * .5; pts.push([cx + Math.cos(a) * rx * r, cy + Math.sin(a) * ry * r]); } poly(pts, colour); };
    const X0 = W * .24, X1 = W * .86;                                    // the marked part of the body: behind the head, before the tail
    if (g.pattern === 'bars') for (let i = 0, m = n(6); i < m; i++) { const cx = X0 + (X1 - X0) * (i + .5) / m, wd = W * .03 * sc, s = (rnd() - .5) * 14; poly([[cx - wd + s, -4], [cx + wd + s, -4], [cx + wd * .7 - s, H + 4], [cx - wd * .7 - s, H + 4]], i % 2 ? g.mark2 : g.mark); }
    else if (g.pattern === 'lines') for (let i = 0, m = n(4); i < m; i++) { const cy = M + (i - (m - 1) / 2) * H * .16 / Math.max(.6, g.density), wd = H * .028 * sc; poly([[W * .1, cy - wd], [W * .5, cy - wd - 5], [W * .9, cy - wd * .6], [W * .9, cy + wd * .6], [W * .5, cy + wd - 5], [W * .1, cy + wd]], i % 2 ? g.mark2 : g.mark); }
    else if (g.pattern === 'spots') for (let i = 0, m = n(34); i < m; i++) blob(W * (.2 + rnd() * .68), M + (rnd() - .5) * H * .62, W * .014 * sc * (.6 + rnd()), W * .014 * sc * (.6 + rnd()), rnd() < .7 ? g.mark : g.mark2);
    else if (g.pattern === 'koi') for (let i = 0, m = n(7); i < m; i++) blob(W * (.14 + .74 * (i + rnd() * .6) / m), M - H * (.05 + rnd() * .3), W * .05 * sc * (.6 + rnd()), H * .16 * sc * (.6 + rnd() * .8), rnd() < .62 ? g.mark : g.mark2);
    else if (g.pattern === 'clown') for (const [cx, wd] of [[W * .2, W * .035], [W * .5, W * .05], [W * .8, W * .03]]) { poly([[cx - wd * sc, -4], [cx + wd * sc, -4], [cx + wd * 1.3 * sc, M], [cx + wd * sc, H + 4], [cx - wd * sc, H + 4], [cx - wd * 1.3 * sc, M]], g.mark2); }
    else if (g.pattern === 'tiger') for (let i = 0, m = n(11); i < m; i++) { const cx = X0 + (X1 - X0) * i / m, wd = W * .016 * sc * (.7 + rnd() * .6), len = H * (.5 + rnd() * .4), j = (rnd() - .5) * wd * 2; poly([[cx - wd, -4], [cx + wd, -4], [cx + wd * .6 + j, len * .5], [cx + (rnd() - .5) * wd * 3, len], [cx - wd * .6 + j, len * .5]], i % 2 ? g.mark : g.mark2); }
    else if (g.pattern === 'saddle') {
      for (let i = 0, m = n(5); i < m; i++) { const cx = X0 + (X1 - X0) * (i + .5) / m, a = W * .04 * sc; poly([[cx - a, -4], [cx + a, -4], [cx + a * .5, M * .8], [cx - a * .5, M * .8]], g.mark); }
      for (let i = 0, m = n(9); i < m; i++) { x.beginPath(); x.arc(W * (.2 + .68 * i / m), M + H * .08, 4 * sc, 0, TAU); x.fillStyle = g.mark2; x.fill(); }
    } else if (g.pattern === 'scales') {
      x.fillStyle = g.mark; x.globalAlpha = .55; x.fillRect(X0, 0, X1 - X0, M); x.globalAlpha = 1;
      x.strokeStyle = g.edge; x.lineWidth = 1.5 + g.outline * 1.5; x.globalAlpha = .7;
      const st = 15 * sc; for (let r = 0; r * st * .7 < H; r++) for (let q = 0; X0 + q * st < X1; q++) { x.beginPath(); x.arc(X0 + q * st + (r % 2 ? st / 2 : 0), r * st * .7, st * .52, -.5 * Math.PI, .5 * Math.PI); x.stroke(); }
      x.globalAlpha = 1;
    }
    // Pale belly with a cut edge, a darker back.
    if (g.shade > .05) { x.globalAlpha = g.shade; x.beginPath(); x.moveTo(0, H); x.lineTo(0, H * .72); for (let px = 0; px <= W; px += W / 16) x.lineTo(px, H * (.72 + (rnd() - .5) * .05)); x.lineTo(W, H); x.closePath(); x.fillStyle = g.under; x.fill(); x.globalAlpha = 1; }
    x.fillStyle = g.edge; x.globalAlpha = .28; x.fillRect(0, 0, W, H * .14); x.globalAlpha = 1;
    // The face: a band through the eye, the gill cover, the mouth.
    if (g.pattern === 'clown' || g.pattern === 'tiger' || g.pattern === 'saddle') poly([[W * .07, -4], [W * .13, -4], [W * .11, H * .7], [W * .06, H * .7]], g.mark);
    x.beginPath(); x.arc(W * .16, M, H * .36, -.42 * Math.PI, .42 * Math.PI); x.lineWidth = 3 + g.outline * 3; x.strokeStyle = g.edge; x.globalAlpha = .8; x.stroke();
    x.beginPath(); x.moveTo(0, M + H * .1); x.lineTo(W * .055, M + H * .12); x.lineWidth = 3; x.stroke(); x.globalAlpha = 1;
    // Brush strokes along the body.
    x.lineCap = 'round';
    for (let i = 0; i < 300; i++) {
      const px = rnd() * W, py = rnd() * H, len = W * (.015 + rnd() * .05);
      x.beginPath(); x.moveTo(px, py); x.quadraticCurveTo(px + len * .5, py + (rnd() - .5) * 8, px + len, py + (rnd() - .5) * 5);
      x.lineWidth = 1.5 + rnd() * 5; x.strokeStyle = rnd() < .5 ? '#1a0e0a' : '#fff8ee'; x.globalAlpha = .05 + rnd() * .12; x.stroke();
    }
    x.globalAlpha = 1;
    [g.fin, blend(g.fin, g.edge, .45), g.finTip, g.eye, '#0c0a0c', '#ffffff', g.under, blend(g.mark, '#ffffff', .5)].forEach((col, i) => { x.fillStyle = col; x.fillRect(i * B, H, B, B); });
    return c;
  }

  function fish(T, genes, opts = {}) {
    const g = { ...fishDefaults(), ...genes }, group = new T.Group(), made = [];
    const map = new T.CanvasTexture(paintFish(g)); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 4; made.push(map);
    const material = opts.material ? opts.material('skin', { map, gloss: g.gloss, glow: g.glow }) : new T.MeshLambertMaterial({ map });
    const BL = .82, Hh = .17 * g.depth, Wd = .075 * g.width, VS = Hh * 1.5, TOT = 320;
    const chip = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7 + g.seed) * 43758.5453; return v - Math.floor(v); };
    const uvSkin = (px, py) => [clamp(.5 - px, 0, 1), 1 - (128 - clamp(py / VS, -1, 1) * 126) / TOT];
    const uvSw = name => [(SW[name] + .5) * 64 / 512, .1];
    // Parts gather triangles; each becomes one mesh on its own pivot.
    const part = () => ({ pos: [], uv: [] });
    const tri = (P, a, b, c, ua, ub, uc) => { P.pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]); P.uv.push(ua[0], ua[1], ub[0], ub[1], uc[0], uc[1]); };
    const finish = (P, parent) => { const b = new T.BufferGeometry(); b.setAttribute('position', new T.Float32BufferAttribute(P.pos, 3)); b.setAttribute('uv', new T.Float32BufferAttribute(P.uv, 2)); b.computeVertexNormals(); made.push(b); const m = new T.Mesh(b, material); m.castShadow = true; parent.add(m); return m; };
    const pivot = (parent, px = 0, py = 0, pz = 0) => { const p = new T.Group(); p.position.set(px, py, pz); parent.add(p); return p; };
    const smooth = t => t * t * (3 - 2 * t);
    const curve = (rows, t) => { for (let i = 0; i < rows.length - 1; i++) if (t <= rows[i + 1][0]) { const k = smooth((t - rows[i][0]) / (rows[i + 1][0] - rows[i][0])); return lerp(rows[i][1], rows[i + 1][1], k); } return rows[rows.length - 1][1]; };
    const sn = .1 + g.snout * .1, hs = g.headSize;
    const high = t => Hh * curve([[0, .1 + (1 - g.snout / 1.5) * .22], [sn, .62 * hs], [.3, 1], [.62, .8], [.88, .2 * g.stalk], [1, .17 * g.stalk]], t);
    const wide = t => Wd * curve([[0, .2], [sn, .85 * hs], [.28, 1], [.6, .7], [.88, .16 * g.stalk], [1, .1]], t);
    const lift = t => Hh * g.hump * .5 * Math.exp(-(((t - .3) / .13) ** 2));
    const xAt = t => .5 - t * BL;
    // A length of body between two places along it, written into a part whose own origin is at x0.
    const K = 8, ring = (t, x0, key) => { const pts = []; for (let j = 0; j <= K; j++) { const a = j / K * TAU, cy = Math.cos(a), f = 1 + (chip(key, Math.min(j % K, K - j % K)) - .5) * .12, y = (cy > 0 ? high(t) + lift(t) : high(t) * .94) * cy * f; pts.push([xAt(t) - x0, y, Math.sin(a) * wide(t) * f, xAt(t), y]); } return pts; };
    const span = (P, ta, tb, x0, key) => { const A = ring(ta, x0, key), B = ring(tb, x0, key + 1); for (let j = 0; j < K; j++) { const a = A[j], b = B[j], c = A[j + 1], d = B[j + 1], ua = uvSkin(a[3], a[4]), ub = uvSkin(b[3], b[4]), uc = uvSkin(c[3], c[4]), ud = uvSkin(d[3], d[4]); tri(P, a, b, c, ua, ub, uc); tri(P, c, b, d, uc, ub, ud); } };
    // A fin: a flat outline in the XY plane, drawn on both faces, optionally turned about x so it stands out sideways.
    const slab = (P, pts, sw, at = [0, 0, 0], turn = 0, thick = .004) => {
      const u = uvSw(sw), co = Math.cos(turn), si = Math.sin(turn), put = (p, z) => [at[0] + p[0], at[1] + p[1] * co - z * si, at[2] + p[1] * si + z * co];
      const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length, cy = pts.reduce((s, p) => s + p[1], 0) / pts.length;
      for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; tri(P, put([cx, cy], thick), put(a, thick / 2), put(b, thick / 2), u, u, u); tri(P, put([cx, cy], thick), put(b, thick / 2), put(a, thick / 2), u, u, u); tri(P, put([cx, cy], -thick), put(b, -thick / 2), put(a, -thick / 2), u, u, u); tri(P, put([cx, cy], -thick), put(a, -thick / 2), put(b, -thick / 2), u, u, u); }
    };
    const spike = (P, a, b, r, sw) => { const u = uvSw(sw), d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], s = Math.abs(d[1]) > Math.abs(d[0]) ? [[r, 0, 0], [0, 0, r]] : [[0, r, 0], [0, 0, r]]; const c = [0, 1, 2, 3].map(i => { const an = i / 4 * TAU; return [a[0] + s[0][0] * Math.cos(an) + s[1][0] * Math.sin(an), a[1] + s[0][1] * Math.cos(an) + s[1][1] * Math.sin(an), a[2] + s[0][2] * Math.cos(an) + s[1][2] * Math.sin(an)]; }); for (let i = 0; i < 4; i++) { tri(P, c[i], c[(i + 1) % 4], b, u, u, u); tri(P, c[(i + 1) % 4], c[i], b, u, u, u); } };
    const gem = (P, c, r, sw) => { const u = uvSw(sw), v = [[r[0], 0, 0], [-r[0], 0, 0], [0, r[1], 0], [0, -r[1], 0], [0, 0, r[2]], [0, 0, -r[2]]].map(p => [c[0] + p[0], c[1] + p[1], c[2] + p[2]]); for (const [a, b, d] of [[0, 2, 4], [2, 1, 4], [1, 3, 4], [3, 0, 4], [2, 0, 5], [1, 2, 5], [3, 1, 5], [0, 3, 5]]) tri(P, v[a], v[b], v[d], u, u, u); };

    // Head and shoulders: rigid.
    const HT = .3, x0 = xAt(HT), root = pivot(group, x0, 0, 0), head = part();
    { const cuts = [0, sn * .5, sn, (sn + HT) / 2, HT]; for (let i = 0; i < cuts.length - 1; i++) span(head, cuts[i], cuts[i + 1], x0, i); const tip = ring(0, x0, 0), c = [xAt(0) - x0 + .004, 0, 0], u = uvSkin(.5, 0); for (let j = 0; j < K; j++) tri(head, c, tip[j], tip[j + 1], u, u, u); }
    const er = .028 * g.eyeSize * hs, ex = xAt(sn * .95) - x0, ey = high(sn) * .32;
    for (const side of [1, -1]) { const ez = side * wide(sn) * .86; gem(head, [ex, ey, ez], [er, er, er * .6], 'eye'); gem(head, [ex + er * .15, ey + er * .1, ez + side * er * .42], [er * .5, er * .6, er * .3], 'dark'); gem(head, [ex + er * .35, ey + er * .4, ez + side * er * .6], [er * .2, er * .2, er * .12], 'white'); }
    if (g.lure > .1) { const b = [xAt(sn) - x0, high(sn) * .9, 0], e = [b[0] + .12 * g.lure, b[1] + .12 * g.lure, 0]; spike(head, b, e, .006, 'dark'); gem(head, [e[0] + .01, e[1] - .012, 0], [.022, .022, .022], 'glow'); }
    if (g.jaw > .5) for (let q = 0; q < 4; q++) for (const side of [1, -1]) spike(head, [xAt(.01 + q * .018) - x0, -high(.02) * .2, side * wide(.03 + q * .02) * .7], [xAt(.01 + q * .018) - x0 + .004, -high(.02) * .2 - .02 * g.jaw, side * wide(.03 + q * .02) * .7], .005, 'white');
    if (g.spines > .1) for (let q = 0; q < 3; q++) spike(head, [xAt(sn + q * .05) - x0, high(sn + q * .05) * .9, 0], [xAt(sn + q * .05) - x0 - .03, high(sn + q * .05) + .05 * g.spines, 0], .007, 'finTip');
    const shell = finish(head, root);
    // Lower jaw.
    const jaw = pivot(root, xAt(sn * 1.2) - x0, -high(sn) * .5, 0), jawP = part(), jl = BL * sn * 1.2 + g.jaw * .02;
    { const u = uvSw('under'), w0 = wide(sn) * .8, d = high(sn) * .38, a = [0, 0, w0], b = [0, 0, -w0], c = [jl, .01 + g.jaw * .012, wide(.01) * .9], e = [jl, .01 + g.jaw * .012, -wide(.01) * .9], k = [jl * .4, -d, 0];
      tri(jawP, a, c, e, u, u, u); tri(jawP, a, e, b, u, u, u); tri(jawP, a, k, c, u, u, u); tri(jawP, c, k, e, u, u, u); tri(jawP, e, k, b, u, u, u); tri(jawP, b, k, a, u, u, u);
      if (g.jaw > .5) for (let q = 0; q < 3; q++) for (const side of [1, -1]) spike(jawP, [jl * (.55 + q * .16), .008, side * w0 * (.6 - q * .12)], [jl * (.55 + q * .16), .012 + .024 * g.jaw, side * w0 * (.6 - q * .12)], .005, 'white');
      if (g.whisker > .1) for (const side of [1, -1]) spike(jawP, [jl * .8, -.004, side * w0 * .4], [jl * .5, -.05 * g.whisker - .02, side * (w0 * .4 + .06 * g.whisker)], .004, 'finDark'); }
    finish(jawP, jaw);
    // Side fins row; small belly fins hang under the shoulders.
    const oars = [];
    for (const side of [1, -1]) {
      const s = .13 * g.pectoral, o = pivot(root, -.01, -high(HT) * .25, side * wide(HT) * .95), P = part();
      slab(P, [[0, 0], [-s * .3, s * .12], [-s, s * .5], [-s * 1.05, s * .9], [-s * .5, s * .95], [.01, s * .35]], 'fin'); slab(P, [[-s * .1, s * .2], [-s * .9, s * .62], [-s * .85, s * .7]], 'finDark', [0, 0, 0], 0, .007); slab(P, [[-s * .7, s * .86], [-s * 1.05, s * .9], [-s * .98, s * .6]], 'finTip', [0, 0, 0], 0, .007);
      finish(P, o); oars.push({ o, side });
      slab(head, [[0, 0], [-.04, -.07 * g.anal - .02], [-.09, -.05 * g.anal - .01], [-.05, 0]], 'fin', [-.02, -high(HT) * .85, side * wide(HT) * .3], side * -.35);
    }
    // The spine: bending sections with the back and belly fins on them.
    const N = 6, joints = [], d0 = .24, d1 = Math.min(.9, d0 + .56 * g.dorsalLen), finH = t => { const k = clamp((t - d0) / (d1 - d0), 0, 1); return .16 * g.dorsal * (g.finKind === 'sail' ? Math.sin(Math.PI * k) ** .5 : g.finKind === 'veil' ? .5 + k * .7 : Math.sin(Math.PI * Math.min(1, k * 1.25 + .08)) ** .6 * (1 - k * .35)); };
    let parent = root, last = HT;
    for (let i = 0; i < N; i++) {
      const ta = HT + (1 - HT) * i / N, tb = HT + (1 - HT) * (i + 1) / N, ja = xAt(ta), joint = pivot(parent, ja - (i ? xAt(last) : x0), 0, 0), P = part();
      span(P, ta - .012, tb, ja, 10 + i);
      // Back fin, cut into rays.
      for (let q = 0; q < 2; q++) {
        const t0 = lerp(ta, tb, q / 2), t1 = lerp(ta, tb, (q + 1) / 2);
        if (g.dorsal > .08 && t1 > d0 && t0 < d1) {
          const h0 = finH(t0), h1 = finH(t1), b0 = high(t0) + lift(t0), b1 = high(t1) + lift(t1), lean = .035, odd = (i * 2 + q) % 2;
          if (g.finKind === 'spiky') { spike(P, [xAt(t0) - ja, b0 * .9, 0], [xAt(t0) - ja - lean * 2, b0 + h0 * 1.25, 0], .007, 'finTip'); slab(P, [[xAt(t0) - ja, b0 * .85], [xAt(t0) - ja - lean, b0 + h0 * .7], [xAt(t1) - ja - lean, b1 + h1 * .7], [xAt(t1) - ja, b1 * .85]], odd ? 'fin' : 'finDark'); }
          else { slab(P, [[xAt(t0) - ja, b0 * .85], [xAt(t0) - ja - lean, b0 + h0 * (odd ? 1 : .9)], [xAt(t1) - ja - lean, b1 + h1 * (odd ? .9 : 1)], [xAt(t1) - ja, b1 * .85]], odd ? 'fin' : 'finDark'); slab(P, [[xAt(t0) - ja - lean, b0 + h0 * .8], [xAt(t0) - ja - lean, b0 + h0], [xAt(t1) - ja - lean, b1 + h1], [xAt(t1) - ja - lean, b1 + h1 * .8]], 'finTip', [0, 0, 0], 0, .007); }
        }
        if (g.anal > .08 && t0 > .56 && t1 < .9) { const k0 = (t0 - .56) / .34, k1 = (t1 - .56) / .34, a0 = .1 * g.anal * Math.sin(Math.PI * Math.min(1, k0 + .15)) ** .7, a1 = .1 * g.anal * Math.sin(Math.PI * Math.min(1, k1 + .15)) ** .7; slab(P, [[xAt(t0) - ja, -high(t0) * .8], [xAt(t0) - ja - .03, -high(t0) - a0], [xAt(t1) - ja - .03, -high(t1) - a1], [xAt(t1) - ja, -high(t1) * .8]], (i * 2 + q) % 2 ? 'fin' : 'finDark'); }
        if (g.spines > .5 && t0 > .3 && t0 < .8) for (const side of [1, -1]) spike(P, [xAt(t0) - ja, 0, side * wide(t0) * .9], [xAt(t0) - ja - .03, .01, side * (wide(t0) + .035 * g.spines)], .006, 'finTip');
      }
      if (g.streamer > .1 && i === 2) { spike(P, [xAt(ta) - ja, high(ta) + finH(ta) * .8, 0], [xAt(ta) - ja - .3 * g.streamer, high(ta) + finH(ta) + .06, 0], .006, 'finTip'); }
      finish(P, joint); joints.push(joint); parent = joint; last = ta;
    }
    // Tail.
    const tailP = part(), tail = pivot(parent, xAt(1) - xAt(last), 0, 0), a = .2 * g.tail, b = .17 * g.tail * (g.finKind === 'veil' ? 1.25 : 1), f = g.fork, p0 = high(1) * .9;
    slab(tailP, [[.02, p0], [-a * .5, b * .75], [-a * (1 + f * .25), b], [-a * (1 - f * .7), 0], [-a * (1 + f * .25), -b], [-a * .5, -b * .75], [.02, -p0]], 'fin');
    for (const s of [1, -1]) { slab(tailP, [[0, s * p0 * .5], [-a * .95, s * b * .8], [-a * .9, s * b * .62]], 'finDark', [0, 0, 0], 0, .008); slab(tailP, [[0, s * p0 * .2], [-a * .85, s * b * .36], [-a * .8, s * b * .22]], 'finDark', [0, 0, 0], 0, .008); slab(tailP, [[-a * .8, s * b * .92], [-a * (1 + f * .25), s * b], [-a * (.95 + f * .1), s * b * .66]], 'finTip', [0, 0, 0], 0, .008); }
    if (g.streamer > .1) for (const s of [1, -1]) spike(tailP, [-a, s * b * .95, 0], [-a - .25 * g.streamer, s * b * 1.15, 0], .006, 'finTip');
    finish(tailP, tail);

    let phase = g.seed % 7;
    return {
      group, shell, materials: [material], genes: g,
      update(dt, { walk = 0, time = 0 } = {}) {
        phase += dt * (2.2 + walk * 11);
        const amp = .07 + walk * .13;
        for (let i = 0; i < N; i++) joints[i].rotation.y = amp * (.35 + i / N) * Math.sin(phase - i * .75);
        tail.rotation.y = amp * 2 * Math.sin(phase - N * .75);
        root.rotation.y = -amp * .55 * Math.sin(phase + .4);
        jaw.rotation.z = -(.05 + g.jaw * .1 + .14 * Math.max(0, Math.sin(time * 1.1 + g.seed)) ** 6);
        for (const o of oars) { o.o.rotation.x = o.side * (1.05 + .35 * Math.sin(phase * .8 + o.side)); o.o.rotation.y = o.side * .25 * Math.sin(phase * .8 + 1); }
      },
      dispose() { for (const m of made) m.dispose(); material.dispose(); },
    };
  }

  function randomFish(seed) {
    const r = rng(seed * 3266489917 >>> 0), g = fishDefaults(), pick = list => list[Math.floor(r() * list.length)];
    g.seed = seed;
    for (const [key, , lo, hi] of FISH.numbers) g[key] = lerp(lo, hi, r());
    Object.assign(g, { depth: .6 + r() * 1.1, width: .7 + r() * .7, hump: r() < .25 ? r() : 0, jaw: r() < .3 ? .6 + r() * .9 : r() * .4, streamer: r() < .2 ? .5 + r() : 0, whisker: r() < .2 ? .5 + r() : 0, lure: 0, spines: r() < .2 ? .5 + r() : 0, glow: 0, gloss: .3 + r() * .4, outline: .3 + r() * .5, eyeSize: .9 + r() * .7 });
    g.pattern = pick(FISH.choices.pattern); g.finKind = pick(FISH.choices.finKind);
    const h = r(), far = h + .38 + r() * .24, scheme = Math.floor(r() * 3);
    if (scheme === 0) Object.assign(g, { base: hex(h, .85, .55), mark: hex(far, .6, .2), mark2: hex(h + .1, .6, .9), edge: hex(far, .55, .14), under: hex(h + .05, .7, .88), fin: hex(h + .08, .85, .62), finTip: hex(far, .8, .5) });
    else if (scheme === 1) Object.assign(g, { base: hex(h, .3, .88), mark: hex(far, .85, .5), mark2: hex(far + .5, .4, .16), edge: hex(far, .5, .2), under: hex(h, .3, .97), fin: hex(far, .7, .7), finTip: hex(far, .9, .45) });
    else Object.assign(g, { base: hex(h, .55, .34), mark: hex(far, .9, .6), mark2: hex(h, .5, .14), edge: hex(h, .6, .1), under: hex(h + .05, .5, .7), fin: hex(far, .8, .55), finTip: hex(far + .1, .9, .7) });
    g.eye = r() < .5 ? hex(r(), .9, .6) : '#f4e9c8';
    return g;
  }
  function fishFor(id, palette, q = {}) {
    const g = randomFish(hashOf(id) % 100000);
    if (palette && palette.length >= 4) {
      const [base, dark, light, accent] = palette;
      Object.assign(g, { base, mark: accent, mark2: dark, edge: blend(dark, '#000000', .35), under: light, fin: blend(accent, light, .25), finTip: accent });
    }
    if (q.needle) Object.assign(g, { depth: .5, width: .7, snout: 1.5, stalk: .6, dorsalLen: .4 });
    if (q.puffer) Object.assign(g, { depth: 1.3, width: 1.6, spines: 1.3, tail: .7, dorsal: .4 });
    if (q.disc) Object.assign(g, { depth: 1.8, width: .6 });
    if (q.bighead) g.headSize = 1.45;
    if (q.lure) Object.assign(g, { lure: 1.1, jaw: Math.max(g.jaw, 1) });
    if (q.fangs) g.jaw = Math.max(g.jaw, 1.1);
    if (q.whisk) g.whisker = 1;
    if (q.spines) g.spines = Math.max(g.spines, 1);
    if (q.glowspots || q.lure) g.glow = .7;
    return g;
  }
  kinds.fish = { name: 'Fish', spec: FISH, defaults: fishDefaults, presets: fishPresets, build: fish, random: randomFish, view: .85 };

  // =====================================================================================================================
  // Turtle: a domed shell of painted plates, a head on a neck, four flippers that row, and things growing on its back.
  // =====================================================================================================================
  const TURTLE = {
    numbers: [
      ['shellW', 'Shell width', .7, 1.4, 1], ['shellL', 'Shell length', .8, 1.3, 1], ['dome', 'Dome', .3, 1.5, .8], ['ridge', 'Back ridge', 0, 1.2, .4], ['rimSpikes', 'Rim spikes', 0, 1.5, .3],
      ['headSize', 'Head size', .7, 1.6, 1], ['neck', 'Neck', .5, 1.6, 1], ['beak', 'Beak', .3, 1.5, .8], ['flipper', 'Front flippers', .6, 1.7, 1], ['hind', 'Hind flippers', .5, 1.6, 1],
      ['tailLen', 'Tail', 0, 1.6, .6], ['eyeSize', 'Eye size', .6, 1.8, 1], ['growth', 'Growth', 0, 1.6, .6],
      ['scale', 'Mark size', .5, 2, 1], ['density', 'Mark count', .3, 1.8, 1], ['outline', 'Outline', 0, 1, .7], ['gloss', 'Gloss', 0, 1, .4], ['glow', 'Glow', 0, 1, 0]],
    choices: { pattern: ['plates', 'rays', 'rings', 'mottle', 'moss', 'plain'], growthKind: ['none', 'coral', 'moss', 'crystal', 'barnacles'] },
    labels: { pattern: 'Shell marks', growthKind: 'Growing on it' },
    colours: [['base', 'Shell'], ['mark', 'Marks'], ['edge', 'Outline'], ['skin', 'Skin'], ['skinMark', 'Skin marks'], ['under', 'Belly'], ['sprout', 'Growth'], ['eye', 'Eyes']],
  };
  const turtleDefaults = () => {
    const g = { kind: 'turtle', seed: 1, pattern: 'plates', growthKind: 'coral', base: '#6f8f4a', mark: '#c9b25a', edge: '#2d3a1e', skin: '#8fae6a', skinMark: '#3f5a2c', under: '#e8dfae', sprout: '#f2788a', eye: '#1a140e' };
    for (const [k, , , , d] of TURTLE.numbers) g[k] = d;
    return g;
  };
  const turtlePresets = {
    'Coral back': { ...turtleDefaults(), seed: 2 },
    'Sun ray': { ...turtleDefaults(), seed: 7, pattern: 'rays', growthKind: 'none', base: '#c8862e', mark: '#f6d67a', edge: '#4a2a12', skin: '#e8c88a', skinMark: '#6a3a16', under: '#fff0c8', growth: 0, dome: 1.1 },
    'Moss elder': { ...turtleDefaults(), seed: 11, pattern: 'moss', growthKind: 'moss', base: '#5a6a52', mark: '#7fae3a', edge: '#262e22', skin: '#7a8a6a', skinMark: '#3a4632', under: '#c8c8a0', sprout: '#8ac83a', growth: 1.3, dome: .6, shellW: 1.25, rimSpikes: .8 },
    'Frost shell': { ...turtleDefaults(), seed: 17, pattern: 'rings', growthKind: 'crystal', base: '#a8d0e8', mark: '#ffffff', edge: '#3a5a7a', skin: '#d8ecf6', skinMark: '#6a9ac0', under: '#ffffff', sprout: '#d6f6ff', eye: '#20304a', growth: 1.1, ridge: 1, glow: .3 },
    'Ember dome': { ...turtleDefaults(), seed: 23, pattern: 'plates', growthKind: 'barnacles', base: '#2a2224', mark: '#ff7a2a', edge: '#ff5a1a', skin: '#3a2e30', skinMark: '#ff7a2a', under: '#5a4644', sprout: '#8a7a70', eye: '#ffd24a', growth: .8, glow: .8, rimSpikes: 1.3, outline: 1 },
  };

  // The shell from above, head to the right, mirrored about the middle line: a row of plates down the back, a row each
  // side, and a rim of small ones.
  function paintCarapace(g, S = 512) {
    const c = document.createElement('canvas'); c.width = c.height = S;
    const x = c.getContext('2d'), rnd = rng(g.seed * 4447 + 13), M = S / 2;
    x.fillStyle = blend(g.base, g.edge, .25); x.fillRect(0, 0, S, S); x.lineJoin = 'round';
    const plate = pts => {
      x.beginPath(); pts.forEach((p, i) => x[i ? 'lineTo' : 'moveTo'](p[0], p[1])); x.closePath(); x.fillStyle = g.base; x.fill();
      const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length, cy = pts.reduce((s, p) => s + p[1], 0) / pts.length, at = k => pts.map(p => [cx + (p[0] - cx) * k, cy + (p[1] - cy) * k]);
      const ring = k => { const q = at(k); x.beginPath(); q.forEach((p, i) => x[i ? 'lineTo' : 'moveTo'](p[0], p[1])); x.closePath(); };
      if (g.pattern === 'plates') { ring(.62 * Math.min(1.3, g.scale)); x.fillStyle = g.mark; x.fill(); ring(.28); x.fillStyle = blend(g.mark, g.edge, .5); x.fill(); }
      else if (g.pattern === 'rays') { x.strokeStyle = g.mark; x.lineWidth = 3 * g.scale; for (let i = 0, n = Math.round(9 * g.density); i < n; i++) { const a = i / n * TAU + rnd(); x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx + Math.cos(a) * S * .09, cy + Math.sin(a) * S * .09); x.stroke(); } x.save(); ring(1); x.restore(); }
      else if (g.pattern === 'rings') for (const k of [.8, .55, .3]) { ring(k); x.lineWidth = 3 * g.scale; x.strokeStyle = g.mark; x.stroke(); }
      else if (g.pattern === 'mottle' || g.pattern === 'moss') for (let i = 0, n = Math.round(4 * g.density); i < n; i++) { x.beginPath(); x.ellipse(cx + (rnd() - .5) * S * .08, cy + (rnd() - .5) * S * .08, S * .018 * g.scale * (.6 + rnd()), S * .014 * g.scale * (.6 + rnd()), rnd() * 3, 0, TAU); x.fillStyle = g.mark; x.fill(); }
      ring(1); x.lineWidth = 2 + g.outline * 6; x.strokeStyle = g.edge; x.stroke();
    };
    // Along the back: five plates straddling the middle line (only the upper half is drawn, then mirrored).
    const xs = [.1, .26, .44, .62, .78, .9].map(v => v * S), hw = S * .1;
    for (let i = 0; i < 5; i++) plate([[xs[i] + 6, M + 4], [xs[i] + 6, M - hw * .5], [(xs[i] + xs[i + 1]) / 2, M - hw], [xs[i + 1] - 6, M - hw * .5], [xs[i + 1] - 6, M + 4]]);
    for (let i = 0; i < 4; i++) { const a = xs[i] + S * .08, b = xs[i + 1] + S * .08; plate([[a, M - hw - 6], [a - S * .03, M - S * .3], [(a + b) / 2, M - S * .36], [b + S * .03, M - S * .3], [b, M - hw - 6], [(a + b) / 2, M - hw * .62]]); }
    for (let i = 0; i < 9; i++) { const a0 = Math.PI * i / 9, a1 = Math.PI * (i + 1) / 9, r0 = S * .385, r1 = S * .49; plate([[M - Math.cos(a0) * r0, M - Math.sin(a0) * r0 * .92], [M - Math.cos(a0) * r1, M - Math.sin(a0) * r1 * .96], [M - Math.cos(a1) * r1, M - Math.sin(a1) * r1 * .96], [M - Math.cos(a1) * r0, M - Math.sin(a1) * r0 * .92]]); }
    if (g.pattern === 'moss') for (let i = 0; i < 26 * g.density; i++) { x.beginPath(); x.ellipse(rnd() * S, rnd() * M, S * .03 * g.scale * (.5 + rnd()), S * .022 * g.scale * (.5 + rnd()), rnd() * 3, 0, TAU); x.fillStyle = g.mark; x.globalAlpha = .75; x.fill(); x.globalAlpha = 1; }
    x.lineCap = 'round';
    for (let i = 0; i < 260; i++) {
      const px = rnd() * S, py = rnd() * M, a = rnd() * TAU, len = S * (.015 + rnd() * .04);
      x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(a) * len, py + Math.sin(a) * len);
      x.lineWidth = 1.5 + rnd() * 5; x.strokeStyle = rnd() < .5 ? '#1a0e0a' : '#fff8ee'; x.globalAlpha = .05 + rnd() * .12; x.stroke();
    }
    x.globalAlpha = 1;
    x.save(); x.translate(0, S); x.scale(1, -1); x.drawImage(c, 0, 0, S, M, 0, 0, S, M); x.restore();
    return c;
  }
  function paintHide(g, S = 128) {
    const c = document.createElement('canvas'); c.width = c.height = S;
    const x = c.getContext('2d'), rnd = rng(g.seed * 2971 + 3);
    x.fillStyle = g.skinMark; x.fillRect(0, 0, S, S);
    // Scales: pale cells between dark seams.
    for (let r = 0; r < 7; r++) for (let q = 0; q < 7; q++) { const cx = (q + .5 + (r % 2 ? .5 : 0)) * S / 7, cy = (r + .5) * S / 7, k = 5; x.beginPath(); for (let i = 0; i <= k; i++) { const a = i / k * TAU + r; x[i ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * S * .062 * (.8 + rnd() * .3), cy + Math.sin(a) * S * .062 * (.8 + rnd() * .3)); } x.fillStyle = blend(g.skin, g.skinMark, rnd() * .25); x.fill(); }
    for (let i = 0; i < 60; i++) { x.beginPath(); x.moveTo(rnd() * S, rnd() * S); x.lineTo(rnd() * S, rnd() * S); x.lineWidth = 1 + rnd() * 3; x.strokeStyle = rnd() < .5 ? '#1a0e0a' : '#fff8ee'; x.globalAlpha = .04 + rnd() * .08; x.stroke(); }
    return c;
  }

  function turtle(T, genes, opts = {}) {
    const g = { ...turtleDefaults(), ...genes }, k = toolkit(T, opts, g.seed), { group, mat, tex, mesh, pivot, ball, horn, chip } = k, rs = rng(g.seed * 613 + 1);
    const shellMat = mat('shell', { map: tex(paintCarapace(g)), gloss: g.gloss, glow: g.glow }), hideMat = mat('hide', { map: tex(paintHide(g)), gloss: g.gloss * .6 });
    const underMat = mat('under', { color: g.under, gloss: .2 }), sproutMat = mat('sprout', { color: g.sprout, gloss: .3 }), sproutDark = mat('sproutdark', { color: blend(g.sprout, g.edge, .4), gloss: .3 });
    const rimMat = mat('rim', { color: blend(g.base, g.edge, .5), gloss: g.gloss }), eyeMat = mat('eye', { color: g.eye, gloss: 1 }), beakMat = mat('beak', { color: blend(g.skin, g.under, .5), gloss: .5 }), sparkMat = new T.MeshBasicMaterial({ color: '#ffffff' });
    k.materials.push(sparkMat);
    const A = .3 * g.shellL, B = .24 * g.shellW, H = .13 * g.dome;                       // half length, half width, height
    const geo = (pos, idx, uv) => { const b = new T.BufferGeometry(); b.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); if (uv) b.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); b.setIndex(idx); return b; };
    const rimAt = th => { const cs = Math.cos(th), sn = Math.sin(th), r = 1 - (cs < 0 ? .1 * cs * cs : 0); return [A * cs * r, B * sn * (cs < 0 ? 1 - .12 * cs * cs : 1)]; };
    const top = (rho, th) => { const [rx, rz] = rimAt(th), ridge = g.ridge * .22 * Math.exp(-((rz * rho / (B * .16)) ** 2)) * (1 - rho * rho); return [rx * rho, H * ((1 - rho ** 2.4) ** .7 + ridge) , rz * rho]; };
    // The carapace: a few rings of flat plates.
    const R = 5, S = 20, pos = [], uv = [], idx = [];
    for (let r = 0; r <= R; r++) for (let s = 0; s <= S; s++) {
      const rho = r / R, th = s / S * TAU, p = top(rho, th), f = r > 0 && r < R ? 1 + (chip(r, Math.min(s % S, S - s % S)) - .5) * .12 : 1;
      pos.push(p[0], p[1] * f, p[2]); uv.push(.5 + p[0] / (A * 2.04), .5 + p[2] / (B * 2.04));
    }
    for (let r = 0; r < R; r++) for (let s = 0; s < S; s++) { const a = r * (S + 1) + s, b = a + S + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
    const shell = mesh(geo(pos, idx, uv), shellMat);
    // A thick lip round the edge and the pale plate underneath.
    { const p2 = [], i2 = []; for (let s = 0; s <= S; s++) { const th = s / S * TAU, [rx, rz] = rimAt(th), out = 1.07 + (s % 2 ? g.rimSpikes * .09 : 0); p2.push(rx, 0, rz, rx * out, -H * .12, rz * out, rx * .9, -H * .3, rz * .9); }
      for (let s = 0; s < S; s++) { const a = s * 3, b = a + 3; i2.push(a, a + 1, b, b, a + 1, b + 1, a + 1, a + 2, b + 1, b + 1, a + 2, b + 2); }
      mesh(geo(p2, i2), rimMat);
      const p3 = [0, -H * .42, 0], i3 = []; for (let s = 0; s <= S; s++) { const [rx, rz] = rimAt(s / S * TAU); p3.push(rx * .9, -H * .3, rz * .9); } for (let s = 0; s < S; s++) i3.push(0, 2 + s, 1 + s);
      mesh(geo(p3, i3), underMat); }
    // A flipper: a thick blade drawn in the XZ plane, pointing along +x from its shoulder.
    const blade = (pts, thick) => {
      const n = pts.length, cx = pts.reduce((s, p) => s + p[0], 0) / n, cz = pts.reduce((s, p) => s + p[1], 0) / n, p4 = [], u4 = [], i4 = [], span = Math.max(...pts.map(p => Math.hypot(p[0], p[1]))) || 1;
      for (const y of [thick / 2, -thick / 2]) { p4.push(cx, y * 2, cz); u4.push(cx / span, cz / span + .5); for (const p of pts) { p4.push(p[0], y * .3, p[1]); u4.push(p[0] / span, p[1] / span + .5); } }
      for (let i = 0; i < n; i++) { const a = 1 + i, b = 1 + (i + 1) % n, o = n + 1; i4.push(0, b, a, 0, a, b, o, o + a, o + b, o, o + b, o + a); }
      return geo(p4, i4, u4);
    };
    const limbs = [];
    for (const side of [1, -1]) {
      const f = .34 * g.flipper, front = pivot(group, A * .55, -H * .12, side * B * .8); front.rotation.y = -side * .95;
      mesh(blade([[0, -.03], [f * .35, -.05], [f * .8, -.035], [f, .01], [f * .7, .045], [f * .25, .05], [0, .03]], .028), hideMat, front);
      const h = .16 * g.hind, back = pivot(group, -A * .7, -H * .12, side * B * .62); back.rotation.y = -side * 2.5;
      mesh(blade([[0, -.025], [h * .6, -.04], [h, 0], [h * .6, .04], [0, .025]], .022), hideMat, back);
      limbs.push({ front, back, side });
    }
    // Neck and head.
    const neck = pivot(group, A * .86, -H * .02, 0), nl = .09 * g.neck, hs = g.headSize, hr = .05 * hs;
    mesh(k.loft([{ x: -.03, w: .04 * hs, top: .034 * hs, bot: .03 * hs, key: 40 }, { x: nl, w: .034 * hs, top: .03 * hs, bot: .028 * hs, key: 41 }], 6, (s, v, p) => [p[0] * 4, v]), hideMat, neck);
    const head = pivot(neck, nl, .004, 0);
    mesh(k.loft([[-.01, .66, .62, .5], [.3, 1, .95, .6], [.62, .9, .8, .5], [.9, .5, .42, .34], [1.02, .04, .04, .04]].map(([s, w, t, b], i) => ({ x: s * hr * 2.1, w: w * hr, top: t * hr, bot: b * hr, key: 50 + i })), 6, (s, v, p) => [p[0] * 6, v]), hideMat, head);
    mesh(horn([[0, 0, 0], [.012 * g.beak, -.004, 0], [.03 * g.beak, -.024 * g.beak, 0]], .02 * hs, .8, 4, 4), beakMat, head).position.set(hr * 1.75, hr * .1, 0);
    const er = .014 * g.eyeSize * hs;
    for (const side of [1, -1]) { const e = pivot(head, hr * 1.25, hr * .42, side * hr * .74); mesh(ball(er, 1, 1, .7), eyeMat, e); mesh(ball(er * .3), sparkMat, e).position.set(er * .3, er * .45, side * er * .5); mesh(ball(er * 1.2, 1.3, .35, .8), hideMat, e).position.y = er * .85; }
    const tail = pivot(group, -A * .96, -H * .1, 0);
    if (g.tailLen > .05) mesh(horn([[0, 0, 0], [-.04 * g.tailLen, 0, 0], [-.11 * g.tailLen, -.012, 0]], .02, .7, 4, 5), hideMat, tail);
    // What grows on its back: the same things that grow on the rocks it sleeps among.
    if (g.growthKind !== 'none' && g.growth > .05) for (let i = 0, n = Math.round(3 + g.growth * 7); i < n; i++) {
      const p = top(.15 + rs() * .62, rs() * TAU), s = (.6 + rs() * .8) * (.5 + g.growth * .5), at = pivot(group, p[0], p[1] * .96, p[2]);
      if (g.growthKind === 'coral') for (let b = 0, m = 3 + Math.floor(rs() * 3); b < m; b++) { const a = rs() * TAU, l = .05 * s * (.6 + rs() * .7); mesh(horn([[0, 0, 0], [Math.cos(a) * l * .2, l * .6, Math.sin(a) * l * .2], [Math.cos(a) * l * .7, l, Math.sin(a) * l * .7]], .012 * s, 1, 4, 5), b % 2 ? sproutMat : sproutDark, at); }
      else if (g.growthKind === 'moss') mesh(ball(.032 * s, 1.3, .55, 1.2), i % 2 ? sproutMat : sproutDark, at);
      else if (g.growthKind === 'crystal') for (let b = 0; b < 3; b++) { const a = rs() * TAU, l = .09 * s * (.5 + rs() * .7); mesh(horn([[0, 0, 0], [Math.cos(a) * l * .15, l * .5, Math.sin(a) * l * .15], [Math.cos(a) * l * .3, l, Math.sin(a) * l * .3]], .016 * s, 1, 2, 4), b % 2 ? sproutMat : sproutDark, at); }
      else { const cone = new T.CylinderGeometry(.008 * s, .02 * s, .022 * s, 6, 1); mesh(cone, i % 2 ? sproutMat : sproutDark, at).position.y = .008 * s; }
    }
    let phase = g.seed % 5;
    return {
      group, shell, materials: k.materials, genes: g,
      update(dt, { walk = 0, time = 0 } = {}) {
        phase += dt * (1.3 + walk * 4.5);
        const power = .28 + walk * .5;
        for (const l of limbs) {
          const s = Math.sin(phase), c = Math.cos(phase);
          l.front.rotation.x = l.side * (-.1 + power * .9 * s); l.front.rotation.y = -l.side * (.95 + power * .5 * c);
          l.back.rotation.x = l.side * power * .4 * Math.sin(phase + 1.6); l.back.rotation.y = -l.side * (2.5 + power * .25 * Math.cos(phase + 1.6));
        }
        neck.rotation.y = .12 * Math.sin(time * .5 + g.seed); neck.rotation.z = .06 * Math.sin(phase * .5) + .05;
        tail.rotation.y = .3 * Math.sin(phase * .5);
      },
      dispose() { k.dispose(); },
    };
  }
  function randomTurtle(seed) {
    const r = rng(seed * 1597334677 >>> 0), g = turtleDefaults(), pick = list => list[Math.floor(r() * list.length)];
    g.seed = seed;
    for (const [key, , lo, hi] of TURTLE.numbers) g[key] = lerp(lo, hi, r());
    Object.assign(g, { glow: 0, growth: r() < .7 ? .3 + r() * 1.1 : 0, rimSpikes: r() < .4 ? r() * 1.4 : 0, gloss: .3 + r() * .4, outline: .5 + r() * .5 });
    g.pattern = pick(TURTLE.choices.pattern); g.growthKind = pick(TURTLE.choices.growthKind);
    const h = r(), far = h + .35 + r() * .3;
    if (r() < .5) Object.assign(g, { base: hex(h, .5, .42), mark: hex(h + .08, .65, .66), edge: hex(h, .5, .14), skin: hex(h + .04, .4, .6), skinMark: hex(h, .45, .28), under: hex(h + .06, .5, .86), sprout: hex(far, .8, .66) });
    else Object.assign(g, { base: hex(h, .7, .55), mark: hex(far, .8, .7), edge: hex(far + .5, .5, .16), skin: hex(far, .45, .72), skinMark: hex(far, .5, .36), under: hex(h, .4, .92), sprout: hex(h + .5, .7, .6) });
    return g;
  }
  function turtleFor(id, palette, q = {}) {
    const g = randomTurtle(hashOf(id) % 100000);
    if (palette && palette.length >= 4) {
      const [base, dark, light, accent] = palette;
      Object.assign(g, { base, mark: blend(base, light, .6), edge: blend(dark, '#000000', .3), skin: blend(base, light, .45), skinMark: dark, under: light, sprout: accent });
    }
    const grows = { coral: 'coral', sponge: 'coral', anemone: 'coral', moss: 'moss', stones: 'barnacles', crystal: 'crystal', ice: 'crystal' }[q.growth];
    g.growthKind = grows || (q.moss ? 'moss' : q.stones ? 'barnacles' : 'none'); g.growth = g.growthKind === 'none' ? 0 : Math.max(.7, g.growth);
    if (q.flatshell) g.dome = .4;
    if (q.spines) g.rimSpikes = 1.3;
    return g;
  }
  kinds.turtle = { name: 'Turtle', spec: TURTLE, defaults: turtleDefaults, presets: turtlePresets, build: turtle, random: randomTurtle, view: .8 };

  // =====================================================================================================================
  // Jelly: a painted bell that pulses, frilled arms under it and trailing threads. It swims crown first (+x).
  // =====================================================================================================================
  const JELLY = {
    numbers: [
      ['bellW', 'Bell width', .6, 1.7, 1], ['bellH', 'Bell height', .4, 1.7, 1], ['crown', 'Crown knob', 0, 1.5, .3], ['beads', 'Rim beads', 0, 1.5, .8],
      ['threads', 'Threads', 0, 1.5, .9], ['threadLen', 'Thread length', .4, 2, 1], ['arms', 'Arms', 0, 1.5, 1], ['armLen', 'Arm length', .4, 1.8, 1], ['frill', 'Frill', .3, 1.8, 1],
      ['scale', 'Mark size', .5, 2, 1], ['density', 'Mark count', .3, 1.8, 1], ['outline', 'Outline', 0, 1, .4], ['gloss', 'Gloss', 0, 1, .7], ['glow', 'Glow', 0, 1, .5]],
    choices: { pattern: ['rays', 'spots', 'rings', 'clover', 'stripes', 'plain'] },
    labels: { pattern: 'Bell marks' },
    colours: [['base', 'Bell'], ['mark', 'Marks'], ['edge', 'Rim'], ['inner', 'Arms and heart'], ['thread', 'Threads'], ['bead', 'Beads']],
  };
  const jellyDefaults = () => {
    const g = { kind: 'jelly', seed: 1, pattern: 'rays', base: '#f6c6da', mark: '#e2568c', edge: '#b02a6a', inner: '#ffe9c4', thread: '#f08ab0', bead: '#fff2c0' };
    for (const [k, , , , d] of JELLY.numbers) g[k] = d;
    return g;
  };
  const jellyPresets = {
    'Rose bell': { ...jellyDefaults(), seed: 2 },
    'Moon clover': { ...jellyDefaults(), seed: 6, pattern: 'clover', base: '#d6ecff', mark: '#8ab8f0', edge: '#5a8ad0', inner: '#f4b8e0', thread: '#bcd8ff', bead: '#ffffff', bellH: .6, bellW: 1.4, threads: 1.3, arms: .5 },
    'Ember lantern': { ...jellyDefaults(), seed: 12, pattern: 'spots', base: '#f08a2a', mark: '#fff0b0', edge: '#a8321a', inner: '#ffd27a', thread: '#e2542a', bead: '#fff0b0', bellH: 1.4, bellW: .8, glow: .9, threadLen: 1.6 },
    'Deep crown': { ...jellyDefaults(), seed: 19, pattern: 'rings', base: '#1c1a3a', mark: '#56e6e0', edge: '#56e6e0', inner: '#7a4ad0', thread: '#56e6e0', bead: '#d8fff8', crown: 1.3, glow: 1, arms: 1.4, armLen: 1.5, outline: .8 },
    'Striped sail': { ...jellyDefaults(), seed: 27, pattern: 'stripes', base: '#fff4d6', mark: '#3a2c6a', edge: '#3a2c6a', inner: '#f0a03a', thread: '#3a2c6a', bead: '#f0a03a', bellW: 1.2, threads: .6, threadLen: 1.8 },
  };
  // The bell from above its crown.
  function paintBell(g, S = 256) {
    const c = document.createElement('canvas'); c.width = c.height = S;
    const x = c.getContext('2d'), rnd = rng(g.seed * 5381 + 17), M = S / 2, n = v => Math.max(2, Math.round(v * g.density));
    const gr = x.createRadialGradient(M, M, S * .05, M, M, M); gr.addColorStop(0, blend(g.base, '#ffffff', .35)); gr.addColorStop(.7, g.base); gr.addColorStop(1, blend(g.base, g.edge, .5));
    x.fillStyle = gr; x.fillRect(0, 0, S, S);
    if (g.pattern === 'rays') for (let i = 0, m = n(10); i < m; i++) { const a = i / m * TAU, w = .09 * g.scale; x.beginPath(); x.moveTo(M + Math.cos(a) * S * .12, M + Math.sin(a) * S * .12); x.lineTo(M + Math.cos(a - w) * M, M + Math.sin(a - w) * M); x.lineTo(M + Math.cos(a + w) * M, M + Math.sin(a + w) * M); x.closePath(); x.fillStyle = g.mark; x.fill(); }
    else if (g.pattern === 'spots') for (let i = 0, m = n(26); i < m; i++) { const a = rnd() * TAU, r = (.15 + rnd() * .75) * M; x.beginPath(); x.arc(M + Math.cos(a) * r, M + Math.sin(a) * r, S * .028 * g.scale * (.5 + rnd()), 0, TAU); x.fillStyle = g.mark; x.fill(); }
    else if (g.pattern === 'rings') for (let i = 1, m = n(4); i <= m; i++) { x.beginPath(); x.arc(M, M, M * i / (m + .6), 0, TAU); x.lineWidth = S * .03 * g.scale; x.strokeStyle = g.mark; x.stroke(); }
    else if (g.pattern === 'stripes') for (let i = 0, m = n(22); i < m; i++) { const a = i / m * TAU; x.beginPath(); x.moveTo(M + Math.cos(a) * S * .1, M + Math.sin(a) * S * .1); x.lineTo(M + Math.cos(a) * M, M + Math.sin(a) * M); x.lineWidth = S * .016 * g.scale; x.strokeStyle = g.mark; x.stroke(); }
    if (g.pattern === 'clover' || g.pattern === 'plain' || g.pattern === 'rings') for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + .78; x.beginPath(); x.ellipse(M + Math.cos(a) * S * .15, M + Math.sin(a) * S * .15, S * .1 * g.scale, S * .07 * g.scale, a, 0, TAU); x.lineWidth = S * .028; x.strokeStyle = g.pattern === 'clover' ? g.mark : g.inner; x.stroke(); x.fillStyle = g.inner; x.globalAlpha = .5; x.fill(); x.globalAlpha = 1; }
    x.beginPath(); x.arc(M, M, M * .96, 0, TAU); x.lineWidth = S * (.03 + g.outline * .05); x.strokeStyle = g.edge; x.stroke();
    x.lineCap = 'round';
    for (let i = 0; i < 120; i++) { const a = rnd() * TAU, r = rnd() * M, len = S * (.02 + rnd() * .05); x.beginPath(); x.moveTo(M + Math.cos(a) * r, M + Math.sin(a) * r); x.lineTo(M + Math.cos(a) * (r + len), M + Math.sin(a) * (r + len)); x.lineWidth = 1 + rnd() * 4; x.strokeStyle = rnd() < .4 ? '#1a0e0a' : '#fff8ee'; x.globalAlpha = .05 + rnd() * .12; x.stroke(); }
    return c;
  }
  function jelly(T, genes, opts = {}) {
    const g = { ...jellyDefaults(), ...genes }, k = toolkit(T, opts, g.seed), { group, mat, tex, mesh, pivot, ball, horn, plate } = k, rs = rng(g.seed * 331 + 9);
    const bellMat = mat('bell', { map: tex(paintBell(g)), gloss: g.gloss, glow: g.glow }), innerMat = mat('inner', { color: g.inner, gloss: .4, glow: g.glow * .6 }), innerDark = mat('innerdark', { color: blend(g.inner, g.edge, .35), gloss: .4 });
    const threadMat = mat('thread', { color: g.thread, gloss: .3, glow: g.glow * .4 }), beadMat = mat('bead', { color: g.bead, gloss: .8, glow: g.glow }), rimMat = mat('rim', { color: g.edge, gloss: .5 });
    const R = .2 * g.bellW, Hb = .2 * g.bellH, K = 10, bell = pivot(group, .05, 0, 0);
    const rows = [[1.0, .02], [.94, .32], [.78, .62], [.52, .86], [.2, 1], [0, .96], [-.06, .84]];
    const shell = mesh(k.loft(rows.map(([hx, r], i) => ({ x: hx * Hb, w: r * R, top: r * R, bot: r * R, key: i ? i : undefined })), K, (s, v, p) => [.5 + p[2] / (R * 2.04), .5 + p[1] / (R * 2.04)]), bellMat, bell);
    mesh(k.loft([[.5, .02], [.3, .5], [0, .78], [-.05, .8]].map(([hx, r], i) => ({ x: hx * Hb, w: r * R, top: r * R, bot: r * R })), 8, () => [.5, .5]), innerDark, bell);
    if (g.crown > .08) { mesh(ball(.03 * g.crown, 1.2, 1, 1), beadMat, bell).position.x = Hb * 1.02; mesh(ball(.045 * g.crown, .5, 1, 1), rimMat, bell).position.x = Hb * .96; }
    if (g.beads > .08) for (let i = 0; i < K * 2; i++) { const a = i / (K * 2) * TAU; mesh(ball(.012 + g.beads * .012, 1, 1, 1), i % 2 ? beadMat : rimMat, bell).position.set(-.05 * Hb, Math.cos(a) * R * .86, Math.sin(a) * R * .86); }
    // Frilled arms: ribbons of overlapping plates that trail and curl.
    const chains = [];
    for (let i = 0, n = Math.round(g.arms * 4); i < n; i++) {
      const a = i / n * TAU + .4, links = [], segL = .075 * g.armLen;
      let parent = pivot(group, .04, Math.cos(a) * R * .22, Math.sin(a) * R * .22); parent.rotation.x = a;
      for (let j = 0; j < 5; j++) {
        const link = pivot(parent, j ? -segL : 0, 0, 0), w = .045 * g.frill * (1 - j * .14);
        mesh(plate([[.01, 0], [-segL * .3, w], [-segL * .8, w * .7], [-segL * 1.05, 0], [-segL * .8, -w * .6], [-segL * .3, -w * .9]], .008), j % 2 ? innerMat : innerDark, link);
        links.push(link); parent = link;
      }
      chains.push({ links, lag: .9, amp: .32, off: rs() * 6, axis: 'z' });
    }
    // Threads from the rim.
    for (let i = 0, n = Math.round(g.threads * 9); i < n; i++) {
      const a = (i + .5) / n * TAU, links = [], segL = .13 * g.threadLen;
      let parent = pivot(group, .04, Math.cos(a) * R * .82, Math.sin(a) * R * .82); parent.rotation.x = a;
      for (let j = 0; j < 3; j++) { const link = pivot(parent, j ? -segL : 0, 0, 0); mesh(horn([[0, 0, 0], [-segL * .5, 0, 0], [-segL * 1.02, 0, 0]], .007 * (1 - j * .25), 1, 2, 4), threadMat, link); if (j === 2) mesh(ball(.008), beadMat, link).position.x = -segL; links.push(link); parent = link; }
      chains.push({ links, lag: 1.2, amp: .22, off: rs() * 6, axis: 'z' });
    }
    let phase = g.seed % 5;
    return {
      group, shell, materials: k.materials, genes: g,
      update(dt, { walk = 0, time = 0 } = {}) {
        phase += dt * (1.6 + walk * 3);
        // Shut fast, open slowly.
        const c = (phase / TAU) % 1, shut = c < .3 ? Math.sin(c / .3 * Math.PI * .5) : Math.cos((c - .3) / .7 * Math.PI * .5);
        bell.scale.set(1 + shut * .22, 1 - shut * .16, 1 - shut * .16);
        for (const ch of chains) ch.links.forEach((l, j) => { l.rotation.z = ch.amp * (j ? 1 : .4) * Math.sin(phase - j * ch.lag + ch.off) + (j === 0 ? -shut * .25 : 0); });
      },
      dispose() { k.dispose(); },
    };
  }
  function randomJelly(seed) {
    const r = rng(seed * 2654435769 >>> 0), g = jellyDefaults(), pick = list => list[Math.floor(r() * list.length)];
    g.seed = seed;
    for (const [key, , lo, hi] of JELLY.numbers) g[key] = lerp(lo, hi, r());
    g.pattern = pick(JELLY.choices.pattern); g.glow = .3 + r() * .7;
    const h = r(), far = h + .3 + r() * .4;
    if (r() < .6) Object.assign(g, { base: hex(h, .7, .84), mark: hex(h + .04, .8, .58), edge: hex(h + .06, .7, .4), inner: hex(far, .8, .82), thread: hex(h, .7, .72), bead: hex(far, .6, .92) });
    else Object.assign(g, { base: hex(h, .5, .16), mark: hex(far, .9, .6), edge: hex(far, .9, .6), inner: hex(far + .15, .7, .5), thread: hex(far, .8, .6), bead: hex(far, .5, .9), glow: 1 });
    return g;
  }
  function jellyFor(id, palette) {
    const g = randomJelly(hashOf(id) % 100000);
    if (palette && palette.length >= 4) { const [base, dark, light, accent] = palette; Object.assign(g, { base, mark: accent, edge: dark, inner: light, thread: blend(accent, light, .4), bead: light }); }
    return g;
  }
  kinds.jelly = { name: 'Jelly', spec: JELLY, defaults: jellyDefaults, presets: jellyPresets, build: jelly, random: randomJelly, view: .8 };

  globalThis.HushLab = { jelly, jellyFor, randomJelly, turtle, turtleFor, randomTurtle, CRAB, SERPENT, kinds, kindOf, build, defaults, presets, crab, serpent, randomCrab, randomSerpent, mutate, crabFor, serpentFor, fishFor, fish, randomFish, paintShell, paintSkin, paintFish };
})();
