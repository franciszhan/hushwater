// Two things asked for at the moment they matter: winding an empty cast back in, and what to do when the hull is failing.
globalThis.HushHelm = (() => {
  'use strict';
  const LOW = .35;
  function create(getWorld, getHud) {
    const style = document.createElement('style');
    style.textContent = `
      #helm { position: fixed; left: 50%; bottom: 150px; transform: translateX(-50%); z-index: 7; display: flex; flex-direction: column; align-items: center; gap: 10px; pointer-events: none; font: 13px/1.35 "Palatino Linotype", serif; color: #eef2ea; }
      #helm [hidden] { display: none !important; }
      #helm button { pointer-events: auto; font: inherit; letter-spacing: .08em; color: #eef2ea; background: #0d1f26e6; border: 1px solid #ffffff55; border-radius: 999px; padding: 8px 18px; cursor: pointer; }
      #helm button:hover { border-color: #fff; }
      #helm button.reel { font-size: 17px; padding: 12px 26px; border: 2px solid #ffcf6a; background: #2a1c08f2; box-shadow: 0 4px 18px #000a; }
      #helm kbd { font: inherit; border: 1px solid #ffffff66; border-radius: 4px; padding: 0 6px; margin-left: 8px; }
      #helm .low { display: flex; gap: 16px; align-items: center; background: #2a0f10ee; border: 1px solid #e8604c; border-radius: 12px; padding: 10px 16px; }
      #helm .low b { display: block; letter-spacing: .14em; text-transform: uppercase; color: #ffb0a0; }
      #helm .arrow { display: inline-block; font-size: 18px; }`;
    document.head.append(style);
    const box = document.createElement('div');
    box.id = 'helm';
    box.innerHTML = '<div class="low" hidden><div><b>Hull failing</b><span class="where"></span></div><button type="button" class="mend"></button></div><button type="button" class="reel" hidden>✕ Cancel cast<kbd>right-click</kbd><kbd>R</kbd></button>';
    document.body.append(box);
    const low = box.querySelector('.low'), where = box.querySelector('.where'), mend = box.querySelector('.mend'), reel = box.querySelector('.reel');
    // Clicks here must not fall through to the sea.
    for (const type of ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'click']) box.addEventListener(type, e => e.stopPropagation());
    reel.addEventListener('click', () => { getWorld().interact('reelIn'); reel.blur(); });
    mend.addEventListener('click', () => { getWorld().interact('use', 'kit'); mend.blur(); });

    // The nearest place that will mend her: home, a trader's landing, or the shell town.
    function port(world) {
      const s = world.state, b = s.boat, places = [{ x: s.port.x, y: s.port.y, name: s.port.name }];
      for (const i of s.islands || []) if (i.feature === 'trader') places.push({ x: i.x, y: i.y, name: "Trader's Landing" });
      for (const c of s.creatures || []) if (c.species === 'merchant' && c.visible) places.push({ x: c.x, y: c.y, name: 'The Shell Town' });
      let best = null;
      for (const p of places) { p.far = Math.hypot(p.x - b.x, p.y - b.y); if (!best || p.far < best.far) best = p; }
      return best;
    }
    function tick() {
      requestAnimationFrame(tick);
      const world = getWorld(), hud = getHud();
      if (!world || !hud) return;
      const s = world.state, b = s.boat, away = hud.isPaused?.() || hud.isDocked?.() || document.querySelector('#title:not(.gone)');   // nothing over the opening screen
      const waiting = !away && s.line && !s.reel && s.line.phase !== 'towing' && s.line.phase !== 'winding';
      reel.hidden = !waiting;
      const failing = !away && !s.sinking && b.hull > 0 && b.hull < b.maxHull * LOW;
      low.hidden = !failing;
      if (!failing) return;
      const p = port(world), kits = s.items?.kit || 0, angle = Math.atan2(p.y - b.y, p.x - b.x);
      const text = 'Nearest port: ' + p.name + ' · ' + Math.round(p.far) + ' ';
      if (where.dataset.text !== text) { where.dataset.text = text; where.innerHTML = ''; const arrow = document.createElement('span'); arrow.className = 'arrow'; arrow.textContent = '➤'; where.append(text, arrow); }
      where.querySelector('.arrow').style.transform = 'rotate(' + angle + 'rad)';
      const label = kits ? 'Use Repair Kit ×' + kits + '  (T)' : 'No kit · buy one at port';
      if (mend.textContent !== label) mend.textContent = label;
      mend.disabled = !kits;
    }
    requestAnimationFrame(tick);
  }
  return { create };
})();
