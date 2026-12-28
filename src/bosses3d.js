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
    const made = [], rnd = rng(seed * 7919 + 11), glows = [], c2 = new T.Color();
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
    // Loose triangles (fins, webs, sails) turned so that every face looks up, or down.
    const sheet = (tris, up = true) => { const pos = []; for (const [a, b, c] of tris) { const ny = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]), f = (ny > 0) === up; pos.push(...a, ...(f ? b : c), ...(f ? c : b)); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); return g; };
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
          g.computeVertexNormals(); const m = new T.Mesh(g, mat); m.castShadow = !mat.transparent; if (mat.transparent) m.renderOrder = 6; if (parent) parent.add(m); return m;
        },
      };
      return api;
    };

    // Jointed and breakable parts in one mesh a layer: every piece is bound to a bone (any Object3D under base) and is
    // re-posed only when that bone has moved. A bone that is not visible folds its pieces away to nothing.
    const rig = base => {
      const bones = [], data = [], M = new T.Matrix4(), m4 = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), sc = new T.Vector3(), pp = new T.Vector3(), c = new T.Color();
      const A = new T.Vector3(), B = new T.Vector3(), C = new T.Vector3(), n = new T.Vector3(), mid = new T.Vector3(), u = new T.Vector3(), w = new T.Vector3();
      let layer = 0, parts = null;
      const api = {
        bone(obj) { bones.push({ obj, m: new Float32Array(13).fill(NaN), runs: [] }); return bones.length - 1; },
        layer(n) { layer = n; return api; },
        add(b, geometry, colour, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1, jit = .08) {
          const g = geometry.index ? geometry.toNonIndexed() : geometry, p = g.attributes.position, d = data[layer] || (data[layer] = { off: [], col: [] });
          if (typeof s === 'number') sc.set(s, s, s); else sc.set(s[0], s[1], s[2]);
          m4.compose(pp.set(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), sc);
          const flip = sc.x * sc.y * sc.z < 0, runs = bones[b].runs, last = runs[runs.length - 1], start = d.off.length / 3;
          for (let i = 0; i < p.count; i += 3) {
            const i1 = flip ? i + 2 : i + 1, i2 = flip ? i + 1 : i + 2;
            A.fromBufferAttribute(p, i).applyMatrix4(m4); B.fromBufferAttribute(p, i1).applyMatrix4(m4); C.fromBufferAttribute(p, i2).applyMatrix4(m4);
            let k = colour;
            if (typeof colour === 'function') { n.crossVectors(u.subVectors(B, A), w.subVectors(C, A)).normalize(); mid.copy(A).add(B).add(C).multiplyScalar(1 / 3); k = colour(n, mid); }
            c.set(k); const f = 1 + (rnd() - .5) * 2 * jit;
            d.off.push(A.x, A.y, A.z, B.x, B.y, B.z, C.x, C.y, C.z);
            for (let v = 0; v < 3; v++) d.col.push(c.r * f, c.g * f, c.b * f);
          }
          if (last && last[0] === layer && last[1] + last[2] === start) last[2] += p.count; else runs.push([layer, start, p.count]);
          if (g !== geometry) g.dispose(); geometry.dispose();
          return api;
        },
        build(mats = [flat]) {
          if (!Array.isArray(mats)) mats = [mats];
          parts = mats.map((mat, L) => {
            const d = data[L] || { off: [], col: [] }, g = keep(new T.BufferGeometry()), cnt = d.off.length / 3;
            const pos = new T.BufferAttribute(new Float32Array(cnt * 3), 3), nor = new T.BufferAttribute(new Float32Array(cnt * 3), 3); pos.setUsage(T.DynamicDrawUsage); nor.setUsage(T.DynamicDrawUsage);
            g.setAttribute('position', pos); g.setAttribute('normal', nor); g.setAttribute('color', new T.Float32BufferAttribute(d.col, 3));
            const mesh = new T.Mesh(g, mat); mesh.castShadow = !mat.transparent; if (mat.transparent) mesh.renderOrder = 6; mesh.frustumCulled = false; base.add(mesh);
            return { off: d.off, pos, nor, mesh, dirty: false };
          });
          api.update(); return parts.map(p => p.mesh);
        },
        update() {
          for (const b of bones) {
            let o = b.obj, vis = o.visible; o.updateMatrix(); M.copy(o.matrix);
            for (let p = o.parent; p && p !== base; p = p.parent) { p.updateMatrix(); M.premultiply(p.matrix); if (!p.visible) vis = false; }
            const E = M.elements, m = b.m; let same = m[12] === (vis ? 1 : 0);
            if (same) for (let i = 0; i < 12; i++) if (m[i] !== E[i + (i / 3 | 0)]) { same = false; break; }
            if (same) continue;
            for (let i = 0; i < 12; i++) m[i] = E[i + (i / 3 | 0)]; m[12] = vis ? 1 : 0;
            for (const r of b.runs) {
              const part = parts[r[0]]; if (!part) continue; const off = part.off, p = part.pos.array, nr = part.nor.array, end = (r[1] + r[2]) * 3; part.dirty = true;
              if (!vis) { for (let i = r[1] * 3; i < end; i++) p[i] = 0; continue; }
              for (let i = r[1] * 3; i < end; i += 3) { const x = off[i], y = off[i + 1], z = off[i + 2]; p[i] = m[0] * x + m[3] * y + m[6] * z + m[9]; p[i + 1] = m[1] * x + m[4] * y + m[7] * z + m[10]; p[i + 2] = m[2] * x + m[5] * y + m[8] * z + m[11]; }
              for (let i = r[1] * 3; i < end; i += 9) {
                const ax = p[i + 3] - p[i], ay = p[i + 4] - p[i + 1], az = p[i + 5] - p[i + 2], bx = p[i + 6] - p[i], by = p[i + 7] - p[i + 1], bz = p[i + 8] - p[i + 2];
                let x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx; const l = Math.hypot(x, y, z) || 1; x /= l; y /= l; z /= l;
                nr[i] = nr[i + 3] = nr[i + 6] = x; nr[i + 1] = nr[i + 4] = nr[i + 7] = y; nr[i + 2] = nr[i + 5] = nr[i + 8] = z;
              }
            }
          }
          for (const part of parts) if (part.dirty) { part.dirty = false; part.pos.needsUpdate = true; part.nor.needsUpdate = true; }
        },
      };
      return api;
    };
    // Armour that comes away for good when the fight reaches a phase: it is thrown clear, tumbles, and is gone.
    const shed = () => {
      const items = [];
      return {
        add(obj, phase, vx = 0, vy = .7, vz = 0, spin = 2.5) { items.push({ obj, phase, vx, vy, vz, spin, t: 0, x: obj.position.x, y: obj.position.y, z: obj.position.z, rx: obj.rotation.x, rz: obj.rotation.z }); return obj; },
        update(dt, ph) {
          for (const it of items) {
            const o = it.obj, u = it.t = ph >= it.phase ? Math.min(1.5, it.t + dt) : 0; o.visible = u < 1.5; if (u >= 1.5) continue;
            o.position.set(it.x + it.vx * u, it.y + it.vy * u - 1.5 * u * u, it.z + it.vz * u); o.rotation.x = it.rx + it.spin * u; o.rotation.z = it.rz + it.spin * .7 * u; o.scale.setScalar(1 - smooth((u - 1) / .5));
          }
        },
      };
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
        // lean = [x, z]: instead of carrying the back along, every station keeps its back to the sky, and where the
        // spine climbs it turns its back that way (so a neck that rears and reaches forward is not left belly-up).
        frame(s, ux = 0, uy = 1, uz = 0, lean = null) {
          const P = s.pts, n = s.n; let nx = ux, ny = uy, nz = uz;
          for (let i = 0; i < n; i++) {
            const a = Math.max(0, i - 1) * 3, b = Math.min(n - 1, i + 1) * 3, o = (s.start + i) * 12;
            let tx = P[b] - P[a], ty = P[b + 1] - P[a + 1], tz = P[b + 2] - P[a + 2], l = Math.hypot(tx, ty, tz) || 1; tx /= l; ty /= l; tz /= l;
            if (lean) { const c = smooth(Math.abs(ty) * 1.6) * 1.5; nx = lean[0] * c; ny = 1; nz = lean[1] * c; }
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
    // Something that keeps rising from a few places (steam from wounds, embers, bubbles, spores). run(t, amount 0..1).
    const vent = (parent, pts, material, o = {}) => {
      const n = o.n || 14, rise = o.rise === undefined ? .6 : o.rise, speed = o.speed || .35, spread = o.spread === undefined ? .12 : o.spread, m = motes(parent, n, o.geo || new T.OctahedronGeometry(o.size || .05), material);
      if (material.transparent) m.mesh.renderOrder = 6;
      return (t, amt) => {
        for (let i = 0; i < n; i++) { const p = pts[i % pts.length], life = (t * speed * (.7 + .6 * hash(i, 9)) + hash(i, 5)) % 1, on = (i + .5) / n < amt ? 1 : 0; m.set(i, p[0] + Math.sin(life * 6 + i) * spread * life, p[1] + life * rise, p[2] + Math.cos(life * 5 + i * 2) * spread * life, on * Math.sin(life * PI) * (.6 + .8 * hash(i, 3))); }
        m.done();
      };
    };
    // A soft light round a lamp or an eye: two faint shells, added to a bag that is meshed with a shine material.
    const shine = (color, opacity = 1) => glow(color, { transparent: true, opacity, blending: T.AdditiveBlending, depthWrite: false, vertexColors: true, side: T.DoubleSide });
    const halo = (b, x, y, z, r, k = 1) => {
      const R = r * 3.6, fall = (n, m) => { const f = k * .6 * (1 - Math.min(1, Math.hypot(m.x - x, m.y - y, m.z - z) / R)) ** 1.6; return '#' + c2.setRGB(f, f, f, T.SRGBColorSpace).getHexString(); };
      b.add(new T.RingGeometry(.001, R, 10, 4), fall, x, y, z, -PI / 2, 0, 0, 1, 0); b.add(new T.RingGeometry(.001, R, 10, 4), fall, x, y, z, 0, PI / 2, 0, 1, 0); return b;
    };
    // Faces that look up carry growth.
    const grown = (base, tops, lean = .45, patch = .35) => n => n.y > lean - rnd() * patch ? tops[Math.floor(rnd() * tops.length)] : Array.isArray(base) ? base[Math.floor(rnd() * base.length)] : base;
    const pick = list => list[Math.floor(rnd() * list.length)];
    const tint = (m, r, g, b) => { if (m && m.color) m.color.setRGB(r, g, b); };

    return { T, rnd, flat, glow, light, shine, halo, paint, skin, strokes, box, cyl, cone, orb, ring, stone, wedge, rock, dome, tube, sheet, arc, bag, rig, shed, vent, spines, pivot, motes, grown, pick, tint, keep, glows, solid: m => hook(m, 'skin'),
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
    const calm = new T.Color(col), calmRune = new T.Color(o.rune || col), calmRing = new T.Color(o.ring || '#ffffff'), calmMote = new T.Color(o.mote || col), rage = new T.Color(o.rage || '#ff4a26');
    let spin = 0, turn = 0, lastPh = 1, burst = 9;
    return (dt, s, a, up, x = {}) => {
      const t = s.time || 0, ph = s.phase | 0, mad = ph >= 3 ? 1 : ph === 2 ? .5 : 0, w = a.wind * up, h = a.hit * up, on = Math.max(w, h), hurt = s.hurt || 0, k = a.kind;
      // The wounded light: the ring on the water turns to the colour of rage, beats faster, and bursts as each phase breaks.
      if (ph > lastPh) burst = 0; lastPh = ph; burst += dt; turn += dt * (1 + mad * 3);
      auraMat.color.copy(calm).lerp(rage, mad * .9); runeMat.color.copy(calmRune).lerp(rage, mad); moteMat.color.copy(calmMote).lerp(rage, mad * .9);
      const glowing = up * (.1 + (.05 + .12 * mad) * Math.sin(t * (2.1 + mad * 5)) + .45 * w + .3 * h + .3 * mad + .4 * hurt);
      aura.visible = rune.visible = rune2.visible = glowing > .01; auraMat.opacity = glowing; aura.scale.setScalar(R * (1 + .04 * Math.sin(t * 1.3)));
      runeMat.opacity = up * (.14 + .6 * w + .4 * mad + .1 * mad * Math.sin(t * 9)); rune.scale.setScalar(R * 1.03); rune.rotation.z = turn * .18; rune2.scale.setScalar(R * 1.03); rune2.rotation.z = -turn * .3;
      moteMat.opacity = up * (.55 + .4 * on);
      const rising = Math.sin(clamp(s.awake === undefined ? 1 : s.awake) * PI); sheets.visible = rising > .03; sheetMat.opacity = rising * .32; sheets.rotation.y = t * 2.6; sheets.scale.set(R * .72, .5 + rising * .9, R * .72); sheets.position.y = .2 + rising * .25;
      // Shock ring: gathers in while it winds up, bursts out when it lands.
      const at = x.at || [0, 0], after = a.after;
      if (k === 'ring' && (w > .02 || (after >= 0 && after < .75))) { shock.visible = true; ringMat.color.copy(calmRing); shock.position.set(at[0], .03, at[1]); if (after < 0) { shock.scale.setScalar(R * lerp(1.9, .55, w)); ringMat.opacity = .25 * w; } else { const u = after / .75; shock.scale.setScalar(R * lerp(.35, 2.1, Math.sqrt(u))); ringMat.opacity = (1 - u) * .6 * up; } }
      else if (burst < .9) { const u = burst / .9; shock.visible = true; ringMat.color.copy(rage); shock.position.set(0, .03, 0); shock.scale.setScalar(R * lerp(.3, 2.4, Math.sqrt(u))); ringMat.opacity = (1 - u) * .85 * up; }
      else shock.visible = false;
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

  // ---- The Hundredth Watcher: the biggest of the stone figures. A carved face turned to the sky, gardens of small
  //      standing stones on its shoulders, a lit sigil on its chest, a bowl of fire in one fist ----
  builders.hundredth = (K, group) => {
    const { T, bag, pivot, stone, rock, box, cyl, cone, orb, ring, grown, rnd } = K;
    const ST = ['#8f958a', '#7c837b', '#a2a596'], MOSS = ['#6f9a3a', '#8ab446', '#4f7d2f'], DARK = '#343b3a', BARK = '#5a4632', FLAG = ['#c23a2e', '#f3ead8', '#d9a53a', '#3fa79a'];
    const mossy = grown(ST, MOSS, .86, .3), capped = grown(ST, MOSS, .6, .45), bare = grown(ST, MOSS, .96, .1);
    const root = pivot(group), rise = common(K, root, -1.03), hitter = striker(), fx = effects(K, group, { color: '#ffb648', r: 1.25, beam: '#ffd27a', rage: '#ff4a1a' });
    const eyeMat = K.glow('#ffb648'), fireMat = K.glow('#ffd27a'), crackMat = K.glow('#ff8a3a'), haloMat = K.shine('#ffb648', .8);
    const tree = (b, x, y, z, s, lean = 0) => {
      b.add(cyl(.014 * s, .028 * s, .17 * s, 5), BARK, x, y + .085 * s, z, lean, 0, lean * .6);
      for (let i = 0; i < 4; i++) b.add(rock(.08 * s * (1 - i * .12), i + x * 9, .25), K.pick(MOSS), x + (rnd() - .5) * .09 * s, y + (.19 + i * .035) * s, z + (rnd() - .5) * .09 * s, 0, rnd() * 3, 0, [1, .7, 1]);
    };
    const drips = (b, n, at) => { for (let i = 0; i < n; i++) { const l = .07 + rnd() * .2, p = at(i / n, i); b.add(box(.035 + rnd() * .02, l, .035), K.pick(MOSS), p[0], p[1] - l / 2, p[2]); } };
    const fern = (b, x, y, z, s = 1) => { for (let i = 0; i < 4; i++) b.add(cone(.014 * s, .1 * s, 4), MOSS[i % 3], x, y + .03 * s, z, Math.cos(i * 1.57) * .7, 0, Math.sin(i * 1.57) * .7); };
    const figure = (b, x, y, z, s, ry) => { b.add(cyl(.03 * s, .045 * s, .09 * s, 6), mossy, x, y + .045 * s, z).add(orb(.05 * s, 6, 4), capped, x, y + .12 * s, z, 0, ry, 0); };
    const roots = (b, n, at) => { for (let i = 0; i < n; i++) { const p = at(i / n, i), l = .2 + rnd() * .26, dx = (rnd() - .5) * .06, dz = (rnd() - .5) * .06; b.add(K.tube([p, [p[0] + dx, p[1] - l * .5, p[2] + dz], [p[0] + dx * .4, p[1] - l, p[2] + dz * 2]], t => .016 - t * .008, 4), i % 2 ? BARK : '#6f5a3e').add(cone(.025, .06, 4), MOSS[i % 3], p[0] + dx * .4, p[1] - l - .02, p[2] + dz * 2, PI, 0, 0); } };

    // Legs and hips stay under the water.
    const low = bag();
    low.add(stone(.6, .5, .88, 1), mossy, 0, -.27, 0);
    for (const side of [1, -1]) low.add(stone(.3, .62, .32, 2 + side), bare, .02, -.8, side * .24).add(stone(.4, .16, .4, 5 + side), bare, .05, -1.14, side * .24);
    for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + .3; low.add(stone(.2, .16, .22, 10 + i), mossy, Math.cos(a) * .36, -.06, Math.sin(a) * .47, 0, a, 0); }
    low.mesh(root);

    const torso = pivot(root, 0, .05, 0), body = bag();
    body.add(stone(.5, .3, .7, 20), mossy, 0, .1, 0, 0, .1, 0).add(stone(.66, .52, 1.06, 21, .07), mossy, 0, .47, 0, 0, 0, .03);
    for (const side of [1, -1]) body.add(rock(.29, 40 + side, .2), capped, 0, .72, side * .64, 0, 0, 0, [1.05, .8, 1.05]).add(stone(.12, .12, .2, 23 + side), bare, .33, .22, side * .26);
    body.add(stone(.16, .66, .64, 44), mossy, -.36, .52, 0, 0, 0, .12).add(stone(.1, .4, .13, 45), mossy, -.44, 1.0, .22, 0, 0, .2).add(stone(.1, .3, .13, 46), mossy, -.46, .95, -.2, 0, 0, .25);
    for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; body.add(stone(.13, .09, .13, 30 + i), mossy, Math.cos(a) * .2 + .02, .76, Math.sin(a) * .24, 0, a, 0); }
    drips(body, 6, t => [-.2 + t * .4, .72, .53]); drips(body, 6, t => [-.2 + t * .4, .72, -.53]);
    for (const side of [1, -1]) drips(body, 7, t => [Math.cos(t * TAU) * .27, .72, side * .64 + Math.sin(t * TAU) * .27]);
    roots(body, 5, t => [-.42, .3, -.25 + t * .5]);
    // A ladder someone left against its back, and a line of flags between the two stones behind its neck.
    for (const sd of [1, -1]) body.add(box(.02, .62, .02), BARK, -.47, .42, .36 + sd * .05, 0, 0, .12); for (let i = 0; i < 7; i++) body.add(box(.02, .016, .12), '#8a6a4a', -.44 - i * .011, .16 + i * .085, .36);
    const fl = K.arc([-.42, 1.18, .22], [-.44, 1.08, -.2], .06, 6); body.add(K.tube(fl, .005, 3), '#cbb98f'); fl.forEach((p, i) => { if (i && i < 6) body.add(box(.006, .07, .055), FLAG[i % 4], p[0], p[1] - .04, p[2]); });
    body.mesh(torso);

    // Everything that moves or breaks is a bone of one mesh.
    const R = K.rig(torso), drop = K.shed(), on = b => { const o = { add: (...g) => { R.add(b, ...g); return o; } }; return o; };
    const c2 = pivot(torso), c3 = pivot(torso), o2 = on(R.bone(c2)), o3 = on(R.bone(c3));
    const gash = (o, x, y, z, n, len, tilt = 0) => { for (let i = 0; i < n; i++) { const a = i / n * PI + rnd() * .5, l = len * (.6 + rnd() * .6); o.add(box(l, .035, .05), '#ffffff', x + Math.cos(a) * l * .3, y, z + Math.sin(a) * l * .3, 0, -a, tilt); } };
    // The chest slab leans back so the sigil on it can be seen from above.
    const chest = pivot(torso, .37, .5, 0), oc = on(R.bone(chest)), chunk = on(R.bone(drop.add(pivot(chest, .01, .15, .19), 3, .7, .5, .4))), core = pivot(chest), ocore = on(R.bone(core)); chest.rotation.z = .42;
    R.layer(0); oc.add(stone(.1, .54, .66, 22), bare, 0, 0, 0).add(ring(.2, .034, 12), DARK, .05, 0, 0, 0, PI / 2, 0); chunk.add(stone(.118, .26, .3, 48), mossy, 0, 0, 0);
    R.layer(1); oc.add(ring(.15, .03, 12), '#ffffff', .062, 0, 0, 0, PI / 2, 0).add(ring(.07, .022, 8), '#ffffff', .062, 0, 0, 0, PI / 2, 0).add(orb(.035, 6, 4), '#ffffff', .06, 0, 0);
    for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; oc.add(box(.02, .07, .03), '#ffffff', .06, Math.cos(a) * .225, Math.sin(a) * .225, a, 0, 0); }
    R.layer(4); K.halo(oc, .09, 0, 0, .1, .8);
    R.layer(2); ocore.add(rock(.1, 3, .3), '#ffffff', .0, .15, .19);
    for (const p of [[.08, .26], [-.04, .3], [.2, .05], [.02, .02]]) ocore.add(box(.03, .16, .04), '#ffffff', .058, .15 + p[0] * .4, .19 + p[1] * .4 - .1, p[1] * 6, 0, 0);
    // Shoulder gardens: small standing stones in a ring, a tree, a figure, a lamp. They are shaken off one after the other.
    const garden = (sd, phase) => {
      const o = on(R.bone(drop.add(pivot(torso, 0, .92, sd * .64), phase, -.1, .9, sd * .8)));
      R.layer(0); o.add(rock(.27, 50 + sd, .2), () => K.pick(MOSS), 0, 0, 0, 0, 0, 0, [1, .42, 1]);
      for (let i = 0; i < 4; i++) { const a = i * 1.6 + sd, h = .26 + (i % 2) * .12; o.add(stone(.085, h, .1, 60 + i, .12), ST[2], Math.cos(a) * .18, .05 + h / 2, Math.sin(a) * .18, 0, a, (i - 1.5) * .07); }
      tree(o, 0, .08, sd * .03, sd > 0 ? 1.15 : .9, .1 * sd); fern(o, .1, .1, -sd * .12, 1.3); figure(o, -.13, .08, sd * .12, 1.1, sd);
      o.add(cyl(.01, .014, .24, 4), BARK, .19, .2, sd * .03).add(box(.06, .014, .06), DARK, .19, .33, sd * .03); drips(o, 7, t => [Math.cos(t * TAU) * .25, 0, Math.sin(t * TAU) * .25]);
      R.layer(1); o.add(box(.045, .055, .045), '#ffffff', .19, .295, sd * .03); R.layer(4); K.halo(o, .19, .3, sd * .03, .045);
    };
    garden(1, 2); garden(-1, 3);
    R.layer(2); gash(o2, 0, .96, .64, 5, .3); gash(o2, .1, .74, .3, 3, .24); o2.add(box(.05, .3, .05), '#ffffff', .33, .5, .44, .3, 0, 0).add(box(.05, .2, .05), '#ffffff', .33, .34, .36, -.5, 0, 0);
    gash(o3, 0, .96, -.64, 5, .3); gash(o3, .08, .74, -.28, 3, .24); o3.add(box(.05, .3, .05), '#ffffff', .33, .5, -.44, -.3, 0, 0).add(box(.3, .035, .05), '#ffffff', -.3, .86, 0, 0, .4, 0);

    // The head: a boulder with a flat face cut on it, tipped back to look up. One eye is bigger than the other.
    const head = pivot(torso, .06, .84, 0), oh = on(R.bone(head)), face = pivot(head, .26, .48, 0), of = on(R.bone(face)), cap = on(R.bone(drop.add(pivot(head, -.12, .5, 0), 3, -.5, .8, .2))), crown = pivot(head), ocr = on(R.bone(crown)), beard = pivot(head, .3, .16, 0), ob = on(R.bone(beard));
    head.scale.setScalar(1.2); face.rotation.z = -.87;
    R.layer(0); oh.add(orb(.34, 10, 6), bare, 0, .26, 0, 0, 0, 0, [1, .92, 1.07]);
    for (const side of [1, -1]) oh.add(cyl(.135, .135, .08, 9), bare, -.04, .22, side * .375, PI / 2, 0, 0).add(cyl(.075, .075, .09, 9), DARK, -.04, .22, side * .38, PI / 2, 0, 0);
    of.add(cyl(.29, .31, .07, 10), ST[2], 0, 0, 0, 0, 0, 0, 1, .04).add(ring(.29, .03, 10), ST[1], 0, .03, 0, PI / 2, 0, 0).add(stone(.08, .07, .5, 51), bare, -.22, .06, 0)
      .add(ring(.088, .026, 9), DARK, -.05, .04, .115, PI / 2, 0, 0).add(ring(.056, .02, 8), DARK, -.07, .04, -.125, PI / 2, 0, 0).add(box(.22, .02, .034), DARK, .05, .04, 0);
    for (let k = 0; k < 5; k++) of.add(box(.04, .02, .034), DARK, .19, .04, (k - 2) * .058);
    R.layer(1); of.add(cyl(.064, .064, .02, 9), '#ffffff', -.05, .042, .115).add(cyl(.038, .038, .02, 8), '#ffffff', -.07, .042, -.125);
    R.layer(4); K.halo(of, -.05, .07, .115, .06); K.halo(of, -.07, .07, -.125, .04);
    R.layer(0); cap.add(rock(.3, 7, .2), () => K.pick(MOSS), 0, 0, 0, 0, 0, 0, [.9, .42, .95]); drips(cap, 10, t => [Math.cos(t * TAU) * .24, .02, Math.sin(t * TAU) * .26]); tree(cap, -.04, .08, .05, 1.2, .1); fern(cap, .08, .1, -.1, 1.3);
    for (let i = 0; i < 5; i++) { const a = i * 1.3, r = .08 + (i % 3) * .05, hgt = .1 + (i % 2) * .05; cap.add(cyl(.007, .01, hgt, 4), '#5d7a34', Math.cos(a) * r + .06, .1 + hgt / 2, Math.sin(a) * r); cap.add(orb(.04, 5, 3), '#9cc552', Math.cos(a) * r + .06, .11 + hgt, Math.sin(a) * r, 0, a, .5, [1, .25, .6]); }
    R.layer(2); gash(ocr, -.1, .575, 0, 6, .3); ocr.add(rock(.08, 4, .3), '#ffffff', -.1, .56, 0);
    R.layer(0); roots(ob, 5, t => [0, 0, -.16 + t * .32]);

    const arm = side => {
      const sh = pivot(torso, 0, .72, side * .7), el = pivot(sh, 0, -.5, 0), sway = pivot(el, 0, -.3, 0), u = on(R.bone(sh)), f = on(R.bone(el)), r = on(R.bone(sway)), cr = pivot(sh), ocr2 = on(R.bone(cr));
      R.layer(0); u.add(stone(.21, .44, .24, 60 + side), mossy, 0, -.26, 0).add(stone(.25, .06, .28, 61), DARK, 0, -.44, 0).add(rock(.14, 62 + side, .2), capped, 0, -.5, 0);
      f.add(stone(.28, .46, .32, 63 + side, .08), mossy, 0, -.27, 0).add(stone(.31, .06, .35, 64), DARK, 0, -.44, 0).add(stone(.38, .3, .41, 65 + side, .1), mossy, .02, -.63, 0);
      for (let i = 0; i < 4; i++) f.add(stone(.11, .15, .085, 70 + i), bare, .17, -.8, -.15 + i * .1);
      f.add(stone(.1, .13, .1, 75), bare, .02, -.76, -side * .24); drips(f, 6, t => [.14, -.06, -.14 + t * .28]); drips(u, 4, t => [.1, -.06, -.1 + t * .2]);
      roots(r, 5, t => [-.1 + t * .16, 0, side * .16]);
      R.layer(2); ocr2.add(box(.05, .3, .05), '#ffffff', .11, -.2, side * .04, .3, 0, 0).add(box(.05, .2, .05), '#ffffff', .11, -.36, -side * .03, -.5, 0, 0).add(box(.16, .04, .05), '#ffffff', 0, -.03, side * .1, 0, .6, 0);
      return { sh, el, sway, cr };
    };
    const RA = arm(1), LA = arm(-1);
    // The bowl rides the left fist and is kept level.
    const bowl = pivot(LA.el, .2, -.72, .2), bb = on(R.bone(bowl)), flames = pivot(bowl, 0, .1, 0), fb = on(R.bone(flames));
    R.layer(0); bb.add(cyl(.37, .2, .17, 11), bare, 0, 0, 0).add(cyl(.33, .33, .02, 11), DARK, 0, .082, 0).add(ring(.35, .032, 11), ST[2], 0, .085, 0, PI / 2, 0, 0).add(cyl(.12, .16, .08, 8), bare, 0, -.12, 0);
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; bb.add(box(.05, .1, .02), DARK, Math.cos(a) * .3, -.01, Math.sin(a) * .3, 0, -a + PI / 2, 0); }
    R.layer(3); bb.add(cyl(.28, .28, .02, 10), '#ffb060', 0, .095, 0);
    for (let i = 0; i < 6; i++) { const a = i * 1.05, r = i ? .12 : 0; fb.add(cone(.085 - (i % 2) * .02, .38 - (i % 3) * .07, 5), i % 2 ? '#ffffff' : '#ffd9a0', Math.cos(a) * r, .12, Math.sin(a) * r); }
    R.layer(4); K.halo(bb, 0, .16, 0, .09, .6);
    R.build([K.flat, eyeMat, crackMat, fireMat, haloMat]);
    const embers = K.motes(group, 18, new T.OctahedronGeometry(.04), fireMat), from = new T.Vector3(.5, 1.6, -.3), tmp = new T.Vector3();
    const RS = [0, 1.0, .64], LS = [0, 1.0, -.64], smoke = K.vent(torso, [RS, RS, [.2, .78, .3], RS, [.1, .5, .74], RS, [.02, 1.5, 0], LS, [.4, .7, .2], LS, [.02, 1.5, 0], LS, [.4, .7, .2], [.02, 1.5, 0]], fireMat, { n: 14, size: .035, rise: .8, spread: .16 });
    let hunch = 0;

    return (dt, s) => {
      const up = rise(s), a = hitter(dt, s.attack), t = s.time, ph = s.phase | 0, mad = ph >= 3 ? 1 : ph === 2 ? .5 : 0, w = a.wind * up, h = a.hit * up, on = Math.max(w, h), face = -clamp(a.yaw, -1.2, 1.2);
      hunch += (mad - hunch) * Math.min(1, dt * 1.5);
      let lean = .03 * Math.sin(t * .8) + .02 + .2 * hunch, twist = .07 * Math.sin(t * .45) + .22 * hunch * hunch, rz = .12 + .04 * Math.sin(t * .7) - .1 * hunch, rout = .14, re = .28 - .12 * hunch, lz = .62 + .03 * Math.sin(t * 1.1), le = .95, nod = .04 * Math.sin(t * .6) + .22 * hunch, look = .25 * Math.sin(t * .33);
      if (a.kind === 'slam') { twist = lerp(twist, face * .85, on); lean += .36 * w - .55 * h; rz += 2.8 * w + 1.2 * h; re += .5 * w - .25 * h; nod += -.2 * w + .25 * h; }
      else if (a.kind === 'sweep') { twist = lerp(twist, face * .6, on) - .95 * w + 1.05 * h; lean -= .3 * on; rz += 1.25 * on; rout += 1.0 * w + .25 * h; re -= .2 * on; }
      else if (a.kind === 'rain') { twist = lerp(twist, face * .5, on); lean += .24 * w - .22 * h; lz += 1.55 * w + .95 * h; le -= .55 * w + .2 * h; nod -= .3 * w; rz += .5 * on; rout += .5 * on; }
      else if (a.kind) { twist = lerp(twist, face * .7, on); lean += .32 * w - .45 * h; rz += 2.2 * w + .9 * h; re += .4 * w - .2 * h; lz += .9 * w + .4 * h; nod += -.2 * w + .2 * h; }
      lean += (s.hurt || 0) * .06; look = lerp(look, face * .55, on);
      torso.rotation.set(0, twist, lean); head.rotation.set(.1 * hunch * Math.sin(t * 2.3), look, nod);
      lz = lerp(.04, lz, up); le = lerp(.06, le, up);
      RA.sh.rotation.set(-rout, 0, rz); RA.el.rotation.z = re; LA.sh.rotation.set(.16, 0, lz); LA.el.rotation.z = le;
      bowl.rotation.z = -(lean + lz + le); RA.sway.rotation.set(.1 * Math.sin(t * 1.3), 0, -(lean + rz + re) + .08 * Math.sin(t * 1.1)); LA.sway.rotation.set(.1 * Math.sin(t * 1.2 + 2), 0, -(lean + lz + le) + .08 * Math.sin(t * .9));
      beard.rotation.set(.12 * Math.sin(t * 1.4), 0, -nod - lean + .1 * Math.sin(t * 1.0));
      drop.update(dt, ph); c2.visible = RA.cr.visible = ph >= 2; c3.visible = core.visible = crown.visible = LA.cr.visible = ph >= 3;
      const lit = smooth(up * 1.6 - .5), flick = .8 + .12 * Math.sin(t * 9.1) + .08 * Math.sin(t * 15.7), beat = .5 + .5 * Math.sin(t * (1.6 + mad * 8)), glowv = lit * (.7 + .3 * beat + .5 * on);
      flames.visible = lit > .2; flames.scale.setScalar(Math.max(.01, lit * (.75 + .25 * flick + w * 1.1 + mad * .7))); flames.rotation.y = t * 1.3;
      R.update();
      K.tint(eyeMat, glowv, glowv * lerp(.68, .2, mad), glowv * lerp(.26, .06, mad)); K.tint(haloMat, .8 * glowv, .8 * glowv * lerp(.6, .22, mad), .12 * glowv);
      K.tint(fireMat, 1, lerp(.78, .42, mad) * flick, lerp(.36, .12, mad) * flick); K.tint(crackMat, 1, (.3 + .22 * beat) * flick, .03 + .05 * beat);
      smoke(t, up * (ph >= 3 ? 1 : ph === 2 ? .45 : 0));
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
    const root = pivot(group), rise = common(K, root, -1.25, -.02), hitter = striker(), fx = effects(K, group, { color: '#ff7a5a', r: 1.5, rage: '#ff2a1a' });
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
    // Wounds: torn seams down one flank, then the other, lit from inside.
    const p3 = bag(); for (let i = 0; i < 6; i++) { const t = (i + .6) / 7, x = .12 - t * 1.0, y = .4 + t * .62 - t * t * .1; pb.add(box(.2, .05, .07), '#ffffff', x, y - .03, .2 + .1 * Math.sin(t * PI), 0, (i % 2 ? .7 : -.5), .5).add(box(.05, .05, .16), '#ffffff', x + .04, y - .08, .3 + .1 * Math.sin(t * PI), .5, 0, 0); p3.add(box(.2, .05, .07), '#ffffff', x, y - .03, -.2 - .1 * Math.sin(t * PI), 0, (i % 2 ? -.7 : .5), .5).add(box(.05, .05, .16), '#ffffff', x + .04, y - .08, -.3 - .1 * Math.sin(t * PI), -.5, 0, 0); }
    p3.add(rock(.12, 3, .3), '#ffffff', -.5, .86, 0, 0, 0, 0, [1.6, .5, 1.2]).add(rock(.09, 5, .3), '#ffffff', -.12, .6, 0, 0, 0, 0, [1.4, .5, 1.2]);
    mb.mesh(mantle, skin); wb.mesh(mantle); const pulse = pb.mesh(mantle, pulseMat), pulse3 = p3.mesh(mantle, pulseMat);
    const bleed = K.vent(mantle, [[-.5, .9, 0], [-.1, .65, .2], [-.3, .75, -.25], [.0, .5, .3], [-.7, .95, .1]], pulseMat, { n: 14, size: .04, rise: .8, spread: .3, speed: .4 });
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
    const IDLE = [.62, .1, -.25, .05], pose = [0, 0, 0, 0]; let fury = 0;
    return (dt, s) => {
      const up = rise(s), a = hitter(dt, s.attack), t = s.time, ph = s.phase | 0, w = a.wind * up, h = a.hit * up, mad = ph >= 3 ? 1 : ph === 2 ? .45 : 0;
      fury += ((ph >= 3 ? 1 : 0) - fury) * Math.min(1, dt * 1.5);
      // Which arm answers: the one whose root is nearest the target.
      let lead = 0, best = 9; arms.forEach((m, i) => { const d = Math.abs(wrap(m.ang - a.yaw)) + (m.stump > .5 ? 3 : 0); if (d < best) { best = d; lead = i; } });
      arms.forEach((m, i) => {
        const gone = (ph >= 2 && i === 5) || (ph >= 3 && (i === 2 || i === 7)); m.stump += ((gone ? 1 : 0) - m.stump) * Math.min(1, dt * 3);
        let yaw = m.ang + .12 * Math.sin(t * .5 + m.ph), p0 = IDLE[0] + .1 * Math.sin(t * .7 + m.ph), r1 = IDLE[1] + .02 * Math.sin(t * .9 + m.ph * 2), r2 = IDLE[2] + .05 * Math.sin(t * 1.1 + m.ph), wave = IDLE[3] + mad * .05 + fury * .06, reach = 1; p0 += fury * (.3 + .2 * Math.sin(t * 2.3 + m.ph)); r2 += fury * .08;
        const mine = i === lead;
        if (a.kind === 'slam' && mine) { yaw = lerp(yaw, a.yaw, Math.max(w, h)); p0 += (1.42 - p0) * w + (.5 - p0) * h; r1 += (.0 - r1) * w + (-.058 - r1) * h; r2 += (.09 - r2) * w + (0 - r2) * h; reach = 1 + .25 * h; }
        else if (a.kind === 'sweep' && mine) { yaw = lerp(yaw, a.yaw - 1.25, w) + (a.yaw + 1.0 - yaw) * 0; yaw = lerp(yaw, a.yaw + 1.05, h); p0 += (.55 - p0) * w + (.42 - p0) * h; r1 += (-.05 - r1) * w + (-.048 - r1) * h; r2 += (.02 - r2) * w + (.0 - r2) * h; wave += .09 * w - .1 * h; reach = 1 + .2 * h; }
        else if (a.kind === 'ring') { p0 += (1.05 - p0) * w + (.44 - p0) * h; r1 += (-.02 - r1) * w + (-.05 - r1) * h; r2 += (.05 - r2) * w + (.01 - r2) * h; reach = 1 + .12 * h; }
        else if (a.kind) { p0 += (.95 - p0) * w * .8 - .3 * h; r2 += .1 * w - .14 * h; reach = 1 + .1 * h; }
        // the arms that are not striking rear up with it, so the whole animal is seen to gather
        if ((a.kind === 'slam' || a.kind === 'sweep') && !mine) { p0 += .45 * w - .2 * h; r2 += .06 * w; }
        // Asleep the arms lie folded under; a lost arm is a short stump.
        p0 = lerp(-.5, p0, up); r1 = lerp(.02, r1, up); const cut = 1 - m.stump * .72;
        S.fk(m.sp, m.x, -.16, m.z, yaw, p0, k => m.len * reach * cut * (1 - k * .012), (k, tt) => [wave * Math.sin(t * 1.3 + m.ph + k * .55) + (a.kind === 'sweep' && mine ? (w - h) * .05 : 0), (tt < .45 ? r1 : r2) * (1 + m.stump)]);
      });
      S.update(); fx(dt, s, a, up);
      const ay = a.kind ? a.yaw : 0, sh = a.kind ? -.2 * w + .24 * h : 0; mantle.position.set(-.12 + Math.cos(ay) * sh, .1 + .16 * w - .08 * h + .12 * fury, Math.sin(ay) * sh); pulse3.visible = ph >= 3; bleed(t, up * (ph >= 3 ? 1 : ph === 2 ? .45 : 0));
      mantle.rotation.z = .05 * Math.sin(t * .8) + .34 * w - .3 * h + (s.hurt || 0) * .08 + fury * (.22 + .05 * Math.sin(t * 6)); mantle.rotation.y = lerp(.1 * Math.sin(t * .4), -clamp(a.yaw, -.9, .9) * .7, Math.max(w, h));
      const sw = 1 + .12 * fury + .1 * w; mantle.scale.set(sw * (1 + .025 * Math.sin(t * (1.6 + mad * 3))), sw * (1 + .03 * Math.sin(t * (1.6 + mad * 3) + 1)), sw * (1 - .025 * Math.sin(t * (1.6 + mad * 3)))); K.tint(skin, 1, 1 - .22 * fury, 1 - .3 * fury);
      const blink = Math.max(0, Math.sin(t * .37 + 1) * 40 - 39), shut = Math.max(1 - smooth(up * 2 - .6), blink, (s.hurt || 0) * .7) - w * .2;
      lidUp.rotation.z = lerp(.75, -.82, clamp(shut + .12 + mad * .12));
      eye.rotation.y = lerp(.2 * Math.sin(t * .6), 0, Math.max(w, h)); eye.rotation.z = .55 + .08 * Math.sin(t * .5);
      K.tint(eyeMat, lerp(.96, 1, mad), lerp(.7, .28, mad), lerp(.22, .12, mad)); pulse.visible = ph >= 2; K.tint(pulseMat, 1, .34 + .25 * Math.sin(t * (4 + mad * 8)), .14);
    };
  };

  // ---- The Seven-Necked: a broad plated back low in the water, seven necks that each mind their own business ----
  builders.hydra = (K, group) => {
    const { T, bag, pivot, rock, wedge, box, cyl, cone, orb, rnd } = K;
    const TEAL = ['#2f5f5a', '#27504e', '#3a6e62'], DARK = '#1f4244', OCHRE = '#d9b36a', OCHRE2 = '#c2924a', RED = '#c23a2e', DRED = '#8e2424', BONE = '#ece2c6', SHELL = '#cfc9b0', WOOD = '#6b4f38';
    const root = pivot(group), rise = common(K, root, -1.05, 0), hitter = striker(), fx = effects(K, group, { color: '#c8f25a', r: 1.45, rage: '#ff6a2a' });
    const eyeMat = K.glow('#e6f24a'), woundMat = K.glow('#d8f24a'), haloMat = K.shine('#d8f24a', .7), spitMat = K.glow('#c8f25a'), lampMat = K.glow('#ffd27a'), steamMat = K.glow('#dff2e6', { transparent: true, opacity: .7 });
    const hull = pivot(root), hb = bag(), back = (x, z) => { const f = Math.min(1, Math.hypot(x / .98, z / .72)); return -.12 + .36 * (1 - f * f); };
    hb.add(K.dome(.98, .72, .36, 5, 14, f => 1 - f * f, 1.1), n => n.y < -.2 ? OCHRE2 : K.pick(TEAL), -.1, -.12, 0);
    // Flank plates, crusts of barnacle, a fringe of weed, flippers.
    for (let i = 0; i < 9; i++) { const x = .5 - i * .16, s = .7 + Math.sin(i / 8 * PI) * .6; for (const sd of [1, -1]) hb.add(cone(.1 * s, .13 * s, 5), i % 2 ? TEAL[2] : DARK, x - .14, back(x, sd * .36) + .03, sd * .36, 0, 0, -.4, [1.25, 1, .85]); }
    for (let c = 0; c < 9; c++) { const cx = -.85 + rnd() * 1.4, cz = (rnd() < .5 ? 1 : -1) * (.16 + rnd() * .36); for (let k = 0; k < 6; k++) { const x = cx + (rnd() - .5) * .2, z = cz + (rnd() - .5) * .2, r = .02 + rnd() * .032; hb.add(cyl(r * .55, r, r * 1.5, 6), k % 3 ? SHELL : '#a9a48e', x - .1, back(x, z) + r * .4, z); } }
    for (let i = 0; i < 16; i++) { const a = rnd() * TAU, x = Math.cos(a) * .86, z = Math.sin(a) * .62, l = .12 + rnd() * .2; hb.add(box(.04, l, .016), K.pick(['#4f8a3a', '#6aa644', '#3c6e34']), x - .1, back(x, z) - l * .3, z, 0, -a, .3); }
    for (const sd of [1, -1]) for (const fx of [.35, -.55]) hb.add(cone(.22, .56, 5), n => n.y > 0 ? TEAL[1] : OCHRE2, fx - .1, -.16, sd * .8, sd * 1.75, 0, fx > 0 ? -.4 : .5, [1, 1, .3]);
    // Things men left in it: harpoons with their lines, half a rowing boat.
    hb.add(cyl(.012, .012, .55, 4), '#3a2c22', -.34, .42, .3, .3, 0, .5).add(cyl(.012, .012, .45, 4), '#3a2c22', -.62, .32, -.16, -.5, 0, .2).add(box(.12, .08, .006), '#d8cfb8', -.22, .6, .36, .3, 0, .5)
      .add(K.tube(K.arc([-.22, .6, .36], [-.7, .0, .5], .1, 6), .008, 4), '#cbb98f').add(wedge(.34, .07, .15, .06, .03), WOOD, -.52, back(-.42, -.3) + .05, -.3, .3, .5, .2).add(box(.3, .012, .02), '#8a6a4a', -.5, back(-.42, -.3) + .11, -.34, .3, .9, .1);
    hb.mesh(hull);
    // The keel plates down the back and the beacon are loose: they are knocked off as it is hurt, and the back burns under them.
    const HR = K.rig(hull), drop = K.shed(), fixed = HR.bone(pivot(hull)), w2 = pivot(hull), w3 = pivot(hull), bW = [0, 0, HR.bone(w2), HR.bone(w3)], vents = [];
    for (let i = 0; i < 9; i++) {
      const x = .46 - i * .16, s = .65 + Math.sin(i / 8 * PI) * .75, y = back(x, 0), phase = i === 5 || i === 6 || i === 7 ? 2 : i === 2 || i === 3 ? 3 : 0;
      const b = phase ? HR.bone(drop.add(pivot(hull, x - .1, y, 0), phase, -.3, .9, i % 2 ? .5 : -.5, 3)) : fixed, ox = phase ? 0 : x - .1, oy = phase ? 0 : y;
      HR.layer(0).add(b, cone(.15 * s, .36 * s, 4), i % 2 ? RED : DRED, ox, oy + .13 * s, 0, 0, 0, -.35, [1, 1, .32]).add(b, rock(.09 * s, i, .2), DARK, ox + .02, oy + .01, 0, 0, 0, 0, [1.3, .5, 1]);
      if (phase) { HR.layer(1).add(bW[phase], box(.2 * s, .03, .11 * s), '#ffffff', x - .1, y + .012, 0).add(bW[phase], box(.05, .03, .2 * s), '#ffffff', x - .06, y + .0, .07 * s, 0, .5, 0).add(bW[phase], box(.05, .03, .2 * s), '#ffffff', x - .14, y + .0, -.07 * s, 0, .5, 0); vents.push([x - .1, y + .05, 0]); }
    }
    const zig = (b, pts) => { for (let i = 0; i < pts.length - 1; i++) { const p = pts[i], q = pts[i + 1], l = Math.hypot(q[0] - p[0], q[1] - p[1]), mx = (p[0] + q[0]) / 2, mz = (p[1] + q[1]) / 2; HR.add(b, box(l + .03, .04, .05), '#ffffff', mx - .1, back(mx, mz) + .005, mz, 0, -Math.atan2(q[1] - p[1], q[0] - p[0]), 0); } };
    HR.layer(1); zig(bW[2], [[-.2, .1], [-.3, .24], [-.22, .36], [-.34, .5]]); zig(bW[3], [[.3, -.1], [.2, -.24], [.3, -.36], [.18, -.5]]); zig(bW[3], [[-.6, -.08], [-.7, -.2], [-.62, -.34]]);
    const beacon = HR.bone(drop.add(pivot(hull, -.16, back(-.06, -.2), -.2), 3, -.4, 1, -.6, 4));
    HR.layer(0).add(beacon, cyl(.014, .02, .5, 5), WOOD, 0, .25, 0, 0, 0, .12).add(beacon, box(.09, .1, .09), '#2a2420', -.03, .54, 0).add(beacon, cone(.075, .06, 4), DRED, -.03, .62, 0, 0, PI / 4, 0).add(beacon, box(.006, .1, .16), RED, -.03, .4, .09);
    HR.layer(2).add(beacon, box(.075, .07, .075), '#ffffff', -.03, .54, 0, 0, PI / 4, 0);
    HR.build([K.flat, woundMat, lampMat]);
    const steam = K.vent(hull, vents, steamMat, { n: 12, size: .06, rise: .7, spread: .2 });

    const S = K.spines(), N = 13, necks = [], rad = (t, big) => (.11 - .05 * t) * big, R = K.rig(root), TYPE = [0, 1, 2, 3, 0, 1, 2], BIG = [1, .9, 1.1, 1.34, .98, 1.12, .86];
    for (let i = 0; i < 7; i++) {
      const sp = S.spine(N), phi = (i - 3) * .37, big = BIG[i], ty = TYPE[i], tone = i % 2 ? TEAL[1] : TEAL[0];
      S.tube(sp, t => { const r = rad(t, big); return [r, r * .9]; }, 7, (t, around, k) => Math.abs(around - .5) < .2 ? (k % 2 ? OCHRE : OCHRE2) : k % 3 === 2 ? DARK : tone);
      for (let k = 1; k < N - 1; k++) { const t = k / (N - 1), r = rad(t, big), tall = 1 + .9 * Math.sin(t * PI); S.piece(sp, k, cone(.05 * big, .12 * big * tall, 4), k % 2 ? RED : DRED, -.02, r + .04 * big * tall, 0, 0, 0, .5, [1, 1, .4]); }
      for (let k = 2; k < N - 2; k += 3) for (const sd of [1, -1]) S.piece(sp, k, cyl(.014, .026, .034, 5), SHELL, 0, .03, sd * rad(k / N, big) * .9, sd * 1.4, 0, 0);
      // The head: no two alike. A cut skull, a pale stripe down the snout, lit eyes under dark brows, teeth out at the sides, frills that open.
      const head = pivot(root), jaw = pivot(head, 0, -.03, 0), fr = [1, -1].map(sd => pivot(head, -.03, .03, sd * .09)), gland = pivot(head), stump = pivot(root);
      const bH = R.bone(head), bJ = R.bone(jaw), bF = fr.map(f => R.bone(f)), bG = R.bone(gland), bS = R.bone(stump), L = [.4, .27, .33, .36][ty], Wd = [.15, .24, .19, .22][ty], fsz = [.8, 1, 1.1, 1.25][ty];
      head.scale.setScalar(big * 1.2);
      R.layer(0).add(bH, rock(.1, i, .14), tone, 0, .03, 0, 0, 0, 0, [1.3, .8, 1.25]).add(bH, wedge(L, .13, Wd, .05, Wd * .5), tone, L / 2 + .04, .015, 0).add(bH, wedge(L * .7, .02, .045, .02, .02), OCHRE, L / 2 + .08, .068, 0, 0, 0, -.1).add(bH, cone(.022, .06, 4), BONE, L + .03, .05, 0, 0, 0, -.5);
      if (ty === 1) R.add(bH, cone(.032, .11, 5), BONE, L * .72, .09, 0, 0, 0, -.3);
      if (ty === 2) for (let q = 0; q < 4; q++) R.add(bH, cone(.05, .16 - q * .02, 4), q % 2 ? DRED : RED, .1 - q * .075, .13, 0, 0, 0, .5, [1, 1, .3]);
      if (ty === 3) for (let q = -2; q <= 2; q++) R.add(bH, cone(.028, .24 - Math.abs(q) * .04, 5), q % 2 ? RED : BONE, -.03 - Math.abs(q) * .012, .13, q * .045, q * .27, 0, .75);
      for (const sd of [1, -1]) {
        R.layer(0).add(bH, wedge(.14, .045, .07, .03, .04), DARK, .09, .092, sd * .088, 0, sd * -.35, -.15).add(bH, orb(.042, 6, 4), '#10201f', .1, .062, sd * .1, 0, 0, 0, [1.4, .8, .7]).add(bH, orb(.012, 4, 3), '#10201f', L, .045, sd * .03);
        if (ty === 1) R.add(bH, cone(.042, .26, 5), BONE, -.02, .11, sd * .11, sd * .95, 0, .7); else R.add(bH, cone(.026, ty === 3 ? .3 : .2, 5), BONE, -.06, .12, sd * (ty === 3 ? .1 : .07), sd * (ty === 3 ? .6 : .35), 0, 1.15);
        for (let q = 0; q < 4; q++) R.add(bH, cone(.015, .06, 4), BONE, .12 + q * (L - .1) / 4, -.02, sd * (Wd * .46 - q * Wd * .07), PI - sd * .5, 0, 0);
        for (let q = 0; q < 3; q++) R.add(bJ, cone(.012, .045, 4), BONE, .12 + q * (L - .1) / 3, .03, sd * (Wd * .36 - q * Wd * .07));
        // frill
        const b = bF[sd > 0 ? 0 : 1], tips = [];
        for (let j = 0; j < 4; j++) { const an = 1.45 + j * .42, l = [.17, .21, .2, .15][j] * fsz; tips.push([Math.cos(an) * l, .02 + j * .012, sd * Math.sin(an) * l]); R.add(b, wedge(l, .022, .028, .012, .012), BONE, tips[j][0] / 2, .016 + j * .006, tips[j][2] / 2, 0, -Math.atan2(tips[j][2], tips[j][0]), 0); }
        const web = []; for (let j = 0; j < 3; j++) web.push([[0, 0, 0], tips[j], tips[j + 1]]);
        R.add(b, K.sheet(web, true), () => K.pick([RED, '#d2482e']), 0, .004, 0).add(b, K.sheet(web, false), DRED);
        R.layer(1).add(bH, orb(.052, 6, 4), '#ffffff', .1, .074, sd * .106, 0, 0, 0, [1.4, .8, .7]).add(bG, orb(.045, 6, 4), '#ffffff', -.09, .07, sd * .055, 0, 0, 0, [1.3, .7, 1]);
        R.layer(2); K.halo({ add: (...g) => R.add(bH, ...g) }, .1, .09, sd * .11, .036);
      }
      R.layer(0).add(bJ, wedge(L - .03, .05, Wd * .8, .025, Wd * .36), OCHRE2, (L - .03) / 2 + .03, -.008, 0).add(bJ, box(L * .7, .012, Wd * .4), '#7a1f2c', L * .45, .02, 0);
      R.layer(0).add(bS, cyl(.07 * big, .1 * big, .05, 7), DRED, -.02, 0, 0, 0, 0, PI / 2); R.layer(1).add(bS, rock(.065 * big, i, .25), '#ffffff', .02, 0, 0);
      R.layer(2); K.halo({ add: (...g) => R.add(bS, ...g) }, .02, 0, 0, .07 * big);
      necks.push({ sp, phi, big, head, jaw, fr, gland, stump, ph: i * 2.3 + 1, x: Math.cos(phi) * .58 - .1, z: Math.sin(phi) * .56, len: .095 * big + .012, cut: 0, open: 0, flare: 0, high: [.1, -.12, .04, .2, -.06, .1, -.16][i] });
    }
    // A tail that lies along the water and lifts a blade at its end.
    const tail = S.spine(12);
    S.tube(tail, t => (.11 * (1 - t) + .018), 6, (t, around, k) => Math.abs(around - .5) < .18 ? OCHRE2 : k % 3 === 2 ? DARK : TEAL[0]);
    for (let k = 1; k < 12; k++) S.piece(tail, k, cone(.045, .13, 4), k % 2 ? RED : DRED, 0, .09 * (1 - k / 12) + .05, 0, 0, 0, .4, [1, 1, .4]);
    S.piece(tail, 11, cone(.15, .4, 4), RED, .14, 0, 0, 0, 0, -Math.PI / 2, [1, 1, .16]).piece(tail, 11, cone(.09, .28, 4), OCHRE, .12, 0, 0, 0, 0, -Math.PI / 2, [1, 1, .22]);
    S.build(root); R.build([K.flat, eyeMat, haloMat]);
    const spit = K.motes(group, 7, new T.IcosahedronGeometry(.07, 0), spitMat), pos = [0, 0, 0];
    let list = 0;
    return (dt, s) => {
      const up = rise(s), a = hitter(dt, s.attack), t = s.time, ph = s.phase | 0, w = a.wind * up, h = a.hit * up, on = Math.max(w, h), mad = ph >= 3 ? 1 : ph === 2 ? .5 : 0;
      let lead = 0, best = 9; necks.forEach((m, i) => { const d = Math.abs(wrap(m.phi * 1.2 - a.yaw)) + (m.cut > .5 ? 3 : 0); if (d < best) { best = d; lead = i; } });
      let surge = 0, tip = .02 * Math.sin(t * .7);
      // The raft of a body goes with the heads: stern down and back while they gather, bow down as they strike.
      if (a.kind === 'charge') { surge = -.3 * w + .5 * h; tip += .2 * w - .16 * h; } else if (a.kind) { surge = -.14 * w + .18 * h; tip += .16 * w - .12 * h; }
      list += ((ph >= 3 ? 1 : 0) - list) * Math.min(1, dt * 1.5);
      hull.position.set(surge, -.05 * list, 0); hull.rotation.z = tip - .05 * list; hull.rotation.x = .03 * Math.sin(t * .5) + (s.turn || 0) * .08 + .17 * list;
      drop.update(dt, ph); w2.visible = ph >= 2; w3.visible = ph >= 3; HR.update(); steam(t, up * (ph >= 3 ? 1 : ph === 2 ? .45 : 0));
      necks.forEach((m, i) => {
        const gone = (ph >= 2 && i === 6) || (ph >= 3 && i === 0); m.cut += ((gone ? 1 : 0) - m.cut) * Math.min(1, dt * 3);
        const q = t * (.6 + mad * .7) + m.ph;
        let yaw = m.phi * 1.25 + .22 * Math.sin(q * .7), p0 = .95 + m.high + .16 * Math.sin(q), r1 = .05 + .03 * Math.sin(q * 1.3), r2 = -.2 + .06 * Math.sin(q * .9 + 1), wave = .06 + mad * .06, open = Math.max(0, Math.sin(q * .5) * 3 - 2.3) * .5 + mad * .3, reach = 1, flare = .25 * mad + Math.max(0, Math.sin(q * .5) * 3 - 2) * .6;
        const spits = i === 1 || i === 3 || i === 5, mine = i === lead;
        if (a.kind === 'spit' && spits) { yaw = lerp(yaw, a.yaw * .8 + m.phi * .3, on); p0 += (1.38 - p0) * w + (.75 - p0) * h; r1 += (.08 - r1) * w + (0 - r1) * h; r2 += (-.16 - r2) * w + (-.12 - r2) * h; open = Math.max(open, .9 * w + .6 * h); reach = 1 - .1 * w + .12 * h; flare = 1; }
        else if (a.kind === 'sweep' && mine) { yaw = lerp(lerp(yaw, a.yaw - 1.2, w), a.yaw + 1.0, h); p0 += (.32 - p0) * on; r1 += (-.03 - r1) * on; r2 += (.0 - r2) * on; reach = 1 + .25 * h; open = .5 * on; flare = on; }
        else if (a.kind === 'sweep') { p0 += (1.3 - p0) * w * .7 + .1 * h; open = Math.max(open, .6 * w); flare = Math.max(flare, w); }
        else if (a.kind === 'charge') { yaw = lerp(yaw, a.yaw * .5 + m.phi * .7, on); p0 += (1.25 - p0) * w + (.34 - p0) * h; r1 += (.1 - r1) * w + (-.03 - r1) * h; r2 += (-.33 - r2) * w + (-.005 - r2) * h; open = Math.max(open, h * .9); reach = 1 - .12 * w + .2 * h; flare = Math.max(flare, w); }
        else if (a.kind === 'spit') { p0 += (1.2 - p0) * w * .6; flare = Math.max(flare, w * .8); }
        else if (a.kind) { yaw = lerp(yaw, a.yaw * .5 + m.phi * .7, on); p0 += (1.3 - p0) * w + (.5 - p0) * h; r2 += (-.3 - r2) * w + (-.02 - r2) * h; open = Math.max(open, .5 * w + h); reach = 1 - .1 * w + .16 * h; flare = Math.max(flare, on); }
        p0 = lerp(.04, p0, up); r1 = lerp(0, r1, up); r2 = lerp(-.02, r2, up); m.open += (Math.min(1, open) - m.open) * Math.min(1, dt * 12); m.flare += (Math.min(1, flare) * up - m.flare) * Math.min(1, dt * 8);
        S.fk(m.sp, m.x + surge, -.02, m.z, yaw, p0, m.len * reach * (1 - m.cut * .7), (k, tt) => [wave * Math.sin(q * 1.7 + k * .6), tt < .5 ? r1 : r2]);
        S.place(m.head, m.sp); S.place(m.stump, m.sp); m.head.visible = m.cut < .3; m.stump.visible = m.cut > .5; m.jaw.rotation.z = -m.open * .75; m.head.rotateZ(m.open * .2 - .25 * up);
        m.fr.forEach((f, j) => { f.rotation.y = (j ? 1 : -1) * (.75 - 1.15 * m.flare + .06 * Math.sin(q * 3)); }); m.gland.visible = ph >= 3 || (a.kind === 'spit' && spits && on > .15);
      });
      S.fk(tail, -.95 + surge, -.04, 0, PI + .3 * Math.sin(t * .5), .02, .1, (k, tt) => [.16 * Math.sin(t * .9 - k * .5) + (s.turn || 0) * .1, tt > .6 ? .16 * up : 0]);
      S.update(); R.update();
      const beat = .5 + .5 * Math.sin(t * (2.2 + mad * 7)), e = .75 + .25 * beat + .4 * on;
      K.tint(eyeMat, e * lerp(.9, 1, mad), e * lerp(.95, .25, mad), e * lerp(.29, .08, mad)); K.tint(haloMat, .6 * e * lerp(.85, 1, mad), .6 * e * lerp(.95, .3, mad), .12 * e); K.tint(woundMat, .85 + .15 * beat, .95 - .3 * mad * beat, .29 + .2 * beat); K.tint(lampMat, 1, .8 + .1 * Math.sin(t * 9), .45);
      // Spit leaves the three mouths together.
      const fly = a.kind === 'spit' && a.after >= 0 && a.after < .5; let n = 0;
      for (const i of [1, 3, 5]) { const m = necks[i], u = fly ? clamp(a.after / .32) : 0; if (fly && u < 1 && m.cut < .3) { S.at(m.sp, N - 1, pos); spit.set(n, lerp(pos[0], a.dx + (i - 3) * .09, u), lerp(pos[1], 0, u) + 4 * u * (1 - u) * .15, lerp(pos[2], a.dz + (i - 3) * .07, u), 1); } else spit.set(n, 0, -9, 0, 0); n++; }
      spit.done(); fx(dt, s, a, up);
    };
  };

  // ---- The Reef Baron: a crab that carries a coral garden, a wreck and its anchor; one crushing claw, one cutting claw ----
  builders.gravecrab = (K, group) => {
    const { T, bag, pivot, rock, wedge, box, cyl, cone, orb, rnd } = K;
    const OR = '#d9772e', OR2 = '#e99a4c', CREAM = '#f6e3c0', BROWN = '#8f3a1c', TIP = '#33191a', WOOD = '#5b4330', WOOD2 = '#77593f', IRON = '#2c3136';
    const REEF = ['#1f7f7c', '#2f9a90', '#3fa79a', '#57c2b0', '#f3ead8', '#176a70'];
    const root = pivot(group), rise = common(K, root, -.37, .16), hitter = striker(), shell = pivot(root), fx = effects(K, group, { color: '#ffb07a', r: 1.5 });
    const glowMat = K.glow('#7af0d8'), eyeMat = K.glow('#7af0d8'), crackMat = K.glow('#bffcff'), haloMat = K.shine('#7af0d8', .7), bubMat = K.glow('#dffcff', { transparent: true, opacity: .75 });
    const H = .34, RX = .64, RZ = .9, yAt = (x, z) => { const f = Math.min(1, Math.hypot(x / RX, z / RZ)); return H * (1 - f ** 2.4); };
    const skin = K.skin(K.paint(256, 256, (x, W) => {
      x.fillStyle = OR; x.fillRect(0, 0, W, W);
      K.strokes(x, W, W, 300, [OR2, '#c9601f', '#eaa862'], 22, 8, (px, py) => Math.atan2(py - W / 2, px - W / 2));
      for (let i = 0; i < 30; i++) {
        const a = rnd() * TAU, r = (.5 + rnd() * .46) * W / 2, px = W / 2 + Math.cos(a) * r, py = W / 2 + Math.sin(a) * r, sz = 10 + rnd() * 16;
        x.fillStyle = CREAM; x.beginPath(); x.ellipse(px, py, sz * 1.35, sz * 1.1, a, 0, TAU); x.fill();
        x.fillStyle = BROWN; x.beginPath(); x.ellipse(px, py, sz, sz * .78, a, 0, TAU); x.fill();
        x.fillStyle = '#b5522a'; x.beginPath(); x.ellipse(px - 2, py - 2, sz * .5, sz * .36, a, 0, TAU); x.fill();
      }
      for (let i = 0; i < 70; i++) { const a = i / 70 * TAU, r = W * .485; x.fillStyle = CREAM; x.beginPath(); x.arc(W / 2 + Math.cos(a) * r, W / 2 + Math.sin(a) * r, 3.2, 0, TAU); x.fill(); }
    }));
    const sb = bag(true), fb = bag(), at = (x, z, dy = 0) => [x, yAt(x, z) + dy, z];
    sb.add(K.dome(RX, RZ, H, 6, 18, f => 1 - f ** 2.4, .5), '#ffffff', 0, 0, 0, 0, 0, 0, 1, .1);
    fb.add(cyl(.5, .36, .14, 10), CREAM, -.02, -.12, 0, 0, 0, 0, [1, 1, 1.35]);
    for (let i = -6; i <= 6; i++) { const a = i * .22; fb.add(cone(.05, .16 - Math.abs(i) * .008, 4), i % 2 ? CREAM : BROWN, Math.cos(a) * RX * .98, .0, Math.sin(a) * RZ * .98, 0, -a, -1.45); }
    fb.add(wedge(.14, .12, .2, .1, .14), BROWN, .56, -.09, 0).add(box(.03, .1, .07), CREAM, .63, -.1, .05).add(box(.03, .1, .07), CREAM, .63, -.1, -.05);
    // The garden. One big thing (the wreck and its mast), a few middling (anchor, fans, tables, brain corals), many small; the front of the shell is left bare.
    const R = K.rig(shell), drop = K.shed(), on = b => { const o = { add: (...g) => { R.add(b, ...g); return o; } }; return o; }, fixed = on(R.bone(pivot(shell)));
    const chunk = on(R.bone(drop.add(pivot(shell, -.34, yAt(-.34, -.42), -.42), 3, -.5, .8, -.6))), c2 = pivot(shell), c3 = pivot(shell), o2 = on(R.bone(c2)), o3 = on(R.bone(c3));
    const fan = (b, p, r, c, th, c2) => { b.add(cyl(r, r * .3, .024, 9), c, p[0], p[1] + r * .5, p[2], PI / 2, 0, th).add(cyl(r * .6, r * .2, .034, 9), c2, p[0], p[1] + r * .4, p[2], PI / 2, 0, th); };
    const table = (b, p, r) => { b.add(cyl(.024, .036, .1, 5), '#2b7f76', p[0], p[1] + .04, p[2]).add(cyl(r, r * .5, .03, 8), REEF[2], p[0], p[1] + .1, p[2], .15, 0, .1).add(cyl(r * .6, r * .3, .024, 7), '#62c4b4', p[0] + .02, p[1] + .14, p[2]); };
    const brain = (b, p, r, c) => b.add(rock(r, r * 99, .12), c, p[0], p[1] + r * .2, p[2], 0, rnd() * 3, 0, [1, .62, 1]);
    const stag = (b, p, c, n, tips) => { for (let k = 0; k < n; k++) { const a = k / n * TAU + rnd(), l = .12 + rnd() * .12; b.add(cyl(.01, .024, l, 4), c, p[0] + Math.cos(a) * l * .22, p[1] + l * .45, p[2] + Math.sin(a) * l * .22, Math.sin(a) * .45, 0, -Math.cos(a) * .45); tips.push([p[0] + Math.cos(a) * l * .44, p[1] + l * .93, p[2] + Math.sin(a) * l * .44]); } };
    const tips = [], ctips = [];
    fan(fb, at(-.06, -.2), .32, REEF[5], .5, '#7ad6c6'); fan(fb, at(.08, .56), .24, '#1f7f7c', -.4, '#57c2b0'); fan(fb, at(-.42, .05), .18, REEF[0], 1.2, '#7ad6c6'); fan(chunk, [.05, 0, .08], .2, REEF[5], -.3, '#7ad6c6');
    table(fb, at(.12, -.52), .14); table(fb, at(-.02, .22), .1); table(chunk, [-.06, -.02, -.08], .12);
    brain(fb, at(.2, .3), .12, REEF[3]); brain(fb, at(-.3, -.14), .1, REEF[3]); brain(fb, at(.22, -.28), .08, REEF[5]); brain(chunk, [0, -.02, 0], .15, REEF[3]);
    stag(fb, at(.3, .5), REEF[0], 6, tips); stag(fb, at(-.1, -.62), REEF[1], 7, tips); stag(fb, at(-.48, .34), REEF[1], 5, tips); stag(fb, at(.36, -.06), REEF[0], 5, tips); stag(chunk, [.1, 0, -.1], REEF[0], 6, ctips);
    for (let i = 0; i < 5; i++) { const p = at(.05 + rnd() * .3, (rnd() - .5) * 1.3); for (let k = 0; k < 4; k++) { const l = .09 + rnd() * .1, qx = p[0] + (rnd() - .5) * .08, qz = p[2] + (rnd() - .5) * .08; fb.add(cyl(.03, .02, l, 6), k % 2 ? '#235f78' : '#2f7f96', qx, p[1] + l / 2, qz).add(cyl(.018, .018, .01, 6), '#123848', qx, p[1] + l, qz); } }
    for (let i = 0; i < 8; i++) { const a = rnd() * TAU, f = .7 + rnd() * .2, p = at(Math.cos(a) * RX * f, Math.sin(a) * RZ * f), l = .1 + rnd() * .14; fb.add(box(.04, l, .014), K.pick(['#2f8a6a', '#3fa07a']), p[0], p[1] + l / 2 - .02, p[2], 0, rnd() * 3, (rnd() - .5) * .6); }
    for (let i = 0; i < 6; i++) { const a = rnd() * TAU, f = .35 + rnd() * .55, p = at(Math.cos(a) * RX * f, Math.sin(a) * RZ * f), r = .022 + rnd() * .03; fb.add(rock(r, i + 50, .3), K.pick(['#8c8a7c', '#a59f8c', '#f3ead8']), p[0], p[1], p[2]); }
    // The wreck: keel, ribs, planks, a chest, and the mast of the ship it pulled down. The top of the mast is lost first.
    const wx = -.24, wz = .3, wy = yAt(wx, wz), m0 = [wx, wy - .03, wz], md = [-.2, 1.0, .1], mp = u => [m0[0] + md[0] * u, m0[1] + md[1] * u, m0[2] + md[2] * u];
    fb.add(box(.56, .05, .06), WOOD, wx - .02, wy + .05, wz, 0, .5, .1).add(box(.44, .07, .014), WOOD2, wx + .04, wy + .1, wz + .1, .3, .5, .1).add(box(.3, .06, .014), WOOD2, wx - .1, wy + .09, wz - .06, -.3, .5, .1).add(box(.08, .06, .06), BROWN, wx + .2, wy + .05, wz + .14).add(box(.085, .02, .065), '#d9a53a', wx + .2, wy + .06, wz + .14);
    for (let i = 0; i < 5; i++) { const u = -.22 + i * .11, rx = wx + Math.cos(.5) * u, rz = wz - Math.sin(.5) * u; for (const sd of [1, -1]) fb.add(wedge(.2, .03, .03, .02, .02), WOOD, rx + sd * Math.sin(.5) * .06, wy + .12, rz + sd * Math.cos(.5) * .06, 0, -.5 - sd * PI / 2, sd > 0 ? 1.0 : 1.0); }
    fb.add(K.tube([mp(0), mp(.3), mp(.56)], t => .04 - t * .008, 6), WOOD).add(cyl(.058, .058, .034, 7), '#2d2420', ...mp(.3), 0, 0, .2);
    for (const e of [[.45, .1, .6], [.2, .12, -.55]]) fb.add(K.tube(K.arc(mp(.52), e, .12, 6), .008, 4), '#cbb98f');
    const mt = drop.add(pivot(shell, ...mp(.56)), 2, -.5, .5, .5, 3), top = on(R.bone(mt)), q = u => { const p = mp(u), o = mp(.56); return [p[0] - o[0], p[1] - o[1], p[2] - o[2]]; };
    R.layer(0); top.add(K.tube([q(.56), q(.8), q(1.14)], t => .03 - t * .014, 6), WOOD).add(box(.026, .026, .7), WOOD2, ...q(.88), .1, .3, .2).add(cyl(.085, .06, .08, 7), WOOD2, ...q(.68), 0, 0, .2)
      .add(box(.008, .24, .3), '#e9dfc6', q(.77)[0], q(.77)[1], q(.77)[2] - .17, .1, .3, .2).add(box(.008, .14, .22), '#d8ccae', q(.79)[0], q(.79)[1] + .02, q(.79)[2] + .19, .1, .3, .28).add(box(.006, .08, .2), '#c23a2e', q(1.1)[0] - .08, q(1.1)[1], q(1.1)[2] + .03, 0, 1.2, .2);
    R.layer(1); top.add(box(.05, .06, .05), '#ffffff', q(.68)[0] + .09, q(.68)[1] + .02, q(.68)[2]); R.layer(3); K.halo(top, q(.68)[0] + .09, q(.68)[1] + .03, q(.68)[2], .05);
    // Its anchor, hooked over the rim, the chain lying across the shell.
    const an = at(.34, -.6, .02); fb.add(cyl(.02, .02, .4, 6), IRON, an[0] + .02, an[1] + .06, an[2] - .08, .9, 0, .2).add(box(.022, .022, .24), '#4a3a30', an[0] - .02, an[1] + .2, an[2] + .06, 0, .9, 0).add(K.ring(.04, .012, 8), IRON, an[0] - .03, an[1] + .22, an[2] + .08);
    for (const sd of [1, -1]) fb.add(wedge(.2, .035, .045, .02, .09), IRON, an[0] + .08 + sd * .08, an[1] - .08, an[2] - .24, 0, sd * 1.1 + 1.57, .5);
    const ch = []; for (let i = 0; i <= 7; i++) { const u = i / 7, x = lerp(an[0] - .03, wx + .1, u), z = lerp(an[2] + .1, wz - .05, u); ch.push([x, yAt(x, z) + .015, z]); } fb.add(K.tube(ch, .014, 4), IRON);
    // Lit polyps on the staghorn tips.
    R.layer(1); for (const p of tips) fixed.add(orb(.02, 4, 3), '#ffffff', p[0], p[1], p[2]); for (const p of ctips) chunk.add(orb(.02, 4, 3), '#ffffff', p[0], p[1], p[2]);
    // Wounds: seams of light across the shell, and a hole where the plate was torn off.
    const zig = (o, pts) => { for (let i = 0; i < pts.length - 1; i++) { const p = pts[i], q2 = pts[i + 1], l = Math.hypot(q2[0] - p[0], q2[1] - p[1]), mx = (p[0] + q2[0]) / 2, mz = (p[1] + q2[1]) / 2; o.add(box(l + .03, .05, .055), '#ffffff', mx, yAt(mx, mz) + .02, mz, 0, -Math.atan2(q2[1] - p[1], q2[0] - p[0]), 0); } };
    R.layer(2); zig(o2, [[.56, .3], [.42, .36], [.36, .5], [.22, .52], [.16, .68]]); zig(o2, [[.3, -.62], [.38, -.46], [.52, -.42]]); zig(o2, [[.5, -.06], [.36, .02], [.34, .16]]);
    zig(o3, [[.5, -.2], [.4, -.12], [.44, .04], [.3, .1]]); zig(o3, [[-.1, -.8], [-.2, -.62], [-.16, -.5]]); zig(o3, [[-.56, .1], [-.44, .0], [-.46, -.14]]);
    o3.add(rock(.17, 8, .3), '#ffffff', -.34, yAt(-.34, -.42) - .03, -.42, 0, 0, 0, [1, .4, 1]);
    // Eyes on stalks.
    const stalks = [1, -1].map(sd => { const p = pivot(shell, .56, .03, sd * .17), o = on(R.bone(p)); R.layer(0); o.add(cyl(.03, .045, .2, 6), OR, 0, .1, 0).add(orb(.075, 7, 5), '#241416', 0, .24, 0); R.layer(4); o.add(cyl(.048, .048, .03, 8), '#ffffff', .045, .27, 0, 0, 0, -.9); R.layer(3); K.halo(o, .06, .3, 0, .05); return p; });

    // Claws held flat so that the fingers and their teeth are seen from above. The crusher is fat and blunt, the cutter long and thin.
    const claw = (sd, sz, fat, long) => {
      const sh = pivot(shell, .4, -.04, sd * .56), el = pivot(sh, .32 * sz, 0, 0), fin = pivot(el, .42 * sz, 0, -sd * .085 * sz), a = on(R.bone(sh)), p = on(R.bone(el)), f = on(R.bone(fin)), fl = .42 * long * sz;
      R.layer(0); a.add(wedge(.34 * sz, .13 * sz, .14 * sz, .17 * sz, .2 * sz), OR, .16 * sz, 0, 0).add(box(.05 * sz, .16 * sz, .19 * sz), CREAM, .26 * sz, 0, 0).add(rock(.1 * sz, 3, .15), OR2, .32 * sz, 0, 0);
      for (let i = 0; i < 3; i++) a.add(cone(.024 * sz, .08 * sz, 4), CREAM, (.06 + i * .08) * sz, .08 * sz, 0);
      p.add(rock(.2 * sz, 7, .1), () => K.pick([OR, OR2, OR]), .21 * sz, 0, 0, 0, 0, 0, [1.3, .62, .95 * fat]);
      for (let i = 0; i < 3; i++) p.add(rock(.05 * sz, i + 9, .2), BROWN, (.08 + i * .11) * sz, .1 * sz, sd * (.03 - i * .03) * sz, 0, 0, 0, [1.3, .5, 1]).add(wedge(fl * .45, .04 * sz, .1 * sz * fat, .03 * sz, .05 * sz), OR, .42 * sz + fl * .2, .04 * sz, sd * .08 * sz, 0, sd * .12, 0);
      for (let i = 0; i < 5; i++) p.add(cone(.024 * sz, .07 * sz, 4), i % 2 ? CREAM : BROWN, (.04 + i * .08) * sz, .02 * sz, sd * .18 * fat * sz, sd * PI / 2, 0, 0);
      for (let i = 0; i < 5; i++) p.add(orb(.02 * sz, 5, 3), CREAM, lerp(.03, .36, rnd()) * sz, .1 * sz, (rnd() - .5) * .22 * sz, 0, 0, 0, [1, .4, 1]);
      p.add(wedge(fl, .11 * sz, .12 * sz * fat, .04 * sz, .04 * sz), CREAM, .4 * sz + fl / 2, -.01 * sz, sd * (.085 * sz - fl * .06), 0, sd * .12, 0).add(cone(.036 * sz, .13 * sz, 4), TIP, .4 * sz + fl * 1.02, -.01 * sz, sd * (.085 * sz - fl * .15), 0, sd * .5, -PI / 2);
      for (let i = 0; i < 5; i++) p.add(cone(.022 * sz * fat, .055 * sz, 4), CREAM, .45 * sz + i * fl * .17, 0, sd * (.03 * sz - i * fl * .018), -sd * PI / 2, 0, 0);
      f.add(wedge(fl * 1.05, .1 * sz, .11 * sz * fat, .03 * sz, .03 * sz), CREAM, fl * .52, 0, sd * fl * .05, 0, -sd * .1, 0).add(rock(.075 * sz, 5, .15), OR2, 0, 0, 0).add(cone(.034 * sz, .13 * sz, 4), TIP, fl * 1.06, 0, sd * fl * .13, 0, -sd * .5, -PI / 2).add(wedge(fl * .5, .03 * sz, .07 * sz, .02 * sz, .03 * sz), OR, fl * .3, .05 * sz, sd * fl * .03, 0, -sd * .1, 0);
      for (let i = 0; i < 5; i++) f.add(cone(.022 * sz * fat, .055 * sz, 4), CREAM, .07 * sz + i * fl * .18, 0, sd * (.055 * sz + i * fl * .018), sd * PI / 2, 0, 0);
      return { sh, el, fin, sd };
    };
    const big = claw(1, 1.6, 1.25, .82), small = claw(-1, 1.02, .8, 1.25);
    // Eight legs, banded.
    const legs = [];
    for (const sd of [1, -1]) for (let k = 0; k < 4; k++) {
      const hip = pivot(shell, .3 - k * .2, -.05, sd * (.62 - Math.abs(k - 1.5) * .04)), knee = pivot(hip, .46, 0, 0), a = on(R.bone(hip)), b = on(R.bone(knee));
      a.add(wedge(.48, .17, .14, .12, .1), () => K.pick([OR, OR2]), .23, 0, 0).add(box(.06, .15, .13), CREAM, .1, 0, 0).add(box(.05, .12, .11), CREAM, .32, 0, 0).add(rock(.065, k, .15), BROWN, .46, 0, 0);
      for (let i = 0; i < 3; i++) a.add(cone(.018, .06, 4), CREAM, .1 + i * .12, .08, 0);
      b.add(wedge(.46, .12, .1, .045, .04), OR, .23, 0, 0).add(box(.05, .09, .08), CREAM, .16, 0, 0).add(box(.04, .06, .055), CREAM, .32, 0, 0).add(cone(.026, .14, 4), TIP, .51, 0, 0, 0, 0, -PI / 2);
      legs.push({ hip, knee, sd, k, fan: .75 - k * .42, ph: (k % 2 ? PI : 0) + (sd > 0 ? 0 : PI) });
    }
    sb.mesh(shell, skin); fb.mesh(shell); R.build([K.flat, glowMat, crackMat, haloMat, eyeMat]);
    const bubbles = K.vent(shell, [[-.34, .2, -.42], [.4, .3, .4], [-.34, .2, -.42], [.42, .28, -.1], [-.3, .2, -.5], [.2, .3, .6], [-.4, .2, -.36]], bubMat, { n: 12, size: .04, rise: .8, spread: .2, speed: .5 });
    let walk = 0, rage = 0;
    return (dt, s) => {
      const up = rise(s), a = hitter(dt, s.attack), t = s.time, ph = s.phase | 0, w = a.wind * up, h = a.hit * up, on = Math.max(w, h), mad = ph >= 3 ? 1 : ph === 2 ? .5 : 0, face = -clamp(a.yaw, -1.1, 1.1);
      rage += ((ph >= 3 ? 1 : 0) - rage) * Math.min(1, dt * 2);
      const dir = a.dz >= 0 ? 1 : -1; let slide = 0, crouch = -.1 * rage, roll = .02 * Math.sin(t * .7), pitch = .02 * Math.sin(t * .9) + .1 * rage, speed = .6 + (s.pace || 0) * 5 + mad * 1.5, stride = .05 + (s.pace || 0) * .2;
      let by = -.95 - .3 * rage, bz = .12 + .3 * rage, be = 1.55 - .5 * rage, bf = .4 + .14 * Math.sin(t * .8) + .3 * rage * (.5 + .5 * Math.sin(t * 5)), sy = -.75 - .3 * rage, sz = .1 + .34 * rage, se = 1.45 - .5 * rage, sf = .36 + .2 * Math.sin(t * 1.3 + 2) + .3 * rage * (.5 + .5 * Math.sin(t * 6 + 1));
      let lunge = 0, twist = 0;
      // The whole crab goes with the claw: up on its legs and back as it gathers, down and forward as it lands.
      if (a.kind === 'slam') { by = lerp(by, -a.yaw, on); bz += 1.3 * w - .5 * h; be += (.25 - be) * on; bf += .8 * w - bf * h; pitch += .34 * w - .3 * h; crouch += -.16 * w + .1 * h; lunge = -.16 * w + .26 * h; sz += .8 * w - .2 * h; sf += .5 * w; }
      else if (a.kind === 'sweep') { by = lerp(lerp(by, -2.1, w), .75, h); bz += .12 * on; be += (.12 - be) * on; bf += .6 * w; roll -= .2 * w - .22 * h; twist = -.5 * w + .55 * h; crouch += .08 * w - .1 * h; lunge = -.08 * w + .14 * h; }
      else if (a.kind === 'charge') { by += .45 * on; be += .4 * on; sy -= .45 * on; se += .4 * on; crouch += .1 * w - .03 * h; slide = dir * (-.12 * w + .34 * h); roll += dir * (.14 * w - .18 * h); speed = 3 + 14 * on; stride = .1 + .3 * on; }
      else if (a.kind) { bz += .9 * w - .3 * h; sz += .9 * w - .3 * h; bf += .6 * w; sf += .5 * w; pitch += .3 * w - .26 * h; crouch += -.14 * w + .1 * h; lunge = -.12 * w + .2 * h; }
      shell.position.set(Math.cos(a.yaw) * lunge, -crouch, slide + Math.sin(a.yaw) * lunge); shell.rotation.set(roll, lerp(0, face * .25, on) + twist, pitch);
      const tuck = 1 - up;
      big.sh.rotation.set(0, by, lerp(bz, -.75, tuck)); big.el.rotation.y = lerp(be, 2.2, tuck); big.fin.rotation.y = Math.max(0, bf);
      small.sh.rotation.set(0, -sy, lerp(sz, -.75, tuck)); small.el.rotation.y = -lerp(se, 2.2, tuck); small.fin.rotation.y = -Math.max(0, sf);
      walk += dt * speed;
      for (const l of legs) { const q = walk + l.ph + l.k * .9, sw = Math.sin(q) * stride, liftUp = Math.max(0, Math.cos(q)) * stride * 1.2; l.hip.rotation.set(0, -l.sd * (PI / 2 - l.fan) + sw * l.sd, lerp(.62 - l.k * .03 + liftUp + crouch * 2, -.5, tuck)); l.knee.rotation.z = lerp(-1.55 - liftUp * .5 + crouch * 2, -2.5, tuck); }
      stalks.forEach((p, i) => { p.rotation.set((i ? 1 : -1) * (-.25 + .12 * Math.sin(t * .9 + i * 2)), lerp(.3 * Math.sin(t * .5 + i), face * .6, on), -.2 + .12 * Math.sin(t * 1.1 + i) - tuck * 1.2); });
      drop.update(dt, ph); c2.visible = ph >= 2; c3.visible = ph >= 3; R.update();
      const beat = .5 + .5 * Math.sin(t * (2.3 + mad * 8)), gl = up * (.5 + .4 * beat + .5 * on) + .08;
      K.tint(glowMat, .48 * gl, .94 * gl, .85 * gl); K.tint(eyeMat, lerp(.48, 1, mad) * (.7 + .3 * beat), lerp(.94, .25, mad) * (.7 + .3 * beat), lerp(.85, .1, mad)); K.tint(haloMat, lerp(.4, .9, mad) * gl, lerp(.8, .3, mad) * gl, lerp(.7, .1, mad) * gl);
      K.tint(crackMat, .6 + .4 * beat, .95, 1); bubbles(t, up * (ph >= 3 ? 1 : ph === 2 ? .4 : 0)); fx(dt, s, a, up);
    };
  };

  // ---- The Hearthback: an old turtle with scallop plates and moss in the seams, carrying a lit homestead: hall, lookout,
  //      annex over a rope bridge, a blossom tree, fields, a jetty, lantern lines; a bell at its throat ----
  builders.hearthback = (K, group) => {
    const { T, bag, pivot, rock, stone, wedge, box, cyl, cone, orb, rnd } = K;
    const SAL = ['#e8835a', '#f09a6c', '#d96a48', '#f4b48c'], MOSS = ['#3f6b3a', '#5a8a3c', '#2f5532'], SKIN = '#e9dcc0', UNDER = '#cbbd9c', PLATE = ['#3c5a78', '#2f4a66', '#4a6c88'], WOOD = '#7a4f36', DWOOD = '#4a2e20', ROOF = '#2c5360', RED = '#c23a2e', STONE = '#8d8f86', ROPE = '#cbb98f';
    const root = pivot(group), rise = common(K, root, -.3, .05), hitter = striker(), body = pivot(root), fx = effects(K, group, { color: '#ffc46a', r: 1.45, whirl: '#e6fbff' });
    const winMat = K.glow('#ffc46a'), crackMat = K.glow('#ff8a4a'), fireMat = K.glow('#ffb04a'), haloMat = K.shine('#ffc46a', .7);
    const H = .44, RX = .82, RZ = .68, yAt = (x, z) => { const f = Math.min(1, Math.hypot(x / RX, z / RZ)); return H * (1 - f ** 2.2); };
    const scutes = [];
    for (let i = 0; i < 5; i++) scutes.push([.56 - i * .28, 0, .15]);
    for (const sd of [1, -1]) for (let i = 0; i < 4; i++) scutes.push([.42 - i * .28, sd * .33, .14]);
    for (let i = 0; i < 20; i++) { const a = i / 20 * TAU; scutes.push([Math.cos(a) * RX * .86, Math.sin(a) * RZ * .86, .085]); }
    const skin = K.skin(K.paint(256, 256, (x, W) => {
      x.fillStyle = MOSS[0]; x.fillRect(0, 0, W, W); K.strokes(x, W, W, 380, [MOSS[1], MOSS[2], '#6f9a44'], 12, 6);
      for (const sc of scutes) { const px = W / 2 + sc[0] / RX * W / 2, py = W / 2 + sc[1] / RZ * W / 2, r = sc[2] / RX * W / 2 * 1.05; x.fillStyle = '#9a4a34'; x.beginPath(); x.arc(px, py, r, 0, TAU); x.fill(); for (let k = 0; k < 16; k++) { const a = k / 16 * TAU; x.strokeStyle = SAL[k % 4]; x.lineWidth = r * .3; x.lineCap = 'round'; x.beginPath(); x.moveTo(px + Math.cos(a) * r * .2, py + Math.sin(a) * r * .2); x.lineTo(px + Math.cos(a) * r * .8, py + Math.sin(a) * r * .8); x.stroke(); } }
    }));
    const sb = bag(true), pb = bag(), R = K.rig(body), drop = K.shed(), on = b => { const o = { add: (...g) => { R.add(b, ...g); return o; } }; return o; }, fixed = on(R.bone(pivot(body)));
    sb.add(K.dome(RX, RZ, H, 6, 20, f => 1 - f ** 2.2, .45), '#ffffff', 0, 0, 0, 0, 0, 0, 1, .1);
    scutes.forEach((sc, i) => { const y = yAt(sc[0], sc[1]), f = Math.hypot(sc[0] / RX, sc[1] / RZ), a = Math.atan2(sc[1], sc[0]); if (i > 0 && i < 4) return; pb.add(cone(sc[2], sc[2] * .42, 9), () => K.pick(SAL), sc[0], y + sc[2] * .1, sc[1], 0, -a, -f, 1, .14); });
    for (let i = 0; i < 40; i++) { const a = rnd() * TAU, f = .5 + rnd() * .45, x = Math.cos(a) * RX * f, z = Math.sin(a) * RZ * f, r = .03 + rnd() * .045; pb.add(rock(r, i, .3), K.pick(MOSS), x, yAt(x, z) + r * .3, z, 0, 0, 0, [1, .6, 1]); }
    for (let i = 0; i < 12; i++) { const a = rnd() * TAU, x = Math.cos(a) * RX * .9, z = Math.sin(a) * RZ * .9, l = .08 + rnd() * .14; pb.add(box(.03, l, .014), K.pick(MOSS), x, yAt(x, z) - l * .4, z, 0, -a, .2); }
    pb.add(cyl(.62, .5, .16, 12), SKIN, 0, -.12, 0, 0, 0, 0, [1.15, 1, 1]).add(cone(.08, .3, 5), SKIN, -.9, -.08, 0, 0, 0, 1.4, [1, 1, .6]);
    // The homestead. Sized to the people who would live in it: a door is a sixth of the player's boat.
    const hx = -.08, hy = yAt(hx, 0) - .05;
    const roof = (b, x, y, z, r, h, tilt = 0) => { b.add(cone(r, h, 4), ROOF, x, y + h / 2, z, 0, PI / 4, tilt, [1.25, 1, 1]).add(box(r * 1.5, .022, .036), RED, x, y + h * .93, z, 0, 0, tilt).add(cyl(r * .96, r * .96, .02, 4), '#e2d3a8', x, y + .002, z, 0, PI / 4, tilt, [1.3, 1, 1.04]); for (let k = 0; k < 4; k++) { const a = k * PI / 2 + PI / 4; b.add(cone(.022, .09, 4), RED, x + Math.cos(a) * r * 1.38, y + .035, z + Math.sin(a) * r * 1.1, Math.sin(a) * .9, 0, -Math.cos(a) * .9); } };
    const lamp = (b, x, y, z, k = .55) => { R.layer(0); b.add(cone(.03, .024, 4), RED, x, y + .034, z); R.layer(1); b.add(box(.055, .065, .055), '#ffffff', x, y, z); R.layer(4); K.halo(b, x, y, z, .055, k + .3); R.layer(0); };
    const line = (b, p0, p1, sag, n) => { const pts = K.arc(p0, p1, sag, n + 1); R.layer(0); b.add(K.tube(pts, .004, 3), ROPE); for (let i = 1; i <= n; i++) lamp(b, pts[i][0], pts[i][1] - .035, pts[i][2], .45); };
    pb.add(stone(.66, .12, .56, 1), K.grown(STONE, MOSS, .9, .3), hx, hy + .04, 0).add(stone(.44, .25, .36, 2, .04), WOOD, hx, hy + .21, 0).add(box(.45, .03, .37), DWOOD, hx, hy + .1, 0).add(box(.45, .024, .37), DWOOD, hx, hy + .325, 0);
    for (const sx of [1, -1]) for (const sz of [1, -1]) pb.add(box(.03, .24, .03), DWOOD, hx + sx * .215, hy + .21, sz * .175);
    pb.add(box(.014, .13, .08), DWOOD, hx + .225, hy + .16, 0); roof(pb, hx, hy + .33, 0, .37, .17);
    for (let i = 0; i < 6; i++) pb.add(box(.06, .02, .14), STONE, hx + .36 + i * .05, hy + .08 - i * .028, 0);
    pb.add(cyl(.036, .046, .36, 6), '#6d6a64', hx - .15, hy + .44, .14, 0, 0, .08).add(cyl(.05, .04, .03, 6), '#3a3836', hx - .165, hy + .625, .14, 0, 0, .08);
    R.layer(1); for (const sd of [1, -1]) { fixed.add(box(.014, .09, .07), '#ffffff', hx + .224, hy + .23, sd * .1); for (let k = 0; k < 3; k++) fixed.add(box(.08, .085, .014), '#ffffff', hx - .13 + k * .13, hy + .22, sd * .183); } fixed.add(box(.014, .09, .1), '#ffffff', hx - .224, hy + .22, 0).add(box(.014, .03, .06), '#ffffff', hx + .23, hy + .245, 0);
    for (let k = 0; k < 4; k++) { const a = k * PI / 2 + PI / 4; lamp(fixed, hx + Math.cos(a) * .5, hy + .3, Math.sin(a) * .4); }
    R.layer(1); for (const sd of [1, -1]) fixed.add(box(.12, .014, .07), '#ffffff', hx, hy + .43, sd * .14, sd * .58, 0, 0).add(box(.07, .014, .12), '#ffffff', hx + sd * .18, hy + .43, 0, 0, 0, -sd * .47); R.layer(0);
    // Fields in rows, a scarecrow, a jetty with a rowing boat, a post with a lamp by the neck.
    for (let r = 0; r < 3; r++) for (let k = 0; k < 6; k++) { const x = hx - .2 + k * .085, z = .37 + r * .075; pb.add(box(.07, .03, .05), (r + k) % 3 ? '#7fae3c' : '#d8b84a', x, yAt(x, z) + .012, z, 0, 0, 0, 1, .12); }
    pb.add(cyl(.006, .006, .12, 4), DWOOD, hx + .34, yAt(hx + .34, .42) + .06, .42).add(box(.012, .012, .1), DWOOD, hx + .34, yAt(hx + .34, .42) + .09, .42).add(box(.04, .04, .04), '#d8b84a', hx + .34, yAt(hx + .34, .42) + .13, .42);
    const jx = -.2, jz = -.74; pb.add(box(.26, .02, .16), '#8a6a4a', jx, .03, jz).add(box(.26, .012, .02), DWOOD, jx, .09, jz - .08); for (const sx of [1, -1]) for (const sz of [1, -1]) pb.add(cyl(.012, .012, .2, 4), DWOOD, jx + sx * .11, -.05, jz + sz * .07);
    for (let i = 0; i < 5; i++) pb.add(box(.05, .014, .1), '#8a6a4a', jx + .02, .05 + i * .035, jz + .1 + i * .035);
    pb.add(wedge(.3, .06, .11, .05, .03), WOOD, jx - .02, -.03, jz - .2, 0, .2, 0).add(box(.22, .012, .1), '#5a3826', jx - .04, .0, jz - .2, 0, .2, 0).add(K.tube([[jx + .1, .03, jz - .08], [jx + .12, -.02, jz - .18]], .005, 3), ROPE);
    const post = [.66, yAt(.66, 0) - .01, 0]; pb.add(cyl(.012, .016, .34, 5), DWOOD, post[0], post[1] + .17, 0).add(box(.012, .012, .12), DWOOD, post[0], post[1] + .33, 0); lamp(fixed, post[0], post[1] + .28, .05, .6); lamp(fixed, post[0], post[1] + .28, -.05, .6);
    // The upper storey and its lookout, with the long lantern line: the first things to go.
    const upper = on(R.bone(drop.add(pivot(body, hx, hy + .47, 0), 2, -.5, .6, .5, 2.2)));
    R.layer(0); upper.add(stone(.27, .17, .23, 3, .05), WOOD, 0, .08, 0).add(box(.275, .024, .235), DWOOD, 0, .0, 0); roof(upper, 0, .16, 0, .25, .12); upper.add(box(.1, .1, .1), DWOOD, 0, .33, 0).add(cone(.11, .1, 4), ROOF, 0, .43, 0, 0, PI / 4, 0).add(cyl(.006, .006, .12, 4), '#d9a53a', 0, .53, 0);
    R.layer(1); upper.add(box(.014, .07, .1), '#ffffff', .137, .09, 0).add(box(.104, .06, .104), '#ffffff', 0, .33, 0); for (const sd of [1, -1]) upper.add(box(.1, .07, .014), '#ffffff', 0, .09, sd * .117);
    line(upper, [0, .5, 0], [post[0] - hx, post[1] + .34 - hy - .47, 0], .1, 6);
    // The annex over its rope bridge: lost at the end.
    const ax = -.58, az = -.14, ay = yAt(ax, az) - .03, annex = on(R.bone(drop.add(pivot(body, ax, ay, az), 3, -.6, .6, -.4, 2.5)));
    R.layer(0); annex.add(stone(.24, .16, .2, 5), WOOD, 0, .1, 0, 0, .3, 0); roof(annex, 0, .18, 0, .2, .1); R.layer(1); annex.add(box(.06, .06, .014), '#ffffff', .02, .11, .1, 0, .3, 0).add(box(.014, .06, .06), '#ffffff', .115, .11, -.03, 0, .3, 0);
    const br = K.arc([hx - .3, hy + .1, -.06], [ax + .12, ay + .1, az + .02], .05, 7); pb.add(K.tube(br, .006, 4), ROPE, 0, .05, .03).add(K.tube(br, .006, 4), ROPE, 0, .05, -.03); for (const p of br) pb.add(box(.036, .01, .07), '#8a6a4a', p[0], p[1], p[2]);
    // The blossom tree with its own lanterns. It sways.
    const tx = .3, tz = -.3, tree = pivot(body, tx, yAt(tx, tz) - .02, tz), tb = on(R.bone(tree)), canopy = on(R.bone(drop.add(pivot(tree, 0, .46, 0), 3, .4, .7, -.5, 2)));
    R.layer(0); tb.add(K.tube([[0, 0, 0], [.04, .16, -.02], [-.02, .32, .02], [.04, .48, 0]], t => .04 - t * .02, 5), DWOOD).add(K.tube([[0, .26, .01], [.13, .36, .08], [.2, .34, .13]], .014, 4), DWOOD).add(K.tube([[0, .3, 0], [-.12, .4, -.08], [-.19, .38, -.13]], .014, 4), DWOOD);
    for (const c of [[.04, .1, 0, .17], [.2, -.08, .13, .11], [-.18, -.04, -.13, .12], [-.06, .06, .14, .1], [.12, .12, -.1, .1]]) canopy.add(rock(c[3], c[0] * 9, .25), K.pick(['#e7a0b4', '#f0b8c8', '#d98aa0', '#3f7a48']), c[0], c[1], c[2], 0, 0, 0, [1, .7, 1]);
    for (const l of [[.2, .25, .13], [-.19, .28, -.13], [.1, .22, -.1]]) { tb.add(box(.005, .09, .005), '#2a2420', l[0], l[1] + .055, l[2]); lamp(tb, l[0], l[1], l[2]); }
    line(fixed, [hx + .1, hy + .5, -.1], [tx, yAt(tx, tz) + .4, tz], .06, 4);
    // Fire, when it comes: first on the annex and in the seams of the shell, then on the hall roof.
    const zig = (o, pts) => { for (let i = 0; i < pts.length - 1; i++) { const p = pts[i], q = pts[i + 1], l = Math.hypot(q[0] - p[0], q[1] - p[1]), mx = (p[0] + q[0]) / 2, mz = (p[1] + q[1]) / 2; o.add(box(l + .03, .05, .05), '#ffffff', mx, yAt(mx, mz) + .03, mz, 0, -Math.atan2(q[1] - p[1], q[0] - p[0]), 0); } };
    const c2 = pivot(body), c3 = pivot(body), o2 = on(R.bone(c2)), o3 = on(R.bone(c3)), f2 = pivot(body, ax + .02, ay + .2, az), f3 = pivot(body, hx, hy + .4, 0), of2 = on(R.bone(f2)), of3 = on(R.bone(f3));
    R.layer(2); zig(o2, [[.72, .1], [.54, .18], [.46, .34], [.3, .38]]); zig(o2, [[.5, -.42], [.42, -.3], [.46, -.16]]); zig(o2, [[-.5, .3], [-.38, .36], [-.3, .5]]);
    zig(o3, [[-.3, -.6], [-.36, -.44], [-.26, -.34]]); zig(o3, [[.2, .58], [.28, .46], [.4, .44]]); zig(o3, [[-.74, .0], [-.62, .08], [-.6, .22]]); o3.add(rock(.12, 4, .3), '#ffffff', .56, yAt(.56, 0) - .02, 0, 0, 0, 0, [1, .4, 1]);
    R.layer(3); for (let i = 0; i < 4; i++) of2.add(cone(.05 - i * .006, .2 - i * .03, 5), i % 2 ? '#ffffff' : '#ffd08a', (i - 1.5) * .05, .08, (i % 2) * .05 - .02);
    for (let i = 0; i < 7; i++) { const a = i * .9; of3.add(cone(.08 - (i % 3) * .016, .36 - (i % 3) * .08, 5), i % 2 ? '#ffffff' : '#ffd08a', Math.cos(a) * .13 * (i ? 1 : 0), .12, Math.sin(a) * .11 * (i ? 1 : 0)); }
    R.layer(4); K.halo(of3, 0, .2, 0, .16, .8);
    // Head: pale skin under dark plates, a hooked beak, heavy lids. A bell hangs at the throat.
    const neck = pivot(body, .7, -.04, 0), nb = on(R.bone(neck)), head = pivot(neck, .34, .04, 0), eb = on(R.bone(head)), bell = pivot(neck, .2, -.1, 0), bl = on(R.bone(bell));
    const plates = (b, n, x0, x1, y, zr, sz) => { for (let i = 0; i < n; i++) b.add(cyl(sz * (.7 + rnd() * .5), sz, .014, 6), K.pick(PLATE), lerp(x0, x1, rnd()), y + rnd() * .01, (rnd() - .5) * zr, 0, rnd() * 3, 0); };
    R.layer(0); nb.add(wedge(.42, .2, .26, .17, .2), SKIN, .18, 0, 0); for (let i = 0; i < 4; i++) nb.add(K.ring(.105 - i * .006, .016, 8), UNDER, .06 + i * .08, 0, 0, 0, PI / 2, 0, [1, 1, 1.3]); nb.add(K.ring(.11, .02, 8), RED, .2, 0, 0, 0, PI / 2, 0, [1, 1, 1.3]);
    bl.add(cyl(.004, .004, .07, 3), ROPE, 0, -.035, 0).add(cyl(.03, .065, .09, 7), '#b8892a', 0, -.11, 0).add(orb(.022, 5, 3), '#6d5320', 0, -.165, 0);
    eb.add(rock(.19, 3, .1), SKIN, .12, .03, 0, 0, 0, 0, [1.35, .84, 1.05]).add(wedge(.2, .15, .2, .05, .05, -.05), '#d9b36a', .37, .0, 0).add(wedge(.16, .05, .16, .03, .05, -.02), '#b88f4a', .33, -.085, 0);
    plates(eb, 16, -.02, .3, .175, .22, .045); for (const sd of [1, -1]) { eb.add(orb(.055, 7, 5), '#17191f', .22, .08, sd * .165).add(wedge(.17, .04, .07, .05, .07), PLATE[1], .22, .125, sd * .175, sd * -.3, sd * -.25, -.45).add(wedge(.1, .02, .04, .02, .04), UNDER, .22, .03, sd * .18, 0, 0, .2).add(rock(.04, 5, .3), MOSS[1], .1, .16, sd * .13); R.layer(1); eb.add(orb(.016, 4, 3), '#ffffff', .25, .1, sd * .205); R.layer(0); }
    // Flippers with thickness: a thick arm, a blade, big scutes along the leading edge and smaller ones behind, three claws.
    const flip = (x, z, len, front) => {
      const sd = z > 0 ? 1 : -1, p = pivot(body, x, -.1, z), b = on(R.bone(p)), lead = -sd, two = (n, m) => n.y > -.2 ? SKIN : UNDER;
      b.add(wedge(len * .5, .17, len * .3, .14, len * .4), two, len * .24, 0, 0).add(wedge(len * .58, .13, len * .42, .04, len * .14), two, len * .74, -.01, -lead * len * .05, 0, lead * .12, 0).add(rock(.1, 3, .15), SKIN, 0, 0, 0, 0, 0, 0, [1.2, .8, 1.2]);
      for (let i = 0; i < 7; i++) { const u = i / 6, r = .075 * (1 - u * .5); b.add(cyl(r * .8, r, .035, 6), PLATE[i % 3], len * (.08 + u * .84), .075 - u * .05, lead * len * (.16 + .04 * Math.sin(u * PI)) * (1 - u * .55), 0, rnd() * 3, 0); }
      for (let i = 0; i < 12; i++) { const u = rnd(), r = (.03 + rnd() * .025) * (1 - u * .4); b.add(cyl(r * .8, r, .02, 6), K.pick(PLATE), u * len * .86 + .05, .078 - u * .055, -lead * (rnd() * .3 - .06) * len * (1 - u * .6), 0, rnd() * 3, 0); }
      for (let i = 0; i < 3; i++) b.add(cone(.028, .13, 4), '#f3ead8', len * (.78 + i * .09), -.01, lead * len * (.12 - i * .045), 0, -lead * .8, -PI / 2);
      return { p, sd, front, base: -sd * (front ? 1.05 : 2.2) };
    };
    const flippers = [flip(.48, .52, .82, true), flip(.48, -.52, .82, true), flip(-.6, .4, .5, false), flip(-.6, -.4, .5, false)];
    sb.mesh(body, skin); pb.mesh(body); R.build([K.flat, winMat, crackMat, fireMat, haloMat]);
    const pg = bag(); pg.add(rock(.05, 1, .3), '#b9b4aa'); const smoke = K.motes(group, 8, pg.mesh(null).geometry, K.flat), tmp = new T.Vector3();
    const sparks = K.vent(body, [[ax, ay + .3, az], [hx, hy + .7, 0], [.56, yAt(.56, 0), 0], [hx + .1, hy + .7, .1], [ax, ay + .3, az], [-.3, .3, -.5], [hx - .1, hy + .7, -.1]], fireMat, { n: 14, size: .035, rise: .9, spread: .2, speed: .5 });
    let spin = 0, list = 0;
    return (dt, s) => {
      const up = rise(s), a = hitter(dt, s.attack), t = s.time, ph = s.phase | 0, w = a.wind * up, h = a.hit * up, on = Math.max(w, h), mad = ph >= 3 ? 1 : ph === 2 ? .5 : 0, face = -clamp(a.yaw, -1, 1), side = a.dz >= 0 ? 0 : 1;
      list += ((ph >= 3 ? 1 : 0) - list) * Math.min(1, dt * 1.5);
      let dip = -.04 * list, tilt = .015 * Math.sin(t * .6) - .07 * list, roll = .02 * Math.sin(t * .45) + .09 * list, slam = 0;
      if (a.kind === 'whirl') { spin += dt * (1.2 * w + 13 * h); roll += .12 * w; } else spin = wrap(spin) * Math.max(0, 1 - dt * 2.5);
      let lunge = 0;
      // It heaves its whole weight: up and back on the wind-up, down and forward on the blow.
      if (a.kind === 'ring') { dip += -.3 * w + .2 * h; tilt += .14 * w - .1 * h; }
      else if (a.kind === 'slam') { slam = 1; roll += (side ? 1 : -1) * (.16 * w - .2 * h); tilt += .26 * w - .2 * h; dip += .16 * w - .12 * h; lunge = -.14 * w + .24 * h; }
      else if (a.kind && a.kind !== 'whirl') { slam = .7; dip += .14 * w - .12 * h; tilt += .24 * w - .2 * h; lunge = -.12 * w + .2 * h; }
      body.position.set(Math.cos(a.yaw) * lunge, dip, Math.sin(a.yaw) * lunge); body.rotation.set(roll, spin, tilt);
      flippers.forEach((f, i) => {
        const st = Math.sin(t * (.8 + mad * .8) + (i % 2) * PI + (f.front ? 0 : 1.2)) * (.1 + (s.pace || 0) * .35 + .08 * mad); let lift = -.12 + st * .4, yaw = f.base + st + f.sd * .25 * list * (f.front ? 1 : -1);
        if (slam && f.front) { const mine = i === side ? 1 : .6; lift = lerp(lift, 1.0 * mine * slam, w) + (-.25 - lift) * h; yaw = lerp(yaw, -f.sd * 1.1 + face * .4, on * mine); }
        if (a.kind === 'whirl') { lift = lerp(lift, .12, on); yaw = lerp(yaw, f.base * .8, on); }
        f.p.rotation.set(0, lerp(-f.sd * 2.6, yaw, up), lerp(-.4, lift, up));
      });
      neck.position.x = lerp(.34, .7, up); neck.rotation.set(0, lerp(.25 * Math.sin(t * .3), face * .7, on), lerp(-.5, .16 + .05 * Math.sin(t * .7) - .2 * list, up) + .2 * w - .15 * h); head.rotation.z = -.18 - .12 * w + .03 * Math.sin(t * .5) - .1 * list;
      bell.rotation.z = -neck.rotation.z - tilt + .3 * Math.sin(t * 1.3) * (1 + mad); bell.rotation.x = .2 * Math.sin(t * 1.7);
      tree.rotation.z = .05 * Math.sin(t * 1.1); tree.rotation.x = .04 * Math.sin(t * .9);
      const lit = smooth(up * 1.7 - .6), flick = .82 + .1 * Math.sin(t * 7.3) + .08 * Math.sin(t * 12.1) * (1 + mad * 2), blaze = .8 + .2 * Math.sin(t * 13) + .15 * Math.sin(t * 21.3);
      drop.update(dt, ph); c2.visible = f2.visible = ph >= 2 && ph < 3; c3.visible = f3.visible = ph >= 3; c2.visible = ph >= 2;
      f2.scale.set(1, blaze, 1); f3.scale.set(1 + .1 * Math.sin(t * 9), blaze * 1.1, 1); f2.rotation.y = f3.rotation.y = t * 1.7;
      R.update();
      K.tint(winMat, (.06 + lit * (.94 + .3 * on)) * flick, (.05 + lit * lerp(.72, .34, mad)) * flick, .05 + lit * lerp(.36, .1, mad) * flick); K.tint(haloMat, .8 * lit * flick, .56 * lit * flick * lerp(1, .5, mad), .2 * lit); K.tint(crackMat, 1, .4 + .2 * Math.sin(t * (4 + mad * 6)), .12); K.tint(fireMat, 1, .62 + .14 * Math.sin(t * 17), .2);
      sparks(t, up * (ph >= 3 ? 1 : ph === 2 ? .4 : 0));
      // Smoke from the chimney, thicker as things go wrong.
      tmp.set(hx - .17, hy + .64, .14); body.localToWorld(tmp); group.worldToLocal(tmp);
      for (let i = 0; i < 8; i++) { const life = (t * .22 + i / 8) % 1; smoke.set(i, tmp.x + Math.sin(life * 5 + i) * .05 - life * .12, tmp.y + life * .5, tmp.z + Math.cos(life * 4 + i) * .04, lit * Math.sin(life * PI) * (.8 + life + mad * 1.4)); }
      smoke.done(); fx(dt, s, a, up);
    };
  };

  // ---- The Spiral King: a nautilus. A striped coil crusted with crystal, a leather hood, a slit eye, a jet ----
  builders.spiralking = (K, group) => {
    const { T, bag, pivot, rock, box, cyl, cone, orb, rnd } = K;
    const CREAM = '#f4ead6', RUST = '#b3432a', RUST2 = '#8f2f22', HOOD = '#c8763a', FLESH = '#f0c9a0';
    const root = pivot(group), rise = common(K, root, -.74, 0), hitter = striker(), body = pivot(root), lean = pivot(body), fx = effects(K, group, { color: '#8fe8ff', r: 1.4, beam: '#bff4ff', rage: '#ff5a2a' }); lean.rotation.x = -.92;
    const eyeMat = K.glow('#ffe9a8'), crysMat = K.glow('#8fe8ff'), crackMat = K.glow('#ff9a5a'), spitMat = K.glow('#d8a8ff');
    const A = .05, B = .175, THMAX = 14.45, END = -.9, TH0 = END - THMAX, shell = pivot(lean, -.16, .36, 0), sb = bag(), cb = bag(), gb = bag(), kb = bag(), drop = K.shed(), crown = drop.add(pivot(shell), 2, -.5, .9, .5, 2), plate = drop.add(pivot(shell, -.12, .1, .2), 3, -.3, .6, 1.0, 2.4), cb2 = bag(), gb2 = bag(), pb = bag(), hb3 = bag();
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
    for (let k = 0; k < 20; k++) { const p = keel(2.2 + rnd() * 2.9), z = (rnd() - .5) * p[3] * .7, l = (.2 + rnd() * .3) * (k % 4 ? 1 : 1.7), lean = p[2] - PI / 2 + (rnd() - .5) * .6, far = k % 2 === 0; (far ? cb2 : cb).add(cone(.06 + rnd() * .03, l, 5), K.pick(['#5fb8d8', '#7a8ad8', '#4a9ac2']), p[0], p[1], z, (rnd() - .5) * .5, 0, lean); (far ? gb2 : gb).add(cone(.034, l * .6, 5), '#ffffff', p[0] + Math.cos(lean + PI / 2) * l * .42, p[1] + Math.sin(lean + PI / 2) * l * .42, z, 0, 0, lean); }
    for (let c = 0; c < 10; c++) { const p = keel(1.2 + rnd() * 4.6); for (let k = 0; k < 5; k++) { const r = .02 + rnd() * .025; cb.add(cyl(r * .5, r, r * 1.6, 6), k % 2 ? '#cfc9b0' : '#a9a48e', p[0] * (.9 + rnd() * .08), p[1] * (.9 + rnd() * .08), (rnd() - .5) * p[3] * .9, 0, 0, p[2] - PI / 2); } }
    for (let k = 0; k < 9; k++) { const d = .6 + k * .55, th = THMAX - d, rc = A * Math.exp(B * th), a = END - d; for (const sd of [1, -1]) kb.add(box(rc * .8, .06, .05), '#ffffff', Math.cos(a) * rc * (1 + .2 * (k % 2)), Math.sin(a) * rc * (1 + .2 * (k % 2)), sd * rc * .47, 0, 0, a + PI / 2 + (k % 2 ? .6 : -.6)); }
    pb.add(K.dome(.22, .22, .07, 2, 7, f => 1 - f * f), (n, m) => Math.hypot(m.x, m.z) > .13 ? RUST : CREAM, 0, 0, 0, PI / 2, 0, 0).add(cone(.05, .2, 5), '#5fb8d8', .05, .02, .08, PI / 2, 0, 0).add(cone(.04, .15, 5), '#7a8ad8', -.06, -.04, .07, 1.2, 0, .3);
    hb3.add(cyl(.19, .19, .02, 9), '#ffffff', -.12, .1, .2, PI / 2, 0, 0).add(box(.5, .05, .03), '#ffffff', -.12, .1, .21, 0, 0, .5).add(box(.4, .05, .03), '#ffffff', -.1, .12, .21, 0, 0, -.9).add(box(.3, .05, .03), '#ffffff', -.2, .0, .2, 0, 0, 1.9);
    sb.mesh(shell); cb.mesh(shell); gb.mesh(shell, crysMat); cb2.mesh(crown); gb2.mesh(crown, crysMat); pb.mesh(plate); const cracks = kb.mesh(shell, crackMat), hole = hb3.mesh(shell, crackMat);
    const sparks = K.vent(shell, [[-.12, .1, .24], [.1, .3, .2], [-.3, -.1, .2], [.2, -.1, .18]], crackMat, { n: 12, size: .035, rise: .0, spread: .5, speed: .5 });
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
    let spin = 0, fury = 0;
    return (dt, s) => {
      const up = rise(s), a = hitter(dt, s.attack), t = s.time, ph = s.phase | 0, w = a.wind * up, h = a.hit * up, on = Math.max(w, h), mad = ph >= 3 ? 1 : ph === 2 ? .5 : 0, face = -clamp(a.yaw, -1.3, 1.3), k = a.kind;
      fury += ((ph >= 3 ? 1 : 0) - fury) * Math.min(1, dt * 1.5);
      // Dying, it rears up out of the water and shakes; every attack rocks the whole shell back, then throws it forward.
      let rock = .07 * Math.sin(t * .6) + fury * (.3 + .06 * Math.sin(t * 7)), back = 0, splay = 1 + .15 * Math.sin(t * .8) + .9 * fury, yaw = 0, hop = .1 * fury;
      if (k === 'beam') { rock += .5 * w - .45 * h; back = -.25 * w + .3 * h; splay -= .65 * on; yaw = face * .85 * on; hop += .12 * w; }
      else if (k === 'spit') { rock += .5 * w - .3 * h; back = -.2 * w + .22 * h; splay += 1.7 * w - .5 * h; yaw = face * .7 * on; hop += .1 * w; }
      else if (k === 'whirl') { rock += .4 * on; hop += .12 * w - .1 * h; } else if (k) { rock += .45 * w - .4 * h; back = -.22 * w + .3 * h; yaw = face * .6 * on; hop += .14 * w - .08 * h; splay += .8 * w; }
      if (k === 'whirl') spin += dt * (1.5 * w + 12 * h); else spin = wrap(spin) * Math.max(0, 1 - dt * 2.5);
      body.rotation.set(.04 * Math.sin(t * .5), yaw + spin, rock + (1 - up) * .5); body.position.set(Math.cos(a.yaw) * back, hop, Math.sin(a.yaw) * back); drop.update(dt, ph); hole.visible = ph >= 3; sparks(t, up * (ph >= 3 ? 1 : ph === 2 ? .4 : 0));
      siphon.rotation.z = -.2 + .3 * on; siphon.rotation.y = .2 * Math.sin(t * .7) * (1 - on);
      for (const c of cirri) S.fk(c.sp, .2, -.05 + Math.cos(c.an) * .08, Math.sin(c.an) * .11, Math.sin(c.an) * .42 * splay, Math.cos(c.an) * .38 * splay - .14, c.len, (j, tt) => [.07 * Math.sin(t * 1.4 + c.an * 3 + j * .8), -.06 + .05 * Math.sin(t + c.an * 2) + (splay - 1) * .08]);
      S.update();
      const pulse = up * (.55 + .25 * Math.sin(t * 2.2) + .6 * on + .3 * mad);
      K.tint(crysMat, lerp(.45, 1, fury) * pulse + .1, lerp(.9, .45, fury) * pulse + .08, lerp(1, .3, fury) * pulse + .1); K.tint(eyeMat, 1, lerp(.9, .3, mad), lerp(.62, .12, mad)); K.tint(crackMat, 1, .36 + .2 * Math.sin(t * (5 + mad * 8)), .1); K.tint(spitMat, .5 + .5 * on, .3 + .4 * on, .6 + .4 * on);
      cracks.visible = ph >= 2;
      siphon.updateWorldMatrix(true, false); tmp.set(.3, 0, 0); siphon.localToWorld(tmp); group.worldToLocal(tmp); mouth[0] = tmp.x; mouth[1] = tmp.y; mouth[2] = tmp.z;
      const fly = k === 'spit' && a.after >= 0 && a.after < .45; if (fly && a.after < .06) { tmp.set(.25, -.04, 0); head.localToWorld(tmp); group.worldToLocal(tmp); from.copy(tmp); }
      for (let i = 0; i < 3; i++) { const u = fly ? clamp((a.after - i * .04) / .32) : 0; if (u > 0 && u < 1) glob.set(i, lerp(from.x, a.dx, u), lerp(from.y, 0, u) + 4 * u * (1 - u) * .2, lerp(from.z, a.dz, u), 1 - i * .25); else glob.set(i, 0, -9, 0, 0); }
      glob.done(); fx(dt, s, a, up, { mouth, beamW: .13 });
    };
  };

  // ---- The Kept One: a white serpent in koi colours under a wide ribbed hood, held by iron collars and paper seals ----
  builders.keptone = (K, group) => {
    const { T, pivot, rock, wedge, box, cone, orb } = K;
    const WHITE = '#f6f1e6', OR = '#e2542a', OR2 = '#f0843c', BLACK = '#1c1a1c', TAN = '#d9b98a', RED = '#b8281a', BONE = '#e9dfc3', IRON = '#2b2a2c', GOLD = '#d9a53a';
    const root = pivot(group), rise = common(K, root, -1.05, 0), hitter = striker(), fx = effects(K, group, { color: '#ffffff', rune: '#ff6a4a', r: 1.5, beam: '#ffffff' });
    const markMat = K.glow('#ffb03a'), brandMat = K.glow('#ff5a2a'), haloMat = K.shine('#ffb648', .8), emberMat = K.glow('#ffb07a');
    const S = K.spines(), N = 70, sp = S.spine(N), COIL = .6;
    const rad = t => { const r = (.03 + .135 * smooth(t * 4)) * (1 - .22 * smooth((t - .7) / .3)); return [r * .92, r]; };
    const patch = (i, ar) => { const sd = ar < .5 ? 0 : 1, band = Math.floor((i + sd * 2) / 4); return hash(Math.floor(i / 2) * 1.7, sd + 3) > .9 ? BLACK : hash(band * 3.7, 1) > .5 ? (hash(band, 5) > .6 ? OR2 : OR) : WHITE; };
    S.tube(sp, rad, 10, (t, ar, i) => Math.abs(ar - .5) < .22 ? (i % 2 ? TAN : '#c29a66') : patch(i, ar));
    // A red crest down the back, a koi tail.
    for (let i = 3; i < N - 21; i += 2) { const r = rad(i / (N - 1))[0], big = i % 4 === 1 ? 1.3 : 1; S.piece(sp, i, cone(.075 * big, .22 * big, 4), i % 4 === 1 ? RED : '#d83a22', -.02, r + .06 * big, 0, 0, 0, .55, [1, 1, .5]); }
    [RED, WHITE, OR2, WHITE, RED].forEach((c, k) => S.piece(sp, 0, wedge(.6 - Math.abs(k - 2) * .1, .012, .05, .012, .2), c, -.28, 0, 0, (k - 2) * .3, PI + (k - 2) * .26, 0));
    // Lit chevrons up the back of the neck.
    S.layer(1); for (let i = N - 26; i < N - 16; i += 2) for (const sd of [1, -1]) S.piece(sp, i, box(.03, .014, .1), '#ffffff', 0, rad(i / (N - 1))[0] * .96, sd * .05, 0, sd * .6, 0);
    // What kept it: four iron collars with a gold lock, pasted seals, a trailing chain. They burn off in the fight.
    const COLLARS = [9, 17, 25, 33];
    S.layer(2);
    for (const i of COLLARS) {
      const r = rad(i / (N - 1));
      for (let k = 0; k < 10; k++) { const an = k / 10 * TAU; S.piece(sp, i, box(.08, .05, .11), IRON, 0, Math.cos(an) * (r[0] + .02), Math.sin(an) * (r[1] + .02), an, 0, 0); }
      S.piece(sp, i, box(.12, .05, .13), GOLD, 0, r[0] + .05, 0);
      for (const d of [1, -1]) S.piece(sp, i + d, box(.2, .012, .1), '#f7f3e8', d * .04, r[0] + .012, d * .03, 0, d * .2, 0).piece(sp, i + d, box(.15, .014, .03), RED, d * .04, r[0] + .016, d * .03, 0, d * .2, 0);
      for (let k = 0; k < 4; k++) S.piece(sp, i, box(.07, .03, .1), k % 2 ? IRON : '#4a4a4e', 0, -.02 - k * .04, r[1] + .07 + k * .08, k % 2 ? .9 : 0, 0, 0);
    }
    // Brands where the collars sat, and seams of fire down the back.
    S.layer(3); for (const i of COLLARS) { const r = rad(i / (N - 1)); for (let k = -4; k <= 4; k++) { const an = k * .36; S.piece(sp, i, box(.1, .03, .1), '#ffffff', 0, Math.cos(an) * (r[0] + .006), Math.sin(an) * (r[1] + .006), an, 0, 0); } }
    S.layer(4); for (let i = 5; i < N - 24; i++) if (hash(i, 7) > .42 && !COLLARS.includes(i)) { const r = rad(i / (N - 1)), sd = i % 2 ? 1 : -1; S.piece(sp, i, box(.2, .024, .06), '#ffffff', 0, r[0] * .93, sd * r[1] * .34, 0, sd * .6, 0); }
    S.layer(0);
    const meshes = S.build(root, [K.flat, markMat, K.flat, brandMat, brandMat]);

    // Head, jaw and the two halves of the hood are bones of one mesh.
    const R = K.rig(root), head = pivot(root), jaw = pivot(head, .02, -.045, 0), maw = pivot(jaw), hood = pivot(root), wings = [1, -1].map(sd => pivot(hood, 0, .03, sd * .05)), burn = wings.map(w => pivot(w)), web = wings.map(w => pivot(w));
    const bH = R.bone(head), bJ = R.bone(jaw), bM = R.bone(maw), bW = wings.map(w => R.bone(w)), bB = burn.map(w => R.bone(w)), bO = web.map(w => R.bone(w));
    const sheet = (tris, up) => { const pos = []; for (const [a, b, c] of tris) { const ny = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]), f = (ny > 0) === up; pos.push(...a, ...(f ? b : c), ...(f ? c : b)); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); return g; };
    const KR = 7;
    wings.forEach((wing, wi) => {
      const sd = wi ? -1 : 1, b = bW[wi], roots = [], tips = [], mids = [], inner = [], outer = [];
      for (let k = 0; k < KR; k++) {
        const f = k / (KR - 1), phi = lerp(2.45, .7, f), L = .2 + .37 * Math.sin(PI * (k + .9) / 7.6) ** .9, xr = lerp(-.36, .3, f), tip = [xr + Math.cos(phi) * L, .07 * (L / .55) ** 2, sd * Math.sin(phi) * L];
        roots.push([xr, 0, 0]); tips.push(tip); mids.push([lerp(xr, tip[0], .56), tip[1] * .3, tip[2] * .56]);
        const dx = tip[0] - xr, dz = tip[2], l = Math.hypot(dx, dz), ry = -Math.atan2(dz, dx), rz = Math.atan2(tip[1], l);
        R.layer(0).add(b, wedge(l, .055, .06, .025, .025), RED, xr + dx / 2, tip[1] / 2 + .03, dz / 2, 0, ry, rz).add(b, cone(.022, .12, 4), BONE, tip[0] + dx / l * .04, tip[1] + .03, tip[2] + dz / l * .04, 0, ry, -PI / 2);
        R.layer(1).add(bB[wi], box(l * .8, .014, .035), '#ffffff', xr + dx * .5, tip[1] / 2 + .062, dz * .5, 0, ry, rz);
      }
      for (let k = 0; k < KR - 1; k++) { inner.push([roots[k], mids[k], mids[k + 1]], [roots[k], mids[k + 1], roots[k + 1]]); outer.push([mids[k], tips[k], tips[k + 1]], [mids[k], tips[k + 1], mids[k + 1]]); }
      R.layer(0).add(b, sheet(inner, true), () => K.pick([WHITE, '#fffaf0', '#ece4d2']), 0, .012, 0, 0, 0, 0, 1, .03)
        .add(bO[wi], sheet(outer, true), (n, m) => hash(Math.floor(m.x * 4.5) + wi * 7, 2) > .78 ? BLACK : K.pick([OR, OR2, OR]), 0, .012, 0, 0, 0, 0, 1, .05)
        .add(b, sheet(inner, false), (n, m) => Math.floor(Math.atan2(Math.abs(m.z), m.x) * 5) % 2 ? TAN : '#e8a08a').add(bO[wi], sheet(outer, false), (n, m) => Math.floor(Math.atan2(Math.abs(m.z), m.x) * 5) % 2 ? TAN : '#e8a08a');
      // The false eye painted on the back of each half: it is lit.
      R.layer(1).add(b, K.ring(.095, .026, 10), '#ffffff', .0, .05, sd * .21, PI / 2, 0, 0).add(b, orb(.04, 6, 4), '#ffffff', .0, .05, sd * .21, 0, 0, 0, [1, .4, 1]);
    });
    // Head: an arrow of white with a koi cap, lit eyes on top where they can be seen, swept horns, ear fins.
    R.layer(0).add(bH, rock(.17, 3, .1), WHITE, 0, .03, 0, 0, 0, 0, [1.25, .62, 1.2]).add(bH, wedge(.46, .2, .36, .08, .15), WHITE, .28, .02, 0).add(bH, wedge(.34, .03, .25, .03, .09), OR, .15, .122, 0, 0, 0, -.13).add(bH, box(.08, .02, .08), BLACK, .31, .1, .03, 0, .4, -.13);
    for (let q = 0; q < 3; q++) R.add(bH, cone(.035, .12, 4), RED, -.06 - q * .09, .14, 0, 0, 0, .7, [1, 1, .3]);
    for (const sd of [1, -1]) {
      R.layer(0).add(bH, wedge(.22, .05, .07, .03, .04), RED, .2, .14, sd * .17, 0, sd * -.3, -.1).add(bH, orb(.062, 7, 5), BLACK, .2, .088, sd * .16, 0, 0, 0, [1.4, .8, .75])
        .add(bH, cone(.04, .46, 5), BONE, -.2, .2, sd * .16, sd * .28, 0, 1.2).add(bH, cone(.025, .18, 5), BONE, -.3, .3, sd * .22, sd * .9, 0, .5)
        .add(bH, orb(.016, 4, 3), BLACK, .48, .065, sd * .045).add(bH, cone(.02, .1, 4), BONE, .43, -.06, sd * .06, PI, 0, 0);
      for (let j = 0; j < 3; j++) R.add(bH, wedge(.28 - j * .04, .012, .03, .012, .13), j % 2 ? OR2 : RED, -.06, .02 - j * .03, sd * (.2 + j * .01), 0, sd * (-2.3 + j * .38), sd * .1 * 0, [1, 1, 1], .05);
      R.layer(1).add(bH, orb(.05, 7, 5), '#ffffff', .21, .104, sd * .168, 0, 0, 0, [1.3, .8, .7]);
      R.layer(2); K.halo({ add: (...g) => R.add(bH, ...g) }, .21, .12, sd * .17, .05); K.halo({ add: (...g) => R.add(bW[sd > 0 ? 0 : 1], ...g) }, 0, .06, sd * .21, .07, .7);
      R.layer(0); for (let q = 0; q < 3; q++) R.add(bJ, cone(.012, .05, 4), BONE, .14 + q * .08, .03, sd * (.11 - q * .02));
    }
    R.layer(0).add(bJ, wedge(.44, .05, .3, .02, .1), TAN, .24, 0, 0).add(bJ, box(.26, .01, .04), '#c8321e', .3, .028, 0).add(bJ, box(.09, .01, .018), '#c8321e', .47, .028, .025, 0, .3, 0).add(bJ, box(.09, .01, .018), '#c8321e', .47, .028, -.025, 0, -.3, 0);
    R.layer(1).add(bM, orb(.07, 6, 4), '#ffffff', .2, .05, 0, 0, 0, 0, [1.6, .5, 1]);
    R.build([K.flat, markMat, haloMat]);
    const W = K.spines(), wh = [1, -1].map(sd => { const w = W.spine(12); W.tube(w, t => .034 * (1 - t) + .008, 4, (t, ar, k) => k % 2 ? RED : WHITE); return { w, sd }; }); W.build(root);
    const embers = K.motes(root, 16, new T.OctahedronGeometry(.06), emberMat);
    const P = sp.pts, q = [0, 0, 0], tmp = new T.Vector3(), mouth = [0, 0, 0], pos = [0, 0, 0], C0 = 2.6, TURNS = TAU * 1.5, TH = C0 - TURNS, HS = Math.round((COIL + (1 - COIL) * .56) * (N - 1));
    const idle = (u, t, rear, back, sway) => {
      if (u < COIL) { const v = u / COIL, th = -v * TURNS + C0, r = lerp(1.08, .38, v); q[0] = Math.cos(th) * r - .12; q[2] = Math.sin(th) * r; q[1] = -.13 + .3 * v * v + .04 * Math.sin(th * 2.5 + t * .9); }
      else { const v = (u - COIL) / (1 - COIL), th = TH - v * 1.7, e = smooth(v * 1.4), r = .38 * (1 - e); q[0] = Math.cos(th) * r - .12 + (back + .12) * e + .9 * clamp((v - .22) / .78) ** 1.7; q[2] = Math.sin(th) * r + sway * v * v; q[1] = .17 + rear * (v < .56 ? smooth(v / .56) : 1 - .22 * ((v - .56) / .44) ** 2); }
    };
    return (dt, s) => {
      const up = rise(s), a = hitter(dt, s.attack), t = s.time, ph = s.phase | 0, w = a.wind * up, h = a.hit * up, on = Math.max(w, h), mad = ph >= 3 ? 1 : ph === 2 ? .5 : 0, k = a.kind;
      let rear = (.92 + .12 * mad + .05 * Math.sin(t * .7)) * up, back = -.05, turn = 0, open = Math.max(0, Math.sin(t * .4) * 4 - 3.4) + mad * .3, flare = -.08 - .2 * mad + .06 * Math.sin(t * (1.6 + mad * 6)), sway = (.14 + .12 * mad) * Math.sin(t * (.5 + mad * 1.6)), nod = -.22;
      if (k === 'charge') { rear = lerp(rear, .5, w); back = -.05 - .32 * w; turn = a.yaw * on; open = h; flare += .5 * on; }
      else if (k === 'beam') { rear += .36 * w - .2 * h; back -= .3 * w - .26 * h; turn = a.yaw * on; open = .5 * w + h; flare += -.5 * w + .1 * h; nod -= .1 * w + .3 * h; sway *= 1 - on; }
      else if (k === 'ring') { open = .6 * on; flare += .6 * on; rear += .2 * w; } else if (k) { rear += .34 * w - .3 * h; back -= .28 * w - .3 * h; turn = a.yaw * on; open = .4 * w + h; flare += -.5 * w + .2 * h; nod -= .3 * h; }
      const cs = Math.cos(turn), sn = Math.sin(turn), dx = Math.cos(a.yaw), dz = Math.sin(a.yaw), reach = Math.min(a.dist, 2.3) + .2, ringOn = k === 'ring' ? smooth(on) : 0, lineOn = k === 'charge' ? h : 0, rr = lerp(.82, .46, h);
      for (let i = 0; i < N; i++) {
        const u = i / (N - 1); idle(u, t, rear, back, sway);
        let x = q[0] * cs - q[2] * sn, y = q[1], z = q[0] * sn + q[2] * cs;
        if (lineOn > .001) { const d = lerp(-1.8, reach, u), lat = .16 * Math.sin(u * 10 - t * 9) * (1 - u), ly = .06 + .05 * Math.sin(u * 12 + t * 6) + Math.max(0, u - .9) * 1.4; x = lerp(x, dx * d - dz * lat, lineOn); y = lerp(y, ly, lineOn); z = lerp(z, dz * d + dx * lat, lineOn); }
        if (ringOn > .001) { const th = u * TAU * 1.22 + t * 1.6, ry = .04 + .08 * Math.sin(th * 3) + Math.max(0, u - .86) * 2.4; x = lerp(x, a.dx + Math.cos(th) * rr, ringOn); y = lerp(y, ry, ringOn); z = lerp(z, a.dz + Math.sin(th) * rr, ringOn); }
        P[i * 3] = x; P[i * 3 + 1] = y; P[i * 3 + 2] = z;
      }
      S.frame(sp, 0, 1, 0, [-cs, -sn]); S.update(); S.place(head, sp); head.rotateZ(nod * up * (1 - lineOn) * (1 - ringOn)); jaw.rotation.z = -Math.min(1, open) * .7;
      S.place(hood, sp, HS); const fold = lerp(1.3, flare, up * (1 - .7 * ringOn)); wings.forEach((wg, i) => { wg.rotation.x = (i ? -1 : 1) * fold; }); burn.forEach(b => { b.visible = ph >= 3; }); web.forEach((b, i) => { b.visible = ph < 3 - i; }); maw.visible = ph >= 3 || (k === 'beam' && on > .2);
      head.updateMatrix(); R.update();
      const hy = Math.atan2(P[(N - 1) * 3 + 2] - P[(N - 3) * 3 + 2], P[(N - 1) * 3] - P[(N - 3) * 3]);
      for (const m of wh) { tmp.set(.42, .0, m.sd * .1).applyMatrix4(head.matrix); W.fk(m.w, tmp.x, tmp.y, tmp.z, hy + m.sd * (1.15 - .5 * on), .3, .075, (j, tt) => [m.sd * -.16 + .1 * Math.sin(t * 1.3 + j * .7 + m.sd), -.1 + .07 * Math.sin(t * .9 + j * .5)]); }
      W.update();
      meshes[2].visible = ph < 2; meshes[3].visible = ph >= 2; meshes[4].visible = ph >= 3;
      const beat = .5 + .5 * Math.sin(t * (2.4 + mad * 7)), pulse = up * (.55 + .3 * beat + .6 * on + .3 * mad);
      K.tint(markMat, pulse, pulse * lerp(.66, .16, mad), pulse * lerp(.2, .08, mad)); K.tint(brandMat, 1, .28 + .3 * beat, .1 + .1 * beat); K.tint(haloMat, .9 * pulse, lerp(.6, .2, mad) * pulse, .15 * pulse);
      for (let i = 0; i < 16; i++) { const life = (t * (.4 + .3 * hash(i, 2)) + hash(i)) % 1; S.at(sp, 4 + (i * 11) % 44, pos); embers.set(i, pos[0] + Math.sin(life * 7 + i) * .06, pos[1] + .12 + life * .55, pos[2] + Math.cos(life * 5 + i) * .06, i < mad * 16 ? up * Math.sin(life * PI) * (.7 + hash(i, 4)) : 0); }
      embers.done();
      tmp.set(.5, -.02, 0).applyMatrix4(head.matrix).add(root.position); mouth[0] = tmp.x; mouth[1] = tmp.y; mouth[2] = tmp.z;
      fx(dt, s, a, up, { mouth, beamW: .14, at: k === 'ring' ? [a.dx, a.dz] : [0, 0] });
    };
  };

  // ---- The Custodian: the keeper of the drowned city, built like its last lighthouse. Stacked plates, a gallery ring
  //      that still turns round one red lens, long arms, a searching lamp beam, weed and cable ----
  builders.custodian = (K, group) => {
    const { T, bag, pivot, rock, stone, wedge, box, cyl, cone, orb, rnd } = K;
    const VERD = ['#2f4f4c', '#273f40', '#3a5f58'], RUST = ['#a5532a', '#8a4222', '#b86a3a'], IRON = '#23282b', YEL = '#d9a53a', WEED = ['#4f8a3a', '#3c6e34', '#6aa644'], SHELL = '#cfc9b0';
    const root = pivot(group), rise = common(K, root, -1.4, 0), hitter = striker(), fx = effects(K, group, { color: '#ff6a5a', r: 1.3, beam: '#ff4a3a', rage: '#ff2a2a' });
    const lensMat = K.glow('#ff3a2a'), coreMat = K.glow('#ffb07a'), boltMat = K.glow('#ffd27a'), haloMat = K.shine('#ff5a3a', .8), lampMat = K.light('#ff6a4a'), smokeMat = K.glow('#2c3033');
    const metal = () => rnd() < .42 ? K.pick(RUST) : K.pick(VERD), weed = (b, n0, at) => { const n = Math.ceil(n0 * .45); for (let i = 0; i < n; i++) { const l = .1 + rnd() * .26, p = at(i / n); b.add(box(.035, l, .014), K.pick(WEED), p[0], p[1] - l / 2, p[2], 0, rnd() * 3, 0); } };
    const crust = (b, n, at) => { for (let c = 0; c < n; c++) { const p = at(); for (let k = 0; k < 5; k++) { const r = .018 + rnd() * .022; b.add(cyl(r * .5, r, r * 1.5, 6), k % 2 ? SHELL : '#a9a48e', p[0] + (rnd() - .5) * .08, p[1] + (rnd() - .5) * .08, p[2] + (rnd() - .5) * .08, p[3] || 0, 0, p[4] || 0); } } };
    const col = bag();
    for (let i = 0; i < 10; i++) { const y = -1.28 + i * .2, r = .37 - i * .014 + (i % 2 ? .035 : 0); col.add(cyl(r * .93, r, .15, 8), metal, (hash(i, 1) - .5) * .03, y, (hash(i, 2) - .5) * .03, 0, i * .4, 0).add(cyl(r * .68, r * .68, .07, 8), IRON, 0, y + .1, 0); if (i % 3 === 1) col.add(cyl(r * 1.02, r * 1.02, .03, 8), YEL, 0, y - .04, 0, 0, i * .4, 0); }
    // A walkway round its waist at the waterline, with a rail and a ladder: men once serviced it.
    col.add(cyl(.56, .5, .09, 10), IRON, 0, .08, 0).add(cyl(.5, .5, .03, 10), RUST[1], 0, .135, 0); for (let k = 0; k < 5; k++) { const a = k / 5 * TAU; col.add(box(.14, .05, .3), YEL, Math.cos(a) * .52, .1, Math.sin(a) * .52, 0, -a, 0); }
    for (const sd of [1, -1]) col.add(box(.016, .4, .016), IRON, .3, .32, .16 + sd * .04, 0, 0, .12); for (let i = 0; i < 6; i++) col.add(box(.014, .012, .09), YEL, .322 - i * .008, .16 + i * .06, .16);
    col.add(stone(.44, .36, .62, 3, .05), metal, .02, .62, 0).add(box(.2, .13, 1.4), metal, -.02, .86, 0).add(box(.46, .03, .08), YEL, .02, .45, .3).add(box(.46, .03, .08), YEL, .02, .45, -.3);
    for (const sd of [1, -1]) {
      col.add(cyl(.16, .16, .2, 8), metal, -.02, .86, sd * .72, PI / 2, 0, 0).add(cyl(.09, .09, .23, 8), IRON, -.02, .86, sd * .72, PI / 2, 0, 0);
      col.add(K.tube(K.arc([-.1, .82, sd * .5], [.12, .2, sd * .3], .2, 7), .02, 4), IRON).add(K.tube(K.arc([-.16, .88, sd * .6], [-.32, .05, sd * .12], .28, 7), .015, 4), '#3a2c22').add(K.tube(K.arc([.1, .9, sd * .3], [.2, .5, sd * .26], .1, 5), .012, 4), RUST[0]);
      weed(col, 9, t => [-.1 + rnd() * .2, .8, sd * (.3 + t * .5)]);
    }
    weed(col, 10, t => [Math.cos(t * TAU) * .52, .1, Math.sin(t * TAU) * .52]); crust(col, 12, () => { const a = rnd() * TAU; return [Math.cos(a) * .34, -.3 + rnd() * .9, Math.sin(a) * .34, 0, 0]; });
    for (const z of [-.14, 0, .14]) col.add(box(.03, .26, .03), IRON, .232, .62, z);
    col.mesh(root);
    const R = K.rig(root), drop = K.shed(), on = b => { const o = { add: (...g) => { R.add(b, ...g); return o; } }; return o; }, fixed = on(R.bone(pivot(root)));
    // Waist lamps; the chest plate with its lit slots, which is the first thing knocked off; the furnace behind it.
    for (let k = 0; k < 4; k++) { const a = k / 4 * TAU + .5, x = Math.cos(a) * .56, z = Math.sin(a) * .56; R.layer(0); fixed.add(cyl(.01, .012, .2, 4), IRON, x, .2, z); R.layer(1); fixed.add(box(.045, .05, .045), '#ffffff', x, .32, z); R.layer(3); K.halo(fixed, x, .32, z, .04, .6); }
    const plate = on(R.bone(drop.add(pivot(root, .255, .62, 0), 2, .8, .5, .2, 3))), core = pivot(root), oc = on(R.bone(core));
    R.layer(0); plate.add(box(.05, .32, .46), metal, 0, 0, 0).add(box(.054, .03, .47), YEL, 0, .13, 0); R.layer(1); for (let k = 0; k < 5; k++) plate.add(box(.02, .2 - Math.abs(k - 2) * .05, .036), '#ffffff', .03, -.02, (k - 2) * .078);
    R.layer(2); oc.add(rock(.12, 2, .25), '#ffffff', .2, .62, 0).add(box(.05, .035, .3), '#ffffff', -.02, .935, -.2, 0, .4, 0).add(box(.05, .035, .24), '#ffffff', .0, .935, -.46, 0, -.5, 0).add(box(.03, .3, .04), '#ffffff', .245, .6, .26, .3, 0, 0);
    // Head: a hooded casing round one lens, a beacon dome on top that can be seen from above.
    const head = pivot(root, 0, 1.0, 0), oh = on(R.bone(head)), hs = head.scale.setScalar(1.3), mask = on(R.bone(drop.add(pivot(head, -.15, .15, 0), 3, -.7, .6, .3, 3))), brain = pivot(head), ob = on(R.bone(brain));
    R.layer(0); oh.add(cyl(.1, .15, .12, 8), IRON, 0, -.02, 0).add(stone(.3, .24, .42, 7, .05), metal, .04, .14, 0).add(wedge(.36, .05, .52, .04, .42), metal, .14, .27, 0, 0, 0, -.1).add(box(.3, .024, .07), YEL, .12, .305, 0).add(K.ring(.135, .04, 10), IRON, .2, .13, 0, 0, PI / 2, 0).add(cyl(.04, .04, .02, 8), IRON, .225, .13, 0, 0, 0, PI / 2);
    oh.add(cyl(.008, .014, .56, 4), IRON, -.1, .54, .13).add(cyl(.008, .012, .36, 4), IRON, -.14, .44, -.1, 0, 0, .15).add(cyl(.05, .01, .03, 6), YEL, -.1, .82, .13).add(box(.04, .12, .1), IRON, .0, .14, .23).add(box(.04, .12, .1), IRON, .0, .14, -.23).add(cyl(.075, .085, .03, 8), IRON, .02, .3, 0);
    weed(oh, 8, t => [-.12 + rnd() * .26, .27, -.2 + t * .4]); crust(oh, 3, () => [-.05 + rnd() * .1, .27, (rnd() - .5) * .3]);
    mask.add(stone(.14, .22, .44, 9, .06), metal, 0, 0, 0).add(box(.12, .03, .3), YEL, 0, .12, 0);
    R.layer(1); oh.add(cyl(.105, .105, .03, 12), '#ffffff', .205, .13, 0, 0, 0, PI / 2).add(orb(.14, 8, 5), '#ffffff', .02, .33, 0, 0, 0, 0, [1, .8, 1]);
    R.layer(2); ob.add(rock(.09, 2, .25), '#ffffff', -.13, .15, 0).add(box(.2, .03, .04), '#ffffff', .0, .285, .12, 0, .5, 0);
    R.layer(3); K.halo(oh, .02, .42, 0, .16, 1); K.halo(oh, .25, .13, 0, .08, .7);
    // The gallery: a ring walkway round the lamp room. It still turns. Half of it is torn away at the end.
    const gal = pivot(root, 0, 1.16, 0), og = on(R.bone(gal)), half = on(R.bone(drop.add(pivot(gal), 3, .5, .4, -.8, 1.5)));
    for (let k = 0; k < 12; k++) { const a = k / 12 * TAU, o = k < 6 ? og : half, x = Math.cos(a) * .5, z = Math.sin(a) * .5; R.layer(0); const x2 = Math.cos(a) * .62, z2 = Math.sin(a) * .62; o.add(box(.13, .05, .33), k % 2 ? YEL : IRON, x2, 0, z2, 0, -a, 0); if (k % 4 === 0) o.add(box(.34, .03, .04), IRON, x2 * .72, -.01, z2 * .72, 0, -a, 0); if (k % 6 === 1) { R.layer(1); o.add(box(.07, .08, .07), '#ffffff', Math.cos(a) * .66, .07, Math.sin(a) * .66); R.layer(3); K.halo(o, Math.cos(a) * .66, .08, Math.sin(a) * .66, .06, .7); } }
    // Launcher on its back.
    const rack = pivot(root, -.27, .9, 0), rb = on(R.bone(rack)); R.layer(0); rb.add(box(.2, .2, .56), metal, -.06, .06, 0); for (let k = 0; k < 6; k++) rb.add(cyl(.045, .045, .28, 6), IRON, -.06, .24, (k - 2.5) * .088).add(cyl(.03, .03, .02, 6), YEL, -.06, .385, (k - 2.5) * .088);
    // Arms: rods and pistons, plated forearms, three-fingered clamps; a pauldron on each shoulder.
    const arm = (sd, i) => {
      const sh = pivot(root, -.02, .86, sd * .86), el = pivot(sh, 0, -.64, 0), u = on(R.bone(sh)), f = on(R.bone(el)), pd = on(R.bone(i ? drop.add(pivot(root, -.02, .98, sd * .8), 2, -.2, .7, sd * .8, 3) : pivot(root, -.02, .98, sd * .8)));
      R.layer(0); pd.add(stone(.34, .1, .34, 11 + i, .08), metal, 0, 0, 0).add(box(.35, .03, .08), YEL, 0, .04, 0).add(cone(.05, .12, 5), IRON, 0, .1, 0); weed(pd, 5, t => [.16, -.02, -.14 + t * .28]);
      u.add(cyl(.055, .055, .62, 6), IRON, 0, -.31, 0).add(box(.13, .3, .13), metal, 0, -.22, 0).add(cyl(.018, .018, .5, 5), YEL, .08, -.3, 0).add(cyl(.105, .105, .17, 8), metal, 0, -.64, 0, PI / 2, 0, 0);
      f.add(box(.16, .6, .16), metal, 0, -.33, 0).add(box(.18, .05, .18), IRON, 0, -.12, 0).add(box(.18, .05, .18), YEL, 0, -.5, 0).add(cyl(.095, .095, .1, 8), IRON, 0, -.68, 0);
      for (let k = 0; k < 3; k++) { const an = k / 3 * TAU; f.add(wedge(.38, .1, .09, .03, .03), IRON, Math.cos(an) * .1, -.86, Math.sin(an) * .1, 0, -an, -PI / 2 + .3).add(cone(.026, .1, 4), RUST[2], Math.cos(an) * .04, -1.05, Math.sin(an) * .04, PI, 0, 0); }
      weed(f, 6, t => [.085, -.1 - t * .4, (rnd() - .5) * .1]); crust(f, 3, () => [.08, -.2 - rnd() * .4, 0, 0, -PI / 2]);
      return { sh, el, sd };
    };
    const arms = [arm(1, 0), arm(-1, 1)];
    R.build([K.flat, lensMat, coreMat, haloMat]);
    // The lamp beam: a faint cone that goes where the lens looks.
    const bg = new T.CylinderGeometry(.03, .36, 1.9, 8, 1, true); bg.translate(0, -.95, 0); bg.rotateZ(PI / 2);
    { const p = bg.attributes.position, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) c[i * 3] = c[i * 3 + 1] = c[i * 3 + 2] = .9 * (1 - p.getX(i) / 1.9) ** 1.5; bg.setAttribute('color', new T.BufferAttribute(c, 3)); }
    lampMat.vertexColors = true; const lamp = new T.Mesh(K.keep(bg), lampMat); lamp.position.set(.24, .13, 0); lamp.rotation.z = -.5; lamp.renderOrder = 6; lamp.frustumCulled = false; head.add(lamp);
    const bolts = K.motes(group, 10, new T.OctahedronGeometry(.05), boltMat), tmp = new T.Vector3(), mouth = [0, 0, 0];
    const smoke = K.vent(root, [[-.33, 1.2, 0], [-.02, .95, -.8], [-.33, 1.2, .1], [-.1, 1.2, 0]], smokeMat, { n: 10, size: .09, rise: 1.1, spread: .25, speed: .3 }), sparks = K.vent(root, [[.2, .62, 0], [-.02, .9, -.8], [.2, .62, .1], [-.1, 1.15, 0]], boltMat, { n: 10, size: .03, rise: .5, spread: .5, speed: 1.3 });
    let spinG = 0, list = 0;
    return (dt, s) => {
      const up = rise(s), a = hitter(dt, s.attack), t = s.time, ph = s.phase | 0, w = a.wind * up, h = a.hit * up, on = Math.max(w, h), mad = ph >= 3 ? 1 : ph === 2 ? .5 : 0, face = -clamp(a.yaw, -1.4, 1.4), k = a.kind, side = a.dz >= 0 ? 0 : 1;
      list += ((ph >= 3 ? 1 : 0) - list) * Math.min(1, dt * 1.5);
      let look = .6 * Math.sin(t * .35), nod = .04 * Math.sin(t * .6) + .2 * list, tilt = .45 + .05 * Math.sin(t * .5), lens = .7 + .2 * Math.sin(t * 1.7);
      if (k === 'beam') { look = lerp(look, face + .18 * Math.sin(Math.max(0, a.after) * 9) * h, on); nod = -.12 * on; lens = 1 + .5 * w * Math.sin(t * 30) ** 2 + h; }
      else if (k === 'rain') { tilt += .7 * w - .3 * h; nod = .3 * w; look = lerp(look, face * .5, on); }
      else if (k === 'slam') { look = lerp(look, face, on); } else if (k && a.hit > .01) { nod = .2 * h; }
      const jerk = ph >= 3 ? (Math.sin(t * 7.3) > .82 ? .25 : 0) : 0;
      // It throws the whole tower: back as it gathers, down on the boat as it strikes.
      const L = k ? -.24 * w + (k === 'rain' ? -.1 : .34) * h : 0, cy = Math.cos(a.yaw), sy = Math.sin(a.yaw);
      root.rotation.set(.26 * list + sy * L, 0, -.1 * list - cy * L); head.rotation.set(.2 * list + jerk, look, nod + (s.hurt || 0) * .15); rack.rotation.z = tilt;
      spinG += dt * (ph >= 2 ? (Math.sin(t * 3.1) > 0 ? 1.4 : .05) : .5) * up; gal.rotation.y = spinG; gal.rotation.z = .1 * list;
      arms.forEach((m, i) => {
        let z = .22 + .05 * Math.sin(t * .6 + i * 2), out = .16, e = .5 + .08 * Math.sin(t * .8 + i);
        if (k === 'slam') { const mine = i === side ? 1 : .7; z += (2.7 * w + 1.05 * h) * mine; e += -.3 * w - .45 * h; out += .2 * on; } else if (k === 'rain' || k === 'beam') { out += 1.0 * w + .5 * h; z += .5 * w; e -= .3 * on; } else if (k) { z += 1.6 * w + .7 * h; out += .4 * w; }
        if (ph >= 2 && i === 1 && !(k === 'slam' && i === side)) { z = .04 + .07 * Math.sin(t * 1.4) + .3 * w; e = .08; out = .16; }
        m.sh.rotation.set(-m.sd * out, lerp(0, face * .5, k === 'slam' ? on : 0), lerp(.02, z, up)); m.el.rotation.z = lerp(.05, e, up);
      });
      drop.update(dt, ph); core.visible = ph >= 2; brain.visible = ph >= 3; R.update();
      const flick = ph >= 3 ? (Math.sin(t * 23) > -.3 ? 1 : .25) : ph === 2 ? .8 + .2 * Math.sin(t * 11) : 1, lit = smooth(up * 1.6 - .5) * lens * flick;
      K.tint(lensMat, .12 + lit, .04 + lit * lerp(.2, .5, mad * flick), .04 + lit * lerp(.14, .4, mad * flick)); K.tint(haloMat, .9 * lit, .25 * lit, .18 * lit); K.tint(coreMat, 1, .5 + .25 * Math.sin(t * (6 + mad * 8)), .25);
      lampMat.opacity = up * lit * (.3 + .25 * on); lamp.visible = lampMat.opacity > .01; lamp.scale.set(1, 1 + .1 * Math.sin(t * 5), 1 + .1 * Math.sin(t * 5));
      smoke(t, up * (ph >= 3 ? 1 : ph === 2 ? .4 : 0)); sparks(t, up * (ph >= 3 ? 1 : ph === 2 ? .5 : 0));
      head.updateWorldMatrix(true, false); tmp.set(.24, .13, 0); head.localToWorld(tmp); group.worldToLocal(tmp); mouth[0] = tmp.x; mouth[1] = tmp.y; mouth[2] = tmp.z;
      const fly = k === 'rain' && a.after >= 0 && a.after < 1.3;
      for (let i = 0; i < 10; i++) { const u = fly ? clamp((a.after - i * .03) / .95) : 0, an = i * 2.4, r = .1 + (i % 4) * .1; if (u > 0 && u < 1) bolts.set(i, lerp(-.33, a.dx + Math.cos(an) * r, u), lerp(1.3, 0, u) + 4 * u * (1 - u) * 1.3, lerp((i % 6 - 2.5) * .088, a.dz + Math.sin(an) * r, u), 1); else bolts.set(i, 0, -9, 0, 0); }
      bolts.done(); fx(dt, s, a, up, { mouth, beamW: .1 });
    };
  };

  // ---- The Lily King: a huge blotched frog half out of the water, gold eyes on top of its head, a lily pad for a hat
  //      crowned with a lit lotus, reeds and two hanging lamps; a tongue that lashes ----
  builders.lilyking = (K, group) => {
    const { T, bag, pivot, rock, wedge, box, cyl, cone, orb, rnd } = K;
    const GR = ['#6f8f4a', '#5f7f44', '#86a35a'], DGR = '#33502c', BELLY = '#e6dfc0', WART = ['#b3744a', '#4f6a3a', '#c9a05a'], PAD = ['#7ab648', '#8fc85a', '#5f9a3c'], PINK = ['#f08ab0', '#f6b3c8', '#e0608e'];
    const root = pivot(group), rise = common(K, root, -.5, 0), hitter = striker(), body = pivot(root), fx = effects(K, group, { color: '#c8f27a', r: 1.4 });
    const eyeMat = K.glow('#ffb83a'), budMat = K.glow('#ffe27a'), glandMat = K.glow('#ff7a3a'), haloMat = K.shine('#ffd27a', .7), sporeMat = K.glow('#ffb86a');
    const top = (x, z) => .44 * Math.sqrt(Math.max(0, 1 - (x / .67) ** 2 - (z / .72) ** 2));
    const bb = bag();
    bb.add(rock(.6, 3, .1, 2), (n, m) => (n.y < -.25 || (m.x > .25 && m.y < .12)) ? BELLY : K.pick(GR), 0, .0, 0, 0, 0, 0, [1.12, .74, 1.2]);
    // Bold dark blotches down the back, then warts between them.
    for (const p of [[-.1, 0, .17], [-.36, .22, .13], [-.34, -.26, .14], [.1, .34, .11], [.12, -.36, .12], [-.56, 0, .1], [.3, 0, .08], [-.12, .52, .09], [-.1, -.54, .09]]) bb.add(rock(p[2], p[0] * 7, .2), DGR, p[0], top(p[0], p[1]) - .02, p[1], 0, rnd() * 3, 0, [1.3, .3, 1]);
    for (let i = 0; i < 30; i++) { const a = rnd() * TAU, e = .35 + rnd() * .9, r = .025 + rnd() * .04, x = Math.cos(a) * Math.sin(e) * .66, z = Math.sin(a) * Math.sin(e) * .7, y = Math.cos(e) * .43; if (x > .4 && y < .15) continue; bb.add(rock(r, i, .2), K.pick(WART), x, y, z, 0, 0, 0, [1, .6, 1]); }
    bb.add(box(.04, .035, .9), '#2f3a26', .62, .12, 0).add(box(.14, .035, .04), '#2f3a26', .57, .14, .46, 0, .6, 0).add(box(.14, .035, .04), '#2f3a26', .57, .14, -.46, 0, -.6, 0);
    for (const sd of [1, -1]) {
      bb.add(rock(.17, 5, .1), K.pick(GR), .36, .4, sd * .31).add(orb(.014, 4, 3), '#2f3a26', .66, .24, sd * .06);
      // Hind legs folded at its sides: banded thighs, long feet spread on the water.
      bb.add(rock(.3, 7, .12), K.pick(GR), -.3, -.1, sd * .64, 0, 0, 0, [1.35, .72, .85]).add(wedge(.56, .12, .16, .08, .12), GR[1], -.08, -.2, sd * .92, 0, sd * -.35, 0);
      for (let k = 0; k < 3; k++) bb.add(rock(.12, k + 9, .15), DGR, -.5 + k * .2, .08, sd * .72, 0, 0, 0, [.5, .5, 1.1]);
      for (let k = 0; k < 3; k++) bb.add(wedge(.34, .035, .05, .02, .03), GR[2], .3, -.22, sd * (.98 + k * .09), 0, -sd * (k - .6) * .4, 0).add(orb(.035, 5, 3), WART[2], .46 + (k === 1 ? .02 : -.02), -.22, sd * (1.0 + k * .16));
      bb.add(K.sheet([[[.16, -.22, sd * .96], [.44, -.22, sd * 1.0], [.46, -.22, sd * 1.3]], [[.16, -.22, sd * .96], [.46, -.22, sd * 1.3], [.3, -.22, sd * 1.2]]], true), '#a6c26a');
    }
    bb.mesh(body);
    const R = K.rig(body), drop = K.shed(), on = b => { const o = { add: (...g) => { R.add(b, ...g); return o; } }; return o; }, fixed = on(R.bone(pivot(body)));
    // Eyes: gold, lit, on top where the pad does not cover them; a bar of a pupil; a heavy lid that blinks.
    const lids = [1, -1].map(sd => {
      const lid = pivot(body, .36, .4, sd * .31), ol = on(R.bone(lid));
      R.layer(1); fixed.add(cyl(.105, .105, .03, 10), '#ffffff', .44, .52, sd * .385, sd * .6, 0, -.55);
      R.layer(0); fixed.add(box(.04, .022, .15), '#16120e', .452, .536, sd * .394, sd * .6, 0, -.55).add(cyl(.128, .128, .02, 10), DGR, .436, .514, sd * .381, sd * .6, 0, -.55);
      ol.add(new T.SphereGeometry(.178, 8, 4, 0, TAU, 0, 1.0), GR[1], 0, 0, 0).add(new T.SphereGeometry(.182, 8, 2, 0, TAU, .8, .25), DGR, 0, 0, 0);
      R.layer(4); K.halo(fixed, .46, .56, sd * .4, .1, .8);
      return { lid, sd };
    });
    // The hat: a lily pad with its notch and veins. The front corner is torn off first, the rest of it later.
    const hat = pivot(body, -.24, .5, 0), padA = on(R.bone(drop.add(pivot(hat), 3, -.6, .7, .2, 1.2))), cx = Math.sin(.72) * .36, cz = Math.cos(.72) * .36, padB = on(R.bone(drop.add(pivot(hat, cx, 0, cz), 2, .6, .7, .7, 2.5)));
    R.layer(0); padA.add(new T.CylinderGeometry(.56, .58, .03, 13, 1, false, PI / 2 + .25, TAU - 1.7), () => K.pick(PAD), 0, 0, 0, 0, 0, .04); padB.add(new T.CylinderGeometry(.56, .58, .03, 4, 1, false, PI / 2 + .25 + TAU - 1.7, 1.2), () => K.pick(PAD), -cx, 0, -cz, 0, 0, .04);
    for (let i = 0; i < 10; i++) { const th = PI / 2 + .45 + i / 9 * (TAU - .9), inB = th > PI / 2 + .25 + TAU - 1.7, o = inB ? padB : padA; o.add(box(.016, .014, .5), '#b6e87a', Math.sin(th) * .28 - (inB ? cx : 0), .024, Math.cos(th) * .28 - (inB ? cz : 0), 0, th, 0); }
    const lotus = (o, x, z, sc) => { R.layer(0); for (let r = 0; r < 3; r++) for (let k = 0; k < 7; k++) { const a = k / 7 * TAU + r * .4, t = .35 + r * .4; o.add(cone(.04 * sc, .18 * sc, 4), PINK[(k + r) % 3], x + Math.cos(a) * .05 * sc * (2.4 - r), .08 * sc + r * .02, z + Math.sin(a) * .05 * sc * (2.4 - r), Math.sin(a) * t, 0, -Math.cos(a) * t, [1, 1, .5]); } R.layer(2); o.add(orb(.045 * sc, 6, 4), '#ffffff', x, .11 * sc, z); R.layer(4); K.halo(o, x, .16 * sc, z, .06 * sc, .9); R.layer(0); };
    lotus(padA, -.02, 0, 2.1); lotus(padA, -.3, -.28, 1); lotus(padB, .16 - cx, .3 - cz, .9);
    for (const c of [[-.4, .16], [-.44, .06], [-.36, .26]]) padA.add(cyl(.007, .009, .36, 4), PAD[2], c[0], .2, c[1], 0, 0, c[1] - .16).add(cyl(.022, .022, .11, 6), '#6a4326', c[0] - (c[1] - .16) * .2, .39, c[1], 0, 0, c[1] - .16);
    padA.add(rock(.055, 2, .15), '#9fd05a', -.06, .05, -.36, 0, 0, 0, [1.2, .8, 1]).add(orb(.016, 4, 3), '#ffd84a', -.02, .085, -.335).add(orb(.016, 4, 3), '#ffd84a', -.02, .085, -.385);
    const lamps = [1, -1].map(sd => { const p = pivot(drop.add ? hat : hat, -.3, -.01, sd * .46), o = on(R.bone(p)); R.layer(0); o.add(cyl(.004, .004, .12, 3), '#3a2c22', 0, -.06, 0).add(cone(.04, .03, 5), '#c23a2e', 0, -.11, 0); R.layer(2); o.add(box(.05, .06, .05), '#ffffff', 0, -.15, 0); R.layer(4); K.halo(o, 0, -.15, 0, .05, .8); return p; });
    // Poison glands that light up along the back when it is hurt.
    const g2 = pivot(body), g3 = pivot(body), og2 = on(R.bone(g2)), og3 = on(R.bone(g3)), spots = [];
    R.layer(3); for (let i = 0; i < 16; i++) { const a = i * 2.4, r = .18 + (i % 5) * .09, x = Math.cos(a) * r * .9 - .12, z = Math.sin(a) * r, y = top(x, z); (i % 2 ? og3 : og2).add(rock(.05 + (i % 3) * .015, i, .2), '#ffffff', x, y + .01, z, 0, 0, 0, [1, .6, 1]); spots.push([x, y + .04, z]); }
    R.layer(0);
    const sac = pivot(body, .5, -.06, 0), os = on(R.bone(sac)); os.add(orb(.2, 9, 6), () => K.pick([BELLY, '#f2ecd2', '#d9cfa8']), 0, 0, 0, 0, 0, 0, [.9, .8, 1.3]);
    const arms = [1, -1].map(sd => { const p = pivot(body, .36, -.1, sd * .5), o = on(R.bone(p)); o.add(wedge(.42, .2, .2, .13, .14), K.pick(GR), .2, 0, 0).add(rock(.09, 3, .15), DGR, .16, .08, 0, 0, 0, 0, [1.2, .4, 1]); for (let k = 0; k < 4; k++) o.add(wedge(.24, .045, .055, .02, .03), GR[2], .5, 0, (k - 1.5) * .075, 0, -(k - 1.5) * .3, 0).add(orb(.035, 5, 3), WART[2], .61, 0, (k - 1.5) * .13); return { p, sd }; });
    R.build([K.flat, eyeMat, budMat, glandMat, haloMat]);
    const tongue = pivot(body, .6, .13, 0), tb = bag(); tb.add(wedge(1, .05, .1, .04, .07), '#e0607a', .5, 0, 0).add(orb(.08, 6, 4), '#f08aa0', 1, 0, 0, 0, 0, 0, [1, .7, 1.2]); tb.mesh(tongue);
    const spores = K.vent(body, spots, sporeMat, { n: 14, size: .035, rise: .7, spread: .2, speed: .4 });
    let puffed = 0;
    return (dt, s) => {
      const up = rise(s), a = hitter(dt, s.attack), t = s.time, ph = s.phase | 0, w = a.wind * up, h = a.hit * up, on = Math.max(w, h), mad = ph >= 3 ? 1 : ph === 2 ? .5 : 0, face = -clamp(a.yaw, -1.3, 1.3), k = a.kind === 'spit' ? 'sweep' : a.kind;
      puffed += ((ph >= 3 ? 1 : 0) - puffed) * Math.min(1, dt * 1.5);
      const breath = Math.sin(t * (1.2 + mad * 2.2)) * .5 + .5; let sq = 1 + .03 * breath + .14 * puffed, back = 0, hop = 0, go = 0, puff = .75 + .2 * breath + .35 * puffed * breath, lash = 0, tilt = .02 * Math.sin(t * .7) - .08 * puffed, yaw = 0;
      if (k === 'slam') { sq -= .34 * w - .1 * h * (1 - h); back = -.14 * w; hop = 4 * h * (1 - h) * .6 + .1 * h; go = h * .62; tilt += .2 * w - .25 * h; yaw = face * on; }
      else if (k === 'sweep') { lash = h; tilt += .34 * w - .3 * h; yaw = face * .5 * on; puff += 1.0 * w - .3 * h; sq += .1 * w - .14 * h; back = -.16 * w + .2 * h; }
      else if (k === 'ring') { puff += 1.5 * w - .4 * h; sq += .2 * w - .26 * h; tilt += .16 * w - .1 * h; } else if (k) { puff += 1.0 * w - .3 * h; sq += .14 * w - .2 * h; tilt += .26 * w - .24 * h; back = -.14 * w + .2 * h; yaw = face * .5 * on; }
      const wide = 1 + Math.max(0, 1 - sq) * .6 + .2 * puffed, cy = Math.cos(a.yaw), sy = Math.sin(a.yaw);
      body.position.set(a.dx * go * .7 + cy * back, hop - Math.max(0, 1 - sq) * .2, a.dz * go * .7 + sy * back); body.scale.set(wide, sq, wide); body.rotation.set(0, yaw, tilt);
      sac.scale.setScalar(Math.max(.3, puff) * up + .3 * (1 - up)); hat.rotation.set(.04 * Math.sin(t * .9), 0, .05 * Math.sin(t * .6) - .2 * w + (s.hurt || 0) * .2);
      arms.forEach(m => { m.p.rotation.set(0, -m.sd * .55, lerp(-.9, -.45 + .7 * w - .4 * h + .04 * breath + .25 * puffed, up)); });
      const blink = Math.max(0, Math.sin(t * .43 + 1) * 30 - 29), shut = Math.max(1 - smooth(up * 2 - .7), blink, (s.hurt || 0) * .6) * (1 - .5 * on);
      lids.forEach(l => { l.lid.rotation.set(l.sd * .6, 0, lerp(.75, -.5, shut)); });
      lamps.forEach((p, i) => { p.visible = ph < 3; p.rotation.set(.25 * Math.sin(t * 1.5 + i * 2), 0, .2 * Math.sin(t * 1.1 + i) - tilt); });
      drop.update(dt, ph); g2.visible = ph >= 2; g3.visible = ph >= 3; R.update();
      // The tongue: nothing until the strike, then out to the boat and across it.
      const len = lash * Math.min(2.4, a.dist + .3); tongue.visible = lash > .03; tongue.scale.set(Math.max(.01, len), 1, 1); tongue.rotation.y = -(a.yaw + (1 - lash) * -1.1 + lash * .35) - yaw;
      const beat = .5 + .5 * Math.sin(t * (2 + mad * 7)), glowv = up * (.6 + .3 * beat + .6 * on);
      K.tint(budMat, glowv, glowv * .85, glowv * .4); K.tint(eyeMat, 1, lerp(.72, .16, mad), lerp(.22, .06, mad)); K.tint(haloMat, .7 * glowv, .7 * glowv * lerp(.75, .3, mad), .2 * glowv); K.tint(glandMat, 1, .3 + .3 * beat, .08 + .1 * beat);
      K.tint(K.flat, 1, 1 - .16 * puffed, 1 - .34 * puffed); spores(t, up * (ph >= 3 ? 1 : ph === 2 ? .45 : 0));
      fx(dt, s, a, up, { at: [body.position.x, body.position.z] });
    };
  };

  // ---- The Pale Walker: a tall wader on four stilts, a crown of bone antlers hung with orange lights, a drooping head
  //      of many eyes, two scythe arms, a ragged veil. It sinks into a wide spider crouch when it is dying ----
  builders.palewalker = (K, group) => {
    const { T, pivot, rock, wedge, box, cyl, cone, orb, rnd } = K;
    const PALE = ['#a9cfe0', '#bfdcea', '#93bdd2'], DEEP = '#5f8fae', BONE = '#eef6fa', PINK = '#f0a08a';
    const root = pivot(group), rise = common(K, root, -2.5, 0), hitter = striker(), fx = effects(K, group, { color: '#bfe6ff', mote: '#ffb05a', r: 1.2 });
    const eyeMat = K.glow('#ff9a3a'), crackMat = K.glow('#ff7a2a'), haloMat = K.shine('#ff9a3a', .7), sporeMat = K.glow('#ffb05a');
    const R = K.rig(root), drop = K.shed(), on = b => { const o = { add: (...g) => { R.add(b, ...g); return o; } }; return o; }, pale = () => K.pick(PALE);
    const torso = pivot(root, 0, 1.45, 0), ot = on(R.bone(torso));
    ot.add(rock(.4, 2, .1), pale, 0, 0, 0, 0, 0, 0, [1.2, 1.25, .95]).add(rock(.3, 4, .15), PALE[2], -.2, .34, 0, 0, 0, 0, [1.2, .8, 1.1]).add(rock(.2, 5, .2), DEEP, 0, -.44, 0)
      .add(K.tube([[.12, .28, 0], [.4, .5, 0], [.62, .44, 0], [.72, .22, 0]], t => .16 - t * .06, 6), pale);
    for (let i = 0; i < 4; i++) ot.add(box(.5, .05, .8), DEEP, 0, -.26 + i * .16, 0, 0, 0, .1);
    // Antlers: three trees of bone with a light at every tip. Two of them are broken off in the fight.
    const stumps = [];
    const tree = (o, x, z, lean, sc, seed) => {
      const tips = [], grow = (p, dx, dy, dz, len, r, d) => { const q = [p[0] + dx * len, p[1] + dy * len, p[2] + dz * len], m = [(p[0] + q[0]) / 2 + dz * len * .12, (p[1] + q[1]) / 2 + len * .08, (p[2] + q[2]) / 2 - dx * len * .12]; R.layer(0); o.add(K.tube([p, m, q], t => r * (1 - t * .45), 5), BONE);
        if (d <= 0) { tips.push(q); return; } for (const s2 of [1, -1]) { const a = s2 * (.6 + .2 * hash(seed, d + s2)); grow(q, dx * Math.cos(a) - dz * Math.sin(a) * .8, dy * .9 + .25, dz * Math.cos(a) + dx * Math.sin(a) * .8 + s2 * .25 * lean, len * .74, r * .66, d - 1); } };
      grow([x, .3, z], -.2, .95, lean, .46 * sc, .1 * sc, 2);
      for (const q of tips) { R.layer(1); o.add(orb(.075 * sc, 6, 4), '#ffffff', q[0], q[1] + .03, q[2]); R.layer(3); K.halo(o, q[0], q[1] + .04, q[2], .07 * sc, .8); }
      R.layer(0);
    };
    tree(ot, -.2, 0, 0, 1.3, 1);
    const tb = pivot(torso, -.06, .34, .22), tc = pivot(torso, -.06, .34, -.22); tree(on(R.bone(drop.add(tb, 2, -.3, .8, .7, 2))), 0, 0, .7, 1.1, 2); tree(on(R.bone(drop.add(tc, 3, -.3, .8, -.7, 2))), 0, 0, -.7, 1.1, 3);
    const c2 = pivot(torso), c3 = pivot(torso), o2 = on(R.bone(c2)), o3 = on(R.bone(c3));
    R.layer(2); o2.add(rock(.07, 2, .3), '#ffffff', -.07, .38, .17).add(box(.04, .3, .05), '#ffffff', .2, .1, .2, .3, 0, .2).add(box(.04, .22, .05), '#ffffff', .26, -.1, .12, -.4, 0, 0);
    o3.add(rock(.07, 3, .3), '#ffffff', -.07, .38, -.17).add(box(.04, .3, .05), '#ffffff', .2, .1, -.2, -.3, 0, .2).add(box(.3, .04, .05), '#ffffff', -.1, .4, 0, 0, .5, 0).add(rock(.1, 4, .3), '#ffffff', .1, 0, -.22);
    // More eyes open along its neck as it is hurt.
    R.layer(1); [[.3, .58, .04], [.46, .56, -.04], [.6, .5, .05]].forEach(p => o2.add(orb(.04, 6, 4), '#ffffff', p[0], p[1], p[2])); [[.2, .42, .1], [.38, .6, -.06], [.54, .56, .06], [.08, .36, -.12]].forEach(p => o3.add(orb(.045, 6, 4), '#ffffff', p[0], p[1], p[2]));
    // Head: small, hung forward, eyes clustered on top where they are seen; a long bill.
    const head = pivot(torso, .72, .2, 0), oh = on(R.bone(head));
    R.layer(0); oh.add(rock(.26, 6, .1), pale, .04, .0, 0, 0, 0, 0, [1.3, .9, 1.05]).add(cone(.09, .62, 5), BONE, .4, -.2, 0, 0, 0, -2.1).add(cone(.05, .4, 4), PINK, .34, -.27, 0, 0, 0, -2.3);
    for (let i = 0; i < 9; i++) { const a = i * 2.4, r = .05 + (i % 3) * .065, sz = .05 + (i % 2) * .024; R.layer(1); oh.add(orb(sz, 6, 4), '#ffffff', .06 + Math.cos(a) * r, .2 - r * .3, Math.sin(a) * r * 1.3); }
    R.layer(3); K.halo(oh, .06, .28, 0, .14, .9); R.layer(0);
    const feel = []; for (let i = 0; i < 5; i++) { const p = pivot(head, -.08, .1, (i - 2) * .06), o = on(R.bone(p)), l = .26 + (i % 3) * .1; o.add(cyl(.008, .016, l, 4), PALE[1], 0, l / 2, 0).add(wedge(.12, .014, .06, .014, .02), PINK, 0, l + .04, 0, 0, 0, PI / 2); feel.push({ p, i }); }
    // The veil: ragged strips hung from its sides that swing as it walks.
    const veils = [1, -1].map(sd => { const p = pivot(torso, -.05, -.05, sd * .24), o = on(R.bone(p)); for (let i = 0; i < 5; i++) { const l = .5 + rnd() * .5; o.add(box(.09, l, .014), i % 2 ? DEEP : PALE[2], -.2 + i * .1, -l / 2, sd * i * .01, 0, 0, (i - 2) * .05); o.add(cone(.045, .1, 3), i % 2 ? DEEP : PALE[2], -.2 + i * .1 - (i - 2) * .05 * l, -l - .04, sd * i * .01, PI, 0, 0); } return p; });
    // Four stilt legs: thigh out to a plated knee, then a long shin down into the water, a finned ankle, a splayed foot.
    const legs = [];
    for (let i = 0; i < 4; i++) {
      const ang = PI / 4 + i * PI / 2, hip = pivot(torso, Math.cos(ang) * .16, -.2, Math.sin(ang) * .14), knee = pivot(hip, 0, -.8, 0), a = on(R.bone(hip)), b = on(R.bone(knee)), cr = pivot(knee), ocr = on(R.bone(cr));
      a.add(cyl(.08, .12, .8, 6), pale, 0, -.4, 0).add(box(.2, .07, .2), DEEP, 0, -.3, 0).add(box(.17, .07, .17), DEEP, 0, -.56, 0);
      b.add(rock(.16, i, .2), DEEP, 0, 0, 0).add(cone(.07, .3, 5), BONE, 0, .2, 0).add(cyl(.045, .085, 1.45, 6), pale, 0, -.72, 0).add(rock(.09, i + 3, .2), DEEP, 0, -.9, 0);
      for (const s2 of [1, -1]) b.add(wedge(.34, .03, .14, .02, .02), PALE[2], .0, -1.1, s2 * .07, 0, s2 * 1.57, -1.2);
      for (let k = 0; k < 3; k++) b.add(wedge(.36, .06, .1, .02, .03), PALE[2], 0, -1.45, 0, 0, k * 2.1, -.5);
      R.layer(2); ocr.add(box(.05, .6, .06), '#ffffff', .07, -.4, 0).add(box(.05, .36, .06), '#ffffff', -.06, -.75, .03, .2, 0, 0).add(rock(.1, i, .3), '#ffffff', 0, .12, 0); R.layer(0);
      legs.push({ hip, knee, cr, ang, i });
    }
    // Arms that end in scythes.
    const arms = [1, -1].map(sd => { const sh = pivot(torso, .1, .25, sd * .24), el = pivot(sh, 0, -.85, 0), a = on(R.bone(sh)), b = on(R.bone(el)); a.add(cyl(.045, .07, .85, 5), pale, 0, -.42, 0).add(rock(.1, 2, .2), DEEP, 0, -.85, 0); b.add(cyl(.035, .05, .9, 5), pale, 0, -.45, 0).add(wedge(.95, .05, .26, .02, .03), BONE, .34, -1.02, 0, 0, 0, -.5).add(wedge(.6, .03, .13, .016, .03), PINK, .2, -.94, 0, 0, 0, -.5); return { sh, el, sd }; });
    R.build([K.flat, eyeMat, crackMat, haloMat]);
    const spores = K.motes(group, 14, new T.OctahedronGeometry(.05), sporeMat), drift = K.vent(torso, [[-.1, .9, 0], [-.1, .6, .18], [-.3, 1.1, .2], [-.1, .6, -.18], [0, .9, -.3], [.3, .5, 0]], sporeMat, { n: 14, size: .04, rise: .9, spread: .4, speed: .3 });
    const LA = .8, LB = 1.45; let low = 0;
    return (dt, s) => {
      const up = rise(s), a = hitter(dt, s.attack), t = s.time, ph = s.phase | 0, w = a.wind * up, h = a.hit * up, on = Math.max(w, h), mad = ph >= 3 ? 1 : ph === 2 ? .5 : 0, face = -clamp(a.yaw, -1.5, 1.5), k = a.kind;
      low += ((ph >= 3 ? 1 : ph === 2 ? .3 : 0) - low) * Math.min(1, dt * 1.5);
      let lead = 0, best = 9; legs.forEach((l, i) => { const d = Math.abs(wrap(l.ang - a.yaw)); if (d < best) { best = d; lead = i; } }); const side = a.dz >= 0 ? 0 : 1;
      // The whole body commits: it rears up and back for a blow, then throws itself down at the target.
      const dirx = Math.cos(a.yaw), dirz = Math.sin(a.yaw), pace = clamp(Math.abs(s.pace || 0));
      const lift = k === 'slam' ? .42 * w - .5 * h : k === 'sweep' ? -.5 * on : k === 'rain' ? .4 * w - .25 * h : k ? .3 * w - .35 * h : 0;
      const push = k === 'slam' ? -.32 * w + .42 * h : k === 'sweep' ? -.1 * w + .25 * h : k === 'rain' ? -.2 * w + .1 * h : k ? -.22 * w + .3 * h : 0;
      const ty = 1.45 - .5 * low + .04 * Math.sin(t * .7) + lift, sx = dirx * push, sz = dirz * push, pitch = k === 'slam' ? .38 * w - .5 * h : k === 'rain' ? .42 * w - .3 * h : k === 'sweep' ? -.2 * on : k ? .28 * w - .35 * h : 0;
      torso.position.set(sx, ty, sz);
      torso.rotation.set(.03 * Math.sin(t * .5) + .07 * low * Math.sin(t * 2.3) - dirz * pitch * .6, k === 'sweep' ? face * .4 * on + (side ? -1 : 1) * (.9 * w - .8 * h) : k ? face * .4 * on : 0, .03 * Math.sin(t * .6) - .14 * low + dirx * pitch);
      legs.forEach((l, i) => {
        // the feet stay where they are: the knees climb past the body as it comes down
        const cx = Math.cos(l.ang), cz = Math.sin(l.ang), step = Math.max(0, Math.sin(t * (1.0 + 2.4 * pace) + (i % 2 ? PI : 0) + (i > 1 ? 1.2 : 0))) ** 6;
        let reach = 1.0 + .34 * low - (sx * cx + sz * cz), foot = -.25 + step * (.1 + .3 * pace), az = l.ang;
        if (k === 'slam' && i === lead) { az = l.ang + wrap(a.yaw - l.ang) * on; reach = lerp(lerp(reach, .75, w), clamp(a.dist - push, 1, 1.95), h); foot = lerp(lerp(foot, 1.7, w), -.3, h); }
        else if (k && k !== 'sweep' && i === (lead + 2) % 4) { reach += .15 * on; }
        const H = Math.max(.1, ty - .2 - foot), D = clamp(Math.hypot(reach, H), LB - LA + .03, LA + LB - .02), phi = Math.atan2(reach, H), out = phi + Math.acos(clamp((LA * LA + D * D - LB * LB) / (2 * LA * D), -1, 1));
        const sig = Math.atan2(D * Math.sin(phi) - LA * Math.sin(out), D * Math.cos(phi) - LA * Math.cos(out));
        l.hip.rotation.set(0, -az, out); l.knee.rotation.z = sig - out; l.cr.visible = ph >= 3;
      });
      arms.forEach((m, i) => {
        let z = .1 + .06 * Math.sin(t * .8 + i * 2) + .5 * low, e = .2 + .5 * low + .2 * low * Math.sin(t * 5 + i * 3), y = 0, out = .08 + .5 * low;
        if (k === 'sweep' && i === side) { z = lerp(z, 1.35, on); e = lerp(e, .1, on); y = lerp(0, -a.yaw + (i ? -1 : 1) * (1.7 * w - 1.2 * h), on); out += .5 * w; }
        else if (k === 'slam' || k === 'rain') { z += 2.3 * w - 1.6 * h; out += .7 * w; e -= .2 * w; } else if (k) { z += 1.2 * w + .6 * h; out += .5 * w; }
        m.sh.rotation.set(-m.sd * out, y, z); m.el.rotation.z = e;
      });
      head.rotation.set(.12 * low * Math.sin(t * 3.1), lerp(.4 * Math.sin(t * .3), face * .8, on), -.3 + .1 * Math.sin(t * .5) + (k === 'rain' ? 1.0 * w - .2 * h : 0) - (k === 'slam' ? .3 * on : 0));
      feel.forEach(f => { f.p.rotation.set((f.i - 2) * (.22 + (k === 'rain' ? .3 * on : 0)) + .08 * Math.sin(t * 1.3 + f.i), 0, .5 + .15 * Math.sin(t + f.i) - (k === 'rain' ? .6 * w : 0)); });
      veils.forEach((p, i) => { p.rotation.set((i ? -1 : 1) * (.12 + .1 * Math.sin(t * 1.1 + i)), 0, .12 * Math.sin(t * .9 + i * 2) - torso.rotation.z); });
      drop.update(dt, ph); c2.visible = ph >= 2; c3.visible = ph >= 3; R.update();
      const beat = .5 + .5 * Math.sin(t * (2.6 + mad * 7)), e = up * (.7 + .3 * beat + .6 * on); K.tint(eyeMat, Math.max(e, .3), Math.max(e * lerp(.6, .16, mad), .36 * (1 - up)), Math.max(e * lerp(.22, .06, mad), .4 * (1 - up))); K.tint(haloMat, .7 * e, .7 * e * lerp(.6, .2, mad), .14 * e); K.tint(crackMat, 1, .3 + .25 * beat, .06);
      drift(t, up * (ph >= 3 ? 1 : ph === 2 ? .45 : .15));
      const fly = k === 'rain' && a.after >= -.2 && a.after < 1.1;
      for (let i = 0; i < 14; i++) { const u = fly ? clamp((a.after + .2 - i * .03) / .9) : 0, an = i * 2.4, r = .08 + (i % 5) * .08; if (u > 0 && u < 1) spores.set(i, lerp(.4, a.dx + Math.cos(an) * r, u), lerp(2.4, 0, u * u), lerp(0, a.dz + Math.sin(an) * r, u), 1); else spores.set(i, 0, -9, 0, 0); }
      spores.done(); fx(dt, s, a, up);
    };
  };

  // ---- Frostwing: a leviathan like a living iceberg. A horned head, a ridge of ice spires with a ship frozen into it,
  //      two great ribbed wings of thin ice lit by an aurora. The wings shatter and the back splits open as it dies ----
  builders.frostwing = (K, group) => {
    const { T, pivot, rock, wedge, box, cyl, cone, orb, rnd } = K;
    const ICE = ['#dff1fa', '#c4e2f2', '#a9d2ea', '#f4fbff'], DEEP = '#5f9cc4', SHADE = '#3a6c98', WOOD = '#6a4a34';
    const root = pivot(group), rise = common(K, root, -.34, .02), hitter = striker(), body = pivot(root), fx = effects(K, group, { color: '#b9a4ff', r: 1.5, beam: '#e4d8ff', rage: '#ff3d8a', mote: '#e6f0ff' });
    const glowMat = K.glow('#b48cff'), crackMat = K.glow('#ff5aa0'), haloMat = K.shine('#b48cff', .7), shardMat = K.glow('#e6f8ff');
    const film = K.solid(new T.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: .76, side: T.DoubleSide, depthWrite: false }));
    const R = K.rig(root), drop = K.shed(), on = b => { const o = { add: (...g) => { R.add(b, ...g); return o; } }; return o; }, ice = () => K.pick(ICE);
    const ob = on(R.bone(body));
    ob.add(rock(.42, 2, .1, 2), n => n.y < -.2 ? DEEP : ice(), -.1, -.06, 0, 0, 0, 0, [2.0, .62, .95]).add(rock(.3, 5, .12), n => n.y < -.1 ? DEEP : ice(), -.75, -.04, 0, 0, 0, 0, [1.6, .6, .8]);
    for (const sd of [1, -1]) for (let i = 0; i < 5; i++) ob.add(wedge(.3, .05, .16, .03, .1), i % 2 ? SHADE : DEEP, .5 - i * .28, .1, sd * .33, sd * .5, 0, 0);
    // The ridge: five big spires. Two are knocked off in the fight and leave a lit core behind.
    const SP = [[.42, .46, .12], [.14, .7, .16], [-.2, .95, .2], [-.52, .62, .15], [-.8, .4, .11]], c2 = pivot(body), c3 = pivot(body), o2 = on(R.bone(c2)), o3 = on(R.bone(c3));
    SP.forEach((p, i) => {
      const lost = i === 1 ? 2 : i === 2 ? 3 : 0, sp = pivot(body, p[0], .12, (i % 2 ? -.05 : .05)), o = on(R.bone(lost ? drop.add(sp, lost, -.4, 1.1, i === 1 ? .8 : -.8, 2) : sp));
      o.add(cone(p[2], p[1], 5), ice, 0, p[1] / 2, 0, 0, i * 1.3, -.12).add(cone(p[2] * .6, p[1] * .6, 4), ICE[3], .1, p[1] * .28, p[2] * .7, .3, 0, -.3).add(cone(p[2] * .55, p[1] * .5, 4), ICE[2], -.08, p[1] * .22, -p[2] * .8, -.35, 0, .2);
      if (lost) { R.layer(4); (lost === 2 ? o2 : o3).add(rock(p[2] * 1.1, i, .3), '#ffffff', p[0], .2, 0, 0, 0, 0, [1.2, .6, 1.2]); R.layer(3); K.halo(lost === 2 ? o2 : o3, p[0], .26, 0, .07, .8); R.layer(0); }
    });
    // The back splits from neck to tail.
    R.layer(4); for (let i = 0; i < 9; i++) o3.add(box(.2, .03, .07), '#ffffff', .62 - i * .17, .2 - Math.abs(i - 3.5) * .012, (i % 2 ? .07 : -.07) + (i % 3) * .03, 0, (i % 2 ? .7 : -.7), 0); for (let i = 0; i < 4; i++) o2.add(box(.16, .03, .06), '#ffffff', .3 - i * .13, .2, .18 + (i % 2) * .08, 0, (i % 2 ? .8 : -.5), 0); R.layer(0);
    // A ship caught in the ice, for size.
    ob.add(box(.36, .07, .11), WOOD, -.36, .2, .3, .3, .4, .25).add(cyl(.012, .012, .3, 4), WOOD, -.36, .34, .28, .3, 0, .25).add(box(.2, .012, .012), WOOD, -.38, .42, .26, .3, .4, .25).add(rock(.1, 7, .3), ICE[3], -.3, .17, .36, 0, 0, 0, [1.6, .6, 1]);
    // Tail.
    const tail = pivot(body, -1.15, -.02, 0), otl = on(R.bone(tail));
    otl.add(wedge(.5, .2, .3, .06, .1), ice, -.2, 0, 0, 0, PI, 0); for (let k = 0; k < 5; k++) otl.add(wedge(.62, .03, .26, .012, .04), K.pick([ICE[1], ICE[2]]), -.68, 0, (k - 2) * .16, 0, PI + (k - 2) * .34, (k % 2 ? .1 : -.06));
    // Head: a long skull, two swept horns, icicle teeth, lit eyes.
    const neck = pivot(body, .62, .04, 0), oh = on(R.bone(neck)), jaw = pivot(neck, .42, -.07, 0), oj = on(R.bone(jaw)), maw = pivot(neck), om = on(R.bone(maw));
    neck.scale.setScalar(1.3); oh.add(wedge(.6, .34, .46, .24, .3), DEEP, .24, 0, 0).add(wedge(.56, .22, .32, .07, .1), ICE[2], .76, .0, 0).add(wedge(.5, .07, .44, .04, .2), SHADE, .5, .14, 0, 0, 0, -.1).add(rock(.2, 3, .12), ICE[1], .0, .1, 0, 0, 0, 0, [1.3, .8, 1.2]);
    for (let i = 0; i < 5; i++) oh.add(cone(.05 - i * .005, .16 - i * .02, 4), ICE[3], .9 - i * .13, .1 + i * .02, 0, 0, 0, .5);
    for (const sd of [1, -1]) {
      oh.add(cone(.085, .7, 5), ICE[3], -.04, .3, sd * .32, sd * .55, 0, 1.0).add(cone(.05, .36, 4), ICE[2], .16, .22, sd * .3, sd * .9, 0, .5);
      for (let q = 0; q < 4; q++) oh.add(cone(.028, .13, 4), ICE[3], .56 + q * .11, -.1, sd * (.13 - q * .024), PI, 0, 0);
      R.layer(1); oh.add(orb(.08, 6, 4), '#ffffff', .46, .13, sd * .2, 0, 0, 0, [1.6, .7, .8]); R.layer(3); K.halo(oh, .46, .17, sd * .21, .08, 1); R.layer(0);
      for (let q = 0; q < 3; q++) oj.add(cone(.024, .1, 4), ICE[3], .2 + q * .12, .05, sd * (.1 - q * .02));
    }
    oj.add(wedge(.56, .07, .28, .03, .08), DEEP, .28, 0, 0); R.layer(1); om.add(orb(.09, 6, 4), '#ffffff', .62, -.04, 0, 0, 0, 0, [1.8, .6, 1]); R.layer(3); K.halo(om, .7, -.02, 0, .12, 1); R.layer(0);
    // Wings: six ribs fanned from a shoulder, thin ice between them in two rows so the outer row can break away first.
    const wing = (sd, wi) => {
      const p = pivot(body, .12, .12, sd * .3), o = on(R.bone(p)), inner = pivot(p), outer = pivot(p), oi = on(R.bone(drop.add(inner, wi ? 3 : 9, -.2, .9, sd * .9, 1.4))), oo = on(R.bone(drop.add(outer, wi ? 2 : 3, .1, 1.1, sd * 1.2, 1.6))), n = 6, tips = [], mids = [], tin = [], tout = [];
      for (let i = 0; i < n; i++) {
        const f = i / (n - 1), an = .2 + f * 2.15, l = 1.02 + .46 * Math.sin(f * PI) - f * .12, cx = Math.cos(an), cz = sd * Math.sin(an), up = .1 * Math.sin(f * PI);
        tips.push([cx * l, up, cz * l]); mids.push([cx * l * .52, up * .5, cz * l * .52]);
        o.add(wedge(l, .09, .1, .025, .03), i % 2 ? ICE[0] : ICE[2], cx * l / 2, up / 2, cz * l / 2, 0, -sd * an, 0).add(cone(.045, .22, 4), ICE[3], cx * (l + .08), up, cz * (l + .08), 0, -sd * an, -PI / 2).add(rock(.07, i, .3), ICE[3], cx * l * .5, up * .5 + .03, cz * l * .5);
        R.layer(1); o.add(box(l * .84, .016, .03), '#ffffff', cx * l * .46, up / 2 + .052, cz * l * .46, 0, -sd * an, 0); R.layer(0);
      }
      for (let i = 0; i < n - 1; i++) { const a = tips[i], b = tips[i + 1], ma = mids[i], mb = mids[i + 1], sag = [(a[0] + b[0]) * .46, -.02, (a[2] + b[2]) * .46]; tin.push([[0, 0, 0], ma, mb]); tout.push([ma, a, sag], [ma, sag, mb], [mb, sag, b]); }
      R.layer(2); oi.add(K.sheet(tin, true), () => K.pick([ICE[1], ICE[2], DEEP]), 0, 0, 0, 0, 0, 0, 1, .1); oo.add(K.sheet(tout, true), () => K.pick([ICE[0], ICE[1], ICE[2]]), 0, 0, 0, 0, 0, 0, 1, .1); R.layer(0);
      return { p, sd };
    };
    const wings = [wing(1, 0), wing(-1, 1)];
    R.build([K.flat, glowMat, film, haloMat, crackMat]);
    const shards = K.motes(group, 12, new T.ConeGeometry(.045, .22, 4), shardMat), ringOf = K.motes(group, 10, new T.OctahedronGeometry(.07), shardMat), tmp = new T.Vector3(), mouth = [0, 0, 0];
    const mist = K.vent(body, [[.14, .3, 0], [-.2, .3, 0], [.4, .2, .1], [-.5, .25, -.1]], shardMat, { n: 12, size: .035, rise: .8, spread: .3, speed: .4 });
    let rage = 0;
    return (dt, s) => {
      const up = rise(s), a = hitter(dt, s.attack), t = s.time, ph = s.phase | 0, w = a.wind * up, h = a.hit * up, on = Math.max(w, h), mad = ph >= 3 ? 1 : ph === 2 ? .5 : 0, face = -clamp(a.yaw, -1.2, 1.2), k = a.kind;
      rage += ((ph >= 3 ? 1 : 0) - rage) * Math.min(1, dt * 1.5);
      let lift = .42 + .16 * Math.sin(t * (1.1 + rage * 2.5)) + .4 * rage, sweep = -.25 * rage, surge = 0, nod = .2 + .05 * Math.sin(t * .6) + .3 * rage, open = .06 + .25 * rage * (.5 + .5 * Math.sin(t * 3.3)), tilt = .02 * Math.sin(t * .7) + .1 * rage, heave = 0;
      // Every attack is thrown with the whole animal: it draws back and rears, then drives forward.
      if (k === 'charge') { lift += .75 * w - .7 * h; sweep = -.5 * w + 1.0 * h; surge = -.34 * w + .7 * h; nod += -.35 * w - .3 * h; tilt += .22 * w - .16 * h; open = .2 * w + .7 * h; heave = .12 * w; }
      else if (k === 'beam') { nod += .75 * w - .4 * h; open = .45 * w + .95 * h; lift += .5 * w + .2 * h; surge = -.2 * w - .12 * h; tilt += .2 * w - .06 * h; sweep = -.3 * w; }
      else if (k === 'rain') { lift += 1.0 * w - 1.0 * h; tilt += .26 * w - .1 * h; nod += .5 * w; open = .5 * w; heave = .16 * w - .08 * h; }
      else if (k) { lift += .7 * w - .8 * h; tilt += .18 * w - .12 * h; nod += .3 * w - .2 * h; open = .4 * on; heave = .1 * w - .06 * h; surge = -.12 * w + .16 * h; }
      const yaw = k === 'charge' || k === 'beam' ? face * on : k ? face * .5 * on : 0, cy = Math.cos(a.yaw), sy = Math.sin(a.yaw);
      body.position.set(cy * surge, heave + .03 * rage, sy * surge); body.rotation.set(.05 * rage * Math.sin(t * 2.7), yaw, tilt);
      wings.forEach(m => { m.p.rotation.set(-m.sd * lerp(-.06, lift, up), m.sd * (sweep + (1 - up) * .7), 0); });
      tail.rotation.set(0, .3 * Math.sin(t * (.8 + rage * 1.5)) + (k === 'charge' ? .5 * Math.sin(t * 14) * h : 0), -.1 - tilt * .8);
      neck.rotation.set(0, lerp(.2 * Math.sin(t * .4), 0, on), lerp(-.15, nod, up)); jaw.rotation.z = -open; maw.visible = open > .3;
      drop.update(dt, ph); c2.visible = ph >= 2; c3.visible = ph >= 3; R.update();
      const beat = .5 + .5 * Math.sin(t * (2.1 + mad * 8)), g = Math.max(.16, up * (.55 + .3 * beat + .7 * on + .3 * mad));
      K.tint(glowMat, g * lerp(.62, 1, mad), g * lerp(.5, .2, mad), g * lerp(1, .5, mad)); K.tint(haloMat, .7 * g * lerp(.62, 1, mad), .7 * g * lerp(.5, .2, mad), .7 * g * lerp(1, .5, mad)); K.tint(crackMat, 1, .3 + .3 * beat, .55 + .2 * beat);
      neck.updateWorldMatrix(true, false); tmp.set(.95, -.03, 0); neck.localToWorld(tmp); group.worldToLocal(tmp); mouth[0] = tmp.x; mouth[1] = tmp.y; mouth[2] = tmp.z;
      const fly = k === 'rain' && a.after >= 0 && a.after < 1.0;
      for (let i = 0; i < 12; i++) { const u = fly ? clamp((a.after - i * .04) / .5) : 0, an = i * 2.4, r = .08 + (i % 4) * .1; if (u > 0 && u < 1) shards.set(i, a.dx + Math.cos(an) * r, lerp(1.6, 0, u), a.dz + Math.sin(an) * r, 1.3); else shards.set(i, 0, -9, 0, 0); }
      shards.done();
      // Broken ice keeps circling it once the first wing has gone.
      const cnt = ph >= 3 ? 10 : ph === 2 ? 5 : 0; for (let i = 0; i < 10; i++) { const an = i * TAU / 10 + t * (.5 + mad), r = 1.25 + .12 * Math.sin(t * 1.3 + i * 2); if (i < cnt) ringOf.set(i, Math.cos(an) * r, .45 + .2 * Math.sin(t * 1.7 + i), Math.sin(an) * r, up * (.8 + .5 * hash(i, 2))); else ringOf.set(i, 0, -9, 0, 0); }
      ringOf.done(); mist(t, up * (ph >= 3 ? 1 : ph === 2 ? .5 : 0));
      fx(dt, s, a, up, { mouth, beamW: .16 });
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
