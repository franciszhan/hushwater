// PROTOTYPE - NOT FOR PRODUCTION
// The playlist. Nothing is recorded: each piece is a key, a tempo, four chords and a way of playing them, and the
// notes are chosen as it goes, so no two passes are the same. Slow soft piano, a music box, a warm pad, long gaps.
(() => {
  'use strict';
  // Chords are scale degrees in the piece's mode; melody notes are drawn from the same scale.
  const modes = { major: [0, 2, 4, 5, 7, 9, 11], lydian: [0, 2, 4, 6, 7, 9, 11], dorian: [0, 2, 3, 5, 7, 9, 10], minor: [0, 2, 3, 5, 7, 8, 10], penta: [0, 2, 4, 7, 9] };
  const pieces = [
    { name: 'Mooring', root: 53, mode: 'major', beat: .92, chords: [0, 3, 5, 4], lead: 'piano', fill: .34 },
    { name: 'Glass Morning', root: 50, mode: 'lydian', beat: 1.1, chords: [0, 1, 0, 4], lead: 'box', fill: .28 },
    { name: 'Lantern Song', root: 48, mode: 'major', beat: .62, chords: [0, 4, 5, 3], lead: 'box', fill: .55, waltz: true },
    { name: 'Kelp Light', root: 52, mode: 'dorian', beat: 1.0, chords: [0, 3, 0, 6], lead: 'piano', fill: .3 },
    { name: 'Far Shoals', root: 55, mode: 'penta', beat: .78, chords: [0, 2, 3, 1], lead: 'flute', fill: .4 },
    { name: 'Below', root: 45, mode: 'minor', beat: 1.25, chords: [0, 5, 3, 4], lead: 'piano', fill: .2 },
  ];
  const hz = note => 440 * Math.pow(2, (note - 69) / 12);

  function create(ctx, out) {
    const bus = ctx.createGain();
    bus.gain.value = .5;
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
      piano(note, at, v) { tone('triangle', hz(note), at, .012, 0, 2.4, v * .30); tone('sine', hz(note) * 2, at, .008, 0, 1.1, v * .09); tone('sine', hz(note) * 3.01, at, .006, 0, .5, v * .03); },
      box(note, at, v) { tone('sine', hz(note + 12), at, .004, 0, 1.5, v * .24); tone('sine', hz(note + 12) * 4, at, .003, 0, .3, v * .05); },
      flute(note, at, v) { tone('sine', hz(note + 12), at, .12, .3, .6, v * .16); tone('triangle', hz(note + 12), at, .14, .3, .5, v * .05, 6); },
      pad(note, at, v, len) { tone('triangle', hz(note), at, len * .3, len * .4, len * .5, v * .07, -7); tone('sine', hz(note), at, len * .3, len * .4, len * .5, v * .08, 7); },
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
    return {
      start() { if (!timer) timer = setInterval(tick, 200); },
      // In a fight or over a sleeper the music drops away and leaves the sea.
      hush(amount) { quiet = 1 - Math.max(0, Math.min(1, amount)) * .85; },
      now: () => pieces[index].name,
    };
  }

  globalThis.HushMusic = { create };
})();
