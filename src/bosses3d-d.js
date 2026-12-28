// Hushwater: four more bosses, added to HushBosses without touching the other boss files. Load this after bosses3d.js
// (and after bosses3d-b.js / bosses3d-c.js when they are there): it wraps whatever HushBosses.has / build are at that
// moment and adds its ids to kinds.
//   wreckbearer    The Wreckbearer     sweep, rain, slam
//   hulkclaw       Hulkclaw            charge, spit, ring
//   tidepaladin    The Tide Paladin    sweep, charge, slam
//   lanternwarden  The Lantern Warden  charge, beam, whirl
// Same contract as bosses3d.js: build(T, id, seed, { material }) -> { group, radius, kind, update(dt, s), dispose() }, the
// body in its own units (Y up, facing +X, water at y = 0, about 1 unit from the middle to the edge of its footprint; the
// two that stand are taller than that), s = { time, awake, hp, phase, hurt, pace, turn, attack: { kind, t, warn, live, dx, dz } }.
// At hp 0 a body keels over and goes down. HushBosses.info[id] = { name, title, attacks } for these four.
(() => {
  'use strict';
  if (!globalThis.HushBosses) return;
  // ---- the kit, as in bosses3d.js (which keeps it private) ----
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

  // ---- what these four share (as in bosses3d-c.js) ----
  // The shapes attacks draw on the water, kept to one draw call each and only shown while they are needed: a lit ring
  // under the body (always), the shock ring, the whirlpool with its wall, the beam, the sheets of water on rising.
  function effects(K, group, o = {}) {
    const T = K.T, col = o.color || '#9fe8ff', R = o.r || 1.35;
    const fade = (g, fn) => { const p = g.attributes.position, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const v = clamp(fn(p.getX(i), p.getY(i), p.getZ(i), i)); c[i * 3] = c[i * 3 + 1] = c[i * 3 + 2] = v; } g.setAttribute('color', new T.BufferAttribute(c, 3)); return g; };
    const join = list => { const pos = [], c = []; for (const g0 of list) { const g = g0.index ? g0.toNonIndexed() : g0, p = g.attributes.position.array, k = g.attributes.color.array; for (let i = 0; i < p.length; i++) { pos.push(p[i]); c.push(k[i]); } if (g !== g0) g.dispose(); g0.dispose(); } const g = K.keep(new T.BufferGeometry()); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); return g; };
    const lay = g => { g.rotateX(-PI / 2); return g; };
    const mk = (g, m, y = 0) => { const mesh = new T.Mesh(g, m); mesh.position.y = y; mesh.frustumCulled = false; mesh.renderOrder = 6; mesh.visible = false; group.add(mesh); return mesh; };
    const auraMat = K.light(col), ringMat = K.light(o.ring || '#ffffff'), whirlMat = K.light(o.whirl || '#d8f6ff'), sheetMat = K.light('#e8f8ff'), beamMat = K.light(o.beam || col);
    const aura = mk(join([
      lay(fade(new T.RingGeometry(.08, 1, 40, 4), (x, y) => clamp((Math.hypot(x, y) - .08) / .92) ** 2.5 * Math.sin(clamp((Math.hypot(x, y) - .08) / .92) * PI) * .7)),
      lay(fade(new T.RingGeometry(.9, .97, 72, 1), (x, y, z, i) => (i % 73) % 6 < 4 ? .8 : 0)), lay(fade(new T.RingGeometry(.6, .63, 48, 1), (x, y, z, i) => (i % 49) % 4 < 2 ? .5 : 0))]), auraMat, .014);
    const shock = mk(join([lay(fade(new T.RingGeometry(.72, 1, 48, 3), (x, y) => ((Math.hypot(x, y) - .72) / .28) ** 2))]), ringMat, .03);
    const wg = fade(new T.CylinderGeometry(1, .7, .34, 30, 2, true), (x, y, z, i) => (hash(i % 31, 3) > .45 ? 1 : .15) * (.17 - y) / .34); wg.translate(0, .17, 0);
    const whirl = mk(join([lay(fade(new T.RingGeometry(.08, 1, 54, 7), (x, y) => { const r = Math.hypot(x, y), a = Math.atan2(y, x); return Math.max(0, Math.sin(a * 3 + r * 11)) ** 2 * (1 - r) * 1.6; })), wg]), whirlMat, .035);
    const sheets = mk(join([fade(new T.CylinderGeometry(.72, .92, .8, 26, 2, true), (x, y, z, i) => (hash(i % 27, 7) > .4 ? 1 : .1) * (y + .4) / .8)]), sheetMat, .36);
    const bg = new T.CylinderGeometry(.55, 1, 1, 8, 1, true); bg.translate(0, .5, 0); bg.rotateZ(-PI / 2); const bc = bg.clone(); bc.scale(1, .4, .4);
    const beam = mk(join([fade(bg, x => .3 + .5 * x), fade(bc, () => 1)]), beamMat);
    const calm = new T.Color(col), calmRing = new T.Color(o.ring || '#ffffff'), rage = new T.Color(o.rage || '#ff4a26');
    let spin = 0, turn = 0, lastPh = 1, burst = 9;
    // f is the frame from stage(); x = { at: [x, z] for ring and whirl, mouth: [x, y, z] for a beam, targetY, beamW, quiet }
    return (dt, s, f, x = {}) => {
      const t = f.t, a = f.a, up = f.up, mad = f.mad, w = f.w, h = f.h, on = f.on, hurt = s.hurt || 0, k = a.kind;
      if (f.ph > lastPh) burst = 0; lastPh = f.ph; burst += dt; turn += dt * (1 + mad * 3);
      auraMat.color.copy(calm).lerp(rage, mad * .9);
      const glowing = up * (.16 + (.05 + .12 * mad) * Math.sin(t * (2.1 + mad * 5)) + .45 * w + .3 * h + .3 * mad + .4 * hurt);
      aura.visible = glowing > .01; auraMat.opacity = glowing; aura.scale.setScalar(R * (1 + .04 * Math.sin(t * 1.3))); aura.rotation.y = turn * .12;
      const rising = Math.sin(clamp(s.awake === undefined ? 1 : s.awake) * PI) * (1 - f.dead); sheets.visible = rising > .03; sheetMat.opacity = rising * .32; sheets.rotation.y = t * 2.6; sheets.scale.set(R * .72, .5 + rising * .9, R * .72); sheets.position.y = .2 + rising * .25;
      const at = x.at || [0, 0], after = a.after;
      if (k === 'ring' && !x.quiet && (w > .02 || (after >= 0 && after < .75))) { shock.visible = true; ringMat.color.copy(calmRing); shock.position.set(at[0], .03, at[1]); if (after < 0) { shock.scale.setScalar(R * lerp(1.9, .55, w)); ringMat.opacity = .25 * w; } else { const u = after / .75; shock.scale.setScalar(R * lerp(.35, 2.1, Math.sqrt(u))); ringMat.opacity = (1 - u) * .6 * up; } }
      else if (burst < .9) { const u = burst / .9; shock.visible = true; ringMat.color.copy(rage); shock.position.set(0, .03, 0); shock.scale.setScalar(R * lerp(.3, 2.4, Math.sqrt(u))); ringMat.opacity = (1 - u) * .85 * up; }
      else shock.visible = false;
      const wh = k === 'whirl' ? on : 0; spin += dt * (1.5 + 11 * wh); whirl.visible = wh > .02; whirlMat.opacity = .14 * w + .3 * h; whirl.rotation.y = spin; const ws = R * (.9 + .45 * on); whirl.scale.set(ws, ws * (.6 + h), ws); whirl.position.set(at[0], .035, at[1]);
      const m = x.mouth, bm = k === 'beam' && m ? on : 0; beam.visible = bm > .02;
      if (bm > .02) { const ty = x.targetY || 0, dx = a.dx - m[0], dz = a.dz - m[2], dy = ty - m[1], flat = Math.hypot(dx, dz), len = (Math.hypot(flat, dy) + .5) * (h > .05 ? 1 : .9), wd = (x.beamW || .11) * (.12 * w * (.6 + .4 * Math.sin(t * 40)) + h * (1 + .12 * Math.sin(t * 50)));
        beam.position.set(m[0], m[1], m[2]); beam.rotation.set(0, -Math.atan2(dz, dx), Math.atan2(dy, flat)); beam.scale.set(len, wd, wd); beamMat.opacity = .5 * w + .95 * h; }
    };
  }

  // One body's stage: root, sleep and waking, the attack clock, rage, and going down at the end.
  //   o = { sleep (y while asleep), wake, keel (how far it rolls over dying), fx: options for effects }
  function stage(K, group, o) {
    const root = K.pivot(group), rise = common(K, root, o.sleep, o.wake || 0), hitter = striker(), fx = effects(K, group, o.fx || {}), f = { up: 0, a: null, t: 0, ph: 1, w: 0, h: 0, on: 0, mad: 0, rage: 0, dead: 0, k: null, beat: 0, cy: 1, sy: 0, face: 0 };
    return { root, fx, frame(dt, s) {
      const up = rise(s), a = hitter(dt, s.attack), ph = s.phase | 0, gone = s.hp !== undefined && s.hp <= 0 ? 1 : 0;
      f.dead += (gone - f.dead) * Math.min(1, dt * .8); if (f.dead < .002) f.dead = 0; f.rage += ((ph >= 3 ? 1 : 0) - f.rage) * Math.min(1, dt * 1.5);
      const d = smooth(f.dead); root.position.y += (o.sleep - (o.wake || 0)) * 1.25 * d * d; root.rotation.set(d * (o.list === undefined ? .25 : o.list), 0, d * (o.keel === undefined ? .6 : o.keel));
      f.up = up * (1 - f.dead); f.a = a; f.t = s.time || 0; f.ph = ph; f.w = a.wind * f.up; f.h = a.hit * f.up; f.on = Math.max(f.w, f.h); f.mad = ph >= 3 ? 1 : ph === 2 ? .5 : 0; f.k = a.kind;
      f.beat = .5 + .5 * Math.sin(f.t * (2.2 + f.mad * 8)); f.cy = Math.cos(a.yaw); f.sy = Math.sin(a.yaw); f.face = -clamp(a.yaw, -1.2, 1.2);
      return f;
    } };
  }
  // Small helpers on top of the kit.
  const tools = K => {
    const T = K.T, c2 = new T.Color(), v2 = (x, y) => new T.Vector2(x, y);
    return {
      // Pieces go to a bone through this: on(R, bone).add(geometry, colour, x, y, z, rx, ry, rz, scale, jitter)
      on: (R, b) => { const o = { add: (...g) => { R.add(b, ...g); return o; } }; return o; },
      // A turned shape: profile is [[radius, y], ...] from the bottom up.
      lathe: (profile, segs = 10, step = 0) => { const pts = []; profile.forEach((p, i) => { if (i && step) { const q = profile[i - 1], n = Math.max(1, Math.round(Math.hypot(p[0] - q[0], p[1] - q[1]) / step)); for (let k = 1; k < n; k++) pts.push(v2(Math.max(.0001, lerp(q[0], p[0], k / n)), lerp(q[1], p[1], k / n))); } pts.push(v2(Math.max(.0001, p[0]), p[1])); }); return new T.LatheGeometry(pts, segs); },
      // Flat graphic bands along an axis of the piece ('x', 'y', 'z') or round it ('a'): colours in turn, every `step`.
      bands: (colours, step, axis = 'y', off = 0) => (n, m) => { const v = axis === 'a' ? Math.atan2(m.z, m.x) / TAU + .5 : m[axis]; return colours[((Math.floor((v + off) / step) % colours.length) + colours.length) % colours.length]; },
      // A cheap soft light: two faint crossed discs (a third of the triangles of the kit's halo).
      lamp: (b, x, y, z, r, k = 1, segs = 8, rings = 2) => {
        const Rr = r * 3.4, fall = (n, m) => { const f = k * .6 * (1 - Math.min(1, Math.hypot(m.x - x, m.y - y, m.z - z) / Rr)) ** 1.6; return '#' + c2.setRGB(f, f, f, T.SRGBColorSpace).getHexString(); };
        b.add(new T.RingGeometry(.001, Rr, segs, rings), fall, x, y, z, -PI / 2, 0, 0, 1, 0); b.add(new T.RingGeometry(.001, Rr, segs, rings), fall, x, y, z, 0, PI / 2, 0, 1, 0); return b;
      },
      // A wreck for scale: a broken hull with ribs and a stump of mast, about .34 long (the player's boat is .58).
      wreck: (b, x, y, z, ry = 0, rz = 0, s = 1, wood = '#5b4330', wood2 = '#7a5a3e') => {
        const c = Math.cos(ry), sn = Math.sin(ry), P = (u, v, w) => [x + (c * u + sn * w) * s, y + v * s, z + (-sn * u + c * w) * s];
        b.add(K.wedge(.34, .07, .1, .05, .03), wood, ...P(0, .03, 0), 0, ry, rz, s).add(K.box(.2, .012, .11), wood2, ...P(-.04, .07, 0), 0, ry, rz, s).add(K.cyl(.008, .011, .24, 4), wood, ...P(-.02, .18, 0), 0, ry, rz + .25, s).add(K.box(.012, .012, .15), wood2, ...P(-.05, .24, 0), 0, ry, rz + .25, s);
        for (let i = 0; i < 3; i++) b.add(K.box(.012, .06, .12), wood2, ...P(-.12 + i * .07, .05, 0), 0, ry, rz, s);
        return b;
      },
      // Where a point of a part is, in the body's group (for beams and anything thrown).
      spot: (() => { const v = new T.Vector3(); return (part, x, y, z, group, out) => { part.updateWorldMatrix(true, false); v.set(x, y, z); part.localToWorld(v); group.worldToLocal(v); out[0] = v.x; out[1] = v.y; out[2] = v.z; return out; }; })(),
    };
  };
  // Things thrown at a place: n motes that rise from `from` and come down round the target during the first second after
  // the warning. Call each frame; returns nothing. from is [x, y, z] or a function of i.
  const volley = (m, n, f, from, peak = 1.5, spread = .3, size = 1) => {
    const a = f.a, fly = a.after >= -.25 && a.after < 1.1;
    for (let i = 0; i < n; i++) {
      const u = fly ? clamp((a.after + .25 - i * .035) / .55) : 0;
      if (u > 0 && u < 1) { const p = typeof from === 'function' ? from(i) : from, an = i * 2.4, r = spread * (.25 + .75 * hash(i, 7)), tx = a.dx + Math.cos(an) * r, tz = a.dz + Math.sin(an) * r; m.set(i, lerp(p[0], tx, u), lerp(p[1], 0, u) + Math.sin(u * PI) * peak, lerp(p[2], tz, u), size * (.7 + .6 * hash(i, 3))); }
      else m.set(i, 0, -9, 0, 0);
    }
    m.done();
  };

  const builders = {}, info = {};

  // ---- small things these four share ----
  // A chain laid through points: flat links, every other one turned on edge.
  const chain = (K, o, pts, sz = 1, c = '#2a3038') => {
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1], dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], l = Math.hypot(dx, dy, dz);
      o.add(i % 2 ? K.box(l * 1.3, .055 * sz, .022 * sz) : K.box(l * 1.3, .022 * sz, .055 * sz), c, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, 0, -Math.atan2(dz, dx), Math.atan2(dy, Math.hypot(dx, dz)));
    }
  };
  // Torn canvas hung from a yard that lies along z: strips of uneven length.
  const rags = (K, o, x, y, z, wide, drop, n, cols) => {
    for (let i = 0; i < n; i++) { const l = drop * (.45 + .6 * hash(i + x * 7, n + y * 3)), w = wide / n; o.add(K.box(.012, l, w * 1.04), cols[i % cols.length], x + (hash(i, 2) - .5) * .02, y - l / 2, z + (i - (n - 1) / 2) * w, 0, 0, (hash(i, 5) - .5) * .16); }
  };
  // A ship's hull: a box in bands that narrows to the bow (+x) and lifts there.
  const hull = (T, l, h, w, nx, ny, pinch = .15, lift = .1, pow = 2) => {
    const g = new T.BoxGeometry(l, h, w, nx, ny, 1), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const t = p.getX(i) / l + .5, q = Math.pow(t, pow), low = p.getY(i) < -h * .2 ? .78 : 1; p.setZ(i, p.getZ(i) * lerp(1, pinch, q) * low); p.setY(i, p.getY(i) + lift * q); }
    return g;
  };

  // ---- The Wreckbearer: a pale drowned giant wading chest-deep with a broken galleon chained across his shoulders:
  //      torn black sails, gun ports lit teal, a figurehead. A captain's hat over a beard of feelers, and in his right
  //      fist a chain with a double anchor-blade on the end of it. Asleep, only the tilted wreck stands out of the sea ----
  info.wreckbearer = { name: 'The Wreckbearer', title: 'Captain of the Carried Wreck', attacks: ['sweep', 'rain', 'slam'] };
  builders.wreckbearer = (K, group) => {
    const { T, pivot, rock, wedge, box, cyl, cone, orb, rnd } = K, X = tools(K);
    const PALE = '#d3dde8', SHADE = '#93a8c0', DEEP = '#5d7391', DARK = '#11161d', IRON = '#2b323b', EDGE = '#9aa7b3', WOOD = '#6e5238', WOOD2 = '#8d6c49', WOOD3 = '#3d2c20', SAIL = '#1a1c24', SAIL2 = '#2d303c', BONE = '#ece6d2', FEEL = '#e9f1f6', FEEL2 = '#a9c6d2';
    const st = stage(K, group, { sleep: -1.02, keel: .5, list: .2, fx: { color: '#5ff0e0', r: 1.55, rage: '#c8fff6' } }), root = st.root;
    const all = pivot(root), torso = pivot(all), headP = pivot(torso, .2, .6, 0);
    const glowMat = K.glow('#5ff0e0'), haloMat = K.shine('#5ff0e0', .8), shotMat = K.glow('#b4fff2');
    const R = K.rig(root), drop = K.shed(), on = p => X.on(R, R.bone(p)), ot = on(torso), oh = on(headP);
    const skinC = (n, m) => n.y > .35 ? PALE : n.y < -.3 ? DEEP : n.x > .15 ? PALE : SHADE;
    // Trunk: a barrel chest that goes on down into the sea, slabs for a breast, heavy shoulders, a rag of a coat collar.
    ot.add(X.lathe([[.4, -1.5], [.44, -.6], [.5, -.12], [.62, .22], [.58, .44], [.34, .56], [.2, .62]], 10, .12), skinC, 0, 0, 0, 0, 0, 0, [.82, 1, 1.22]);
    for (const sd of [1, -1]) ot.add(rock(.22, 3, .1), skinC, .3, .3, sd * .23, 0, 0, 0, [.75, .8, 1]).add(rock(.25, 5, .12), skinC, .02, .46, sd * .6).add(wedge(.3, .04, .16, .04, .3), WOOD3, .2, .56, sd * .26, 0, sd * .5, .3);
    ot.add(K.ring(.5, .05, 12), WOOD3, .0, -.02, 0, PI / 2, 0, 0, [.84, 1.24, 1]).add(box(.1, .14, .16), '#b9801c', .44, -.02, 0);
    // Head: heavy brow, lit eyes, a three-cornered hat with a bone badge.
    oh.add(rock(.25, 6, .06, 2), skinC, 0, .2, 0, 0, 0, 0, [.95, 1, .92]).add(wedge(.14, .08, .42, .06, .34), SHADE, .2, .3, 0, 0, 0, .1).add(wedge(.14, .1, .1, .06, .07), PALE, .26, .2, 0, 0, 0, -.9).add(box(.06, .07, .3), DARK, .215, .245, 0);
    oh.add(cyl(.42, .42, .035, 3), DARK, -.08, .42, 0, 0, PI / 2, 0).add(cyl(.2, .25, .17, 7), DARK, -.04, .5, 0).add(K.ring(.235, .02, 8), '#b9801c', -.04, .45, 0, PI / 2, 0, 0).add(orb(.05, 5, 4), BONE, .2, .5, 0, 0, 0, 0, [.6, 1, 1]);
    for (const al of [PI / 3, PI, -PI / 3]) oh.add(box(.035, .13, .58), SAIL2, -.08 + Math.cos(al) * .2, .48, Math.sin(al) * .2, al === PI ? 0 : Math.sin(al) * .3, -al, al === PI ? .3 : 0);
    oh.add(cone(.03, .34, 4), '#c23a2e', -.3, .62, .1, 0, 0, .9);
    R.layer(1); for (const sd of [1, -1]) oh.add(box(.04, .045, .08), '#ffffff', .235, .25, sd * .09); R.layer(2); X.lamp(oh, .27, .25, 0, .06, .8); R.layer(0);
    // Beard: nine feelers hanging from the chin into the water, two more for a moustache.
    const beard = pivot(headP, .14, .1, 0), ob = on(beard);
    for (let i = 0; i < 9; i++) { const z = (i - 4) * .05, l = .62 - Math.abs(i - 4) * .06 + .1 * hash(i, 3), cu = (i % 2 ? .1 : -.04); ob.add(K.tube([[.02, .04, z], [.13, -.1, z * 1.4], [.17 + cu * .5, -l * .5, z * 1.9], [.13 + cu, -l * .82, z * 2.2], [.2 + cu * 1.6, -l, z * 2.3]], u => .052 - u * .04, 5), i % 2 ? FEEL : FEEL2); }
    for (const sd of [1, -1]) ob.add(K.tube([[.12, .07, sd * .03], [.2, .04, sd * .14], [.2, -.06, sd * .26], [.26, -.16, sd * .3]], u => .04 - u * .028, 5), FEEL);
    // Arms: slabs of muscle, an iron shackle on each wrist.
    const arm = sd => {
      const sh = pivot(torso, .02, .46, sd * .62), el = pivot(sh, .5, 0, 0), hand = pivot(el, .48, 0, 0), a = on(sh), e = on(el), hd = on(hand);
      a.add(wedge(.5, .27, .27, .2, .2), skinC, .25, 0, 0).add(rock(.14, 4, .15), SHADE, .5, 0, 0);
      e.add(wedge(.48, .19, .19, .25, .25), skinC, .24, 0, 0).add(K.ring(.135, .034, 8), IRON, .36, 0, 0, 0, PI / 2, 0);
      hd.add(rock(.165, 6, .12), skinC, .03, 0, 0, 0, 0, 0, [1.1, .9, 1]); for (let i = 0; i < 4; i++) hd.add(box(.08, .07, .065), PALE, .12, .05, -.1 + i * .066, 0, 0, 0, 1, .1);
      return { sh, el, hand, sd };
    };
    const armR = arm(1), armL = arm(-1);
    // The galleon, athwart his shoulders: bow over his right, masts raked back. It is built in two halves that part at the end.
    const shipTilt = pivot(torso, -.46, .76, 0), ship = pivot(shipTilt); ship.rotation.y = -PI / 2; ship.scale.setScalar(1.3);
    for (const sd of [1, -1]) ot.add(box(.3, .06, .34), '#232c40', .02, .68, sd * .6, sd * -.2, 0, 0).add(box(.32, .03, .05), '#d9b25a', .02, .67, sd * .78, sd * -.5, 0, 0).add(box(.05, .03, .34), '#d9b25a', .17, .7, sd * .6, sd * -.2, 0, 0);
    const fore = pivot(ship), aft = pivot(ship), ofo = on(fore), oaf = on(aft);
    const planks = (n, m) => n.y > .6 ? WOOD2 : [WOOD, WOOD2, WOOD, WOOD3][Math.floor((m.y + 2) / .06) % 4];
    oaf.add(new T.BoxGeometry(1.0, .3, .44, 4, 5, 1), planks, -.5, 0, 0).add(new T.BoxGeometry(.44, .2, .47, 2, 3, 1), planks, -.83, .25, 0).add(box(.47, .025, .5), WOOD3, -.83, .36, 0).add(box(.05, .1, .06), WOOD3, -1.06, .42, .2).add(box(.05, .1, .06), WOOD3, -1.06, .42, -.2);
    ofo.add(hull(T, 1.05, .3, .44, 5, 5, .12, .12), planks, .525, 0, 0).add(cyl(.018, .028, .52, 5), WOOD3, 1.22, .24, 0, 0, 0, -PI / 2 + .28).add(cone(.05, .2, 5), BONE, 1.06, .1, 0, 0, 0, -1.1).add(orb(.042, 5, 4), BONE, 1.14, .2, 0).add(box(.1, .012, .16), BONE, 1.03, .14, 0, 0, 0, .5);
    for (const sd of [1, -1]) { oaf.add(box(.96, .04, .02), WOOD3, -.5, .17, sd * .22); ofo.add(box(.6, .04, .02), WOOD3, .32, .18, sd * .2, 0, sd * .1, .06); }
    [-.84, -.6, -.36, -.12, .16, .42].forEach((x, i) => { const o = i < 4 ? oaf : ofo, zz = i === 5 ? .19 : .222; for (const sd of [1, -1]) { o.add(box(.085, .085, .02), DARK, x, -.02, sd * zz); R.layer(1); o.add(box(.05, .05, .03), '#ffffff', x, -.02, sd * (zz + .004)); R.layer(0); o.add(cyl(.02, .026, .13, 5), IRON, x, -.02, sd * (zz + .05), PI / 2, 0, 0); } });
    R.layer(1); oaf.add(box(.22, .02, .15), '#ffffff', -.3, .156, 0).add(box(.02, .07, .3), '#ffffff', -1.055, .27, 0); R.layer(2); X.lamp(oaf, -.3, .2, 0, .09, .8); R.layer(0);
    oaf.add(box(.26, .03, .02), WOOD3, -.3, .17, .085).add(box(.26, .03, .02), WOOD3, -.3, .17, -.085).add(box(.02, .03, .19), WOOD3, -.3, .17, 0);
    // Masts. The main and the fore go over the side with their canvas when the fight turns; the mizzen stays.
    const mast = (o, hgt, wide, flag) => {
      o.add(cyl(.02, .034, hgt, 5), WOOD3, 0, hgt / 2, 0).add(cyl(.065, .045, .05, 6), WOOD3, 0, hgt * .7, 0).add(box(.026, .026, wide), WOOD3, 0, hgt * .62, 0).add(box(.024, .024, wide * .72), WOOD3, 0, hgt * .94, 0);
      rags(K, o, 0, hgt * .62, 0, wide * .92, hgt * .5, 5, [SAIL, SAIL2]); rags(K, o, .0, hgt * .94, 0, wide * .66, hgt * .3, 4, [SAIL2, SAIL]);
      o.add(box(.014, .09, .1), BONE, .012, hgt * .47, 0).add(wedge(.2, .07, .012, .02, .012), flag, -.1, hgt + .03, 0, 0, PI, 0);
    };
    mast(on(drop.add(pivot(ship, .06, .14, 0), 2, -.5, .8, .5, 1.6)), 1.25, .78, '#c23a2e'); mast(on(drop.add(pivot(ship, .62, .2, 0), 2, .7, .9, .4, 1.9)), 1.0, .62, SAIL2); mast(on(pivot(aft, -.66, .36, 0)), .78, .5, SAIL2);
    // Chains: two over the shoulders and across the breast. One parts at each turn of the fight.
    const ca = on(drop.add(pivot(torso), 2, .6, .5, .5, 2)), cb = on(drop.add(pivot(torso), 3, .6, .5, -.5, 2));
    chain(K, ca, [...K.arc([-.3, .78, .5], [.3, .5, .34], -.16, 5), ...K.arc([.42, .42, .26], [.5, .0, -.3], -.05, 5).slice(1)], 1.5, IRON);
    chain(K, cb, [...K.arc([-.3, .78, -.5], [.3, .5, -.34], -.16, 5), ...K.arc([.42, .42, -.26], [.5, .0, .3], -.05, 5).slice(1)], 1.5, IRON);
    // The anchor-blade: two crescents back to back on a shank, flukes at the corners, swung on a chain.
    const flail = pivot(root), chainP = pivot(flail), axe = pivot(flail, .5, 0, 0), ol = on(chainP), oa = on(axe);
    chain(K, ol, Array.from({ length: 10 }, (_, i) => [i / 9 * .5, 0, 0]), 1.5, IRON);
    oa.add(box(.5, .06, .08), IRON, .22, 0, 0).add(K.ring(.055, .018, 7), EDGE, 0, 0, 0, PI / 2, 0, 0).add(cone(.05, .16, 4), IRON, .54, 0, 0, 0, 0, -PI / 2);
    for (const sd of [1, -1]) {
      const from = sd > 0 ? -PI / 2 + .3 : PI / 2 + .3;
      oa.add(new T.CylinderGeometry(.42, .42, .018, 10, 1, false, from, PI - .6), EDGE, .26, 0, sd * .03).add(new T.CylinderGeometry(.35, .35, .05, 10, 1, false, from, PI - .6), (n, m) => Math.abs(n.y) > .5 ? IRON : EDGE, .26, 0, sd * .03, 0, 0, 0, 1, .05);
      for (const e of [1, -1]) oa.add(cone(.05, .2, 4), IRON, .26 + e * .39, 0, sd * .16, sd * PI / 2, 0, e * .9);
      oa.add(box(.3, .056, .03), '#3d6f73', .26, 0, sd * .2);
    }
    // Wounds: seams of light in the breast and the shoulder; at the end the hull is open and burning inside.
    R.layer(1); const c2 = pivot(torso), c3 = pivot(ship), o2 = on(c2), o3 = on(c3);
    for (let i = 0; i < 5; i++) o2.add(box(.03, .13, .045), '#ffffff', .56 - i * .035, .36 - i * .09, .12 + (i % 2) * .07, i % 2 ? .6 : -.6, 0, 0); for (let i = 0; i < 3; i++) o2.add(box(.12, .03, .045), '#ffffff', .0 + i * .09, .7 - i * .03, -.6 - (i % 2) * .06, 0, i % 2 ? .6 : -.6, 0);
    for (let i = 0; i < 5; i++) o3.add(box(.025, .3, .4), '#ffffff', -.1 + i * .05, 0, 0); for (let i = 0; i < 4; i++) o3.add(cone(.045, .3 + .14 * hash(i, 2), 4), '#ffffff', -.05 + (i % 2) * .09, .26, -.13 + i * .09);
    R.layer(2); X.lamp(o3, 0, .22, 0, .2, 1); R.layer(0);
    R.build([K.flat, glowMat, haloMat]);
    const shots = K.motes(group, 10, new T.OctahedronGeometry(.1), shotMat), hp = [0, .8, .6], tmp = [0, 0, 0];
    let whirl = 0, sag = 0, split = 0;
    return (dt, s) => {
      const f = st.frame(dt, s), { t, w, h, on: act, k, rage, up, mad, a } = f, mix = (b, wv, hv) => b + (wv - b) * w + (hv - b) * h, br = Math.sin(t * .8), tuck = 1 - up, after = a.after, tgt = a.yaw;
      let lean = -.1 + .03 * br - .08 * rage, twist = .06 * Math.sin(t * .31), lunge = 0, nod = .28 + .05 * br, look = .25 * Math.sin(t * .27), rake = .44 + .03 * Math.sin(t * .6);
      let rOut = .95, rUp = .72 + .05 * br, rBend = .55, lOut = .8, lUp = -.5 + .04 * br, lBend = .8;
      let fYaw = 1.0 + .4 * Math.sin(t * .9), fPitch = -.42 + .14 * Math.sin(t * 1.8), roll = .3 * Math.sin(t * .9), len = .5, level = 1;
      // Sweep: the blade goes round over the hat on a lengthening chain, then comes across the whole front, low.
      if (k === 'sweep') {
        whirl += dt * (3 + 13 * w);
        rOut = mix(rOut, .5, .25); rUp = mix(rUp, 1.25, .3); rBend = mix(rBend, .35, .12); lUp = mix(lUp, .1, -.3); lOut = mix(lOut, 1.3, .9); twist = mix(twist, .35, f.face - .3); lean = mix(lean, .08, -.3); nod = mix(nod, .1, -.2);
        if (after < 0) { fYaw = lerp(fYaw, tgt + 2 + whirl, w); fPitch = lerp(fPitch, .2, w); len = lerp(len, 1.25, w); roll *= 1 - w; }
        else { const u = smooth(clamp(after / .3)), reach = clamp(a.dist - .45, .9, 2.5); fYaw = lerp(fYaw, tgt + lerp(-1.9, 1.7, u), h); fPitch = lerp(fPitch, -Math.atan2(hp[1] - .2, reach), h); len = lerp(len, reach, h); roll *= 1 - h; }
      }
      // Broadside: he bows until the wreck lies over his head, and every gun in it goes off at the sky.
      else if (k === 'rain') { lean = mix(lean, -.82, -.66 + .04 * Math.sin(t * 60)); rake = mix(rake, .2, .3); nod = mix(nod, -.45, -.3); rUp = mix(rUp, -.2, -.35); rOut = mix(rOut, 1.2, 1.2); lUp = mix(lUp, -.2, -.35); lOut = mix(lOut, 1.2, 1.2); fPitch = mix(fPitch, -1.2, -1.2); twist = mix(twist, f.face * .4, f.face * .4); }
      // Chop: both fists on the chain, the blade hauled up behind the hat on edge, and down in front of him.
      else if (k) {
        const u = smooth(clamp(after / .2)), reach = clamp(a.dist - .35, .7, 2.3), dn = -Math.atan2(hp[1] - .07, reach);
        rOut = mix(rOut, .3, .25); rUp = mix(rUp, 1.45, .05); rBend = mix(rBend, .25, .1); lOut = mix(lOut, .3, .25); lUp = mix(lUp, 1.45, .05); lBend = mix(lBend, .25, .1);
        lean = mix(lean, .24, -.52); lunge = mix(0, -.1, .22); twist = mix(twist, f.face * .6, f.face * .8); nod = mix(nod, .3, -.3); rake = mix(rake, .5, .2);
        level = 1 - act; if (after < 0) { fYaw = lerp(fYaw, tgt, w); fPitch = lerp(fPitch, 2.05, w); len = lerp(len, .85, w); roll = lerp(roll, PI / 2, w); }
        else { fYaw = lerp(fYaw, tgt, h); fPitch = lerp(fPitch, lerp(2.05, dn, u), h); len = lerp(len, reach, h); roll = lerp(roll, PI / 2, h); }
      }
      all.position.set(f.cy * lunge, 0, f.sy * lunge);
      torso.rotation.set(0, twist * up, lerp(lean, -.78, tuck)); headP.rotation.set(0, look * up, nod - .35 * tuck); beard.rotation.set(.05 * Math.sin(t * .9), 0, .1 * Math.sin(t * 1.2) - lean * .5);
      armR.sh.rotation.set(0, -rOut, lerp(rUp, -1.3, tuck)); armR.el.rotation.z = lerp(rBend, .3, tuck); armL.sh.rotation.set(0, lOut, lerp(lUp, -1.3, tuck)); armL.el.rotation.z = lerp(lBend, .3, tuck);
      sag += ((f.ph >= 3 ? .26 : f.ph >= 2 ? .15 : 0) - sag) * Math.min(1, dt * 2); split += ((f.ph >= 3 ? 1 : 0) - split) * Math.min(1, dt * 1.4);
      shipTilt.rotation.set(sag + .03 * Math.sin(t * .5), 0, lerp(rake, .56, tuck)); shipTilt.position.y = .74 - sag * .3;
      fore.rotation.z = .3 * split; fore.position.x = .06 * split; aft.rotation.z = -.2 * split; aft.position.x = -.06 * split; c3.visible = split > .05; c3.scale.set(1, .8 + .25 * Math.sin(t * 9) * Math.sin(t * 5.3), 1);
      X.spot(armR.hand, .05, -.05, 0, root, hp); flail.position.set(hp[0], hp[1], hp[2]); flail.rotation.set(0, -fYaw, lerp(fPitch, -1.45, tuck)); chainP.scale.x = len / .5; axe.position.x = len; axe.rotation.set(roll, 0, -flail.rotation.z * level * up);
      drop.update(dt, f.ph); c2.visible = f.ph >= 2; R.update();
      const g = Math.max(.2, up * (.6 + .25 * f.beat + (k === 'rain' ? 1.2 * act : .4 * act) + .35 * mad)) * (.35 + .65 * Math.max(up, .0));
      K.tint(glowMat, g * lerp(.37, .8, mad), g * lerp(.94, 1, mad), g * lerp(.88, .95, mad)); K.tint(haloMat, .7 * g * lerp(.37, .8, mad), .7 * g * lerp(.94, 1, mad), .7 * g * lerp(.88, .95, mad));
      shots.mesh.visible = k === 'rain' && after > -.3 && after < 1.2; if (shots.mesh.visible) volley(shots, 10, f, i => X.spot(ship, -.84 + i * .14, .3, 0, group, tmp), 1.8, .4);
      st.fx(dt, s, f, {});
    };
  };

  // ---- Hulkclaw: a purple-black lobster the size of a harbour that lives in a wrecked warship instead of a shell. The
  //      hull rides its back stern-up: lattice mast and shrouds, a funnel, three gun turrets that still turn. Two
  //      claws, long whip feelers. Asleep it is a grounded wreck with two feelers standing out of the sea ----
  info.hulkclaw = { name: 'Hulkclaw', title: 'The Lobster in the Ironclad', attacks: ['charge', 'spit', 'ring'] };
  builders.hulkclaw = (K, group) => {
    const { T, pivot, rock, wedge, box, cyl, cone, orb, rnd } = K, X = tools(K);
    const PURP = '#5b3877', PURP2 = '#2b1a3a', LILAC = '#9a7bbd', DARK = '#0f0a15', STEEL = '#6b7a83', STEEL2 = '#3b474e', RUST = '#8f4c2b', RUST2 = '#6a3822', DECK = '#8d795a', BONE = '#dcd4c2', CANVAS = '#b9b4a4';
    const st = stage(K, group, { sleep: -.52, keel: .55, fx: { color: '#ff8a3c', r: 1.65, ring: '#ffd9b0', rage: '#ff3a2a' } }), root = st.root, all = pivot(root), core = pivot(all, -.32, 0, 0), lob = pivot(core, .64, .1, 0), shell = pivot(core, -.02, .24, 0); shell.scale.setScalar(1.28);
    const glowMat = K.glow('#ff8a3c'), haloMat = K.shine('#ff8a3c', .8), shotMat = K.glow('#ffd08a');
    const R = K.rig(root), drop = K.shed(), on = p => X.on(R, R.bone(p)), os = on(shell), ol = on(lob);
    // The ironclad: stern (+x, where the lobster lives) to bow. Rust below the old waterline, planked deck.
    const plate = (n, m) => n.y > .6 ? DECK : m.y < -.03 ? (hash(Math.round(m.x * 11), 3) > .5 ? RUST : RUST2) : hash(Math.round(m.x * 9), Math.round(m.y * 20)) > .8 ? RUST : hash(Math.round(m.x * 13), 7) > .5 ? STEEL : '#5e6c75';
    const half = z0 => .26 * lerp(1, .12, Math.pow(clamp((.45 - z0) / 2.05), 2.2));
    os.add(hull(T, 2.05, .32, .52, 9, 3, .12, .1, 2.2), plate, -.575, 0, 0, 0, PI, 0);
    for (let i = 0; i < 7; i++) { const a = i / 7 * TAU; os.add(wedge(.2 + .1 * hash(i, 4), .05, .14, .02, .04), i % 2 ? STEEL2 : RUST, .5, Math.sin(a) * .14, Math.cos(a) * .24, 0, Math.cos(a) * .5, Math.sin(a) * .5); }
    os.add(box(.02, .28, .46), DARK, .43, 0, 0).add(new T.BoxGeometry(.34, .16, .3, 3, 1, 1), (n, m) => n.y > .5 ? STEEL2 : STEEL, -.3, .24, 0).add(box(.18, .1, .22), STEEL, -.27, .37, 0).add(box(.24, .02, .3), STEEL2, -.27, .43, 0).add(cyl(.06, .078, .3, 7), (n, m) => m.y > .5 ? DARK : STEEL2, -.56, .34, 0, 0, 0, .16).add(box(.5, .02, .012), STEEL2, -1.1, .2, .1, 0, -.1, .03).add(box(.5, .02, .012), STEEL2, -1.1, .2, -.1, 0, .1, .03).add(cyl(.012, .012, .2, 4), STEEL2, -1.55, .3, 0);
    R.layer(1); os.add(box(.012, .04, .17), '#ffffff', -.176, .38, 0); for (const sd of [1, -1]) for (let i = 0; i < 4; i++) os.add(box(.035, .035, .012), '#ffffff', -.1 - i * .36, .06, sd * (half(-.1 - i * .36) + .004)); R.layer(0);
    // The mast, with what is left of its shrouds and canvas. It goes first.
    const om = on(drop.add(pivot(shell, -.42, .16, 0), 2, -.5, .8, .6, 1.5));
    om.add(cyl(.02, .034, 1.15, 5), STEEL2, 0, .57, 0).add(cyl(.08, .055, .05, 6), STEEL2, 0, .74, 0).add(box(.022, .022, .6), STEEL2, 0, .92, 0).add(box(.02, .02, .3), STEEL2, 0, 1.1, 0).add(box(.06, .06, .06), DARK, 0, 1.17, 0);
    for (const sd of [1, -1]) for (const e of [1, -1]) om.add(K.tube([[0, .9, 0], [e * .22, 0, sd * .24]], .007, 3), DARK);
    for (const sd of [1, -1]) for (let i = 1; i < 5; i++) { const q = i / 5; om.add(box(.44 * q, .008, .008), DARK, 0, .9 - .9 * q, sd * .24 * q); }
    rags(K, om, 0, .92, 0, .54, .4, 5, [CANVAS, '#8f8a7c']);
    R.layer(1); om.add(box(.045, .05, .045), '#ffffff', 0, 1.23, 0); R.layer(2); X.lamp(om, 0, 1.23, 0, .05, .8); R.layer(0);
    // Turrets: house, two barrels, and the flash at the muzzles.
    const turret = (x, y, sz) => {
      const p = pivot(shell, x, y, 0), o = on(p), fl = pivot(p, .37 * sz, .17 * sz, 0), of = on(fl);
      o.add(cyl(.1 * sz, .115 * sz, .07 * sz, 8), STEEL2, 0, .035 * sz, 0).add(wedge(.2 * sz, .08 * sz, .17 * sz, .06 * sz, .12 * sz), STEEL, .02 * sz, .1 * sz, 0);
      for (const sd of [1, -1]) o.add(cyl(.02 * sz, .026 * sz, .34 * sz, 5), DARK, .22 * sz, .135 * sz, sd * .04 * sz, 0, 0, -PI / 2 + .26);
      R.layer(1); of.add(orb(.07 * sz, 6, 4), '#ffffff', 0, 0, 0).add(cone(.05 * sz, .2 * sz, 5), '#ffffff', .1 * sz, .03 * sz, 0, 0, 0, -PI / 2 + .26); R.layer(2); X.lamp(of, 0, 0, 0, .08 * sz, 1); R.layer(0);
      return { p, fl };
    };
    const guns = [turret(.14, .16, 1.15), turret(-.82, .19, 1), turret(-1.18, .22, .8)];
    // Plating that comes away at the end, and what burns behind it.
    for (const sd of [1, -1]) for (let i = 0; i < 3; i++) { const x = .1 - i * .46, o = on(drop.add(pivot(shell, x, .03, sd * (half(x) + .012)), 3, (i - 1) * .3, .5, sd * .9, 2)); o.add(box(.4, .2, .03), (n, m) => hash(Math.round(m.x * 14), i) > .6 ? RUST : STEEL, 0, 0, 0, 0, sd * -.05, 0).add(box(.02, .22, .04), STEEL2, .19, 0, 0).add(box(.02, .22, .04), STEEL2, -.19, 0, 0); }
    R.layer(1); const c2 = pivot(shell), c3 = pivot(shell), o2 = on(c2), o3 = on(c3);
    for (let i = 0; i < 5; i++) o2.add(box(.1, .02, .04), '#ffffff', .3 - i * .08, .165, -.1 + (i % 2) * .08, 0, i % 2 ? .7 : -.7, 0);
    for (const sd of [1, -1]) for (let i = 0; i < 3; i++) { const x = .1 - i * .46; for (let j = 0; j < 4; j++) o3.add(box(.035, .17, .02), '#ffffff', x - .15 + j * .1, .03, sd * (half(x) - .012)); }
    R.layer(0);
    // The lobster: carapace with a spike of a beak, stalked eyes, whip feelers, the two claws, four legs a side.
    const shellC = (n, m) => n.y > .45 && hash(Math.round(m.x * 12), Math.round(m.z * 12)) > .62 ? LILAC : n.y < -.2 ? PURP2 : PURP;
    ol.add(rock(.3, 2, .07, 2), shellC, 0, 0, 0, 0, 0, 0, [1.65, .6, .9]).add(cone(.06, .36, 4), LILAC, .6, .07, 0, 0, 0, -PI / 2 + .12).add(box(.03, .03, .42), PURP2, .1, .17, 0).add(wedge(.5, .28, .46, .32, .5), shellC, -.5, 0, 0, 0, PI, 0);
    for (const sd of [1, -1]) for (let i = 0; i < 3; i++) ol.add(cone(.03, .1, 4), LILAC, .3 - i * .16, .1, sd * (.2 + i * .02), sd * .9, 0, -.3);
    const stalks = [1, -1].map(sd => { const p = pivot(lob, .46, .08, sd * .12), o = on(p); o.add(cyl(.024, .036, .2, 5), PURP, 0, .1, 0).add(orb(.058, 6, 4), DARK, 0, .22, 0); R.layer(1); o.add(cyl(.036, .036, .03, 7), '#ffffff', .04, .235, 0, 0, 0, -1.0); R.layer(0); return p; });
    const whips = [1, -1].map(sd => { const p = pivot(lob, .52, .08, sd * .07), o = on(p); o.add(K.tube([[0, 0, 0], [.32, .3, sd * .12], [.72, .5, sd * .3], [1.12, .54, sd * .52], [1.48, .42, sd * .72], [1.8, .2, sd * .88]], u => .034 - u * .028, 4), (n, m) => Math.floor(m.x / .12) % 2 ? LILAC : PURP).add(rock(.055, 3, .2), PURP2, 0, 0, 0).add(K.tube([[.02, 0, sd * .05], [.2, .1, sd * .16], [.42, .08, sd * .22]], u => .016 - u * .01, 3), LILAC); return { p, sd }; });
    const claw = (sd, sz, fat) => {
      const sh = pivot(lob, .32, -.02, sd * .3), el = pivot(sh, .38 * sz, 0, 0), fin = pivot(el, .34 * sz, 0, -sd * .09 * sz), a = on(sh), p = on(el), fg = on(fin), fl = .46 * sz;
      a.add(wedge(.4 * sz, .13 * sz, .14 * sz, .17 * sz, .2 * sz), PURP, .19 * sz, 0, 0).add(box(.05 * sz, .16 * sz, .2 * sz), LILAC, .29 * sz, 0, 0).add(rock(.1 * sz, 3, .15), PURP2, .37 * sz, 0, 0);
      p.add(rock(.2 * sz, 7, .08), (n, m) => n.y > .5 && hash(Math.round(m.x * 9), Math.round(m.z * 9)) > .55 ? LILAC : n.y < -.3 ? PURP2 : PURP, .22 * sz, 0, 0, 0, 0, 0, [1.5, .62, fat]).add(wedge(fl, .12 * sz, .16 * sz * fat, .04 * sz, .045 * sz), PURP, .42 * sz + fl / 2, -.01 * sz, sd * (.1 * sz - fl * .06), 0, sd * .13, 0).add(cone(.036 * sz, .12 * sz, 4), DARK, .42 * sz + fl * 1.02, -.01 * sz, sd * (.1 * sz - fl * .16), 0, sd * .5, -PI / 2);
      for (let i = 0; i < 4; i++) p.add(cone(.024 * sz * fat, .06 * sz, 4), BONE, .48 * sz + i * fl * .2, .0, sd * (.035 * sz - i * fl * .02), -sd * PI / 2, 0, 0);
      fg.add(wedge(fl * 1.06, .1 * sz, .12 * sz * fat, .03 * sz, .035 * sz), PURP, fl * .52, 0, sd * fl * .05, 0, -sd * .1, 0).add(rock(.075 * sz, 5, .15), PURP2, 0, 0, 0).add(cone(.034 * sz, .12 * sz, 4), DARK, fl * 1.07, 0, sd * fl * .13, 0, -sd * .5, -PI / 2);
      for (let i = 0; i < 3; i++) fg.add(cone(.022 * sz, .05 * sz, 4), BONE, fl * (.3 + i * .22), 0, sd * fl * (.11 + i * .01), sd * PI / 2, 0, 0);
      return { sh, el, fin, sd, sz };
    };
    const big = claw(1, 1.7, 1.25), small = claw(-1, 1.5, 1.05);
    // The crusher's armour: a studded plate that cracks off, and the lit joint under it.
    const guard = on(drop.add(pivot(big.el, .37, .17, 0), 2, .5, .7, .7, 2.5)); guard.add(rock(.26, 9, .08), LILAC, 0, 0, 0, 0, 0, 0, [1.25, .3, 1.05]); for (let i = 0; i < 5; i++) guard.add(cone(.04, .09, 4), BONE, -.2 + i * .1, .09, (i % 2 ? .1 : -.1));
    const sore = pivot(big.el, .37, .17, 0); R.layer(1); on(sore).add(rock(.2, 4, .2), '#ffffff', 0, .0, 0, 0, 0, 0, [1.2, .3, 1]).add(orb(.11, 6, 4), '#ffffff', -.44, -.14, 0); R.layer(2); X.lamp(on(sore), 0, .06, 0, .12, .8); R.layer(0);
    const legs = [];
    for (const sd of [1, -1]) for (let i = 0; i < 4; i++) { const hip = pivot(lob, .08 - i * .22, -.05, sd * .26), knee = pivot(hip, .42, 0, 0); on(hip).add(wedge(.44, .12, .11, .09, .08), X.bands([PURP, PURP, LILAC], .1, 'x'), .22, 0, 0).add(rock(.05, i, .15), PURP2, .43, 0, 0); on(knee).add(wedge(.46, .09, .08, .03, .03), X.bands([PURP, LILAC], .12, 'x'), .23, 0, 0).add(cone(.022, .12, 4), DARK, .5, 0, 0, 0, 0, -PI / 2); legs.push({ hip, knee, sd, k: i, fan: .75 - i * .42, ph: (i % 2 ? PI : 0) + (sd > 0 ? 0 : PI) }); }
    R.build([K.flat, glowMat, haloMat]);
    const shots = K.motes(group, 9, new T.OctahedronGeometry(.09), shotMat), tmp = [0, 0, 0];
    let walk = 0;
    const pose = (c, out, upw, elbow, open) => { c.sh.rotation.set(0, -c.sd * out, upw); c.el.rotation.y = c.sd * elbow; c.fin.rotation.y = c.sd * Math.max(0, open); };
    return (dt, s) => {
      const f = st.frame(dt, s), { t, w, h, on: act, k, rage, up, mad, a } = f, mix = (b, wv, hv) => b + (wv - b) * w + (hv - b) * h, br = Math.sin(t * .9), tuck = 1 - up;
      let tip = .27 + .02 * br + .05 * rage, sway = .03 * Math.sin(t * .6), lunge = 0, rear = 0, lift = 0, pitch = .03 * br, speed = .6 + (s.pace || 0) * 5 + mad * 1.5, stride = .05 + (s.pace || 0) * .2, aim = 0, fire = 0;
      let bo = .85 + .1 * rage, bu = .3 + .03 * br, be = 1.25 - .4 * rage, bf = .35 + .15 * Math.sin(t * .8) + .3 * rage * (.5 + .5 * Math.sin(t * 5)), so = .8 + .1 * rage, su = .28 - .03 * br, se = 1.2 - .4 * rage, sf = .3 + .2 * Math.sin(t * 1.3 + 2);
      // Charge: both claws flung wide and open, the wreck tipped back; then in, and both shut.
      if (k === 'charge') { bo = mix(bo, 1.45, .12); be = mix(be, .35, .2); bf = mix(bf, 1.15, 0); bu = mix(bu, .5, .2); so = mix(so, 1.45, .12); se = mix(se, .35, .2); sf = mix(sf, 1.15, 0); su = mix(su, .5, .2); tip = mix(tip, .42, .16); lunge = mix(0, -.24, .55); speed = 3 + 14 * act; stride = .1 + .3 * act; pitch = mix(pitch, .14, -.08); }
      // Guns: it squats on its claws, the turrets come round, and all six barrels speak.
      else if (k === 'spit') { aim = act; fire = h; tip = mix(tip, .36, .3 + .03 * Math.sin(t * 70)); lunge = mix(0, .04, -.1); bo = mix(bo, 1.2, 1.2); bu = mix(bu, .05, .0); be = mix(be, .9, .9); so = mix(so, 1.2, 1.2); su = mix(su, .05, 0); se = mix(se, .9, .9); pitch = mix(pitch, -.06, .04); }
      // Hull drop: it rears with the whole ship in the air, claws up, and lets it fall.
      else if (k) { rear = mix(0, .5, -.07); lift = mix(0, .34, -.1); tip = mix(tip, .34, .2); bo = mix(bo, .7, 1.1); bu = mix(bu, 1.0, .0); be = mix(be, .5, .8); bf = mix(bf, .9, .2); so = mix(so, .7, 1.1); su = mix(su, 1.0, .0); se = mix(se, .5, .8); sf = mix(sf, .9, .2); stride = .1 * w; }
      all.position.set(f.cy * lunge, lift, f.sy * lunge); all.rotation.set(0, f.face * .3 * act, rear);
      lob.position.y = .1 - .3 * tuck; lob.rotation.set(0, 0, pitch); shell.rotation.set(sway, 0, tip); shell.position.y = .24 + .01 * br;
      pose(big, lerp(bo, .3, tuck), lerp(bu, -.6, tuck), lerp(be, 2.0, tuck), bf * up); pose(small, lerp(so, .3, tuck), lerp(su, -.6, tuck), lerp(se, 2.0, tuck), sf * up);
      walk += dt * speed;
      for (const l of legs) { const q = walk + l.ph + l.k * .9, sw = Math.sin(q) * stride, lf = Math.max(0, Math.cos(q)) * stride * 1.2; l.hip.rotation.set(0, -l.sd * (PI / 2 - l.fan) + sw * l.sd, lerp(.12 + lf, -.5, tuck)); l.knee.rotation.z = lerp(-1.0 - lf * .5, -2.5, tuck); }
      stalks.forEach((p, i) => p.rotation.set((i ? 1 : -1) * (-.2 + .12 * Math.sin(t * .9 + i * 2)), lerp(.3 * Math.sin(t * .5 + i), f.face * .5, act), -.4 + .12 * Math.sin(t * 1.1 + i) - tuck));
      whips.forEach((q, i) => q.p.rotation.set(q.sd * (.06 * Math.sin(t * .8 + i * 2) - .5 * tuck), q.sd * (.12 * Math.sin(t * .5 + i) - .3 * act), .08 * Math.sin(t * 1.1 + i * 1.7) + .55 * tuck + .3 * rear - .25 * (k === 'charge' ? h : 0)));
      for (const g of guns) { g.p.rotation.y = clamp(f.face * .7, -1, 1) * aim; g.p.rotation.z = .12 * aim; g.fl.visible = fire > .25; g.fl.scale.setScalar(.6 + .7 * fire * (.7 + .3 * Math.sin(t * 60))); }
      drop.update(dt, f.ph); c2.visible = f.ph >= 2; c3.visible = f.ph >= 3; sore.visible = f.ph >= 2; R.update();
      const g = Math.max(.22, up * (.6 + .3 * f.beat + .6 * act + .4 * mad));
      K.tint(glowMat, g, g * lerp(.54, .3, mad), g * lerp(.24, .16, mad)); K.tint(haloMat, .7 * g, .7 * g * lerp(.54, .3, mad), .7 * g * lerp(.24, .16, mad));
      shots.mesh.visible = k === 'spit' && a.after > -.3 && a.after < 1.2; if (shots.mesh.visible) volley(shots, 9, f, i => X.spot(guns[i % 3].fl, 0, 0, 0, group, tmp), .7, .3);
      st.fx(dt, s, f, { at: [0, 0] });
    };
  };

  // ---- The Tide Paladin: a crab that stands like a knight. White and blue plate edged in gold, barnacled pauldrons
  //      with pink coral growing out of them, a scallop shell for a hood round a small face, a kilt of sea fan, and
  //      both forearms ending in a pair of long steel blades that close like a claw. Asleep it kneels, and only the
  //      hood and the coral stand out of the sea like a reef rock ----
  info.tidepaladin = { name: 'The Tide Paladin', title: 'Knight of the Scallop Hood', attacks: ['sweep', 'charge', 'slam'] };
  builders.tidepaladin = (K, group) => {
    const { T, pivot, rock, wedge, box, cyl, cone, orb, rnd } = K, X = tools(K);
    const WHITE = '#f0f1ea', CREAM = '#d6d1c0', BLUE = '#2f6fd0', BLUE2 = '#1f4a9a', GOLD = '#d9b25a', PINK = '#ec4a84', PINK2 = '#b92c64', STEEL = '#c3d0d9', STEEL2 = '#8493a0', BARN = '#bb9d66', BARN2 = '#8a7040', DARK = '#151a23', IN = '#2c3442';
    const st = stage(K, group, { sleep: -1.22, keel: .5, list: .25, fx: { color: '#ff6aa0', r: 1.4, ring: '#ffd6e4', rage: '#ff3a6a' } }), root = st.root;
    const all = pivot(root), hips = pivot(all, 0, .3, 0), torso = pivot(hips, 0, .08, 0), headP = pivot(torso, .1, .8, 0);
    const glowMat = K.glow('#ff6aa0'), haloMat = K.shine('#ff6aa0', .8);
    const R = K.rig(root), drop = K.shed(), on = p => X.on(R, R.bone(p)), oh = on(hips), ot = on(torso), ohd = on(headP);
    const coral = (o, x, y, z, n, sz, c = PINK, c2 = PINK2) => { for (let i = 0; i < n; i++) { const a = i / n * TAU + hash(i, x * 9), l = sz * (.7 + .7 * hash(i, 3 + z)), tx = Math.cos(a) * .5, tz = Math.sin(a) * .5; o.add(cyl(.02 * sz / .2, .034 * sz / .2, l, 4), i % 2 ? c : c2, x + tx * l * .4, y + l * .42, z + tz * l * .4, tz * .9, 0, -tx * .9).add(rock(.045 * sz / .2, i, .25), c, x + tx * l * .82, y + l * .8, z + tz * l * .82, 0, 0, 0, [1.3, .7, 1.3]); } o.add(rock(.05 * sz / .2, 7, .25), c, x, y + sz * 1.05, z, 0, 0, 0, [1.2, .8, 1.2]).add(cyl(.024 * sz / .2, .04 * sz / .2, sz, 4), c2, x, y + sz * .5, z); };
    // Hips, greaves, belt and the kilt of sea fan (and the same kilt as it burns).
    oh.add(X.lathe([[.3, -.22], [.36, -.05], [.34, .1]], 9), (n, m) => Math.abs(m.z) > .22 ? BLUE : WHITE, 0, 0, 0, 0, 0, 0, [.85, 1, 1.15]).add(K.ring(.345, .04, 10), GOLD, 0, .06, 0, PI / 2, 0, 0, [.86, 1.16, 1]).add(wedge(.2, .2, .26, .12, .12), BLUE, .31, -.06, 0, 0, 0, -PI / 2 + .25).add(box(.03, .08, .16), GOLD, .34, .05, 0);
    for (const sd of [1, -1]) oh.add(wedge(.9, .27, .27, .2, .2), (n, m) => m.y > -.5 ? WHITE : BLUE, .02, -.62, sd * .2, 0, 0, -PI / 2).add(rock(.15, 3, .1), BLUE, .08, -.45, sd * .2);
    const kilt = pivot(hips), kiltG = pivot(hips), ok = on(kilt); R.layer(1); const okg = on(kiltG); R.layer(0);
    for (let i = -4; i <= 4; i++) {
      const a = i * .34, x = Math.cos(a) * .33, z = Math.sin(a) * .42, l = .5 - Math.abs(i) * .03 + .08 * hash(i, 2), ry = -a;
      ok.add(wedge(l, .035, .14, .03, .1), i % 2 ? PINK : PINK2, x + Math.cos(a) * l * .16, -.02 - l * .46, z + Math.sin(a) * l * .16, 0, ry, -PI / 2 + .34).add(cone(.05, .14, 4), PINK, x + Math.cos(a) * l * .34, -.04 - l * .96, z + Math.sin(a) * l * .34, 0, ry, PI + .34);
      R.layer(1); okg.add(wedge(l * .8, .03, .1, .02, .03), '#ffffff', x + Math.cos(a) * l * .13, -.02 - l * .36, z + Math.sin(a) * l * .13, 0, ry, -PI / 2 + .34); R.layer(0);
    }
    // Cuirass: white breast, blue flanks, a gold collar and a gold tide-mark on the breast.
    ot.add(X.lathe([[.31, -.06], [.36, .12], [.47, .4], [.52, .6], [.42, .72], [.24, .8]], 10, .14), (n, m) => m.y > .66 ? GOLD : Math.abs(m.z) > .34 || m.x < -.1 ? (m.y < .2 ? BLUE2 : BLUE) : WHITE, 0, 0, 0, 0, 0, 0, [.8, 1, 1.18]);
    ot.add(K.ring(.08, .024, 8), GOLD, .4, .46, 0, 0, PI / 2, 0).add(box(.02, .03, .3), GOLD, .4, .34, 0).add(K.ring(.37, .03, 10), GOLD, 0, .14, 0, PI / 2, 0, 0, [.82, 1.2, 1]);
    for (const sd of [1, -1]) ot.add(rock(.07, 2, .3), BARN, .34, .22, sd * .2).add(rock(.05, 4, .3), BARN2, .3, .16, sd * .3);
    // Head: a blue cap with two points over a white face, small dark eyes that light.
    ohd.add(rock(.15, 3, .08), IN, -.02, .14, 0, 0, 0, 0, [1, .9, 1.1]).add(rock(.13, 5, .06), BLUE, .04, .22, 0, 0, 0, 0, [1, .55, 1.35]).add(rock(.1, 6, .06), WHITE, .08, .12, 0, 0, 0, 0, [.8, .7, 1.1]).add(wedge(.1, .04, .2, .03, .12), BLUE2, .13, .2, 0, 0, 0, -.2);
    for (const sd of [1, -1]) ohd.add(cone(.03, .1, 4), BLUE, .04, .25, sd * .18, sd * 1.1, 0, 0).add(orb(.022, 5, 3), DARK, .155, .13, sd * .045);
    R.layer(1); for (const sd of [1, -1]) ohd.add(orb(.012, 4, 3), '#ffffff', .172, .135, sd * .045); R.layer(0);
    // The scallop hood: two halves of ribs that fan up and curl forward round the head. It cracks open, then half of it goes.
    const hoodL = pivot(torso, -.14, .78, 0), hoodR = pivot(torso, -.14, .78, 0), lost = drop.add(pivot(hoodR), 3, -.4, .8, .8, 2.2);
    const rib = (o, sd, i) => {
      const a0 = i / 6 * 1.95, a1 = (i + 1) / 6 * 1.95, am = (a0 + a1) / 2, rs = [.05, .22, .42, .6, .66], pos = [], shade = i % 2 ? WHITE : CREAM, dim = i % 2 ? '#b9bbb6' : '#9da1a1';
      const V = (r, a, back) => [-.02 + 1.0 * r * r - back * .09 * r, .1 + r * Math.cos(a), sd * r * Math.sin(a)], tri = (a, b, c) => pos.push(...a, ...b, ...c, ...a, ...c, ...b);
      for (let j = 0; j < 4; j++) { const r0 = rs[j], r1 = rs[j + 1], end = j === 3 ? .5 : 1, L0 = V(r0, a0, 0), M0 = V(r0, am, 1), R0 = V(r0, a1, 0), L1 = V(r1, lerp(am, a0, end), 0), M1 = V(r1 + (j === 3 ? .03 : 0), am, 1), R1 = V(r1, lerp(am, a1, end), 0); tri(L0, M0, M1); tri(L0, M1, L1); tri(M0, R0, R1); tri(M0, R1, M1); }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); o.add(g, (n, m) => n.x > .12 ? dim : shade, 0, 0, 0, 0, 0, 0, 1, .05);
    };
    const ohl = on(hoodL), ohr = on(hoodR), olost = on(lost);
    for (let i = 0; i < 6; i++) { rib(ohl, -1, i); rib(i < 3 ? olost : ohr, 1, i); }
    ot.add(rock(.16, 8, .2), BARN, -.1, .84, 0, 0, 0, 0, [.8, .7, 1.6]).add(rock(.07, 9, .3), BARN2, -.02, .86, .2).add(rock(.06, 1, .3), BARN2, -.02, .86, -.22);
    // Pauldrons: blue domes spiked and barnacled, a white lip, gold rim, coral on top. The left one breaks.
    const padL = drop.add(pivot(torso, 0, .7, -.62), 2, .2, .7, -.9, 2.2), padR = pivot(torso, 0, .7, .62);
    const pauldron = (p, sd) => {
      const o = on(p);
      o.add(rock(.33, 4, .06, 2), (n, m) => m.y < -.02 ? WHITE : hash(Math.round(m.x * 10), Math.round(m.z * 10)) > .7 ? '#5d93e6' : BLUE, 0, .06, sd * .02, 0, 0, 0, [1.05, .78, 1.1]).add(K.ring(.34, .035, 10), GOLD, 0, -.07, sd * .02, PI / 2, 0, 0, [1.05, 1.1, 1]);
      for (let i = 0; i < 7; i++) { const a = i / 7 * TAU; o.add(cone(.035, .11, 4), BLUE2, Math.cos(a) * .2, .22, sd * .02 + Math.sin(a) * .2, Math.sin(a) * .7, 0, -Math.cos(a) * .7); }
      o.add(rock(.08, 5, .3), BARN, .22, .0, sd * .14).add(rock(.06, 6, .3), BARN2, .12, .02, sd * .28);
      coral(o, -.06, .24, sd * .06, 6, sd > 0 ? .36 : .28);
      return p;
    };
    pauldron(padL, -1); pauldron(padR, 1);
    // Arms: blue plate, a gold cuff, a fist of barnacle, and the two blades. The inner blade is the one that moves.
    const blade = (o, sd, l, z0 = 0) => o.add(K.tube([[0, 0, z0], [l * .3, 0, z0 + sd * l * .1], [l * .65, 0, z0 + sd * l * .13], [l * .9, 0, z0 + sd * l * .06], [l, 0, z0 - sd * l * .04]], u => l * (.13 - u * .11), 4, .3), (n, m) => Math.abs(n.y) > .5 ? STEEL : STEEL2, 0, 0, 0, 0, 0, 0, 1, .04).add(K.tube([[0, .012, z0 + sd * .02], [l * .3, .012, z0 + sd * l * .12], [l * .62, .012, z0 + sd * l * .15]], u => l * (.03 - u * .02), 3, .5), '#e9f1f6');
    const arm = sd => {
      const sh = pivot(torso, 0, .64, sd * .6), el = pivot(sh, .42, 0, 0), wr = pivot(el, .42, 0, 0), fin = pivot(wr, .08, 0, -sd * .07), a = on(sh), e = on(el), wo = on(wr), fo = on(fin);
      a.add(wedge(.42, .2, .2, .17, .17), (n, m) => m.x > .3 ? WHITE : BLUE, .21, 0, 0).add(rock(.11, 3, .12), IN, .42, 0, 0);
      e.add(wedge(.4, .18, .18, .25, .25), (n, m) => m.x < .1 ? WHITE : hash(Math.round(m.x * 14), Math.round(m.y * 14 + m.z * 9)) > .7 ? '#5d93e6' : BLUE, .21, 0, 0).add(K.ring(.15, .035, 8), GOLD, .34, 0, 0, 0, PI / 2, 0);
      wo.add(rock(.19, 6, .22), (n, m) => hash(Math.round(m.x * 16), Math.round(m.y * 16 + m.z * 11)) > .78 ? DARK : hash(Math.round(m.z * 12), 2) > .5 ? BARN : BARN2, .04, 0, 0, 0, 0, 0, [1.2, .85, 1.1]);
      blade(wo, sd, 1.02, sd * .07);
      R.layer(0); const mv = X.on(R, R.bone(fin)); blade(mv, -sd, .98); mv.add(rock(.07, 4, .2), BARN2, 0, 0, 0);
      return { sh, el, wr, fin, sd };
    };
    const armR = arm(1), armL = arm(-1);
    // Wounds: the joint under the lost pauldron, the gorget, and at the end the coral itself alight.
    R.layer(1); const c2 = pivot(torso), c3 = pivot(torso), o2 = on(c2), o3 = on(c3);
    o2.add(rock(.16, 5, .2), '#ffffff', 0, .68, -.6, 0, 0, 0, [1, .6, 1]); for (let i = 0; i < 4; i++) o2.add(box(.03, .12, .04), '#ffffff', .41 - i * .01, .56 - i * .1, -.1 + (i % 2) * .09, i % 2 ? .6 : -.6, 0, 0);
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; o3.add(rock(.05, i, .2), '#ffffff', -.06 + Math.cos(a) * .12, 1.2 + .1 * hash(i, 2), .68 + Math.sin(a) * .12); } for (let i = 0; i < 5; i++) o3.add(box(.03, .12, .04), '#ffffff', .4, .6 - i * .1, .12 - (i % 2) * .09, i % 2 ? .6 : -.6, 0, 0);
    R.layer(2); X.lamp(o3, -.06, 1.2, .68, .12, .8); R.layer(0);
    R.build([K.flat, glowMat, haloMat]);
    let open = 0, hop = 0;
    const pose = (c, out, upw, bend, roll, snip) => { c.sh.rotation.set(0, -c.sd * out, upw); c.el.rotation.set(0, c.sd * bend, 0); c.wr.rotation.x = c.sd * roll; c.fin.rotation.y = c.sd * Math.max(0, snip); };
    return (dt, s) => {
      const f = st.frame(dt, s), { t, w, h, on: act, k, rage, up, mad, a } = f, mix = (b, wv, hv) => b + (wv - b) * w + (hv - b) * h, br = Math.sin(t * .9), tuck = 1 - up;
      let lean = -.06 + .03 * br - .08 * rage, twist = .08 * Math.sin(t * .33), lunge = 0, jump = 0, nod = .12 + .04 * br, look = .3 * Math.sin(t * .29), crouch = 0;
      let rOut = .5 + .1 * rage, rUp = -.72 + .04 * br, rBend = -.1, rRoll = .25, rSnip = .3 + .2 * Math.sin(t * 1.1) + .3 * rage * (.5 + .5 * Math.sin(t * 6)), lOut = .5 + .1 * rage, lUp = -.72 - .04 * br, lBend = -.1, lRoll = .25, lSnip = .3 + .2 * Math.sin(t * .9 + 2);
      // Scissor: both arms thrown wide and level, blades open; then they cross in front of the breast.
      if (k === 'sweep') { rOut = mix(rOut, 1.75, -.5); rUp = mix(rUp, -.12, -.3); rBend = mix(rBend, -.3, .35); rSnip = mix(rSnip, 1.0, 0); rRoll = mix(rRoll, 0, 0); lOut = mix(lOut, 1.75, -.5); lUp = mix(lUp, -.2, -.36); lBend = mix(lBend, -.3, .35); lSnip = mix(lSnip, 1.0, 0); lRoll = mix(lRoll, 0, 0); lean = mix(lean, .16, -.34); lunge = mix(0, -.1, .3); twist = mix(twist, f.face * .6, f.face * .9); nod = mix(nod, .3, -.1); }
      // Rush: the whole knight turned side-on behind the coral shoulder, low, blades trailing; then through you.
      else if (k === 'charge') { twist = mix(twist, f.face + .95, f.face + .8); lean = mix(lean, -.3, -.42); crouch = mix(0, .16, .1); lunge = mix(0, -.26, .62); rOut = mix(rOut, .3, .4); rUp = mix(rUp, -.2, -.1); rBend = mix(rBend, 1.5, 1.3); lOut = mix(lOut, 1.2, 1.4); lUp = mix(lUp, -.9, -.8); lBend = mix(lBend, .2, .1); rSnip = mix(rSnip, 0, 0); lSnip = mix(lSnip, 0, 0); nod = mix(nod, -.1, -.1); look = mix(look, -.6, -.5); }
      // Fall: it leaps clear of the sea with both pairs of blades over the hood and comes down on them.
      else if (k) { jump = lerp(0, .62, w * w) * (1 - h) - .06 * h; lunge = mix(0, -.05, .34); lean = mix(lean, .3, -.55); crouch = mix(0, -.02, .14); rOut = mix(rOut, .2, .12); rUp = mix(rUp, 1.5, -.75); rBend = mix(rBend, .1, .05); rRoll = mix(rRoll, 0, 0); rSnip = mix(rSnip, .1, .25); lOut = mix(lOut, .2, .12); lUp = mix(lUp, 1.5, -.75); lBend = mix(lBend, .1, .05); lRoll = mix(lRoll, 0, 0); lSnip = mix(lSnip, .1, .25); twist = mix(twist, f.face * .7, f.face * .9); nod = mix(nod, .4, -.2); }
      hop += (jump - hop) * Math.min(1, dt * 18); open += ((f.ph >= 3 ? 1 : f.ph >= 2 ? .6 : 0) - open) * Math.min(1, dt * 3);
      all.position.set(f.cy * lunge, hop, f.sy * lunge); hips.position.y = .3 - crouch; hips.rotation.y = twist * .4 * up;
      torso.rotation.set(0, twist * .6 * up, lerp(lean, -.42, tuck)); headP.rotation.set(0, look * up, nod - .3 * tuck); headP.position.y = .8 - .05 * tuck;
      hoodL.rotation.set(-open * .1, open * .6, -.1 + .02 * br); hoodR.rotation.set(open * .1, -open * .6, -.1 + .02 * br);
      pose(armR, lerp(rOut, .2, tuck), lerp(rUp, -1.45, tuck), rBend * up, rRoll, rSnip * up); pose(armL, lerp(lOut, .2, tuck), lerp(lUp, -1.45, tuck), lBend * up, lRoll, lSnip * up);
      kilt.rotation.x = .04 * Math.sin(t * 1.3); kilt.visible = f.ph < 3; kiltG.visible = f.ph >= 3; kiltG.rotation.x = kilt.rotation.x;
      drop.update(dt, f.ph); c2.visible = f.ph >= 2; c3.visible = f.ph >= 3; R.update();
      const g = Math.max(.2, up * (.6 + .3 * f.beat + .6 * act + .4 * mad));
      K.tint(glowMat, g, g * lerp(.42, .3, mad), g * lerp(.63, .35, mad)); K.tint(haloMat, .7 * g, .7 * g * lerp(.42, .3, mad), .7 * g * lerp(.63, .35, mad));
      st.fx(dt, s, f, { at: [f.cy * lunge, f.sy * lunge] });
    };
  };

  // ---- The Lantern Warden: a sea-slater as long as five boats. Nine overlapping back plates, each with a spine on the
  //      ridge and a spine at either edge, widening from a fan tail to a broad head shield; and on that shield two rows
  //      of glass lanterns whose colour is its temper: amber at peace, green when roused, white when it means to kill.
  //      From above it is a teardrop of plates. Asleep it lies awash: a row of spines and a few dim lamps ----
  info.lanternwarden = { name: 'The Lantern Warden', title: 'Keeper of the Amber Lamps', attacks: ['charge', 'beam', 'whirl'] };
  builders.lanternwarden = (K, group) => {
    const { T, pivot, rock, wedge, box, cyl, cone, orb, rnd } = K, X = tools(K);
    const PLATE = '#3c4078', PLATE2 = '#2b2d5a', PLATE3 = '#5b62a4', EDGE = '#b9b497', BONE = '#ece5c8', BELLY = '#3b2643', DARK = '#0c1418';
    const st = stage(K, group, { sleep: -.33, keel: .8, list: .1, fx: { color: '#ffb02e', r: 1.65, beam: '#fff2c0', whirl: '#ffe6b0', ring: '#ffe6b0', rage: '#fff4d8' } }), root = st.root, bodyP = pivot(root);
    const glowMat = K.glow('#ffb02e'), haloMat = K.shine('#ffb02e', .8);
    const R = K.rig(root), drop = K.shed(), on = p => X.on(R, R.bone(p));
    const N = 12, SEG = .21, LEN = SEG * 1.55, SP = K.spines(), sp = SP.spine(N);
    const wide = i => i <= 0 ? .4 : .52 + 1.0 * Math.pow(Math.min(1, i / 9), .7), high = i => .12 + .2 * (wide(i) - .5);
    SP.tube(sp, (q, i) => [.06 + high(Math.min(i, 9)) * .5, wide(Math.min(i, 10)) * (i > 10 ? .28 : .4)], 6, (q, ar) => ar > .5 ? DARK : BELLY);
    const P = Array.from({ length: N }, () => pivot(bodyP));
    // One back plate: an arched skin, lower and tucked in at the front, proud at the back, with a lip there.
    const arch = (w, len, hgt, n = 8, both = false) => {
      const pos = [], V = (u, back) => { const c = Math.pow(Math.max(0, Math.cos(u * 1.42)), .8), q = back ? 1.07 : .9; return [back ? -len / 2 : len / 2, hgt * c * q - (back ? 0 : .025), u * w / 2 * q]; };
      for (let j = 0; j < n; j++) { const u0 = -1 + 2 * j / n, u1 = -1 + 2 * (j + 1) / n, a = V(u0, 0), b = V(u1, 0), c = V(u0, 1), d = V(u1, 1), c1 = [c[0] + .02, c[1] - .075, c[2] * .96], d1 = [d[0] + .02, d[1] - .075, d[2] * .96]; pos.push(...a, ...c, ...d, ...a, ...d, ...b, ...c, ...c1, ...d1, ...c, ...d1, ...d); if (both) pos.push(...a, ...d, ...c, ...a, ...b, ...d); }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); return g;
    };
    const flares = [], sores = [];
    for (let i = 1; i <= 9; i++) {
      const w = wide(i), hgt = high(i), fl = pivot(P[i], SEG * .6, 0, 0), ph = i === 3 || i === 6 ? 2 : i === 2 || i === 5 || i === 8 ? 3 : 0, o = on(ph ? drop.add(pivot(fl), ph, -.2, .7, (i % 2 ? .8 : -.8), 2.4) : fl);
      o.add(arch(w, LEN, hgt, 8, true), (n, m) => n.y < -.15 ? '#221a3c' : n.x < -.6 ? BONE : m.x < -LEN * .9 ? EDGE : hash(Math.round(m.z * 9), i) > .72 ? PLATE3 : i % 2 ? PLATE : PLATE2, -LEN / 2, 0, 0);
      o.add(cone(.035 + .02 * w, .15 + .1 * w, 4), BONE, -LEN * .8, hgt + .05, 0, 0, 0, .75);
      for (const sd of [1, -1]) o.add(cone(.04, .15 + .09 * w, 4), BONE, -LEN * .72, hgt * .2, sd * w * .53, sd * PI / 2, 0, .6).add(rock(.03 + .012 * w, i, .25), PLATE3, -LEN * .62, hgt * .86, sd * w * .2);
      flares.push({ p: fl, i });
      if (ph) { const gw = pivot(P[i]); R.layer(1); const og = on(gw); for (let j = 0; j < 3; j++) og.add(arch(w * .74, LEN * .13, hgt * .82, 6), '#ffffff', SEG * .6 - LEN * (.25 + j * .24), 0, 0); R.layer(0); og.add(arch(w * .8, LEN * .8, hgt * .78, 6), (n, m) => hash(Math.round(m.z * 8), i) > .5 ? '#6a2d58' : '#4a2046', SEG * .6 - LEN * .45, 0, 0); sores.push({ p: gw, ph }); }
    }
    // Fan tail.
    const ot = on(P[0]); for (let j = -2; j <= 2; j++) { const a = j * .4; ot.add(wedge(.46, .025, .06, .02, .2), j % 2 ? EDGE : BONE, -Math.cos(a) * .2 + .08, .03, Math.sin(a) * .2, 0, PI + a, 0); } ot.add(cone(.04, .3, 4), BONE, -.1, .1, 0, 0, 0, 1.2).add(rock(.13, 2, .15), PLATE2, .1, .04, 0, 0, 0, 0, [1.3, .7, 1.2]);
    // Head shield: a broad dome with cheek spines raked back, a lip in front, and the lanterns in two rows.
    const RX = .56, RZ = .86, HH = .36, prof = q => Math.pow(Math.max(0, 1 - q * q), .55), hd = pivot(P[10], .06, 0, 0), oh = on(hd);
    oh.add(K.dome(RX, RZ, HH, 5, 16, prof, .2), (n, m) => m.y < .0 ? '#221a3c' : m.y < .075 ? EDGE : hash(Math.round(m.x * 8), Math.round(m.z * 8)) > .74 ? PLATE3 : PLATE, 0, 0, 0).add(K.dome(.26, .52, .16, 3, 10, prof, .2), (n, m) => m.y < .04 ? EDGE : PLATE2, .46, -.03, 0).add(cone(.04, .2, 4), BONE, -.3, .24, 0, 0, 0, .9).add(cone(.035, .16, 4), BONE, .0, .34, 0, 0, 0, .7);
    for (const sd of [1, -1]) oh.add(cone(.075, .62, 4), BONE, -.42, .05, sd * .86, 0, sd * .28, PI / 2).add(cone(.04, .18, 4), BONE, .1, .05, sd * .86, sd * PI / 2, 0, .4).add(cone(.04, .16, 4), BONE, .38, .04, sd * .62, sd * PI / 2, 0, -.3);
    const lamps = [], lampAt = (a, q, r) => {
      const x = Math.cos(a) * q * RX, z = Math.sin(a) * q * RZ, y = HH * prof(q) - r * .25, p = pivot(hd, x, y, z);
      oh.add(K.ring(r * 1.1, r * .3, 8), EDGE, x, y + r * .1, z, PI / 2, 0, 0).add(orb(r * .82, 6, 4), DARK, x, y, z);
      R.layer(1); on(p).add(orb(r, 8, 5), '#ffffff'); R.layer(2); X.lamp(on(p), 0, r * .5, 0, r * .8, .8, 6, 2); R.layer(0); lamps.push(p);
    };
    for (const a of [.4, -.4, 1.2, -1.2, 2.0, -2.0]) lampAt(a, .5, .12); for (const a of [0, .55, -.55, 1.08, -1.08]) lampAt(a, .79, .088);
    // Feeding legs under the front of the shield, and two feelers.
    const jaws = [1, -1].map(sd => { const p = pivot(P[11], .22, -.03, sd * .05), o = on(p); for (let i = 0; i < 3; i++) { const z = sd * (.03 + i * .07); o.add(K.tube([[0, 0, z], [.17, .01, z * 1.5], [.3 - i * .04, -.07, z * 1.2]], u => .03 - u * .022, 4), i % 2 ? EDGE : BONE); } o.add(K.tube([[0, .02, sd * .2], [.3, .06, sd * .34], [.62, .02, sd * .4]], u => .016 - u * .011, 3), EDGE); return { p, sd }; });
    R.build([K.flat, glowMat, haloMat]); SP.build(bodyP, [K.flat]);
    const order = [5, 0, 9, 3, 7, 1, 10, 4, 8, 2, 6], mouth = [0, 0, 0];
    let roll = 0, spin = 0;
    return (dt, s) => {
      const f = st.frame(dt, s), { t, w, h, on: act, k, rage, up, mad, a } = f, mix = (b, wv, hv) => b + (wv - b) * w + (hv - b) * h, br = Math.sin(t * .8);
      let curl = 0, rear = .0, flare = .04 + .03 * Math.sin(t * 1.3) + .08 * rage, lunge = 0, face = 0, quick = 1 + (s.pace || 0) * 4 + mad;
      // Wheel: it draws its tail and its head under until it is most of a hoop, stands up on edge, and comes through.
      if (k === 'charge') { curl = mix(0, .7, .62); lunge = mix(0, -.22, .78); face = f.face * act; roll = a.after < 0 ? .45 * w : lerp(.45, -TAU, smooth(clamp(a.after / .5))); flare = mix(flare, .3, .1); }
      // Whirl: half curled, turning flat on the sea faster and faster, every plate stood on end.
      else if (k === 'whirl') { curl = mix(0, .4, .46); spin += dt * (1.2 * w + 15 * h); flare = mix(flare, .4, .45); }
      // Lamps: the head comes up out of the water, the plates lift behind it, and every lantern is turned one way.
      else if (k) { rear = mix(0, .3, .22); face = f.face * act; flare = mix(flare, .32, .12); }
      if (k !== 'charge') roll = wrap(roll) * Math.max(0, 1 - dt * 6); else if (a.after > .5) roll = 0; if (k !== 'whirl' || act < .02) spin = wrap(spin) * Math.max(0, 1 - dt * 5);
      const th = curl * 4.7, bend = (i, q) => [Math.sin(t * .6 * quick + q * 4) * .035 * (1 - curl), -th / (N - 1) + Math.sin(t * .9 * quick + q * 5) * .02 * (1 - curl) + (i >= 7 && i <= 9 ? rear : 0) - (i < 3 ? rear * .3 : 0)];
      SP.fk(sp, 0, 0, 0, 0, th / 2, SEG, bend); let mx = 0, my = 0; for (let i = 0; i < N; i++) { mx += sp.pts[i * 3]; my += sp.pts[i * 3 + 1]; } mx /= N; my /= N;
      SP.fk(sp, -mx - .1 * (1 - curl), -my + rear * .2, 0, 0, th / 2, SEG, bend); SP.update();
      for (let i = 0; i < N; i++) SP.place(P[i], sp, i);
      bodyP.position.set(f.cy * lunge, .04 + .012 * br + curl * .52, f.sy * lunge); bodyP.rotation.set(0, face + spin, roll);
      for (const q of flares) q.p.rotation.z = -flare * (.55 + .45 * Math.sin(t * 2.6 + q.i * .8));
      for (const j of jaws) j.p.rotation.set(0, j.sd * (.1 + .16 * Math.sin(t * 3.1 + j.sd)), .1 * Math.sin(t * 2.3 + j.sd) - .3 * rear);
      for (const q of sores) q.p.visible = f.ph >= q.ph;
      const hp = s.hp === undefined ? 1 : s.hp, lit = Math.min(f.ph >= 3 ? 5 : f.ph >= 2 ? 8 : 11, Math.max(3, Math.ceil(11 * clamp((hp - .06) / .8))));
      order.forEach((n, j) => { lamps[n].visible = j >= 11 - lit; });
      drop.update(dt, f.ph); R.update();
      const alert = Math.max(act, clamp(s.hurt || 0), f.ph >= 2 ? .35 : 0) * (1 - rage), g = Math.max(.22, up * (.75 + .25 * f.beat + .7 * act + .5 * rage)) * (.4 + .6 * up);
      const cr = lerp(lerp(1, .36, alert), 1, rage), cg = lerp(lerp(.62, 1, alert), .97, rage), cb = lerp(lerp(.14, .4, alert), .86, rage);
      K.tint(glowMat, g * cr, g * cg, g * cb); K.tint(haloMat, .7 * g * cr, .7 * g * cg, .7 * g * cb);
      st.fx(dt, s, f, { at: [f.cy * lunge, f.sy * lunge], mouth: X.spot(hd, .46, .2, 0, group, mouth), beamW: .2 });
    };
  };

  // ---- joining the family: the new ids answer has / build exactly as the old ones do ----
  const HB = globalThis.HushBosses, hadHas = HB.has, hadBuild = HB.build, ids = Object.keys(builders);
  function build(T, id, seed = 1, opts = {}) {
    const make = builders[id]; if (!make) return hadBuild ? hadBuild.call(HB, T, id, seed, opts) : null;
    const K = kit(T, seed, opts), group = new T.Group(); group.name = 'boss-' + id;
    const run = make(K, group, seed) || (() => {});
    const state = { time: 0, awake: 1, hp: 1, phase: 1, hurt: 0, attack: null, pace: 0, turn: 0 };
    const body = { group, radius: 1, kind: id, update(dt, s) { run(Math.min(.1, dt || 0), Object.assign(state, s || {})); }, dispose() { K.dispose(); } };
    body.update(0, {});
    return body;
  }
  HB.has = id => !!builders[id] || (hadHas ? !!hadHas.call(HB, id) : false);
  HB.build = build;
  if (Array.isArray(HB.kinds)) { for (const id of ids) if (!HB.kinds.includes(id)) HB.kinds.push(id); } else HB.kinds = ids.slice();
  if (typeof HB.info === 'function') { const had = HB.info; HB.info = id => info[id] || had.call(HB, id); }
  else HB.info = Object.assign(HB.info && typeof HB.info === 'object' ? HB.info : {}, info);
})();
