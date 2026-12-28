// The radar: a small round chart at the bottom right. It shows only what is close (about two screens each way):
// the waters as soft colour, land as sand, bosses as slow red pulses, and things worth a look as glints.
(() => {
  'use strict';
  const TAU = Math.PI * 2, SIZE = 150, SHOWN = 208, SHARP = 2, REACH = HushCartography.reach, CELLS = 26;
  const WATERS = HushCartography.waters;
  let root = null, key = null, chart = null, g = null, small = null, sg = null, clock = 0, sampled = 0, spots = [], pulse = 0;

  function mount() {
    if (root || typeof document === 'undefined') return;
    const style = document.createElement('style');
    style.textContent = `#hud-radar{position:fixed;right:22px;bottom:22px;width:${SHOWN}px;height:${SHOWN}px;background:#0e2b31;border-radius:50%;z-index:6;pointer-events:none;
      box-shadow:0 0 0 2px #e8d59a,0 0 0 6px #0b1a1f,0 0 0 7px #e8d59a80,0 8px 24px #0009;overflow:hidden;transition:opacity .4s}
      #hud-radar.off{opacity:0}#hud-radar canvas{width:100%;height:100%;display:block}
      #radar-key{position:fixed;z-index:6;pointer-events:none;display:flex;gap:11px;justify-content:center;width:${SHOWN}px;font:600 11px/1 system-ui,sans-serif;letter-spacing:.06em;color:#f4ecd6;text-shadow:0 1px 4px #000,0 0 8px #000}
      #radar-key i{display:inline-block;width:9px;height:9px;border-radius:50%;margin-right:4px;border:1px solid #0008}#radar-key.off{display:none}`;
    document.head.appendChild(style);
    root = document.createElement('div');
    root.id = 'hud-radar';
    chart = document.createElement('canvas');
    chart.width = chart.height = SIZE * 2 * SHARP;
    root.appendChild(chart);
    document.body.appendChild(root);
    g = chart.getContext('2d');
    key = document.createElement('div');
    key.id = 'radar-key';
    key.innerHTML = '<span><i style="background:#fff"></i>You</span><span><i style="background:#5cff7a"></i>Finja</span><span><i style="background:#ff5a3a"></i>Danger</span><span><i style="background:#ffd24a"></i>Port</span>';
    document.body.appendChild(key);
    small = document.createElement('canvas');
    small.width = small.height = CELLS;
    sg = small.getContext('2d');
  }

  // The waters round the boat, as a tiny picture that is stretched soft over the chart.
  function sample(world, bx, by) {
    const image = sg.createImageData(CELLS, CELLS), step = REACH * 2 / CELLS;
    for (let j = 0; j < CELLS; j++) for (let i = 0; i < CELLS; i++) {
      const c = WATERS[world.biomeAt(bx + (i + .5 - CELLS / 2) * step, by + (j + .5 - CELLS / 2) * step)] || WATERS.shelf, k = (j * CELLS + i) * 4;
      image.data[k] = c[0]; image.data[k + 1] = c[1]; image.data[k + 2] = c[2]; image.data[k + 3] = 255;
    }
    sg.putImageData(image, 0, 0);
    sampled = { x: bx, y: by };
  }

  function gather(state) {
    const out = [], species = globalThis.HushWorld?.species || {}, b = state.boat;
    const put = (kind, x, y, extra) => { if (Math.hypot(x - b.x, y - b.y) < REACH * 1.05) out.push({ kind, x, y, ...extra }); };
    for (const c of state.creatures || []) {
      if(c.visible===false)continue;
      const d = species[c.species] || {};
      if (c.npc) put('folk', c.x, c.y);
      else if (c.chief) { if (!c.downed && !c.spent) put('chief', c.x, c.y, { sealed: c.sealed, threat: c.threat }); }
      else if (d.boss) { if (!c.spent) { if (Math.hypot(c.x - b.x, c.y - b.y) < 620) met.add(c.species); put('boss', c.x, c.y, { awake: !c.asleep, species: c.species }); } }
      else if (d.hostile) put('foe', c.x, c.y);
      else if (c.vessel || c.species === 'merchant') put('port', c.x, c.y);
      else if ((c.shiny || d.rarity === 'Legend' || d.legend) && (c.shown || 0) > .4) put('odd', c.x, c.y);
    }
    const lairKind = (kind) => kind === 'gate' || kind === 'watchers' || kind === 'metropolis' || Boolean(globalThis.HushLairs?.has?.(kind));
    for (const m of state.landmarks || []) if (lairKind(m.kind)) put('lair', m.x, m.y);
    for (const m of state.landmarks || []) if (m.kind === 'gauntlet') for (const stage of m.stages || []) put('lock', stage.x, stage.y, { cleared: stage.cleared });
    for (const m of state.marks || []) if (Number.isFinite(m?.x)) put('odd', m.x, m.y);
    for (const d of state.digs || []) if (!d.done && (d.marked || d.ghost || d.whirl)) put('odd', d.x, d.y);
    for (const i of state.islands || []) { put('land', i.x, i.y, { size: i.size }); if (i.feature === 'fort') put('foe', i.x, i.y); else if (i.feature === 'trader') put('port', i.x, i.y); }
    if (state.event && Number.isFinite(state.event.x)) put('event', state.event.x, state.event.y);
    if (state.port) put('home', state.port.x, state.port.y);
    return out;
  }

  function draw(state, pin) {
    const W = SIZE * 2, mid = W / 2, scale = mid / REACH, b = state.boat;
    g.setTransform(SHARP, 0, 0, SHARP, 0, 0);
    g.clearRect(0, 0, W, W);
    g.save();
    g.beginPath(); g.arc(mid, mid, mid, 0, TAU); g.clip();
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
    const ox = (sampled.x - b.x) * scale, oy = (sampled.y - b.y) * scale;
    g.filter = 'blur(6px)'; g.globalAlpha = .62;
    g.drawImage(small, ox - 8, oy - 8, W + 16, W + 16);
    g.filter = 'none'; g.globalAlpha = 1;
    // Range rings: one screen, two screens.
    g.strokeStyle = 'rgba(255,255,255,.16)'; g.lineWidth = 1.5;
    g.beginPath(); g.arc(mid, mid, mid * .5, 0, TAU); g.stroke();
    const at = (p) => [mid + (p.x - b.x) * scale, mid + (p.y - b.y) * scale];
    for (const s of spots) if (s.kind === 'land') { const [x, y] = at(s); g.fillStyle = 'rgba(236,220,170,.8)'; g.beginPath(); g.arc(x, y, Math.max(4, (s.size || 80) * scale * .55), 0, TAU); g.fill(); }
    for (const s of spots) {
      const [x, y] = at(s), beat = .5 + .5 * Math.sin(pulse * 3 + x * .05);
      if (s.kind === 'boss' || s.kind === 'lair') {
        const hot = s.kind === 'boss', r = (hot ? 30 : 22) + beat * 12, glow = g.createRadialGradient(x, y, 0, x, y, r);
        glow.addColorStop(0, hot ? (s.awake ? 'rgba(255,60,40,.95)' : 'rgba(255,90,50,.8)') : 'rgba(255,240,230,.85)'); glow.addColorStop(1, 'rgba(255,60,40,0)');
        g.fillStyle = glow; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
        // Once it has been seen, the hot spot wears its face.
        const face = hot && met.has(s.species) ? faceOf(s.species) : null;
        if (face) g.drawImage(face, x - 13, y - 13, 26, 26);
        else { g.fillStyle = hot ? '#fff0e0' : '#d8241a'; g.beginPath(); g.arc(x, y, 4, 0, TAU); g.fill(); }
      } else if (s.kind === 'foe') {
        g.fillStyle = '#ff5a3a'; g.beginPath(); g.moveTo(x, y - 7); g.lineTo(x + 6, y + 5); g.lineTo(x - 6, y + 5); g.closePath(); g.fill();
      } else if (s.kind === 'odd' || s.kind === 'event') {
        const r = (s.small ? 4 : 7) * (.75 + beat * .5);
        g.fillStyle = s.kind === 'event' ? '#9af0ff' : '#fff6c8'; g.strokeStyle = 'rgba(40,30,0,.5)'; g.lineWidth = 1;
        g.beginPath(); g.moveTo(x, y - r * 1.6); g.lineTo(x + r * .45, y - r * .45); g.lineTo(x + r * 1.6, y); g.lineTo(x + r * .45, y + r * .45); g.lineTo(x, y + r * 1.6); g.lineTo(x - r * .45, y + r * .45); g.lineTo(x - r * 1.6, y); g.lineTo(x - r * .45, y - r * .45); g.closePath(); g.fill(); g.stroke();
      } else if (s.kind === 'chief') {
        // A chief: a crown in the colour of how far above the boat it is.
        const tone = s.sealed ? '#8a7a70' : ({ grey: '#c9d2d6', even: '#f4ecd4', amber: '#f2b03a', red: '#ff5a3a' })[s.threat] || '#f2b03a', r = 8 + beat * 2;
        g.fillStyle = tone; g.strokeStyle = 'rgba(30,10,0,.6)'; g.lineWidth = 1.5;
        g.beginPath(); g.moveTo(x - r, y + r * .6); g.lineTo(x - r, y - r * .5); g.lineTo(x - r * .4, y + .5); g.lineTo(x, y - r * .9); g.lineTo(x + r * .4, y + .5); g.lineTo(x + r, y - r * .5); g.lineTo(x + r, y + r * .6); g.closePath(); g.fill(); g.stroke();
      } else if (s.kind === 'folk') {
        // A wanderer: a small friendly sail.
        g.fillStyle = '#8fe8d0'; g.strokeStyle = '#0c2a26'; g.lineWidth = 1.5;
        g.beginPath(); g.moveTo(x, y - 9); g.lineTo(x + 7, y + 4); g.lineTo(x - 5, y + 4); g.closePath(); g.fill(); g.stroke();
        g.fillRect(x - 7, y + 5, 14, 2.5);
      } else if (s.kind === 'lock') {
        g.fillStyle = s.cleared ? '#ffd76a' : '#e8402e'; g.strokeStyle = 'rgba(30,10,0,.6)'; g.lineWidth = 1.5;
        g.beginPath(); g.moveTo(x, y - 7); g.lineTo(x + 6, y); g.lineTo(x, y + 7); g.lineTo(x - 6, y); g.closePath(); g.fill(); g.stroke();
      } else if (s.kind === 'port' || s.kind === 'home') {
        g.fillStyle = '#ffd24a'; g.strokeStyle = '#3a2a08'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 7, 0, TAU); g.fill(); g.stroke();
        g.fillStyle = '#3a2a08'; g.fillRect(x - 1.5, y - 5, 3, 10); g.fillRect(x - 4.5, y - 2, 9, 2.5);
      }
    }
    // Home, when it is off the chart: a gold tick on the rim.
    if (state.port) {
      const dx = state.port.x - b.x, dy = state.port.y - b.y, d = Math.hypot(dx, dy);
      if (d > REACH) { const a = Math.atan2(dy, dx); g.fillStyle = '#ffd24a'; g.beginPath(); g.arc(mid + Math.cos(a) * (mid - 10), mid + Math.sin(a) * (mid - 10), 6, 0, TAU); g.fill(); }
    }
    // What the mapmaker marked, when it is off the chart: a pale blue tick on the rim.
    for (const m of state.marks || []) {
      if (!Number.isFinite(m?.x)) continue;
      const dx = m.x - b.x, dy = m.y - b.y, d = Math.hypot(dx, dy);
      if (d > REACH) { const a = Math.atan2(dy, dx); g.fillStyle = '#9adfff'; g.beginPath(); g.arc(mid + Math.cos(a) * (mid - 10), mid + Math.sin(a) * (mid - 10), 5, 0, TAU); g.fill(); }
    }
    // Keep the selected course visible even beyond radar range.
    function bearing(p,flag){
      const dx=p.x-b.x,dy=p.y-b.y,angle=Math.atan2(dy,dx),len=Math.min(mid-25,Math.hypot(dx,dy)*scale);
      const x=mid+Math.cos(angle)*len,y=mid+Math.sin(angle)*len;
      g.save();
      g.strokeStyle=flag?'#ffb86c':'#ffdf91';g.lineWidth=2;g.setLineDash([5,6]);
      g.beginPath();g.moveTo(mid,mid);g.lineTo(x,y);g.stroke();g.setLineDash([]);
      g.translate(x,y);g.strokeStyle='#162831';g.lineWidth=4;g.fillStyle=flag?'#ffaf64':'#fff2b2';
      g.beginPath();
      if(flag){g.moveTo(-5,13);g.lineTo(-5,-13);g.lineTo(14,-6);g.lineTo(-5,2)}
      else {g.moveTo(0,-14);g.quadraticCurveTo(2,-2,12,0);g.quadraticCurveTo(2,2,0,14);g.quadraticCurveTo(-2,2,-12,0);g.quadraticCurveTo(-2,-2,0,-14)}
      g.stroke();g.fill();g.restore();
    }
    if(pin)bearing(pin,true);
    else if(state.lamp&&!state.boss)bearing(state.lamp,false);
    // Your finja: a green dot, never lost under anything else.
    const mate = state.frogPal;
    if (mate) { const [x, y] = at(mate), dx = x - mid, dy = y - mid, far = Math.hypot(dx, dy) || 1, k = Math.max(1, 22 / far); g.fillStyle = '#5cff7a'; g.strokeStyle = '#06210e'; g.lineWidth = 3; g.beginPath(); g.arc(mid + dx * k, mid + dy * k, 7, 0, TAU); g.fill(); g.stroke(); }
    for (const f of state.frogs || []) if (f.threat) { const [x, y] = at(f); g.fillStyle = '#ff5a3a'; g.beginPath(); g.arc(x, y, 5, 0, TAU); g.fill(); }
    // North, so the chart can be read.
    g.fillStyle = '#e8d59a'; g.font = '700 17px system-ui, sans-serif'; g.textAlign = 'center'; g.fillText('N', mid, 22);
    // The boat: a white arrow that turns with the bow, inside a ring of its own.
    g.translate(mid, mid);
    g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 2; g.beginPath(); g.arc(0, 0, 16 + Math.sin(pulse * 3) * 1.5, 0, TAU); g.stroke();
    g.rotate(b.angle || 0); g.scale(1.25, 1.25);
    g.fillStyle = '#fffaf0'; g.strokeStyle = '#1c2226'; g.lineWidth = 2.5;
    g.beginPath(); g.moveTo(13, 0); g.lineTo(-9, 8); g.lineTo(-4, 0); g.lineTo(-9, -8); g.closePath(); g.fill(); g.stroke();
    g.restore();
    // A soft dark rim so the edge fades like an old chart.
    const rim = g.createRadialGradient(mid, mid, mid * .7, mid, mid, mid);
    rim.addColorStop(0, 'rgba(10,18,26,0)'); rim.addColorStop(1, 'rgba(10,18,26,.34)');
    g.fillStyle = rim; g.beginPath(); g.arc(mid, mid, mid, 0, TAU); g.fill();
  }

  const met = new Set(), faces = new Map();
  function faceOf(id) {
    if (faces.has(id)) { const image = faces.get(id); return image && image.complete && image.naturalWidth ? image : null; }
    const url = globalThis.HushPortrait?.(id);
    if (!url) { faces.set(id, null); return null; }
    const image = new Image(); image.src = url; faces.set(id, image);
    return null;
  }
  function update(world, hud, dt, pin) {
    mount();
    if (!root || !world?.state) return;
    const state = world.state, hidden = Boolean(hud?.isPaused?.() || hud?.isDocked?.() || state.sinking || state.reel || state.haul);
    root.classList.toggle('off', hidden);
    key.classList.toggle('off', hidden || Boolean(document.querySelector('#title:not(.gone)')));
    const box = root.getBoundingClientRect(); key.style.left = box.left + 'px'; key.style.top = (box.bottom + 14) + 'px';
    if (hidden) return;
    pulse += dt; clock -= dt;
    if (!sampled || Math.hypot(sampled.x - state.boat.x, sampled.y - state.boat.y) > REACH * .12) sample(world, state.boat.x, state.boat.y);
    if (clock <= 0) { clock = .4; spots = gather(state); }
    draw(state, pin);
  }

  globalThis.HushRadar = { update, WATERS, REACH };
})();
