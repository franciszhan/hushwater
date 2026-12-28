// Hushwater: the travelling shop. A colossal hermit crab that drags a spiral shell over the sea bed, and a town built on and
// into the shell: a street winding up the whorls, houses and stalls along it, stairs, lantern lines, a tower on the apex,
// lit windows cut into the shell, and a gangway down the +Z flank to a floating landing stage with a crane and a lantern.
// HushTrader.build(T, seed, opts) -> { group, length, dock: [x, y, z], update(dt, s), dispose(), info() }
// HushTrader.variants: how many looks there are (shell form x town style; colours, pattern, growths, crab, big claw, legs
//   follow from the seed). opts.variant (0 .. variants - 1) forces one whatever the seed.
//   Model space: Y up, y = 0 is the waterline, the crab faces +X and walks toward +X, the landing stage (dock) is on the +Z flank.
//   About 270 long from the claw tips to the back of the shell, the shell about 200 across, feet on a floor at y = -45.
//   The caller scales the group.
//   opts.material(kind, material): called once for each material made here ('body', 'cloth', 'glow'); what it returns is used.
//   update(dt, s), every field optional: s.time; s.speed (world units a second: the step cycle runs on distance walked, read
//   through group.scale, so planted feet do not slide); s.step(lx, lz) is called when a foot comes down and while water pours
//   off the rising shell (model units); s.night 0..1; s.hail 0..1 (the big claw lifts and waves, eye stalks turn toward
//   s.faceYaw); s.faceYaw is a rotation.y in the model's own frame: toward (cos faceYaw, 0, -sin faceYaw); s.wind [x, z] in
//   world axes; s.asleep 0..1: 1 = withdrawn into the shell, the shell settled on the bed, the big claw shut across the
//   opening, lights low. Without s.asleep it sleeps when it has not moved and has not been hailed for eight seconds.
//   Waking takes about three seconds (eye stalks, then claws, then the legs plant and the shell lifts); sleeping about five.
//   It returns the roll (radians, about the model's X axis) the caller should give the whole group for the sway of the walk.
// It walks forward, as hermit crabs do: two pairs of long legs stepping in diagonal pairs, the shell dragged behind with its
// back on the bed, rocking a little. The body never turns inside the group; if the caller turns the group, the feet stay
// where they were planted and step round. info().state is asleep | waking | stand | walk | withdrawing.
// Four meshes, all carrying the body's matrix: everything rigid (shell, town), everything jointed (crab, gangway, landing
// stage, smoke: one buffer, each vertex tied to a part whose matrix is set each frame), the cloth, and what glows.
(() => {
  'use strict';
  const TAU = Math.PI * 2, PI = Math.PI;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const ease = t => t * t * (3 - 2 * t);
  const smooth = (a, b, v) => ease(clamp((v - a) / (b - a), 0, 1));
  const fract = v => v - Math.floor(v);
  const wrap = a => { a = (a + PI) % TAU; if (a < 0) a += TAU; return a - PI; };
  const rng = seed => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const hash = (x, y, z) => fract(Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453);
  const noise = (x, y, z) => {
    const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z), fx = ease(x - ix), fy = ease(y - iy), fz = ease(z - iz);
    const a = lerp(lerp(hash(ix, iy, iz), hash(ix + 1, iy, iz), fx), lerp(hash(ix, iy + 1, iz), hash(ix + 1, iy + 1, iz), fx), fy);
    const b = lerp(lerp(hash(ix, iy, iz + 1), hash(ix + 1, iy, iz + 1), fx), lerp(hash(ix, iy + 1, iz + 1), hash(ix + 1, iy + 1, iz + 1), fx), fy);
    return lerp(a, b, fz);
  };
  const spline = (pts, n) => {
    const out = [], m = pts.length - 1;
    for (let i = 0; i <= n; i++) {
      const u = i / n * m, k = Math.min(m - 1, Math.floor(u)), f = u - k, p0 = pts[Math.max(0, k - 1)], p1 = pts[k], p2 = pts[k + 1], p3 = pts[Math.min(m, k + 2)];
      out.push([0, 1, 2].map(c => .5 * (2 * p1[c] + (-p0[c] + p2[c]) * f + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * f * f + (-p0[c] + 3 * p1[c] - 3 * p2[c] + p3[c]) * f * f * f)));
    }
    return out;
  };

  const C = {
    wet: '#5a4a44', sea: '#2c4c5e', moss: '#5c8a44', mossLt: '#8ab45a', ivy: '#3f7a3c', kelp: '#3c5a2e', barnacle: '#e6dfcc', coralA: '#e8846a', coralB: '#f0b25a',
    stone: '#b3a690', stoneLt: '#d2c6aa', stoneDk: '#8b8072', cobble: '#c6b694', timber: '#5b3a25', wood: '#8a5f3c', woodLt: '#b9793f',
    red: '#c8452f', teal: '#2f8f8a', ochre: '#e2b23c', cream: '#f1e2bd', indigo: '#2b3566', brass: '#dba63a', tar: '#2b2422', rope: '#cdb078',
    ember: '#ff8a2e', smoke: '#ece6da', eye: '#1c1a20', dark: '#1d1418', pearl: '#f0d9d0',
  };
  // Shell forms. A shell is a tube swept round an axis, shrinking by W every whorl toward the apex: R is the tube centre's
  // distance from the axis at the mouth, a the tube radius there, climb the height of the apex above the mouth's centre,
  // N the whorls, tilt how far the apex leans back, psiO where on the tube's section the street is cut (0 = outward, up = PI / 2),
  // sect(psi, t) the section's outline.
  const FORMS = [
    { name: 'turban', W: 1.9, N: 3.3, climb: 118, a: 52, R: 54, tilt: .3, lean: .5, ky: 1, psiO: .9, sect: (p, t) => 1 + (t < .07 ? .06 : 0) },
    { name: 'conch', W: 1.75, N: 3.5, climb: 100, a: 50, R: 54, tilt: .36, lean: .45, ky: .95, psiO: 1.02, spines: true, sect: (p, t) => { const d = wrap(p - .95); return 1 + .2 * Math.exp(-d * d * 7) + (t < .1 && Math.cos(p) > -.2 ? .24 * (1 - t / .1) : 0); } },
    { name: 'whelk', W: 1.5, N: 4.6, climb: 168, a: 46, R: 46, tilt: .4, lean: .4, ky: 1.05, psiO: .85, sect: (p, t) => 1 + .09 * Math.cos(TAU * t * 8) * Math.max(0, Math.cos(p)) + (t < .06 ? .05 : 0) },
    { name: 'top shell', W: 1.55, N: 4.2, climb: 128, a: 50, R: 62, tilt: .2, lean: .5, ky: 1, psiO: .8, sect: p => lerp(1, 1 / (Math.abs(Math.cos(p)) + Math.abs(Math.sin(p))), .75) * 1.2 },
    { name: 'moon snail', W: 2.4, N: 2.7, climb: 66, a: 60, R: 50, tilt: .22, lean: .5, ky: .86, psiO: 1.0, sect: (p, t) => 1 + (t < .05 ? .04 : 0) },
  ];
  // Shell colour families: base, light, dark, pattern colour.
  const SHELLS = [['#d8b684', '#efdfb8', '#b98a5c', '#8a4a2c'], ['#d99a8c', '#f1cfc0', '#b06a64', '#7a2f3a'], ['#9fb7b0', '#d3e2d8', '#6f8d8a', '#2f5f66'], ['#a98aa6', '#d9c4d6', '#7a5a7a', '#4a2f55'], ['#b5b078', '#dedcae', '#8a8650', '#4f5a2c'], ['#eee6d6', '#fffaf0', '#c9bda6', '#d9742c']];
  const PATTERNS = ['bands', 'flames', 'spots', 'weathered'];
  const GROWTHS = ['barnacles', 'coral', 'moss', 'kelp'];
  // Town styles: roof shape and colours, walls, footing, trim, lamp colour, awning stripes.
  const STYLES = [
    { name: 'harbour', roof: 'gable', roofs: ['#b5472e', '#9a3a26', '#c4623a'], walls: ['#f0e2be', '#d9c498'], base: '#d2c6aa', trim: '#5b3a25', lamp: '#ffc864', awn: ['#c8452f', '#f1e2bd'], flag: '#2f8f8a' },
    { name: 'white', roof: 'dome', roofs: ['#2f6fb0', '#3d86c4', '#2a5a96'], walls: ['#f6f2e6', '#e8e2d2'], base: '#e2dccb', trim: '#7f9ab4', lamp: '#ffe9a8', awn: ['#2f6fb0', '#f6f2e6'], flag: '#e2b23c' },
    { name: 'pagoda', roof: 'hip', roofs: ['#2f7f78', '#276a66', '#3c948a'], walls: ['#9a4230', '#b0533a'], base: '#5b4638', trim: '#d9b24a', lamp: '#ff9a4a', awn: ['#e2b23c', '#2b3566'], flag: '#c8452f' },
    { name: 'slate', roof: 'spire', roofs: ['#5f6688', '#4d5474', '#727aa0'], walls: ['#cfc8ba', '#b8b0a0'], base: '#8b8072', trim: '#2b2422', lamp: '#bfe8ff', awn: ['#6a3f7a', '#e8e2d2'], flag: '#e8e2d2' },
    { name: 'thatch', roof: 'thatch', roofs: ['#d9b566', '#c9a04e', '#e2c47c'], walls: ['#a9794f', '#94683f'], base: '#8a5f3c', trim: '#cdb078', lamp: '#ffd070', awn: ['#4f8a4a', '#f1e2bd'], flag: '#c8452f' },
  ];
  // Crab colours: shell, light, joint, tip, soft parts.
  const CRABS = [['#c9552f', '#f0a070', '#7a3222', '#2a1a1a', '#e9c2a6'], ['#3f6fa8', '#8fb8dc', '#24406a', '#141c2c', '#d9c8c4'], ['#7a4a8a', '#c49ad0', '#4a2a5a', '#1e1424', '#e4c6c8'], ['#a89a3a', '#e2d68a', '#6a5a24', '#2a2414', '#e6d6b0'], ['#e0e0d4', '#ffffff', '#b4532e', '#3a2420', '#f0d2c0']];
  const VARIANTS = FORMS.length * STYLES.length;

  function build(T, seed, opts) {
    opts = opts || {}; seed = Math.abs(Math.round(+seed || 0));
    const forced = opts.variant !== undefined && opts.variant !== null && Number.isFinite(+opts.variant);
    const vs = forced ? ((Math.round(+opts.variant) % VARIANTS) + VARIANTS) % VARIANTS : seed, variant = vs % VARIANTS;
    const rnd = rng(vs * 7919 + 31), jit = rng(vs * 104729 + 7);
    const F = { ...FORMS[variant % FORMS.length] }, ST = STYLES[(variant + Math.floor(variant / FORMS.length)) % STYLES.length];
    const SH = SHELLS[(variant + (rnd() > .5 ? 3 : 0)) % SHELLS.length], PAT = PATTERNS[(variant + (rnd() > .5 ? 1 : 0) + Math.floor(variant / 5)) % PATTERNS.length];
    const GROW = GROWTHS[(variant * 3 + Math.floor(rnd() * 2)) % GROWTHS.length], CR = CRABS[(variant * 2 + 1 + Math.floor(rnd() * 2)) % CRABS.length];
    const BIG = rnd() > .5 ? 1 : -1, LEGL = .92 + rnd() * .2, LEGK = .85 + rnd() * .35, TERR = 2 + Math.floor(rnd() * 2);
    F.a *= 1.16; F.R *= 1.16; F.climb *= 1.16;
    const group = new T.Group(); group.name = 'HushTrader';
    const made = [];
    const hexes = new Map(), c0 = new T.Color();
    const rgb = c => { if (typeof c !== 'string') return c; let v = hexes.get(c); if (!v) { c0.set(c); v = [c0.r, c0.g, c0.b]; hexes.set(c, v); } return v; };
    const mix = (a, b, t) => { a = rgb(a); b = rgb(b); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; };
    const shade = (a, k) => { a = rgb(a); return [a[0] * k, a[1] * k, a[2] * k]; };
    const q = new T.Quaternion(), eu = new T.Euler(), va = new T.Vector3(), vb = new T.Vector3(), vc = new T.Vector3(), UP = new T.Vector3(0, 1, 0), ONE = new T.Vector3(1, 1, 1), inv = new T.Matrix4(), invT = new T.Matrix4();

    // ---- parts: a part is a pivot given in model space at rest; rest rotation is none, so a vertex is stored as (p - pivot) ----
    const parts = [];
    const part = (parent, px = 0, py = 0, pz = 0) => {
      const p = { id: parts.length, parent: parent || null, px, py, pz, ox: px - (parent ? parent.px : 0), oy: py - (parent ? parent.py : 0), oz: pz - (parent ? parent.pz : 0), m: new T.Matrix4(), w: new T.Matrix4() };
      p.m.makeTranslation(p.ox, p.oy, p.oz); parts.push(p); return p;
    };
    const pose = (p, rx, ry, rz, dx, dy, dz, s) => { if (s === undefined) s = 1; q.setFromEuler(eu.set(rx, ry, rz, 'YXZ')); p.m.compose(va.set(p.ox + (dx || 0), p.oy + (dy || 0), p.oz + (dz || 0)), q, vb.set(s, s, s)); };
    // w is the part's matrix in the body's frame: the body itself is identity there, and all four meshes carry the body's matrix.
    // A part hung on the root (the landing stage) stays in the group's frame: it floats while the body lifts and rocks.
    const settle = () => { for (let i = 2; i < parts.length; i++) { const p = parts[i]; if (p.parent === root) p.w.multiplyMatrices(inv, p.m); else p.w.multiplyMatrices(p.parent.w, p.m); } };
    const root = part(null), body = part(root, 0, 24, 0);

    // ---- a bag gathers cut pieces into one mesh; every face a touch lighter or darker than the next ----
    function bag() {
      const pos = [], col = [], pid = [], t9 = [0, 0, 0, 0, 0, 0, 0, 0, 0];
      const b = {
        part: body, jitter: .07, base: null,
        vert(x, y, z, c, k, p) { pos.push(x - p.px, y - p.py, z - p.pz); col.push(c[0] * k, c[1] * k, c[2] * k); pid.push(p.id); },
        tri(a, e, c, color, pa, pe, pc) {
          const cc = rgb(color), k = 1 + (jit() - .5) * 2 * b.jitter; pa = pa || b.part; pe = pe || pa; pc = pc || pa;
          const ps = [pa, pe, pc], pts = [a, e, c];
          for (let j = 0; j < 3; j++) { va.set(pts[j][0], pts[j][1], pts[j][2]); if (b.base) va.applyMatrix4(b.base); b.vert(va.x, va.y, va.z, cc, k, ps[j]); }
          return b;
        },
        quad(a, e, c, d, color, pa, pe, pc, pd) { pa = pa || b.part; pe = pe || pa; pc = pc || pa; pd = pd || pa; return b.tri(a, e, c, color, pa, pe, pc).tri(a, c, d, color, pa, pc, pd); },
        // Rings of points joined into a skin. A colour rule is asked per quad: (ring, segment, centre x, y, z); null skips it.
        skin(rings, color, o) {
          o = o || {}; const closed = o.closed !== false, ps = o.parts, fn = typeof color === 'function' ? color : null;
          for (let i = 0; i + 1 < rings.length; i++) {
            const A = rings[i], B = rings[i + 1], n = A.length, pA = ps ? ps[i] : b.part, pB = ps ? ps[i + 1] : b.part;
            for (let j = 0; j < (closed ? n : n - 1); j++) {
              const a = A[j], e = B[j], c = B[(j + 1) % n], d = A[(j + 1) % n];
              const tone = fn ? fn(i, j, (a[0] + e[0] + c[0] + d[0]) / 4, (a[1] + e[1] + c[1] + d[1]) / 4, (a[2] + e[2] + c[2] + d[2]) / 4) : color;
              if (tone) b.quad(a, e, c, d, tone, pA, pB, pB, pA);
            }
          }
          return b;
        },
        fan(ring, color, centre, p) { for (let j = 0; j < ring.length; j++) b.tri(centre, ring[j], ring[(j + 1) % ring.length], typeof color === 'function' ? color(j) : color, p); return b; },
        // A three.js geometry, placed. A colour rule is asked once per face at its centre in the piece's own space.
        put(g, color, M) {
          const src = g.index ? g.toNonIndexed() : g, p = src.attributes.position, fn = typeof color === 'function' ? color : null, W = b.base ? new T.Matrix4().multiplyMatrices(b.base, M) : M, P = b.part;
          for (let i = 0; i + 2 < p.count; i += 3) {
            const k = 1 + (jit() - .5) * 2 * b.jitter; let cx = 0, cy = 0, cz = 0;
            for (let j = 0; j < 3; j++) { va.fromBufferAttribute(p, i + j); cx += va.x / 3; cy += va.y / 3; cz += va.z / 3; va.applyMatrix4(W); t9[j * 3] = va.x; t9[j * 3 + 1] = va.y; t9[j * 3 + 2] = va.z; }
            const c = rgb(fn ? fn(cx, cy, cz) : color);
            for (let j = 0; j < 3; j++) b.vert(t9[j * 3], t9[j * 3 + 1], t9[j * 3 + 2], c, k, P);
          }
          if (src !== g) src.dispose(); g.dispose();
          return b;
        },
        geo(g, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) { return b.put(g, color, new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz, 'XYZ')), new T.Vector3(sx, sy, sz))); },
        box(w, h, d, color, x, y, z, rx, ry, rz) { return b.geo(new T.BoxGeometry(w, h, d), color, x, y, z, rx, ry, rz); },
        cyl(r0, r1, h, n, color, x, y, z, rx, ry, rz, open) { return b.geo(new T.CylinderGeometry(r0, r1, h, n, 1, !!open), color, x, y, z, rx, ry, rz); },
        cone(r, h, n, color, x, y, z, rx, ry, rz) { return b.geo(new T.ConeGeometry(r, h, n, 1, true), color, x, y, z, rx, ry, rz); },
        orb(r, color, x, y, z, sx = 1, sy = sx, sz = sx, detail = 0) { return b.geo(new T.IcosahedronGeometry(1, detail), color, x, y, z, 0, 0, 0, r * sx, r * sy, r * sz); },
        // A tapered spar from a (radius r) to e (radius r2).
        rod(a, e, r, color, n = 5, r2 = r, open = false) {
          vb.set(e[0] - a[0], e[1] - a[1], e[2] - a[2]); const len = vb.length(); if (len < 1e-4) return b;
          const M = new T.Matrix4().compose(new T.Vector3((a[0] + e[0]) / 2, (a[1] + e[1]) / 2, (a[2] + e[2]) / 2), new T.Quaternion().setFromUnitVectors(UP, vb.divideScalar(len)), new T.Vector3(1, 1, 1));
          return b.put(new T.CylinderGeometry(r2, r, len, n, 1, open), color, M);
        },
        line(points, r, color, n = 4) { for (let i = 0; i + 1 < points.length; i++) b.rod(points[i], points[i + 1], r, typeof color === 'function' ? color(i) : color, n, r, true); return b; },
        finish(material, dynamic) {
          const g = new T.BufferGeometry();
          g.setAttribute('position', new T.BufferAttribute(new Float32Array(pos), 3));
          g.setAttribute('color', new T.BufferAttribute(new Float32Array(col), 3));
          b.rest = new Float32Array(pos); b.pid = new Uint16Array(pid); b.attr = g.attributes.position;
          if (dynamic) { const live = []; for (let i = 0; i < pid.length; i++) if (pid[i] !== body.id) live.push(i); b.live = Uint32Array.from(live); b.attr.setUsage(T.DynamicDrawUsage); b.pump(); }
          g.computeVertexNormals(); g.computeBoundingSphere(); made.push(g);
          const mesh = new T.Mesh(g, material); mesh.castShadow = true; mesh.receiveShadow = true; mesh.matrixAutoUpdate = false; group.add(mesh); b.object = mesh;
          return mesh;
        },
        pump() {
          const rest = b.rest, id = b.pid, out = b.attr.array, live = b.live;
          for (let j = 0, n = live.length; j < n; j++) {
            const i = live[j], e = parts[id[i]].w.elements, k = i * 3, x = rest[k], y = rest[k + 1], z = rest[k + 2];
            out[k] = e[0] * x + e[4] * y + e[8] * z + e[12]; out[k + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; out[k + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
          }
          b.attr.needsUpdate = true;
        },
        triangles: () => pos.length / 9,
        extent: () => { let lo = Infinity, hi = -Infinity; for (let i = 0; i < pos.length; i += 3) { const x = pos[i] + parts[pid[i / 3]].px; if (x < lo) lo = x; if (x > hi) hi = x; } return [lo, hi]; },
      };
      return b;
    }
    const S = bag(), D = bag(), G = bag();
    G.jitter = .03;
    const on = (p, fn) => { const a = D.part, e = G.part; D.part = G.part = p; fn(); D.part = a; G.part = e; };
    // Everything built inside is placed by this transform (all three bags).
    const place = (x, y, z, ry, fn) => { const M = new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(0, ry, 0)), new T.Vector3(1, 1, 1)), a = S.base, e = G.base, d = D.base; S.base = G.base = D.base = M; fn(); S.base = a; G.base = e; D.base = d; };
    // A ring of n points round P, square to the tangent t; shape(a, axis) scales across (0) and along `ref` (1).
    const ringOf = (P, t, ref, n, r, shape) => {
      vb.set(t[0], t[1], t[2]).normalize(); va.set(ref[0], ref[1], ref[2]); vc.crossVectors(vb, va).normalize(); va.crossVectors(vc, vb);
      const out = [];
      for (let j = 0; j < n; j++) { const a = (j + .5) / n * TAU; let f = Math.cos(a) * r, g = Math.sin(a) * r; if (shape) { f *= shape(a, 0); g *= shape(a, 1); } out.push([P[0] - vc.x * f + va.x * g, P[1] - vc.y * f + va.y * g, P[2] - vc.z * f + va.z * g]); }
      return out;
    };
    const tube = (B, path, rad, n, color, o) => {
      o = o || {};
      const rings = path.map((p, i) => { const a = path[Math.max(0, i - 1)], e = path[Math.min(path.length - 1, i + 1)]; return ringOf(p, [e[0] - a[0], e[1] - a[1], e[2] - a[2]], o.ref || [0, 1, 0], n, rad(i), o.shape); });
      B.skin(rings, color, { parts: o.parts }); return rings;
    };
    const K = { a: ST.awn[0], b: ST.awn[1], c: ST.flag };
    const lantern = (B, x, y, z, s, tone) => { B.cone(1.1 * s, 1 * s, 5, C.tar, x, y + .6 * s, z); G.orb(s, (cx, cy) => Math.abs(cy) < .3 ? mix(tone, '#ffffff', .38) : tone, x, y - .9 * s, z, 1, 1.25, 1); };

    // ================= THE SHELL =================
    // Rest pose is the sleeping one: the shell sits on the bed. FLOOR is the bed; anything lower is worn flat.
    const FLOOR = -45, AX = -30, ZC = -50, NR = 12, SEG = 16;
    const MSH = new T.Matrix4().makeRotationAxis(new T.Vector3(Math.sin(F.lean), 0, Math.cos(F.lean)).normalize(), F.tilt);
    const MOUTH = [AX, FLOOR + F.a * .9, ZC + .42 * F.a];
    va.set(0, 0, -F.R).applyMatrix4(MSH); MSH.setPosition(MOUTH[0] - va.x, MOUTH[1] - va.y, MOUTH[2] - va.z);
    const lv = new T.Vector3();
    // A point on the shell: t whorls back from the mouth, psi round the tube's section, pushed `push` off the surface.
    const sP = (t, psi, push) => {
      const s = Math.pow(F.W, -t), ph = -PI / 2 - TAU * t, r = F.a * s * F.sect(psi, t) + (push || 0), rad = F.R * s + r * Math.cos(psi);
      lv.set(rad * Math.cos(ph), F.climb * (1 - s) + r * Math.sin(psi) * F.ky, rad * Math.sin(ph)).applyMatrix4(MSH);
      return [lv.x, Math.max(FLOOR, lv.y), lv.z];
    };
    // The level direction away from the axis at t.
    const outAt = t => { const ph = -PI / 2 - TAU * t; lv.set(Math.cos(ph), 0, Math.sin(ph)).transformDirection(MSH); const l = Math.hypot(lv.x, lv.z) || 1; return [lv.x / l, lv.z / l]; };
    const APEX = (() => { lv.set(0, F.climb * (1 - Math.pow(F.W, -F.N)) + 6, 0).applyMatrix4(MSH); return [lv.x, lv.y, lv.z]; })();
    const AXIS = (() => { lv.set(0, 0, 0).applyMatrix4(MSH); return [lv.x, lv.z]; })();
    const shellCol = (i, j, x, y, z) => {
      const n = noise(x * .04 + 5, y * .05, z * .04), n2 = noise(x * .12, y * .12 + 7, z * .12), psi = (j + .5) / NR * TAU;
      let c = mix(SH[0], SH[1], smooth(.3, .75, n2) * .7);
      if (PAT === 'bands') { if (j % 4 === 1) c = mix(c, SH[3], .8); else if (j % 4 === 3) c = mix(c, SH[2], .6); }
      else if (PAT === 'flames') { if ((i + [0, 1, 2, 1][j % 4]) % 4 < 2 && Math.cos(psi) > -.3) c = mix(c, SH[3], .78); }
      else if (PAT === 'spots') { if (hash(i, j, vs) > .72) c = mix(c, SH[3], .85); else if (hash(i, j, vs + 3) > .8) c = mix(c, SH[1], .7); }
      else c = mix(c, SH[2], smooth(.35, .7, n) * .8);
      if (i % 4 === 0) c = shade(c, .88);
      if (GROW === 'moss' && Math.sin(psi) > .1 && n > .45) c = mix(c, C.moss, .7);
      if (y < 14) c = mix(c, C.wet, smooth(14, 2, y) * .55);
      if (y < 0) c = mix(c, C.sea, smooth(0, -40, y) * .6);
      return c;
    };
    {
      const n = Math.round(F.N * SEG), rings = [];
      for (let i = 0; i <= n; i++) { const t = i / SEG, r = []; for (let j = 0; j < NR; j++) r.push(sP(t, j / NR * TAU)); rings.push(r); }
      S.skin(rings, shellCol);
      S.fan(rings[n], SH[1], sP(F.N + .2, PI / 2));
      // The mouth: a pearly wall set back inside the lip, and the dark arch the crab lives in.
      const cap = []; for (let j = 0; j < NR; j++) cap.push(sP(.03, j / NR * TAU, -F.a * .07));
      S.skin([rings[0], cap], mix(SH[1], C.pearl, .5));
      lv.set(0, 0, -F.R).applyMatrix4(MSH); S.fan(cap, j => mix(C.pearl, SH[0], .25 + (j % 2) * .12), [lv.x - 2, lv.y, lv.z]);
      const arch = [], mid = [0, 0, 0];
      for (let j = 0; j <= 8; j++) { const a = j / 8 * PI; lv.set(1.5, -F.a * .93 + Math.sin(a) * F.a * 1.08, -F.R - .42 * F.a + Math.cos(a) * 33).applyMatrix4(MSH); arch.push([lv.x + 1, Math.max(FLOOR, lv.y), lv.z]); }
      lv.set(1.5, -F.a * .93, -F.R - .42 * F.a).applyMatrix4(MSH); mid[0] = lv.x + 1; mid[1] = Math.max(FLOOR, lv.y); mid[2] = lv.z;
      for (let j = 0; j < 8; j++) S.tri(mid, arch[j], arch[j + 1], C.dark);
      // Spines along the shoulder of a conch.
      if (F.spines) for (let t = .06; t < 2.2; t += 1 / 8) { const s = Math.pow(F.W, -t), a = sP(t, .95, -2), e = sP(t, .8, 20 * s + 3); S.rod(a, e, 5.5 * s + 1.5, shellCol(0, 2, a[0], a[1], a[2]), 4, .6); }
    }

    // ================= THE CRAB =================
    // Everything of the crab hangs on the thorax, which slides back into the mouth when it withdraws.
    const crabAt = (x, y, z, k) => { const n = noise(x * .06, y * .06 + 3, z * .06); let c = mix(CR[0], CR[1], smooth(.45, .8, n) * .7); if (k) c = shade(c, k); return c; };
    const thorax = part(body, AX + 12, -2, ZC);
    on(thorax, () => {
      const path = [[AX - 22, -4, ZC + 6], [AX, -3, ZC + 2], [AX + 22, -2, ZC], [AX + 46, -2, ZC], [AX + 64, -1, ZC], [AX + 77, 0, ZC]], rad = [19, 24, 27, 24, 16, 5];
      const rings = tube(D, path, i => rad[i], 8, (i, j, x, y, z) => i < 1 ? mix(CR[4], C.wet, .15) : i < 2 ? mix(CR[4], CR[0], .45) : j >= 4 ? mix(CR[4], CR[0], .3) : crabAt(x, y, z, i === 3 ? 1.06 : .96), { shape: (a, axis) => axis ? .62 : 1 });
      D.fan(rings[5], CR[2], [AX + 80, 0, ZC]);
      for (const s of [1, -1]) { D.box(8, 9, 6, mix(CR[4], CR[2], .4), AX + 72, -8, ZC + s * 5, 0, 0, .2); D.rod([AX + 6, -8, ZC + s * 20], [AX - 6, -16, ZC + s * 31], 4, CR[2], 4, 1.5); }
      for (let k = 0; k < 4; k++) D.orb(3.5 + rnd() * 2.5, crabAt(k, 9, 1, 1.15), AX + 26 + rnd() * 32, 13.5, ZC + (rnd() - .5) * 26, 1, .5, 1);
    });

    // Walking legs: two pairs. Each is two parts aimed every frame by a two-bone reach from the thorax to a foot on the bed.
    const STRIDE = 56, LIFT = 24;
    const LEGS = [];
    [[AX + 52, 21, 84 + 48 * LEGL, 70 * LEGL], [AX + 30, 24, 36 + 50 * LEGL, 98 * LEGL]].forEach(([rx, rz, fx, fz], i) => { for (const s of [1, -1]) LEGS.push({ s, rx, ry: -6, rz: ZC + s * rz, fx: AX + fx, fz: ZC + s * fz, ph: (i + (s > 0 ? 0 : 1)) % 2 ? .5 : 0, k: [0, 0, 0], ud: new T.Vector3(), ld: new T.Vector3(), ur: new T.Vector3(), lr: new T.Vector3(), was: -1, gx: 0, gz: 0, sx: 0, sz: 0, f: 0, up: false, err: 0 }); });
    const reach = (L, fx, fy, fz) => {
      const dx = fx - L.rx, dy = fy - L.ry, dz = fz - L.rz, len = Math.hypot(dx, dy, dz) || 1, d = clamp(len, L.tot * .35, L.tot * .995), ux = dx / len, uy = dy / len, uz = dz / len;
      let nx = -ux * uy, ny = 1.15 - uy * uy, nz = L.s * .3 - uz * uy; const nl = Math.hypot(nx, ny, nz) || 1; nx /= nl; ny /= nl; nz /= nl;
      const a = (L.l1 * L.l1 - L.l2 * L.l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, L.l1 * L.l1 - a * a));
      L.k[0] = L.rx + ux * a + nx * h; L.k[1] = L.ry + uy * a + ny * h; L.k[2] = L.rz + uz * a + nz * h;
      L.ud.set(L.k[0] - L.rx, L.k[1] - L.ry, L.k[2] - L.rz).normalize(); L.ld.set(L.rx + ux * d - L.k[0], L.ry + uy * d - L.k[1], L.rz + uz * d - L.k[2]).normalize();
    };
    const aim = (p, x, y, z, rest, dir) => p.m.compose(va.set(x - p.parent.px, y - p.parent.py, z - p.parent.pz), q.setFromUnitVectors(rest, dir), ONE);
    for (const L of LEGS) {
      // Measured for the standing pose (roots about 16 higher than at rest), so the knees stay bent when it is up.
      const d0 = Math.hypot(L.fx - L.rx, FLOOR - L.ry - 16, L.fz - L.rz); L.tot = d0 / .74; L.l1 = L.tot * .44; L.l2 = L.tot * .56;
      reach(L, L.fx, FLOOR, L.fz); L.ur.copy(L.ud); L.lr.copy(L.ld);
      const R = [L.rx, L.ry, L.rz], Kn = L.k.slice(), Ft = [Kn[0] + L.ld.x * L.l2, Kn[1] + L.ld.y * L.l2, Kn[2] + L.ld.z * L.l2], at = (a, e, t) => [lerp(a[0], e[0], t), lerp(a[1], e[1], t), lerp(a[2], e[2], t)], k = LEGK;
      L.upper = part(thorax, R[0], R[1], R[2]); L.lower = part(thorax, Kn[0], Kn[1], Kn[2]);
      on(L.upper, () => {
        D.orb(10 * k, crabAt(R[0], 3, R[2], .9), R[0], R[1], R[2], 1, .8, 1);
        D.rod(R, at(R, Kn, .62), 8 * k, crabAt(R[0], 3, R[2], 1), 5, 10 * k); D.rod(at(R, Kn, .6), Kn, 10 * k, crabAt(Kn[0], 3, Kn[2], 1.08), 5, 7.5 * k);
        D.rod(at(R, Kn, .56), at(R, Kn, .66), 10.8 * k, CR[2], 5, 10.8 * k, true);
      });
      on(L.lower, () => {
        D.orb(8.6 * k, CR[2], Kn[0], Kn[1], Kn[2]);
        D.rod(Kn, at(Kn, Ft, .32), 7.6 * k, crabAt(Kn[0], 3, Kn[2], 1.05), 5, 8.6 * k); D.rod(at(Kn, Ft, .32), at(Kn, Ft, .64), 8.6 * k, mix(crabAt(Kn[0], 9, Kn[2], 1), CR[1], .5), 5, 5.6 * k);
        D.rod(at(Kn, Ft, .62), Ft, 5.6 * k, mix(CR[3], C.sea, .3), 5, 1); D.rod(at(Kn, Ft, .29), at(Kn, Ft, .36), 9.3 * k, CR[2], 5, 9.3 * k, true);
      });
    }

    // Claws: one big, one small. Arm, then the hand with its fixed blade, then the moving blade.
    const claws = [];
    for (const s of [1, -1]) {
      const big = s === BIG, k = big ? 1.04 : .62, R = [AX + 60, -4, ZC + s * 15], sc = p => [R[0] + (p[0] - R[0]) * k, R[1] + (p[1] - R[1]) * k, R[2] + (p[2] - R[2]) * k];
      const E = sc([AX + 84, 9, ZC + s * 46]), H = sc([AX + 122, 2, ZC + s * 32]), Tp = sc([AX + 160, -2, ZC + s * 9]), rr = k * (big ? 1.1 : 1);
      const arm = part(thorax, R[0], R[1], R[2]), hand = part(arm, E[0], E[1], E[2]), bp = [H[0] - 4 * k, H[1] + 3 * k, H[2] + 9 * s * k], blade = part(hand, bp[0], bp[1], bp[2]);
      const flat = (a, axis) => axis ? .72 : 1.2;
      on(arm, () => { D.orb(11 * rr, crabAt(R[0], 3, R[2], .92), R[0], R[1], R[2]); D.rod(R, E, 9.5 * rr, crabAt(R[0] + 20, 3, R[2], 1), 6, 12 * rr); D.orb(13 * rr, CR[2], E[0], E[1], E[2], 1, .85, 1); });
      on(hand, () => {
        const palm = spline([E, [(E[0] + H[0]) / 2 + 5 * k, E[1] - 1, (E[2] + H[2]) / 2 + 8 * s * k], H], 4);
        tube(D, palm, i => [13, 19, 21.5, 20, 16][i] * rr, 6, (i, j, x, y, z) => crabAt(x, 3, z, j === 1 || j === 4 ? .84 : 1.06), { shape: flat });
        const fixed = spline([H, [(H[0] + Tp[0]) / 2 - 2 * k, H[1] - 2, (H[2] + Tp[2]) / 2 - 6 * s * k], Tp], 4);
        const rings = tube(D, fixed, i => [14, 11.5, 8.5, 5.2, 1.4][i] * rr, 5, (i, j, x, y, z) => i >= 2 ? mix(CR[3], CR[2], .25) : mix(crabAt(x, 3, z, 1), CR[2], i * .3), { shape: (a, axis) => axis ? .7 : 1 });
        D.fan(rings[4], CR[3], Tp);
        for (let n = 0; n < 3; n++) D.orb((4 + n) * rr, crabAt(n, 9, s, 1.14), lerp(E[0], H[0], .25 + n * .25), lerp(E[1], H[1], .5) + 11 * rr, lerp(E[2], H[2], .25 + n * .25) + 7 * s * k, 1, .6, 1);
      });
      on(blade, () => {
        const mov = spline([bp, [(H[0] + Tp[0]) / 2 + 5 * k, H[1] + 1, (H[2] + Tp[2]) / 2 + 13 * s * k], [Tp[0] + 2 * k, Tp[1] + 1, Tp[2] + 8 * s * k]], 4);
        const rings = tube(D, mov, i => [11.5, 10, 7.6, 4.8, 1.3][i] * rr, 5, (i, j, x, y, z) => i >= 2 ? mix(CR[3], CR[2], .2) : mix(crabAt(x, 3, z, 1.05), CR[2], i * .3), { shape: (a, axis) => axis ? .7 : 1 });
        D.fan(rings[4], CR[3], mov[4]); D.fan(rings[0], CR[2], mov[0]);
      });
      claws.push({ s, big, arm, hand, blade });
    }
    // Long eye stalks and long feelers.
    const eyes = [1, -1].map(s => { const p = part(thorax, AX + 68, 5, ZC + 8 * s); on(p, () => { D.rod([AX + 68, 5, ZC + 8 * s], [AX + 77, 27, ZC + 11 * s], 2.8, mix(CR[1], CR[4], .4), 5, 2.2); D.orb(5.6, C.eye, AX + 78, 31, ZC + 11 * s, 1.1, 1.3, 1); G.orb(1.3, '#fff6d8', AX + 82, 33.5, ZC + 12.5 * s); }); return p; });
    const feelers = [1, -1].map(s => { const p = part(thorax, AX + 74, 3, ZC + 13 * s); on(p, () => { D.rod([AX + 74, 3, ZC + 13 * s], [AX + 100, 20, ZC + 30 * s], 1.5, CR[2], 4, 1); D.rod([AX + 100, 20, ZC + 30 * s], [AX + 134, 17, ZC + 44 * s], 1, CR[0], 4, .3); D.rod([AX + 76, 4, ZC + 4 * s], [AX + 90, 12, ZC + 6 * s], 1, CR[2], 3, .3); }); return p; });

    // ================= THE TOWN =================
    // A house: a footing, walls, and the style's roof. It faces local +z; windows glow.
    const roofOf = () => ST.roofs[Math.floor(rnd() * ST.roofs.length)];
    const house = (x, y, z, w, d, h, ry, o) => place(x, y, z, ry, () => {
      o = o || {}; const h1 = h * .46, h2 = h - h1, kind = o.kind || ST.roof, rh = o.rh || (kind === 'spire' ? w * .95 + 3 : kind === 'thatch' ? w * .6 + 2 : w * .42 + 2), roof = o.roof || roofOf(), wall = o.wall || ST.walls[rnd() > .4 ? 0 : 1], hw = w / 2 + 1, hd = d / 2 + 1, ov = kind === 'hip' ? 3.4 : 1.8;
      S.box(w + 1, h1 + 7, d + 1, ST.base, 0, h1 / 2 - 3.5, 0); S.box(w + 2, h2, d + 2, wall, 0, h1 + h2 / 2, 0); S.box(w + 2.6, 1.1, d + 2.6, ST.trim, 0, h1, 0);
      const A = [-hw - ov, h, hd + ov], B = [hw + ov, h, hd + ov], Cc = [hw + ov, h, -hd - ov], Dd = [-hw - ov, h, -hd - ov], dk = mix(roof, '#000000', .14);
      if (kind === 'gable') { const R0 = [-hw - ov, h + rh, 0], R1 = [hw + ov, h + rh, 0]; S.quad(A, B, R1, R0, roof); S.quad(Cc, Dd, R0, R1, dk); S.tri([-hw, h, hd], [-hw, h, -hd], [-hw, h + rh - 1, 0], wall); S.tri([hw, h, hd], [hw, h, -hd], [hw, h + rh - 1, 0], wall); }
      else if (kind === 'dome') { S.box(w + 3.4, 1.6, d + 3.4, wall, 0, h + .2, 0); S.orb(Math.min(hw, hd) * .98, (cx, cy) => cy < -.05 ? null || wall : roof, 0, h + .6, 0, 1, .95, 1); }
      else if (kind === 'spire') { S.cone(Math.max(hw, hd) * 1.22, rh, 6, (cx, cy, cz) => cz > 0 ? roof : dk, 0, h + rh / 2, 0, 0, PI / 6); }
      else { const top = [0, h + rh, 0]; if (kind === 'hip') { A[1] += 1.6; B[1] += 1.6; Cc[1] += 1.6; Dd[1] += 1.6; } S.tri(A, B, top, roof); S.tri(B, Cc, top, dk); S.tri(Cc, Dd, top, dk); S.tri(Dd, A, top, roof); if (kind === 'hip') { S.box(w * .5, 1.4, d * .5, ST.trim, 0, h + rh * .62, 0); S.rod([0, h + rh - 1, 0], [0, h + rh + 4, 0], .8, ST.trim, 4, .3); } }
      const wy = h1 + h2 * .5, n = w > 13 ? 3 : 2;
      for (let k = 0; k < n; k++) { const wx = (k - (n - 1) / 2) * (w / n); G.quad([wx - 1.5, wy - 1.9, hd + .15], [wx + 1.5, wy - 1.9, hd + .15], [wx + 1.5, wy + 1.9, hd + .15], [wx - 1.5, wy + 1.9, hd + .15], k % 2 ? mix(ST.lamp, '#ffffff', .25) : mix(ST.lamp, C.ember, .3)); }
      if (o.door !== false) S.quad([-1.8, 0, d / 2 + .65], [1.8, 0, d / 2 + .65], [1.8, h1 * .8, d / 2 + .65], [-1.8, h1 * .8, d / 2 + .65], ST.trim);
      if (o.chimney) S.box(3, rh + 7, 3, C.stoneDk, hw * .45, h + rh * .5, -hd * .3);
    });
    // A market stall under a striped awning.
    const stall = (x, y, z, ry, w) => place(x, y, z, ry, () => {
      S.box(w, 3, 5, C.wood, 0, 1.5, 0); for (const sx of [-w / 2, w / 2]) S.rod([sx, 0, 2.6], [sx, 9, 2.6], .5, C.timber, 3, .5, true);
      for (let k = 0; k < 4; k++) { const x0 = -w / 2 - 1 + k * (w + 2) / 4, x1 = x0 + (w + 2) / 4; S.quad([x0, 10.5, -3.2], [x1, 10.5, -3.2], [x1, 7.6, 5], [x0, 7.6, 5], k % 2 ? K.b : K.a); }
      S.orb(1.6, C.coralB, -w * .2, 3.8, .5); S.orb(1.5, C.red, w * .2, 3.7, 0);
    });
    // The streets: one along each suture, a level floor from the lower whorl's shoulder in to the wall of the whorl above.
    const streets = [];
    const FLAGS = [];
    let CHIMNEY = null;
    for (let k = 0; k < TERR && k + .9 < F.N - .5; k++) {
      const t0 = k === 0 ? .1 : k, t1 = Math.min(k + 1, F.N - 1.15), st = [];
      if (t1 - t0 < .3) break;
      for (let i = 0, n = Math.round((t1 - t0) * SEG); i <= n; i++) {
        const t = lerp(t0, t1, i / n), s = Math.pow(F.W, -t), m = F.sect(F.psiO, t), hL = F.climb * (1 - s) + F.a * s * m * Math.sin(F.psiO) * F.ky, s2 = s / F.W;
        const sn = (hL - F.climb * (1 - s2)) / (F.a * s2 * F.ky), radIn = F.R * s2 + (sn > -1 && sn < 1 ? F.a * s2 * Math.sqrt(1 - sn * sn) : 0), radOut = F.R * s + F.a * s * m * Math.cos(F.psiO);
        const width = clamp(radOut - radIn + 2, 5, 46), O = sP(t, F.psiO, 1.2), o = outAt(t);
        st.push({ t, s, width, O, I: [O[0] - o[0] * width, O[1], O[2] - o[1] * width], o, low: sP(t, F.psiO - .4, .3) });
      }
      streets.push(st);
      for (let i = 0; i + 1 < st.length; i++) {
        const a = st[i], e = st[i + 1], up = p => [p[0], p[1] + 2.6, p[2]];
        S.quad(a.O, e.O, e.I, a.I, i % 2 ? C.cobble : mix(C.cobble, C.stone, .5));
        S.quad(a.O, e.O, up(e.O), up(a.O), i % 2 ? C.stoneLt : C.stone);
        S.quad(a.low, e.low, e.O, a.O, i % 3 ? C.stone : C.stoneDk);
      }
      // Along the street: houses against the inner wall, now and then a stall, a tree or a gap; lamp posts on the kerb.
      const at = (j, f) => { const a = st[Math.floor(j)], e = st[Math.min(st.length - 1, Math.floor(j) + 1)], u = j - Math.floor(j), w = lerp(a.width, e.width, u), ox = lerp(a.o[0], e.o[0], u), oz = lerp(a.o[1], e.o[1], u); return [lerp(a.O[0], e.O[0], u) - ox * w * f, lerp(a.O[1], e.O[1], u), lerp(a.O[2], e.O[2], u) - oz * w * f, ox, oz, w, lerp(a.s, e.s, u)]; };
      let j = .6, slot = Math.floor(rnd() * 3);
      while (j < st.length - 1.4) {
        const p = at(j, .5), width = p[5], rad = Math.hypot(p[0] - AXIS[0], p[2] - AXIS[1]) || 1, perSeg = TAU * rad / SEG, yaw = Math.atan2(p[3], p[4]);
        if (width < 11) { j += 1.2; continue; }
        const w = clamp(width * .5, 9, 19) * (.85 + rnd() * .3), d = clamp(width * .42, 7, 15), h = (11 + rnd() * 8) * clamp(.55 + p[6] * .6, .6, 1.1) + (k === 0 ? 3 : 0), span = (w + 5) / perSeg, c = at(Math.min(st.length - 1.01, j + span / 2), clamp(1 - (d / 2 + 2.5) / width, .35, .8));
        if (slot % 5 === 3 && width > 18) { const e = at(Math.min(st.length - 1.01, j + span / 2), .3); stall(e[0], e[1], e[2], yaw, clamp(w * .8, 8, 13)); }
        else if (slot % 5 === 1 && k > 0) { S.rod([c[0], c[1], c[2]], [c[0], c[1] + 8, c[2]], 1.1, C.timber, 4, .7, true); S.orb(6, C.ivy, c[0], c[1] + 11, c[2], 1, .9, 1); S.orb(4.2, C.mossLt, c[0] + 1.5, c[1] + 14.5, c[2] - 1); }
        else {
          const first = !CHIMNEY && k === 0 && j > st.length * .35;
          house(c[0], c[1], c[2], w, d, first ? h + 5 : h, yaw, { chimney: first });
          if (first) { const hw = w / 2 + 1, hd = d / 2 + 1, cx = hw * .45, cz = -hd * .3, cs = Math.cos(yaw), sn = Math.sin(yaw); CHIMNEY = [c[0] + cx * cs + cz * sn, c[1] + h + 5 + w * .42 + 6, c[2] - cx * sn + cz * cs]; }
          else if (slot % 4 === 0) FLAGS.push([c[0], c[1] + h + (ST.roof === 'spire' ? w + 6 : w * .45 + 5), c[2], 0]);
        }
        j += span; slot++;
      }
      let last = null;
      for (let i = 1; i < st.length - 1; i += 3) {
        const a = st[i], top = [a.O[0], a.O[1] + 12, a.O[2]];
        S.rod([a.O[0], a.O[1], a.O[2]], top, .7, C.timber, 4, .5, true); lantern(S, a.O[0] + a.o[0] * 1.2, a.O[1] + 10.4, a.O[2] + a.o[1] * 1.2, 1.9 - k * .3, ST.lamp);
        if (last) S.line([last, [(last[0] + top[0]) / 2, (last[1] + top[1]) / 2 - 3, (last[2] + top[2]) / 2], top], .28, C.tar, 3);
        last = top;
      }
    }
    // Stairs from each street up to the next, climbing along the wall.
    for (let k = 0; k + 1 < streets.length; k++) {
      const lo = streets[k], hi = streets[k + 1], a = lo[Math.floor(lo.length * .55)], e = hi.reduce((b, c) => Math.abs(c.t - (a.t + 1.16)) < Math.abs(b.t - (a.t + 1.16)) ? c : b, hi[0]);
      for (let n = 0; n <= 7; n++) { const u = n / 7, x = lerp(a.I[0] + a.o[0] * 4, e.O[0], u), y = lerp(a.I[1], e.O[1], u), z = lerp(a.I[2] + a.o[1] * 4, e.O[2], u); S.box(7, 3.2, 7, n % 2 ? C.stoneLt : C.stone, x, y - .6, z, 0, Math.atan2(a.o[0], a.o[1])); }
    }
    // The tower on the apex.
    {
      const r = 9.5, h = 30, y0 = APEX[1] - 12, x = APEX[0], z = APEX[2], roof = ST.roofs[0], rh = ST.roof === 'dome' ? 9 : ST.roof === 'spire' ? 34 : 20;
      S.cyl(r * .9, r * 1.08, h, 8, (cx, cy) => cy > h * .3 ? ST.walls[0] : cy < -h * .28 ? ST.base : ST.walls[1], x, y0 + h / 2, z, 0, 0, 0, true);
      S.cyl(r * 1.16, r * .92, 3.4, 8, ST.trim, x, y0 + h + 1.2, z, 0, 0, 0, true);
      if (ST.roof === 'dome') S.orb(r * 1.12, roof, x, y0 + h + 2.6, z, 1, .95, 1);
      else S.cone(r * 1.36, rh, 8, (cx, cy, cz) => Math.atan2(cz, cx) * 4 % 2 > 0 ? roof : mix(roof, '#000000', .12), x, y0 + h + 2.8 + rh / 2, z);
      for (let k = 0; k < 4; k++) { const a = k * TAU / 4 + .4; G.box(2.4, 5, 1, mix(ST.lamp, '#ffffff', .2), x + Math.cos(a) * r * .96, y0 + h * .68, z + Math.sin(a) * r * .96, 0, PI / 2 - a); }
      S.rod([x, y0 + h + rh, z], [x, y0 + h + rh + 14, z], .7, C.brass, 4, .3, true);
      FLAGS.unshift([x, y0 + h + rh + 14, z, 1]);
      if (!CHIMNEY) CHIMNEY = [x + 6, y0 + h + 6, z];
    }
    // Windows cut into the body whorl, in two rows, each under a little hood.
    for (let t = .1; t < .98; t += .058) {
      if (Math.abs(t - .5) < .06) continue;
      for (const psi of [.12, .5]) { if (rnd() > .62) continue; const p = sP(t + (psi > .3 ? .029 : 0), psi, 0), o = outAt(t); if (p[1] < 16) continue; place(p[0], p[1], p[2], Math.atan2(o[0], o[1]), () => { S.box(6.4, 8.6, 5, mix(SH[2], C.timber, .5), 0, 0, -.4); S.box(8, 1.4, 6, mix(ST.trim, C.timber, .5), 0, 4.9, 0); G.quad([-2.2, -3, 2.3], [2.2, -3, 2.3], [2.2, 3, 2.3], [-2.2, 3, 2.3], rnd() > .5 ? ST.lamp : mix(ST.lamp, C.ember, .35)); }); }
    }
    // Growths on the shell.
    {
      const spot = (lo, hi) => { const t = .04 + rnd() * 1.2, psi = lerp(lo, hi, rnd()); return [sP(t, psi, -1), outAt(t), Math.pow(F.W, -t)]; };
      for (let n = 0; n < 12; n++) { const g = spot(-.75, .1), p = g[0]; if (p[1] <= FLOOR + 6) continue; for (let k = 0; k < 2; k++) { const r = 2.4 + rnd() * 2.6, x = p[0] + (rnd() - .5) * 9, z = p[2] + (rnd() - .5) * 9; S.rod([x, p[1] + (rnd() - .5) * 6, z], [x + g[1][0] * 4.5, p[1] + 1.5, z + g[1][1] * 4.5], r * 1.3, C.barnacle, 5, r * .7, true); } }
      if (GROW === 'barnacles') for (let n = 0; n < 16; n++) { const g = spot(-.3, .7), p = g[0], r = 3.5 + rnd() * 4; S.rod(p, [p[0] + g[1][0] * 6, p[1] + 3, p[2] + g[1][1] * 6], r * 1.3, n % 3 ? C.barnacle : mix(C.barnacle, SH[2], .4), 5, r * .65, true); }
      if (GROW === 'coral') for (let n = 0; n < 9; n++) { const g = spot(-.2, .75), p = g[0], tone = n % 2 ? C.coralA : C.coralB; for (let k = 0; k < 3; k++) { const e = [p[0] + g[1][0] * (8 + rnd() * 8) + (rnd() - .5) * 12, p[1] + 9 + rnd() * 12, p[2] + g[1][1] * (8 + rnd() * 8) + (rnd() - .5) * 12]; S.rod(p, e, 2.6, tone, 4, 1.2); S.orb(2.6, mix(tone, '#ffffff', .25), e[0], e[1], e[2]); } }
      if (GROW === 'moss') for (let n = 0; n < 14; n++) { const g = spot(.1, 1.1), p = g[0]; S.orb(6 + rnd() * 6, n % 2 ? C.moss : C.mossLt, p[0], p[1], p[2], 1, .55, 1); }
    }

    // The gate low on the +Z flank, the gangway hinged at it, and the floating landing stage it leads down to.
    let GATE = null;
    for (let psi = -.7; psi < .9; psi += .05) { const p = sP(.5, psi, 0); if (!GATE || Math.abs(p[1] - 23) < Math.abs(GATE[1] - 23)) GATE = p; }
    const gOut = outAt(.5), gYaw = Math.atan2(gOut[0], gOut[1]);
    place(GATE[0], GATE[1], GATE[2], gYaw, () => {
      S.box(15, 17, 7, ST.base, 0, 6, -1.5); S.box(17, 2, 9, ST.trim, 0, 15, -1); G.quad([-3.6, -1, 2.2], [3.6, -1, 2.2], [3.6, 10, 2.2], [-3.6, 10, 2.2], mix(ST.lamp, C.ember, .25));
      S.box(13, 1.4, 9, C.wood, 0, -1.6, 4); for (const sx of [-6, 6]) lantern(S, sx, 13, 4.2, 1.8, ST.lamp);
    });
    const RUN = 31, HINGE = [GATE[0] + gOut[0] * 7, GATE[1] - 1, GATE[2] + gOut[1] * 7], S0 = [HINGE[0], 3.4, HINGE[2] + RUN], GLEN = Math.hypot(RUN, HINGE[1] - S0[1]);
    const gang = part(body, HINGE[0], HINGE[1], HINGE[2]), stage = part(root, S0[0], S0[1], S0[2]), hook = part(stage, S0[0] + 17, 37, S0[2] + 22);
    const gangRest = new T.Vector3(0, S0[1] - HINGE[1], RUN).normalize(), gangDir = new T.Vector3();
    on(gang, () => {
      D.quad([HINGE[0] - 5, HINGE[1], HINGE[2]], [HINGE[0] + 5, HINGE[1], HINGE[2]], [S0[0] + 5, S0[1], S0[2]], [S0[0] - 5, S0[1], S0[2]], C.woodLt);
      for (const s of [-5, 5]) { D.rod([HINGE[0] + s, HINGE[1] + 5, HINGE[2]], [S0[0] + s, S0[1] + 5, S0[2]], .6, C.rope, 3, .6, true); for (const u of [0, .5, 1]) D.rod([HINGE[0] + s, lerp(HINGE[1], S0[1], u), lerp(HINGE[2], S0[2], u)], [HINGE[0] + s, lerp(HINGE[1], S0[1], u) + 5, lerp(HINGE[2], S0[2], u)], .5, C.timber, 3, .5, true); }
    });
    const DOCK = [S0[0], 3, S0[2] + 36];
    const crate = (x, y, z, s, turn, tone) => { D.box(s, s * .8, s, tone, x, y + s * .4, z, 0, turn); D.box(s * 1.07, s * .12, s * 1.07, mix(tone, '#000000', .3), x, y + s * .4, z, 0, turn); };
    on(stage, () => place(S0[0], 0, S0[2], 0, () => {
      for (let k = 0; k < 7; k++) D.box(6.1, 1.6, 32, k % 2 ? C.woodLt : C.wood, -18.3 + k * 6.1, 2.3, 17);
      D.box(44, 1.4, 1.6, C.timber, 0, 2.2, .6); D.box(44, 1.4, 1.6, C.timber, 0, 2.2, 33.4);
      for (const z of [7, 27]) D.cyl(3.6, 3.6, 41, 6, C.wood, 0, 0, z, 0, 0, PI / 2);
      D.cyl(2, 2.2, 13, 6, C.timber, 0, 8.5, 31); D.cyl(2.6, 2.6, 1, 6, C.brass, 0, 15.3, 31);
      D.rod([-17, 3, 29], [-17, 25, 29], 1, C.timber, 4, .8, true); D.rod([-17, 24, 29], [-12, 24, 29], .6, C.timber, 4, .6, true); lantern(D, -12, 22.4, 29, 3.4, ST.lamp);
      D.rod([17, 3, 6], [17, 36, 6], 1.6, C.timber, 5, 1.2, true); D.rod([17, 30, 3], [17, 39, 24], 1.3, C.wood, 4, 1, true); D.rod([17, 36, 6], [17, 37.6, 21], .4, C.rope, 3, .4, true); D.box(5, 5, 5, C.wood, 17, 5.5, 6);
      crate(-13, 3, 7, 5.4, .3, ST.walls[1]); crate(-12.4, 7.3, 7.4, 3.6, -.2, K.a); crate(8, 3, 4.6, 4.4, .1, C.woodLt); D.cyl(2.6, 2.6, 5.4, 6, C.wood, -5, 5.7, 5);
    }));
    on(hook, () => place(S0[0], 0, S0[2], 0, () => { D.rod([17, 37, 22], [17, 20, 22], .35, C.rope, 3, .35, true); D.box(6, 5, 6, C.woodLt, 17, 17, 22, 0, .4); D.box(6.4, .8, 6.4, C.timber, 17, 17, 22, 0, .4); }));

    // ---- smoke: faceted puffs, each its own part ----
    const smoke = [], NSM = 6;
    for (let i = 0; i < NSM; i++) { const p = part(body, 0, 0, 0); on(p, () => D.orb(1, (x, y) => y > .3 ? mix(C.smoke, '#ffffff', .3) : y > -.35 ? C.smoke : mix(C.smoke, '#3a4a5a', .25), 0, 0, 0, 1, .85, 1)); smoke.push(p); }

    // ---- cloth: grids whose nodes are placed afresh each frame by the piece's own rule ----
    const env = { time: 0, dt: 0, ax: -1, az: 0, blow: .5, gait: 0 };
    const cloths = [];
    const cloth = o => {
      const nu = o.nu, nv = o.nv, piece = { ...o, nodes: new Float32Array((nu + 1) * (nv + 1) * 3), tris: [], cols: [] };
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const tone = o.tone ? o.tone((i + .5) / nu, (j + .5) / nv, i, j) : C.cream, n = j * (nu + 1) + i; piece.tris.push(n, n + 1, n + nu + 1, n + 1, n + nu + 2, n + nu + 1); piece.cols.push(tone, tone); }
      cloths.push(piece); return piece;
    };
    // A banner hangs from the edge a..b; it leans down the wind, or along `dir` if it is given. taper 1 brings it to a point.
    const banner = o => {
      const A = o.a, B = o.b, ph = rnd() * 9, len = o.len, dir = o.dir || null, taper = o.taper === undefined ? 1 : o.taper, sway = o.sway === undefined ? 1 : o.sway;
      return cloth({ nu: o.nu || 1, nv: o.nv || 2, tone: o.tone, at(u, v, out, e) {
        const bl = Math.min(1, e.blow), h = len * v, uu = lerp(u, .5, v * taper), dx = dir ? dir[0] : e.ax, dz = dir ? dir[1] : e.az;
        const th = ((.08 + .45 * bl) * Math.pow(v, .7) + Math.sin(e.time * 2.3 + ph + v * 1.6) * .2 * (.4 + bl) * v + e.gait * v * .25) * sway;
        out[0] = lerp(A[0], B[0], uu) + dx * Math.sin(th) * h; out[1] = lerp(A[1], B[1], uu) - Math.cos(th) * h; out[2] = lerp(A[2], B[2], uu) + dz * Math.sin(th) * h;
      } });
    };
    // A flag streams down the wind from its hoist (a above, b below), limp when there is none.
    const flag = o => {
      const A = o.a, B = o.b, ph = rnd() * 9, len = o.len, taper = o.taper || 0;
      return cloth({ nu: o.nu || 5, nv: o.nv || 2, tone: o.tone, at(u, v, out, e) {
        const vv = lerp(v, .5, taper * u), bl = Math.min(1, e.blow), k = len * u, t = e.time, reachX = k * (.3 + .7 * bl), drop = k * (1 - bl) * .8 + k * u * .1;
        const w = Math.sin(u * 5.2 - t * (4.5 + 3 * bl) + ph + vv * .9) * k * .16 * (.35 + bl * .65), bob = Math.cos(u * 4.1 - t * 3.7 + ph) * k * .07;
        out[0] = lerp(A[0], B[0], vv) + e.ax * reachX - e.az * w; out[1] = lerp(A[1], B[1], vv) - drop + bob; out[2] = lerp(A[2], B[2], vv) + e.az * reachX + e.ax * w;
      } });
    };
    FLAGS.slice(0, 4).forEach((p, k) => {
      const big = p[3] === 1, tone = [K.c, K.a, K.b, K.a][k], trim = [K.b, K.c, K.a, K.b][k];
      if (!big) S.rod([p[0], p[1] - 8, p[2]], [p[0], p[1], p[2]], .5, C.timber, 3, .3, true);
      flag({ a: [p[0], p[1] - .5, p[2]], b: [p[0], p[1] - (big ? 11 : 6), p[2]], len: big ? 34 : 16, nu: big ? 7 : 4, nv: 2, taper: big ? .6 : .4, tone: (u, v, i) => i === 1 ? trim : tone });
    });
    // Long banners down the wall under the first street, bunting over the gate, kelp hanging from the lip.
    if (streets[0]) for (const f of [.2, .42, .72, .9]) { const a = streets[0][Math.floor((streets[0].length - 2) * f)], e = streets[0][Math.floor((streets[0].length - 2) * f) + 1], tone = f > .5 ? K.a : K.c; banner({ a: [a.O[0] + a.o[0] * .8, a.O[1] - .5, a.O[2] + a.o[1] * .8], b: [lerp(a.O[0], e.O[0], .6) + a.o[0] * .8, lerp(a.O[1], e.O[1], .6) - .5, lerp(a.O[2], e.O[2], .6) + a.o[1] * .8], len: 22, nv: 3, taper: .3, sway: .3, dir: a.o, tone: (u, v, i, j) => j === 0 ? K.b : tone }); }
    for (let k = 0; k < 5; k++) { const x = (k - 2) * 3.6, cs = Math.cos(gYaw), sn = Math.sin(gYaw), px = GATE[0] + x * cs + gOut[0] * 6, pz = GATE[2] - x * sn + gOut[1] * 6; banner({ a: [px - cs * 1.6, GATE[1] + 15, pz + sn * 1.6], b: [px + cs * 1.6, GATE[1] + 15, pz - sn * 1.6], len: 5, nv: 1, tone: () => [K.a, K.b, K.c][k % 3], sway: 1.1 }); }
    if (GROW === 'kelp') for (let n = 0; n < 9; n++) { const t = .05 + rnd() * .95, p = sP(t, .15 + rnd() * .5, .6), e = sP(t + .03, .15 + rnd() * .5, .6), o = outAt(t); banner({ a: p, b: e, len: 20 + rnd() * 16, nv: 3, taper: .5, sway: .25, dir: o, tone: (u, v, i, j) => j === 1 ? C.kelp : mix(C.kelp, C.moss, .6) }); }

    let clothAttr = null;
    const node = [0, 0, 0];
    function blowCloth() {
      const out = clothAttr.array; let k = 0;
      for (let ci = 0; ci < cloths.length; ci++) {
        const c = cloths[ci], N = c.nodes, nu = c.nu, nv = c.nv;
        for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { c.at(i / nu, j / nv, node, env); const n = (j * (nu + 1) + i) * 3; N[n] = node[0] - body.px; N[n + 1] = node[1] - body.py; N[n + 2] = node[2] - body.pz; }
        const tris = c.tris;
        for (let t = 0; t < tris.length; t++) { const n = tris[t] * 3; out[k++] = N[n]; out[k++] = N[n + 1]; out[k++] = N[n + 2]; }
      }
      clothAttr.needsUpdate = true;
    }

    // ---- materials and meshes ----
    const through = (kind, m) => { made.push(m); const r = opts.material ? opts.material(kind, m) : null; if (r && r !== m) made.push(r); return r || m; };
    const bodyMat = through('body', new T.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: T.DoubleSide }));
    const clothMat = through('cloth', new T.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: T.DoubleSide }));
    const glowMat = through('glow', new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }));
    const length = Math.round(Math.max(S.extent()[1], D.extent()[1]) - Math.min(S.extent()[0], D.extent()[0]));
    inv.copy(body.m).invert(); settle();
    const bound = new T.Sphere(new T.Vector3(-10, 40, 30), 290);
    const solid = S.finish(bodyMat, false); solid.name = 'trader-rigid';
    const moving = D.finish(bodyMat, true); moving.geometry.boundingSphere = bound.clone(); moving.name = 'trader-jointed';
    const glow = G.finish(glowMat, true); glow.geometry.boundingSphere = bound.clone(); glow.castShadow = false; glow.receiveShadow = false; glow.name = 'trader-glow';
    let clothTris = 0;
    {
      const pos = [], col = [];
      for (const c of cloths) for (let t = 0; t < c.cols.length; t++) { const tone = rgb(c.cols[t]), k = 1 + (jit() - .5) * .12; for (let j = 0; j < 3; j++) { pos.push(0, 0, 0); col.push(tone[0] * k, tone[1] * k, tone[2] * k); } clothTris++; }
      const g = new T.BufferGeometry();
      clothAttr = new T.BufferAttribute(new Float32Array(pos), 3); clothAttr.setUsage(T.DynamicDrawUsage);
      g.setAttribute('position', clothAttr); g.setAttribute('color', new T.BufferAttribute(new Float32Array(col), 3));
      blowCloth(); g.computeVertexNormals(); g.boundingSphere = bound.clone(); made.push(g);
      const mesh = new T.Mesh(g, clothMat); mesh.castShadow = true; mesh.receiveShadow = true; mesh.matrixAutoUpdate = false; mesh.name = 'trader-cloth'; group.add(mesh);
    }
    const triangles = S.triangles() + D.triangles() + G.triangles() + clothTris;

    // ---- the frame ----
    // How it moves, after real hermit crabs: forward, the two pairs of walking legs stepping in diagonal pairs, the shell
    // hauled along behind with its back on the bed, lurching a little with each pull and rocking from side to side.
    // The feet are kept where they were put down on the sea bed (the group's travel and turning are taken out of them every
    // frame), and a leg is lifted only on its pair's turn, so nothing slides. The body never turns inside the group.
    const TOL = 9, SWING = .42, RISE = 6, PITCH = .075, REAR = [AXIS[0] - 85 - body.px, FLOOR - body.py], WITHDRAW = 60;
    const sm = { hail: 0, night: 0, face: 0, wx: -.5, wz: .22, walk: 0, gest: 0, e0: 0, e1: 0 };
    const act = { state: 'asleep', w: 0, still: 99, phase: .02, pourAt: 0, ry: 0, surge: 0 };
    const h2 = [0, 0], seedA = rnd() * 9, seedB = rnd() * 8;
    const plantAll = () => { for (const L of LEGS) { L.gx = L.fx; L.gz = L.fz; L.up = false; L.f = 0; L.sx = L.gx; L.sz = L.gz; L.was = fract(act.phase + L.ph); } };
    plantAll();
    let clock = 0, first = true, smokeClock = rnd(), kSnap = false, kDt = 0;
    const k = r => kSnap ? 1 : 1 - Math.exp(-kDt * r);
    function update(dt, s) {
      s = s || {}; dt = clamp(+dt || 0, 0, .1);
      const t = Number.isFinite(s.time) ? s.time : clock + dt; clock = t;
      const snap = first; first = false; kSnap = snap; kDt = dt;
      const speed = clamp(+s.speed || 0, 0, 80), sc = group.scale.x || 1, v = speed / sc, moving = speed > .15, onStep = typeof s.step === 'function' ? s.step : null;
      const hailIn = clamp(+s.hail || 0, 0, 1);
      sm.hail += (hailIn - sm.hail) * k(2.2); sm.night += (clamp(+s.night || 0, 0, 1) - sm.night) * k(3);
      if (Number.isFinite(s.faceYaw)) sm.face += wrap(s.faceYaw - sm.face) * k(2.5);

      // Awake or asleep.
      let want;
      if (s.asleep !== undefined && s.asleep !== null && Number.isFinite(+s.asleep)) want = 1 - clamp(+s.asleep, 0, 1);
      else { if (moving || hailIn > .05) act.still = 0; else act.still += dt; want = act.still < 8 ? 1 : 0; }
      const was = act.w;
      if (snap) { act.w = want; act.ry = group.rotation.y; plantAll(); } else act.w += clamp(want - act.w, -dt / 5, dt / 3);
      const w = act.w;
      const nap = t / 9 + seedA, peek = w < .02 && hash(Math.floor(nap), seed, 17) > .35 && fract(nap) < .3 ? Math.sin(PI * fract(nap) / .3) : 0;
      const rest = t / 19 + seedB, squat = w > .99 && sm.hail < .1 && sm.walk < .1 && fract(rest) < .3 ? Math.sin(PI * fract(rest) / .3) : 0;
      const stretch = w > was && w > .72 && w < 1 ? Math.sin(PI * (w - .72) / .28) : 0;
      sm.stretch = (sm.stretch || 0) + (stretch - (sm.stretch || 0)) * k(5);
      const eyeOut = Math.max(smooth(0, .24, w), peek * .62), clawOut = smooth(.12, .52, w), out = smooth(.28, .7, w), up = smooth(.58, 1, w) * (1 - .55 * squat);
      const hail = sm.hail * out;
      const ground = v * out, walkRate = ground / STRIDE;
      sm.walk += ((walkRate > .01 ? 1 : 0) - sm.walk) * k(2);
      act.state = w <= .001 ? 'asleep' : w < .999 ? (w >= was ? 'waking' : 'withdrawing') : walkRate > .01 ? 'walk' : 'stand';

      // Wind in the body's frame, less the walk.
      let wx = -.5, wz = .22;
      if (s.wind && Number.isFinite(s.wind[0]) && Number.isFinite(s.wind[1])) { const ry = group.rotation.y, c = Math.cos(ry), sn = Math.sin(ry); wx = s.wind[0] * c - s.wind[1] * sn; wz = s.wind[0] * sn + s.wind[1] * c; }
      sm.wx += (wx - sm.wx) * k(2); sm.wz += (wz - sm.wz) * k(2);
      { const ax = sm.wx - ground / 40, az = sm.wz, mag = Math.hypot(ax, az); env.time = t; env.dt = dt; env.blow = clamp(mag, 0, 1.3); env.ax = mag > 1e-3 ? ax / mag : -1; env.az = mag > 1e-3 ? az / mag : 0; }

      // The group has turned: planted feet stay where they are on the bed.
      const turn = wrap(group.rotation.y - act.ry); act.ry = group.rotation.y;
      if (turn !== 0 && Math.abs(turn) < .5) { const c = Math.cos(turn), sn = Math.sin(turn); for (let i = 0; i < 4; i++) { const L = LEGS[i]; let x = L.gx, z = L.gz; L.gx = x * c - z * sn; L.gz = x * sn + z * c; x = L.sx; z = L.sz; L.sx = x * c - z * sn; L.sz = x * sn + z * c; } }

      // Which legs need to step.
      let need = false;
      for (let i = 0; i < 4; i++) { const L = LEGS[i]; if (L.up) { need = true; continue; } L.err = Math.hypot(L.gx - v * dt - L.fx, L.gz - L.fz); if (L.err > TOL && out > .5) need = true; }
      const rate = Math.max(walkRate, need ? .7 : 0), swingRate = Math.max(rate / SWING, .7);
      act.phase += rate * dt;
      const lead = rate > 1e-4 ? Math.max(0, .5 * ground * (1 / rate - 1 / swingRate)) : 0;
      const c1 = Math.sin(TAU * act.phase), c2 = Math.sin(TAU * act.phase * 2), mv = sm.walk;
      env.gait = c1 * mv * .5;

      // The shell: its back stays on the bed, the mouth end is lifted as the crab stands; with each pull it lurches forward
      // and rocks; asleep it only breathes.
      const roll = c1 * .019 * mv, breath = Math.sin(t * .95) * (1 - up);
      {
        const rz = PITCH * up + c2 * .012 * mv + Math.sin(t * .31) * .002 + breath * .007, c = Math.cos(rz), sn = Math.sin(rz), qx = REAR[0], qy = REAR[1];
        act.surge += (c2 * 2.6 * mv - act.surge) * k(8);
        pose(body, c1 * .034 * mv + Math.sin(t * .27 + 1) * .003 * up, c1 * .022 * mv, rz, -(qx * (c - 1) - qy * sn) + act.surge, -(qx * sn + qy * (c - 1)) + RISE * up + Math.sin(t * .55) * .5 + breath * 2.4 + Math.abs(c2) * 1.6 * mv, 0);
      }
      inv.copy(body.m).invert();
      pose(thorax, Math.sin(t * .5) * .01, 0, -PITCH * up * .6, -WITHDRAW * (1 - out), -5 * (1 - out) + Math.abs(c2) * .8 * mv, 5 * (1 - out), lerp(.8, 1, out));
      invT.copy(thorax.m).invert();
      for (let i = 0; i < 4; i++) {
        const L = LEGS[i], p = fract(act.phase + L.ph); let lift = 0;
        if (!L.up) {
          L.gx -= v * dt;
          if ((p < L.was && (walkRate > .02 || L.err > TOL) && out > .5) || L.err > 75) { L.up = true; L.f = 0; L.sx = L.gx; L.sz = L.gz; }
        } else {
          L.sx -= v * dt; L.f = Math.min(1, L.f + dt * swingRate);
          const tx = L.fx + lead, tz = L.fz, e = ease(L.f), far = Math.hypot(tx - L.sx, tz - L.sz);
          L.gx = lerp(L.sx, tx, e); L.gz = lerp(L.sz, tz, e); lift = Math.sin(PI * L.f) * LIFT * (.45 + .55 * Math.min(1, far / 40));
          if (L.f >= 1) { L.up = false; if (onStep && far > 4 && out > .9) onStep(L.gx, L.gz); }
        }
        L.was = p;
        vc.set(L.gx, FLOOR + lift, L.gz).applyMatrix4(inv).applyMatrix4(invT);
        // Withdrawn, the legs are folded up before the mouth.
        const fx = lerp(L.rx + 14, vc.x + thorax.px, out), fy = lerp(L.ry - 24, vc.y + thorax.py, out), fz = lerp(L.rz + L.s * 3, vc.z + thorax.pz, out);
        reach(L, fx, fy, fz);
        aim(L.upper, L.rx, L.ry, L.rz, L.ur, L.ud); aim(L.lower, L.k[0], L.k[1], L.k[2], L.lr, L.ld);
      }
      // Standing up: water pours off the shell.
      if (up > .02 && up < .98 && w > was && onStep) {
        act.pourAt -= dt;
        if (act.pourAt <= 0) { act.pourAt = .14; const a = hash(Math.floor(t * 7.1), seed, 9) * TAU; onStep(AXIS[0] + Math.cos(a) * 88, AXIS[1] + Math.sin(a) * 88); }
      }

      // Claws: slow shifting and a snap now and then; standing still, the small claw comes in to the mouth and picks;
      // on a hail the big claw lifts and waves; withdrawn, both fold in and the big one shuts the door.
      const idle = act.state === 'stand';
      const gu = t / 8 + seedB, gn = Math.floor(gu), gf = fract(gu) / .42, gNow = idle && gf < 1 && hash(gn, seed, 5) > .3 ? Math.sin(PI * gf) : 0;
      sm.gest += (Math.min(1, gNow * 1.6) * (1 - hail) - sm.gest) * k(4);
      const su = t / 6.3 + seedA, sf = fract(su) * 6.3, snapNow = sf < .9 && hash(Math.floor(su), seed, 7) > .4 ? Math.sin(PI * sf / .9) * clawOut : 0, fold = 1 - clawOut;
      for (let i = 0; i < 2; i++) {
        const cl = claws[i], g = Math.min(1, (cl.big ? hail : hail * .2) + sm.stretch * .9), drift = Math.sin(t * .43 + i * 2.2) * clawOut, pick = cl.big ? 0 : sm.gest;
        pose(cl.arm, 0, cl.s * (drift * .05 - g * .3 + pick * .34 + fold * (cl.big ? .5 : 1.15)) + c1 * .03 * mv, drift * .03 + g * .55 + pick * .1 + Math.sin(t * .9 + i) * .015 * clawOut + fold * (cl.big ? .22 : -.25));
        pose(cl.hand, cl.s * g * -.25, cl.s * (Math.sin(t * .37 + i) * .07 * clawOut - g * .35 + g * Math.sin(t * 3.4) * .16 + pick * (.5 + Math.sin(t * 4.2) * .06) + fold * (cl.big ? 1.3 : 1.2)), g * .18 + pick * .12);
        pose(cl.blade, 0, cl.s * -((.06 + (cl.big ? snapNow * .42 : 0) + (.5 + .5 * Math.sin(t * .6 + i * 1.7)) * .12) * clawOut + g * (.3 + .2 * Math.sin(t * 5)) + pick * (.22 + .2 * Math.sin(t * 6.5))), 0);
      }
      // Eye stalks: each looks about on its own and folds down in a flick now and then; on a hail both turn to the caller;
      // they are the first thing out and the last thing in. Feelers sweep.
      const look = clamp(wrap(sm.face), -1.1, 1.1) * hail;
      for (let i = 0; i < 2; i++) {
        const u = t / (2.7 + i * 1.3) + i * .37 + seedB, n = Math.floor(u), f = fract(u), dip = f < .1 ? Math.sin(PI * f / .1) : 0, wantYaw = (hash(n, i, 5) - .5) * 1.5 * (1 - hail) + look * .8;
        const key = i ? 'e1' : 'e0'; sm[key] += (wantYaw - sm[key]) * k(7);
        pose(eyes[i], -look * .25 + (hash(n, i, 8) - .5) * .25 * (1 - hail), sm[key] * eyeOut, (-dip * 1.15 - Math.abs(look) * .1 + (hash(n, i, 11) - .5) * .15) * eyeOut - (1 - eyeOut) * 1.45, -8 * (1 - eyeOut), 0, 0, lerp(.6, 1, eyeOut));
        pose(feelers[i], 0, Math.sin(t * .7 + i * 2.1) * .28 + (i ? -1 : 1) * (1 - clawOut) * .9, Math.sin(t * 1.1 + i * 1.7) * .14 + c2 * .05 * mv - (1 - clawOut) * .5, 0, 0, 0, lerp(.25, 1, clawOut));
      }

      // The landing stage floats where the gangway reaches the water; the gangway swings on its hinge to meet it.
      {
        va.set(HINGE[0] - body.px, HINGE[1] - body.py, HINGE[2] - body.pz).applyMatrix4(body.m);
        const hx = va.x, hy = va.y, hz = va.z, sy = S0[1] + Math.sin(t * .8) * .35, run = Math.sqrt(Math.max(64, GLEN * GLEN - (hy - sy) * (hy - sy)));
        pose(stage, Math.sin(t * .7) * .012, 0, Math.sin(t * .6 + 1) * .01, hx - S0[0], sy - S0[1], hz + run - S0[2]);
        vc.set(hx, sy, hz + run).applyMatrix4(inv); gangDir.set(vc.x + body.px - HINGE[0], vc.y + body.py - HINGE[1], vc.z + body.pz - HINGE[2]).normalize();
        aim(gang, HINGE[0], HINGE[1], HINGE[2], gangRest, gangDir);
        pose(hook, Math.sin(t * 1.1) * .06 + c1 * .03 * mv, 0, Math.sin(t * .8 + 1) * .05);
      }

      smokeClock += dt * .15 * lerp(.5, 1, w);
      for (let i = 0; i < NSM; i++) {
        const a = fract(smokeClock + i / NSM), size = 4.2 * lerp(.55, 1, w) * (.45 + a * 1.9) * Math.sqrt(Math.sin(PI * Math.min(1, a * 1.06)));
        pose(smoke[i], a * 2 + i, a * 3 + i * 2, 0, CHIMNEY[0] + env.ax * a * a * 36 * env.blow + Math.sin(i * 2.3 + t) * 1.1, CHIMNEY[1] + a * 36, CHIMNEY[2] + env.az * a * a * 36 * env.blow + Math.cos(i * 1.7 + t * .8) * 1.1, Math.max(0, size));
      }
      settle();
      for (let i = 0; i < group.children.length; i++) { const m = group.children[i]; m.matrix.copy(body.m); m.matrixWorldNeedsUpdate = true; }
      D.pump(); G.pump(); blowCloth();
      if (glowMat.color) glowMat.color.setScalar(lerp(.84, 1.28, sm.night) * lerp(.5, 1, w));
      return roll;
    }
    function dispose() { for (const m of made) if (m && m.dispose) m.dispose(); made.length = 0; if (group.parent) group.parent.remove(group); }
    update(0, {});
    first = true;
    const look = { variant, form: F.name, town: ST.name, pattern: PAT, growth: GROW, bigClaw: BIG > 0 ? '+z' : '-z', terraces: streets.length };
    return { group, length, dock: DOCK.slice(), update, dispose, info: () => ({ state: act.state, awake: act.w, yaw: 0, meshes: 4, triangles, length, rigid: S.triangles(), jointed: D.triangles(), glow: G.triangles(), cloth: clothTris, parts: parts.length, ...look }) };
  }

  globalThis.HushTrader = { build, variants: VARIANTS };
})();
