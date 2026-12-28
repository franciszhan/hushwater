// Play the seven-shot opening. The original paintings cover unsupported or stalled video playback.
// Shown once (and again on a new voyage). Space, Enter or a click turns the page; Escape skips.
'use strict';
(function () {
  const PAGES = [
    { hold: 6.5, text: 'Thirty lamps once held the night over this water.' },
    { hold: 6.0, text: 'Under each of them, something great lay asleep.' },
    { hold: 6.5, text: 'Then the oil ran out.' },
    { hold: 6.0, text: 'One by one, the lamps went dark.' },
    { hold: 6.5, text: 'And what slept opened its eyes.' },
    { hold: 7.0, text: 'One lamp-keeper is left. One small boat.' },
    { hold: 8.0, text: 'Fish to live. Grow to face what wakes. Light them again, to the very last.' },
  ];
  const KEY = 'hushwater-intro';
  const W = 1280, H = 720, TAU = Math.PI * 2;
  let open = null;

  // Deterministic PRNG for repeatable paintings.
  let seed = 1;
  const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  const between = (a, b) => a + rnd() * (b - a);
  const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
  const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
  const ease = (t) => { t = clamp01(t); return t * t * (3 - 2 * t); };

  function rgba(r, g, b, a) {
    return 'rgba(' + (clamp(r, 0, 255) | 0) + ',' + (clamp(g, 0, 255) | 0) + ',' + (clamp(b, 0, 255) | 0) + ',' + clamp01(a).toFixed(3) + ')';
  }
  function mixRgb(a, b, k) {
    k = clamp01(k);
    return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
  }
  function rampRgb(stops, t) {
    t = clamp01(t);
    if (!stops || !stops.length) return [0, 0, 0];
    if (stops.length === 1) return stops[0][1];
    let i = 0;
    while (i < stops.length - 2 && t > stops[i + 1][0]) i++;
    const a = stops[i], b = stops[i + 1];
    const span = Math.max(1e-5, b[0] - a[0]);
    return mixRgb(a[1], b[1], (t - a[0]) / span);
  }
  function radGrad(g, x0, y0, r0, x1, y1, r1) {
    const a0 = Math.max(0, Number.isFinite(r0) ? r0 : 0);
    const a1 = Math.max(a0 + 0.001, Number.isFinite(r1) ? r1 : a0 + 1);
    return g.createRadialGradient(x0, y0, a0, x1, y1, a1);
  }
  function makeCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w));
    c.height = Math.max(1, Math.round(h));
    return c;
  }

  // ---- painterly gouache/oil primitives (zero hard outlines, soft organic edges) ---------------------------------
  function softDisc(g, x, y, r, rgb, a0, a1) {
    r = Math.max(0.5, r);
    const gr = radGrad(g, x, y, 0, x, y, r);
    gr.addColorStop(0, rgba(rgb[0], rgb[1], rgb[2], a0));
    gr.addColorStop(0.55, rgba(rgb[0], rgb[1], rgb[2], a0 * 0.45));
    gr.addColorStop(1, rgba(rgb[0], rgb[1], rgb[2], a1 || 0));
    g.fillStyle = gr;
    g.beginPath();
    g.arc(x, y, r, 0, TAU);
    g.fill();
  }

  function gouacheWash(g, x, y, rx, ry, angle, rgb, alpha) {
    rx = Math.max(1, rx);
    ry = Math.max(1, ry);
    g.save();
    g.translate(x, y);
    g.rotate(angle || 0);
    g.scale(1, ry / rx);
    const gr = radGrad(g, 0, 0, rx * 0.15, 0, 0, rx);
    gr.addColorStop(0, rgba(rgb[0], rgb[1], rgb[2], alpha));
    gr.addColorStop(0.68, rgba(rgb[0], rgb[1], rgb[2], alpha * 0.72));
    gr.addColorStop(1, rgba(rgb[0], rgb[1], rgb[2], 0));
    g.fillStyle = gr;
    g.beginPath();
    g.arc(0, 0, rx, 0, TAU);
    g.fill();
    g.restore();
  }

  // Wide flat gouache brushstroke: overlapping dry-bristle ribbons with soft edges and pigment drift.
  function gouacheStroke(g, x, y, angle, len, width, rgb, alpha) {
    const l = Math.max(2, len), w = Math.max(1, width);
    const c = Math.cos(angle), s = Math.sin(angle);
    const bend = between(-0.08, 0.08) * l;
    g.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      const off = (i - 1) * w * 0.28;
      const shift = between(-10, 10);
      const sl = l * between(0.72, 1.05);
      const sw = Math.max(0.8, w * between(0.42, 0.72));
      const x0 = x - c * sl * 0.5 - s * off;
      const y0 = y - s * sl * 0.5 + c * off;
      const mx = x - s * (off + bend);
      const my = y + c * (off + bend);
      const x1 = x + c * sl * 0.5 - s * off;
      const y1 = y + s * sl * 0.5 + c * off;
      g.strokeStyle = rgba(rgb[0] + shift, rgb[1] + shift * 0.8, rgb[2] + shift * 0.7, alpha * between(0.45, 0.92));
      g.lineWidth = sw;
      g.beginPath();
      g.moveTo(x0, y0);
      g.quadraticCurveTo(mx, my, x1, y1);
      g.stroke();
    }
  }

  // Painted organic silhouette (filled in layered soft washes, never outlined).
  function paintPolygonWash(g, pts, baseRgb, rimRgb, rimDx, rimDy) {
    if (!pts || pts.length < 3) return;
    g.save();
    g.beginPath();
    g.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
    g.closePath();
    g.fillStyle = rgba(baseRgb[0], baseRgb[1], baseRgb[2], 1);
    g.fill();
    // Soft feathered edge pass so no vector razor seam shows.
    g.strokeStyle = rgba(baseRgb[0], baseRgb[1], baseRgb[2], 0.35);
    g.lineWidth = 4;
    g.lineJoin = 'round';
    g.stroke();
    if (rimRgb) {
      g.clip();
      g.translate(rimDx || 0, rimDy || 0);
      g.strokeStyle = rgba(rimRgb[0], rimRgb[1], rimRgb[2], 0.45);
      g.lineWidth = 7;
      g.stroke();
    }
    g.restore();
  }

  // Shared canvas-paper / oil-tooth texture tile painted once.
  let grainCanvas = null;
  function getGrain() {
    if (grainCanvas) return grainCanvas;
    grainCanvas = makeCanvas(256, 256);
    const g = grainCanvas.getContext('2d');
    if (!g) return grainCanvas;
    const keep = seed;
    seed = 4049;
    // Fine woven linen cross-grain + muted pigment speckles.
    for (let y = 0; y < 256; y += 3) {
      g.fillStyle = rgba(235, 224, 200, between(0.015, 0.045));
      g.fillRect(0, y, 256, 1);
    }
    for (let x = 0; x < 256; x += 4) {
      g.fillStyle = rgba(12, 16, 28, between(0.02, 0.05));
      g.fillRect(x, 0, 1, 256);
    }
    for (let i = 0; i < 650; i++) {
      const warm = rnd() < 0.45;
      g.fillStyle = warm ? rgba(245, 228, 198, between(0.03, 0.08)) : rgba(8, 12, 24, between(0.04, 0.1));
      const r = between(0.6, 2.2);
      g.beginPath();
      g.arc(between(0, 256), between(0, 256), r, 0, TAU);
      g.fill();
    }
    seed = keep;
    return grainCanvas;
  }

  // The thirty lamps in their real winding constellation from HushWorld (or safe fallback).
  const figure = (() => {
    let raw = null;
    try { raw = globalThis.HushWorld?.lampFigure?.(2.75); } catch { raw = null; }
    const list = Array.isArray(raw) && raw.length >= 30
      ? raw.slice(0, 30)
      : Array.from({ length: 30 }, (_, i) => [i * 380 + Math.cos(i * 0.7) * 140, Math.sin(i * 0.55) * 680 + Math.cos(i * 1.1) * 180]);
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (let i = 0; i < list.length; i++) {
      const p = list[i];
      const px = Number.isFinite(p?.[0]) ? p[0] : i * 40;
      const py = Number.isFinite(p?.[1]) ? p[1] : 0;
      if (px < x0) x0 = px;
      if (px > x1) x1 = px;
      if (py < y0) y0 = py;
      if (py > y1) y1 = py;
    }
    const spanX = Math.max(1, x1 - x0), spanY = Math.max(1, y1 - y0);
    const k = Math.min(960 / spanX, 275 / spanY);
    const cx = (x0 + x1) * 0.5, cy = (y0 + y1) * 0.5;
    return list.map((p, i) => {
      const px = Number.isFinite(p?.[0]) ? p[0] : 0;
      const py = Number.isFinite(p?.[1]) ? p[1] : 0;
      const r = 1.9 + (((i * 7919) % 13) / 13) * 2.5;
      return [W * 0.5 + (px - cx) * k, 215 + (py - cy) * k, r];
    });
  })();

  // ---- palette stops (deep Kurosawa indigo-blacks + single saturated vermilion/amber accent) ---------------------
  const SKY_DUSK = [
    [0.00, [4, 7, 18]],
    [0.34, [8, 17, 42]],
    [0.64, [18, 34, 68]],
    [0.80, [56, 32, 62]],
    [0.90, [168, 52, 34]],
    [0.96, [232, 118, 48]],
    [1.00, [248, 194, 108]],
  ];
  const SKY_NIGHT_BAND = [
    [0.00, [3, 6, 14]],
    [0.52, [7, 15, 34]],
    [0.78, [19, 30, 56]],
    [0.89, [78, 30, 44]],
    [0.95, [196, 58, 34]],
    [0.99, [242, 144, 58]],
    [1.00, [252, 206, 124]],
  ];
  const SEA_DARK = [
    [0.00, [222, 114, 52]],
    [0.09, [74, 34, 52]],
    [0.24, [16, 30, 56]],
    [0.58, [7, 15, 30]],
    [1.00, [3, 6, 14]],
  ];

  function paintSkyLayer(w, h, horizon, stops, cloudAmt, starCount, s) {
    const c = makeCanvas(w, h);
    const g = c.getContext('2d');
    if (!g) return c;
    seed = s;
    const grad = g.createLinearGradient(0, 0, 0, Math.max(1, horizon));
    for (let i = 0; i < stops.length; i++) {
      const [at, col] = stops[i];
      grad.addColorStop(clamp01(at), rgba(col[0], col[1], col[2], 1));
    }
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);

    // Broad horizontal gouache sky texture (big shapes, soft blended pigments).
    for (let i = 0; i < 420; i++) {
      const y = between(0, horizon);
      const t = clamp01(y / Math.max(1, horizon));
      const col = rampRgb(stops, clamp01(t + between(-0.07, 0.07)));
      gouacheStroke(g, between(-60, w + 60), y, between(-0.04, 0.04), between(80, 260), between(12, 34), col, 0.34);
    }

    // Sweeping flat-shape cloud shelves, under-lit near the horizon band.
    const clouds = Math.round(28 * cloudAmt);
    for (let i = 0; i < clouds; i++) {
      const y = between(horizon * 0.16, horizon * 0.88);
      const t = clamp01(y / Math.max(1, horizon));
      const rx = between(110, 320), ry = between(16, 48);
      const cx = between(-80, w + 80);
      const body = mixRgb([7, 13, 28], [26, 34, 58], rnd() * 0.7);
      gouacheWash(g, cx, y, rx, ry, between(-0.04, 0.04), body, between(0.35, 0.7));
      if (t > 0.56) {
        const rim = mixRgb([196, 62, 36], [248, 168, 76], clamp01((t - 0.56) / 0.38));
        gouacheWash(g, cx + between(-20, 20), y + ry * 0.42, rx * 0.78, ry * 0.28, 0, rim, between(0.18, 0.42) * t);
      }
    }

    // Fine distant starfield high in the indigo zenith.
    for (let i = 0; i < starCount; i++) {
      const y = Math.pow(rnd(), 1.6) * horizon * 0.76;
      const x = between(0, w);
      const r = Math.pow(rnd(), 3.2) * 1.4 + 0.35;
      const warm = rnd() < 0.22;
      g.fillStyle = warm ? rgba(255, 224, 178, between(0.18, 0.65)) : rgba(210, 226, 255, between(0.12, 0.55));
      g.beginPath();
      g.arc(x, y, r, 0, TAU);
      g.fill();
    }
    return c;
  }

  function paintSeaLayer(w, h, horizon, seaStops, s) {
    const c = makeCanvas(w, h);
    const g = c.getContext('2d');
    if (!g) return c;
    seed = s;
    const seaH = Math.max(1, h - horizon);
    const grad = g.createLinearGradient(0, horizon, 0, h);
    for (let i = 0; i < seaStops.length; i++) {
      const [at, col] = seaStops[i];
      grad.addColorStop(clamp01(at), rgba(col[0], col[1], col[2], 1));
    }
    g.fillStyle = grad;
    g.fillRect(0, horizon, w, seaH);

    // Painterly horizontal oil brushstrokes that thicken toward the foreground.
    for (let i = 0; i < 460; i++) {
      const t = Math.pow(rnd(), 1.55);
      const y = horizon + t * seaH;
      const warm = rnd() < 0.26 * Math.pow(1 - t, 1.4);
      const col = warm
        ? mixRgb([242, 148, 62], [186, 54, 34], rnd())
        : rampRgb(seaStops, clamp01(t + between(-0.1, 0.1)));
      gouacheStroke(g, between(-60, w + 60), y, between(-0.015, 0.015), 28 + t * between(55, 210), 2.5 + t * 11, col, warm ? 0.48 : 0.42);
    }

    // Soft glowing horizon mist seam so sky and sea melt together like oil paint.
    const seam = g.createLinearGradient(0, horizon - 18, 0, horizon + 26);
    seam.addColorStop(0, rgba(244, 152, 74, 0));
    seam.addColorStop(0.45, rgba(244, 152, 74, 0.28));
    seam.addColorStop(1, rgba(16, 26, 48, 0));
    g.fillStyle = seam;
    g.fillRect(0, horizon - 18, w, 44);
    return c;
  }

  function paintHeadlands(w, h, horizon, leftScale, rightScale, s) {
    const c = makeCanvas(w, h);
    const g = c.getContext('2d');
    if (!g) return c;
    seed = s;
    const drawMass = (x0, x1, peakH, col) => {
      const pts = [[x0, horizon + 8]];
      const steps = 14;
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const arch = Math.sin(u * Math.PI);
        const crag = arch * peakH * (0.65 + 0.45 * Math.sin(u * 9.5 + s) * 0.5 + rnd() * 0.32);
        pts.push([x0 + (x1 - x0) * u, horizon + 2 - Math.max(0, crag)]);
      }
      pts.push([x1, horizon + 8]);
      paintPolygonWash(g, pts, col, [180, 74, 48], 0, 2);
      // Soft sea mist pooling at the cliff feet.
      gouacheWash(g, (x0 + x1) * 0.5, horizon + 2, Math.abs(x1 - x0) * 0.55, 16, 0, [48, 42, 68], 0.36);
    };
    if (leftScale > 0) drawMass(-40, 320 * leftScale, 68 * leftScale, [9, 12, 24]);
    if (rightScale > 0) drawMass(w - 310 * rightScale, w + 40, 52 * rightScale, [8, 11, 22]);
    return c;
  }

  // ---- Shot builders (each returns an object of pre-painted offscreen layers) ------------------------------------
  const EYE = { x: W * 0.5, y: H * 0.5, rx: 380, ry: 175 };

  function buildShot0() {
    // Shot 1: Wide dusk sea, distant headlands, thirty lamp-stars kindling overhead.
    const padX = 120, padY = 80;
    const horizon = 465 + padY * 0.5;
    return {
      padX, padY, horizon,
      sky: paintSkyLayer(W + padX, H + padY, horizon, SKY_DUSK, 0.65, 220, 101),
      land: paintHeadlands(W + padX, H + padY, horizon, 1.05, 0.85, 107),
      sea: paintSeaLayer(W + padX, H + padY, horizon, SEA_DARK, 113),
    };
  }

  function buildSleeperBody() {
    // Shared monumental underwater leviathan flank (used in Shot 2 & Shot 5).
    const c = makeCanvas(W + 120, H + 80);
    const g = c.getContext('2d');
    if (!g) return c;
    seed = 202;
    const ox = 60, oy = 40;
    const cx = EYE.x + ox, cy = EYE.y + oy;

    // Deep abyssal teal-black ground.
    const bg = g.createLinearGradient(0, 0, 0, c.height);
    bg.addColorStop(0, rgba(9, 26, 36, 1));
    bg.addColorStop(0.5, rgba(6, 16, 26, 1));
    bg.addColorStop(1, rgba(2, 6, 12, 1));
    g.fillStyle = bg;
    g.fillRect(0, 0, c.width, c.height);

    // Huge overlapping flat-shaped armored plates sweeping across the frame.
    for (let row = -1; row < 13; row++) {
      for (let col = -1; col < 17; col++) {
        const px = col * 92 + (row % 2) * 46 + between(-10, 10);
        const py = row * 68 + between(-8, 8);
        const dist = Math.hypot((px - cx) / 620, (py - cy) / 380);
        const shade = clamp01(dist * 0.78 + between(-0.08, 0.12));
        const plateCol = mixRgb(mixRgb([26, 62, 68], [46, 88, 84], rnd()), [5, 11, 18], shade);
        gouacheWash(g, px, py, 56, 40, between(-0.08, 0.08), plateCol, 0.88);
        // Soft sunlit/silted bottom rim of each scale (no hard line).
        const rimCol = mixRgb([124, 162, 146], [8, 18, 26], clamp01(dist * 0.92));
        gouacheStroke(g, px, py + 24, between(-0.06, 0.06), 54, 6, rimCol, 0.42);
        if (rnd() < 0.16) {
          gouacheWash(g, px + between(-12, 12), py + between(-6, 8), 14, 9, between(-0.3, 0.3), mixRgb([186, 88, 44], [10, 18, 26], shade), 0.35);
        }
      }
    }

    // Concentric heavy skin folds curving around the colossal eye socket.
    for (let ring = 0; ring < 5; ring++) {
      const k = 1.04 + ring * 0.12;
      const steps = 42;
      for (let i = 0; i < steps; i++) {
        const u = i / (steps - 1);
        const aTop = Math.PI * (1.06 + u * 0.88);
        const aBot = Math.PI * (0.08 + u * 0.84);
        const swell = Math.sin(u * Math.PI);
        const foldCol = mixRgb([76, 118, 112], [6, 14, 22], ring / 5.5);
        gouacheStroke(g, cx + Math.cos(aTop) * EYE.rx * k, cy + Math.sin(aTop) * EYE.ry * (k + ring * 0.04), aTop + Math.PI * 0.5, 42 + swell * 34, 8 + swell * 12, foldCol, 0.52);
        gouacheStroke(g, cx + Math.cos(aBot) * EYE.rx * k, cy + Math.sin(aBot) * EYE.ry * (k + ring * 0.03), aBot + Math.PI * 0.5, 40 + swell * 30, 7 + swell * 10, mixRgb(foldCol, [3, 8, 14], 0.45), 0.5);
      }
    }

    // Clusters of weathered ochre-bone barnacles thick near the edges.
    for (let i = 0; i < 95; i++) {
      const side = rnd() < 0.5 ? -1 : 1;
      const bx = cx + side * between(340, 620);
      const by = cy + between(-290, 310);
      const br = between(6, 18);
      gouacheWash(g, bx, by, br * 1.2, br * 0.95, between(0, Math.PI), mixRgb([168, 158, 128], [18, 34, 40], between(0.25, 0.88)), 0.72);
      softDisc(g, bx + br * 0.12, by + br * 0.1, br * 0.45, [4, 10, 16], 0.75, 0);
    }

    // Punch a soft-feathered almond window for the recessed eye socket so lids & iris sit naturally behind the folds.
    g.save();
    g.globalCompositeOperation = 'destination-out';
    g.beginPath();
    g.moveTo(cx - EYE.rx, cy);
    g.quadraticCurveTo(cx, cy - EYE.ry * 1.92, cx + EYE.rx, cy);
    g.quadraticCurveTo(cx, cy + EYE.ry * 1.72, cx - EYE.rx, cy);
    g.closePath();
    g.fillStyle = 'rgba(0,0,0,1)';
    g.fill();
    g.restore();

    // Soft recessed socket shadow rim painted around the cutout (pure gouache depth, zero hard outline).
    for (let i = 0; i <= 54; i++) {
      const u = i / 54;
      const sx = cx - EYE.rx + u * EYE.rx * 2;
      const arch = Math.sin(u * Math.PI);
      gouacheWash(g, sx, cy - arch * EYE.ry * 0.96, 36, 18, 0, [3, 8, 14], 0.55);
      gouacheWash(g, sx, cy + arch * EYE.ry * 0.86, 34, 16, 0, [3, 8, 14], 0.5);
    }
    return c;
  }

  function buildEyelid(isUpper) {
    const c = makeCanvas(W + 120, H + 80);
    const g = c.getContext('2d');
    if (!g) return c;
    seed = isUpper ? 211 : 219;
    const ox = 60, oy = 40;
    const cx = EYE.x + ox, cy = EYE.y + oy;
    const rx = EYE.rx * 1.15, ry = EYE.ry * 1.35;

    g.save();
    g.beginPath();
    if (isUpper) {
      g.moveTo(cx - rx, cy - ry - 60);
      g.lineTo(cx + rx, cy - ry - 60);
      g.lineTo(cx + rx, cy + 6);
      g.quadraticCurveTo(cx, cy + 44, cx - rx, cy + 6);
    } else {
      g.moveTo(cx - rx, cy - 4);
      g.quadraticCurveTo(cx, cy + 36, cx + rx, cy - 4);
      g.lineTo(cx + rx, cy + ry + 60);
      g.lineTo(cx - rx, cy + ry + 60);
    }
    g.closePath();
    g.clip();

    // Heavy leathery lid mass in layered cool slate & sea-jade gouache.
    const lg = g.createLinearGradient(0, cy - ry, 0, cy + ry);
    if (isUpper) {
      lg.addColorStop(0, rgba(9, 22, 32, 1));
      lg.addColorStop(0.52, rgba(30, 62, 68, 1));
      lg.addColorStop(0.86, rgba(56, 94, 88, 1));
      lg.addColorStop(1, rgba(8, 16, 22, 1));
    } else {
      lg.addColorStop(0, rgba(12, 24, 32, 1));
      lg.addColorStop(0.35, rgba(24, 52, 58, 1));
      lg.addColorStop(1, rgba(5, 11, 18, 1));
    }
    g.fillStyle = lg;
    g.fillRect(cx - rx, cy - ry - 60, rx * 2, ry * 2 + 120);

    // Broad curved lid creases painted with soft brush strokes.
    for (let i = 0; i < 360; i++) {
      const u = rnd();
      const x = cx - rx + u * rx * 2;
      const yOff = isUpper ? -Math.pow(rnd(), 0.75) * ry * 1.05 : Math.pow(rnd(), 0.75) * ry * 0.9;
      const arch = Math.sin(u * Math.PI) * 32;
      const y = cy + arch + yOff;
      const tone = mixRgb([34, 70, 74], [108, 148, 134], rnd() * 0.65);
      const dark = Math.abs(yOff) > 58 && Math.abs(yOff) < 76 ? 0.55 : clamp01(Math.abs(yOff) / (ry * 1.1));
      gouacheStroke(g, x, y, Math.cos(u * Math.PI) * 0.22, between(44, 110), between(8, 22), mixRgb(tone, [5, 12, 18], dark), 0.58);
    }

    // Soft shadowed seam along the lid rim (pure value modeling, no outline).
    for (let i = 0; i <= 48; i++) {
      const u = i / 48;
      const x = cx - rx + u * rx * 2;
      const y = cy + Math.sin(u * Math.PI) * 20;
      gouacheWash(g, x, y + (isUpper ? 4 : -2), 28, 12, 0, [2, 6, 10], 0.82);
      if (isUpper) gouacheWash(g, x, y - 10, 26, 7, 0, [164, 174, 148], 0.28);
    }
    g.restore();
    return c;
  }

  function buildIrisPlate() {
    const c = makeCanvas(W + 120, H + 80);
    const g = c.getContext('2d');
    if (!g) return c;
    seed = 505;
    const ox = 60, oy = 40;
    const cx = EYE.x + ox, cy = EYE.y + oy;
    const R = 205;

    // Dark crimson-black sclera.
    g.fillStyle = rgba(12, 5, 8, 1);
    g.fillRect(0, 0, c.width, c.height);
    for (let i = 0; i < 180; i++) {
      const a = rnd() * TAU, r = between(R * 0.95, R * 1.85);
      gouacheStroke(g, cx + Math.cos(a) * r, cy + Math.sin(a) * r, a, between(30, 80), between(6, 18), mixRgb([46, 14, 22], [116, 44, 34], rnd() * 0.5), 0.45);
    }

    // Radiant fiery amber-vermilion iris disc.
    const stops = [
      [0.00, [255, 242, 188]],
      [0.28, [246, 168, 42]],
      [0.62, [202, 58, 26]],
      [0.86, [88, 16, 18]],
      [1.00, [18, 4, 8]],
    ];
    const disc = radGrad(g, cx, cy, 0, cx, cy, R);
    for (let i = 0; i < stops.length; i++) disc.addColorStop(stops[i][0], rgba(stops[i][1][0], stops[i][1][1], stops[i][1][2], 1));
    g.fillStyle = disc;
    g.beginPath();
    g.arc(cx, cy, R, 0, TAU);
    g.fill();

    // Radial painterly iris fibers.
    for (let i = 0; i < 420; i++) {
      const a = rnd() * TAU;
      const r = Math.sqrt(rnd()) * R * 0.96;
      const col = rampRgb(stops, clamp01(r / R + between(-0.18, 0.16)));
      gouacheStroke(g, cx + Math.cos(a) * r, cy + Math.sin(a) * r, a + between(-0.08, 0.08), between(22, 68), between(2.5, 8), col, 0.62);
    }

    // Soft glossy wet-eye highlight + subtle dark top shadow from the overhanging brow.
    const brow = g.createLinearGradient(0, cy - R, 0, cy + R * 0.2);
    brow.addColorStop(0, rgba(4, 2, 6, 0.72));
    brow.addColorStop(0.45, rgba(4, 2, 6, 0.12));
    brow.addColorStop(1, rgba(4, 2, 6, 0));
    g.fillStyle = brow;
    g.beginPath();
    g.arc(cx, cy, R * 1.1, 0, TAU);
    g.fill();

    gouacheWash(g, cx - 72, cy - 72, 34, 20, -0.55, [255, 248, 226], 0.65);
    gouacheWash(g, cx - 34, cy - 98, 11, 7, -0.55, [255, 248, 226], 0.55);
    return c;
  }

  function buildShot1() {
    // Shot 2: Colossal closed eyelid underwater.
    return {
      body: sharedSleeperBody(),
      upper: sharedUpperLid(),
      lower: sharedLowerLid(),
    };
  }

  function buildShot2() {
    // Shot 3: Iron sea-lamp on right third against towering storm clouds; oil running out.
    const padX = 90, padY = 60;
    const bg = makeCanvas(W + padX, H + padY);
    const g = bg.getContext('2d');
    if (g) {
      seed = 303;
      const gr = g.createLinearGradient(0, 0, 0, bg.height);
      gr.addColorStop(0, rgba(4, 7, 16, 1));
      gr.addColorStop(0.62, rgba(11, 22, 46, 1));
      gr.addColorStop(0.84, rgba(18, 32, 58, 1));
      gr.addColorStop(1, rgba(3, 6, 13, 1));
      g.fillStyle = gr;
      g.fillRect(0, 0, bg.width, bg.height);

      // Diagonal storm cloud masses leaving monumental negative space on the left.
      for (let i = 0; i < 65; i++) {
        const cx = between(-100, bg.width + 100), cy = between(-40, 560);
        const col = mixRgb([6, 12, 26], [28, 42, 72], rnd() * rnd());
        gouacheWash(g, cx, cy, between(90, 260), between(26, 72), -0.18 + between(-0.06, 0.06), col, between(0.28, 0.62));
      }
      // Faint dark storm sea very low at bottom.
      for (let i = 0; i < 110; i++) {
        const y = between(580, bg.height);
        gouacheStroke(g, between(-40, bg.width + 40), y, between(-0.02, 0.02), between(60, 180), between(4, 14), mixRgb([4, 9, 18], [20, 36, 62], rnd()), 0.55);
      }
    }

    // Foreground lamp-post silhouette & weathered brass cage at x = 860 (asymmetric Kurosawa framing).
    const fg = makeCanvas(W + padX, H + padY);
    const fgG = fg.getContext('2d');
    if (fgG) {
      seed = 319;
      const lx = 860 + padX * 0.5, ly = 365 + padY * 0.5;
      // Heavy iron post rising from the dark sea.
      paintPolygonWash(fgG, [
        [lx - 22, bg.height + 20], [lx - 15, ly + 115], [lx + 15, ly + 115], [lx + 24, bg.height + 20]
      ], [12, 13, 18], [58, 42, 34], -4, 0);
      // Textured rust & salt strokes on the post.
      for (let i = 0; i < 45; i++) {
        gouacheStroke(fgG, lx + between(-14, 14), between(ly + 125, bg.height), 1.57, between(24, 72), between(4, 9), mixRgb([16, 15, 19], [68, 44, 30], rnd() * 0.55), 0.7);
      }

      // Empty gut-oil tin hanging tilted on a chain from the post collar.
      paintPolygonWash(fgG, [
        [lx - 76, ly + 188], [lx - 42, ly + 178], [lx - 32, ly + 228], [lx - 66, ly + 238]
      ], [18, 22, 30], [74, 62, 52], 3, -2);
      fgG.strokeStyle = rgba(26, 28, 36, 0.85);
      fgG.lineWidth = 3;
      fgG.beginPath();
      fgG.moveTo(lx - 16, ly + 126);
      fgG.quadraticCurveTo(lx - 42, ly + 152, lx - 58, ly + 182);
      fgG.stroke();

      // Lamp base plinth & top gallery.
      paintPolygonWash(fgG, [
        [lx - 118, ly + 100], [lx + 118, ly + 100], [lx + 96, ly + 126], [lx - 96, ly + 126]
      ], [18, 15, 14], [116, 74, 42], 0, -3);
      paintPolygonWash(fgG, [
        [lx - 108, ly - 104], [lx + 108, ly - 104], [lx + 98, ly - 82], [lx - 98, ly - 82]
      ], [18, 15, 14], [116, 74, 42], 0, 3);

      // Conical pagoda-like storm hood & finial ring.
      paintPolygonWash(fgG, [
        [lx - 140, ly - 100], [lx - 24, ly - 208], [lx + 24, ly - 208], [lx + 140, ly - 100]
      ], [14, 13, 16], [88, 56, 36], -4, 4);
      gouacheWash(fgG, lx, ly - 218, 22, 14, 0, [20, 18, 22], 0.95);
      softDisc(fgG, lx, ly - 224, 12, [10, 12, 18], 0.9, 0);

      // Glass chamber subtle haze + four dark vertical iron cage bars.
      const glass = fgG.createLinearGradient(lx - 92, ly, lx + 92, ly);
      glass.addColorStop(0, rgba(96, 128, 158, 0.14));
      glass.addColorStop(0.5, rgba(24, 34, 52, 0.06));
      glass.addColorStop(1, rgba(96, 128, 158, 0.12));
      fgG.fillStyle = glass;
      fgG.fillRect(lx - 92, ly - 82, 184, 182);

      const bars = [-94, -34, 34, 94];
      for (let i = 0; i < bars.length; i++) {
        const bx = lx + bars[i];
        paintPolygonWash(fgG, [
          [bx - 5, ly - 86], [bx + 5, ly - 86], [bx + 6, ly + 102], [bx - 6, ly + 102]
        ], [14, 12, 14], [98, 62, 34], bars[i] < 0 ? 3 : -3, 0);
      }

      // Wick burner cup at center bottom of chamber.
      paintPolygonWash(fgG, [
        [lx - 28, ly + 74], [lx + 28, ly + 74], [lx + 22, ly + 102], [lx - 22, ly + 102]
      ], [20, 16, 14], [128, 78, 38], 0, -2);
    }
    return { padX, padY, bg, fg, lx: 860, ly: 365 };
  }

  function buildShot3() {
    // Shot 4: High overhead black ocean with ghostly submerged drowned rooftops below.
    const padX = 140, padY = 100;
    const sea = makeCanvas(W + padX, H + padY);
    const g = sea.getContext('2d');
    if (g) {
      seed = 404;
      g.fillStyle = rgba(4, 8, 17, 1);
      g.fillRect(0, 0, sea.width, sea.height);
      // Deep ink swells across the overhead ocean.
      for (let i = 0; i < 360; i++) {
        const x = between(-40, sea.width + 40), y = between(-40, sea.height + 40);
        const col = mixRgb([5, 11, 23], [16, 30, 52], rnd() * rnd());
        gouacheStroke(g, x, y, -0.25 + between(-0.12, 0.12), between(70, 220), between(10, 32), col, 0.42);
      }
    }

    // Drowned city roofs & broken walls submerged faintly underneath the black surface.
    const city = makeCanvas(W + padX, H + padY);
    const cg = city.getContext('2d');
    if (cg) {
      seed = 419;
      for (let i = 0; i < 42; i++) {
        const cx = between(120, city.width - 120);
        const cy = between(100, city.height - 100);
        const rw = between(34, 98), rh = between(24, 68);
        const ang = -0.35 + (i % 3) * 0.06 + between(-0.08, 0.08);
        cg.save();
        cg.translate(cx, cy);
        cg.rotate(ang);
        // Sunken shadow & murky teal-slate roof planes.
        cg.fillStyle = rgba(2, 6, 12, 0.52);
        cg.fillRect(-rw * 0.5 + 8, -rh * 0.5 + 8, rw, rh);
        const roofCol = mixRgb([22, 46, 58], [46, 78, 86], rnd());
        cg.fillStyle = rgba(roofCol[0], roofCol[1], roofCol[2], between(0.14, 0.28));
        cg.fillRect(-rw * 0.5, -rh * 0.5, rw, rh);
        // Broken half-gable highlight.
        cg.fillStyle = rgba(96, 146, 152, between(0.08, 0.18));
        cg.fillRect(-rw * 0.5, -rh * 0.5, rw * between(0.35, 0.6), rh * 0.48);
        cg.restore();
      }
      // Murky water veil softening the sunken streets.
      for (let i = 0; i < 60; i++) {
        gouacheWash(cg, between(0, city.width), between(0, city.height), between(80, 210), between(30, 80), -0.22, [8, 18, 32], 0.28);
      }
    }
    return { padX, padY, sea, city };
  }

  function buildShot4() {
    // Shot 5: The giant eyelid parts slowly to reveal the fiery amber iris.
    return {
      body: sharedSleeperBody(),
      iris: sharedIris(),
      upper: sharedUpperLid(),
      lower: sharedLowerLid(),
    };
  }

  function buildShot5() {
    // Shot 6: Kurosawa wide dusk sea — tiny boat with glowing pole-lantern, colossal shadow passing below.
    const padX = 120, padY = 70;
    const horizon = 372 + padY * 0.5;
    return {
      padX, padY, horizon,
      sky: paintSkyLayer(W + padX, H + padY, horizon, SKY_NIGHT_BAND, 0.85, 160, 606),
      land: paintHeadlands(W + padX, H + padY, horizon, 0.85, 1.1, 613),
      sea: paintSeaLayer(W + padX, H + padY, horizon, SEA_DARK, 619),
    };
  }

  function buildShot6() {
    // Shot 7: Sweeping crane-up wide ocean — dead constellation, first star waking, tiny skiff rowing toward it.
    const padX = 120, padY = 80;
    const horizon = 492 + padY * 0.5;
    return {
      padX, padY, horizon,
      sky: paintSkyLayer(W + padX, H + padY, horizon, SKY_DUSK, 0.48, 280, 707),
      land: paintHeadlands(W + padX, H + padY, horizon, 0.72, 0.65, 719),
      sea: paintSeaLayer(W + padX, H + padY, horizon, SEA_DARK, 727),
    };
  }

  let cache = null;
  let sharedBody = null, sharedUpper = null, sharedLower = null, sharedIrisPlate = null;
  const sharedSleeperBody = () => (sharedBody ||= buildSleeperBody());
  const sharedUpperLid = () => (sharedUpper ||= buildEyelid(true));
  const sharedLowerLid = () => (sharedLower ||= buildEyelid(false));
  const sharedIris = () => (sharedIrisPlate ||= buildIrisPlate());
  const builders = [buildShot0, buildShot1, buildShot2, buildShot3, buildShot4, buildShot5, buildShot6];

  function getShot(i) {
    const idx = clamp(i | 0, 0, builders.length - 1);
    cache ||= new Array(builders.length).fill(null);
    if (!cache[idx]) cache[idx] = builders[idx]();
    return cache[idx];
  }

  // ---- live 60fps animated painters ------------------------------------------------------------------------------
  function drawStar(g, x, y, r, lit, time, i) {
    lit = clamp01(lit);
    r = Math.max(0.6, r);
    const flick = 0.86 + 0.14 * Math.sin(time * 2.1 + i * 2.7);
    if (lit > 0.01) {
      softDisc(g, x, y, r * 9.5 * (0.7 + 0.3 * flick), [255, 198, 108], 0.44 * lit * flick, 0);
      softDisc(g, x, y, r * 3.6, [255, 238, 192], 0.72 * lit * flick, 0);
      if (r > 2.4) {
        g.save();
        g.strokeStyle = rgba(255, 240, 204, 0.48 * lit * flick);
        g.lineWidth = 1;
        const arm = r * (4.2 + 1.4 * flick);
        g.beginPath();
        g.moveTo(x - arm, y); g.lineTo(x + arm, y);
        g.moveTo(x, y - arm * 0.8); g.lineTo(x, y + arm * 0.8);
        g.stroke();
        g.restore();
      }
    }
    g.fillStyle = lit > 0.01 ? rgba(255, 248, 224, 0.45 + 0.55 * lit) : rgba(140, 166, 204, 0.28);
    g.beginPath();
    g.arc(x, y, Math.max(0.5, r * (0.45 + 0.55 * lit)), 0, TAU);
    g.fill();
  }

  function drawConstellation(g, litFn, time, showLinks) {
    for (let i = 0; i < figure.length; i++) {
      const pt = figure[i];
      if (!pt) continue;
      const lit = clamp01(litFn(i));
      if (showLinks && i > 0 && lit > 0.02) {
        const prev = figure[i - 1];
        const dx = pt[0] - prev[0], dy = pt[1] - prev[1];
        const d = Math.hypot(dx, dy) || 1;
        const gap = 12;
        if (d > gap * 2) {
          g.strokeStyle = rgba(232, 224, 248, 0.22 * lit);
          g.lineWidth = 0.9;
          g.beginPath();
          g.moveTo(prev[0] + (dx / d) * gap, prev[1] + (dy / d) * gap);
          g.lineTo(pt[0] - (dx / d) * gap, pt[1] - (dy / d) * gap);
          g.stroke();
        }
      }
      drawStar(g, pt[0], pt[1], pt[2], lit, time, i);
    }
  }

  // Shimmering horizontal gouache light reflection on moving water.
  function drawWaterShimmer(g, cx, topY, height, spread, rgb, intensity, time, phase) {
    intensity = clamp01(intensity);
    if (intensity <= 0.01) return;
    const rows = 15;
    g.save();
    g.lineCap = 'round';
    for (let i = 0; i < rows; i++) {
      const u = i / (rows - 1);
      const y = topY + u * u * height;
      const w = spread * (0.28 + 0.72 * (1 - u * 0.55)) * (0.75 + 0.25 * Math.sin(time * 2.4 + i * 1.9 + phase));
      const drift = Math.sin(time * 1.6 + i * 1.3 + phase) * (4 + u * 18);
      const a = intensity * (1 - u * 0.75) * (0.26 + 0.16 * Math.sin(time * 3.1 + i * 2.3));
      g.strokeStyle = rgba(rgb[0], rgb[1], rgb[2], a);
      g.lineWidth = Math.max(1, 1.6 + u * 4.2);
      g.beginPath();
      g.moveTo(cx + drift - w * 0.5, y);
      g.lineTo(cx + drift + w * 0.5, y);
      g.stroke();
    }
    g.restore();
  }

  // Painterly silhouette of the Lamplighter's small one-oar skiff & glowing pole-lantern (zero outlines).
  function drawSkiff(g, x, y, scale, time, facingRight) {
    const bob = Math.sin(time * 1.45) * 2.4;
    const rock = Math.sin(time * 1.1 + 0.7) * 0.028;
    const dir = facingRight ? 1 : -1;
    g.save();
    g.translate(x, y + bob);
    g.rotate(rock);
    g.scale(scale * dir, scale);

    // Warm lantern light bloom over the dark sea and boat.
    const flick = 0.88 + 0.08 * Math.sin(time * 7.5) + 0.04 * Math.sin(time * 17.3);
    softDisc(g, 58, -50, 145 * flick, [255, 168, 66], 0.36 * flick, 0);
    softDisc(g, 58, -50, 56 * flick, [255, 224, 148], 0.55 * flick, 0);

    // Gentle expanding stern & oar ripples.
    for (let i = 0; i < 3; i++) {
      const u = ((time * 0.38 + i / 3) % 1);
      g.strokeStyle = rgba(196, 212, 232, (1 - u) * 0.22);
      g.lineWidth = Math.max(0.8, 1.8 * (1 - u));
      g.beginPath();
      g.ellipse(-66 - u * 26, 12 + u * 3, Math.max(1, 10 + u * 34), Math.max(0.5, 2.5 + u * 7), 0, 0, TAU);
      g.stroke();
    }

    // Skiff hull silhouette (deep ink-black with warm amber gunwale rim).
    g.fillStyle = rgba(6, 6, 12, 0.98);
    g.beginPath();
    g.moveTo(-78, -6);
    g.bezierCurveTo(-44, 20, 42, 22, 84, -14);
    g.bezierCurveTo(42, -1, -28, 1, -78, -6);
    g.closePath();
    g.fill();

    // Warm amber rim brushed along the bow gunwale facing the lantern.
    g.strokeStyle = rgba(236, 138, 62, 0.62 * flick);
    g.lineWidth = 2.6;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(8, -2);
    g.quadraticCurveTo(48, -4, 80, -13);
    g.stroke();

    // The single rowing oar moving in a slow, patient sculling stroke.
    const oarPhase = time * 1.3;
    const oarTipX = -82 + Math.cos(oarPhase) * 14;
    const oarTipY = 22 + Math.sin(oarPhase) * 5;
    g.strokeStyle = rgba(12, 10, 16, 0.95);
    g.lineWidth = 3.2;
    g.beginPath();
    g.moveTo(-10, -24);
    g.lineTo(oarTipX, oarTipY);
    g.stroke();

    // Lamplighter's indigo scaled coat silhouette (soft hunched shoulders, slight wind sway).
    g.fillStyle = rgba(10, 14, 28, 0.98);
    g.beginPath();
    g.moveTo(-24, -2);
    g.quadraticCurveTo(-28, -34, -8, -42);
    g.quadraticCurveTo(10, -38, 14, -2);
    g.closePath();
    g.fill();
    // Subtle warm lantern rim along the front of the coat.
    g.strokeStyle = rgba(232, 118, 52, 0.55 * flick);
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(11, -5);
    g.quadraticCurveTo(10, -28, -1, -39);
    g.stroke();

    // Wide woven conical bowl-hat silhouette with lit forward brim.
    g.fillStyle = rgba(12, 10, 14, 0.98);
    g.beginPath();
    g.moveTo(-40, -40);
    g.quadraticCurveTo(-6, -46, 26, -40);
    g.quadraticCurveTo(4, -56, -7, -64);
    g.quadraticCurveTo(-20, -56, -40, -40);
    g.closePath();
    g.fill();
    g.strokeStyle = rgba(248, 178, 86, 0.72 * flick);
    g.lineWidth = 2.4;
    g.beginPath();
    g.moveTo(-4, -62);
    g.quadraticCurveTo(10, -51, 24, -40);
    g.stroke();

    // Slender curved lantern pole & hanging brass lantern.
    g.strokeStyle = rgba(14, 11, 14, 0.95);
    g.lineWidth = 2.6;
    g.beginPath();
    g.moveTo(36, -5);
    g.quadraticCurveTo(46, -54, 58, -60);
    g.stroke();

    // Lantern core (incandescent gold-vermilion drop).
    softDisc(g, 58, -48, 14, [255, 194, 92], 0.85 * flick, 0);
    g.fillStyle = rgba(255, 246, 210, 0.96);
    g.beginPath();
    g.ellipse(58, -48, 4.2, 6.2, 0, 0, TAU);
    g.fill();

    // Dancing golden reflection directly beneath the lantern on the black water.
    drawWaterShimmer(g, 58, 12, 86, 38, [255, 182, 84], 0.85 * flick, time, 1.2);
    g.restore();
  }

  // Something colossal gliding slowly under the boat in Shot 6 (soft layered abyssal shadow + subtle gill glow).
  function drawColossusUnderSea(g, t, time, horizonY) {
    const prog = clamp01(t / 7.0);
    // Moves steadily from right-of-center across beneath the skiff toward the left deep.
    const headX = 960 - prog * 760;
    const baseY = horizonY + 188;

    g.save();
    // Clip strictly below the horizon so the colossus lives entirely beneath the ocean surface.
    g.beginPath();
    g.rect(0, horizonY + 4, W, H - horizonY);
    g.clip();

    // Deep displaced shadow cloud underneath the entire monster.
    const segs = 26;
    for (let i = 0; i < segs; i++) {
      const u = i / (segs - 1); // 0 = head, 1 = long trailing tail
      const sx = headX + u * 840;
      const wave = Math.sin(u * 5.2 - time * 1.15) * (22 + u * 28);
      const sy = baseY + wave + u * 36;
      // Monumental broad head & shoulders tapering into a sinuous abyssal tail.
      const profile = Math.sin(Math.pow(u, 0.58) * Math.PI);
      const r = Math.max(8, (26 + profile * 98) * (1 - u * 0.35));
      gouacheWash(g, sx, sy, r * 1.35, r * 0.68, -0.06, [2, 5, 11], 0.68 * (1 - u * 0.25));
    }

    // Two gigantic slow-beating pectoral wings/fins sweeping outward beneath the keel.
    const finBeat = Math.sin(time * 0.95) * 18;
    const finX = headX + 190;
    const finY = baseY + Math.sin(1.1 - time * 1.15) * 24;
    gouacheWash(g, finX + 12, finY - 58 - finBeat * 0.5, 130, 36, -0.35, [3, 8, 16], 0.52);
    gouacheWash(g, finX + 26, finY + 72 + finBeat, 165, 46, 0.28, [2, 6, 13], 0.62);

    // Subtle dorsal ridge highlights & faint eerie bioluminescent markings pulsing deep underwater.
    const pulse = 0.5 + 0.5 * Math.sin(time * 1.7);
    for (let i = 1; i < 12; i++) {
      const u = i / 16;
      const sx = headX + u * 840;
      const sy = baseY + Math.sin(u * 5.2 - time * 1.15) * (22 + u * 28) + u * 36;
      const glowA = (0.14 + 0.1 * pulse) * Math.sin((i / 12) * Math.PI);
      gouacheWash(g, sx, sy - 6, 26, 8, -0.08, [68, 136, 148], glowA);
      if (i < 5) {
        // Faint sleeping-ember gill slits near the colossal head.
        softDisc(g, sx - 16, sy + 10, 14, [218, 92, 38], glowA * 0.85, 0);
      }
    }

    // Surface water disturbance: faint pale-indigo current rings stirred above its moving spine.
    g.strokeStyle = rgba(120, 152, 188, 0.14);
    g.lineWidth = 2;
    for (let i = 0; i < 5; i++) {
      const sx = headX + 70 + i * 135;
      const sy = baseY - 24 + Math.sin(i * 1.3 - time * 1.1) * 18;
      g.beginPath();
      g.ellipse(sx, sy, Math.max(2, 46 + i * 10), Math.max(1, 7 + i * 1.5), 0, 0, TAU);
      g.stroke();
    }
    g.restore();
  }

  // Soft rain & drifting embers/silt overlays.
  function drawRain(g, amount, time) {
    amount = clamp01(amount);
    if (amount <= 0.01) return;
    g.save();
    g.strokeStyle = rgba(178, 202, 232, 0.18 * amount);
    g.lineWidth = 1.2;
    g.beginPath();
    const count = Math.round(180 * amount);
    for (let i = 0; i < count; i++) {
      const y = (((i * 0.7548 + time * (1.25 + (i % 5) * 0.11)) % 1) * (H + 120)) - 60;
      const x = (((i * 0.5698) % 1) * (W + 280)) - y * 0.24;
      g.moveTo(x, y);
      g.lineTo(x - 11, y + 46);
    }
    g.stroke();
    g.restore();
  }

  function drawMotes(g, time, underwater) {
    const count = underwater ? 48 : 34;
    for (let i = 0; i < count; i++) {
      const speed = underwater ? 0.008 + (i % 4) * 0.004 : 0.014 + (i % 5) * 0.005;
      const u = (i * 0.618 + time * speed) % 1;
      const x = ((i * 0.3819) % 1) * W + Math.sin(time * 0.55 + i * 1.7) * (underwater ? 32 : 22);
      const y = underwater ? u * H : H - u * H;
      const r = underwater ? 1.2 + (i % 4) * 1.1 : 0.9 + (i % 3) * 0.85;
      const a = Math.sin(u * Math.PI) * (underwater ? 0.28 : 0.42);
      const col = underwater ? [174, 212, 204] : [255, 206, 138];
      softDisc(g, x, y, r * 2.4, col, a, 0);
    }
  }

  // Draw a pre-painted oversized layer with parallax offset and gentle scale.
  function drawLayer(g, img, padX, padY, dx, dy, scale) {
    if (!img) return;
    g.save();
    g.translate(W * 0.5 + dx, H * 0.5 + dy);
    g.scale(scale, scale);
    g.drawImage(img, -(W + padX) * 0.5, -(H + padY) * 0.5);
    g.restore();
  }

  // ---- master shot compositor ------------------------------------------------------------------------------------
  function renderScene(g, page, t, time) {
    const meta = PAGES[page];
    if (!meta) return;
    const dur = Math.max(0.1, meta.hold);
    const k = ease(t / dur);
    const shot = getShot(page);

    g.fillStyle = '#03060e';
    g.fillRect(0, 0, W, H);

    if (page === 0) {
      // Shot 1: Wide dusk sea, slow upward parallax drift, thirty lamps kindling in sequence.
      drawLayer(g, shot.sky, shot.padX, shot.padY, -14 * (k - 0.5), 14 * k, 1.02 + 0.04 * k);
      drawLayer(g, shot.land, shot.padX, shot.padY, -28 * (k - 0.5), 24 * k, 1.03 + 0.05 * k);
      drawLayer(g, shot.sea, shot.padX, shot.padY, -42 * (k - 0.5), 34 * k, 1.04 + 0.06 * k);

      const burning = ease(t / 4.8) * 31;
      g.save();
      g.translate(W * 0.5 - 16 * (k - 0.5), H * 0.5 + 16 * k);
      g.scale(1.02 + 0.04 * k, 1.02 + 0.04 * k);
      g.translate(-W * 0.5, -H * 0.5);
      drawConstellation(g, (i) => clamp01(burning - i), time, true);
      // Warm shimmering horizon & star reflections across the dusk sea.
      drawWaterShimmer(g, W * 0.5, 470, 210, 420, [246, 162, 72], 0.42, time, 0.3);
      for (let i = 0; i < figure.length; i += 5) {
        const lit = clamp01(burning - i);
        if (lit > 0.1) drawWaterShimmer(g, figure[i][0], 472, 160, 48, [255, 210, 128], 0.45 * lit, time, i);
      }
      g.restore();
    } else if (page === 1) {
      // Shot 2: Colossal closed eyelid underwater — slow pull-back and one deep glacial breath.
      const breath = Math.sin(t * 0.92 - 0.4);
      const z = 1.13 - 0.10 * k;
      const panX = 24 * (k - 0.5);
      g.save();
      g.translate(W * 0.5 + panX, H * 0.5);
      g.scale(z, z);
      // Eyelids sit recessed behind the soft socket cutout of shot.body (zero rectangular seam!).
      g.drawImage(shot.lower, -shot.lower.width * 0.5, -shot.lower.height * 0.5 + breath * 2.5);
      g.drawImage(shot.upper, -shot.upper.width * 0.5, -shot.upper.height * 0.5 - breath * 4.5);
      g.drawImage(shot.body, -shot.body.width * 0.5, -shot.body.height * 0.5);
      g.restore();

      // Faint diagonal underwater shafts from a lamp burning far above.
      g.save();
      g.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 4; i++) {
        const sx = 240 + i * 260 + Math.sin(time * 0.35 + i) * 34;
        const gr = g.createLinearGradient(sx, 0, sx + 120, H * 0.9);
        gr.addColorStop(0, rgba(168, 206, 184, 0.085));
        gr.addColorStop(0.65, rgba(92, 148, 142, 0.03));
        gr.addColorStop(1, rgba(20, 48, 56, 0));
        g.fillStyle = gr;
        g.beginPath();
        g.moveTo(sx - 55, 0);
        g.lineTo(sx + 65, 0);
        g.lineTo(sx + 210, H);
        g.lineTo(sx + 30, H);
        g.closePath();
        g.fill();
      }
      g.restore();
      drawMotes(g, time, true);
    } else if (page === 2) {
      // Shot 3: Iron lamp-post on right third, flame guttering to a red ember and dying into smoke.
      const z = 1.01 + 0.07 * k;
      drawLayer(g, shot.bg, shot.padX, shot.padY, -12 * k, 8 * k, z * 0.98);

      // Flame intensity with natural double-gutter spasm before going out at t = 4.2s.
      const raw = 1 - ease((t - 0.5) / 3.7);
      const spasm = t > 2.4 && t < 3.6 ? Math.max(0, Math.sin((t - 2.4) * 9.5) * 0.16 * raw) : 0;
      const flame = clamp01(raw + spasm);
      const lx = shot.lx, ly = shot.ly + 48;

      // Ambient storm-cloud illumination from the dying flame.
      g.save();
      g.translate(W * 0.5 - 20 * k, H * 0.5 + 14 * k);
      g.scale(z, z);
      g.translate(-W * 0.5, -H * 0.5);

      if (flame > 0.01) {
        const flick = 0.88 + 0.12 * Math.sin(time * 13.4) + 0.06 * Math.sin(time * 27.1);
        const haloR = Math.max(12, 460 * (0.25 + 0.75 * flame) * flick);
        softDisc(g, lx, ly - 32, haloR, [238, 118, 42], 0.42 * flame * flick, 0);
        softDisc(g, lx, ly - 24, Math.max(8, 165 * flame), [255, 194, 88], 0.58 * flame * flick, 0);

        // Soft layered painterly flame tongues (zero jagged outlines).
        const tall = Math.max(6, 132 * flame * flick);
        const sway = Math.sin(time * 7.2) * 10 * flame;
        for (let i = 0; i < 18; i++) {
          const u = i / 17;
          const fx = lx + sway * u + Math.sin(time * 11 + i * 1.4) * 6 * (1 - u * 0.4) * flame;
          const fy = ly + 12 - u * tall;
          const rx = Math.max(2, (28 - u * 21) * flame);
          const ry = Math.max(3, (34 - u * 18) * flame);
          const col = u < 0.35 ? [255, 244, 200] : u < 0.72 ? [252, 164, 52] : [206, 56, 28];
          gouacheWash(g, fx, fy, rx, ry, sway * 0.015, col, 0.58 * (1 - u * 0.35));
        }
      }

      // Red dying ember pulse on the wick right after flame goes out.
      const ember = clamp01(1 - Math.abs(t - 4.35) / 1.15);
      if (ember > 0.01) {
        softDisc(g, lx, ly + 18, 22 * ember, [218, 56, 26], 0.75 * ember, 0);
        softDisc(g, lx, ly + 18, 6 * ember, [255, 178, 92], 0.9 * ember, 0);
      }

      // Foreground iron post & brass lantern cage composited over the flame glow.
      g.drawImage(shot.fg, -(W + shot.padX) * 0.5 + W * 0.5, -(H + shot.padY) * 0.5 + H * 0.5);

      // Soft warm specular rim on the brass cage while flame lives.
      if (flame > 0.02) {
        g.globalCompositeOperation = 'lighter';
        softDisc(g, lx, ly - 20, Math.max(10, 140 * flame), [255, 172, 74], 0.24 * flame, 0);
        g.globalCompositeOperation = 'source-over';
      }

      // Translucent curling oil smoke ribbon rising after the flame dies.
      const smoke = ease((t - 3.6) / 1.6);
      if (smoke > 0.01) {
        for (let i = 0; i < 24; i++) {
          const u = i / 23;
          const reach = u * 240 * smoke;
          const sx = lx - u * 44 * smoke + Math.sin(u * 5.2 - time * 1.9) * (6 + u * 24);
          const sy = ly + 12 - reach;
          const sr = Math.max(2, 6 + u * 30);
          softDisc(g, sx, sy, sr, [156, 172, 198], 0.16 * smoke * (1 - u * 0.78), 0);
        }
      }
      g.restore();

      drawRain(g, 0.45 + 0.35 * ease(t / 5), time);
    } else if (page === 3) {
      // Shot 4: High aerial view — drowned rooftops below, 30 lamps winking out one by one across black water.
      const panX = 36 * (k - 0.5), panY = -26 * (k - 0.5);
      const z = 1.07 - 0.06 * k;
      drawLayer(g, shot.sea, shot.padX, shot.padY, panX * 0.65, panY * 0.65, z);
      drawLayer(g, shot.city, shot.padX, shot.padY, panX * 0.95, panY * 0.95, z * 1.02);

      // Map the 30 lamps across the full aerial canvas.
      const goneCount = ease((t - 0.35) / 4.55) * 31;
      g.save();
      g.translate(W * 0.5 + panX, H * 0.5 + panY);
      g.scale(z, z);
      g.translate(-W * 0.5, -H * 0.5);
      for (let i = 0; i < figure.length; i++) {
        const pt = figure[i];
        const ax = W * 0.5 + (pt[0] - W * 0.5) * 1.08;
        const ay = H * 0.5 + (pt[1] - 215) * 1.95;
        const ageDead = goneCount - i;
        if (ageDead < 0) {
          // Still burning: warm amber lantern-circle reflecting on black ocean.
          const flick = 0.85 + 0.15 * Math.sin(time * 2.8 + i * 1.9);
          softDisc(g, ax, ay, 34 * flick, [242, 146, 52], 0.34 * flick, 0);
          softDisc(g, ax, ay, 11 * flick, [255, 226, 146], 0.76 * flick, 0);
        } else if (ageDead < 2.2) {
          // Just guttered out: brief ember pop + expanding dark-silver ripple + fading wisp.
          const u = clamp01(ageDead / 2.2);
          if (u < 0.25) softDisc(g, ax, ay, 18 * (1 - u * 4), [214, 62, 30], 0.65 * (1 - u * 4), 0);
          g.strokeStyle = rgba(152, 178, 210, 0.32 * (1 - u));
          g.lineWidth = Math.max(0.8, 2 * (1 - u));
          g.beginPath();
          g.arc(ax, ay, Math.max(1, 8 + u * 42), 0, TAU);
          g.stroke();
          softDisc(g, ax - u * 12, ay - u * 16, 12 + u * 16, [132, 148, 174], 0.14 * (1 - u), 0);
        }
      }
      g.restore();
      drawRain(g, 0.35, time);
    } else if (page === 4) {
      // Shot 5: Locked stillness for 1.4s, then colossal eyelid opens to reveal fiery amber iris & slit pupil.
      const openAmt = ease((t - 1.4) / 2.5);
      const push = 1.02 + 0.14 * ease((t - 1.8) / 4.4);
      const cx = W * 0.5, cy = H * 0.5;
      const gap = EYE.ry * openAmt;

      g.save();
      g.translate(cx, cy);
      g.scale(push, push);

      // Glowing iris & contracting slit pupil sit deep inside the recessed socket.
      if (openAmt > 0.005) {
        const lookX = Math.sin(t * 0.65) * 14 * openAmt;
        const lookY = Math.cos(t * 0.48) * 5 * openAmt;
        g.drawImage(shot.iris, -shot.iris.width * 0.5 + lookX, -shot.iris.height * 0.5 + lookY);

        // Contracting obsidian slit pupil (narrows sharply as the eye focuses on us).
        const pupilW = 54 - 24 * ease((t - 2.6) / 2.2);
        const pupilH = 184;
        g.fillStyle = rgba(4, 2, 5, 0.98);
        g.beginPath();
        g.moveTo(lookX, lookY - pupilH);
        g.quadraticCurveTo(lookX + pupilW, lookY, lookX, lookY + pupilH);
        g.quadraticCurveTo(lookX - pupilW, lookY, lookX, lookY - pupilH);
        g.closePath();
        g.fill();

        // Burning inner amber ring around the slit.
        softDisc(g, lookX, lookY, 96, [255, 198, 72], 0.16 * openAmt, 0);

        // Tiny inverted reflection of a dead hanging lantern inside the glossy iris.
        const rx = lookX - 66, ry = lookY - 66;
        g.fillStyle = rgba(12, 16, 26, 0.65 * openAmt);
        g.fillRect(rx - 3, ry - 9, 6, 12);
        g.beginPath();
        g.moveTo(rx - 7, ry - 8); g.lineTo(rx + 7, ry - 8); g.lineTo(rx, ry - 15);
        g.closePath();
        g.fill();
      }

      // Upper and lower eyelids slide apart behind the overlapping scaly socket folds (zero seam!).
      const slideUp = gap * 1.18;
      const slideDown = gap * 0.98;
      g.drawImage(shot.lower, -shot.lower.width * 0.5, -shot.lower.height * 0.5 + slideDown);
      g.drawImage(shot.upper, -shot.upper.width * 0.5, -shot.upper.height * 0.5 - slideUp);

      // Surrounding leviathan hide & socket brow folds overlaid seamlessly on top.
      g.drawImage(shot.body, -shot.body.width * 0.5, -shot.body.height * 0.5);

      // Soft ambient vermilion-amber eye glow spilling onto the wet scales as it opens.
      if (openAmt > 0.005) {
        g.globalCompositeOperation = 'lighter';
        softDisc(g, 0, 0, 320 * openAmt + 40, [224, 92, 34], 0.22 * openAmt, 0);
        g.globalCompositeOperation = 'source-over';
      }
      g.restore();

      drawMotes(g, time, true);
    } else if (page === 5) {
      // Shot 6: Kurosawa wide dusk — tiny Lamplighter skiff, enormous sky & sea, colossal creature gliding beneath!
      const panX = -32 * (k - 0.5);
      const z = 1.03 + 0.04 * k;
      drawLayer(g, shot.sky, shot.padX, shot.padY, panX * 0.35, 8 * k, z * 0.98);
      drawLayer(g, shot.land, shot.padX, shot.padY, panX * 0.68, 12 * k, z);
      drawLayer(g, shot.sea, shot.padX, shot.padY, panX * 1.0, 16 * k, z * 1.01);

      const horY = 372 + 16 * k;
      // Colossal leviathan gliding silently beneath the tiny boat.
      drawColossusUnderSea(g, t, time, horY);

      // Translucent indigo water sheen over the submerged colossus + horizon ember shimmer.
      const sheen = g.createLinearGradient(0, horY, 0, H);
      sheen.addColorStop(0, rgba(22, 34, 58, 0.22));
      sheen.addColorStop(1, rgba(3, 7, 16, 0.32));
      g.fillStyle = sheen;
      g.fillRect(0, horY, W, H - horY);
      drawWaterShimmer(g, W * 0.48 + panX * 0.5, horY + 6, 180, 540, [240, 118, 48], 0.34, time, 2.1);

      // Tiny solitary skiff with glowing lantern rowing right across the middle-left foreground.
      const bx = 520 + t * 18;
      const by = 486 + Math.sin(time * 0.9) * 3;
      drawSkiff(g, bx, by, 1.08, time, true);
      drawMotes(g, time, false);
    } else {
      // Shot 7: Sweeping crane-up wide ocean — dead constellation overhead, first star wakes, boat sets out.
      const z = 1.13 - 0.12 * k;
      const lift = 34 * (1 - k);
      drawLayer(g, shot.sky, shot.padX, shot.padY, 0, lift * 0.35, z * 0.98);
      drawLayer(g, shot.land, shot.padX, shot.padY, 0, lift * 0.72, z);
      drawLayer(g, shot.sea, shot.padX, shot.padY, 0, lift * 1.05, z * 1.02);

      const firstLit = ease((t - 1.5) / 1.8);
      g.save();
      g.translate(W * 0.5, H * 0.5 + lift * 0.4);
      g.scale(z, z);
      g.translate(-W * 0.5, -H * 0.5);

      // 29 dark dormant stars + the very first star flickering warmly to life.
      drawConstellation(g, (i) => (i === 0 ? firstLit : 0), time, false);

      // Golden beacon shimmer path stretching from beneath the first star across the sea.
      const firstStar = figure[0] || [W * 0.5, 220, 3];
      if (firstLit > 0.01) {
        drawWaterShimmer(g, firstStar[0], 496, 195, 92, [255, 214, 128], 0.68 * firstLit, time, 4.1);
      }

      // The little skiff sets out toward the waking first star, growing smaller against the vast ocean.
      const aimRight = firstStar[0] >= 460;
      const startX = aimRight ? Math.max(240, firstStar[0] - 260) : Math.min(1040, firstStar[0] + 260);
      const bx = startX + (firstStar[0] - startX) * k * 0.55;
      const by = 602 - k * 38;
      const bs = 0.86 - k * 0.24;
      for (let f = 0; f < 6; f++) {
        const fx = bx + (aimRight ? 18 : -18) + Math.sin(time * 1.8 + f * 1.2) * 32 + f * 8;
        const fy = by + 22 + Math.cos(time * 2.1 + f * 1.5) * 8;
        gouacheWash(g, fx, fy, 6 * bs, 2.2 * bs, -0.2, [248, 196, 98], 0.42);
      }

      drawSkiff(g, bx, by, bs, time, aimRight);
      g.restore();
      drawMotes(g, time, false);
    }

    // Subtle pre-painted oil/canvas tooth overlay across the whole frame.
    const grain = getGrain();
    if (grain) {
      g.save();
      g.globalAlpha = 0.42;
      for (let gy = 0; gy < H; gy += 256) {
        for (let gx = 0; gx < W; gx += 256) g.drawImage(grain, gx, gy);
      }
      g.restore();
    }

    // Soft Kurosawa vignette framing the vast dark corners.
    const vig = radGrad(g, W * 0.5, H * 0.5, H * 0.34, W * 0.5, H * 0.5, W * 0.68);
    vig.addColorStop(0, rgba(0, 0, 0, 0));
    vig.addColorStop(1, rgba(2, 4, 10, 0.72));
    g.fillStyle = vig;
    g.fillRect(0, 0, W, H);

    // Clean fade-in from black and fade-out to black between shots.
    const fadeIn = 1 - ease(t / 0.85);
    const fadeOut = page === PAGES.length - 1 ? 0 : ease((t - (dur - 0.75)) / 0.75);
    const veil = clamp01(Math.max(fadeIn, fadeOut));
    if (veil > 0.002) {
      g.fillStyle = rgba(0, 0, 0, veil);
      g.fillRect(0, 0, W, H);
    }
  }

  // Both the movie and the canvas fallback share the same caption and skip cues.
  const cuts = [];
  let duration = 0;
  for (const page of PAGES) {
    cuts.push(duration);
    duration += page.hold;
  }

  function show() {
    if (open) return;
    const root = document.createElement('div');
    root.id = 'hud-intro';
    root.innerHTML = `
      <div class="intro-frame">
        <video muted playsinline disablepictureinpicture></video>
        <p role="status"></p>
      </div>
      <span>Space · next　 Esc · skip</span>`;
    const video = root.querySelector('video');
    const caption = root.querySelector('p');
    const active = { root, page: 0, turn, stop };
    open = active;
    document.body.appendChild(root);

    let frame, timeout, canvas, since, movieURL;
    function stop() {
      cancelAnimationFrame(frame);
      clearTimeout(timeout);
      video.onended = video.onerror = video.onwaiting = video.onplaying = video.onloadedmetadata = null;
      video.pause();
      if (movieURL) URL.revokeObjectURL(movieURL);
    }
    function fallback() {
      if (open !== active || canvas) return;
      stop();
      canvas = document.createElement('canvas');
      canvas.width = W;
      canvas.height = H;
      video.replaceWith(canvas);
      video.removeAttribute('src');
      video.load();
      const g = canvas.getContext('2d');
      if (!g) return close();
      since = performance.now();
      function paint(now) {
        if (open !== active) return;
        const age = Math.max(0, (now - since) / 1000);
        if (age >= PAGES[active.page].hold) turn();
        if (open !== active) return;
        const t = Math.max(0, (now - since) / 1000);
        renderScene(g, active.page, t, now / 1000);
        showLine(t);
        frame = requestAnimationFrame(paint);
      }
      frame = requestAnimationFrame(paint);
    }
    function turn() {
      if (++active.page >= PAGES.length) return close();
      if (canvas) since = performance.now();
      else if (video.readyState >= 1) video.currentTime = cuts[active.page];
    }
    function showLine(age) {
      const page = PAGES[active.page];
      if (caption.textContent !== page.text) caption.textContent = page.text;
      // Clear the text just before the pupil contracts.
      const remaining = page.hold - age - (active.page === 4 ? .46 : .08);
      caption.style.opacity = Math.max(0, Math.min(1, (age - (active.page ? .2 : 0)) / .32, remaining / .35));
    }
    function sync() {
      if (open !== active || canvas) return;
      const time = video.currentTime;
      while (active.page + 1 < cuts.length && time >= cuts[active.page + 1]) active.page++;
      showLine(time - cuts[active.page]);
      frame = requestAnimationFrame(sync);
    }
    function watchLoad() {
      clearTimeout(timeout);
      timeout = setTimeout(fallback, 10000);
    }

    video.muted = true;
    video.onerror = fallback;
    video.onwaiting = watchLoad;
    video.onplaying = () => clearTimeout(timeout);
    video.onended = close;
    video.onloadedmetadata = () => {
      if (!Number.isFinite(video.duration) || Math.abs(video.duration - duration) > .25) return fallback();
      // The standalone film also has a subtitle track. The game draws its own.
      for (const track of video.textTracks) track.mode = 'disabled';
      if (active.page) video.currentTime = cuts[active.page];
    };
    watchLoad();
    const source = globalThis.HushOpening;
    if (source.startsWith('data:')) {
      // A blob keeps the embedded film seekable without handing a huge URL to the decoder.
      const base64 = source.slice(source.indexOf(',') + 1);
      let bytes;
      if (Uint8Array.fromBase64) bytes = Uint8Array.fromBase64(base64);
      else {
        const binary = atob(base64);
        bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
      }
      movieURL = URL.createObjectURL(new Blob([bytes], {type: source.slice(5, source.indexOf(';'))}));
    }
    video.src = movieURL || source;
    video.play().catch(fallback);
    sync();
  }

  function close() {
    if (!open) return;
    const { root, stop } = open;
    stop();
    open = null;
    root.classList.add('closing');
    setTimeout(() => root.remove(), 750);
    cache = sharedBody = sharedUpper = sharedLower = sharedIrisPlate = null;
    try { localStorage.setItem(KEY, '1'); } catch { /* shown again next time */ }
  }

  // While the opening is up, nothing reaches the sea underneath.
  for (const type of ['keydown', 'keyup', 'pointerdown', 'pointerup', 'mousedown', 'mouseup', 'click', 'wheel', 'contextmenu']) {
    window.addEventListener(type, (event) => {
      if (!open) return;
      if (event.type === 'keydown' && /^F\d+$/.test(event.code)) return;
      event.stopImmediatePropagation();
      if (event.cancelable) event.preventDefault();
      if (type === 'keydown' && event.code === 'Escape') {
        close();
      } else if ((type === 'keydown' && ['Space', 'Enter'].includes(event.code) && !event.repeat) || type === 'pointerdown') {
        open.turn();
      }
    }, { capture: true, passive: false });
  }

  globalThis.HushIntro = { show, close, get open() { return Boolean(open); } };
  // (A new voyage plays it from the opening screen; ?intro replays it on demand.)
  if (new URLSearchParams(location.search).has('intro')) {
    // Synchronous world setup can take longer than the video stall timeout.
    if (document.readyState === 'loading') window.addEventListener('DOMContentLoaded', show, {once: true});
    else show();
  }
}());
