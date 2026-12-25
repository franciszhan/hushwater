// The opening: six painted pictures, each laid down stroke by stroke on its own canvas and then moved slowly under
// the camera, telling how the thirty lamps went out. Shown once (and again on a new voyage). Space or a click turns the
// page; Escape skips.
'use strict';
(function () {
  const PAGES = [
    { hold: 6.0, text: 'Thirty lamps once held the night over this water.' },
    { hold: 5.6, text: 'Under each of them, something great lay asleep.' },
    { hold: 5.6, text: 'Then the oil ran out. One by one, the lamps went dark.' },
    { hold: 5.8, text: 'And what slept opened its eyes.' },
    { hold: 5.6, text: 'One lamp-keeper is left. One small boat.' },
    { hold: 8.0, text: 'Fish, to live. Grow, to face what wakes. Light them again, one after the other, to the very last.' },
  ];
  const KEY = 'hushwater-intro';
  const W = 1600, H = 900, TAU = Math.PI * 2;
  let open = null;

  let seed = 1;
  const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  const between = (a, b) => a + rnd() * (b - a);
  const ease = t => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
  const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
  const mix = (a, b, k) => { const x = hex(a), y = hex(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * Math.max(0, Math.min(1, k))).toString(16).padStart(2, '0')).join(''); };
  const ramp = (stops, t) => { let i = 0; while (i < stops.length - 2 && t > stops[i + 1][0]) i++; const [a, ca] = stops[i], [b, cb] = stops[i + 1]; return mix(ca, cb, (t - a) / (b - a)); };

  // One loaded brush: a handful of bristles that do not quite agree.
  function dab(g, x, y, angle, len, width, color, alpha = 1) {
    const c = Math.cos(angle), s = Math.sin(angle), bend = between(-.14, .14) * len;
    g.strokeStyle = color; g.lineCap = 'round';
    for (let i = 0; i < 4; i++) {
      const off = (i - 1.5) * width * .24, l = len * between(.6, 1);
      g.globalAlpha = alpha * between(.45, 1); g.lineWidth = width * between(.22, .5);
      const x0 = x - c * l / 2 - s * off, y0 = y - s * l / 2 + c * off;
      g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo(x0 + c * l / 2 - s * bend, y0 + s * l / 2 + c * bend, x0 + c * l, y0 + s * l); g.stroke();
    }
    g.globalAlpha = 1;
  }
  function plate(paint, n) {
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    seed = 9000 + n * 77;
    paint(c.getContext('2d'));
    return c;
  }
  function sky(g, horizon) {
    const stops = [[0, '#050a1e'], [.34, '#0c1c48'], [.62, '#1d3a72'], [.8, '#6a2f5c'], [.9, '#c6402c'], [.97, '#f08a3a'], [1, '#f6c46a']];
    g.fillStyle = '#081030'; g.fillRect(0, 0, W, H);
    for (let y = 0; y < horizon; y += 5) { g.fillStyle = ramp(stops, y / horizon); g.fillRect(0, y, W, 6); }
    for (let i = 0; i < 4200; i++) { const y = between(0, horizon), t = y / horizon; dab(g, between(-40, W + 40), y, between(-.05, .05) - (1 - t) * .12, between(30, 120), between(5, 18), ramp(stops, t + between(-.06, .06)), .5); }
  }
  function sea(g, horizon, glow) {
    const stops = [[0, glow], [.1, '#5a2a46'], [.3, '#163058'], [1, '#030a18']];
    for (let y = horizon; y < H; y += 5) { g.fillStyle = ramp(stops, (y - horizon) / (H - horizon)); g.fillRect(0, y, W, 6); }
    for (let i = 0; i < 2600; i++) {
      const t = Math.pow(rnd(), 1.5), y = horizon + t * (H - horizon);
      const warm = rnd() < .22 * (1 - t);
      dab(g, between(-40, W + 40), y, between(-.02, .02), 10 + t * between(30, 190), 2 + t * 9, warm ? mix('#f08a3a', '#c6402c', rnd()) : ramp(stops, t + between(-.12, .12)), warm ? .9 : .55);
    }
  }
  function dust(g, n, top) {
    for (let i = 0; i < n; i++) { const r = Math.pow(rnd(), 3) * 1.8 + .4; g.globalAlpha = between(.15, .8); g.fillStyle = rnd() < .2 ? '#ffd9a8' : '#dfe8ff'; g.beginPath(); g.arc(between(0, W), between(0, top), r, 0, TAU); g.fill(); }
    g.globalAlpha = 1;
  }

  // The lamps as they stand in the sky: a long winding figure, not a ring.
  const figure = (() => {
    const list = globalThis.HushWorld?.lampFigure?.(2.75) || Array.from({ length: 30 }, (_, i) => [i * 400, Math.sin(i) * 900]);
    const xs = list.map(p => p[0]), ys = list.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    const k = Math.min(1180 / Math.max(1, x1 - x0), 420 / Math.max(1, y1 - y0));
    return list.map((p, i) => [W / 2 + (p[0] - (x0 + x1) / 2) * k, 270 + (p[1] - (y0 + y1) / 2) * k, 2 + ((i * 7919) % 11) / 11 * 3.4]);
  })();
  function star(g, x, y, r, lit, time, i) {
    const flick = .82 + .18 * Math.sin(time * 1.7 + i * 2.3);
    if (lit > 0) {
      const glow = g.createRadialGradient(x, y, 0, x, y, r * 8);
      glow.addColorStop(0, 'rgba(255,224,160,' + (.6 * lit * flick).toFixed(3) + ')'); glow.addColorStop(1, 'rgba(255,190,120,0)');
      g.fillStyle = glow; g.fillRect(x - r * 8, y - r * 8, r * 16, r * 16);
      g.strokeStyle = 'rgba(255,240,205,' + (.7 * lit * flick).toFixed(3) + ')'; g.lineWidth = 1;
      if (r > 3) { g.beginPath(); g.moveTo(x - r * 6, y); g.lineTo(x + r * 6, y); g.moveTo(x, y - r * 6); g.lineTo(x, y + r * 6); g.stroke(); }
    }
    g.fillStyle = lit > 0 ? '#fff6dc' : 'rgba(150,170,200,.35)';
    g.beginPath(); g.arc(x, y, r * (.5 + .5 * lit), 0, TAU); g.fill();
  }
  function constellation(g, burning, time) {
    for (let i = 0; i < 30; i++) {
      const [x, y, r] = figure[i], lit = Math.max(0, Math.min(1, burning - i));
      if (i && lit > 0) {
        // (Fine lines that stop short of each star, as on a chart.)
        const [px, py] = figure[i - 1], dx = x - px, dy = y - py, d = Math.hypot(dx, dy) || 1, gap = 14;
        if (d > gap * 2) { g.strokeStyle = 'rgba(232,226,255,' + (.34 * lit).toFixed(3) + ')'; g.lineWidth = 1; g.beginPath(); g.moveTo(px + dx / d * gap, py + dy / d * gap); g.lineTo(x - dx / d * gap, y - dy / d * gap); g.stroke(); }
      }
      star(g, x, y, r, lit, time, i);
    }
  }

  // ---- the plates -------------------------------------------------------------------------------------------------
  const EYE = { x: 800, y: 420, rx: 470, ry: 215 };
  function hide(g) {
    // The flank of the sleeper: rows of shell scales, each edged, and the folds that run round the eye.
    g.fillStyle = '#06121c'; g.fillRect(0, 0, W, H);
    for (let row = 0; row < 17; row++) for (let col = -1; col < 23; col++) {
      const x = col * 78 + (row % 2) * 39 + between(-7, 7), y = row * 56 + between(-6, 6), d = Math.hypot((x - EYE.x) / 700, (y - EYE.y) / 420);
      const tone = mix(mix('#163a4a', '#2f6a68', rnd()), '#071019', d - .2);
      for (let k = 0; k < 9; k++) { const a = .25 + k / 8 * (Math.PI - .5); dab(g, x + Math.cos(a) * 36, y + Math.sin(a) * 30, a + Math.PI / 2, 30, 13, tone, .9); }
      dab(g, x, y + 32, 0, 46, 4, mix('#b8d8c0', '#0a1820', d * .9), .8);
      if (rnd() < .18) dab(g, x, y + 8, 1.57, 14, 9, mix('#d8622f', '#0a1820', d - .1), .9);
    }
    for (let ring = 0; ring < 6; ring++) {
      const k = 1.05 + ring * .11;
      for (const [from, to] of [[3.35, 6.05], [.3, 2.8]]) for (let i = 0; i < 110; i++) {
        const u = i / 109, a = from + (to - from) * u, swell = Math.sin(u * Math.PI);
        if (rnd() < .2 + ring * .07) continue;
        dab(g, EYE.x + Math.cos(a) * EYE.rx * k + between(-7, 7), EYE.y + Math.sin(a) * EYE.ry * (k + ring * .04) + between(-7, 7), Math.atan2(Math.cos(a) * EYE.ry, -Math.sin(a) * EYE.rx), between(18, 52), 2 + swell * (12 - ring * 1.4), mix(rnd() < .5 ? '#6a9a90' : '#2a5a60', '#06121a', ring / 7), .85);
      }
    }
    // barnacles and old growth, thick toward the corners
    for (let i = 0; i < 240; i++) { const side = rnd() < .5 ? -1 : 1, x = EYE.x + side * between(470, 760), y = EYE.y + between(-260, 300), r = between(4, 16); for (let k = 0; k < 7; k++) { const a = k / 7 * TAU; dab(g, x + Math.cos(a) * r, y + Math.sin(a) * r * .8, a + 1.57, r * 1.1, r * .45, mix('#c8c0a0', '#1a2e34', between(.3, .95)), .85); } }
  }
  // Shut: a heavy lid that sags over the whole width, creased above, with a fringe of bristles along its edge.
  let shutPlate = null;
  function shut(g) {
    const edge = u => [EYE.x - EYE.rx + u * EYE.rx * 2, EYE.y + Math.sin(u * Math.PI) * 92 - 14];
    for (let i = 0; i < 2600; i++) { const u = rnd(), [x, y] = edge(u), up = Math.pow(rnd(), .8) * Math.sin(u * Math.PI) * 250; dab(g, x + between(-10, 10), y - up, Math.cos(u * Math.PI) * .42 + between(-.08, .08), between(26, 80), between(6, 17), mix(mix('#2c5a5c', '#7aa890', rnd() * rnd()), '#08151c', up / 260 + (up > 90 && up < 108 || up > 170 && up < 184 ? .7 : 0)), .9); }
    for (let i = 0; i <= 160; i++) { const u = i / 160, [x, y] = edge(u), a = Math.cos(u * Math.PI) * .42; dab(g, x, y, a, 26, 16, '#02070a', 1); dab(g, x, y - 12, a, 30, 5, '#c8b890', .7); }
    for (let i = 0; i < 150; i++) { const u = rnd(), [x, y] = edge(u); dab(g, x, y + 20, 1.57 + (u - .5) * 1.5 + between(-.15, .15), between(18, 52) * (.4 + Math.sin(u * Math.PI)), between(3, 7), mix('#04090c', '#4a6a60', rnd() * rnd()), .95); }
  }

  function iris(g) {
    const R = 250, stops = [[0, '#fff0b0'], [.3, '#f0a020'], [.62, '#c4381c'], [.86, '#5a0e14'], [1, '#120408']];
    g.fillStyle = '#1a0a10'; g.beginPath(); g.arc(EYE.x, EYE.y, R * 1.9, 0, TAU); g.fill();
    for (let i = 0; i < 900; i++) { const a = rnd() * TAU, r = between(R, R * 1.85); dab(g, EYE.x + Math.cos(a) * r, EYE.y + Math.sin(a) * r, a, between(20, 80), between(4, 14), mix('#3a1420', '#8a5a4a', rnd() * (1 - (r - R) / R)), .7); }
    const disc = g.createRadialGradient(EYE.x, EYE.y, 0, EYE.x, EYE.y, R);
    for (const [at, c] of stops) disc.addColorStop(at, c);
    g.fillStyle = disc; g.beginPath(); g.arc(EYE.x, EYE.y, R, 0, TAU); g.fill();
    for (let i = 0; i < 2200; i++) { const a = rnd() * TAU, r = Math.sqrt(rnd()) * R; dab(g, EYE.x + Math.cos(a) * r, EYE.y + Math.sin(a) * r, a + between(-.1, .1), between(12, 64), between(1.5, 6), ramp(stops, r / R + between(-.22, .16)), .85); }
    g.fillStyle = '#050204'; g.beginPath(); g.moveTo(EYE.x, EYE.y - R * .92); g.quadraticCurveTo(EYE.x + 56, EYE.y, EYE.x, EYE.y + R * .92); g.quadraticCurveTo(EYE.x - 56, EYE.y, EYE.x, EYE.y - R * .92); g.fill();
    for (let i = 0; i < 80; i++) { const t = between(-.85, .85), side = rnd() < .5 ? -1 : 1; dab(g, EYE.x + side * 28 * (1 - t * t), EYE.y + t * R, 1.57 - side * t * .25, between(16, 44), 3, '#ffd070', .7); }
    g.fillStyle = 'rgba(255,250,235,.92)'; g.beginPath(); g.ellipse(EYE.x - 92, EYE.y - 96, 30, 19, -.6, 0, TAU); g.fill();
    g.beginPath(); g.ellipse(EYE.x - 48, EYE.y - 126, 9, 6, -.6, 0, TAU); g.fill();
  }
  function lampPlate(g) {
    g.fillStyle = '#050a16'; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 2600; i++) dab(g, between(0, W), between(0, H), between(1.2, 1.9), between(30, 130), between(6, 22), mix('#08122a', '#1c3058', rnd() * rnd()), .6);
    dust(g, 260, H);
    const x = 800;
    // The iron post and the cage of the lamp, painted plane by plane.
    for (let i = 0; i < 700; i++) { const y = between(600, H + 40), lit = rnd(); dab(g, x + between(-24, 24), y, 1.57 + between(-.03, .03), between(30, 90), between(5, 11), mix('#14100e', '#8a5a2a', lit * lit * (1 - (y - 600) / 330)), .9); }
    const brass = (px, py, a, len, wd, k) => dab(g, px, py, a, len, wd, mix('#2a1608', '#f0b860', k), .95);
    for (let i = 0; i < 260; i++) { brass(x + between(-150, 150), between(580, 610), between(-.03, .03), between(30, 80), 9, rnd() * rnd() + .1); brass(x + between(-130, 130), between(250, 280), between(-.03, .03), between(30, 70), 9, rnd() * rnd() + .1); }
    for (let i = 0; i < 420; i++) { const t = rnd(), w = 20 + t * 170, px = x + between(-w, w); brass(px, 130 + t * 120, Math.atan2(120, (px - x) * .9), between(16, 54), 8, rnd() * .55); }
    for (const off of [-126, -44, 44, 126]) for (let i = 0; i < 60; i++) brass(x + off + between(-5, 5), between(280, 580), 1.57, between(20, 70), 7, rnd() * (off < 0 ? .75 : .45));
    for (let i = 0; i < 40; i++) brass(x + Math.cos(i / 40 * Math.PI) * 36, 118 - Math.sin(i / 40 * Math.PI) * 44, i / 40 * Math.PI + 1.57, 20, 9, .5);
  }
  function profile(g) {
    sky(g, 720); dust(g, 520, 440); sea(g, 720, '#f08a3a');
    const coat = new Path2D('M440 900 C452 720 500 590 596 528 C634 505 662 500 680 470 L800 470 C818 500 846 505 884 528 C980 590 1028 720 1040 900 Z');
    g.save(); g.clip(coat);
    g.fillStyle = '#0c1024'; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 1600; i++) { const x = between(430, 1050), y = between(460, 900); dab(g, x, y, 1.57 + (x - 740) * .0016, between(30, 90), between(8, 18), mix('#101838', '#2c2a5a', rnd() * rnd()), .9); }
    // rows of eyed scales down the back
    for (let row = 0; row < 8; row++) for (let col = -5; col <= 5; col++) {
      const x = 740 + col * (44 + row * 8) + (row % 2) * 22, y = 566 + row * 46, near = Math.max(0, (x - 700) / 320);
      for (let k = 0; k < 8; k++) { const a = .2 + k / 7 * 2.74; dab(g, x + Math.cos(a) * 24, y + Math.sin(a) * 20, a + 1.57, 17, 6, mix(row % 3 === 1 ? '#c8402a' : '#e8d8b0', '#141830', .55 - near * .5), .95); }
      dab(g, x, y + 4, 1.57, 12, 9, mix('#f0a040', '#141830', .5 - near * .45), 1);
    }
    for (let i = 0; i < 260; i++) { const y = between(520, 900), x = 800 + (y - 480) * .55 + between(-14, 8); dab(g, x, y, 1.1, between(18, 56), between(3, 8), mix('#ffb060', '#c8402a', rnd()), .8); }
    g.restore();
    // neck and hair
    for (let i = 0; i < 520; i++) dab(g, 740 + between(-74, 74), between(376, 520), 1.57 + between(-.2, .2), between(30, 100), between(3, 7), mix('#04050c', '#4a4670', rnd() * rnd()), .95);
    // the woven hat, wide, with its lit rim
    for (let i = 0; i < 1500; i++) { const u = Math.sqrt(rnd()), a = between(-1, 1), x = 740 + a * u * 300, y = 236 + u * 168 + (1 - a * a) * 34 * u; dab(g, x, y, Math.atan2(170, a * 300), between(16, 60), between(3, 8), mix('#2a160e', '#d8943e', Math.max(0, a * .75) * u + between(-.05, .22)), .95); }
    for (let i = 0; i <= 120; i++) { const a = i / 60 - 1, x = 740 + a * 298, y = 404 + (1 - a * a) * 34; dab(g, x, y, -a * .23, 24, 9, a > .2 ? '#ffd089' : i % 7 < 3 ? '#b63a26' : '#3a1c12', 1); }
    for (let i = 0; i < 30; i++) dab(g, 740, 236 + between(-4, 10), between(0, 3.14), 26, 6, '#1c0e08', 1);
    // the lantern held out on its pole
    for (let i = 0; i < 90; i++) { const u = i / 89; dab(g, 930 + u * 200, 640 - u * 180, -.73, 26, 8, mix('#10090a', '#6a4022', u), 1); }
    for (let i = 0; i < 360; i++) { const a = rnd() * TAU, r = Math.sqrt(rnd()); dab(g, 1136 + Math.cos(a) * r * 48, 540 + Math.sin(a) * r * 66, 1.57 + Math.cos(a) * .3, between(12, 34), 8, mix('#fff2c0', '#e8761c', r), .95); }
    for (const off of [-50, -17, 17, 50]) for (let i = 0; i < 22; i++) { const v = rnd(); dab(g, 1136 + off * (.6 + .4 * Math.sin(v * Math.PI)), 476 + v * 130, 1.57 - off * .004 * (v - .5), 26, 4, '#1c0e06', .95); }
    for (let i = 0; i < 70; i++) { dab(g, between(1096, 1176), 474 + between(-6, 6), between(-.1, .1), 30, 9, '#241208', 1); dab(g, between(1104, 1168), 608 + between(-6, 6), between(-.1, .1), 26, 9, '#241208', 1); }
  }
  function open_sea(g) {
    sky(g, 610); dust(g, 700, 470); sea(g, 610, '#f6c46a');
    // far rocks against the light
    for (let i = 0; i < 520; i++) { const which = rnd(), cx = which < .5 ? 180 : which < .8 ? 1350 : 1500, x = cx + between(-1, 1) * (which < .5 ? 190 : 90), h = (1 - Math.pow(Math.abs(x - cx) / (which < .5 ? 200 : 100), 2)) * (which < .5 ? 70 : 46); dab(g, x, 608 - rnd() * Math.max(0, h), 1.3 + between(-.3, .3), between(12, 34), between(6, 14), mix('#0c0a1c', '#4a1c38', rnd() * rnd()), 1); }
  }
  function boatShape(g, x, y, s, time) {
    g.save(); g.translate(x, y + Math.sin(time * .9) * 2); g.scale(s, s);
    const glow = g.createRadialGradient(52, -52, 0, 52, -52, 150);
    glow.addColorStop(0, 'rgba(255,190,90,.55)'); glow.addColorStop(1, 'rgba(255,150,60,0)');
    g.fillStyle = glow; g.fillRect(-98, -202, 300, 300);
    g.fillStyle = '#07040c';
    g.beginPath(); g.moveTo(-86, -8); g.bezierCurveTo(-40, 28, 44, 28, 92, -16); g.bezierCurveTo(50, -2, -30, 2, -86, -8); g.fill();
    g.beginPath(); g.moveTo(-22, -2); g.quadraticCurveTo(-26, -40, -8, -46); g.quadraticCurveTo(10, -42, 12, -2); g.fill();
    g.beginPath(); g.moveTo(-42, -46); g.lineTo(28, -46); g.lineTo(-7, -68); g.fill();
    g.strokeStyle = '#07040c'; g.lineWidth = 3; g.lineCap = 'round';
    g.beginPath(); g.moveTo(44, -4); g.quadraticCurveTo(50, -60, 56, -62); g.moveTo(-6, -30); g.lineTo(-92, 26); g.stroke();
    const keep = seed; seed = 311;
    for (let i = 0; i < 90; i++) { const u = rnd(), x = -82 + u * 170, lip = -9 + Math.sin(u * Math.PI) * 11 - u * 6, down = rnd(); dab(g, x, lip + down * 20 * Math.sin(u * Math.PI), (.5 - u) * .5, between(10, 26), 3, mix('#d8743a', '#140a14', down * 1.3 + Math.abs(u - .75)), .9); }
    for (let i = 0; i < 34; i++) { const u = rnd(); dab(g, -40 + u * 68, -47 - (1 - Math.abs(u - .5) * 2) * 19, (u - .5) * 1.1, 12, 3, mix('#1a0e10', '#ffc070', u * u), .95); }
    for (let i = 0; i < 26; i++) dab(g, between(2, 11), between(-40, -4), 1.5, between(8, 16), 2.5, mix('#c85a34', '#241020', rnd()), .9);
    seed = keep;
    g.fillStyle = '#ffe3a0'; g.beginPath(); g.ellipse(55, -50, 5, 7, 0, 0, TAU); g.fill();
    g.strokeStyle = 'rgba(255,190,100,.5)'; g.lineWidth = 2;
    for (let i = 0; i < 7; i++) { g.beginPath(); g.moveTo(52 - 14 + i * 2 + Math.sin(time * 2 + i) * 5, 12 + i * 9); g.lineTo(52 + 14 - i * 2 + Math.sin(time * 2 + i) * 5, 12 + i * 9); g.stroke(); }
    g.restore();
  }

  let plates = null;
  const painters = [open_sea, hide, lampPlate, hide, profile, open_sea];
  const painted = i => { plates ||= []; const same = i === 5 ? 0 : i === 3 ? 1 : i; return plates[same] ||= plate(painters[same], same); };
  let irisPlate = null;

  function eyelids(g, openness, time) {
    // The eye under its lids: the iris shows only between them.
    const gap = EYE.ry * openness;
    const lens = () => { g.beginPath(); g.moveTo(EYE.x - EYE.rx, EYE.y); g.quadraticCurveTo(EYE.x, EYE.y - gap * 2, EYE.x + EYE.rx, EYE.y); g.quadraticCurveTo(EYE.x, EYE.y + gap * 1.7, EYE.x - EYE.rx, EYE.y); g.closePath(); };
    if (openness > .01) {
      irisPlate ||= plate(iris, 41);
      g.save(); lens(); g.clip();
      g.fillStyle = '#12060a'; g.fillRect(0, 0, W, H);
      const look = Math.sin(time * .5) * 18;
      g.drawImage(irisPlate, look, 0);
      g.restore();
    }
    g.lineCap = 'round';
    g.strokeStyle = '#02060a'; g.lineWidth = 26; lens(); g.stroke();
    g.strokeStyle = 'rgba(232,214,170,.55)'; g.lineWidth = 4; lens(); g.stroke();
  }

  function scene(g, page, t, time) {
    const still = painted(page);
    // Every shot creeps: in, out or along.
    const [z0, z1, px, py] = [[1.04, 1.14, 0, -18], [1.16, 1.06, 30, 0], [1.02, 1.2, 0, 22], [1.04, 1.34, 0, 0], [1.18, 1.05, -46, 0], [1.22, 1.0, 0, 30]][page];
    const k = ease(t / PAGES[page].hold), z = z0 + (z1 - z0) * k;
    g.save();
    g.translate(W / 2 + px * (k - .5), H / 2 + py * (k - .5)); g.scale(z, z); g.translate(-W / 2, -H / 2);
    g.drawImage(still, 0, 0);
    if (page === 0) constellation(g, ease(t / 4.4) * 31, time);
    if (page === 1) { shutPlate ||= plate(shut, 57); const breath = 1 + .012 * Math.sin(time * .9); g.drawImage(shutPlate, EYE.x * (1 - breath), EYE.y * (1 - breath), W * breath, H * breath); g.fillStyle = 'rgba(2,8,16,' + (.34 + .14 * Math.sin(time * .9)).toFixed(3) + ')'; g.fillRect(-100, -100, W + 200, H + 200); }
    if (page === 2) {
      const flame = 1 - ease((t - .6) / 3.6), x = 800, y = 500;
      if (flame > .02) {
        const glow = g.createRadialGradient(x, y - 60, 0, x, y - 60, 620 * flame);
        glow.addColorStop(0, 'rgba(255,190,90,' + (.55 * flame).toFixed(3) + ')'); glow.addColorStop(1, 'rgba(255,140,60,0)');
        g.fillStyle = glow; g.fillRect(0, 0, W, H);
        const beat = Math.floor(time * 9);
        for (let i = 0; i < 130; i++) {
          const v = Math.abs(Math.sin((i + beat * 7) * 91.7) * 43758.5) % 1, u = ((i * .0731 + time * (.7 + v * .6)) % 1), side = (v - .5) * 2;
          const tall = 190 * flame, width = 52 * flame * Math.pow(Math.sin(Math.PI * Math.min(1, u * .85 + .12)), 1.2) * (1 - u * .5);
          const px = x + side * width + Math.sin(u * 5 - time * 6 + i) * 9 * u, py = y + 18 - u * tall;
          const heat = Math.max(0, 1 - Math.abs(side) * 1.3) * (1 - u);
          g.strokeStyle = heat > .5 ? '#fff0be' : heat > .22 ? '#ffbc48' : u > .7 ? '#a8301c' : '#ee6a1e';
          g.globalAlpha = .85 * (1 - u * .55); g.lineWidth = 3 + 11 * (1 - u) * flame; g.lineCap = 'round';
          g.beginPath(); g.moveTo(px, py); g.quadraticCurveTo(px - side * 7, py - 15, px - side * 4 + Math.sin(time * 8 + i) * 4, py - 30 * flame); g.stroke();
        }
        g.globalAlpha = 1;
      }
      const smoke = ease((t - 3) / 2);
      if (smoke > 0) { g.strokeStyle = 'rgba(170,180,200,' + (.4 * smoke).toFixed(3) + ')'; g.lineCap = 'round'; for (let s = 0; s < 3; s++) { g.lineWidth = 7 - s * 2; g.beginPath(); g.moveTo(x, y + 10); for (let i = 1; i < 26; i++) g.lineTo(x + Math.sin(i * .42 - time * 1.6 + s) * i * 1.9, y + 10 - i * 14 * smoke); g.stroke(); } }
    }
    if (page === 3) eyelids(g, ease((t - .5) / 2.6), time);
    if (page === 4) {
      const flick = .5 + .06 * Math.sin(time * 9) + .04 * Math.sin(time * 23);
      const glow = g.createRadialGradient(1136, 540, 0, 1136, 540, 420);
      glow.addColorStop(0, 'rgba(255,180,90,' + flick.toFixed(3) + ')'); glow.addColorStop(1, 'rgba(255,130,60,0)');
      g.globalCompositeOperation = 'lighter'; g.fillStyle = glow; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'source-over';
    }
    if (page === 5) {
      const back = ease((t - 2.6) / 1.4);
      for (let i = 0; i < 30; i++) star(g, figure[i][0], figure[i][1], figure[i][2], i ? 0 : back, time, i);
      boatShape(g, 790, 700, 1.9, time);
      if (back > 0) { const [sx, sy] = figure[0], d = ease((t - 3) / 2.4); g.strokeStyle = 'rgba(255,220,140,.55)'; g.setLineDash([3, 10]); g.lineWidth = 1.5; g.beginPath(); g.moveTo(894, 605); g.lineTo(894 + (sx - 894) * d, 605 + (sy - 605) * d); g.stroke(); g.setLineDash([]); }
    }
    g.restore();
    // Weather over the glass.
    const rain = page === 2 ? ease(t / 4) * .5 : page === 3 ? 1 : 0;
    if (rain > 0) {
      g.strokeStyle = 'rgba(190,210,235,' + (.2 * rain).toFixed(3) + ')'; g.lineWidth = 1.5; g.beginPath();
      for (let i = 0; i < 300; i++) { const y = ((i * .7548 + time * (1.3 + (i % 5) * .12)) % 1) * (H + 120) - 60, x = ((i * .5698) % 1) * (W + 300) - y * .2; g.moveTo(x, y); g.lineTo(x - 10, y + 52); }
      g.stroke();
    }
    // Ash and motes drifting up through every shot.
    g.fillStyle = 'rgba(255,214,160,.5)';
    for (let i = 0; i < 40; i++) { const u = (i * .618 + time * (.012 + (i % 5) * .004)) % 1; g.globalAlpha = Math.sin(u * Math.PI) * .7; g.beginPath(); g.arc(((i * .381) % 1) * W + Math.sin(time * .6 + i) * 24, H - u * H, 1 + (i % 3), 0, TAU); g.fill(); }
    g.globalAlpha = 1;
    // Dark corners, and the cut: each picture comes up out of black and goes back into it.
    const edge = g.createRadialGradient(W / 2, H / 2, H * .35, W / 2, H / 2, W * .66);
    edge.addColorStop(0, 'rgba(0,0,0,0)'); edge.addColorStop(1, 'rgba(0,0,0,.7)');
    g.fillStyle = edge; g.fillRect(0, 0, W, H);
    const fade = Math.max(1 - ease(t / .9), page === 5 ? 0 : ease((t - (PAGES[page].hold - .7)) / .7));
    if (fade > 0) { g.fillStyle = 'rgba(0,0,0,' + fade.toFixed(3) + ')'; g.fillRect(0, 0, W, H); }
  }

  function show() {
    if (open) return;
    const root = document.createElement('div');
    root.id = 'hud-intro';
    root.style.cssText = 'position:fixed;inset:0;z-index:60;background:#000;cursor:pointer;opacity:1;transition:opacity 1.2s';
    root.innerHTML = '<canvas style="position:absolute;inset:0;width:100%;height:100%"></canvas>' +
      '<div style="position:absolute;left:50%;bottom:5%;transform:translateX(-50%);width:max-content;max-width:82vw;display:flex;gap:20px;align-items:center;padding:8px 40px;background:radial-gradient(ellipse,#000c 0%,#0007 55%,#0000 78%)">' +
      '<i style="flex:0 0 3px;align-self:stretch;background:#c8402a;border-radius:2px"></i>' +
      '<p style="margin:0;max-width:620px;color:#f4ecd8;font:300 16px/2 \'Century Gothic\',Avenir,Helvetica,sans-serif;letter-spacing:.2em;text-transform:uppercase;transition:opacity .7s;text-shadow:0 1px 8px #000"></p></div>' +
      '<span style="position:absolute;right:28px;bottom:18px;color:#f4ecd877;font:10px \'Century Gothic\',sans-serif;letter-spacing:.3em;text-transform:uppercase">Space · next&nbsp;&nbsp;&nbsp;Esc · skip</span>';
    root.insertAdjacentHTML('beforeend', '<b style="position:absolute;left:28px;top:20px;color:#f4ecd8aa;border:1px solid #f4ecd855;border-radius:3px;padding:4px 10px;font:10px sans-serif;letter-spacing:.3em;text-transform:uppercase">Placeholder opening</b>');
    document.body.appendChild(root);
    const canvas = root.querySelector('canvas'), g = canvas.getContext('2d'), line = root.querySelector('p');
    open = { root, page: -1, since: 0, last: null };
    const turn = now => {
      open.page++;
      if (open.page >= PAGES.length) return close();
      open.since = now;
      line.style.opacity = 0;
      const page = open.page;
      setTimeout(() => { if (open && open.page === page) { line.textContent = PAGES[page].text; line.style.opacity = 1; } }, page ? 420 : 40);
    };
    open.turn = turn;
    const frame = stamp => {
      if (!open || open.root !== root) return;
      const now = stamp / 1000;
      if (open.page < 0) turn(now);
      if (!open) return;
      open.last = now;
      const dpr = Math.min(devicePixelRatio || 1, 1.25), w = root.clientWidth, h = root.clientHeight;
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); }
      // The picture fills the window, cropped rather than squashed.
      const s = Math.max(w / W, h / H) * dpr;
      g.setTransform(s, 0, 0, s, (canvas.width - W * s) / 2, (canvas.height - H * s) / 2);
      const t = now - open.since;
      scene(g, open.page, t, now);
      if (t > PAGES[open.page].hold) turn(now);
      // (The next picture is painted while this one is still up, so no cut stalls.)
      else if (open.page < 5 && t > 2 && open.ready !== open.page) { open.ready = open.page; painted(open.page + 1); if (open.page === 2) irisPlate ||= plate(iris, 41); }
      if (open) requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }

  function close() {
    if (!open) return;
    const root = open.root;
    open = null;
    root.style.opacity = 0; root.style.pointerEvents = 'none';
    setTimeout(() => { root.remove(); plates = null; irisPlate = null; shutPlate = null; }, 1300);
    try { localStorage.setItem(KEY, '1'); } catch { /* shown again next time */ }
  }

  // While it is up, nothing reaches the sea underneath.
  for (const type of ['keydown', 'keyup', 'pointerdown', 'pointerup', 'mousedown', 'mouseup', 'click', 'wheel', 'contextmenu']) {
    window.addEventListener(type, event => {
      if (!open) return;
      if (event.type === 'keydown' && /^F\d+$/.test(event.code)) return;
      event.stopImmediatePropagation();
      if (event.cancelable) event.preventDefault();
      if (type === 'keydown' && event.code === 'Escape') close();
      else if ((type === 'keydown' && ['Space', 'Enter'].includes(event.code) && !event.repeat) || type === 'pointerdown') open.turn(open.last ?? performance.now() / 1000);
    }, { capture: true, passive: false });
  }

  globalThis.HushIntro = { show, close, get open() { return Boolean(open); } };
  let seen = false;
  try { seen = Boolean(localStorage.getItem(KEY)); } catch { seen = true; }
  if (!seen) {
    if (document.body) show(); else window.addEventListener('DOMContentLoaded', show);
  }
}());
