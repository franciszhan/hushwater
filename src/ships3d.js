// Hushwater: pirate ships and sea forts. Real vessels, not the player's hull recoloured.
// HushShips.build(T, kind, seed, opts) -> { group, length, update(dt, s), dispose() }   kind: 'raider' | 'corsair' | 'flagship' | 'fort'
//   Model space: Y up, bow toward +X, waterline at y = 0, sizes in game units (the player's boat is about 40 long).
//   s = { time, speed, turn, hp 0..1, firing 0..1, sinking 0..1, alert, wind: [x, z] (world; turned by group.rotation.y) }, all optional.
//   opts.material(m): solid materials are passed through it (the hull paint and the cloth); glowing ones never are.
//   opts.crew = { name, colors: [main, trim, sail], emblem: skull gull anchor eel sun hand crab key eye thorn, pattern: plain stripes halves
//   quarter border chevron }: the ship wears the crew's colours and flies its flag; without it the ship picks its own from the seed.
//   HushShips.flag(crew, width = 96, height = 64) -> PNG data URL of that flag for the interface, or null where there is no canvas.
//   Extras beyond the contract: s.side (-1 port, 1 starboard) makes only that broadside fire; opts.plain skips the painted
//   canvas (cloth keeps vertex colours, as it does under Node); the returned object also has info() for counting.
//   The ship rocks, heels, lists and sinks inside its own group, so the caller only sets group.position and rotation.y.
// A ship is five meshes whatever its size: everything rigid, everything that moves (oars, guns, lanterns, crew: one
// buffer, each vertex tied to a part whose matrix is set every frame), everything that glows, the glowing things that
// move, and all the cloth (sails, pennants, banners: a grid blown about on the CPU, painted from one canvas).
(() => {
  'use strict';
  const TAU = Math.PI * 2, PI = Math.PI;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const ease = t => t * t * (3 - 2 * t);
  const step = (a, b, v) => ease(clamp((v - a) / (b - a), 0, 1));
  const fract = v => v - Math.floor(v);
  const rng = seed => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const pick = (r, list) => list[Math.min(list.length - 1, Math.floor(r() * list.length))];

  // The pirates' paintbox. A ship takes three or four of these and one accent of its own.
  const P = {
    tar: '#2b2422', pitch: '#1b1a1d', hull: '#3d2d27', wood: '#7b583a', deck: '#a07d53', pale: '#c2a070', iron: '#2a2c32', steel: '#565a66',
    bone: '#eadfc4', blood: '#b3301e', wine: '#6e1c1a', gold: '#d9a53a', rope: '#bfa06a', skin: '#c98f68', straw: '#dcc88c', canvas: '#dccba4',
    soot: '#3a3940', teal: '#2f7f7a', verdigris: '#5fa58f', lamp: '#ffc864', ember: '#ff8a2e', coal: '#ff5a22', stone: '#8d8a84', moss: '#5f7a4a',
  };
  const EMBLEMS = ['eye', 'moon', 'claw', 'noose'];

  // ---- painted cloth -------------------------------------------------------------------------------------------
  // Four devices of the pirates' own: a lidded beast eye, a hooked moon, three claw strokes, a noose over the tide.
  function emblem(g, kind, cx, cy, r, ink, accent) {
    g.save(); g.translate(cx, cy); g.lineCap = 'round'; g.lineJoin = 'round'; g.fillStyle = ink; g.strokeStyle = ink;
    if (kind === 'eye') {
      g.beginPath(); g.moveTo(-r * 1.08, r * .1); g.quadraticCurveTo(-r * .1, -r * 1.02, r * 1.08, -r * .16); g.quadraticCurveTo(r * .1, r * .9, -r * 1.08, r * .1); g.fill();
      g.fillStyle = accent; g.beginPath(); g.arc(0, -r * .04, r * .44, 0, TAU); g.fill();
      g.fillStyle = ink; g.beginPath(); g.ellipse(0, -r * .04, r * .1, r * .4, 0, 0, TAU); g.fill();
      for (let k = -1; k <= 1; k++) {                                       // three lashes like flames
        const x = k * r * .5, y = -r * (.52 - Math.abs(k) * .1 + k * .06);
        g.beginPath(); g.moveTo(x - r * .14, y); g.quadraticCurveTo(x - r * .02, y - r * .3, x + r * .2 + k * r * .1, y - r * .62); g.quadraticCurveTo(x + r * .2, y - r * .2, x + r * .16, y + r * .04); g.fill();
      }
      g.lineWidth = r * .13; g.beginPath(); g.moveTo(-r * .2, r * .62); g.lineTo(-r * .3, r * 1.08); g.moveTo(r * .22, r * .56); g.lineTo(r * .26, r * .86); g.stroke();
    } else if (kind === 'moon') {
      const R = r * .92, t0 = .62, d = R * .46, ex = R * Math.cos(t0), ey = R * Math.sin(t0), rho = Math.hypot(ex - d, ey), f0 = Math.atan2(ey, ex - d);
      g.beginPath();
      for (let k = 0; k <= 24; k++) { const a = t0 + (TAU - 2 * t0) * k / 24; g.lineTo(R * Math.cos(a), R * Math.sin(a)); }
      for (let k = 0; k <= 24; k++) { const a = (TAU - f0) - (TAU - 2 * f0) * k / 24; g.lineTo(d + rho * Math.cos(a), rho * Math.sin(a)); }
      g.closePath(); g.fill();
      g.lineWidth = r * .12; g.beginPath(); g.moveTo(ex, ey); g.lineTo(ex + r * .04, ey + r * .2); g.stroke();
      g.strokeStyle = accent; g.lineWidth = r * .13; g.beginPath(); g.moveTo(ex + r * .04, -ey * .2); g.lineTo(ex + r * .04, r * .5); g.arc(ex - r * .16, r * .5, r * .2, 0, PI * .9); g.stroke();
      g.fillStyle = accent; g.beginPath(); g.arc(ex + r * .04, -ey * .32, r * .12, 0, TAU); g.fill();
    } else if (kind === 'claw') {
      for (let k = -1; k <= 1; k++) {
        const x = k * r * .56, top = -r * (.95 - Math.abs(k) * .16), bot = r * (.92 - Math.abs(k) * .12);
        g.beginPath(); g.moveTo(x - r * .34, top); g.quadraticCurveTo(x + r * .3, top + r * .5, x + r * .26, bot); g.quadraticCurveTo(x - r * .12, top + r * .7, x - r * .34, top); g.fill();
      }
      g.fillStyle = accent; for (let k = -1; k <= 1; k++) { g.beginPath(); g.arc(k * r * .56 + r * .3, r * (1.06 - Math.abs(k) * .12), r * .1, 0, TAU); g.fill(); }
    } else {
      g.lineWidth = r * .15; g.beginPath(); g.moveTo(0, -r * 1.15); g.lineTo(0, -r * .3); g.stroke();
      g.lineWidth = r * .1; for (let k = 0; k < 3; k++) { g.beginPath(); g.moveTo(-r * .2, -r * (.7 - k * .14)); g.lineTo(r * .2, -r * (.66 - k * .14)); g.stroke(); }
      g.lineWidth = r * .17; g.beginPath(); g.ellipse(0, r * .16, r * .4, r * .52, 0, 0, TAU); g.stroke();
      g.strokeStyle = accent; g.lineWidth = r * .12;
      for (let k = 0; k < 2; k++) { const y = r * (.9 + k * .26), w = r * (1 - k * .25); g.beginPath(); g.moveTo(-w, y); g.quadraticCurveTo(-w * .5, y - r * .2, 0, y); g.quadraticCurveTo(w * .5, y + r * .2, w, y); g.stroke(); }
    }
    g.restore();
  }
  // ---- crews -----------------------------------------------------------------------------------------------------
  // opts.crew = { name, colors: [main, trim, sail], emblem, pattern }. A crewed ship wears those colours and flies that flag.
  const SIGILS = ['skull', 'gull', 'anchor', 'eel', 'sun', 'hand', 'crab', 'key', 'eye', 'thorn'];
  const PATTERNS = ['plain', 'stripes', 'halves', 'quarter', 'border', 'chevron'];
  const hexOf = v => { const m = typeof v === 'string' && /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(v.trim()); return m ? '#' + (m[1].length === 3 ? m[1].replace(/./g, c => c + c) : m[1]).toLowerCase() : null; };
  const rgbOf = hex => [parseInt(hex.slice(1, 3), 16) / 255, parseInt(hex.slice(3, 5), 16) / 255, parseInt(hex.slice(5, 7), 16) / 255];
  const lightness = hex => { const c = rgbOf(hex); return c[0] * .299 + c[1] * .587 + c[2] * .114; };
  const apart = (a, b) => { const x = rgbOf(a), y = rgbOf(b); return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]); };
  function crewOf(crew) {
    if (!crew || typeof crew !== 'object') return null;
    const c = Array.isArray(crew.colors) ? crew.colors : [], main = hexOf(c[0]) || P.blood, light = lightness(main) > .5;
    const trim = hexOf(c[1]) || (light ? P.pitch : P.bone), sail = hexOf(c[2]) || P.canvas, sailLight = lightness(sail) > .5;
    return { name: String(crew.name || crew.short || ''), main, trim, sail, sailLight, emblem: SIGILS.includes(crew.emblem) ? crew.emblem : 'skull', pattern: PATTERNS.includes(crew.pattern) ? crew.pattern : 'plain',
      ink: light ? P.pitch : P.bone,                                          // the ink that reads on the main colour
      sailInk: sailLight ? '#231a18' : P.bone,                                // and on the sail
      band: apart(main, sail) > .3 ? main : trim };                           // what to paint on a sail so that it shows
  }
  // The ten crew emblems: one bold shape each, cut on a pad of its own (so holes show whatever cloth lies under) and stamped on.
  let pad = null;
  function sigil(g, kind, cx, cy, r, ink) {
    if (typeof document === 'undefined' || !document.createElement) return;
    const m = g.getTransform ? g.getTransform() : null, k = m ? Math.sqrt(Math.abs(m.a * m.d - m.b * m.c)) || 1 : 1, N = clamp(Math.ceil(r * k * 2.6) + 2, 24, 640);
    if (!pad) pad = document.createElement('canvas');
    pad.width = pad.height = N;
    const c = pad.getContext('2d');
    c.setTransform(N / 2.6, 0, 0, N / 2.6, N / 2, N / 2); c.fillStyle = c.strokeStyle = ink; c.lineCap = c.lineJoin = 'round';
    const cut = on => { c.globalCompositeOperation = on ? 'destination-out' : 'source-over'; };
    const disc = (x, y, rx, ry = rx, turn = 0) => { c.beginPath(); c.ellipse(x, y, rx, ry, turn, 0, TAU); c.fill(); };
    const poly = pts => { c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.closePath(); c.fill(); };
    const line = (w, ...pts) => { c.lineWidth = w; c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.stroke(); };
    if (kind === 'skull') {
      disc(0, -.2, .7, .64); poly([[-.44, .1], [.44, .1], [.38, .84], [-.38, .84]]);
      cut(true); for (const s of [-1, 1]) disc(s * .29, -.16, .2, .23, s * .25); poly([[0, .1], [.12, .36], [-.12, .36]]);
      for (const x of [-.19, 0, .19]) line(.07, [x, .6], [x, .9]);
      cut(false);
    } else if (kind === 'gull') {
      for (const s of [-1, 1]) {
        c.beginPath(); c.moveTo(0, .02); c.bezierCurveTo(s * .2, -.6, s * .66, -.78, s * 1.1, -.16);
        c.quadraticCurveTo(s * .72, -.42, s * .44, -.2); c.quadraticCurveTo(s * .24, .02, s * .14, .4); c.lineTo(0, .4); c.closePath(); c.fill();
      }
      disc(0, .2, .18, .36); poly([[-.15, .46], [.15, .46], [.27, .84], [0, .68], [-.27, .84]]); disc(0, -.14, .17);
    } else if (kind === 'anchor') {
      c.lineWidth = .13; c.beginPath(); c.arc(0, -.8, .17, 0, TAU); c.stroke();
      line(.21, [0, -.62], [0, .8]); line(.19, [-.44, -.4], [.44, -.4]);
      c.lineWidth = .21; c.beginPath(); c.arc(0, .1, .7, PI * .07, PI * .93); c.stroke();
      for (const s of [-1, 1]) poly([[s * 1.02, .42], [s * .74, -.14], [s * .42, .36]]);
    } else if (kind === 'eel') {
      const at = t => t < .5 ? [.42 * Math.cos(-.5 - t * 2 * 4.21), -.4 + .42 * Math.sin(-.5 - t * 2 * 4.21)] : [.42 * Math.cos(-PI / 2 + (t - .5) * 2 * 4.3), .44 + .42 * Math.sin(-PI / 2 + (t - .5) * 2 * 4.3)];
      for (let i = 0; i <= 90; i++) { const t = i / 90, p = at(t); disc(p[0], p[1], lerp(.235, .05, Math.pow(t, 1.3))); }
      const h = at(0); disc(h[0] + .1, h[1] + .17, .33, .22, 1.07);
      cut(true); disc(h[0] + .03, h[1] + .22, .065); poly([[h[0] + .29, h[1] + .48], [h[0] + .4, h[1] + .26], [h[0] + .13, h[1] + .14]]); cut(false);
    } else if (kind === 'sun') {
      disc(0, 0, .47);
      for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + PI / 8; poly([[Math.cos(a - .2) * .6, Math.sin(a - .2) * .6], [Math.cos(a) * 1.04, Math.sin(a) * 1.04], [Math.cos(a + .2) * .6, Math.sin(a + .2) * .6]]); }
    } else if (kind === 'hand') {
      c.beginPath(); c.moveTo(-.42, .08); c.lineTo(.42, .08); c.lineTo(.38, .58); c.quadraticCurveTo(.3, .95, 0, .95); c.quadraticCurveTo(-.3, .95, -.38, .58); c.closePath(); c.fill();
      [[-.31, -.5, -.56], [-.1, -.17, -.9], [.11, .17, -.92], [.31, .5, -.66]].forEach(([x0, x1, y]) => line(.18, [x0, .2], [x1, y]));
      line(.2, [.34, .56], [.86, .1]);
    } else if (kind === 'crab') {
      disc(0, .22, .54, .36);
      for (const s of [-1, 1]) {
        line(.15, [s * .4, .06], [s * .8, -.16], [s * .7, -.44]); disc(s * .64, -.62, .3, .27);
        for (let i = 0; i < 3; i++) line(.1, [s * .4, .26 + i * .08], [s * .8, .14 + i * .22], [s * 1.02, .4 + i * .24]);
        line(.08, [s * .16, -.08], [s * .2, -.3]); disc(s * .2, -.34, .09);
      }
      cut(true); for (const s of [-1, 1]) poly([[s * .62, -.56], [s * .3, -1.02], [s * .6, -1.06]]); cut(false);
    } else if (kind === 'key') {
      c.rotate(PI / 4);
      c.lineWidth = .23; c.beginPath(); c.arc(0, -.6, .3, 0, TAU); c.stroke();
      line(.24, [0, -.28], [0, .9]); poly([[0, .4], [.48, .4], [.48, .62], [0, .62]]); poly([[0, .74], [.38, .74], [.38, 1.02], [0, 1.02]]);
    } else if (kind === 'eye') {
      c.beginPath(); c.moveTo(-1.04, .1); c.quadraticCurveTo(0, -.92, 1.04, .1); c.quadraticCurveTo(0, 1.12, -1.04, .1); c.fill();
      cut(true); disc(0, .1, .37); cut(false); disc(0, .1, .2);
      line(.11, [0, -.56], [0, -.92]); for (const s of [-1, 1]) line(.11, [s * .44, -.44], [s * .64, -.76]);
    } else {
      const at = t => { const u = 1 - t; return [u * u * u * -.84 + 3 * u * u * t * -.1 + 3 * u * t * t * -.1 + t * t * t * .8, u * u * u * .86 + 3 * u * u * t * .5 + 3 * u * t * t * -.4 + t * t * t * -.84]; };
      c.lineWidth = .23; c.beginPath(); for (let i = 0; i <= 24; i++) { const p = at(i / 24); i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]); } c.stroke();
      [.14, .32, .5, .68, .86].forEach((t, i) => {
        const p = at(t), q = at(t + .02), l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, tx = (q[0] - p[0]) / l, ty = (q[1] - p[1]) / l, s = i % 2 ? 1 : -1, nx = -ty * s, ny = tx * s;
        poly([[p[0] - tx * .2, p[1] - ty * .2], [p[0] + tx * .17, p[1] + ty * .17], [p[0] + nx * .6 + tx * .22, p[1] + ny * .6 + ty * .22]]);
      });
    }
    g.drawImage(pad, cx - r * 1.3, cy - r * 1.3, r * 2.6, r * 2.6);
  }
  // A crew's flag: the pattern in its two colours, the emblem on the main colour, a little wear. The hoist is on the left.
  function paintFlag(g, w, h, C, r, o = {}) {
    let ex = .5, er = .36;
    const round = k => { g.fillStyle = C.main; g.beginPath(); g.arc(w * .5, h * .5, h * k, 0, TAU); g.fill(); };
    g.fillStyle = C.main; g.fillRect(0, 0, w, h); g.fillStyle = C.trim;
    if (C.pattern === 'stripes') { for (const k of [1, 3]) g.fillRect(0, Math.round(k * h / 5), w, Math.round(h / 5)); round(.4); er = .31; }
    else if (C.pattern === 'halves') { g.fillRect(w * .5, 0, w * .5, h); ex = .25; er = .29; }
    else if (C.pattern === 'quarter') { g.fillRect(w * .5, 0, w * .5, h * .5); g.fillRect(0, h * .5, w * .5, h * .5); round(.41); er = .31; }
    else if (C.pattern === 'border') { const b = h * .15; g.fillRect(0, 0, w, b); g.fillRect(0, h - b, w, b); g.fillRect(0, 0, b, h); g.fillRect(w - b, 0, b, h); er = .27; }
    else if (C.pattern === 'chevron') { g.beginPath(); g.moveTo(0, 0); g.lineTo(w * .46, h * .5); g.lineTo(0, h); g.fill(); ex = .68; er = .3; }
    for (let k = 0; k < 10; k++) {
      g.strokeStyle = r() < .5 ? 'rgba(0,0,0,.06)' : 'rgba(255,240,210,.07)'; g.lineWidth = h * (.03 + r() * .08);
      const x = r() * w, y = r() * h; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - .3) * w * .4, y + (r() - .5) * h * .2); g.stroke();
    }
    sigil(g, C.emblem, w * ex, h * .5, h * er, C.ink);
    g.fillStyle = 'rgba(234,223,196,.5)'; g.fillRect(0, 0, Math.max(1, w * .022), h);
    g.strokeStyle = 'rgba(0,0,0,.28)'; g.lineWidth = Math.max(1, h * .03); g.strokeRect(g.lineWidth / 2, g.lineWidth / 2, w - g.lineWidth, h - g.lineWidth);
    const rag = o.rag || 0;
    if (rag > 0) {                                                          // the fly frays
      g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000';
      for (let y = 0; y < h;) { const bh = h * (.05 + r() * .09), bw = w * rag * (.15 + r() * r()); g.beginPath(); g.moveTo(w, y); g.lineTo(w - bw, y + bh * .5); g.lineTo(w, y + bh); g.fill(); y += bh; }
      g.globalCompositeOperation = 'source-over';
    }
  }
  // The same flag for cloth that has no painted sheet (Node, opts.plain): its colours by place.
  const flagTone = C => (u, v) => C.pattern === 'stripes' ? (Math.floor(v * 5) % 2 ? C.trim : C.main) : C.pattern === 'halves' ? (u > .5 ? C.trim : C.main) : C.pattern === 'quarter' ? ((u > .5) !== (v > .5) ? C.trim : C.main)
    : C.pattern === 'border' ? (u < .1 || u > .9 || v < .15 || v > .85 ? C.trim : C.main) : C.pattern === 'chevron' ? (u < .46 * (1 - Math.abs(v - .5) * 2) ? C.trim : C.main) : C.main;
  // HushShips.flag(crew, width, height): the flat flag as a PNG data URL for name cards, or null where nothing can be drawn.
  const flags = new Map();
  function flag(crew, width = 96, height = 64) {
    const C = crewOf(crew);
    if (!C || typeof document === 'undefined' || typeof document.createElement !== 'function') return null;
    const w = clamp(Math.round(width) || 96, 8, 1024), h = clamp(Math.round(height) || 64, 8, 1024), key = [C.main, C.trim, C.emblem, C.pattern, w, h].join('|');
    if (flags.has(key)) return flags.get(key);
    let url = null;
    try {
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      const g = c.getContext('2d'); if (!g) return null;
      let n = 7; for (const ch of key) n = (n * 31 + ch.charCodeAt(0)) | 0;
      paintFlag(g, w, h, C, rng(n), { rag: .07 }); url = c.toDataURL('image/png');
    } catch (err) { url = null; }
    if (flags.size > 400) flags.clear();
    flags.set(key, url); return url;
  }

  // Sailcloth: panels, brush streaks, sewn patches, battens, a device, a frayed foot.
  function paintCloth(g, w, h, r, o) {
    g.fillStyle = o.base; g.fillRect(0, 0, w, h);
    const panels = o.panels || 5;
    for (let k = 0; k < panels; k++) { g.fillStyle = k % 2 ? 'rgba(0,0,0,.07)' : 'rgba(255,255,255,.05)'; g.fillRect(k * w / panels, 0, w / panels, h); }
    for (let k = 0; k < 26; k++) {
      g.strokeStyle = r() < .5 ? 'rgba(0,0,0,.07)' : 'rgba(255,240,210,.08)'; g.lineWidth = 3 + r() * 9;
      const x = r() * w, y = r() * h; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - .5) * w * .3, y + (r() - .2) * h * .3); g.stroke();
    }
    if (o.band) { g.fillStyle = o.band; g.fillRect(0, h * (o.bandAt ?? .62), w, h * (o.bandW ?? .14)); }
    for (const patch of o.patches || []) {
      const pw = w * (.1 + r() * .14), ph = h * (.08 + r() * .12), x = w * (.08 + r() * .7), y = h * (.08 + r() * .7);
      g.save(); g.translate(x, y); g.rotate((r() - .5) * .5); g.fillStyle = patch; g.fillRect(-pw / 2, -ph / 2, pw, ph);
      g.strokeStyle = 'rgba(20,14,10,.75)'; g.lineWidth = 2; g.setLineDash([5, 5]); g.strokeRect(-pw / 2 + 3, -ph / 2 + 3, pw - 6, ph - 6); g.restore();
    }
    if (o.emblem) emblem(g, o.emblem, w * (o.ex ?? .5), h * (o.ey ?? .46), Math.min(w, h) * (o.er ?? .28), o.ink, o.accent);
    if (o.sigil) sigil(g, o.sigil, w * (o.ex ?? .5), h * (o.ey ?? .46), Math.min(w, h) * (o.er ?? .28), o.ink);
    if (o.ribs) {
      g.fillStyle = o.rib || 'rgba(20,14,12,.85)';
      for (let k = 0; k <= o.ribs; k++) g.fillRect(0, clamp(k * h / o.ribs - h * .011, 0, h - h * .022), w, h * .022);
      g.fillRect(0, 0, w * .016, h); g.fillRect(w * .984, 0, w * .016, h);
    }
    g.strokeStyle = 'rgba(0,0,0,.3)'; g.lineWidth = 5; g.strokeRect(2, 2, w - 4, h - 4);
    // Fraying: bites out of the free edges, and a few holes.
    g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000';
    const rag = o.rag || 0;
    for (let x = 0; x < w && rag > 0;) { const bw = w * (.03 + r() * .06), bh = h * rag * (.2 + r() * r()); g.beginPath(); g.moveTo(x, h); g.lineTo(x + bw * .5, h - bh); g.lineTo(x + bw, h); g.fill(); x += bw; }
    for (let k = 0; k < (o.holes || 0); k++) { g.beginPath(); g.ellipse(w * (.1 + r() * .8), h * (.25 + r() * .7), w * (.012 + r() * .03), h * (.015 + r() * .04), r() * 3, 0, TAU); g.fill(); }
    if (o.fork) { g.beginPath(); g.moveTo(w, h * .5 - h * o.fork * .0); g.lineTo(w * (1 - o.fork), h * .5); g.lineTo(w, h * .5); g.fill(); g.beginPath(); g.moveTo(w, h * .08); g.lineTo(w * (1 - o.fork), h * .5); g.lineTo(w, h * .92); g.fill(); }
    g.globalCompositeOperation = 'source-over';
  }

  // ---- the workshop: bags of cut pieces, parts that move, cloth, smoke, fire ------------------------------------------
  function workshop(T, seed, opts, sheetSize) {
    const rnd = rng(seed * 7919 + 17), jit = rng(seed * 104729 + 3);
    const group = new T.Group(), rock = new T.Group(); group.add(rock);
    const made = [];
    const hexes = new Map(), c0 = new T.Color(), c1 = new T.Color();
    const rgb = hex => { let c = hexes.get(hex); if (!c) { c0.set(hex); c = [c0.r, c0.g, c0.b]; hexes.set(hex, c); } return c; };
    const mix = (a, b, t) => '#' + c0.set(a).lerp(c1.set(b), t).getHexString();
    const q = new T.Quaternion(), eu = new T.Euler(), va = new T.Vector3(), vb = new T.Vector3(), vc = new T.Vector3(), mm = new T.Matrix4(), UP = new T.Vector3(0, 1, 0);

    // A part is a pivot. Vertices tied to it are carried by its matrix; a part may hang from another.
    const parts = [];
    const part = parent => {
      const p = { id: parts.length, parent: parent || null, m: new T.Matrix4(), w: new T.Matrix4(),
        pose(x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) { this.m.compose(va.set(x, y, z), q.setFromEuler(eu.set(rx, ry, rz, 'YXZ')), vb.set(sx, sy, sz)); return this; } };
      parts.push(p); return p;
    };
    const root = part();

    // A bag gathers cut pieces into one mesh, each face a touch lighter or darker than the next.
    function bag(dynamic) {
      const pos = [], col = [], pid = [];
      const push = (p, c, k) => { pos.push(p.x, p.y, p.z); col.push(c[0] * k, c[1] * k, c[2] * k); if (dynamic) pid.push(b.part.id); };
      const b = {
        part: root, base: null, jitter: .08, dynamic,
        put(g, color, M) {
          const src = g.index ? g.toNonIndexed() : g, p = src.attributes.position, flip = M.determinant() < 0;
          const fn = typeof color === 'function' ? color : null, c = fn ? null : rgb(color);
          const world = b.base ? new T.Matrix4().multiplyMatrices(b.base, M) : M;
          for (let i = 0; i + 2 < p.count; i += 3) {
            const k = 1 + (jit() - .5) * 2 * b.jitter;
            for (let j = 0; j < 3; j++) {
              va.fromBufferAttribute(p, i + (flip ? 2 - j : j)).applyMatrix4(world);
              push(va, fn ? rgb(fn(va.x, va.y, va.z)) : c, k);
            }
          }
          return b;
        },
        geo(g, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
          return b.put(g, color, new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(eu.set(rx, ry, rz)), new T.Vector3(sx, sy, sz)));
        },
        box(w, h, d, color, x, y, z, rx, ry, rz) { return b.geo(new T.BoxGeometry(w, h, d), color, x, y, z, rx, ry, rz); },
        cyl(r0, r1, h, n, color, x, y, z, rx, ry, rz) { return b.geo(new T.CylinderGeometry(r0, r1, h, n, 1), color, x, y, z, rx, ry, rz); },
        cone(r, h, n, color, x, y, z, rx, ry, rz) { return b.geo(new T.ConeGeometry(r, h, n, 1), color, x, y, z, rx, ry, rz); },
        orb(r, color, x, y, z, sx = 1, sy = sx, sz = sx, detail = 0) { return b.geo(new T.IcosahedronGeometry(r, detail), color, x, y, z, 0, 0, 0, sx, sy, sz); },
        // A tapered spar from a to b.
        rod(a, e, r, color, n = 5, r2 = r) {
          vb.set(e[0] - a[0], e[1] - a[1], e[2] - a[2]); const len = vb.length(); if (len < 1e-4) return b;
          const M = new T.Matrix4().compose(new T.Vector3((a[0] + e[0]) / 2, (a[1] + e[1]) / 2, (a[2] + e[2]) / 2), new T.Quaternion().setFromUnitVectors(UP, vb.divideScalar(len)), new T.Vector3(1, 1, 1));
          return b.put(new T.CylinderGeometry(r2, r, len, n, 1), color, M);
        },
        line(points, r, color, n = 4) { for (let i = 0; i + 1 < points.length; i++) b.rod(points[i], points[i + 1], r, color, n); return b; },
        // A flat shape cut from a board: points in x,y, thickness along z, centred.
        plate(points, depth, color, x, y, z, rx, ry, rz, sx, sy, sz) {
          const shape = new T.Shape(points.map(p => new T.Vector2(p[0], p[1])));
          const g = new T.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 1 }); g.translate(0, 0, -depth / 2);
          return b.geo(g, color, x, y, z, rx, ry, rz, sx, sy, sz);
        },
        tri(a, e, c, color) { const k = 1 + (jit() - .5) * 2 * b.jitter, cc = rgb(color); for (const p of [a, e, c]) { va.set(p[0], p[1], p[2] || 0); if (b.base) va.applyMatrix4(b.base); push(va, cc, k); } return b; },
        quad(a, e, c, d, color) { return b.tri(a, e, c, color).tri(a, c, d, color); },
        // Rings of points joined into a skin; colour by ring and by segment.
        skin(rings, color, closed = true) {
          for (let i = 0; i + 1 < rings.length; i++) {
            const A = rings[i], B = rings[i + 1], n = A.length;
            for (let j = 0; j < (closed ? n : n - 1); j++) b.quad(A[j], B[j], B[(j + 1) % n], A[(j + 1) % n], typeof color === 'function' ? color(i, j) : color);
          }
          return b;
        },
        fan(ring, color, centre) {
          const c = centre || ring.reduce((s, p) => [s[0] + p[0] / ring.length, s[1] + p[1] / ring.length, s[2] + p[2] / ring.length], [0, 0, 0]);
          for (let j = 0; j < ring.length; j++) b.tri(c, ring[j], ring[(j + 1) % ring.length], color);
          return b;
        },
        // A limb swept along a path that lies in the x,y plane: radius and colour change along it.
        sweep(path, radius, n, color, flat = 1) {
          const rings = path.map((p, i) => {
            const a = path[Math.max(0, i - 1)], e = path[Math.min(path.length - 1, i + 1)], l = Math.hypot(e[0] - a[0], e[1] - a[1]) || 1;
            const nx = -(e[1] - a[1]) / l, ny = (e[0] - a[0]) / l, r = typeof radius === 'function' ? radius(i / (path.length - 1)) : radius, ring = [];
            for (let k = 0; k < n; k++) { const t = k / n * TAU + PI / n; ring.push([p[0] + nx * Math.cos(t) * r, p[1] + ny * Math.cos(t) * r, (p[2] || 0) + Math.sin(t) * r * flat]); }
            return ring;
          });
          b.skin(rings, typeof color === 'function' ? i => color(i / (path.length - 1)) : color);
          b.fan(rings[0], typeof color === 'function' ? color(0) : color); b.fan(rings[rings.length - 1], typeof color === 'function' ? color(1) : color);
          return b;
        },
        // Everything added inside is placed by this transform.
        within(x, y, z, rx, ry, rz, s, fn) {
          const keep = b.base, M = new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz, 'YXZ')), Array.isArray(s) ? new T.Vector3(...s) : new T.Vector3(s, s, s));
          b.base = keep ? new T.Matrix4().multiplyMatrices(keep, M) : M; fn(); b.base = keep; return b;
        },
        on(p, fn) { const keep = b.part; b.part = p; if (fn) { fn(); b.part = keep; } return b; },
        finish(material) {
          if (!pos.length) return null;
          const g = new T.BufferGeometry();
          g.setAttribute('position', new T.BufferAttribute(new Float32Array(pos), 3));
          g.setAttribute('color', new T.BufferAttribute(new Float32Array(col), 3));
          if (dynamic) { b.rest = new Float32Array(pos); b.pid = new Uint16Array(pid); b.attr = g.attributes.position; b.attr.setUsage(T.DynamicDrawUsage); b.pump(); }
          g.computeVertexNormals(); g.computeBoundingSphere();
          if (dynamic) g.boundingSphere.radius = g.boundingSphere.radius * 1.5 + 30;
          made.push(g);
          const mesh = new T.Mesh(g, material); mesh.castShadow = true; mesh.receiveShadow = true; rock.add(mesh); b.object = mesh;
          return mesh;
        },
        pump() {
          const rest = b.rest, id = b.pid, out = b.attr.array;
          for (let i = 0, n = id.length; i < n; i++) {
            const e = parts[id[i]].w.elements, k = i * 3, x = rest[k], y = rest[k + 1], z = rest[k + 2];
            out[k] = e[0] * x + e[4] * y + e[8] * z + e[12]; out[k + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; out[k + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
          }
          b.attr.needsUpdate = true;
        },
        triangles: () => pos.length / 9,
      };
      return b;
    }
    const S = bag(false), D = bag(true), G = bag(true);
    G.jitter = .03;
    const on = (p, fn) => { const a = D.part, e = G.part; D.part = G.part = p; fn(); D.part = a; G.part = e; };
    // Place a whole assembly: everything the three bags add inside is carried by this transform.
    const at = (x, y, z, rx, ry, rz, s, fn) => S.within(x, y, z, rx, ry, rz, s, () => D.within(x, y, z, rx, ry, rz, s, () => G.within(x, y, z, rx, ry, rz, s, fn)));

    // One painted sheet for all the cloth of a ship. Without a canvas (Node) the cloth keeps flat vertex colours.
    const canPaint = !opts.plain && typeof document !== 'undefined' && typeof document.createElement === 'function';
    let sheet = null;
    const paint = (w, h, draw) => {
      if (!canPaint) return null;
      if (!sheet) { const c = document.createElement('canvas'); c.width = c.height = sheetSize; sheet = { c, g: c.getContext('2d'), x: 6, y: 6, row: 0 }; sheet.g.fillStyle = '#fff'; sheet.g.fillRect(0, 0, 4, 4); }
      if (sheet.x + w + 2 > sheetSize) { sheet.x = 6; sheet.y += sheet.row + 4; sheet.row = 0; }
      if (sheet.y + h + 2 > sheetSize || w + 8 > sheetSize) return null;
      const g = sheet.g, x = sheet.x, y = sheet.y;
      g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y); draw(g, w, h); g.restore();
      sheet.x += w + 4; sheet.row = Math.max(sheet.row, h);
      return { u0: (x + 1) / sheetSize, u1: (x + w - 1) / sheetSize, v0: 1 - (y + 1) / sheetSize, v1: 1 - (y + h - 1) / sheetSize };
    };

    // Cloth: a grid whose nodes are placed afresh each frame by the piece's own rule, then carried by its part.
    const cloths = [];
    const cloth = o => {
      const nu = o.nu, nv = o.tri ? o.nu : o.nv, piece = { wear: 0, damage: 0, ...o, nu, nv, nodes: new Float32Array((nu + 1) * (nv + 1) * 3), tris: [], tear: [], uv: [], col: [] };
      const noise = []; for (let k = 0; k < 36; k++) noise.push(rnd());
      const field = (u, v) => { const x = u * 4.999, y = v * 4.999, i = Math.floor(x), j = Math.floor(y), fx = ease(x - i), fy = ease(y - j), at = (a, e) => noise[e * 6 + a]; return lerp(lerp(at(i, j), at(i + 1, j), fx), lerp(at(i, j + 1), at(i + 1, j + 1), fx), fy); };
      const fray = o.fray || ((u, v) => v * v);
      const add = (a, e, c) => {
        let u = 0, v = 0;
        for (const [i, j] of [a, e, c]) { piece.tris.push(j * (nu + 1) + i); u += i / nu / 3; v += j / nv / 3; piece.uv.push(i / nu, j / nv); }
        piece.tear.push(clamp(.16 + .84 * field(u, v) - .4 * fray(u, v), .03, 1));
        piece.col.push(u, v);
      };
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
        if (o.tri) { if (i + j + 1 <= nu) add([i, j], [i + 1, j], [i, j + 1]); if (i + j + 2 <= nu) add([i + 1, j], [i + 1, j + 1], [i, j + 1]); }
        else { add([i, j], [i + 1, j], [i, j + 1]); add([i + 1, j], [i + 1, j + 1], [i, j + 1]); }
      }
      cloths.push(piece); return piece;
    };
    let clothMesh = null, clothAttr = null;
    const env = { time: 0, dt: 0, wx: 1, wz: 0, gust: .6, ax: -1, az: 0, blow: .6, speed: 0, turn: 0, hp: 1, firing: 0, sinking: 0, alert: false, row: 0, heel: 0, open: 0, fall: 0 };
    const node = [0, 0, 0];
    function blowCloth() {
      if (!clothAttr) return;
      const out = clothAttr.array; let k = 0;
      for (const c of cloths) {
        const e = c.part.w.elements, N = c.nodes, nu = c.nu, nv = c.nv;
        for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
          if (c.tri && i + j > nu) continue;
          c.at(i / nu, j / nv, node, env, c);
          const x = node[0], y = node[1], z = node[2], n = (j * (nu + 1) + i) * 3;
          N[n] = e[0] * x + e[4] * y + e[8] * z + e[12]; N[n + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; N[n + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
        }
        const tris = c.tris, tear = c.tear, harm = c.hidden ? 2 : c.damage;
        for (let t = 0; t < tear.length; t++) {
          const gone = harm > tear[t], a = tris[t * 3] * 3;
          for (let j = 0; j < 3; j++) { const n = gone ? a : tris[t * 3 + j] * 3; out[k++] = N[n]; out[k++] = N[n + 1]; out[k++] = N[n + 2]; }
        }
      }
      clothAttr.needsUpdate = true;
    }

    // ---- shared carpentry ----------------------------------------------------------------------------------------
    // A hull lofted from stern (t = 0) to bow (t = 1): bottom, wale band, upper strake, cap rail, bulwark and deck in one skin.
    function hull(b, o) {
      const n = o.n || 14, L = o.L, C = o.cols, rings = [];
      const X = (t, y) => (t - .5) * L + (o.rakeBow || 0) * Math.max(0, y + 1) * step(o.rakeFrom ?? .6, 1, t) - (o.rakeStern || 0) * Math.max(0, y + 1) * step(o.rakeAft ?? .3, 0, t);
      const half = t => {
        const hb = o.beam(t), kd = o.keel(t), dk = o.deck(t), rl = o.rail(t), fl = o.flare ? o.flare(t) : 1, wy = o.wale ? o.wale(t) : dk * .45 + .6, ww = o.waleW || 1.6;
        const th = Math.min(o.th || 1, hb * .45), hu = hb * lerp(1, fl, .35), ht = hb * fl, lip = Math.min(.5, hb * .2) * (o.lip ?? 1);
        return [[0, -kd], [hb * .5, -kd * .86], [hb * .9, -kd * .3], [hb, wy], [hb + lip, wy + .25], [hu + lip, wy + ww], [hu, wy + ww + .25], [ht, rl], [ht - th, rl], [ht - th, dk], [0, dk]];
      };
      const tones = [C.bottom, C.bottom, C.lower, C.wale, C.wale, C.wale, C.upper, C.cap, C.inner, C.deck];
      for (let i = 0; i <= n; i++) { const t = lerp(i / n, .5 - .5 * Math.cos(PI * i / n), o.bunch ?? .45); rings.push({ t, pts: half(t) }); }
      for (const side of [1, -1]) {
        const R = rings.map(r => r.pts.map(([z, y]) => [X(r.t, y), y, z * side]));
        b.skin(R, (i, j) => typeof tones[j] === 'function' ? tones[j]((rings[i].t + rings[i + 1].t) / 2) : tones[j], false);
      }
      for (const end of [0, n]) {
        const r = rings[end]; if (r.pts[3][0] < .6) continue;
        const outline = [...r.pts.slice(0, 8).map(([z, y]) => [X(r.t, y), y, z]), ...r.pts.slice(1, 8).reverse().map(([z, y]) => [X(r.t, y), y, -z])];
        b.fan(outline, C.transom || C.upper);
      }
      const at = x => { const t = clamp(x / L + .5, 0, 1); return { t, half: o.beam(t) * (o.flare ? o.flare(t) : 1), deck: o.deck(t), rail: o.rail(t), wale: o.wale ? o.wale(t) : o.deck(t) * .45 + .6 }; };
      return { at, X };
    }
    // A pirate, cut as a silhouette: coat, sash, head, something on the head, two arms reaching for `hands`.
    function figure(b, x, y, z, face, o = {}) {
      const coat = o.coat || P.soot, s = 1.2 * (o.size || 1);
      b.within(x, y, z, 0, face, 0, s, () => {
        if (!o.seated) b.box(2.4, 3.2, 2.4, P.pitch, 0, 1.6, 0);
        const y0 = o.seated ? -.4 : 3;
        b.cyl(1.45, 2.3, 4.6, 5, coat, 0, y0 + 2.3, 0); b.box(3.5, 1, 2.9, o.sash || P.blood, 0, y0 + .9, 0);
        b.orb(1.5, o.skin || P.skin, 0, y0 + 5.7, 0);
        const hat = o.hat || 'band';
        if (hat === 'straw') b.cone(3.3, 1.6, 6, P.straw, 0, y0 + 7.2, 0);
        else if (hat === 'band') b.orb(1.62, o.sash || P.blood, 0, y0 + 6.15, 0, 1, .62, 1);
        else if (hat === 'hood') b.cone(2, 3, 5, coat, -.2, y0 + 6.9, 0);
        else if (hat === 'horns') { b.orb(1.66, P.iron, 0, y0 + 6.1, 0, 1, .7, 1); for (const k of [-1, 1]) b.rod([0, y0 + 6.6, k * 1.2], [.6, y0 + 8.6, k * 2.6], .5, P.bone, 4, .1); }
        else if (hat === 'tricorn') { b.cyl(2.9, 2.9, .5, 3, P.pitch, 0, y0 + 7, 0, 0, PI); b.cyl(1.3, 1.5, 1, 5, P.pitch, 0, y0 + 7.5, 0); b.rod([0, y0 + 7.6, 0], [-1.6, y0 + 9.6, .6], .35, P.blood, 4, .1); }
        const hands = o.hands || [[.8, y0 + .6, 2.3], [.8, y0 + .6, -2.3]];
        for (const k of [0, 1]) b.rod([0, y0 + 4.1, k ? -1.7 : 1.7], hands[k], .7, coat, 4, .55);
        if (o.hold) o.hold(y0);
      });
    }
    const barrel = (b, x, y, z, r = 2, h = 4.4, tone = P.wood) => { b.cyl(r * .86, r * .86, h, 7, tone, x, y + h / 2, z); b.cyl(r, r, h * .46, 7, mix(tone, '#000000', .12), x, y + h / 2, z); b.cyl(r * 1.04, r * 1.04, .5, 7, P.iron, x, y + h * .28, z); b.cyl(r * 1.04, r * 1.04, .5, 7, P.iron, x, y + h * .72, z); };
    const crate = (b, x, y, z, s = 3.4, turn = 0, tone = P.pale) => { b.box(s, s * .8, s, tone, x, y + s * .4, z, 0, turn); b.box(s * 1.06, .6, s * 1.06, mix(tone, '#000000', .3), x, y + s * .4, z, 0, turn); };
    // A gun lying along +x from its trunnion: barrel, muzzle ring, breech, and a truck carriage if asked.
    const gun = (b, len, bore, carriage = true, tone = P.iron) => {
      b.cyl(bore * .78, bore, len, 7, tone, len * .32, 0, 0, 0, 0, -PI / 2); b.cyl(bore * 1.02, bore * 1.02, bore * .7, 7, P.steel, len * .8, 0, 0, 0, 0, -PI / 2);
      b.cyl(bore * 1.12, bore * 1.12, bore * .6, 7, P.steel, -len * .1, 0, 0, 0, 0, -PI / 2); b.orb(bore * .7, tone, -len * .22, 0, 0);
      if (carriage) { b.box(len * .62, bore * 1.1, bore * 2.6, P.wood, len * .08, -bore * 1.15, 0); for (const sx of [-.14, .3]) for (const sz of [-1, 1]) b.cyl(bore * .7, bore * .7, .7, 6, P.pitch, len * sx, -bore * 1.5, sz * bore * 1.5, PI / 2); }
    };
    // A lamp hanging under its pivot: chain, cap, glass, foot.
    const lamp = (p, s, tone = P.lamp, chain = 1, core = '#fff3c4') => on(p, () => {
      D.rod([0, 0, 0], [0, -chain * s, 0], .22 * s, P.iron, 4); D.cone(1.15 * s, .9 * s, 6, P.iron, 0, -(chain + .35) * s, 0);
      G.cyl(.92 * s, .72 * s, 1.7 * s, 6, tone, 0, -(chain + 1.65) * s, 0); G.cyl(.5 * s, .5 * s, 1.9 * s, 5, core, 0, -(chain + 1.65) * s, 0);
      D.cyl(.8 * s, .5 * s, .4 * s, 6, P.iron, 0, -(chain + 2.7) * s, 0);
      for (let k = 0; k < 3; k++) { const a = k / 3 * TAU; D.rod([Math.cos(a) * .98 * s, -(chain + .8) * s, Math.sin(a) * .98 * s], [Math.cos(a) * .78 * s, -(chain + 2.5) * s, Math.sin(a) * .78 * s], .12 * s, P.iron, 3); }
    });
    const sag = (a, e, drop, n = 6) => { const pts = []; for (let i = 0; i <= n; i++) { const t = i / n; pts.push([lerp(a[0], e[0], t), lerp(a[1], e[1], t) - Math.sin(t * PI) * drop, lerp(a[2], e[2], t)]); } return pts; };
    // A lit window: a glowing pane behind a dark frame and cross bar. `nx, nz` is the way it faces.
    const pane = (x, y, z, w, h, nx, nz, tone = P.lamp, frame = P.pitch) => {
      const ry = Math.atan2(-nz, nx);
      G.box(.5, h, w, tone, x + nx * .22, y, z + nz * .22, 0, ry); S.box(.7, h + .9, .5, frame, x + nx * .4, y, z + nz * .4, 0, ry); S.box(.7, .5, w + .9, frame, x + nx * .4, y, z + nz * .4, 0, ry);
      S.box(.8, .7, w + 1.4, frame, x + nx * .3, y + h / 2 + .3, z + nz * .3, 0, ry); S.box(.8, .7, w + 1.4, frame, x + nx * .3, y - h / 2 - .3, z + nz * .3, 0, ry);
    };
    // A hipped roof with a low skirt and upturned corners: rings of four corners and four mid points, tiles in bands.
    const roof = (b, x, y, z, w, d, h, over, tone, ridge, curl = 1.5, yaw = 0) => b.within(x, y, z, 0, yaw, 0, 1, () => {
      const ring = (hw, hd, yy, lift) => [[hw, yy + lift, hd], [0, yy, hd], [-hw, yy + lift, hd], [-hw, yy, 0], [-hw, yy + lift, -hd], [0, yy, -hd], [hw, yy + lift, -hd], [hw, yy, 0]];
      const W = w / 2 + over, Dp = d / 2 + over, rings = [ring(W, Dp, 0, curl), ring(W * .72, Dp * .7, h * .28, curl * .2), ring(W * .46, Dp * .34, h * .72, 0), ring(W * .4, .4, h, 0)];
      b.skin(rings, i => i === 1 ? mix(tone, '#ffffff', .08) : i === 2 ? mix(tone, '#000000', .1) : tone);
      b.fan(rings[0].slice().reverse(), mix(tone, '#000000', .45), [0, .2, 0]);
      b.box(W * .86, 1.2, 1.4, ridge, 0, h + .3, 0);
      for (const k of [-1, 1]) for (const j of [-1, 1]) b.rod([k * W * .42, h + .2, 0], [k * W, curl + .5, j * Dp], .55, ridge, 4, .4);
      for (const k of [-1, 1]) b.cone(1, 2.2, 4, ridge, k * W * .43, h + 1.6, 0);
    });

    // ---- smoke, fire, gun flashes ------------------------------------------------------------------------------------
    const smokes = [], fires = [], flashes = [];
    // A plume of faceted puffs that starts when the hull is hurt below `level`.
    const smoke = (x, y, z, size, level, n = 5) => {
      const puffs = [];
      for (let i = 0; i < n; i++) { const p = part().pose(0, 0, 0, 0, 0, 0, 0); const tone = mix('#3b3a40', '#77757a', rnd()); D.on(p, () => D.orb(1, (px, py) => py > .35 ? mix(tone, '#ffffff', .22) : py > -.3 ? tone : mix(tone, '#000000', .3), 0, 0, 0, 1, .8 + rnd() * .3, 1, 1)); puffs.push(p); }
      smokes.push({ x, y, z, size, level, puffs, phase: rnd(), amount: 0 });
    };
    // Flames: `when(env)` gives 0..1 (a brazier always burns; a wound burns below a hull level).
    const fire = (x, y, z, size, when, parent) => {
      const tongues = [];
      for (let i = 0; i < 3; i++) {
        const p = part(parent).pose(0, 0, 0, 0, 0, 0, 0);
        G.on(p, () => { G.cone(1, 2.4, 5, (px, py) => py > 1.4 ? '#ffd65a' : '#ff5412', 0, 1.2, 0); G.cone(.5, 1.5, 4, '#ffe9a0', 0, .8, 0); });
        tongues.push(p);
      }
      fires.push({ x, y, z, size, when, tongues, amount: 0, phase: rnd() * 9 });
    };
    // A muzzle: a spiked flash that leaps out along (dx, dy, dz) and a ball of gun smoke that follows it.
    const flash = (x, y, z, dx, dy, dz, size, parent, gain = 1, side = 0) => {
      const f = part(parent).pose(0, 0, 0, 0, 0, 0, 0), s = part(parent).pose(0, 0, 0, 0, 0, 0, 0);
      const yaw = Math.atan2(-dz, dx), pitch = Math.asin(clamp(dy, -1, 1));
      G.on(f, () => { G.cone(.8, 3.4, 5, (px) => px > 1.6 ? '#ffd45a' : '#fff6cf', 1.7, 0, 0, 0, 0, -PI / 2); for (let k = 0; k < 5; k++) { const a = k / 5 * TAU; G.rod([.2, 0, 0], [1.1, Math.cos(a) * 1.5, Math.sin(a) * 1.5], .42, '#ffb23a', 3, .05); } G.orb(.7, '#ffffff', .3, 0, 0); });
      D.on(s, () => D.orb(1, (px, py) => py > .2 ? '#e6e0d2' : '#b3ac9f', 0, 0, 0, 1, .85, 1, 1));
      flashes.push({ x, y, z, dx, dy, dz, size, f, s, yaw, pitch, gain, side });
    };
    function effects() {
      const t = env.time;
      for (const s of smokes) {
        s.amount += ((env.hp < s.level ? 1 : 0) - s.amount) * Math.min(1, env.dt * 2 + (env.dt ? 0 : 1));
        const n = s.puffs.length;
        for (let i = 0; i < n; i++) {
          const a = fract(t * .2 + i / n + s.phase), k = s.size * (.55 + a * 1.9) * Math.pow(Math.sin(PI * Math.min(1, a * 1.08)), .5) * s.amount;
          s.puffs[i].pose(s.x + env.ax * a * a * s.size * 7 + Math.sin(i * 2.3 + t) * s.size * .25, s.y + a * s.size * 8.5, s.z + env.az * a * a * s.size * 7 + Math.cos(i * 1.7 + t * .8) * s.size * .25, a * 2 + i, a * 3 + i * 2, 0, k);
        }
      }
      for (const f of fires) {
        f.amount += (clamp(f.when(env), 0, 1.6) - f.amount) * Math.min(1, env.dt * 3 + (env.dt ? 0 : 1));
        f.tongues.forEach((p, i) => {
          const fl = .72 + .28 * Math.sin(t * (9 + i * 2.7) + f.phase + i * 2.1) + .12 * Math.sin(t * 23 + i), a = i / 3 * TAU + t * .7;
          p.pose(f.x + Math.cos(a) * f.size * .38 * (i ? 1 : 0), f.y, f.z + Math.sin(a) * f.size * .38 * (i ? 1 : 0), env.az * .25 * fl, t * (1 + i), -env.ax * .25 * fl, f.size * f.amount * (i ? .62 : 1), f.size * f.amount * fl * (i ? .8 : 1.25), f.size * f.amount * (i ? .62 : 1));
        });
      }
      for (const f of flashes) {
        const k = env.side && f.side && env.side !== f.side ? 0 : clamp(env.firing * f.gain, 0, 1), lit = Math.pow(k, 1.2) * f.size * 1.3, out = (.4 + (1 - k) * 2.6) * f.size, puff = k > .001 && k < .999 ? Math.pow(Math.sin(PI * Math.min(1, (1 - k) * 1.04)), .7) * f.size * 1.05 : 0;
        f.f.pose(f.x, f.y, f.z, 0, f.yaw, f.pitch, lit, lit * (.8 + .3 * Math.sin(t * 61)), lit * (.8 + .3 * Math.cos(t * 53)));
        f.s.pose(f.x + f.dx * (f.size + out), f.y + f.dy * (f.size + out) + (1 - k) * f.size, f.z + f.dz * (f.size + out), t, t * .7, 0, puff);
      }
    }

    // ---- finishing and the frame loop ------------------------------------------------------------------------------
    let solidMat = null, glowMat = null, clothMat = null, texture = null, tick = null, clock = 0, life = 1, depth = 30, ready = false;
    const smooth = { heel: 0, open: 0, fall: 0, torn: 0, speed: 0, turn: 0, flare: 0 };
    function finish(spec) {
      tick = spec.tick; life = spec.life ?? 1; depth = spec.depth || 30;
      const through = m => { made.push(m); const r = opts.material ? opts.material(m) : null; if (r && r !== m) made.push(r); return r || m; };
      solidMat = through(new T.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: T.DoubleSide }));
      glowMat = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }); made.push(glowMat);
      update(0, {}, true);
      S.finish(solidMat); D.finish(solidMat);
      const glow = G.finish(glowMat); if (glow) { glow.castShadow = false; glow.receiveShadow = false; }
      if (cloths.length) {
        if (sheet) { texture = new T.CanvasTexture(sheet.c); texture.colorSpace = T.SRGBColorSpace; texture.generateMipmaps = false; texture.minFilter = T.LinearFilter; texture.magFilter = T.LinearFilter; made.push(texture); }
        const pos = [], uv = [], col = [];
        for (const c of cloths) {
          const r = c.rect;
          for (let t = 0; t < c.tear.length; t++) {
            const tone = r ? [1, 1, 1] : rgb(c.tone ? c.tone(c.col[t * 2], c.col[t * 2 + 1]) : P.canvas), k = 1 + (jit() - .5) * (r ? .06 : .14);
            for (let j = 0; j < 3; j++) { const u = c.uv[(t * 3 + j) * 2], v = c.uv[(t * 3 + j) * 2 + 1]; pos.push(0, 0, 0); col.push(tone[0] * k, tone[1] * k, tone[2] * k); uv.push(r ? lerp(r.u0, r.u1, u) : 1.5 / sheetSize, r ? lerp(r.v0, r.v1, v) : 1 - 1.5 / sheetSize); }
          }
        }
        const g = new T.BufferGeometry();
        clothAttr = new T.BufferAttribute(new Float32Array(pos), 3); clothAttr.setUsage(T.DynamicDrawUsage);
        g.setAttribute('position', clothAttr); g.setAttribute('color', new T.BufferAttribute(new Float32Array(col), 3)); g.setAttribute('uv', new T.BufferAttribute(new Float32Array(uv), 2));
        blowCloth(); g.computeVertexNormals(); g.computeBoundingSphere(); g.boundingSphere.radius = g.boundingSphere.radius * 1.4 + 20; made.push(g);
        clothMat = through(new T.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: T.DoubleSide, map: texture, alphaTest: texture ? .5 : 0 }));
        clothMesh = new T.Mesh(g, clothMat); clothMesh.castShadow = true; clothMesh.receiveShadow = true; rock.add(clothMesh);
      }
      ready = true;
    }
    function update(dt, s, first) {
      s = s || {}; dt = clamp(dt || 0, 0, .1);
      clock = s.time ?? clock + dt;
      const e = env, t = clock, snap = first || !ready, k = r => snap ? 1 : 1 - Math.exp(-dt * r);
      e.time = t; e.dt = dt; e.speed = s.speed || 0; e.turn = s.turn || 0; e.hp = s.hp ?? 1; e.firing = clamp(s.firing || 0, 0, 1); e.sinking = clamp(s.sinking || 0, 0, 1); e.alert = !!s.alert; e.side = s.side > 0 ? 1 : s.side < 0 ? -1 : 0;
      // The wind, turned into the ship's own frame; then the wind the flags feel, which is that less the ship's way.
      const heading = group.rotation.y, c = Math.cos(heading), sn = Math.sin(heading);
      let wx = .62, wz = .3;
      if (s.wind) { wx = s.wind[0] * c - s.wind[1] * sn; wz = s.wind[0] * sn + s.wind[1] * c; }
      const wl = Math.hypot(wx, wz) || 1; e.gust = clamp(wl, .15, 1) * (.86 + .14 * Math.sin(t * .6)); e.wx = wx / wl; e.wz = wz / wl;
      let ax = e.wx * e.gust * 46 - e.speed * .7 * life, az = e.wz * e.gust * 46; const al = Math.hypot(ax, az) || 1;
      e.blow = clamp(al / 46, .12, 1.3); e.ax = ax / al; e.az = az / al;
      smooth.heel += (clamp(-e.turn * .32, -.2, .2) - smooth.heel) * k(2.5);
      smooth.open += ((e.alert || e.firing > .02 ? 1 : 0) - smooth.open) * k(3);
      smooth.fall += ((e.hp < .33 ? 1 : 0) - smooth.fall) * k(1.6);
      smooth.speed += (e.speed - smooth.speed) * k(3); smooth.turn += (e.turn - smooth.turn) * k(3);
      e.heel = smooth.heel; e.open = smooth.open; e.fall = snap ? smooth.fall : 1 - Math.pow(1 - smooth.fall, 2) * (1 + .0 * t);
      e.row += dt * (smooth.speed > 3 ? 2.2 + Math.min(4.2, smooth.speed * .05) : .0);
      e.torn = e.hp < .33 ? .43 : e.hp < .66 ? .3 : 0;
      for (const cl of cloths) cl.damage = Math.max(cl.wear, cl.fixed ? 0 : e.torn);
      // The hull rides: a slow roll and pitch, a heel into the turn; sinking lists it and takes the stern down first.
      const sink = e.sinking, list = ease(Math.min(1, sink * 1.5));
      rock.rotation.set(life * (Math.sin(t * .9 + seed) * .035 + e.heel) + list * .5 * (seed % 2 ? 1 : -1) * (life ? 1 : .2), 0, life * (Math.sin(t * .7 + seed * 1.7) * .018 + Math.min(.04, smooth.speed * .0004)) + list * .3 * (life ? 1 : -.25));
      rock.position.y = -Math.pow(sink, 1.5) * depth + life * Math.sin(t * 1.1 + seed) * .35;
      if (tick) tick(e, t);
      effects();
      for (const p of parts) { if (p.parent) p.w.multiplyMatrices(p.parent.w, p.m); else p.w.copy(p.m); }
      if (ready) { D.pump(); G.pump(); blowCloth(); }
      if (glowMat) glowMat.color.setScalar((e.alert ? .9 : .84) + .1 * Math.sin(t * (e.alert ? 7 : 2.3) + seed) + .06 * Math.sin(t * 13.7));
    }
    function dispose() { for (const m of made) m.dispose && m.dispose(); made.length = 0; if (group.parent) group.parent.remove(group); }
    return { T, rnd, group, rock, S, D, G, on, at, part, root, parts, paint, cloth, cloths, env, hull, figure, barrel, crate, gun, lamp, sag, pane, roof, smoke, fire, flash, finish, update, dispose, mix, rgb, canPaint, crew: crewOf(opts.crew) };
  }

  // ---- sails and flags: rules that place a cloth node -------------------------------------------------------------
  // A triangle of sail hung from a slanted yard: corners A (peak), B (tack, along the yard), C (clew).
  const lateen = (A, B, C, belly) => (u, v, o, e) => {
    const wa = 1 - u - v, side = clamp((e.wz * 2.4), -1, 1) || 1, t = e.time;
    const b = belly * (.5 + .5 * e.gust) * (20 * wa * u * v + 2.4 * u * v + 1.2 * wa * v) * side + Math.sin(t * 3.1 + u * 5 + v * 7) * belly * .07 * (v + u) + Math.sin(t * 7.3 + v * 11) * belly * .05 * v * v;
    o[0] = A[0] * wa + B[0] * u + C[0] * v; o[1] = A[1] * wa + B[1] * u + C[1] * v + Math.abs(b) * -.08; o[2] = A[2] * wa + B[2] * u + C[2] * v + b + side * (v * 10 + u * 2.5);
  };
  // A battened junk sail in the plane of its yard: u runs from luff to leech, v from the yard down; the battens fan.
  const junk = (W, H, o2 = {}) => {
    const ribs = o2.ribs || 6, pivot = o2.pivot ?? .3, fan = o2.fan ?? .34, belly = o2.belly ?? W * .16, round = o2.round ?? .14, cant = o2.cant ?? .3;
    return (u, v, o, e) => {
      const t = e.time, w = W * (1 - round + round * Math.sin(PI * Math.pow(v, .8)) + (o2.foot || 0) * v), side = e.wz >= 0 ? 1 : -1;
      const scallop = .55 + .45 * Math.abs(Math.sin(PI * v * ribs)), lift = Math.sin(PI * clamp(u * 1.1, 0, 1));
      const b = belly * (.45 + .55 * e.gust) * (lift * .8 + u * u * .5) * scallop * side + Math.sin(t * 2.6 + v * 9 + u * 3) * belly * .08 * u + Math.sin(t * 6.1 + v * 17) * belly * .04 * u * u;
      o[0] = (pivot - u) * w; o[1] = -v * H + u * w * Math.tan(fan * (1 - v)); o[2] = b + (o2.z || 0) + side * v * H * cant * (.6 + .4 * u);
    };
  };
  // A pennant that streams down the wind from its hoist, limp when there is none.
  const pennant = (x, y, z, L, W, o2 = {}) => (u, v, o, e) => {
    const t = e.time, blow = clamp(e.blow, 0, 1), droop = (1 - blow) * .8, wave = Math.sin(u * (o2.waves || 7) - t * (5 + blow * 5) + (o2.phase || 0)) * u * W * (.3 + blow * .35);
    const run = L * u * (1 - droop * .5), taper = 1 - (o2.taper ?? .5) * u;
    o[0] = x + e.ax * run - e.az * wave; o[1] = y - (v - .5) * W * taper - u * u * L * droop * .7 + Math.sin(u * 5 - t * 6.3) * u * W * .14 - v * 0; o[2] = z + e.az * run + e.ax * wave;
  };
  // A banner hung from a rail: it sways, and the wind pushes its foot.
  const banner = (x, y, z, dx, dz, W, H, o2 = {}) => (u, v, o, e) => {
    const t = e.time, nx = -dz, nz = dx, sway = Math.sin(t * 1.7 + u * 2.2 + v * 3 + (o2.phase || 0)) * v * W * .16 + (e.ax * nx + e.az * nz) * v * v * H * .22 * e.blow;
    o[0] = x + dx * (u - .5) * W + nx * sway; o[1] = y - v * H; o[2] = z + dz * (u - .5) * W + nz * sway;
  };

  const BUILD = {};

  // Draw on a triangle of cloth in its own plane: units are the sail's, origin at corner A, y down.
  function inPlane(g, w, h, A, B, C) {
    const bx = B[0] - A[0], by = B[1] - A[1], cx = C[0] - A[0], cy = C[1] - A[1], det = bx * cy - cx * by;
    g.transform(w * cy / det, h * -by / det, w * cx / det, -h * bx / det, 0, 0);
  }

  // ---- the raider: an outrigger longboat with a boar on its prow ---------------------------------------------------
  BUILD.raider = (K, r) => {
    const { S, D, G, T, part, on, mix } = K;
    const crew = K.crew, ownAccent = pick(r, [P.blood, '#c9952c', P.teal, '#8a3a6a']), ownSail = pick(r, [P.canvas, '#a8452c', '#4a4852', '#c59a3a']);
    const accent = crew ? crew.main : ownAccent, sailBase = crew ? crew.sail : ownSail, second = crew ? crew.trim : P.bone;
    const light = crew ? crew.sailLight : sailBase === P.canvas || sailBase === '#c59a3a', ink = light ? '#231a18' : P.bone, iris = crew ? ink : light ? P.blood : (sailBase === '#a8452c' ? '#f0b83a' : P.coal);
    const L = 46;
    const H = K.hull(S, { L, n: 14,
      beam: t => .35 + 6.2 * Math.pow(Math.sin(PI * Math.pow(t, .84)), .6), keel: t => .4 + 2.4 * Math.pow(Math.sin(PI * t), .5),
      deck: t => 2.3 + 6 * Math.pow(Math.abs(2 * t - 1), 3), rail: t => 5.6 + 6.4 * Math.pow(Math.abs(2 * t - 1), 3), flare: () => 1.06, th: .9, waleW: 1.5,
      rakeBow: .5, rakeStern: .42, cols: { bottom: '#4a2f28', lower: P.tar, wale: accent, upper: P.hull, cap: P.pale, inner: P.wood, deck: P.deck } });
    const deckAt = x => H.at(x).deck, railAt = x => H.at(x).rail, halfAt = x => H.at(x).half;
    // Thwarts, a keel board, a painted eye and a row of teeth at the bow.
    const seats = [-15, -6, 8, 16];
    for (const x of seats) S.box(2.6, .9, halfAt(x) * 1.9, P.pale, x, 4.7, 0);
    S.box(36, .7, 2.4, P.wood, 0, 2.7, 0);
    for (const k of [-1, 1]) {
      S.cyl(2.1, 2.1, .5, 8, P.bone, 19.8, 7.4, k * 4.1, PI / 2, 0, .34 * k); S.cyl(1, 1, .7, 6, P.pitch, 20.3, 7.4, k * 4.1, PI / 2, 0, .34 * k);
    }
    // The ram: an iron-shod beak at the waterline, and above it a boar's head with tusks, ears and a mane of spikes.
    S.sweep([[21, 2.6], [25.5, 6], [27.5, 10.5], [28, 13.5]], t => 2.5 - t * .5, 5, P.hull, .75);
    S.geo(new T.ConeGeometry(2.4, 11, 4, 1), P.iron, 28.5, 1.4, 0, PI / 4, 0, -PI / 2, 1, 1, .8); S.box(3, 3.4, 3, P.steel, 23.2, 1.5, 0);
    K.at(28, 15, 0, 0, 0, -.28, 1.12, () => {
      S.cyl(2.1, 3.5, 7.4, 6, accent, 1.8, 0, 0, 0, 0, -PI / 2); S.cyl(2.3, 2.1, 1.5, 6, P.bone, 6.1, 0, 0, 0, 0, -PI / 2);        // skull, snout
      for (const k of [-1, 1]) {
        S.box(.5, .9, .7, P.pitch, 6.9, .3, k * .8);
        S.sweep([[3.2, -2.4, k * 2.3], [5.6, -1.2, k * 3.3], [6.8, 2, k * 4.3], [6, 6, k * 5]], t => 1.25 - t * 1.05, 4, P.bone);        // tusks
        S.cone(1.3, 3.2, 4, accent, -1, 3.5, k * 2.6, k * .45, 0, .3); G.orb(.95, P.coal, 2.3, 1.7, k * 2.75);
      }
      S.box(6, 1.4, 5, P.pitch, 2.2, -2.7, 0, 0, 0, .06); S.box(2.2, 1.3, 6.6, P.pitch, .9, 2.5, 0);                                   // jaw, brow
    });
    [[26.4, 15.6], [25.2, 13], [24.4, 10.4], [23.2, 8.2]].forEach(([x, y], i) => S.cone(1.1, 3.6 - i * .4, 4, P.pitch, x - 1.3, y + 1, 0, 0, 0, 1));
    // The stern post curls over like a scorpion's tail and carries the lamp.
    S.sweep([[-21, 3], [-25.5, 7], [-28, 13], [-27.5, 19], [-24, 22.6], [-20.6, 21.4]], t => 1.9 - t * 1.1, 5, t => t > .78 ? accent : P.hull, .8);
    const lantern = part(); K.lamp(lantern, 1.9, P.lamp, .6);
    // Three shields on the starboard side.
    [-11, 1.5, 13].forEach((x, i) => {
      const y = railAt(x) - 2.3, z = halfAt(x) + .7, tone = [accent, second, P.pitch][i % 3];
      S.cyl(2.8, 2.8, .7, 8, tone, x, y, z, PI / 2); S.cyl(3.1, 3.1, .5, 8, P.iron, x, y, z - .2, PI / 2); S.orb(1, P.steel, x, y, z + .5, 1, 1, .6);
      S.box(.8, 5.2, .3, i % 3 === 1 ? accent : second, x, y, z + .42, 0, 0, .6);
    });
    // The outrigger on the port side: a float, two booms, a slung deck heaped with a net and loot.
    S.sweep([[-13.5, 1.6, -16.5], [-10, .6, -16.5], [0, .3, -16.5], [10, .6, -16.5], [14, 1.6, -16.5], [16.5, 3.6, -16.5]], t => 1 + 1.2 * Math.sin(PI * Math.min(1, t * 1.15)), 6, t => t < .14 || t > .84 ? accent : P.hull);
    for (const x of [-8, 8]) { S.line([[x, 6, -5.2], [x, 8.2, -10], [x, 6.4, -14], [x, 1.6, -16.5]], .85, P.wood, 5); S.cyl(1.3, 1.3, 1.6, 5, P.rope, x, 2.1, -16.4); }
    S.box(18.5, .7, 6.6, P.pale, 0, 7.6, -10.4); for (const z of [-12.4, -10.4, -8.4]) S.box(18.7, .3, .4, P.wood, 0, 8, z);
    S.orb(3.4, '#39544f', -3.4, 8.4, -10.4, 1, .5, .9, 1); for (let k = 0; k < 5; k++) S.orb(.85, k % 2 ? accent : P.bone, -3.4 + Math.cos(k * 1.9) * 2.6, 9.4 + (k % 2) * .5, -10.4 + Math.sin(k * 1.9) * 2.2);
    K.barrel(S, 4.6, 7.9, -10.6, 1.9, 4); if (r() < .7) K.crate(S, 8, 7.9, -9.4, 2.6, .3); else K.barrel(S, 7.8, 7.9, -11.6, 1.5, 3.2, P.pale);
    // Clutter in the hull: barrels aft, a coil, a brazier that never goes out.
    K.barrel(S, -18.5, deckAt(-18.5), -2.6, 1.6, 3.6); if (r() < .6) K.barrel(S, 12, 2.7, -3.2, 1.6, 3.4, P.pale); else K.crate(S, 12, 2.7, -3, 2.8, .4);
    S.geo(new T.TorusGeometry(1.5, .55, 4, 7), P.rope, 13, 3.1, 3, PI / 2);
    for (let k = 0; k < 3; k++) { const a = k / 3 * TAU + .4; S.rod([-9.5 + Math.cos(a) * 2, 2.7, Math.sin(a) * 2], [-9.5, 5.4, 0], .35, P.iron, 3); }
    S.cyl(2.3, 1.3, 1.5, 6, P.iron, -9.5, 6, 0); G.cyl(1.9, 1.9, .5, 6, P.coal, -9.5, 6.7, 0);
    K.fire(-9.5, 6.8, 0, 1.7, e => .8 + (e.alert ? .55 : 0));
    // Mast: the foot is fixed, the top with its yard, sail and pennant is a part that can come down.
    S.rod([3, 2.6, 0], [2.4, 17, 0], 1.5, P.wood, 6, 1.35); S.cyl(1.9, 1.9, 1.2, 6, P.iron, 2.45, 15.6, 0);
    const mastTop = part(), sailP = part(mastTop), rig = part(mastTop);
    const A = [-23.4, 39, 0], B = [21.6, -6.5, 0], C = [-25.4, -7, 0];
    D.on(mastTop, () => { D.rod([0, 0, 0], [-1.4, 28.5, 0], 1.35, P.wood, 6, .8); D.orb(1.3, accent, -1.4, 29.2, 0); });
    D.on(sailP, () => {
      D.rod([B[0] + 2.2, B[1] - 2, 1.3], [A[0] - 2.4, A[1] + 2.2, 1.3], 1.05, P.pale, 5, .75);
      for (const f of [.2, .5, .8]) D.cyl(1.25, 1.25, 1.6, 5, P.pitch, lerp(B[0], A[0], f), lerp(B[1], A[1], f), 1.3, 0, 0, Math.atan2(A[0] - B[0], -(A[1] - B[1])) + PI);
      D.rod([C[0], C[1], 0], [-22.5, -12.5, 0], .4, P.rope, 4);
    });
    D.on(rig, () => {
      D.rod([-1.4, 28, 0], [24.4, -2.4, 0], .42, P.rope, 4); D.rod([-1.4, 28, 0], [-29.6, 2.4, 0], .42, P.rope, 4);
      D.rod([-1, 20, 0], [.6, -11.2, 6.6], .42, P.rope, 4); for (const x of [8, -8]) D.rod([-1.2, 25, 0], [x - 2.4, -10.6, -14], .42, P.rope, 4);
    });
    const bx = B[0] - A[0], by = A[1] - B[1], cx = C[0] - A[0], cy = A[1] - C[1];
    const sailRect = K.paint(330, 330, (g, w, h) => {
      g.fillStyle = sailBase; g.fillRect(0, 0, w, h); inPlane(g, w, h, A, B, C);
      for (let k = -2; k < 10; k++) { g.fillStyle = k % 2 ? 'rgba(0,0,0,.09)' : 'rgba(255,255,255,.07)'; g.fillRect(k * 6 - 8, -4, 6, 58); }
      for (let k = 0; k < 16; k++) { const u = r() * .8, v = r() * (1 - u), x = bx * u + cx * v, y = by * u + cy * v; g.strokeStyle = r() < .5 ? 'rgba(0,0,0,.08)' : 'rgba(255,240,210,.09)'; g.lineWidth = 1 + r() * 2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + r() * 4 - 2, y + 3 + r() * 9); g.stroke(); }
      g.fillStyle = crew ? crew.band : accent; g.beginPath(); g.moveTo(bx, by); g.lineTo(cx, cy); g.lineTo(cx + 1.2, cy - 6.5); g.lineTo(bx - 7, by - 6); g.fill();       // a painted foot band
      if (crew) { g.fillStyle = crew.band === crew.trim ? crew.main : crew.trim; g.beginPath(); g.moveTo(bx - 7, by - 6); g.lineTo(cx + 1.2, cy - 6.5); g.lineTo(cx + 1.5, cy - 8.6); g.lineTo(bx - 9.2, by - 8); g.fill(); }
      const tints = [mix(sailBase, '#000000', .28), mix(sailBase, '#ffffff', .3), accent, '#6a6252', P.soot];
      for (let k = 0; k < 5; k++) {
        const u = .08 + r() * .7, v = .06 + r() * (.8 - u), x = bx * u + cx * v, y = by * u + cy * v, pw = 4 + r() * 5, ph = 3.5 + r() * 4.5;
        if (Math.hypot(x - 13, y - 28) < 14) continue;
        g.save(); g.translate(x, y); g.rotate((r() - .5) * .7); g.fillStyle = tints[k % tints.length]; g.fillRect(-pw / 2, -ph / 2, pw, ph);
        g.strokeStyle = 'rgba(20,14,10,.8)'; g.lineWidth = .35; g.setLineDash([.9, .8]); g.strokeRect(-pw / 2 + .5, -ph / 2 + .5, pw - 1, ph - 1); g.restore();
      }
      if (crew) sigil(g, crew.emblem, 13, 27, 12.6, ink); else emblem(g, 'eye', 13, 28, 12.4, ink, iris);
      g.strokeStyle = 'rgba(0,0,0,.4)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(0, 0); g.lineTo(bx, by); g.lineTo(cx, cy); g.closePath(); g.stroke();
      g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000';
      for (let f = .04; f < .97;) { const fw = .03 + r() * .06, deep = .6 + r() * r() * 3.4, x0 = lerp(bx, cx, f), y0 = lerp(by, cy, f), x1 = lerp(bx, cx, f + fw), y1 = lerp(by, cy, f + fw); g.beginPath(); g.moveTo(x0, y0 + 1); g.lineTo((x0 + x1) / 2 + .6, (y0 + y1) / 2 - deep); g.lineTo(x1, y1 + 1); g.fill(); f += fw; }
      for (let k = 0; k < 4; k++) { const f = .3 + r() * .65, x = cx * f, y = cy * f; g.beginPath(); g.moveTo(x - 1, y - 1.1 - r()); g.lineTo(x + 1.5 + r() * 3, y + r() - .5); g.lineTo(x - 1, y + 1.2 + r()); g.fill(); }
      g.globalCompositeOperation = 'source-over';
    });
    K.cloth({ part: sailP, tri: true, nu: 9, rect: sailRect, at: lateen(A, B, C, 8), fray: (u, v) => Math.pow(1 - (1 - u - v) * 1.4, 2) * .8,
      tone: (u, v) => { const d = Math.hypot(u - .3, v - .32); return d < .07 ? ink : d < .16 ? iris : d < .22 ? ink : u + v > .86 ? accent : sailBase; } });
    if (crew) {                                                               // a crew flies its flag from a staff above the mast head
      D.on(mastTop, () => { D.rod([-1.4, 28.5, 0], [-1.4, 49.6, 0], .5, P.pale, 4, .34); D.orb(.8, crew.trim, -1.4, 50, 0); });
      K.cloth({ part: mastTop, nu: 8, nv: 4, rect: K.paint(168, 112, (g, w, h) => paintFlag(g, w, h, crew, r, { rag: .1 })), at: pennant(-1.4, 41.4, 0, 24, 15.5, { taper: .04, waves: 4.5 }), tone: flagTone(crew), fray: u => u * u, wear: .05, fixed: true });
    } else {
      const flagRect = K.paint(180, 44, (g, w, h) => paintCloth(g, w, h, r, { base: accent, band: ink === P.bone ? P.bone : P.pitch, bandAt: .38, bandW: .24, rag: .5, fork: .28, holes: 3, panels: 1 }));
      K.cloth({ part: mastTop, nu: 9, nv: 2, rect: flagRect, at: pennant(-1.4, 28.2, 0, 27, 6.4, { taper: .25 }), tone: () => accent, fray: u => u * u, wear: .12, fixed: true });
    }
    // The crew: four at the oars, one at the steering oar under a straw hat, one in the bows with a harpoon.
    const rowers = seats.map((x, i) => {
      const side = i % 3 === 0 ? -1 : 1, body = part(), oar = part(), y = railAt(x) + .3, z = side * (halfAt(x) - .2);
      D.on(body, () => K.figure(D, 0, 0, 0, PI, { seated: true, coat: [P.soot, '#4c3b33', '#3a4a4f', '#5a3030'][i], sash: i % 2 ? accent : P.bone, hat: ['band', 'horns', 'band', 'straw'][(i + Math.floor(r() * 4)) % 4], hands: [[2.4, 1.6, 1.1], [2.4, 1.6, -1.1]] }));
      D.on(oar, () => { D.rod([0, .9, -side * 4.2], [0, -4.6, side * 14.5], .5, P.pale, 4, .42); D.box(1.5, .35, 4.6, accent, 0, -5.2, side * 16, side * .36); D.box(1.2, 1.2, 1.2, P.iron, 0, 0, 0); });
      return { x, side, body, oar, y, z, lag: i * .35 };
    });
    const helm = part();
    D.on(helm, () => { D.rod([4.5, 5, -2.6], [-8.4, -7.6, 2.6], .6, P.pale, 4, .5); D.box(4.6, .4, 2.2, accent, -9.8, -8.8, 3.1, 0, 0, .75); });
    K.figure(S, -17.6, deckAt(-17.6), .8, 0, { size: .88, coat: '#473a52', hat: 'straw', sash: accent, hands: [[2, 5.6, 2.2], [1.6, 4, -2]] });
    const look = part();
    D.on(look, () => K.figure(D, 0, 0, 0, 0, { coat: P.wine, hat: 'horns', sash: P.bone, hands: [[1.8, 7.6, 2.4], [1, 3.6, -2.3]],
      hold: () => { D.rod([1.4, -1, 2.5], [2.6, 14, 2.5], .32, P.pale, 4); D.cone(.85, 3, 4, P.steel, 2.74, 15.4, 2.5, 0, 0, -.08); } }));
    // A swivel gun in the bows.
    const piece = part(); S.rod([18.5, deckAt(18.5), 0], [18.5, railAt(18.5) + 1, 0], .7, P.iron, 5);
    D.on(piece, () => K.gun(D, 7.5, 1.05, false));
    K.flash(26, railAt(18.5) + 2.6, 0, 1, .12, 0, 3.4);
    // Foam under the bow, grown by speed.
    const foam = part();
    D.on(foam, () => { for (const k of [-1, 1]) { D.geo(new T.ConeGeometry(1.5, 13, 4, 1), '#f3fbf6', -5.5, 0, k * 3.4, 0, k * -.28, PI / 2, 1, 1, .45); D.orb(1.5, '#ffffff', .5, .1, k * 1.3, 1, .5, 1); } });
    K.smoke(-3, 7, 1, 3.4, .66, 5); K.smoke(8, 6, -1, 2.8, .33, 4);
    K.fire(7, 4.4, 0, 2.6, e => e.hp < .33 ? 1 : 0); K.fire(-13, 4.6, 1.5, 1.9, e => e.hp < .33 ? .9 : 0);
    return { length: 58, depth: 26, tick(e, t) {
      const fall = e.fall, go = step(3, 14, e.speed), side = e.wz >= 0 ? 1 : -1;
      mastTop.pose(2.4, 17, 0, fall * 1.22, 0, fall * -.2);
      sailP.pose(0, 0, 0, 0, clamp(e.wz * .55, -.42, .42) - e.heel * .8 + Math.sin(t * .5) * .03, 0);
      rig.pose(0, 0, 0, 0, 0, 0, fall > .04 ? 0 : 1);
      lantern.pose(-20.6, 21.2, 0, Math.sin(t * 1.9) * .2 + e.heel * 1.6, 0, Math.sin(t * 1.45 + 1) * .16 + clamp(e.speed * .003, 0, .25));
      for (const o of rowers) {
        const ph = e.row + o.lag, fwd = Math.cos(ph) * .5 * go - .75 * (1 - go), lift = go * .3 * Math.max(0, -Math.sin(ph)) + (1 - go) * .34 + .05;
        o.oar.pose(o.x, o.y, o.z, -o.side * lift, o.side * fwd, 0);
        o.body.pose(o.x + .8, 5.2, o.side * 1.6, 0, 0, Math.cos(ph) * .3 * go + (e.alert ? .0 : 0));
      }
      helm.pose(-21.5, railAt(-21.5) + .4, halfAt(-21.5) + .4, 0, clamp(-e.turn * .7, -.5, .5) + Math.sin(t * .8) * .05, 0);
      look.pose(11.5, deckAt(11.5), -.4, 0, Math.sin(t * .6) * .25, e.alert ? Math.sin(t * 9) * .06 : 0, 1, 1 + (e.alert ? .04 * Math.sin(t * 7) : 0), 1);
      piece.pose(18.5 - e.firing * 2.4, railAt(18.5) + 2.2, 0, 0, 0, .1 + e.firing * .1);
      const f = clamp(e.speed / 45, 0, 1.2) * (1 + .12 * Math.sin(t * 5));
      foam.pose(25.5, .2, 0, 0, 0, 0, .3 + f, f > .02 ? .6 + f * .5 : 0, .5 + f * .8);
      void side;
    } };
  };

  // ---- rigging and ironwork shared by the big ships ------------------------------------------------------------------
  // A battened sail on a part of its own: yard, boom, parrel, sheet and the painted cloth. The part sits where the yard crosses the mast.
  function junkSail(K, r, parent, o) {
    const { D, part } = K, p = part(parent), round = o.round ?? .14, fan = o.fan ?? .32, pv = o.pivot ?? .3, z = o.z ?? 2, W0 = o.W * (1 - round), w1 = o.W * (1 - round + (o.foot || 0)), spar = o.spar || 1, art = o.art;
    D.on(p, () => {
      D.rod([pv * W0 + 1.5, 0, z], [(pv - 1) * W0 - 1.5, W0 * Math.tan(fan) + .6, z], spar, o.sparTone || P.pale, 5, spar * .7);
      p.boom = part(p); D.on(p.boom, () => D.rod([pv * w1 + 1, 0, 0], [(pv - 1) * w1 - 1, 0, 0], spar * .85, o.sparTone || P.pale, 5)); p.sway = e => p.boom.pose(0, -o.H, z + (e.wz >= 0 ? 1 : -1) * o.H * (o.cant ?? .3) * .8, 0, (e.wz >= 0 ? 1 : -1) * Math.atan(o.H * (o.cant ?? .3) * .4 / w1), 0);
      D.cyl(spar * 1.8, spar * 1.8, z + 1.5, 6, P.iron, 0, 0, z * .5, PI / 2);
      
    });
    const rect = K.paint(o.pw, o.ph, (g, w, h) => paintCloth(g, w, h, r, { ribs: o.ribs, ...art }));
    const er = art.er ?? .28, bandAt = art.bandAt ?? .62;
    const piece = K.cloth({ part: p, nu: o.nu || 7, nv: o.ribs * 2, rect, at: junk(o.W, o.H, { ribs: o.ribs, pivot: pv, fan, round, z, belly: o.belly, foot: o.foot, cant: o.cant }),
      tone: (u, v) => fract(v * o.ribs + .06) < .12 ? P.pitch : (art.emblem || art.sigil) && Math.hypot(u - (art.ex ?? .5), (v - (art.ey ?? .46)) * o.H / o.W) < er * .8 ? art.ink : art.band && v > bandAt && v < bandAt + (art.bandW ?? .14) ? art.band : art.base,
      fray: (u, v) => Math.max(v * v, u * u * .7) });
    return { part: p, piece };
  }
  // Chain: links told apart by thick and thin.
  const chain = (b, pts, s = 1, tone = P.iron) => { for (let i = 0; i + 1 < pts.length; i++) b.rod(pts[i], pts[i + 1], s * (i % 2 ? .8 : .5), tone, 4, s * (i % 2 ? .8 : .5)); };
  const anchor = (K, b, x, y, z, s, yaw = 0, tone = P.iron) => b.within(x, y, z, 0, yaw, 0, s, () => {
    b.plate([[-.7, 0], [.7, 0], [.7, -7.2], [3.2, -6.6], [4.8, -4.4], [5.6, -5.6], [3.6, -8.6], [0, -9.8], [-3.6, -8.6], [-5.6, -5.6], [-4.8, -4.4], [-3.2, -6.6], [-.7, -7.2]], 1.2, tone, 0, 0, 0);
    b.box(6, 1, 1.4, P.wood, 0, -1.2, 0); b.geo(new K.T.TorusGeometry(1.1, .4, 4, 7), tone, 0, 1, 0);
  });
  // Standing rigging: a pair of shrouds a side from a mast head down to the rail, with rungs between them.
  const shrouds = (b, top, feet, tone = '#3a2f2a', r = .5) => {
    for (const side of [1, -1]) {
      const a = [feet[0][0], feet[0][1], feet[0][2] * side], e = [feet[1][0], feet[1][1], feet[1][2] * side], t = [top[0], top[1], top[2] * side];
      b.rod(a, t, r, tone, 4); b.rod(e, t, r, tone, 4);
      for (const f of [.18, .36, .54, .72]) b.rod([lerp(a[0], t[0], f), lerp(a[1], t[1], f), lerp(a[2], t[2], f)], [lerp(e[0], t[0], f), lerp(e[1], t[1], f), lerp(e[2], t[2], f)], r * .8, tone, 3);
    }
  };

  // ---- the corsair: a war junk with a mortar amidships and a beast on the stem ----------------------------------------
  BUILD.corsair = (K, r) => {
    const { S, D, G, T, part, on, mix } = K;
    const crew = K.crew, ownCoat = pick(r, [P.wine, '#27424a', '#3b3050', '#5a3a22']), ownCanvas = pick(r, [P.blood, '#35343c', '#1f5560', '#c59a3a']);
    // A crew paints the hull a dark shade of its colour, the wale and the flags the colour itself, the fittings its trim.
    const coat = crew ? mix(crew.main, '#211b1e', .56) : ownCoat, canvas = crew ? crew.sail : ownCanvas, stripe = crew ? crew.main : P.bone;
    const light = crew ? crew.sailLight : canvas === '#c59a3a', ink = light ? P.pitch : P.bone, gilt = crew ? crew.trim : canvas === P.blood ? P.gold : light ? P.blood : P.gold, device = pick(r, EMBLEMS);
    const serpent = r() < .5, tile = pick(r, ['#2f5f66', '#3a3940', '#6e2a22']), L = 84;
    const sternUp = t => Math.pow(step(.34, 0, t), 1.4), bowUp = t => Math.pow(step(.7, 1, t), 1.5);
    const H = K.hull(S, { L, n: 18,
      beam: t => 11.5 * lerp(.74, 1, step(0, .38, t)) * lerp(1, .2, Math.pow(step(.52, 1, t), 1.25)), keel: t => 1.2 + 2.6 * Math.sin(PI * clamp(t * .9 + .08, 0, 1)),
      deck: t => 7 + 5.5 * sternUp(t) + 5 * bowUp(t), rail: t => 10.4 + 6 * sternUp(t) + 6.5 * bowUp(t), flare: t => 1.05 + .08 * bowUp(t), th: 1.2, waleW: 2.2,
      rakeBow: .42, rakeFrom: .66, rakeStern: .22, cols: { bottom: '#4a2c27', lower: P.tar, wale: stripe, upper: coat, cap: P.pale, inner: P.wood, deck: P.deck, transom: mix(coat, '#000000', .25) } });
    const deckAt = x => H.at(x).deck, railAt = x => H.at(x).rail, halfAt = x => H.at(x).half;
    const dark = mix(coat, '#000000', .3), lit = mix(coat, '#ffffff', .12);
    // The stern castle: a cabin the width of the hull, a deck with a rail on it, a second cabin under a curled roof.
    S.box(24, 8.4, 19.8, dark, -31, 19, 0); S.box(25.4, 1, 21.4, P.bone, -31, 23.2, 0); S.box(25, .7, 21, P.deck, -31, 23.9, 0);
    for (const x of [-43, -19]) for (const k of [-1, 1]) S.box(1.4, 9, 1.4, P.bone, x, 19, k * 9.9);
    for (const z of [-5.6, 0, 5.6]) K.pane(-43, 19.4, z, 3.6, 4.2, -1, 0);
    for (const k of [-1, 1]) for (const x of [-38, -31, -24]) K.pane(x, 19.4, k * 9.9, 3.6, 3.8, 0, k);
    S.box(.8, 6.4, 4.4, P.pitch, -18.9, 18.2, 0); K.pane(-19, 19.6, -6, 3, 3.4, 1, 0); K.pane(-19, 19.6, 6, 3, 3.4, 1, 0);
    for (const k of [-1, 1]) { S.rod([-43.4, 27.2, k * 10.3], [-18.6, 27.2, k * 10.3], .55, P.bone, 4); for (let x = -43; x <= -19; x += 6) S.box(.9, 3.4, .9, lit, x, 25.6, k * 10.3); }
    S.rod([-43.4, 27.2, -10.3], [-43.4, 27.2, 10.3], .55, P.bone, 4); for (const z of [-5, 0, 5]) S.box(.9, 3.4, .9, lit, -43.4, 25.6, z);
    S.box(13, 6.6, 13, lit, -34, 27.4, 0); for (const k of [-1, 1]) { K.pane(-34, 27.8, k * 6.5, 4.6, 3, 0, k); K.pane(-34 + k * 6.5, 27.8, 0, 4.6, 3, k, 0); }
    K.roof(S, -34, 30.6, 0, 13, 13, 7, 3.2, tile, gilt, 2.4);
    S.rod([-34, 37, 0], [-34, 50, 0], .7, P.wood, 5, .5); S.orb(1.1, gilt, -34, 50.4, 0);
    S.box(7, .8, 3, P.wood, -16.4, 15.4, 6, 0, 0, 1.02);                                                      // ladder to the castle deck
    // Wheel, helmsman and captain on the castle deck.
    S.rod([-22, 24, 0], [-22, 27.6, 0], .7, P.wood, 5); S.geo(new T.TorusGeometry(2.3, .45, 4, 8), P.pale, -21.4, 28.2, 0, 0, PI / 2); for (let k = 0; k < 4; k++) S.box(.5, 5.6, .5, P.pale, -21.4, 28.2, 0, k * PI / 4);
    K.figure(S, -24.6, 24.2, 0, 0, { coat: P.soot, hat: 'band', sash: gilt, hands: [[2.6, 6.4, 1.4], [2.6, 6.4, -1.4]] });
    K.figure(S, -29, 24.2, 6, .5, { coat: P.wine === coat ? '#2a3a4a' : P.wine, hat: 'tricorn', sash: gilt, size: 1.12, hands: [[1.6, 4.4, 2.3], [1.2, 6.6, -2.6]] });
    // Three stern lamps on brackets, and the rudder under them.
    const lamps = [-7, 0, 7].map(z => { S.rod([-43, 23.4, z], [-47, 24.6, z], .55, P.iron, 4); const p = part(); K.lamp(p, 1.8, P.lamp, .5); return { p, x: -47, y: 24.4, z, ph: z }; });
    const rudder = part(); D.on(rudder, () => { D.plate([[1, 3], [-9.5, 2], [-11, -8.5], [-1, -9.5]], 1.2, P.wood, 0, 0, 0); D.box(1.6, 14, 1.6, P.iron, 0, 2, 0); });
    // Bulwark dressing: gun ports with muzzles run out, rope fenders, a painted eye each side of the bow, a chain swagged along the port side.
    for (const k of [-1, 1]) {
      for (const x of [-12, 0, 12]) { const z = k * (halfAt(x) + .5); S.box(4.2, 3.6, .7, P.bone, x, 8.6, z); S.box(3.2, 2.6, .9, P.pitch, x, 8.6, z + k * .1); S.cyl(.85, 1.1, 4, 6, P.iron, x, 8.6, z + k * 1.4, k * PI / 2); }
      for (const x of [-6, 6, 20]) S.geo(new T.TorusGeometry(1.7, .65, 4, 7), P.rope, x, 4.6, k * (halfAt(x) + .9));
      S.cyl(3, 3, .6, 8, P.bone, 33.5, 12.4, k * (halfAt(33.5) + .25), PI / 2, 0, k * .42); S.cyl(1.4, 1.4, .8, 6, P.pitch, 34, 12.4, k * (halfAt(34) + .3), PI / 2, 0, k * .42);
    }
    chain(S, K.sag([34, 14.5, -halfAt(34) - .8], [-14, 10.5, -halfAt(-14) - 1], 5, 16), 1.15);
    anchor(K, S, 37, 13.5, halfAt(37) + 1.6, .82, 0); S.rod([36, 15.6, halfAt(36) - 2], [38.5, 15.2, halfAt(38) + 2.4], .8, P.wood, 4);
    // Deck gear: hatch, barrels, shot, a windlass, two hands.
    S.box(7, .8, 6, P.pitch, -2.5, 7.3, 0); for (const z of [-2, 0, 2]) S.box(7.2, .4, .5, P.wood, -2.5, 7.8, z);
    K.barrel(S, -15, 7, -6.4, 2, 4.4); K.barrel(S, -15.5, 7, 6.6, 1.7, 3.8, P.pale); K.crate(S, 17, 7.2, -6.2, 3.4, .3); S.geo(new T.TorusGeometry(1.8, .6, 4, 7), P.rope, 17.5, 7.8, 6, PI / 2);
    for (let k = 0; k < 4; k++) S.orb(1.1, P.iron, 14 + (k % 2) * 2, 7.9, 3 + (k >> 1) * 2, 1, 1, 1, 0); S.orb(1.1, P.iron, 15, 9.4, 4);
    S.cyl(1.5, 1.5, 9, 6, P.wood, 33, deckAt(33) + 1.9, 0, PI / 2); for (const z of [-4, 4]) S.box(1.6, 3.6, 1.2, dark, 33, deckAt(33) + 1.5, z);
    K.figure(S, -5, 7.2, -5.6, 2.2, { coat: '#4c3b33', hat: 'straw' }); K.figure(S, 19, 7.4, 4.6, -.6, { coat: P.soot, hat: 'horns', sash: P.bone });
    // The mortar on its turntable.
    S.cyl(7.6, 8.2, 1.5, 10, P.wood, 6, 7.7, 0); S.cyl(8, 8, .6, 10, P.iron, 6, 7.3, 0);
    const turret = part(), tube = part(turret);
    D.on(turret, () => {
      D.cyl(5.8, 5.8, .9, 8, P.steel, 0, .4, 0); for (const k of [-1, 1]) D.box(6.2, 5, 1.1, dark, .4, 3, k * 3.1); D.box(2, 1.4, 7.4, P.iron, -2.6, 1.4, 0);
      K.figure(D, -5.4, .8, -3.4, .3, { coat: '#5a3030', hat: 'band', sash: P.bone, size: .92, hands: [[2.6, 5, 1], [1, 3.6, -2.2]] });
    });
    D.on(tube, () => { D.cyl(2.7, 3.1, 8.6, 8, P.iron, 3, 0, 0, 0, 0, -PI / 2); D.cyl(3.2, 3.2, 1.2, 8, gilt, 6.9, 0, 0, 0, 0, -PI / 2); D.cyl(2, 2, .4, 8, P.pitch, 7.42, 0, 0, 0, 0, -PI / 2); D.orb(3, P.iron, -1.5, 0, 0, 1, 1, 1, 0); D.cyl(.9, .9, 7.2, 5, P.steel, 1.4, 0, 0, PI / 2); D.cyl(3.25, 3.25, .8, 8, P.steel, 2, 0, 0, 0, 0, -PI / 2); });
    K.flash(8.4, 0, 0, 1, 0, 0, 6, tube);
    // Masts. The main stands whatever happens; the fore can come down.
    S.rod([-9, 6.6, 0], [-9.8, 80, 0], 2.1, P.wood, 6, 1.1); for (const y of [18, 34, 50]) S.cyl(2.3 - y * .008, 2.3 - y * .008, 1.4, 6, P.iron, -9 - (y - 6.6) * .011, y, 0);
    S.cyl(3.9, 2.9, 3.4, 7, crew ? crew.main : coat, -9.75, 72.4, 0); S.cyl(4.2, 4.2, .8, 7, P.bone, -9.75, 74.2, 0);
    K.figure(S, -9.6, 70.6, 1.2, 1.2, { coat: P.soot, hat: 'straw', size: .8, hands: [[2, 7, 1.6], [.8, 3.6, -2]] });
    S.rod([24.6, 7, 0], [25.6, 26, 0], 1.8, P.wood, 6, 1.5); S.cyl(2.1, 2.1, 1.4, 6, P.iron, 25.5, 24.6, 0);
    const foreTop = part(), foreRig = part(foreTop);
    D.on(foreTop, () => { D.rod([0, 0, 0], [2, 38, 0], 1.5, P.wood, 6, .8); D.orb(1.2, gilt, 2, 38.6, 0); });
    D.on(foreRig, () => {
      D.rod([1.9, 36, 0], [-35.3, 48, 0], .45, '#3a2f2a', 4); D.rod([1.9, 36, 0], [23, -9, 0], .45, '#3a2f2a', 4);
      for (const k of [-1, 1]) { D.rod([1.4, 30, 0], [-4, railAt(21.6) - 26, k * halfAt(21.6)], .45, '#3a2f2a', 4); D.rod([1.4, 30, 0], [5, railAt(30.6) - 26, k * halfAt(30.6)], .45, '#3a2f2a', 4); }
    });
    shrouds(S, [-9.7, 68, 0], [[-17, railAt(-17), halfAt(-17)], [-3, railAt(-3), halfAt(-3)]]);
    const stay = K.sag([-9.8, 77, 0], [-34, 49, 0], 3, 6); S.line(stay, .42, '#3a2f2a', 4);
    stay.slice(1, 6).forEach((p, i) => { S.cone(.9, .8, 5, P.iron, p[0], p[1] - .6, 0); G.cyl(.85, .6, 1.5, 5, i % 2 ? P.lamp : P.ember, p[0], p[1] - 1.8, 0); });
    const mainSail = junkSail(K, r, null, { W: 44, H: 49, ribs: 6, pw: 400, ph: 440, nu: 8, belly: 7, spar: 1.15, drop: 9,
      art: { base: canvas, patches: [mix(canvas, '#000000', .25), mix(canvas, '#ffffff', .18), mix(canvas, '#000000', .35)], ...(crew ? { sigil: crew.emblem } : { emblem: device }), ink, accent: gilt, er: crew ? .31 : .29, ey: .44, rag: .05, holes: 2, band: crew ? crew.band : mix(canvas, '#000000', .3), bandAt: .835, bandW: .165 } });
    const foreSail = junkSail(K, r, foreTop, { W: 32, H: 37, ribs: 5, pw: 290, ph: 330, nu: 7, belly: 5.5, drop: 7,
      art: { base: canvas, patches: [mix(canvas, '#000000', .3), mix(canvas, '#ffffff', .15)], band: crew ? crew.band : ink, bandAt: .4, bandW: .2, ink, accent: gilt, rag: .06, holes: 2 } });
    const flag = (rect, tone) => ({ rect, tone: () => tone }), fore = crew ? crew.trim : canvas;
    // At the main mast head: a crew's flag on a staff of its own, or the ship's long pennant.
    if (crew) {
      S.rod([-9.8, 80, 0], [-9.8, 98, 0], .6, P.wood, 4, .4); S.orb(.9, gilt, -9.8, 98.5, 0);
      K.cloth({ part: K.root, nu: 8, nv: 4, rect: K.paint(240, 160, (g, w, h) => paintFlag(g, w, h, crew, r, { rag: .08 })), tone: flagTone(crew), at: pennant(-9.8, 89, 0, 27, 17.5, { taper: .04, waves: 4.5 }), fray: u => u * u, wear: .05, fixed: true });
    } else K.cloth({ part: K.root, nu: 9, nv: 2, ...flag(K.paint(200, 46, (g, w, h) => paintCloth(g, w, h, r, { base: gilt, band: P.pitch, bandAt: .36, bandW: .28, rag: .4, fork: .25, panels: 1 })), gilt), at: pennant(-9.8, 80, 0, 30, 6.5, { taper: .3 }), fray: u => u * u, wear: .08, fixed: true });
    K.cloth({ part: foreTop, nu: 8, nv: 2, ...flag(K.paint(170, 40, (g, w, h) => paintCloth(g, w, h, r, { base: fore, band: crew ? crew.main : ink, bandAt: .36, bandW: .28, rag: .4, fork: .25, panels: 1 })), fore), at: pennant(2, 38.4, 0, 22, 5.4, { taper: .3, phase: 2 }), fray: u => u * u, wear: .08 });
    // The ensign over the stern castle: a crew's own flag, or the ship's device on its sailcloth.
    if (crew) {
      S.rod([-34, 50, 0], [-34, 55.6, 0], .5, P.wood, 4, .36); S.orb(.8, gilt, -34, 56, 0);
      K.cloth({ part: K.root, nu: 8, nv: 4, rect: K.paint(210, 140, (g, w, h) => paintFlag(g, w, h, crew, r, { rag: .08 })), tone: flagTone(crew), at: pennant(-34, 47.4, 0, 24, 16, { taper: .04, waves: 4.5, phase: 1 }), fray: u => u * u, wear: .05, fixed: true });
    }
    else K.cloth({ part: K.root, nu: 8, nv: 4, ...flag(K.paint(230, 150, (g, w, h) => paintCloth(g, w, h, r, { base: canvas, emblem: device, ink, accent: gilt, er: .36, ex: .42, ey: .5, rag: .1, fork: .2, holes: 3, panels: 3 })), canvas), at: pennant(-34, 44.6, 0, 24, 13, { taper: .12, waves: 5, phase: 1 }), fray: u => u * u, wear: .1 });
    // The beast on the stem. It carries a lamp.
    const bowLamp = part(); let lampAt;
    if (serpent) {
      const jade = '#3f8f78', path = [[45.5, 12], [51, 14.5], [55, 19.5], [55, 26], [52, 31], [52, 36], [56, 39.5]];
      S.sweep(path, t => 3.1 - t * 1.2, 6, t => Math.round(t * 12) % 2 ? jade : mix(jade, '#000000', .38), .9);
      [[53.6, 16.2, -.9], [56.6, 22.6, -1.5], [55, 29, -2.2], [50.6, 33.6, -1.2]].forEach(([x, y, a]) => S.cone(1.2, 3.8, 4, gilt, x, y, 0, 0, 0, a));
      K.at(57, 40.6, 0, 0, 0, -.3, 1.15, () => {
        S.cyl(1.5, 3.1, 8.4, 5, jade, 2.6, 0, 0, 0, PI / 5, -PI / 2); S.box(7.4, 1, 3.8, mix(jade, '#000000', .35), 2.2, -2.9, 0, 0, 0, -.32); S.box(5, .5, 2, P.blood, 2.6, -2, 0, 0, 0, -.25);
        for (const k of [-1, 1]) {
          G.orb(1, P.lamp, 1.2, 1.3, k * 2.3); S.box(3, .9, 1, P.pitch, 1.2, 2.3, k * 2.3, 0, k * .3, -.2);
          for (const x of [3.6, 5.6]) S.cone(.5, 1.9, 3, P.bone, x, -1.2, k * 1.2, PI);
          S.sweep([[-1.5, 1.5, k * 2], [-4.5, 3.4, k * 3.4], [-8, 6.4, k * 4]], t => 1.1 - t * .95, 4, gilt); S.plate([[0, 0], [-5.5, 1.5], [-4, -2.5]], .5, gilt, -1, -.4, k * 2.8, 0, k * -.5);
        }
      });
      lampAt = [61.4, 36.2, 0];
    } else {
      S.sweep([[45.5, 12], [50, 15], [53, 20], [54, 24.5]], t => 3 - t * .6, 5, dark, .85);
      K.at(54, 26, 0, 0, 0, -.22, 1.2, () => {
        S.cyl(2.3, 4.4, 10.5, 6, P.bone, 3.4, 0, 0, 0, 0, -PI / 2); S.box(4.4, 1.6, 5.6, mix(P.bone, '#000000', .3), 4, -2.8, 0, 0, 0, -.1); S.box(2, 1.4, 2, P.pitch, 8.4, .5, 0);
        for (const k of [-1, 1]) {
          G.orb(1.35, P.coal, 1.6, 1.2, k * 3.1); S.box(3.4, 1.2, 1.2, P.bone, 1.4, 2.8, k * 2.9);
          for (const x of [3, 5, 7]) S.cone(.6, 2, 3, P.bone, x, -4, k * 1.6, PI);
          S.sweep([[-1, 2, k * 3.6], [0, 6, k * 8.5], [5.5, 9.5, k * 12], [13, 11, k * 12.8]], t => 1.9 - t * 1.7, 5, t => t > .62 ? P.bone : P.pitch);
        }
      });
      lampAt = [66, 24.4, 0];
    }
    K.lamp(bowLamp, 1.9, P.lamp, .7);
    const foam = part();
    D.on(foam, () => { for (const k of [-1, 1]) { D.geo(new T.ConeGeometry(2.2, 20, 4, 1), '#f3fbf6', -8.5, 0, k * 5, 0, k * -.3, PI / 2, 1, 1, .4); D.orb(2.2, '#ffffff', .5, .1, k * 1.8, 1, .5, 1); } });
    K.smoke(-31, 27, 3, 5, .66, 5); K.smoke(6, 10, -3, 4.2, .33, 5);
    K.fire(-30, 24.4, 5.5, 3.6, e => e.hp < .33 ? 1 : 0); K.fire(15, 7.6, -4.5, 3, e => e.hp < .33 ? .9 : 0); K.fire(-2.5, 7.8, 0, 2.2, e => e.hp < .5 ? .8 : 0);
    return { length: 95, depth: 48, tick(e, t) {
      const fall = e.fall, yaw = clamp(e.wz * .6, -.5, .5) - e.heel * .8;
      mainSail.part.pose(-9.6, 66, 0, 0, yaw + .16 + Math.sin(t * .45) * .03, 0); mainSail.part.sway(e); foreSail.part.sway(e);
      foreTop.pose(25.6, 26, 0, -fall * 1.3, 0, fall * .22); foreSail.part.pose(1.5, 30, 0, 0, yaw - .14 + Math.sin(t * .5 + 1) * .03, 0); foreRig.pose(0, 0, 0, 0, 0, 0, fall > .04 ? 0 : 1);
      const kick = e.firing, lift = .98 + kick * .1;
      turret.pose(6, 8.5, 0, 0, Math.sin(t * .35) * .7 - PI / 2 * .0 + (e.alert ? .0 : 0), 0);
      tube.pose(.4 - Math.cos(lift) * kick * 2.4, 4.4 - Math.sin(lift) * kick * 2.4, 0, 0, 0, lift);
      for (const l of lamps) l.p.pose(l.x, l.y, l.z, Math.sin(t * 1.8 + l.ph) * .2 + e.heel * 1.5, 0, Math.sin(t * 1.4 + l.ph * .7) * .15 + clamp(e.speed * .003, 0, .22));
      bowLamp.pose(lampAt[0], lampAt[1], lampAt[2], Math.sin(t * 1.6) * .22 + e.heel * 1.5, 0, Math.sin(t * 1.3 + 2) * .2 + clamp(e.speed * .004, 0, .3));
      rudder.pose(-43.6, 5, 0, 0, clamp(e.turn * .8, -.6, .6), 0);
      const f = clamp(e.speed / 50, 0, 1.2) * (1 + .1 * Math.sin(t * 4.3));
      foam.pose(44, .2, 0, 0, 0, 0, .3 + f, f > .02 ? .6 + f * .5 : 0, .5 + f * .8);
    } };
  };

  // ---- The Gallows Tide: a black war junk built like an anglerfish, a cold lure hung from its gallows bowsprit --------------
  BUILD.flagship = (K, r) => {
    const { S, D, G, T, part, on, mix } = K;
    const crew = K.crew, device = pick(r, EMBLEMS), ownRed = pick(r, [P.blood, '#a3281c', '#b8401e']), black = '#1f1c21', timber = '#2e2628', lure = '#bff7df', ownTile = pick(r, ['#8f2a1e', '#7a2420', '#9a3a1c']), cord = '#3a2f2a';
    // A crew's colour takes the place of the red: wale, port lids, castle trim, roofs (a dark shade of it), pennants; its trim gilds the ridges.
    const red = crew ? crew.main : ownRed, tile = crew ? mix(crew.main, '#1d181b', .34) : ownTile, ridge = crew ? crew.trim : P.gold;
    const L = 132, sternUp = t => Math.pow(step(.3, 0, t), 1.3), bowUp = t => Math.pow(step(.72, 1, t), 1.4);
    const H = K.hull(S, { L, n: 22,
      beam: t => 19 * lerp(.8, 1, step(0, .35, t)) * lerp(1, .26, Math.pow(step(.6, 1, t), 1.3)), keel: t => 1.6 + 4 * Math.sin(PI * clamp(t * .9 + .08, 0, 1)),
      deck: t => 11 + 5 * sternUp(t) + 6 * bowUp(t), rail: t => 15 + 5.5 * sternUp(t) + 7 * bowUp(t), flare: t => 1.04 + .08 * bowUp(t), th: 1.6, waleW: 2.6, wale: () => 4.2,
      rakeBow: .4, rakeFrom: .68, rakeStern: .2, cols: { bottom: '#3a1f1d', lower: P.pitch, wale: red, upper: black, cap: P.bone, inner: timber, deck: '#8c6d4b', transom: black } });
    const deckAt = x => H.at(x).deck, railAt = x => H.at(x).rail, halfAt = x => H.at(x).half, sideAt = x => H.at(x).half * .985 + .4;
    // The gun deck: seven ports a side. Lids lift when the ship is roused, guns run out, and each has its own flash.
    const ports = [];
    for (const k of [-1, 1]) for (let i = 0; i < 7; i++) {
      const x = -40 + i * 12.5, z = k * sideAt(x), lid = part(), piece = part();
      S.box(5.4, 4.6, .7, red, x, 9.3, z - k * .1); S.box(4.2, 3.4, .9, '#0c0b0d', x, 9.3, z);
      D.on(lid, () => { D.box(4.6, 3.8, .5, red, 0, -1.9, 0); D.box(3, .5, .7, P.bone, 0, -1.9, 0); });
      D.on(piece, () => K.gun(D, 7, 1.2, false));
      K.flash(x, 9.3, z + k * 5.4, 0, 0, k, 4.2, null, .72 + .28 * ((i * 5 + (k > 0 ? 2 : 0)) % 7) / 6, k);
      ports.push({ x, z, k, lid, piece });
    }
    // The stern castle: three storeys stepping back, a skirt of roof round each, a gallery across the stern.
    const dusk = mix(red, '#000000', .45);
    S.box(34, 11, 34, timber, -47, 21.5, 0); S.box(35, 1.3, 35, red, -47, 27.4, 0); for (const x of [-64, -30]) for (const k of [-1, 1]) S.box(1.6, 11, 1.6, red, x, 21.5, k * 17);
    for (const k of [-1, 1]) for (const x of [-60, -53.5, -47, -40.5, -34]) K.pane(x, 22, k * 17, 3.8, 4.6, 0, k);
    for (const z of [-11, -3.7, 3.7, 11]) K.pane(-64, 22, z, 4.6, 5.2, -1, 0);
    S.box(.9, 8, 5.6, '#0c0b0d', -29.8, 20, 0); for (const z of [-10, 10]) K.pane(-30, 22, z, 4.4, 4.4, 1, 0);
    K.roof(S, -47, 28, 0, 34, 34, 5, 3.6, tile, ridge, 2.6);
    S.box(26, 9.4, 26, dusk, -48, 33.4, 0); S.box(27, 1.2, 27, P.bone, -48, 38.4, 0);
    for (const k of [-1, 1]) for (const x of [-57, -51, -45, -39]) K.pane(x, 33.6, k * 13, 3.4, 4, 0, k);
    for (const z of [-7, 0, 7]) { K.pane(-61, 33.6, z, 3.6, 4, -1, 0); K.pane(-35, 33.6, z, 3.6, 4, 1, 0); }
    K.roof(S, -48, 39, 0, 26, 26, 4.4, 3.2, tile, ridge, 2.4);
    S.box(17, 8.4, 17, timber, -49, 43.6, 0); for (const k of [-1, 1]) { for (const x of [-52.5, -45.5]) K.pane(x, 43.8, k * 8.5, 3.2, 3.8, 0, k); K.pane(-49 + k * 8.5, 43.8, 0, 5, 3.8, k, 0); }
    K.roof(S, -49, 47.8, 0, 17, 17, 10.5, 4.8, tile, ridge, 3.6);
    S.rod([-49, 57, 0], [-49, 74, 0], .9, timber, 5, .6); S.orb(1.5, P.gold, -49, 74.6, 0);
    S.box(5.4, .9, 31, '#8c6d4b', -66.6, 28.2, 0); for (const z of [-15, -7.5, 0, 7.5, 15]) { S.box(1, 4, 1, red, -69, 30.4, z); S.rod([-64.4, 24.5, z], [-68.6, 27.8, z], .6, timber, 4); }
    S.rod([-69, 32.4, -15.6], [-69, 32.4, 15.6], .7, P.bone, 4);
    const lamps = [-11, 0, 11].map(z => { const p = part(); K.lamp(p, 2.5, P.lamp, .4); return { p, x: -68.6, y: 27.6, z, ph: z * .4 }; });
    // The forecastle: a squat tower with a roof of its own, and the gallows bowsprit that carries the lure.
    S.box(18, 9.4, 18, timber, 48, 22.8, 0); S.box(19, 1.2, 19, red, 48, 27.8, 0);
    for (const k of [-1, 1]) { for (const x of [43.5, 52.5]) K.pane(x, 23.4, k * 9, 3.4, 4, 0, k); K.pane(48 + k * 9, 23.4, k * 3.5, 3.4, 4, k, 0); }
    K.roof(S, 48, 28.4, 0, 18, 18, 4, 3.2, tile, ridge, 2.4);
    S.box(11.5, 7, 11.5, dusk, 48, 33.2, 0); for (const k of [-1, 1]) { K.pane(48, 33.4, k * 5.75, 4.4, 3.2, 0, k); K.pane(48 + k * 5.75, 33.4, 0, 4.4, 3.2, k, 0); }
    K.roof(S, 48, 36.8, 0, 11.5, 11.5, 8.4, 3.8, tile, ridge, 3.2);
    S.rod([48, 45, 0], [48, 55, 0], .7, timber, 5, .5);
    S.rod([55, 28, 0], [91, 51, 0], 2.7, timber, 6, 2); S.rod([69, 19, 0], [77, 41.5, 0], 1.7, timber, 5); for (const f of [.3, .62, .92]) S.cyl(3, 3, 2, 6, red, lerp(55, 91, f), lerp(28, 51, f), 0, 0, 0, -1);
    S.sweep([[90, 50.4], [95.5, 53], [99.5, 51.6], [101, 47.6]], t => 2 - t * .8, 5, timber);
    chain(S, K.sag([88, 48, 0], [73.5, 23, 0], 4.5, 11), 1.5);
    const bait = part(); K.lamp(bait, 5, lure, .9, '#ffffff');
    // The face: lure-coloured eyes under iron brows, teeth along the jaw, an iron beak at the waterline.
    for (const k of [-1, 1]) {
      const z = k * (halfAt(61) + .1);
      G.cyl(4.2, 4.2, .6, 8, lure, 60.5, 15.4, z, PI / 2, 0, k * .5); S.box(1.2, 6.4, .9, '#0c0b0d', 61.2, 15.4, z + k * .35, 0, k * -.5, 0); S.box(12, 2.2, 1.8, P.iron, 60.4, 20.2, z + k * .2, 0, k * -.5, -.28);
      for (let i = 0; i < 6; i++) { const x = 58.5 + i * 3.1, hz = k * (H.at(x - 4.5).half * (1 - i * .135) + .5); S.cone(1.3, 5 - i * .35, 4, P.bone, x + 3.5, 10 + i * 1.05, hz, PI, 0, 0); if (i < 5) S.cone(1.1, 3.4, 4, P.bone, x + 1, 5.8 + i * .2, hz * .96, 0, 0, 0); }
      anchor(K, S, 52, 16.5, k * (halfAt(52) + 2.2), 1.25, 0); S.rod([51, 20, k * (halfAt(51) - 3)], [53, 19.6, k * (halfAt(53) + 3)], 1.1, timber, 4);
      chain(S, K.sag([40, 13, k * (sideAt(40) + .6)], [-36, 13.5, k * (sideAt(-36) + .6)], 3.2, 22), 1.2);
    }
    S.geo(new T.ConeGeometry(3.6, 17, 4, 1), P.iron, 73, 1.2, 0, PI / 4, 0, -PI / 2, 1, 1, .7);
    // The deck: gratings, capstan, shot, casks, braziers, four guns on trucks, a gallows with two nooses, boats on davits.
    for (const x of [-12, 16]) { S.box(9, .9, 9, '#0c0b0d', x, 11.3, 0); for (const z of [-3, 0, 3]) S.box(9.4, .5, .7, timber, x, 11.9, z); }
    S.cyl(2.6, 3.2, 4, 7, timber, -20, 13, 0); S.cyl(3.6, 3.6, .9, 7, red, -20, 15.2, 0);
    for (const k of [-1, 1]) {
      for (const x of [-4, 24]) S.within(x, 13.4, k * (halfAt(x) - 5.2), 0, -k * PI / 2, 0, 1, () => K.gun(S, 8, 1.4, true));
      K.barrel(S, 34, deckAt(34), k * 9, 2.2, 4.8); K.barrel(S, 30.4, deckAt(30), k * 10.4, 1.9, 4.2, P.pale); K.crate(S, -24, 11.2, k * 12, 3.6, .2);
      for (let i = 0; i < 4; i++) S.orb(1.2, P.iron, 5 + (i % 2) * 2.2, 12, k * (10 + (i >> 1) * 2.2));
      for (let i = 0; i < 3; i++) { const a = i / 3 * TAU; S.rod([-26 + Math.cos(a) * 2.2, 11.2, k * 6 + Math.sin(a) * 2.2], [-26, 14.4, k * 6], .4, P.iron, 3); }
      S.cyl(2.6, 1.5, 1.7, 6, P.iron, -26, 15, k * 6); G.cyl(2.2, 2.2, .5, 6, P.coal, -26, 15.8, k * 6); K.fire(-26, 15.9, k * 6, 1.9, e => .8 + (e.alert ? .5 : 0));
      S.rod([14, 11, k * 13.5], [14, 34, k * 13.5], 1.5, timber, 5); S.rod([14, 26, k * 13.5], [14, 34, k * 7], 1, timber, 4);
      // A boat slung outboard on two davits.
      const bz = k * (halfAt(-12) + 5.5);
      for (const x of [-17, -7]) S.line([[x, 14.8, k * (halfAt(x) - 1)], [x, 21, k * (halfAt(x) + 1)], [x, 22, bz], [x, 17.6, bz]], .7, timber, 4);
      S.within(-12, 13.6, bz, 0, 0, 0, 1, () => K.hull(S, { L: 15, n: 7, beam: t => .3 + 2.9 * Math.pow(Math.sin(PI * Math.pow(t, .8)), .6), keel: () => 1.4, deck: () => 1, rail: t => 2.6 + 1.4 * Math.pow(Math.abs(2 * t - 1), 2), th: .5, waleW: .7, wale: () => .6, lip: .4, rakeBow: .3, rakeStern: .2,
        cols: { bottom: timber, lower: timber, wale: P.bone, upper: red, cap: P.pale, inner: P.wood, deck: P.deck } }));
    }
    S.box(2.4, 2.4, 31, timber, 14, 34.6, 0);
    const nooses = [-5.5, 5.5].map(z => { const p = part(); D.on(p, () => { D.rod([0, 0, 0], [0, -7, 0], .45, P.rope, 4); D.geo(new T.TorusGeometry(1.9, .45, 4, 7), P.rope, 0, -9, 0, 0, PI / 2); D.box(.9, 1.6, .9, P.rope, 0, -6.6, 0); }); return { p, z }; });
    S.rod([-27, 11.2, 0], [-27, 15.6, 0], .9, timber, 5); S.geo(new T.TorusGeometry(3, .55, 4, 8), P.pale, -26.3, 16.6, 0, 0, PI / 2); for (let i = 0; i < 4; i++) S.box(.6, 7.4, .6, P.pale, -26.3, 16.6, 0, i * PI / 4);
    // The crew.
    K.figure(S, -30.5, 11.4, 0, 0, { coat: P.soot, hat: 'band', sash: red, hands: [[2.8, 6.2, 1.4], [2.8, 6.2, -1.4]] });
    K.figure(S, -24, 11.4, -10.5, .4, { coat: '#3a1518', hat: 'tricorn', sash: P.gold, size: 1.25, hands: [[1.6, 4.4, 2.3], [1.4, 7, -2.6]] });
    [[-2, 5.5, 1.4, 'horns'], [-6, -8, -1.8, 'band'], [22, 7.6, 1.2, 'straw'], [9, -4, 2.6, 'band'], [36, 0, .2, 'horns'], [-16, 8, 3, 'straw']].forEach(([x, z, face, hat], i) => K.figure(S, x, deckAt(x) + .2, z, face, { coat: ['#4c3b33', P.soot, '#3a4a4f', '#5a3030'][i % 4], hat, sash: i % 2 ? red : P.bone }));
    // Three masts. The main and mizzen stand; the fore can break above its lower cap.
    const mast = (x, top, foot, r0) => { S.rod([x, foot, 0], [x + .8, top, 0], r0, timber, 6, r0 * .5); for (let y = foot + 14; y < top - 20; y += 17) S.cyl(r0 * 1.1, r0 * 1.1, 1.8, 6, P.iron, x + (y - foot) / (top - foot) * .8, y, 0); };
    const nest = (b, x, y, tone) => { b.cyl(4.6, 3.4, 4, 7, tone, x, y, 0); b.cyl(5, 5, .9, 7, P.bone, x, y + 2.1, 0); K.figure(b, x + .2, y - 1.6, 1.4, 1, { coat: P.soot, hat: 'straw', size: .85, hands: [[2, 7, 1.6], [.8, 3.6, -2]] }); };
    mast(2, 134, 11, 2.9); nest(S, 2.75, 124, red); mast(-22, 108, 11, 2.3); S.rod([30, 11, 0], [30.8, 44, 0], 2.5, timber, 6, 2.1); S.cyl(2.9, 2.9, 2, 6, P.iron, 30.75, 42, 0);
    const foreTop = part(), foreRig = part(foreTop);
    D.on(foreTop, () => { D.rod([0, 0, 0], [1.2, 62, 0], 2.1, timber, 6, .9); nest(D, 1.1, 53, black); D.orb(1.4, P.gold, 1.2, 62.6, 0); });
    D.on(foreRig, () => { D.rod([1.1, 60, 0], [-28, 88, 0], .5, cord, 4); D.rod([1.1, 58, 0], [60, 7, 0], .5, cord, 4); });
    shrouds(S, [2.5, 98, 0], [[-9, railAt(-9), halfAt(-9)], [13, railAt(13), halfAt(13)]], cord, .6);
    shrouds(S, [-21.6, 82, 0], [[-29, railAt(-29), halfAt(-29)], [-15, railAt(-15), halfAt(-15)]], cord, .55);
    shrouds(S, [30.6, 42, 0], [[23, railAt(23), halfAt(23)], [38, railAt(38), halfAt(38)]], cord, .55);
    for (const [a, e] of [[[2.8, 132, 0], [-21.4, 106, 0]], [[-21.4, 104, 0], [-49, 73, 0]]]) {
      const stay = K.sag(a, e, 3.5, 7); S.line(stay, .5, cord, 4);
      stay.slice(1, 7).forEach((p, i) => { S.cone(1.1, 1, 5, P.iron, p[0], p[1] - .7, 0); G.cyl(1.05, .75, 1.9, 5, i % 2 ? P.lamp : P.ember, p[0], p[1] - 2.2, 0); });
    }
    const sootCloth = crew ? crew.sail : '#27252b', ink = crew ? crew.sailInk : P.bone, band = crew ? crew.band : red, top = crew ? crew.trim : sootCloth;
    // A crew's three big sails are its sailcloth with its emblem and a band of its colour; the two topsails are the colour itself.
    const arts = crew ? [
      { base: sootCloth, patches: [mix(sootCloth, '#000000', .22), mix(sootCloth, '#ffffff', .12), mix(red, '#000000', .5)], sigil: crew.emblem, ink, er: .32, ey: .43, band, bandAt: .835, bandW: .165, rag: .04, holes: 3 },
      { base: red, band: top, bandAt: .34, bandW: .33, patches: [mix(red, '#000000', .3)], rag: .05, holes: 1 },
      { base: sootCloth, patches: [mix(sootCloth, '#000000', .25), mix(sootCloth, '#ffffff', .12)], sigil: crew.emblem, ink, er: .31, ey: .42, band, bandAt: .8, bandW: .2, rag: .05, holes: 2 },
      { base: red, band: top, bandAt: .34, bandW: .33, rag: .05 },
      { base: sootCloth, patches: [mix(sootCloth, '#000000', .25)], sigil: crew.emblem, ink, er: .29, ey: .6, band, bandAt: 0, bandW: .25, rag: .05, holes: 2 },
    ] : [
      { base: sootCloth, patches: ['#34323a', '#1c1a1f', mix(red, '#000000', .5)], emblem: 'noose', ink, accent: red, er: .3, ey: .43, band: red, bandAt: .835, bandW: .165, rag: .04, holes: 3 },
      { base: red, band: sootCloth, bandAt: .34, bandW: .33, patches: [mix(red, '#000000', .3)], rag: .05, holes: 1 },
      { base: red, patches: [mix(red, '#000000', .3), mix(red, '#ffffff', .12)], emblem: device, ink: sootCloth, accent: P.bone, er: .3, ey: .45, band: sootCloth, bandAt: .8, bandW: .2, rag: .05, holes: 2 },
      { base: sootCloth, band: red, bandAt: .34, bandW: .33, rag: .05 },
      { base: red, patches: [mix(red, '#000000', .3)], emblem: device, ink: sootCloth, accent: P.bone, er: .27, ey: .5, band: sootCloth, bandAt: 0, bandW: .25, rag: .05, holes: 2 },
    ];
    const sails = [
      { s: junkSail(K, r, null, { W: 54, H: 54, ribs: 6, pw: 380, ph: 366, nu: 8, belly: 9, spar: 1.5, sparTone: timber, art: arts[0] }), at: [2.4, 92, 0], yaw: .14 },
      { s: junkSail(K, r, null, { W: 37, H: 23, ribs: 3, pw: 250, ph: 150, nu: 6, belly: 6, spar: 1.2, sparTone: timber, art: arts[1] }), at: [2.7, 121, 0], yaw: .2 },
      { s: junkSail(K, r, foreTop, { W: 42, H: 44, ribs: 5, pw: 320, ph: 300, nu: 7, belly: 7.5, spar: 1.35, sparTone: timber, art: arts[2] }), at: [.7, 35, 0], yaw: -.12 },
      { s: junkSail(K, r, foreTop, { W: 30, H: 18, ribs: 3, pw: 210, ph: 126, nu: 6, belly: 5, spar: 1.1, sparTone: timber, art: arts[3] }), at: [1.05, 57.5, 0], yaw: -.06 },
      { s: junkSail(K, r, null, { W: 38, H: 35, ribs: 4, pivot: .42, pw: 250, ph: 232, nu: 7, belly: 6.5, spar: 1.25, sparTone: timber, art: arts[4] }), at: [-21.5, 97, 0], yaw: .3 },
    ];
    // Cages hang from the yard arms on chains.
    const cage = (parent, x, y, z, bright) => { const p = part(parent); on(p, () => {
      chain(D, [[0, 0, 0], [0, -1.6, 0], [0, -3.2, 0], [0, -4.8, 0]], 1); D.cone(3.2, 2.2, 6, P.iron, 0, -5.6, 0); D.cyl(3.1, 3.1, .7, 6, P.iron, 0, -13.2, 0);
      for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; D.rod([Math.cos(a) * 2.9, -6.4, Math.sin(a) * 2.9], [Math.cos(a) * 2.9, -13, Math.sin(a) * 2.9], .34, P.iron, 3); }
      if (bright) G.orb(1.7, lure, 0, -10.6, 0, 1, 1.3, 1); else { D.orb(1.5, P.bone, 0, -9, .2); D.box(2.2, 3, 1.6, P.bone, 0, -11.2, 0); }
    }); return { p, x, y, z, ph: x * .3 + y }; };
    const cages = [cage(sails[0].s.part, 18.5, -1.4, 2, true), cage(sails[0].s.part, -34.5, 14.6, 2, false), cage(sails[2].s.part, -27, 11.6, 2, false), cage(sails[4].s.part, -20, 7.6, 2, true)];
    const flagArt = (base, band) => (g, w, h) => paintCloth(g, w, h, r, { base, band, bandAt: .36, bandW: .28, rag: .45, fork: .25, panels: 1 }), tint = c => ({ tone: () => c });
    // At the main mast head: a crew's great flag on a staff of its own, or the long red pennant.
    if (crew) {
      S.rod([2.8, 134, 0], [2.8, 156, 0], .75, timber, 4, .45); S.orb(1.1, crew.trim, 2.8, 156.7, 0);
      K.cloth({ part: K.root, nu: 9, nv: 5, rect: K.paint(246, 164, (g, w, h) => paintFlag(g, w, h, crew, r, { rag: .08 })), tone: flagTone(crew), at: pennant(2.8, 144, 0, 37, 24, { taper: .04, waves: 4.5 }), fray: u => u * u, wear: .05, fixed: true });
    } else K.cloth({ part: K.root, nu: 9, nv: 2, rect: K.paint(190, 40, flagArt(red, top)), ...tint(red), at: pennant(2.8, 134, 0, 40, 8, { taper: .3 }), fray: u => u * u, wear: .08, fixed: true });
    K.cloth({ part: foreTop, nu: 9, nv: 2, rect: K.paint(190, 40, flagArt(top, red)), ...tint(top), at: pennant(1.2, 62.4, 0, 32, 7, { taper: .3, phase: 2 }), fray: u => u * u, wear: .08 });
    K.cloth({ part: K.root, nu: 9, nv: 2, rect: K.paint(190, 40, flagArt(red, crew ? crew.trim : P.bone)), ...tint(red), at: pennant(-21.2, 108, 0, 32, 7, { taper: .3, phase: 4 }), fray: u => u * u, wear: .08, fixed: true });
    // The ensign on the stern castle and the two banners under its gallery: a crew's flag and emblem, or the noose.
    if (crew) {
      S.rod([-49, 74, 0], [-49, 84.6, 0], .6, timber, 4, .4); S.orb(1, crew.trim, -49, 85.2, 0);
      K.cloth({ part: K.root, nu: 9, nv: 5, rect: K.paint(246, 164, (g, w, h) => paintFlag(g, w, h, crew, r, { rag: .08 })), tone: flagTone(crew), at: pennant(-49, 72.4, 0, 34, 22, { taper: .04, waves: 4.5, phase: 1 }), fray: u => u * u, wear: .05, fixed: true });
      for (const z of [-8, 8]) K.cloth({ part: K.root, nu: 3, nv: 8, rect: K.paint(80, 200, (g, w, h) => paintCloth(g, w, h, r, { base: red, sigil: crew.emblem, ink: crew.ink, er: .42, ey: .3, rag: .22, holes: 2, panels: 1, band: crew.trim, bandAt: .7, bandW: .08 })), ...tint(red), at: banner(-69.9, 32, z, 0, 1, 8.4, 21, { phase: z }), wear: .16 });
    } else {
      K.cloth({ part: K.root, nu: 9, nv: 4, rect: K.paint(230, 124, (g, w, h) => paintCloth(g, w, h, r, { base: sootCloth, emblem: 'noose', ink, accent: red, er: .38, ex: .4, ey: .44, rag: .14, fork: .2, holes: 4, panels: 3 })), ...tint(sootCloth), at: pennant(-49, 72, 0, 34, 18, { taper: .1, waves: 5, phase: 1 }), fray: u => u * u, wear: .14 });
      for (const z of [-8, 8]) K.cloth({ part: K.root, nu: 3, nv: 8, rect: K.paint(80, 200, (g, w, h) => paintCloth(g, w, h, r, { base: red, emblem: device, ink: sootCloth, accent: P.bone, er: .36, ey: .34, rag: .22, holes: 3, panels: 1, band: sootCloth, bandAt: .7, bandW: .08 })), ...tint(red), at: banner(-69.9, 32, z, 0, 1, 8.4, 21, { phase: z }), wear: .16 });
    }
    const rudder = part(); D.on(rudder, () => { D.plate([[1, 5], [-14, 3.5], [-16, -12], [-1, -13]], 1.8, timber, 0, 0, 0); D.box(2.2, 20, 2.2, P.iron, 0, 3, 0); });
    const foam = part();
    D.on(foam, () => { for (const k of [-1, 1]) { D.geo(new T.ConeGeometry(3.2, 32, 4, 1), '#f3fbf6', -14, 0, k * 7.4, 0, k * -.28, PI / 2, 1, 1, .36); D.orb(3.2, '#ffffff', .5, .1, k * 2.6, 1, .5, 1); } });
    K.smoke(-47, 40, 6, 7.5, .66, 6); K.smoke(18, 16, -5, 6, .33, 5);
    K.fire(-44, 28.6, 12, 5, e => e.hp < .33 ? 1 : 0); K.fire(8, 12, -7, 4.4, e => e.hp < .33 ? .9 : 0); K.fire(40, 16, 6, 3.6, e => e.hp < .5 ? .8 : 0);
    return { length: 150, depth: 96, tick(e, t) {
      const fall = e.fall, yaw = clamp(e.wz * .6, -.5, .5) - e.heel * .8;
      foreTop.pose(30.8, 44, 0, fall * 1.3, 0, fall * -.2); foreRig.pose(0, 0, 0, 0, 0, 0, fall > .04 ? 0 : 1);
      sails.forEach((o, i) => { o.s.part.pose(o.at[0], o.at[1], o.at[2], 0, yaw + o.yaw + Math.sin(t * .42 + i) * .03, 0); o.s.part.sway(e); });
      for (const o of ports) {
        const live = !e.side || e.side === o.k, open = e.open, out = -3.4 + open * 4.4 - (live ? e.firing : 0) * 2.6;
        o.lid.pose(o.x, 11.3, o.z + o.k * .5, -o.k * open * 1.9, 0, 0); o.piece.pose(o.x, 9.3, o.z + o.k * out, 0, -o.k * PI / 2, 0);
      }
      for (const l of lamps) l.p.pose(l.x, l.y, l.z, Math.sin(t * 1.5 + l.ph) * .16 + e.heel * 1.4, 0, Math.sin(t * 1.2 + l.ph) * .12 + clamp(e.speed * .003, 0, .2));
      bait.pose(101, 47.4, 0, Math.sin(t * 1.1) * .2 + e.heel * 1.6, 0, Math.sin(t * .9 + 1) * .24 + clamp(e.speed * .004, 0, .3));
      for (const c of cages) c.p.pose(c.x, c.y, c.z, Math.sin(t * 1.3 + c.ph) * .2, 0, Math.sin(t * 1.05 + c.ph * 2) * .22);
      for (const n of nooses) n.p.pose(14, 33.4, n.z, Math.sin(t * 1.4 + n.z) * .22 + e.heel * 1.2, 0, Math.sin(t * 1.1 + n.z) * .14);
      rudder.pose(-66.6, 6, 0, 0, clamp(e.turn * .8, -.6, .6), 0);
      const f = clamp(e.speed / 55, 0, 1.2) * (1 + .1 * Math.sin(t * 3.7));
      foam.pose(68, .2, 0, 0, 0, 0, .3 + f, f > .02 ? .6 + f * .5 : 0, .5 + f * .8);
    } };
  };

  // ---- the sea fort: a round tower on rock stacks, a gun deck on stilts, a beacon, a dock --------------------------------
  BUILD.fort = (K, r) => {
    const { S, D, G, T, part, on, mix } = K;
    const crew = K.crew, device = pick(r, EMBLEMS), ownTile = pick(r, ['#2f6068', '#7a2c22', '#3d3b47']), ownCloth = pick(r, [P.blood, '#c9952c', '#27424a']), timber = '#5f4735', dark = '#3a2c25';
    // A crew's fort: the roof is tiled in a deep shade of its colour, the cloth is the colour, the bands and the roof's collar its trim.
    const tile = crew ? mix(crew.main, '#241d1f', .3) : ownTile, cloth = crew ? crew.main : ownCloth, ink = crew ? crew.ink : cloth === '#c9952c' ? P.pitch : P.bone, second = crew ? crew.trim : ink;
    S.jitter = D.jitter = .11;
    // Worn rock: a ball of facets pushed in and out, dark where the sea wets it, green on top.
    const rockGeo = seed => { const g = new T.IcosahedronGeometry(1, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719 + seed) * 43758.5453, k = .8 + .36 * (n - Math.floor(n)); p.setXYZ(i, x * k, y * k, z * k); } return g; };
    const rock = (x, y, z, sx, sy, sz, top) => S.geo(rockGeo(r() * 99), (px, py) => py < 1.4 ? '#3f4447' : py > top ? P.moss : py > top - 2.6 ? mix(P.stone, P.moss, .45) : P.stone, x, y, z, 0, r() * 6, 0, sx, sy, sz);
    rock(0, -2, 0, 31, 15, 28, 11.4); rock(-17, -3, 13, 17, 14, 15, 9.4); rock(17, -4, -12, 16, 13, 14, 7.4); rock(8, -5, 20, 14, 10, 12, 3.8);
    rock(40, -4, -40, 8, 7, 7, 2.2); rock(-30, -4, -32, 10, 8, 9, 3); rock(53, -5, 36, 6, 6, 6, .8); rock(-53, -4, -6, 7, 7, 6, 2); rock(-22, -5, 50, 6, 6, 7, .8);
    S.cyl(21.5, 23.5, 3.4, 9, '#77746e', -3, 11.6, 0);
    // The tower: courses of stone, lit slits, a door to the gun deck, a timber hoarding under the eaves.
    const tx = -5, tz = -1;
    S.cyl(15, 16.8, 30, 10, (px, py) => Math.floor(py / 3.75) % 2 ? '#928e86' : '#7c7871', tx, 28.3, tz); S.cyl(17.3, 17.8, 1.8, 10, '#5f5c58', tx, 14.2, tz); S.cyl(15.7, 15.7, 1.2, 10, '#5f5c58', tx, 31, tz);
    for (let i = 0; i < 10; i++) { const a = (i + .5) / 10 * TAU, nx = Math.cos(a), nz = Math.sin(a), y = i % 2 ? 37 : 23.5, rad = 16.9 - (y - 13.3) * .06; K.pane(tx + nx * rad, y, tz + nz * rad, 1.7, 5.4, nx, nz); }
    S.box(1.4, 8.4, 6, P.pitch, tx + 16.3, 17.5, tz); G.box(.6, 6, 3.6, P.lamp, tx + 16.9, 16.8, tz);
    for (let i = 0; i < 10; i++) { const a = i / 10 * TAU, c = Math.cos(a), s = Math.sin(a); S.rod([tx + c * 14.8, 38, tz + s * 14.8], [tx + c * 20.2, 42.6, tz + s * 20.2], .9, dark, 4); }
    S.cyl(20.8, 20.2, 6.6, 10, timber, tx, 45.8, tz); S.cyl(21.6, 21.6, 1.1, 10, dark, tx, 42.7, tz);
    for (let i = 0; i < 10; i++) { const a = (i + .5) / 10 * TAU, nx = Math.cos(a), nz = Math.sin(a); if (i % 3) K.pane(tx + nx * 19.6, 46, tz + nz * 19.6, 3.6, 2.6, nx, nz, i % 2 ? P.lamp : P.ember, dark); else S.box(1, 3.4, 4.6, dark, tx + nx * 19.8, 46, tz + nz * 19.8, 0, Math.atan2(-nz, nx)); }
    const cap = part();
    D.on(cap, () => { D.cyl(.7, 24, 25, 10, (px, py) => Math.floor(py / 3.1) % 2 ? tile : mix(tile, '#000000', .22), 0, 12.5, 0); D.cyl(24.4, 24.4, 1.1, 10, P.bone, 0, .3, 0); D.orb(1.9, P.gold, 0, 25.6, 0); D.rod([0, 25, 0], [0, crew ? 46.2 : 38, 0], .65, dark, 4); if (crew) D.orb(.9, crew.trim, 0, 46.6, 0);
      for (let i = 0; i < 10; i++) { const a = (i + .5) / 10 * TAU; D.rod([Math.cos(a) * 24.3, .5, Math.sin(a) * 24.3], [Math.cos(a) * .9, 24.8, Math.sin(a) * .9], .7, mix(tile, '#000000', .45), 4, .4); }
      D.cyl(12, 13.2, 1.2, 10, crew ? crew.trim : mix(tile, '#ffffff', .2), 0, 12.6, 0); });
    const art = (base, extra) => (g, w, h) => paintCloth(g, w, h, r, { base, panels: 2, ...extra }), tint = c => ({ tone: () => c });
    // Over the roof: a crew's flag, or a plain pennant. Down the tower: a banner with the emblem.
    if (crew) K.cloth({ part: cap, nu: 8, nv: 4, rect: K.paint(180, 120, (g, w, h) => paintFlag(g, w, h, crew, r, { rag: .08 })), tone: flagTone(crew), at: pennant(0, 36.4, 0, 29, 19, { taper: .04, waves: 4.5 }), fray: u => u * u, wear: .05, fixed: true });
    else K.cloth({ part: cap, nu: 8, nv: 3, rect: K.paint(120, 44, art(cloth, { band: ink, bandAt: .36, bandW: .28, rag: .4, fork: .25 })), ...tint(cloth), at: pennant(0, 36.4, 0, 26, 8, { taper: .25 }), fray: u => u * u, wear: .1 });
    K.cloth({ part: K.root, nu: 3, nv: 8, rect: K.paint(90, 150, art(cloth, { ...(crew ? { sigil: crew.emblem } : { emblem: device }), ink, accent: P.gold, er: crew ? .42 : .4, ey: crew ? .33 : .36, rag: .16, holes: 2, band: second, bandAt: .74, bandW: .07 })), ...tint(cloth), at: banner(tx + 3, 41.6, tz + 17.4, 1, 0, 10, 23, { phase: 1 }), wear: .1 });
    // The gun deck on its piles: four guns behind a palisade of sharpened stakes.
    S.box(37, 1.5, 43, P.deck, 33, 12.6, 0); for (const z of [-14, -7, 0, 7, 14]) S.box(37.2, .4, .5, timber, 33, 13.45, z);
    for (const x of [20, 34, 48]) for (const z of [-18.5, 0, 18.5]) { S.rod([x, -8, z], [x, 12, z], 1.5, timber, 5); if (x < 48) S.rod([x, 1, z], [x + 14, 11, z], .75, dark, 4); if (z < 18) S.rod([x, 10.5, z], [x, 2, z + 18.5], .75, dark, 4); }
    const guns = [[46, -15], [48.5, -5], [48.5, 5], [46, 15]].map(([x, z]) => { const yaw = -z * .022, p = part(); D.on(p, () => K.gun(D, 9.5, 1.7, true)); K.flash(x + Math.cos(yaw) * 9, 16, z - Math.sin(yaw) * 9, Math.cos(yaw), .06, -Math.sin(yaw), 5.4); return { p, x, z, yaw }; });
    for (let z = -21; z <= 21; z += 2.3) if (guns.every(o => Math.abs(o.z - z) > 2.7)) S.rod([51.4, 11.4, z], [51.6 + r() * .8, 18.4 + r() * 3, z], 1.05, r() < .5 ? timber : dark, 4, .12);
    for (const k of [-1, 1]) for (let x = 17; x < 51; x += 2.4) S.rod([x, 11.4, k * 21.4], [x, 18 + r() * 3, k * (21.5 + r() * .8)], 1.05, r() < .5 ? timber : dark, 4, .12);
    K.figure(S, 40, 13.4, -9.6, .2, { coat: P.soot, hat: 'horns', sash: cloth }); K.figure(S, 38, 13.4, 9.6, -.3, { coat: '#5a3030', hat: 'band', sash: P.bone, hands: [[2.2, 6, 2], [1, 3.6, -2.2]] });
    for (let i = 0; i < 4; i++) S.orb(1.3, P.iron, 33 + (i % 2) * 2.4, 14.4, -1 + (i >> 1) * 2.4); S.orb(1.3, P.iron, 34.2, 16.1, .2); K.barrel(S, 24, 13.4, 15, 2.2, 4.8); K.barrel(S, 27.6, 13.4, 16.6, 1.8, 4, P.pale); K.crate(S, 24, 13.4, -15, 3.8, .3);
    S.rod([19, 13, -18], [19, 44, -18], .9, dark, 5, .6); S.orb(1.2, P.gold, 19, 44.4, -18);
    if (crew) K.cloth({ part: K.root, nu: 8, nv: 4, rect: K.paint(210, 140, (g, w, h) => paintFlag(g, w, h, crew, r, { rag: .08 })), tone: flagTone(crew), at: pennant(19, 38.4, -18, 23, 15, { taper: .04, waves: 4.5, phase: 3 }), fray: u => u * u, wear: .05, fixed: true });
    else K.cloth({ part: K.root, nu: 8, nv: 4, rect: K.paint(210, 120, art(cloth, { emblem: device, ink, accent: P.gold, er: .38, ex: .4, ey: .46, rag: .12, fork: .2, holes: 2 })), ...tint(cloth), at: pennant(19, 40, -18, 24, 13, { taper: .1, waves: 5, phase: 3 }), fray: u => u * u, wear: .1 });
    // The beacon on its own stack, reached by a rope bridge.
    rock(-39, -3, 31, 15, 17, 14, 12.4); rock(-47, -5, 22, 9, 9, 9, 3);
    for (const a of [-1, 1]) for (const b of [-1, 1]) { S.rod([-39 + a * 4.6, 12.6, 31 + b * 4.6], [-39 + a * 2.8, 31, 31 + b * 2.8], .9, timber, 4); S.rod([-39 + a * 4.2, 16, 31 + b * 4.2], [-39 - a * 3.2, 27, 31 + b * 3.2], .55, dark, 4); }
    S.box(9, 1, 9, timber, -39, 31.4, 31); S.cyl(4.4, 2.8, 2.8, 7, P.iron, -39, 33.4, 31); G.cyl(3.8, 3.8, .6, 7, P.coal, -39, 34.7, 31);
    K.fire(-39, 34.8, 31, 4.4, e => e.alert ? 1.5 : .6);
    const span = K.sag([-19, 13.4, 12], [-31, 13.6, 24.6], 2.2, 6);
    span.forEach((p, i) => { if (i < 6) { const q = span[i + 1]; S.box(2.6, .5, 5, P.pale, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2, 0, .76, 0); } });
    for (const k of [-1, 1]) S.line(span.map(p => [p[0] + k * 1.8, p[1] + 3.4, p[2] + k * 1.7]), .4, P.rope, 4);
    // The dock, a hut against the tower, a lamp, and a skiff that rides at its mooring.
    S.box(8.4, .9, 36, P.pale, 10, 3.7, 40); for (const z of [28, 41, 54]) for (const x of [6.4, 13.6]) S.rod([x, -8, z], [x, 6, z], 1.1, timber, 5);
    S.box(5, .9, 14.5, timber, 6.6, 8.3, 20.4, -.7, .35, 0); K.barrel(S, 8.4, 4.1, 34, 1.9, 4.2); K.crate(S, 12, 4.1, 30, 3.2, .4); K.crate(S, 8, 4.1, 50, 2.8, .2, P.wood);
    S.box(10, 6.4, 8, timber, 9.5, 16.4, 10); S.box(11.6, .9, 10.6, tile, 9.5, 20.6, 10.6, .32); K.pane(9.5, 16.6, 14, 3.4, 3, 0, 1);
    S.rod([12.6, 4, 56], [12.6, 15, 56], .8, dark, 5); S.rod([12.6, 14.6, 56], [9.4, 15.6, 56], .6, dark, 4);
    const post = part(); K.lamp(post, 1.9, P.lamp, .4);
    const skiff = part();
    D.on(skiff, () => { K.hull(D, { L: 19, n: 8, beam: t => .3 + 3.4 * Math.pow(Math.sin(PI * Math.pow(t, .8)), .6), keel: () => 1.2, deck: () => 1, rail: t => 2.8 + 1.6 * Math.pow(Math.abs(2 * t - 1), 2), th: .5, waleW: .7, wale: () => .7, lip: .4, rakeBow: .3, rakeStern: .2,
      cols: { bottom: dark, lower: dark, wale: P.bone, upper: cloth, cap: P.pale, inner: P.wood, deck: P.deck } }); for (const x of [-4, 3]) D.box(1.6, .5, 5.6, P.pale, x, 2.3, 0); D.rod([-6, 2.9, 1.2], [6.5, 3.4, 2.6], .35, P.pale, 4); D.rod([-6, 2.9, -1.2], [6.5, 3.4, -2.6], .35, P.pale, 4); });
    S.line(K.sag([14, 4.2, 45], [18.6, 2.6, 46.4], 1, 3), .3, P.rope, 3);
    K.smoke(tx, 52, tz, 8, .66, 6); K.smoke(33, 15, 6, 5.5, .33, 5);
    K.fire(tx + 4, 47, tz + 15, 5, e => e.hp < .33 ? 1 : 0); K.fire(30, 13.6, -8, 4, e => e.hp < .33 ? .9 : 0); K.fire(tx - 12, 46, tz - 10, 4, e => e.hp < .5 ? .8 : 0);
    return { length: 110, depth: 44, life: 0, tick(e, t) {
      const fall = e.fall;
      cap.pose(tx + fall * 6, 49 - fall * 8, tz + fall * 4, fall * .55, 0, fall * -.4);
      for (const o of guns) { const back = e.firing * 2.8; o.p.pose(o.x - Math.cos(o.yaw) * back, 15.6, o.z + Math.sin(o.yaw) * back, 0, o.yaw, e.firing * .06); }
      post.pose(9.4, 15.4, 56, Math.sin(t * 1.5) * .16, 0, Math.sin(t * 1.2 + 1) * .14);
      skiff.pose(19.6, Math.sin(t * 1.2) * .45 - .2, 47, Math.sin(t * .9) * .07, 1.42 + Math.sin(t * .3) * .05, Math.sin(t * 1.3) * .05);
    } };
  };

  const SHEET = { raider: 512, corsair: 1024, flagship: 1024, fort: 512 };
  function build(T, kind, seed = 1, opts = {}) {
    if (!BUILD[kind] || !T) return null;
    seed = Math.abs(Math.round(seed)) % 99991 + 1;
    const K = workshop(T, seed, opts || {}, SHEET[kind]), r = rng(seed * 2654435 + kind.length * 97);
    const spec = BUILD[kind](K, r, seed);
    K.finish(spec);
    K.group.userData.ship = { kind, seed, length: spec.length }; if (K.crew) K.group.userData.ship.crew = K.crew.name;
    return { group: K.group, length: spec.length, update: (dt, s) => K.update(dt, s), dispose: K.dispose, info: () => ({ meshes: K.rock.children.length, triangles: K.S.triangles() + K.D.triangles() + K.G.triangles() + K.cloths.reduce((n, c) => n + c.tear.length, 0), moving: K.D.triangles() + K.G.triangles(), parts: K.parts.length }) };
  }
  globalThis.HushShips = { kinds: Object.keys(BUILD), has: kind => !!BUILD[kind], build, emblems: EMBLEMS, crewEmblems: SIGILS, patterns: PATTERNS, flag };
})();
