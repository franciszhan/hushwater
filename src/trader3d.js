// Hushwater: the travelling shop. An old sea-wading elephant, mossed and barnacled to the knees, with a lantern-hung
// trading post strapped to its back: a round two-storey shop, a tea stall, cargo, a rope ladder down to a landing stage.
// HushTrader.build(T, seed, opts) -> { group, length, dock: [x, y, z], update(dt, s), dispose(), info() }
//   Model space: Y up, y = 0 is the waterline, the head toward +X, the landing stage (dock) on the +Z flank. About 300 long
//   from tusk tip to tail, the back about 143 above the water, feet on a floor at y = -40. The caller scales the group.
//   opts.material(kind, material): called once for each material made here ('body', 'cloth', 'glow'); what it returns is used.
//   update(dt, s), every field optional: s.time; s.speed (world units a second: the step cycle runs on distance walked, read
//   through group.scale, so planted feet do not slide); s.step(lx, lz) is called when a foot comes down (model units);
//   s.night 0..1; s.hail 0..1 (head turns toward s.faceYaw, ears spread, trunk lifts, the shopkeeper waves);
//   s.faceYaw is a rotation.y in the model's own frame: toward (cos faceYaw, 0, -sin faceYaw); s.wind [x, z] in world axes.
//   It returns the roll (radians, about the model's X axis) the caller should give the whole group for the sway of the walk.
// Four meshes: everything rigid on the body (one matrix), everything jointed (legs, head, ears, trunk, tail, lanterns, the
// keeper, smoke, spray: one buffer, each vertex tied to a part whose matrix is set each frame), the cloth, and what glows.
(() => {
  'use strict';
  const TAU = Math.PI * 2, PI = Math.PI, RAD = PI / 180;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const ease = t => t * t * (3 - 2 * t);
  const step = (a, b, v) => ease(clamp((v - a) / (b - a), 0, 1));
  const fract = v => v - Math.floor(v);
  const wrap = a => { a = (a + PI) % TAU; if (a < 0) a += TAU; return a - PI; };
  const spow = (v, e) => Math.sign(v) * Math.pow(Math.abs(v), e);
  const rng = seed => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const hash = (x, y, z) => fract(Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453);
  const noise = (x, y, z) => {
    const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z), fx = ease(x - ix), fy = ease(y - iy), fz = ease(z - iz);
    const a = lerp(lerp(hash(ix, iy, iz), hash(ix + 1, iy, iz), fx), lerp(hash(ix, iy + 1, iz), hash(ix + 1, iy + 1, iz), fx), fy);
    const b = lerp(lerp(hash(ix, iy, iz + 1), hash(ix + 1, iy, iz + 1), fx), lerp(hash(ix, iy + 1, iz + 1), hash(ix + 1, iy + 1, iz + 1), fx), fy);
    return lerp(a, b, fz);
  };
  const sag = (a, e, drop, n = 6) => { const pts = []; for (let i = 0; i <= n; i++) { const t = i / n; pts.push([lerp(a[0], e[0], t), lerp(a[1], e[1], t) - Math.sin(t * PI) * drop, lerp(a[2], e[2], t)]); } return pts; };
  const along = (pts, t) => { const f = clamp(t, 0, 1) * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(f)), k = f - i; return [lerp(pts[i][0], pts[i + 1][0], k), lerp(pts[i][1], pts[i + 1][1], k), lerp(pts[i][2], pts[i + 1][2], k)]; };
  const spline = (pts, n) => {
    const out = [], m = pts.length - 1;
    for (let i = 0; i <= n; i++) {
      const u = i / n * m, k = Math.min(m - 1, Math.floor(u)), f = u - k, p0 = pts[Math.max(0, k - 1)], p1 = pts[k], p2 = pts[k + 1], p3 = pts[Math.min(m, k + 2)];
      out.push([0, 1, 2].map(c => .5 * (2 * p1[c] + (-p0[c] + p2[c]) * f + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * f * f + (-p0[c] + 3 * p1[c] - 3 * p2[c] + p3[c]) * f * f * f)));
    }
    return out;
  };

  const C = {
    hide: '#9a93a8', hideWarm: '#a39a98', hideDark: '#716a86', hideDeep: '#6a6382', dust: '#c4b8a6', wet: '#3a374e', sea: '#2c4c5e', pink: '#b98f93',
    moss: '#5c8a44', mossLt: '#8ab45a', barnacle: '#ded7c3', nail: '#d9cfb8', ivory: '#f3e9cf', ivoryDk: '#d2bf97', brass: '#dba63a', brassDk: '#a9792a',
    red: '#c8452f', redDk: '#93301f', teal: '#2f8f8a', tealDk: '#1f6868', ochre: '#e2b23c', cream: '#f1e2bd', indigo: '#2b3566',
    wood: '#8a5f3c', woodDk: '#5b3a25', woodLt: '#b9793f', straw: '#dcc88c', strawDk: '#b99a58', rope: '#cdb078', ropeDk: '#9c7c4c',
    plaster: '#f0e2be', plasterDk: '#cdb68c', stone: '#9a8f86', iron: '#34363d', tar: '#2b2422', lamp: '#ffc864', ember: '#ff8a2e', window: '#ffd98a',
    skin: '#d9a47e', smoke: '#ece6da', spray: '#dbf3f6', leaf: '#4f8a4a', leafLt: '#7fb050', fishA: '#c9d3d6', fishB: '#e08a4a', eye: '#d89a34',
  };

  function build(T, seed, opts) {
    opts = opts || {}; seed = Math.abs(Math.round(+seed || 0));
    const rnd = rng(seed * 7919 + 31), jit = rng(seed * 104729 + 7);
    const group = new T.Group(); group.name = 'HushTrader';
    const made = [];
    const hexes = new Map(), c0 = new T.Color();
    const rgb = c => { if (typeof c !== 'string') return c; let v = hexes.get(c); if (!v) { c0.set(c); v = [c0.r, c0.g, c0.b]; hexes.set(c, v); } return v; };
    const mix = (a, b, t) => { a = rgb(a); b = rgb(b); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; };
    const shade = (a, k) => { a = rgb(a); return [a[0] * k, a[1] * k, a[2] * k]; };
    const q = new T.Quaternion(), eu = new T.Euler(), va = new T.Vector3(), vb = new T.Vector3(), vc = new T.Vector3(), UP = new T.Vector3(0, 1, 0), inv = new T.Matrix4();

    // ---- parts: a part is a pivot given in model space at rest; rest rotation is none, so a vertex is stored as (p - pivot) ----
    const parts = [];
    const part = (parent, px = 0, py = 0, pz = 0) => {
      const p = { id: parts.length, parent: parent || null, px, py, pz, ox: px - (parent ? parent.px : 0), oy: py - (parent ? parent.py : 0), oz: pz - (parent ? parent.pz : 0), m: new T.Matrix4(), w: new T.Matrix4() };
      p.m.makeTranslation(p.ox, p.oy, p.oz); parts.push(p); return p;
    };
    const pose = (p, rx, ry, rz, dx, dy, dz, s) => { if (s === undefined) s = 1; q.setFromEuler(eu.set(rx, ry, rz, 'YXZ')); p.m.compose(va.set(p.ox + (dx || 0), p.oy + (dy || 0), p.oz + (dz || 0)), q, vb.set(s, s, s)); };
    // w is the part's matrix in the body's frame: the body itself is identity there, and all four meshes carry the body's matrix.
    const settle = () => { for (let i = 2; i < parts.length; i++) { const p = parts[i]; if (p.parent === root) p.w.multiplyMatrices(inv, p.m); else p.w.multiplyMatrices(p.parent.w, p.m); } };
    const root = part(null), body = part(root, 0, 86, 0);

    // ---- a bag gathers cut pieces into one mesh; every face a touch lighter or darker than the next ----
    function bag() {
      const pos = [], col = [], pid = [], t9 = [0, 0, 0, 0, 0, 0, 0, 0, 0];
      const b = {
        part: body, jitter: .07, base: null,
        vert(x, y, z, c, k, p) { pos.push(x - p.px, y - p.py, z - p.pz); col.push(c[0] * k, c[1] * k, c[2] * k); pid.push(p.id); },
        tri(a, e, c, color, pa, pe, pc) {
          const cc = rgb(color), k = 1 + (jit() - .5) * 2 * b.jitter; pa = pa || b.part;
          b.vert(a[0], a[1], a[2], cc, k, pa); b.vert(e[0], e[1], e[2], cc, k, pe || pa); b.vert(c[0], c[1], c[2], cc, k, pc || pa); return b;
        },
        quad(a, e, c, d, color, pa, pe, pc, pd) { pa = pa || b.part; pe = pe || pa; pc = pc || pa; pd = pd || pa; return b.tri(a, e, c, color, pa, pe, pc).tri(a, c, d, color, pa, pc, pd); },
        // Rings of points joined into a skin. A colour rule is asked per quad: (ring, segment, centre x, y, z). A ring may ride its own part.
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
        fan(ring, color, centre, p) { for (let j = 0; j < ring.length; j++) b.tri(centre, ring[j], ring[(j + 1) % ring.length], color, p); return b; },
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
        cone(r, h, n, color, x, y, z, rx, ry, rz) { return b.geo(new T.ConeGeometry(r, h, n, 1), color, x, y, z, rx, ry, rz); },
        orb(r, color, x, y, z, sx = 1, sy = sx, sz = sx, detail = 0) { return b.geo(new T.IcosahedronGeometry(1, detail), color, x, y, z, 0, 0, 0, r * sx, r * sy, r * sz); },
        ring(r, tube, n, color, x, y, z, rx, ry, rz) { return b.geo(new T.TorusGeometry(r, tube, 4, n), color, x, y, z, rx, ry, rz); },
        // A tapered spar from a (radius r) to e (radius r2).
        rod(a, e, r, color, n = 5, r2 = r, open = false) {
          vb.set(e[0] - a[0], e[1] - a[1], e[2] - a[2]); const len = vb.length(); if (len < 1e-4) return b;
          const M = new T.Matrix4().compose(new T.Vector3((a[0] + e[0]) / 2, (a[1] + e[1]) / 2, (a[2] + e[2]) / 2), new T.Quaternion().setFromUnitVectors(UP, vb.divideScalar(len)), new T.Vector3(1, 1, 1));
          return b.put(new T.CylinderGeometry(r2, r, len, n, 1, open), color, M);
        },
        line(points, r, color, n = 4) { for (let i = 0; i + 1 < points.length; i++) b.rod(points[i], points[i + 1], r, typeof color === 'function' ? color(i) : color, n, r, true); return b; },
        within(x, y, z, rx, ry, rz, s, fn) {
          const keep = b.base, M = new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz, 'YXZ')), new T.Vector3(s, s, s));
          b.base = keep ? new T.Matrix4().multiplyMatrices(keep, M) : M; fn(); b.base = keep; return b;
        },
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

    // ---- a loft: stations along a path, each a squarish oval that may lean (th, degrees) and be fuller above than below ----
    function loft(st, o) {
      o = o || {}; const n = st.length, e = o.e || .85;
      const cr = (k, u) => { const i = clamp(Math.floor(u), 0, n - 2), f = u - i, p0 = st[Math.max(0, i - 1)][k], p1 = st[i][k], p2 = st[i + 1][k], p3 = st[Math.min(n - 1, i + 2)][k]; return .5 * (2 * p1 + (-p0 + p2) * f + (2 * p0 - 5 * p1 + 4 * p2 - p3) * f * f + (-p0 + 3 * p1 - 3 * p2 + p3) * f * f * f); };
      const at = (u, a, off) => {
        const x = cr('x', u), y = cr('y', u), th = cr('th', u) * RAD, w = cr('w', u), ca = Math.cos(a), sa = Math.sin(a), h = sa > 0 ? cr('up', u) : cr('dn', u), m = o.mod ? o.mod(u, a) : 1;
        let zc = w * spow(ca, e) * m, vv = h * spow(sa, e) * m;
        if (off) { const nz = zc / (w * w), nv = vv / (h * h), l = Math.hypot(nz, nv) || 1; zc += off * nz / l; vv += off * nv / l; }
        return [x - vv * Math.sin(th), y + vv * Math.cos(th), zc];
      };
      const ring = (u, sides, off) => { const r = []; for (let j = 0; j < sides; j++) r.push(at(u, (j + .5) / sides * TAU, off)); return r; };
      return { n, at, ring, x: u => cr('x', u), y: u => cr('y', u) };
    }
    // A ring of n points round P, square to the tangent t. `front` is the side away from cross(t, ref).
    const ringOf = (P, t, ref, n, r, shape) => {
      vb.set(t[0], t[1], t[2]).normalize(); va.set(ref[0], ref[1], ref[2]); vc.crossVectors(vb, va).normalize(); va.crossVectors(vc, vb);
      const out = [];
      for (let j = 0; j < n; j++) { const a = (j + .5) / n * TAU; let f = Math.cos(a) * r, g = Math.sin(a) * r; if (shape) { f *= shape(a, 0); g *= shape(a, 1); } out.push([P[0] - vc.x * f + va.x * g, P[1] - vc.y * f + va.y * g, P[2] - vc.z * f + va.z * g]); }
      return out;
    };
    const tube = (B, path, rad, n, color, o) => {
      o = o || {};
      const rings = path.map((p, i) => { const a = path[Math.max(0, i - 1)], e = path[Math.min(path.length - 1, i + 1)]; return ringOf(p, [e[0] - a[0], e[1] - a[1], e[2] - a[2]], o.ref || [0, 0, 1], n, rad(i), o.shape); });
      B.skin(rings, color, { parts: o.parts }); return rings;
    };

    // ---- the paintbox of this animal and this shop ----
    const K3 = [[C.red, C.teal, C.ochre], [C.teal, C.red, C.ochre], [C.red, C.indigo, C.ochre]][seed % 3], K = { a: K3[0], b: K3[1], c: K3[2] };
    const HIDE = mix(C.hide, C.hideWarm, rnd() * .6), HIDE_D = mix(C.hideDark, C.hideWarm, .1), mossy = .38 + rnd() * .14;
    const hideAt = (x, y, z, band, leg) => {
      const n = noise(x * .045, y * .045, z * .045), n2 = noise(x * .12 + 9, y * .12, z * .12 + 3);
      let c = mix(C.hideDeep, HIDE, step(-6, 96, y));
      c = mix(c, HIDE_D, clamp((n - .42) * 1.5, 0, .55));
      c = mix(c, C.dust, step(108, 148, y) * (.4 + .45 * n2));
      if (band) c = shade(c, .89);
      c = mix(c, C.wet, step(11, 1, y) * .85);
      if (y < 32) c = mix(c, y > 1 ? (n > .5 ? C.moss : C.mossLt) : mix(C.moss, C.wet, .55), step(26, 8, y) * step(mossy, mossy + .2, n2 + (leg ? .1 : 0)) * .85);
      if (y < 0) c = mix(c, C.sea, step(0, -34, y) * .6);
      return c;
    };

    // ================= THE ELEPHANT =================
    // Torso: rump to neck.
    const torso = loft([
      { x: -96, y: 95, th: 0, w: 20, up: 18, dn: 22 }, { x: -88, y: 91, th: 0, w: 39, up: 37, dn: 42 }, { x: -69, y: 88, th: 0, w: 50, up: 49, dn: 53 },
      { x: -42, y: 86, th: 0, w: 54, up: 55, dn: 55 }, { x: -12, y: 85, th: 0, w: 56, up: 58, dn: 55 }, { x: 18, y: 85, th: 0, w: 55, up: 57, dn: 54 },
      { x: 46, y: 86, th: 0, w: 52, up: 54, dn: 54 }, { x: 68, y: 90, th: 0, w: 45, up: 47, dn: 46 }, { x: 84, y: 96, th: 0, w: 36, up: 38, dn: 38 }, { x: 97, y: 101, th: 0, w: 28, up: 30, dn: 31 },
    ], { e: .84, mod: (u, a) => 1 + .03 * Math.exp(-Math.pow((a - PI / 2) / .2, 2)) });
    {
      const rings = [], N = 26;
      for (let i = 0; i <= N; i++) rings.push(torso.ring(i / N * (torso.n - 1), 20, i % 2 ? .9 : -.6));
      S.skin(rings, (i, j, x, y, z) => x > -55 && x < 47 && y > 70 ? null : hideAt(x, y, z, i % 2 === 0));
      S.fan(rings[0], hideAt(-99, 96, 0, false), [-101, 97, 0]);
    }
    const uAtX = x => { let lo = 0, hi = torso.n - 1; for (let i = 0; i < 26; i++) { const mid = (lo + hi) / 2; if (torso.x(mid) < x) lo = mid; else hi = mid; } return (lo + hi) / 2; };
    // Moss mounds and sprouts where nothing rubs: rump, withers.
    for (const [u, a, r] of [[.7, 1.25, 8], [1.1, 1.95, 6.5], [.5, 1.7, 5.5], [1.5, .75, 6], [8.1, 1.2, 6.5], [8.5, 1.9, 5.5], [7.7, .6, 5], [1.6, 2.5, 5.5]]) {
      const p = torso.at(u, a, 0); S.orb(r, (x, y) => y > 0 ? C.mossLt : C.moss, p[0], p[1], p[2], 1, .5, 1);
      if (r > 6) for (let k = 0; k < 3; k++) S.cone(.9, 5 + k * 1.5, 3, C.mossLt, p[0] + (k - 1) * 2.2, p[1] + 4 + k, p[2] + (k % 2 ? 1.5 : -1.5), (k - 1) * .2, 0, (k - 1) * .18);
    }

    // Legs: thigh and shank lofted as one skin, the knee where the two parts meet. Lateral-sequence order: hind, fore, hind, fore.
    const LEG = [{ x: -60, z: 34, ph: 0 }, { x: 56, z: 34, ph: .75 }, { x: -60, z: -34, ph: .5 }, { x: 56, z: -34, ph: .25 }];
    const HIP = 54, KNEE = 6, FLOOR = -40, L1 = HIP - KNEE, L2 = KNEE - FLOOR, STRIDE = 84, DUTY = .76, SWEEP = STRIDE * DUTY, LIFT = 17;
    const legRings = [[53, 22.6, 1.2], [41, 19.8, 1.13], [31, 17.2, 1.07], [22, 15.6, 1.02], [14, 16.3, 1], [6, 15.8, 1], [-4, 14.2, 1], [-16, 13.4, 1], [-27, 13.8, 1], [-35, 16, 1.05], [-40, 17.6, 1.08]];
    const legR = y => { for (let i = 0; i + 1 < legRings.length; i++) if (y <= legRings[i][0] && y >= legRings[i + 1][0]) return lerp(legRings[i][1], legRings[i + 1][1], (legRings[i][0] - y) / (legRings[i][0] - legRings[i + 1][0])); return 16; };
    for (const L of LEG) {
      L.upper = part(body, L.x, HIP, L.z); L.lower = part(L.upper, L.x, KNEE, L.z);
      const rings = [], ps = [];
      legRings.forEach(([y, r, long], i) => { const ring = []; for (let j = 0; j < 10; j++) { const a = j / 10 * TAU + (i % 2 ? .16 : 0); ring.push([L.x + Math.cos(a) * r * long, y, L.z + Math.sin(a) * r]); } rings.push(ring); ps.push(y > KNEE ? L.upper : L.lower); });
      D.skin(rings, (i, j, x, y, z) => hideAt(x, y, z, i === 2 || i === 4 || i === 7, true), { parts: ps });
      on(L.upper, () => {
        D.ring(legR(29) + .9, 1.2, 10, C.brass, L.x, 29, L.z, PI / 2);
        for (let k = 0; k < 2; k++) { const a = rnd() * TAU, y = 9 + rnd() * 13, r = legR(y) - .6; D.orb(2.2 + rnd() * 1.8, rnd() > .5 ? C.moss : C.mossLt, L.x + Math.cos(a) * r, y, L.z + Math.sin(a) * r, 1, .7, 1); }
      });
      for (let k = 0; k < 6; k++) {
        const a = rnd() * TAU, y = -7 + rnd() * 22, up = y > KNEE, r = legR(y) - .4, ca = Math.cos(a), sa = Math.sin(a), s = 1.5 + rnd() * 1.4;
        on(up ? L.upper : L.lower, () => D.rod([L.x + ca * r, y, L.z + sa * r], [L.x + ca * (r + s * 1.5), y + s * .3, L.z + sa * (r + s * 1.5)], s, k % 3 ? C.barnacle : shade(C.barnacle, .8), 5, s * .45, true));
      }
    }

    // Head: a leaning loft from the back of the skull down the face to the root of the trunk; twin domes, hollow temples.
    const head = part(body, 92, 104, 0);
    const skull = loft([
      { x: 90, y: 102, th: 8, w: 28, up: 30, dn: 32 }, { x: 100, y: 106, th: 4, w: 35.5, up: 44, dn: 41 }, { x: 112, y: 109, th: -2, w: 39.5, up: 50, dn: 45 },
      { x: 123, y: 110, th: -12, w: 37.5, up: 48, dn: 43 }, { x: 132, y: 106, th: -24, w: 32, up: 39, dn: 35 }, { x: 139, y: 100, th: -36, w: 25.5, up: 29, dn: 25 },
      { x: 145, y: 94, th: -46, w: 20.5, up: 21.5, dn: 18.5 }, { x: 149, y: 89.5, th: -54, w: 17.5, up: 17.5, dn: 15.5 },
    ], { e: .88, mod: (u, a) => {
      const d = Math.abs(a - PI / 2), k = Math.exp(-Math.pow((u - 2.5) / 1.3, 2));
      return 1 + k * (.11 * Math.exp(-Math.pow((d - .56) / .3, 2)) - .055 * Math.exp(-Math.pow(d / .2, 2))) - .06 * Math.exp(-Math.pow((u - 3.7) / .9, 2)) * Math.exp(-Math.pow((d - 1.15) / .28, 2));
    } });
    const eyeAt = s => { const p = skull.at(3.9, .2, .2); return [p[0], p[1], p[2] * s]; };
    on(head, () => {
      const rings = []; for (let i = 0; i <= 14; i++) rings.push(skull.ring(i * .5, 18, i % 2 ? .5 : -.4));
      D.skin(rings, (i, j, x, y, z) => {
        let c = hideAt(x, y, z, i % 2 === 0);
        const e = eyeAt(z > 0 ? 1 : -1), de = Math.hypot(x - e[0], y - e[1], z - e[2]);
        if (de < 9) c = mix(c, C.hideDeep, (1 - de / 9) * .8);
        if (i > 8 && noise(x * .2, y * .2, z * .2) > .56) c = mix(c, C.pink, .45);
        return c;
      });
      for (const s of [1, -1]) {
        const e = eyeAt(s);
        D.orb(3.3, C.eye, e[0], e[1], e[2] - .9 * s, 1, 1, .7); D.orb(2.3, C.tar, e[0] + .3, e[1], e[2] + .5 * s, 1, 1, .7);
        D.orb(1, HIDE_D, e[0] - .2, e[1] - 3.1, e[2] - .6 * s, 4.6, 1.8, 2.6);                                  // the bag under the eye
        D.orb(1, mix(HIDE, C.dust, .25), e[0] + 1, e[1] + 6.4, e[2] - 2.6 * s, 8.5, 3.2, 4.6);                 // brow ridge
        D.orb(1, HIDE, 142, 85, 15.5 * s, 10.5, 9.5, 8.5);                                                      // tusk socket
      }
      D.cone(7.4, 15, 6, mix(C.hideDeep, C.pink, .35), 130, 75.5, 0, 0, 0, -2.79);                             // the pointed lower lip
    });
    const lids = [1, -1].map(s => { const e = eyeAt(s), p = part(head, e[0], e[1], e[2]); on(p, () => D.orb(1, HIDE_D, e[0] - .2, e[1] + 3, e[2] - .2 * s, 4.6, 2.3, 3)); return p; });
    for (const s of [1, -1]) { const e = eyeAt(s); on(head, () => G.orb(.75, '#fff6d8', e[0] + 1.1, e[1] + .9, e[2] + 2.1 * s)); }

    // The forehead cloth: a pointed quilt lying on the brow, a brass boss, a tassel at the point.
    on(head, () => {
      const NUc = 6, NVc = 4, pt = (i, j) => { const f = i / NUc, u = lerp(2.2, 5.6, f), w = lerp(.62, .05, Math.pow(f, 1.25)); return skull.at(u, PI / 2 + lerp(-w, w, j / NVc), 1.5); };
      for (let i = 0; i < NUc; i++) for (let j = 0; j < NVc; j++) D.quad(pt(i, j), pt(i + 1, j), pt(i + 1, j + 1), pt(i, j + 1), i === 0 ? C.indigo : j === 0 || j === NVc - 1 ? K.c : i % 2 ? K.a : K.b);
      const boss = skull.at(3.1, PI / 2, 2.4), tip = skull.at(5.6, PI / 2, 2);
      D.orb(3.4, C.brass, boss[0], boss[1], boss[2], 1, .6, 1, 0); D.orb(1.5, K.a, boss[0] + .6, boss[1] + 1.8, boss[2]);
      D.orb(1.7, C.brass, tip[0] + .6, tip[1] - .6, 0); D.cone(1.8, 6, 5, K.a, tip[0] + 2.2, tip[1] - 4, 0, 0, 0, PI - .5);
    });

    // Tusks: long, sweeping out and up, ringed with brass, a lantern on a chain at each tip.
    const tuskLamps = [], tuskTips = [];
    for (const s of [1, -1]) {
      const path = spline([[138, 85, 14 * s], [152, 71, 21 * s], [167, 61, 29 * s], [183, 57, 35 * s], [197, 60, 37 * s], [208, 68, 35 * s], [215, 80, 31.5 * s]], 12);
      const rad = i => lerp(6.6, 1.6, Math.pow(i / 12, 1.25));
      on(head, () => {
        const rings = tube(D, path, rad, 7, (i, j) => i === 0 ? C.ivoryDk : mix(C.ivory, C.ivoryDk, (j === 4 || j === 5 ? .55 : 0) + (i % 4 === 3 ? .18 : 0)), { ref: [0, 1, 0] });
        D.fan(rings[12], C.brass, path[12]);
        for (const i of [2, 5, 8, 11]) { const p = path[i], a = path[i - 1], e = path[i + 1], l = Math.hypot(e[0] - a[0], e[1] - a[1], e[2] - a[2]), t = [(e[0] - a[0]) / l, (e[1] - a[1]) / l, (e[2] - a[2]) / l], w = i === 11 ? 1.3 : 1.9; D.rod([p[0] - t[0] * w, p[1] - t[1] * w, p[2] - t[2] * w], [p[0] + t[0] * w, p[1] + t[1] * w, p[2] + t[2] * w], rad(i) + 1.2, i % 2 ? C.brass : C.brassDk, 7, rad(i) + 1, true); }
      });
      const tip = path[12], lamp = part(head, tip[0], tip[1] - .5, tip[2]); tuskTips.push(tip);
      on(lamp, () => {
        D.rod([tip[0], tip[1] - .5, tip[2]], [tip[0], tip[1] - 7, tip[2]], .35, C.brassDk, 4, .35, true);
        D.cone(3.6, 2.6, 6, K.a, tip[0], tip[1] - 7.6, tip[2]);
        G.orb(3.1, (x, y) => Math.abs(y) < .3 ? mix(C.lamp, '#ffffff', .4) : C.lamp, tip[0], tip[1] - 12.2, tip[2], 1, 1.25, 1);
        D.cyl(2, 1.3, 1.2, 6, C.tar, tip[0], tip[1] - 16.4, tip[2]); D.cone(.9, 3.4, 4, K.c, tip[0], tip[1] - 18.6, tip[2], PI);
      });
      tuskLamps.push(lamp);
    }

    // Ears: two sheets a finger apart, hinged down the side of the skull; the outer half is its own part so the ear curls as it fans.
    const EAR = [[0, 26], [12, 36], [31, 41], [52, 38], [66, 26], [72, 7], [67, -17], [56, -38], [40, -54], [24, -60], [10, -48], [0, -27]];
    const ears = [];
    for (const s of [1, -1]) {
      const H = [104, 119, 30 * s], ph = 46 * RAD, o = [-Math.cos(ph), 0, s * Math.sin(ph)], h = [.05, .97, -.25 * s], ni = [-Math.sin(ph), 0, -s * Math.cos(ph)];
      const e1 = part(head, H[0], H[1], H[2]), e2 = part(e1, H[0] + o[0] * 34, H[1], H[2] + o[2] * 34);
      const at = (u, v, side) => { const cup = 7 * Math.sin(PI * clamp(u / 72, 0, 1)) * (1 - Math.pow(v / 62, 2)), k = -cup + side * lerp(1.9, .25, clamp(u / 70, 0, 1)); return [H[0] + o[0] * u + h[0] * v + ni[0] * k, H[1] + h[1] * v, H[2] + o[2] * u + h[2] * v + ni[2] * k]; };
      for (const side of [1, -1]) {
        const A = [], Q = [], R = [];
        EAR.forEach(([u, v], i) => { const nick = i > 2 && i < 11 ? 1 - (i % 3 === 1 ? .07 : 0) : 1, av = clamp(v * .6, -27, 26); A.push(at(0, av, side)); Q.push(at(u * .5, lerp(av, v, .5), side)); R.push(at(u * nick, v * nick, side)); });
        D.skin([A, Q, R], (i, j, x, y, z) => { let c = hideAt(x, Math.max(y, 60), z, false); if (i === 1 && noise(x * .16, y * .16, z * .16) > (j > 4 ? .46 : .66)) c = mix(c, C.pink, .34); return shade(c, (side > 0 ? .88 : 1) * (j % 2 ? .93 : 1.03)); }, { closed: false, parts: [e1, e1, e2] });
      }
      ears.push({ e1, e2, s });
    }

    // Trunk: fifteen joints hanging from the face, two rings a joint so the hide creases; fat at the root, a finger at the tip.
    const DEG = a => Float32Array.from(a, d => d * RAD);
    const REST = DEG([-48, -56, -63, -69, -74, -78, -80, -80, -76, -68, -54, -36, -14, 10, 32]), NT = REST.length, SEG = 7.8;
    const GREET = DEG([-36, -14, 6, 24, 40, 54, 65, 74, 82, 90, 100, 114, 132, 152, 172]);
    const DIP = DEG([-60, -70, -78, -84, -88, -90, -91, -92, -92, -92, -92, -91, -90, -90, -90]);
    const BLOW = DEG([-30, -6, 14, 30, 42, 50, 55, 58, 59, 58, 55, 51, 47, 43, 40]);
    const tp = [[149, 89.5, 0]]; for (let k = 0; k < NT; k++) tp.push([tp[k][0] + Math.cos(REST[k]) * SEG, tp[k][1] + Math.sin(REST[k]) * SEG, 0]);
    const trunk = []; for (let k = 0; k < NT; k++) trunk.push(part(k ? trunk[k - 1] : head, tp[k][0], tp[k][1], 0));
    const tipRest = [tp[NT][0], tp[NT][1], 0], tipDir = [Math.cos(REST[NT - 1]), Math.sin(REST[NT - 1]), 0];
    {
      const rings = [], ps = [], flat = (a, axis) => axis ? 1.07 : Math.cos(a) > 0 ? 1 : .7, rT = k => lerp(17.6, 6.4, Math.pow(k / NT, .82));
      for (let k = 0; k <= NT; k++) {
        const a0 = REST[Math.max(0, k - 1)], a1 = REST[Math.min(NT - 1, k)];
        rings.push(ringOf(tp[k], [Math.cos(a0) + Math.cos(a1), Math.sin(a0) + Math.sin(a1), 0], [0, 0, 1], 10, rT(k), flat)); ps.push(trunk[Math.min(NT - 1, k)]);
        if (k < NT) { rings.push(ringOf([(tp[k][0] + tp[k + 1][0]) / 2, (tp[k][1] + tp[k + 1][1]) / 2, 0], [Math.cos(a1), Math.sin(a1), 0], [0, 0, 1], 10, rT(k + .5) * .9, flat)); ps.push(trunk[k]); }
      }
      // Segments 3..6 of the ring are the underside (toward the body): paler, pinker.
      D.skin(rings, (i, j, x, y, z) => { let c = hideAt(x, Math.max(y, 24), z, i % 2 === 1); if (j >= 3 && j <= 6) c = mix(c, C.pink, .34); if (i > 21) c = mix(c, C.pink, (i - 21) / 9 * .5); if (y < 14) c = mix(c, C.wet, step(16, 2, y) * .7); return c; }, { parts: ps });
      const last = rings[rings.length - 1], tipP = trunk[NT - 1];
      D.fan(last, mix(C.pink, C.tar, .55), [tipRest[0] - tipDir[0] * 1.5, tipRest[1] - tipDir[1] * 1.5, 0], tipP);
      on(tipP, () => D.cone(2.6, 6, 5, mix(HIDE, C.pink, .5), tipRest[0] + tipDir[0] * 1.8 - tipDir[1] * 4.2, tipRest[1] + tipDir[1] * 1.8 + tipDir[0] * 4.2, 0, 0, 0, REST[NT - 1] - PI / 2));
    }

    // Tail with a dark tuft.
    const tailPts = spline([[-98, 110, 0], [-104, 100, 0], [-106.5, 88, 0], [-106.5, 75, 0], [-105, 62, 0], [-103, 52, 0]], 10);
    const tail = []; for (let k = 0; k < 5; k++) { const p = tailPts[k * 2]; tail.push(part(k ? tail[k - 1] : body, p[0], p[1], 0)); }
    tube(D, tailPts, i => lerp(4.4, 1.5, i / 10), 6, (i, j, x, y, z) => hideAt(x, y, z, i % 2 === 0), { parts: tailPts.map((p, i) => tail[Math.min(4, i >> 1)]) });
    on(tail[4], () => { for (const [dx, dz, l] of [[0, 0, 13], [1.6, 1.4, 10], [-1.2, -1.6, 10.5], [1, -1.5, 9]]) D.cone(2.6, l, 4, C.tar, -102.6 + dx, 53 - l / 2, dz, PI + dz * .08, 0, dx * .08); });

    // ================= THE TRADING POST =================
    // Saddle blanket: laid over the back, hanging straight from the widest of the flank. Hem bands, then a field of diamonds.
    const BX0 = -60, BX1 = 52, NU = 24, DROP = 4, ARC = 10, RH = 5.6, HEM = [];
    {
      const cols = []; for (let i = 0; i <= NU; i++) cols.push(uAtX(lerp(BX0, BX1, i / NU)));
      const bpt = (i, r, s) => { if (r <= DROP) { const p = torso.at(cols[i], 0, 1.8); return [p[0], p[1] - (DROP - r) * RH, (p[2] + (DROP - r) * .3) * s]; } const p = torso.at(cols[i], (r - DROP) / ARC * PI / 2, 1.8); return [p[0], p[1], p[2] * s]; };
      const tone = (i, r, inner) => {
        if (i === 0 || i === NU - 1) return K.c;
        if (r === 0) return K.c; if (r <= 2) return ((i + 1) >> 1) % 2 ? K.b : C.cream; if (r === 3) return C.indigo;
        if (r <= 9) return inner ? (((i - 1) >> 1) % 2 ? K.c : C.cream) : (r <= 5 || r >= 8 ? K.a : mix(K.a, C.redDk, .45));
        if (r === 10) return C.cream; return r === 11 ? C.indigo : K.b;
      };
      for (const s of [1, -1]) {
        HEM.push({ s, pts: cols.map((u, i) => bpt(i, 0, s)) });
        for (let i = 0; i < NU; i++) for (let r = 0; r < DROP + ARC - 2; r++) {
          const a = bpt(i, r, s), e = bpt(i + 1, r, s), c = bpt(i + 1, r + 1, s), d = bpt(i, r + 1, s);
          if (r >= 4 && r <= 9 && i > 0 && i < NU - 1) {
            const li = (i + 1) % 2, lj = (r - 4) % 2;
            if ((li + lj) % 2 === 0) { S.tri(a, e, d, tone(i, r, li === 1)); S.tri(e, c, d, tone(i, r, li === 0)); }
            else { S.tri(a, e, c, tone(i, r, li === 0)); S.tri(a, c, d, tone(i, r, li === 1)); }
          } else S.quad(a, e, c, d, tone(i, r, false));
        }
      }
    }
    // Three girths of rope right round the belly, a knot of brass on each flank.
    for (const x of [-47, 2, 45]) {
      const u = uAtX(x), pts = []; for (let k = 0; k <= 20; k++) pts.push(torso.at(u, k / 20 * TAU + .1, 3.4));
      S.line(pts, 2.7, i => i % 2 ? C.rope : C.ropeDk, 3);
      for (const a of [.42, PI - .42]) { const p = torso.at(u, a, 4.6); S.orb(4, C.brass, p[0], p[1], p[2], 1, 1, .7); }
    }

    // The howdah: three woven terraces. The main deck rides on bolsters and beams braced to the girths; a lower deck over the
    // withers carries the tea stall, another over the rump carries the cargo. A low wicker wall runs round them all.
    const P = 150, PF = 142, PR = 141, DX0 = -50, DX1 = 46, DZ = 42, FX = 73, FZ = 25, RX = -75, RZ = 23;
    const deck = (x0, x1, z0, z1, y, nx, nz) => {
      for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
        const xa = lerp(x0, x1, i / nx), xb = lerp(x0, x1, (i + 1) / nx), za = lerp(z0, z1, j / nz), zb = lerp(z0, z1, (j + 1) / nz), edge = i === 0 || j === 0 || i === nx - 1 || j === nz - 1;
        S.quad([xa, y, za], [xb, y, za], [xb, y, zb], [xa, y, zb], edge ? C.wood : (i + j) % 2 ? C.straw : C.strawDk);
      }
      S.quad([x0, y - 2.4, z0], [x1, y - 2.4, z0], [x1, y - 2.4, z1], [x0, y - 2.4, z1], C.woodDk);
      const rim = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
      for (let k = 0; k < 4; k++) { const a = rim[k], e = rim[(k + 1) % 4]; S.quad([a[0], y, a[1]], [e[0], y, e[1]], [e[0], y - 2.4, e[1]], [a[0], y - 2.4, a[1]], C.wood); S.rod([a[0], y - .2, a[1]], [e[0], y - .2, e[1]], 1.5, C.rope, 4, 1.5, true); }
    };
    const wall = (a, e, y) => {
      const len = Math.hypot(e[0] - a[0], e[1] - a[1]), n = Math.max(1, Math.round(len / 13));
      for (let k = 0; k < n; k++) {
        const p = [lerp(a[0], e[0], k / n), lerp(a[1], e[1], k / n)], r = [lerp(a[0], e[0], (k + 1) / n), lerp(a[1], e[1], (k + 1) / n)];
        S.quad([p[0], y, p[1]], [r[0], y, r[1]], [r[0], y + 5.2, r[1]], [p[0], y + 5.2, p[1]], k % 2 ? C.straw : C.strawDk);
        S.rod([p[0], y, p[1]], [p[0], y + 7.6, p[1]], 1, C.woodDk, 3, 1, true);
      }
      S.rod([e[0], y, e[1]], [e[0], y + 7.6, e[1]], 1, C.woodDk, 3, 1, true);
      S.rod([a[0], y + 7.2, a[1]], [e[0], y + 7.2, e[1]], .8, C.wood, 3, .8, true);
    };
    {
      deck(DX0, DX1, -DZ, DZ, P, 12, 10);
      for (const z of [-21, 21]) { S.rod([DX0 + 3, 143.6, z], [DX1 - 3, 143.6, z], 5.4, K.b, 6); S.rod([DX0 + 1, 143.6, z], [DX0 + 5, 143.6, z], 5.9, K.c, 6); S.rod([DX1 - 5, 143.6, z], [DX1 - 1, 143.6, z], 5.9, K.c, 6); }
      for (const x of [-45, -2, 41]) {
        S.box(4, 3, DZ * 2 + 4, C.woodDk, x, P - 3.6, 0);
        for (const s of [1, -1]) { const f = torso.at(uAtX(x), s > 0 ? .5 : PI - .5, 3); S.rod([x, P - 4, s * (DZ - 1)], f, 1.7, C.wood, 5, 1.4, true); }
      }
      // Open where the ladder comes up and where the steps go down to the other two decks.
      wall([DX0, -DZ], [DX1, -DZ], P); wall([DX1, -DZ], [DX1, 7], P); wall([DX1, 21], [DX1, DZ], P); wall([DX1, DZ], [20, DZ], P); wall([0, DZ], [DX0, DZ], P); wall([DX0, DZ], [DX0, 7], P); wall([DX0, -7], [DX0, -DZ], P);
      deck(DX1, FX, -FZ, FZ, PF, 4, 6);
      wall([DX1, -FZ], [FX, -FZ], PF); wall([FX, -FZ], [FX, FZ], PF); wall([FX, FZ], [DX1, FZ], PF);
      S.box(4.4, 5.3, 13, C.wood, DX1 + 2.2, PF + 2.65, 14); S.box(4.4, 2.7, 13, C.woodLt, DX1 + 6.6, PF + 1.35, 14);
      deck(RX, DX0, -RZ, RZ, PR, 4, 6);
      wall([DX0, -RZ], [RX, -RZ], PR); wall([RX, -RZ], [RX, RZ], PR); wall([RX, RZ], [DX0, RZ], PR);
      S.box(4.4, 6, 13, C.wood, DX0 - 2.2, PR + 3, 0); S.box(4.4, 3, 13, C.woodLt, DX0 - 6.6, PR + 1.5, 0);
      S.rod([RX + 3, 137.4, -RZ + 2], [RX + 3, 137.4, RZ - 2], 3.6, K.c, 6);
    }

    const lantern = (B, x, y, z, s, tone, cord, foot) => {
      tone = tone || C.lamp;
      if (cord) B.rod([x, y, z], [x, y - cord, z], .22 * s, C.tar, 3, .22 * s, true);
      B.cone(1.05 * s, .9 * s, 5, C.tar, x, y - (cord || 0) - .3 * s, z);
      G.orb(s, (cx, cy) => Math.abs(cy) < .3 ? mix(tone, '#ffffff', .38) : tone, x, y - (cord || 0) - 1.8 * s, z, 1, 1.25, 1);
      if (foot) B.cyl(.6 * s, .4 * s, .45 * s, 5, C.tar, x, y - (cord || 0) - 3.2 * s, z);
    };
    // A lantern under each brass knot of the girths, and goods slung over the side on ropes.
    for (const x of [-47, 2, 45]) for (const s of [1, -1]) { const p = torso.at(uAtX(x), s > 0 ? .42 : PI - .42, 6); lantern(S, p[0], p[1] - 3.4, p[2] + s * .6, 2.4, x === 2 ? C.ember : C.lamp, 2.2, false); }
    for (const [x, a, s, what] of [[-33, .8, 1, 0], [-20, .64, 1, 1], [32, .72, 1, 2], [-28, .7, -1, 2]]) {
      const f = torso.at(uAtX(x), s > 0 ? a : PI - a, 6.5);
      S.rod([x, P - 1.5, s * DZ], f, .5, C.rope, 3, .5, true);
      if (what === 0) { S.cyl(3.8, 2.9, 5.4, 7, C.strawDk, f[0], f[1] - 2.6, f[2]); S.cyl(4.1, 4.1, .9, 7, K.c, f[0], f[1] + .4, f[2], 0, 0, 0, true); }
      else if (what === 1) { S.orb(2.9, K.a, f[0] - 2.4, f[1] - 2, f[2]); S.orb(2.6, C.cream, f[0] + 2.2, f[1] - 2.6, f[2] + s * .6); S.orb(2.3, K.b, f[0] + .2, f[1] - 5.6, f[2] + s * .4); }
      else { S.orb(4.4, C.ropeDk, f[0], f[1] - 3.4, f[2], 1, 1.15, .8); S.orb(1.9, C.mossLt, f[0] - 2.6, f[1] - 5.4, f[2] + s * 2.4); S.orb(1.7, K.a, f[0] + 2.4, f[1] - 1.6, f[2] + s * 2.6); }
    }

    // The shop: round, two storeys, a striped awning between them, a tiled cone on top, a crooked stove pipe.
    const SX = -4, SZ = -6, polar = (deg, r) => [SX + Math.cos(deg * RAD) * r, SZ + Math.sin(deg * RAD) * r];
    {
      S.cyl(21.8, 23, 17, 16, (x, y) => y < -5.4 ? C.stone : y > 7 ? C.plasterDk : C.plaster, SX, P + 8.5, SZ, 0, 0, 0, true);
      for (let k = 0; k < 8; k++) { const [x, z] = polar(k * 45 + 22.5, 22.7); S.box(1.9, 17, 1.9, C.woodDk, x, P + 8.5, z, 0, PI / 2 - (k * 45 + 22.5) * RAD); }
      for (const deg of [0, 180, 225, 270, 315, 45, 135]) {
        const [x, z] = polar(deg, 22.5), [gx, gz] = polar(deg, 22.9), [mx, mz] = polar(deg, 23.6), ry = PI / 2 - deg * RAD;
        S.box(7.8, 8.6, 1, C.woodDk, x, P + 9.4, z, 0, ry); G.box(5.8, 6.6, 1, (cx, cy) => cy > .6 ? C.window : mix(C.window, C.ember, .25), gx, P + 9.4, gz, 0, ry);
        S.box(8.8, 1, 2.4, C.woodLt, mx, P + 5.2, mz, 0, ry);
      }
      { const [x, z] = polar(90, 22.4), [gx, gz] = polar(90, 23.1), [tx, tz] = polar(90, 25.6); S.box(9.6, 12.6, 1.2, C.woodDk, x, P + 6.3, z); S.box(7.8, 11, 1.2, K.b, gx, P + 5.6, gz - .3); G.box(3, 3.2, 1, C.window, gx, P + 8.6, gz + .5); S.box(12, 1, 5, C.wood, tx, P + .5, tz); S.orb(.9, C.brass, gx + 2.6, P + 5.2, gz + .5); }
      // Awning: a striped skirt with a short hanging valance.
      const n = 24, r0 = [], r1 = [], r2 = [];
      for (let j = 0; j < n; j++) { const a = j / n * TAU, c = Math.cos(a), s = Math.sin(a); r0.push([SX + c * 22.2, P + 17.8, SZ + s * 22.2]); r1.push([SX + c * 32, P + 12.2, SZ + s * 32]); r2.push([SX + c * 32, P + 9.6 + (j % 2 ? 1 : 0), SZ + s * 32]); }
      S.skin([r0, r1], (i, j) => j % 2 ? K.a : C.cream); S.skin([r1, r2], (i, j) => j % 2 ? mix(K.a, C.redDk, .4) : C.plasterDk);
      // Upper storey.
      S.cyl(15.6, 16.6, 13.4, 12, (x, y) => y > 4.6 ? C.plasterDk : C.plaster, SX, P + 23.4, SZ, 0, 0, 0, true);
      S.cyl(17.2, 17.2, 1.4, 12, C.woodDk, SX, P + 17.6, SZ, 0, 0, 0, true);
      for (const deg of [45, 135, 225, 315]) { const [x, z] = polar(deg, 16.1), [gx, gz] = polar(deg, 16.5), ry = PI / 2 - deg * RAD; S.box(6, 6.8, .9, C.woodDk, x, P + 23.6, z, 0, ry); G.box(4.2, 5, .9, C.window, gx, P + 23.6, gz, 0, ry); }
      // Roof: tiles in rings, upturned eaves, a brass kettle-ball and spire.
      const tiles = [[27, 27.6], [22.4, 30.2], [15.4, 37.4], [8.6, 44.6], [3, 50.6]].map(([r, y], i) => { const ring = []; for (let j = 0; j < 16; j++) { const a = (j + (i % 2) * .5) / 16 * TAU; ring.push([SX + Math.cos(a) * r, P + y + (i === 0 && j % 2 ? 1.3 : 0), SZ + Math.sin(a) * r]); } return ring; });
      S.skin(tiles, (i, j) => i === 0 ? K.a : (i + j) % 2 ? K.b : mix(K.b, '#0e2a30', .3));
      S.fan(tiles[4], K.a, [SX, P + 52.6, SZ]); S.fan(tiles[0], C.woodDk, [SX, P + 30.6, SZ]);
      S.orb(3, C.brass, SX, P + 54.4, SZ, 1, .85, 1); S.rod([SX, P + 55.6, SZ], [SX, P + 64, SZ], .6, C.brass, 4, .3, true);
      // Stove pipe out through the awning on the far side.
      const pipe = [[SX - 16, P + 13.4, SZ - 16], [SX - 18.5, P + 29, SZ - 18.5], [SX - 23, P + 34, SZ - 23], [SX - 23, P + 45, SZ - 23]];
      for (let k = 0; k < 3; k++) S.rod(pipe[k], pipe[k + 1], 2.1, k % 2 ? C.iron : mix(C.iron, '#6a5a50', .4), 6, 2.1, true);
      S.cone(3.8, 2.6, 6, C.iron, pipe[3][0], pipe[3][1] + 2.4, pipe[3][2]);
      lantern(S, SX + 7.5, P + 14.4, SZ + 25, 1.6, C.lamp, 1.4, true);
    }
    const CHIMNEY = [SX - 23, P + 48.6, SZ - 23];

    // The tea stall on the front terrace: four posts, a counter, a kettle on coals, stools, jars on a shelf. Its awning is cloth.
    const TX = 60, TZ = -11;
    {
      for (const [dx, dz, h] of [[-8, 9, 13], [8, 9, 13], [-8, -9, 16.5], [8, -9, 16.5]]) S.rod([TX + dx, PF, TZ + dz], [TX + dx, PF + h, TZ + dz], .95, C.woodDk, 4, .8, true);
      S.box(17, 4.6, 4.4, C.wood, TX, PF + 2.3, TZ + 8); S.box(18.4, .9, 5.8, C.woodLt, TX, PF + 5, TZ + 8);
      S.box(4.2, 4.6, 12, C.wood, TX + 6.8, PF + 2.3, TZ); S.box(5.2, .9, 13, C.woodLt, TX + 6.8, PF + 5, TZ);
      S.cyl(2.2, 1.6, 2.4, 6, C.iron, TX - 3.5, PF + 6.6, TZ + 8); G.cyl(1.9, 1.9, .5, 6, C.ember, TX - 3.5, PF + 7.9, TZ + 8);
      S.orb(2.4, C.brass, TX - 3.5, PF + 10, TZ + 8, 1, .8, 1); S.rod([TX - 2, PF + 10.2, TZ + 8], [TX + .6, PF + 11.8, TZ + 8], .5, C.brass, 4, .3, true); S.orb(.7, C.tar, TX - 3.5, PF + 12, TZ + 8);
      for (const [dx, tone] of [[2.5, K.a], [4.6, C.cream], [6.6, K.b]]) S.cyl(.8, .65, 1.2, 5, tone, TX + dx, PF + 6, TZ + 8.6);
      S.box(15, 1, 3, C.woodDk, TX - 1, PF + 8.5, TZ - 8.2);
      for (let k = 0; k < 5; k++) S.cyl(1.2, 1.2, 2.6 + (k % 2), 5, [K.a, C.ochre, K.b, C.cream, C.tealDk][k], TX - 7 + k * 3, PF + 10.4 + (k % 2) * .5, TZ - 8.2);
      for (const [dx, dz] of [[-5, 15], [3, 15.5]]) { S.cyl(2, 1.6, 3, 6, K.c, TX + dx, PF + 1.5, TZ + dz); S.cyl(2.3, 2.3, .6, 6, C.woodLt, TX + dx, PF + 3.2, TZ + dz); }
      lantern(S, TX - 8, PF + 12.4, TZ + 9.8, 1.4, C.ember, 1, true);
    }

    // Cargo: crates, barrels, sacks, a jar, a coil of rope, a drying rack of fish, a small wind-bent tree in a tub.
    const crate = (x, y, z, s, turn, tone) => { S.box(s, s * .8, s, tone, x, y + s * .4, z, 0, turn); S.box(s * 1.07, s * .12, s * 1.07, mix(tone, '#000000', .3), x, y + s * .4, z, 0, turn); S.box(s * 1.07, s * .1, s * 1.07, mix(tone, '#000000', .2), x, y + s * .78, z, 0, turn); };
    const barrel = (x, y, z, r, h, tone) => { S.cyl(r * .86, r * .86, h, 7, tone, x, y + h / 2, z); S.cyl(r, r, h * .46, 7, mix(tone, '#000000', .12), x, y + h / 2, z, 0, 0, 0, true); };
    crate(-66, PR, 13, 9, .2, C.woodLt); crate(-65.5, PR + 7.2, 13.5, 6.4, -.3, C.straw); crate(-56.5, PR, 16.5, 7, -.15, C.wood); crate(-68, PR, 2.5, 6.4, .5, K.b);
    barrel(-56.5, PR, -13, 3.6, 7.6, C.wood); barrel(-61.5, PR, -17.5, 3.1, 6.4, C.woodDk);
    S.orb(4.6, C.cream, -57, PR + 2.6, -3, 1, .62, .9); S.orb(4, C.plasterDk, -60.5, PR + 2.3, -7, .9, .6, 1); S.orb(3.6, C.cream, -58, PR + 6, -5.4, 1, .6, .85);
    crate(-42, P, 31.5, 8, .2, C.woodLt); crate(-41.5, P + 6.4, 32, 5.4, -.3, K.c); barrel(-43, P, -34, 3.6, 7.6, C.wood); barrel(-35.5, P, -36, 3, 6, C.woodDk);
    S.cyl(1.4, 2.6, 5.4, 7, K.a, 40, P + 2.7, 33); S.cyl(1.9, 1.4, 1.6, 7, mix(K.a, '#000000', .25), 40, P + 6, 33); S.ring(3, 1, 8, C.rope, 38, P + 1, -34, PI / 2);
    S.orb(4.2, C.cream, 39, P + 2.4, -27, 1, .6, .9);
    { const tx = -68, tz = -15; S.cyl(4.6, 3.8, 4.4, 7, C.stone, tx, PR + 2.2, tz); S.line([[tx, PR + 4, tz], [tx + 1, PR + 11, tz + .6], [tx + 4, PR + 17, tz + 2], [tx + 9, PR + 21, tz + 3]], 1.3, C.woodDk, 4); S.rod([tx + 1.6, PR + 13.5, tz + 1], [tx - 3.5, PR + 18.5, tz - 2], .9, C.woodDk, 4, .6, true);
      S.orb(7.4, C.leaf, tx + 10.5, PR + 23.4, tz + 3.4, 1.25, .5, 1, 1); S.orb(5.2, C.leafLt, tx - 4.5, PR + 20.6, tz - 2.4, 1.1, .55, 1); S.orb(4.4, C.leafLt, tx + 6, PR + 26.6, tz + 3, 1.1, .5, 1); }
    const RKX = RX + 2.5, rack = part(body, RKX, PR + 16, 6);
    S.rod([RKX, PR, -6], [RKX, PR + 17, -6], .9, C.woodDk, 4, .8, true); S.rod([RKX, PR, 18], [RKX, PR + 17, 18], .9, C.woodDk, 4, .8, true); S.rod([RKX, PR + 16, -8], [RKX, PR + 16, 20], .7, C.wood, 4, .7, true);
    on(rack, () => { for (let k = 0; k < 6; k++) { const z = -3.5 + k * 3.8, y = PR + 15.6, tone = k % 3 === 1 ? C.fishB : C.fishA, w = 1.9, dx = k % 2 ? .9 : -.9; D.tri([RKX, y, z], [RKX + dx, y - 2.6, z - w * .7], [RKX - dx, y - 2.6, z + w * .7], C.tar); D.tri([RKX, y - 2.2, z], [RKX + dx * 1.6, y - 5.6, z - w], [RKX - dx * 1.6, y - 5.6, z + w], tone); D.tri([RKX + dx * 1.6, y - 5.6, z - w], [RKX - dx * 1.6, y - 5.6, z + w], [RKX, y - 10, z], mix(tone, '#ffffff', .3)); } });

    // Corner poles with a lamp on each; strings of lanterns and pennants from the roof to the poles.
    const POLES = [[DX0 + 3, -DZ + 3], [DX1 - 3, -DZ + 3], [DX1 - 3, DZ - 3], [DX0 + 3, DZ - 3]], STRINGS = [];
    POLES.forEach(([x, z], k) => {
      S.rod([x, P, z], [x, P + 34, z], 1.1, C.woodDk, 4, .7, true); S.orb(1.3, C.brass, x, P + 34.6, z); lantern(S, x + (x > 0 ? -2.6 : 2.6), P + 32, z, 1.9, k % 2 ? C.ember : C.lamp, 1.2, true); S.rod([x, P + 32, z], [x + (x > 0 ? -2.6 : 2.6), P + 32, z], .4, C.woodDk, 3, .4, true);
      const line = sag([SX + Math.sign(x - SX) * 2, P + 54, SZ + Math.sign(z - SZ) * 2], [x, P + 33.5, z], 6, 10); STRINGS.push(line);
      S.line(line, .3, C.tar, 3);
      for (const t of [.2, .4, .6, .8]) { const p = along(line, t); lantern(S, p[0], p[1], p[2], 1.5, [C.lamp, C.ember, '#ffe2a0', C.lamp][Math.round(t * 5 + k) % 4], .6, false); }
    });

    // Signboard on a post by the ladder head, and the bell.
    const sign = part(body, 5, P + 22, 40), bell = part(body, 64, PF + 13, 20);
    S.rod([-3, P, 40], [-3, P + 24, 40], 1.1, C.woodDk, 5, .9, true); S.rod([-3, P + 22, 40], [13, P + 22, 40], .8, C.woodDk, 4, .8, true); S.rod([-3, P + 15, 40], [4, P + 22, 40], .6, C.woodDk, 4, .6, true);
    on(sign, () => {
      for (const x of [0, 10]) D.rod([x, P + 22, 40], [x, P + 19, 40], .3, C.tar, 4, .3, true);
      D.box(14, 9.4, 1, C.woodDk, 5, P + 14.6, 40); D.box(12.2, 7.6, 1.5, C.cream, 5, P + 14.6, 40);
      for (const z of [40.85, 39.15]) { D.quad([1.2, P + 14.6, z], [4.8, P + 17.2, z], [8.2, P + 14.6, z], [4.8, P + 12, z], K.b); D.tri([8.2, P + 14.6, z], [10.4, P + 16.8, z], [10.4, P + 12.4, z], K.b); D.tri([2.4, P + 15.1, z + (z > 40 ? .05 : -.05)], [3.3, P + 15.9, z + (z > 40 ? .05 : -.05)], [3.4, P + 14.8, z + (z > 40 ? .05 : -.05)], C.tar); D.box(1.2, 1.2, .2, K.a, 9.6, P + 17.4, z); }
    });
    S.rod([69, PF, 20], [69, PF + 14.5, 20], .9, C.woodDk, 4, .8, true); S.rod([69, PF + 13.4, 20], [62.6, PF + 13.4, 20], .6, C.woodDk, 4, .6, true);
    on(bell, () => { D.cyl(.9, 2.7, 3.6, 7, C.brass, 64, PF + 10.6, 20); D.cyl(3, 3, .6, 7, C.brassDk, 64, PF + 8.7, 20, 0, 0, 0, true); D.orb(.8, C.tar, 64, PF + 8, 20); D.rod([64, PF + 13.2, 20], [64, PF + 12.2, 20], .3, C.tar, 4, .3, true); });

    // The shopkeeper, at the head of the ladder, facing the landing.
    const KX = 22, KZ = 35.5, ks = 1.3, kp = (lx, ly, lz) => [KX - lz * ks, P + ly * ks, KZ + lx * ks];
    const keeper = part(body, KX, P, KZ), armA = part(keeper, ...kp(0, 6.3, -1.5)), armB = part(keeper, ...kp(0, 6.3, 1.5));
    D.within(KX, P, KZ, 0, -PI / 2, 0, ks, () => {
      on(keeper, () => {
        D.cyl(1.25, 2.5, 6.2, 7, C.indigo, 0, 3.1, 0); D.cyl(1.55, 1.75, .9, 7, K.a, 0, 5, 0, 0, 0, 0, true); D.box(.5, 3.6, 2.2, C.cream, 1.75, 2.6, 0, 0, 0, -.2);
        D.orb(1.5, C.skin, 0, 7.8, 0); D.cone(.8, 2.4, 4, C.cream, 1, 6.5, 0, 0, 0, PI + .2); D.cone(3.7, 1.9, 8, C.straw, 0, 9.5, 0); D.cyl(3.7, 3.7, .3, 8, C.strawDk, 0, 8.6, 0, 0, 0, 0, true);
      });
      on(armA, () => { D.rod([0, 6.3, -1.5], [0, 2.9, -1.9], .62, C.indigo, 5, .5); D.orb(.72, C.skin, 0, 2.5, -1.9); });
      on(armB, () => { D.rod([0, 6.3, 1.5], [0, 2.9, 1.9], .62, C.indigo, 5, .5); D.orb(.72, C.skin, 0, 2.5, 1.9); });
    });

    // Down the flank: two davits, a rope ladder over the blanket, a landing stage on floats with a lantern arch and the mooring post.
    const DOCK = [10, 3, 84];
    {
      for (const x of [-4, 24]) {
        S.rod([x, P + 1, 26], [x, P + 4, 73], 1.9, C.woodDk, 5, 1.4); S.rod([x, P + 12, 34], [x, P + 3.6, 63], .7, C.wood, 3, .6, true); S.rod([x, P, 34], [x, P + 12.6, 34], 1, C.woodDk, 4, .9, true); S.box(2.6, 3, 2.6, C.iron, x, P + 2.6, 73);
        S.line([[x, P + 2, 73], [x - (x < 5 ? 2 : -2), 4, 63.5]], .45, C.rope, 3); S.line([[x, P + 2, 73], [x - (x < 5 ? 2 : -2), 4, 83.5]], .45, C.ropeDk, 3);
      }
      const rail = x => [[x, P + .5, 42.5], [x, 132, 53], [x, 106, 60.5], [x, 70, 61.5], [x, 4, 62.6]];
      const ra = rail(4.5), rb = rail(15.5); S.line(ra, .65, C.rope, 3); S.line(rb, .65, C.rope, 3);
      for (let k = 1; k < 23; k++) { const a = along(ra, k / 23), e = along(rb, k / 23); S.rod(a, e, .6, k % 2 ? C.woodLt : C.wood, 3, .6, true); }
      for (let k = 0; k < 6; k++) S.box(5.9, 1.5, 22, k % 2 ? C.woodLt : C.wood, -5 + k * 6, 2.3, 73);
      S.box(37, 1.3, 1.5, C.woodDk, 10, 2.2, 61.6); S.box(37, 1.3, 1.5, C.woodDk, 10, 2.2, 84.4);
      for (const z of [66, 80]) S.cyl(3.3, 3.3, 34, 7, C.wood, 10, .1, z, 0, 0, PI / 2);
      S.cyl(1.8, 2, 13, 7, C.woodDk, DOCK[0], 8.5, DOCK[2] - 1.2); S.cyl(2.4, 2.4, 1, 7, C.brass, DOCK[0], 15.2, DOCK[2] - 1.2); S.ring(2.7, .8, 8, C.rope, DOCK[0], 5.6, DOCK[2] - 1.2, PI / 2); S.ring(2.6, .8, 8, C.ropeDk, DOCK[0], 7, DOCK[2] - 1.2, PI / 2);
      for (const x of [-7, 27]) { S.rod([x, 3, 83], [x, 22, 83], 1, C.woodDk, 4, .8, true); S.orb(1.3, C.brass, x, 22.6, 83); }
      S.rod([-8.5, 20.6, 83], [28.5, 20.6, 83], .7, C.woodDk, 4, .7, true);
      for (const [x, tone] of [[-1, C.lamp], [21, C.ember]]) lantern(S, x, 20.4, 83, 1.8, tone, 1, true);
      for (const x of [-3, 23]) S.ring(2.4, 1, 8, C.rope, x, 2, 85.4, 0, 0, 0);
      crate(21, 3, 66.5, 4.6, .3, C.straw); crate(21.6, 6.7, 66.8, 3, -.2, K.b); barrel(-3, 3, 66.5, 2.3, 4.6, C.wood); S.ring(2.2, .7, 7, C.rope, -2, 3.6, 74, PI / 2);
    }

    // ---- smoke and spray: faceted puffs, each its own part ----
    const puffBall = tone => D.orb(1, (x, y) => y > .3 ? mix(tone, '#ffffff', .3) : y > -.35 ? tone : mix(tone, '#3a4a5a', .25), 0, 0, 0, 1, .85, 1);
    const smoke = [], NSM = 6; for (let i = 0; i < NSM; i++) { const p = part(body, 0, 0, 0); on(p, () => puffBall(C.smoke)); smoke.push(p); }
    const spray = [], NSP = 8, sp = new Float32Array(NSP * 7).fill(9); for (let i = 0; i < NSP; i++) { const p = part(root, 0, 0, 0); on(p, () => puffBall(C.spray)); spray.push(p); }

    // ---- cloth: grids whose nodes are placed afresh each frame by the piece's own rule, in the rest frame of its part ----
    const env = { time: 0, dt: 0, ax: -1, az: 0, blow: .5, gait: 0 };
    const cloths = [];
    const cloth = o => {
      const nu = o.nu, nv = o.nv, piece = { on: body, ...o, nodes: new Float32Array((nu + 1) * (nv + 1) * 3), tris: [], cols: [] };
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const tone = o.tone ? o.tone((i + .5) / nu, (j + .5) / nv, i, j) : C.cream, n = j * (nu + 1) + i; piece.tris.push(n, n + 1, n + nu + 1, n + 1, n + nu + 2, n + nu + 1); piece.cols.push(tone, tone); }
      cloths.push(piece); return piece;
    };
    // A pennon hangs from the edge a..b and comes to a point; it leans down the wind, or along `dir` if it is given.
    const pennon = o => {
      const A = o.a, B = o.b, ph = rnd() * 9, len = o.len, dir = o.dir || null, taper = o.taper === undefined ? 1 : o.taper, sway = o.sway === undefined ? 1 : o.sway;
      return cloth({ nu: 1, nv: o.nv || 2, tone: o.tone, on: o.on || body, at(u, v, out, e) {
        const bl = Math.min(1, e.blow), h = len * v, uu = lerp(u, .5, v * taper), dx = dir ? dir[0] : e.ax, dz = dir ? dir[1] : e.az;
        const th = ((.1 + .5 * bl) * Math.pow(v, .7) + Math.sin(e.time * 2.3 + ph + v * 1.6) * .22 * (.4 + bl) * v + e.gait * v * .3) * sway;
        out[0] = lerp(A[0], B[0], uu) + dx * Math.sin(th) * h; out[1] = lerp(A[1], B[1], uu) - Math.cos(th) * h; out[2] = lerp(A[2], B[2], uu) + dz * Math.sin(th) * h;
      } });
    };
    // A flag streams down the wind from its hoist (a above, b below), limp when there is none.
    const flag = o => {
      const A = o.a, B = o.b, ph = rnd() * 9, len = o.len, taper = o.taper || 0;
      return cloth({ nu: o.nu || 5, nv: o.nv || 2, tone: o.tone, on: o.on || body, at(u, v, out, e) {
        const vv = lerp(v, .5, taper * u), bl = Math.min(1, e.blow), k = len * u, t = e.time, reach = k * (.3 + .7 * bl), drop = k * (1 - bl) * .8 + k * u * .1;
        const w = Math.sin(u * 5.2 - t * (4.5 + 3 * bl) + ph + vv * .9) * k * .16 * (.35 + bl * .65), bob = Math.cos(u * 4.1 - t * 3.7 + ph) * k * .07;
        out[0] = lerp(A[0], B[0], vv) + e.ax * reach - e.az * w; out[1] = lerp(A[1], B[1], vv) - drop + bob; out[2] = lerp(A[2], B[2], vv) + e.az * reach + e.ax * w;
      } });
    };
    // A sheet held at four corners: it bellies and its middle shivers.
    const sheet = o => {
      const [p00, p10, p01, p11] = o.c, ph = rnd() * 9, belly = o.belly || 0, flap = o.flap === undefined ? .4 : o.flap, sagBy = o.sag || 0;
      const n = new T.Vector3().crossVectors(new T.Vector3(p10[0] - p00[0], p10[1] - p00[1], p10[2] - p00[2]), new T.Vector3(p01[0] - p00[0], p01[1] - p00[1], p01[2] - p00[2])).normalize();
      return cloth({ nu: o.nu || 4, nv: o.nv || 4, tone: o.tone, on: o.on || body, at(u, v, out, e) {
        const bl = Math.min(1, e.blow), f = Math.sin(PI * u) * Math.sin(PI * v), a = (1 - u) * (1 - v), b2 = u * (1 - v), c2 = (1 - u) * v, d = u * v;
        const push = belly * (.4 + .6 * bl) * f + Math.sin(u * 7 + v * 5 - e.time * 5 + ph) * flap * (.3 + bl) * (.25 + f * .75);
        out[0] = p00[0] * a + p10[0] * b2 + p01[0] * c2 + p11[0] * d + n.x * push; out[1] = p00[1] * a + p10[1] * b2 + p01[1] * c2 + p11[1] * d + n.y * push - sagBy * f; out[2] = p00[2] * a + p10[2] * b2 + p01[2] * c2 + p11[2] * d + n.z * push;
      } });
    };
    // Vandyked hem down both flanks of the blanket.
    for (const hem of HEM) for (let i = 0; i < NU; i += 2) {
      const a = hem.pts[i], b = hem.pts[i + 2], tone = [C.cream, K.b, K.c, K.a][(i >> 1) % 4];
      pennon({ a, b, len: 12.5, nv: 2, tone: () => tone, dir: [-.45, hem.s * .9], sway: .55 });
    }
    // Pennants between the lanterns, banners at the poles, a streamer at the spire, bunting between the tusks.
    STRINGS.forEach((line, k) => { for (const t of [.1, .3, .5, .7, .9]) { const a = along(line, t - .035), b = along(line, t + .035), tone = [K.a, C.cream, K.b, K.c][Math.round(t * 5 + k) % 4]; pennon({ a, b, len: 6.2, nv: 1, tone: () => tone, sway: 1.2 }); } });
    POLES.forEach(([x, z], k) => { const tone = [K.a, K.b, K.c, C.cream][k], trim = [C.cream, K.c, K.a, K.b][k]; flag({ a: [x, P + 30.5, z], b: [x, P + 20.5, z], len: 18, nu: 5, nv: 2, taper: .5, tone: (u, v, i) => i === 1 ? trim : tone }); });
    flag({ a: [SX, P + 63.6, SZ], b: [SX, P + 59, SZ], len: 22, nu: 6, nv: 1, taper: .9, tone: (u, v, i) => i % 2 ? C.cream : K.a });
    {
      const line = sag([tuskTips[0][0] - 2, tuskTips[0][1] - 1, tuskTips[0][2]], [tuskTips[1][0] - 2, tuskTips[1][1] - 1, tuskTips[1][2]], 7, 8);
      on(head, () => D.line(line, .3, C.tar, 3));
      for (const t of [.14, .32, .5, .68, .86]) { const a = along(line, t - .05), b = along(line, t + .05), tone = [K.a, C.cream, K.b, K.c, K.a][Math.round(t * 5.5) % 5]; pennon({ a, b, len: 7.5, nv: 1, tone: () => tone, on: head, sway: 1.1 }); }
    }
    // The stall's awning and the awning over the shop door.
    sheet({ c: [[TX - 10, PF + 12.2, TZ + 12], [TX + 10, PF + 12.2, TZ + 12], [TX - 10, PF + 17.4, TZ - 10.5], [TX + 10, PF + 17.4, TZ - 10.5]], nu: 6, nv: 3, belly: 1.6, flap: .35, sag: 1.2, tone: (u, v, i) => i % 2 ? C.cream : K.b });
    for (let i = 0; i < 6; i++) pennon({ a: [TX - 10 + i * 20 / 6, PF + 12.2, TZ + 12], b: [TX - 10 + (i + 1) * 20 / 6, PF + 12.2, TZ + 12], len: 3, nv: 1, taper: .5, tone: () => i % 2 ? C.plasterDk : mix(K.b, '#000000', .2), dir: [0, 1], sway: .6 });
    sheet({ c: [[SX - 7, P + 9.6, SZ + 34], [SX + 7, P + 9.6, SZ + 34], [SX - 7, P + 14.6, SZ + 22.6], [SX + 7, P + 14.6, SZ + 22.6]], nu: 4, nv: 2, belly: .8, flap: .25, sag: .6, tone: (u, v, i) => i % 2 ? K.c : K.a });
    for (const x of [SX - 7, SX + 7]) S.rod([x, P, SZ + 34], [x, P + 9.6, SZ + 34], .5, C.woodDk, 4, .5, true);
    for (let i = 0; i < 5; i++) { const x = -5 + i * 6; if (i !== 2) pennon({ a: [x, 20.4, 83], b: [x + 4.4, 20.4, 83], len: 5.4, nv: 1, tone: () => [K.a, C.cream, K.b, K.c, K.a][i], sway: 1.1 }); }

    let clothAttr = null;
    const node = [0, 0, 0];
    function blowCloth() {
      const out = clothAttr.array; let k = 0;
      for (let ci = 0; ci < cloths.length; ci++) {
        const c = cloths[ci], P0 = c.on, e = P0.w.elements, N = c.nodes, nu = c.nu, nv = c.nv;
        for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
          c.at(i / nu, j / nv, node, env);
          const x = node[0] - P0.px, y = node[1] - P0.py, z = node[2] - P0.pz, n = (j * (nu + 1) + i) * 3;
          N[n] = e[0] * x + e[4] * y + e[8] * z + e[12]; N[n + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; N[n + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
        }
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
    const [xLo, xHi] = [Math.min(S.extent()[0], D.extent()[0]), Math.max(S.extent()[1], D.extent()[1])], length = Math.round(xHi - xLo);
    inv.copy(body.m).invert(); settle();
    const reach = new T.Sphere(new T.Vector3(45, -6, 8), 255);
    const solid = S.finish(bodyMat, false); solid.name = 'trader-rigid';
    const moving = D.finish(bodyMat, true); moving.geometry.boundingSphere = reach.clone(); moving.name = 'trader-jointed';
    const glow = G.finish(glowMat, true); glow.geometry.boundingSphere = reach.clone(); glow.castShadow = false; glow.receiveShadow = false; glow.name = 'trader-glow';
    let clothTris = 0;
    {
      const pos = [], col = [];
      for (const c of cloths) for (let t = 0; t < c.cols.length; t++) { const tone = rgb(c.cols[t]), k = 1 + (jit() - .5) * .12; for (let j = 0; j < 3; j++) { pos.push(0, 0, 0); col.push(tone[0] * k, tone[1] * k, tone[2] * k); } clothTris++; }
      const g = new T.BufferGeometry();
      clothAttr = new T.BufferAttribute(new Float32Array(pos), 3); clothAttr.setUsage(T.DynamicDrawUsage);
      g.setAttribute('position', clothAttr); g.setAttribute('color', new T.BufferAttribute(new Float32Array(col), 3));
      blowCloth(); g.computeVertexNormals(); g.boundingSphere = reach.clone(); made.push(g);
      const mesh = new T.Mesh(g, clothMat); mesh.castShadow = true; mesh.receiveShadow = true; mesh.matrixAutoUpdate = false; mesh.name = 'trader-cloth'; group.add(mesh);
    }
    const triangles = S.triangles() + D.triangles() + G.triangles() + clothTris;

    // ---- the frame ----
    const sm = { hail: 0, night: 0, moving: 0, face: 0, wx: -.5, wz: .22, wave: 0 };
    const prev = new Float32Array(4).fill(-1);
    let clock = 0, phase = .06 + rnd() * .1, first = true, blinkAt = 2.5, sprayAt = 10 + rnd() * 12, sprayT = -1, emit = 0, emitN = 0, smokeClock = rnd(), bellKick = 0, hailWas = 0, waveAt = 6;
    function update(dt, s) {
      s = s || {}; dt = clamp(+dt || 0, 0, .1);
      const t = Number.isFinite(s.time) ? s.time : clock + dt;
      if (Math.abs(t - clock) > 4) { blinkAt = t + 2; waveAt = t + 5; if (sprayT < 0) sprayAt = t + 8 + rnd() * 10; }
      clock = t;
      const snap = first, k = r => snap ? 1 : 1 - Math.exp(-dt * r); first = false;
      const speed = clamp(+s.speed || 0, 0, 80), sc = group.scale.x || 1, hailIn = clamp(+s.hail || 0, 0, 1);
      phase = fract(phase + speed * dt / sc / STRIDE);
      sm.moving += ((speed > .15 ? 1 : 0) - sm.moving) * k(1.4);
      sm.hail += (hailIn - sm.hail) * k(2.2); sm.night += (clamp(+s.night || 0, 0, 1) - sm.night) * k(3);
      if (Number.isFinite(s.faceYaw)) sm.face += wrap(s.faceYaw - sm.face) * k(2.5);
      if (hailIn > .5 && hailWas <= .5) bellKick = 1; hailWas = hailIn; bellKick *= Math.exp(-dt * .55);
      const mv = sm.moving, hail = sm.hail, c1 = -Math.cos(TAU * phase), c2 = Math.sin(2 * TAU * phase), onStep = typeof s.step === 'function' ? s.step : null;

      // Wind in the model's frame, less the walk.
      let wx = -.5, wz = .22;
      if (s.wind && Number.isFinite(s.wind[0]) && Number.isFinite(s.wind[1])) { const ry = group.rotation.y, c = Math.cos(ry), sn = Math.sin(ry); wx = s.wind[0] * c - s.wind[1] * sn; wz = s.wind[0] * sn + s.wind[1] * c; }
      sm.wx += (wx - sm.wx) * k(2); sm.wz += (wz - sm.wz) * k(2);
      const ax = sm.wx - speed / sc / 40, az = sm.wz, mag = Math.hypot(ax, az);
      env.time = t; env.dt = dt; env.blow = clamp(mag, 0, 1.3); env.ax = mag > 1e-3 ? ax / mag : -1; env.az = mag > 1e-3 ? az / mag : 0; env.gait = c2 * mv;

      // The spray: now and then the trunk dips, lifts and blows.
      if (sprayT < 0 && t > sprayAt && hail < .2) sprayT = 0;
      let wd = 0, wb = 0, blowing = false;
      if (sprayT >= 0) {
        sprayT += dt; wd = ease(clamp(sprayT / 1.1, 0, 1)) * (1 - ease(clamp((sprayT - 2.2) / .8, 0, 1))); wb = ease(clamp((sprayT - 2.5) / 1, 0, 1)) * (1 - ease(clamp((sprayT - 6) / 1.3, 0, 1)));
        blowing = sprayT > 3.6 && sprayT < 5.9;
        if (sprayT > 7.5) { sprayT = -1; sprayAt = t + 22 + rnd() * 26; }
      }
      const wg = hail * (1 - Math.max(wd, wb));

      // Body: weight goes to the side that stands; a dip at each footfall; a slow breath.
      const roll = c1 * .014 * mv;
      pose(body, c1 * .013 * mv + Math.sin(t * .31) * .004, Math.sin(TAU * phase + 1.2) * .01 * mv, c2 * .007 * mv + Math.sin(t * .27 + 1) * .003, 0, Math.cos(2 * TAU * phase) * 1.2 * mv + Math.sin(t * .55) * .6, c1 * 2.6 * mv);
      inv.copy(body.m).invert();
      for (let i = 0; i < 4; i++) {
        const L = LEG[i], p = fract(phase + L.ph); let fx, lift = 0;
        if (p < DUTY) fx = SWEEP * (.5 - p / DUTY); else { const f = (p - DUTY) / (1 - DUTY); fx = SWEEP * (ease(f) - .5); lift = Math.sin(PI * f) * LIFT * mv; }
        if (prev[i] >= DUTY && p < DUTY && mv > .25 && onStep) onStep(L.x + SWEEP * .5, L.z);
        prev[i] = p;
        va.set(L.x + fx, FLOOR + lift, L.z).applyMatrix4(inv);
        const dx = va.x - L.x, dy = va.y - (HIP - body.py), dz = va.z - L.z, d = clamp(Math.hypot(dx, dy), 30, L1 + L2 - .02);
        const kn = Math.acos(clamp((L1 * L1 + L2 * L2 - d * d) / (2 * L1 * L2), -1, 1)), hp = Math.acos(clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1));
        pose(L.upper, -Math.atan2(dz, -dy), 0, Math.atan2(dx, -dy) + hp); pose(L.lower, 0, 0, kn - PI);
      }

      // Head, eyes, ears.
      const look = clamp(wrap(sm.face), -.55, .55) * hail;
      pose(head, Math.sin(t * .37 + 2) * .02 - look * .15, Math.sin(t * .23) * .09 * (1 - hail) + look, Math.sin(t * .41) * .03 + Math.sin(2 * TAU * phase + .6) * .03 * mv + wb * .13 + wg * .06 - wd * .07);
      if (t > blinkAt) blinkAt = t + 2.6 + rnd() * 4.5;
      const shut = clamp(1 - Math.abs(blinkAt - t - .14) / .14, 0, 1);
      pose(lids[0], 0, 0, 0, 0, -shut * 2.9, 0); pose(lids[1], 0, 0, 0, 0, -shut * 2.9, 0);
      for (let i = 0; i < 2; i++) {
        const E = ears[i], f = .5 + .5 * Math.sin(t * 1.05 + i * .7), g = .5 + .5 * Math.sin(t * 1.05 + i * .7 - .9), open = f * f * .34 + hail * .62 + wb * .5 + Math.sin(t * 5.3 + i) * .03 * hail - .05;
        pose(E.e1, 0, E.s * open, 0); pose(E.e2, 0, E.s * (g * .3 - .08 + hail * .12), 0);
      }
      // Trunk: blend whole poses by segment angle, then add the idle curl and the swing of the walk.
      let was = 0;
      for (let j = 0; j < NT; j++) {
        const f = j / (NT - 1), r = REST[j];
        const dl = wg * (GREET[j] - r) + wd * (DIP[j] - r) + wb * (BLOW[j] - r) + (Math.sin(t * .7 - j * .42) * .08 + Math.sin(2 * TAU * phase - j * .3) * .07 * mv + wg * Math.sin(t * 3.1 - j * .5) * .1 + (blowing ? Math.sin(t * 17 + j) * .03 : 0)) * f;
        pose(trunk[j], (Math.sin(t * .53 - j * .45) * .024 + c1 * .02 * mv) * (j < 7 ? 1 : .4), 0, dl - was); was = dl;
      }
      for (let j = 0; j < 5; j++) pose(tail[j], Math.sin(t * 1.5 - j * .7) * .13 + c1 * .08 * mv, 0, Math.sin(t * .8 - j * .4) * .05 + (j === 0 ? .06 * mv : 0));
      for (let i = 0; i < 2; i++) pose(tuskLamps[i], Math.sin(t * 1.7 + i * 2) * .1 + c1 * .1 * mv, 0, Math.sin(t * 1.3 + i) * .12 + c2 * .12 * mv);

      // The post: sign, bell, fish, the keeper.
      pose(sign, Math.sin(t * 1.1) * .07 + c1 * .1 * mv + (env.blow - .5) * .08, 0, 0);
      pose(bell, 0, 0, Math.sin(t * 1.9) * .06 + c2 * .12 * mv + Math.sin(t * 9) * .55 * bellKick);
      pose(rack, 0, 0, Math.sin(t * 1.4 + 1) * .07 + c2 * .1 * mv);
      if (t > waveAt) waveAt = t + 9 + rnd() * 9;
      const idleWave = clamp(1 - Math.abs(waveAt - t - 1.6) / 1.6, 0, 1), wave = Math.max(hail, ease(idleWave) * .8);
      sm.wave += (wave - sm.wave) * k(5);
      pose(keeper, 0, clamp(wrap(sm.face + PI / 2), -1.2, 1.2) * hail, Math.sin(t * 2.1) * .02, 0, Math.abs(Math.sin(t * 6)) * .5 * hail, 0);
      pose(armA, 0, 0, lerp(.18, 2.55 + Math.sin(t * 7.5) * .38, sm.wave)); pose(armB, 0, 0, lerp(-.16, -.5, sm.wave));

      // Smoke rides the body; spray is thrown from the tip of the trunk and falls.
      smokeClock += dt * .16;
      for (let i = 0; i < NSM; i++) {
        const a = fract(smokeClock + i / NSM), size = 3.4 * (.45 + a * 1.9) * Math.sqrt(Math.sin(PI * Math.min(1, a * 1.06)));
        pose(smoke[i], a * 2 + i, a * 3 + i * 2, 0, CHIMNEY[0] + env.ax * a * a * 30 * env.blow + Math.sin(i * 2.3 + t) * .9, CHIMNEY[1] + a * 30, CHIMNEY[2] + env.az * a * a * 30 * env.blow + Math.cos(i * 1.7 + t * .8) * .9, Math.max(0, size));
      }
      settle();
      if (blowing) {
        emit += dt;
        while (emit > .11) {
          emit -= .11; const o = (emitN++ % NSP) * 7, w = trunk[NT - 1].w;
          va.set(tipRest[0] - trunk[NT - 1].px, tipRest[1] - trunk[NT - 1].py, 0).applyMatrix4(w).applyMatrix4(body.m); vb.set(tipDir[0], tipDir[1], 0).transformDirection(w).transformDirection(body.m);
          sp[o] = va.x; sp[o + 1] = va.y; sp[o + 2] = va.z; sp[o + 3] = vb.x * 62 + (rnd() - .5) * 16; sp[o + 4] = vb.y * 62 + rnd() * 14; sp[o + 5] = vb.z * 62 + (rnd() - .5) * 22; sp[o + 6] = 0;
        }
      } else emit = 0;
      for (let i = 0; i < NSP; i++) {
        const o = i * 7, p = spray[i]; let size = 0;
        if (sp[o + 6] < 1.5) { sp[o + 6] += dt; sp[o] += sp[o + 3] * dt; sp[o + 1] += sp[o + 4] * dt; sp[o + 2] += sp[o + 5] * dt; sp[o + 4] -= 74 * dt; const a = sp[o + 6] / 1.5; size = a < 1 && sp[o + 1] > -2 ? (2 + a * 6) * Math.sqrt(Math.sin(PI * a)) : 0; }
        pose(p, i, i * 2 + t, 0, sp[o], sp[o + 1], sp[o + 2], size); p.w.multiplyMatrices(inv, p.m);
      }

      for (let i = 0; i < group.children.length; i++) { const m = group.children[i]; m.matrix.copy(body.m); m.matrixWorldNeedsUpdate = true; }
      D.pump(); G.pump(); blowCloth();
      if (glowMat.color) glowMat.color.setScalar(lerp(.84, 1.28, sm.night));
      return roll;
    }
    function dispose() { for (const m of made) if (m && m.dispose) m.dispose(); made.length = 0; if (group.parent) group.parent.remove(group); }
    update(0, {});
    first = true;
    return { group, length, dock: DOCK.slice(), update, dispose, info: () => ({ meshes: 4, triangles, length, rigid: S.triangles(), jointed: D.triangles(), glow: G.triangles(), cloth: clothTris, parts: parts.length }) };
  }

  globalThis.HushTrader = { build };
})();
