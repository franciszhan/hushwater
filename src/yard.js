// The yard's points on the boat: one ring per service, pinned to the part of the boat it changes.
(() => {
  'use strict';
  // Where each service sits on the hull, in the boat's own space (x forward, y up, z to starboard).
  const SPOTS = {
    hull: [-8, 6, 17], gun: [30, 16, 0], rig: [6, 52, 0], deco: [-37, 16, 0], look: [-10, 40, 0],
    rod: [-4, 20, -16], arms: [14, 24, 12], repair: [24, 1, 14], brew: [-28, 6, 15]
  };
  let layer = null, sig = '';
  function update(renderer) {
    const yard = document.getElementById('hud-yard');
    if (!yard?.open || !renderer?.yardPins) { if (layer) layer.hidden = true; return; }
    if (!layer) { layer = document.createElement('div'); layer.id = 'yard-pins'; yard.append(layer); }
    layer.hidden = false;
    // The harpoon's forging line is drawn by the stage; inside the yard's own dialog it is lit and can be seen.
    const iron = document.getElementById('hud-iron');
    if (iron && iron.parentElement !== yard) yard.append(iron);
    const tabs = [...yard.querySelectorAll('#hud-yard-tabs .hud-tab')].filter(t => SPOTS[t.dataset.hudId]);
    const now = tabs.map(t => t.dataset.hudId).join();
    if (now !== sig) {
      sig = now;
      layer.innerHTML = tabs.map(t => '<button type="button" class="yard-pin" data-hud-action="yardTab" data-hud-id="' + t.dataset.hudId + '">' +
        '<i>' + t.querySelector('svg').outerHTML + '</i><span>' + t.title + '</span></button>').join('');
    }
    const at = renderer.yardPins(SPOTS), W = innerWidth, H = innerHeight;
    const pins = [...layer.children].map(el => ({ el, x: at[el.dataset.hudId][0] * W, y: at[el.dataset.hudId][1] * H }));
    // None goes up under the shelf or off the foot of the screen.
    const top = document.getElementById('hud-yard-main').getBoundingClientRect().bottom + 30;
    for (const p of pins) p.y = Math.min(H - 100, Math.max(top, p.y));
    // Rings that would sit on one another are eased apart, the same way every frame, so they do not jitter.
    for (let pass = 0; pass < 8; pass++) for (let i = 0; i < pins.length; i++) for (let j = i + 1; j < pins.length; j++) {
      const a = pins[i], b = pins[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1;
      if (d >= 84) continue;
      const push = (84 - d) / 2 / d;
      a.x -= dx * push; a.y -= dy * push; b.x += dx * push; b.y += dy * push;
    }
    const chosen = yard.dataset.tab;
    for (const p of pins) {
      p.el.style.transform = 'translate(' + Math.round(p.x) + 'px,' + Math.round(p.y) + 'px)';
      p.el.setAttribute('aria-pressed', String(p.el.dataset.hudId === chosen));
    }
  }
  globalThis.HushYard = { update };
})();
