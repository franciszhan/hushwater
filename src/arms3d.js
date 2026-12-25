// arms3d.js : HushArms : the forty weapons the fisherman carries, each made from a sea creature; how the body takes
// the shot; the projectile in flight; the firing flash and the blast.
//
// AXES AND UNITS (the Lamplighter is about 25 units tall)
//   A weapon points along +X, up is +Y, +Z is the holder's right. The RIGHT hand holds it at the ORIGIN (`grip`).
//   One or two draw calls: 'solid' (flat-shaded Lambert, vertex colours) and 'glow' (basic, lit parts).
//   Gauntlets ('fists') are two groups, parts.left and parts.right, ONE mesh each (the lit vertices are marked in the
//   mesh with attribute aGlow). Moving pieces are moved on the CPU (positions are DynamicDrawUsage, which also makes
//   HushStrokes.soften leave these meshes alone).
//
// API
//   HushArms.ids / HushArms.list                     the forty rows { id, cls, color, shot, effect } (HushWorld.arms wins)
//   HushArms.build(T, id, opts)  -> { id, cls, hold, group, parts, muzzle, muzzles, grip, support, length,
//                                     update(dt, s), fire(), dispose(), info: { triangles, calls, moving } }
//        opts.material(kind, material)   called for every material (kind 'solid' | 'glow' | 'fist'); may replace it
//        update(dt, { time, recoil 0..1, charge 0..1, draw 0..1, reload 0..1 })  every field optional
//        fire()   kick, fins open, jaws gape, chambers turn; all of it dies away by itself inside update
//        muzzle / grip / support are Object3Ds; a bow's `support` is the nock and follows the draw.
//   HushArms.pose(cls, t, n)     -> { recoil, lift (radians), lean, twist, step (units backward), draw, punch, side, reload }
//                                   t = seconds since the shot; n (optional) = the shot's number, which picks the fist
//   HushArms.shot(T, id)         -> { group, update(dt, { time, dir: [x, y, z] }), dispose() }   move `group` yourself
//   HushArms.burst(T, id, kind)  -> { group, start({ at, dir }), update(dt), done, dispose() }     kind 'muzzle' | 'impact'
//        `group` goes straight into the scene (it places itself at `at`); the object can be started again and again.
(function () {
  'use strict';
  const PI = Math.PI, TAU = PI * 2;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t;
  const smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
  const hashStr = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
  const rng = seed => { let a = (seed >>> 0) || 1; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const norm = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const mixv = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
  const X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1];

  // ------------------------------------------------------------------------------------------------ the roster
  // id | class | body colour | shot colour | effect
  const ROSTER = ('reedpop l 9ab86a e8ffb0 pop;silverneedle r c8d4dc f4faff spark;bellbow b 8ab8d8 bfe8ff bubble;pebblefist k 9a9284 ffd890 quake;' +
    'chalkcannon a e8e0d0 fff6e0 dust;shellsling l e6b8a0 ffe0d0 pop;flintrifle r 8a7a68 ffb060 spark;copperbow b c87840 ffa850 spark;crabfist k d8603a ff8a4a quake;' +
    'rootblaster a 6a8a4a c8ff80 spore;thumperpipe l e86a5a ff9a80 shock;needlegun r 4a8a8a 80ffe8 spark;lanternbow b 4a9a5a d8ff6a glow;snapfist k 5a6a3a e0ff90 quake;' +
    'inkblaster a 3a2a5a b080ff ink;urchinlauncher l 5a3a6a e070ff spines;spearrifle r 2a5aa8 70b8ff water;whiskerbow b a8884a ffe070 water;stiltfist k b84a6a ff80a0 shock;' +
    'tombblaster a 7a7468 a8ffe0 quake;moonlauncher l 6a78a8 cfe0ff frost;emberrifle r e86a20 ff7a20 fire;ashbow b 4a4448 ff6a30 fire;ventfist k 8a2a1a ffa020 fire;' +
    'kilnblaster a c84a1a ffc040 fire;gulperlauncher l 2a2a44 9a6aff void;hammerrifle r 7a7a6a e0f0ff shock;narwhalbow b e8e0cc a8e8ff frost;crocfist k 3a5a2a b8ff60 spore;' +
    'frostblaster a 8ac8e8 dff6ff frost;whalelauncher l dfe8f0 c0e8ff frost;glowrifle r 1a3a44 60ffd8 glow;deepbow b 6a2a4a ff60b0 ink;sleeperfist k 5a5a50 c8ffe8 quake;' +
    'obsidianblaster a 1a1a22 ff5a2a fire;ribbonlauncher l 1a6a6a 50ffc0 void;slagrifle r 3a1e1a ffb030 fire;kunbow b 3a5a9a 90c0ff water;soundingfist k 2a4a6a a0f0ff shock;' +
    'leviathancannon a 5a1a3a ff4a7a void');
  const CLS = { a: 'blaster', l: 'launcher', b: 'bow', k: 'knuckle', r: 'rifle' };
  const HOLD = { blaster: 'hip', launcher: 'shoulder', bow: 'bow', knuckle: 'fists', rifle: 'rifle' };
  const list = ROSTER.split(';').map(s => { const p = s.split(' '); return { id: p[0], cls: CLS[p[1]], color: '#' + p[2], shot: '#' + p[3], effect: p[4] }; });
  const byId = {}; for (const r of list) byId[r.id] = r;
  function rowOf(id) {
    const w = typeof globalThis !== 'undefined' && globalThis.HushWorld, a = w && w.arms && (Array.isArray(w.arms) ? w.arms.find(q => q.id === id) : w.arms[id]);
    return a || byId[id] || { id, cls: 'blaster', color: '#8a8a8a', shot: '#ffffff', effect: 'pop' };
  }

  // ------------------------------------------------------------------------------------------------ the builder
  function Builder(T, seed) {
    const layers = [{ pos: [], col: [], part: [], w: [] }, { pos: [], col: [], part: [], w: [] }];
    const rand = rng(seed), tc = new T.Color(), parts = [];
    let cur = 0, part = -1, weight = 0, jitter = .16;
    const rgb = c => { if (typeof c !== 'number') return c; tc.set(c); return [tc.r, tc.g, tc.b]; };
    function tri(a, b, c, color, f) {
      const q = layers[cur], m = rgb(color); if (f === undefined) f = 1 + (rand() - .5) * jitter;
      for (const p of [a, b, c]) { q.pos.push(p[0], p[1], p[2]); q.col.push(m[0] * f, m[1] * f, m[2] * f); q.part.push(part); q.w.push(typeof weight === 'function' ? weight(p) : weight); }
    }
    function face(a, b, c, color, inside, f) { if (dot(cross(sub(b, a), sub(c, a)), sub(a, inside)) < 0) tri(a, c, b, color, f); else tri(a, b, c, color, f); }
    // a faceted tube through `path`; radii a number or one per point (0 closes to a point); color | fn(i, k)
    function loft(path, radii, sides, color, o) {
      o = o || {}; const n = path.length, rings = [], rad = i => typeof radii === 'number' ? radii : radii[i];
      const colAt = (i, k) => typeof color === 'function' ? color(i, k) : color;
      let nx = null;
      for (let i = 0; i < n; i++) {
        const d = norm(sub(path[Math.min(n - 1, i + 1)], path[Math.max(0, i - 1)]));
        if (!nx) { const ref = o.ref || (Math.abs(d[1]) > .9 ? X : Y); nx = norm(sub(ref, mul(d, dot(ref, d)))); } else nx = norm(sub(nx, mul(d, dot(nx, d))));
        const bz = cross(nx, d), r = rad(i), ring = [];
        for (let k = 0; k < sides; k++) {
          const an = k / sides * TAU + (o.phase === undefined ? PI / sides : o.phase) + (o.twist || 0) * i, cx = Math.cos(an) * r * (o.sy || 1), cz = Math.sin(an) * r * (o.sz || 1);
          ring.push([path[i][0] + nx[0] * cx + bz[0] * cz, path[i][1] + nx[1] * cx + bz[1] * cz, path[i][2] + nx[2] * cx + bz[2] * cz]);
        }
        rings.push(ring);
      }
      for (let i = 0; i < n - 1; i++) {
        const inside = mixv(path[i], path[i + 1], .5);
        for (let k = 0; k < sides; k++) {
          const k1 = (k + 1) % sides, a = rings[i][k], b = rings[i][k1], c = rings[i + 1][k1], d = rings[i + 1][k], cc = colAt(i, k), f = 1 + (rand() - .5) * jitter;
          if (rad(i) > 1e-4) face(a, b, c, cc, inside, f);
          if (rad(i + 1) > 1e-4) face(a, c, d, cc, inside, f);
        }
      }
      if (o.cap0 !== false && rad(0) > 1e-4) { const c = o.end0 === undefined ? colAt(0, 0) : o.end0; for (let k = 0; k < sides; k++) face(path[0], rings[0][k], rings[0][(k + 1) % sides], c, path[1]); }
      if (o.cap1 !== false && rad(n - 1) > 1e-4) { const c = o.end1 === undefined ? colAt(n - 2, 0) : o.end1; for (let k = 0; k < sides; k++) face(path[n - 1], rings[n - 1][k], rings[n - 1][(k + 1) % sides], c, path[n - 2]); }
    }
    function torus(c, axis, R, r, segs, sides, color, arc, start) {
      axis = norm(axis); const ref = Math.abs(axis[1]) > .9 ? X : Y, u = norm(cross(ref, axis)), v = cross(axis, u), full = !arc, path = [];
      for (let i = 0; i <= segs; i++) { const a = (start || 0) + (arc || TAU) * i / segs; path.push(add(c, add(mul(u, Math.cos(a) * R), mul(v, Math.sin(a) * R)))); }
      loft(path, r, sides, color, { ref: axis, cap0: !full, cap1: !full });
    }
    function gem(c, r, color, s) {
      s = s || [1, 1, 1]; const p = [[r * s[0], 0, 0], [0, 0, r * s[2]], [-r * s[0], 0, 0], [0, 0, -r * s[2]]].map(q => add(c, q)), top = add(c, [0, r * s[1], 0]), bot = add(c, [0, -r * s[1], 0]);
      for (let k = 0; k < 4; k++) { face(top, p[k], p[(k + 1) % 4], color, c); face(bot, p[(k + 1) % 4], p[k], color, c); }
    }
    function spike(base, tip, r, color, sides) { loft([base, tip], [r, 0], sides || 3, color, { cap0: false }); }
    function box(c, hx, hy, hz, color) {
      const p = []; for (let i = 0; i < 8; i++) p.push([c[0] + (i & 1 ? hx : -hx), c[1] + (i & 2 ? hy : -hy), c[2] + (i & 4 ? hz : -hz)]);
      for (const q of [[0, 1, 3, 2], [4, 5, 7, 6], [0, 1, 5, 4], [2, 3, 7, 6], [0, 2, 6, 4], [1, 3, 7, 5]]) { const f = 1 + (rand() - .5) * jitter; face(p[q[0]], p[q[1]], p[q[2]], color, c, f); face(p[q[0]], p[q[2]], p[q[3]], color, c, f); }
    }
    // a thin ridged plate over an outline: blades, fins, leaves, wings
    function sheet(pts, color, t, o) {
      o = o || {}; const n = pts.length; let c = o.c; if (!c) { c = [0, 0, 0]; for (const p of pts) c = add(c, mul(p, 1 / n)); }
      let nr = [0, 0, 0]; for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % n]; nr[0] += (a[1] - b[1]) * (a[2] + b[2]); nr[1] += (a[2] - b[2]) * (a[0] + b[0]); nr[2] += (a[0] - b[0]) * (a[1] + b[1]); }
      nr = norm(nr); t = t === undefined ? .2 : t; const f = add(c, mul(nr, t)), k = add(c, mul(nr, -t)), cf = typeof color === 'function' ? color : () => color;
      for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % n], j = 1 + (rand() - .5) * jitter; face(f, a, b, cf(i), k, j); face(k, b, a, cf(i), f, j); }
    }
    return {
      rand, rgb, tri, face, loft, torus, gem, spike, box, sheet, layers, parts,
      glow() { cur = 1; }, solid() { cur = 0; },
      lit(fn) { const was = cur; cur = 1; fn(); cur = was; },
      // everything drawn inside fn moves with this part
      move(def, fn, w) { const was = part, ww = weight; parts.push(def); part = parts.length - 1; weight = w || 0; fn(); part = was; weight = ww; },
    };
  }

  // ------------------------------------------------------------------------------------------------ moving parts
  // each: (st) -> { a: angle, t: [x,y,z], s: scale } about `p` round `ax`
  const M = {
    fin: (p, ax, amt) => ({ p, ax: norm(ax), f: (s, o) => { o.a = amt * s.open; } }),
    jaw: (p, ax, amt, rest) => ({ p, ax: norm(ax), f: (s, o) => { o.a = amt * s.open + (rest === undefined ? .04 : rest) * Math.sin(s.time * 2.1); } }),
    spin: (p, ax, step) => ({ p, ax: norm(ax), f: (s, o) => { o.a = step * s.spin; } }),
    slide: (v, key) => ({ p: [0, 0, 0], ax: X, f: (s, o) => { const k = key === 'reload' ? Math.sin(PI * clamp(s.reload, 0, 1)) : s[key]; o.t[0] = v[0] * k; o.t[1] = v[1] * k; o.t[2] = v[2] * k; } }),
    core: (p, amt, rate) => ({ p, ax: X, f: (s, o) => { o.s = 1 + Math.sin(s.time * (rate || 3.4)) * amt * .5 + (s.charge + s.kick) * amt * 1.4; } }),
    sway: (p, ax, amt, rate, ph) => ({ p, ax: norm(ax), f: (s, o) => { o.a = Math.sin(s.time * (rate || 2) + (ph || 0)) * amt + s.kick * amt * 2.5; } }),
    limb: (p, sign) => ({ p, ax: Z, f: (s, o) => { o.a = sign * (s.draw * .2 - s.kick * .07); } }),
  };

  // ------------------------------------------------------------------------------------------------ shared pieces
  const LEATHER = 0x6a4428, DARK = 0x2c2420, CORD = 0xc9a86a, BRASS = 0xc59a3a, IRON = 0x5f6a74, STEEL = 0xaab8c2, COPPER = 0xc8763a, BONE = 0xeadfc2, OLD = 0xc4b390, WOOD = 0x7a5230, CORKC = 0xc89a62, TOOTH = 0xfbf5e4, GLASS = 0xd8f6ff;
  function Kit(b) {
    const K = {};
    // a tube along X: pts = [[x, radius, y?, z?]...]
    K.tube = (pts, sides, color, o) => b.loft(pts.map(q => [q[0], q[2] || 0, q[3] || 0]), pts.map(q => q[1]), sides, color, o);
    K.band = (x, y, r, color, w) => K.tube([[x - (w || .4), r, y], [x + (w || .4), r, y]], 8, color || BRASS);
    K.wrap = (x0, x1, y, r, n, color) => { for (let i = 0; i < n; i++) b.torus([lerp(x0, x1, i / Math.max(1, n - 1)), y, 0], [1, .12 * (i % 2 ? 1 : -1), 0], r, .2, 7, 3, color || CORD); };
    // the right hand's grip under the weapon (top = where it meets the body), with trigger and guard
    K.grip = (top, color) => {
      b.loft([[-.7, -2.1, 0], [0, 0, 0], [.55, top, 0]], [.72, .62, .75], 5, color || LEATHER);
      K.tube([[-1.3, .5, -2.3], [-.2, .85, -2.3]], 5, BRASS);
      b.loft([[.5, -.1, 0], [1.9, -.1, 0], [2.1, top, 0]], .18, 3, IRON); b.spike([1, top - .2, 0], [1.3, .2, 0], .22, IRON);
    };
    // the other hand's post
    K.post = (x, top, color) => { b.loft([[x - .3, -.9, 0], [x, top, 0]], [.55, .65], 5, color || LEATHER); b.gem([x - .3, -1.1, 0], .6, BRASS); };
    // a corked glass tube of bright liquid, clipped down with metal
    K.vial = (a, c, r, liquid) => {
      const d = sub(c, a), P = t => add(a, mul(d, t));
      b.lit(() => { b.loft([P(.12), P(.5), P(.8)], [r, r * 1.08, r], 6, liquid); b.loft([P(.8), P(.9)], [r * .8, r * .8], 6, GLASS); b.gem(add(P(.55), [0, r * 1.05, 0]), r * .26, 0xffffff, [2.4, .7, .7]); });
      b.loft([P(0), P(.12)], r * 1.2, 6, BRASS); b.loft([P(.9), P(.98)], r * 1.12, 6, BRASS); b.loft([P(.97), P(1.12)], [r * .62, r * .78], 5, CORKC);
    };
    // a glowing charge in a metal cage
    K.core = (c, r, color) => {
      b.lit(() => b.move(M.core(c, .14), () => b.gem(c, r, color, [1.15, 1, 1])));
      for (const ax of [X, [0, 1, 1], [0, 1, -1]]) b.torus(c, ax, r * 1.12, r * .12, 7, 3, BRASS);
    };
    // heat fins along the top and shoulders; they pop open on firing
    K.fins = (x0, n, gap, y, z, len, h, color, edge, amt) => {
      for (const s of z ? [-1, 1] : [0]) for (let i = 0; i < n; i++) {
        const x = x0 + i * gap, p = [x, y, s * z];
        b.move(M.fin([x + len * .5, y, s * z], s ? [-s * .35, 0, -1] : Z, s ? .9 : .85), () => b.sheet([p, [x + len, y, s * z], [x + len * .35, y + h, s * (z + h * .45)], [x - len * .25, y + h * .8, s * (z + h * .35)]], q => q === 2 ? edge : color, .2));
      }
    };
    // a loaded pin or dart at the breech; it draws out and seats again on reload
    K.pin = (x, y, color, len) => b.move(M.slide([-(len || 2.2), .5, 0], 'reload'), () => {
      K.tube([[x - 2.2, .34, y], [x + 3.2, .34, y]], 5, STEEL); b.torus([x - 2.6, y, 0], Z, .7, .2, 8, 3, BRASS); b.lit(() => b.gem([x - .9, y, 0], .62, color, [1.5, 1, 1]));
    });
    K.teeth = (p0, p1, n, dir, len, r, color) => { for (let i = 0; i < n; i++) { const p = mixv(p0, p1, (i + .5) / n); b.spike(p, add(p, mul(dir, len * (i % 2 ? .7 : 1))), r, color || TOOTH); } };
    K.eye = (c, r, iris, side) => { b.gem(c, r, 0xf4efe0); b.lit(() => b.gem(add(c, [r * .1, r * .15, side * r * .75]), r * .62, iris, [1, 1, .7])); b.gem(add(c, [r * .15, r * .2, side * r * 1.18]), r * .24, 0x101014); };
    K.tail = (x, y, h, w, color, edge) => b.sheet([[x + 1, y + .5, 0], [x - w * .55, y + h * .55, 0], [x - w, y + h, 0], [x - w * .55, y + h * .12, 0], [x - w * .5, y, 0], [x - w * .6, y - h * .3, 0], [x - w, y - h * .8, 0], [x - w * .4, y - h * .5, 0], [x + 1, y - .5, 0]], q => q > 0 && q < 7 ? edge : color, .35, { c: [x, y, 0] });
    K.fin = (base0, base1, tip, color, t) => b.sheet([base0, base1, mixv(base1, tip, .6), tip], color, t || .25);
    K.shell = (c, R, turns, color, color2, ax) => {           // a snail spiral in the XY plane (or XZ when ax)
      const path = [], rad = [], n = Math.round(turns * 9);
      for (let i = 0; i <= n; i++) { const t = i / n, a = t * turns * TAU, q = R * (1 - t * .85); path.push([c[0] + Math.cos(a) * q, c[1] + (ax ? t * R * .5 : Math.sin(a) * q), c[2] + (ax ? Math.sin(a) * q : t * R * .35)]); rad.push(R * .42 * (1 - t * .75)); }
      b.loft(path, rad, 6, i => i % 3 ? color : color2);
    };
    K.leaf = (base, tip, w, color) => { const d = sub(tip, base), side = norm(cross(d, [.2, .3, 1])), up = norm(cross(side, d)); const m = add(base, mul(d, .45)); b.sheet([base, add(m, mul(side, w)), tip, add(m, mul(side, -w))], color, .16); b.loft([base, add(m, mul(up, .2))], [.14, .08], 3, 0x4a6a2a); };
    K.strap = (pts, w, color) => { for (let i = 0; i < pts.length - 1; i++) b.sheet([add(pts[i], [0, 0, -w]), add(pts[i + 1], [0, 0, -w]), add(pts[i + 1], [0, 0, w]), add(pts[i], [0, 0, w])], color || LEATHER, .14); };
    K.charm = (p, len, color) => b.move(M.sway(p, X, .25, 2.3, p[0]), () => { b.loft([p, add(p, [0, -len, 0])], .1, 3, CORD); b.gem(add(p, [0, -len - .5, 0]), .62, color, [1, 1.4, .8]); });
    K.crystal = (base, tip, r, color) => { const m = mixv(base, tip, .35); b.loft([base, m, tip], [r * .55, r, 0], 4, color); };
    K.tentacle = (pts, r, color, sucker) => { b.loft(pts, pts.map((_, i) => lerp(r, r * .14, i / (pts.length - 1))), 5, color); if (sucker) for (let i = 1; i < pts.length - 1; i++) b.gem(add(pts[i], [0, -r * (1 - i / pts.length) * .9, 0]), r * .36, sucker, [1, .6, 1]); };
    return K;
  }

  // ------------------------------------------------------------------------------------------------ the forty
  // make(b, K) draws the weapon and returns { muzzle: [x,y,z], support: [x,y,z], length }
  const MAKE = {};

  // ============ BLASTERS : held at the hip, huge; bore along y = 2.6 ============
  const hip = (b, K, liquid) => { K.grip(1.2); K.post(7.5, 1.2); K.strap([[-4.2, 3, 0], [-3.4, -.6, 0], [-.8, .3, 0]], .55); };
  const bore = (b, K, x, y, r, rim, col) => { K.tube([[x - 1.6, r, y], [x, r * 1.14, y]], 8, rim, { cap1: false }); K.tube([[x - 1.5, r * .84, y], [x - .1, r * .9, y]], 8, 0x1a1418, { cap0: false, cap1: false }); b.lit(() => b.move(M.core([x - 1.2, y, 0], .16), () => b.gem([x - 1.1, y, 0], r * .72, col, [.55, 1, 1]))); };

  MAKE.chalkcannon = (b, K) => {                               // Chalk Star: a fat chalk mortar with a five-armed star round its mouth
    const C = 0xeee7d6, D = 0xb3a58a;
    K.tube([[-5, 1.6, 2.6], [-3.4, 3.1, 2.6], [1, 2.6, 2.6], [4, 3.2, 2.6], [8, 2.7, 2.6], [11, 3.2, 2.6]], 7, (i, k) => (i + k) % 4 ? C : D);
    bore(b, K, 13, 2.6, 2.7, D, 0xfff0c0);
    for (let i = 0; i < 5; i++) {
      const a = i / 5 * TAU, u = [0, Math.cos(a), Math.sin(a)], q = (x, r) => [x, 2.6 + u[1] * r, u[2] * r];
      b.move(M.fin(q(10.6, 3), cross(u, X), -.55), () => {
        b.loft([q(10.4, 2.6), q(11.6, 5.8), q(13.2, 7.8), q(15, 8)], [1.7, 1.25, .8, 0], 5, C);
        for (let j = 0; j < 3; j++) b.gem(q(11 + j * 1.2, 6.2 + j * .8 - j * j * .1), .5 - j * .1, 0xc9a86a);
      });
    }
    for (let i = 0; i < 14; i++) { const a = b.rand() * PI - PI / 2, x = -2.5 + b.rand() * 11; b.gem([x, 2.6 + Math.cos(a) * 2.9, Math.sin(a) * 2.9], .55 + b.rand() * .3, i % 3 ? C : 0xd8b890); }
    K.band(0, 2.6, 3.15, LEATHER, .6); K.band(7.8, 2.6, 3.05, BRASS, .45);
    K.vial([-1.5, 6.3, 0], [5, 6.3, 0], .95, 0xffe9a8); K.pin(-5, 2.6, 0xfff6e0); hip(b, K);
    K.charm([5, -.3, 1.8], 1.6, C);
    return { muzzle: [13.6, 2.6, 0], support: [7.3, -.4, 0], length: 20 };
  };
  MAKE.rootblaster = (b, K) => {                               // Rootshoe: a horseshoe shield over the barrel, leglets, tail spike, roots
    const C = 0x6a8a4a, D = 0x3e5a2c, R = 0x7a5a34;
    K.tube([[-3, 2, 2.2], [2, 2.3, 2.2], [9, 1.9, 2.2]], 6, R);
    // the shield: a dome, broad and round in front
    const N = 8, rim = [], mid = [];
    for (let i = 0; i <= N; i++) { const a = -PI / 2 + PI * i / N; rim.push([5.5 + Math.cos(a) * 7.4, 2.4, Math.sin(a) * 6]); mid.push([4.8 + Math.cos(a) * 4.2, 5, Math.sin(a) * 3.4]); }
    const top = [3.4, 5.9, 0], under = [5, 2, 0];
    for (let i = 0; i < N; i++) { b.face(rim[i], rim[i + 1], mid[i + 1], i % 2 ? C : 0x7c9a54, under); b.face(rim[i], mid[i + 1], mid[i], i % 2 ? C : 0x7c9a54, under); b.face(mid[i], mid[i + 1], top, i % 2 ? 0x8aaa5e : C, under); b.face(rim[i + 1], rim[i], under, D, top); }
    b.loft(rim, .38, 4, D);
    for (const s of [-1, 1]) { b.face([5.5, 2.4, s * 6], mid[s < 0 ? 0 : N], top, C, under); b.face([5.5, 2.4, s * 6], [-1, 3, s * 2.6], top, D, under); b.face(mid[s < 0 ? 0 : N], [5.5, 2.4, s * 6], [-1, 3, s * 2.6], D, top);
      K.eye([6.5, 5.1, s * 3.1], .7, 0xc8ff80, s);
      for (let i = 0; i < 4; i++) b.move(M.sway([2 + i * 2.2, 2, s * 3.5], X, .22, 3, i * 1.4), () => b.loft([[2 + i * 2.2, 2.2, s * 3], [2.4 + i * 2.2, .8, s * 5.4], [3.4 + i * 2.2, -.8, s * 5]], [.42, .34, 0], 4, R)); }
    b.move(M.sway([-2, 3.5, 0], Y, .12, 1.6), () => b.loft([[-1, 3.8, 0], [-5, 4.6, 0], [-10, 6, 0]], [1, .5, 0], 4, D));
    for (let i = 0; i < 3; i++) b.loft([0, 1, 2, 3, 4, 5].map(j => { const a = j * 1.5 + i * TAU / 3; return [-2 + j * 2.6, 2.2 + Math.cos(a) * 2.5, Math.sin(a) * 2.5]; }), [.6, .5, .45, .4, .3, .1], 4, i ? R : 0x5a3e22);
    bore(b, K, 13.8, 2.2, 1.9, R, 0xc8ff80);
    for (let i = 0; i < 6; i++) { const s = i % 2 ? -1 : 1; K.leaf([12 - i * .5, 2.6 + (i % 3) * .6, s * 1.6], [14.5 - i, 4 + (i % 3), s * (4 + i % 3 * .5)], .9, i % 3 ? 0x86b83e : 0xb0d058); }
    for (const q of [[0, 6.3, 1.3], [1.5, 6.7, -1], [-1, 5.6, -1.6]]) b.lit(() => b.move(M.core(q, .2, 2 + q[0]), () => b.gem(q, .9, 0xd8ff8a, [.8, 1.3, .8])));
    K.pin(-3, 2.2, 0xc8ff80); hip(b, K);
    return { muzzle: [14.4, 2.2, 0], support: [7.3, -.4, 0], length: 24 };
  };
  MAKE.inkblaster = (b, K) => {                                // Inkveil: the jelly's bell is the ink bladder; a ribbed hose to a flared siphon
    const C = 0x4a3478, D = 0x2a1c48, P = 0x8a62c8;
    b.move(M.core([-1, 3.8, 0], .09, 2.2), () => {
      b.loft([[-5.8, 3.8, 0], [-5, 3.8, 0], [-2.6, 3.8, 0], [.6, 3.8, 0], [2.4, 3.8, 0]], [0, 2.8, 4.4, 4, 3.1], 9, (i, k) => k % 3 ? C : P);
      b.torus([-.9, 4.2, 0], [1, .5, 0], 3.9, .34, 9, 3, 0xf2eee4, 2.6, -1.3);
    });
    b.lit(() => { for (let i = 0; i < 6; i++) { const a = -1.4 + i * .56; b.gem([2.2, 3.8 + Math.cos(a) * 3.3, Math.sin(a) * 3.3], .5, 0xb080ff); } });
    for (let i = 0; i < 7; i++) { const a = PI * .35 + i / 6 * PI * 1.3, y = 3.8 + Math.cos(a) * 3, z = Math.sin(a) * 3.4;
      b.move(M.sway([2, y, z], Y, .14, 2, i), () => b.loft([[2.2, y, z], [-.5, y - 2.2, z * 1.25], [-3.5, y - 2.6, z * 1.1], [-6.5, y - 3.8, z * 1.35]], [.5, .42, .3, 0], 3, i % 2 ? P : D)); }
    const hose = [[2, 3.8, 0], [4, 3.3, 0], [6, 2.6, 0], [8, 2.3, 0], [10, 2.5, 0], [11.5, 2.6, 0]];
    b.loft(hose, [1.9, 1.5, 1.7, 1.5, 1.7, 1.5], 7, D); for (let i = 1; i < 6; i++) b.torus(hose[i], X, 1.8, .34, 8, 3, i % 2 ? C : STEEL);
    K.tube([[11.2, 1.6, 2.6], [13, 2, 2.6], [14.4, 3.4, 2.6]], 8, C, { cap1: false }); bore(b, K, 15, 2.6, 3.1, P, 0xb080ff);
    for (let i = 0; i < 4; i++) { const a = i * TAU / 4 + PI / 4; b.move(M.fin([13, 2.6 + Math.cos(a) * 2.2, Math.sin(a) * 2.2], cross([0, Math.cos(a), Math.sin(a)], X), -.8), () => b.spike([13.4, 2.6 + Math.cos(a) * 3, Math.sin(a) * 3], [17, 2.6 + Math.cos(a) * 3.8, Math.sin(a) * 3.8], .7, P)); }
    K.vial([3.5, 6, 1.5], [9.5, 4.6, 1.5], .9, 0x9a5cff); b.loft([[1.5, 6.6, .8], [3, 6.6, 1.5], [3.6, 6, 1.5]], .34, 4, STEEL);
    K.pin(-5.4, 3.8, 0xb080ff); hip(b, K);
    return { muzzle: [15.5, 2.6, 0], support: [7.3, -.4, 0], length: 23 };
  };
  MAKE.tombblaster = (b, K) => {                               // Tombshell: a great old shell swallowing the arm, garnet coral, salt-white paddle vents
    const C = 0x847c6c, D = 0x57503f, G = 0xa8243c, W = 0xf2eee2;
    const rows = [[-5, 2.4, 2], [-3, 4, 4.4], [0, 4.9, 5.8], [3.6, 4.9, 5.6], [7, 4, 4.4], [9.5, 2.8, 3.1]], ring = r => [0, 1, 2, 3, 4, 5, 6].map(k => { const a = -PI * .62 + PI * 1.24 * k / 6; return [r[0], 1.8 + Math.cos(a) * r[1], Math.sin(a) * r[2]]; });
    for (let i = 0; i < rows.length - 1; i++) { const A = ring(rows[i]), B = ring(rows[i + 1]); for (let k = 0; k < 6; k++) { const col = (i + k) % 2 ? C : 0x958c78; b.face(A[k], A[k + 1], B[k + 1], col, [rows[i][0], 1.5, 0]); b.face(A[k], B[k + 1], B[k], col, [rows[i][0], 1.5, 0]); } }
    for (let i = 1; i < rows.length - 1; i++) b.loft(ring(rows[i]), .26, 3, D);
    for (const k of [0, 6]) b.loft(rows.map(r => ring(r)[k]), .55, 4, D);
    K.tube([[-4, 2, 2.4], [5, 2.6, 2.4], [11, 2.2, 2.4]], 6, D); bore(b, K, 13.6, 2.4, 2.7, C, 0xa8ffe0);
    K.band(11.4, 2.4, 2.75, COPPER, .5);
    for (const q of [[-1, 6.6, 1.6, 2.2], [2.2, 6.7, -1.8, 2.8], [5.8, 5.6, 1.4, 1.9], [-3, 5.5, -1.6, 1.6]]) {
      const base = [q[0], q[1] - .6, q[2]];
      for (const s of [[0, 1, 0], [.6, .7, .5], [-.5, .7, -.4]]) { const e = add(base, mul(s, q[3])); b.loft([base, e], [.45, .28], 4, G); b.gem(e, .48, 0xe0526a); }
    }
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const x = -2 + i * 3.4, z = s * (5.2 - i * .3);
      b.move(M.fin([x, 1.8, z * .9], X, -s * .95), () => b.sheet([[x - 1.2, 1.9, z * .9], [x + 1.4, 1.9, z * .9], [x + .6, -.2, z * 1.3], [x - 1.4, -.9, z * 1.35], [x - 2.2, 0, z * 1.15]], W, .3)); }
    K.core([10.4, 5.4, 0], 1.3, 0xa8ffe0); K.pin(-5, 2.6, 0xa8ffe0); hip(b, K);
    return { muzzle: [14.2, 2.4, 0], support: [7.3, -.4, 0], length: 20 };
  };
  MAKE.kilnblaster = (b, K) => {                               // Kilnbell: a flaring furnace bell, grille windows, chimneys, coals
    const C = 0xc84a1a, D = 0x6a2410, H = 0xffc040;
    K.tube([[-5.4, 1.4, 2.8], [-4.2, 3.2, 2.8], [-1.5, 3.7, 2.8], [1.4, 2.4, 2.8], [3.4, 1.9, 2.8]], 8, (i, k) => k % 2 ? D : 0x7e2e14);
    K.tube([[3.2, 1.9, 2.8], [5.5, 2.5, 2.8], [9, 2.7, 2.8], [11.6, 3.5, 2.8], [13.4, 4.9, 2.8]], 9, (i, k) => (k % 3 || i === 3) ? C : 0xe0742a, { cap1: false });
    K.band(5.4, 2.8, 2.75, BRASS, .35); K.band(9, 2.8, 2.95, BRASS, .35); b.torus([13.4, 2.8, 0], X, 5, .55, 11, 4, BRASS);
    bore(b, K, 13.4, 2.8, 3.9, D, H);
    for (const s of [-1, 1]) { b.lit(() => { for (let i = 0; i < 3; i++) b.box([-3 + i * 1.3, 2.6, s * 3.55], .36, 1.3 - i * .2, .22, H); }); for (let i = 0; i < 4; i++) b.box([-3.65 + i * 1.3, 2.6, s * 3.7], .14, 1.6, .18, DARK); }
    for (const q of [[-3.4, 1.2], [-1.2, -1.3]]) { b.loft([[q[0], 5, q[1]], [q[0] - .5, 8, q[1] * 1.2]], [.95, .75], 6, D); b.torus([q[0] - .5, 8, q[1] * 1.2], [-.2, 1, 0], .8, .25, 7, 3, BRASS); b.lit(() => b.gem([q[0] - .5, 8.1, q[1] * 1.2], .5, H)); }
    K.fins(2.6, 4, 1.7, 5, 1.4, 1.5, 2.2, D, H);
    b.lit(() => { for (let i = 0; i < 6; i++) b.gem([-2 + i * .7, 6.2 - Math.abs(i - 2) * .12, (i % 2 ? .5 : -.5)], .45, i % 2 ? H : 0xff6a20); });
    K.vial([3.6, .9, 2.3], [9, .9, 2.5], .8, 0xff8a20); K.pin(-5.4, 2.8, H); hip(b, K);
    return { muzzle: [14, 2.8, 0], support: [7.3, -.4, 0], length: 20 };
  };
  MAKE.frostblaster = (b, K) => {                              // Frost King crab: spiked carapace, folded legs, two pincers round the bore, ice
    const C = 0x8ac8e8, D = 0x3a6a92, R = 0xc03a4a, I = 0xe8fbff;
    K.tube([[-4, 1.8, 2.4], [3, 2.4, 2.4], [11, 2, 2.4]], 6, D); bore(b, K, 13.4, 2.4, 2.4, C, 0xdff6ff);
    b.loft([[-5.6, 3.4, 0], [-4, 4.2, 0], [-.6, 4.8, 0], [3.4, 4.6, 0], [6.6, 3.8, 0]], [0, 2.5, 3.5, 3, 1.2], 7, (i, k) => (i + k) % 3 ? C : 0xb4e0f4, { sz: 1.45, sy: .8 });
    for (const q of [[-3.6, 6.2, 2.6], [-1, 7, 3], [2, 6.9, 2.9], [4.6, 6, 2], [-2, 7.4, 0], [1.4, 7.5, 0]]) for (const s of q[2] ? [-1, 1] : [1]) b.spike([q[0], q[1] - .5, s * q[2]], [q[0] - .8, q[1] + 1.7, s * q[2] * 1.3], .55, R, 4);
    for (const s of [-1, 1]) {
      K.eye([6.9, 4.8, s * 1.5], .65, 0x1a2a4a, s);
      for (let i = 0; i < 3; i++) { const x = -3 + i * 2.9; b.loft([[x, 3.2, s * 4], [x - .6, 5.2, s * 6.8], [x - 3, 1.4, s * 6.4], [x - 4.2, -.8, s * 5.8]], [.75, .6, .4, 0], 4, i % 2 ? C : D); b.gem([x - .6, 5.2, s * 6.8], .7, R); }
      b.loft([[4.5, 2.4, s * 3], [7.6, 2.2, s * 5.2], [10.8, 2.6, s * 4.4]], [1, .85, 1.1], 5, D);
      b.loft([[10.4, 2.6, s * 4.4], [12.6, 2.8, s * 5.2], [15, 2.6, s * 4], [17, 2.5, s * 2.2]], [1.5, 1.6, .85, 0], 6, C);
      b.move(M.fin([11.4, 2.6, s * 3.6], Y, s * .5), () => b.loft([[11.4, 2.8, s * 3.6], [13.6, 3, s * 2.3], [15.8, 2.8, s * 1.7]], [.85, .6, 0], 5, R));
      K.crystal([8, 3.8, s * 2], [10.5, 7, s * 3], .85, I); K.crystal([9, 3.8, s * 1.2], [12.6, 6, s * 1.4], .6, C);
    }
    K.core([8.4, 5, 0], 1.4, 0xdff6ff); K.pin(-5.4, 2.6, 0xdff6ff); hip(b, K);
    return { muzzle: [14, 2.4, 0], support: [7.3, -.4, 0], length: 23 };
  };
  MAKE.obsidianblaster = (b, K) => {                           // Obsidian Maw: a black shark's head with molten seams, gaping on the shot
    const C = 0x2a2a36, D = 0x15151c, H = 0xff5a2a;
    K.tube([[-6, .8, 2.8], [-3, 2, 2.8], [0, 3.2, 2.8]], 6, D); K.tail(-6, 2.8, 4.4, 3.6, D, C);
    b.loft([[-.4, 3.2, 0], [2, 3.8, 0], [5.6, 3.9, 0], [8, 4.1, 0]], [3, 3.9, 3.7, 3.2], 7, (i, k) => k % 2 ? C : 0x3a3a4a, { sz: 1.05 });
    const jaw = (s) => { const y = 3 + s * 1.2; return [[7.4, y + s * 1.4, 0], [11, y + s * 1.6, 0], [14, y + s * 1.2, 0], [16.4, y + s * .4, 0]]; };
    for (const s of [1, -1]) b.move(M.jaw([7.4, 3, 0], Z, s * (s > 0 ? .28 : .42), .02), () => {
      const off = [0, s * .9, 0], P = jaw(s).map(p => add(p, off));
      b.loft(P, [s > 0 ? 2.5 : 1.9, s > 0 ? 2.1 : 1.6, 1.4, 0], 6, s > 0 ? C : D, { sz: 1.3, sy: .7 });
      for (const z of [-1, 1]) { K.teeth([8, 3 + s * 1.7, z * 2.6], [14.6, 3 + s * 1.5, z * 1], 6, [0, -s, 0], 1.6, .45); if (s > 0) K.eye([9.2, 6.4, z * 2.2], .75, H, z); }
      K.teeth([15, 3 + s * 1.5, -1], [15, 3 + s * 1.5, 1], 3, [0, -s, 0], 1.3, .4);
    });
    b.lit(() => { b.move(M.core([9, 3, 0], .2), () => b.gem([9, 3, 0], 1.9, H, [1.2, .9, 1]));
      for (const z of [-1, 1]) for (let i = 0; i < 4; i++) { const x = 1 + i * 1.5; b.sheet([[x, 5.6 - i * .1, z * 3.3], [x + .5, 3.6, z * 4.05], [x - .2, 1.8, z * 3.6], [x + .1, 3.7, z * 3.9]], H, .25); } });
    K.fin([0, 6.2, 0], [5.6, 7.2, 0], [-1.6, 11.6, 0], C, .5);
    for (const z of [-1, 1]) b.move(M.fin([4, 2, z * 3.6], X, z * .7), () => K.fin([2, 2.2, z * 3.5], [6.5, 2, z * 3.7], [-1.5, .2, z * 7.6], D, .4));
    K.fins(-3.4, 3, 1.3, 4.8, .9, 1.1, 2, D, H);
    K.band(.2, 3.1, 3.4, COPPER, .45); K.pin(-6.4, 3, H); hip(b, K);
    return { muzzle: [16, 3, 0], support: [7.3, -.4, 0], length: 24 };
  };
  MAKE.leviathancannon = (b, K) => {                           // the Velvetmaw's heart in a cage of its ribs, its wide head for a muzzle
    const C = 0x6a2048, D = 0x3a0e2a, H = 0xff4a7a;
    K.tube([[-6, 1.5, 3], [-4, 2.8, 3], [-2, 2.2, 3]], 7, D);
    K.tube([[-2, 1.1, 3], [8, 1.1, 3]], 6, D);
    b.lit(() => b.move(M.core([2.8, 3.4, 0], .17, 5.2), () => { b.gem([2.8, 3.2, 0], 3.3, H, [1.25, 1.05, 1]); for (const s of [-1, 1]) b.gem([1.8 + s * .6, 5.2, s * 1.4], 1.7, 0xd8285a); b.loft([[4, 5, 0], [6, 6, 0], [7.6, 4.6, 0]], [.8, .6, .4], 4, 0xb01848); }));
    for (let i = 0; i < 4; i++) { const x = -1.2 + i * 2.7; for (const s of [-1, 1]) b.loft([[x, 7.6, 0], [x + .2, 6.6, s * 3], [x + .5, 3.2, s * 4.6], [x + .3, .4, s * 3], [x, -.4, 0]], [.62, .55, .48, .42, .3], 4, BONE); b.gem([x, 7.7, 0], .9, OLD); }
    b.loft([[-2, 7.6, 0], [9, 7.4, 0]], .5, 4, OLD);
    K.tube([[8, 2.6, 3], [10, 4, 3], [12, 3.6, 3]], 8, (i, k) => k % 2 ? C : D);
    bore(b, K, 14.2, 3, 2.8, C, H);
    for (let i = 0; i < 4; i++) { const a = i * TAU / 4 + PI / 4, u = [0, Math.cos(a), Math.sin(a)], q = (x, r) => [x, 3 + u[1] * r, u[2] * r];
      b.move(M.fin(q(11, 3.4), cross(u, X), -.6), () => { b.loft([q(10.6, 3.2), q(13.6, 4.8), q(16, 4.2), q(17.8, 2.4)], [1.7, 1.5, .8, 0], 5, C, {}); b.spike(q(13.4, 3.4), q(14.8, 1.8), .5, TOOTH); b.spike(q(15.4, 3.2), q(16.8, 1.7), .4, TOOTH); b.spike(q(12.6, 5.6), q(11.6, 8), .55, BONE); }); }
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const x = -2 + i * 3.2; b.move(M.fin([x + 1, 3.6, s * 4.4], X, s * .7), () => b.sheet([[x, 4, s * 4.3], [x + 2.4, 3.6, s * 4.6], [x + .6, 3, s * 7.6], [x - 1, 3.8, s * 7], [x - 1.4, 4.6, s * 5.6]], q => q < 2 ? C : 0xa03a78, .2)); }
    K.vial([-5.6, 6.4, 0], [-1.8, 7, 0], .95, H); K.band(-2.2, 3, 2.7, BRASS, .5); K.band(8.4, 3, 3.2, BRASS, .6); K.pin(-6, 3, H); hip(b, K);
    return { muzzle: [15, 3, 0], support: [7.3, -.4, 0], length: 24 };
  };

  // ============ LAUNCHERS : over the shoulder; tube along y = 4.2 from x = -9 to 12 ============
  const LY = 4.2;
  const shoulder = (b, K, col) => { K.grip(LY - 1.4); K.post(5.6, LY - 1.4); b.box([-4.6, LY - 2.5, 0], 1.6, .55, 1.3, LEATHER); b.box([-4.6, LY - 1.8, 0], .5, .4, .5, BRASS);
    b.loft([[2, LY + 2, -1.6], [2, LY + 4.2, -1.8]], .22, 3, IRON); b.torus([2, LY + 4.6, -1.8], X, .55, .14, 7, 3, BRASS); };
  const mouth = (b, K, x, r, rim, col) => bore(b, K, x, LY, r, rim, col);

  MAKE.reedpop = (b, K) => {                                   // Reed Fry: a bundle of reeds lashed with cord, cattails, a cork in the mouth
    const C = 0x9ab86a, D = 0x6a8a3a;
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU, y = LY + Math.cos(a) * 1.55, z = Math.sin(a) * 1.55, x0 = -8 + (i % 3) * .7, x1 = 10 + (i % 2) * 1.2;
      K.tube([[x0, .9, y, z], [x1, .9, y, z]], 5, i % 2 ? C : 0xb6cc7a, { end1: 0x3a4a20 }); b.torus([(i % 2 ? -3.5 : 4) + i * .3, y, z], X, .92, .14, 6, 3, D); }
    K.wrap(-5.6, -4.6, LY, 2.5, 2); K.wrap(-.5, .5, LY, 2.5, 2); K.wrap(7.6, 8.6, LY, 2.5, 2);
    for (const q of [[1.6, 2.4], [-1.9, 2.0]]) { b.loft([[4, LY + 1.6, q[0] * .7], [11.5, LY + q[1] + .6, q[0] * 1.5]], .18, 3, D); K.tube([[11, .75, LY + q[1] + .5, q[0] * 1.45], [14, .75, LY + q[1] + 1, q[0] * 1.75]], 6, 0x7a4a24); b.spike([14, LY + q[1] + 1, q[0] * 1.75], [15.4, LY + q[1] + 1.2, q[0] * 1.9], .2, D); }
    b.move(M.slide([3.4, 0, 0], 'kick'), () => { K.tube([[10, 1.1, LY], [12, 1.45, LY]], 7, CORKC); b.lit(() => b.gem([12.3, LY, 0], .8, 0xe8ffb0, [.6, 1, 1])); });
    for (let i = 0; i < 4; i++) { const s = i % 2 ? -1 : 1; K.leaf([-4 + i * 2.4, LY + 1.4, s * 1.8], [-6.5 + i * 2.8, LY + 3.4, s * 4.4], .9, i % 2 ? 0x86b04a : C); }
    for (const s of [-1, 1]) { b.sheet([[2, LY - .2, s * 2.6], [3.6, LY + .7, s * 2.8], [5.4, LY, s * 2.7], [6.6, LY + .8, s * 2.6], [6.6, LY - .9, s * 2.6], [5.4, LY - .3, s * 2.7], [3.6, LY - .9, s * 2.8]], 0xd8b058, .3); b.gem([2.9, LY + .1, s * 3.1], .3, DARK); }
    K.vial([-7.4, LY + 2.9, 0], [-2.4, LY + 2.9, 0], .8, 0xd8ff6a); K.charm([7.5, LY - 2.4, 1.2], 1.6, 0xd8b058); shoulder(b, K);
    return { muzzle: [13, LY, 0], support: [5.3, -.4, 0], length: 23 };
  };
  MAKE.shellsling = (b, K) => {                                // Crown Clam: two ridged scalloped valves open round a pearl
    const C = 0xe6b8a0, D = 0x7a4a78, W = 0xfff0e4;
    K.tube([[-8.5, 1.3, LY], [-6, 1.8, LY], [5, 1.8, LY]], 7, D); K.band(-6, LY, 2.05, BRASS); K.band(-1, LY, 2.05, BRASS); K.wrap(1.6, 3.4, LY, 2, 4);
    for (const s of [1, -1]) b.move(M.jaw([5.2, LY, 0], Z, s * .42, .03), () => {
      const n = 8, rim = [], mid = [];
      for (let i = 0; i <= n; i++) { const a = -1.35 + 2.7 * i / n, rr = i % 2 ? .84 : 1; rim.push([5.4 + Math.cos(a) * 8.4 * rr, LY + s * (1.4 + (i % 2 ? .2 : 1)), Math.sin(a) * 6 * rr]); mid.push([5.4 + Math.cos(a) * 4.4, LY + s * (3.4 + (i % 2 ? 0 : .8)), Math.sin(a) * 3.3]); }
      const hinge = [4.6, LY + s * 1.2, 0], inner = [8.5, LY + s * 1.2, 0];
      for (let i = 0; i < n; i++) { const col = i % 2 ? C : 0xd8a090; b.face(rim[i], rim[i + 1], mid[i + 1], col, inner); b.face(rim[i], mid[i + 1], mid[i], col, inner); b.face(mid[i], mid[i + 1], hinge, W, inner); b.face(rim[i], rim[i + 1], inner, D, [8.5, LY + s * 8, 0]); }
      b.face(hinge, mid[0], rim[0], C, inner); b.face(hinge, rim[n], mid[n], C, inner);
      b.loft(rim, .42, 3, D); b.loft(mid, .3, 3, D); for (let i = 2; i <= 6; i += 2) b.loft([hinge, add(mid[i], [0, s * .25, 0]), add(rim[i], [0, s * .2, 0])], [.2, .42, .3], 3, W);
      for (let i = 2; i <= 6; i += 2) b.spike(mid[i], add(mid[i], [-.6, s * 1.7, mid[i][2] * .15]), .55, 0xf0c050, 4);
    });
    b.lit(() => b.move(M.core([9, LY, 0], .14), () => b.gem([9, LY, 0], 1.75, 0xffeee4)));
    b.loft([[5, LY - .4, 0], [7, LY - .9, 0], [8.6, LY - 1.4, 0]], [1.4, 1.1, .7], 5, 0x3a3a80);
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) b.move(M.sway([1 + i, LY - 1.4, s * 1.4], Z, .2, 2.4, i), () => b.loft([[1 + i * 1.3, LY - 1, s * 1.4], [i * 1.3 - .4, LY - 3, s * 2.6], [i * 1.3 - 2, LY - 3.6, s * 2.8]], [.45, .3, 0], 3, 0x3a3a80));
    K.pin(-8.6, LY, 0xffe0d0); shoulder(b, K);
    return { muzzle: [13.4, LY, 0], support: [5.3, -.4, 0], length: 23 };
  };
  MAKE.thumperpipe = (b, K) => {                               // Thumper shrimp: armoured green segments, two red clubs that punch, tail-fan exhaust
    const C = 0x2fb070, D = 0x16603a, Yl = 0xf0d040, R = 0xe86a5a;
    K.tube([[-7, 1.4, LY], [11, 1.4, LY]], 7, 0x233a30); mouth(b, K, 12.6, 1.6, Yl, 0xff9a80);
    for (let i = 0; i < 5; i++) { const x = -6.4 + i * 3.1; K.tube([[x, 2.5 - (4 - i) * .09, LY + .3], [x + 2.2, 2.35, LY + .15], [x + 3.5, 1.7, LY]], 7, (j, k) => j ? Yl : i % 2 ? C : 0x3cc884, { cap0: false, cap1: false }); b.spike([x + 1, LY + 2.6, 0], [x - .4, LY + 3.9, 0], .5, D, 4); }
    for (let i = -2; i <= 2; i++) b.move(M.fin([-7.4, LY, i * .5], Y, -i * .2), () => b.sheet([[-7, LY + .4, i * .7], [-11.4, LY + 1.4 - Math.abs(i) * .5, i * 2.6 - .9], [-12, LY + 1 - Math.abs(i) * .5, i * 2.9], [-11.4, LY + 1.4 - Math.abs(i) * .5, i * 2.6 + .9]], q => q === 2 ? R : i % 2 ? Yl : C, .2));
    for (const s of [-1, 1]) {
      b.loft([[4, LY - .6, s * 2], [6.2, LY - 1.6, s * 4.2], [10, LY - 1, s * 3.6]], [.75, .65, .55], 5, D);
      b.move(M.slide([3.6, .5, -s * .8], 'kick'), () => { b.loft([[9, LY - 1, s * 3.6], [11, LY - .4, s * 3.5], [13.4, LY - .2, s * 3.3], [15.2, LY - .2, s * 3]], [.8, 1.75, 1.7, .5], 6, R); b.gem([14, LY + 1.1, s * 3.2], .75, 0xfff0e0); b.spike([10.6, LY + .8, s * 3.6], [8.6, LY + 2.4, s * 4.2], .4, Yl); });
      b.loft([[9.6, LY + 1.6, s * 1.2], [11, LY + 4, s * 2.2]], [.4, .35], 4, D); K.eye([11.2, LY + 4.4, s * 2.4], .95, 0xe03a5a, s);
      b.move(M.sway([11, LY + 2, s], Y, .15, 2.7, s), () => b.loft([[11, LY + 2, s], [7, LY + 5.6, s * 3.4], [2, LY + 6, s * 4.6]], [.18, .15, .08], 3, R));
      for (let i = 0; i < 4; i++) b.move(M.sway([-4 + i * 2, LY - 1.5, s * 1.5], Z, .25, 4, i), () => b.loft([[-4 + i * 2, LY - 1.4, s * 1.7], [-4.6 + i * 2, LY - 3.4, s * 2.4]], [.34, 0], 3, Yl));
    }
    b.lit(() => { for (let i = 0; i < 4; i++) b.gem([-4.3 + i * 3.1, LY + .4, 2.5], .42, 0xff9a80); for (let i = 0; i < 4; i++) b.gem([-4.3 + i * 3.1, LY + .4, -2.5], .42, 0xff9a80); });
    K.pin(-7.4, LY, 0xff9a80); shoulder(b, K);
    return { muzzle: [13.2, LY, 0], support: [5.3, -.4, 0], length: 27 };
  };
  MAKE.urchinlauncher = (b, K) => {                            // Drifturchin: a spiny drum magazine that turns a notch each shot
    const C = 0x5a3a6a, D = 0x34203e, T2 = 0xd8b078, H = 0xe070ff;
    K.tube([[-8.6, 1.9, LY], [-7, 1.4, LY], [9, 1.4, LY], [10.4, 2, LY]], 8, D); mouth(b, K, 12, 2.2, C, H);
    for (const x of [-7, 6.5, 9.4]) K.band(x, LY, 1.75, COPPER);
    b.move(M.spin([0, LY + 3.4, 0], Y, TAU / 6), () => {
      b.loft([[0, LY + 1.4, 0], [0, LY + 2.4, 0], [0, LY + 3.8, 0], [0, LY + 5, 0], [0, LY + 5.6, 0]], [1.6, 3.2, 3.5, 2.4, .6], 10, (i, k) => k % 2 ? C : T2);
      for (let r = 0; r < 2; r++) for (let i = 0; i < 10; i++) { const a = i / 10 * TAU + r * .3, ca = Math.cos(a), sa = Math.sin(a), y = LY + 2.8 + r * 1.9, q = r ? 2.6 : 3.2; b.spike([ca * q, y, sa * q], [ca * (q + 3.4 - r), y + .5 + r * 2, sa * (q + 3.4 - r)], .34, i % 2 ? D : 0xe8d0a0); }
      for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; b.lit(() => b.gem([Math.cos(a) * 1.5, LY + 5.5, Math.sin(a) * 1.5], .55, H)); }
    });
    for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; b.move(M.fin([11, LY + Math.cos(a) * 2, Math.sin(a) * 2], cross([0, Math.cos(a), Math.sin(a)], X), -.7), () => b.spike([10.6, LY + Math.cos(a) * 2.2, Math.sin(a) * 2.2], [15.4, LY + Math.cos(a) * 3.6, Math.sin(a) * 3.6], .45, i % 2 ? T2 : C)); }
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) b.move(M.sway([-5 + i * 1.6, LY - 1, s * 1.4], X, .2, 3, i), () => b.sheet([[-5 + i * 1.6, LY - .6, s * 1.4], [-3.9 + i * 1.6, LY - .7, s * 1.4], [-5.2 + i * 1.6, LY - 1.8, s * 3.4]], T2, .14));
    K.vial([-7.6, LY + 2.3, 0], [-3.8, LY + 2.3, 0], .75, H); K.pin(-8.8, LY, H); shoulder(b, K);
    return { muzzle: [12.6, LY, 0], support: [5.3, -.4, 0], length: 24 };
  };
  MAKE.moonlauncher = (b, K) => {                              // Moonmason: weathered stone plates with lit seams and a crescent at the mouth
    const C = 0x6a78a8, D = 0x3c4468, W = 0xdfe6f6, H = 0xcfe0ff;
    for (let i = 0; i < 5; i++) { const x = -8.6 + i * 4, r = 2.1 + (i % 2) * .35 + i * .08; K.tube([[x, r * .82, LY], [x + .7, r, LY], [x + 3.4, r * 1.06, LY], [x + 3.8, r * .8, LY]], 6, (j, k) => (k + i) % 3 ? C : 0x8290bc, { phase: i * .35 });
      b.torus([x + 2, LY + r * .7, (i % 2 ? 1 : -1) * r * .7], [0, 1, i % 2 ? 1 : -1], 1, .2, 6, 3, W, 3.4, .6); b.lit(() => K.tube([[x + 3.75, r * .9, LY], [x + 4.15, r * .9, LY]], 6, H)); }
    mouth(b, K, 12.4, 2.6, D, H);
    const moon = [], mr = []; for (let i = 0; i <= 10; i++) { const a = -2.35 + 4.7 * i / 10; moon.push([11.4 + Math.abs(a) * 1.5, LY + Math.cos(a) * 5.4, Math.sin(a) * 5.4]); mr.push(1.25 * Math.cos(a * .66)); }
    b.move(M.fin([11.4, LY, 0], X, .5), () => { b.loft(moon, mr, 4, W); b.lit(() => { b.gem([moon[0][0] + .5, moon[0][1], moon[0][2]], .7, H, [1.6, 1, 1]); b.gem([moon[10][0] + .5, moon[10][1], moon[10][2]], .7, H, [1.6, 1, 1]); }); });
    for (let i = 0; i < 4; i++) { const x = -6 + i * 3.4, s = i % 2 ? -1 : 1; K.crystal([x, LY + 1.8, s * 1.2], [x - 1.6, LY + 4.6 + (i % 3) * .5, s * 2.4], .8, H); }
    for (const s of [-1, 1]) b.move(M.fin([2, LY, s * 2.4], X, s * .6), () => b.sheet([[-1, LY + .2, s * 2.3], [4.5, LY + .2, s * 2.5], [2.5, LY - .6, s * 5], [-2.4, LY - 1, s * 5.4]], q => q === 2 ? W : D, .4));
    K.core([-6.6, LY + 3.2, 0], 1.2, H); K.pin(-8.8, LY, H); shoulder(b, K);
    return { muzzle: [13, LY, 0], support: [5.3, -.4, 0], length: 24 };
  };
  MAKE.gulperlauncher = (b, K) => {                            // Gulper: a vast baggy mouth for a muzzle, the whip tail and red lamp over the back
    const C = 0x34304e, D = 0x14101e, R = 0xff5a7a, H = 0x9a6aff;
    K.tube([[-8, .8, LY], [-4, 1.3, LY], [1, 1.7, LY], [5, 2.2, LY], [7.5, 2.6, LY]], 7, C);
    for (const s of [1, -1]) b.move(M.jaw([6.5, LY, 0], Z, s * (s > 0 ? .25 : .45), .05), () => {
      const n = 6, lip = [], bag = [];
      for (let i = 0; i <= n; i++) { const a = -PI / 2 + PI * i / n; lip.push([13 + Math.cos(a) * 1.8, LY + s * (1.3 + Math.cos(a) * 1.4), Math.sin(a) * 4.6]); bag.push([9.6, LY + s * (s > 0 ? 3 : 4.4) * (.45 + .55 * Math.cos(a)), Math.sin(a) * 4.2]); }
      const throat = [6, LY, 0], inside = [10.5, LY, 0];
      for (let i = 0; i < n; i++) { const col = i % 2 ? C : 0x44406a; b.face(lip[i], lip[i + 1], bag[i + 1], col, inside); b.face(lip[i], bag[i + 1], bag[i], col, inside); b.face(bag[i], bag[i + 1], throat, col, inside); b.face(lip[i], lip[i + 1], throat, 0x6a1a3a, [10, LY + s * 6, 0]); }
      for (const i of [0, n]) b.face(throat, bag[i], lip[i], C, inside);
      b.loft(lip, .42, 4, 0x8a7ab0);
      for (let i = 1; i < n; i++) b.spike(lip[i], add(lip[i], [.3, -s * 1.3, 0]), .32, TOOTH);
      if (s > 0) for (const z of [-1, 1]) K.eye([10.4, LY + 3.4, z * 1.9], .55, R, z);
    });
    b.lit(() => b.move(M.core([9, LY, 0], .25), () => b.gem([9, LY, 0], 1.6, H)));
    b.move(M.sway([-7.5, LY, 0], Z, .06, 1.5), () => {
      b.loft([[-7.6, LY, 0], [-11, LY + 1.6, 0], [-10.4, LY + 5, 0], [-6, LY + 6.6, 0], [-1, LY + 6, 0], [1.6, LY + 7, 0]], [.85, .65, .52, .42, .34, .25], 5, C);
      b.lit(() => b.move(M.core([2.4, LY + 7.2, 0], .3, 4), () => b.gem([2.4, LY + 7.2, 0], 1.25, R)));
    });
    for (const s of [-1, 1]) K.fin([-3, LY + .4, s * 1.4], [1.4, LY, s * 1.8], [-5.6, LY + 1.4, s * 4.4], D);
    K.wrap(-5.5, -3.6, LY, 1.5, 4); K.band(1.4, LY, 1.9, STEEL, .5); K.vial([-1.5, LY + 2.5, 0], [3.8, LY + 3, 0], .8, H); K.pin(-8.6, LY, H); shoulder(b, K);
    return { muzzle: [14.4, LY, 0], support: [5.3, -.4, 0], length: 26 };
  };
  MAKE.whalelauncher = (b, K) => {                             // Snow Whale: a white whale's own shape, grooved throat, flukes behind, a bomb in its mouth
    const C = 0xf0f4f4, D = 0x9aaab8, B = 0x2a3a4a, H = 0xc0e8ff;
    K.tube([[-9, .7, LY], [-5.5, 1.3, LY], [-1, 2.6, LY], [4, 3.4, LY + .4], [9.5, 3.6, LY + .8], [12, 2.9, LY + .9], [12.8, 1.6, LY + .9]], 9, (i, k) => k === 3 || k === 4 || k === 5 ? D : C);
    for (const s of [-1, 1]) {
      b.loft([[5, LY - .6, s * 3.2], [9, LY - .2, s * 3.45], [12.4, LY + .4, s * 2.1]], .24, 3, B);
      K.eye([7.2, LY + .5, s * 3.3], .55, 0x2a4a6a, s);
      for (let i = 0; i < 3; i++) b.loft([[1.5, LY - 2.2 - i * .1, s * (.6 + i * .9)], [7, LY - 3 + i * .25, s * (.7 + i * 1)], [11, LY - 2 + i * .25, s * (.6 + i * .75)]], .2, 3, 0x7a8a9a);
      b.move(M.sway([3, LY - 1.4, s * 3], X, .18 * s, 1.7), () => b.sheet([[2, LY - 1, s * 3], [5.4, LY - 1.4, s * 3.2], [1.4, LY - 2.6, s * 6.6], [-.4, LY - 2.6, s * 6.4]], q => q > 1 ? D : C, .35));
      b.move(M.sway([-9, LY, 0], Z, .1, 1.7), () => b.sheet([[-8.4, LY, 0], [-10.6, LY + .2, s * 1.8], [-13.4, LY + 1.2, s * 5], [-12.4, LY + .8, s * 2], [-11.4, LY + .4, 0]], q => q === 1 || q === 2 ? D : C, .35));
    }
    mouth(b, K, 14.2, 1.7, B, H);
    b.move(M.slide([2.6, 0, 0], 'kick'), () => { K.tube([[13.6, 1.1, LY], [15.4, 1.2, LY], [17, 0, LY]], 6, IRON); b.lit(() => K.band(14.8, LY, 1.3, H, .2)); });
    for (let i = 0; i < 2; i++) b.torus([4 + i * 1.4, LY + 3.9 + i * .1, 0], Y, .7 - i * .2, .24, 7, 3, B);
    b.lit(() => b.move(M.slide([0, 2.4, 0], 'open'), () => { b.gem([4.6, LY + 3.4, 0], .7, H, [1, .8, 1]); }));
    for (let i = 0; i < 9; i++) b.gem([-3 + b.rand() * 11, LY + 2.6 + b.rand() * .8, b.rand() * 3 - 1.5], .45, i % 2 ? D : 0xc8d4da);
    K.band(-4.4, LY, 1.85, BRASS, .5); K.core([-1.4, LY + 3.8, 0], 1.1, H); K.pin(-9, LY + 1.2, H); shoulder(b, K);
    return { muzzle: [15.2, LY, 0], support: [5.3, -.4, 0], length: 28 };
  };
  MAKE.ribbonlauncher = (b, K) => {                            // Ribbon King: the silver oarfish coiled round a teal pipe, red crest, its head at the mouth
    const C = 0xc8d0d8, D = 0x1a6a6a, R = 0xe03a3a, H = 0x50ffc0;
    K.tube([[-8, 1.4, LY], [10, 1.4, LY]], 8, D); mouth(b, K, 11.8, 1.8, BRASS, H); for (const x of [-7.8, -3, 3]) K.band(x, LY, 1.65, BRASS, .3);
    const coil = [], rad = []; for (let i = 0; i <= 28; i++) { const t = i / 28, a = PI + t * TAU * 2.75, x = -11 + t * 21; coil.push([x, LY + Math.cos(a) * 2.5, Math.sin(a) * 2.5]); rad.push(.25 + Math.sin(Math.min(1, t * .9) * PI * .75) * 1.15); }
    b.loft(coil, rad, 4, (i, k) => k === 1 ? D : i % 3 ? C : 0xf6f8fa);
    for (let i = 3; i < 27; i += 3) { const p = coil[i], out = norm([0, p[1] - LY, p[2]]); b.move(M.sway(p, X, .12, 2.6, i * .4), () => b.sheet([add(p, mul(out, .7)), add(coil[i + 1], mul(out, .7)), add(p, add(mul(out, 3), [-1.2, 0, 0]))], R, .12)); }
    for (const s of [1, -1]) b.move(M.jaw([11, LY, 0], Z, s * .4, .06), () => {
      b.loft([[9.6, LY + s * 2.6, 0], [12.6, LY + s * 2.9, 0], [15.6, LY + s * 2.2, 0], [17.4, LY + s * 1.3, 0]], [1.7, 1.5, .9, .2], 6, s > 0 ? C : 0x98a8b4, { sz: 1.15, sy: .8 });
      K.teeth([12.4, LY + s * 2, -1], [16.4, LY + s * 1.5, -.5], 3, [0, -s, 0], 1, .3); K.teeth([12.4, LY + s * 2, 1], [16.4, LY + s * 1.5, .5], 3, [0, -s, 0], 1, .3);
      if (s > 0) for (const z of [-1, 1]) K.eye([11.8, LY + 3.8, z * 1.3], .75, H, z);
    });
    for (let i = 0; i < 4; i++) b.move(M.fin([11 - i * .7, LY + 3.4, 0], Z, .1 * i + .15), () => { b.loft([[11 - i * .7, LY + 3.6, 0], [8.4 - i * 2.2, LY + 8.6 - i * 1.1, 0]], [.28, .1], 3, R); b.gem([8.4 - i * 2.2, LY + 8.6 - i * 1.1, 0], .55, R, [1.4, .9, .5]); });
    for (const s of [-1, 1]) b.move(M.sway([12, LY - 1, s], Y, .2, 2, s), () => b.loft([[12, LY - 1.6, s * 1.4], [8, LY - 2.6, s * 4], [3, LY - 2, s * 5]], [.25, .18, .1], 3, R));
    b.lit(() => { for (let i = 2; i < 27; i += 4) b.gem(add(coil[i], [0, rad[i] * .9, 0]), .38, H); });
    K.core([-6, LY + 3.6, 0], 1.1, H); K.pin(-8.4, LY, H); shoulder(b, K);
    return { muzzle: [13, LY, 0], support: [5.3, -.4, 0], length: 29 };
  };

  // ============ RIFLES : long organic guns; bore along y = 1.8 ============
  const RY = 1.8;
  const rifle = (b, K, col) => { K.grip(.9, col); K.post(7.4, .9, col); };
  const barrel = (b, K, x0, x1, r0, r1, color, col) => { K.tube([[x0, r0, RY], [x1, r1, RY]], 6, color); b.torus([x1, RY, 0], X, r1 + .15, .22, 7, 3, BRASS); b.lit(() => b.gem([x1 + .1, RY, 0], r1 * .8, col, [.6, 1, 1])); };

  MAKE.silverneedle = (b, K) => {                              // Silversprig: a silver fish for a body, a long needle, its bent sprig as the sight
    const C = 0xc8d4dc, D = 0x6a8aa0, G = 0x7ab04a;
    b.loft([[-5.4, RY - .5, 0], [-3, RY - .1, 0], [0, RY, 0], [3.6, RY + .1, 0], [6.6, RY, 0], [8.6, RY, 0]], [.55, 1.1, 1.9, 2, 1.4, .7], 8, (i, k) => k === 0 || k === 7 ? D : (i + k) % 2 ? C : 0xe8f0f4, { sz: .7 });
    K.tail(-5.4, RY - .5, 3.2, 4.2, C, D);
    for (const s of [-1, 1]) { K.eye([6.4, RY + .5, s * .9], .55, 0x3a6a9a, s); K.fin([3, RY - .6, s * 1.3], [4.8, RY - .6, s * 1.3], [.6, RY - 2.6, s * 3], D, .15); }
    barrel(b, K, 8, 18.6, .55, .3, STEEL, 0xf4faff);
    b.loft([[8.4, RY - .9, 0], [15.4, RY - .5, 0]], .2, 3, D); for (const x of [10.6, 13, 15.4]) b.torus([x, RY - .2, 0], X, .75, .14, 7, 3, BRASS);
    b.move(M.sway([0, RY + 1.8, 0], X, .14, 2), () => { b.loft([[0, RY + 1.7, 0], [2.4, RY + 4.4, 0], [5.6, RY + 4.8, 0], [7.4, RY + 3.9, 0]], [.28, .24, .2, .1], 4, G); for (const q of [[1.6, 3.6], [3.8, 4.7], [6, 4.7]]) for (const s of [-1, 1]) K.leaf([q[0], RY + q[1], 0], [q[0] - 1, RY + q[1] + .9, s * 1.7], .5, G); });
    K.vial([-2.6, RY + 1.6, .9], [2.6, RY + 2, .9], .55, 0xf4faff); K.wrap(8.4, 9.4, RY, .8, 3); K.pin(-4.6, RY + .9, 0xf4faff, 2); rifle(b, K);
    return { muzzle: [19, RY, 0], support: [7.2, -.4, 0], length: 29 };
  };
  MAKE.flintrifle = (b, K) => {                                // Flintjaw: the broad flint head with its peach jaw, a knapped blade below, wood stock
    const C = 0x8a7a68, D = 0x4d4640, P = 0xf0a878;
    b.loft([[-8.4, RY - 2.4, 0], [-6.6, RY - 1.6, 0], [-3, RY, 0], [1.5, RY, 0]], [1.3, 1.7, .9, 1.2], 6, WOOD, { sz: .7 }); K.wrap(-4, -2.6, RY - .1, 1.1, 4, LEATHER);
    b.loft([[0, RY + .2, 0], [3, RY + .3, 0], [6.6, RY + .2, 0], [9.4, RY, 0]], [1.7, 2.7, 2.3, 1.1], 5, (i, k) => (i + k) % 2 ? C : 0x6e645a, { sz: 1.25, sy: .75, phase: 0 });
    for (const s of [-1, 1]) {
      b.sheet([[1.6, RY - .8, s * 2.9], [4.4, RY - 1.1, s * 3.3], [8.6, RY - .5, s * 1.8], [6, RY - .1, s * 3.1], [3.4, RY, s * 3.2]], P, .2);
      K.eye([6.4, RY + 1.7, s * 1.9], .6, 0xffb060, s);
      for (let i = 0; i < 3; i++) b.sheet([[1.4 + i * 2, RY + 1.6, s * 2], [3.4 + i * 2, RY + 1.6, s * 2.1], [.6 + i * 2, RY + 3.8 - i * .4, s * 3]], D, .3);
    }
    barrel(b, K, 9, 17, .8, .65, D, 0xffb060); K.wrap(9.6, 11.2, RY, 1.05, 4); K.wrap(14.4, 15.2, RY, .95, 3);
    b.move(M.jaw([9, RY - 1, 0], Z, -.3, 0), () => { b.sheet([[8.4, RY - .8, 0], [13, RY - 1, 0], [20.4, RY - .4, 0], [17, RY - 1.9, 0], [16.4, RY - 3, 0], [13.6, RY - 2.4, 0], [12.4, RY - 3.4, 0], [10, RY - 2.4, 0]], q => q < 3 ? 0xc8d0d4 : D, .5, { c: [13, RY - 1.8, 0] }); });
    for (let i = 0; i < 4; i++) b.sheet([[-1 + i * 1.6, RY + 1.6, 0], [.6 + i * 1.6, RY + 1.6, 0], [-1.2 + i * 1.6, RY + 3.6 - i * .3, 0]], 0x9aa6b0, .3);
    b.torus([-.6, RY + 1.9, 0], Z, 1.1, .35, 8, 3, IRON); b.lit(() => b.move(M.core([-.6, RY + 1.9, 0], .3), () => b.gem([-.6, RY + 1.9, 0], .75, 0xffb060)));
    K.charm([9.4, RY - 1.6, .9], 1.4, C); K.pin(-3, RY + 1.6, 0xffb060, 2); rifle(b, K);
    return { muzzle: [17.4, RY, 0], support: [7.2, -.4, 0], length: 29 };
  };
  MAKE.needlegun = (b, K) => {                                 // Needle Eel: ringed eel coiled as the stock and body, a turning cluster of needles
    const C = 0xd8d0b8, D = 0x3a342c, T2 = 0x4a8a8a, H = 0x80ffe8;
    const body = [[-8.6, RY - 3, 0], [-7.6, RY - .6, 0], [-5.4, RY + .6, 0], [-2.6, RY - .4, 0], [.6, RY, 0], [3.4, RY + .5, 0], [6, RY, 0], [8.6, RY, 0]];
    b.loft(body, [.25, .7, 1.05, 1.3, 1.6, 1.7, 1.5, 1.3], 6, (i, k) => i % 2 ? D : C);
    K.fin([-6, RY + 1.4, 0], [2, RY + 1.4, 0], [-5.4, RY + 4, 0], T2);
    for (let i = 0; i < 7; i++) b.spike([-2 + i * .85, RY + 1.3, 0], [-3.4 + i * .85, RY + 3.8 - Math.abs(i - 3) * .25, (i % 2 ? .6 : -.6)], .2, C);
    b.move(M.spin([0, RY, 0], X, TAU / 6 * 2), () => { for (let i = 0; i < 6; i++) { const a = i / 6 * TAU, y = RY + Math.cos(a) * 1, z = Math.sin(a) * 1; K.tube([[8.4, .34, y, z], [16.4, .3, y, z], [18.8 + (i % 2), 0, y, z]], 4, i % 2 ? C : T2); } });
    for (const x of [9.2, 13, 16.4]) K.band(x, RY, 1.55, x === 13 ? D : BRASS, .28);
    for (const s of [-1, 1]) { b.loft([[5, RY + 1.2, s * 1.2], [7.2, RY + 1.5, s * 2], [10, RY + .8, s * 1.9]], [.9, 1, .2], 5, C); K.eye([7.8, RY + 2.2, s * 1.9], .6, H, s); }
    K.vial([1.5, RY + 2.4, 0], [6, RY + 2.6, 0], .8, H); b.box([3.6, RY - 2, 0], 1.1, .9, .8, D); b.lit(() => { for (let i = 0; i < 3; i++) b.box([3 + i * .65, RY - 2, 0], .18, .7, .9, H); });
    K.pin(-4.4, RY + 1.4, H, 2); rifle(b, K, D);
    return { muzzle: [19.4, RY, 0], support: [7.2, -.4, 0], length: 29 };
  };
  MAKE.spearrifle = (b, K) => {                                // Sailspear: its bill is the lance, its sail opens along the back, sickle tail for a stock
    const C = 0x2a5aa8, D = 0x16285a, W = 0xc8d8f0, P = 0x6a48d8;
    K.tail(-5.4, RY - .6, 4.4, 3.8, D, C);
    b.loft([[-5.6, RY - .6, 0], [-3, RY, 0], [1.5, RY, 0], [6, RY + .1, 0], [9.6, RY, 0]], [.55, .9, 1.7, 1.8, 1], 8, (i, k) => k === 3 || k === 4 ? W : C, { sz: .75 });
    b.loft([[9, RY + .2, 0], [15, RY + .2, 0], [22.6, RY + .2, 0]], [.95, .55, 0], 5, D);
    barrel(b, K, 8, 15.4, .45, .45, W, 0x70b8ff);
    b.move(M.fin([2, RY + 1.6, 0], Z, .28), () => { const n = 8; for (let i = 0; i < n; i++) { const P0 = t => [-3.4 + t * 11, RY + 1.3, 0], P1 = t => [-5.4 + t * 11.6, RY + 2 + 6 * Math.sin(Math.pow(t, .6) * PI) * (Math.round(t * n) % 2 ? .82 : 1), 0]; b.sheet([P0(i / n), P0((i + 1) / n), P1((i + 1) / n), P1(i / n)], i % 2 ? C : P, .14); b.loft([P0(i / n), P1(i / n)], [.2, .1], 3, D); } });
    for (const s of [-1, 1]) { K.eye([7.6, RY + .5, s * 1.1], .6, 0x70b8ff, s); K.fin([3.6, RY - .4, s * 1.3], [5.6, RY - .4, s * 1.3], [-.6, RY - 2, s * 3.6], D, .18); b.lit(() => { for (let i = 0; i < 4; i++) b.box([-.6 + i * 1.5, RY + .2, s * 1.34], .2, .85, .1, 0x70b8ff); }); }
    K.vial([9.4, RY - 1.5, 0], [13.6, RY - 1.3, 0], .6, 0x70b8ff); K.band(9.6, RY, 1.2, BRASS, .35); K.wrap(-4.6, -3, RY - .4, .95, 3); K.pin(-3.6, RY + 1, 0x70b8ff, 2); rifle(b, K);
    return { muzzle: [23, RY, 0], support: [7.2, -.4, 0], length: 32 };
  };
  MAKE.emberrifle = (b, K) => {                                // Emberclown: a stubby orange-and-white banded carbine wearing its anemone
    const C = 0xf0742a, W = 0xfbf4e8, D = 0x1a1414, H = 0xff7a20;
    const xs = [-4.6, -3, -2.4, 0, .5, 3.6, 4.4, 5.2, 8, 8.6, 10], rs = [1.2, 1.9, 2.1, 2.5, 2.55, 2.7, 2.6, 2.5, 1.9, 1.7, 1.2];
    b.loft(xs.map(x => [x, RY + .1, 0]), rs, 8, i => [C, D, W, D, C, D, W, D, C, D][i], { sz: .72 });
    K.tail(-4.4, RY, 3, 3.4, C, D);
    for (const s of [-1, 1]) { K.eye([7.6, RY + .8, s * 1.3], .75, H, s); b.move(M.sway([3, RY - 1, s * 1.8], X, .3 * s, 3), () => b.sheet([[2.6, RY - .6, s * 1.9], [4.6, RY - .6, s * 1.9], [2.4, RY - 2.4, s * 4.4], [.8, RY - 1.4, s * 3.8]], q => q === 1 || q === 2 ? D : C, .2)); }
    K.fin([-1, RY + 2.4, 0], [4.6, RY + 2.5, 0], [-1.4, RY + 5.4, 0], C, .3); b.loft([[-1, RY + 2.6, 0], [-1.4, RY + 5.4, 0]], .2, 3, D);
    barrel(b, K, 9, 16.6, 1, 1.15, 0x5a3a30, H); K.band(12.6, RY, 1.4, COPPER, .3);
    for (let i = 0; i < 11; i++) { const a = i / 11 * TAU, ca = Math.cos(a), sa = Math.sin(a); b.move(M.sway([9.6, RY + ca, sa], cross([0, ca, sa], X), .2, 3.2, i), () => { b.loft([[9.4, RY + ca * 1.1, sa * 1.1], [11.6, RY + ca * 2.8, sa * 2.8], [13.8, RY + ca * 3, sa * 3]], [.55, .42, .36], 4, i % 2 ? 0xc0507a : 0xe87aa0); b.lit(() => b.gem([13.9, RY + ca * 3, sa * 3], .46, 0xffc080)); }); }
    K.vial([1, RY - 2.4, 0], [5.4, RY - 2.4, 0], .8, H); K.pin(-4.6, RY + 1.6, H, 2); rifle(b, K, D);
    return { muzzle: [17, RY, 0], support: [7.2, -.4, 0], length: 25 };
  };
  MAKE.hammerrifle = (b, K) => {                               // Hammerhead: the hammer across the muzzle, eyes at its ends, a heavy grey body
    const C = 0x8a8a7a, D = 0x4a4a40, W = 0xe0e0d0, H = 0xe0f0ff;
    K.tail(-6, RY - .2, 4, 3.6, C, D);
    K.tube([[-6.2, .65, RY - .2], [-3, 1, RY], [1, 1.9, RY + .1], [5, 1.8, RY], [8, 1.3, RY], [13, 1.25, RY]], 7, (i, k) => k === 3 ? W : k % 2 ? C : 0x767668);
    K.fin([-1, RY + 1.6, 0], [4.4, RY + 1.6, 0], [-2.4, RY + 6, 0], D, .45);
    b.loft([[14.2, RY, -6.4], [13.6, RY + .2, -4.4], [14.4, RY + .3, 0], [13.6, RY + .2, 4.4], [14.2, RY, 6.4]], [.9, 1.15, 1.9, 1.15, .9], 6, (i, k) => k % 3 ? C : D, { sy: .72, ref: Y });
    for (const s of [-1, 1]) { K.eye([14.3, RY + .5, s * 6.5], .9, 0x2a3a4a, s); K.teeth([15.2, RY - .4, s * .7], [14.6, RY - .4, s * 3.6], 3, [.5, -.8, 0], 1, .35);
      b.move(M.fin([2, RY - .6, s * 1.6], X, s * .5), () => K.fin([1.4, RY - .4, s * 1.6], [5, RY - .4, s * 1.6], [-1, RY - 2, s * 5], D, .3));
      b.lit(() => { for (let i = 0; i < 4; i++) b.box([4 + i * .8, RY + .2, s * (1.78 - i * .09)], .18, .8, .14, H); }); }
    barrel(b, K, 14.4, 17.6, 1.2, 1.1, IRON, H); K.band(12.4, RY, 1.6, COPPER, .5);
    b.lit(() => { b.move(M.core([16.2, RY + 1.6, 0], .4, 9), () => b.gem([15.9, RY + 1.7, 0], .6, H)); });
    for (let i = 0; i < 3; i++) b.torus([9 + i * 1.1, RY, 0], X, 1.55, .26, 8, 3, COPPER);
    K.vial([.4, RY + 2.4, 1], [6, RY + 2.3, 1], .65, 0xbfe0ff); K.pin(-4, RY + 1.3, H, 2); rifle(b, K, D);
    return { muzzle: [18, RY, 0], support: [7.2, -.4, 0], length: 27 };
  };
  MAKE.glowrifle = (b, K) => {                                 // Glow Shark: two long rails like open jaws, charge coils between, a lit belly
    const C = 0x2a4450, D = 0x14242c, H = 0x60ffd8;
    K.tail(-6, RY - .2, 4.6, 4, D, C);
    b.loft([[-6.2, RY - .2, 0], [-2, RY, 0], [2, RY + .1, 0], [6, RY, 0], [8.4, RY, 0]], [.6, 1.3, 1.9, 1.7, 1.4], 7, (i, k) => k === 3 ? 0x8aa8b0 : C, { sz: .8 });
    for (const s of [1, -1]) b.move(M.jaw([8, RY, 0], Z, s * .13, 0), () => { b.loft([[7.6, RY + s * 1.1, 0], [13, RY + s * 1.6, 0], [18, RY + s * 1.3, 0], [21.4, RY + s * .7, 0]], [.9, .75, .55, 0], 4, s > 0 ? C : D, { sz: 1.3 }); K.teeth([10, RY + s * 1, 0], [20, RY + s * .8, 0], 6, [-.2, -s, 0], .75, .26); });
    b.lit(() => { for (let i = 0; i < 4; i++) b.torus([9.4 + i * 2.6, RY, 0], X, .75 - i * .06, .2, 7, 3, H); b.move(M.core([8.8, RY, 0], .3), () => b.gem([8.8, RY, 0], .9, H));
      for (const s of [-1, 1]) for (let i = 0; i < 6; i++) b.gem([-2.4 + i * 1.6, RY - .9, s * (1.15 + (i > 1 && i < 4 ? .3 : 0))], .34, H); });
    for (const s of [-1, 1]) { K.eye([6.4, RY + .9, s * 1.3], .65, H, s); K.fin([2, RY - .3, s * 1.3], [4.6, RY - .3, s * 1.3], [-.6, RY - 1.2, s * 4.4], D, .25); }
    K.fin([-1.4, RY + 1.6, 0], [3, RY + 1.9, 0], [-2.8, RY + 4.8, 0], D, .4);
    K.core([1.6, RY + 2.7, 0], .9, H); b.torus([8.2, RY, 0], X, 1.7, .35, 8, 3, STEEL); K.pin(-4, RY + 1.3, H, 2); rifle(b, K, D);
    return { muzzle: [20.6, RY, 0], support: [7.2, -.4, 0], length: 30 };
  };
  MAKE.slagrifle = (b, K) => {                                 // Slag Eel: a twisted slag lance with molten seams, the eel's jaws round the point
    const C = 0x4a2a22, D = 0x22100c, H = 0xffb030;
    b.loft([[-9, RY - 2.6, 0], [-7.4, RY - .6, 0], [-4.4, RY + .2, 0], [-1, RY - .2, 0], [2.6, RY, 0]], [.3, 1.2, .8, 1.1, 1.6], 5, (i, k) => k === 2 ? 0x8a3418 : C);
    b.loft([[2, RY, 0], [4, RY, 0], [6, RY, 0], [8, RY, 0], [10, RY, 0], [12, RY, 0], [14, RY, 0], [16, RY, 0]], [1.6, 1.9, 1.5, 1.7, 1.3, 1.45, 1.1, 1], 5, (i, k) => k === 0 ? D : k % 2 ? C : 0x341a14, { twist: .5 });
    b.lit(() => { for (let k = 0; k < 2; k++) { const path = []; for (let i = 0; i <= 14; i++) { const a = i * .55 + k * PI; path.push([2 + i, RY + Math.cos(a) * (1.6 - i * .045), Math.sin(a) * (1.6 - i * .045)]); } b.loft(path, .24, 3, H); } });
    for (const s of [1, -1]) b.move(M.jaw([15, RY, 0], Z, s * .42, .05), () => { b.loft([[14, RY + s * 1.1, 0], [17, RY + s * 1.7, 0], [20, RY + s * .9, 0]], [1.2, .9, 0], 5, C, { sz: 1.3 }); K.teeth([16, RY + s * 1.1, 0], [19.4, RY + s * .6, 0], 3, [.2, -s, 0], 1, .32, H); if (s > 0) for (const z of [-1, 1]) K.eye([15.2, RY + 2.1, z], .5, H, z); });
    b.lit(() => b.move(M.core([16, RY, 0], .35, 7), () => b.gem([16.4, RY, 0], .85, 0xffe070, [1.6, 1, 1])));
    for (let i = 0; i < 6; i++) { const x = -3 + i * 2.3; b.move(M.fin([x, RY + 1.3, 0], Z, .5), () => b.sheet([[x, RY + 1.3, 0], [x + 1.6, RY + 1.4, 0], [x - 1.2, RY + 4.4 - Math.abs(i - 2) * .35, 0]], q => q === 1 ? H : D, .25)); }
    for (let i = 0; i < 5; i++) b.gem([3 + i * 2.2, RY - 1.5, (i % 2 ? .7 : -.7)], .6, i % 2 ? D : 0x5a3a30);
    K.vial([2.4, RY - 2.3, 0], [6, RY - 2.3, 0], .65, H); K.band(2.4, RY, 1.9, IRON, .4); K.wrap(-3.4, -1.8, RY - .1, 1.15, 4, LEATHER); K.pin(-5, RY + 1.2, H, 2); rifle(b, K, D);
    return { muzzle: [20.4, RY, 0], support: [7.2, -.4, 0], length: 30 };
  };

  // ============ BOWS : the right hand on the grip; limbs in the XY plane, arrow along +X ============
  // o = { up: [[x,y]...] the upper limb from the grip out, down (default mirrored), r: [radii], color, sides }
  function bow(b, K, o) {
    const U = o.up, L = o.down || U.map(q => [q[0], -q[1]]), tipU = U[U.length - 1], tipL = L[L.length - 1], nockX = Math.min(tipU[0], tipL[0]) - .4, DRAW = 6;
    b.loft([[0, -2.2, 0], [.45, 0, 0], [0, 2.2, 0]], [.8, .7, .8], 6, o.grip || LEATHER); for (const y of [-2.2, 2.2]) b.torus([0, y, 0], Y, .9, .3, 8, 3, BRASS);
    const limb = (P, sign, deco) => b.move(M.limb([0, sign * 1.6, 0], sign), () => { const path = P.map(q => [q[0], q[1], 0]); if (o.limb !== false) b.loft(path, o.r, o.sides || 5, o.color, { sz: o.flat || 1 }); if (deco) deco(path, sign); });
    limb(U, 1, o.decoUp || o.deco); limb(L, -1, o.decoDown || o.deco);
    // the string: two cords from the limb tips to the nock; the nock comes back with the draw
    for (const [tip, sign] of [[tipU, 1], [tipL, -1]]) {
      const A = [tip[0], tip[1], 0], N = [nockX, .4, 0];
      b.lit(() => b.move({ string: true, p: [0, sign * 1.6, 0], ax: Z, sign, drawLen: DRAW }, () => b.loft([A, mixv(A, N, .5), N], .18, 3, o.cord || 0xf4eed8), p => clamp((tip[1] - p[1]) / (tip[1] - .4), 0, 1)));
    }
    // the loaded arrow, gone for a moment after the shot
    const x0 = nockX, x1 = x0 + (o.arrow || 15);
    b.move({ arrow: true, p: [x1 - 3, .4, 0], ax: X, drawLen: DRAW }, () => { (o.shaft || defaultArrow)(b, K, x0, x1, o); });
    return { muzzle: [x1 - 2, .4, 0], support: [nockX, .4, 0], length: Math.abs(tipU[1] - tipL[1]), nockX };
  }
  function defaultArrow(b, K, x0, x1, o) {
    K.tube([[x0, .32, .4], [x1 - 2, .32, .4]], 4, o.wood || OLD);
    for (const s of [[0, 1], [0, -1], [1, 0]]) b.sheet([[x0 + .4, .4, 0], [x0 + 1, .4 + s[0] * 1.5, s[1] * 1.5], [x0 + 3.2, .4 + s[0] * 1.3, s[1] * 1.3], [x0 + 3.6, .4, 0]], o.fletch || 0xd84a3a, .12);
    b.lit(() => b.loft([[x1 - 2.6, .4, 0], [x1 - 1.6, .4, 0], [x1 + .8, .4, 0]], [.3, .95, 0], 4, o.tipCol || 0xffffff));
  }
  MAKE.bellbow = (b, K) => {                                   // Bellmidge: jelly bells ring at the limb tips, gold specks, curling whiskers
    const C = 0x8ab8d8, D = 0x4a6a9a, G = 0xf0c850;
    return bow(b, K, { up: [[0, 1.6], [1.6, 4.4], [1.4, 7.4], [-.8, 10], [-2.8, 11]], r: [.75, .72, .6, .48, .36], color: (i) => i % 2 ? C : 0xbfe0f0, fletch: D, tipCol: 0xbfe8ff, wood: 0x6a86a8,
      deco: (P, s) => {
        for (const q of [[1, 2.5, 1], [2, 1.9, 0]]) { const p = P[q[0]], c = [p[0] + 1.9, p[1], 0]; b.loft([[c[0] - .2, c[1] + s * q[1] * .7, 0], [c[0], c[1] + s * q[1] * .35, 0], [c[0] + .2, c[1] - s * q[1] * .35, 0]], [.2, q[1] * .7, q[1]], 8, (j, k) => k % 2 ? C : 0xd8f0fa, { end1: 0x4a6a9a }); b.loft([p, [c[0] - .2, c[1] + s * q[1] * .7, 0]], .2, 3, D); b.lit(() => { b.gem([c[0] + .1, c[1] - s * .2, 0], q[1] * .42, 0xbfe8ff); for (let k = 0; k < 4; k++) b.gem([c[0] + .1, c[1] - s * q[1] * .3, Math.cos(k * 1.57 + .7) * q[1]], .28, G); }); }
        const t = P[4]; for (const z of [-1, 1]) b.move(M.sway(t, X, .25 * z, 2.2, z), () => b.loft([t, [t[0] - 1.6, t[1] + s * .8, z * 1.4], [t[0] - 3.4, t[1] - s * .2, z * 2.2], [t[0] - 3, t[1] - s * 1.8, z * 2.4]], [.22, .17, .13, 0], 3, D));
        b.gem(t, .9, G);
      } });
  };
  MAKE.copperbow = (b, K) => {                                 // Copper Kite ray: each limb a banking wing with ivory spots, a whip tail behind
    const C = 0xc87840, D = 0x7a3c1c, W = 0xf6ead0;
    const o = bow(b, K, { up: [[0, 1.6], [1.4, 4.6], [.6, 7.8], [-2, 10.4], [-3.6, 12]], r: [.7, .65, .5, .38, .2], color: D, fletch: C, tipCol: 0xffa850, wood: 0x8a4a22,
      deco: (P, s) => {
        const z = .0; b.sheet([[P[0][0], P[0][1], z], [P[1][0] + 2.4, P[1][1], z], [P[2][0] + 3.4, P[2][1] + s * .6, z], [P[3][0] + 1, P[3][1] + s * 1, z], P[4], [P[2][0] - 2.2, P[2][1], z], [P[1][0] - 1.8, P[1][1], z]], q => q % 2 ? C : 0xd88c50, .9, { c: P[2] });
        for (const q of [[1.4, 4.6, .8], [1.2, 7.2, .6], [-.6, 9, .45], [-.4, 5.8, .45]]) b.lit(() => { for (const zz of [-1, 1]) b.gem([q[0], s * q[1], zz * .7], q[2], W, [1, 1, .4]); });
      } });
    b.move(M.sway([0, 0, 0], Y, .12, 2), () => { b.loft([[0, -1, -1], [-3.4, -1.8, -1.8], [-7.4, -1.2, -2.4], [-11.4, -2.6, -2.6]], [.6, .4, .26, 0], 4, D); b.spike([-6, -1.3, -2.2], [-8, .4, -2.6], .3, W); });
    for (const z of [-1, 1]) K.eye([1, z * 1.4, z * .8], .6, 0xffa850, z);
    return o;
  };
  MAKE.lanternbow = (b, K) => {                                // Lantern Frog: bent frog legs with webbed feet for limbs, a lit throat under the hand
    const C = 0x4aa04a, D = 0x1e5a2a, W = 0xb8e08a, G = 0xffd24a;
    const o = bow(b, K, { up: [[0, 1.6], [3.4, 5.6], [-1.6, 8.8], [-2.8, 11.2]], r: [1.25, .85, .5, .45], color: (i, k) => k === 2 ? W : i === 1 ? D : C, fletch: D, tipCol: 0xd8ff6a, wood: 0x6a8a3a,
      deco: (P, s) => { b.gem(P[1], 1.15, C); const f = P[3];
        for (const a of [-.9, 0, .9]) { const e = [f[0] + 2.6 * Math.cos(a) , f[1] + s * 1.6, Math.sin(a) * 2.6]; b.loft([f, e], [.32, .2], 3, D); b.gem(e, .5, G); }
        b.sheet([f, [f[0] + 2.4, f[1] + s * 1.5, -2.2], [f[0] + 2.6, f[1] + s * 1.5, 0], [f[0] + 2.4, f[1] + s * 1.5, 2.2]], W, .1);
        for (let i = 0; i < 3; i++) b.gem([P[0][0] + 1.2 + i * .8, P[0][1] + s * (1.2 + i * 1), .6], .42, D); } });
    b.lit(() => b.move(M.core([2.3, -.9, 0], .2, 2.2), () => b.gem([2.4, -.9, 0], 1.6, G, [1, 1.1, 1])));
    b.loft([[.4, 1.9, 0], [2.6, 1.8, 0], [4.2, 1.4, 0]], [.9, 1.5, .5], 6, C, { sz: 1.3 }); for (const z of [-1, 1]) { b.gem([2.4, 3, z * 1.3], .9, C); K.eye([2.8, 3.3, z * 1.45], .6, G, z); }
    return o;
  };
  MAKE.whiskerbow = (b, K) => {                                // Whisker King: the old catfish's head at the grip, his barbels streaming, a thick greatbow
    const C = 0x6e6452, D = 0x2a2620, W = 0xa89a84, G = 0xa8884a;
    const o = bow(b, K, { up: [[0, 1.6], [1.8, 5], [1.4, 8.8], [-1.2, 12], [-3.6, 13]], r: [1.3, 1.15, .9, .65, .4], color: (i, k) => k < 2 ? D : k === 3 ? W : C, fletch: D, tipCol: 0xffe070, wood: 0x9a7a48, arrow: 17,
      deco: (P, s) => { for (let i = 1; i < 4; i++) b.torus(P[i], sub(P[i + 1], P[i - 1]), 1.3 - i * .2, .26, 7, 3, G); K.fin(P[1], P[2], [P[2][0] - 3, P[2][1] + s * .4, 0], D, .2);
        const t = P[4]; b.move(M.sway(t, X, .2, 1.8, s), () => { b.loft([t, [t[0] - 2, t[1] - s * 1.2, 1], [t[0] - 3, t[1] - s * 3.6, 1.6]], [.3, .2, 0], 3, W); }); b.gem(t, .8, G); } });
    b.loft([[-1.4, -1.3, 0], [.8, -1.6, 0], [3.2, -1.8, 0], [4.6, -1.8, 0]], [1, 2, 1.9, .9], 7, (i, k) => k === 3 || k === 4 ? W : C, { sz: 1.35, sy: .7 });
    b.loft([[2.4, -2.8, 0], [4.8, -3, 0]], [1.3, .6], 5, W, { sz: 1.8, sy: .35 });
    for (const z of [-1, 1]) { K.eye([3.2, -.4, z * 1.8], .65, 0xffe070, z);
      b.move(M.sway([4.4, -1.8, z * 1.6], X, .12 * z, 2, z), () => b.loft([[4.2, -1.6, z * 1.4], [6.6, -.6, z * 3.6], [5.4, 1.8, z * 5.4], [1.6, 2.4, z * 5.8]], [.45, .34, .24, 0], 4, D));
      b.move(M.sway([4.4, -2.4, z], Y, .14, 2.4, z), () => b.loft([[4.4, -2.4, z], [5.4, -5, z * 2.6], [2.4, -6.4, z * 3.4]], [.36, .24, 0], 3, W)); }
    return o;
  };
  MAKE.ashbow = (b, K) => {                                    // Ash Ray: a charred recurve, ragged wing membranes with live embers
    const C = 0x4a4448, D = 0x221e22, H = 0xff6a30;
    const o = bow(b, K, { up: [[0, 1.6], [2.6, 4.6], [1, 7.8], [-2.4, 9.4], [-2.6, 11.6], [-.4, 13]], r: [.95, .8, .65, .55, .4, 0], color: D, fletch: H, tipCol: 0xff9a50, cord: 0xffb070, wood: 0x3a3236,
      deco: (P, s) => {
        b.sheet([P[0], P[1], P[2], P[3], [-4.6, s * 8.4, 0], [-3, s * 6.8, 0], [-5.4, s * 5.6, 0], [-2.8, s * 4.2, 0], [-4.2, s * 2.4, 0]], q => q < 3 ? C : 0x5c545a, .7, { c: [-.6, s * 5, 0] });
        b.lit(() => { for (let i = 0; i < 3; i++) b.loft([P[i + 1], [-3.2 - i * .6, s * (3.4 + i * 2), 0]], [.34, .08], 3, H); for (const q of [P[1], P[3]]) b.gem(q, .75, H); b.gem(P[4], .6, 0xffc050); });
        for (let i = 1; i < 4; i++) b.spike(P[i], add(P[i], [2, s * .8, 0]), .4, C);
      } });
    b.move(M.sway([0, 0, 0], Y, .14, 2.2), () => { b.loft([[-.4, 0, -1.1], [-4, -.4, -2], [-8, .4, -2.6], [-11, -.8, -2.6]], [.55, .4, .25, 0], 4, D); });
    return o;
  };
  MAKE.narwhalbow = (b, K) => {                                // Narwhal: two spiral tusks lashed at a fluke-guarded grip, ice on them
    const I = 0xc8f0ff;
    const o = bow(b, K, { up: [[0, 1.6], [1.6, 4.4], [1.8, 7.4], [.4, 10.4], [-2, 12.8], [-3.6, 14]], r: [1.15, 1, .82, .62, .4, .14], color: (i, k) => (k + i) % 2 ? 0xfbf6e6 : 0xbcaa84, sides: 4, fletch: 0x5a7a92, tipCol: 0xa8e8ff, wood: 0xd8e4ea, arrow: 16,
      deco: (P, s) => { for (const i of [1, 3]) b.torus(P[i], sub(P[i + 1], P[i - 1]), 1.05 - i * .14, .28, 7, 3, 0x3a444a); b.lit(() => { K.crystal(P[2], [P[2][0] + 3, P[2][1] + s * 1.6, 0], .7, I); K.crystal(P[3], [P[3][0] + 2.4, P[3][1] + s * .2, 0], .5, I); }); K.charm([P[4][0], P[4][1], 0], 2, 0x7c92a8); } });
    for (const s of [-1, 1]) b.sheet([[0, s * 1.6, 0], [2.6, s * 2.2, s * 1.4], [3.6, s * 2.4, s * 4], [1.8, s * 1.6, s * 3], [.2, s * .6, s * 2]], 0x7c92a8, .4);
    b.lit(() => b.move(M.core([2, 0, 0], .2), () => b.gem([2, -.7, 0], 1, 0xa8e8ff, [1, 1.4, 1])));
    return o;
  };
  MAKE.deepbow = (b, K) => {                                   // Deep Arm: two squid arms curled into limbs, suckers out, one great eye at the grip
    const C = 0xa02a48, D = 0x4a0c20, S = 0xf6d8c8;
    const o = bow(b, K, { up: [[0, 1.6], [2.8, 4], [3, 7.4], [.4, 10.6], [-2.8, 10.8], [-3.4, 8.8], [-1.6, 8.2]], r: [1.5, 1.3, 1.05, .8, .6, .42, .15], color: (i, k) => k === 0 ? D : C, fletch: D, tipCol: 0xff60b0, wood: 0x5a1a34, arrow: 16,
      deco: (P, s) => { for (let i = 1; i < 6; i++) { const d = norm(sub(P[i + 1], P[i - 1])), n = [d[1] * s, -d[0] * s, 0]; b.gem(add(P[i], mul(n, 1.3 - i * .17)), .58 - i * .06, S); b.lit(() => b.gem(add(P[i], mul(n, 1.6 - i * .2)), .24, 0xff60b0)); } } });
    b.gem([-.4, .2, 0], 2, C, [1, 1.2, 1.05]);
    for (const z of [-1, 1]) { b.torus([.4, .2, z * 1.7], Z, 1.35, .32, 9, 3, D); K.eye([.4, .2, z * 1.3], 1.15, 0xf6f0c0, z); }
    for (const z of [-1, 1]) for (let i = 0; i < 2; i++) b.move(M.sway([-1.4, -1, z], Y, .25 * z, 2.1, i * 2), () => b.loft([[-1.4, -.8 - i, z * .9], [-4.6, -2 - i * 1.4, z * (2 + i)], [-7.6, -1.2 - i * 2, z * (2.4 + i)], [-9, -2.6 - i * 2, z * (3 + i)]], [.65, .45, .25, 0], 4, i ? D : C));
    return o;
  };
  MAKE.kunbow = (b, K) => {                                    // Kun, the fish that becomes a bird: a great wing above, the fish's fluke below
    const C = 0x3a5a9a, D = 0x1c2c58, W = 0xdce8fa, G = 0xf0bd2e;
    const o = bow(b, K, { up: [[0, 1.6], [1.6, 4.6], [1, 8.2], [-1.4, 11.4], [-3.6, 13.4]], down: [[0, -1.6], [2.2, -4.2], [1.8, -7.4], [-.6, -9.6], [-3.6, -11]], r: [1.25, 1.1, .85, .6, .3], color: (i, k) => k === 2 ? W : C, fletch: W, tipCol: 0x90c0ff, wood: 0xc8a850, arrow: 17,
      decoUp: (P) => { for (let i = 0; i < 6; i++) { const t = i / 5, base = [lerp(1.4, -3.4, t), lerp(3.4, 13, t), 0], len = 4.4 + Math.sin(t * PI * .8) * 3, z = (i % 2 ? .35 : -.35);
            b.sheet([add(base, [0, -.8, z]), add(base, [len * .5, len * .25, z]), add(base, [len * .72, len * .72, z]), add(base, [len * .1, len * .5, z]), add(base, [-.4, .6, z])], q => q === 1 || q === 2 ? (i % 2 ? W : G) : i % 2 ? C : D, .3); }
        b.lit(() => b.gem(P[4], .8, 0x90c0ff)); },
      decoDown: (P) => { const t = P[4];
        for (const s of [-1, 1]) b.sheet([t, [t[0] - .4, t[1] - 2.2, s * 2], [t[0] - 2.4, t[1] - 3, s * 5.4], [t[0] + .6, t[1] - 1, s * 3.4], [t[0] + 1.8, t[1] + .8, s * 1]], q => q < 3 ? D : C, .4);
        for (let i = 1; i < 4; i++) K.fin(P[i], P[i + 1], [P[i][0] + 3.4, P[i][1] - 1.6, 0], i % 2 ? D : C, .25);
        for (let i = 1; i < 4; i++) b.torus(P[i], sub(P[i + 1], P[i - 1]), 1.15 - i * .18, .24, 7, 3, G); } });
    b.gem([.6, -.2, 0], 1.5, C, [1.1, 1.3, 1]); for (const z of [-1, 1]) K.eye([1.6, .2, z * 1.1], .8, 0x90c0ff, z);
    b.spike([1.6, -.9, 0], [4.4, -2.4, 0], .8, G, 4);
    return o;
  };

  // ============ GAUNTLETS : one per hand; the fist is at the origin, knuckles toward +X. make(b, K, side) side +1 right, -1 left
  const fist = (b, K, cuff, metal) => {
    b.loft([[-5.4, 0, 0], [-3, 0, 0], [-1.4, 0, 0]], [2.1, 1.75, 1.6], 7, cuff);
    for (const x of [-5.2, -1.7]) b.torus([x, 0, 0], X, x < -3 ? 2.2 : 1.75, .28, 8, 3, metal || BRASS);
    b.box([0, -.1, 0], 1.5, 1.3, 1.6, LEATHER);
  };
  // vents: little flaps on the forearm that kick open
  const vents = (b, K, side, color, lit) => { for (let i = 0; i < 2; i++) { const x = -4.6 + i * 1.8; b.lit(() => b.box([x + .4, 1.9, 0], .4, .18, .9, lit)); b.move(M.fin([x + .9, 2.1, 0], Z, -1.1), () => b.sheet([[x + .9, 2.1, -1.1], [x + .9, 2.1, 1.1], [x - .5, 2.6, .9], [x - .5, 2.6, -.9]], color, .18)); } };
  MAKE.pebblefist = (b, K, side) => {                          // Pebbleback: beach-pebble plates over the fist, jade paddles down the arm
    const C = 0x9a9284, D = 0x6a747c, J = 0x5ab890;
    fist(b, K, D, IRON);
    for (const q of [[2.2, .2, -1.6, 1.35], [2.6, .5, .1, 1.55], [2.1, .1, 1.7, 1.3], [.7, 1.7, -.9, 1.6], [.6, 1.8, 1, 1.45], [-1.3, 2, 0, 1.3], [1.2, -.6, 2.1, 1.1], [1.2, -.6, -2.1, 1.1]]) b.gem(q.slice(0, 3), q[3], b.rand() < .5 ? C : 0x8c94a0, [1.15, .8, 1]);
    for (const s of [-1, 1]) for (let i = 0; i < 2; i++) b.move(M.fin([-2.6 - i * 2, 0, s * 1.7], X, s * .7), () => b.sheet([[-2 - i * 2, .3, s * 1.8], [-3.2 - i * 2, .4, s * 1.8], [-4.8 - i * 2, -.6, s * 3.4], [-3.4 - i * 2, -.9, s * 3.5]], J, .28));
    b.lit(() => { b.move(M.core([3.4, .1, 0], .3), () => { for (let i = -1; i <= 1; i++) b.gem([3.5, .1, i * 1.5], .45, 0xffd890); }); });
    vents(b, K, side, C, 0xffd890);
    return { muzzle: [4.4, .2, 0], length: 10 };
  };
  MAKE.crabfist = (b, K, side) => {                            // Sand Fiddler: orange shell; the right hand carries the one enormous claw
    const C = 0xd8603a, D = 0x9a3a20, W = 0xf6dfb0, big = side > 0 ? 1.3 : .85;
    fist(b, K, D);
    b.loft([[-2, 1, 0], [-.4, 1.4, 0], [1.6, 1.3, 0], [2.8, .8, 0]], [1.2, 2.3, 2.1, .9], 7, (i, k) => k % 3 ? C : 0xe8803a, { sz: 1.15, sy: .7 });
    b.loft([[1.2, -.2, side * .4], [3.4 * big, .3, side * .7], [5.6 * big, .7, side * .4], [8 * big, .2, -side * .3]], [1.3 * big, 2.1 * big, 1.4 * big, 0], 6, (i) => i ? W : C, { sz: .75 });
    b.move(M.jaw([3 * big, -.6, 0], Z, -.55, .08), () => { b.loft([[2.6 * big, -1.2 * big, 0], [5 * big, -1.9 * big, 0], [7.6 * big, -.9, -side * .2]], [1 * big, .8 * big, 0], 5, W); K.teeth([4 * big, -1.2 * big, 0], [6.6 * big, -.8, 0], 3, [0, 1, 0], .7, .28, D); });
    K.teeth([4.4 * big, -.4, 0], [6.8 * big, 0, 0], 3, [0, -1, 0], .8, .3, D);
    for (const s of [-1, 1]) { b.loft([[1.4, 2, s * .9], [2.2, 4, s * 1.4]], [.28, .25], 4, D); K.eye([2.3, 4.4, s * 1.45], .6, 0x3a1a10, s);
      for (let i = 0; i < 3; i++) b.loft([[-1.4 - i * 1.3, .6, s * 1.7], [-2.2 - i * 1.3, 1.4, s * 3.2], [-3.6 - i * 1.3, -.6, s * 3.2]], [.5, .34, 0], 3, i % 2 ? C : D); }
    vents(b, K, side, C, 0xff8a4a);
    return { muzzle: [8 * big, .2, 0], length: 6 + 8 * big };
  };
  MAKE.snapfist = (b, K, side) => {                            // Snapjaw: the turtle's hooked beak round the fist, a spiked shell bracer, the pink lure
    const C = 0x5a6a3a, D = 0x2a3a24, W = 0xc8c890;
    fist(b, K, D, IRON);
    b.loft([[-5.6, .7, 0], [-4.4, 1.2, 0], [-2.4, 1.3, 0], [-.8, .8, 0]], [1.2, 2.5, 2.6, 1.3], 7, (i, k) => (i + k) % 2 ? C : 0x6c7c46, { sz: 1.1, sy: .75 });
    for (const q of [[-4.4, 3], [-2.6, 3.3], [-1, 2.4]]) for (const s of [-1, 0, 1]) b.spike([q[0], q[1] - .8 - Math.abs(s) * .5, s * 1.6], [q[0] - .9, q[1] + .9 - Math.abs(s) * .5, s * 2.3], .5, W, 4);
    for (const s of [1, -1]) b.move(M.jaw([0, 0, 0], Z, s * .45, .05), () => {
      b.loft([[-.4, s * 1.5, 0], [2.2, s * 1.8, 0], [4.4, s * 1.4, 0], [5.6, s * .6, 0]], [1.3, 1.5, 1, .4], 6, s > 0 ? C : D, { sz: 1.45, sy: .72 });
      b.spike([5.2, s * 1, 0], [6.4, -s * .7, 0], .7, W, 4);
      K.teeth([2, s * 1, 1.5], [4.6, s * .8, .8], 3, [0, -s, 0], .8, .3); K.teeth([2, s * 1, -1.5], [4.6, s * .8, -.8], 3, [0, -s, 0], .8, .3);
      if (s > 0) for (const z of [-1, 1]) K.eye([2.4, 2.6, z * 1.3], .5, 0xe0ff90, z);
    });
    b.move(M.sway([1.6, -.2, 0], Y, .35, 4), () => b.lit(() => b.loft([[1.6, -.2, 0], [3.2, -.3, .6], [4.6, 0, -.3], [6, .1, .4]], [.34, .3, .24, .34], 4, 0xff80a0)));
    vents(b, K, side, C, 0xe0ff90);
    return { muzzle: [6.4, 0, 0], length: 12 };
  };
  MAKE.stiltfist = (b, K, side) => {                           // Stilt Crab: long jointed legs folded beside the arm; two pistons that spike out
    const C = 0xd05a6a, D = 0x8a2e3a, W = 0xf6e0c0;
    fist(b, K, D, STEEL);
    b.gem([.4, 1.2, 0], 2.1, C, [1.25, .75, 1.05]); for (const s of [-1, 1]) K.eye([1.8, 2.5, s * .9], .5, 0x3a101a, s);
    for (const s of [-1, 1]) {
      b.move(M.slide([3.6, 0, 0], 'kick'), () => { K.tube([[-1, .45, -.2, s * 2], [5, .4, -.2, s * 2]], 5, W); b.loft([[5, -.2, s * 2], [6.4, -.2, s * 2], [9, -.2, s * 1.5]], [.75, .7, 0], 5, C); });
      K.tube([[-4, .75, -.2, s * 2], [.6, .75, -.2, s * 2]], 6, STEEL);
      for (let i = 0; i < 2; i++) { const x = -1.2 - i * 2.2; b.move(M.sway([x, 1, s * 1.8], X, .12 * s, 2.6, i), () => { b.loft([[x, .8, s * 1.8], [x - 2, 4.6 - i, s * 3.6], [x - 3.2, 1, s * 4.6], [x - 3, -3, s * 4]], [.6, .45, .34, 0], 4, i ? D : C); b.gem([x - 2, 4.6 - i, s * 3.6], .6, W); }); }
    }
    b.lit(() => b.move(M.core([2.6, .4, 0], .25, 6), () => b.gem([2.6, .3, 0], 1.1, 0xff80a0)));
    vents(b, K, side, W, 0xff80a0);
    return { muzzle: [6, 0, 0], length: 15 };
  };
  MAKE.ventfist = (b, K, side) => {                            // Vent Crab: a furnace of dark red shell, chimneys on the arm, a glowing knuckle grate
    const C = 0x8a2a1a, D = 0x3a140e, H = 0xffa020;
    fist(b, K, D, IRON);
    b.loft([[-2.4, .6, 0], [-.6, .9, 0], [1.8, .6, 0], [3.4, .3, 0]], [1.8, 2.8, 2.6, 2], 6, (i, k) => (i + k) % 2 ? C : 0xa83a22, { sz: 1.05, sy: .8, end1: D });
    b.lit(() => b.move(M.core([3.4, .2, 0], .12), () => { for (let i = -1; i <= 1; i++) b.box([3.5, .3, i * .95], .14, 1.1, .3, H); }));
    for (const y of [1.9, .3, -1.3]) b.box([3.75, y, 0], .18, .2, 1.8, IRON);
    for (const s of [-1, 1]) {
      for (let i = 0; i < 2; i++) { const x = -2.6 - i * 1.9; b.loft([[x, 1.2, s * 1.2], [x - 1, 4.6 - i, s * 2.2]], [.8, .72], 6, D, { end1: COPPER }); b.lit(() => b.move(M.core([x - .95, 4.5 - i, s * 2.2], .4, 8), () => b.gem([x - .95, 4.5 - i, s * 2.2], .46, H))); }
      b.move(M.jaw([2.4, -1, s * 2], Y, s * .5, .06), () => { b.loft([[1.6, -.6, s * 2.4], [4, -.8, s * 3], [6, -.8, s * 1.7]], [1.1, .95, 0], 5, C); });
      for (let i = 0; i < 3; i++) b.spike([-1.6 + i * 1.5, 2.3, s * 1.6], [-2.4 + i * 1.5, 3.8, s * 2.6], .45, H, 4);
    }
    vents(b, K, side, C, H);
    return { muzzle: [4.4, .2, 0], length: 12 };
  };
  MAKE.crocfist = (b, K, side) => {                            // Rootwater Crocodile: the long jaws reach past the hand, scutes and roots up the arm
    const C = 0x4a6a32, D = 0x25381c, W = 0xa8a878;
    fist(b, K, D, COPPER);
    for (const s of [1, -1]) b.move(M.jaw([-.6, 0, 0], Z, s * .34, .04), () => {
      const y = v => s * v;
      b.loft([[-1.6, y(1.3), 0], [1.4, y(1.7), 0], [4.4, y(1.15), 0], [7.6, y(1), 0], [9.2, y(1.1), 0]], [1.7, s > 0 ? 1.9 : 1.5, 1, .75, s > 0 ? .95 : .7], 6, s > 0 ? C : W, { sz: 1.3, sy: .65 });
      for (const z of [-1, 1]) { K.teeth([1.2, y(1.1), z * 1.9], [8.8, y(.6), z * .7], 5, [0, -s, 0], 1.05, .28); if (s > 0) { b.gem([.4, 2.9, z * 1.2], .75, C); K.eye([.6, 3.2, z * 1.3], .48, 0xb8ff60, z); } }
      if (s > 0) b.gem([8.8, 2, 0], .7, D, [1, .7, 1.4]);
    });
    for (let i = 0; i < 4; i++) for (const s of [-1, 1]) b.spike([-5 + i * 1.3, 1.6, s * .8], [-5.7 + i * 1.3, 3.2, s * 1.1], .48, D, 4);
    for (let i = 0; i < 1; i++) b.loft([0, 1, 2, 3, 4, 5].map(j => { const a = j * 1.3 + i * PI; return [-6 + j * 1.2, Math.cos(a) * 2.2, Math.sin(a) * 2.2]; }), [.1, .35, .35, .35, .3, .1], 4, 0x7a5a34);
    for (const s of [-1, 1]) K.leaf([-3.8, 1.2, s * 1.8], [-6.6, 2.6, s * 4.2], .9, 0x86b83e);
    b.lit(() => b.move(M.core([1.6, 0, 0], .3), () => b.gem([1.8, 0, 0], .9, 0xb8ff60, [1.5, .7, 1])));
    vents(b, K, side, W, 0xb8ff60);
    return { muzzle: [9.6, 0, 0], length: 15 };
  };
  MAKE.sleeperfist = (b, K, side) => {                         // Sleeper Shark: its blunt scarred head swallows the fist; a half-blind eye, a fin
    const C = 0x6a6a62, D = 0x34342e, W = 0xa8a89c;
    fist(b, K, D, IRON);
    b.loft([[-3.4, .3, 0], [-1.2, .5, 0], [1.8, .6, 0], [4, .5, 0], [5.2, .1, 0]], [1.8, 2.8, 2.9, 2.2, .7], 8, (i, k) => k === 3 || k === 4 ? W : (i + k) % 5 ? C : D, { sz: 1.05, sy: .85, end0: D });
    for (const s of [-1, 1]) {
      b.move(M.jaw([0, -1, 0], Z, -.14, .02), () => K.teeth([1, -1.3, s * 2.3], [4.6, -1.1, s * .7], 5, [.1, -1, s * .2], 1.15, .38));
      K.teeth([1.4, -.7, s * 2.5], [4.8, -.6, s * .9], 4, [.2, -1, s * .1], .9, .32);
      K.eye([2.8, 1.5, s * 2.3], .7, 0xc8d8d0, s);
      for (let i = 0; i < 3; i++) b.box([-.6 - i * .7, .4, s * (2.75 - i * .1)], .14, 1, .12, D);
      b.move(M.fin([-2, -.4, s * 2], X, s * .6), () => K.fin([-1, -.4, s * 2.3], [-3.4, -.4, s * 2], [-6.4, -1.6, s * 4.6], D, .3));
    }
    K.fin([-2, 2.5, 0], [1.8, 2.8, 0], [-4.4, 6, 0], D, .4);
    for (let i = 0; i < 3; i++) b.loft([[.4 + i, 2.9, -1.2], [1.4 + i, 2.9, 1.2]], .14, 3, W);
    b.lit(() => b.move(M.core([5, .1, 0], .3, 1.6), () => b.gem([5.2, .1, 0], .85, 0xc8ffe8)));
    vents(b, K, side, C, 0xc8ffe8);
    return { muzzle: [6, .1, 0], length: 12 };
  };
  MAKE.soundingfist = (b, K, side) => {                        // Sounding Whale: a square sperm-whale brow for a hammer, sonar rings that sing, scars
    const C = 0x3a5070, D = 0x22252c, W = 0xc8ccd4, H = 0xa0f0ff;
    fist(b, K, D, STEEL);
    b.loft([[-3, .6, 0], [-.6, .9, 0], [3.4, 1, 0], [5.4, 1, 0]], [1.7, 2.9, 3.2, 3], 6, (i, k) => k === 0 ? 0x4a6488 : C, { sz: .92, phase: 0, end1: 0x52688a });
    b.loft([[-1.6, -1.8, 0], [2, -2, 0], [4.6, -2, 0]], [.55, .75, .4], 4, W, { sz: 1.4, sy: .5 }); K.teeth([0, -1.7, -.6], [4, -1.7, -.6], 4, [0, -1, 0], .7, .25); K.teeth([0, -1.7, .6], [4, -1.7, .6], 4, [0, -1, 0], .7, .25);
    for (const s of [-1, 1]) { K.eye([0, -.2, s * 2.6], .5, H, s); b.loft([[1, 2.4, s * 2], [3, 1.4, s * 2.95], [5, 2, s * 2.3]], .14, 3, W); b.sheet([[-.6, -1, s * 2.3], [.8, -1.2, s * 2.3], [-1.8, -2.8, s * 4.2]], D, .25); }
    for (let i = 0; i < 6; i++) b.gem([-1 + b.rand() * 5.5, 3.4 + b.rand() * .5, b.rand() * 2.4 - 1.2], .36, W);
    b.lit(() => { for (let i = 0; i < 2; i++) b.move(M.slide([1.4 + i * 2.2, 0, 0], 'kick'), () => b.torus([6 + i * .5, 1, 0], X, 2.2 - i * .7, .24, 10, 3, H)); });
    for (const s of [-1, 1]) b.sheet([[-4.8, .4, s * 1.5], [-6, .5, s * 2.2], [-8.4, 1, s * 4.4], [-7.4, .6, s * 1.6], [-6.2, .4, s * .4]], C, .3);
    vents(b, K, side, C, H);
    return { muzzle: [6.6, 1, 0], length: 14 };
  };

  const generic = (b, K, cls, col) => {
    if (cls === 'bow') return bow(b, K, { up: [[0, 1.6], [2, 6], [-2, 11]], r: [.9, .7, .2], color: col, tipCol: col });
    if (cls === 'knuckle') { fist(b, K, col); b.gem([1, .4, 0], 2.4, col); return { muzzle: [3.6, 0, 0], length: 9 }; }
    K.grip(1); K.post(6, 1); K.tube([[-4, 1.6, 2.4], [10, 2, 2.4]], 7, col); K.core([2, 5, 0], 1.2, 0xffffff); return { muzzle: [10.6, 2.4, 0], support: [6, -.4, 0], length: 16 };
  };

  // ------------------------------------------------------------------------------------------------ the living model
  function makeMaterial(T, kind, opts) {
    let m;
    if (kind === 'glow') m = new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
    else m = new T.MeshLambertMaterial({ vertexColors: true, flatShading: true });
    if (kind === 'fist') {                                     // lit and unlit vertices in one draw
      m.onBeforeCompile = sh => {
        sh.vertexShader = 'attribute float aGlow;\nvarying float vArmGlow;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvArmGlow = aGlow;');
        sh.fragmentShader = 'varying float vArmGlow;\n' + sh.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight = mix(outgoingLight, diffuseColor.rgb, vArmGlow);\n#include <opaque_fragment>');
      };
      m.customProgramCacheKey = () => 'hushArmFist';
    }
    m.userData.hushArms = kind;
    return (opts.material && opts.material(kind, m)) || m;
  }

  // one mesh from one or two layers; `merge` puts both layers in one mesh and marks the lit vertices
  function meshesOf(T, b, opts, merge) {
    const out = [], L = b.layers;
    const sets = merge ? [{ kind: 'fist', src: [L[0], L[1]] }] : [{ kind: 'solid', src: [L[0]] }, { kind: 'glow', src: [L[1]] }];
    for (const s of sets) {
      const pos = [], col = [], part = [], w = [], glow = [];
      s.src.forEach((q, i) => { for (let v = 0; v < q.part.length; v++) { pos.push(q.pos[v * 3], q.pos[v * 3 + 1], q.pos[v * 3 + 2]); col.push(q.col[v * 3], q.col[v * 3 + 1], q.col[v * 3 + 2]); part.push(q.part[v]); w.push(q.w[v]); glow.push(merge ? i : s.kind === 'glow' ? 1 : 0); } });
      if (!part.length) continue;
      const g = new T.BufferGeometry(), attr = new T.BufferAttribute(new Float32Array(pos), 3); attr.setUsage(T.DynamicDrawUsage);
      g.setAttribute('position', attr); g.setAttribute('color', new T.BufferAttribute(new Float32Array(col), 3));
      if (merge) g.setAttribute('aGlow', new T.BufferAttribute(new Float32Array(glow), 1));
      g.computeVertexNormals(); g.computeBoundingSphere(); g.boundingSphere.radius *= 1.4;
      const mesh = new T.Mesh(g, makeMaterial(T, s.kind, opts)); mesh.name = s.kind; mesh.castShadow = s.kind !== 'glow';
      const moving = []; part.forEach((p, i) => { if (p >= 0) moving.push(i); });
      out.push({ mesh, attr, base: new Float32Array(pos), part, w, moving });
    }
    return out;
  }

  const tmp = { a: 0, t: [0, 0, 0], s: 1 };
  // p' = pivot + s * rot(axis, a) (p - pivot) + t
  function placed(P, A, x, y, z, out) {
    const p = P.p, ax = P.ax, dx = x - p[0], dy = y - p[1], dz = z - p[2], c = A.c, sn = A.sn, d = (ax[0] * dx + ax[1] * dy + ax[2] * dz) * (1 - c);
    out[0] = p[0] + A.s * (dx * c + (ax[1] * dz - ax[2] * dy) * sn + ax[0] * d) + A.t[0];
    out[1] = p[1] + A.s * (dy * c + (ax[2] * dx - ax[0] * dz) * sn + ax[1] * d) + A.t[1];
    out[2] = p[2] + A.s * (dz * c + (ax[0] * dy - ax[1] * dx) * sn + ax[2] * d) + A.t[2];
  }
  function animate(parts, meshes, st) {
    const A = parts.map(P => {
      tmp.a = 0; tmp.t[0] = tmp.t[1] = tmp.t[2] = 0; tmp.s = 1;
      if (P.string) tmp.a = P.sign * (st.draw * .2 - st.kick * .07);
      else if (P.arrow) { tmp.t[0] = -st.draw * P.drawLen; tmp.s = st.gone ? .001 : 1; }
      else P.f(st, tmp);
      return { c: Math.cos(tmp.a), sn: Math.sin(tmp.a), s: tmp.s, t: [tmp.t[0], tmp.t[1], tmp.t[2]] };
    });
    const out = [0, 0, 0];
    for (const m of meshes) {
      if (!m.moving.length) continue;
      const B = m.base, V = m.attr.array;
      for (const i of m.moving) {
        const k = m.part[i], P = parts[k], x = B[i * 3], y = B[i * 3 + 1], z = B[i * 3 + 2];
        placed(P, A[k], x, y, z, out);
        if (P.string) { const w = m.w[i]; out[0] = lerp(out[0], x - st.draw * P.drawLen + st.twang, w); out[1] = lerp(out[1], y, w); }
        V[i * 3] = out[0]; V[i * 3 + 1] = out[1]; V[i * 3 + 2] = out[2];
      }
      m.attr.needsUpdate = true;
    }
  }

  // how the weapon itself answers its own shot, by class: seconds of kick and of the slow open
  const FEEL = { blaster: { kick: .5, open: 1.3, back: 1.4, lift: .09 }, launcher: { kick: .55, open: 1.5, back: 1.3, lift: .06 }, bow: { kick: .4, open: .5, back: .3, lift: .03 }, knuckle: { kick: .3, open: .5, back: 0, lift: 0 }, rifle: { kick: .22, open: .7, back: 1.1, lift: .05 } };
  const kickCurve = (t, d) => t < 0 ? 0 : t < .04 ? t / .04 : Math.pow(clamp(1 - (t - .04) / d, 0, 1), 2);
  const openCurve = (t, d) => t < 0 ? 0 : t < .09 ? smooth(t / .09) : 1 - smooth((t - .09 - d * .25) / (d * .75));

  function build(T, id, opts) {
    opts = opts || {}; id = String(id);
    const row = rowOf(id), cls = row.cls, feel = FEEL[cls], fists = cls === 'knuckle';
    const group = new T.Group(); group.name = 'arm:' + id;
    const rigs = [], mk = (name) => { const o = new T.Object3D(); o.name = name; return o; };
    let spec = null, tris = 0, calls = 0, moving = 0;
    for (const side of fists ? [1, -1] : [1]) {
      const b = Builder(T, hashStr(id) ^ 0x7a31), K = Kit(b);
      const s = MAKE[id] ? MAKE[id](b, K, side) : generic(b, K, cls, parseInt(String(row.color).slice(1), 16));
      if (side < 0) for (const q of b.layers) {                // the left hand is the mirror of the right, where they are alike
        if (id === 'crabfist') break;
        for (let v = 0; v < q.pos.length; v += 9) { for (let k = 0; k < 3; k++) q.pos[v + k * 3 + 2] *= -1;
          for (const [arr, n] of [[q.pos, 3], [q.col, 3], [q.part, 1], [q.w, 1]]) { const o = v / 3 * n; for (let j = 0; j < n; j++) { const t = arr[o + n + j]; arr[o + n + j] = arr[o + 2 * n + j]; arr[o + 2 * n + j] = t; } } }
      }
      const parts = side < 0 && id !== 'crabfist' ? b.parts.map(P => mirrorPart(P)) : b.parts;
      const inner = new T.Group(); inner.name = fists ? (side > 0 ? 'right' : 'left') : 'body';
      const meshes = meshesOf(T, b, opts, fists); for (const m of meshes) { inner.add(m.mesh); tris += m.base.length / 9; calls++; moving += m.moving.length; }
      const muzzle = mk('muzzle'); muzzle.position.set(...s.muzzle); inner.add(muzzle);
      const holder = fists ? new T.Group() : inner;
      if (fists) { holder.name = side > 0 ? 'right' : 'left'; holder.position.z = side > 0 ? 0 : -7.5; holder.add(inner); }
      group.add(holder);
      rigs.push({ inner, holder, meshes, parts, muzzle, side });
      if (side > 0) spec = s;
    }
    const grip = mk('grip'), support = mk('support'); group.add(grip, support);
    const sup = fists ? [0, 0, -7.5] : spec.support; support.position.set(...sup);
    const main = rigs[0];
    const st = { time: 0, kick: 0, open: 0, charge: 0, draw: 0, reload: 0, spin: 0, twang: 0, gone: false };
    let clock = 0, t = -1, shots = 0, spin = 0, side = -1;
    function update(dt, s) {
      s = s || {}; dt = clamp(dt || 0, 0, .1); clock = s.time === undefined ? clock + dt : s.time; if (t >= 0) { t += dt; if (t > 3) t = -1; }
      const mine = kickCurve(t, feel.kick), kick = Math.max(mine, clamp(s.recoil || 0, 0, 1));
      spin += (shots - spin) * Math.min(1, dt * 7);
      st.time = clock; st.charge = clamp(s.charge || 0, 0, 1); st.draw = clamp(s.draw || 0, 0, 1); st.reload = clamp(s.reload || 0, 0, 1);
      st.spin = spin + (st.charge > 0 ? clock * st.charge * 1.5 : 0);
      st.twang = cls === 'bow' && t >= 0 ? Math.sin(t * 90) * .5 * Math.max(0, 1 - t / .3) : 0;
      st.gone = cls === 'bow' && t >= 0 && t < .3;
      for (const r of rigs) {
        const active = !fists || t < 0 || r.side === side;
        st.kick = active ? kick : 0;
        st.open = Math.max(active ? openCurve(t, feel.open) : 0, st.kick, st.charge * .45);
        animate(r.parts, r.meshes, st);
        for (const m of r.meshes) if (m.mesh.name === 'glow' && m.mesh.material.color) m.mesh.material.color.setScalar(.82 + st.charge * .5 + st.kick * .5 + Math.sin(clock * 3.1) * .1);
        if (!fists) { r.inner.position.x = -mine * feel.back; r.inner.rotation.z = mine * feel.lift; }
        else r.inner.position.x = st.kick * .6;
      }
      if (cls === 'bow') support.position.set(spec.support[0] - st.draw * 6, spec.support[1], 0);
    }
    function fire() { t = 0; shots++; side = -side; api.side = side > 0 ? 'right' : 'left'; api.muzzle = fists && side < 0 && rigs[1] ? rigs[1].muzzle : main.muzzle; }
    const api = {
      id, cls, hold: HOLD[cls], group, parts: { body: main.inner }, muzzle: main.muzzle, muzzles: rigs.map(r => r.muzzle), grip, support, length: spec.length, side: 'right', update, fire,
      info: { triangles: tris, calls, moving: moving / 3 | 0 },
      dispose() { for (const r of rigs) for (const m of r.meshes) { m.mesh.geometry.dispose(); m.mesh.material.dispose(); } if (group.parent) group.parent.remove(group); },
    };
    if (fists) { api.parts.right = rigs[0].holder; api.parts.left = rigs[1].holder; }
    update(0, { time: 0 });
    return api;
  }
  // a moving part seen in the mirror z -> -z
  function mirrorPart(P) {
    const p = [P.p[0], P.p[1], -P.p[2]], ax = [-P.ax[0], -P.ax[1], P.ax[2]];
    return { p, ax, f: (s, o) => { P.f(s, o); o.t[2] = -o.t[2]; } };
  }

  // ------------------------------------------------------------------------------------------------ the body taking the shot
  const POSE = {
    blaster: { kick: 1, lift: .38, lean: -.22, twist: .18, step: 3.2, rise: .06, hold: .08, back: .85, reload: [.5, 1.45] },
    launcher: { kick: .9, lift: .26, lean: -.16, twist: .3, step: 2.4, rise: .07, hold: .06, back: .95, reload: [.7, 2.0] },
    bow: { kick: .3, lift: .05, lean: .03, twist: -.12, step: .3, rise: .03, hold: .02, back: .35, reload: [.15, .55] },
    knuckle: { kick: .55, lift: .05, lean: .24, twist: .4, step: .6, rise: .08, hold: .03, back: .22, reload: [.24, .52] },
    rifle: { kick: .72, lift: .14, lean: -.08, twist: .1, step: 1.1, rise: .025, hold: .01, back: .34, reload: [.4, 1.05] },
  };
  let poseT = 1e9, poseN = 0;
  function pose(cls, t, n) {
    const P = POSE[cls] || POSE.blaster; t = Math.max(0, +t || 0);
    if (n === undefined) { if (t < poseT) poseN++; poseT = t; n = poseN; }
    const e = t < P.rise ? smooth(t / P.rise) : t < P.rise + P.hold ? 1 : Math.pow(clamp(1 - (t - P.rise - P.hold) / P.back, 0, 1), 2.4);
    // a little overshoot forward while the body finds its feet again
    const after = clamp((t - P.rise - P.hold - P.back * .45) / (P.back * .9), 0, 1), over = -Math.sin(after * PI) * .12;
    const r = P.reload, rl = t > r[0] && t < r[1] ? (t - r[0]) / (r[1] - r[0]) : 0;
    const bowDraw = t < .05 ? 1 - t / .05 : smooth((t - .35) / .55);
    return {
      recoil: clamp(P.kick * e, 0, 1), lift: P.lift * (e + over * .5), lean: P.lean * (e + over), twist: P.twist * (cls === 'knuckle' && n % 2 === 0 ? -1 : 1) * e, step: P.step * (t < P.rise ? smooth(t / P.rise) : Math.pow(clamp(1 - (t - P.rise) / (P.back * 1.5), 0, 1), 1.6)),
      draw: cls === 'bow' ? bowDraw : 0, punch: cls === 'knuckle' ? (t < P.rise ? smooth(t / P.rise) : 1 - smooth((t - P.rise - P.hold) / P.back)) : 0, side: n % 2 ? 'right' : 'left', reload: rl,
    };
  }

  // ------------------------------------------------------------------------------------------------ the shot in flight
  // see-through but not additive, so the shot's own colour holds over bright water
  const clearMat = (T, o) => new T.MeshBasicMaterial(Object.assign({ vertexColors: true, transparent: true, depthWrite: false, side: T.DoubleSide, toneMapped: false, fog: false }, o));
  function shot(T, id) {
    const row = rowOf(String(id)), cls = row.cls, fx = row.effect, h = hashStr(String(id)), rand = rng(h);
    const b = Builder(T, h), K = Kit(b);
    const col = new T.Color(row.shot), body = new T.Color(row.color), lite = col.clone().lerp(new T.Color(1, 1, 1), .28);
    const C = [col.r, col.g, col.b], B = [body.r, body.g, body.b], L = [lite.r, lite.g, lite.b];
    const size = cls === 'blaster' ? 2.3 : cls === 'launcher' ? 2 : cls === 'knuckle' ? 1.8 : 1.2;
    // the thing itself, by class
    if (cls === 'bow') { K.tube([[-8, .34], [0, .34]], 4, B); for (const s of [[0, 1], [0, -1], [1, 0], [-1, 0]]) b.sheet([[-8, 0, 0], [-7.4, s[0] * 1.7, s[1] * 1.7], [-5.4, s[0] * 1.4, s[1] * 1.4], [-4.6, 0, 0]], C, .1); b.loft([[-.6, 0, 0], [.6, 0, 0], [3.4, 0, 0]], [.4, 1.2, 0], 4, L); }
    else if (cls === 'rifle') { b.loft([[-5, 0, 0], [-1, 0, 0], [1.6, 0, 0], [4, 0, 0]], [0, .8, .7, 0], 5, L); b.loft([[-7, 0, 0], [-3, 0, 0]], [0, .5], 4, C); }
    else if (cls === 'knuckle') { for (let j = 0; j < 2; j++) { const path = [], r = []; for (let i = 0; i <= 8; i++) { const a = -1.5 + 3 * i / 8; path.push([Math.cos(a) * 3.2 - 2 - j * 2.6, Math.sin(a) * (.8 + j * .5), Math.sin(a) * (3.6 - j)]); r.push(.85 * Math.cos(a * .95) * (1 - j * .35)); } b.loft(path, r, 4, j ? C : L); } for (let i = -1; i <= 1; i++) b.gem([1.6 - Math.abs(i), 0, i * 1.3], .8, C, [1.5, 1, 1]); }
    else if (cls === 'launcher') { b.loft([[-2.8, 0, 0], [-1.4, 0, 0], [1.4, 0, 0], [3.2, 0, 0]], [.7, 1.5, 1.4, 0], 7, (i, k) => k % 2 ? B : C); for (let i = 0; i < 3; i++) { const a = i / 3 * TAU; b.sheet([[-2.4, 0, 0], [-4, Math.cos(a) * 2.6, Math.sin(a) * 2.6], [-.8, Math.cos(a) * 1.2, Math.sin(a) * 1.2]], B, .2); } b.gem([1.8, 0, 0], 1, L); }
    else { b.gem([0, 0, 0], size, L); b.torus([-.3, 0, 0], X, size * 1.15, .36, 8, 3, C); }
    // and what its effect hangs on it
    const ring = (n, fn) => { for (let i = 0; i < n; i++) { const a = i / n * TAU + rand(); fn(i, Math.cos(a), Math.sin(a)); } };
    const s = size;
    if (fx === 'fire') { ring(5, (i, c, sn) => b.spike([0, c * s * .7, sn * s * .7], [-s * (3 + rand() * 2.4), c * s * 1.3, sn * s * 1.3], s * .55, i % 2 ? C : [1, .25, .05])); b.gem([.3, 0, 0], s * .9, L); }
    else if (fx === 'frost') ring(6, (i, c, sn) => b.loft([[0, c * s * .5, sn * s * .5], [(i % 2 ? -1 : .7) * s, c * s * 1.7, sn * s * 1.7], [(i % 2 ? -2.4 : 1.4) * s, c * s * 2.3, sn * s * 2.3]], [s * .28, s * .34, 0], 4, i % 2 ? L : C));
    else if (fx === 'spines') ring(9, (i, c, sn) => { const x = (i % 3 - 1) * .8; b.spike([x * s * .4, c * s * .6, sn * s * .6], [x * s * 2, c * s * 2.4, sn * s * 2.4], s * .25, i % 2 ? B : C); });
    else if (fx === 'spark' || fx === 'shock') ring(fx === 'shock' ? 4 : 3, (i, c, sn) => b.loft([[0, 0, 0], [-s, c * s * 1.6, sn * s * 1.6], [-s * 1.3, c * s * .9 + sn * s * .5, sn * s * .9 - c * s * .5], [-s * 3, c * s * 2.2, sn * s * 2.2]], [.3, .25, .2, 0], 3, L));
    else if (fx === 'quake') ring(6, (i, c, sn) => b.gem([-s * (.4 + rand()), c * s * 1.5, sn * s * 1.5], s * (.3 + rand() * .35), i % 2 ? B : C));
    else if (fx === 'water' || fx === 'bubble') ring(6, (i, c, sn) => b.gem([-s * (1 + i * .7), c * s * (.7 + rand()), sn * s * (.7 + rand())], s * (.25 + rand() * .35), i % 2 ? C : L, [fx === 'water' ? 1.9 : 1, 1, 1]));
    else if (fx === 'ink') ring(5, (i, c, sn) => b.loft([[0, c * s * .7, sn * s * .7], [-s * 2, c * s * 1.2, sn * s * 1.2], [-s * 4, c * s * .6, sn * s * .6]], [s * .6, s * .35, 0], 4, i % 2 ? B : C));
    else if (fx === 'spore') ring(7, (i, c, sn) => { const e = [-s * (i % 3), c * s * 2, sn * s * 2]; b.loft([[0, 0, 0], e], .14, 3, B); b.gem(e, s * .42, i % 2 ? C : L); });
    else if (fx === 'void') { for (const ax of [[1, .7, 0], [1, -.7, .4], [.3, 0, 1]]) b.torus([0, 0, 0], ax, s * 1.8, .28, 10, 3, C); b.gem([.5, 0, 0], s * .75, [.02, 0, .04]); }
    else if (fx === 'glow') ring(5, (i, c, sn) => b.gem([-i * s * .5, c * s * 1.8, sn * s * 1.8], s * .34, L, [1, 1, 1]));
    else if (fx === 'dust') ring(8, (i, c, sn) => b.gem([-s * (.5 + rand() * 2.4), c * s * (.6 + rand()), sn * s * (.6 + rand())], s * .3, i % 2 ? C : B));
    else ring(4, (i, c, sn) => b.spike([0, c * s, sn * s], [-s * 1.4, c * s * 2, sn * s * 2], s * .3, C));   // pop
    const mergePos = b.layers[0].pos.concat(b.layers[1].pos), mergeCol = b.layers[0].col.concat(b.layers[1].col);
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(mergePos), 3)); g.setAttribute('color', new T.BufferAttribute(new Float32Array(mergeCol), 3));
    const head = new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false, fog: false, side: T.DoubleSide })); head.name = 'shot';
    // the trail: two crossed tapering ribbons behind, fading out
    const N = 8, len = cls === 'rifle' ? 26 : cls === 'bow' ? 18 : cls === 'knuckle' ? 9 : 15, wid = size * (cls === 'rifle' ? .7 : cls === 'bow' ? .6 : 1.3);
    const tp = new Float32Array(N * 2 * 2 * 3), tcol = new Float32Array(N * 2 * 2 * 4), idx = [];
    for (let r = 0; r < 2; r++) for (let i = 0; i < N; i++) { const f = i / (N - 1), c = Math.pow(1 - f, 1.4) * .8; for (let q = 0; q < 2; q++) { const v = (r * N + i) * 2 + q; tcol.set([col.r, col.g, col.b, c], v * 4); } if (i < N - 1) { const v = (r * N + i) * 2; idx.push(v, v + 1, v + 2, v + 1, v + 3, v + 2); } }
    const tg = new T.BufferGeometry(); tg.setAttribute('position', new T.BufferAttribute(tp, 3).setUsage(T.DynamicDrawUsage)); tg.setAttribute('color', new T.BufferAttribute(tcol, 4)); tg.setIndex(idx);
    const trail = new T.Mesh(tg, clearMat(T)); trail.name = 'trail'; trail.frustumCulled = false;
    const group = new T.Group(), inner = new T.Group(); group.name = 'armShot:' + id; inner.add(head, trail); group.add(inner);
    const wav = { ink: [1.1, .5], void: [.9, .9], spore: [.7, .7], glow: [.6, .4], water: [.4, .3], shock: [1, .15], spark: [.5, .1], bubble: [.6, .6] }[fx] || [.12, .5];
    const rolls = cls === 'bow' || cls === 'rifle' ? 7 : cls === 'knuckle' ? 0 : fx === 'fire' || fx === 'void' ? 9 : 4;
    const from = new T.Vector3(1, 0, 0), to = new T.Vector3();
    let clock = 0;
    function update(dt, st) {
      st = st || {}; clock = st.time === undefined ? clock + (dt || 0) : st.time;
      if (st.dir) { to.set(st.dir[0], st.dir[1], st.dir[2]).normalize(); inner.quaternion.setFromUnitVectors(from, to); }
      head.rotation.x = clock * rolls; const pulse = fx === 'glow' || fx === 'void' || fx === 'bubble' ? 1 + Math.sin(clock * 18) * .1 : 1; head.scale.set(1, pulse, pulse);
      for (let r = 0; r < 2; r++) for (let i = 0; i < N; i++) {
        const f = i / (N - 1), x = -size * .5 - f * len, off = Math.sin(clock * 22 - i * 1.5) * wav[0] * f * size + (fx === 'shock' || fx === 'spark' ? (i % 2 ? 1 : -1) * f * size * .7 : 0), w = wid * (1 - f * .9);
        const v = (r * N + i) * 2, cy = r ? 0 : 1, cz = r ? 1 : 0;
        tp.set([x, off * cz - w * cy, off * cy - w * cz], v * 3); tp.set([x, off * cz + w * cy, off * cy + w * cz], v * 3 + 3);
      }
      tg.attributes.position.needsUpdate = true;
    }
    update(0, { time: 0 });
    return { group, update, info: { triangles: mergePos.length / 9 + idx.length / 3, calls: 2 }, dispose() { g.dispose(); tg.dispose(); head.material.dispose(); trail.material.dispose(); if (group.parent) group.parent.remove(group); } };
  }

  // ------------------------------------------------------------------------------------------------ flashes and blasts
  // soft camera-facing cards, instanced: offset, size, colour+alpha, spin
  function cards(T, max, additive) {
    const g = new T.InstancedBufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    const at = new Float32Array(max * 4), rgba = new Float32Array(max * 4);
    const A = new T.InstancedBufferAttribute(at, 4), C = new T.InstancedBufferAttribute(rgba, 4); A.setUsage(T.DynamicDrawUsage); C.setUsage(T.DynamicDrawUsage); g.setAttribute('aAt', A); g.setAttribute('aCol', C); g.instanceCount = max;
    const m = new T.ShaderMaterial({
      transparent: true, depthWrite: false, blending: additive ? T.CustomBlending : T.NormalBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor,
      vertexShader: 'attribute vec4 aAt; attribute vec4 aCol; varying vec2 vQ; varying vec4 vC; varying float vS;\n' +
        'void main(){ vQ = position.xy; vC = aCol; vS = fract(float(gl_InstanceID) * 0.618) * 6.28; vec4 mv = modelViewMatrix * vec4(aAt.xyz, 1.0); mv.xy += position.xy * aAt.w; gl_Position = projectionMatrix * mv; }',
      fragmentShader: 'varying vec2 vQ; varying vec4 vC; varying float vS;\n' +
        'void main(){ float r = length(vQ); float a = atan(vQ.y, vQ.x); r *= 1.0 + 0.13 * sin(a * 3.0 + vS) + 0.08 * sin(a * 5.0 - vS * 2.0);\n' +
        ' float k = 1.0 - smoothstep(' + (additive ? '0.0' : '0.25') + ', 1.0, r); if (k * vC.a < 0.004) discard;\n' +
        ' vec3 c = vC.rgb' + (additive ? '' : ' * (0.92 + 0.16 * vQ.y)') + '; gl_FragColor = vec4(c, k * vC.a);\n#include <colorspace_fragment>\n' + (additive ? ' gl_FragColor = vec4(gl_FragColor.rgb * gl_FragColor.a, gl_FragColor.a * 0.6);\n' : '') + '}',
    });
    const mesh = new T.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = additive ? 22 : 21;
    return { mesh, at, rgba, A, C, max };
  }
  // faceted bits (chunks, ice, drops, spines, embers): one instanced solid
  function bits(T, max) {
    const v = [[1, 0, 0], [-.5, .6, 0], [-.5, -.3, .55], [-.5, -.3, -.55]], pos = [], col = [];
    [[0, 1, 2, 1], [0, 3, 1, .82], [0, 2, 3, .62], [1, 3, 2, .72]].forEach(f => { for (let i = 0; i < 3; i++) { pos.push(...v[f[i]]); col.push(f[3], f[3], f[3]); } });
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('color', new T.BufferAttribute(new Float32Array(col), 3));
    const mesh = new T.InstancedMesh(g, new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide, toneMapped: false }), max); mesh.frustumCulled = false; mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    const white = new T.Color(1, 1, 1); for (let i = 0; i < max; i++) mesh.setColorAt(i, white);
    return { mesh, max };
  }

  // What each effect throws. Every entry: [layer, count, options]
  //   layer 'puff' (soft, covers) | 'fire' (soft, adds) | 'bit' (solid piece) | 'ring' | 'arc'
  //   o: col [..colours], speed [min,max], up, grav, drag, size [start,end], life [min,max], a (alpha), cone (0 along dir .. 1 every way),
  //      delay, spread (start radius), in (flies inward), long (stretch of a bit)
  const FX = {
    pop:    s => [['fire', 3, { col: ['#ffffff', s], speed: [0, 4], size: [3, 7], life: [.1, .18], a: .9 }], ['bit', 16, { col: [s, '#ffffff', 'body'], speed: [20, 45], grav: 50, size: [1.5, .4], life: [.3, .6] }], ['puff', 9, { col: ['#f4f0e0', '#d8e0c0'], speed: [6, 16], drag: 4, size: [1.6, 4.6], life: [.45, .8], a: .65 }], ['ring', 1, { col: [s], size: [2, 14], life: [.3, .3] }]],
    spark:  s => [['fire', 3, { col: ['#ffffff', s], speed: [0, 2], size: [2.6, 6], life: [.08, .16], a: 1 }], ['bit', 24, { col: [s, '#ffffff'], speed: [30, 80], grav: 40, size: [1.3, .2], long: 3.5, life: [.18, .5], cone: .7 }], ['puff', 4, { col: ['#c8c8cc'], speed: [3, 8], drag: 3, up: 6, size: [1, 3], life: [.4, .7], a: .35 }], ['arc', 4, { col: [s], size: [3, 8], life: [.14, .14] }]],
    bubble: s => [['fire', 14, { col: [s, '#ffffff'], speed: [8, 22], drag: 3, up: 8, size: [2, 3.8], life: [.4, .95], a: .85, spread: 4 }], ['puff', 10, { col: ['#e8f8ff', s], speed: [8, 20], drag: 4, size: [2, 5], life: [.3, .6], a: .4 }], ['ring', 2, { col: [s, '#ffffff'], size: [1, 13], life: [.4, .6], delay: .12 }]],
    quake:  s => [['fire', 2, { col: [s], speed: [0, 2], size: [4, 9], life: [.12, .2], a: .9 }], ['bit', 20, { col: ['#8a7a62', '#6a5a48', '#b0a088', 'body'], speed: [14, 34], up: 26, grav: 90, size: [1.9, 1.2], life: [.55, .9] }], ['puff', 18, { col: ['#b8a584', '#988870', '#d0c0a0'], speed: [14, 30], drag: 3.6, up: 3, size: [2.4, 6.5], life: [.7, 1.2], a: .7, flat: .2 }], ['ring', 2, { col: [s, '#c8b890'], size: [2, 26], life: [.4, .65], delay: .08, ground: 1 }]],
    dust:   s => [['fire', 2, { col: ['#fff6e0'], speed: [0, 2], size: [3, 8], life: [.1, .18], a: .8 }], ['puff', 30, { col: ['#f4eee0', '#d8ccb4', '#ffffff'], speed: [6, 26], drag: 3.2, up: 4, size: [2, 7.5], life: [.8, 1.6], a: .72, spread: 2 }], ['bit', 10, { col: ['#e8e0d0', 'body'], speed: [18, 34], up: 14, grav: 60, size: [.9, .3], life: [.4, .8] }], ['ring', 1, { col: [s], size: [2, 18], life: [.45, .45], ground: 1 }]],
    spore:  s => [['fire', 26, { col: [s, '#f0ffb0', '#8ad850'], speed: [5, 22], drag: 2.6, up: 5, grav: -3, size: [.9, .5], life: [.7, 1.5], a: .9, spread: 2.5, wob: 9 }], ['puff', 14, { col: ['#8aaa48', '#b8c870', '#6a8838'], speed: [4, 15], drag: 3, up: 3, size: [2, 6], life: [.9, 1.5], a: .5 }], ['bit', 8, { col: ['#5a7a2a', s], speed: [14, 28], up: 12, grav: 45, size: [1, .4], life: [.4, .8] }]],
    shock:  s => [['fire', 4, { col: ['#ffffff', s], speed: [0, 2], size: [4, 10], life: [.08, .18], a: 1 }], ['arc', 10, { col: [s, '#ffffff'], size: [6, 18], life: [.16, .34] }], ['ring', 2, { col: ['#ffffff', s], size: [2, 22], life: [.22, .4], delay: .06 }], ['bit', 14, { col: [s, '#ffffff'], speed: [30, 60], size: [.6, .1], long: 4, life: [.15, .35] }], ['puff', 6, { col: ['#aab4c4'], speed: [4, 10], drag: 3, up: 5, size: [1.4, 4], life: [.5, .9], a: .35 }]],
    glow:   s => [['fire', 5, { col: [s, '#ffffff'], speed: [0, 3], size: [4, 11], life: [.2, .45], a: .8 }], ['fire', 22, { col: [s, '#ffffff'], speed: [10, 30], drag: 2.8, up: 3, size: [1.2, .3], life: [.6, 1.3], a: 1, wob: 6 }], ['ring', 3, { col: [s], size: [2, 20], life: [.45, .6], delay: .11 }], ['bit', 8, { col: [s], speed: [20, 36], size: [.8, .2], long: 2.5, life: [.3, .5] }]],
    ink:    s => [['puff', 22, { col: ['#1c0e34', '#2e1a52', '#4a2a7a'], speed: [6, 24], drag: 4.5, up: 2, size: [2, 6.5], life: [.7, 1.3], a: .92, spread: 1.5 }], ['bit', 22, { col: ['#24123e', '#3a2060'], speed: [20, 42], up: 16, grav: 75, size: [1.2, .7], long: 1.8, life: [.45, .8] }], ['fire', 6, { col: [s], speed: [3, 10], size: [1.6, 3], life: [.2, .45], a: .7 }], ['ring', 1, { col: ['#6a3ab8'], size: [2, 15], life: [.45, .45], ground: 1 }]],
    spines: s => [['fire', 2, { col: [s], speed: [0, 2], size: [3, 7], life: [.1, .2], a: .9 }], ['bit', 30, { col: ['#3a2048', '#e8d0a0', s], speed: [32, 58], grav: 34, size: [2, 1.6], long: 2.6, life: [.35, .7] }], ['puff', 8, { col: ['#8a6a9a', '#c0a8c8'], speed: [6, 14], drag: 4, size: [1.6, 4.2], life: [.5, .8], a: .45 }], ['ring', 1, { col: [s], size: [2, 14], life: [.3, .3] }]],
    water:  s => [['bit', 30, { col: [s, '#e8f8ff', '#4a90d8'], speed: [8, 24], up: 30, grav: 85, size: [1, .5], long: 2.4, life: [.45, .85], cone: 1 }], ['bit', 14, { col: ['#e8f8ff', s], speed: [16, 20], up: 22, grav: 80, size: [1.6, .6], long: 2, life: [.45, .6], crown: 1 }], ['puff', 16, { col: ['#e0f2fc', '#b0d8f0'], speed: [8, 22], drag: 4, up: 9, grav: 16, size: [1.6, 5], life: [.45, .9], a: .65 }], ['ring', 2, { col: ['#e8f8ff', s], size: [2, 19], life: [.45, .7], delay: .14, ground: 1 }], ['fire', 2, { col: [s], speed: [0, 1], size: [3, 7], life: [.12, .2], a: .7 }]],
    frost:  s => [['fire', 3, { col: ['#ffffff', s], speed: [0, 2], size: [4, 9], life: [.1, .24], a: .9 }], ['bit', 22, { col: ['#ffffff', s, '#8ac0f0'], speed: [16, 40], up: 8, grav: 48, size: [2, 1], long: 2.6, life: [.45, .95] }], ['puff', 18, { col: ['#eaf8ff', '#c0e0f8'], speed: [6, 18], drag: 3.4, grav: 4, size: [2.2, 6], life: [.8, 1.4], a: .55, flat: .35 }], ['ring', 1, { col: [s], size: [2, 18], life: [.4, .4], ground: 1 }]],
    fire:   s => [['fire', 3, { col: ['#fff4c0'], speed: [0, 3], size: [4, 10], life: [.1, .2], a: 1 }], ['fire', 24, { col: ['#ffd050', '#ff7a18', '#e8380c', s], speed: [8, 28], drag: 4, up: 8, grav: -16, size: [2.6, 5], life: [.3, .7], a: .72, spread: 1 }], ['puff', 12, { col: ['#3a302c', '#54463e'], speed: [4, 14], drag: 3, up: 9, grav: -6, size: [2, 7], life: [.8, 1.5], a: .55, delay: .14 }], ['bit', 20, { col: ['#ffb030', '#ff5a10', '#ffe080'], speed: [18, 45], up: 14, grav: 40, size: [.75, .15], long: 2, life: [.45, 1], wob: 6 }], ['ring', 1, { col: ['#ff8a20'], size: [3, 19], life: [.32, .32] }]],
    void:   s => [['bit', 26, { col: [s, '#ffffff', '#2a0838'], speed: [34, 60], size: [.3, 1.2], long: 4, life: [.22, .32], in: 1 }], ['puff', 10, { col: ['#14061e', '#30104a'], speed: [20, 34], size: [6, 1], life: [.26, .34], a: .9, in: 1 }], ['ring', 2, { col: [s], size: [20, 1], life: [.3, .3], delay: .05 }], ['puff', 1, { col: ['#0a0210'], speed: [0, 0], size: [2, 7], life: [.35, .35], a: 1, delay: .27 }], ['fire', 4, { col: [s, '#ffffff'], speed: [0, 3], size: [3, 13], life: [.2, .34], a: 1, delay: .34 }], ['ring', 2, { col: ['#ffffff', s], size: [2, 24], life: [.35, .5], delay: .36 }], ['bit', 18, { col: [s], speed: [20, 44], size: [1.1, .1], long: 3, life: [.3, .6], delay: .36 }]],
  };

  function burst(T, id, kind) {
    const row = rowOf(String(id)), muzzle = kind === 'muzzle', cls = row.cls;
    const recipe = (FX[row.effect] || FX.pop)(row.shot);
    const heft = cls === 'blaster' ? 1.3 : cls === 'launcher' ? 1.25 : cls === 'rifle' ? .85 : cls === 'bow' ? .75 : .9;
    const scale = muzzle ? heft * (cls === 'bow' || cls === 'knuckle' ? .42 : .55) : heft, speedUp = muzzle ? 1.7 : 1;
    const want = { puff: 0, fire: 0, bit: 0, ring: 0, arc: 0 };
    const used = muzzle ? recipe.filter(e => !(e[2].in || e[2].crown || (e[0] === 'ring' && e[2].ground))) : recipe;
    const items = used.map(e => { const n = muzzle && e[0] !== 'ring' ? Math.max(1, Math.round(e[1] * .6)) : muzzle ? 1 : e[1]; want[e[0]] += n; return { layer: e[0], n, o: e[2], first: want[e[0]] - n }; });
    if (muzzle) { want.fire += 2; items.push({ layer: 'fire', n: 2, first: want.fire - 2, o: { col: [row.shot], speed: [6, 22], size: [5, 9], life: [.08, .13], a: .9, cone: 0 } }); }
    const group = new T.Group(); group.name = 'armBurst:' + id + ':' + (muzzle ? 'muzzle' : 'impact'); group.visible = false;
    const puffs = want.puff ? cards(T, want.puff, false) : null, fires = want.fire ? cards(T, want.fire, true) : null, solid = want.bit ? bits(T, want.bit) : null;
    for (const q of [puffs, fires, solid]) if (q) group.add(q.mesh);
    // rings: one shared geometry, one mesh each
    let ringGeo = null; const rings = [];
    if (want.ring) { ringGeo = new T.RingGeometry(.88, 1, 32, 1); const p = ringGeo.attributes.position, c = new Float32Array(p.count * 4); for (let i = 0; i < p.count; i++) c.set([1, 1, 1, Math.hypot(p.getX(i), p.getY(i)) > .94 ? 1 : .1], i * 4); ringGeo.setAttribute('color', new T.BufferAttribute(c, 4));
      for (let i = 0; i < want.ring; i++) { const m = new T.Mesh(ringGeo, clearMat(T)); m.renderOrder = 20; group.add(m); rings.push(m); } }
    let arcs = null;
    if (want.arc) { const S = 6, pos = new Float32Array(want.arc * S * 6 * 3), col = new Float32Array(want.arc * S * 6 * 3), g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3).setUsage(T.DynamicDrawUsage)); g.setAttribute('color', new T.BufferAttribute(col, 3).setUsage(T.DynamicDrawUsage));
      const mesh = new T.Mesh(g, clearMat(T)); mesh.frustumCulled = false; mesh.renderOrder = 23; group.add(mesh); arcs = { mesh, pos, col, g, S }; }
    const parts = [], col = new T.Color(), mat = new T.Matrix4(), q = new T.Quaternion(), v = new T.Vector3(), sc = new T.Vector3(), ax = new T.Vector3(1, 0, 0), Zv = new T.Vector3(0, 0, 1);
    const R = () => Math.random();
    let clock = 0, total = 0, dir = [1, 0, 0];
    const api = { group, done: true, kind: muzzle ? 'muzzle' : 'impact', effect: row.effect, start, update, dispose };
    const colorOf = c => c === 'body' ? row.color : c;
    function unit() { const z = R() * 2 - 1, a = R() * TAU, r = Math.sqrt(1 - z * z); return [r * Math.cos(a), z, r * Math.sin(a)]; }
    function start(p) {
      p = p || {}; const at = p.at || [0, 0, 0]; dir = norm(p.dir || [1, 0, 0]); group.position.set(at[0], at[1], at[2]); parts.length = 0; clock = 0; total = 0; api.done = false; group.visible = true;
      for (const it of items) {
        const o = it.o;
        for (let i = 0; i < it.n; i++) {
          const P = { layer: it.layer, i: it.first + i, o, delay: (muzzle ? .4 : 1) * (it.layer !== 'ring' ? o.delay || 0 : o.delay > .2 ? o.delay + i * .06 : (o.delay || 0) * i), life: lerp(o.life[0], o.life[1], it.layer === 'ring' ? i / Math.max(1, it.n - 1) : R()) * (muzzle ? .65 : 1), col: col.set(colorOf(o.col[(it.layer === 'ring' ? i : (R() * o.col.length) | 0) % o.col.length])).toArray() };
          if (it.layer === 'arc') P.seed = (R() * 1e6) | 0;
          let u = unit(); const sp = o.speed ? lerp(o.speed[0], o.speed[1], R()) * scale * speedUp : 0;
          if (o.crown) { const a = i / it.n * TAU; u = [Math.cos(a), 0, Math.sin(a)]; }
          if (muzzle) u = norm(add(dir, mul(u, o.cone === 0 ? .15 : .55)));
          else if (!o.crown && !o.in) { if (u[1] < -.2) u[1] = -u[1]; if (o.flat) u = norm([u[0], u[1] * o.flat, u[2]]); if (o.cone !== undefined && o.cone < 1) u = norm(add(u, mul(dir, -(1 - o.cone)))); }
          const spread = (o.spread || 0) * scale;
          P.p = [u[0] * spread * R(), u[1] * spread * R(), u[2] * spread * R()];
          if (o.in) { const far = sp * P.life; P.p = mul(u, far); P.v = mul(u, -sp); } else P.v = [u[0] * sp, u[1] * sp + (o.up || 0) * scale * (muzzle ? .2 : 1) * (.5 + R() * .8), u[2] * sp];
          P.phase = R() * TAU; parts.push(P); total = Math.max(total, P.delay + P.life);
        }
      }
      update(0);
    }
    function update(dt) {
      if (api.done) return; dt = clamp(dt || 0, 0, .05); clock += dt;
      for (const P of parts) {
        const o = P.o, age = clock - P.delay, k = age / P.life, live = age >= 0 && k < 1, i = P.i;
        if (live && P.v) {
          const d = Math.exp(-(o.drag || 0) * dt); P.v[0] *= d; P.v[1] = P.v[1] * d - (o.grav || 0) * scale * dt; P.v[2] *= d;
          if (o.wob) { P.v[0] += Math.sin(clock * 9 + P.phase) * o.wob * dt * 6; P.v[2] += Math.cos(clock * 7 + P.phase) * o.wob * dt * 6; }
          P.p[0] += P.v[0] * dt; P.p[1] += P.v[1] * dt; P.p[2] += P.v[2] * dt;
        }
        const size = live && o.size ? lerp(o.size[0], o.size[1], P.layer === 'bit' ? k : 1 - Math.pow(1 - k, 2.2)) * scale * (muzzle && P.layer === 'bit' ? 1.5 : 1) : 0;
        if (P.layer === 'puff' || P.layer === 'fire') {
          const C = P.layer === 'puff' ? puffs : fires, fade = live ? Math.min(1, k / .12 + .35) * Math.pow(1 - k, P.layer === 'puff' ? 1.2 : 1.1) : 0, dk = P.layer === 'puff' ? 1 - k * .2 : 1;
          C.at.set([P.p[0], P.p[1], P.p[2], size], i * 4); C.rgba.set([P.col[0] * dk, P.col[1] * dk, P.col[2] * dk, (o.a || 1) * fade], i * 4);
        } else if (P.layer === 'bit') {
          const len = Math.hypot(P.v[0], P.v[1], P.v[2]); v.set(P.v[0], P.v[1], P.v[2]); if (len > .01) q.setFromUnitVectors(ax, v.divideScalar(len)); else q.identity();
          const long = o.long || 1; sc.set(size * long, size, size); v.set(P.p[0], P.p[1], P.p[2]); mat.compose(v, q, sc); solid.mesh.setMatrixAt(i, mat); solid.mesh.setColorAt(i, col.setRGB(P.col[0], P.col[1], P.col[2]));
        } else if (P.layer === 'ring') {
          const m = rings[i]; m.visible = live; if (!live) continue;
          m.scale.setScalar(Math.max(.01, lerp(o.size[0], o.size[1], 1 - Math.pow(1 - k, 2.6)) * scale));
          if (muzzle) m.quaternion.setFromUnitVectors(Zv, v.set(dir[0], dir[1], dir[2])); else m.rotation.set(-PI / 2, 0, 0);
          m.material.color.setRGB(P.col[0], P.col[1], P.col[2]); m.material.opacity = Math.pow(1 - k, 1.3) * .85;
        } else {                                               // forked arcs, redrawn jagged every frame
          const S = arcs.S, r = rng(P.seed + ((clock * 30) | 0)), d = rng(P.seed), z = d() * 2 - 1, a = d() * TAU, s = Math.sqrt(1 - z * z);
          let e = [s * Math.cos(a), Math.abs(z) * .7, s * Math.sin(a)]; if (muzzle) e = norm(add(dir, mul(e, .7)));
          const reach = live ? lerp(o.size[0], o.size[1], R() * .2 + d() * .8) * scale : 0, side = norm(cross(e, [0, 1, .2])), f = live ? 1 - k * k : 0;
          let prev = [0, 0, 0];
          for (let j = 0; j < S; j++) {
            const t = (j + 1) / S, jit = j < S - 1 ? reach * .16 : 0, next = [e[0] * reach * t + (r() - .5) * jit * 2, e[1] * reach * t + (r() - .5) * jit * 2, e[2] * reach * t + (r() - .5) * jit * 2];
            const w0 = mul(side, .55 * scale * (1 - j / S) * f), w1 = mul(side, .55 * scale * (1 - t) * f), at = (i * S + j) * 18;
            arcs.pos.set([...add(prev, w0), ...sub(prev, w0), ...add(next, w1), ...sub(prev, w0), ...sub(next, w1), ...add(next, w1)], at);
            for (let n = 0; n < 6; n++) arcs.col.set([P.col[0], P.col[1], P.col[2]], at + n * 3);
            prev = next;
          }
        }
      }
      for (const C of [puffs, fires]) if (C) { C.A.needsUpdate = true; C.C.needsUpdate = true; }
      if (solid) { solid.mesh.instanceMatrix.needsUpdate = true; solid.mesh.instanceColor.needsUpdate = true; }
      if (arcs) { arcs.g.attributes.position.needsUpdate = true; arcs.g.attributes.color.needsUpdate = true; }
      if (clock > total) { api.done = true; group.visible = false; }
    }
    function dispose() { group.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); if (ringGeo) ringGeo.dispose(); if (solid) solid.mesh.dispose(); if (group.parent) group.parent.remove(group); }
    return api;
  }

  const api = { list, ids: list.map(r => r.id), has: id => !!MAKE[id], build, pose, shot, burst };
  if (typeof globalThis !== 'undefined') globalThis.HushArms = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
