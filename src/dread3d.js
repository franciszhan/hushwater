// Hushwater: dread on the great scale. Four things far too big for the boat, each mostly hidden by the water.
// HushDread.build(T, kind, seed, opts) -> { group, size, update(dt, s), dispose(), info() }     HushDread.kinds = [...]
//   opts.material(kind, material): called once for each material made here ('body' | 'glow'); what it returns is used.
//   Model space: Y up, the game camera looks from +Z toward -Z. The caller scales and places the group; `size` is the
//   reach of the model from its origin in model units (for culling). Every `look` is given in world axes [x, z] and is
//   turned into the model's frame through group.rotation.y; every `slide` is in world units and is read through group.scale.
//   'eye'  : unit 1 = its width. It lies flat, looking up (+Y); the lid seam runs along X, the lids part toward -Z and +Z.
//            update(dt, { time, open 0..1, look [x, z] -1..1, anger 0..1 })
//   'hump' : unit 1 = its radius. One arch of the worm's back along X, y = 0 the waterline when it is fully up.
//            update(dt, { time, up 0..1, slide }): the body travels toward +X through the arch, the arch stays.
//   'maw'  : unit 1 = the head's radius. The neck stands on the Y axis from y = -3; y = 0 is the waterline.
//            update(dt, { time, gape 0..1, look [x, z], hurt 0..1, lunge 0..1 })
//   'coil' : unit 1 = the loop's radius. A closed loop of body lying flat about y = 0.   update(dt, { time, slide })
// One to three meshes each: what never moves, what moves (vertices rewritten on the CPU: jointed parts each with a
// matrix, or body segments mapped along a curve), and what glows (additive).
(() => {
  'use strict';
  const TAU = Math.PI * 2, PI = Math.PI, RAD = PI / 180;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const ease = t => t * t * (3 - 2 * t);
  const fract = v => v - Math.floor(v);
  const mod = (a, n) => ((a % n) + n) % n;
  const rng = seed => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const hash = (x, y, z) => fract(Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453);
  // Smooth wander in -1..1.
  const wob = (t, k) => { const i = Math.floor(t), f = ease(t - i); return lerp(hash(i, k, 1.5), hash(i + 1, k, 1.5), f) * 2 - 1; };
  const V = {
    add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
    sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
    mad: (a, b, k) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k],
    mix: (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)],
    norm: a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
    cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  };
  const frame = t => { const u = V.norm(V.cross(Math.abs(t[1]) > .9 ? [1, 0, 0] : [0, 1, 0], t)); return [u, V.cross(t, u)]; };

  function kit(T, seed, opts) {
    const rnd = rng(seed * 7919 + 31), jit = rng(seed * 104729 + 7);
    const made = [], geos = [], hexes = new Map(), c0 = new T.Color();
    const rgb = c => { if (typeof c !== 'string') return c; let v = hexes.get(c); if (!v) { c0.set(c); v = [c0.r, c0.g, c0.b]; hexes.set(c, v); } return v; };
    const mix = (a, b, t) => { a = rgb(a); b = rgb(b); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; };
    const through = (kind, m) => { made.push(m); const r = opts.material ? opts.material(kind, m) : null; if (r && r !== m) made.push(r); return r || m; };
    const bodyMaterial = () => through('body', new T.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: T.DoubleSide }));
    const glowMaterial = () => through('glow', new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide, transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false, forceSinglePass: true }));
    const group = new T.Group();
    const parts = [];
    const part = () => { const p = { id: parts.length, w: new T.Matrix4() }; parts.push(p); return p; };
    const root = part();
    const mT = new T.Matrix4(), vP = new T.Vector3(), vS = new T.Vector3(), qI = new T.Quaternion();
    // out = turn (and scale) about a pivot, then shift.
    const about = (out, p, q, sx = 1, sy = 1, sz = 1, d) => out.compose(vP.set(p[0] + (d ? d[0] : 0), p[1] + (d ? d[1] : 0), p[2] + (d ? d[2] : 0)), q || qI, vS.set(sx, sy, sz)).multiply(mT.makeTranslation(-p[0], -p[1], -p[2]));

    function bag() {
      const pos = [], col = [], pid = [];
      const b = { part: root, jitter: .08, place: null };
      const push = (p, c, k, pt) => { const q = b.place ? b.place(p[0], p[1], p[2]) : p; pos.push(q[0], q[1], q[2]); col.push(c[0] * k, c[1] * k, c[2] * k); pid.push(pt.id); };
      b.verts = () => pid.length;
      b.triangles = () => pid.length / 3;
      b.tri = (a, e, c, color, pa, pe, pc) => { const cc = rgb(color), k = 1 + (jit() - .5) * 2 * b.jitter; pa = pa || b.part; push(a, cc, k, pa); push(e, cc, k, pe || pa); push(c, cc, k, pc || pa); return b; };
      b.grad = (a, e, c, ca, ce, cc) => { push(a, rgb(ca), 1, b.part); push(e, rgb(ce), 1, b.part); push(c, rgb(cc), 1, b.part); return b; };
      b.quad = (a, e, c, d, color, pa, pe, pc, pd) => { pa = pa || b.part; pe = pe || pa; pc = pc || pa; pd = pd || pa; return b.tri(a, e, c, color, pa, pe, pc).tri(a, c, d, color, pa, pc, pd); };
      // Rings of points joined into a skin; a colour rule is asked per quad (ring, segment); a ring may ride its own part.
      b.skin = (rings, color, o) => {
        o = o || {}; const closed = o.closed !== false, ps = o.parts, fn = typeof color === 'function' ? color : null;
        for (let i = 0; i + 1 < rings.length; i++) {
          const A = rings[i], B = rings[i + 1], n = A.length, pA = ps ? ps[i] : b.part, pB = ps ? ps[i + 1] : b.part;
          for (let j = 0; j < (closed ? n : n - 1); j++) { const tone = fn ? fn(i, j) : color; if (tone) b.quad(A[j], B[j], B[(j + 1) % n], A[(j + 1) % n], tone, pA, pB, pB, pA); }
        }
        return b;
      };
      b.fan = (ring, centre, color, open) => { for (let j = 0; j < ring.length - (open ? 1 : 0); j++) b.tri(centre, ring[j], ring[(j + 1) % ring.length], typeof color === 'function' ? color(j) : color); return b; };
      // A cone on a base point; o.squash flattens it to a blade, o.tip gives the upper part its own colour.
      b.spike = (base, dir, radius, length, sides, color, o) => {
        o = o || {}; const t = V.norm(dir), [u, v] = frame(t), ring = [], mid = [], apex = V.add(V.mad(base, t, length), o.bend || [0, 0, 0]);
        for (let j = 0; j < sides; j++) { const a = j / sides * TAU + (o.twist || 0), p = V.mad(V.mad(base, u, Math.cos(a) * radius), v, Math.sin(a) * radius * (o.squash || 1)); ring.push(p); if (o.tip) mid.push(V.mix(p, apex, .55)); }
        if (o.tip) { b.skin([ring, mid], color); b.fan(mid, apex, o.tip); } else b.fan(ring, apex, color);
        return b;
      };
      b.tube = (pts, rad, sides, color, o) => {
        o = o || {}; const rings = [], n = pts.length;
        for (let i = 0; i < n; i++) {
          const t = V.norm(V.sub(pts[Math.min(n - 1, i + 1)], pts[Math.max(0, i - 1)])), [u, v] = frame(t), r = typeof rad === 'function' ? rad(i / (n - 1)) : rad, ring = [];
          for (let j = 0; j < sides; j++) { const a = j / sides * TAU + (o.twist || 0); ring.push(V.mad(V.mad(pts[i], u, Math.cos(a) * r), v, Math.sin(a) * r)); }
          rings.push(ring);
        }
        b.skin(rings, typeof color === 'function' ? i => color(i / Math.max(1, n - 2)) : color);
        if (o.cap) b.fan(rings[n - 1], pts[n - 1], o.cap);
        return b;
      };
      b.ribbon = (pts, width, color, across) => {
        for (let i = 0; i + 1 < pts.length; i++) { const w = across || [0, 0, 1]; b.quad(V.mad(pts[i], w, -width), V.mad(pts[i], w, width), V.mad(pts[i + 1], w, width), V.mad(pts[i + 1], w, -width), color); }
        return b;
      };
      // Make the mesh. `reach` is the bounding radius in model units.
      b.mesh = (material, reach) => {
        const g = new T.BufferGeometry(), rest = new Float32Array(pos), attr = new T.BufferAttribute(new Float32Array(pos), 3), cattr = new T.BufferAttribute(new Float32Array(col), 3);
        g.setAttribute('position', attr); g.setAttribute('color', cattr); g.computeVertexNormals();
        g.boundingSphere = new T.Sphere(new T.Vector3(0, 0, 0), reach); geos.push(g);
        const mesh = new T.Mesh(g, material); mesh.matrixAutoUpdate = true; group.add(mesh);
        return { mesh, rest, attr, cattr, pid: new Uint8Array(pid), count: pid.length };
      };
      return b;
    }
    // Put every vertex that rides a part where its part now is.
    const pose = m => {
      const { rest, pid } = m, out = m.attr.array;
      for (let i = 0, n = pid.length; i < n; i++) {
        const id = pid[i]; if (!id) continue;
        const e = parts[id].w.elements, j = i * 3, x = rest[j], y = rest[j + 1], z = rest[j + 2];
        out[j] = e[0] * x + e[4] * y + e[8] * z + e[12]; out[j + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; out[j + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
      }
      m.attr.needsUpdate = true;
    };
    const dispose = () => { for (const g of geos) g.dispose(); for (const m of made) if (m && m.dispose) m.dispose(); geos.length = made.length = 0; if (group.parent) group.parent.remove(group); };
    return { T, seed, rnd, rgb, mix, group, part, root, parts, about, bag, pose, bodyMaterial, glowMaterial, dispose };
  }

  // One band of body armour in straight space: X along the body, the back toward +Y, th measured from the back round toward +Z.
  // The trailing edge (x0) flares and overlaps the band behind; the leading edge (x1) tucks under the band ahead.
  function armour(b, o) {
    const { x0, x1, r, th0, th1, sides, key } = o, prof = o.prof || (() => 1), flare = o.flare ?? .1, tuck = o.tuck ?? .84, jag = o.jag ?? 0, rough = o.rough ?? .05;
    const closed = Math.abs(th1 - th0 - TAU) < 1e-6, n = closed ? sides : sides + 1, A = [], M = [], L = [], I = [];
    for (let j = 0; j < n; j++) {
      const th = lerp(th0, th1, j / sides), p = r * prof(th), h1 = hash(key, j, 1), h2 = hash(key, j, 2), c = Math.cos(th), s = Math.sin(th);
      const rt = p * (1 + flare + (h1 - .5) * rough * 2), rm = p * (1 + (h2 - .5) * rough), rl = p * tuck, ri = p * (tuck - .05), xt = x0 + (j % 2 ? jag : -jag) * (.5 + h2);
      A.push([xt, rt * c, rt * s]); M.push([x0 + (x1 - x0) * .45, rm * c, rm * s]); L.push([x1, rl * c, rl * s]); I.push([xt + (x1 - x0) * .05, ri * c, ri * s]);
    }
    b.skin([A, M, L], (i, j) => o.color(lerp(th0, th1, (j + .5) / sides), i, j), { closed });
    b.skin([I, A], () => o.lip || '#0c1012', { closed });
  }

  // ------------------------------------------------------------------------------------------------------------ the eye
  function eye(K) {
    const { T, rnd, part, root, about, mix } = K;
    const R = .45, CY = -.38, C = [0, CY, 0], TOP = [0, CY + R, 0];
    // th: along the seam (toward +X); ph: round the seam's axis, from straight up toward +Z.
    const sph = (th, ph, rad) => [rad * Math.sin(th), CY + rad * Math.cos(th) * Math.cos(ph), rad * Math.cos(th) * Math.sin(ph)];
    // rho: away from straight up; psi: round the up axis.
    const cap = (rho, psi, rad) => [rad * Math.sin(rho) * Math.cos(psi), CY + rad * Math.cos(rho), rad * Math.sin(rho) * Math.sin(psi)];
    const S = K.bag(), D = K.bag(), G = K.bag();
    const upper = part(), lower = part(), iris = part(), pupil = part();

    // The mound: rings of armour plate round the socket, falling away into the dark.
    const RIM = [.31, .215], OUT = [.5, .415];
    const moundAt = (t, psi) => {
      const brow = Math.max(0, -Math.sin(psi));
      return [lerp(RIM[0], OUT[0], t) * Math.cos(psi), .042 - .12 * Math.pow(t, 1.4) + .03 * Math.sin(Math.min(1, t * 1.7) * PI) * (.4 + brow), lerp(RIM[1], OUT[1], t) * Math.sin(psi)];
    };
    const lift = (p, h) => [p[0], p[1] + h, p[2]];
    { // the dark under the plates, and the wall of the socket
      const rings = [], ts = [-1, 0, .2, .45, .72, 1.04];
      for (const t of ts) { const ring = []; for (let j = 0; j < 36; j++) { const p = moundAt(Math.max(0, t), j / 36 * TAU); ring.push(t < 0 ? [p[0] * .97, p[1] - .1, p[2] * .97] : lift(p, -.016)); } rings.push(ring); }
      S.jitter = .04; S.skin(rings, i => i === 0 ? '#0b0d0e' : i > 3 ? '#0f1517' : '#141b1c');
    }
    S.jitter = .1;
    const TB = [0, .2, .45, .72, 1.04], CNT = [15, 19, 24, 27], TONE = ['#8f9272', '#5d6b56', '#3f4d48', '#27333a'], THICK = [.034, .028, .024, .02];
    const tops = [];
    for (let r = 0; r < 4; r++) {
      const n = CNT[r], off = rnd() * TAU, ps = [];
      for (let i = 0; i < n; i++) ps.push(off + (i + (rnd() - .5) * .5) / n * TAU);
      ps.push(ps[0] + TAU);
      for (let i = 0; i < n; i++) {
        const gap = .012 / (.3 + r * .06), p0 = ps[i] + gap, p1 = ps[i + 1] - gap, pm = (p0 + p1) / 2, t0 = TB[r] + (r ? .014 : 0), t1 = TB[r + 1] - .014, tm = (t0 + t1) / 2;
        const brow = Math.max(0, -Math.sin(pm)), th = THICK[r] * (.75 + rnd() * .6) * (r === 0 ? 1 + brow * .9 : 1 + brow * .3);
        const base = [moundAt(t0, p0), moundAt(t0, p1), moundAt(t1, p1), moundAt(t1, p0)], mid = moundAt(tm + (rnd() - .5) * .04, pm + (rnd() - .5) * (p1 - p0) * .3);
        const top = base.map((p, k) => lift(V.mix(p, mid, .12), th * (k < 2 ? 1.1 : .75))), peak = lift(mid, th * 1.75);
        const tone = mix(mix(TONE[r], '#b9b596', rnd() < .16 ? .45 : 0), '#1c2424', rnd() * .25), dark = mix(tone, '#0b0f10', .62);
        for (let k = 0; k < 4; k++) {
          S.tri(peak, top[k], top[(k + 1) % 4], k === 0 ? mix(tone, '#d8d2b0', r === 0 ? .3 : .14) : k === 2 ? mix(tone, '#0b0f10', .25) : tone);
          S.quad(top[k], top[(k + 1) % 4], lift(base[(k + 1) % 4], -.02), lift(base[k], -.02), dark);
        }
        tops.push({ peak, r, pm, th });
      }
    }
    // Barnacles on the plates, and a brow of worn horn on the far lid.
    for (let i = 0; i < 34; i++) {
      const t = tops[Math.floor(rnd() * tops.length)], s = .007 + rnd() * .009;
      for (let k = 0, m = 1 + Math.floor(rnd() * 3); k < m; k++) S.spike([t.peak[0] + (rnd() - .5) * .04, t.peak[1] - .008, t.peak[2] + (rnd() - .5) * .04], [(rnd() - .5) * .5, 1, (rnd() - .5) * .5], s * (1 - k * .2), s * 1.5, 5, mix('#d9d2b6', '#9a947c', rnd()));
    }
    for (const t of tops) if (t.r === 0 && (Math.sin(t.pm) < -.25 || Math.abs(Math.cos(t.pm)) > .93) && rnd() < .8) S.spike(lift(t.peak, -.012), [Math.cos(t.pm) * .7, .8, Math.sin(t.pm) * .7], .02 + rnd() * .008, .05 + rnd() * .045, 5, '#3a3a30', { tip: '#c9c2a2' });
    { // an old wound across the plates
      const a = 2.2 + rnd() * .5, pts = []; for (let i = 0; i <= 4; i++) pts.push(lift(moundAt(.08 + i * .2, a + i * .09 + Math.sin(i * 2.1) * .03), .05 - i * .004));
      S.ribbon(pts, .009, '#b08078', [Math.cos(a + PI / 2), 0, Math.sin(a + PI / 2)]);
    }
    // The ball: dark and wet, so the iris is the only light thing in the socket.
    { const rings = []; for (let i = 0; i <= 8; i++) { const ring = []; for (let j = 0; j <= 12; j++) ring.push(sph(lerp(-54, 54, j / 12) * RAD, lerp(-40, 40, i / 8) * RAD, R)); rings.push(ring); }
      S.jitter = .12; S.skin(rings, (i, j) => { const d = Math.hypot(j - 5.5, (i - 3.5) * 1.4); return hash(i, j, K.seed) < .22 ? '#4a1c16' : d < 3.2 ? '#2a1613' : '#101211'; }, { closed: false }); }

    // The lids: shells that turn about the seam's axis and slide away under the mound.
    const s1 = rnd() * TAU, s2 = rnd() * TAU, seam = th => .014 * Math.sin(th * 8 + s1) + .009 * Math.sin(th * 21 + s2), GAP = .0035;
    const LIDTONE = ['#a59c7e', '#6d755d', '#48554a', '#313e3c'], ROWS = [0, 5, 13, 26, 44];
    const lid = (p, sign) => {
      D.part = p; D.jitter = .12;
      const cols = 14, TH = 62 * RAD, at = (th, s, rad) => sph(th, seam(th) + sign * (GAP + s * RAD), rad);
      for (let c = 0; c < cols; c++) {
        const a = lerp(-TH, TH, c / cols), e = lerp(-TH, TH, (c + 1) / cols);
        for (let r = 0; r < 4; r++) {
          const tone = mix(mix(LIDTONE[r], '#c9c3a4', rnd() < .14 ? .4 : 0), '#161d1e', rnd() * .22), hi = R + .034 - r * .002, lo = R + .021, mid = (ROWS[r] + ROWS[r + 1]) / 2;
          // each scale is two facets: a steep lit face toward the seam and a long back
          D.quad(at(a, ROWS[r], hi - .006), at(e, ROWS[r], hi - .006), at(e, lerp(ROWS[r], mid, .5), hi), at(a, lerp(ROWS[r], mid, .5), hi), mix(tone, '#e2dcbc', r === 0 ? .3 : .12));
          D.quad(at(a, lerp(ROWS[r], mid, .5), hi), at(e, lerp(ROWS[r], mid, .5), hi), at(e, ROWS[r + 1] + 1, lo), at(a, ROWS[r + 1] + 1, lo), tone);
        }
        D.quad(at(a, 0, R + .028), at(e, 0, R + .028), at(e, -.25, R + .003), at(a, -.25, R + .003), '#160b0a');
      }
    };
    lid(upper, -1); lid(lower, 1);
    D.part = upper; { const pts = [at2(-.3, 3), at2(-.2, 9), at2(-.06, 17), at2(.04, 27)]; D.ribbon(pts, .008, '#b88a80', [.8, 0, .6]); }
    function at2(th, s) { return sph(th, seam(th) - (GAP + s * RAD), R + .037); }

    // The iris: streaks running out from the pupil. Its colours are kept so anger can turn them.
    D.part = iris; D.jitter = .07;
    const RI = Math.asin(.19 / R), FR = [0, .3, .62, .88, 1], SEC = 36, irisFrom = D.verts();
    const STREAK = ['#d9b02c', '#b8a02a', '#6f8a2c', '#e2bc34', '#8e9a2a', '#57761f'];
    { const rings = [];
      for (let i = 0; i < FR.length; i++) { const ring = []; for (let j = 0; j < SEC; j++) ring.push(cap(RI * (FR[i] + (i === 1 || i === 2 ? (hash(i, j, K.seed + 3) - .5) * .16 : 0)), j / SEC * TAU, R + .004)); rings.push(ring); }
      const streak = []; for (let j = 0; j < SEC; j++) streak.push(STREAK[Math.floor(rnd() * STREAK.length)]);
      D.skin(rings, (i, j) => i === 0 ? mix('#f0cf45', streak[j], .3) : i === 1 ? streak[j] : i === 2 ? mix(streak[j], '#2e4a1c', .6) : '#0d120a');
    }
    const irisTo = D.verts();
    // The pupil: a slit across the seam, cut from black; it is squeezed and spread along X.
    D.part = pupil; D.jitter = 0;
    { const LP = .172, W0 = .042, n = 8, rad = R + .012, pt = (x, z) => [x, CY + Math.sqrt(rad * rad - x * x - z * z), z], w = t => W0 * Math.pow(Math.max(0, 1 - t * t), .7);
      for (let i = 0; i < n; i++) { const t0 = -1 + 2 * i / n, t1 = -1 + 2 * (i + 1) / n; D.quad(pt(-w(t0), LP * t0), pt(w(t0), LP * t0), pt(w(t1), LP * t1), pt(-w(t1), LP * t1), '#040506'); } }
    // The wet light on it, which stays where the sky is.
    D.part = root;
    { const spot = (rho, psi, a, e, tone) => { const ring = []; for (let k = 0; k < 6; k++) { const an = k / 6 * TAU; ring.push(cap((rho + a * Math.cos(an)) * RAD, (psi + e * Math.sin(an)) * RAD, R + .016)); } D.fan(ring, cap(rho * RAD, psi * RAD, R + .017), tone); };
      spot(11, 222, 3.4, 17, '#f6f8f0'); spot(15.5, 262, 1.3, 5, '#e6eee8'); }
    // The glow of the iris.
    G.part = iris;
    { const hot = [.95, .8, .3], warm = [.5, .46, .12], none = [0, 0, 0], n = 20, top = cap(0, 0, R + .008);
      for (let j = 0; j < n; j++) {
        const a = j / n * TAU, e = (j + 1) / n * TAU, m0 = cap(RI * .55, a, R + .008), m1 = cap(RI * .55, e, R + .008), o0 = cap(RI * 1.22, a, R + .008), o1 = cap(RI * 1.22, e, R + .008);
        G.grad(top, m0, m1, hot, warm, warm).grad(m0, o0, o1, warm, none, none).grad(m0, o1, m1, warm, none, warm);
      } }

    const body = K.bodyMaterial(), glow = K.glowMaterial();
    const Sm = S.mesh(body, .62), Dm = D.mesh(body, .62), Gm = G.mesh(glow, .62);
    Gm.mesh.renderOrder = 2;
    const calm = Dm.cattr.array.slice(irisFrom * 3, irisTo * 3);
    const q = new T.Quaternion(), q2 = new T.Quaternion(), eu = new T.Euler(), m = new T.Matrix4();
    let clock = 0, blinkIn = 4 + rnd() * 5, blinkAge = 9, lx = 0, lz = 0, vx = 0, vz = 0, tx = 0, tz = 0, snap = 0, angerWas = -1, blinks = 0;
    function update(dt, s) {
      s = s || {}; dt = clamp(+dt || 0, 0, .1); clock += dt;
      const time = s.time ?? clock, open = clamp(s.open ?? 1, 0, 1), anger = clamp(s.anger || 0, 0, 1), yaw = K.group.rotation.y, look = s.look || [0, 0];
      const wx = clamp(look[0] || 0, -1, 1), wz = clamp(look[1] || 0, -1, 1), gx = wx * Math.cos(yaw) - wz * Math.sin(yaw), gz = wx * Math.sin(yaw) + wz * Math.cos(yaw);
      // a slow blink now and then: shut fast, held a moment, opened slowly
      blinkIn -= dt; blinkAge += dt;
      if (blinkIn < 0 && open > .5) { blinkAge = 0; blinks++; blinkIn = 5 + hash(blinks, K.seed, 4) * 9 - anger * 2.5; }
      const blink = blinkAge < .14 ? ease(blinkAge / .14) : blinkAge < .26 ? 1 : blinkAge < .95 ? 1 - ease((blinkAge - .26) / .69) : 0;
      // the pupil jumps to a new place, overshoots and settles; the jump pinches it
      if (Math.hypot(gx - tx, gz - tz) > .22) snap = 1;
      tx = gx; tz = gz;
      const hx = tx + wob(time * .9, 3) * .05, hz = tz + wob(time * .9, 4) * .05;
      vx += ((hx - lx) * 90 - vx * 11) * dt; vz += ((hz - lz) * 90 - vz * 11) * dt; lx += vx * dt; lz += vz * dt;
      snap *= Math.exp(-dt * 2.6);
      const eff = open * (1 - blink), tw = eff > .04 ? wob(time * 5.3, 1) * (.5 + anger * 1.6) + (wob(time * .7, 2) > .72 ? 2.5 : 0) : wob(time * 1.1, 5) > .8 ? .6 : 0;
      const au = (31 * eff * (1 - anger * .18) + tw * .8) * RAD, al = (24 * eff * (1 - anger * .3) + tw * .35) * RAD;
      about(upper.w, C, q.setFromEuler(eu.set(-Math.max(0, au), 0, 0)));
      about(lower.w, C, q.setFromEuler(eu.set(Math.max(0, al), 0, 0)));
      const reach = 15 * RAD;
      q.setFromEuler(eu.set(clamp(lz, -1.3, 1.3) * reach - 3 * RAD * (1 - anger), 0, -clamp(lx, -1.3, 1.3) * reach * 1.25, 'ZXY'));
      about(iris.w, C, q);
      const wide = clamp(lerp(1.2, .2, anger) * (1 - .5 * snap) * lerp(1.3, 1, eff) + wob(time * 1.3, 6) * .05, .12, 2);
      pupil.w.multiplyMatrices(iris.w, about(m, TOP, q2.identity(), wide, 1, 1));
      const g = Math.pow(eff, 1.5) * (.3 + .45 * anger) * (1 + .12 * Math.sin(time * 1.7));
      if (glow.color) glow.color.setRGB(g, g * (1 - .5 * anger), g * (1 - .85 * anger));
      Gm.mesh.visible = g > .004;
      if (Math.abs(anger - angerWas) > .004) {
        angerWas = anger; const out = Dm.cattr.array, o = irisFrom * 3;
        for (let i = 0; i < calm.length; i += 3) {
          const r = calm[i], gr = calm[i + 1], b = calm[i + 2], lum = clamp((r + gr) * .8, 0, 1);
          out[o + i] = lerp(r, Math.min(1, Math.max(r, gr) * 1.2 + .04), anger); out[o + i + 1] = lerp(gr, gr * lerp(.2, .6, lum * lum), anger); out[o + i + 2] = lerp(b, b * .3, anger);
        }
        Dm.cattr.needsUpdate = true;
      }
      K.pose(Dm); K.pose(Gm);
    }
    update(0, { open: 0 });
    const triangles = S.triangles() + D.triangles() + G.triangles();
    return { size: .62, update, info: () => ({ kind: 'eye', meshes: 3, triangles, unit: 'width', fixed: S.triangles(), moving: D.triangles(), glow: G.triangles() }) };
  }

  // ----------------------------------------------------------------------------------------------------------- the hump
  function hump(K) {
    const { rnd, part, mix } = K;
    const N = 30, L = .2, RB = .36, RC = 1.6, YC = .1 - RC, AMAX = 66 * RAD, DIVE = 44 * RAD, CYCLE = N * L, LEAD = L * 2;
    const b = K.bag(), segs = [];
    const prof = th => 1 + .12 * Math.exp(-(th / .36) * (th / .36)) - .05 * Math.sin(th) * Math.sin(th);
    const ROCK = '#7b8272', ROCKLT = '#a3a58c', MOSS = '#667a48', SLATE = '#3d4a49', SLATEDK = '#263134', PALE = '#d2c3a4', PALEDK = '#8f8674', BONE = '#d9d2b6';
    const mastAt = 5, sparAt = 20;
    for (let k = 0; k < N; k++) {
      const sp = part(), from = b.verts(), key = K.seed * 31 + k * 7, r = RB * (1 + (hash(key, 1, 1) - .5) * .16); b.part = sp; b.jitter = .11;
      armour(b, {
        x0: -L * .32, x1: L, r, th0: -128 * RAD, th1: 128 * RAD, sides: 10, key, prof, flare: .09, tuck: .86, jag: L * .1, rough: .13, lip: '#161d1f',
        color: (th, row, j) => {
          const a = Math.abs(th), h = hash(key, j, row + 5);
          if (a < .78) return row === 0 ? (h < .3 ? mix(ROCKLT, BONE, .5) : h < .62 ? mix(ROCK, MOSS, .75) : ROCKLT) : (h < .4 ? mix(ROCK, MOSS, .5) : ROCK);
          if (a < 1.55) return row === 0 ? mix(SLATE, MOSS, h * .35) : SLATEDK;
          return row === 0 ? PALE : PALEDK;
        },
      });
      const top = r * 1.1, kind = hash(key, 2, 2);
      if (k === mastAt) {
        // a ship's mast, taken long ago: the pole, a yard, what is left of the sail, the stays, a red rag at the head
        const lean = [.03, .6, .2], foot = [0, top * .9, 0], head = V.add(foot, lean), wood = '#8a6a48', woodDk = '#5a4330';
        b.tube([foot, V.mix(foot, head, .5), head], t => .03 - t * .012, 4, t => t < .5 ? woodDk : wood, { cap: woodDk });
        const yc = V.mix(foot, head, .68), yd = [.26, .03, -.1], ya = V.mad(yc, yd, -1), ye = V.mad(yc, yd, 1);
        b.tube([ya, yc, ye], .014, 4, wood, { cap: woodDk });
        for (let i = 0; i < 4; i++) { // rags of sail under the yard
          const t0 = i / 4 + .03, t1 = (i + 1) / 4 - .02, p0 = V.mix(ya, ye, t0), p1 = V.mix(ya, ye, t1), drop = .1 + hash(key, i, 9) * .2;
          b.quad(p0, p1, [p1[0] + .02, p1[1] - drop * .7, p1[2] + .03], [p0[0] - .01, p0[1] - drop, p0[2] + .05], i % 2 ? '#d8cfb4' : '#b9ae92');
        }
        for (const end of [[.34, top * .7, .16], [-.36, top * .72, .12], [.05, r * .5, -.33], [-.1, top * .3, .34]]) b.ribbon([head, V.mix(head, end, .5), end].map((p, i) => i === 1 ? [p[0], p[1] - .04, p[2]] : p), .006, '#2a2420', V.norm(V.cross(V.sub(end, head), [0, .3, 1])));
        b.tri(head, V.add(head, [-.16, .0, .02]), V.add(head, [-.02, -.09, .01]), '#c23a26');
        b.spike(V.add(foot, [.07, -.02, .06]), [.6, .5, .5], .03, .16, 4, woodDk);
      } else if (k === sparAt) {
        // a broken spar with a net caught on it
        const foot = [0, top * .92, .03], head = [-.05, top + .3, -.14];
        b.tube([foot, head], t => .024 - t * .006, 4, '#6b5238', { cap: '#3b2e22' });
        b.quad(head, [.2, top * .8, .12], [.08, r * .6, .3], [-.14, top * .7, .2], '#4c4a3c');
        b.tri(head, [-.2, top * .82, -.02], [-.14, top * .7, .2], '#5a5646');
      } else if (kind < .6) {
        const h = (.13 + hash(key, 3, 3) * .17) * (kind < .12 ? .45 : 1);
        b.spike([0, top * .93, 0], [-.42, 1, (hash(key, 4, 4) - .5) * .3], .05 + h * .12, h, 4, mix(SLATE, ROCK, .4), kind < .12 ? null : { tip: BONE, squash: .7 });
      } else if (kind < .78) {
        // a harpoon left in it, with its line
        const z = (hash(key, 5, 5) - .5) * .3, foot = [0, top * .9, z], head = V.add(foot, [-.12, .26, z * .5]);
        b.tube([foot, head], .009, 3, '#30343a', { cap: '#8a6a48' });
        b.ribbon([head, [-.1, top * .95, z + .1 * Math.sign(z || 1)], [-.06, r * .3, (r + .03) * Math.sign(z || 1)], [0, -r * .3, (r + .02) * Math.sign(z || 1)]], .006, '#b5a37c', [1, 0, 0]);
      }
      for (const side of [-1, 1]) if (hash(key, 6, side) < .55) b.spike([L * .3, r * .78, side * r * .68], [-.3, .7, side * .7], .035, .07 + hash(key, 7, side) * .06, 4, SLATE, { tip: BONE });
      for (let i = 0, n = 2 + Math.floor(hash(key, 8, 8) * 3); i < n; i++) { // barnacles on the back
        const th = (hash(key, i, 11) - .5) * 1.9, x = L * (.05 + hash(key, i, 12) * .7), rr = r * prof(th) * 1.0, s = .018 + hash(key, i, 13) * .02;
        b.spike([x, rr * Math.cos(th), rr * Math.sin(th)], [0, Math.cos(th), Math.sin(th)], s, s * 1.5, 5, mix('#d9d2b6', '#a8a28a', hash(key, i, 14)));
      }
      if (hash(key, 20, 20) < .5 && k !== mastAt) { // a crag of crust grown on the plate, so the back reads as rock
        const th = (hash(key, 21, 21) - .5) * 1.5, rr = r * prof(th) * .96, s = .1 + hash(key, 22, 22) * .1;
        b.spike([L * .35, rr * Math.cos(th), rr * Math.sin(th)], [(hash(key, 23, 23) - .5) * .8, Math.cos(th), Math.sin(th)], s, s * (.9 + hash(key, 24, 24) * .9), 5, mix(ROCK, SLATE, hash(key, 25, 25) * .6), { tip: hash(key, 26, 26) < .5 ? mix(ROCKLT, MOSS, .6) : ROCKLT, twist: hash(key, 27, 27) * 3 });
      }
      for (let i = 0, n = 1 + Math.floor(hash(key, 9, 9) * 3); i < n; i++) { // weed hanging from the plate edge down the flank
        const side = hash(key, i, 15) < .5 ? -1 : 1, th = side * (.75 + hash(key, i, 16) * .7), len = .35 + hash(key, i, 17) * .45, w = L * (.12 + hash(key, i, 18) * .12), x = L * (hash(key, i, 19) * .6 - .25), rr = r * 1.14;
        const p = (a, dx) => [x + dx, rr * prof(a) * Math.cos(a), rr * prof(a) * Math.sin(a)], t1 = th + side * len * .5, t2 = th + side * len;
        b.quad(p(th, -w), p(th, w), p(t1, w * .8), p(t1, -w * .7), '#3f5a36'); b.tri(p(t1, w * .8), p(t1, -w * .7), p(t2, 0), '#2f4a30');
      }
      segs.push({ from, to: b.verts(), k, hidden: false });
    }
    const M = b.mesh(K.bodyMaterial(), 2.2), rest = M.rest, out = M.attr.array;
    let clock = 0;
    function update(dt, s) {
      s = s || {}; dt = clamp(+dt || 0, 0, .1); clock += dt;
      const time = s.time ?? clock, slide = (+s.slide || 0) / (K.group.scale.x || 1), up = clamp(s.up ?? 1, 0, 1), breath = .012 + .016 * up;
      for (const g of segs) {
        const a0 = -AMAX + (mod(g.k * L + slide, CYCLE) - LEAD) / RC;
        if (a0 > AMAX + .1) {
          if (!g.hidden) { g.hidden = true; for (let i = g.from * 3; i < g.to * 3; i += 3) { out[i] = 0; out[i + 1] = -2.4; out[i + 2] = 0; } }
          continue;
        }
        g.hidden = false;
        const br = 1 + breath * Math.sin(time * .7 - a0 * 1.6), s0 = Math.sin(a0), c0 = Math.cos(a0);
        for (let i = g.from * 3; i < g.to * 3; i += 3) {
          // the turn within one segment is small, so its sine and cosine are taken from a short series
          const d = rest[i] / RC, d2 = d * d, sd = d * (1 - d2 / 6), cd = 1 - d2 / 2 + d2 * d2 / 24, rho = RC + rest[i + 1] * br, dv = Math.max(0, Math.abs(a0 + d) - DIVE);
          out[i] = rho * (s0 * cd + c0 * sd); out[i + 1] = YC + rho * (c0 * cd - s0 * sd) - 3 * dv * dv; out[i + 2] = rest[i + 2] * br;
        }
      }
      M.attr.needsUpdate = true;
    }
    update(0, {});
    return { size: 2.2, update, info: () => ({ kind: 'hump', meshes: 1, triangles: b.triangles(), unit: 'radius', segments: N, cycle: CYCLE }) };
  }

  // ----------------------------------------------------------------------------------------------------------- the coil
  function coil(K) {
    const { rnd, part, mix } = K;
    const N = 44, RB = .14, TAB = 200;
    const f0 = rnd() * TAU, f1 = rnd() * TAU, f2 = rnd() * TAU;
    const at = u => { const a = u * TAU, r = (1 + .13 * Math.sin(2 * a + f0) + .07 * Math.sin(3 * a + f1)) / 1.2; return [r * Math.cos(a), .1 * Math.sin(2 * a + f2) + .06 * Math.sin(a + f0), r * Math.sin(a)]; };
    // the loop by arc length: point, up, side for every step
    const fine = TAB * 6, cum = [0]; let prev = at(0);
    for (let i = 1; i <= fine; i++) { const p = at(i / fine); cum.push(cum[i - 1] + Math.hypot(p[0] - prev[0], p[1] - prev[1], p[2] - prev[2])); prev = p; }
    const LEN = cum[fine], L = LEN / N, tab = new Float32Array((TAB + 1) * 9);
    for (let i = 0, j = 0; i <= TAB; i++) {
      const want = i / TAB * LEN; while (j < fine - 1 && cum[j + 1] < want) j++;
      const u = (j + (want - cum[j]) / Math.max(1e-9, cum[j + 1] - cum[j])) / fine, p = at(u), t = V.norm(V.sub(at(u + .002), at(u - .002))), side = V.norm(V.cross(t, [0, 1, 0])), upv = V.cross(side, t);
      tab.set([p[0], p[1], p[2], upv[0], upv[1], upv[2], side[0], side[1], side[2]], i * 9);
    }
    const b = K.bag(), segs = [];
    const prof = th => 1 + .12 * Math.exp(-(th / .4) * (th / .4));
    for (let k = 0; k < N; k++) {
      const sp = part(), from = b.verts(), key = K.seed * 17 + k * 5, r = RB * (1 + .05 * Math.sin(k * .9)); b.part = sp; b.jitter = .1;
      armour(b, {
        x0: -L * .3, x1: L, r, th0: -165 * RAD, th1: 165 * RAD, sides: 8, key, prof, flare: .12, tuck: .84, jag: L * .06, rough: .05,
        color: (th, row) => { const a = Math.abs(th); return a < .8 ? (row === 0 ? '#c3ccb6' : '#8e9c8c') : a < 2 ? (row === 0 ? '#3c4c4c' : '#27353a') : (row === 0 ? '#a9ab98' : '#74786c'); },
      });
      const h = .1 + .09 * hash(key, 1, 1) + (k % 2 ? .05 : 0);
      b.spike([L * .3, r * 1.02, 0], [-.75, 1, 0], L * .42, h, 4, '#55655f', { tip: '#d6d9c4', squash: .22 });
      if (k % 4 === 0) for (const side of [-1, 1]) {
        const a = [L * 1.5, -r * .1, side * r * .9], e = [-L * .6, -r * .1, side * r * .9], tip = [-L * 1.6, -r * .25, side * (r + .15 + .07 * hash(key, 2, side))];
        b.tri(a, e, tip, '#6c8a84'); b.tri(V.mix(a, e, .5), e, V.mix(e, tip, .6), '#8fb0a6');
      }
      segs.push({ from, to: b.verts(), k });
    }
    const M = b.mesh(K.bodyMaterial(), 1.5), rest = M.rest, out = M.attr.array;
    const F0 = new Float32Array(9), F1 = new Float32Array(9);
    const frameAt = (at, F) => { const f = mod(at, LEN) / LEN * TAB, n = Math.min(TAB - 1, Math.floor(f)), w = f - n, o = n * 9; for (let c = 0; c < 9; c++) F[c] = tab[o + c] + (tab[o + 9 + c] - tab[o + c]) * w; };
    let clock = 0;
    function update(dt, s) {
      s = s || {}; dt = clamp(+dt || 0, 0, .1); clock += dt;
      const time = s.time ?? clock, slide = (+s.slide || 0) / (K.group.scale.x || 1);
      for (const g of segs) {
        // a frame at each end of the segment; its vertices lie between (or a little beyond) the two
        const s0 = g.k * L + slide; frameAt(s0, F0); frameAt(s0 + L, F1);
        const u0 = .03 * Math.sin(s0 / LEN * TAU * 5 - time * .5), u1 = .03 * Math.sin((s0 + L) / LEN * TAU * 5 - time * .5);
        for (let i = g.from * 3; i < g.to * 3; i += 3) {
          const w = rest[i] / L, y = rest[i + 1], z = rest[i + 2] + u0 + (u1 - u0) * w;
          for (let c = 0; c < 3; c++) out[i + c] = F0[c] + (F1[c] - F0[c]) * w + (F0[3 + c] + (F1[3 + c] - F0[3 + c]) * w) * y + (F0[6 + c] + (F1[6 + c] - F0[6 + c]) * w) * z;
        }
      }
      M.attr.needsUpdate = true;
    }
    update(0, {});
    return { size: 1.5, update, info: () => ({ kind: 'coil', meshes: 1, triangles: b.triangles(), unit: 'loop radius', segments: N, length: LEN }) };
  }

  // ------------------------------------------------------------------------------------------------------------ the maw
  function maw(K) {
    const { T, rnd, part, root, about, mix } = K;
    const S = K.bag(), D = K.bag(), G = K.bag();
    const YB = 2.2, PETALS = 5;
    const jA = part(), jB = part(), head = part(), petals = [], feelers = [];
    const pivA = [0, .5, 0], pivB = [0, 1.1, 0], pivH = [0, 1.7, 0];
    // Straight space to the neck: X runs up it, the back (th = 0) is turned away from the camera, the pale belly toward +Z.
    const stand = (x, y, z) => [z, x, -y];
    const prof = th => 1 + .09 * Math.exp(-(th / .42) * (th / .42));
    const neckTone = key => (th, row, j) => { const a = Math.abs(th), h = hash(key, j, row + 3); return a > 2.05 ? (row === 0 ? '#d4c6a6' : '#9a8f7a') : a > 1.3 ? (row === 0 ? mix('#46544f', '#6f7c58', h * .5) : '#28343a') : (row === 0 ? mix('#5f6c5e', '#a3a58c', h < .25 ? .6 : 0) : '#3a4746'); };
    const band = (b, p, y0, y1, r, key) => {
      b.part = p; b.place = stand; b.jitter = .1;
      armour(b, { x0: y0, x1: y1, r, th0: -PI, th1: PI, sides: 12, key, prof, flare: .1, tuck: .86, jag: .03, rough: .05, color: neckTone(key) });
      const mid = (y0 + y1) / 2;
      b.spike([mid, r * 1.02, 0], [-.5, 1, 0], .1, .22 + hash(key, 1, 1) * .16, 4, '#46544f', { tip: '#d9d2b6', squash: .6 });
      for (const side of [-1, 1]) if (hash(key, 2, side) < .7) b.spike([mid + .1, r * .2, side * r * .98], [-.4, .15, side], .07, .16 + hash(key, 3, side) * .1, 4, '#46544f', { tip: '#d9d2b6' });
      for (let i = 0; i < 2; i++) { const th = (hash(key, i, 4) - .5) * 5, x = lerp(y0, y1, .2 + hash(key, i, 5) * .6), s = .03 + hash(key, i, 6) * .03; b.spike([x, r * Math.cos(th), r * Math.sin(th)], [0, Math.cos(th), Math.sin(th)], s, s * 1.4, 5, '#d0c9ae'); }
      b.place = null;
    };
    for (let i = 0; i < 7; i++) { const y = -3 + i * .5; band(S, root, y - .14, y + .5, lerp(.96, .85, i / 6), K.seed * 13 + i); }
    band(D, jA, .38, 1.02, .84, K.seed * 13 + 8); band(D, jB, .92, 1.56, .82, K.seed * 13 + 9);
    const circle = (y, r, n, f) => { const ring = []; for (let j = 0; j < n; j++) { const a = j / n * TAU; ring.push([Math.cos(a) * r * (f ? f(a, j) : 1), y, Math.sin(a) * r * (f ? f(a, j) : 1)]); } return ring; };
    // skin that stretches across the joints, under the armour
    D.part = root; D.jitter = .05;
    D.skin([circle(.42, .7, 10), circle(.8, .7, 10), circle(1.36, .69, 10), circle(1.76, .72, 10)], '#151c1e', { parts: [root, jA, jB, head] });
    // The head: a heavy collar the jaws are hinged on.
    D.part = head; D.jitter = .1;
    { const knob = (a, j) => 1 + (j % 2 ? .05 : -.02);
      D.skin([circle(1.44, .93, 14, knob), circle(1.5, .8, 14)], '#0c1012');
      D.skin([circle(1.44, .93, 14, knob), circle(1.74, .98, 14), circle(2.0, 1.06, 14, knob), circle(YB, 1.0, 14)], (i, j) => { const belly = Math.sin((j + .5) / 14 * TAU) > .55; return i === 0 ? (belly ? '#b3a78c' : '#33403f') : i === 1 ? (belly ? '#cfc2a2' : '#4d5a50') : '#6b745f'; });
      D.skin([circle(YB, 1.0, 14), circle(YB + .02, .86, 14)], '#93383a'); }
    // small eyes scattered round the rim, none the same size
    const collarR = y => y < 1.74 ? lerp(.93, .98, (y - 1.44) / .3) : y < 2 ? lerp(.98, 1.06, (y - 1.74) / .26) : lerp(1.06, 1, (y - 2) / .2);
    for (let i = 0; i < 11; i++) {
      const a = (i + rnd() * .7) / 11 * TAU, y = 1.66 + rnd() * .4, r = collarR(y), s = .055 + rnd() * rnd() * .11, n = V.norm([Math.cos(a), .25, Math.sin(a)]), c = [Math.cos(a) * r, y, Math.sin(a) * r], side = [-Math.sin(a), 0, Math.cos(a)], upv = V.cross(side, n);
      const ring = []; for (let k = 0; k < 6; k++) { const an = k / 6 * TAU; ring.push(V.mad(V.mad(V.mad(c, side, Math.cos(an) * s), upv, Math.sin(an) * s), n, -.01)); }
      const apex = V.mad(c, n, s * .6);
      D.jitter = .05; D.fan(ring, apex, '#dcc64e');
      const tip = V.mad(c, n, s * .7), sl = [V.mad(V.mad(c, upv, s * .78), n, s * .2), V.mad(V.mad(c, side, s * .2), n, s * .58), V.mad(V.mad(c, upv, -s * .78), n, s * .2), V.mad(V.mad(c, side, -s * .2), n, s * .58)];
      D.jitter = 0; D.fan(sl, tip, '#070806'); D.jitter = .1;
      G.part = head; const far = ring.map(p => V.mad(V.mix(c, p, 1.9), n, .02)), gl = V.mad(c, n, s * .75);
      for (let k = 0; k < 6; k++) G.grad(gl, far[k], far[(k + 1) % 6], [.5, .42, .1], [0, 0, 0], [0, 0, 0]);
    }
    // The throat: a funnel of gum going down into black, two rings of teeth, and something burning at the bottom.
    D.part = head;
    { const ys = [YB + .02, YB - .3, YB - .6, YB - .9], rs = [.86, .7, .5, .3];
      D.skin(ys.map((y, i) => circle(y, rs[i], 10)), i => ['#6a1c20', '#34090e', '#0c0305'][i]);
      for (let ringN = 0; ringN < 2; ringN++) { const n = ringN ? 8 : 11, y = ringN ? YB - .36 : YB - .04, r = ringN ? .66 : .86; for (let j = 0; j < n; j++) { const a = (j + .5 * ringN) / n * TAU; D.spike([Math.cos(a) * r, y, Math.sin(a) * r], [-Math.cos(a), .55, -Math.sin(a)], .06 - ringN * .012, .24 - ringN * .06, 4, '#efe7cc'); } }
      G.part = head;
      const hot = [.8, .36, .1], dim = [.42, .09, .04], none = [0, 0, 0], low = circle(YB - .88, .31, 10), midr = circle(YB - .6, .5, 10), hi = circle(YB - .3, .7, 10), c = [0, YB - .88, 0];
      for (let j = 0; j < 10; j++) {
        const k = (j + 1) % 10;
        G.grad(c, low[j], low[k], hot, dim, dim).grad(low[j], midr[j], midr[k], dim, [.3, .06, .03], [.3, .06, .03]).grad(low[j], midr[k], low[k], dim, [.3, .06, .03], dim).grad(midr[j], hi[j], hi[k], [.3, .06, .03], none, none).grad(midr[j], hi[k], midr[k], [.3, .06, .03], none, [.3, .06, .03]);
      } }
    // The jaws: five petals. Shut they make a blunt bud; open, each shows its gum and three rows of teeth.
    const PH = [0, .32, .7, 1.05, 1.32, 1.5], PR = [1.0, 1.06, .92, .62, .3, .05], TK = [.17, .16, .13, .1, .07, .03];
    const OUTER = ['#34413e', '#4b594c', '#5d6955', '#7d806a', '#cfc6a6'], INNER = ['#3c0e14', '#6a1a20', '#8f2f33', '#a8484a', '#c9a48c'];
    for (let i = 0; i < PETALS; i++) {
      const p = part(), psi = (i / PETALS) * TAU + PI / 2; D.part = p; D.jitter = .1;
      const pt = (j, f, inner) => { const r0 = PR[j], hw = Math.max(3 * RAD, 36 * RAD - .028 / r0), az = psi + f * hw, r = (inner ? r0 - TK[j] : r0 * (1 + .07 * (1 - Math.abs(f)) + (j === 1 || j === 2 ? .03 * (hash(i, j, f * 7 + K.seed) - .5) : 0))); return [Math.cos(az) * r, YB + PH[j], Math.sin(az) * r]; };
      const F = [-1, -.5, 0, .5, 1], outer = PH.map((_, j) => F.map(f => pt(j, f, false))), inner = PH.map((_, j) => F.map(f => pt(j, f, true)));
      D.skin(outer, (j, c) => mix(OUTER[j], '#c9c3a4', (c === 1 || c === 2 ? .12 : 0) + (rnd() < .1 ? .25 : 0)), { closed: false });
      D.skin(inner, (j, c) => mix(INNER[j], '#d99a8c', c === 0 || c === 3 ? .15 : 0), { closed: false });
      for (let j = 0; j < 5; j++) for (const c of [0, 4]) D.quad(outer[j][c], outer[j + 1][c], inner[j + 1][c], inner[j][c], j < 3 ? '#8a3033' : '#c08a78');
      D.quad(outer[0][0], outer[0][4], inner[0][4], inner[0][0], '#2a0a0e');
      const ROWSF = [[1, [-.62, 0, .62]], [2, [-.55, .05, .6]], [3, [-.4, .4]], [4, [0]]];
      for (const [j, fs] of ROWSF) for (const f of fs) {
        const base = pt(j, f * .8, true), up2 = pt(Math.min(5, j + 1), f * .8, true), a = Math.atan2(base[2], base[0]), len = [0, .34, .3, .24, .18][j];
        D.spike(V.mix(base, up2, .15), [-Math.cos(a) * .9, -.45, -Math.sin(a) * .9], .075 - j * .008, len, 4, '#f1e9ce');
      }
      const tipO = pt(5, 0, false), ta = psi;
      D.spike([tipO[0], tipO[1] - .08, tipO[2]], [-Math.cos(ta) * .55, .8, -Math.sin(ta) * .55], .09, .3, 4, '#d9d2b6');
      for (const f of [-.5, .5]) { const kb = pt(1, f, false); D.spike(kb, [Math.cos(psi + f * .5), .3, Math.sin(psi + f * .5)], .07, .13, 4, '#5d6955', { tip: '#d9d2b6' }); }
      petals.push({ p, pivot: [Math.cos(psi), YB, Math.sin(psi)], axis: new T.Vector3(-Math.sin(psi), 0, Math.cos(psi)), i });
    }
    // Feelers in the gaps between the jaws.
    for (let i = 0; i < PETALS; i++) {
      const p = part(), a = (i + .5) / PETALS * TAU + PI / 2, o = [Math.cos(a), 0, Math.sin(a)], base = [o[0] * 1.03, YB - .14, o[2] * 1.03], len = 1.5 + rnd() * .7, pts = [];
      for (let k = 0; k <= 6; k++) { const t = k / 6, out = (.75 * t + .28 * Math.sin(t * PI)) * len, y = (.3 * Math.sin(t * PI) - .85 * t * t) * len; pts.push([base[0] + o[0] * out, base[1] + y, base[2] + o[2] * out]); }
      D.part = p; D.jitter = .08; D.tube(pts, t => .085 * (1 - t) + .014, 3, t => t > .75 ? '#d6c88e' : t > .5 ? '#5d6955' : '#2e3a38', { cap: '#e9dca0' });
      feelers.push({ p, pivot: base, side: new T.Vector3(-o[2], 0, o[0]), i });
    }

    const body = K.bodyMaterial(), glow = K.glowMaterial();
    const Sm = S.mesh(body, 7), Dm = D.mesh(body, 7), Gm = G.mesh(glow, 7);
    Gm.mesh.renderOrder = 2;
    const q = new T.Quaternion(), qh = new T.Quaternion(), q2 = new T.Quaternion(), m = new T.Matrix4(), ax = new T.Vector3(), v = new T.Vector3(), UP = new T.Vector3(0, 1, 0);
    let clock = 0, dx = 0, dz = 1, gapeS = 0;
    function update(dt, s) {
      s = s || {}; dt = clamp(+dt || 0, 0, .1); clock += dt;
      const time = s.time ?? clock, gape = clamp(s.gape || 0, 0, 1), hurt = clamp(s.hurt || 0, 0, 1), lunge = clamp(s.lunge || 0, 0, 1), yaw = K.group.rotation.y, look = s.look || [0, 1];
      let gx = (look[0] || 0) * Math.cos(yaw) - (look[1] || 0) * Math.sin(yaw), gz = (look[0] || 0) * Math.sin(yaw) + (look[1] || 0) * Math.cos(yaw);
      const gl = Math.hypot(gx, gz); if (gl < 1e-4) { gx = 0; gz = 1; } else { gx /= gl; gz /= gl; }
      const k = dt > 0 ? Math.min(1, dt * 2.2) : 1; dx += (gx - dx) * k; dz += (gz - dz) * k;
      const dl = Math.hypot(dx, dz) || 1, lx = dx / dl, lz = dz / dl;
      gapeS += (gape - gapeS) * (dt > 0 ? Math.min(1, dt * 5) : 1);
      // the neck leans the mouth toward what it looks at; a lunge throws it down and forward
      const tilt = (30 + 9 * gapeS + 40 * lunge + 3 * Math.sin(time * .6) - 14 * hurt) * RAD, swing = (4 * Math.sin(time * .43 + 1) + 9 * hurt * Math.sin(time * 9)) * RAD;
      ax.set(lz, 0, -lx);
      q.setFromAxisAngle(ax, tilt * .3).multiply(q2.setFromAxisAngle(UP, swing * .3));
      about(jA.w, pivA, q);
      jB.w.multiplyMatrices(jA.w, about(m, pivB, q));
      qh.setFromAxisAngle(ax, tilt * .4 + hurt * .12 * Math.sin(time * 23)).multiply(q2.setFromAxisAngle(v.set(lx, 0, lz), hurt * .16 * Math.sin(time * 17 + 1)));
      v.set(0, .5 * lunge + .04 * Math.sin(time * .9), 0).applyQuaternion(qh);
      head.w.multiplyMatrices(jB.w, about(m, pivH, qh, 1, 1, 1, [v.x, v.y, v.z]));
      for (const pe of petals) {
        const g = (4 + 74 * gapeS * (1 - .3 * hurt * (.5 + .5 * Math.sin(time * 14 + pe.i * 2))) + 3 * Math.sin(time * 1.3 + pe.i * 1.9) * (.4 + gapeS) + 8 * lunge * gapeS) * RAD;
        pe.p.w.multiplyMatrices(head.w, about(m, pe.pivot, q.setFromAxisAngle(pe.axis, -g)));
      }
      for (const f of feelers) {
        const a = (9 * wob(time * .5, f.i + 10) + 6 * Math.sin(time * 1.1 + f.i * 2.3) - 22 * gapeS + 16 * hurt * Math.sin(time * 12 + f.i)) * RAD, tw = (10 * wob(time * .4, f.i + 20) + 12 * hurt * Math.sin(time * 10 + f.i * 3)) * RAD;
        f.p.w.multiplyMatrices(head.w, about(m, f.pivot, q.setFromAxisAngle(f.side, a).multiply(q2.setFromAxisAngle(UP, tw))));
      }
      const g = (.2 + .6 * gapeS) * (1 + .1 * Math.sin(time * 2.3)) + hurt * .4;
      if (glow.color) glow.color.setRGB(g, g * (1 - .3 * hurt), g * (1 - .3 * hurt));
      K.pose(Dm); K.pose(Gm);
    }
    update(0, { gape: 0 });
    const triangles = S.triangles() + D.triangles() + G.triangles();
    return { size: 7, update, info: () => ({ kind: 'maw', meshes: 3, triangles, unit: 'head radius', fixed: S.triangles(), moving: D.triangles(), glow: G.triangles(), top: YB + 1.5 }) };
  }

  const KINDS = { eye, hump, maw, coil };
  function build(T, kind, seed, opts) {
    const make = KINDS[kind]; if (!make) return null;
    const K = kit(T, Math.abs(Math.round(+seed || 0)), opts || {});
    K.group.name = 'HushDread:' + kind;
    const made = make(K);
    return { group: K.group, kind, size: made.size, update: made.update, dispose: K.dispose, info: made.info };
  }
  globalThis.HushDread = { build, kinds: Object.keys(KINDS) };
})();
