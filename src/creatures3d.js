// Creature bodies. Every animal is a real three-dimensional model built here from a body plan (fish, shark, whale, eel, ray,
// turtle, crab, crocodile, jelly, squid, shrimp, star, frog, newt, slug, nautilus, clam, urchin) and the species' own colours.
// One geometry holds the whole animal. Each vertex knows which joint it hangs from (aHinge, aAxis, aBeat), so fins, flippers,
// legs, claws and tentacles move in the vertex shader while a travelling wave bends the spine:
//   fish and sharks swing the back half of the body and the tail fin follows a quarter beat late (carangiform);
//   eels and crocodiles send the wave down the whole body (anguilliform); whales beat up and down;
//   rays pass a wave out along the wings; turtles row with both front flippers together; crabs step in two alternating sets;
//   frogs kick and glide; jellies shut the bell fast and open it slowly while the tentacles trail the motion.
(function () {
  'use strict';
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const sm = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const lerp = (a, b, t) => a + (b - a) * t;
  const mix = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
  const hashOf = text => { let h = 2166136261; for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619); return h >>> 0; };
  const rng = seed => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const cell = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
  const noise = (x, y) => {
    const i = Math.floor(x), j = Math.floor(y), u = sm(0, 1, x - i), v = sm(0, 1, y - j);
    return lerp(lerp(cell(i, j), cell(i + 1, j), u), lerp(cell(i, j + 1), cell(i + 1, j + 1), u), v);
  };
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unit = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

  // Which plan the older species use: they only say how they move, so names decide the rest.
  const BY_ID = {
    reeffry: 'fish', lilyray: 'ray', lanternnewt: 'newt', mossback: 'turtle', ribbonscale: 'eel', cairnback: 'turtle', drowncoil: 'eel',
    knotmother: 'squid', palechoir: 'jelly', crownclam: 'clam', drifturchin: 'urchin', chalkstrider: 'crab', pearltoad: 'frog',
    gloamtoad: 'frog', seaglasshopper: 'frog', moonmason: 'whale', kun: 'whale', velvetmaw: 'shark', xuangui: 'turtle',
    koimount: 'fish', lilyraft: 'ray',
  };
  const BY_MOTION = { fish: 'fish', newt: 'newt', ray: 'ray', jelly: 'jelly', shell: 'turtle', coil: 'eel', leviathan: 'whale', crab: 'crab', turtle: 'turtle', whale: 'whale', croc: 'croc' };
  // What each big animal is, in the creature lab's genes (HushLab.kinds.ray / shark / whale): the real animal it is drawn
  // from, plus whatever its name and its water hang on it.
  const BIG = {
    lilyray: { wing: 'disc', pattern: 'veins', span: .4, tip: .2, lily: 1.2, tail: 'whip', tailLen: .6, tailThick: .8, ripple: .7, thorns: 0, snout: .2 },
    leafskate: { wing: 'diamond', pattern: 'veins', span: .4, tip: .95, sweep: .35, snout: 1.2, tail: 'whip', tailLen: .5, tailThick: .7, barb: 0, tailFin: 0, ripple: .5, thorns: 0, margin: .35 },
    porchray: { wing: 'disc', pattern: 'rings', span: .5, tip: 0, sweep: 0, snout: .1, tail: 'whip', tailLen: .5, tailThick: 1.3, tailFin: .8, ripple: .8, margin: .9, thorns: 0, scale: 1.2 },
    lacefin: { wing: 'diamond', pattern: 'net', span: .5, tip: .6, sweep: .5, snout: .6, tail: 'whip', tailLen: 1.1, tailThick: .7, ribbons: .7, ripple: .6, margin: .8, thorns: 0 },
    opalray: { wing: 'disc', pattern: 'rings', span: .38, tip: .3, sweep: .1, snout: .5, tail: 'whip', tailLen: .8, tailThick: 1.6, tailFin: .7, barb: .5, ripple: .9, glow: .3, thorns: 0 },
    copperkite: { wing: 'diamond', pattern: 'spots', span: .52, tip: 1, sweep: .3, snout: .9, tail: 'whip', tailLen: 1.3, tailThick: .6, ribbons: 1.1, ripple: .15, thorns: 0, scale: 1.3, density: .7 },
    stormtassel: { wing: 'manta', pattern: 'saddles', span: .56, tip: .9, sweep: .6, horns: .6, head: .3, snout: 0, tail: 'whip', tailLen: .9, tassel: 1.2, ribbons: .9, ripple: 0, glow: .5, thorns: 0 },
    brinearch: { wing: 'eagle', pattern: 'stars', span: .6, tip: 1, sweep: .9, head: .8, snout: .4, tail: 'whip', tailLen: 1.2, tailThick: .6, lantern: 1, glow: .7, ripple: 0, thorns: 0 },
    wenyao: { wing: 'eagle', pattern: 'koi', span: .56, tip: .8, sweep: .4, head: 1.1, snout: .7, thick: 1.5, tail: 'fins', tailLen: 1.1, tailThick: 1.5, tailFin: 1.4, ribbons: .8, ripple: 0, thorns: 0, eyeSize: 1.6, scale: .7, density: 1.3 },
    xixi: { wing: 'eagle', pattern: 'stars', span: .5, tip: 1, sweep: .7, head: .7, snout: .9, tail: 'whip', tailLen: .7, tassel: 1.3, ribbons: 1.3, ripple: 0, thorns: 0 },
    flatwink: { wing: 'disc', pattern: 'spots', span: .34, tip: 0, sweep: 0, snout: .2, tail: 'paddle', tailLen: .9, tailFin: 1, ripple: 1, thorns: 0, eyeSize: 1.6, thick: 1.2 },
    skycloak: { wing: 'manta', pattern: 'stars', span: .6, tip: .85, sweep: .55, horns: 1.2, head: .5, snout: 0, tail: 'whip', tailLen: .5, tailThick: .7, tailFin: .5, barb: 0, ripple: 0, margin: .25, thorns: 0 },
    ashray: { wing: 'disc', pattern: 'spots', span: .4, tip: .2, snout: .4, tail: 'whip', tailLen: .8, tailThick: 1.2, barb: 1, thorns: 1, ripple: .8, glow: .8, eyeSize: 1.7, margin: .3 },
    chasmglider: { wing: 'eagle', pattern: 'saddles', span: .6, tip: 1, sweep: .7, head: .9, snout: .6, tail: 'whip', tailLen: 1.4, tailThick: .6, ripple: 0, thorns: 0, margin: .5 },
    frostwing: { wing: 'manta', pattern: 'veins', span: .6, tip: 1, sweep: .7, horns: .8, snout: 0, tail: 'whip', tailLen: .9, frost: 1.3, glow: .5, ripple: 0, thorns: 0 },
    reefprowler: { snout: 'pointed', pattern: 'plain', girth: 1, dorsal: 1.25, rake: .6, pectoral: 1.2, tailUp: 1.35, tailLow: .7, scars: .5, jaw: .9, lure: 0, crust: 0 },
    hammerhead: { snout: 'hammer', headW: 1.25, pattern: 'plain', girth: 1.05, dorsal: 1.7, rake: .25, pectoral: 1, tailUp: 1.5, tailLow: .6, jaw: .8, lure: 0, crust: 0 },
    glowshark: { snout: 'blunt', pattern: 'leopard', girth: .95, glow: .9, eyeSize: 1.8, dorsal: .7, dorsal2: 1, spines: 1, tailUp: 1.1, tailLow: .5, jaw: .7, lure: 0, crust: 0, density: .8 },
    sleepershark: { snout: 'blunt', pattern: 'saddle', girth: 1.4, headW: 1.2, dorsal: .45, dorsal2: .7, pectoral: .75, pelvic: .6, tailUp: .9, tailLow: .85, crust: 1.3, scars: 1.4, eyeSize: .9, jaw: .9, lure: 0, keel: 0 },
    obsidianshark: { snout: 'pointed', snoutLen: 1.3, pattern: 'tiger', girth: 1.1, dorsal: 1.6, rake: .9, pectoral: 1.4, tailUp: 1.7, tailLow: .9, keel: 1.4, glow: .8, spines: 1.1, jaw: 1.3, lure: 0, crust: 0, scars: .8 },
    velvetmaw: { snout: 'blunt', headW: 1.65, snoutLen: .7, pattern: 'grid', girth: 1.3, jaw: .3, pectoral: 1.6, dorsal: .8, rake: .7, dorsal2: 1, tailUp: 1.5, tailLow: .9, keel: 1.2, glow: .6, lure: 0, crust: 0 },
    bowrider: { form: 'dolphin', pattern: 'saddle', melon: .7, dorsal: 1.1, flipper: 1, pleats: 0, barnacles: 0, scars: .3, eyeSize: 1.5, tusk: 0 },
    soundingwhale: { form: 'sperm', pattern: 'mottle', scars: 1.5, barnacles: .7, dorsal: 1, fluke: 1.1, jaw: 1.1, shade: .25, pleats: 0, tusk: 0 },
    narwhal: { form: 'beluga', pattern: 'spots', melon: .8, tusk: 1.25, dorsal: .5, frost: .5, barnacles: 0, pleats: 0, density: 1.3 },
    iceseal: { form: 'seal', pattern: 'spots', whiskers: 1.1, eyeSize: 1.8, barnacles: 0, pleats: 0, dorsal: 0, density: 1.4, tusk: 0 },
    snowwhale: { form: 'humpback', pattern: 'plain', knobs: 1.1, flipper: 1.7, frost: 1, barnacles: .6, pleats: 1, scars: .4, glow: .3, shade: .3, tusk: 0 },
    moonmason: { form: 'right', pattern: 'crescents', stones: 1.2, barnacles: 1.1, glow: .6, dorsal: 0, flipper: 1.1, scars: .6, density: 1.2, tusk: 0 },
    kun: { form: 'rorqual', pattern: 'streaks', flipper: 2.2, girth: 1.15, moss: 1.1, shrine: 1.2, barnacles: .8, pleats: 1.2, dorsal: 1, fluke: 1.3, tusk: 0 },
  };
  // The plans whose bodies come from the lab's small kinds, and what each of their species is drawn from. SMALL also
  // holds the turtles (plan `turtle`, lab kind `turtle`): which sea turtle each one is and what rides on its shell.
  const LABKIND = { squid: 'cephalopod', croc: 'croc', frog: 'frog', newt: 'frog', shrimp: 'shrimp', nautilus: 'nautilus' };
  const SMALL = {
    gardenocto: { form: 'octopus', fin: 'none', pattern: 'mottle', clubs: 0, web: .6, curl: 1.2, brow: 1, arms: 1.1, armThick: 1.2, girth: 1.1, eyeSize: 1.4, lights: 0, glow: 0 },
    arrowsquid: { form: 'squid', fin: 'arrow', pattern: 'spots', mantle: 1.2, girth: .95, point: 1, finSize: 1.25, finLen: .45, arms: .9, armThick: 1, clubs: 1.1, eyeSize: 1.5, web: 0, brow: 0, curl: .4, density: 1.1, lights: 0, glow: 0 },
    cloaksquid: { form: 'octopus', fin: 'ears', pattern: 'plain', clubs: 0, web: 1.4, curl: .3, arms: .85, armThick: .9, girth: 1.05, finSize: 1.15, eyeSize: 2, brow: 0, lights: .9, glow: .2, shade: .1 },
    deeparm: { form: 'squid', fin: 'arrow', pattern: 'mottle', mantle: 1.15, girth: 1.15, point: 1, finSize: 1, finLen: .34, arms: 1.5, armThick: 1.6, clubs: 1.7, eyeSize: 2, curl: 1, web: 0, brow: 0, lights: .7, glow: .25 },
    knotmother: { form: 'octopus', fin: 'none', pattern: 'bands', clubs: 0, web: .4, curl: 1.4, arms: 1.8, armThick: 1.4, girth: 1.2, eyeSize: 1.6, brow: 1.2, lights: .8, glow: .3 },
    rootcroc: { form: 'croc', pattern: 'blotch', girth: 1.3, snoutLen: 1.05, snoutW: 1.15, jaw: 1.4, scutes: 1.3, crest: 1.3, brow: .7, knob: 0, neck: .3, legs: 1, claws: .8, tongue: 0, moss: 1.1, eyeSize: 1.2, tailLen: 1, glow: 0 },
    pearltoad: { form: 'toad', pattern: 'spots', sac: 1.2, tailLen: .55, crest: .9, warts: .3, legs: .8, girth: 1.1, eyeSize: 1.2, gills: 0, lure: 0 },
    seaglasshopper: { form: 'frog', pattern: 'stripes', legs: 1.4, web: 1.5, girth: .85, eyeSize: 1.4, snout: .7, tailLen: 0, crest: 0, warts: 0, sac: 0, gills: 0 },
    gloamtoad: { form: 'toad', pattern: 'blotch', warts: 1.1, girth: 1.3, eyeSize: .8, legs: .8, tailLen: 0, crest: 0, sac: 0, gills: 0, glow: .2 },
    lanternfrog: { form: 'frog', pattern: 'spots', lure: 1.1, glow: .4, girth: .9, eyeSize: 1.5, legs: 1.1, tailLen: 0, crest: 0, warts: 0, sac: 0, gills: 0 },
    lilyking: { form: 'frog', pattern: 'blotch', girth: 1.4, warts: .5, eyeSize: 1.4, legs: 1.1, web: 1.3, tailLen: 0, crest: 0, sac: 0, gills: 0 },
    lanternnewt: { form: 'newt', pattern: 'spots', lure: 1, glow: .4, crest: .6, tailLen: 1, gills: 0, warts: 0 },
    honeygill: { form: 'axolotl', pattern: 'spots', gills: 1.2, arms: 1.5, web: 1.5, tailLen: .8, crest: .9, girth: 1.3, warts: 0 },
    fernfrill: { form: 'axolotl', pattern: 'stripes', gills: 1.6, tailLen: 1, crest: .8, warts: 0 },
    burrtail: { form: 'newt', pattern: 'bands', tailLen: 1.2, crest: 1.3, warts: .6, gills: 0 },
    pollenmote: { form: 'newt', pattern: 'stripes', tailLen: 1, crest: .5, girth: .9, gills: 0, warts: 0 },
    barkbelly: { form: 'newt', pattern: 'bands', warts: 1, girth: 1.4, tailLen: .9, crest: .3, gills: 0 },
    pondcrown: { form: 'axolotl', pattern: 'spots', gills: 1.1, crest: 1, tailLen: 1, warts: 0 },
    tidelily: { form: 'axolotl', pattern: 'plain', gills: 1.5, crest: .7, tailLen: .9, eyeSize: 1.2, warts: 0 },
    brineorchid: { form: 'axolotl', pattern: 'marble', gills: 1.4, crest: 1.2, tailLen: 1.1, warts: 0 },
    windnewt: { form: 'newt', pattern: 'stripes', arms: 1.6, legs: 1.2, tailLen: 1.3, crest: .6, girth: .85, gills: 0, warts: 0 },
    emberwisp: { form: 'newt', pattern: 'spots', glow: .8, lure: .8, tailLen: 1.4, crest: .4, girth: .85, density: .6, scale: 1.3, gills: 0, warts: 0 },
    mistnewt: { form: 'newt', pattern: 'marble', tailLen: 1.1, crest: .9, girth: .9, gills: 0, warts: 0 },
    ranyi: { form: 'newt', pattern: 'bands', tailLen: 1.3, crest: 1.2, girth: 1.1, snout: .9, eyeSize: .7, gills: 0, warts: 0 },
    dagonet: { form: 'frog', pattern: 'blotch', eyeSize: 2, tailLen: .5, crest: .8, girth: 1.2, legs: 1.2, web: 1.5, glow: .3, warts: .4, sac: 0, gills: 0 },
    thumper: { form: 'mantis', pattern: 'blotch', claws: 1.3, flaps: 1.3, antennae: .7, eyeSize: 1.7, stalk: 1.5, fan: 1.2, curl: .15, rostrum: .3, spines: 0, lopsided: 0, scale: .7, density: 1.2, glow: 0 },
    trenchlouse: { form: 'isopod', pattern: 'bands', claws: 0, antennae: 1.1, rostrum: 0, girth: 1.1, eyeSize: 1.5, curl: .1, legs: 1, flaps: 0, spines: 0, lopsided: 0, glow: .25 },
    frostkrill: { form: 'shrimp', pattern: 'spots', girth: .8, claws: 0, antennae: 1.1, rostrum: .5, feet: 1.5, legs: 1.2, eyeSize: 1.8, curl: .3, flaps: 0, spines: 0, lopsided: 0, glow: .35, density: .7 },
    mossback: { form: 'green', pattern: 'moss', growthKind: 'moss', growth: .9, rimPale: .4, ridge: .3 },
    cairnback: { form: 'loggerhead', pattern: 'plates', growthKind: 'stones', growth: 1.3, dome: 1, headSize: 1.2, rimPale: .3, glow: .35 },
    hearthback: { form: 'loggerhead', pattern: 'plates', growthKind: 'moss', growth: .9, glow: .4, dome: 1.1 },
    clovershell: { form: 'green', pattern: 'plates', growthKind: 'moss', growth: .6, shellW: 1.15, shellL: .9, eyeSize: 1.4, headSize: 1.2 },
    rootshoe: { form: 'snapper', pattern: 'moss', growthKind: 'moss', growth: .7, rimSpikes: .5, tailLen: 1.2 },
    mossmunch: { form: 'loggerhead', pattern: 'moss', growthKind: 'moss', growth: 1.1, headSize: 1.4, beak: 1.3 },
    mosslantern: { form: 'green', pattern: 'rings', growthKind: 'moss', growth: .6, lure: 1.1, glow: .4 },
    pebbleback: { form: 'green', pattern: 'mottle', growthKind: 'stones', growth: .9, shellW: 1.15 },
    knotfin: { form: 'green', pattern: 'rays', growthKind: 'anemone', growth: .7, flipper: 1.4, hind: 1.2 },
    tombshell: { form: 'loggerhead', pattern: 'rings', growthKind: 'stones', growth: 1, glow: .4, dome: 1.1, ridge: .8 },
    greendrifter: { form: 'green', pattern: 'rays', growthKind: 'none', growth: 0, rimPale: .6, ridge: .2, rimSpikes: 0 },
    hawkbill: { form: 'hawksbill', pattern: 'mottle', growthKind: 'moss', growth: .5, rimSpikes: 1.2, beak: 1.3, ridge: .7, density: 1.3 },
    snapjaw: { form: 'snapper', pattern: 'moss', growthKind: 'moss', growth: .6, ridge: 1.1, rimSpikes: 1.2, tailLen: 1.5, headSize: 1.3, beak: 1.4, rimPale: .15 },
    miresnapper: { form: 'snapper', pattern: 'moss', growthKind: 'moss', growth: 1.2, ridge: 1.3, rimSpikes: 1.3, tailLen: 1.7, headSize: 1.45, beak: 1.5, rimPale: .1 },
    mossjaw: { form: 'snapper', pattern: 'moss', growthKind: 'moss', growth: 1.6, ridge: 1.5, rimSpikes: 1.5, tailLen: 1.8, headSize: 1.55, beak: 1.6, rimPale: .08, dome: 1.1 },
    pancake: { form: 'softshell', pattern: 'rings', growthKind: 'none', growth: 0, rimPale: .6, neck: 1.4, outline: .3 },
    leatherback: { form: 'leatherback', pattern: 'ridges', growthKind: 'none', growth: 0, flipper: 1.25, ridge: 1, rimPale: .1, rimSpikes: 0, outline: .4 },
    xuangui: { form: 'loggerhead', pattern: 'rings', growthKind: 'none', growth: 0, dome: 1.2, ridge: .9, tailLen: 1.6, rimSpikes: .5, glow: .3 },
    bogwhelk: { form: 'whelk', pattern: 'flames', ribs: .6, girth: 1.1 },
    stairnautilus: { form: 'nautilus', pattern: 'tiger', ribs: .5, coil: 1.1 },
    spiralking: { form: 'ammonite', pattern: 'ribbed', ribs: 1, coil: 1.2, hood: 1.4, arms: 1.4, glow: .4 },
    reedcaiman: { form: 'caiman', pattern: 'bands', girth: 1, snoutLen: .95, snoutW: 1.1, jaw: .9, scutes: 1, crest: 1, brow: 1.3, knob: 0, neck: .3, legs: 1, claws: .6, tongue: 0, moss: .5, eyeSize: 1.5, tailLen: 1.05, glow: 0 },
  };
  // How each plan swims. wave: [waves along the body, sway at the head, sway at the tail, 0 sideways / 1 up-down / 2 none].
  // stride: body lengths gained per beat. idle: beats per second when hanging still.
  const GAITS = {
    fish: { wave: [5.6, .012, .125, 0], stride: .62, idle: .55 }, shark: { wave: [5.0, .015, .135, 0], stride: .8, idle: .4 },
    whale: { wave: [4.4, .008, .11, 1], stride: .9, idle: .22 }, eel: { wave: [10.5, .03, .105, 0], stride: .42, idle: .5 },
    ray: { wave: [0, 0, 0, 2], wing: [5.2, .30, 2.4], stride: .9, idle: .35 }, turtle: { wave: [0, 0, 0, 2], stride: .8, idle: .28, limbs: 1 },
    crab: { wave: [0, 0, 0, 2], stride: .35, idle: 0, limbs: 1, walker: true }, croc: { wave: [8.0, .006, .13, 0], stride: .6, idle: .25 },
    jelly: { wave: [0, 0, 0, 2], stride: .5, idle: .45, pulse: .24 }, squid: { wave: [0, 0, 0, 2], wing: [9, .22, 5], stride: .9, idle: .6, pulse: .12 },
    shrimp: { wave: [3, 0, .03, 1], stride: .3, idle: 1.4, limbs: 1 }, star: { wave: [0, 0, 0, 2], stride: .2, idle: .12, limbs: 1, walker: true },
    frog: { wave: [0, 0, 0, 2], stride: 1.1, idle: .3, limbs: 1 }, newt: { wave: [7.5, .02, .12, 0], stride: .55, idle: .45 },
    slug: { wave: [9, .01, .02, 1], wing: [16, .12, 9], stride: .25, idle: .5, walker: true }, nautilus: { wave: [0, 0, 0, 2], stride: .6, idle: .5, pulse: .05 },
    clam: { wave: [0, 0, 0, 2], stride: .45, idle: .15, limbs: 1 }, pad: { wave: [0, 0, 0, 2], stride: 1, idle: 0 },
urchin: { wave: [0, 0, 0, 2], stride: .2, idle: .3, limbs: 1, walker: true },
    robot: { wave: [0, 0, 0, 2], stride: .45, idle: .07, limbs: 1, walker: true },
  };

  function create(T, kit) {
    const linear = hex => { const c = new T.Color(hex); return [c.r, c.g, c.b]; };
    const hsl = (h, s, l) => { const c = new T.Color().setHSL(((h % 1) + 1) % 1, s, l); return [c.r, c.g, c.b]; };

    // ---- geometry writer ----
    function writer() {
      const pos = [], col = [], hinge = [], axis = [], beat = [], glow = [], flex = [], index = [];
      let joint = { hinge: [0, 0, 0], axis: [0, 0, 0], beat: [0, 1, 0, 0] };
      const v = (p, c, g = 0, f = 0) => {
        pos.push(p[0], p[1], p[2]); col.push(c[0], c[1], c[2]); glow.push(c[3] || g); flex.push(f);
        hinge.push(...joint.hinge); axis.push(...joint.axis); beat.push(...joint.beat);
        return pos.length / 3 - 1;
      };
      const quad = (a, b, c, d) => index.push(a, b, c, a, c, d);
      // Everything written inside turns about `hinge` on `axis` (its length is the swing in radians).
      // beat: [phase, beats per stroke, lag per unit length (makes soft parts trail), how far it folds when tucked].
      const part = (hingeAt, axisBy, beatBy, fn) => { const old = joint; joint = { hinge: hingeAt, axis: axisBy, beat: beatBy }; fn(); joint = old; };
      // A body lofted through stations [x, y, half width, height above, height below].
      const loft = (stations, paint, ring = 14, flexAt) => {
        // The body is cut into flat planes like the rocks and the hull: a few stations and a many-sided section carry the
        // shape, and the fine vertices only lie on those planes to carry the paint. Each corner is chipped a little, the same
        // on both sides.
        const n = stations.length - 1, K = ring <= 10 ? ring : ring >= 24 ? 10 : 8, m = Math.max(1, Math.round(n / clamp(Math.round(n / 3.2), 4, 11)));
        const chipAt = (i, k) => { const h = Math.sin((i + 1) * 91.7 + Math.min(k, K - k) * 37.3 + n * 5.1) * 43758.5453; return 1 + (h - Math.floor(h) - .5) * (i === 0 || i >= n ? 0 : .13); };
        const corner = (i, k) => { const s = stations[i], th = k / K * TAU, cy = Math.cos(th), c = chipAt(i, k % K); return [s[0], s[1] + (cy > 0 ? s[3] : (s[4] ?? s[3])) * cy * c, s[2] * Math.sin(th) * c]; };
        const rows = stations.map((s, i) => {
          const u = i / n, row = [], a = Math.min(Math.floor(i / m) * m, n), b = Math.min(a + m, n), t = b > a ? (i - a) / (b - a) : 0;
          for (let j = 0; j <= ring; j++) {
            const th = j / ring * TAU, f = j / ring * K, k = Math.min(K - 1, Math.floor(f)), w = f - k;
            const p00 = corner(a, k), p01 = corner(a, k + 1), p10 = corner(b, k), p11 = corner(b, k + 1);
            const p = [0, 1, 2].map(q => (p00[q] * (1 - w) + p01[q] * w) * (1 - t) + (p10[q] * (1 - w) + p11[q] * w) * t);
            row.push(v(p, paint(u, th, p), 0, flexAt ? flexAt(u) : 0));
          }
          return row;
        });
        for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < ring; j++) quad(rows[i][j], rows[i + 1][j], rows[i + 1][j + 1], rows[i][j + 1]);
      };
      const surf = (fn, ns, nt, paint, flexAt) => {
        const rows = [];
        for (let i = 0; i <= ns; i++) {
          const row = [];
          for (let j = 0; j <= nt; j++) { const s = i / ns, t = j / nt, p = fn(s, t); row.push(v(p, paint(s, t, p), 0, flexAt ? flexAt(s, t) : 0)); }
          rows.push(row);
        }
        for (let i = 0; i < ns; i++) for (let j = 0; j < nt; j++) quad(rows[i][j], rows[i + 1][j], rows[i + 1][j + 1], rows[i][j + 1]);
      };
      const tube = (points, radius, paint, ring = 5, flat = 1) => {
        const rows = points.map((p, i) => {
          const t = i / (points.length - 1);
          const dir = unit(sub(points[Math.min(points.length - 1, i + 1)], points[Math.max(0, i - 1)]));
          const side = unit(cross(dir, Math.abs(dir[1]) > .9 ? [0, 0, 1] : [0, 1, 0])), up = cross(side, dir);
          const r = radius(t), row = [];
          for (let j = 0; j <= ring; j++) {
            const a = j / ring * TAU;
            row.push(v(add(p, add(mul(side, Math.cos(a) * r), mul(up, Math.sin(a) * r * flat))), paint(t, a)));
          }
          return row;
        });
        for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < ring; j++) quad(rows[i][j], rows[i + 1][j], rows[i + 1][j + 1], rows[i][j + 1]);
      };
      const ball = (c, r, colour, g = 0, n = 6) => surf((s, t) => {
        const a = s * TAU, b = t * Math.PI;
        return [c[0] + Math.cos(a) * Math.sin(b) * r[0], c[1] + Math.cos(b) * r[1], c[2] + Math.sin(a) * Math.sin(b) * r[2]];
      }, n + 2, n, () => [colour[0], colour[1], colour[2], g]);
      const finish = () => {
        const g = new T.BufferGeometry();
        g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
        g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
        g.setAttribute('aHinge', new T.Float32BufferAttribute(hinge, 3));
        g.setAttribute('aAxis', new T.Float32BufferAttribute(axis, 3));
        g.setAttribute('aBeat', new T.Float32BufferAttribute(beat, 4));
        g.setAttribute('aGlow', new T.Float32BufferAttribute(glow, 1));
        g.setAttribute('aFlex', new T.Float32BufferAttribute(flex, 1));
        g.setIndex(index);
        // Flat planes that catch the light one by one: no smoothed normals.
        const f = g.toNonIndexed(); g.dispose();
        f.computeVertexNormals();
        return f;
      };
      return { v, quad, part, loft, surf, tube, ball, finish };
    }
    // Smooth stations through a few control rows.
    function spline(rows, count) {
      rows = rows.map(r => [r[0], r[1], r[2], r[3], r[4] ?? r[3]]);
      const out = [];
      for (let k = 0; k < count; k++) {
        const f = k / (count - 1) * (rows.length - 1), i = Math.min(rows.length - 2, Math.floor(f)), t = f - i;
        const p0 = rows[Math.max(0, i - 1)], p1 = rows[i], p2 = rows[i + 1], p3 = rows[Math.min(rows.length - 1, i + 2)];
        out.push(p1.map((_, n) => {
          const value = .5 * (2 * p1[n] + (p2[n] - p0[n]) * t + (2 * p0[n] - 5 * p1[n] + 4 * p2[n] - p3[n]) * t * t + (3 * p1[n] - p0[n] - 3 * p2[n] + p3[n]) * t * t * t);
          return n >= 2 ? Math.max(.0015, value) : value;
        }));
      }
      return out;
    }

    // ---- skin ----
    // Markings are hard-edged, the way a print is cut: one mark colour, a second colour, and a pale belly with a clean line.
    function skin(P, o, rnd) {
      const all = ['tiger', 'rings', 'grid', 'saddle', 'koi', 'bands', 'lines', 'dots', 'mask', 'scales', 'blotch', 'spots', 'tiger', 'rings'];
      const kind = o.mark || all[Math.floor(rnd() * all.length)];
      const freq = 4 + Math.floor(rnd() * 5), shift = rnd() * 40, lit = o.glowspots ? 1.5 : 0;
      const cap = rnd() < .45, capTone = rnd() < .5 ? P.dark : P.accent, belly = .3 + rnd() * .14, flip = rnd() < .5;
      const A = flip ? P.dark : P.accent, B = flip ? P.accent : P.dark;
      const hard = (a, v) => sm(a - .045, a + .045, v);
      const cells = (u, th, nu, nt) => { const x = u * nu + shift, ix = Math.floor(x), y = th / TAU * nt + (ix & 1) * .5; return [x - ix - .5, y - Math.floor(y) - .5]; };
      return (u, th) => {
        const top = .5 + .5 * Math.cos(th);
        const on = hard(belly + Math.sin(u * 19 + shift) * .03, top);
        let c = mix(P.base, P.dark, sm(.75, 1, top) * .3), m = 0, m2 = 0, ml = 0;
        if (kind === 'tiger') m = hard(.2, Math.sin(u * freq * TAU + Math.sin(th * 2) * 1.3 + shift));
        else if (kind === 'stripes') m = hard(.3, Math.sin(u * freq * TAU));
        else if (kind === 'bands') { const v = Math.sin(u * TAU * 2.5 + shift); m2 = hard(.45, v); m = hard(.22, v) - m2; }
        else if (kind === 'rings') { const f = cells(u, th, 7, 5), d = Math.hypot(f[0], f[1]); m2 = hard(.2, d) * (1 - hard(.36, d)); m = 1 - hard(.1, d); }
        else if (kind === 'grid') { const f = cells(u, th, 9, 7), d = Math.hypot(f[0], f[1]); ml = Math.max(1 - hard(.13, d), hard(.43, Math.max(Math.abs(f[0]), Math.abs(f[1])))); }
        else if (kind === 'saddle') { const v = Math.sin(u * TAU * 3 + shift); m = hard(.62, top) * hard(.1, v); m2 = hard(.54, top) * hard(-.08, v) - m; }
        else if (kind === 'koi') { m2 = hard(.5, noise(u * 3.4 + shift, th * 1.2 + shift)); m = hard(.63, noise(u * 5 + shift * 2, th * 1.6)); }
        else if (kind === 'lines') m = hard(.55, Math.abs(Math.sin(th * 3.5)));
        else if (kind === 'dots') { const d = Math.abs(u * 14 - Math.floor(u * 14) - .5); m2 = (1 - hard(.24, d)) * Math.max(1 - hard(.07, Math.abs(top - .58)), 1 - hard(.06, Math.abs(top - .86))); }
        else if (kind === 'mask') { m = Math.max(1 - hard(.06, Math.abs(u - .1)), 1 - hard(.05, Math.abs(u - .86))); m2 = 1 - hard(.03, Math.abs(u - .21)); }
        else if (kind === 'scales') m = (1 - hard(.14, Math.abs(Math.sin(u * 30 + th * 4)) * Math.abs(Math.sin(u * 30 - th * 4)))) * .7;
        else if (kind === 'blotch') { const v = noise(u * 5 + shift, th * 1.7 + shift); m = hard(.57, v); m2 = hard(.48, v) - m; }
        else if (kind === 'spots') m = hard(.68, noise(u * 16 + shift, th * 3.2));
        else if (kind === 'mottle') m = noise(u * 8 + shift, th * 2.4) * .7;
        m = clamp(m, 0, 1); m2 = clamp(m2, 0, 1);
        c = mix(c, B, m2 * .92);
        c = mix(c, A, m * .95);
        c = mix(c, P.light, ml * .9);
        if (cap) c = mix(c, capTone, hard(.62, top) * (1 - hard(.2, u)) * .85);
        c = mix(P.light, c, on);
        let g = 0;
        if (lit) {
          const d = Math.abs(u * 11 - Math.floor(u * 11) - .5);
          g = lit * on * Math.max(flip ? m2 : m, ml, (1 - hard(.2, d)) * (1 - hard(.06, Math.abs(top - .5))));
          if (g > .1) c = mix(c, P.accent, Math.min(1, g));
        }
        return g > .02 ? [c[0], c[1], c[2], g] : c;
      };
    }
    const flat = colour => () => colour;
    // Fins: rays fanning from the root, body colour running out to the accent, often a pale band at the edge.
    function finSkin(P, o, rnd) {
      const rays = 5 + Math.floor(rnd() * 5), tip = rnd() < .5 ? P.light : P.accent, root = mix(P.base, P.accent, .35 + rnd() * .5), band = rnd() < .65, lit = o.glowspots ? 1.2 : 0;
      return (q, t) => {
        let c = mix(root, P.accent, sm(.1, .9, t) * .75);
        c = mix(c, P.dark, sm(.1, -.1, Math.sin(q * rays * TAU)) * .45 * sm(.1, .5, t));
        const edge = band ? sm(.7, .8, t) : 0;
        c = mix(c, tip, edge);
        return lit ? [c[0], c[1], c[2], edge * lit] : c;
      };
    }

    // ---- shared parts ----
    // Eyes are what gives an animal a face: a bright iris, a dark pupil looking up and out, one white spark.
    function eyes(w, P, x, y, z, r0) {
      const r = r0 * 1.65, iris = P.eye || [1, .5, .12];
      for (const s of [1, -1]) {
        w.ball([x, y, z * s], [r, r, r], iris, .55, 6);
        w.ball([x + r * .15, y + r * .32, z * s + r * .5 * s], [r * .6, r * .6, r * .6], [.012, .012, .02], 0, 5);
        w.ball([x + r * .45, y + r * .78, z * s + r * .62 * s], [r * .2, r * .2, r * .2], [1, 1, 1], .9, 3);
      }
    }
    // A fin: a sheet from a root chord outward, hinged at the root.
    function fin(w, a, b, out, len, paint, { sweep = 0, axis, beat = [0, 1, 4, 0], shape = s => Math.sin(Math.PI * Math.min(1, s * 1.15)) ** .7, ns = 10, nt = 4 } = {}) {
      const mid = mul(add(a, b), .5);
      w.part(mid, axis || [0, 0, 0], beat, () => w.surf((s, t) => {
        const root = add(a, mul(sub(b, a), s)), reach = len * shape(s) * t;
        return add(add(root, mul(out, reach)), mul(unit(sub(a, b)), sweep * t * t * len));
      }, ns, nt, paint));
    }
    function lure(w, P, from, to, r) {
      const midp = add(mul(add(from, to), .5), [0, r * 2, 0]);
      w.part(from, [0, 0, .25], [0, .5, 6, 0], () => {
        w.tube([from, midp, to], () => r * .22, flat(P.dark), 4);
        w.ball(to, [r, r, r], P.accent, 2.4);
      });
    }
    function whiskers(w, P, x, z, len, n = 2) {
      for (const s of [1, -1]) for (let k = 0; k < n; k++) {
        const a = [x, -.01, z * s], out = .5 + k * .5;
        w.part(a, [0, .3 * s, 0], [k, .5, 9, 0], () => w.tube([a, add(a, [-len * .3, -.01, s * len * out * .5]), add(a, [-len * .75, -.02, s * len * out * .8]), add(a, [-len, -.01, s * len * out])],
          t => .006 * (1 - t * .8), flat(P.light), 4));
      }
    }

    // Things that live on a slow animal's back: coral, sponges, anemones, moss, stones, crystal, ice.
    function grow(w, P, kind, at, n, size, rnd) {
      const tones = [[1, .32, .36], [1, .58, .2], [.96, .42, .74], [.62, .42, .96], [.2, .8, .75]];
      const tone = kind === 'coral' || kind === 'anemone' || kind === 'sponge' ? tones[Math.floor(rnd() * tones.length)] : P.accent;
      const twig = (a, dir, len, rad, depth) => {
        const b = add(a, mul(dir, len));
        w.tube([a, b], t => rad * (1 - t * .3), t => mix(tone, [1, 1, 1], t * (depth ? .12 : .5)), 5);
        if (depth > 0) for (let q = 0; q < 2 + (rnd() < .5 ? 1 : 0); q++) twig(b, unit([dir[0] + (rnd() - .5) * 1.7, dir[1] + .35, dir[2] + (rnd() - .5) * 1.7]), len * .72, rad * .72, depth - 1);
        else w.ball(b, [rad * 1.25, rad * 1.25, rad * 1.25], mix(tone, [1, 1, 1], .55), .2, 3);
      };
      for (let k = 0; k < n; k++) {
        const p = at(rnd(), rnd()), r = size * (.6 + rnd() * .8);
        if (kind === 'coral') twig(p, unit([(rnd() - .5) * .5, 1, (rnd() - .5) * .5]), r * 1.5, r * .3, 2);
        else if (kind === 'sponge') {
          const top = add(p, [(rnd() - .5) * r, r * (1.6 + rnd()), (rnd() - .5) * r]);
          w.tube([p, top], t => r * (.42 + t * .2), t => mix(mul(tone, .55), tone, t), 7);
          w.ball(top, [r * .45, r * .12, r * .45], mul(tone, .16), 0, 4);
        } else if (kind === 'anemone') {
          w.ball(p, [r * .7, r * .5, r * .7], mul(tone, .6), 0, 5);
          for (let q = 0; q < 9; q++) {
            const a = q / 9 * TAU, root = add(p, [Math.cos(a) * r * .4, r * .3, Math.sin(a) * r * .4]);
            w.part(root, [Math.sin(a) * .4, 0, -Math.cos(a) * .4], [q * 1.7, .6, 8, 0], () => w.tube([root, add(root, [Math.cos(a) * r * .5, r * .9, Math.sin(a) * r * .5]), add(root, [Math.cos(a) * r * 1.1, r * 1.5, Math.sin(a) * r * 1.1])],
              t => r * .14 * (1 - t * .5), t => [...mix(tone, [1, 1, 1], t * .7), .15 + t * .4], 4));
          }
        } else if (kind === 'crystal' || kind === 'ice') {
          const lit = kind === 'crystal' ? 1.3 : .12, c0 = kind === 'ice' ? [.75, .9, 1] : P.accent;
          for (let q = 0; q < 3; q++) {
            const d = unit([(rnd() - .5) * 1.2, 1, (rnd() - .5) * 1.2]);
            w.tube([p, add(p, mul(d, r * (1.4 + rnd() * 1.6)))], t => r * .36 * (1 - t * .9), t => [...mix(mul(c0, .6), [1, 1, 1], t * .6), lit], 4);
          }
        } else if (kind === 'stones') w.ball(add(p, [0, r * .4, 0]), [r, r * 1.2, r], mix([.36, .38, .36], [.62, .62, .56], rnd()), 0, 4);
        else {
          w.ball(add(p, [0, r * .3, 0]), [r, r * .7, r], mix([.08, .26, .08], [.3, .46, .12], rnd()), 0, 5);
          if (rnd() < .6) for (let q = 0; q < 3; q++) {
            const lean = [(rnd() - .5) * r, r * 1.3, (rnd() - .5) * r];
            w.part(p, [.3, 0, 0], [q, .5, 6, 0], () => w.tube([p, add(p, lean), add(p, [-r * .8, r * 2.2, lean[2] * 1.4])], t => r * .16 * (1 - t * .6), t => mix([.1, .3, .08], [.45, .6, .15], t), 4, .3));
          }
        }
      }
    }

    const plans = {};
    // Fish, and the sharks built on the same frame. Heads are big and blunt, fins are large: a drawing of a fish, not a cast of one.
    plans.fish = (w, P, o, rnd) => {
      const shark = o.shark, needle = o.needle, puffer = o.puffer;
      const build = shark || needle || puffer || o.disc ? 'plain' : ['plain', 'deep', 'chunky', 'bump', 'long', 'hump', 'deep', 'chunky'][Math.floor(rnd() * 8)];
      let hw = puffer ? .2 : needle ? .035 : shark ? .095 : .085 + rnd() * .05;
      let hh = puffer ? .2 : needle ? .04 : shark ? .1 : (o.disc ? .27 : .15 + rnd() * .07);
      if (build === 'deep') hh *= 1.5; else if (build === 'chunky') { hw *= 1.45; hh *= 1.15; } else if (build === 'long') { hh *= .62; hw *= .85; }
      const brow = build === 'bump' ? 1.6 : 1, blunt = !shark && !needle, arch = build === 'hump' ? hh * .5 : 0, taper = build === 'chunky' ? .62 : 1;
      const paint = skin(P, o, rnd), finTone = finSkin(P, o, rnd);
      const snout = needle ? .14 : 0;
      w.loft(spline([[.5 + snout, blunt ? -hh * .1 : 0, blunt ? hw * .3 : .004, blunt ? hh * .28 : .004], [.46, 0, hw * (shark ? .42 : .68) * (needle ? .5 : 1), hh * (blunt ? .66 : .45) * brow, hh * (blunt ? .6 : .45)],
        [.34, arch * .3, hw * .95, hh * .92 * brow + arch * .3, hh * .85], [.16, .005 + arch * .5, hw, hh + arch * .5, hh * .95],
        [-.06, .005 + arch * .3, hw * .86 * taper, hh * .9 * taper + arch * .2, hh * .8 * taper], [-.26, 0, hw * .42 * taper, hh * .5 * taper, hh * .42 * taper], [-.41, 0, Math.max(.016, hw * .15), hh * .22], [-.45, 0, .008, hh * .18]], 52), paint, 26);
      if (blunt && !puffer) {
        w.ball([.5, -hh * .14, 0], [.022, hh * .1, hw * .34], mix(P.light, P.accent, .35), 0, 5);
        for (const q of [1, -1]) w.tube([[.51, -hh * .13, hw * .2 * q], [.47, -hh * .2, hw * .56 * q], [.42, -hh * .3, hw * .8 * q]], t => .008 * (1 - t * .5), flat(mul(P.dark, .5)), 4);
        for (const q of [1, -1]) w.tube([[.27, hh * .5, hw * .99 * q], [.24, 0, hw * 1.03 * q], [.27, -hh * .5, hw * .93 * q]], () => .006, flat(mix(P.dark, P.base, .3)), 4);
      }
      // The ones that bite back: an underslung jaw and a row of teeth.
      if (o.fangs && blunt) {
        w.loft(spline([[.54, -hh * .3, .012, .012], [.5, -hh * .36, hw * .5, hh * .14], [.4, -hh * .44, hw * .62, hh * .16], [.33, -hh * .4, .02, .02]], 8), flat(mix(P.dark, P.base, .4)), 8);
        for (const s of [1, -1]) for (let k = 0; k < 4; k++) { const x = .52 - k * .035, z = hw * (.18 + k * .1) * s; w.tube([[x, -hh * .3, z], [x + .004, -hh * .3 + .05 - k * .006, z * .92]], t => .01 * (1 - t * .9), flat([.96, .94, .86]), 4); }
      }
      eyes(w, P, shark ? .4 : .385, hh * (shark ? .22 : .34) * brow, hw * (shark ? .55 : .76), puffer ? .03 : shark ? .012 + hw * .05 : .02 + hw * .09);
      // Tail fin: follows the body a quarter beat late and bends along its own length.
      const tails = { fork: [.55, 1], fan: [-.3, 1.1], lunate: [.85, 1.3], veil: [.1, 1.2] };
      const tailKind = tails[o.tail] ? o.tail : shark ? 'lunate' : ['fork', 'fan', 'lunate', 'veil', 'fork', 'fan'][Math.floor(rnd() * 6)];
      const fork = tails[tailKind][0], th = (o.tailTall || (shark ? .22 : .2 + rnd() * .1)) * tails[tailKind][1], lean = shark ? .12 : .45;
      const tl = tailKind === 'veil' ? .42 : shark ? .22 : .24 + rnd() * .09;
      w.part([-.41, 0, 0], [0, .42, 0], [-1.5, 1, 5, 0], () => {
        w.surf((q, t) => {
          const k = q * 2 - 1, up = k > 0 && shark ? 1.35 : 1;
          return [-.41 - t * tl * (1 - fork * (1 - Math.abs(k)) * .8) * up, k * t * th * up, k * t * th * lean];
        }, 14, 5, finTone);
        // A few carry streamers off the tail.
        if (!shark && !needle && rnd() < .28) for (const k of [1, -1]) w.tube([[-.41 - tl * .8, k * th * .8, k * th * lean * .8], [-.41 - tl * 1.7, k * th * .95, 0], [-.41 - tl * 2.8, k * th * .7, 0]],
          t => .009 * (1 - t * .7), t => [...mix(P.accent, P.light, t), o.glowspots ? 1 : 0], 4);
      });
      // Back fin.
      const dorsal = o.dorsal || (shark ? 'shark' : puffer || needle ? 'low' : ['low', 'sail', 'comb', 'comb', 'spines', 'low'][Math.floor(rnd() * 6)]);
      if (dorsal !== 'none') {
        const tall = dorsal === 'sail' ? hh * 1.5 : shark ? hh * 1.25 : dorsal === 'comb' ? hh * (.9 + rnd() * .5) : hh * (.55 + rnd() * .4);
        const a = shark ? [.12, hh * .95, 0] : [.26, hh * .9 * brow, 0], b = shark ? [-.06, hh * .9, 0] : [-.22, hh * .72, 0];
        if (dorsal === 'spines') {
          for (let k = 0; k < 8; k++) { const x = lerp(a[0], b[0], k / 7); w.tube([[x, hh * .8, 0], [x - .04, hh * .8 + tall * 1.7, (k % 2 - .5) * .06]], t => .011 * (1 - t), t => mix(P.accent, P.light, t), 4); }
          fin(w, a, b, unit([-.35, 1, .12]), tall * .8, finTone, { sweep: .2, axis: [.12, 0, 0], beat: [1, 1, 3, 0] });
        } else fin(w, a, b, unit([-.35, 1, .12]), tall, finTone, { sweep: shark ? .5 : .2, axis: [.12, 0, 0], beat: [1, 1, 3, 0], ns: dorsal === 'comb' ? 24 : 10,
          shape: shark ? q => (1 - q) ** .6 : dorsal === 'comb' ? q => Math.sin(Math.PI * Math.min(1, q * 1.1)) ** .5 * (.6 + .4 * Math.abs(Math.sin(q * Math.PI * 6))) : undefined });
      }
      // Breast fins scull; the big ones of gliders are held out like wings.
      const pl = o.wings ? .5 : shark ? .28 : puffer ? .12 : .2 + rnd() * .14;
      for (const s of [1, -1]) {
        fin(w, [.26, -hh * .25, hw * .8 * s], [.13, -hh * .3, hw * .92 * s], unit([-.4, shark || o.wings ? -.08 : -.16, s]), pl, finTone,
          { sweep: .25, axis: [-s * (o.wings ? .16 : shark ? .1 : .5), 0, 0], beat: [0, o.wings ? .5 : 1, 4, .8] });
        if (!shark && !needle) fin(w, [-.02, -hh * .7, hw * .4 * s], [-.1, -hh * .7, hw * .4 * s], unit([-.5, -.7, s * .6]), pl * .55, finTone, { axis: [-s * .3, 0, 0], beat: [2, 1, 4, .8] });
      }
      if (!needle && !puffer) fin(w, [-.14, -hh * .78, 0], [-.3, -hh * .45, 0], unit([-.45, -1, 0]), hh * (shark ? .4 : .55), finTone, { sweep: .2, axis: [.1, 0, 0], beat: [2.5, 1, 3, 0] });
      if (o.hammer) w.loft(spline([[.5, 0, .004, .01], [.47, 0, .2, .018], [.42, 0, .2, .02], [.38, 0, .05, .02]], 6), paint, 10);
      if (o.lure) lure(w, P, [.38, hh * .5, 0], [.62, hh * .9, 0], .034);
      if (o.whisk) whiskers(w, P, .46, hw * .3, .22, 2);
      if (puffer) for (let k = 0; k < 26; k++) {
        const a = rnd() * TAU, b = rnd() * Math.PI, d = [Math.cos(b) * .9, Math.sin(b) * Math.cos(a), Math.sin(b) * Math.sin(a)];
        w.tube([[.05 + d[0] * .19, d[1] * .18, d[2] * .18], [.05 + d[0] * .27, d[1] * .26, d[2] * .26]], t => .01 * (1 - t), flat(P.light), 3);
      }
      if (o.horn) w.tube([[.46, hh * .2, 0], [.62, hh * .5, 0]], t => .014 * (1 - t * .85), flat(P.light), 4);
      if (o.growth) grow(w, P, o.growth, (a, b) => [.25 - a * .4, hh * .85, (b - .5) * hw * .8], 4, .035, rnd);
    };
    plans.shark = (w, P, o, rnd) => plans.fish(w, P, { ...o, shark: true, mark: o.mark || 'plain' }, rnd);

    plans.whale = (w, P, o, rnd) => {
      const seal = o.seal, hw = seal ? .13 : .1 + rnd() * .03, hh = hw * (seal ? .8 : .95);
      const body = skin(P, { ...o, mark: o.mark || ['grid', 'blotch', 'saddle', 'mottle', 'grid', 'spots'][Math.floor(rnd() * 6)] }, rnd);
      const paint = (u, th) => { const c = body(u, th); return Math.cos(th) < -.15 && u < .55 ? mix(c, P.dark, sm(.5, .9, Math.sin(th * 14)) * .4) : c; };
      if (!seal) for (let k = 0; k < 7; k++) { const x = .44 - rnd() * .14, z = (rnd() - .5) * hw * 1.1, r = .008 + rnd() * .01; w.ball([x, hh * .62, z], [r, r, r], [.86, .85, .78], 0, 3); }
      w.loft(spline([[.5, -.01, .01, .01], [.46, 0, hw * .62, hh * .6], [.3, .005, hw * .98, hh], [.08, .01, hw, hh, hh * 1.05], [-.16, .005, hw * .7, hh * .78],
        [-.34, 0, hw * .3, hh * .36], [-.44, 0, hw * .13, hh * .14], [-.47, 0, .01, .008]], 76), paint, 40);
      eyes(w, P, .36, hh * .12, hw * .84, .013);
      const tone = (s, t) => mix(P.base, P.dark, .3 + t * .3);
      // Flukes lie flat and beat up and down behind the body's own wave.
      for (const s of [1, -1]) w.part([-.44, 0, 0], [0, 0, .45], [-1.5, 1, 4, 0], () => w.surf((a, t) => {
        const span = a * (seal ? .12 : .23);
        return [-.44 - t * (.1 + .05 * Math.sin(a * Math.PI)) - a * a * .05, 0, span * s * (0.15 + t * .85)];
      }, 6, 3, tone));
      const fl = o.wings ? .5 : seal ? .16 : .2 + rnd() * .1;
      for (const s of [1, -1]) fin(w, [.26, -hh * .45, hw * .8 * s], [.14, -hh * .45, hw * .9 * s], unit([-.5, -.12, s]), fl, tone, { sweep: .3, axis: [-s * (o.wings ? .4 : .22), 0, 0], beat: [.6, o.wings ? 1 : .5, 3, .6] });
      if (!seal && !o.smooth) fin(w, [-.08, hh * .95, 0], [-.18, hh * .85, 0], unit([-.6, 1, 0]), hh * .5, tone, { shape: s => (1 - s) ** .7 });
      if (o.horn) w.tube([[.48, 0, .02], [.86, .01, .03]], t => .012 * (1 - t * .85), (t, a) => mix(P.light, P.dark, .5 + .5 * Math.sin(t * 60 + a)), 5);
      if (o.stones) for (let k = 0; k < 9; k++) { const x = .28 - rnd() * .5, z = (rnd() - .5) * hw * 1.2, r = .02 + rnd() * .03; w.ball([x, hh * .95, z], [r, r * .8, r], mix(P.dark, [.4, .42, .4], .6), 0, 4); }
    };

    plans.eel = (w, P, o, rnd) => {
      const r = o.fatness || (.022 + rnd() * .014), head = o.bighead ? 2.6 : 1.35, paint = skin(P, { mark: o.rings ? 'stripes' : undefined, ...o }, rnd);
      w.loft(spline([[.5, 0, .004, .004], [.47, 0, r * head, r * head * .8], [.4, 0, r * head, r * head * .9], [.3, 0, r, r * 1.1], [0, 0, r, r * 1.15], [-.3, 0, r * .7, r], [-.48, 0, r * .25, r * .6], [-.5, 0, .003, .01]], 44), paint, 10);
      eyes(w, P, .45, r * head * .45, r * head * .7, .008 + r * .2);
      const tone = (s, t) => mix(P.accent, P.light, t * .6);
      // A ribbon fin down the whole back.
      w.surf((s, t) => [.34 - s * .84, r * 1.05 + t * r * (o.crest || 1.8) * Math.sin(Math.PI * Math.min(1, s * 1.1 + .05)), 0], 40, 1, tone);
      if (o.leafy) for (let k = 0; k < 9; k++) for (const s of [1, -1]) {
        const x = .34 - k * .09 - rnd() * .03, a = [x, 0, r * s];
        fin(w, add(a, [.025, 0, 0]), add(a, [-.025, 0, 0]), unit([-.4, .25, s]), .07 + rnd() * .05, (q, t) => mix(P.accent, P.light, t), { axis: [-s * .5, 0, 0], beat: [k * .9, .5, 6, 0], ns: 3, nt: 2 });
      }
      if (o.spines) for (let k = 0; k < 16; k++) { const x = .32 - k * .05; w.tube([[x, r, 0], [x - .03, r + .05, 0]], t => .007 * (1 - t), flat(P.light), 3); }
      if (o.lure) lure(w, P, [.44, r * head, 0], [.6, r * head + .04, 0], .02);
      if (o.whisk) whiskers(w, P, .48, r * .6, .12, 2);
    };

    plans.ray = (w, P, o, rnd) => {
      const span = o.span || (.34 + rnd() * .12), thick = .045, mode = Math.floor(rnd() * 4), shift = rnd() * 30;
      const paint = (u, th, p) => {
        if (Math.cos(th) <= 0) return P.light;
        const gx = p[0] * 8 + 40, ix = Math.floor(gx), gz = p[2] * 8 + 40 + (ix & 1) * .5, d = Math.hypot(gx - ix - .5, gz - Math.floor(gz) - .5);
        let c = mix(P.base, P.dark, sm(0, span, Math.abs(p[2])) * .3), g = 0;
        if (mode === 0) { c = mix(c, P.dark, 1 - sm(.24, .3, d)); c = mix(c, P.light, 1 - sm(.13, .18, d)); g = 1 - sm(.13, .18, d); }
        else if (mode === 1) c = mix(c, P.dark, sm(.2, .32, Math.sin(p[0] * 34 + Math.abs(p[2]) * 9)) * .85);
        else if (mode === 2) { const v = noise(p[0] * 6 + shift, p[2] * 6 + shift); c = mix(c, P.accent, sm(.47, .52, v) * .9); c = mix(c, P.dark, sm(.58, .63, v) * .9); }
        else c = mix(c, P.dark, sm(.1, .16, Math.abs(p[0] - .1)) * 0 + (1 - sm(.03, .06, Math.abs(Math.abs(p[2]) - span * .45))) * .9);
        const k = sm(span * .66, span * .98, Math.abs(p[2])) * .9;
        c = mix(c, P.accent, k);
        g = o.glowspots ? Math.max(g, k) * 1.2 : 0;
        return g > .02 ? [c[0], c[1], c[2], g] : c;
      };
      if (!o.horns) for (const q of [1, -1]) w.tube([[.43, 0, .04 * q], [.51, -.01, .06 * q]], t => .014 * (1 - t * .5), flat(P.light), 4, .5);
      w.loft(spline([[.5, 0, .006, .004], [.44, 0, .07, thick * .5], [.3, 0, span * .62, thick * .9], [.12, 0, span, thick, thick * .7], [-.06, 0, span * .78, thick * .8],
        [-.2, 0, span * .3, thick * .5], [-.28, 0, .03, thick * .3], [-.3, 0, .004, .004]], 44), paint, 48);
      eyes(w, P, .34, thick * .8, .06, .016);
      w.part([-.26, 0, 0], [0, .22, 0], [0, .5, 7, 0], () => w.tube([[-.26, 0, 0], [-.42, 0, 0], [-.6, 0, 0], [-.8, 0, 0]], t => .012 * (1 - t * .9), flat(P.dark), 4));
      if (o.horns) for (const s of [1, -1]) w.tube([[.42, 0, .05 * s], [.56, -.01, .08 * s]], t => .016 * (1 - t * .6), flat(P.dark), 4, .5);
      if (o.lure) lure(w, P, [.3, thick, 0], [.5, thick + .08, 0], .022);
    };

    plans.turtle = (w, P, o, rnd) => {
      const hw = .27, hh = o.flatshell ? .07 : .14;
      // Scutes: six-sided plates, pale in the middle, dark in the seams, with a pale rim round the whole shell.
      const shell = (u, th) => {
        const top = Math.cos(th);
        if (top <= 0) return P.light;
        const cu = u * 5.5, iu = Math.floor(cu), cv = th / TAU * 6 + (iu & 1) * .5, d = Math.max(Math.abs(cu - iu - .5), Math.abs(cv - Math.floor(cv) - .5));
        let c = mix(mix(P.accent, P.base, .35), P.base, sm(.05, .3, d));
        c = mix(c, P.dark, sm(.36, .45, d) * .9);
        return mix(c, P.light, sm(.3, .08, top) * .85);
      };
      w.loft(spline([[.3, 0, .01, .01], [.26, 0, hw * .62, hh * .5, .03], [.1, 0, hw * .98, hh, .05], [-.1, 0, hw, hh * .95, .05], [-.28, 0, hw * .6, hh * .5, .03], [-.34, 0, .01, .01]], 28), shell, 26);
      const hide = (t, a) => mix(P.light, mix(P.base, P.dark, .5), clamp(.5 + .5 * Math.sin(a) * .8 + sm(.55, .65, noise(t * 12, a * 2.5)) * .5, 0, 1));
      w.part([.26, 0, 0], [0, 0, .2], [0, .5, 0, 1], () => {
        w.tube([[.24, -.01, 0], [.33, 0, 0], [.42, .012, 0], [.5, .012, 0], [.555, 0, 0]], t => [.05, .055, .082, .07, .018][Math.round(t * 4)], hide, 10);
        w.ball([.55, -.012, 0], [.03, .024, .04], P.light, 0, 5);
        eyes(w, P, .47, .05, .066, .016);
      });
      for (const s of [1, -1]) {
        // Front flippers row together: down and back hard, then feathered forward.
        const paddle = (t, a) => mix(mix(P.base, P.dark, .3 + sm(.5, .6, noise(t * 11, a * 2.4)) * .6), P.light, sm(.3, 1, Math.abs(Math.cos(a))) * .5);
        const sh = [.19, -.02, hw * .72 * s];
        w.part(sh, [-s * .62, .3 * s, 0], [0, 1, 1.6, .9], () => w.tube([sh, [.2, -.02, hw * 1.25 * s], [.1, -.03, hw * 1.8 * s], [-.1, -.04, hw * 2.15 * s]],
          t => .012 + .066 * Math.sin(Math.PI * Math.min(1, t * .9 + .12)) ** .7, paddle, 8, .22));
        const hip = [-.24, -.02, hw * .5 * s];
        w.part(hip, [0, .3 * s, 0], [1.6, 1, 1, .9], () => w.tube([hip, [-.33, -.03, hw * .8 * s], [-.44, -.03, hw * .9 * s]], t => .01 + .04 * Math.sin(Math.PI * Math.min(1, t * .9 + .15)), paddle, 7, .22));
      }
      w.tube([[-.32, -.01, 0], [-.42, -.01, 0]], t => .018 * (1 - t), hide, 4);
      const kind = o.growth || (o.moss ? 'moss' : o.stones ? 'stones' : null);
      if (kind) grow(w, P, kind, (a, b) => { const x = (a - .5) * .42, z = (b - .5) * .34; return [x, hh * .92 - Math.abs(z) * .32 - Math.abs(x) * .12, z]; }, 7, .05, rnd);
      if (o.moss && kind !== 'moss') grow(w, P, 'moss', (a, b) => { const x = (a - .5) * .42, z = (b - .5) * .34; return [x, hh * .92 - Math.abs(z) * .32 - Math.abs(x) * .12, z]; }, 4, .04, rnd);
      if (o.lure) w.ball([0, hh * 1.25, 0], [.035, .035, .035], P.accent, 2);
    };

    plans.crab = (w, P, o, rnd) => {
      const long = o.long ? 1 : 0, body = long ? .16 : .25, len = .16 * (long ? .7 : 1);
      const shell = (u, th) => {
        const top = Math.cos(th);
        if (top <= 0) return P.light;
        let c = mix(P.base, P.dark, sm(.3, .9, top) * .25);
        c = mix(c, P.accent, sm(.58, .66, noise(u * 9 + 3, th * 4)) * .85);
        return mix(c, P.light, sm(.25, .05, top) * .7);
      };
      if (o.helmet) {
        w.loft(spline([[.3, 0, .01, .01], [.24, 0, .2, .07, .01], [.05, 0, .3, .11, .01], [-.1, 0, .26, .08, .01], [-.2, 0, .12, .04, .01], [-.24, 0, .01, .01]], 18), shell, 20);
        w.part([-.22, 0, 0], [0, .25, 0], [0, .5, 3, 0], () => w.tube([[-.22, .01, 0], [-.5, .01, 0]], t => .016 * (1 - t), flat(P.dark), 4));
        return;
      }
      w.loft(spline([[len, 0, .01, .01], [len * .8, 0, body * .7, .08, .03], [0, 0, body, .12, .04], [-len * .8, 0, body * .75, .08, .03], [-len, 0, .01, .01]], 16), shell, 18);
      const iris = P.eye || [1, .5, .12];
      for (const s of [1, -1]) {
        // Eyes on stalks, big enough to have a look in them.
        w.tube([[len * .7, .05, .06 * s], [len * .98, .15, .075 * s]], () => .012, flat(P.dark), 4);
        w.ball([len, .17, .075 * s], [.036, .042, .036], iris, .5, 6);
        w.ball([len + .016, .185, .08 * s], [.02, .024, .02], [.012, .012, .02], 0, 4);
        // Four walking legs a side, stepping in two alternating sets.
        for (let k = 0; k < 4; k++) {
          const x = len * (.5 - k * .42), root = [x, 0, body * .8 * s], reach = .5 - Math.abs(k - 1.5) * .03, lift = long ? .15 : .08;
          const step = (k % 2 ? Math.PI : 0) + (s > 0 ? 0 : Math.PI);
          w.part(root, [.25 * s, .5, 0], [step, 1, 0, .8], () => w.tube([root, [x + (.5 - k * .3) * .1, lift, lerp(body, reach, .55) * s], [x + (.5 - k * .3) * .16, -.1 - long * .05, reach * s]],
            t => (long ? .018 : .027) * (1 - t * .65), (t, a) => mix(mix(P.base, P.dark, sm(.1, -.1, Math.sin(t * 16)) * .5), P.light, sm(.7, 1, t)), 5));
        }
        // Claws; a fiddler has one far too big.
        const big = o.fiddler && s > 0 ? 2.1 : o.bigclaw ? 1.4 : 1, a = [len * .7, 0, body * .55 * s], e = [len + .1, .01, body * .75 * s], tip = [len + .2 * big, .02, body * .3 * s];
        w.part(a, [0, .28 * s, 0], [s, .23, 0, .7], () => {
          w.tube([a, e], () => .028, flat(P.base), 5);
          w.tube([e, mul(add(e, tip), .5), tip], t => .052 * big * (1 - t * .7), (t, q) => mix(P.accent, P.light, sm(.45, 1, t)), 7, .75);
          w.tube([e, add(tip, [0, .045 * big, .02 * s])], t => .02 * big * (1 - t * .8), flat(P.light), 4);
        });
      }
      if (o.shell) w.tube(Array.from({ length: 14 }, (_, k) => { const a = k * .75, r = .12 * (1 - k / 15); return [-.08 + Math.cos(a) * r * .5, .1 + k * .014, Math.sin(a) * r * .5]; }), t => .12 * (1 - t * .85), (t, a) => mix(P.light, P.dark, .5 + .5 * Math.sin(t * 40)), 8);
      else if (o.growth) grow(w, P, o.growth, (a, b) => [(a - .5) * len * 1.1, .11 - Math.abs(b - .5) * .06, (b - .5) * body * 1.2], long ? 3 : 5, long ? .05 : .075, rnd);
    };

    plans.croc = (w, P, o, rnd) => {
      const hw = .062, paint = (u, th) => {
        const top = Math.cos(th), ridge = sm(.5, .9, Math.sin(u * TAU * 16)) * sm(.6, 1, top);
        let c = top > -.1 ? mix(P.base, P.dark, sm(.4, .7, Math.sin(u * TAU * 4.5 + 1)) * .7 + noise(u * 20, th * 3) * .25) : P.light;
        return mix(c, P.accent, ridge * .5);
      };
      w.loft(spline([[.5, 0, .012, .008], [.47, 0, .026, .016], [.36, 0, .03, .02], [.3, 0, .05, .032], [.24, 0, .05, .03], [.12, 0, hw, .04], [-.04, 0, hw, .04],
        [-.14, 0, .04, .038], [-.3, 0, .02, .04], [-.46, 0, .006, .028], [-.5, 0, .002, .004]], 40), paint, 12);
      eyes(w, P, .31, .034, .03, .01);
      const leg = (t, a) => mix(P.base, P.dark, .4);
      // Swimming, a crocodile folds its legs along its sides and lets the tail do the work.
      for (const s of [1, -1]) for (const x of [.16, -.08]) {
        const root = [x, -.01, hw * .85 * s];
        w.part(root, [0, .3 * s, 0], [x * 20, .5, 0, 1], () => w.tube([root, [x - .05, -.02, (hw + .045) * s], [x - .11, -.02, (hw + .03) * s]], t => .015 * (1 - t * .4), leg, 5));
      }
      for (let k = 0; k < 18; k++) { const x = .1 - k * .032; w.tube([[x, .036, 0], [x - .012, .036 + .02 + (k > 6 ? .012 : 0), 0]], t => .009 * (1 - t), flat(P.accent), 3); }
    };

    // A keeper from the old world: stacked stone blocks under two centuries of moss, weed hanging off it like hair,
    // two hollow eyes with a light far back in each.
    plans.robot = (w, P, o, rnd) => {
      const moss = [.2, .36, .13], mossDark = [.11, .23, .09], stoneA = mix(P.base, [.55, .58, .55], .55), stoneB = mix(P.dark, [.3, .34, .34], .5);
      const box = (c, h, mossy = 1) => {
        const corner = (sx, sy, sz) => [c[0] + sx * h[0], c[1] + sy * h[1], c[2] + sz * h[2]];
        const tint = (p, top) => {
          const n = noise(p[0] * 31 + p[2] * 17, p[1] * 23), stone = mix(stoneA, stoneB, n);
          return top ? mix(moss, mossDark, n * .7) : mix(stone, moss, clamp((p[1] - c[1]) / h[1] * .5 + .1 + (n - .5) * .8, 0, 1) * mossy);
        };
        const face = (pts, top) => { const ids = pts.map(p => w.v(p, tint(p, top))); w.quad(ids[0], ids[1], ids[2], ids[3]); };
        face([corner(-1, 1, -1), corner(1, 1, -1), corner(1, 1, 1), corner(-1, 1, 1)], mossy > 0);
        face([corner(-1, -1, -1), corner(1, -1, -1), corner(1, -1, 1), corner(-1, -1, 1)], false);
        for (const sx of [-1, 1]) face([corner(sx, -1, -1), corner(sx, 1, -1), corner(sx, 1, 1), corner(sx, -1, 1)], false);
        for (const sz of [-1, 1]) face([corner(-1, -1, sz), corner(1, -1, sz), corner(1, 1, sz), corner(-1, 1, sz)], false);
      };
      const weed = (from, len, r = .008) => w.tube([from, [from[0] + (rnd() - .5) * .02, from[1] - len * .5, from[2] + (rnd() - .5) * .02], [from[0] + (rnd() - .5) * .03, from[1] - len, from[2]]], t => r * (1 - t * .7), t => mix(moss, mossDark, t), 3);
      // Hips, belly, chest: three blocks that do not quite line up.
      box([0, -.085, 0], [.085, .045, .13]);
      box([.008, .01, .006], [.1, .055, .15]);
      box([-.004, .1, -.004], [.108, .04, .165]);
      // The head: one great block, wider than it is tall, sitting straight on the shoulders.
      box([.012, .215, 0], [.125, .078, .135]);
      for (const s of [1, -1]) {
        w.ball([.132, .225, .055 * s], [.02, .034, .034], [.02, .03, .03], 0, 6);
        w.ball([.128, .225, .055 * s], [.01, .012, .012], [P.accent[0], P.accent[1], P.accent[2]], 2.4, 4);
      }
      // Moss heaped on the crown and shoulders, with things growing out of it.
      w.ball([0, .3, 0], [.12, .03, .13], moss, 0, 7);
      w.ball([-.04, .315, .05], [.06, .03, .06], mossDark, 0, 6);
      for (let k = 0; k < 7; k++) {
        const x = (rnd() - .5) * .18, z = (rnd() - .5) * .2, h = .03 + rnd() * .05;
        w.tube([[x, .31, z], [x + .01, .31 + h, z]], t => .004, () => mossDark, 3);
        w.ball([x + .012, .315 + h, z], [.014, .006, .009], [.3, .5, .18], 0, 4);
      }
      w.ball([.01, .345, -.06], [.012, .012, .012], [.95, .5, .2], 0, 4);
      // Weed hanging over the brow and off the jaw like a beard.
      for (let k = 0; k < 12; k++) weed([.128, .29 - rnd() * .03, (rnd() - .5) * .25], .07 + rnd() * .12);
      for (let k = 0; k < 8; k++) weed([(rnd() - .5) * .2, .14, (rnd() < .5 ? -1 : 1) * .137], .08 + rnd() * .1);
      for (const s of [1, -1]) {
        const sh = [0, .13, .215 * s], hip = [0, -.1, .07 * s];
        box([0, .125, .225 * s], [.075, .06, .062]);
        w.ball([0, .19, .225 * s], [.07, .022, .06], moss, 0, 6);
        // Arms of two blocks each, hanging past the knees, swinging from the shoulder against the legs.
        w.part(sh, [0, 0, .3], [s > 0 ? 0 : Math.PI, 1, 0, 0], () => {
          box([.004, .005, .232 * s], [.055, .062, .052]);
          box([.012, -.135, .236 * s], [.062, .075, .058]);
          for (let k = 0; k < 4; k++) weed([(rnd() - .5) * .1, .06, (.232 + (rnd() - .5) * .08) * s], .06 + rnd() * .1);
        });
        w.part(hip, [0, 0, .3], [s > 0 ? Math.PI : 0, 1, 0, 0], () => {
          box([0, -.165, .075 * s], [.062, .04, .058]);
          box([.01, -.245, .078 * s], [.075, .04, .066], .5);
        });
      }
      for (let k = 0; k < 9; k++) w.ball([(rnd() - .5) * .2, -.1 + rnd() * .2, (rnd() < .5 ? -1 : 1) * (.15 + rnd() * .02)], [.03, .014, .012], k % 2 ? moss : mossDark, 0, 4);
    };

    plans.jelly = (w, P, o, rnd) => {
      const R = .3, cx = .16, arms = o.arms || 10 + Math.floor(rnd() * 8);
      const bell = (s, t) => {
        const a = s * TAU, band = sm(-.1, .1, Math.sin(a * Math.max(4, Math.round(arms / 2)))), rim = sm(.78, .9, t);
        let c = mix(P.light, P.base, sm(.1, .6, t));
        c = mix(c, P.accent, band * sm(.2, .4, t) * .85);
        c = mix(c, P.dark, sm(.24, .14, t) * .75);
        const clover = sm(.09, .05, Math.abs(t - .32 - .07 * Math.sin(a * 4)));
        c = mix(c, P.light, clover);
        const dots = rim * sm(.3, .7, Math.sin(a * arms));
        c = mix(c, P.light, dots);
        if (o.eye) c = mix(c, [.03, .03, .05], sm(.2, .12, t));
        return [c[0], c[1], c[2], .08 + clover * .9 + dots * 1.2];
      };
      // The bell: its rim is what closes (aFlex), the crown hardly moves.
      w.surf((s, t) => { const a = s * TAU, b = t * 1.75; return [cx + Math.cos(a) * Math.sin(b) * R, .12 + Math.cos(b) * R * .62, Math.sin(a) * Math.sin(b) * R]; }, 20, 9, bell, (s, t) => t * t);
      for (let k = 0; k < arms; k++) {
        const a = k / arms * TAU, root = [cx + Math.cos(a) * R * .95, .1, Math.sin(a) * R * .95], len = .35 + rnd() * .35;
        w.part(root, [0, 0, .5], [rnd() * 6, 1, 7, 0], () => w.tube([0, 1, 2, 3, 4].map(q => [root[0] - q * len * .25, root[1] - q * .03 - q * q * .005, root[2] * (1 - q * .08)]), t => .008 * (1 - t * .7), t => [...mix(P.accent, P.light, t), .25], 4));
      }
      for (let k = 0; k < 4; k++) {
        const a = k / 4 * TAU + .4, root = [cx + Math.cos(a) * .07, .08, Math.sin(a) * .07];
        w.part(root, [0, 0, .35], [k, 1, 5, 0], () => w.tube([0, 1, 2, 3].map(q => [root[0] - q * .13, root[1] - q * .035, root[2] * (1 + q * .3)]), t => .03 * (1 - t * .6), t => [...mix(P.base, P.light, .5 + .5 * Math.sin(t * 30)), .2], 5));
      }
    };

    plans.squid = (w, P, o, rnd) => {
      const octo = o.octo, r = octo ? .13 : .075, arms = o.arms || 8, paint = skin(P, { mark: 'mottle', ...o }, rnd), reach = o.kraken ? .75 : octo ? .5 : .42;
      // It swims mantle first: the pointed end leads and the arms trail.
      w.loft(spline(octo ? [[.5, .02, .01, .01], [.42, .02, r * .9, r * .9], [.28, .02, r, r], [.12, 0, r * .6, r * .55], [.04, 0, r * .5, r * .45], [-.02, 0, .02, .02]]
        : [[.5, 0, .004, .004], [.36, 0, r * .6, r * .55], [.16, 0, r, r * .85], [.04, 0, r * .9, r * .8], [-.02, 0, r * .55, r * .5], [-.08, 0, r * .6, r * .5], [-.12, 0, .02, .02]], 18), paint, 12, u => Math.sin(u * Math.PI) * .9);
      eyes(w, P, octo ? .06 : -.06, r * .2, r * (octo ? .5 : .62), .02 + r * .1);
      if (!octo) for (const s of [1, -1]) fin(w, [.46, 0, .01 * s], [.24, 0, r * .8 * s], unit([.1, 0, s]), .13, (q, t) => mix(P.base, P.light, t * .6), { ns: 6, nt: 3 });
      for (let k = 0; k < arms + (octo ? 0 : 2); k++) {
        const club = k >= arms, a = k / arms * TAU + .2, root = [octo ? .02 : -.1, Math.sin(a) * r * .3, Math.cos(a) * r * .4];
        const len = club ? reach * 1.5 : reach * (.75 + rnd() * .4), spread = octo ? .55 : .16;
        w.part(root, [0, Math.cos(a) * .3, Math.sin(a) * .3], [k * 1.3, 1, 6, 1], () => w.tube([0, 1, 2, 3, 4, 5].map(q => {
          const t = q / 5;
          return [root[0] - t * len, root[1] + Math.sin(a) * spread * len * Math.sin(t * 2.4) * .4, root[2] + Math.cos(a) * spread * len * Math.sin(t * 2.4)];
        }), t => (club ? .012 + sm(.75, 1, t) * .02 : r * .22) * (1 - t * (club ? .2 : .85)), (t, q) => mix(P.base, Math.sin(q) < 0 ? P.light : P.dark, .35 + t * .3), 5));
      }
      if (o.lure) for (let k = 0; k < 6; k++) w.ball([.3 - k * .06, r * .7, (k % 2 - .5) * r], [.012, .012, .012], P.accent, 2, 4);
    };

    plans.shrimp = (w, P, o, rnd) => {
      const louse = o.louse, hw = louse ? .16 : .05, hh = louse ? .06 : .06;
      const paint = (u, th) => { const top = Math.cos(th), seg = sm(.2, 0, Math.abs(Math.sin(u * Math.PI * 9))); return mix(top > -.2 ? mix(P.base, P.accent, noise(u * 10, th) * .4) : P.light, P.dark, seg * .7); };
      w.loft(spline([[.42, .01, .008, .008], [.36, .02, hw * .7, hh * .7], [.18, .03, hw, hh], [-.05, .02, hw * .85, hh * .8], [-.25, -.01, hw * .55, hh * .5], [-.36, -.03, hw * .3, hh * .25], [-.4, -.035, .006, .006]], 22), paint, 10);
      eyes(w, P, .36, .05, hw * .6, .014);
      if (!louse) w.tube([[.4, .03, 0], [.52, .05, 0]], t => .008 * (1 - t), flat(P.dark), 3);
      w.part([-.38, -.03, 0], [0, 0, .4], [-1, 1, 4, 0], () => w.surf((s, t) => { const a = (s - .5) * 1.7; return [-.38 - t * .12 * Math.cos(a), -.03, Math.sin(a) * t * .12]; }, 6, 2, (s, t) => mix(P.accent, P.light, t)));
      for (const s of [1, -1]) {
        const a = [.38, .03, .02 * s];
        w.part(a, [0, .2 * s, .1], [s, .3, 7, 0], () => w.tube([a, [.3, .08, .12 * s], [.05, .1, .2 * s], [-.3, .08, .26 * s]], t => .005 * (1 - t * .7), flat(P.light), 3));
        // Swimmerets beat in a wave from back to front.
        for (let k = 0; k < (louse ? 7 : 5); k++) {
          const root = [.2 - k * (louse ? .08 : .09), -hh * .6, hw * .5 * s];
          w.part(root, [0, 0, .7], [k * .9, 1, 0, 0], () => w.tube([root, [root[0] - .02, root[1] - .06, root[2] + s * (louse ? .06 : .01)]], t => .008 * (1 - t * .5), flat(P.light), 3));
        }
      }
    };

    plans.star = (w, P, o, rnd) => {
      const n = o.arms || 5, paint = (t, a) => { const top = Math.sin(a) > 0; return top ? mix(mix(P.base, P.dark, t * .3), P.light, sm(.7, .8, noise(t * 14, a * 3)) * .8) : P.light; };
      w.ball([0, .02, 0], [.14, .05, .14], P.base, 0, 7);
      for (let k = 0; k < n; k++) {
        const a = k / n * TAU, d = [Math.cos(a), 0, Math.sin(a)];
        w.part(mul(d, .1), mul(cross(d, [0, 1, 0]), .28), [k * 1.9, 1, 3, 0], () =>
          w.tube([mul(d, .06), add(mul(d, .2), [0, .02, 0]), add(mul(d, .36), [0, .01, 0]), add(mul(d, .5), [0, 0, 0])], t => (n > 6 ? .05 : .075) * (1 - t * .8), paint, 6, .5));
      }
    };
    plans.urchin = (w, P, o, rnd) => {
      w.ball([0, .08, 0], [.2, .16, .2], P.dark, 0, 8);
      for (let k = 0; k < 46; k++) {
        const a = rnd() * TAU, b = rnd() * 1.7, d = [Math.cos(a) * Math.sin(b), Math.cos(b) * .8, Math.sin(a) * Math.sin(b)];
        w.part(add([0, .08, 0], mul(d, .18)), mul(unit(cross(d, [0, 1, .01])), .22), [rnd() * 6, 1, 0, 0], () => w.tube([add([0, .08, 0], mul(d, .17)), add([0, .08, 0], mul(d, .46))], t => .011 * (1 - t), t => mix(P.base, P.accent, t), 3));
      }
    };

    plans.frog = (w, P, o, rnd) => {
      const hw = .15, paint = skin(P, { mark: 'spots', ...o }, rnd);
      w.loft(spline([[.5, 0, .02, .02], [.44, 0, hw * .8, .07], [.28, .01, hw, .1], [.1, 0, hw * .85, .09], [0, 0, hw * .45, .05], [-.03, 0, .01, .01]], 14), paint, 14);
      for (const s of [1, -1]) { w.ball([.4, .08, .09 * s], [.04, .04, .04], P.base, 0, 5); w.ball([.42, .1, .1 * s], [.022, .022, .022], [.02, .02, .02], 0, 4); }
      const leg = (t, a) => mix(P.base, P.light, t * .5);
      for (const s of [1, -1]) {
        // The kick: both hind legs sweep back together, then fold slowly for the glide.
        const hip = [.04, 0, hw * .5 * s], knee = [-.08, 0, hw * 1.25 * s], heel = [-.28, 0, hw * .8 * s], toe = [-.5, 0, hw * 1.3 * s];
        w.part(hip, [0, -.42 * s, 0], [0, 1, 0, 1], () => {
          w.tube([hip, knee, heel], t => .035 * (1 - t * .5), leg, 5);
          w.surf((q, t) => add(heel, add(mul(sub(toe, heel), t), [0, 0, (q - .5) * .14 * t])), 3, 2, (q, t) => mix(P.accent, P.light, t));
        });
        const sh = [.3, -.02, hw * .8 * s];
        w.part(sh, [0, .3 * s, 0], [1.5, 1, 0, 1], () => w.tube([sh, [.36, -.03, (hw + .08) * s], [.42, -.03, (hw + .1) * s]], t => .018 * (1 - t * .4), leg, 4));
      }
      if (o.lure) w.ball([.3, .13, 0], [.035, .035, .035], P.accent, 2.2);
    };

    plans.newt = (w, P, o, rnd) => {
      const hw = .055 + rnd() * .025, paint = skin(P, o, rnd);
      w.loft(spline([[.5, 0, .02, .02], [.46, 0, hw * 1.5, .055], [.38, 0, hw * 1.8, .068], [.3, 0, hw * .95, .05], [.12, 0, hw * 1.15, .065], [-.06, 0, hw * .9, .055], [-.24, 0, hw * .45, .05], [-.42, 0, hw * .16, .03], [-.5, 0, .003, .006]], 34), paint, 12);
      eyes(w, P, .44, .045, hw * 1.3, .019);
      for (const q of [1, -1]) w.tube([[.5, -.005, hw * .3 * q], [.47, -.012, hw * 1.0 * q], [.43, -.005, hw * 1.5 * q]], () => .006, flat(mul(P.dark, .5)), 4);
      const frill = (s, t) => [...mix(P.accent, P.light, t * .7), .15];
      // Feathered gills, three a side, the mark of the family.
      const gills = o.gills ?? (.17 + rnd() * .1);
      for (const s of [1, -1]) for (let k = 0; k < 3; k++) {
        const a = [.35 - k * .014, .015 + k * .016, hw * 1.55 * s];
        fin(w, add(a, [.012, 0, 0]), add(a, [-.012, 0, 0]), unit([-.55 - k * .1, .25 + k * .3, s]), gills, frill, { axis: [-s * .35, 0, 0], beat: [k, .7, 9, 0], ns: 3, nt: 3 });
      }
      w.surf((s, t) => [-.02 - s * .47, .035 + t * (o.crest || .05) * Math.sin(Math.PI * Math.min(1, s + .08)), 0], 16, 1, (s, t) => mix(P.accent, P.light, t));
      for (const s of [1, -1]) for (const [x, ph] of [[.24, 0], [-.04, Math.PI]]) {
        const root = [x, -.02, hw * .8 * s];
        w.part(root, [0, .5, 0], [ph + (s > 0 ? 0 : Math.PI), 1, 0, 1], () => w.tube([root, [x - .01, -.03, (hw + .06) * s], [x - .05, -.05, (hw + .1) * s]], t => .014 * (1 - t * .4), (t, a) => mix(P.base, P.light, t), 4));
      }
      if (o.lure) lure(w, P, [.42, .04, 0], [.58, .12, 0], .03);
    };

    plans.slug = (w, P, o, rnd) => {
      const paint = (u, th) => { const top = Math.cos(th); return mix(top > 0 ? mix(P.base, P.accent, sm(.6, .7, noise(u * 12, th * 4))) : P.light, P.light, sm(.25, 0, Math.abs(top)) * .8); };
      w.loft(spline([[.5, 0, .02, .01], [.42, 0, .1, .035], [.2, 0, .15, .05], [-.1, 0, .14, .05], [-.36, 0, .07, .03], [-.5, 0, .004, .006]], 20), paint, 16);
      for (const s of [1, -1]) w.part([.4, .03, .04 * s], [0, 0, .3], [s, .5, 5, 0], () => w.tube([[.4, .03, .04 * s], [.44, .1, .05 * s]], t => .012 * (1 - t * .5), flat(P.accent), 4));
      for (let k = 0; k < 14; k++) {
        const x = .28 - k * .045, s = k % 2 ? 1 : -1, root = [x, .045, .05 * s];
        w.part(root, [.35 * s, 0, 0], [k * .8, .6, 6, 0], () => w.tube([root, [x - .02, .13, .09 * s]], t => .016 * (1 - t * .7), t => [...mix(P.accent, P.light, t), t * .8], 4));
      }
    };

    plans.nautilus = (w, P, o, rnd) => {
      const tilt = .95, turn = p => [p[0], p[1] * Math.cos(tilt) - p[2] * Math.sin(tilt), p[1] * Math.sin(tilt) + p[2] * Math.cos(tilt)];
      const coil = Array.from({ length: 30 }, (_, k) => { const a = k * .36 + 1.2, r = .012 * Math.exp(a * .27); return turn([-.05 + Math.cos(a) * r, .12 + Math.sin(a) * r, 0]); });
      w.tube(coil, t => .02 + t * .13, (t, a) => mix(P.light, P.accent, sm(.1, .5, Math.sin(t * 46 + Math.sin(a) * .8))), 9);
      const mouth = coil[coil.length - 1];
      w.ball(add(mouth, [.05, 0, 0]), [.09, .09, .09], P.base, 0, 6);
      for (let k = 0; k < 12; k++) {
        const a = k / 12 * TAU, root = add(mouth, [.1, Math.sin(a) * .04, Math.cos(a) * .04]);
        w.part(root, [0, Math.cos(a) * .3, Math.sin(a) * .3], [k, 1, 8, 0], () => w.tube([root, add(root, [.1, Math.sin(a) * .03, Math.cos(a) * .03]), add(root, [.22, Math.sin(a) * .07, Math.cos(a) * .07])], t => .012 * (1 - t * .7), flat(P.light), 4));
      }
      eyes(w, P, mouth[0] + .08, mouth[1] + .05, .075, .016);
    };

    plans.clam = (w, P, o, rnd) => {
      const valve = up => (s, t) => { const a = (s - .5) * 2.6, r = .42 * Math.sin(t * 1.5708); return [-.22 + Math.cos(a) * r * 1.1, up * (.02 + Math.sin(t * Math.PI) * .09), Math.sin(a) * r]; };
      const ribs = (s, t) => mix(mix(P.base, P.dark, sm(.2, .8, Math.sin(s * 60)) * .5), P.accent, sm(.8, 1, t) * .6);
      w.surf(valve(-1), 16, 6, ribs);
      // The top shell claps shut to throw the animal forward.
      w.part([-.22, 0, 0], [0, 0, -.42], [0, 1, 0, 1], () => {
        w.surf((s, t) => { const p = valve(1)(s, t); return [p[0], p[1] + (p[0] + .22) * .28, p[2]]; }, 16, 6, ribs);
      });
      for (let k = 0; k < 15; k++) { const a = (k / 14 - .5) * 2.3; w.ball([-.22 + Math.cos(a) * .42, .03, Math.sin(a) * .38], [.014, .014, .014], [.3, .7, 1], 2.2, 3); }
    };

    // A lily pad big enough to stand on.
    plans.pad = (w, P) => {
      w.surf((s, t) => { const a = .25 + s * (TAU - .5); return [Math.cos(a) * t * .5, .02 + Math.sin(t * 9 + a * 3) * .004, Math.sin(a) * t * .5]; }, 28, 5,
        (s, t) => mix(mix(P.light, P.base, t), P.dark, sm(.8, 1, Math.abs(Math.sin(s * 40))) * .4));
      for (let k = 0; k < 9; k++) { const a = k / 9 * TAU; w.tube([[.3, .03, .12], [.3 + Math.cos(a) * .07, .09, .12 + Math.sin(a) * .07]], t => .03 * (1 - t * .8), t => mix(P.accent, [1, 1, 1], t), 4); }
    };

    // ---- which animal gets what ----
    function design(id, data) {
      const look = data.look || {}, name = (id + ' ' + (data.name || '')).toLowerCase(), has = pattern => pattern.test(name);
      let plan = data.plan || BY_ID[id] || BY_MOTION[data.motion] || 'fish';
      const o = { mark: look.mark };
      const rnd = rng(hashOf(id));
      const deep = [].concat(data.water || data.biome || []).some(b => b === 'trench');
      if (plan === 'fish') {
        if (has(/puff|kettle|bulb/)) o.puffer = true;
        if (has(/needle|spear|pipe/)) o.needle = true;
        if (look.wings || has(/darter|glider|kite|wing|crest/)) o.wings = true;
        if (has(/sail|crown|lion|frill/)) o.dorsal = has(/lion|thorn|burr/) ? 'spines' : 'sail';
        if (has(/tang|clown|flake|button|sprig/)) o.disc = true;
        if (has(/koi|chiru|split/)) { o.tail = 'veil'; o.mark = o.mark || 'koi'; }
      }
      if (plan === 'shark' && has(/hammer/)) o.hammer = true;
      if (plan === 'whale') {
        if (has(/narwhal/)) o.horn = true;
        if (has(/seal/)) o.seal = true;
        if (id === 'kun') o.wings = true;
        if (id === 'moonmason') o.stones = true;
      }
      if (plan === 'eel') {
        if (has(/dragon|leaf|plume|frond/)) o.leafy = true;
        if (has(/gulper|maw/)) o.bighead = true;
        if (has(/spine|chime|drown|king/)) o.spines = true;
        if (look.rings) o.rings = true;
        if (id === 'drowncoil' || id === 'ribbonking' || id === 'heluo') o.fatness = .03;
      }
      if (plan === 'ray') { if (has(/cloak|manta|storm/)) { o.horns = true; o.span = .5; } if (has(/kite|lace/)) o.span = .46; }
      if (plan === 'turtle') {
        if (look.moss || has(/moss|clover|root|hawk/)) o.moss = true;
        if (has(/cairn|pebble|tomb/)) o.stones = true;
        if (has(/pancake|leather/)) o.flatshell = true;
        if (has(/lantern/)) o.lure = true;
      }
      if (plan === 'crab') { o.helmet = look.helmet; o.long = look.long || has(/strider|stilt/); o.shell = look.shell; o.fiddler = has(/fiddler/); o.bigclaw = has(/baron|king/); }
      if (plan === 'jelly') { if (has(/eye/)) o.eye = true; if (id === 'palechoir') o.arms = 22; }
      if (plan === 'squid') { o.octo = has(/octo/); if (id === 'knotmother' || id === 'deeparm') { o.kraken = true; o.arms = 12; } }
      if (plan === 'shrimp') o.louse = has(/louse/);
      if (plan === 'star') o.arms = look.arms || 5;
      if (has(/lantern|lamp|lure|glow|ember|wisp|dusk/) || (deep && rnd() < .4)) o.lure = o.lure ?? true;
      if (deep && rnd() < .6) o.glowspots = true;
      if (has(/whisker|barb|cat|bass/)) o.whisk = true;
      if (has(/horn|tusk/) && plan === 'fish') o.horn = true;
      // What grows on the slow ones depends on the water they keep to.
      const waters = [].concat(data.water || data.biome || []).join(' ');
      const habitat = /reef/.test(waters) ? 'reef' : /trench/.test(waters) ? 'deep' : /ice/.test(waters) ? 'ice' : /kelp|mangrove/.test(waters) ? 'weed' : 'open';
      const GROW = { reef: ['coral', 'anemone', 'sponge', 'coral'], deep: ['crystal', 'crystal', 'sponge'], ice: ['ice'], weed: ['moss', 'moss', 'sponge'], open: ['coral', 'stones', 'sponge', 'moss', 'anemone'] };
      const sprout = () => GROW[habitat][Math.floor(rnd() * GROW[habitat].length)];
      if (plan === 'crab' && !look.helmet) o.growth = sprout();
      if (plan === 'turtle' && !o.moss && !o.stones && rnd() < .65) o.growth = sprout();
      if (plan === 'fish' && habitat === 'weed' && rnd() < .3) o.growth = 'moss';
      if (data.fierce && plan === 'fish') o.fangs = true;
      // Rays, sharks and whales are few and large, so each is told what it is (the lab grows the rest from its id).
      if (BIG[id] && (plan === 'ray' || plan === 'shark' || plan === 'whale')) o.genes = BIG[id];
      if (SMALL[id] && (LABKIND[plan] || plan === 'turtle')) o.genes = SMALL[id];
      return { plan, o };
    }
    function fallbackPalette(id, data) {
      const rnd = rng(hashOf(id) ^ 91), deep = [].concat(data.water || data.biome || []).some(b => b === 'trench'), h = rnd();
      return deep ? [hsl(h, .45, .22), hsl(h + .05, .5, .1), hsl(h - .05, .3, .5), hsl(h + .45, .9, .6)]
        : [hsl(h, .6, .5), hsl(h + .04, .6, .27), hsl(h - .05, .5, .8), hsl(h + .4, .85, .58)];
    }
    // Four colours out of a painted poster: its usual colour, its shadow, its light, and whatever is most vivid in it.
    function paletteFrom(image) {
      const c = document.createElement('canvas');
      c.width = c.height = 40;
      const cx = c.getContext('2d', { willReadFrequently: true });
      cx.drawImage(image, 0, 0, 40, 40);
      const d = cx.getImageData(0, 0, 40, 40).data, px = [];
      for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200) px.push([d[i], d[i + 1], d[i + 2]]);
      if (px.length < 20) return null;
      const lum = p => p[0] * .3 + p[1] * .6 + p[2] * .1, sat = p => Math.max(...p) - Math.min(...p);
      px.sort((a, b) => lum(a) - lum(b));
      const avg = list => { const s = [0, 0, 0]; for (const p of list) { s[0] += p[0]; s[1] += p[1]; s[2] += p[2]; } return '#' + s.map(v => Math.round(v / list.length).toString(16).padStart(2, '0')).join(''); };
      const n = px.length, vivid = [...px].sort((a, b) => sat(b) - sat(a)).slice(0, Math.max(4, n >> 4));
      return [avg(px.slice(n * .3 | 0, n * .75 | 0)), avg(px.slice(0, n * .2 | 0)), avg(px.slice(n * .88 | 0)), avg(vivid)];
    }

    const shapes = new Map();
    function shapeFor(id, data, palette, hue, strain = 0) {
      const key = id + (hue === undefined ? '' : '*' + hue) + (strain ? '~' + strain : '');
      if (shapes.has(key)) return shapes.get(key);
      const { plan, o } = design(id, data);
      const raw = (palette || data.palette || []).map(linear);
      const fall = fallbackPalette(id, data);
      let P = { base: raw[0] || fall[0], dark: raw[1] || fall[1], light: raw[2] || fall[2], accent: raw[3] || fall[3] };
      // A shiny is the same animal in a colour it should not be, lit from inside.
      if (hue !== undefined) { const h = hue / 8; P = { base: hsl(h, .95, .56), dark: hsl(h + .08, .9, .3), light: hsl(h - .07, 1, .86), accent: hsl(h + .5, 1, .62) }; o.glowspots = true; }
      if (hue === undefined) {
        const tune = (c, f) => { const col = new T.Color(c[0], c[1], c[2]), h = {}; col.getHSL(h); const r = f(h); col.setHSL(((r.h ?? h.h) % 1 + 1) % 1, clamp(r.s, 0, 1), clamp(r.l, 0, 1)); return [col.r, col.g, col.b]; };
        const hb = {}, ha = {}; new T.Color(...P.base).getHSL(hb); new T.Color(...P.accent).getHSL(ha);
        const near = Math.min(Math.abs(hb.h - ha.h), 1 - Math.abs(hb.h - ha.h)) < .1;
        P = {
          base: tune(P.base, h => ({ s: h.s * 1.35 + .14, l: clamp(h.l, .2, .5) })),
          dark: tune(P.dark, h => ({ h: lerp(h.h, .66, .25), s: h.s * 1.2 + .2, l: Math.min(h.l, .12) })),
          light: tune(P.light, h => ({ s: h.s * .7, l: Math.max(h.l, .72) })),
          accent: tune(P.accent, h => ({ h: near ? h.h + .45 : h.h, s: Math.max(h.s, .9), l: clamp(h.l, .42, .58) })),
        };
      }
      const eyeTones = [[1, .5, .1], [1, .8, .2], [.95, .95, .88], [1, .26, .2], P.accent, [1, .5, .1]];
      P.eye = eyeTones[hashOf(id + 'eye') % eyeTones.length];
      if (strain) {
        const turn = c => { const col = new T.Color(c[0], c[1], c[2]), h = {}; col.getHSL(h); col.setHSL((h.h + strain * .13) % 1, Math.min(1, h.s * 1.15), h.l); return [col.r, col.g, col.b]; };
        P = { ...P, base: turn(P.base), dark: turn(P.dark), accent: turn(P.accent) };
      }
      const w = writer();
      (plans[plan] || plans.fish)(w, P, o, rng(hashOf(id) ^ 7 ^ (strain * 977)));
      const shape = { geometry: w.finish(), plan, gait: GAITS[plan] || GAITS.fish };
      shapes.set(key, shape);
      return shape;
    }

    function deform(material, shape) {
      const gait = shape.gait, u = material.userData;
      u.uSwim = { value: new T.Vector4(0, .5, 0, 0) };
      u.uLimb = { value: new T.Vector4(.5, 0, 0, 0) };
      u.uBody = { value: new T.Vector4(...gait.wave) };
      u.uWing = { value: new T.Vector4(...(gait.wing || [0, 0, 0]), shape.plan === 'jelly' ? .16 : 0) };
      u.uGlow = { value: new T.Vector2(1, 0) };
      u.uFade = { value: 1 };
      return {
        key: 'creature',
        apply(shader) {
          Object.assign(shader.uniforms, { uSwim: u.uSwim, uLimb: u.uLimb, uBody: u.uBody, uWing: u.uWing, uGlow: u.uGlow, uFade: u.uFade });
          shader.vertexShader = shader.vertexShader
            .replace('#include <common>', `#include <common>
              attribute vec3 aHinge; attribute vec3 aAxis; attribute vec4 aBeat; attribute float aGlow; attribute float aFlex;
              uniform vec4 uSwim; uniform vec4 uLimb; uniform vec4 uBody; uniform vec4 uWing; varying float vGlow;`)
            .replace('#include <begin_vertex>', `#include <begin_vertex>
              {
                vec3 p = transformed;
                float swing = length(aAxis);
                if (swing > 0.) {
                  vec3 ax = aAxis/swing, arm = p - aHinge;
                  float th = swing*(uLimb.x*sin(uLimb.y*aBeat.y + aBeat.x - length(arm)*aBeat.z) + uLimb.z*aBeat.w);
                  float c = cos(th), s = sin(th);
                  p = aHinge + arm*c + cross(ax,arm)*s + ax*dot(ax,arm)*(1.-c);
                }
                float along = clamp(p.x + .5, 0., 1.), back = (1.-along)*(1.-along);
                float sway = sin(uSwim.x - along*uBody.x) * (uBody.y + (uBody.z-uBody.y)*back) * uSwim.y;
                if (uBody.w < .5) p.z += sway + uSwim.z*back;
                else if (uBody.w < 1.5) p.y += sway;
                float reach = abs(p.z);
                p.y += sin(uSwim.x - reach*uWing.x - along*uWing.z) * pow(reach,1.4) * uWing.y * uSwim.y;
                float shut = aFlex*uSwim.w;
                p.z *= 1.-shut;
                p.x = uWing.w + (p.x-uWing.w)*(1.-shut*step(.01,uWing.w));
                transformed = p;
                vGlow = aGlow;
              }`);
          shader.fragmentShader = shader.fragmentShader
            .replace('#include <common>', '#include <common>\nvarying float vGlow; uniform vec2 uGlow; uniform float uFade;')
            .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (uFade < .999 && fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))) > uFade) discard;')
            .replace('#include <tonemapping_fragment>', '{ float wet = pow(max(0., normalize(vNormal).y), 6.) * .35; float edge = pow(1. - abs(normalize(vNormal).z), 2.5) * .22; gl_FragColor.rgb = max(gl_FragColor.rgb * 1.1, vColor.rgb * .3) + vColor.rgb * (.03 + edge * .6) + vec3(wet) * uFade; }\ngl_FragColor.rgb += vColor.rgb * (vGlow*uGlow.x*1.7 + uGlow.y);\n#include <tonemapping_fragment>');
        },
      };
    }

    // One living animal. `palette` (four colours) is only needed for species that do not carry their own.
    // Crabs come from the creature lab: a jointed body with a painted shell, from saved genes or genes grown from the species.
    function labBody(entity, data, palette, quirks, plan) {
      const lab = globalThis.HushLab, saved = (globalThis.HushLabGenes || {})[entity.species];
      const small = LABKIND[plan], big = plan === 'ray' || plan === 'shark' || plan === 'whale' || !!small;
      let genes = saved || (big ? lab[(small || plan) + 'For'](entity.species, data.palette || palette, { ...quirks, plan, fierce: data.fierce || 0, eye: (data.look || {}).eye, lamp: (data.look || {}).glow, deep: [].concat(data.water || data.biome || []).includes('trench') })
        : plan === 'eel' ? lab.serpentFor(entity.species, data.palette || palette, { glow: quirks.glowspots || quirks.lure }) : plan === 'fish' ? lab.fishFor(entity.species, data.palette || palette, quirks) : plan === 'turtle' ? lab.turtleFor(entity.species, data.palette || palette, quirks) : plan === 'jelly' ? lab.jellyFor(entity.species, data.palette || palette) : lab.crabFor(entity.species, data.palette || palette, quirks));
      if (entity.shiny) genes = lab.mutate({ ...genes, glow: .8 }, .9, hashOf(entity.species) + 5);
      else if (entity.strain) genes = lab.mutate(genes, .32, entity.strain);
      const uFade = { value: 1 };
      let shownNow = 1;
      const hook = { key: 'labfade', apply(shader) {
        shader.uniforms.uFade = uFade;
        shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uFade;')
          .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (uFade < .999 && fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))) > uFade) discard;')
          // No face of a body goes black: whatever the light misses still shows a third of its own colour.
          .replace('#include <tonemapping_fragment>', 'gl_FragColor.rgb = max(gl_FragColor.rgb, diffuseColor.rgb * .34);\n#include <tonemapping_fragment>');
      } };
      const long = genes.kind === 'serpent', swims = genes.kind !== 'crab';
      const body = lab.build(T, genes, { material: (kind, p) => {
        const m = new T.MeshLambertMaterial({ map: p.map || null, color: p.color || '#ffffff', side: T.DoubleSide });
        // Lanterns, lures and lit marks: a second painting of only what shines.
        if (p.glowMap) { m.emissiveMap = p.glowMap; m.emissive = new T.Color('#ffffff'); m.emissiveIntensity = .45 + (p.glow || 0) * .5; }
        kit.aquatic(m, { extra: hook }); return m;
      } });
      body.group.traverse(o => { if (o.isMesh) o.frustumCulled = false; });
      const wrap = new T.Group();
      body.group.scale.setScalar(long ? 1.05 / body.genes.length : swims ? 1 : 1.1); body.group.position.y = swims ? 0 : .1; wrap.add(body.group);
      // motion: the body's stroke clock (HushLab.strider): cycles, freq, U, amp. The crab keeps its own.
      return { group: wrap, mesh: body.shell, material: body.shell.material, plan, gait: GAITS[plan] || GAITS.crab, motion: body.motion || null, labKind: genes.kind, parts: body.parts || null, soft: body.soft || null,
        // The big soft bodies are moved vertex by vertex, so one that is out of sight is left alone.
        update(dt, { pace, turn = 0, size, time, buried = 0, hooked = false }) { if (big && !wrap.visible) return; body.update(dt, { walk: clamp(pace / Math.max(8, size) * (long ? .8 : 1.4), 0, 1) * (1 - buried), time, turn, hooked, buried, pace, size, up: shownNow, depth: -wrap.position.y / Math.max(.001, wrap.scale.y) });
          // A crab's update sets its own height every frame (the bob of its walk), which used to throw away the lift given
          // above and left it belly-down with its legs in the sand. Stand it on its feet: they reach about .1 below the shell.
          if (!swims) body.group.position.y += .04 * (1 - buried); },
        fade(amount) { uFade.value = amount; shownNow = amount; }, dispose() { body.dispose(); } };
    }
    function make(entity, data, palette) {
      const drawn = globalThis.HushLab && design(entity.species, data);
      if (drawn && ((drawn.plan === 'crab' && !drawn.o.helmet) || drawn.plan === 'eel' || drawn.plan === 'fish' || drawn.plan === 'turtle' || (drawn.plan === 'jelly' && !drawn.o.octo)
        || ((drawn.plan === 'ray' || drawn.plan === 'shark' || drawn.plan === 'whale') && globalThis.HushLab.kinds[drawn.plan])
        || (LABKIND[drawn.plan] && globalThis.HushLab.kinds[LABKIND[drawn.plan]]))) return labBody(entity, data, palette, drawn.o, drawn.plan);
      const hue = entity.shiny ? Math.floor((((entity.phase || 0) * 2.7) % 1) * 8) : undefined;
      const shape = shapeFor(entity.species, data, palette, hue, entity.strain ? entity.strain % 5 + 1 : 0);
      const material = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
      kit.aquatic(material, { extra: deform(material, shape) });
      const mesh = new T.Mesh(shape.geometry, material);
      mesh.castShadow = true;
      mesh.frustumCulled = false;
      const group = new T.Group();
      group.add(mesh);
      const u = material.userData, gait = shape.gait;
      let stroke = (entity.phase || 0) * 3, step = stroke, power = .5, lastPace = 0, curl = 0, coast = 0;
      // The stroke clock, as the lab bodies report theirs: strokes so far, strokes a second, body lengths a second.
      const motion = { kind: shape.plan, cycles: 0, freq: 0, U: 0, amp: .5, old: true };
      if (entity.shiny) u.uGlow.value.y = .1;
      return {
        group, mesh, material, plan: shape.plan, gait, motion,
        // pace: world units a second. turn: radians a second. size: body length in world units.
        update(dt, { pace, turn, size, time, buried = 0, hooked = false }) {
          const lengths = pace / Math.max(8, size);                      // body lengths a second
          const surge = clamp((pace - lastPace) / Math.max(dt, .001) / Math.max(20, size), 0, 2);
          lastPace = pace;
          const beats = Math.max(gait.idle, lengths / gait.stride) * (hooked ? 1.8 : 1);
          stroke += TAU * Math.min(beats, 7) * dt;
          // Hanging still, only a small scull is left of the stroke.
          const want = clamp(.2 + lengths * 1.1 + surge * .6, .2, 1.5) * (hooked ? 1.5 : 1) * (1 - buried * .9);
          power += (want - power) * (1 - Math.exp(-dt * 5));
          curl += (clamp(turn * .11, -.2, .2) - curl) * (1 - Math.exp(-dt * 4));
          u.uSwim.value.set(stroke, power, curl, 0);
          if (gait.pulse) {
            // Shut fast, open slowly: the power stroke is a third of the cycle.
            const c = (stroke / TAU) % 1, shut = c < .3 ? Math.sin(c / .3 * Math.PI * .5) : Math.cos((c - .3) / .7 * Math.PI * .5);
            u.uSwim.value.w = shut * gait.pulse * clamp(power * 1.4, .5, 1.3);
            // It goes in pulses: ahead on the shut, slowing while it opens.
            if (globalThis.HushLab?.surgeAt) mesh.position.x = clamp(lengths / Math.max(.1, Math.min(beats, 7)) * .8 * globalThis.HushLab.surgeAt(c, .3), -.14, .14) * (1 - buried);
          }
          if (gait.walker) {
            step += TAU * clamp(lengths / gait.stride, 0, 5) * dt; motion.cycles += clamp(lengths / gait.stride, 0, 5) * dt; motion.freq = clamp(lengths / gait.stride, 0, 5);
            u.uLimb.value.set(clamp(lengths * 4, 0, 1), step, buried, 0);
          } else if (gait.limbs) {
            // Rowers and kickers stroke, then hold the limbs back and glide.
            coast = pace > 4 ? 0 : coast + dt;
            u.uLimb.value.set(clamp(.35 + lengths * 1.2, .35, 1.1) * (1 - buried), stroke, buried, 0);
          } else u.uLimb.value.set(clamp(power, .4, 1.2), stroke, Math.max(buried, clamp(lengths - 1.2, 0, .8)), 0);
          if (!gait.walker) { motion.cycles += Math.min(beats, 7) * dt; motion.freq = Math.min(beats, 7); }
          motion.U = lengths; motion.amp = power;
          u.uGlow.value.x = .75 + .25 * Math.sin(time * 1.7 + stroke * .1);
        },
        fade(amount) { u.uFade.value = amount; },
        dispose() { material.dispose(); },
      };
    }
    return { make, paletteFrom, design, needsArt: data => !data.palette };
  }

  globalThis.HushCreatures = { create, GAITS };
})();
