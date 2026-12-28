// The Frog Engine. One anatomy, many breeds.
//
// A real frog's skeleton: a short neckless trunk humped at the hips; a hind leg of four lengths (thigh, shin, the long
// ankle bone, five webbed toes) that folds into a Z when it sits and opens hip, knee, ankle, toes in that order when it
// jumps; a short foreleg with four fingers turned inward that leaves the ground first and lands first. The key poses
// below follow slow-motion footage of frogs and toads. Kung fu frogs also rear up into a horse stance, the head turning
// down on the trunk so the face stays forward, and fight with whatever their school carries.
//
// HushFrogs.breeds                                   the schools
// HushFrogs.build(T, { seed, size, fancy, breed }) -> { group, pad, update(dt, frog, time), dispose() }
globalThis.HushFrogs = (() => {
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const mix = (a, b, t) => a + (b - a) * t;
  const ease = t => t * t * (3 - 2 * t);

  // ---- the breeds -------------------------------------------------------------------------------------------------
  // k: size. fat / head: body and head breadth. thigh, shin, ankle, toe: hind leg lengths. arm: foreleg thickness.
  // skin, under, mark, lip, iris. pattern on the hide. lid: how heavy the eyelids lie (0 wide, 1 shut).
  const BREEDS = {
    sensei:   { name: 'Old Warts',      school: 'Staff',       weapon: 'staff',   frog: 'Cane toad',      k: 1.18, fat: 1.12, head: 1.08, leg: .82, arm: 1.2,  skin: '#8a7a4a', under: '#e4d6a8', mark: '#55482a', lip: '#4a3c24', iris: '#c8922a', pattern: 'mottle', warts: 34, glands: 1, brows: 1, beard: 1, lid: .62, vest: '#8c3428', trim: '#d8a838', beads: 1 },
    ronin:    { name: 'Pond Ronin',     school: 'Katana',      weapon: 'katana',  frog: 'Leopard frog',   k: 1.0,  fat: .86,  head: .92,  leg: 1.12, arm: .9,   skin: '#6c9a3a', under: '#eee8bc', mark: '#2c4420', lip: '#35501f', iris: '#d8a030', pattern: 'leopard', folds: 1, lid: .55, vest: '#2c3450', trim: '#8c2c28', hat: 'straw' },
    nunchaku: { name: 'Blue Lightning', school: 'Nunchaku',    weapon: 'nunchaku', frog: 'Poison dart frog', k: .84, fat: .9, head: .95,  leg: 1.0,  arm: .95,  skin: '#2f6fd0', under: '#7fc4f0', mark: '#10182c', lip: '#101c38', iris: '#1c1408', pattern: 'blotch', lid: .42, band: '#e8c22c', trim: '#c83424', toepads: 1 },
    shadow:   { name: 'Red Eye',        school: 'Twin sai',    weapon: 'sai',     frog: 'Tree frog',      k: .9,   fat: .78,  head: 1.0,  leg: 1.18, arm: .8,   skin: '#46b83c', under: '#f4f0c8', mark: '#2a5cc0', lip: '#d8d060', iris: '#e8341c', pattern: 'flank', lid: .3, band: '#20202c', trim: '#20202c', toepads: 1, orange: '#f08a1c' },
    dumpling: { name: 'Dumpling',       school: 'Belly bump',  weapon: 'belly',   frog: 'Rain frog',      k: .82,  fat: 1.45, head: 1.05, leg: .56, arm: 1.1,  skin: '#d89c6c', under: '#fbe6c4', mark: '#96603c', lip: '#7c4428', iris: '#241408', pattern: 'mottle', lid: .5, cheeks: 1, apron: '#46306c', trim: '#e8b838' },
    ironbelly:{ name: 'Iron Belly',     school: 'Iron palm',   weapon: 'palm',    frog: 'Bullfrog',       k: 1.32, fat: 1.18, head: 1.14, leg: .96, arm: 1.45, skin: '#4f6e34', under: '#e8d884', mark: '#2a3a1a', lip: '#c8b850', iris: '#d8b028', pattern: 'saddle', lid: .66, sash: '#c85820', trim: '#3a2418', beads: 1, ears: 1.5 },
    brute:    { name: 'Big Mouth',      school: 'Meteor hammer', weapon: 'hammer', frog: 'Horned frog',   k: 1.22, fat: 1.4,  head: 1.32, leg: .66, arm: 1.3,  skin: '#b4582c', under: '#f0d49c', mark: '#3c6a2c', lip: '#5c2014', iris: '#e8c030', pattern: 'blotch', horns: 1, lid: .4, guard: '#4c5058', trim: '#c0a040' },
    teamaster:{ name: 'Madam Fan',      school: 'Iron fan',    weapon: 'fan',     frog: 'White tree frog', k: 1.04, fat: 1.05, head: 1.0, leg: .9,  arm: .9,   skin: '#6fc4ac', under: '#f6f4ea', mark: '#f6f4ea', lip: '#c84468', iris: '#c89c30', pattern: 'plain', lid: .7, vest: '#c4486c', trim: '#f0d890', flower: '#f8a0b8', toepads: 1 },
    // the army: they keep their distance
    gunslinger:{ name: 'Six Pads',       school: 'Pistols',     weapon: 'pistol',  frog: 'Green frog',     k: .98,  fat: .95,  head: 1.0,  leg: .95, arm: 1.0,  skin: '#7aa436', under: '#f2e4ac', mark: '#3a4c18', lip: '#5c5420', iris: '#d89820', pattern: 'mottle', lid: .68, vest: '#6c4424', trim: '#d8b060', hat: 'cowboy', ranged: 'bullet' },
    bomber:    { name: 'Boom Toad',      school: 'Grenades',    weapon: 'grenade', frog: 'Fire-belly toad', k: 1.06, fat: 1.2, head: 1.05, leg: .8,  arm: 1.15, skin: '#3c5432', under: '#f0642c', mark: '#141c10', lip: '#c8481c', iris: '#e8b020', pattern: 'blotch', warts: 16, lid: .34, sash: '#3a3428', trim: '#c8a040', helmet: '#5c6448', belt: 1, ranged: 'grenade' },
    spearman:  { name: 'Reed Spear',     school: 'Spear',       weapon: 'spear',   frog: 'Wood frog',      k: 1.04, fat: .92,  head: .98,  leg: 1.08, arm: 1.0, skin: '#a8663c', under: '#f4deb8', mark: '#4c2814', lip: '#5c2c18', iris: '#d8a834', pattern: 'leopard', folds: 1, lid: .5, apron: '#3c6c48', trim: '#e8d8a0', band: '#b83c2c', ranged: 'spear' },
    archer:    { name: 'Lily Archer',    school: 'Bow',         weapon: 'bow',     frog: 'Glass frog',     k: .9,   fat: .82,  head: 1.0,  leg: 1.1,  arm: .85, skin: '#a8d860', under: '#eaf8d8', mark: '#f0e860', lip: '#8ca834', iris: '#c8781c', pattern: 'mottle', lid: .28, hat: 'leaf', trim: '#7c5428', sash: '#7c5428', toepads: 1, ranged: 'arrow' },
    // the gang: smokers and show-offs, under one very large boss
    alpha:     { name: 'Boss Anchor',    school: 'Anchor',      weapon: 'anchor',  frog: 'Old warty toad', k: 1.7, fat: 1.34, head: 1.24, leg: .84, arm: 1.6, skin: '#7f8858', under: '#dcc890', mark: '#4c5434', lip: '#3a2a1c', iris: '#ffc31e', pattern: 'mottle', warts: 46, glands: 1, lid: .5, coat: '#5c1424', trim: '#d8a838', sash: '#1c1a20', chain: 1, scar: 1, scowl: 1, ink: '#122430', smoke: 1 },
    shades:    { name: 'Slick',          school: 'Kung fu',     weapon: 'palm',    frog: 'Reed frog',      k: .96, fat: .86,  head: 1.02, leg: 1.1,  arm: .9,  skin: '#8fd0a0', under: '#f4f2d0', mark: '#3c7c5c', lip: '#8c4c3c', iris: '#c89c30', pattern: 'flank', lid: .6, vest: '#202028', trim: '#e8e0c8', shades: 1, smoke: 1, toepads: 1 },
    inked:     { name: 'Tattoo Tam',     school: 'Twin sai',    weapon: 'sai',     frog: 'Marble toad',    k: 1.1, fat: 1.06, head: 1.06, leg: .96,  arm: 1.3, skin: '#c9c2ae', under: '#efe8d6', mark: '#8c8474', lip: '#6c3c34', iris: '#d8781c', pattern: 'plain', lid: .58, sash: '#1c2430', trim: '#b83c2c', band: '#1c2430', ink: '#16324c', scowl: 1, smoke: 1 },
    punk:      { name: 'Spike',          school: 'Nunchaku',    weapon: 'nunchaku', frog: 'Golden toad',   k: .9,  fat: .9,   head: 1.0,  leg: 1.06, arm: 1.0, skin: '#e8b02c', under: '#fbe8b0', mark: '#2c1c34', lip: '#7c2c3c', iris: '#d8381c', pattern: 'blotch', lid: .46, vest: '#241c2c', trim: '#c8ccd4', mohawk: '#d8306c', smoke: 1 },
    grinner:   { name: 'Chuckles',       school: 'Belly bump',  weapon: 'belly',   frog: 'Milk frog',      k: 1.14, fat: 1.3, head: 1.3,  leg: .74,  arm: 1.1, skin: '#b49ccc', under: '#f4ecf6', mark: '#6c547c', lip: '#5c2c4c', iris: '#e8b820', pattern: 'saddle', lid: .36, apron: '#2c6c6c', trim: '#f0d890', grin: 1 },
    sunny:     { name: 'Lucky Fatso',    school: 'Iron fan',    weapon: 'fan',     frog: 'Cream frog',     k: 1.12, fat: 1.5, head: 1.16, leg: .66,  arm: 1.15, skin: '#f0b8a0', under: '#fff0dc', mark: '#c86c5c', lip: '#a83c44', iris: '#30200c', pattern: 'mottle', lid: .62, vest: '#2c8c84', trim: '#f8e070', cheeks: 1, flower: '#f87c50', grin: 1 },
    elder:     { name: 'Master Moss',    school: 'Iron palm',   weapon: 'palm',    frog: 'Tiny old frog',  k: .66, fat: .74,  head: 1.12, leg: 1.04, arm: .76, skin: '#97a860', under: '#d8dca8', mark: '#5c6c38', lip: '#4c5428', iris: '#e89c20', pattern: 'mottle', lid: .66, vest: '#d8d0b8', trim: '#6c5c44', tufts: '#f4f2ea', warts: 10 },
    nightjar:  { name: 'Nightjar',       school: 'Twin sai',    weapon: 'sai',     frog: 'Harlequin frog', k: .98, fat: .92,  head: 1.04, leg: 1.1,  arm: .9,  skin: '#6c2c5c', under: '#e8c8b8', mark: '#341430', lip: '#2c1028', iris: '#ffd428', pattern: 'plain', lid: .5, sash: '#243c44', trim: '#d8b860', mask: '#141c3c', goggles: 1, scowl: 1 },
    scald:     { name: 'Scald',          school: 'Meteor hammer', weapon: 'hammer', frog: 'Ember toad',     k: 1.28, fat: 1.28, head: 1.18, leg: .82,  arm: 1.4, skin: '#c4664c', under: '#ecc8a0', mark: '#7c3424', lip: '#4c1c14', iris: '#ffcc30', pattern: 'plain', lid: .56, sash: '#4c4438', trim: '#c8b070', flames: '#1c4450', pauldrons: '#8c7448', scowl: 1, warts: 14 },
    plum:      { name: 'Miss Plum',      school: 'Spear',       weapon: 'spear',   frog: 'Rose frog',      k: 1.06, fat: 1.0, head: 1.1,  leg: 1.0,  arm: .9,  skin: '#d8608c', under: '#f8dcd0', mark: '#8c2c5c', lip: '#6c1c40', iris: '#f0b428', pattern: 'plain', lid: .6, vest: '#3c3446', trim: '#d8c8a0', swoops: '#3c2430', flower: '#f8e0e8', smoke: 1, ranged: 'spear' },
    oldshell:  { name: 'Old Shell',      school: 'Staff',       weapon: 'staff',   frog: 'Ridge toad',     k: 1.2,  fat: 1.14, head: 1.12, leg: .84, arm: 1.3, skin: '#8c6048', under: '#d0b490', mark: '#4c3428', lip: '#3c2418', iris: '#d8b428', pattern: 'saddle', lid: .6, ridges: '#34404c', pauldrons: '#6c7058', sash: '#54583c', trim: '#b89c5c', scowl: 1, warts: 20 },
  };
  const ORDER = Object.keys(BREEDS);
  // the boss sits bolt upright in a wide squat, hands on his knees, looking down on everyone
  Object.assign(BREEDS.alpha, { k: 2.05, head: 1.42, fat: 1.42, upright: 1 });
  const breedOf = seed => ORDER[(Math.imul((seed >>> 0) ^ 0x5bd1e995, 2654435761) >>> 8) % ORDER.length];

  function random(seed) {
    let s = Math.imul((seed >>> 0) ^ 0x9e3779b9, 2654435761) >>> 0 || 1;
    s = (s ^ (s >>> 15)) >>> 0;
    return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
  }

  // ---- the poses: directions of each length of limb, forward / up / out ------------------------------------------
  // hind: thigh, shin, ankle, toes.  fore: upper arm, forearm, hand.  pitch: how the trunk tips (nose up).
  const P = (pitch, hind, fore) => ({ pitch, hind, fore });
  const SIT    = P(.46, [[.8,-.02,.6], [-.95,-.1,.08], [.74,-.56,.36], [.62,0,.78]],     [[-.12,-.66,.74], [.3,-.94,-.14], [.72,-.04,-.66]]);
  const COIL   = P(.26, [[.86,-.02,.5], [-.97,-.1,.04], [.78,-.52,.34], [.66,0,.75]],    [[-.3,-.5,.8],   [.45,-.86,-.2], [.72,-.04,-.66]]);
  const DRIVE1 = P(.66, [[.2,-.24,.95], [-.88,-.46,-.08], [.55,-.82,.14], [.75,-.04,.66]], [[-.5,-.76,.42], [-.1,-.99,0],  [.3,-.9,-.2]]);
  const DRIVE2 = P(.72, [[-.5,-.55,.66], [-.74,-.66,-.1], [-.05,-.99,.06], [.92,-.1,.38]], [[-.72,-.62,.32], [-.6,-.8,0],  [-.4,-.9,0]]);
  const EXTEND = P(.6,  [[-.82,-.53,.22], [-.87,-.49,0], [-.86,-.5,.02], [-.78,-.62,.06]], [[-.86,-.42,.3], [-.97,-.24,0], [-1,-.1,0]]);
  const GLIDE  = P(.08, [[-.95,-.1,.3], [-.99,-.08,.08], [-.98,-.16,.02], [-.97,-.22,.08]], [[-.3,-.62,.72], [.55,-.82,.08], [.9,-.4,0]]);
  const REACH  = P(-.3, [[-.5,-.2,.85], [-.94,.1,-.28], [-.7,-.34,.3], [-.66,-.2,.72]],  [[.72,-.5,.48],  [.72,-.69,-.06], [.98,-.1,-.1]]);
  const IMPACT = P(-.12,[[.2,-.1,.97], [-.98,-.1,.12], [.2,-.52,.83], [.4,0,.92]],        [[.2,-.5,.84],   [.5,-.7,-.5],   [.7,-.04,-.7]]);
  const SUMO   = P(1.02,[[.5,-.12,.86],  [-.55,-.72,.42],  [.5,-.86,.1],   [.82,0,.57]],     [[.16,-.84,.52], [.34,-.93,-.12], [.82,-.5,-.26]]);
  const STAND  = P(1.08,[[.42,-.34,.84], [-.6,-.77,-.2], [.46,-.88,.1], [.82,0,.57]],     [[.1,-.6,.8],    [.85,-.1,-.5],  [1,0,-.2]]);
  // kicking leg, drawn up and driven out
  const CHAMBER = [[.78,.34,.52], [-.55,-.83,0], [.4,-.9,.1], [.9,-.2,.3]];
  const KICK    = [[.95,.14,.28], [.98,.18,0], [.97,.22,0], [.5,.86,0]];
  // the weapon arm, wound back and struck through
  const WOUND = [[-.34,.62,.71], [-.6,.8,-.06], [-.8,.56,-.1]];
  const STRUCK = [[.82,-.1,.56], [.93,-.24,-.28], [.9,-.3,-.3]];
  const PALMBACK = [[-.75,-.2,.62], [.55,.1,.83], [.7,.5,.5]];
  const PALMOUT = [[.9,.06,.42], [.98,.1,-.16], [.3,.95,0]];

  const AIM = [[.92, .02, .4], [.99, .04, -.1], [1, 0, 0]];
  const RECOIL = [[.7, .5, .5], [.55, .83, -.08], [.4, .92, 0]];
  const DRAWN = [[-.55, .12, .83], [.86, .06, -.5], [1, 0, -.2]];

  // ---- swimming, from underwater footage -----------------------------------------------------------------------------
  // One stroke: the legs, folded up beside the rump with the toes closed, whip out sideways with the webs fanned wide,
  // sweep back until they meet, and trail dead straight while the frog glides with its arms along its flanks. Then the
  // slow draw back up, webs shut so as not to brake. A lazy frog kicks one leg after the other; a hurried one, both.
  const S = (web, hind, fore) => ({ web, hind, fore });
  const DANGLE = [[.3,-.62,.72], [.6,-.78,.16], [.86,-.46,.22]], SWEPT = [[-.82,-.28,.5], [-.98,-.16,.1], [-1,-.06,.08]];
  const TUCK   = S(.5,  [[.6,-.16,.78], [-.93,-.1,.34], [.72,-.22,.66], [.35,-.2,.92]], DANGLE);
  const POWER  = S(1.9, [[-.12,-.2,.97], [-.7,-.14,.7], [-.56,-.2,.8], [.12,-.1,.98]], SWEPT);
  const SWEEP  = S(1.45,[[-.86,-.1,.5], [-.95,-.06,.3], [-.98,-.06,.18], [-.92,-.06,.38]], SWEPT);
  const STREAM = S(.35, [[-.97,-.08,.2], [-1,-.05,-.04], [-1,-.05,0], [-1,-.05,.04]], SWEPT);
  const DRAW   = S(.4,  [[-.2,-.16,.96], [-.99,-.08,.08], [-.3,-.2,.93], [-.6,-.2,.78]], DANGLE);
  const STROKE = [[0, TUCK], [.11, POWER], [.23, SWEEP], [.33, STREAM], [.55, STREAM], [.78, DRAW], [1, TUCK]];
  // at rest: hung at the surface with the nose up, legs trailing loose and half bent below
  const HANG   = S(1.15,[[-.12,-.55,.82], [-.82,-.57,.06], [-.3,-.92,.24], [.34,-.7,.62]], [[.34,-.68,.65], [.66,-.73,.14], [.88,-.4,.25]]);
  // how fast the body goes at each point of the stroke, as a share of its top speed
  const surge = c => c < .23 ? .3 + .7 * Math.sin(c / .23 * Math.PI / 2) : c < .55 ? 1 - .55 * (c - .23) / .32 : .45 - .3 * Math.sin((c - .55) / .45 * Math.PI / 2);

  function build(T, opts) {
    const rnd = random(opts.seed || 1);
    const id = BREEDS[opts.breed] ? opts.breed : breedOf(opts.seed || 1);
    const B = opts.weapon ? { ...BREEDS[id], weapon: opts.weapon } : BREEDS[id], fancy = opts.fancy;
    const owned = [];
    const keep = x => (owned.push(x), x);
    const ramp = keep(new T.DataTexture(new Uint8Array([140, 140, 140, 255, 205, 205, 205, 255, 255, 255, 255, 255]), 3, 1, T.RGBAFormat));
    ramp.minFilter = ramp.magFilter = T.NearestFilter; ramp.needsUpdate = true;
    const cel = (color, more = {}) => keep(new T.MeshToonMaterial({ color, gradientMap: ramp, emissive: new T.Color(color), emissiveIntensity: .07, ...more }));
    const hide = keep(new T.MeshToonMaterial({ vertexColors: true, gradientMap: ramp, emissive: new T.Color(B.skin), emissiveIntensity: .05, side: T.DoubleSide }));
    const skin = cel(B.skin), under = cel(B.under), mark = cel(B.mark), lip = cel(B.lip), trim = cel(B.trim);
    const gold = cel('#f0c448'), black = keep(new T.MeshBasicMaterial({ color: '#171008' })), white = keep(new T.MeshBasicMaterial({ color: '#fdf8e8' }));
    const steel = cel('#dfe8ee', { emissiveIntensity: .25 }), wood = cel('#7a4a24'), rope = cel('#c8a868');
    const mesh = (geo, material, parent, x = 0, y = 0, z = 0) => {
      const m = new T.Mesh(keep(geo), material); m.position.set(x, y, z); m.castShadow = true; parent.add(m); return m;
    };
    const ball = (r, material, parent, x, y, z, sx = 1, sy = 1, sz = 1) => {
      const m = mesh(new T.SphereGeometry(r, 16, 12), material, parent, x, y, z); m.scale.set(sx, sy, sz); return m;
    };
    const rod = (r0, r1, long, material, parent, x = 0, y = 0, z = 0) => {
      const geo = new T.CylinderGeometry(r1, r0, long, 8).translate(0, long / 2, 0); return mesh(geo, material, parent, x, y, z);
    };
    const line = (pts, r, material, parent) => {
      const curve = new T.CatmullRomCurve3(pts);
      mesh(new T.TubeGeometry(curve, pts.length * 4, r, 6), material, parent);
      for (const p of [pts[0], pts[pts.length - 1]]) ball(r, material, parent, p.x, p.y, p.z);
    };

    // ---- the hide: colours and markings by place ----------------------------------------------------------------
    const cSkin = new T.Color(B.skin), cUnder = new T.Color(B.under), cMark = new T.Color(B.mark), cDeep = cSkin.clone().multiplyScalar(.78);
    if (fancy) { cSkin.lerp(new T.Color('#f0d890'), .45); cUnder.lerp(new T.Color('#fffaf0'), .5); }
    const spots = Array.from({ length: 70 }, () => ({ x: -1 + rnd() * 3, y: -.5 + rnd() * 1.4, z: -1 + rnd() * 2, r: .09 + rnd() * .15 }));
    const noise = (x, y, z) => Math.sin(x * 5.1 + z * 3.3) * Math.sin(y * 4.7 - x * 2.1) + Math.sin(z * 7.3 + y * 3.9) * .5;
    function tone(x, y, z, belly, limb) {
      if (belly > 0) return cUnder;
      const hit = spots.find(s => (x - s.x) ** 2 + (y - s.y) ** 2 + (z - s.z) ** 2 < s.r * s.r);
      switch (B.pattern) {
        case 'leopard': if (hit) return (x - hit.x) ** 2 + (y - hit.y) ** 2 + (z - hit.z) ** 2 < hit.r * hit.r * .5 ? cMark : cUnder; break;
        case 'blotch': if (noise(x, y, z) > .42 || (limb && Math.sin(x * 9) > .55)) return cMark; break;
        case 'mottle': if (hit && hit.r > .15) return cMark; if (noise(x * 2, y * 2, z * 2) > .7) return cDeep; break;
        case 'saddle': if (Math.sin((x + Math.sin(z * 5) * .12) * 6) > .55 && y > .12) return cMark; break;
        case 'flank': if (limb ? Math.sin(x * 8) > .5 : Math.abs(y) < .16 && Math.abs(z) > .34 && Math.sin(x * 14) > -.2) return cMark; break;
        default: break;
      }
      return cSkin;
    }

    // ---- the trunk and head: a loft of squared-off rings -------------------------------------------------------
    // x, half width, top, bottom. The hips hump up, the belly sags, the head is broad and flat and ends blunt.
    const RINGS = [[-.42,.04,.1,.02], [-.24,.3,.34,-.18], [.06,.47,.56,-.34], [.42,.62,.53,-.46], [.76,.66,.5,-.46], [1.02,.66,.5,-.38], [1.3,.7,.49,-.26], [1.54,.57,.4,-.19], [1.74,.36,.27,-.1], [1.86,.08,.14,.02]];
    const snub = B.head > 1.2 ? .86 : 1;
    function at(x) {
      let i = 1;
      while (i < RINGS.length - 1 && RINGS[i][0] < x) i++;
      const p = RINGS[Math.max(0, i - 2)], a = RINGS[i - 1], b = RINGS[i], c = RINGS[Math.min(RINGS.length - 1, i + 1)];
      const t = clamp((x - a[0]) / (b[0] - a[0]), 0, 1), t2 = t * t, t3 = t2 * t;
      const v = [1, 2, 3].map(k => .5 * (2 * a[k] + (b[k] - p[k]) * t + (2 * p[k] - 5 * a[k] + 4 * b[k] - c[k]) * t2 + (3 * a[k] - p[k] - 3 * b[k] + c[k]) * t3));
      const head = clamp((x - .7) / .5, 0, 1);
      const wide = Math.max(.02, v[0]) * mix(B.fat, B.head, head), tall = mix(1, .5 + .5 * B.fat, 1 - head);
      return { wide, top: v[1] * mix(tall, 1 + (B.head - 1) * .4, head), low: v[2] * mix(tall, 1 + (B.head - 1) * .7, head) };
    }
    // a point on the hide: around is measured from the right flank (0) over the back (PI/2)
    function hideAt(x, around, out = 1) {
      const s = at(x), mid = (s.top + s.low) / 2, half = (s.top - s.low) / 2;
      const c = Math.cos(around), n = Math.sin(around);
      return new T.Vector3(x, mid + Math.sign(n) * Math.abs(n) ** .82 * half * out, Math.sign(c) * Math.abs(c) ** .82 * s.wide * out);
    }
    function loft(x0, x1, a0, a1, out, nx, na, material, parent, shift, painted) {
      const pos = [], col = [], index = [];
      for (let i = 0; i <= nx; i++) for (let j = 0; j <= na; j++) {
        const x = x0 + (x1 - x0) * i / nx, a = a0 + (a1 - a0) * j / na, p = hideAt(x, a, out);
        pos.push(p.x - shift, p.y, p.z);
        if (painted) { const under = -Math.sin(a) - .3 - Math.sin(x * 7 + Math.abs(Math.cos(a)) * 6) * .09, hue = tone(p.x, p.y, p.z, under, false); col.push(hue.r, hue.g, hue.b); }
      }
      for (let i = 0; i < nx; i++) for (let j = 0; j < na; j++) { const k = i * (na + 1) + j, m = k + na + 1; index.push(k, k + 1, m, m, k + 1, m + 1); }
      const geo = new T.BufferGeometry();
      geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
      if (painted) geo.setAttribute('color', new T.Float32BufferAttribute(col, 3));
      geo.setIndex(index); geo.computeVertexNormals();
      return mesh(geo, material, parent);
    }

    const group = new T.Group(), spin = new T.Group(), rig = new T.Group(), trunk = new T.Group();
    group.add(spin); spin.add(rig); rig.add(trunk);
    const NECK = .98, head = new T.Group(); head.position.set(NECK, 0, 0); trunk.add(head);
    loft(-.42, 1.14, -Math.PI / 2, Math.PI * 1.5, 1, 40, 48, hide, trunk, 0, true);
    loft(.86, 1.86, -Math.PI / 2, Math.PI * 1.5, 1.006, 34, 48, hide, head, NECK, true);
    const onHead = (x, a, out) => hideAt(x, a, out).sub(new T.Vector3(NECK, 0, 0));
    const R = Math.PI, side = z => z > 0 ? Math.atan2(1, 0) : 0;
    // the flank angle on either side: s is +1 right (+z) or -1 left, h is how far up (-1 belly .. 1 spine)
    const flank = (s, h) => { const a = Math.asin(clamp(h, -.98, .98)); return s > 0 ? a : R - a; };

    // the mouth: one long line from ear to ear round the snout
    const lipAt = t => { const x = 1.86 - Math.abs(t) * .86, a = flank(t >= 0 ? 1 : -1, -.16 - .1 * Math.abs(t) + (B.lid > .55 ? -.06 : .04) * Math.abs(t)); return onHead(Math.min(1.845, x), a, 1.025); };
    line(Array.from({ length: 21 }, (_, i) => lipAt(i / 10 - 1)), .03 * B.head, lip, head);
    const jaw = new T.Group(); head.add(jaw); jaw.visible = false;
    ball(.24 * B.head, keep(new T.MeshBasicMaterial({ color: '#55121e' })), jaw, .62, -.12, 0, .8, .62, 1.7);
    ball(.15 * B.head, cel('#e8707c'), jaw, .68, -.2, 0, .9, .4, 1.4);
    const blep = new T.Group(); head.add(blep); blep.visible = false;
    ball(.1, cel('#e8707c'), blep, .82, -.2, .1, .8, 1.25, 1);
    const throat = ball(.3 * B.head, under, head, .34, -.17, 0, 1.2, .7, 1.3);
    for (const s of [-1, 1]) { const p = onHead(1.77, flank(s, .72), 1.0); ball(.028, black, head, p.x, p.y, p.z); }
    // eyes: bulging on top of the skull, a heavy lid lying across each
    const eyes = [], er = .21 * (B.head > 1.2 ? .9 : 1) * (id === 'shadow' ? 1.14 : 1);
    for (const s of [-1, 1]) {
      const eye = new T.Group(); eye.position.copy(onHead(1.34, flank(s, .8), .93)); eye.position.y += er * .42; eye.rotation.y = -s * .62; head.add(eye);
      ball(er * 1.14, skin, eye, -.05, -er * .2, 0, 1, .95, 1);
      const orb = new T.Group(); orb.position.set(.06, .03, 0); eye.add(orb);
      ball(er, keep(new T.MeshBasicMaterial({ color: B.iris })), orb, 0, 0, 0, .96, 1, 1);
      // a ring of white behind the iris, so the look can be read from far off
      const iris = id === 'nunchaku' || id === 'dumpling';
      if (iris) ball(er * .99, white, orb, -.014, 0, 0, .96, 1.04, 1.04);
      const pupil = ball(er * (iris ? .52 : .4), black, orb, er * (iris ? .78 : .87), -.012, 0, .34, id === 'shadow' ? 1.35 : .62, id === 'shadow' ? .4 : 1.45);
      ball(er * .13, white, orb, er * .93, er * .24, -er * .22);
      const lid = mesh(new T.SphereGeometry(er * 1.07, 20, 10, 0, TAU, 0, Math.PI * .5), skin, orb);
      const edge = mesh(new T.TorusGeometry(er * 1.065, .018, 5, 22, Math.PI), mark, lid); edge.rotation.set(Math.PI / 2, 0, -Math.PI / 2);
      const shut = mesh(new T.TorusGeometry(er * .6, .024, 5, 14, Math.PI), black, orb, er * 1.02, -.04, 0); shut.rotation.y = Math.PI / 2; shut.visible = false;
      if (B.brows) { ball(.1, white, eye, .08, er * 1.02, s * .02, .75, .38, 1.9); line([new T.Vector3(.08, er, s * .16), new T.Vector3(.04, er * .5, s * .34), new T.Vector3(-.04, -er * .3, s * .42)], .026, white, eye); }
      if (B.horns) { const h = mesh(new T.ConeGeometry(.1, .34, 5), mark, eye, -.08, er * 1.24, s * .04); h.rotation.set(s * .4, 0, .3); }
      eyes.push({ lid, pupil, shut, side: s });
    }
    // ear drums, the great glands of a toad, warts, the long back folds of a leopard frog
    for (const s of [-1, 1]) {
      const p = onHead(1.02, flank(s, .24), 1.005), drum = ball(.12 * (B.ears || 1), mark, head, p.x, p.y, p.z, 1, 1, .22); drum.rotation.y = 0;
      ball(.075 * (B.ears || 1), cel(B.lip), head, p.x, p.y, p.z + s * .018, 1, 1, .2);
      if (B.glands) { const q = hideAt(.78, flank(s, .7), .99); const g = ball(.17, cel('#a08a54'), trunk, q.x, q.y, q.z, 2, .75, .9); g.rotation.y = s * .2; }
      if (B.folds) line(Array.from({ length: 9 }, (_, i) => hideAt(-.1 + i * .14, flank(s, .74), 1.02)), .034, under, trunk);
      if (B.cheeks) { const q = onHead(1.34, flank(s, -.12), .9); ball(.2, under, head, q.x, q.y, q.z, 1.1, .86, 1); const r2 = onHead(1.36, flank(s, .02), 1.1); ball(.09, cel('#f08a7c'), head, r2.x, r2.y, r2.z, .9, .62, .5); }
    }
    for (let i = 0; i < (B.warts || 0); i++) {
      const x = -.2 + rnd() * 1.2, p = hideAt(x, flank(rnd() < .5 ? -1 : 1, .15 + rnd() * .83), .99);
      ball(.035 + rnd() * .05, rnd() < .5 ? mark : cel('#a08a54'), trunk, p.x, p.y, p.z);
    }

    // ---- what the school wears ----------------------------------------------------------------------------------
    const band = (x, material, r, parent, shift = 0, from = -R / 2, to = R * 1.5) =>
      line(Array.from({ length: 33 }, (_, i) => { const p = hideAt(x, from + (to - from) * i / 32, 1.05); p.x -= shift; return p; }), r, material, parent);
    if (B.vest) {
      const cloth = cel(fancy ? '#e8e0cc' : B.vest, { side: T.DoubleSide });
      loft(.18, 1.02, -.5, R + .5, 1.075, 14, 36, cloth, trunk, 0, false);
      for (const x of [.18, 1.02]) band(x, trim, .032, trunk, 0, -.5, R + .5);
    }
    if (B.sash || B.vest || B.apron) band(.14, cel(B.sash || B.trim), .07, trunk);
    if (B.sash) for (const s of [0, 1]) { const tail = rod(.05, .02, .55, cel(B.sash), trunk, .14, -.1, .62); tail.rotation.set(.2, 0, 2.6 + s * .5); }
    if (B.apron) { loft(-.05, .62, -R * .92, -R * .08, 1.07, 8, 16, cel(B.apron, { side: T.DoubleSide }), trunk, 0, false); band(.62, trim, .03, trunk, 0, -R * .92, -R * .08); }
    if (B.beads) for (let i = 0; i < 18; i++) { const a = -R / 2 + i / 18 * TAU, p = hideAt(1.04 - Math.max(0, -Math.sin(a)) * .12, a, 1.1); ball(.082, cel(i % 9 ? '#5c2c18' : '#d8a838'), trunk, p.x, p.y, p.z); }
    if (B.band) {
      band(1.17, cel(B.band), .055, head, NECK, 0, R);
      for (const s of [-1, 1]) { const p = onHead(1.12, flank(s, .93), 1.06); line([p, p.clone().add(new T.Vector3(-.3, .06, s * .14)), p.clone().add(new T.Vector3(-.66, -.08, s * .1))], .034, cel(B.band), head); }
    }
    if (B.guard) { const g = mesh(new T.SphereGeometry(.34, 14, 8, 0, TAU, 0, R * .5), cel(B.guard), trunk, .9, .24, .66 * B.fat); g.rotation.x = .9; for (let i = 0; i < 3; i++) mesh(new T.ConeGeometry(.05, .2, 5), gold, g, -.16 + i * .16, .36, 0); }
    if (B.helmet) {
      const cap = mesh(new T.SphereGeometry(.56, 18, 10, 0, TAU, 0, R * .42), cel(B.helmet, { side: T.DoubleSide }), head, .02, at(1.0).top - .22, 0); cap.scale.set(1, .9, 1.12); cap.rotation.z = .2;
      mesh(new T.TorusGeometry(.53, .03, 5, 24), cel('#2a2c20'), cap, 0, .15, 0).rotation.x = R / 2;
    }
    if (B.belt) for (let i = 0; i < 4; i++) { const p = hideAt(.34 + i * .16, flank(1, -.1 - i * .16), 1.12); ball(.1, cel('#4c5c30'), trunk, p.x, p.y, p.z, 1, 1.25, 1); ball(.04, gold, trunk, p.x, p.y + .13, p.z); }
    if (B.hat === 'cowboy') {
      const hat = new T.Group(); hat.position.set(.0, at(1.0).top + .34, 0); hat.rotation.z = .14; head.add(hat);
      const felt = cel('#6c4020', { side: T.DoubleSide });
      const brim = mesh(new T.CylinderGeometry(.8, .72, .05, 22, 1, true), felt, hat, 0, -.1, 0); brim.scale.z = 1.05;
      mesh(new T.RingGeometry(.3, .8, 22), felt, hat, 0, -.075, 0).rotation.x = -R / 2;
      mesh(new T.CylinderGeometry(.3, .38, .36, 16), felt, hat, 0, .08, 0);
      mesh(new T.TorusGeometry(.375, .035, 5, 20), trim, hat, 0, -.05, 0).rotation.x = R / 2;
    } else if (B.hat === 'leaf') {
      const hat = new T.Group(); hat.position.set(-.04, at(1.0).top + .34, 0); hat.rotation.z = .2; head.add(hat);
      mesh(new T.ConeGeometry(.72, .24, 9, 1, true), cel('#3c8c3c', { side: T.DoubleSide }), hat);
      line([new T.Vector3(0, .12, 0), new T.Vector3(-.06, .34, .02), new T.Vector3(-.2, .42, .04)], .035, wood, hat);
    } else if (B.hat) {
      const hat = new T.Group(); hat.position.set(.0, at(1.0).top + .36, 0); hat.rotation.z = .16; head.add(hat);
      mesh(new T.ConeGeometry(.82, .34, 20, 1, true), cel('#d8b868', { side: T.DoubleSide }), hat);
      mesh(new T.TorusGeometry(.8, .028, 5, 26), rope, hat, 0, -.17, 0).rotation.x = R / 2;
      ball(.08, trim, hat, 0, .19, 0);
    }
    if (B.flower) { const p = onHead(1.06, flank(1, .88), 1.08); for (let i = 0; i < 5; i++) ball(.11, cel(B.flower), head, p.x + Math.cos(i / 5 * TAU) * .12, p.y + .02, p.z + Math.sin(i / 5 * TAU) * .12, 1, .45, 1); ball(.07, gold, head, p.x, p.y + .06, p.z); }
    if (B.beard) for (const s of [-1, 1]) line([lipAt(s * .34), lipAt(s * .5).add(new T.Vector3(.1, -.22, s * .05)), lipAt(s * .6).add(new T.Vector3(.05, -.56, s * .1))], .038, white, head);
    if (fancy) for (const s of [-1, 1]) { const p = onHead(1.0, flank(s, .05), 1.07); mesh(new T.TorusGeometry(.085, .024, 6, 14), gold, head, p.x, p.y - .12, p.z); }

    // ink: flames curling up the chest, rolling waves on the flanks
    const ink = B.ink && cel(B.ink);
    if (ink) for (const s of [-1, 1]) {
      const on = (x, h, out = 1.035) => hideAt(x, flank(s, h), out), deep = B.coat ? 1.04 : 1.035;
      for (let f = 0; f < 3; f++) line(Array.from({ length: 11 }, (_, i) => { const t = i / 10; return onHead(1.46 - f * .2 + Math.sin(t * 8) * .07 * (1 - t * .5), flank(s, -.8 + f * .1 + t * (.6 - f * .08)), 1.07); }), .062 - f * .008, ink, head);
      for (const [cx, ch, r] of [[.02, .24, .2], [.5, .08, .16]]) line(Array.from({ length: 22 }, (_, i) => { const t = i / 21, a = t * 10, q = r * (1 - t * .8); return on(cx + Math.cos(a) * q, ch + Math.sin(a) * q * 1.6, deep); }), .03, ink, trunk);
      line(Array.from({ length: 11 }, (_, i) => on(-.2 + i * .09, -.12 + Math.sin(i * 1.3) * .1)), .028, ink, trunk);
      const brow = [0, 1, 2].map(i => onHead(1.12 + i * .13, flank(s, .12 - i * .12), 1.045)); line(brow, .028, ink, head);
    }
    if (B.coat) {
      const cloth = cel(B.coat, { side: T.DoubleSide });
      loft(-.3, .94, -.34, R + .34, 1.12, 18, 36, cloth, trunk, 0, false);
      band(.94, trim, .045, trunk, 0, -.34, R + .34);
      for (let i = 0; i < 26; i++) { const a = -.3 + i / 25 * (R + .6), p = hideAt(.9, a, 1.13), q = hideAt(.72, a, 1.3); const tuft = mesh(new T.ConeGeometry(.085, .34, 5), cel(i % 2 ? '#2a2428' : '#3c343a'), trunk, p.x, p.y, p.z); tuft.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), q.sub(p).normalize()); }
    }
    if (B.chain) for (let i = 0; i < 17; i++) { const t = i / 16, a = -R * .5 + (t - .5) * 2.1, p = hideAt(1.16 - Math.sin(t * R) * .06, a, 1.09); ball(.05, gold, trunk, p.x, p.y + (1 - Math.sin(t * R)) * .06, p.z); if (i === 8) ball(.12, gold, trunk, p.x + .02, p.y - .12, p.z, .5, 1, 1); }
    if (B.scowl) for (const s of [-1, 1]) line([onHead(1.66, flank(s, .93), 1.0).add(new T.Vector3(.02, er * .9, -s * .01)), onHead(1.34, flank(s, .8), .93).add(new T.Vector3(.04, er * 1.95, s * er * .5)), onHead(1.08, flank(s, .62), 1.0).add(new T.Vector3(0, er * 2.1, s * er * .9))], .046, mark, head);
    if (B.scar) { const s = -1; line([onHead(1.28, flank(s, .98), 1.2).add(new T.Vector3(.05, er * 1.6, 0)), onHead(1.52, flank(s, .5), 1.08), onHead(1.6, flank(s, .12), 1.05)], .022, cel('#e8b0a0'), head); }
    if (B.shades) {
      const glass = keep(new T.MeshBasicMaterial({ color: '#101418' })), at_ = [-1, 1].map(s => onHead(1.34, flank(s, .8), .93).add(new T.Vector3(er * 1.3, er * .5, s * er * .4)));
      for (const p of at_) { ball(er * .92, glass, head, p.x, p.y, p.z, .3, .72, 1.25); ball(er * .18, white, head, p.x + er * .3, p.y + er * .2, p.z - er * .4, .4, 1, 2); }
      line(at_, .025, gold, head);
    }
    if (B.mohawk) for (let i = 0; i < 6; i++) { const x = 1.5 - i * .2, c = mesh(new T.ConeGeometry(.1, .42 - Math.abs(i - 2) * .04, 6), cel(B.mohawk), head, x - NECK, at(x).top + .14, 0); c.rotation.z = .25 + i * .1; }
    if (B.grin) line(Array.from({ length: 17 }, (_, i) => { const t = i / 16 * 1.6 - .8, p = lipAt(t); p.y -= .05 * (1 - t * t); p.x += .012; return p; }), .05 * B.head, white, head);
    // white hair: brows that droop to the jaw, a crest, a wisp of beard
    if (B.tufts) {
      const hair = cel(B.tufts, { emissiveIntensity: .2 });
      for (let i = 0; i < 11; i++) { const a = (i - 5) / 5, c = mesh(new T.ConeGeometry(.07, .5 - Math.abs(a) * .18, 5), hair, head, .1 - Math.abs(a) * .1, at(1.1).top + .14, a * .34); c.rotation.set(a * .9, 0, .75); }
      for (const s of [-1, 1]) line([onHead(1.66, flank(s, .72), 1.12).add(new T.Vector3(0, er * .9, 0)), onHead(1.5, flank(s, .55), 1.16).add(new T.Vector3(0, er * .5, s * .06)), onHead(1.36, flank(s, .12), 1.12).add(new T.Vector3(0, -.04, s * .08)), onHead(1.3, flank(s, -.4), 1.1).add(new T.Vector3(0, -.2, s * .1))], .05, hair, head);
      line([lipAt(0).add(new T.Vector3(0, -.08, 0)), lipAt(0).add(new T.Vector3(.08, -.3, 0)), lipAt(0).add(new T.Vector3(-.02, -.55, .04))], .05, hair, head);
    }
    // a painted diamond across each eye
    if (B.mask) { const paint = cel(B.mask, { side: T.DoubleSide }); for (const s of [-1, 1]) for (const [h0, h1, x1] of [[.62, -.12, 1.72], [.62, .98, 1.02], [.5, -.05, .96]]) { const a = onHead(1.34, flank(s, h0), 1.09), b = onHead(x1, flank(s, h1), 1.05); line([a, a.clone().lerp(b, .5).multiplyScalar(1.03), b], .085, paint, head); } }
    // face paint: a long stroke under the eye that sweeps up past it
    if (B.swoops) { const paint = cel(B.swoops); for (const s of [-1, 1]) { line([onHead(1.74, flank(s, .2), 1.05), onHead(1.42, flank(s, .2), 1.08), onHead(1.1, flank(s, .46), 1.08), onHead(.9, flank(s, .84), 1.12)], .058, paint, head); line([onHead(1.3, flank(s, .12), 1.07), onHead(1.02, flank(s, .14), 1.07)], .036, paint, head); } }
    if (B.goggles) for (const s of [-1, 1]) { const p = onHead(1.3, flank(s, .93), 1.16); const rim = mesh(new T.TorusGeometry(.13, .038, 6, 18), gold, head, p.x, p.y, p.z); rim.rotation.y = Math.PI / 2 - s * .4; const glass = ball(.11, cel('#9ce0e8', { emissiveIntensity: .35 }), head, p.x, p.y, p.z, .35, 1, 1); glass.rotation.y = -s * .4; line([p, onHead(.9, flank(s, .6), 1.1)], .034, cel(B.sash), head); }
    // dark flames all over the back
    if (B.flames) { const paint = cel(B.flames); for (let i = 0; i < 20; i++) { const x = -.25 + rnd() * 1.15, s = i % 2 ? 1 : -1, h = -.1 + rnd() * 1.0; line([0, 1, 2, 3].map(j => hideAt(x + j * .1 + (j % 2) * .04, flank(s, Math.min(.98, h + j * .07 + (j % 2 ? .12 : 0))), 1.03)), .05, paint, trunk); }
      for (const s of [-1, 1]) for (let i = 0; i < 3; i++) line([onHead(1.1 + i * .18, flank(s, .34), 1.04), onHead(1.04 + i * .18, flank(s, .58), 1.06), onHead(.96 + i * .2, flank(s, .7), 1.04)], .042, paint, head); }
    // ridged plates down the skull and back
    if (B.ridges) { const plate = cel(B.ridges); for (let i = 0; i < 6; i++) { const x = 1.2 - i * .24, host = x > NECK ? head : trunk, c = ball(.2 - i * .012, plate, host, x - (x > NECK ? NECK : 0), at(x).top - .02, 0, .55, .62, 2.4 - i * .12); c.rotation.z = .2; ball(.04, gold, host, c.position.x, c.position.y + .12, 0); } }
    if (B.pauldrons) for (const s of [-1, 1]) { const g = new T.Group(); g.position.copy(hideAt(.84, flank(s, .46), 1.14)); g.rotation.x = s * .85; trunk.add(g); for (let i = 0; i < 3; i++) { mesh(new T.SphereGeometry(.34 - i * .04, 12, 8, 0, TAU, 0, Math.PI * .42), cel(B.pauldrons, { side: T.DoubleSide }), g, -i * .14, -.14 + i * .02, 0); } for (let i = 0; i < 3; i++) ball(.035, gold, g, -.14 + i * .14, .2, 0); }

    // the cigarette, at the corner of the mouth, and the thread of smoke off it
    const puffs = [];
    if (B.smoke) {
      const from = lipAt(.34), aim = new T.Vector3(.8, -.16, .56).normalize(), long = .62;
      const cig = new T.Group(); cig.position.copy(from); cig.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), aim); head.add(cig);
      rod(.04, .04, long * .32, cel('#d89048'), cig); rod(.038, .038, long * .68, cel('#fbf6ea', { emissiveIntensity: .25 }), cig, 0, long * .32, 0);
      ball(.042, keep(new T.MeshBasicMaterial({ color: '#ff6a1c' })), cig, 0, long, 0);
      const c = document.createElement('canvas'); c.width = c.height = 64;
      const g = c.getContext('2d'), soft = g.createRadialGradient(32, 32, 2, 32, 32, 32);
      soft.addColorStop(0, 'rgba(255,255,255,.9)'); soft.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = soft; g.fillRect(0, 0, 64, 64);
      const map = keep(new T.CanvasTexture(c)), end = from.clone().addScaledVector(aim, long);
      for (let i = 0; i < 6; i++) { const puff = new T.Sprite(keep(new T.SpriteMaterial({ map, color: '#dfe6e4', transparent: true, depthWrite: false }))); head.add(puff); puffs.push({ puff, end }); }
    }

    // ---- limbs: each length is one muscled piece, rounded at both ends so the joints run on -----------------------
    function bone(long, r0, rm, r1, parent, painted, seedX) {
      const pts = [], n = 14;
      for (let i = 0; i <= 4; i++) { const a = -R / 2 + i / 4 * R / 2; pts.push(new T.Vector2(Math.max(.001, Math.cos(a) * r0), Math.sin(a) * r0)); }
      for (let i = 1; i < n; i++) { const t = i / n; pts.push(new T.Vector2(mix(r0, r1, t) + (rm - (r0 + r1) / 2) * Math.sin(R * Math.min(1, t * 1.25)), t * long)); }
      for (let i = 0; i <= 4; i++) { const a = i / 4 * R / 2; pts.push(new T.Vector2(Math.max(.001, Math.cos(a) * r1), long + Math.sin(a) * r1)); }
      const geo = new T.LatheGeometry(pts, 14);
      if (painted) {
        const p = geo.attributes.position, col = [];
        for (let i = 0; i < p.count; i++) {
          const hue = tone(seedX + p.getY(i), p.getZ(i) * 2, p.getX(i), p.getX(i) < -rm * .45 ? 1 : 0, true);
          col.push(hue.r, hue.g, hue.b);
        }
        geo.setAttribute('color', new T.Float32BufferAttribute(col, 3));
      }
      return mesh(geo, painted ? hide : skin, parent);
    }
    const tipMat = B.orange ? cel(B.orange) : B.toepads ? under : skin;
    // a hand or foot: digits fanned from the wrist along +x, flat to the ground, webbed if it is a swimmer
    function digits(parent, list, r, web) {
      const g = new T.Group(); parent.add(g);
      const tips = list.map(([angle, long]) => {
        const end = new T.Vector3(Math.cos(angle) * long, 0, Math.sin(angle) * long);
        const d = rod(r, r * .55, long, B.orange ? tipMat : skin, g); d.rotation.set(0, -angle, -R / 2, 'YZX');
        ball(B.toepads ? r * 1.5 : r * .75, tipMat, g, end.x, 0, end.z, 1, .7, 1);
        return end;
      });
      if (web) {
        const pos = [];
        for (let i = 1; i < tips.length; i++) pos.push(0, 0, 0, tips[i - 1].x * .72, -.004, tips[i - 1].z * .72, tips[i].x * .72, -.004, tips[i].z * .72);
        const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); geo.computeVertexNormals();
        mesh(geo, cel(B.orange || B.mark, { side: T.DoubleSide }), g);
      }
      ball(r * 1.6, skin, g, 0, 0, 0, 1.2, .7, 1.2);
      return g;
    }
    const L = { thigh: .8 * B.leg, shin: .84 * B.leg, ankle: .48 * B.leg, toe: .52 * mix(1, B.leg, .5), upper: .46, fore: .4 };
    const girth = .5 + B.fat * .5;
    const hind = [-1, 1].map((s, n) => ({
      side: s,
      thigh: bone(L.thigh, .2 * girth, .235 * girth, .115, rig, true, .3 + n),
      shin: bone(L.shin, .115, .15 * girth, .07, rig, true, 1.4 + n),
      ankle: bone(L.ankle, .072, .082, .055, rig, true, 2.2 + n),
      foot: digits(rig, [[-.75, L.toe * .42], [-.38, L.toe * .62], [-.06, L.toe * .84], [.3, L.toe * 1.08], [.72, L.toe * .8]], .034, true),
    }));
    const fore = [-1, 1].map((s, n) => ({
      side: s,
      upper: bone(L.upper, .15 * B.arm, .14 * B.arm, .09 * B.arm, rig, true, .8 + n),
      lower: bone(L.fore, .092 * B.arm, .11 * B.arm, .062 * B.arm, rig, true, 1.9 + n),
      hand: digits(rig, [[-.7, .2], [-.24, .29], [.22, .31], [.68, .23]], .036 * B.arm, false),
    }));

    for (const arm of fore) {
      if (ink) for (let i = 0; i < 4; i++) { const ring = mesh(new T.TorusGeometry((.085 - i * .006) * B.arm, .014, 5, 18, TAU * .82), ink, arm.lower, 0, .06 + i * .085, 0); ring.rotation.set(R / 2 + (i % 2 ? .35 : -.35), 0, i * 1.7); }
      if (B.coat) { rod(.2 * B.arm, .15 * B.arm, L.upper * .9, cel(B.coat), arm.upper); mesh(new T.TorusGeometry(.152 * B.arm, .03, 5, 18), trim, arm.upper, 0, L.upper * .9, 0).rotation.x = R / 2; }
    }

    // ---- weapons: held along +x in the right hand, or slung across the back ---------------------------------------
    const held = new T.Group(), slung = new T.Group(), extra = new T.Group();
    rig.add(held, extra); trunk.add(slung);
    let swing = null, chainBall = null;
    if (B.weapon === 'staff') {
      const staff = g => { rod(.05, .05, 2.7, wood, g, -1.35, 0, 0).rotation.z = -R / 2; for (const x of [-1.35, 1.35]) ball(.085, gold, g, x, 0, 0); for (const x of [-1.1, 1.1]) mesh(new T.TorusGeometry(.055, .022, 5, 10), gold, g, x, 0, 0).rotation.y = R / 2; };
      staff(held); staff(slung); slung.position.set(.5, .72, 0); slung.rotation.set(.0, 1.2, .2);
    }
    if (B.weapon === 'katana') {
      const hilt = g => { rod(.05, .045, .42, cel('#2a1c30'), g, -.3, 0, 0).rotation.z = -R / 2; mesh(new T.CylinderGeometry(.11, .11, .03, 12), gold, g, .13, 0, 0).rotation.z = R / 2; };
      hilt(held);
      const curve = [new T.Vector3(.15, 0, 0), new T.Vector3(.7, .025, 0), new T.Vector3(1.2, .09, 0), new T.Vector3(1.62, .2, 0)];
      const blade = mesh(new T.TubeGeometry(new T.CatmullRomCurve3(curve), 16, .045, 4), steel, held); blade.scale.z = .34;
      hilt(slung); rod(.07, .055, 1.5, cel('#6c1c24'), slung, .15, 0, 0).rotation.z = -R / 2;
      if (opts.blade) held.scale.setScalar(opts.blade);
      slung.position.set(.34, .62, -.08); slung.rotation.set(0, .34, .16);
    }
    if (B.weapon === 'sai') for (const [g, s] of [[held, 1], [extra, -1]]) {
      rod(.038, .038, .26, cel('#8c2c24'), g, -.18, 0, 0).rotation.z = -R / 2;
      rod(.032, .004, .72, steel, g, .08, 0, 0).rotation.z = -R / 2;
      for (const k of [-1, 1]) line([new T.Vector3(.08, 0, 0), new T.Vector3(.13, 0, k * .13), new T.Vector3(.36, 0, k * .16)], .02, steel, g);
    }
    if (B.weapon === 'nunchaku') {
      const stick = g => { rod(.052, .046, .66, wood, g, 0, 0, 0).rotation.z = -R / 2; mesh(new T.TorusGeometry(.05, .016, 5, 10), gold, g, .04, 0, 0).rotation.y = R / 2; mesh(new T.TorusGeometry(.046, .016, 5, 10), gold, g, .62, 0, 0).rotation.y = R / 2; };
      const grip = new T.Group(); grip.position.x = -.3; held.add(grip); stick(grip);
      swing = new T.Group(); swing.position.x = .36; held.add(swing);
      for (let i = 0; i < 4; i++) ball(.03, steel, swing, .05 + i * .065, 0, 0);
      const far = new T.Group(); far.position.x = .3; swing.add(far); stick(far);
    }
    if (B.weapon === 'anchor') {
      const iron = cel('#565c68', { emissiveIntensity: .14 });
      const anchor = g => {
        rod(.075, .075, 1.6, iron, g, -.3, 0, 0).rotation.z = -R / 2;
        mesh(new T.TorusGeometry(.15, .045, 6, 16), gold, g, -.42, 0, 0);
        rod(.055, .055, .7, iron, g, .1, -.35, 0);
        for (const s of [-1, 1]) { line([new T.Vector3(1.34, 0, 0), new T.Vector3(1.24, s * .34, 0), new T.Vector3(.94, s * .56, 0)], .08, iron, g); const tip = mesh(new T.ConeGeometry(.14, .3, 5), steel, g, .86, s * .6, 0); tip.rotation.z = R / 2 + s * -.6; }
      };
      anchor(held); anchor(slung); slung.position.set(-.1, .86, -.2); slung.rotation.set(0, .5, .55);
    }
    if (B.weapon === 'fan') {
      const open = new T.Group(); open.position.x = .1; held.add(open); swing = open;
      mesh(new T.CircleGeometry(.66, 16, -1.15, 2.3), cel('#c8385c', { side: T.DoubleSide }), open).rotation.x = -.3;
      for (let i = 0; i < 7; i++) { const a = -1.15 + i * .383; const rib = rod(.018, .012, .68, cel('#3a2418'), open); rib.rotation.set(-.3, 0, a - R / 2, 'XZY'); }
      mesh(new T.RingGeometry(.54, .68, 16, 1, -1.15, 2.3), gold, open, 0, 0, .006).rotation.x = -.3;
    }
    if (B.weapon === 'hammer') {
      swing = new T.Group(); held.add(swing);
      for (let i = 0; i < 9; i++) mesh(new T.TorusGeometry(.06, .018, 5, 8), steel, swing, .12 + i * .11, 0, 0).rotation.x = i % 2 ? 0 : R / 2;
      chainBall = new T.Group(); chainBall.position.x = 1.3; swing.add(chainBall);
      ball(.27, cel('#4a4e58'), chainBall, 0, 0, 0);
      for (const d of [[1,0,0], [0,1,0], [0,-1,0], [0,0,1], [0,0,-1], [.7,.7,0], [.7,-.7,0]]) { const v = new T.Vector3(...d).normalize(), c = mesh(new T.ConeGeometry(.07, .2, 5), steel, chainBall, v.x * .3, v.y * .3, v.z * .3); c.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), v); }
    }
    if (B.weapon === 'pistol') for (const [g, s] of [[held, 1], [extra, -1]]) {
      const iron = cel('#3c4048', { emissiveIntensity: .12 });
      mesh(new T.BoxGeometry(.16, .34, .12), wood, g, -.04, -.1, 0).rotation.z = -.25;
      mesh(new T.CylinderGeometry(.11, .11, .17, 8), iron, g, .1, .08, 0).rotation.z = R / 2;
      rod(.055, .05, .46, iron, g, .18, .1, 0).rotation.z = -R / 2;
      mesh(new T.BoxGeometry(.04, .06, .03), gold, g, .62, .17, 0);
    }
    let nade = null;
    if (B.weapon === 'grenade') {
      const bomb = g => { ball(.19, cel('#4c5c30'), g, 0, 0, 0, 1, 1.15, 1); mesh(new T.CylinderGeometry(.06, .06, .08, 8), steel, g, 0, .24, 0); ball(.05, gold, g, .06, .3, 0); };
      nade = new T.Group(); nade.position.set(.14, .05, 0); held.add(nade); bomb(nade);
      slung.position.set(.1, .66, 0); for (const s of [-1, 1]) { const g = new T.Group(); g.position.set(0, 0, s * .2); g.scale.setScalar(.8); slung.add(g); bomb(g); }
    }
    let shaft = null;
    if (B.weapon === 'spear') {
      const spear = g => { rod(.035, .035, 2.6, wood, g, -1.3, 0, 0).rotation.z = -R / 2; mesh(new T.ConeGeometry(.1, .42, 6), steel, g, 1.48, 0, 0).rotation.z = -R / 2; mesh(new T.TorusGeometry(.06, .03, 5, 10), cel('#b83c2c'), g, 1.24, 0, 0).rotation.y = R / 2; };
      shaft = new T.Group(); held.add(shaft); spear(shaft); spear(slung); slung.position.set(.4, .66, -.16); slung.rotation.set(0, .28, .3);
    }
    let string = null, nocked = null;
    if (B.weapon === 'bow') {
      const bow = g => line(Array.from({ length: 11 }, (_, i) => { const t = i / 5 - 1; return new T.Vector3(-.3 * t * t, t * .85, 0); }), .034, wood, g);
      bow(extra);
      string = [1, -1].map(() => mesh(new T.CylinderGeometry(.009, .009, 1, 4), white, extra));
      nocked = new T.Group(); extra.add(nocked); rod(.018, .018, 1.1, wood, nocked, 0, 0, 0).rotation.z = -R / 2; mesh(new T.ConeGeometry(.055, .18, 5), steel, nocked, 1.16, 0, 0).rotation.z = -R / 2;
      const back = new T.Group(); back.scale.setScalar(.9); slung.add(back); bow(back); slung.position.set(.3, .68, -.2); slung.rotation.set(1.2, 0, .5);
    }
    // the sweep a blow leaves in the air, and the star where it lands
    const arcMat = keep(new T.MeshBasicMaterial({ color: B.weapon === 'fan' ? '#ffd0e0' : '#fff6c0', transparent: true, depthWrite: false, side: T.DoubleSide }));
    const arc = mesh(new T.RingGeometry(1.15, 1.55, 28, 1, -1.0, 2.0), arcMat, rig); arc.visible = false; arc.castShadow = false;
    const star = new T.Group(); rig.add(star); star.visible = false;
    const flash = keep(new T.MeshBasicMaterial({ color: '#fff0a0', transparent: true, depthTest: false }));
    for (let i = 0; i < 4; i++) { const a = i * R / 2 + .4, ray = mesh(new T.ConeGeometry(.1, .7, 4), flash, star, 0, Math.cos(a) * .4, Math.sin(a) * .4); ray.rotation.x = a; ray.renderOrder = 12; ray.castShadow = false; }
    const tongue = new T.Group(); tongue.position.set(.7, -.1, 0); head.add(tongue); tongue.visible = false;
    const pink = cel('#e8707c'), cord = mesh(new T.CylinderGeometry(.065, .085, 1, 8), pink, tongue, .5, 0, 0); cord.rotation.z = -R / 2;
    const tip = ball(.15, pink, tongue, 1, 0, 0, 1, .85, 1);
    const irons = [], flag = cel('#e8503c');
    for (let i = 0; i < 5; i++) {
      const iron = new T.Group(); iron.position.copy(hideAt(.1 + i * .18, flank(i % 2 ? 1 : -1, .8), .96)); trunk.add(iron);
      rod(.02, .02, .6, black, iron); mesh(new T.ConeGeometry(.1, .22, 4), flag, iron, .1, .52, 0).rotation.z = -R / 2;
      iron.rotation.set((i % 2 ? 1 : -1) * .5, 0, .3); iron.visible = false; irons.push(iron);
    }
    const pad = new T.Group();
    const leaf = mesh(new T.CircleGeometry(1, 24, .22, TAU - .44), cel('#5c9a40', { side: T.DoubleSide }), pad); leaf.rotation.x = -R / 2; leaf.castShadow = false;
    const vein = cel('#9ac456');
    for (let i = 0; i < 7; i++) { const a = .5 + i * .84; mesh(new T.BoxGeometry(.9, .012, .018), vein, pad, Math.cos(a) * .45, .012, Math.sin(a) * .45).rotation.y = -a; }

    // ---- posing -----------------------------------------------------------------------------------------------------
    const UP = new T.Vector3(0, 1, 0), X = new T.Vector3(1, 0, 0), dir = new T.Vector3(), a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3(), basis = new T.Matrix4(), zed = new T.Vector3(), why = new T.Vector3();
    const blank = () => ({ pitch: 0, hind: [0, 1].map(() => [0, 1, 2, 3].map(() => new T.Vector3())), fore: [0, 1].map(() => [0, 1, 2].map(() => new T.Vector3())), grounded: 1 });
    const want = blank(), now = blank();
    function set(pose, from, to = from, t = 0) {
      pose.pitch = mix(from.pitch, to.pitch, t);
      for (let n = 0; n < 2; n++) {
        for (let i = 0; i < 4; i++) pose.hind[n][i].fromArray(from.hind[i]).lerp(b.fromArray(to.hind[i]), t).normalize();
        for (let i = 0; i < 3; i++) pose.fore[n][i].fromArray(from.fore[i]).lerp(b.fromArray(to.fore[i]), t).normalize();
      }
    }
    const limbTo = (list, from, to, t) => list.forEach((v, i) => v.fromArray(from[i]).lerp(b.fromArray(to[i]), t).normalize());
    // lay a piece from a joint along a direction; returns the far joint
    function lay(part, joint, d, side, long) {
      dir.set(d.x, d.y, d.z * side);
      part.position.copy(joint); part.quaternion.setFromUnitVectors(UP, dir);
      joint.addScaledVector(dir, long);
    }
    function orient(g, at_, d, side, roll = 0) {
      dir.set(d.x, d.y, d.z * side).normalize();
      zed.crossVectors(dir, UP); if (zed.lengthSq() < 1e-4) zed.set(0, 0, 1); zed.normalize();
      why.crossVectors(zed, dir);
      basis.makeBasis(dir, why, zed); g.position.copy(at_); g.quaternion.setFromRotationMatrix(basis);
      if (roll) g.rotateX(roll);
    }
    const hipB = [-1, 1].map(s => new T.Vector3(.06, -.02, s * .3 * B.fat)), shoulderB = [-1, 1].map(s => new T.Vector3(.98, -.16, s * .42 * mix(B.fat, B.head, .5)));
    const hips = [new T.Vector3(), new T.Vector3()], shoulders = [new T.Vector3(), new T.Vector3()], joint = new T.Vector3(), hands = [new T.Vector3(), new T.Vector3()], handDir = [new T.Vector3(), new T.Vector3()];
    const turnZ = (v, r) => v.set(v.x * Math.cos(r) - v.y * Math.sin(r), v.x * Math.sin(r) + v.y * Math.cos(r), v.z);

    const phase = rnd() * 9, scale = opts.size * .34 * B.k;
    let wet = 0, rootY = .42, stand = 0, turned = null, lastHp = null, lastSpun = null, hit = -9, bonk = -9, landed = -9, was = 'sit';
    const padAt = { x: null, z: null };

    function update(dt, frog, time) {
      if (lastHp !== null && frog.hp < lastHp) hit = time;
      lastHp = frog.hp;
      if (frog.spun !== lastSpun) { if (frog.spun !== undefined) bonk = time; lastSpun = frog.spun; }
      const mood = frog.mood, k = frog.dur ? clamp(1 - frog.t / frog.dur, 0, 1) : 0;
      if ((mood === 'sit' || mood === 'ride') && was === 'leap') landed = time;
      was = mood;
      // (aim and fire are the ranged frogs' wind-up and release: the same two beats as a blow)
      const board = mood === 'board' || mood === 'aim', strike = mood === 'strike' || mood === 'fire', fighting = board || strike, shooting = mood === 'aim' || mood === 'fire', kick = frog.move === 'kick' && !shooting;
      const idle = mood === 'sit' || mood === 'ride', settle = time - landed;
      const flinch = Math.max(0, 1 - (time - hit) * 3), tumble = Math.max(0, 1 - (time - bonk) / .8);

      // -- which pose -------------------------------------------------------------------------------------------
      let grounded = 1, quick = 14;
      stand = clamp(stand + ((fighting ? 1 : 0) - stand) * Math.min(1, dt * 10), 0, 1);
      const swimming = mood === 'swim';
      let webs = [1, 1];
      if (swimming) {
        grounded = 0; quick = 22;
        const c = frog.stroke || 0;
        for (let n = 0; n < 2; n++) {
          if (frog.still) {
            // treading water: the legs take turns kicking and the hands scull, so it is never just parked there
            const tread = Math.sin(time * 3 + phase);   // resting at the surface: both legs scull together, gently
            limbTo(want.hind[n], HANG.hind, TUCK.hind, .35 + tread * .3);
            limbTo(want.fore[n], DANGLE, SWEPT, .3 - tread * .2);
            webs[n] = HANG.web;
            continue;
          }
          const at_ = c;   // both legs together: draw up, kick out and round, close, glide
          let i = 1; while (i < STROKE.length - 1 && STROKE[i][0] < at_) i++;
          const [t0, p0] = STROKE[i - 1], [t1, p1] = STROKE[i], t = ease(clamp((at_ - t0) / (t1 - t0), 0, 1));
          limbTo(want.hind[n], p0.hind, p1.hind, t);
          limbTo(want.fore[n], p0.fore, p1.fore, t);   // hands lie back along the flanks on the kick and the glide, and come forward only to recover
          webs[n] = mix(p0.web, p1.web, t);
        }
        want.pitch = frog.still ? .42 : .03;   // flat in the water when going somewhere
      }
      else if (mood === 'crouch') { set(want, SIT, COIL, ease(Math.min(1, k * 1.6))); }
      else if (mood === 'leap') {
        quick = 30;
        const keys = [[0, COIL], [.07, DRIVE1], [.13, DRIVE2], [.22, EXTEND], [.44, GLIDE], [.74, REACH], [.92, IMPACT], [1, SIT]];
        let i = 1; while (i < keys.length - 1 && keys[i][0] < k) i++;
        set(want, keys[i - 1][1], keys[i][1], clamp((k - keys[i - 1][0]) / (keys[i][0] - keys[i - 1][0]), 0, 1));
        grounded = k < .2 || k > .9 ? 1 : 0;
        // the ninja leap: over once in the air, then one leg out in front
        if (frog.ninja && k > .56 && k < .9) { limbTo(want.hind[1], STAND.hind, KICK, clamp((k - .56) * 9, 0, 1)); limbTo(want.fore[1], WOUND, STRUCK, clamp((k - .6) * 6, 0, 1)); }
      } else if (mood === 'caught') {
        set(want, GLIDE); grounded = 0;
        for (let n = 0; n < 2; n++) { want.hind[n][1].y += Math.sin(time * 17 + n * 3) * .7; want.hind[n][1].normalize(); want.fore[n][0].set(Math.sin(time * 13 + n * 2) * .5, .8, .6).normalize(); want.fore[n][1].set(.2, .9, Math.cos(time * 15 + n) * .6).normalize(); }
      } else if (fighting) {
        set(want, SIT, STAND, stand);
        const wind = board ? ease(Math.min(1, k * 2)) : 1, go = strike ? ease(Math.min(1, k * 3.2)) : 0;
        if (frog.move === 'spin' && strike) {
          // the big one: arms and legs flung wide while the whole frog whirls
          for (const n of [0, 1]) { limbTo(want.fore[n], STAND.fore, PALMOUT, go); limbTo(want.hind[n], STAND.hind, KICK, n ? go : go * .6); }
          want.pitch += .1;
        } else if (kick) {
          const n = frog.seat > 0 ? 1 : 0;
          if (board) limbTo(want.hind[n], STAND.hind, CHAMBER, wind); else limbTo(want.hind[n], CHAMBER, KICK, go);
          want.pitch += board ? wind * .14 : .14 + go * .3;
        } else if (shooting && !B.ranged) {
          if (board) limbTo(want.fore[1], STAND.fore, WOUND, wind); else limbTo(want.fore[1], WOUND, STRUCK, go);
          want.pitch += board ? wind * .08 : -go * .2;
        } else if (B.weapon === 'pistol') {
          for (const n of [0, 1]) if (board) limbTo(want.fore[n], STAND.fore, AIM, wind); else limbTo(want.fore[n], AIM, RECOIL, Math.sin(go * R));
          want.pitch += strike ? Math.sin(go * R) * .14 : 0;
        } else if (B.weapon === 'bow') {
          limbTo(want.fore[0], STAND.fore, AIM, board ? wind : 1);
          if (board) limbTo(want.fore[1], STAND.fore, DRAWN, wind); else limbTo(want.fore[1], DRAWN, PALMBACK, go);
        } else if (B.weapon === 'palm' || B.weapon === 'belly') {
          for (const n of [0, 1]) if (B.weapon === 'belly' || n === 1) {
            if (board) limbTo(want.fore[n], STAND.fore, PALMBACK, wind); else limbTo(want.fore[n], PALMBACK, PALMOUT, go);
          }
          want.pitch += B.weapon === 'belly' ? (board ? wind * .35 : .35 - go * .9) : (board ? -wind * .08 : -go * .2);
        } else {
          if (board) limbTo(want.fore[1], STAND.fore, WOUND, wind); else limbTo(want.fore[1], WOUND, STRUCK, go);
          if (B.weapon === 'sai') { if (board) limbTo(want.fore[0], STAND.fore, PALMBACK, wind); else limbTo(want.fore[0], PALMBACK, PALMOUT, go); }
          want.pitch += board ? wind * .08 : -go * .2;
        }
      } else {
        set(want, B.upright ? SUMO : SIT);
        if (settle < .3) set(want, IMPACT, B.upright ? SUMO : SIT, ease(settle / .3));
        // sitting about: a chin propped on one hand, now and then
        if (idle && settle > 1 && ((time + phase) % 12) < 3.5 && (id === 'teamaster' || id === 'ironbelly' || id === 'dumpling' || id === 'sensei')) {
          want.fore[0][0].set(.55, -.55, .62).normalize(); want.fore[0][1].set(.2, .96, -.2).normalize(); want.fore[0][2].set(.3, .9, -.3).normalize(); want.chin = 1;
        }
      }
      const follow = 1 - Math.exp(-dt * quick);
      now.pitch = mix(now.pitch, want.pitch, follow);
      for (let n = 0; n < 2; n++) {
        now.hind[n].forEach((v, i) => v.lerp(want.hind[n][i], v.lengthSq() ? follow : 1).normalize());
        now.fore[n].forEach((v, i) => v.lerp(want.fore[n][i], v.lengthSq() ? follow : 1).normalize());
      }

      // -- lay the skeleton -------------------------------------------------------------------------------------
      // How high the hips ride: whatever puts the hind feet on the ground.
      let need = 0;
      for (let n = 0; n < 2; n++) {
        hips[n].copy(hipB[n]); turnZ(hips[n], now.pitch);
        const h = now.hind[n], y = hips[n].y + h[0].y * L.thigh + h[1].y * L.shin + h[2].y * L.ankle;
        // a leg lifted to kick does not hold the frog up
        if (!(fighting && kick && n === (frog.seat > 0 ? 1 : 0))) need = Math.max(need, .05 - y, .05 - (hips[n].y + h[0].y * L.thigh) + .08);
      }
      const belly = -at(.55).low * Math.cos(now.pitch) - Math.sin(now.pitch) * .4;
      need = Math.max(need, belly);
      if (grounded) rootY = mix(rootY, need, Math.min(1, dt * (mood === 'leap' ? 30 : 12)));
      else rootY = mix(rootY, .7, Math.min(1, dt * 8));
      const breath = Math.sin(time * 2.2 + phase);
      rig.position.y = rootY - .7;
      spin.position.set(0, .7, 0);
      spin.rotation.z = tumble > 0 ? (1 - tumble) * TAU : mood === 'leap' && frog.ninja ? -ease(clamp((k - .14) / .42, 0, 1)) * TAU : 0;
      trunk.rotation.z = now.pitch;
      trunk.scale.set(1, 1 + breath * .012 + flinch * .2, 1 + flinch * .1 - breath * .006);
      // the head turns down on the trunk as it rears, so the face stays to the front
      const nod = idle && ((time * .5 + phase) % 7) < 1.6;
      head.rotation.z = -Math.max(0, now.pitch - .35) * .72 + (nod ? Math.sin(time * 8) * .035 : 0) + (want.chin ? .06 : 0) - (board && B.weapon !== 'belly' ? .08 : 0);
      head.rotation.x = idle ? Math.sin(time * .7 + phase) * .05 : 0;
      want.chin = 0;

      for (let n = 0; n < 2; n++) {
        const leg = hind[n], h = now.hind[n], s = leg.side;
        joint.copy(hips[n]);
        lay(leg.thigh, joint, h[0], s, L.thigh); lay(leg.shin, joint, h[1], s, L.shin); lay(leg.ankle, joint, h[2], s, L.ankle);
        orient(leg.foot, joint, h[3], s);
        leg.foot.scale.z = webs[n];
      }
      for (let n = 0; n < 2; n++) {
        const arm = fore[n], f = now.fore[n], s = arm.side;
        shoulders[n].copy(shoulderB[n]); turnZ(shoulders[n], now.pitch);
        joint.copy(shoulders[n]);
        // sitting, the hands are planted: reach for the ground with the elbow out
        const planted = idle && !B.upright && !(n === 0 && f[1].y > .5) && settle > .12;
        if (planted) {
          const floor = -rig.position.y + .05 - (rootY - .7) * 0 - .0, target = a.set(shoulders[n].x + .14, .05 - rootY + .0, shoulders[n].z + s * .02);
          const down = c.subVectors(target, shoulders[n]), far = clamp(down.length(), .2, L.upper + L.fore - .01);
          down.normalize();
          const along = (far * far + L.upper * L.upper - L.fore * L.fore) / (2 * far), off = Math.sqrt(Math.max(0, L.upper * L.upper - along * along));
          const out = why.set(-.35, 0, s).normalize(); out.addScaledVector(down, -out.dot(down)).normalize();
          const elbow = a.copy(shoulders[n]).addScaledVector(down, along).addScaledVector(out, off);
          dir.subVectors(elbow, shoulders[n]).normalize(); arm.upper.position.copy(shoulders[n]); arm.upper.quaternion.setFromUnitVectors(UP, dir);
          const wrist = c.copy(shoulders[n]).addScaledVector(down, far);
          dir.subVectors(wrist, elbow).normalize(); arm.lower.position.copy(elbow); arm.lower.quaternion.setFromUnitVectors(UP, dir);
          joint.copy(wrist);
          orient(arm.hand, joint, f[2], s);
        } else {
          lay(arm.upper, joint, f[0], s, L.upper); lay(arm.lower, joint, f[1], s, L.fore);
          orient(arm.hand, joint, f[2], s);
        }
        hands[n].copy(joint); handDir[n].set(f[2].x, f[2].y, f[2].z * s).normalize();
      }

      // -- weapons ------------------------------------------------------------------------------------------------
      const drawn = fighting && stand > .35 && !(shooting && !B.ranged);
      held.visible = drawn; extra.visible = drawn; slung.visible = !drawn;
      if (drawn) {
        orient(held, hands[1], now.fore[1][2], 1);
        if (B.weapon === 'staff') { if (board) held.rotateZ(time * 16 * (1 - k * .5)); else held.rotateY(-.2); }
        if (B.weapon === 'sai') orient(extra, hands[0], now.fore[0][2], -1);
        if (B.weapon === 'nunchaku') swing.rotation.set(0, board ? time * 4 : .2, board ? time * 24 : mix(2.6, 0, ease(Math.min(1, k * 3))));
        if (B.weapon === 'hammer') { swing.rotation.set(0, board ? time * 14 : 0, board ? .5 : 0); }
        if (B.weapon === 'pistol') { orient(extra, hands[0], now.fore[0][2], -1); }
        if (nade) nade.visible = !(strike && k > .15);
        if (shaft) shaft.visible = !(mood === 'fire' && k > .15);
        if (string) {
          // the bow hand holds it upright; the string runs back to the other hand
          extra.position.copy(hands[0]); extra.rotation.set(0, 0, 0);
          const pull = board ? hands[1].clone().sub(hands[0]).x : -.28, nockX = Math.min(-.28, pull);
          [1, -1].forEach((end, i) => { const top = b.set(-.3, end * .85, 0), to = c.set(nockX, 0, 0).sub(top), long = to.length(); string[i].position.copy(top).addScaledVector(to, .5); string[i].quaternion.setFromUnitVectors(UP, to.normalize()); string[i].scale.y = long; });
          nocked.visible = board; nocked.position.set(nockX, 0, 0);
        }
        if (B.weapon === 'fan') swing.scale.y = board ? mix(.12, 1, ease(Math.min(1, k * 2))) : 1;
      }
      arc.visible = strike && !shooting && !kick && k < .55 && B.weapon !== 'belly' && B.weapon !== 'palm';
      if (arc.visible) { arc.position.copy(shoulders[1]); arc.rotation.set(0, 0, mix(1.3, -.5, ease(Math.min(1, k * 3.2)))); arc.position.z += .25; arcMat.opacity = .85 * (1 - k / .55); }
      star.visible = strike && k > (shooting ? 0 : .18) && k < (shooting ? .35 : .7) && (!shooting || B.weapon === 'pistol');
      if (star.visible) {
        if (kick) { const n = frog.seat > 0 ? 1 : 0; star.position.copy(hips[n]).add(b.set(L.thigh + L.shin + L.ankle, .25, 0)); }
        else star.position.copy(hands[1]).add(b.set(B.weapon === 'palm' || B.weapon === 'belly' ? .35 : 1.1, -.1, 0));
        star.scale.setScalar(.25 + Math.min(1, k * 3) * .4); star.rotation.x = time * 6; flash.opacity = 1 - Math.max(0, k - .4) * 3;
      }

      // -- face ----------------------------------------------------------------------------------------------------
      const shout = strike || mood === 'gape' || mood === 'caught' || mood === 'lash';
      jaw.visible = shout;
      const cheeky = idle && (id === 'dumpling' || id === 'nunchaku' || id === 'brute') && ((time + phase * 1.7) % 7) < 1.1;
      blep.visible = !shout && cheeky; blep.rotation.x = Math.sin(time * 24) * .2;
      throat.scale.setScalar(1 + (idle ? Math.max(0, Math.sin(time * 5 + phase)) * .14 * (((time + phase) % 6) < 2 ? 1 : 0) : 0));
      throat.scale.x *= 1.2; throat.scale.y *= .7; throat.scale.z *= 1.3;
      const laughing = nod || (strike && B.weapon !== 'palm' && k > .4) || flinch > .3 || tumble > 0;
      const blink = ((time + phase) % 3.8) < .12 || (mood === 'leap' && k < .28) || settle < .12;
      for (const { lid, pupil, shut, side: s } of eyes) {
        // 0 lays the lid's rim level across the middle; up is wider; down shuts it
        const open = mix(.95, -.42, B.lid);
        lid.rotation.set(fighting ? -s * .5 : 0, 0, laughing || blink ? -1.6 : mood === 'leap' || mood === 'caught' ? 1.0 : open);
        lid.visible = pupil.visible = !laughing; shut.visible = laughing;
      }
      tongue.visible = mood === 'lash';
      if (tongue.visible) {
        const out = Math.max(.01, Math.sin(Math.PI * k) * Math.max(0, (frog.reach || 180) / scale - 1.4));
        cord.scale.y = out; cord.position.x = out / 2; tip.position.x = out;
      }
      irons.forEach((iron, i) => { iron.visible = i < (frog.maxHp || 0) - (frog.hp || 0); });

      puffs.forEach(({ puff, end }, i) => {
        const age = (time * .45 + i / puffs.length + phase) % 1;
        puff.position.set(end.x + age * .12 + Math.sin(age * 7 + i) * .09 * age, end.y + age * 1.15, end.z + Math.cos(age * 5 + i * 2) * .1 * age);
        puff.scale.setScalar(.14 + age * .5); puff.material.opacity = .6 * Math.min(1, age * 6) * (1 - age);
        puff.visible = mood !== 'swim' || !!frog.still;
      });

      // -- where it is --------------------------------------------------------------------------------------------
      const turnTo = frog.face !== undefined ? -frog.face : mood === 'sit' && !frog.pal ? -Math.PI / 2 + Math.sin(phase * 7) * .8 : -frog.heading;
      if (turned === null) turned = turnTo;
      turned += Math.atan2(Math.sin(turnTo - turned), Math.cos(turnTo - turned)) * Math.min(1, dt * 8);
      // in the water only the eyes and the top of the head show; a hard kick takes it right under
      wet += ((swimming ? 1 : 0) - wet) * Math.min(1, dt * 7);
      const under = frog.still ? .48 + Math.sin(time * 3 + phase) * .06 + Math.sin(time * 1.3) * .03 : frog.haste ? .55 + surge(frog.stroke || 0) * .45 : .62;
      group.position.set(frog.x, (2 + frog.z) * (1 - wet) - under * scale * wet, frog.y);
      group.rotation.y = turned;
      group.rotation.z = swimming && frog.still ? Math.sin(time * 2.2 + phase) * .09 : 0;
      if (frog.move === 'spin' && strike) { group.rotation.y = turned + ease(k) * Math.PI * 6; group.position.y += Math.sin(Math.PI * k) * scale * 1.6; }
      // the kick throws it forward and the glide carries it: it lurches, it does not slide
      if (swimming && !frog.still) { const lurch = (surge(frog.stroke || 0) - .6) * scale * .55; group.position.x += Math.cos(frog.heading) * lurch; group.position.z += Math.sin(frog.heading) * lurch; }
      if (swimming && frog.still) { group.position.x += Math.sin(time * .9 + phase) * 3.5; group.position.z += Math.cos(time * .7 + phase) * 3; }
      group.scale.setScalar(scale * (mood === 'caught' ? 1 - Math.max(0, k - .6) * .9 : 1));
      const from = mood === 'leap' || mood === 'crouch' ? frog.from : [frog.x, frog.y];
      if (mood !== 'caught' && mood !== 'ride' && !fighting && !swimming && from) { padAt.x = from[0]; padAt.z = from[1]; }
      pad.visible = frog.pal ? !!frog.pad && !swimming : !fighting && !swimming && mood !== 'ride';
      if (frog.pal && frog.pad) { padAt.x = frog.pad[0]; padAt.z = frog.pad[1]; }
      if (padAt.x !== null) pad.position.set(padAt.x, .9 + Math.sin(time * 1.4 + phase) * .5, padAt.z);
      pad.scale.setScalar(opts.size * .55 * B.k);
      pad.rotation.y = phase;
    }

    return { group, pad, update, breed: id, dispose() { for (const thing of owned) thing.dispose(); } };
  }

  // what the ranged frogs send over, pointing along +x
  function missile(T, kind) {
    const g = new T.Group(), m = c => new T.MeshBasicMaterial({ color: c });
    const add = (geo, c, x = 0) => { const o = new T.Mesh(geo, m(c)); o.position.x = x; g.add(o); return o; };
    if (kind === 'bullet') { add(new T.SphereGeometry(2.2, 8, 6), '#fff2a0').scale.set(2.4, 1, 1); add(new T.SphereGeometry(1.4, 6, 5), '#ff9c30', -6).scale.set(3, 1, 1); }
    if (kind === 'grenade') { add(new T.SphereGeometry(4.2, 12, 9), '#3c4c24'); add(new T.SphereGeometry(1.3, 6, 5), '#ffcc40', 4.6); }
    if (kind === 'spear') { add(new T.CylinderGeometry(.8, .8, 30, 6).rotateZ(Math.PI / 2), '#6c3c18'); add(new T.ConeGeometry(2.4, 8, 6).rotateZ(-Math.PI / 2), '#e8f0f4', 18); add(new T.SphereGeometry(2, 6, 5), '#c83c28', 13); }
    if (kind === 'shuriken') {
      const star = new T.Group(); g.add(star);
      for (let i = 0; i < 4; i++) { const blade = new T.Mesh(new T.ConeGeometry(2.4, 9, 4).translate(0, 4.5, 0).rotateX(Math.PI / 2), m(i % 2 ? '#e8f0f4' : '#9aa8b4')); blade.rotation.y = i * Math.PI / 2; blade.scale.y = .3; star.add(blade); }
      star.add(new T.Mesh(new T.SphereGeometry(1.8, 8, 6), m('#2c2c34')));
      g.userData.spin = star;
    }
    if (kind === 'arrow') { add(new T.CylinderGeometry(.6, .6, 18, 5).rotateZ(Math.PI / 2), '#7c5428'); add(new T.ConeGeometry(1.8, 5, 5).rotateZ(-Math.PI / 2), '#e8f0f4', 11); add(new T.BoxGeometry(5, 4, .6), '#f0e0c0', -9); }
    g.userData.dispose = () => g.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); });
    return g;
  }

  // a head-and-shoulders picture of a breed, for the pal wheel
  const faces = {};
  let studio = null;
  function portrait(T, breed) {
    if (faces[breed] || !T || !BREEDS[breed]) return faces[breed] || null;
    if (!studio) {
      const renderer = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); renderer.setSize(128, 128, false);
      const scene = new T.Scene(); scene.add(new T.HemisphereLight('#f0f8ff', '#506040', 1.4));
      const sun = new T.DirectionalLight('#ffe8c0', 1.6); sun.position.set(2, 3, 1); scene.add(sun);
      const cam = new T.OrthographicCamera(-1.7, 1.7, 1.7, -1.7, .1, 100); cam.position.set(12, 5, 4); cam.lookAt(0, .6, 0);
      studio = { renderer, scene, cam };
    }
    const model = build(T, { seed: 5, size: 1 / .34, breed });
    model.update(.033, { x: 0, y: 0, z: -2, mood: 'sit', t: 1, dur: 1, heading: 0, face: 0, from: [0, 0], hp: 2, maxHp: 2, pal: 1 }, 2);
    model.group.scale.setScalar(1); studio.scene.add(model.group);
    studio.renderer.render(studio.scene, studio.cam);
    faces[breed] = studio.renderer.domElement.toDataURL();
    studio.scene.remove(model.group); model.dispose();
    return faces[breed];
  }

  return { build, missile, portrait, breeds: BREEDS, breedOf, surge };
})();
