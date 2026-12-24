// PROTOTYPE - NOT FOR PRODUCTION
// The playlist. Nothing is recorded: each piece is a key, a tempo, four chords and a way of playing them, and the
// notes are chosen as it goes, so no two passes are the same. Slow soft piano, a music box, a warm pad, long gaps.
(() => {
  'use strict';
  // Chords are scale degrees in the piece's mode; melody notes are drawn from the same scale.
  const modes = { major: [0, 2, 4, 5, 7, 9, 11], lydian: [0, 2, 4, 6, 7, 9, 11], dorian: [0, 2, 3, 5, 7, 9, 10], minor: [0, 2, 3, 5, 7, 8, 10], penta: [0, 2, 4, 7, 9] };
  const pieces = [
    { name: 'Mooring', root: 53, mode: 'major', beat: 1.5, chords: [0, 3, 5, 4], lead: 'piano', fill: .16 },
    { name: 'Glass Morning', root: 50, mode: 'lydian', beat: 1.8, chords: [0, 1, 0, 4], lead: 'piano', fill: .12 },
    { name: 'Lantern Song', root: 48, mode: 'major', beat: 1.15, chords: [0, 4, 5, 3], lead: 'box', fill: .2, waltz: true },
    { name: 'Kelp Light', root: 52, mode: 'dorian', beat: 1.7, chords: [0, 3, 0, 6], lead: 'piano', fill: .14 },
    { name: 'Far Shoals', root: 55, mode: 'penta', beat: 1.4, chords: [0, 2, 3, 1], lead: 'flute', fill: .16 },
    { name: 'Below', root: 45, mode: 'minor', beat: 2.0, chords: [0, 5, 3, 4], lead: 'piano', fill: .1 },
  ];
  const hz = note => 440 * Math.pow(2, (note - 69) / 12);

  function create(ctx, out) {
    const bus = ctx.createGain();
    bus.gain.value = .36;
    // A long soft echo stands in for a room.
    const delay = ctx.createDelay(1.5), feedback = ctx.createGain(), damp = ctx.createBiquadFilter();
    delay.delayTime.value = .46;
    feedback.gain.value = .38;
    damp.type = 'lowpass';
    damp.frequency.value = 1700;
    bus.connect(out);
    bus.connect(delay);
    delay.connect(damp).connect(feedback).connect(delay);
    damp.connect(out);

    function tone(type, freq, at, attack, hold, release, volume, detune = 0) {
      const osc = ctx.createOscillator(), amp = ctx.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      osc.detune.value = detune;
      amp.gain.setValueAtTime(.0001, at);
      amp.gain.exponentialRampToValueAtTime(volume, at + attack);
      amp.gain.setValueAtTime(volume, at + attack + hold);
      amp.gain.exponentialRampToValueAtTime(.0001, at + attack + hold + release);
      osc.connect(amp).connect(bus);
      osc.start(at);
      osc.stop(at + attack + hold + release + .05);
    }
    const voices = {
      piano(note, at, v) { tone('triangle', hz(note), at, .03, 0, 4.2, v * .22); tone('sine', hz(note) * 2, at, .008, 0, 1.1, v * .09); tone('sine', hz(note) * 3.01, at, .006, 0, .5, v * .03); },
      box(note, at, v) { tone('sine', hz(note + 12), at, .004, 0, 1.5, v * .24); tone('sine', hz(note + 12) * 4, at, .003, 0, .3, v * .05); },
      flute(note, at, v) { tone('sine', hz(note + 12), at, .12, .3, .6, v * .16); tone('triangle', hz(note + 12), at, .14, .3, .5, v * .05, 6); },
      pad(note, at, v, len) { tone('sine', hz(note), at, len * .45, len * .3, len * .7, v * .075, -6); tone('sine', hz(note), at, len * .45, len * .3, len * .7, v * .075, 6); tone('triangle', hz(note + 12), at, len * .5, len * .2, len * .6, v * .018); },
      bass(note, at, v, len) { tone('sine', hz(note), at, .05, len * .5, len * .5, v * .24); },
    };

    let index = Math.floor(Math.random() * pieces.length), bar = 0, nextBar = 0, barsLeft = 0, last = 4, timer = null, quiet = 1;
    function scheduleBar(at) {
      const piece = pieces[index], scale = modes[piece.mode], n = scale.length;
      const degree = d => piece.root + scale[((d % n) + n) % n] + 12 * Math.floor(d / n);
      const beats = piece.waltz ? 3 : 4, len = beats * piece.beat, chord = piece.chords[bar % 4];
      const soft = quiet * (bar < 2 ? .5 + bar * .25 : barsLeft < 2 ? .5 : 1);
      for (const k of [0, 2, 4]) voices.pad(degree(chord + k), at, soft, len);
      voices.bass(degree(chord) - 12, at, soft, len);
      if (piece.waltz) for (const b of [1, 2]) voices.piano(degree(chord + 2 + b), at + b * piece.beat, soft * .35);
      // The tune: mostly steps, sometimes a leap to a chord note, often nothing at all.
      for (let b = 0; b < beats * 2; b++) {
        const strong = b % 2 === 0;
        if (Math.random() > piece.fill * (strong ? 1.3 : .6)) continue;
        last = Math.random() < .3 ? chord + [0, 2, 4, 7][Math.floor(Math.random() * 4)] + (Math.random() < .5 ? 0 : n > 5 ? 0 : 0) : last + [-2, -1, -1, 1, 1, 2][Math.floor(Math.random() * 6)];
        last = Math.max(chord - 1, Math.min(chord + 9, last));
        voices[piece.lead](degree(last) + 12, at + b * piece.beat / 2 + Math.random() * .02, soft * (strong ? 1 : .7));
      }
      bar++;
      barsLeft--;
      return len;
    }
    function tick() {
      if (ctx.state !== 'running') return;
      while (nextBar < ctx.currentTime + .6) {
        if (barsLeft <= 0) {
          // Between pieces: a long breath of nothing but water.
          index = (index + 1 + Math.floor(Math.random() * (pieces.length - 1))) % pieces.length;
          bar = 0;
          barsLeft = 20 + Math.floor(Math.random() * 12);
          nextBar = Math.max(nextBar, ctx.currentTime) + (nextBar ? 9 + Math.random() * 8 : 1.5);
        }
        nextBar += scheduleBar(nextBar);
      }
    }
    // ---- the sea, and what lives under it ----
    let sea = null, mood = { danger: 0, fight: 0, speed: 0 }, beatAt = 0, pulse = 0, creakAt = 0;
    function build() {
      const noise = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate), data = noise.getChannelData(0);
      let brown = 0;
      for (let i = 0; i < data.length; i++) { brown = (brown + (Math.random() * 2 - 1) * .04) / 1.02; data[i] = brown * 3.2 + (Math.random() * 2 - 1) * .12; }
      const source = (rate) => { const n = ctx.createBufferSource(); n.buffer = noise; n.loop = true; n.playbackRate.value = rate; n.start(); return n; };
      // Water lapping at the hull, always; the rush along the planks as she gathers way.
      const lapFilter = ctx.createBiquadFilter(), lap = ctx.createGain(), rushFilter = ctx.createBiquadFilter(), rush = ctx.createGain();
      lapFilter.type = 'lowpass'; lapFilter.frequency.value = 520; lap.gain.value = .05;
      rushFilter.type = 'bandpass'; rushFilter.frequency.value = 1400; rushFilter.Q.value = .5; rush.gain.value = 0;
      source(1).connect(lapFilter).connect(lap).connect(out);
      source(1.37).connect(rushFilter).connect(rush).connect(out);
      const swell = ctx.createOscillator(), swellDepth = ctx.createGain();
      swell.frequency.value = .13; swellDepth.gain.value = .03;
      swell.connect(swellDepth).connect(lap.gain); swell.start();
      // Dread: two low reeds a fraction apart so they beat against each other, and a thin cold pair far above.
      const drone = ctx.createGain(), droneFilter = ctx.createBiquadFilter(), high = ctx.createGain();
      drone.gain.value = 0; high.gain.value = 0; droneFilter.type = 'lowpass'; droneFilter.frequency.value = 160;
      for (const f of [36.7, 37.5, 55.2]) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.connect(droneFilter); o.start(); }
      droneFilter.connect(drone).connect(out);
      for (const f of [932, 988, 1397]) { const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f; o.connect(high); o.start(); }
      const shiver = ctx.createOscillator(), shiverDepth = ctx.createGain();
      shiver.frequency.value = 5.3; shiverDepth.gain.value = 0;
      shiver.connect(shiverDepth).connect(high.gain); shiver.start();
      high.connect(delay); high.connect(out);
      sea = { lap, rush, rushFilter, drone, droneFilter, high, shiverDepth };
    }
    function hit(freq, to, at, len, volume, type = 'sine') {
      const o = ctx.createOscillator(), a = ctx.createGain();
      o.type = type; o.frequency.setValueAtTime(freq, at); o.frequency.exponentialRampToValueAtTime(to, at + len);
      a.gain.setValueAtTime(volume, at); a.gain.exponentialRampToValueAtTime(.0001, at + len);
      o.connect(a).connect(out); o.start(at); o.stop(at + len + .02);
    }
    function threat() {
      if (!sea || ctx.state !== 'running') return;
      const now = ctx.currentTime, d = mood.danger, f = mood.fight;
      sea.lap.gain.setTargetAtTime(.045 + d * .05, now, .5);
      sea.rush.gain.setTargetAtTime(mood.speed * mood.speed * .075, now, .25);
      sea.rushFilter.frequency.setTargetAtTime(900 + mood.speed * 1500, now, .3);
      sea.drone.gain.setTargetAtTime(d * d * .30 + f * .08, now, .7);
      sea.droneFilter.frequency.setTargetAtTime(120 + d * 160 + f * 260, now, .7);
      sea.high.gain.setTargetAtTime(d * d * .012, now, 1);
      sea.shiverDepth.gain.setTargetAtTime(d * d * .008, now, 1);
      // A hull timber complains now and then under way.
      if (mood.speed > .25 && now > creakAt) { creakAt = now + 5 + Math.random() * 9; hit(190 + Math.random() * 60, 120, now, .22, .012, 'sawtooth'); }
      // A slow heart while it is only watching; war drums once it comes for you.
      while (beatAt < now + .3) {
        if (beatAt < now - 1) beatAt = now;
        if (f > .5) {
          const step = pulse++ % 8;
          hit(step % 4 === 0 ? 92 : 70, 38, beatAt, .26, step % 4 === 0 ? .34 : step % 2 ? .12 : .2);
          if (step === 0 || step === 5) for (const n of [38, 44, 49]) tone('sawtooth', hz(n), beatAt, .03, .12, .5, .05);
          if (step === 6) hit(1800, 600, beatAt, .09, .03, 'square');
          beatAt += .27;
        } else if (d > .22) {
          hit(58, 34, beatAt, .32, .1 + d * .22);
          hit(52, 32, beatAt + .19, .28, .06 + d * .14);
          beatAt += 1.7 - d * .9;
        } else beatAt = now + .4;
      }
    }
    return {
      start() { if (!timer) { timer = setInterval(() => { tick(); threat(); }, 120); build(); } },
      // danger 0..1 (something near), fight (it has come up), speed 0..1 (way on the boat).
      set({ danger = 0, fight = false, speed = 0, sinking = false } = {}) {
        mood = { danger: Math.max(0, Math.min(1, sinking ? Math.max(danger, .7) : danger)), fight: fight ? 1 : 0, speed: Math.max(0, Math.min(1, speed)) };
        quiet = 1 - Math.min(1, mood.danger * 1.6 + mood.fight) * .96;
      },
      // In a fight or over a sleeper the music drops away and leaves the sea.
      hush(amount) { quiet = 1 - Math.max(0, Math.min(1, amount)) * .85; },
      now: () => pieces[index].name,
    };
  }

  globalThis.HushMusic = { create };
})();
