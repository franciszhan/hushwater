// PROTOTYPE - NOT FOR PRODUCTION
// Creature lab: one deep, gene-driven model per kind of animal, instead of many shallow ones.
// A kind is a set of genes (numbers, choices, colours), a painter that draws its skin onto a canvas, and a jointed body.
// The same genes always give the same animal, so species, colour forms and mutants are just different gene sets.
// First resident: the crab. `tools/build-studio.cjs` builds CreatureStudio.html, the editor for these genes.
(() => {
  'use strict';
  const TAU = Math.PI * 2, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t;
  const hashOf = text => { let h = 2166136261; for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619); return h >>> 0; };
  const rng = seed => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const hex = (h, s, l) => { // hsl 0..1 to #rrggbb
    const a = s * Math.min(l, 1 - l), f = n => { const k = (n + h * 12) % 12; return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0'); };
    return '#' + f(0) + f(8) + f(4);
  };
  // Any colour that comes in (short hex, rgb(), a three.js colour, nothing at all) is read; a bad one is a mid grey, never black.
  const rgb = c => {
    if (c && typeof c === 'object' && 'r' in c) return [Math.round(c.r * 255), Math.round(c.g * 255), Math.round(c.b * 255)];
    const s = String(c || '').trim();
    let m = /^#([0-9a-f]{6})/i.exec(s);
    if (m) return [parseInt(m[1].slice(0, 2), 16), parseInt(m[1].slice(2, 4), 16), parseInt(m[1].slice(4, 6), 16)];
    m = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/i.exec(s);
    if (m) return [parseInt(m[1] + m[1], 16), parseInt(m[2] + m[2], 16), parseInt(m[3] + m[3], 16)];
    m = /^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)/i.exec(s);
    if (m) return [Math.min(255, +m[1]) | 0, Math.min(255, +m[2]) | 0, Math.min(255, +m[3]) | 0];
    return [128, 132, 128];
  };
  const blend = (a, b, t) => { const p = rgb(a), q = rgb(b); return '#' + p.map((v, i) => Math.round(lerp(v, q[i], t)).toString(16).padStart(2, '0')).join(''); };

  // >>> motion engine ====================================================================================================
  // A stroke is paid for in ground covered, never in wall time. Swimmers hold a Strouhal number St = f * A / U between
  // about .2 and .4 (f strokes a second, A the sideways travel of the tail tip or wing tip, U the speed), so
  //     strokes a second = body lengths a second / stride,   stride = A / St   (body lengths gained by one stroke).
  // Below a slow drift the stroke gets smaller, not slower (the same St with a smaller A), and an animal that is not going
  // anywhere only sculls at its idle rate with the little `still` share of its reach.
  // GAIT holds the live numbers each kind's update reads every frame (MotionStudio.html moves them with sliders):
  //   stride  body lengths gained per full stroke at cruise        idle   strokes a second when hanging still (at size 30)
  //   still   share of the full reach left when hanging still       top    most strokes a second (at size 30)
  //   amp     reach of the stroke, 1 = as modelled                  lag    phase lag along the body (wavelength), 1 = as modelled
  //   coast   share of a burst-and-coast cycle spent gliding        sized  how fast the rate falls with size: rate ~ (30 / size) ^ sized
  //   surge   how deep the speed pulses on each stroke (0 none, 1 = stops dead between strokes)
  const GAIT = {
    fish: { stride: .66, idle: .45, still: .2, top: 7, amp: 1, lag: 1, coast: .34, sized: .2, surge: 0 },
    serpent: { stride: .42, idle: .25, still: .25, top: 4, amp: 1, lag: 1, coast: 0, sized: .2, surge: 0 },
    shark: { stride: .72, idle: .32, still: .45, top: 5, amp: 1, lag: 1, coast: 0, sized: .25, surge: 0 },
    whale: { stride: .8, idle: .22, still: .35, top: 3, amp: 1, lag: 1, coast: 0, sized: .25, surge: 0 },
    ray: { stride: 1.15, idle: .28, still: .4, top: 4, amp: 1, lag: 1, coast: 0, sized: .25, surge: 0 },
    cephalopod: { stride: .8, idle: 1.1, still: 1, top: 3, amp: 1, lag: 1, coast: 0, sized: .5, surge: .8, squeeze: 1, cone: 1, fin: 1, finRate: 1, wrap: 1, arms: 1 },
    jelly: { stride: .42, idle: .75, still: .7, top: 2.4, amp: 1, lag: 1, coast: 0, sized: .5, surge: .9 },
    croc: { stride: .55, idle: .2, still: .15, top: 4, amp: 1, lag: 1, coast: 0, sized: .2, surge: 0 },
    frog: { stride: 1.3, idle: .3, still: 1, top: 3.5, amp: 1, lag: 1, coast: 0, sized: .2, surge: .8 },
    newt: { stride: .45, idle: .3, still: .3, top: 5, amp: 1, lag: 1, coast: 0, sized: .2, surge: 0 },
    shrimp: { stride: .24, idle: 1.6, still: .5, top: 8, amp: 1, lag: 1, coast: 0, sized: .2, surge: 0 },
    turtle: { stride: 1.05, idle: .22, still: .12, top: 3, amp: 1, lag: 1, coast: 0, sized: .25, surge: 0 },
    nautilus: { stride: .5, idle: .7, still: .6, top: 2.2, amp: 1, lag: 1, coast: 0, sized: .5, surge: .6 },
  };
  // What each slider is, for the studio: [key, label, low, high].
  const GAITSPEC = [['stride', 'Stride (body lengths per stroke)', .1, 2.5], ['idle', 'Idle strokes a second', 0, 3], ['still', 'Reach left when still', 0, 1], ['top', 'Most strokes a second', 1, 12],
    ['amp', 'Reach of the stroke', .2, 2], ['lag', 'Phase lag along the body', .4, 2], ['coast', 'Glide share (burst and coast)', 0, .7], ['sized', 'Rate falls with size', 0, .8], ['surge', 'Speed pulse depth', 0, 1],
    ['squeeze', 'Mantle squeeze', 0, 2], ['cone', 'Arm spread', 0, 3], ['fin', 'Fin wave height', 0, 2], ['finRate', 'Fin wave rate', 0, 3], ['wrap', 'Fins wrap at speed', 0, 1], ['arms', 'Arm liveliness', 0, 2]];
  // Offset of a body that goes in pulses, as a share of the ground one pulse covers: speed jumps over the first `r` of the
  // cycle (the power stroke) and dies away over the rest. Zero mean, so the animal stays where the rules put it.
  const surgeTab = {};
  const surgeAt = (b, r = .24) => {
    const key = Math.round(r * 100), k = 4 / (1 - r), mean = r / 2 + (1 - Math.exp(-4)) / k, at = x => (x < r ? x * x / (2 * r) : r / 2 + (1 - Math.exp(-k * (x - r))) / k) - mean * x;
    if (surgeTab[key] === undefined) { let lo = 0, hi = 0; for (let i = 0; i <= 48; i++) { const v = at(i / 48); lo = Math.min(lo, v); hi = Math.max(hi, v); } surgeTab[key] = (lo + hi) / 2; }
    return at(((b % 1) + 1) % 1) - surgeTab[key];
  };
  // One animal's stroke clock. step() takes what the game gives (pace in world units a second and size, or the old 0..1
  // `walk`) and returns how far the stroke phase moves this frame, in radians. Afterwards: amp (reach to use, 0..about 1),
  // U (body lengths a second), freq (strokes a second), cycles (strokes so far), gliding, k (the size factor on rates).
  function strider(kind, seed = 0) {
    const s = { kind, cycles: 0, freq: 0, U: 0, amp: GAIT[kind].still, a: 0, go: 0, env: 1, gate: (seed % 5) / 5, gliding: false, k: 1 };
    s.step = (dt, o, rush = 1, strideMul = 1) => {
      const G = GAIT[kind], size = +o.size > 0 ? +o.size : 0;
      const U = size && o.pace !== undefined ? Math.max(0, +o.pace || 0) / size : Math.max(0, +o.walk || 0) / (kind === 'serpent' ? .8 : 1.4);
      const k = size ? clamp(Math.pow(30 / size, G.sized || 0), .3, 1.8) : 1, go = sstep(0, .3, U), a = lerp(G.still, 1, go);
      const f = Math.min(G.top * (1 + k) / 2, Math.max(G.idle * k, U / Math.max(.02, G.stride * strideMul * a)));
      // Burst and coast: a few strokes, then the tail is held straight and the body glides on.
      const c = (G.coast || 0) * sstep(.08, .3, U) * (1 - sstep(.9, 1.8, U)) * (o.hooked ? 0 : 1);
      let rate = f, env = 1;
      if (c > .02) { s.gate = (s.gate + dt * f * rush / 3) % 1; if (s.gate < 1 - c) rate = f / (1 - c); else { rate = 0; env = 0; } }
      s.env += (env - s.env) * (1 - Math.exp(-dt * (env ? 16 : 6) * Math.max(.7, f)));
      const d = rate * rush * dt;
      s.cycles += d; s.freq = rate * rush; s.U = U; s.a = a; s.go = go; s.k = k; s.gliding = c > .02 && !env; s.amp = (G.amp ?? 1) * a * lerp(.1, 1, s.env);
      return TAU * d;
    };
    // Where the body is ahead of or behind its mean place at `beat` (0..1) of a pulse, in body lengths.
    s.surge = (beat, depth, r) => clamp(s.U / Math.max(.08, s.freq) * depth * surgeAt(beat, r), -.14, .14);
    return s;
  }
  // The motion sheet of every kind: the living animal to look at, how it swims, what moves and where it hinges, and the
  // numbers the stroke should hold. stride and strouhal are the healthy ranges MotionStudio.html checks a body against.
  // Sources, by number: [1] Sfakiotakis, Lane & Davies 1999, Review of fish swimming modes for aquatic locomotion (IEEE J.
  // Oceanic Eng. 24). [2] Lighthill 1960/1971, elongated-body theory. [3] Webb 1984, body form, locomotion and foraging
  // (BCF / MPF transients, cruisers, manoeuvrers). [4] Bainbridge 1958, speed against tail-beat frequency and amplitude
  // (stride about .6 to .8 body lengths, amplitude about .2 L above a few beats a second). [5] Triantafyllou et al. 1993 and
  // Taylor, Nudds & Thomas 2003 (Strouhal .2 to .4 across fish, cetaceans, birds). [6] Videler & Weihs 1982, burst and
  // coast. [7] Anderson & Grosenbaugh 2005, jet flow in steadily swimming adult squid. [8] Bartol, Krueger et al. 2001 to
  // 2009, squid fins and jet across sizes and speeds. [9] O'Dor 1988, forces on swimming squid. [10] Dabiri, Colin &
  // Costello 2005 to 2010, jellyfish rowing and jetting, passive energy recapture. [11] Rosenberger 2001, pectoral fin
  // locomotion in batoids (undulation to oscillation). [12] Fish 1998 and Rohr & Fish 2004, cetacean fluke kinematics.
  // [13] Wyneken 1997 and Davenport et al. 1984, sea turtle flipper strokes. [14] Fish 1984, alligator swimming.
  // [15] Gillis 1996 and Tytell & Lauder 2004, eel swimming. [16] Gal & Blake 1988 and Richards 2010, frog kicks.
  // [17] Murphy et al. 2011, metachronal swimming in krill. [18] Chamberlain 1987 and Neil & Askew 2018, nautilus jetting.
  // [19] Blickhan & Full 1987, Martinez et al. 1998, crab walking on land and under water.
  const MOTION = {
    crab: { name: 'Crab', mode: 'Drag-based walk, sideways (eight legs, alternating fours)', gait: null, axis: null, stride: [.5, 1.4], strouhal: null,
      refs: ['Sally Lightfoot crab (Grapsus grapsus)', 'Blue swimming crab (Portunus pelagicus)', 'Ghost crab (Ocypode) for the fast run'],
      footage: 'Tide-pool crabs filmed from above and from the front at shell height: watch the trailing legs push and the leading legs pull, and the pause-and-go.',
      parts: [['Eight walking legs', 'at the shell edge, three joints each (hip, knee, tip)', 'step in two sets of four, neighbours half a cycle apart; leading side pulls, trailing side pushes'], ['Claws', 'shoulder and elbow', 'held folded in front, opened when it stops'], ['Eye stalks', 'base', 'flick and fold'], ['Shell', 'whole body', 'rides level, small bob per step']],
      law: 'One step cycle covers about one shell width; cycle rate = speed / stride. Under water the stride is longer and floatier than on land [19].',
      envelope: 'Leg tips swing most; the shell hardly moves.', duty: 'Each foot is on the ground more than half the cycle (duty about .6) at a walk.',
      idle: 'Stands, claws and eyes move, legs still.', cruise: 'Sideways walk with pauses.', flee: 'Fast sideways run, then backs under a stone or digs in.', turn: 'Pivots on the spot between runs.', sources: [19] },
    serpent: { name: 'Eel and sea serpent', mode: 'Anguilliform (whole-body wave)', gait: 'serpent', axis: 'z', stride: [.3, .6], strouhal: null,
      refs: ['European eel (Anguilla anguilla)', 'Moray eel (Gymnothorax) free swimming', 'Banded sea krait (Laticauda) for the flat tail'],
      footage: 'Eels in a flume or over sand from directly above: more than one full wave is on the body at once, and it travels backward faster than the eel goes forward.',
      parts: [['Spine', 'a joint every body segment from behind the head to the tail', 'a sideways wave runs head to tail; each joint lags the one before'], ['Head', 'neck', 'yaws a little against the wave'], ['Fins', 'base', 'ripple'], ['Jaw', 'hinge', 'gapes slowly']],
      law: 'Wave speed is about 1.4 to 1.7 times the swimming speed (slip .6 to .7); with a wavelength of .6 to .75 L one stroke gains .35 to .5 L [15]. The serpents of the game carry coils about three times as deep as those of an eel (a dragon, not an eel), so the Strouhal band is not applied; instead one stroke gains just under one wavelength, so the body threads the path its head drew.',
      envelope: 'Amplitude grows almost evenly from just behind the head (about .03 L) to the tail tip (about .1 L each side).', duty: 'Continuous.',
      idle: 'Rests in a curve, slow small wave.', cruise: 'Steady wave, about 1.5 waves on the body.', flee: 'Bigger and faster wave, or backs into a hole.', turn: 'Bends the front third, the wave follows the curve.', sources: [1, 2, 15] },
    fish: { name: 'Fish', mode: 'Carangiform / subcarangiform (body and tail fin); side fins scull when hovering (labriform)', gait: 'fish', axis: 'z', stride: [.5, .9], strouhal: [.2, .4],
      refs: ['Koi and goldfish from above (the game camera)', 'Reef wrasse and damselfish hovering on their side fins', 'Trout or mackerel holding in a current for steady cruise'],
      footage: 'Pond koi filmed from above; trout in a flume from above. Count tail beats against body lengths travelled: about three beats for two lengths.',
      parts: [['Trunk', 'spine joints from the gills back', 'wave grows toward the tail, about one wavelength on the body'], ['Tail fin', 'tail stalk', 'swings widest, lags the trunk'], ['Head', 'neck', 'small recoil yaw the other way'], ['Side fins', 'shoulder', 'scull in turn when hovering, folded back at speed'], ['Jaw', 'hinge', 'breathes']],
      law: 'Tail-beat rate rises in a straight line with speed and the reach stays near .2 L, so one beat gains .6 to .8 L (St about .3) [4, 5].',
      envelope: 'Head about .03 L, least just behind the head, rising steeply over the last third to .1 L each side at the tail tip.', duty: 'Continuous at a cruise; slow fish beat two or three times and glide (burst and coast saves up to half the cost) [6].',
      idle: 'Hangs on its side fins; the tail is nearly still.', cruise: 'Steady beat, or beat-beat-glide when slow.', flee: 'C-start: the body bends hard one way, then a few big fast beats.', turn: 'Bends the body into the turn and beats on the outside.', sources: [1, 3, 4, 5, 6] },
    shark: { name: 'Shark', mode: 'Subcarangiform to thunniform (stiff front, sweeping tail)', gait: 'shark', axis: 'z', stride: [.55, .95], strouhal: [.2, .4],
      refs: ['Blacktip reef shark from above', 'Blue shark cruising', 'Leopard shark for the slow, more eel-like stroke'],
      footage: 'Reef sharks over a shallow sand flat filmed by drone: the head sweeps slightly, the tail carries the stroke, and they never stop.',
      parts: [['Spine', 'from the gills back', 'slow wave, a bit less than one wavelength'], ['Tail fin', 'tail stalk', 'wide sweep, long upper lobe trails'], ['Side fins', 'shoulder', 'held out as planes, tilt in turns'], ['Jaw', 'hinge', 'hangs slightly open']],
      law: 'f = St * U / A with St about .25 to .35 and A about .2 L: one beat gains .6 to .9 L. Big sharks beat under once a second [1, 5].',
      envelope: 'Head .02 to .04 L, tail tip about .1 L each side.', duty: 'Continuous; most sharks must keep moving.',
      idle: 'Slow cruise, never a stop.', cruise: 'Lazy even sweep.', flee: 'Fast stiff beats, tight banking turn.', turn: 'Curls the whole body, inside fin drops.', sources: [1, 3, 5] },
    whale: { name: 'Whale, dolphin and seal', mode: 'Thunniform, up and down (flukes); seals sweep the hind flippers sideways', gait: 'whale', axis: 'y', stride: [.6, 1.1], strouhal: [.2, .35],
      refs: ['Humpback whale from above and the side', 'Bottlenose dolphin', 'Harbour seal for the sideways hind-flipper stroke'],
      footage: 'Drone film of humpbacks and dolphins: the back third pumps up and down, the head barely nods; one fluke beat carries about three quarters of a body length.',
      parts: [['Tail stock', 'spine from the back fin to the flukes', 'pumps up and down'], ['Flukes', 'fluke joint', 'pitch to hold their angle through the stroke'], ['Side flippers', 'shoulder', 'steer, scull at rest'], ['Blowhole', '-', 'spout at the surface'], ['Jaw', 'hinge', 'opens to feed']],
      law: 'St .2 to .3 at cruise with a fluke travel near .2 L, so one beat gains .7 to 1 L; a 12 m whale beats about once every 4 to 6 seconds [12, 5].',
      envelope: 'Front two thirds nearly rigid; all the travel is in the tail stock and flukes.', duty: 'Continuous, with long glides on the way down.',
      idle: 'Logs at the surface, flippers scull.', cruise: 'Slow even pumping, breath every few beats.', flee: 'Hard fast beats, dives.', turn: 'Banks on the flippers and curls the tail.', sources: [12, 5] },
    ray: { name: 'Ray', mode: 'Rajiform (wave along the wing edge) to mobuliform (flapping flight)', gait: 'ray', axis: 'y', stride: [.4, 1.6], strouhal: [.2, .45],
      refs: ['Blue-spotted ribbontail ray and stingrays for the rippling edge', 'Manta and mobula rays for the flap', 'Cownose ray in between'],
      footage: 'Stingray over sand from above and the side: the wave starts at the snout edge and runs back to the trailing tips. Manta from the front: the tips lag the wing roots, a wave travels out the span.',
      parts: [['Wings', 'the wing root along the body, bending all the way out the span', 'wave travels front to back along the edge (ripplers) and root to tip (flappers)'], ['Tail', 'base', 'trails, sways late'], ['Head lobes', '-', 'unrolled to feed']],
      law: 'Ripplers carry more than one wave on the fin at 1 to 3 Hz and gain .3 to .5 L a wave; flappers beat .3 to 1 Hz with under half a wave on the fin and gain 1 to 1.6 L a beat [11].',
      envelope: 'Nothing at the body, greatest at the wing tip; the downstroke is quicker than the upstroke in flappers.', duty: 'Continuous; mantas glide between beats.',
      idle: 'Lies on the sand, edges ripple, or glides.', cruise: 'Even waves or slow flaps.', flee: 'Deep fast flaps, lifts off in a puff of sand.', turn: 'Banks; the inside wing beats smaller.', sources: [11, 1] },
    cephalopod: { name: 'Squid, cuttlefish and octopus', mode: 'Jet in pulses plus fins; mantle tip first, arms trailing in a tight cone', gait: 'cephalopod', axis: null, stride: [.15, .9], strouhal: null,
      refs: ['Bigfin reef squid (Sepioteuthis) hovering and cruising', 'Humboldt squid for the fast jet', 'Giant squid (the 2012 and 2019 deep-sea films): slow, arms together, two long tentacles trailing', 'Common cuttlefish hovering', 'Day octopus jetting with its arms streaming behind'],
      footage: 'Reef squid side-on: the fins ripple all the time, the mantle swells slowly and snaps shut, the animal lurches ahead on each snap and coasts. At speed the fins are wrapped flat against the mantle.',
      parts: [['Mantle', 'whole wall, most at mid length', 'fills slowly (three quarters of the cycle), shuts fast (one quarter); the body surges on the shut'], ['Fins', 'along the mantle sides', 'a wave runs from the leading tip back; held out and rippling when slow, wrapped round the mantle when fast'], ['Eight arms', 'ring round the mouth', 'pressed together into a cone behind the head, steer like a rudder, never splayed while swimming'], ['Two tentacles', 'same ring', 'trail longest, straight'], ['Head', 'neck', 'tucks slightly into the mantle on the shut']],
      law: 'Pulse rate falls with size: about 1 to 2 a second for a hand-sized squid, .3 to .6 for a giant. One pulse gains at most .5 to .9 mantle-plus-arm lengths; slower than that the fins do the work and the jet only breathes [7, 8, 9].',
      envelope: 'Mantle width changes 5 to 20 per cent; fin wave height about a quarter of the fin width.', duty: 'Power stroke about a quarter of the cycle; speed swings widely within each pulse.',
      idle: 'Hovers on its fins, arms together and slightly drooped; an octopus sits with arms curled.', cruise: 'Fins plus gentle pulses.', flee: 'Fins wrapped, hard fast pulses, arms a tight spike.', turn: 'Arms bend as a rudder, the funnel swivels.', sources: [7, 8, 9] },
    jelly: { name: 'Jellyfish', mode: 'Bell pulse (rowing for flat bells, jetting for tall ones)', gait: 'jelly', axis: null, stride: [.15, .6], strouhal: null,
      refs: ['Moon jelly (Aurelia) for the rowing stroke', 'Sea nettle (Chrysaora) for trailing arms', 'Box jelly for the fast jet'],
      footage: 'Moon jellies side-on in a tank: the rim snaps in, the bell lurches forward, then drifts and slows while it opens; arms and threads follow a beat late.',
      parts: [['Bell', 'the rim bends about the shoulder of the bell', 'shuts fast (a third of the cycle), opens slowly'], ['Mouth arms', 'under the bell', 'stretch on the surge, bunch on the refill, wave late'], ['Threads', 'rim', 'trail, each link later than the last']],
      law: 'Pulse rate falls with size (a thumbnail bell about 2 to 3 a second, a dinner plate about .5). One pulse gains .2 to .5 bell lengths; speed nearly stops between pulses, with a small second push as the bell reopens [10].',
      envelope: 'Rim moves most (bell width shrinks 15 to 40 per cent); the top hardly at all.', duty: 'Power stroke about a third.',
      idle: 'Keeps pulsing, slower and shallower.', cruise: 'Even pulses.', flee: 'Cannot; a little faster.', turn: 'One side of the rim shuts earlier.', sources: [10] },
    croc: { name: 'Crocodile and monitor', mode: 'Tail sculling (axial), legs folded; paddles with its legs when slow', gait: 'croc', axis: 'z', stride: [.4, .7], strouhal: [.25, .5],
      refs: ['Saltwater crocodile swimming from above', 'American alligator in clear springs', 'Water monitor'],
      footage: 'Alligators in a clear spring from above: front half dead straight, legs flat against the body, only the tail sweeps.',
      parts: [['Tail', 'from the hips back, many joints', 'wide sideways wave growing to the tip'], ['Legs', 'shoulder, elbow, wrist', 'held back along the body at speed; paddle in diagonal pairs when slow or walking the bottom'], ['Jaw', 'hinge', 'cracks open; gapes and rolls when hooked'], ['Trunk', '-', 'nearly rigid']],
      law: 'f = U / stride with one tail beat gaining about half a body length [14].',
      envelope: 'Almost nothing ahead of the hips; the tail tip sweeps about .12 to .2 L each side.', duty: 'Continuous, long glides at the surface.',
      idle: 'Floats, legs hang, tail still.', cruise: 'Slow tail sweep, legs back.', flee: 'Fast hard sweeps, dives.', turn: 'Curls the trunk, drops one hind leg as a brake.', sources: [14, 1] },
    frog: { name: 'Frog and toad', mode: 'Kick and glide (both hind legs together)', gait: 'frog', axis: null, stride: [.8, 2], strouhal: null,
      refs: ['African clawed frog (Xenopus) under water', 'Leopard frog', 'Bullfrog from above'],
      footage: 'Frogs filmed from above in clear water: legs snap straight, the body shoots forward and glides with the legs trailing, then they fold slowly.',
      parts: [['Hind legs', 'hip, knee, ankle, webbed foot', 'extend together in the first sixth of the cycle, hold straight for the glide, fold slowly'], ['Front legs', 'shoulder', 'pressed to the sides in the kick, reach forward as it slows'], ['Throat', '-', 'pumps']],
      law: 'One kick carries one to two body lengths; kicks a second = speed / stride. Speed peaks at the end of the kick and falls through the glide [16].',
      envelope: 'Feet travel most; the trunk is rigid.', duty: 'Power stroke about 15 per cent, glide 40, recovery 45.',
      idle: 'Hangs at the surface, legs half folded.', cruise: 'Kick, glide, fold.', flee: 'Kicks back to back with almost no glide.', turn: 'One leg kicks earlier or harder.', sources: [16] },
    newt: { name: 'Newt, axolotl and tadpole', mode: 'Anguilliform tail wave, legs folded back', gait: 'newt', axis: 'z', stride: [.3, .6], strouhal: [.25, .5],
      refs: ['Axolotl swimming', 'Great crested newt', 'Tadpoles for the pure tail wave'],
      footage: 'Axolotls from above: legs flat to the body, the tail and hind body throw a wave; they walk the bottom when slow.',
      parts: [['Trunk and tail', 'spine joints, more toward the tail', 'sideways wave'], ['Legs', 'shoulder, hip', 'walk in diagonal pairs when slow, fold back when swimming'], ['Gills', 'base', 'wave slowly']],
      law: 'As the eel: one wave gains about .4 to .5 L [15].', envelope: 'Small at the head, about .12 L each side at the tail tip.', duty: 'Bursts with long rests.',
      idle: 'Sits on the bottom or hangs.', cruise: 'Walks, or a slow tail wave.', flee: 'Legs back, fast wave.', turn: 'Bends the trunk.', sources: [15, 1] },
    shrimp: { name: 'Shrimp, krill and lobster', mode: 'Metachronal paddling (swimmerets one after another); tail-flip escape backward', gait: 'shrimp', axis: null, stride: [.12, .4], strouhal: null,
      refs: ['Antarctic krill hovering and cruising', 'Cleaner shrimp', 'Spiny lobster walking; the tail-flip escape'],
      footage: 'Krill side-on in slow motion: five pairs of swimmerets beat back to front, each a fifth of a cycle after the one behind it.',
      parts: [['Swimmerets', 'under each tail segment', 'beat in a wave from the last pair forward; flat on the push, folded on the return'], ['Tail fan and abdomen', 'every segment', 'snaps under for the escape, opens again'], ['Walking legs', 'hip', 'step on the bottom'], ['Feelers', 'base', 'sweep, streamed back at speed']],
      law: 'One swimmeret cycle gains about .2 to .3 body lengths; the beat runs 3 to 10 a second and neighbours are a fifth to a quarter of a cycle apart. A hovering shrimp keeps beating: it is heavier than water [17].',
      envelope: 'The swimmerets swing about 100 degrees; the body is rigid apart from the tail flip.', duty: 'Push about half the cycle.',
      idle: 'Hovers on a quick small beat, or stands.', cruise: 'Even beat.', flee: 'Tail flips, shooting backward.', turn: 'Fan and feelers steer.', sources: [17] },
    turtle: { name: 'Sea turtle and terrapin', mode: 'Underwater flight (front flippers together); terrapins row with all four legs in diagonal pairs', gait: 'turtle', axis: null, stride: [.7, 1.6], strouhal: [.2, .45],
      refs: ['Green turtle cruising over a reef', 'Hawksbill', 'Red-eared slider for the four-legged row'],
      footage: 'Green turtles side-on and from above: both front flippers sweep down and back together, twist, and come up edge-on; the hind flippers only steer.',
      parts: [['Front flippers', 'shoulder (sweep, lift and twist), a little at the elbow and wrist', 'figure-of-eight: quick downstroke, slower feathered upstroke'], ['Hind flippers', 'hip', 'rudders, paddle only when slow'], ['Neck and head', 'neck', 'reach out, look into the turn, draw in'], ['Shell', '-', 'pitches a little with each stroke']],
      law: 'One stroke gains about one shell length; a cruising green turtle beats once every 2 to 4 seconds [13].',
      envelope: 'Flipper tips sweep through about 100 degrees at a cruise, far less when idling.', duty: 'Downstroke about 40 per cent of the cycle.',
      idle: 'Hangs or rests on the bottom, flippers barely scull.', cruise: 'Slow full strokes with glides.', flee: 'Fast deep strokes.', turn: 'Banks; hind flippers steer.', sources: [13] },
    nautilus: { name: 'Nautilus and whelk', mode: 'Jet in pulses, rocking (nautilus); gliding on a foot (whelk)', gait: 'nautilus', axis: null, stride: [.15, .6], strouhal: null,
      refs: ['Chambered nautilus in open water', 'Whelk crawling on sand'],
      footage: 'Nautilus side-on: it bobs and rocks with every pulse of the funnel, tentacles trailing loosely.',
      parts: [['Shell', 'rocks about its centre of buoyancy', 'pitches back on each pulse and settles'], ['Tentacles', 'base', 'trail and sway'], ['Hood and funnel', '-', 'pulse']],
      law: 'About one pulse a second for a hand-sized animal, each gaining a third to a half of a shell length; an efficient, slow jet [18].',
      envelope: 'Rocking of 5 to 10 degrees.', duty: 'Power stroke about a third.', idle: 'Hangs, slow pulses.', cruise: 'Even rocking pulses.', flee: 'Faster pulses, pulls in.', turn: 'Swivels the funnel.', sources: [18] },
    star: { name: 'Sea star, urchin, slug, clam (old plans)', mode: 'Creep on tube feet or a foot; scallops clap', gait: null, axis: null, stride: [.1, .5], strouhal: null,
      refs: ['Sunflower star time-lapse', 'Nudibranch crawling', 'Scallop swimming by clapping'], footage: 'Time-lapse of stars and urchins: arms ripple at the tips, the body glides; a scallop claps and hops.',
      parts: [['Arms or spines', 'base', 'ripple in turn'], ['Foot', '-', 'a wave runs along the sole']], law: 'Step wave rate = speed / stride.', envelope: 'Tips move most.', duty: 'Always in contact.',
      idle: 'Still.', cruise: 'Slow glide.', flee: 'None to speak of.', turn: 'Any arm can lead.', sources: [] },
  };
  // What moves, part by part: [key, name, where it hinges, what drives it]. The key names the same part in the `parts`
  // map every body carries (vertex part ids or joint nodes), so MotionStudio.html can light a part up or hold it still.
  // sliders: the gait numbers that matter most for the kind.
  const PARTS = {
    serpent: { sliders: ['stride', 'amp', 'lag'], parts: [
      ['spine', 'Spine', 'a joint at every segment, neck to tail', 'stroke phase; each joint lags the one before (the wave), reach grows to the tail'],
      ['head', 'Head', 'neck', 'stroke phase, against the wave (recoil)'], ['jaw', 'Jaw', 'hinge behind the eye', 'idle: slow gape on its own clock'],
      ['fins', 'Fins and frills', 'along their roots on the body', 'stroke phase at 1.3 times, later toward the tail'], ['whiskers', 'Whiskers', 'snout', 'idle drift on their own clock'],
      ['tail', 'Tail fin', 'last joint', 'stroke phase, follow-through: arrives last']] },
    fish: { sliders: ['stride', 'amp', 'coast'], parts: [
      ['trunk', 'Trunk', 'spine joints from the gills back', 'stroke phase; lag grows toward the tail'], ['tail', 'Tail fin', 'tail stalk', 'stroke phase, follow-through: widest and last'],
      ['fins', 'Side fins', 'shoulder', 'idle: scull in turn on their own clock; folded back at speed'], ['jaw', 'Jaw', 'hinge', 'breathing clock']] },
    shark: { sliders: ['stride', 'amp', 'lag'], parts: [
      ['body', 'Body and back fins', 'spine, bending from the gills back', 'stroke phase; lag grows to the tail'], ['tail', 'Tail fin', 'tail stalk', 'stroke phase, follow-through'],
      ['pectorals', 'Side fins', 'shoulder', 'trim: tilt slowly with half the stroke, drop into a turn, flatten at speed'], ['jaw', 'Lower jaw', 'hinge under the eye', 'idle snap on its own clock; gapes when hooked'], ['lure', 'Lure', 'stalk root', 'idle sway']] },
    whale: { sliders: ['stride', 'amp', 'idle'], parts: [
      ['body', 'Tail stock', 'spine behind the back fin', 'stroke phase, up and down'], ['flukes', 'Flukes', 'fluke joint', 'stroke phase, follow-through: pitch late'],
      ['flippers', 'Side flippers', 'shoulder', 'scull at half the stroke; steer in a turn'], ['jaw', 'Jaw', 'hinge', 'idle: opens now and then'], ['spout', 'Breath', 'blowhole', 'only at the surface, every few seconds']] },
    ray: { sliders: ['stride', 'amp', 'lag'], parts: [
      ['wings', 'Wings', 'wing root along the body, bending out the span', 'stroke phase; lag front to back along the edge and root to tip'],
      ['tail', 'Tail', 'tail base', 'follow-through: sways at .6 of the stroke, later toward the tip; swings out in a turn'], ['ribbons', 'Tip ribbons', 'wing tips', 'follow-through: trail the wing tips']] },
    cephalopod: { sliders: ['stride', 'arms', 'surge'], parts: [
      ['mantle', 'Mantle and head', 'whole wall, most at mid length', 'the pulse: shuts in a quarter of the cycle, fills in three'],
      ['fins', 'Fins', 'along the mantle sides', 'own wave from the leading tip back, about twice the pulse rate; wrapped round the mantle at speed'],
      ['arms', 'Eight arms', 'ring round the mouth, bending all the way down', 'snap together on each shut, spread while filling; a slow wave base to tip, each arm in its own time; tips follow late; curl and reach when idle; rudder in a turn; an octopus walks on them when slow'],
      ['tentacles', 'Two tentacles', 'same ring', 'follow-through: trail longest and whip, feeling each shut last']] },
    jelly: { sliders: ['stride', 'surge', 'idle'], parts: [
      ['bell', 'Bell', 'the rim bends about the shoulder', 'the pulse: shuts in a third of the cycle, opens slowly'],
      ['arms', 'Mouth arms', 'under the bell', 'follow-through: each link .9 of a radian later; pulled in on the shut'], ['threads', 'Threads', 'rim', 'follow-through: each link 1.2 radians later']] },
    croc: { sliders: ['stride', 'amp', 'lag'], parts: [
      ['body', 'Tail and trunk', 'spine, bending from the hips back', 'stroke phase; lag grows down the tail'], ['frontLegs', 'Front legs', 'shoulder, elbow', 'paddle in diagonal pairs at half the stroke when slow; folded back at speed'],
      ['hindLegs', 'Hind legs', 'hip, knee', 'as the front legs, half a cycle apart'], ['jaw', 'Jaw', 'hinge behind the eye', 'idle snap; gapes when hooked'], ['tongue', 'Tongue', 'mouth', 'idle flick']] },
    frog: { sliders: ['stride', 'surge', 'idle'], parts: [
      ['hindLegs', 'Hind legs and feet', 'hip, knee, ankle', 'the kick: straight in a sixth of the cycle, held for the glide, folded slowly; the foot opens late'],
      ['frontLegs', 'Front legs', 'shoulder', 'pressed back in the kick, reach as it slows'], ['throat', 'Throat', '-', 'idle: pumps on its own clock']] },
    newt: { sliders: ['stride', 'amp', 'lag'], parts: [
      ['body', 'Trunk and tail', 'spine joints', 'stroke phase; lag grows to the tail'], ['frontLegs', 'Front legs', 'shoulder, elbow', 'walk in diagonal pairs at half the stroke when slow; folded back at speed'],
      ['hindLegs', 'Hind legs', 'hip, knee', 'as the front legs, half a cycle apart'], ['gills', 'Feather gills', 'behind the head', 'idle sway; streamed back at speed'], ['throat', 'Throat', '-', 'idle: pumps']] },
    shrimp: { sliders: ['stride', 'amp', 'lag'], parts: [
      ['swimmerets', 'Swimmerets', 'under each tail segment', 'stroke phase; each pair about a fifth of a cycle after the one behind'], ['legs', 'Walking legs', 'hip, under the head shield', 'step at half the stroke, neighbours out of step'],
      ['feelers', 'Feelers', 'base, bending all the way', 'idle sweep; streamed back at speed; follow the turn'], ['claws', 'Claws', 'shoulder', 'idle: open and close on their own clock'], ['body', 'Abdomen and fan', 'every segment', 'tail flick now and then; often when hooked']] },
    turtle: { sliders: ['stride', 'amp', 'idle'], parts: [
      ['frontFlippers', 'Front flippers', 'shoulder (sweep, lift, twist)', 'stroke phase: quick downstroke, slower feathered upstroke; tips lag the roots'],
      ['hindFlippers', 'Hind flippers', 'hip', 'half the stroke, small: rudders; swing into a turn'], ['head', 'Neck and head', 'neck', 'idle reach on its own clock; looks into the turn; nods with the stroke'], ['shell', 'Shell', '-', 'pitches a little with each stroke']] },
    nautilus: { sliders: ['stride', 'surge', 'idle'], parts: [
      ['shell', 'Shell', 'rocks about its middle', 'the pulse: pitches back on each one and settles'], ['tentacles', 'Tentacles', 'base, bending', 'idle sway; trail with speed; follow the turn']] },
  };
  PARTS.crab = { sliders: [], parts: [['legs', 'Eight walking legs', 'shell edge: hip, knee, tip', 'step cycle from ground covered; two sets of four, half a cycle apart'], ['claws', 'Claws', 'shoulder, elbow, finger', 'idle: open, shift and pinch on their own clock'], ['eyes', 'Eye stalks', 'base', 'idle: flick and fold'], ['shell', 'Shell', '-', 'small bob per step']] };
  PARTS.star = { sliders: ['stride', 'idle'], parts: [['arms', 'Arms, spines or foot', 'base', 'step wave from ground covered'], ['body', 'Body', '-', 'glides']] };
  for (const k in PARTS) Object.assign(MOTION[k], PARTS[k]);

  // ---- the crab's genes ----
  const CRAB = {
    numbers: [
      ['width', 'Shell width', 1, 1.75, 1.35], ['front', 'Front roundness', 0, 1, .5], ['teeth', 'Edge teeth', 0, 1, .4], ['spine', 'Side spines', 0, 1, .2],
      ['dome', 'Dome', .15, .6, .34], ['lumps', 'Lumps', 0, 1, .3],
      ['clawSize', 'Claw size', .6, 1.8, 1], ['clawAsym', 'One big claw', 0, 1, 0], ['finger', 'Finger length', .5, 1.5, 1], ['arm', 'Arm reach', .7, 1.4, 1],
      ['leg', 'Leg length', .6, 1.5, 1], ['legThick', 'Leg thickness', .6, 1.7, 1], ['paddle', 'Swimming paddles', 0, 1, 0],
      ['eyeSize', 'Eye size', .6, 1.8, 1], ['stalk', 'Eye stalks', .3, 2.2, 1],
      ['scale', 'Mark size', .4, 2.2, 1], ['density', 'Mark density', 0, 1, .6], ['outline', 'Mark outline', 0, 1, .5], ['rim', 'Coloured rim', 0, 1, .4],
      ['bands', 'Leg bands', 0, 8, 3], ['gloss', 'Wet shine', 0, 1, .5], ['glow', 'Glow', 0, 1, 0],
    ],
    choices: { pattern: ['spots', 'blotch', 'cobble', 'plates', 'maze', 'mottle', 'plain'], legMarks: ['bands', 'spots', 'plain'] },
    colours: [['base', 'Shell'], ['mark', 'Marks'], ['edge', 'Outline / rim'], ['pale', 'Pale'], ['claw', 'Claws'], ['tip', 'Finger tips'], ['legs', 'Legs'], ['eye', 'Eyes']],
  };
  const defaults = () => {
    const g = { kind: 'crab', seed: 1, pattern: 'spots', legMarks: 'bands', base: '#f3e2c4', mark: '#d8452a', edge: '#8a2a1c', pale: '#fff6e4', claw: '#f3e2c4', tip: '#fff9ee', legs: '#f0dcc0', eye: '#1a1410' };
    for (const [k, , , , d] of CRAB.numbers) g[k] = d;
    return g;
  };
  // Crabs drawn from life, to check the engine against photographs.
  const presets = {
    'Red-spotted': { ...defaults(), seed: 11, pattern: 'spots', width: 1.3, teeth: .25, spine: 0, dome: .36, lumps: .1, scale: .8, density: .95, outline: 0, rim: 0, clawSize: 1.15, finger: 1.2, legMarks: 'spots', bands: 0, base: '#f4e6cf', mark: '#d9502e', edge: '#b23a22', pale: '#fff8ea', tip: '#fffdf5', legs: '#f4e6cf', eye: '#3a4a2a' },
    'Calico': { ...defaults(), seed: 23, pattern: 'blotch', width: 1.42, front: .8, teeth: .1, spine: 0, dome: .46, lumps: .15, scale: 1.25, density: .7, outline: .9, rim: .5, clawSize: 1.25, finger: .8, legMarks: 'bands', bands: 4, base: '#f6dfa0', mark: '#f09a2c', edge: '#c8501a', pale: '#fff3cc', claw: '#f6dfa0', tip: '#7a3a14', legs: '#f6dfa0', eye: '#2a1a10' },
    'Violet reef': { ...defaults(), seed: 5, pattern: 'mottle', width: 1.25, teeth: .15, spine: .1, dome: .28, lumps: .5, scale: .7, density: .5, outline: .2, rim: .9, clawSize: 1.55, finger: 1.3, arm: 1.2, legMarks: 'bands', bands: 3, glow: .5, base: '#2a2a5a', mark: '#3a4a2a', edge: '#b04af0', pale: '#3a3a70', claw: '#34306a', tip: '#e8e0c8', legs: '#2c2c60', eye: '#0a0a12' },
    'Mosaic': { ...defaults(), seed: 31, pattern: 'cobble', width: 1.18, front: .7, teeth: .1, spine: 0, dome: .4, lumps: .05, scale: .75, density: 1, outline: .4, rim: .2, clawSize: 1.4, finger: 1.25, legMarks: 'plain', bands: 0, base: '#f6b8c8', mark: '#e0607a', edge: '#c84a60', pale: '#ffe9d6', claw: '#f2c070', tip: '#f0a030', legs: '#f0b060', eye: '#3a2020' },
    'Harlequin': { ...defaults(), seed: 47, pattern: 'plates', width: 1.3, teeth: .3, spine: .25, dome: .32, lumps: .35, scale: 1.1, density: .7, outline: 1, rim: .6, clawSize: 1.05, finger: 1.1, paddle: 1, legMarks: 'bands', bands: 2, base: '#f2e8ea', mark: '#fbf6f4', edge: '#8a3a3a', pale: '#fffafa', claw: '#f0e0e2', tip: '#2a1a1a', legs: '#cfe0ee', eye: '#20242a' },
    'Lava': { ...defaults(), seed: 59, pattern: 'maze', width: 1.45, teeth: .2, spine: 0, dome: .3, lumps: .3, scale: .9, density: .8, outline: .3, rim: .3, clawSize: 1.1, finger: .9, legMarks: 'spots', bands: 0, base: '#b8281c', mark: '#f6d8b0', edge: '#6a120c', pale: '#f8e0c0', claw: '#c84a24', tip: '#1a0c0a', legs: '#d87a34', eye: '#1a0c0a' },
  };

  // ---- shell outline ----
  // Angle 0 is the front. Returns [x, z] on the rim for a shell of half length 1.
  function rim(g, th) {
    const c = Math.cos(th), s = Math.sin(th), a = Math.abs(th > Math.PI ? th - TAU : th);
    const e = lerp(2.6, 2, g.front);                                           // squarer or rounder front
    let x = Math.sign(c) * Math.abs(c) ** (2 / e), z = Math.sign(s) * Math.abs(s) ** (2 / e) * g.width;
    if (c < 0) { z *= 1 + c * .32; x *= .92; }                                  // narrower behind
    let k = 1;
    if (a > .28 && a < 1.5) k += g.teeth * .05 * Math.max(0, Math.sin((a - .28) * 15.5)) ** .6;   // teeth along the front sides
    if (a < .26) k += g.teeth * .025 * Math.max(0, Math.cos(a * 36));           // little teeth between the eyes
    k += g.spine * .22 * Math.exp(-(((a - 1.5) / .07) ** 2));                   // one long spine at the widest point
    return [x * k, z * k];
  }
  function shellPoint(g, rho, th) {
    const [rx, rz] = rim(g, th), x = rx * rho, z = rz * rho;
    const h = (1 - rho ** 2.6) ** .55;
    const lump = g.lumps * .2 * (Math.cos(x * 7.5 + .6) * Math.cos(Math.abs(z) * 6.2 / g.width + .4) + .5 * Math.cos(x * 15) * Math.cos(Math.abs(z) * 13 / g.width)) * (1 - rho * rho);
    return [x, g.dome * 1.45 * (h + lump * h), z];                              // a crab's back is a deep box, not a plate
  }

  // ---- painting the skin ----
  function paintShell(g, S = 512) {
    const c = document.createElement('canvas'); c.width = c.height = S;
    const x = c.getContext('2d'), rnd = rng(g.seed * 7919 + 13), W = S / 2;
    // The canvas is the shell seen from above: front at the top, the animal's midline down the middle.
    x.fillStyle = g.pattern === 'cobble' || g.pattern === 'maze' ? g.mark : g.base; x.fillRect(0, 0, S, S);
    const blob = (cx, cy, r, wob = .28, n = 9) => {
      const pts = []; for (let i = 0; i < n; i++) { const a = i / n * TAU, rr = r * (1 - wob + rnd() * wob * 2); pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * (.8 + rnd() * .4)]); }
      x.beginPath();
      for (let i = 0; i <= n; i++) { const p = pts[i % n], q = pts[(i + 1) % n], m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; if (!i) x.moveTo(m[0], m[1]); else x.quadraticCurveTo(p[0], p[1], m[0], m[1]); }
      x.closePath();
    };
    const sc = g.scale, line = S * .012 * g.outline;
    if (g.pattern === 'spots') {
      const sp = S * .062 * sc;
      for (let j = -1; j * sp * .87 < S + sp; j++) for (let i = -1; i * sp < W + sp; i++) {
        if (rnd() > .35 + g.density * .65) continue;
        const cx = i * sp + (j & 1) * sp * .5 + (rnd() - .5) * sp * .35, cy = j * sp * .87 + (rnd() - .5) * sp * .35, r = sp * (.2 + rnd() * .16);
        x.beginPath(); x.arc(cx, cy, r, 0, TAU); x.fillStyle = g.mark; x.fill();
        if (line > .3) { x.lineWidth = line; x.strokeStyle = g.edge; x.stroke(); }
      }
    } else if (g.pattern === 'blotch') {
      const n = Math.round(4 + g.density * 11);
      for (let i = 0; i < n; i++) {
        const cx = rnd() * W * 1.05, cy = S * (.06 + rnd() * .9), r = S * (.035 + rnd() * .075) * sc;
        blob(cx, cy, r); x.fillStyle = g.mark; x.fill();
        if (line > .3) { x.lineWidth = line * 1.5; x.strokeStyle = g.edge; x.stroke(); }
        x.globalAlpha = .35; blob(cx - r * .15, cy - r * .15, r * .55, .2); x.fillStyle = g.pale; x.fill(); x.globalAlpha = 1;
      }
      for (let i = 0; i < n; i++) { const cx = rnd() * W, cy = rnd() * S, r = S * .012 * sc; x.beginPath(); x.arc(cx, cy, r, 0, TAU); x.fillStyle = g.mark; x.fill(); if (line > .3) { x.lineWidth = line; x.strokeStyle = g.edge; x.stroke(); } }
    } else if (g.pattern === 'cobble') {
      const sp = S * .05 * sc;
      for (let j = -1; j * sp * .87 < S + sp; j++) for (let i = -1; i * sp < W + sp; i++) {
        const cx = i * sp + (j & 1) * sp * .5 + (rnd() - .5) * sp * .22, cy = j * sp * .87 + (rnd() - .5) * sp * .22, r = sp * (.36 + rnd() * .1);
        blob(cx, cy, r, .12, 7); x.fillStyle = blend(g.base, g.pale, rnd() * .6); x.fill();
      }
    } else if (g.pattern === 'plates') {
      // A few large plates, each ringed with the outline colour, the way a harlequin crab is put together.
      const rows = [[.16, .2, .11], [.5, .16, .1], [.2, .42, .13], [.62, .4, .12], [.38, .64, .13], [.8, .62, .08], [.2, .84, .09], [.6, .84, .1]];
      for (const [u, v, r] of rows) {
        if (rnd() > .4 + g.density * .6) continue;
        const cx = u * W, cy = v * S, rr = r * S * sc * (.85 + rnd() * .3);
        blob(cx, cy, rr, .16, 8); x.fillStyle = g.mark; x.fill(); x.lineWidth = Math.max(2, line * 2.2); x.strokeStyle = g.edge; x.stroke();
      }
      blob(W, S * .3, S * .09 * sc, .1, 8); x.fillStyle = g.mark; x.fill(); x.lineWidth = Math.max(2, line * 2.2); x.strokeStyle = g.edge; x.stroke();
    } else if (g.pattern === 'maze') {
      x.lineCap = 'round'; x.lineJoin = 'round';
      const n = Math.round(120 + g.density * 380);
      for (let i = 0; i < n; i++) {
        let px = rnd() * W * 1.05, py = rnd() * S, a = rnd() * TAU;
        x.beginPath(); x.moveTo(px, py);
        for (let k = 0; k < 4 + rnd() * 5; k++) { a += (rnd() - .5) * 2.2; px += Math.cos(a) * S * .018 * sc; py += Math.sin(a) * S * .018 * sc; x.lineTo(px, py); }
        x.lineWidth = S * (.006 + rnd() * .007) * sc; x.strokeStyle = blend(g.base, g.mark, .08 + rnd() * .2); x.globalAlpha = 1; x.stroke();
      }
      x.globalAlpha = .9;
      for (let i = 0; i < n * .5; i++) { const cx = rnd() * W, cy = rnd() * S; x.beginPath(); x.arc(cx, cy, S * .012 * sc * (.5 + rnd()), 0, TAU); x.fillStyle = g.base; x.fill(); }
      x.globalAlpha = 1;
    } else if (g.pattern === 'mottle') {
      const n = Math.round(200 + g.density * 900);
      for (let i = 0; i < n; i++) {
        const cx = rnd() * W * 1.05, cy = rnd() * S, r = S * (.006 + rnd() * .02) * sc;
        x.globalAlpha = .25 + rnd() * .5; blob(cx, cy, r, .3, 6); x.fillStyle = rnd() < .55 ? g.mark : rnd() < .5 ? g.pale : g.edge; x.fill();
      }
      x.globalAlpha = 1;
    }
    // Brush strokes fanning out from the middle of the back, so the skin is painted and not printed.
    x.lineCap = 'round';
    for (let i = 0; i < 320; i++) {
      const px = rnd() * W, py = rnd() * S, a = Math.atan2(py - S * .5, px - W) + (rnd() - .5) * .9, len = S * (.02 + rnd() * .05);
      x.beginPath(); x.moveTo(px, py); x.quadraticCurveTo(px + Math.cos(a + .4) * len * .5, py + Math.sin(a + .4) * len * .5, px + Math.cos(a) * len, py + Math.sin(a) * len);
      x.lineWidth = S * (.004 + rnd() * .012); x.strokeStyle = rnd() < .5 ? '#1a0e0a' : '#fff8ee'; x.globalAlpha = .06 + rnd() * .13; x.stroke();
    }
    x.globalAlpha = 1;
    // Grain, so no area is one flat colour.
    for (let i = 0; i < 1500; i++) { x.globalAlpha = .05 + rnd() * .07; x.fillStyle = rnd() < .5 ? '#000' : '#fff'; x.fillRect(rnd() * W, rnd() * S, 1.5, 1.5); }
    x.globalAlpha = 1;
    // Mirror the left half onto the right: a crab is the same on both sides.
    x.save(); x.translate(S, 0); x.scale(-1, 1); x.drawImage(c, 0, 0, W, S, 0, 0, W, S); x.restore();
    // The grooves every crab has: an H across the middle of the back, and a seam down the rear.
    const uv = (px, pz) => [W + pz / (g.width * 1.3) * W, S / 2 - px / 1.15 * (S / 2)];
    x.lineCap = 'round'; x.strokeStyle = 'rgba(20,10,10,.28)'; x.lineWidth = S * .008;
    for (const s of [1, -1]) {
      x.beginPath(); x.moveTo(...uv(.34, .12 * s)); x.quadraticCurveTo(...uv(.05, .34 * s * g.width), ...uv(-.02, .16 * s)); x.quadraticCurveTo(...uv(-.3, .26 * s * g.width), ...uv(-.62, .2 * s * g.width)); x.stroke();
      x.beginPath(); x.moveTo(...uv(.1, .5 * s * g.width)); x.quadraticCurveTo(...uv(.2, .72 * s * g.width), ...uv(.42, .78 * s * g.width)); x.stroke();
    }
    x.beginPath(); x.moveTo(...uv(-.02, .16)); x.lineTo(...uv(-.02, -.16)); x.stroke();
    // Shade toward the rim, then the coloured rim itself.
    const path = k => { x.beginPath(); for (let i = 0; i <= 160; i++) { const r = rim(g, i / 160 * TAU), p = uv(r[0] * k, r[1] * k); i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1]); } x.closePath(); };
    x.lineJoin = 'round';
    for (let i = 0; i < 6; i++) { path(.99 - i * .03); x.strokeStyle = 'rgba(30,14,10,' + (.16 - i * .025) + ')'; x.lineWidth = S * .05; x.stroke(); }
    if (g.rim > .02) { path(.975); x.strokeStyle = g.edge; x.globalAlpha = Math.min(1, g.rim * 1.4); x.lineWidth = S * (.012 + g.rim * .03); x.stroke(); x.globalAlpha = 1; }
    // A pale sheen across the front of the dome.
    const sheen = x.createRadialGradient(W, S * .36, S * .02, W, S * .4, S * .42);
    sheen.addColorStop(0, 'rgba(255,255,255,.2)'); sheen.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = sheen; x.fillRect(0, 0, S, S);
    c.userData = { uv };
    return c;
  }
  // Limbs: the canvas runs along the limb from top to bottom.
  function paintLimb(g, base, S = 128) {
    const c = document.createElement('canvas'); c.width = S; c.height = S * 2;
    const x = c.getContext('2d'), rnd = rng(g.seed * 104729 + hashOf(base)), H = S * 2;
    x.fillStyle = base; x.fillRect(0, 0, S, H);
    if (g.legMarks === 'bands' && g.bands >= 1) {
      const n = Math.round(g.bands);
      for (let i = 0; i < n; i++) {
        const y = (i + .5) / n * H, h = H / n * .34;
        x.fillStyle = g.mark; x.fillRect(0, y - h / 2, S, h);
        if (g.outline > .1) { x.fillStyle = g.edge; x.fillRect(0, y - h / 2 - 2, S, 2 + g.outline * 3); x.fillRect(0, y + h / 2 - g.outline * 3, S, 2 + g.outline * 3); }
      }
    } else if (g.legMarks === 'spots') {
      const sp = S * .2 * g.scale;
      for (let j = 0; j * sp < H + sp; j++) for (let i = 0; i * sp < S + sp; i++) {
        if (rnd() > .4 + g.density * .6) continue;
        x.beginPath(); x.arc(i * sp + (j & 1) * sp * .5 + (rnd() - .5) * sp * .3, j * sp + (rnd() - .5) * sp * .3, sp * (.2 + rnd() * .14), 0, TAU); x.fillStyle = g.mark; x.fill();
      }
    }
    x.lineCap = 'round';
    for (let i = 0; i < 90; i++) {
      const px = rnd() * S, py = rnd() * H, len = S * (.15 + rnd() * .4);
      x.beginPath(); x.moveTo(px, py); x.lineTo(px + (rnd() - .5) * S * .08, py + len);
      x.lineWidth = S * (.01 + rnd() * .03); x.strokeStyle = rnd() < .5 ? '#1a0e0a' : '#fff8ee'; x.globalAlpha = .05 + rnd() * .1; x.stroke();
    }
    for (let i = 0; i < 500; i++) { x.globalAlpha = .05 + rnd() * .06; x.fillStyle = rnd() < .5 ? '#000' : '#fff'; x.fillRect(rnd() * S, rnd() * H, 1.5, 1.5); }
    x.globalAlpha = 1;
    const shade = x.createLinearGradient(0, 0, S, 0);
    shade.addColorStop(0, 'rgba(0,0,0,.22)'); shade.addColorStop(.3, 'rgba(0,0,0,0)'); shade.addColorStop(.7, 'rgba(255,255,255,.06)'); shade.addColorStop(1, 'rgba(0,0,0,.22)');
    x.fillStyle = shade; x.fillRect(0, 0, S, H);
    return c;
  }

  // ---- the body ----
  // T is three.js. opts.material(kind, { map, color, gloss, glow }) may supply the material (the game sends its water material).
  function crab(T, genes, opts = {}) {
    const g = { ...defaults(), ...genes }, K = .17;                             // half the shell's length, in body units
    const group = new T.Group(), disposables = [], materials = [];
    const tex = canvas => { const t = new T.CanvasTexture(canvas); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; disposables.push(t); return t; };
    const mat = (kind, p) => {
      const m = opts.material ? opts.material(kind, p) : new T.MeshLambertMaterial({ map: p.map || null, color: p.color || '#ffffff' });
      materials.push(m); return m;
    };
    const shellMap = tex(paintShell(g)), legMap = tex(paintLimb(g, g.legs)), clawMap = tex(paintLimb({ ...g, legMarks: g.pattern === 'spots' || g.pattern === 'blotch' || g.pattern === 'cobble' ? 'spots' : 'plain', scale: g.scale * (g.pattern === 'blotch' ? 1.6 : 1) }, g.claw));
    const shellMat = mat('shell', { map: shellMap, gloss: g.gloss, glow: g.glow }), legMat = mat('leg', { map: legMap, gloss: g.gloss * .7 }), clawMat = mat('claw', { map: clawMap, gloss: g.gloss });
    const paleMat = mat('pale', { color: g.pale, gloss: .2 }), tipMat = mat('tip', { color: g.tip, gloss: g.gloss }), legTip = mat('legtip', { color: blend(g.legs, g.edge, .55), gloss: .3 });
    const eyeMat = mat('eye', { color: g.eye, gloss: 1 }), sparkMat = new T.MeshBasicMaterial({ color: '#ffffff' }), jointMat = mat('joint', { color: blend(g.legs, g.edge, .12), gloss: .3 });
    materials.push(sparkMat);
    const geo = geometry => { disposables.push(geometry); return geometry; };
    const facet = geometry => { const f = geometry.index ? geometry.toNonIndexed() : geometry; if (f !== geometry) geometry.dispose(); f.computeVertexNormals(); return f; };
    const chip = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7 + g.seed) * 43758.5453; return v - Math.floor(v); };
    const mesh = (geometry, material, parent = group) => { const m = new T.Mesh(geo(facet(geometry)), material); m.castShadow = true; parent.add(m); return m; };

    // Shell: rings out from the middle of the back; the texture is laid on from straight above.
    const rings = 10, seg = 48, pos = [], uvs = [], idx = [];
    const map = paintShell.length && ((px, pz) => [.5 + pz / (g.width * 1.3) * .5, .5 + px / 1.15 * .5]);
    for (let r = 0; r <= rings; r++) for (let s = 0; s <= seg; s++) {
      const rho = (r / rings) ** .8, p = shellPoint(g, rho, s / seg * TAU), u = map(p[0], p[2]);
      if (r > 0 && r < rings) p[1] *= 1 + (chip(r, Math.min(s, seg - s)) - .5) * .09;      // each plane cut a little off true, the same on both sides
      pos.push(p[0] * K, p[1] * K, p[2] * K); uvs.push(u[0], u[1]);
    }
    for (let r = 0; r < rings; r++) for (let s = 0; s < seg; s++) { const a = r * (seg + 1) + s, b = a + seg + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
    const shellGeo = new T.BufferGeometry();
    shellGeo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); shellGeo.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2)); shellGeo.setIndex(idx); shellGeo.computeVertexNormals();
    const shell = mesh(shellGeo, shellMat);
    // Underside: a deep pale box with a flat breastplate, about as deep as the back is high.
    const under = [], uidx = [];
    for (let r = 0; r <= 8; r++) for (let s = 0; s <= 48; s++) { const rho = r / 8, q = rim(g, s / 48 * TAU); under.push(q[0] * rho * K * .985, -(.16 + g.dome * .5) * Math.pow(1 - rho * rho * rho, .6) * K - .001, q[1] * rho * K * .985); }
    for (let r = 0; r < 8; r++) for (let s = 0; s < 48; s++) { const a = r * 49 + s, b = a + 49; uidx.push(a, b, a + 1, b, b + 1, a + 1); }
    const underGeo = new T.BufferGeometry(); underGeo.setAttribute('position', new T.Float32BufferAttribute(under, 3)); underGeo.setIndex(uidx); underGeo.computeVertexNormals();
    mesh(underGeo, paleMat);
    const edge = (th, k = 1) => { const q = rim(g, th); return new T.Vector3(q[0] * K * k, 0, q[1] * K * k); };

    // A limb segment lying along +x from its joint, a little flattened front to back.
    const segment = (len, r0, r1, material, flat = .62) => { const s = new T.CylinderGeometry(r1, r0, len, 6, 1); s.rotateZ(-Math.PI / 2); s.translate(len / 2, 0, 0); s.scale(1, flat, 1); return s; };
    // A curved, tapering horn through three points: fingers, feet, spines.
    const horn = (pts, r0, flat = .6, n = 5) => {
      const hp = [], hi = [], ring = 5;
      for (let i = 0; i <= n; i++) {
        const t = i / n, a = (1 - t) * (1 - t), b = 2 * t * (1 - t), c = t * t, q = [0, 1, 2].map(k => a * pts[0][k] + b * pts[1][k] + c * pts[2][k]), r = r0 * (1 - t) ** .7 + .0005;
        for (let j = 0; j <= ring; j++) { const an = j / ring * TAU; hp.push(q[0], q[1] + Math.cos(an) * r * flat, q[2] + Math.sin(an) * r); }
      }
      for (let i = 0; i < n; i++) for (let j = 0; j < ring; j++) { const a = i * (ring + 1) + j, b = a + ring + 1; hi.push(a, a + 1, b, b, a + 1, b + 1); }
      const h = new T.BufferGeometry(); h.setAttribute('position', new T.Float32BufferAttribute(hp, 3)); h.setIndex(hi); h.computeVertexNormals();
      return h;
    };
    const point = (len, r, flat = .72) => { const s = new T.ConeGeometry(r, len, 10, 1); s.rotateZ(-Math.PI / 2); s.translate(len / 2, 0, 0); s.scale(1, 1, flat); return s; };
    const ball = (r, sx = 1, sy = 1, sz = 1) => { const s = new T.SphereGeometry(r, 7, 5); s.scale(sx, sy, sz); return s; };
    const pivot = (parent, x = 0, y = 0, z = 0) => { const p = new T.Group(); p.position.set(x, y, z); parent.add(p); return p; };

    // Walking legs: four a side, each hip, thigh, knee, shin, ankle and a curved pointed foot. Broad and flat, as a crab's are,
    // and splayed so the whole leg reads from above.
    const legs = [], thick = .024 * g.legThick;
    for (const side of [1, -1]) for (let i = 0; i < 4; i++) {
      const th = (1.6 + i * .34) * side, at = edge(th, .8), fan = (-.5 + i * .4), L = g.leg * [.94, 1.06, 1, .84][i] * .88, sweep = side * (.1 + i * .08);
      // The thigh climbs from under the rim to a knee about as high as the back, and the leg comes down steeply from there:
      // the arch a crab stands in.
      const hip = pivot(group, at.x, -.014, at.z); hip.rotation.y = -(side * (Math.PI / 2 + fan));
      const lift = pivot(hip); lift.rotation.z = .8;
      mesh(segment(.2 * L, thick * 1.2, thick, legMat), legMat, lift);
      const knee = pivot(lift, .2 * L); knee.rotation.z = -1.25; knee.rotation.y = -sweep;
      mesh(ball(thick * .98, 1, .66, 1), jointMat, knee);
      mesh(segment(.08 * L, thick * .95, thick * .88, legMat), legMat, knee);
      const shin = pivot(knee, .08 * L); shin.rotation.z = -.35; shin.rotation.y = -sweep;
      mesh(ball(thick * .86, 1, .66, 1), jointMat, shin);
      mesh(segment(.14 * L, thick * .86, thick * .62, legMat), legMat, shin);
      // Bristles along the back edge of the shin.
      for (let q = 0; q < 3; q++) { const h = mesh(horn([[0, 0, 0], [.009, 0, 0], [.02, 0, 0]], thick * .22, .6, 3), legTip, shin); h.position.set((.03 + q * .035) * L, 0, side * thick * .7); h.rotation.y = -side * 1.2; }
      const ankle = pivot(shin, .14 * L); ankle.rotation.z = -.35; ankle.rotation.y = -sweep * 1.4;
      if (g.paddle > .5 && i === 3) mesh(ball(.055 * L, 1, .14, .6), legMat, ankle).position.x = .05 * L;
      else mesh(horn([[0, 0, 0], [.06 * L, 0, 0], [.115 * L, -.012 * L, -side * .02 * L]], thick * .6, .62), legTip, ankle);
      legs.push({ hip, lift, knee, side, i, yaw: hip.rotation.y });
    }

    // Claws: shoulder, upper arm, elbow, wrist, a fat hand, and two curved fingers that lie flat and close on each other.
    const claws = [];
    for (const side of [1, -1]) {
      const size = g.clawSize * (side > 0 ? 1 + g.clawAsym * .95 : 1 - g.clawAsym * .3), at = edge(.9 * side, .8), A = g.arm;
      const shoulder = pivot(group, at.x, 0, at.z); shoulder.rotation.y = -(side * 1.15);
      const upper = pivot(shoulder); upper.rotation.z = .1;
      mesh(segment(.13 * A, .034 * size, .04 * size, clawMat, .7), clawMat, upper);
      const elbow = pivot(upper, .13 * A); elbow.rotation.y = side * 1.6;
      mesh(ball(.042 * size, 1.1, .78, 1), clawMat, elbow).position.x = .02 * size;
      const wrist = pivot(elbow, .055 * size); wrist.rotation.y = side * .3;
      const hand = mesh(ball(.062 * size, 1.45, .66, .9), clawMat, wrist); hand.position.x = .075 * size;
      // A crest of knuckles along the top of the hand.
      for (let q = 0; q < 4; q++) mesh(ball(.009 * size, 1.2, .9, 1), tipMat, wrist).position.set((.035 + q * .028) * size, .036 * size, side * .012 * size);
      const fl = .13 * size * g.finger, w = .026 * size;
      // The fixed finger is the outer one; the inner one swings on its knuckle.
      mesh(horn([[0, 0, 0], [fl * .55, 0, side * w * .5], [fl, 0, -side * w * 1.1]], .03 * size, .6), tipMat, wrist).position.set(.13 * size, -.004 * size, -side * w);
      const thumbPivot = pivot(wrist, .125 * size, .004 * size, side * w * .9);
      mesh(horn([[0, 0, 0], [fl * .55, 0, side * w * 1.0], [fl * .98, 0, -side * w * .3]], .027 * size, .6), tipMat, thumbPivot);
      for (let k = 0; k < 4; k++) mesh(ball(.0055 * size), paleMat, wrist).position.set(.15 * size + k * fl * .15, 0, -side * w * (.55 - k * .1));
      claws.push({ shoulder, elbow, thumb: thumbPivot, side, yaw: shoulder.rotation.y, bend: elbow.rotation.y });
    }

    // Eyes on stalks, with a spark in each; two feelers between them.
    const eyes = [];
    for (const side of [1, -1]) {
      const at = edge(.34 * side, .93), stalk = pivot(group, at.x, g.dome * K * .3, at.z); stalk.rotation.z = -.5; stalk.rotation.y = -side * .3;
      const len = .03 * g.stalk, r = .017 * g.eyeSize;
      mesh(new T.CylinderGeometry(.006, .008, len, 8).translate(0, len / 2, 0), jointMat, stalk);
      mesh(ball(r, 1, 1.15, 1), eyeMat, stalk).position.y = len + r * .6;
      mesh(ball(r * .28), sparkMat, stalk).position.set(r * .5, len + r * 1.2, side * r * .3);
      eyes.push({ stalk, side });
      const feeler = mesh(new T.CylinderGeometry(.0015, .003, .05, 5).translate(0, .025, 0), jointMat); feeler.position.set(K * .98, g.dome * K * .1, side * K * .1); feeler.rotation.z = -1.1; feeler.rotation.x = side * .4;
    }
    // Mouth plates under the front edge.
    mesh(new T.BoxGeometry(.03, .016, .07), paleMat).position.set(K * .86, -.01, 0);
    // Real spines where the rim has teeth, one long one at the widest point, and knobs on the back: the same on both sides.
    const knobMat = mat('knob', { color: blend(g.base, g.edge, .32), gloss: g.gloss }), spineMat = mat('spine', { color: blend(g.base, g.pale, .55), gloss: g.gloss }), rs = rng(g.seed * 31 + 3);
    const spike = (th, len, r) => { const a = edge(th, .97), b = edge(th, 1.1), sp = pivot(group, a.x, .003, a.z); sp.rotation.y = -Math.atan2(b.z - a.z, b.x - a.x + .006); mesh(horn([[0, 0, 0], [len * .5, .002, 0], [len, 0, 0]], r, .55, 4), spineMat, sp); };
    if (g.teeth > .15) for (let k = 0; k < 5; k++) for (const side of [1, -1]) spike((.42 + k * .21) * side, .014 + g.teeth * .022, .009 + g.teeth * .006);
    if (g.spine > .1) for (const side of [1, -1]) spike(1.5 * side, .03 + g.spine * .075, .012 + g.spine * .008);
    for (let k = 0, n = Math.round(g.lumps * 10); k < n; k++) {
      const rho = .22 + rs() * .58, th = rs() * Math.PI, r = .007 + rs() * .009;
      for (const side of [1, -1]) { const q = shellPoint(g, rho, th * side); mesh(ball(r, 1, .7, 1), knobMat).position.set(q[0] * K, q[1] * K, q[2] * K); }
    }

    let walked = 0, gait = 0;
    return {
      group, shell, materials, genes: g,
      // walk: 0 standing .. 1 hurrying. Each call advances the animal's own clock.
      // A crab goes sideways (the game turns it so that -z leads). The legs do not swing fore and aft: each works in its own
      // plane, out from the body and back. The four leading legs reach out, plant and pull the body to them by bending;
      // the four trailing legs plant close in and push by straightening. Neighbours on a side step in turn and each leg is
      // opposite in step to its partner across the body (the alternating tetrapod), so four feet are always down. A foot
      // is lifted only on its way back to where the next step starts.
      update(dt, { walk = 0, time = 0 } = {}) {
        walked += dt * (2.4 + walk * 9) * (walk > .02 ? 1 : 0);
        gait += ((walk > .02 ? Math.min(1, .35 + walk * 2) : 0) - gait) * (1 - Math.exp(-dt * 8));
        const w = gait;
        for (const leg of legs) {
          const ph = walked + (leg.i % 2 ? Math.PI : 0) + (leg.side > 0 ? 0 : Math.PI), sn = Math.sin(ph), up = Math.max(0, -sn);
          // reach: +1 foot far out, -1 foot drawn in. Feet on the ground (sn > 0) move against the way the crab is going.
          const reach = (leg.side < 0 ? 1 : -1) * Math.cos(ph) * w, air = up * up * (3 - 2 * up) * w;
          leg.hip.rotation.y = leg.yaw + Math.cos(ph) * .05 * w * (leg.i - 1.5) + Math.sin(time * .6 + leg.i) * .015;
          leg.lift.rotation.z = .8 - reach * .22 + air * .26 + Math.sin(time * 1.1 + leg.i * 1.7) * .012;
          leg.knee.rotation.z = -1.25 + reach * .4 - air * .12;
        }
        // Claws are carried folded in front of the face; in a hurry they are drawn in tighter. The fingers work now and then.
        for (const c of claws) {
          c.shoulder.rotation.y = c.yaw + Math.sin(time * .7 + c.side) * .07 * (1 - w * .6) + c.side * .1 * w;
          c.elbow.rotation.y = c.bend + Math.sin(time * .5 + c.side * 2) * .08 * (1 - w * .6) + c.side * .12 * w;
          c.thumb.rotation.y = c.side * (.12 + .45 * Math.max(0, Math.sin(time * 1.3 + c.side * 2.2)) ** 3);
        }
        for (const e of eyes) e.stalk.rotation.z = -.5 + Math.sin(time * 2.3 + e.side) * .05 + (Math.sin(time * .37 + e.side * 3) > .96 ? .5 : 0);
        // The body rides level, dipping a little twice a stride as the sets change over, and leans into the way it is going.
        group.position.y = Math.sin(time * 1.8) * .003 + (1 - Math.abs(Math.cos(walked))) * .005 * w;
        group.rotation.x = -.05 * w + Math.sin(walked * 2) * .012 * w;
      },
      dispose() { for (const d of disposables) d.dispose(); for (const m of materials) m.dispose(); },
    };
  }

  // ---- making new ones ----
  function randomCrab(seed) {
    const r = rng(seed * 2654435761 >>> 0), g = defaults(), pick = list => list[Math.floor(r() * list.length)];
    g.seed = seed;
    for (const [k, , lo, hi] of CRAB.numbers) g[k] = lerp(lo, hi, r());
    g.width = 1.1 + r() * .45; g.dome = .24 + r() * .24; g.clawSize = .8 + r() * .8; g.clawAsym = r() < .15 ? .5 + r() * .5 : 0; g.paddle = r() < .2 ? 1 : 0;
    g.spine = r() < .3 ? r() : 0; g.glow = r() < .2 ? r() * .8 : 0; g.leg = .8 + r() * .5; g.legThick = .8 + r() * .6; g.eyeSize = .8 + r() * .7; g.stalk = .6 + r() * 1; g.scale = .6 + r() * 1.1;
    g.pattern = pick(CRAB.choices.pattern); g.legMarks = pick(CRAB.choices.legMarks); g.bands = Math.round(1 + r() * 4);
    const h = r(), far = h + .35 + r() * .3, scheme = Math.floor(r() * 4);
    if (scheme === 0) Object.assign(g, { base: hex(h, .5, .86), mark: hex(far, .8, .5), edge: hex(far, .75, .3), pale: hex(h, .5, .95), legs: hex(h, .45, .82), claw: hex(h, .5, .84), tip: hex(h, .3, .96) });
    else if (scheme === 1) Object.assign(g, { base: hex(h, .5, .2), mark: hex(far, .5, .32), edge: hex(h + .12, .95, .6), pale: hex(h, .4, .34), legs: hex(h, .5, .22), claw: hex(h + .04, .55, .26), tip: hex(far, .3, .85), glow: .4 + r() * .5, rim: .7 + r() * .3 });
    else if (scheme === 2) Object.assign(g, { base: hex(h, .8, .5), mark: hex(h + .08, .9, .36), edge: hex(h + .5, .6, .2), pale: hex(h - .04, .8, .82), legs: hex(far, .6, .6), claw: hex(h + .05, .85, .55), tip: hex(h, .2, .12) });
    else Object.assign(g, { base: hex(h, .25, .7), mark: hex(far, .6, .45), edge: hex(far + .05, .5, .22), pale: hex(h, .2, .9), legs: hex(h + .5, .4, .78), claw: hex(h, .3, .74), tip: hex(far, .5, .25) });
    g.eye = r() < .7 ? '#16110e' : hex(r(), .8, .5);
    return g;
  }
  // The same animal, nudged: shape drifts a little, colours shift in hue, now and then the pattern changes.
  function mutate(genes, amount = .25, seed = 1) {
    const spec = kindOf(genes).spec, r = rng(seed * 40503 + 7), g = { ...genes, seed: Math.floor(r() * 1e6) };
    for (const [k, , lo, hi] of spec.numbers) if (r() < .7) g[k] = clamp(g[k] + (r() - .5) * (hi - lo) * amount, lo, hi);
    if (g.kind === 'serpent') g.fins = genes.fins; else { g.paddle = genes.paddle; g.clawAsym = r() < amount * .3 ? r() : genes.clawAsym; }
    if (r() < amount) g.pattern = spec.choices.pattern[Math.floor(r() * spec.choices.pattern.length)];
    const turn = (r() - .5) * amount * 1.2;
    for (const [k] of spec.colours) {
      const [R, G, B] = rgb(g[k]).map(v => v / 255), mx = Math.max(R, G, B), mn = Math.min(R, G, B), l = (mx + mn) / 2, d = mx - mn;
      if (d < .02) continue;
      const s = d / (1 - Math.abs(2 * l - 1)), h = (mx === R ? ((G - B) / d + 6) % 6 : mx === G ? (B - R) / d + 2 : (R - G) / d + 4) / 6;
      g[k] = hex(((h + turn) % 1 + 1) % 1, clamp(s, 0, 1), clamp(l + (r() - .5) * amount * .2, .04, .97));
    }
    return g;
  }
  // Genes for a species the game already has: its four colours, its name's quirks, and a seed from its id.
  function crabFor(id, palette, quirks = {}) {
    const g = randomCrab(hashOf(id) % 100000);
    if (palette && palette.length >= 4) {
      const [base, dark, light, accent] = palette;
      Object.assign(g, { base, mark: accent, edge: dark, pale: light, legs: blend(base, light, .35), claw: blend(base, accent, .25), tip: light, glow: 0 });
    }
    if (quirks.fiddler) g.clawAsym = 1;
    if (quirks.bigclaw) g.clawSize = 1.6;
    if (quirks.long) { g.leg = 1.45; g.width = 1.1; g.legThick = .7; }
    return g;
  }


  // =====================================================================================================================
  // Serpent: a long jointed body with a painted skin, a head with a jaw that opens, hood, crest, horns, whiskers, fins.
  // =====================================================================================================================
  const SERPENT = {
    numbers: [
      ['length', 'Length', .8, 2.2, 1.5], ['girth', 'Girth', .6, 1.7, 1], ['taper', 'Tail taper', .2, 1, .7], ['head', 'Head size', .7, 1.7, 1.15], ['snout', 'Snout length', .3, 1.6, .9],
      ['hood', 'Hood', 0, 1.6, .9], ['crest', 'Crest height', 0, 1.6, .7], ['horn', 'Horns', 0, 1.6, .5], ['whisker', 'Whiskers', 0, 1.6, .8], ['fang', 'Fangs', 0, 1.5, .5],
      ['fins', 'Fin pairs', 0, 3, 1], ['finSize', 'Fin size', .5, 1.8, 1], ['tailFan', 'Tail fan', 0, 1.7, .8], ['eyeSize', 'Eye size', .6, 1.8, 1], ['coil', 'Coil', .2, 1.5, .8],
      ['scale', 'Mark size', .5, 2, 1], ['density', 'Mark count', .3, 1.8, 1], ['outline', 'Outline', 0, 1, .6], ['plates', 'Belly plates', 0, 1, .7], ['gloss', 'Gloss', 0, 1, .4], ['glow', 'Glow', 0, 1, 0]],
    choices: { pattern: ['koi', 'tiger', 'bands', 'diamonds', 'rings', 'speckle', 'plain'], crestKind: ['sail', 'spines', 'ribbon'] },
    labels: { pattern: 'Skin marks', crestKind: 'Crest' },
    colours: [['base', 'Skin'], ['mark', 'Marks'], ['mark2', 'Second marks'], ['edge', 'Outline'], ['belly', 'Belly'], ['fin', 'Fins'], ['bone', 'Horns / teeth'], ['eye', 'Eyes']],
  };
  const serpentDefaults = () => {
    const g = { kind: 'serpent', seed: 1, pattern: 'koi', crestKind: 'sail', base: '#f4efe6', mark: '#e2542a', mark2: '#1c1a1e', edge: '#3a1d16', belly: '#fff8ea', fin: '#f08a4a', bone: '#fff4dc', eye: '#f2c230' };
    for (const [k, , , , d] of SERPENT.numbers) g[k] = d;
    return g;
  };
  const serpentPresets = {
    'Koi cobra': { ...serpentDefaults(), seed: 4 },
    'Tiger eel': { ...serpentDefaults(), seed: 9, pattern: 'tiger', crestKind: 'spines', base: '#f09a2c', mark: '#1d1512', mark2: '#fff0d0', edge: '#1d1512', belly: '#fde9c4', fin: '#c8501c', bone: '#fff4dc', eye: '#e8f060', hood: .1, fang: 1.3, horn: 0, whisker: .3, crest: 1, length: 1.7, girth: 1.1, fins: 1, density: 1.2 },
    'Reef ribbon': { ...serpentDefaults(), seed: 14, pattern: 'bands', crestKind: 'ribbon', base: '#2a5fd0', mark: '#ffd23a', mark2: '#0e1c4a', edge: '#0e1c4a', belly: '#bfe0ff', fin: '#ffd23a', bone: '#ffffff', eye: '#ff7a3a', hood: 0, fang: 0, horn: 0, whisker: 1.2, crest: 1.3, length: 2, girth: .7, fins: 0, tailFan: 1.3, taper: .9, coil: 1.2 },
    'Abyss wyrm': { ...serpentDefaults(), seed: 21, pattern: 'rings', crestKind: 'spines', base: '#161a2c', mark: '#3df0e0', mark2: '#0a0c16', edge: '#3df0e0', belly: '#2a3050', fin: '#2bd0c8', bone: '#bff8f0', eye: '#3df0e0', hood: .4, fang: 1.5, horn: 1.4, whisker: 1.4, crest: .9, length: 1.9, girth: 1.2, glow: .8, fins: 2, outline: .3 },
    'Moss adder': { ...serpentDefaults(), seed: 33, pattern: 'diamonds', crestKind: 'sail', base: '#7a9a3a', mark: '#2e4a1e', mark2: '#e8d88a', edge: '#1e2e14', belly: '#e8e2b0', fin: '#b8c85a', bone: '#f4ecc8', eye: '#ff5a2a', hood: 1.4, fang: .8, horn: .8, whisker: 0, crest: .4, length: 1.3, girth: 1.3, fins: 0, tailFan: 0, taper: 1 },
  };

  // The skin, unrolled: along the body left to right, the ridge of the back at the top edge, the belly in the middle; the
  // lower half is the mirror of the upper, so both flanks match.
  function paintSkin(g, W = 1024, H = 256) {
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const x = c.getContext('2d'), rnd = rng(g.seed * 7919 + 11), H2 = H / 2, sc = g.scale, n = v => Math.max(1, Math.round(v * g.density));
    x.fillStyle = g.base; x.fillRect(0, 0, W, H); x.lineJoin = 'round';
    const edge = () => { if (g.outline > .05) { x.lineWidth = 1.5 + g.outline * 4; x.strokeStyle = g.edge; x.stroke(); } };
    const blob = (cx, cy, rx, ry, colour) => {
      const k = 10, rad = []; for (let i = 0; i < k; i++) rad.push(.68 + rnd() * .5);
      x.beginPath(); for (let i = 0; i <= k; i++) { const a = i / k * TAU, r = rad[i % k]; x[i ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * rx * r, cy + Math.sin(a) * ry * r); }
      x.closePath(); x.fillStyle = colour; x.fill(); edge();
    };
    const poly = (pts, colour) => { x.beginPath(); pts.forEach((p, i) => x[i ? 'lineTo' : 'moveTo'](p[0], p[1])); x.closePath(); x.fillStyle = colour; x.fill(); edge(); };
    if (g.pattern === 'koi') {
      for (let i = 0, m = n(11); i < m; i++) blob(W * (.1 + .88 * (i + rnd() * .6) / m), rnd() < .6 ? rnd() * H2 * .22 : H2 * (.2 + rnd() * .42), W * .03 * sc * (.6 + rnd()), H2 * .3 * sc * (.6 + rnd() * .8), rnd() < .62 ? g.mark : g.mark2);
    } else if (g.pattern === 'tiger') {
      for (let i = 0, m = n(26); i < m; i++) {
        const cx = W * (.08 + .9 * i / m), wd = W * .012 * sc * (.7 + rnd() * .6), len = H2 * (.42 + rnd() * .36), j = (rnd() - .5) * wd * 2;
        poly([[cx - wd, -4], [cx + wd, -4], [cx + wd * .6 + j, len * .5], [cx + (rnd() - .5) * wd * 3, len], [cx - wd * .6 + j, len * .5]], g.mark);
        if (i % 3 === 1) { const bx = cx + W * .45 / m; poly([[bx - wd * .4, H2 * .74], [bx + wd * .4, H2 * .74], [bx, H2 * (.4 + rnd() * .15)]], g.mark2); }
      }
    } else if (g.pattern === 'bands') {
      for (let i = 0, m = n(12); i < m; i++) { const cx = W * (.1 + .88 * i / m), wd = W * .022 * sc; poly([[cx - wd, -4], [cx + wd, -4], [cx + wd * .7, H2 * .76], [cx - wd * .7, H2 * .76]], i % 2 ? g.mark2 : g.mark); }
    } else if (g.pattern === 'diamonds') {
      for (let i = 0, m = n(13); i < m; i++) {
        const cx = W * (.1 + .88 * i / m), a = W * .03 * sc, b = Math.min(H2 * .7, H2 * .5 * sc);
        poly([[cx - a, -4], [cx + a, -4], [cx, b]], g.mark); poly([[cx - a * .45, -4], [cx + a * .45, -4], [cx, b * .45]], g.mark2);
      }
    } else if (g.pattern === 'rings') {
      for (let i = 0, m = n(16); i < m; i++) {
        const cx = W * (.1 + .88 * (i + rnd() * .4) / m), cy = H2 * (.18 + rnd() * .34), rx = W * .016 * sc, ry = H2 * .2 * sc;
        x.beginPath(); x.ellipse(cx, cy, rx, ry, 0, 0, TAU); x.fillStyle = g.mark2; x.fill(); x.lineWidth = 3 + sc * 4; x.strokeStyle = g.mark; x.stroke();
      }
    } else if (g.pattern === 'speckle') {
      for (let i = 0, m = n(170); i < m; i++) { x.beginPath(); x.arc(W * (.08 + rnd() * .92), rnd() * H2 * .74, (2 + rnd() * 5) * sc, 0, TAU); x.fillStyle = rnd() < .6 ? g.mark : g.mark2; x.fill(); }
    }
    // Belly plates.
    const y0 = H2 * .76; x.fillStyle = g.belly; x.fillRect(0, y0, W, H2 - y0);
    x.globalAlpha = g.plates; x.strokeStyle = blend(g.belly, g.edge, .45); x.lineWidth = 2;
    for (let px = 0; px < W; px += W / 72) { x.beginPath(); x.moveTo(px, y0); x.lineTo(px + 5, H2); x.stroke(); }
    x.globalAlpha = 1; x.beginPath(); x.moveTo(0, y0); x.lineTo(W, y0); edge();
    x.fillStyle = g.edge; x.globalAlpha = .55; x.fillRect(0, 0, W, 3); x.globalAlpha = 1;
    // Brush strokes along the body.
    x.lineCap = 'round';
    for (let i = 0; i < 380; i++) {
      const px = rnd() * W, py = rnd() * H2, len = W * (.01 + rnd() * .03);
      x.beginPath(); x.moveTo(px, py); x.quadraticCurveTo(px + len * .5, py + (rnd() - .5) * 8, px + len, py + (rnd() - .5) * 5);
      x.lineWidth = 1.5 + rnd() * 5; x.strokeStyle = rnd() < .5 ? '#1a0e0a' : '#fff8ee'; x.globalAlpha = .05 + rnd() * .12; x.stroke();
    }
    x.globalAlpha = 1;
    x.save(); x.translate(0, H); x.scale(1, -1); x.drawImage(c, 0, 0, W, H2, 0, 0, W, H2); x.restore();
    return c;
  }
  // The head from above: snout to the right, mirrored about the middle line.
  function paintHead(g, S = 256) {
    const c = document.createElement('canvas'); c.width = c.height = S;
    const x = c.getContext('2d'), rnd = rng(g.seed * 104729 + 5), M = S / 2;
    x.fillStyle = g.base; x.fillRect(0, 0, S, S); x.lineJoin = 'round';
    const edge = () => { if (g.outline > .05) { x.lineWidth = 2 + g.outline * 4; x.strokeStyle = g.edge; x.stroke(); } };
    if (g.pattern !== 'plain') { x.beginPath(); x.moveTo(S * .06, M + 2); x.lineTo(S * .14, S * .3); x.lineTo(S * .34, S * .24); x.lineTo(S * .58, S * .34); x.lineTo(S * .74, M + 2); x.closePath(); x.fillStyle = g.mark; x.fill(); edge(); }
    x.beginPath(); x.moveTo(S * .42, S * .2); x.lineTo(0, S * .1); x.lineTo(0, S * .17); x.closePath(); x.fillStyle = g.mark2; x.fill();
    x.fillStyle = blend(g.base, g.edge, .45); x.fillRect(S * .88, 0, S * .12, M);
    x.fillStyle = g.edge; x.beginPath(); x.arc(S * .9, S * .36, S * .018, 0, TAU); x.fill();
    x.beginPath(); x.moveTo(S * .2, S * .06); x.lineTo(S, S * .12); x.lineWidth = 3; x.strokeStyle = g.edge; x.globalAlpha = .7; x.stroke(); x.globalAlpha = 1;
    x.lineCap = 'round';
    for (let i = 0; i < 90; i++) {
      const px = rnd() * S, py = rnd() * M, len = S * (.03 + rnd() * .07);
      x.beginPath(); x.moveTo(px, py); x.lineTo(px + len, py + (rnd() - .5) * 8);
      x.lineWidth = 1.5 + rnd() * 5; x.strokeStyle = rnd() < .5 ? '#1a0e0a' : '#fff8ee'; x.globalAlpha = .05 + rnd() * .12; x.stroke();
    }
    x.globalAlpha = 1;
    x.save(); x.translate(0, S); x.scale(1, -1); x.drawImage(c, 0, 0, S, M, 0, 0, S, M); x.restore();
    return c;
  }

  // What every lab body is put together with: cut planes, pivots, horns, plates and lofted sections.
  function toolkit(T, opts, seed) {
    const group = new T.Group(), disposables = [], materials = [];
    const tex = canvas => { const t = new T.CanvasTexture(canvas); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; disposables.push(t); return t; };
    const mat = (kind, p) => { const m = opts.material ? opts.material(kind, p) : new T.MeshLambertMaterial({ map: p.map || null, color: p.color || '#ffffff' }); materials.push(m); return m; };
    const facet = geometry => { const f = geometry.index ? geometry.toNonIndexed() : geometry; if (f !== geometry) geometry.dispose(); f.computeVertexNormals(); return f; };
    const mesh = (geometry, material, parent = group) => { const f = facet(geometry); disposables.push(f); const m = new T.Mesh(f, material); m.castShadow = true; parent.add(m); return m; };
    const pivot = (parent, px = 0, py = 0, pz = 0) => { const p = new T.Group(); p.position.set(px, py, pz); parent.add(p); return p; };
    const chip = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7 + seed) * 43758.5453; return v - Math.floor(v); };
    const ball = (r, sx = 1, sy = 1, sz = 1) => { const s = new T.SphereGeometry(r, 7, 5); s.scale(sx, sy, sz); return s; };
    const build = (pos, idx, uv) => { const b = new T.BufferGeometry(); b.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); if (uv) b.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); b.setIndex(idx); return b; };
    const horn = (pts, r0, flat = .6, n = 5, ring = 5) => {
      const hp = [], hi = [];
      for (let i = 0; i <= n; i++) {
        const t = i / n, a = (1 - t) * (1 - t), b = 2 * t * (1 - t), cc = t * t, q = [0, 1, 2].map(k => a * pts[0][k] + b * pts[1][k] + cc * pts[2][k]), r = r0 * (1 - t) ** .7 + .0004;
        for (let j = 0; j <= ring; j++) { const an = j / ring * TAU; hp.push(q[0], q[1] + Math.cos(an) * r * flat, q[2] + Math.sin(an) * r); }
      }
      for (let i = 0; i < n; i++) for (let j = 0; j < ring; j++) { const a = i * (ring + 1) + j, b = a + ring + 1; hi.push(a, a + 1, b, b, a + 1, b + 1); }
      return build(hp, hi);
    };
    // A thin slab cut to an outline drawn in the XY plane (star-shaped about its middle), seen from both sides.
    const plate = (pts, thick = .004) => {
      const n = pts.length, cx = pts.reduce((s, p) => s + p[0], 0) / n, cy = pts.reduce((s, p) => s + p[1], 0) / n, pos = [], idx = [];
      for (const z of [thick / 2, -thick / 2]) { pos.push(cx, cy, z * 1.6); for (const p of pts) pos.push(p[0], p[1], z); }
      for (let i = 0; i < n; i++) { const a = 1 + i, b = 1 + (i + 1) % n, o = n + 1; idx.push(0, a, b, o, o + b, o + a, a, o + a, o + b, a, o + b, b); }
      // The outline may run either way round: make both faces by adding the reverse of every triangle.
      for (let i = 0, m = idx.length; i < m; i += 3) idx.push(idx[i], idx[i + 2], idx[i + 1]);
      return build(pos, idx);
    };
    // A body section through stations { x, w, top, bot, key }: K flat sides, each corner chipped the same on both flanks.
    const loft = (stations, K, uvOf) => {
      const pos = [], uv = [], idx = [], back = stations[stations.length - 1].x < stations[0].x;
      stations.forEach((s, si) => { for (let j = 0; j <= K; j++) {
        const a = j / K * TAU, cy = Math.cos(a), f = s.key === undefined ? 1 : 1 + (chip(s.key, Math.min(j % K, K - j % K)) - .5) * .14, p = [s.x, (cy > 0 ? s.top : s.bot) * cy * f, Math.sin(a) * s.w * f];
        pos.push(p[0], p[1], p[2]); const u = uvOf(s, j / K, p); uv.push(u[0], u[1]);
      } });
      for (let si = 0; si < stations.length - 1; si++) for (let j = 0; j < K; j++) { const a = si * (K + 1) + j, b = a + K + 1; if (back) idx.push(a, b, a + 1, a + 1, b, b + 1); else idx.push(a, a + 1, b, a + 1, b + 1, b); }
      return build(pos, idx, uv);
    };
    return { group, tex, mat, mesh, pivot, chip, ball, horn, plate, loft, materials, dispose() { for (const d of disposables) d.dispose(); for (const m of materials) m.dispose(); } };
  }

  function serpent(T, genes, opts = {}) {
    const g = { ...serpentDefaults(), ...genes }, k = toolkit(T, opts, g.seed), { group, mat, tex, mesh, pivot, ball, horn, plate, loft, chip } = k;
    const N = 22, L = g.length, seg = L / N, R = .036 * g.girth, K = 8;
    const skinMat = mat('skin', { map: tex(paintSkin(g)), gloss: g.gloss, glow: g.glow }), headMat = mat('head', { map: tex(paintHead(g)), gloss: g.gloss, glow: g.glow * .5 });
    const bellyMat = mat('belly', { color: g.belly, gloss: .2 }), finMat = mat('fin', { color: g.fin, gloss: .3 }), finDark = mat('findark', { color: blend(g.fin, g.edge, .45), gloss: .3 });
    const hornMat = mat('horn', { color: g.bone, gloss: .6 }), eyeMat = mat('eye', { color: g.eye, gloss: 1 }), darkMat = mat('dark', { color: '#0c0a0c', gloss: 1 }), sparkMat = new T.MeshBasicMaterial({ color: '#ffffff' });
    k.materials.push(sparkMat);
    const hoodAt = t => g.hood * 1.7 * Math.exp(-(((t - .1) / .075) ** 2));
    const ry = t => R * (.82 + .18 * Math.min(1, t / .14)) * (1 - g.taper * t ** 1.7 * .93) * (1 - .35 * Math.min(1, hoodAt(t)));
    const rz = t => R * (.82 + .18 * Math.min(1, t / .14)) * (1 - g.taper * t ** 1.7 * .93) * (1 + hoodAt(t));
    const station = (t, px, key) => ({ x: px, w: rz(t), top: ry(t), bot: ry(t) * .78, key, t });

    const root = pivot(group, L * .44, 0, 0), joints = [], fins = [];
    let parent = root, first = null;
    const crestH = t => .055 * g.crest * Math.sin(Math.PI * clamp((t - .04) / .92, 0, 1)) ** .6;
    for (let i = 0; i < N; i++) {
      const joint = pivot(parent, i ? -seg : 0, 0, 0), t0 = i / N, t1 = (i + 1) / N;
      const body = mesh(loft([station(t0, seg * .08, i), station(t1, -seg, i + 1)], K, (s, v) => [s.t, v]), skinMat, joint);
      if (!first) first = body;
      // Crest along the back.
      if (g.crest > .08 && t0 > .03) {
        const h0 = crestH(t0) * (g.crestKind === 'ribbon' && i % 2 ? .5 : 1), h1 = crestH(t1) * (g.crestKind === 'ribbon' && i % 2 ? 1 : g.crestKind === 'ribbon' ? .5 : 1), tint = i % 2 ? finMat : finDark;
        if (g.crestKind === 'spines') mesh(horn([[0, 0, 0], [-seg * .2, h0 * .9, 0], [-seg * .7, h0 * 1.6, 0]], .011 * g.girth, .5, 4), i % 2 ? hornMat : finDark, joint).position.set(-seg * .2, ry(t0) * .9, 0);
        else mesh(plate([[seg * .04, ry(t0) * .8], [seg * .04 - h0 * .3, ry(t0) + h0], [-seg - h1 * .3, ry(t1) + h1], [-seg, ry(t1) * .8]], .005), tint, joint);
      }
      joints.push(joint); parent = joint;
    }
    // Paired fins.
    for (let p = 0, np = Math.round(g.fins); p < np; p++) {
      const i = Math.round(N * [.2, .46, .7][p]), t = i / N, s = g.finSize * (1 - p * .2);
      for (const side of [1, -1]) {
        const fp = pivot(joints[i], -seg * .4, -ry(t) * .2, side * rz(t) * .9); fp.rotation.x = side * 1.15;
        mesh(plate([[0, 0], [-.025 * s, .012 * s], [-.11 * s, .06 * s], [-.135 * s, .105 * s], [-.06 * s, .115 * s], [.005 * s, .05 * s]], .005), finMat, fp);
        mesh(plate([[-.01 * s, .02 * s], [-.1 * s, .075 * s], [-.09 * s, .085 * s]], .008), finDark, fp);
        fins.push({ fp, side, p });
      }
    }
    // Tail fan.
    let tail = null;
    if (g.tailFan > .08) {
      const s = g.tailFan; tail = pivot(joints[N - 1], -seg * .9, 0, 0);
      mesh(plate([[.02, .012], [-.05 * s, .07 * s], [-.15 * s, .095 * s], [-.1 * s, 0], [-.15 * s, -.095 * s], [-.05 * s, -.07 * s], [.02, -.012]], .005), finMat, tail);
      mesh(plate([[0, .006], [-.12 * s, .06 * s], [-.08 * s, 0], [-.12 * s, -.06 * s], [0, -.006]], .009), finDark, tail);
    }

    // Head: a cut skull over a jaw that opens.
    const hl = .12 * g.head * (.7 + .45 * g.snout), hw = R * 1.55 * g.head, hh = R * 1.2 * g.head, neckW = rz(0), neckH = ry(0);
    const head = pivot(root, 0, 0, 0), uvHead = (s, v, p) => [clamp(p[0] / hl, 0, 1), .5 + p[2] / (hw * 2.3)];
    const skull = [[-.02, neckW, neckH, neckH * .5], [.3, hw, hh, hh * .22], [.5, hw * .92, hh * .86, hh * .2], [.78, hw * .6, hh * .5, hh * .16], [1, hw * .34, hh * .26, hh * .1], [1.03, .002, .002, .002]];
    mesh(loft(skull.map(([s, w, top, bot], i) => ({ x: s * hl, w, top, bot, key: 100 + i })), K, uvHead), headMat, head);
    const jaw = pivot(head, hl * .08, -hh * .16, 0);
    const jawRows = [[0, neckW * .8, .004, neckH * .55], [.3, hw * .86, .004, hh * .34], [.7, hw * .55, .004, hh * .22], [.9, hw * .3, .004, hh * .12], [.93, .002, .002, .002]];
    mesh(loft(jawRows.map(([s, w, top, bot], i) => ({ x: s * hl, w, top, bot, key: 120 + i })), K, () => [.5, .5]), bellyMat, jaw);
    for (let q = 0; q < 4; q++) for (const side of [1, -1]) mesh(horn([[0, 0, 0], [0, .006, 0], [0, .014, 0]], .004, 1, 3, 4), hornMat, jaw).position.set(hl * (.42 + q * .11), 0, side * hw * (.5 - q * .08));
    // Eyes under a brow, with a slit pupil and a spark.
    const er = .016 * g.eyeSize * g.head;
    for (const side of [1, -1]) {
      const e = pivot(head, hl * .42, hh * .5, side * hw * .66);
      mesh(ball(er, 1, 1, .8), eyeMat, e); mesh(ball(er * .5, .45, 1, .6), darkMat, e).position.set(er * .2, er * .15, side * er * .52);
      mesh(ball(er * .2), sparkMat, e).position.set(er * .45, er * .5, side * er * .6);
      mesh(horn([[0, 0, 0], [-er * 1.4, er * .5, 0], [-er * 3, er * .2, side * er * .6]], er * .7, .5, 4), finDark, e).position.set(er * 1.3, er * .75, 0);
    }
    for (const side of [1, -1]) mesh(ball(.004 * g.head, 1.4, .6, 1), darkMat, head).position.set(hl * .93, hh * .2, side * hw * .16);
    // Horns sweep back from the crown.
    if (g.horn > .1) for (const side of [1, -1]) {
      const h = g.horn;
      mesh(horn([[0, 0, 0], [-.03 * h, .045 * h, side * .01], [-.1 * h, .05 * h, side * .035 * h]], .012 * g.head, .8, 6), hornMat, head).position.set(hl * .22, hh * .7, side * hw * .5);
      if (h > .9) mesh(horn([[0, 0, 0], [-.02 * h, .02 * h, side * .02], [-.05 * h, .012 * h, side * .05 * h]], .008 * g.head, .8, 4), hornMat, head).position.set(hl * .12, hh * .45, side * hw * .85);
    }
    // Fangs hang from the upper lip.
    if (g.fang > .1) for (const side of [1, -1]) mesh(horn([[0, 0, 0], [.004, -.018 * g.fang, 0], [-.006, -.04 * g.fang, 0]], .006 * g.head, .8, 4), hornMat, head).position.set(hl * .8, -hh * .1, side * hw * .3);
    // Whiskers trail from the snout.
    const whiskers = [];
    if (g.whisker > .1) for (const side of [1, -1]) {
      const w = pivot(head, hl * .86, 0, side * hw * .34), len = .16 * g.whisker;
      mesh(horn([[0, 0, 0], [len * .3, .01, side * len * .5], [-len * .5, -.01, side * len * .9]], .005 * g.head, .8, 7, 4), finMat, w);
      whiskers.push({ w, side });
    }

    let phase = g.seed % 7;
    const MV = strider('serpent', g.seed);
    return {
      motion: MV, parts: { spine: { nodes: joints }, head: { nodes: [head] }, jaw: { nodes: [jaw] }, fins: { nodes: fins.map(f => f.fp) }, whiskers: { nodes: whiskers.map(w => w.w) }, tail: { nodes: tail ? [tail] : [] } }, soft: typeof soft === 'undefined' ? null : soft, group, shell: first, materials: k.materials, genes: g,
      update(dt, inp = {}) {
        const { walk = 0, time = 0 } = inp;
        // Eel swimming (anguilliform): the whole body carries the wave, more than one wavelength of it, and the swing
        // grows steadily from just behind the head to the tail tip.
        phase += MV.step(dt, inp); const lag = .55 * GAIT.serpent.lag;
        const amp = .21 * g.coil * .95 * MV.amp;
        for (let i = 1; i < N; i++) {
          const env = Math.min(1, i / 4) * (.62 + .6 * i / N);
          joints[i].rotation.y = amp * env * Math.sin(phase - i * lag);
          joints[i].rotation.z = .035 * env * Math.sin(phase * .7 - i * .4);
        }
        root.rotation.y = -amp * .9 * Math.cos(phase - .5);
        head.rotation.y = amp * .5 * Math.sin(phase + .6);
        jaw.rotation.z = -(.06 + .16 * Math.max(0, Math.sin(time * .9 + g.seed)) ** 4);
        for (const f of fins) f.fp.rotation.x = f.side * (1.15 + .3 * Math.sin(phase * 1.3 - f.p * 1.2));
        for (const w of whiskers) w.w.rotation.y = w.side * .15 * Math.sin(time * 1.4 + w.side);
        if (tail) tail.rotation.y = .35 * Math.sin(phase - N * lag);
      },
      dispose() { k.dispose(); },
    };
  }

  function randomSerpent(seed) {
    const r = rng(seed * 2246822519 >>> 0), g = serpentDefaults(), pick = list => list[Math.floor(r() * list.length)];
    g.seed = seed;
    for (const [key, , lo, hi] of SERPENT.numbers) g[key] = lerp(lo, hi, r());
    g.fins = Math.floor(r() * 4); g.hood = r() < .45 ? .5 + r() * 1.1 : r() * .25; g.horn = r() < .4 ? .4 + r() * 1.2 : 0; g.glow = 0; g.fang = r() < .5 ? r() * 1.5 : 0;
    g.length = 1 + r() * 1.1; g.girth = .7 + r() * .8; g.gloss = .3 + r() * .4; g.outline = .3 + r() * .6;
    g.pattern = pick(SERPENT.choices.pattern); g.crestKind = pick(SERPENT.choices.crestKind);
    const h = r(), far = h + .4 + r() * .25, scheme = Math.floor(r() * 3);
    if (scheme === 0) Object.assign(g, { base: hex(h, .35, .9), mark: hex(far, .85, .52), mark2: hex(h + .6, .3, .12), edge: hex(far, .6, .2), belly: hex(h, .4, .96), fin: hex(far + .05, .8, .62), bone: hex(h, .3, .95) });
    else if (scheme === 1) Object.assign(g, { base: hex(h, .8, .52), mark: hex(h + .55, .4, .1), mark2: hex(h + .1, .7, .86), edge: hex(h + .55, .5, .1), belly: hex(h + .06, .7, .86), fin: hex(far, .75, .5), bone: hex(h, .2, .95) });
    else Object.assign(g, { base: hex(h, .4, .14), mark: hex(far, .95, .6), mark2: hex(h, .5, .06), edge: hex(far, .95, .6), belly: hex(h, .35, .26), fin: hex(far, .8, .5), bone: hex(far, .5, .86), glow: .5 + r() * .4, outline: .3 });
    g.eye = hex(r(), .9, .55);
    return g;
  }
  function serpentFor(id, palette, quirks = {}) {
    const g = randomSerpent(hashOf(id) % 100000);
    if (palette && palette.length >= 4) {
      const [base, dark, light, accent] = palette;
      Object.assign(g, { base, mark: accent, mark2: dark, edge: blend(dark, '#000000', .4), belly: light, fin: blend(accent, light, .3), bone: light, glow: quirks.glow ? .7 : 0 });
    }
    return g;
  }

  // ---- every kind in one place ----
  const kinds = {
    crab: { name: 'Crab', spec: { ...CRAB, labels: { pattern: 'Shell marks', legMarks: 'Leg marks' } }, defaults, presets, build: crab, random: randomCrab, view: 1 },
    serpent: { name: 'Serpent', spec: SERPENT, defaults: serpentDefaults, presets: serpentPresets, build: serpent, random: randomSerpent, view: 1.25 },
  };
  const kindOf = genes => kinds[genes && genes.kind] || kinds.crab;
  const build = (T, genes, opts) => kindOf(genes).build(T, genes, opts);

  // =====================================================================================================================
  // Fish: one painted skin and one material for the whole animal, so a school costs little. A rigid head with a jaw, a
  // spine of bending sections that carry the back and belly fins, a tail, and two fins that row.
  // =====================================================================================================================
  const FISH = {
    numbers: [
      ['depth', 'Body depth', .5, 1.9, 1], ['width', 'Body width', .5, 1.6, 1], ['headSize', 'Head size', .7, 1.5, 1], ['snout', 'Snout', 0, 1.5, .5], ['jaw', 'Jaw and teeth', 0, 1.5, .3],
      ['hump', 'Hump', 0, 1.2, .2], ['stalk', 'Tail stalk', .5, 1.6, 1], ['eyeSize', 'Eye size', .6, 2, 1.1], ['dorsal', 'Back fin height', 0, 1.8, 1], ['dorsalLen', 'Back fin length', .3, 1.3, .9],
      ['anal', 'Belly fin', 0, 1.6, .8], ['pectoral', 'Side fins', .3, 2, 1], ['tail', 'Tail size', .5, 1.8, 1], ['fork', 'Tail fork', 0, 1, .5], ['streamer', 'Streamers', 0, 1.5, 0],
      ['whisker', 'Whiskers', 0, 1.5, 0], ['lure', 'Lure', 0, 1.5, 0], ['spines', 'Spines', 0, 1.5, 0],
      ['scale', 'Mark size', .5, 2, 1], ['density', 'Mark count', .3, 1.8, 1], ['outline', 'Outline', 0, 1, .5], ['shade', 'Pale belly', 0, 1, .7], ['gloss', 'Gloss', 0, 1, .4], ['glow', 'Glow', 0, 1, 0]],
    choices: { pattern: ['bars', 'lines', 'spots', 'koi', 'clown', 'scales', 'tiger', 'saddle', 'plain'], finKind: ['rayed', 'sail', 'spiky', 'veil'] },
    labels: { pattern: 'Skin marks', finKind: 'Fins' },
    colours: [['base', 'Skin'], ['mark', 'Marks'], ['mark2', 'Second marks'], ['edge', 'Outline'], ['under', 'Belly'], ['fin', 'Fins'], ['finTip', 'Fin tips'], ['eye', 'Eyes']],
  };
  const fishDefaults = () => {
    const g = { kind: 'fish', seed: 1, pattern: 'bars', finKind: 'rayed', base: '#f3a22c', mark: '#20304e', mark2: '#fff3d6', edge: '#1c2238', under: '#fff0cf', fin: '#f6c24a', finTip: '#e2542a', eye: '#f7e06a' };
    for (const [k, , , , d] of FISH.numbers) g[k] = d;
    return g;
  };
  const fishPresets = {
    'Reef bar': { ...fishDefaults(), seed: 3, depth: 1.35 },
    'Clown': { ...fishDefaults(), seed: 5, pattern: 'clown', base: '#f06a1e', mark: '#1a1414', mark2: '#fffaf0', edge: '#1a1414', under: '#f8a04a', fin: '#f58a2a', finTip: '#1a1414', eye: '#20140e', depth: 1.15, tail: .8, fork: .05, dorsal: .8 },
    'Koi': { ...fishDefaults(), seed: 8, pattern: 'koi', base: '#f6f1e8', mark: '#e4502a', mark2: '#1c1a1e', edge: '#40201a', under: '#fffaf0', fin: '#f4e6d4', finTip: '#e4502a', eye: '#20140e', depth: .9, width: 1.3, whisker: .8, tail: 1.3, fork: .7, finKind: 'veil' },
    'Fang lantern': { ...fishDefaults(), seed: 13, pattern: 'spots', base: '#231a34', mark: '#56e6e0', mark2: '#120e1c', edge: '#56e6e0', under: '#3a2c50', fin: '#3a2c58', finTip: '#56e6e0', eye: '#d8fff8', depth: 1.3, headSize: 1.4, jaw: 1.4, lure: 1.2, eyeSize: .8, dorsal: .5, tail: .8, glow: .8, outline: .2, finKind: 'spiky' },
    'Lionfin': { ...fishDefaults(), seed: 21, pattern: 'tiger', base: '#f4e2c8', mark: '#a8321e', mark2: '#5a1a12', edge: '#5a1a12', under: '#fff4e0', fin: '#e8c8a0', finTip: '#a8321e', eye: '#f0b030', depth: 1.1, dorsal: 1.7, pectoral: 1.9, spines: 1.2, finKind: 'spiky', tail: 1.1, fork: .1 },
    'Moon disc': { ...fishDefaults(), seed: 34, pattern: 'lines', base: '#dfe9f4', mark: '#3466c8', mark2: '#f4d23a', edge: '#1a2c5a', under: '#ffffff', fin: '#f4d23a', finTip: '#3466c8', eye: '#101828', depth: 1.85, width: .6, dorsal: 1.5, anal: 1.5, streamer: 1.2, snout: 1.1, tail: .9, finKind: 'sail' },
    'Needle': { ...fishDefaults(), seed: 55, pattern: 'lines', base: '#58c8b0', mark: '#1e5a6a', mark2: '#e8fff0', edge: '#143a44', under: '#effff6', fin: '#9ae8d0', finTip: '#1e5a6a', eye: '#f4e06a', depth: .5, width: .7, snout: 1.5, dorsal: .5, dorsalLen: .4, tail: 1, fork: 1, stalk: .6 },
  };

  // Skin seen from the side, snout at the left. The lowest strip holds flat colours for fins, eyes and teeth.
  const SW = { fin: 0, finDark: 1, finTip: 2, eye: 3, dark: 4, white: 5, under: 6, glow: 7 };
  function paintFish(g, W = 512, H = 256, B = 64) {
    const c = document.createElement('canvas'); c.width = W; c.height = H + B;
    const x = c.getContext('2d'), rnd = rng(g.seed * 6151 + 29), sc = g.scale, n = v => Math.max(1, Math.round(v * g.density)), M = H / 2;
    x.fillStyle = g.base; x.fillRect(0, 0, W, H); x.lineJoin = 'round';
    const edge = () => { if (g.outline > .05) { x.lineWidth = 1.5 + g.outline * 3.5; x.strokeStyle = g.edge; x.stroke(); } };
    const poly = (pts, colour) => { x.beginPath(); pts.forEach((p, i) => x[i ? 'lineTo' : 'moveTo'](p[0], p[1])); x.closePath(); x.fillStyle = colour; x.fill(); edge(); };
    const blob = (cx, cy, rx, ry, colour) => { const k = 9, pts = []; for (let i = 0; i < k; i++) { const a = i / k * TAU, r = .68 + rnd() * .5; pts.push([cx + Math.cos(a) * rx * r, cy + Math.sin(a) * ry * r]); } poly(pts, colour); };
    const X0 = W * .24, X1 = W * .86;                                    // the marked part of the body: behind the head, before the tail
    if (g.pattern === 'bars') for (let i = 0, m = n(6); i < m; i++) { const cx = X0 + (X1 - X0) * (i + .5) / m, wd = W * .03 * sc, s = (rnd() - .5) * 14; poly([[cx - wd + s, -4], [cx + wd + s, -4], [cx + wd * .7 - s, H + 4], [cx - wd * .7 - s, H + 4]], i % 2 ? g.mark2 : g.mark); }
    else if (g.pattern === 'lines') for (let i = 0, m = n(4); i < m; i++) { const cy = M + (i - (m - 1) / 2) * H * .16 / Math.max(.6, g.density), wd = H * .028 * sc; poly([[W * .1, cy - wd], [W * .5, cy - wd - 5], [W * .9, cy - wd * .6], [W * .9, cy + wd * .6], [W * .5, cy + wd - 5], [W * .1, cy + wd]], i % 2 ? g.mark2 : g.mark); }
    else if (g.pattern === 'spots') for (let i = 0, m = n(34); i < m; i++) blob(W * (.2 + rnd() * .68), M + (rnd() - .5) * H * .62, W * .014 * sc * (.6 + rnd()), W * .014 * sc * (.6 + rnd()), rnd() < .7 ? g.mark : g.mark2);
    else if (g.pattern === 'koi') for (let i = 0, m = n(7); i < m; i++) blob(W * (.14 + .74 * (i + rnd() * .6) / m), M - H * (.05 + rnd() * .3), W * .05 * sc * (.6 + rnd()), H * .16 * sc * (.6 + rnd() * .8), rnd() < .62 ? g.mark : g.mark2);
    else if (g.pattern === 'clown') for (const [cx, wd] of [[W * .2, W * .035], [W * .5, W * .05], [W * .8, W * .03]]) { poly([[cx - wd * sc, -4], [cx + wd * sc, -4], [cx + wd * 1.3 * sc, M], [cx + wd * sc, H + 4], [cx - wd * sc, H + 4], [cx - wd * 1.3 * sc, M]], g.mark2); }
    else if (g.pattern === 'tiger') for (let i = 0, m = n(11); i < m; i++) { const cx = X0 + (X1 - X0) * i / m, wd = W * .016 * sc * (.7 + rnd() * .6), len = H * (.5 + rnd() * .4), j = (rnd() - .5) * wd * 2; poly([[cx - wd, -4], [cx + wd, -4], [cx + wd * .6 + j, len * .5], [cx + (rnd() - .5) * wd * 3, len], [cx - wd * .6 + j, len * .5]], i % 2 ? g.mark : g.mark2); }
    else if (g.pattern === 'saddle') {
      for (let i = 0, m = n(5); i < m; i++) { const cx = X0 + (X1 - X0) * (i + .5) / m, a = W * .04 * sc; poly([[cx - a, -4], [cx + a, -4], [cx + a * .5, M * .8], [cx - a * .5, M * .8]], g.mark); }
      for (let i = 0, m = n(9); i < m; i++) { x.beginPath(); x.arc(W * (.2 + .68 * i / m), M + H * .08, 4 * sc, 0, TAU); x.fillStyle = g.mark2; x.fill(); }
    } else if (g.pattern === 'scales') {
      x.fillStyle = g.mark; x.globalAlpha = .55; x.fillRect(X0, 0, X1 - X0, M); x.globalAlpha = 1;
      x.strokeStyle = g.edge; x.lineWidth = 1.5 + g.outline * 1.5; x.globalAlpha = .7;
      const st = 15 * sc; for (let r = 0; r * st * .7 < H; r++) for (let q = 0; X0 + q * st < X1; q++) { x.beginPath(); x.arc(X0 + q * st + (r % 2 ? st / 2 : 0), r * st * .7, st * .52, -.5 * Math.PI, .5 * Math.PI); x.stroke(); }
      x.globalAlpha = 1;
    }
    // Pale belly with a cut edge, a darker back.
    if (g.shade > .05) { x.globalAlpha = g.shade; x.beginPath(); x.moveTo(0, H); x.lineTo(0, H * .72); for (let px = 0; px <= W; px += W / 16) x.lineTo(px, H * (.72 + (rnd() - .5) * .05)); x.lineTo(W, H); x.closePath(); x.fillStyle = g.under; x.fill(); x.globalAlpha = 1; }
    x.fillStyle = g.edge; x.globalAlpha = .28; x.fillRect(0, 0, W, H * .14); x.globalAlpha = 1;
    // The face: a band through the eye, the gill cover, the mouth.
    if (g.pattern === 'clown' || g.pattern === 'tiger' || g.pattern === 'saddle') poly([[W * .07, -4], [W * .13, -4], [W * .11, H * .7], [W * .06, H * .7]], g.mark);
    x.beginPath(); x.arc(W * .16, M, H * .36, -.42 * Math.PI, .42 * Math.PI); x.lineWidth = 3 + g.outline * 3; x.strokeStyle = g.edge; x.globalAlpha = .8; x.stroke();
    x.beginPath(); x.moveTo(0, M + H * .1); x.lineTo(W * .055, M + H * .12); x.lineWidth = 3; x.stroke(); x.globalAlpha = 1;
    // Brush strokes along the body.
    x.lineCap = 'round';
    for (let i = 0; i < 300; i++) {
      const px = rnd() * W, py = rnd() * H, len = W * (.015 + rnd() * .05);
      x.beginPath(); x.moveTo(px, py); x.quadraticCurveTo(px + len * .5, py + (rnd() - .5) * 8, px + len, py + (rnd() - .5) * 5);
      x.lineWidth = 1.5 + rnd() * 5; x.strokeStyle = rnd() < .5 ? '#1a0e0a' : '#fff8ee'; x.globalAlpha = .05 + rnd() * .12; x.stroke();
    }
    x.globalAlpha = 1;
    [g.fin, blend(g.fin, g.edge, .45), g.finTip, g.eye, '#0c0a0c', '#ffffff', g.under, blend(g.mark, '#ffffff', .5)].forEach((col, i) => { x.fillStyle = col; x.fillRect(i * B, H, B, B); });
    return c;
  }

  function fish(T, genes, opts = {}) {
    const g = { ...fishDefaults(), ...genes }, group = new T.Group(), made = [];
    const map = new T.CanvasTexture(paintFish(g)); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 4; made.push(map);
    const material = opts.material ? opts.material('skin', { map, gloss: g.gloss, glow: g.glow }) : new T.MeshLambertMaterial({ map });
    const BL = .82, Hh = .17 * g.depth, Wd = .09 * g.width, VS = Hh * 1.5, TOT = 320;      // seen from above a fish is its back: wide enough to read
    const chip = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7 + g.seed) * 43758.5453; return v - Math.floor(v); };
    const uvSkin = (px, py) => [clamp(.5 - px, 0, 1), 1 - (128 - clamp(py / VS, -1, 1) * 126) / TOT];
    const uvSw = name => [(SW[name] + .5) * 64 / 512, .1];
    // Parts gather triangles; each becomes one mesh on its own pivot.
    const part = () => ({ pos: [], uv: [] });
    const tri = (P, a, b, c, ua, ub, uc) => { P.pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]); P.uv.push(ua[0], ua[1], ub[0], ub[1], uc[0], uc[1]); };
    const finish = (P, parent) => { const b = new T.BufferGeometry(); b.setAttribute('position', new T.Float32BufferAttribute(P.pos, 3)); b.setAttribute('uv', new T.Float32BufferAttribute(P.uv, 2)); b.computeVertexNormals(); made.push(b); const m = new T.Mesh(b, material); m.castShadow = true; parent.add(m); return m; };
    const pivot = (parent, px = 0, py = 0, pz = 0) => { const p = new T.Group(); p.position.set(px, py, pz); parent.add(p); return p; };
    const smooth = t => t * t * (3 - 2 * t);
    const curve = (rows, t) => { for (let i = 0; i < rows.length - 1; i++) if (t <= rows[i + 1][0]) { const k = smooth((t - rows[i][0]) / (rows[i + 1][0] - rows[i][0])); return lerp(rows[i][1], rows[i + 1][1], k); } return rows[rows.length - 1][1]; };
    const sn = .1 + g.snout * .1, hs = g.headSize;
    const high = t => Hh * curve([[0, .1 + (1 - g.snout / 1.5) * .22], [sn, .62 * hs], [.3, 1], [.62, .8], [.88, .2 * g.stalk], [1, .17 * g.stalk]], t);
    const wide = t => Wd * curve([[0, .2], [sn, .85 * hs], [.28, 1], [.6, .7], [.88, .16 * g.stalk], [1, .1]], t);
    const lift = t => Hh * g.hump * .5 * Math.exp(-(((t - .3) / .13) ** 2));
    const xAt = t => .5 - t * BL;
    // A length of body between two places along it, written into a part whose own origin is at x0.
    const K = 8, ring = (t, x0, key) => { const pts = []; for (let j = 0; j <= K; j++) { const a = j / K * TAU, cy = Math.cos(a), f = 1 + (chip(key, Math.min(j % K, K - j % K)) - .5) * .12, y = (cy > 0 ? high(t) + lift(t) : high(t) * .94) * cy * f; pts.push([xAt(t) - x0, y, Math.sin(a) * wide(t) * f, xAt(t), y]); } return pts; };
    const span = (P, ta, tb, x0, key) => { const A = ring(ta, x0, key), B = ring(tb, x0, key + 1); for (let j = 0; j < K; j++) { const a = A[j], b = B[j], c = A[j + 1], d = B[j + 1], ua = uvSkin(a[3], a[4]), ub = uvSkin(b[3], b[4]), uc = uvSkin(c[3], c[4]), ud = uvSkin(d[3], d[4]); tri(P, a, b, c, ua, ub, uc); tri(P, c, b, d, uc, ub, ud); } };
    // A fin: a flat outline in the XY plane, drawn on both faces, optionally turned about x so it stands out sideways.
    const slab = (P, pts, sw, at = [0, 0, 0], turn = 0, thick = .004) => {
      const u = uvSw(sw), co = Math.cos(turn), si = Math.sin(turn), put = (p, z) => [at[0] + p[0], at[1] + p[1] * co - z * si, at[2] + p[1] * si + z * co];
      const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length, cy = pts.reduce((s, p) => s + p[1], 0) / pts.length;
      for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; tri(P, put([cx, cy], thick), put(a, thick / 2), put(b, thick / 2), u, u, u); tri(P, put([cx, cy], thick), put(b, thick / 2), put(a, thick / 2), u, u, u); tri(P, put([cx, cy], -thick), put(b, -thick / 2), put(a, -thick / 2), u, u, u); tri(P, put([cx, cy], -thick), put(a, -thick / 2), put(b, -thick / 2), u, u, u); }
    };
    const spike = (P, a, b, r, sw) => { const u = uvSw(sw), d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], s = Math.abs(d[1]) > Math.abs(d[0]) ? [[r, 0, 0], [0, 0, r]] : [[0, r, 0], [0, 0, r]]; const c = [0, 1, 2, 3].map(i => { const an = i / 4 * TAU; return [a[0] + s[0][0] * Math.cos(an) + s[1][0] * Math.sin(an), a[1] + s[0][1] * Math.cos(an) + s[1][1] * Math.sin(an), a[2] + s[0][2] * Math.cos(an) + s[1][2] * Math.sin(an)]; }); for (let i = 0; i < 4; i++) { tri(P, c[i], c[(i + 1) % 4], b, u, u, u); tri(P, c[(i + 1) % 4], c[i], b, u, u, u); } };
    const gem = (P, c, r, sw) => { const u = uvSw(sw), v = [[r[0], 0, 0], [-r[0], 0, 0], [0, r[1], 0], [0, -r[1], 0], [0, 0, r[2]], [0, 0, -r[2]]].map(p => [c[0] + p[0], c[1] + p[1], c[2] + p[2]]); for (const [a, b, d] of [[0, 2, 4], [2, 1, 4], [1, 3, 4], [3, 0, 4], [2, 0, 5], [1, 2, 5], [3, 1, 5], [0, 3, 5]]) tri(P, v[a], v[b], v[d], u, u, u); };

    // Head and shoulders: rigid.
    const HT = .3, x0 = xAt(HT), root = pivot(group, x0, 0, 0), head = part();
    { const cuts = [0, sn * .5, sn, (sn + HT) / 2, HT]; for (let i = 0; i < cuts.length - 1; i++) span(head, cuts[i], cuts[i + 1], x0, i); const tip = ring(0, x0, 0), c = [xAt(0) - x0 + .004, 0, 0], u = uvSkin(.5, 0); for (let j = 0; j < K; j++) tri(head, c, tip[j], tip[j + 1], u, u, u); }
    const er = .028 * g.eyeSize * hs, ex = xAt(sn * .95) - x0, ey = high(sn) * .32;
    for (const side of [1, -1]) { const ez = side * wide(sn) * .86; gem(head, [ex, ey, ez], [er, er, er * .6], 'eye'); gem(head, [ex + er * .15, ey + er * .1, ez + side * er * .42], [er * .5, er * .6, er * .3], 'dark'); gem(head, [ex + er * .35, ey + er * .4, ez + side * er * .6], [er * .2, er * .2, er * .12], 'white'); }
    if (g.lure > .1) { const b = [xAt(sn) - x0, high(sn) * .9, 0], e = [b[0] + .12 * g.lure, b[1] + .12 * g.lure, 0]; spike(head, b, e, .006, 'dark'); gem(head, [e[0] + .01, e[1] - .012, 0], [.022, .022, .022], 'glow'); }
    if (g.jaw > .5) for (let q = 0; q < 4; q++) for (const side of [1, -1]) spike(head, [xAt(.01 + q * .018) - x0, -high(.02) * .2, side * wide(.03 + q * .02) * .7], [xAt(.01 + q * .018) - x0 + .004, -high(.02) * .2 - .02 * g.jaw, side * wide(.03 + q * .02) * .7], .005, 'white');
    if (g.spines > .1) for (let q = 0; q < 3; q++) spike(head, [xAt(sn + q * .05) - x0, high(sn + q * .05) * .9, 0], [xAt(sn + q * .05) - x0 - .03, high(sn + q * .05) + .05 * g.spines, 0], .007, 'finTip');
    const shell = finish(head, root);
    // Lower jaw.
    const jaw = pivot(root, xAt(sn * 1.2) - x0, -high(sn) * .5, 0), jawP = part(), jl = BL * sn * 1.2 + g.jaw * .02;
    { const u = uvSw('under'), w0 = wide(sn) * .8, d = high(sn) * .38, a = [0, 0, w0], b = [0, 0, -w0], c = [jl, .01 + g.jaw * .012, wide(.01) * .9], e = [jl, .01 + g.jaw * .012, -wide(.01) * .9], k = [jl * .4, -d, 0];
      tri(jawP, a, c, e, u, u, u); tri(jawP, a, e, b, u, u, u); tri(jawP, a, k, c, u, u, u); tri(jawP, c, k, e, u, u, u); tri(jawP, e, k, b, u, u, u); tri(jawP, b, k, a, u, u, u);
      if (g.jaw > .5) for (let q = 0; q < 3; q++) for (const side of [1, -1]) spike(jawP, [jl * (.55 + q * .16), .008, side * w0 * (.6 - q * .12)], [jl * (.55 + q * .16), .012 + .024 * g.jaw, side * w0 * (.6 - q * .12)], .005, 'white');
      if (g.whisker > .1) for (const side of [1, -1]) spike(jawP, [jl * .8, -.004, side * w0 * .4], [jl * .5, -.05 * g.whisker - .02, side * (w0 * .4 + .06 * g.whisker)], .004, 'finDark'); }
    finish(jawP, jaw);
    // Side fins row; small belly fins hang under the shoulders.
    const oars = [];
    for (const side of [1, -1]) {
      const s = .13 * g.pectoral, o = pivot(root, -.01, -high(HT) * .25, side * wide(HT) * .95), P = part();
      slab(P, [[0, 0], [-s * .3, s * .12], [-s, s * .5], [-s * 1.05, s * .9], [-s * .5, s * .95], [.01, s * .35]], 'fin'); slab(P, [[-s * .1, s * .2], [-s * .9, s * .62], [-s * .85, s * .7]], 'finDark', [0, 0, 0], 0, .007); slab(P, [[-s * .7, s * .86], [-s * 1.05, s * .9], [-s * .98, s * .6]], 'finTip', [0, 0, 0], 0, .007);
      finish(P, o); oars.push({ o, side });
      slab(head, [[0, 0], [-.04, -.07 * g.anal - .02], [-.09, -.05 * g.anal - .01], [-.05, 0]], 'fin', [-.02, -high(HT) * .85, side * wide(HT) * .3], side * -.35);
    }
    // The spine: bending sections with the back and belly fins on them.
    const N = 6, joints = [], d0 = .24, d1 = Math.min(.9, d0 + .56 * g.dorsalLen), finH = t => { const k = clamp((t - d0) / (d1 - d0), 0, 1); return .16 * g.dorsal * (g.finKind === 'sail' ? Math.sin(Math.PI * k) ** .5 : g.finKind === 'veil' ? .5 + k * .7 : Math.sin(Math.PI * Math.min(1, k * 1.25 + .08)) ** .6 * (1 - k * .35)); };
    let parent = root, last = HT;
    for (let i = 0; i < N; i++) {
      const ta = HT + (1 - HT) * i / N, tb = HT + (1 - HT) * (i + 1) / N, ja = xAt(ta), joint = pivot(parent, ja - (i ? xAt(last) : x0), 0, 0), P = part();
      span(P, ta - .012, tb, ja, 10 + i);
      // Back fin, cut into rays.
      for (let q = 0; q < 2; q++) {
        const t0 = lerp(ta, tb, q / 2), t1 = lerp(ta, tb, (q + 1) / 2);
        if (g.dorsal > .08 && t1 > d0 && t0 < d1) {
          const h0 = finH(t0), h1 = finH(t1), b0 = high(t0) + lift(t0), b1 = high(t1) + lift(t1), lean = .035, odd = (i * 2 + q) % 2;
          if (g.finKind === 'spiky') { spike(P, [xAt(t0) - ja, b0 * .9, 0], [xAt(t0) - ja - lean * 2, b0 + h0 * 1.25, 0], .007, 'finTip'); slab(P, [[xAt(t0) - ja, b0 * .85], [xAt(t0) - ja - lean, b0 + h0 * .7], [xAt(t1) - ja - lean, b1 + h1 * .7], [xAt(t1) - ja, b1 * .85]], odd ? 'fin' : 'finDark'); }
          else { slab(P, [[xAt(t0) - ja, b0 * .85], [xAt(t0) - ja - lean, b0 + h0 * (odd ? 1 : .9)], [xAt(t1) - ja - lean, b1 + h1 * (odd ? .9 : 1)], [xAt(t1) - ja, b1 * .85]], odd ? 'fin' : 'finDark'); slab(P, [[xAt(t0) - ja - lean, b0 + h0 * .8], [xAt(t0) - ja - lean, b0 + h0], [xAt(t1) - ja - lean, b1 + h1], [xAt(t1) - ja - lean, b1 + h1 * .8]], 'finTip', [0, 0, 0], 0, .007); }
        }
        if (g.anal > .08 && t0 > .56 && t1 < .9) { const k0 = (t0 - .56) / .34, k1 = (t1 - .56) / .34, a0 = .1 * g.anal * Math.sin(Math.PI * Math.min(1, k0 + .15)) ** .7, a1 = .1 * g.anal * Math.sin(Math.PI * Math.min(1, k1 + .15)) ** .7; slab(P, [[xAt(t0) - ja, -high(t0) * .8], [xAt(t0) - ja - .03, -high(t0) - a0], [xAt(t1) - ja - .03, -high(t1) - a1], [xAt(t1) - ja, -high(t1) * .8]], (i * 2 + q) % 2 ? 'fin' : 'finDark'); }
        if (g.spines > .5 && t0 > .3 && t0 < .8) for (const side of [1, -1]) spike(P, [xAt(t0) - ja, 0, side * wide(t0) * .9], [xAt(t0) - ja - .03, .01, side * (wide(t0) + .035 * g.spines)], .006, 'finTip');
      }
      if (g.streamer > .1 && i === 2) { spike(P, [xAt(ta) - ja, high(ta) + finH(ta) * .8, 0], [xAt(ta) - ja - .3 * g.streamer, high(ta) + finH(ta) + .06, 0], .006, 'finTip'); }
      finish(P, joint); joints.push(joint); parent = joint; last = ta;
    }
    // Tail.
    const tailP = part(), tail = pivot(parent, xAt(1) - xAt(last), 0, 0), a = .2 * g.tail, b = .17 * g.tail * (g.finKind === 'veil' ? 1.25 : 1), f = g.fork, p0 = high(1) * .9;
    slab(tailP, [[.02, p0], [-a * .5, b * .75], [-a * (1 + f * .25), b], [-a * (1 - f * .7), 0], [-a * (1 + f * .25), -b], [-a * .5, -b * .75], [.02, -p0]], 'fin');
    for (const s of [1, -1]) { slab(tailP, [[0, s * p0 * .5], [-a * .95, s * b * .8], [-a * .9, s * b * .62]], 'finDark', [0, 0, 0], 0, .008); slab(tailP, [[0, s * p0 * .2], [-a * .85, s * b * .36], [-a * .8, s * b * .22]], 'finDark', [0, 0, 0], 0, .008); slab(tailP, [[-a * .8, s * b * .92], [-a * (1 + f * .25), s * b], [-a * (.95 + f * .1), s * b * .66]], 'finTip', [0, 0, 0], 0, .008); }
    if (g.streamer > .1) for (const s of [1, -1]) spike(tailP, [-a, s * b * .95, 0], [-a - .25 * g.streamer, s * b * 1.15, 0], .006, 'finTip');
    finish(tailP, tail);

    let phase = g.seed % 7;
    const MV = strider('fish', g.seed);
    return {
      motion: MV, parts: { trunk: { nodes: joints }, tail: { nodes: [tail] }, fins: { nodes: oars.map(o => o.o) }, jaw: { nodes: [jaw] } }, soft: typeof soft === 'undefined' ? null : soft, group, shell, materials: [material], genes: g,
      update(dt, inp = {}) {
        const { walk = 0, time = 0 } = inp;
        // Body and tail fin swimming of the usual kind (carangiform): the head and shoulders are held nearly still, the bend
        // is small in the trunk and grows fast toward the tail stalk, and the wave runs back about one body length long. The
        // beat quickens with speed and so does its reach, so the tail's sideways travel per stroke keeps step with the ground
        // covered (a Strouhal number that stays put). The head yaws a little the other way: the recoil of the tail.
        phase += MV.step(dt, inp); const lag = .75 * GAIT.fish.lag;
        const amp = .14 * MV.amp, fast = Math.min(1, walk * 1.6);
        for (let i = 0; i < N; i++) joints[i].rotation.y = amp * (.1 + 1.15 * Math.pow((i + 1) / N, 1.6)) * Math.sin(phase - i * lag);
        tail.rotation.y = amp * 2 * Math.sin(phase - N * lag);
        root.rotation.y = -amp * .32 * Math.sin(phase + .4);
        jaw.rotation.z = -(.05 + g.jaw * .1 + .14 * Math.max(0, Math.sin(time * 1.1 + g.seed)) ** 6);
        // Side fins: hovering or idling, they scull in turn and hold the fish; at speed they are laid back along the flanks.
        for (const o of oars) { const scull = 1 - fast * .8; o.o.rotation.x = o.side * (1.05 - .7 * fast + .38 * scull * Math.sin(time * 3.1 + o.side * 1.4)); o.o.rotation.y = o.side * (.28 * scull * Math.sin(time * 3.1 + o.side * 1.4 + 1) - .2 * fast); }
      },
      dispose() { for (const m of made) m.dispose(); material.dispose(); },
    };
  }

  function randomFish(seed) {
    const r = rng(seed * 3266489917 >>> 0), g = fishDefaults(), pick = list => list[Math.floor(r() * list.length)];
    g.seed = seed;
    for (const [key, , lo, hi] of FISH.numbers) g[key] = lerp(lo, hi, r());
    Object.assign(g, { depth: .6 + r() * 1.1, width: .7 + r() * .7, hump: r() < .25 ? r() : 0, jaw: r() < .3 ? .6 + r() * .9 : r() * .4, streamer: r() < .2 ? .5 + r() : 0, whisker: r() < .2 ? .5 + r() : 0, lure: 0, spines: r() < .2 ? .5 + r() : 0, glow: 0, gloss: .3 + r() * .4, outline: .3 + r() * .5, eyeSize: .9 + r() * .7 });
    g.pattern = pick(FISH.choices.pattern); g.finKind = pick(FISH.choices.finKind);
    const h = r(), far = h + .38 + r() * .24, scheme = Math.floor(r() * 3);
    if (scheme === 0) Object.assign(g, { base: hex(h, .85, .55), mark: hex(far, .6, .2), mark2: hex(h + .1, .6, .9), edge: hex(far, .55, .14), under: hex(h + .05, .7, .88), fin: hex(h + .08, .85, .62), finTip: hex(far, .8, .5) });
    else if (scheme === 1) Object.assign(g, { base: hex(h, .3, .88), mark: hex(far, .85, .5), mark2: hex(far + .5, .4, .16), edge: hex(far, .5, .2), under: hex(h, .3, .97), fin: hex(far, .7, .7), finTip: hex(far, .9, .45) });
    else Object.assign(g, { base: hex(h, .55, .34), mark: hex(far, .9, .6), mark2: hex(h, .5, .14), edge: hex(h, .6, .1), under: hex(h + .05, .5, .7), fin: hex(far, .8, .55), finTip: hex(far + .1, .9, .7) });
    g.eye = r() < .5 ? hex(r(), .9, .6) : '#f4e9c8';
    return g;
  }
  function fishFor(id, palette, q = {}) {
    const g = randomFish(hashOf(id) % 100000);
    if (palette && palette.length >= 4) {
      const [base, dark, light, accent] = palette;
      Object.assign(g, { base, mark: accent, mark2: dark, edge: blend(dark, '#000000', .35), under: light, fin: blend(accent, light, .25), finTip: accent });
    }
    if (q.needle) Object.assign(g, { depth: .5, width: .7, snout: 1.5, stalk: .6, dorsalLen: .4 });
    if (q.puffer) Object.assign(g, { depth: 1.3, width: 1.6, spines: 1.3, tail: .7, dorsal: .4 });
    if (q.disc) Object.assign(g, { depth: 1.8, width: .6 });
    if (q.bighead) g.headSize = 1.45;
    if (q.lure) Object.assign(g, { lure: 1.1, jaw: Math.max(g.jaw, 1) });
    if (q.fangs) g.jaw = Math.max(g.jaw, 1.1);
    if (q.whisk) g.whisker = 1;
    if (q.spines) g.spines = Math.max(g.spines, 1);
    if (q.glowspots || q.lure) g.glow = .7;
    return g;
  }
  kinds.fish = { name: 'Fish', spec: FISH, defaults: fishDefaults, presets: fishPresets, build: fish, random: randomFish, view: .85 };

  // Turtle: rebuilt as one soft body (a sea turtle with flying flippers). It lives with the small kinds further down:
  // `turtle`, `turtleFor`, `randomTurtle`, `kinds.turtle`.

  // =====================================================================================================================
  // Jelly: a painted bell that pulses, frilled arms under it and trailing threads. It swims crown first (+x).
  // =====================================================================================================================
  const JELLY = {
    numbers: [
      ['bellW', 'Bell width', .6, 1.7, 1], ['bellH', 'Bell height', .4, 1.7, 1], ['crown', 'Crown knob', 0, 1.5, .3], ['beads', 'Rim beads', 0, 1.5, .8],
      ['threads', 'Threads', 0, 1.5, .9], ['threadLen', 'Thread length', .4, 2, 1], ['arms', 'Arms', 0, 1.5, 1], ['armLen', 'Arm length', .4, 1.8, 1], ['frill', 'Frill', .3, 1.8, 1],
      ['scale', 'Mark size', .5, 2, 1], ['density', 'Mark count', .3, 1.8, 1], ['outline', 'Outline', 0, 1, .4], ['gloss', 'Gloss', 0, 1, .7], ['glow', 'Glow', 0, 1, .5]],
    choices: { pattern: ['rays', 'spots', 'rings', 'clover', 'stripes', 'plain'] },
    labels: { pattern: 'Bell marks' },
    colours: [['base', 'Bell'], ['mark', 'Marks'], ['edge', 'Rim'], ['inner', 'Arms and heart'], ['thread', 'Threads'], ['bead', 'Beads']],
  };
  const jellyDefaults = () => {
    const g = { kind: 'jelly', seed: 1, pattern: 'rays', base: '#f6c6da', mark: '#e2568c', edge: '#b02a6a', inner: '#ffe9c4', thread: '#f08ab0', bead: '#fff2c0' };
    for (const [k, , , , d] of JELLY.numbers) g[k] = d;
    return g;
  };
  const jellyPresets = {
    'Rose bell': { ...jellyDefaults(), seed: 2 },
    'Moon clover': { ...jellyDefaults(), seed: 6, pattern: 'clover', base: '#d6ecff', mark: '#8ab8f0', edge: '#5a8ad0', inner: '#f4b8e0', thread: '#bcd8ff', bead: '#ffffff', bellH: .6, bellW: 1.4, threads: 1.3, arms: .5 },
    'Ember lantern': { ...jellyDefaults(), seed: 12, pattern: 'spots', base: '#f08a2a', mark: '#fff0b0', edge: '#a8321a', inner: '#ffd27a', thread: '#e2542a', bead: '#fff0b0', bellH: 1.4, bellW: .8, glow: .9, threadLen: 1.6 },
    'Deep crown': { ...jellyDefaults(), seed: 19, pattern: 'rings', base: '#1c1a3a', mark: '#56e6e0', edge: '#56e6e0', inner: '#7a4ad0', thread: '#56e6e0', bead: '#d8fff8', crown: 1.3, glow: 1, arms: 1.4, armLen: 1.5, outline: .8 },
    'Striped sail': { ...jellyDefaults(), seed: 27, pattern: 'stripes', base: '#fff4d6', mark: '#3a2c6a', edge: '#3a2c6a', inner: '#f0a03a', thread: '#3a2c6a', bead: '#f0a03a', bellW: 1.2, threads: .6, threadLen: 1.8 },
  };
  // The bell from above its crown.
  function paintBell(g, S = 256) {
    const c = document.createElement('canvas'); c.width = c.height = S;
    const x = c.getContext('2d'), rnd = rng(g.seed * 5381 + 17), M = S / 2, n = v => Math.max(2, Math.round(v * g.density));
    const gr = x.createRadialGradient(M, M, S * .05, M, M, M); gr.addColorStop(0, blend(g.base, '#ffffff', .35)); gr.addColorStop(.7, g.base); gr.addColorStop(1, blend(g.base, g.edge, .5));
    x.fillStyle = gr; x.fillRect(0, 0, S, S);
    if (g.pattern === 'rays') for (let i = 0, m = n(10); i < m; i++) { const a = i / m * TAU, w = .09 * g.scale; x.beginPath(); x.moveTo(M + Math.cos(a) * S * .12, M + Math.sin(a) * S * .12); x.lineTo(M + Math.cos(a - w) * M, M + Math.sin(a - w) * M); x.lineTo(M + Math.cos(a + w) * M, M + Math.sin(a + w) * M); x.closePath(); x.fillStyle = g.mark; x.fill(); }
    else if (g.pattern === 'spots') for (let i = 0, m = n(26); i < m; i++) { const a = rnd() * TAU, r = (.15 + rnd() * .75) * M; x.beginPath(); x.arc(M + Math.cos(a) * r, M + Math.sin(a) * r, S * .028 * g.scale * (.5 + rnd()), 0, TAU); x.fillStyle = g.mark; x.fill(); }
    else if (g.pattern === 'rings') for (let i = 1, m = n(4); i <= m; i++) { x.beginPath(); x.arc(M, M, M * i / (m + .6), 0, TAU); x.lineWidth = S * .03 * g.scale; x.strokeStyle = g.mark; x.stroke(); }
    else if (g.pattern === 'stripes') for (let i = 0, m = n(22); i < m; i++) { const a = i / m * TAU; x.beginPath(); x.moveTo(M + Math.cos(a) * S * .1, M + Math.sin(a) * S * .1); x.lineTo(M + Math.cos(a) * M, M + Math.sin(a) * M); x.lineWidth = S * .016 * g.scale; x.strokeStyle = g.mark; x.stroke(); }
    if (g.pattern === 'clover' || g.pattern === 'plain' || g.pattern === 'rings') for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + .78; x.beginPath(); x.ellipse(M + Math.cos(a) * S * .15, M + Math.sin(a) * S * .15, S * .1 * g.scale, S * .07 * g.scale, a, 0, TAU); x.lineWidth = S * .028; x.strokeStyle = g.pattern === 'clover' ? g.mark : g.inner; x.stroke(); x.fillStyle = g.inner; x.globalAlpha = .5; x.fill(); x.globalAlpha = 1; }
    x.beginPath(); x.arc(M, M, M * .96, 0, TAU); x.lineWidth = S * (.03 + g.outline * .05); x.strokeStyle = g.edge; x.stroke();
    x.lineCap = 'round';
    for (let i = 0; i < 120; i++) { const a = rnd() * TAU, r = rnd() * M, len = S * (.02 + rnd() * .05); x.beginPath(); x.moveTo(M + Math.cos(a) * r, M + Math.sin(a) * r); x.lineTo(M + Math.cos(a) * (r + len), M + Math.sin(a) * (r + len)); x.lineWidth = 1 + rnd() * 4; x.strokeStyle = rnd() < .4 ? '#1a0e0a' : '#fff8ee'; x.globalAlpha = .05 + rnd() * .12; x.stroke(); }
    return c;
  }
  function jelly(T, genes, opts = {}) {
    const g = { ...jellyDefaults(), ...genes }, k = toolkit(T, opts, g.seed), { group, mat, tex, mesh, pivot, ball, horn, plate } = k, rs = rng(g.seed * 331 + 9);
    const bellMat = mat('bell', { map: tex(paintBell(g)), gloss: g.gloss, glow: g.glow }), innerMat = mat('inner', { color: g.inner, gloss: .4, glow: g.glow * .6 }), innerDark = mat('innerdark', { color: blend(g.inner, g.edge, .35), gloss: .4 });
    const threadMat = mat('thread', { color: g.thread, gloss: .3, glow: g.glow * .4 }), beadMat = mat('bead', { color: g.bead, gloss: .8, glow: g.glow }), rimMat = mat('rim', { color: g.edge, gloss: .5 });
    const R = .2 * g.bellW, Hb = .2 * g.bellH, K = 10, bell = pivot(group, .05, 0, 0);
    const rows = [[1.0, .02], [.94, .32], [.78, .62], [.52, .86], [.2, 1], [0, .96], [-.06, .84]];
    const shell = mesh(k.loft(rows.map(([hx, r], i) => ({ x: hx * Hb, w: r * R, top: r * R, bot: r * R, key: i ? i : undefined })), K, (s, v, p) => [.5 + p[2] / (R * 2.04), .5 + p[1] / (R * 2.04)]), bellMat, bell);
    mesh(k.loft([[.5, .02], [.3, .5], [0, .78], [-.05, .8]].map(([hx, r], i) => ({ x: hx * Hb, w: r * R, top: r * R, bot: r * R })), 8, () => [.5, .5]), innerDark, bell);
    if (g.crown > .08) { mesh(ball(.03 * g.crown, 1.2, 1, 1), beadMat, bell).position.x = Hb * 1.02; mesh(ball(.045 * g.crown, .5, 1, 1), rimMat, bell).position.x = Hb * .96; }
    if (g.beads > .08) for (let i = 0; i < K * 2; i++) { const a = i / (K * 2) * TAU; mesh(ball(.012 + g.beads * .012, 1, 1, 1), i % 2 ? beadMat : rimMat, bell).position.set(-.05 * Hb, Math.cos(a) * R * .86, Math.sin(a) * R * .86); }
    // Frilled arms: ribbons of overlapping plates that trail and curl.
    const chains = [];
    for (let i = 0, n = Math.round(g.arms * 4); i < n; i++) {
      const a = i / n * TAU + .4, links = [], segL = .075 * g.armLen;
      let parent = pivot(group, .04, Math.cos(a) * R * .22, Math.sin(a) * R * .22); parent.rotation.x = a;
      for (let j = 0; j < 5; j++) {
        const link = pivot(parent, j ? -segL : 0, 0, 0), w = .045 * g.frill * (1 - j * .14);
        mesh(plate([[.01, 0], [-segL * .3, w], [-segL * .8, w * .7], [-segL * 1.05, 0], [-segL * .8, -w * .6], [-segL * .3, -w * .9]], .008), j % 2 ? innerMat : innerDark, link);
        links.push(link); parent = link;
      }
      chains.push({ links, lag: .9, amp: .32, off: rs() * 6, axis: 'z' });
    }
    // Threads from the rim.
    for (let i = 0, n = Math.round(g.threads * 9); i < n; i++) {
      const a = (i + .5) / n * TAU, links = [], segL = .13 * g.threadLen;
      let parent = pivot(group, .04, Math.cos(a) * R * .82, Math.sin(a) * R * .82); parent.rotation.x = a;
      for (let j = 0; j < 3; j++) { const link = pivot(parent, j ? -segL : 0, 0, 0); mesh(horn([[0, 0, 0], [-segL * .5, 0, 0], [-segL * 1.02, 0, 0]], .007 * (1 - j * .25), 1, 2, 4), threadMat, link); if (j === 2) mesh(ball(.008), beadMat, link).position.x = -segL; links.push(link); parent = link; }
      chains.push({ links, lag: 1.2, amp: .22, off: rs() * 6, axis: 'z' });
    }
    let phase = g.seed % 5;
    const MV = strider('jelly', g.seed);
    return {
      motion: MV, parts: { bell: { nodes: [bell] }, arms: { nodes: chains.filter(c => c.lag < 1).flatMap(c => c.links) }, threads: { nodes: chains.filter(c => c.lag >= 1).flatMap(c => c.links) } }, soft: typeof soft === 'undefined' ? null : soft, group, shell, materials: k.materials, genes: g,
      update(dt, inp = {}) {
        const { walk = 0, time = 0 } = inp;
        phase += MV.step(dt, inp);
        // Shut fast, open slowly.
        const c = (phase / TAU) % 1, shut = c < .3 ? Math.sin(c / .3 * Math.PI * .5) : Math.cos((c - .3) / .7 * Math.PI * .5);
        const pull = shut * MV.amp, ahead = MV.surge(c, GAIT.jelly.surge, .3);
        bell.scale.set(1 + pull * .24, 1 - pull * .2, 1 - pull * .2); bell.position.x = .05 + ahead * .35; group.position.x = ahead;
        for (const ch of chains) ch.links.forEach((l, j) => { l.rotation.z = ch.amp * (j ? 1 : .4) * (.35 + .65 * MV.amp) * Math.sin(phase - j * ch.lag * GAIT.jelly.lag + ch.off) + (j === 0 ? -pull * .3 : 0); });
      },
      dispose() { k.dispose(); },
    };
  }
  function randomJelly(seed) {
    const r = rng(seed * 2654435769 >>> 0), g = jellyDefaults(), pick = list => list[Math.floor(r() * list.length)];
    g.seed = seed;
    for (const [key, , lo, hi] of JELLY.numbers) g[key] = lerp(lo, hi, r());
    g.pattern = pick(JELLY.choices.pattern); g.glow = .3 + r() * .7;
    const h = r(), far = h + .3 + r() * .4;
    if (r() < .6) Object.assign(g, { base: hex(h, .7, .84), mark: hex(h + .04, .8, .58), edge: hex(h + .06, .7, .4), inner: hex(far, .8, .82), thread: hex(h, .7, .72), bead: hex(far, .6, .92) });
    else Object.assign(g, { base: hex(h, .5, .16), mark: hex(far, .9, .6), edge: hex(far, .9, .6), inner: hex(far + .15, .7, .5), thread: hex(far, .8, .6), bead: hex(far, .5, .9), glow: 1 });
    return g;
  }
  function jellyFor(id, palette) {
    const g = randomJelly(hashOf(id) % 100000);
    if (palette && palette.length >= 4) { const [base, dark, light, accent] = palette; Object.assign(g, { base, mark: accent, edge: dark, inner: light, thread: blend(accent, light, .4), bead: light }); }
    return g;
  }
  kinds.jelly = { name: 'Jelly', spec: JELLY, defaults: jellyDefaults, presets: jellyPresets, build: jelly, random: randomJelly, view: .8 };

  // >>> big kinds (ray, shark, whale)
  // =====================================================================================================================
  // Big animals: rays, sharks and whales. One mesh and one painted material each. The body is soft: every vertex is moved
  // on the CPU each frame (wings pass a wave, spines bend, jaws and flippers hinge) and the flat normals are cut again,
  // so the planes catch the light as they turn. Skins are painted from above (rays) or unrolled (sharks, whales).
  // =====================================================================================================================
  const sheet = (w, h) => { if (typeof document === 'undefined') return null; const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const sstep = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const vunit = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const vcross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const lumOf = c => { const [r, g, b] = rgb(c); return (r * .3 + g * .6 + b * .1) / 255; };
  // Two colours that must be told apart: if they are too close in lightness the second is pushed away from the first.
  const apart = (a, b, gap = .28) => { const la = lumOf(a), lb = lumOf(b); return Math.abs(la - lb) >= gap ? b : blend(b, la > .5 ? '#0c0a10' : '#fff8ec', clamp((gap - Math.abs(la - lb)) * 2.2, .2, .8)); };
  const hslOf = c => { const [R, G, B] = rgb(c).map(v => v / 255), mx = Math.max(R, G, B), mn = Math.min(R, G, B), l = (mx + mn) / 2, d = mx - mn; if (d < .004) return [0, 0, l]; return [(mx === R ? ((G - B) / d + 6) % 6 : mx === G ? (B - R) / d + 2 : (R - G) / d + 4) / 6, d / (1 - Math.abs(2 * l - 1) + 1e-6), l]; };
  // A species' four colours (usual, shadow, light, vivid) pushed apart the way a print needs them.
  const pushed = palette => {
    const [b, d, l, a] = palette.map(hslOf), hueGap = Math.min(Math.abs(b[0] - a[0]), 1 - Math.abs(b[0] - a[0]));
    return { base: hex(b[0], clamp(b[1] * 1.3 + (b[1] > .08 ? .1 : 0), 0, 1), clamp(b[2], .2, .62)), dark: hex(lerp(d[0], .66, .2), clamp(d[1] * 1.2 + .1, 0, 1), Math.min(d[2], .16)),
      light: hex(l[0], clamp(l[1] * .8, 0, 1), Math.max(l[2], .8)), accent: hex(a[1] > .12 && hueGap < .06 && b[1] > .25 ? a[0] + .45 : a[0], a[1] > .12 ? Math.max(a[1], .8) : a[1], clamp(a[2], .45, .7)) };
  };
  // The lowest strip of every big skin: flat colours that fins, eyes, teeth and the things growing on a back point at.
  const SWN = ['fin', 'finDark', 'finTip', 'eye', 'dark', 'white', 'under', 'glow', 'mouth', 'bone', 'moss', 'mossDark', 'stone', 'red', 'petal', 'ice'];
  const FIXED = { dark: '#0c0a0c', white: '#ffffff', mouth: '#5a1620', bone: '#f6eedc', moss: '#6cb845', mossDark: '#2f7a3c', stone: '#8d928c', red: '#d8452a', petal: '#f7a8c6', ice: '#cdeffa' };
  const SWUV = Object.fromEntries(SWN.map((n, i) => [n, [(i + .5) / 16, 1 - 272 / 288]]));
  const swatchRow = (x, gx, tones, lit) => SWN.forEach((name, i) => {
    x.fillStyle = tones[name] || FIXED[name]; x.fillRect(i * 32, 256, 32, 32);
    if (gx && (name === 'glow' || (lit && (name === 'eye' || name === 'ice' || name === 'finTip')))) { gx.fillStyle = tones[name] || FIXED[name]; gx.globalAlpha = name === 'glow' ? 1 : .45; gx.fillRect(i * 32, 256, 32, 32); gx.globalAlpha = 1; }
  });
  const brushed = (x, rnd, w, h, n, along) => {
    x.lineCap = 'round';
    for (let i = 0; i < n; i++) {
      const px = rnd() * w, py = rnd() * h, len = 6 + rnd() * 22, dx = along ? len : (rnd() - .5) * 6, dy = along ? (rnd() - .5) * 6 : len;
      x.beginPath(); x.moveTo(px, py); x.quadraticCurveTo(px + dx * .5 + (rnd() - .5) * 5, py + dy * .5, px + dx, py + dy);
      x.lineWidth = 1.5 + rnd() * 5; x.strokeStyle = rnd() < .5 ? '#1a0e0a' : '#fff8ee'; x.globalAlpha = .04 + rnd() * .1; x.stroke();
    }
    x.globalAlpha = 1;
  };
  const skinOf = (T, opts, art, g) => {
    const made = [], tex = c => { const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; made.push(t); return t; };
    const map = art && art.skin ? tex(art.skin) : null, glowMap = art && art.glow ? tex(art.glow) : null, color = map ? '#ffffff' : g.base;
    const material = opts.material ? opts.material('skin', { map, glowMap, color, gloss: g.gloss, glow: g.glow })
      : new T.MeshLambertMaterial({ map, color, side: T.DoubleSide, emissiveMap: glowMap, emissive: glowMap ? '#ffffff' : '#000000', emissiveIntensity: .5 + (g.glow || 0) * .5 });
    return { material, made };
  };

  function softBody(T) {
    const pos = [], uv = [], part = [], wa = [], wb = [], S = { cur: 0, out: null };
    const put = (p, u) => { pos.push(p[0], p[1], p[2]); uv.push(u[0], u[1]); part.push(S.cur); wa.push(p[3] || 0); wb.push(p[4] || 0); };
    // Every triangle is turned to look the way `out` says (a direction, or a function of where the triangle is).
    const tri = (a, b, c, ua, ub = ua, uc = ua) => {
      if (S.out) {
        const o = typeof S.out === 'function' ? S.out((a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3, (a[2] + b[2] + c[2]) / 3) : S.out;
        const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
        if ((uy * vz - uz * vy) * o[0] + (uz * vx - ux * vz) * o[1] + (ux * vy - uy * vx) * o[2] < 0) { put(a, ua); put(c, uc); put(b, ub); return; }
      }
      put(a, ua); put(b, ub); put(c, uc);
    };
    const quad = (a, b, c, d, ua, ub = ua, uc = ua, ud = ua) => { tri(a, b, c, ua, ub, uc); tri(a, c, d, ua, uc, ud); };
    const facing = (o, fn) => { const old = S.out; S.out = o; fn(); S.out = old; };
    const as = (id, fn) => { const old = S.cur; S.cur = id; fn(); S.cur = old; };
    const from = c => (x, y, z) => [x - c[0], y - c[1], z - c[2]];
    const gem = (c, r, u) => facing(from(c), () => {
      const v = [[r[0], 0, 0], [-r[0], 0, 0], [0, r[1], 0], [0, -r[1], 0], [0, 0, r[2]], [0, 0, -r[2]]].map(p => [c[0] + p[0], c[1] + p[1], c[2] + p[2], c[3], c[4]]);
      for (const [a, b, d] of [[0, 2, 4], [2, 1, 4], [1, 3, 4], [3, 0, 4], [2, 0, 5], [1, 2, 5], [3, 1, 5], [0, 3, 5]]) tri(v[a], v[b], v[d], u);
    });
    // A cone from a to b, open at the base.
    const spike = (a, b, r, u, n = 3) => {
      const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], s = vunit(vcross(d, Math.abs(d[1]) > Math.abs(d[0]) + Math.abs(d[2]) ? [1, 0, 0] : [0, 1, 0])), t = vunit(vcross(d, s));
      const at = i => { const an = i / n * TAU, cs = Math.cos(an) * r, sn = Math.sin(an) * r; return [a[0] + s[0] * cs + t[0] * sn, a[1] + s[1] * cs + t[1] * sn, a[2] + s[2] * cs + t[2] * sn, a[3], a[4]]; };
      const tip = [b[0], b[1], b[2], b[3] ?? a[3], b[4] ?? a[4]];
      facing(from([a[0] + d[0] * .3, a[1] + d[1] * .3, a[2] + d[2] * .3]), () => { for (let i = 0; i < n; i++) tri(at(i), at(i + 1), tip, u); });
    };
    // A fin: an outline round a thick middle, cut like a blade on both faces. tips[i] bands the edge from point i to the next in a second colour.
    const blade = (pts, mid, n, thick, uA, uB, band = 0, tips) => {
      for (const sg of [1, -1]) facing([n[0] * sg, n[1] * sg, n[2] * sg], () => {
        const c = [mid[0] + n[0] * thick * sg, mid[1] + n[1] * thick * sg, mid[2] + n[2] * thick * sg, mid[3], mid[4]];
        const inner = p => [lerp(p[0], c[0], band), lerp(p[1], c[1], band), lerp(p[2], c[2], band), p[3], p[4]];
        for (let i = 0; i < pts.length; i++) {
          const a = pts[i], b = pts[(i + 1) % pts.length];
          if (uB && band > 0 && (!tips || tips[i])) { const ai = inner(a), bi = inner(b); tri(c, ai, bi, uA); quad(ai, a, b, bi, uB); } else tri(c, a, b, uA);
        }
      });
    };
    const box = (c, h, u, yaw = 0) => facing(from(c), () => {
      const co = Math.cos(yaw), si = Math.sin(yaw), p = (sx, sy, sz) => [c[0] + sx * h[0] * co + sz * h[2] * si, c[1] + sy * h[1], c[2] - sx * h[0] * si + sz * h[2] * co, c[3], c[4]];
      for (const s of [1, -1]) { quad(p(s, -1, -1), p(s, 1, -1), p(s, 1, 1), p(s, -1, 1), u); quad(p(-1, s, -1), p(1, s, -1), p(1, s, 1), p(-1, s, 1), u); quad(p(-1, -1, s), p(1, -1, s), p(1, 1, s), p(-1, 1, s), u); }
    });
    // A body through stations { x, y, w, top, bot, e, key }: K flat sides; e below 1 squares the section; the corners are
    // chipped a little, the same on both flanks.
    const loft = (st, K, uvOf, chip) => {
      const rows = st.map(s => { const row = []; for (let j = 0; j <= K; j++) {
        const a = j / K * TAU, cy = Math.cos(a), sy = j === K ? 0 : Math.sin(a), e = s.e || 1, f = s.key === undefined ? 1 : 1 + (chip(s.key, Math.min(j % K, K - j % K)) - .5) * (s.chip ?? .12);
        const p = [s.x, (s.y || 0) + Math.sign(cy) * Math.pow(Math.abs(cy), e) * (cy > 0 ? s.top : s.bot) * f, Math.sign(sy) * Math.pow(Math.abs(sy), e) * s.w * f, s.wa, s.wb];
        row.push([p, uvOf(s, j / K, p)]);
      } return row; });
      for (let i = 0; i < rows.length - 1; i++) { const yc = ((st[i].y || 0) + (st[i + 1].y || 0)) / 2; facing((x, y, z) => [0, y - yc, z], () => { for (let j = 0; j < K; j++) { const a = rows[i][j], b = rows[i + 1][j], c = rows[i + 1][j + 1], d = rows[i][j + 1]; quad(a[0], b[0], c[0], d[0], a[1], b[1], c[1], d[1]); } }); }
    };
    const tube = (pts, rad, n, uvOf, flat = 1) => {
      const rows = pts.map((p, i) => {
        const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], d = vunit([b[0] - a[0], b[1] - a[1], b[2] - a[2]]), s = vunit(vcross(d, Math.abs(d[1]) > .9 ? [0, 0, 1] : [0, 1, 0])), u = vcross(s, d), r = rad(i / (pts.length - 1)), row = [];
        for (let j = 0; j <= n; j++) { const an = (j + .5) / n * TAU, cs = Math.cos(an) * r, sn = Math.sin(an) * r * flat; row.push([p[0] + s[0] * cs + u[0] * sn, p[1] + s[1] * cs + u[1] * sn, p[2] + s[2] * cs + u[2] * sn, p[3], p[4]]); }
        return row;
      });
      for (let i = 0; i < rows.length - 1; i++) { const m = pts[i], q = pts[i + 1], u = uvOf(i); facing(from([(m[0] + q[0]) / 2, (m[1] + q[1]) / 2, (m[2] + q[2]) / 2]), () => { for (let j = 0; j < n; j++) quad(rows[i][j], rows[i + 1][j], rows[i + 1][j + 1], rows[i][j + 1], u); }); }
    };
    const finish = material => {
      const n = pos.length / 3, rest = new Float32Array(pos), P = new Float32Array(pos), N = new Float32Array(n * 3), geo = new T.BufferGeometry();
      geo.setAttribute('position', new T.BufferAttribute(P, 3)); geo.setAttribute('normal', new T.BufferAttribute(N, 3)); geo.setAttribute('uv', new T.BufferAttribute(new Float32Array(uv), 2));
      geo.boundingSphere = new T.Sphere(new T.Vector3(), 1.8);
      const mesh = new T.Mesh(geo, material); mesh.castShadow = true; mesh.frustumCulled = false;
      const cut = () => {
        for (let i = 0; i < n * 3; i += 9) {
          const ux = P[i + 3] - P[i], uy = P[i + 4] - P[i + 1], uz = P[i + 5] - P[i + 2], vx = P[i + 6] - P[i], vy = P[i + 7] - P[i + 1], vz = P[i + 8] - P[i + 2];
          let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1; nx /= l; ny /= l; nz /= l;
          N[i] = N[i + 3] = N[i + 6] = nx; N[i + 1] = N[i + 4] = N[i + 7] = ny; N[i + 2] = N[i + 5] = nz;
        }
        geo.attributes.position.needsUpdate = true; geo.attributes.normal.needsUpdate = true;
      };
      cut();
      return { mesh, geo, n, rest, P, part: Uint8Array.from(part), wa: Float32Array.from(wa), wb: Float32Array.from(wb), cut };
    };
    return { S, tri, quad, facing, as, from, gem, spike, blade, box, loft, tube, finish };
  }

  // =====================================================================================================================
  // Ray: a disc or a pair of wings painted from above, a tail, and whatever the water has hung on it. The wings pass a
  // wave from root to tip (mantas flap) or round the rim (stingrays ripple).
  // =====================================================================================================================
  const RAY = {
    numbers: [
      ['span', 'Wing span', .26, .62, .42], ['sweep', 'Wing sweep', 0, 1, .4], ['tip', 'Tip sharpness', 0, 1, .6], ['snout', 'Snout point', 0, 1.5, .3], ['head', 'Head', 0, 1.5, .2],
      ['horns', 'Head lobes', 0, 1.5, 0], ['thick', 'Body thickness', .6, 1.6, 1], ['eyeSize', 'Eye size', .6, 2, 1.1], ['thorns', 'Back thorns', 0, 1.5, .3], ['pelvic', 'Pelvic fins', 0, 1.5, .8],
      ['tailLen', 'Tail length', .15, 1.5, .8], ['tailThick', 'Tail thickness', .5, 2.4, 1], ['tailFin', 'Tail fins', 0, 1.5, .3], ['barb', 'Barb', 0, 1.5, .5], ['tassel', 'Tassel', 0, 1.5, 0], ['ribbons', 'Wing ribbons', 0, 1.5, 0],
      ['lantern', 'Lantern', 0, 1.5, 0], ['lily', 'Lily pads', 0, 1.5, 0], ['frost', 'Frost crystals', 0, 1.5, 0], ['ripple', 'Rippling wings', 0, 1, .3],
      ['scale', 'Mark size', .5, 2, 1], ['density', 'Mark count', .3, 1.8, 1], ['outline', 'Outline', 0, 1, .5], ['margin', 'Wing edge band', 0, 1, .6], ['gloss', 'Gloss', 0, 1, .4], ['glow', 'Glow', 0, 1, 0]],
    choices: { pattern: ['spots', 'rings', 'net', 'saddles', 'stars', 'veins', 'koi', 'plain'], wing: ['manta', 'disc', 'diamond', 'eagle', 'guitar'], tail: ['whip', 'fins', 'paddle'] },
    labels: { pattern: 'Skin marks', wing: 'Wing shape', tail: 'Tail' },
    colours: [['base', 'Back'], ['mark', 'Marks'], ['mark2', 'Second marks'], ['edge', 'Outline'], ['under', 'Belly'], ['trim', 'Wing edge'], ['fin', 'Tail and fins'], ['eye', 'Eyes']],
  };
  const rayDefaults = () => {
    const g = { kind: 'ray', seed: 1, pattern: 'spots', wing: 'diamond', tail: 'whip', base: '#b98a52', mark: '#f3e3b8', mark2: '#5a3a22', edge: '#3a2416', under: '#fbf3e2', trim: '#f0d9a8', fin: '#8a5a34', eye: '#f2c230' };
    for (const [k, , , , d] of RAY.numbers) g[k] = d;
    return g;
  };
  const rayOf = (seed, o) => ({ ...rayDefaults(), seed, ...o });
  // Rays drawn from life, and two that are not.
  const rayPresets = {
    'Reef manta': rayOf(3, { wing: 'manta', pattern: 'stars', span: .6, sweep: .55, tip: .85, horns: 1.1, head: .5, snout: 0, thorns: 0, tailLen: .5, tailThick: .7, tailFin: .5, barb: 0, pelvic: .5, ripple: 0, margin: .25, density: .9, base: '#1b2433', mark: '#dfe9f2', mark2: '#eef4f8', edge: '#0a0e16', under: '#f4f7f8', trim: '#3a4a60', fin: '#141b28', eye: '#f2e9c8' }),
    'Bluespot ribbontail': rayOf(7, { wing: 'disc', pattern: 'spots', span: .36, sweep: .1, tip: .1, snout: .15, thorns: 0, tailLen: .75, tailThick: 1.5, tailFin: .9, barb: .7, ripple: .9, margin: .5, scale: 1.2, density: 1.1, outline: .7, base: '#b9a04a', mark: '#2a8cf0', mark2: '#58c0ff', edge: '#14305a', under: '#fbf6e4', trim: '#e4d48a', fin: '#2a6ad0', eye: '#f6d84a' }),
    'Thornback skate': rayOf(11, { wing: 'diamond', pattern: 'saddles', span: .4, sweep: .3, tip: .55, snout: 1.1, thorns: 1.3, tail: 'fins', tailLen: .8, tailFin: .9, barb: 0, ripple: .6, base: '#a8875a', mark: '#5e4428', mark2: '#f0dfb4', edge: '#3a2814', under: '#fbf4e6', trim: '#d8c090', fin: '#8a6a40', eye: '#e8c040' }),
    'Spotted eagle ray': rayOf(17, { wing: 'eagle', pattern: 'rings', span: .55, sweep: .5, tip: .95, head: 1, snout: .5, thorns: 0, tailLen: 1.4, tailThick: .6, tailFin: .6, barb: .6, ripple: 0, margin: .2, base: '#2b3a52', mark: '#f4f6f0', mark2: '#f4f6f0', edge: '#101828', under: '#fbfbf6', trim: '#51688a', fin: '#1c2638', eye: '#f0e6c0' }),
    'Honeycomb whipray': rayOf(23, { wing: 'diamond', pattern: 'net', span: .44, sweep: .2, tip: .3, snout: .8, tailLen: 1.5, tailThick: .8, tailFin: 0, barb: .5, ripple: .5, base: '#ecd59a', mark: '#6b4423', mark2: '#3a2412', edge: '#3a2412', under: '#fffaf0', trim: '#f4e6ba', fin: '#6b4423', eye: '#f0b030' }),
    'Marbled torpedo': rayOf(29, { wing: 'disc', pattern: 'koi', span: .34, tip: 0, sweep: 0, snout: 0, thick: 1.4, tail: 'paddle', tailLen: .9, tailThick: 1.2, tailFin: 1, pelvic: 1.2, thorns: 0, barb: 0, ripple: .2, base: '#8a5a3c', mark: '#3c2418', mark2: '#d8b080', edge: '#24140c', under: '#f6ead8', trim: '#b88a5c', fin: '#6a4028', eye: '#e8d8a0' }),
    'Guitarfish': rayOf(37, { wing: 'guitar', pattern: 'spots', span: .5, snout: 1.2, tip: .4, tail: 'fins', tailLen: 1.3, tailThick: 1.5, tailFin: 1.2, thorns: .8, pelvic: 1, ripple: .1, base: '#c2a878', mark: '#f6ecd0', mark2: '#7a5c38', edge: '#4a3420', under: '#fdf8ea', trim: '#e2d0a4', fin: '#a88a5a', eye: '#f0c84a' }),
    'Lily ray': rayOf(41, { wing: 'disc', pattern: 'veins', span: .4, tip: .2, lily: 1.2, tailLen: .6, ripple: .7, base: '#5fae4a', mark: '#c8ee8a', mark2: '#2f7a3c', edge: '#1e5a2c', under: '#f2fbe0', trim: '#d6f2a0', fin: '#3d8a3c', eye: '#f7a8c6' }),
    'Storm kite': rayOf(53, { wing: 'manta', pattern: 'saddles', span: .52, tip: 1, sweep: .8, horns: .6, tassel: 1.2, ribbons: 1.1, tailLen: 1, glow: .6, base: '#3a4660', mark: '#f2c440', mark2: '#1a2034', edge: '#101424', under: '#dfe6f0', trim: '#f2c440', fin: '#2a3248', eye: '#ffe27a' }),
  };
  // The outline seen from above: where the leading and trailing edges are at each place along the wing.
  const RAYWING = {
    manta: { nose: .3, tipX: .04, rear: -.19, la: 1.5, lb: .85, tc: 1, td: 1.8, hw: .1, head: .06 },
    disc: { nose: .4, tipX: .09, rear: -.22, la: 2, lb: .5, tc: 2, td: .5, hw: .05, head: 0 },
    diamond: { nose: .4, tipX: .07, rear: -.2, la: 1, lb: 1.1, tc: 1.25, td: .8, hw: .05, head: 0 },
    eagle: { nose: .25, tipX: 0, rear: -.15, la: 1.15, lb: .9, tc: 1, td: 1.5, hw: .075, head: .06 },
    guitar: { nose: .44, tipX: .16, rear: 0, la: 1.7, lb: .6, tc: 1.8, td: .7, hw: .06, head: 0 },
  };
  function rayShape(g) {
    const k = RAYWING[g.wing] || RAYWING.diamond, span = g.span * (g.wing === 'guitar' ? .62 : 1), tipX = Math.max(k.rear + .03, k.tipX - g.sweep * .16), lb = k.lb * lerp(.88, 1.3, g.tip), td = k.td * lerp(.88, 1.3, g.tip);
    const hw = k.hw, headLen = k.head + g.head * .07;
    const lead = s => tipX + (k.nose - tipX) * Math.pow(Math.max(0, 1 - Math.pow(s, k.la)), lb) + headLen * (1 - sstep(hw, hw * 2, s * span)) + g.snout * .07 * Math.exp(-((s * span / .03) ** 2));
    const trail = s => tipX - (tipX - k.rear) * Math.pow(Math.max(0, 1 - Math.pow(s, k.tc)), td);
    const nose = lead(0);
    return { span, lead, trail, nose, rear: k.rear, hw, tipX, manta: g.wing === 'manta', X0: k.rear - .012, X1: nose + .006 };
  }
  // The back (left half of the sheet) and the belly (right half), each drawn for one wing and used for both.
  function paintRay(g, sh) {
    const c = sheet(512, 288); if (!c) return null;
    const lit = g.glow > .05 || g.lantern > .3 ? sheet(512, 288) : null, x = c.getContext('2d'), gx = lit && lit.getContext('2d'), rnd = rng(g.seed * 7919 + 13), sc = g.scale, n = v => Math.max(1, Math.round(v * g.density));
    if (gx) { gx.fillStyle = '#000000'; gx.fillRect(0, 0, 512, 288); }
    const { span, lead, trail, X0, X1 } = sh, tx = v => 3 + (X1 - v) / (X1 - X0) * 250, tz = v => 3 + v / span * 250, glows = [];
    const inside = (px, pz) => { const s = pz / span; return s < 1 && px < lead(s) && px > trail(s); };
    const spot = () => { for (let i = 0; i < 40; i++) { const px = lerp(X0, X1, rnd()), pz = rnd() * span; if (inside(px, pz)) return [px, pz]; } return [(X0 + X1) / 2, span * .2]; };
    const blobPts = (bx, bz, r, k = 9) => { const pts = []; for (let i = 0; i < k; i++) { const a = i / k * TAU, q = .74 + rnd() * .42; pts.push([bx + Math.cos(a) * r * q, bz + Math.sin(a) * r * q]); } return pts; };
    const poly = (ctx, pts, colour, line = g.outline) => { ctx.beginPath(); pts.forEach((p, i) => ctx[i ? 'lineTo' : 'moveTo'](tx(p[0]), tz(p[1]))); ctx.closePath(); ctx.fillStyle = colour; ctx.fill(); if (line > .05) { ctx.lineWidth = 1 + line * 3; ctx.strokeStyle = g.edge; ctx.stroke(); } };
    const mark = (pts, colour, line) => { poly(x, pts, colour, line); if (colour === g.mark && g.glow > .05) glows.push([pts, colour]); };
    const half = (ctx, off, fn) => { ctx.save(); ctx.translate(off, 0); ctx.beginPath(); ctx.rect(0, 0, 256, 256); ctx.clip(); ctx.lineJoin = 'round'; fn(); ctx.restore(); };
    const rim = ctx => { ctx.beginPath(); for (let i = 0; i <= 24; i++) { const s = i / 24; ctx[i ? 'lineTo' : 'moveTo'](tx(lead(s)), tz(s * span)); } for (let i = 24; i >= 0; i--) { const s = i / 24; ctx.lineTo(tx(trail(s)), tz(s * span)); } };
    half(x, 0, () => {
      x.fillStyle = g.base; x.fillRect(0, 0, 256, 256);
      poly(x, [[X1, 0], [sh.nose - .05, .05], [sh.nose - .12, .075], [sh.rear + .1, .07], [sh.rear + .02, .025], [X0, 0]], blend(g.base, g.edge, .15), 0);
      if (g.pattern === 'spots') for (let i = 0, m = n(30); i < m; i++) { const [px, pz] = spot(); mark(blobPts(px, pz, .017 * sc * (.6 + rnd() * .8)), i % 5 === 4 ? g.mark2 : g.mark); }
      else if (g.pattern === 'rings') for (let i = 0, m = n(12); i < m; i++) { const [px, pz] = spot(), r = .036 * sc * (.7 + rnd() * .5); mark(blobPts(px, pz, r), g.mark); poly(x, blobPts(px, pz, r * .62), blend(g.base, g.edge, .55), 0); mark(blobPts(px, pz, r * .25, 6), g.mark, 0); }
      else if (g.pattern === 'net') { const st = .052 * sc / Math.max(.6, Math.sqrt(g.density)); for (let r = 0; r * st * .86 < span; r++) for (let q = 0; X0 + q * st < X1 + st; q++) { const px = X0 + q * st + (r % 2 ? st / 2 : 0), pz = r * st * .86; if (inside(px, pz + st * .2) || inside(px, pz - st * .3)) mark(blobPts(px, pz, st * .43, 6), g.mark, 0); } }
      else if (g.pattern === 'saddles') {
        for (let i = 0, m = n(4); i < m; i++) { const xi = lerp(sh.nose - .09, sh.rear + .05, (i + .5) / m), w = .02 * sc * (.8 + rnd() * .5); mark([[xi + w, 0], [xi + w - .03, span * .4], [xi - .09 + w * .5, span * .95], [xi - .09 - w * .5, span * .95], [xi - w - .03, span * .4], [xi - w, 0]], i % 2 ? g.mark2 : g.mark); }
        for (let i = 0, m = n(12); i < m; i++) { const [px, pz] = spot(); mark(blobPts(px, pz, .008 * sc, 6), g.mark2, 0); }
      } else if (g.pattern === 'stars') {
        mark([[sh.nose - .085, .04], [lead(.45) - .015, .45 * span], [lead(.5) - .085, .5 * span], [sh.nose - .21, .12], [sh.nose - .17, .03]], blend(g.under, g.base, .12), 0);
        for (let i = 0, m = n(34); i < m; i++) { const [px, pz] = spot(); mark(blobPts(px, pz, .0075 * sc * (.6 + rnd()), 5), g.mark, 0); }
      } else if (g.pattern === 'veins') {
        const m = Math.max(3, n(6));
        for (let i = 0; i < m; i++) { const f = i / (m - 1), xi = lerp(sh.nose - .04, sh.rear + .03, f), s1 = .93, xe = lerp(lead(s1), trail(s1), f), w = .011 * sc; mark([[xi + w, 0], [lerp(xi, xe, .5) + w * .6, span * .46], [xe + w * .2, span * s1], [xe - w * .2, span * s1], [lerp(xi, xe, .5) - w * .6, span * .46], [xi - w, 0]], g.mark, 0);
          if (i < m - 1) { const xm = lerp(xi, xe, .42), xb = lerp(xm, lerp(sh.rear, sh.nose, 1 - (i + .5) / (m - 1)), .5); mark([[xm + w * .5, span * .39], [xb - .02, span * .7], [xb - .028, span * .7], [xm - w * .5, span * .39]], g.mark, 0); } }
        mark([[X1, 0], [X1, .012 * sc], [X0, .008 * sc], [X0, 0]], g.mark, 0);
        for (let i = 0, k = n(8); i < k; i++) { const [px, pz] = spot(); mark(blobPts(px, pz, .012 * sc, 6), g.mark2, 0); }
      } else if (g.pattern === 'koi') for (let i = 0, m = n(6); i < m; i++) { const [px, pz] = spot(); mark(blobPts(px, pz, .07 * sc * (.6 + rnd() * .6)), i % 3 === 2 ? g.mark2 : g.mark); }
      { const fl = sh.manta || g.wing === 'eagle', sx = fl ? sh.nose - .09 : sh.nose - .17 - g.snout * .03, sz = fl ? sh.hw * .8 : .05; poly(x, blobPts(sx, sz, .013, 6), blend(g.edge, '#000000', .5), 0); }
      // The pale band round the rim, then a dark hairline on the very edge.
      if (g.margin > .04) { rim(x); x.strokeStyle = g.trim; x.lineWidth = g.margin * 26; x.stroke(); }
      rim(x); x.strokeStyle = g.edge; x.lineWidth = 2 + g.outline * 3; x.stroke();
      brushed(x, rnd, 256, 256, 110, false);
    });
    half(x, 256, () => {
      x.fillStyle = g.under; x.fillRect(0, 0, 256, 256);
      rim(x); x.strokeStyle = blend(g.under, g.base, .5); x.lineWidth = 22; x.stroke();
      x.strokeStyle = blend(g.under, g.edge, .75); x.lineWidth = 2.6; x.lineCap = 'round';
      for (let i = 0; i < 5; i++) { const gx0 = sh.nose - .12 - i * .024; x.beginPath(); x.moveTo(tx(gx0), tz(.028)); x.quadraticCurveTo(tx(gx0 - .012), tz(.05), tx(gx0 - .004), tz(.072)); x.stroke(); }
      x.lineWidth = 4; x.beginPath(); x.moveTo(tx(sh.nose - .065), tz(0)); x.quadraticCurveTo(tx(sh.nose - .06), tz(.04), tx(sh.nose - .075), tz(.05)); x.stroke();
      if (g.pattern === 'stars') for (let i = 0; i < 7; i++) poly(x, blobPts(sh.rear + .05 + rnd() * .12, rnd() * .09, .014), blend(g.base, g.under, .2), 0);
      brushed(x, rnd, 256, 256, 50, false);
    });
    if (gx) half(gx, 0, () => { for (const [pts, colour] of glows) poly(gx, pts, colour, 0); if (g.margin > .04) { rim(gx); gx.globalAlpha = .5; gx.strokeStyle = g.trim; gx.lineWidth = g.margin * 14; gx.stroke(); gx.globalAlpha = 1; } });
    swatchRow(x, gx, { fin: g.fin, finDark: blend(g.fin, g.edge, .5), finTip: g.trim, eye: g.eye, under: g.under, glow: blend(g.mark, '#fff6d8', .4) }, g.glow > .4);
    return { skin: c, glow: lit };
  }

  function ray(T, genes, opts = {}) {
    const g = { ...rayDefaults(), ...genes }, sh = rayShape(g), { span, lead, trail, X0, X1 } = sh, B = softBody(T), rs = rng(g.seed * 911 + 5), U = SWUV;
    const skin = skinOf(T, opts, paintRay(g, sh), g);
    const txu = v => (3 + clamp((X1 - v) / (X1 - X0), 0, 1) * 250) / 512, tzv = v => 1 - (3 + clamp(Math.abs(v) / span, 0, 1) * 250) / 288;
    const uvTop = (px, z) => [txu(px), tzv(z)], uvBelly = (px, z) => [.5 + txu(px), tzv(z)];
    const SS = [0, .05, .11, .18, .27, .38, .5, .63, .76, .88, 1], CC = [0, .1, .28, .5, .72, .9, 1], Hb = .05 * g.thick, bw = .068 + sh.hw * .3;
    const chip = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7 + g.seed) * 43758.5453; return v - Math.floor(v); };
    const humpAt = (px, z) => { const f = clamp((px - sh.rear) / (sh.nose - sh.rear), 0, 1); return Hb * Math.exp(-((z / bw) ** 2)) * Math.pow(Math.sin(Math.PI * clamp(f * .84 + .1, 0, 1)), .7); };
    const at = (i, j, top, sg) => {
      const s = SS[i], c = CC[j], z = s * span, px = lerp(lead(s), trail(s), c), prof = Math.sin(Math.PI * c), tw = .014 * g.thick * Math.pow(1 - s, .7) * Math.pow(prof, .6), hb = humpAt(px, z) * Math.pow(prof, .3);
      const jit = i > 0 && i < 10 && j > 0 && j < 6 ? 1 + (chip(i, j) - .5) * .5 : 1;
      return [px, top ? (tw + hb) * jit + (jit - 1) * .016 * (1 - s) + (i === 0 ? .012 * g.thick * prof : 0) : -(tw * .7 + hb * .45), z * sg, s, c];
    };
    // The disc: back and belly of both wings.
    B.as(1, () => { for (const sg of [1, -1]) for (const top of [1, 0]) B.facing([0, top ? 1 : -1, 0], () => { for (let i = 0; i < 10; i++) for (let j = 0; j < 6; j++) {
      const f = top ? uvTop : uvBelly, a = at(i, j, top, sg), b = at(i + 1, j, top, sg), c = at(i + 1, j + 1, top, sg), d = at(i, j + 1, top, sg), ua = f(a[0], a[2]), ub = f(b[0], b[2]), uc = f(c[0], c[2]), ud = f(d[0], d[2]);
      if ((i + j) % 2) { B.tri(a, b, c, ua, ub, uc); B.tri(a, c, d, ua, uc, ud); } else { B.tri(a, b, d, ua, ub, ud); B.tri(b, c, d, ub, uc, ud); }
    } }); });
    // Eyes: on the sides of the head for the ones that fly, up on the back for the ones that lie on the sand.
    const flyer = sh.manta || g.wing === 'eagle', ex = flyer ? sh.nose - .05 : sh.nose - .12 - g.snout * .03, ez = flyer ? sh.hw * .96 : .04 + g.thick * .006, ey = flyer ? .006 : humpAt(ex, ez) + .012, er = .019 * g.eyeSize, out = flyer ? 1 : .35;
    for (const sg of [1, -1]) {
      if (!flyer) B.gem([ex - .006, ey - .008, ez * sg], [er * 1.6, er * 1.1, er * 1.35], uvTop(ex - .04, ez * .5));
      B.gem([ex, ey + er * .35, (ez + er * .3 * out) * sg], [er, er * .9, er], U.eye);
      B.gem([ex + er * .25, ey + er * .75, (ez + er * .7 * out) * sg], [er * .5, er * .5, er * .5], U.dark);
      B.gem([ex + er * .6, ey + er * 1.1, (ez + er * .85 * out) * sg], [er * .2, er * .2, er * .2], U.white);
    }
    // Head lobes that scoop the water in, and the wide mouth between them.
    if (g.horns > .1) {
      const h = g.horns, hw = sh.hw, nx = sh.nose;
      for (const sg of [1, -1]) B.blade([[nx - .02, .004, hw * .5 * sg], [nx + .05 * h, -.004, hw * .52 * sg], [nx + .1 * h, -.016, hw * .7 * sg], [nx + .095 * h, -.02, hw * .98 * sg], [nx + .03 * h, -.008, hw * 1.12 * sg], [nx - .03, .004, hw * 1.05 * sg]],
        [nx + .03 * h, -.004, hw * .8 * sg], [0, 1, 0], .009, uvTop(nx - .03, hw * .6), U.finTip, .3, [0, 1, 1, 1, 0, 0]);
      B.gem([nx + .002, -.004, 0], [.01, .009, hw * .5], U.mouth);
    }
    // Thorns down the middle of the back.
    if (g.thorns > .15) for (let k = 0, m = Math.round(4 + g.thorns * 5); k < m; k++) { const px = lerp(sh.nose - .16, sh.rear + .02, k / (m - 1)), y = humpAt(px, 0) * .9 + .006; B.spike([px + .012, y, 0], [px - .016, y + .016 + .022 * g.thorns, 0], .009, U.bone, 3); }
    if (g.pelvic > .1) { const p = g.pelvic, r = sh.rear; for (const sg of [1, -1]) B.blade([[r + .07, -.004, .03 * sg], [r + .03, -.006, (.05 + .05 * p) * sg], [r - .02 - .05 * p, -.006, (.04 + .035 * p) * sg], [r - .03 - .03 * p, -.004, .012 * sg], [r + .01, -.004, .006 * sg]], [r + .01, -.004, (.03 + .02 * p) * sg], [0, 1, 0], .007, U.fin, U.finTip, .3, [0, 1, 1, 0, 0]); }
    // Tail: a whip, a skate's finned tail or a short paddle.
    const whip = g.tail === 'whip', TL = g.tailLen * (g.tail === 'paddle' ? .3 : whip ? .6 : .42), r0 = .017 * g.tailThick * (whip ? 1 : 1.5), xr = sh.rear + .03, xe = xr - TL, tp = t => [xr - t * TL, .004 * (1 - t), 0, t];
    B.as(2, () => {
      const n = whip ? 8 : 5;
      B.tube(Array.from({ length: n + 1 }, (_, i) => tp(i / n)), t => r0 * (whip ? Math.pow(1 - t, .7) : 1 - t * .6) + .003, 4, i => i % 2 ? U.finDark : U.fin, whip ? 1 : 1.3);
      const fold = (t, len, hgt, dn) => { const p = tp(t), sg = dn ? -1 : 1, y0 = sg * r0 * .6, q = v => t + v * len / TL; B.blade([[p[0], y0, 0, t], [p[0] - len * .35, y0 + sg * hgt, 0, q(.35)], [p[0] - len * .85, y0 + sg * hgt * .8, 0, q(.85)], [p[0] - len, y0, 0, q(1)]], [p[0] - len * .5, y0 + sg * hgt * .3, 0, q(.5)], [0, 0, 1], .006, U.fin, U.finTip, .35, [1, 1, 1, 0]); };
      if (whip) {
        if (g.tailFin > .15) fold(.08, .08 * g.tailFin, .04 * g.tailFin);
        if (g.barb > .2) { const p = tp(.24); B.spike([p[0], r0 * .5, 0, .24], [p[0] - .11 * g.barb, r0 * .5 + .018, 0, .24 + .11 * g.barb / TL], .007, U.bone, 3); }
      } else {
        const f = Math.max(.7, g.tailFin);
        fold(g.tail === 'paddle' ? .15 : .42, .08 * f, .055 * f); fold(g.tail === 'paddle' ? .45 : .66, .07 * f, .045 * f);
        if (g.tail === 'paddle') B.blade([[xe + .03, .04 * f, 0, .9], [xe - .04, .07 * f, 0, 1.1], [xe - .1, .05 * f, 0, 1.25], [xe - .125, 0, 0, 1.3], [xe - .1, -.05 * f, 0, 1.25], [xe - .04, -.06 * f, 0, 1.1], [xe + .03, -.03 * f, 0, .9]], [xe - .03, 0, 0, 1.05], [0, 0, 1], .008, U.fin, U.finTip, .3, [1, 1, 1, 1, 1, 1, 0]);
        else { fold(.84, .17, .055 * f); fold(.88, .1, .03 * f, true); }
      }
      if (g.tassel > .3) for (let k = 0; k < 5; k++) { const a = (k - 2) * .34, len = .14 * g.tassel * (.8 + rs() * .4), dz = Math.sin(a), wd = .012; B.blade([[xe + .01, 0, 0, 1], [xe - len * .5, 0, dz * len * .5 + wd, 1.5], [xe - len, 0, dz * len, 2], [xe - len * .5, 0, dz * len * .5 - wd, 1.5]], [xe - len * .5, 0, dz * len * .5, 1.5], [0, 1, 0], .004, k % 2 ? U.finTip : U.glow); }
      if (g.lantern > .3) { const l = g.lantern, c = [xe - .028 * l, 0, 0, 1.15]; B.gem(c, [.028 * l, .032 * l, .028 * l], U.glow); for (const s of [1, -1]) B.gem([c[0], s * .034 * l, 0, 1.15], [.018 * l, .008 * l, .018 * l], U.dark); }
    });
    // Ribbons flying from the wing tips.
    if (g.ribbons > .3) B.as(3, () => { for (const sg of [1, -1]) for (let q = 0; q < 6; q++) { const len = .34 * g.ribbons, a = q / 6, b = (q + 1) / 6, w0 = .017 * (1 - a * .85), w1 = .017 * (1 - b * .85), x0 = sh.tipX - a * len, x1 = sh.tipX - b * len;
      B.blade([[x0, 0, (span - w0) * sg, 1, a], [x0, 0, (span + w0) * sg, 1, a], [x1, 0, (span + w1) * sg, 1, b], [x1, 0, (span - w1) * sg, 1, b]], [(x0 + x1) / 2, 0, span * sg, 1, (a + b) / 2], [0, 1, 0], .003, q % 2 ? U.finTip : U.glow); } });
    // Lily pads rooted on the back, one in flower.
    if (g.lily > .3) { const spots = [[.55, 0], [.3, .5], [.72, -.55], [.12, -.3], [.86, .35]], m = Math.min(5, 2 + Math.round(g.lily * 2));
      for (let k = 0; k < m; k++) {
        const px = lerp(sh.rear, sh.nose, spots[k][0] * .8 + .08), z = spots[k][1] * bw * 1.3, r = .068 * (k ? .6 + rs() * .5 : 1.1) * Math.min(1.3, .7 + g.lily * .4), y = humpAt(px, z) + .014 + k * .003, turn = rs() * TAU, c = [px, y + .005, z];
        B.facing([0, 1, 0], () => { for (let q = 0; q < 9; q++) { const a0 = turn + q / 10 * TAU, a1 = turn + (q + 1) / 10 * TAU; B.tri(c, [px + Math.cos(a0) * r, y, z + Math.sin(a0) * r], [px + Math.cos(a1) * r, y, z + Math.sin(a1) * r], q % 2 ? U.moss : U.mossDark); } });
        if (k === 0) { for (let q = 0; q < 6; q++) { const a = q / 6 * TAU; B.spike([px + Math.cos(a) * .006, y + .006, z + Math.sin(a) * .006], [px + Math.cos(a) * .052, y + .04, z + Math.sin(a) * .052], .02, q % 2 ? U.petal : U.white, 3); } B.gem([px, y + .028, z], [.016, .018, .016], U.glow); }
      } }
    // Frost: shards down the spine and along the leading edges.
    if (g.frost > .3) {
      for (let k = 0; k < 6; k++) { const px = lerp(sh.nose - .1, sh.rear + .03, k / 5), y = humpAt(px, 0), h = (.035 + rs() * .04) * g.frost; B.spike([px, y, 0], [px - h * .5, y + h, (rs() - .5) * .03], .013 + h * .12, k % 2 ? U.ice : U.white, 4); }
      B.as(1, () => { for (const sg of [1, -1]) for (const s of [.3, .48, .66, .84, .97]) { const px = lead(s), h = (.03 + rs() * .03) * g.frost; B.spike([px - .014, .002, s * span * sg, s, .05], [px + h * .4, h * .8, (s * span + h * .5) * sg, s, .05], .012, U.ice, 3); } });
    }
    const soft = B.finish(skin.material), { rest, P, part, wa, wb, n } = soft, group = new T.Group(); group.add(soft.mesh);
    const NJ = 12, NK = 5, core = Math.min(.5, (sh.hw + .03) / span), tabs = [0, 1].map(() => Array.from({ length: NK }, () => ({ Z: new Float32Array(NJ + 2), Y: new Float32Array(NJ + 2), A: new Float32Array(NJ + 2) })));
    let phase = g.seed % 7, bank = 0;
    const MV = strider('ray', g.seed);
    return {
      motion: MV, parts: { wings: { ids: [1] }, tail: { ids: [2] }, ribbons: { ids: [3] }, body: { ids: [0] } }, soft: typeof soft === 'undefined' ? null : soft, group, shell: soft.mesh, materials: [skin.material], genes: g, triangles: n / 3,
      update(dt, inp = {}) {
        const { walk = 0, time = 0, turn = 0, hooked = false } = inp;
        const rush = hooked ? 1.7 : 1;
        phase += MV.step(dt, inp, rush, lerp(1, .42, g.ripple));
        bank += (clamp(turn * .09, -.28, .28) - bank) * (1 - Math.exp(-dt * 3));
        const A = .92 * MV.amp * (1 + g.ripple * .6) * (hooked ? 1.25 : 1), kS = lerp(1.5, .5, g.ripple) * GAIT.ray.lag, kC = lerp(.9, 5.2, g.ripple) * GAIT.ray.lag, pw = lerp(1, 1.9, g.ripple), step = span / NJ;
        for (let side = 0; side < 2; side++) for (let k = 0; k < NK; k++) {
          const tab = tabs[side][k]; let z = 0, y = 0;
          for (let j = 0; j <= NJ + 1; j++) {
            const sig = clamp((j / NJ - core) / (1 - core), 0, 1), th = (.05 + (side ? bank : -bank)) * sig + A * Math.pow(sig, pw) * Math.sin(phase - kS * sig - kC * k / (NK - 1));
            tab.A[j] = th; tab.Z[j] = z; tab.Y[j] = y; z += Math.cos(th) * step; y += Math.sin(th) * step;
          }
        }
        const sway = .17 + walk * .1, curl = -bank * .5;
        for (let v = 0, i = 0; v < n; v++, i += 3) {
          const px = rest[i], py = rest[i + 1], pz = rest[i + 2], kind = part[v];
          if (kind === 1 || kind === 3) {
            const side = pz < 0 ? 1 : 0, d = Math.min(NJ, Math.abs(pz) / step), j = Math.min(NJ - 1, Math.floor(d)), f = d - j, kf = (kind === 3 ? 1 : wb[v]) * (NK - 1), k0 = Math.min(NK - 2, Math.floor(kf)), kq = kf - k0, a = tabs[side][k0], b = tabs[side][k0 + 1];
            const Z = lerp(lerp(a.Z[j], a.Z[j + 1], f), lerp(b.Z[j], b.Z[j + 1], f), kq), Y = lerp(lerp(a.Y[j], a.Y[j + 1], f), lerp(b.Y[j], b.Y[j + 1], f), kq), th = lerp(lerp(a.A[j], a.A[j + 1], f), lerp(b.A[j], b.A[j + 1], f), kq);
            let ny = Y + py * Math.cos(th), nz = Z - py * Math.sin(th) + (kind === 3 ? Math.abs(pz) - span : 0);
            if (kind === 3) { const q = wb[v]; ny += .035 * q * Math.sin(phase * 1.7 - q * 4 + side * 2); nz += .03 * q * q * Math.sin(phase * 1.3 - q * 3); }
            P[i] = px; P[i + 1] = ny; P[i + 2] = side ? -nz : nz;
          } else if (kind === 2) {
            const t = wa[v], loose = Math.max(0, t - 1);
            P[i] = px; P[i + 1] = py + loose * .03 * Math.sin(phase * 1.4 - t * 4 + pz * 60); P[i + 2] = pz + TL * (sway * Math.pow(t, 1.5) * Math.sin(phase * .6 - t * 2.6) + curl * t * t);
          } else { P[i] = px; P[i + 1] = py; P[i + 2] = pz; }
        }
        soft.cut();
      },
      dispose() { soft.geo.dispose(); for (const m of skin.made) m.dispose(); skin.material.dispose(); },
    };
  }
  const pickOf = (r, list) => list[Math.floor(r() * list.length)];
  function randomRay(seed) {
    const r = rng(seed * 2971215073 >>> 0), g = rayDefaults();
    g.seed = seed;
    for (const [key, , lo, hi] of RAY.numbers) g[key] = lerp(lo, hi, r());
    g.wing = pickOf(r, RAY.choices.wing); g.pattern = pickOf(r, RAY.choices.pattern); g.tail = g.wing === 'guitar' ? 'fins' : g.wing === 'manta' || g.wing === 'eagle' ? 'whip' : pickOf(r, ['whip', 'whip', 'fins', 'paddle']);
    Object.assign(g, { horns: g.wing === 'manta' ? .7 + r() * .6 : 0, head: g.wing === 'eagle' ? .6 + r() * .6 : r() * .3, tassel: 0, ribbons: 0, lantern: 0, lily: 0, frost: 0, glow: 0, thorns: r() < .4 ? .5 + r() : 0, barb: r() < .5 ? .4 + r() * .8 : 0,
      ripple: g.wing === 'manta' || g.wing === 'eagle' ? r() * .15 : .3 + r() * .7, snout: g.wing === 'manta' ? 0 : r() * 1.3, span: g.wing === 'manta' || g.wing === 'eagle' ? .5 + r() * .12 : .32 + r() * .16, gloss: .3 + r() * .4, outline: .3 + r() * .5, margin: .3 + r() * .6, eyeSize: 1 + r() * .7 });
    const h = r(), far = h + .38 + r() * .24, scheme = Math.floor(r() * 3);
    if (scheme === 0) Object.assign(g, { base: hex(h, .5, .5), mark: hex(far, .85, .62), mark2: hex(h + .04, .6, .2), edge: hex(h + .05, .6, .14), under: hex(h + .05, .5, .93), trim: hex(h + .06, .6, .8), fin: hex(h, .55, .36) });
    else if (scheme === 1) Object.assign(g, { base: hex(h, .4, .82), mark: hex(far, .7, .4), mark2: hex(h + .08, .6, .5), edge: hex(far, .5, .2), under: hex(h, .3, .97), trim: hex(h, .5, .95), fin: hex(far, .6, .5) });
    else Object.assign(g, { base: hex(h, .5, .18), mark: hex(far, .5, .9), mark2: hex(far + .1, .8, .6), edge: hex(h, .6, .07), under: hex(h + .04, .3, .92), trim: hex(h, .4, .36), fin: hex(h, .5, .12) });
    g.eye = r() < .6 ? hex(.1 + r() * .08, .9, .6) : '#f4ecd0';
    return g;
  }
  // Genes for a species the game already has. q.genes (from the species table in creatures3d.js) has the last word.
  function rayFor(id, palette, q = {}) {
    const g = randomRay(hashOf(id) % 100000);
    if (q.genes) Object.assign(g, q.genes);
    if (palette && palette.length >= 4) {
      const P = pushed(palette), pale = g.pattern === 'veins' || g.pattern === 'net';
      Object.assign(g, { base: P.base, mark: pale ? apart(P.base, blend(P.light, '#ffffff', .3), .34) : apart(P.base, P.accent, .3), mark2: pale ? P.accent : apart(P.base, P.dark, .22), edge: blend(P.dark, '#000000', .3), under: blend(P.light, '#ffffff', .4), trim: apart(P.base, blend(P.light, P.accent, .25), .25), fin: blend(P.base, P.dark, .5) });
      if (q.eye) g.eye = q.eye;
    }
    if (q.horns) Object.assign(g, { wing: 'manta', horns: 1.1, span: .58, tail: 'whip', ripple: 0, snout: 0 });
    if (q.lure) g.lantern = 1;
    if (q.glowspots || q.lure) g.glow = .7;
    if (q.genes) Object.assign(g, q.genes);
    return g;
  }
  kinds.ray = { name: 'Ray', spec: RAY, defaults: rayDefaults, presets: rayPresets, build: ray, random: randomRay, view: 1.15 };

  // The spine of a long swimmer as a table from snout (0) to tail (1): how far the middle line is pushed and how it leans.
  function spineWave(tab, phase, amp, k, env, curl) {
    const N = tab.N;
    for (let i = 0; i <= N; i++) { const t = i / N; tab.Z[i] = amp * env(t) * Math.sin(phase - k * t) + curl * t * t; }
    for (let i = 0; i <= N; i++) { const a = Math.max(0, i - 1), b = Math.min(N, i + 1), s = -(tab.Z[b] - tab.Z[a]) / ((b - a) / N); tab.S[i] = s / Math.sqrt(1 + s * s); }
  }
  const spineTable = (N = 32) => ({ N, Z: new Float32Array(N + 1), S: new Float32Array(N + 1) });
  // The unrolled skin of sharks and whales: snout at the left, the ridge of the back along the top edge, the belly line
  // along the bottom; both flanks use the same picture.
  const skinUV = (px, v) => [(2 + clamp(.5 - px, 0, 1) * 508) / 512, 1 - (3 + clamp(v, 0, 1) * 250) / 288];
  const aroundV = f => (f <= .5 ? f * 2 : (1 - f) * 2);

  // =====================================================================================================================
  // Shark: a heavy chest tapering to a keeled tail stalk, a snout of its own kind, an underslung jaw that opens, tall back
  // fin, long side fins, a tail whose upper lobe is the longer. The whole body swings from the tail.
  // =====================================================================================================================
  const SHARK = {
    numbers: [
      ['girth', 'Girth', .7, 1.5, 1], ['snoutLen', 'Snout length', .6, 1.6, 1], ['headW', 'Head width', .7, 1.7, 1], ['jaw', 'Jaw and teeth', 0, 1.5, .8], ['eyeSize', 'Eye size', .6, 2, 1],
      ['dorsal', 'Back fin', .3, 1.8, 1], ['rake', 'Back fin rake', 0, 1, .5], ['dorsal2', 'Second back fin', 0, 1.5, .6], ['pectoral', 'Side fins', .5, 1.8, 1], ['pelvic', 'Belly fins', 0, 1.5, .7], ['anal', 'Anal fin', 0, 1.5, .5],
      ['tailUp', 'Tail upper lobe', .6, 2.4, 1.2], ['tailLow', 'Tail lower lobe', .2, 1.3, .6], ['keel', 'Tail keel', 0, 1.5, .6],
      ['lure', 'Lure', 0, 1.5, 0], ['barbels', 'Barbels', 0, 1.5, 0], ['spines', 'Fin spines', 0, 1.5, 0], ['crust', 'Crust and frost', 0, 1.5, 0], ['scars', 'Scars', 0, 1.5, .4],
      ['scale', 'Mark size', .5, 2, 1], ['density', 'Mark count', .3, 1.8, 1], ['outline', 'Outline', 0, 1, .4], ['shade', 'Pale belly', 0, 1, .9], ['gloss', 'Gloss', 0, 1, .4], ['glow', 'Glow', 0, 1, 0]],
    choices: { pattern: ['plain', 'tiger', 'leopard', 'grid', 'zebra', 'saddle'], snout: ['pointed', 'blunt', 'hammer', 'saw', 'goblin'] },
    labels: { pattern: 'Skin marks', snout: 'Snout' },
    colours: [['base', 'Back'], ['mark', 'Marks'], ['mark2', 'Second marks'], ['edge', 'Outline'], ['under', 'Belly'], ['fin', 'Fins'], ['finTip', 'Fin tips'], ['eye', 'Eyes']],
  };
  const sharkDefaults = () => {
    const g = { kind: 'shark', seed: 1, pattern: 'plain', snout: 'pointed', base: '#5f7486', mark: '#33404e', mark2: '#c9d6de', edge: '#1c2530', under: '#f4f1e6', fin: '#4d6072', finTip: '#1d2630', eye: '#f2efe0' };
    for (const [k, , , , d] of SHARK.numbers) g[k] = d;
    return g;
  };
  const sharkOf = (seed, o) => ({ ...sharkDefaults(), seed, ...o });
  const sharkPresets = {
    'Great white': sharkOf(2, { girth: 1.3, jaw: 1.3, dorsal: 1.15, pectoral: 1.2, tailUp: 1.05, tailLow: 1, keel: 1.2, scars: 1, dorsal2: .3, anal: .3, base: '#66727c', mark: '#3c464e', under: '#f6f4ec', fin: '#566069', finTip: '#2a3138', eye: '#16161a' }),
    'Tiger shark': sharkOf(5, { snout: 'blunt', pattern: 'tiger', girth: 1.2, headW: 1.25, jaw: 1.2, tailUp: 1.6, tailLow: .6, density: 1.2, base: '#8f8a6c', mark: '#3e3a2a', mark2: '#d9d2ae', edge: '#26241a', under: '#f5efd8', fin: '#7c775c', finTip: '#3e3a2a', eye: '#e8d27a' }),
    'Great hammerhead': sharkOf(9, { snout: 'hammer', headW: 1.25, dorsal: 1.7, rake: .25, pectoral: .9, tailUp: 1.5, jaw: .7, base: '#8d8468', mark: '#57503c', under: '#f4f0e0', fin: '#7a7258', finTip: '#3c382a', eye: '#f0e2a0' }),
    'Whale shark': sharkOf(14, { snout: 'blunt', pattern: 'grid', girth: 1.35, headW: 1.6, snoutLen: .7, jaw: .15, dorsal: .9, rake: .7, pectoral: 1.3, tailUp: 1.5, tailLow: .9, keel: 1.4, scars: 0, base: '#3f5d7c', mark: '#eef4f4', mark2: '#eef4f4', edge: '#1a2a3c', under: '#f2f4f0', fin: '#36506c', finTip: '#eef4f4', eye: '#1a1a20' }),
    'Leopard shark': sharkOf(19, { pattern: 'leopard', girth: .85, snoutLen: .9, dorsal: .8, dorsal2: 1.1, tailUp: 1.9, tailLow: .3, pectoral: 1.1, jaw: .4, keel: 0, base: '#d9c188', mark: '#3a2c1c', mark2: '#8a6a3c', edge: '#2a2014', under: '#fbf5e2', fin: '#c8ae76', finTip: '#3a2c1c', eye: '#f0d060' }),
    'Thresher': sharkOf(23, { girth: .95, snoutLen: .8, eyeSize: 1.6, dorsal: .9, tailUp: 2.4, tailLow: .35, pectoral: 1.5, jaw: .5, base: '#3d5f8c', mark: '#27405f', under: '#f3f5f2', fin: '#34527a', finTip: '#1c2c44', eye: '#14141a' }),
    'Blacktip reef': sharkOf(31, { pattern: 'plain', girth: .95, dorsal: 1.2, rake: .6, tailUp: 1.3, jaw: .8, base: '#b59a72', mark: '#7c6748', mark2: '#f6f0dc', under: '#faf6e8', fin: '#a88c64', finTip: '#17130f', eye: '#f2e6b0' }),
    'Goblin shark': sharkOf(37, { snout: 'goblin', girth: .9, jaw: 1.5, dorsal: .5, dorsal2: .8, anal: 1, pectoral: .7, tailUp: 1.7, tailLow: .25, keel: 0, eyeSize: .7, base: '#e3a9a6', mark: '#b8706e', under: '#f6dcd6', fin: '#8f9fc4', finTip: '#5e6f9a', eye: '#14141a' }),
    'Sawshark': sharkOf(43, { snout: 'saw', pattern: 'saddle', girth: .8, barbels: 1.2, jaw: .3, dorsal: .8, dorsal2: 1, anal: 0, tailUp: 1.2, tailLow: .3, base: '#b79a6c', mark: '#6c5434', mark2: '#f1e2bc', edge: '#3a2c1a', under: '#faf4e2', fin: '#a3875c', finTip: '#6c5434', eye: '#f0d060' }),
    'Lantern prowler': sharkOf(47, { snout: 'blunt', pattern: 'leopard', girth: 1.1, lure: 1.2, glow: .9, jaw: 1.4, eyeSize: 1.5, spines: 1, dorsal: .8, tailUp: 1.4, base: '#1e2636', mark: '#56f0d8', mark2: '#0e1420', edge: '#0a0e16', under: '#3a4a60', fin: '#161c2a', finTip: '#56f0d8', eye: '#d8fff6' }),
  };
  function paintShark(g, BL) {
    const c = sheet(512, 288); if (!c) return null;
    const lit = g.glow > .05 || g.lure > .3 ? sheet(512, 288) : null, x = c.getContext('2d'), gx = lit && lit.getContext('2d'), rnd = rng(g.seed * 6007 + 31), sc = g.scale, n = v => Math.max(1, Math.round(v * g.density));
    if (gx) { gx.fillStyle = '#000000'; gx.fillRect(0, 0, 512, 288); }
    const W = 508, H = 250, U = t => 2 + t * W, V = v => 3 + v * H, glows = [];
    const poly = (ctx, pts, colour, line = g.outline) => { ctx.beginPath(); pts.forEach((p, i) => ctx[i ? 'lineTo' : 'moveTo'](U(p[0]), V(p[1]))); ctx.closePath(); ctx.fillStyle = colour; ctx.fill(); if (line > .05) { ctx.lineWidth = 1 + line * 3; ctx.strokeStyle = g.edge; ctx.stroke(); } };
    const blobPts = (bu, bv, ru, rv, k = 9) => { const pts = []; for (let i = 0; i < k; i++) { const a = i / k * TAU, q = .74 + rnd() * .42; pts.push([bu + Math.cos(a) * ru * q, bv + Math.sin(a) * rv * q]); } return pts; };
    const mark = (pts, colour, line) => { poly(x, pts, colour, line); if (colour === g.mark && g.glow > .05) glows.push([pts, colour]); };
    x.save(); x.beginPath(); x.rect(0, 0, 512, 256); x.clip(); x.lineJoin = 'round';
    x.fillStyle = g.base; x.fillRect(0, 0, 512, 256);
    // A darker saddle of shadow along the ridge of the back, cut hard.
    { const pts = [[-.01, -.02]]; for (let i = 0; i <= 16; i++) pts.push([i / 16, .1 + (rnd() - .5) * .04]); pts.push([1.01, -.02]); poly(x, pts, blend(g.base, g.edge, .32), 0); }
    const b0 = .2 * BL, b1 = .86 * BL;                                     // where the marks run: behind the gills to the tail stalk
    if (g.pattern === 'tiger') for (let i = 0, m = n(13); i < m; i++) { const u = lerp(b0, b1, (i + .5) / m), w = .012 * sc * (.7 + rnd() * .7), len = .34 + rnd() * .26, j = (rnd() - .5) * .02; mark([[u - w, -.02], [u + w, -.02], [u + w * .7 + j, len * .55], [u + j * 2, len], [u - w * .7 + j, len * .55]], g.mark, 0); }
    else if (g.pattern === 'leopard') for (let i = 0, m = n(46); i < m; i++) { const u = lerp(.1 * BL, .98 * BL, rnd()), v = rnd() * .6, r = .013 * sc * (.6 + rnd() * .8); mark(blobPts(u, v, r, r * 2.1), g.mark, 0); if (r > .014 * sc) poly(x, blobPts(u, v, r * .42, r * .9, 6), g.mark2, 0); }
    else if (g.pattern === 'grid') {
      const cols = n(15), rows = 5;
      for (let i = 0; i < cols; i++) { const u = lerp(.04, .97, (i + .5) / cols); mark([[u - .004, -.02], [u + .004, -.02], [u + .004, .6], [u - .004, .6]], g.mark2, 0); for (let r = 0; r < rows; r++) mark(blobPts(u + .5 / cols + (rnd() - .5) * .01, (r + .5) / rows * .62, .008 * sc, .019 * sc, 6), g.mark, 0); }
    } else if (g.pattern === 'zebra') for (let i = 0, m = n(9); i < m; i++) { const u = lerp(.06 * BL, BL, (i + .3) / m), w = .022 * sc, s = (rnd() - .5) * .02; mark([[u - w, -.02], [u + w, -.02], [u + w + s, .3], [u + w * .8 - s, .72], [u - w * .8 - s, .72], [u - w + s, .3]], g.mark); }
    else if (g.pattern === 'saddle') {
      for (let i = 0, m = n(6); i < m; i++) { const u = lerp(.12 * BL, .95 * BL, (i + .5) / m), w = .034 * sc * (.8 + rnd() * .4); mark([[u - w, -.02], [u + w, -.02], [u + w * .6, .3], [u, .38], [u - w * .6, .3]], g.mark); }
      for (let i = 0, m = n(30); i < m; i++) mark(blobPts(lerp(.08, .95, rnd()), .08 + rnd() * .5, .005 * sc, .012 * sc, 5), rnd() < .5 ? g.mark2 : g.mark, 0);
    }
    // The pale belly, cut with a hard ragged line that dips at the gills.
    const line = u => .6 + .05 * Math.sin(u * 17 + g.seed) - .07 * Math.exp(-(((u - .22 * BL) / .05) ** 2));
    if (g.shade > .05) { const pts = [[-.01, 1.03]]; for (let i = 0; i <= 26; i++) { const u = i / 26; pts.push([u, line(u) + (rnd() - .5) * .035]); } pts.push([1.01, 1.03]); x.globalAlpha = Math.min(1, g.shade * 1.2); poly(x, pts, g.under, 0); x.globalAlpha = 1; }
    if (g.glow > .05) for (let i = 0; i < 22; i++) { const u = lerp(.08, .92, i / 21); mark(blobPts(u, line(u) + .08, .006, .016, 5), g.mark, 0); }
    // Five gill slits.
    x.strokeStyle = blend(g.edge, '#000000', .45); x.lineWidth = 3.2; x.lineCap = 'round';
    for (let i = 0; i < 5; i++) { const u = (.215 + i * .018) * BL; x.beginPath(); x.moveTo(U(u), V(.36)); x.quadraticCurveTo(U(u - .006), V(.5), U(u + .003), V(.64)); x.stroke(); }
    // Old scars: pale raked lines.
    x.strokeStyle = blend(g.base, '#fff8f0', .7); x.lineWidth = 1.8;
    for (let i = 0, m = Math.round(g.scars * 4); i < m; i++) { const u = lerp(.1, .8, rnd()), v = .12 + rnd() * .36, a = (rnd() - .5) * 1.2, len = .03 + rnd() * .04; for (let k = 0; k < 3; k++) { x.beginPath(); x.moveTo(U(u + k * .008), V(v + k * .03)); x.lineTo(U(u + k * .008 + Math.cos(a) * len), V(v + k * .03 + Math.sin(a) * len * 2)); x.stroke(); } }
    brushed(x, rnd, 512, 256, 190, true);
    x.restore();
    if (gx) { gx.save(); gx.beginPath(); gx.rect(0, 0, 512, 256); gx.clip(); for (const [pts, colour] of glows) poly(gx, pts, colour, 0); if (g.glow > .5) { gx.globalAlpha = .28; gx.fillStyle = g.mark; gx.fillRect(0, V(.74), 512, 80); gx.globalAlpha = 1; } gx.restore(); }
    swatchRow(x, gx, { fin: g.fin, finDark: blend(g.fin, g.edge, .5), finTip: g.finTip, eye: g.eye, under: g.under, glow: blend(g.mark, '#fff6d8', .4) }, g.glow > .4);
    return { skin: c, glow: lit };
  }

  function shark(T, genes, opts = {}) {
    const g = { ...sharkDefaults(), ...genes }, B = softBody(T), rs = rng(g.seed * 733 + 3), U = SWUV, blade = g.snout === 'saw' ? .2 * g.snoutLen : g.snout === 'goblin' ? .11 * g.snoutLen : 0;
    const xH = .5 - blade, BL = xH + .34, xAt = t => xH - t * BL, Wm = .092 * g.girth, Hm = .098 * g.girth, hw = g.headW, sl = g.snout === 'pointed' ? g.snoutLen : 1;
    const skin = skinOf(T, opts, paintShark(g, BL), g);
    const chip = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7 + g.seed) * 43758.5453; return v - Math.floor(v); };
    // t along the body, half width, height above and below the middle line (parts of the girth), how far the middle line is lifted.
    const head = g.snout === 'blunt' ? [[0, .36 * hw, .16, .12, -.2], [.035, .64 * hw, .38, .28, -.14], [.1, .82 * hw, .58, .46, -.06]]
      : g.snout === 'hammer' ? [[0, .2, .1, .08, -.1], [.04, .34, .22, .18, -.1], [.1, .5, .44, .38, -.05]]
      : g.snout === 'pointed' ? [[0, .03, .03, .03, -.16], [.05 * sl, .34 * hw, .25, .2, -.13], [.12 * sl, .62 * hw, .5, .42, -.06]]
      : [[0, .16, .09, .07, -.1], [.04, .36 * hw, .26, .2, -.1], [.1, .62 * hw, .5, .42, -.05]];
    const rows = [...head, [.2, .86 * (.5 + hw * .5), .76, .78, 0], [.3, 1, .95, 1, 0], [.4, 1, 1, .97, 0], [.52, .84, .86, .82, 0], [.64, .62, .66, .62, 0], [.76, .42, .46, .43, .02], [.87, .25, .3, .27, .04], [.95, .15 + g.keel * .05, .19, .17, .05], [1, .1, .15, .13, .05]];
    const at = (t, k) => { for (let i = 0; i < rows.length - 1; i++) if (t <= rows[i + 1][0]) { const f = sstep(0, 1, (t - rows[i][0]) / (rows[i + 1][0] - rows[i][0])); return lerp(rows[i][k], rows[i + 1][k], f); } return rows[rows.length - 1][k]; };
    const wide = t => Wm * at(t, 1), top = t => Hm * at(t, 2), bot = t => Hm * at(t, 3), midY = t => Hm * at(t, 4);
    B.loft(rows.map((r, i) => ({ x: xAt(r[0]), y: Hm * r[4], w: Wm * r[1], top: Hm * r[2], bot: Hm * r[3], e: i < 3 && g.snout === 'blunt' ? .8 : 1, key: i > 0 && i < rows.length - 1 ? i : undefined, chip: .16 })), 8, (s, f) => skinUV(s.x, aroundV(f)), chip);
    const tm0 = rows[1][0] * 1.25, tm1 = rows[2][0] * 1.55, back = skinUV(xAt(.4), .03), belly = skinUV(xAt(.4), .96);
    // The snouts that are tools: hammer, saw, goblin's blade.
    if (g.snout === 'hammer') {
      const s = .17 * hw, x0 = xAt(0), n = 5, y = midY(.03), pts = [[x0 + .012, y, 0]];
      for (let i = 1; i <= n; i++) pts.push([x0 + .012 - .05 * (i / n) ** 2, y, s * i / n]);
      pts.push([x0 - .075, y, s * 1.01], [x0 - .085, y, s * .55], [x0 - .11, y, wide(.12) * .8]);
      const all = [...pts, ...pts.slice(1).reverse().map(p => [p[0], p[1], -p[2]])];
      for (const sg of [1, -1]) B.facing([0, sg, 0], () => { const c = [x0 - .05, y + sg * .017, 0]; for (let i = 0; i < all.length; i++) B.tri(c, all[i], all[(i + 1) % all.length], sg > 0 ? skinUV(x0 - .05, .05) : belly); });
    } else if (blade) {
      const x0 = xH + .01, w = g.snout === 'saw' ? .022 : .04, y = midY(0) + .004;
      B.blade([[x0, y, w * 1.4], [x0 + blade * .6, y, w], [x0 + blade, y, w * .35], [x0 + blade, y, -w * .35], [x0 + blade * .6, y, -w], [x0, y, -w * 1.4]], [x0 + blade * .4, y, 0], [0, 1, 0], .012, skinUV(x0, .04));
      if (g.snout === 'saw') for (const sg of [1, -1]) for (let k = 0; k < 8; k++) { const px = x0 + blade * (.12 + k * .11), wz = lerp(w * 1.3, w * .45, .12 + k * .11); B.spike([px, y, wz * sg], [px - .006, y, (wz + (k % 2 ? .03 : .018)) * sg], .007, U.bone, 3); }
    }
    // Eyes: an iris, a pupil, a spark; out on the ends of the hammer if there is one.
    const er = .021 * g.eyeSize, et = rows[2][0] * 1.05, ex = g.snout === 'hammer' ? xAt(0) - .05 : xAt(et), ez = g.snout === 'hammer' ? .17 * hw * 1.0 : wide(et) * .93, ey = g.snout === 'hammer' ? midY(.03) + .004 : midY(et) + top(et) * .22;
    for (const sg of [1, -1]) { B.gem([ex, ey, ez * sg], [er, er, er * .8], U.eye); B.gem([ex + er * .15, ey + er * .2, (ez + er * .45) * sg], [er * .5, er * .62, er * .4], U.dark); B.gem([ex + er * .4, ey + er * .55, (ez + er * .62) * sg], [er * .2, er * .2, er * .16], U.white); }
    // The mouth: a dark roof under the head, teeth round it, and the lower jaw that drops.
    const jx = xAt(tm1), jy = midY(tm1) - bot(tm1) * .92, cx = xAt(tm0), cy = midY(tm0) - bot(tm0) * .96, wj = wide(tm1) * .8, wc = wide(tm0) * .62, tooth = .014 + .012 * g.jaw;
    B.facing([0, -1, 0], () => { B.quad([cx + .012, cy - .004, wc], [cx + .012, cy - .004, -wc], [jx, jy - .004, -wj], [jx, jy - .004, wj], U.mouth); });
    if (g.jaw > .25) for (let k = 0; k < 9; k++) { const f = k / 8, a = (f - .5) * 2.4, px = lerp(jx + .02, cx + .012, Math.cos(a) ** .5), pz = lerp(wc, wj, 1 - Math.cos(a)) * Math.sin(a) / Math.sin(1.2); B.spike([px, cy - .002, pz], [px + .003, cy - .002 - tooth, pz * .95], .0065, U.bone, 3); }
    B.as(1, () => {
      const drop = .014 + .02 * g.jaw, Hl = [jx, jy - .006, wj], Hr = [jx, jy - .006, -wj], Cl = [cx, cy - .008, wc], Cr = [cx, cy - .008, -wc], Cf = [cx + .014, cy - .008, 0], K = [lerp(jx, cx, .5), Math.min(jy, cy) - drop, 0];
      B.facing([0, 1, 0], () => { B.tri(Hl, Cl, Cf, U.mouth); B.tri(Hl, Cf, Hr, U.mouth); B.tri(Hr, Cf, Cr, U.mouth); });
      B.facing(B.from([K[0], K[1] + drop * .6, 0]), () => { B.tri(Hl, Cl, K, belly); B.tri(Cl, Cf, K, belly); B.tri(Cf, Cr, K, belly); B.tri(Cr, Hr, K, belly); B.tri(Hr, Hl, K, belly); });
      if (g.jaw > .25) for (const sg of [1, -1]) for (let k = 0; k < 4; k++) { const f = (k + .5) / 4, px = lerp(cx + .01, jx + .02, f), pz = lerp(wc * .55, wj * .85, f) * sg; B.spike([px, cy - .008, pz], [px + .002, cy - .008 + tooth * .9, pz * .96], .006, U.bone, 3); }
    });
    // Fins. Each is a blade with the tip banded in its own colour.
    const fin = (pts, mid, n, thick, tips, kind = 0, tone = U.fin) => B.as(kind, () => B.blade(pts, mid, n, thick, tone, U.finTip, .34, tips));
    { const d = g.dorsal, a = .36, b = .52, xa = xAt(a), xb = xAt(b), ya = midY(a) + top(a) * .9, yb = midY(b) + top(b) * .9, lean = .03 + g.rake * .09, hgt = .165 * d;
      fin([[xa, ya, 0], [lerp(xa, xb, .25) - lean * .3, ya + hgt * .55, 0], [lerp(xa, xb, .6) - lean, ya + hgt, 0], [xb - lean * .7, yb + hgt * .42, 0], [xb - .035, yb + hgt * .12, 0], [xb, yb, 0]], [lerp(xa, xb, .5) - lean * .3, ya + hgt * .32, 0], [0, 0, 1], .011 * g.girth, [0, 1, 1, 0, 0, 0], 0, back);
      if (g.spines > .3) B.spike([xa + .012, ya - .004, 0], [xa - .01 - lean * .3, ya + hgt * .6 * g.spines, 0], .008, U.bone, 3); }
    if (g.dorsal2 > .1) { const d = g.dorsal2, a = .74, b = .81, xa = xAt(a), xb = xAt(b), ya = midY(a) + top(a) * .9, hgt = .05 * d; fin([[xa, ya, 0], [lerp(xa, xb, .7), ya + hgt, 0], [xb - .03, ya + hgt * .3, 0], [xb, ya - .006, 0]], [lerp(xa, xb, .5), ya + hgt * .3, 0], [0, 0, 1], .006, [0, 1, 0, 0], 0, back); if (g.spines > .3) B.spike([xa + .008, ya - .003, 0], [xa - .012, ya + hgt * g.spines, 0], .006, U.bone, 3); }
    if (g.anal > .1) { const d = g.anal, a = .77, b = .83, xa = xAt(a), xb = xAt(b), ya = midY(a) - bot(a) * .9, hgt = .045 * d; fin([[xa, ya, 0], [lerp(xa, xb, .7), ya - hgt, 0], [xb - .03, ya - hgt * .3, 0], [xb, ya + .005, 0]], [lerp(xa, xb, .5), ya - hgt * .3, 0], [0, 0, 1], .006, [0, 1, 0, 0]); }
    const pa = .27, pb = .37, pecZ = wide(pa) * .88;
    for (const sg of [1, -1]) {
      const p = g.pectoral, xa = xAt(pa), xb = xAt(pb), y = midY(pa) - bot(pa) * .5, reach = .25 * p;
      fin([[xa, y, pecZ * sg], [xa - .03 * p, y - .012 * p, (pecZ + reach * .45) * sg], [xb - .1 * p, y - .05 * p, (pecZ + reach) * sg], [xb - .07 * p, y - .03 * p, (pecZ + reach * .5) * sg], [xb - .02, y - .006, (pecZ + .02) * sg], [xb, y, pecZ * .98 * sg]],
        [lerp(xa, xb, .6) - .02 * p, y - .012 * p, (pecZ + reach * .28) * sg], vunit([.1, 1, -.22 * sg]), .009, [0, 1, 1, 0, 0, 0], 2);
      if (g.pelvic > .1) { const q = g.pelvic, a = .6, b = .67, xc = xAt(a), xd = xAt(b), yy = midY(a) - bot(a) * .75, wz = wide(a) * .6;
        fin([[xc, yy, wz * sg], [xd - .025 * q, yy - .028 * q, (wz + .055 * q) * sg], [xd - .02, yy - .01, (wz + .01) * sg], [xd, yy, wz * .9 * sg]], [lerp(xc, xd, .6), yy - .008, (wz + .018 * q) * sg], vunit([0, 1, -.5 * sg]), .006, [0, 1, 0, 0]);
        if (q > 1) B.spike([xd, yy - .004, wz * .5 * sg], [xd - .05 * q, yy - .014, wz * .55 * sg], .006, belly, 3); }
      if (g.keel > .3) B.gem([xAt(.96), midY(.96), wide(.96) * 1.05 * sg], [.045, .006, .012 * g.keel], back);
      if (g.barbels > .3) B.spike([xAt(.03), midY(.03) - bot(.03) * .7, wide(.03) * .5 * sg], [xAt(.03) - .02, midY(.03) - bot(.03) - .05 * g.barbels, (wide(.03) * .5 + .03 * g.barbels) * sg], .005, U.finDark, 3);
    }
    // The tail: the upper lobe long and notched near its tip, the lower one short.
    const xP = xAt(1) + .012, yP = midY(1), up = g.tailUp, low = g.tailLow;
    fin([[xP + .03, yP + top(1) * .9, 0], [xP - .05 * up, yP + .09 * up, 0], [xP - .125 * up, yP + .175 * up, 0], [xP - .125 * up - .012, yP + .135 * up, 0], [xP - .09 * up, yP + .1 * up, 0], [xP - .04, yP, 0], [xP - .035 - .06 * low, yP - .115 * low, 0], [xP - .01 - .02 * low, yP - .05 * low, 0], [xP + .03, yP - bot(1) * .9, 0]],
      [xP - .03, yP + .01, 0], [0, 0, 1], .011, [0, 1, 1, 0, 0, 1, 1, 0, 0], 4, back);
    // Things some sharks carry: a lure on a stalk, a crust of barnacles or ice.
    const lx = xAt(.1), ly = midY(.1) + top(.1);
    if (g.lure > .3) B.as(5, () => { const l = g.lure, e = [lx + .13 * l, ly + .075 * l, 0]; B.tube([[lx, ly - .004, 0], [lx + .03 * l, ly + .06 * l, 0], [lx + .09 * l, ly + .09 * l, 0], e], () => .0055, 3, () => U.dark); B.gem([e[0] + .012, e[1] - .014, 0], [.024 * l, .026 * l, .024 * l], U.glow); });
    if (g.crust > .3) for (let k = 0, m = Math.round(4 + g.crust * 6); k < m; k++) { const t = .14 + rs() * .58, a = (rs() - .5) * 1.5, r = (.012 + rs() * .014) * g.crust, c = [xAt(t), midY(t) + top(t) * Math.cos(a) * .96, wide(t) * Math.sin(a) * .96]; if (k % 3 === 2) B.spike(c, [c[0] - r, c[1] + r * 3, c[2] + Math.sin(a) * r * 2], r * .8, U.ice, 4); else B.gem(c, [r * 1.3, r * .8, r * 1.1], k % 2 ? U.stone : U.white); }
    const soft = B.finish(skin.material), { rest, P, part, n } = soft, group = new T.Group(), tab = spineTable(); group.add(soft.mesh);
    let phase = g.seed % 7, gape = 0, curl = 0;
    const MV = strider('shark', g.seed);
    return {
      motion: MV, parts: { body: { ids: [0] }, jaw: { ids: [1] }, pectorals: { ids: [2] }, tail: { ids: [4] }, lure: { ids: [5] } }, soft: typeof soft === 'undefined' ? null : soft, group, shell: soft.mesh, materials: [skin.material], genes: g, triangles: n / 3,
      update(dt, inp = {}) {
        const { walk = 0, time = 0, turn = 0, hooked = false } = inp;
        phase += MV.step(dt, inp, hooked ? 1.6 : 1); const lag = 5.6 * GAIT.shark.lag;
        curl += (clamp(turn * .11, -.2, .2) - curl) * (1 - Math.exp(-dt * 4));
        const amp = .085 * MV.amp * (hooked ? 1.5 : 1);
        // The head hardly moves; the swing grows toward the tail.
        spineWave(tab, phase, amp, lag, t => .1 + .9 * Math.pow(t, 1.7), curl);
        // The jaw hangs a little open, snaps now and then, and gapes when hooked.
        const snap = Math.max(0, Math.sin(time * .9 + g.seed)) ** 10, want = hooked ? .55 : .05 + g.jaw * .09 + snap * .3 * Math.min(1, g.jaw);
        gape += (want - gape) * (1 - Math.exp(-dt * 9));
        const cg = Math.cos(-gape), sg = Math.sin(-gape), tail = Math.tan(clamp(amp * 5.5 * Math.sin(phase - lag - .9), -.6, .6)), pec = Math.sin(.17 * Math.sin(phase * .5) - .06 * walk), wag = .25 * Math.sin(time * 2.1 + g.seed);
        for (let v = 0, i = 0; v < n; v++, i += 3) {
          let px = rest[i], py = rest[i + 1], pz = rest[i + 2]; const kind = part[v];
          if (kind === 1) { const dx = px - jx, dy = py - jy; px = jx + dx * cg - dy * sg; py = jy + dx * sg + dy * cg; }
          else if (kind === 2) py += (Math.abs(pz) - pecZ) * (pec - (pz > 0 ? 1 : -1) * curl * 1.6);
          else if (kind === 4) pz += (xP - px) * tail;
          else if (kind === 5) pz += (px - lx) * wag;
          const tt = clamp(.5 - px, 0, 1) * 32, i0 = Math.min(31, tt | 0), f = tt - i0, Z = tab.Z[i0] + (tab.Z[i0 + 1] - tab.Z[i0]) * f, S = tab.S[i0] + (tab.S[i0 + 1] - tab.S[i0]) * f;
          P[i] = px - pz * S; P[i + 1] = py; P[i + 2] = Z + pz * Math.sqrt(1 - S * S);
        }
        soft.cut();
      },
      dispose() { soft.geo.dispose(); for (const m of skin.made) m.dispose(); skin.material.dispose(); },
    };
  }
  function randomShark(seed) {
    const r = rng(seed * 1597334677 >>> 0), g = sharkDefaults();
    g.seed = seed;
    for (const [key, , lo, hi] of SHARK.numbers) g[key] = lerp(lo, hi, r());
    g.snout = pickOf(r, ['pointed', 'pointed', 'blunt', 'blunt', 'hammer', 'saw', 'goblin']); g.pattern = pickOf(r, SHARK.choices.pattern);
    Object.assign(g, { girth: .85 + r() * .5, lure: 0, barbels: g.snout === 'saw' ? 1 : r() < .15 ? .8 : 0, spines: r() < .2 ? .6 + r() * .6 : 0, crust: 0, glow: 0, scars: r() * 1.2, tailUp: 1 + r() * (r() < .15 ? 1.4 : .7), tailLow: .3 + r() * .7, shade: .8 + r() * .2, gloss: .3 + r() * .4, outline: .2 + r() * .4, jaw: .3 + r() * 1.1, eyeSize: .8 + r() * .8 });
    const h = r() < .7 ? .55 + r() * .12 : r(), far = h + .4 + r() * .2, scheme = Math.floor(r() * 3);
    if (scheme === 0) Object.assign(g, { base: hex(h, .25, .45), mark: hex(h, .35, .22), mark2: hex(h, .2, .8), edge: hex(h, .4, .12), under: hex(h + .5, .25, .94), fin: hex(h, .28, .38), finTip: hex(h, .4, .14) });
    else if (scheme === 1) Object.assign(g, { base: hex(.1 + r() * .04, .45, .62), mark: hex(.07, .5, .22), mark2: hex(.11, .5, .85), edge: hex(.07, .5, .14), under: hex(.12, .6, .95), fin: hex(.09, .42, .55), finTip: hex(.07, .5, .16) });
    else Object.assign(g, { base: hex(h, .45, .2), mark: hex(far, .9, .6), mark2: hex(h, .5, .08), edge: hex(h, .5, .06), under: hex(h, .3, .4), fin: hex(h, .45, .15), finTip: hex(far, .9, .6) });
    g.eye = r() < .5 ? '#f2e6b0' : hex(.12, .9, .6);
    return g;
  }
  function sharkFor(id, palette, q = {}) {
    const g = randomShark(hashOf(id) % 100000);
    Object.assign(g, { snout: q.hammer ? 'hammer' : pickOf(rng(hashOf(id)), ['pointed', 'blunt']), barbels: 0, spines: 0 });
    if (q.genes) Object.assign(g, q.genes);
    if (palette && palette.length >= 4) {
      const P = pushed(palette), plain = P.accent === P.dark || lumOf(P.accent) < .2;
      Object.assign(g, { base: P.base, mark: apart(P.base, plain ? P.dark : P.accent, .26), mark2: apart(P.base, P.light, .2), edge: blend(P.dark, '#000000', .3), under: blend(P.light, '#ffffff', .45), fin: blend(P.base, P.dark, .3), finTip: apart(P.base, plain ? blend(P.dark, '#000000', .4) : P.accent, .3) });
    }
    if (q.eye) g.eye = q.eye;
    if (q.fierce) g.jaw = Math.max(g.jaw, .7 + q.fierce * .2);
    if (q.lure) g.lure = 1.1;
    if (q.glowspots || q.lure) g.glow = Math.max(g.glow, .7);
    if (q.genes) Object.assign(g, q.genes);
    return g;
  }
  kinds.shark = { name: 'Shark', spec: SHARK, defaults: sharkDefaults, presets: sharkPresets, build: shark, random: randomShark, view: 1 };

  // =====================================================================================================================
  // Whale: eight forms of sea mammal (rorqual, humpback, sperm whale, orca, beluga, right whale, dolphin, seal), each with
  // its own masses. Flukes lie flat and beat up and down; flippers scull; a breath goes up when it is at the surface.
  // Old ones carry barnacles, scars, moss, coral, stone plates, ice, or a shrine and a few pines.
  // =====================================================================================================================
  const WHALE = {
    numbers: [
      ['girth', 'Girth', .7, 1.5, 1], ['melon', 'Forehead', 0, 1.5, .5], ['jaw', 'Jaw and teeth', 0, 1.5, .6], ['eyeSize', 'Eye size', .6, 2, 1], ['flipper', 'Flippers', .5, 2.2, 1], ['knobs', 'Knobs', 0, 1.5, 0],
      ['dorsal', 'Back fin', 0, 2, 1], ['fluke', 'Flukes', .6, 1.6, 1], ['tusk', 'Tusk', 0, 1.5, 0], ['whiskers', 'Whiskers', 0, 1.5, 0], ['pleats', 'Throat pleats', 0, 1.5, .8],
      ['barnacles', 'Barnacles', 0, 1.5, .4], ['scars', 'Scars', 0, 1.5, .4], ['moss', 'Moss', 0, 1.5, 0], ['coral', 'Coral', 0, 1.5, 0], ['stones', 'Stone plates', 0, 1.5, 0], ['shrine', 'Shrine and pines', 0, 1.5, 0], ['frost', 'Ice', 0, 1.5, 0],
      ['scale', 'Mark size', .5, 2, 1], ['density', 'Mark count', .3, 1.8, 1], ['outline', 'Outline', 0, 1, .3], ['shade', 'Pale belly', 0, 1, .8], ['gloss', 'Gloss', 0, 1, .5], ['glow', 'Glow', 0, 1, 0]],
    choices: { pattern: ['plain', 'patches', 'mottle', 'spots', 'streaks', 'saddle', 'crescents'], form: ['rorqual', 'humpback', 'sperm', 'orca', 'beluga', 'right', 'dolphin', 'seal'] },
    labels: { pattern: 'Skin marks', form: 'Kind of whale' },
    colours: [['base', 'Back'], ['mark', 'Marks'], ['mark2', 'Second marks'], ['edge', 'Outline'], ['under', 'Belly'], ['fin', 'Flippers and flukes'], ['bone', 'Tusk and barnacles'], ['eye', 'Eyes']],
  };
  const whaleDefaults = () => {
    const g = { kind: 'whale', seed: 1, pattern: 'plain', form: 'rorqual', base: '#4f6f8c', mark: '#2e4660', mark2: '#a9c2d6', edge: '#182634', under: '#eef2ee', fin: '#3f5c78', bone: '#f6eedc', eye: '#f4e9c0' };
    for (const [k, , , , d] of WHALE.numbers) g[k] = d;
    return g;
  };
  const whaleOf = (seed, o) => ({ ...whaleDefaults(), seed, ...o });
  const whalePresets = {
    'Blue whale': whaleOf(3, { form: 'rorqual', pattern: 'streaks', pleats: 1.2, dorsal: .8, flipper: .9, barnacles: 0, base: '#5d7f9c', mark: '#3c5a76', mark2: '#b4cbdc', under: '#dfe9ee', fin: '#4a6a88' }),
    'Humpback': whaleOf(7, { form: 'humpback', pattern: 'plain', knobs: 1.2, flipper: 1.5, barnacles: 1.1, pleats: 1.1, scars: .6, base: '#2c3440', mark: '#1a2028', mark2: '#f2f2ec', edge: '#0e1218', under: '#f2f0e8', fin: '#262e3a' }),
    'Sperm whale': whaleOf(11, { form: 'sperm', pattern: 'mottle', scars: 1.4, jaw: 1.1, dorsal: .8, barnacles: .3, pleats: 0, shade: .25, base: '#5a5a62', mark: '#3e3e46', mark2: '#8a8a94', edge: '#1e1e24', under: '#c9c6c0', fin: '#48484f' }),
    'Orca': whaleOf(17, { form: 'orca', pattern: 'patches', dorsal: 1.5, flipper: 1.1, barnacles: 0, pleats: 0, scars: .3, base: '#16181e', mark: '#f6f6f0', mark2: '#8c949e', edge: '#08090c', under: '#f6f6f0', fin: '#121419', eye: '#f6e6b0' }),
    'Beluga': whaleOf(23, { form: 'beluga', pattern: 'plain', melon: 1.2, dorsal: .6, barnacles: 0, pleats: 0, scars: .3, shade: .3, base: '#eef2f2', mark: '#cfd8dc', mark2: '#ffffff', edge: '#8fa0aa', under: '#ffffff', fin: '#dfe6e8', eye: '#1c2026' }),
    'Narwhal': whaleOf(29, { form: 'beluga', pattern: 'spots', melon: .8, tusk: 1.2, dorsal: .5, barnacles: 0, pleats: 0, density: 1.3, base: '#b9c2c6', mark: '#3e484e', mark2: '#eef2f2', edge: '#2a3238', under: '#f6f8f6', fin: '#7c888e', eye: '#14181c' }),
    'Right whale': whaleOf(37, { form: 'right', pattern: 'plain', barnacles: 1.4, dorsal: 0, flipper: 1, pleats: 0, scars: .5, shade: .35, base: '#22262c', mark: '#12151a', mark2: '#e8e4d8', edge: '#0a0c10', under: '#d8d8d0', fin: '#1c2026' }),
    'Bottlenose dolphin': whaleOf(41, { form: 'dolphin', pattern: 'saddle', dorsal: 1.1, barnacles: 0, pleats: 0, scars: .5, eyeSize: 1.4, base: '#8a9aa8', mark: '#566572', mark2: '#c6d2da', edge: '#2a343c', under: '#f4f2ea', fin: '#62727f' }),
    'Harbour seal': whaleOf(47, { form: 'seal', pattern: 'spots', whiskers: 1.1, eyeSize: 1.7, barnacles: 0, pleats: 0, dorsal: 0, density: 1.4, base: '#a9a294', mark: '#4c463c', mark2: '#e6e0d2', edge: '#2e2a24', under: '#efe9dc', fin: '#8a8376', eye: '#1a1612' }),
    'Island back': whaleOf(53, { form: 'humpback', pattern: 'crescents', knobs: 1, flipper: 1.6, moss: 1.2, shrine: 1.2, barnacles: 1, glow: .4, base: '#3d5a66', mark: '#bfe6dc', mark2: '#e6f2e8', edge: '#14242a', under: '#e6efe6', fin: '#31494f' }),
  };
  // Each form: body stations [t, half width, height above, height below, lift of the middle line, squareness], then where its parts sit.
  const WHALES = {
    rorqual: { girth: .92, eye: .19, blow: .17, mouth: .2, dorsal: [.72, .07, .045, .8], flip: [.17, .05, .6], fluke: 1, rows: [[0, .1, .05, .09, -.12], [.04, .46, .2, .42, -.14], [.12, .78, .46, .82, -.08], [.22, .96, .82, 1.02, 0], [.36, 1, 1, 1, 0], [.5, .92, .95, .86, 0], [.64, .68, .72, .62, .02], [.78, .4, .46, .38, .05], [.9, .19, .27, .22, .08], [1, .08, .13, .11, .08]] },
    humpback: { girth: 1, eye: .19, blow: .16, mouth: .2, dorsal: [.64, .08, .04, .4], flip: [.3, .07, .3], fluke: 1.15, rows: [[0, .14, .07, .1, -.1], [.04, .5, .26, .44, -.12], [.12, .86, .56, .86, -.06], [.24, 1.08, .92, 1.08, 0], [.38, 1.14, 1.06, 1.06, 0], [.52, 1, 1, .9, 0], [.66, .7, .76, .64, .02], [.8, .4, .46, .38, .05], [.91, .19, .27, .22, .08], [1, .08, .13, .11, .08]] },
    sperm: { girth: 1, eye: .26, blow: .03, mouth: .24, dorsal: [.64, .1, .04, .3], flip: [.1, .06, .5], fluke: 1.1, rows: [[0, .5, .72, .5, .12, .55], [.03, .64, .9, .66, .12, .55], [.15, .7, 1, .76, .1, .6], [.3, .82, 1.02, .9, .05, .75], [.42, .96, 1, 1, 0], [.56, .86, .9, .86, 0], [.7, .6, .66, .58, .02], [.82, .36, .44, .36, .05], [.92, .18, .25, .2, .07], [1, .08, .13, .11, .07]] },
    orca: { girth: 1.05, eye: .13, blow: .12, mouth: .13, dorsal: [.4, .13, .2, .25], flip: [.17, .1, .45], fluke: 1, rows: [[0, .08, .06, .07, -.06], [.05, .46, .4, .42, -.04], [.14, .82, .8, .82, 0], [.28, 1.02, 1, 1.02, 0], [.42, 1.02, 1, .96, 0], [.56, .84, .86, .8, 0], [.7, .58, .62, .55, .02], [.82, .34, .42, .35, .05], [.92, .17, .25, .2, .07], [1, .08, .13, .11, .07]] },
    beluga: { girth: 1, eye: .12, blow: .1, mouth: .1, dorsal: [.5, .2, .014, .5], flip: [.1, .07, .4], fluke: .95, rows: [[0, .16, .1, .12, -.2], [.035, .46, .5, .4, -.06], [.09, .62, .78, .56, .02], [.16, .66, .68, .62, 0], [.3, 1, .98, 1, 0], [.44, 1.02, 1, .98, 0], [.58, .84, .84, .8, 0], [.72, .56, .6, .54, .02], [.84, .32, .4, .33, .05], [.93, .16, .24, .2, .07], [1, .08, .13, .11, .07]] },
    right: { girth: 1.22, eye: .27, blow: .2, mouth: .27, dorsal: [.6, .1, 0, 0], flip: [.16, .1, .4], fluke: 1.2, rows: [[0, .3, .28, .42, .06], [.06, .64, .6, .88, .06], [.2, .92, .9, 1.1, .03], [.35, 1.1, 1.04, 1.06, 0], [.5, 1, .96, .9, 0], [.64, .74, .76, .66, .02], [.78, .42, .48, .4, .05], [.9, .2, .27, .22, .08], [1, .08, .13, .11, .08]] },
    dolphin: { girth: .92, eye: .12, blow: .13, mouth: .1, dorsal: [.42, .12, .1, .7], flip: [.15, .055, .6], fluke: .9, rows: [[0, .07, .05, .05, -.1], [.05, .12, .09, .09, -.1], [.085, .36, .46, .3, -.02], [.16, .64, .74, .6, 0], [.3, .94, .96, .96, 0], [.42, 1, 1, .95, 0], [.56, .82, .86, .8, 0], [.7, .56, .62, .55, .02], [.82, .33, .42, .35, .05], [.92, .16, .25, .2, .07], [1, .08, .13, .11, .07]] },
    seal: { girth: 1.05, eye: .06, blow: -1, mouth: .05, dorsal: [.5, .1, 0, 0], flip: [.13, .07, .5], fluke: .7, rows: [[0, .16, .14, .16, 0], [.04, .44, .42, .4, .02], [.1, .58, .56, .54, .03], [.17, .5, .5, .5, .01], [.32, .96, .9, 1, 0], [.48, 1, .95, 1, 0], [.64, .8, .76, .8, 0], [.8, .5, .46, .5, 0], [.92, .28, .24, .26, 0], [1, .18, .1, .1, 0]] },
  };
  function paintWhale(g, F) {
    const c = sheet(512, 288); if (!c) return null;
    const lit = g.glow > .05 || g.shrine > .3 ? sheet(512, 288) : null, x = c.getContext('2d'), gx = lit && lit.getContext('2d'), rnd = rng(g.seed * 4513 + 7), sc = g.scale, n = v => Math.max(1, Math.round(v * g.density));
    if (gx) { gx.fillStyle = '#000000'; gx.fillRect(0, 0, 512, 288); }
    const BL = .9, U = t => 2 + t * BL * 508, V = v => 3 + v * 250, glows = [];
    const poly = (ctx, pts, colour, line = g.outline) => { ctx.beginPath(); pts.forEach((p, i) => ctx[i ? 'lineTo' : 'moveTo'](U(p[0]), V(p[1]))); ctx.closePath(); ctx.fillStyle = colour; ctx.fill(); if (line > .05) { ctx.lineWidth = 1 + line * 3; ctx.strokeStyle = g.edge; ctx.stroke(); } };
    const blobPts = (bu, bv, ru, rv, k = 9) => { const pts = []; for (let i = 0; i < k; i++) { const a = i / k * TAU, q = .74 + rnd() * .42; pts.push([bu + Math.cos(a) * ru * q, bv + Math.sin(a) * rv * q]); } return pts; };
    const mark = (pts, colour, line) => { poly(x, pts, colour, line); if (colour === g.mark && g.glow > .05) glows.push([pts, colour]); };
    x.save(); x.beginPath(); x.rect(0, 0, 512, 256); x.clip(); x.lineJoin = 'round';
    x.fillStyle = g.base; x.fillRect(0, 0, 512, 256);
    { const pts = [[-.02, -.02]]; for (let i = 0; i <= 16; i++) pts.push([i / 16 * 1.12, .12 + (rnd() - .5) * .05]); pts.push([1.14, -.02]); poly(x, pts, blend(g.base, g.edge, .3), 0); }
    // The pale belly: from the chin back, with a ragged hard edge.
    const line = t => (g.form === 'sperm' ? .86 : g.form === 'right' ? .8 : .64) + .04 * Math.sin(t * 15 + g.seed);
    if (g.shade > .05) { const pts = [[-.02, 1.03]]; for (let i = 0; i <= 24; i++) { const t = i / 24 * 1.12; pts.push([t, line(t) + (rnd() - .5) * .04 + sstep(.6, 1, t) * .12]); } pts.push([1.14, 1.03]); poly(x, pts, g.under, 0); }
    if (g.pattern === 'patches') {
      mark(blobPts(F.eye + .02, .36, .034 * sc, .1 * sc, 8), g.mark, 0);                                               // the patch behind the eye
      mark([[-.02, 1.03], [-.02, .7], [.1, .6], [.3, .66], [.5, .72], [.6, .52], [.7, .4], [.78, .5], [.74, .7], [.9, .8], [1.14, .84], [1.14, 1.03]], g.mark, 0);   // chin, belly and the lobe up the flank
      mark([[F.dorsal[0] + .04, -.02], [F.dorsal[0] + .2, -.02], [F.dorsal[0] + .16, .2], [F.dorsal[0] + .07, .3]], g.mark2, 0);  // the grey saddle behind the fin
    } else if (g.pattern === 'mottle') for (let i = 0, m = n(44); i < m; i++) { const r = .016 * sc * (.6 + rnd()); mark(blobPts(rnd() * 1.05, rnd() * .78, r, r * 2.2), i % 3 ? g.mark : g.mark2, 0); }
    else if (g.pattern === 'spots') for (let i = 0, m = n(70); i < m; i++) { const v = rnd() ** 1.5 * .8, r = .008 * sc * (.6 + rnd()) * (1.3 - v); mark(blobPts(rnd() * 1.05, v, r, r * 2.2, 6), i % 6 === 5 ? g.mark2 : g.mark, 0); }
    else if (g.pattern === 'streaks') for (let i = 0, m = n(54); i < m; i++) { const r = .005 * sc * (.6 + rnd()); mark(blobPts(rnd() * 1.05, rnd() * .62, r * (2 + rnd() * 3), r * 2.4, 6), i % 4 ? g.mark2 : g.mark, 0); }
    else if (g.pattern === 'saddle') {
      mark([[-.02, -.02], [.1, .16], [.3, .3], [F.dorsal[0], .44], [F.dorsal[0] + .16, .3], [.86, .12], [1.14, -.02]], g.mark, 0);
      mark([[F.eye, .5], [.34, .46], [F.dorsal[0] + .12, .56], [.8, .5], [F.dorsal[0] + .12, .64], [.34, .58]], g.mark2, 0);
    } else if (g.pattern === 'crescents') for (let i = 0, m = n(20); i < m; i++) { const u = .06 + rnd() * .9, v = rnd() * .66, r = .022 * sc * (.6 + rnd() * .8), a0 = rnd() * TAU, pts = []; for (let k = 0; k <= 6; k++) { const a = a0 + k / 6 * 2.4; pts.push([u + Math.cos(a) * r, v + Math.sin(a) * r * 2.2]); } for (let k = 6; k >= 0; k--) { const a = a0 + k / 6 * 2.4; pts.push([u + Math.cos(a) * r * .68 + r * .12, v + Math.sin(a) * r * 1.5]); } mark(pts, g.mark, 0); }
    // Throat pleats: long grooves from the chin to the navel.
    x.strokeStyle = blend(g.under, g.edge, .55); x.lineWidth = 2.4; x.lineCap = 'round';
    if (g.pleats > .1 && (g.form === 'rorqual' || g.form === 'humpback')) for (let i = 0, m = Math.round(3 + g.pleats * 4); i < m; i++) { const v = lerp(.68, .99, (i + .5) / m); x.beginPath(); x.moveTo(U(.03), V(v - .03)); x.quadraticCurveTo(U(.25), V(v + .02), U(.5 + rnd() * .06), V(v)); x.stroke(); }
    // The line of the mouth, and a pale crescent that makes the small eye findable.
    x.strokeStyle = blend(g.edge, '#000000', .3); x.lineWidth = 3.4; x.beginPath(); x.moveTo(U(0), V(.7));
    x.quadraticCurveTo(U(F.mouth * .5), V(g.form === 'right' ? .3 : g.form === 'sperm' ? .92 : .6), U(F.mouth), V(g.form === 'sperm' ? .9 : .62)); x.stroke();
    poly(x, blobPts(F.eye + .012, .5, .016, .05, 7), blend(g.base, g.under, .55), 0);
    poly(x, blobPts(F.blow, 0, .012, .035, 6), blend(g.edge, '#000000', .5), 0);
    // Barnacle patches and the pale rough skin of old heads.
    for (let i = 0, m = Math.round(g.barnacles * 9); i < m; i++) { const u = rnd() < .7 ? rnd() * .22 : .9 + rnd() * .2, v = rnd() < .5 ? rnd() * .2 : .6 + rnd() * .35; poly(x, blobPts(u, v, .012, .03, 6), g.bone, .4); }
    // Scars: raked lines and the rings that suckers leave.
    x.strokeStyle = blend(g.base, '#fff8f0', .72); x.lineWidth = 1.8;
    for (let i = 0, m = Math.round(g.scars * 6); i < m; i++) { const u = rnd() * .8, v = .1 + rnd() * .5, a = (rnd() - .5) * 1.4, len = .03 + rnd() * .05; if (i % 3 === 2) { x.beginPath(); x.ellipse(U(u), V(v), 5 + rnd() * 5, 5 + rnd() * 5, 0, 0, TAU); x.stroke(); } else for (let k = 0; k < 3; k++) { x.beginPath(); x.moveTo(U(u + k * .008), V(v + k * .03)); x.lineTo(U(u + k * .008 + Math.cos(a) * len), V(v + k * .03 + Math.sin(a) * len * 2)); x.stroke(); } }
    brushed(x, rnd, 512, 256, 200, true);
    x.restore();
    if (gx) { gx.save(); gx.beginPath(); gx.rect(0, 0, 512, 256); gx.clip(); for (const [pts, colour] of glows) poly(gx, pts, colour, 0); gx.restore(); }
    swatchRow(x, gx, { fin: g.fin, finDark: blend(g.fin, g.edge, .5), finTip: blend(g.fin, g.mark2, .7), eye: g.eye, under: g.under, glow: g.shrine > .3 ? '#ffd98a' : blend(g.mark, '#fff6d8', .4), bone: g.bone }, g.glow > .4);
    return { skin: c, glow: lit };
  }

  function whale(T, genes, opts = {}) {
    const g = { ...whaleDefaults(), ...genes }, F = WHALES[g.form] || WHALES.rorqual, B = softBody(T), rs = rng(g.seed * 577 + 11), U = SWUV, seal = g.form === 'seal';
    const skin = skinOf(T, opts, paintWhale(g, F), g), Wm = .116 * g.girth * F.girth, Hm = .116 * g.girth * F.girth, xAt = t => .5 - t * .9;
    const rows = F.rows.map((r, i) => (g.form === 'beluga' || g.form === 'dolphin') && (i === 1 || i === 2) ? [r[0], r[1], r[2] * (.7 + g.melon * .5), r[3], r[4], r[5]] : r);
    const chip = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7 + g.seed) * 43758.5453; return v - Math.floor(v); };
    const at = (t, k) => { for (let i = 0; i < rows.length - 1; i++) if (t <= rows[i + 1][0]) { const f = sstep(0, 1, (t - rows[i][0]) / (rows[i + 1][0] - rows[i][0])); return lerp(rows[i][k], rows[i + 1][k], f); } return rows[rows.length - 1][k]; };
    const wide = t => Wm * at(t, 1), top = t => Hm * at(t, 2), bot = t => Hm * at(t, 3), midY = t => Hm * at(t, 4);
    const onBack = (t, a, lift = 0) => [xAt(t), midY(t) + top(t) * Math.cos(a) * .97 + lift, wide(t) * Math.sin(a) * .97];
    B.loft(rows.map((r, i) => ({ x: xAt(r[0]), y: Hm * r[4], w: Wm * r[1], top: Hm * r[2], bot: Hm * r[3], e: r[5] || 1, key: i > 0 && i < rows.length - 1 ? i : undefined, chip: .13 })), 10, (s, f) => skinUV(s.x, aroundV(f)), chip);
    if (rows[0][1] > .2) { const r = rows[0], x0 = xAt(0) + .012 * (g.form === 'sperm' ? 1.5 : 1), e = r[5] || 1, ring = []; for (let j = 0; j < 10; j++) { const a = j / 10 * TAU, cy = Math.cos(a), sy = Math.sin(a); ring.push([xAt(0), Hm * r[4] + Math.sign(cy) * Math.abs(cy) ** e * Hm * (cy > 0 ? r[2] : r[3]), Math.sign(sy) * Math.abs(sy) ** e * Wm * r[1]]); }
      B.facing([1, 0, 0], () => { for (let j = 0; j < 10; j++) B.tri([x0, Hm * r[4], 0], ring[j], ring[(j + 1) % 10], skinUV(.49, aroundV((j + .5) / 10))); }); }
    const back = skinUV(xAt(.32), .03), belly = skinUV(xAt(.4), .97);
    // The eye: small and low, with a pupil and a spark.
    const er = .012 * g.eyeSize * (seal || g.form === 'dolphin' ? 1.4 : 1), ex = xAt(F.eye), ey = midY(F.eye) - bot(F.eye) * (seal ? -.25 : .12), ez = wide(F.eye) * .95;
    for (const sg of [1, -1]) { B.gem([ex, ey, ez * sg], [er, er, er * .8], U.eye); B.gem([ex + er * .15, ey + er * .15, (ez + er * .45) * sg], [er * .52, er * .62, er * .4], U.dark); B.gem([ex + er * .4, ey + er * .5, (ez + er * .62) * sg], [er * .2, er * .2, er * .16], U.white); }
    // Blowhole lips.
    const bp = F.blow < 0 ? null : [xAt(F.blow), midY(F.blow) + top(F.blow) * .99, g.form === 'sperm' ? Wm * .2 : 0];
    if (bp) B.gem([bp[0] + .012, bp[1], bp[2]], [.022, .012, .016], back);
    // The sperm whale's narrow jaw, which drops; its teeth are only in the lower one.
    const jx = xAt(.25), jy = midY(.25) - bot(.25) * .9;
    if (g.form === 'sperm') B.as(1, () => { const x1 = xAt(.03), y1 = midY(.03) - bot(.03) * .98, w0 = Wm * .22, w1 = Wm * .1, d = .012 + g.jaw * .008;
      B.facing(B.from([(jx + x1) / 2, (jy + y1) / 2 - d * .5, 0]), () => { const a = [jx, jy, w0], b = [jx, jy, -w0], c = [x1, y1, w1], e = [x1, y1, -w1], k0 = [jx, jy - d, 0], k1 = [x1 + .01, y1 - d * .6, 0]; B.quad(a, c, e, b, U.mouth); B.quad(a, k0, k1, c, belly); B.quad(b, e, k1, k0, belly); B.tri(c, k1, e, belly); });
      if (g.jaw > .25) for (const sg of [1, -1]) for (let k = 0; k < 7; k++) { const f = (k + .5) / 7, px = lerp(x1, jx, f * .8), pz = lerp(w1, w0, f) * .8 * sg; B.spike([px, lerp(y1, jy, f * .8), pz], [px + .002, lerp(y1, jy, f * .8) + .014 + .008 * g.jaw, pz], .006, U.bone, 3); } });
    // Flippers: each form has its own; the humpback's are a third of its length and knobbed.
    const fa = .27, fz = wide(fa) * .86, fy = midY(fa) - bot(fa) * .5, L = F.flip[0] * g.flipper, Wd = F.flip[1] * (.75 + g.flipper * .25);
    for (const sg of [1, -1]) {
      const dir = vunit([-F.flip[2], -.2, sg]), pt = (al, bk) => [xAt(fa) + dir[0] * al * L - bk * Wd, fy + dir[1] * al * L, fz * sg + dir[2] * al * L];
      const pts = [...[0, .3, .58, .84].map((a, i) => pt(a, (g.knobs > .3 && i % 2 ? -.2 * g.knobs : 0) + a * .12)), pt(1, .4), pt(.9, .85), pt(.6, 1.08), pt(.25, 1.12), pt(0, 1)];
      B.as(2, () => { B.blade(pts, pt(.4, .55), vunit([.05, 1, .25 * sg]), .013 * g.girth, U.fin, U.finTip, .3, [0, 0, 0, 1, 1, 1, 0, 0, 0]);
        if (g.knobs > .3 || g.barnacles > .8) for (const a of [.3, .58, .84]) B.gem(pt(a, -.1), [.014, .01, .014], U.bone);
        if (seal) for (let k = 0; k < 3; k++) B.spike(pt(.95, .3 + k * .25), pt(1.18, .3 + k * .25), .006, U.dark, 3); });
    }
    // Back fin: a hook, a tall blade, a hump with knuckles behind it, or none.
    const [dt0, dLen, dH, dRake] = F.dorsal, hgt = dH * g.dorsal;
    if (hgt > .008) { const xa = xAt(dt0), ya = midY(dt0) + top(dt0) * .93, rk = dRake * hgt * .9, len = dLen * (.7 + g.dorsal * .3);
      B.blade([[xa, ya, 0], [xa - len * .42 - rk * .3, ya + hgt * .62, 0], [xa - len * .8 - rk, ya + hgt, 0], [xa - len * .86 - rk * .45, ya + hgt * .4, 0], [xa - len, midY(dt0 + len / .9) + top(dt0 + len / .9) * .93, 0]], [xa - len * .5 - rk * .2, ya + hgt * .3, 0], [0, 0, 1], .013 * g.girth, back, U.finTip, .3, [0, 1, 1, 0, 0]); }
    if (g.form === 'sperm' || g.form === 'beluga') for (let k = 0; k < 5; k++) { const t = (g.form === 'sperm' ? .72 : .46) + k * .055, p = onBack(t, 0); B.gem(p, [.026, .012 + .006 * g.dorsal, .014], back); }
    // Flukes: two flat lobes with a notch between; a seal's hind flippers are the same thing, narrower.
    const fl = F.fluke * g.fluke, xP = xAt(1) + .012, yP = midY(1);
    for (const sg of [1, -1]) B.as(4, () => B.blade([[xP + .045, yP, 0], [xP + .015, yP, .035 * sg], [xP - .03, yP, .12 * fl * sg], [xP - .088, yP, .215 * fl * sg], [xP - .104, yP, .15 * fl * sg], [xP - .09, yP, .075 * fl * sg], [xP - .066, yP, 0]], [xP - .03, yP, .06 * fl * sg], [0, 1, 0], .014, U.fin, U.finTip, .26, [0, 0, 0, 1, 1, 1, 0]));
    // Tusk, whiskers, tubercles.
    if (g.tusk > .2) { const l = .42 * g.tusk, x0 = xAt(0) - .01, y0 = midY(0) - .004; B.tube(Array.from({ length: 7 }, (_, i) => [x0 + l * i / 6, y0 - .01 * (i / 6), .02 + .01 * (i / 6)]), t => .0125 * (1 - t * .88) + .001, 5, i => i % 2 ? U.bone : U.stone); }
    if (g.whiskers > .2) for (const sg of [1, -1]) for (let k = 0; k < 3; k++) B.spike([xAt(.015), midY(.015) - .01 + k * .008, wide(.015) * .8 * sg], [xAt(.015) - .01, midY(.015) - .03 + k * .02, (wide(.015) + .06 * g.whiskers) * sg], .004, U.white, 3);
    if (g.knobs > .3) for (let k = 0; k < 9; k++) { const p = onBack(.03 + (k % 3) * .045, (Math.floor(k / 3) - 1) * .55, .002); B.gem(p, [.013, .009, .013], k % 2 ? U.bone : back); }
    // What has settled on it: barnacle lumps round the head and on the fluke tips.
    if (g.barnacles > .5) B.as(0, () => { for (let k = 0, m = Math.round(g.barnacles * (g.form === 'right' ? 12 : 7)); k < m; k++) { const t = .02 + rs() * .2, a = g.form === 'right' ? (rs() - .5) * 1.6 : (rs() < .5 ? 1 : -1) * (1.9 + rs() * .9), p = [xAt(t), midY(t) + (Math.cos(a) > 0 ? top(t) : bot(t)) * Math.cos(a) * .97, wide(t) * Math.sin(a) * .97], r = .012 + rs() * .012; B.gem(p, [r * 1.3, r * .9, r * 1.2], k % 3 ? U.bone : U.white); } });
    // Old backs: moss, coral, plates of stone, ice, or a shrine with its pines and a lit lantern.
    if (g.moss > .3) for (let k = 0, m = Math.round(4 + g.moss * 7); k < m; k++) { const p = onBack(.22 + rs() * .48, (rs() - .5) * 1.5), r = (.022 + rs() * .022) * Math.min(1.2, g.moss); B.gem(p, [r * 1.5, r * .75, r * 1.3], k % 2 ? U.moss : U.mossDark); if (k % 3 === 0) B.spike([p[0], p[1] + r * .4, p[2]], [p[0] - .01, p[1] + r * 2.2, p[2] + .006], r * .25, U.moss, 3); }
    if (g.coral > .3) for (let k = 0, m = Math.round(3 + g.coral * 4); k < m; k++) { const p = onBack(.24 + rs() * .44, (rs() - .5) * 1.3), h = (.04 + rs() * .03) * g.coral, tone = k % 2 ? U.red : U.petal; B.spike(p, [p[0], p[1] + h, p[2]], h * .22, tone, 4); for (let q = 0; q < 3; q++) { const a = q / 3 * TAU + k, e = [p[0] + Math.cos(a) * h * .6, p[1] + h * (1 + q * .15), p[2] + Math.sin(a) * h * .6]; B.spike([p[0], p[1] + h * .45, p[2]], e, h * .14, tone, 3); B.gem(e, [h * .12, h * .12, h * .12], U.white); } }
    if (g.stones > .3) { for (let i = 0; i < 6; i++) for (const a of [-.62, 0, .62]) { const t = .2 + i * .085 + (a ? .04 : 0), p = onBack(t, a, .004), s = Math.min(1.2, g.stones); const j = .75 + rs() * .5; B.box(p, [.034 * s * j, .008 + rs() * .006, (a ? .03 : .036) * s * (1.6 - j)], rs() < .25 ? U.finDark : rs() < .4 ? U.bone : U.stone, (rs() - .5) * .9); }
      for (let k = 0; k < 3; k++) B.box(onBack(.33, 0, .02 + k * .022), [.02 - k * .005, .011, .018 - k * .004], k % 2 ? U.white : U.stone, k * .5); }
    if (g.frost > .3) for (let k = 0, m = Math.round(5 + g.frost * 5); k < m; k++) { const p = onBack(.1 + k / m * .7, (rs() - .5) * .8), h = (.035 + rs() * .05) * g.frost; B.spike(p, [p[0] - h * .5, p[1] + h, p[2] + (rs() - .5) * .03], .012 + h * .13, k % 2 ? U.ice : U.white, 4); }
    if (g.shrine > .3) { const s = Math.min(1.3, .6 + g.shrine * .5), b = onBack(.36, 0), y = b[1];
      for (const sg of [1, -1]) B.box([b[0], y + .036 * s, .032 * s * sg], [.006 * s, .04 * s, .006 * s], U.red);
      B.box([b[0], y + .08 * s, 0], [.009 * s, .007 * s, .05 * s], U.red); B.box([b[0], y + .062 * s, 0], [.006 * s, .004 * s, .038 * s], U.red);
      for (const [t, a, h] of [[.25, .25, 1], [.47, -.3, 1.2], [.55, .2, .8], [.3, -.5, .7]]) { const p = onBack(t, a), hh = .05 * h * s; B.box([p[0], p[1] + hh * .3, p[2]], [.005, hh * .4, .005], U.dark); B.spike([p[0], p[1] + hh * .5, p[2]], [p[0], p[1] + hh * 1.5, p[2]], hh * .55, U.mossDark, 5); B.spike([p[0], p[1] + hh * 1.1, p[2]], [p[0], p[1] + hh * 2.1, p[2]], hh * .4, U.moss, 5); }
      const l = onBack(.42, .1); B.box([l[0], l[1] + .012 * s, l[2]], [.008 * s, .014 * s, .008 * s], U.stone); B.gem([l[0], l[1] + .034 * s, l[2]], [.012 * s, .012 * s, .012 * s], U.glow); B.box([l[0], l[1] + .05 * s, l[2]], [.014 * s, .004 * s, .014 * s], U.stone); }
    // The breath: a fan of shards that stands up from the blowhole, then thins and is gone.
    if (bp) B.as(6, () => { const two = g.form === 'right' || g.form === 'rorqual' || g.form === 'humpback', lean = g.form === 'sperm' ? .55 : -.12;
      for (let k = 0; k < 11; k++) { const sgn = two ? (k % 2 ? 1 : -1) : 0, a = (rs() - .5) * .9, h = .07 + rs() * .13, d = [lean + a * .4, 1, sgn * .28 + a * .3]; B.spike([bp[0], bp[1], bp[2]], [bp[0] + d[0] * h, bp[1] + d[1] * h, bp[2] + d[2] * h], .009 + rs() * .009, U.white, 3); }
      for (let k = 0; k < 7; k++) B.gem([bp[0] + (rs() - .5) * .11 + lean * .15, bp[1] + .09 + rs() * .13, bp[2] + (rs() - .5) * .13], [.01, .013, .01], U.white); });
    const soft = B.finish(skin.material), { rest, P, part, n } = soft, group = new T.Group(), tab = spineTable(); group.add(soft.mesh);
    let phase = g.seed % 7, gape = 0, curl = 0, breath = 2, wait = 1.5 + (g.seed % 5);
    const MV = strider('whale', g.seed);
    return {
      motion: MV, parts: { body: { ids: [0] }, jaw: { ids: [1] }, flippers: { ids: [2] }, flukes: { ids: [4] }, spout: { ids: [6] } }, soft: typeof soft === 'undefined' ? null : soft, group, shell: soft.mesh, materials: [skin.material], genes: g, triangles: n / 3,
      // up: how far it has come up (0..1); depth: how far its middle is under the surface, in its own units.
      update(dt, inp = {}) {
        const { walk = 0, time = 0, turn = 0, hooked = false, up = 1, depth = 0 } = inp;
        phase += MV.step(dt, inp, hooked ? 1.6 : 1, seal ? .6 : 1);
        curl += (clamp(turn * .11, -.2, .2) - curl) * (1 - Math.exp(-dt * 3));
        const amp = .072 * MV.amp * (hooked ? 1.5 : 1), k = 4.3 * GAIT.whale.lag;
        spineWave(tab, phase, amp, k, t => .07 + .93 * t * t, seal ? curl : 0);
        const want = hooked ? .5 : .04 + .2 * Math.max(0, Math.sin(time * .5 + g.seed)) ** 8;
        gape += (want - gape) * (1 - Math.exp(-dt * 6));
        // A breath every so often, only when the back is at the surface.
        if (!bp) breath = 1; else if (breath >= 1) { wait -= dt; if (wait <= 0 && up > .8 && depth - bp[1] < .075) { breath = 0; wait = 5 + ((g.seed * 7 + Math.floor(time)) % 5); } } else breath = Math.min(1, breath + dt / 1.7);
        const bh = sstep(0, .22, breath), bw = 1 - sstep(.55, 1, breath), cg = Math.cos(-gape), sn = Math.sin(-gape);
        const tail = Math.tan(clamp(amp * 5 * Math.sin(phase - k - 1), -.6, .6)), scull = Math.sin(.27 * Math.sin(phase * .5) + (g.form === 'humpback' ? .12 * Math.sin(phase * .25) : 0));
        for (let v = 0, i = 0; v < n; v++, i += 3) {
          let px = rest[i], py = rest[i + 1], pz = rest[i + 2]; const kind = part[v];
          if (kind === 6) { if (breath >= 1) { px = bp[0]; py = bp[1] - .03; pz = bp[2]; } else { px = bp[0] + (px - bp[0]) * bw; pz = bp[2] + (pz - bp[2]) * bw; py = bp[1] + (py - bp[1]) * bh * Math.sqrt(bw) + breath * .03; } }
          else if (kind === 1) { const dx = px - jx, dy = py - jy; px = jx + dx * cg - dy * sn; py = jy + dx * sn + dy * cg; }
          else if (kind === 2) py += (Math.abs(pz) - fz) * scull;
          else if (kind === 4) { if (seal) pz += (xP - px) * tail; else py += (xP - px) * tail; }
          const tt = clamp(.5 - px, 0, 1) * 32, i0 = Math.min(31, tt | 0), f = tt - i0, Z = tab.Z[i0] + (tab.Z[i0 + 1] - tab.Z[i0]) * f, S = tab.S[i0] + (tab.S[i0 + 1] - tab.S[i0]) * f, C = Math.sqrt(1 - S * S);
          if (seal) { P[i] = px - pz * S; P[i + 1] = py; P[i + 2] = Z + pz * C; }
          else { const t1 = tt / 32; P[i] = px - py * S; P[i + 1] = Z + py * C; P[i + 2] = pz + curl * t1 * t1; }
        }
        soft.cut();
      },
      dispose() { soft.geo.dispose(); for (const m of skin.made) m.dispose(); skin.material.dispose(); },
    };
  }
  function randomWhale(seed) {
    const r = rng(seed * 1640531527 >>> 0), g = whaleDefaults();
    g.seed = seed;
    for (const [key, , lo, hi] of WHALE.numbers) g[key] = lerp(lo, hi, r());
    g.form = pickOf(r, WHALE.choices.form); g.pattern = g.form === 'orca' ? 'patches' : g.form === 'dolphin' ? 'saddle' : g.form === 'seal' ? 'spots' : pickOf(r, ['plain', 'mottle', 'spots', 'streaks', 'crescents', 'plain']);
    Object.assign(g, { girth: .85 + r() * .4, tusk: g.form === 'beluga' && r() < .5 ? .8 + r() * .6 : 0, whiskers: g.form === 'seal' ? 1 : 0, knobs: g.form === 'humpback' ? .6 + r() * .8 : 0, flipper: .8 + r() * (g.form === 'humpback' ? 1 : .5), moss: 0, coral: 0, stones: 0, shrine: 0, frost: 0, glow: 0,
      barnacles: g.form === 'seal' || g.form === 'dolphin' || g.form === 'beluga' ? 0 : r() * 1.3, pleats: .5 + r() * .8, shade: g.form === 'sperm' || g.form === 'right' ? .3 : .7 + r() * .3, gloss: .4 + r() * .3, outline: .1 + r() * .3, eyeSize: .9 + r() * .7 });
    const h = r() < .7 ? .55 + r() * .1 : r(), scheme = Math.floor(r() * 3);
    if (scheme === 0) Object.assign(g, { base: hex(h, .3, .42), mark: hex(h, .35, .22), mark2: hex(h, .3, .78), edge: hex(h, .4, .1), under: hex(h + .5, .2, .93), fin: hex(h, .32, .34) });
    else if (scheme === 1) Object.assign(g, { base: hex(h, .2, .14), mark: hex(h, .1, .95), mark2: hex(h, .15, .6), edge: hex(h, .3, .05), under: hex(h, .1, .95), fin: hex(h, .2, .1) });
    else Object.assign(g, { base: hex(h, .15, .86), mark: hex(h, .3, .3), mark2: hex(h, .2, .97), edge: hex(h, .3, .35), under: hex(h, .1, .98), fin: hex(h, .2, .7) });
    g.eye = r() < .5 ? '#f4e9c0' : '#16181c';
    return g;
  }
  function whaleFor(id, palette, q = {}) {
    const g = randomWhale(hashOf(id) % 100000);
    Object.assign(g, { form: q.seal ? 'seal' : pickOf(rng(hashOf(id)), ['rorqual', 'humpback', 'sperm', 'right']), tusk: q.horn ? 1.2 : 0, whiskers: q.seal ? 1 : 0, stones: q.stones ? 1.1 : 0 });
    if (q.genes) Object.assign(g, q.genes);
    if (palette && palette.length >= 4) {
      const P = pushed(palette), pale = lumOf(P.base) > .6;
      Object.assign(g, { base: pale ? blend(palette[0], '#ffffff', .1) : P.base, mark: apart(pale ? palette[0] : P.base, lumOf(P.accent) > .2 && !pale ? P.accent : P.dark, .25), mark2: apart(pale ? palette[0] : P.base, P.light, .2), edge: blend(P.dark, '#000000', pale ? 0 : .3), under: blend(P.light, '#ffffff', .45), fin: pale ? blend(palette[0], palette[1], .35) : blend(P.base, P.dark, .35) });
      if (g.pattern === 'patches') g.mark = g.under;
    }
    if (q.eye) g.eye = q.eye;
    if (q.glowspots) g.glow = Math.max(g.glow, .5);
    if (q.genes) Object.assign(g, q.genes);
    return g;
  }
  kinds.whale = { name: 'Whale', spec: WHALE, defaults: whaleDefaults, presets: whalePresets, build: whale, random: randomWhale, view: 1.1 };
  // <<< big kinds
  // >>> small kinds (cephalopod, croc, frog, shrimp, nautilus)
  // =====================================================================================================================
  // Small animals with limbs: squid and octopus, crocodiles, frogs and newts, shrimp, shelled drifters. Built like the big
  // kinds (one mesh, one painted sheet, every vertex moved on the CPU), plus a rig for the parts that bend along their length.
  // =====================================================================================================================
  const vdot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  // The bottom strip of a sheet: this kind's own flat colours, for the parts too small to be worth painting.
  const stripUV = names => Object.fromEntries(names.map((name, i) => [name, [(i + .5) / 16, 1 - 272 / 288]]));
  const stripPaint = (x, gx, names, tones, lit = {}) => names.forEach((name, i) => {
    x.fillStyle = tones[name]; x.fillRect(i * 32, 256, 32, 32);
    if (gx && lit[name]) { gx.globalAlpha = Math.min(1, lit[name]); gx.fillStyle = tones[name]; gx.fillRect(i * 32, 256, 32, 32); gx.globalAlpha = 1; }
  });
  // Drawing on one region of a sheet in the region's own 0..1 coordinates. Anything given `lit` is also drawn on the glow sheet.
  const penOf = (x, gx, g, rnd, X0, Y0, W, H) => {
    const U = u => X0 + u * W, V = v => Y0 + v * H, both = gx ? [x, gx] : [x];
    const path = (ctx, pts, open) => { ctx.beginPath(); pts.forEach((p, i) => ctx[i ? 'lineTo' : 'moveTo'](U(p[0]), V(p[1]))); if (!open) ctx.closePath(); };
    const poly = (pts, colour, line = g.outline, lit = 0) => {
      path(x, pts); x.fillStyle = colour; x.fill();
      if (line > .05) { x.lineWidth = 1 + line * 3; x.strokeStyle = g.edge; x.stroke(); }
      if (gx && lit > 0) { path(gx, pts); gx.globalAlpha = Math.min(1, lit); gx.fillStyle = colour; gx.fill(); gx.globalAlpha = 1; }
    };
    const line = (pts, colour, width, lit = 0) => { for (const ctx of lit > 0 ? both : [x]) { path(ctx, pts, true); ctx.lineCap = 'round'; ctx.lineWidth = width; ctx.strokeStyle = colour; ctx.globalAlpha = ctx === x ? 1 : Math.min(1, lit); ctx.stroke(); ctx.globalAlpha = 1; } };
    const blob = (bu, bv, ru, rv, k = 9) => { const pts = []; for (let i = 0; i < k; i++) { const a = i / k * TAU, q = .74 + rnd() * .42; pts.push([bu + Math.cos(a) * ru * q, bv + Math.sin(a) * rv * q]); } return pts; };
    const clip = fn => { for (const ctx of both) { ctx.save(); ctx.beginPath(); ctx.rect(X0 - 2, Y0 - 3, W + 4, H + 6); ctx.clip(); ctx.lineJoin = 'round'; } fn(); for (const ctx of both) ctx.restore(); };
    return { U, V, poly, line, blob, clip };
  };
  // An eye that reads from above: a bright iris, a pupil pushed toward `o` (the way it looks), a spark. bar flattens the pupil.
  const eyeOn = (B, c, r, o, U, bar = 0) => {
    B.gem(c, [r, r * .92, r], U.eye);
    B.gem([c[0] + o[0] * r * .62, c[1] + o[1] * r * .62, c[2] + o[2] * r * .62, c[3], c[4]], [r * (.44 + bar * .24), r * (.44 - bar * .08), r * (.44 - bar * .14)], U.dark);
    B.gem([c[0] + o[0] * r * .9 + r * .3, c[1] + o[1] * r * .9 + r * .2, c[2] + o[2] * r * .9, c[3], c[4]], [r * .2, r * .2, r * .2], U.white);
  };
  // Limbs that bend. Each is built straight from `root` along `d`; `n` is the way it folds and b = d x n. A limb is K bones
  // long: the kind sets yaw[k] (toward n) and pitch[k] (toward b) of every bone, pose() walks the chain and apply() carries
  // each vertex of the limb's part with it. Rigid limbs break at the joints, the others bend smoothly.
  function rigOf(soft, limbs) {
    const { rest, P, part, n } = soft, who = new Int16Array(n).fill(-1), loc = new Float32Array(n * 3), by = {};
    limbs.forEach((l, i) => { l.b = vcross(l.d, l.n); l.seg = l.len / l.K; l.yaw = new Float32Array(l.K + 1); l.pitch = new Float32Array(l.K + 1); l.C = new Float32Array((l.K + 1) * 3); l.F = new Float32Array((l.K + 1) * 9); l.up = l.b[1] < 0 ? -1 : 1; by[l.part] = i; });
    for (let v = 0, i = 0; v < n; v++, i += 3) {
      const k = by[part[v]]; if (k === undefined) continue;
      const l = limbs[k], q = [rest[i] - l.root[0], rest[i + 1] - l.root[1], rest[i + 2] - l.root[2]];
      who[v] = k; loc[i] = vdot(q, l.d); loc[i + 1] = vdot(q, l.n); loc[i + 2] = vdot(q, l.b);
    }
    const pose = l => {
      const { d, n: m, b, C, F, K, seg } = l; let px = l.root[0], py = l.root[1], pz = l.root[2];
      for (let k = 0; k <= K; k++) {
        const ca = Math.cos(l.yaw[k]), sa = Math.sin(l.yaw[k]), ce = Math.cos(l.pitch[k]), se = Math.sin(l.pitch[k]), o = k * 9;
        const tx = ce * (ca * d[0] + sa * m[0]) + se * b[0], ty = ce * (ca * d[1] + sa * m[1]) + se * b[1], tz = ce * (ca * d[2] + sa * m[2]) + se * b[2];
        const nx = -sa * d[0] + ca * m[0], ny = -sa * d[1] + ca * m[1], nz = -sa * d[2] + ca * m[2];
        F[o] = tx; F[o + 1] = ty; F[o + 2] = tz; F[o + 3] = nx; F[o + 4] = ny; F[o + 5] = nz; F[o + 6] = ty * nz - tz * ny; F[o + 7] = tz * nx - tx * nz; F[o + 8] = tx * ny - ty * nx;
        C[k * 3] = px; C[k * 3 + 1] = py; C[k * 3 + 2] = pz; px += tx * seg; py += ty * seg; pz += tz * seg;
      }
    };
    const apply = () => {
      for (let v = 0, i = 0; v < n; v++, i += 3) {
        const w = who[v]; if (w < 0) continue;
        const l = limbs[w], K = l.K, s = loc[i] / l.seg, u = loc[i + 1], q = loc[i + 2], C = l.C, F = l.F, k = s <= 0 ? 0 : s >= K ? (l.rigid ? K - 1 : K) : s | 0, f = s - k, c = k * 3, o = k * 9;
        if (l.rigid || k === K || s <= 0) {
          const a = f * l.seg;
          P[i] = C[c] + a * F[o] + u * F[o + 3] + q * F[o + 6]; P[i + 1] = C[c + 1] + a * F[o + 1] + u * F[o + 4] + q * F[o + 7]; P[i + 2] = C[c + 2] + a * F[o + 2] + u * F[o + 5] + q * F[o + 8];
        } else {
          const e = 1 - f;
          P[i] = C[c] * e + C[c + 3] * f + u * (F[o + 3] * e + F[o + 12] * f) + q * (F[o + 6] * e + F[o + 15] * f);
          P[i + 1] = C[c + 1] * e + C[c + 4] * f + u * (F[o + 4] * e + F[o + 13] * f) + q * (F[o + 7] * e + F[o + 16] * f);
          P[i + 2] = C[c + 2] * e + C[c + 5] * f + u * (F[o + 5] * e + F[o + 14] * f) + q * (F[o + 8] * e + F[o + 17] * f);
        }
      }
    };
    return { limbs, who, pose, apply };
  }
  // A limb's skin: a three-sided tube from `root` straight along -x (or along `d`), a ridge on top and a flat underside.
  // uvTop(t, v) paints the two upper faces (v 0 on the ridge, 1 at the edge); the underside is one flat colour.
  const limbTube = (B, root, d, len, K, rad, uvTop, uUnder, flat = .8) => {
    const side = vunit(vcross(d, [0, 1, 0])), up = vcross(side, d);
    const ring = k => { const t = k / K, r = rad(t), c = [root[0] + d[0] * len * t, root[1] + d[1] * len * t, root[2] + d[2] * len * t]; return [[c[0] + up[0] * r * flat, c[1] + up[1] * r * flat, c[2] + up[2] * r * flat], [c[0] + side[0] * r - up[0] * r * .35, c[1] + side[1] * r - up[1] * r * .35, c[2] + side[2] * r - up[2] * r * .35], [c[0] - side[0] * r - up[0] * r * .35, c[1] - side[1] * r - up[1] * r * .35, c[2] - side[2] * r - up[2] * r * .35]]; };
    let a = ring(0);
    for (let k = 0; k < K; k++) {
      const b = ring(k + 1), t0 = k / K, t1 = (k + 1) / K;
      B.quad(a[0], b[0], b[1], a[1], uvTop(t0, 0), uvTop(t1, 0), uvTop(t1, 1), uvTop(t0, 1));
      B.quad(a[0], a[2], b[2], b[0], uvTop(t0, 0), uvTop(t0, 1), uvTop(t1, 1), uvTop(t1, 0));
      B.quad(a[1], b[1], b[2], a[2], uUnder);
      a = b;
    }
    const tip = [root[0] + d[0] * len * 1.02, root[1] + d[1] * len * 1.02, root[2] + d[2] * len * 1.02];
    B.tri(a[0], tip, a[1], uvTop(1, .3)); B.tri(a[0], a[2], tip, uvTop(1, .3)); B.tri(a[1], tip, a[2], uUnder);
  };

  // =====================================================================================================================
  // Cephalopod: squid, cuttlefish and octopus. It swims mantle first (+x) in jet pulses (the mantle fills slowly, shuts fast,
  // and the body surges on each shut); the arms are held together in a cone and trail; the fins ripple all the time when it
  // is slow and are wrapped round the mantle when it is fast. Pulse rate falls with size. See MOTION.cephalopod. The skin is unrolled (ridge
  // of the back along the top edge); arms and fins have their own strips on the same sheet.
  // =====================================================================================================================
  const CEPH = {
    numbers: [
      ['mantle', 'Mantle length', .6, 1.5, 1], ['girth', 'Girth', .6, 1.6, 1], ['point', 'Tip sharpness', 0, 1, .7], ['finSize', 'Fin width', 0, 1.8, 1], ['finLen', 'Fin length', .25, 1, .5],
      ['headSize', 'Head', .7, 1.5, 1], ['eyeSize', 'Eye size', .6, 2.2, 1.2], ['brow', 'Eye horns', 0, 1.5, 0], ['arms', 'Arm length', .5, 1.8, 1], ['armThick', 'Arm thickness', .6, 1.8, 1], ['clubs', 'Feeding tentacles', 0, 1.8, 1],
      ['web', 'Webbing', 0, 1.5, 0], ['curl', 'Arm curl', 0, 1.5, .5], ['suckers', 'Suckers', 0, 1, .7], ['lights', 'Light organs', 0, 1.5, 0],
      ['scale', 'Mark size', .5, 2, 1], ['density', 'Mark count', .3, 1.8, 1], ['outline', 'Outline', 0, 1, .4], ['shade', 'Pale underside', 0, 1, .6], ['gloss', 'Gloss', 0, 1, .6], ['glow', 'Glow', 0, 1, 0]],
    choices: { pattern: ['spots', 'bands', 'zebra', 'rings', 'mottle', 'plain'], form: ['squid', 'cuttle', 'octopus'], fin: ['arrow', 'skirt', 'ears', 'none'] },
    labels: { pattern: 'Skin marks', form: 'Form', fin: 'Fins' },
    colours: [['base', 'Skin'], ['mark', 'Marks'], ['mark2', 'Second marks'], ['edge', 'Outline'], ['under', 'Underside and suckers'], ['frill', 'Fins and web'], ['eye', 'Eyes'], ['lamp', 'Lights']],
  };
  const cephDefaults = () => {
    const g = { kind: 'cephalopod', seed: 1, pattern: 'spots', form: 'squid', fin: 'arrow', base: '#d8674a', mark: '#7a2418', mark2: '#f6d2b8', edge: '#3a1410', under: '#f8e6d6', frill: '#e88a66', eye: '#f4e7a8', lamp: '#7fe6ff' };
    for (const [k, , , , d] of CEPH.numbers) g[k] = d;
    return g;
  };
  const cephOf = (seed, o) => ({ ...cephDefaults(), seed, ...o });
  const cephPresets = {
    'Bigfin reef squid': cephOf(3, { fin: 'arrow', pattern: 'spots', mantle: 1.1, girth: 1.15, point: .45, finSize: .8, finLen: 1, arms: .9, clubs: .9, eyeSize: 1.5, density: 1.2, base: '#cfe3c4', mark: '#a2472f', mark2: '#f4f8e8', edge: '#4c3324', under: '#f8fbf0', frill: '#e2efd4', eye: '#3fd6a2' }),
    'Humboldt squid': cephOf(7, { pattern: 'mottle', mantle: 1.25, girth: 1.1, point: .9, finSize: 1.3, finLen: .45, arms: 1.2, armThick: 1.3, clubs: 1.2, eyeSize: 1.3, base: '#b9332b', mark: '#f1d5c3', mark2: '#761916', edge: '#3a0c0c', under: '#f3cdbd', frill: '#cf4e3c', eye: '#f7f0d6' }),
    'Firefly squid': cephOf(11, { pattern: 'spots', mantle: 1, girth: .9, point: .8, finSize: 1.1, finLen: .4, arms: 1, clubs: 1, eyeSize: 1.7, lights: 1.3, glow: .5, density: 1.4, scale: .7, base: '#5b3a6c', mark: '#5fd0ff', mark2: '#2c1838', edge: '#1c0e26', under: '#b9a2cf', frill: '#7a5890', eye: '#d6f6ff', lamp: '#67dcff' }),
    'Giant squid': cephOf(13, { pattern: 'mottle', mantle: 1.2, girth: .95, point: 1, finSize: .9, finLen: .3, arms: 1.4, armThick: 1.2, clubs: 1.8, eyeSize: 2.2, curl: .9, base: '#c9503c', mark: '#f2c4ac', mark2: '#8a2a20', edge: '#3c100c', under: '#f6d8c6', frill: '#dc6a50', eye: '#f4f1e2' }),
    'Common cuttlefish': cephOf(17, { form: 'cuttle', fin: 'skirt', pattern: 'zebra', clubs: 0, brow: .3, arms: 1, armThick: 1.2, eyeSize: 1.3, finSize: 1, outline: .2, base: '#c9b189', mark: '#4b3321', mark2: '#f3e7c6', edge: '#2c1e12', under: '#f7efdb', frill: '#eadfc4', eye: '#ead57c' }),
    'Flamboyant cuttlefish': cephOf(19, { form: 'cuttle', fin: 'skirt', pattern: 'bands', clubs: 0, brow: 1.2, mantle: .85, girth: 1.1, arms: 1.3, armThick: 1.3, finSize: 1.2, density: .8, base: '#4a2a3b', mark: '#f3d43b', mark2: '#f5f1ea', edge: '#1a0c14', under: '#ea4c8c', frill: '#e8468a', eye: '#f7e37c' }),
    'Blue-ringed octopus': cephOf(23, { form: 'octopus', fin: 'none', pattern: 'rings', clubs: 0, web: .3, curl: 1, brow: .4, arms: .9, glow: .25, density: 1.1, base: '#e6c056', mark: '#2a7cf2', mark2: '#5c3c1c', edge: '#2a1a0c', under: '#f7e8b4', frill: '#d9b24c', eye: '#f7f1c9' }),
    'Day octopus': cephOf(29, { form: 'octopus', fin: 'none', pattern: 'mottle', clubs: 0, web: .6, curl: 1.2, brow: 1, arms: 1.1, armThick: 1.2, girth: 1.1, base: '#b8623a', mark: '#ebcba3', mark2: '#6a2c1a', edge: '#3a1810', under: '#f5ddc5', frill: '#a9522e', eye: '#f3d44c' }),
    'Mimic octopus': cephOf(31, { form: 'octopus', fin: 'none', pattern: 'bands', clubs: 0, web: .2, curl: .7, brow: 1.3, arms: 1.7, armThick: .7, girth: .8, mantle: .8, density: 1.2, base: '#f1e9dd', mark: '#5a3422', mark2: '#2b1911', edge: '#2b1911', under: '#fbf6ee', frill: '#d8c8b4', eye: '#f1c84a' }),
    'Vampire squid': cephOf(37, { form: 'octopus', fin: 'ears', pattern: 'plain', clubs: 0, web: 1.4, curl: .3, arms: .8, armThick: .9, finSize: 1.1, eyeSize: 2, lights: .8, glow: .2, shade: .1, base: '#8c1b25', mark: '#bb3c3c', mark2: '#4a0c14', edge: '#2a060a', under: '#5a1018', frill: '#a2242e', eye: '#5c9cf2', lamp: '#7cd2ff' }),
    'Dumbo octopus': cephOf(41, { form: 'octopus', fin: 'ears', pattern: 'spots', clubs: 0, web: 1, curl: .4, arms: .65, armThick: 1.2, girth: 1.2, finSize: 1.4, eyeSize: 1.5, density: .7, base: '#f0a078', mark: '#fbe0c4', mark2: '#c8603c', edge: '#7a3018', under: '#fde8d6', frill: '#f6b490', eye: '#243a5c' }),
  };
  const CEPHSW = ['eye', 'dark', 'white', 'under', 'lamp', 'frill', 'base', 'edge', 'mark', 'band'];
  function cephShape(g) {
    const octo = g.form === 'octopus', cuttle = g.form === 'cuttle';
    const raw = octo ? [.36 * g.mantle, .1 * g.headSize, .56 * g.arms] : cuttle ? [.52 * g.mantle, .1 * g.headSize, .24 * g.arms] : [.5 * g.mantle, .09 * g.headSize, .3 * g.arms];
    const S = 1 / (raw[0] + raw[1] + raw[2]), ML = raw[0] * S, HL = raw[1] * S, AL = raw[2] * S, W = (octo ? .125 : cuttle ? .15 : .078) * g.girth * S, tip = lerp(.14, .02, g.point);
    const prof = octo ? t => Math.sqrt(Math.max(.02, 1 - Math.pow(t < .5 ? (.5 - t) / .52 : (t - .5) / .62, 2)))
      : cuttle ? t => Math.pow(Math.sin(Math.PI * (tip * .6 + (.7 - tip * .6) * t)), .55)
      : t => Math.pow(Math.sin(Math.PI / 2 * Math.min(1, (t + tip * .15) / .78)), lerp(.5, 1.25, g.point)) * (1 - .1 * sstep(.8, 1, t));
    return { octo, cuttle, S, ML, HL, AL, W, prof, xC: .5 - ML, xE: .5 - ML - HL, xZ: .5 - ML - HL * 1.15, um: ML / (ML + HL * 1.15) };
  }
  // The sheet: the body unrolled on the left, an arm on the upper right (ridge to the sucker edge), a fin below it.
  function paintCeph(g, sh) {
    const c = sheet(512, 288); if (!c) return null;
    const lit = g.glow > .05 || g.lights > .2 ? sheet(512, 288) : null, x = c.getContext('2d'), gx = lit && lit.getContext('2d'), rnd = rng(g.seed * 5231 + 17), sc = g.scale, n = v => Math.max(1, Math.round(v * g.density));
    if (gx) { gx.fillStyle = '#000000'; gx.fillRect(0, 0, 512, 288); }
    const shine = g.glow > .05 ? .3 + g.glow * .6 : 0, um = sh.um, band = blend(g.base, g.under, .35), dark = blend(g.edge, '#000000', .35);
    const marks = (A, u0, u1, small) => {
      const k = small ? .45 : 1, mk = (pts, colour, line) => A.poly(pts, colour, line, colour === g.mark ? shine : 0), span = u1 - u0;
      if (g.pattern === 'spots') for (let i = 0, m = n(small ? 9 : 38); i < m; i++) { const u = lerp(u0, u1, rnd()), v = Math.pow(rnd(), 1.3) * .64, r = .017 * sc * (.5 + rnd() * .9); mk(A.blob(u, v, r / k, r * 2.3), i % 4 === 3 ? g.mark2 : g.mark, 0); }
      else if (g.pattern === 'bands') for (let i = 0, m = n(small ? 5 : 6); i < m; i++) { const u = lerp(u0, u1, (i + .5) / m), w = span / m * (.2 + rnd() * .12) * Math.min(1.6, sc), s = (rnd() - .5) * .02; mk([[u - w, -.03], [u + w, -.03], [u + w + s, .35], [u + w * .8 - s, 1.03], [u - w * .8 - s, 1.03], [u - w + s, .35]], g.mark); if (!small && i % 2) A.line([[u + w * 1.9, -.03], [u + w * 1.9 + s, 1.03]], g.mark2, 3); }
      else if (g.pattern === 'zebra') for (let i = 0, m = n(small ? 6 : 13); i < m; i++) {
        const u = lerp(u0, u1, (i + .3 + rnd() * .4) / m), w = span / m * .23 * Math.min(1.6, sc), ph = rnd() * 6, amp = span / m * .3, a = [], b = [];
        for (let q = 0; q <= 8; q++) { const v = -.03 + q / 8 * .78, du = Math.sin(v * 9 + ph) * amp, ww = w * (1 - q / 8 * .5); a.push([u + du - ww, v]); b.unshift([u + du + ww, v]); }
        mk([...a, ...b], g.mark, 0);
      } else if (g.pattern === 'rings') for (let i = 0, m = n(small ? 5 : 15); i < m; i++) {
        const u = lerp(u0, u1, small ? (i + .5) / m : rnd()), v = small ? .3 : .04 + Math.pow(rnd(), 1.2) * .56, r = .03 * sc * (.75 + rnd() * .45) * (small ? .8 : 1);
        A.poly(A.blob(u, v, r * 1.45 / k, r * 3.3), g.mark2, 0); mk(A.blob(u, v, r / k, r * 2.3), g.mark, 0); A.poly(A.blob(u, v, r * .52 / k, r * 1.2, 7), blend(g.mark2, g.edge, .4), 0);
      } else if (g.pattern === 'mottle') {
        for (let i = 0, m = n(small ? 3 : 9); i < m; i++) { const r = .05 * sc * (.6 + rnd() * .7); mk(A.blob(lerp(u0, u1, rnd()), rnd() * .6, r / k, r * 2.2, 11), g.mark2); }
        for (let i = 0, m = n(small ? 4 : 14); i < m; i++) { const r = .026 * sc * (.6 + rnd() * .7); mk(A.blob(lerp(u0, u1, rnd()), rnd() * .62, r / k, r * 2.2), g.mark, 0); }
      }
    };
    const body = penOf(x, gx, g, rnd, 2, 3, 348, 250);
    body.clip(() => {
      x.fillStyle = g.base; x.fillRect(0, 0, 356, 256);
      { const pts = [[-.01, -.03]]; for (let i = 0; i <= 14; i++) pts.push([i / 14, .075 + (rnd() - .5) * .04]); pts.push([1.01, -.03]); body.poly(pts, blend(g.base, g.edge, .25), 0); }
      marks(body, .03, um * .97, false);
      marks(body, um + .02, 1, true);
      // The pale underside, cut with a ragged line; then the hard rim of the mantle, where the head goes in.
      if (g.shade > .05) { const pts = [[-.01, 1.04]]; for (let i = 0; i <= 22; i++) { const u = i / 22; pts.push([u, .7 + .04 * Math.sin(u * 23 + g.seed) + (rnd() - .5) * .04]); } pts.push([1.01, 1.04]); x.globalAlpha = Math.min(1, g.shade * 1.3); body.poly(pts, g.under, 0); x.globalAlpha = 1; }
      body.line([[um, -.03], [um, 1.03]], dark, 5); body.line([[um - .022, -.03], [um - .022, .7]], blend(g.base, g.under, .6), 3);
      if (g.lights > .2) for (let i = 0; i < 9; i++) { const u = lerp(.08, um * .92, i / 8); body.poly(body.blob(u, .56, .011, .03, 6), g.lamp, 0, 1); }
    });
    const arm = penOf(x, gx, g, rnd, 358, 3, 152, 120);
    arm.clip(() => {
      x.fillStyle = blend(g.base, g.edge, .1); x.fillRect(354, 0, 160, 128);
      marks(arm, .02, 1, true);
      // The edge of every arm: a band with the suckers in it as a row of pale dots.
      x.globalAlpha = .35 + g.suckers * .65; arm.poly([[-.02, .64], [1.02, .64], [1.02, 1.05], [-.02, 1.05]], band, 0); x.globalAlpha = 1;
      arm.line([[-.02, .64], [1.02, .64]], dark, 1.5 + g.outline * 2);
      if (g.suckers > .05) for (let i = 0; i < 9; i++) { const u = (i + .5) / 9, r = .04 * (1 - i * .05); arm.poly(arm.blob(u, .84, r, r * 1.5, 7), g.under, 0); }
    });
    const fin = penOf(x, gx, g, rnd, 358, 131, 152, 122);
    fin.clip(() => {
      x.fillStyle = g.frill; x.fillRect(354, 128, 160, 128);
      for (let i = 0; i < 13; i++) { const u = (i + .5) / 13; fin.line([[u - .01, -.02], [u + .01, .8]], blend(g.frill, g.edge, .32), 2.4); }
      fin.poly([[-.02, .74], [1.02, .74], [1.02, 1.05], [-.02, 1.05]], blend(g.frill, '#ffffff', .5), 0, shine * .6);
      fin.line([[-.02, .74], [1.02, .74]], blend(g.frill, g.edge, .5), 1.5 + g.outline * 2);
    });
    brushed(x, rnd, 512, 256, 150, true);
    stripPaint(x, gx, CEPHSW, { eye: g.eye, dark: '#0c0a0c', white: '#ffffff', under: g.under, lamp: g.lamp, frill: g.frill, base: g.base, edge: g.edge, mark: g.mark, band }, { lamp: 1, eye: g.glow > .4 || g.lights > .5 ? .5 : 0 });
    return { skin: c, glow: lit };
  }

  function cephalopod(T, genes, opts = {}) {
    const g = { ...cephDefaults(), ...genes }, sh = cephShape(g), { octo, cuttle, ML, HL, AL, W, prof, xC, xE, xZ } = sh, B = softBody(T), rs = rng(g.seed * 677 + 9), U = stripUV(CEPHSW);
    const skin = skinOf(T, opts, paintCeph(g, sh), g);
    const bodyUV = (u, v) => [(2 + clamp(u, 0, 1) * 348) / 512, 1 - (3 + clamp(v, 0, 1) * 250) / 288], armUV = (t, v) => [(358 + clamp(t, 0, 1) * 152) / 512, 1 - (3 + v * 120) / 288], finUV = (f, w) => [(358 + clamp(f, 0, 1) * 152) / 512, 1 - (131 + w * 122) / 288];
    const chip = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7 + g.seed) * 43758.5453; return v - Math.floor(v); };
    const hT = octo ? .95 : cuttle ? .42 : .9, hB = octo ? .62 : cuttle ? .3 : .8, HW = W * (octo ? .62 : cuttle ? .5 : .8) * Math.pow(g.headSize, .6), HH = HW * (octo ? .95 : cuttle ? .6 : .78), e = cuttle ? .8 : 1;
    // Mantle and head in one skin. wa is how much a ring is squeezed on the stroke.
    const st = [{ x: .5 + ML * .012, w: W * prof(0) * .3 + .0015, top: W * prof(0) * .3 * hT + .0015, bot: W * prof(0) * .3 * hB + .0015, wa: 0 }];
    [0, .05, .16, .32, .5, .68, .84, 1].forEach((t, i) => { const r = Math.max(.02, prof(t)); st.push({ x: .5 - t * ML, w: W * r, top: W * r * hT, bot: W * r * hB, e, key: i + 1, chip: .1, wa: Math.pow(Math.sin(Math.PI * clamp(t * .95 + .04, 0, 1)), .7) }); });
    st.push({ x: xC - HL * .04, w: Math.min(HW * .86, W * prof(1) * .9), top: HH * .8, bot: HH * .7, wa: 0 }, { x: xC - HL * .5, w: HW, top: HH, bot: HH * .8, key: 11, chip: .08, wa: 0 }, { x: xE, w: HW * .78, top: HH * .72, bot: HH * .7, wa: 0 }, { x: xZ, w: HW * .3, top: HH * .3, bot: HH * .3, wa: 0 });
    B.as(1, () => B.loft(st, 8, (s, f) => bodyUV((.5 - s.x) / (.5 - xZ), aroundV(f)), chip));
    // Eyes: on the sides of a squid's head, up on turrets for an octopus. Big, because they are what is read first.
    const er = HW * .5 * Math.pow(g.eyeSize, .8), ex = xC - HL * .5, ez = octo ? HW * .56 : HW * .84, ey = octo ? HH * .7 : cuttle ? HH * .5 : HH * .22, headUV = bodyUV(sh.um + (1 - sh.um) * .5, .1);
    for (const sg of [1, -1]) {
      if (octo) B.gem([ex, ey - er * .5, ez * sg], [er * 1.5, er * 1.2, er * 1.3], headUV);
      eyeOn(B, [ex, ey, ez * sg], er, vunit([0, octo ? 1 : .75, sg * (octo ? .5 : .8)]), U, octo || cuttle ? 1 : 0);
      if (g.brow > .1) B.spike([ex + er * .2, ey + er * .5, (ez - er * .5) * sg], [ex + er * .1, ey + er * (1 + 1.5 * g.brow), (ez - er * .4) * sg], er * .42, headUV, 3);
    }
    // Fins: two that make an arrowhead, a skirt down each flank, or two ears.
    const yF = cuttle ? -W * .05 : 0, ears = g.fin === 'ears';
    if (g.finSize > .05 && (g.fin === 'arrow' || g.fin === 'skirt')) B.as(2, () => {
      const arrow = g.fin === 'arrow', t0 = arrow ? 0 : .05, t1 = arrow ? clamp(g.finLen, .25, 1) * .94 : .95, m = arrow ? 6 : 8, pk = .58;
      const wide = f => arrow ? g.finSize * W * 1.6 * (f < pk ? Math.pow(f / pk, .75) : Math.pow((1 - f) / (1 - pk), .85)) : g.finSize * W * (cuttle ? .36 : .5) * Math.pow(Math.sin(Math.PI * clamp(f, .03, .97)), .35);
      const row = (f, sg) => { const t = lerp(t0, t1, f), px = .5 - t * ML, zr = W * prof(t) * .9, wd = wide(f), sw = arrow ? wd * .35 : 0; return [[px, yF, zr * sg, f, 0], [px - sw * .5, yF, (zr + wd * .55) * sg, f, .55], [px - sw, yF, (zr + wd) * sg, f, 1]]; };
      for (const sg of [1, -1]) for (let i = 0; i < m; i++) {
        const fa = i / m, fb = (i + 1) / m, a = row(fa, sg), b = row(fb, sg);
        B.quad(a[0], b[0], b[1], a[1], finUV(fa, 0), finUV(fb, 0), finUV(fb, .55), finUV(fa, .55)); B.quad(a[1], b[1], b[2], a[2], finUV(fa, .55), finUV(fb, .55), finUV(fb, 1), finUV(fa, 1));
      }
    });
    if (g.finSize > .05 && ears) B.as(2, () => { for (const sg of [1, -1]) {
      const t = .36, px = .5 - t * ML, y0 = W * prof(t) * hT * .5, z0 = W * prof(t) * .72, q = g.finSize * W * .62, p = (dx, dy, dz, w) => [px + dx * q, y0 + dy * q, (z0 + dz * q) * sg, 0, w];
      B.blade([p(.3, 0, 0, 0), p(.62, .16, .45, .5), p(.5, .3, .95, .9), p(0, .36, 1.2, 1), p(-.5, .3, .95, .9), p(-.62, .16, .45, .5), p(-.3, 0, 0, 0)], p(0, .2, .6, .5), vunit([0, 1, -.3 * sg]), .01, finUV(.5, .3), finUV(.5, .9), .28);
    } });
    // Arms: four a side round the mouth, each built straight back; then the two long feeding tentacles with their clubs.
    const limbs = [], rc = HW * .5, K = octo ? 7 : 6, r0 = HW * (octo ? .62 : .5) * Math.pow(g.armThick, .8), order = [];
    const spec = [[.3, .55, .16, .5, 1, .12], [.78, .22, .5, .2, .94, .04], [.85, -.2, .9, -.1, 1, -.04], [.45, -.5, 1.3, -.35, .86, -.1]];
    for (const sg of [1, -1]) spec.forEach(([rz, ry, fan, beta, ln, lift], j) => {
      const id = 10 + limbs.length, root = [xE + HL * .1, rc * ry * (octo ? .6 : 1), rc * rz * sg], len = AL * ln * (.92 + rs() * .16);
      B.as(id, () => {
        limbTube(B, root, [-1, 0, 0], len, K, t => r0 * (1 - t * .8), armUV, U.band, 1);
        if (g.lights > .2 && j > 1) B.gem([root[0] - len, root[1], root[2]], [r0 * .5, r0 * .5, r0 * .5], U.lamp);
      });
      limbs.push({ part: id, root, d: [-1, 0, 0], n: [0, Math.sin(beta), sg * Math.cos(beta)], len, K, fan: fan * (octo ? 1 : cuttle ? .3 : .28), side: sg, ph: rs() * TAU, twist: (rs() < .75 ? 1 : -1) * (.5 + rs() * .5), lift, tent: false });
      order[sg > 0 ? j : 7 - j] = limbs.length - 1;
    });
    if (g.clubs > .08) for (const sg of [1, -1]) {
      const id = 10 + limbs.length, root = [xE + HL * .1, -rc * .2, rc * .22 * sg], len = AL * 1.5 * g.clubs, rt = HW * .17, cw = HW * .42;
      B.as(id, () => {
        limbTube(B, root, [-1, 0, 0], len * .8, 5, t => rt * (1 - t * .3), (t, v) => armUV(t * .5, v * .5), U.band);
        B.blade([[root[0] - len * .74, root[1], root[2]], [root[0] - len * .84, root[1], root[2] + cw], [root[0] - len * 1.03, root[1], root[2]], [root[0] - len * .84, root[1], root[2] - cw]], [root[0] - len * .86, root[1], root[2]], [0, 1, 0], rt, armUV(.5, .84), U.under, .3);
      });
      limbs.push({ part: id, root, d: [-1, 0, 0], n: vunit([0, -.1, sg]), len, K: 6, fan: .07, side: sg, ph: rs() * TAU, twist: (rs() - .5) * .6, lift: -.05, tent: true });
    }
    // Webbing: skin strung from arm to arm. Each corner rides on its own arm (wa names the arm; sorted out after the cut).
    if (g.web > .1) B.as(9, () => {
      const reach = Math.min(.92, g.web * .6), on = (i, t) => { const l = limbs[i]; return [l.root[0] - l.len * reach * t, l.root[1], l.root[2], 100 + i]; };
      for (let q = 0; q < 8; q++) { const a = order[q], b = order[(q + 1) % 8]; for (let k = 0; k < 2; k++) { const t0 = k / 2, t1 = (k + 1) / 2; B.quad(on(a, t0), on(a, t1), on(b, t1), on(b, t0), finUV(q / 8, t0 * .98), finUV(q / 8, t1 * .98), finUV((q + 1) / 8, t1 * .98), finUV((q + 1) / 8, t0 * .98)); } }
    });
    // Light organs along the flanks of the ones that carry lamps.
    if (g.lights > .2) B.as(1, () => { for (const sg of [1, -1]) for (let k = 0; k < 4; k++) { const t = .22 + k * .19, r = W * .13 * Math.min(1.3, g.lights); B.gem([.5 - t * ML, -W * prof(t) * .08, W * prof(t) * .96 * sg, st[Math.min(8, 3 + k)].wa], [r * 1.3, r, r], U.lamp); } });
    const soft = B.finish(skin.material), { rest, P, part, wa, wb, n } = soft, group = new T.Group(); group.add(soft.mesh);
    for (let v = 0; v < n; v++) if (part[v] === 9) part[v] = 10 + (wa[v] - 100);
    const rig = rigOf(soft, limbs), who = rig.who;
    let beat = (g.seed % 10) / 10, phase = g.seed % 7, bend = 0, finPh = g.seed % 5, jetNow = 0, fastNow = 0, crawl = 0, crawlPh = 0, face = 0, bendLag = 0, cLate = 0;
    // Where each fin vertex is rooted on the mantle, so the fin can be wrapped round it at speed.
    const finRoot = new Float32Array(n); if (!ears) { const arrow = g.fin === 'arrow', t0 = arrow ? 0 : .05, t1 = arrow ? clamp(g.finLen, .25, 1) * .94 : .95; for (let v = 0; v < n; v++) if (part[v] === 2) finRoot[v] = W * prof(lerp(t0, t1, wa[v])) * .9; }
    const MV = strider('cephalopod', g.seed);
    return {
      motion: MV, parts: { mantle: { ids: [1] }, fins: { ids: [2] }, arms: { ids: limbs.filter(l => !l.tent).map(l => l.part) }, tentacles: { ids: limbs.filter(l => l.tent).map(l => l.part) } }, soft: typeof soft === 'undefined' ? null : soft, group, shell: soft.mesh, materials: [skin.material], genes: g, triangles: n / 3,
      update(dt, inp = {}) {
        const { walk = 0, time = 0, turn = 0, hooked = false, buried = 0 } = inp;
        const G = GAIT.cephalopod, rush = hooked ? 2 : 1, reach = cuttle ? .45 : octo ? .8 : 1;
        // One pulse of the mantle per cycle. The rate is the resting (breathing) rate for its size, or faster when the
        // ground to cover asks for more than one pulse can give.
        // A cuttlefish is the exception: its stroke is the wave of its fin skirt (one wave gains about a third of a length),
        // and the mantle only breathes.
        const cyc = MV.step(dt, inp, rush, cuttle ? .3 / Math.max(.05, G.stride) : reach) / TAU;
        if (cuttle) { finPh += cyc * TAU; beat = (beat + dt * G.idle * MV.k * .6 * rush) % 1; } else beat = (beat + cyc) % 1;
        const U = MV.U, f = Math.max(.08, MV.freq / rush);
        // An octopus going slowly in deep water does not swim at all: it turns round and walks on its arms.
        const crawlWant = octo && !hooked ? sstep(.02, .08, U) * (1 - sstep(.3, .5, U)) * (1 - buried) : 0;
        crawl += (crawlWant - crawl) * (1 - Math.exp(-dt * 2.5)); crawlPh += TAU * U / .5 * dt;
        face += ((crawl > .5 ? 1 : 0) - face) * (1 - Math.exp(-dt * 3.5)); group.rotation.y = face * Math.PI;
        // How hard the jet works: the ground gained per pulse against the most a pulse can give. A cuttlefish, and any
        // squid going slowly, is carried by its fins; the jet then only breathes.
        const jetWant = (hooked ? 1 : cuttle ? .2 : clamp(U / f / Math.max(.05, G.stride * reach), 0, 1)) * (1 - crawl), fastWant = hooked ? 1 : sstep(.3, 1.1, U);
        jetNow += (jetWant - jetNow) * (1 - Math.exp(-dt * 4)); fastNow += (fastWant - fastNow) * (1 - Math.exp(-dt * 3));
        const jet = jetNow, fast = fastNow, still = 1 - sstep(.02, .3, U), flee = hooked ? 0 : sstep(.9, 1.6, U);
        // The stroke: the mantle shuts fast (a quarter of the cycle) and fills slowly.
        const c = beat < .24 ? Math.sin(beat / .24 * Math.PI / 2) : Math.pow(Math.cos((beat - .24) / .76 * Math.PI / 2), 1.6), squeeze = (.035 + .17 * jet) * G.squeeze * (hooked ? 1.3 : 1) * c;
        bend += (clamp(turn * .12, -.5, .5) - bend) * (1 - Math.exp(-dt * 4)); bendLag += (bend - bendLag) * (1 - Math.exp(-dt * 1.5));
        // cLate: the shut as the arm tips feel it, a moment after the mantle.
        const cA = beat < .2 ? Math.sin(beat / .2 * Math.PI / 2) : Math.pow(Math.cos((beat - .2) / .8 * Math.PI / 2), 5); cLate += (cA - cLate) * (1 - Math.exp(-dt * 7 * Math.max(.7, f)));
        // Fins: a wave from the leading tip back, all the time. A squid's fins beat at about twice its pulse rate and fold away at speed.
        const finHz = clamp(cuttle ? 0 : ears ? Math.max(.5 * MV.k, U / .5) : 1.6 * MV.k + U * .7, 0, 5) * G.finRate;
        finPh += dt * TAU * finHz * rush; phase += dt * (1.1 + Math.min(1.5, U) * 2.6) * Math.sqrt(MV.k) * rush;
        const wrap = cuttle || ears ? 0 : flee * G.wrap;
        // Arms. What moves them, in this order:
        //  1 the jet: on every shut they snap together and stream; while the mantle fills they let go and spread a little;
        //  2 a slow wave from base to tip along each arm, every arm in its own time, biggest while the mantle fills;
        //  3 follow-through: the tips feel the shut and the turn later than the bases, the two long tentacles last of all;
        //  4 idle drift: hanging still, tips curl and uncurl and now and then one arm reaches out;
        //  5 the turn: all of them sweep to one side as a rudder;   6 flight: clamped to a spike, only the tips flutter.
        // Sized for the game's view (53 degrees down, a body 60 to 200 pixels long): the arms open like a flower while the
        // mantle fills (the tips flare furthest) and snap to a point on the shut; tips travel a third of a body length or more.
        const live = G.arms ?? 1, loose = (1 - .55 * flee) * live, relax = 1 - cA;
        const wide = (octo ? lerp(.55, 1.15, still) : lerp(1.2, 1.25, still)) * (1 - .3 * flee), shut = octo ? lerp(.06, .7, still) : lerp(.03, .4, still);
        const openK = (G.cone + buried * .4) * (hooked ? 1.3 + .5 * Math.sin(time * 11) : 1) * (.4 + .6 * live);
        for (const l of limbs) {
          const tent = l.tent, own = l.ph, K = l.K, late = 1 - cLate, fn = tent ? .22 : octo ? l.fan : .25 + l.fan * 2.1;
          const wavA = (tent ? .3 + .4 * late : octo ? .3 + .2 * still + .14 * relax : .2 + .26 * relax + .16 * still) * loose * (hooked ? 1.8 : 1);
          const curlA = l.twist * g.curl * (tent ? .3 : octo ? .3 + 2.6 * still : .22) + loose * (.25 + .75 * still) * (octo ? 1.1 : .7) * Math.sin(time * .9 + own * 2.1);
          const reachOut = loose * still * Math.pow(Math.max(0, Math.sin(time * .27 + own * 3.3)), 6) * (octo ? .7 : .4);
          const lagK = tent ? 6.4 : 4.6, pw = tent ? 1.4 : 1, rate = tent ? .8 : 1, step = Math.sin(crawlPh + (l.part % 2 ? Math.PI : 0) + (l.side > 0 ? 0 : 1.2));
          for (let k = 0; k <= K; k++) {
            const t = k / K, sw = lerp(bend, bendLag, t), grip = t < .35 ? cA : lerp(cA, cLate, (t - .35) / .65), bloom = lerp(wide, shut, grip);
            let yaw = fn * openK * bloom * (.45 + .95 * t) + reachOut * (1 - t * .5) + l.side * sw * t * 3
              + wavA * Math.pow(t, pw) * Math.sin(phase * rate * (hooked ? 2.2 : 1 + 1.6 * flee) - t * lagK + own) + curlA * t * t;
            let pitch = l.up * (l.lift * openK * bloom * 2.4 - buried * .2 * t) + wavA * .6 * Math.pow(t, 1.2) * Math.sin(phase * .73 * rate - t * 3.4 + own * 1.7);
            if (crawl > .01 && !tent) {
              // Walking: the arm is thrown forward in an S, takes hold, and curls as it hauls the body up to it.
              const haul = Math.max(0, -step), wyaw = l.fan * 1.45 + .2 - .5 * step * (1 - t * .4) + haul * 1.7 * t * t * Math.sign(l.twist || 1) + .5 * Math.sin(crawlPh * .5 - t * 5 + own) * (.3 + .7 * t);
              yaw = lerp(yaw, wyaw, crawl); pitch = lerp(pitch, l.up * (l.lift * 1.2 - .1 * Math.max(0, step) * (1 - t)), crawl);
            }
            l.yaw[k] = yaw; l.pitch[k] = pitch;
          }
          rig.pose(l);
        }
        rig.apply();
        // The whole animal lurches ahead on the shut and coasts while the mantle fills.
        group.position.x = cuttle ? 0 : MV.surge(beat, G.surge * (.2 + .8 * jet), .24) * (1 - buried);
        const fa = W * (ears ? 1.6 : 1.15) * G.fin * (1 - wrap * .7) * (hooked ? 1.6 : 1), fk = ears ? 0 : 6 * G.lag, flat = 1 - buried * .4;
        for (let v = 0, i = 0; v < n; v++, i += 3) {
          if (who[v] >= 0) { P[i + 1] *= flat; continue; }
          let px = rest[i], py = rest[i + 1], pz = rest[i + 2]; const kind = part[v];
          if (kind === 1) { const k = 1 - squeeze * wa[v]; py *= k; pz *= k; px += (px - xC) * squeeze * .22 * wa[v]; }
          else if (kind === 2) {
            const w = wb[v];
            py += fa * w * Math.sin(finPh - wa[v] * fk + (ears ? 0 : pz > 0 ? 0 : 1.1));
            // Wrapped: the fin is rolled down round the side of the mantle, the edge furthest.
            if (wrap > .01 && w > 0) { const sg = pz < 0 ? -1 : 1, r0 = finRoot[v], ext = Math.abs(pz) - r0, an = wrap * (1.1 + .8 * w), e2 = ext * (1 - .5 * wrap); pz = sg * (r0 * (1 - squeeze * .6) + e2 * Math.cos(an)); py -= e2 * Math.sin(an); }
          }
          P[i] = px; P[i + 1] = py * flat; P[i + 2] = pz;
        }
        soft.cut();
      },
      dispose() { soft.geo.dispose(); for (const m of skin.made) m.dispose(); skin.material.dispose(); },
    };
  }
  function randomCephalopod(seed) {
    const r = rng(seed * 2246822519 >>> 0), g = cephDefaults();
    g.seed = seed;
    for (const [key, , lo, hi] of CEPH.numbers) g[key] = lerp(lo, hi, r());
    g.form = pickOf(r, ['squid', 'squid', 'cuttle', 'octopus', 'octopus']); g.pattern = pickOf(r, CEPH.choices.pattern);
    g.fin = g.form === 'octopus' ? (r() < .25 ? 'ears' : 'none') : g.form === 'cuttle' ? 'skirt' : r() < .75 ? 'arrow' : 'skirt';
    Object.assign(g, { clubs: g.form === 'octopus' ? 0 : g.form === 'cuttle' ? (r() < .3 ? .6 : 0) : .7 + r() * .8, web: g.form === 'octopus' ? r() * (g.fin === 'ears' ? 1.4 : .7) : 0, brow: g.form === 'squid' ? 0 : r() < .5 ? r() * 1.2 : 0, lights: 0, glow: 0,
      girth: .8 + r() * .5, eyeSize: 1.1 + r() * .9, gloss: .4 + r() * .4, outline: .2 + r() * .4, shade: .4 + r() * .5, suckers: .5 + r() * .5, finSize: .7 + r() * .8 });
    const h = r() < .6 ? r() * .1 : r(), far = h + .35 + r() * .3, scheme = Math.floor(r() * 3);
    if (scheme === 0) Object.assign(g, { base: hex(h, .62, .52), mark: hex(h + .02, .7, .2), mark2: hex(h + .06, .6, .86), edge: hex(h, .6, .12), under: hex(h + .05, .5, .92), frill: hex(h + .03, .65, .64) });
    else if (scheme === 1) Object.assign(g, { base: hex(h + .08, .4, .84), mark: hex(h, .6, .32), mark2: hex(far, .7, .5), edge: hex(h, .5, .16), under: hex(h + .08, .3, .96), frill: hex(h + .08, .4, .9) });
    else Object.assign(g, { base: hex(h, .5, .24), mark: hex(far, .9, .6), mark2: hex(h, .6, .1), edge: hex(h, .6, .06), under: hex(h + .03, .4, .7), frill: hex(h, .5, .34) });
    g.eye = r() < .6 ? hex(.12 + r() * .05, .85, .7) : '#f4f0dc'; g.lamp = hex(.5 + r() * .12, .9, .7);
    return g;
  }
  // Genes for a species the game already has. q.genes (from the species table in creatures3d.js) has the last word.
  function cephalopodFor(id, palette, q = {}) {
    const g = randomCephalopod(hashOf(id) % 100000);
    Object.assign(g, q.octo ? { form: 'octopus', fin: 'none', clubs: 0, web: .5, brow: .6, curl: 1 } : { form: 'squid', fin: 'arrow', clubs: 1, web: 0, brow: 0 });
    if (q.kraken) Object.assign(g, { arms: 1.6, armThick: 1.5, clubs: 1.5, curl: 1.2, eyeSize: 1.7 });
    if (q.mark && CEPH.choices.pattern.includes(q.mark)) g.pattern = q.mark;
    if (q.genes) Object.assign(g, q.genes);
    if (palette && palette.length >= 4) {
      const P = pushed(palette), vivid = Math.abs(lumOf(palette[3]) - lumOf(P.base)) > .22 ? palette[3] : P.accent;
      Object.assign(g, { base: P.base, mark: apart(P.base, lumOf(vivid) > .2 ? vivid : P.light, .3), mark2: apart(P.base, P.dark, .22), edge: blend(P.dark, '#000000', .3), under: blend(P.light, '#ffffff', .4), frill: blend(P.base, P.light, .35), lamp: blend(P.accent, '#ffffff', .35) });
    }
    if (q.eye) g.eye = q.eye;
    if (q.glowspots || q.lure) { g.lights = Math.max(g.lights, .9); g.glow = Math.max(g.glow, .35); }
    if (q.genes) Object.assign(g, q.genes);
    return g;
  }
  kinds.cephalopod = { name: 'Squid and octopus', spec: CEPH, defaults: cephDefaults, presets: cephPresets, build: cephalopod, random: randomCephalopod, view: 1.1 };

  // =====================================================================================================================
  // Crocodile: crocodile, gharial, caiman and monitor forms. A long armoured body with rows of plates, a lower jaw that
  // drops, eyes and nostrils raised to break the surface, four legs that tuck back along the body when it swims, and a
  // deep tail that does the work. Hooked, it gapes and rolls.
  // =====================================================================================================================
  const CROC = {
    numbers: [
      ['snoutLen', 'Snout length', .6, 1.7, 1], ['snoutW', 'Snout width', .4, 1.6, 1], ['girth', 'Girth', .7, 1.5, 1], ['jaw', 'Teeth', 0, 1.5, .9], ['eyeSize', 'Eye size', .6, 2, 1.1], ['brow', 'Brow ridge', 0, 1.5, .4], ['knob', 'Snout knob', 0, 1.5, 0],
      ['neck', 'Neck length', 0, 1.5, .3], ['scutes', 'Back plates', 0, 1.6, 1], ['crest', 'Tail crest', 0, 1.6, 1], ['tailLen', 'Tail length', .7, 1.4, 1], ['legs', 'Leg length', .6, 1.6, 1], ['claws', 'Claws', 0, 1.5, .6], ['tongue', 'Forked tongue', 0, 1.5, 0], ['moss', 'Moss and weed', 0, 1.5, 0],
      ['scale', 'Mark size', .5, 2, 1], ['density', 'Mark count', .3, 1.8, 1], ['outline', 'Outline', 0, 1, .3], ['shade', 'Pale belly', 0, 1, .85], ['gloss', 'Gloss', 0, 1, .4], ['glow', 'Glow', 0, 1, 0]],
    choices: { pattern: ['bands', 'blotch', 'rings', 'speckle', 'plain'], form: ['croc', 'gharial', 'caiman', 'monitor'] },
    labels: { pattern: 'Hide marks', form: 'Form' },
    colours: [['base', 'Hide'], ['mark', 'Marks'], ['mark2', 'Second marks'], ['edge', 'Outline'], ['under', 'Belly'], ['plate', 'Plates'], ['eye', 'Eyes'], ['growth', 'Moss']],
  };
  const crocDefaults = () => {
    const g = { kind: 'croc', seed: 1, pattern: 'bands', form: 'croc', base: '#7d8457', mark: '#2f3320', mark2: '#c9c48e', edge: '#1c1f14', under: '#ece3b8', plate: '#5d6340', eye: '#e2c93a', growth: '#6cb845' };
    for (const [k, , , , d] of CROC.numbers) g[k] = d;
    return g;
  };
  const crocOf = (seed, o) => ({ ...crocDefaults(), seed, ...o });
  const crocPresets = {
    'Saltwater crocodile': crocOf(3, { pattern: 'blotch', girth: 1.3, snoutW: 1.15, jaw: 1.3, scutes: .9, crest: 1.1, brow: .5, base: '#8a8f5c', mark: '#2c301e', mark2: '#cfc98f', edge: '#1a1d12', under: '#efe6b9', plate: '#646a42', eye: '#e2cb3c' }),
    'Nile crocodile': crocOf(7, { pattern: 'bands', girth: 1.15, snoutLen: 1.05, jaw: 1.2, scutes: 1.1, crest: 1.2, base: '#94804c', mark: '#2e2a1a', mark2: '#d3c184', edge: '#1c180e', under: '#f1e4b2', plate: '#6d5f3a', eye: '#9cc63c' }),
    'Gharial': crocOf(11, { form: 'gharial', pattern: 'speckle', girth: .95, snoutLen: 1.25, knob: 1.2, jaw: 1.3, scutes: .8, crest: 1.4, tailLen: 1.15, eyeSize: 1.3, base: '#8d9372', mark: '#4a5038', mark2: '#cdcda3', edge: '#262a1c', under: '#f1edd2', plate: '#6e745a', eye: '#bccc62' }),
    'American alligator': crocOf(13, { form: 'caiman', pattern: 'plain', girth: 1.35, snoutLen: 1.2, snoutW: 1.35, jaw: .7, scutes: 1.2, crest: 1, brow: .3, base: '#3c3f3a', mark: '#1c1e1c', mark2: '#d9d09b', edge: '#101210', under: '#e8e1c2', plate: '#2a2c28', eye: '#cbbb4c' }),
    'Spectacled caiman': crocOf(17, { form: 'caiman', pattern: 'bands', girth: 1, brow: 1.3, jaw: .8, scutes: 1, eyeSize: 1.5, base: '#93905a', mark: '#3a3a20', mark2: '#d2ca92', edge: '#20200f', under: '#f0e8ba', plate: '#6c6c42', eye: '#ecdc7c' }),
    'Black caiman': crocOf(19, { form: 'caiman', pattern: 'bands', girth: 1.3, snoutW: 1.1, brow: .8, jaw: 1.1, scutes: 1.2, density: .8, base: '#2b2f2d', mark: '#dccc84', mark2: '#8b906b', edge: '#0c0e0c', under: '#e9e3c5', plate: '#1d201f', eye: '#cba242' }),
    'Water monitor': crocOf(23, { form: 'monitor', pattern: 'rings', girth: .9, neck: 1, scutes: 0, crest: .3, tailLen: 1.3, legs: 1.4, claws: 1.3, tongue: 1.2, jaw: .3, brow: .2, base: '#3c3e31', mark: '#e8d87c', mark2: '#17180f', edge: '#0e0f0a', under: '#e9dd9c', plate: '#2d2f25', eye: '#da9c3c' }),
    'Komodo dragon': crocOf(29, { form: 'monitor', pattern: 'speckle', girth: 1.4, neck: .6, scutes: 0, crest: 0, tailLen: 1, legs: 1.3, claws: 1.5, tongue: 1.3, jaw: .5, brow: .6, snoutW: 1.3, base: '#7c6e5c', mark: '#4a4034', mark2: '#aa9c86', edge: '#2a241c', under: '#baac92', plate: '#665a4a', eye: '#3a2a1a' }),
    'Mosswater mugger': crocOf(31, { pattern: 'plain', girth: 1.4, snoutLen: .85, snoutW: 1.4, jaw: 1.1, scutes: 1.4, crest: 1.2, moss: 1.3, brow: .7, base: '#5a6a48', mark: '#2a3420', mark2: '#a8b080', edge: '#161c10', under: '#dcd8a8', plate: '#46543a', eye: '#f0a030', growth: '#7cc84a' }),
  };
  const CROCSW = ['eye', 'dark', 'white', 'under', 'plate', 'plateLit', 'mouth', 'bone', 'growth', 'growthDark', 'claw', 'tongue', 'base'];
  // Where everything is along the animal: t runs from the tip of the snout (0) to the tip of the tail (1).
  function crocShape(g) {
    const F = { croc: [1, 1, 1, 0, 1], gharial: [1.42, .42, .92, 0, 1], caiman: [.78, 1.3, 1.08, 0, 1], monitor: [.8, .7, .68, .8, 1.15] }[g.form] || [1, 1, 1, 0, 1], mon = g.form === 'monitor';
    const raw = [.105 * F[0] * g.snoutLen, .085 * (mon ? .8 : 1), .03 + .06 * (g.neck + F[3]), mon ? .26 : .3, .42 * g.tailLen * F[4]], S = 1 / raw.reduce((a, b) => a + b, 0);
    const Ls = raw[0] * S, Lk = raw[1] * S, Ln = raw[2] * S, Lt = raw[3] * S, Ll = raw[4] * S, tE = Ls, tJ = Ls + Lk, tS = tJ + Ln, tH = tS + Lt;
    const sw = .03 * F[1] * g.snoutW, KW = .054 * F[2] * Math.pow(g.girth, .5), BW = (mon ? .056 : .068) * g.girth, top = (mon ? .045 : .052) * g.girth, bot = .042 * g.girth, yS = top * .84 - .034 * F[2] - .004;   // a barrel, not a plank: the trunk is about two thirds as deep as it is wide
    // t, half width, height above the middle line, depth below it, how far the middle line is lifted
    const rows = [[0, sw * .72, .01, .006, yS], [Ls * .14, sw * (g.form === 'gharial' ? 1.25 : 1.02), .013, .007, yS], [Ls * .5, sw * (g.form === 'gharial' ? .8 : .95), .013, .007, yS], [Ls * .9, lerp(sw, KW, .6), .02 * F[2], .008, yS],
      [tE + Lk * .3, KW, .034 * F[2], .009, yS], [tJ, KW * 1.06, .034 * F[2], .014, yS], [tJ + Ln * .5, lerp(KW, BW, .3), top * .82, bot * .8, yS * .3], [tS, BW * .86, top, bot, 0], [tS + Lt * .45, BW, top * 1.08, bot * 1.28, 0], [tH, BW * .82, top, bot * .92, 0],
      // The tail is the oar: thick at the root, then a blade taller than it is wide all the way to the tip.
      [tH + Ll * .16, BW * .56, top * .96, bot * .84, 0], [tH + Ll * .45, BW * (mon ? .22 : .27), top * (mon ? .6 : .92), bot * .74, 0], [tH + Ll * .8, BW * .1, top * (mon ? .32 : .74), bot * .56, 0], [1, .004, top * (mon ? .12 : .36), bot * .22, 0]];
    const at = (t, k) => { for (let i = 0; i < rows.length - 1; i++) if (t <= rows[i + 1][0]) { const f = clamp((t - rows[i][0]) / (rows[i + 1][0] - rows[i][0]), 0, 1); return lerp(rows[i][k], rows[i + 1][k], f); } return rows[rows.length - 1][k]; };
    return { mon, F, Ls, Lk, Ln, Lt, Ll, tE, tJ, tS, tH, sw, KW, BW, top, bot, yS, rows, at };
  }
  function paintCroc(g, sh) {
    const c = sheet(512, 288); if (!c) return null;
    const lit = g.glow > .05 ? sheet(512, 288) : null, x = c.getContext('2d'), gx = lit && lit.getContext('2d'), rnd = rng(g.seed * 4513 + 29), sc = g.scale, n = v => Math.max(1, Math.round(v * g.density));
    if (gx) { gx.fillStyle = '#000000'; gx.fillRect(0, 0, 512, 288); }
    const shine = g.glow > .05 ? .3 + g.glow * .6 : 0, { tJ, tH } = sh, seam = blend(g.base, g.edge, .6);
    const body = penOf(x, gx, g, rnd, 2, 3, 508, 194), mk = (pts, colour, line) => body.poly(pts, colour, line, colour === g.mark ? shine : 0);
    body.clip(() => {
      x.fillStyle = g.base; x.fillRect(0, 0, 512, 200);
      // The back is darker than the flanks, from the skull to the tail.
      { const pts = [[-.01, -.03]]; for (let i = 0; i <= 20; i++) pts.push([i / 20, .2 + (rnd() - .5) * .05]); pts.push([1.01, -.03]); body.poly(pts, blend(g.base, g.plate, .7), 0); }
      if (g.pattern === 'bands') for (let i = 0, m = n(11); i < m; i++) { const u = lerp(tJ + .02, .98, (i + .5) / m), w = .017 * sc * (.8 + rnd() * .5) * (u > tH ? 1.25 : 1), s = (rnd() - .5) * .014; mk([[u - w, -.03], [u + w, -.03], [u + w + s, .3], [u + w * .5 - s, .64], [u - w * .5 - s, .64], [u - w + s, .3]], g.mark); }
      else if (g.pattern === 'blotch') { for (let i = 0, m = n(20); i < m; i++) { const r = .022 * sc * (.6 + rnd() * .8); mk(body.blob(lerp(tJ, .98, rnd()), .04 + rnd() * .56, r, r * 4.5, 10), g.mark); } for (let i = 0, m = n(12); i < m; i++) { const r = .009 * sc; mk(body.blob(lerp(tJ, .98, rnd()), .3 + rnd() * .3, r, r * 4.5, 6), g.mark2, 0); } }
      else if (g.pattern === 'rings') for (let i = 0, m = n(15); i < m; i++) { const u = lerp(tJ - .04, .97, (i + .5) / m); for (const v of [.07, .27, .48]) { const r = .0105 * sc * (u > tH ? .85 : 1); body.poly(body.blob(u, v, r * 1.5, r * 6.4), g.mark2, 0); mk(body.blob(u, v, r, r * 4.3), g.mark, 0); body.poly(body.blob(u, v, r * .4, r * 1.7, 6), g.mark2, 0); } }
      else if (g.pattern === 'speckle') for (let i = 0, m = n(80); i < m; i++) { const r = .006 * sc * (.6 + rnd() * .9); mk(body.blob(rnd(), rnd() * .62, r, r * 4.3, 6), i % 3 ? g.mark : g.mark2, 0); }
      // Armour: the seams between the plates, across and along.
      if (g.scutes > .15) { x.globalAlpha = .3 + Math.min(.5, g.scutes * .4); for (let u = tJ * .92; u < 1; u += .0215) body.line([[u, -.03], [u + .003, .43]], seam, 2); for (const v of [.105, .24, .43]) body.line([[tJ * .92, v], [1, v]], seam, 2.2); x.globalAlpha = 1; }
      else for (let i = 0; i < 130; i++) { const u = rnd(), v = rnd() * .6; body.poly(body.blob(u, v, .004, .017, 5), i % 2 ? blend(g.base, g.edge, .4) : blend(g.base, g.under, .35), 0); }
      // The skull: a dark table behind the eyes, the pale lip where the teeth sit.
      body.poly([[-.01, -.03], [tJ * .9, -.03], [tJ * .96, .2], [tJ * .7, .3], [tJ * .5, .2], [-.01, .16]], blend(g.base, g.plate, .5), 0);
      body.line([[0, .6], [tJ * .96, .56]], blend(g.under, g.base, .25), 9);
      if (g.shade > .05) { const pts = [[-.01, 1.04]]; for (let i = 0; i <= 30; i++) { const u = i / 30; pts.push([u, .66 + .03 * Math.sin(u * 31 + g.seed) + (rnd() - .5) * .04]); } pts.push([1.01, 1.04]); x.globalAlpha = Math.min(1, g.shade * 1.2); body.poly(pts, g.under, 0); x.globalAlpha = 1; }
      for (let i = 0; i < 26; i++) { const u = lerp(tJ, .96, i / 25); body.poly(body.blob(u, .56, .0085, .05, 6), blend(g.base, g.under, .32), 0); }
    });
    const limb = penOf(x, gx, g, rnd, 2, 206, 250, 44);
    limb.clip(() => {
      x.fillStyle = blend(g.base, g.plate, .35); x.fillRect(0, 202, 256, 54);
      if (g.pattern !== 'plain') for (let i = 0; i < 5; i++) { const u = (i + .5) / 5; limb.poly([[u - .045, -.05], [u + .045, -.05], [u + .03, 1.05], [u - .03, 1.05]], g.pattern === 'speckle' ? blend(g.base, g.mark, .5) : g.mark, 0, g.mark && shine); }
      for (let i = 0; i < 11; i++) limb.line([[i / 10, -.05], [i / 10, 1.05]], seam, 1.6);
      limb.poly([[-.02, .78], [1.02, .78], [1.02, 1.1], [-.02, 1.1]], blend(g.under, g.base, .3), 0);
    });
    brushed(x, rnd, 512, 256, 170, true);
    stripPaint(x, gx, CROCSW, { eye: g.eye, dark: '#0c0a0c', white: '#ffffff', under: g.under, plate: blend(g.plate, g.edge, .25), plateLit: blend(g.plate, g.under, .3), mouth: '#e8b0a0', bone: '#fbf6e6', growth: blend(g.growth, g.base, .2), growthDark: blend(g.growth, '#12301c', .6), claw: blend(g.edge, '#000000', .3), tongue: '#d4477a', base: g.base }, { eye: g.glow > .3 ? .6 : 0 });
    return { skin: c, glow: lit };
  }

  function croc(T, genes, opts = {}) {
    const g = { ...crocDefaults(), ...genes }, sh = crocShape(g), { mon, F, Ls, Lk, Ln, Lt, Ll, tE, tJ, tS, tH, sw, KW, BW, yS, rows, at } = sh, B = softBody(T), rs = rng(g.seed * 541 + 7), U = stripUV(CROCSW);
    const skin = skinOf(T, opts, paintCroc(g, sh), g);
    const bodyUV = (u, v) => [(2 + clamp(u, 0, 1) * 508) / 512, 1 - (3 + clamp(v, 0, 1) * 194) / 288], limbUV = (t, v) => [(2 + clamp(t, 0, 1) * 250) / 512, 1 - (206 + clamp(v, 0, 1) * 44) / 288];
    const chip = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7 + g.seed) * 43758.5453; return v - Math.floor(v); };
    const xAt = t => .5 - t, wide = t => at(t, 1), topAt = t => at(t, 2), botAt = t => at(t, 3), midY = t => at(t, 4), E = .78;
    // The height of the back at a place across it (zf is the part of the half width).
    const backY = (t, zf) => midY(t) + topAt(t) * Math.pow(Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(zf), 2 / E))), E);
    B.loft(rows.map((r, i) => ({ x: xAt(r[0]), y: r[4], w: r[1], top: r[2], bot: r[3], e: i > 12 ? 1 : E, key: i > 0 && i < rows.length - 1 ? i : undefined, chip: .1 })), 8, (s, f) => bodyUV(.5 - s.x, aroundV(f)), chip);
    // The lower jaw: a wedge hinged behind the eyes. Its teeth lean out so they show from above.
    const jx = xAt(tJ), jy = yS - .011, tooth = .011 + .011 * g.jaw, nT = g.form === 'gharial' ? 11 : 7;
    B.as(1, () => {
      const jr = [[.012, sw * .66, .004, .008], [Ls * .5, at(Ls * .5, 1) * .92, .004, .012], [Ls * .95, at(Ls * .95, 1) * .94, .004, .017], [tJ, KW * 1.02, .004, .022]];
      B.loft(jr.map(r => ({ x: xAt(r[0]), y: yS - .012, w: r[1], top: r[2], bot: r[3] })), 6, (s, f) => bodyUV(.5 - s.x, .58 + .42 * aroundV(f)), chip);
      B.facing([0, 1, 0], () => B.quad([xAt(.02), yS - .0075, sw * .5], [xAt(.02), yS - .0075, -sw * .5], [jx, yS - .0075, -KW * .8], [jx, yS - .0075, KW * .8], U.mouth));
      if (g.jaw > .15) for (const sg of [1, -1]) for (let k = 0; k < nT - 1; k++) { const t = lerp(.03, tE * .96, (k + .5) / (nT - 1)), z = at(t, 1) * .9; B.spike([xAt(t), yS - .012, z * sg], [xAt(t) - .002, yS - .012 + tooth * .95, (z + .007) * sg], .0052, U.bone, 3); }
    });
    if (g.jaw > .15) for (const sg of [1, -1]) for (let k = 0; k < nT; k++) { const t = lerp(.015, tE, k / (nT - 1)), z = at(t, 1) * .96; B.spike([xAt(t), yS - .004, z * sg], [xAt(t) + .002, yS - .004 - tooth, (z + .008) * sg], .0056, U.bone, 3); }
    // Eyes on turrets, the nostril bump at the tip of the snout: the parts that break the surface.
    const er = .0125 * g.eyeSize * Math.pow(F[2], .5), et = tE + Lk * .22, ex = xAt(et), ez = KW * .62, ey = yS + .034 * F[2] + er * .2, headUV = bodyUV(tJ * .7, .1);
    for (const sg of [1, -1]) {
      B.gem([ex - er * .3, ey - er * .5, ez * sg], [er * 2, er * 1.3, er * 1.5], headUV);
      eyeOn(B, [ex, ey + er * .35, (ez + er * .5) * sg], er, vunit([0, .7, sg * .7]), U, 1);
      if (g.brow > .15) B.spike([ex + er * 1.6, ey, (ez - er * .2) * sg], [ex - er * 1.2, ey + er * (.9 + g.brow), (ez - er * .1) * sg], er * .8, U.plate, 3);
    }
    if (g.brow > .9) B.gem([ex + er * 2, ey - er * .4, 0], [er * .7, er * .6, ez], U.plateLit);
    { const nx = xAt(.02), r = sw * .5; B.gem([nx, yS + .012, 0], [.014, .008 + .02 * g.knob, r * (1 + g.knob * .5)], g.knob > .3 ? U.plate : bodyUV(.02, .05)); for (const sg of [1, -1]) B.gem([nx + .004, yS + .018 + .02 * g.knob, r * .4 * sg], [.004, .003, .004], U.dark); }
    // Plates: four rows down the back, two crests on the root of the tail that run together into one.
    if (g.scutes > .15) {
      const h = .015 * g.scutes, m = 9;
      for (let k = 0; k < m; k++) { const t = lerp(tJ + Ln * .35, tH, k / (m - 1)); for (const zf of [.24, -.24, .6, -.6]) { const big = Math.abs(zf) < .5, y = backY(t, zf) - .002, z = wide(t) * zf, r = big ? .0125 : .0095; B.spike([xAt(t) + r, y, z], [xAt(t) - r * .9, y + (big ? h : h * .65), z], r, k % 2 ? U.plate : U.plateLit, 3); } }
    }
    if (g.crest > .1) {
      const h = .02 * g.crest, split = tH + Ll * .42;
      for (let k = 0; k < 5; k++) { const t = lerp(tH + Ll * .02, split, k / 5); for (const sg of [1, -1]) { const y = backY(t, .62) - .003, z = wide(t) * .62 * sg; B.spike([xAt(t) + .013, y, z], [xAt(t) - .012, y + h * .75, z * 1.05], .011, k % 2 ? U.plate : U.plateLit, 3); } }
      for (let k = 0; k < 9; k++) { const t = lerp(split, .975, k / 8.5), y = midY(t) + topAt(t) - .003, f = 1 - k / 12; B.blade([[xAt(t) + .017, y, 0], [xAt(t) - .006, y + h * 1.25 * f, 0], [xAt(t) - .019, y, 0]], [xAt(t) - .003, y + h * .4 * f, 0], [0, 0, 1], .0035, k % 2 ? U.plate : U.plateLit); }
    }
    // Legs: built straight out from the flank, two bones and a webbed foot with claws.
    const limbs = [];
    for (const sg of [1, -1]) for (const hind of [0, 1]) {
      const t = hind ? tH - Lt * .07 : tS + Lt * .07, len = (hind ? .1 : .082) * g.legs * (mon ? 1.2 : 1), root = [xAt(t), -botAt(t) * .35, wide(t) * .8 * sg], id = 10 + limbs.length, r0 = (hind ? .027 : .022) * Math.pow(g.girth, .5), ze = root[2] + len * sg, fs = (hind ? 1.2 : 1) * (.8 + g.claws * .25), y = root[1];
      B.as(id, () => {
        limbTube(B, root, [0, 0, sg], len, 4, q => r0 * (1 - q * .5), limbUV, U.under, .9);
        B.blade([[root[0] + .012 * fs, y, ze - .006 * sg], [root[0] + .028 * fs, y, ze + .022 * fs * sg], [root[0] + .009 * fs, y, ze + .04 * fs * sg], [root[0] - .012 * fs, y, ze + .036 * fs * sg], [root[0] - .026 * fs, y, ze + .018 * fs * sg], [root[0] - .012 * fs, y, ze - .006 * sg]],
          [root[0], y, ze + .014 * fs * sg], [0, 1, 0], .005, limbUV(.2, .4), g.claws > .2 ? U.claw : U.under, .1 + g.claws * .1, [0, 1, 1, 1, 0, 0]);
      });
      limbs.push({ part: id, root, d: [0, 0, sg], n: [-1, 0, 0], len, K: 2, rigid: true, hind, side: sg, ph: (hind ? 1 : 0) * Math.PI + (sg > 0 ? 0 : Math.PI) });
    }
    // A monitor's forked tongue.
    const tx = .5 - .004, ty = yS - .007;
    if (g.tongue > .15) B.as(6, () => { const l = .05 * g.tongue; B.blade([[tx, ty, .004], [tx + l * .6, ty, .004], [tx + l, ty, .013], [tx + l * .72, ty, 0], [tx + l, ty, -.013], [tx + l * .6, ty, -.004], [tx, ty, -.004]], [tx + l * .4, ty, 0], [0, 1, 0], .0025, U.tongue); });
    // What grows on one that lies still for years: pads of moss, a few reeds.
    if (g.moss > .2) for (let k = 0, m = Math.round(5 + g.moss * 9); k < m; k++) {
      const t = lerp(tJ + Ln * .5, tH + Ll * .4, rs()), zf = (rs() - .5) * 1.3, r = (.011 + rs() * .011) * Math.min(1.3, .6 + g.moss * .5), c = [xAt(t), backY(t, zf) + r * .1, wide(t) * zf];
      if (k % 5 === 4) B.spike(c, [c[0] - r * 1.5, c[1] + r * 3.6, c[2] + (rs() - .5) * r * 2], r * .4, U.growth, 3); else B.gem(c, [r * 1.6, r * .5, r * 1.3], k % 3 ? U.growthDark : U.growth);
    }
    const soft = B.finish(skin.material), { rest, P, part, n } = soft, group = new T.Group(), tab = spineTable(); group.add(soft.mesh);
    const rig = rigOf(soft, limbs), who = rig.who;
    let phase = g.seed % 7, gape = 0, curl = 0, roll = 0, tuck = 0;
    const MV = strider('croc', g.seed);
    return {
      motion: MV, parts: { body: { ids: [0] }, jaw: { ids: [1] }, tongue: { ids: [6] }, frontLegs: { ids: limbs.filter(l => !l.hind).map(l => l.part) }, hindLegs: { ids: limbs.filter(l => l.hind).map(l => l.part) } }, soft: typeof soft === 'undefined' ? null : soft, group, shell: soft.mesh, materials: [skin.material], genes: g, triangles: n / 3,
      update(dt, inp = {}) {
        const { walk = 0, time = 0, turn = 0, hooked = false, buried = 0 } = inp;
        phase += MV.step(dt, inp, hooked ? 1.7 : 1);
        curl += (clamp(turn * .12, -.3, .3) - curl) * (1 - Math.exp(-dt * 4));
        // The tail sculls; the front of the animal hardly moves.
        const amp = .12 * MV.amp * (hooked ? 1.9 : 1) * (mon ? 1.2 : 1);
        spineWave(tab, phase, amp, (mon ? 8 : 6.4) * GAIT.croc.lag, t => .03 + .97 * Math.pow(sstep(tS * .8, 1, t), 1.35), curl);
        // The jaw hangs a little open, snaps now and then, gapes wide on the hook.
        const snap = Math.max(0, Math.sin(time * .7 + g.seed)) ** 12, want = hooked ? .7 : .03 + snap * .5 * Math.min(1, .4 + g.jaw);
        gape += (want - gape) * (1 - Math.exp(-dt * 10));
        // Hooked, it rolls; let go, it comes level again the short way round.
        if (hooked) roll += dt * 7 * (.55 + .45 * Math.sin(time * 2.1)); else { roll = ((roll + Math.PI) % TAU + TAU) % TAU - Math.PI; roll *= Math.exp(-dt * 5); }
        tuck += (sstep(.25, .6, walk) - tuck) * (1 - Math.exp(-dt * 5));
        for (const l of limbs) {
          const s = Math.sin(phase * .5 + l.ph), pad = (1 - tuck) * (.4 + walk * 1.6) + (hooked ? .5 : 0), fl = hooked ? Math.sin(time * 13 + l.ph) * .4 : 0, low = (1 - tuck) * (1 - buried * .6);
          l.yaw[0] = lerp(l.hind ? .5 : .2, 1.32, tuck) + pad * s * .5 + fl; l.yaw[1] = l.yaw[2] = lerp(l.hind ? 1.05 : .75, 1.5, tuck) + pad * .5 * Math.sin(phase * .5 + l.ph - .9) + fl;
          l.pitch[0] = l.up * (-.04 * low - .03); l.pitch[1] = l.pitch[2] = l.up * (-.22 * low - .05);
          rig.pose(l);
        }
        rig.apply();
        const cg = Math.cos(-gape), sg = Math.sin(-gape), cr = Math.cos(roll), sr = Math.sin(roll), flick = g.tongue > .15 ? Math.max(0, Math.sin(time * 1.4 + g.seed)) ** 5 : 0, wig = Math.sin(time * 19) * .3, flat = 1 - buried * .25;
        for (let v = 0, i = 0; v < n; v++, i += 3) {
          let px, py, pz;
          if (who[v] >= 0) { px = P[i]; py = P[i + 1]; pz = P[i + 2]; }
          else {
            px = rest[i]; py = rest[i + 1]; pz = rest[i + 2]; const kind = part[v];
            if (kind === 1) { const dx = px - jx, dy = py - jy; px = jx + dx * cg - dy * sg; py = jy + dx * sg + dy * cg; }
            else if (kind === 6) { const dx = (px - tx) * flick; pz += dx * wig; px = tx - .02 * (1 - flick) + dx; }
          }
          const tt = clamp(.5 - px, 0, 1) * 32, i0 = Math.min(31, tt | 0), f = tt - i0, Z = tab.Z[i0] + (tab.Z[i0 + 1] - tab.Z[i0]) * f, S = tab.S[i0] + (tab.S[i0 + 1] - tab.S[i0]) * f, zz = Z + pz * Math.sqrt(1 - S * S);
          py *= flat;
          P[i] = px - pz * S; P[i + 1] = py * cr - zz * sr; P[i + 2] = py * sr + zz * cr;
        }
        soft.cut();
      },
      dispose() { soft.geo.dispose(); for (const m of skin.made) m.dispose(); skin.material.dispose(); },
    };
  }
  function randomCroc(seed) {
    const r = rng(seed * 3266489917 >>> 0), g = crocDefaults();
    g.seed = seed;
    for (const [key, , lo, hi] of CROC.numbers) g[key] = lerp(lo, hi, r());
    g.form = pickOf(r, ['croc', 'croc', 'gharial', 'caiman', 'caiman', 'monitor']); g.pattern = pickOf(r, CROC.choices.pattern);
    const mon = g.form === 'monitor';
    Object.assign(g, { girth: .85 + r() * .5, snoutLen: .8 + r() * .5, snoutW: .8 + r() * .5, knob: g.form === 'gharial' && r() < .6 ? .8 + r() * .6 : 0, neck: mon ? .6 + r() * .6 : r() * .5, scutes: mon ? 0 : .7 + r() * .7, crest: mon ? r() * .4 : .7 + r() * .8,
      tongue: mon ? .8 + r() * .6 : 0, legs: (mon ? 1.2 : .85) + r() * .3, moss: r() < .2 ? .6 + r() * .8 : 0, glow: 0, jaw: mon ? r() * .5 : .6 + r() * .8, eyeSize: .9 + r() * .7, brow: r() * 1.2, gloss: .3 + r() * .3, outline: .2 + r() * .3, shade: .7 + r() * .3 });
    const h = r() < .75 ? .12 + r() * .16 : r(), scheme = Math.floor(r() * 3);
    if (scheme === 0) Object.assign(g, { base: hex(h, .26, .42), mark: hex(h, .3, .14), mark2: hex(h - .02, .4, .7), edge: hex(h, .3, .08), under: hex(h - .03, .55, .84), plate: hex(h, .26, .3) });
    else if (scheme === 1) Object.assign(g, { base: hex(h, .18, .17), mark: hex(h - .04, .6, .7), mark2: hex(h, .2, .45), edge: hex(h, .2, .05), under: hex(h - .03, .4, .82), plate: hex(h, .18, .11) });
    else Object.assign(g, { base: hex(h - .02, .4, .56), mark: hex(h, .45, .2), mark2: hex(h - .03, .5, .8), edge: hex(h, .4, .1), under: hex(h - .03, .5, .9), plate: hex(h, .35, .4) });
    g.eye = pickOf(r, ['#e2c93a', '#9cc63c', '#f0a030', '#ecdc7c']); g.growth = hex(.26 + r() * .1, .55, .5);
    return g;
  }
  function crocFor(id, palette, q = {}) {
    const g = randomCroc(hashOf(id) % 100000);
    Object.assign(g, { form: /caiman|gator/.test(id) ? 'caiman' : /ghar/.test(id) ? 'gharial' : /monitor|dragon|lizard/.test(id) ? 'monitor' : 'croc', knob: 0, tongue: 0, neck: .3 });
    if (q.genes) Object.assign(g, q.genes);
    if (palette && palette.length >= 4) {
      const P = pushed(palette), dark = lumOf(P.accent) < lumOf(P.base);
      Object.assign(g, { base: blend(palette[0], P.base, .5), mark: apart(P.base, dark ? P.dark : P.accent, .26), mark2: apart(P.base, P.light, .2), edge: blend(P.dark, '#000000', .3), under: blend(P.light, '#fff6d8', .45), plate: blend(P.base, P.dark, .45) });
    }
    if (q.eye) g.eye = q.eye;
    if (q.fierce) g.jaw = Math.max(g.jaw, .7 + q.fierce * .2);
    if (q.glowspots) g.glow = Math.max(g.glow, .5);
    if (q.genes) Object.assign(g, q.genes);
    return g;
  }
  kinds.croc = { name: 'Crocodile', spec: CROC, defaults: crocDefaults, presets: crocPresets, build: croc, random: randomCroc, view: 1.1 };

  // =====================================================================================================================
  // Frog: frog, toad, newt and axolotl forms. Frogs kick (the hind legs fold up slowly, snap straight, and the animal
  // glides with its arms laid back); newts send a wave down the body and a crested tail and tuck their legs in. Feather
  // gills, throat sacs, warts and a lantern are there for the species that want them.
  // =====================================================================================================================
  const FROG = {
    numbers: [
      ['girth', 'Girth', .7, 1.5, 1], ['headW', 'Head width', .7, 1.5, 1], ['snout', 'Snout point', 0, 1, .4], ['eyeSize', 'Eye size', .6, 2.2, 1.2], ['legs', 'Hind legs', .5, 1.6, 1], ['arms', 'Front legs', .5, 1.6, 1], ['web', 'Webbed feet', 0, 1.6, 1],
      ['tailLen', 'Tail length', 0, 1.5, 0], ['crest', 'Crest', 0, 1.6, 0], ['gills', 'Feather gills', 0, 1.6, 0], ['warts', 'Warts', 0, 1.5, 0], ['sac', 'Throat sacs', 0, 1.5, 0], ['lure', 'Lantern', 0, 1.5, 0],
      ['scale', 'Mark size', .5, 2, 1], ['density', 'Mark count', .3, 1.8, 1], ['outline', 'Outline', 0, 1, .5], ['shade', 'Pale belly', 0, 1, .8], ['gloss', 'Gloss', 0, 1, .7], ['glow', 'Glow', 0, 1, 0]],
    choices: { pattern: ['blotch', 'stripes', 'marble', 'spots', 'bands', 'plain'], form: ['frog', 'toad', 'newt', 'axolotl'] },
    labels: { pattern: 'Skin marks', form: 'Form' },
    colours: [['base', 'Skin'], ['mark', 'Marks'], ['mark2', 'Second marks'], ['edge', 'Outline'], ['under', 'Belly'], ['limb', 'Legs'], ['frill', 'Gills, crest and webs'], ['eye', 'Eyes'], ['lamp', 'Lantern']],
  };
  const frogDefaults = () => {
    const g = { kind: 'frog', seed: 1, pattern: 'spots', form: 'frog', base: '#5fae3c', mark: '#1f3d1a', mark2: '#d9e87a', edge: '#12260f', under: '#f4f0cf', limb: '#6ab848', frill: '#f08a6a', eye: '#f2b530', lamp: '#ffd86a' };
    for (const [k, , , , d] of FROG.numbers) g[k] = d;
    return g;
  };
  const frogOf = (seed, o) => ({ ...frogDefaults(), seed, ...o });
  const frogPresets = {
    'Blue poison dart frog': frogOf(3, { pattern: 'blotch', girth: .9, legs: .8, web: .3, eyeSize: 1, density: 1.2, scale: .7, base: '#2f6fe0', mark: '#10131f', mark2: '#7fb2ff', edge: '#0a0c16', under: '#2456c8', limb: '#1e3fae', frill: '#6fa0ff', eye: '#1a1a1e' }),
    'Strawberry dart frog': frogOf(5, { pattern: 'spots', girth: .9, legs: .85, web: .3, eyeSize: 1.1, scale: .6, density: 1.3, outline: .1, base: '#e2372b', mark: '#1b1b2a', mark2: '#f58a6a', edge: '#3a0c0c', under: '#e8503e', limb: '#27409a', frill: '#5a78d8', eye: '#16161c' }),
    'Leopard frog': frogOf(7, { pattern: 'spots', legs: 1.2, web: 1.2, eyeSize: 1.3, snout: .7, base: '#6fae45', mark: '#2b3a1c', mark2: '#e6e2a0', edge: '#e6e2a0', under: '#f6f3da', limb: '#7ab850', frill: '#b8d08a', eye: '#e8b83a' }),
    'Red-eyed tree frog': frogOf(11, { pattern: 'stripes', girth: .85, legs: 1.25, arms: 1.2, web: .9, eyeSize: 2, snout: .5, base: '#4fc23c', mark: '#2a55c8', mark2: '#f4ee9a', edge: '#17401a', under: '#fbf7e2', limb: '#f08a2a', frill: '#f6a23c', eye: '#e2261c' }),
    'Cane toad': frogOf(13, { form: 'toad', pattern: 'marble', girth: 1.3, warts: 1.2, legs: .8, web: .5, eyeSize: 1, snout: .1, base: '#a8875a', mark: '#5a4028', mark2: '#d8c49a', edge: '#33240f', under: '#f0e4c4', limb: '#9a7a50', frill: '#c8ac80', eye: '#d8a23a' }),
    'Fire-bellied toad': frogOf(17, { form: 'toad', pattern: 'blotch', girth: 1, warts: .8, legs: .9, eyeSize: 1.2, scale: .7, density: 1.3, base: '#4c9a3c', mark: '#14180f', mark2: '#f0562a', edge: '#0c100a', under: '#f0562a', limb: '#3f8a34', frill: '#f0562a', eye: '#e8c84a' }),
    'Fire salamander': frogOf(19, { form: 'newt', pattern: 'spots', tailLen: .85, crest: 0, girth: 1.15, eyeSize: 1.1, scale: 1.2, outline: 0, base: '#17171c', mark: '#f6cf1e', mark2: '#f6a01e', edge: '#08080a', under: '#2a2a30', limb: '#17171c', frill: '#f6cf1e', eye: '#0c0c0e' }),
    'Great crested newt': frogOf(23, { form: 'newt', pattern: 'spots', tailLen: 1.1, crest: 1.4, girth: 1, scale: .6, density: 1.4, outline: 0, base: '#3c3a30', mark: '#14140f', mark2: '#f4f0e0', edge: '#0c0c08', under: '#f08a1e', limb: '#34322a', frill: '#57503c', eye: '#e8c84a' }),
    'Marbled newt': frogOf(29, { form: 'newt', pattern: 'marble', tailLen: 1, crest: .7, girth: 1.1, base: '#5fbf3a', mark: '#17170f', mark2: '#f2542a', edge: '#0c0c08', under: '#3a3a34', limb: '#4fa834', frill: '#f2542a', eye: '#f0c040' }),
    'Axolotl': frogOf(31, { form: 'axolotl', pattern: 'plain', tailLen: 1, crest: 1, gills: 1.3, girth: 1.1, eyeSize: .9, shade: .3, base: '#f6c4d2', mark: '#e88aa8', mark2: '#fff0f4', edge: '#b8506e', under: '#fde6ec', limb: '#f6c4d2', frill: '#e2466e', eye: '#2a1a2e' }),
    'Wild axolotl': frogOf(37, { form: 'axolotl', pattern: 'marble', tailLen: 1.1, crest: 1.1, gills: 1.2, girth: 1.1, eyeSize: 1, scale: .6, density: 1.4, base: '#5a5a3c', mark: '#23241a', mark2: '#d8c86a', edge: '#14150e', under: '#cfc8a4', limb: '#525236', frill: '#8a3a4a', eye: '#e8d27a' }),
    'Lantern mudpuppy': frogOf(41, { form: 'axolotl', pattern: 'bands', tailLen: 1.2, crest: .8, gills: 1, lure: 1.1, glow: .5, girth: 1, base: '#2a3450', mark: '#5ad8c8', mark2: '#131a2c', edge: '#0a0e1a', under: '#56648a', limb: '#243046', frill: '#5ad8c8', eye: '#d8fff6', lamp: '#8afff0' }),
  };
  const FROGSW = ['eye', 'dark', 'white', 'under', 'frill', 'frillDark', 'lamp', 'sac', 'mark', 'wart', 'base', 'limb', 'web'];
  // head, trunk, hind leg, front leg (lengths); half width, height, depth (parts of the body length); head width (part of the
  // body's), neck, hips; kicks or not; eye size, how far out the eyes sit, how far up they look.
  const FROGFORM = {
    // A frog seen from the front is a hump, not a shield: about three fifths as deep as it is wide, deepest at the shoulders.
    frog: [.2, .25, .56, .2, .29, .215, .15, .9, .96, .62, 1, .07, .58, 1],
    toad: [.2, .29, .4, .19, .35, .25, .17, .86, .98, .7, 1, .056, .56, 1],
    newt: [.15, .33, .125, .11, .12, .11, .1, 1.2, .8, .86, 0, .03, .78, .45],
    axolotl: [.2, .3, .115, .1, .14, .115, .1, 1.5, .76, .86, 0, .021, .64, .8],
  };
  function frogShape(g) {
    const K = FROGFORM[g.form] || FROGFORM.frog, kick = !!K[10], body = K[0] + K[1], tail = .5 * g.tailLen * (kick ? .6 : 1), leg = K[2] * g.legs, S = 1 / Math.max(body + tail + (tail ? 0 : .008), body * .9 + (kick ? leg : 0));
    const BL = body * S, hd = K[0] * S, tr = K[1] * S, TL = tail * S, W = BL * K[4] * g.girth, hT = BL * K[5] * Math.pow(g.girth, .7), hB = BL * K[6] * Math.pow(g.girth, .7), HW = W * K[7] * g.headW / Math.pow(g.girth, .5), Lf = BL + (TL || .008);
    const rows = [[0, HW * .34, hT * .3, hB * .3], [hd * .3, HW * lerp(.9, .62, g.snout), hT * .62, hB * .6], [hd * .68, HW, hT * .86, hB * .8], [hd, lerp(HW, W, .5) * K[8], hT * .84, hB * .85], [hd + tr * .3, W * .95, hT, hB], [hd + tr * .62, W, hT, hB * 1.05], [hd + tr * .9, W * K[9], hT * .8, hB * .8]];
    if (TL) rows.push([BL, W * .42, hT * .7, hB * .6], [BL + TL * .25, W * .27, hT * .66, hB * .55], [BL + TL * .6, W * .14, hT * .5, hB * .42], [BL + TL, .003, hT * .12, .006]);
    else rows.push([BL, W * .24, hT * .3, hB * .3], [Lf, .008, .008, .008]);
    const at = (t, k) => { for (let i = 0; i < rows.length - 1; i++) if (t <= rows[i + 1][0]) { const f = clamp((t - rows[i][0]) / (rows[i + 1][0] - rows[i][0]), 0, 1); return lerp(rows[i][k], rows[i + 1][k], f); } return rows[rows.length - 1][k]; };
    return { K, kick, S, BL, hd, tr, TL, W, hT, hB, HW, Lf, rows, at, legLen: leg * S, armLen: K[3] * g.arms * S };
  }
  function paintFrog(g, sh) {
    const c = sheet(512, 288); if (!c) return null;
    const lit = g.glow > .05 || g.lure > .2 ? sheet(512, 288) : null, x = c.getContext('2d'), gx = lit && lit.getContext('2d'), rnd = rng(g.seed * 3769 + 11), sc = g.scale, n = v => Math.max(1, Math.round(v * g.density));
    if (gx) { gx.fillStyle = '#000000'; gx.fillRect(0, 0, 512, 288); }
    const shine = g.glow > .05 ? .3 + g.glow * .6 : 0, asp = clamp(sh.Lf / (Math.PI * sh.W) * .9, .8, 6), hu = sh.hd / sh.Lf, bu = sh.BL / sh.Lf, k = 1 / Math.sqrt(asp);
    const body = penOf(x, gx, g, rnd, 2, 3, 508, 194), mk = (pts, colour, line) => body.poly(pts, colour, line, colour === g.mark ? shine : 0);
    body.clip(() => {
      x.fillStyle = g.base; x.fillRect(0, 0, 512, 200);
      { const pts = [[-.01, -.03]]; for (let i = 0; i <= 14; i++) pts.push([i / 14, .1 + (rnd() - .5) * .05]); pts.push([1.01, -.03]); body.poly(pts, blend(g.base, g.edge, .2), 0); }
      if (g.pattern === 'blotch') for (let i = 0, m = n(10); i < m; i++) { const r = .085 * sc * k * (.6 + rnd() * .7); mk(body.blob(lerp(.04, 1, (i + rnd()) / m), .02 + rnd() * .5, r, r * asp, 11), g.mark); }
      else if (g.pattern === 'stripes') {
        const band = (v0, w, colour) => { const a = [], b = []; for (let i = 0; i <= 12; i++) { const u = i / 12 * 1.02 - .01, d = (rnd() - .5) * .02; a.push([u, v0 - w + d]); b.unshift([u, v0 + w + d]); } mk([...a, ...b], colour, 0); };
        band(-.02, .075 * sc, g.mark); band(.34, .07 * sc, g.mark); band(.2, .018, g.mark2); band(.5, .018, g.mark2);
      } else if (g.pattern === 'marble') { for (let i = 0, m = n(30); i < m; i++) { const r = .05 * sc * k * (.5 + rnd() * .8); mk(body.blob(rnd(), rnd() * .6, r, r * asp, 10), g.mark, 0); } for (let i = 0, m = n(12); i < m; i++) { const r = .02 * sc * k * (.6 + rnd()); body.poly(body.blob(rnd(), rnd() * .58, r, r * asp, 7), i % 3 ? g.base : g.mark2, 0); } }
      else if (g.pattern === 'spots') for (let i = 0, m = n(18); i < m; i++) { const r = .042 * sc * k * (.6 + rnd() * .7); mk(body.blob(lerp(.03, 1, (i + rnd()) / m), .02 + rnd() * .52, r, r * asp, 9), i % 5 === 4 ? g.mark2 : g.mark); }
      else if (g.pattern === 'bands') for (let i = 0, m = n(8); i < m; i++) { const u = lerp(hu * .6, 1, (i + .5) / m), w = .3 / m * Math.min(1.5, sc) * (.8 + rnd() * .4), s = (rnd() - .5) * .02; mk([[u - w, -.03], [u + w, -.03], [u + w + s, .3], [u + w * .6 - s, .66], [u - w * .6 - s, .66], [u - w + s, .3]], g.mark); }
      // The pale fold along each side of the back, the wide mouth, the belly.
      if (sh.kick) body.line([[hu * .7, .3], [bu * .96, .27]], blend(g.base, g.mark2, .6), 4);
      body.line([[0, .64], [hu * .9, .6]], blend(g.edge, '#000000', .2), 3.5);
      if (g.shade > .05) { const pts = [[-.01, 1.04]]; for (let i = 0; i <= 22; i++) { const u = i / 22; pts.push([u, .7 + .03 * Math.sin(u * 19 + g.seed) + (rnd() - .5) * .04]); } pts.push([1.01, 1.04]); x.globalAlpha = Math.min(1, g.shade * 1.2); body.poly(pts, g.under, 0); x.globalAlpha = 1; }
    });
    const limb = penOf(x, gx, g, rnd, 2, 206, 250, 44);
    limb.clip(() => {
      x.fillStyle = g.limb; x.fillRect(0, 202, 256, 54);
      if (g.pattern !== 'plain') for (let i = 0; i < 5; i++) { const u = (i + .5) / 5, w = g.pattern === 'stripes' ? .02 : .05; limb.poly([[u - w, -.05], [u + w, -.05], [u + w * .7, .8], [u - w * .7, .8]], g.pattern === 'stripes' ? g.mark2 : g.mark, g.outline * .5, shine); }
      limb.poly([[-.02, .76], [1.02, .76], [1.02, 1.1], [-.02, 1.1]], blend(g.under, g.limb, .3), 0);
    });
    const frill = penOf(x, gx, g, rnd, 258, 206, 252, 44);
    frill.clip(() => {
      x.fillStyle = g.frill; x.fillRect(256, 202, 256, 54); if (gx && shine) { gx.globalAlpha = shine * .7; gx.fillStyle = g.frill; gx.fillRect(256, 202, 256, 54); gx.globalAlpha = 1; }
      for (let i = 0; i < 21; i++) { const u = (i + .5) / 21; frill.line([[u, -.05], [u + .01, .85]], blend(g.frill, g.edge, .35), 2.2); }
      frill.poly([[-.02, .7], [1.02, .7], [1.02, 1.1], [-.02, 1.1]], blend(g.frill, '#ffffff', .45), 0);
    });
    brushed(x, rnd, 512, 256, 150, true);
    stripPaint(x, gx, FROGSW, { eye: g.eye, dark: '#0c0a0c', white: '#ffffff', under: g.under, frill: g.frill, frillDark: blend(g.frill, g.edge, .45), lamp: g.lamp, sac: blend(g.under, '#ffffff', .6), mark: g.mark, wart: blend(g.base, g.mark2, .55), base: g.base, limb: g.limb, web: blend(g.frill, '#ffffff', .25) }, { lamp: 1, eye: g.glow > .3 ? .6 : 0, frill: shine * .7 });
    return { skin: c, glow: lit };
  }

  function frog(T, genes, opts = {}) {
    const g = { ...frogDefaults(), ...genes }, sh = frogShape(g), { K, kick, BL, hd, tr, TL, W, hT, hB, HW, Lf, rows, at } = sh, B = softBody(T), rs = rng(g.seed * 811 + 3), U = stripUV(FROGSW);
    const skin = skinOf(T, opts, paintFrog(g, sh), g);
    const bodyUV = (u, v) => [(2 + clamp(u, 0, 1) * 508) / 512, 1 - (3 + clamp(v, 0, 1) * 194) / 288], limbUV = (t, v) => [(2 + clamp(t, 0, 1) * 250) / 512, 1 - (206 + clamp(v, 0, 1) * 44) / 288], frillUV = (f, w) => [(258 + clamp(f, 0, 1) * 252) / 512, 1 - (206 + clamp(w, 0, 1) * 44) / 288];
    const chip = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7 + g.seed) * 43758.5453; return v - Math.floor(v); };
    const xAt = t => .5 - t, wide = t => at(t, 1), topAt = t => at(t, 2), botAt = t => at(t, 3);
    B.loft(rows.map((r, i) => ({ x: xAt(r[0]), w: r[1], top: r[2], bot: r[3], e: kick ? .9 : 1, key: i > 0 && i < rows.length - 1 ? i : undefined, chip: .1 })), 8, (s, f) => bodyUV((.5 - s.x) / Lf, aroundV(f)), chip);
    // Eyes: big and on top for the ones that sit at the surface.
    const er = BL * K[11] * Math.pow(g.eyeSize, .8), et = hd * .62, ex = xAt(et), ez = HW * K[12], ey = kick ? topAt(et) * .9 + er * .25 : topAt(et) * .5, backUV = bodyUV(et / Lf, .08);
    for (const sg of [1, -1]) {
      if (kick) B.gem([ex - er * .2, ey - er * .55, ez * sg], [er * 1.5, er * 1.2, er * 1.35], backUV);
      eyeOn(B, [ex, ey, ez * sg], er, vunit([0, K[13], sg * (1.25 - K[13])]), U, kick ? 1 : 0);
    }
    // Hind legs. A kicker's are three bones built straight back from the hip, the last one the webbed foot.
    const limbs = [], hipT = hd + tr * .88, handAt = (root, sg, len, fs) => { const ze = root[2] + len * sg, y = root[1], f = fs * (.7 + g.web * .3); B.blade([[root[0] + .008 * f, y, ze - .004 * sg], [root[0] + .024 * f, y, ze + .02 * f * sg], [root[0] + .006 * f, y, ze + .034 * f * sg], [root[0] - .014 * f, y, ze + .03 * f * sg], [root[0] - .024 * f, y, ze + .014 * f * sg], [root[0] - .008 * f, y, ze - .004 * sg]], [root[0], y, ze + .012 * f * sg], [0, 1, 0], .004, limbUV(.2, .4), U.web, .34, [0, 1, 1, 1, 0, 0]); };
    for (const sg of [1, -1]) {
      if (kick) {
        const L = sh.legLen, root = [xAt(hipT), -hB * .25, wide(hipT) * .72 * sg], id = 10 + limbs.length, r0 = Math.max(W * .38, BL * .065), x1 = root[0] - L * .66, x2 = root[0] - L, y = root[1], z = root[2], fw = L * .125 * (.45 + .55 * g.web), a = r0 * .3;
        B.as(id, () => {
          limbTube(B, root, [-1, 0, 0], L * .66, 4, q => r0 * (q < .5 ? 1 - q * .7 : .62 - (q - .5) * .7), (q, v) => limbUV(q * .7, v), U.under, .9);
          B.blade([[x1 + .012, y, z - a], [x1 + .012, y, z + a], [x1 - L * .2, y, z + fw * .8 * sg + a * sg], [x2 + L * .03, y, z + fw * sg], [x2, y, z + fw * .3 * sg], [x2 + L * .04, y, z - fw * .5 * sg], [x1 - L * .15, y, z - fw * .45 * sg]], [(x1 + x2) / 2, y, z + fw * .15 * sg], [0, 1, 0], r0 * .16, limbUV(.2, .4), U.web, .42, [0, 0, 1, 1, 1, 1, 0]);
        });
        limbs.push({ part: id, root, d: [-1, 0, 0], n: [0, 0, sg], len: L, K: 3, rigid: true, side: sg, kicker: true });
      } else {
        const root = [xAt(hipT), -botAt(hipT) * .4, wide(hipT) * .8 * sg], id = 10 + limbs.length, len = sh.legLen;
        B.as(id, () => { limbTube(B, root, [0, 0, sg], len, 4, q => W * .2 * (1 - q * .45), limbUV, U.under, .9); handAt(root, sg, len, 1.25 * BL / .48); });
        limbs.push({ part: id, root, d: [0, 0, sg], n: [-1, 0, 0], len, K: 2, rigid: true, side: sg, hind: 1, ph: sg > 0 ? Math.PI : 0 });
      }
      const at0 = hd + tr * .1, root = [xAt(at0), -botAt(at0) * .4, wide(at0) * .82 * sg], id = 10 + limbs.length, len = sh.armLen;
      B.as(id, () => { limbTube(B, root, [0, 0, sg], len, 4, q => W * (kick ? .13 : .18) * (1 - q * .45), limbUV, U.under, .9); handAt(root, sg, len, BL / .48); });
      limbs.push({ part: id, root, d: [0, 0, sg], n: [-1, 0, 0], len, K: 2, rigid: true, side: sg, hind: 0, ph: sg > 0 ? 0 : Math.PI });
    }
    // A crest down the back and round the tail.
    if (g.crest > .08) {
      const h = BL * .15 * g.crest, t0 = kick ? BL * .7 : hd * 1.1, m = 14, up = f => { const t = lerp(t0, Lf, f); return [xAt(t), topAt(t) * .9, h * Math.pow(Math.sin(Math.PI * clamp(f * .94 + .03, 0, 1)), .5) * (Math.round(f * m) % 2 ? 1 : .68)]; };
      for (let i = 0; i < m; i++) { const fa = i / m, fb = (i + 1) / m, a = up(fa), b = up(fb); B.quad([a[0], a[1], 0], [b[0], b[1], 0], [b[0] - h * .2, b[1] + b[2], 0], [a[0] - h * .2, a[1] + a[2], 0], frillUV(fa, 0), frillUV(fb, 0), frillUV(fb, 1), frillUV(fa, 1)); }
      if (TL) for (let i = 0; i < 6; i++) { const fa = i / 6, fb = (i + 1) / 6, ta = lerp(BL, Lf, fa), tb = lerp(BL, Lf, fb), ha = h * .7 * Math.sin(Math.PI * (fa * .9 + .05)), hb = h * .7 * Math.sin(Math.PI * (fb * .9 + .05)); B.quad([xAt(ta), -botAt(ta) * .9, 0], [xAt(tb), -botAt(tb) * .9, 0], [xAt(tb), -botAt(tb) * .9 - hb, 0], [xAt(ta), -botAt(ta) * .9 - ha, 0], frillUV(fa, 0), frillUV(fb, 0), frillUV(fb, 1), frillUV(fa, 1)); }
    }
    // Feather gills: three a side behind the head, each a leaf that sways.
    const gx0 = xAt(hd * .96), gz = wide(hd * .96) * .9;
    if (g.gills > .1) B.as(3, () => { for (const sg of [1, -1]) for (let q = 0; q < 3; q++) {
      const d = vunit([-.55 - q * .2, .3 + q * .3, sg * (1 - q * .22)]), s = vunit(vcross(d, [0, 1, 0])), len = BL * .3 * g.gills * (1 - q * .1), wd = len * .22, root = [gx0 - q * BL * .012, topAt(hd) * (.1 + q * .28), gz * (1 - q * .12) * sg];
      const p = (a, b, w) => [root[0] + d[0] * len * a + s[0] * wd * b, root[1] + d[1] * len * a + s[1] * wd * b, root[2] + d[2] * len * a + s[2] * wd * b, q + (sg > 0 ? 0 : 3), w];
      B.blade([p(0, .35, 0), p(.45, 1, .5), p(1, 0, 1), p(.45, -1, .5), p(0, -.35, 0)], p(.4, 0, .4), vunit(vcross(d, s)), len * .03, frillUV(.5, .3), frillUV(.5, .9), .34, [0, 1, 1, 0, 0]);
    } });
    // Warts, throat sacs and a lantern for the ones that carry them.
    if (g.warts > .1) for (let q = 0, m = Math.round(g.warts * 12); q < m; q++) { const t = lerp(hd * .8, BL * .94, rs()), zf = (rs() - .5) * 1.5, r = BL * (.018 + rs() * .016), w = wide(t), yy = topAt(t) * Math.sqrt(Math.max(0, 1 - zf * zf)); B.gem([xAt(t), yy, w * zf], [r, r * .8, r], q % 3 ? U.wart : bodyUV(t / Lf, .7)); }
    const sx = xAt(hd + tr * .08), sy = topAt(hd) * .35, sz = wide(hd + tr * .08) * .82, sr = BL * .1 * g.sac;
    if (g.sac > .1) B.as(4, () => { for (const sg of [1, -1]) { B.gem([sx, sy, sz * sg, sg], [sr, sr * .9, sr], U.sac); B.gem([sx + sr * .3, sy + sr * .5, (sz + sr * .3) * sg, sg], [sr * .3, sr * .25, sr * .3], U.white); } });
    const lx = xAt(hd * .5), ly = topAt(hd * .5);
    if (g.lure > .1) B.as(5, () => { const l = g.lure * BL * .5, e = [lx + l * .5, ly + l * .6, 0]; B.tube([[lx, ly - .004, 0], [lx + l * .1, ly + l * .45, 0], [lx + l * .35, ly + l * .68, 0], e], () => BL * .012, 3, () => U.dark); B.gem([e[0] + l * .08, e[1] - l * .05, 0], [l * .16, l * .17, l * .16], U.lamp); });
    const soft = B.finish(skin.material), { rest, P, part, wa, wb, n } = soft, group = new T.Group(), tab = spineTable(); group.add(soft.mesh);
    const rig = rigOf(soft, limbs), who = rig.who, ease = v => v * v * (3 - 2 * v);
    let beat = (g.seed % 10) / 10, phase = g.seed % 7, curl = 0, tuck = 0, live = 0;
    const MV = strider(kick ? 'frog' : 'newt', g.seed);
    return {
      motion: MV, parts: { body: { ids: [0] }, hindLegs: { ids: limbs.filter(l => l.kicker || l.hind).map(l => l.part) }, frontLegs: { ids: limbs.filter(l => !l.kicker && !l.hind).map(l => l.part) }, gills: { ids: [3] }, throat: { ids: [4] } }, soft: typeof soft === 'undefined' ? null : soft, group, shell: soft.mesh, materials: [skin.material], genes: g, triangles: n / 3,
      update(dt, inp = {}) {
        const { walk = 0, time = 0, turn = 0, hooked = false, buried = 0 } = inp;
        const rush = hooked ? 2.2 : 1;
        const adv = MV.step(dt, inp, rush); phase += kick ? adv * .6 : adv;
        curl += (clamp(turn * .12, -.3, .3) - curl) * (1 - Math.exp(-dt * 4));
        live += ((hooked ? 1 : sstep(.03, .2, walk)) - live) * (1 - Math.exp(-dt * 6));
        tuck += (sstep(.25, .6, walk) - tuck) * (1 - Math.exp(-dt * 5));
        if (kick) beat = (beat + adv / TAU) % 1;
        // The kick: snap straight, glide, fold slowly.
        const cyc = beat < .15 ? 1 - ease(beat / .15) : beat < .55 ? 0 : ease((beat - .55) / .45), late = beat < .2 ? 1 - ease(beat / .2) : beat < .6 ? 0 : ease((beat - .6) / .4);
        const fold = lerp(.6 + .05 * Math.sin(time * .9 + g.seed), cyc, live) * (1 - buried * .2) + buried * .2, foot = lerp(.6, late, live);
        const amp = kick ? (TL ? .06 * MV.amp : 0) : .1 * MV.amp * (hooked ? 1.8 : 1);
        spineWave(tab, phase, amp, kick ? 5 : 7.5 * GAIT.newt.lag, kick ? t => sstep(BL * .8, 1, t) : t => .16 + .84 * Math.pow(t, 1.5), curl * (kick ? .4 : 1));
        for (const l of limbs) {
          if (l.kicker) {
            l.yaw[0] = lerp(.3, 2.05, fold); l.yaw[1] = lerp(.1, -.6, fold); l.yaw[2] = l.yaw[3] = lerp(-.05, 1.9, foot);
            l.pitch[0] = l.pitch[1] = l.pitch[2] = l.pitch[3] = 0;
          } else if (kick) {
            const out = lerp(.5, live ? Math.min(1, fold * 1.3) : .5, live);
            l.yaw[0] = lerp(1.3, .2, out); l.yaw[1] = l.yaw[2] = lerp(1.5, .9, out); l.pitch[0] = l.up * -.1; l.pitch[1] = l.pitch[2] = l.up * -.3 * out;
          } else {
            const s = Math.sin(phase * .5 + l.ph), pad = (1 - tuck) * (.4 + walk * 1.6) + (hooked ? .5 : 0), fl = hooked ? Math.sin(time * 13 + l.ph) * .4 : 0, low = (1 - tuck) * (1 - buried * .6);
            l.yaw[0] = lerp(l.hind ? .45 : .15, 1.3, tuck) + pad * s * .5 + fl; l.yaw[1] = l.yaw[2] = lerp(l.hind ? 1 : .7, 1.5, tuck) + pad * .5 * Math.sin(phase * .5 + l.ph - .9) + fl;
            l.pitch[0] = l.up * (-.1 * low - .04); l.pitch[1] = l.pitch[2] = l.up * (-.4 * low - .04);
          }
          rig.pose(l);
        }
        rig.apply();
        group.position.x = kick ? MV.surge(beat, GAIT.frog.surge * live, .15) : 0;
        const puff = .78 + .22 * Math.sin(time * 2.3 + g.seed), wag = .25 * Math.sin(time * 1.9 + g.seed), flat = 1 - buried * .3, stiff = kick ? 0 : 1;
        for (let v = 0, i = 0; v < n; v++, i += 3) {
          let px, py, pz, bend = 1;
          if (who[v] >= 0) { px = P[i]; py = P[i + 1]; pz = P[i + 2]; bend = stiff; }
          else {
            px = rest[i]; py = rest[i + 1]; pz = rest[i + 2]; const kind = part[v];
            if (kind === 3) { const q = wa[v], w = wb[v], s = Math.sin(time * 2.4 + q * 1.3) * w; px -= w * BL * .04 * walk; py += s * BL * .035; pz += Math.cos(time * 1.7 + q) * w * BL * .03 * (q < 3 ? 1 : -1); }
            else if (kind === 4) { const sg = wa[v]; px = sx + (px - sx) * puff; py = sy + (py - sy) * puff; pz = sz * sg + (pz - sz * sg) * puff; }
            else if (kind === 5) { pz += (py - ly) * wag; }
          }
          py *= flat;
          if (bend) { const tt = clamp(.5 - px, 0, 1) * 32, i0 = Math.min(31, tt | 0), f = tt - i0, Z = tab.Z[i0] + (tab.Z[i0 + 1] - tab.Z[i0]) * f, S = tab.S[i0] + (tab.S[i0 + 1] - tab.S[i0]) * f; P[i] = px - pz * S; P[i + 1] = py; P[i + 2] = Z + pz * Math.sqrt(1 - S * S); }
          else { P[i] = px; P[i + 1] = py; P[i + 2] = pz; }
        }
        soft.cut();
      },
      dispose() { soft.geo.dispose(); for (const m of skin.made) m.dispose(); skin.material.dispose(); },
    };
  }
  function randomFrog(seed) {
    const r = rng(seed * 2654435761 >>> 0), g = frogDefaults();
    g.seed = seed;
    for (const [key, , lo, hi] of FROG.numbers) g[key] = lerp(lo, hi, r());
    g.form = pickOf(r, FROG.choices.form); g.pattern = pickOf(r, FROG.choices.pattern);
    const kick = g.form === 'frog' || g.form === 'toad';
    Object.assign(g, { girth: .85 + r() * .45, tailLen: kick ? 0 : .8 + r() * .5, crest: kick ? 0 : r() < .6 ? .4 + r() * 1 : 0, gills: g.form === 'axolotl' ? .8 + r() * .7 : 0, warts: g.form === 'toad' ? .5 + r() * .9 : 0, sac: kick && r() < .2 ? .6 + r() * .6 : 0, lure: 0, glow: 0,
      legs: .8 + r() * .5, arms: .8 + r() * .5, eyeSize: (kick ? 1 : .8) + r() * .8, gloss: .5 + r() * .4, outline: r() * .6, shade: .5 + r() * .5 });
    const h = r(), far = h + .3 + r() * .4, scheme = Math.floor(r() * 3);
    if (scheme === 0) Object.assign(g, { base: hex(h, .75, .5), mark: hex(h + .05, .5, .08), mark2: hex(far, .8, .7), edge: hex(h, .6, .06), under: hex(h + .03, .6, .88), limb: hex(far, .7, .45), frill: hex(far, .8, .6) });
    else if (scheme === 1) Object.assign(g, { base: hex(.22 + r() * .14, .5, .42), mark: hex(.1, .4, .14), mark2: hex(.14, .6, .78), edge: hex(.2, .5, .08), under: hex(.14, .5, .9), limb: hex(.24 + r() * .1, .5, .46), frill: hex(h, .7, .6) });
    else Object.assign(g, { base: hex(h, .2, .12), mark: hex(far, .9, .56), mark2: hex(far + .08, .9, .6), edge: hex(h, .3, .04), under: hex(far, .8, .5), limb: hex(h, .2, .12), frill: hex(far, .9, .56) });
    g.eye = pickOf(r, ['#f2b530', '#e2261c', '#16161c', '#e8d27a', '#d8f0c0']); g.lamp = hex(.1 + r() * .4, .9, .7);
    return g;
  }
  function frogFor(id, palette, q = {}) {
    const g = randomFrog(hashOf(id) % 100000), r = rng(hashOf(id) ^ 55), newt = q.plan === 'newt';
    Object.assign(g, newt ? { form: r() < .35 ? 'axolotl' : 'newt', tailLen: .85 + r() * .4, crest: r() < .7 ? .5 + r() * .8 : 0, warts: 0, sac: 0 } : { form: /toad/.test(id) ? 'toad' : 'frog', tailLen: 0, crest: 0, gills: 0, warts: /toad/.test(id) ? .8 : 0 });
    g.gills = g.form === 'axolotl' ? .9 + r() * .5 : 0; g.lure = 0;
    if (q.mark && FROG.choices.pattern.includes(q.mark)) g.pattern = q.mark;
    if (q.genes) Object.assign(g, q.genes);
    if (palette && palette.length >= 4) {
      const P = pushed(palette), vivid = Math.abs(lumOf(palette[3]) - lumOf(P.base)) > .22 ? palette[3] : P.accent;
      Object.assign(g, { base: P.base, mark: apart(P.base, lumOf(P.dark) < lumOf(P.base) - .15 ? P.dark : vivid, .28), mark2: apart(P.base, vivid, .2), edge: blend(P.dark, '#000000', .3), under: blend(P.light, '#ffffff', .4), limb: blend(P.base, P.dark, .2), frill: vivid, lamp: blend(vivid, '#ffffff', .3) });
    }
    if (q.eye) g.eye = q.eye;
    if (q.lamp) g.lamp = q.lamp;
    if (q.lure) g.lure = Math.max(g.lure, 1);
    if (q.glowspots || q.lure) g.glow = Math.max(g.glow, .4);
    if (q.genes) Object.assign(g, q.genes);
    return g;
  }
  kinds.frog = { name: 'Frog and newt', spec: FROG, defaults: frogDefaults, presets: frogPresets, build: frog, random: randomFrog, view: .9 };

  // =====================================================================================================================
  // Shrimp: shrimp, lobster, mantis shrimp and isopod forms. A head shield, an abdomen of overlapping segments that curls
  // under and snaps (the tail flick), a tail fan, swimmerets that beat in a wave from the back forward, long feelers that
  // trail, stalked eyes, and claws or clubs by form.
  // =====================================================================================================================
  const SHRIMP = {
    numbers: [
      ['girth', 'Girth', .7, 1.5, 1], ['carapace', 'Head shield', .7, 1.4, 1], ['abdomen', 'Abdomen', .7, 1.4, 1], ['curl', 'Curl', 0, 1.2, .5], ['rostrum', 'Beak', 0, 1.6, .8], ['fan', 'Tail fan', .4, 1.8, 1],
      ['claws', 'Claws', 0, 2, .5], ['lopsided', 'One big claw', 0, 1, 0], ['antennae', 'Feelers', .3, 2, 1], ['legs', 'Legs', .5, 1.6, 1], ['feet', 'Swimmerets', .4, 1.6, 1], ['flaps', 'Head paddles', 0, 1.6, 0],
      ['eyeSize', 'Eye size', .6, 2, 1.1], ['stalk', 'Eye stalks', .3, 2, 1], ['spines', 'Spines', 0, 1.5, 0],
      ['scale', 'Mark size', .5, 2, 1], ['density', 'Mark count', .3, 1.8, 1], ['outline', 'Outline', 0, 1, .3], ['shade', 'Pale belly', 0, 1, .5], ['gloss', 'Gloss', 0, 1, .7], ['glow', 'Glow', 0, 1, 0]],
    choices: { pattern: ['bands', 'stripes', 'spots', 'blotch', 'plain'], form: ['shrimp', 'lobster', 'mantis', 'isopod'] },
    labels: { pattern: 'Shell marks', form: 'Form' },
    colours: [['base', 'Shell'], ['mark', 'Marks'], ['mark2', 'Second marks'], ['edge', 'Seams'], ['under', 'Belly'], ['claw', 'Claws'], ['limb', 'Legs and feelers'], ['tail', 'Tail fan'], ['eye', 'Eyes']],
  };
  const shrimpDefaults = () => {
    const g = { kind: 'shrimp', seed: 1, pattern: 'bands', form: 'shrimp', base: '#f4ece2', mark: '#d8372a', mark2: '#f6b8a8', edge: '#8a1c16', under: '#fbf4ea', claw: '#f4ece2', limb: '#fbf6ee', tail: '#e2473a', eye: '#17141a' };
    for (const [k, , , , d] of SHRIMP.numbers) g[k] = d;
    return g;
  };
  const shrimpOf = (seed, o) => ({ ...shrimpDefaults(), seed, ...o });
  const shrimpPresets = {
    'Banded coral shrimp': shrimpOf(3, { pattern: 'bands', claws: 1.2, antennae: 1.9, rostrum: .6, legs: 1.3, base: '#f6eee6', mark: '#d6352a', mark2: '#f6b8a8', edge: '#8a1c16', under: '#fbf5ec', claw: '#d6352a', limb: '#fdfaf4', tail: '#e2473a' }),
    'Skunk cleaner shrimp': shrimpOf(5, { pattern: 'stripes', claws: .3, antennae: 2, rostrum: 1, curl: .7, base: '#f2b63c', mark: '#d8281e', mark2: '#fdf6e6', edge: '#7a1410', under: '#f8d88a', claw: '#f2b63c', limb: '#fdf6e6', tail: '#d8281e' }),
    'Harlequin shrimp': shrimpOf(7, { pattern: 'blotch', claws: 1.6, flaps: 1.2, antennae: .6, rostrum: .3, girth: 1.2, curl: .8, fan: 1.3, scale: 1.3, outline: .7, base: '#fbf3ea', mark: '#e06a9a', mark2: '#5a8ae0', edge: '#3a4aa8', under: '#fdf8f0', claw: '#f6dfe6', limb: '#e8a8c4', tail: '#e06a9a', eye: '#3a2a5a' }),
    'Northern krill': shrimpOf(11, { pattern: 'spots', girth: .8, claws: 0, antennae: 1.1, rostrum: .5, feet: 1.5, legs: 1.2, eyeSize: 1.7, curl: .3, glow: .4, density: .7, base: '#f6c6b8', mark: '#e2543c', mark2: '#fdeee6', edge: '#b8402c', under: '#fbe2d8', claw: '#f6c6b8', limb: '#f8d4c8', tail: '#f09a84', eye: '#141018' }),
    'European lobster': shrimpOf(13, { form: 'lobster', pattern: 'spots', claws: 1.5, lopsided: .5, antennae: 1.5, rostrum: .7, girth: 1.15, fan: 1.2, curl: .2, base: '#24365c', mark: '#f0d8a0', mark2: '#3c5a94', edge: '#101a30', under: '#e8d6b0', claw: '#2c4270', limb: '#c8562a', tail: '#2c4270', eye: '#0c0c10' }),
    'Spiny lobster': shrimpOf(17, { form: 'lobster', pattern: 'bands', claws: 0, spines: 1.3, antennae: 2, rostrum: .2, girth: 1.1, fan: 1.3, legs: 1.4, curl: .25, base: '#c8763a', mark: '#5a2a1a', mark2: '#f6e2a8', edge: '#3a180c', under: '#f2d8a8', claw: '#c8763a', limb: '#f0c070', tail: '#8a3e22', eye: '#141018' }),
    'Peacock mantis shrimp': shrimpOf(19, { form: 'mantis', pattern: 'blotch', claws: 1.2, flaps: 1.3, antennae: .7, eyeSize: 1.7, stalk: 1.5, fan: 1.2, curl: .15, scale: .6, density: 1.3, base: '#2f9e6a', mark: '#f4f0e0', mark2: '#1a4a3a', edge: '#12402e', under: '#bfe6c8', claw: '#e2382a', limb: '#e2562a', tail: '#2a66d8', eye: '#b06ae0' }),
    'Zebra mantis shrimp': shrimpOf(23, { form: 'mantis', pattern: 'bands', claws: 1, flaps: 1, antennae: .6, eyeSize: 1.5, stalk: 1.3, abdomen: 1.3, curl: .1, base: '#f2e6c4', mark: '#5a3a22', mark2: '#c8a878', edge: '#3a2412', under: '#fbf4e0', claw: '#f0d8a0', limb: '#e8c890', tail: '#8a5a34', eye: '#3ad0b0' }),
    'Giant isopod': shrimpOf(29, { form: 'isopod', pattern: 'plain', claws: 0, antennae: .8, rostrum: 0, girth: 1.1, eyeSize: 1.4, curl: .1, legs: 1, base: '#c9b6c4', mark: '#8a7684', mark2: '#f0e6ee', edge: '#5a4a58', under: '#efe6ea', claw: '#c9b6c4', limb: '#e6dae2', tail: '#b8a2b2', eye: '#2a2430' }),
  };
  const SHRIMPSW = ['eye', 'dark', 'white', 'under', 'claw', 'clawTip', 'limb', 'tail', 'tailTip', 'base', 'mark', 'seam'];
  // w, top, bot (half width, height, depth of the shell), head shield, abdomen, fan lengths, segments
  const SHRIMPFORM = { shrimp: [.058, .07, .052, .36, .48, .14, 6], lobster: [.086, .066, .052, .42, .42, .14, 6], mantis: [.076, .044, .036, .27, .55, .13, 7], isopod: [.2, .07, .04, .2, .7, .1, 9] };
  function paintShrimp(g, sh) {
    const c = sheet(512, 288); if (!c) return null;
    const lit = g.glow > .05 ? sheet(512, 288) : null, x = c.getContext('2d'), gx = lit && lit.getContext('2d'), rnd = rng(g.seed * 2857 + 19), sc = g.scale, n = v => Math.max(1, Math.round(v * g.density));
    if (gx) { gx.fillStyle = '#000000'; gx.fillRect(0, 0, 512, 288); }
    const shine = g.glow > .05 ? .3 + g.glow * .6 : 0, { tC, seg, nSeg } = sh, seam = blend(g.edge, g.base, .25);
    const body = penOf(x, gx, g, rnd, 2, 3, 508, 194), mk = (pts, colour, line) => body.poly(pts, colour, line, colour === g.mark ? shine : 0);
    body.clip(() => {
      x.fillStyle = g.base; x.fillRect(0, 0, 512, 200);
      if (g.pattern === 'bands') { for (let i = 0; i < nSeg; i += 2) { const u = tC + i * seg; mk([[u + seg * .08, -.03], [u + seg * .92, -.03], [u + seg * .92, .8], [u + seg * .08, .8]], g.mark, 0); } for (let i = 0, m = n(2); i < m; i++) { const u = tC * (i + .55) / (m + .3), w = tC / m * .22; mk([[u - w, -.03], [u + w, -.03], [u + w * 1.2, .8], [u - w * .8, .8]], g.mark, 0); } }
      else if (g.pattern === 'stripes') { for (const [v, w, colour] of [[-.02, .075 * sc, g.mark2], [.2, .07 * sc, g.mark], [.46, .05 * sc, g.mark]]) { const a = [], b = []; for (let i = 0; i <= 12; i++) { const u = i / 12 * 1.02 - .01, d = (rnd() - .5) * .016; a.push([u, v - w + d]); b.unshift([u, v + w + d]); } mk([...a, ...b], colour, 0); } }
      else if (g.pattern === 'spots') for (let i = 0, m = n(34); i < m; i++) { const r = .014 * sc * (.6 + rnd() * .8); mk(body.blob(rnd(), rnd() * .62, r, r * 3, 7), i % 4 === 3 ? g.mark2 : g.mark, 0); }
      else if (g.pattern === 'blotch') for (let i = 0, m = n(13); i < m; i++) { const r = .034 * sc * (.7 + rnd() * .5), u = (i + rnd()) / m, v = rnd() * .56; mk(body.blob(u, v, r, r * 3, 9), g.mark); body.poly(body.blob(u, v, r * .5, r * 1.5, 7), g.mark2, 0); }
      // The seams: where each segment laps over the next, and the groove across the head shield.
      for (let i = 0; i <= nSeg; i++) { const u = tC + i * seg; body.line([[u, -.03], [u - .004, .8]], seam, 3.2); body.line([[u - .012, -.03], [u - .016, .7]], blend(g.base, '#ffffff', .45), 2); }
      body.line([[tC * .55, -.03], [tC * .45, .5]], seam, 2.4);
      if (g.shade > .05) { x.globalAlpha = Math.min(1, g.shade * 1.2); body.poly([[-.01, .74], [1.01, .74], [1.01, 1.04], [-.01, 1.04]], g.under, 0); x.globalAlpha = 1; }
    });
    const fan = penOf(x, gx, g, rnd, 2, 206, 250, 44);
    fan.clip(() => {
      x.fillStyle = g.tail; x.fillRect(0, 202, 256, 54);
      for (let i = 0; i < 17; i++) { const u = (i + .5) / 17; fan.line([[u, -.05], [u + .01, .8]], blend(g.tail, g.edge, .4), 2.2); }
      fan.poly([[-.02, .66], [1.02, .66], [1.02, 1.1], [-.02, 1.1]], blend(g.mark2, '#ffffff', .3), 0, shine);
      fan.line([[-.02, .66], [1.02, .66]], g.edge, 2.5);
    });
    const feel = penOf(x, gx, g, rnd, 258, 206, 252, 44);
    feel.clip(() => {
      x.fillStyle = g.limb; x.fillRect(256, 202, 256, 54);
      if (g.pattern === 'bands' || g.pattern === 'blotch') for (let i = 0; i < 7; i++) { const u = (i + .5) / 7; feel.poly([[u - .035, -.05], [u + .035, -.05], [u + .035, 1.1], [u - .035, 1.1]], g.mark, 0); }
    });
    brushed(x, rnd, 512, 256, 150, true);
    stripPaint(x, gx, SHRIMPSW, { eye: g.eye, dark: '#0c0a0c', white: '#ffffff', under: g.under, claw: g.claw, clawTip: apart(g.claw, g.edge, .3), limb: g.limb, tail: g.tail, tailTip: blend(g.mark2, '#ffffff', .3), base: g.base, mark: g.mark, seam }, { eye: g.glow > .3 ? .6 : 0, tailTip: shine });
    return { skin: c, glow: lit };
  }

  function shrimp(T, genes, opts = {}) {
    const g = { ...shrimpDefaults(), ...genes }, F = SHRIMPFORM[g.form] || SHRIMPFORM.shrimp, iso = g.form === 'isopod', lob = g.form === 'lobster', man = g.form === 'mantis', B = softBody(T), rs = rng(g.seed * 487 + 5), U = stripUV(SHRIMPSW);
    const raw = [F[3] * g.carapace, F[4] * g.abdomen, F[5] * g.fan], S = .95 / (raw[0] + raw[1] + raw[2]), L = (raw[0] + raw[1]) * S, FL = raw[2] * S, tC = raw[0] / (raw[0] + raw[1]), nSeg = F[6], seg = (1 - tC) / nSeg;
    const W = F[0] * g.girth * (iso ? S : 1), H = F[1] * Math.pow(g.girth, .7), D = F[2] * Math.pow(g.girth, .7), xF = .45, xAt = t => xF - t * L, sh = { tC, seg, nSeg };
    const skin = skinOf(T, opts, paintShrimp(g, sh), g);
    const bodyUV = (u, v) => [(2 + clamp(u, 0, 1) * 508) / 512, 1 - (3 + clamp(v, 0, 1) * 194) / 288], fanUV = (f, w) => [(2 + clamp(f, 0, 1) * 250) / 512, 1 - (206 + clamp(w, 0, 1) * 44) / 288], feelUV = (t, v) => [(258 + clamp(t, 0, 1) * 252) / 512, 1 - (206 + clamp(v, 0, 1) * 44) / 288];
    const chip = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7 + g.seed) * 43758.5453; return v - Math.floor(v); };
    // How wide the shell is along the abdomen (q runs 0..1 down it).
    const girthAt = q => iso ? Math.pow(Math.sin(Math.PI * (.2 + .72 * q)), .6) : lerp(.94, man ? .8 : .46, Math.pow(q, 1.3));
    const st = [{ x: xAt(0) + .004, w: W * (iso ? .3 : .3), top: H * .3, bot: D * .3 }, { x: xAt(tC * .08), w: W * (iso ? .5 : .62), top: H * .66, bot: D * .6 }, { x: xAt(tC * .4), w: W * (iso ? girthAt(0) * .9 : .95), top: H * .96, bot: D * .95, key: 1, chip: .08 }, { x: xAt(tC * .8), w: W * (iso ? girthAt(0) : 1), top: H, bot: D, key: 2, chip: .08 }, { x: xAt(tC), w: W * girthAt(0) * 1.02, top: H * 1.02, bot: D * .9 }];
    // Each segment is a short sleeve, a little wider at its back edge, lapped over the next.
    for (let i = 0; i < nSeg; i++) { const a = girthAt(i / nSeg), b = girthAt((i + .9) / nSeg), ha = lerp(1, iso ? .7 : .62, i / nSeg), t0 = tC + i * seg; st.push({ x: xAt(t0 + seg * .04), w: W * a * .93, top: H * ha * .9, bot: D * ha * .8 }, { x: xAt(t0 + seg * .98), w: W * b * 1.04, top: H * ha * 1.02, bot: D * ha * .78 }); }
    st.push({ x: xAt(1) - .004, w: W * girthAt(1) * .5, top: H * .25, bot: D * .2 });
    B.loft(st, 6, (s, f) => bodyUV((xF - s.x) / L, aroundV(f)), chip);
    // The tail fan: the telson and two blades a side.
    const xe = xAt(1), we = W * girthAt(1) * .7, fanTone = fanUV(.5, .3), fanTip = fanUV(.5, .9);
    if (iso) B.blade([[xe + .01, 0, we * 1.3], [xe - FL * .6, 0, we * 1.1], [xe - FL, 0, 0], [xe - FL * .6, 0, -we * 1.1], [xe + .01, 0, -we * 1.3]], [xe - FL * .3, .012, 0], [0, 1, 0], .008, bodyUV(.97, .1), fanTip, .25);
    else {
      B.blade([[xe + .01, 0, we * .6], [xe - FL * .75, 0, we * .4], [xe - FL, 0, 0], [xe - FL * .75, 0, -we * .4], [xe + .01, 0, -we * .6]], [xe - FL * .4, .008, 0], [0, 1, 0], .006, bodyUV(.98, .1), fanTip, .28, [0, 1, 1, 0, 0]);
      for (const sg of [1, -1]) for (const [an, ln] of [[.42, .98], [.95, .82]]) { const d = [-Math.cos(an), 0, Math.sin(an) * sg], s = [d[2], 0, -d[0]], l = FL * ln, wd = FL * .27, o = [xe + .004, 0, we * .7 * sg], p = (a, b) => [o[0] + d[0] * l * a + s[0] * wd * b, 0, o[2] + d[2] * l * a + s[2] * wd * b]; B.blade([p(0, .4), p(.5, 1), p(.9, .8), p(1.02, 0), p(.9, -.8), p(.5, -1), p(0, -.4)], p(.5, 0), [0, 1, 0], .005, fanTone, fanTip, .3, [0, 1, 1, 1, 1, 0, 0]); }
    }
    // Stalked eyes, the beak between them.
    const er = .017 * g.eyeSize * (man ? 1.25 : 1) * (iso ? .9 : 1), ex = xAt(tC * .06), sl = .03 * g.stalk * (iso ? .2 : 1);
    for (const sg of [1, -1]) { const base = [ex, H * .45, W * (iso ? .34 : .5) * sg], end = [ex + sl * .6, H * .5 + sl * .7, (W * (iso ? .36 : .5) + sl * .8) * sg]; if (!iso) B.spike(base, end, er * .55, U.limb, 3); eyeOn(B, end, er, vunit([.2, .8, sg * .5]), U, man ? 1 : 0); }
    if (g.rostrum > .1 && !iso) { const r = .1 * g.rostrum * (man ? .4 : 1), y = H * .72; B.blade([[xF - .03, y + H * .1, 0], [xF + r * .5, y + H * .28, 0], [xF + r, y + H * .1, 0], [xF + r * .45, y - H * .08, 0], [xF - .02, y - H * .2, 0]], [xF + r * .2, y, 0], [0, 0, 1], .004, bodyUV(.02, .05), U.seam, .25, [0, 1, 1, 0, 0]); }
    // Head paddles (a mantis shrimp's antennal scales), spines, walking legs.
    if (g.flaps > .1) for (const sg of [1, -1]) { const l = .085 * g.flaps, o = [xF - .02, H * .15, W * .7 * sg], d = [.75, 0, .66 * sg], s = [d[2], 0, -d[0]], p = (a, b) => [o[0] + d[0] * l * a + s[0] * l * .34 * b, o[1], o[2] + d[2] * l * a + s[2] * l * .34 * b]; B.blade([p(0, .4), p(.5, 1), p(.95, .6), p(.95, -.6), p(.5, -1), p(0, -.4)], p(.5, 0), [0, 1, 0], .005, fanTone, fanTip, .3); }
    if (g.spines > .15) for (let k = 0, m = Math.round(4 + g.spines * 6); k < m; k++) { const t = tC * (.12 + .8 * rs()), zf = (rs() - .5) * 1.5, y = H * Math.sqrt(Math.max(0, 1 - zf * zf)) * .95, hh = .02 * g.spines; B.spike([xAt(t) - .008, y - .003, W * zf], [xAt(t) + .012, y + hh, W * zf * 1.15], .007, U.seam, 3); }
    const legRoot = []; { const m = iso ? 7 : 4; for (const sg of [1, -1]) for (let k = 0; k < m; k++) { const t = iso ? tC + (k + .5) * seg : tC * (.3 + .2 * k), ww = iso ? W * girthAt(k / nSeg) : W, root = [xAt(t), -D * .6, ww * (iso ? .8 : .55) * sg], ll = g.legs * (iso ? .13 : .06), knee = [root[0] + (iso ? .02 : .006), root[1] - ll * (iso ? -.1 : .25), root[2] + ll * (iso ? .9 : 1) * sg], foot = [knee[0] - ll * .4, knee[1] - ll * .9, knee[2] + ll * .3 * sg]; B.as(40 + legRoot.length, () => { B.spike(root, knee, iso ? .014 : .0065, U.limb, 3); B.spike(knee, foot, iso ? .011 : .0055, U.limb, 3); }); legRoot.push([root[0], root[2], sg, k]); } }
    // Swimmerets: a paddle a side under each segment, hinged at the root (part 20 and up).
    const hinge = [];
    if (!iso) for (let i = 0; i < 5; i++) { const t = tC + (i + .5) * seg, hx = xAt(t), hy = -D * lerp(1, .62, i / nSeg) * .7, wz = W * girthAt(i / nSeg) * .55, f = g.feet; hinge.push([hx, hy]); B.as(20 + i, () => { for (const sg of [1, -1]) B.blade([[hx + .012, hy, wz * sg], [hx - .012 * f, hy - .05 * f, (wz + .034 * f) * sg], [hx - .03 * f, hy - .03 * f, (wz + .02 * f) * sg], [hx - .012, hy, wz * sg]], [hx - .008, hy - .02 * f, (wz + .012 * f) * sg], [0, .5, sg], .003, U.limb, U.tailTip, .3); }); }
    // Feelers: two long whips (limbs 0 and 1) and two short ones.
    const limbs = [];
    for (const sg of [1, -1]) {
      const root = [xF - .012, H * .2, W * .45 * sg], id = 10 + limbs.length, len = (iso ? .34 : man ? .2 : .42) * g.antennae, r0 = (lob ? .012 : .0075) * (1 + g.spines * .5);
      B.as(id, () => limbTube(B, root, [1, 0, 0], len, 5, q => r0 * (1 - q * .8), feelUV, U.limb, 1));
      limbs.push({ part: id, root, d: [1, 0, 0], n: [0, 0, sg], len, K: 5, side: sg, ph: rs() * TAU, whip: true });
      if (!iso) B.spike([xF - .005, H * .35, W * .2 * sg], [xF + .07 + .03 * g.antennae, H * .6, W * .5 * sg], .0045, U.limb, 3);
    }
    // Claws: an arm, a palm and two fingers; a mantis shrimp carries folded clubs instead. Each turns at the shoulder.
    if (g.claws > .1 && !iso) for (const sg of [1, -1]) {
      const q = g.claws * (1 + g.lopsided * (sg > 0 ? .7 : -.35)) * (lob ? 1 : man ? .9 : .62), root = [xAt(tC * .2), -D * .3, W * .7 * sg], id = 10 + limbs.length, arm = .09 * Math.sqrt(q), pl = .075 * q, pw = .03 * q, y = root[1], z = root[2], x1 = root[0] + arm;
      B.as(id, () => {
        limbTube(B, root, [1, 0, 0], arm, 2, () => .011 * Math.sqrt(q), () => U.claw, U.under, 1);
        if (man) { B.gem([x1 + pl * .3, y, z], [pl * .6, pw * .8, pw * .9], U.claw); B.spike([x1 + pl * .7, y, z], [x1 - pl * .2, y + pw * .4, z + pw * 1.1 * sg], pw * .5, U.clawTip, 3); }
        else { B.gem([x1 + pl * .4, y, z], [pl * .55, pw * .6, pw], U.claw); B.spike([x1 + pl * .6, y, z + pw * .45 * sg], [x1 + pl * 1.75, y, z + pw * .1 * sg], pw * .5, U.clawTip, 4); B.spike([x1 + pl * .6, y, z - pw * .5 * sg], [x1 + pl * 1.65, y, z - pw * .12 * sg], pw * .36, U.clawTip, 3); }
      });
      limbs.push({ part: id, root, d: [1, 0, 0], n: [0, 0, sg], len: arm + pl * 2, K: 1, rigid: true, side: sg, ph: sg, whip: false });
    }
    const soft = B.finish(skin.material), { rest, P, part, n } = soft, group = new T.Group(), N = 32, CX = new Float32Array(N + 1), CY = new Float32Array(N + 1), SN = new Float32Array(N + 1), CS = new Float32Array(N + 1); group.add(soft.mesh);
    const rig = rigOf(soft, limbs), who = rig.who, tJ = xF - xAt(tC) + .05;
    let phase = g.seed % 7, flick = 0, bend = 0, cool = 0;
    const MV = strider('shrimp', g.seed);
    return {
      motion: MV, parts: { body: { ids: [0] }, swimmerets: { ids: hinge.map((h, i) => 20 + i) }, legs: { ids: legRoot.map((r, i) => 40 + i) }, feelers: { ids: limbs.filter(l => l.whip).map(l => l.part) }, claws: { ids: limbs.filter(l => !l.whip).map(l => l.part) } }, soft: typeof soft === 'undefined' ? null : soft, group, shell: soft.mesh, materials: [skin.material], genes: g, triangles: n / 3,
      update(dt, inp = {}) {
        const { walk = 0, time = 0, turn = 0, hooked = false, buried = 0 } = inp;
        phase += MV.step(dt, inp, hooked ? 1.6 : 1) + (iso ? dt * 1.5 : 0);   // (an isopod never quite stops creeping)
        bend += (clamp(turn * .1, -.4, .4) - bend) * (1 - Math.exp(-dt * 4));
        // The tail flick: the abdomen snaps under and opens again. Often when it is hooked or bolting, seldom otherwise.
        cool -= dt; if (cool <= 0) { flick = 1; cool = hooked ? .28 : walk > .7 ? .5 : 3 + ((g.seed + Math.floor(time)) % 5); }
        flick = Math.max(0, flick - dt * (hooked ? 6 : 4.5));
        const snap = Math.sin(Math.min(1, flick * 1.25) * Math.PI) * (hooked || walk > .7 ? 1 : iso ? 0 : .35), curve = (g.curl * (iso ? .25 : lob || man ? .6 : 1.25) + snap * (iso ? .3 : 1.5) + .08 * Math.sin(phase * .5)) * (1 - buried * .6);
        // The body from the head shield back hangs on an arc; the tip of the tail can come right under.
        for (let i = 0, cx = .5, cy = 0; i <= N; i++) {
          const t = i / N, s = Math.max(0, t - tJ) / (1 - tJ), th = curve * s, step = i ? t - Math.max(tJ, (i - 1) / N) : 0;
          if (t <= tJ) cx = .5 - t; else { const mid = curve * Math.max(0, s - .5 * step / (1 - tJ)); cx -= Math.cos(mid) * step; cy -= Math.sin(mid) * step; }
          CX[i] = cx; CY[i] = cy; SN[i] = Math.sin(th); CS[i] = Math.cos(th);
        }
        for (const l of limbs) {
          if (l.whip) for (let k = 0; k <= l.K; k++) { const t = k / l.K; l.yaw[k] = lerp(.5 + .7 * t, .9 + 2 * t, Math.min(1, walk * 1.3)) + .42 * t * Math.sin(phase * .4 - t * 3 + l.ph) + .25 * Math.sin(time * .9 + l.ph) + l.side * bend * t + (hooked ? .5 * t * Math.sin(time * 15 + l.ph) : 0); l.pitch[k] = l.up * (.25 - .3 * t) * -1; }
          else { const open = (man ? .25 : .32) + .1 * Math.sin(time * .8 + l.ph) + (hooked ? .5 + .3 * Math.sin(time * 12 + l.ph) : 0) - Math.min(.25, walk * .3); l.yaw[0] = l.yaw[1] = open; l.pitch[0] = l.pitch[1] = l.up * .12; }
          rig.pose(l);
        }
        rig.apply();
        const legA = (.42 + .3 * MV.go) * (1 - buried), beatA = .85 * MV.amp * (hooked ? 1.3 : 1), flat = 1 - buried * .3;
        for (let k = 0; k < hinge.length; k++) { const a = -.25 + beatA * Math.sin(phase - k * 1.05 * GAIT.shrimp.lag); hinge[k][2] = Math.cos(a); hinge[k][3] = Math.sin(a); }
        for (let v = 0, i = 0; v < n; v++, i += 3) {
          let px, py, pz;
          if (who[v] >= 0) { px = P[i]; py = P[i + 1]; pz = P[i + 2]; }
          else {
            px = rest[i]; py = rest[i + 1]; pz = rest[i + 2]; const kind = part[v];
            if (kind >= 40) { const r = legRoot[kind - 40], beat = iso ? phase * 1.25 - r[3] * .95 + (r[2] > 0 ? 0 : Math.PI * .7) : phase * .5 + r[3] * 1.4 + (r[2] > 0 ? 0 : Math.PI), a = legA * (iso ? 1.25 : 1) * Math.sin(beat), ca = Math.cos(a), sa = Math.sin(a), dx = px - r[0], dz = pz - r[1]; px = r[0] + dx * ca - dz * sa * r[2]; pz = r[1] + dx * sa * r[2] + dz * ca; if (iso) py += Math.max(0, Math.cos(beat)) * Math.abs(dz) * .55; }   // a wave of feet, each picked up as it comes forward
            else if (kind >= 20) { const h = hinge[kind - 20], ca = h[2], sa = h[3], dx = px - h[0], dy = py - h[1]; px = h[0] + dx * ca - dy * sa; py = h[1] + dx * sa + dy * ca; }
          }
          const over = Math.max(0, -.5 - px), tt = clamp(.5 - px, 0, 1) * 32, i0 = Math.min(31, tt | 0), f = tt - i0, sn = SN[i0] + (SN[i0 + 1] - SN[i0]) * f, cs = CS[i0] + (CS[i0 + 1] - CS[i0]) * f, t1 = tt / 32;
          P[i] = CX[i0] + (CX[i0 + 1] - CX[i0]) * f - py * sn - over * cs + Math.max(0, px - .5); P[i + 1] = (CY[i0] + (CY[i0 + 1] - CY[i0]) * f + py * cs - over * sn) * flat; P[i + 2] = pz + bend * t1 * t1 * .5;
          if (iso) {
            // It rolls and snakes along its length, and the plates lift one after another from head to tail.
            const roll = .42 * Math.sin(phase * .42 - t1 * 4.6), cr = Math.cos(roll), sr = Math.sin(roll), yy = P[i + 1], zz = P[i + 2];
            P[i + 1] = yy * cr - zz * sr + .014 * Math.pow(Math.max(0, Math.sin(phase * .9 - t1 * 17)), 2) * (py > 0 ? 1 : 0);
            P[i + 2] = yy * sr + zz * cr + .085 * Math.sin(phase * .42 - t1 * 5.2) * (.25 + t1);
          }
        }
        soft.cut();
      },
      dispose() { soft.geo.dispose(); for (const m of skin.made) m.dispose(); skin.material.dispose(); },
    };
  }
  function randomShrimp(seed) {
    const r = rng(seed * 374761393 >>> 0), g = shrimpDefaults();
    g.seed = seed;
    for (const [key, , lo, hi] of SHRIMP.numbers) g[key] = lerp(lo, hi, r());
    g.form = pickOf(r, ['shrimp', 'shrimp', 'lobster', 'mantis', 'isopod']); g.pattern = pickOf(r, SHRIMP.choices.pattern);
    const f = g.form;
    Object.assign(g, { girth: .85 + r() * .4, claws: f === 'isopod' ? 0 : f === 'lobster' ? (r() < .7 ? 1 + r() * .8 : 0) : f === 'mantis' ? .8 + r() * .6 : r() < .5 ? .4 + r() * .9 : 0, lopsided: f === 'lobster' && r() < .5 ? r() : 0, flaps: f === 'mantis' ? .8 + r() * .7 : 0, spines: f === 'lobster' && r() < .5 ? .6 + r() * .8 : 0,
      rostrum: f === 'shrimp' ? .4 + r() * 1 : r() * .5, curl: f === 'shrimp' ? .3 + r() * .6 : r() * .25, glow: 0, eyeSize: .9 + r() * .8, gloss: .5 + r() * .4, outline: .1 + r() * .4, shade: .3 + r() * .5 });
    const h = r(), far = h + .3 + r() * .4, scheme = Math.floor(r() * 3);
    if (scheme === 0) Object.assign(g, { base: hex(h, .3, .9), mark: hex(far, .75, .5), mark2: hex(far + .08, .7, .78), edge: hex(far, .7, .28), under: hex(h, .3, .96), claw: hex(far, .75, .5), limb: hex(h, .3, .95), tail: hex(far, .7, .55) });
    else if (scheme === 1) Object.assign(g, { base: hex(h, .7, .5), mark: hex(far, .6, .2), mark2: hex(h + .06, .7, .86), edge: hex(h, .7, .16), under: hex(h + .04, .6, .86), claw: hex(h - .03, .75, .44), limb: hex(far, .7, .6), tail: hex(far, .8, .5) });
    else Object.assign(g, { base: hex(h, .45, .22), mark: hex(far, .7, .72), mark2: hex(h, .5, .4), edge: hex(h, .5, .08), under: hex(far, .3, .8), claw: hex(h, .5, .28), limb: hex(far, .75, .5), tail: hex(h, .5, .3) });
    g.eye = pickOf(r, ['#17141a', '#17141a', '#b06ae0', '#3ad0b0', '#e2382a']);
    return g;
  }
  function shrimpFor(id, palette, q = {}) {
    const g = randomShrimp(hashOf(id) % 100000);
    Object.assign(g, { form: q.louse ? 'isopod' : /lobster|cray/.test(id) ? 'lobster' : /mantis|thump/.test(id) ? 'mantis' : 'shrimp', flaps: 0, spines: 0, lopsided: 0 });
    if (q.genes) Object.assign(g, q.genes);
    if (palette && palette.length >= 4) {
      const P = pushed(palette), vivid = Math.abs(lumOf(palette[3]) - lumOf(P.base)) > .22 ? palette[3] : P.accent;
      Object.assign(g, { base: blend(palette[0], P.base, .6), mark: apart(P.base, vivid, .26), mark2: apart(P.base, P.light, .2), edge: blend(P.dark, '#000000', .2), under: blend(P.light, '#ffffff', .4), claw: blend(P.base, vivid, .5), limb: blend(P.light, P.base, .3), tail: blend(P.base, P.dark, .3) });
    }
    if (q.eye) g.eye = q.eye;
    if (q.glowspots) g.glow = Math.max(g.glow, .4);
    if (q.genes) Object.assign(g, q.genes);
    return g;
  }
  kinds.shrimp = { name: 'Shrimp and lobster', spec: SHRIMP, defaults: shrimpDefaults, presets: shrimpPresets, build: shrimp, random: randomShrimp, view: .9 };

  // =====================================================================================================================
  // Turtle: a sea turtle seen from above. A teardrop carapace cut along its own scutes (five down the back, four a side,
  // a rim of marginals that can be serrated), a pale plastron, long front flippers that fly (a down-and-back power stroke
  // with the leading edge tipped down, a feathered recovery, the tip trailing the root), short hind paddles that steer,
  // a scaled head with a beak on a neck that reaches and looks into the turn, lidded eyes, and whatever grows on its back.
  // One mesh, one painted sheet: the shell from above, a flipper, a head, and a strip of flat colours.
  // =====================================================================================================================
  const TURTLE = {
    numbers: [
      ['shellW', 'Shell width', .7, 1.4, 1], ['shellL', 'Shell length', .8, 1.3, 1], ['dome', 'Dome', .3, 1.5, .8], ['ridge', 'Back ridge', 0, 1.2, .4], ['rimSpikes', 'Rim spikes', 0, 1.5, .3], ['rimPale', 'Pale rim', 0, 1, .55],
      ['headSize', 'Head size', .7, 1.6, 1], ['neck', 'Neck', .5, 1.6, 1], ['beak', 'Beak', .3, 1.5, .8], ['flipper', 'Front flippers', .6, 1.7, 1], ['hind', 'Hind flippers', .5, 1.6, 1],
      ['tailLen', 'Tail', 0, 1.6, .6], ['eyeSize', 'Eye size', .6, 1.8, 1], ['growth', 'Growth', 0, 1.6, .6], ['lure', 'Lantern', 0, 1.4, 0],
      ['scale', 'Mark size', .5, 2, 1], ['density', 'Mark count', .3, 1.8, 1], ['outline', 'Outline', 0, 1, .7], ['gloss', 'Gloss', 0, 1, .4], ['glow', 'Glow', 0, 1, 0]],
    choices: { pattern: ['plates', 'rays', 'rings', 'mottle', 'moss', 'ridges', 'plain'], form: ['green', 'hawksbill', 'loggerhead', 'leatherback', 'snapper', 'softshell'], growthKind: ['none', 'coral', 'moss', 'crystal', 'barnacles', 'stones', 'anemone'] },
    labels: { pattern: 'Shell marks', form: 'Form', growthKind: 'Growing on it' },
    colours: [['base', 'Shell'], ['mark', 'Marks'], ['edge', 'Seams'], ['skin', 'Scales'], ['skinMark', 'Between the scales'], ['under', 'Belly'], ['sprout', 'Growth'], ['eye', 'Eyes']],
  };
  const turtleDefaults = () => {
    const g = { kind: 'turtle', seed: 1, pattern: 'plates', form: 'green', growthKind: 'coral', base: '#6f8f4a', mark: '#c9b25a', edge: '#2d3a1e', skin: '#4d6a34', skinMark: '#d6dc9a', under: '#e8dfae', sprout: '#f2788a', eye: '#1a140e' };
    for (const [k, , , , d] of TURTLE.numbers) g[k] = d;
    return g;
  };
  const turtleOf = (seed, o) => ({ ...turtleDefaults(), seed, growthKind: 'none', growth: 0, ...o });
  const turtlePresets = {
    'Green turtle': turtleOf(3, { form: 'green', pattern: 'rays', base: '#6b6a3c', mark: '#d0ac58', edge: '#27220f', skin: '#3d3f27', skinMark: '#ead99a', under: '#f3e9b6', rimPale: .6, ridge: .2, rimSpikes: 0 }),
    'Hawksbill': turtleOf(5, { form: 'hawksbill', pattern: 'mottle', base: '#cf8c30', mark: '#4a2410', edge: '#2c1407', skin: '#3a2616', skinMark: '#f2d68c', under: '#f6e6b0', rimPale: .5, rimSpikes: 1.2, beak: 1.3, ridge: .7, density: 1.3 }),
    'Loggerhead': turtleOf(7, { form: 'loggerhead', pattern: 'plates', base: '#a5542c', mark: '#d9955a', edge: '#48200f', skin: '#b06a34', skinMark: '#f4dc98', under: '#f6e2a8', headSize: 1.3, rimPale: .45, ridge: .5, rimSpikes: .2 }),
    'Leatherback': turtleOf(11, { form: 'leatherback', pattern: 'ridges', base: '#1f272d', mark: '#e6edf0', edge: '#0a0e12', skin: '#202a31', skinMark: '#c4d0d7', under: '#e2cfd0', flipper: 1.25, rimPale: .1, ridge: 1, rimSpikes: 0, outline: .4 }),
    'Olive ridley': turtleOf(13, { form: 'green', pattern: 'plain', shellW: 1.25, shellL: .9, base: '#737a48', mark: '#a6ad6c', edge: '#2b2f18', skin: '#5b6238', skinMark: '#dadf9e', under: '#eef0c0', rimPale: .4, ridge: .3, rimSpikes: .1 }),
    'Snapping turtle': turtleOf(17, { form: 'snapper', pattern: 'moss', growthKind: 'moss', growth: .7, base: '#5c5036', mark: '#7b9140', edge: '#1f1a0e', skin: '#6a5e40', skinMark: '#221d10', under: '#d8c890', sprout: '#6fa23a', ridge: 1.1, rimSpikes: 1, tailLen: 1.5, headSize: 1.2, beak: 1.3, rimPale: .15 }),
    'Spiny softshell': turtleOf(19, { form: 'softshell', pattern: 'rings', base: '#b9a568', mark: '#5c4a26', edge: '#6e5c30', skin: '#a8985e', skinMark: '#4a3e20', under: '#f2ead0', rimPale: .7, ridge: 0, rimSpikes: 0, neck: 1.4, outline: .2, scale: .8 }),
    'Coral back': turtleOf(2, { growthKind: 'coral', growth: .8, pattern: 'plates' }),
    'Moss elder': turtleOf(23, { form: 'loggerhead', pattern: 'moss', growthKind: 'moss', base: '#5a6a52', mark: '#7fae3a', edge: '#20281c', skin: '#46563e', skinMark: '#c4cca0', under: '#d0d0a8', sprout: '#8ac83a', growth: 1.3, dome: .7, shellW: 1.2, rimSpikes: .5 }),
    'Frost shell': turtleOf(29, { form: 'hawksbill', pattern: 'rings', growthKind: 'crystal', base: '#8fbfdc', mark: '#ffffff', edge: '#2f4f70', skin: '#4f7ea6', skinMark: '#e2f2fa', under: '#ffffff', sprout: '#d6f6ff', eye: '#20304a', growth: 1.1, ridge: 1, glow: .3, rimSpikes: .9, rimPale: .8 }),
    'Ember dome': turtleOf(31, { form: 'green', pattern: 'plates', growthKind: 'barnacles', base: '#2a2224', mark: '#ff7a2a', edge: '#120c0c', skin: '#3a2e30', skinMark: '#ff8a3a', under: '#5a4644', sprout: '#8a7a70', eye: '#ffd24a', growth: .8, glow: .8, rimSpikes: 1.3, outline: 1, rimPale: .1 }),
  };
  const TURTLESW = ['eye', 'dark', 'white', 'under', 'beak', 'skin', 'skinUnder', 'rimU', 'sprout', 'sproutDark', 'sproutLight', 'glow', 'stone', 'stoneDark', 'lid', 'claw'];
  // half length, half width, height, width at the front, where it is widest, width at the tail, how it tapers, head length,
  // head width, front flipper, its chord, hind flipper, tail, neck, how far back the flippers are swept, 1 = legs that paddle
  const TURTLEFORM = {
    green: [.27, .205, .1, .46, .4, .1, 1.9, 1, .38, .31, 1, .15, .04, 1, .5, 0],
    hawksbill: [.27, .185, .09, .4, .38, .05, 1.5, 1.04, .31, .31, .92, .15, .04, 1.1, .5, 0],
    loggerhead: [.265, .21, .105, .52, .36, .1, 1.7, 1.3, .44, .28, 1.05, .15, .04, .9, .5, 0],
    leatherback: [.31, .175, .085, .5, .3, .02, 1.25, 1, .4, .4, .95, .15, .03, .8, .6, 0],
    snapper: [.24, .195, .095, .6, .45, .45, 2.4, 1.3, .42, .17, 1.5, .16, .11, 1.2, .35, 1],
    softshell: [.255, .23, .045, .6, .5, .5, 2.4, .85, .34, .17, 1.5, .16, .05, 1.3, .35, 1],
  };
  // The carapace as stations from the nuchal to the tail. Odd stations are the seams between the back plates, even ones
  // their widest corners; each carries the points the plates turn on: T middle, V edge of the back plates, C edge of the
  // side plates, R rim, then L, P and U underneath.
  function turtleShape(g) {
    const F = TURTLEFORM[g.form] || TURTLEFORM.green, leather = g.form === 'leatherback';
    const rA = F[0] * g.shellL, rN = .05 * F[13] * g.neck, rH = .125 * F[7] * Math.pow(g.headSize, .8), rT = Math.max(F[12] * g.tailLen * 1.4, F[11] * g.hind * .62) - rA * .14;
    const S = .95 / (rA * 2 + rN + rH + Math.max(.02, rT)), A = rA * S, BW = F[1] * g.shellW * S, H = F[2] * g.dome / .8 * S, nl = rN * S, hl = rH * S, x0 = .475 - nl - hl, xc = x0 - A;
    const f = t => t < F[4] ? F[3] + (1 - F[3]) * Math.pow(Math.sin(Math.PI / 2 * t / F[4]), .75) : 1 - (1 - F[5]) * Math.pow((t - F[4]) / (1 - F[4]), F[6]);
    const hh = t => H * Math.pow(Math.sin(Math.PI * Math.pow(t, .85)), .55);
    const chip = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7 + g.seed) * 43758.5453; return v - Math.floor(v); };
    const ts = [0, .06, .15, .24, .33, .42, .51, .6, .685, .77, .85, .93, 1], last = ts.length - 1;
    const st = ts.map((t, i) => {
      const end = i === 0 || i === last, bound = i % 2 === 1, x = x0 - 2 * A * t, w = BW * f(t), h = hh(t), dx = i === 0 ? -1 : 1, yR = -H * .04, zC = w * (end ? .72 : .8);
      const zV = Math.min(zC * .75, end ? w * .3 : leather ? w * .36 : BW * (bound ? (i === 1 || i === last - 1 ? .12 : .16) : .29) * Math.min(1, f(t) * 1.7));
      const knob = bound && !end ? g.ridge * .16 : 0, lift = (j, k) => 1 + (chip(i, j) - .5) * k;
      const yT = end ? H * .02 : h * (1 + g.ridge * .1 + knob), yV = end ? H * .02 : h * (leather ? .8 : bound ? .9 : .86) * lift(1, .08), yC = end ? H * .01 : h * (leather ? .5 : .42) * lift(2, .14);
      return { t, x, w, bound, end, spike: i > 0 && i < last ? g.rimSpikes * (t > .42 ? 1 : .3) : 0,
        T: [x, yT, 0], V: [x + (end ? dx * A * .01 : 0), yV, zV], C: [x + (end ? dx * A * .04 : 0), yC, zC], R: [x + (end ? dx * A * .09 : 0), yR, w],
        L: [x + (end ? dx * A * .1 : 0), -H * .22, w * .9], P: [x + (end ? dx * A * .12 : 0), -H * .4, w * .62], U: [x + (end ? dx * A * .12 : 0), -H * .46, 0] };
    });
    return { F, S, A, BW, H, nl, hl, hw: hl * F[8], hh: hl * .3, x0, xc, f, st, leather, legs: !!F[15], uHead: (nl + A * .12) / (nl + A * .12 + hl) };
  }
  // The sheet: the shell from above (seams where the mesh turns), one flipper from root to tip, the neck and head unrolled.
  function paintTurtle(g, sh) {
    const c = sheet(512, 288); if (!c) return null;
    const lit = g.glow > .05 || g.lure > .05 ? sheet(512, 288) : null, x = c.getContext('2d'), gx = lit && lit.getContext('2d'), rnd = rng(g.seed * 4447 + 13), sc = g.scale, n = v => Math.max(1, Math.round(v * g.density));
    if (gx) { gx.fillStyle = '#000000'; gx.fillRect(0, 0, 512, 288); }
    const shine = g.glow > .05 ? .35 + g.glow * .65 : 0, { st, A, BW, x0 } = sh, seamW = 4 + g.outline * 8;
    const pen = penOf(x, gx, g, rnd, 2, 3, 316, 250), at = (p, sg) => [(x0 - p[0]) / (2 * A), .5 + sg * p[2] / (2.3 * BW)];
    const mid = pts => [pts.reduce((s, p) => s + p[0], 0) / pts.length, pts.reduce((s, p) => s + p[1], 0) / pts.length];
    const shrink = (pts, k, m = mid(pts)) => pts.map(p => [m[0] + (p[0] - m[0]) * k, m[1] + (p[1] - m[1]) * k]), closed = pts => [...pts, pts[0]];
    const rimTone = blend(g.base, g.under, g.rimPale * .75), deep = blend(g.edge, g.base, .2), scutes = [], rims = [];
    for (let b = 1; b <= 9; b += 2) scutes.push([at(st[b].V, 1), at(st[b + 1].V, 1), at(st[b + 2].V, 1), at(st[b + 2].V, -1), at(st[b + 1].V, -1), at(st[b].V, -1)]);
    for (const sg of [1, -1]) {
      for (const [a, b] of [[1, 4], [4, 6], [6, 8], [8, 11]]) { const pts = []; for (let i = a; i <= b; i++) pts.push(at(st[i].V, sg)); for (let i = b; i >= a; i--) pts.push(at(st[i].C, sg)); scutes.push(pts); }
      for (let i = 0; i < 12; i++) rims.push([at(st[i].C, sg), at(st[i + 1].C, sg), at(st[i + 1].R, sg), at(st[i].R, sg)]);
      rims.push([at(st[0].V, sg), at(st[1].V, sg), at(st[1].C, sg), at(st[0].C, sg)], [at(st[11].V, sg), at(st[12].V, sg), at(st[12].C, sg), at(st[11].C, sg)]);
    }
    pen.clip(() => {
      x.fillStyle = rimTone; x.fillRect(0, 0, 322, 256);
      if (g.pattern === 'ridges') {
        // A leatherback: no plates, only the long keels and a scatter of pale spots.
        pen.poly([...st.map(s => at(s.C, 1)), ...st.map(s => at(s.C, -1)).reverse()], g.base, 0);
        for (let i = 0, m = n(44); i < m; i++) { const r = .011 * sc * (.6 + rnd() * .9), u = .04 + rnd() * .92, v = .5 + (rnd() - .5) * .8; pen.poly(pen.blob(u, v, r, r * 1.26, 6), blend(g.mark, g.base, .15), 0, shine); }
        for (const key of ['T', 'V', 'C']) for (const sg of key === 'T' ? [1] : [1, -1]) pen.line(st.map(s => at(s[key], sg)), g.mark, key === 'T' ? 8 : 6, shine);
        for (const sg of [1, -1]) pen.line(st.map(s => at(s.C, sg)), g.edge, 2 + g.outline * 3);
      } else {
        scutes.forEach((pts, k) => {
          pen.poly(pts, blend(g.base, k % 2 ? '#fff6e2' : '#0a0806', .08), 0);
          const m = mid(pts), size = Math.min(1.25, sc);
          if (g.pattern === 'plates') { pen.poly(shrink(pts, .64 * size), g.mark, 0, shine); pen.poly(shrink(pts, .3 * size), blend(g.mark, g.edge, .55), 0); }
          else if (g.pattern === 'rays') {
            // The sunburst of a green turtle: streaks from the back of each plate out to its edges.
            const far = Math.max(...pts.map(p => p[0])), fo = [m[0] + (far - m[0]) * .45, m[1]], ends = g.density > 1.3 ? pts.flatMap((p, i) => [p, [(p[0] + pts[(i + 1) % pts.length][0]) / 2, (p[1] + pts[(i + 1) % pts.length][1]) / 2]]) : pts;
            ends.forEach((p, i) => { const q = [fo[0] + (p[0] - fo[0]) * .9, fo[1] + (p[1] - fo[1]) * .9], d = Math.hypot(q[0] - fo[0], q[1] - fo[1]) || 1, w = .024 * sc * (i % 2 ? .7 : 1), px = -(q[1] - fo[1]) / d * w, py = (q[0] - fo[0]) / d * w; pen.poly([fo, [q[0] + px, q[1] + py], [q[0] - px, q[1] - py]], i % 3 === 2 ? deep : g.mark, 0, shine); });
          }
          else if (g.pattern === 'rings') for (const k2 of [.74, .42]) pen.line(closed(shrink(pts, k2)), g.mark, 4.5 * sc, shine);
          else if (g.pattern === 'mottle' || g.pattern === 'moss') for (let i = 0, m2 = n(g.pattern === 'moss' ? 2 : 4); i < m2; i++) {
            const p = pts[Math.floor(rnd() * pts.length)], k2 = rnd() * .55, r = .026 * sc * (.7 + rnd() * .7);
            pen.poly(pen.blob(m[0] + (p[0] - m[0]) * k2, m[1] + (p[1] - m[1]) * k2, r, r * 1.26, 7), g.pattern === 'mottle' && i % 3 === 2 ? blend(g.base, '#fff2c8', .5) : g.mark, 0, shine);
          }
        });
        for (const pts of rims) pen.line(closed(pts), g.edge, seamW * .55);
        for (const pts of scutes) pen.line(closed(pts), g.edge, seamW);
        if (g.pattern === 'moss') for (let i = 0, m = n(18); i < m; i++) { const pts = scutes[Math.floor(rnd() * scutes.length)], p = pts[Math.floor(rnd() * pts.length)], r = .03 * sc * (.6 + rnd() * .8); pen.poly(pen.blob(p[0], p[1], r, r * 1.26, 8), i % 3 ? g.mark : blend(g.mark, g.edge, .4), 0, shine); }
      }
    });
    // A flipper, leading edge at the top: three rows of big scales, a pale trailing edge.
    const fl = penOf(x, gx, g, rnd, 326, 3, 184, 120), scaleOf = () => blend(g.skin, rnd() < .5 ? g.skinMark : g.edge, rnd() * .16);
    fl.clip(() => {
      x.fillStyle = g.skinMark; x.fillRect(322, 0, 190, 127);
      [[.02, .355, 4], [.385, .655, 5], [.685, .93, 6]].forEach(([v0, v1, m], row) => {
        for (let i = -1; i < m; i++) { const u0 = (i + .035 + (row % 2 ? .5 : 0)) / m, u1 = u0 + .93 / m, du = (u1 - u0) * .12, vm = (v0 + v1) / 2; fl.poly([[u0, vm], [u0 + du, v0], [u1 - du, v0], [u1, vm], [u1 - du, v1], [u0 + du, v1]], scaleOf(), 0); }
      });
      fl.poly([[-.02, .955], [1.02, .955], [1.02, 1.1], [-.02, 1.1]], blend(g.skinMark, g.under, .5), 0);
    });
    // Neck and head, top at the top of the strip: small scales on the neck, big plates on the crown, a horn beak, a pale throat.
    const hd = penOf(x, gx, g, rnd, 326, 131, 184, 122), uH = sh.uHead, hu = k => uH + (1 - uH) * k;
    hd.clip(() => {
      x.fillStyle = g.skinMark; x.fillRect(322, 127, 190, 129);
      for (const [v0, v1] of [[-.12, .27], [.31, .62]]) for (let i = 0; i < 3; i++) { const u0 = (i + .06) / 3 * (uH - .01), u1 = (i + .94) / 3 * (uH - .01); hd.poly([[u0, v0], [u1, v0], [u1, v1], [u0, v1]], scaleOf(), 0); }
      for (const [k0, k1] of [[.02, .42], [.46, .82]]) hd.poly([[hu(k0), -.12], [hu(k1), -.12], [hu(k1), .22], [hu((k0 + k1) / 2), .28], [hu(k0), .22]], scaleOf(), 0);
      for (const [k0, k1] of [[.02, .31], [.35, .6], [.64, .83]]) hd.poly([[hu(k0), .31], [hu(k1), .33], [hu(k1), .63], [hu(k0), .63]], scaleOf(), 0);
      hd.poly([[-.02, .66], [1.02, .66], [1.02, 1.1], [-.02, 1.1]], g.under, 0);
      hd.poly([[hu(.86), -.12], [1.03, -.12], [1.03, 1.1], [hu(.86), 1.1]], blend(g.under, g.skin, .22), 0);
    });
    brushed(x, rnd, 512, 256, 130, true);
    const stone = blend(g.base, '#a9a9a0', .7), lamp = blend(g.sprout, '#ffffff', .45);
    stripPaint(x, gx, TURTLESW, { eye: g.eye, dark: '#0c0a0c', white: '#ffffff', under: g.under, beak: blend(g.under, g.skin, .22), skin: g.skin, skinUnder: blend(g.under, g.skin, .3), rimU: blend(g.base, g.edge, .45),
      sprout: g.sprout, sproutDark: blend(g.sprout, g.edge, .45), sproutLight: blend(g.sprout, '#ffffff', .45), glow: lamp, stone, stoneDark: blend(stone, g.edge, .45), lid: apart(g.skin, blend(g.skinMark, g.under, .5), .3), claw: blend(g.under, '#ffffff', .3) },
    { glow: 1, eye: g.glow > .3 ? .6 : 0, sprout: g.glow > .05 && g.growthKind === 'crystal' ? .6 : 0, sproutLight: g.glow > .05 && g.growthKind === 'crystal' ? .8 : 0 });
    return { skin: c, glow: lit };
  }

  function turtle(T, genes, opts = {}) {
    const g = { ...turtleDefaults(), ...genes }, sh = turtleShape(g), { F, S, A, BW, H, x0, xc, st, hl, hw, legs } = sh, M = softBody(T), rs = rng(g.seed * 613 + 1), U = stripUV(TURTLESW);
    const skin = skinOf(T, opts, paintTurtle(g, sh), g);
    const uvS = p => [(2 + clamp((x0 - p[0]) / (2 * A), 0, 1) * 316) / 512, 1 - (3 + clamp(.5 + p[2] / (2.3 * BW), 0, 1) * 250) / 288];
    const uvF = (s, v) => [(326 + clamp(s, 0, 1) * 184) / 512, 1 - (3 + clamp(v, 0, 1) * 120) / 288], uvH = (s, v) => [(326 + clamp(s, 0, 1) * 184) / 512, 1 - (131 + clamp(v, 0, 1) * 122) / 288];
    const chip = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7 + g.seed) * 43758.5453; return v - Math.floor(v); };
    // The shell: every plate is its own few planes, so the light picks the scutes out before the paint does.
    M.facing(M.from([xc, -H * .2, 0]), () => {
      for (let i = 0; i < st.length - 1; i++) for (const sg of [1, -1]) {
        const a = st[i], b = st[i + 1], m = p => [p[0], p[1], p[2] * sg], q = (p0, p1, p2, p3) => M.quad(m(p0), m(p1), m(p2), m(p3), uvS(m(p0)), uvS(m(p1)), uvS(m(p2)), uvS(m(p3)));
        // A serrated rim: the back corner of each marginal stands out past the front corner of the next.
        const Rb = b.spike > .02 ? [b.R[0] - A * .07 * b.spike, b.R[1], b.R[2] * (1 + .2 * b.spike)] : b.R;
        q(a.T, b.T, b.V, a.V); q(a.V, b.V, b.C, a.C); q(a.C, b.C, Rb, a.R);
        M.quad(m(a.R), m(Rb), m(b.L), m(a.L), U.rimU); M.quad(m(a.L), m(b.L), m(b.P), m(a.P), U.under); M.quad(m(a.P), m(b.P), m(b.U), m(a.U), U.under);
      }
    });
    // Neck and head (part 1; wa says how far along the neck a point is, so the neck can bend and reach).
    const xN = x0 - A * .12, yN = -H * .14, nl = sh.nl + A * .12, hh2 = sh.hh, xT = xN + nl + hl, soft2 = g.form === 'softshell';
    M.as(1, () => {
      const sts = [{ x: xN - .012, y: yN, w: hw * .64, top: hh2 * .66, bot: hh2 * .62, wa: 0 }, { x: xN + nl * .55, y: yN, w: hw * .58, top: hh2 * .6, bot: hh2 * .58, wa: .55 }];
      [[0, .64, .62, .56, .02], [.26, .98, .98, .72, .08], [.56, 1, 1, .74, .08], [.8, .72, .74, .58, 0], [.95, .36, .42, .4, -.14], [1, .08, .1, .12, -.3]].forEach(([s, w, tp, bt, y], i) => sts.push({ x: xN + nl + hl * s, y: yN + hh2 * y, w: hw * w, top: hh2 * tp, bot: hh2 * bt, wa: 1, key: 60 + i, chip: .06 }));
      M.loft(sts, 6, (s, f2) => uvH((s.x - xN) / (nl + hl), aroundV(f2)), chip);
      // The beak: hooked down, or a soft-shell's snorkel.
      if (soft2) M.spike([xT - hl * .12, yN, 0, 1], [xT + hl * .3, yN + hh2 * .1, 0, 1], hw * .2, U.skin, 4);
      else M.spike([xT - hl * .14, yN - hh2 * .1, 0, 1], [xT + hl * .03 * g.beak, yN - hh2 * (.5 + .55 * g.beak), 0, 1], hw * .34, U.beak, 3);
    });
    const er = hl * .13 * Math.pow(g.eyeSize, .8);
    M.as(1, () => {
      for (const sg of [1, -1]) {
        const c = [xN + nl + hl * .5, yN + hh2 * .8, sg * hw * .66, 1, 0];
        M.gem([c[0], c[1] - er * .2, c[2] - sg * er * .4, 1, 0], [er * 1.45, er * 1.05, er * .95], U.lid);
        eyeOn(M, c, er, vunit([.2, .75, sg * .6]), U);
        // The lid: a brow that drops over the eye when it blinks (wb marks the edge that moves).
        M.tri([c[0] + er * 1.3, c[1] + er * .7, c[2] - sg * er * .55, 1, 0], [c[0] - er * 1.3, c[1] + er * .7, c[2] - sg * er * .55, 1, 0], [c[0], c[1] + er * 1.02, c[2] + sg * er * .2, 1, 1], U.lid);
      }
    });
    // Flippers. Each is built flat along its own axis a0 with its chord along c0, as sections [span, leading edge, trailing
    // edge]; the rig below turns every section by its own sweep, lift and twist.
    const fins = [], K = 5;
    const fin = (part, root, a0, c0, len, secs, thick, front, side, claws) => {
      const at = (s, c, h) => [root[0] + (a0[0] * s + c0[0] * c) * len, root[1] + h * len, root[2] + (a0[2] * s + c0[2] * c) * len];
      M.as(part, () => {
        for (let k = 0; k < secs.length - 1; k++) {
          const [s0, l0, t0] = secs[k], [s1, l1, t1] = secs[k + 1], r0 = l0 + (t0 - l0) * .3, r1 = l1 + (t1 - l1) * .3, h0 = thick * (1 - .72 * s0), h1 = thick * (1 - .72 * s1);
          M.facing([0, 1, 0], () => { M.quad(at(s0, l0, 0), at(s1, l1, 0), at(s1, r1, h1), at(s0, r0, h0), uvF(s0, 0), uvF(s1, 0), uvF(s1, .3), uvF(s0, .3)); M.quad(at(s0, r0, h0), at(s1, r1, h1), at(s1, t1, 0), at(s0, t0, 0), uvF(s0, .3), uvF(s1, .3), uvF(s1, 1), uvF(s0, 1)); });
          M.facing([0, -1, 0], () => { M.quad(at(s0, l0, 0), at(s1, l1, 0), at(s1, r1, -h1 * .6), at(s0, r0, -h0 * .6), U.skinUnder); M.quad(at(s0, r0, -h0 * .6), at(s1, r1, -h1 * .6), at(s1, t1, 0), at(s0, t0, 0), U.skinUnder); });
        }
        const [s9, l9, t9] = secs[secs.length - 1], r9 = l9 + (t9 - l9) * .3, h9 = thick * (1 - .72 * s9), tip = at(s9 + .03, (l9 + t9) / 2, 0);
        M.tri(at(s9, l9, 0), tip, at(s9, r9, h9), uvF(1, .15)); M.tri(at(s9, r9, h9), tip, at(s9, t9, 0), uvF(1, .6)); M.tri(at(s9, l9, 0), at(s9, r9, -h9 * .6), tip, U.skinUnder); M.tri(at(s9, r9, -h9 * .6), at(s9, t9, 0), tip, U.skinUnder);
        if (claws) for (let i = 0; i < 3; i++) { const cc = lerp(l9, t9, .2 + i * .3); M.spike(at(s9 - .04, cc, 0), at(s9 + .2, cc, -.02), len * .035, U.claw, 3); }
      });
      fins.push({ part, root, a0, c0, len, seg: len / K, front, side, C: new Float32Array((K + 1) * 3), Fr: new Float32Array((K + 1) * 6) });
    };
    const fLen = F[9] * g.flipper * S, hLen = F[11] * g.hind * S, ch = F[10], sweep = F[14];
    const wing = [0, .18, .4, .62, .82, 1].map((s, i) => { const b = legs ? 0 : .2 * s * s, cl = (legs ? [.12, .15, .17, .17, .16, .13] : [.055, .085, .08, .06, .04, .014])[i], ct = (legs ? [.12, .15, .17, .17, .16, .13] : [.075, .16, .235, .2, .125, .04])[i]; return [s, b - cl * ch, b + ct * ch]; });
    const paddle = [[0, -.1, .1], [.35, -.2, .2], [.72, -.27, .27], [1, -.17, .17]];
    for (const sg of [1, -1]) {
      fin(sg > 0 ? 2 : 3, [xc + A * .56, -H * .2, sg * BW * sh.f(.22) * .72], [-Math.sin(sweep), 0, sg * Math.cos(sweep)], [-Math.cos(sweep), 0, -sg * Math.sin(sweep)], fLen, wing, .05, true, sg, legs);
      fin(sg > 0 ? 4 : 5, [xc - A * .66, -H * .22, sg * BW * sh.f(.8) * .62], [-Math.cos(.5), 0, sg * Math.sin(.5)], [-Math.sin(.5), 0, -sg * Math.cos(.5)], hLen, paddle, .05, false, sg, legs);
    }
    // Tail.
    if (g.tailLen > .05) { const tl = F[12] * g.tailLen * 1.4 * S; M.spike([xc - A * .9, -H * .3, 0], [xc - A - tl, -H * .34, 0], .02 * S + tl * .08, U.skin, 4); if (g.form === 'snapper') for (let i = 0; i < 4; i++) M.spike([xc - A - tl * (.1 + i * .2), -H * .3, 0], [xc - A - tl * (.16 + i * .2), -H * .3 + tl * .16 * (1 - i * .18), 0], tl * .05, U.rimU, 3); }
    // What grows on its back: the same things that grow on the rocks it sleeps among.
    const onBack = () => { const i = 2 + Math.floor(rs() * 8), a = st[i], k = rs(), sg = rs() < .5 ? 1 : -1, p = k < .45 ? [a.T, a.V] : [a.V, a.C], q = k < .45 ? k / .45 : (k - .45) / .55 * .7; return [lerp(p[0][0], p[1][0], q), lerp(p[0][1], p[1][1], q) - H * .03, lerp(p[0][2], p[1][2], q) * sg]; };
    const cairns = g.growthKind === 'stones';
    if (g.growthKind !== 'none' && g.growth > .05) for (let i = 0, m = cairns ? Math.round(1.5 + g.growth * 1.7) : Math.round(3 + g.growth * 6); i < m; i++) {
      // Cairns stand in a row down the spine; everything else settles where it likes.
      const spine = st[2 + Math.round(i * 7 / Math.max(1, m - 1))].T, p = cairns ? [spine[0], spine[1] - H * .04, (rs() - .5) * BW * .08] : onBack(), s = (.6 + rs() * .8) * (.5 + g.growth * .5) * S, tone = i % 2 ? U.sprout : U.sproutDark;
      if (g.growthKind === 'coral') for (let b = 0, k = 3 + Math.floor(rs() * 2); b < k; b++) { const a = rs() * TAU, l = .075 * s * (.6 + rs() * .7), e = [p[0] + Math.cos(a) * l * .5, p[1] + l, p[2] + Math.sin(a) * l * .5]; M.spike(p, e, .017 * s, b % 2 ? U.sprout : U.sproutDark, 3); M.spike([lerp(p[0], e[0], .5), lerp(p[1], e[1], .5), lerp(p[2], e[2], .5)], [e[0] + Math.sin(a) * l * .4, e[1] - l * .1, e[2] - Math.cos(a) * l * .4], .011 * s, U.sproutLight, 3); }
      else if (g.growthKind === 'moss') { M.gem([p[0], p[1] + .01 * s, p[2]], [.05 * s, .022 * s, .04 * s], tone); for (const k of [1, -1]) M.gem([p[0] + k * (.02 + rs() * .03) * s, p[1] + .006 * s, p[2] + k * (rs() - .3) * .05 * s], [.03 * s, .016 * s, .028 * s], k > 0 ? U.sproutLight : U.sproutDark); }
      else if (g.growthKind === 'crystal') for (let b = 0; b < 3; b++) { const a = rs() * TAU, l = .11 * s * (.5 + rs() * .7); M.spike([p[0], p[1] - .004, p[2]], [p[0] + Math.cos(a) * l * .3, p[1] + l, p[2] + Math.sin(a) * l * .3], .024 * s, b % 2 ? U.sprout : U.sproutLight, 4); }
      else if (g.growthKind === 'barnacles') { M.spike([p[0], p[1], p[2]], [p[0], p[1] + .034 * s, p[2]], .03 * s, i % 2 ? U.stone : U.sproutLight, 5); M.gem([p[0], p[1] + .026 * s, p[2]], [.011 * s, .008 * s, .011 * s], U.dark); }
      else if (cairns) { let y = p[1] - .004; const s2 = Math.min(s, 1.15 * S); for (let b = 0, k = 2 + Math.floor(rs() * 2.4); b < k; b++) { const r = .045 * s2 * (1 - b * .25), hgt = r * .4; M.box([p[0] + (rs() - .5) * r * .3, y + hgt, p[2] + (rs() - .5) * r * .3], [r, hgt, r * (.75 + rs() * .25)], b % 2 ? U.stoneDark : U.stone, rs() * 3); y += hgt * 1.95; } }
      else { M.spike([p[0], p[1] + .05 * s, p[2]], [p[0], p[1] - .01, p[2]], .022 * s, U.sproutDark, 5); for (let b = 0; b < 6; b++) { const a = b / 6 * TAU + rs(); M.spike([p[0] + Math.cos(a) * .012 * s, p[1] + .045 * s, p[2] + Math.sin(a) * .012 * s], [p[0] + Math.cos(a) * .05 * s, p[1] + .085 * s, p[2] + Math.sin(a) * .05 * s], .009 * s, b % 2 ? U.sprout : U.sproutLight, 3); } }
    }
    // A lantern on a stalk over the nape.
    if (g.lure > .05) { const a = st[2].T, e = [a[0] + .1 * g.lure * S, a[1] + .14 * g.lure * S, 0]; M.spike([a[0] - .02 * S, a[1] - .004, 0], e, .012 * S, U.skin, 3); M.gem(e, [.03 * S * Math.sqrt(g.lure), .034 * S * Math.sqrt(g.lure), .03 * S * Math.sqrt(g.lure)], U.glow); }
    const soft = M.finish(skin.material), { rest, P, part, wa, wb, n } = soft, group = new T.Group(); group.add(soft.mesh);
    // Where every flipper vertex sits on its flipper: how far along (in bones), how far back along the chord, how high.
    const loc = new Float32Array(n * 3);
    for (let v = 0, i = 0; v < n; v++, i += 3) { const w = fins[part[v] - 2]; if (!w) continue; const qx = rest[i] - w.root[0], qy = rest[i + 1] - w.root[1], qz = rest[i + 2] - w.root[2]; loc[i] = (qx * w.a0[0] + qz * w.a0[2]) / w.seg; loc[i + 1] = qx * w.c0[0] + qz * w.c0[2]; loc[i + 2] = qy; }
    let phase = g.seed % 5, bank = 0, tuck = 0, look = 0;
    const MV = strider('turtle', g.seed);
    return {
      motion: MV, parts: { shell: { ids: [0] }, head: { ids: [1] }, frontFlippers: { ids: fins.filter(w => w.front).map(w => w.part) }, hindFlippers: { ids: fins.filter(w => !w.front).map(w => w.part) } }, soft: typeof soft === 'undefined' ? null : soft, group, shell: soft.mesh, materials: [skin.material], genes: g, triangles: n / 3,
      update(dt, inp = {}) {
        const { walk = 0, time = 0, turn = 0, hooked = false, buried = 0 } = inp;
        const adv = MV.step(dt, inp, hooked ? 1.5 : 1, legs ? .5 : 1), fast = hooked ? 1 : clamp(MV.amp, 0, 1.25), ease = 1 - Math.exp(-dt * 4);
        phase += adv;
        bank += (clamp(turn * .12, -.45, .45) - bank) * ease; look += (clamp(turn * .1, -.5, .5) - look) * ease; tuck += (buried - tuck) * ease;
        // The stroke runs quicker down than up: a power stroke and a slow recovery.
        const th = phase - .4 * Math.sin(phase), open = 1 - tuck, E = lerp(.1, .72, fast) * open, Sw = lerp(.05, .38, fast) * open, Fe = lerp(.12, .62, fast) * open;
        for (const w of fins) {
          const { a0, c0, C, Fr, seg, side } = w; let px = w.root[0], py = w.root[1], pz = w.root[2];
          for (let k = 0; k <= K; k++) {
            const s = k / K; let eps, psi, phi;
            if (w.front) {
              const q = th - s + (legs && side < 0 ? Math.PI : 0), amp = 1 - clamp(turn * side * .1, -.3, .3), flail = hooked ? .25 * Math.sin(time * 14 + side * 2 + s * 2) : 0;
              eps = (-.06 + E * amp * Math.sin(q) * (.7 + .6 * s) * (legs ? .4 : 1) + flail) * open - tuck * .12;
              psi = -Sw * amp * Math.sin(q - .7) * (legs ? 1.9 : 1) + .1 * fast + tuck * 1.15;
              phi = -Fe * amp * Math.cos(q) * (.3 + .7 * s);
            } else {
              const q = phase * .5 + side * 1.3;
              psi = -side * clamp(turn * .09, -.5, .5) * open + .1 * Math.sin(q) + .15 * fast + tuck * .55 + (legs ? .4 * walk * Math.sin(phase + (side > 0 ? Math.PI : 0)) : 0);
              eps = -.08 + .1 * Math.sin(q - s) * open + (hooked ? .2 * Math.sin(time * 12 + side) : 0); phi = .2 * Math.sin(q + 1) * s;
            }
            const cp = Math.cos(psi), sp = Math.sin(psi), ce = Math.cos(eps), se = Math.sin(eps), cf = Math.cos(phi), sf = Math.sin(phi), o = k * 6;
            const ax = cp * a0[0] + sp * c0[0], az = cp * a0[2] + sp * c0[2], cx = cp * c0[0] - sp * a0[0], cz = cp * c0[2] - sp * a0[2];
            Fr[o] = cf * cx - sf * se * ax; Fr[o + 1] = sf * ce; Fr[o + 2] = cf * cz - sf * se * az; Fr[o + 3] = -cf * se * ax - sf * cx; Fr[o + 4] = cf * ce; Fr[o + 5] = -cf * se * az - sf * cz;
            C[k * 3] = px; C[k * 3 + 1] = py; C[k * 3 + 2] = pz; px += ce * ax * seg; py += se * seg; pz += ce * az * seg;
          }
        }
        // The neck: reaches out and draws back, looks into the turn, strains when hooked, pulls in when the animal digs in.
        const blink = Math.max(0, 1 - Math.abs(((time + g.seed * .37) % 4.3) - .14) / .14), reach = (sh.nl * (.18 * Math.sin(time * .31 + g.seed) + (hooked ? .3 : 0)) - (sh.nl + hl * .7) * tuck);
        const yaw = look * 1.1 + .12 * Math.sin(time * .5 + g.seed) + (hooked ? .3 * Math.sin(time * 11) : 0), pitch = .05 + .05 * Math.sin(phase * .5) + (hooked ? .18 : 0) - tuck * .1;
        const sb = Math.sin(bank), cb = Math.cos(bank), nod = .05 * Math.sin(th - 1) * fast * open, bob = .012 * Math.sin(th - 1.2) * fast * open - tuck * H * .45;
        for (let v = 0, i = 0; v < n; v++, i += 3) {
          let px, py, pz; const kind = part[v];
          if (kind >= 2) {
            const w = fins[kind - 2], s = loc[i], k = s <= 0 ? 0 : s >= K ? K - 1 : s | 0, f = s - k, e = clamp(f, 0, 1), c = loc[i + 1], h = loc[i + 2], C = w.C, Fr = w.Fr, a = k * 3, o = k * 6;
            px = C[a] + (C[a + 3] - C[a]) * f + c * (Fr[o] + (Fr[o + 6] - Fr[o]) * e) + h * (Fr[o + 3] + (Fr[o + 9] - Fr[o + 3]) * e);
            py = C[a + 1] + (C[a + 4] - C[a + 1]) * f + c * (Fr[o + 1] + (Fr[o + 7] - Fr[o + 1]) * e) + h * (Fr[o + 4] + (Fr[o + 10] - Fr[o + 4]) * e);
            pz = C[a + 2] + (C[a + 5] - C[a + 2]) * f + c * (Fr[o + 2] + (Fr[o + 8] - Fr[o + 2]) * e) + h * (Fr[o + 5] + (Fr[o + 11] - Fr[o + 5]) * e);
          } else {
            px = rest[i]; py = rest[i + 1]; pz = rest[i + 2];
            if (kind === 1) {
              const q = wa[v]; if (wb[v] > 0) { py -= blink * er * 1.7; pz += (pz < 0 ? -1 : 1) * blink * er * .9; }
              const ay = yaw * q, ap = pitch * q, dx = px + reach * q - xN, dy = py - yN, x1 = dx * Math.cos(ay) - pz * Math.sin(ay);
              pz = pz * Math.cos(ay) + dx * Math.sin(ay); px = xN + x1 * Math.cos(ap) - dy * Math.sin(ap); py = yN + dy * Math.cos(ap) + x1 * Math.sin(ap);
            }
          }
          const y1 = py * cb - pz * sb;
          P[i] = px; P[i + 1] = y1 + (px - xc) * nod + bob; P[i + 2] = pz * cb + py * sb;
        }
        soft.cut();
      },
      dispose() { soft.geo.dispose(); for (const m of skin.made) m.dispose(); skin.material.dispose(); },
    };
  }
  function randomTurtle(seed) {
    const r = rng(seed * 1597334677 >>> 0), g = turtleDefaults();
    g.seed = seed;
    for (const [key, , lo, hi] of TURTLE.numbers) g[key] = lerp(lo, hi, r());
    g.form = pickOf(r, ['green', 'green', 'hawksbill', 'loggerhead', 'leatherback', 'snapper', 'softshell']);
    g.pattern = g.form === 'leatherback' ? 'ridges' : pickOf(r, ['plates', 'rays', 'rings', 'mottle', 'moss', 'plain', 'rays', 'plates']); g.growthKind = pickOf(r, TURTLE.choices.growthKind);
    Object.assign(g, { shellW: .85 + r() * .35, shellL: .9 + r() * .25, dome: .6 + r() * .6, ridge: r() * .8, headSize: .85 + r() * .4, neck: .7 + r() * .6, flipper: .85 + r() * .4, hind: .8 + r() * .5, eyeSize: .9 + r() * .5,
      glow: 0, lure: 0, growth: r() < .6 ? .3 + r() * 1 : 0, rimSpikes: g.form === 'hawksbill' || g.form === 'snapper' ? .6 + r() * .8 : r() < .25 ? r() : 0, rimPale: .3 + r() * .6, gloss: .3 + r() * .4, outline: .5 + r() * .5 });
    const h = r(), far = h + .35 + r() * .3;
    if (r() < .5) Object.assign(g, { base: hex(h, .5, .42), mark: hex(h + .08, .65, .68), edge: hex(h, .5, .12), skin: hex(h + .04, .45, .26), skinMark: hex(h + .06, .5, .78), under: hex(h + .06, .5, .86), sprout: hex(far, .8, .66) });
    else Object.assign(g, { base: hex(h, .7, .55), mark: hex(far, .8, .72), edge: hex(far + .5, .5, .14), skin: hex(far, .5, .3), skinMark: hex(far, .45, .8), under: hex(h, .4, .92), sprout: hex(h + .5, .7, .6) });
    return g;
  }
  // Genes for a species the game already has. Its four colours become a mid-toned shell with dark seams and a pale rim,
  // dark scaled limbs with pale seams, and a light belly; the name and the water say what kind of turtle and what grows on it.
  function turtleFor(id, palette, q = {}) {
    const g = randomTurtle(hashOf(id) % 100000);
    g.form = /leather/.test(id) ? 'leatherback' : /hawk/.test(id) ? 'hawksbill' : /snap/.test(id) ? 'snapper' : /pancake|soft/.test(id) ? 'softshell' : hashOf(id) % 3 === 0 ? 'loggerhead' : 'green';
    if (g.form !== 'leatherback' && g.pattern === 'ridges') g.pattern = 'plates';
    if (g.form === 'leatherback') g.pattern = 'ridges';
    if (g.pattern === 'moss' && !q.moss) g.pattern = 'rays';
    g.rimSpikes = g.form === 'hawksbill' ? 1.1 : g.form === 'snapper' ? .9 : .15;
    if (palette && palette.length >= 4) {
      const C = pushed(palette), vivid = Math.abs(lumOf(palette[3]) - lumOf(C.base)) > .22 ? palette[3] : C.accent;
      Object.assign(g, { base: blend(palette[0], C.base, .6), mark: apart(C.base, blend(C.base, C.light, .65), .24), edge: blend(C.dark, '#000000', .25), skin: blend(C.base, C.dark, .6), skinMark: blend(C.light, C.base, .2), under: blend(C.light, '#ffffff', .25), sprout: vivid });
    }
    const grows = { coral: 'coral', sponge: 'coral', anemone: 'anemone', moss: 'moss', stones: 'stones', crystal: 'crystal', ice: 'crystal' }[q.growth];
    g.growthKind = (q.genes || {}).growthKind || grows || (q.moss ? 'moss' : q.stones ? 'stones' : 'none'); g.growth = g.growthKind === 'none' ? 0 : clamp(g.growth, .5, 1.1);
    if (g.growthKind === 'moss') g.sprout = blend('#6cb845', g.sprout, .2);
    if (q.flatshell) g.dome = .45;
    if (q.spines) g.rimSpikes = 1.3;
    if (q.lure) g.lure = 1;
    if (q.glowspots) g.glow = Math.max(g.glow, .35);
    if (q.genes) Object.assign(g, q.genes);
    return g;
  }
  kinds.turtle = { name: 'Turtle', spec: TURTLE, defaults: turtleDefaults, presets: turtlePresets, build: turtle, random: randomTurtle, view: .8 };

  // =====================================================================================================================
  // Nautilus: a coiled shell that rides upright with the animal at its mouth. The shell is one tube swept along a spiral
  // (a nautilus or a ribbed ammonite) or wound into a spire (a whelk); stripes cross it from flank to flank so they show
  // from above. A hood, pinhole eyes and a fan of short tentacles that sway; the whole thing bobs and rocks as it jets.
  // =====================================================================================================================
  const NAUT = {
    numbers: [
      ['coil', 'Coil', .7, 1.4, 1], ['girth', 'Shell width', .7, 1.5, 1], ['ribs', 'Ribs', 0, 1.2, .2], ['hood', 'Hood', .5, 1.6, 1], ['arms', 'Tentacle length', .5, 1.7, 1], ['armCount', 'Tentacles', .4, 1.6, 1],
      ['eyeSize', 'Eye size', .6, 2, 1.1], ['scale', 'Mark size', .5, 2, 1], ['density', 'Mark count', .3, 1.8, 1], ['outline', 'Outline', 0, 1, .3], ['shade', 'Pale mouth', 0, 1, .7], ['gloss', 'Gloss', 0, 1, .7], ['glow', 'Glow', 0, 1, 0]],
    choices: { pattern: ['tiger', 'ribbed', 'flames', 'spots', 'plain'], form: ['nautilus', 'ammonite', 'whelk'] },
    labels: { pattern: 'Shell marks', form: 'Form' },
    colours: [['base', 'Shell'], ['mark', 'Stripes'], ['mark2', 'Second marks'], ['edge', 'Outline'], ['nacre', 'Inside'], ['hoodTone', 'Hood'], ['flesh', 'Tentacles'], ['eye', 'Eyes']],
  };
  const nautDefaults = () => {
    const g = { kind: 'nautilus', seed: 1, pattern: 'tiger', form: 'nautilus', base: '#f6efe2', mark: '#b5482a', mark2: '#e8b48c', edge: '#5a2414', nacre: '#dfe6ee', hoodTone: '#a8562e', flesh: '#f2dcc8', eye: '#14121a' };
    for (const [k, , , , d] of NAUT.numbers) g[k] = d;
    return g;
  };
  const nautOf = (seed, o) => ({ ...nautDefaults(), seed, ...o });
  const nautPresets = {
    'Chambered nautilus': nautOf(3, {}),
    'Bellybutton nautilus': nautOf(5, { coil: .8, density: 1.4, scale: .7, base: '#f8f0e0', mark: '#8e2f1c', mark2: '#f0c8a0', hoodTone: '#7e3a22', flesh: '#f6e6d6' }),
    'Fuzzy nautilus': nautOf(7, { pattern: 'ribbed', ribs: .7, girth: 1.2, base: '#e8cf7c', mark: '#a8742a', mark2: '#f6e8b4', edge: '#5a3c12', hoodTone: '#c89a3c', flesh: '#f2e2b8' }),
    'Ammonite': nautOf(11, { form: 'ammonite', pattern: 'ribbed', ribs: 1.1, coil: 1.25, girth: .8, glow: .25, base: '#2f8a6c', mark: '#d8a83a', mark2: '#c8462e', edge: '#143a30', nacre: '#b8f0d8', hoodTone: '#1f5a4a', flesh: '#e8c8a0', eye: '#f0d040' }),
    'Paper argonaut': nautOf(13, { form: 'ammonite', pattern: 'ribbed', ribs: .8, coil: .8, girth: .75, arms: 1.4, base: '#fbf8f0', mark: '#cfc4b0', mark2: '#3a2a2a', edge: '#6a5a50', nacre: '#ffffff', hoodTone: '#c85a6a', flesh: '#e89aa0', eye: '#f6f0e0' }),
    'Lightning whelk': nautOf(17, { form: 'whelk', pattern: 'flames', girth: 1, base: '#f2e2c0', mark: '#6a3a1c', mark2: '#c89a5c', edge: '#3a1e0c', nacre: '#f6c8a8', hoodTone: '#3a2a22', flesh: '#4a3a30' }),
    'Triton trumpet': nautOf(19, { form: 'whelk', pattern: 'spots', girth: 1.2, ribs: .8, coil: 1.2, base: '#e8c898', mark: '#7a3e1e', mark2: '#f8ecd0', edge: '#3e1e0e', nacre: '#f6a070', hoodTone: '#c87a3a', flesh: '#e8a860' }),
  };
  const NAUTSW = ['eye', 'dark', 'white', 'nacre', 'hood', 'hoodSpot', 'flesh', 'fleshDark', 'base', 'mark', 'lip'];
  function paintNaut(g) {
    const c = sheet(512, 288); if (!c) return null;
    const lit = g.glow > .05 ? sheet(512, 288) : null, x = c.getContext('2d'), gx = lit && lit.getContext('2d'), rnd = rng(g.seed * 3181 + 7), sc = g.scale, n = v => Math.max(1, Math.round(v * g.density));
    if (gx) { gx.fillStyle = '#000000'; gx.fillRect(0, 0, 512, 288); }
    const shine = g.glow > .05 ? .35 + g.glow * .65 : 0, pen = penOf(x, gx, g, rnd, 2, 3, 508, 160);
    pen.clip(() => {
      x.fillStyle = g.base; x.fillRect(0, 0, 512, 166);
      // Stripes run from one flank over the back to the other, widest on the back, leaning away from the mouth.
      const band = (u, w, colour, bow = .03) => pen.poly([[u - w * .15 + bow, .04], [u - w, .5], [u - w * .15 + bow, .96], [u + w * .15 + bow, .96], [u + w, .5], [u + w * .15 + bow, .04]], colour, 0, colour === g.mark ? shine : 0);
      if (g.pattern === 'tiger') for (let i = 0, m = n(13); i < m; i++) { const u = .16 + (i + rnd() * .3) / m * .86; band(u, .019 * sc * (.7 + rnd() * .6), g.mark); if (i % 3 === 1) band(u + .5 / m, .006 * sc, g.mark2, .02); }
      else if (g.pattern === 'ribbed') for (let i = 0, m = n(26); i < m; i++) band(.04 + i / m * .97, .007 * sc, i % 2 ? g.mark : g.mark2, 0);
      else if (g.pattern === 'flames') for (let i = 0, m = n(11); i < m; i++) { const u = .1 + i / m * .9, w = .014 * sc, pts = [], back = []; for (let k = 0; k <= 6; k++) { const v = k / 6, z = (k % 2 ? .02 : -.02) * sc; pts.push([u + z - w, v]); back.unshift([u + z + w, v]); } pen.poly([...pts, ...back], g.mark, 0, shine); }
      else if (g.pattern === 'spots') for (let i = 0, m = n(40); i < m; i++) { const r = .012 * sc * (.6 + rnd() * .8); pen.poly(pen.blob(rnd(), .1 + rnd() * .8, r, r * 3, 7), i % 4 === 3 ? g.mark2 : g.mark, 0, shine); }
      if (g.shade > .05) { x.globalAlpha = Math.min(1, g.shade); pen.poly([[-.01, -.05], [.11, -.05], [.14, .5], [.11, 1.05], [-.01, 1.05]], blend(g.base, '#ffffff', .5), 0); x.globalAlpha = 1; }
      pen.line([[.012, -.05], [.012, 1.05]], g.edge, 3 + g.outline * 4);
    });
    const arm = penOf(x, gx, g, rnd, 2, 172, 250, 80);
    arm.clip(() => { x.fillStyle = g.flesh; x.fillRect(0, 168, 256, 88); for (let i = 0; i < 6; i++) { const u = (i + .5) / 6; arm.poly([[u - .03, -.05], [u + .03, -.05], [u + .03, 1.1], [u - .03, 1.1]], blend(g.flesh, g.hoodTone, .6), 0); } });
    brushed(x, rnd, 512, 256, 110, true);
    stripPaint(x, gx, NAUTSW, { eye: g.eye, dark: '#0c0a0c', white: '#ffffff', nacre: g.nacre, hood: g.hoodTone, hoodSpot: apart(g.hoodTone, blend(g.hoodTone, '#ffffff', .7), .3), flesh: g.flesh, fleshDark: blend(g.flesh, g.hoodTone, .6), base: g.base, mark: g.mark, lip: blend(g.base, g.edge, .5) }, { nacre: g.glow > .05 ? .5 : 0, eye: g.glow > .3 ? .6 : 0 });
    return { skin: c, glow: lit };
  }

  function nautilus(T, genes, opts = {}) {
    const g = { ...nautDefaults(), ...genes }, whelk = g.form === 'whelk', amm = g.form === 'ammonite', M = softBody(T), rs = rng(g.seed * 733 + 3), U = stripUV(NAUTSW), skin = skinOf(T, opts, paintNaut(g), g);
    const uvS = (u, v) => [(2 + clamp(u, 0, 1) * 508) / 512, 1 - (3 + clamp(v, 0, 1) * 160) / 288], uvA = (t, v) => [(2 + clamp(t, 0, 1) * 250) / 512, 1 - (172 + clamp(v, 0, 1) * 80) / 288];
    const Sc = 1.32, K = 6, limbs = [];
    let mouth, face, h0, w0, pivot;
    if (!whelk) {
      // A flat spiral: from the mouth, low at the front, the tube runs back along the bottom, up the back and over the top.
      const xs = -.2, ys = .06 * Sc, r0 = (amm ? .15 : .17) * Sc, k = (amm ? .11 : .16) * g.coil, a0 = -1.05, turns = amm ? 2.1 : 1.45, N = amm ? 26 : 18, smax = TAU * turns, rows = [];
      for (let i = 0; i <= N; i++) {
        const s = i / N * smax, a = a0 - s, rho = r0 * Math.exp(-k * s), rib = 1 + (i % 2 ? g.ribs * .09 : 0), h = rho * (amm ? .42 : .62) * rib, w = rho * (amm ? .42 : .52) * g.girth * rib, cx = xs + rho * Math.cos(a), cy = ys + rho * Math.sin(a), row = [];
        for (let j = 0; j <= K; j++) { const al = j / K * TAU; row.push([[cx + Math.cos(a) * h * Math.cos(al), cy + Math.sin(a) * h * Math.cos(al), w * Math.sin(al)], uvS(i / N, (j / K + .5) % 1 || (j === K / 2 ? 0 : 1))]); }
        rows.push(row);
      }
      M.facing((px, py, pz) => [px - xs, py - ys, pz * 3], () => { for (let i = 0; i < N; i++) for (let j = 0; j < K; j++) { const a = rows[i][j], b = rows[i + 1][j], c = rows[i + 1][j + 1], d = rows[i][j + 1], v0 = (j / K + .5) % 1, v1 = v0 + 1 / K; M.quad(a[0], b[0], c[0], d[0], uvS(i / N, v0), uvS((i + 1) / N, v0), uvS((i + 1) / N, v1), uvS(i / N, v1)); } });
      // The navel on each flank, and the lip of the mouth.
      for (const sg of [1, -1]) M.gem([xs, ys, sg * r0 * .3 * g.girth], [r0 * .42, r0 * .42, r0 * .12], U.lip);
      mouth = [xs + r0 * Math.cos(a0), ys + r0 * Math.sin(a0), 0]; face = [-Math.sin(a0), Math.cos(a0), 0]; h0 = r0 * .62; w0 = r0 * .52 * g.girth; pivot = [xs, ys];
      for (let j = 0; j < K; j++) M.tri(mouth, rows[0][j][0], rows[0][j + 1][0], U.nacre);
      // The hood over the head, spotted.
      const hx = mouth[0] + face[0] * h0 * .25, hy = mouth[1] + face[1] * h0 * .25 + h0 * .55;
      M.gem([hx, hy, 0], [h0 * .95 * g.hood, h0 * .4 * g.hood, w0 * 1.02], U.hood);
      for (let i = 0; i < 5; i++) M.gem([hx + (rs() - .4) * h0 * g.hood, hy + h0 * .3 * g.hood, (rs() - .5) * w0 * 1.3], [h0 * .12, h0 * .08, h0 * .12], U.hoodSpot);
    } else {
      // A spire: the same tube wound round the long axis, shrinking to a point at the back.
      const xf = .12, L = .6 * g.coil, R = .15 * g.girth, turns = 3.4, N = 28, smax = TAU * turns, rows = [];
      for (let i = 0; i <= N; i++) {
        const q = i / N, s = q * smax, fade = Math.pow(1 - q, .85), rc = R * .42 * fade, rt = (R * .9 * fade + .006) * (1 + (i % 2 ? g.ribs * .1 : 0)), cx = xf - L * Math.pow(q, .9), cy = rc * Math.cos(s) + R * .3, cz = rc * Math.sin(s), row = [];
        for (let j = 0; j <= K; j++) { const al = j / K * TAU; row.push([cx + rt * Math.sin(al), cy + Math.cos(s) * rt * Math.cos(al), cz + Math.sin(s) * rt * Math.cos(al)]); }
        rows.push(row);
      }
      M.facing((px, py, pz) => [0, py - R * .3, pz], () => { for (let i = 0; i < N; i++) for (let j = 0; j < K; j++) { const v0 = (j / K + .5) % 1, v1 = v0 + 1 / K; M.quad(rows[i][j], rows[i + 1][j], rows[i + 1][j + 1], rows[i][j + 1], uvS(i / N, v0), uvS((i + 1) / N, v0), uvS((i + 1) / N, v1), uvS(i / N, v1)); } });
      mouth = [xf + R * .55, R * .3 - R * .5, 0]; face = [1, 0, 0]; h0 = R * .8; w0 = R * .8; pivot = [xf - L * .3, R * .3];
      // The foot it crawls on, and the tube it breathes through.
      M.gem([xf - L * .1, mouth[1] - h0 * .5, 0], [L * .5, h0 * .2, w0 * 1.05], U.flesh);
    }
    // Head and eyes.
    const hc = [mouth[0] + face[0] * h0 * .3, mouth[1] + face[1] * h0 * .3, 0], er = h0 * .24 * Math.pow(g.eyeSize, .8);
    M.gem(hc, [h0 * .75, h0 * .6, w0 * .82], U.flesh);
    for (const sg of [1, -1]) eyeOn(M, [hc[0] + face[0] * h0 * .2, hc[1] + h0 * .12, sg * w0 * .8], er, vunit([.3, .5, sg * .8]), U);
    // Tentacles: a fan from the mouth (a whelk has two horns and a siphon).
    const count = whelk ? 3 : Math.round(9 * g.armCount), len = (whelk ? .16 : .2) * g.arms * Sc;
    for (let i = 0; i < count; i++) {
      const an = whelk ? [0, 2.2, 4.1][i] : i / count * TAU + rs() * .3, sp = whelk ? (i ? .5 : .1) : .22 + rs() * .22, up = [-face[1], face[0], 0], side = [0, 0, 1];
      const d = vunit([face[0] + (up[0] * Math.cos(an)) * sp, face[1] + up[1] * Math.cos(an) * sp + (whelk && i ? .5 : 0), Math.sin(an) * sp]), nn = vunit(vcross(d, Math.abs(d[2]) > .5 ? up : side)), root = [hc[0] + d[0] * h0 * .4, hc[1] + d[1] * h0 * .4, d[2] * h0 * .5], id = 10 + i, l = len * (.7 + rs() * .5);
      M.as(id, () => limbTube(M, root, d, l, 3, q => h0 * (whelk ? .12 : .15) * (1 - q * .75), uvA, U.fleshDark, 1));
      limbs.push({ part: id, root, d, n: nn, len: l, K: 3, ph: rs() * TAU });
    }
    const soft = M.finish(skin.material), { P, rest, n } = soft, group = new T.Group(), rig = rigOf(soft, limbs), who = rig.who; group.add(soft.mesh);
    let phase = g.seed % 7, draw = 0;
    const MV = strider('nautilus', g.seed);
    return {
      motion: MV, parts: { shell: { ids: [0] }, tentacles: { ids: limbs.map(l => l.part) } }, soft: typeof soft === 'undefined' ? null : soft, group, shell: soft.mesh, materials: [skin.material], genes: g, triangles: n / 3,
      update(dt, inp = {}) {
        const { walk = 0, time = 0, turn = 0, hooked = false, buried = 0 } = inp;
        phase += MV.step(dt, inp, hooked ? 2 : 1, whelk ? .5 : 1); draw += (Math.max(buried, hooked ? .35 : 0) - draw) * (1 - Math.exp(-dt * 5));
        // It jets in pulses: the shell rocks back on each one and settles, and the whole animal bobs.
        const beat = Math.pow(.5 + .5 * Math.sin(phase), 3), rock = (whelk ? .04 : .1) * Math.sin(phase * .5) * (.4 + walk) + (whelk ? 0 : -.14 * beat * walk) + (hooked ? .25 * Math.sin(time * 9) : 0) - buried * .3;
        const bob = (whelk ? 0 : .014 * Math.sin(phase * .5 + 1) * (.5 + walk)) - buried * .05, cr = Math.cos(rock), sr = Math.sin(rock), sway = (hooked ? .9 : .3) * (1 - draw), ahead = whelk ? 0 : MV.surge(phase / TAU, GAIT.nautilus.surge, .25) * (1 - draw); group.position.x = ahead;
        for (const l of limbs) { for (let k = 0; k <= l.K; k++) { const t = k / l.K; l.yaw[k] = sway * t * Math.sin(phase * .7 + l.ph + t * 2) + clamp(turn * .08, -.4, .4) * t; l.pitch[k] = sway * .7 * t * Math.cos(phase * .6 + l.ph * 1.3 + t * 2) - walk * .25 * t * l.up * Math.sign(l.root[1] - hc[1] || 1); } rig.pose(l); }
        rig.apply();
        for (let v = 0, i = 0; v < n; v++, i += 3) {
          let px, py, pz;
          if (who[v] >= 0) { const r = limbs[who[v]].root, keep = 1 - draw * .8; px = r[0] + (P[i] - r[0]) * keep; py = r[1] + (P[i + 1] - r[1]) * keep; pz = r[2] + (P[i + 2] - r[2]) * keep; }
          else { px = rest[i]; py = rest[i + 1]; pz = rest[i + 2]; }
          const dx = px - pivot[0], dy = py - pivot[1];
          P[i] = pivot[0] + dx * cr - dy * sr; P[i + 1] = pivot[1] + dx * sr + dy * cr + bob; P[i + 2] = pz;
        }
        soft.cut();
      },
      dispose() { soft.geo.dispose(); for (const m of skin.made) m.dispose(); skin.material.dispose(); },
    };
  }
  function randomNautilus(seed) {
    const r = rng(seed * 2246822519 >>> 0), g = nautDefaults();
    g.seed = seed;
    for (const [key, , lo, hi] of NAUT.numbers) g[key] = lerp(lo, hi, r());
    g.form = pickOf(r, ['nautilus', 'nautilus', 'ammonite', 'whelk']); g.pattern = pickOf(r, NAUT.choices.pattern);
    Object.assign(g, { coil: .85 + r() * .4, girth: .85 + r() * .4, ribs: g.form === 'ammonite' ? .5 + r() * .6 : r() * .5, glow: 0, gloss: .5 + r() * .4, outline: .2 + r() * .4, shade: .4 + r() * .5, eyeSize: .9 + r() * .7 });
    const h = r(), far = h + .3 + r() * .4;
    if (r() < .6) Object.assign(g, { base: hex(h, .35, .9), mark: hex(far, .7, .42), mark2: hex(far + .06, .6, .72), edge: hex(far, .6, .2), nacre: hex(h + .5, .3, .88), hoodTone: hex(far, .6, .4), flesh: hex(h + .05, .5, .86) });
    else Object.assign(g, { base: hex(h, .6, .4), mark: hex(far, .75, .7), mark2: hex(h, .5, .2), edge: hex(h, .6, .12), nacre: hex(far, .5, .8), hoodTone: hex(h, .5, .26), flesh: hex(far, .5, .78) });
    return g;
  }
  function nautilusFor(id, palette, q = {}) {
    const g = randomNautilus(hashOf(id) % 100000);
    Object.assign(g, { form: /whelk|snail|conch/.test(id) ? 'whelk' : /ammon/.test(id) ? 'ammonite' : 'nautilus', pattern: /whelk|snail|conch/.test(id) ? 'flames' : 'tiger' });
    if (palette && palette.length >= 4) {
      const C = pushed(palette), vivid = Math.abs(lumOf(palette[3]) - lumOf(C.base)) > .22 ? palette[3] : C.accent, pale = blend(C.light, '#ffffff', .3);
      Object.assign(g, { base: lumOf(C.base) > .45 ? pale : blend(palette[0], C.base, .6), mark: lumOf(C.base) > .45 ? apart(pale, C.base, .34) : apart(C.base, pale, .34), mark2: vivid, edge: blend(C.dark, '#000000', .2), nacre: blend(pale, vivid, .2), hoodTone: blend(C.base, C.dark, .35), flesh: blend(C.light, C.base, .25) });
    }
    if (q.eye) g.eye = q.eye;
    if (q.glowspots || q.lure) g.glow = Math.max(g.glow, .4);
    if (q.genes) Object.assign(g, q.genes);
    return g;
  }
  kinds.nautilus = { name: 'Nautilus and whelk', spec: NAUT, defaults: nautDefaults, presets: nautPresets, build: nautilus, random: randomNautilus, view: .9 };
  // <<< small kinds
  globalThis.HushLab = { jelly, jellyFor, randomJelly, turtle, turtleFor, randomTurtle, CRAB, SERPENT, kinds, kindOf, build, defaults, presets, crab, serpent, randomCrab, randomSerpent, mutate, crabFor, serpentFor, fishFor, fish, randomFish, paintShell, paintSkin, paintFish };
  Object.assign(globalThis.HushLab, { ray, rayFor, randomRay, shark, sharkFor, randomShark, whale, whaleFor, randomWhale });
  Object.assign(globalThis.HushLab, /* motion engine */ { motion: MOTION, gait: GAIT, gaitSpec: GAITSPEC, strider, surgeAt });
  Object.assign(globalThis.HushLab, /* small kinds */ { cephalopod, cephalopodFor, randomCephalopod, croc, crocFor, randomCroc, frog, frogFor, randomFrog, shrimp, shrimpFor, randomShrimp, nautilus, nautilusFor, randomNautilus });
})();
