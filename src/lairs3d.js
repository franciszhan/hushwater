// Hushwater: boss lairs and weather. Set pieces the boat comes upon by chance, and what falls from the sky.
// HushLairs.build(T, kind, seed, material) -> { group, kind, radius, mood, update(dt, time, info), dispose() }
//   kind: one of HushLairs.kinds. material: optional hook m => m that every solid (lit) material is passed through.
//   mood: { tint: [r,g,b], fog: [r,g,b] | null, fogAmount, weather, dread }.  info: { near, awake, slain } (all optional).
//   Water is y = 0. The middle 120 units of every lair are left as open water for what sleeps there; +z is the way in.
// HushWeather.create(T) -> { group, update(dt, { focus, kind, amount, wind, time }), flash, dispose() }
(() => {
  'use strict';
  const TAU = Math.PI * 2, PI = Math.PI;
  const rng = seed => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const MOODS = {
    gate:        { radius: 620, tint: [1.04, .97, .95], fog: null, fogAmount: 0, weather: 'mist', dread: .7 },
    watchers:    { radius: 330, tint: [1.03, 1, .93], fog: null, fogAmount: 0, weather: 'fireflies', dread: .3 },
    hydranest:   { radius: 400, tint: [.9, 1.03, .84], fog: [.13, .2, .13], fogAmount: .4, weather: 'mist', dread: .85 },
    reefthrone:  { radius: 420, tint: [1.07, .97, .96], fog: null, fogAmount: 0, weather: 'clear', dread: .5 },
    hearthisle:  { radius: 430, tint: [.93, .95, 1.1], fog: [.14, .17, .34], fogAmount: .35, weather: 'fireflies', dread: .35 },
    spiralpit:   { radius: 420, tint: [.95, .92, 1.12], fog: [.17, .13, .3], fogAmount: .35, weather: 'mist', dread: .75 },
    lilycourt:   { radius: 430, tint: [.92, 1.07, .92], fog: [.08, .2, .12], fogAmount: .3, weather: 'fireflies', dread: .4 },
    walkerfield: { radius: 440, tint: [.97, 1, 1.06], fog: [.84, .9, .95], fogAmount: .45, weather: 'mist', dread: .6 },
    frostnest:   { radius: 430, tint: [.92, 1.02, 1.1], fog: [.7, .85, .95], fogAmount: .3, weather: 'snow', dread: .65 },
  };
  const kinds = Object.keys(MOODS);

  function build(T, kind, seed = 1, material) {
    const group = new T.Group(), made = [], rnd = rng(seed * 7919 + 3), tickers = [], lights = [];
    const plan = MOODS[kind] ? kind : 'watchers';
    // ---- materials: solid ones go through the game's hook, lights do not ----
    const wrap = m => { if (material) { const r = material(m); if (r && r.isMaterial) m = r; } made.push(m); return m; };
    const M = (color, o = {}) => wrap(new T.MeshLambertMaterial({ color, flatShading: true, ...o }));
    // inner: a colour the stuff gives back even in its own shadow (ice, coral, wet basalt), so shaded faces never go to black.
    const solid = (inner = null, o = {}) => wrap(new T.MeshLambertMaterial({ color: '#ffffff', vertexColors: true, flatShading: true, side: T.DoubleSide, ...(inner ? { emissive: new T.Color(inner) } : {}), ...o }));
    // A light that is a thing (lamp, window, egg): unlit, it breathes, flares when the keeper wakes, dims when it is dead.
    const glow = (o = {}) => { const m = new T.MeshBasicMaterial({ color: o.color || '#ffffff', vertexColors: o.vertexColors !== false, side: T.DoubleSide }); made.push(m); lights.push({ m, add: false, tone: new T.Color(o.color || '#ffffff'), gain: o.gain ?? 1, rate: o.rate ?? 6.1, depth: o.depth ?? .1, phase: o.phase ?? lights.length * 1.7 }); return m; };
    // Light with no body: pools on the water, rays, haloes, aurora.
    const shine = (o = {}) => { const m = new T.MeshBasicMaterial({ color: o.color || '#ffffff', vertexColors: o.vertexColors !== false, transparent: true, opacity: o.opacity ?? .3, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide }); made.push(m); lights.push({ m, add: true, base: o.opacity ?? .3, rate: o.rate ?? 3.3, depth: o.depth ?? .14, phase: o.phase ?? lights.length * 1.7 }); return m; };
    // ---- colours ----
    const rgb = (() => { const cache = new Map(), c = new T.Color(); return h => { if (Array.isArray(h)) return h; let v = cache.get(h); if (!v) { c.set(h); v = [c.r, c.g, c.b]; cache.set(h, v); } return v; }; })();
    const mixc = (a, b, t) => { a = rgb(a); b = rgb(b); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; };
    const dim = (a, k) => { a = rgb(a); return [a[0] * k, a[1] * k, a[2] * k]; };
    const pick = list => list[(rnd() * list.length) | 0];
    // ---- a bag gathers many cut pieces, each with its own colour, into one mesh ----
    const bag = () => {
      const pos = [], col = [], m4 = new T.Matrix4(), base = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), v = new T.Vector3(), P = new T.Vector3(), S3 = new T.Vector3(), off = [0, 0, 0];
      const set = (m, order, x, y, z, rx, ry, rz, s) => m.compose(P.set(x, y, z), q.setFromEuler(e.set(rx, ry, rz, order)), typeof s === 'number' ? S3.set(s, s, s) : S3.set(s[0], s[1], s[2]));
      const api = {
        // A frame for the pieces that follow: tilt (rx, rz) in its own axes, then turned by ry.
        at(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) { set(base, 'YXZ', x, y, z, rx, ry, rz, s); return api; },
        home() { base.identity(); return api; },
        // Everything added from now on is moved by this much, whatever frame it is in.
        shift(x = 0, y = 0, z = 0) { off[0] = x; off[1] = y; off[2] = z; return api; },
        add(geometry, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1, vary = .07) {
          const g = geometry.index ? geometry.toNonIndexed() : geometry, p = g.attributes.position, own = g.attributes.color;
          set(m4, 'XYZ', x, y, z, rx, ry, rz, s); m4.premultiply(base);
          const c = color == null ? [1, 1, 1] : rgb(color), k = 1 + (rnd() - .5) * 2 * vary; let f = k;
          for (let i = 0; i < p.count; i++) {
            if (i % 3 === 0) f = k * (1 + (rnd() - .5) * vary * 1.4);
            v.fromBufferAttribute(p, i).applyMatrix4(m4); pos.push(v.x + off[0], v.y + off[1], v.z + off[2]);
            if (own) col.push(own.getX(i) * c[0] * f, own.getY(i) * c[1] * f, own.getZ(i) * c[2] * f); else col.push(c[0] * f, c[1] * f, c[2] * f);
          }
          if (g !== geometry) g.dispose(); geometry.dispose();
          return api;
        },
        get size() { return pos.length / 9; },
        mesh(mat, parent = group, shadow = true) {
          const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); made.push(g);
          const m = new T.Mesh(g, mat); m.castShadow = shadow; parent.add(m); return m;
        },
      };
      return api;
    };
    // ---- cut shapes ----
    const box = (w, h, d) => new T.BoxGeometry(w, h, d), cyl = (r0, r1, h, n = 8, open = false) => new T.CylinderGeometry(r0, r1, h, n, 1, open), orb = (r, a = 7, b = 5) => new T.SphereGeometry(r, a, b);
    const lathe = (pts, n = 6) => new T.LatheGeometry(pts.map(p => new T.Vector2(Math.max(p[0], .01), p[1])), n);
    const flat = (r, n = 12) => new T.CircleGeometry(r, n).rotateX(-PI / 2);
    const fromTris = (out, col) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(out, 3)); if (col) g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); return g; };
    const tint = (g, fn) => { const p = g.attributes.position, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const k = rgb(fn(p.getX(i), p.getY(i), p.getZ(i))); c[i * 3] = k[0]; c[i * 3 + 1] = k[1]; c[i * 3 + 2] = k[2]; } g.setAttribute('color', new T.BufferAttribute(c, 3)); return g; };
    // A worn lump: every corner pushed in or out by its own amount.
    const rock = (r, rough = .22, detail = 1, sy = 1) => {
      const g = new T.IcosahedronGeometry(r, detail), p = g.attributes.position, s = rnd() * 100;
      for (let i = 0; i < p.count; i++) { const x = Math.round(p.getX(i) / r * 500), y = Math.round(p.getY(i) / r * 500), z = Math.round(p.getZ(i) / r * 500), h = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719 + s) * 43758.5453, k = 1 + ((h - Math.floor(h)) - .5) * 2 * rough; p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * sy, p.getZ(i) * k); }
      return g;
    };
    // A standing stone: base at 0, narrower at the top, the top cut on a slant.
    const slab = (w, h, d, taper = .8, chip = 0) => { const g = box(w, h, d).translate(0, h / 2, 0), p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > h * .5) p.setXYZ(i, p.getX(i) * taper, h + chip * p.getX(i) / w * h, p.getZ(i)); return g; };
    // A roof: ridge along z.
    const prism = (w, h, d) => { const a = w / 2, b = d / 2; return fromTris([-a, 0, b, a, 0, b, 0, h, b, -a, 0, -b, 0, h, -b, a, 0, -b, -a, 0, -b, -a, 0, b, 0, h, b, -a, 0, -b, 0, h, b, 0, h, -b, a, 0, b, a, 0, -b, 0, h, -b, a, 0, b, 0, h, -b, 0, h, b]); };
    // A tube swept along points. rad: a number, or u => radius, or u => [across, up].
    const tube = (pts, rad, n = 6, i0 = 0, i1 = pts.length - 1) => {
      const rings = [], t = new T.Vector3(), side = new T.Vector3(), up = new T.Vector3(), last = pts.length - 1;
      for (let i = i0; i <= i1; i++) {
        const p = pts[i], pa = pts[Math.max(0, i - 1)], pb = pts[Math.min(last, i + 1)], r = typeof rad === 'function' ? rad(i / last) : rad, ra = Array.isArray(r) ? r[0] : r, rb = Array.isArray(r) ? r[1] : r, ring = [];
        t.set(pb[0] - pa[0], pb[1] - pa[1], pb[2] - pa[2]).normalize(); side.set(-t.z, 0, t.x); if (side.lengthSq() < 1e-4) side.set(1, 0, 0); side.normalize(); up.crossVectors(side, t).normalize();
        for (let k = 0; k < n; k++) { const a = k / n * TAU + PI / n, c = Math.cos(a) * ra, s = Math.sin(a) * rb; ring.push([p[0] + side.x * c + up.x * s, p[1] + side.y * c + up.y * s, p[2] + side.z * c + up.z * s]); }
        rings.push(ring);
      }
      const out = [];
      for (let i = 0; i < rings.length - 1; i++) for (let k = 0; k < n; k++) { const A = rings[i][k], B = rings[i][(k + 1) % n], C = rings[i + 1][k], D = rings[i + 1][(k + 1) % n]; out.push(...A, ...C, ...B, ...B, ...C, ...D); }
      return fromTris(out);
    };
    // A band between pairs of points; colour(u, v) with u along and v 0 or 1 across.
    const strip = (pairs, colour) => {
      const out = [], col = [], n = pairs.length - 1;
      for (let i = 0; i < n; i++) {
        const a = pairs[i][0], b = pairs[i][1], c = pairs[i + 1][0], d = pairs[i + 1][1], u0 = i / n, u1 = (i + 1) / n;
        out.push(...a, ...b, ...c, ...b, ...d, ...c);
        if (colour) for (const uv of [[u0, 0], [u0, 1], [u1, 0], [u0, 1], [u1, 1], [u1, 0]]) col.push(...rgb(colour(uv[0], uv[1])));
      }
      return fromTris(out, colour ? col : null);
    };
    const ribbon = (pts, width, normal = [0, 1, 0], colour) => {
      const pairs = [], t = new T.Vector3(), s = new T.Vector3(), nrm = new T.Vector3(normal[0], normal[1], normal[2]), n = pts.length - 1;
      for (let i = 0; i <= n; i++) {
        const p = pts[i], pa = pts[Math.max(0, i - 1)], pb = pts[Math.min(n, i + 1)], w = (typeof width === 'function' ? width(i / n) : width) / 2;
        t.set(pb[0] - pa[0], pb[1] - pa[1], pb[2] - pa[2]); s.crossVectors(t, nrm).normalize();
        pairs.push([[p[0] - s.x * w, p[1] - s.y * w, p[2] - s.z * w], [p[0] + s.x * w, p[1] + s.y * w, p[2] + s.z * w]]);
      }
      return strip(pairs, colour);
    };
    // Light lying on the water: bright in the middle, nothing at the rim.
    const poolGeo = (r, color, n = 18) => tint(new T.RingGeometry(r * .001, r, n, 3).rotateX(-PI / 2), (x, y, z) => dim(color, Math.pow(Math.max(0, 1 - Math.hypot(x, z) / r), 1.6)));
    // A ship's hull, bow toward +x, keel at 0, open on top with a deck let in.
    const hullGeo = (L, W, H, cTop, cLow, cDeck, t0 = 0, t1 = 1, n = 8) => {
      const out = [], col = [], top = rgb(cTop), low = rgb(cLow), deck = rgb(cDeck), tri = (c, ...p) => { for (const v of p) { out.push(v[0], v[1], v[2]); col.push(c[0], c[1], c[2]); } };
      const station = t => { const w = W / 2 * Math.pow(Math.sin(PI * Math.min(1, .28 + t * .72)), .7), gy = H * (1 + .35 * t * t + .1 * (1 - t) * (1 - t)), ky = H * .5 * t ** 4, x = (t - .5) * L; return [[x, gy, -w], [x, gy * .42 + ky * .58, -w * .8], [x, ky, 0], [x, gy * .42 + ky * .58, w * .8], [x, gy, w], [x, gy * .8, -w * .86], [x, gy * .8, w * .86]]; };
      let a = station(t0);
      for (let i = 1; i <= n; i++) {
        const t = t0 + (t1 - t0) * i / n, b = station(t);
        for (let k = 0; k < 4; k++) { const c = k === 0 || k === 3 ? top : low; tri(c, a[k], b[k], a[k + 1]); tri(c, a[k + 1], b[k], b[k + 1]); }
        if (cDeck && i > 1 && i < n) { tri(deck, a[5], b[5], a[6]); tri(deck, a[6], b[5], b[6]); }
        a = b;
      }
      const s = station(t0); if (t0 < .05) { tri(top, s[0], s[1], s[4]); tri(top, s[1], s[3], s[4]); tri(low, s[1], s[2], s[3]); }
      return fromTris(out, col);
    };
    // Many small things that move: one instanced mesh, placed afresh every frame.
    const swarm = (geo, mat, n, place) => {
      const im = new T.InstancedMesh(geo, mat, n), m4 = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), p = new T.Vector3(), s = new T.Vector3();
      im.frustumCulled = false; made.push(geo, im); group.add(im);
      const step = (time, level) => { for (let i = 0; i < n; i++) { s.set(1, 1, 1); e.set(0, 0, 0); place(i, time, p, e, s, level); im.setMatrixAt(i, m4.compose(p, q.setFromEuler(e), s)); } im.instanceMatrix.needsUpdate = true; };
      step(0, 1); tickers.push(step); return im;
    };
    const dice = n => Array.from({ length: n }, () => [rnd(), rnd(), rnd(), rnd()]);
    const lane = (x, z, w = 60) => z > 60 && Math.abs(x) < w;                       // the way in is kept clear
    const round = (a, r) => [Math.sin(a) * r, Math.cos(a) * r];                      // a = 0 is the way in (+z), PI the back
    const sets = {};

    // ================= The Shedding Ground: drowned basalt columns, cast skins, eggs lit from inside =================
    sets.hydranest = () => {
      const S = bag(), A = bag(), E = [bag(), bag(), bag()];
      const basalt = ['#2a3c34', '#33483d', '#223129', '#3d5547'], capc = '#5f7d69', mossc = '#86a548', skinA = '#e2e6c0', skinB = '#b4be94';
      const top = (x, z, h, tilt, yaw) => [x + Math.sin(yaw) * Math.sin(tilt) * h, Math.cos(tilt) * h, z + Math.cos(yaw) * Math.sin(tilt) * h];
      // Six-sided columns standing in a bundle, the tallest in the middle, all leaning as one.
      const cluster = (x, z, h, r, tilt, yaw, n = 4 + ((rnd() * 4) | 0)) => {
        S.at(x, 0, z, tilt, yaw, 0);
        for (let k = 0; k < n; k++) {
          const a = rnd() * TAU, d = k ? r * (1 + rnd() * .8) : 0, hh = h * (k ? .28 + rnd() * .55 : 1), rr = r * (k ? .5 + rnd() * .35 : .85), cx = Math.cos(a) * d, cz = Math.sin(a) * d, turn = rnd() * TAU;
          S.add(cyl(rr * .94, rr, hh + 60, 6), pick(basalt), cx, (hh - 60) / 2, cz, 0, turn, 0, 1, .12);
          const mossy = rnd() < .4;
          S.add(cyl(rr * .76, rr * .94, 4, 6), mossy ? mossc : capc, cx, hh + 2, cz, 0, turn, 0);
          // Joints where the column cracked across; moss hanging from the mossy heads.
          for (let j = 1, m = 1 + ((rnd() * 2) | 0); j <= m; j++) S.add(cyl(rr * 1.04, rr * 1.04, 2.6, 6), capc, cx, hh * (j / (m + 1)) + (rnd() - .5) * 12, cz, 0, turn, 0);
          if (mossy) for (let j = 0; j < 3; j++) { const b = turn + j * 2.1 + rnd(), len = hh * (.12 + rnd() * .2); S.add(box(rr * .5, len, 1.6), '#6b8c3c', cx + Math.sin(b) * rr * .9, hh - len / 2, cz + Math.cos(b) * rr * .9, 0, b, 0); }
        }
        S.home(); return top(x, z, h, tilt, yaw);
      };
      const curve = (p1, p2, rise, n) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n; return [p1[0] + (p2[0] - p1[0]) * t, p1[1] + (p2[1] - p1[1]) * t + Math.sin(t * PI) * rise, p1[2] + (p2[2] - p1[2]) * t]; });
      // An arch of cut blocks from one column head to another, with a stretch fallen out of it.
      const arch = (p1, p2, rise, thick, gap0 = 2, gap1 = 2) => {
        const n = Math.max(7, Math.round(Math.hypot(p2[0] - p1[0], p2[2] - p1[2]) / (thick * 1.1))), pts = curve(p1, p2, rise, n);
        for (let i = 0; i < n; i++) { const t = (i + .5) / n; if (t > gap0 && t < gap1) continue; S.add(tube(pts, thick * .7, 4, i, i + 1), i % 2 ? '#4a6353' : '#3d5547', 0, 0, 0, 0, 0, 0, 1, .14); }
        return pts;
      };
      // A cast skin: a pale banded sleeve, wide at the mouth, running out to nothing.
      const skin = (pts, r, squash = 1) => {
        const rad = u => { const k = r * (u < .1 ? 1.3 - u * 3 : 1) * (1 - Math.max(0, u - .65) / .35 * .85); return [k, k * squash]; };
        for (let i = 0; i < pts.length - 1; i++) S.add(tube(pts, rad, 7, i, i + 1), i % 2 ? skinB : skinA, 0, 0, 0, 0, 0, 0, 1, .05);
      };
      const eggGeo = () => tint(orb(1, 8, 6), (x, y) => mixc('#f8f35c', '#bccb8c', Math.min(1, Math.max(0, y * .62 + .45))));
      const nests = [];
      const clutch = (x, z, n, R) => {
        for (let k = 0; k < n; k++) {
          const a = k / n * TAU + rnd(), d = n > 1 ? R * (1 + rnd() * .35) : 0, r = R * (.78 + rnd() * .45), ex = x + Math.cos(a) * d, ez = z + Math.sin(a) * d;
          E[(nests.length + k) % 3].add(eggGeo(), null, ex, r * .5, ez, (rnd() - .5) * .5, rnd() * TAU, (rnd() - .5) * .5, [r, r * 1.4, r], .14);
        }
        for (let k = 0; k < 6; k++) { const a = k / 6 * TAU + rnd(), d = R * (2.3 + rnd() * .5); S.add(rock(R * (.45 + rnd() * .4), .3, 0), pick(basalt), x + Math.cos(a) * d, 1, z + Math.sin(a) * d, 0, rnd() * TAU, 0, [1, .6, 1]); }
        A.add(poolGeo(R * 5.5, '#8b9a1e'), null, x, 1.8, z);
        nests.push([x, z, R]);
      };
      // The ring of columns, leaning mostly outward, left open at the way in and at the back for the great arch.
      const heads = [], feet = [];
      for (let i = 0; i < 13; i++) {
        const a = .52 + (TAU - 1.04) * i / 12 + (rnd() - .5) * .1; if (Math.abs(a - PI) < .46) { heads.push(null); feet.push(null); continue; }
        const [x, z] = round(a, 245 + rnd() * 50), h = (i % 4 === 2 ? 150 : 80) + rnd() * 70;
        heads.push(cluster(x, z, h, 15 + rnd() * 8, (rnd() - .3) * .44, a)); feet.push([x, z]);
      }
      for (let i = 0; i < 12; i++) if (heads[i] && heads[i + 1] && i % 2 === 0) { const g = .3 + rnd() * .3; arch(heads[i], heads[i + 1], 26 + rnd() * 20, 14, g, g + .2 + rnd() * .2); }
      // The great arch at the back, broken, with the largest skin hung over it and the largest clutch under it.
      const [lx, lz] = round(PI + .34, 268), [rx, rz] = round(PI - .34, 268);
      const hl = cluster(lx, lz, 192, 27, .04, PI + .34, 7), hr = cluster(rx, rz, 176, 25, .06, PI - .34, 7);
      const span = arch(hl, hr, 50, 26, .5, .68);
      { const [x, z] = round(PI + .05, 326); cluster(x, z, 140, 22, .4, PI + .2, 5); }
      { const over = span.slice(0, Math.ceil(span.length * .5)).map(p => [p[0], p[1] + 20, p[2] + 6]), end = over[over.length - 1]; for (let k = 1; k <= 7; k++) over.push([end[0] + Math.sin(k * .9) * 7, end[1] - k * 24, end[2] + 10 + k * 3]); over.unshift([hl[0] - 14, hl[1] - 60, hl[2] + 26], [hl[0] - 8, hl[1] - 10, hl[2] + 14]); skin(over.reverse(), 15); }
      clutch(...round(PI, 214), 5, 25);
      // Skins wound up columns, and skins adrift on the water.
      for (const i of [1, 4, 8, 11]) {
        const h = heads[i], f = feet[i]; if (!h) continue;
        const pts = [];
        for (let k = 0; k <= 30; k++) { const u = k / 30, a = u * TAU * 2.4 + i, R = 46 - u * 16, lift = Math.max(0, u - .22) / .78 * .8; pts.push([f[0] + (h[0] - f[0]) * lift + Math.cos(a) * R, 3 + lift * h[1], f[1] + (h[2] - f[1]) * lift + Math.sin(a) * R]); }
        skin(pts.reverse(), 9 + rnd() * 3);
      }
      const adrift = (x0, z0, x1, z1, amp, r) => { const pts = [], dx = x1 - x0, dz = z1 - z0, L = Math.hypot(dx, dz); for (let k = 0; k <= 22; k++) { const u = k / 22, w = Math.sin(u * PI * 2.6 + x0) * amp * (.4 + u); pts.push([x0 + dx * u - dz / L * w, 2.2, z0 + dz * u + dx / L * w]); } skin(pts, r, .42); };
      adrift(128, 395, 214, 236, 26, 12); adrift(-150, 372, -92, 214, 22, 10); adrift(-40, -150, -190, -70, 24, 9); adrift(70, 150, 190, 60, 18, 8);
      // Clutches between the columns, and two by the way in.
      for (const a of [1.12, 2.0, 4.25, 5.2]) clutch(...round(a + (rnd() - .5) * .16, 196 + rnd() * 24), 3, 17);
      clutch(...round(.5, 318), 2, 14); clutch(...round(-.44, 300), 1, 19);
      // Hatched shells, the light still in them.
      for (const a of [2.6, 3.7, 1.55]) {
        const [x, z] = round(a, 170 + rnd() * 30), r = 20;
        S.add(new T.SphereGeometry(1, 8, 3, 0, TAU, PI * .5, PI * .5), '#dcdfba', x, r * .7, z, (rnd() - .5) * .7, rnd() * TAU, (rnd() - .5) * .7, [r, r * 1.3, r]);
        E[0].add(flat(r * .8, 8), '#e9ee58', x, r * .34, z); A.add(poolGeo(70, '#6f7c18'), null, x, 1.8, z); nests.push([x, z, 10]);
      }
      // Stumps and fallen lengths by the way in and under the water.
      for (const s of [1, -1]) { const [x, z] = round(s * .36, 352); cluster(x, z, 38 + rnd() * 26, 15, (rnd() - .5) * .3, s, 5); }
      for (let i = 0; i < 9; i++) { const a = rnd() * TAU, [x, z] = round(a, 150 + rnd() * 240); if (lane(x, z)) continue; S.add(cyl(13, 14, 90 + rnd() * 70, 6), pick(basalt), x, -4 - rnd() * 16, z, 0, rnd() * TAU, PI / 2 + (rnd() - .5) * .2); }
      S.mesh(solid('#0f2019')); A.mesh(shine({ opacity: .34, rate: 1.1, depth: .3 }), group, false);
      E.forEach((b, i) => b.mesh(glow({ rate: 1.25 + i * .22, depth: .22, phase: i * 2.1 }), group, false));
      // Motes of the same light go up from every clutch.
      const D = dice(40);
      swarm(orb(1.5, 4, 3), shine({ color: '#e4ff62', vertexColors: false, opacity: .9, rate: 2 }), 40, (i, time, p, e, s) => {
        const nst = nests[i % nests.length], life = (D[i][0] + time * (.07 + D[i][1] * .06)) % 1, k = Math.sin(life * PI);
        p.set(nst[0] + Math.sin(time * .6 + i) * nst[2] * 1.4 + (D[i][2] - .5) * nst[2] * 2, 6 + life * 84, nst[1] + Math.cos(time * .5 + i * 1.3) * nst[2] * 1.4 + (D[i][3] - .5) * nst[2] * 2); s.setScalar(.3 + k * 1.3);
      });
    };

    // ================= The Reef Throne: an amphitheatre of coral round a seat of wrecked ships =================
    sets.reefthrone = () => {
      const S = bag(), G = bag(), A = bag();
      const pinks = ['#f58aa2', '#f7a48e', '#ee6c8a'], oranges = ['#f7a25a', '#f9ba70', '#f2854c'], reds = ['#f0685a', '#e8548a', '#f58468', '#e2507a'], aqua = '#5cf4e2';
      // A sea fan standing in the XY plane, root at 0: pleated, with a scalloped edge.
      const fanGeo = (r, spread = 2.3, segs = 8) => {
        const out = [], pt = (a, k, zz) => [Math.cos(a) * r * k, Math.sin(a) * r * k, zz], o = [0, 0, 0];
        for (let j = 0; j < segs; j++) {
          const a0 = PI / 2 - spread / 2 + spread * j / segs, a1 = a0 + spread / segs, z0 = (j % 2 ? 1 : -1) * r * .04, m0 = pt(a0, .5, z0 + r * .06), m1 = pt(a1, .5, -z0 + r * .06), n0 = pt(a0, .86, z0), n1 = pt(a1, .86, -z0), lobe = pt((a0 + a1) / 2, 1, 0);
          out.push(...o, ...m0, ...m1, ...m0, ...n0, ...lobe, ...m0, ...lobe, ...m1, ...m1, ...lobe, ...n1);
        }
        return fromTris(out);
      };
      const fan = (x, z, a, h, cols, lean) => {
        S.at(x, 0, z, lean, a, 0); G.at(x, 0, z, lean, a, 0);
        S.add(cyl(h * .045, h * .09, h * .5, 5), '#8a4a52', 0, h * .05, 0);
        S.add(fanGeo(h * .78), pick(cols), 0, h * .22, 0, 0, 0, (rnd() - .5) * .2, 1, .16);
        S.add(fanGeo(h * .46, 2, 6), pick(cols), (rnd() < .5 ? 1 : -1) * h * .34, h * .1, h * .05, 0, (rnd() - .5) * .8, (rnd() - .5) * .5, 1, .16);
        for (let j = 0; j < 4; j++) { const an = PI / 2 + (j - 1.5) * .5 + (rnd() - .5) * .2; G.add(orb(h * .028, 5, 3), aqua, Math.cos(an) * h * .78, h * .22 + Math.sin(an) * h * .78, 0); }
        S.home(); G.home();
      };
      const brain = (x, z, r, col) => { S.add(rock(r, .1, 1, .72), col, x, r * .12, z, 0, rnd() * TAU, 0, 1, .22); };
      const table = (x, z, r, y, col) => { S.add(cyl(r * .16, r * .3, y + 40, 6), '#a5545c', x, (y - 40) / 2, z); S.add(cyl(r, r * .62, r * .16, 9), col, x, y, z, (rnd() - .5) * .16, rnd() * TAU, (rnd() - .5) * .16, 1, .14); S.add(cyl(r * .9, r * .98, 1.5, 9), '#ffe0c8', x, y + r * .09, z, 0, rnd() * TAU, 0); };
      const pillars = (x, z, n, h) => { for (let k = 0; k < n; k++) { const a = rnd() * TAU, d = rnd() * h * .25, hh = h * (.45 + rnd() * .55), r = 4 + rnd() * 4; S.add(cyl(r, r * 1.1, hh + 30, 6), k % 2 ? '#b98ad8' : '#d6a2e4', x + Math.cos(a) * d, (hh - 30) / 2, z + Math.sin(a) * d, (rnd() - .5) * .2, 0, (rnd() - .5) * .2); S.add(orb(r * 1.05, 6, 4), '#e9c2f2', x + Math.cos(a) * d, hh, z + Math.sin(a) * d); } };
      const anemone = (x, z, r) => {
        S.add(cyl(r * .5, r * .72, r * .7, 8), '#c2466a', x, r * .2, z);
        for (let k = 0; k < 14; k++) { const a = k / 14 * TAU, t = .55 + (k % 2) * .3; S.at(x + Math.cos(a) * r * .34, r * .5, z + Math.sin(a) * r * .34, t, PI / 2 - a, 0); G.at(x + Math.cos(a) * r * .34, r * .5, z + Math.sin(a) * r * .34, t, PI / 2 - a, 0); S.add(cyl(r * .035, r * .1, r * .95, 4), '#f08aa2', 0, r * .45, 0); G.add(orb(r * .085, 5, 3), aqua, 0, r * .95, 0); }
        S.home(); G.home(); A.add(poolGeo(r * 2.6, '#1c8a80'), null, x, 1.8, z);
      };
      // The amphitheatre: low brain corals and tables in front, fans behind them, the tallest fans at the rim.
      for (let i = 0; i < 12; i++) { const a = .66 + (TAU - 1.32) * i / 11; if (Math.abs(a - PI) < .5) continue; const [x, z] = round(a, 186 + rnd() * 14); if (i % 3 === 0) anemone(x, z, 26 + rnd() * 8); else if (i % 3 === 1) brain(x, z, 30 + rnd() * 14, pick(oranges)); else table(x, z, 34 + rnd() * 12, 10 + rnd() * 16, pick(oranges)); }
      for (let i = 0; i < 12; i++) { const a = .6 + (TAU - 1.2) * (i + .5) / 12; if (Math.abs(a - PI) < .44) continue; const [x, z] = round(a, 250 + rnd() * 16); fan(x, z, a, 82 + rnd() * 34, pinks, .42 + rnd() * .16); if (i % 2) table(...round(a + .12, 222), 22 + rnd() * 10, 8 + rnd() * 10, pick(pinks)); }
      for (let i = 0; i < 13; i++) { const a = .54 + (TAU - 1.08) * i / 12; if (Math.abs(a - PI) < .34) continue; const [x, z] = round(a, 326 + rnd() * 18); fan(x, z, a, 132 + rnd() * 52, reds, .3 + rnd() * .14); if (i % 2 === 0) pillars(...round(a + .13, 300 + rnd() * 20), 5, 60 + rnd() * 40); }
      for (let i = 0; i < 16; i++) { const a = rnd() * TAU, [x, z] = round(a, 356 + rnd() * 70); if (lane(x, z, 80)) continue; if (i % 2) brain(x, z, 18 + rnd() * 16, pick(pinks)); else table(x, z, 20 + rnd() * 14, -4 + rnd() * 8, pick(oranges)); }
      // Two giant clams keep the way in, mantles alight.
      for (const s of [1, -1]) {
        const [x, z] = round(s * .42, 338), r = 46;
        S.at(x, 6, z, 0, s * .42 + PI, 0); G.at(x, 6, z, 0, s * .42 + PI, 0);
        S.add(fanGeo(r, 2.7, 7), '#e7dcf0', 0, 0, 0, -1.25, 0, 0, 1, .1).add(fanGeo(r, 2.7, 7), '#cdb6e2', 0, 2, -2, -.3, 0, 0, 1, .1);
        G.add(orb(1, 8, 4), aqua, 0, r * .2, r * .36, 0, 0, 0, [r * .62, r * .1, r * .3]).add(orb(r * .17, 7, 5), '#eafffb', 0, r * .3, r * .4);
        S.home(); G.home(); A.add(poolGeo(120, '#1f9a8e'), null, x, 1.8, z);
      }
      // The throne. Seat: a hull lying across. Back: two hulls stood on their sterns, a third between them. Arms: two anchors.
      const wood = '#7c644a', paintc = '#a4544a', deck = '#ab9372', iron = '#4a5662';
      S.shift(0, 0, 40); G.shift(0, 0, 40); A.shift(0, 0, 40);
      S.at(0, -6, -288, 0, 0, .04).add(hullGeo(236, 84, 46, wood, paintc, deck), null, 0, 0, 0, 0, 0, 0, 1, .12);
      for (const s of [1, -1]) {
        S.at(s * 50, 92, -334, -.1, 0, -s * .13).add(hullGeo(244, 72, 40, '#70594a', '#96504a', '#4c3e36'), null, 0, 0, 0, 0, PI / 2, PI / 2, 1, .14);
        // The reef's light has taken root along their rails.
        G.at(s * 50, 92, -334, -.1, 0, -s * .13);
        for (let j = 0; j < 7; j++) { const t = .16 + j * .12, w = 36 * Math.pow(Math.sin(PI * Math.min(1, .28 + t * .72)), .7); G.add(orb(3.4, 5, 4), aqua, -s * w, (t - .5) * 244, 46 + t * t * 14); }
        G.home();
      }
      S.at(0, 58, -352, -.16, 0, 0).add(hullGeo(176, 60, 34, '#5c4c40', '#7e4642', '#3e342e'), null, 0, 0, 0, 0, PI / 2, PI / 2, 1, .14);
      // A ship's wheel hung behind the seat like a sun.
      S.at(0, 150, -322, -.12, 0, 0).add(new T.TorusGeometry(36, 3.6, 5, 12), '#6f563a');
      for (let k = 0; k < 4; k++) S.add(box(92, 4, 4), '#6f563a', 0, 0, 0, 0, 0, k * PI / 4);
      G.at(0, 150, -322, -.12, 0, 0).add(orb(8, 7, 5), aqua, 0, 0, 3).home();
      const anchor = (x, y, z, rx, ry, rz, size) => {
        S.at(x, y, z, rx, ry, rz);
        S.add(cyl(size * .04, size * .055, size, 6), iron, 0, size / 2, 0).add(new T.TorusGeometry(size * .1, size * .028, 5, 10), iron, 0, size * 1.08, 0).add(box(size * .56, size * .055, size * .055), '#5a4636', 0, size * .9, 0, 0, PI / 2, 0);
        const arm = []; for (let k = 0; k <= 10; k++) { const u = k / 10 * 2 - 1; arm.push([u * size * .4, size * .34 * u * u, 0]); }
        S.add(tube(arm, size * .045, 5), iron);
        for (const s of [1, -1]) S.add(new T.ConeGeometry(size * .1, size * .24, 4), '#59463c', s * size * .41, size * .38, 0, 0, 0, -s * .35, [1, 1, .4]);
        S.home();
      };
      anchor(126, 132, -262, .12, .5, PI + .16, 150); anchor(-128, 126, -258, .1, -.6, PI - .2, 144);
      // Masts, a yard, what is left of a sail, and lamps of the reef's own light.
      for (const s of [1, -1]) {
        S.at(s * 78, 20, -284, .05, 0, -s * .2); G.at(s * 78, 20, -284, .05, 0, -s * .2);
        S.add(cyl(2.6, 4.4, 150, 6), '#4a3a2e', 0, 75, 0).add(box(70, 3, 3), '#4a3a2e', 0, 118, 0);
        S.add(fromTris([-34, 117, 0, 30, 117, 0, -26, 62, 4, 30, 117, 0, 12, 84, 3, -26, 62, 4]), '#d9cba4', 0, 0, 1);
        G.add(orb(4.6, 6, 4), aqua, 33, 108, 0).add(orb(3.6, 6, 4), aqua, -33, 110, 0);
      }
      S.home(); G.home();
      // The reef has grown over all of it.
      brain(-70, -262, 26, pick(oranges)); brain(64, -256, 20, pick(pinks)); table(0, -246, 30, 34, pick(oranges)); table(-150, -246, 30, 16, pick(pinks)); table(156, -240, 26, 12, pick(oranges));
      fan(-96, -320, PI, 70, pinks, -.2); fan(104, -318, PI, 62, oranges, -.2); pillars(-20, -256, 4, 50); anemone(34, -236, 20);
      A.add(poolGeo(190, '#1a8a80'), null, 0, 1.8, -236);
      S.shift(); G.shift(); A.shift();
      anchor(-236, 30, 150, .9, 1.1, PI + .5, 110);
      S.mesh(solid('#3c1420')); G.mesh(glow({ rate: 2.2, depth: .16 }), group, false); A.mesh(shine({ opacity: .36, rate: 1.6, depth: .18 }), group, false);
      // Small bright fish go round the court and up the back of the throne.
      const D = dice(72), fish = new T.ConeGeometry(1.5, 7, 4).rotateZ(-PI / 2).scale(1, 1, .4);
      swarm(fish, glow({ color: '#a8fff2', vertexColors: false, rate: 3.1, depth: .08 }), 72, (i, time, p, e, s) => {
        const d = D[i], school = i % 3, dir = d[3] < .5 ? 1 : -1, th = d[0] * TAU + time * dir * (.1 + d[1] * .14);
        if (school === 0) p.set(Math.cos(th) * (150 + d[2] * 50), 8 + d[1] * 26 + Math.sin(time + i) * 2, Math.sin(th) * (150 + d[2] * 50));
        else if (school === 1) p.set(Math.cos(th * 2) * (40 + d[2] * 60), 60 + d[1] * 150 + Math.sin(time * .7 + i) * 6, -272 + Math.sin(th * 2) * (40 + d[2] * 60));
        else p.set(Math.cos(th) * (250 + d[2] * 110), 24 + d[1] * 100, Math.sin(th) * (250 + d[2] * 110));
        e.y = -((school === 1 ? th * 2 : th) + PI / 2) + (dir < 0 ? PI : 0); s.setScalar(1.5 + d[2] * 1.6);
      });
    };

    // ================= Hearth Isle: a stilt village left standing when its great house walked away =================
    sets.hearthisle = () => {
      const S = bag(), G = bag(), A = bag();
      const walls = ['#51608a', '#5d6d9c', '#46547a', '#62679a'], roofs = ['#8a7460', '#9c5c4e', '#5e578a', '#3f7a84', '#b08c54'], plank = '#7a7c92', post = '#343c5c', gold = '#ffc45c', warm = '#ffdf96';
      const lamp = (x, y, z, r = 2.8) => { G.add(orb(r, 6, 4), gold, x, y, z, 0, 0, 0, [1, 1.3, 1], .05); S.add(cyl(r * .3, r * .8, r * .5, 6), post, x, y + r * 1.5, z); };
      // A line of small lamps hung between two points.
      const string = (p0, p1, sag, every = 15) => {
        const L = Math.hypot(p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]), n = Math.max(3, Math.round(L / every)), pts = [];
        for (let j = 0; j <= n; j++) { const u = j / n; pts.push([p0[0] + (p1[0] - p0[0]) * u, p0[1] + (p1[1] - p0[1]) * u - Math.sin(u * PI) * sag, p0[2] + (p1[2] - p0[2]) * u]); }
        S.add(tube(pts, .4, 3), '#b9b2a2'); for (let j = 1; j < n; j++) G.add(orb(1.7, 5, 3), j % 2 ? gold : '#ff9a4a', pts[j][0], pts[j][1] - 2, pts[j][2]);
      };
      const house = (x, z, yaw, w, d, fy, two, kind) => {
        const wh = 26 + rnd() * 8, wc = pick(walls), rc = pick(roofs), rh = 26 + rnd() * 12, y0 = fy + 1.5;
        S.at(x, 0, z, 0, yaw, 0); G.at(x, 0, z, 0, yaw, 0);
        for (const sx of [-1, 1]) for (const sz of [-1, 0, 1]) S.add(cyl(2.1, 2.8, fy + 44, 5), post, sx * (w / 2 + 3), (fy - 44) / 2, sz * (d / 2 + 3), (rnd() - .5) * .08, 0, (rnd() - .5) * .08);
        for (const sz of [-1, 1]) S.add(box(Math.hypot(w, fy) * .96, 1.6, 1.6), post, 0, fy * .5, sz * (d / 2 + 3), 0, 0, sz * Math.atan2(fy, w));
        S.add(box(w + 20, 3, d + 20), plank, 0, fy, 0, 0, 0, 0, 1, .1);
        S.add(box(w, wh, d), wc, 0, y0 + wh / 2, 0, 0, 0, 0, 1, .1);
        // The roof is what the boat sees: a dark skirt of eaves, the roof itself, a pale ridge with a lamp at each end.
        if (kind) { S.add(cyl(0, 1, rh * .7, 4), dim(rc, .62), 0, y0 + wh + rh * .28, 0, 0, PI / 4, 0, [(w + 30) / 1.414, 1, (d + 30) / 1.414], .1); S.add(cyl(0, 1, rh, 4), rc, 0, y0 + wh + rh / 2 + 2, 0, 0, PI / 4, 0, [(w + 14) / 1.414, 1, (d + 14) / 1.414], .14); G.add(orb(2.6, 5, 4), gold, 0, y0 + wh + rh + 4, 0); }
        else { S.add(prism(w + 30, rh * .7, d + 22), dim(rc, .62), 0, y0 + wh - 3, 0, 0, 0, 0, 1, .1); S.add(prism(w + 14, rh, d + 12), rc, 0, y0 + wh, 0, 0, 0, 0, 1, .14); S.add(box(4, 3, d + 20), '#c9c2b0', 0, y0 + wh + rh, 0); for (const s of [-1, 1]) G.add(orb(2.6, 5, 4), gold, 0, y0 + wh + rh + 1, s * (d / 2 + 11)); }
        if (two) { const w2 = w * .6, d2 = d * .6, y2 = y0 + wh + (kind ? rh * .35 : rh * .3); S.add(box(w2, 18, d2), pick(walls), 0, y2 + 9, 0); S.add(cyl(0, 1, 18, 4), pick(roofs), 0, y2 + 27, 0, 0, PI / 4, 0, [(w2 + 14) / 1.414, 1, (d2 + 14) / 1.414]); G.add(box(8, 8, d2 + 1), warm, 0, y2 + 9, 0).add(box(w2 + 1, 8, 8), warm, 0, y2 + 9, 0); }
        // Lit windows and a door on the lagoon side, one window at each end, lamps along the eave.
        G.add(box(10, 12, 1), warm, -w * .27, y0 + wh * .56, d / 2 + .6).add(box(10, 12, 1), warm, w * .27, y0 + wh * .56, d / 2 + .6).add(box(1, 11, 10), warm, w / 2 + .6, y0 + wh * .56, 0).add(box(1, 11, 10), warm, -w / 2 - .6, y0 + wh * .56, 0).add(box(10, 12, 1), warm, 0, y0 + wh * .56, -d / 2 - .6);
        S.add(box(9, 16, 1.2), post, 0, y0 + 8, d / 2 + .5);
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) lamp(sx * (w / 2 + 17), y0 + wh - 4, sz * (d / 2 + 15), 3.6);
        for (let j = 0; j < 5; j++) G.add(orb(1.6, 5, 3), j % 2 ? gold : '#ff9a4a', (j - 2) * w * .22, y0 + wh - 2 - Math.sin((j + .5) / 5 * PI) * 3, d / 2 + 9);
        for (const s of [-1, 1]) S.add(box(1.3, fy + 12, 1.3), post, -w * .3 + s * 4, fy / 2 - 6, d / 2 + 11, .12, 0, 0);
        for (let k = 0; k < 5; k++) S.add(box(8, 1, 1.2), plank, -w * .3, 2 + k * fy / 5, d / 2 + 12.4 - k * .7);
        S.home(); G.home();
        A.add(poolGeo(120, '#c8862a'), null, x + Math.sin(yaw) * (d / 2 + 30), 1.8, z + Math.cos(yaw) * (d / 2 + 30)).add(poolGeo(140, '#6e4612'), null, x, 1.8, z);
        return y0 + wh + rh;
      };
      // Nine places round the lagoon; the one at the back is the watch tower.
      const homes = [];
      for (let i = 0; i < 9; i++) {
        const a = .8 + (TAU - 1.6) * i / 8; if (i === 4) { homes.push(null); continue; }
        const r = 258 + rnd() * 30, [x, z] = round(a, r), w = 58 + rnd() * 26, d = 44 + rnd() * 14, fy = 26 + rnd() * 6;
        const top = house(x, z, a + PI + (rnd() - .5) * .3, w, d, fy, rnd() < .45, rnd() < .5); homes.push({ x, z, a, r, w, fy, top });
      }
      // The watch tower: four long legs, two landings, a lamp room and a bell. Lamps are strung from it to the nearest roofs.
      for (const i of [2, 3, 5, 6]) string([0, 196, -284], [homes[i].x, homes[i].top + 3, homes[i].z], 22, 17);
      {
        const z = -284; S.at(0, 0, z); G.at(0, 0, z);
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) S.add(cyl(3, 4.6, 210, 6), post, sx * 22, 62, sz * 22, sz * -.09, 0, sx * .09);
        S.add(box(74, 3, 74), plank, 0, 56, 0).add(box(56, 3, 56), plank, 0, 112, 0).add(box(46, 3, 46), plank, 0, 150, 0);
        for (const y of [84, 131]) for (const s of [-1, 1]) S.add(box(1.8, 62, 1.8), post, s * 20, y, 22, 0, 0, s * .5);
        S.add(box(30, 24, 30), pick(walls), 0, 163.5, 0).add(cyl(0, 1, 30, 4), roofs[1], 0, 190.5, 0, 0, PI / 4, 0, [36, 1, 36]).add(cyl(.8, .8, 16, 4), post, 0, 212, 0);
        G.add(box(31, 12, 12), gold, 0, 165, 0).add(box(12, 12, 31), gold, 0, 165, 0).add(orb(3, 6, 4), warm, 0, 222, 0);
        S.add(cyl(3, 9, 13, 8), '#b08a3a', 0, 100, 0).add(box(40, 2.4, 2.4), post, 0, 108, 0);
        for (let k = 0; k < 9; k++) S.add(box(12, 1.2, 1.6), plank, 30, 6 + k * 6, 30 - k * .4);
        S.home(); G.home();
        A.add(orb(30, 8, 6), dim(gold, .5), 0, 165, z).add(poolGeo(130, '#a8701c'), null, 0, 1.8, z + 40);
      }
      // A plank walk on posts joins the houses; stretches of it have gone into the water.
      const walk = (x0, z0, y0, x1, z1, y1, breaks = .16) => {
        const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(2, Math.round(L / 20)), yaw = -Math.atan2(z1 - z0, x1 - x0);
        for (let k = 0; k < n; k++) {
          const u = (k + .5) / n, x = x0 + (x1 - x0) * u, z = z0 + (z1 - z0) * u, y = y0 + (y1 - y0) * u, gone = rnd() < breaks;
          if (!gone) S.add(box(L / n + 1, 1.8, 13), plank, x, y, z, 0, yaw, Math.atan2(y1 - y0, L), 1, .14); else if (rnd() < .6) S.add(box(L / n, 1.8, 12), plank, x, y * .4, z, .5, yaw + .3, -.7);
          if (k % 2 === 0) for (const s of [-1, 1]) S.add(cyl(1.5, 2, y + 34, 5), post, x + Math.sin(yaw) * s * 6, (y - 34) / 2 + 3, z + Math.cos(yaw) * s * 6, 0, 0, (rnd() - .5) * .1);
        }
      };
      const live = homes.filter(Boolean);
      for (let i = 0; i < homes.length - 1; i++) { const a = homes[i], b = homes[i + 1]; if (!a || !b) continue; const [x0, z0] = round(a.a, a.r - 44), [x1, z1] = round(b.a, b.r - 44); walk(x0, z0, 24, x1, z1, 24); }
      for (const h of [homes[3], homes[5]]) { const [x0, z0] = round(h.a, h.r - 44), [x1, z1] = round(PI, 240); walk(x0, z0, 24, x1, z1, 24, .3); }
      // Jetties run in toward where the great house stood, and stop.
      for (const i of [0, 2, 6, 7]) {
        const h = homes[i], a = h.a + .2, [x0, z0] = round(a, h.r - 46), [x1, z1] = round(a, 158); walk(x0, z0, 24, x1, z1, 9, .1);
        S.add(cyl(1.6, 2.2, 52, 5), post, x1, 12, z1); lamp(x1, 36, z1, 3.2); A.add(poolGeo(60, '#a8701c'), null, x1, 1.8, z1);
      }
      // Its stilts are still here, snapped off short, in a ring round the empty water.
      for (let k = 0; k < 13; k++) {
        const a = k / 13 * TAU + rnd() * .2, [x, z] = round(a, 130 + rnd() * 12), h = 6 + rnd() * 40, lean = .1 + rnd() * .3;
        S.at(x, 0, z, lean, a, 0).add(cyl(4.4, 5.6, h + 40, 6), '#30364e', 0, (h - 40) / 2, 0).add(new T.ConeGeometry(4.4, 9, 5), '#6a6f84', 0, h + 4, 0, 0, rnd() * TAU, .2);
        if (k % 4 === 1) S.add(box(30, 1.8, 11), plank, 12, h * .5, 0, 0, 0, -.9);
      }
      S.home();
      S.add(prism(56, 20, 46), roofs[0], -150, -4, -88, .1, .7, .5);
      // Washing still on the lines, between one house and the next.
      const cloths = ['#e9e4d6', '#b5483a', '#2f3f7a', '#c9a24a', '#e9e4d6', '#7d9ac0'];
      for (let i = 0; i < live.length - 1; i++) {
        const a = live[i], b = live[i + 1]; if (Math.abs(b.a - a.a) > .8 || i % 2) continue;
        const dx = b.x - a.x, dz = b.z - a.z, L = Math.hypot(dx, dz), ux = dx / L, uz = dz / L, p0 = [a.x + ux * (a.w / 2 + 4), a.fy + 22, a.z + uz * (a.w / 2 + 4)], p1 = [b.x - ux * (b.w / 2 + 4), b.fy + 22, b.z - uz * (b.w / 2 + 4)], pts = [], n = 12, yaw = -Math.atan2(dz, dx);
        for (let k = 0; k <= n; k++) { const u = k / n; pts.push([p0[0] + (p1[0] - p0[0]) * u, p0[1] + (p1[1] - p0[1]) * u - Math.sin(u * PI) * 7, p0[2] + (p1[2] - p0[2]) * u]); }
        S.add(tube(pts, .5, 3), '#b9b2a2');
        for (let k = 1; k < n; k++) { if (rnd() < .25) continue; const h = 9 + rnd() * 7; S.add(box(6.5, h, .8), pick(cloths), pts[k][0], pts[k][1] - h / 2, pts[k][2], (rnd() - .5) * .3, yaw, 0, 1, .1); }
      }
      // Racks of fish gone dry, either side of the way in; a bell post; lamp posts down the channel with lamps strung between.
      for (const s of [1, -1]) {
        const [x, z] = round(s * .56, 292);
        S.at(x, 0, z, 0, s * .56 + PI / 2, 0);
        S.add(box(64, 2.4, 30), plank, 0, 14, 0); for (const sx of [-1, 1]) for (const sz of [-1, 1]) S.add(cyl(1.6, 2.2, 48, 5), post, sx * 28, -8, sz * 12);
        for (const sx of [-1, 1]) for (const t of [-1, 1]) S.add(box(1.4, 34, 1.4), post, sx * 24, 30, t * 5, t * -.3, 0, 0);
        S.add(box(52, 1.4, 1.4), post, 0, 45, 0);
        for (let k = 0; k < 7; k++) S.add(cyl(.3, 1.9, 9, 4), k % 3 ? '#9fb0c8' : '#c9b89a', -21 + k * 7, 39, 0, 0, 0, 0, [1, 1, .4]);
        S.home();
      }
      const bell = new T.Group(); { const [x, z] = round(.3, 352); S.add(cyl(2.2, 3, 110, 6), post, x, 26, z).add(box(30, 2.6, 2.6), post, x + 10, 78, z); bell.position.set(x + 21, 77, z); group.add(bell); const b = bag(); b.add(cyl(.4, .4, 9, 4), post, 0, -4.5, 0).add(cyl(3.4, 9.5, 14, 8), '#b08a3a', 0, -15, 0).add(orb(2, 5, 4), '#6a5320', 0, -23, 0); b.mesh(solid(), bell); }
      tickers.push(time => { bell.rotation.z = Math.sin(time * 1.1) * .16 + Math.sin(time * 2.7) * .04; });
      for (const s of [1, -1]) {
        let before = null;
        for (let k = 0; k < 5; k++) {
          const x = s * (70 + k * 3), z = 430 - k * 56, h = 30;
          S.add(cyl(1.5, 2.2, h + 30, 5), post, x, (h - 30) / 2, z, 0, 0, s * -.04); lamp(x, h + 2, z, 3); A.add(poolGeo(46, '#a8701c'), null, x, 1.8, z);
          if (before) { const pts = []; for (let j = 0; j <= 6; j++) { const u = j / 6; pts.push([before[0] + (x - before[0]) * u, h - 2 - Math.sin(u * PI) * 7, before[2] + (z - before[2]) * u]); } S.add(tube(pts, .4, 3), '#b9b2a2'); for (let j = 1; j < 6; j++) G.add(orb(1.5, 5, 3), j % 2 ? gold : '#ff9a4a', pts[j][0], pts[j][1] - 2, pts[j][2]); }
          before = [x, h, z];
        }
      }
      // Boats nobody took.
      for (const [a, r, turn, roll, y] of [[1.35, 214, .4, 0, .5], [4.6, 208, 2.2, 0, .5], [2.3, 196, 1, PI, 5], [5.5, 232, .2, .5, -2]]) { const [x, z] = round(a, r); S.at(x, y, z, roll, turn, 0).add(hullGeo(38, 14, 6, '#6a5c56', '#4a4250', '#7a7078'), null).home(); }
      S.mesh(solid()); G.mesh(glow({ rate: 5.3, depth: .07 }), group, false); A.mesh(shine({ opacity: .3, rate: 4.1, depth: .1 }), group, false);
      // Paper lanterns set adrift, still going round the lagoon and out along the channel.
      const D = dice(60), where = (i, time, p) => {
        const d = D[i];
        if (i % 4 === 3) { const u = (d[0] + time * .004 * (.5 + d[1])) % 1; p.set((d[2] - .5) * 90 + Math.sin(time * .2 + i) * 6, 3, 150 + u * 300); }
        else { const th = d[0] * TAU + time * (.012 + d[1] * .02), r = 146 + d[2] * 96 + Math.sin(time * .13 + i) * 8; p.set(Math.sin(th) * r, 3, Math.cos(th) * r); }
        p.y = 3 + Math.sin(time * 1.3 + i * 2.1) * .7;
      };
      swarm(box(5, 6.5, 5), glow({ color: '#ffd27c', vertexColors: false, rate: 7.7, depth: .08 }), 60, (i, time, p, e) => { where(i, time, p); e.set(Math.sin(time * 1.1 + i) * .06, D[i][3] * TAU, Math.cos(time * .9 + i) * .06); });
      swarm(poolGeo(17, '#c8862a', 10), shine({ opacity: .34, rate: 6.3, depth: .12 }), 60, (i, time, p) => { where(i, time, p); p.y = 1.6; });
    };

    // ================= The Spiral Pit: carved stones winding down into a whirl =================
    sets.spiralpit = () => {
      const S = bag(), G = bag(), A = bag();
      const stones = ['#4b4862', '#565272', '#413e58'], violet = '#a97cff', pale = '#f1e9ff';
      const glyph = R => { const pts = []; for (let k = 0; k <= 26; k++) { const u = k / 26, th = u * TAU * 2.1 + .6, r = R * (.1 + .9 * u); pts.push([Math.cos(th) * r, Math.sin(th) * r, 0]); } return ribbon(pts, R * .17, [0, 0, 1], u => mixc(pale, violet, u)); };
      const shardGeo = (r, h, n = 5) => lathe([[r * .72, 0], [r, h * .2], [r * .8, h * .72], [0, h]], n);
      const crystals = (x, z, n, h, share = .35) => {
        for (let k = 0; k < n; k++) {
          const hh = h * (k ? .35 + rnd() * .6 : 1), lit = k === 1 || rnd() < share, B = lit ? G : S;
          B.at(x + (rnd() - .5) * h * .36, -6, z + (rnd() - .5) * h * .36, k ? .15 + rnd() * .6 : .08, rnd() * TAU, 0);
          B.add(lit ? tint(shardGeo(hh * .2, hh), (px, py) => mixc('#8a58f0', pale, Math.max(0, py / hh) ** 1.5)) : shardGeo(hh * .2, hh), lit ? null : pick(['#a892f0', '#8e74e6', '#c9b8ff', '#e2d8ff']), 0, 0, 0, 0, 0, 0, 1, .16).home();
        }
        A.add(poolGeo(h * 1.5, '#5231a8'), null, x, 1.8, z);
      };
      // The spiral: two and a quarter turns inward, each stone shorter, deeper and leaning further toward the middle.
      const N = 40, seat = [];
      for (let i = 0; i < N; i++) {
        const t = i / (N - 1), a = PI + t * TAU * 2.25, r = 338 - 202 * Math.pow(t, .9), [x, z] = round(a, r), w = 62 - t * 26, d = 17 - t * 5, h = 196 - t * 152, y0 = -22 - t * 26, lean = .03 + t * .34 + (rnd() - .5) * .05, yaw = a + PI + (rnd() - .5) * .12;
        S.at(x, y0, z, lean, yaw, (rnd() - .5) * .08).add(slab(w, h + 30, d, .78, (rnd() - .5) * .16), pick(stones), 0, -30, 0, 0, 0, 0, 1, .1);
        S.add(box(w * .8, 2.4, d + 2), '#7e7aa2', 0, h * .12, 0);
        const R = Math.min(w * .38, h * .34);
        G.at(x, y0, z, lean, yaw, 0).add(glyph(R), null, 0, h * .58, d / 2 + .8).add(glyph(R), null, 0, h * .58, -d / 2 - .8, 0, PI, 0).home();
        seat.push([x, z, h + y0, a, r]);
        if (i % 4 === 2) crystals(...round(a + .06, r + 30), 5, 40 + (1 - t) * 36);
      }
      S.home();
      // Steps going down under the water, and the dark mouth of the pit. The middle is left alone.
      for (const [r1, r0, y, c] of [[236, 180, -8, '#48436a'], [180, 126, -26, '#332e50']]) { S.add(new T.RingGeometry(r0, r1, 24).rotateX(-PI / 2), c, 0, y, 0, 0, 0, 0, 1, .12); S.add(cyl(r0, r0, 18, 24, true), dim(c, .7), 0, y - 9, 0); }
      S.add(cyl(126, 96, 70, 24, true), '#17132a', 0, -61, 0);
      // Crystal: two great clusters by the way in, a ring of small ones at the lip.
      crystals(128, 372, 8, 124, .45); crystals(-136, 356, 7, 104, .45);
      for (let k = 0; k < 7; k++) { const a = .5 + k / 7 * (TAU - 1) + rnd() * .2; crystals(...round(a, 142 + rnd() * 10), 3, 34 + rnd() * 12, .5); }
      for (let k = 0; k < 8; k++) { const a = rnd() * TAU, [x, z] = round(a, 340 + rnd() * 80); if (!lane(x, z, 90)) crystals(x, z, 5, 44 + rnd() * 40, .3); }
      S.mesh(solid()); G.mesh(glow({ rate: 1.7, depth: .2 }), group, false); A.mesh(shine({ opacity: .34, rate: 1.7, depth: .2 }), group, false);
      // The whirl: three arms of light turning on the water, and a ring of marks turning the other way.
      const whirl = new T.Group(), ring = new T.Group(), W = bag(), R = bag(); whirl.position.y = 2; ring.position.y = 2.2; group.add(whirl, ring);
      for (let k = 0; k < 3; k++) { const pts = []; for (let j = 0; j <= 24; j++) { const u = j / 24, th = k * TAU / 3 + u * 2.7, r = 58 + u * 172; pts.push([Math.cos(th) * r, 0, Math.sin(th) * r]); } W.add(ribbon(pts, u => 5 + 30 * Math.sin(PI * u), [0, 1, 0], (u, v) => dim(mixc(pale, violet, u), Math.sin(PI * u) ** 1.4 * (v ? .25 : 1)))); }
      for (let k = 0; k < 16; k++) R.add(tint(new T.RingGeometry(240, 249, 3, 1, k / 16 * TAU, .2).rotateX(-PI / 2), () => k % 4 ? dim(violet, .55) : pale));
      W.mesh(shine({ opacity: .55, rate: .9, depth: .22 }), whirl, false); R.mesh(shine({ opacity: .5, rate: 1.3, depth: .2 }), ring, false);
      let spin = 0;
      tickers.push((time, level, dt = 0) => { spin += dt * .4 * Math.max(0, level - 1); whirl.rotation.y = time * .1 + spin; ring.rotation.y = -time * .045; });
      // Over the first and tallest stone a crystal hangs in the air and turns, on a shaft of light.
      const key = new T.Group(), K = bag(), B = bag(), s0 = seat[0]; key.position.set(s0[0], s0[2] + 66, s0[1]); group.add(key);
      K.add(tint(lathe([[0, -54], [21, -12], [21, 12], [0, 54]], 5), (x, y) => mixc(violet, pale, Math.abs(y) / 54)));
      const turner = K.mesh(glow({ rate: 1.1, depth: .2 }), key, false);
      for (const ry of [0, PI / 2]) B.add(tint(new T.PlaneGeometry(46, 260), (x, y) => dim(violet, Math.max(0, .5 + y / 260) * (1 - Math.abs(x) / 23))), null, 0, -130, 0, 0, ry, 0);
      B.add(orb(34, 8, 6), dim(violet, .4));
      B.mesh(shine({ opacity: .4, rate: 1.1, depth: .25 }), key, false);
      tickers.push(time => { turner.rotation.y = time * .6; key.position.y = s0[2] + 66 + Math.sin(time * .8) * 6; });
      // Broken pieces of the stones hang where they came loose.
      const D = dice(18), bits = new T.IcosahedronGeometry(1, 0);
      swarm(bits, M('#5a5674'), 18, (i, time, p, e, s) => { const d = D[i], st = seat[Math.floor(d[0] * 30)]; const k = (st[4] + 18 + d[1] * 30) / st[4]; p.set(st[0] * k, Math.max(8, st[2] * (.5 + d[2] * .7)) + Math.sin(time * .6 + i * 1.9) * 5, st[1] * k); e.set(time * .1 * (d[3] - .5) + i, time * .16 + i * 2, i); s.set(4 + d[3] * 6, 3 + d[1] * 5, 3 + d[2] * 4); });
    };

    // ================= The Lily Court: pads broad as decks, lotus taller than a mast, stone frogs with their offerings =================
    sets.lilycourt = () => {
      const S = bag(), G = bag(), A = bag();
      const greens = ['#2f6f3c', '#3d8a46', '#4f9e4a', '#27603c'], stone = '#8c988a', moss = '#6a9c40', pink = '#ee6f9c', rose = '#f78fb3', blush = '#ffd3e0';
      // A giant pad: a shallow dish with a cut in it and an upturned rim, each wedge its own shade.
      const padGeo = (r, cup = .035, lip = .07, n = 16, notch = .42) => {
        const out = [], col = [], cA = rgb(pick(greens)), cB = rgb(pick(greens)), cR = rgb(rnd() < .5 ? '#b0596c' : '#7fbf5a'), put = (c, k, ...p) => { for (const v of p) { out.push(v[0], v[1], v[2]); col.push(c[0] * k, c[1] * k, c[2] * k); } };
        for (let j = 0; j < n; j++) {
          const a0 = notch / 2 + (TAU - notch) * j / n, a1 = notch / 2 + (TAU - notch) * (j + 1) / n, k = j % 2 ? 1.1 : .9, P = (a, q, y) => [Math.sin(a) * r * q, y, Math.cos(a) * r * q];
          const i0 = P(a0, .5, r * cup * .3), i1 = P(a1, .5, r * cup * .3), o0 = P(a0, 1, r * cup), o1 = P(a1, 1, r * cup), t0 = P(a0, 1.03, r * (cup + lip)), t1 = P(a1, 1.03, r * (cup + lip));
          put(cA, 1.12 * k, [0, 0, 0], i0, i1); put(cB, k, i0, o0, o1, i0, o1, i1); if (lip) put(cR, 1, o0, t0, t1, o0, t1, o1);
        }
        return fromTris(out, col);
      };
      const petalGeo = (len, wid) => { const o = [0, 0, 0], l = [-wid / 2, len * .5, len * .16], r = [wid / 2, len * .5, len * .16], m = [0, len * .5, len * .25], t = [0, len, len * .1], hi = [1.3, 1.5, 1.4], lo = [1, 1, 1], mid = [1.12, 1.2, 1.16]; return fromTris([...o, ...l, ...m, ...o, ...m, ...r, ...l, ...t, ...m, ...m, ...t, ...r], [...hi, ...mid, ...mid, ...hi, ...mid, ...mid, ...mid, ...lo, ...mid, ...mid, ...lo, ...mid]); };
      // A lotus: outer petals lie open and catch the light, inner petals stand and give their own.
      const lotus = (x, y, z, s, open, tilt = 0, yaw = 0) => {
        const rings = [[8, open * 1.2, 1, S, pink], [8, open * .75, .86, S, rose], [5, open * .32, .66, G, blush]];
        rings.forEach(([n, beta, len, B, c], ri) => { for (let j = 0; j < n; j++) B.at(x, y, z, beta, j / n * TAU + ri * .4 + yaw, 0).add(petalGeo(s * len, s * .46), c, 0, 0, s * .06, 0, 0, 0, 1, .1); B.home(); });
        G.add(cyl(s * .17, s * .12, s * .2, 7), '#ffd766', x, y + s * .12, z);
      };
      const stalk = (x, z, h, dx, dz, r = 2.6) => { const pts = []; for (let k = 0; k <= 6; k++) { const u = k / 6; pts.push([x + dx * u * u, -12 + (h + 12) * u, z + dz * u * u]); } S.add(tube(pts, r, 5), '#3a6a35'); return [x + dx, h, z + dz]; };
      // A stone frog on its plinth, facing the middle, a bowl of offerings lit in front of it.
      const idol = (x, z, a, k, hat) => {
        S.at(x, 0, z, 0, a + PI, 0, k); G.at(x, 0, z, 0, a + PI, 0, k);
        S.add(cyl(60, 66, 6, 8), '#59635c', 0, -1, 0).add(cyl(46, 52, 12, 8), '#687268', 0, 4, 0);
        S.add(rock(34, .1, 1), stone, 0, 40, -4, 0, 0, 0, [1.18, .96, 1.06], .1).add(orb(22, 7, 5), '#929c8e', 0, 31, 20, 0, 0, 0, [1.1, 1, .7]);
        S.add(rock(27, .08, 1), stone, 0, 70, 12, 0, 0, 0, [1.32, .76, 1.06], .1);
        for (const s of [-1, 1]) {
          // Eyes that stand up out of the head and are lit from within; forelegs splayed; great folded thighs.
          S.add(orb(13.5, 7, 5), '#a9b4a4', s * 20, 86, 13).add(cyl(7.5, 10, 44, 6), stone, s * 29, 28, 31, .15, 0, s * -.2).add(box(22, 5, 17), '#687268', s * 34, 10.5, 39, 0, s * -.3, 0).add(rock(20, .1, 0), stone, s * 40, 25, -10, 0, 0, 0, [.85, 1, 1.4]).add(box(26, 5, 13), '#687268', s * 50, 10.5, 6, 0, s * -.5, 0);
          G.add(box(14, 4, 2), '#ff8ab4', s * 20, 88, 26.2).add(box(13, 2, 5), '#ff8ab4', s * 20, 99.6, 14);
          S.add(box(9, 2.6, 3), '#2b352e', s * 27, 65, 37, 0, s * .5, s * .35);
        }
        S.add(box(48, 2.8, 3), '#2b352e', 0, 62, 40.5);
        S.add(rock(18, .22, 0), moss, 0, 84, -6, 0, 0, 0, [1.3, .34, 1]).add(rock(22, .22, 0), moss, 0, 66, -26, 0, 0, 0, [1.4, .5, .9]);
        if (hat) S.add(padGeo(25, .02, .06, 12), null, 0, 92, -12, -.4, 1, 0);
        S.add(cyl(13, 8, 7, 8), '#59635c', 0, 11.5, 60); G.add(orb(6, 6, 4), '#ff9cc0', 0, 21, 60, 0, 0, 0, [1, 1.7, 1]);
        for (let j = 0; j < 4; j++) S.add(orb(3.4, 5, 4), j % 2 ? '#e2a23a' : '#cf4f45', -16 + j * 10.5, 11, 51 + (j % 2) * 5);
        S.home(); G.home();
        if (hat) lotus(x - Math.sin(a + PI) * 14 * k, 99 * k, z - Math.cos(a + PI) * 14 * k, 13 * k, .8);
        A.add(poolGeo(120 * k, '#c04a78'), null, x + Math.sin(a + PI) * 60 * k, 1.8, z + Math.cos(a + PI) * 60 * k);
      };
      const taken = [];
      const free = (x, z, r) => !lane(x, z, 62 + r) && Math.hypot(x, z) > 126 + r && taken.every(t => Math.hypot(x - t[0], z - t[1]) > (r + t[2]) * .94);
      // The court: the great idol at the back, lesser ones round the ring, two at the way in.
      idol(...round(PI, 284), PI, 1.7, true); taken.push([...round(PI, 284), 118]);
      for (const [a, r, k] of [[1.2, 250, .78], [2.15, 262, .66], [4.13, 262, .7], [5.08, 250, .8], [.47, 330, .56], [-.47, 330, .56]]) { const [x, z] = round(a, r); idol(x, z, a, k, false); taken.push([x, z, 62 * k]); }
      // Pads on the water.
      for (let i = 0, tries = 0; i < 30 && tries < 600; tries++) {
        const r = 30 + rnd() * rnd() * 62, a = rnd() * TAU, [x, z] = round(a, 150 + r + rnd() * 250); if (!free(x, z, r)) continue;
        S.add(padGeo(r), null, x, 1.2, z, 0, rnd() * TAU, 0, 1, .1); taken.push([x, z, r]); i++;
        if (r > 52 && rnd() < .6) { lotus(x + (rnd() - .5) * r * .6, 2.4, z + (rnd() - .5) * r * .6, 20 + rnd() * 12, 1.2, 0, rnd()); A.add(poolGeo(100, '#c04a78'), null, x, 2, z); }
      }
      // Leaves held up on stalks like parasols, and lotus standing over them: open, and in bud.
      for (let i = 0; i < 11; i++) { const a = .6 + (TAU - 1.2) * i / 10 + (rnd() - .5) * .2, [x, z] = round(a, 300 + rnd() * 100), h = 50 + rnd() * 80, top = stalk(x, z, h, (rnd() - .5) * 30, (rnd() - .5) * 30, 3); S.add(padGeo(34 + rnd() * 26, .26, 0, 12, .2), null, top[0], top[1] - 4, top[2], (rnd() - .5) * .7, rnd() * TAU, (rnd() - .5) * .7, 1, .1); }
      for (const [a, r, h, s, open] of [[PI - .5, 300, 176, 46, .9], [PI + .5, 300, 160, 42, .95], [1.7, 318, 120, 34, .9], [4.6, 322, 132, 36, .85], [.86, 300, 96, 30, 1], [5.42, 304, 88, 30, .95], [2.72, 248, 84, 26, .2], [3.56, 244, 70, 24, .22], [1.0, 372, 110, 26, .18], [5.2, 380, 118, 28, .2], [2.4, 372, 140, 30, .24]]) {
        const [x, z] = round(a, r), top = stalk(x, z, h, (rnd() - .5) * 36, (rnd() - .5) * 36); lotus(top[0], top[1], top[2], s, open, 0, rnd()); if (open > .5) A.add(poolGeo(s * 4, '#c04a78'), null, top[0], 2, top[2]);
      }
      // Reeds in thickets round the outside.
      for (let i = 0; i < 16; i++) {
        const a = rnd() * TAU, [x, z] = round(a, 330 + rnd() * 100); if (lane(x, z, 84)) continue;
        for (let j = 0, n = 9 + ((rnd() * 7) | 0); j < n; j++) { const h = 50 + rnd() * 66; S.at(x + (rnd() - .5) * 44, -8, z + (rnd() - .5) * 44, (rnd() - .5) * .22, 0, (rnd() - .5) * .22).add(cyl(.5, 1.8, h, 4), pick(['#7a8a3a', '#566b2a', '#8f9c48']), 0, h / 2, 0); if (j % 2) S.add(cyl(2.5, 2.5, 12, 5), '#5d3d24', 0, h * .9, 0); }
      }
      S.home();
      S.mesh(solid()); G.mesh(glow({ rate: 1.5, depth: .14 }), group, false); A.mesh(shine({ opacity: .3, rate: 1.5, depth: .2 }), group, false);
      // Fireflies over the pads; fallen petals going slowly round on the water.
      const D = dice(64), F = dice(44);
      swarm(orb(1.6, 4, 3), shine({ color: '#eaff8c', vertexColors: false, opacity: .95, rate: 2.6 }), 64, (i, time, p, e, s) => { const d = D[i], [x, z] = round(d[0] * TAU, 130 + d[1] * 280); p.set(x + Math.sin(time * (.3 + d[2] * .3) + i) * 24, 10 + d[2] * 90 + Math.sin(time * .5 + i * 1.7) * 8, z + Math.cos(time * (.25 + d[3] * .3) + i * 2) * 24); s.setScalar(.35 + Math.max(0, Math.sin(time * (1 + d[3]) + i * 2.3)) * 1.2); });
      swarm(fromTris([0, 0, -4, 2.6, 0, 0, 0, 0, 4, 0, 0, -4, 0, 0, 4, -2.6, .8, 0]), wrap(new T.MeshLambertMaterial({ color: '#ffc4d8', side: T.DoubleSide, flatShading: true })), 44, (i, time, p, e) => { const d = F[i], th = d[0] * TAU + time * (.012 + d[1] * .02), r = 132 + d[2] * 270; p.set(Math.sin(th) * r, 1.5, Math.cos(th) * r); e.y = d[3] * TAU + time * .1 * (d[1] - .5); });
    };

    // ================= The Walkers' Field: poles and flags on a pale flat, old ribs, the prints of something tall =================
    sets.walkerfield = () => {
      const S = bag(), G = bag(), A = bag();
      const woods = ['#aab4bc', '#8c98a4', '#c4ccd2'], cloths = ['#f4f7f9', '#c2d9ec', '#86add4', '#f4f7f9', '#e9eef2'], orange = '#ff9a3c', bone = '#eff1e8';
      // The flat itself, just under the water, and bars of sand that break the surface.
      { const g = new T.CircleGeometry(432, 26).rotateX(-PI / 2), p = g.attributes.position, ks = Array.from({ length: 26 }, () => .86 + rnd() * .2); for (let i = 1; i < p.count; i++) { const k = ks[(i - 1) % 26]; p.setXYZ(i, p.getX(i) * k, 0, p.getZ(i) * k); } S.add(g, '#cfe2e8', 0, -5, 0, 0, 0, 0, 1, .05); }
      for (let i = 0; i < 10; i++) { const a = rnd() * TAU, [x, z] = round(a, 170 + rnd() * 230); if (lane(x, z, 80)) continue; S.add(rock(1, .25, 1), '#deecf0', x, -.9, z, 0, rnd() * TAU, 0, [40 + rnd() * 40, 1.5, 16 + rnd() * 20], .03); }
      // Poles in three rough rings, hung with flags from head to head, some with a lamp.
      const pennant = () => fromTris([-5.5, 0, 0, 5.5, 0, 0, 0, -16, 0]);
      const hang = (p0, p1, sag, gapEvery = 0) => {
        const L = Math.hypot(p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]), n = Math.max(4, Math.round(L / 12)), pts = [], yaw = -Math.atan2(p1[2] - p0[2], p1[0] - p0[0]);
        for (let k = 0; k <= n; k++) { const u = k / n; pts.push([p0[0] + (p1[0] - p0[0]) * u, p0[1] + (p1[1] - p0[1]) * u - Math.sin(u * PI) * sag, p0[2] + (p1[2] - p0[2]) * u]); }
        S.add(tube(pts, .45, 3), '#dfe5ea');
        for (let k = 1; k < n; k++) S.at(pts[k][0], pts[k][1], pts[k][2], .6, yaw, 0).add(pennant(), k % 5 === 2 ? '#f29a4a' : cloths[k % cloths.length], 0, 0, 0, 0, 0, 0, 1, .06);
        S.home();
      };
      const rings = [[172, 10, 120, 160], [262, 15, 150, 205], [352, 19, 110, 215]], heads = [];
      rings.forEach(([R, n, h0, h1], ri) => {
        const row = [];
        for (let i = 0; i < n; i++) {
          const a = (i + .5) / n * TAU + (rnd() - .5) * .12, [x, z] = round(a, R + (rnd() - .5) * 30); if (lane(x, z, 64)) { row.push(null); continue; }
          const h = h0 + rnd() * (h1 - h0), l1 = (rnd() - .5) * .07, l2 = (rnd() - .5) * .07, top = [x - h * l2, h, z + h * l1];
          S.at(x, 0, z, l1, 0, l2).add(cyl(1.3, 2.7, h + 30, 5), pick(woods), 0, (h - 30) / 2, 0).home();
          if (rnd() < .45) { G.add(orb(3, 6, 4), orange, top[0] + 4, top[1] - 12, top[2], 0, 0, 0, [1, 1.35, 1], .05); S.add(box(7, 1, 1), '#8c98a4', top[0] + 2, top[1] - 6, top[2]); A.add(poolGeo(40, '#a85a16'), null, top[0] + 4, 1.8, top[2]); }
          row.push(top);
        }
        for (let i = 0; i < n; i++) { const p = row[i], q2 = row[(i + 1) % n]; if (p && q2 && ri < 2) hang([p[0], p[1] * .94, p[2]], [q2[0], q2[1] * .94, q2[2]], 16); }
        heads.push(row);
      });
      for (let i = 0; i < heads[0].length; i += 2) { const p = heads[0][i]; if (!p) continue; let best = null, bd = 1e9; for (const q2 of heads[1]) if (q2) { const d = Math.hypot(q2[0] - p[0], q2[2] - p[2]); if (d < bd) { bd = d; best = q2; } } if (best) hang([p[0], p[1] * .8, p[2]], [best[0], best[1] * .8, best[2]], 12); }
      // Long streamers let go on the wind from the tallest poles.
      for (const p of heads[2].filter(Boolean).filter((_, i) => i % 2 === 0)) { const pts = []; for (let k = 0; k <= 10; k++) pts.push([p[0] + k * 12, p[1] - 3 - k * k * .5 + Math.sin(k * 1.1 + p[0]) * 4, p[2] + k * 5 + Math.sin(k * .8 + p[2]) * 7]); S.add(ribbon(pts, 7, [0, 1, .5]), rnd() < .3 ? '#f29a4a' : pick(cloths)); }
      // Ribs of things that died here, bleached.
      const ribs = (x, z, yaw, n, size, gap) => {
        S.at(x, 0, z, 0, yaw, 0);
        const L = n * gap;
        for (let i = 0; i <= n * 2; i++) S.add(rock(size * .1, .15, 0), bone, 0, 5 + Math.sin(i / (n * 2) * PI) * size * .1, -L / 2 + i * gap / 2, 0, 0, 0, [1.3, 1, 1.4], .04);
        for (let i = 0; i < n; i++) { const k = Math.sin((i + .5) / n * PI) * .5 + .5, zz = -L / 2 + (i + .5) * gap; for (const sd of [1, -1]) { if (rnd() < .1) continue; const pts = [], H = size * (.7 + k * .6), brk = rnd() < .22 ? .5 + rnd() * .25 : 1; for (let j = 0; j <= 9; j++) { const u = j / 9 * brk; pts.push([sd * H * .62 * Math.sin(u * PI * .82), 4 + H * (1 - Math.cos(u * PI * .78)) * .72, zz + u * gap * .3]); } S.add(tube(pts, u => size * .06 * (1 - u * .62), 5), bone, 0, 0, 0, 0, 0, 0, 1, .05); } }
        S.home();
      };
      ribs(...round(PI + .62, 292), 2.2, 7, 96, 36); ribs(...round(5.35, 318), .5, 5, 56, 26); ribs(...round(1.75, 356), 1.2, 4, 40, 22);
      // The prints: rings of pale sand with three long toes, crossing the field beside the middle.
      const steps = [], dir = [.87, .49], perp = [-.49, .87];
      for (let i = 0; i < 14; i++) {
        const along = -400 + i * 62, side = i % 2 ? 26 : -26, x = perp[0] * (-158 + side) + dir[0] * along, z = perp[1] * (-158 + side) + dir[1] * along;
        S.at(x, 0, z, 0, Math.atan2(dir[0], dir[1]), 0);
        S.add(new T.TorusGeometry(27, 2.6, 4, 12).rotateX(PI / 2), '#f8fbfc', 0, .7, 0, 0, 0, 0, [1, .6, 1], .03).add(flat(24, 12), '#2f6294', 0, .6, 0);
        for (const t of [-.5, 0, .5]) S.add(box(5, 2, 34), '#f8fbfc', Math.sin(t) * 42, .5, Math.cos(t) * 42, 0, t, 0, 1, .03);
        steps.push([x, z]);
      }
      S.home();
      // The effigy at the back: poles and cloth lashed into the shape of one of them, lamps for its eyes.
      {
        const k = .9; S.at(0, 0, -270, 0, 0, 0, k); G.at(0, 0, -270, 0, 0, 0, k);
        for (const s of [1, -1]) {
          S.add(tube([[s * 50, -24, 8], [s * 31, 62, -5], [s * 8, 142, 0]], 2.8, 5), woods[0]).add(tube([[s * 42, -24, -10], [s * 28, 62, 3], [s * 9, 142, 0]], 2.2, 5), woods[1]).add(orb(5, 6, 4), '#e9eef2', s * 30, 62, -1);
          S.add(tube([[s * 42, 197, 0], [s * 60, 132, 10], [s * 52, 70, 24]], 1.9, 4), woods[1]);
          for (const f of [-1, 0, 1]) S.add(tube([[s * 52, 70, 24], [s * (52 + f * 5), 52, 28 + f * 2]], .9, 3), woods[1]);
          G.add(orb(4.2, 6, 4), orange, s * 52, 46, 28, 0, 0, 0, [1, 1.35, 1]);
        }
        S.add(cyl(7.5, 4.4, 64, 6), '#dfe5ea', 0, 168, 0).add(box(88, 3, 3), woods[0], 0, 197, 0);
        for (let j = 0; j < 10; j++) { const len = 46 + rnd() * 52; S.add(box(7, len, .8), cloths[j % cloths.length], -40 + j * 8.8, 196 - len / 2, 2.5, (rnd() - .5) * .16, 0, (rnd() - .5) * .06, 1, .05); }
        S.add(orb(1, 7, 5), '#f9fbfc', 0, 224, 4, 0, 0, 0, [15, 22, 7]);
        for (const [ex, ey, ez] of [[6, 229, 10.6], [-6, 229, 10.6], [4, 220, 11], [-4, 220, 11], [0, 236, 9.4]]) G.add(orb(2.3, 5, 4), orange, ex, ey, ez);
        for (const s of [-1, 1]) for (const t of [.5, 1]) { const pts = []; for (let j = 0; j <= 5; j++) { const u = j / 5; pts.push([s * t * (6 + u * 26), 242 + u * 22 - u * u * 14 * t, 2 - u * 6]); } S.add(tube(pts, 1, 3), '#dfe5ea'); S.add(box(7, 9, .8), t === 1 ? '#f29a4a' : '#f6b7a8', pts[5][0], pts[5][1] - 5, pts[5][2]); }
        S.home(); G.home(); A.add(poolGeo(130, '#a85a16'), null, 0, 1.8, -250);
      }
      // Small cairns with a candle, down the way in and by the prints.
      const cairn = (x, z) => { for (let j = 0; j < 3; j++) S.add(rock(7 - j * 1.8, .2, 0), j ? '#b9c4cc' : '#9aa6b0', x, 2 + j * 6.5, z, 0, rnd() * TAU, 0, [1, .7, 1]); G.add(orb(1.8, 5, 4), orange, x, 20, z, 0, 0, 0, [1, 1.5, 1]); A.add(poolGeo(30, '#a85a16'), null, x, 1.8, z); };
      for (const s of [1, -1]) for (let k = 0; k < 5; k++) cairn(s * 70, 430 - k * 58);
      for (const i of [2, 5, 9, 12]) cairn(steps[i][0] + perp[0] * 52, steps[i][1] + perp[1] * 52);
      S.mesh(solid('#26323c')); G.mesh(glow({ rate: 6.7, depth: .08 }), group, false); A.mesh(shine({ opacity: .32, rate: 5.1, depth: .1 }), group, false);
      // Light walks down the line of prints, one after the other, as if something still does.
      const ringGeo = new T.RingGeometry(18, 36, 16).rotateX(-PI / 2), ringMat = new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .7, blending: T.AdditiveBlending, depthWrite: false }), tread = new T.InstancedMesh(ringGeo, ringMat, steps.length), m4 = new T.Matrix4(), c = new T.Color();
      steps.forEach((s, i) => { tread.setMatrixAt(i, m4.makeTranslation(s[0], 2, s[1])); tread.setColorAt(i, c.setRGB(.1, .1, .1)); }); tread.frustumCulled = false; made.push(ringGeo, ringMat, tread); group.add(tread);
      tickers.push((time, level) => { for (let i = 0; i < steps.length; i++) { const v = (.06 + .8 * Math.max(0, Math.sin(time * 1.15 - i * .62)) ** 8) * Math.min(1.5, level); tread.setColorAt(i, c.setRGB(v * .8, v * .92, v)); } tread.instanceColor.needsUpdate = true; });
      // Low mist drifting across.
      const D = dice(10);
      swarm(poolGeo(1, '#bcd4e4', 22), shine({ opacity: .13, rate: .4, depth: .2 }), 10, (i, time, p, e, s) => { const d = D[i]; p.set(((d[0] * 900 + time * (5 + d[2] * 6)) % 900) - 450, 5 + (i % 3) * 5, (d[1] - .5) * 760); s.set(150 + d[3] * 110, 1, 90 + d[2] * 70); });
    };

    // ================= The Frost Nest: a crown of ice, feathers of ice, and the northern lights standing over it =================
    sets.frostnest = () => {
      const S = bag(), G = bag(), A = bag();
      const tips = [];
      const shardGeo = (r, h, n = 5) => lathe([[r * .9, -24], [r, h * .08], [r * .62, h * .62], [0, h]], n);
      const spireGeo = (r, h, n = 5) => tint(shardGeo(r, h, n), (x, y) => mixc('#46a4ea', '#ffffff', Math.pow(Math.max(0, Math.min(1, y / h)), .6)));
      const tipOf = (x, z, h, lean, a) => [x + Math.sin(a) * Math.sin(lean) * h, Math.cos(lean) * h, z + Math.cos(a) * Math.sin(lean) * h];
      const spire = (x, z, a, h, r, lean) => {
        S.at(x, 0, z, lean, a, 0).add(spireGeo(r, h), null, 0, 0, 0, 0, rnd() * TAU, 0, 1, .1).home(); tips.push(tipOf(x, z, h, lean, a));
        for (let k = 0, n = 2 + ((rnd() * 3) | 0); k < n; k++) { const b = rnd() * TAU, hh = h * (.22 + rnd() * .26); S.at(x + Math.sin(b) * r * .8, 0, z + Math.cos(b) * r * .8, .45 + rnd() * .5, b, 0).add(spireGeo(r * .42, hh, 4), null, 0, 0, 0, 0, rnd() * TAU, 0, 1, .1).home(); }
        const lit = rnd() < .5 ? '#6affb0' : '#b48cff', b = a + PI + (rnd() - .5); G.at(x + Math.sin(b) * r * 1.2, 0, z + Math.cos(b) * r * 1.2, .3, b, 0).add(shardGeo(r * .26, h * .2, 4), lit).home();
        A.add(poolGeo(r * 2.6, dim(lit, .5)), null, x + Math.sin(b) * r * 1.2, 1.8, z + Math.cos(b) * r * 1.2);
      };
      // A feather of ice: a long blade with a raised quill and stepped barbs, arching forward.
      const featherGeo = (len, wid, segs = 8) => {
        const out = [], col = [], w = u => wid * Math.pow(Math.sin(PI * Math.pow(u, .7)), .8) * (1 - u * .2) + wid * .04, c = u => mixc('#79bfe8', '#f6fdff', u), bend = y => (y / len) ** 2 * len * .2;
        for (let i = 0; i < segs; i++) {
          const u0 = i / segs, u1 = (i + 1) / segs, y0 = u0 * len, y1 = u1 * len, w0 = w(u0 + .35 / segs), w1 = w(u1) * .86, c0 = c(u0), c1 = c(u1);
          for (const sd of [1, -1]) { const a = [0, y0, wid * .14 + bend(y0)], b = [sd * w0, y0 + len * .035, bend(y0)], d = [sd * w1, y1, bend(y1)], e = [0, y1, wid * .14 + bend(y1)]; out.push(...a, ...b, ...d, ...a, ...d, ...e); col.push(...c0, ...dim(c0, .86), ...dim(c1, .86), ...c0, ...dim(c1, .86), ...c1); }
        }
        return fromTris(out, col);
      };
      const plume = (x, z, a, lean, n, len, wid, spread) => {
        for (let j = 0; j < n; j++) {
          const t = n > 1 ? j / (n - 1) * 2 - 1 : 0, L = len * (1 - Math.abs(t) * .32), th = t * spread;
          S.at(x, 0, z, lean, a, 0).add(featherGeo(L, wid), null, 0, 6, 0, 0, 0, th, 1, .08);
          G.at(x, 0, z, lean, a, 0).add(ribbon([[0, L * .1, wid * .15], [0, L * .5, wid * .15 + L * .05], [0, L * .92, wid * .15 + L * .17]], 2.4, [0, 0, 1]), t * t < .2 ? '#7dffc0' : '#b89cff', 0, 6, 0, 0, 0, th);
          tips.push([x + Math.sin(a) * Math.sin(lean) * L * .9 - Math.cos(a) * Math.sin(th) * L * .9, Math.cos(lean) * Math.cos(th) * L, z + Math.cos(a) * Math.sin(lean) * L * .9 + Math.sin(a) * Math.sin(th) * L * .9]);
        }
        S.home(); G.home();
      };
      // The crown: spires leaning out all round, the tallest at the back between two great sprays of feathers.
      spire(...round(PI, 272), PI, 214, 36, .08);
      for (const s of [1, -1]) { const a = PI + s * .7, [x, z] = round(a, 268); plume(x, z, a, .3, 7, 206, 30, 1.05); spire(...round(a + s * .16, 306), a, 96, 22, .4); }
      [.6, 1.04, 1.5, 1.96, 4.32, 4.78, 5.24, 5.68].forEach((a, i) => { const [x, z] = round(a + (rnd() - .5) * .08, 258 + rnd() * 18); spire(x, z, a, i % 2 ? 122 + rnd() * 24 : 168 + rnd() * 26, 24 + rnd() * 8, .12 + rnd() * .14); if (i % 2) plume(...round(a + .2, 304), a + .2, .45, 5, 100, 19, .8); });
      // The nest: a rim of splinters of ice, grey driftwood and snow, open toward the way in.
      for (let i = 0; i < 84; i++) {
        const a = .4 + rnd() * (TAU - .8), [x, z] = round(a, 134 + rnd() * 44), y = 1 + rnd() * 17, yaw = a + PI / 2 + (rnd() - .5) * .9, tip = PI / 2 - (rnd() - .3) * .5;
        if (i % 5 === 0) S.at(x, y, z, tip, yaw, 0).add(cyl(2.6, 3.8, 60 + rnd() * 30, 5), '#9aa2b2', 0, 0, 0).home();
        else if (i % 7 === 1) S.add(rock(13 + rnd() * 9, .2, 0), '#f6fbff', x, 3, z, 0, rnd() * TAU, 0, [1.3, .5, 1], .03);
        else S.at(x, y, z, tip, yaw, 0).add(spireGeo(4 + rnd() * 5, 50 + rnd() * 50, 4), null, 0, -20, 0, 0, rnd() * TAU, 0, 1, .1).home();
      }
      for (const a of [.9, 1.6, 2.3, 4.0, 4.7, 5.4]) plume(...round(a, 172), a, .95, 4, 66, 15, .75);
      // Floes: white on top, blue underneath, all round the outside. One has an old boat frozen into it.
      const floe = (x, z, r) => { const sx = .8 + rnd() * .5, yw = rnd() * TAU; S.add(cyl(r, r * .96, 4, 7), '#f6fbff', x, 1.2, z, 0, yw, 0, [sx, 1, 1], .04).add(cyl(r * 1.12, r * .8, 10, 7), '#86c2ea', x, -5.5, z, 0, yw, 0, [sx, 1, 1], .06); };
      for (let i = 0; i < 26; i++) { const a = rnd() * TAU, [x, z] = round(a, 196 + rnd() * 236); if (lane(x, z, 70)) continue; floe(x, z, 16 + rnd() * rnd() * 46); }
      { const [x, z] = round(.5, 338); floe(x, z, 50); S.at(x, 2, z, .32, .8, 0).add(hullGeo(50, 17, 9, '#6f6a70', '#4c4a58', '#8c8a94'), null).add(cyl(.9, 1.3, 40, 5), '#5a565e', -4, 22, 0, 0, 0, .3).home(); S.add(rock(10, .2, 0), '#f6fbff', x - 12, 5, z + 8, 0, 0, 0, [1.5, .5, 1]); }
      S.mesh(solid('#2c649c')); G.mesh(glow({ rate: .9, depth: .25 }), group, false); A.mesh(shine({ opacity: .3, rate: .9, depth: .25 }), group, false);
      // The lights: three curtains standing in the air behind and beside the crown, green at the foot, violet above.
      const green = [.08, 1, .42], violet = [.5, .16, 1];
      [[306, PI - 1.25, PI + 1.25, 168, 120], [372, PI - .2, PI + 1.7, 206, 104], [352, PI - 1.8, PI - .1, 190, 96]].forEach(([R, a0, a1, y0, h], k) => {
        const lower = [], upper = [], n = 26;
        for (let i = 0; i <= n; i++) { const u = i / n, a = a0 + (a1 - a0) * u, r = R * (1 + .07 * Math.sin(a * 5 + k * 2)), y = y0 + 16 * Math.sin(a * 3 + k), x = Math.sin(a) * r, z = Math.cos(a) * r; lower.push([[x, y, z], [x, y + h * .42, z]]); upper.push([[x, y + h * .42, z], [x * 1.03, y + h, z * 1.03]]); }
        const fade = u => Math.sin(PI * u) ** .7 * (.75 + .25 * Math.sin(u * 37 + k)), B = bag(), holder = new T.Group(); group.add(holder);
        B.add(strip(lower, (u, v) => v ? dim(violet, .7 * fade(u)) : dim(green, fade(u)))).add(strip(upper, (u, v) => v ? [0, 0, 0] : dim(violet, .7 * fade(u))));
        B.mesh(shine({ opacity: .24, rate: .5 + k * .13, depth: .3, phase: k * 2.3 }), holder, false);
        tickers.push(time => { holder.rotation.y = Math.sin(time * .13 + k * 2) * .06; holder.position.y = Math.sin(time * .21 + k) * 9; });
      });
      // Glints on the points of the ice.
      const D = dice(tips.length);
      swarm(new T.OctahedronGeometry(1, 0), shine({ color: '#eaffff', vertexColors: false, opacity: .95, rate: 3 }), tips.length, (i, time, p, e, s) => { const t = tips[i]; p.set(t[0], t[1], t[2]); e.y = time + i; s.setScalar(.2 + 4.5 * Math.max(0, Math.sin(time * (1.2 + D[i][0]) + i * 1.7)) ** 6); });
    };

    // The first two lairs were cut from single-colour bags; they still are.
    const plain = () => {
      const pos = [], m4 = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), v = new T.Vector3();
      return {
        add(geometry, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) {
          const g = geometry.index ? geometry.toNonIndexed() : geometry, p = g.attributes.position;
          m4.compose(new T.Vector3(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), typeof s === 'number' ? new T.Vector3(s, s, s) : new T.Vector3(...s));
          for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m4); pos.push(v.x, v.y, v.z); }
          if (g !== geometry) g.dispose(); geometry.dispose();
          return this;
        },
        mesh(mat, parent = group) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); made.push(g); const m = new T.Mesh(g, mat); m.castShadow = true; parent.add(m); return m; },
      };
    };

    if (plan === 'gate') {
      // The Pale Gate: a red gate standing alone in a white sea, its doors barred on whatever is kept behind them.
      // (The game draws it at less than half this size, so everything here is cut large.)
      const red = plain(), deep = plain(), black = plain(), gold = plain(), stone = plain(), paper = plain(), rope = plain(), wood = plain(), N = bag();
      for (const side of [1, -1]) {
        red.add(cyl(27, 34, 360, 8), side * 190, 110, 0);
        black.add(cyl(44, 50, 46, 8), side * 190, 8, 0).add(cyl(36, 36, 14, 8), side * 190, 286, 0);
        gold.add(cyl(35.5, 35.5, 8, 8), side * 190, 40, 0).add(cyl(30, 30, 8, 8), side * 190, 228, 0);
        // A leaning brace pillar behind each post.
        red.add(cyl(13, 16, 250, 6), side * 190, 70, -74, .2, 0, 0).add(cyl(13, 16, 250, 6), side * 190, 70, 74, -.2, 0, 0);
        red.add(box(16, 14, 150), side * 190, 150, 0);
      }
      red.add(box(480, 30, 24), 0, 236, 0);
      for (const side of [1, -1]) gold.add(box(10, 34, 28), side * 236, 236, 0);
      // The great lintel curls up at both ends, under a black roof with deep eaves: from above the roof is what is seen.
      for (let i = -5; i <= 5; i++) {
        const x = i * 54, lift = 34 * (i / 5) ** 2, tilt = i / 5 * .2;
        red.add(box(56, 34, 44), x, 300 + lift, 0, 0, 0, tilt);
        black.add(box(60, 14, 62), x, 324 + lift, 0, 0, 0, tilt);
        for (const s of [1, -1]) { black.add(box(61, 9, 70), x, 322 + lift, s * 58, s * .34, 0, tilt); deep.add(box(9, 9, 150), x + 18, 314 + lift, 0, 0, 0, tilt).add(box(9, 9, 150), x - 18, 314 + lift, 0, 0, 0, tilt); }
        gold.add(box(56, 9, 14), x, 335 + lift, 0, 0, 0, tilt);
        if (Math.abs(i) === 5) gold.add(box(12, 40, 50), x + Math.sign(i) * 30, 304 + lift + 6, 0, 0, 0, tilt).add(box(14, 26, 176), x + Math.sign(i) * 32, 322 + lift, 0, 0, 0, tilt);
      }
      // A second, smaller roof rides on the first.
      red.add(box(250, 26, 30), 0, 356, 0);
      for (let i = -2; i <= 2; i++) { const x = i * 54, lift = 20 * (i / 2) ** 2, tilt = i / 2 * .18; for (const s of [1, -1]) black.add(box(61, 9, 54), x, 378 + lift, s * 30, s * .4, 0, tilt); gold.add(box(56, 9, 12), x, 390 + lift, 0, 0, 0, tilt); }
      black.add(box(50, 62, 12), 0, 268, 0); gold.add(box(38, 50, 14), 0, 268, 0); black.add(box(30, 42, 16), 0, 268, 0);
      // Doors, a hand's breadth ajar, studded and sealed.
      for (const side of [1, -1]) {
        const leaf = new T.Group(); leaf.position.set(side * 160, 0, 0); leaf.rotation.y = side * -.16; group.add(leaf);
        const d = plain(), s = plain(), p = plain(), b = plain();
        d.add(box(150, 290, 14), -side * 77, 85, 0);
        b.add(box(154, 12, 18), -side * 77, 200, 0).add(box(154, 12, 18), -side * 77, 110, 0).add(box(154, 12, 18), -side * 77, 30, 0);
        for (let r = 0; r < 5; r++) for (let c = 0; c < 5; c++) s.add(orb(5, 6, 4), -side * (22 + c * 27), 52 + r * 34, 9);
        for (let k = 0; k < 4; k++) p.add(box(16, 44, 1.5), -side * (30 + rnd() * 100), 70 + rnd() * 110, 9.5, 0, 0, (rnd() - .5) * .5);
        d.mesh(M('#8a2417'), leaf); b.mesh(M('#2b211b'), leaf); s.mesh(M('#d9a53a'), leaf); p.mesh(M('#f4efe2'), leaf);
        tickers.push((time, level = 1) => { const push = 1 + Math.max(0, level - 1) * 2.5; leaf.rotation.y = side * -(.16 + .035 * push * Math.max(0, Math.sin(time * .35)) ** 6 + .01 * push * Math.sin(time * 9) * Math.max(0, Math.sin(time * .35)) ** 12); });
      }
      wood.add(box(330, 26, 20), 0, 150, 16, 0, 0, .03);
      for (const side of [1, -1]) black.add(box(24, 44, 30), side * 120, 150, 16);
      // A heavy rope hangs across, with paper streamers.
      for (let i = 0; i < 16; i++) {
        const t = i / 15, x = -175 + t * 350, y = 214 - Math.sin(t * Math.PI) * 26, nx = -175 + (i + 1) / 15 * 350, ny = 214 - Math.sin((i + 1) / 15 * Math.PI) * 26;
        if (i < 15) rope.add(cyl(8 + Math.sin(t * Math.PI) * 5, 8 + Math.sin(t * Math.PI) * 5, Math.hypot(nx - x, ny - y) + 4, 6), (x + nx) / 2, (y + ny) / 2, 22, 0, 0, Math.atan2(ny - y, nx - x) + Math.PI / 2);
        if (i % 3 === 1) for (let k = 0; k < 3; k++) paper.add(box(12, 13, 1.5), x + (k % 2 ? 5 : -5), y - 18 - k * 12, 22, 0, 0, k % 2 ? .5 : -.5);
      }
      // Chains run from the posts down into the water.
      for (const side of [1, -1]) for (let k = 0; k < 9; k++) black.add(box(9, 16, 5), side * (176 - k * 15), 120 - k * 15, 30 + k * 9, .5, k % 2 ? .8 : 0, side * .75);
      // A long avenue of stone lamps leads to it across the water.
      const flames = [];
      for (let i = 0; i < 14; i++) for (const side of [1, -1]) {
        const x = side * (96 + i * 5), z = 170 + i * 120, lean = (rnd() - .5) * .14, h = 54 + rnd() * 18;
        stone.add(cyl(7, 10, h, 6), x, h / 2 - 12, z, lean, rnd() * TAU, lean).add(box(26, 7, 26), x, h - 10, z, lean, 0, lean).add(cyl(2, 19, 14, 4), x, h + 13, z, lean, Math.PI / 4, lean);
        flames.push([x, h - 1, z]);
        if (i % 2 === 0) red.add(cyl(4, 5, 60, 6), side * 150, 14, z + 60, (rnd() - .5) * .2, 0, (rnd() - .5) * .2);
      }
      // A stone sill lies awash between the posts; islets of stone stand off to either side, each with its lamp.
      N.add(box(372, 14, 86), '#5d5a56', 0, -5, 0, 0, 0, 0, 1, .1);
      for (let k = 0; k < 8; k++) {
        const s = k % 2 ? 1 : -1, x = s * (300 + rnd() * 250), z = -60 + k * 210 + rnd() * 80, r = 52 + rnd() * 40, y = r * .26;
        N.add(rock(r, .25, 1, .5), '#5d5a56', x, -r * .1, z, 0, rnd() * TAU, 0, [1.3, 1, 1], .12).add(rock(r * .5, .25, 0, .6), '#6b6863', x + r * .8, -4, z + r * .4);
        N.add(cyl(7, 10, 44, 6), '#74706a', x, y + 20, z).add(box(26, 7, 26), '#74706a', x, y + 42, z).add(cyl(2, 19, 14, 4), '#74706a', x, y + 62, z, 0, PI / 4, 0);
        flames.push([x, y + 51, z]);
      }
      // Great red seals and long strips of paper lie on the water where they were set adrift.
      for (let k = 0; k < 13; k++) {
        const mid = k % 3 === 2, r = mid ? 24 + rnd() * 8 : 46 + rnd() * 30, x = mid ? (rnd() - .5) * 90 : (k % 2 ? 1 : -1) * (190 + rnd() * 190), z = 200 + k * 118 + rnd() * 60;
        N.at(x, 1.6, z, 0, rnd() * TAU, 0).add(cyl(r, r, 2.4, 12), '#c8321e', 0, 0, 0, 0, 0, 0, 1, .05).add(new T.TorusGeometry(r * .8, 2.6, 4, 14).rotateX(PI / 2), '#d9a53a', 0, 1.8, 0).add(box(r * .9, 1.2, r * .16), '#211c1a', 0, 2, -r * .26).add(box(r * .16, 1.2, r * .9), '#211c1a', 0, 2, 0).add(box(r * .6, 1.2, r * .14), '#211c1a', 0, 2, r * .3).home();
      }
      for (let k = 0; k < 9; k++) { const x0 = (rnd() - .5) * 620, z0 = 100 + rnd() * 1350, pts = []; for (let j = 0; j <= 12; j++) pts.push([x0 + Math.sin(j * .7 + k) * 26, 1.4, z0 + j * 24]); N.add(ribbon(pts, 14), '#f7f3e8', 0, 0, 0, 0, 0, 0, 1, .03); }
      red.mesh(M('#c8321e')); deep.mesh(M('#8a2417')); black.mesh(M('#211c1a')); gold.mesh(M('#d9a53a')); stone.mesh(M('#5d5a56')); paper.mesh(M('#f7f3e8')); rope.mesh(M('#e2d3a6')); wood.mesh(M('#3a2a1e')); N.mesh(solid());
      const lit = new T.MeshBasicMaterial({ color: '#ffc86a' }), lampGeo = new T.BoxGeometry(11, 11, 11), lamps = new T.InstancedMesh(lampGeo, lit, flames.length), m4 = new T.Matrix4();
      flames.forEach((f, i) => lamps.setMatrixAt(i, m4.makeTranslation(f[0], f[1], f[2]))); made.push(lit, lampGeo); group.add(lamps);
      const halo = new T.MeshBasicMaterial({ color: '#ffffff', vertexColors: true, transparent: true, opacity: .4, blending: T.AdditiveBlending, depthWrite: false }), haloGeo = poolGeo(84, '#ffb040'), haloes = new T.InstancedMesh(haloGeo, halo, flames.length);
      flames.forEach((f, i) => haloes.setMatrixAt(i, m4.makeTranslation(f[0], 2.4, f[2]))); made.push(halo, haloGeo); group.add(haloes);
      tickers.push((time, level = 1) => { const L = Math.min(1.5, .3 + .7 * level); lit.color.setRGB(L, (.72 + .08 * Math.sin(time * 7.3)) * L, (.36 + .06 * Math.sin(time * 11)) * L); halo.opacity = Math.min(.9, (.38 + .07 * Math.sin(time * 7.3)) * level); });
    } else if (plan === 'watchers') {
      // The Hundred Watchers: little stone figures standing in the shallows, all turned to the one in the middle.
      const figure = plain(), P = bag();
      figure.add(cyl(5, 7.5, 15, 6), 0, 7.5, 0).add(orb(7.2, 7, 5), 0, 20, 0, 0, 0, 0, [1.05, .92, 1]).add(cyl(2.6, 2.6, 2.4, 6), 6.6, 21, 0, 0, 0, Math.PI / 2).add(cyl(2.6, 2.6, 2.4, 6), -6.6, 21, 0, 0, 0, Math.PI / 2)
        .add(cyl(1.6, 1.6, 2, 6), 2.6, 21.5, 6.6, Math.PI / 2).add(cyl(1.6, 1.6, 2, 6), -2.6, 21.5, 6.6, Math.PI / 2).add(cyl(3.6, 2.2, 2.4, 6), 0, 11, 7.4).add(box(13, 3, 5), 0, 10, 5.4);
      const holder = new T.Group(), stoneMat = M('#ffffff'), one = figure.mesh(stoneMat, holder), small = 96, rim = 7, count = small + rim;
      const all = new T.InstancedMesh(one.geometry, stoneMat, count), m4 = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), c = new T.Color(), lit = [];
      for (let i = 0; i < count; i++) {
        let x, z, s, sunk, fallen = false, lamp;
        if (i < small) {
          const ring = i === 0 ? 0 : 1 + Math.floor(Math.sqrt(i / 96) * 6), r = i === 0 ? 0 : 58 + ring * 30 + (rnd() - .5) * 22, a = rnd() * TAU; x = Math.cos(a) * r; z = Math.sin(a) * r;
          s = i === 0 ? 3.4 : .5 + rnd() * .45 + (rnd() < .08 ? .6 : 0); fallen = i && rnd() < .1; sunk = i === 0 ? 22 : rnd() * 14 * s * .4;
          // The way in from +z is a path, so nobody stands on it.
          if (i && Math.abs(x) < 34 && z > 40) x += Math.sign(x || 1) * 40;
          e.set(fallen ? 1.2 : (rnd() - .5) * .22, i === 0 ? 0 : Math.atan2(-x, -z) + (rnd() - .5) * .3, (rnd() - .5) * .22);
          lamp = !fallen && (i === 0 || rnd() < .09);
        } else {
          // Seven great ones stand at the rim, taller than a mast, every one with its bowl alight.
          const k = i - small, a = .5 + (TAU - 1) * k / (rim - 1), r = 290 + (rnd() - .5) * 16; x = Math.sin(a) * r; z = Math.cos(a) * r; s = 2.5 + rnd() * .9; sunk = 6 + rnd() * 10;
          e.set((rnd() - .5) * .12, Math.atan2(-x, -z), (rnd() - .5) * .12); lamp = true;
        }
        all.setMatrixAt(i, m4.compose(new T.Vector3(x, -sunk, z), q.setFromEuler(e), new T.Vector3(s, s, s)));
        const moss = rnd(); all.setColorAt(i, c.setRGB(.2 + moss * .1, .29 + moss * .1, .22 + moss * .04));
        if (lamp) lit.push([x + Math.sin(e.y) * 7.4 * s, -sunk + 12.6 * s, z + Math.cos(e.y) * 7.4 * s, s]);
      }
      all.castShadow = true; group.add(all);
      // A path of stepping stones comes in to the one in the middle, a low lamp at every fourth pair.
      for (let k = 0; k < 13; k++) for (const sd of [1, -1]) {
        const z = 345 - k * 22, x = sd * (17 + (rnd() - .5) * 4);
        P.add(cyl(10 + rnd() * 2, 11.5, 3.4, 6), k % 2 ? '#4f6152' : '#465649', x, .2, z, 0, rnd() * TAU, 0, 1, .12);
        if (k % 4 === 1) { P.add(cyl(2.4, 3.6, 14, 6), '#52635a', sd * 36, 5, z).add(cyl(5.4, 3, 3, 6), '#52635a', sd * 36, 12.6, z); lit.push([sd * 36, 15.4, z, .95]); }
      }
      P.mesh(solid());
      const fire = new T.MeshBasicMaterial({ color: '#ffb648' }), flameGeo = new T.SphereGeometry(1.5, 6, 4), flames = new T.InstancedMesh(flameGeo, fire, lit.length);
      lit.forEach((f, i) => flames.setMatrixAt(i, m4.compose(new T.Vector3(f[0], f[1], f[2]), q.identity(), new T.Vector3(f[3], f[3] * 1.3, f[3]))));
      made.push(fire, flameGeo); group.add(flames);
      const pool = new T.MeshBasicMaterial({ color: '#ffffff', vertexColors: true, transparent: true, opacity: .45, blending: T.AdditiveBlending, depthWrite: false }), poolShape = poolGeo(1, '#ffb040'), pools = new T.InstancedMesh(poolShape, pool, lit.length);
      lit.forEach((f, i) => pools.setMatrixAt(i, m4.compose(new T.Vector3(f[0], 1.2, f[2]), q.identity(), new T.Vector3(f[3] * 30, 1, f[3] * 30))));
      made.push(pool, poolShape); group.add(pools);
      tickers.push((time, level = 1) => { const k = .82 + .1 * Math.sin(time * 6.1) + .08 * Math.sin(time * 13.7), L = Math.min(1.5, .3 + .7 * level); fire.color.setRGB(L, .7 * k * L, .28 * k * L); pool.opacity = Math.min(.95, (.3 + .22 * k) * level); });
    } else sets[plan]();

    const mood = MOODS[plan]; let level = 1, clock = 0;
    return {
      group, kind, radius: mood.radius,
      mood: { tint: mood.tint.slice(), fog: mood.fog ? mood.fog.slice() : null, fogAmount: mood.fogAmount, weather: mood.weather, dread: mood.dread },
      // info (optional): { near: 0..1, awake: 0..1, slain }. Lights flare when the keeper wakes and go low when it is dead.
      update(dt, time, info) {
        const step = Number.isFinite(dt) ? Math.max(0, dt) : .016, near = info && Number.isFinite(info.near) ? info.near : .6, awake = info && Number.isFinite(info.awake) ? info.awake : 0;
        const want = info && info.slain ? .2 : (.72 + .28 * near) * (1 + .85 * awake);
        level += (want - level) * (1 - Math.exp(-step * 2.2));
        if (!Number.isFinite(time)) time = clock += step;
        for (const l of lights) {
          const f = 1 + l.depth * Math.sin(time * l.rate + l.phase) + l.depth * .5 * Math.sin(time * l.rate * 2.3 + l.phase * 2);
          if (l.add) l.m.opacity = Math.min(1, l.base * level * f); else l.m.color.copy(l.tone).multiplyScalar(Math.min(1.7, l.gain * (.3 + .7 * level) * f));
        }
        for (const t of tickers) t(time, level, step, info);
      },
      dispose() { for (const m of made) m.dispose(); },
    };
  }

  // ---- weather: one cloud of small cards round the boat, recycled as it moves ----
  const KINDS = {
    rain:    { color: '#cfe2ee', size: [.9, 30], fall: 620, drift: 60, sway: 0, spin: 0, opacity: .5, top: 300, lean: true },
    snow:    { color: '#ffffff', size: [4, 4], fall: 34, drift: 22, sway: 18, spin: 1, opacity: .9, top: 240 },
    petals:  { color: '#ffc4d6', size: [6, 4.4], fall: 26, drift: 46, sway: 26, spin: 3, opacity: .95, top: 200 },
    leaves:  { color: '#d9892e', size: [8, 5], fall: 30, drift: 54, sway: 30, spin: 2.4, opacity: .95, top: 200 },
    ash:     { color: '#3a3532', size: [4, 4], fall: 16, drift: 26, sway: 14, spin: 1.5, opacity: .8, top: 220 },
    embers:  { color: '#ff8a2a', size: [3, 3], fall: -38, drift: 22, sway: 20, spin: 2, opacity: 1, top: 200, basic: true },
    mist:    { color: '#ffffff', size: [420, 300], fall: 0, drift: 14, sway: 6, spin: 0, opacity: .05, top: 30, flat: true },
    fireflies: { color: '#d8ff7a', size: [3, 3], fall: 0, drift: 8, sway: 22, spin: 0, opacity: 1, top: 60 },
  };
  function create(T, count = 900) {
    // Every card is a soft dab: bright in the middle, gone at the edge.
    const dab = document.createElement('canvas'); dab.width = dab.height = 64;
    { const x = dab.getContext('2d'), gr = x.createRadialGradient(32, 32, 2, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.55, 'rgba(255,255,255,.75)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64); }
    const soft = new T.CanvasTexture(dab);
    const group = new T.Group(), geo = new T.PlaneGeometry(1, 1), mat = new T.MeshBasicMaterial({ color: '#ffffff', map: soft, transparent: true, opacity: 0, depthWrite: false, side: T.DoubleSide, fog: false });
    const mesh = new T.InstancedMesh(geo, mat, count); mesh.frustumCulled = false; mesh.count = 0; mesh.renderOrder = 6; group.add(mesh);
    const SPAN = 1100, seeds = new Float32Array(count * 4), r = rng(77);
    for (let i = 0; i < count * 4; i++) seeds[i] = r();
    const m4 = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), p = new T.Vector3(), s = new T.Vector3();
    let now = 'rain', shown = 0, clock = 0, strike = 6, again = false;
    const api = {
      group, flash: 0, kind: now,
      update(dt, { focus, kind = null, amount = 0, wind = [1, 0], storm = 0 }) {
        clock += dt;
        // Fade out, change what falls, fade back in.
        const want = kind && KINDS[kind] ? amount : 0;
        if (kind && kind !== now && KINDS[kind]) { shown = Math.max(0, shown - dt * 1.2); if (shown <= 0) { now = kind; api.kind = now; } }
        else shown += (want - shown) * (1 - Math.exp(-dt * .8));
        const K = KINDS[now], n = Math.round(count * Math.min(1, shown) * (K.flat ? .12 : 1));
        mesh.count = n; mat.opacity = K.opacity * Math.min(1, shown * 1.5); mat.color.set(K.color);
        const wx = wind[0], wz = wind[1], lean = K.lean ? Math.atan2(K.drift, K.fall) : 0;
        for (let i = 0; i < n; i++) {
          const a = seeds[i * 4], b = seeds[i * 4 + 1], c = seeds[i * 4 + 2], d = seeds[i * 4 + 3];
          const life = (c * 97 + clock * (Math.abs(K.fall) + 6) / K.top * (.7 + d * .6)) % 1, y = K.fall < 0 ? life * K.top : K.fall === 0 ? 6 + c * K.top : (1 - life) * K.top;
          let x = a * SPAN + wx * K.drift * clock * (.6 + d * .8) + Math.sin(clock * (.6 + d) + i) * K.sway, z = b * SPAN + wz * K.drift * clock * (.6 + d * .8) + Math.cos(clock * (.5 + d) + i * 1.7) * K.sway;
          x = ((x - focus.x) % SPAN + SPAN * 1.5) % SPAN - SPAN / 2 + focus.x; z = ((z - focus.z) % SPAN + SPAN * 1.5) % SPAN - SPAN / 2 + focus.z;
          p.set(x, y, z);
          if (K.flat) e.set(-Math.PI / 2, 0, d * TAU); else if (K.lean) e.set(0, Math.atan2(wx, wz), lean * (wx || wz ? 1 : 0)); else e.set(clock * K.spin * (.5 + a) + i, clock * K.spin * (.4 + b), i);
          const tw = now === 'fireflies' ? .4 + .6 * Math.max(0, Math.sin(clock * 2 * (.5 + d) + i)) : 1;
          s.set(K.size[0] * (.7 + d * .6) * tw, K.size[1] * (.7 + a * .6) * tw, 1);
          mesh.setMatrixAt(i, m4.compose(p, q.setFromEuler(e), s));
        }
        mesh.instanceMatrix.needsUpdate = true;
        // Lightning: a double flash now and then while a storm is on.
        api.flash = Math.max(0, api.flash - dt * 3.2);
        if (storm > .3) { strike -= dt * storm; if (strike <= 0) { api.flash = 1; api.struck = true; again = true; strike = 5 + r() * 14; } }
        if (again && api.flash < .6) { api.flash = .95; again = false; }
      },
      dispose() { geo.dispose(); mat.dispose(); soft.dispose(); },
    };
    return api;
  }

  globalThis.HushLairs = { build, kinds, has: kind => kinds.includes(kind) };
  globalThis.HushWeather = { create, KINDS };
})();
