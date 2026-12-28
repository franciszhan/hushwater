// Hushwater: the friendly wanderers. Five small craft, each with its own person aboard.
// HushFolk.build(T, kind, seed, opts) -> { group, length, update(dt, s), dispose(), info() }
//   kind: 'rival' | 'mapmaker' | 'ferryman' | 'tinker' | 'castaway'
//   Model space: origin amidships at the waterline, bow toward +X, Y up, sizes in game units (the player's boat is about 70 long).
//   s = { time, speed, turn, hail 0..1, faceYaw, wind: [x, z] (world; turned by group.rotation.y), happy 0..1, night 0..1 }, all optional.
//   faceYaw is a rotation.y in the craft's own frame: the person turns toward (cos faceYaw, 0, -sin faceYaw).
//   opts.material(m): every material made here is passed through it and what it returns is used.
//   The craft rocks and bobs inside its own group, so the caller sets only group.position and group.rotation.y.
// A craft is four meshes: everything rigid, everything that moves (limbs, wheels, bells, puffs: one buffer, each vertex
// tied to a part whose matrix is set every frame), all the cloth (a grid blown about on the CPU), and what glows.
(() => {
  'use strict';
  const TAU = Math.PI * 2, PI = Math.PI;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const ease = t => t * t * (3 - 2 * t);
  const step = (a, b, v) => ease(clamp((v - a) / (b - a), 0, 1));
  const fract = v => v - Math.floor(v);
  const wrap = a => { a = (a + PI) % TAU; if (a < 0) a += TAU; return a - PI; };
  const rng = seed => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const pick = (r, list) => list[Math.min(list.length - 1, Math.floor(r() * list.length))];
  const sag = (a, e, drop, n = 6) => { const pts = []; for (let i = 0; i <= n; i++) { const t = i / n; pts.push([lerp(a[0], e[0], t), lerp(a[1], e[1], t) - Math.sin(t * PI) * drop, lerp(a[2], e[2], t)]); } return pts; };

  // The paintbox the folk share. Each craft adds two or three loud colours of its own.
  const C = {
    tar: '#2b2422', ink: '#1f1c22', timber: '#4a3528', wood: '#7b583a', deck: '#b08a5c', pale: '#cfae7c', drift: '#a58a62', iron: '#34363d', steel: '#7a8090',
    bone: '#efe6d2', paper: '#f8f2e0', red: '#c8372d', gold: '#e2b23c', brass: '#d9a53a', copper: '#c0703a', rope: '#cdb078', straw: '#dcc88c', basket: '#b98a4a',
    skin: '#d9a47e', tan: '#b8754c', lamp: '#ffc864', ember: '#ff8a2e', stone: '#8d8a84', indigo: '#2b3566', soot: '#3a3940', leather: '#7a4a2a',
  };
  const REST = [0, 0, 0, 0, 0];

  // ---- the workshop: bags of cut pieces, parts that move, cloth, puffs ---------------------------------------------
  function workshop(T, seed, opts) {
    const rnd = rng(seed * 7919 + 17), jit = rng(seed * 104729 + 3);
    const group = new T.Group(), rock = new T.Group(); group.add(rock);
    const made = [];
    const hexes = new Map(), c0 = new T.Color(), c1 = new T.Color();
    const rgb = hex => { let c = hexes.get(hex); if (!c) { c0.set(hex); c = [c0.r, c0.g, c0.b]; hexes.set(hex, c); } return c; };
    const mix = (a, b, t) => '#' + c0.set(a).lerp(c1.set(b), t).getHexString();
    const q = new T.Quaternion(), eu = new T.Euler(), va = new T.Vector3(), vb = new T.Vector3(), vc = new T.Vector3(), UP = new T.Vector3(0, 1, 0);

    // A part is a pivot. Vertices tied to it are carried by its matrix; a part may hang from another.
    const parts = [];
    const part = parent => {
      const p = { id: parts.length, parent: parent || null, m: new T.Matrix4(), w: new T.Matrix4(),
        pose(x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) { this.m.compose(va.set(x, y, z), q.setFromEuler(eu.set(rx, ry, rz, 'YXZ')), vb.set(sx, sy, sz)); return this; } };
      parts.push(p); return p;
    };
    const root = part();
    // Point a part's Y axis along `dir` from `pos`; or stretch a unit-high piece from a to b.
    const aim = (p, pos, dir, sx = 1, sy = 1, sz = 1) => { vc.set(dir[0], dir[1], dir[2]).normalize(); p.m.compose(va.set(pos[0], pos[1], pos[2]), q.setFromUnitVectors(UP, vc), vb.set(sx, sy, sz)); return p; };
    const span = (p, a, b, thick = 1) => { vc.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); const len = vc.length() || 1e-4; vc.divideScalar(len); p.m.compose(va.set(a[0], a[1], a[2]), q.setFromUnitVectors(UP, vc), vb.set(thick, len, thick)); return p; };

    // A bag gathers cut pieces into one mesh, each face a touch lighter or darker than the next.
    function bag(dynamic) {
      const pos = [], col = [], pid = [], tri = [0, 0, 0, 0, 0, 0, 0, 0, 0];
      const push = (x, y, z, c, k) => { pos.push(x, y, z); col.push(c[0] * k, c[1] * k, c[2] * k); if (dynamic) pid.push(b.part.id); };
      const b = {
        part: root, base: null, jitter: .07, dynamic,
        // A colour may be a rule: it is asked once per face, at the face's centre in the piece's own space.
        put(g, color, M) {
          const src = g.index ? g.toNonIndexed() : g, p = src.attributes.position, fn = typeof color === 'function' ? color : null;
          const world = b.base ? new T.Matrix4().multiplyMatrices(b.base, M) : M;
          for (let i = 0; i + 2 < p.count; i += 3) {
            const k = 1 + (jit() - .5) * 2 * b.jitter; let cx = 0, cy = 0, cz = 0;
            for (let j = 0; j < 3; j++) { va.fromBufferAttribute(p, i + j); cx += va.x / 3; cy += va.y / 3; cz += va.z / 3; va.applyMatrix4(world); tri[j * 3] = va.x; tri[j * 3 + 1] = va.y; tri[j * 3 + 2] = va.z; }
            const c = rgb(fn ? fn(cx, cy, cz) : color);
            for (let j = 0; j < 3; j++) push(tri[j * 3], tri[j * 3 + 1], tri[j * 3 + 2], c, k);
          }
          if (src !== g) src.dispose(); g.dispose();
          return b;
        },
        geo(g, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
          return b.put(g, color, new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(eu.set(rx, ry, rz, 'XYZ')), new T.Vector3(sx, sy, sz)));
        },
        box(w, h, d, color, x, y, z, rx, ry, rz) { return b.geo(new T.BoxGeometry(w, h, d), color, x, y, z, rx, ry, rz); },
        cyl(r0, r1, h, n, color, x, y, z, rx, ry, rz) { return b.geo(new T.CylinderGeometry(r0, r1, h, n, 1), color, x, y, z, rx, ry, rz); },
        cone(r, h, n, color, x, y, z, rx, ry, rz) { return b.geo(new T.ConeGeometry(r, h, n, 1), color, x, y, z, rx, ry, rz); },
        // A faceted ball of radius r; a colour rule sees it as a unit ball.
        orb(r, color, x, y, z, sx = 1, sy = sx, sz = sx, detail = 0) { return b.geo(new T.IcosahedronGeometry(1, detail), color, x, y, z, 0, 0, 0, r * sx, r * sy, r * sz); },
        ring(r, tube, n, color, x, y, z, rx, ry, rz) { return b.geo(new T.TorusGeometry(r, tube, 4, n), color, x, y, z, rx, ry, rz); },
        // A tapered spar from a to e.
        rod(a, e, r, color, n = 5, r2 = r) {
          vb.set(e[0] - a[0], e[1] - a[1], e[2] - a[2]); const len = vb.length(); if (len < 1e-4) return b;
          const M = new T.Matrix4().compose(new T.Vector3((a[0] + e[0]) / 2, (a[1] + e[1]) / 2, (a[2] + e[2]) / 2), new T.Quaternion().setFromUnitVectors(UP, vb.divideScalar(len)), new T.Vector3(1, 1, 1));
          return b.put(new T.CylinderGeometry(r2, r, len, n, 1), color, M);
        },
        line(points, r, color, n = 4) { for (let i = 0; i + 1 < points.length; i++) b.rod(points[i], points[i + 1], r, color, n); return b; },
        // A flat shape cut from a board: points in x,y, thickness along z, centred.
        plate(points, depth, color, x, y, z, rx, ry, rz) {
          const g = new T.ExtrudeGeometry(new T.Shape(points.map(p => new T.Vector2(p[0], p[1]))), { depth, bevelEnabled: false, curveSegments: 1 }); g.translate(0, 0, -depth / 2);
          return b.geo(g, color, x, y, z, rx, ry, rz);
        },
        // The same lying flat: points in x,z, from y0 up to y1.
        slab(points, y0, y1, color) { return b.plate(points, y1 - y0, color, 0, (y0 + y1) / 2, 0, PI / 2, 0, 0); },
        tri(a, e, c, color) { const k = 1 + (jit() - .5) * 2 * b.jitter, cc = rgb(color); for (const p of [a, e, c]) { va.set(p[0], p[1], p[2] || 0); if (b.base) va.applyMatrix4(b.base); push(va.x, va.y, va.z, cc, k); } return b; },
        quad(a, e, c, d, color) { return b.tri(a, e, c, color).tri(a, c, d, color); },
        // Rings of points joined into a skin; colour by ring and by segment.
        skin(rings, color, closed = true) {
          for (let i = 0; i + 1 < rings.length; i++) {
            const A = rings[i], B = rings[i + 1], n = A.length;
            for (let j = 0; j < (closed ? n : n - 1); j++) b.quad(A[j], B[j], B[(j + 1) % n], A[(j + 1) % n], typeof color === 'function' ? color(i, j) : color);
          }
          return b;
        },
        fan(ring, color, centre) {
          const c = centre || ring.reduce((s, p) => [s[0] + p[0] / ring.length, s[1] + p[1] / ring.length, s[2] + p[2] / ring.length], [0, 0, 0]);
          for (let j = 0; j < ring.length; j++) b.tri(c, ring[j], ring[(j + 1) % ring.length], color);
          return b;
        },
        // Everything added inside is placed by this transform.
        within(x, y, z, rx, ry, rz, s, fn) {
          const keep = b.base, M = new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz, 'YXZ')), Array.isArray(s) ? new T.Vector3(...s) : new T.Vector3(s, s, s));
          b.base = keep ? new T.Matrix4().multiplyMatrices(keep, M) : M; fn(); b.base = keep; return b;
        },
        finish(material) {
          if (!pos.length) return null;
          const g = new T.BufferGeometry();
          g.setAttribute('position', new T.BufferAttribute(new Float32Array(pos), 3));
          g.setAttribute('color', new T.BufferAttribute(new Float32Array(col), 3));
          if (dynamic) { b.rest = new Float32Array(pos); b.pid = new Uint16Array(pid); b.attr = g.attributes.position; b.attr.setUsage(T.DynamicDrawUsage); b.pump(); }
          g.computeVertexNormals(); g.computeBoundingSphere();
          made.push(g);
          const mesh = new T.Mesh(g, material); mesh.castShadow = true; mesh.receiveShadow = true; rock.add(mesh); b.object = mesh;
          return mesh;
        },
        pump() {
          const rest = b.rest, id = b.pid, out = b.attr.array;
          for (let i = 0, n = id.length; i < n; i++) {
            const e = parts[id[i]].w.elements, k = i * 3, x = rest[k], y = rest[k + 1], z = rest[k + 2];
            out[k] = e[0] * x + e[4] * y + e[8] * z + e[12]; out[k + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; out[k + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
          }
          b.attr.needsUpdate = true;
        },
        triangles: () => pos.length / 9,
        extent: () => { let lo = Infinity, hi = -Infinity; for (let i = 0; i < pos.length; i += 3) { if (pos[i] < lo) lo = pos[i]; if (pos[i] > hi) hi = pos[i]; } return [lo, hi]; },
      };
      return b;
    }
    const S = bag(false), D = bag(true), G = bag(true);
    G.jitter = .03;
    const on = (p, fn) => { const a = D.part, e = G.part; D.part = G.part = p; fn(); D.part = a; G.part = e; };
    const at = (x, y, z, rx, ry, rz, s, fn) => S.within(x, y, z, rx, ry, rz, s, () => D.within(x, y, z, rx, ry, rz, s, () => G.within(x, y, z, rx, ry, rz, s, fn)));

    // What the craft feels this frame.
    const env = { time: 0, dt: 0, wx: 1, wz: 0, gust: .6, ax: -1, az: 0, blow: .6, speed: 0, turn: 0, hail: 0, happy: 0, night: 0, face: 0, lit: 0 };

    // ---- cloth: a grid whose nodes are placed afresh each frame by the piece's own rule --------------------------------
    const cloths = [];
    const cloth = o => {
      const nu = o.nu, nv = o.nv, piece = { part: root, ...o, nodes: new Float32Array((nu + 1) * (nv + 1) * 3), tris: [], cols: [] };
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
        const u = (i + .5) / nu, v = (j + .5) / nv;
        if (o.skip && o.skip(u, v, i, j)) continue;
        const tone = o.tone ? o.tone(u, v, i, j) : C.bone, n = j * (nu + 1) + i;
        piece.tris.push(n, n + 1, n + nu + 1, n + 1, n + nu + 2, n + nu + 1); piece.cols.push(tone, tone);
      }
      cloths.push(piece); return piece;
    };
    // A flag streams down the apparent wind from its hoist (a at the top, b at the bottom, both in the frame of `on`), limp when there is none.
    const flag = o => {
      const A = [0, 0, 0], B = [0, 0, 0], P0 = o.on || root, ph = o.phase ?? rnd() * 9, wave = o.wave ?? 1, taper = o.taper || 0, len = o.len;
      return cloth({ nu: o.nu || 6, nv: o.nv || 2, tone: o.tone, skip: o.skip,
        before() { va.set(o.a[0], o.a[1], o.a[2]).applyMatrix4(P0.w); A[0] = va.x; A[1] = va.y; A[2] = va.z; va.set(o.b[0], o.b[1], o.b[2]).applyMatrix4(P0.w); B[0] = va.x; B[1] = va.y; B[2] = va.z; },
        at(u, v, out, e) {
          const vv = lerp(v, .5, taper * u), bl = Math.min(1, e.blow), k = len * u, t = e.time;
          const reach = k * (.3 + .7 * bl), drop = k * (1 - bl) * .8 + k * u * .1;
          const w = Math.sin(u * 5.2 - t * (4.5 + 3 * bl) + ph + vv * .9) * k * .16 * wave * (.35 + bl * .65), bob = Math.cos(u * 4.1 - t * 3.7 + ph) * k * .07 * wave;
          out[0] = lerp(A[0], B[0], vv) + e.ax * reach - e.az * w; out[1] = lerp(A[1], B[1], vv) - drop + bob; out[2] = lerp(A[2], B[2], vv) + e.az * reach + e.ax * w;
        } });
    };
    // A strip hangs from the edge a..b and swings with the wind; `zig` folds it like cut paper, `taper` brings it to a point.
    const strip = o => {
      const A = [0, 0, 0], B = [0, 0, 0], P0 = o.on || root, ph = o.phase ?? rnd() * 9, nv = o.nv || 3, len = o.len, sway = o.sway ?? 1, zig = o.zig || 0, taper = o.taper || 0;
      return cloth({ nu: o.nu || 1, nv, tone: o.tone, skip: o.skip,
        before() { va.set(o.a[0], o.a[1], o.a[2]).applyMatrix4(P0.w); A[0] = va.x; A[1] = va.y; A[2] = va.z; va.set(o.b[0], o.b[1], o.b[2]).applyMatrix4(P0.w); B[0] = va.x; B[1] = va.y; B[2] = va.z; },
        at(u, v, out, e) {
          const bl = Math.min(1, e.blow), t = e.time, h = len * v, uu = lerp(u, .5, taper * v) + (zig ? (Math.round(v * nv) % 2 ? zig : -zig) * (v > 0 ? 1 : 0) : 0);
          const th = ((.14 + .55 * bl) * Math.pow(v, .7) + Math.sin(t * 2.3 + ph + v * 1.6) * .2 * (.4 + bl) * v + e.happy * Math.sin(t * 9 + ph) * .5 * v) * sway, fl = Math.sin(t * 5.3 + v * 4 + ph) * h * .07 * (.3 + bl);
          out[0] = lerp(A[0], B[0], uu) + e.ax * Math.sin(th) * h - e.az * fl; out[1] = lerp(A[1], B[1], uu) - Math.cos(th) * h; out[2] = lerp(A[2], B[2], uu) + e.az * Math.sin(th) * h + e.ax * fl;
        } });
    };
    // A sheet held at four corners (c = [p00, p10, p01, p11] in the frame of `on`): it bellies to leeward and its free edges shiver.
    const sheet = o => {
      const [p00, p10, p01, p11] = o.c, ph = o.phase ?? rnd() * 9, belly = o.belly || 0, flap = o.flap ?? .4, sagBy = o.sag || 0;
      const n = new T.Vector3().crossVectors(new T.Vector3(p10[0] - p00[0], p10[1] - p00[1], p10[2] - p00[2]), new T.Vector3(p01[0] - p00[0], p01[1] - p00[1], p01[2] - p00[2])).normalize();
      let side = 0;
      return cloth({ nu: o.nu || 6, nv: o.nv || 6, tone: o.tone, skip: o.skip, part: o.on || root,
        before(e) { const want = clamp((n.x * e.ax + n.z * e.az) * 4, -1, 1) || 1; side = side ? side + (want - side) * Math.min(1, e.dt * 2.5) : want; },
        at(u, v, out, e) {
          const bl = Math.min(1, e.blow), t = e.time, f = Math.sin(PI * u) * Math.pow(Math.sin(PI * v), .8), a = (1 - u) * (1 - v), b2 = u * (1 - v), c2 = (1 - u) * v, d = u * v;
          const push = belly * side * (.3 + .7 * bl) * f + Math.sin(u * 7 + v * 5 - t * 6 + ph) * flap * (1 - f * .7) * (.3 + bl) * (o.pin ? o.pin(u, v) : 1);
          out[0] = p00[0] * a + p10[0] * b2 + p01[0] * c2 + p11[0] * d + n.x * push; out[1] = p00[1] * a + p10[1] * b2 + p01[1] * c2 + p11[1] * d + n.y * push - sagBy * f; out[2] = p00[2] * a + p10[2] * b2 + p01[2] * c2 + p11[2] * d + n.z * push;
        } });
    };
    let clothMesh = null, clothAttr = null;
    const node = [0, 0, 0];
    function blowCloth() {
      if (!clothAttr) return;
      const out = clothAttr.array; let k = 0;
      for (const c of cloths) {
        if (c.before) c.before(env);
        const e = c.part.w.elements, N = c.nodes, nu = c.nu, nv = c.nv;
        for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
          c.at(i / nu, j / nv, node, env, c);
          const x = node[0], y = node[1], z = node[2], n = (j * (nu + 1) + i) * 3;
          N[n] = e[0] * x + e[4] * y + e[8] * z + e[12]; N[n + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; N[n + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
        }
        const tris = c.tris;
        for (let t = 0; t < tris.length; t++) { const n = tris[t] * 3; out[k++] = N[n]; out[k++] = N[n + 1]; out[k++] = N[n + 2]; }
      }
      clothAttr.needsUpdate = true;
    }

    // ---- puffs: smoke, steam, spray ------------------------------------------------------------------------------------
    const plumes = [];
    const plume = o => {
      const puffs = [];
      for (let i = 0; i < o.n; i++) { const p = part().pose(0, 0, 0, 0, 0, 0, 0), tone = mix(o.tone, '#ffffff', rnd() * .2); on(p, () => D.orb(1, (x, y) => y > .3 ? mix(tone, '#ffffff', .3) : y > -.35 ? tone : mix(tone, '#000000', .2), 0, 0, 0, 1, .8 + rnd() * .25, 1, 0)); puffs.push(p); }
      const pl = { rise: 20, drift: 20, size: 2, rate: .2, ...o, puffs, phase: rnd(), clock: 0 }; plumes.push(pl); return pl;
    };
    function puff() {
      const t = env.time;
      for (const pl of plumes) {
        const amount = pl.amount ? pl.amount(env) : 1, n = pl.puffs.length;
        pl.clock += env.dt * (typeof pl.rate === 'function' ? pl.rate(env) : pl.rate);
        for (let i = 0; i < n; i++) {
          const a = fract(pl.clock + i / n + pl.phase), k = pl.size * (.45 + a * 1.7) * Math.sqrt(Math.sin(PI * Math.min(1, a * 1.06))) * amount;
          pl.puffs[i].pose(pl.x + env.ax * a * a * pl.drift + Math.sin(i * 2.3 + t) * pl.size * .22 + (pl.throwX || 0) * a, pl.y + a * pl.rise * (pl.arc ? 4 * (1 - a) : 1), pl.z + env.az * a * a * pl.drift + Math.cos(i * 1.7 + t * .8) * pl.size * .22, a * 2 + i, a * 3 + i * 2, 0, Math.max(0, k));
        }
      }
    }

    // ---- shared carpentry -------------------------------------------------------------------------------------------
    // A hull lofted from stern (t = 0) to bow (t = 1): bottom, wale band, upper strake, cap rail, bulwark and deck in one skin.
    function hull(b, o) {
      const n = o.n || 12, L = o.L, K = o.cols, rings = [], fn = v => typeof v === 'function' ? v : () => v;
      const half = fn(o.half), keel = fn(o.keel), rail = fn(o.rail), deck = fn(o.deck), wale = o.wale ? fn(o.wale) : t => deck(t) * .5 + .3;
      const X = (t, y) => (t - .5) * L + (o.rakeBow || 0) * Math.max(0, y) * step(o.rakeFrom ?? .6, 1, t) - (o.rakeStern || 0) * Math.max(0, y) * step(o.rakeAft ?? .4, 0, t);
      const section = t => {
        const hb = Math.max(.04, half(t)), kd = keel(t), rl = rail(t), dk = Math.min(deck(t), rl - .2), wy = wale(t), ww = o.waleW || 1.4, fl = o.flare ?? 1.08, th = Math.min(o.th || 1, hb * .45);
        return [[0, -kd], [hb * .6, -kd * .84], [hb * .95, -kd * .2], [hb, wy], [hb * lerp(1, fl, .4), wy + ww], [hb * fl, rl], [hb * fl - th, rl], [hb * fl - th, dk], [0, dk]];
      };
      const tones = [K.bottom, K.bottom, K.side, K.wale, K.upper || K.side, K.cap, K.inner, K.deck];
      for (let i = 0; i <= n; i++) { const t = lerp(i / n, .5 - .5 * Math.cos(PI * i / n), o.bunch ?? .35); rings.push({ t, pts: section(t) }); }
      for (const side of [1, -1]) {
        const R = rings.map(r => r.pts.map(([z, y]) => [X(r.t, y), y, z * side]));
        b.skin(R, (i, j) => typeof tones[j] === 'function' ? tones[j](i, (rings[i].t + rings[i + 1].t) / 2, side) : tones[j], false);
      }
      for (const end of [0, n]) {
        const r = rings[end]; if (r.pts[3][0] < .6) continue;
        const outline = [...r.pts.slice(0, 6).map(([z, y]) => [X(r.t, y), y, z]), ...r.pts.slice(1, 6).reverse().map(([z, y]) => [X(r.t, y), y, -z])];
        b.fan(outline, K.transom || (typeof K.side === 'function' ? K.side(end, r.t, 1) : K.side));
      }
      return { X, at: x => { const t = clamp(x / L + .5, 0, 1); return { t, half: half(t) * (o.flare ?? 1.08), deck: deck(t), rail: rail(t) }; } };
    }
    const barrel = (b, x, y, z, r = 2, h = 4.4, tone = C.wood) => { b.cyl(r * .86, r * .86, h, 7, tone, x, y + h / 2, z); b.cyl(r, r, h * .46, 7, mix(tone, '#000000', .12), x, y + h / 2, z); b.cyl(r * 1.04, r * 1.04, .5, 7, C.iron, x, y + h * .26, z); b.cyl(r * 1.04, r * 1.04, .5, 7, C.iron, x, y + h * .74, z); };
    const crate = (b, x, y, z, s = 3.4, turn = 0, tone = C.pale) => { b.box(s, s * .8, s, tone, x, y + s * .4, z, 0, turn); b.box(s * 1.07, .6, s * 1.07, mix(tone, '#000000', .3), x, y + s * .4, z, 0, turn); b.box(s * 1.07, .5, s * 1.07, mix(tone, '#000000', .2), x, y + s * .78, z, 0, turn); };
    // A paper lantern hanging under its pivot: cord, cap, glowing body, foot, tassel.
    const lantern = (p, s, tone = C.lamp, cord = 1, cap = C.ink) => on(p, () => {
      D.rod([0, 0, 0], [0, -cord * s, 0], .16 * s, cap, 4); D.cyl(.55 * s, .8 * s, .5 * s, 6, cap, 0, -(cord + .2) * s, 0);
      G.orb(s, (x, y) => Math.abs(y) < .28 ? mix(tone, '#ffffff', .35) : tone, 0, -(cord + 1.5) * s, 0, 1, 1.25, 1);
      D.cyl(.7 * s, .45 * s, .4 * s, 6, cap, 0, -(cord + 2.8) * s, 0); D.rod([0, -(cord + 3) * s, 0], [0, -(cord + 4.2) * s, 0], .16 * s, C.red, 4);
    });
    // A hipped roof with a low skirt and upturned corners: rings of four corners and four mid points, tiles in bands.
    const roof = (b, x, y, z, w, d, h, over, tone, ridge, curl = 1.5) => b.within(x, y, z, 0, 0, 0, 1, () => {
      const ring = (hw, hd, yy, lift) => [[hw, yy + lift, hd], [0, yy, hd], [-hw, yy + lift, hd], [-hw, yy, 0], [-hw, yy + lift, -hd], [0, yy, -hd], [hw, yy + lift, -hd], [hw, yy, 0]];
      const W = w / 2 + over, Dp = d / 2 + over, rings = [ring(W, Dp, 0, curl), ring(W * .72, Dp * .7, h * .3, curl * .2), ring(W * .46, Dp * .34, h * .74, 0), ring(W * .4, .5, h, 0)];
      b.skin(rings, i => i === 1 ? mix(tone, '#ffffff', .1) : i === 2 ? mix(tone, '#000000', .12) : tone);
      b.fan(rings[0].slice().reverse(), mix(tone, '#000000', .5), [0, .3, 0]);
      b.box(W * .86, 1.3, 1.5, ridge, 0, h + .3, 0);
      for (const k of [-1, 1]) for (const j of [-1, 1]) b.rod([k * W * .42, h + .2, 0], [k * W, curl + .6, j * Dp], .6, ridge, 4, .45);
      for (const k of [-1, 1]) b.cone(1.1, 2.6, 4, ridge, k * W * .44, h + 1.9, 0);
    });

    // ---- people: a jointed figure cut bold enough to read from the masthead ------------------------------------------------
    // Feet at the origin, facing +X. Units are the figure's own (about ten tall); `s` scales them to the world.
    // Arms are [forward, out, bend, twist, sweep]: swing forward, lift sideways, bend the elbow forward, turn, bend it sideways.
    function person(o) {
      const f = { s: o.s || 2.3, hip: o.hip ?? 4, th: o.torso ?? 3.4, w: o.w ?? 1.45, ua: o.upper ?? 2, fa: o.fore ?? 2, x: o.x, y: o.y, z: o.z, yaw: o.yaw || 0 };
      const hr = o.head ?? 1.5, waist = o.waist ?? 1.25, skin = o.skin || C.skin, sleeve = o.sleeve || o.coat;
      f.base = part(o.parent); f.torso = part(f.base); f.head = part(f.torso); f.armR = part(f.torso); f.foreR = part(f.armR); f.armL = part(f.torso); f.foreL = part(f.armL);
      on(f.base, () => {
        if (o.lower) o.lower(D, f);
        else if (o.robe) D.cyl(waist, o.hem ?? 2.3, f.hip, 7, o.robe, 0, f.hip / 2, 0);
        else for (const k of [-1, 1]) { D.rod([0, f.hip, k * .7], [0, .5, k * .85], .7, o.legs || C.ink, 5, .56); D.box(1.8, .7, 1.15, o.boots || C.tar, .3, .35, k * .85); }
      });
      on(f.torso, () => {
        if (o.body) o.body(D, f); else D.geo(new T.CylinderGeometry(f.w * .95, waist, f.th, 7, 1), o.coat, 0, f.th / 2, 0, 0, 0, 0, .8, 1, 1);
        if (o.sash) D.cyl(waist * 1.1, waist * 1.1, .75, 7, o.sash, 0, .35, 0);
        if (o.extra) o.extra(D, G, f);
      });
      on(f.head, () => {
        D.cyl(.5, .62, .9, 5, skin, 0, .2, 0); D.orb(hr, skin, 0, hr * .95 + .3, 0);
        if (o.face) o.face(D, G, hr, hr * .95 + .3);
      });
      for (const [arm, fore, hand] of [[f.armR, f.foreR, o.right], [f.armL, f.foreL, o.left]]) {
        on(arm, () => { D.orb(.74, sleeve, 0, 0, 0); D.rod([0, 0, 0], [0, -f.ua, 0], .64, sleeve, 5, .56); });
        on(fore, () => { D.rod([0, 0, 0], [0, -f.fa, 0], o.cuff ?? .56, o.forearm || sleeve, 5, o.wrist ?? .48); D.orb(o.fist ?? .6, o.glove || skin, 0, -f.fa - .3, 0); if (hand) hand(D, G, -f.fa - .3); });
      }
      act(f, {});
      return f;
    }
    function act(f, a) {
      const R = a.R || REST, L = a.L || REST;
      f.base.pose(f.x, f.y + (a.hop || 0), f.z, 0, a.yaw ?? f.yaw, 0, f.s);
      f.torso.pose(0, f.hip, 0, a.side || 0, a.twist || 0, -(a.lean || 0));
      f.head.pose(0, f.th, 0, a.tilt || 0, a.look || 0, -(a.nod || 0));
      f.armR.pose(0, f.th - .45, f.w, -(R[1] || 0), R[3] || 0, R[0] || 0); f.foreR.pose(0, -f.ua, 0, -(R[4] || 0), 0, R[2] || 0);
      f.armL.pose(0, f.th - .45, -f.w, L[1] || 0, -(L[3] || 0), L[0] || 0); f.foreL.pose(0, -f.ua, 0, L[4] || 0, 0, L[2] || 0);
    }
    const blend = (a, b, t) => [lerp(a[0] || 0, b[0] || 0, t), lerp(a[1] || 0, b[1] || 0, t), lerp(a[2] || 0, b[2] || 0, t), lerp(a[3] || 0, b[3] || 0, t), lerp(a[4] || 0, b[4] || 0, t)];

    // ---- finishing and the frame loop ------------------------------------------------------------------------------
    let solidMat = null, glowMat = null, tick = null, clock = 0, ready = false, spec = {}, length = 0, face = 0;
    const sm = { speed: 0, turn: 0, hail: 0, happy: 0, night: 0, heel: 0 };
    const through = m => { const r = opts.material ? opts.material(m) || m : m; made.push(m); if (r !== m) made.push(r); return r; };
    function finish(sp) {
      spec = sp; tick = sp.tick;
      solidMat = through(new T.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: T.DoubleSide }));
      glowMat = through(new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }));
      const [lo, hi] = S.extent(); length = Math.round(hi - lo);
      update(0, {}, true);
      S.finish(solidMat);
      const reach = new T.Sphere(new T.Vector3(0, sp.high || 24, 0), sp.radius || 90);
      const moving = D.finish(solidMat); if (moving) moving.geometry.boundingSphere = reach.clone();
      const glow = G.finish(glowMat); if (glow) { glow.castShadow = false; glow.receiveShadow = false; glow.geometry.boundingSphere = reach.clone(); }
      if (cloths.length) {
        const pos = [], col = [];
        for (const c of cloths) for (let t = 0; t < c.cols.length; t++) { const tone = rgb(c.cols[t]), k = 1 + (jit() - .5) * .12; for (let j = 0; j < 3; j++) { pos.push(0, 0, 0); col.push(tone[0] * k, tone[1] * k, tone[2] * k); } }
        const g = new T.BufferGeometry();
        clothAttr = new T.BufferAttribute(new Float32Array(pos), 3); clothAttr.setUsage(T.DynamicDrawUsage);
        g.setAttribute('position', clothAttr); g.setAttribute('color', new T.BufferAttribute(new Float32Array(col), 3));
        blowCloth(); g.computeVertexNormals(); g.boundingSphere = reach.clone(); made.push(g);
        clothMesh = new T.Mesh(g, solidMat); clothMesh.castShadow = true; clothMesh.receiveShadow = true; rock.add(clothMesh);
      }
      ready = true;
      update(0, {}, true);
    }
    function update(dt, s, first) {
      s = s || {}; dt = clamp(+dt || 0, 0, .1);
      clock = Number.isFinite(s.time) ? s.time : clock + dt;
      const e = env, t = clock, snap = first === true || !ready, k = r => snap ? 1 : 1 - Math.exp(-dt * r);
      e.time = t; e.dt = dt;
      sm.speed += ((+s.speed || 0) - sm.speed) * k(3); sm.turn += ((+s.turn || 0) - sm.turn) * k(3);
      sm.hail += (clamp(+s.hail || 0, 0, 1) - sm.hail) * k(5); sm.happy += (clamp(+s.happy || 0, 0, 1) - sm.happy) * k(8); sm.night += (clamp(+s.night || 0, 0, 1) - sm.night) * k(3);
      if (Number.isFinite(s.faceYaw)) face += wrap(s.faceYaw - face) * k(6);
      e.speed = sm.speed; e.turn = sm.turn; e.hail = sm.hail; e.happy = sm.happy; e.night = sm.night; e.face = face;
      e.lit = clamp(Math.max(e.night, e.hail * .8, e.happy), 0, 1);
      // The wind, turned into the craft's own frame; then the wind the flags feel, which is that less the craft's way.
      const heading = group.rotation.y, c = Math.cos(heading), sn = Math.sin(heading);
      let wx = .62, wz = .3;
      if (Array.isArray(s.wind) && Number.isFinite(s.wind[0]) && Number.isFinite(s.wind[1])) { wx = s.wind[0] * c - s.wind[1] * sn; wz = s.wind[0] * sn + s.wind[1] * c; }
      const wl = Math.hypot(wx, wz) || 1; e.gust = clamp(wl, .15, 1) * (.86 + .14 * Math.sin(t * .6 + seed)); e.wx = wx / wl; e.wz = wz / wl;
      const ax = e.wx * e.gust * 46 - e.speed * .7, az = e.wz * e.gust * 46, al = Math.hypot(ax, az) || 1;
      e.blow = clamp(al / 46, .12, 1.3); e.ax = ax / al; e.az = az / al;
      // The hull rides: a slow roll and pitch, a heel into the turn, a nod of pleasure.
      sm.heel += (clamp(-e.turn * (spec.heel ?? .25), -.16, .16) - sm.heel) * k(2.5);
      rock.rotation.set(Math.sin(t * .9 + seed) * (spec.roll ?? .035) + sm.heel, 0, Math.sin(t * .7 + seed * 1.7) * (spec.pitch ?? .018) + Math.min(.03, e.speed * .0003) + e.happy * Math.sin(t * 7) * .012);
      rock.position.y = Math.sin(t * 1.1 + seed) * (spec.bob ?? .35) + (spec.draft || 0);
      if (tick) tick(e, t);
      puff();
      for (const p of parts) { if (p.parent) p.w.multiplyMatrices(p.parent.w, p.m); else p.w.copy(p.m); }
      if (ready) { D.pump(); G.pump(); blowCloth(); }
      if (glowMat) glowMat.color.setScalar(lerp(spec.dim ?? .74, 1.35, e.lit) + .05 * Math.sin(t * 2.3 + seed) * (.4 + e.lit));
    }
    function dispose() { for (const m of made) m.dispose && m.dispose(); made.length = 0; clothAttr = null; ready = false; if (group.parent) group.parent.remove(group); }
    const info = () => { let meshes = 0; rock.traverse(o => { if (o.isMesh) meshes++; }); const who = spec.who; return { person: who ? [who.x, who.y + (who.hip + who.th + 4.5) * who.s, who.z] : null, meshes,triangles: Math.round(S.triangles() + D.triangles() + G.triangles() + cloths.reduce((n, c) => n + c.cols.length, 0)), moving: Math.round(D.triangles() + G.triangles() + cloths.reduce((n, c) => n + c.cols.length, 0)), parts: parts.length, length }; };
    return { T, seed, rnd, group, rock, S, D, G, on, at, part, root, aim, span, cloth, flag, strip, sheet, plume, env, hull, barrel, crate, lantern, roof, person, act, blend, finish, update, dispose, info, mix, rgb, getLength: () => length };
  }

  // ---- the rival angler: a racing skiff with a peacock's tail of rods ------------------------------------------------------
  function rival(K) {
    const { S, D, G, part, root, on, rnd, mix, aim, span } = K;
    const [main, pale, accent] = pick(rnd, [['#ea3f2e', '#f4ead2', '#243a6b'], ['#f5b21c', '#fbf3dc', '#c62f55'], ['#f0628f', '#fbf3dc', '#2b2a4a'], ['#ff7d26', '#fbf3dc', '#243a6b']]);
    const loud = pick(rnd, [['#ff4f9a', '#ffe14a'], ['#ff7a1a', '#3fe0d0'], ['#b45cff', '#ffe14a']]);
    const hair = pick(rnd, ['#22252e', '#7a2e1a', '#ece4cf']), L = 60;
    const half = t => 7.2 * (t < .4 ? lerp(.6, 1, ease(t / .4)) : 1 - Math.pow((t - .4) / .6, 2.4));
    K.hull(S, { L, n: 14, half, keel: t => lerp(2.8, 1, step(.6, 1, t)), rail: t => 5.6 + 9 * Math.pow(step(.6, 1, t), 2) + 1.2 * step(.2, 0, t), deck: 3.2, rakeBow: .8, rakeStern: .25, flare: 1.1,
      cols: { bottom: C.tar, side: main, wale: (i, t) => t > .56 && Math.floor(t * 34) % 2 ? accent : pale, upper: main, cap: accent, inner: mix(main, '#000000', .35), deck: i => i % 2 ? C.deck : C.pale } });
    // Foredeck to stand on, and the stem head for a boot.
    S.slab([[8, -5.4], [26, -1.5], [26, 1.5], [8, 5.4]], 3.2, 7.5, C.deck); S.box(3, 2.2, 7.5, C.wood, 7, 4.3, 0); S.box(4.2, 3.8, 2.4, accent, 23.4, 9.4, 0);
    S.line([[41, 14.2, 0], [44, 19, 0], [42.6, 23, 0], [39.6, 22.4, 0]], .8, accent, 5); G.orb(1.3, C.lamp, 39.6, 20.4, 0, 1, 1.2, 1);
    // Outrigger to port.
    S.orb(1, x => x > .55 ? accent : x < -.7 ? pale : main, -2, .9, -17, 17, 2.1, 2.4, 1);
    for (const x of [8, -12]) { S.rod([x, 6.2, -5], [x, 2.6, -17], .65, C.wood, 5); S.box(1.6, 1, 3.4, pale, x, 2.8, -17); }
    // Mast, boom, gaff, and the yard the trophy hangs from.
    S.rod([-2, 3.2, 0], [-5, 46.5, 0], 1.05, C.wood, 6, .55); S.rod([-2.6, 9.6, 0], [-23, 11.6, 0], .6, C.wood, 5, .45); S.rod([-4.8, 43, 0], [-15, 39.2, 0], .5, C.wood, 5);
    S.rod([-5, 45.4, 0], [8, 50, 0], .55, C.wood, 5, .35); S.orb(1, accent, -5, 47, 0);
    K.sheet({ c: [[-3, 10.6, 0], [-22.6, 12.4, 0], [-4.9, 42.4, 0], [-14.6, 38.8, 0]], nu: 7, nv: 8, belly: 5.5, flap: .5,
      tone: (u, v) => (u - .4) * (u - .4) * 1.3 + (v - .5) * (v - .5) < .03 ? accent : u > .58 && u < .86 && v > .14 && v < .36 ? mix(pale, '#7a6a4a', .45) : Math.floor(v * 4.99) % 2 ? pale : main });
    // The trophy: a fat fish hung by the tail, turning on its cord.
    const fish = part().pose(7.2, 49.4, 0), back = pick(rnd, ['#2f4f9a', '#7a3fa8', '#1f8a6a']), fin = '#ff8a24';
    on(fish, () => {
      D.rod([0, 0, 0], [0, -3.6, 0], .3, C.rope, 4);
      D.tri([0, -4.4, 0], [4.6, .4, 0], [0, -1.8, 0], fin); D.tri([0, -4.4, 0], [-4.6, .4, 0], [0, -1.8, 0], fin);
      const rings = [[-3.6, .5, .5], [-6.6, 2.6, 2], [-10.5, 4.6, 3.2], [-14.5, 4.4, 3.1], [-18, 2.9, 2.1], [-20.4, .7, .6]].map(([y, dx, tz]) => [[dx, y, 0], [dx * .45, y, tz], [-dx * .5, y, tz], [-dx, y, 0], [-dx * .5, y, -tz], [dx * .45, y, -tz]]);
      D.skin(rings, (i, j) => j === 0 || j === 5 ? mix(back, '#000000', .25) : j === 1 || j === 4 ? (i % 2 ? back : mix(back, '#ffffff', .45)) : C.bone);
      D.tri([3.4, -7.4, 0], [4.6, -14, 0], [8.4, -9.4, 0], fin); D.tri([-3.6, -11, 0], [-3.8, -14.6, 0], [-6.6, -11.4, 0], fin);
      for (const k of [-1, 1]) { D.orb(.8, C.paper, 1, -17.6, k * 2.1); D.orb(.45, C.ink, 1.1, -17.7, k * 2.6); D.tri([0, -14, k * 3], [.4, -16.2, k * 3.1], [-2.6, -13.2, k * 5.2], fin); }
    });
    // The rods: seven, fanned out over the stern, each with its float.
    S.box(3.2, 2.6, 10, C.wood, -27.5, 6.8, 0); S.box(3.6, .6, 10.6, accent, -27.5, 8.2, 0);
    const rods = [];
    for (let i = 0; i < 7; i++) {
      const a = lerp(-1.2, 1.2, i / 6) + (rnd() - .5) * .1, el = .58 + .2 * Math.cos(a * 1.25) + (rnd() - .5) * .08, len = 25 + rnd() * 7;
      const rod = part(), line = part(), bob = part(), band = i % 2 ? loud[0] : loud[1];
      on(rod, () => { D.cyl(.2, .6, len, 4, C.ink, 0, len / 2, 0); D.cyl(.8, .8, 4.6, 5, '#d9b98a', 0, 2.3, 0); D.orb(1.15, band, .95, 5.6, 0); D.cyl(.52, .56, 1.6, 4, band, 0, len * .46, 0); D.cyl(.36, .42, 1.2, 4, band, 0, len * .72, 0); });
      on(line, () => D.cyl(.14, .14, 1, 3, C.paper, 0, .5, 0));
      on(bob, () => { D.orb(1.15, (x, y) => y > 0 ? '#ff4a3a' : C.paper, 0, 0, 0, 1, 1.15, 1); D.rod([0, .8, 0], [0, 3, 0], .22, band, 4); });
      rods.push({ rod, line, bob, a, len, base: [-27.5, 7.6, Math.sin(a) * 4], dir: [-Math.cos(a) * Math.cos(el), Math.sin(el), Math.sin(a) * Math.cos(el)], ph: rnd() * 9 });
    }
    // Catch and kit on deck.
    S.cyl(2.5, 2, 3.4, 7, C.basket, 1.5, 4.9, 2.4); for (let k = 0; k < 3; k++) S.tri([1 + k, 6.4, 1.6 + k * .7], [.4 + k, 9.6, 1.2 + k * .8], [2 + k, 9.2, 2.4 + k * .6], k % 2 ? '#a9c6cc' : back);
    S.cyl(1.6, 1.3, 2.4, 6, C.steel, -9, 4.4, -2.6); S.cyl(1.35, 1.35, .2, 6, '#5fb0d8', -9, 5.5, -2.6);
    S.box(5, 2.8, 4, pale, -17, 4.6, 1.6); S.box(5.3, .7, 4.3, accent, -17, 6.2, 1.6);
    S.rod([-14, 3.2, -4], [-8.5, 16, -5.6], .4, C.wood, 4); S.ring(2.5, .35, 8, C.rope, -7.6, 18, -5.9, 0, .4, .5);
    S.ring(2.2, .7, 8, C.rope, -21, 3.7, -2.6, PI / 2, 0, 0);
    S.rod([-29, 5.6, 4.6], [-29, 13.4, 4.6], .4, C.ink, 4); G.orb(1.5, C.lamp, -29, 14.6, 4.6, 1, 1.2, 1); S.cone(1.7, 1.2, 5, accent, -29, 16.8, 4.6);
    // Bunting from the masthead down to the outrigger.
    const run = sag([-5, 46, 0], [13, 3.2, -17], 3, 8); S.line(run, .22, C.rope, 3);
    for (let k = 1; k < 8; k++) { const p = run[k]; K.strip({ a: [p[0] - .6, p[1] + 1.4, p[2] + .55], b: [p[0] + .6, p[1] - 1.4, p[2] - .55], len: 4.8, nv: 2, taper: 1, sway: .7, tone: () => [loud[0], loud[1], pale][k % 3] }); }
    // The angler: one boot on the stem, a rod planted like a spear, a scarf nobody could miss.
    const fig = K.person({ x: 15, y: 7.5, z: 0, s: 2.35, coat: accent, sleeve: pale, sash: loud[1], glove: C.skin,
      lower(b) {
        b.rod([0, 4, -.7], [-.5, .5, -.9], .7, C.ink, 5, .58); b.box(1.8, .7, 1.15, C.tar, -.2, .35, -.9);
        b.rod([0, 4, .7], [1.9, 3.3, .8], .7, C.ink, 5, .62); b.rod([1.9, 3.3, .8], [3, 1.9, .8], .62, C.ink, 5, .52); b.box(1.8, .7, 1.15, C.tar, 3.3, 1.6, .8);
      },
      extra(b, g, f) { b.cyl(1.05, 1.3, 1, 7, loud[0], 0, f.th - .05, 0); b.box(.5, 1.6, 1.8, pale, .95, 1.9, 0); },
      face(b, g, r, cy) {
        b.cyl(r * 1.05, r * 1.05, .55, 7, loud[1], 0, cy + .45, 0); b.cone(.4, .9, 4, C.tan, r + .1, cy - .1, 0, 0, 0, -PI / 2); b.box(.3, .42, 1.5, C.paper, r * .9, cy - .7, 0);
        for (let k = 0; k < 5; k++) b.cone(.75, 2.3 + (k % 2) * .5, 4, hair, -.5 - k * .22, cy + r * .75 + .5 - k * .12, (k - 2) * .55, (k - 2) * .16, 0, .5 + k * .12);
        b.rod([-r, cy + .45, .3], [-r - 1.6, cy - .5, .9], .28, loud[1], 4, .1); b.rod([-r, cy + .45, -.2], [-r - 1.9, cy + .1, -.6], .28, loud[1], 4, .1);
      },
      right(b, g, hy) { b.rod([-2.6, hy, 0], [8.6, hy, 0], .3, C.ink, 4, .12); b.cyl(.42, .42, 2.2, 5, '#d9b98a', -1.2, hy, 0, 0, 0, PI / 2); b.orb(.6, loud[0], -.2, hy - .7, 0); },
    });
    K.flag({ on: fig.torso, a: [-.95, fig.th + .5, .4], b: [-.95, fig.th - 1.1, .4], len: 27, nu: 9, nv: 2, wave: 1.25, taper: .3, tone: (u, v, i) => i % 2 ? loud[0] : loud[1] });
    const tip = [0, 0, 0], end = [0, 0, 0], d3 = [0, 0, 0];
    K.finish({ who: fig, roll: .05, pitch: .022, bob: .45, heel: .4, radius: 80, tick(e, t) {
      const h = ease(e.hail), joy = e.happy;
      for (const r of rods) {
        const wob = Math.sin(t * 1.3 + r.ph) * .035 + joy * Math.sin(t * 11 + r.ph) * .03;
        d3[0] = r.dir[0] + wob * .4; d3[1] = r.dir[1] + wob; d3[2] = r.dir[2] + Math.cos(t * 1.1 + r.ph) * .03;
        const dl = Math.hypot(d3[0], d3[1], d3[2]); aim(r.rod, r.base, d3);
        tip[0] = r.base[0] + d3[0] / dl * r.len; tip[1] = r.base[1] + d3[1] / dl * r.len; tip[2] = r.base[2] + d3[2] / dl * r.len;
        end[0] = tip[0] - 2.5 - Math.min(9, e.speed * .08); end[1] = .5 + Math.sin(t * 2 + r.ph) * .35; end[2] = tip[2] + Math.sin(r.a) * 2.5;
        span(r.line, tip, end); r.bob.pose(end[0], end[1], end[2], Math.sin(t * 1.7 + r.ph) * .2, 0, -.2 - Math.min(.5, e.speed * .006));
      }
      fish.pose(7.2, 49.4, 0, Math.sin(t * 1.3) * .09 + e.turn * .3, Math.sin(t * .45) * 1.3 + joy * Math.sin(t * 6), Math.sin(t * 1.05 + 1) * .07 - Math.min(.3, e.speed * .003));
      const tw = clamp(wrap(e.face), -2.3, 2.3) * h, pump = Math.sin(t * 8);
      K.act(fig, {
        hop: Math.abs(Math.sin(t * 9)) * 1.4 * joy, twist: tw * .68, look: tw * .32 + (1 - h) * Math.sin(t * .4) * .35, lean: .12 + .05 * Math.sin(t * 1.4), nod: -.1 * h,
        R: K.blend(K.blend([.5, .15, 1 + Math.sin(t * 1.4) * .04], [.7 + pump * .12, .2, 1.2 + pump * .2], h), [0, 2.6 + pump * .3, 0, 0, .3], joy),
        L: K.blend(K.blend([0, .8, 0, 0, -1.85], [1.55 + .08 * pump, .1, .25 + .35 * Math.max(0, Math.sin(t * 4)), 0, 0], h), [0, 2.6 - pump * .3, 0, 0, .3], joy),
      });
    } });
  }

  // ---- the mapmaker: a chart table and a telescope that happen to float, under a paper balloon ---------------------------------
  function mapmaker(K) {
    const { S, D, G, part, on, rnd, mix, span } = K;
    const hullC = pick(rnd, ['#2a3358', '#6a4f7a', '#8a4a3a', '#b8862f']), ribbon = pick(rnd, ['#d8452f', '#e07a1f', '#c23a6a']), cream = '#efe2bd', robe = pick(rnd, ['#e0a030', '#d9763a', '#c9608a']), hood = '#4a2a55';
    const kiteC = [[ribbon, cream], ['#3f9fd0', '#ffe14a']], L = 56, sd = K.seed;
    const half = t => 10.5 * Math.pow(Math.sin(PI * lerp(.14, 1, t)), .55);
    K.hull(S, { L, n: 12, half, keel: 3.2, rail: t => 8.4 + 2.6 * step(.72, 1, t) + 2 * step(.22, 0, t), deck: 5, rakeBow: .5, rakeStern: .15, flare: 1.06,
      cols: { bottom: C.tar, side: hullC, wale: C.gold, upper: mix(hullC, '#000000', .18), cap: C.timber, inner: mix(hullC, '#000000', .4), deck: i => i % 2 ? C.deck : C.pale } });
    // The chart house: racks of rolled charts down both sides.
    S.box(20, 10, 14, cream, -5, 10, 0);
    for (const x of [-15, 5]) for (const z of [-7, 7]) S.box(1.3, 10.4, 1.3, C.timber, x, 10.2, z);
    S.box(.5, 6, 4, C.timber, 5.2, 8.2, 2.5); G.cyl(1.5, 1.5, .4, 8, C.lamp, -15.2, 11, 0, 0, 0, PI / 2); S.ring(1.7, .35, 8, C.brass, -15.3, 11, 0, 0, PI / 2, 0);
    for (const k of [-1, 1]) {
      S.box(17.4, 7.6, .8, C.timber, -5, 10.2, k * 7.3);
      for (let row = 0; row < 3; row++) for (let i = 0; i < 6; i++) S.cyl(1, 1, 1.5, 6, pick(rnd, [cream, cream, '#e3c98f', C.paper, ribbon]), -11.6 + i * 2.64, 7.8 + row * 2.4, k * 7.9, PI / 2, 0, 0);
    }
    // The drawing floor on the roof.
    S.box(27, 1.2, 19.4, C.deck, -5, 15.6, 0); S.box(27.6, .7, 20, C.timber, -5, 14.9, 0);
    for (const x of [-18, -5, 8]) for (const z of [-9.2, 9.2]) { S.rod([x, 16, z], [x, 20.2, z], .45, C.timber, 4); S.orb(.8, C.brass, x, 20.6, z); }
    for (const z of [-9.2, 9.2]) S.rod([-18, 19.6, z], [8, 19.6, z], .3, C.rope, 4); S.rod([-18, 19.6, -9.2], [-18, 19.6, 9.2], .3, C.rope, 4);
    for (const z of [-3, -.4]) S.rod([10.4, 5, z], [8.6, 16.2, z], .4, C.wood, 4); for (let k = 0; k < 4; k++) S.rod([10.1 - k * .4, 7 + k * 2.4, -3], [10.1 - k * .4, 7 + k * 2.4, -.4], .32, C.wood, 4);
    // The chart table: a tilted board with the voyage drawn on it in squares.
    S.within(-8.5, 21.6, 0, 0, 0, -.38, 1, () => {
      S.box(13.4, .8, 14.6, C.wood, 0, 0, 0); const keep = S.jitter; S.jitter = .025;
      const n = 9, isle = (u, v) => Math.sin(u * 7.3 + sd) * Math.cos(v * 5.9 + sd * .7) + .5 * Math.sin((u + v) * 9 + sd * 1.3);
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
        const u = (i + .5) / n, v = (j + .5) / n, edge = i === 0 || j === 0 || i === n - 1 || j === n - 1, hgt = isle(u, v), way = Math.abs(v - (.22 + .56 * u + .08 * Math.sin(u * 9))) < .07;
        const tone = edge ? '#3f6e9a' : i === n - 2 && j === 1 ? C.gold : way && (i + j) % 2 ? ribbon : hgt > .75 ? '#7fa95e' : hgt > .5 ? '#d9b46a' : C.paper;
        const x0 = -6.2 + i * 12.4 / n, x1 = x0 + 12.4 / n, z0 = -6.8 + j * 13.6 / n, z1 = z0 + 13.6 / n;
        S.quad([x0, .45, z0], [x1, .45, z0], [x1, .45, z1], [x0, .45, z1], tone);
      }
      S.jitter = keep;
      S.cyl(.9, .9, 14.8, 5, cream, -7.2, .8, 0, PI / 2, 0, 0); S.cyl(1, 1, 1.4, 5, ribbon, -7.2, .8, 3, PI / 2, 0, 0);
    });
    for (const [x, y] of [[-13.5, 20.5], [-3.5, 17.6]]) for (const z of [-5.6, 5.6]) S.rod([x, 16, z], [x, y + 2.2, z], .5, C.timber, 4);
    S.rod([-15.5, 16, 7.6], [-15.5, 20.6, 7.6], .45, C.brass, 4); S.orb(2.1, (x, y, z) => Math.sin(x * 5 + sd) * Math.cos(y * 4 + z * 3) > .25 ? '#7fa95e' : '#3f7fb0', -15.5, 22.8, 7.6, 1, 1, 1, 1); S.ring(2.4, .22, 10, C.brass, -15.5, 22.8, 7.6, .4, 0, 0);
    S.line([[-16, 16, -8], [-16, 29, -8], [-13.4, 31, -6.6], [-12, 30, -5.8]], .4, C.timber, 4); G.orb(1.5, C.lamp, -12, 27.6, -5.8, 1, 1.2, 1); S.cone(1.6, 1, 5, C.timber, -12, 29.6, -5.8);
    S.cyl(2.3, 1.9, 3.6, 7, C.basket, 5.4, 18, 6.4);
    for (let k = 0; k < 6; k++) { const a = k / 6 * TAU, tilt = .18 + rnd() * .22, top = [5.4 + Math.cos(a) * (1 + tilt * 9), 24 + rnd() * 3.4, 6.4 + Math.sin(a) * (1 + tilt * 9)]; S.rod([5.4 + Math.cos(a), 17.4, 6.4 + Math.sin(a)], top, .7, k % 3 ? cream : C.paper, 5); S.orb(.82, ribbon, top[0], top[1], top[2]); }
    S.cyl(.75, .75, 6.4, 5, cream, 2, 17, -6.6, PI / 2, .6, 0);
    // The telescope on the foredeck: far too big, and always looking at something.
    for (const [x, z] of [[21, 0], [14, 3.6], [14, -3.6]]) S.rod([x, 5, z], [16.4, 17, 0], .6, C.wood, 4); S.orb(1.4, C.brass, 16.4, 17.4, 0);
    const scope = part();
    on(scope, () => {
      D.cyl(2.8, 2.3, 13, 8, C.brass, 9, 0, 0, 0, 0, -PI / 2); D.cyl(2.05, 1.75, 9.4, 7, C.leather, -1.6, 0, 0, 0, 0, -PI / 2); D.cyl(1.35, 1.1, 5, 6, C.brass, -8.4, 0, 0, 0, 0, -PI / 2);
      D.cyl(3.15, 3.15, 1.1, 8, C.gold, 15.2, 0, 0, 0, 0, -PI / 2); D.cyl(2.5, 2.5, .9, 8, C.gold, 2.8, 0, 0, 0, 0, -PI / 2); D.cyl(1.5, 1.5, .7, 6, C.ink, -11, 0, 0, 0, 0, -PI / 2);
      G.cyl(2.6, 2.6, .3, 8, '#bfeaff', 15.9, 0, 0, 0, 0, -PI / 2);
    });
    // The mast at the stern, a wind vane, and the tether.
    S.rod([-22, 5, 0], [-23, 52, 0], 1, C.wood, 6, .5); S.cyl(2.6, 2, 1.2, 7, C.timber, -22.8, 40, 0); S.orb(.9, C.gold, -23, 52.6, 0);
    S.rod([-26.5, 9.6, 0], [-26.5, 14.6, 0], .4, C.ink, 4); G.orb(1.4, C.lamp, -26.5, 15.8, 0, 1, 1.2, 1);
    const vane = part(); on(vane, () => { D.rod([-3.4, 0, 0], [3.6, 0, 0], .3, C.gold, 4); D.cone(.9, 2, 4, C.gold, 4.2, 0, 0, 0, 0, -PI / 2); D.tri([-3.4, 0, 0], [-5.6, 1.8, 0], [-5.6, -1.8, 0], ribbon); });
    K.flag({ a: [-23, 50.4, 0], b: [-23, 47.2, 0], len: 13, nu: 6, nv: 2, taper: .8, tone: (u, v, i) => i < 1 ? C.gold : ribbon });
    // The balloon: paper gores, a basket of ballast, and a long pennant so the wind can be read from a mile off.
    const balloon = part(), tether = part();
    on(balloon, () => {
      const rings = [[11.6, .05], [10.2, 4.6], [6.4, 8.4], [1, 10], [-4.4, 8.8], [-8.6, 5.6], [-11.4, 2.9], [-13.6, 1.5]].map(([y, r]) => Array.from({ length: 8 }, (_, j) => [Math.cos(j / 8 * TAU) * r, y, Math.sin(j / 8 * TAU) * r]));
      D.skin(rings, (i, j) => i === 0 ? C.gold : i === 6 ? C.timber : i === 5 ? cream : j % 2 ? cream : ribbon);
      for (const kx of [-1, 1]) for (const kz of [-1, 1]) D.rod([kx * 2.2, -11, kz * 2.2], [kx * 1.6, -17.2, kz * 1.6], .2, C.rope, 3);
      D.box(3.8, 2.8, 3.8, C.basket, 0, -18.4, 0); D.box(4.2, .6, 4.2, C.timber, 0, -17, 0); D.orb(.9, C.pale, 2.2, -18.8, 0); D.orb(.9, C.pale, -2.2, -18.8, .4);
    });
    on(tether, () => D.cyl(.2, .2, 1, 3, C.rope, 0, .5, 0));
    K.flag({ on: balloon, a: [0, -19.8, 0], b: [0, -24.4, 0], len: 30, nu: 9, nv: 2, taper: .6, wave: .9, tone: (u, v, i) => i === 0 ? C.gold : i % 3 === 0 ? cream : ribbon });
    // Two kites.
    const kites = [];
    for (let i = 0; i < 2; i++) {
      const kite = part(), string = part(), [ka, kb] = kiteC[i];
      on(kite, () => {
        const top = [0, 6.4, 0], bot = [0, -8.4, 0], rt = [5.2, .8, 0], lf = [-5.2, .8, 0], mid = [0, .8, 1.3];
        D.tri(top, rt, mid, ka); D.tri(top, mid, lf, kb); D.tri(bot, lf, mid, ka); D.tri(bot, mid, rt, kb); D.rod(top, bot, .22, C.timber, 3); D.rod(lf, rt, .22, C.timber, 3);
      });
      on(string, () => D.cyl(.14, .14, 1, 3, C.paper, 0, .5, 0));
      K.flag({ on: kite, a: [-.6, -8.4, 0], b: [.6, -8.4, 0], len: 18, nu: 7, nv: 1, wave: 1.4, tone: (u, v, k) => k % 2 ? ka : kb });
      kites.push({ kite, string, from: i ? [27.5, 11.2, 0] : [-27, 10.4, 3], out: i ? 34 : 24, up: i ? 30 : 40, ph: rnd() * 9 });
    }
    // The mapmaker: a small hunched person on a tall stool, mostly spectacles.
    const fig = K.person({ x: 1.6, y: 16.2, z: -1, yaw: PI, s: 2, hip: 3, torso: 3, w: 1.35, head: 1.9, coat: robe, sash: C.gold, cuff: .5, wrist: .85,
      lower(b) {
        b.cyl(1.35, 1.35, .45, 7, C.wood, 0, 2.7, 0); for (let k = 0; k < 3; k++) { const a = k / 3 * TAU + .5; b.rod([Math.cos(a) * .9, 2.6, Math.sin(a) * .9], [Math.cos(a) * 1.6, 0, Math.sin(a) * 1.6], .26, C.wood, 4); }
        b.cyl(1.3, 1.9, 2.4, 7, robe, .35, 1.9, 0); for (const k of [-1, 1]) b.box(1.5, .6, .9, C.timber, 1.3, .5, k * .65);
      },
      face(b, g, r, cy) {
        for (const k of [-1, 1]) { g.cyl(1.22, 1.22, .3, 8, '#e4f8ff', r * .93, cy + .15, k * 1.22, 0, 0, PI / 2); b.cyl(1.5, 1.5, .28, 8, C.brass, r * .84, cy + .15, k * 1.22, 0, 0, PI / 2); }
        b.box(.3, .35, .6, C.brass, r * .9, cy + .2, 0); b.cone(.45, 1.1, 4, C.tan, r + .25, cy - .55, 0, 0, 0, -PI / 2); b.cone(.8, 1.9, 5, C.bone, r * .62, cy - r * .95, 0, 0, 0, PI);
        b.cyl(r * 1.06, r * 1.12, 1.5, 7, hood, -.3, cy + .55, 0); b.cone(r * 1.02, 3.6, 6, hood, -.75, cy + r * .6 + 1.5, 0, 0, 0, .36); b.orb(.6, C.gold, -1.55, cy + r * .6 + 3.2, 0);
      },
      right(b, g, hy) { b.rod([0, hy, 0], [.4, hy - 1, 0], .16, C.ink, 3); b.tri([0, hy, 0], [-.8, hy + 2.8, .3], [.7, hy + 2.4, -.3], C.paper); },
      left(b, g, hy) { b.cyl(.6, .6, 4, 5, cream, .3, hy, 0, 0, 0, PI / 2); b.cyl(.68, .68, .7, 5, ribbon, .3, hy, 0, 0, 0, PI / 2); },
    });
    const from = [0, 0, 0], to = [0, 0, 0];
    K.finish({ who: fig, roll: .04, pitch: .02, bob: .4, heel: .2, radius: 150, high: 45, tick(e, t) {
      const h = ease(e.hail), joy = e.happy, bl = Math.min(1, e.blow);
      scope.pose(16.4, 18.6, 0, 0, lerp(Math.sin(t * .23) * .75 + .2 * Math.sin(t * .61), wrap(e.face), h), lerp(.3 + .1 * Math.sin(t * .4), .03, h));
      vane.pose(-23, 54, 0, 0, Math.atan2(-e.az, e.ax) + Math.sin(t * 1.3) * .08, 0);
      const bx = -23 + e.ax * (12 + 12 * bl) + Math.sin(t * .4) * 2.5, by = 86 - 7 * bl + Math.sin(t * .5) * 2 + joy * 4, bz = e.az * (12 + 12 * bl) + Math.cos(t * .33) * 2.5;
      balloon.pose(bx, by, bz, e.az * .16 * bl + Math.sin(t * .7) * .03, t * .12, -e.ax * .16 * bl);
      from[0] = -23; from[1] = 52.6; from[2] = 0; to[0] = bx; to[1] = by - 20; to[2] = bz; span(tether, from, to);
      for (const k of kites) {
        const sway = Math.sin(t * .8 + k.ph) * (6 + joy * 8), lift = Math.cos(t * 1.1 + k.ph) * 3;
        to[0] = k.from[0] + e.ax * k.out * (.6 + .4 * bl) - e.az * sway; to[1] = k.from[1] + k.up * (.7 + .3 * bl) + lift; to[2] = k.from[2] + e.az * k.out * (.6 + .4 * bl) + e.ax * sway;
        k.kite.pose(to[0], to[1], to[2], .6, Math.atan2(e.ax, e.az), Math.sin(t * .8 + k.ph + 1.2) * .3 + joy * Math.sin(t * 9) * .5, 1.3);
        span(k.string, k.from, to);
      }
      const draw = Math.sin(t * 2.1), look = Math.sin(t * .31) > .82 ? 1 : 0;
      K.act(fig, {
        yaw: PI + wrap(e.face - PI) * h, hop: Math.abs(Math.sin(t * 8)) * .8 * joy, lean: lerp(.5, .12, Math.max(h, joy)), nod: lerp(.25 - look * .5, -.12, h), look: (1 - h) * look * Math.sin(t * .9) * .6, tilt: Math.sin(t * .6) * .06,
        R: K.blend(K.blend([1.05 + draw * .12, .1 + Math.sin(t * 1.3) * .16, .55], [1.25, .2, 2 + .12 * Math.sin(t * 3)], h), [0, 2.5 + .3 * Math.sin(t * 9), 0, 0, .4], joy),
        L: K.blend(K.blend([.75, .2, .9], [0, 2.5 + .32 * Math.sin(t * 7), 0, 0, .45 * Math.sin(t * 7 + 1)], h), [0, 2.5 - .3 * Math.sin(t * 9), 0, 0, .4], joy),
      });
    } });
  }

  // ---- the ferryman: a shrine on a barge, poled by someone very tall --------------------------------------------------------
  function ferryman(K) {
    const { S, D, G, part, on, rnd, mix, span } = K;
    const tiles = pick(rnd, ['#2f3f5a', '#4b5a7a', '#5d6b3c', '#6a4a6e']), red = pick(rnd, ['#c8372d', '#d2502a', '#b82f4a']), mantle = pick(rnd, [C.indigo, '#3a2f4a', '#6e1c1a']), bronze = '#a8873e', L = 70;
    const half = t => 14 * (.66 + .34 * Math.sin(PI * t));
    const H = K.hull(S, { L, n: 12, bunch: .2, half, keel: 1.7, rail: t => 5.2 + 4 * Math.pow(step(.84, 1, t), 1.5) + 4 * Math.pow(step(.16, 0, t), 1.5), deck: 3.4, rakeBow: 1.1, rakeStern: 1.1, rakeFrom: .8, rakeAft: .2, flare: 1.04,
      cols: { bottom: C.tar, side: C.timber, wale: C.bone, upper: C.timber, cap: red, inner: '#6a4a34', deck: i => i % 2 ? C.deck : C.pale, transom: mix(red, '#000000', .25) } });
    // The shrine: stone steps, four red posts, a tiled roof with turned-up corners, a closed altar that glows at the seams.
    S.box(22, 1.4, 20, C.stone, 8, 4.1, 0); S.box(18, 1.1, 16, mix(C.stone, '#ffffff', .18), 8, 5.3, 0);
    for (const kx of [-1, 1]) for (const kz of [-1, 1]) { S.cyl(1, 1.1, 13, 6, red, 8 + kx * 7, 12.3, kz * 6); S.box(2.6, .8, 2.6, C.gold, 8 + kx * 7, 18.6, kz * 6); S.box(2.8, 1, 2.8, C.tar, 8 + kx * 7, 6.3, kz * 6); }
    for (const kz of [-1, 1]) S.box(17, 1.2, 1.2, red, 8, 17.6, kz * 6); for (const kx of [-1, 1]) S.box(1.2, 1.2, 13, red, 8 + kx * 7, 17.6, 0);
    S.box(8, 8.6, 7, C.timber, 8, 10.1, 0); S.box(9, .8, 8, C.tar, 8, 14.6, 0);
    for (const kx of [-1, 1]) { S.box(.4, 5.6, 4.6, C.gold, 8 + kx * 4.1, 9.6, 0); G.box(.5, 4.4, .5, C.lamp, 8 + kx * 4.3, 9.6, 0); G.box(.5, .5, 3.4, C.lamp, 8 + kx * 4.3, 10.6, 0); }
    K.roof(S, 8, 19, 0, 17, 15, 9, 5, tiles, C.gold, 2.4);
    // The bell in its own frame, and a rope to ring it by.
    for (const kz of [-1, 1]) S.cyl(.8, .95, 13.4, 6, red, -13, 10.1, kz * 5.4);
    S.box(1.5, 1.5, 14, red, -13, 16.4, 0); S.box(1.3, .9, 17, C.tar, -13, 17.7, 0);
    const bell = part();
    on(bell, () => {
      D.rod([0, 0, 0], [0, -1.2, 0], .4, C.tar, 4); D.orb(1.5, bronze, 0, -1.6, 0, 1, .7, 1); D.cyl(1.7, 3.5, 5.6, 8, bronze, 0, -4.2, 0); D.cyl(3.75, 3.75, .7, 8, mix(bronze, '#000000', .25), 0, -7, 0); D.cyl(2.4, 2.4, .4, 8, C.gold, 0, -3.4, 0);
      for (let k = 0; k < 4; k++) D.cyl(.5, .5, 1.5, 5, k % 2 ? C.paper : red, 0, -8 - k * 1.5, 0);
    });
    // Offerings: four bowls on a low table, and incense.
    S.box(4.6, .8, 13.4, C.wood, -5.6, 5.2, 0); for (const kz of [-1, 1]) S.box(3.6, 1.6, .8, C.timber, -5.6, 4.2, kz * 5.6);
    ['#f08a24', C.paper, '#7fb04a', '#e8809a'].forEach((tone, k) => { const z = -4.8 + k * 3.2; S.cyl(1.45, .85, 1.1, 7, C.bone, -5.6, 6.15, z); S.orb(1.1, tone, -5.6, 6.8, z, 1, .8, 1); });
    S.cyl(1.3, 1, 1.5, 6, bronze, -9.4, 4.2, 0); for (let k = 0; k < 3; k++) { S.rod([-9.4, 4.8, (k - 1) * .5], [-9.4 + (k - 1) * .3, 9, (k - 1) * .9], .16, C.timber, 3); G.orb(.4, C.ember, -9.4 + (k - 1) * .3, 9.1, (k - 1) * .9); }
    K.plume({ x: -9.4, y: 9.6, z: 0, n: 3, size: .8, rise: 9, drift: 8, rate: .16, tone: '#e6e2da' });
    // Bow posts with a straw rope and cut-paper streamers.
    for (const kz of [-1, 1]) { S.cyl(.8, 1, 20, 6, red, 29, 13.4, kz * 9); S.box(2.2, .8, 2.2, C.gold, 29, 23.6, kz * 9); S.line(sag([29, 22.4, kz * 9], [20.6, 21.6, kz * 12], 1.2, 3), .3, C.straw, 4); }
    const rope = sag([29, 22, -9], [29, 22, 9], 2.6, 8); S.line(rope, .6, C.straw, 5);
    for (let k = 1; k < 8; k++) { const p = rope[k]; if (k % 2) K.strip({ a: [29, p[1] - .4, p[2] - .9], b: [29, p[1] - .4, p[2] + .9], len: 6.4, nv: 4, zig: .42, tone: () => C.paper }); else S.cyl(.5, .1, 2.6, 5, C.straw, 29, p[1] - 1.8, p[2]); }
    // A row of paper lanterns down each side, one tall one at the stern.
    const lamps = [];
    for (const kz of [-1, 1]) [-31, -19, -7, 5, 17].forEach((x, i) => {
      const z = kz * (H.at(x).half - .8), p = part();
      S.rod([x, 5, z], [x, 13.4, z], .5, C.tar, 4); S.rod([x, 13.2, z], [x, 13.8, z + kz * 2.6], .4, C.tar, 4);
      K.lantern(p, 1.9, (i + (kz > 0 ? 1 : 0)) % 2 ? '#ff8a3a' : '#ffe2a0', .5); lamps.push({ p, x, y: 13.7, z: z + kz * 2.6, ph: rnd() * 9 });
    });
    S.line([[-33, 5, -8.6], [-33.4, 23, -8.6], [-31.6, 25.4, -7.6], [-30.4, 24.6, -7]], .5, C.tar, 4);
    const tall = part(); K.lantern(tall, 2.5, '#ffe2a0', .4); lamps.push({ p: tall, x: -30.4, y: 24.4, z: -7, ph: 2 });
    // Passengers' bench and bundles.
    S.box(3, .7, 9, C.wood, -20, 5.6, -6); for (const z of [-9.6, -2.4]) S.box(2.4, 2, .7, C.timber, -20, 4.4, z);
    S.orb(2, pick(rnd, ['#5a7fa8', '#b5483a', '#7f9a4a']), -20, 7.4, -7.6, 1, .85, 1); S.orb(.6, C.bone, -20, 9, -7.6); S.orb(1.5, C.straw, -19.6, 7, -4.2, 1, .9, 1); S.ring(2, .65, 8, C.rope, -14, 3.9, 8.6, PI / 2, 0, 0);
    // The ferryman: tall, robed, faceless under a basket hat, with a pole longer than the barge is wide.
    const fig = K.person({ x: -27, y: 3.4, z: 3, yaw: -PI / 2 - .45, s: 2.7, hip: 5.2, torso: 3.2, w: 1.3, head: 1.35, upper: 2.2, fore: 2.2, coat: mantle, robe: C.bone, waist: 1.15, hem: 2.1, sash: red, cuff: .55, wrist: 1, skin: C.tan,
      extra(b, g, f) { b.box(.4, 4.4, 1.5, mantle, 1, -1.4, 0); b.cyl(1.25, 1.75, 1.2, 7, mantle, 0, f.th - .3, 0); },
      face(b, g, r, cy) {
        b.cyl(1.6, 1.78, 3.2, 8, C.straw, 0, cy + .5, 0); b.cyl(1.85, 1.6, .45, 8, mix(C.straw, '#000000', .25), 0, cy + 2.3, 0); b.cyl(1.82, 1.82, .4, 8, red, 0, cy + 1.2, 0);
        b.box(.3, .4, 1.9, C.ink, 1.66, cy + .5, 0); b.orb(.5, red, 0, cy + 2.8, 0);
      },
    });
    for (const kz of [-1, 1]) K.strip({ on: fig.head, a: [-1.5, 1.3, kz * .9 - .35], b: [-1.5, 1.3, kz * .9 + .35], len: 6.5, nv: 3, sway: .8, tone: (u, v, i, j) => j === 2 ? red : C.paper });
    const pole = part();
    on(pole, () => { D.cyl(.5, .58, 1, 5, '#b9a25a', 0, .5, 0); for (let k = 1; k < 6; k++) D.cyl(.68, .68, .012, 5, '#7a6a34', 0, k / 6, 0); });
    const foot = [0, 0, 0], grip = [0, 0, 0], top = [0, 0, 0];
    let stroke = 0, rung = 0;
    K.finish({ who: fig, roll: .022, pitch: .012, bob: .3, heel: .12, radius: 90, tick(e, t) {
      const h = ease(e.hail), joy = e.happy, go = step(2, 9, e.speed) * (1 - h);
      stroke += e.dt * clamp(e.speed * .04, 0, 2.4) * (go > .02 ? 1 : 0);
      const c = stroke % TAU, push = c < PI, a = push ? c / PI : (c - PI) / PI;
      // The pole: planted and walked aft while it pushes, lifted and swung forward again.
      const cx = push ? lerp(-36, -53, a) : lerp(-53, -36, ease(a)), cy = push ? -13 : -13 + 13 * Math.sin(PI * a), cz = 13.5 + (push ? 0 : 3 * Math.sin(PI * a));
      foot[0] = lerp(lerp(-37, cx, go), -31, h); foot[1] = lerp(-13, cy, go); foot[2] = lerp(lerp(13, cz, go), 11.5, h);
      grip[0] = lerp(-29 - 2.4 * Math.sin(c - .5) * go, -28.4, h); grip[1] = 23.6 + 1.4 * Math.cos(c) * go; grip[2] = lerp(9.4, 9, h);
      const dx = grip[0] - foot[0], dy = grip[1] - foot[1], dz = grip[2] - foot[2], dl = Math.hypot(dx, dy, dz) || 1;
      top[0] = foot[0] + dx / dl * 58; top[1] = foot[1] + dy / dl * 58; top[2] = foot[2] + dz / dl * 58; span(pole, foot, top);
      // The bell rings when someone comes alongside, and again when a bargain is struck.
      rung = Math.max(rung * Math.exp(-e.dt * .7), h > .5 && rung < .25 ? 1 : 0, joy);
      bell.pose(-13, 15.7, 0, 0, 0, Math.sin(t * 4.6) * (.03 + .34 * rung) + Math.sin(t * .9) * .02);
      for (const l of lamps) l.p.pose(l.x, l.y, l.z, Math.sin(t * 1.5 + l.ph) * .09 + e.turn * .3, 0, Math.sin(t * 1.2 + l.ph * 2) * .07 - Math.min(.25, e.speed * .003));
      const bow = Math.pow(Math.max(0, Math.sin(t * 1.4)), 2), row = Math.sin(c) * go;
      K.act(fig, {
        yaw: fig.yaw + wrap(e.face - fig.yaw) * h, lean: lerp(.16 + .14 * row, .1 + .42 * bow, h) + joy * .3, nod: h * bow * .3, tilt: Math.sin(t * .5) * .03, twist: (1 - h) * .2 * row,
        R: K.blend([1.05 + .25 * row, .45, .5 - .2 * row], [.5, .9, .7], h),
        L: K.blend(K.blend([1.6 + .25 * row, -.15, .5], [1.9, .3, .9 + .5 * Math.sin(t * 3.6)], h), [0, 2.4 + .3 * Math.sin(t * 8), 0, 0, .3], joy),
      });
    } });
  }

  // ---- the tinker: a paddle barge that is one long workbench --------------------------------------------------------------
  function tinker(K) {
    const { S, D, G, part, on, rnd, mix } = K;
    const coats = ['#a8532c', '#2f7f7a', '#c99a3a', '#7a4a2a', '#8a3a2a'], stripe = pick(rnd, [['#e8b02c', '#f6ecd0'], ['#2f9a8a', '#f6ecd0'], ['#d8452f', '#f6ecd0']]), wheelC = pick(rnd, ['#c8372d', '#d2702a', '#e8b02c']), beard = pick(rnd, ['#d2691e', '#ece4cf', '#5a4636']), L = 62;
    const plank = Array.from({ length: 40 }, () => pick(rnd, coats));
    const half = t => 15 * Math.pow(Math.sin(PI * lerp(.2, .97, t)), .42);
    K.hull(S, { L, n: 12, bunch: .2, half, keel: 2.6, rail: t => 7.2 + 1.8 * step(.75, 1, t), deck: 4.4, rakeBow: .3, flare: 1.03, waleW: 1.6,
      cols: { bottom: C.tar, side: (i, t, side) => plank[i + (side > 0 ? 0 : 13)], wale: i => i % 2 ? '#e8b02c' : C.ink, upper: (i, t, side) => plank[i + (side > 0 ? 26 : 7)], cap: C.iron, inner: C.timber, deck: i => i % 2 ? C.deck : C.pale, transom: coats[0] } });
    // The stern wheel.
    const R = 11.5, AX = -43.5, AY = 6.5;
    for (const k of [-1, 1]) { S.rod([-29, 8, k * 11.2], [AX, AY, k * 11.2], 1, C.wood, 5); S.rod([-30.5, 2.4, k * 11.2], [AX, AY, k * 11.2], .7, C.timber, 4); S.box(2.6, 2.6, 1.6, C.iron, AX, AY, k * 11.2); }
    const wheel = part();
    on(wheel, () => {
      D.cyl(1.4, 1.4, 22, 6, C.iron, 0, 0, 0, PI / 2, 0, 0);
      for (const k of [-1, 1]) { D.ring(R - 1, .65, 12, C.timber, 0, 0, k * 8.6); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; D.rod([0, 0, k * 8.6], [Math.cos(a) * (R - 1), Math.sin(a) * (R - 1), k * 8.6], .45, C.timber, 4); } }
      for (let i = 0; i < 8; i++) D.within(0, 0, 0, 0, 0, i / 8 * TAU, 1, () => D.box(4.8, .9, 18.8, i % 4 === 0 ? '#f6ecd0' : wheelC, R - 2.2, 0, 0));
    });
    const spray = K.plume({ x: AX - 6, y: 0, z: 0, n: 4, size: 2.2, rise: 5, drift: 0, rate: 1.1, tone: '#f2fbff', throwX: -12, arc: true, amount: e => step(4, 30, Math.abs(e.speed)) });
    // The boiler and its crooked chimney.
    S.cyl(6.5, 6.5, 14, 10, C.copper, -17, 11.4, -2); for (const y of [6.4, 11.4, 16.4]) S.cyl(6.78, 6.78, 1.1, 10, '#7a3f22', -17, y, -2);
    S.orb(6.5, (x, y) => y > .5 ? '#d98a4a' : C.copper, -17, 18.2, -2, 1, .62, 1, 1);
    S.box(3, 5.4, 6.4, C.iron, -10.4, 7.2, -2); G.box(.5, 2.6, 4, C.ember, -8.8, 7, -2); for (const z of [-3.2, -2, -.8]) S.box(.7, 2.8, .35, C.iron, -8.6, 7, z);
    S.cyl(1.6, 1.6, .5, 8, C.bone, -17, 13.4, 4.7, PI / 2, 0, 0); S.rod([-17, 13.4, 5], [-16.2, 14.4, 5], .18, C.red, 3); S.ring(1.7, .28, 8, C.brass, -17, 13.4, 4.7);
    S.cyl(.6, .6, 3.4, 5, C.brass, -20.4, 22.6, -4.6); S.cone(.9, 1.2, 5, C.brass, -20.4, 24.8, -4.6);
    const stack = [[-17, 21, -2], [-18.4, 30, -2], [-14.2, 36.6, -3.4], [-16.8, 45, -1.4]];
    for (let i = 0; i < 3; i++) { S.rod(stack[i], stack[i + 1], 2.4, i === 1 ? '#4a4850' : C.soot, 7, 2.3); S.orb(2.6, C.soot, stack[i + 1][0], stack[i + 1][1], stack[i + 1][2]); }
    S.cyl(3.5, 2.5, 2.2, 7, C.soot, -16.8, 46.4, -1.4); S.cyl(2.6, 2.6, 1.2, 7, C.red, -17.6, 41, -1.9, 0, 0, .3);
    S.line([[-22, 12, 2.6], [-27, 9.6, 6], [-31, 8.4, 9]], .65, C.copper, 5);
    const smoke = K.plume({ x: -16.8, y: 48.4, z: -1.4, n: 6, size: 3.3, rise: 30, drift: 30, rate: e => .16 + Math.min(.3, Math.abs(e.speed) * .004) + e.happy * .5, tone: '#d9d2c4', amount: e => 1 + e.happy * .7 });
    K.plume({ x: -20.4, y: 25.6, z: -4.6, n: 3, size: 1.4, rise: 12, drift: 10, rate: 1.4, tone: '#ffffff', amount: e => e.happy });
    S.box(5, 3, 5, C.wood, -7.6, 5.9, 8); for (let k = 0; k < 5; k++) S.orb(1.2, C.ink, -8.6 + (k % 3) * 1.1, 7.6 + (k % 2) * .5, 7 + (k % 2) * 1.6);
    S.rod([-4.6, 4.4, 10.4], [-6.4, 12.6, 9], .35, C.wood, 4); S.box(.3, 2.4, 2, C.steel, -4.4, 4.9, 10.5, 0, 0, .2);
    // The lean-to awning over the bench, port side.
    for (const x of [-6.5, 12.5]) { S.rod([x, 4.4, -2.5], [x + .4, 19.4 + (x > 0 ? .5 : 0), -2.5], .55, C.wood, 4); S.rod([x, 7.2, -14], [x - .3, 13, -14.4], .5, C.wood, 4); }
    K.sheet({ c: [[-7.4, 19, -2.2], [13.6, 19.7, -2.2], [-7.6, 12.9, -15.6], [13.4, 12.4, -15.6]], nu: 8, nv: 4, sag: 1.4, flap: .5, tone: (u, v, i, j) => i === 5 && j === 2 ? mix(stripe[1], '#7a6a4a', .5) : i % 2 ? stripe[0] : stripe[1] });
    for (let i = 0; i < 4; i++) K.strip({ a: [-7.2 + i * 5.2, 12.6, -15.7], b: [-2 + i * 5.2, 12.6, -15.7], len: 2.6, nv: 1, taper: 1, sway: .4, tone: () => i % 2 ? stripe[1] : stripe[0] });
    S.box(15, 1, 5.4, C.wood, 3, 9.6, -10); for (const x of [-3.6, 9.6]) S.box(1, 5, 4.6, C.timber, x, 6.8, -10);
    S.cyl(1.3, 1.7, 11, 7, C.iron, 4, 11.2, -10.4, 0, 0, PI / 2); S.cyl(1.9, 1.9, .8, 7, C.brass, 8.6, 11.2, -10.4, 0, 0, PI / 2); S.box(2.4, 2.4, 2.2, C.steel, -2.4, 11.2, -9.4);
    // Tools on a rail, starboard: each big enough to read from the masthead.
    for (const x of [-4, 12]) S.rod([x, 7, 13.4], [x, 21, 12.8], .6, C.wood, 4); S.rod([-5.4, 20.4, 12.8], [13.4, 20.4, 12.8], .6, C.iron, 4);
    const tools = [];
    const hang = (x, fn) => { const p = part(); on(p, () => { D.rod([0, 0, 0], [0, -1.4, 0], .25, C.iron, 3); fn(); }); tools.push({ p, x, ph: rnd() * 9 }); };
    hang(-1.6, () => { D.box(1.2, 6.4, .7, C.steel, 0, -4.6, 0); D.box(3.6, 1.2, .7, C.steel, 0, -8, 0); for (const k of [-1, 1]) D.box(1.1, 2.2, .7, C.steel, k * 1.25, -9.4, 0); D.orb(.9, C.steel, 0, -1.6, 0); });
    hang(2.6, () => { D.rod([0, -1.2, 0], [0, -8.4, 0], .48, C.wood, 5); D.box(4, 2, 2, C.iron, 0, -9.2, 0); });
    hang(6.6, () => { D.box(2.6, 1.6, .7, C.wood, 0, -2.2, 0); D.quad([-1.3, -3, 0], [1.3, -3, 0], [.5, -10.4, 0], [-1.3, -10.4, 0], '#b9c2cc'); });
    hang(10.6, () => { D.cyl(2.7, 2.7, .8, 8, C.brass, 0, -4.6, 0, PI / 2, 0, 0); D.cyl(1, 1, 1, 6, C.ink, 0, -4.6, 0, PI / 2, 0, 0); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; D.box(1.2, 1.2, .8, C.brass, Math.cos(a) * 3.1, -4.6 + Math.sin(a) * 3.1, 0, 0, 0, a); } });
    // Anvil, and the spark that comes off it.
    S.cyl(2.3, 2.6, 3, 7, C.wood, 11, 5.9, 4); S.box(2.6, 1.2, 2, C.iron, 11, 8, 4); S.box(5.4, 1.5, 2.6, C.iron, 11, 9.3, 4); S.cone(1.2, 3, 5, C.iron, 14.8, 9.4, 4, 0, 0, -PI / 2);
    const spark = part().pose(0, 0, 0, 0, 0, 0, 0);
    on(spark, () => { for (let k = 0; k < 3; k++) G.geo(new K.T.OctahedronGeometry(1, 0), k ? '#ffb23a' : '#fff6cf', 0, 0, 0, k * 1.1, k * .7, 0, 2.4, .5, .5); });
    // The bow: spare guns stacked, crates, and a little crane with a barrel in the sling.
    const gun = (b, len, tone = C.iron) => { b.cyl(1.5, 2, len, 7, tone, 0, 0, 0, 0, 0, -PI / 2); b.cyl(1.75, 1.75, .9, 7, C.brass, len * .44, 0, 0, 0, 0, -PI / 2); b.cyl(2.2, 2.2, .9, 7, C.brass, -len * .3, 0, 0, 0, 0, -PI / 2); b.orb(1.1, tone, -len * .56, 0, 0); };
    for (const [y, z, tone] of [[6.4, -9, C.iron], [6.4, -4.8, '#3d4048'], [9.9, -6.9, '#2c2e34']]) S.within(21, y, z, 0, 0, 0, 1, () => gun(S, 13, tone));
    for (const x of [16, 26]) S.box(1.4, 1.2, 8, C.wood, x, 5, -6.9);
    K.crate(S, 16, 4.4, 8.6, 4.8, .2, C.pale); K.crate(S, 21.4, 4.4, 7, 3.8, -.3, C.basket); K.crate(S, 16.4, 8.2, 8.4, 3, .6, '#8fae8a');
    S.rod([22, 4.4, 1.6], [24, 25.4, 1.6], 1.1, C.wood, 5, .8); S.rod([24, 25, 1.6], [34, 28.6, 1.6], .8, C.wood, 5, .6); S.rod([22.6, 12, 1.6], [30, 27.2, 1.6], .45, C.iron, 4); S.orb(1.2, C.iron, 34, 28.6, 1.6);
    const sling = part();
    on(sling, () => { D.rod([0, 0, 0], [0, -7.4, 0], .32, C.iron, 4); D.rod([0, -7.4, 0], [-4, -9.6, 0], .28, C.rope, 3); D.rod([0, -7.4, 0], [4, -9.6, 0], .28, C.rope, 3); D.within(0, -11.2, 0, 0, 0, 0, 1, () => gun(D, 14)); });
    const lampP = part(); S.rod([-28, 7, -10], [-28, 17, -10.4], .5, C.wood, 4); S.rod([-28, 16.6, -10.4], [-28, 17.4, -8], .4, C.wood, 4); K.lantern(lampP, 1.9, C.lamp, .4);
    // The tinker: stout, aproned, goggled, never without a hammer.
    const shirt = pick(rnd, ['#e9dcb8', '#9fb8c8', '#d98a6a']);
    const fig = K.person({ x: 0, y: 4.4, z: 4, s: 2.45, hip: 3.2, torso: 3.2, w: 2.05, head: 1.55, coat: shirt, glove: C.timber, fist: .82, skin: C.skin, cuff: .7, wrist: .62,
      lower(b) { for (const k of [-1, 1]) { b.rod([0, 3.2, k * .95], [0, .5, k * 1.05], .95, C.timber, 5, .8); b.box(2.2, .9, 1.5, C.tar, .35, .45, k * 1.05); } b.box(.45, 2.4, 3.2, C.leather, 2.1, 2.3, 0); },
      body(b, f) { b.geo(new K.T.CylinderGeometry(2.05, 2.45, 3.2, 7, 1), shirt, 0, 1.6, 0, 0, 0, 0, 1, 1, 1.12); b.box(.5, 3, 3.3, C.leather, 2.2, 1.5, 0); for (const k of [-1, 1]) b.rod([2, 2.8, k * 1.3], [-.4, 3.3, k * 1.6], .28, C.leather, 4); b.cyl(2.56, 2.56, .6, 7, C.ink, 0, .3, 0); b.box(1.2, 1.3, 1, C.leather, .4, -.1, 2.6); },
      face(b, g, r, cy) {
        b.orb(1.3, beard, .55, cy - .95, 0, 1, 1.15, 1.25); b.box(.5, .5, 2.6, beard, r * .88, cy - .35, 0);
        for (const k of [-1, 1]) { g.cyl(.85, .85, .3, 8, '#ffd76a', r * .93, cy + .3, k * .78, 0, 0, PI / 2); b.cyl(1.08, 1.08, .32, 8, C.ink, r * .84, cy + .3, k * .78, 0, 0, PI / 2); }
        b.cyl(r * 1.04, r * 1.04, .45, 8, C.leather, 0, cy + .3, 0); b.cyl(1.25, 1.55, .7, 7, wheelC, -.1, cy + r * .82, 0); b.box(1.5, .2, 1.8, wheelC, 1.2, cy + r * .7, 0);
      },
      right(b, g, hy) { b.rod([0, hy + .4, 0], [0, hy - 2.4, 0], .34, C.wood, 4); b.box(2.4, 1.5, 1.5, C.iron, 0, hy - 2.9, 0); },
      left(b, g, hy) { b.box(4.8, .75, .45, C.steel, 1.9, hy, 0); b.box(1.2, 2.2, .45, C.steel, 4.4, hy, 0); b.box(1.5, .7, .45, C.steel, 5, hy + .9, 0); b.box(1.5, .7, .45, C.steel, 5, hy - .9, 0); },
    });
    let spin = 0;
    K.finish({ who: fig, roll: .028, pitch: .014, bob: .3, heel: .14, radius: 95, tick(e, t) {
      const h = ease(e.hail), joy = e.happy;
      spin -= e.dt * e.speed / (R - 1.5); wheel.pose(AX, AY, 0, 0, 0, spin);
      for (const k of tools) k.p.pose(k.x, 20.2, 12.8, Math.sin(t * 1.6 + k.ph) * .12 + e.turn * .35, 0, Math.sin(t * 1.25 + k.ph * 2) * .08 - Math.min(.3, e.speed * .003) + joy * Math.sin(t * 10 + k.ph) * .2);
      sling.pose(34, 28.4, 1.6, Math.sin(t * 1.1) * .07 + e.turn * .3, PI / 2 + Math.sin(t * .33) * .5, Math.sin(t * .9 + 1) * .06 - Math.min(.25, e.speed * .003));
      lampP.pose(-28, 17.2, -8, Math.sin(t * 1.5) * .1, 0, Math.sin(t * 1.2) * .07);
      // Hammer up slowly, down fast; the spark lives a tenth of a beat.
      const p = fract(t * .85), lift = p < .78 ? ease(p / .78) : 1 - ease((p - .78) / .22), work = (1 - h) * (1 - joy), hit = p < .12 ? (1 - p / .12) * work : 0;
      spark.pose(11.4, 10.6, 4, t * 3, t * 5, 0, hit * 1.3);
      K.act(fig, {
        yaw: wrap(e.face) * h, hop: Math.abs(Math.sin(t * 8)) * joy, lean: .1 + .1 * (1 - lift) * work, nod: .2 * work - .1 * h, tilt: Math.sin(t * .7) * .04,
        R: K.blend(K.blend([1.82 + lift * .7, .12, -1.34 + lift * .85], [.3, .25, .4], h), [0, 2.5 + .3 * Math.sin(t * 9), 0, 0, .3], joy),
        L: K.blend(K.blend([.25, .3, .5], [0, 2.45 + .36 * Math.sin(t * 7), 0, 0, .4 * Math.sin(t * 7 + 1)], h), [0, 2.5 - .3 * Math.sin(t * 9), 0, 0, .3], joy),
      });
    } });
    void spray; void smoke;
  }

  // ---- the castaway: planks, barrels, a rag for a sail, and somebody waving ------------------------------------------------
  function castaway(K) {
    const { S, D, G, part, on, rnd, mix } = K;
    const woods = ['#a58a62', '#8f7550', '#b79c74', '#7d6646', '#c2ab84'], rag = pick(rnd, ['#ff5a2a', '#ff3f6a', '#ffb01e']), shorts = pick(rnd, ['#5a7fa8', '#7a9a5a', '#a86a5a']), hairC = pick(rnd, ['#5a4636', '#2e2a2a', '#b9764a']);
    // Planks of every length, three poles across, a barrel under each corner.
    for (let k = 0; k < 8; k++) { const len = 27 + rnd() * 8, x0 = (rnd() - .5) * 4; S.box(len, 1.1, 2.6, pick(rnd, woods), x0, 1.05 + (k % 2) * .12, -9.8 + k * 2.8, 0, (rnd() - .5) * .05, 0); }
    for (const x of [-10, 1, 11]) { S.cyl(.85, .95, 24, 5, '#c9b08a', x, 2.1, 0, PI / 2, 0, 0); for (let k = 0; k < 4; k++) S.box(1.4, 1.5, 1, C.rope, x, 1.9, -8.4 + k * 5.6); }
    for (const kx of [-1, 1]) for (const kz of [-1, 1]) S.within(kx * 10.6, -.5, kz * 11, 0, (rnd() - .5) * .2, PI / 2, 1, () => K.barrel(S, 0, -4.6, 0, 3.4, 9.2, pick(rnd, ['#8a5a33', '#7a4a2a', '#9a6a3a'])));
    // The mast and its rag.
    S.rod([3, 1.6, .5], [4.6, 13, 1.1], .9, C.drift, 5, .75); S.rod([4.6, 13, 1.1], [3.4, 27, -.2], .75, C.drift, 5, .5); S.rod([3.8, 23.4, -9.6], [4.2, 24.3, 9.6], .5, C.drift, 5, .4);
    for (const kz of [-1, 1]) S.rod([3.5, 26, -.2], [-13, 1.8, kz * 9], .16, C.rope, 3);
    const holes = new Set(['2,4', '5,2', '3,6', '6,6', '0,6', '4,5']);
    for (const kz of [-1, 1]) S.rod([13.2, 7, kz * 7.8], [15.4, 1.8, kz * 9.4], .16, C.rope, 3);
    K.sheet({ c: [[4.1, 23.3, -8.8], [4.3, 23.9, 8.8], [13, 6.5, -8], [13.4, 7.5, 7.6]], nu: 7, nv: 7, belly: 3, flap: .7, skip: (u, v, i, j) => holes.has(i + ',' + j),
      tone: (u, v, i, j) => i < 3 && j > 0 && j < 4 ? (j % 2 ? '#5a7fa8' : '#e8e2d0') : i > 3 && j > 3 && j < 6 ? '#b5483a' : (i + j) % 3 ? '#d8caa4' : '#c9b88e' });
    K.flag({ a: [3.4, 27, -.2], b: [3.4, 25.6, -.2], len: 7, nu: 4, nv: 1, taper: .7, tone: () => rag });
    // A gull that has decided this is its raft.
    S.orb(1.5, C.paper, 3.4, 28.4, -.2, 1.5, 1, 1); S.orb(.9, C.paper, 5.2, 29.4, -.2); S.cone(.4, 1.5, 4, '#f2a53a', 6.6, 29.3, -.2, 0, 0, -PI / 2); S.tri([3.6, 29, .9], [1, 28.4, 1.2], [2.6, 27.8, 1.3], '#8f98a4'); S.tri([3.6, 29, -1.3], [1, 28.4, -1.6], [2.6, 27.8, -1.7], '#8f98a4');
    // Fish drying on a line.
    S.rod([-13, 1.6, -9.4], [-13.6, 10.4, -9.8], .4, C.drift, 4); S.rod([4.4, 17, .7], [-13.6, 10.2, -9.8], .14, C.rope, 3);
    for (const k of [.4, .62, .84]) { const x = lerp(4.4, -13.6, k), y = lerp(17, 10.2, k), z = lerp(.7, -9.8, k); S.tri([x, y, z], [x - .9, y - 3.4, z + .4], [x + .9, y - 3.2, z - .4], '#a9c6cc'); S.tri([x, y - 2.8, z], [x - .9, y - 4.6, z], [x + .9, y - 4.6, z], '#8fb0b8'); }
    // The pot, always on.
    for (let k = 0; k < 3; k++) { const a = k / 3 * TAU; S.orb(1.2, C.stone, -2 + Math.cos(a) * 1.9, 2.2, -6 + Math.sin(a) * 1.9, 1, .8, 1); S.rod([-2 + Math.cos(a + 1) * 3.4, 1.6, -6 + Math.sin(a + 1) * 3.4], [-2, 10, -6], .25, C.drift, 3); }
    G.orb(1.1, C.ember, -2, 2.3, -6, 1, .7, 1); S.cyl(2.4, 1.9, 2.5, 7, '#2e2a2a', -2, 4.6, -6); S.cyl(2.1, 2.1, .2, 7, '#c9c27a', -2, 5.8, -6); S.rod([-1, 5.6, -6], [1.4, 8.4, -5.4], .22, C.drift, 3);
    K.plume({ x: -2, y: 6.2, z: -6, n: 3, size: 1.2, rise: 10, drift: 10, rate: .3, tone: '#f2f2ee' });
    // What was saved.
    K.crate(S, 10, 1.6, -4.6, 4, .3, C.pale); S.cyl(.7, .9, .9, 6, C.steel, 10.4, 5.2, -4.2);
    S.cyl(.9, 1, 2.8, 6, '#4f9a6a', 11, 3, 5); S.cyl(.4, .5, 1.2, 5, '#4f9a6a', 11, 5, 5); S.orb(.45, C.pale, 11, 5.8, 5);
    S.cyl(1.4, 1.4, 6.4, 6, '#7a8fb0', 8.6, 2.9, 8.6, PI / 2, .5, 0); S.ring(1.8, .55, 7, C.rope, -12.6, 1.9, -7, PI / 2, 0, 0);
    // The castaway: thin, sunburnt, all beard, waving an oar with a rag tied to it.
    const fig = K.person({ x: -7.6, y: 1.6, z: 3, yaw: -.9, s: 2.15, w: 1.2, waist: .95, coat: '#e3d6b4', skin: C.tan, sleeve: C.tan,
      lower(b) { for (const k of [-1, 1]) { b.rod([0, 4, k * .6], [0, 2, k * .75], .68, shorts, 5, .72); b.rod([0, 2, k * .75], [0, .3, k * .8], .42, C.tan, 4, .36); b.box(1.5, .45, .9, C.tan, .35, .22, k * .8); } },
      extra(b, g, f) { b.tri([.9, .2, -.8], [.9, .2, .8], [1, -1.1, .2], '#e3d6b4'); },
      face(b, g, r, cy) {
        b.orb(1.4, hairC, .5, cy - .85, 0, 1, 1.3, 1.15); b.orb(1.62, hairC, -.4, cy + .25, 0); b.cone(.4, .9, 4, C.tan, r + .15, cy, 0, 0, 0, -PI / 2);
        b.cyl(2.8, 3, .25, 7, C.straw, 0, cy + r * .72, 0); b.cyl(1.2, 1.5, 1.2, 7, C.straw, 0, cy + r * .72 + .7, 0);
      },
      right(b, g, hy) { b.rod([0, hy + .8, 0], [0, hy - 9.4, 0], .32, C.drift, 4, .28); b.box(.35, 3.6, 1.7, C.pale, 0, hy - 10.8, 0); },
    });
    K.flag({ on: fig.foreR, a: [0, -12.8, .3], b: [0, -8.6, .3], len: 14, nu: 6, nv: 2, wave: 1.3, tone: (u, v, i, j) => i === 2 && j === 0 ? '#f6ecd0' : rag });
    K.finish({ who: fig, roll: .075, pitch: .05, bob: .9, heel: .1, radius: 60, dim: .8, tick(e, t) {
      const h = ease(e.hail), joy = e.happy, big = Math.max(h, joy), slow = Math.sin(t * 2.1), fast = Math.sin(t * 9.5);
      const scan = fig.yaw + Math.sin(t * .23) * 1.3;
      K.act(fig, {
        yaw: scan + wrap(e.face - scan) * h, hop: Math.abs(Math.sin(t * 6.4)) * 1.7 * big, lean: .1 * (1 - big) - .06 * big, twist: joy * Math.sin(t * 6) * .4, nod: -.12 * big, tilt: Math.sin(t * 1.1) * .05,
        R: K.blend([0, 2.95 + .34 * slow, 0, 0, .25 * Math.sin(t * 2.1 + .8)], [0, 2.95 + .42 * fast, 0, 0, .3 * Math.sin(t * 9.5 + .8)], big),
        L: K.blend([1.25, .5, 2.05], [0, 2.5 - .45 * fast, 0, 0, .35 * Math.sin(t * 9.5 + 2)], big),
      });
    } });
  }

  const BUILD = { rival, mapmaker, ferryman, tinker, castaway };
  function build(T, kind, seed, opts) {
    if (!BUILD[kind]) return null;
    const K = workshop(T, Math.abs(Math.round(+seed || 0)) % 100000 + 1, opts || {});
    BUILD[kind](K);
    return { group: K.group, length: K.getLength(), update: (dt, s) => K.update(dt, s), dispose: K.dispose, info: K.info };
  }
  globalThis.HushFolk = { kinds: Object.keys(BUILD), has: kind => Object.prototype.hasOwnProperty.call(BUILD, kind), build };
})();
