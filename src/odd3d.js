// HushOdd: six swamp creatures with their own bodies. Each is one faceted, vertex-coloured geometry (lit) and one unlit
// geometry for what glows, so two draw calls. Parts (legs, jaw, stalks, weed, motes) are moved on the CPU: every vertex
// knows its part and how strongly it follows it, then the whole body takes a tail wave and a breath.
// Bodies are one unit long, face +x, y up, feet or belly at about -0.12.
(() => {
  const TAU = Math.PI * 2;
  const GLOW = { bellmoss: '#ffc45c', sumpmaw: '#72f2d4', mirehulk: '#8fd6b4', reedgrub: '#d6ffa0', rootstalker: '#ff8a52', slateeater: '#a8ccff' };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const rng = seed => {
    let s = (Math.abs(Math.floor(seed)) % 2147483646) + 1;
    return () => (s = (s * 48271) % 2147483647) / 2147483647;
  };
  const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
  const sub = (a, b) => add(a, b, -1);
  const unit = a => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

  // ---- geometry kit -------------------------------------------------------------------------------------------------
  function kit(T, seed) {
    const R = rng(seed), lit = bucket(), glow = bucket();
    const parts = [{ kind: 'still', pivot: [0, 0, 0] }];
    const tint = new T.Color();
    function bucket() { return { pos: [], col: [], part: [], weight: [] }; }
    function part(kind, pivot, more = {}) { parts.push({ kind, pivot, phase: R() * TAU, amp: 1, ...more }); return parts.length - 1; }
    // One flat triangle. `w` is a weight for all three corners or one each.
    function tri(b, a, c, d, color, part = 0, w = 1) {
      [a, c, d].forEach((p, i) => {
        b.pos.push(p[0], p[1], p[2]); b.col.push(color.r, color.g, color.b); b.part.push(part); b.weight.push(Array.isArray(w) ? w[i] : w);
      });
    }
    // A painted stroke of a colour: each face a little lighter, darker or warmer than the last.
    function dab(hex, spread = .09) {
      tint.set(hex);
      const k = 1 + (R() - .5) * spread * 4;
      return { r: tint.r * k * (1 + (R() - .5) * spread), g: tint.g * k, b: tint.b * k * (1 + (R() - .5) * spread) };
    }
    const flat = (hex, k = 1) => { tint.set(hex); return { r: tint.r * k, g: tint.g * k, b: tint.b * k }; };
    function quad(b, a, c, d, e, color, part, w) {
      const ws = Array.isArray(w) ? w : [w, w, w, w];
      tri(b, a, c, d, color, part, [ws[0], ws[1], ws[2]]); tri(b, a, d, e, color, part, [ws[0], ws[2], ws[3]]);
    }
    // Body loft. sections: [x, halfWidth, bottom, top, zShift]. `paint(up, x)` gives the hex of a face (up is -1..1).
    function loft(sections, sides, paint, { part = 0, jitter = .08, b = lit } = {}) {
      const rings = sections.map(([x, hw, lo, hi, z = 0]) => {
        const mid = (lo + hi) / 2, hh = (hi - lo) / 2;
        return Array.from({ length: sides }, (_, i) => {
          const a = (i + .5) / sides * TAU, c = Math.cos(a), s = Math.sin(a), k = 1 + (R() - .5) * jitter * 2;
          // Squarish cross sections read as chunky planes.
          return [x + (R() - .5) * jitter * .15, mid + Math.sign(s) * Math.pow(Math.abs(s), .8) * hh * k, z + Math.sign(c) * Math.pow(Math.abs(c), .8) * hw * k];
        });
      });
      for (let r = 0; r < rings.length - 1; r++) for (let i = 0; i < sides; i++) {
        const j = (i + 1) % sides, up = Math.sin((i + 1) / sides * TAU);
        quad(b, rings[r][i], rings[r][j], rings[r + 1][j], rings[r + 1][i], dab(paint(up, sections[r][0])), part, 1);
      }
      for (const [ring, s] of [[rings[0], sections[0]], [rings[rings.length - 1], sections[sections.length - 1]]]) {
        const centre = [s[0], (s[2] + s[3]) / 2, s[4] || 0];
        for (let i = 0; i < sides; i++) tri(b, centre, ring[i], ring[(i + 1) % sides], dab(paint(0, s[0])), part, 1);
      }
    }
    // Tapered prism from a to c.
    function rod(a, c, ra, rc, hex, { sides = 5, part = 0, w = 1, b = lit, spread } = {}) {
      const dir = unit(sub(c, a)), u = unit(cross(dir, Math.abs(dir[1]) > .9 ? [1, 0, 0] : [0, 1, 0])), v = cross(dir, u);
      const ring = (p, r) => Array.from({ length: sides }, (_, i) => { const t = i / sides * TAU; return add(add(p, u, Math.cos(t) * r), v, Math.sin(t) * r); });
      const A = ring(a, ra), C = ring(c, rc), wa = Array.isArray(w) ? w[0] : w, wc = Array.isArray(w) ? w[1] : w;
      for (let i = 0; i < sides; i++) {
        const j = (i + 1) % sides;
        quad(b, A[i], A[j], C[j], C[i], dab(hex, spread), part, [wa, wa, wc, wc]);
        if (rc > .004) tri(b, c, C[i], C[j], dab(hex, spread), part, wc);
      }
    }
    // A lumpy octahedron-like stone, squashed by `s`.
    function lump(p, s, hex, { part = 0, b = lit, jitter = .28, w = 1, spread } = {}) {
      const k = () => 1 + (R() - .5) * jitter * 2;
      const ring = Array.from({ length: 6 }, (_, i) => { const t = i / 6 * TAU; return [p[0] + Math.cos(t) * s[0] * k(), p[1] + (R() - .5) * s[1] * jitter, p[2] + Math.sin(t) * s[2] * k()]; });
      const top = [p[0] + (R() - .5) * s[0] * jitter, p[1] + s[1] * k(), p[2] + (R() - .5) * s[2] * jitter];
      const low = [p[0], p[1] - s[1] * k(), p[2]];
      for (let i = 0; i < 6; i++) {
        const j = (i + 1) % 6;
        tri(b, top, ring[i], ring[j], dab(hex, spread), part, w); tri(b, low, ring[j], ring[i], dab(hex, spread), part, w);
      }
    }
    // A thin blade (weed, fin, leaf): base edge a-c, tip d.
    const blade = (a, c, d, hex, { part = 0, b = lit, w = [0, 0, 1] } = {}) => tri(b, a, c, d, dab(hex), part, w);
    // Flat ring lying in the plane across `n`.
    function ring(p, n, r0, r1, hex, { part = 0, b = glow, sides = 7 } = {}) {
      const u = unit(cross(n, Math.abs(n[0]) > .9 ? [0, 0, 1] : [1, 0, 0])), v = unit(cross(n, u));
      const at = (i, r) => { const t = i / sides * TAU; return add(add(p, u, Math.cos(t) * r), v, Math.sin(t) * r); };
      for (let i = 0; i < sides; i++) quad(b, at(i, r0), at(i, r1), at(i + 1, r1), at(i + 1, r0), flat(hex, .85 + R() * .3), part, 1);
    }
    return { R, lit, glow, parts, part, tri, quad, dab, flat, loft, rod, lump, blade, ring };
  }

  // A leg: hip, knee, foot, with a few toes. Returns its part.
  function leg(K, hip, knee, foot, r, hex, { phase = 0, toes = 3, toeHex = hex, amp = 1, toe = .06 } = {}) {
    const id = K.part('leg', hip, { phase, amp });
    K.rod(hip, knee, r, r * .75, hex, { part: id, w: [.15, .8] });
    K.rod(knee, foot, r * .75, r * .5, hex, { part: id, w: [.8, 1] });
    const out = Math.sign(foot[2]) || 1;
    for (let i = 0; i < toes; i++) {
      const a = (i - (toes - 1) / 2) * .7;
      K.rod(foot, [foot[0] + Math.cos(a) * toe, foot[1] - .008, foot[2] + Math.sin(a) * toe * out], r * .4, .002, toeHex, { part: id, sides: 4 });
    }
    return id;
  }
  // A glossy glowing eye: lit socket, glowing ball, dark pupil, white spark, looking along `look`.
  function eye(K, p, r, hex, look, { slit = false, part = 0, socket = '#14201e', dim = 1 } = {}) {
    const d = unit(look);
    K.lump(add(p, d, -r * .35), [r * 1.35, r * 1.25, r * 1.35], socket, { part, jitter: .1 });
    K.lump(p, [r, r, r], hex, { part, b: K.glow, jitter: .06, spread: .03 * dim });
    K.lump(add(p, d, r * .85), slit ? [r * .2, r * .72, r * .3] : [r * .42, r * .42, r * .42], '#061012', { part, jitter: .04 });
    K.lump(add(add(p, d, r * 1.12), [0, r * .42, 0]), [r * .15, r * .15, r * .15], '#ffffff', { part, b: K.glow, jitter: 0 });
  }

  // ---- the six --------------------------------------------------------------------------------------------------------
  const MODELS = {
    // A newt under a cluster of bell fungus, each cup lit from within.
    bellmoss(K, hex) {
      const R = K.R, skin = '#1d4a50', dark = '#132f38', belly = '#c2a56a';
      K.loft([[-.5, .006, -.055, -.04], [-.36, .03, -.075, -.015], [-.2, .075, -.085, .045], [-.02, .11, -.085, .085],
        [.15, .095, -.075, .08], [.24, .07, -.055, .07], [.33, .11, -.055, .075], [.43, .085, -.05, .045], [.5, .035, -.035, .01]],
        8, up => up < -.35 ? belly : up > .55 ? dark : skin);
      for (const s of [-1, 1]) {
        leg(K, [.15, -.02, s * .08], [.2, -.035, s * .18], [.23, -.112, s * .2], .033, skin, { phase: s > 0 ? 0 : Math.PI, toeHex: belly });
        leg(K, [-.16, -.02, s * .07], [-.2, -.03, s * .17], [-.17, -.112, s * .2], .037, skin, { phase: s > 0 ? Math.PI : 0, toeHex: belly });
        eye(K, [.39, .058, s * .085], .024, '#e89a34', [.6, .25, s * .75]);
        for (let i = 0; i < 2; i++) {
          const id = K.part('whisker', [.47, -.035, s * .035]);
          const end = [.55 - i * .06, -.105, s * (.06 + i * .07)];
          K.rod([.47, -.035, s * .035], end, .006, .003, dark, { part: id, w: [0, 1], sides: 4 });
          K.lump(end, [.009, .012, .009], hex, { part: id, b: K.glow });
        }
      }
      const cups = [[.3, .075, 0, .09, .06], [.14, .075, .035, .15, .082], [.08, .08, -.07, .1, .07], [-.02, .08, .02, .2, .092],
        [-.1, .065, .08, .09, .062], [-.13, .065, -.05, .14, .078], [-.23, .04, .02, .11, .062], [.02, .07, -.1, .06, .048], [-.34, -.005, 0, .075, .042]];
      for (const [x, y, z, h, r] of cups) {
        const id = K.part('stalk', [x, y, z]);
        const lean = unit([-.25 + (R() - .5) * .5, 1, z * 3 + (R() - .5) * .5]);
        const neck = add([x, y, z], lean, h * .55), lip = add(neck, lean, r * 1.15);
        K.rod([x, y - .02, z], neck, r * .24, r * .34, '#6c6a44', { part: id, w: [0, .8], sides: 4 });
        const u = unit(cross(lean, [0, 0, 1])), v = cross(lean, u), N = 7;
        const at = (p, rad, i) => add(add(p, u, Math.cos(i / N * TAU) * rad), v, Math.sin(i / N * TAU) * rad);
        const waist = add(neck, lean, r * .45);
        const outer = R() < .5 ? '#79503a' : '#5f6340';
        for (let i = 0; i < N; i++) {
          K.quad(K.lit, at(neck, r * .34, i), at(neck, r * .34, i + 1), at(waist, r * .85, i + 1), at(waist, r * .85, i), K.dab(outer), id, 1);
          const a = at(lip, r * (1 + (i % 2) * .22), i), b = at(lip, r * (1 + ((i + 1) % N % 2) * .22), i + 1);
          K.quad(K.lit, at(waist, r * .85, i), at(waist, r * .85, i + 1), b, a, K.dab(outer), id, 1);
          // Inside: a bright heart fading toward a pale lip.
          K.tri(K.glow, add(neck, lean, r * .2), at(waist, r * .74, i), at(waist, r * .74, i + 1), K.flat(hex, 1.1), id, 1);
          K.quad(K.glow, at(waist, r * .74, i), at(waist, r * .74, i + 1), at(lip, r * .86, i + 1), at(lip, r * .86, i), K.flat(hex, .55 + R() * .2), id, 1);
          K.quad(K.lit, at(lip, r * .86, i), at(lip, r * .86, i + 1), b, a, K.dab('#b9a878'), id, 1);
        }
      }
      for (let i = 0; i < 16; i++) {
        const x = -.3 + R() * .55, s = R() < .5 ? -1 : 1;
        K.lump([x, .02 + R() * .025, s * (.065 + R() * .03)], [.015, .012, .015], '#55796c');
      }
    },

    // A salamander wide as a raft: shovel head, a slow jaw, rings of light down its back.
    sumpmaw(K, hex) {
      const R = K.R, hide = '#6a3322', dark = '#4a231c', belly = '#8b8656';
      K.loft([[-.3, .07, -.095, -.015], [-.16, .2, -.11, .035], [.02, .23, -.11, .05], [.14, .18, -.1, .035], [.22, .19, -.07, .035]],
        10, up => up < -.3 ? belly : up > .75 ? dark : hide);
      // Skull and lip in one, hammer-wide; the lower jaw hangs under it.
      K.loft([[.18, .2, -.045, .04], [.29, .345, -.04, .045], [.4, .28, -.035, .025], [.5, .11, -.03, -.005]], 10, up => up < -.4 ? '#251416' : up > .6 ? hide : dark, { jitter: .05 });
      const jaw = K.part('jaw', [.2, -.06, 0]);
      K.loft([[.2, .18, -.1, -.05], [.3, .305, -.095, -.048], [.41, .25, -.085, -.046], [.495, .09, -.075, -.045]], 10, up => up > .4 ? '#3a1a1c' : belly, { part: jaw, jitter: .05 });
      for (let i = -4; i <= 4; i++) {
        const z = i * .055, x = .5 - Math.pow(Math.abs(i) / 4, 2) * .11;
        K.rod([x - .015, -.047, z], [x - .01, -.02 - R() * .008, z], .009, .001, '#d9cfa6', { part: jaw, sides: 4 });
      }
      const tail = [[-.28, -.05, 0], [-.37, -.06, .03], [-.44, -.07, .085], [-.485, -.075, .15], [-.47, -.075, .205]];
      tail.slice(1).forEach((p, i) => K.rod(tail[i], p, .068 - i * .016, i === 3 ? .002 : .052 - i * .016, i % 2 ? dark : hide, { sides: 6 }));
      for (const s of [-1, 1]) {
        leg(K, [.12, -.05, s * .17], [.17, -.04, s * .29], [.22, -.112, s * .31], .045, hide, { phase: s > 0 ? 0 : Math.PI, toes: 4 });
        leg(K, [-.15, -.05, s * .17], [-.21, -.035, s * .29], [-.17, -.112, s * .33], .052, hide, { phase: s > 0 ? Math.PI : 0, toes: 4 });
        K.lump([.325, .045, s * .28], [.042, .026, .042], dark);
        eye(K, [.337, .068, s * .285], .022, '#d5f7c0', [.45, .8, s * .3], { socket: '#2a1412' });
        K.lump([.47, .002, s * .035], [.012, .008, .012], '#1d0e10');
      }
      // Three rows of rings, sitting just proud of the hide.
      for (const [x, y, z, r] of [[.12, .056, 0, .032], [.01, .066, 0, .042], [-.11, .062, 0, .036], [-.21, .038, 0, .026],
        [.08, .048, .1, .03], [-.04, .054, .12, .038], [-.16, .038, .09, .026], [.08, .048, -.1, .03], [-.04, .054, -.12, .038], [-.16, .038, -.09, .026],
        [.27, .058, .11, .024], [.27, .058, -.11, .024], [-.33, -.004, .015, .018], [-.41, -.02, .06, .014]]) {
        const n = unit([0, 1, z * 2]);
        K.lump([x, y - .016, z], [r * 1.3, .014, r * 1.3], dark);
        K.ring([x, y + .004, z], n, r * .55, r * .95, hex);
      }
    },

    // A walking heap of bog: brow of weed, one low lamp of an eye.
    mirehulk(K, hex) {
      const R = K.R, hide = '#4d4a2e', moss = '#626b36', dark = '#2c2b1f';
      K.loft([[-.46, .08, -.08, .03], [-.34, .25, -.09, .22], [-.13, .34, -.095, .36], [.09, .32, -.09, .38], [.24, .24, -.08, .27], [.34, .17, -.075, .15]],
        9, up => up > .5 ? moss : up < -.3 ? dark : hide, { jitter: .14 });
      // The hood that juts over the face.
      K.loft([[.16, .29, .19, .31], [.3, .33, .19, .275], [.37, .24, .2, .24]], 8, up => up > .2 ? moss : dark, { jitter: .18 });
      K.loft([[.24, .15, -.005, .19], [.39, .14, .01, .17], [.43, .1, .04, .14]], 8, () => hide);
      const jaw = K.part('jaw', [.28, -.01, 0], { amp: .6 });
      K.loft([[.26, .19, -.08, -.005], [.4, .2, -.075, .01], [.47, .11, -.055, -.005]], 8, up => up > .5 ? '#1b1a14' : '#74713f', { part: jaw });
      for (const s of [-1, 1]) {
        K.rod([.41, .012, 0], [.44, -.004, s * .17], .016, .012, '#8a8450');
        leg(K, [.18, -.01, s * .23], [.27, -.04, s * .31], [.31, -.108, s * .3], .072, hide, { phase: s > 0 ? 0 : Math.PI, toeHex: dark, toe: .085, amp: .7 });
        leg(K, [-.25, -.01, s * .23], [-.25, -.05, s * .32], [-.22, -.108, s * .33], .075, hide, { phase: s > 0 ? Math.PI : 0, toeHex: dark, toe: .085, amp: .7 });
      }
      // The lamp: one tall dim slot, off to the left of the face, its light spilling up under the brow.
      K.lump([.425, .105, .075], [.04, .092, .062], dark, { jitter: .1 });
      K.lump([.456, .11, .075], [.022, .064, .031], hex, { b: K.glow, jitter: .1 });
      K.lump([.478, .11, .075], [.008, .042, .006], '#10221c', { jitter: .05 });
      for (const [x, y, z] of [[.452, .178, .075], [.462, .045, .09]]) K.lump([x, y, z], [.016, .008, .024], '#456b5c', { b: K.glow });
      // A drowned stump and its roots, grown into one shoulder.
      K.rod([-.1, .31, -.12], [-.17, .47, -.17], .058, .036, '#4a3b28', { sides: 6 });
      K.rod([-.14, .4, -.15], [-.06, .48, -.25], .022, .004, '#4a3b28', { sides: 4 });
      K.rod([-.17, .47, -.17], [-.25, .5, -.14], .02, .003, '#3a2e20', { sides: 4 });
      // Foxfire in the cracks of its back: faint, but enough to show from above.
      for (let i = 0; i < 9; i++) {
        const x = -.3 + i * .058, z = Math.sin(i * 2.3) * .13;
        K.lump([x, .372 - z * z * 1.1 - Math.abs(x + .02) * .17, z], [.016, .009, .012], '#5f9c80', { b: K.glow, jitter: .5 });
      }
      // Hanging weed, from the hood and the flanks. Each curtain swings from where it grows.
      const hang = (p, len, w, across) => {
        const id = K.part('weed', p);
        const colour = R() < .65 ? '#6f6a30' : '#8a5a2c';
        const side = add([0, 0, 0], across, w), mid = add(p, [(R() - .5) * .03, -len * .6, (R() - .5) * .03]);
        K.quad(K.lit, sub(p, side), add(p, side), add(mid, side, .6), add(mid, side, -.6), K.dab(colour), id, [0, 0, .6, .6]);
        K.blade(add(mid, side, -.6), add(mid, side, .6), add(p, [0, -len, 0]), colour, { part: id, w: [.6, .6, 1] });
        if (R() < .4) K.lump(add(p, [0, -len, 0]), [.012, .018, .012], '#3b2c1c', { part: id });
      };
      for (let i = 0; i < 9; i++) {
        const z = (i / 8 - .5) * .58, x = .42 - Math.abs(z) * .25;
        hang([x, .2, z], Math.abs(z) < .09 ? .045 : .1 + R() * .13, .02, [0, 0, 1]);
      }
      for (let i = 0; i < 18; i++) {
        const s = i % 2 ? 1 : -1, x = -.37 + (i >> 1) / 8 * .62 + R() * .04;
        const wide = .34 - Math.pow(Math.abs(x + .05), 1.6) * .5;
        hang([x, .14 + R() * .07, s * (wide + .012)], .13 + R() * .11, .032, [1, 0, 0]);
      }
      for (let i = 0; i < 12; i++) {
        const x = -.3 + R() * .5, z = (R() - .5) * .4;
        K.lump([x, .34 - z * z * 1.2 - Math.abs(x) * .14, z], [.07, .04, .06], R() < .5 ? moss : '#77713a', { jitter: .4 });
      }
    },

    // A pale grub that swims: bristles, a stand of reeds, motes that drift off it.
    reedgrub(K, hex) {
      const R = K.R, pale = '#b9bda0', shade = '#8f9880', under = '#2b4a4c';
      const spine = [[-.5, .008, -.055, -.035], [-.4, .06, -.08, .005], [-.3, .08, -.09, .05], [-.21, .12, -.095, .09], [-.11, .115, -.095, .1],
        [-.02, .165, -.1, .14], [.08, .15, -.1, .14], [.18, .18, -.095, .15], [.27, .15, -.09, .12], [.37, .14, -.08, .095], [.45, .095, -.065, .06], [.5, .04, -.05, .02]];
      K.loft(spine, 9, (up, x) => up < -.25 ? under : x > .28 || up > .7 ? pale : shade, { jitter: .06 });
      for (let i = 0; i < 90; i++) {
        const [x, hw, lo, hi] = spine[1 + Math.floor(R() * 9)], a = R() * Math.PI, mid = (lo + hi) / 2;
        const p = [x + (R() - .5) * .05, mid + Math.sin(a) * (hi - mid) * .92, Math.cos(a) * hw * .92];
        const out = unit([-.75, Math.sin(a) + .2, Math.cos(a)]), tip = add(p, out, .055 + R() * .06);
        K.tri(K.lit, add(p, [.01, 0, 0]), add(p, [-.01, 0, 0]), tip, K.dab(R() < .6 ? '#d6d6b8' : '#6e7a50'), 0, 1);
      }
      for (const [x, y, z, h] of [[.14, .12, .03, .3], [.0, .11, -.07, .26], [-.04, .11, .08, .2], [-.16, .07, -.02, .34], [.08, .12, -.1, .17], [-.27, .03, .04, .19]]) {
        const id = K.part('stalk', [x, y, z], { amp: 1.3 });
        const bend = [x - h * .2, y + h * .65, z * 1.6], tip = [x - h * .5, y + h, z * 2.1];
        K.rod([x, y - .02, z], bend, .012, .007, '#66703c', { part: id, w: [0, .55], sides: 4 });
        K.rod(bend, tip, .007, .004, '#66703c', { part: id, w: [.55, 1], sides: 4 });
        K.blade(add(tip, [.03, -.02, 0]), add(tip, [-.012, .012, .02]), add(tip, [-.08, .085, 0]), '#4a5c34', { part: id, w: [1, 1, 1] });
        K.blade(add(tip, [.03, -.02, 0]), add(tip, [-.012, .012, -.02]), add(tip, [-.08, .085, 0]), '#4a5c34', { part: id, w: [1, 1, 1] });
        K.blade(add(bend, [.01, -.02, 0]), add(bend, [-.01, .012, 0]), add(bend, [-.09, .03, z < 0 ? -.035 : .035]), '#7c8448', { part: id, w: [.55, .55, .8] });
        K.lump(add(tip, [.004, .005, 0]), [.013, .02, .013], hex, { part: id, b: K.glow });
      }
      for (const s of [-1, 1]) {
        [[.27, .12], [.08, .13], [-.12, .1]].forEach(([x, w], i) => {
          leg(K, [x, -.065, s * w], [x + .025, -.075, s * (w + .075)], [x + .045, -.11, s * (w + .09)], .038, under, { phase: i * 2.1 + (s > 0 ? 0 : Math.PI), toes: 2, toe: .04 });
        });
        eye(K, [.445, .048, s * .068], .023, '#cfd68a', [.85, .3, s * .4], { slit: true, socket: '#56604a' });
        K.rod([.5, -.022, 0], [.47, -.048, s * .07], .009, .004, '#31403a');
      }
      for (let i = 0; i < 16; i++) {
        const p = [-.35 + R() * .65, .14 + R() * .24, (R() - .5) * .5];
        const id = K.part('mote', p, { amp: .5 + R() });
        K.lump(p, [.008, .008, .008], hex, { part: id, b: K.glow, jitter: .1 });
      }
    },

    // Long knees, a wet narrow body, torn red sails and a tail that forks like roots.
    rootstalker(K, hex) {
      const R = K.R, skin = '#3d4a40', dark = '#27322e', bone = '#a7a686';
      K.loft([[-.2, .02, .035, .07], [-.11, .05, .02, .105], [-.03, .038, .02, .085], [.11, .075, .025, .175], [.21, .06, .045, .165], [.27, .032, .065, .135]],
        7, up => up < -.3 ? '#59604a' : up > .6 ? dark : skin);
      // Neck down to a long low head.
      K.rod([.25, .1, 0], [.34, .075, 0], .034, .027, skin, { sides: 6 });
      K.loft([[.32, .038, .045, .11], [.4, .055, .035, .105], [.5, .015, .02, .05]], 6, up => up < -.3 ? bone : dark);
      const jaw = K.part('jaw', [.35, .045, 0]);
      K.loft([[.35, .034, .015, .042], [.48, .012, .002, .018]], 6, () => bone, { part: jaw });
      for (const s of [-1, 1]) {
        eye(K, [.405, .09, s * .045], .016, '#e9c27a', [.6, .35, s * .7]);
        for (let i = 0; i < 4; i++) K.rod([.39 + i * .028, .038 - i * .005, s * (.038 - i * .007)], [.395 + i * .028, .012 - i * .004, s * (.04 - i * .007)], .006, .001, '#d6cfae', { sides: 4 });
        // Gill slits down the neck and chest.
        for (let i = 0; i < 4; i++) {
          const x = .255 - i * .037, z = s * (.052 + Math.min(i, 2) * .012 + .006);
          K.quad(K.glow, [x, .135, z], [x - .013, .137, z], [x - .034, .065, z * 1.04], [x - .021, .063, z * 1.04], K.flat(hex, 1 - i * .1), 0, 1);
        }
        leg(K, [.17, .08, s * .06], [.14, .22, s * .22], [.31, -.125, s * .27], .03, skin, { phase: s > 0 ? 0 : Math.PI, toeHex: dark, toe: .075 });
        leg(K, [-.1, .065, s * .04], [-.02, .2, s * .2], [-.2, -.125, s * .26], .032, dark, { phase: s > 0 ? Math.PI : 0, toeHex: dark, toe: .075 });
      }
      // Ragged back fins: several torn points to each sail.
      [[.2, .155, .12], [.12, .165, .18], [.035, .12, .1], [-.05, .085, .14], [-.12, .095, .09], [-.18, .075, .065]].forEach(([x, y, h], i) => {
        const id = K.part('weed', [x, y, 0], { amp: .35 });
        const colour = i % 2 ? '#b4442c' : '#8e2e22';
        const s = (R() - .5) * .07;
        K.blade([x + .045, y - .015, 0], [x - .035, y - .015, 0], [x - .055, y + h, s], colour, { part: id });
        K.blade([x + .015, y - .015, 0], [x - .045, y - .012, 0], [x - .11, y + h * .62, -s], '#c9603a', { part: id });
        K.blade([x + .045, y - .015, 0], [x, y - .015, 0], [x - .005, y + h * .7, s * .4], colour, { part: id });
      });
      for (let i = 0; i < 6; i++) K.lump([.2 - i * .068, [.182, .172, .125, .092, .097, .08][i], 0], [.012, .008, .01], hex, { b: K.glow });
      // The root tail: a trunk that forks and forks.
      const root = (from, to, r, part, w0, w1) => K.rod(from, to, r, r * .55, r > .012 ? skin : '#5b4a34', { part, w: [w0, w1], sides: 4 });
      root([-.19, .055, 0], [-.3, .015, 0], .028, 0, 1, 1);
      for (const [mid, a, b] of [[[-.38, -.02, .075], [-.5, -.07, .17], [-.48, .035, .085]], [[-.4, .02, -.035], [-.53, -.01, -.11], [-.5, -.09, -.02]], [[-.37, -.07, -.01], [-.45, -.11, .05], [-.42, -.115, -.09]]]) {
        const id = K.part('weed', [-.3, .015, 0], { amp: .5 });
        root([-.3, .015, 0], mid, .016, id, 0, .5);
        root(mid, a, .009, id, .5, 1); root(mid, b, .008, id, .5, 1);
        K.lump(a, [.008, .008, .008], hex, { part: id, b: K.glow }); K.lump(b, [.007, .007, .007], hex, { part: id, b: K.glow });
        root(lerp(mid, a, .5), add(lerp(mid, a, .5), [-.035, .045, .025]), .005, id, .75, 1);
      }
    },

    // A pale soft face peering out from under a load of slate, with stones strapped to its legs.
    slateeater(K, hex) {
      const R = K.R, slate = ['#2c2e3a', '#3b3c4a', '#22242c', '#4a4858'], flesh = '#a89078', shade = '#75625a';
      const stone = () => slate[Math.floor(R() * slate.length)];
      K.loft([[-.25, .12, -.06, .06], [-.05, .2, -.075, .09], [.14, .14, -.07, .085]], 8, up => up < -.3 ? shade : slate[0]);
      K.loft([[.1, .11, -.06, .085], [.22, .135, -.055, .11], [.33, .105, -.055, .09], [.39, .065, -.05, .04]], 9, up => up < -.2 ? shade : flesh, { jitter: .05 });
      // Feelers hanging from the mouth.
      for (let i = -2; i <= 2; i++) {
        const z = i * .032, id = K.part('whisker', [.37, -.012, z]);
        K.rod([.37, -.012, z], [.45 - Math.abs(i) * .012, -.115 + Math.abs(i) * .012, z * 1.5], .017, .002, i % 2 ? shade : flesh, { part: id, w: [0, 1], sides: 5 });
      }
      for (const [x, y, z, r] of [[.368, .05, .045, .029], [.368, .05, -.045, .029], [.335, .1, .078, .02], [.335, .1, -.078, .02], [.33, .115, 0, .015]]) {
        eye(K, [x, y, z], r, hex, [.75, .5, z * 4], { socket: '#54463e' });
      }
      // The pile: big plates low and forward, long shards raked up and back.
      const shard = (p, len, wide, dir) => {
        const d = unit(dir), u = unit(cross(d, [0, 0, 1])), v = cross(d, u), id = 0;
        const base = [add(p, u, wide), add(p, v, wide * .8), add(p, u, -wide * .7), add(p, v, -wide * .8)];
        const top = [add(add(p, d, len), u, wide * .3), add(add(p, d, len * .72), v, wide * .55), add(add(p, d, len * .6), u, -wide * .45), add(add(p, d, len * .82), v, -wide * .4)];
        const colour = stone();
        for (let i = 0; i < 4; i++) K.quad(K.lit, base[i], base[(i + 1) % 4], top[(i + 1) % 4], top[i], K.dab(colour, .14), id, 1);
        K.quad(K.lit, top[0], top[1], top[2], top[3], K.dab(colour, .2), id, 1);
        // A seam of light in the upper face of the slate.
        const from = add(p, v, -wide * .9), to = add(add(p, d, len * .8), v, -wide * .47);
        const a = add(lerp(from, to, .25), [0, .006, 0]), c = add(lerp(from, to, .7), [0, .006, 0]);
        K.tri(K.glow, add(a, u, .007), add(a, u, -.007), c, K.flat('#6d84ae'), id, 1);
      };
      for (const [x, y, z, len, wide, lift] of [[.12, .08, 0, .2, .085, .6], [.04, .08, .1, .22, .08, .55], [.04, .08, -.1, .22, .08, .55],
        [-.04, .09, .02, .42, .1, .65], [-.1, .06, .11, .34, .08, .45], [-.1, .06, -.11, .34, .08, .45], [-.16, .08, -.02, .36, .085, .5],
        [-.18, .02, .05, .3, .07, .12], [-.18, .02, -.07, .28, .065, .15], [.0, .12, -.06, .28, .06, 1.1]]) {
        shard([x, y, z], len, wide, [-1, lift + R() * .15, z * 2.2 + (R() - .5) * .3]);
      }
      for (let i = 0; i < 12; i++) K.lump([-.2 + R() * .34, .08 + R() * .05, (R() - .5) * .3], [.05, .035, .05], stone(), { jitter: .45 });
      for (let i = 0; i < 7; i++) {
        const p = [-.19 + R() * .3, .115 + R() * .04, (R() - .5) * .25];
        K.ring(add(p, [0, .035, 0]), [0, 1, 0], 0, .009, '#6d84ae', { sides: 4 });
      }
      for (const s of [-1, 1]) {
        [[.17, .27, .34, .11], [-.02, -.04, .37, .18], [-.19, -.28, .31, .16]].forEach(([hx, fx, fz, hz], i) => {
          const id = leg(K, [hx, -.005, s * hz], [(hx + fx) / 2, .09, s * (fz - .09)], [fx, -.095, s * fz], .028, shade, { phase: i * 2.2 + (s > 0 ? 0 : Math.PI), toes: 0 });
          K.lump([fx, -.052, s * (fz + .008)], [.052, i ? .068 : .08, .05], stone(), { part: id, jitter: .35, spread: .14 });
        });
      }
    },
  };

  // ---- model --------------------------------------------------------------------------------------------------------
  // How each moves: tail wave (sideways travel at the tail tip), breath, strides per body length.
  const MOVE = {
    bellmoss: { wave: .075, breath: .03, stride: .5, swing: .48 },
    sumpmaw: { wave: .06, breath: .045, stride: .55, swing: .4 },
    mirehulk: { wave: .012, breath: .05, stride: .45, swing: .36 },
    reedgrub: { wave: .085, breath: .045, stride: .4, swing: .5 },
    rootstalker: { wave: .05, breath: .025, stride: .65, swing: .34 },
    slateeater: { wave: 0, breath: .028, stride: .42, swing: .3 },
  };

  function fadeHook(material, uniform) {
    const before = material.onBeforeCompile, keyBefore = material.customProgramCacheKey;
    const own = Object.prototype.hasOwnProperty.call(material, 'customProgramCacheKey');
    const base = own ? null : String(before);
    material.onBeforeCompile = function (shader, renderer) {
      before.call(this, shader, renderer);
      shader.uniforms.uOddFade = uniform;
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uOddFade;')
        .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (uOddFade < .999 && fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))) >= uOddFade) discard;');
    };
    material.customProgramCacheKey = function () { return (own ? keyBefore.call(this) : base) + '|oddfade'; };
  }

  function build(T, id, seed = 1, options = {}) {
    if (!MODELS[id]) return null;
    let n = typeof seed === 'number' && Number.isFinite(seed) ? Math.floor(Math.abs(seed * 7919)) : 0;
    for (const c of `${id}${typeof seed === 'number' ? '' : seed}`) n = (n * 31 + c.charCodeAt(0)) % 2147483647;
    const K = kit(T, n), hex = GLOW[id], move = MOVE[id];
    MODELS[id](K, hex);

    const litFade = { value: 1 }, glowFade = { value: 1 };
    const plain = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide, flatShading: true });
    const material = (options.material && options.material(plain)) || plain;
    fadeHook(material, litFade);
    const glowMaterial = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide });
    fadeHook(glowMaterial, glowFade);

    const group = new T.Group();
    const layers = [[K.lit, material], [K.glow, glowMaterial]].map(([bucket, mat]) => {
      const geometry = new T.BufferGeometry();
      const position = new T.Float32BufferAttribute(bucket.pos.slice(), 3);
      position.setUsage(T.DynamicDrawUsage);
      geometry.setAttribute('position', position);
      geometry.setAttribute('color', new T.Float32BufferAttribute(bucket.col, 3));
      // flatShading takes its normals from the screen; these are only here for passes that expect the attribute.
      geometry.computeVertexNormals();
      const mesh = new T.Mesh(geometry, mat);
      mesh.frustumCulled = false;
      group.add(mesh);
      return { mesh, geometry, position, base: Float32Array.from(bucket.pos), part: Uint8Array.from(bucket.part), weight: Float32Array.from(bucket.weight) };
    });
    const mesh = layers[0].mesh;
    mesh.castShadow = true;

    const parts = K.parts, matrices = parts.map(() => new T.Matrix4());
    const turnBy = new T.Matrix4(), back = new T.Matrix4(), euler = new T.Euler();
    let stroke = K.R() * TAU, step = K.R() * TAU, walk = 0, curl = 0, clock = K.R() * 40;
    const motion = { kind: 'odd', cycles: 0, freq: 0, U: 0, amp: .5 };

    function pose(time, buried, hooked) {
      const thrash = hooked ? 1 : 0, speed = hooked ? 3 : 1;
      for (let i = 1; i < parts.length; i++) {
        const p = parts[i], t = time * speed + p.phase;
        let rx = 0, ry = 0, rz = 0, dx = 0, dy = 0, dz = 0;
        if (p.kind === 'leg') {
          const s = Math.sin(step + p.phase), lift = Math.max(0, Math.cos(step + p.phase)), side = Math.sign(p.pivot[2]) || 1;
          // Swing about the upright axis (fore and aft), and pick the foot up on the way forward.
          ry = -side * s * move.swing * p.amp * walk;
          rx = -side * lift * .28 * p.amp * walk;
          rz = Math.sin(time * 1.3 + p.phase) * .025 * (1 - walk) + Math.sin(t * 6) * .25 * thrash;
          rx += side * buried * .25;
          dy = buried * .02;
        } else if (p.kind === 'jaw') {
          const gape = Math.pow(Math.max(0, Math.sin(time * .55 + p.phase)), 6);
          rz = -(.02 + .025 * (1 + Math.sin(time * 1.6)) + gape * .2 + thrash * (.18 + .16 * Math.sin(time * 9))) * p.amp;
        } else if (p.kind === 'stalk') {
          rx = Math.sin(t * 1.1) * .09 * p.amp;
          rz = (Math.sin(t * .8 + 1.7) * .07 + walk * .12 + Math.sin(step * 2 + p.phase) * .05 * walk) * p.amp;
        } else if (p.kind === 'weed') {
          rx = Math.sin(t * 1.25) * .2 * p.amp + Math.sin(step + p.phase) * .12 * walk * p.amp;
          rz = (Math.sin(t * .9 + 2) * .14 - walk * .4) * p.amp;
          ry = Math.sin(t * .7) * .15 * p.amp;
        } else if (p.kind === 'whisker') {
          rx = Math.sin(t * 1.9) * .2;
          rz = Math.sin(t * 1.4 + 1) * .16 - walk * .35;
        } else if (p.kind === 'mote') {
          dx = Math.sin(t * .6) * .035 * p.amp - walk * .03;
          dy = Math.sin(t * .93 + 2) * .03 * p.amp;
          dz = Math.cos(t * .5) * .035 * p.amp;
        }
        const [x, y, z] = p.pivot;
        turnBy.makeRotationFromEuler(euler.set(rx, ry, rz));
        matrices[i].makeTranslation(x + dx, y + dy, z + dz).multiply(turnBy).multiply(back.makeTranslation(-x, -y, -z));
      }
      const breath = Math.sin(time * 1.8) * move.breath * (1 - walk * .5);
      const wave = move.wave * (.3 + walk * .9 + thrash * 1.2) * (1 - buried * .9);
      const bob = id === 'mirehulk' || id === 'rootstalker' ? Math.abs(Math.sin(step)) * .016 * walk : 0;
      for (const layer of layers) {
        const out = layer.position.array, base = layer.base;
        for (let v = 0, i = 0; v < base.length; v += 3, i++) {
          let x = base[v], y = base[v + 1], z = base[v + 2];
          const which = layer.part[i], w = layer.weight[i], standing = which && parts[which].kind === 'leg' ? w : 0;
          if (which && w) {
            const e = matrices[which].elements;
            const nx = e[0] * x + e[4] * y + e[8] * z + e[12], ny = e[1] * x + e[5] * y + e[9] * z + e[13], nz = e[2] * x + e[6] * y + e[10] * z + e[14];
            x += (nx - x) * w; y += (ny - y) * w; z += (nz - z) * w;
          }
          // Breath swells the body from the belly up; feet stay where they stand.
          const up = y + .09;
          if (up > 0) y += (up * breath + bob) * (1 - standing);
          z *= 1 + breath * .55 * (1 - standing);
          const tail = clamp((.18 - x) / .68, 0, 1);
          z += (Math.sin(stroke + x * 7) * wave + curl) * tail * tail;
          // A little answering swing of the head.
          z -= Math.sin(stroke + 1.4) * wave * .18 * clamp((x - .2) / .3, 0, 1);
          out[v] = x; out[v + 1] = y; out[v + 2] = z;
        }
        layer.position.needsUpdate = true;
      }
    }

    function update(dt, { pace = 0, turn = 0, size = 100, time, buried = 0, hooked = false } = {}) {
      dt = clamp(dt || 0, 0, .1);
      clock = time === undefined ? clock + dt : time;
      const lengths = pace / Math.max(8, size);
      walk += (clamp(lengths * 3, 0, 1) * (1 - buried) - walk) * (1 - Math.exp(-dt * 5));
      const beats = clamp(lengths / move.stride, 0, 4) * (1 - buried);
      const strides = hooked ? Math.max(2.4, beats) : beats;
      step = (step + TAU * strides * dt) % TAU;
      stroke = (stroke + TAU * Math.max(.22, strides) * dt) % TAU;
      curl += (clamp(turn * .05, -.1, .1) - curl) * (1 - Math.exp(-dt * 4));
      motion.cycles += Math.max(.22, strides) * dt; motion.freq = Math.max(.22, strides); motion.U = lengths; motion.amp = .2 + walk;
      glowMaterial.color.setScalar(.86 + .2 * Math.sin(clock * 1.5) + .05 * Math.sin(clock * 4.3));
      if (!group.visible) return;
      pose(clock, buried, hooked);
    }

    function fade(amount) {
      const a = clamp(amount, 0, 1);
      litFade.value = a;
      // The lights come through ahead of the body, so they are what gives it away.
      glowFade.value = Math.min(1, a * 1.7);
    }

    pose(clock, 0, false);
    return { group, mesh, material, plan: 'odd', motion, update, fade,
      dispose() { for (const layer of layers) layer.geometry.dispose(); material.dispose(); glowMaterial.dispose(); } };
  }

  globalThis.HushOdd = { ids: Object.keys(MODELS), has: id => Object.prototype.hasOwnProperty.call(MODELS, id), glow: GLOW, build };
})();
