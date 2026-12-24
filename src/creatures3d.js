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
        const rows = stations.map((s, i) => {
          const u = i / (stations.length - 1), row = [];
          for (let j = 0; j <= ring; j++) {
            const th = j / ring * TAU, cy = Math.cos(th);
            const p = [s[0], s[1] + (cy > 0 ? s[3] : (s[4] ?? s[3])) * cy, s[2] * Math.sin(th)];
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
        g.computeVertexNormals();
        return g;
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
    function skin(P, o, rnd) {
      const kind = o.mark || ['plain', 'stripes', 'spots', 'saddle', 'mottle', 'koi', 'bands', 'lines'][Math.floor(rnd() * 8)];
      const tone = rnd() < .5 ? P.dark : P.accent, freq = 4 + Math.floor(rnd() * 5), shift = rnd() * 40;
      const mask = (u, th) => {
        if (kind === 'stripes') return sm(.25, .6, Math.sin(u * freq * TAU));
        if (kind === 'bands') return sm(.55, .7, Math.sin(u * TAU * 2.5 + 1));
        if (kind === 'spots') return sm(.66, .74, noise(u * 16 + shift, th * 3.2));
        if (kind === 'saddle') return sm(.2, .5, Math.cos(th)) * sm(.1, .4, Math.sin(u * TAU * 3 + shift));
        if (kind === 'mottle') return noise(u * 8 + shift, th * 2.4) * .8;
        if (kind === 'koi') return sm(.5, .56, noise(u * 3.4 + shift, th * 1.2 + shift));
        if (kind === 'lines') return sm(.75, .9, Math.abs(Math.sin(th * 3)));
        return 0;
      };
      const lights = o.glowspots ? (u, th) => sm(.86, .95, Math.sin(u * TAU * 7)) * sm(.5, .75, Math.abs(Math.sin(th))) * sm(.2, .0, Math.abs(Math.cos(th))) : () => 0;
      return (u, th) => {
        const top = .5 + .5 * Math.cos(th);
        let c = mix(P.light, P.base, sm(.16, .52, top));
        c = mix(c, tone, mask(u, th) * sm(.12, .4, top) * .9);
        c = mix(c, P.dark, sm(.8, 1, top) * .3);
        const g = lights(u, th);
        return g > .02 ? [...mix(c, P.accent, g), g * 1.6] : c;
      };
    }
    const flat = colour => () => colour;

    // ---- shared parts ----
    function eyes(w, P, x, y, z, r) {
      for (const s of [1, -1]) { w.ball([x, y, z * s], [r, r, r], [.02, .02, .025]); w.ball([x + r * .35, y + r * .35, z * s + r * .3 * s], [r * .4, r * .4, r * .4], [.9, .9, .85], .3, 4); }
    }
    // A fin: a sheet from a root chord outward, hinged at the root.
    function fin(w, a, b, out, len, paint, { sweep = 0, axis, beat = [0, 1, 4, 0], shape = s => Math.sin(Math.PI * Math.min(1, s * 1.15)) ** .7, ns = 6, nt = 4 } = {}) {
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

    const plans = {};
    // Fish, and the sharks built on the same frame.
    plans.fish = (w, P, o, rnd) => {
      const shark = o.shark, needle = o.needle, puffer = o.puffer;
      const hw = puffer ? .2 : needle ? .035 : shark ? .085 : .075 + rnd() * .055;
      const hh = puffer ? .2 : needle ? .04 : shark ? .09 : (o.disc ? .22 : .1 + rnd() * .09);
      const paint = skin(P, o, rnd);
      const snout = needle ? .14 : 0;
      w.loft(spline([[.5 + snout, 0, .004, .004], [.47, 0, hw * (shark ? .42 : .5) * (needle ? .5 : 1), hh * .45], [.34, 0, hw * .86, hh * .82], [.16, .005, hw, hh, hh * .95],
        [-.06, .005, hw * .86, hh * .9, hh * .8], [-.26, 0, hw * .42, hh * .5, hh * .42], [-.41, 0, Math.max(.014, hw * .13), hh * .2], [-.45, 0, .008, hh * .16]], 22), paint, 14);
      eyes(w, P, .4, hh * .22, hw * (shark ? .55 : .62), puffer ? .03 : .02 + hw * .08);
      const finTone = (s, t) => mix(mix(P.base, P.accent, .55), P.light, t * .5);
      // Tail fin: follows the body a quarter beat late and bends along its own length.
      const th = (o.tailTall || (shark ? .2 : .13 + rnd() * .08)), lean = shark ? .12 : .45, fork = o.tail === 'fan' ? 0 : shark ? .6 : .2 + rnd() * .5;
      const tl = o.tail === 'veil' ? .36 : shark ? .2 : .17 + rnd() * .07;
      w.part([-.41, 0, 0], [0, .42, 0], [-1.5, 1, 5, 0], () => w.surf((s, t) => {
        const k = s * 2 - 1, up = k > 0 && shark ? 1.35 : 1;
        return [-.41 - t * tl * (1 - fork * (1 - Math.abs(k)) * .8) * up, k * t * th * up, k * t * th * lean];
      }, 8, 4, finTone));
      // Back fin.
      if (o.dorsal !== 'none') {
        const tall = o.dorsal === 'sail' ? hh * 1.5 : shark ? hh * 1.25 : hh * (.35 + rnd() * .5), a = shark ? [.12, hh * .95, 0] : [.24, hh * .9, 0], b = shark ? [-.06, hh * .9, 0] : [-.2, hh * .75, 0];
        if (o.dorsal === 'spines') for (let k = 0; k < 7; k++) { const x = lerp(a[0], b[0], k / 6); w.tube([[x, hh * .8, 0], [x - .04, hh * .8 + tall * 1.6, (k % 2 - .5) * .05]], t => .008 * (1 - t), flat(P.accent), 4); }
        else fin(w, a, b, unit([-.35, 1, .12]), tall, finTone, { sweep: shark ? .5 : .2, shape: shark ? s => (1 - s) ** .6 : undefined, axis: [.12, 0, 0], beat: [1, 1, 3, 0] });
      }
      // Breast fins scull; the big ones of gliders are held out like wings.
      const pl = o.wings ? .46 : shark ? .26 : puffer ? .1 : .13 + rnd() * .09;
      for (const s of [1, -1]) {
        fin(w, [.26, -hh * .25, hw * .8 * s], [.15, -hh * .3, hw * .92 * s], unit([-.45, shark || o.wings ? -.08 : -.25, s]), pl, finTone,
          { sweep: .25, axis: [-s * (o.wings ? .16 : shark ? .1 : .5), 0, 0], beat: [0, o.wings ? .5 : 1, 4, .8] });
        if (!shark && !needle) fin(w, [-.02, -hh * .7, hw * .4 * s], [-.1, -hh * .7, hw * .4 * s], unit([-.5, -.7, s * .6]), pl * .55, finTone, { axis: [-s * .3, 0, 0], beat: [2, 1, 4, .8] });
      }
      if (o.hammer) w.loft(spline([[.5, 0, .004, .01], [.47, 0, .2, .018], [.42, 0, .2, .02], [.38, 0, .05, .02]], 6), paint, 10);
      if (o.lure) lure(w, P, [.38, hh * .5, 0], [.62, hh * .9, 0], .028);
      if (o.whisk) whiskers(w, P, .46, hw * .3, .22, 2);
      if (puffer) for (let k = 0; k < 26; k++) {
        const a = rnd() * TAU, b = rnd() * Math.PI, d = [Math.cos(b) * .9, Math.sin(b) * Math.cos(a), Math.sin(b) * Math.sin(a)];
        w.tube([[.05 + d[0] * .19, d[1] * .18, d[2] * .18], [.05 + d[0] * .27, d[1] * .26, d[2] * .26]], t => .01 * (1 - t), flat(P.light), 3);
      }
      if (o.horn) w.tube([[.46, hh * .2, 0], [.62, hh * .5, 0]], t => .014 * (1 - t), flat(P.light), 4);
    };
    plans.shark = (w, P, o, rnd) => plans.fish(w, P, { ...o, shark: true, mark: o.mark || 'plain' }, rnd);

    plans.whale = (w, P, o, rnd) => {
      const seal = o.seal, hw = seal ? .13 : .1 + rnd() * .03, hh = hw * (seal ? .8 : .95);
      const paint = skin(P, { mark: 'mottle', ...o }, rnd);
      w.loft(spline([[.5, -.01, .01, .01], [.46, 0, hw * .62, hh * .6], [.3, .005, hw * .98, hh], [.08, .01, hw, hh, hh * 1.05], [-.16, .005, hw * .7, hh * .78],
        [-.34, 0, hw * .3, hh * .36], [-.44, 0, hw * .13, hh * .14], [-.47, 0, .01, .008]], 24), paint, 16);
      eyes(w, P, .36, -hh * .1, hw * .78, .013);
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
      const span = o.span || (.34 + rnd() * .12), thick = .045, paint = skin(P, { mark: 'spots', ...o }, rnd);
      w.loft(spline([[.5, 0, .006, .004], [.44, 0, .07, thick * .5], [.3, 0, span * .62, thick * .9], [.12, 0, span, thick, thick * .7], [-.06, 0, span * .78, thick * .8],
        [-.2, 0, span * .3, thick * .5], [-.28, 0, .03, thick * .3], [-.3, 0, .004, .004]], 20), paint, 22);
      eyes(w, P, .34, thick * .7, .055, .014);
      w.part([-.26, 0, 0], [0, .22, 0], [0, .5, 7, 0], () => w.tube([[-.26, 0, 0], [-.42, 0, 0], [-.6, 0, 0], [-.8, 0, 0]], t => .012 * (1 - t * .9), flat(P.dark), 4));
      if (o.horns) for (const s of [1, -1]) w.tube([[.42, 0, .05 * s], [.56, -.01, .08 * s]], t => .016 * (1 - t * .6), flat(P.dark), 4, .5);
      if (o.lure) lure(w, P, [.3, thick, 0], [.5, thick + .08, 0], .022);
    };

    plans.turtle = (w, P, o, rnd) => {
      const hw = .27, hh = o.flatshell ? .07 : .13;
      // Scutes: a row of plates down the middle, a row each side, and a pale rim.
      const shell = (u, th) => {
        const top = Math.cos(th), sx = Math.abs(Math.sin(u * Math.PI * 4.5)), sy = Math.abs(Math.sin(th * 2.5));
        let c = top > 0 ? mix(P.base, P.accent, noise(u * 9, th * 3) * .5) : P.light;
        if (top > 0) c = mix(c, P.dark, Math.max(sm(.3, .08, sx), sm(.3, .08, sy)));
        return mix(c, P.light, sm(.3, 0, Math.abs(top)) * .6);
      };
      w.loft(spline([[.3, 0, .01, .01], [.26, 0, hw * .62, hh * .5, .03], [.1, 0, hw * .98, hh, .05], [-.1, 0, hw, hh * .95, .05], [-.28, 0, hw * .6, hh * .5, .03], [-.34, 0, .01, .01]], 18), shell, 18);
      const hide = (t, a) => mix(P.light, mix(P.base, P.dark, .5), .5 + .5 * Math.sin(a) * .8 + noise(t * 9, a * 2) * .3);
      w.part([.26, 0, 0], [0, 0, .2], [0, .5, 0, 1], () => {
        w.tube([[.24, -.01, 0], [.34, 0, 0], [.42, .01, 0], [.5, 0, 0]], t => [.045, .05, .062, .012][Math.round(t * 3)], hide, 8);
        eyes(w, P, .44, .03, .045, .012);
      });
      const blade = (s, t) => mix(mix(P.base, P.dark, .4), P.light, sm(.6, 1, Math.abs(s - .5) * 2) * .5);
      for (const s of [1, -1]) {
        // Front flippers row together: down and back hard, then feathered forward.
        const paddle = (t, a) => mix(mix(P.base, P.dark, .35 + noise(t * 9, a * 2) * .4), P.light, sm(.3, 1, Math.abs(Math.cos(a))) * .45);
        const sh = [.19, -.02, hw * .72 * s];
        w.part(sh, [-s * .62, .3 * s, 0], [0, 1, 1.6, .9], () => w.tube([sh, [.2, -.02, hw * 1.25 * s], [.1, -.03, hw * 1.75 * s], [-.08, -.04, hw * 2.05 * s]],
          t => .012 + .058 * Math.sin(Math.PI * Math.min(1, t * .9 + .12)) ** .7, paddle, 8, .22));
        const hip = [-.24, -.02, hw * .5 * s];
        w.part(hip, [0, .3 * s, 0], [1.6, 1, 1, .9], () => w.tube([hip, [-.33, -.03, hw * .8 * s], [-.44, -.03, hw * .9 * s]], t => .01 + .04 * Math.sin(Math.PI * Math.min(1, t * .9 + .15)), paddle, 7, .22));
      }
      w.tube([[-.32, -.01, 0], [-.42, -.01, 0]], t => .018 * (1 - t), hide, 4);
      if (o.moss) for (let k = 0; k < 9; k++) { const x = (rnd() - .5) * .4, z = (rnd() - .5) * .3, r = .03 + rnd() * .035; w.ball([x, hh * .9 - Math.abs(z) * .25, z], [r, r * .7, r], mix([.06, .2, .08], [.2, .34, .1], rnd()), 0, 4); }
      if (o.stones) for (let k = 0; k < 7; k++) { const x = (rnd() - .5) * .4, z = (rnd() - .5) * .3, r = .04 + rnd() * .05; w.ball([x, hh * .95 - Math.abs(z) * .25, z], [r, r * 1.2, r], mix([.36, .38, .36], [.6, .6, .56], rnd()), 0, 4); }
      if (o.lure) w.ball([0, hh * 1.25, 0], [.035, .035, .035], P.accent, 2);
    };

    plans.crab = (w, P, o, rnd) => {
      const long = o.long ? 1 : 0, body = long ? .16 : .25, len = .16 * (long ? .7 : 1);
      const shell = (u, th) => { const top = Math.cos(th); return top > 0 ? mix(mix(P.base, P.dark, noise(u * 6, th * 3) * .6), P.accent, sm(.72, .8, noise(u * 13, th * 5)) * .6) : P.light; };
      if (o.helmet) {
        w.loft(spline([[.3, 0, .01, .01], [.24, 0, .2, .07, .01], [.05, 0, .3, .11, .01], [-.1, 0, .26, .08, .01], [-.2, 0, .12, .04, .01], [-.24, 0, .01, .01]], 14), shell, 16);
        w.part([-.22, 0, 0], [0, .25, 0], [0, .5, 3, 0], () => w.tube([[-.22, .01, 0], [-.5, .01, 0]], t => .016 * (1 - t), flat(P.dark), 4));
        return;
      }
      w.loft(spline([[len, 0, .01, .01], [len * .8, 0, body * .7, .06, .03], [0, 0, body, .09, .04], [-len * .8, 0, body * .75, .06, .03], [-len, 0, .01, .01]], 12), shell, 14);
      for (const s of [1, -1]) {
        w.tube([[len * .7, .04, .05 * s], [len * .95, .11, .06 * s]], () => .008, flat(P.dark), 4);
        w.ball([len * .97, .12, .06 * s], [.016, .016, .016], [.03, .03, .03]);
        // Four walking legs a side, stepping in two alternating sets.
        for (let k = 0; k < 4; k++) {
          const x = len * (.5 - k * .42), root = [x, 0, body * .8 * s], reach = .5 - Math.abs(k - 1.5) * .03, lift = long ? .15 : .08;
          const step = (k % 2 ? Math.PI : 0) + (s > 0 ? 0 : Math.PI);
          w.part(root, [.25 * s, .5, 0], [step, 1, 0, .8], () => w.tube([root, [x + (.5 - k * .3) * .1, lift, lerp(body, reach, .55) * s], [x + (.5 - k * .3) * .16, -.1 - long * .05, reach * s]],
            t => (long ? .016 : .02) * (1 - t * .6), (t, a) => mix(P.base, P.light, t), 5));
        }
        // Claws; a fiddler has one far too big.
        const big = o.fiddler && s > 0 ? 2.1 : o.bigclaw ? 1.4 : 1, a = [len * .7, 0, body * .55 * s], e = [len + .1, .01, body * .75 * s], tip = [len + .17 * big, .02, body * .3 * s];
        w.part(a, [0, .28 * s, 0], [s, .23, 0, .7], () => {
          w.tube([a, e], () => .02, flat(P.base), 5);
          w.tube([e, mul(add(e, tip), .5), tip], t => .034 * big * (1 - t * .75), (t, q) => mix(P.accent, P.light, t), 6, .7);
          w.tube([e, add(tip, [0, .035 * big, .02 * s])], t => .014 * big * (1 - t * .8), flat(P.light), 4);
        });
      }
      if (o.shell) w.tube(Array.from({ length: 14 }, (_, k) => { const a = k * .75, r = .12 * (1 - k / 15); return [-.08 + Math.cos(a) * r * .5, .1 + k * .014, Math.sin(a) * r * .5]; }), t => .12 * (1 - t * .85), (t, a) => mix(P.light, P.dark, .5 + .5 * Math.sin(t * 40)), 8);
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
        const a = s * TAU, rim = sm(.75, 1, t), ring = sm(.08, 0, Math.abs(t - .45 - .06 * Math.sin(a * 4)));
        let c = mix(P.light, P.base, t * .7);
        c = mix(c, P.accent, ring * .9);
        c = mix(c, P.dark, rim * .4 * (.5 + .5 * Math.sin(a * arms)));
        if (o.eye) c = mix(c, [.03, .03, .05], sm(.2, .12, t));
        return [...c, .05 + ring * .6];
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
      w.loft(spline([[.5, 0, .01, .01], [.46, 0, hw * .95, .04], [.38, 0, hw * 1.1, .045], [.3, 0, hw * .8, .04], [.12, 0, hw, .05], [-.06, 0, hw * .8, .045], [-.24, 0, hw * .4, .04], [-.42, 0, hw * .16, .03], [-.5, 0, .003, .006]], 34), paint, 12);
      eyes(w, P, .44, .03, hw * .8, .013);
      const frill = (s, t) => [...mix(P.accent, P.light, t * .7), .15];
      // Feathered gills, three a side, the mark of the family.
      const gills = o.gills ?? (.08 + rnd() * .08);
      for (const s of [1, -1]) for (let k = 0; k < 3; k++) {
        const a = [.36 - k * .012, .01 + k * .012, hw * s];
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
    function shapeFor(id, data, palette, hue) {
      const key = id + (hue === undefined ? '' : '*' + hue);
      if (shapes.has(key)) return shapes.get(key);
      const { plan, o } = design(id, data);
      const raw = (palette || data.palette || []).map(linear);
      const fall = fallbackPalette(id, data);
      let P = { base: raw[0] || fall[0], dark: raw[1] || fall[1], light: raw[2] || fall[2], accent: raw[3] || fall[3] };
      // A shiny is the same animal in a colour it should not be, lit from inside.
      if (hue !== undefined) { const h = hue / 8; P = { base: hsl(h, .95, .56), dark: hsl(h + .08, .9, .3), light: hsl(h - .07, 1, .86), accent: hsl(h + .5, 1, .62) }; o.glowspots = true; }
      const w = writer();
      (plans[plan] || plans.fish)(w, P, o, rng(hashOf(id) ^ 7));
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
            .replace('#include <tonemapping_fragment>', '{ float wet = pow(max(0., normalize(vNormal).y), 6.) * .35; float edge = pow(1. - abs(normalize(vNormal).z), 2.5) * .22; gl_FragColor.rgb = gl_FragColor.rgb * 1.1 + vColor.rgb * (.03 + edge * .6) + vec3(wet) * uFade; }\ngl_FragColor.rgb += vColor.rgb * (vGlow*uGlow.x*1.7 + uGlow.y);\n#include <tonemapping_fragment>');
        },
      };
    }

    // One living animal. `palette` (four colours) is only needed for species that do not carry their own.
    function make(entity, data, palette) {
      const hue = entity.shiny ? Math.floor((((entity.phase || 0) * 2.7) % 1) * 8) : undefined;
      const shape = shapeFor(entity.species, data, palette, hue);
      const material = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
      kit.aquatic(material, { extra: deform(material, shape) });
      const mesh = new T.Mesh(shape.geometry, material);
      mesh.castShadow = true;
      mesh.frustumCulled = false;
      const group = new T.Group();
      group.add(mesh);
      const u = material.userData, gait = shape.gait;
      let stroke = (entity.phase || 0) * 3, step = stroke, power = .5, lastPace = 0, curl = 0, coast = 0;
      if (entity.shiny) u.uGlow.value.y = .1;
      return {
        group, mesh, material, plan: shape.plan, gait,
        // pace: world units a second. turn: radians a second. size: body length in world units.
        update(dt, { pace, turn, size, time, buried = 0, hooked = false }) {
          const lengths = pace / Math.max(8, size);                      // body lengths a second
          const surge = clamp((pace - lastPace) / Math.max(dt, .001) / Math.max(20, size), 0, 2);
          lastPace = pace;
          const beats = Math.max(gait.idle, lengths / gait.stride) * (hooked ? 1.8 : 1);
          stroke += TAU * Math.min(beats, 7) * dt;
          const want = clamp(.34 + lengths * .9 + surge * .6, .34, 1.5) * (hooked ? 1.5 : 1) * (1 - buried * .9);
          power += (want - power) * (1 - Math.exp(-dt * 5));
          curl += (clamp(turn * .11, -.2, .2) - curl) * (1 - Math.exp(-dt * 4));
          u.uSwim.value.set(stroke, power, curl, 0);
          if (gait.pulse) {
            // Shut fast, open slowly: the power stroke is a third of the cycle.
            const c = (stroke / TAU) % 1, shut = c < .3 ? Math.sin(c / .3 * Math.PI * .5) : Math.cos((c - .3) / .7 * Math.PI * .5);
            u.uSwim.value.w = shut * gait.pulse * clamp(power * 1.4, .5, 1.3);
          }
          if (gait.walker) {
            step += TAU * clamp(lengths / gait.stride, 0, 5) * dt;
            u.uLimb.value.set(clamp(lengths * 4, 0, 1), step, buried, 0);
          } else if (gait.limbs) {
            // Rowers and kickers stroke, then hold the limbs back and glide.
            coast = pace > 4 ? 0 : coast + dt;
            u.uLimb.value.set(clamp(.35 + lengths * 1.2, .35, 1.1) * (1 - buried), stroke, buried, 0);
          } else u.uLimb.value.set(clamp(power, .4, 1.2), stroke, Math.max(buried, clamp(lengths - 1.2, 0, .8)), 0);
          u.uGlow.value.x = .75 + .25 * Math.sin(time * 1.7 + stroke * .1);
        },
        fade(amount) { u.uFade.value = amount; },
        dispose() { material.dispose(); },
      };
    }
    return { make, paletteFrom, design, needsArt: data => !data.palette };
  }

  globalThis.HushCreatures = { create };
})();
