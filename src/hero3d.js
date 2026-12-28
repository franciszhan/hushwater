// Hushwater: the Lamplighter, the one character of the game and its most detailed model.
// HushHero.build(T, opts) -> { group, height, hold, rodTip, bladeTip, update(dt, s), dress(look), dispose(), info() }
//   Model space: Y up, he faces +X (the bow), +Z is his right hand (starboard), the soles of his feet are at y = 0.
//   He is about 25.5 units tall to the top of the hat (the lamp stalk and the stowed rod rise above that).
//   opts.material(m): the two lit materials (body, cloth) are passed through it; the glowing one never is.
//   opts.oarLock [x, y, z]: where the sculling oar pivots, in his own space (default [-13, 4.5, 0]).
//   s = { time, speed, turn, rowPhase, rowPower, pose, poseT, pull: [x, z], strain, faceYaw, bigness, wind: [x, z] }, all optional.
//     pose: row | idle | cast | wait | bite | fight | net | harpoon | gun | show | lift | hurt | dock | swim. Poses cross-fade.
//     pull (or s.aim) is a direction in his space; a yaw of a means he faces (cos a, 0, -sin a), as with rotation.y.
//     wind is the true wind in his space, about 0..1 long; the wind of his own way is added from speed.
//     swim: he leaps (0 to .6 s) and then crawls flat at y = 0, which the caller should put at the waterline; oar, rod and
//     harpoon vanish (group.userData.gear tells how much of them is left, 1..0) and the hat is towed behind on its cord.
//   look = { hat: { color, accent, style }, mask: { ... }, robe: { ... }, rod: { rank 1..5 }, scarf: '#hex' }, style 1..12.
//     Each style step changes the cut, so dress() rebuilds the geometry; it is cheap and rare.
// How it is made: one skeleton of about sixty bones, every vertex bound rigidly to one bone, so the whole figure with oar,
// rod grip, harpoon and every hanging thing is ONE skinned draw call (vertex colours times one painted canvas atlas), plus
// one for what glows (eyes, lamps) and one for the cloth and the bending rod, which are moved on the CPU. Three in all.
// Arms and legs are solved with two-bone IK each frame, so hands stay on the oar and rod and feet stay on the deck.
// Everything that hangs (charms, lamps, sleeves, coat panels, gourd, tassels) is a small pendulum in his own space.
(() => {
  'use strict';
  const TAU = Math.PI * 2, PI = Math.PI;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const ease = t => t * t * (3 - 2 * t);
  const step = (a, b, v) => ease(clamp((v - a) / (b - a), 0, 1));
  const bump = t => (t <= 0 || t >= 1 ? 0 : Math.sin(t * PI));
  const hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
  const rng = seed => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const wrapPi = a => Math.atan2(Math.sin(a), Math.cos(a));
  const parse = (hex) => { let h = String(hex || '#888888').trim(); if (h[0] === '#') h = h.slice(1); if (h.length === 3) h = h.replace(/./g, '$&$&'); const n = parseInt(h.slice(0, 6), 16); return Number.isFinite(n) && h.length >= 6 ? [(n >> 16) & 255, (n >> 8) & 255, n & 255] : [136, 136, 136]; };
  const css = (hex, mul = 1, a = 1) => { const [r, g, b] = parse(hex), f = v => Math.round(clamp(v * mul, 0, 255)); return a >= 1 ? `rgb(${f(r)},${f(g)},${f(b)})` : `rgba(${f(r)},${f(g)},${f(b)},${a})`; };
  const lin = hex => parse(hex).map(v => { v /= 255; return v <= .04045 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); });

  // The paintbox: what his things are made of.
  const C = {
    ink: '#1b181c', hood: '#25222c', skin: '#c48f66', wrap: '#e8dfc6', reed: '#e3cf96', straw: '#d2b56c', strawDark: '#8f733a', wood: '#93633a', woodDark: '#54361f',
    lacquer: '#7c211b', leather: '#74482b', leatherDark: '#452a1b', bronze: '#c6923a', bronzeDark: '#7d5a22', brass: '#eebf45', gold: '#f3cb52', cord: '#3a2c20', rope: '#d0b889',
    bone: '#efe6cf', glass: '#a9e2d4', iron: '#565a63', orange: '#e07a3c', teal: '#3f8f86', sage: '#9fb8a8', trouser: '#806c4d', flame: '#ffd778', ember: '#ff9a3a', eye: '#ffe08a',
  };
  const DEFAULT = { hat: { color: '#e6d49c', accent: '#b5412c', style: 1 }, mask: { color: '#f2ead8', accent: '#d8342a', style: 1 }, robe: { color: '#27336b', accent: '#e9dcae', style: 1 }, rod: { rank: 1 }, scarf: '#e2452c' };
  const normal = (look) => {
    const l = look || {}, part = (k) => ({ color: (l[k] && l[k].color) || DEFAULT[k].color, accent: (l[k] && l[k].accent) || DEFAULT[k].accent, style: clamp(Math.round((l[k] && l[k].style) || 1), 1, 12) });
    return { hat: part('hat'), mask: part('mask'), robe: part('robe'), rod: { rank: clamp(Math.round((l.rod && l.rod.rank) || 1), 1, 5) }, scarf: l.scarf || DEFAULT.scarf };
  };
  const keyOf = L => [L.hat.color, L.hat.accent, L.hat.style, L.mask.color, L.mask.accent, L.mask.style, L.robe.color, L.robe.accent, L.robe.style, L.rod.rank, L.scarf].join('|');

  // ---- the painted atlas -----------------------------------------------------------------------------------------
  // One 1024 canvas. Regions in pixels [x, y, w, h]; flat-coloured parts point at the white square and use vertex colour.
  const SIZE = 1024;
  const REG = {
    robe: [0, 0, 512, 512], hat: [512, 0, 256, 256], mask: [768, 0, 256, 320], weave: [512, 256, 128, 128], wood: [640, 256, 128, 128], sash: [512, 384, 256, 64], scarf: [512, 448, 256, 64],
    leather: [0, 512, 128, 128], thatch: [128, 512, 128, 128], trim: [256, 512, 256, 64], wrap: [256, 576, 128, 128], blade: [384, 576, 128, 256], pack: [0, 640, 256, 128], rope: [0, 768, 256, 64], white: [896, 896, 128, 128],
  };
  const inRegion = (g, r, fn) => { g.save(); g.beginPath(); g.rect(r[0], r[1], r[2], r[3]); g.clip(); g.translate(r[0], r[1]); fn(r[2], r[3]); g.restore(); };
  // His device: a lamp flame standing over three ripples, inside a ring.
  function emblem(g, x, y, r, ink, lit, rich) {
    g.save(); g.translate(x, y); g.lineCap = 'round';
    g.strokeStyle = ink; g.lineWidth = r * .13; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.stroke();
    if (rich) { g.lineWidth = r * .05; g.beginPath(); g.arc(0, 0, r * 1.2, 0, TAU); g.stroke(); for (let k = 0; k < 12; k++) { const a = k / 12 * TAU; g.beginPath(); g.moveTo(Math.cos(a) * r * 1.28, Math.sin(a) * r * 1.28); g.lineTo(Math.cos(a) * r * 1.42, Math.sin(a) * r * 1.42); g.stroke(); } }
    g.fillStyle = lit; g.beginPath(); g.moveTo(0, -r * .74); g.bezierCurveTo(r * .46, -r * .2, r * .36, r * .14, 0, r * .18); g.bezierCurveTo(-r * .36, r * .14, -r * .46, -r * .2, 0, -r * .74); g.fill();
    g.strokeStyle = ink; g.lineWidth = r * .1;
    for (let k = 0; k < 3; k++) { g.beginPath(); g.ellipse(0, r * .4, r * (.26 + k * .2), r * (.09 + k * .075), 0, PI * .06, PI * .94); g.stroke(); }
    g.restore();
  }
  function paintRobe(g, w, h, base, accent, style) {
    const r = rng(11), gold = style >= 7 ? '#e9b949' : accent, half = h / 2;
    g.fillStyle = css(base); g.fillRect(0, 0, w, h);
    for (let k = 0; k < 90; k++) {                                          // dye streaks, so the cloth is not flat
      g.strokeStyle = k % 2 ? css(base, 1.35, .28) : css(base, .55, .34); g.lineWidth = 3 + r() * 7;
      const x = r() * w, y = r() * h; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - .5) * 26, y + 24 + r() * 60); g.stroke();
    }
    const rings = (x, y, rad, n) => {                                       // rain rings in resist dye
      for (let q = 0; q < n; q++) { g.strokeStyle = css(q % 2 ? gold : accent, 1, .92); g.lineWidth = Math.max(3, rad * .15); g.beginPath(); g.arc(x, y, rad * (1 - q / n * .78), 0, TAU); g.stroke(); }
      g.fillStyle = css(gold); g.beginPath(); g.arc(x, y, rad * .14, 0, TAU); g.fill();
    };
    const count = style >= 4 ? 3 : 2;
    for (let k = 0; k < 7; k++) { const x = (k * 83 + 30) % w, y = 26 + ((k * 57) % (half - 60)); if (Math.abs(x - w / 2) > 96) rings(x, y, 17 + (k % 3) * 7, count); }
    emblem(g, w / 2, half * .5, style >= 10 ? 74 : style >= 2 ? 56 : 40, css(accent), css(style >= 7 ? '#f0c24c' : accent), style >= 6);
    // The lower half is the skirt and sleeve cloth: rings above a broad wave hem.
    for (let k = 0; k < 9; k++) rings((k * 119 + 50) % w, half + 24 + ((k * 71) % 110), 15 + (k % 3) * 8, count);
    const hem = style >= 10 ? 78 : style >= 4 ? 64 : 46, top = h - hem;
    g.fillStyle = css(accent); g.fillRect(0, top, w, hem);
    g.fillStyle = css(base);                                                 // wave teeth biting down into the band
    for (let x = 0; x < w; x += 32) { g.beginPath(); g.moveTo(x, top - 1); g.quadraticCurveTo(x + 10, top + 22, x + 24, top + 20); g.quadraticCurveTo(x + 20, top + 8, x + 32, top - 1); g.fill(); }
    if (style >= 4) { g.fillStyle = css(gold); g.fillRect(0, top - 14, w, 6); }
    if (style >= 7) { g.fillStyle = css(base); for (let x = 8; x < w; x += 32) { g.beginPath(); g.arc(x + 8, h - 20, 7, 0, TAU); g.fill(); } }
    if (style >= 10) { g.fillStyle = css('#e9b949'); g.fillRect(0, h - 9, w, 9); }
    g.fillStyle = css(base, .5, .5); g.fillRect(0, half - 3, w, 3);
  }
  // The mask, face on: u across, v up. Eyes at v .55, the brow at .66, the prow down the middle to .34, the grille at .2.
  function paintMask(g, w, h, base, accent, style, lit) {
    const r = rng(5), cx = w / 2, Y = v => h * (1 - v), gold = '#f0c24c';
    g.fillStyle = css(base); g.fillRect(0, 0, w, h);
    for (let k = 0; k < 46; k++) { g.strokeStyle = k % 2 ? css(base, .78, .3) : css(base, 1.2, .3); g.lineWidth = 1.5 + r() * 3; const x = r() * w, y = r() * h; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - .5) * 8, y + 30 + r() * 70); g.stroke(); }
    const edge = g.createRadialGradient(cx, h * .48, w * .25, cx, h * .5, w * .78); edge.addColorStop(0, 'rgba(0,0,0,0)'); edge.addColorStop(1, 'rgba(40,20,10,.5)'); g.fillStyle = edge; g.fillRect(0, 0, w, h);
    g.lineCap = 'round'; g.lineJoin = 'round';
    // The prow: a flame on the forehead that runs down the nose like a keel.
    g.fillStyle = css(accent);
    g.beginPath(); g.moveTo(cx, Y(.99)); g.bezierCurveTo(cx + 44, Y(.9), cx + 30, Y(.76), cx + 11, Y(.66)); g.lineTo(cx + 9, Y(.4)); g.lineTo(cx, Y(.33)); g.lineTo(cx - 9, Y(.4)); g.lineTo(cx - 11, Y(.66)); g.bezierCurveTo(cx - 30, Y(.76), cx - 44, Y(.9), cx, Y(.99)); g.fill();
    if (style >= 12) { g.strokeStyle = css(gold); g.lineWidth = 3; g.beginPath(); g.moveTo(cx, Y(.95)); g.lineTo(cx, Y(.36)); g.stroke(); }
    for (const side of [-1, 1]) {
      const ex = cx + side * w * .225, ey = Y(.555);
      // Brow: one heavy stroke, low at the nose and flying up at the temple.
      g.strokeStyle = css(accent); g.lineWidth = 15; g.beginPath(); g.moveTo(cx + side * 22, Y(.648)); g.quadraticCurveTo(ex + side * 4, Y(.70), cx + side * w * .46, Y(.745)); g.stroke();
      if (style >= 5) { g.fillStyle = css(gold); for (let k = 0; k < 4; k++) { g.beginPath(); g.arc(cx + side * (34 + k * 22), Y(.668 + k * .021), 3.2, 0, TAU); g.fill(); } }
      // The eye: a lamp slit cut through the wood.
      g.fillStyle = '#140f0e'; g.beginPath(); g.ellipse(ex, ey, 40, 17, side * -.28, 0, TAU); g.fill();
      g.fillStyle = css(C.eye); g.beginPath(); g.ellipse(ex + side * 2, ey, 24, 9, side * -.28, 0, TAU); g.fill();
      // Cheek: wave ticks under the eye.
      g.strokeStyle = css(accent); g.lineWidth = 7;
      for (let k = 0; k < (style >= 2 ? 3 : 1); k++) { const y = Y(.455 - k * .052), x = cx + side * (w * .27 - k * 6); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + side * 16, y - 9, x + side * (38 - k * 5), y + 3); g.stroke(); }
      if (style >= 3) { g.strokeStyle = css(base, .5, .8); g.lineWidth = 3.5; g.beginPath(); for (let q = 0; q <= 26; q++) { const a = q / 26 * TAU * 1.6, rr = 3 + q * .62; g.lineTo(cx + side * (w * .345) + Math.cos(a) * rr * side, Y(.27) + Math.sin(a) * rr); } g.stroke(); }
    }
    // The mouth is a lantern grille: upright slits under a carved lip.
    const slits = 7;
    for (let k = 0; k < slits; k++) { const t = k - (slits - 1) / 2, x = cx + t * 15, len = 34 - Math.abs(t) * 6; g.fillStyle = '#140f0e'; g.fillRect(x - 4.2, Y(.235) - len * .42, 8.4, len); }
    g.strokeStyle = css(base, .42, .9); g.lineWidth = 5; g.beginPath(); g.moveTo(cx - 62, Y(.262)); g.quadraticCurveTo(cx, Y(.325), cx + 62, Y(.262)); g.stroke();
    g.fillStyle = css(accent); g.beginPath(); g.moveTo(cx, Y(.105)); g.lineTo(cx + 10, Y(.06)); g.lineTo(cx, Y(.015)); g.lineTo(cx - 10, Y(.06)); g.fill();
    if (style >= 10) { g.fillStyle = '#140f0e'; g.beginPath(); g.arc(cx, Y(.805), 15, 0, TAU); g.fill(); g.strokeStyle = css(gold); g.lineWidth = 4; g.beginPath(); g.arc(cx, Y(.805), 15, 0, TAU); g.stroke(); }
    g.strokeStyle = style >= 8 ? css(C.bronze) : css(base, .45); g.lineWidth = style >= 8 ? 16 : 9; g.strokeRect(0, 0, w, h);
    if (lit) {                                                              // the same face as it glows by itself
      g.fillStyle = 'rgba(0,0,0,.8)'; g.fillRect(0, 0, w, h);
      for (const side of [-1, 1]) { g.fillStyle = css(C.eye); g.beginPath(); g.ellipse(cx + side * w * .225 + side * 2, Y(.555), 26, 10, side * -.28, 0, TAU); g.fill(); }
      for (let k = 0; k < slits; k++) { const t = k - (slits - 1) / 2, len = 30 - Math.abs(t) * 6; g.fillStyle = css(C.ember, .75); g.fillRect(cx + t * 15 - 2.6, Y(.235) - len * .4, 5.2, len * .9); }
      if (style >= 10) { g.fillStyle = css(C.eye); g.beginPath(); g.arc(cx, Y(.805), 10, 0, TAU); g.fill(); }
    }
  }
  // The hat from straight above: woven rings, a painted band, his device on the back brim.
  function paintHat(g, w, h, base, accent, style) {
    const cx = w / 2, cy = h / 2, R = w / 2;
    g.fillStyle = css(base, .86); g.fillRect(0, 0, w, h);
    const sheen = g.createRadialGradient(cx, cy, R * .1, cx, cy, R); sheen.addColorStop(0, css(base, 1.12)); sheen.addColorStop(.7, css(base, .98)); sheen.addColorStop(1, css(base, .74)); g.fillStyle = sheen; g.fillRect(0, 0, w, h);
    g.strokeStyle = css(base, .5, .5); g.lineWidth = 2;
    for (let rr = 12; rr < R; rr += 10) { g.beginPath(); g.arc(cx, cy, rr, 0, TAU); g.stroke(); }
    for (let rr = 12, row = 0; rr < R; rr += 10, row++) { const n = Math.max(8, Math.round(rr * .42)); for (let k = 0; k < n; k++) { const a = (k + (row % 2) * .5) / n * TAU; g.beginPath(); g.moveTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); g.lineTo(cx + Math.cos(a + .05) * (rr + 10), cy + Math.sin(a + .05) * (rr + 10)); g.stroke(); } }
    g.strokeStyle = css(accent); g.lineWidth = style >= 4 ? 15 : 10; g.beginPath(); g.arc(cx, cy, R * .7, 0, TAU); g.stroke();
    if (style >= 4) { g.fillStyle = css(accent); for (let k = 0; k < 20; k++) { const a = k / 20 * TAU, b = a + TAU / 40, c = a + TAU / 20; g.beginPath(); g.moveTo(cx + Math.cos(a) * R * .78, cy + Math.sin(a) * R * .78); g.lineTo(cx + Math.cos(b) * R * .9, cy + Math.sin(b) * R * .9); g.lineTo(cx + Math.cos(c) * R * .78, cy + Math.sin(c) * R * .78); g.fill(); } }
    if (style >= 8) { g.strokeStyle = css(C.bronze); g.lineWidth = 6; g.beginPath(); g.arc(cx, cy, R * .955, 0, TAU); g.stroke(); }
    if (style >= 2) { g.save(); g.translate(cx - R * .56, cy); g.rotate(-PI / 2); g.fillStyle = css(base, 1.05); g.beginPath(); g.arc(0, 0, R * .2, 0, TAU); g.fill(); emblem(g, 0, 0, R * .16, css(C.ink), css(accent), false); g.restore(); }
    g.fillStyle = css(style >= 4 ? accent : base, style >= 4 ? 1 : .7); g.beginPath(); g.arc(cx, cy, R * .3, 0, TAU); g.fill();
    g.strokeStyle = css(style >= 10 ? C.gold : base, style >= 10 ? 1 : 1.1); g.lineWidth = 5; g.beginPath(); g.arc(cx, cy, R * .3, 0, TAU); g.stroke();
  }
  function paintAtlas(g, L, lit) {
    const r = rng(3);
    if (lit) { g.fillStyle = '#000'; g.fillRect(0, 0, SIZE, SIZE); inRegion(g, REG.mask, (w, h) => paintMask(g, w, h, L.mask.color, L.mask.accent, L.mask.style, true)); return; }
    g.fillStyle = '#fff'; g.fillRect(0, 0, SIZE, SIZE);
    inRegion(g, REG.robe, (w, h) => paintRobe(g, w, h, L.robe.color, L.robe.accent, L.robe.style));
    inRegion(g, REG.mask, (w, h) => paintMask(g, w, h, L.mask.color, L.mask.accent, L.mask.style, false));
    inRegion(g, REG.hat, (w, h) => paintHat(g, w, h, L.hat.color, L.hat.accent, L.hat.style));
    inRegion(g, REG.weave, (w, h) => {                                      // basket herringbone
      g.fillStyle = css(C.straw); g.fillRect(0, 0, w, h); g.lineWidth = 4;
      for (let y = -8, row = 0; y < h + 8; y += 12, row++) for (let x = -8, k = 0; x < w + 8; x += 12, k++) { g.strokeStyle = css(C.strawDark, (k + row) % 2 ? 1 : .7, .85); g.beginPath(); if ((k + row) % 2) { g.moveTo(x, y); g.lineTo(x + 10, y + 10); } else { g.moveTo(x + 10, y); g.lineTo(x, y + 10); } g.stroke(); }
      g.fillStyle = css(C.strawDark, .8); g.fillRect(0, 0, w, 7); g.fillRect(0, h - 7, w, 7);
    });
    inRegion(g, REG.wood, (w, h) => {
      g.fillStyle = css(C.wood); g.fillRect(0, 0, w, h);
      for (let k = 0; k < 40; k++) { g.strokeStyle = k % 3 ? css(C.woodDark, 1, .4) : css(C.wood, 1.3, .4); g.lineWidth = 1.5 + r() * 3.5; const y = r() * h; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(w * .3, y + (r() - .5) * 12, w * .7, y + (r() - .5) * 12, w, y + (r() - .5) * 8); g.stroke(); }
    });
    inRegion(g, REG.sash, (w, h) => {
      g.fillStyle = css(L.scarf, .86); g.fillRect(0, 0, w, h);
      g.fillStyle = css(L.scarf, .58); for (let y = 6; y < h; y += 14) g.fillRect(0, y, w, 4);
      g.fillStyle = css(C.gold, 1, .9); for (let x = 10; x < w; x += 28) { g.beginPath(); g.moveTo(x, h * .5 - 7); g.lineTo(x + 7, h * .5); g.lineTo(x, h * .5 + 7); g.lineTo(x - 7, h * .5); g.fill(); }
    });
    inRegion(g, REG.scarf, (w, h) => {                                      // u runs from the knot to the frayed end
      g.fillStyle = css(L.scarf); g.fillRect(0, 0, w, h);
      for (let k = 0; k < 24; k++) { g.strokeStyle = k % 2 ? css(L.scarf, 1.2, .35) : css(L.scarf, .68, .35); g.lineWidth = 2 + r() * 4; const y = r() * h; g.beginPath(); g.moveTo(0, y); g.lineTo(w, y + (r() - .5) * 10); g.stroke(); }
      g.fillStyle = css(C.bone); g.fillRect(w * .76, 0, w * .045, h); g.fillRect(w * .85, 0, w * .02, h);
      g.fillStyle = css(L.scarf, .5); for (let y = 0; y < h; y += 8) g.fillRect(w * .93, y, w * .07, 4);
    });
    inRegion(g, REG.leather, (w, h) => {
      g.fillStyle = css(C.leather); g.fillRect(0, 0, w, h);
      for (let k = 0; k < 60; k++) { g.fillStyle = k % 2 ? css(C.leatherDark, 1, .3) : css(C.leather, 1.3, .25); g.beginPath(); g.arc(r() * w, r() * h, 3 + r() * 9, 0, TAU); g.fill(); }
      g.strokeStyle = css(C.bone, 1, .8); g.lineWidth = 2.5; g.setLineDash([6, 6]); g.strokeRect(6, 6, w - 12, h - 12); g.setLineDash([]);
    });
    inRegion(g, REG.thatch, (w, h) => {
      g.fillStyle = css(C.straw, .9); g.fillRect(0, 0, w, h);
      for (let k = 0; k < 70; k++) { g.strokeStyle = css(k % 3 === 0 ? C.strawDark : C.straw, k % 3 === 1 ? 1.2 : 1, .75); g.lineWidth = 2 + r() * 3; const x = r() * w; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + (r() - .5) * 14, h); g.stroke(); }
      g.fillStyle = css(C.strawDark, .7, .6); g.fillRect(0, 0, w, 10);
    });
    inRegion(g, REG.trim, (w, h) => {                                       // brocade edging
      g.fillStyle = css(L.robe.accent); g.fillRect(0, 0, w, h);
      g.fillStyle = css(L.robe.color, 1.1); for (let x = 0; x < w; x += 32) { g.beginPath(); g.moveTo(x + 16, 12); g.lineTo(x + 30, h / 2); g.lineTo(x + 16, h - 12); g.lineTo(x + 2, h / 2); g.fill(); }
      g.fillStyle = css(L.robe.accent); for (let x = 0; x < w; x += 32) { g.beginPath(); g.arc(x + 16, h / 2, 5, 0, TAU); g.fill(); }
      g.fillStyle = css(L.robe.style >= 7 ? C.gold : L.robe.color, L.robe.style >= 7 ? 1 : .8); g.fillRect(0, 0, w, 6); g.fillRect(0, h - 6, w, 6);
    });
    inRegion(g, REG.wrap, (w, h) => {                                       // bandage wraps
      g.fillStyle = css(C.wrap); g.fillRect(0, 0, w, h); g.strokeStyle = css(C.wrap, .62, .9); g.lineWidth = 3.5;
      for (let y = -w; y < h + w; y += 22) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y + w * .45); g.stroke(); }
      for (let k = 0; k < 20; k++) { g.fillStyle = css(C.wrap, .8, .3); g.fillRect(r() * w, r() * h, 10 + r() * 20, 3); }
    });
    inRegion(g, REG.blade, (w, h) => {                                      // the oar blade: v runs from the loom down to the tip
      g.fillStyle = css(C.orange); g.fillRect(0, 0, w, h);
      for (let k = 0; k < 30; k++) { g.strokeStyle = k % 2 ? css(C.orange, 1.2, .35) : css(C.orange, .7, .35); g.lineWidth = 2 + r() * 4; const x = r() * w; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + (r() - .5) * 10, h); g.stroke(); }
      g.fillStyle = css(C.bone); g.fillRect(0, h * .56, w, h * .09); g.fillRect(0, h * .69, w, h * .03);
      g.fillStyle = css(C.bone); g.beginPath(); g.ellipse(w / 2, h * .84, w * .34, h * .07, 0, 0, TAU); g.fill();
      g.fillStyle = css(C.ink); g.beginPath(); g.arc(w / 2, h * .84, w * .16, 0, TAU); g.fill();
      g.fillStyle = css(C.flame); g.beginPath(); g.arc(w / 2, h * .84, w * .07, 0, TAU); g.fill();
      g.fillStyle = css(C.woodDark); g.fillRect(0, 0, w, h * .05);
    });
    inRegion(g, REG.pack, (w, h) => {                                       // the tackle chest's lacquered face: drawers and his seal
      g.fillStyle = css(C.lacquer); g.fillRect(0, 0, w, h);
      for (let k = 0; k < 20; k++) { g.strokeStyle = css(C.lacquer, k % 2 ? 1.4 : .6, .4); g.lineWidth = 2 + r() * 3; const y = r() * h; g.beginPath(); g.moveTo(0, y); g.lineTo(w, y + (r() - .5) * 6); g.stroke(); }
      g.strokeStyle = css(C.ink, 1, .85); g.lineWidth = 4; for (const y of [h * .36, h * .68]) { g.beginPath(); g.moveTo(8, y); g.lineTo(w - 8, y); g.stroke(); }
      g.beginPath(); g.moveTo(w * .5, h * .36); g.lineTo(w * .5, h - 8); g.stroke();
      emblem(g, w * .5, h * .19, h * .12, css(C.gold), css(C.gold), false);
      g.strokeStyle = css(C.bronze); g.lineWidth = 7; g.strokeRect(3, 3, w - 6, h - 6);
    });
    inRegion(g, REG.rope, (w, h) => {                                       // laid rope: slanted strands
      g.fillStyle = css(C.rope); g.fillRect(0, 0, w, h); g.strokeStyle = css(C.rope, .55, .9); g.lineWidth = 4;
      for (let x = -h; x < w + h; x += 13) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + h * .6, 0); g.stroke(); }
    });
  }

  // ---- the cutting bench: everything is written as flat-shaded triangles bound to one bone -----------------------
  function Writer(T, textured) {
    const mk = () => ({ p: [], u: [], c: [], s: [] });
    const solid = mk(), glow = mk();
    const M = new T.Matrix4(), v = new T.Vector3(), q = new T.Quaternion(), e = new T.Euler(), sc = new T.Vector3(), tr = new T.Vector3();
    const WU = (REG.white[0] + 64) / SIZE, WV = 1 - (REG.white[1] + 64) / SIZE;
    const st = { buf: solid, bone: 0, off: [0, 0, 0], c: [1, 1, 1], rect: null, sub: [0, 0, 1, 1], jit: .07, uvFn: null, mirror: false, neg: false, n: 0, bones: null, rest: null };
    const sub3 = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
    const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const put = (p, t, sh) => {
      v.set(p[0], p[1], p[2]).applyMatrix4(M); if (st.mirror) v.z = -v.z;
      st.buf.p.push(v.x + st.off[0], v.y + st.off[1], v.z + st.off[2]);
      if (st.rect && textured) {
        if (st.uvFn) t = st.uvFn(p);
        const r = st.rect, s = st.sub, a = clamp(t ? t[0] : .5, .012, .988), b = clamp(t ? t[1] : .5, .012, .988);
        st.buf.u.push((r[0] + (s[0] + (s[2] - s[0]) * a) * r[2]) / SIZE, 1 - (r[1] + (s[1] + (s[3] - s[1]) * b) * r[3]) / SIZE);
      } else st.buf.u.push(WU, WV);
      st.buf.c.push(st.c[0] * sh, st.c[1] * sh, st.c[2] * sh); st.buf.s.push(st.bone);
    };
    const G = {
      solid, glow, ring: null,
      setup(index, rest) { st.bones = index; st.rest = rest; },
      bone(name) { st.bone = st.bones[name]; st.off = st.rest[name]; st.mirror = false; G.at(); return G; },
      // Place what follows: spin about its own Z, tilt about X, then yaw about Y, then move.
      at(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) { e.set(rx, ry, rz, 'YXZ'); M.compose(tr.set(x, y, z), q.setFromEuler(e), sc.set(sx, sy, sz)); st.neg = sx * sy * sz < 0; return G; },
      mirror(on) { st.mirror = !!on; return G; },
      glowing(on) { st.buf = on ? glow : solid; return G; },
      jitter(j) { st.jit = j; return G; },
      // Flat colour, or a region of the atlas (then the colour is only what Node falls back to, unless tint is given).
      mat(hex, region, u0 = 0, v0 = 0, u1 = 1, v1 = 1, tint) {
        st.uvFn = null;
        if (region && textured) { st.rect = region; st.sub = [u0, v0, u1, v1]; st.c = tint ? lin(tint) : [1, 1, 1]; }
        else { st.rect = null; st.c = lin(hex); }
        return G;
      },
      uv(fn) { st.uvFn = fn; return G; },
      shade(f) { st.c = st.c.map(x => x * f); return G; },
      tri(a, b, c, ta, tb, tc, sh) {
        const n = cross(sub3(b, a), sub3(c, a)); if (dot(n, n) < 1e-10) return;
        if (sh === undefined) sh = 1 + (hash(st.n++) - .5) * 2 * st.jit;
        if (st.neg !== st.mirror) { put(a, ta, sh); put(c, tc, sh); put(b, tb, sh); } else { put(a, ta, sh); put(b, tb, sh); put(c, tc, sh); }
      },
      quad(a, b, c, d, ta, tb, tc, td) { const sh = 1 + (hash(st.n++) - .5) * 2 * st.jit; G.tri(a, b, c, ta, tb, tc, sh); G.tri(a, c, d, ta, tc, td, sh); },
      // A quad turned so that it faces away from a point.
      face(a, b, c, d, from, ta, tb, tc, td) {
        const n = cross(sub3(b, a), sub3(d, a)), m = [(a[0] + c[0]) / 2 - from[0], (a[1] + c[1]) / 2 - from[1], (a[2] + c[2]) / 2 - from[2]];
        if (dot(n, m) >= 0) G.quad(a, b, c, d, ta, tb, tc, td); else G.quad(a, d, c, b, ta, td, tc, tb);
      },
      // Rings of equal count joined into a skin. o: { cap: 'start' | 'end' | 'both', inv, open (do not close the ring), vs: [v per ring], two (back faces too, darker) }
      loft(rings, o = {}) {
        const m = rings.length, n = rings[0].length, span = o.open ? n - 1 : n;
        const cen = (r) => { const c = [0, 0, 0]; for (const p of r) { c[0] += p[0] / r.length; c[1] += p[1] / r.length; c[2] += p[2] / r.length; } return c; };
        let inv = false;
        search: for (let j = 0; j + 1 < m; j++) for (let i = 0; i < span; i++) {
          const a = rings[j][i], b = rings[j + 1][i], d = rings[j][(i + 1) % n], nn = cross(sub3(b, a), sub3(d, a));
          if (dot(nn, nn) < 1e-8) continue;
          const c0 = cen(rings[j]), c1 = cen(rings[j + 1]), mid = [(a[0] + b[0] + d[0]) / 3 - (c0[0] + c1[0]) / 2, (a[1] + b[1] + d[1]) / 3 - (c0[1] + c1[1]) / 2, (a[2] + b[2] + d[2]) / 3 - (c0[2] + c1[2]) / 2];
          inv = dot(nn, mid) < 0; break search;
        }
        if (o.inv) inv = !inv;
        const V = j => (o.vs ? o.vs[j] : j / (m - 1));
        const keep = st.c;
        for (let pass = 0; pass < (o.two ? 2 : 1); pass++) {
          const flip = inv !== (pass === 1); if (pass) st.c = keep.map(x => x * (o.back || .55));
          for (let j = 0; j + 1 < m; j++) for (let i = 0; i < span; i++) {
            const k = (i + 1) % n, a = rings[j][i], b = rings[j + 1][i], c = rings[j + 1][k], d = rings[j][k];
            const ta = [i / span, V(j)], tb = [i / span, V(j + 1)], tc = [(i + 1) / span, V(j + 1)], td = [(i + 1) / span, V(j)];
            if (flip) G.quad(a, d, c, b, ta, td, tc, tb); else G.quad(a, b, c, d, ta, tb, tc, td);
          }
        }
        st.c = keep;
        const cap = (r, other, tv) => { const c = cen(r), oc = cen(other), sh = 1 + (hash(st.n++) - .5) * 2 * st.jit; for (let i = 0; i < n; i++) { const a = r[i], b = r[(i + 1) % n], nn = cross(sub3(a, c), sub3(b, c)); if (dot(nn, sub3(c, oc)) >= 0) G.tri(c, a, b, [.5, tv], [i / n, tv], [(i + 1) / n, tv], sh); else G.tri(c, b, a, [.5, tv], [(i + 1) / n, tv], [i / n, tv], sh); } };
        if (o.cap === 'start' || o.cap === 'both') cap(rings[0], rings[1], V(0));
        if (o.cap === 'end' || o.cap === 'both') cap(rings[m - 1], rings[m - 2], V(m - 1));
        return G;
      },
      // An ellipse of n points at height y: angle 0 is +X (his front), a quarter turn is +Z (his right).
      ell(n, rx, rz, y, cx = 0, cz = 0, phase = 0) { const r = []; for (let i = 0; i < n; i++) { const a = i / n * TAU + phase; r.push([cx + Math.cos(a) * rx, y, cz + Math.sin(a) * rz]); } return r; },
      lathe(profile, n, o = {}) { return G.loft(profile.map(([r, y]) => G.ell(n, Math.max(r, .0001) * (o.sx || 1), Math.max(r, .0001) * (o.sz || 1), y, 0, 0, o.phase || 0)), o); },
      box(w, h, d, o = {}) {
        const t = o.top || [1, 1], b = o.bottom || [1, 1], ring = (y, s) => [[w / 2 * s[0], y, d / 2 * s[1]], [-w / 2 * s[0], y, d / 2 * s[1]], [-w / 2 * s[0], y, -d / 2 * s[1]], [w / 2 * s[0], y, -d / 2 * s[1]]];
        return G.loft([ring(-h / 2, b), ring(h / 2, t)], { cap: 'both' });
      },
      // A grid of points [row][col] as a sheet. o: { two, back, flip }
      sheet(grid, o = {}) {
        const R = grid.length, K = grid[0].length, keep = st.c;
        for (let pass = 0; pass < (o.two ? 2 : 1); pass++) {
          const flip = !!o.flip !== (pass === 1); if (pass) st.c = keep.map(x => x * (o.back || .55));
          for (let r = 0; r + 1 < R; r++) for (let k = 0; k + 1 < K; k++) {
            const a = grid[r][k], b = grid[r][k + 1], c = grid[r + 1][k + 1], d = grid[r + 1][k];
            const ta = [k / (K - 1), r / (R - 1)], tb = [(k + 1) / (K - 1), r / (R - 1)], tc = [(k + 1) / (K - 1), (r + 1) / (R - 1)], td = [k / (K - 1), (r + 1) / (R - 1)];
            if (flip) G.quad(a, d, c, b, ta, td, tc, tb); else G.quad(a, b, c, d, ta, tb, tc, td);
          }
        }
        st.c = keep; return G;
      },
      // A swept tube through points. r may be a number or (i, t) => radius; o: { sides, flat (second radius factor), up, cap, loop }
      tube(points, r, o = {}) {
        const n = points.length, sides = o.sides || 5, rings = [], up = o.up || [0, 1, 0];
        let nrm = null;
        for (let i = 0; i < n; i++) {
          const a = points[Math.max(0, i - 1)], b = points[Math.min(n - 1, i + 1)]; let t = sub3(b, a); const tl = Math.hypot(t[0], t[1], t[2]) || 1; t = [t[0] / tl, t[1] / tl, t[2] / tl];
          let h = nrm || (Math.abs(dot(up, t)) > .95 ? [1, 0, 0] : up); const d = dot(h, t); h = [h[0] - t[0] * d, h[1] - t[1] * d, h[2] - t[2] * d]; const hl = Math.hypot(h[0], h[1], h[2]) || 1; nrm = [h[0] / hl, h[1] / hl, h[2] / hl];
          const bi = cross(t, nrm), rad = typeof r === 'function' ? r(i, i / (n - 1)) : r, r2 = rad * (o.flat || 1), ring = [];
          for (let k = 0; k < sides; k++) { const an = k / sides * TAU + (o.phase || 0), cs = Math.cos(an) * rad, sn = Math.sin(an) * r2; ring.push([points[i][0] + nrm[0] * cs + bi[0] * sn, points[i][1] + nrm[1] * cs + bi[1] * sn, points[i][2] + nrm[2] * cs + bi[2] * sn]); }
          rings.push(ring);
        }
        return G.loft(rings, { cap: o.cap === undefined ? 'both' : o.cap, vs: o.vs });
      },
      // Any three.js geometry, cut into this buffer (and thrown away).
      geo(g) {
        const pos = g.attributes.position, uv = g.attributes.uv, ix = g.index, count = ix ? ix.count : pos.count;
        const P = i => [pos.getX(i), pos.getY(i), pos.getZ(i)], U = i => (uv ? [uv.getX(i), 1 - uv.getY(i)] : [.5, .5]);
        for (let i = 0; i + 2 < count; i += 3) { const a = ix ? ix.getX(i) : i, b = ix ? ix.getX(i + 1) : i + 1, c = ix ? ix.getX(i + 2) : i + 2; G.tri(P(a), P(b), P(c), U(a), U(b), U(c)); }
        g.dispose(); return G;
      },
      ball(r, detail = 0) { return G.geo(new T.IcosahedronGeometry(r, detail)); },
      // A flat leaf or blade from a centre line: points with a half width each; lies across `side`.
      blade(points, widths, side, o = {}) {
        const grid = points.map((p, i) => [[p[0] - side[0] * widths[i], p[1] - side[1] * widths[i], p[2] - side[2] * widths[i]], [p[0] + side[0] * widths[i], p[1] + side[1] * widths[i], p[2] + side[2] * widths[i]]]);
        return G.sheet(grid, { two: o.two !== false, back: o.back || .7, flip: o.flip });
      },
      build(buf) {
        const g = new T.BufferGeometry(), n = buf.s.length, si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
        for (let i = 0; i < n; i++) { si[i * 4] = buf.s[i]; sw[i * 4] = 1; }
        g.setAttribute('position', new T.Float32BufferAttribute(buf.p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(buf.u, 2)); g.setAttribute('color', new T.Float32BufferAttribute(buf.c, 3));
        g.setAttribute('skinIndex', new T.Uint16BufferAttribute(si, 4)); g.setAttribute('skinWeight', new T.Float32BufferAttribute(sw, 4));
        g.computeVertexNormals();
        return g;
      },
    };
    return G;
  }

  // ---- the skeleton ---------------------------------------------------------------------------------------------
  const DIM = { upper: 3.6, fore: 3.6, thigh: 3.9, shin: 3.5, ankle: 1.0, grip: 1.05, oarIn: 17.5, oarOut: 27 };
  const SKEL = [
    ['root', null], ['pelvis', 'root'], ['spine', 'pelvis'], ['chest', 'spine'], ['neck', 'chest'], ['head', 'neck'], ['hat', 'head'],
    ['armL', 'chest'], ['foreL', 'armL'], ['handL', 'foreL'], ['armR', 'chest'], ['foreR', 'armR'], ['handR', 'foreR'],
    ['legL', 'pelvis'], ['shinL', 'legL'], ['footL', 'shinL'], ['legR', 'pelvis'], ['shinR', 'legR'], ['footR', 'shinR'],
    ['oar', 'root'], ['rod', 'root'], ['harp', 'root'],
    ['charm0', 'hat'], ['charm1', 'hat'], ['charm2', 'hat'], ['charm3', 'hat'], ['charm4', 'hat'], ['charm5', 'hat'], ['charm6', 'hat'], ['charm7', 'hat'],
    ['stalk', 'hat'], ['stalk2', 'hat'], ['veilL', 'hat'], ['veilR', 'hat'], ['braid', 'head'], ['beard', 'head'],
    ['sleeveL', 'foreL'], ['sleeveR', 'foreR'], ['float', 'chest'], ['kettle', 'chest'], ['ptassel', 'chest'],
    ['lamp', 'pelvis'], ['gourd', 'pelvis'], ['creel', 'pelvis'], ['sashA', 'pelvis'], ['sashB', 'pelvis'], ['corks', 'pelvis'], ['coil', 'pelvis'],
    ['skirt0', 'pelvis'], ['skirt1', 'pelvis'], ['skirt2', 'pelvis'], ['skirt3', 'pelvis'], ['skirt4', 'pelvis'], ['skirt5', 'pelvis'], ['otassel', 'oar'],
  ];
  const hatR = hs => (hs >= 7 ? 5.7 : hs >= 4 ? 5.3 : 4.9);
  const charmAngles = hs => { const n = [0, 0, 2, 2, 4, 4, 4, 6, 6, 6, 8, 8][hs - 1], d = PI / 180; return n === 2 ? [150 * d, -150 * d] : n === 4 ? [112 * d, 158 * d, -158 * d, -112 * d] : n === 6 ? [82 * d, 120 * d, 158 * d, -158 * d, -120 * d, -82 * d] : n === 8 ? [75 * d, 105 * d, 135 * d, 165 * d, -165 * d, -135 * d, -105 * d, -75 * d] : []; };
  const stalkPath = hs => (hs >= 6 ? [[-.6, 3.0, 0], [-.9, 5.0, 0], [.2, 6.9, 0], [2.6, 7.9, 0], [5.0, 7.7, 0], [6.8, 6.6, 0]] : [[-.5, 3.0, 0], [-.7, 4.5, 0], [.1, 5.8, 0], [1.7, 6.5, 0], [3.3, 6.2, 0]]);
  const stalk2Path = [[-.6, 3.0, 0], [-1.6, 4.8, -.6], [-3.4, 5.9, -1.6], [-5.2, 5.6, -2.8]];
  const SKIRT = [38, -38, 100, -100, 155, -155].map(a => a * PI / 180);
  const skirtLen = rs => 3.2 + (rs - 1) * .36;
  const rodLen = rank => 21 + rank * 2.4;
  function layout(L, lock) {
    const R = {}, add = (name, p, x, y, z) => { R[name] = [R[p][0] + x, R[p][1] + y, R[p][2] + z]; };
    R.root = [0, 0, 0]; add('pelvis', 'root', 0, 9, 0); add('spine', 'pelvis', 0, 1.6, 0); add('chest', 'spine', 0, 2.2, 0); add('neck', 'chest', 0, 3.2, 0); add('head', 'neck', 0, .8, 0); add('hat', 'head', -.5, 4.9, 0);
    for (const [s, z] of [['L', -1], ['R', 1]]) {
      add('arm' + s, 'chest', 0, 2.2, 3.7 * z); add('fore' + s, 'arm' + s, 0, -DIM.upper, 0); add('hand' + s, 'fore' + s, 0, -DIM.fore, 0);
      add('leg' + s, 'pelvis', 0, -.6, 1.5 * z); add('shin' + s, 'leg' + s, 0, -DIM.thigh, 0); add('foot' + s, 'shin' + s, 0, -DIM.shin, 0);
    }
    R.oar = lock.slice(); R.rod = [0, 0, 0]; R.harp = [0, 0, 0];
    const hr = hatR(L.hat.style), angles = charmAngles(L.hat.style);
    for (let k = 0; k < 8; k++) { const a = angles[k] === undefined ? PI : angles[k]; add('charm' + k, 'hat', Math.cos(a) * hr * .95, -.08, Math.sin(a) * hr * .95); }
    const sp = stalkPath(L.hat.style), tip = sp[sp.length - 1], tip2 = stalk2Path[stalk2Path.length - 1];
    add('stalk', 'hat', tip[0], tip[1], tip[2]); add('stalk2', 'hat', tip2[0], tip2[1], tip2[2]);
    add('veilL', 'hat', Math.cos(2.75) * hr * .9, 0, -Math.sin(2.75) * hr * .9); add('veilR', 'hat', Math.cos(2.75) * hr * .9, 0, Math.sin(2.75) * hr * .9);
    add('braid', 'head', -2.5, 1.9, 0); add('beard', 'head', 2.95, -.5, 0);
    add('sleeveL', 'foreL', -.7, .1, 0); add('sleeveR', 'foreR', 0, -1.5, 0);
    add('float', 'chest', -4.2, 3.3, 3.0); add('kettle', 'chest', -4.9, -1.05, .9); add('ptassel', 'chest', .2, 2.3, -5.0);
    const slot = (a, y, out = 0) => [Math.cos(a) * (2.4 + out), y, Math.sin(a) * (3.2 + out)];
    add('lamp', 'pelvis', ...slot(-.9, .95)); add('gourd', 'pelvis', ...slot(1.36, .9)); add('creel', 'pelvis', ...slot(-2.45, .9, .1)); add('coil', 'pelvis', ...slot(2.5, .95));
    add('sashA', 'pelvis', 2.3, .9, -1.45); add('sashB', 'pelvis', 2.2, .9, -1.95); add('corks', 'pelvis', ...slot(.52, .85));
    SKIRT.forEach((a, k) => add('skirt' + k, 'pelvis', Math.cos(a) * 2.08, .42, Math.sin(a) * 2.88));
    add('otassel', 'oar', 16.9, -.25, 0);
    return R;
  }
  // Where the stowed things sit, in the chest's own frame: [position, direction].
  const STOW = { rod: [[-5.75, -2.6, 2.6], [-.2, .86, -.45]], harp: [[-6.05, 2.0, .2], [-.1, .86, .48]] };

  // The carved face: u across (-1..1), v up (0..1), in the head's frame. A broad shield with a brow, a keel for a nose.
  function maskAt(u, v, lift = 0) {
    const g = (x, s) => Math.exp(-(x * x) / (s * s));
    const W = [[0, .42], [.08, .7], [.22, .9], [.42, 1], [.68, 1], [.86, .9], [1, .7]];
    let w = W[W.length - 1][1];
    for (let i = 0; i + 1 < W.length; i++) if (v <= W[i + 1][0]) { w = lerp(W[i][1], W[i + 1][1], (v - W[i][0]) / (W[i + 1][0] - W[i][0])); break; }
    const au = Math.abs(u);
    let x = 2.25 + .95 * (1 - u * u * .92) - .5 * Math.pow(2 * v - 1, 4) - .3 * (v - .5);
    x += .55 * g(v - .665, .06) * (.55 + .6 * au);
    x -= .5 * g(v - .55, .085) * g(au - .47, .3);
    const tri = v > .66 || v < .3 ? 0 : v > .36 ? (.66 - v) / .3 : (v - .3) / .06;
    x += 1.15 * tri * g(u, .17);
    x += .22 * g(u, .12) * step(.66, .8, v);
    x += .34 * g(v - .37, .11) * g(au - .6, .28);
    x -= .18 * g(v - .2, .07) * g(u, .5);
    x += .42 * g(v - .04, .08) * g(u, .45);
    return [x + lift, -.8 + v * 6.5, u * 2.9 * w];
  }

  // ---- the costume, piece by piece ------------------------------------------------------------------------------
  function costume(G, T, L, lock) {
    const rs = L.robe.style, hs = L.hat.style, ms = L.mask.style, rank = L.rod.rank;
    const robe = L.robe.color, trim = L.robe.accent, red = L.scarf, metal = rs >= 9 ? C.gold : C.bronze;
    const torus = (R, r, seg = 4, around = 10, arc = TAU) => new T.TorusGeometry(R, r, seg, around, arc);
    const cyl = (a, b, h, n = 7, open = false) => new T.CylinderGeometry(a, b, h, n, 1, open);
    const cord = (pts, r = .07, hex = C.cord) => { G.mat(hex); G.tube(pts, r, { sides: 3, cap: 'both' }); };
    const tassel = (y, len, hex, r = .22) => { G.mat(hex); G.lathe([[.06, y], [r, y - len * .25], [r * 1.25, y - len], [r * .5, y - len * 1.02]], 5, { cap: 'end' }); G.mat(C.gold); G.lathe([[r * .7, y + .02], [r * .9, y - len * .18], [r * .7, y - len * .3]], 5); };

    // -- hips, sash, the layered waist --
    G.bone('pelvis');
    G.mat(C.trouser); G.loft([G.ell(10, 1.5, 2.3, -1.5), G.ell(10, 2.0, 2.85, -.6), G.ell(10, 2.0, 2.8, .5)], { cap: 'start' });
    G.mat(red, REG.sash); G.loft([G.ell(12, 2.1, 2.9, .3), G.ell(12, 2.24, 3.04, .85), G.ell(12, 2.2, 3.0, 1.7), G.ell(12, 1.98, 2.78, 2.15)], { vs: [1, .66, .2, 0] });
    for (let k = 0; k < 3; k++) { G.mat(C.rope, REG.rope, 0, 0, 3, 1); G.loft([G.ell(12, 2.3, 3.1, .62 + k * .34), G.ell(12, 2.44, 3.24, .78 + k * .34), G.ell(12, 2.3, 3.1, .95 + k * .34)]); }   // three turns of rope
    G.mat(C.leather, REG.leather, 0, .3, 1, .62); G.loft([G.ell(12, 2.5, 3.3, 1.55), G.ell(12, 2.5, 3.3, 2.0)]);
    G.mat(metal); G.at(2.56, 1.78, .55, 0, PI / 2, PI / 4); G.geo(torus(.44, .13, 4, 4)); G.at(2.6, 1.78, .55); G.box(.16, .16, .7);
    G.mat(C.leather); G.at(2.5, 1.5, 1.35, 0, 0, -.5); G.box(.14, .9, .42);                                              // the belt's tail end
    G.mat(red, REG.sash); G.at(2.36, 1.1, -1.7, .3, .4, .2); G.box(.95, 1.0, 1.15);                                       // sash knot
    G.at(2.5, 1.45, -1.25, .9, .3, .2); G.box(.5, .9, .5); G.at(2.5, 1.45, -2.2, -.9, .3, .2); G.box(.5, .9, .5);
    // knife across the small of the back
    G.mat(C.leatherDark, REG.leather, .1, .1, .9, .9, C.leatherDark); G.at(-2.72, 1.2, -.2, .22, 0, 0); G.box(.4, .62, 2.7);
    G.mat(metal); G.at(-2.72, .9, -1.55, .22, 0, 0); G.box(.46, .68, .4); G.at(-2.72, 1.42, .82, .22, 0, 0); G.box(.5, .74, .22);
    G.mat(C.wood, REG.wood); G.at(-2.72, 1.63, 1.75, .22, 0, 0); G.box(.34, .46, 1.5); G.mat(metal); G.at(-2.72, 1.82, 2.62, .22, 0, 0); G.geo(torus(.24, .08, 4, 6));
    // bait tin and a pouch on the right hip, a folded cloth tucked in
    { const a = 2.0, n = [Math.cos(a), Math.sin(a)], p = [n[0] * 2.62, n[1] * 3.42]; G.mat(C.teal); G.at(p[0], .7, p[1], PI / 2, Math.atan2(n[0], n[1]), 0); G.geo(cyl(.8, .8, .5, 8)); G.mat(metal); G.at(p[0] + n[0] * .27, .7, p[1] + n[1] * .27, PI / 2, Math.atan2(n[0], n[1]), 0); G.geo(cyl(.84, .84, .12, 8)); G.at(p[0] + n[0] * .36, .7, p[1] + n[1] * .36); G.ball(.16); }
    { const a = .98, n = [Math.cos(a), Math.sin(a)], yaw = Math.atan2(-n[1], n[0]); G.mat(C.leather, REG.leather); G.at(n[0] * 2.72, .55, n[1] * 3.5, 0, yaw, 0); G.box(.7, 1.5, 1.3, { bottom: [1.15, 1.1] }); G.mat(C.leatherDark); G.at(n[0] * 2.86, 1.0, n[1] * 3.66, 0, yaw, .12); G.box(.62, .75, 1.38); G.mat(metal); G.at(n[0] * 3.2, .8, n[1] * 4.06); G.ball(.17); }
    { const a = -.3, n = [Math.cos(a), Math.sin(a)], yaw = Math.atan2(-n[1], n[0]); G.mat(C.wrap, REG.wrap); G.at(n[0] * 2.58, .5, n[1] * 3.36, 0, yaw, -.1); G.box(.3, 1.9, 1.0); G.mat(red); G.at(n[0] * 2.62, -.3, n[1] * 3.4, 0, yaw, -.1); G.box(.32, .22, 1.02); }

    // -- the belt lamp, always lit --
    G.bone('lamp');
    G.mat(metal); G.at(0, -.2, 0, PI / 2); G.geo(torus(.24, .07, 4, 6)); G.at(); cord([[0, -.4, 0], [0, -.95, 0]], .06, C.bronzeDark);
    G.mat(metal); G.lathe([[.1, -.9], [.72, -1.3], [.6, -1.38]], 6, { cap: 'start' }); G.lathe([[.62, -2.55], [.72, -2.7], [.3, -2.86]], 6, { cap: 'end' });
    for (let k = 0; k < 6; k++) { const a = k / 6 * TAU; G.at(Math.cos(a) * .6, -1.96, Math.sin(a) * .6); G.box(.09, 1.22, .09); }
    G.at(); G.glowing(true).mat(C.flame).jitter(.03); G.lathe([[.5, -1.4], [.56, -1.95], [.5, -2.52]], 6, { cap: 'both' }); G.glowing(false).jitter(.07);
    // -- the gourd --
    G.bone('gourd'); cord([[0, 0, 0], [0, -.7, 0]], .07, red);
    G.mat('#c98a36'); G.lathe([[.2, -.55], [.3, -.7], [.36, -.98], [.62, -1.32], [.74, -1.62], [.52, -1.95], [.98, -2.4], [1.12, -2.9], [.9, -3.4], [.4, -3.66]], 7, { cap: 'both' });
    G.mat(C.woodDark); G.at(0, -.5, 0); G.geo(cyl(.16, .22, .3, 5)); G.mat(red); G.at(0, -1.95, 0, PI / 2); G.geo(torus(.56, .1, 4, 7)); G.at(.6, 0, 0); tassel(-1.95, .9, red, .16);
    // -- the creel --
    G.bone('creel');
    { const yaw = 2.45, cy = Math.cos(yaw), sy = Math.sin(yaw), c0 = [cy * 1.0, -1.95, -sy * 1.0], put = (lx, ly, lz) => G.at(c0[0] + lx * cy + lz * sy, c0[1] + ly, c0[2] - lx * sy + lz * cy, 0, yaw, 0);
      const sq = (a, b, y) => [[a, y, b], [-a, y, b], [-a, y, -b], [a, y, -b]];
      put(0, 0, 0); G.mat(C.straw, REG.weave, 0, 0, 2, 1); G.loft([sq(.75, 1.25, -1.3), sq(.95, 1.45, 0), sq(.85, 1.35, 1.15)], { cap: 'start' });
      G.mat(C.strawDark, REG.weave, 0, 0, 1, 1, '#b8985a'); G.loft([sq(.92, 1.42, 1.15), sq(.7, 1.1, 1.5)], { cap: 'end' });
      G.mat(C.ink); put(0, 1.52, 0); G.box(.5, .08, .7); G.mat(C.wood); put(.95, .85, 0); G.box(.2, .26, .8); G.mat(red); put(.98, .4, 0); G.box(.1, .7, .16);
      G.mat(C.leather); G.at(); G.tube([[0, 0, 0], [cy * .5, -.45, -sy * .5], [cy * .9, -.8, -sy * .9]], .2, { sides: 4, flat: .4 }); }
    // -- coiled line on the right hip --
    G.bone('coil'); { const n = [Math.cos(2.5), Math.sin(2.5)], yaw = Math.atan2(n[0], n[1]);
      G.mat(C.rope, REG.rope, 0, 0, 4, 1); for (let k = 0; k < 3; k++) { G.at(n[0] * (.12 + k * .16), -1.15, n[1] * (.12 + k * .16), 0, yaw, k * .7); G.geo(torus(.92 - k * .06, .19, 5, 10)); }
      G.mat(red); G.at(0, -.28, 0, 0, yaw, 0); G.box(.34, .6, .5); G.mat(C.leather); G.at(0, -2.02, 0, 0, yaw, 0); G.box(.4, .34, .52); }
    // -- a string of cork floats --
    G.bone('corks'); cord([[0, 0, 0], [0, -2.9, 0]], .05, C.cord);
    for (let k = 0; k < 3; k++) { G.mat(k % 2 ? C.bone : red); G.at(0, -.9 - k * .78, 0); G.lathe([[.08, .3], [.34, .1], [.34, -.1], [.08, -.3]], 6); G.mat(k % 2 ? red : C.bone); G.lathe([[.345, .1], [.345, -.1]], 6); }
    G.at(); G.mat(metal); G.at(0, -3.0, 0); G.ball(.14);
    // -- sash tails --
    for (const [name, len, lean] of [['sashA', 3.7, .0], ['sashB', 2.9, -.25]]) {
      G.bone(name); G.mat(red, REG.sash, 0, 0, .5, 1);
      const rows = []; for (let r = 0; r <= 4; r++) { const f = r / 4, y = -f * len, w = .42 + f * .16, x = .1 + f * .35; rows.push([[x, y, lean * f - w], [x + .08, y, lean * f + w]]); }
      G.sheet(rows, { two: true, back: .7 }); G.at(.5, 0, lean); tassel(-len + .1, .7, C.gold, .15); G.at();
    }
    // -- coat skirts: six hanging panels --
    const len = skirtLen(rs);
    SKIRT.forEach((a, k) => {
      G.bone('skirt' + k);
      const n = [Math.cos(a), 0, Math.sin(a)], t = [-Math.sin(a), 0, Math.cos(a)], front = k < 2, back = k >= 4, half = front ? 2.25 : back ? 2.05 : 1.55;
      const long = len + (back && rs >= 7 ? 1.7 : 0) - (!front && !back ? .3 : 0), out0 = k === 1 ? .28 : .12;
      const rows = [];
      for (let r = 0; r <= 4; r++) {
        const f = r / 4, row = [];
        for (let c = 0; c <= 3; c++) {
          const s = c / 3 * 2 - 1, w = half * (1 + f * .32), out = out0 + f * (.75 + (back ? .3 : 0)) - s * s * (.55 - f * .2), tail = back && rs >= 7 ? Math.abs(s) * 0 + (1 - Math.abs(s * .6)) : 1;
          row.push([n[0] * out + t[0] * s * w, -f * long * (back && rs >= 7 ? lerp(.72, 1, tail) : 1), n[2] * out + t[2] * s * w]);
        }
        rows.push(row);
      }
      const u0 = (k * .17) % 1;
      G.mat(robe, REG.robe, u0, .5, u0 + .2, 1); G.sheet(rows, { two: true, back: .5, flip: false });
      if (k === 1 && rs >= 2) { G.mat(trim, REG.trim, 0, 0, .5, 1); const edge = rows.map(row => [[row[3][0] + n[0] * .05, row[3][1], row[3][2] + n[2] * .05], [lerp(row[3][0], row[2][0], .42) + n[0] * .07, row[3][1], lerp(row[3][2], row[2][2], .42) + n[2] * .07]]); G.sheet(edge, { two: false, flip: true }); G.sheet(edge, { two: false }); }
      if (rs >= 11) for (const c of [0, 3]) { const p = rows[4][c]; G.at(p[0], p[1], p[2]); tassel(0, .6, C.gold, .13); G.at(); }
    });

    // -- belly and chest --
    G.bone('spine');
    G.mat(robe, REG.robe, .0, .5, 1, .28); G.loft([G.ell(12, 1.9, 2.7, -.1), G.ell(12, 1.92, 2.78, 1.2), G.ell(12, 2.06, 3.02, 2.3)]);
    G.bone('chest');
    G.mat(robe, REG.robe, 0, .3, 1, 0); G.loft([G.ell(12, 2.06, 3.02, 0), G.ell(12, 2.26, 3.46, 1.3), G.ell(12, 2.1, 3.72, 2.3), G.ell(12, 1.5, 2.6, 2.95), G.ell(12, 1.1, 1.5, 3.35)], { cap: 'end' });
    {                                                                      // the wrap of the jacket, edged
      G.mat(trim, REG.trim); G.tube([[1.25, 3.15, -1.25], [2.1, 2.3, -.75], [2.42, 1.2, .05], [2.3, 0, .95]], .5, { sides: 4, flat: .3, up: [0, 0, 1] });
      G.tube([[1.25, 3.15, 1.25], [2.1, 2.35, .85], [2.4, 1.55, .32]], .5, { sides: 4, flat: .3, up: [0, 0, 1] });
      G.bone('spine'); G.mat(trim, REG.trim); G.tube([[2.28, 2.3, .9], [2.1, 1.2, 1.5], [2.0, .1, 1.9]], .5, { sides: 4, flat: .3, up: [0, 0, 1] }); G.bone('chest');
    }
    if (rs >= 9) { G.mat(C.gold); G.at(2.5, 1.5, .3, 0, 0, PI / 2); G.geo(cyl(.55, .55, .16, 8)); G.mat(C.lacquer); G.at(2.6, 1.5, .3, 0, 0, PI / 2); G.geo(cyl(.3, .3, .1, 6)); G.at(); }
    // collar
    G.mat(trim, REG.trim, 0, 0, 1, 1); G.loft([G.ell(9, 1.42, 1.7, 3.0, -.1), G.ell(9, 1.75 + (rs >= 10 ? .35 : 0), 2.05 + (rs >= 10 ? .35 : 0), 3.95 + (rs >= 10 ? .75 : 0), -.25)], { two: true, back: .5 });
    // pack straps with their buckles
    for (const z of [-1, 1]) {
      G.mat(C.leather, REG.leather, 0, .35, 1, .6); G.tube([[-2.2, 2.9, 1.95 * z], [-.6, 3.3, 2.35 * z], [1.2, 2.85, 2.3 * z], [2.25, 1.6, 2.15 * z], [2.2, .1, 2.1 * z]], .34, { sides: 4, flat: .3, up: [0, 0, z] });
      G.mat(metal); G.at(2.42, 1.35, 2.14 * z, 0, PI / 2, PI / 4); G.geo(torus(.36, .1, 4, 4)); G.at();
    }
    // the straw cape over the shoulders
    const fronds = (count, rx, rz, drop, phase, tint) => {
      for (let i = 0; i < count; i++) {
        const a = (i + phase) / count * TAU, ca = Math.cos(a), sa = Math.sin(a), frontal = Math.max(0, ca), j = hash(i * 7.3 + count), reach = (1 - frontal * .34) * (.9 + j * .2);
        const out = [ca * rx * reach, 0, sa * rz * reach], side = [-sa, 0, ca], yo = drop + .9 * Math.abs(sa) - frontal * .2 + (j - .5) * .3;
        const p0 = [ca * 1.35, 3.3, sa * 1.6], p1 = [out[0] * .55, 3.05 + .25 * Math.abs(sa), out[2] * .55], p2 = [out[0], yo, out[2]], p3 = [out[0] * 1.13, yo - .75, out[2] * 1.13];
        const w = Math.hypot(rx, rz) * .7 * PI / count;
        G.mat(C.straw, REG.thatch, (i % 4) * .25, 0, (i % 4) * .25 + .25, 1, tint); G.blade([p0, p1, p2, p3], [w * .3, w * .8, w * 1.05, w * .12], side, { back: .6 });
      }
    };
    fronds(rs >= 3 ? 15 : 13, rs >= 6 ? 4.3 : rs >= 3 ? 3.7 : 3.1, rs >= 6 ? 5.6 : rs >= 3 ? 4.9 : 4.25, rs >= 6 ? .9 : rs >= 3 ? 1.5 : 2.0, 0, null);
    if (rs >= 6) fronds(13, 3.5, 4.6, 1.9, .5, '#fff3cf');
    if (rs >= 8) {                                                         // a scalloped cloth yoke under the straw
      const rows = [G.ell(16, 1.4, 1.65, 3.25), G.ell(16, 3.2, 4.5, 2.2).map((p, i) => [p[0] * (i % 2 ? 1.12 : 1), p[1] - (i % 2 ? .5 : 0) - .3, p[2] * (i % 2 ? 1.12 : 1)])];
      G.mat(trim, REG.trim, 0, 0, 2, 1); G.loft(rows, { two: true, back: .6 });
    }
    // the lacquered pauldron on the left shoulder
    if (rs >= 5) {
      for (let k = 0; k < 3; k++) {
        const y = 3.5 - k * .62, r0 = 1.25 + k * .5, rows = [];
        for (let r = 0; r <= 2; r++) { const f = r / 2, row = []; for (let c = 0; c <= 4; c++) { const a = (c / 4 - .5) * 2.5, rad = r0 + f * .75; row.push([Math.sin(a) * rad * .92, y - f * .55 - (1 - Math.cos(a)) * .5, -3.45 - Math.cos(a) * rad * .55 - k * .28]); } rows.push(row); }
        G.mat(k % 2 ? C.lacquer : '#3a1512'); G.sheet(rows, { two: true, back: .5 });
        G.mat(metal); G.tube(rows[2], .09, { sides: 3 });
      }
      G.mat(metal); G.at(0, 3.62, -3.75); G.ball(.3); G.at();
    }
    // -- the pack: frame, tackle chest, bedroll, landing net --
    G.mat(C.wood, REG.wood);
    for (const z of [-2.0, 2.0]) { G.at(-2.78, 2.2, z); G.box(.36, 6.4, .42); }
    G.at(-2.78, 5.25, 0); G.box(.34, .34, 4.5); G.at(-3.95, -.92, 0); G.box(2.7, .3, 4.5);
    G.mat(C.lacquer); G.at(-4.05, .72, 0); G.box(2.3, 2.95, 4.0);
    G.at(-5.215, .72, 0); G.mat(C.lacquer, REG.pack); G.sheet([[[0, 1.46, -1.98], [0, 1.46, 1.98]], [[0, -1.46, -1.98], [0, -1.46, 1.98]]], { flip: true });
    G.mat(metal); for (const y of [-.72, 2.16]) for (const z of [-1.94, 1.94]) { G.at(-5.12, y, z); G.box(.34, .46, .46); }
    for (const [y, z] of [[.9, 0], [-.1, -1.0], [-.1, 1.0], [-.95, -1.0], [-.95, 1.0]]) { G.at(-5.3, y, z); G.ball(.15); }
    G.mat(C.sage); G.at(-3.95, 3.5, 0, PI / 2); G.geo(cyl(1.22, 1.22, 5.5, 9));
    G.mat('#6f8a7c'); for (const z of [-1, 1]) { G.at(-3.95, 3.5, z * 2.76, PI / 2); G.geo(cyl(.75, .75, .06, 7)); G.at(-3.95, 3.5, z * 2.8, PI / 2); G.mat(C.sage); G.geo(cyl(.3, .3, .06, 6)); G.mat('#6f8a7c'); }
    for (const z of [-1.5, 1.5]) { G.mat(C.leather); G.at(-3.95, 3.5, z); G.geo(torus(1.27, .12, 4, 9)); G.mat(metal); G.at(-5.2, 3.6, z); G.box(.16, .42, .4); }
    G.mat(C.leather); G.at(-5.36, 1.9, 0); G.box(.22, .5, 3.6); G.mat(metal); for (const z of [-1.85, 1.85]) { G.at(-5.4, 1.9, z); G.ball(.16); }
    // landing net on the left side of the pack
    G.at(-4.2, 1.3, -2.5); G.mat(C.wood, REG.wood); G.geo(torus(1.65, .14, 4, 10)); G.at();
    G.mat(C.wood, REG.wood); G.tube([[-4.9, 2.8, -2.52], [-5.6, 5.2, -2.6], [-6.2, 7.6, -2.75]], .17, { sides: 5 }); G.mat(red); G.tube([[-5.45, 4.7, -2.58], [-5.75, 5.75, -2.63]], .22, { sides: 5 });
    for (let k = 0; k < 7; k++) { const a = k / 7 * TAU; cord([[-4.2 + Math.cos(a) * 1.6, 1.3 + Math.sin(a) * 1.6, -2.52], [-4.2 + Math.cos(a) * 1.0, 1.0 + Math.sin(a) * .9, -3.0], [-4.2, .4, -3.3]], .045, C.rope); }
    G.mat(C.rope); G.at(-4.2, 1.1, -2.9); G.geo(torus(1.05, .045, 3, 9)); G.at();
    // rope coil hung on the right rail
    G.mat(C.rope, REG.rope, 0, 0, 4, 1); for (let k = 0; k < 2; k++) { G.at(-3.3, 2.2, 2.35 + k * .2, 0, 0, k); G.geo(torus(1.0, .2, 5, 10)); } G.at();
    // -- the net float and the kettle swing from the pack --
    G.bone('float'); cord([[0, 0, 0], [0, -1.3, 0]], .06, C.rope);
    G.mat(C.orange); G.at(0, -2.2, 0); G.ball(.95); G.mat(C.rope); G.geo(torus(.97, .06, 3, 8)); G.at(0, -2.2, 0, PI / 2); G.geo(torus(.97, .06, 3, 8)); G.at(0, -2.2, 0, 0, PI / 2); G.geo(torus(.97, .06, 3, 8));
    G.bone('kettle'); cord([[0, 0, 0], [0, -.5, 0]], .06, C.cord);
    G.mat(C.iron); G.lathe([[.3, -1.0], [.85, -1.2], [.95, -1.7], [.7, -2.15], [.3, -2.2]], 7, { cap: 'both' }); G.mat(metal); G.at(0, -.95, 0); G.ball(.2); G.at(0, -1.1, 0); G.geo(torus(.62, .05, 3, 7, PI)); G.mat(C.iron); G.at(1.0, -1.45, 0, 0, 0, -.5); G.geo(cyl(.1, .16, .7, 4)); G.at();
    if (rs >= 5) { G.bone('ptassel'); cord([[0, 0, 0], [0, -.5, 0]], .06, red); tassel(-.4, 1.3, red, .22); }

    // -- neck and the scarf wound round it --
    G.bone('neck');
    G.mat(C.hood); G.loft([G.ell(7, .98, .98, -.4), G.ell(7, .92, .92, 1.3)]);
    G.mat(red, REG.scarf, 0, 0, .6, 1); G.at(.15, 0, 0, 0, 0, -.1);
    G.loft([G.ell(10, 1.8, 2.05, -.35), G.ell(10, 2.4, 2.65, .2), G.ell(10, 2.3, 2.5, .85), G.ell(10, 1.7, 1.9, 1.3)], { cap: 'both' });
    G.at(-2.35, .45, -.75, .2, .5, .3); G.box(1.0, .9, 1.05); G.at();

    // -- head: hood, the carved mask, the fringe above it --
    G.bone('head');
    G.mat(C.hood); G.at(-.25, 0, 0); G.lathe([[1.55, -.1], [2.35, .8], [2.7, 2.1], [2.6, 3.4], [1.95, 4.5], [.9, 5.05]], 9, { cap: 'end' }); G.at();
    const us = [-1, -.8, -.6, -.45, -.3, -.15, 0, .15, .3, .45, .6, .8, 1], vs = [0, .06, .13, .2, .27, .31, .36, .44, .5, .55, .6, .66, .72, .8, .9, 1];
    G.mat(L.mask.color, REG.mask, 0, 1, 1, 0).jitter(.04); G.sheet(vs.map(v => us.map(u => maskAt(u, v))), { flip: true }); G.jitter(.07);
    {                                                                      // the rim of the mask: its thickness
      const loop = []; for (const u of us) loop.push(maskAt(u, 0)); for (const v of vs.slice(1)) loop.push(maskAt(1, v)); for (const u of us.slice(0, -1).reverse()) loop.push(maskAt(u, 1)); for (const v of vs.slice(1, -1).reverse()) loop.push(maskAt(-1, v));
      G.mat(ms >= 8 ? C.bronze : C.woodDark); G.loft([loop, loop.map(p => [p[0] - .55, p[1] * .97 + .08, p[2] * .94])]);
      G.tube(loop.concat([loop[0]]), .17, { sides: 4, cap: 'both' });                                               // a raised border, as carved masks have
    }
    for (const side of [-1, 1]) {                                          // the brows stand out from the wood and shade the eyes
      const bu = [.07, .3, .6, .9, 1.06], bv = [.652, .672, .704, .746, .782];
      const top = bu.map((u, i) => maskAt(side * u, bv[i] + .04, .05)), lip = bu.map((u, i) => maskAt(side * u, bv[i] - .028, .36 + i * .035)), under = bu.map((u, i) => maskAt(side * u, bv[i] - .05, -.02));
      G.mat(L.mask.accent); G.sheet([top, lip], { two: true, back: .8 }); G.shade(.55); G.sheet([lip, under], { two: true, back: 1 });
    }
    {                                                                      // the keel: a fin up the forehead, taller with every mask
      const tall = .55 + ms * .05, fv = [.67, .76, .86, .96, 1.0], rows = fv.map((v, i) => [maskAt(0, v, -.05), maskAt(0, v, tall * [.0, .55, .9, 1, .8][i] + .02)]);
      const tb = maskAt(0, 1); rows.push([[tb[0] - .5, tb[1] + .1, 0], [tb[0] + tall * .5, tb[1] + .55 + ms * .04, 0]]);
      G.mat(L.mask.accent); G.sheet(rows, { two: true, back: .85 });
    }
    G.glowing(true).jitter(.02).mat(C.eye);
    for (const side of [-1, 1]) { const pts = [[.2, .545, .012], [.34, .556, .03], [.5, .572, .034], [.64, .59, .024], [.74, .604, .008]]; G.sheet([pts.map(p => maskAt(side * p[0], p[1] + p[2], .07)), pts.map(p => maskAt(side * p[0], p[1] - p[2], .07))], { flip: side < 0 }); }
    if (ms >= 10) { G.at(...maskAt(0, .805, .12)); G.ball(.24); G.at(); }
    G.glowing(false).jitter(.07);
    G.mat(C.leather); G.tube([[1.9, 3.05, 2.5], [0, 3.1, 2.82], [-2.2, 3.0, 1.9], [-2.95, 2.95, 0], [-2.2, 3.0, -1.9], [0, 3.1, -2.82], [1.9, 3.05, -2.5]], .3, { sides: 4, flat: .3, up: [0, 1, 0] });
    G.mat(metal); for (const z of [-1, 1]) { G.at(1.5, 3.07, z * 2.82); G.ball(.24); } G.at();
    for (let k = -4; k <= 4; k++) {                                        // a ragged fringe of hair and straw between mask and hat
      const b = maskAt(k / 4 * .86, 1), j = hash(k + 20), base = [b[0] - .35, b[1] - .25, b[2]], mid = [b[0] + .1, b[1] + .75, b[2] * 1.08], tip = [b[0] + .55 + j * .3, b[1] + 1.25 + j * .45 - Math.abs(k) * .08, b[2] * 1.16 + k * .05];
      G.mat(k % 2 ? C.strawDark : C.ink, k % 2 ? REG.thatch : null, 0, 0, .25, 1, '#b99a5a'); G.blade([base, mid, tip], [.34, .3, .04], [0, 0, 1], { back: .75 });
    }
    for (let k = -5; k <= 5; k++) {                                        // and a taller row behind it
      const b = maskAt(k / 5 * .95, 1), j = hash(k + 71), base = [b[0] - .9, b[1] - .3, b[2] * 1.02], tip = [b[0] - .1 + j * .4, b[1] + 1.75 + j * .5 - Math.abs(k) * .1, b[2] * 1.25 + k * .06];
      G.mat(k % 3 ? C.ink : C.strawDark); G.blade([base, [(base[0] + tip[0]) / 2 - .1, (base[1] + tip[1]) / 2 + .2, (base[2] + tip[2]) / 2], tip], [.4, .34, .04], [0, 0, 1], { back: .75 });
    }
    if (ms >= 5) { G.mat(L.mask.accent); const b = maskAt(0, 1); G.blade([[b[0] - .2, b[1] - .1, 0], [b[0] + .5, b[1] + 1.0, 0], [b[0] + 1.35, b[1] + 1.55, 0]], [.42, .46, .05], [0, 0, 1], { back: .8 }); }
    if (ms >= 3) for (const z of [-1, 1]) { G.mat(L.mask.accent); const a = maskAt(z * .78, .72), b = maskAt(z * 1, .86); G.blade([[a[0] - .05, a[1], a[2]], [b[0] + .25, b[1] + .45, b[2] + z * .55], [b[0] - .3, b[1] + 1.0, b[2] + z * 1.3]], [.5, .42, .04], [0, 1, 0], { back: .7 }); }
    if (ms >= 4) for (const z of [-1, 1]) {                                // tusks at the corners of the grille
      const a = maskAt(z * .62, .2), up = ms >= 9 ? 1.9 : 1.25;
      G.mat(C.bone); G.tube([[a[0] - .1, a[1], a[2]], [a[0] + .45, a[1] + up * .4, a[2] + z * .22], [a[0] + .62, a[1] + up, a[2] + z * .3]], (i) => [.3, .22, .04][i], { sides: 5 });
      if (ms >= 12) { G.mat(C.gold); G.at(a[0] + .2, a[1] + up * .2, a[2] + z * .1, 0, 0, .6); G.geo(torus(.3, .08, 3, 6)); G.at(); }
    }
    if (ms >= 6) for (const z of [-1, 1]) {                                // driftwood horns that sweep out past the brim
      const a = maskAt(z * .92, .78), big = ms >= 9 ? 1.3 : 1;
      G.mat(ms >= 12 ? C.gold : C.bone, null); G.tube([[a[0] - .3, a[1], a[2] - z * .2], [a[0] + .2, a[1] + .5 * big, a[2] + z * 1.2 * big], [a[0] + .9 * big, a[1] + .8 * big, a[2] + z * 2.2 * big], [a[0] + 1.5 * big, a[1] + 1.5 * big, a[2] + z * 2.6 * big]], (i) => [.42, .34, .22, .03][i], { sides: 5 });
      G.mat(C.woodDark); G.tube([[a[0] + .2, a[1] + .5 * big, a[2] + z * 1.2 * big], [a[0] - .1, a[1] + 1.2 * big, a[2] + z * 1.75 * big]], (i) => [.2, .03][i], { sides: 4 });
      if (ms >= 9) { G.mat(C.bone); G.tube([[a[0] + .9 * big, a[1] + .8 * big, a[2] + z * 2.2 * big], [a[0] + 1.0 * big, a[1] + .2, a[2] + z * 3.1 * big]], (i) => [.18, .03][i], { sides: 4 }); }
    }
    if (ms >= 11) for (const z of [-1, 1]) for (let k = 0; k < 5; k++) {   // fins at the ears
      const a = -.5 + k * .42, base = [1.5, 2.3 + k * .15, z * 2.55], tip = [1.5 - Math.cos(a) * .6 - .6, 2.3 + Math.sin(a) * 2.3, z * (2.6 + Math.cos(a) * 1.9)];
      G.mat(k % 2 ? L.mask.accent : L.mask.color); G.blade([base, [lerp(base[0], tip[0], .6), lerp(base[1], tip[1], .6), lerp(base[2], tip[2], .6)], tip], [.16, .34, .03], [-Math.sin(a) * .2 + .9, Math.cos(a) * .3, 0], { back: .7 });
    }
    // the braid with its red tie
    G.bone('braid');
    G.mat(C.ink); G.lathe([[.5, .3], [.62, -.4], [.5, -1.6], [.4, -2.6], [.16, -3.5]], 5, { cap: 'both' });
    G.mat(red); G.lathe([[.66, -.2], [.66, -.6]], 5); G.lathe([[.5, -2.3], [.5, -2.6]], 5); G.mat(metal); G.at(0, -3.6, 0); G.ball(.22); G.at();
    if (ms >= 7) { G.bone('beard'); for (const z of [-.5, 0, .5]) { cord([[0, 0, z], [0, -1.6 - Math.abs(z), z * 1.2]], .08, C.bone); G.mat(z ? red : C.gold); G.at(0, -1.7 - Math.abs(z), z * 1.2); G.ball(.2); G.at(); } }

    // -- the hat --
    G.bone('hat');
    const R = hatR(hs), notch = hs >= 4 ? 1 : .7, N = 14;
    const hatRing = (rf, y, cut) => G.ell(N, rf * R, rf * R, y).map(p => { const a = Math.atan2(p[2], p[0]), f = Math.exp(-(a * a) / .26) * cut; return [p[0] * (1 - .3 * f), p[1] + .95 * f, p[2] * (1 - .12 * f)]; });
    const top = [hatRing(1, 0, notch), hatRing(.62, .78, notch * .45), hatRing(.38, 1.4, 0), hatRing(.3, 2.75, 0), hatRing(.17, 3.25, 0)];
    G.mat(L.hat.color, REG.hat).uv(p => [.5 + p[0] / (2 * R), .5 + p[2] / (2 * R)]); G.loft(top, { cap: 'end' });
    G.mat(C.strawDark); G.loft([hatRing(1, -.14, notch), hatRing(.45, .5, notch * .3)], { inv: true });
    G.mat(hs >= 8 ? C.bronze : L.hat.accent); G.loft([hatRing(1.02, -.16, notch), hatRing(1.02, .12, notch)]);
    G.mat(L.hat.accent); G.loft([hatRing(.41, 1.28, 0), hatRing(.345, 1.95, 0)]);
    if (hs >= 7) {                                                         // a second, smaller tier
      G.mat(L.hat.color, REG.hat).uv(p => [.5 + p[0] / (2 * R), .5 + p[2] / (2 * R)]); G.loft([hatRing(.58, 2.45, 0), hatRing(.3, 3.0, 0)]);
      G.mat(C.strawDark); G.loft([hatRing(.58, 2.37, 0), hatRing(.3, 2.6, 0)], { inv: true });
    }
    if (hs >= 4) { G.mat(hs >= 10 ? C.gold : C.lacquer); G.lathe([[.19 * R, 3.2], [.25 * R, 3.48], [.1 * R, 3.95], [.02, 4.1]], 7, { cap: 'end' }); if (hs >= 10) { G.mat(C.gold); G.at(0, 4.5, 0); G.geo(torus(.42, .1, 4, 8)); G.at(); } }
    else { G.mat(C.strawDark); G.at(0, 3.45, 0); G.ball(.42); G.at(); }
    if (hs >= 2) [[60, C.teal], [86, C.bone], [112, C.orange]].forEach(([deg, hex], k) => {   // spare lures tucked in the band
      const a = deg * PI / 180, ca = Math.cos(a), sa = Math.sin(a), r = .39 * R;
      G.mat(hex); G.blade([[ca * r, 1.5, sa * r], [ca * (r + .5), 2.2, sa * (r + .5)], [ca * (r + .75), 3.0 + k * .15, sa * (r + .75)]], [.1, .26, .03], [-sa, 0, ca], { back: .8 });
      G.mat(metal); G.at(ca * (r + .12), 1.45, sa * (r + .12)); G.ball(.13); G.at();
    });
    if (hs >= 9) [[-70, L.hat.accent, 4.6], [-95, C.bone, 5.4], [-120, C.teal, 4.2]].forEach(([deg, hex, long]) => {   // plumes raked back on the left
      const a = deg * PI / 180, ca = Math.cos(a), sa = Math.sin(a), r = .36 * R;
      G.mat(hex); G.blade([[ca * r, 1.7, sa * r], [ca * r - long * .35, 2.9, sa * (r + .7)], [ca * r - long * .8, 3.3, sa * (r + 1.2)], [ca * r - long, 2.9, sa * (r + 1.3)]], [.12, .42, .36, .03], [0, .35, sa < 0 ? -1 : 1], { back: .75 });
    });
    // the lamp stalk: a reed bowed forward over the brim like an angler's lure
    { const sp = stalkPath(hs); G.mat(C.strawDark); G.tube(sp, (i, t) => lerp(.2, .07, t), { sides: 4 }); G.mat(L.hat.accent); G.tube([sp[0], [lerp(sp[0][0], sp[1][0], .4), lerp(sp[0][1], sp[1][1], .4), 0]], .27, { sides: 5 }); }
    if (hs >= 12) { G.mat(C.strawDark); G.tube(stalk2Path, (i, t) => lerp(.18, .06, t), { sides: 4 }); }
    const stalkLamp = (name, big) => {
      G.bone(name); cord([[0, 0, 0], [0, -.8, 0]], .05, C.cord);
      G.mat(metal); G.lathe([[.06, -.72], [.34 * big, -.95], [.26 * big, -1.0]], 5, { cap: 'start' }); G.lathe([[.3 * big, -1.0 - .9 * big], [.1, -1.15 - .9 * big]], 5, { cap: 'end' });
      G.glowing(true).jitter(.02).mat(C.flame); G.lathe([[.24 * big, -1.0], [.44 * big, -1.0 - .45 * big], [.28 * big, -1.0 - .9 * big]], 5, { cap: 'both' }); G.glowing(false).jitter(.07);
    };
    stalkLamp('stalk', hs >= 6 ? 1.25 : .9); if (hs >= 12) stalkLamp('stalk2', .9);
    charmAngles(hs).forEach((a, k) => {                                    // glass floats, bells and paper tags along the back of the brim
      G.bone('charm' + k); cord([[0, 0, 0], [0, -1.0, 0]], .05, C.cord);
      if (k % 3 === 1) { G.mat(metal); G.lathe([[.08, -.9], [.3, -1.1], [.42, -1.6], [.44, -1.7]], 5, { cap: 'start' }); G.at(0, 0, 0); tassel(-1.7, .8, red, .13); }
      else { G.mat(k % 2 ? C.glass : '#8fd0e8'); G.at(0, -1.5, 0); G.ball(.58); G.mat(C.cord); G.geo(torus(.6, .05, 3, 7)); G.at(); G.mat(k % 2 ? red : C.bone); G.blade([[0, -2.15, 0], [0, -3.3, 0]], [.26, .26], [Math.cos(a + 1), 0, Math.sin(a + 1)], { back: .8 }); }
    });
    if (hs >= 11) for (const name of ['veilL', 'veilR']) { G.bone(name); G.mat(L.hat.accent); const rows = []; for (let r = 0; r <= 5; r++) rows.push([[-.05 * r, -r * 1.0, -.38 + r * .03], [-.05 * r, -r * 1.0, .38 - r * .03]]); G.sheet(rows, { two: true, back: .7 }); G.mat(C.gold); G.at(-.25, -5.1, 0); G.ball(.18); G.at(); }

    // -- arms --
    for (const side of ['R', 'L']) {
      const left = side === 'L';
      G.bone('arm' + side).mirror(left);
      G.mat(robe, REG.robe, .1, .3, .6, .05); G.loft([G.ell(8, 1.15, 1.15, .62), G.ell(8, 1.55, 1.55, .1), G.ell(8, 1.6, 1.6, -1.7), G.ell(8, 1.7, 1.7, -3.3), G.ell(8, 1.45, 1.45, -3.95)], { cap: 'both' });
      if (left) { G.mat(robe, REG.robe, .2, .8, .7, 1); G.loft([G.ell(8, 1.72, 1.72, -2.7), G.ell(8, 2.0, 2.0, -3.25), G.ell(8, 1.7, 1.7, -3.85)]); G.mat(red); G.at(0, -2.85, 0, PI / 2); G.geo(torus(1.74, .13, 4, 8)); G.at(-1.2, -2.9, 1.2); G.box(.5, .5, .5); G.at(); }
      G.bone('fore' + side).mirror(left);
      if (!left) {                                                         // the long sleeve
        G.mat(robe, REG.robe, 0, .5, 1, 1); G.loft([G.ell(8, 1.5, 1.5, .45), G.ell(8, 1.85, 1.7, -1.5), G.ell(8, 2.15, 1.9, -3.05)], { vs: [0, .5, 1], cap: 'start' });
        G.mat(C.ink); G.loft([G.ell(8, 2.05, 1.8, -3.05), G.ell(8, .9, .9, -2.2)], { inv: true });
        G.mat(C.wrap, REG.wrap); G.loft([G.ell(6, .88, .88, -2.2), G.ell(6, .82, .82, -3.75)]);
      } else {                                                             // sleeve tied back: wraps and a bracer
        G.mat(C.wrap, REG.wrap); G.loft([G.ell(7, 1.08, 1.08, .3), G.ell(7, .98, .98, -1.2), G.ell(7, .84, .84, -3.75)], { cap: 'start' });
        G.mat(C.leather, REG.leather); G.loft([G.ell(7, 1.24, 1.24, -1.0), G.ell(7, 1.08, 1.08, -3.1)]);
        G.mat(metal); for (const y of [-1.4, -2.7]) { G.at(0, y, 0, PI / 2); G.geo(torus(y < -2 ? 1.14 : 1.26, .09, 4, 7)); G.at(0, y, y < -2 ? 1.18 : 1.3); G.box(.36, .3, .16); }
        G.at(); if (rs >= 9) { G.mat(C.gold); G.sheet([[[-.5, -1.2, 1.32], [.5, -1.2, 1.32]], [[-.35, -2.9, 1.2], [.35, -2.9, 1.2]]], { flip: true }); }
      }
      G.bone('hand' + side).mirror(left);
      G.mat(C.wrap, REG.wrap); G.loft([G.ell(6, .82, .82, .35), G.ell(6, .8, .8, -.4)]);
      G.at(0, -.85, 0); G.box(1.5, 1.2, .95, { top: [.9, .9] });
      G.mat(C.skin); for (let k = 0; k < 4; k++) { G.at(-.57 + k * .38, -1.55, -.26, .25 * (k % 2 ? 1 : -1) * .3); G.box(.33, .72 + (k === 1 || k === 2 ? .1 : 0), .86); }
      G.at(.86, -.98, -.38, 0, 0, -.5); G.box(.44, .56, .9); G.at();
      G.bone('sleeve' + side).mirror(left);
      if (!left) {
        G.mat(robe, REG.robe, 0, .5, 1, 1); G.loft([G.ell(8, 1.75, 1.25, .2), G.ell(8, 1.95, .95, -1.5), G.ell(8, 1.75, .6, -3.0), G.ell(8, 1.2, .3, -3.5)], { vs: [.1, .5, .86, 1], cap: 'both' });
      } else {
        G.mat(robe, REG.robe, .3, .62, .8, 1); G.loft([G.ell(7, 1.0, .95, .2), G.ell(7, 1.25, .75, -1.2), G.ell(7, .75, .32, -2.3)], { vs: [.2, .6, 1], cap: 'both' });
      }
      G.mirror(false);
    }
    // -- legs --
    for (const side of ['R', 'L']) {
      const left = side === 'L';
      G.bone('leg' + side).mirror(left);
      G.mat(C.trouser); G.loft([G.ell(8, 1.55, 1.3, .75), G.ell(8, 1.75, 1.55, -1.4), G.ell(8, 1.65, 1.5, -3.1), G.ell(8, 1.35, 1.3, -3.95)], { cap: 'both' });
      G.bone('shin' + side).mirror(left);
      G.mat(C.trouser); G.loft([G.ell(8, 1.38, 1.32, .35), G.ell(8, 1.56, 1.46, -.7), G.ell(8, 1.0, .95, -1.28)], { cap: 'start' });
      G.mat(C.wrap, REG.wrap); G.loft([G.ell(7, 1.0, .95, -1.2), G.ell(7, .92, .88, -2.4), G.ell(7, .78, .76, -3.55)]);
      G.mat(red); G.at(0, -1.45, 0, PI / 2); G.geo(torus(1.0, .09, 3, 7)); G.at(0, -3.0, 0, PI / 2); G.geo(torus(.86, .09, 3, 7)); G.at(-.2, -1.45, 1.0); G.box(.3, .5, .2); G.at();
      G.bone('foot' + side).mirror(left);
      G.mat(C.wrap, REG.wrap); G.loft([G.ell(6, .78, .76, .3), G.ell(6, .84, .8, -.5)]);
      G.at(.35, -.52, 0); G.box(2.4, .62, 1.3, { top: [.8, .85] }); G.mat(C.skin); G.at(1.72, -.6, 0); G.box(.5, .42, 1.2);
      G.mat(C.straw, REG.weave); G.at(.42, -.9, 0); G.box(3.0, .2, 1.56);
      G.at(); cord([[1.45, -.36, 0], [.3, -.2, .66]], .08, red); cord([[1.45, -.36, 0], [.3, -.2, -.66]], .08, red);
      G.mirror(false);
    }

    // -- the sculling oar (its bone sits on the lock; +X runs up the loom to the handle) --
    G.bone('oar');
    G.mat(C.wood, REG.wood, 0, 0, 1, 1); G.tube([[-5, 0, 0], [0, 0, 0], [9, 0, 0], [DIM.oarIn, 0, 0]], (i) => [.5, .46, .4, .36][i], { sides: 6 });
    G.mat(C.leather, REG.leather, 0, .3, 1, .7); G.tube([[9.3, 0, 0], [11.9, 0, 0]], .5, { sides: 6 }); G.tube([[13.9, 0, 0], [16.4, 0, 0]], .47, { sides: 6 });
    G.mat(metal); for (const x of [9.3, 11.9, 13.9, 16.4]) { G.at(x, 0, 0, 0, PI / 2); G.geo(torus(.5, .08, 3, 6)); }
    G.at(); G.mat(C.woodDark); G.tube([[16.9, 0, -1.15], [16.9, 0, 1.15]], .26, { sides: 5 }); G.mat(red); G.tube([[16.6, 0, 0], [17.2, 0, 0]], .46, { sides: 5 });
    G.mat(C.rope, REG.rope, 0, 0, 3, 1); G.tube([[-1.1, 0, 0], [1.1, 0, 0]], .66, { sides: 6 }); G.mat(metal); G.at(0, -.8, 0); G.box(.5, .7, .5); G.at();
    {                                                                      // the blade: a long ridged leaf, painted, shod with bronze
      const xs = [-4.5, -8, -14, -21, -25.5, -DIM.oarOut], wd = [.5, 1.05, 2.0, 2.55, 2.2, 1.2], th = [.5, .44, .34, .26, .2, .1];
      G.mat(C.orange, REG.blade); G.loft(xs.map((x, i) => [[x, th[i], 0], [x, 0, wd[i]], [x, -th[i], 0], [x, 0, -wd[i]]]), { vs: xs.map(x => (x + 4.5) / -22.5), cap: 'both' });
      G.mat(metal); G.loft([[[-25.6, .24, 0], [-25.6, 0, 2.3], [-25.6, -.24, 0], [-25.6, 0, -2.3]], [[-27.15, .14, 0], [-27.15, 0, 1.3], [-27.15, -.14, 0], [-27.15, 0, -1.3]]], { cap: 'end' });
      G.mat(C.rope, REG.rope); for (const x of [-4.4, -5.6]) G.tube([[x, 0, 0], [x - .6, 0, 0]], .62, { sides: 6 });
    }
    G.bone('otassel'); cord([[0, 0, 0], [0, -.6, 0]], .06, red); tassel(-.5, 1.2, red, .2); G.mat(C.bone); G.at(0, -.45, 0); G.ball(.18); G.at();

    // -- the rod's grip (the bending part is cloth-mesh work) and the harpoon --
    G.bone('rod');
    const rodHex = ['#7a5632', '#9a6a3a', '#c8923a', '#3a4a6a', '#e8e2d0'][rank - 1];
    G.mat(C.cord, REG.wrap, 0, 0, 1, 1, rank >= 4 ? '#6a6f8a' : '#8a6a4a'); G.tube([[0, 0, 0], [5, 0, 0]], .36, { sides: 6 });
    G.mat(metal); G.at(-.1, 0, 0); G.ball(.42); for (const x of [.5, 5]) { G.at(x, 0, 0, 0, PI / 2); G.geo(torus(.38, .09, 3, 6)); } G.at();
    G.mat(rodHex); G.tube([[5, 0, 0], [5.6, 0, 0]], .3, { sides: 6 });
    if (rank >= 2) { const big = rank >= 4 ? 1.3 : 1; G.mat(metal); G.at(3.3, -.72 * big, 0, PI / 2); G.geo(cyl(.62 * big, .62 * big, .5, 8)); G.mat(C.woodDark); G.at(3.3, -.72 * big, 0, PI / 2); G.geo(cyl(.3, .3, .62, 6)); G.at(3.3, -.3, 0); G.box(.5, .5, .3); G.mat(C.bone); G.at(3.3 + .4 * big, -.72 * big, -.55); G.ball(.2); if (rank >= 4) { G.mat(C.gold); G.at(3.3, -.72 * big, 0); G.geo(torus(.84, .07, 3, 8)); } G.at(); }
    if (rank >= 3) { G.at(-.3, 0, 0, 0, 0, 0); tassel(-.2, 1.1 + rank * .1, red, .18); G.at(); }
    G.bone('harp');
    G.mat(C.wood, REG.wood); G.tube([[-7.5, 0, 0], [6.6, 0, 0]], .3, { sides: 5 });
    G.mat(C.iron); G.loft([[[6.4, .22, 0], [6.4, 0, .22], [6.4, -.22, 0], [6.4, 0, -.22]], [[8.0, .16, 0], [8.0, 0, .85], [8.0, -.16, 0], [8.0, 0, -.85]], [[10.2, .02, 0], [10.2, 0, .03], [10.2, -.02, 0], [10.2, 0, -.03]]], { cap: 'start' });
    G.blade([[7.9, 0, .8], [6.9, 0, 1.25]], [.2, .02], [1, 0, 0]); G.blade([[7.9, 0, -.8], [6.9, 0, -1.25]], [.2, .02], [1, 0, 0]);
    G.mat(C.rope, REG.rope); G.tube([[5.6, 0, 0], [6.5, 0, 0]], .4, { sides: 5 }); G.mat(red); G.tube([[-1.2, 0, 0], [1.2, 0, 0]], .37, { sides: 5 });
    G.mat(metal); G.at(-7.6, 0, 0); G.geo(torus(.34, .09, 3, 6)); G.at();
  }

  // ---- poses ----------------------------------------------------------------------------------------------------
  // A pose fills one flat record of numbers. Lengths are in his units, angles in radians. Coordinates are in the "stance
  // frame": x is where he faces (F, a yaw about Y), z is his right, y is up from the deck. The oar's handle is the one
  // thing kept in his group's own frame (ox, oy, oz are offsets from its home), because the oar belongs to the boat.
  const P0 = {
    F: 0, px: 0, py: 0, pz: 0, pyaw: 0, plean: 0, proll: 0, syaw: 0, slean: 0, sroll: 0, cyaw: 0, clean: 0, croll: 0, hyaw: 0, hpitch: 0, hroll: 0,
    hatTilt: .42, hatRoll: .06, hatFree: 0, hfx: 0, hfy: 26, hfz: 0, hatSpin: 0,
    flx: 0, fly: 0, flz: -1.5, flyaw: .2, flfree: 0, frx: 0, fry: 0, frz: 1.5, fryaw: -.2, frfree: 0,
    Lx: .3, Ly: 8.4, Lz: -4.2, Lo: 0, Lr: 0, Lh: 0, Lw: 0, Lgo: 15.2, Lgr: 4.6, Lpx: -.45, Lpy: -.65, Lpz: -.75,
    Rx: .3, Ry: 8.4, Rz: 4.2, Ro: 0, Rr: 0, Rh: 0, Rp: 0, Rgo: 10.6, Rgr: 1.3, Rpx: -.45, Rpy: -.65, Rpz: .75,
    ox: .6, oy: -2.0, oz: .4, otw: 0,
    rst: 1, rbx: 1.7, rby: 9.6, rbz: 1.5, rdx: .9, rdy: .42, rdz: .1, bnx: 0, bny: 0, bnz: 0,
    hst: 1, hbx: 0, hby: 18, hbz: 3, hdx: 1, hdy: 0, hdz: 0, hvis: 1, gear: 1, wet: 0,
  };
  const KEYS = Object.keys(P0);
  const FAST = { hurt: .1, bite: .1, cast: .12, harpoon: .14, net: .16, swim: .12, show: .2, lift: .25 };
  const aimRod = (P, el, zz) => { const c = Math.cos(el), s = Math.sin(el), l = Math.hypot(c, s, zz); P.rdx = c / l; P.rdy = s / l; P.rdz = zz / l; };
  const mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
  const fishing = (P, s) => { P.F = s.aimYaw; P.rst = 0; P.Lr = 1; P.Rr = 1; P.Rgr = 1.3; P.Lgr = 4.6; };
  const POSES = {
    // The yuloh stroke: both hands on the loom, the handle swept across in a flat figure of eight, the blade rolling over
    // at each end; his weight goes from foot to foot after it, hips one way and shoulders the other, head level.
    row(P, s) {
      const a = s.rowPower, ph = s.rowPhase, sw = Math.sin(ph), cw = Math.cos(ph), tn = clamp(s.turn, -1, 1), k = 1.6 * a * sw;
      P.F = -.9;
      P.ox = 0; P.oz = 3.0 * a * sw + tn * .8 * a; P.oy = -.35 * a * Math.cos(2 * ph) - .15; P.otw = .9 * a * Math.tanh(cw * 2.5);
      P.px = .78 * k; P.pz = .62 * k; P.py = -.5 - .45 * a * sw * sw - .05 * Math.sin(s.time * 1.4);
      P.proll = .1 * a * sw + tn * .14; P.pyaw = .14 * a * sw; P.slean = .1 + .13 * a * sw; P.cyaw = -.32 * a * sw; P.croll = .08 * a * sw; P.clean = .05;
      P.hyaw = -(P.F + P.pyaw + P.cyaw) * .85; P.hpitch = (P.slean + P.clean) * .7; P.hroll = -(P.proll + P.croll) * .8;
      P.flx = 1.5; P.flz = -1.7; P.flyaw = .15; P.frx = -1.2; P.frz = 2.0; P.fryaw = -.5;
      P.fly = .2 * a * Math.max(0, sw); P.fry = .2 * a * Math.max(0, -sw);
      P.Lo = 1; P.Ro = 1; P.Lgo = 15.2; P.Rgo = 10.6;
    },
    // At rest: one hand on the loom, a thumb in the sash; he breathes, looks about, and now and then sets his hat.
    idle(P, s) {
      const tm = s.time, br = Math.sin(tm * 1.5);
      P.F = -.32; P.ox = .2; P.oy = -.9; P.oz = .3 + .15 * Math.sin(tm * .6);
      P.pz = .45; P.py = -.22 + .05 * br; P.proll = .05; P.pyaw = -.05; P.slean = .03 + .012 * br; P.clean = .02 + .015 * br; P.croll = -.04;
      P.flx = .9; P.flz = -1.6; P.flyaw = .3; P.frx = -.5; P.frz = 1.7; P.fryaw = -.35;
      P.Ro = 1; P.Rgo = 11.8; P.Lx = 1.7; P.Ly = 10.3 + .05 * br; P.Lz = -2.7; P.Lpx = -.5; P.Lpy = -.2; P.Lpz = -1;
      const c = (tm + 9) % 17, g = c < 2.2 ? ease(bump(c / 2.2)) : 0, far = step(.2, .35, (tm % 11) / 11) * (1 - step(.6, .75, (tm % 11) / 11)) * (Math.floor(tm / 11) % 2 ? 1 : -1);
      P.hyaw = .32 + .3 * Math.sin(tm * .23) * Math.sin(tm * .11 + 1) + .8 * far; P.hpitch = .04 * Math.sin(tm * .37) - .1 * g;
      P.Lh = g; P.hatTilt = .42 - .1 * g * Math.sin(c * 5);
    },
    // In the yard, seen close: weight drifts from leg to leg, a hand rests on the waist gear, the head comes round to the viewer.
    dock(P, s) {
      const tm = s.time, br = Math.sin(tm * 1.4), w = Math.sin(tm * .45), sh = (ease(w * .5 + .5) * 2 - 1);
      P.F = -.12; P.ox = .2; P.oy = -.8; P.oz = .2;
      P.pz = .55 * sh; P.py = -.18 + .05 * br - .12 * Math.abs(sh); P.proll = .075 * sh; P.pyaw = .06 * sh; P.croll = -.1 * sh; P.cyaw = -.06 * sh; P.slean = .02 + .012 * br; P.clean = .015 * br;
      P.flx = .7; P.flz = -1.75; P.flyaw = .32; P.frx = -.3; P.frz = 1.75; P.fryaw = -.4;
      P.Ro = 1; P.Rgo = 12.4; P.Lx = 2.0 + .1 * sh; P.Ly = 10.5 + .05 * br; P.Lz = -2.6; P.Lpx = -.3; P.Lpy = -.1; P.Lpz = -1;
      const c = (tm % 9) / 9, glance = step(.1, .22, c) * (1 - step(.56, .7, c));
      const side = s.hasFace ? clamp(wrapPi(s.faceYaw - P.F), -1.25, 1.25) : (Math.floor(tm / 9) % 2 ? .95 : -.95);
      P.hyaw = .1 + .12 * Math.sin(tm * .31) + side * glance; P.hpitch = .12 * glance + .03 * Math.sin(tm * .5); P.hroll = .06 * glance * Math.sign(side);
      const h = (tm + 14) % 23, g = h < 2.2 ? ease(bump(h / 2.2)) : 0; P.Lh = g; P.hatTilt = .42 - .1 * g * Math.sin(h * 5);
    },
    wait(P, s) {
      fishing(P, s); const tm = s.time, c = tm % 6.3, jig = c < .5 ? bump(c / .5) * Math.sin(c * 25) : 0;
      P.flx = 1.4; P.flz = -1.6; P.flyaw = .12; P.frx = -1.0; P.frz = 1.7; P.fryaw = -.5;
      P.py = -.35 + .04 * Math.sin(tm * 1.4); P.pz = .2 * Math.sin(tm * .5); P.slean = .08; P.pyaw = -.25; P.cyaw = -.1;
      aimRod(P, .42 + .05 * Math.sin(tm * .7) + .1 * jig, .1); P.rbx = 1.7; P.rby = 9.7 + P.py; P.rbz = 1.5; P.bny = -.14;
      P.hyaw = .3 + .1 * Math.sin(tm * .27); P.hpitch = -.14 + .04 * Math.sin(tm * .4);
    },
    cast(P, s, t) {
      POSES.wait(P, s); const u = clamp(t / (s.castDur || .5), 0, 1), wind = step(0, .42, u), thr = step(.42, .74, u), set = step(.74, 1, u), back = wind * (1 - thr), fore = thr * (1 - set);
      aimRod(P, lerp(lerp(lerp(.42, 2.25, wind), .05, thr), .42, set), .1 - .3 * back);
      P.rbx = 1.7 - 1.3 * back + 1.1 * fore; P.rby = 9.7 + P.py + 3.9 * back + 2.7 * fore; P.rbz = 1.5 + .8 * back + .3 * fore;
      P.bnx = -.6 * bump(thr) + .3 * bump(set); P.bny = .5 * bump(thr) - .35 * bump(set) - .14 * set;
      P.cyaw += -.45 * back + .3 * fore; P.slean = .08 - .2 * back + .3 * fore; P.px = -.6 * back + .8 * fore; P.flx += .5 * thr * (1 - set * .5); P.hpitch = .12 * back;
      // Each rod has its own swing (HushTackle.pose: flick, overhead, side, roll, two-hand, spin): the rod's line through
      // the air, the twist of the body and its lean follow it, easing in from the wait and back out to it.
      const HT = globalThis.HushTackle;
      if (s.swing && HT?.poseAt) {
        const p = u < .42 ? u / .42 : u < .74 ? 1 + (u - .42) / .32 : 2 + (u - .74) / .26, k = HT.poseAt(s.swing, p), w = step(0, .16, u) * (1 - step(.82, 1, u));
        const el = Math.PI / 2 - k.rodPitch, c = Math.cos(el);
        const x = lerp(P.rdx, c * Math.cos(k.rodYaw), w), y = lerp(P.rdy, Math.sin(el), w), z = lerp(P.rdz, c * Math.sin(k.rodYaw), w), l = Math.hypot(x, y, z) || 1;
        P.rdx = x / l; P.rdy = y / l; P.rdz = z / l;
        P.cyaw += (k.torsoTwist || 0) * .6 * w; P.slean += (k.lean || 0) * .5 * w;
      }
    },
    bite(P, s, t) {
      POSES.wait(P, s); const jerk = bump(clamp(t / .24, 0, 1)), brace = step(.12, .42, t), tr = Math.sin(s.time * 34) * .03;
      aimRod(P, .42 - .3 * jerk + .5 * brace + tr, .1);
      P.bnx = .35 * (.6 * jerk + .7 * brace); P.bny = -.5 * (.6 * jerk + .7 * brace);
      P.px = .6 * jerk - .4 * brace; P.py = -.35 - .55 * brace; P.slean = .08 + .22 * jerk - .16 * brace;
      P.flx = 1.4 + .8 * brace; P.frx = -1.0 - .8 * brace; P.rby = 9.7 + P.py + .5 * brace; P.hpitch = -.2;
    },
    // The fight: he sits back against the line with his feet braced along it, the rod up and bowed over toward the fish.
    fight(P, s) {
      fishing(P, s); const k = s.strain, tm = s.time, pump = Math.sin(tm * 2.2), tr = Math.sin(tm * 31) * .035 * k, lat = s.lateral;
      // near: how close the fish's move is. yank: a pull that bit (he heaves the rod up and back). slip: a pull missed.
      const near = s.near || 0, yank = s.yank || 0, slip = s.slip || 0, move = s.move || '';
      // He gives to the fish as it moves (bows to a leap, is dragged down by a dive, lays the rod over against a run).
      const give = (move === 'dive' ? .62 : move === 'leap' ? .46 : move === 'run' ? .34 : 0) * near * (1 - yank);
      P.flx = 2.5; P.flz = -1.5; P.flyaw = .05; P.frx = -2.0; P.frz = 1.9; P.fryaw = -.65;
      P.px = -.8 - .5 * k + .15 * pump; P.py = -1.15 - .2 * k; P.pz = .3 * Math.sin(tm * .9); P.plean = -(.2 + .2 * k) - .06 * pump; P.slean = -(.1 + .1 * k); P.clean = -.06; P.pyaw = -.2;
      P.px += -1.1 * yank + .9 * slip + (move === 'dive' ? .5 * near : 0); P.py += -.5 * yank - (move === 'dive' ? .45 * near : 0);
      P.plean += -.2 * yank + .12 * slip; P.slean += -.24 * yank + .34 * slip + (move === 'dive' ? .14 * near : 0);
      aimRod(P, 1.2 + .1 * pump * (1 - near) + tr - give * .7 + .3 * yank - .4 * slip, -lat * .5 - (move === 'run' ? lat >= 0 ? .75 : -.75 : 0) * near);
      P.rbx = P.px + 1.9; P.rby = 10.6 + P.py * .6; P.rbz = 1.0;
      const amt = .45 + .4 * k + .08 * pump + .3 * near + .5 * yank - .35 * slip, l = Math.hypot(.8, .6, lat * .6); P.bnx = .8 / l * amt; P.bny = -.6 / l * amt; P.bnz = -lat * .6 / l * amt;
      P.Rgr = 3.9; P.Lr = 0; P.Lw = 1; P.hyaw = .2; P.hpitch = -(.25 + .2 * k) * .8 - .2 * yank;
    },
    net(P, s, t) {
      const wind = step(0, .3, t), thr = step(.3, .55, t), aft = step(.6, 1.2, t), back = wind * (1 - thr);
      P.F = s.aimYaw; P.flx = 1.3 + .8 * thr; P.flz = -1.6; P.frx = -1.2; P.frz = 1.8; P.fryaw = -.5;
      P.py = -.5 - .3 * back; P.px = -.5 * back + .7 * thr * (1 - aft * .7); P.cyaw = -.6 * back + .35 * thr * (1 - aft); P.pyaw = -.2 * back; P.slean = .1 + .28 * thr * (1 - aft * .6);
      const R = mix3(mix3(mix3([1.2, 9.8, 2.6], [-2.0, 10.4, 4.2], wind), [5.8, 15.2, 2.4], thr), [4.4, 11.2, 1.7], aft), Lh = mix3(mix3(mix3([1.8, 10.4, 1.6], [-.6, 10.8, 3.4], wind), [5.4, 14.6, -2.8], thr), [4.6, 11.4, -1.6], aft);
      P.Rx = R[0]; P.Ry = R[1]; P.Rz = R[2]; P.Lx = Lh[0]; P.Ly = Lh[1]; P.Lz = Lh[2]; P.hpitch = .1 * thr * (1 - aft); P.hyaw = .1;
    },
    harpoon(P, s, t) {
      const wind = step(0, .32, t), thr = step(.32, .46, t), aft = step(.55, 1.1, t), back = wind * (1 - thr);
      P.F = s.aimYaw; P.flx = 2.2; P.flz = -1.5; P.flyaw = .05; P.frx = -1.8; P.frz = 1.9; P.fryaw = -.7;
      P.px = -.7 * back + .9 * thr * (1 - aft * .5); P.py = -.6; P.cyaw = -.7 * back + .5 * thr * (1 - aft * .6); P.pyaw = -.3 * back + .1 * thr; P.slean = -.14 * back + .34 * thr * (1 - aft * .5);
      P.hst = 1 - step(0, .16, t); P.hbx = lerp(-1.4, 5.4, thr); P.hby = lerp(19.4, 16.0, thr); P.hbz = lerp(3.3, 2.5, thr);
      const el = lerp(-.1, -.44, thr); P.hdx = Math.cos(el); P.hdy = Math.sin(el); P.hdz = 0; P.hvis = 1 - step(.435, .47, t);
      P.Rp = 1 - step(.44, .5, t); const R = mix3([5.8, 12.4, 1.8], [3.2, 11, 2.3], aft); P.Rx = R[0]; P.Ry = R[1]; P.Rz = R[2];
      const Lh = mix3(mix3([5.4, 15, -1.8], [1.6, 12.6, -2.6], thr), [3.0, 11.2, -2.2], aft); P.Lx = lerp(.3, Lh[0], wind); P.Ly = lerp(8.4, Lh[1], wind); P.Lz = lerp(-4.2, Lh[2], wind);
      P.Rpx = -.2; P.Rpy = -.2; P.Rpz = 1; P.hyaw = .15;
    },
    // A hunter's weapon in the hands (arms3d.js): where they go depends on how it is held. s.arm says which hold and
    // what the shot is doing to him this instant: { hold, recoil, lift, lean, twist, step, draw, punch, side }.
    arm(P, s) {
      const tm = s.time, a = s.arm || {}, k = a.recoil || 0, hold = a.hold || 'hip';
      P.F = s.aimYaw; P.flx = 2.0; P.flz = -1.8; P.frx = -1.6; P.frz = 2.0; P.fryaw = -.55;
      P.py = -.6 - .25 * k; P.px = .3 - (a.step || 0) * .5 - .5 * k; P.slean = .12 - .26 * k + (a.lean || 0) * .5; P.cyaw = -.25 + (a.twist || 0); P.pyaw = -.15;
      const punch = a.punch || 0, left = a.side === 'left';
      const at = hold === 'shoulder' ? [[2.4, 14.8, 3.6], [6.4, 14.4, 1.0]] : hold === 'bow' ? [[5.6 - 5.2 * (a.draw || 0), 14.2, 1.4], [7.6, 14.2, -1.4]]
        : hold === 'fists' ? [[4.6 + (left ? 0 : 5 * punch), 12 + (left ? 0 : punch), 3.0 - (left ? 0 : 1.6 * punch)], [4.6 + (left ? 5 * punch : 0), 12 + (left ? punch : 0), -3.0 + (left ? 1.6 * punch : 0)]]
        : hold === 'rifle' ? [[3.0, 13.4, 2.2], [8.4, 13.6, -.4]] : [[2.8, 10.4, 3.0], [7.6, 10.8, -.8]];
      const sway = .14 * Math.sin(tm * 2.1);
      P.Rx = at[0][0] - 1.8 * k; P.Ry = at[0][1] + sway + (a.lift || 0) * 3; P.Rz = at[0][2];
      P.Lx = at[1][0] - 1.6 * k; P.Ly = at[1][1] + sway + (a.lift || 0) * 4; P.Lz = at[1][2];
      P.Rpx = -.2; P.Rpy = -1; P.Rpz = .5; P.hyaw = .3; P.hpitch = .05; P.hatTilt = .25;
    },
    gun(P, s) {
      const tm = s.time, kick = s.kick;
      P.F = s.aimYaw; P.flx = 1.8; P.flz = -1.8; P.frx = -1.4; P.frz = 2.0; P.fryaw = -.55;
      P.py = -.55; P.px = .3 - .6 * kick; P.slean = .18 - .2 * kick; P.cyaw = -.35; P.pyaw = -.2;
      P.Rx = 7.2 - kick; P.Ry = 15.4 + .15 * Math.sin(tm * 2); P.Rz = 1.2; P.Rpx = 0; P.Rpy = -1; P.Rpz = .4;
      P.Lh = 1; P.hyaw = .5; P.hpitch = .05; P.hatTilt = .3;
    },
    // Showing a catch: he comes round to the viewer, holds it out on both hands, tips his head back so the mask is seen, and bounces.
    show(P, s, t) {
      const b = s.bigness, tm = s.time, pop = 1 - Math.exp(-t * 9) * Math.cos(t * 13), up = step(0, .3, t);
      const hop = .9 * bump(clamp(t / .36, 0, 1)) + .34 * Math.abs(Math.sin(t * 6.4)) * step(.3, .5, t);
      P.F = s.faceYaw; P.py = -.25 + hop; P.fly = P.fry = Math.max(0, hop - .3);
      P.flx = .5; P.flz = -1.8; P.flyaw = .35; P.frx = .3; P.frz = 1.8; P.fryaw = -.35; P.slean = -.1; P.clean = -.08;
      P.Lx = P.Rx = 4.7 * pop; P.Ly = P.Ry = 13.3 + hop * .6 + .3 * b; P.Lz = -(1.5 + 2.4 * b); P.Rz = 1.5 + 2.4 * b;
      P.hpitch = .62 * up; P.hatTilt = .42 + .3 * up; P.hroll = .06 * Math.sin(tm * 3);
    },
    // A giant goes over his head on straight arms, and he staggers about under it.
    lift(P, s, t) {
      const b = s.bigness, up = step(0, .45, t), wob = .35 + .65 * b, sx = Math.sin(t * 1.7) * .9 * wob, sz = Math.sin(t * 1.3 + 1) * .8 * wob, stp = Math.sin(t * 3.4);
      P.F = s.faceYaw; P.px = sx * .7; P.pz = sz * .7; P.py = -.85 - .35 * b + .06 * b * Math.sin(t * 23); P.plean = -.1; P.slean = -.06; P.proll = sz * .08; P.croll = -sz * .06;
      P.flx = .4 + sx * .5; P.flz = -2.2 + sz * .3; P.flyaw = .4; P.frx = .2 + sx * .5; P.frz = 2.2 + sz * .3; P.fryaw = -.4; P.fly = .45 * wob * Math.max(0, stp); P.fry = .45 * wob * Math.max(0, -stp);
      P.Lx = P.Rx = .8 + sx * 1.2; P.Ly = P.Ry = lerp(12, 26, up); P.Lz = -(2.4 + 1.6 * b) + sz * 1.2; P.Rz = 2.4 + 1.6 * b + sz * 1.2;
      P.Lpx = 0; P.Lpy = -.2; P.Lpz = -1; P.Rpx = 0; P.Rpy = -.2; P.Rpz = 1; P.hpitch = .5 * up; P.hatTilt = .42 + .25 * up;
    },
    hurt(P, s, t) {
      POSES.idle(P, s); const e = Math.exp(-t * 3.4) * step(0, .08, t), grab = step(0, .12, t) * (1 - step(.75, 1.15, t));
      P.px -= .8 * e; P.py -= 1.0 * e; P.slean += .36 * e; P.clean += .15 * e; P.croll -= .2 * e; P.hpitch -= .35 * e; P.hatTilt -= .4 * e; P.hroll = .2 * e; P.frx -= .8 * e;
      P.Lh = Math.max(P.Lh, grab);
    },
    // The boat is going down: a panicked leap with knees up and arms in the air, the hat left behind in the air, then a
    // frantic crawl flat on the water, looking back over a shoulder, with the hat towed after him on its cord.
    swim(P, s, t) {
      const tm = s.time, air = bump(clamp(t / .62, 0, 1)), sw = step(.42, .7, t), w = tm * 8.5, c = (t % 1.25) / 1.25, back = sw * step(.5, .64, c) * (1 - step(.84, .96, c)), which = Math.floor(t / 1.25) % 2 ? 1 : -1;
      P.F = 0; P.gear = 1 - step(0, .18, t); P.wet = sw; P.ox = 0; P.oy = -4; P.oz = 0;
      P.plean = lerp(-.3 * air, 1.42, sw); P.px = lerp(-2.2 * step(0, .4, t), 0, sw); P.py = lerp(5.2 * air, -9.3 + .22 * Math.sin(w * 2), sw);
      P.proll = .32 * sw * Math.sin(w) + .5 * back * which; P.slean = .06 * sw; P.clean = -.12 * sw; P.pyaw = (1 - sw) * .2 * Math.sin(t * 20);
      for (const [h, z, off] of [['L', -1, 0], ['R', 1, PI]]) {
        const th = -(w + off), up = [.6 + z * .2 * Math.sin(t * 26), 26, z * (3.6 + .6 * Math.sin(t * 22))], stroke = [6.2 + 6.8 * Math.cos(th), .3 + 5.4 * Math.sin(th), z * (3.6 + .9 * Math.sin(th))];
        const tg = mix3(up, stroke, sw); P[h + 'x'] = tg[0]; P[h + 'y'] = tg[1]; P[h + 'z'] = tg[2]; P[h + 'px'] = -.2; P[h + 'py'] = .3; P[h + 'pz'] = z;
      }
      const kick = Math.sin(w * 2.7) * 1.2;
      P.flx = lerp(1.6, -7.4, sw); P.frx = lerp(1.2, -7.4, sw); P.flz = -1.4; P.frz = 1.4; P.fly = lerp(5.2 * air + 3.4 * air, -1.2 + kick, sw); P.fry = lerp(5.2 * air + 3.0 * air, -1.2 - kick, sw); P.flfree = sw; P.frfree = sw;
      P.hpitch = lerp(.35 * air, .9 - .1 * back, sw); P.hyaw = back * 1.3 * which; P.hroll = back * .3 * which;
      const off = step(.06, .3, t), fl = step(.5, 1.3, t);
      P.hatFree = off; P.hfx = lerp(lerp(-.4, -4.5, off), -15 + .5 * Math.sin(tm * 1.1), fl); P.hfy = lerp(22 + 9 * air, .5 + .22 * Math.sin(tm * 3.1), fl); P.hfz = lerp(.6, 1.6 + Math.sin(tm * .8), fl);
      P.hatSpin = lerp(t * 9, .12 * Math.sin(tm * 2.6), fl); P.hatTilt = .42; P.hatRoll = lerp(.06, .16 * Math.sin(tm * 2.1), fl);
    },
  };

  // ---- the figure -----------------------------------------------------------------------------------------------
  // [length, damping per sixtieth, gravity, pull toward the parent's own "down", how much the wind takes it]
  const DSPEC = {
    charm: [1.6, .985, 1, 0, 1.2], stalk: [1.0, .98, 1, 0, .6], stalk2: [1.0, .98, 1, 0, .6], veilL: [2.5, .97, .7, 0, 2], veilR: [2.5, .97, .7, 0, 2], braid: [1.8, .96, 1, .02, .8], beard: [1.2, .97, 1, 0, .8],
    sleeveL: [1.5, .94, 1, 0, 1], sleeveR: [2.0, .94, 1, 0, 1.2], float: [1.6, .985, 1, 0, .5], kettle: [1.4, .98, 1, 0, .3], ptassel: [1.0, .97, 1, 0, 1], lamp: [1.6, .985, 1, 0, .3], gourd: [2.2, .98, 1, 0, .25],
    creel: [1.2, .9, 1, .25, .1], sashA: [2.2, .96, .8, 0, 1.4], sashB: [1.8, .96, .8, 0, 1.4], corks: [1.8, .975, 1, 0, .8], coil: [1.2, .92, 1, .2, .1], skirt: [2.6, .9, 1, .08, .9], otassel: [1.0, .97, 1, 0, 1],
  };
  function build(T, opts = {}) {
    const lock = (opts.oarLock || [-13, 4.5, 0]).slice(0, 3), hook = opts.material || (m => m);
    const canPaint = typeof document !== 'undefined' && typeof document.createElement === 'function';
    const group = new T.Group(); group.name = 'lamplighter';
    const index = {}, bones = [], B = {};
    SKEL.forEach(([name, parent], i) => { const b = new T.Bone(); b.name = name; b.rp = new T.Vector3(); b.rq = new T.Quaternion(); b.home = new T.Vector3(); b.par = parent ? B[parent] : null; index[name] = i; bones.push(b); B[name] = b; if (parent) B[parent].add(b); });
    group.add(B.root);
    const inverses = bones.map(() => new T.Matrix4()), skeleton = new T.Skeleton(bones, inverses);
    let canvas = null, canvas2 = null, atlas = null, lit = null;
    if (canPaint) {
      canvas = document.createElement('canvas'); canvas.width = canvas.height = SIZE; canvas2 = document.createElement('canvas'); canvas2.width = canvas2.height = SIZE / 2;
      atlas = new T.CanvasTexture(canvas); atlas.colorSpace = T.SRGBColorSpace; atlas.anisotropy = 4; lit = new T.CanvasTexture(canvas2); lit.colorSpace = T.SRGBColorSpace;
    }
    const bodyMat = hook(new T.MeshLambertMaterial({ vertexColors: true, map: atlas, emissive: atlas ? 0xffffff : 0x000000, emissiveMap: lit, emissiveIntensity: .85 })) || null;
    const clothMat = hook(new T.MeshLambertMaterial({ vertexColors: true, map: atlas, side: T.DoubleSide }));
    const glowMat = new T.MeshBasicMaterial({ vertexColors: true });
    const body = new T.SkinnedMesh(new T.BufferGeometry(), bodyMat), glow = new T.SkinnedMesh(new T.BufferGeometry(), glowMat);
    for (const m of [body, glow]) { m.frustumCulled = false; group.add(m); m.bind(skeleton, new T.Matrix4()); }
    body.castShadow = true; body.receiveShadow = true; body.name = 'lamplighter-body'; glow.name = 'lamplighter-glow';

    // The cloth mesh: two scarf tails, the bending part of the rod, the oar's lanyard, the hat's cord.
    const NA = 10, NB = 8, RN = 12, RS = 5, CN = 6, CS = 3;
    const oA = 0, oB = NA * 2, oRod = oB + NB * 2, oLan = oRod + RN * RS, oHat = oLan + CN * CS, VN = oHat + CN * CS;
    const cpos = new Float32Array(VN * 3), cuv = new Float32Array(VN * 2), ccol = new Float32Array(VN * 3), cidx = [];
    const stripIdx = (o, n) => { for (let i = 0; i + 1 < n; i++) { const a = o + i * 2; cidx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } };
    const tubeIdx = (o, n, sides) => { for (let i = 0; i + 1 < n; i++) for (let k = 0; k < sides; k++) { const a = o + i * sides + k, b = o + i * sides + (k + 1) % sides; cidx.push(a, a + sides, b, b, a + sides, b + sides); } };
    stripIdx(oA, NA); stripIdx(oB, NB); tubeIdx(oRod, RN, RS); tubeIdx(oLan, CN, CS); tubeIdx(oHat, CN, CS);
    const clothGeo = new T.BufferGeometry();
    clothGeo.setAttribute('position', new T.BufferAttribute(cpos, 3)); clothGeo.setAttribute('uv', new T.BufferAttribute(cuv, 2)); clothGeo.setAttribute('color', new T.BufferAttribute(ccol, 3));
    clothGeo.setAttribute('normal', new T.BufferAttribute(new Float32Array(VN * 3), 3)); clothGeo.setIndex(cidx);
    const cloth = new T.Mesh(clothGeo, clothMat); cloth.frustumCulled = false; cloth.castShadow = true; cloth.name = 'lamplighter-cloth'; group.add(cloth);
    const hold = new T.Object3D(), rodTip = new T.Object3D(), bladeTip = new T.Object3D();
    hold.name = 'hold'; rodTip.name = 'rodTip'; bladeTip.name = 'bladeTip'; group.add(hold, rodTip); B.oar.add(bladeTip); bladeTip.position.set(-DIM.oarOut, 0, 0);

    let L = null, key = '', rest = null, tris = 0, rodLong = rodLen(1);
    const danglers = [];
    for (let i = index.charm0; i < bones.length; i++) {
      const name = SKEL[i][0], sp = DSPEC[name] || DSPEC[name.replace(/\d+$/, '')], d = { b: bones[i], len: sp[0], damp: sp[1], grav: sp[2], stiff: sp[3], wind: sp[4], tip: new T.Vector3(), old: new T.Vector3(), live: false, seed: i * 1.7 };
      if (name.startsWith('skirt')) { const a = SKIRT[+name.slice(5)]; d.skirt = true; d.nx = Math.cos(a); d.nz = Math.sin(a); d.half = 2; }
      danglers.push(d);
    }
    const scarfA = Array.from({ length: NA }, () => ({ p: new T.Vector3(), o: new T.Vector3() })), scarfB = Array.from({ length: NB }, () => ({ p: new T.Vector3(), o: new T.Vector3() }));
    let scarfLive = false;

    const paintCloth = () => {
      const tex = !!atlas, sc = lin(L.scarf), R = REG.scarf, W = [(REG.white[0] + 64) / SIZE, 1 - (REG.white[1] + 64) / SIZE];
      const strip = (o, n) => { for (let i = 0; i < n; i++) for (let k = 0; k < 2; k++) { const v = o + i * 2 + k, f = i / (n - 1), shade = tex ? 1 : (f > .76 && f < .82 ? 2.2 : 1); cuv[v * 2] = (R[0] + lerp(.03, .97, f) * R[2]) / SIZE; cuv[v * 2 + 1] = 1 - (R[1] + (k ? .92 : .08) * R[3]) / SIZE; ccol[v * 3] = tex ? 1 : Math.min(1, sc[0] * shade); ccol[v * 3 + 1] = tex ? 1 : Math.min(1, sc[1] * shade); ccol[v * 3 + 2] = tex ? 1 : Math.min(1, sc[2] * shade); } };
      strip(oA, NA); strip(oB, NB);
      const flat = (o, count, hexAt) => { for (let i = 0; i < count; i++) { const v = o + i, c = lin(hexAt(i)); cuv[v * 2] = W[0]; cuv[v * 2 + 1] = W[1]; ccol[v * 3] = c[0]; ccol[v * 3 + 1] = c[1]; ccol[v * 3 + 2] = c[2]; } };
      const rodHex = ['#7a5632', '#9a6a3a', '#c8923a', '#3a4a6a', '#e8e2d0'][L.rod.rank - 1], band = L.rod.rank >= 4 ? C.gold : L.rod.rank >= 2 ? L.scarf : C.woodDark;
      flat(oRod, RN * RS, i => { const ring = Math.floor(i / RS); return ring === RN - 1 ? C.bone : ring % 3 === 1 ? band : rodHex; });
      flat(oLan, CN * CS, () => C.rope); flat(oHat, CN * CS, () => C.cord);
      clothGeo.attributes.uv.needsUpdate = true; clothGeo.attributes.color.needsUpdate = true;
    };
    function dress(look) {
      const next = normal(look), k = keyOf(next); if (k === key) return;
      key = k; L = next; rest = layout(L, lock); rodLong = rodLen(L.rod.rank);
      SKEL.forEach(([name, parent], i) => { const r = rest[name], pr = parent ? rest[parent] : [0, 0, 0]; bones[i].home.set(r[0] - pr[0], r[1] - pr[1], r[2] - pr[2]); bones[i].position.copy(bones[i].home); inverses[i].makeTranslation(-r[0], -r[1], -r[2]); });
      const G = Writer(T, !!atlas); G.setup(index, rest); costume(G, T, L, lock);
      body.geometry.dispose(); glow.geometry.dispose(); body.geometry = G.build(G.solid); glow.geometry = G.build(G.glow);
      tris = (G.solid.s.length + G.glow.s.length) / 3 + cidx.length / 3;
      if (atlas) { paintAtlas(canvas.getContext('2d'), L, false); const g2 = canvas2.getContext('2d'); g2.setTransform(.5, 0, 0, .5, 0, 0); paintAtlas(g2, L, true); atlas.needsUpdate = true; lit.needsUpdate = true; }
      paintCloth(); for (const d of danglers) d.live = false; scarfLive = false;
    }

    // ---- motion ----
    const V = () => new T.Vector3(), Q = () => new T.Quaternion();
    const v1 = V(), v2 = V(), v3 = V(), v4 = V(), an = V(), ax = V(), ay = V(), az = V(), nn = V(), tt = V(), Sh = V(), tw = V(), acc = V(), gx = V(), gp = V(), pole = V(), dir = V(), perp = V(), El = V(), Wr = V(), nrm = V(), oarX = V(), rodX = V(), harpX = V(), bn = V();
    // The rod and the harpoon he carries are real models from tackle3d.js (HushTackle), laid over the hero's own grip.
    let tkRod = null, tkHarp = null, tkRodId = '', tkHarpId = '';
    const tkX = V(), tkY = V(), tkZ = V(), tkP = V(), tkNone = V(), tkM = new T.Matrix4();
    function tackle(rodId, harpId) {
      const HT = globalThis.HushTackle; if (!HT) return;
      const swapIn = (old, make) => { if (old) { group.remove(old.group); old.dispose(); } const tk = make(); group.add(tk.group); tk.group.traverse(o => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } }); return tk; };
      if (rodId && rodId !== tkRodId) { tkRod = swapIn(tkRod, () => HT.rod(T, rodId, {})); tkRodId = rodId; }
      if (harpId && harpId !== tkHarpId) { tkHarp = swapIn(tkHarp, () => HT.harpoon(T, harpId, {})); tkHarpId = harpId; }
    }
    let tkArm = null, tkArmId = '';
    const armX = new T.Vector3(1, 0, 0);
    function arms(id) {
      const HA = globalThis.HushArms;
      if (!HA) return null;
      if (id !== tkArmId) {
        if (tkArm) { group.remove(tkArm.group); tkArm.dispose(); tkArm = null; }
        tkArmId = id;
        if (id) { tkArm = HA.build(T, id, {}); group.add(tkArm.group); tkArm.group.traverse(o => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } }); tkArm.group.visible = false; }
      }
      return tkArm;
    }
    // The model lies along +Y with its bend plane on +Z: stand it along `axis`, turned so +Z looks toward `side`.
    const place = (tk, pos, axis, side, scale) => {
      tkY.copy(axis).normalize(); tkZ.copy(side).addScaledVector(tkY, -side.dot(tkY));
      if (tkZ.lengthSq() < 1e-6) { tkZ.set(0, 1, 0).addScaledVector(tkY, -tkY.y); if (tkZ.lengthSq() < 1e-6) tkZ.set(0, 0, 1); }
      tkZ.normalize(); tkX.crossVectors(tkY, tkZ); tkM.makeBasis(tkX, tkY, tkZ);
      tk.group.quaternion.setFromRotationMatrix(tkM); tk.group.position.copy(pos); tk.group.scale.setScalar(Math.max(scale, .001)); tk.group.updateMatrixWorld(true);
    };
    const q1 = Q(), q2 = Q(), q3 = Q(), qi = Q(), m1 = new T.Matrix4(), eu = new T.Euler(), X = new T.Vector3(1, 0, 0), Y = new T.Vector3(0, 1, 0);
    const fk = (b) => { const p = b.par; b.rp.copy(b.position).applyQuaternion(p.rq).add(p.rp); b.rq.copy(p.rq).multiply(b.quaternion); };
    const setWorld = (b, q) => { const p = b.par; b.quaternion.copy(p.rq).invert().multiply(q); b.rq.copy(q); b.rp.copy(b.position).applyQuaternion(p.rq).add(p.rp); };
    const basis = (out, x, y, z) => out.setFromRotationMatrix(m1.makeBasis(x, y, z));
    // A frame whose X runs along a shaft and whose Y is as near to up as it can be.
    const shaft = (out, x) => { ay.copy(Y).addScaledVector(x, -x.y); if (ay.lengthSq() < .01) ay.set(-1, 0, 0).addScaledVector(x, x.x); ay.normalize(); az.crossVectors(x, ay); return basis(out, x, ay, az); };
    const cur = Object.assign({}, P0), from = Object.assign({}, P0), tgt = Object.assign({}, P0);
    let pose = null, blendT = 1, blendDur = .3, clock = 0, Fs = 0, first = true, reelA = 0, lastTime = 0, aimYaw = 0, simAcc = 0, prevSpeed = 0, cF = 1, sF = 0;
    const toG = (out, x, y, z) => out.set(x * cF + z * sF, y, -x * sF + z * cF);
    // Two bones from `root` to `target`: sets both bones, leaves the elbow in El, the reached end in Wr, the hinge in nrm.
    const reach = (A, Bn, root, target, la, lb, flipHinge) => {
      dir.copy(target).sub(root); const full = dir.length() || 1, Ld = clamp(full, Math.abs(la - lb) + .3, la + lb - .02); dir.multiplyScalar(1 / full);
      const proj = (la * la + Ld * Ld - lb * lb) / (2 * Ld), h = Math.sqrt(Math.max(0, la * la - proj * proj));
      perp.copy(pole).addScaledVector(dir, -pole.dot(dir)); if (perp.lengthSq() < 1e-5) { perp.set(dir.y, -dir.x, dir.z * .01 + .01); perp.addScaledVector(dir, -perp.dot(dir)); } perp.normalize();
      El.copy(root).addScaledVector(dir, proj).addScaledVector(perp, h); Wr.copy(root).addScaledVector(dir, Ld);
      nrm.crossVectors(perp, dir).normalize(); if (flipHinge) nrm.negate();
      ay.copy(root).sub(El).normalize(); ax.crossVectors(ay, nrm).normalize(); az.crossVectors(ax, ay); setWorld(A, basis(q1, ax, ay, az));
      ay.copy(El).sub(Wr).normalize(); ax.crossVectors(ay, nrm).normalize(); az.crossVectors(ax, ay); setWorld(Bn, basis(q1, ax, ay, az));
    };
    const pts = new Float32Array(Math.max(RN, CN) * 3);
    const fillTube = (o, n, sides, radius) => {
      let hx = 0, hy = 1, hz = 0;
      for (let i = 0; i < n; i++) {
        const a = Math.max(0, i - 1) * 3, b = Math.min(n - 1, i + 1) * 3; let tx = pts[b] - pts[a], ty = pts[b + 1] - pts[a + 1], tz = pts[b + 2] - pts[a + 2]; const tl = Math.hypot(tx, ty, tz) || 1; tx /= tl; ty /= tl; tz /= tl;
        if (i === 0 && Math.abs(ty) > .9) { hx = 1; hy = 0; hz = 0; }
        const d = hx * tx + hy * ty + hz * tz; hx -= tx * d; hy -= ty * d; hz -= tz * d; const hl = Math.hypot(hx, hy, hz) || 1; hx /= hl; hy /= hl; hz /= hl;
        const bx = ty * hz - tz * hy, by = tz * hx - tx * hz, bz = tx * hy - ty * hx, r = radius(i / (n - 1));
        for (let k = 0; k < sides; k++) { const an2 = k / sides * TAU, c = Math.cos(an2) * r, s = Math.sin(an2) * r, v = (o + i * sides + k) * 3; cpos[v] = pts[i * 3] + hx * c + bx * s; cpos[v + 1] = pts[i * 3 + 1] + hy * c + by * s; cpos[v + 2] = pts[i * 3 + 2] + hz * c + bz * s; }
      }
    };

    function update(dt, s) {
      s = s || {}; dt = clamp(Number.isFinite(dt) ? dt : 0, 0, .1);
      const time = Number.isFinite(s.time) ? s.time : lastTime + dt; lastTime = time;
      const name = POSES[s.pose] ? s.pose : 'idle';
      if (name !== pose) { for (const k of KEYS) from[k] = cur[k]; pose = name; blendT = 0; blendDur = FAST[name] || .3; clock = 0; } else clock += dt;
      const aim = s.aim || s.pull; if (aim && Math.hypot(aim[0], aim[1]) > 1e-4) aimYaw = Math.atan2(-aim[1], aim[0]);
      const speed = clamp(+s.speed || 0, -300, 300), turn = clamp(+s.turn || 0, -6, 6), wind = s.wind || [0, 0];
      const S = { time, speed, turn, rowPhase: +s.rowPhase || 0, rowPower: clamp(+s.rowPower || 0, 0, 1), strain: clamp(+s.strain || 0, 0, 1), bigness: clamp(+s.bigness || 0, 0, 1), faceYaw: +s.faceYaw || 0, hasFace: Number.isFinite(s.faceYaw), aimYaw, kick: clamp(+s.kick || 0, 0, 1), lateral: clamp(wrapPi(aimYaw - Fs), -.9, .9) };
      const t = Number.isFinite(s.poseT) ? Math.max(0, s.poseT) : clock;
      for (const k of KEYS) tgt[k] = P0[k];
      POSES[name](tgt, S, t);
      blendT += dt; const w = first ? 1 : ease(clamp(blendT / blendDur, 0, 1)), P = cur;
      for (const k of KEYS) P[k] = k === 'F' ? from.F + wrapPi(tgt.F - from.F) * w : lerp(from[k], tgt[k], w);
      Fs = first ? P.F : Fs + wrapPi(P.F - Fs) * (1 - Math.exp(-12 * dt)); cF = Math.cos(Fs); sF = Math.sin(Fs);
      reelA += dt * 10 * (1 - .8 * S.strain);
      const gear = clamp(P.gear, 0, 1), wet = clamp(P.wet, 0, 1); group.userData.gear = gear;

      // spine
      B.root.rp.set(0, 0, 0); B.root.rq.identity();
      toG(B.pelvis.position, P.px, 9 + P.py, P.pz); B.pelvis.quaternion.setFromEuler(eu.set(P.proll, Fs + P.pyaw, -P.plean, 'YZX')); fk(B.pelvis);
      B.spine.quaternion.setFromEuler(eu.set(P.sroll, P.syaw, -P.slean, 'YZX')); fk(B.spine);
      B.chest.quaternion.setFromEuler(eu.set(P.croll, P.cyaw, -P.clean, 'YZX')); fk(B.chest);
      B.neck.quaternion.setFromEuler(eu.set(P.hroll * .4, P.hyaw * .4, P.hpitch * .4, 'YZX')); fk(B.neck);
      B.head.quaternion.setFromEuler(eu.set(P.hroll * .6, P.hyaw * .6, P.hpitch * .6, 'YZX')); fk(B.head);
      q1.setFromEuler(eu.set(P.hatRoll, 0, P.hatTilt, 'YZX'));
      if (P.hatFree > .001) {
        v1.copy(B.hat.home).applyQuaternion(B.head.rq).add(B.head.rp); q2.copy(B.head.rq).multiply(q1);
        toG(v2, P.hfx, P.hfy, P.hfz); q3.setFromEuler(eu.set(P.hatRoll, Fs, P.hatSpin, 'YZX'));
        v1.lerp(v2, P.hatFree); q2.slerp(q3, P.hatFree); qi.copy(B.head.rq).invert();
        B.hat.position.copy(v1).sub(B.head.rp).applyQuaternion(qi); B.hat.quaternion.copy(qi).multiply(q2);
      } else { B.hat.position.copy(B.hat.home); B.hat.quaternion.copy(q1); }
      fk(B.hat);

      // the oar swings on its lock toward wherever the handle is
      oarX.set(15.2 + P.ox, 8.1 + P.oy, 2.8 + P.oz).normalize(); az.crossVectors(oarX, Y).normalize(); ay.crossVectors(az, oarX);
      basis(q1, oarX, ay, az); q1.multiply(q2.setFromAxisAngle(X, P.otw)); B.oar.quaternion.copy(q1); B.oar.scale.setScalar(Math.max(gear, .001)); fk(B.oar);
      // the rod and the harpoon: in the hand, or stowed across the pack
      const carry = (b, bx, by, bz, dx, dy, dz, stowAt, stowed, out) => {
        toG(v1, bx, by, bz); toG(v2, dx, dy, dz).normalize(); shaft(q1, v2);
        v3.set(stowAt[0][0], stowAt[0][1], stowAt[0][2]).applyQuaternion(B.chest.rq).add(B.chest.rp); v4.set(stowAt[1][0], stowAt[1][1], stowAt[1][2]).normalize().applyQuaternion(B.chest.rq); shaft(q2, v4);
        b.position.copy(v1).lerp(v3, stowed); b.quaternion.copy(q1).slerp(q2, stowed); fk(b); out.set(1, 0, 0).applyQuaternion(b.rq);
      };
      carry(B.rod, P.rbx, P.rby, P.rbz, P.rdx, P.rdy, P.rdz, STOW.rod, clamp(P.rst, 0, 1), rodX); B.rod.scale.setScalar(Math.max(gear, .001));
      carry(B.harp, P.hbx, P.hby, P.hbz, P.hdx, P.hdy, P.hdz, STOW.harp, clamp(P.hst, 0, 1), harpX); B.harp.scale.setScalar(Math.max(tkHarp ? 0 : gear * clamp(P.hvis, 0, 1), .001));
      if (tkHarp) { place(tkHarp, B.harp.rp, harpX, tkNone, gear * clamp(P.hvis, 0, 1) * .62); tkHarp.update(dt, { time: s.time, bend: 0, strain: 0, glow: 1 }); }

      // arms: every hand is a blend of where the pose wants it and what it is holding
      const hr = hatR(L.hat.style), big = L.rod.rank >= 4 ? 1.3 : 1;
      for (const [h, z] of [['L', -1], ['R', 1]]) {
        const A = B['arm' + h], Fo = B['fore' + h], H = B['hand' + h];
        Sh.copy(A.home).applyQuaternion(B.chest.rq).add(B.chest.rp);
        toG(tw, P[h + 'x'], P[h + 'y'], P[h + 'z']); acc.set(0, 0, 0); gx.set(0, 0, 0); gp.set(0, 0, 0); let used = 0, grip = 0;
        const grab = (wt, point, along, off) => { if (wt <= .001) return; v2.copy(Sh).sub(point); v2.addScaledVector(along, -v2.dot(along)); if (v2.lengthSq() < 1e-5) v2.set(0, 1, 0); v2.normalize(); acc.addScaledVector(point, wt).addScaledVector(v2, wt * off); gx.addScaledVector(along, wt); gp.addScaledVector(point, wt); used += wt; grip += wt; };
        grab(P[h + 'o'], v1.copy(B.oar.rp).addScaledVector(oarX, P[h + 'go'] * gear), oarX, DIM.grip);
        grab(P[h + 'r'], v1.copy(B.rod.rp).addScaledVector(rodX, P[h + 'gr']), rodX, DIM.grip);
        if (h === 'R') grab(P.Rp, v1.copy(B.harp.rp), harpX, DIM.grip);
        if (h === 'L' && P.Lw > .001) { v1.set(3.3 + .5 * Math.cos(reelA), -.72 * big + .5 * Math.sin(reelA), -.9).applyQuaternion(B.rod.rq).add(B.rod.rp); grab(P.Lw, v1, v3.set(0, 0, 1).applyQuaternion(B.rod.rq), .75); }
        const hw = P[h + 'h']; if (hw > .001) { v1.set(hr * .52, .1, z * hr * .66).applyQuaternion(B.hat.rq).add(B.hat.rp); acc.addScaledVector(v1, hw); used += hw; }
        if (used > 1) { acc.multiplyScalar(1 / used); used = 1; }
        tw.multiplyScalar(1 - used).add(acc);
        pole.set(P[h + 'px'], P[h + 'py'], P[h + 'pz']).applyQuaternion(B.chest.rq);
        reach(A, Fo, Sh, tw, DIM.upper, DIM.fore, false);
        q3.copy(Fo.rq);
        if (grip > .001) {
          gx.normalize(); gp.multiplyScalar(1 / grip); ay.copy(Wr).sub(gp); ay.addScaledVector(gx, -ay.dot(gx)); if (ay.lengthSq() < 1e-5) ay.set(0, 1, 0).addScaledVector(gx, -gx.y); ay.normalize(); az.crossVectors(gx, ay);
          q3.slerp(basis(q2, gx, ay, az), Math.min(1, grip));
        }
        setWorld(H, q3);
      }
      // legs: feet stay where the pose plants them
      for (const [h, z] of [['L', -1], ['R', 1]]) {
        const Th = B['leg' + h], Sn = B['shin' + h], Ft = B['foot' + h], f = h === 'L' ? 'fl' : 'fr';
        Sh.copy(Th.home).applyQuaternion(B.pelvis.rq).add(B.pelvis.rp);
        toG(tw, P[f + 'x'], P[f + 'y'] + DIM.ankle, P[f + 'z']);
        pole.set(1, 0, z * .3).applyQuaternion(B.pelvis.rq);
        reach(Th, Sn, Sh, tw, DIM.thigh, DIM.shin, true);
        const yaw = Fs + P[f + 'yaw']; ax.set(Math.cos(yaw), 0, -Math.sin(yaw)); az.set(Math.sin(yaw), 0, Math.cos(yaw)); basis(q3, ax, Y, az);
        if (P[f + 'free'] > .001) q3.slerp(Sn.rq, clamp(P[f + 'free'], 0, 1));
        setWorld(Ft, q3);
      }

      // everything that hangs
      simAcc += dt; const steps = Math.min(4, Math.floor(simAcc * 60)); simAcc -= steps / 60; if (simAcc > .1) simAcc = 0;
      const hh = 1 / 3600, surge = clamp((speed - prevSpeed) / Math.max(dt, .004), -200, 200); prevSpeed = speed;
      const GR = 120 * (1 - wet * .75), wx = -speed * .28 + wind[0] * 34 - surge * .12 - wet * 40, wz = wind[1] * 34 - clamp(turn, -3, 3) * speed * .35, gust = Math.hypot(wx, wz) * .12 + 1.5;
      for (const d of danglers) {
        const b = d.b, p = b.par; an.copy(b.position).applyQuaternion(p.rq).add(p.rp);
        if (!d.live) { d.tip.copy(an); d.tip.y -= d.len; d.old.copy(d.tip); d.live = true; }
        for (let n = 0; n < steps; n++) {
          v1.copy(d.tip).sub(d.old).multiplyScalar(d.damp); const vl = v1.length(); if (vl > d.len * .5) v1.multiplyScalar(d.len * .5 / vl);
          d.old.copy(d.tip); d.tip.add(v1);
          d.tip.x += (wx + Math.sin(time * 7.3 + d.seed) * gust) * d.wind * hh; d.tip.y -= GR * d.grav * hh; d.tip.z += (wz + Math.cos(time * 6.1 + d.seed * 1.3) * gust) * d.wind * hh;
          if (d.stiff) { v2.set(0, -d.len, 0).applyQuaternion(p.rq).add(an); d.tip.lerp(v2, d.stiff); }
          v1.copy(d.tip).sub(an); d.tip.copy(an).addScaledVector(v1, d.len / (v1.length() || 1));
        }
        v1.copy(d.tip).sub(an); if (v1.lengthSq() < 1e-8) v1.set(0, -1, 0); v1.normalize();
        if (d.skirt) {                                                      // a coat panel is pushed out by the knee behind it
          nn.set(d.nx, 0, d.nz).applyQuaternion(p.rq); tt.set(-d.nz, 0, d.nx).applyQuaternion(p.rq);
          for (const K of [B.shinL.rp, B.shinR.rp]) { v2.copy(K).sub(an); if (Math.abs(v2.dot(tt)) > d.half + 1.2) continue; const need = Math.min(.92, (v2.dot(nn) + 1.5) / Math.max(v2.length(), 1.5)), have = v1.dot(nn); if (need > have) v1.addScaledVector(nn, need - have).normalize(); }
        }
        d.tip.copy(an).addScaledVector(v1, d.len);
        ay.copy(v1).negate(); ax.set(1, 0, 0).applyQuaternion(p.rq); ax.addScaledVector(ay, -ax.dot(ay));
        if (ax.lengthSq() < 1e-3) { ax.set(0, 1, 0).applyQuaternion(p.rq); ax.addScaledVector(ay, -ax.dot(ay)); }
        ax.normalize(); az.crossVectors(ax, ay); setWorld(b, basis(q1, ax, ay, az));
      }

      // the scarf: two tails from the knot behind his neck
      const tail = (nodes, n, o, lx, ly, lz, seg, phase) => {
        an.set(lx, ly, lz).applyQuaternion(B.neck.rq).add(B.neck.rp);
        if (!scarfLive) for (let i = 0; i < n; i++) { nodes[i].p.set(an.x - i * seg * .5, an.y - i * seg * .8, an.z); nodes[i].o.copy(nodes[i].p); }
        v3.set(-3.7, .4, 0).applyQuaternion(B.chest.rq).add(B.chest.rp);                                              // the pack, to be kept out of
        for (let st = 0; st < steps; st++) {
          nodes[0].p.copy(an);
          for (let i = 1; i < n; i++) {
            const nd = nodes[i], f = i / (n - 1);
            v1.copy(nd.p).sub(nd.o).multiplyScalar(.93); const vl = v1.length(); if (vl > seg) v1.multiplyScalar(seg / vl); nd.o.copy(nd.p); nd.p.add(v1);
            const fl = (5 + Math.abs(wx) * .22) * f;
            nd.p.x += (wx * 1.5 - 4) * hh; nd.p.y += (-34 * (1 - wet * .8) + Math.cos(time * 5.3 - i * .8 + phase) * fl) * hh; nd.p.z += (wz * 1.5 + Math.sin(time * 6.7 - i * .9 + phase) * fl) * hh;
            v1.copy(nd.p).sub(nodes[i - 1].p); nd.p.copy(nodes[i - 1].p).addScaledVector(v1, seg / (v1.length() || 1));
            v1.copy(nd.p).sub(v3); const dl = v1.length(); if (dl < 3.0) nd.p.copy(v3).addScaledVector(v1, 3.0 / (dl || 1));
            if (wet < .5 && nd.p.y < .3) nd.p.y = .3;
          }
        }
        nodes[0].p.copy(an);
        for (let i = 1; i < n; i++) { v1.copy(nodes[i].p).sub(nodes[i - 1].p); nodes[i].p.copy(nodes[i - 1].p).addScaledVector(v1, seg / (v1.length() || 1)); }
        ax.set(0, 0, 1).applyQuaternion(B.neck.rq);
        for (let i = 0; i < n; i++) {
          v1.copy(nodes[Math.min(n - 1, i + 1)].p).sub(nodes[Math.max(0, i - 1)].p).normalize(); ax.addScaledVector(v1, -ax.dot(v1));
          if (ax.lengthSq() < 1e-4) ax.set(0, 0, 1); ax.normalize();
          const hw = lerp(1.25, .85, i / (n - 1)), a = (o + i * 2) * 3, pp = nodes[i].p;
          cpos[a] = pp.x - ax.x * hw; cpos[a + 1] = pp.y - ax.y * hw; cpos[a + 2] = pp.z - ax.z * hw; cpos[a + 3] = pp.x + ax.x * hw; cpos[a + 4] = pp.y + ax.y * hw; cpos[a + 5] = pp.z + ax.z * hw;
        }
      };
      tail(scarfA, NA, oA, -2.6, .5, -.55, 1.5, 0); tail(scarfB, NB, oB, -2.5, .35, -1.1, 1.35, 1.9); scarfLive = true;

      // the hunter's weapon goes where the hands are, pointing the way he faces
      if (tkArm) {
        const on = pose === 'arm';
        // Out of the hands it is slung across his back, so he is never seen without it.
        const slung = !on && tkArm.hold !== 'fists' && pose !== 'swim';
        tkArm.group.visible = on || slung;
        if (slung) {
          tkArm.group.position.set(-6.4, -1.5, -2.2).applyQuaternion(B.chest.rq).add(B.chest.rp);
          dir.set(-.15, .62, .77).applyQuaternion(B.chest.rq).normalize();
          tkArm.group.quaternion.setFromUnitVectors(armX, dir);
          tkArm.group.scale.setScalar(.55);
          tkArm.update(dt, { time: s.time, recoil: 0, charge: .4, draw: 0, reload: 0 });
        }
        if (on) {
          const a = s.arm || {};
          toG(dir, Math.cos(a.lift || 0), Math.sin(a.lift || 0), 0).normalize();
          if (tkArm.hold === 'fists') {
            tkArm.group.position.set(0, 0, 0); tkArm.group.quaternion.identity();
            const handAtGrip = (part, hand) => { if (!part) return; part.position.set(0, -DIM.grip, 0).applyQuaternion(hand.rq).add(hand.rp); part.quaternion.setFromUnitVectors(armX, dir); };
            handAtGrip(tkArm.parts.right, B.handR); handAtGrip(tkArm.parts.left, B.handL);
          } else {
            const hand = tkArm.hold === 'bow' ? B.handL : B.handR;
            tkArm.group.position.set(0, -DIM.grip, 0).applyQuaternion(hand.rq).add(hand.rp);
            tkArm.group.quaternion.setFromUnitVectors(armX, dir);
            tkArm.group.scale.setScalar(tkArm.hold === 'bow' ? 1.15 : .95);   // (large in the hand, so it reads from the camera)
          }
          tkArm.update(dt, { time: s.time, recoil: a.recoil || 0, charge: a.charge ?? .6, draw: a.draw || 0, reload: a.reload || 0 });
        }
      }

      // the rod above its grip: a taper that bows toward the pull
      {
        toG(bn, P.bnx, P.bny, P.bnz); bn.multiplyScalar(1 - clamp(P.rst, 0, 1)); bn.addScaledVector(rodX, -bn.dot(rodX)); const amt = bn.length(); if (amt > 1e-4) bn.multiplyScalar(1 / amt);
        const ds = (rodLong - 5.6) * gear / (RN - 1); v1.copy(B.rod.rp).addScaledVector(rodX, 5.6 * gear);
        for (let i = 0; i < RN; i++) { pts[i * 3] = v1.x; pts[i * 3 + 1] = v1.y; pts[i * 3 + 2] = v1.z; const th = amt * Math.pow((i + .5) / (RN - 1), 1.5), c = Math.cos(th), sn = Math.sin(th); v1.addScaledVector(rodX, c * ds).addScaledVector(bn, sn * ds); }
        fillTube(oRod, RN, RS, f => tkRod ? 0 : lerp(.27, .075, f) * gear);
        rodTip.position.set(pts[(RN - 1) * 3], pts[(RN - 1) * 3 + 1], pts[(RN - 1) * 3 + 2]);
        if (tkRod) {
          const sc = rodLong * gear / tkRod.length * (pose === 'fight' ? 1.75 : 1.3);
          tkP.copy(B.rod.rp).addScaledVector(rodX, 3.4 * sc);
          place(tkRod, tkP, rodX, amt > 1e-4 ? bn : tkNone, sc);
          tkRod.update(dt, { time: s.time, bend: clamp(amt * .9, 0, 1.9), strain: s.strain || 0, glow: 1 });
          tkRod.tip.getWorldPosition(tkP); group.worldToLocal(tkP); rodTip.position.copy(tkP);
        }
      }
      // the oar's lanyard to the deck, and the cord the hat hangs on when it leaves his head
      {
        v1.copy(B.oar.rp).addScaledVector(oarX, 15.4 * gear); v2.set(lock[0] + 14.6, .1, lock[2] + 3.4);
        for (let i = 0; i < CN; i++) { const f = i / (CN - 1); pts[i * 3] = lerp(v1.x, v2.x, f) - Math.sin(f * PI) * .5; pts[i * 3 + 1] = lerp(v1.y, v2.y, f); pts[i * 3 + 2] = lerp(v1.z, v2.z, f) + Math.sin(f * PI) * .35; }
        fillTube(oLan, CN, CS, () => .09 * (gear > .5 ? 1 : 0));
        v1.set(0, 1.0, 0).applyQuaternion(B.neck.rq).add(B.neck.rp); v2.copy(B.hat.rp); const slack = clamp(P.hatFree, 0, 1);
        for (let i = 0; i < CN; i++) { const f = i / (CN - 1); pts[i * 3] = lerp(v1.x, v2.x, f); pts[i * 3 + 1] = lerp(v1.y, v2.y, f) - Math.sin(f * PI) * 1.6 * slack * (1 - wet * .7); pts[i * 3 + 2] = lerp(v1.z, v2.z, f); }
        fillTube(oHat, CN, CS, () => .08 * (slack > .02 ? 1 : 0));
      }
      clothGeo.attributes.position.needsUpdate = true; clothGeo.computeVertexNormals();

      // what the game hangs things on
      v1.set(0, -DIM.grip, 0).applyQuaternion(B.handL.rq).add(B.handL.rp); v2.set(0, -DIM.grip, 0).applyQuaternion(B.handR.rq).add(B.handR.rp);
      hold.position.copy(v1).add(v2).multiplyScalar(.5); hold.position.y += .7; hold.quaternion.setFromAxisAngle(Y, Fs);
      first = false;
    }
    function dispose() {
      body.geometry.dispose(); glow.geometry.dispose(); clothGeo.dispose(); bodyMat.dispose(); clothMat.dispose(); glowMat.dispose(); if (atlas) atlas.dispose(); if (lit) lit.dispose(); if (skeleton.dispose) skeleton.dispose();
      if (group.parent) group.parent.remove(group);
    }
    dress(null);
    const api = { group, height: 25.6, hold, rodTip, bladeTip, update, dress, tackle, arms, dispose, info: () => ({ triangles: Math.round(tris), calls: 3, bones: bones.length, pose, look: L }), bones: B };
    update(0, { pose: 'idle', time: 0 });
    return api;
  }
  // His head and hat, photographed for the corner of the screen. One picture per way of being dressed.
  const faces = new Map();
  let studio = null;
  function portrait(T, look) {
    const key = JSON.stringify(look || null);
    if (faces.has(key) || !T) return faces.get(key) || null;
    if (!studio) {
      const renderer = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); renderer.setSize(160, 160, false);
      const scene = new T.Scene(); scene.add(new T.HemisphereLight('#f4fbff', '#4a5a50', 1.5));
      const sun = new T.DirectionalLight('#ffe6bc', 1.7); sun.position.set(3, 3, 1.5); scene.add(sun);
      studio = { renderer, scene, cam: new T.OrthographicCamera(-6, 6, 6, -6, .1, 300) };
    }
    const hero = build(T, {});
    if (look) hero.dress(look);
    for (let i = 0; i < 30; i++) hero.update(.05, { pose: 'idle', time: i * .05, speed: 0, turn: 0, wind: [0, 0], strain: 0, bigness: 0 });
    studio.scene.add(hero.group); hero.group.updateMatrixWorld(true);
    const at = hero.bones.head.getWorldPosition ? hero.bones.head.getWorldPosition(new T.Vector3()) : new T.Vector3(0, 20, 0);
    studio.cam.position.set(at.x + 60, at.y + 16, at.z + 24); studio.cam.lookAt(at.x, at.y + 1.6, at.z);
    studio.renderer.render(studio.scene, studio.cam);
    faces.set(key, studio.renderer.domElement.toDataURL());
    studio.scene.remove(hero.group); hero.dispose();
    return faces.get(key);
  }
  globalThis.HushHero = { build, portrait, poses: Object.keys(POSES), defaults: DEFAULT };
})();
