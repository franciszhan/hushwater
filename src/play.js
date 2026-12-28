// The play screen, after the owner's references: what to do in plain words under the chart (top right), the party as
// long lines ending in portraits (bottom right), and the hand as a cross of large rings (bottom left).
'use strict';
(function () {
  const SHADOW = '0 1px 3px #00121af2,0 0 12px #00121ab3';
  const CSS = `
#hud-play{position:fixed;inset:0;z-index:5;pointer-events:none;color:#fbf8ec;font-family:var(--h-type,'Century Gothic',Avenir,Helvetica,sans-serif)}
#hud-play .col{position:absolute;transition:opacity .35s;zoom:var(--play-zoom,1)}
#hud-play .col.off{opacity:0;visibility:hidden}
#hud-play button{appearance:none;border:0;background:none;color:inherit;font:inherit;cursor:pointer;padding:0;pointer-events:auto}
#hud-play svg{width:1em;height:1em;fill:none;stroke:currentColor;stroke-width:1.6}

#hud-play .tasks{top:calc(348px / var(--play-zoom, 1));right:28px;width:330px;display:flex;flex-direction:column;align-items:flex-end;gap:9px;text-align:right;text-shadow:${SHADOW}}
#hud-play .tasks button{display:block;text-align:right;font-size:15px;line-height:1.35}
#hud-play .tasks button i{font-style:normal;color:#ffd877;margin-right:7px}
#hud-play .tasks button b{font-weight:400;color:#cfe0d8;margin-left:7px;white-space:nowrap}
#hud-play .tasks button.story{font-size:17px;padding-bottom:9px;border-bottom:1px solid #fbf8ec66}
#hud-play .tasks button:hover{color:#ffe9a8}

#hud-play .party{right:26px;bottom:24px;display:flex;flex-direction:column;align-items:flex-end;gap:12px;text-shadow:${SHADOW}}
#hud-play .row{display:flex;align-items:flex-end;gap:0}
#hud-play .row .words{width:230px;padding-bottom:6px}
#hud-play .row .top{display:flex;justify-content:space-between;align-items:baseline;gap:10px;padding:0 8px 4px 0;font-size:13px;letter-spacing:.08em}
#hud-play .row .top small{font-size:11px;color:#d5e3dc;letter-spacing:.12em;white-space:nowrap}
#hud-play .line{height:3px;background:#fbf8ec40;box-shadow:0 1px 6px #00121ae6}
#hud-play .line i{display:block;height:100%;margin-left:auto;background:#fbf8ec;transition:width .3s}
#hud-play .line.xp{height:2px;margin-top:4px}
#hud-play .line.xp i{background:#ffd877}
#hud-play .face{width:52px;height:52px;border-radius:50%;border:2px solid #fbf8ec8c;background:#06181dc7;display:grid;place-items:center;overflow:hidden;box-shadow:0 2px 10px #00101699;flex:none}
#hud-play .face img{width:118%;height:118%;object-fit:contain}
#hud-play .face svg{font-size:24px}
#hud-play .pal .face{margin-bottom:-6px}
#hud-play .pal{opacity:.78}
#hud-play .pal:hover,#hud-play .pal.on{opacity:1}
#hud-play .pal.on .face{width:60px;height:60px;border:3px solid #ffd877}
#hud-play .you .words{width:270px}
#hud-play .you .top{font-size:17px}
#hud-play .you .line{height:6px}
#hud-play .you .line.xp{height:2px}
#hud-play .you .face{width:92px;height:92px;border:0;padding:5px;background:conic-gradient(#ffd877 var(--xp,0deg),#fbf8ec42 0)}
#hud-play .you .head{width:100%;height:100%;border-radius:50%;background:radial-gradient(circle at 50% 35%,#1d4a52,#06181d 75%);display:block;overflow:hidden}
#hud-play .you .head img{width:100%;height:100%;object-fit:cover}
#hud-play .you .lv{font-size:12px;letter-spacing:.14em;color:#ffd877;margin-right:8px;text-transform:uppercase}
#hud-play .you.hurt .line.hp i{background:#ff6b52}

#hud-play .hand{left:30px;bottom:30px;width:236px;height:236px;text-shadow:${SHADOW}}
#hud-play .hand button{position:absolute;width:76px;height:76px;border-radius:50%;display:grid;place-items:center;background:#06181dbf;border:2px solid #fbf8ec73;box-shadow:0 3px 12px #00101699;transition:transform .15s,background .15s}
#hud-play .hand button svg{font-size:34px}
#hud-play .hand button:hover{transform:scale(1.07)}
#hud-play .hand button kbd{position:absolute;right:-4px;bottom:-4px;min-width:22px;height:22px;border-radius:11px;display:grid;place-items:center;background:#fbf8ec;color:#0b2a2e;font:600 12px/1 var(--h-type,sans-serif);text-shadow:none;padding:0 5px}
#hud-play .hand button.on{background:#fbf8ec;border-color:#fbf8ec;color:#0b2a2e;box-shadow:0 0 0 6px #fbf8ec33,0 3px 14px #001016b3}
#hud-play .hand button.on kbd{background:#ffd877}
#hud-play .hand button.locked{opacity:.32;cursor:default}
#hud-play .hand button.wait{background:conic-gradient(#fbf8ec calc(var(--ready,1)*360deg),#06181dbf 0)}
#hud-play .hand [data-slot=harpoon]{left:80px;top:0}
#hud-play .hand [data-slot=rod]{left:0;top:80px}
#hud-play .hand [data-slot=gun]{left:160px;top:80px}
#hud-play .hand [data-slot=item]{left:80px;top:160px}
#hud-play .hand [data-slot=item] b{position:absolute;left:-4px;top:-4px;min-width:22px;height:22px;border-radius:11px;display:grid;place-items:center;background:#06181d;border:1px solid #fbf8ec73;font:600 12px/1 var(--h-type,sans-serif);padding:0 5px}
#hud-play .holding{position:absolute;left:250px;bottom:92px;white-space:nowrap;font-size:19px;letter-spacing:.18em;text-transform:uppercase}
#hud-play .holding small{display:block;margin-top:5px;font-size:12px;letter-spacing:.12em;color:#d5e3dc;text-transform:none}

/* The pieces this replaces, and the neighbours moved out of its way. */
#hud-kit,#hud-vitals,#hud-goal,#hud-track{display:none!important}
#hud-radar{top:24px!important;right:30px!important;bottom:auto!important}
#chart-button{top:264px!important;right:30px!important;left:auto!important;bottom:auto!important;width:208px!important;height:30px!important;border-radius:15px!important;background:#0b1a1fe0!important;border:1px solid #e8d59a80!important;color:#f4ecd6!important;font:600 12px/1 system-ui,sans-serif!important;letter-spacing:.12em;display:flex!important;align-items:center;justify-content:center;gap:8px;text-transform:uppercase}
#chart-button[hidden]{display:none!important}
#chart-button::after{content:'Open chart'}
#chart-button kbd{position:static!important}
#hush-hud .hud-corner{top:24px!important;right:262px!important}
#hush-hud .hud-purse{zoom:1.35;left:18px;top:16px}
#hud-order{left:30px!important;bottom:290px!important}
#hud-dash{left:236px!important;bottom:36px!important}
#hud-breath{left:auto!important;top:auto!important;right:128px!important;bottom:14px!important;width:220px!important}
#hud-eggs{right:auto!important;left:24px!important;top:152px!important}
#hud-eggs span{justify-content:flex-start!important}
#hush-hud .hud-prompt{zoom:1.3}
`;
  const TOOLS = [['rod', 'hook', 'Fishing rod', 1], ['harpoon', 'harpoon', 'Harpoon', 2], ['gun', 'cannon', 'Ship gun', 3]];
  const icon = (id) => '<svg viewBox="0 0 24 24" aria-hidden="true"><use href="#h-icon-' + id + '"/></svg>';
  const safe = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  let root = null, tasks = null, party = null, hand = null, holding = null, you = null;
  const keys = { tasks: '', party: '', hand: '', you: '' };

  function build(world, hud) {
    const style = document.createElement('style');
    style.textContent = CSS;
    document.head.appendChild(style);
    root = document.createElement('div');
    root.id = 'hud-play';
    root.innerHTML = '<div class="col tasks"></div><div class="col party"></div><div class="col hand"></div>';
    document.body.appendChild(root);
    [tasks, party, hand] = root.children;
    hand.innerHTML = TOOLS.map(([id, art, name, key]) => '<button type="button" data-slot="' + id + '" title="' + name + ' (' + key + ')" aria-label="' + name + '">' + icon(art) + '<kbd>' + key + '</kbd></button>').join('') +
      '<button type="button" data-slot="item" title="Items (hold Q)" aria-label="Items">' + icon('hook') + '<b></b><kbd>Q</kbd></button><div class="holding"></div>';
    holding = hand.querySelector('.holding');
    tasks.addEventListener('click', () => hud.open('quests'));
    hand.addEventListener('click', (event) => {
      const slot = event.target.closest('button')?.dataset.slot;
      if (slot === 'item') world.interact('use', world.state.quick?.find(Boolean));
      else if (slot) world.interact('setTool', slot);
    });
    party.addEventListener('click', (event) => {
      const row = event.target.closest('button[data-pal]');
      if (row) world.interact('companion', row.dataset.pal);
      else if (event.target.closest('button[data-you]')) hud.open('bag');
    });
  }

  function drawTasks(world, state) {
    const story = state.story?.now, quests = (state.quests || []).slice(0, 3);
    const key = (story ? story.text + story.have : '') + quests.map((q) => q.id + ':' + q.have).join();
    if (key === keys.tasks) return;
    keys.tasks = key;
    const line = (mark, text, have, need, cls) => '<button type="button"' + (cls ? ' class="' + cls + '"' : '') + '><i>' + mark + '</i>' + safe(text) +
      (need > 1 ? '<b>' + Math.min(have | 0, need) + ' / ' + need + '</b>' : '') + '</button>';
    tasks.innerHTML = (story ? line('✦', story.text, story.have, story.need, 'story') : '') +
      quests.map((q) => line('◇', globalThis.HushWorld.taskName(q), q.have, q.need)).join('');
  }

  function palsOf(state) {
    const W = globalThis.HushWorld, list = [];
    for (const id of state.friends || []) {
      const s = W.species[id];
      if (s) list.push({ id, name: s.name, art: globalThis.HushShot?.('animal:' + id) || globalThis.HushAssets?.[id] });
    }
    for (const pet of state.pets || []) list.push({ id: 'pet:' + pet.id, name: pet.name || W.species[pet.boss]?.name || 'Tamed', art: pet.frog ? globalThis.HushFrogs?.portrait(window.THREE, pet.frog.breed) : (W.species[pet.species] && (globalThis.HushShot?.('animal:' + pet.species) || globalThis.HushAssets?.[pet.species])) || globalThis.HushBossIcons?.url?.(pet.boss, 96) });
    // The one at the helm's side is drawn nearest to him.
    list.sort((a, b) => (a.id === state.companion) - (b.id === state.companion));
    return list.slice(-3);
  }

  function drawParty(world, state) {
    const W = globalThis.HushWorld, pals = palsOf(state);
    const palKey = state.companion + '|' + pals.map((p) => p.id + (p.art ? 1 : 0)).join();
    if (palKey !== keys.party || !you) {
      keys.party = palKey;
      party.innerHTML = pals.map((p) => {
        const on = p.id === state.companion, skill = W.companionSkill?.(p.id);
        return '<button type="button" class="row pal' + (on ? ' on' : '') + '" data-pal="' + safe(p.id) + '" title="' + safe(skill?.text || p.name) + '"><span class="words"><span class="top"><span>' + safe(p.name) +
          '</span><small>' + safe((p.id.startsWith('pet:') ? 'Finja · ' : '') + (on ? skill?.name || 'With you' : 'Call')) + '</small></span><span class="line" style="display:block"></span></span><span class="face">' +
          (p.art ? '<img alt="" src="' + p.art + '">' : icon('hook')) + '</span></button>';
      }).join('') + '<button type="button" class="row you" data-you title="Field book (Tab)"><span class="words"><span class="top"><span><small class="lv"></small><span class="boat"></span></span><small class="hull"></small></span>' +
        '<span class="line hp" style="display:block"><i></i></span></span><span class="face"><span class="head"></span></span></button>';
      you = party.lastElementChild;
      keys.you = '';
    }
    const boat = state.boat, level = state.level || 1;
    const floor = W.xpForLevel?.(level) ?? 0, ceil = W.xpForLevel?.(level + 1) ?? floor;
    const xp = level >= (W.MAX_LEVEL || 50) || ceil <= floor ? 1 : Math.max(0, Math.min(1, (state.xp - floor) / (ceil - floor)));
    const hp = Math.max(0, Math.min(1, boat.hull / (boat.maxHull || 1)));
    const name = (globalThis.HushBoats?.list || []).find((b) => b.id === state.boatId)?.name || 'Lamplighter';
    const mug = globalThis.HushHero?.portrait(window.THREE, globalThis.__heroLook);
    const key = [level, Math.round(boat.hull), boat.maxHull, Math.round(xp * 100), name, mug ? mug.length : 0].join();
    if (key === keys.you) return;
    keys.you = key;
    you.classList.toggle('hurt', hp < .35);
    you.querySelector('.boat').textContent = name;
    you.querySelector('.hull').textContent = 'Hull ' + Math.ceil(boat.hull) + ' / ' + boat.maxHull;
    you.querySelector('.hp i').style.width = hp * 100 + '%';
    you.querySelector('.face').style.setProperty('--xp', (xp * 360).toFixed(1) + 'deg');   // the ring round his head fills with experience
    you.querySelector('.lv').textContent = 'Lv ' + level;
    you.querySelector('.head').innerHTML = mug ? '<img alt="" src="' + mug + '">' : '';
    you.title = 'Level ' + level + ', ' + Math.round(xp * 100) + '% to the next. Field book (Tab)';
  }

  function drawHand(world, state) {
    const W = globalThis.HushWorld;
    const need = { rod: 1, harpoon: W.HARPOON_LEVEL ?? 5, gun: 1 };
    const quick = state.quick?.find(Boolean), item = (W.items || []).find((it) => it.id === quick);
    const count = item ? (item.kind === 'bait' ? state.bait?.[item.id] : state.items?.[item.id]) || 0 : 0;
    const gun = (W.weapon || [])[Math.max(0, (state.gear?.cannon || 1) - 1)];
    const bait = state.equippedBait && state.equippedBait !== 'none' && state.bait?.[state.equippedBait] > 0 ? state.equippedBait : null;
    const ready = state.tool === 'gun' ? state.reload ?? 1 : state.tool === 'harpoon' ? state.harpoonReady ?? 1 : 1;
    const key = [state.tool, state.level, quick, count, gun?.name, bait, bait && state.bait?.[bait], Math.round(ready * 20)].join();
    if (key === keys.hand) return;
    keys.hand = key;
    for (const button of hand.querySelectorAll('button[data-slot]')) {
      const id = button.dataset.slot;
      if (id === 'item') continue;
      button.classList.toggle('on', state.tool === id);
      button.classList.toggle('locked', state.level < need[id]);
      button.classList.toggle('wait', state.tool === id && ready < 1);
      button.style.setProperty('--ready', Math.max(0, Math.min(1, ready)).toFixed(2));
    }
    const slot = hand.querySelector('[data-slot=item]'), art = item && globalThis.HushItemArt?.(item.id);
    slot.querySelector('svg')?.remove();
    slot.querySelector('.art')?.remove();
    slot.insertAdjacentHTML('afterbegin', art ? '<span class="art" style="display:grid;font-size:34px">' + art + '</span>' : icon('hook'));
    slot.querySelector('b').textContent = count;
    slot.querySelector('b').hidden = !item;
    slot.title = item ? item.name + ' (click to use, hold Q for the rest)' : 'Items (hold Q)';
    const tool = TOOLS.find((t) => t[0] === state.tool) || TOOLS[0];
    const under = tool[0] === 'gun' ? gun?.name || '' : tool[0] === 'rod' ? (bait ? (W.items || []).find((it) => it.id === bait)?.name || bait : 'No bait') : 'For the big ones';
    holding.innerHTML = safe(tool[2]) + '<small>' + safe(under) + '</small>';
  }

  function update(world, hud) {
    if (!world?.state || !hud) return;
    if (!root) build(world, hud);
    const state = world.state;
    const away = hud.isPaused?.() || hud.isDocked?.() || state.sinking || state.spoils || document.querySelector('#stage.on');
    const fighting = state.boss || state.foe || state.reel || state.haul;
    tasks.classList.toggle('off', Boolean(away || fighting));
    party.classList.toggle('off', Boolean(away));
    hand.classList.toggle('off', Boolean(away));
    root.style.setProperty('--play-zoom', Math.max(.72, Math.min(1.15, window.innerHeight / 940, window.innerWidth / 1700)).toFixed(3));
    drawTasks(world, state);
    drawParty(world, state);
    drawHand(world, state);
  }

  globalThis.HushPlay = { update };
}());
