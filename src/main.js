// PROTOTYPE - NOT FOR PRODUCTION
// Question: Can a luminous world and unreachable creatures make quiet fishing enticing?
// Date: 2026-12-07

(() => {
  'use strict';
  const canvas = document.getElementById('sea-scene');
  const water = document.getElementById('sea-surface');
  const loading = document.getElementById('voyage-loading');
  const trial=new URLSearchParams(location.search).has('trial');
  // Three voyages. The first keeps the old name, so a game already under way stays where it was.
  const slotKey = n => n === 1 ? 'hushwater-v1-progress' : 'hushwater-v1-progress-' + n;
  const query = new URLSearchParams(location.search);
  let slot = 1, entering = '';
  try {
    slot = Math.min(3, Math.max(1, Number(localStorage.getItem('hushwater-slot')) || 1));
    entering = sessionStorage.getItem('hushwater-enter') || '';
    sessionStorage.removeItem('hushwater-enter');
  } catch { /* the first voyage */ }
  const saveKey = trial?'hushwater-breach-trial':slotKey(slot);
  const optionKey = 'hushwater-v1-options';
  const direction = {
    KeyW:[0,-1], ArrowUp:[0,-1], KeyA:[-1,0], ArrowLeft:[-1,0],
    KeyS:[0,1], ArrowDown:[0,1], KeyD:[1,0], ArrowRight:[1,0],
  };
  const toolKeys = {Digit1:'rod', Digit2:'harpoon', Digit3:'gun', Digit4:'gun', Numpad1:'rod', Numpad2:'harpoon', Numpad3:'gun', Numpad4:'gun'};
  const held = new Set();
  const assets = globalThis.HushAssets;
  const settings = readStorage(optionKey) || {};
  let audio = settings.audio !== false;
  const options = {volume:1, music:.8, brightness:1, fps:0, look:'fine', ...settings};
  delete options.mode;
  let musicGain, demo = null, title = null, demoTime = 0;
  const loudness = () => audio ? .42 * options.volume : 0;
  let ready = false;
  let saveRequested = false;
  let rightDown = false;
  let wheelKey = false;
  let pointer = null;
  let winching = false;
  let currentPoint = null;
  let audioContext;
  let audioGain;
  let music;
  let hud;
  let world;
  const renderer = globalThis.HushRender.create(water, canvas, assets);
  const motionSetting = window.matchMedia('(prefers-reduced-motion: reduce)');

  function readStorage(key) {
    try { return JSON.parse(localStorage.getItem(key)); } catch { return null; }
  }

  function writeStorage(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* The voyage still works in memory. */ }
  }

  function save() {
    if (world && slot) writeStorage(saveKey, world.serialize());
    saveRequested = false;
  }

  function changeAudio(enabled) {
    audio = enabled;
    options.audio = audio;
    writeStorage(optionKey, options);
    if (audio) unlockAudio();
    if (audioGain) audioGain.gain.setTargetAtTime(loudness(), audioContext.currentTime, .18);
  }

  function unlockAudio() {
    if (!audio || !window.AudioContext) return;
    if (!audioContext) {
      audioContext = new AudioContext();
      audioGain = audioContext.createGain();
      audioGain.gain.value = loudness();
      audioGain.connect(audioContext.destination);
      musicGain = audioContext.createGain();
      musicGain.gain.value = options.music;
      musicGain.connect(audioGain);
      const drift = audioContext.createBuffer(1, audioContext.sampleRate * 6, audioContext.sampleRate);
      const samples = drift.getChannelData(0);
      let low = 0;
      for (let i = 0; i < samples.length; i++) {
        low = (low + .026 * (Math.random() * 2 - 1)) / 1.026;
        samples[i] = low * (.34 + .06 * Math.cos(2*Math.PI*i / samples.length));
      }
      const wash = audioContext.createBufferSource();
      wash.buffer = drift;
      wash.loop = true;
      const filter = audioContext.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 440;
      filter.Q.value = .7;
      wash.connect(filter).connect(audioGain);
      wash.start();
      music = globalThis.HushMusic?.create(audioContext, musicGain);
      music?.start();
    }
    if (audioContext.state === 'suspended') void audioContext.resume().catch(() => {});
  }

  function playSound(event) {
    if (!audio || !audioContext || audioContext.state !== 'running') return;
    const palettes = {
      cast:[[305,125,.17,.13]], bite:[[980,540,.12,.26],[620,350,.16,.13]],
      catch:[[440,402,.31,.18],[659,632,.38,.12]], escape:[[293,102,.23,.09]],
      damage:[[102,53,.47,.24]], purchase:[[393,360,.21,.13],[587,563,.27,.095]],
      tame:[[392,370,.31,.11],[523,496,.42,.09]], befriend:[[392,392,.22,.1],[523,523,.26,.1],[659,659,.5,.09]],
      // Something rare has come up: two soft notes, a fourth apart. A legend rings a little higher and adds a third.
      spot:[[784,784,.5,.05],[1047,1047,.9,.045]], spotLegend:[[880,880,.5,.055],[1175,1175,.6,.05],[1760,1760,1.1,.035]],
      pickup:[[620,930,.07,.09],[930,1240,.1,.06]], companion:[[523,587,.12,.07]],
      forge:[[196,196,.09,.2],[392,392,.12,.14],[587,587,.16,.12],[784,784,.6,.13]],
      wreck:[[92,41,.62,.23],[61,30,1.5,.22]],
      fire:[[210,52,.24,.30]], volley:[[150,48,.28,.16]], splash:[[130,74,.18,.07]], hit:[[260,84,.2,.2]],
      sunk:[[170,48,.6,.24],[92,40,.8,.18]], boss:[[70,37,1.5,.30],[52,29,2.0,.26],[104,98,2.2,.07]],
      omen:[[82,73,1.8,.13],[55,52,2.2,.11]], slain:[[62,30,2.0,.28],[392,196,1.3,.10]], adrift:[[330,392,.6,.09],[440,494,.8,.07]],
      first:[[523,523,.16,.15],[659,659,.16,.15],[784,784,.16,.15],[1047,1047,.2,.15],[784,784,.12,.1],[1047,1047,.7,.16]],
      shiny:[[1319,1319,.1,.1],[1568,1568,.1,.1],[2093,2093,.1,.1],[1568,1568,.1,.1],[2093,2093,.1,.1],[2637,2637,.6,.1]],
      fail:[[330,311,.16,.12],[262,196,.4,.12]],
      levelup:[[392,392,.14,.14],[523,523,.14,.14],[659,659,.14,.14],[784,784,.14,.14],[1047,1047,.8,.16]],
      treasure:[[659,659,.1,.12],[784,784,.1,.12],[988,988,.1,.12],[1319,1319,.6,.13]],
      tool:[[640,880,.05,.07]], gun:[[240,150,.07,.1]], dock:[[294,294,.3,.07],[440,440,.5,.06]],
      harvest:[[520,700,.1,.08]], notice:[[220,180,.12,.05]],
      // The fight: a rising pair as it starts, and a splash each time the animal turns.
      reelStart:[[330,494,.1,.1],[494,740,.14,.1]], reelCue: [[660, 660, .07, .05]], reelPerfect: [[880, 880, .12, .09], [1320, 1320, .22, .08], [1760, 1760, .3, .06]], reelGood: [[784, 784, .12, .08], [1047, 1047, .2, .06]], reelMiss: [[196, 147, .22, .09]],
      reelTurn:[[150,82,.2,.1],[110,64,.24,.06]],
      throw:[[420,760,.16,.06],[300,520,.2,.04]], net:[[392,440,.14,.12],[523,587,.16,.12],[659,740,.3,.12]], netEmpty:[[300,240,.2,.07]],
      harpoon:[[520,880,.14,.07],[340,560,.2,.05]], rod:[[392,392,.12,.12],[494,494,.12,.12],[587,587,.12,.12],[784,784,.6,.14]],
      quest:[[523,523,.12,.12],[659,659,.12,.12],[784,784,.12,.12],[1047,1047,.5,.13]],
      dig:[[98,70,.5,.12],[147,110,.6,.07]], excavate:[[330,330,.12,.12],[440,440,.12,.12],[554,554,.12,.12],[659,659,.14,.13],[880,880,.7,.14]],
    };
    const failed = ['slip', 'outmatched', 'missed', 'early', 'break'].includes(event.reason);
    // The harpoon: a whoosh on the throw, and a thunk if it bites.
    if (event.type === 'damage') {
      const force=event.impact?.force || .4;
      thump(.22+force*.52,1);splash(.2+force*.3);
    }
    if (event.type === 'harpoon' && event.hit) thump(.3, 1);
    if (event.type === 'fire') thump(.5 + Math.min(.4, (event.tier || 1) * .05), event.guns || 1);
    if (event.type === 'splash' && event.kind === 'ball' && event.struck) thump(.34, 1);
    if (event.type === 'reel' && event.stage === 'turn') splash(.5);
    const notes = palettes[event.type === 'reel' ? {start:'reelStart', turn:'reelTurn', cue:'reelCue', hit: event.grade === 'perfect' ? 'reelPerfect' : event.grade === 'good' ? 'reelGood' : 'reelMiss'}[event.stage] : event.type === 'spot' ? (event.legend ? 'spotLegend' : 'spot') : event.type === 'net' ? (event.count ? 'net' : 'netEmpty') : event.type === 'catch' ? (event.shiny ? 'shiny' : event.first ? 'first' : 'catch') : event.type === 'escape' && failed ? 'fail' : event.type === 'armfire' ? 'fire' : event.type];
    if (!notes) return;
    for (const [i, [start, end, duration, volume]] of notes.entries()) {
      const at = audioContext.currentTime + i * (event.type === 'spot' ? .2 : .09);
      const oscillator = audioContext.createOscillator();
      const fader = audioContext.createGain();
      oscillator.type = event.type === 'damage' ? 'triangle' : 'sine';
      oscillator.frequency.setValueAtTime(start, at);
      oscillator.frequency.exponentialRampToValueAtTime(end, at + duration);
      fader.gain.setValueAtTime(.0001, at);
      fader.gain.exponentialRampToValueAtTime(volume, at + .014);
      fader.gain.exponentialRampToValueAtTime(.0001, at + duration);
      oscillator.connect(fader).connect(audioGain);
      oscillator.start(at);
      oscillator.stop(at + duration + .03);
    }
  }

  // The gun's report: a crack of filtered noise over a falling thump. Broadsides ripple, one report a gun.
  let crack;
  function thump(strength, guns) {
    const rate = audioContext.sampleRate;
    if (!crack) {
      crack = audioContext.createBuffer(1, rate * .3, rate);
      const samples = crack.getChannelData(0);
      for (let i = 0; i < samples.length; i++) samples[i] = (Math.random() * 2 - 1) * Math.exp(-i / (rate * .05));
    }
    for (let k = 0; k < Math.min(guns, 5); k++) {
      const at = audioContext.currentTime + k * .03, level = strength * (k ? .5 : 1);
      const noise = audioContext.createBufferSource(), filter = audioContext.createBiquadFilter(), fader = audioContext.createGain();
      noise.buffer = crack;
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(2600, at);
      filter.frequency.exponentialRampToValueAtTime(260, at + .2);
      fader.gain.setValueAtTime(level * .55, at);
      fader.gain.exponentialRampToValueAtTime(.0001, at + .26);
      noise.connect(filter).connect(fader).connect(audioGain);
      noise.start(at);
      const body = audioContext.createOscillator(), swell = audioContext.createGain();
      body.frequency.setValueAtTime(150, at);
      body.frequency.exponentialRampToValueAtTime(38, at + .22);
      swell.gain.setValueAtTime(.0001, at);
      swell.gain.exponentialRampToValueAtTime(level * .6, at + .008);
      swell.gain.exponentialRampToValueAtTime(.0001, at + .3);
      body.connect(swell).connect(audioGain);
      body.start(at);
      body.stop(at + .33);
    }
  }

  // The animal turns: a short wash of noise swept down, over the two low notes.
  function splash(strength) {
    if (!crack) thump(0, 0);
    if (!crack) return;
    const at = audioContext.currentTime, noise = audioContext.createBufferSource(), filter = audioContext.createBiquadFilter(), fader = audioContext.createGain();
    noise.buffer = crack;
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1900, at);
    filter.frequency.exponentialRampToValueAtTime(520, at + .26);
    fader.gain.setValueAtTime(strength * .3, at);
    fader.gain.exponentialRampToValueAtTime(.0001, at + .3);
    noise.connect(filter).connect(fader).connect(audioGain);
    noise.start(at);
  }

  // The line under strain: a low creak that is silent on a slack line, and rises in pitch and loudness, with a faster
  // shudder, as the tension climbs. One voice, made the first time it is needed and then only turned up and down.
  let creak;
  function strain(tension) {
    const t = Math.max(0, Math.min(1, Number(tension) || 0));
    if (!audio || !audioContext || audioContext.state !== 'running') return;
    if (!creak) {
      if (t <= 0) return;
      const voice = audioContext.createOscillator(), filter = audioContext.createBiquadFilter(), level = audioContext.createGain();
      const wobble = audioContext.createOscillator(), depth = audioContext.createGain();
      voice.type = 'sawtooth';
      filter.type = 'bandpass';
      filter.Q.value = 7;
      level.gain.value = 0;
      wobble.type = 'triangle';
      depth.gain.value = 0;
      voice.connect(filter).connect(level).connect(audioGain);
      // The shudder: a slow oscillator added to the level, so the creak comes in grips and slips.
      wobble.connect(depth);
      if (level.gain.setTargetAtTime) depth.connect(level.gain);
      voice.start();
      wobble.start();
      creak = {voice, filter, level, wobble, depth};
    }
    const now = audioContext.currentTime, loud = t < .12 ? 0 : (t - .12) ** 1.6 * .085;
    const to = (param, value) => param?.setTargetAtTime?.(value, now, .08);
    to(creak.voice.frequency, 58 + t * t * 150);
    to(creak.filter.frequency, 240 + t * 900);
    to(creak.level.gain, loud);
    to(creak.depth.gain, loud * .7);
    to(creak.wobble.frequency, 5 + t * 16);
  }

  function onEvent(event) {
    renderer.event(event);
    hud?.event(event);
    playSound(event);
    if (!['notice', 'bite', 'dock', 'fire', 'volley', 'splash', 'hit', 'omen', 'tool', 'dig', 'harpoon', 'spot', 'hunt', 'reel'].includes(event.type)) saveRequested = true;
  }

  function makeWorld(saved) {
    return globalThis.HushWorld.create({seed: saved?.seed ?? crypto.getRandomValues(new Uint32Array(1))[0],
      save: saved, emit: onEvent, touchesIsland:renderer.touchesIsland});
  }

  function newVoyage() {
    globalThis.HushIntro?.show();
    world = makeWorld();
    renderer.yard?.(false);
    held.clear();
    currentPoint = null;
    renderer.hover(null);
    save();
  }

  let loadingCast = null;
  globalThis.__charge = 0;
  function cancelCast() {
    loadingCast = null;
    globalThis.__charge = 0;
  }
  function canLoad() {
    const s = world.state;
    return s.tool === 'rod' && !s.line && !s.reel && !s.haul && !s.salvage && !s.wrecked &&
      !hud.isPaused() && !hud.radialActive() && !chart.open();
  }
  function castPower() {
    return Math.min(1, Math.max(0, (performance.now() - loadingCast.start - 250) / 1000));
  }
  function releaseCast(key, point) {
    if (!loadingCast || loadingCast.key !== key) return;
    const power = castPower(), at = loadingCast.at;
    cancelCast();
    if (!canLoad()) return;
    const aim = power && point ? renderer.point(point.x, point.y) : at;
    world.cast(aim.x, aim.y, power);
  }
  function resetInput() {
    cancelCast();
    held.clear();
    try { world.sprint?.(false); } catch (error) { /* not afloat yet */ }
    winching = false;
    rightDown = false;
    wheelKey = false;
    if (hud?.radialActive()) hud.setRadial(false);
  }

  // One button does the work of whatever is in hand: the rod casts and then hooks; the gun fires where you point.
  function act(at, key) {
    // Breach owns the click until the rod catch resolves.
    if (world.state.reel) { world.reel(); return; }
    // A frog on the deck: any click on it swats it off.
    if ((world.state.frogs || []).some(f => (f.mood === 'board' || f.mood === 'strike') && Math.hypot(f.x - at.x, f.y - at.y) < 70) || (world.state.frogShots || []).some(s => (s.kind === 'grenade' || s.kind === 'shuriken') && !s.pal && !s.back && Math.hypot(s.x - at.x, s.y - at.y) < 70)) { world.cast(at.x, at.y); return; }
    if (world.state.tool === 'gun') world.fire(at.x, at.y);
    else if (world.state.tool === 'harpoon') world.harpoon?.(at.x, at.y);
    else if (world.state.line) world.fish();
    else if (world.netWorthy(at.x, at.y)) { if (world.net(at.x, at.y)) playSound({type:'throw'}); }
    else if (key != null && canLoad()) {
      loadingCast ??= {key, at, start:performance.now()};
    } else world.cast(at.x, at.y);
  }

  function toolLevels() {
    const {NET_LEVEL = 3, HARPOON_LEVEL = 5} = globalThis.HushWorld;
    return {rod:1, net:NET_LEVEL, harpoon:HARPOON_LEVEL, gun:1};
  }
  // Equip a tool by number key or from the HUD. A tool not yet earned answers with its level.
  function takeTool(next) {
    if (world.state.reel) return false;
    const need = toolLevels()[next];
    if (!need) return false;
    if (world.state.level < need) { hud?.pill('lock', 'Lv ' + need, {tone:'danger', key:'tool'}); playSound({type:'notice'}); return false; }
    if (next === world.state.tool) return true;
    cancelCast();
    if (next !== 'rod' && world.state.line) world.interact('cancelLine', '');
    world.interact('setTool', next);
    playSound({type: next === 'gun' ? 'gun' : 'tool'});
    return true;
  }
  // A separate save at ?trial starts beside the yard for equipment comparisons.
  world = makeWorld(readStorage(saveKey) || (trial?{
    version:1,rev:2,curve:HushWorld.XP_CURVE,boat:{x:-157,y:105},xp:HushWorld.xpForLevel(14),credits:2400,
    gear:{cannon:3},boats:['lugger','dory','koi','gunboat','cutter','whaler'],boatId:'koi',
    tamed:{reeffry:true},friends:['reeffry'],companion:'reeffry',rodCase:['fine','glass'],worn:{rod:'glass'},
    trophies:{flintjaw:1,stormtassel:1,sailspear:2},gunMods:['gun-rammer','gun-chimney'],
    materials:{plate:50,fiber:50,scale:45,pearl:12,salvage:30}
  }:undefined));
  // The low-resolution style is gone: a preference saved for it is dropped here.
  if ('mode' in settings) writeStorage(optionKey, options);
  // Docking swings the camera in on the boat and stops the sea (the yard counts as an open panel).
  function onDock(docked) {
    resetInput();
    renderer.yard?.(docked);
    if(docked){chart.charge();playSound({type:'dock'});}
    else save();
  }

  globalThis.HushHelm?.create(() => world, () => hud);
  hud = globalThis.HushHUD.create({world: () => world, onTitle: () => { save(); openTitle(); }, onNewVoyage: newVoyage, art:assets, onAudio:changeAudio, audio, onDock, onTool:takeTool});

  const chart=HushChart({
    world:()=>world,reset:resetInput,arrived:()=>{playSound({type:"purchase"});hud.pill("flag","",{tone:"good",key:"arrival"})},
    blocked:()=>!ready||hud.isBlocking()||world.state.reel||world.state.haul||world.state.spoils,
    travel:p=>{world.travel(p);resetInput();save()}
  });
  window.addEventListener('resize', renderer.resize);
  window.addEventListener('blur', resetInput);
  window.addEventListener('pagehide', save);
  document.addEventListener('visibilitychange', () => { if (document.hidden) { resetInput(); save(); } });
  document.addEventListener('pointerdown', unlockAudio, {capture:true});
  canvas.addEventListener('contextmenu', event => event.preventDefault());
  // The wheel opens under the cursor, so the right button is often let go over one of its wedges.
  document.getElementById('hush-hud')?.addEventListener('contextmenu', event => event.preventDefault());
  // Two wheels, and the sea carries on behind them: pals on the right button, items and bait on Q. A left click while it is open closes it
  // and acts. (A second button going down while one is held does not raise pointerdown, so this listens for the mouse event.)
  canvas.addEventListener('mousedown', event => {
    if (!ready || event.button !== 0 || !(event.buttons & 2)) return;
    event.preventDefault();
    rightDown = false;
    wheelKey = false;
    if (hud.radialActive()) hud.setRadial(false);
    if (!hud.isPaused()) act(renderer.point(event.clientX, event.clientY));
  });
  canvas.addEventListener('pointerdown', event => {
    if (!ready || (event.button !== 0 && event.button !== 2) || hud.isPaused() || world.state.spoils) return;
    event.preventDefault();
    canvas.focus({preventScroll:true});
    // With a line out and nothing hooked, the right button (or Esc) takes it back in.
    if (event.button === 2 && world.state.line && !world.state.reel && world.interact('reelIn')) return;
    if (event.button === 2) {
      rightDown = true;
      hud.setRadial(true, event.clientX, event.clientY, 'pals');
    } else {
      wheelKey = false;
      if (hud.radialActive()) hud.setRadial(false);
      act(renderer.point(event.clientX, event.clientY), event.pointerId);
    }
  });
  window.addEventListener('pointermove', event => {
    pointer = {x:event.clientX, y:event.clientY};
    // With a second button down, letting go of the left one arrives here and not as a pointerup.
    if (loadingCast && event.pointerType === 'mouse' && typeof loadingCast.key === 'number' && !(event.buttons & 1)) releaseCast(loadingCast.key, pointer);
    if (rightDown || wheelKey) hud.aimRadial(event.clientX, event.clientY);
    currentPoint = event.target === canvas ? {x:event.clientX,y:event.clientY} : null;
  });
  window.addEventListener('pointerup', event => {
    if (event.button === 0) releaseCast(event.pointerId, {x:event.clientX, y:event.clientY});
    if (!rightDown || event.button !== 2) return;
    rightDown = false;
    wheelKey = false;
    hud.commitRadial(event.clientX, event.clientY);
  });
  window.addEventListener('pointercancel', resetInput);
  // Keep small trackpad deltas continuous. A typical mouse notch moves about an eighth of the range.
  canvas.addEventListener('wheel', event => {
    if (!ready || hud.isBlocking() || chart.open() || globalThis.HushIntro?.open || world.state.spoils) return;
    if (event.ctrlKey || event.metaKey || !event.deltaY) return;
    event.preventDefault();
    if (world.state.reel || world.state.haul) return;
    const unit = event.deltaMode === 1 ? 40 : event.deltaMode === 2 ? 400 : 1;
    renderer.adjustZoom(event.deltaY * unit / 800);
  }, {passive:false});

  window.addEventListener('keydown', event => {
    if (!ready || event.ctrlKey || event.metaKey || event.altKey) return;
    unlockAudio();
    // The chests are chosen first: nothing else answers while they are up.
    if(world.state.spoils) return;
    if(event.code==='KeyM'&&!event.repeat&&!hud.isPaused()){event.preventDefault();chart.show();return;}
    if (hud.keyboard(event) || hud.isPaused()) return;
    if(world.state.reel) {
      if(event.code==="Space"){event.preventDefault();if(!event.repeat)world.reel();}
      return;
    }
    // With the gun in hand the left and right arrows pick how it fires (WASD still sails).
    if(world.state.tool==='gun'&&(event.code==='ArrowLeft'||event.code==='ArrowRight')){event.preventDefault();if(!event.repeat){world.interact('gunMode',event.code==='ArrowLeft'?'prev':'next');playSound?.('notice');}return;}
    // On the iron: the space bar hauls. Every press counts; a held key does not.
    if(world.state.haul&&event.code==="Space"){event.preventDefault();if(!event.repeat){world.strike();playSound?.('reel');}return;}
    if(Object.hasOwn(direction,event.code)){event.preventDefault();held.add(event.code);}
    // Q held is the item wheel; letting go picks what the cursor was moved toward.
    if (event.code === 'KeyQ') {
      event.preventDefault();
      if (!event.repeat && !rightDown && !hud.radialActive()) {
        wheelKey = true;
        hud.setRadial(true, pointer?.x, pointer?.y, 'items');
        if (!hud.radialActive()) wheelKey = false;
      }
      return;
    }
    // 1 to 4: rod, net, harpoon, gun.
    if (Object.hasOwn(toolKeys, event.code)) {
      event.preventDefault();
      if (!event.repeat) {
        if (hud.radialActive()) { rightDown = false; wheelKey = false; hud.setRadial(false); }
        takeTool(toolKeys[event.code]);
      }
      return;
    }
    // E docks at a port. Anywhere else, or with a find under the boat, it works the winch for as long as it is held
    // (see maintainDigs in world.js). Only a fresh press docks: a hold that began as winching never turns into docking,
    // even if the find comes up while the boat lies at a mooring.
    // Someone asks for help: R takes the errand.
    if (world.state.errand && world.state.errand.stage === 'offer' && !event.repeat && event.code === 'KeyR' && !hud.isPaused?.() && !hud.isDocked?.()) { event.preventDefault(); world.interact('errand', 'take'); return; }
    // A wanderer alongside: E takes the offer, N sails on.
    if (world.state.hail && !event.repeat && (event.code === 'KeyE' || event.code === 'KeyN') && !hud.isPaused?.() && !hud.isDocked?.()) {
      event.preventDefault();
      world.interact('hail', event.code === 'KeyN' ? 'no' : undefined);
      return;
    }
    if ((event.code === 'KeyR' || (event.code === 'Escape' && !world.state.reel && /^(waiting|bite)$/.test(world.state.line?.phase || ''))) && !event.repeat && world.state.line && !hud.isPaused?.() && !hud.isDocked?.()) { event.preventDefault(); world.interact('reelIn'); return; }
    if (event.code === 'KeyT' && !event.repeat && !hud.isPaused?.() && !hud.isDocked?.()) { event.preventDefault(); world.interact('use', 'kit'); return; }
    if (event.code === 'KeyE') {
      event.preventDefault();
      if (!event.repeat && !winching && !world.state.digging && hud.canDock()) { hud.dock(); return; }
      winching = true;
    }
    // Shift, held: the Lamplighter paddles hard for as long as his breath lasts (the yellow bar under the hull bar).
    if ((event.code === 'ShiftLeft' || event.code === 'ShiftRight') && !event.repeat && !hud.isBlocking()) { if (world.sprint) world.sprint(true); else if (world.dash) world.dash(); else world.interact?.('dash'); }
    // F2 switches between the two looks, to compare them.
    if (event.code === 'F2') { event.preventDefault(); if (!event.repeat) hud.toast?.(({ old: 'First look', glade: 'Glade look', fine: 'Painted, fine brush' })[globalThis.HushLook?.()] || ''); return; }
    // X calls the next pal to the boat: every befriended animal and tamed boss in turn, then no one.
    if (event.code === 'KeyX' && !event.repeat && !hud.isBlocking()) {
      const s = world.state, pals = [...(s.friends || []), ...(s.pets || []).map(pet => 'pet:' + pet.id)];
      if (pals.length) {
        event.preventDefault();
        const at = pals.indexOf(s.companion), next = at + 1 < pals.length ? pals[at + 1] : (at < 0 ? pals[0] : '');
        world.interact('companion', next);
        if (!next) hud.toast?.('No pal');
      }
    }
    // C tells the companion what to do next: follow, hunt, guard, stay.
    if (event.code === 'KeyC' && !event.repeat && !hud.isBlocking() && world.state.companion) { event.preventDefault(); world.interact('order'); }
    if (event.code === 'KeyF' && [canvas, document.body].includes(document.activeElement)) {
      event.preventDefault();
      const {x, y, angle} = world.state.boat;
      const at = currentPoint ? renderer.point(currentPoint.x, currentPoint.y) : {x: x + Math.cos(angle) * 220, y: y + Math.sin(angle) * 220};
      world.fire(at.x, at.y);
      return;
    }
    // Space is the left mouse button: whatever is in hand, at the cursor. With no cursor over the sea it acts ahead of the bow.
    if (event.code !== 'Space' || event.repeat || ![canvas, document.body].includes(document.activeElement)) return;
    event.preventDefault();
    if (hud.radialActive()) { rightDown = false; wheelKey = false; hud.setRadial(false); }
    const {x, y, angle} = world.state.boat;
    act(currentPoint ? renderer.point(currentPoint.x, currentPoint.y) : {x: x + Math.cos(angle) * 145, y: y + Math.sin(angle) * 145}, 'Space');
  });
  window.addEventListener('keyup', event => {
    if (event.code === 'Space') releaseCast('Space', currentPoint);
    held.delete(event.code);
    if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') world.sprint?.(false);
    if (event.code === 'KeyE') winching = false;
    if (event.code === 'KeyQ' && wheelKey) {
      wheelKey = false;
      if (pointer) hud.commitRadial(pointer.x, pointer.y); else hud.setRadial(false);
    }
  });

  // Where the boat is on the screen, for the bubble over it. The renderer only answers the other way round (a screen
  // point to a place on the sea), so the answer is found by stepping toward the boat a few times a second.
  let boatAt = null;
  let boatAtIn = 0;
  function placeBubble(dt) {
    boatAtIn -= dt;
    if (boatAtIn > 0 || !hud.anchor) return;
    boatAtIn = .2;
    try {
      const wide = window.innerWidth || 1280, tall = window.innerHeight || 720, boat = world.state.boat;
      let x = boatAt?.x ?? wide / 2, y = boatAt?.y ?? tall / 2;
      for (let pass = 0; pass < 3; pass++) {
        const here = renderer.point(x, y), right = renderer.point(x + 24, y), down = renderer.point(x, y + 24);
        const ax = (right.x - here.x) / 24, ay = (right.y - here.y) / 24, bx = (down.x - here.x) / 24, by = (down.y - here.y) / 24;
        const det = ax * by - bx * ay, dx = boat.x - here.x, dy = boat.y - here.y;
        if (!Number.isFinite(det) || Math.abs(det) < 1e-9) break;
        x += (dx * by - bx * dy) / det;
        y += (ax * dy - dx * ay) / det;
        if (!Number.isFinite(x) || !Number.isFinite(y)) { x = wide / 2; y = tall / 2; break; }
      }
      const found = renderer.point(x, y);
      boatAt = Math.hypot(found.x - boat.x, found.y - boat.y) < 40 && x > 0 && x < wide && y > 0 && y < tall ? {x, y} : null;
    } catch { boatAt = null; }
    hud.anchor(boatAt?.x, boatAt?.y);
  }

  // ---- the opening screen -----------------------------------------------------------------------------------
  function applyOptions() {
    water.style.filter = Number(options.brightness) === 1 ? '' : 'brightness(' + Number(options.brightness) + ')';
    if (options.look !== 'fine') globalThis.HushLook?.(options.look);
    if (musicGain) musicGain.gain.value = Number(options.music);
    if (audioGain) audioGain.gain.value = loudness();
  }
  function setOption(name, value) {
    options[name] = name === 'look' ? value : Number(value);
    if (name === 'volume') { audio = options.volume > 0; options.audio = audio; if (audio) unlockAudio(); }
    writeStorage(optionKey, options);
    if (name === 'look') globalThis.HushLook?.(options.look);
    applyOptions();
  }
  const summary = n => {
    const data = readStorage(slotKey(n));
    if (!data) return null;
    return {level: HushWorld.levelFor?.(data.xp || 0) ?? 1, crowns: Math.round(data.credits || 0), lamps: data.lamps || 0};
  };
  function enter(how) {
    title.close();
    renderer.title?.(false);
    demo = null;
    resetInput();
    if (how === 'new') { save(); globalThis.HushIntro?.show(); }
  }
  function play(n) {
    const fresh = !readStorage(slotKey(n));
    if (n === slot) return enter(fresh ? 'new' : '');
    // Another voyage: note which, and load the page again on it.
    try { localStorage.setItem('hushwater-slot', String(n)); sessionStorage.setItem('hushwater-enter', fresh ? 'new' : 'go'); } catch { return; }
    slot = 0;
    location.reload();
  }
  function erase(n) {
    try { localStorage.removeItem(slotKey(n)); } catch { return; }
    if (n === slot) world = makeWorld();
  }
  function openTitle() {
    title ??= HushTitle.create({
      slots: () => [1, 2, 3].map(summary), current: () => slot, options: () => options,
      onOption: setOption, onPlay: play, onErase: erase, onExit: () => { save(); window.close(); },
    });
    // The boat behind the menu is its own, so nothing done while it drifts is kept.
    const mine = readStorage(saveKey);
    demo = globalThis.HushWorld.create({seed: 20261226, save: {version:1, rev:2, curve: HushWorld.XP_CURVE, boat:{x:-760, y:330}, look: mine?.look, worn: mine?.worn}, emit: () => {}, touchesIsland: renderer.touchesIsland});
    renderer.title?.(true);
    title.open();
  }
  function drift(dt) {
    const s = demo.state, boat = s.boat, steps = Math.max(1, Math.ceil(dt / .054));
    demoTime += dt;
    for (let step = 0; step < steps; step++) {
      const heading = Math.sin(demoTime * .045) * .35;
      boat.angle = heading;
      boat.vx = Math.cos(heading) * 34;
      boat.vy = Math.sin(heading) * 34;
      boat.hull = boat.maxHull;
      demo.update(dt / steps);
    }
    music?.set?.({danger:0, fight:false, boss:'', speed:.12, sinking:false});
    renderer.hover(null);
    renderer.draw(demo, dt);
  }

  let previousTime, cruised = 0, stressIn = 0;
  // A muffled double knock low in the hull. It fades into the water when the boat is safe.
  function hullSound(s,dt) {
    const hp=s.boat.hull/Math.max(1,s.boat.maxHull);
    if(!audio || audioContext?.state!=="running" || hp>=.32 || hp<=0 || s.sinking || s.wrecked || hud.isPaused() || s.spoils || document.hidden) {
      stressIn=0;return;
    }
    stressIn-=dt;
    if(stressIn>0)return;
    stressIn=1.1+hp*5;
    for(const delay of [0,.19]){
      const src=audioContext.createOscillator(),amp=audioContext.createGain(),t=audioContext.currentTime+delay;
      src.frequency.setValueAtTime(delay?90:105,t);
      src.frequency.exponentialRampToValueAtTime(39,t+.18);
      amp.gain.setValueAtTime(.0001,t);
      amp.gain.exponentialRampToValueAtTime((delay?.08:.14)*(1-hp*2),t+.022);
      amp.gain.exponentialRampToValueAtTime(.0001,t+.28);
      src.connect(amp).connect(audioGain);src.start(t);src.stop(t+.3);
    }
  }
  let autosave = 0, chestsUp = false;
  function frame(at) {
    if (options.fps && previousTime !== undefined && at - previousTime < 1000 / options.fps - 1.5) { requestAnimationFrame(frame); return; }
    if (loadingCast) {
      if (canLoad()) globalThis.__charge = castPower();
      else cancelCast();
    }
    const dt = previousTime === undefined ? 0 : Math.max(0, Math.min(.15, (at - previousTime) / 1000));
    previousTime = at;
    if (title?.up && demo) { drift(dt); requestAnimationFrame(frame); return; }
    // The opening has its own opaque surface and clock. Resume the sea at the start of its fade.
    if (chart.open() || globalThis.HushIntro?.open) { requestAnimationFrame(frame); return; }
    if (Boolean(world.state.spoils) !== chestsUp) { chestsUp = !chestsUp; if (chestsUp) { resetInput(); rightDown = false; wheelKey = false; hud.setRadial(false); } }
    chart.update();
    if (!hud.isPaused()) {
      let x = 0;
      let y = 0;
      for (const key of held) { x += direction[key][0]; y += direction[key][1]; }
      const axes = {x:Math.sign(x), y:Math.sign(y), dig:winching && !world.state.reel};
      const steps = Math.max(1, Math.ceil(dt / .054));
      // hit-stop: a perfect stroke all but halts the sea for a few frames
      const held_ = performance.now() < (globalThis.__hitStop || 0) ? .12 : 1;
      for (let step = 0; step < steps; step++) world.update(dt * held_ / steps, axes);
    }
    renderer.hover(currentPoint && !hud.isBlocking() ? renderer.point(currentPoint.x, currentPoint.y) : null);
    if (music?.set) {
      const foe = world.state.boss && world.state.creatures.find(item => item.id === world.state.boss.id), left = foe ? foe.hp / Math.max(1, foe.maxHp || foe.hp) : 1;
      { const rd = world.state.radiant, bt = world.state.boat; music.radiant?.(rd ? Math.max(.15, 1 - Math.hypot(rd.x - bt.x, rd.y - bt.y) / 700) : 0); }
    music.set({danger: world.state.dread || 0, fight: Boolean(world.state.boss?.active), boss: world.state.boss?.species || '',
        phase: foe?.stagePhase || (left < .34 ? 3 : left < .67 ? 2 : 1), spoils: Boolean(world.state.spoils),
        speed: Math.min(1, Math.hypot(world.state.boat.vx, world.state.boat.vy) / 220), sinking: Boolean(world.state.sinking)});
    } else {
      music?.hush?.(world.state.boss?.active || world.state.sinking ? 1 : world.state.shots.some(shot => shot.enemy) ? .7 : 0);
    }
    hullSound(world.state,dt);
    strain(hud.isPaused() ? 0 : world.state.reel?.tension);
    renderer.draw(world, motionSetting.matches ? dt * .65 : dt);
    placeBubble(dt);
    hud.update(dt);
    globalThis.HushRadar?.update(world, hud, dt, chart.waypoint());
    globalThis.HushPlay?.update(world, hud); globalThis.HushYard?.update(renderer);
    globalThis.HushStage?.update(world, hud, dt);
    // After a few quiet seconds under way the corner furniture steps back; anything that needs it brings it forward.
    const s_ = world.state, under = Math.hypot(s_.boat.vx, s_.boat.vy) > 45 && !s_.foe && !s_.reel && !s_.haul && !s_.boss && s_.boat.hull > s_.boat.maxHull * .5;
    cruised = under ? cruised + dt : 0;
    document.body.classList.toggle('cruising', cruised > 4);
    autosave += dt;
    if (saveRequested || autosave > 5) { save(); autosave = 0; }
    requestAnimationFrame(frame);
  }

  renderer.ready.then(() => {
    loading.hidden = true;
    renderer.resize();
    renderer.draw(world, 0);
    hud.update(0);
    ready = true;
    document.documentElement.dataset.ready = 'true';
    applyOptions();
    if (entering === 'new') globalThis.HushIntro?.show();
    else if (!entering && !trial && (!query.has('verify') || query.has('title'))) openTitle();
    requestAnimationFrame(frame);
  }).catch(error => {
    loading.textContent = 'The voyage could not start. Reload this file in a desktop browser.';
    console.error(error);
  });

  if (new URLSearchParams(location.search).has('verify')) {
    Object.defineProperty(globalThis, '__hushwater', {value:{get world() { return world; }, renderer, hud}});
  }
})();
