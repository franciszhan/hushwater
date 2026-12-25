// The stage: the few moments the game stops being a chart and becomes a scene. Letterbox bars close in, a name is
// brushed across the frame, and (after a boss falls) three chests are set out to choose from.
(() => {
  'use strict';
  const PLACES = {
    gate: ['The Pale Gate', 'Something white is kept behind it'], watchers: ['The Watchers', 'Ninety-nine small stones standing in the shallows'],
    metropolis: ['The Drowned City', 'The old world, whole, under the keel'],
  };
  let root = null, card = null, title = null, sub = null, seal = null, spoils = null, until = 0, clock = 0, lastStage = null, lastBoss = null, lampsSeen = null;
  const seen = new Set();

  function mount() {
    if (root || typeof document === 'undefined') return;
    // Brush and ink: headings are roughened like a loaded brush on dry paper (edges wander, dry streaks open in the stroke).
    const ink = document.createElement('div');
    ink.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
    ink.innerHTML = '<svg width="0" height="0" aria-hidden="true"><defs>' +
      '<filter id="hush-ink" x="-10%" y="-25%" width="125%" height="150%"><feTurbulence type="fractalNoise" baseFrequency=".03 .11" numOctaves="2" seed="7" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="8" xChannelSelector="R" yChannelSelector="G" result="d"/>' +
      '<feTurbulence type="fractalNoise" baseFrequency=".010 .5" numOctaves="2" seed="3" result="s"/><feColorMatrix in="s" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -10 6.5" result="streak"/><feComposite in="d" in2="streak" operator="in"/></filter>' +
      '<filter id="hush-rough" x="-5%" y="-10%" width="110%" height="120%"><feTurbulence type="fractalNoise" baseFrequency=".06 .16" numOctaves="2" seed="11" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="2.6" xChannelSelector="R" yChannelSelector="G"/></filter>' +
      '</defs></svg>';
    document.body.appendChild(ink);
    const style = document.createElement('style');
    style.textContent = `
      #stage{position:fixed;inset:0;z-index:7;pointer-events:none;font-family:'Century Gothic',CenturyGothic,'Avenir Next',Avenir,'Helvetica Neue',Helvetica,Arial,sans-serif}
      #stage .bar{position:absolute;left:0;right:0;height:11vh;background:#07090c;transition:transform .9s cubic-bezier(.2,.7,.2,1)}
      #stage .bar.top{top:0;transform:translateY(-101%)}#stage .bar.low{bottom:0;transform:translateY(101%)}
      #stage.on .bar{transform:none}
      #stage-card{position:absolute;left:9vw;bottom:27vh;opacity:0;transform:translateX(-24px);transition:opacity .7s,transform .9s cubic-bezier(.2,.7,.2,1)}
      #stage.on #stage-card{opacity:1;transform:none;transition-delay:.35s}
      #stage-title{position:relative;font-size:clamp(40px,6.6vw,96px);font-weight:900;letter-spacing:.02em;line-height:.95;color:#fdf8ea;text-shadow:0 3px 0 rgba(0,0,0,.5),0 0 40px rgba(0,0,0,.55);padding:0 .35em .08em .1em;filter:url(#hush-ink)}
      #stage-title::after{content:'';position:absolute;right:-.5em;top:-.35em;width:1.5em;height:1.3em;z-index:-1;background:radial-gradient(circle at 22% 68%,#c8241a 0 .11em,transparent .12em),radial-gradient(circle at 54% 30%,#c8241a 0 .06em,transparent .07em),radial-gradient(circle at 76% 58%,#c8241a 0 .15em,transparent .16em),radial-gradient(circle at 90% 16%,#c8241a 0 .04em,transparent .05em),radial-gradient(circle at 38% 12%,#c8241a 0 .035em,transparent .045em)}
      #stage.place #stage-title::after{opacity:.0}
      #stage-title::before{content:'';position:absolute;left:-.3em;right:-.2em;bottom:.02em;height:.42em;z-index:-1;
        background:linear-gradient(90deg,rgba(200,36,26,0),rgba(200,36,26,.92) 8%,rgba(200,36,26,.85) 70%,rgba(200,36,26,0));
        clip-path:polygon(0 38%,6% 12%,22% 24%,41% 6%,63% 20%,82% 4%,100% 30%,97% 78%,80% 94%,58% 82%,37% 100%,17% 84%,3% 92%);transform:skewX(-8deg) scaleY(1.9);transform-origin:50% 80%}
      #stage.place #stage-title::before{background:linear-gradient(90deg,rgba(240,228,190,0),rgba(240,228,190,.5) 10%,rgba(240,228,190,.4) 70%,rgba(240,228,190,0))}
      #stage-sub{margin-top:.5em;font-size:clamp(13px,1.3vw,18px);letter-spacing:.34em;text-transform:uppercase;color:rgba(251,245,228,.82);text-shadow:0 2px 8px #000}
      #stage-seal{position:absolute;left:-3.2em;top:.1em;width:2.5em;height:2.5em;display:grid;place-items:center;background:#c8241a;color:#fff3e0;font-size:clamp(13px,1.4vw,20px);
        font-weight:bold;border-radius:.18em;transform:rotate(-6deg);box-shadow:0 2px 0 rgba(0,0,0,.4);line-height:1.05;text-align:center}
      #stage.place #stage-seal{display:none}
      #stage-face{position:absolute;left:-8.6em;top:-2.2em;width:8em;height:8em;font-size:clamp(13px,1.4vw,20px);display:none;filter:drop-shadow(0 4px 10px rgba(0,0,0,.5))}
      #stage.faced #stage-face{display:block}#stage.faced #stage-card{left:calc(9vw + 9em)}#stage.faced #stage-seal{left:-2.6em;top:3.4em}
      #hud-track{position:fixed;right:16px;top:66px;z-index:5;display:flex;flex-direction:column;gap:6px;pointer-events:none;font-family:'Century Gothic',CenturyGothic,'Avenir Next',Avenir,'Helvetica Neue',Helvetica,Arial,sans-serif;transition:opacity .4s}
      #hud-track.off{opacity:0}
      #hud-track .row{display:flex;align-items:center;gap:8px;justify-content:flex-end;padding:3px 8px 3px 10px;border-radius:20px;background:rgba(10,20,26,.34);backdrop-filter:blur(2px);color:#f4ecd4;font-size:12px;letter-spacing:.04em}
      #hud-track .row.bump{animation:trackbump .7s}
      #hud-track .row.done{background:rgba(200,160,50,.5)}
      #hud-track .pic{width:30px;height:30px;border-radius:50%;background:rgba(244,236,212,.14);display:grid;place-items:center;overflow:hidden;flex:none}
      #hud-track .pic img{width:130%;height:130%;object-fit:contain}
      #hud-track .pic svg{width:18px;height:18px}
      #hud-track .pips{display:flex;gap:3px}#hud-track .pips i{width:7px;height:7px;border-radius:50%;border:1.5px solid rgba(244,236,212,.75)}#hud-track .pips i.on{background:#f4d470;border-color:#f4d470}
      @keyframes trackbump{0%{transform:scale(1)}30%{transform:scale(1.14);background:rgba(240,200,80,.6)}100%{transform:scale(1)}}
      #hud-boss-face{position:absolute;left:-34px;top:50%;width:76px;height:76px;transform:translateY(-50%);pointer-events:none;filter:drop-shadow(0 3px 8px rgba(0,0,0,.5))}
      #spoils{position:fixed;inset:0;z-index:8;display:none;place-items:center;background:radial-gradient(ellipse at center,rgba(8,12,18,.35),rgba(8,12,18,.86));font-family:'Century Gothic',CenturyGothic,'Avenir Next',Avenir,'Helvetica Neue',Helvetica,Arial,sans-serif;pointer-events:auto}
      #spoils.on{display:grid}
      #spoils h2{margin:0 0 .2em;color:#fbf5e4;font-weight:normal;font-size:clamp(22px,3vw,40px);letter-spacing:.14em;text-align:center}
      #spoils p{margin:0 0 1.6em;color:rgba(251,245,228,.7);letter-spacing:.3em;text-transform:uppercase;font-size:12px;text-align:center}
      #spoils .row{display:flex;gap:4vw;justify-content:center}
      #spoils button{all:unset;cursor:pointer;width:clamp(110px,15vw,190px);aspect-ratio:1/1.15;position:relative;display:grid;place-items:center;transition:transform .25s}
      #spoils button:hover{transform:translateY(-10px) scale(1.04)}
      #spoils button svg{width:100%;height:100%;filter:drop-shadow(0 14px 18px rgba(0,0,0,.55))}
      #spoils button.open{pointer-events:none}#spoils button.shut{opacity:.28;pointer-events:none;transform:scale(.92)}
      #spoils .prize{position:absolute;inset:auto 0 -4.4em 0;text-align:center;color:#fbf5e4;font-size:15px;letter-spacing:.06em;opacity:0;transition:opacity .5s .3s}
      #spoils .open .prize{opacity:1}#spoils .prize b{display:block;font-size:11px;letter-spacing:.3em;text-transform:uppercase;margin-bottom:.3em}
      #spoils .lid{transform-origin:50% 46%;transition:transform .5s cubic-bezier(.3,1.6,.5,1)}#spoils .open .lid{transform:translateY(-16px) rotate(-14deg)}
      #spoils .glow{opacity:0;transition:opacity .5s}#spoils .open .glow{opacity:1}`;
    style.textContent += `
      #hud-rise{position:fixed;left:50%;top:21vh;transform:translateX(-50%);z-index:7;pointer-events:none;opacity:0;font-family:'Century Gothic',CenturyGothic,'Avenir Next',Avenir,'Helvetica Neue',Helvetica,Arial,sans-serif;color:#fbf3dc;text-align:center;min-width:420px}
      #hud-rise.on{animation:riseshow 3.4s ease both}
      #hud-rise svg{position:absolute;left:50%;top:50%;width:560px;height:150px;transform:translate(-50%,-50%);z-index:-1;overflow:visible}
      #hud-rise.on svg path{animation:risewipe .55s cubic-bezier(.2,.7,.2,1) both}
      #hud-rise .k{font-size:13px;letter-spacing:.62em;text-indent:.62em;text-transform:uppercase;opacity:.9}
      #hud-rise .n{font-size:86px;line-height:.95;font-weight:700;text-shadow:0 3px 0 rgba(40,8,4,.55),0 0 28px rgba(255,220,150,.35)}
      #hud-rise .w{margin-top:6px;font-size:15px;letter-spacing:.08em;display:flex;gap:14px;justify-content:center;flex-wrap:wrap}
      #hud-rise .w span{padding:3px 12px;border-radius:14px;background:rgba(12,24,28,.55);border:1px solid rgba(244,220,150,.45)}
      #hud-rise.on .n{animation:risepop .7s cubic-bezier(.2,1.5,.4,1) .12s both}
      #hud-rise.on .w{animation:risefade .5s ease .5s both}
      @keyframes riseshow{0%{opacity:0}6%{opacity:1}82%{opacity:1}100%{opacity:0}}
      @keyframes risewipe{from{clip-path:inset(0 100% 0 0)}to{clip-path:inset(0 0 0 0)}}
      @keyframes risepop{from{transform:scale(.4);opacity:0}to{transform:scale(1);opacity:1}}
      @keyframes risefade{from{transform:translateY(8px);opacity:0}to{transform:none;opacity:1}}
      #hud-coach{position:fixed;left:50%;bottom:112px;transform:translateX(-50%);z-index:5;pointer-events:none;display:flex;align-items:center;gap:10px;padding:8px 16px 8px 12px;border-radius:26px;background:rgba(10,22,26,.5);backdrop-filter:blur(3px);border:1px dashed rgba(244,220,150,.5);color:#f6ecd2;font:600 13px/1 'Century Gothic',CenturyGothic,'Avenir Next',Avenir,'Helvetica Neue',Helvetica,Arial,sans-serif;letter-spacing:.06em;transition:opacity .5s,transform .5s}
      #hud-coach.off{opacity:0;transform:translateX(-50%) translateY(10px)}
      #hud-coach kbd{display:inline-grid;place-items:center;min-width:24px;height:24px;padding:0 6px;border-radius:6px;border:1px solid rgba(244,236,212,.75);border-bottom-width:3px;font:700 12px/1 'Century Gothic',CenturyGothic,'Avenir Next',Avenir,'Helvetica Neue',Helvetica,Arial,sans-serif;color:#fff7de;background:rgba(244,236,212,.08);animation:coachkey 1.6s ease-in-out infinite}
      #hud-coach kbd:nth-of-type(2){animation-delay:.2s}#hud-coach kbd:nth-of-type(3){animation-delay:.4s}#hud-coach kbd:nth-of-type(4){animation-delay:.6s}
      #hud-coach .keys{display:flex;gap:4px}#hud-coach kbd{box-sizing:border-box;margin:0;position:static;flex:none}#hud-coach>span:last-child{white-space:nowrap}
      #hud-coach svg{width:26px;height:26px}
      @keyframes coachkey{0%,60%,100%{transform:none;background:rgba(244,236,212,.08)}25%{transform:translateY(2px);background:rgba(244,212,112,.5)}}
    `;
    style.textContent += `
      #hud-order{position:fixed;left:22px;bottom:142px;z-index:5;pointer-events:none;display:flex;align-items:center;gap:8px;padding:4px 12px 4px 4px;border-radius:24px;background:rgba(10,22,26,.46);backdrop-filter:blur(3px);border:1px solid rgba(244,220,150,.3);color:#f6ecd2;font:600 12px/1 'Century Gothic',CenturyGothic,'Avenir Next',Avenir,'Helvetica Neue',Helvetica,Arial,sans-serif;letter-spacing:.08em;transition:opacity .4s,transform .4s}
      #hud-order.off{opacity:0;transform:translateX(-12px)}
      #hud-order img{width:34px;height:34px;border-radius:50%;object-fit:cover;background:rgba(244,236,212,.1);border:1px solid rgba(244,220,150,.5)}
      #hud-order svg{width:20px;height:20px;fill:none;stroke:#f4d470;stroke-width:1.700;stroke-linecap:round;stroke-linejoin:round}
      #hud-order kbd{display:inline-grid;place-items:center;min-width:18px;height:18px;padding:0 4px;border-radius:5px;border:1px solid rgba(244,236,212,.6);border-bottom-width:2px;font:700 10px/1 'Century Gothic',CenturyGothic,'Avenir Next',Avenir,'Helvetica Neue',Helvetica,Arial,sans-serif;opacity:.8}
      #hud-order.bump svg{animation:orderpop .5s cubic-bezier(.2,1.6,.4,1)}
      @keyframes orderpop{from{transform:scale(.3) rotate(-40deg)}to{transform:none}}
      #spoils .tame{margin:5.6em auto 0;display:flex;align-items:center;justify-content:center;gap:16px;color:#fbf5e4;min-height:74px}
      #spoils .tame img{width:70px;height:70px;border-radius:50%;border:2px solid rgba(244,220,150,.6);background:rgba(0,0,0,.3)}
      #spoils .tame a{cursor:pointer;padding:10px 22px;border-radius:26px;border:1px solid rgba(244,220,150,.7);background:rgba(184,48,31,.78);letter-spacing:.16em;text-transform:uppercase;font-size:13px;transition:transform .2s,background .2s}
      #spoils .tame a:hover{transform:scale(1.06);background:rgba(214,68,45,.92)}
      #spoils .tame a small{display:block;margin-top:3px;font-size:10px;letter-spacing:.24em;opacity:.8;text-align:center}
      #spoils .tame .got b{display:block;font-size:20px;letter-spacing:.1em;font-weight:normal}
      #spoils .tame .got span{display:inline-block;margin:6px 6px 0 0;padding:2px 10px;border-radius:12px;border:1px solid rgba(244,220,150,.45);font-size:11px;letter-spacing:.12em;text-transform:uppercase}
      #spoils .tame .lost{opacity:.7;letter-spacing:.14em;font-style:italic}
      #spoils .tame.ok img{animation:tamepop .7s cubic-bezier(.2,1.6,.4,1)}#spoils .tame.no img{filter:grayscale(1) brightness(.6)}
      @keyframes tamepop{from{transform:scale(.4)}to{transform:none}}
    `;
    document.head.appendChild(style);
    root = document.createElement('div');
    root.id = 'stage';
    root.innerHTML = '<div class="bar top"></div><div class="bar low"></div><div id="stage-card"><img id="stage-face" alt=""><div id="stage-seal"></div><div id="stage-title"></div><div id="stage-sub"></div></div>';
    document.body.appendChild(root);
    card = root.querySelector('#stage-card'); title = root.querySelector('#stage-title'); sub = root.querySelector('#stage-sub'); seal = root.querySelector('#stage-seal');
    spoils = document.createElement('div');
    spoils.id = 'spoils';
    document.body.appendChild(spoils);
  }

  function show(name, line, level, seconds, place, face) {
    mount();
    if (!root) return;
    const picture = face ? globalThis.HushPortrait?.(face) : null;
    root.classList.toggle('faced', Boolean(picture));
    if (picture) root.querySelector('#stage-face').src = picture;
    title.textContent = name; sub.textContent = line || '';
    seal.innerHTML = level ? 'Lv<br>' + level : '';
    seal.style.visibility = level ? 'visible' : 'hidden';
    root.classList.toggle('place', Boolean(place));
    root.classList.add('on');
    until = clock + seconds;
  }

  const RARE = { common: ['#cfd6dc', 'Common'], fine: ['#7fd6a0', 'Fine'], rare: ['#6fb4ff', 'Rare'], epic: ['#c58aff', 'Epic'], mythic: ['#ffcf4a', 'Mythic'] };
  const chest = (tint) => `<svg viewBox="0 0 100 115"><ellipse class="glow" cx="50" cy="52" rx="44" ry="30" fill="${tint}" opacity=".0"/>
    <g class="lid"><path d="M10 50 Q10 18 50 18 Q90 18 90 50 Z" fill="#8a5a2c" stroke="#2a1a0c" stroke-width="3"/><path d="M10 50 Q10 26 50 26 Q90 26 90 50" fill="none" stroke="#c89a4a" stroke-width="4"/>
    <rect x="44" y="18" width="12" height="32" fill="#e0b85a" stroke="#2a1a0c" stroke-width="2"/></g>
    <rect x="10" y="50" width="80" height="46" rx="4" fill="#6f4622" stroke="#2a1a0c" stroke-width="3"/><rect x="10" y="50" width="80" height="9" fill="#c89a4a" stroke="#2a1a0c" stroke-width="2"/>
    <rect x="43" y="52" width="14" height="18" rx="2" fill="#f0cf6a" stroke="#2a1a0c" stroke-width="2"/><circle cx="50" cy="61" r="2.5" fill="#2a1a0c"/>
    <path d="M22 59 V96 M78 59 V96" stroke="#c89a4a" stroke-width="4"/></svg>`;

  // Once a chest is open, the fallen one may be talked round: one try, the odds shown.
  function tameRow(s) {
    const t = s.tame;
    if (!t || s.picked == null) return '';
    const face = globalThis.HushPortrait?.(s.boss), img = face ? '<img src="' + face + '" alt="">' : '';
    if (!t.done) return '<div class="tame">' + img + '<a data-tame="1">Tame it<small>' + Math.round(t.chance * 100) + '% · one try</small></a></div>';
    if (!t.ok || !t.pet) return '<div class="tame no">' + img + '<div class="lost">It would not be talked round.</div></div>';
    const W = globalThis.HushWorld || {}, pet = t.pet, word = (table, k) => table?.[k]?.name || k;
    return '<div class="tame ok">' + img + '<div class="got"><b>' + pet.name + ' will come with you</b><span>' + word(W.petStyles, pet.style) + '</span><span>' + word(W.petNatures, pet.nature) + '</span>' +
      (pet.traits || []).map(k => '<span>' + word(W.petTraits, k) + '</span>').join('') + '</div></div>';
  }
  // The companion's standing order, bottom left: who it is, what it is doing, and the key that changes it.
  const ORDER = {
    follow: '<svg viewBox="0 0 24 24"><path d="M5 7l6 5-6 5M12 7l6 5-6 5"/></svg>',
    hunt: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="6.500"/><path d="M12 2v5M12 17v5M2 12h5M17 12h5"/><circle cx="12" cy="12" r="1.200" fill="#f4d470"/></svg>',
    guard: '<svg viewBox="0 0 24 24"><path d="M12 3l8 3v6c0 5-3.500 8-8 9-4.500-1-8-4-8-9V6Z"/><path d="M12 8v8M8.500 12h7"/></svg>',
    stay: '<svg viewBox="0 0 24 24"><circle cx="12" cy="5" r="2"/><path d="M12 7v13M5 13c0 4 3 7 7 7s7-3 7-7M8 11h8"/></svg>',
  };
  let orderChip = null, orderKey = '';
  function drawOrder(world, hud) {
    const state = world.state, who = state.companion, order = state.order;
    if (!orderChip) { orderChip = document.createElement('div'); orderChip.id = 'hud-order'; orderChip.className = 'off'; document.body.appendChild(orderChip); }
    const off = !who || !order || hud?.isPaused?.() || hud?.isDocked?.() || state.sinking || state.spoils || root?.classList.contains('on');
    orderChip.classList.toggle('off', Boolean(off));
    if (!who || !order) return;
    const pet = String(who).startsWith('pet:') ? (state.pets || []).find(one => 'pet:' + one.id === who) : null;
    const poster = pet ? globalThis.HushPortrait?.(pet.boss) : globalThis.HushAssets?.[who];
    const art = !pet && poster && poster.startsWith('data:image/png') ? (globalThis.HushShot?.('animal:' + who) || poster) : poster;
    const key = who + '|' + order + '|' + (art ? art.length : 0);
    if (key === orderKey) return;
    const changed = orderKey && orderKey.split('|')[1] !== order;
    orderKey = key;
    orderChip.innerHTML = (art ? '<img src="' + art + '" alt="">' : '') + (ORDER[order] || ORDER.follow) + '<span>' + (globalThis.HushWorld?.orders?.[order]?.name || order[0].toUpperCase() + order.slice(1)) + '</span><kbd>C</kbd><kbd title="Next pal">X</kbd>';
    if (changed) { orderChip.classList.remove('bump'); void orderChip.offsetWidth; orderChip.classList.add('bump'); }
  }

  // state.spoils = { boss, name, chests: 3, picked: null | index, item: null | { name, slot, rarity, text } }
  function drawSpoils(world) {
    const s = world.state.spoils;
    if (!s) { if (spoils.classList.contains('on')) { spoils.classList.remove('on'); spoils.dataset.key = ''; } return; }
    const key = s.boss + '|' + (s.picked ?? '-') + '|' + (s.tame ? (s.tame.done ? (s.tame.ok ? 'ok' : 'no') : 'ask') : '') + '|' + (globalThis.HushPortrait?.(s.boss) ? 1 : 0);
    if (spoils.dataset.key === key) return;
    spoils.dataset.key = key;
    spoils.classList.add('on');
    const tier = RARE[s.item?.rarity] || RARE.common;
    spoils.innerHTML = `<div><h2>${s.name || 'Spoils'}</h2><p>${s.picked == null ? 'Choose one' : 'Click to go on'}</p><div class="row">${[0, 1, 2].map(i =>
      `<button data-i="${i}" class="${s.picked == null ? '' : s.picked === i ? 'open' : 'shut'}">${chest(s.picked === i ? tier[0] : '#ffe9a8')}${s.picked === i && s.item ?
        `<div class="prize"><b style="color:${tier[0]}">${tier[1]}${s.item.slot ? ' · ' + s.item.slot : ''}</b>${s.item.name}</div>` : ''}</button>`).join('')}</div>${tameRow(s)}</div>`;
    spoils.onclick = (e) => {
      const button = e.target.closest('button');
      if (e.target.closest('[data-tame]')) { world.interact('tame'); return; }
      if (world.state.spoils?.picked == null) { if (button) world.interact('spoil', String(button.dataset.i)); }
      else world.interact('spoil', 'done');
    };
  }

  // The hunt list: what the tasks ask for, as pictures, always in the corner of the eye.
  const GLYPH = {
    sink: '<svg viewBox="0 0 20 20"><circle cx="10" cy="11" r="6" fill="#f4ecd4"/><path d="M13 5l3-3" stroke="#f4ecd4" stroke-width="2" stroke-linecap="round"/><circle cx="17" cy="2" r="1.6" fill="#ffb347"/></svg>',
    raise: '<svg viewBox="0 0 20 20"><rect x="3" y="9" width="14" height="8" rx="1.5" fill="#f4ecd4"/><path d="M3 9q0-5 7-5t7 5" fill="none" stroke="#f4ecd4" stroke-width="2"/><rect x="9" y="8" width="2" height="4" fill="#0e1a20"/></svg>',
    net: '<svg viewBox="0 0 20 20"><circle cx="10" cy="10" r="7" fill="none" stroke="#f4ecd4" stroke-width="2"/><path d="M4 7h12M4 13h12M7 4v12M13 4v12" stroke="#f4ecd4" stroke-width="1.2"/></svg>',
  };
  let track = null, trackKey = '';
  const haves = new Map();
  function drawTrack(world, hud) {
    if (!track) { track = document.createElement('div'); track.id = 'hud-track'; document.body.appendChild(track); }
    const state = world.state, quests = Array.isArray(state.quests) ? state.quests.slice(0, 3) : [];
    track.classList.toggle('off', Boolean(hud?.isPaused?.() || hud?.isDocked?.() || state.sinking || state.spoils || root?.classList.contains('on') || !quests.length));
    const key = quests.map(q => q.id + ':' + q.have + ':' + (q.done ? 1 : 0)).join('|');
    if (key === trackKey) return;
    trackKey = key;
    track.innerHTML = quests.map(q => {
      const need = Math.max(1, q.need | 0), got = Math.min(need, q.have | 0), poster = q.species && globalThis.HushAssets?.[q.species];
      const art = poster && poster.startsWith('data:image/png') ? (globalThis.HushShot?.('animal:' + q.species) || poster) : poster;
      const bump = haves.has(q.id) && haves.get(q.id) !== got;
      haves.set(q.id, got);
      const pips = need <= 8 ? '<span class="pips">' + Array.from({ length: need }, (_, i) => '<i class="' + (i < got ? 'on' : '') + '"></i>').join('') + '</span>' : '<span>' + got + ' / ' + need + '</span>';
      return '<div class="row' + (bump ? ' bump' : '') + (got >= need ? ' done' : '') + '">' + pips + '<span class="pic">' + (art ? '<img src="' + art + '" data-shot="animal:' + q.species + '" alt="">' : GLYPH[q.kind] || GLYPH.net) + '</span></div>';
    }).join('');
  }

  // A level gained is an occasion: a fat red brush stroke, the number, and what it opened.
  let rise = null, lastLevel = null;
  function celebrate(level) {
    if (!rise) { rise = document.createElement('div'); rise.id = 'hud-rise'; document.body.appendChild(rise); }
    const W = globalThis.HushWorld || {}, opened = [];
    const hull = (globalThis.HushBoats?.list || []).find(boat => boat.level === level);
    if (hull) opened.push('Hull · ' + hull.name);
    if (level === (W.NET_LEVEL ?? 3)) opened.push('Net');
    if (level === (W.HARPOON_LEVEL ?? 5)) opened.push('Harpoon');
    const gun = (W.weapon || []).findIndex(tier => tier.level === level);
    if (gun > 0) opened.push('Gun · ' + (W.weapon[gun].name || 'tier ' + (gun + 1)));
    rise.innerHTML = '<svg viewBox="0 0 560 150"><path d="M18 78 C60 40 150 30 250 34 C350 30 470 36 540 62 C552 70 548 86 534 96 C470 122 330 126 230 120 C140 124 60 118 22 100 C8 94 8 86 18 78 Z M40 52 l-22 10 M530 108 l20 6 M70 128 l-30 4" fill="#b8301f" stroke="#b8301f" stroke-width="5" stroke-linejoin="round" opacity=".9"/><path d="M60 60 C160 46 380 44 500 66" fill="none" stroke="#e2573f" stroke-width="7" stroke-linecap="round" opacity=".5"/></svg>' +
      '<div class="k">Level</div><div class="n">' + level + '</div>' + (opened.length ? '<div class="w">' + opened.map(text => '<span>' + text + '</span>').join('') + '</div>' : '');
    rise.classList.remove('on'); void rise.offsetWidth; rise.classList.add('on');
  }

  // The first voyage: one small picture at a time of the next thing to try, gone for good once it has been done.
  let coach = null, coachStep = -1, sailed = 0, lastAt = null;
  const MOUSE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="7" y="3" width="10" height="18" rx="5"/><path d="M12 3v7M7 10h10"/><path d="M7.5 9V8a4.5 4.500 0 0 1 4.500-4.500V9Z" fill="#f4d470" stroke="none"/></svg>';
  const STEPS = [
    ['<span class="keys"><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd></span>', 'Sail'],
    [MOUSE, 'Cast on a ring in the water'],
    ['<kbd>Tab</kbd>', 'Field book'],
    ['<kbd>1</kbd><kbd>3</kbd>', 'Rod and gun'],
  ];
  function teach(world, hud) {
    const state = world.state;
    if (coachStep < 0) { let saved = 0; try { saved = Number(localStorage.getItem('hushwater-coach')) || 0; } catch (error) { saved = 0; } coachStep = state.level > 1 || (state.catches | 0) >= 3 ? STEPS.length : saved; }
    if (coachStep >= STEPS.length) { if (coach) coach.classList.add('off'); return; }
    const b = state.boat;
    if (lastAt) sailed += Math.min(40, Math.hypot(b.x - lastAt[0], b.y - lastAt[1]));
    lastAt = [b.x, b.y];
    const done = [sailed > 260, Boolean(state.line) || (state.catches | 0) > 0, Boolean(hud?.isPaused?.()), state.tool && state.tool !== 'rod'][coachStep];
    if (done) { coachStep++; try { localStorage.setItem('hushwater-coach', String(coachStep)); } catch (error) { /* private mode */ } if (coach) coach.dataset.step = ''; }
    if (!coach) { coach = document.createElement('div'); coach.id = 'hud-coach'; coach.className = 'off'; document.body.appendChild(coach); }
    const busy = hud?.isPaused?.() || hud?.isDocked?.() || state.sinking || state.reel || state.boss?.active || root?.classList.contains('on') || (coachStep === 2 && (state.catches | 0) < 1);
    if (coachStep < STEPS.length && coach.dataset.step !== String(coachStep)) { coach.dataset.step = String(coachStep); coach.innerHTML = STEPS[coachStep][0] + '<span>' + STEPS[coachStep][1] + '</span>'; }
    coach.classList.toggle('off', Boolean(busy) || coachStep >= STEPS.length);
  }

  // ---- chiefs, wanderers, trials --------------------------------------------------------------------------------------
  // A chief (a named alpha that holds one sea) gets a small bar of its own; a wanderer who hails the boat gets a card with
  // what they ask and what they give; a trial (three chiefs before a sealed boss) shows how far along it is.
  let extra = null, foeBar = null, hailCard = null, trialChip = null, foeKey = '', hailKey = '', trialKey = '';
  const FOLK = {
    rival: ['#e86a4a', '<path d="M6 30 34 6M10 30 30 4M14 30 26 3"/><path d="M4 30h30l-4 6H8Z" fill="currentColor"/>'],
    mapmaker: ['#6fb4d8', '<path d="M6 8l9 3 10-3 9 3v22l-9-3-10 3-9-3Z"/><path d="M15 11v22M25 8v22"/><circle cx="20" cy="20" r="3" fill="currentColor"/>'],
    ferryman: ['#d84a3a', '<path d="M6 12h28M9 12v22M31 12v22M4 8c6 2 26 2 32 0M10 19h20"/>'],
    tinker: ['#e0a03a', '<circle cx="20" cy="20" r="7"/><path d="M20 6v6M20 28v6M6 20h6M28 20h6M10 10l4 4M26 26l4 4M30 10l-4 4M14 26l-4 4"/>'],
    castaway: ['#9ac48a', '<path d="M4 30h32M8 30l3-6h18l3 6M20 24V6M20 8l10 5-10 5"/>'],
  };
  const THREAT = { grey: '#9aa6ac', even: '#f4ecd4', amber: '#f2b03a', red: '#ee5a44' };
  const price = (v) => {
    if (v == null || v === '') return '';
    if (typeof v === 'string' || typeof v === 'number') return '<b>' + String(v) + '</b>';
    // Each kind of price or gift said the way a person would.
    const W = globalThis.HushWorld, out = [], say = (text) => out.push('<b>' + text + '</b>');
    if (v.mark) say('Chart: ' + (v.name || v.mark));
    if (v.fish) say((v.n || 1) + ' ' + (W?.species?.[v.fish]?.name || v.fish));
    if (v.blessing) say(v.name + ' \u00b7 ' + Math.round(v.seconds / 60) + ' min');
    if (v.rod) say(v.name || 'A new rod');
    if (v.mod) say('New gun fitting');
    for (const [id, n] of Object.entries(v.bait || {})) if (n) say(n + ' ' + (({ worm: 'Sea Worms', shrimp: 'Reef Shrimp', glow: 'Glow Slugs' })[id] || id));
    for (const [k, n] of Object.entries(v)) if (n && typeof n === 'number' && !['n', 'seconds'].includes(k)) say(n + ' ' + k);
    return out.join('');
  };
  function mountExtra() {
    if (extra || typeof document === 'undefined') return;
    const style = document.createElement('style');
    style.textContent = `
      #hud-foe{position:fixed;left:50%;top:18px;transform:translateX(-50%);z-index:5;pointer-events:none;width:min(420px,44vw);font-family:'Century Gothic',CenturyGothic,'Avenir Next',Avenir,'Helvetica Neue',Helvetica,Arial,sans-serif;color:#f6ecd2;transition:opacity .35s,transform .35s}
      #hud-foe.off{opacity:0;transform:translateX(-50%) translateY(-10px)}
      #hud-haul{position:fixed;left:50%;top:18px;transform:translateX(-50%);z-index:5;pointer-events:none;width:min(460px,48vw);font-family:'Century Gothic',CenturyGothic,'Avenir Next',Avenir,'Helvetica Neue',Helvetica,Arial,sans-serif;color:#f6ecd2;transition:opacity .3s,transform .3s}
      #hud-haul.off{opacity:0;transform:translateX(-50%) translateY(-10px)}
      #hud-haul .top{display:flex;align-items:center;justify-content:center;gap:8px;font-size:16px;font-weight:700;letter-spacing:.04em;text-shadow:0 2px 6px rgba(0,0,0,.6)}
      #hud-haul .lv{font:700 11px/1 'Century Gothic',CenturyGothic,'Avenir Next',Avenir,'Helvetica Neue',Helvetica,Arial,sans-serif;padding:3px 7px;border-radius:10px;border:1px solid currentColor}
      #hud-haul .hp{margin-top:5px;height:9px;border-radius:5px;background:rgba(8,16,20,.6);border:1px solid rgba(244,220,150,.45);overflow:hidden}
      #hud-haul .hp i{display:block;height:100%;background:linear-gradient(90deg,#b8241a,#e2573f);transition:width .15s}
      #hud-haul .rope{margin:6px auto 0;width:62%;height:5px;border-radius:4px;background:rgba(8,16,20,.55);overflow:hidden}
      #hud-haul .rope i{display:block;height:100%;background:#f4d470;transition:width .1s,background .2s}
      #hud-haul .rope.hot i{background:#ff5a3a}
      #hud-haul .row{display:flex;align-items:center;justify-content:center;gap:12px;margin-top:6px}
      #hud-haul .way{width:30px;height:30px;transition:transform .12s linear}
      #hud-haul .now{font:700 12px/1 'Century Gothic',CenturyGothic,'Avenir Next',Avenir,'Helvetica Neue',Helvetica,Arial,sans-serif;letter-spacing:.2em;padding:5px 12px;border-radius:14px;background:rgba(10,22,26,.55);border:1px solid rgba(244,236,212,.3);opacity:.55}
      #hud-haul.open .now{background:#c8241a;border-color:#ffd9a0;opacity:1;animation:haulpulse .3s ease-in-out infinite alternate}
      #hud-haul.dive .now{opacity:.25}
      @keyframes haulpulse{from{transform:scale(1)}to{transform:scale(1.14)}}
      #hud-foe .top{display:flex;align-items:center;justify-content:center;gap:8px;font-size:15px;font-weight:700;letter-spacing:.05em;text-shadow:0 2px 6px rgba(0,0,0,.6)}
      #hud-foe .lv{font:700 11px/1 'Century Gothic',CenturyGothic,'Avenir Next',Avenir,'Helvetica Neue',Helvetica,Arial,sans-serif;padding:3px 7px;border-radius:10px;border:1px solid currentColor}
      #hud-foe .crest{width:18px;height:18px}
      #hud-foe .bar{margin-top:5px;height:7px;border-radius:5px;background:rgba(8,16,20,.55);border:1px solid rgba(244,220,150,.4);overflow:hidden}
      #hud-foe .bar i{display:block;height:100%;background:linear-gradient(90deg,#e8843a,#f4d470);transition:width .18s}
      #hud-foe img{position:absolute;left:-52px;top:-8px;width:46px;height:46px;border-radius:50%;object-fit:cover;background:rgba(10,22,26,.6);border:2px solid #f4d470}
      #hud-hail{position:fixed;left:50%;bottom:118px;transform:translateX(-50%);z-index:6;pointer-events:none;display:flex;align-items:center;gap:14px;max-width:min(560px,70vw);padding:10px 18px 10px 10px;border-radius:40px 14px 14px 40px;background:linear-gradient(100deg,rgba(14,28,32,.86),rgba(14,28,32,.62));backdrop-filter:blur(4px);border:1px solid rgba(244,220,150,.4);color:#f6ecd2;font-family:'Century Gothic',CenturyGothic,'Avenir Next',Avenir,'Helvetica Neue',Helvetica,Arial,sans-serif;transition:opacity .35s,transform .35s cubic-bezier(.2,1.2,.4,1)}
      #hud-hail.off{opacity:0;transform:translateX(-50%) translateY(18px)}
#hud-errand{position:fixed;left:50%;top:84px;transform:translateX(-50%);z-index:6;pointer-events:none;display:flex;align-items:center;gap:12px;max-width:min(520px,66vw);padding:8px 16px 8px 10px;border-radius:14px;background:linear-gradient(100deg,rgba(14,28,32,.86),rgba(14,28,32,.62));backdrop-filter:blur(4px);border:1px solid rgba(150,230,200,.5);color:#eafbf1;font-family:'Century Gothic',CenturyGothic,'Avenir Next',Avenir,'Helvetica Neue',Helvetica,Arial,sans-serif;transition:opacity .3s,transform .3s}
#hud-errand.off{opacity:0;transform:translateX(-50%) translateY(-14px)}
#hud-errand .mark{width:34px;height:34px;flex:none;fill:rgba(150,230,200,.25);stroke:#9be6c8;stroke-width:2.2}
#hud-errand .name{font-size:14px;font-weight:700;letter-spacing:.04em}
#hud-errand .say{margin-top:2px;font-size:12.5px;line-height:1.35;opacity:.92;font-style:italic}
#hud-errand .deal{margin-top:6px;display:flex;gap:6px;font:600 12px/1 'Century Gothic',CenturyGothic,'Avenir Next',Avenir,'Helvetica Neue',Helvetica,Arial,sans-serif}
#hud-errand .deal b{display:inline-flex;align-items:center;gap:5px;padding:4px 8px;border-radius:10px;background:rgba(244,236,212,.12);font-weight:600}
#hud-errand .get b{background:rgba(150,230,200,.26);color:#c9ffe8}
#hud-errand .way{width:13px;height:13px;fill:none;stroke:currentColor;stroke-width:2.4;stroke-linecap:round;stroke-linejoin:round}
#hud-errand .keys{font:600 11px/1 'Century Gothic',CenturyGothic,'Avenir Next',Avenir,'Helvetica Neue',Helvetica,Arial,sans-serif;white-space:nowrap}
#hud-errand kbd{display:inline-grid;place-items:center;min-width:20px;height:20px;margin-right:5px;border-radius:5px;border:1px solid rgba(244,236,212,.7);border-bottom-width:3px;font:700 11px/1 'Century Gothic',CenturyGothic,'Avenir Next',Avenir,'Helvetica Neue',Helvetica,Arial,sans-serif}
      #hud-hail .who{width:62px;height:62px;border-radius:50%;flex:none;display:grid;place-items:center;border:2px solid currentColor;background:rgba(244,236,212,.08)}
      #hud-hail .who svg{width:40px;height:40px;fill:none;stroke:currentColor;stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round}
      #hud-hail .name{font-size:16px;font-weight:700;letter-spacing:.04em}
      #hud-hail .say{margin-top:3px;font-size:13px;line-height:1.35;opacity:.92;font-style:italic}
      #hud-hail .deal{margin-top:7px;display:flex;align-items:center;flex-wrap:wrap;gap:6px;font:600 12px/1 'Century Gothic',CenturyGothic,'Avenir Next',Avenir,'Helvetica Neue',Helvetica,Arial,sans-serif}
      #hud-hail .deal b{padding:4px 8px;border-radius:10px;background:rgba(244,236,212,.12);font-weight:600}
      #hud-hail .deal .to{opacity:.7}
      #hud-hail .deal .get b{background:rgba(244,212,112,.26);color:#ffe9a8}
      #hud-hail .keys{display:flex;flex-direction:column;gap:6px;margin-left:6px;font:600 11px/1 'Century Gothic',CenturyGothic,'Avenir Next',Avenir,'Helvetica Neue',Helvetica,Arial,sans-serif;white-space:nowrap}
      #hud-hail kbd{display:inline-grid;place-items:center;min-width:20px;height:20px;margin-right:5px;border-radius:5px;border:1px solid rgba(244,236,212,.7);border-bottom-width:3px;font:700 11px/1 'Century Gothic',CenturyGothic,'Avenir Next',Avenir,'Helvetica Neue',Helvetica,Arial,sans-serif}
      #hud-dash{position:fixed;left:130px;bottom:64px;z-index:5;pointer-events:none;width:34px;height:34px;transition:opacity .3s}
      #hud-dash.off{opacity:0}
      #hud-breath{position:fixed;left:24px;top:71px;z-index:5;pointer-events:none;width:160px;height:7px;border-radius:4px;background:rgba(8,20,24,.62);box-shadow:0 1px 5px rgba(0,0,0,.35),inset 0 0 0 1px rgba(244,236,212,.14);overflow:hidden;transition:opacity .4s}
      #hud-breath.off{opacity:0}
      #hud-breath i{display:block;height:100%;width:100%;transform-origin:0 50%;border-radius:4px;background:linear-gradient(90deg,#e9b93c,#f8e08a);transition:background-color .2s}
      #hud-breath.run i{background:linear-gradient(90deg,#f4c84a,#fff3b8)}
      #hud-breath.spent i{background:#d8482f;animation:hud-breath-spent .32s ease-in-out infinite alternate}
      #hud-breath.spent{box-shadow:0 1px 5px rgba(0,0,0,.35),inset 0 0 0 1px rgba(232,90,60,.7)}
      @keyframes hud-breath-spent{from{opacity:.45}to{opacity:1}}
      #hud-crew{position:fixed;left:50%;top:86px;transform:translate(-50%,-14px);z-index:6;display:flex;align-items:center;gap:12px;padding:8px 18px 8px 10px;border-radius:10px;background:rgba(10,24,28,.78);border:1px solid rgba(244,236,212,.22);box-shadow:0 8px 28px rgba(0,0,0,.35);color:#f6ecd2;opacity:0;pointer-events:none;transition:opacity .5s,transform .5s}
      #hud-crew.on{opacity:1;transform:translate(-50%,0)}
      #hud-crew img{width:60px;height:40px;border-radius:3px;box-shadow:0 2px 6px rgba(0,0,0,.4)}
      #hud-crew i{width:60px;height:40px;border-radius:3px;display:block}
      #hud-crew b{display:block;font:700 17px/1.15 'Century Gothic',CenturyGothic,'Avenir Next',Avenir,'Helvetica Neue',Helvetica,Arial,sans-serif;letter-spacing:.01em}
      #hud-yard-title,#hud-yard-heading,#hud-dialog-title,#hush-hud .hud-card h3{}
      #hud-crew span{display:block;font:12px/1.3 'Century Gothic',CenturyGothic,'Avenir Next',Avenir,'Helvetica Neue',Helvetica,Arial,sans-serif;opacity:.8}
      #hud-buffs{position:fixed;left:24px;top:104px;z-index:5;display:flex;gap:6px;pointer-events:none}
      #hud-buffs i{position:relative;width:34px;height:34px;border-radius:50%;display:grid;place-items:center;background:conic-gradient(#f4d470 calc(var(--left)*360deg),rgba(10,22,26,.55) 0);box-shadow:0 2px 8px rgba(0,0,0,.35)}
      #hud-buffs i::before{content:'';position:absolute;inset:3px;border-radius:50%;background:#123034}
      #hud-buffs i svg{position:relative;width:22px;height:22px}
      #hud-buffs i.low{animation:hud-buff-low .5s ease-in-out infinite alternate}
      @keyframes hud-buff-low{to{opacity:.45}}
      #hud-dash svg{width:34px;height:34px;transform:rotate(-90deg)}
      #hud-dash circle{fill:rgba(10,22,26,.5);stroke:rgba(244,236,212,.25);stroke-width:2.5}
      #hud-dash circle.go{fill:none;stroke:#f4d470;stroke-linecap:round;transition:stroke-dashoffset .08s linear}
      #hud-dash kbd{position:absolute;inset:0;display:grid;place-items:center;font:700 13px/1 'Century Gothic',CenturyGothic,'Avenir Next',Avenir,'Helvetica Neue',Helvetica,Arial,sans-serif;color:#f6ecd2}
      #hud-dash.ready kbd{color:#ffe9a8}
      #hud-trial{position:fixed;left:50%;top:64px;transform:translateX(-50%);z-index:5;pointer-events:none;display:flex;align-items:center;gap:10px;padding:5px 14px;border-radius:18px;background:rgba(40,10,8,.5);backdrop-filter:blur(3px);border:1px solid rgba(238,90,68,.55);color:#fbe9d8;font:600 12px/1 'Century Gothic',CenturyGothic,'Avenir Next',Avenir,'Helvetica Neue',Helvetica,Arial,sans-serif;letter-spacing:.1em;text-transform:uppercase;transition:opacity .4s}
      #hud-trial.off{opacity:0}
      #hud-trial .pips{display:flex;gap:5px}
      #hud-trial .pips i{width:11px;height:11px;transform:rotate(45deg);border:1.5px solid #f4d470}
      #hud-trial .pips i.on{background:#f4d470}
      #hud-trial .pips i.now{animation:trialnow 1.1s ease-in-out infinite}
      @keyframes trialnow{50%{box-shadow:0 0 0 4px rgba(244,212,112,.28)}}
    `;
    document.head.appendChild(style);
    extra = document.createElement('div');
    extra.innerHTML = '<div id="hud-foe" class="off"><img alt=""><div class="top"></div><div class="bar"><i></i></div></div><div id="hud-hail" class="off"></div><div id="hud-trial" class="off"></div><div id="hud-breath" class="off"><i></i></div><div id="hud-dash" class="off"><svg viewBox="0 0 34 34"><circle cx="17" cy="17" r="14"/><circle class="go" cx="17" cy="17" r="14" stroke-dasharray="88" stroke-dashoffset="0"/></svg><kbd>&#8679;</kbd></div>';
    document.body.appendChild(extra);
    foeBar = extra.querySelector('#hud-foe'); hailCard = extra.querySelector('#hud-hail'); trialChip = extra.querySelector('#hud-trial');
  }
  // What has been drunk, burnt or blown and is still working: a small disc for each, its rim running down.
  let modeChip = null, modeKey = '', eggRow = null, eggKey = '';
  const MODE_ART = { blast: '<circle cx="12" cy="12" r="3" fill="currentColor"/><circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="1.6" stroke-dasharray="3 3"/>',
    single: '<circle cx="12" cy="12" r="2.4" fill="currentColor"/><path d="M12 2v5M12 17v5M2 12h5M17 12h5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
    burst: '<circle cx="5" cy="12" r="2.2" fill="currentColor"/><circle cx="12" cy="12" r="2.2" fill="currentColor"/><circle cx="19" cy="12" r="2.2" fill="currentColor"/>' };
  const clockText = (sec) => sec >= 3600 ? Math.floor(sec / 3600) + 'h ' + String(Math.floor(sec % 3600 / 60)).padStart(2, '0') : Math.floor(sec / 60) + ':' + String(Math.floor(sec % 60)).padStart(2, '0');
  // The harpoon forge: one quiet line at the foot of the yard with the next iron, what it costs, and H to forge it.
  let ironRow = null, ironKey = '', ironWorld = null;
  function drawIron(world, hud) {
    ironWorld = world;
    const s = world.state, list = globalThis.HushWorld?.harpoons || [], at = list.findIndex(h => h.id === s.harpoonId), now = list[at], next = list[at + 1];
    const show = Boolean(hud?.isDocked?.() && now && s.level >= 5);
    if (!ironRow) {
      if (!show) return;
      const st = document.createElement('style');
      st.textContent = '#hud-iron{position:fixed;left:50%;bottom:64px;transform:translateX(-50%);z-index:60;display:flex;gap:12px;align-items:center;padding:7px 14px;border-radius:999px;background:rgba(10,20,26,.72);color:#e9e2cf;font:11px/1 "Century Gothic",Avenir,Helvetica,sans-serif;letter-spacing:.14em;text-transform:uppercase;white-space:nowrap}#hud-iron b{font-weight:400;color:#f0c66a}#hud-iron i{font-style:normal;opacity:.6}#hud-iron kbd{font:inherit;border:1px solid rgba(233,226,207,.5);border-radius:4px;padding:2px 6px}#hud-iron.no kbd,#hud-iron.no .c{opacity:.4}';
      document.head.appendChild(st);
      ironRow = document.createElement('div'); ironRow.id = 'hud-iron'; document.body.appendChild(ironRow);
      addEventListener('keydown', e => { if ((e.key === 'h' || e.key === 'H') && ironRow.style.display !== 'none' && !e.repeat && !document.querySelector('dialog[open]:not(#hud-yard)')) ironWorld.interact('forgeHarpoon'); });
    }
    ironRow.style.display = show ? 'flex' : 'none';
    if (!show) return;
    const have = id => id === 'credits' ? s.credits : s.materials?.[id] ?? 0;
    const can = next && s.level >= next.level && Object.entries(next.cost).every(([id, n]) => have(id) >= n);
    const key = s.harpoonId + '|' + can + '|' + s.level;
    if (key === ironKey) return; ironKey = key;
    ironRow.classList.toggle('no', !can);
    ironRow.innerHTML = '<i>Harpoon ' + now.tier + ' / ' + list.length + '</i><b>' + now.name + '</b>' + (next ? '<i>next</i><b>' + next.name + '</b><span class="c">Lv ' + next.level + ' · ' + Object.entries(next.cost).map(([id, n]) => n + ' ' + (id === 'credits' ? 'crowns' : id)).join(' · ') + '</span><kbd>H</kbd>' : '<i>the last iron</i>');
  }
  function drawKit(world, hud) {
    drawIron(world, hud);
    const s = world.state, hide = hud?.isPaused?.() || hud?.isDocked?.() || root?.classList.contains('on') || s.reel || s.sinking;
    if (!modeChip) {
      const st = document.createElement('style');
      st.textContent = '#hud-gunmode{position:fixed;left:50%;bottom:74px;transform:translateX(-50%);z-index:4;display:flex;align-items:center;gap:6px;padding:5px 10px;border-radius:18px;background:rgba(8,20,26,.5);border:1px solid rgba(244,236,212,.22);color:rgba(244,236,212,.45);font:400 10px/1 "Century Gothic",CenturyGothic,"Avenir Next",Avenir,"Helvetica Neue",Helvetica,Arial,sans-serif;letter-spacing:.16em;text-transform:uppercase;pointer-events:none;transition:opacity .25s}#hud-gunmode.off{opacity:0}#hud-gunmode svg{width:22px;height:22px}#hud-gunmode i{display:flex;align-items:center;padding:3px;border-radius:50%}#hud-gunmode i.on{color:#ffd98a;background:rgba(255,217,138,.14);box-shadow:0 0 0 1px rgba(255,217,138,.55)}#hud-gunmode b{font-weight:400;color:#f4ecd4;margin-left:4px;min-width:52px}#hud-gunmode kbd{font:inherit;opacity:.7}' +
        '#hud-eggs{position:fixed;right:16px;top:150px;z-index:4;display:flex;flex-direction:column;gap:5px;pointer-events:none;font:400 10px/1 "Century Gothic",CenturyGothic,"Avenir Next",Avenir,"Helvetica Neue",Helvetica,Arial,sans-serif;letter-spacing:.08em;color:#f4ecd4}#hud-eggs span{display:flex;align-items:center;justify-content:flex-end;gap:6px;text-shadow:0 1px 4px rgba(0,0,0,.7)}#hud-eggs em{width:13px;height:17px;border-radius:50% 50% 50% 50%/60% 60% 40% 40%;background:var(--c);box-shadow:0 0 8px var(--c),inset -2px -3px 4px rgba(0,0,0,.25);font-style:normal}#hud-eggs .ready{color:#ffd98a}';
      document.head.appendChild(st);
      modeChip = document.createElement('div'); modeChip.id = 'hud-gunmode'; modeChip.className = 'off'; document.body.appendChild(modeChip);
      eggRow = document.createElement('div'); eggRow.id = 'hud-eggs'; document.body.appendChild(eggRow);
    }
    const order = globalThis.HushWorld?.gunModeOrder || [], modes = globalThis.HushWorld?.gunModes || {};
    modeChip.classList.toggle('off', hide || s.tool !== 'gun');
    if (s.gunMode !== modeKey) { modeKey = s.gunMode; modeChip.innerHTML = '<kbd>◄</kbd>' + order.map(id => '<i class="' + (id === s.gunMode ? 'on' : '') + '"><svg viewBox="0 0 24 24">' + (MODE_ART[id] || '') + '</svg></i>').join('') + '<kbd>►</kbd><b>' + (modes[s.gunMode]?.name || '') + '</b>'; }
    const eggs = Array.isArray(s.eggs) ? s.eggs : [], tiers = globalThis.HushWorld?.eggTiers || [];
    eggRow.style.display = hide || !eggs.length ? 'none' : 'flex';
    const key = eggs.map(e => e.id + ':' + (e.left > 3600 ? Math.floor(e.left / 60) : e.left | 0)).join('|');
    if (key !== eggKey) { eggKey = key; eggRow.innerHTML = eggs.map(e => '<span class="' + (e.left <= 0 ? 'ready' : '') + '">' + (e.left <= 0 ? 'READY' : clockText(e.left || 0)) + '<em style="--c:' + (tiers[e.tier]?.color || '#fff') + '"></em></span>').join(''); }
  }
  let buffRow = null, buffKey = '';
  function drawBuffs(world, hud) {
    const list = Array.isArray(world.state.buffs) ? world.state.buffs.filter(buff => buff && buff.t > 0) : [];
    if (!buffRow) { if (!list.length) return; buffRow = document.createElement('div'); buffRow.id = 'hud-buffs'; document.body.appendChild(buffRow); }
    const hide = hud?.isPaused?.() || hud?.isDocked?.() || root?.classList.contains('on');
    buffRow.style.display = hide ? 'none' : 'flex';
    const key = list.map(buff => buff.id).join('|');
    if (key !== buffKey) { buffKey = key; buffRow.innerHTML = list.map(buff => '<i>' + (globalThis.HushItemArt?.(buff.id) || '') + '</i>').join(''); }
    list.forEach((buff, at) => { const node = buffRow.children[at]; if (!node) return; node.style.setProperty('--left', Math.max(0, Math.min(1, buff.t / Math.max(.01, buff.max || buff.t))).toFixed(3)); node.classList.toggle('low', buff.t < 3); });
  }
  // Pirates have a name and a flag. The first time a crew's ship comes near, or its roost comes into sight, a small card says who they are.
  let crewCard = null, crewWorld = null, crewUntil = 0, crewCheck = 0;
  const crewsMet = new Set();
  function drawCrews(world, hud) {
    if (crewWorld !== world) { crewWorld = world; crewsMet.clear(); globalThis.HushCrewOf = (id) => { try { return world.crewOf?.(id) || null; } catch (error) { return null; } }; }
    const state = world.state, now = performance.now();
    if (crewCard && now > crewUntil) crewCard.classList.remove('on');
    if (now < crewCheck || hud?.isPaused?.() || hud?.isDocked?.() || root?.classList.contains('on')) return;
    crewCheck = now + 500;
    const b = state.boat;
    let found = null, base = false;
    for (const c of state.creatures || []) {
      const crew = c.crewLook;
      if (!crew || c.routed) continue;
      const d = Math.hypot(c.x - b.x, c.y - b.y);
      if (c.base ? d < 760 && !crewsMet.has(crew.id + '/base') : d < 640 && !crewsMet.has(crew.id)) { found = crew; base = Boolean(c.base); break; }
    }
    if (!found) return;
    crewsMet.add(found.id + (base ? '/base' : ''));
    if (!crewCard) { crewCard = document.createElement('div'); crewCard.id = 'hud-crew'; document.body.appendChild(crewCard); }
    let flag = null;
    try { flag = globalThis.HushShips?.flag?.(found, 120, 80) || null; } catch (error) { flag = null; }
    const safe = (text) => String(text || '').replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]);
    crewCard.innerHTML = (flag ? '<img src="' + flag + '" alt="">' : '<i style="background:linear-gradient(90deg,' + safe(found.colors?.[0] || '#444') + ' 0 60%,' + safe(found.colors?.[1] || '#ccc') + ' 60%)"></i>') +
      '<div><b>' + safe(base ? found.baseName || found.name : found.name) + '</b><span>' + safe(base ? 'Roost of ' + found.name : (found.captain ? found.captain + ' sails here' : 'Pirates')) + '</span></div>';
    crewCard.classList.add('on');
    crewUntil = now + 5200;
  }
  // The haul: what the harpoon holds. Its strength, the strain on the rope, the way it is dragging (sail the other way to wear it,
  // with it to ease the rope), and a red call when an iron thrown now counts double.
  let haulBar = null, haulKey = '';
  function drawHaul(world, hud) {
    const h = world.state.haul;
    if (!haulBar) {
      haulBar = document.createElement('div'); haulBar.id = 'hud-haul'; haulBar.className = 'off';
      haulBar.innerHTML = '<div class="top"></div><div class="hp"><i></i></div><div class="rope"><i></i></div><div class="row"><svg class="way" viewBox="0 0 30 30"><circle cx="15" cy="15" r="13" fill="rgba(10,22,26,.55)" stroke="rgba(244,236,212,.4)"/><path d="M15 5l6 9h-4v9h-4v-9H9Z" fill="#f4d470"/></svg><span class="now">SPACE</span></div>';
      document.body.appendChild(haulBar);
    }
    const on = Boolean(h) && !hud?.isPaused?.();
    haulBar.classList.toggle('off', !on);
    if (!h) return;
    const key = h.id + ':' + h.level;
    if (key !== haulKey) { haulKey = key; haulBar.querySelector('.top').innerHTML = '<span>' + String(h.name || '').replace(/[&<>]/g, '') + '</span><span class="lv">Lv ' + (h.level | 0) + '</span>'; }
    haulBar.querySelector('.hp i').style.width = Math.max(0, Math.min(100, h.hp / Math.max(1, h.maxHp) * 100)) + '%';
    const rope = haulBar.querySelector('.rope');
    rope.firstChild.style.width = Math.round(Math.min(1, h.rope || 0) * 100) + '%';
    rope.classList.toggle('hot', (h.rope || 0) > .7);
    haulBar.classList.toggle('open', Boolean(h.open) && !h.dive);
    // The mash: the key to hammer, the pulls so far, and the odds, big.
    haulBar.querySelector('.now').textContent = 'IRONS  ' + (h.mash | 0) + ' / ' + (h.need | 0);
    haulBar.classList.toggle('dive', Boolean(h.dive));
    // The arrow shows the way it drags, as seen on screen (world x to the right, world y down the screen).
    const p = h.pull || [0, -1];
    haulBar.querySelector('.way').style.transform = 'rotate(' + (Math.atan2(p[0], -p[1]) * 180 / Math.PI).toFixed(0) + 'deg)';
  }
  // The one thing to do next, under the chart button; and a card when a new chapter opens.
  let goal = null, goalKey = '', chapterCard = null, chapterUntil = 0, chapterSeen = null, goalDone = -1, goalFlash = 0;
  function drawStory(world, hud) {
    if (!goal) {
      const style = document.createElement('style');
      style.textContent = '#hud-goal{position:fixed;left:50%;top:54px;transform:translateX(-50%);padding:6px 34px 8px;background:radial-gradient(ellipse at 50% 50%,#04161fb0 0%,#04161f8a 45%,#04161f00 75%);display:grid;justify-items:center;gap:3px;text-align:center;pointer-events:none;color:#f6f1dc;font-family:var(--h-sans,"Century Gothic",sans-serif);text-shadow:0 1px 4px #00242acc;z-index:3;transition:opacity .4s}' +
        '#hud-goal.off{opacity:0}#hud-goal small{font-size:10px;letter-spacing:.24em;text-transform:uppercase;opacity:.9}#hud-goal b{font-weight:600;font-size:14px}#hud-goal em{font-style:normal;font-size:12px;opacity:.95}' +
        '#hud-goal .bar{width:150px;height:3px;border-radius:2px;background:#ffffff2e;overflow:hidden}#hud-goal .bar i{display:block;height:100%;background:#ffd66b;transition:width .6s}#hud-goal.flash b{color:#ffe292}' +
        '#hud-chapter{position:fixed;inset:0;display:grid;place-content:center;justify-items:center;gap:12px;text-align:center;pointer-events:none;background:radial-gradient(ellipse at center,#04141ab8,#04141a22 70%);color:#f6f1dc;font-family:var(--h-sans,"Century Gothic",sans-serif);z-index:6;opacity:0;transition:opacity 1s}' +
        '#hud-chapter.on{opacity:1}#hud-chapter small{letter-spacing:.5em;font-size:12px;text-transform:uppercase;color:#ffd66b}#hud-chapter h2{margin:0;font-weight:300;font-size:40px;letter-spacing:.22em;text-transform:uppercase}#hud-chapter p{margin:0;max-width:34em;font-size:14px;opacity:.85}';
      document.head.appendChild(style);
      goal = document.createElement('div'); goal.id = 'hud-goal'; goal.className = 'off'; document.body.appendChild(goal);
      chapterCard = document.createElement('div'); chapterCard.id = 'hud-chapter'; document.body.appendChild(chapterCard);
    }
    const state = world.state, story = state.story, now = story?.now, t = performance.now();
    if (story && chapterSeen === null) chapterSeen = story.chapter;
    if (story && story.chapter > chapterSeen) {
      chapterSeen = story.chapter;
      const c = globalThis.HushWorld.chapters[story.chapter];
      chapterCard.innerHTML = '<small>Chapter ' + ['I', 'II', 'III', 'IV', 'V'][story.chapter] + '</small><h2>' + c.name + '</h2><p>' + c.line + '</p>';
      chapterUntil = t + 5200;
    }
    chapterCard.classList.toggle('on', t < chapterUntil);
    const quiet = !now || hud?.isPaused?.() || hud?.isDocked?.() || state.reel || state.haul || state.boss || state.foe || state.spoils || state.sinking || (state.trial && !state.trial.done);
    goal.classList.toggle('off', Boolean(quiet));
    if (!now) return;
    if (goalDone >= 0 && story.step > goalDone) goalFlash = t + 1800;
    goalDone = story.step;
    goal.classList.toggle('flash', t < goalFlash);
    const key = story.step + ':' + now.have;
    if (key === goalKey) return;
    goalKey = key;
    goal.innerHTML = '<small>Chapter ' + ['I', 'II', 'III', 'IV', 'V'][now.chapter] + ' · ' + now.title + '</small><b>' + now.text + (now.need > 1 ? '  ' + now.have + ' / ' + now.need : '') + '</b>' +
      '<div class="bar"><i style="width:' + Math.round(now.have / now.need * 100) + '%"></i></div><em>' + now.hint + '  ·  +' + now.pay.credits + ' crowns</em>';
  }
  // The constellation: stars drawn straight on the sea above the chart, no panel. The boat is the middle and the scale
  // never changes; a star further off than the edge waits on the rim in its direction.
  let sky = null, skyKey = '';
  function drawSky(world, hud) {
    if (!sky) {
      const style = document.createElement('style');
      style.textContent = '#hud-sky{position:fixed;right:22px;bottom:212px;width:140px;color:#fff6d8;font:9px "Century Gothic",sans-serif;letter-spacing:.2em;text-transform:uppercase;text-align:center;pointer-events:none;z-index:6;opacity:.72;text-shadow:0 1px 4px #00121acc;transition:opacity .4s}' +
        '#hud-sky.off{opacity:0}#hud-sky svg{display:block;width:140px;height:132px;overflow:visible;filter:drop-shadow(0 0 3px #00121a99)}' +
        '#hud-sky .lit{animation:hudGlint 3.4s ease-in-out infinite alternate}#hud-sky .next{animation:hudStar 1.3s ease-in-out infinite alternate}@keyframes hudGlint{from{opacity:.55}to{opacity:1}}@keyframes hudStar{from{opacity:.25}to{opacity:1}}';
      document.head.appendChild(style);
      sky = document.createElement('div'); sky.id = 'hud-sky'; sky.className = 'off';
      sky.innerHTML = '<svg viewBox="-70 -66 140 132"></svg><span></span>';
      document.body.appendChild(sky);
    }
    const state = world.state, lamp = state.lamp;
    const quiet = !lamp || hud?.isPaused?.() || hud?.isDocked?.() || state.reel || state.haul || state.boss || state.spoils || state.sinking || !world.lampList;
    sky.classList.toggle('off', Boolean(quiet));
    if (quiet) return;
    const b = state.boat, range = Math.hypot(lamp.x - b.x, lamp.y - b.y);
    const key = lamp.n + ':' + Math.round(b.x / 30) + ':' + Math.round(b.y / 30);
    if (key === skyKey) return;
    skyKey = key;
    const R = 60, K = R / 2400;
    const at = p => { let x = (p.x - b.x) * K, y = (p.y - b.y) * K; const d = Math.hypot(x, y); if (d > R) { x *= R / d; y *= R / d; } return [+x.toFixed(1), +y.toFixed(1), d > R]; };
    const stars = world.lampList(), next = at(lamp), home = at({ x: 0, y: 0 });
    const spark = (x, y, r) => 'M' + x + ' ' + (y - r) + 'Q' + x + ' ' + y + ' ' + (x + r) + ' ' + y + 'Q' + x + ' ' + y + ' ' + x + ' ' + (y + r) + 'Q' + x + ' ' + y + ' ' + (x - r) + ' ' + y + 'Q' + x + ' ' + y + ' ' + x + ' ' + (y - r) + 'z';
    const chain = [home, ...stars.map(at)];
    sky.firstChild.innerHTML =
      chain.slice(1).map((q, i) => { const p = chain[i]; return p[2] && q[2] ? '' : '<line x1="' + p[0] + '" y1="' + p[1] + '" x2="' + q[0] + '" y2="' + q[1] + '" stroke="#fff6d8" stroke-width=".6" opacity="' + (i === chain.length - 2 ? .3 : .55) + '"/>'; }).join('') +
      stars.slice(0, -1).map((p, i) => { const q = at(p); return '<path class="lit" style="animation-delay:-' + (i % 7) * .5 + 's" d="' + spark(q[0], q[1], q[2] ? 2.5 : 2.6 + ((i * 7919) % 11) / 11 * 4) + '" fill="' + ((i % 4) === 1 ? '#cfe0ff' : '#ffd66b') + '"/>'; }).join('') +
      '<line x1="0" y1="0" x2="' + next[0] + '" y2="' + next[1] + '" stroke="#ffd66b" stroke-width=".7" stroke-dasharray="1.5 3.5" opacity=".7"/>' +
      '<g class="next"><path d="' + spark(next[0], next[1], 9) + '" fill="#fff6d8"/><circle cx="' + next[0] + '" cy="' + next[1] + '" r="6" fill="#ffd66b" opacity=".25"/></g>' +
      (home[2] ? '' : '<circle cx="' + home[0] + '" cy="' + home[1] + '" r="2" fill="none" stroke="#9fe0d0" stroke-width=".8"/>') +
      '<circle cx="0" cy="0" r="1.8" fill="#fff"/>';
    sky.lastChild.textContent = lamp.n + ' / ' + globalThis.HushWorld.lampCount + ' lamps  ·  ' + (range < 450 ? 'here' : Math.round(range / 10) * 10 + ' m');
  }
  // Danger, said plainly; and the brief on entering a dungeon.
  let warn = null, warnKey = '', brief = null, briefId = '', briefUntil = 0;
  function drawDanger(world, hud) {
    if (!warn) {
      const style = document.createElement('style');
      style.textContent = '#hud-warn{position:fixed;left:50%;top:122px;transform:translateX(-50%);display:flex;align-items:center;gap:12px;padding:8px 18px;border-radius:999px;background:#5a1410e0;border:1px solid #ff9a80;color:#fff1e6;font:600 13px var(--h-sans,"Century Gothic",sans-serif);letter-spacing:.14em;text-transform:uppercase;white-space:nowrap;pointer-events:none;z-index:4}' +
        '#hud-warn.off,#hud-brief.off{display:none}#hud-warn b{font-size:30px;line-height:1;color:#ffd66b;font-variant-numeric:tabular-nums}#hud-warn.now{animation:hudWarn .5s infinite alternate}@keyframes hudWarn{to{background:#9a2416f0}}' +
        '#hud-brief{position:fixed;left:24px;top:110px;width:270px;padding:16px 18px;border-radius:14px;background:#08242ae8;color:#f6f1dc;font:13px/1.45 var(--h-sans,"Century Gothic",sans-serif);box-shadow:0 8px 30px #00161c80;pointer-events:none;z-index:4}' +
        '#hud-brief small{letter-spacing:.3em;text-transform:uppercase;font-size:10px;color:#ffd66b}#hud-brief h3{margin:4px 0 8px;font-weight:300;font-size:19px;letter-spacing:.1em;text-transform:uppercase}#hud-brief ol{margin:8px 0;padding:0;list-style:none;display:grid;gap:5px}#hud-brief li{display:flex;justify-content:space-between;gap:8px}#hud-brief li.done{opacity:.45;text-decoration:line-through}#hud-brief li.now{color:#ffd66b}#hud-brief p{margin:6px 0 0;opacity:.8;font-size:12px}';
      document.head.appendChild(style);
      warn = document.createElement('div'); warn.id = 'hud-warn'; warn.className = 'off'; document.body.appendChild(warn);
      brief = document.createElement('div'); brief.id = 'hud-brief'; brief.className = 'off'; document.body.appendChild(brief);
    }
    const state = world.state, quiet = hud?.isPaused?.() || hud?.isDocked?.() || state.sinking || state.spoils;
    const b = state.boat, safe = (s) => String(s || '').replace(/[&<>]/g, ''), far = (e) => Math.hypot(e.x - b.x, e.y - b.y);
    let text = '', count = 0;
    if (!quiet) {
      const boss = state.boss;
      if (boss && boss.stage === 'stalk') { text = 'Leave these waters  ·  Lv ' + boss.level + ' is surfacing'; count = boss.seconds; }
      else if (!boss && !state.reel && !state.haul) {
        const near = (state.creatures || []).filter((e) => e.visible !== false && !e.spent && far(e) < 560);
        const stalker = near.find((e) => e.stalker), chief = near.filter((e) => e.chief && !e.downed && !e.sealed).sort((p, q) => far(p) - far(q))[0];
        const alpha = near.find((e) => e.age === 'alpha' && (e.level || 1) >= state.level - 2);
        if (stalker) text = safe(stalker.name || 'A shark') + ' is coming for you  ·  gun it or row';
        else if (chief && state.foe?.id !== chief.id) text = 'Alpha close  ·  ' + safe(chief.name) + '  Lv ' + chief.level;
        else if (alpha) text = 'Alpha close  ·  Lv ' + alpha.level;
      }
    }
    const key = text + '|' + count;
    if (key !== warnKey) {
      warnKey = key;
      warn.className = text ? (count ? 'now' : '') : 'off';
      warn.innerHTML = (count ? '<b>' + count + '</b>' : '') + '<span>' + text + '</span>';
    }
    // The brief: shown when a dungeon is first entered, and again after each guardian falls.
    const trial = state.trial, id = trial && !trial.done ? trial.id + ':' + trial.cleared : '';
    if (id && id !== briefId && trial.names) {
      briefId = id; briefUntil = performance.now() + 11000;
      const rank = ['Mini boss', 'Mid boss', 'Final boss'];
      brief.innerHTML = '<small>' + (trial.cleared ? 'The road goes on' : 'You have entered a drowned road') + '</small><h3>' + safe(trial.name) + '</h3><ol>' +
        trial.names.map((n, i) => '<li class="' + (i < trial.cleared ? 'done' : i === trial.cleared ? 'now' : '') + '"><span>' + rank[i] + '</span><span>' + (i <= trial.cleared ? safe(n) + (trial.levels[i] ? '  Lv ' + trial.levels[i] : '') : '???') + '</span></li>').join('') + '</ol>' +
        '<p>They come one at a time. Each that falls raises land from the bed and wakes the next. Row away and the road waits for you.</p>';
    }
    brief.classList.toggle('off', quiet || !trial || performance.now() > briefUntil || Boolean(state.boss) || Boolean(state.reel));
  }
  let errandCard = null, errandKey = '';
  function drawEncounters(world, hud) {
    mountExtra();
    if (!extra) return;
    const state = world.state, quiet = hud?.isPaused?.() || hud?.isDocked?.() || state.spoils || state.sinking;
    // The chief's bar: only while no true boss holds the top of the screen.
    const foe = !quiet && !state.boss ? state.foe : null;
    foeBar.classList.toggle('off', !foe);
    if (foe) {
      const body = (state.creatures || []).find(c => c.id === foe.id), kind = foe.species || body?.species, tone = THREAT[foe.threat || body?.threat] || '#f4d470';
      const key = [foe.id, foe.name, foe.level, tone].join('|');
      if (key !== foeKey) {
        foeKey = key;
        foeBar.querySelector('.top').innerHTML = '<svg class="crest" viewBox="0 0 20 20" fill="' + tone + '"><path d="M2 15 4 5l4 5 2-7 2 7 4-5 2 10Z"/></svg><span>' + (foe.name || 'Chief') + '</span>' + (foe.level ? '<span class="lv" style="color:' + tone + '">Lv ' + foe.level + '</span>' : '');
        const img = foeBar.querySelector('img'), shot = kind ? globalThis.HushShot?.('animal:' + kind) : null;
        img.hidden = !kind; if (kind) { img.dataset.shot = 'animal:' + kind; if (shot) img.src = shot; }
      }
      foeBar.querySelector('.bar i').style.width = Math.max(0, Math.min(100, 100 * (foe.hp ?? 1) / Math.max(1, foe.maxHp || 1))) + '%';
    }
    // A wanderer alongside.
    const hail = !quiet && !state.boss ? state.hail : null;
    hailCard.classList.toggle('off', !hail);
    if (hail) {
      const key = [hail.id, hail.npc, hail.text, JSON.stringify(hail.cost), JSON.stringify(hail.gives), hail.can].join('|');
      if (key !== hailKey) {
        hailKey = key;
        const [tint, glyph] = FOLK[hail.npc] || FOLK.castaway, cost = price(hail.cost), gives = price(hail.gives);
        hailCard.innerHTML = '<div class="who" style="color:' + tint + '"><svg viewBox="0 0 40 40">' + glyph + '</svg></div><div><div class="name">' + (hail.name || '') + '</div><div class="say">' + (hail.text || '') + '</div>'
          + (cost || gives ? '<div class="deal">' + cost + (cost && gives ? '<span class="to">&rarr;</span>' : '') + '<span class="get">' + gives + '</span></div>' : '') + '</div>'
          + '<div class="keys"><span' + (hail.can === false ? ' style="opacity:.45"' : '') + '><kbd>E</kbd>' + (hail.can === false ? 'Cannot pay' : cost ? 'Deal' : 'Greet') + '</span><span><kbd>N</kbd>Sail on</span></div>';
      }
    } else hailKey = '';
    // An errand: someone asks for help (R takes it), then a line that says how far along it is and which way to go.
    {
      const errand = !quiet && !state.boss ? state.errand : null;
      if (!errandCard) { errandCard = document.createElement('div'); errandCard.id = 'hud-errand'; errandCard.className = 'off'; hailCard.parentNode.appendChild(errandCard); }
      errandCard.classList.toggle('off', !errand);
      if (errand) {
        const b = state.boat, has = Number.isFinite(errand.x), dx = has ? errand.x - b.x : 0, dy = has ? errand.y - b.y : 0, far = Math.round(Math.hypot(dx, dy) / 10) * 10;
        const turn = Math.round(Math.atan2(dy, dx) * 180 / Math.PI / 15) * 15, rescue = errand.kind === 'rescue';
        // A netted animal needs no key: come close and the knife is out. Stopping beside it does the cutting.
        if (rescue && errand.stage === 'offer' && has && Math.hypot(dx, dy) < 260) world.interact('errand', 'take');
        const offer = errand.stage === 'offer', cutting = rescue && !offer && has && Math.hypot(dx, dy) < 150 && Math.hypot(b.vx, b.vy) < 70;
        const key = [errand.id, errand.stage, errand.text, rescue ? Math.round((errand.have || 0) * 10) : errand.have, cutting, has ? far + '/' + turn : ''].join('|');
        if (key !== errandKey) {
          errandKey = key;
          const prog = errand.need > 1 || errand.kind === 'rescue' ? Math.min(errand.need, Math.floor(errand.have || 0)) + ' / ' + errand.need : errand.kind === 'escort' ? Math.round((errand.have || 0) * 100) + '%' : '';
          if (rescue) {
            const pct = Math.round(Math.min(1, (errand.have || 0) / Math.max(.1, errand.need || 1)) * 100);
            errandCard.innerHTML = '<svg class="mark" viewBox="0 0 40 40"><path d="M20 33C9 25 6 18 9 12c3-5 9-4 11 0 2-4 8-5 11 0 3 6 0 13-11 21z"/></svg><div><div class="name">' + (cutting ? 'Cutting the net' : 'Caught in a net') + '</div><div class="say">' + (cutting ? 'Hold still beside it.' : offer ? 'Sail to it and stop alongside to cut it free. It joins your fleet.' : 'Stop the boat right beside it.') + '</div>'
              + '<div class="deal" style="align-items:center;gap:10px"><span style="display:inline-block;width:150px;height:8px;border-radius:4px;background:rgba(255,255,255,.18);overflow:hidden"><i style="display:block;height:100%;width:' + pct + '%;background:#ffe27a"></i></span>' + (has && far > 60 ? '<b><svg class="way" viewBox="0 0 20 20" style="transform:rotate(' + turn + 'deg)"><path d="M3 10h12M10 4l6 6-6 6"/></svg>' + far + '</b>' : '') + '</div></div>';
          } else
          errandCard.innerHTML = '<svg class="mark" viewBox="0 0 40 40"><path d="M20 33C9 25 6 18 9 12c3-5 9-4 11 0 2-4 8-5 11 0 3 6 0 13-11 21z"/></svg><div><div class="name">' + (offer ? 'Someone needs help' : 'Helping ' + (errand.name || '')) + '</div><div class="say">' + (errand.text || '') + '</div>'
            + (offer ? '<div class="deal"><span class="get"><b>Joins your fleet</b></span></div>' : '<div class="deal">' + (prog ? '<b>' + prog + '</b>' : '') + (has && far > 60 ? '<b><svg class="way" viewBox="0 0 20 20" style="transform:rotate(' + turn + 'deg)"><path d="M3 10h12M10 4l6 6-6 6"/></svg>' + far + '</b>' : '') + '</div>') + '</div>'
            + (offer ? '<div class="keys"><span><kbd>R</kbd>Help</span></div>' : '');
        }
      } else errandKey = '';
    }
    // The dash: a ring that fills as the arms come back. Shown only while something is fighting, or while it is spent.
    {
      // Breath for the hard paddle: a yellow bar under the hull bar. It empties while Shift is held, turns red when he is winded.
      const breath = extra.querySelector('#hud-breath'), run = state.sprint;
      if (breath) {
        const show = Boolean(run) && !quiet;
        breath.classList.toggle('off', !show);
        if (show) {
          breath.firstChild.style.transform = 'scaleX(' + Math.max(0, Math.min(1, run.energy / Math.max(1, run.max || 100))).toFixed(3) + ')';
          breath.classList.toggle('run', Boolean(run.on)); breath.classList.toggle('spent', Boolean(run.spent));
        }
      }
      const chip = extra.querySelector('#hud-dash'), dash = state.dash, hot = !run && dash && !quiet && (dash.cool > 0 || state.boss || state.foe || (state.hazards || []).length);
      chip.classList.toggle('off', !hot);
      if (hot) { const left = Math.max(0, Math.min(1, dash.cool / Math.max(.01, dash.max || 2.4))); chip.querySelector('.go').style.strokeDashoffset = String(88 * left); chip.classList.toggle('ready', left <= 0); }
    }
    // The trial: three locks, then the sealed one.
    const trial = !quiet ? state.trial : null;
    trialChip.classList.toggle('off', !trial);
    if (trial) {
      const of = trial.of || 3, at = trial.stage | 0, key = [trial.id, at, of, trial.name].join('|');
      if (key !== trialKey) {
        trialKey = key;
        let pips = ''; for (let i = 1; i <= of; i++) pips += '<i class="' + (i < at ? 'on' : i === at ? 'now' : '') + '"></i>';
        trialChip.innerHTML = '<span>' + (trial.name || 'The Three Locks') + '</span><span class="pips">' + pips + '</span>';
      }
    }
  }

  function update(world, hud, dt) {
    if (world?.state) {
      const level = world.state.level | 0;
      // Held back while the chests or a name card are up, so the two occasions do not land on each other.
      const busy = world.state.spoils || root?.classList.contains('on');
      if (lastLevel !== null && level > lastLevel && !hud?.isDocked?.()) { if (!busy) { celebrate(level); lastLevel = level; } }
      else lastLevel = level;
      teach(world, hud);
    }
    // The hull picked in the shipwright's list stands at the dock while it is looked at.
    if (globalThis.HushTryBoat) { const pick = (document.querySelector('#hush-hud.hud-docked') && document.querySelector('#hud-yard-main .hud-tile[aria-pressed="true"]')?.dataset.hudId) || ''; globalThis.HushTryBoat(pick.startsWith('boat:') ? pick.slice(5) : null); }
    mount();
    if (!root || !world?.state) return;
    clock += dt || 0;
    const state = world.state, species = globalThis.HushWorld?.species || {}, b = state.boat;
    // A boss wakes: its name and level, once per waking.
    const boss = state.boss, stage = boss?.stage || null, id = boss?.id || boss?.species || null;
    if (stage === 'fight' && (lastStage !== 'fight' || id !== lastBoss)) {
      const data = species[boss.species] || {};
      show(boss.name || data.name || 'It wakes', data.title || data.habitat || '', boss.level || data.level || '', 3, false, boss.species);
    }
    lastStage = stage; lastBoss = id;
    // Its face sits on the end of the health bar for as long as it is hunting or fighting.
    {
      const bar = document.getElementById('hud-boss'), picture = boss ? globalThis.HushPortrait?.(boss.species) : null;
      let face = document.getElementById('hud-boss-face');
      if (bar && picture) {
        if (!face) { face = document.createElement('img'); face.id = 'hud-boss-face'; face.alt = ''; bar.appendChild(face); if (getComputedStyle(bar).position === 'static') bar.style.position = 'relative'; }
        if (face.dataset.of !== boss.species) { face.dataset.of = boss.species; face.src = picture; }
        face.hidden = false;
      } else if (face) face.hidden = true;
    }
    // A lamp is lit: once the chest is taken, the moment gets its own card.
    if (lampsSeen === null || state.lamps < lampsSeen) lampsSeen = state.lamps || 0;
    else if (state.lamps > lampsSeen && !state.spoils && !boss) { lampsSeen = state.lamps; show('Lamp ' + lampsSeen + ' of 30', lampsSeen < 30 ? 'It burns again. The next star shows.' : 'The last lamp burns. The night is held.', '', 4.5, true); }
    // A lair comes into sight: its name, once per visit.
    for (const mark of state.landmarks || []) {
      const place = mark.kind === 'gauntlet' ? [mark.name || 'The Three Locks', 'One guardian at a time. Each that falls raises the land and wakes the next.'] : PLACES[mark.kind];
      if (!place) continue;
      const d = Math.hypot(mark.x - b.x, mark.y - b.y);
      if (d < (mark.kind === 'gate' ? 560 : 430) && !seen.has(mark.id)) { seen.add(mark.id); if (!boss) show(place[0], place[1], '', 3.4, true); }
      else if (d > 1100) seen.delete(mark.id);
    }
    if (root.classList.contains('on') && (clock > until || hud?.isPaused?.() || hud?.isDocked?.())) root.classList.remove('on');
    drawSpoils(world);
    drawTrack(world, hud);
    drawOrder(world, hud);
    drawStory(world, hud);
    drawDanger(world, hud);
    drawSky(world, hud);
    drawEncounters(world, hud);
    drawBuffs(world, hud);
    drawCrews(world, hud);
    drawOffer(world, hud);
    drawKit(world, hud);
  }

  // A radiant one landed: keep it swimming beside the boat, or send it to the roster.
  let offerCard = null, offerKey = '';
  function drawOffer(world, hud) {
    const o = world.state.offer;
    if (!offerCard) {
      const style = document.createElement('style');
      style.textContent = "#hud-offer{position:fixed;left:50%;top:22vh;transform:translateX(-50%);z-index:7;display:flex;flex-direction:column;align-items:center;gap:12px;padding:20px 30px;background:rgba(10,24,28,.84);border:1px solid rgba(255,226,130,.55);border-radius:6px;color:#fff;font-family:'Century Gothic',CenturyGothic,'Avenir Next',Avenir,'Helvetica Neue',Helvetica,Arial,sans-serif;text-align:center;box-shadow:0 0 60px rgba(255,214,100,.25)}#hud-offer.off{display:none}#hud-offer small{letter-spacing:.3em;font-size:10px;color:#ffe27a}#hud-offer b{font-weight:400;font-size:22px;letter-spacing:.12em;text-transform:uppercase}#hud-offer .pic{width:96px;height:96px}#hud-offer .pic img,#hud-offer .pic svg{width:100%;height:100%;object-fit:contain}#hud-offer .row{display:flex;gap:10px}#hud-offer button{font:inherit;font-size:12px;letter-spacing:.18em;text-transform:uppercase;padding:9px 18px;border-radius:3px;border:1px solid rgba(255,255,255,.5);background:transparent;color:#fff;cursor:pointer}#hud-offer button.go{background:#ffe27a;color:#12262b;border-color:#ffe27a}";
      document.head.appendChild(style);
      offerCard = document.createElement('div'); offerCard.id = 'hud-offer'; offerCard.className = 'off';
      offerCard.innerHTML = '<small>RADIANT</small><div class="pic"></div><b></b><div class="row"><button class="go" data-a="keep">Swim with me</button><button data-a="later">Later</button></div>';
      offerCard.addEventListener('click', (e) => { const a = e.target?.dataset?.a; if (a) { e.stopPropagation(); world.interact('radiant', a); } });
      offerCard.addEventListener('mousedown', (e) => e.stopPropagation()); offerCard.addEventListener('pointerdown', (e) => e.stopPropagation());
      document.body.appendChild(offerCard);
    }
    const on = Boolean(o && o.kind === 'radiant') && !hud?.isDocked?.();
    offerCard.classList.toggle('off', !on);
    if (!on) { offerKey = ''; return; }
    const key = String(o.pet?.id || o.name);
    if (key !== offerKey) {
      offerKey = key;
      offerCard.querySelector('b').textContent = o.name || '';
      const shot = globalThis.HushShot?.('animal:' + o.species);
      offerCard.querySelector('.pic').innerHTML = shot ? '<img src="' + shot + '">' : '<img data-shot="animal:' + o.species + '">';
    }
  }

  globalThis.HushStage = { update, show, rise: celebrate, active: () => Boolean(root?.classList.contains('on')), choosing: () => Boolean(spoils?.classList.contains('on')) };
})();
