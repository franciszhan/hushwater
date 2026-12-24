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
    const glow = (color, o = {}) => { const m = hook(new T.MeshBasicMaterial({ color, ...o }), 'glow'); glows.push(m); return m; };
    const light = (color, opacity = .5) => glow(color, { transparent: true, opacity, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide });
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
      const bind = [], off = [], col = [], list = []; let stations = 0, fr = null, mesh = null, posAttr = null, norAttr = null;
      const c = new T.Color(), m4 = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), sc = new T.Vector3(), pp = new T.Vector3(), v = new T.Vector3();
      const vert = (st, ox, oy, oz, k, f) => { bind.push(st); off.push(ox, oy, oz); col.push(k.r * f, k.g * f, k.b * f); };
      const api = {
        spine(n) { const s = { start: stations, n, pts: new Float32Array(n * 3) }; stations += n; list.push(s); return s; },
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
        build(parent, mat = flat) {
          const g = keep(new T.BufferGeometry()), n = bind.length; fr = new Float32Array(stations * 12);
          posAttr = new T.BufferAttribute(new Float32Array(n * 3), 3); norAttr = new T.BufferAttribute(new Float32Array(n * 3), 3);
          posAttr.setUsage(T.DynamicDrawUsage); norAttr.setUsage(T.DynamicDrawUsage);
          g.setAttribute('position', posAttr); g.setAttribute('normal', norAttr); g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
          mesh = new T.Mesh(g, mat); mesh.castShadow = true; mesh.frustumCulled = false; if (parent) parent.add(mesh); return mesh;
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
          const p = posAttr.array, nr = norAttr.array, n = bind.length;
          for (let i = 0; i < n; i++) {
            const o = bind[i] * 12, ox = off[i * 3], oy = off[i * 3 + 1], oz = off[i * 3 + 2];
            p[i * 3] = fr[o] + fr[o + 3] * ox + fr[o + 6] * oy + fr[o + 9] * oz;
            p[i * 3 + 1] = fr[o + 1] + fr[o + 4] * ox + fr[o + 7] * oy + fr[o + 10] * oz;
            p[i * 3 + 2] = fr[o + 2] + fr[o + 5] * ox + fr[o + 8] * oy + fr[o + 11] * oz;
          }
          for (let i = 0; i < n * 3; i += 9) {
            const ax = p[i + 3] - p[i], ay = p[i + 4] - p[i + 1], az = p[i + 5] - p[i + 2], bx = p[i + 6] - p[i], by = p[i + 7] - p[i + 1], bz = p[i + 8] - p[i + 2];
            let x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx; const l = Math.hypot(x, y, z) || 1; x /= l; y /= l; z /= l;
            nr[i] = nr[i + 3] = nr[i + 6] = x; nr[i + 1] = nr[i + 4] = nr[i + 7] = y; nr[i + 2] = nr[i + 5] = nr[i + 8] = z;
          }
          posAttr.needsUpdate = true; norAttr.needsUpdate = true;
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

    return { T, rnd, flat, glow, light, paint, skin, strokes, box, cyl, cone, orb, ring, stone, rock, dome, tube, arc, bag, spines, pivot, motes, grown, pick, tint, keep, glows,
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
    return (s, bob = .012) => {
      const awake = clamp(s.awake === undefined ? 1 : s.awake), up = smooth(awake), heave = Math.sin(clamp(awake * 1.15) * PI) * .05, hurt = clamp(s.hurt || 0), t = s.time || 0;
      root.position.y = lerp(sleepY, wakeY, up) + heave * (awake < 1 ? 1 : 0) + Math.sin(t * .9) * bob * (.4 + .6 * up);
      root.position.x = hurt * Math.sin(t * 61) * .018; root.position.z = hurt * Math.cos(t * 53) * .018;
      const h = Math.round(hurt * 8) / 8;
      if (h !== shown) { shown = h; if (K.flat.emissive) K.flat.emissive.setRGB(h * .5, h * .34, h * .28); }
      return up;
    };
  }

  const builders = {};

  // ---- The Hundredth Watcher: the biggest of the stone figures, stacked blocks under moss, holding a lit bowl ----
  builders.hundredth = (K, group) => {
    const { T, bag, pivot, stone, rock, box, cyl, cone, orb, ring, grown, rnd } = K;
    const ST = ['#8f958a', '#7c837b', '#a2a596'], MOSS = ['#6f9a3a', '#8ab446', '#4f7d2f'], DARK = '#343b3a', BARK = '#5a4632';
    const mossy = grown(ST, MOSS, .86, .3), capped = grown(ST, MOSS, .6, .45), bare = grown(ST, MOSS, .96, .1);
    const root = pivot(group), rise = common(K, root, -1.03), hitter = striker();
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
      embers.done();
    };
  };

  // ---- Knotmother: the one true kraken. A printed mantle, one great eye, eight arms that come up one by one ----
  builders.knotmother = (K, group) => {
    const { T, bag, pivot, rock, box, cyl, cone, orb, rnd } = K;
    const WINE = '#8a2630', DEEP = '#5c1626', ORANGE = '#d9603a', CREAM = '#f1d7b0', PINK = '#e9a79a';
    const root = pivot(group), rise = common(K, root, -1.25, -.02), hitter = striker();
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
      S.update();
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
    const root = pivot(group), rise = common(K, root, -1.05, 0), hitter = striker();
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
      b.add(rock(.1, i, .16), tone, .03, .03, 0, 0, 0, 0, [1.35, .8, 1.15]).add(stone(.22, .075, .15, i + 3, .12), tone, .2, .015, 0, 0, 0, -.06).add(stone(.1, .05, .17, i + 5), '#1f4244', .09, .085, 0, 0, 0, -.2);
      for (const sd of [1, -1]) {
        b.add(cone(.028, .2 + .06 * (i % 3), 5), BONE, -.07, .13, sd * .075, sd * .35, 0, 1.15).add(cone(.06, .2, 4), RED, -.06, .0, sd * .13, sd * 1.2, 0, .9, [1, 1, .2]).add(cone(.045, .15, 4), DRED, -.04, -.05, sd * .12, sd * 1.5, 0, .7, [1, 1, .2]);
        b.add(orb(.012, 4, 3), '#10201f', .3, .04, sd * .035);
        for (let q = 0; q < 4; q++) b.add(cone(.012, .045, 4), BONE, .13 + q * .05, -.035, sd * (.065 - q * .006), Math.PI, 0, 0);
        gb.add(orb(.028, 6, 4), '#ffffff', .1, .07, sd * .078, 0, 0, 0, [1.2, .8, .6]);
        jb.add(cone(.011, .04, 4), BONE, .2, .03, sd * .05).add(cone(.011, .04, 4), BONE, .12, .03, sd * .058);
      }
      if (i === 3) for (let q = 0; q < 5; q++) b.add(cone(.024, .16, 4), q % 2 ? RED : BONE, -.02 - q * .012, .12, (q - 2) * .04, (q - 2) * .22, 0, .7);
      jb.add(stone(.25, .04, .13, i + 9, .1), OCHRE, .12, -.005, 0).add(box(.16, .012, .07), '#7a1f2c', .11, .018, 0);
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
      spit.done();
    };
  };

  // @@BOSSES

  const kinds = ['hundredth', 'keptone', 'custodian', 'hydra', 'gravecrab', 'hearthback', 'spiralking', 'knotmother'];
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
