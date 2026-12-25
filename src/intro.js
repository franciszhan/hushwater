// The opening: how the thirty lamps went out, told over the constellation they make, with one small boat in a lot of
// dark. Shown once (and again on a new voyage). Space or a click turns the page; Escape skips.
'use strict';
(function () {
  const PAGES = [
    { hold: 5.2, text: 'Thirty lamps once held the night over this water.' },
    { hold: 4.6, text: 'Under each of them, something great lay asleep.' },
    { hold: 5.0, text: 'Then the oil ran out. One by one, the lamps went dark.' },
    { hold: 5.4, text: 'What slept began to turn over. The roads drowned.' },
    { hold: 4.8, text: 'One lamp-keeper is left. One small boat.' },
    { hold: 7.0, text: 'Fish to live. Grow until you can face what wakes. Light them again, one after the other, outward to the last.' },
  ];
  const KEY = 'hushwater-intro';
  let open = null;

  // The lamps as stars: the same outward turn the world lays them on.
  const stars = Array.from({ length: 30 }, (_, i) => {
    const a = i * 0.83 + Math.sin(i * 12.9) * 0.25, r = 0.16 + (i / 29) * 0.84;
    return [Math.cos(a) * r, Math.sin(a) * r * 0.62];
  });
  const ease = t => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };

  function draw(g, w, h, page, t, time) {
    const u = Math.min(w, h), cx = w / 2, cy = h * 0.38, R = Math.min(w * 0.36, h * 0.46);
    const sky = g.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#02080d'); sky.addColorStop(0.68, '#06151d'); sky.addColorStop(0.685, '#030d13'); sky.addColorStop(1, '#01060a');
    g.fillStyle = sky; g.fillRect(0, 0, w, h);
    const sea = h * 0.685;

    // How many burn: they kindle, hold, are put out from the far end, and at the last one is lit again.
    const burning = page === 0 ? ease(t / 4) * 30 : page === 1 ? 30 : page === 2 ? 30 * (1 - ease(t / 4.2)) : page === 5 ? ease((t - 2.5) / 1.2) : 0;
    const at = i => [cx + stars[i][0] * R, cy + stars[i][1] * R];
    g.lineWidth = 1;
    for (let i = 0; i < 30; i++) {
      const [x, y] = at(i), lit = Math.max(0, Math.min(1, burning - i));
      if (i && burning > i - 1 && page < 3) {
        const [px, py] = at(i - 1);
        g.strokeStyle = 'rgba(255,230,170,' + (0.16 * lit).toFixed(3) + ')';
        g.beginPath(); g.moveTo(px, py); g.lineTo(x, y); g.stroke();
      }
      const flick = 0.82 + 0.18 * Math.sin(time * 2.1 + i * 1.7);
      if (lit > 0) {
        const glow = g.createRadialGradient(x, y, 0, x, y, u * 0.035);
        glow.addColorStop(0, 'rgba(255,214,120,' + (0.55 * lit * flick).toFixed(3) + ')'); glow.addColorStop(1, 'rgba(255,190,90,0)');
        g.fillStyle = glow; g.fillRect(x - u * 0.04, y - u * 0.04, u * 0.08, u * 0.08);
      }
      g.fillStyle = lit > 0 ? 'rgba(255,241,200,' + (0.35 + 0.65 * lit * flick).toFixed(3) + ')' : 'rgba(150,180,190,.2)';
      g.beginPath(); g.arc(x, y, 1.3 + 1.4 * lit, 0, 7); g.fill();
    }

    // Something turns over under the water: a back like a hill, and one eye.
    const wake = page === 3 ? ease(t / 3) : page === 4 ? 1 - ease(t / 2) : 0;
    if (wake > 0) {
      g.fillStyle = '#000305';
      g.beginPath(); g.moveTo(w * 0.08, sea + 2);
      g.bezierCurveTo(w * 0.26, sea - h * 0.2 * wake, w * 0.6, sea - h * 0.27 * wake, w * 0.94, sea + 2); g.fill();
      const ex = w * 0.62, ey = sea - h * 0.1 * wake, open_ = ease((t - 1.8) / 1.2) * wake;
      g.fillStyle = 'rgba(196,58,34,' + (0.9 * open_).toFixed(3) + ')';
      g.beginPath(); g.ellipse(ex, ey, u * 0.028, u * 0.009 * open_, -0.08, 0, 7); g.fill();
    }

    // Water: a few long dry strokes, moving slowly.
    g.lineCap = 'round';
    for (let i = 0; i < 46; i++) {
      const y = sea + Math.pow((i * 0.618) % 1, 1.6) * (h - sea), x = ((i * 0.381 + time * 0.006 * (1 + i % 3)) % 1.2 - 0.1) * w;
      g.strokeStyle = 'rgba(150,195,200,' + (0.05 + 0.08 * ((i * 0.27) % 1)).toFixed(3) + ')';
      g.lineWidth = 1 + (i % 4) * 0.5;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + w * (0.02 + 0.07 * ((i * 0.53) % 1)), y + Math.sin(time + i) * 1.5); g.stroke();
    }

    // The boat: very small, one lantern. It arrives when the keeper is named.
    const boat = page === 4 ? ease(t / 2.4) : page === 5 ? 1 : 0;
    if (boat > 0) {
      const bx = cx - (1 - boat) * w * 0.18, by = h * 0.74 + Math.sin(time * 0.9) * 2, s = u * 0.0016;
      g.save(); g.translate(bx, by); g.scale(s, s); g.globalAlpha = boat;
      const glow = g.createRadialGradient(34, -40, 0, 34, -40, 90);
      glow.addColorStop(0, 'rgba(255,196,96,.6)'); glow.addColorStop(1, 'rgba(255,170,60,0)');
      g.fillStyle = glow; g.fillRect(-60, -134, 190, 190);
      g.fillStyle = '#010405'; g.beginPath(); g.moveTo(-52, 0); g.quadraticCurveTo(0, 26, 56, -4); g.lineTo(-52, 0); g.fill();
      g.beginPath(); g.ellipse(-6, -16, 6, 14, 0, 0, 7); g.fill(); g.beginPath(); g.moveTo(-24, -28); g.lineTo(12, -28); g.lineTo(-6, -40); g.fill();
      g.strokeStyle = '#010405'; g.lineWidth = 3; g.beginPath(); g.moveTo(26, 0); g.lineTo(34, -38); g.stroke();
      g.fillStyle = '#ffe3a0'; g.beginPath(); g.arc(34, -40, 5, 0, 7); g.fill();
      g.restore();
      if (page === 5 && t > 2.5) {
        const [sx, sy] = at(0), k = ease((t - 2.8) / 2);
        g.strokeStyle = 'rgba(255,214,107,.5)'; g.setLineDash([2, 7]); g.lineWidth = 1;
        g.beginPath(); g.moveTo(bx + 34 * s, by - 40 * s); g.lineTo(bx + 34 * s + (sx - bx - 34 * s) * k, by - 40 * s + (sy - by + 40 * s) * k); g.stroke(); g.setLineDash([]);
      }
    }

    // Rain, hard and slanting, while the sea wakes.
    const rain = page === 2 ? ease(t / 4) * 0.5 : page === 3 ? 1 : page === 4 ? 0.6 : page === 5 ? 0.25 * (1 - ease(t / 5)) : 0;
    if (rain > 0) {
      g.strokeStyle = 'rgba(180,205,215,' + (0.16 * rain).toFixed(3) + ')'; g.lineWidth = 1;
      g.beginPath();
      for (let i = 0; i < 240; i++) {
        const y = ((i * 0.7548 + time * (1.3 + (i % 5) * 0.12)) % 1) * (h + 80) - 40, x = ((i * 0.5698) % 1) * (w + 200) - y * 0.18;
        g.moveTo(x, y); g.lineTo(x - 7, y + 34);
      }
      g.stroke();
    }
  }

  function show() {
    if (open) return;
    const root = document.createElement('div');
    root.id = 'hud-intro';
    root.style.cssText = 'position:fixed;inset:0;z-index:60;background:#02080d;cursor:pointer;opacity:1;transition:opacity 1.2s';
    root.innerHTML = '<canvas style="position:absolute;inset:0;width:100%;height:100%"></canvas>' +
      '<div style="position:absolute;left:50%;bottom:9%;transform:translateX(-50%);width:min(620px,82vw);display:flex;gap:22px;align-items:center">' +
      '<i style="flex:0 0 3px;align-self:stretch;background:#b63a26;border-radius:2px"></i>' +
      '<p style="margin:0;color:#efe8d4;font:300 15px/2 \'Century Gothic\',Avenir,Helvetica,sans-serif;letter-spacing:.22em;text-transform:uppercase;transition:opacity .7s"></p></div>' +
      '<span style="position:absolute;right:28px;bottom:22px;color:#efe8d455;font:10px \'Century Gothic\',sans-serif;letter-spacing:.3em;text-transform:uppercase">Space · next&nbsp;&nbsp;&nbsp;Esc · skip</span>';
    document.body.appendChild(root);
    const canvas = root.querySelector('canvas'), g = canvas.getContext('2d'), line = root.querySelector('p');
    open = { root, page: -1, since: 0, time: 0, last: null };
    const turn = now => {
      open.page++;
      if (open.page >= PAGES.length) return close();
      open.since = now;
      line.style.opacity = 0;
      const page = open.page;
      setTimeout(() => { if (open && open.page === page) { line.textContent = PAGES[page].text; line.style.opacity = 1; } }, page ? 320 : 40);
    };
    open.turn = turn;
    const frame = stamp => {
      if (!open || open.root !== root) return;
      const now = stamp / 1000;
      if (open.page < 0) turn(now);
      if (!open) return;
      open.last = now;
      const dpr = Math.min(devicePixelRatio || 1, 1.5), w = root.clientWidth, h = root.clientHeight;
      if (canvas.width !== Math.round(w * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); }
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      const t = now - open.since;
      draw(g, w, h, open.page, t, now);
      if (t > PAGES[open.page].hold) turn(now);
      if (open) requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }

  function close() {
    if (!open) return;
    const root = open.root;
    open = null;
    root.style.opacity = 0; root.style.pointerEvents = 'none';
    setTimeout(() => root.remove(), 1300);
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
