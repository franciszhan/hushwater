// The opening screen: the name, a short menu, three voyages, options. The sea behind it is the game itself.
'use strict';
(function () {
  const CSS = `
  #title{position:fixed;inset:0;z-index:20;display:flex;flex-direction:column;justify-content:center;padding-left:8vw;color:#f4ecd6;
    font-family:var(--h-type);background:linear-gradient(90deg,#06140fb8 0%,#06140f66 28%,#06140f00 52%),linear-gradient(0deg,#06140f59 0%,#06140f00 26%);
    transition:opacity .9s;user-select:none}
  #title.gone{opacity:0;pointer-events:none}
  #title h1{margin:0;font-weight:400;font-size:clamp(46px,7.6vw,118px);line-height:1;letter-spacing:.06em;font-variant:small-caps;text-shadow:0 3px 22px #000a}
  #title h1 b{font-weight:400;font-size:1.22em}
  #title .rule{width:min(440px,40vw);height:12px;margin:10px 0 4px;opacity:.85}
  #title .sub{margin:0 0 6vh;font-size:clamp(14px,1.3vw,20px);letter-spacing:.34em;font-variant:small-caps;color:#cfd8c2}
  #title nav{display:flex;flex-direction:column;align-items:flex-start;gap:4px;min-height:36vh}
  #title button{appearance:none;border:0;background:none;color:inherit;font:inherit;cursor:pointer;text-align:left;font-variant:small-caps;letter-spacing:.09em;
    font-size:clamp(20px,2.1vw,32px);padding:4px 46px 6px 20px;text-shadow:0 2px 10px #000c}
  #title button:hover,#title button:focus-visible{outline:none;background:linear-gradient(90deg,#d9b55c00,#d9b55c66 14%,#d9b55c2e 74%,#d9b55c00);color:#fff8e2}
  #title button small{display:block;font-size:.56em;letter-spacing:.14em;color:#c3cdb8}
  #title button.quiet{font-size:clamp(15px,1.3vw,19px);color:#c3cdb8}
  #title .row{display:grid;grid-template-columns:11em 16em;align-items:center;gap:16px;padding:6px 20px;font-size:clamp(17px,1.6vw,24px);font-variant:small-caps;letter-spacing:.08em}
  #title .row input[type=range]{width:100%;accent-color:#d9b55c}
  #title .row .set{display:flex;gap:2px}
  #title .row .set button{font-size:.86em;padding:2px 14px}
  #title .row .set button[aria-pressed=true]{color:#ffd877;text-decoration:underline;text-underline-offset:6px}
  #title .note{padding:8px 20px;font-size:17px;color:#cfd8c2}
  body.titled #sea-scene,body.titled #hush-hud,body.titled #stage,body.titled [id^="hud-"]:not(#hud-intro),body.titled #chart-button,body.titled #chart-note{visibility:hidden!important}
  `;
  const RULE = '<svg class="rule" viewBox="0 0 440 12" preserveAspectRatio="none" aria-hidden="true"><path d="M2 7C60 2 96 11 150 7s92-5 140-1 92 5 148-1" fill="none" stroke="#d9b55c" stroke-width="1.6" stroke-linecap="round"/></svg>';

  function create({ slots, current, options, onOption, onPlay, onErase, onExit }) {
    const style = document.createElement('style');
    style.textContent = CSS;
    document.head.appendChild(style);
    const root = document.createElement('div');
    root.id = 'title';
    root.innerHTML = '<h1><b>W</b>icko</h1>' + RULE + '<p class="sub">and the Lost Lamp</p><nav></nav>';
    const nav = root.querySelector('nav');
    let page = 'main', erasing = 0, up = false;

    const button = (label, action, note, cls) => '<button type="button" data-do="' + action + '"' + (cls ? ' class="' + cls + '"' : '') + '>' + label + (note ? '<small>' + note + '</small>' : '') + '</button>';
    const choice = (name, list) => '<div class="set">' + list.map(([value, label]) => '<button type="button" data-do="set" data-name="' + name + '" data-value="' + value + '" aria-pressed="' + (String(options()[name]) === String(value)) + '">' + label + '</button>').join('') + '</div>';
    const slider = (name, label, min, max) => '<label class="row"><span>' + label + '</span><input type="range" data-name="' + name + '" min="' + min + '" max="' + max + '" step="0.05" value="' + options()[name] + '"></label>';
    const words = (save) => (save ? 'Level ' + save.level + ' · ' + save.crowns + ' crowns · ' + save.lamps + ' of 30 lamps' : 'Empty');

    function paint(focus) {
      const all = slots(), now = all[current() - 1];
      let html = '';
      if (page === 'main') {
        if (now) html += button('Continue', 'go', 'Voyage ' + current() + ' · ' + words(now));
        html += button('Save files', 'voyages', 'Three voyages') + button('Options', 'options') + button('Exit game', 'exit');
      } else if (page === 'voyages') {
        all.forEach((save, i) => {
          html += button('Voyage ' + (i + 1), 'slot' + (i + 1), words(save));
          if (save) html += button(erasing === i + 1 ? 'Click again to erase voyage ' + (i + 1) : 'Erase', 'erase' + (i + 1), '', 'quiet');
        });
        html += button('Back', 'main');
      } else if (page === 'options') {
        html += slider('volume', 'Sound', 0, 1) + slider('music', 'Music', 0, 1) + slider('brightness', 'Brightness', 0.6, 1.4) +
          '<div class="row"><span>Frame rate</span>' + choice('fps', [[30, '30'], [60, '60'], [0, 'Unlimited']]) + '</div>' +
          '<div class="row"><span>Painting</span>' + choice('look', [['fine', 'Fine'], ['glade', 'Glade'], ['old', 'Broad']]) + '</div>' +
          '<div class="row"><span>Full screen</span><div class="set"><button type="button" data-do="full">' + (document.fullscreenElement ? 'Leave' : 'Enter') + '</button></div></div>' +
          button('Back', 'main');
      } else html = '<p class="note">Your voyage is saved. You can close this window now.</p>' + button('Back', 'main');
      nav.innerHTML = html;
      const at = nav.querySelector(focus || 'button');
      at?.focus({ preventScroll: true });
    }

    function run(el) {
      const what = el.dataset.do, n = Number(what.slice(-1));
      if (what === 'go') return onPlay(current());
      if (what.startsWith('slot')) return onPlay(n);
      if (what.startsWith('erase')) {
        if (erasing !== n) { erasing = n; return paint('[data-do="erase' + n + '"]'); }
        erasing = 0; onErase(n); return paint();
      }
      erasing = 0;
      if (what === 'set') { onOption(el.dataset.name, el.dataset.value); return paint('[data-name="' + el.dataset.name + '"][data-value="' + el.dataset.value + '"]'); }
      if (what === 'full') {
        const done = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
        return void Promise.resolve(done).then(() => paint('[data-do="full"]'), () => {});
      }
      if (what === 'exit') { onExit(); page = 'bye'; return paint(); }
      page = what;
      paint();
    }
    root.addEventListener('click', (event) => { const el = event.target.closest('button[data-do]'); if (el) run(el); });
    root.addEventListener('input', (event) => { if (event.target.dataset.name) onOption(event.target.dataset.name, event.target.value); });

    // While the menu is up, no key reaches the sea behind it.
    for (const type of ['keydown', 'keyup']) window.addEventListener(type, (event) => {
      if (!up || /^F\d+$/.test(event.code)) return;
      event.stopImmediatePropagation();
      if (type !== 'keydown') return;
      const list = [...nav.querySelectorAll('button, input')], i = list.indexOf(document.activeElement);
      if (event.code === 'ArrowDown' || event.code === 'ArrowUp') { event.preventDefault(); list[(i + (event.code === 'ArrowDown' ? 1 : -1) + list.length) % list.length]?.focus(); }
      else if (event.code === 'Escape' && page !== 'main') { event.preventDefault(); page = 'main'; paint(); }
    }, { capture: true });

    return {
      open() { up = true; page = 'main'; document.body.classList.add('titled'); document.body.appendChild(root); root.classList.remove('gone'); paint(); },
      close() { up = false; root.classList.add('gone'); document.body.classList.remove('titled'); setTimeout(() => { if (!up) root.remove(); }, 1000); },
      get up() { return up; },
    };
  }
  globalThis.HushTitle = { create };
}());
