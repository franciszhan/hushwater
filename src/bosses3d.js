// Hushwater: the bosses. Each one is its own body, built from cut stone-like pieces, painted by face, and moved by joints.
// HushBosses.kinds                      the ids that have a body here
// HushBosses.has(id)
// HushBosses.build(T, id, seed, opts)   -> { group, radius, update(dt, s), dispose() }
//   opts.material(m): optional; gets every material made here and returns the one to use (m.userData.hushBoss is
//   'body', 'skin' or 'glow'; glow ones are unlit lights, flames and beams).
//   The body is in its own units: Y up, facing +X, centred on the origin, about 1 unit from the middle to its edge.
//   The water is y = 0.
//   s = { time, awake 0..1, hp 0..1, phase 1|2|3, hurt 0..1, pace 0..1, turn -1..1,
//         attack: null | { kind, t, warn, live, dx, dz } }   (dx, dz in these units, in the boss's own frame)
(() => {
  'use strict';
  const TAU = Math.PI * 2, PI = Math.PI;
  const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t;
  const smooth = t => { t = clamp(t); return t * t * (3 - 2 * t); };
  const rng = seed => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const hash = (a, b = 0) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
  const wrap = a => { while (a > PI) a -= TAU; while (a < -PI) a += TAU; return a; };

  // ---- the kit every boss is put together with ----
  function kit(T, seed, opts) {
    const made = [], rnd = rng(seed * 7919 + 11), glows = [];
    const keep = d => { made.push(d); return d; };
    const hook = (m, role) => { m.userData.hushBoss = role; made.push(m); const r = opts && opts.material ? (opts.material(m) || m) : m; if (r !== m) made.push(r); return r; };
    const flat = hook(new T.MeshLambertMaterial({ vertexColors: true }), 'body');
    // Lights and effects are unlit and never go through the game's material hook: water must not dim them.
    const glow = (color, o = {}) => { const m = new T.MeshBasicMaterial({ color, fog: false, ...o }); m.userData.hushBoss = 'glow'; made.push(m); glows.push(m); return m; };
    const light = (color, vertexColors = true) => glow(color, { transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, vertexColors });
    const paint = (W, H, fn) => { if (typeof document === 'undefined') return null; const c = document.createElement('canvas'); c.width = W; c.height = H; fn(c.getContext('2d'), W, H); return c; };
    const skin = canvas => {
      if (!canvas) return flat;
      const t = keep(new T.CanvasTexture(canvas)); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
      return hook(new T.MeshLambertMaterial({ map: t, vertexColors: true }), 'skin');
    };
    // Short loaded strokes, the way the posters are painted.
    const strokes = (x, W, H, n, colours, len, wid, dir) => {
      for (let i = 0; i < n; i++) {
        const px = rnd() * W, py = rnd() * H, a = dir === undefined ? rnd() * TAU : typeof dir === 'function' ? dir(px, py) : dir + (rnd() - .5) * .7, l = len * (.5 + rnd());
        x.strokeStyle = colours[Math.floor(rnd() * colours.length)]; x.lineWidth = wid * (.5 + rnd()); x.lineCap = 'round'; x.globalAlpha = .35 + rnd() * .5;
        x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(a) * l, py + Math.sin(a) * l); x.stroke();
      }
      x.globalAlpha = 1;
    };

    // Shapes.
    const box = (w, h, d) => new T.BoxGeometry(w, h, d), cyl = (r0, r1, h, n = 7) => new T.CylinderGeometry(r0, r1, h, n, 1), cone = (r, h, n = 6) => new T.ConeGeometry(r, h, n, 1);
    const orb = (r, a = 7, b = 5) => new T.SphereGeometry(r, a, b), ring = (r, t, n = 9) => new T.TorusGeometry(r, t, 4, n);
    // A block whose corners have been knocked about.
    const stone = (w, h, d, key = 0, amt = .09) => {
      const g = new T.BoxGeometry(w, h, d), p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = (x > 0 ? 1 : 0) + (y > 0 ? 2 : 0) + (z > 0 ? 4 : 0);
        p.setXYZ(i, x * (1 + (hash(key, k) - .5) * 2 * amt - (y > 0 ? amt * .6 : 0)), y * (1 + (hash(key, k + 9) - .5) * 2 * amt), z * (1 + (hash(key, k + 18) - .5) * 2 * amt - (y > 0 ? amt * .6 : 0)));
      }
      return g;
    };
    // A block that narrows along its length (snouts, jaws, beams, roofs).
    const wedge = (l, h0, w0, h1, w1, lift = 0) => {
      const g = new T.BoxGeometry(l, 1, 1), p = g.attributes.position;
      for (let i = 0; i < p.count; i++) { const t = p.getX(i) / l + .5; p.setY(i, p.getY(i) * lerp(h0, h1, t) + lift * t); p.setZ(i, p.getZ(i) * lerp(w0, w1, t)); }
      return g;
    };
    // A worn boulder.
    const rock = (r, key = 0, amt = .22, detail = 1) => {
      const g = new T.IcosahedronGeometry(r, detail), p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), y = p.getY(i), z = p.getZ(i), f = 1 + (hash(Math.round(x / r * 40) + key * 3.1, Math.round(y / r * 40) * 1.7 + Math.round(z / r * 40) * 2.3) - .5) * 2 * amt;
        p.setXYZ(i, x * f, y * f, z * f);
      }
      return g;
    };
    // A dome over an oval, seen from above in its UVs. profile(f) is the height at f of the way out.
    const dome = (rx, rz, h, rings = 5, segs = 12, profile = f => 1 - f * f, under = .25) => {
      const pos = [], uv = [], idx = [];
      const at = (k, j) => { const f = k / rings, a = j / segs * TAU, wob = k ? 1 + (hash(j * 3.3, k * 1.9) - .5) * .06 : 1; pos.push(Math.cos(a) * rx * f * wob, h * profile(f), Math.sin(a) * rz * f * wob); uv.push(.5 + Math.cos(a) * f * .5, .5 + Math.sin(a) * f * .5); };
      for (let k = 0; k <= rings; k++) for (let j = 0; j <= segs; j++) at(k, j);
      for (let k = 0; k < rings; k++) for (let j = 0; j < segs; j++) { const a = k * (segs + 1) + j, b = a + segs + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
      const base = pos.length / 3;
      for (let j = 0; j <= segs; j++) { const a = j / segs * TAU; pos.push(Math.cos(a) * rx * .55, -h * under, Math.sin(a) * rz * .55); uv.push(.5 + Math.cos(a) * .5, .5 + Math.sin(a) * .5); }
      for (let j = 0; j < segs; j++) { const a = rings * (segs + 1) + j, b = base + j; idx.push(a, a + 1, b, a + 1, b + 1, b); }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g;
    };
    // A tube along a line of points; rad is a number or rad(t).
    const tube = (pts, rad, sides = 5, flatten = 1) => {
      const n = pts.length, pos = [], idx = [], t = new T.Vector3(), nn = new T.Vector3(0, 1, 0), b = new T.Vector3(), a = new T.Vector3(), c = new T.Vector3();
      for (let i = 0; i < n; i++) {
        a.fromArray(pts[Math.max(0, i - 1)]); c.fromArray(pts[Math.min(n - 1, i + 1)]); t.subVectors(c, a).normalize();
        if (i === 0 && Math.abs(t.y) > .9) nn.set(1, 0, 0);
        nn.addScaledVector(t, -nn.dot(t)).normalize(); b.crossVectors(t, nn);
        const r = typeof rad === 'function' ? rad(i / (n - 1)) : rad;
        for (let j = 0; j <= sides; j++) { const an = j / sides * TAU; pos.push(pts[i][0] + (nn.x * Math.cos(an) * flatten + b.x * Math.sin(an)) * r, pts[i][1] + (nn.y * Math.cos(an) * flatten + b.y * Math.sin(an)) * r, pts[i][2] + (nn.z * Math.cos(an) * flatten + b.z * Math.sin(an)) * r); }
      }
      for (let i = 0; i < n - 1; i++) for (let j = 0; j < sides; j++) { const p = i * (sides + 1) + j, q = p + sides + 1; idx.push(p, p + 1, q, p + 1, q + 1, q); }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); return g;
    };
    const arc = (a, b, sag, n = 6) => { const out = []; for (let i = 0; i <= n; i++) { const t = i / n; out.push([lerp(a[0], b[0], t), lerp(a[1], b[1], t) - Math.sin(t * PI) * sag, lerp(a[2], b[2], t)]); } return out; };

    // A bag gathers many cut pieces into one mesh, coloured face by face. colour is a hex or colour(normal, centre).
    const bag = (withUv = false) => {
      const pos = [], col = [], uvs = [], m4 = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), sc = new T.Vector3(), pp = new T.Vector3(), c = new T.Color();
      const A = new T.Vector3(), B = new T.Vector3(), C = new T.Vector3(), n = new T.Vector3(), mid = new T.Vector3(), u = new T.Vector3(), w = new T.Vector3();
      const api = {
        count: () => pos.length / 9,
        add(geometry, colour, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1, jit = .08) {
          const g = geometry.index ? geometry.toNonIndexed() : geometry, p = g.attributes.position, uv = g.attributes.uv;
          if (typeof s === 'number') sc.set(s, s, s); else sc.set(s[0], s[1], s[2]);
          m4.compose(pp.set(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), sc);
          const flip = sc.x * sc.y * sc.z < 0;
          for (let i = 0; i < p.count; i += 3) {
            const i1 = flip ? i + 2 : i + 1, i2 = flip ? i + 1 : i + 2;
            A.fromBufferAttribute(p, i).applyMatrix4(m4); B.fromBufferAttribute(p, i1).applyMatrix4(m4); C.fromBufferAttribute(p, i2).applyMatrix4(m4);
            let k = colour;
            if (typeof colour === 'function') { n.crossVectors(u.subVectors(B, A), w.subVectors(C, A)).normalize(); mid.copy(A).add(B).add(C).multiplyScalar(1 / 3); k = colour(n, mid); }
            c.set(k); const f = 1 + (rnd() - .5) * 2 * jit;
            pos.push(A.x, A.y, A.z, B.x, B.y, B.z, C.x, C.y, C.z);
            for (let v = 0; v < 3; v++) col.push(c.r * f, c.g * f, c.b * f);
            if (withUv) { if (uv) uvs.push(uv.getX(i), uv.getY(i), uv.getX(i1), uv.getY(i1), uv.getX(i2), uv.getY(i2)); else uvs.push(0, 0, 0, 0, 0, 0); }
          }
          if (g !== geometry) g.dispose(); geometry.dispose();
          return api;
        },
        mesh(parent, mat = flat) {
          const g = keep(new T.BufferGeometry()); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
          if (withUv) g.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
          g.computeVertexNormals(); const m = new T.Mesh(g, mat); m.castShadow = true; if (parent) parent.add(m); return m;
        },
      };
      return api;
    };

    // Limbs that bend: many spines in one mesh. Every vertex rides one station of a spine (its place, heading, back
    // and side), so arms, necks and a whole serpent are re-posed by moving a few dozen points.
    const spines = () => {
      const bind = [], off = [], col = [], lay = [], list = [], parts = []; let stations = 0, fr = null, layer = 0;
      const c = new T.Color(), m4 = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), sc = new T.Vector3(), pp = new T.Vector3(), v = new T.Vector3();
      const vert = (st, ox, oy, oz, k, f) => { bind.push(st); lay.push(layer); off.push(ox, oy, oz); col.push(k.r * f, k.g * f, k.b * f); };
      const api = {
        spine(n) { const s = { start: stations, n, pts: new Float32Array(n * 3) }; stations += n; list.push(s); return s; },
        // What follows goes into mesh number n (build takes one material for each).
        layer(n) { layer = n; return api; },
        // radius(t) -> r or [up, side]; colour(t, around 0..1, i) -> hex
        tube(s, radius, sides, colour, jit = .07) {
          const R = i => { const r = radius(i / (s.n - 1), i); return typeof r === 'number' ? [r, r] : r; };
          for (let i = 0; i < s.n - 1; i++) {
            const r0 = R(i), r1 = R(i + 1);
            for (let j = 0; j < sides; j++) {
              const a0 = j / sides * TAU, a1 = (j + 1) / sides * TAU, k = c.set(colour((i + .5) / (s.n - 1), (j + .5) / sides, i)), f = 1 + (rnd() - .5) * 2 * jit, f2 = 1 + (rnd() - .5) * 2 * jit;
              const P = (ii, r, a) => [s.start + ii, 0, Math.cos(a) * r[0], Math.sin(a) * r[1]];
              const p00 = P(i, r0, a0), p01 = P(i, r0, a1), p10 = P(i + 1, r1, a0), p11 = P(i + 1, r1, a1);
              for (const p of [p00, p01, p10]) vert(p[0], p[1], p[2], p[3], k, f);
              for (const p of [p01, p11, p10]) vert(p[0], p[1], p[2], p[3], k, f2);
            }
          }
          return api;
        },
        // A rigid piece riding station i: x runs along the spine, y is its back, z its side.
        piece(s, i, geometry, colour, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, scale = 1, jit = .07) {
          const g = geometry.index ? geometry.toNonIndexed() : geometry, p = g.attributes.position;
          if (typeof scale === 'number') sc.set(scale, scale, scale); else sc.set(scale[0], scale[1], scale[2]);
          m4.compose(pp.set(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), sc); c.set(colour);
          for (let t = 0; t < p.count; t += 3) { const f = 1 + (rnd() - .5) * 2 * jit; for (let k = 0; k < 3; k++) { v.fromBufferAttribute(p, t + k).applyMatrix4(m4); vert(s.start + clamp(i, 0, s.n - 1), v.x, v.y, v.z, c, f); } }
          if (g !== geometry) g.dispose(); geometry.dispose();
          return api;
        },
        build(parent, mats = [flat]) {
          if (!Array.isArray(mats)) mats = [mats];
          fr = new Float32Array(stations * 12);
          return mats.map((mat, L) => {
            const map = []; for (let i = 0; i < bind.length; i++) if (lay[i] === L) map.push(i);
            const g = keep(new T.BufferGeometry()), n = map.length, c = new Float32Array(n * 3); map.forEach((i, k) => { c[k * 3] = col[i * 3]; c[k * 3 + 1] = col[i * 3 + 1]; c[k * 3 + 2] = col[i * 3 + 2]; });
            const posAttr = new T.BufferAttribute(new Float32Array(n * 3), 3), norAttr = new T.BufferAttribute(new Float32Array(n * 3), 3);
            posAttr.setUsage(T.DynamicDrawUsage); norAttr.setUsage(T.DynamicDrawUsage);
            g.setAttribute('position', posAttr); g.setAttribute('normal', norAttr); g.setAttribute('color', new T.BufferAttribute(c, 3));
            const mesh = new T.Mesh(g, mat); mesh.castShadow = true; mesh.frustumCulled = false; if (parent) parent.add(mesh);
            parts.push({ map, posAttr, norAttr, mesh }); return mesh;
          });
        },
        // Lay a spine through its points (s.pts filled by the caller). up is the first station's back.
        frame(s, ux = 0, uy = 1, uz = 0) {
          const P = s.pts, n = s.n; let nx = ux, ny = uy, nz = uz;
          for (let i = 0; i < n; i++) {
            const a = Math.max(0, i - 1) * 3, b = Math.min(n - 1, i + 1) * 3, o = (s.start + i) * 12;
            let tx = P[b] - P[a], ty = P[b + 1] - P[a + 1], tz = P[b + 2] - P[a + 2], l = Math.hypot(tx, ty, tz) || 1; tx /= l; ty /= l; tz /= l;
            const d = nx * tx + ny * ty + nz * tz; nx -= tx * d; ny -= ty * d; nz -= tz * d; l = Math.hypot(nx, ny, nz);
            if (l < 1e-4) { nx = -ty; ny = tx; nz = 0; l = Math.hypot(nx, ny, nz) || 1; } nx /= l; ny /= l; nz /= l;
            fr[o] = P[i * 3]; fr[o + 1] = P[i * 3 + 1]; fr[o + 2] = P[i * 3 + 2]; fr[o + 3] = tx; fr[o + 4] = ty; fr[o + 5] = tz; fr[o + 6] = nx; fr[o + 7] = ny; fr[o + 8] = nz;
            fr[o + 9] = ty * nz - tz * ny; fr[o + 10] = tz * nx - tx * nz; fr[o + 11] = tx * ny - ty * nx;
          }
        },
        // Forward kinematics: from a root, each joint turns by bend(i) -> [yaw, pitch].
        fk(s, x, y, z, yaw, pitch, seg, bend) {
          const P = s.pts, y0 = yaw, p0 = pitch;
          for (let i = 0; i < s.n; i++) {
            P[i * 3] = x; P[i * 3 + 1] = y; P[i * 3 + 2] = z;
            const l = typeof seg === 'function' ? seg(i) : seg, cp = Math.cos(pitch);
            x += cp * Math.cos(yaw) * l; y += Math.sin(pitch) * l; z += cp * Math.sin(yaw) * l;
            const b = bend(i, i / (s.n - 1)); yaw += b[0]; pitch += b[1];
          }
          api.frame(s, -Math.sin(p0) * Math.cos(y0), Math.cos(p0), -Math.sin(p0) * Math.sin(y0));
        },
        // Put a rigid group on station i (default the last), looking along the spine.
        place(group, s, i = s.n - 1) {
          const o = (s.start + i) * 12;
          m4.set(fr[o + 3], fr[o + 6], fr[o + 9], fr[o], fr[o + 4], fr[o + 7], fr[o + 10], fr[o + 1], fr[o + 5], fr[o + 8], fr[o + 11], fr[o + 2], 0, 0, 0, 1);
          group.position.set(fr[o], fr[o + 1], fr[o + 2]); group.quaternion.setFromRotationMatrix(m4);
        },
        at(s, i, out) { const o = (s.start + i) * 12; out[0] = fr[o]; out[1] = fr[o + 1]; out[2] = fr[o + 2]; return out; },
        update() {
          for (const part of parts) {
            if (!part.mesh.visible) continue;
            const p = part.posAttr.array, nr = part.norAttr.array, map = part.map, n = map.length;
            for (let k = 0; k < n; k++) {
              const i = map[k], o = bind[i] * 12, ox = off[i * 3], oy = off[i * 3 + 1], oz = off[i * 3 + 2];
              p[k * 3] = fr[o] + fr[o + 3] * ox + fr[o + 6] * oy + fr[o + 9] * oz;
              p[k * 3 + 1] = fr[o + 1] + fr[o + 4] * ox + fr[o + 7] * oy + fr[o + 10] * oz;
              p[k * 3 + 2] = fr[o + 2] + fr[o + 5] * ox + fr[o + 8] * oy + fr[o + 11] * oz;
            }
            for (let i = 0; i < n * 3; i += 9) {
              const ax = p[i + 3] - p[i], ay = p[i + 4] - p[i + 1], az = p[i + 5] - p[i + 2], bx = p[i + 6] - p[i], by = p[i + 7] - p[i + 1], bz = p[i + 8] - p[i + 2];
              let x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx; const l = Math.hypot(x, y, z) || 1; x /= l; y /= l; z /= l;
              nr[i] = nr[i + 3] = nr[i + 6] = x; nr[i + 1] = nr[i + 4] = nr[i + 7] = y; nr[i + 2] = nr[i + 5] = nr[i + 8] = z;
            }
            part.posAttr.needsUpdate = true; part.norAttr.needsUpdate = true;
          }
        },
      };
      return api;
    };

    const pivot = (parent, x = 0, y = 0, z = 0) => { const p = new T.Group(); p.position.set(x, y, z); parent.add(p); return p; };
    // Sparks, embers, spit: a handful of small lit shapes moved by hand each frame.
    const motes = (parent, count, geometry, material) => {
      const im = new T.InstancedMesh(keep(geometry), material, count), m4 = new T.Matrix4(), q = new T.Quaternion(), p = new T.Vector3(), s = new T.Vector3();
      im.frustumCulled = false; parent.add(im);
      const set = (i, x, y, z, size) => { im.setMatrixAt(i, m4.compose(p.set(x, y, z), q, s.set(size, size, size))); };
      for (let i = 0; i < count; i++) set(i, 0, -9, 0, 0);
      return { set, done() { im.instanceMatrix.needsUpdate = true; }, mesh: im };
    };
    // Faces that look up carry growth.
    const grown = (base, tops, lean = .45, patch = .35) => n => n.y > lean - rnd() * patch ? tops[Math.floor(rnd() * tops.length)] : Array.isArray(base) ? base[Math.floor(rnd() * base.length)] : base;
    const pick = list => list[Math.floor(rnd() * list.length)];
    const tint = (m, r, g, b) => { if (m && m.color) m.color.setRGB(r, g, b); };

    return { T, rnd, flat, glow, light, paint, skin, strokes, box, cyl, cone, orb, ring, stone, wedge, rock, dome, tube, arc, bag, spines, pivot, motes, grown, pick, tint, keep, glows, solid: m => hook(m, 'skin'),
      dispose() { for (const d of made) d.dispose(); } };
  }

  // How far through an attack the body is: wind (0..1 as the warning runs), hit (1 while it lands, easing off after).
  function striker() {
    const st = { kind: null, wind: 0, hit: 0, dx: 1, dz: 0, yaw: 0, dist: 1, after: 9, t: 0 };
    return (dt, atk) => {
      let w = 0, h = 0;
      if (atk) {
        const warn = Math.max(.05, atk.warn === undefined ? .8 : atk.warn), live = atk.live === undefined ? .3 : atk.live, t = atk.t || 0;
        if (st.kind !== atk.kind || t < st.t - .05) { st.hit *= .3; }
        st.kind = atk.kind; st.t = t;
        const dx = atk.dx === undefined ? 1 : atk.dx, dz = atk.dz === undefined ? 0 : atk.dz, k = Math.min(1, dt * 8 + (st.after > 2 ? 1 : 0));
        st.dx += (dx - st.dx) * k; st.dz += (dz - st.dz) * k;
        st.yaw = Math.atan2(st.dz, st.dx); st.dist = Math.hypot(st.dx, st.dz);
        if (t < warn) w = smooth(t / warn); else if (t < warn + Math.max(live, .12)) h = 1;
        st.after = t - warn;
      } else { st.after += dt; st.t = 0; }
      st.wind += (w - st.wind) * Math.min(1, dt * (w > st.wind ? 16 : 10));
      st.hit += (h - st.hit) * Math.min(1, dt * (h > st.hit ? 30 : 2.6));
      return st;
    };
  }
  // The same for everyone: rise from sleep with weight, shudder when hit.
  function common(K, root, sleepY, wakeY = 0) {
    let shown = -1;
    const bob = .012;
    return s => {
      const awake = clamp(s.awake === undefined ? 1 : s.awake), up = smooth(awake), heave = Math.sin(clamp(awake * 1.15) * PI) * .05, hurt = clamp(s.hurt || 0), t = s.time || 0;
      root.position.y = lerp(sleepY, wakeY, up) + heave * (awake < 1 ? 1 : 0) + Math.sin(t * .9) * bob * (.4 + .6 * up);
      root.position.x = hurt * Math.sin(t * 61) * .018; root.position.z = hurt * Math.cos(t * 53) * .018;
      const h = Math.round(hurt * 8) / 8;
      if (h !== shown) { shown = h; if (K.flat.emissive) K.flat.emissive.setRGB(h * .5, h * .34, h * .28); }
      return up;
    };
  }

  // What every boss carries besides its body: a lit ring on the water under it, slow motes, sheets of water when it
  // comes up, and the shapes its attacks draw (shock ring, whirlpool, beam). All additive, all fading to nothing.
  function effects(K, group, o = {}) {
    const T = K.T, col = o.color || '#9fe8ff', R = o.r || 1.35;
    const fade = (g, fn) => { const p = g.attributes.position, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const v = clamp(fn(p.getX(i), p.getY(i), p.getZ(i), i)); c[i * 3] = c[i * 3 + 1] = c[i * 3 + 2] = v; } g.setAttribute('color', new T.BufferAttribute(c, 3)); return K.keep(g); };
    const mk = (g, m, y = 0, lay = true) => { const mesh = new T.Mesh(g, m); if (lay) mesh.rotation.x = -PI / 2; mesh.position.y = y; mesh.frustumCulled = false; mesh.renderOrder = 6; mesh.visible = false; group.add(mesh); return mesh; };
    const auraMat = K.light(col), runeMat = K.light(o.rune || col), ringMat = K.light(o.ring || '#ffffff'), whirlMat = K.light(o.whirl || '#d8f6ff'), sheetMat = K.light('#e8f8ff'), beamMat = K.light(o.beam || col), coreMat = K.light('#ffffff'), moteMat = K.light(o.mote || col, false);
    const aura = mk(fade(new T.RingGeometry(.08, 1, 40, 4), (x, y) => clamp((Math.hypot(x, y) - .08) / .92) ** 2.5 * Math.sin(clamp((Math.hypot(x, y) - .08) / .92) * PI) * .9), auraMat, .012);
    const rune = mk(fade(new T.RingGeometry(.9, .97, 72, 1), (x, y, z, i) => (i % 73) % 6 < 4 ? 1 : 0), runeMat, .016);
    const rune2 = mk(fade(new T.RingGeometry(.6, .63, 48, 1), (x, y, z, i) => (i % 49) % 4 < 2 ? .8 : 0), runeMat, .016);
    const shock = mk(fade(new T.RingGeometry(.72, 1, 48, 3), (x, y) => ((Math.hypot(x, y) - .72) / .28) ** 2), ringMat, .03);
    const whirl = mk(fade(new T.RingGeometry(.08, 1, 54, 7), (x, y) => { const r = Math.hypot(x, y), a = Math.atan2(y, x); return Math.max(0, Math.sin(a * 3 + r * 11)) ** 2 * (1 - r) * 1.6; }), whirlMat, .035);
    const wall = mk(fade(new T.CylinderGeometry(1, .7, .34, 30, 2, true), (x, y, z, i) => (hash(i % 31, 3) > .45 ? 1 : .15) * (.17 - y) / .34), whirlMat, .17, false);
    const sheets = mk(fade(new T.CylinderGeometry(.72, .92, .8, 26, 2, true), (x, y, z, i) => (hash(i % 27, 7) > .4 ? 1 : .1) * (y + .4) / .8), sheetMat, .36, false);
    const bg = new T.CylinderGeometry(.55, 1, 1, 8, 1, true); bg.translate(0, .5, 0); bg.rotateZ(-PI / 2);
    const beamG = new T.Group(); group.add(beamG); const beam = mk(fade(bg, x => .35 + .65 * x), beamMat, 0, false), core = mk(fade(bg.clone(), () => 1), coreMat, 0, false); beamG.add(beam, core); core.scale.set(1, .4, .4);
    const motes = K.motes(group, 22, new T.OctahedronGeometry(.022), moteMat); motes.mesh.renderOrder = 6;
    let spin = 0;
    return (dt, s, a, up, x = {}) => {
      const t = s.time || 0, ph = s.phase | 0, mad = ph >= 3 ? 1 : ph === 2 ? .5 : 0, w = a.wind * up, h = a.hit * up, on = Math.max(w, h), hurt = s.hurt || 0, k = a.kind;
      const glowing = up * (.1 + .05 * Math.sin(t * 2.1) + .45 * w + .3 * h + .16 * mad + .4 * hurt);
      aura.visible = rune.visible = rune2.visible = glowing > .01; auraMat.opacity = glowing; aura.scale.setScalar(R * (1 + .04 * Math.sin(t * 1.3)));
      runeMat.opacity = up * (.14 + .6 * w + .2 * mad); rune.scale.setScalar(R * 1.03); rune.rotation.z = t * .18; rune2.scale.setScalar(R * 1.03); rune2.rotation.z = -t * .3;
      moteMat.opacity = up * (.55 + .4 * on);
      const rising = Math.sin(clamp(s.awake === undefined ? 1 : s.awake) * PI); sheets.visible = rising > .03; sheetMat.opacity = rising * .32; sheets.rotation.y = t * 2.6; sheets.scale.set(R * .72, .5 + rising * .9, R * .72); sheets.position.y = .2 + rising * .25;
      // Shock ring: gathers in while it winds up, bursts out when it lands.
      const at = x.at || [0, 0], after = a.after;
      if (k === 'ring' && (w > .02 || (after >= 0 && after < .75))) { shock.visible = true; shock.position.set(at[0], .03, at[1]); if (after < 0) { shock.scale.setScalar(R * lerp(1.9, .55, w)); ringMat.opacity = .25 * w; } else { const u = after / .75; shock.scale.setScalar(R * lerp(.35, 2.1, Math.sqrt(u))); ringMat.opacity = (1 - u) * .6 * up; } } else shock.visible = false;
      // Whirlpool.
      const wh = k === 'whirl' ? on : 0; spin += dt * (1.5 + 11 * wh); whirl.visible = wall.visible = wh > .02; whirlMat.opacity = .2 * w + .5 * h; whirl.rotation.z = -spin; wall.rotation.y = spin * 1.3; whirl.scale.setScalar(R * (.95 + .45 * on)); wall.scale.set(R * (.8 + .4 * on), .6 + h, R * (.8 + .4 * on)); whirl.position.set(at[0], .035, at[1]); wall.position.set(at[0], .1 + .1 * h, at[1]);
      // Beam: a thin flickering thread while it aims, the full breath when it fires.
      const m = x.mouth, bm = k === 'beam' && m ? on : 0; beam.visible = core.visible = bm > .02;
      if (bm > .02) { const ty = x.targetY || 0, dx = a.dx - m[0], dz = a.dz - m[2], dy = ty - m[1], flat = Math.hypot(dx, dz), len = (Math.hypot(flat, dy) + .5) * (h > .05 ? 1 : .9), wd = (x.beamW || .11) * (.12 * w * (.6 + .4 * Math.sin(t * 40)) + h * (1 + .12 * Math.sin(t * 50)));
        beamG.position.set(m[0], m[1], m[2]); beamG.rotation.set(0, -Math.atan2(dz, dx), Math.atan2(dy, flat)); beamG.scale.set(len, wd, wd); beamMat.opacity = .5 * w + .9 * h; coreMat.opacity = .3 * w + h; }
      for (let i = 0; i < 22; i++) { const an = hash(i) * TAU + t * .15 * (i % 2 ? 1 : -1), r = R * (.3 + .65 * hash(i, 2)), life = (t * (.12 + .1 * hash(i, 3)) * (1 + on) + hash(i, 4)) % 1; motes.set(i, Math.cos(an) * r, life * (.5 + hash(i, 5)), Math.sin(an) * r, Math.sin(life * PI) * (.7 + mad * .6 + on)); }
      motes.done();
    };
  }

  const builders = {};

  // ---- The Hundredth Watcher: the biggest of the stone figures, stacked blocks under moss, holding a lit bowl ----
  builders.hundredth = (K, group) => {
    const { T, bag, pivot, stone, rock, box, cyl, cone, orb, ring, grown, rnd } = K;
    const ST = ['#8f958a', '#7c837b', '#a2a596'], MOSS = ['#6f9a3a', '#8ab446', '#4f7d2f'], DARK = '#343b3a', BARK = '#5a4632';
    const mossy = grown(ST, MOSS, .86, .3), capped = grown(ST, MOSS, .6, .45), bare = grown(ST, MOSS, .96, .1);
    const root = pivot(group), rise = common(K, root, -1.03), hitter = striker(), fx = effects(K, group, { color: '#ffb648', r: 1.25, beam: '#ffd27a' });
    const eyeMat = K.glow('#ffb648'), fireMat = K.glow('#ffd27a'), oilMat = K.glow('#e8742a'), crackMat = K.glow('#ff8a3a');
    const tree = (b, x, y, z, s, lean = 0) => {
      b.add(cyl(.012 * s, .024 * s, .17 * s, 5), BARK, x, y + .085 * s, z, lean, 0, lean * .6);
      for (let i = 0; i < 4; i++) b.add(rock(.075 * s * (1 - i * .12), i + x * 9, .25), K.pick(MOSS), x + (rnd() - .5) * .09 * s, y + (.19 + i * .035) * s, z + (rnd() - .5) * .09 * s, 0, rnd() * 3, 0, [1, .7, 1]);
    };
    const drips = (b, n, at) => { for (let i = 0; i < n; i++) { const l = .07 + rnd() * .2, p = at(i / n, i); b.add(box(.03 + rnd() * .02, l, .03), K.pick(MOSS), p[0], p[1] - l / 2, p[2]); } };
    const fern = (b, x, y, z, s = 1) => { for (let i = 0; i < 4; i++) b.add(cone(.012 * s, .1 * s, 4), MOSS[i % 3], x, y + .03 * s, z, Math.cos(i * 1.57) * .7, 0, Math.sin(i * 1.57) * .7); };
    const figure = (b, x, y, z, s, ry) => { b.add(cyl(.03 * s, .045 * s, .09 * s, 6), mossy, x, y + .045 * s, z).add(orb(.046 * s, 6, 4), capped, x, y + .12 * s, z, 0, ry, 0).add(cyl(.017 * s, .017 * s, .1 * s, 6), ST[1], x, y + .125 * s, z, Math.PI / 2, ry, 0); };

    // Legs and hips stay under the water.
    const low = bag();
    low.add(stone(.6, .5, .88, 1), mossy, 0, -.27, 0);
    for (const side of [1, -1]) low.add(stone(.3, .62, .32, 2 + side), bare, .02, -.8, side * .24).add(stone(.4, .16, .4, 5 + side), bare, .05, -1.14, side * .24);
    for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + .3; low.add(stone(.2, .16, .22, 10 + i), mossy, Math.cos(a) * .36, -.06, Math.sin(a) * .47, 0, a, 0); }
    low.mesh(root);

    const torso = pivot(root, 0, .05, 0), body = bag(), lost = bag(), crack2 = bag(), crack3 = bag();
    body.add(stone(.5, .3, .7, 20), mossy, 0, .1, 0, 0, .1, 0).add(stone(.64, .5, 1.04, 21, .07), mossy, 0, .47, 0, 0, 0, .03);
    body.add(stone(.1, .34, .52, 22), bare, .34, .47, 0).add(ring(.115, .024, 10), DARK, .392, .49, 0, 0, Math.PI / 2, 0).add(orb(.04, 6, 4), DARK, .392, .49, 0);
    for (const side of [1, -1]) body.add(box(.02, .22, .03), DARK, .392, .47, side * .2).add(stone(.12, .12, .2, 23 + side), bare, .33, .24, side * .24);
    for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; body.add(stone(.13, .09, .13, 30 + i), mossy, Math.cos(a) * .2 + .02, .76, Math.sin(a) * .24, 0, a, 0); }
    for (const side of [1, -1]) body.add(rock(.27, 40 + side, .2), capped, 0, .72, side * .62, 0, 0, 0, [1.05, .82, 1]);
    body.add(stone(.16, .66, .64, 44), mossy, -.36, .52, 0, 0, 0, .12).add(stone(.1, .34, .13, 45), mossy, -.43, .98, .2, 0, 0, .2).add(stone(.1, .26, .13, 46), mossy, -.45, .93, -.17, 0, 0, .25);
    drips(body, 10, t => [.325, .72, -.48 + t * .96 + (rnd() - .5) * .04]); drips(body, 6, t => [-.2 + t * .4, .72, .53]); drips(body, 6, t => [-.2 + t * .4, .72, -.53]);
    for (const side of [1, -1]) drips(body, 7, t => [Math.cos(t * TAU) * .25, .72, side * .62 + Math.sin(t * TAU) * .25]);
    tree(body, -.05, .9, -.66, 1.5, .12); tree(body, .1, .88, -.52, .9, -.1); tree(body, -.42, 1.1, .2, 1.1, .1); fern(body, .12, .9, .5); fern(body, -.2, .74, .1, 1.2); fern(body, -.36, .86, -.3, 1.3);
    figure(body, .12, .92, -.72, 1, .8);
    tree(lost, -.02, .92, .68, 1.7, -.12); tree(lost, .14, .9, .56, .8, .1); figure(lost, -.14, .92, .56, 1.2, -.6); figure(lost, .08, .93, .74, .8, -.2);
    lost.add(stone(.2, .16, .3, 47), capped, .2, .8, .3, 0, .3, 0);
    const zig = (b, pts, w = .028) => { for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], c = pts[i + 1], l = Math.hypot(c[0] - a[0], c[1] - a[1]); b.add(box(w, l + .01, w), '#ffffff', a[2] === undefined ? .398 : a[2], (a[1] + c[1]) / 2, (a[0] + c[0]) / 2, -Math.atan2(c[0] - a[0], c[1] - a[1]), 0, 0); } };
    zig(crack2, [[-.3, .7], [-.22, .56], [-.3, .46], [-.18, .34], [-.24, .2]]); zig(crack2, [[.36, .3], [.3, .42], [.4, .5]]);
    zig(crack3, [[.14, .72], [.2, .6], [.12, .52], [.22, .36], [.14, .24], [.2, .1]]); zig(crack3, [[-.42, .62], [-.36, .5], [-.44, .4]]); crack3.add(rock(.06, 3, .3), '#ffffff', .2, .78, .3);
    const rb = bag(); rb.add(ring(.07, .02, 10), '#ffffff', .402, .49, 0, 0, Math.PI / 2, 0); for (const side of [1, -1]) rb.add(box(.02, .16, .022), '#ffffff', .402, .47, side * .2).add(box(.02, .03, .1), '#ffffff', .402, .3, side * .12); rb.mesh(torso, eyeMat);
    body.mesh(torso); const lostMesh = lost.mesh(torso), c2 = crack2.mesh(torso, crackMat), c3 = crack3.mesh(torso, crackMat);

    // The round head of the small figures, with one lit slit instead of their two holes.
    const head = pivot(torso, .04, .82, 0), hb = bag(), eye = bag(); head.scale.setScalar(1.2);
    hb.add(orb(.34, 10, 6), grown(ST, MOSS, .97, .1), 0, .26, 0, 0, 0, 0, [1, .92, 1.07]);
    for (const side of [1, -1]) hb.add(cyl(.135, .135, .08, 9), bare, 0, .24, side * .375, Math.PI / 2, 0, 0).add(cyl(.075, .075, .09, 9), DARK, 0, .24, side * .38, Math.PI / 2, 0, 0).add(ring(.05, .013, 8), DARK, .31, .17, side * .19, 0, Math.PI / 2 - side * .5, 0);
    hb.add(stone(.09, .34, .5, 50), bare, .29, .22, 0).add(stone(.11, .07, .54, 51), bare, .33, .37, 0, 0, 0, -.12).add(box(.02, .022, .15), DARK, .338, .12, 0).add(box(.02, .16, .03), DARK, .338, .2, 0);
    hb.add(rock(.3, 7, .2), K.pick(MOSS), -.06, .5, 0, 0, 0, 0, [.78, .36, .86]);
    drips(hb, 12, t => [Math.cos(t * TAU) * .22 - .06, .52, Math.sin(t * TAU) * .25]);
    for (let i = 0; i < 6; i++) { const a = i * 1.1, r = .05 + (i % 3) * .07, x = Math.cos(a) * r - .03, z = Math.sin(a) * r, hgt = .09 + (i % 2) * .05; hb.add(cyl(.006, .009, hgt, 4), '#5d7a34', x, .62 + hgt / 2, z); for (const sd of [1, -1]) hb.add(orb(.035, 5, 3), '#9cc552', x + sd * .03 * Math.cos(a), .63 + hgt, z + sd * .03 * Math.sin(a), 0, a, sd * .5, [1, .25, .6]); }
    eye.add(box(.03, .085, .36), '#ffffff', .338, .26, 0);
    hb.mesh(head); eye.mesh(head, eyeMat);

    const arm = side => {
      const sh = pivot(torso, 0, .72, side * .68), up = bag(), el = pivot(sh, 0, -.5, 0), fore = bag();
      up.add(stone(.2, .44, .23, 60 + side), mossy, 0, -.26, 0).add(stone(.24, .06, .27, 61), DARK, 0, -.44, 0).add(rock(.13, 62 + side, .2), capped, 0, -.5, 0);
      fore.add(stone(.27, .46, .31, 63 + side, .08), mossy, 0, -.27, 0).add(stone(.3, .06, .34, 64), DARK, 0, -.44, 0).add(stone(.37, .3, .4, 65 + side, .1), mossy, .02, -.63, 0);
      for (let i = 0; i < 4; i++) fore.add(stone(.11, .15, .085, 70 + i), bare, .17, -.8, -.15 + i * .1);
      fore.add(stone(.1, .13, .1, 75), bare, .02, -.76, -side * .24);
      drips(fore, 6, t => [.14, -.06, -.14 + t * .28]); drips(up, 4, t => [.1, -.06, -.1 + t * .2]);
      up.mesh(sh); fore.mesh(el);
      return { sh, el };
    };
    const R = arm(1), L = arm(-1);
    // The bowl rides the left fist and is kept level.
    const bowl = pivot(L.el, .2, -.72, .2), bb = bag(), oil = bag(), flames = pivot(bowl, 0, .1, 0), fb = bag();
    bb.add(cyl(.37, .2, .17, 11), bare, 0, 0, 0).add(cyl(.33, .33, .02, 11), DARK, 0, .082, 0).add(ring(.35, .032, 11), ST[2], 0, .085, 0, Math.PI / 2, 0, 0).add(cyl(.12, .16, .08, 8), bare, 0, -.12, 0);
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; bb.add(box(.05, .1, .02), DARK, Math.cos(a) * .3, -.01, Math.sin(a) * .3, 0, -a + Math.PI / 2, 0); }
    oil.add(cyl(.27, .27, .02, 10), '#ffffff', 0, .095, 0);
    for (let i = 0; i < 6; i++) { const a = i * 1.05, r = i ? .12 : 0; fb.add(cone(.07 - (i % 2) * .02, .26 - (i % 3) * .05, 5), '#ffffff', Math.cos(a) * r, .12, Math.sin(a) * r); }
    bb.mesh(bowl); oil.mesh(bowl, oilMat); fb.mesh(flames, fireMat);
    const embers = K.motes(group, 18, new T.OctahedronGeometry(.04), fireMat), from = new T.Vector3(.5, 1.6, -.3), tmp = new T.Vector3();

    return (dt, s) => {
      const up = rise(s), a = hitter(dt, s.attack), t = s.time, ph = s.phase | 0, mad = ph >= 3 ? 1 : ph === 2 ? .5 : 0, w = a.wind * up, h = a.hit * up, on = Math.max(w, h), face = -clamp(a.yaw, -1.2, 1.2);
      let lean = .03 * Math.sin(t * .8) + .02, twist = .07 * Math.sin(t * .45), rz = .12 + .04 * Math.sin(t * .7), rout = .14, re = .28, lz = .62 + .03 * Math.sin(t * 1.1), le = .95, nod = .2 + .04 * Math.sin(t * .6), look = .25 * Math.sin(t * .33);
      if (a.kind === 'slam') { twist = lerp(twist, face * .85, on); lean += .22 * w - .42 * h; rz += 2.8 * w + 1.2 * h; re += .5 * w - .25 * h; nod += -.2 * w + .25 * h; }
      else if (a.kind === 'sweep') { twist = lerp(twist, face * .6, on) - .95 * w + 1.05 * h; lean -= .3 * on; rz += 1.25 * on; rout += 1.0 * w + .25 * h; re -= .2 * on; }
      else if (a.kind === 'rain') { twist = lerp(twist, face * .5, on); lean += .24 * w - .22 * h; lz += 1.55 * w + .95 * h; le -= .55 * w + .2 * h; nod -= .3 * w; rz += .5 * on; rout += .5 * on; }
      else { lean += .16 * h; nod -= .2 * h; }
      lean += (s.hurt || 0) * .06; look = lerp(look, face * .55, on);
      torso.rotation.set(0, twist, lean); head.rotation.set(0, look, nod);
      lz = lerp(.04, lz, up); le = lerp(.06, le, up);
      R.sh.rotation.set(-rout, 0, rz); R.el.rotation.z = re; L.sh.rotation.set(.16, 0, lz); L.el.rotation.z = le;
      bowl.rotation.z = -(lean + lz + le);
      const lit = smooth(up * 1.6 - .5), flick = .8 + .12 * Math.sin(t * 9.1) + .08 * Math.sin(t * 15.7), red = mad;
      K.tint(eyeMat, lit * flick, lit * flick * lerp(.68, .22, red), lit * flick * lerp(.26, .1, red));
      K.tint(fireMat, 1, lerp(.78, .5, red) * flick, lerp(.36, .16, red) * flick); K.tint(oilMat, .9 * lit + .05, .34 * lit * flick + .04, .1 * lit + .03);
      K.tint(crackMat, 1, .5 * flick, .2 * flick);
      flames.visible = lit > .2; flames.scale.setScalar(lit * (.75 + .25 * flick + w * 1.1 + mad * .4)); flames.rotation.y = t * 1.3;
      lostMesh.visible = ph < 3; c2.visible = ph >= 2; c3.visible = ph >= 3;
      // Embers leave the bowl when it is thrown forward.
      const fly = a.kind === 'rain' && a.after >= 0 && a.after < 1.5;
      if (fly && a.after < .08) { bowl.getWorldPosition(tmp); group.worldToLocal(tmp); from.copy(tmp); }
      for (let i = 0; i < 18; i++) {
        const u = fly ? clamp((a.after - i * .018) / .85) : 0, r = .12 + (i % 5) * .09, an = i * 2.4;
        if (u <= 0 || u >= 1) embers.set(i, 0, -9, 0, 0);
        else embers.set(i, lerp(from.x, a.dx + Math.cos(an) * r, u), lerp(from.y + .1, 0, u) + 4 * u * (1 - u) * .8, lerp(from.z, a.dz + Math.sin(an) * r, u), .7 + .5 * Math.sin(t * 20 + i));
      }
      embers.done(); fx(dt, s, a, up);
    };
  };

  // ---- Knotmother: the one true kraken. A printed mantle, one great eye, eight arms that come up one by one ----
  builders.knotmother = (K, group) => {
    const { T, bag, pivot, rock, box, cyl, cone, orb, rnd } = K;
    const WINE = '#8a2630', DEEP = '#5c1626', ORANGE = '#d9603a', CREAM = '#f1d7b0', PINK = '#e9a79a';
    const root = pivot(group), rise = common(K, root, -1.25, -.02), hitter = striker(), fx = effects(K, group, { color: '#ff7a5a', r: 1.5 });
    const skin = K.skin(K.paint(256, 256, (x, W, H) => {
      x.fillStyle = WINE; x.fillRect(0, 0, W, H);
      K.strokes(x, W, H, 260, [DEEP, '#a23434', '#7a1f2c'], 26, 9, 1.57);
      for (let i = 0; i < 90; i++) {
        const px = rnd() * W, py = rnd() * H, r = 7 + rnd() * 13 * (.4 + py / H);
        x.fillStyle = CREAM; x.beginPath(); x.ellipse(px, py, r * 1.25, r * 1.05, rnd(), 0, TAU); x.fill();
        x.fillStyle = ORANGE; x.beginPath(); x.ellipse(px, py, r, r * .8, rnd(), 0, TAU); x.fill();
        x.fillStyle = WINE; x.beginPath(); x.arc(px + 1, py + 1, r * .38, 0, TAU); x.fill();
      }
      K.strokes(x, W, H, 120, ['#f4b08a', DEEP], 10, 3);
    }));
    const eyeMat = K.glow('#f6b63c'), sparkMat = K.glow('#ffffff'), pulseMat = K.glow('#ff7a4a');
    // Mantle: a tall sack leaning back, with fins at its tip and warts down its ridge.
    const mantle = pivot(root, -.12, .1, 0), mb = bag(true), wb = bag(), pb = bag();
    mb.add(orb(.5, 12, 8), '#ffffff', -.42, .46, 0, 0, 0, -.62, [1.3, .9, .86], .12).add(orb(.38, 11, 7), '#ffffff', .12, .08, 0, 0, 0, 0, [1.05, .8, 1.2], .12);
    for (let i = 0; i < 9; i++) { const t = i / 8, x = .12 - t * 1.0, y = .43 + t * .62 - t * t * .1; wb.add(rock(.05 + .035 * Math.sin(t * PI), i, .3), i % 2 ? DEEP : WINE, x, y, (rnd() - .5) * .1); if (i > 1) pb.add(rock(.028, i + 20, .2), '#ffffff', x + .05, y - .02, (i % 2 ? 1 : -1) * (.2 + .1 * Math.sin(t * PI))); }
    for (const side of [1, -1]) {
      wb.add(cone(.2, .5, 4), WINE, -.98, .98, side * .2, side * 1.25, 0, .9, [1, 1, .16]).add(cone(.13, .36, 4), ORANGE, -.96, .97, side * .2, side * 1.25, 0, .9, [1, 1, .2]);
      wb.add(cyl(.07, .1, .22, 6), DEEP, .16, .0, side * .44, side * .5, 0, -.9).add(cyl(.045, .045, .03, 6), '#1a0a10', .25, .07, side * .49, side * .5, 0, -.9);
      for (let i = 0; i < 5; i++) wb.add(rock(.04 + rnd() * .03, 40 + i, .3), K.pick([DEEP, WINE, ORANGE]), -.1 - rnd() * .6, .25 + rnd() * .3, side * (.33 + rnd() * .08));
    }
    // A skirt of web between the arm roots, pale underneath.
    wb.add(K.dome(.56, .6, .2, 3, 16, f => 1 - f * f * f), n => n.y > .1 ? WINE : CREAM, .08, -.22, 0);
    for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; wb.add(cone(.03, .09, 4), i % 2 ? CREAM : ORANGE, .08 + Math.cos(a) * .55, -.2, Math.sin(a) * .59, 0, 0, 0); }
    mb.mesh(mantle, skin); wb.mesh(mantle); const pulse = pb.mesh(mantle, pulseMat);
    // The eye: gold, with the flat bar of a pupil, under a heavy lid.
    const eye = pivot(mantle, .36, .3, 0), eb = bag(), ib = bag(), lidUp = pivot(eye), lb = bag(), sb = bag(); eye.rotation.z = .55;
    ib.add(orb(.215, 12, 8), '#ffffff', 0, 0, 0, 0, 0, 0, [.9, 1, 1]);
    eb.add(cyl(.15, .15, .02, 12), '#b5471c', .188, 0, 0, 0, 0, Math.PI / 2).add(box(.03, .07, .25), '#120a0c', .2, 0, 0).add(box(.03, .1, .1), '#120a0c', .2, 0, .1).add(box(.03, .1, .1), '#120a0c', .2, 0, -.1);
    sb.add(orb(.03, 5, 4), '#ffffff', .19, .09, .07);
    for (let i = 0; i < 11; i++) { const a = i / 11 * TAU; eb.add(cone(.035, .11 + (i % 3) * .04, 4), i % 2 ? DEEP : WINE, -.02, Math.cos(a) * .25, Math.sin(a) * .25, a, 0, -1.0); }
    eb.add(K.ring(.225, .05, 12), DEEP, .03, 0, 0, 0, Math.PI / 2, 0);
    lb.add(new T.SphereGeometry(.235, 10, 4, 0, TAU, 0, 1.25), WINE, 0, 0, 0).add(new T.SphereGeometry(.24, 10, 2, 0, TAU, .95, .3), ORANGE, 0, 0, 0);
    ib.mesh(eye, eyeMat); eb.mesh(eye); sb.mesh(eye, sparkMat); lb.mesh(lidUp);

    // Eight arms.
    const S = K.spines(), N = 20, arms = [];
    for (let i = 0; i < 8; i++) {
      const sp = S.spine(N), ang = (i + .5) / 8 * TAU, big = 1 - .12 * (i % 3);
      S.tube(sp, t => { const r = (.118 * (1 - t) ** .8 + .014) * big; return [r * .8, r]; }, 6, (t, around, k) => Math.abs(around - .5) < .19 ? (k % 2 ? CREAM : PINK) : hash(k * 7.1 + i, Math.floor(around * 6)) > .66 ? ORANGE : hash(k, i) > .5 ? WINE : DEEP);
      for (let k = 1; k < N - 1; k++) { const t = k / (N - 1), r = (.118 * (1 - t) ** .8 + .014) * big; for (const sd of [1, -1]) S.piece(sp, k, cyl(r * .42, r * .5, r * .3, 6), '#f7e6cf', 0, -r * .86, sd * r * .42).piece(sp, k, cyl(r * .2, r * .2, r * .34, 5), '#b3565a', 0, -r * .88, sd * r * .42); }
      arms.push({ sp, ang, ph: i * 1.7, x: .08 + Math.cos(ang) * .36, z: Math.sin(ang) * .4, len: .112 * big, stump: 0 });
    }
    S.build(root);
    const IDLE = [.62, .1, -.25, .05], pose = [0, 0, 0, 0];
    return (dt, s) => {
      const up = rise(s), a = hitter(dt, s.attack), t = s.time, ph = s.phase | 0, w = a.wind * up, h = a.hit * up, mad = ph >= 3 ? 1 : ph === 2 ? .45 : 0;
      // Which arm answers: the one whose root is nearest the target.
      let lead = 0, best = 9; arms.forEach((m, i) => { const d = Math.abs(wrap(m.ang - a.yaw)) + (m.stump > .5 ? 3 : 0); if (d < best) { best = d; lead = i; } });
      arms.forEach((m, i) => {
        const gone = (ph >= 2 && i === 5) || (ph >= 3 && (i === 2 || i === 7)); m.stump += ((gone ? 1 : 0) - m.stump) * Math.min(1, dt * 3);
        let yaw = m.ang + .12 * Math.sin(t * .5 + m.ph), p0 = IDLE[0] + .1 * Math.sin(t * .7 + m.ph), r1 = IDLE[1] + .02 * Math.sin(t * .9 + m.ph * 2), r2 = IDLE[2] + .05 * Math.sin(t * 1.1 + m.ph), wave = IDLE[3] + mad * .05, reach = 1;
        const mine = i === lead;
        if (a.kind === 'slam' && mine) { yaw = lerp(yaw, a.yaw, Math.max(w, h)); p0 += (1.42 - p0) * w + (.5 - p0) * h; r1 += (.0 - r1) * w + (-.058 - r1) * h; r2 += (.09 - r2) * w + (0 - r2) * h; reach = 1 + .25 * h; }
        else if (a.kind === 'sweep' && mine) { yaw = lerp(yaw, a.yaw - 1.25, w) + (a.yaw + 1.0 - yaw) * 0; yaw = lerp(yaw, a.yaw + 1.05, h); p0 += (.55 - p0) * w + (.42 - p0) * h; r1 += (-.05 - r1) * w + (-.048 - r1) * h; r2 += (.02 - r2) * w + (.0 - r2) * h; wave += .09 * w - .1 * h; reach = 1 + .2 * h; }
        else if (a.kind === 'ring') { p0 += (1.05 - p0) * w + (.44 - p0) * h; r1 += (-.02 - r1) * w + (-.05 - r1) * h; r2 += (.05 - r2) * w + (.01 - r2) * h; reach = 1 + .12 * h; }
        else if (a.kind && a.hit > .01) { r2 -= .12 * h; p0 += .25 * h; }
        // Asleep the arms lie folded under; a lost arm is a short stump.
        p0 = lerp(-.5, p0, up); r1 = lerp(.02, r1, up); const cut = 1 - m.stump * .72;
        S.fk(m.sp, m.x, -.16, m.z, yaw, p0, k => m.len * reach * cut * (1 - k * .012), (k, tt) => [wave * Math.sin(t * 1.3 + m.ph + k * .55) + (a.kind === 'sweep' && mine ? (w - h) * .05 : 0), (tt < .45 ? r1 : r2) * (1 + m.stump)]);
      });
      S.update(); fx(dt, s, a, up);
      mantle.rotation.z = .05 * Math.sin(t * .8) + .12 * w - .16 * h + (s.hurt || 0) * .08; mantle.rotation.y = lerp(.1 * Math.sin(t * .4), -clamp(a.yaw, -.9, .9) * .7, Math.max(w, h));
      mantle.scale.set(1 + .025 * Math.sin(t * 1.6), 1 + .03 * Math.sin(t * 1.6 + 1), 1 - .025 * Math.sin(t * 1.6));
      const blink = Math.max(0, Math.sin(t * .37 + 1) * 40 - 39), shut = Math.max(1 - smooth(up * 2 - .6), blink, (s.hurt || 0) * .7) - w * .2;
      lidUp.rotation.z = lerp(.75, -.82, clamp(shut + .12 + mad * .12));
      eye.rotation.y = lerp(.2 * Math.sin(t * .6), 0, Math.max(w, h)); eye.rotation.z = .55 + .08 * Math.sin(t * .5);
      K.tint(eyeMat, lerp(.96, 1, mad), lerp(.7, .28, mad), lerp(.22, .12, mad)); pulse.visible = ph >= 2; K.tint(pulseMat, 1, .3 + .25 * Math.sin(t * 4), .2);
    };
  };

  // ---- The Seven-Necked: a broad barnacled back low in the water, seven necks that each mind their own business ----
  builders.hydra = (K, group) => {
    const { T, bag, pivot, rock, stone, box, cyl, cone, orb, rnd } = K;
    const TEAL = ['#2f5f5a', '#27504e', '#3a6e62'], OCHRE = '#d9b36a', OCHRE2 = '#c2924a', RED = '#c23a2e', DRED = '#8e2424', BONE = '#ece2c6', SHELL = '#cfc9b0';
    const root = pivot(group), rise = common(K, root, -1.05, 0), hitter = striker(), fx = effects(K, group, { color: '#b9f25a', r: 1.45 });
    const eyeMat = K.glow('#ffd84a'), spitMat = K.glow('#b9f25a');
    const hull = pivot(root), hb = bag(), back = (x, z) => { const f = Math.min(1, Math.hypot(x / .98, z / .72)); return -.12 + .36 * (1 - f * f); };
    hb.add(K.dome(.98, .72, .36, 5, 14, f => 1 - f * f, 1.1), n => n.y < -.2 ? OCHRE2 : K.pick(TEAL), -.1, -.12, 0);
    // Keeled plates down the back, crusts of barnacle, weed, old harpoons.
    for (let i = 0; i < 9; i++) { const x = .45 - i * .15, s = .6 + Math.sin(i / 8 * PI) * .7; hb.add(cone(.13 * s, .3 * s, 4), i % 2 ? RED : DRED, x - .1, back(x, 0) + .1 * s, 0, 0, 0, -.35, [1, 1, .22]); for (const sd of [1, -1]) hb.add(cone(.08 * s, .16 * s, 4), TEAL[2], x - .14, back(x, sd * .3) + .04, sd * .3, 0, 0, -.4, [1, 1, .3]); }
    for (let c = 0; c < 11; c++) { const cx = -.85 + rnd() * 1.5, cz = (rnd() - .5) * 1.0; for (let k = 0; k < 6; k++) { const x = cx + (rnd() - .5) * .2, z = cz + (rnd() - .5) * .2, r = .018 + rnd() * .03; hb.add(cyl(r * .55, r, r * 1.5, 6), k % 3 ? SHELL : '#a9a48e', x - .1, back(x, z) + r * .4, z); } }
    for (let i = 0; i < 14; i++) { const a = rnd() * TAU, x = Math.cos(a) * .86, z = Math.sin(a) * .62, l = .12 + rnd() * .2; hb.add(box(.03, l, .012), K.pick(['#4f8a3a', '#6aa644', '#3c6e34']), x - .1, back(x, z) - l * .3, z, 0, -a, .3); }
    hb.add(cyl(.008, .008, .5, 4), '#3a2c22', -.3, .42, .22, .3, 0, .5).add(cyl(.008, .008, .42, 4), '#3a2c22', -.55, .34, -.2, -.5, 0, .2).add(box(.1, .07, .004), '#d8cfb8', -.2, .58, .28, .3, 0, .5);
    for (const sd of [1, -1]) for (const fx of [.35, -.55]) hb.add(cone(.2, .5, 5), n => n.y > 0 ? TEAL[1] : OCHRE2, fx - .1, -.16, sd * .78, sd * 1.75, 0, fx > 0 ? -.4 : .5, [1, 1, .22]);
    hb.mesh(hull);

    const S = K.spines(), N = 13, necks = [], rad = (t, big) => (.105 - .05 * t + .012 * Math.sin(t * PI * 6) * 0) * big;
    for (let i = 0; i < 7; i++) {
      const sp = S.spine(N), phi = (i - 3) * .37, big = i === 3 ? 1.3 : [1, .86, 1.08, 0, .96, 1.1, .82][i], tone = i % 2 ? TEAL[1] : TEAL[0];
      S.tube(sp, t => { const r = rad(t, big); return [r, r * .9]; }, 6, (t, around, k) => Math.abs(around - .5) < .18 ? (k % 2 ? OCHRE : OCHRE2) : k % 3 === 2 ? '#1f4244' : tone);
      for (let k = 1; k < N; k++) { const t = k / (N - 1), r = rad(t, big), tall = k > N - 4 ? 2.1 : 1; S.piece(sp, k, cone(.03 * big, .1 * big * tall, 4), k % 2 ? RED : DRED, -.02, r + .035 * big * tall, 0, 0, 0, .5, [1, 1, .3]); }
      for (let k = 2; k < N - 2; k += 3) for (const sd of [1, -1]) S.piece(sp, k, cyl(.012, .022, .03, 5), SHELL, 0, .03, sd * rad(k / N, big) * .9, sd * 1.4, 0, 0);
      // The head: a cut skull, swept horns, a frill, and a jaw that drops.
      const head = new T.Group(), jaw = pivot(head, -.01, -.035, 0), b = bag(), jb = bag(), gb = bag(), sc = big * (.95 + .1 * (i % 2)); root.add(head); head.scale.setScalar(sc);
      b.add(rock(.1, i, .16), tone, .02, .035, 0, 0, 0, 0, [1.35, .85, 1.2]).add(K.wedge(.27, .12, .19, .045, .085), tone, .2, .02, 0).add(K.wedge(.16, .05, .2, .03, .12), '#1f4244', .1, .09, 0, 0, 0, -.12).add(cone(.02, .05, 4), BONE, .31, .05, 0, 0, 0, -.5);
      for (const sd of [1, -1]) {
        b.add(cone(.028, .2 + .06 * (i % 3), 5), BONE, -.07, .13, sd * .075, sd * .35, 0, 1.15).add(cone(.06, .2, 4), RED, -.06, .0, sd * .13, sd * 1.2, 0, .9, [1, 1, .2]).add(cone(.045, .15, 4), DRED, -.04, -.05, sd * .12, sd * 1.5, 0, .7, [1, 1, .2]);
        b.add(orb(.012, 4, 3), '#10201f', .3, .04, sd * .035);
        for (let q = 0; q < 4; q++) b.add(cone(.012, .045, 4), BONE, .13 + q * .05, -.035, sd * (.065 - q * .006), Math.PI, 0, 0);
        gb.add(orb(.04, 6, 4), '#ffffff', .1, .075, sd * .085, 0, 0, 0, [1.3, .8, .6]);
        jb.add(cone(.011, .04, 4), BONE, .2, .03, sd * .05).add(cone(.011, .04, 4), BONE, .12, .03, sd * .058);
      }
      if (i === 3) for (let q = 0; q < 5; q++) b.add(cone(.024, .16, 4), q % 2 ? RED : BONE, -.02 - q * .012, .12, (q - 2) * .04, (q - 2) * .22, 0, .7);
      jb.add(K.wedge(.29, .055, .16, .025, .07), OCHRE, .13, -.008, 0).add(box(.16, .012, .07), '#7a1f2c', .11, .022, 0);
      b.mesh(head); jb.mesh(jaw); gb.mesh(head, eyeMat);
      necks.push({ sp, phi, big, head, jaw, ph: i * 2.3 + 1, x: Math.cos(phi) * .58 - .1, z: Math.sin(phi) * .56, len: .095 * big + .012, cut: 0, open: 0 });
    }
    // A tail that lies along the water and lifts a blade at its end.
    const tail = S.spine(12);
    S.tube(tail, t => (.11 * (1 - t) + .018), 6, (t, around, k) => Math.abs(around - .5) < .18 ? OCHRE2 : k % 3 === 2 ? '#1f4244' : TEAL[0]);
    for (let k = 1; k < 12; k++) S.piece(tail, k, cone(.035, .11, 4), k % 2 ? RED : DRED, 0, .09 * (1 - k / 12) + .05, 0, 0, 0, .4, [1, 1, .3]);
    S.piece(tail, 11, cone(.13, .34, 4), RED, .12, 0, 0, 0, 0, -Math.PI / 2, [1, 1, .14]).piece(tail, 11, cone(.08, .24, 4), OCHRE, .1, 0, 0, 0, 0, -Math.PI / 2, [1, 1, .2]);
    S.build(root);
    const spit = K.motes(group, 7, new T.IcosahedronGeometry(.06, 0), spitMat), pos = [0, 0, 0];

    return (dt, s) => {
      const up = rise(s), a = hitter(dt, s.attack), t = s.time, ph = s.phase | 0, w = a.wind * up, h = a.hit * up, on = Math.max(w, h), mad = ph >= 3 ? 1 : ph === 2 ? .5 : 0;
      let lead = 0, best = 9; necks.forEach((m, i) => { const d = Math.abs(wrap(m.phi * 1.2 - a.yaw)) + (m.cut > .5 ? 3 : 0); if (d < best) { best = d; lead = i; } });
      let surge = 0, tip = .02 * Math.sin(t * .7);
      if (a.kind === 'charge') { surge = -.14 * w + .34 * h; tip += .1 * w - .08 * h; }
      hull.position.x = surge; hull.rotation.z = tip; hull.rotation.x = .03 * Math.sin(t * .5) + (s.turn || 0) * .08;
      necks.forEach((m, i) => {
        const gone = (ph >= 2 && i === 6) || (ph >= 3 && i === 0); m.cut += ((gone ? 1 : 0) - m.cut) * Math.min(1, dt * 3);
        const q = t * (.6 + mad * .5) + m.ph;
        let yaw = m.phi * 1.25 + .22 * Math.sin(q * .7), p0 = .95 + .16 * Math.sin(q), r1 = .05 + .03 * Math.sin(q * 1.3), r2 = -.2 + .06 * Math.sin(q * .9 + 1), wave = .06 + mad * .05, open = Math.max(0, Math.sin(q * .5) * 3 - 2.3) * .5, reach = 1;
        const spits = i === 1 || i === 3 || i === 5, mine = i === lead;
        if (a.kind === 'spit' && spits) { yaw = lerp(yaw, a.yaw * .8 + m.phi * .3, on); p0 += (1.38 - p0) * w + (.75 - p0) * h; r1 += (.08 - r1) * w + (0 - r1) * h; r2 += (-.16 - r2) * w + (-.12 - r2) * h; open = Math.max(open, .9 * w + .6 * h); reach = 1 - .1 * w + .12 * h; }
        else if (a.kind === 'sweep' && mine) { yaw = lerp(lerp(yaw, a.yaw - 1.2, w), a.yaw + 1.0, h); p0 += (.32 - p0) * on; r1 += (-.03 - r1) * on; r2 += (.0 - r2) * on; reach = 1 + .25 * h; open = .5 * on; }
        else if (a.kind === 'sweep') { p0 += .25 * on; }
        else if (a.kind === 'charge') { yaw = lerp(yaw, a.yaw * .5 + m.phi * .7, on); p0 += (1.25 - p0) * w + (.34 - p0) * h; r1 += (.1 - r1) * w + (-.03 - r1) * h; r2 += (-.33 - r2) * w + (-.005 - r2) * h; open = Math.max(open, h * .9); reach = 1 - .12 * w + .2 * h; }
        else if (a.kind && a.hit > .01) { p0 += .2 * h; r2 += .08 * h; open = h; }
        p0 = lerp(.04, p0, up); r1 = lerp(0, r1, up); r2 = lerp(-.02, r2, up); m.open += (open - m.open) * Math.min(1, dt * 12);
        S.fk(m.sp, m.x + surge, -.02, m.z, yaw, p0, m.len * reach * (1 - m.cut * .7), (k, tt) => [wave * Math.sin(q * 1.7 + k * .6), tt < .5 ? r1 : r2]);
        S.place(m.head, m.sp); m.head.visible = m.cut < .3; m.jaw.rotation.z = -m.open * .75; m.head.rotateZ(m.open * .2);
      });
      S.fk(tail, -.95 + surge, -.04, 0, PI + .3 * Math.sin(t * .5), .02, .1, (k, tt) => [.16 * Math.sin(t * .9 - k * .5) + (s.turn || 0) * .1, tt > .6 ? .16 * up : 0]);
      S.update();
      K.tint(eyeMat, 1, lerp(.84, .2, mad), lerp(.28, .1, mad));
      // Spit leaves the three mouths together.
      const fly = a.kind === 'spit' && a.after >= 0 && a.after < .5; let n = 0;
      for (const i of [1, 3, 5]) { const m = necks[i], u = fly ? clamp(a.after / .32) : 0; if (fly && u < 1 && m.cut < .3) { S.at(m.sp, N - 1, pos); spit.set(n, lerp(pos[0], a.dx + (i - 3) * .09, u), lerp(pos[1], 0, u) + 4 * u * (1 - u) * .15, lerp(pos[2], a.dz + (i - 3) * .07, u), 1); } else spit.set(n, 0, -9, 0, 0); n++; }
      spit.done(); fx(dt, s, a, up);
    };
  };

  // ---- The Reef Baron: a crab that wears a reef and a wrecked ship's mast; one claw far bigger than the other ----
  builders.gravecrab = (K, group) => {
    const { T, bag, pivot, rock, wedge, box, cyl, cone, orb, rnd } = K;
    const OR = '#d9772e', OR2 = '#e99a4c', CREAM = '#f6e3c0', BROWN = '#8f3a1c', TIP = '#33191a', WOOD = '#5b4330', WOOD2 = '#77593f';
    const REEF = ['#e2543a', '#f08a3c', '#3fa79a', '#d8a93a', '#f3ead8', '#c8478a'];
    const root = pivot(group), rise = common(K, root, -.37, .16), hitter = striker(), shell = pivot(root), fx = effects(K, group, { color: '#ffb07a', r: 1.5 });
    const eyeMat = K.glow('#1c1012'), crackMat = K.glow('#ff9a4a'), polypMat = K.glow('#7af0d8');
    const H = .34, RX = .64, RZ = .9, yAt = (x, z) => { const f = Math.min(1, Math.hypot(x / RX, z / RZ)); return H * (1 - f ** 2.4); };
    const skin = K.skin(K.paint(256, 256, (x, W) => {
      x.fillStyle = OR; x.fillRect(0, 0, W, W);
      K.strokes(x, W, W, 300, [OR2, '#c9601f', '#eaa862'], 22, 8, (px, py) => Math.atan2(py - W / 2, px - W / 2));
      for (let i = 0; i < 34; i++) {
        const a = rnd() * TAU, r = (.5 + rnd() * .46) * W / 2, px = W / 2 + Math.cos(a) * r, py = W / 2 + Math.sin(a) * r, sz = 9 + rnd() * 15;
        x.fillStyle = CREAM; x.beginPath(); x.ellipse(px, py, sz * 1.35, sz * 1.1, a, 0, TAU); x.fill();
        x.fillStyle = BROWN; x.beginPath(); x.ellipse(px, py, sz, sz * .78, a, 0, TAU); x.fill();
        x.fillStyle = '#b5522a'; x.beginPath(); x.ellipse(px - 2, py - 2, sz * .5, sz * .36, a, 0, TAU); x.fill();
      }
      for (let i = 0; i < 70; i++) { const a = i / 70 * TAU, r = W * .485; x.fillStyle = CREAM; x.beginPath(); x.arc(W / 2 + Math.cos(a) * r, W / 2 + Math.sin(a) * r, 3.2, 0, TAU); x.fill(); }
    }));
    const sb = bag(true), fb = bag(), reef = bag(), top = bag(), c2 = bag(), c3 = bag(), pg = bag();
    sb.add(K.dome(RX, RZ, H, 6, 18, f => 1 - f ** 2.4, .5), '#ffffff', 0, 0, 0, 0, 0, 0, 1, .1);
    fb.add(cyl(.5, .36, .14, 10), CREAM, -.02, -.12, 0, 0, 0, 0, [1, 1, 1.35]);
    for (let i = -5; i <= 5; i++) { const a = i * .23; fb.add(cone(.04, .13 - Math.abs(i) * .008, 4), i % 2 ? CREAM : BROWN, Math.cos(a) * RX * .98, .0, Math.sin(a) * RZ * .98, 0, -a, -1.45); }
    fb.add(wedge(.14, .12, .2, .1, .14), BROWN, .56, -.09, 0).add(box(.03, .1, .07), CREAM, .63, -.1, .05).add(box(.03, .1, .07), CREAM, .63, -.1, -.05);
    // The reef: a few kinds, clustered, in a few strong colours.
    const spot = (lo, hi) => { const a = rnd() * TAU, f = lo + rnd() * (hi - lo), x = Math.cos(a) * RX * f - .03, z = Math.sin(a) * RZ * f; return [x, yAt(x, z) - .01, z]; };
    for (let i = 0; i < 9; i++) { const p = spot(0, .66), r = .07 + rnd() * .08; reef.add(rock(r, i, .12), i % 2 ? REEF[3] : REEF[5], p[0], p[1] + r * .2, p[2], 0, rnd() * 3, 0, [1, .62, 1]); }
    for (let i = 0; i < 9; i++) { const p = spot(.1, .7), c = REEF[i % 2], n = 5 + Math.floor(rnd() * 3); for (let k = 0; k < n; k++) { const a = k / n * TAU + rnd(), l = .1 + rnd() * .12; reef.add(cyl(.008, .02, l, 4), c, p[0] + Math.cos(a) * l * .22, p[1] + l * .45, p[2] + Math.sin(a) * l * .22, Math.sin(a) * .45, 0, -Math.cos(a) * .45); pg.add(orb(.016, 4, 3), '#ffffff', p[0] + Math.cos(a) * l * .44, p[1] + l * .93, p[2] + Math.sin(a) * l * .44); } }
    for (let i = 0; i < 6; i++) { const p = spot(.2, .72), r = .09 + rnd() * .07; reef.add(cyl(.02, .03, .08, 5), '#2b7f76', p[0], p[1] + .04, p[2]).add(cyl(r, r * .5, .025, 8), REEF[2], p[0], p[1] + .09, p[2], rnd() * .2, 0, rnd() * .2).add(cyl(r * .6, r * .3, .02, 7), '#62c4b4', p[0] + .02, p[1] + .125, p[2]); }
    for (let i = 0; i < 6; i++) { const p = spot(.15, .7); for (let k = 0; k < 4; k++) { const l = .08 + rnd() * .1, qx = p[0] + (rnd() - .5) * .07, qz = p[2] + (rnd() - .5) * .07; reef.add(cyl(.026, .018, l, 6), k % 2 ? '#8a5ac2' : '#a678d8', qx, p[1] + l / 2, qz).add(cyl(.016, .016, .01, 6), '#3a2358', qx, p[1] + l, qz); } }
    for (let i = 0; i < 7; i++) { const p = spot(.3, .78); reef.add(cyl(.03, .04, .05, 7), '#b8405f', p[0], p[1] + .02, p[2]); for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; reef.add(cone(.01, .07, 4), k % 2 ? '#f6b3c0' : REEF[4], p[0] + Math.cos(a) * .035, p[1] + .07, p[2] + Math.sin(a) * .035, Math.sin(a) * .7, 0, -Math.cos(a) * .7); } }
    for (let i = 0; i < 5; i++) { const p = spot(.3, .75), a = rnd() * 3; reef.add(cone(.11, .2, 5), REEF[5], p[0], p[1] + .1, p[2], 0, a, Math.PI, [1, 1, .1]).add(cone(.07, .14, 5), '#e884b4', p[0], p[1] + .08, p[2], 0, a, Math.PI, [1, 1, .16]); }
    for (let i = 0; i < 12; i++) { const p = spot(.5, .86), l = .08 + rnd() * .12; reef.add(box(.022, l, .008), K.pick(['#4f8a3a', '#6aa644']), p[0], p[1] + l / 2, p[2], 0, rnd() * 3, (rnd() - .5) * .6); }
    for (let i = 0; i < 14; i++) { const p = spot(.4, .9), r = .02 + rnd() * .025; reef.add(rock(r, i + 50, .3), K.pick(['#8c8a7c', '#a59f8c', '#6f7a70']), p[0], p[1], p[2]); }
    // The mast of something it once pulled down, and a few of its ribs.
    const m0 = [-.14, yAt(-.14, .1) - .03, .1], md = [-.24, .95, .14], mp = u => [m0[0] + md[0] * u, m0[1] + md[1] * u, m0[2] + md[2] * u];
    reef.add(K.tube([mp(0), mp(.3), mp(.56)], t => .034 - t * .008, 6), WOOD, 0, 0, 0).add(cyl(.05, .05, .03, 7), WOOD2, ...mp(.2), 0, 0, .25).add(cyl(.05, .05, .03, 7), '#2d2420', ...mp(.42), 0, 0, .25);
    for (const e of [[.5, .1, .55], [.3, .08, -.6], [-.5, .06, .35]]) reef.add(K.tube(K.arc(mp(.5), e, .1, 6), .007, 4), '#cbb98f');
    top.add(K.tube([mp(.56), mp(.8), mp(1.12)], t => .026 - t * .012, 6), WOOD).add(box(.024, .024, .62), WOOD2, ...mp(.86), .1, .3, .25).add(cyl(.07, .05, .07, 7), WOOD2, ...mp(.68), 0, 0, .25);
    top.add(box(.006, .2, .26), '#e9dfc6', mp(.76)[0], mp(.76)[1], mp(.76)[2] - .15, .1, .3, .25).add(box(.006, .12, .2), '#d8ccae', mp(.78)[0], mp(.78)[1] + .02, mp(.78)[2] + .17, .1, .3, .3).add(box(.004, .07, .16), '#c23a2e', mp(1.08)[0] - .06, mp(1.08)[1], mp(1.08)[2] + .03, 0, 1.2, .2);
    for (let i = 0; i < 4; i++) reef.add(wedge(.3, .035, .03, .02, .02, .12), WOOD, -.42 + i * .02, yAt(-.4, -.3 - i * .1) + .1, -.2 - i * .12, 0, 0, 1.2 - i * .08);
    reef.add(box(.05, .012, .44), WOOD2, -.4, yAt(-.4, -.4) + .1, -.38, 0, .12, 0).add(box(.05, .012, .4), WOOD, -.37, yAt(-.4, -.4) + .2, -.4, 0, .12, .1);
    const zig = (b, pts) => { for (let i = 0; i < pts.length - 1; i++) { const p = pts[i], q = pts[i + 1], l = Math.hypot(q[0] - p[0], q[1] - p[1]), mx = (p[0] + q[0]) / 2, mz = (p[1] + q[1]) / 2; b.add(box(l + .03, .05, .045), '#ffffff', mx, yAt(mx, mz) + .02, mz, 0, -Math.atan2(q[1] - p[1], q[0] - p[0]), 0); } };
    zig(c2, [[.55, .3], [.42, .36], [.36, .5], [.22, .52], [.16, .66]]); zig(c2, [[.3, -.6], [.36, -.48], [.5, -.44]]);
    zig(c3, [[-.5, .2], [-.36, .3], [-.3, .46], [-.14, .52], [-.1, .7]]); zig(c3, [[.5, -.2], [.4, -.1], [.44, .04], [.3, .1]]); zig(c3, [[-.1, -.78], [-.2, -.62], [-.12, -.5]]);
    sb.mesh(shell, skin); fb.mesh(shell); reef.mesh(shell); pg.mesh(shell, polypMat); const mastTop = top.mesh(shell), m2 = c2.mesh(shell, crackMat), m3 = c3.mesh(shell, crackMat);
    // Eyes on stalks.
    const stalks = [1, -1].map(sd => { const p = pivot(shell, .56, .03, sd * .17), b = bag(), g = bag(); b.add(cyl(.022, .03, .16, 6), OR, 0, .08, 0).add(orb(.05, 7, 5), '#241416', 0, .18, 0); g.add(orb(.03, 6, 4), '#ffffff', .03, .19, 0).add(orb(.012, 4, 3), '#ffffff', -.01, .215, sd * .02); b.mesh(p); g.mesh(p, eyeMat); return p; });

    // Claws: arm, palm with a fixed finger, and a finger that closes.
    const claw = (sd, sz) => {
      const sh = pivot(shell, .4, -.04, sd * .56), a = bag(), el = pivot(sh, .32 * sz, 0, 0), p = bag(), fin = pivot(el, .4 * sz, .05 * sz, 0), f = bag(), dots = (b, n, x0, x1, y, zr) => { for (let i = 0; i < n; i++) b.add(orb(.022 * sz, 5, 3), CREAM, lerp(x0, x1, rnd()) * sz, y * sz, (rnd() - .5) * zr * sz, 0, 0, 0, [1, .4, 1]); };
      a.add(wedge(.34 * sz, .12 * sz, .13 * sz, .16 * sz, .18 * sz), OR, .16 * sz, 0, 0).add(rock(.1 * sz, 3, .15), OR2, .32 * sz, 0, 0); for (let i = 0; i < 3; i++) a.add(cone(.02 * sz, .06 * sz, 4), CREAM, (.1 + i * .08) * sz, .08 * sz, 0);
      dots(a, 5, .05, .28, .075, .12);
      p.add(rock(.2 * sz, 7, .1), () => K.pick([OR, OR2]), .2 * sz, 0, 0, 0, 0, 0, [1.4, .86, .7]).add(wedge(.3 * sz, .06 * sz, .05 * sz, .1 * sz, .06 * sz), BROWN, .2 * sz, .17 * sz, 0).add(wedge(.36 * sz, .13 * sz, .15 * sz, .03 * sz, .04 * sz, -.02 * sz), CREAM, .58 * sz, -.085 * sz, 0).add(cone(.03 * sz, .08 * sz, 4), TIP, .76 * sz, -.1 * sz, 0, 0, 0, -1.5);
      for (let i = 0; i < 4; i++) p.add(cone(.022 * sz, .05 * sz, 4), CREAM, (.45 + i * .07) * sz, -.02 * sz, 0).add(cone(.03 * sz, .07 * sz, 4), BROWN, (.08 + i * .09) * sz, .13 * sz + i * .01, 0);
      dots(p, 9, .03, .4, .125, .16);
      f.add(wedge(.4 * sz, .13 * sz, .13 * sz, .03 * sz, .04 * sz, -.06 * sz), CREAM, .2 * sz, .02 * sz, 0).add(cone(.03 * sz, .09 * sz, 4), TIP, .41 * sz, -.045 * sz, 0, 0, 0, -1.8).add(rock(.07 * sz, 5, .15), OR2, .0, .02 * sz, 0);
      for (let i = 0; i < 4; i++) f.add(cone(.02 * sz, .05 * sz, 4), CREAM, (.1 + i * .07) * sz, -.05 * sz - i * .008 * sz, 0, Math.PI, 0, 0);
      a.mesh(sh); p.mesh(el); f.mesh(fin); return { sh, el, fin, sd };
    };
    const big = claw(1, 1.55), small = claw(-1, .9);
    // Eight legs, banded.
    const legs = [];
    for (const sd of [1, -1]) for (let k = 0; k < 4; k++) {
      const hip = pivot(shell, .3 - k * .2, -.05, sd * (.62 - Math.abs(k - 1.5) * .04)), a = bag(), knee = pivot(hip, .44, 0, 0), b = bag(), fan = (.75 - k * .42);
      a.add(wedge(.46, .15, .12, .1, .09), () => K.pick([OR, OR2]), .22, 0, 0).add(box(.05, .1, .09), CREAM, .12, 0, 0).add(box(.04, .09, .08), CREAM, .3, 0, 0).add(rock(.055, k, .15), BROWN, .44, 0, 0);
      for (let i = 0; i < 3; i++) a.add(cone(.014, .05, 4), CREAM, .1 + i * .12, .06, 0);
      b.add(wedge(.44, .11, .09, .04, .035), OR, .22, 0, 0).add(box(.04, .07, .06), CREAM, .16, 0, 0).add(box(.03, .05, .045), CREAM, .32, 0, 0).add(cone(.022, .12, 4), TIP, .49, 0, 0, 0, 0, -Math.PI / 2);
      a.mesh(hip); b.mesh(knee); legs.push({ hip, knee, sd, k, fan, ph: (k % 2 ? PI : 0) + (sd > 0 ? 0 : PI) });
    }
    let walk = 0;
    return (dt, s) => {
      const up = rise(s), a = hitter(dt, s.attack), t = s.time, ph = s.phase | 0, w = a.wind * up, h = a.hit * up, on = Math.max(w, h), mad = ph >= 3 ? 1 : ph === 2 ? .5 : 0, face = -clamp(a.yaw, -1.1, 1.1);
      const dir = a.dz >= 0 ? 1 : -1; let slide = 0, crouch = 0, roll = .02 * Math.sin(t * .7), pitch = .02 * Math.sin(t * .9), speed = .6 + (s.pace || 0) * 5, stride = .05 + (s.pace || 0) * .2;
      let by = -.95, bz = .12, be = 1.55, bf = .12 + .1 * Math.max(0, Math.sin(t * .8)), sy = -.75, sz = .1, se = 1.45, sf = .1 + .15 * Math.max(0, Math.sin(t * 1.3 + 2));
      if (a.kind === 'slam') { by = lerp(by, -a.yaw, on); bz += 1.15 * w - .5 * h; be += (.25 - be) * on; bf += .95 * w - .1 * h; pitch += .1 * w - .14 * h; }
      else if (a.kind === 'sweep') { by = lerp(lerp(by, -2.1, w), .75, h); bz += .12 * on; be += (.12 - be) * on; bf += .6 * w; roll -= .08 * w - .1 * h; }
      else if (a.kind === 'charge') { by += .45 * on; be += .4 * on; sy -= .45 * on; se += .4 * on; crouch = .1 * w - .03 * h; slide = dir * (-.12 * w + .34 * h); roll += dir * (.14 * w - .18 * h); speed = 3 + 14 * on; stride = .1 + .3 * on; }
      else if (a.kind && a.hit > .01) { bz += .3 * h; sz += .3 * h; crouch = .05 * h; }
      shell.position.set(0, -crouch, slide); shell.rotation.set(roll, lerp(0, face * .25, on), pitch);
      const tuck = 1 - up;
      big.sh.rotation.set(0, by, lerp(bz, -.75, tuck)); big.el.rotation.y = lerp(be, 2.2, tuck); big.fin.rotation.z = bf;
      small.sh.rotation.set(0, -sy, lerp(sz, -.75, tuck)); small.el.rotation.y = -lerp(se, 2.2, tuck); small.fin.rotation.z = sf;
      walk += dt * speed;
      for (const l of legs) { const q = walk + l.ph + l.k * .9, sw = Math.sin(q) * stride, liftUp = Math.max(0, Math.cos(q)) * stride * 1.2; l.hip.rotation.set(0, -l.sd * (PI / 2 - l.fan) + sw * l.sd, lerp(.62 - l.k * .03 + liftUp + crouch * 2, -.5, tuck)); l.knee.rotation.z = lerp(-1.55 - liftUp * .5 + crouch * 2, -2.5, tuck); }
      stalks.forEach((p, i) => { p.rotation.set((i ? 1 : -1) * (-.25 + .12 * Math.sin(t * .9 + i * 2)), lerp(.3 * Math.sin(t * .5 + i), face * .6, on), -.2 + .12 * Math.sin(t * 1.1 + i) - tuck * 1.2); });
      K.tint(eyeMat, lerp(.1, 1, mad), lerp(.06, .2, mad), lerp(.07, .1, mad)); K.tint(crackMat, 1, .5 + .15 * Math.sin(t * 5), .22);
      const gl = up * (.45 + .25 * Math.sin(t * 2.3) + .5 * on + .3 * mad); K.tint(polypMat, .48 * gl + .5, .94 * gl + .05, .85 * gl + .1);
      mastTop.visible = ph < 2; m2.visible = ph >= 2; m3.visible = ph >= 3; fx(dt, s, a, up);
    };
  };

  // ---- The Hearthback: an old turtle with scallop plates, moss in the seams, and a crooked lit house on its back ----
  builders.hearthback = (K, group) => {
    const { T, bag, pivot, rock, stone, wedge, box, cyl, cone, orb, rnd } = K;
    const SAL = ['#e8835a', '#f09a6c', '#d96a48', '#f4b48c'], MOSS = ['#3f6b3a', '#5a8a3c', '#2f5532'], SKIN = '#e9dcc0', PLATE = ['#3c5a78', '#2f4a66', '#4a6c88'], WOOD = '#7a4f36', ROOF = '#2c5360', RED = '#c23a2e', STONE = '#8d8f86';
    const root = pivot(group), rise = common(K, root, -.3, .05, 1), hitter = striker(), body = pivot(root), fx = effects(K, group, { color: '#ffc46a', r: 1.45, whirl: '#e6fbff' });
    const winMat = K.glow('#ffc46a'), crackMat = K.glow('#ff8a4a'), sparkMat = K.glow('#ffffff');
    const H = .44, RX = .82, RZ = .68, yAt = (x, z) => { const f = Math.min(1, Math.hypot(x / RX, z / RZ)); return H * (1 - f ** 2.2); };
    // Where the scutes sit: a spine row, two flank rows, and a rim.
    const scutes = [];
    for (let i = 0; i < 5; i++) scutes.push([.56 - i * .28, 0, .15]);
    for (const sd of [1, -1]) for (let i = 0; i < 4; i++) scutes.push([.42 - i * .28, sd * .33, .14]);
    for (let i = 0; i < 20; i++) { const a = i / 20 * TAU; scutes.push([Math.cos(a) * RX * .86, Math.sin(a) * RZ * .86, .085]); }
    const skin = K.skin(K.paint(256, 256, (x, W) => {
      x.fillStyle = MOSS[0]; x.fillRect(0, 0, W, W); K.strokes(x, W, W, 380, [MOSS[1], MOSS[2], '#6f9a44'], 12, 6);
      for (const sc of scutes) { const px = W / 2 + sc[0] / RX * W / 2, py = W / 2 + sc[1] / RZ * W / 2, r = sc[2] / RX * W / 2 * 1.05; x.fillStyle = '#9a4a34'; x.beginPath(); x.arc(px, py, r, 0, TAU); x.fill(); for (let k = 0; k < 16; k++) { const a = k / 16 * TAU; x.strokeStyle = SAL[k % 4]; x.lineWidth = r * .3; x.lineCap = 'round'; x.beginPath(); x.moveTo(px + Math.cos(a) * r * .2, py + Math.sin(a) * r * .2); x.lineTo(px + Math.cos(a) * r * .8, py + Math.sin(a) * r * .8); x.stroke(); } }
    }));
    const sb = bag(true), pb = bag(), hb = bag(), ub = bag(), wb = bag(), c3 = bag();
    sb.add(K.dome(RX, RZ, H, 6, 20, f => 1 - f ** 2.2, .45), '#ffffff', 0, 0, 0, 0, 0, 0, 1, .1);
    scutes.forEach((sc, i) => { const y = yAt(sc[0], sc[1]), f = Math.hypot(sc[0] / RX, sc[1] / RZ), tilt = f * 1.0, a = Math.atan2(sc[1], sc[0]); if (i > 1 && i < 4) return; pb.add(cone(sc[2], sc[2] * .42, 9), () => K.pick(SAL), sc[0], y + sc[2] * .1, sc[1], 0, -a, -tilt, 1, .14); });
    for (let i = 0; i < 46; i++) { const a = rnd() * TAU, f = .25 + rnd() * .7, x = Math.cos(a) * RX * f, z = Math.sin(a) * RZ * f, r = .03 + rnd() * .045; pb.add(rock(r, i, .3), K.pick(MOSS), x, yAt(x, z) + r * .3, z, 0, 0, 0, [1, .6, 1]); }
    for (let i = 0; i < 12; i++) { const a = rnd() * TAU, x = Math.cos(a) * RX * .9, z = Math.sin(a) * RZ * .9, l = .08 + rnd() * .14; pb.add(box(.03, l, .014), K.pick(MOSS), x, yAt(x, z) - l * .4, z, 0, -a, .2); }
    pb.add(cyl(.62, .5, .16, 12), SKIN, 0, -.12, 0, 0, 0, 0, [1.15, 1, 1]).add(cone(.08, .3, 5), SKIN, -.9, -.08, 0, 0, 0, 1.4, [1, 1, .6]);
    // The house: stone footing, a leaning hall, curled roofs, a chimney, an annex across a rope bridge.
    const hx = -.02, hy = yAt(hx, 0) - .03, roof = (b, x, y, z, r, h, tilt = 0) => { b.add(cone(r, h, 4), ROOF, x, y + h / 2, z, 0, PI / 4, tilt, [1.25, 1, 1]).add(box(r * 1.5, .018, .03), RED, x, y + h * .93, z, 0, 0, tilt).add(cyl(r * .88, r * .88, .014, 4), '#1f3b44', x, y + .004, z, 0, PI / 4, tilt, [1.3, 1, 1.04]); for (let k = 0; k < 4; k++) { const a = k * PI / 2 + PI / 4; b.add(cone(.018, .07, 4), RED, x + Math.cos(a) * r * 1.15 * (k % 2 ? 1 : 1.2), y + .03, z + Math.sin(a) * r * .9, Math.sin(a) * .9, 0, -Math.cos(a) * .9); } };
    hb.add(stone(.44, .1, .38, 1), K.grown(STONE, MOSS, .9, .3), hx, hy + .05, 0).add(stone(.3, .2, .26, 2, .05), WOOD, hx, hy + .2, 0, 0, 0, .05).add(box(.305, .03, .265), '#5a3826', hx, hy + .12, 0, 0, 0, .05);
    for (const sd of [1, -1]) { hb.add(box(.012, .18, .012), '#4a2e20', hx + .15, hy + .2, sd * .12, 0, 0, .05); wb.add(box(.012, .07, .05), '#ffffff', hx + .158, hy + .21, sd * .06).add(box(.06, .06, .012), '#ffffff', hx - .02, hy + .2, sd * .135).add(box(.04, .05, .012), '#ffffff', hx + .08, hy + .21, sd * .135); }
    wb.add(box(.012, .09, .05), '#ffffff', hx + .16, hy + .14, 0); for (let k = 0; k < 4; k++) { const a = k * PI / 2 + PI / 4; wb.add(box(.035, .045, .035), '#ffffff', hx + Math.cos(a) * .37, hy + .27, Math.sin(a) * .26); }
    roof(hb, hx, hy + .3, 0, .27, .14, .05);
    for (let i = 0; i < 5; i++) hb.add(box(.05, .016, .1), STONE, hx + .25 + i * .045, hy + .1 - i * .02, 0);
    hb.add(cyl(.028, .036, .3, 6), '#6d6a64', hx - .12, hy + .42, .1, 0, 0, .12).add(cyl(.04, .03, .03, 6), '#3a3836', hx - .14, hy + .575, .1, 0, 0, .12);
    const ax = -.5, ay = yAt(ax, -.12) - .02; hb.add(stone(.18, .12, .16, 5), WOOD, ax, ay + .08, -.12, 0, .4, -.08); roof(hb, ax, ay + .14, -.12, .15, .09, -.08); wb.add(box(.04, .04, .012), '#ffffff', ax + .03, ay + .09, -.035, 0, .4, 0);
    const br = K.arc([hx - .16, hy + .16, -.03], [ax + .09, ay + .1, -.1], .05, 7); hb.add(K.tube(br, .006, 4), '#cbb98f', 0, .04, .02).add(K.tube(br, .006, 4), '#cbb98f', 0, .04, -.03); for (const p of br) hb.add(box(.03, .008, .06), '#8a6a4a', p[0], p[1], p[2]);
    hb.add(cyl(.02, .03, .1, 5), STONE, .28, yAt(.28, .26) + .04, .26).add(box(.07, .03, .07), STONE, .28, yAt(.28, .26) + .1, .26).add(cone(.06, .04, 4), '#6d6a64', .28, yAt(.28, .26) + .15, .26, 0, PI / 4, 0); wb.add(box(.04, .03, .04), '#ffffff', .28, yAt(.28, .26) + .105, .26, 0, PI / 4, 0);
    // Upper storey: it slumps when the fight goes badly, and is gone by the end.
    const upper = pivot(body, hx, hy + .4, 0), uw = bag();
    ub.add(stone(.18, .15, .16, 3, .05), WOOD, 0, .07, 0, 0, 0, -.07).add(box(.185, .02, .165), '#5a3826', 0, .01, 0, 0, 0, -.07); roof(ub, 0, .14, 0, .19, .11, -.07); ub.add(box(.07, .07, .07), '#4a2e20', 0, .28, 0).add(cone(.085, .09, 4), ROOF, 0, .36, 0, 0, PI / 4, 0).add(cyl(.004, .004, .1, 4), '#d9a53a', 0, .44, 0);
    uw.add(box(.012, .06, .08), '#ffffff', .092, .08, 0).add(box(.074, .05, .074), '#ffffff', 0, .285, 0); for (const sd of [1, -1]) uw.add(box(.07, .05, .012), '#ffffff', 0, .08, sd * .083);
    // Lantern tree and a line of flags to the roof.
    const tree = pivot(body, .3, yAt(.3, -.26) - .02, -.26), tb = bag(), tl = bag();
    tb.add(K.tube([[0, 0, 0], [.03, .12, -.02], [-.02, .24, .02], [.04, .36, 0]], t => .03 - t * .016, 5), '#4a3628'); tb.add(K.tube([[.0, .2, .01], [.1, .27, .06], [.16, .25, .1]], .012, 4), '#4a3628').add(K.tube([[.0, .24, 0], [-.1, .3, -.06], [-.15, .28, -.1]], .012, 4), '#4a3628');
    for (const c of [[.04, .42, 0, .13], [.15, .31, .1, .09], [-.14, .34, -.1, .1], [-.04, .4, .1, .08], [.1, .44, -.08, .08]]) tb.add(rock(c[3], c[0] * 9, .25), K.pick(['#2f5a3c', '#3f7a48', '#e7a0b4']), c[0], c[1], c[2], 0, 0, 0, [1, .7, 1]);
    for (const l of [[.16, .2, .1], [-.15, .22, -.1], [.08, .28, -.1], [-.06, .26, .12], [.02, .2, 0]]) { tb.add(box(.004, .08, .004), '#2a2420', l[0], l[1] + .05, l[2]).add(cone(.026, .02, 4), RED, l[0], l[1] + .018, l[2]); tl.add(box(.034, .04, .034), '#ffffff', l[0], l[1] - .012, l[2]); }
    const fl = K.arc([hx, hy + .82, 0], [.33, yAt(.3, -.26) + .36, -.26], .08, 8); hb.add(K.tube(fl, .003, 3), '#cbb98f'); fl.forEach((p, i) => { if (i && i < 8) hb.add(box(.03, .04, .004), [RED, '#f3ead8', '#d9a53a', '#3fa79a'][i % 4], p[0], p[1] - .025, p[2], 0, .7, 0); });
    const zig = (b, pts) => { for (let i = 0; i < pts.length - 1; i++) { const p = pts[i], q = pts[i + 1], l = Math.hypot(q[0] - p[0], q[1] - p[1]), mx = (p[0] + q[0]) / 2, mz = (p[1] + q[1]) / 2; b.add(box(l + .03, .05, .04), '#ffffff', mx, yAt(mx, mz) + .03, mz, 0, -Math.atan2(q[1] - p[1], q[0] - p[0]), 0); } };
    zig(c3, [[.7, .1], [.52, .18], [.44, .34], [.26, .4], [.2, .56]]); zig(c3, [[-.3, -.6], [-.36, -.44], [-.24, -.34], [-.3, -.2]]); zig(c3, [[.5, -.4], [.4, -.3], [.42, -.16]]);
    sb.mesh(body, skin); pb.mesh(body); hb.mesh(body); wb.mesh(body, winMat); const upM = ub.mesh(upper), upW = uw.mesh(upper, winMat), cr = c3.mesh(body, crackMat); tb.mesh(tree); tl.mesh(tree, winMat);
    // Head: pale skin under dark plates, a hooked beak, heavy sad lids.
    const neck = pivot(body, .7, -.04, 0), nb = bag(), head = pivot(neck, .34, .04, 0), eb = bag(), gb = bag(), plates = (b, n, x0, x1, y, zr, s) => { for (let i = 0; i < n; i++) b.add(cyl(s * (.7 + rnd() * .5), s, .012, 6), K.pick(PLATE), lerp(x0, x1, rnd()), y + rnd() * .01, (rnd() - .5) * zr, 0, rnd() * 3, 0); };
    nb.add(wedge(.42, .2, .26, .17, .2), SKIN, .18, 0, 0); for (let i = 0; i < 4; i++) nb.add(K.ring(.105 - i * .006, .016, 8), '#cbbd9c', .06 + i * .08, 0, 0, 0, PI / 2, 0, [1, 1, 1.3]);
    eb.add(rock(.19, 3, .1), SKIN, .12, .03, 0, 0, 0, 0, [1.35, .84, 1.05]).add(wedge(.2, .15, .2, .05, .05, -.05), '#d9b36a', .37, .0, 0).add(wedge(.16, .05, .16, .03, .05, -.02), '#b88f4a', .33, -.085, 0);
    plates(eb, 16, -.02, .3, .175, .22, .04); for (const sd of [1, -1]) { plates(eb, 5, 0, .22, .1, .02, .035); eb.add(orb(.05, 7, 5), '#17191f', .22, .07, sd * .165).add(wedge(.15, .03, .06, .05, .06), PLATE[1], .22, .115, sd * .175, sd * -.3, sd * -.25, -.45).add(wedge(.1, .02, .04, .02, .04), '#cbbd9c', .22, .03, sd * .18, 0, 0, .2); gb.add(orb(.012, 4, 3), '#ffffff', .245, .085, sd * .205); }
    nb.mesh(neck); eb.mesh(head); gb.mesh(head, sparkMat);
    const flip = (x, z, len, front) => { const sd = z > 0 ? 1 : -1, p = pivot(body, x, -.1, z), b = bag(); b.add(wedge(len, .07, len * .4, .025, len * .16), n => n.y > 0 ? SKIN : '#cbbd9c', len / 2, 0, 0); for (let i = 0; i < 14; i++) { const u = rnd(); b.add(cyl(.03 * (1 - u * .5), .04 * (1 - u * .5), .012, 6), K.pick(PLATE), u * len * .92 + .03, .036 - u * .02, (rnd() - .5) * len * .3 * (1 - u * .6), 0, rnd() * 3, 0); } b.mesh(p); return { p, sd, front, base: -sd * (front ? 1.05 : 2.2) }; };
    const flippers = [flip(.48, .52, .78, true), flip(.48, -.52, .78, true), flip(-.6, .4, .46, false), flip(-.6, -.4, .46, false)];
    const pg = bag(); pg.add(rock(.05, 1, .3), '#b9b4aa'); const smoke = K.motes(group, 8, pg.mesh(null).geometry, K.flat), tmp = new T.Vector3();
    let spin = 0;
    return (dt, s) => {
      const up = rise(s), a = hitter(dt, s.attack), t = s.time, ph = s.phase | 0, w = a.wind * up, h = a.hit * up, on = Math.max(w, h), mad = ph >= 3 ? 1 : ph === 2 ? .5 : 0, face = -clamp(a.yaw, -1, 1), side = a.dz >= 0 ? 0 : 1;
      let dip = 0, tilt = .015 * Math.sin(t * .6), roll = .02 * Math.sin(t * .45), slam = 0;
      if (a.kind === 'whirl') { spin += dt * (1.2 * w + 13 * h); roll += .12 * w; } else spin = wrap(spin) * Math.max(0, 1 - dt * 2.5);
      if (a.kind === 'ring') { dip = -.24 * w + .16 * h; tilt += .05 * w; }
      else if (a.kind === 'slam') { slam = 1; roll += (side ? 1 : -1) * (.1 * w - .1 * h); }
      else if (a.kind && a.kind !== 'whirl' && a.hit > .01) { dip = -.06 * h; tilt -= .06 * h; }
      body.position.y = dip; body.rotation.set(roll, spin, tilt);
      flippers.forEach((f, i) => {
        const st = Math.sin(t * .8 + (i % 2) * PI + (f.front ? 0 : 1.2)) * (.1 + (s.pace || 0) * .35); let lift = -.12 + st * .4, yaw = f.base + st;
        if (slam && i === side) { lift = lerp(lift, .8, w) + (-.2 - lift) * h; yaw = lerp(yaw, -f.sd * 1.1 + face * .4, on); }
        if (a.kind === 'whirl') { lift = lerp(lift, .12, on); yaw = lerp(yaw, f.base * .8, on); }
        f.p.rotation.set(0, lerp(-f.sd * 2.6, yaw, up), lerp(-.4, lift, up));
      });
      neck.position.x = lerp(.34, .7, up); neck.rotation.set(0, lerp(.25 * Math.sin(t * .3), face * .7, on), lerp(-.5, .16 + .05 * Math.sin(t * .7), up) + .2 * w - .15 * h); head.rotation.z = -.18 - .12 * w + .1 * Math.sin(t * .5) * .3;
      tree.rotation.z = .05 * Math.sin(t * 1.1) + roll; tree.rotation.x = .04 * Math.sin(t * .9);
      upper.rotation.z = ph >= 2 ? .42 : 0; upper.position.x = hx + (ph >= 2 ? -.06 : 0); upM.visible = upW.visible = ph < 3; cr.visible = ph >= 2;
      const lit = smooth(up * 1.7 - .6), flick = .82 + .1 * Math.sin(t * 7.3) + .08 * Math.sin(t * 12.1) * (1 + mad * 2);
      K.tint(winMat, (.06 + lit * (.94 + .3 * on)) * flick, (.05 + lit * lerp(.72, .4, mad)) * flick, .05 + lit * lerp(.36, .14, mad) * flick); K.tint(crackMat, 1, .45 + .15 * Math.sin(t * 5), .2);
      // Smoke from the chimney, thicker as things go wrong.
      tmp.set(hx - .15, hy + .6, .1); body.localToWorld(tmp); group.worldToLocal(tmp);
      for (let i = 0; i < 8; i++) { const life = (t * .22 + i / 8) % 1; smoke.set(i, tmp.x + Math.sin(life * 5 + i) * .05 - life * .12, tmp.y + life * .5, tmp.z + Math.cos(life * 4 + i) * .04, lit * Math.sin(life * PI) * (.7 + life + mad)); }
      smoke.done(); fx(dt, s, a, up);
    };
  };

  // ---- The Spiral King: a nautilus. A striped coil crusted with crystal, a leather hood, a slit eye, a jet ----
  builders.spiralking = (K, group) => {
    const { T, bag, pivot, rock, box, cyl, cone, orb, rnd } = K;
    const CREAM = '#f4ead6', RUST = '#b3432a', RUST2 = '#8f2f22', HOOD = '#c8763a', FLESH = '#f0c9a0';
    const root = pivot(group), rise = common(K, root, -.74, 0), hitter = striker(), body = pivot(root), lean = pivot(body), fx = effects(K, group, { color: '#8fe8ff', r: 1.4, beam: '#bff4ff' }); lean.rotation.x = -.92;
    const eyeMat = K.glow('#ffe9a8'), crysMat = K.glow('#8fe8ff'), crackMat = K.glow('#ff9a5a'), spitMat = K.glow('#d8a8ff');
    const A = .05, B = .175, THMAX = 14.45, END = -.9, TH0 = END - THMAX, shell = pivot(lean, -.16, .36, 0), sb = bag(), cb = bag(), gb = bag(), kb = bag();
    const NS = 50, NF = 9, pos = [], idx = [];
    for (let i = 0; i <= NS; i++) { const th = i / NS * THMAX, rc = A * Math.exp(B * th), rt = rc * .52, ang = TH0 + th; for (let j = 0; j <= NF; j++) { const p = j / NF * TAU, rr = rc + rt * Math.cos(p); pos.push(Math.cos(ang) * rr, Math.sin(ang) * rr, Math.sin(p) * rt * 1.05); } }
    for (let i = 0; i < NS; i++) for (let j = 0; j < NF; j++) { const a = i * (NF + 1) + j, b = a + NF + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
    const sg = new T.BufferGeometry(); sg.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); sg.setIndex(idx);
    sb.add(sg, (n, m) => {
      const r = Math.hypot(m.x, m.y), a = Math.atan2(m.y, m.x), near = wrap(a - END);
      if (r < .1) return RUST2; if (r > .3 && near < .2 && near > -1.0) return K.pick([CREAM, '#fff6e6', '#eadcc0']);
      return Math.floor((a + PI) / TAU * 24 + r * 2.5) % 2 ? (Math.abs(m.z) > r * .4 && rnd() < .35 ? CREAM : K.pick([RUST, RUST2, '#c85a34'])) : CREAM;
    }, 0, 0, 0, 0, 0, 0, 1, .06);
    sb.add(cyl(.62, .62, .02, 14), '#2a1c1c', Math.cos(END) * .62, Math.sin(END) * .62, 0, 0, 0, END, [.5, 1, .5]);
    const keel = d => { const th = THMAX - d, rc = A * Math.exp(B * th); return [Math.cos(END - d) * rc * 1.5, Math.sin(END - d) * rc * 1.5, END - d, rc]; };
    for (let k = 0; k < 20; k++) { const p = keel(2.2 + rnd() * 2.9), z = (rnd() - .5) * p[3] * .7, l = .14 + rnd() * .2, lean = p[2] - PI / 2 + (rnd() - .5) * .6; cb.add(cone(.04 + rnd() * .02, l, 5), K.pick(['#5fb8d8', '#7a8ad8', '#4a9ac2']), p[0], p[1], z, (rnd() - .5) * .5, 0, lean); gb.add(cone(.022, l * .6, 5), '#ffffff', p[0] + Math.cos(lean + PI / 2) * l * .42, p[1] + Math.sin(lean + PI / 2) * l * .42, z, 0, 0, lean); }
    for (let c = 0; c < 10; c++) { const p = keel(1.2 + rnd() * 4.6); for (let k = 0; k < 5; k++) { const r = .02 + rnd() * .025; cb.add(cyl(r * .5, r, r * 1.6, 6), k % 2 ? '#cfc9b0' : '#a9a48e', p[0] * (.9 + rnd() * .08), p[1] * (.9 + rnd() * .08), (rnd() - .5) * p[3] * .9, 0, 0, p[2] - PI / 2); } }
    for (let k = 0; k < 9; k++) { const d = .6 + k * .55, th = THMAX - d, rc = A * Math.exp(B * th), a = END - d; for (const sd of [1, -1]) kb.add(box(rc * .5, .035, .03), '#ffffff', Math.cos(a) * rc * (1 + .2 * (k % 2)), Math.sin(a) * rc * (1 + .2 * (k % 2)), sd * rc * .47, 0, 0, a + PI / 2 + (k % 2 ? .6 : -.6)); }
    sb.mesh(shell); cb.mesh(shell); gb.mesh(shell, crysMat); const cracks = kb.mesh(shell, crackMat);
    // Head under its hood; the cirri are short and only ever reach forward.
    const head = pivot(lean, .23, -.13, 0), hb = bag(), eb = bag(), siphon = pivot(head, .08, -.17, 0), fb = bag(), bk = bag(); head.rotation.z = .3; head.scale.setScalar(1.3);
    hb.add(rock(.2, 4, .1), FLESH, .06, .0, 0, 0, 0, 0, [1.25, .9, 1.15]).add(rock(.24, 2, .1), () => K.pick([HOOD, '#b5602c', '#e09a5a']), .08, .19, 0, 0, 0, -.2, [1.4, .5, 1.3]);
    for (let i = 0; i < 14; i++) hb.add(orb(.028, 5, 3), CREAM, -.12 + rnd() * .4, .29 - rnd() * .03, (rnd() - .5) * .44, 0, 0, 0, [1, .3, 1]);
    for (const sd of [1, -1]) { hb.add(cyl(.095, .095, .03, 10), '#3a2418', .1, .05, sd * .215, PI / 2, 0, 0).add(box(.13, .018, .012), '#120a0c', .1, .05, sd * .245); eb.add(cyl(.07, .07, .03, 10), '#ffffff', .1, .05, sd * .225, PI / 2, 0, 0); }
    fb.add(cyl(.045, .085, .3, 7), '#b88a6a', .14, 0, 0, 0, 0, -PI / 2).add(cyl(.03, .03, .02, 7), '#2a1c1c', .292, 0, 0, 0, 0, -PI / 2); bk.add(orb(.05, 6, 4), '#ffffff', .2, -.04, 0);
    hb.mesh(head); eb.mesh(head, eyeMat); fb.mesh(siphon); bk.mesh(head, spitMat);
    const S = K.spines(), cirri = [];
    for (let i = 0; i < 16; i++) { const sp = S.spine(6), fat = i % 4 === 0 ? 1.5 : 1; S.tube(sp, t => (.03 * (1 - t) + .008) * fat, 5, (t, ar, k) => k % 2 ? FLESH : (i % 2 ? HOOD : '#e09a5a')); cirri.push({ sp, an: i / 16 * TAU, len: .07 * fat }); }
    S.build(head);
    const glob = K.motes(group, 3, new T.IcosahedronGeometry(.07, 0), spitMat), tmp = new T.Vector3(), mouth = [0, 0, 0], from = new T.Vector3();
    let spin = 0;
    return (dt, s) => {
      const up = rise(s), a = hitter(dt, s.attack), t = s.time, ph = s.phase | 0, w = a.wind * up, h = a.hit * up, on = Math.max(w, h), mad = ph >= 3 ? 1 : ph === 2 ? .5 : 0, face = -clamp(a.yaw, -1.3, 1.3), k = a.kind;
      let rock = .07 * Math.sin(t * .6), back = 0, splay = 1 + .15 * Math.sin(t * .8), yaw = 0;
      if (k === 'beam') { rock += .2 * w - .28 * h; back = .06 * w - .3 * h; splay -= .65 * on; yaw = face * .85 * on; }
      else if (k === 'spit') { rock += .16 * w - .1 * h; splay += 1.7 * w - .5 * h; yaw = face * .7 * on; }
      else if (k === 'whirl') { rock += .25 * on; } else if (k && a.hit > .01) { rock += .15 * h; }
      if (k === 'whirl') spin += dt * (1.5 * w + 12 * h); else spin = wrap(spin) * Math.max(0, 1 - dt * 2.5);
      body.rotation.set(.04 * Math.sin(t * .5), yaw + spin, rock + (1 - up) * .5); body.position.x = back;
      siphon.rotation.z = -.2 + .3 * on; siphon.rotation.y = .2 * Math.sin(t * .7) * (1 - on);
      for (const c of cirri) S.fk(c.sp, .2, -.05 + Math.cos(c.an) * .08, Math.sin(c.an) * .11, Math.sin(c.an) * .42 * splay, Math.cos(c.an) * .38 * splay - .14, c.len, (j, tt) => [.07 * Math.sin(t * 1.4 + c.an * 3 + j * .8), -.06 + .05 * Math.sin(t + c.an * 2) + (splay - 1) * .08]);
      S.update();
      const pulse = up * (.55 + .25 * Math.sin(t * 2.2) + .6 * on + .3 * mad);
      K.tint(crysMat, .45 * pulse + .1, .9 * pulse + .08, pulse + .1); K.tint(eyeMat, 1, lerp(.9, .3, mad), lerp(.62, .12, mad)); K.tint(crackMat, 1, .5 + .2 * Math.sin(t * 5), .25); K.tint(spitMat, .5 + .5 * on, .3 + .4 * on, .6 + .4 * on);
      cracks.visible = ph >= 2;
      siphon.updateWorldMatrix(true, false); tmp.set(.3, 0, 0); siphon.localToWorld(tmp); group.worldToLocal(tmp); mouth[0] = tmp.x; mouth[1] = tmp.y; mouth[2] = tmp.z;
      const fly = k === 'spit' && a.after >= 0 && a.after < .45; if (fly && a.after < .06) { tmp.set(.25, -.04, 0); head.localToWorld(tmp); group.worldToLocal(tmp); from.copy(tmp); }
      for (let i = 0; i < 3; i++) { const u = fly ? clamp((a.after - i * .04) / .32) : 0; if (u > 0 && u < 1) glob.set(i, lerp(from.x, a.dx, u), lerp(from.y, 0, u) + 4 * u * (1 - u) * .2, lerp(from.z, a.dz, u), 1 - i * .25); else glob.set(i, 0, -9, 0, 0); }
      glob.done(); fx(dt, s, a, up, { mouth, beamW: .13 });
    };
  };

  // ---- The Kept One: a white hooded serpent in koi colours, long whiskers, a ribbon tail, old seals and chain ----
  builders.keptone = (K, group) => {
    const { T, bag, pivot, rock, wedge, box, cyl, cone, orb, rnd } = K;
    const WHITE = '#f6f1e6', OR = '#e2542a', OR2 = '#f0843c', BLACK = '#1c1a1c', TAN = '#d9b98a', RED = '#c8321e', BONE = '#e9dfc3', IRON = '#2b2a2c';
    const root = pivot(group), rise = common(K, root, -.95, 0), hitter = striker(), fx = effects(K, group, { color: '#ffffff', rune: '#ff6a4a', r: 1.5, beam: '#ffffff' });
    const eyeMat = K.glow('#ffd84a'), markMat = K.glow('#ff5a3a');
    const S = K.spines(), N = 46, sp = S.spine(N), hoodAt = t => Math.exp(-(((t - .88) / .085) ** 2));
    const rad = t => { const r = (.035 + .1 * smooth(t * 3.2)) * (1 - .22 * smooth((t - .8) / .2)), hd = hoodAt(t); return [r * (1 - .5 * hd), r * (1 + 3.6 * hd)]; };
    S.tube(sp, rad, 8, (t, ar, i) => { if (Math.abs(ar - .5) < .25) return i % 2 ? TAN : '#c29a66'; const h = hash(Math.floor(i / 2) * 3.7, Math.floor(ar * 4) + 1), h2 = hash(i * 1.3, Math.floor(ar * 8)); return h2 < .06 ? BLACK : h > .56 ? (h > .8 ? OR2 : OR) : WHITE; });
    for (let i = 4; i < N - 7; i += 2) { const r = rad(i / (N - 1))[0]; S.piece(sp, i, cone(.035, .09, 4), i % 4 ? RED : OR2, -.02, r + .03, 0, 0, 0, .5, [1, 1, .25]); }
    // Ribbon tail.
    ['#f6b3c0', '#f3ead8', '#9fd8cf', '#f0c9a0', RED].forEach((c, k) => S.piece(sp, 0, wedge(.55 - Math.abs(k - 2) * .08, .006, .11, .006, .03), c, -.26, 0, 0, (k - 2) * .25, 0, PI + (k - 2) * .22));
    // Lit marks on the back of the hood and down the spine.
    S.layer(1); const hs = Math.round(.88 * (N - 1)), hr = rad(.88);
    for (const sd of [1, -1]) S.piece(sp, hs, K.ring(.065, .02, 9), '#ffffff', 0, hr[0] + .012, sd * hr[1] * .5, PI / 2, 0, 0).piece(sp, hs, orb(.022, 5, 3), '#ffffff', 0, hr[0] + .012, sd * hr[1] * .5);
    for (let i = hs - 12; i < hs - 2; i += 2) S.piece(sp, i, box(.05, .012, .03), '#ffffff', 0, rad(i / (N - 1))[0] * .99, .05).piece(sp, i, box(.05, .012, .03), '#ffffff', 0, rad(i / (N - 1))[0] * .99, -.05);
    // Seals and chain: what kept it. They burn away in the fight.
    S.layer(2);
    for (const i of [12, 19, 26, 32]) { const r = rad(i / (N - 1))[1]; for (let k = 0; k < 8; k++) { const an = k / 8 * TAU; S.piece(sp, i, box(.03, .035, .06), IRON, 0, Math.cos(an) * (r + .012), Math.sin(an) * (r + .012), an, 0, 0); } for (let k = 0; k < 3; k++) S.piece(sp, i, box(.035, .045, .016), IRON, .02, -.02 - k * .05, r + .03 + k * .012, 0, k % 2 ? 1.2 : 0, 0); }
    for (const i of [9, 15, 22, 29, 35]) { const r = rad(i / (N - 1))[1]; for (const sd of [1, -1]) S.piece(sp, i, box(.012, .16, .09), '#f7f3e8', 0, -.04, sd * (r + .01), 0, 0, sd * .12).piece(sp, i, box(.014, .1, .02), RED, 0, -.04, sd * (r + .014), 0, 0, sd * .12); }
    S.layer(0);
    const meshes = S.build(root, [K.flat, markMat, K.flat]);
    // Head: a cut wedge with a koi cap, swept horns, a jaw with fangs.
    const head = new T.Group(), jaw = pivot(head, 0, -.045, 0), hb = bag(), jb = bag(), gb = bag(); root.add(head); head.scale.setScalar(1.75);
    hb.add(rock(.13, 3, .1), WHITE, .0, .03, 0, 0, 0, 0, [1.25, .8, 1.3]).add(wedge(.36, .17, .27, .07, .12), WHITE, .17, .02, 0).add(wedge(.24, .03, .2, .03, .08), OR, .1, .1, 0).add(box(.05, .02, .05), BLACK, .2, .1, .03).add(box(.04, .02, .04), BLACK, .02, .12, -.06);
    for (const sd of [1, -1]) {
      hb.add(wedge(.14, .04, .05, .03, .05), OR2, .13, .1, sd * .12, 0, sd * -.25, -.15).add(cone(.03, .34, 5), BONE, -.1, .17, sd * .11, sd * .3, 0, 1.15).add(cone(.02, .13, 5), BONE, -.14, .22, sd * .15, sd * .9, 0, .6).add(cone(.014, .07, 4), BONE, .3, -.07, sd * .045, PI, 0, 0).add(orb(.012, 4, 3), BLACK, .33, .04, sd * .04);
      gb.add(orb(.032, 6, 4), '#ffffff', .13, .07, sd * .125, 0, 0, 0, [1.3, .8, .6]);
      for (let q = 0; q < 3; q++) jb.add(cone(.01, .04, 4), BONE, .12 + q * .06, .03, sd * (.08 - q * .012));
    }
    jb.add(wedge(.33, .05, .22, .02, .09), TAN, .16, 0, 0).add(box(.2, .008, .03), RED, .22, .024, 0).add(box(.07, .008, .014), RED, .35, .024, .02, 0, .3, 0).add(box(.07, .008, .014), RED, .35, .024, -.02, 0, -.3, 0);
    hb.mesh(head); jb.mesh(jaw); gb.mesh(head, eyeMat);
    const W = K.spines(), wh = [1, -1].map(sd => { const w = W.spine(11); W.tube(w, t => .024 * (1 - t) + .006, 4, (t, ar, k) => k % 2 ? RED : WHITE); return { w, sd }; }); W.build(root);
    const P = sp.pts, q = [0, 0, 0], tmp = new T.Vector3(), mouth = [0, 0, 0], C0 = 2.6, TURNS = TAU * 1.45;
    const idle = (u, t, rear, back) => {
      if (u < .68) { const v = u / .68, th = -v * TURNS + C0, r = lerp(1.02, .34, v); q[0] = Math.cos(th) * r - .1; q[2] = Math.sin(th) * r; q[1] = -.07 + .11 * Math.sin(th * 2.5 + t * .9); }
      else { const v = (u - .68) / .32, th = -TURNS + C0, cx = Math.cos(th) * .34 - .1, cz = Math.sin(th) * .34, e = smooth(v); q[0] = lerp(cx, back, e) + .32 * v * v; q[2] = lerp(cz, 0, e); q[1] = -.07 + rear * Math.pow(v, .75); }
    };
    return (dt, s) => {
      const up = rise(s), a = hitter(dt, s.attack), t = s.time, ph = s.phase | 0, w = a.wind * up, h = a.hit * up, on = Math.max(w, h), mad = ph >= 3 ? 1 : ph === 2 ? .5 : 0, k = a.kind;
      let rear = (.98 + .05 * Math.sin(t * .7)) * up, back = -.05, turn = 0, open = Math.max(0, Math.sin(t * .4) * 4 - 3.4);
      if (k === 'charge') { rear = lerp(rear, .5, w); back = -.05 - .32 * w; turn = a.yaw * on; open = h; }
      else if (k === 'beam') { rear += .2 * w - .12 * h; back -= .12 * w - .1 * h; turn = a.yaw * on; open = .5 * w + h; }
      else if (k === 'ring') { open = .6 * on; } else if (k && a.hit > .01) { rear += .12 * h; open = h; }
      const cs = Math.cos(turn), sn = Math.sin(turn), dx = Math.cos(a.yaw), dz = Math.sin(a.yaw), reach = Math.min(a.dist, 2.3) + .2, ringOn = k === 'ring' ? smooth(on) : 0, lineOn = k === 'charge' ? h : 0, rr = lerp(.82, .46, h);
      for (let i = 0; i < N; i++) {
        const u = i / (N - 1); idle(u, t, rear, back);
        let x = q[0] * cs - q[2] * sn, y = q[1], z = q[0] * sn + q[2] * cs;
        if (lineOn > .001) { const d = lerp(-1.8, reach, u), lat = .16 * Math.sin(u * 10 - t * 9) * (1 - u), ly = .06 + .05 * Math.sin(u * 12 + t * 6) + Math.max(0, u - .9) * 1.4; x = lerp(x, dx * d - dz * lat, lineOn); y = lerp(y, ly, lineOn); z = lerp(z, dz * d + dx * lat, lineOn); }
        if (ringOn > .001) { const th = u * TAU * 1.22 + t * 1.6, ry = .04 + .08 * Math.sin(th * 3) + Math.max(0, u - .86) * 2.4; x = lerp(x, a.dx + Math.cos(th) * rr, ringOn); y = lerp(y, ry, ringOn); z = lerp(z, a.dz + Math.sin(th) * rr, ringOn); }
        P[i * 3] = x; P[i * 3 + 1] = y; P[i * 3 + 2] = z;
      }
      S.frame(sp, 0, 1, 0); S.update(); S.place(head, sp); head.rotateZ(-.55 * up * (1 - lineOn)); jaw.rotation.z = -open * .7;
      head.updateMatrix(); const hy = Math.atan2(P[(N - 1) * 3 + 2] - P[(N - 3) * 3 + 2], P[(N - 1) * 3] - P[(N - 3) * 3]);
      for (const m of wh) { tmp.set(.3, .0, m.sd * .09).applyMatrix4(head.matrix); W.fk(m.w, tmp.x, tmp.y, tmp.z, hy + m.sd * (1.15 - .5 * on), .35, .11, (j, tt) => [m.sd * -.16 + .1 * Math.sin(t * 1.3 + j * .7 + m.sd), -.1 + .07 * Math.sin(t * .9 + j * .5)]); }
      W.update();
      meshes[2].visible = ph < 2;
      const pulse = up * (.3 + .2 * Math.sin(t * 2.4) + .8 * on + .5 * mad); K.tint(markMat, pulse, pulse * lerp(.36, .2, mad), pulse * .2); K.tint(eyeMat, 1, lerp(.84, .2, mad), lerp(.28, .1, mad));
      tmp.set(.36, -.02, 0).applyMatrix4(head.matrix); tmp.applyMatrix4(root.matrix); mouth[0] = tmp.x; mouth[1] = tmp.y + root.position.y * 0; mouth[2] = tmp.z;
      fx(dt, s, a, up, { mouth, beamW: .14, at: k === 'ring' ? [a.dx, a.dz] : [0, 0] });
    };
  };

  // ---- The Custodian: the keeper of the drowned city. Stacked plates, long arms, one red lens, weed and cable ----
  builders.custodian = (K, group) => {
    const { T, bag, pivot, rock, stone, wedge, box, cyl, cone, orb, rnd } = K;
    const VERD = ['#3f6f68', '#365e5a', '#4a8076'], RUST = ['#a5532a', '#8a4222', '#b86a3a'], IRON = '#23282b', YEL = '#d9a53a', WEED = ['#4f8a3a', '#3c6e34', '#6aa644'], SHELL = '#cfc9b0';
    const root = pivot(group), rise = common(K, root, -1.4, 0), hitter = striker(), fx = effects(K, group, { color: '#ff6a5a', rune: '#6af0d8', r: 1.3, beam: '#ff4a3a' });
    const lensMat = K.glow('#ff3a2a'), runeMat = K.glow('#6af0d8'), coreMat = K.glow('#ffb07a'), boltMat = K.glow('#ffd27a');
    const metal = () => rnd() < .24 ? K.pick(RUST) : K.pick(VERD), weed = (b, n, at) => { for (let i = 0; i < n; i++) { const l = .1 + rnd() * .26, p = at(i / n); b.add(box(.03, l, .012), K.pick(WEED), p[0], p[1] - l / 2, p[2], 0, rnd() * 3, 0); } };
    const crust = (b, n, at) => { for (let c = 0; c < n; c++) { const p = at(); for (let k = 0; k < 5; k++) { const r = .016 + rnd() * .02; b.add(cyl(r * .5, r, r * 1.5, 6), k % 2 ? SHELL : '#a9a48e', p[0] + (rnd() - .5) * .08, p[1] + (rnd() - .5) * .08, p[2] + (rnd() - .5) * .08, p[3] || 0, 0, p[4] || 0); } } };
    const col = bag(), runes = bag();
    for (let i = 0; i < 10; i++) { const y = -1.28 + i * .2, r = .37 - i * .014 + (i % 2 ? .035 : 0); col.add(cyl(r * .93, r, .15, 8), metal, (hash(i, 1) - .5) * .03, y, (hash(i, 2) - .5) * .03, 0, i * .4, 0).add(cyl(r * .68, r * .68, .07, 8), IRON, 0, y + .1, 0); if (i % 3 === 1) col.add(cyl(r * 1.02, r * 1.02, .03, 8), YEL, 0, y - .04, 0, 0, i * .4, 0); }
    for (let k = 0; k < 8; k++) { const a = k / 8 * TAU + .2; col.add(wedge(.34, .035, .22, .03, .1), k % 3 ? metal : YEL, Math.cos(a) * .42, .0, Math.sin(a) * .42, 0, -a, -1.15); }
    col.add(stone(.44, .36, .62, 3, .05), metal, .02, .62, 0).add(box(.05, .28, .42), IRON, .235, .62, 0).add(box(.2, .13, 1.4), metal, -.02, .86, 0).add(box(.46, .03, .08), YEL, .02, .45, .3).add(box(.46, .03, .08), YEL, .02, .45, -.3);
    for (let k = 0; k < 5; k++) runes.add(box(.02, .2 - Math.abs(k - 2) * .05, .034), '#ffffff', .264, .62, (k - 2) * .075);
    for (const sd of [1, -1]) {
      col.add(cyl(.16, .16, .2, 8), metal, -.02, .86, sd * .72, PI / 2, 0, 0).add(cyl(.09, .09, .23, 8), IRON, -.02, .86, sd * .72, PI / 2, 0, 0);
      col.add(K.tube(K.arc([-.1, .82, sd * .5], [.12, .2, sd * .3], .2, 7), .018, 4), IRON).add(K.tube(K.arc([-.16, .88, sd * .6], [-.32, .05, sd * .12], .28, 7), .013, 4), '#3a2c22').add(K.tube(K.arc([.1, .9, sd * .3], [.2, .5, sd * .26], .1, 5), .01, 4), RUST[0]);
      weed(col, 9, t => [-.1 + rnd() * .2, .8, sd * (.3 + t * .5)]);
    }
    weed(col, 10, t => [Math.cos(t * TAU) * .36, .1, Math.sin(t * TAU) * .36]); crust(col, 12, () => { const a = rnd() * TAU; return [Math.cos(a) * .34, -.3 + rnd() * .9, Math.sin(a) * .34, 0, 0]; });
    col.mesh(root); runes.mesh(root, runeMat);
    // Head: a hooded casing round one lens.
    const head = pivot(root, 0, 1.0, 0), hb = bag(), lb = bag(), mb = bag(), cb = bag();
    hb.add(cyl(.1, .15, .12, 8), IRON, 0, -.02, 0).add(stone(.3, .24, .42, 7, .05), metal, .04, .14, 0).add(wedge(.34, .05, .5, .04, .4), metal, .14, .27, 0, 0, 0, -.1).add(box(.3, .02, .06), YEL, .12, .3, 0).add(K.ring(.135, .04, 10), IRON, .2, .13, 0, 0, PI / 2, 0).add(cyl(.04, .04, .02, 8), IRON, .225, .13, 0, 0, 0, PI / 2);
    hb.add(cyl(.008, .014, .56, 4), IRON, -.1, .54, .13).add(cyl(.008, .012, .36, 4), IRON, -.14, .44, -.1, 0, 0, .15).add(cyl(.05, .01, .03, 6), YEL, -.1, .82, .13).add(box(.04, .12, .1), IRON, .0, .14, .23).add(box(.04, .12, .1), IRON, .0, .14, -.23);
    weed(hb, 8, t => [-.12 + rnd() * .26, .27, -.2 + t * .4]); crust(hb, 3, () => [-.05 + rnd() * .1, .27, (rnd() - .5) * .3]);
    lb.add(cyl(.105, .105, .03, 12), '#ffffff', .205, .13, 0, 0, 0, PI / 2);
    mb.add(stone(.14, .22, .44, 9, .06), metal, -.15, .15, 0).add(box(.12, .03, .3), YEL, -.15, .27, 0); cb.add(rock(.085, 2, .25), '#ffffff', -.13, .15, 0);
    hb.mesh(head); lb.mesh(head, lensMat); const mask = mb.mesh(head), core = cb.mesh(head, coreMat);
    // Launcher on its back.
    const rack = pivot(root, -.27, .9, 0), rb = bag(); rb.add(box(.2, .2, .56), metal, -.06, .06, 0); for (let k = 0; k < 6; k++) rb.add(cyl(.045, .045, .28, 6), IRON, -.06, .24, (k - 2.5) * .088).add(cyl(.03, .03, .02, 6), YEL, -.06, .385, (k - 2.5) * .088); rb.mesh(rack);
    // Arms: thin rods and pistons, plated forearms, three-fingered clamps.
    const arm = sd => {
      const sh = pivot(root, -.02, .86, sd * .86), ub = bag(), el = pivot(sh, 0, -.64, 0), fb = bag();
      ub.add(cyl(.05, .05, .62, 6), IRON, 0, -.31, 0).add(box(.11, .3, .11), metal, 0, -.22, 0).add(cyl(.016, .016, .5, 5), YEL, .07, -.3, 0).add(cyl(.095, .095, .15, 8), metal, 0, -.64, 0, PI / 2, 0, 0);
      fb.add(box(.14, .6, .14), metal, 0, -.33, 0).add(box(.16, .05, .16), IRON, 0, -.12, 0).add(box(.16, .05, .16), YEL, 0, -.5, 0).add(cyl(.085, .085, .1, 8), IRON, 0, -.68, 0);
      for (let k = 0; k < 3; k++) { const an = k / 3 * TAU; fb.add(wedge(.32, .08, .07, .02, .02), IRON, Math.cos(an) * .09, -.84, Math.sin(an) * .09, 0, -an, -PI / 2 + .3).add(cone(.02, .08, 4), RUST[2], Math.cos(an) * .04, -1.0, Math.sin(an) * .04, PI, 0, 0); }
      weed(fb, 6, t => [.075, -.1 - t * .4, (rnd() - .5) * .1]); crust(fb, 3, () => [.07, -.2 - rnd() * .4, 0, 0, -PI / 2]);
      ub.mesh(sh); fb.mesh(el); return { sh, el, sd };
    };
    const arms = [arm(1), arm(-1)], bolts = K.motes(group, 10, new T.OctahedronGeometry(.045), boltMat), tmp = new T.Vector3(), mouth = [0, 0, 0];
    return (dt, s) => {
      const up = rise(s), a = hitter(dt, s.attack), t = s.time, ph = s.phase | 0, w = a.wind * up, h = a.hit * up, on = Math.max(w, h), mad = ph >= 3 ? 1 : ph === 2 ? .5 : 0, face = -clamp(a.yaw, -1.4, 1.4), k = a.kind, side = a.dz >= 0 ? 0 : 1;
      let look = .35 * Math.sin(t * .35), nod = .04 * Math.sin(t * .6), tilt = .45 + .05 * Math.sin(t * .5), lens = .7 + .2 * Math.sin(t * 1.7);
      if (k === 'beam') { look = lerp(look, face + .18 * Math.sin(Math.max(0, a.after) * 9) * h, on); nod = -.12 * on; lens = 1 + .5 * w * Math.sin(t * 30) ** 2 + h; }
      else if (k === 'rain') { tilt += .5 * w - .25 * h; nod = .15 * w; look = lerp(look, face * .5, on); }
      else if (k === 'slam') { look = lerp(look, face, on); } else if (k && a.hit > .01) { nod = .2 * h; }
      head.rotation.set(0, look, nod + (s.hurt || 0) * .15); rack.rotation.z = tilt;
      arms.forEach((m, i) => {
        let z = .22 + .05 * Math.sin(t * .6 + i * 2), out = .16, e = .5 + .08 * Math.sin(t * .8 + i);
        if (k === 'slam' && i === side) { z += 2.6 * w + 1.05 * h; e += -.3 * w - .45 * h; out += .2 * on; }
        if (ph >= 2 && i === 1 && !(k === 'slam' && i === side)) { z = .04 + .05 * Math.sin(t * 1.4); e = .08; }
        m.sh.rotation.set(-m.sd * out, lerp(0, face * .5, k === 'slam' && i === side ? on : 0), lerp(.02, z, up)); m.el.rotation.z = lerp(.05, e, up);
      });
      const flick = ph >= 3 ? (Math.sin(t * 23) > -.3 ? 1 : .25) : 1, lit = smooth(up * 1.6 - .5) * lens * flick;
      K.tint(lensMat, .12 + lit, .04 + lit * .2, .04 + lit * .14); const rp = up * (.4 + .3 * Math.sin(t * 2) + .7 * on + .4 * mad); K.tint(runeMat, .42 * rp, .94 * rp, .85 * rp); K.tint(coreMat, 1, .5 + .2 * Math.sin(t * 6), .3);
      mask.visible = ph < 3; core.visible = ph >= 3;
      head.updateWorldMatrix(true, false); tmp.set(.24, .13, 0); head.localToWorld(tmp); group.worldToLocal(tmp); mouth[0] = tmp.x; mouth[1] = tmp.y; mouth[2] = tmp.z;
      const fly = k === 'rain' && a.after >= 0 && a.after < 1.3;
      for (let i = 0; i < 10; i++) { const u = fly ? clamp((a.after - i * .03) / .95) : 0, an = i * 2.4, r = .1 + (i % 4) * .1; if (u > 0 && u < 1) bolts.set(i, lerp(-.33, a.dx + Math.cos(an) * r, u), lerp(1.3, 0, u) + 4 * u * (1 - u) * 1.3, lerp((i % 6 - 2.5) * .088, a.dz + Math.sin(an) * r, u), 1); else bolts.set(i, 0, -9, 0, 0); }
      bolts.done(); fx(dt, s, a, up, { mouth, beamW: .1 });
    };
  };

  // ---- The Lily King: a huge warty frog half out of the water, a lily pad for a hat, a tongue that lashes ----
  builders.lilyking = (K, group) => {
    const { T, bag, pivot, rock, wedge, box, cyl, cone, orb, rnd } = K;
    const GR = ['#6f8f4a', '#5f7f44', '#86a35a'], BELLY = '#e6dfc0', WART = ['#b3744a', '#4f6a3a', '#c9a05a'], PAD = ['#7ab648', '#8fc85a', '#5f9a3c'], PINK = ['#f08ab0', '#f6b3c8', '#e0608e'];
    const root = pivot(group), rise = common(K, root, -.5, 0), hitter = striker(), body = pivot(root), fx = effects(K, group, { color: '#c8f27a', r: 1.4 });
    const eyeMat = K.glow('#ffb83a'), budMat = K.glow('#ffe27a');
    const bb = bag(), gb = bag(), fl = bag();
    bb.add(rock(.6, 3, .1, 2), (n, m) => (n.y < -.25 || (m.x > .25 && m.y < .12)) ? BELLY : K.pick(GR), 0, .0, 0, 0, 0, 0, [1.12, .74, 1.2]);
    for (let i = 0; i < 46; i++) { const a = rnd() * TAU, e = .25 + rnd() * 1.0, r = .025 + rnd() * .045, x = Math.cos(a) * Math.sin(e) * .66, z = Math.sin(a) * Math.sin(e) * .7, y = Math.cos(e) * .43; if (x > .4 && y < .15) continue; bb.add(rock(r, i, .2), K.pick(WART), x, y, z, 0, 0, 0, [1, .6, 1]); }
    bb.add(box(.04, .03, .86), '#2f3a26', .62, .12, 0).add(box(.12, .03, .04), '#2f3a26', .57, .14, .44, 0, .6, 0).add(box(.12, .03, .04), '#2f3a26', .57, .14, -.44, 0, -.6, 0);
    for (const sd of [1, -1]) {
      bb.add(rock(.15, 5, .1), K.pick(GR), .34, .44, sd * .3, 0, 0, 0, [1, .9, 1]).add(orb(.012, 4, 3), '#2f3a26', .66, .24, sd * .06).add(cone(.03, .08, 4), '#f3ead8', .62, .17, sd * .3);
      gb.add(orb(.105, 9, 6), '#ffffff', .4, .48, sd * .32); bb.add(box(.04, .13, .035), '#16120e', .49, .49, sd * .34, 0, sd * -.5, 0);
      bb.add(rock(.3, 7, .12), K.pick(GR), -.3, -.12, sd * .62, 0, 0, 0, [1.3, .7, .8]).add(wedge(.5, .1, .14, .06, .3), GR[1], -.05, -.2, sd * .9, 0, sd * -.4, 0);
    }
    // The hat: a lily pad with its notch, veins, and flowers.
    const hat = pivot(body, -.08, .5, 0), hb = bag();
    const padG = new T.CylinderGeometry(.6, .62, .03, 16, 1, false, .25, TAU - .5); hb.add(padG, () => K.pick(PAD), 0, 0, 0, 0, 0, .04);
    for (let i = 0; i < 9; i++) { const a = .5 + i / 9 * (TAU - .8); hb.add(box(.5, .012, .016), '#a6dc6a', Math.cos(a) * .28, .022, -Math.sin(a) * .28, 0, a, .04); }
    const lotus = (x, z, sc, c) => { for (let r = 0; r < 2; r++) for (let k = 0; k < 7; k++) { const a = k / 7 * TAU + r * .4, t = .5 + r * .45; hb.add(cone(.035 * sc, .16 * sc, 4), PINK[(k + r) % 3], x + Math.cos(a) * .05 * sc * (2 - r), .08 * sc + r * .03, z + Math.sin(a) * .05 * sc * (2 - r), Math.sin(a) * t, 0, -Math.cos(a) * t, [1, 1, .5]); } fl.add(orb(.035 * sc, 6, 4), '#ffffff', x, .1 * sc, z); };
    lotus(-.2, .22, 1.3); lotus(-.28, -.24, 1); lotus(.2, -.05, .8); hb.add(cone(.04, .12, 5), PINK[2], .1, .09, .34).add(cyl(.008, .008, .08, 4), PAD[2], .1, .03, .34);
    bb.mesh(body); gb.mesh(body, eyeMat); hb.mesh(hat); fl.mesh(hat, budMat);
    const sac = pivot(body, .5, -.06, 0), sb = bag(); sb.add(orb(.2, 9, 6), () => K.pick([BELLY, '#f2ecd2', '#d9cfa8']), 0, 0, 0, 0, 0, 0, [.9, .8, 1.3]); sb.mesh(sac);
    const arms = [1, -1].map(sd => { const p = pivot(body, .36, -.1, sd * .5), b = bag(); b.add(wedge(.42, .2, .2, .13, .14), K.pick(GR), .2, 0, 0); for (let k = 0; k < 4; k++) b.add(wedge(.2, .04, .05, .02, .03), GR[2], .48, 0, (k - 1.5) * .07, 0, -(k - 1.5) * .3, 0).add(orb(.03, 5, 3), WART[2], .58, 0, (k - 1.5) * .12); b.mesh(p); return { p, sd }; });
    const tongue = pivot(body, .6, .13, 0), tb = bag(); tb.add(wedge(1, .05, .1, .04, .07), '#e0607a', .5, 0, 0).add(orb(.08, 6, 4), '#f08aa0', 1, 0, 0, 0, 0, 0, [1, .7, 1.2]); tb.mesh(tongue);
    return (dt, s) => {
      const up = rise(s), a = hitter(dt, s.attack), t = s.time, ph = s.phase | 0, w = a.wind * up, h = a.hit * up, on = Math.max(w, h), mad = ph >= 3 ? 1 : ph === 2 ? .5 : 0, face = -clamp(a.yaw, -1.3, 1.3), k = a.kind === 'spit' ? 'sweep' : a.kind;
      const breath = Math.sin(t * 1.2) * .5 + .5; let sq = 1 + .03 * breath, hop = 0, go = 0, puff = .75 + .2 * breath, lash = 0, tilt = .02 * Math.sin(t * .7), yaw = 0;
      if (k === 'slam') { sq -= .2 * w - .1 * h * (1 - h); hop = 4 * h * (1 - h) * .6 + .1 * h; go = h * .62; tilt += .2 * w - .25 * h; yaw = face * on; }
      else if (k === 'sweep') { lash = h; tilt += .12 * w - .1 * h; yaw = face * .5 * on; puff += .3 * w; }
      else if (k === 'ring') { puff += 1.3 * w - .4 * h; sq += .08 * w - .1 * h; } else if (k && a.hit > .01) { sq -= .06 * h; }
      body.position.set(a.dx * go * .7, hop - (1 - sq) * .2, a.dz * go * .7); body.scale.set(1 + (1 - sq) * .6, sq, 1 + (1 - sq) * .6); body.rotation.set(0, yaw, tilt);
      sac.scale.setScalar(Math.max(.3, puff) * up + .3 * (1 - up)); hat.rotation.set(.04 * Math.sin(t * .9), 0, .05 * Math.sin(t * .6) - .2 * w + (s.hurt || 0) * .2);
      arms.forEach(m => { m.p.rotation.set(0, -m.sd * .55, lerp(-.9, -.45 + .25 * w - .2 * h + .04 * breath, up)); });
      // The tongue: nothing until the strike, then out to the boat and across it.
      const len = lash * Math.min(2.4, a.dist + .3); tongue.visible = lash > .03; tongue.scale.set(Math.max(.01, len), 1, 1); tongue.rotation.y = -(a.yaw + (1 - lash) * -1.1 + lash * .35) - yaw;
      const glowv = up * (.55 + .3 * Math.sin(t * 2) + .6 * on + .3 * mad); K.tint(budMat, glowv, glowv * .85, glowv * .4); K.tint(eyeMat, 1, lerp(.72, .22, mad), lerp(.22, .1, mad));
      fx(dt, s, a, up, { at: [body.position.x, body.position.z] });
    };
  };

  // ---- The Pale Walker: a very tall thin wader on stilts, a small head of many orange eyes ----
  builders.palewalker = (K, group) => {
    const { T, bag, pivot, rock, wedge, box, cyl, cone, orb, rnd } = K;
    const PALE = ['#a9cfe0', '#bfdcea', '#93bdd2'], DEEP = '#6f9fba', PINK = '#f0a08a';
    const root = pivot(group), rise = common(K, root, -2.5, 0), hitter = striker(), fx = effects(K, group, { color: '#bfe6ff', mote: '#ffb05a', r: 1.2 });
    const eyeMat = K.glow('#ff9a3a'), sporeMat = K.glow('#ffb05a');
    const pale = () => K.pick(PALE), torso = pivot(root, 0, 1.45, 0), tb = bag();
    tb.add(rock(.26, 2, .1), pale, 0, 0, 0, 0, 0, 0, [1.1, 1.5, .85]).add(wedge(.5, .2, .2, .12, .12), pale, .1, .42, 0, 0, 0, 1.1).add(rock(.1, 4, .2), DEEP, 0, -.3, 0);
    for (let i = 0; i < 7; i++) tb.add(box(.02, .1 + rnd() * .2, .02), DEEP, -.18 + rnd() * .1, -.2 - rnd() * .2, (rnd() - .5) * .3);
    tb.mesh(torso);
    const head = pivot(torso, .32, .78, 0), hb = bag(), eb = bag();
    hb.add(rock(.16, 6, .1), pale, .04, .04, 0, 0, 0, 0, [1.3, .95, 1]);
    for (let i = 0; i < 9; i++) { const a = i * 2.4, r = .03 + (i % 3) * .035; eb.add(orb(.026 + (i % 2) * .01, 6, 4), '#ffffff', .2 - r * .3, .06 + Math.cos(a) * r, Math.sin(a) * r * 1.3); }
    const feel = [];
    for (let i = 0; i < 6; i++) { const p = pivot(head, -.02, .1, (i - 2.5) * .05), b = bag(), l = .22 + (i % 3) * .08; b.add(cyl(.006, .012, l, 4), PALE[1], 0, l / 2, 0).add(wedge(.1, .012, .05, .012, .02), PINK, 0, l + .03, 0, 0, 0, PI / 2); b.mesh(p); feel.push({ p, i }); }
    hb.mesh(head); eb.mesh(head, eyeMat);
    // Four stilt legs: thigh out to a knee, then a long shin down into the water, and a splayed foot.
    const legs = [];
    for (let i = 0; i < 4; i++) {
      const ang = PI / 4 + i * PI / 2, hip = pivot(torso, Math.cos(ang) * .14, -.25, Math.sin(ang) * .12), a = bag(), knee = pivot(hip, 0, -.8, 0), b = bag();
      a.add(cyl(.035, .055, .8, 5), pale, 0, -.4, 0).add(rock(.065, i, .2), DEEP, 0, -.8, 0);
      b.add(cyl(.02, .034, 1.45, 5), pale, 0, -.72, 0).add(rock(.04, i + 3, .2), DEEP, 0, -.9, 0); for (let k = 0; k < 3; k++) b.add(wedge(.2, .03, .05, .01, .02), PALE[2], 0, -1.45, 0, 0, k * 2.1, -.5);
      a.mesh(hip); b.mesh(knee); legs.push({ hip, knee, ang, i });
    }
    const arms = [1, -1].map(sd => { const sh = pivot(torso, .08, .3, sd * .2), a = bag(), el = pivot(sh, 0, -.85, 0), b = bag(); a.add(cyl(.02, .035, .85, 5), pale, 0, -.42, 0); b.add(cyl(.012, .022, 1.0, 5), pale, 0, -.5, 0); for (let k = 0; k < 4; k++) b.add(wedge(.22, .016, .02, .006, .008), DEEP, 0, -1.0, 0, 0, (k - 1.5) * .5, -1.2 + Math.abs(k - 1.5) * .1); a.mesh(sh); b.mesh(el); return { sh, el, sd }; });
    const spores = K.motes(group, 14, new T.OctahedronGeometry(.04), sporeMat);
    return (dt, s) => {
      const up = rise(s), a = hitter(dt, s.attack), t = s.time, ph = s.phase | 0, w = a.wind * up, h = a.hit * up, on = Math.max(w, h), mad = ph >= 3 ? 1 : ph === 2 ? .5 : 0, face = -clamp(a.yaw, -1.5, 1.5), k = a.kind;
      let lead = 0, best = 9; legs.forEach((l, i) => { const d = Math.abs(wrap(l.ang - a.yaw)); if (d < best) { best = d; lead = i; } }); const side = a.dz >= 0 ? 0 : 1;
      torso.position.y = 1.45 + .04 * Math.sin(t * .7) - (k === 'slam' ? .12 * h : 0) - (k === 'sweep' ? .35 * on : 0); torso.rotation.set(.03 * Math.sin(t * .5), k === 'sweep' ? face * .4 * on : 0, .03 * Math.sin(t * .6) - (k === 'sweep' ? .25 * on : 0) + (k === 'rain' ? .2 * w : 0));
      legs.forEach((l, i) => { let out = .62 + .03 * Math.sin(t * .7 + i * 1.6), bend = -.5, az = l.ang; if (k === 'slam' && i === lead) { az = lerp(az, a.yaw, on); out += .55 * w + .3 * h; bend += -.9 * w + .25 * h; } if (k === 'sweep') { out += .14 * on; bend -= .1 * on; } l.hip.rotation.set(0, -az, out); l.knee.rotation.z = bend; });
      arms.forEach((m, i) => { let z = .1 + .06 * Math.sin(t * .8 + i * 2), e = .2, y = 0, out = .08; if (k === 'sweep' && i === side) { z = lerp(z, 1.15, on); e = lerp(e, .12, on); y = lerp(0, -a.yaw + (i ? -1 : 1) * (1.3 * w - 1.0 * h), on); } m.sh.rotation.set(-m.sd * out, y, z); m.el.rotation.z = e; });
      head.rotation.set(0, lerp(.4 * Math.sin(t * .3), face * .8, on), -.5 + .1 * Math.sin(t * .5) + (k === 'rain' ? .9 * w - .2 * h : 0) - (k === 'slam' ? .3 * on : 0));
      feel.forEach(f => { f.p.rotation.set((f.i - 2.5) * (.2 + (k === 'rain' ? .25 * on : 0)) + .08 * Math.sin(t * 1.3 + f.i), 0, .5 + .15 * Math.sin(t + f.i) - (k === 'rain' ? .6 * w : 0)); });
      const e = up * (.7 + .3 * Math.sin(t * 2.6) + .6 * on); K.tint(eyeMat, e, e * lerp(.6, .25, mad), e * lerp(.22, .1, mad));
      const fly = k === 'rain' && a.after >= -.2 && a.after < 1.1;
      for (let i = 0; i < 14; i++) { const u = fly ? clamp((a.after + .2 - i * .03) / .9) : 0, an = i * 2.4, r = .08 + (i % 5) * .08; if (u > 0 && u < 1) spores.set(i, lerp(.4, a.dx + Math.cos(an) * r, u), lerp(2.4, 0, u * u), lerp(0, a.dz + Math.sin(an) * r, u), 1); else spores.set(i, 0, -9, 0, 0); }
      spores.done(); fx(dt, s, a, up);
    };
  };

  // ---- Frostwing: a leviathan like a living iceberg, with ribbed wings of thin ice ----
  builders.frostwing = (K, group) => {
    const { T, bag, pivot, rock, wedge, box, cyl, cone, orb, rnd } = K;
    const ICE = ['#dff1fa', '#c4e2f2', '#a9d2ea', '#f4fbff'], DEEP = '#6fa6c8', SHADE = '#4f84a8';
    const root = pivot(group), rise = common(K, root, -.3, .02), hitter = striker(), body = pivot(root), fx = effects(K, group, { color: '#bfeaff', r: 1.5, beam: '#dff6ff' });
    const eyeMat = K.glow('#7ae0ff'), veinMat = K.glow('#9fe8ff'), shardMat = K.glow('#e6f8ff');
    const film = K.solid(new T.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: .62, side: T.DoubleSide, depthWrite: false }));
    const ice = () => K.pick(ICE), bb = bag();
    bb.add(rock(.42, 2, .1, 2), (n, m) => n.y < -.2 ? DEEP : ice(), -.1, -.06, 0, 0, 0, 0, [2.0, .62, .9]).add(wedge(.7, .34, .5, .08, .1), ice, -1.05, -.04, 0, 0, PI, 0);
    for (let i = 0; i < 13; i++) { const x = .55 - i * .12, hgt = .14 + .26 * Math.sin(i / 12 * PI) * (.6 + rnd() * .6); bb.add(cone(.1 + rnd() * .05, hgt, 5), ice, x, .16 + hgt * .4, (rnd() - .5) * .22, (rnd() - .5) * .4, rnd() * 3, (rnd() - .5) * .4); if (i % 2) bb.add(rock(.09, i, .3), ICE[3], x, .2, (rnd() - .5) * .5, 0, 0, 0, [1, .5, 1]); }
    for (let k = 0; k < 5; k++) bb.add(wedge(.5, .02, .22, .01, .04), K.pick([ICE[1], ICE[2]]), -1.5, .0, 0, 0, PI + (k - 2) * .34, (k % 2 ? .1 : -.06));
    bb.mesh(body);
    const neck = pivot(body, .6, .02, 0), hb = bag(), eb = bag(), jaw = pivot(neck, .45, -.06, 0), jb = bag();
    hb.add(wedge(.56, .3, .4, .22, .26), ice, .24, 0, 0).add(wedge(.5, .2, .28, .06, .08), ice, .72, .0, 0).add(wedge(.2, .04, .3, .03, .2), DEEP, .5, .11, 0, 0, 0, -.1);
    for (let i = 0; i < 6; i++) hb.add(rock(.05 - i * .003, i, .2), ICE[3], .82 - i * .1, .1 + i * .012, 0, 0, 0, 0, [1, 1.1, 1]);
    for (const sd of [1, -1]) { eb.add(orb(.04, 6, 4), '#ffffff', .52, .06, sd * .15, 0, 0, 0, [1.4, .7, .6]); for (let q = 0; q < 4; q++) hb.add(cone(.014, .05, 4), ICE[3], .58 + q * .09, -.07, sd * (.1 - q * .018), PI, 0, 0); }
    jb.add(wedge(.5, .06, .24, .03, .07), DEEP, .26, 0, 0); hb.mesh(neck); eb.mesh(neck, eyeMat); jb.mesh(jaw);
    // Wings: ribs fanned from a shoulder with thin ice between them.
    const wing = sd => {
      const p = pivot(body, .12, .1, sd * .24), rb = bag(), fb = bag(), vb = bag(), tips = [], n = 7;
      for (let i = 0; i < n; i++) { const an = -.35 + i * .42, l = 1.15 + .35 * Math.sin(i / (n - 1) * PI) - i * .05, cx = Math.cos(an), cz = sd * Math.sin(an); tips.push([cx * l, 0, cz * l]);
        rb.add(wedge(l, .06, .07, .012, .012), i % 2 ? ICE[0] : ICE[2], cx * l / 2, 0, cz * l / 2, 0, -sd * an, 0); for (let q = 1; q < 4; q++) rb.add(rock(.035, i * 3 + q, .3), ICE[3], cx * l * q / 4, .02, cz * l * q / 4); vb.add(box(l * .8, .012, .014), '#ffffff', cx * l * .45, .034, cz * l * .45, 0, -sd * an, 0); }
      for (let i = 0; i < n - 1; i++) { const a = tips[i], b = tips[i + 1], g = new T.BufferGeometry(), m = [(a[0] + b[0]) * .42, 0, (a[2] + b[2]) * .42]; g.setAttribute('position', new T.Float32BufferAttribute([0, 0, 0, a[0], 0, a[2], m[0], -.03, m[2], 0, 0, 0, m[0], -.03, m[2], b[0], 0, b[2]], 3)); fb.add(g, () => K.pick([ICE[1], ICE[2], DEEP]), 0, 0, 0, 0, 0, 0, 1, .12); }
      rb.mesh(p); fb.mesh(p, film); vb.mesh(p, veinMat); return { p, sd };
    };
    const wings = [wing(1), wing(-1)], shards = K.motes(group, 12, new T.ConeGeometry(.035, .16, 4), shardMat), tmp = new T.Vector3(), mouth = [0, 0, 0];
    return (dt, s) => {
      const up = rise(s), a = hitter(dt, s.attack), t = s.time, ph = s.phase | 0, w = a.wind * up, h = a.hit * up, on = Math.max(w, h), mad = ph >= 3 ? 1 : ph === 2 ? .5 : 0, face = -clamp(a.yaw, -1.2, 1.2), k = a.kind;
      let lift = .5 + .16 * Math.sin(t * 1.1), sweep = 0, surge = 0, nod = .2 + .05 * Math.sin(t * .6), open = .06, tilt = .02 * Math.sin(t * .7);
      if (k === 'charge') { lift += .5 * w - .5 * h; sweep = .3 * w + .9 * h; surge = -.16 * w + .5 * h; nod -= .2 * on; tilt += .08 * w - .1 * h; open = .5 * h; }
      else if (k === 'beam') { nod += .35 * w - .1 * h; open = .3 * w + .8 * h; lift += .25 * on; surge = -.12 * h; }
      else if (k === 'rain') { lift += .75 * w - .9 * h; tilt += .1 * w; } else if (k && a.hit > .01) { lift += .3 * h; }
      const yaw = k === 'charge' || k === 'beam' ? face * on : 0;
      body.position.set(Math.cos(a.yaw) * surge * (k === 'charge' ? 1 : 0) + (k === 'beam' ? surge : 0), 0, Math.sin(a.yaw) * surge * (k === 'charge' ? 1 : 0)); body.rotation.set(0, yaw, tilt);
      wings.forEach(m => { m.p.rotation.set(-m.sd * lerp(-.06, lift, up), m.sd * (sweep + (1 - up) * .7), 0); });
      neck.rotation.set(0, lerp(.2 * Math.sin(t * .4), 0, on), lerp(-.15, nod, up)); jaw.rotation.z = -open;
      const g = up * (.5 + .3 * Math.sin(t * 2.1) + .7 * on + .4 * mad); K.tint(veinMat, .5 * g, .88 * g, g); K.tint(eyeMat, lerp(.48, 1, mad), lerp(.88, .4, mad), lerp(1, .5, mad));
      neck.updateWorldMatrix(true, false); tmp.set(.95, -.03, 0); neck.localToWorld(tmp); group.worldToLocal(tmp); mouth[0] = tmp.x; mouth[1] = tmp.y; mouth[2] = tmp.z;
      const fly = k === 'rain' && a.after >= 0 && a.after < 1.0;
      for (let i = 0; i < 12; i++) { const u = fly ? clamp((a.after - i * .04) / .5) : 0, an = i * 2.4, r = .08 + (i % 4) * .1; if (u > 0 && u < 1) shards.set(i, a.dx + Math.cos(an) * r, lerp(1.6, 0, u), a.dz + Math.sin(an) * r, 1.2); else shards.set(i, 0, -9, 0, 0); }
      shards.done(); fx(dt, s, a, up, { mouth, beamW: .16 });
    };
  };

  const kinds = ['hundredth', 'keptone', 'custodian', 'hydra', 'gravecrab', 'hearthback', 'spiralking', 'knotmother', 'lilyking', 'palewalker', 'frostwing'];
  function build(T, id, seed = 1, opts = {}) {
    const make = builders[id]; if (!make) return null;
    const K = kit(T, seed, opts), group = new T.Group(); group.name = 'boss-' + id;
    const run = make(K, group, seed) || (() => {});
    const state = { time: 0, awake: 1, hp: 1, phase: 1, hurt: 0, attack: null, pace: 0, turn: 0 };
    const body = { group, radius: 1, kind: id, update(dt, s) { run(Math.min(.1, dt || 0), Object.assign(state, s || {})); }, dispose() { K.dispose(); } };
    body.update(0, {});
    return body;
  }
  globalThis.HushBosses = { kinds, has: id => !!builders[id], build };
})();
