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
    shrine(getWorld, getHud);
  }
  // The shrine in Frog Village: three empty cups, and a question.
  function shrine(getWorld, getHud) {
    const style = document.createElement('style');
    style.textContent = `
      #shrine-hint { position: fixed; left: 50%; bottom: 215px; transform: translateX(-50%); z-index: 7; font: 16px/1.3 Georgia, serif; letter-spacing: .06em; color: #fff2d8; background: #2a1408ee; border: 1px solid #ffcf6a; border-radius: 999px; padding: 11px 22px; cursor: pointer; }
      #shrine-ask { position: fixed; left: 50%; top: 50%; transform: translate(-50%, -50%); z-index: 20; width: min(440px, 90vw); text-align: center; font: 16px/1.55 Georgia, serif; color: #f4ecd8; background: #101c1ff5; border: 1px solid #ffcf6a; border-radius: 14px; padding: 26px 28px 22px; box-shadow: 0 24px 70px #000c; }
      #shrine-hint[hidden], #shrine-ask[hidden] { display: none; }
      #shrine-ask .cups { display: flex; justify-content: center; gap: 26px; margin: 0 0 16px; }
      #shrine-ask .cups i { width: 46px; height: 24px; border-radius: 4px 4px 22px 22px; background: #efe6cf; box-shadow: inset 0 5px 0 #5a4630; transition: box-shadow .5s; }
      #shrine-ask .cups.full i { box-shadow: inset 0 5px 0 #dff4ff; }
      #shrine-ask .row { display: flex; gap: 12px; justify-content: center; margin-top: 18px; }
      #shrine-ask button { font: inherit; color: #f4ecd8; background: none; border: 1px solid #ffffff66; border-radius: 999px; padding: 9px 20px; cursor: pointer; }
      #shrine-ask button.yes { background: #ffcf6a; border-color: #ffcf6a; color: #241404; }`;
    document.head.append(style);
    const hint = document.createElement('button'); hint.type = 'button'; hint.id = 'shrine-hint'; hint.hidden = true; hint.textContent = 'Place three sake cups at the shrine  [E]';
    const ask = document.createElement('div'); ask.id = 'shrine-ask'; ask.hidden = true;
    ask.innerHTML = '<div class="cups"><i></i><i></i><i></i></div><div class="say">You set three sake cups before the stone frog. They are empty.<br>Would you like to fill them?</div><div class="row"><button type="button" class="yes">Fill the three cups</button><button type="button" class="no">Leave them</button></div>';
    document.body.append(hint, ask);
    for (const el of [hint, ask]) for (const type of ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'click']) el.addEventListener(type, e => e.stopPropagation());
    let pouring = 0;
    const close = () => { ask.hidden = true; clearTimeout(pouring); pouring = 0; ask.querySelector('.cups').classList.remove('full'); };
    const open = () => { if (getWorld()?.state.shrine) { ask.hidden = false; hint.hidden = true; } };
    hint.addEventListener('click', open);
    ask.querySelector('.no').addEventListener('click', close);
    ask.querySelector('.yes').addEventListener('click', () => {
      if (pouring) return;
      ask.querySelector('.cups').classList.add('full');
      pouring = setTimeout(() => { close(); getWorld().summonLord(); }, 900);
    });
    addEventListener('keydown', e => {
      if (e.repeat || document.querySelector('#title:not(.gone)') || getHud()?.isPaused?.() || getHud()?.isDocked?.()) return;
      if (e.code === 'KeyE' && ask.hidden && !hint.hidden) { e.stopImmediatePropagation(); e.preventDefault(); open(); }
      else if (e.code === 'Escape' && !ask.hidden) { e.stopImmediatePropagation(); e.preventDefault(); close(); }
    }, true);
    (function watch() {
      requestAnimationFrame(watch);
      const s = getWorld()?.state, near = Boolean(s?.shrine) && !document.querySelector('#title:not(.gone)') && !getHud()?.isDocked?.();
      hint.hidden = !near || !ask.hidden;
      if (!near && !ask.hidden) close();
    })();
  }
  return { create };
})();
