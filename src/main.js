// PROTOTYPE - NOT FOR PRODUCTION
// Question: Can a luminous world and unreachable creatures make quiet fishing enticing?
// Date: 2026-12-07

(() => {
  'use strict';
  const canvas = document.getElementById('sea-scene');
  const water = document.getElementById('sea-surface');
  const loading = document.getElementById('voyage-loading');
  const saveKey = 'hushwater-v1-progress';
  const optionKey = 'hushwater-v1-options';
  const direction = {
    KeyW:[0,-1], ArrowUp:[0,-1], KeyA:[-1,0], ArrowLeft:[-1,0],
    KeyS:[0,1], ArrowDown:[0,1], KeyD:[1,0], ArrowRight:[1,0],
  };
  const held = new Set();
  const assets = globalThis.HushAssets;
  const settings = readStorage(optionKey) || {};
  let mode = settings.mode === 'flat' ? 'flat' : 'pastel';
  let audio = settings.audio !== false;
  let ready = false;
  let saveRequested = false;
  let rightDown = false;
  let currentPoint = null;
  let audioContext;
  let audioGain;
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
    if (world) writeStorage(saveKey, world.serialize());
    saveRequested = false;
  }

  function changeMode(nextMode) {
    mode = nextMode === 'flat' ? 'flat' : 'pastel';
    renderer.style(mode);
    writeStorage(optionKey, {mode, audio});
  }

  function changeAudio(enabled) {
    audio = enabled;
    writeStorage(optionKey, {mode, audio});
    if (audio) unlockAudio();
    if (audioGain) audioGain.gain.setTargetAtTime(audio ? .42 : 0, audioContext.currentTime, .18);
  }

  function unlockAudio() {
    if (!audio || !window.AudioContext) return;
    if (!audioContext) {
      audioContext = new AudioContext();
      audioGain = audioContext.createGain();
      audioGain.gain.value = .42;
      audioGain.connect(audioContext.destination);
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
    }
    if (audioContext.state === 'suspended') void audioContext.resume().catch(() => {});
  }

  function playSound(event) {
    if (!audio || !audioContext || audioContext.state !== 'running') return;
    const palettes = {
      cast:[[305,125,.17,.13]], bite:[[980,540,.12,.26],[620,350,.16,.13]],
      catch:[[440,402,.31,.18],[659,632,.38,.12]], escape:[[293,102,.23,.09]],
      damage:[[102,53,.47,.24]], purchase:[[393,360,.21,.13],[587,563,.27,.095]],
      tame:[[392,370,.31,.11],[523,496,.42,.09]], harpoon:[[148,73,.25,.17]],
      wreck:[[92,41,.62,.23],[61,30,1.5,.22]],
      fire:[[210,52,.24,.30]], volley:[[150,48,.28,.16]], splash:[[130,74,.18,.07]], hit:[[260,84,.2,.2]],
      sunk:[[170,48,.6,.24],[92,40,.8,.18]], boss:[[70,37,1.5,.30],[52,29,2.0,.26],[104,98,2.2,.07]],
      omen:[[82,73,1.8,.13],[55,52,2.2,.11]], slain:[[62,30,2.0,.28],[392,196,1.3,.10]], adrift:[[330,392,.6,.09],[440,494,.8,.07]],
    };
    const notes = palettes[event.type];
    if (!notes) return;
    for (const [i, [start, end, duration, volume]] of notes.entries()) {
      const at = audioContext.currentTime + i * .09;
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

  function onEvent(event) {
    renderer.event(event);
    hud?.event(event);
    playSound(event);
    if (!['notice', 'bite', 'dock', 'fire', 'volley', 'splash', 'hit', 'omen'].includes(event.type)) saveRequested = true;
  }

  function makeWorld(saved) {
    return globalThis.HushWorld.create({seed: saved?.seed ?? crypto.getRandomValues(new Uint32Array(1))[0],
      save: saved, emit: onEvent, touchesIsland:renderer.touchesIsland});
  }

  function newVoyage() {
    world = makeWorld();
    held.clear();
    currentPoint = null;
    renderer.hover(null);
    save();
  }

  let fired = false;
  function resetInput() {
    held.clear();
    rightDown = false;
    if (hud?.radialActive()) hud.setRadial(false);
  }

  world = makeWorld(readStorage(saveKey));
  renderer.style(mode);
  hud = globalThis.HushHUD.create({world: () => world, onStyle: changeMode, onNewVoyage: newVoyage,
    style:mode, art:assets, onAudio:changeAudio, audio});

  window.addEventListener('resize', renderer.resize);
  window.addEventListener('blur', resetInput);
  window.addEventListener('pagehide', save);
  document.addEventListener('visibilitychange', () => { if (document.hidden) { resetInput(); save(); } });
  document.addEventListener('pointerdown', unlockAudio, {capture:true});
  canvas.addEventListener('contextmenu', event => event.preventDefault());
  // The ship's gun: with the right button held, a left click fires at the cursor. (A second button going down while one is
  // already held does not raise pointerdown, so this listens for the mouse event.)
  canvas.addEventListener('mousedown', event => {
    if (!ready || event.button !== 0 || !(event.buttons & 2)) return;
    event.preventDefault();
    if (hud.radialActive()) hud.setRadial(false);
    if (hud.isBlocking()) return;
    fired = true;
    const at = renderer.point(event.clientX, event.clientY);
    world.fire(at.x, at.y);
  });
  canvas.addEventListener('pointerdown', event => {
    if (!ready || (event.button !== 0 && event.button !== 2) || hud.isBlocking()) return;
    event.preventDefault();
    canvas.focus({preventScroll:true});
    if (event.button === 2) {
      rightDown = true;
      // In a fight the right button only aims the gun: the tackle wheel would stop the clock.
      const state = world.state;
      fired = Boolean(state.boss?.active) || state.shots.some(shot => shot.enemy) || state.creatures.some(item => item.alert && item.visible);
      if (!fired) hud.setRadial(true, event.clientX, event.clientY);
    } else if (rightDown) return;
    else if (world.state.line) world.fish();
    else {
      const at = renderer.point(event.clientX, event.clientY);
      world.cast(at.x, at.y);
    }
  });
  window.addEventListener('pointermove', event => {
    if (rightDown) hud.aimRadial(event.clientX, event.clientY);
    currentPoint = event.target === canvas ? {x:event.clientX,y:event.clientY} : null;
  });
  window.addEventListener('pointerup', event => {
    if (!rightDown || event.button !== 2) return;
    rightDown = false;
    if (fired) { if (hud.radialActive()) hud.setRadial(false); }
    else hud.commitRadial(event.clientX, event.clientY);
  });
  window.addEventListener('pointercancel', resetInput);
  canvas.addEventListener('wheel', event => {
    if (!ready || hud.isBlocking() || !world.state.line) return;
    event.preventDefault();
    world.adjustLine(event.deltaY);
  }, {passive:false});

  window.addEventListener('keydown', event => {
    if (!ready || event.ctrlKey || event.metaKey || event.altKey) return;
    unlockAudio();
    if (hud.keyboard(event) || hud.isBlocking()) return;
    if (Object.hasOwn(direction, event.code)) {
      event.preventDefault();
      held.add(event.code);
    }
    if (event.code === 'KeyF' && [canvas, document.body].includes(document.activeElement)) {
      event.preventDefault();
      const {x, y, angle} = world.state.boat;
      const at = currentPoint ? renderer.point(currentPoint.x, currentPoint.y) : {x: x + Math.cos(angle) * 220, y: y + Math.sin(angle) * 220};
      world.fire(at.x, at.y);
      return;
    }
    if (event.code !== 'Space' || event.repeat || ![canvas, document.body].includes(document.activeElement)) return;
    event.preventDefault();
    if (world.state.line) world.fish();
    else {
      const {x, y, angle} = world.state.boat;
      world.cast(x + Math.cos(angle) * 145, y + Math.sin(angle) * 145);
    }
  });
  window.addEventListener('keyup', event => { held.delete(event.code); });

  let previousTime;
  let autosave = 0;
  function frame(at) {
    const dt = previousTime === undefined ? 0 : Math.max(0, Math.min(.15, (at - previousTime) / 1000));
    previousTime = at;
    if (!hud.isBlocking()) {
      let x = 0;
      let y = 0;
      for (const key of held) { x += direction[key][0]; y += direction[key][1]; }
      const axes = {x:Math.sign(x), y:Math.sign(y)};
      const steps = Math.max(1, Math.ceil(dt / .054));
      for (let step = 0; step < steps; step++) world.update(dt / steps, axes);
    }
    renderer.hover(currentPoint && !hud.isBlocking() ? renderer.point(currentPoint.x, currentPoint.y) : null);
    renderer.draw(world, motionSetting.matches ? dt * .65 : dt);
    hud.update(dt);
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
    requestAnimationFrame(frame);
  }).catch(error => {
    loading.textContent = 'The voyage could not start. Reload this file in a desktop browser.';
    console.error(error);
  });

  if (new URLSearchParams(location.search).has('verify')) {
    Object.defineProperty(globalThis, '__hushwater', {value:{get world() { return world; }, renderer, hud}});
  }
})();
