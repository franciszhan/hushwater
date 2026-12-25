// Hushwater: the travelling shop. A colossal crab that wades the sea bed with a walled castle town on its shell:
// a round keep with a red cone roof, a second tower, curtain walls with buttresses, half-timbered houses crowded along
// the rim, scaffolds over the edge, and a gangway down the +Z flank to a landing stage with a crane and a lantern.
// HushTrader.build(T, seed, opts) -> { group, length, dock: [x, y, z], update(dt, s), dispose(), info() }
//   Model space: Y up, y = 0 is the waterline, the crab faces +X (claws forward), the landing stage (dock) is on the +Z flank.
//   About 300 long from claw tips to the hind legs, about 340 across the leg span, the keep's spire about 150 above the water,
//   feet on a floor at y = -45. The caller scales the group.
//   opts.material(kind, material): called once for each material made here ('body', 'cloth', 'glow'); what it returns is used.
//   update(dt, s), every field optional: s.time; s.speed (world units a second: the step cycle runs on distance walked, read
//   through group.scale, so planted feet do not slide); s.step(lx, lz) is called when a leg comes down (model units);
//   s.night 0..1; s.hail 0..1 (the dock-side claw lifts and waves, eye stalks turn toward s.faceYaw);
//   s.faceYaw is a rotation.y in the model's own frame: toward (cos faceYaw, 0, -sin faceYaw); s.wind [x, z] in world axes.
//   It returns the roll (radians, about the model's X axis) the caller should give the whole group for the sway of the walk.
// It behaves by itself from the speed it is given: at rest it sits crouched, facing +X, dock on +Z; given speed it stands up,
// turns a quarter (the yaw is inside the group) and walks sideways in bouts with dead stops; info().state names what it does.
// Four meshes, all carrying the body's matrix: everything rigid, everything jointed (legs, claws, eyes, crane hook, smoke:
// one buffer, each vertex tied to a part whose matrix is set each frame), the cloth, and what glows.
(() => {
  'use strict';
  const TAU = Math.PI * 2, PI = Math.PI, RAD = PI / 180;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const ease = t => t * t * (3 - 2 * t);
  const smooth = (a, b, v) => ease(clamp((v - a) / (b - a), 0, 1));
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
  const spline = (pts, n) => {
    const out = [], m = pts.length - 1;
    for (let i = 0; i <= n; i++) {
      const u = i / n * m, k = Math.min(m - 1, Math.floor(u)), f = u - k, p0 = pts[Math.max(0, k - 1)], p1 = pts[k], p2 = pts[k + 1], p3 = pts[Math.min(m, k + 2)];
      out.push([0, 1, 2].map(c => .5 * (2 * p1[c] + (-p0[c] + p2[c]) * f + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * f * f + (-p0[c] + 3 * p1[c] - 3 * p2[c] + p3[c]) * f * f * f)));
    }
    return out;
  };

  const C = {
    shell: '#d8b684', shellLt: '#efdfb8', shellDk: '#b98a5c', rust: '#b9603a', rustDk: '#8a4028', joint: '#7a4a32', belly: '#eadfc4', tip: '#3a2a26', wet: '#5a4a44', sea: '#2c4c5e',
    moss: '#5c8a44', mossLt: '#8ab45a', ivy: '#3f7a3c', barnacle: '#e6dfcc', stone: '#b3a690', stoneLt: '#d2c6aa', stoneDk: '#8b8072', cobble: '#bfae8c', grass: '#8aa857',
    plaster: '#f0e2be', plasterDk: '#d9c498', timber: '#5b3a25', wood: '#8a5f3c', woodLt: '#b9793f', roofA: '#b5472e', roofB: '#9a3a26', roofC: '#c4623a', slate: '#6f6a7c',
    red: '#c8452f', teal: '#2f8f8a', ochre: '#e2b23c', cream: '#f1e2bd', indigo: '#2b3566', brass: '#dba63a', iron: '#34363d', tar: '#2b2422', rope: '#cdb078',
    lamp: '#ffc864', ember: '#ff8a2e', window: '#ffd98a', smoke: '#ece6da', eye: '#1c1a20',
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
    const q = new T.Quaternion(), eu = new T.Euler(), va = new T.Vector3(), vb = new T.Vector3(), vc = new T.Vector3(), UP = new T.Vector3(0, 1, 0), ONE = new T.Vector3(1, 1, 1), inv = new T.Matrix4();

    // ---- parts: a part is a pivot given in model space at rest; rest rotation is none, so a vertex is stored as (p - pivot) ----
    const parts = [];
    const part = (parent, px = 0, py = 0, pz = 0) => {
      const p = { id: parts.length, parent: parent || null, px, py, pz, ox: px - (parent ? parent.px : 0), oy: py - (parent ? parent.py : 0), oz: pz - (parent ? parent.pz : 0), m: new T.Matrix4(), w: new T.Matrix4() };
      p.m.makeTranslation(p.ox, p.oy, p.oz); parts.push(p); return p;
    };
    const pose = (p, rx, ry, rz, dx, dy, dz, s) => { if (s === undefined) s = 1; q.setFromEuler(eu.set(rx, ry, rz, 'YXZ')); p.m.compose(va.set(p.ox + (dx || 0), p.oy + (dy || 0), p.oz + (dz || 0)), q, vb.set(s, s, s)); };
    // w is the part's matrix in the body's frame: the body itself is identity there, and all four meshes carry the body's matrix.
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
    // Everything built inside is placed by this transform (rigid and glow bags alike).
    const place = (x, y, z, ry, fn) => { const M = new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(0, ry, 0)), new T.Vector3(1, 1, 1)), a = S.base, e = G.base; S.base = G.base = M; fn(); S.base = a; G.base = e; };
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

    const K3 = [[C.red, C.teal, C.ochre], [C.teal, C.red, C.ochre], [C.red, C.indigo, C.ochre]][seed % 3], K = { a: K3[0], b: K3[1], c: K3[2] };
    const SHELL = mix(C.shell, C.rust, rnd() * .12);
    const shellAt = (x, y, z, k) => {
      const n = noise(x * .035 + 5, y * .05, z * .035), n2 = noise(x * .11, y * .11 + 7, z * .11);
      let c = mix(SHELL, C.shellLt, smooth(.35, .75, n2) * .6);
      c = mix(c, C.rust, smooth(.5, .7, n) * .7);
      if (k) c = shade(c, k);
      if (y < 12) c = mix(c, C.wet, smooth(12, 2, y) * .6);
      if (y < 0) c = mix(c, C.sea, smooth(0, -40, y) * .65);
      return c;
    };
    const lantern = (B, x, y, z, s, tone) => { B.cone(1.1 * s, 1 * s, 5, C.tar, x, y + .6 * s, z); G.orb(s, (cx, cy) => Math.abs(cy) < .3 ? mix(tone, '#ffffff', .38) : tone, x, y - .9 * s, z, 1, 1.25, 1); };

    // ================= THE CRAB =================
    // Carapace: broad, widest ahead of the middle, a rough toothed rim, a flat crown for the town. Top of the crown is y = T0.
    const T0 = 45, NS = 32;
    const outline = (a, k) => { const c = Math.cos(a), s = Math.sin(a); return [(90 * spow(c, .78) - 4) * k, 120 * spow(s, .62) * (1 - .17 * Math.max(0, -c)) * k]; };
    {
      const level = (k, y, rough) => { const r = []; for (let j = 0; j < NS; j++) { const a = j / NS * TAU, kk = k * (rough ? (j % 2 ? 1.035 : .965) : 1), p = outline(a, kk); r.push([p[0], y + (rough && j % 2 ? 2 : 0), p[1]]); } return r; };
      const rings = [level(.5, 5), level(.9, 11), level(1, 23, true), level(.97, 32), level(.91, 40), level(.86, T0)];
      S.skin(rings, (i, j, x, y, z) => i === 0 ? mix(C.belly, C.wet, .3) : i === 1 ? mix(C.belly, SHELL, .4) : i === 2 ? shellAt(x, y, z, j % 2 ? .82 : .95) : shellAt(x, y, z, i === 4 ? 1.06 : 1));
      S.fan(rings[0], mix(C.belly, C.wet, .4), [0, 4, 0]); S.fan(rings[5], C.cobble, [0, T0 + .6, 0]);
      // Teeth along the front rim, knobs along the rest, moss and barnacles where the sea reaches.
      for (let j = 0; j < NS; j++) {
        const a = (j + .5) / NS * TAU, p = outline(a, 1.0), o = outline(a, 1.1), front = Math.cos(a) > .25;
        if (front && j % 2 === 0) S.rod([p[0], 24, p[1]], [o[0] + 4, 27, o[1] * 1.02], 6.5, shellAt(p[0], 30, p[1], .9), 4, .8);
        else if (j % 3 === 0) S.orb(6 + rnd() * 3, shellAt(p[0], 30, p[1], 1.08), p[0] * .97, 27, p[1] * .97, 1, .6, 1);
        if (rnd() > .55) { const m = outline(a + .05, .99); S.orb(5 + rnd() * 4, rnd() > .5 ? C.moss : C.mossLt, m[0], 19 + rnd() * 8, m[1], 1, .5, 1); }
        if (rnd() > .5) { const m = outline(a - .04, .96); S.rod([m[0], 13, m[1]], [m[0] * 1.03, 12, m[1] * 1.03], 3, C.barnacle, 5, 1.3, true); }
      }
      // Face: mouth plates and two short feelers.
      for (const s of [1, -1]) { S.box(7, 12, 9, mix(SHELL, C.joint, .5), 86, 13, s * 6, 0, 0, .15); S.rod([84, 22, s * 9], [104, 30, s * 15], 1.4, C.joint, 4, .5); }
    }

    // Walking legs: four pairs. Each is two parts aimed every frame by a two-bone reach from the shell to a foot planted on the bed.
    const FLOOR = -45, STRIDE = 40, LIFT = 17;
    const LEGS = [];
    [[58, 108, 150], [24, 64, 170], [-24, -64, 170], [-58, -112, 150]].forEach(([rx, fx, fz], i) => { for (const s of [1, -1]) LEGS.push({ s, rx, ry: 17, rz: s * (i === 0 || i === 3 ? 92 : 106), fx, fz: s * fz, ph: (i + (s > 0 ? 0 : 1)) % 2 ? .5 : 0, k: [0, 0, 0], ud: new T.Vector3(), ld: new T.Vector3(), ur: new T.Vector3(), lr: new T.Vector3(), was: -1 }); });
    const reach = (L, fx, fy, fz) => {
      const dx = fx - L.rx, dy = fy - L.ry, dz = fz - L.rz, len = Math.hypot(dx, dy, dz) || 1, d = clamp(len, L.tot * .35, L.tot * .995), ux = dx / len, uy = dy / len, uz = dz / len;
      let nx = -ux * uy, ny = 1.15 - uy * uy, nz = L.s * .3 - uz * uy; const nl = Math.hypot(nx, ny, nz) || 1; nx /= nl; ny /= nl; nz /= nl;
      const a = (L.l1 * L.l1 - L.l2 * L.l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, L.l1 * L.l1 - a * a));
      L.k[0] = L.rx + ux * a + nx * h; L.k[1] = L.ry + uy * a + ny * h; L.k[2] = L.rz + uz * a + nz * h;
      L.ud.set(L.k[0] - L.rx, L.k[1] - L.ry, L.k[2] - L.rz).normalize(); L.ld.set(L.rx + ux * d - L.k[0], L.ry + uy * d - L.k[1], L.rz + uz * d - L.k[2]).normalize();
    };
    const aim = (p, x, y, z, rest, dir) => p.m.compose(va.set(x - body.px, y - body.py, z - body.pz), q.setFromUnitVectors(rest, dir), ONE);
    for (const L of LEGS) {
      const d0 = Math.hypot(L.fx - L.rx, FLOOR - L.ry, L.fz - L.rz); L.tot = d0 / .7; L.l1 = L.tot * .43; L.l2 = L.tot * .57;
      reach(L, L.fx, FLOOR, L.fz); L.ur.copy(L.ud); L.lr.copy(L.ld);
      const R = [L.rx, L.ry, L.rz], Kn = L.k.slice(), F = [Kn[0] + L.ld.x * L.l2, Kn[1] + L.ld.y * L.l2, Kn[2] + L.ld.z * L.l2], at = (a, e, t) => [lerp(a[0], e[0], t), lerp(a[1], e[1], t), lerp(a[2], e[2], t)];
      L.upper = part(body, R[0], R[1], R[2]); L.lower = part(body, Kn[0], Kn[1], Kn[2]);
      on(L.upper, () => {
        D.orb(13, shellAt(R[0], 30, R[2], .9), R[0], R[1], R[2], 1, .8, 1);
        D.rod(R, at(R, Kn, .62), 10.5, shellAt(R[0], 30, R[2], 1), 5, 12.5); D.rod(at(R, Kn, .6), Kn, 12.5, shellAt(Kn[0], 30, Kn[2], 1.06), 5, 9);
        D.rod(at(R, Kn, .56), at(R, Kn, .66), 13.4, C.joint, 5, 13.4, true);
      });
      on(L.lower, () => {
        D.orb(11, C.joint, Kn[0], Kn[1], Kn[2]);
        D.rod(Kn, at(Kn, F, .3), 9.5, shellAt(Kn[0], 30, Kn[2], 1.04), 5, 10.5); D.rod(at(Kn, F, .3), at(Kn, F, .62), 10.5, (x, y) => y > 0 ? mix(SHELL, C.wet, .45) : shellAt(Kn[0], 30, Kn[2], .9), 5, 7);
        D.rod(at(Kn, F, .6), F, 7, mix(C.tip, C.sea, .35), 5, 1); D.rod(at(Kn, F, .27), at(Kn, F, .34), 11.4, C.joint, 5, 11.4, true);
        for (let k = 0; k < 2; k++) { const p = at(Kn, F, .36 + k * .1 + rnd() * .05); D.orb(4 + rnd() * 2, k ? C.moss : C.barnacle, p[0] + (rnd() - .5) * 12, p[1], p[2] + L.s * 6, 1, .6, 1); }
      });
    }

    // Claws: held forward and low. Arm, then the hand with its fixed blade, then the moving blade. The dock-side claw greets.
    const claws = [];
    for (const s of [1, -1]) {
      const R = [66, 16, 60 * s], E = [108, 24, 100 * s], H = [154, 17, 66 * s], Tp = [196, 13, 30 * s];
      const arm = part(body, R[0], R[1], R[2]), hand = part(arm, E[0], E[1], E[2]), blade = part(hand, H[0] - 4, H[1] + 3, H[2] + 10 * s);
      const flat = (a, axis) => axis ? .72 : 1.2;
      on(arm, () => { D.orb(14, shellAt(R[0], 30, R[2], .92), R[0], R[1], R[2]); D.rod(R, E, 12, shellAt(80, 30, R[2], 1), 6, 14.5); D.orb(15.5, C.joint, E[0], E[1], E[2], 1, .85, 1); });
      on(hand, () => {
        const palm = spline([E, [(E[0] + H[0]) / 2 + 6, 22, (E[2] + H[2]) / 2 + 9 * s], H], 4);
        tube(D, palm, i => [15, 21, 23, 21, 17][i], 6, (i, j, x, y, z) => shellAt(x, 30, z, j === 1 || j === 4 ? .86 : 1.04), { shape: flat });
        const fixed = spline([H, [(H[0] + Tp[0]) / 2 - 2, 14, (H[2] + Tp[2]) / 2 - 7 * s], Tp], 4);
        const rings = tube(D, fixed, i => [15, 12, 9, 5.5, 1.4][i], 5, (i, j, x, y, z) => i >= 2 ? mix(C.tip, C.rustDk, .25) : mix(shellAt(x, 30, z, 1), C.rustDk, i * .3), { shape: (a, axis) => axis ? .7 : 1 });
        D.fan(rings[4], C.tip, Tp);
        for (let k = 0; k < 3; k++) D.orb(5 + k, shellAt(E[0], 30, E[2], 1.1), lerp(E[0], H[0], .25 + k * .25), 30, lerp(E[2], H[2], .25 + k * .25) + 9 * s, 1, .6, 1);
      });
      on(blade, () => {
        const mov = spline([[H[0] - 4, H[1] + 3, H[2] + 10 * s], [(H[0] + Tp[0]) / 2 + 6, 17, (H[2] + Tp[2]) / 2 + 14 * s], [Tp[0] + 2, 14, Tp[2] + 9 * s]], 4);
        const rings = tube(D, mov, i => [12, 10.5, 8, 5, 1.3][i], 5, (i, j, x, y, z) => i >= 2 ? mix(C.tip, C.rustDk, .2) : mix(shellAt(x, 30, z, 1.05), C.rustDk, i * .3), { shape: (a, axis) => axis ? .7 : 1 });
        D.fan(rings[4], C.tip, mov[4]); D.fan(rings[0], C.joint, mov[0]);
      });
      claws.push({ s, arm, hand, blade });
    }

    // Eyes on stalks.
    const eyes = [1, -1].map(s => { const p = part(body, 84, 27, 17 * s); on(p, () => { D.rod([84, 27, 17 * s], [88, 43, 19 * s], 2.6, mix(SHELL, C.joint, .3), 5, 2); D.orb(5.2, C.eye, 89, 46, 19 * s, 1, 1.15, 1); G.orb(1.2, '#fff6d8', 92.6, 48, 20.5 * s); }); return p; });

    // ================= THE TOWN =================
    const ROOFS = [C.roofA, C.roofB, C.roofC, C.roofA, C.roofB, C.slate];
    // A half-timbered house: stone below, a jettied plaster storey, a tiled gable. It faces local +z; windows glow.
    const house = (x, y, z, w, d, h, ry, o) => place(x, y, z, ry, () => {
      o = o || {}; const h1 = h * .46, h2 = h - h1, rh = o.rh || w * .42 + 2, roof = o.roof || ROOFS[Math.floor(rnd() * ROOFS.length)], wall = o.wall || (rnd() > .4 ? C.plaster : C.plasterDk), hw = w / 2 + 1, hd = d / 2 + 1, ov = 1.8;
      S.box(w, h1, d, o.base || C.stoneLt, 0, h1 / 2, 0); S.box(w + 2, h2, d + 2, wall, 0, h1 + h2 / 2, 0); S.box(w + 2.6, 1.1, d + 2.6, C.timber, 0, h1, 0);
      const A = [-hw - ov, h, hd + ov], B = [hw + ov, h, hd + ov], Cc = [hw + ov, h, -hd - ov], Dd = [-hw - ov, h, -hd - ov], R0 = [-hw - ov, h + rh, 0], R1 = [hw + ov, h + rh, 0];
      S.quad(A, B, R1, R0, roof); S.quad(Cc, Dd, R0, R1, mix(roof, '#000000', .14)); S.tri([-hw, h, hd], [-hw, h, -hd], [-hw, h + rh - 1, 0], wall); S.tri([hw, h, hd], [hw, h, -hd], [hw, h + rh - 1, 0], wall);
      const wy = h1 + h2 * .5, n = w > 13 ? 3 : 2;
      for (let k = 0; k < n; k++) { const wx = (k - (n - 1) / 2) * (w / n); G.quad([wx - 1.5, wy - 1.9, hd + .15], [wx + 1.5, wy - 1.9, hd + .15], [wx + 1.5, wy + 1.9, hd + .15], [wx - 1.5, wy + 1.9, hd + .15], k % 2 ? C.window : mix(C.window, C.ember, .3)); }
      if (o.door !== false) S.quad([-1.8, 0, d / 2 + .15], [1.8, 0, d / 2 + .15], [1.8, h1 * .8, d / 2 + .15], [-1.8, h1 * .8, d / 2 + .15], C.timber);
      if (o.chimney) S.box(2.6, rh + 4, 2.6, C.stoneDk, hw * .5, h + rh * .5 + 1, -hd * .3);
    });
    // A round tower with a corbelled head and a cone roof.
    const tower = (x, y, z, r, h, rh, roof, n = 10) => {
      S.cyl(r * .93, r, h, n, (cx, cy) => cy > h * .34 ? C.stoneLt : cy < -h * .3 ? C.stoneDk : C.stone, x, y + h / 2, z, 0, 0, 0, true);
      S.cyl(r * 1.14, r * .95, 3.4, n, C.stoneLt, x, y + h + 1.2, z, 0, 0, 0, true);
      S.cone(r * 1.34, rh, n, (cx, cy, cz) => Math.atan2(cz, cx) * 3 % 2 > 0 ? roof : mix(roof, '#000000', .12), x, y + h + 2.8 + rh / 2, z);
      S.rod([x, y + h + rh + 2, z], [x, y + h + rh + 11, z], .6, C.brass, 4, .3, true);
      for (let k = 0; k < 3; k++) { const a = k * 2.1 + r, wx = x + Math.cos(a) * r * .97, wz = z + Math.sin(a) * r * .97, wy = y + h * (.5 + k * .14); G.box(2, 4.4, 1, C.window, wx, wy, wz, 0, PI / 2 - a); }
      return [x, y + h + rh + 11, z];
    };
    const FLAGS = [];
    {
      // Cobbled ground, the curtain wall with merlons and buttresses, four wall towers, the gatehouse toward the dock.
      const WX = 71, WZ = 97, NW = 28, wp = (i, k, y) => { const a = i / NW * TAU, c = Math.cos(a), s = Math.sin(a); return [c * WX * k * (1 - .1 * Math.max(0, -c) * Math.abs(s)), y, s * WZ * k * (1 - .15 * Math.max(0, -c))]; };
      for (let i = 0; i < NW; i++) {
        const mid = (i + .5) / NW * TAU, gate = Math.abs(wrap(mid - PI / 2)) < .2;
        if (gate) continue;
        const a0 = wp(i, 1, T0 - 3), a1 = wp(i + 1, 1, T0 - 3), b0 = wp(i, 1, T0 + 13), b1 = wp(i + 1, 1, T0 + 13), c0 = wp(i, .93, T0 + 13), c1 = wp(i + 1, .93, T0 + 13), d0 = wp(i, .93, T0), d1 = wp(i + 1, .93, T0), tone = i % 2 ? C.stone : C.stoneLt;
        S.quad(a0, a1, b1, b0, tone); S.quad(b0, b1, c1, c0, C.stoneDk); S.quad(c0, c1, d1, d0, mix(tone, '#000000', .18));
        const m = wp(i + .5, .985, T0 + 15); S.box(5.5, 4.4, 2.4, C.stoneLt, m[0], m[1], m[2], 0, -mid + PI / 2 + PI / 2);
        if (i % 3 === 1) { const f = wp(i + .5, 1.06, T0 - 6), t = wp(i + .5, 1, T0 + 8); S.rod(f, t, 4.4, C.stoneDk, 4, 2.2); }
        if (i % 4 === 2) { const v = wp(i + .5, 1.012, T0 + 5); S.orb(6 + rnd() * 3, rnd() > .5 ? C.ivy : C.moss, v[0], v[1] + rnd() * 3, v[2], 1, 1.2, .5); }
      }
      for (const i of [3.4, 10.6, 17.4, 24.6]) { const p = wp(i, .97, T0 - 2); FLAGS.push(tower(p[0], p[1], p[2], 9.5, 30, 18, i > 12 ? C.roofB : C.roofA, 8)); }
      for (const s of [1, -1]) tower(s * 11.5, T0 - 2, WZ - 1, 7.4, 28, 15, C.roofA, 8);
      S.box(16, 9, 7, C.stoneLt, 0, T0 + 18, WZ - 1); S.box(17, 2, 8, C.timber, 0, T0 + 13, WZ - 1); S.quad([-4.5, T0, WZ + 2.2], [4.5, T0, WZ + 2.2], [4.5, T0 + 11, WZ + 2.2], [-4.5, T0 + 11, WZ + 2.2], C.timber);
      for (const s of [1, -1]) lantern(S, s * 5.5, T0 + 10.5, WZ + 5, 1.7, C.lamp);
      house(0, T0 + 22.5, WZ - 1, 14, 6, 8, 0, { roof: C.roofB, door: false, base: C.plaster });
      // Houses crowded inside the wall, gables to the rim.
      for (let i = 0; i < 20; i++) {
        const a = (i + .5) / 20 * TAU; if (Math.abs(wrap(a - PI / 2)) < .2) continue;
        const p = wp(a / TAU * NW, .77, T0), w = 15 + rnd() * 6, h = 17 + rnd() * 9;
        house(p[0], T0, p[2], w, 12 + rnd() * 4, h, -a + PI / 2, { chimney: i % 3 === 0 });
      }
      // The mound and what stands on it: keep, second tower, the hall with the smoking chimney, a few high houses, trees.
      S.geo(new T.CylinderGeometry(1, 1.12, 1, 14, 1, false), (cx, cy) => cy > .49 ? C.grass : cy > 0 ? C.stoneLt : C.stone, -2, T0 + 7, 0, 0, 0, 0, 36, 16, 52);
      const M0 = T0 + 16;
      const keepTop = tower(-8, M0, -10, 19, 58, 36, C.red, 12); FLAGS.push(keepTop);
      S.cyl(23, 21, 5, 12, C.stoneDk, -8, M0 + 2, -10, 0, 0, 0, true);
      for (let k = 0; k < 6; k++) { const a = k / 6 * TAU + .3; G.box(3, 6.4, 1, C.window, -8 + Math.cos(a) * 18.3, M0 + 32 + (k % 2) * 11, -10 + Math.sin(a) * 18.3, 0, PI / 2 - a); }
      FLAGS.push(tower(10, M0, 31, 12.5, 40, 24, C.roofA, 10));
      house(17, M0, -27, 21, 14, 21, .5, { chimney: true, roof: C.roofB, rh: 12 });
      house(-20, M0, 26, 15, 12, 16, -.6, { roof: C.roofC }); house(20, M0, 6, 13, 11, 14, 1.3, { roof: C.slate }); house(-24, M0, -38, 14, 11, 13, 2.6, {});
      for (const [x, z, r] of [[-30, 2, 8], [26, 20, 6.5], [4, -45, 7]]) { S.rod([x, M0, z], [x, M0 + 9, z], 1.3, C.timber, 4, .8, true); S.orb(r, C.ivy, x, M0 + 12, z, 1, .9, 1); S.orb(r * .7, C.mossLt, x + 2, M0 + 16, z - 1); }
      for (const [a, y, r] of [[.4, 12, 8], [2.3, 22, 7], [4.4, 9, 9], [5.5, 30, 6]]) S.orb(r, a > 3 ? C.ivy : C.moss, -8 + Math.cos(a) * 19, M0 + y, -10 + Math.sin(a) * 19, .6 + Math.abs(Math.sin(a)) * .5, 1.4, .6 + Math.abs(Math.cos(a)) * .5);
      // Scaffolds hung over the rim with a hut on each.
      for (const [a, ry] of [[.42, 0], [2.5, 0], [-.5, 0], [-2.2, 0], [1.05, 0]]) {
        const p = outline(a, .98), o = outline(a, 1.1), yaw = -a + PI / 2;
        place(o[0], 30, o[1], yaw, () => { S.box(24, 1.6, 17, C.wood, 0, 0, 0); for (const sx of [-10, 10]) { S.rod([sx, 0, 7], [sx * .8, -14, -8], 1.2, C.timber, 4, 1, true); S.rod([sx, 0, 8], [sx, 7, 8], .8, C.timber, 4, .8, true); } S.rod([-11, 7, 8], [11, 7, 8], .7, C.wood, 4, .7, true); });
        house(o[0], 30.8, o[1], 15, 11, 13, yaw, { roof: ROOFS[Math.floor(rnd() * 3)], base: C.wood });
        S.rod([p[0], 34, p[1]], [o[0], 31, o[1]], 1.2, C.timber, 4, 1.2, true);
      }
    }
    const CHIMNEY = [23, T0 + 16 + 40, -30];

    // Down the +Z flank: a gangway from the gate over the rim, a scaffold stair, and the landing stage with crane, lantern and mooring post.
    const DOCK = [0, 3, 176];
    const crate = (x, y, z, s, turn, tone) => { S.box(s, s * .8, s, tone, x, y + s * .4, z, 0, turn); S.box(s * 1.07, s * .12, s * 1.07, mix(tone, '#000000', .3), x, y + s * .4, z, 0, turn); };
    const hook = part(body, 17, 37, 171);
    {
      const way = [[0, T0, 99], [0, 37, 117], [0, 28, 130], [0, 4, 152]];
      for (let k = 0; k < 3; k++) { const a = way[k], e = way[k + 1]; S.quad([-5, a[1], a[2]], [5, a[1], a[2]], [5, e[1], e[2]], [-5, e[1], e[2]], k % 2 ? C.woodLt : C.wood); for (const s of [-5, 5]) S.rod([s, a[1] + 5, a[2]], [s, e[1] + 5, e[2]], .6, C.rope, 3, .6, true); }
      for (const z of [117, 130]) for (const s of [-6, 6]) S.rod([s, z === 117 ? 37 : 28, z], [s * 1.4, 2, z + 14], 1.3, C.timber, 4, 1.1, true);
      S.rod([-8.4, 14, 121], [8.4, 14, 135], .8, C.timber, 4, .8, true); S.rod([8.4, 14, 121], [-8.4, 14, 135], .8, C.timber, 4, .8, true);
      for (let k = 0; k < 7; k++) S.box(5.9, 1.6, 30, k % 2 ? C.woodLt : C.wood, -18 + k * 6, 2.3, 162);
      S.box(44, 1.4, 1.6, C.timber, 0, 2.2, 146.6); S.box(44, 1.4, 1.6, C.timber, 0, 2.2, 177.4);
      for (const z of [152, 172]) S.cyl(3.6, 3.6, 40, 7, C.wood, 0, 0, z, 0, 0, PI / 2);
      S.cyl(2, 2.2, 13, 7, C.timber, DOCK[0], 8.5, DOCK[2] - 1.5); S.cyl(2.6, 2.6, 1, 7, C.brass, DOCK[0], 15.3, DOCK[2] - 1.5);
      S.rod([-17, 3, 173], [-17, 25, 173], 1, C.timber, 4, .8, true); S.rod([-17, 24, 173], [-12, 24, 173], .6, C.timber, 4, .6, true); lantern(S, -12, 22.4, 173, 3.4, C.lamp);
      // Crane: a mast, a jib, and a crate on the hook.
      S.rod([17, 3, 153], [17, 36, 153], 1.6, C.timber, 5, 1.2, true); S.rod([17, 30, 150], [17, 39, 172], 1.3, C.wood, 4, 1, true); S.rod([17, 36, 153], [17, 37.6, 168], .4, C.rope, 3, .4, true); S.box(5, 5, 5, C.wood, 17, 5.5, 153);
      on(hook, () => { D.rod([17, 37, 171], [17, 20, 171], .35, C.rope, 3, .35, true); D.box(6, 5, 6, C.woodLt, 17, 17, 171, 0, .4); D.box(6.4, .8, 6.4, C.timber, 17, 17, 171, 0, .4); });
      crate(-13, 3, 153, 5.4, .3, C.plasterDk); crate(-12.4, 7.3, 153.4, 3.6, -.2, K.b); crate(9, 3, 150.6, 4.4, .1, C.woodLt); S.cyl(2.6, 2.6, 5.4, 7, C.wood, -6, 5.7, 151);
    }

    // ---- smoke: faceted puffs, each its own part ----
    const smoke = [], NSM = 6;
    for (let i = 0; i < NSM; i++) { const p = part(body, 0, 0, 0); on(p, () => D.orb(1, (x, y) => y > .3 ? mix(C.smoke, '#ffffff', .3) : y > -.35 ? C.smoke : mix(C.smoke, '#3a4a5a', .25), 0, 0, 0, 1, .85, 1)); smoke.push(p); }

    // ---- cloth: grids whose nodes are placed afresh each frame by the piece's own rule ----
    const env = { time: 0, dt: 0, ax: -1, az: 0, blow: .5, gait: 0 };
    const cloths = [];
    const cloth = o => {
      const nu = o.nu, nv = o.nv, piece = { on: body, ...o, nodes: new Float32Array((nu + 1) * (nv + 1) * 3), tris: [], cols: [] };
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
    FLAGS.forEach((p, k) => { const big = k === 4, tone = [K.a, K.b, K.c, K.a, K.a, K.b][k], trim = [C.cream, K.c, K.a, K.b, K.c, C.cream][k]; flag({ a: [p[0], p[1] - .5, p[2]], b: [p[0], p[1] - (big ? 11 : 6.5), p[2]], len: big ? 34 : 18, nu: big ? 7 : 5, nv: 2, taper: big ? .6 : .4, tone: (u, v, i) => i === 1 ? trim : tone }); });
    // Long banners down the keep and beside the gate, bunting over the landing.
    for (const [a, tone] of [[1.25, K.a], [1.85, K.b]]) { const x = -8 + Math.cos(a) * 19.6, z = -10 + Math.sin(a) * 19.6, tx = -Math.sin(a) * 3.6, tz = Math.cos(a) * 3.6; banner({ a: [x - tx, T0 + 68, z - tz], b: [x + tx, T0 + 68, z + tz], len: 32, nv: 4, taper: .25, sway: .35, dir: [Math.cos(a), Math.sin(a)], tone: (u, v, i, j) => j === 0 ? K.c : tone }); }
    for (const s of [1, -1]) banner({ a: [s * 11.5 - 3, T0 + 24, 104], b: [s * 11.5 + 3, T0 + 24, 104], len: 18, nv: 3, taper: .3, sway: .4, dir: [0, 1], tone: (u, v, i, j) => j === 0 ? C.cream : s > 0 ? K.a : K.b });
    S.line([[-17, 24.5, 173], [0, 21, 175], [17, 37, 170]], .3, C.tar, 3);
    for (let k = 0; k < 6; k++) { const t = (k + .5) / 6, x = lerp(-17, 17, t), y = t < .5 ? lerp(24.5, 21, t * 2) : lerp(21, 37, t * 2 - 1), z = t < .5 ? lerp(173, 175, t * 2) : lerp(175, 170, t * 2 - 1); banner({ a: [x - 2, y, z], b: [x + 2, y, z], len: 5.5, nv: 1, tone: () => [K.a, C.cream, K.b, K.c][k % 4], sway: 1.1 }); }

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
    const bound = new T.Sphere(new T.Vector3(30, 40, 0), 270);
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
    // How it moves, after real crabs: sideways (the body turns a quarter off the way it travels, leading legs reach out and
    // pull, trailing legs push), two sets of four legs taking turns, the shell held level; in bouts with dead stops between;
    // crouched with legs drawn in when it rests, standing up before it moves off, turning on the spot by small steps.
    // The feet are kept where they were put down on the sea bed (the group's travel is taken out of them every frame), and a
    // leg is lifted only on its set's turn, so nothing slides whatever the body does above them.
    const SIDE = -PI / 2, TOL = 8, SWING = .4, STAND = 10;
    const sm = { hail: 0, night: 0, face: 0, wx: -.5, wz: .22, walk: 0, gest: 0, e0: 0, e1: 0 };
    const act = { state: 'rest', h: 0, yaw: 0, yawVel: 0, off: 0, g: 0, still: 9, phase: .02, pour: 0, pourAt: 0, claw: 0 };
    const h2 = [0, 0], seedA = rnd() * 9, seedB = rnd() * 8;
    const homeOf = (L, yaw, spread) => { const x = L.rx + (L.fx - L.rx) * spread, z = L.rz + (L.fz - L.rz) * spread, c = Math.cos(yaw), sn = Math.sin(yaw); h2[0] = x * c + z * sn + act.off; h2[1] = -x * sn + z * c; };
    const plantAll = (yaw, spread) => { for (const L of LEGS) { homeOf(L, yaw, spread); L.gx = h2[0]; L.gz = h2[1]; L.up = false; L.f = 0; L.sx = L.gx; L.sz = L.gz; L.was = fract(act.phase + L.ph); } };
    plantAll(0, .8);
    let clock = 0, first = true, smokeClock = rnd();
    function update(dt, s) {
      s = s || {}; dt = clamp(+dt || 0, 0, .1);
      const t = Number.isFinite(s.time) ? s.time : clock + dt; clock = t;
      const snap = first, k = r => snap ? 1 : 1 - Math.exp(-dt * r); first = false;
      const speed = clamp(+s.speed || 0, 0, 80), sc = group.scale.x || 1, v = speed / sc, moving = speed > .15, onStep = typeof s.step === 'function' ? s.step : null;
      sm.hail += (clamp(+s.hail || 0, 0, 1) - sm.hail) * k(2.2); sm.night += (clamp(+s.night || 0, 0, 1) - sm.night) * k(3);
      if (Number.isFinite(s.faceYaw)) sm.face += wrap(s.faceYaw - sm.face) * k(2.5);
      const hail = sm.hail;

      // What it is doing.
      if (snap) { act.h = moving ? 1 : 0; act.yaw = moving ? SIDE : 0; act.yawVel = 0; act.off = 0; act.g = moving ? 1 : 0; act.still = moving ? 0 : 9; plantAll(act.yaw, moving ? 1 : .8); }
      let yawT = act.yaw, gT = 0;
      if (moving) {
        act.still = 0;
        if (act.h < 1) { if (act.state !== 'rise') { act.pour = 1.7; act.pourAt = 0; } act.state = 'rise'; act.h = Math.min(1, act.h + dt / 1.5); }
        else {
          yawT = SIDE;
          const u = t / 9 + seedA, n = Math.floor(u), held = fract(u) > 1 - (2 + 1.6 * hash(n, seed, 3)) / 9 && act.off > -26;
          act.state = held ? 'pause' : Math.abs(act.yaw - SIDE) > .2 ? 'pivot' : 'walk'; gT = held ? 0 : act.off < -1 ? 1.5 : 1; if (held) yawT = act.yaw;
        }
      } else {
        act.still += dt;
        if (act.still > 1) act.off += clamp(-act.off, -5 * dt, 5 * dt);
        if (act.still < 3) act.state = 'pause';
        else { yawT = 0; if (Math.abs(act.yaw) > .03) act.state = 'pivot'; else if (act.h > 0) { act.state = 'settle'; act.h = Math.max(0, act.h - dt / 2.5); } else act.state = sm.gest > .3 ? 'gesture' : 'rest'; }
      }
      act.g += (gT - act.g) * k(3.5);
      act.off = Math.max(-40, act.off + v * (act.g - 1) * dt);
      act.yawVel += (clamp(wrap(yawT - act.yaw) * 1.5, -.24, .24) - act.yawVel) * k(3); act.yaw += act.yawVel * dt;
      const hh = ease(act.h), spread = lerp(.8, 1, hh), ground = v * act.g, walkRate = ground / STRIDE;
      sm.walk += ((walkRate > .01 ? 1 : 0) - sm.walk) * k(2);

      // Wind in the body's frame, less the walk.
      let wx = -.5, wz = .22;
      if (s.wind && Number.isFinite(s.wind[0]) && Number.isFinite(s.wind[1])) { const ry = group.rotation.y, c = Math.cos(ry), sn = Math.sin(ry); wx = s.wind[0] * c - s.wind[1] * sn; wz = s.wind[0] * sn + s.wind[1] * c; }
      sm.wx += (wx - sm.wx) * k(2); sm.wz += (wz - sm.wz) * k(2);
      {
        const gx = sm.wx - ground / 40, gz = sm.wz, c = Math.cos(act.yaw), sn = Math.sin(act.yaw), ax = gx * c - gz * sn, az = gx * sn + gz * c, mag = Math.hypot(ax, az);
        env.time = t; env.dt = dt; env.blow = clamp(mag, 0, 1.3); env.ax = mag > 1e-3 ? ax / mag : -1; env.az = mag > 1e-3 ? az / mag : 0;
      }

      // Which legs need to step.
      let need = false;
      for (let i = 0; i < 8; i++) { const L = LEGS[i]; if (L.up) { need = true; continue; } homeOf(L, act.yaw, spread); L.err = Math.hypot(L.gx - v * dt - h2[0], L.gz - h2[1]); if (L.err > TOL) need = true; }
      const rate = Math.max(walkRate, need ? .8 : 0), swingRate = Math.max(rate / SWING, .75);
      act.phase += rate * dt;
      const lead = rate > 1e-4 ? Math.max(0, .5 * ground * (1 / rate - 1 / swingRate)) : 0, yawLead = act.yaw + act.yawVel * .6;
      const c1 = Math.sin(TAU * act.phase), mv = sm.walk;
      env.gait = c1 * mv * .5;

      // The shell: level, low, a small shift of weight onto the set that stands; breathing when it rests.
      const roll = c1 * .006 * mv;
      pose(body, c1 * .004 * mv + Math.sin(t * .31) * .003, act.yaw, roll + Math.sin(t * .27 + 1) * .003, act.off + Math.sin(t * .23) * 1.5 * (1 - mv), STAND * hh - Math.abs(c1) * .5 * mv + Math.sin(t * .55) * .6, Math.sin(t * .19 + 2) * 1.5 * (1 - mv));
      inv.copy(body.m).invert();
      for (let i = 0; i < 8; i++) {
        const L = LEGS[i], p = fract(act.phase + L.ph); let lift = 0;
        if (!L.up) {
          L.gx -= v * dt;
          if ((p < L.was && (walkRate > .02 || L.err > TOL)) || L.err > 70) { L.up = true; L.f = 0; L.sx = L.gx; L.sz = L.gz; }
        } else {
          L.sx -= v * dt; L.f = Math.min(1, L.f + dt * swingRate);
          homeOf(L, yawLead, spread);
          const tx = h2[0] + lead, tz = h2[1], e = ease(L.f), far = Math.hypot(tx - L.sx, tz - L.sz);
          L.gx = lerp(L.sx, tx, e); L.gz = lerp(L.sz, tz, e); lift = Math.sin(PI * L.f) * LIFT * (.45 + .55 * Math.min(1, far / 40));
          if (L.f >= 1) { L.up = false; if (onStep && far > 4) onStep(L.gx, L.gz); }
        }
        L.was = p;
        vc.set(L.gx, FLOOR + lift, L.gz).applyMatrix4(inv);
        reach(L, vc.x + body.px, vc.y + body.py, vc.z + body.pz);
        aim(L.upper, L.rx, L.ry, L.rz, L.ur, L.ud); aim(L.lower, L.k[0], L.k[1], L.k[2], L.lr, L.ld);
      }
      // Standing up: water pours off the rim.
      if (act.pour > 0) {
        act.pour -= dt; act.pourAt -= dt;
        if (act.pourAt <= 0 && onStep) { act.pourAt = .14; const a = hash(Math.floor(t * 7.1), seed, 9) * TAU, o = outline(a, 1.03), c = Math.cos(act.yaw), sn = Math.sin(act.yaw); onStep(o[0] * c + o[1] * sn + act.off, -o[0] * sn + o[1] * c); }
      }

      // Claws: slow shifting and a snap now and then; when it stands still one claw comes in to the mouth and picks;
      // on a hail the dock-side claw lifts and waves.
      const idle = act.state === 'pause' || act.state === 'rest' || act.state === 'gesture' || act.state === 'settle';
      const gu = t / 8 + seedB, gn = Math.floor(gu), gf = fract(gu) / .42, gNow = idle && gf < 1 && hash(gn, seed, 5) > .3 ? Math.sin(PI * gf) : 0;
      if (sm.gest < .05) act.claw = hash(gn, seed, 6) > .5 ? 1 : 0;
      sm.gest += (Math.min(1, gNow * 1.6) * (1 - hail) - sm.gest) * k(4);
      const su = t / 6.3 + seedA, sf = fract(su) * 6.3, snapNow = sf < .9 && hash(Math.floor(su), seed, 7) > .4 ? Math.sin(PI * sf / .9) : 0;
      for (let i = 0; i < 2; i++) {
        const cl = claws[i], g = cl.s > 0 ? hail : hail * .25, drift = Math.sin(t * .43 + i * 2.2), pick = i === act.claw ? sm.gest : 0, tuck = (1 - hh) * .12;
        pose(cl.arm, 0, cl.s * (drift * .05 - g * .28 + pick * .34 + tuck) + c1 * .02 * mv, drift * .03 + g * .5 + pick * .1 + Math.sin(t * .9 + i) * .015);
        pose(cl.hand, cl.s * g * -.25, cl.s * (Math.sin(t * .37 + i) * .07 - g * .35 + g * Math.sin(t * 3.4) * .16 + pick * (.5 + Math.sin(t * 4.2) * .06) + tuck), g * .18 + pick * .12);
        pose(cl.blade, 0, cl.s * -(.06 + (i !== act.claw ? snapNow * .42 : 0) + (.5 + .5 * Math.sin(t * .6 + i * 1.7)) * .12 + g * (.3 + .2 * Math.sin(t * 5)) + pick * (.22 + .2 * Math.sin(t * 6.5))), 0);
      }
      // Eye stalks: each looks about on its own and folds down in a flick now and then; on a hail both turn to the caller.
      const look = clamp(wrap(sm.face - act.yaw), -1.1, 1.1) * hail;
      for (let i = 0; i < 2; i++) {
        const u = t / (2.7 + i * 1.3) + i * .37 + seedB, n = Math.floor(u), f = fract(u), dip = f < .1 ? Math.sin(PI * f / .1) : 0, want = (hash(n, i, 5) - .5) * 1.5 * (1 - hail) + look * .8;
        const key = i ? 'e1' : 'e0'; sm[key] += (want - sm[key]) * k(7);
        pose(eyes[i], -look * .25 + (hash(n, i, 8) - .5) * .25 * (1 - hail), sm[key], -dip * 1.15 - Math.abs(look) * .1 + (hash(n, i, 11) - .5) * .15);
      }
      pose(hook, Math.sin(t * 1.1) * .06 + c1 * .05 * mv, 0, Math.sin(t * .8 + 1) * .05 + act.yawVel * .4);

      smokeClock += dt * .15;
      for (let i = 0; i < NSM; i++) {
        const a = fract(smokeClock + i / NSM), size = 4.2 * (.45 + a * 1.9) * Math.sqrt(Math.sin(PI * Math.min(1, a * 1.06)));
        pose(smoke[i], a * 2 + i, a * 3 + i * 2, 0, CHIMNEY[0] + env.ax * a * a * 36 * env.blow + Math.sin(i * 2.3 + t) * 1.1, CHIMNEY[1] + a * 36, CHIMNEY[2] + env.az * a * a * 36 * env.blow + Math.cos(i * 1.7 + t * .8) * 1.1, Math.max(0, size));
      }
      settle();
      for (let i = 0; i < group.children.length; i++) { const m = group.children[i]; m.matrix.copy(body.m); m.matrixWorldNeedsUpdate = true; }
      D.pump(); G.pump(); blowCloth();
      if (glowMat.color) glowMat.color.setScalar(lerp(.84, 1.28, sm.night));
      return roll;
    }
    function dispose() { for (const m of made) if (m && m.dispose) m.dispose(); made.length = 0; if (group.parent) group.parent.remove(group); }
    update(0, {});
    first = true;
    return { group, length, dock: DOCK.slice(), update, dispose, info: () => ({ state: act.state, yaw: act.yaw, meshes: 4, triangles, length, rigid: S.triangles(), jointed: D.triangles(), glow: G.triangles(), cloth: clothTris, parts: parts.length }) };
  }

  globalThis.HushTrader = { build };
})();
