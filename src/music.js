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
    // The radiant one is heard before it is found: a slow fall of glass bells, louder as the boat draws near.
    let glint = 0, glintStep = 0;
    const GLINT = [1568, 1760, 2093, 2349, 2637, 3136, 2637, 2093];
    function shimmer() {
      if (glint <= .02 || ctx.state !== 'running') return;
      if (++glintStep % 3) return;
      const n = GLINT[(glintStep / 3 | 0) % GLINT.length], at = ctx.currentTime + .05;
      tone('sine', n, at, .01, .04, 1.4, .05 + glint * .09);
      tone('triangle', n * 2, at + .03, .01, .02, .7, .015 + glint * .03, 6);
    }
    function tick() {
      shimmer();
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
    let sea = null, mood = { danger: 0, fight: 0, speed: 0, boss: '', phase: 1 }, beatAt = 0, pulse = 0, creakAt = 0, hadSpoils = false;
    // Every great one is fought to its own music: a pace, a drum figure (X big drum, x small, k rim), a scale and a low riff.
    const THEMES = {
      _: { step: .27, drums: 'X.x.X.xkX.x.Xxxk', root: 38, scale: [0, 3, 5, 7, 10], riff: [0, 0, 2, 0, 3, 2, 0, -1], voice: 'sawtooth' },
      hundredth: { step: .36, drums: 'X...x..kX...X.x.', root: 31, scale: [0, 2, 3, 7, 8], riff: [0, -1, 0, 0, 2, 0, -1, 0], voice: 'square' },
      keptone: { step: .21, drums: 'X.kkx.k.X.kkxxk.', root: 40, scale: [0, 1, 5, 7, 8], riff: [0, 4, 3, 2, 0, 1, 2, 4], voice: 'triangle' },
      custodian: { step: .25, drums: 'XkxkXkxkXkxkXxxk', root: 36, scale: [0, 2, 3, 6, 7], riff: [0, 0, 0, 3, 0, 0, 4, 3], voice: 'square' },
      hydra: { step: .24, drums: 'X.xX.xX.x.X.xXxk', root: 35, scale: [0, 1, 4, 5, 7, 8], riff: [0, 2, 1, 3, 2, 4, 3, 5], voice: 'sawtooth' },
      gravecrab: { step: .23, drums: 'X.kxX.kxXxk.X.kk', root: 38, scale: [0, 3, 5, 6, 7, 10], riff: [0, 2, 0, 3, 0, 2, 4, 3], voice: 'sawtooth' },
      hearthback: { step: .33, drums: 'X..xX...X..xX.k.', root: 33, scale: [0, 2, 4, 7, 9], riff: [0, 2, 3, 2, 0, 2, 4, 2], voice: 'triangle' },
      spiralking: { step: .26, drums: 'X.x.k.X.x.k.X.xk', root: 37, scale: [0, 2, 4, 6, 8, 10], riff: [0, 1, 2, 3, 4, 3, 2, 1], voice: 'sine' },
      knotmother: { step: .28, drums: 'X.xxX..kX.xxXk.k', root: 34, scale: [0, 1, 3, 6, 7], riff: [0, 0, 1, 0, 3, 1, 0, -1], voice: 'sawtooth' },
      lilyking: { step: .22, drums: 'X.k.x.k.X.kkx.k.', root: 43, scale: [0, 2, 4, 7, 9], riff: [0, 2, 4, 2, 3, 4, 2, 0], voice: 'triangle' },
      palewalker: { step: .31, drums: 'X...k...x...k.X.', root: 39, scale: [0, 2, 3, 7, 10], riff: [0, 3, 0, 3, 2, 3, 0, -1], voice: 'sine' },
      frostwing: { step: .2, drums: 'X.kkX.kkx.kkXkkk', root: 42, scale: [0, 2, 3, 7, 8], riff: [0, 4, 2, 4, 3, 4, 0, 2], voice: 'triangle' },
      // The Fathomless: very slow and very low, a chromatic crawl with long gaps between the drums.
      abyssworm: { step: .38, drums: 'X.......x...X..x', root: 29, scale: [0, 1, 3, 4, 6, 7], riff: [0, 1, 0, 2, 1, 3, 2, 0], voice: 'sawtooth' },
      // Kun: a broad major swell, the drum like a slow heart, the riff rising and falling as a back does.
      kunwhale: { step: .37, drums: 'X...x...X...x.x.', root: 31, scale: [0, 2, 4, 7, 9], riff: [0, 1, 2, 3, 4, 3, 2, 1], voice: 'sine' },
      // The Hungering Face: bronze and blunt, one note hammered, a tritone in the scale.
      taotiemaw: { step: .26, drums: 'XxXkXxXkXxXkXXxk', root: 34, scale: [0, 1, 4, 6, 7, 10], riff: [0, 0, 0, 3, 0, 0, 0, 4], voice: 'square' },
      // The Lantern Widow: a slow lure, two notes rocking, then the snap at the end of the bar.
      lanternwidow: { step: .3, drums: 'X..k..x..k..XxXk', root: 35, scale: [0, 1, 3, 7, 8], riff: [0, 3, 0, 3, 0, 3, 4, -1], voice: 'triangle' },
      // The Drowned Bell: tolling fifths and octaves, wide apart, nothing between the strokes.
      bellmother: { step: .34, drums: 'X.......X...k...', root: 36, scale: [0, 7, 12, 14, 19], riff: [0, 1, 2, 1, 0, 1, 2, 3], voice: 'sine' },
      // The Shoal With One Mind: quick, even, whole-tone, every step filled like fish turning together.
      thousandeyes: { step: .19, drums: 'XkxkxkxkXkxkxkkk', root: 41, scale: [0, 2, 4, 6, 8, 10], riff: [0, 2, 4, 2, 0, 2, 4, 5], voice: 'triangle' },
      // Peng of the Squall: fast gallop, leaps of a fifth, thunder on the off-beats.
      stormroc: { step: .2, drums: 'X.xxX.xxX.xxXXxk', root: 40, scale: [0, 2, 3, 7, 9], riff: [0, 3, 0, 3, 4, 3, 5, 3], voice: 'sawtooth' },
      // The Bone Ferry: a funeral march counted in three (3+3+3+3, then a turn of four), minor, hollow.
      boneferry: { step: .35, drums: 'X..x..X..x..X.k.', root: 33, scale: [0, 2, 3, 5, 7, 8], riff: [0, 2, 1, 0, 2, 1, 0, -1], voice: 'square' },
      // The Ink Empress: courtly and sly, a Phrygian dominant line that winds back on itself.
      inkempress: { step: .25, drums: 'X.k.x.kkX.k.xkxk', root: 37, scale: [0, 1, 4, 5, 7, 8, 10], riff: [0, 2, 1, 3, 2, 4, 1, 0], voice: 'triangle' },
      // The Mirror Koi: pentatonic and quick, light drums, a tune that darts up and comes back mirrored.
      mirrorkoi: { step: .18, drums: 'X.k.k.x.k.k.X.kk', root: 45, scale: [0, 2, 4, 7, 9], riff: [0, 2, 4, 5, 5, 4, 2, 0], voice: 'triangle' },
      // The Walking Reef: heavy steps in pairs, bright major-sixth colour over them.
      reefcolossus: { step: .3, drums: 'XX..x...XX..x.k.', root: 36, scale: [0, 2, 4, 5, 9], riff: [0, 0, 2, 0, 0, 3, 4, 2], voice: 'sawtooth' },
      // Rimefang: sparse and high, long silences, a cold tritone at the top.
      rimefang: { step: .29, drums: 'X.....k.....x.k.', root: 50, scale: [0, 3, 6, 7, 11], riff: [0, 4, 0, 3, 0, 4, 2, 0], voice: 'sine' },
      // Xuanwu of the Vents: two animals, two figures: a slow tortoise drum under a winding snake of semitones.
      xuanwu: { step: .28, drums: 'X.x.X.xkX.x.XkXk', root: 32, scale: [0, 1, 5, 6, 7, 10], riff: [0, 1, 0, 2, 3, 2, 1, 0], voice: 'sawtooth' },
      // The Drowned King: a ruined processional, stately, harmonic minor, every beat stamped.
      drownedking: { step: .32, drums: 'X.x.X.x.X.x.XxXx', root: 30, scale: [0, 2, 3, 7, 8, 11], riff: [0, 0, 2, 3, 4, 3, 2, -1], voice: 'square' },
      // The Choir of Teeth: organ pipes, a ground bass stepping down, rims rattling like teeth.
      teethchoir: { step: .24, drums: 'XkkkxkkkXkkkxkXk', root: 38, scale: [0, 2, 3, 5, 7, 8, 11], riff: [4, 3, 2, 1, 0, 1, 2, -1], voice: 'square' },
      // The Hermit Cathedral: Dorian, a plainchant line over a scuttling drum.
      wreckbearer: { step: .25, drums: 'X...k.x.X..kk.x.', root: 33, scale: [0, 2, 3, 5, 7, 8, 10], riff: [0, 4, 3, 2, 0, 5, 4, 2], voice: 'sawtooth' },
      hulkclaw: { step: .19, drums: 'X.kxX.kxXxkxX.kk', root: 36, scale: [0, 1, 4, 5, 7, 8, 10], riff: [0, 2, 1, 3, 2, 4, 1, 0], voice: 'square' },
      tidepaladin: { step: .2, drums: 'X.x.k.x.X.xkk.x.', root: 41, scale: [0, 2, 3, 5, 7, 9, 10], riff: [0, 2, 4, 5, 4, 2, 3, 1], voice: 'triangle' },
      lanternwarden: { step: .27, drums: 'X..k..x.X..k.xk.', root: 31, scale: [0, 2, 3, 6, 7, 8, 11], riff: [0, 3, 2, 5, 3, 2, 1, 0], voice: 'sine' },
      hermitcathedral: { step: .23, drums: 'X.kxk.kxX.kxkxk.', root: 38, scale: [0, 2, 3, 5, 7, 9, 10], riff: [0, 1, 2, 1, 3, 2, 1, 0], voice: 'triangle' },
      // The Veil: slow and wide, bare fourths, almost no drum: a thing passing overhead.
      theveil: { step: .33, drums: 'X.....x.....k...', root: 34, scale: [0, 5, 7, 10, 12], riff: [0, 2, 1, 3, 2, 1, 0, -1], voice: 'sine' },
      // The Mangrove Mother: a creaking walk, swung low drums, flat second and flat fifth like bent wood.
      rootmother: { step: .29, drums: 'X..xX..xX..xXx.k', root: 33, scale: [0, 1, 3, 5, 6, 10], riff: [0, 2, 0, 3, 0, 2, 4, 3], voice: 'sawtooth' },
      // The Moon Eel: a nocturne in a bright mode, the line slides up by step and falls back like a tide.
      mooneel: { step: .27, drums: 'X...k.x...k.X.k.', root: 44, scale: [0, 2, 4, 6, 7, 11], riff: [0, 1, 2, 3, 4, 5, 3, 1], voice: 'sine' },
    };
    function battle(at) {
      const theme = THEMES[mood.boss] || THEMES._, phase = mood.phase || 1, step = pulse % 16, bar = Math.floor(pulse / 16);
      const len = theme.step * (phase === 3 ? .86 : phase === 2 ? .93 : 1), mark = theme.drums[step], n = theme.scale.length;
      const note = (d) => theme.root + theme.scale[((d % n) + n) % n] + 12 * Math.floor(d / n);
      if (mark === 'X') { hit(96, 36, at, .3, .36); hit(190, 60, at, .07, .1, 'triangle'); }
      else if (mark === 'x') hit(74, 40, at, .22, .2);
      else if (mark === 'k') hit(1500, 700, at, .05, .035, 'square');
      else if (phase === 3 && step % 2) hit(2400, 1200, at, .03, .018, 'square');
      if (step % 2 === 0) {
        // The riff, low; it climbs a step in the third bar and falls in the fourth, so it never sits still.
        const d = theme.riff[step / 2] + [0, 0, 2, -1][bar % 4];
        tone(theme.voice, hz(note(d)), at, .02, len * .9, len * .9, .085);
        if (phase >= 2 && (step === 0 || step === 8)) tone('sawtooth', hz(note(d) + 7), at, .04, len * 2, len * 2, .045, 5);
        if (phase === 3 && step % 4 === 0) tone('triangle', hz(note(d + n)), at + len, .01, len * .4, len * .6, .06);
      }
      // A horn call every other bar; in the last third of the fight it comes every bar.
      if (step === 0 && (bar % 2 === 1 || phase === 3)) for (const [k, dd] of [[0, 0], [1, 2], [2, 4]]) tone('sawtooth', hz(note(dd) + 12), at + k * len * 2, .06, len * 1.6, len * 1.4, .04, k * 4);
      pulse++;
      return len;
    }
    // The fight is won: a rising figure and a struck bowl.
    function fanfare() {
      if (ctx.state !== 'running') return;
      const at = ctx.currentTime + .15, theme = THEMES[mood.boss] || THEMES._;
      [0, 4, 7, 12, 16].forEach((semi, k) => { tone('triangle', hz(theme.root + 24 + semi), at + k * .16, .01, .12, 1.4, .12); tone('sine', hz(theme.root + 12 + semi), at + k * .16, .02, .2, 1.2, .08); });
      tone('sine', hz(theme.root + 36), at + .9, .005, .1, 3.2, .1); tone('sine', hz(theme.root + 36) * 2.76, at + .9, .005, .05, 1.6, .03);
      hit(90, 34, at, .5, .3);
    }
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
        if (f > .5) beatAt += battle(beatAt);
        else if (d > .22) {
          hit(58, 34, beatAt, .32, .1 + d * .22);
          hit(52, 32, beatAt + .19, .28, .06 + d * .14);
          beatAt += 1.7 - d * .9;
        } else beatAt = now + .4;
      }
    }
    return {
      start() { if (!timer) { timer = setInterval(() => { tick(); threat(); }, 120); build(); } },
      // danger 0..1 (something near), fight (it has come up), speed 0..1 (way on the boat).
      set({ danger = 0, fight = false, speed = 0, sinking = false, boss = '', phase = 1, spoils = false } = {}) {
        if (fight && !mood.fight) pulse = 0;
        if (spoils && !hadSpoils) fanfare();
        hadSpoils = Boolean(spoils);
        mood = { danger: Math.max(0, Math.min(1, sinking ? Math.max(danger, .7) : danger)), fight: fight ? 1 : 0, speed: Math.max(0, Math.min(1, speed)), boss: boss || mood.boss, phase };
        quiet = 1 - Math.min(1, mood.danger * 1.6 + mood.fight) * .96;
      },
      // In a fight or over a sleeper the music drops away and leaves the sea.
      hush(amount) { quiet = 1 - Math.max(0, Math.min(1, amount)) * .85; },
      radiant(amount) { glint = Math.max(0, Math.min(1, Number(amount) || 0)); },
      now: () => pieces[index].name,
    };
  }

  globalThis.HushMusic = { create };
})();
