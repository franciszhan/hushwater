// Hushwater: nine more bosses, added to HushBosses without touching bosses3d.js. Load this after bosses3d.js (and after
// bosses3d-b.js when it is there): it wraps whatever HushBosses.has / build are at that moment and adds its ids to kinds.
//   reefcolossus  The Walking Reef       slam, sweep, rain
//   rimefang      Rimefang               slam, beam, whirl
//   xuanwu        Xuanwu of the Vents    ring, charge, sweep, rain
//   drownedking   The Drowned King       slam, sweep, beam
//   teethchoir    The Choir of Teeth     ring, spit, charge
//   hermitcathedral The Hermit Cathedral slam, ring, charge
//   theveil       The Veil               charge, sweep, whirl
//   rootmother    The Mangrove Mother    slam, beam, rain
//   mooneel       The Moon Eel           ring, beam, charge
// Same contract as bosses3d.js: build(T, id, seed, { material }) -> { group, radius, kind, update(dt, s), dispose() }, the
// body in its own units (Y up, facing +X, water at y = 0, about 1 unit from the middle to the edge of its footprint; these
// stand much taller than that), s = { time, awake, hp, phase, hurt, pace, turn, attack: { kind, t, warn, live, dx, dz } }.
// At hp 0 a body keels over and goes down. HushBosses.info[id] = { name, attacks } for these nine.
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

  // ---- what these nine share ----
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

  // ---- The Walking Reef: a giant of stone strata that stands up out of a reef. Sea fans and brain coral for shoulders,
  //      a table coral for a hat, a barred hollow in the chest where lit fish live, fists that hang in the sea ----
  info.reefcolossus = { name: 'The Walking Reef', attacks: ['slam', 'sweep', 'rain'] };
  builders.reefcolossus = (K, group) => {
    const { T, pivot, rock, wedge, box, cyl, cone, orb, rnd, pick } = K, X = tools(K);
    const ST = ['#7697a1', '#263940'], STONE = '#3c535d', DARK = '#0c1a20', CORAL = '#ff5a3c', CORAL2 = '#ff8f5e', CREAM = '#f3e5c8', TEAL = '#2ea79c', TEAL2 = '#177a78', IRON = '#1c2428', GROW = [TEAL, TEAL2, CREAM, TEAL];
    const st = stage(K, group, { sleep: -1.34, keel: .55, fx: { color: '#7ff0d8', r: 1.5, rage: '#ff5a3c' } }), root = st.root;
    const skirt = pivot(root), body = pivot(root), chest = pivot(body, 0, .55, 0), head = pivot(chest, .2, .66, 0);
    const glowMat = K.glow('#7ff0d8'), haloMat = K.shine('#7ff0d8', .7), fishMat = K.glow('#bffff0'), sporeMat = K.glow('#ffd9a0');
    const R = K.rig(root), drop = K.shed(), on = p => X.on(R, R.bone(p));
    const strata = (axis = 'y', step = .11) => (n, m) => n.y > .5 && rnd() < .75 ? pick(GROW) : ST[Math.floor((m[axis] + 9) / step) & 1];
    const fan = (o, x, y, z, r, ry, c = CORAL, c2 = CORAL2) => o.add(cyl(r, r * .3, .022, 9), c, x, y + r * .5, z, 0, ry, -1.0).add(cyl(r * .62, r * .2, .03, 9), c2, x, y + r * .42, z, 0, ry, -1.0).add(cyl(.02, .03, r * .3, 4), DARK, x, y + .02, z);
    const table = (o, x, y, z, r, c = TEAL, c2 = CREAM) => o.add(cyl(.03, .045, .12, 5), TEAL2, x, y + .05, z).add(cyl(r, r * .5, .035, 9), c, x, y + .12, z, .1, 0, .08).add(cyl(r * .6, r * .3, .028, 8), c2, x + .02, y + .16, z);
    const brain = (o, x, y, z, r) => o.add(rock(r, r * 77, .1), CREAM, x, y + r * .25, z, 0, rnd() * 3, 0, [1, .66, 1]).add(cyl(r * .7, r * .9, .02, 7), '#d9c39a', x, y + r * .1, z);
    const tips = [], stag = (o, x, y, z, n, l0 = .14) => { for (let i = 0; i < n; i++) { const a = i / n * TAU + rnd(), l = l0 * (.7 + rnd() * .8); o.add(cyl(.012, .028, l, 4), i % 2 ? TEAL : TEAL2, x + Math.cos(a) * l * .2, y + l * .45, z + Math.sin(a) * l * .2, Math.sin(a) * .4, 0, -Math.cos(a) * .4); tips.push([o, x + Math.cos(a) * l * .4, y + l * .92, z + Math.sin(a) * l * .4]); } };
    // The reef it stands in stays at the water while the giant rises through it.
    const os = on(skirt);
    for (let i = 0; i < 11; i++) { const a = i / 11 * TAU + .3, r = .72 + .3 * hash(i, 4), x = Math.cos(a) * r * .9, z = Math.sin(a) * r * 1.15, q = .1 + .11 * hash(i, 8); os.add(rock(q, i, .25), strata('y', .05), x, -.03, z, 0, i, 0, [1.2, .7, 1.2]); if (i % 3 === 0) table(os, x * 1.06, -.02, z * 1.06, .1); else if (i % 3 === 1) fan(os, x, 0, z, .1 + .05 * hash(i, 2), a + 1.2); else stag(os, x, .02, z, 4, .1); }
    // Trunk: two turned stacks of strata, the upper one bending at the waist.
    const ob = on(body), oc = on(chest), oh = on(head);
    ob.add(X.lathe([[.5, -.5], [.54, -.12], [.45, .2], [.4, .46], [.36, .58]], 10, .07), strata(), 0, 0, 0, 0, 0, 0, [.85, 1, 1.15]);
    oc.add(X.lathe([[.38, -.08], [.5, .12], [.68, .36], [.62, .5], [.36, .6], [.2, .64], [.001, .65]], 10, .07), strata(), 0, 0, 0, 0, 0, 0, [.8, 1, 1.3]);
    // The hollow chest and its bars. Two bars are torn out in the fight.
    oc.add(rock(.2, 3, .1), DARK, .3, .2, 0, 0, 0, 0, [.8, .95, 1.3], .02).add(box(.06, .05, .6), CREAM, .43, .43, 0, 0, 0, .1).add(box(.06, .05, .56), CREAM, .44, -.01, 0);
    for (let i = 0; i < 5; i++) { const z = (i - 2) * .11, p = i === 1 || i === 3 ? drop.add(pivot(chest, .46, .2, z), i === 1 ? 2 : 3, .9, .5, z * 3, 3) : pivot(chest, .46, .2, z); on(p).add(cyl(.022, .026, .42, 5), i % 2 ? '#e2d0aa' : CREAM, 0, 0, 0, 0, 0, -.06); }
    // Shoulders and what grows on them. The great fan on the left is the first thing to go.
    for (const sd of [1, -1]) oc.add(rock(.3, sd + 5, .16), strata('y', .09), 0, .42, sd * .62, 0, 0, 0, [1.05, .8, 1]);
    const bigFan = on(drop.add(pivot(chest, -.04, .62, -.62), 2, -.5, .9, -.9, 2));
    fan(bigFan, 0, 0, 0, .46, .35); fan(bigFan, .08, -.03, .2, .22, -.5); stag(bigFan, -.1, 0, -.12, 5, .2);
    fan(oc, -.06, .62, .58, .34, -.3); fan(oc, .08, .6, .82, .2, .5); table(oc, .12, .6, .52, .17); brain(oc, -.14, .6, .8, .13); brain(oc, .14, .58, -.44, .12); table(oc, -.22, .58, -.36, .14); stag(oc, .1, .62, .7, 5, .18);
    X.wreck(oc, -.02, .66, .34, .9, .3, .9); R.layer(1); oc.add(box(.03, .04, .03), '#ffffff', .06, .8, .3); R.layer(2); X.lamp(oc, .06, .8, .3, .035); R.layer(0);
    // Head: small, sunk between the shoulders, under a hat of table coral. Slit eyes that open as it is hurt.
    oh.add(rock(.2, 4, .12), STONE, 0, 0, 0, 0, 0, 0, [1, .92, 1.08]).add(wedge(.2, .07, .36, .05, .3), ST[1], .13, .07, 0, 0, 0, -.25).add(box(.16, .07, .26), ST[1], .1, -.14, 0).add(box(.05, .1, .05), STONE, .2, -.02, 0);
    oh.add(cyl(.24, .13, .05, 9), CREAM, -.12, .2, 0, 0, 0, .4).add(cyl(.03, .03, .1, 5), TEAL2, -.1, .16, 0); stag(oh, -.14, .22, .1, 4, .16);
    const hat = on(drop.add(pivot(head, -.14, .26, -.02), 3, -.4, .8, .5, 3)); hat.add(cyl(.16, .08, .04, 8), TEAL, 0, 0, 0, 0, 0, .4).add(cyl(.12, .06, .03, 7), CREAM, .01, .04, 0); fan(hat, -.06, .02, -.06, .13, .2);
    const eyes = [1, -1].map(sd => { const p = pivot(head, .185, .0, sd * .085); R.layer(1); on(p).add(box(.04, .07, .1), '#ffffff', 0, 0, 0, 0, sd * .25, -.5); R.layer(2); X.lamp(on(p), .03, 0, 0, .04); R.layer(0); return p; });
    // Arms: banded stone, coral at the joints, a boulder for a fist. A ship's chain is still round the right wrist.
    const arm = sd => {
      const sh = pivot(chest, 0, .4, sd * .8), el = pivot(sh, .6, 0, 0), a = on(sh), b = on(el), bx = X.bands(ST, .12, 'x');
      a.add(wedge(.6, .27, .27, .2, .2), bx, .3, 0, 0).add(rock(.18, 3, .2), STONE, 0, 0, 0).add(rock(.1, 6, .2), CORAL2, .3, .1, sd * .1, 0, 0, 0, [1.4, .7, 1]);
      b.add(wedge(.64, .19, .19, .34, .34), bx, .32, 0, 0).add(rock(.13, 8, .2), TEAL, 0, 0, 0).add(rock(.28, 5, .14), n => n.x > .5 ? CREAM : STONE, .78, 0, 0, 0, 0, 0, [1.15, 1, 1.05]);
      for (let i = 0; i < 4; i++) b.add(rock(.07, i + 20, .2), CREAM, 1.04, .06, (i - 1.5) * .13, 0, 0, 0, [1, .8, .8]);
      for (let i = 0; i < 3; i++) b.add(cyl(.05, .05, .09, 5), i % 2 ? TEAL2 : TEAL, .2 + i * .13, .13, sd * (.04 - i * .04));
      if (sd > 0) { b.add(K.ring(.2, .028, 8), IRON, .44, 0, 0, 0, PI / 2, 0).add(K.ring(.21, .028, 8), IRON, .5, 0, 0, .3, PI / 2, 0).add(K.tube(K.arc([.5, -.2, 0], [.86, -.36, .1], .1, 5), .018, 4), IRON); }
      else fan(b, .12, .08, 0, .14, 1.2);
      return { sh, el, sd };
    };
    const arms = [arm(1), arm(-1)]; head.scale.setScalar(1.3);
    // Lit polyps, and wounds: seams of light down the trunk.
    R.layer(1); for (const p of tips) p[0].add(orb(.018, 4, 3), '#ffffff', p[1], p[2], p[3]);
    const c2 = pivot(chest), c3 = pivot(chest), o2 = on(c2), o3 = on(c3), zig = (o, pts, wd = .05) => { for (let i = 0; i < pts.length - 1; i++) { const p = pts[i], q = pts[i + 1], l = Math.hypot(q[1] - p[1], q[2] - p[2]); o.add(box(.05, l + .03, wd), '#ffffff', (p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2, Math.atan2(q[2] - p[2], q[1] - p[1]), 0, 0); } };
    zig(o2, [[.4, .5, .3], [.42, .36, .36], [.4, .22, .3], [.4, .06, .4]]); zig(o2, [[.38, .52, -.34], [.4, .4, -.42], [.38, .3, -.36]]);
    zig(o3, [[.4, .06, -.3], [.42, -.06, -.2], [.43, -.14, -.28], [.44, -.3, -.16]], .06); zig(o3, [[.3, .62, .1], [.34, .56, 0], [.3, .5, -.08]], .06); o3.add(rock(.13, 9, .3), '#ffffff', .34, .2, 0, 0, 0, 0, [.5, 1, 1.4]); for (let i = 0; i < 5; i++) o2.add(box(.14, .03, .05), '#ffffff', -.1 + i * .08, .66 - Math.abs(i - 2) * .02, -.5 - (i % 2) * .1, 0, i % 2 ? .8 : -.8, 0); for (let i = 0; i < 6; i++) o3.add(box(.15, .03, .06), '#ffffff', -.16 + i * .08, .68 - Math.abs(i - 2.5) * .02, .46 + (i % 2) * .1, 0, i % 2 ? .8 : -.8, 0);
    R.layer(0); R.build([K.flat, glowMat, haloMat]);
    const fish = K.motes(chest, 9, new T.OctahedronGeometry(.03), fishMat), spores = K.motes(group, 14, new T.OctahedronGeometry(.045), sporeMat), from = [0, 0, 0];
    return (dt, s) => {
      const f = st.frame(dt, s), { t, w, h, on: act, k, rage, up, mad, a } = f, mix = (b, wv, hv) => b + (wv - b) * w + (hv - b) * h, br = Math.sin(t * 1.1);
      let lean = .04 * Math.sin(t * .8) - .1 * rage, twist = .07 * Math.sin(t * .37), lunge = 0, bend = .03 * br - .12 * rage, shake = 0;
      // each arm: [raise (z), swing (y), splay (x), elbow]
      const P = arms.map(m => [-1.36 + .03 * br + .25 * rage, 0, -m.sd * (.15 + .3 * rage), .25 + .05 * br + .5 * rage]);
      // Slam: the right fist goes up and back over the head with the whole trunk behind it, then all of it comes down.
      if (k === 'slam') { P[0][0] = mix(P[0][0], 2.05, -.5); P[0][3] = mix(P[0][3], 1.2, .04); P[0][2] = mix(P[0][2], .1, 0); lean = mix(lean, .3, -.34); bend = mix(bend, .2, -.3); twist = mix(twist, f.face - .3, f.face); lunge = mix(0, -.16, .3); P[1][0] = mix(P[1][0], -1.0, -1.5); }
      // Sweep: the left arm is drawn back level behind the shoulder, the trunk wound up after it, and swung flat across.
      else if (k === 'sweep') { P[1][0] = mix(P[1][0], -.12, -.34); P[1][1] = mix(0, 2.0, -1.1); P[1][3] = mix(P[1][3], .55, .02); P[1][2] = mix(P[1][2], 0, 0); twist = mix(twist, f.face + .6, f.face - .65); lean = mix(lean, .06, -.16); lunge = mix(0, -.08, .16); P[0][2] = mix(P[0][2], -.5, -.2); }
      // Rain: both arms thrown wide to the sky, the shoulders shaken until the spores come off.
      else if (k) { for (const p of P) { p[0] = mix(p[0], 1.25, .7); p[3] = mix(p[3], .7, .15); } P[0][2] = mix(P[0][2], -.75, -.9); P[1][2] = mix(P[1][2], .75, .9); lean = mix(lean, .32, .05); bend = mix(bend, .22, -.05); shake = w; twist = mix(twist, f.face * .5, f.face * .5); }
      const tuck = 1 - up;
      body.position.set(f.cy * lunge, .03 * br, f.sy * lunge); body.rotation.set(0, twist * .6, lean);
      chest.rotation.set(shake * .05 * Math.sin(t * 43), twist * .4, bend); chest.position.y = .55 + .015 * br + shake * .012 * Math.sin(t * 37);
      head.rotation.set(0, lerp(.45 * Math.sin(t * .31), 0, act), -.12 - .25 * act - .2 * rage);
      arms.forEach((m, i) => { const p = P[i]; m.sh.rotation.set(p[2], p[1], lerp(p[0], -1.5, tuck)); m.el.rotation.z = lerp(p[3], .1, tuck); });
      skirt.position.y = -root.position.y * (1 - f.dead);
      for (const e of eyes) e.scale.y = lerp(.28, 1, Math.max(mad, act)) * (1 - f.dead);
      drop.update(dt, f.ph); c2.visible = f.ph >= 2; c3.visible = f.ph >= 3; R.update();
      const g = Math.max(.12, up * (.6 + .3 * f.beat + .6 * act + .3 * mad)), hot = Math.max(mad, k === 'slam' || k === 'sweep' ? act * .6 : 0);
      K.tint(glowMat, g * lerp(.5, 1, hot), g * lerp(.95, .42, hot), g * lerp(.85, .2, hot)); K.tint(haloMat, .6 * g * lerp(.5, 1, hot), .6 * g * lerp(.95, .42, hot), .6 * g * lerp(.85, .2, hot));
      for (let i = 0; i < 9; i++) { const an = t * (.7 + .3 * hash(i, 1)) * (i % 2 ? 1 : -1) * (1 + 2 * act) + i * 1.7, r = .1 + .09 * hash(i, 2); fish.set(i, .46 + .05 * Math.sin(an * .7), .2 + Math.sin(an) * r * 1.3, Math.cos(an) * r * 2.1, up * (.7 + .5 * hash(i, 3))); }
      fish.done(); K.tint(fishMat, lerp(.75, 1, mad), lerp(1, .6, mad), lerp(.94, .3, mad));
      spores.mesh.visible = k === 'rain' && a.after > -.3 && a.after < 1.2; if (spores.mesh.visible) volley(spores, 14, f, i => X.spot(chest, 0, .8, i % 2 ? .62 : -.62, group, from), 1.3, .34);
      st.fx(dt, s, f);
    };
  };

  // ---- Rimefang: a serpent of pack ice that travels under the floes. The head is a broken iceberg with a blue furnace
  //      in the throat; the neck stands out of the sea like a question mark, the body shows as arches behind it ----
  info.rimefang = { name: 'Rimefang', attacks: ['slam', 'beam', 'whirl'] };
  builders.rimefang = (K, group) => {
    const { T, pivot, rock, wedge, box, cyl, cone, orb, rnd, pick } = K, X = tools(K);
    const WHITE = '#f1faff', MID = '#77b0d6', NAVY = '#16304f', DEEP = '#0e2038', WOOD = '#5b4330';
    const st = stage(K, group, { sleep: -1.7, keel: .3, list: .5, fx: { color: '#5fd8ff', r: 1.6, beam: '#9fe8ff', rage: '#ff4fa8', whirl: '#e8fbff' } }), root = st.root;
    const glowMat = K.glow('#38d0ff'), haloMat = K.shine('#38d0ff', .8), shardMat = K.glow('#eafaff');
    const R = K.rig(root), drop = K.shed(), on = p => X.on(R, R.bone(p)), berg = (n, m) => n.y > .3 ? WHITE : n.y < -.25 ? NAVY : MID;
    // The floes it hides under stay on the water. An ice-fisher's hut and a frozen-in boat sit on two of them.
    const floes = pivot(root), of = on(floes), FL = [[.55, .7, .34], [-.5, .85, .3], [.2, -.95, .36], [-.95, -.55, .28], [1.15, -.2, .24], [-1.3, .3, .3], [.95, .9, .2], [-.2, 1.35, .22], [-.75, -1.2, .2], [1.5, .5, .16]];
    FL.forEach((p, i) => of.add(cyl(p[2], p[2] * .86, .06, 6), n => n.y > .5 ? WHITE : MID, p[0], .01, p[1], 0, i * 1.3, 0, [1 + .4 * hash(i, 1), 1, 1 - .25 * hash(i, 2)]));
    of.add(box(.09, .07, .08), '#8a2f2a', .5, .08, .72, 0, .4, 0).add(cone(.08, .05, 4), NAVY, .5, .14, .72, 0, .4 + PI / 4, 0).add(cyl(.004, .004, .2, 3), WOOD, .6, .12, .62, 0, 0, -.5);
    X.wreck(of, -.5, .03, .86, 2.2, .12, .8); R.layer(1); of.add(box(.02, .03, .02), '#ffd9a0', .546, .08, .75, 0, .4, 0); R.layer(0);
    const lure = pivot(root), ol = on(lure); ol.add(cyl(.3, .26, .06, 6), n => n.y > .5 ? WHITE : MID, 0, 0, 0, 0, .3, 0, [1.2, 1, .9]);
    // Head.
    const hd = pivot(root), oh = on(hd), jaw = pivot(hd, .12, -.1, 0), oj = on(jaw), c2 = pivot(hd), c3 = pivot(hd), o2 = on(c2), o3 = on(c3);
    oh.add(rock(.3, 3, .16), berg, .1, .04, 0, 0, 0, 0, [1.5, .85, 1.1]).add(wedge(.62, .3, .5, .12, .2), berg, .66, .02, 0).add(wedge(.5, .1, .56, .05, .26), NAVY, .5, .17, 0, 0, 0, -.12);
    // The crest: the peaks of the berg. Three of them are broken off in the fight.
    const CR = [[-.22, .55, .15, 0, 0], [-.02, .7, .17, .12, 2], [.16, .5, .13, -.14, 0], [-.3, .42, .12, -.2, 2], [.3, .36, .1, .12, 0], [-.4, .34, .1, .16, 3], [.02, .44, .1, -.26, 2]];
    CR.forEach((p, i) => { const pv = pivot(hd, p[0], .2, p[3]), o = on(p[4] ? drop.add(pv, p[4], -.5, .9, p[3] * 5 || .5, 2.5) : pv); o.add(cone(p[2], p[1], 5), berg, -p[1] * .1, p[1] * .45, 0, p[3] * 1.4, i, .28).add(cone(p[2] * .6, p[1] * .5, 4), WHITE, .06, p[1] * .2, p[2] * .6, .4, 0, -.2); });
    // The mask over the left of the face comes away last and shows the lit skull.
    const mask = on(drop.add(pivot(hd, .5, .1, -.22), 3, .4, .7, -1, 2)); mask.add(wedge(.6, .26, .1, .1, .06), berg, 0, 0, 0, 0, .12, 0).add(cone(.07, .3, 4), WHITE, -.2, .16, 0, -.3, 0, .5);
    for (const sd of [1, -1]) {
      for (let q = 0; q < 5; q++) oh.add(cone(.035, .16 - q * .015, 4), WHITE, .44 + q * .11, -.12, sd * (.2 - q * .028), PI, 0, 0);
      for (let q = 0; q < 4; q++) oj.add(cone(.03, .13, 4), WHITE, .36 + q * .12, .07, sd * (.17 - q * .028));
      const e = pivot(hd, .46, .13, sd * .225); R.layer(1); on(e).add(box(.2, .08, .04), '#ffffff', 0, 0, 0, 0, sd * .2, -.2); R.layer(2); X.lamp(on(e), 0, .02, sd * .03, .05); R.layer(0);
    }
    oj.add(wedge(.78, .12, .44, .05, .14), berg, .42, 0, 0).add(rock(.16, 7, .2), NAVY, .02, -.02, 0, 0, 0, 0, [1.2, .7, 1.3]);
    R.layer(1); for (let i = 0; i < 5; i++) oh.add(box(.07, .04, .26 - i * .03), '#ffffff', -.18 + i * .15, .285 - i * .012, 0, 0, i % 2 ? .25 : -.25, 0); R.layer(0);
    const maw = pivot(hd, .34, -.04, 0); R.layer(1); on(maw).add(orb(.13, 6, 4), '#ffffff', 0, 0, 0, 0, 0, 0, [1.8, .6, 1.2]); R.layer(2); X.lamp(on(maw), .1, 0, 0, .16);
    R.layer(1); for (let i = 0; i < 5; i++) o2.add(box(.14, .04, .05), '#ffffff', .1 + i * .12, .22 - i * .02, .14 + (i % 2) * .07, 0, i % 2 ? .7 : -.7, 0);
    o3.add(rock(.15, 5, .3), '#ffffff', .46, .1, -.16, 0, 0, 0, [1.6, .8, .5]); for (let i = 0; i < 5; i++) o3.add(box(.15, .04, .06), '#ffffff', -.2 + i * .12, .24, -.1 - (i % 2) * .08, 0, i % 2 ? .7 : -.7, 0);
    R.layer(0); R.build([K.flat, glowMat, haloMat]);
    // Body: one spine, ringed white and navy, a ridge of shards down the back.
    const SP = K.spines(), N = 30, NT = 17, sp = SP.spine(N), rad = t => t < .12 ? lerp(.03, .17, t / .12) : t < .55 ? lerp(.17, .23, (t - .12) / .43) : lerp(.23, .2, (t - .55) / .45);
    SP.tube(sp, rad, 7, (t, ar, i) => i % 4 === 3 ? NAVY : ar < .22 || ar > .78 ? WHITE : ar > .36 && ar < .64 ? DEEP : MID);
    for (let i = 2; i < N - 1; i++) { const h = (i % 2 ? .2 : .32) * (i < 5 ? .5 : 1), r = rad(i / (N - 1)); SP.piece(sp, i, cone(.07, h, 4), i % 4 === 3 ? MID : WHITE, 0, r + h * .4, 0, 0, i, (i % 2 ? .3 : -.2)); }
    SP.piece(sp, 1, K.sheet([[[0, 0, 0], [-.4, .02, .3], [-.5, 0, 0]], [[0, 0, 0], [-.5, 0, 0], [-.4, .02, -.3]]]), MID, 0, 0, 0);
    SP.build(root, [K.flat]);
    const shards = K.motes(group, 12, new T.ConeGeometry(.05, .24, 4), shardMat), mouth = [0, 0, 0], H = [0, 0, 0], D = [0, 0, 0];
    let turn = 0;
    return (dt, s) => {
      const f = st.frame(dt, s), { t, w, h, on: act, k, rage, up, mad, a } = f, mix = (b, wv, hv) => b + (wv - b) * w + (hv - b) * h, tx = a.dx, tz = a.dz;
      // Where the head is and which way it looks; the neck is a curve from the water to it.
      const sway = Math.sin(t * .6);
      let hx = .78 + .05 * sway, hy = 1.18 + .07 * Math.sin(t * .9) + .1 * rage, hz = .16 * Math.sin(t * .37), dx = .8, dy = -.6 - .12 * rage, dz = 0, open = .1 + .06 * Math.sin(t * 1.3) + .3 * rage * (.5 + .5 * Math.sin(t * 3.1)), arch = 1.5, lureUp = 0;
      // Slam: it goes down under the floes, a floe lifts where it is coming, and it breaks up through it.
      if (k === 'slam') { hx = mix(hx, tx * .72, tx); hy = mix(hy, -.55, .62); hz = mix(hz, tz * .72, tz); dx = mix(dx, f.cy * .8, f.cy * .25); dz = mix(dz, f.sy * .8, f.sy * .25); dy = mix(dy, -.3, 1); arch = mix(arch, -.5, -.6); open = mix(open, .1, .9); lureUp = Math.max(w, h); }
      // Beam: reared right back with the jaws wide and the furnace drawn bright, then thrust out behind the breath.
      else if (k === 'beam') { hx = mix(hx, .15, .7); hy = mix(hy, 1.62, 1.25); hz = mix(hz, 0, 0); const l = Math.hypot(tx - .5, tz, 1.3) || 1; dx = mix(dx, (tx - .5) / l, (tx - .5) / l); dz = mix(dz, tz / l, tz / l); dy = mix(dy, -1.0 / l, -1.3 / l); open = mix(open, .75, 1.05); arch = mix(arch, 1.9, 1.5); }
      // Whirl: the head is laid on the water and dragged round in a full circle, the neck after it.
      else if (k === 'whirl') { turn += dt * (h > .05 ? 9 : 0); const th = a.yaw - 1.4 * w + turn, r = 1.25; hx = mix(hx, Math.cos(th) * r, Math.cos(th) * r); hz = mix(hz, Math.sin(th) * r, Math.sin(th) * r); hy = mix(hy, .42, .26); dx = mix(dx, -Math.sin(th), -Math.sin(th)); dz = mix(dz, Math.cos(th), Math.cos(th)); dy = mix(dy, -.1, 0); open = mix(open, .5, .8); arch = mix(arch, .9, .7); }
      else if (k) { hx = mix(hx, .2, tx * .6); hy = mix(hy, 1.6, .4); hz = mix(hz, 0, tz * .6); dx = mix(dx, f.cy, f.cy); dz = mix(dz, f.sy, f.sy); open = mix(open, .7, .9); }
      if (k !== 'whirl') turn = 0;
      const tuck = 1 - up; hy = lerp(hy, .3, tuck); const dl = Math.hypot(dx, dy, dz) || 1; dx /= dl; dy /= dl; dz /= dl;
      const P = sp.pts, sp1 = 1 + mad;
      for (let i = 0; i < NT; i++) { const q = i / (NT - 1); P[i * 3] = -1.95 + 1.8 * q; P[i * 3 + 1] = -.3 + (.2 + .42 * Math.sin(q * PI)) * Math.sin(i * .78 - t * .9 * sp1) - .25 * (1 - q) * (1 - q); P[i * 3 + 2] = .3 * Math.sin(i * .5 + t * .33) * (1 - q * .8); }
      const o = (NT - 1) * 3, x0 = P[o], y0 = P[o + 1], z0 = P[o + 2], x1 = x0 + .35, y1 = y0 + arch, z1 = z0, rl = .75, x2 = hx - dx * rl, y2 = hy - dy * rl, z2 = hz - dz * rl;
      for (let i = NT; i < N; i++) { const q = (i - NT + 1) / (N - NT), m = 1 - q, b0 = m * m * m, b1 = 3 * m * m * q, b2 = 3 * m * q * q, b3 = q * q * q; P[i * 3] = b0 * x0 + b1 * x1 + b2 * x2 + b3 * hx; P[i * 3 + 1] = b0 * y0 + b1 * y1 + b2 * y2 + b3 * hy; P[i * 3 + 2] = b0 * z0 + b1 * z1 + b2 * z2 + b3 * hz; }
      SP.frame(sp); SP.update(); SP.place(hd, sp); hd.scale.setScalar(1.12);
      jaw.rotation.z = -Math.max(.04, open) * up; maw.visible = open > .25 || mad > 0; maw.scale.setScalar(.6 + .5 * Math.min(1, open) + .2 * f.beat * mad);
      floes.position.y = lure.position.y = -root.position.y * (1 - f.dead); floes.rotation.z = .01 * Math.sin(t * .8);
      lure.visible = lureUp > .02 && h < .5; lure.position.x = tx; lure.position.z = tz; lure.position.y += .1 * w + .02 * Math.sin(t * 50) * w; lure.rotation.set(.12 * Math.sin(t * 31) * w, 0, .1 * Math.sin(t * 37) * w);
      drop.update(dt, f.ph); c2.visible = f.ph >= 2; c3.visible = f.ph >= 3; R.update();
      const g = Math.max(.15, up * (.55 + .3 * f.beat + .8 * act + .3 * mad));
      K.tint(glowMat, g * lerp(.22, 1, mad), g * lerp(.82, .35, mad), g * lerp(1, .75, mad)); K.tint(haloMat, .7 * g * lerp(.22, 1, mad), .7 * g * lerp(.82, .35, mad), .7 * g * lerp(1, .75, mad));
      const burst = k === 'slam' && a.after >= 0 && a.after < .7; shards.mesh.visible = burst;
      if (burst) { const u = a.after / .7; for (let i = 0; i < 12; i++) { const an = i * TAU / 12 + i, r = (.2 + .9 * u) * (.6 + .5 * hash(i, 3)); shards.set(i, tx + Math.cos(an) * r, Math.sin(u * PI) * (.5 + .5 * hash(i, 5)) + .05, tz + Math.sin(an) * r, 1.2 * (1 - u * .6)); } shards.done(); }
      st.fx(dt, s, f, { mouth: X.spot(hd, .5, -.06, 0, group, mouth), beamW: .17 });
    };
  };

  // ---- Xuanwu of the Vents: the black tortoise of the north with its snake wound twice round it. The shell is a
  //      smoking cone ringed in ash, a red gate and a lantern on its flank; the snake rears over the tortoise's head ----
  info.xuanwu = { name: 'Xuanwu of the Vents', attacks: ['ring', 'charge', 'sweep', 'rain'] };
  builders.xuanwu = (K, group) => {
    const { T, pivot, rock, wedge, box, cyl, cone, orb, rnd, pick } = K, X = tools(K);
    const BLACK = '#16181d', BASALT = '#3b424d', ASH = '#dccfb8', RED = '#c8331c', LAVA = '#ff6a1c';
    const st = stage(K, group, { sleep: -.86, keel: .5, fx: { color: '#ff9a4a', r: 1.6, ring: '#ffd9a0', rage: '#ff3a1c' } }), root = st.root, body = pivot(root);
    const glowMat = K.glow(LAVA), haloMat = K.shine(LAVA, .8), emberMat = K.glow('#ffb060');
    const R = K.rig(root), drop = K.shed(), on = p => X.on(R, R.bone(p)), ob = on(body);
    const PROF = [[.97, -.14], [1.02, 0], [.9, .14], [.7, .34], [.5, .56], [.36, .78], [.3, .9], [.2, .86], [.1, .72]], ZS = .92;
    const coneR = y => { for (let i = 1; i < 6; i++) if (y <= PROF[i + 1][1]) { const p = PROF[i], q = PROF[i + 1]; return lerp(p[0], q[0], clamp((y - p[1]) / (q[1] - p[1]))); } return .3; };
    const onCone = (a, y, out = 0) => [Math.cos(a) * (coneR(y) + out), y, Math.sin(a) * (coneR(y) + out) * ZS];
    // The cone: black, ringed with ash like the lines on a chart. The rim is a skirt of plates; three come off.
    ob.add(X.lathe(PROF, 14, .075), (n, m) => m.y > .8 ? (Math.hypot(m.x, m.z) < .24 ? RED : BASALT) : Math.floor((m.y + 3) / .095) % 3 === 0 ? ASH : BLACK, 0, 0, 0, 0, 0, 0, [1, 1, ZS], .05);
    for (let i = 0; i < 14; i++) { const a = (i + .5) / 14 * TAU, lost = i === 2 ? 2 : i === 3 ? 2 : i === 11 ? 3 : 0, p = onCone(a, .02, .05), pv = pivot(body, p[0], p[1], p[2]), o = on(lost ? drop.add(pv, lost, Math.cos(a) * .9, .6, Math.sin(a) * .9, 2) : pv); o.add(wedge(.34, .05, .4, .04, .2), i % 2 ? BASALT : BLACK, .02, 0, 0, 0, -a, -.5).add(cone(.05, .14, 4), ASH, .2, -.1, 0, 0, -a, -1.9); }
    // The crater, its light, and the seams that open down the cone.
    R.layer(1); ob.add(cyl(.2, .16, .04, 9), '#ffffff', 0, .8, 0); R.layer(2); X.lamp(ob, 0, .86, 0, .2, 1); R.layer(1);
    const c2 = pivot(body), c3 = pivot(body), o2 = on(c2), o3 = on(c3), seam = (o, a, y0, y1, wd = .05) => { const n = Math.ceil((y0 - y1) / .1); for (let i = 0; i < n; i++) { const p = onCone(a + (i % 2 ? .05 : -.05), lerp(y0, y1, (i + .5) / n), .012); o.add(box(.03, .15, wd), '#ffffff', p[0], p[1], p[2], 0, -a, -.75 + (i % 2 ? .3 : -.3)); } };
    seam(o2, .9, .2, -.05, .08); seam(o2, 1.25, .16, -.05, .07); seam(o2, 3.2, .7, .4);
    seam(o3, .3, .86, .3, .07); seam(o3, -1.2, .86, .1, .07); seam(o3, 2.2, .86, .25, .06); seam(o3, -2.6, .8, .2, .06); seam(o3, 5.0, .18, -.05, .08);
    R.layer(0);
    // A gate, steps and a stone lantern on the flank; a small hall on the other side.
    const shrine = (a, y, hall) => {
      const p = onCone(a, y, .03), ca = Math.cos(a), sa = Math.sin(a), q = (u, v, w) => [p[0] + ca * u - sa * w, p[1] + v, p[2] + sa * u + ca * w];
      ob.add(box(.2, .04, .3), BASALT, ...q(.02, 0, 0), 0, -a, 0);
      if (hall) { ob.add(box(.1, .08, .14), ASH, ...q(0, .06, 0), 0, -a, 0).add(cone(.13, .07, 4), RED, ...q(0, .135, 0), 0, -a + PI / 4, 0, [1, 1, 1.2]); R.layer(1); ob.add(box(.02, .04, .03), '#ffd9a0', ...q(.052, .05, 0), 0, -a, 0); R.layer(0); return; }
      for (const sd of [1, -1]) ob.add(cyl(.012, .014, .2, 5), RED, ...q(.06, .11, sd * .08));
      ob.add(box(.03, .022, .26), RED, ...q(.06, .21, 0), 0, -a, 0).add(box(.022, .016, .2), RED, ...q(.06, .17, 0), 0, -a, 0).add(cyl(.016, .02, .08, 5), ASH, ...q(.1, .05, .12)).add(cone(.035, .03, 4), BASALT, ...q(.1, .125, .12));
      R.layer(1); ob.add(box(.03, .03, .03), '#ffd9a0', ...q(.1, .1, .12)); R.layer(2); X.lamp(ob, ...q(.1, .1, .12), .03); R.layer(0);
      for (let i = 0; i < 4; i++) ob.add(box(.05, .02, .12), ASH, ...q(.14 + i * .05, -.03 - i * .045, 0), 0, -a, 0);
    };
    shrine(.75, .32, false); shrine(-2.3, .4, true);
    // The tortoise: a blunt beaked head marked with ash, and four broad feet.
    const neck = pivot(body, .9, .1, 0), on2 = on(neck), jaw = pivot(neck, .5, -.04, 0);
    on2.add(wedge(.5, .34, .42, .26, .34), BASALT, .2, 0, 0).add(rock(.25, 4, .1), BLACK, .58, .04, 0, 0, 0, 0, [1.35, .85, 1.12]).add(wedge(.26, .2, .32, .06, .1), BLACK, .92, .0, 0, 0, 0, -.25).add(cone(.05, .12, 4), ASH, 1.03, -.08, 0, 0, 0, PI);
    for (const sd of [1, -1]) { on2.add(box(.44, .03, .07), ASH, .56, .245, sd * .1, 0, sd * .12, 0).add(box(.2, .03, .06), ASH, .5, .2, sd * .22, 0, sd * .4, 0); R.layer(1); on2.add(box(.1, .06, .03), '#ffffff', .72, .1, sd * .245, 0, sd * .2, 0); R.layer(2); X.lamp(on2, .72, .12, sd * .27, .045); R.layer(0); }
    on(jaw).add(wedge(.44, .1, .34, .05, .1), BASALT, .22, -.03, 0);
    const feet = [[.62, .78, .5], [.62, -.78, -.5], [-.6, .8, 2.5], [-.6, -.8, -2.5]].map(p => { const pv = pivot(body, p[0], -.06, p[1]); pv.rotation.y = -p[2]; on(pv).add(wedge(.56, .2, .34, .1, .46), BASALT, .28, 0, 0).add(box(.14, .21, .3), BLACK, .12, 0, 0); for (let i = 0; i < 3; i++) on(pv).add(cone(.05, .16, 4), ASH, .58, -.02, (i - 1) * .15, 0, 0, -PI / 2); return { pv, yaw: -p[2], front: p[0] > 0 }; });
    ob.add(cone(.16, .5, 5), BASALT, -1.1, -.02, 0, 0, 0, PI / 2 + .2);
    // The snake's head.
    const sh = pivot(root), os = on(sh), sj = pivot(sh, .04, -.03, 0);
    os.add(wedge(.46, .16, .2, .1, .3), BLACK, .2, .02, 0).add(wedge(.2, .1, .3, .04, .1), BLACK, .52, 0, 0).add(box(.3, .02, .06), ASH, .22, .1, 0).add(box(.12, .02, .2), ASH, .4, .09, 0);
    on(sj).add(wedge(.5, .05, .2, .03, .12), RED, .26, -.03, 0).add(box(.2, .012, .03), RED, .6, -.03, 0);
    for (const sd of [1, -1]) { os.add(cone(.02, .13, 4), ASH, .5, -.07, sd * .07, PI, 0, 0); R.layer(1); os.add(box(.08, .04, .03), '#ffffff', .36, .06, sd * .135, 0, sd * .5, 0); R.layer(0); }
    R.build([K.flat, glowMat, haloMat]);
    // The snake's body: black and ash rings, a red belly.
    const SP = K.spines(), N = 34, NH = 24, sp = SP.spine(N), srad = t => t < .1 ? lerp(.03, .135, t / .1) : lerp(.135, .11, t);
    SP.tube(sp, srad, 6, (t, ar, i) => ar > .34 && ar < .66 ? RED : i % 3 === 0 ? ASH : BLACK);
    SP.build(root, [K.flat]);
    const TURNS = 1.55, A1 = .5, helix = []; for (let i = 0; i < NH; i++) { const q = i / (NH - 1), p = onCone(A1 - (1 - q) * TURNS * TAU, lerp(.08, .68, q), .11); helix.push(p); }
    const smoke = K.vent(body, [[0, .84, 0], [.08, .84, .05], [-.06, .84, -.06]], emberMat, { n: 14, size: .04, rise: 1.1, spread: .3, speed: .3 }), embers = K.motes(group, 14, new T.OctahedronGeometry(.055), emberMat);
    return (dt, s) => {
      const f = st.frame(dt, s), { t, w, h, on: act, k, rage, up, mad, a } = f, mix = (b, wv, hv) => b + (wv - b) * w + (hv - b) * h, tx = a.dx, tz = a.dz, br = Math.sin(t * .8);
      let pitch = .015 * br, lift = .02 * br, swell = 1, nod = -.06 + .05 * Math.sin(t * .5), draw = 1, gape = .05 + .2 * rage * (.5 + .5 * Math.sin(t * 2.7)), front = 0;
      let hx = .8, hy = 1.5 + .07 * Math.sin(t * 1.1) + .12 * rage, hz = .85 + .14 * Math.sin(t * .43), dx = .8, dy = -.62, dz = -.2, bite = .08 + .25 * rage;
      // Stomp: the whole tortoise rears, forefeet out of the sea, and drops.
      if (k === 'ring') { pitch = mix(pitch, .3, -.07); lift = mix(lift, .2, -.1); front = mix(0, 1, -.3); nod = mix(nod, .3, -.2); hy = mix(hy, 1.5, 1.0); gape = mix(gape, .4, .1); }
      // Strike: the snake is drawn back into an S over the crater and thrown at the boat.
      else if (k === 'charge') { hx = mix(hx, .35, tx * .95); hy = mix(hy, 1.5, .22); hz = mix(hz, .1, tz * .95); dx = mix(dx, f.cy, f.cy); dz = mix(dz, f.sy, f.sy); dy = mix(dy, -.2, -.25); bite = mix(bite, .2, 1); pitch = mix(pitch, .06, -.05); }
      // Sweep: the snake is laid out low to one side and dragged across the water in front.
      else if (k === 'sweep') { const th = a.yaw + mix(0, 1.25, -1.25), r = Math.min(2.4, Math.max(1.5, a.dist)); hx = mix(hx, Math.cos(th) * r, Math.cos(th) * r); hz = mix(hz, Math.sin(th) * r, Math.sin(th) * r); hy = mix(hy, .34, .2); dx = mix(dx, Math.cos(th), Math.cos(th)); dz = mix(dz, Math.sin(th), Math.sin(th)); dy = mix(dy, -.1, 0); bite = mix(bite, .5, .8); }
      // Rain: head and feet are pulled in, the cone swells and the crater throws.
      else if (k) { swell = mix(1, 1.07, .97); draw = mix(1, .45, .8); hy = mix(hy, .75, 1.3); hx = mix(hx, .9, 1.2); lift = mix(lift, -.05, .05); gape = mix(gape, 0, .5); }
      const tuck = 1 - up; draw = lerp(draw, .3, tuck); hy = lerp(hy, .2, tuck); hx = lerp(hx, 1.0, tuck);
      body.position.y = lift; body.rotation.z = pitch; body.scale.set(swell, swell, swell);
      neck.scale.set(draw * 1.25, 1.25, 1.25); neck.rotation.set(0, lerp(.25 * Math.sin(t * .33), f.face * .5, act), nod); jaw.rotation.z = -gape;
      feet.forEach((m, i) => { m.pv.rotation.set(0, m.yaw + .12 * Math.sin(t * .9 + i * 1.6), (m.front ? .5 * front : 0) + .06 * Math.sin(t * .9 + i * 1.6 + 1)); m.pv.scale.x = lerp(1, .5, k === 'rain' ? w : tuck); });
      // The coils ride the shell (carried by its pitch and lift), then the neck leaves it for the head.
      const P = sp.pts, cp = Math.cos(pitch), spn = Math.sin(pitch), dl = Math.hypot(dx, dy, dz) || 1; dx /= dl; dy /= dl; dz /= dl;
      for (let i = 0; i < NH; i++) { const p = helix[i], x = p[0] * swell, y = p[1] * swell + .012 * Math.sin(t * 1.4 + i * .6); P[i * 3] = x * cp - y * spn; P[i * 3 + 1] = x * spn + y * cp + lift; P[i * 3 + 2] = p[2] * swell; }
      const o = (NH - 1) * 3, o1 = (NH - 2) * 3, x0 = P[o], y0 = P[o + 1], z0 = P[o + 2], tl = Math.hypot(P[o] - P[o1], P[o + 1] - P[o1 + 1], P[o + 2] - P[o1 + 2]) || 1, reach = Math.hypot(hx - x0, hy - y0, hz - z0), c1 = Math.max(.35, reach * .4);
      const x1 = x0 + (P[o] - P[o1]) / tl * c1, y1 = y0 + (P[o + 1] - P[o1 + 1]) / tl * c1 + c1 * .9, z1 = z0 + (P[o + 2] - P[o1 + 2]) / tl * c1, x2 = hx - dx * c1, y2 = hy - dy * c1 + .1, z2 = hz - dz * c1;
      for (let i = NH; i < N; i++) { const q = (i - NH + 1) / (N - NH), m = 1 - q, b0 = m * m * m, b1 = 3 * m * m * q, b2 = 3 * m * q * q, b3 = q * q * q; P[i * 3] = b0 * x0 + b1 * x1 + b2 * x2 + b3 * hx; P[i * 3 + 1] = b0 * y0 + b1 * y1 + b2 * y2 + b3 * hy; P[i * 3 + 2] = b0 * z0 + b1 * z1 + b2 * z2 + b3 * hz; }
      SP.frame(sp, 0, 1, 0, [-dx, -dz]); SP.update(); SP.place(sh, sp); sh.scale.setScalar(1.45); sj.rotation.z = -bite * up;
      drop.update(dt, f.ph); c2.visible = f.ph >= 2; c3.visible = f.ph >= 3; R.update();
      const g = Math.max(.2, up * (.6 + .3 * f.beat + .7 * act + .3 * mad));
      K.tint(glowMat, g, g * lerp(.42, .85, mad), g * lerp(.11, .55, mad)); K.tint(haloMat, .7 * g, .7 * g * lerp(.42, .8, mad), .7 * g * lerp(.11, .45, mad));
      smoke(t, Math.max(.25, up * (.5 + .25 * f.ph * .66 + .5 * act)));
      embers.mesh.visible = k === 'rain' && a.after > -.3 && a.after < 1.2; if (embers.mesh.visible) volley(embers, 14, f, [0, .9, 0], 1.6, .36);
      st.fx(dt, s, f, { at: [0, 0] });
    };
  };

  // ---- The Drowned King: the crowned head, the mantled shoulders and one arm of a stone-pale giant standing on the
  //      sea floor. Barnacled, bearded in stripes, a lighthouse built on his shoulder; his ribs stand round him in the
  //      water like the arches of a nave; he leans on a sceptre that was a ship's mast ----
  info.drownedking = { name: 'The Drowned King', attacks: ['slam', 'sweep', 'beam'] };
  builders.drownedking = (K, group) => {
    const { T, pivot, rock, wedge, box, cyl, cone, orb, rnd, pick } = K, X = tools(K);
    const PALE = '#dde2d8', SHADE = '#93aaa6', TEAL = '#3a686e', DARK = '#182a30', GOLD = '#f0b62e', GOLD2 = '#b9801c', WOOD = '#5b4330';
    const st = stage(K, group, { sleep: -1.62, keel: -.35, list: .3, fx: { color: '#bff6ff', r: 1.6, beam: '#eaffff', rage: '#ffb23a' } }), root = st.root, body = pivot(root), headP = pivot(body, .06, .5, 0);
    const glowMat = K.glow('#bff6ff'), haloMat = K.shine('#bff6ff', .8);
    const R = K.rig(root), drop = K.shed(), on = p => X.on(R, R.bone(p)), ob = on(body), oh = on(headP);
    const stoneC = (n, m) => n.y > .35 ? PALE : n.y < -.3 ? TEAL : n.x > .2 ? PALE : SHADE, barn = (o, x, y, z, n = 4, r = .05) => { for (let i = 0; i < n; i++) o.add(rock(r * (.6 + rnd() * .7), i + 30, .3), i % 3 ? DARK : TEAL, x + (rnd() - .5) * r * 4, y + (rnd() - .5) * r * 2, z + (rnd() - .5) * r * 4, 0, 0, 0, [1, .7, 1]); };
    // Mantle: a collar in broad stripes over the shoulders, the stump of the lost arm on the left.
    ob.add(X.lathe([[1.2, -.25], [1.15, -.02], [.98, .16], [.7, .3], [.42, .42], [.3, .5]], 16, .09), (n, m) => (Math.floor((Math.atan2(m.z, m.x) / TAU + .5) * 16) & 1) ? TEAL : PALE, 0, 0, 0, 0, 0, 0, [.72, 1, 1], .04);
    ob.add(K.ring(.36, .05, 10), GOLD, .04, .5, 0, PI / 2, 0, 0, [1, 1, .9]).add(rock(.24, 2, .2), stoneC, -.05, .26, -.98, 0, 0, 0, [1, .8, 1]).add(rock(.13, 3, .3), DARK, -.05, .2, -1.2);
    barn(ob, .3, .3, .6, 6); barn(ob, -.2, .34, -.5, 6); barn(ob, .45, .14, -.7, 5, .06);
    // The lighthouse on the left shoulder, with its keeper's hut. For size.
    ob.add(X.lathe([[.06, 0], [.045, .26], [.06, .27], [.06, .3]], 6), (n, m) => Math.floor(m.y / .065) & 1 ? '#c23a2e' : PALE, .12, .3, -.62).add(cone(.06, .06, 6), DARK, .12, .66, -.62).add(box(.09, .06, .08), PALE, .24, .3, -.6).add(cone(.075, .05, 4), '#c23a2e', .24, .355, -.6, 0, PI / 4, 0);
    R.layer(1); ob.add(cyl(.04, .04, .05, 6), '#ffffff', .12, .61, -.62); R.layer(2); X.lamp(ob, .12, .62, -.62, .06, 1); R.layer(0);
    // Ribs: pale arches standing out of the water on both sides, the nave he is the altar of.
    for (const sd of [1, -1]) for (let i = 0; i < 5; i++) { const x = -.95 + i * .42, z = sd * (1.42 + .1 * Math.sin(i * 1.3)), hgt = .5 + .22 * Math.sin((i + .5) / 5 * PI); ob.add(K.tube([[x, -.5, z], [x, hgt * .5, z + sd * .08], [x + .03, hgt, z - sd * .1], [x + .05, hgt + .12, z - sd * .34]], u => .07 - u * .04, 5), i % 2 ? PALE : SHADE); }
    // Head. The face is turned up to the light. Sockets under a heavy brow; the eyes open as he is hurt.
    oh.add(rock(.42, 6, .05, 2), stoneC, 0, .5, 0, 0, 0, 0, [.95, 1.12, .92]).add(cyl(.2, .26, .34, 8), SHADE, -.04, .05, 0);
    oh.add(wedge(.16, .12, .7, .1, .56), PALE, .34, .62, 0, 0, 0, .1).add(wedge(.3, .1, .14, .16, .2), PALE, .42, .47, 0, 0, 0, -1.25).add(box(.1, .14, .5), DARK, .345, .53, 0).add(box(.07, .03, .26), DARK, .4, .27, 0);
    for (const sd of [1, -1]) oh.add(rock(.12, 8, .1), PALE, .3, .4, sd * .2, 0, 0, 0, [.7, 1, 1]).add(box(.1, .3, .05), TEAL, -.02, .5, sd * .385);
    const cheek = on(drop.add(pivot(headP, .3, .42, -.24), 2, .6, .4, -.9, 2)); cheek.add(rock(.15, 9, .12), PALE, 0, 0, 0, 0, 0, 0, [.6, 1.3, 1]); barn(cheek, .06, 0, -.04, 4, .035);
    const eyes = [1, -1].map(sd => { const p = pivot(headP, .385, .535, sd * .15); R.layer(1); on(p).add(box(.05, .09, .15), '#ffffff'); R.layer(2); X.lamp(on(p), .05, 0, 0, .06, 1); R.layer(0); return p; });
    // Jaw and beard: seven long stripes hanging into the sea.
    const jaw = pivot(headP, .1, .2, 0), oj = on(jaw); oj.add(wedge(.36, .16, .5, .12, .3), stoneC, .2, -.02, 0);
    for (let i = 0; i < 7; i++) { const z = (i - 3) * .075, l = .95 - Math.abs(i - 3) * .12; oj.add(wedge(l, .08, .075, .03, .03), i % 2 ? TEAL : PALE, .34 - Math.abs(i - 3) * .02, -.08 - l / 2, z, 0, 0, -PI / 2 + .12); }
    const maw = pivot(jaw, .22, .1, 0); R.layer(1); on(maw).add(box(.2, .08, .3), '#ffffff'); R.layer(0);
    // Crown: a gold band and seven spikes. Four of them go in the fight. A ship hangs wrecked on one.
    oh.add(cyl(.41, .41, .12, 12), (n, m) => (Math.floor((Math.atan2(m.z, m.x) / TAU + .5) * 12) & 1) ? GOLD2 : GOLD, -.02, .9, 0, 0, 0, .06, [.95, 1, .92]);
    for (let i = 0; i < 7; i++) { const a = (i - 3) / 7 * TAU, hgt = i % 2 ? .44 : .7, lost = i === 1 ? 2 : i === 4 ? 2 : i === 2 ? 3 : i === 6 ? 3 : 0, x = Math.cos(a) * .36 - .02, z = Math.sin(a) * .35, pv = pivot(headP, x, .95, z), o = on(lost ? drop.add(pv, lost, Math.cos(a) * .7, .9, Math.sin(a) * .9, 2.5) : pv); o.add(cone(.085, hgt, 4), GOLD, Math.cos(a) * .05, hgt / 2, Math.sin(a) * .05, Math.sin(a) * .16, i, -Math.cos(a) * .16).add(orb(.045, 5, 3), i % 2 ? '#c23a2e' : PALE, Math.cos(a) * .1, hgt + .02, Math.sin(a) * .1); }
    X.wreck(oh, .2, .96, .22, -.6, .5, .8); barn(oh, -.1, .8, .3, 5, .04); barn(oh, .1, .25, .32, 4, .04);
    // Wounds: seams of light down the brow and cheek, a lit skull where the cheek was.
    R.layer(1); const c2 = pivot(headP), c3 = pivot(headP), o2 = on(c2), o3 = on(c3);
    o2.add(rock(.1, 5, .3), '#ffffff', .3, .42, -.23, 0, 0, 0, [.5, 1.2, 1]); for (let i = 0; i < 4; i++) o2.add(box(.05, .13, .04), '#ffffff', .2 + (i % 2) * .04, .86 - i * .1, -.2 - i * .04, i % 2 ? .5 : -.5, 0, 0);
    for (let i = 0; i < 6; i++) o3.add(box(.13, .04, .05), '#ffffff', .2 - i * .1, .96 - Math.abs(i - 1) * .015, .1 + (i % 2) * .08, 0, i % 2 ? .7 : -.7, 0); for (let i = 0; i < 4; i++) o3.add(box(.05, .13, .04), '#ffffff', .36, .8 - i * .1, .22 + (i % 2) * .05, i % 2 ? .5 : -.5, 0, 0);
    R.layer(0);
    // The arm and the sceptre: a mast with its yard and top, a gold ring at the head, a lantern on a chain.
    const sh = pivot(body, .05, .3, 1.0), el = pivot(sh, .62, 0, 0), hand = pivot(el, .66, 0, 0), oa = on(sh), oe = on(el), oha = on(hand), bx = X.bands([PALE, PALE, TEAL], .1, 'x');
    oa.add(wedge(.62, .3, .3, .22, .22), bx, .31, 0, 0).add(rock(.2, 4, .15), stoneC, 0, 0, 0).add(K.ring(.17, .035, 8), GOLD, .4, 0, 0, 0, PI / 2, 0); barn(oa, .2, .12, .05, 4, .04);
    oe.add(wedge(.66, .2, .2, .17, .17), bx, .33, 0, 0).add(rock(.13, 5, .2), SHADE, 0, 0, 0).add(K.ring(.12, .035, 8), GOLD, .52, 0, 0, 0, PI / 2, 0);
    oha.add(rock(.17, 6, .12), stoneC, 0, 0, 0, 0, 0, 0, [1.1, .9, 1]).add(cyl(.032, .04, 2.5, 6), WOOD, 0, .35, 0).add(box(.03, .03, .5), WOOD, 0, 1.25, 0).add(cyl(.07, .05, .06, 6), WOOD, 0, 1.12, 0).add(K.ring(.15, .035, 10), GOLD, 0, 1.74, 0).add(cone(.05, .16, 4), GOLD, 0, 1.97, 0).add(box(.006, .2, .006), DARK, 0, 1.15, .22);
    for (let i = 0; i < 4; i++) oha.add(box(.07, .09, .08), PALE, .1, -.1 + i * .075, .0, 0, 0, 0, 1, .1);
    R.layer(1); oha.add(box(.05, .06, .05), '#ffffff', 0, 1.03, .22).add(orb(.05, 5, 3), '#ffffff', 0, 1.74, 0); R.layer(2); X.lamp(oha, 0, 1.03, .22, .05, 1); X.lamp(oha, 0, 1.74, 0, .08, .8); R.layer(0);
    R.build([K.flat, glowMat, haloMat]);
    const mouth = [0, 0, 0];
    return (dt, s) => {
      const f = st.frame(dt, s), { t, w, h, on: act, k, rage, up, mad, a } = f, mix = (b, wv, hv) => b + (wv - b) * w + (hv - b) * h, br = Math.sin(t * .7);
      let lean = .02 * br, twist = .05 * Math.sin(t * .29), lunge = 0, nod = .34 + .04 * br - .3 * rage, look = .2 * Math.sin(t * .23), gape = .02 + .5 * rage + .06 * rage * Math.sin(t * 3), open = .25 + .75 * mad;
      let raise = -1.0 + .03 * br, swing = -.25, bend = 1.85 - .04 * br, tilt = .08 + .04 * Math.sin(t * .5) + .25 * rage * Math.sin(t * 1.7);
      // Slam: the mast goes up over the crown in his fist and comes down flat along the sea.
      if (k === 'slam') { raise = mix(raise, 1.25, -.3); bend = mix(bend, .7, .08); tilt = mix(tilt, -.9, 1.42); swing = mix(swing, f.face * .5, f.face); lean = mix(lean, .2, -.26); twist = mix(twist, f.face * .4 - .2, f.face * .6); lunge = mix(0, -.12, .22); nod = mix(nod, .5, -.25); gape = mix(gape, .3, .1); open = Math.max(open, act); }
      // Sweep: the sceptre is laid level and carried round behind the shoulder, then swung across the whole front.
      else if (k === 'sweep') { raise = mix(raise, .22, .1); bend = mix(bend, .5, .08); tilt = mix(tilt, 1.3, 1.42); swing = mix(swing, -1.7, 1.1); twist = mix(twist, f.face - .5, f.face + .5); lean = mix(lean, .04, -.12); nod = mix(nod, .1, -.2); open = Math.max(open, act); }
      // Stare: the chin goes up and the eyes shut; then the head comes down on you with both eyes wide.
      else if (k) { nod = mix(nod, .7, -.42); look = mix(look, f.face * .5, f.face * .8); twist = mix(twist, f.face * .3, f.face * .4); open = mix(open, .05, 1.5); lean = mix(lean, .1, -.2); gape = mix(gape, 0, .55); tilt = mix(tilt, -.2, .2); }
      const tuck = 1 - up;
      body.position.set(f.cy * lunge, .02 * br, f.sy * lunge); body.rotation.set(0, twist, lean);
      headP.rotation.set(0, look, lerp(nod, 0, tuck)); jaw.rotation.z = -gape * up; maw.visible = gape > .2;
      sh.rotation.set(0, swing, lerp(raise, -1.4, tuck)); el.rotation.z = lerp(bend, .3, tuck); hand.rotation.z = -(sh.rotation.z + el.rotation.z) - lerp(tilt, 1.2, tuck);
      for (const e of eyes) e.scale.y = Math.max(.08, open) * (1 - f.dead);
      drop.update(dt, f.ph); c2.visible = f.ph >= 2; c3.visible = f.ph >= 3; R.update();
      const g = Math.max(.15, up * (.5 + .25 * f.beat + .9 * act * (k === 'beam' ? 1 : .4) + .35 * mad));
      K.tint(glowMat, g * lerp(.75, 1, mad), g * lerp(.96, .7, mad), g * lerp(1, .22, mad)); K.tint(haloMat, .7 * g * lerp(.75, 1, mad), .7 * g * lerp(.96, .7, mad), .7 * g * lerp(1, .22, mad));
      st.fx(dt, s, f, { mouth: X.spot(headP, .42, .535, 0, group, mouth), beamW: .2 });
    };
  };

  // ---- The Choir of Teeth: nine pale lampreys standing out of one root like the pipes of an organ, ringed bone and
  //      rose, each ending in a round mouth of teeth that opens and closes in turn. Someone has left candles ----
  info.teethchoir = { name: 'The Choir of Teeth', attacks: ['ring', 'spit', 'charge'] };
  builders.teethchoir = (K, group) => {
    const { T, pivot, rock, wedge, box, cyl, cone, orb, rnd, pick } = K, X = tools(K);
    const PALE = '#efe4d2', ROSE = '#c08a92', ROSE2 = '#7c4f5a', DARK = '#2a0f1c', CRIM = '#ff2f55', WOOD = '#5b4330';
    const st = stage(K, group, { sleep: -2.0, keel: .25, list: -.3, fx: { color: '#ff7a94', r: 1.5, ring: '#ffd0d8', rage: '#ff1f3d' } }), root = st.root;
    const glowMat = K.glow(CRIM), haloMat = K.shine(CRIM, .8), spitMat = K.glow('#ffb0c0');
    const R = K.rig(root), drop = K.shed(), on = p => X.on(R, R.bone(p));
    // The root: a knot of flesh and barnacles at the waterline, a wreck jammed in it, an altar stone with candles.
    const base = pivot(root), ob = on(base);
    ob.add(rock(.5, 1, .16), (n, m) => n.y > .4 && hash(Math.round(m.x * 7), Math.round(m.z * 7)) > .5 ? ROSE : ROSE2, -.05, -.06, 0, 0, 0, 0, [1.25, .42, 2.25]);
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, r = .5 + .1 * hash(i, 3); ob.add(cone(.07 + .04 * hash(i, 5), .22 + .14 * hash(i, 6), 5), i % 2 ? PALE : ROSE, Math.cos(a) * r * 1.2, .04, Math.sin(a) * r * 2.1, Math.sin(a) * .5, 0, -Math.cos(a) * .5); }
    for (let i = 0; i < 9; i++) ob.add(rock(.05 + .04 * hash(i, 8), i + 3, .3), DARK, (hash(i, 1) - .5) * 1.1, .1, (hash(i, 2) - .5) * 1.9, 0, 0, 0, [1, .6, 1]);
    X.wreck(ob, .42, .08, -.78, .7, .35, .95); ob.add(box(.16, .05, .2), '#8f979a', .68, .1, .1).add(box(.1, .04, .12), '#aab2b4', .68, .145, .1);
    R.layer(1); for (let i = 0; i < 5; i++) ob.add(box(.016, .04, .016), '#fff0c8', .66 + (i % 2) * .05, .19, .03 + i * .035); R.layer(2); X.lamp(ob, .68, .22, .1, .05, .8); R.layer(0);
    const c2 = pivot(base), c3 = pivot(base); R.layer(1); for (let i = 0; i < 6; i++) on(i < 3 ? c2 : c3).add(box(.2, .04, .06), '#ffffff', .3 - (i % 3) * .25, .15, (i < 3 ? -.5 : .45) + (i % 2) * .12, 0, i % 2 ? .6 : -.6, 0); R.layer(0);
    // The pipes: [x, z, length, radius], the tallest in the middle of the back row.
    const PD = [[.1, -.86, 1.05, .1], [-.05, -.57, 1.5, .12], [-.16, -.28, 1.95, .14], [-.24, 0, 2.3, .16], [-.16, .3, 1.8, .14], [-.05, .59, 1.35, .12], [.1, .87, .95, .1], [.38, -.3, .78, .09], [.42, .34, .66, .09]];
    const SP = K.spines(), NS = 10;
    const pipes = PD.map((d, i) => {
      const s = SP.spine(NS), r = d[3], m = pivot(root), sz = r / .14, o = on(m), eye = pivot(m), o3 = on(eye);
      SP.tube(s, t => r * (1.12 - .22 * t + (t > .86 ? (t - .86) * 2.2 : 0)), 6, (t, ar, k) => ((ar > .15 && ar < .32) || (ar > .68 && ar < .85)) && k % 2 === 0 && k > 0 ? DARK : k % 2 ? ROSE : PALE);
      o.add(new T.CylinderGeometry(.28, .13, .16, 9, 1, true), PALE, .05, 0, 0, 0, 0, -PI / 2).add(new T.CylinderGeometry(.265, .12, .16, 9, 1, true), (n, mm) => mm.x > .07 ? '#8a2038' : DARK, .05, 0, 0, 0, 0, -PI / 2, [1, 1, -1]).add(cyl(.125, .125, .02, 9), DARK, -.02, 0, 0, 0, 0, -PI / 2).add(K.ring(.275, .03, 9), ROSE, .13, 0, 0, 0, PI / 2, 0);
      for (let j = 0; j < 10; j++) { const a = j / 10 * TAU; o.add(cone(.04, .15, 4), PALE, .1, Math.cos(a) * .2, Math.sin(a) * .2, a, 0, -PI / 2 - .5); if (j % 2) o.add(cone(.028, .1, 4), PALE, .05, Math.cos(a + .3) * .12, Math.sin(a + .3) * .12, a + .3, 0, -PI / 2 - .4); }
      for (let j = 0; j < 6; j++) { const a = (j + .5) / 6 * TAU; o3.add(cone(.03, .13, 4), '#ffd0d8', .06, Math.cos(a) * .07, Math.sin(a) * .07, 0, 0, -PI / 2); }
      if (i > 0 && i < 6) { const hood = on(drop.add(pivot(m, .06, .2, 0), i % 2 ? 2 : 3, .5, .6, (i - 3) * .4, 3)); hood.add(wedge(.3, .05, .34, .04, .14), PALE, .08, .04, 0, 0, 0, .25).add(cone(.04, .14, 4), ROSE2, -.02, .1, 0); }
      R.layer(1); o.add(cyl(.075, .075, .02, 7), '#ffffff', 0, 0, 0, 0, 0, -PI / 2); o3.add(orb(.07, 6, 4), '#fff2c0', .04, 0, 0); R.layer(2); X.lamp(o, .05, 0, 0, .05, .7); R.layer(0); o3.add(box(.02, .11, .035), DARK, .105, 0, 0);
      return { s, m, eye, sz, x: d[0], z: d[1], len: d[2], yaw: d[1] * .55, ph: i * 1.7 };
    });
    R.build([K.flat, glowMat, haloMat]); SP.build(root, [K.flat]);
    const spit = K.motes(group, 10, new T.OctahedronGeometry(.06), spitMat), from = [0, 0, 0];
    let turn = 0, lastT = 0, lunger = 1;
    return (dt, s) => {
      const f = st.frame(dt, s), { t, w, h, on: act, k, rage, up, mad, a } = f, tuck = 1 - up;
      if (k === 'charge' && a.t < lastT - .05) { turn++; lunger = [1, 5, 2, 4, 0, 6][turn % 6]; } lastT = k === 'charge' ? a.t : 9;
      pipes.forEach((p, i) => {
        const sing = .5 + .5 * Math.sin(t * (2.2 + mad * 3) + p.ph);
        let pitch = 1.42 + .04 * Math.sin(t * .6 + p.ph), yaw = p.yaw + .06 * Math.sin(t * .4 + p.ph), curl = -.2 - .04 * sing, sway = .03 + .05 * rage, wide = .82 + .3 * sing + .15 * rage, stretch = 1, snake = 0;
        // Ring: every pipe leans back and shuts, mouths to the sky; then all of them open at once.
        if (k === 'ring') { pitch += .22 * w - .12 * h; curl += .22 * w - .1 * h; wide = lerp(wide, .5, w) + 1.0 * h; sway += .1 * h; }
        // Spit: the tallest goes right back, swollen, and whips over.
        else if (k === 'spit') { if (i === 3) { pitch += .5 * w - .5 * h; curl += .12 * w - .2 * h; wide = lerp(wide, .55, w) + 1.0 * h; yaw = lerp(yaw, a.yaw, act); } else { pitch -= .12 * w * Math.sign(p.z || 1) * 0; yaw += .25 * w * Math.sign(p.z || 1); wide = lerp(wide, .6, w); } }
        // Lunge: one pipe coils down on itself, then goes out flat along the sea further than it is long.
        else if (k === 'charge' && i === lunger) { pitch = lerp(lerp(pitch, 1.75, w), .34, h); yaw = lerp(yaw, a.yaw, act); curl = lerp(lerp(curl, .06, w), -.1, h); snake = w * .55; stretch = lerp(1 - .25 * w, clamp(Math.hypot(a.dist, .3) * 1.04 / p.len, 1, 2.8), h); wide = lerp(wide, .6, w) + 1.1 * h; }
        else if (k === 'charge') wide = lerp(wide, .7, act);
        const seg = p.len / (NS - 1) * stretch * lerp(1, .8, tuck);
        SP.fk(p.s, p.x, -.32, p.z, yaw, pitch, seg, (j, q) => [Math.sin(t * .7 + p.ph + q * 3) * sway + (snake ? Math.sin(j * 2.1) * snake : 0), (q > .5 ? curl : .02 * Math.sin(t * .9 + p.ph + q * 5)) + (snake ? Math.cos(j * 2.1) * snake * .8 : 0) - tuck * .12]);
        SP.place(p.m, p.s); const sc = p.sz * clamp(wide, .4, 1.5) * (1 - f.dead * .5); p.m.scale.set(p.sz, sc, sc); p.eye.visible = f.ph >= 3;
      });
      SP.update(); drop.update(dt, f.ph); c2.visible = f.ph >= 2; c3.visible = f.ph >= 3; R.update();
      const g = Math.max(.2, up * (.6 + .3 * f.beat + .7 * act + .35 * mad));
      K.tint(glowMat, g, g * lerp(.18, .5, mad), g * lerp(.33, .3, mad)); K.tint(haloMat, .7 * g, .7 * g * .2, .7 * g * .3);
      spit.mesh.visible = k === 'spit' && a.after > -.3 && a.after < 1.2; if (spit.mesh.visible) volley(spit, 10, f, X.spot(pipes[3].m, .2, 0, 0, group, from), .7, .22);
      st.fx(dt, s, f, { at: [0, 0] });
    };
  };

  // ---- The Hermit Cathedral: a red hermit crab that wears a drowned cathedral for a shell. Striped copper roof, a
  //      rose window that burns over its eyes, buttresses, graves, and a steeple with the bell still hung in it.
  //      Asleep, only the steeple stands out of the sea ----
  info.hermitcathedral = { name: 'The Hermit Cathedral', attacks: ['slam', 'ring', 'charge'] };
  builders.hermitcathedral = (K, group) => {
    const { T, pivot, rock, wedge, box, cyl, cone, orb, rnd, pick } = K, X = tools(K);
    const STONE = '#d6cfba', STONE2 = '#a29b88', SLATE = '#24364a', VERD = '#4fa890', VERM = '#e4452a', VERM2 = '#b52c1c', CREAM = '#f6e6c6', DARK = '#141c24', BRONZE = '#b9801c';
    const st = stage(K, group, { sleep: -1.5, keel: .5, fx: { color: '#ffc04a', r: 1.55, ring: '#ffe6a0', rage: '#ff3a6a' } }), root = st.root, all = pivot(root), crab = pivot(all, .5, .1, 0), shell = pivot(all, -.05, .16, 0);
    const glowMat = K.glow('#ffc04a'), haloMat = K.shine('#ffc04a', .8);
    const R = K.rig(root), drop = K.shed(), on = p => X.on(R, R.bone(p)), os = on(shell), oc = on(crab);
    const roof = (l, h, w, n = 1) => { const g = new T.BoxGeometry(l, h, w, n, 1, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) p.setZ(i, p.getZ(i) * .03); return g; };
    const stripes = X.bands([SLATE, VERD], .15, 'x', 5), wall = (n, m) => n.y > .5 ? STONE2 : Math.abs(n.z) > .5 && m.y > .14 && m.y < .4 && Math.floor((m.x + 5) / .09) % 2 === 0 ? DARK : STONE;
    // The platform it all stands on, with the graveyard.
    os.add(K.stone(1.7, .1, .98, 3, .06), (n, m) => n.y > .5 ? STONE2 : SLATE, -.5, -.04, 0);
    for (let i = 0; i < 9; i++) { const x = -1.15 + i * .16, z = (i % 2 ? .42 : -.43); os.add(box(.012, .06, .035), CREAM, x, .04, z).add(box(.012, .02, .06), CREAM, x, .055, z); }
    // Nave, roof in two lengths (the front one is torn off), apse.
    os.add(new T.BoxGeometry(1.36, .5, .5, 15, 1, 1), wall, -.48, .25, 0, 0, 0, 0, 1, .04).add(roof(.92, .34, .58, 6), stripes, -.7, .67, 0, 0, 0, 0, 1, .04);
    const roofB = on(drop.add(pivot(shell, -.02, .67, 0), 2, .3, .9, .7, 2)); roofB.add(roof(.44, .34, .58, 3), stripes, 0, 0, 0, 0, 0, 0, 1, .04);
    os.add(cyl(.25, .25, .5, 8), wall, -1.16, .25, 0).add(cone(.28, .32, 8), VERD, -1.16, .66, 0);
    for (const sd of [1, -1]) for (let i = 0; i < 4; i++) { const pv = pivot(shell, -.95 + i * .32, .2, sd * .38), o = on(i === 1 && sd > 0 || i === 2 && sd < 0 ? drop.add(pv, 3, 0, .5, sd * .9, 2) : pv); o.add(box(.05, .46, .06), STONE, 0, .02, 0, sd * .42, 0, 0).add(box(.06, .3, .07), STONE2, 0, -.05, sd * .1).add(cone(.04, .1, 4), SLATE, 0, .14, sd * .1); }
    // West front: gable, portal with two lamps, two turrets, and the rose window.
    os.add(box(.05, .5, .56), STONE, .21, .25, 0).add(roof(.05, .36, .56), STONE, .21, .68, 0).add(box(.02, .22, .13), DARK, .24, .11, 0).add(cone(.09, .1, 4), DARK, .24, .26, 0, 0, PI / 4, 0, [.2, 1, 1]);
    for (let i = 0; i < 3; i++) os.add(box(.07, .025, .3 - i * .04), STONE2, .27 + i * .05, .0 - i * .03, 0);
    for (const sd of [1, -1]) { const pv = pivot(shell, .2, 0, sd * .31), o = on(sd < 0 ? drop.add(pv, 3, .5, .7, -.8, 2) : pv); o.add(cyl(.055, .065, .86, 6), STONE, 0, .43, 0).add(cone(.08, .26, 6), VERD, 0, .99, 0).add(box(.02, .1, .04), DARK, .05, .7, 0); R.layer(1); os.add(box(.02, .035, .02), '#ffffff', .25, .14, sd * .1); R.layer(0); }
    R.layer(1); os.add(cyl(.17, .17, .02, 12), '#ffffff', .235, .56, 0, 0, 0, PI / 2); R.layer(2); X.lamp(os, .3, .56, 0, .15, 1); R.layer(0);
    const rose = on(drop.add(pivot(shell, .25, .56, 0), 3, .9, .5, 0, 4)); rose.add(K.ring(.175, .022, 12), STONE, 0, 0, 0, 0, PI / 2, 0).add(K.ring(.07, .016, 8), STONE, 0, 0, 0, 0, PI / 2, 0); for (let i = 0; i < 4; i++) rose.add(box(.02, .34, .018), STONE, 0, 0, 0, i * PI / 4, 0, 0);
    // The steeple at the crossing: tower, open belfry, the bell, and a striped spire whose top half is lost first.
    const TX = -.62; os.add(new T.BoxGeometry(.36, 1.0, .36, 1, 5, 1), (n, m) => n.y > .5 ? STONE2 : m.y > .95 ? DARK : Math.floor(m.y / .1) % 3 === 0 ? STONE2 : STONE, TX, .7, 0, 0, 0, 0, 1, .04);
    for (const c of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) os.add(box(.07, .34, .07), STONE, TX + c[0] * .15, 1.36, c[1] * .15);
    os.add(box(.4, .05, .4), STONE2, TX, 1.55, 0).add(X.lathe([[.27, 0], [.14, .5]], 4, .125), X.bands([SLATE, VERD], .125, 'y'), TX, 1.57, 0, 0, PI / 4, 0, 1, .04);
    const top = on(drop.add(pivot(shell, TX, 2.07, 0), 2, -.4, .9, .5, 2)); top.add(X.lathe([[.14, 0], [.001, .55]], 4, .11), X.bands([VERD, SLATE], .11, 'y'), 0, 0, 0, 0, PI / 4, 0, 1, .04).add(box(.014, .16, .014), BRONZE, 0, .62, 0).add(box(.014, .014, .1), BRONZE, 0, .64, 0);
    const bell = pivot(shell, TX, 1.52, 0), obl = on(bell); obl.add(X.lathe([[.13, -.3], [.1, -.22], [.07, -.1], [.03, -.06]], 8), BRONZE, 0, 0, 0).add(box(.02, .1, .02), DARK, 0, -.03, 0).add(orb(.035, 5, 3), DARK, 0, -.32, 0);
    X.wreck(os, -.3, .82, .1, 1.2, .5, .7);
    // What shows inside once the roof is open, and the cracks of the last phase.
    R.layer(1); const c2 = pivot(shell), c3 = pivot(shell), o2 = on(c2), o3 = on(c3); o2.add(box(.4, .05, .4), '#ffffff', -.02, .5, 0); for (let i = 0; i < 4; i++) o2.add(box(.03, .14, .05), '#ffffff', TX + .19, .5 + i * .16, (i % 2 ? .06 : -.06), i % 2 ? .5 : -.5, 0, 0);
    for (let i = 0; i < 6; i++) o3.add(box(.14, .03, .05), '#ffffff', -1.0 + i * .12, .52 + (i % 2) * .05, .262, i % 2 ? 0 : 0, 0, i % 2 ? .6 : -.6); o3.add(cyl(.2, .2, .03, 12), '#ffffff', .25, .56, 0, 0, 0, PI / 2); R.layer(0);
    // The crab: carapace, eye stalks, feelers, two claws (the right one a crusher), six legs.
    oc.add(rock(.4, 2, .1), (n, m) => n.y > .5 && hash(Math.round(m.x * 9), Math.round(m.z * 9)) > .6 ? CREAM : n.y < -.2 ? VERM2 : VERM, -.05, 0, 0, 0, 0, 0, [1.1, .42, 1.45]).add(wedge(.2, .1, .3, .06, .16), VERM2, .42, -.03, 0);
    const stalks = [1, -1].map(sd => { const p = pivot(crab, .36, .08, sd * .14), o = on(p); o.add(cyl(.025, .04, .26, 5), VERM, 0, .13, 0).add(orb(.065, 6, 4), DARK, 0, .29, 0); R.layer(1); o.add(cyl(.04, .04, .03, 7), '#ffffff', .045, .31, 0, 0, 0, -1.0); R.layer(0); o.add(K.tube([[.06, 0, sd * .08], [.3, .12, sd * .2], [.6, .06, sd * .34]], .012, 3), VERM2); return p; });
    const claw = (sd, sz, fat) => {
      const sh = pivot(crab, .3, -.02, sd * .5), el = pivot(sh, .34 * sz, 0, 0), fin = pivot(el, .42 * sz, 0, -sd * .08 * sz), a = on(sh), p = on(el), fg = on(fin), fl = .44 * sz;
      a.add(wedge(.36 * sz, .14 * sz, .15 * sz, .18 * sz, .2 * sz), VERM, .17 * sz, 0, 0).add(box(.05 * sz, .17 * sz, .2 * sz), CREAM, .27 * sz, 0, 0).add(rock(.1 * sz, 3, .15), VERM2, .33 * sz, 0, 0);
      p.add(rock(.21 * sz, 7, .1), (n, m) => n.y > .55 ? CREAM : VERM, .2 * sz, 0, 0, 0, 0, 0, [1.3, .66, fat]).add(wedge(fl, .12 * sz, .13 * sz * fat, .04 * sz, .04 * sz), CREAM, .4 * sz + fl / 2, -.01 * sz, sd * (.085 * sz - fl * .06), 0, sd * .12, 0).add(cone(.036 * sz, .13 * sz, 4), DARK, .4 * sz + fl * 1.02, -.01 * sz, sd * (.085 * sz - fl * .15), 0, sd * .5, -PI / 2);
      for (let i = 0; i < 4; i++) p.add(cone(.024 * sz * fat, .06 * sz, 4), VERM2, .46 * sz + i * fl * .2, 0, sd * (.03 * sz - i * fl * .018), -sd * PI / 2, 0, 0).add(box(.05 * sz, .05 * sz, .3 * sz * fat), VERM2, (.08 + i * .09) * sz, .11 * sz, 0);
      fg.add(wedge(fl * 1.05, .1 * sz, .11 * sz * fat, .03 * sz, .03 * sz), CREAM, fl * .52, 0, sd * fl * .05, 0, -sd * .1, 0).add(rock(.075 * sz, 5, .15), VERM2, 0, 0, 0).add(cone(.034 * sz, .13 * sz, 4), DARK, fl * 1.06, 0, sd * fl * .13, 0, -sd * .5, -PI / 2);
      return { sh, el, fin, sd };
    };
    const big = claw(1, 1.75, 1.25), small = claw(-1, 1.15, .85), legs = [];
    for (const sd of [1, -1]) for (let i = 0; i < 3; i++) { const hip = pivot(crab, .12 - i * .2, -.04, sd * .5), knee = pivot(hip, .44, 0, 0); on(hip).add(wedge(.46, .15, .13, .11, .1), X.bands([VERM, VERM, CREAM], .1, 'x'), .23, 0, 0).add(rock(.06, i, .15), VERM2, .45, 0, 0); on(knee).add(wedge(.48, .11, .09, .04, .04), X.bands([VERM, CREAM], .12, 'x'), .24, 0, 0).add(cone(.026, .14, 4), DARK, .52, 0, 0, 0, 0, -PI / 2); legs.push({ hip, knee, sd, k: i, fan: .7 - i * .5, ph: (i % 2 ? PI : 0) + (sd > 0 ? 0 : PI) }); }
    R.build([K.flat, glowMat, haloMat]);
    let walk = 0, toll = 0, tollV = 0;
    return (dt, s) => {
      const f = st.frame(dt, s), { t, w, h, on: act, k, rage, up, mad, a } = f, mix = (b, wv, hv) => b + (wv - b) * w + (hv - b) * h, br = Math.sin(t * .9), dir = a.dz >= 0 ? 1 : -1;
      let tip = .14 + .02 * br + .06 * rage, rock2 = .03 * Math.sin(t * .6), lunge = 0, crouch = -.06 * rage, pitch = .03 * br, speed = .6 + (s.pace || 0) * 5 + mad * 1.5, stride = .05 + (s.pace || 0) * .2, push = 0;
      let by = -.9 - .3 * rage, bz = .1 + .3 * rage, be = 1.5 - .5 * rage, bf = .4 + .14 * Math.sin(t * .8) + .3 * rage * (.5 + .5 * Math.sin(t * 5)), sy = -.7 - .3 * rage, sz = .1 + .3 * rage, se = 1.4 - .5 * rage, sf = .36 + .2 * Math.sin(t * 1.3 + 2);
      // Slam: the crab comes right up out of the porch with the crusher over the gable and brings it down.
      if (k === 'slam') { by = lerp(by, -a.yaw, act); bz = mix(bz, 1.45, -.12); be = mix(be, .3, .2); bf = mix(bf, 1.1, 0); pitch = mix(pitch, .34, -.26); crouch = mix(crouch, -.18, .08); lunge = mix(0, -.14, .28); tip = mix(tip, .26, .02); sz = mix(sz, .8, -.1); }
      // Bell: the whole church is heaved over to one side and thrown back so the bell swings full.
      else if (k === 'ring') { rock2 = mix(rock2, .3, -.3); tip = mix(tip, .2, .1); crouch = mix(crouch, .08, -.06); push = (w - toll * .2) * 6 - (h > .1 ? 14 : 0); by = mix(by, -1.5, -1.2); sy = mix(sy, -1.5, -1.2); }
      // Charge: claws locked together in front as a ram, the church tipped right back, then everything forward.
      else if (k) { by = mix(by, -.25, -.1); be = mix(be, .7, .3); sy = mix(sy, -.25, -.1); se = mix(se, .7, .3); bf = mix(bf, 0, 0); sf = mix(sf, 0, 0); tip = mix(tip, .42, -.04); lunge = mix(0, -.22, .5); crouch = mix(crouch, .1, -.02); speed = 3 + 14 * act; stride = .1 + .3 * act; pitch = mix(pitch, -.1, .08); }
      const tuck = 1 - up;
      all.position.set(f.cy * lunge, 0, f.sy * lunge); all.rotation.y = lerp(0, f.face * .3, act);
      crab.position.y = .1 - crouch; crab.rotation.set(0, 0, pitch); shell.rotation.set(rock2, 0, tip); shell.position.y = .16 + .01 * br;
      // The bell is a pendulum: pushed by the rocking church, and it keeps tolling after.
      tollV += (-toll * 30 + push - rock2 * 20 * 0) * dt - tollV * .9 * dt; toll = clamp(toll + tollV * dt, -1.3, 1.3); bell.rotation.x = toll + .05 * Math.sin(t * 1.9);
      big.sh.rotation.set(0, by, lerp(bz, -.7, tuck)); big.el.rotation.y = lerp(be, 2.2, tuck); big.fin.rotation.y = Math.max(0, bf);
      small.sh.rotation.set(0, -sy, lerp(sz, -.7, tuck)); small.el.rotation.y = -lerp(se, 2.2, tuck); small.fin.rotation.y = -Math.max(0, sf);
      walk += dt * speed;
      for (const l of legs) { const q = walk + l.ph + l.k * .9, sw = Math.sin(q) * stride, lf = Math.max(0, Math.cos(q)) * stride * 1.2; l.hip.rotation.set(0, -l.sd * (PI / 2 - l.fan) + sw * l.sd, lerp(.6 + lf + crouch * 2, -.5, tuck)); l.knee.rotation.z = lerp(-1.5 - lf * .5 + crouch * 2, -2.5, tuck); }
      stalks.forEach((p, i) => p.rotation.set((i ? 1 : -1) * (-.2 + .12 * Math.sin(t * .9 + i * 2)), lerp(.3 * Math.sin(t * .5 + i), f.face * .5, act), -.5 + .12 * Math.sin(t * 1.1 + i) - tuck));
      drop.update(dt, f.ph); c2.visible = f.ph >= 2; c3.visible = f.ph >= 3; R.update();
      const g = Math.max(.25, up * (.65 + .3 * f.beat + .6 * act + .4 * mad));
      K.tint(glowMat, g, g * lerp(.75, .3, mad), g * lerp(.29, .45, mad)); K.tint(haloMat, .7 * g, .7 * g * lerp(.75, .3, mad), .7 * g * lerp(.29, .45, mad));
      st.fx(dt, s, f, { at: [-.6 * Math.cos(all.rotation.y), .6 * Math.sin(all.rotation.y)] });
    };
  };

  // ---- The Veil: a manta four boats from tip to tip, black above with white shoulder bars, striped tips and one
  //      gold eye-spot on each wing; the underside is a night sky. Asleep it is a shadow under the water. A mast and
  //      three harpoons with their lanterns still stand in its back ----
  info.theveil = { name: 'The Veil', attacks: ['charge', 'sweep', 'whirl'] };
  builders.theveil = (K, group) => {
    const { T, pivot, rock, wedge, box, cyl, cone, orb, rnd, pick } = K, X = tools(K);
    const BLACK = '#0d1120', INK = '#1b2046', INDIGO = '#2c3478', PALE = '#e6ebf0', GOLD = '#ffc928', WOOD = '#6a4a34';
    const st = stage(K, group, { sleep: -1.05, keel: 1.2, list: .2, fx: { color: '#9fd0ff', r: 1.7, whirl: '#cfe6ff', rage: '#ff5ad0' } }), root = st.root, mid = pivot(root);
    const glowMat = K.glow('#bfe2ff'), haloMat = K.shine('#bfe2ff', .8), starMat = K.glow('#dff0ff');
    // The wings: one sheet, moved point by point. v runs from tip to tip (-SPAN..SPAN), u from the leading edge back.
    const SPAN = 1.8, NV = 18, NU = 10, cols = NV * 2 + 1, rows = NU + 1, ntri = (cols - 1) * NU * 4;
    const pose = { amp: .2, ph: 0, droop: 0 };
    const surf = (v, u, top, out) => {
      const sgn = v < 0 ? -1 : 1, sp = Math.abs(v) / SPAN, xle = .64 - .92 * Math.pow(sp, 1.6), xte = -.78 + .44 * Math.pow(sp, .7), fl = pose.amp * Math.pow(sp, 1.7) * Math.sin(pose.ph - sp * 2.4) + pose.droop * sp * sp;
      const hump = .25 * Math.exp(-(v / .44) * (v / .44)) * Math.pow(Math.sin(PI * clamp(u * .96 + .02)), .8);
      out[0] = lerp(xle, xte, u); out[1] = fl + (top ? hump + .016 : -hump * .45 - .016) * (1 - sp * .8); out[2] = v * (1 - .1 * Math.abs(fl)); return out;
    };
    const topCol = (v, u) => {
      const sp = Math.abs(v) / SPAN, d = Math.hypot((Math.abs(v) - 1.02) / .26, (u - .48) / .3);
      if (d < .42) return GOLD; if (d < .8) return BLACK; if (d < 1.12) return PALE;
      if (sp > .76) return Math.floor(sp / .058) & 1 ? PALE : BLACK;
      if (u > .86) return INDIGO; if (sp > .1 && sp < .44 && u > .1 && u < .27) return PALE; if (sp < .045) return INK;
      return BLACK;
    };
    const posA = new Float32Array(ntri * 9), norA = new Float32Array(ntri * 9), colA = new Float32Array(ntri * 9), cells = [], cc = new T.Color(), grid = new Float32Array(cols * rows * 6), tmp = [0, 0, 0];
    for (let j = 0; j < cols - 1; j++) for (let i = 0; i < NU; i++) {
      const a = j * rows + i, b = (j + 1) * rows + i, c = a + 1, d = b + 1, v = (j + .5 - NV) / NV * SPAN, u = (i + .5) / NU;
      for (const [p, q, r, top] of [[a, c, b, 1], [b, c, d, 1], [a, b, c, 0], [b, d, c, 0]]) { const n = cells.length; cells.push([p * 6 + (top ? 0 : 3), q * 6 + (top ? 0 : 3), r * 6 + (top ? 0 : 3)]); cc.set(top ? topCol(v, u) : (hash(j, i) > .93 ? INDIGO : INK)); const f = 1 + (rnd() - .5) * .1; for (let k = 0; k < 3; k++) { colA[n * 9 + k * 3] = cc.r * f; colA[n * 9 + k * 3 + 1] = cc.g * f; colA[n * 9 + k * 3 + 2] = cc.b * f; } }
    }
    const wg = K.keep(new T.BufferGeometry()), pAttr = new T.BufferAttribute(posA, 3), nAttr = new T.BufferAttribute(norA, 3); pAttr.setUsage(T.DynamicDrawUsage); nAttr.setUsage(T.DynamicDrawUsage);
    wg.setAttribute('position', pAttr); wg.setAttribute('normal', nAttr); wg.setAttribute('color', new T.BufferAttribute(colA, 3));
    const wings = new T.Mesh(wg, K.flat); wings.frustumCulled = false; wings.castShadow = true; mid.add(wings);
    const lay = () => {
      for (let j = 0; j < cols; j++) for (let i = 0; i < rows; i++) { const o = (j * rows + i) * 6, v = (j - NV) / NV * SPAN, u = i / NU; surf(v, u, true, tmp); grid[o] = tmp[0]; grid[o + 1] = tmp[1]; grid[o + 2] = tmp[2]; surf(v, u, false, tmp); grid[o + 3] = tmp[0]; grid[o + 4] = tmp[1]; grid[o + 5] = tmp[2]; }
      for (let n = 0; n < cells.length; n++) {
        const c = cells[n], o = n * 9;
        for (let k = 0; k < 3; k++) { posA[o + k * 3] = grid[c[k]]; posA[o + k * 3 + 1] = grid[c[k] + 1]; posA[o + k * 3 + 2] = grid[c[k] + 2]; }
        const ax = posA[o + 3] - posA[o], ay = posA[o + 4] - posA[o + 1], az = posA[o + 5] - posA[o + 2], bx = posA[o + 6] - posA[o], by = posA[o + 7] - posA[o + 1], bz = posA[o + 8] - posA[o + 2];
        let x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx; const l = Math.hypot(x, y, z) || 1; x /= l; y /= l; z /= l;
        norA[o] = norA[o + 3] = norA[o + 6] = x; norA[o + 1] = norA[o + 4] = norA[o + 7] = y; norA[o + 2] = norA[o + 5] = norA[o + 8] = z;
      }
      pAttr.needsUpdate = true; nAttr.needsUpdate = true;
    };
    // Head, tail and what men left in it: rigid pieces on the middle of the body.
    const R = K.rig(root), drop = K.shed(), on = p => X.on(R, R.bone(p)), om = on(mid);
    om.add(box(.1, .05, .34), BLACK, .62, .0, 0).add(rock(.2, 2, .1), INK, .34, .12, 0, 0, 0, 0, [1.5, .5, 1.2]);
    const horns = [1, -1].map(sd => { const p = pivot(mid, .6, .0, sd * .2); on(p).add(wedge(.42, .1, .17, .05, .06), (n, m) => n.y > .3 ? BLACK : PALE, .2, 0, 0, 0, 0, 0).add(wedge(.16, .05, .07, .03, .03), PALE, .46, 0, -sd * .04, 0, sd * .9, 0); return { p, sd }; });
    for (const sd of [1, -1]) { R.layer(1); om.add(box(.09, .05, .03), '#ffffff', .5, .07, sd * .36, 0, sd * .5, 0); R.layer(2); X.lamp(om, .5, .09, sd * .38, .05, 1); R.layer(0); for (let i = 0; i < 4; i++) om.add(box(.02, .012, .13), PALE, .2 - i * .07, .2 - i * .012, sd * .3, 0, sd * .3, 0); }
    const tail = []; let tp = pivot(mid, -.74, .04, 0); for (let i = 0; i < 6; i++) { on(tp).add(wedge(.34, .05 - i * .006, .05 - i * .006, .042 - i * .006, .042 - i * .006), i % 2 ? PALE : BLACK, -.17, 0, 0, 0, PI, 0); tail.push(tp); tp = pivot(tp, -.34, 0, 0); }
    const mast = on(drop.add(pivot(mid, -.08, .25, .05), 2, -.5, .9, .4, 2)); mast.add(cyl(.016, .022, .62, 5), WOOD, 0, .3, 0, 0, 0, .2).add(box(.016, .016, .4), WOOD, -.07, .5, 0, .1, 0, .2).add(K.sheet([[[-.07, .5, -.19], [-.04, .26, -.12], [-.06, .5, .02]], [[-.06, .5, .02], [-.04, .26, -.12], [-.03, .3, .08]]]), PALE, 0, 0, 0).add(K.tube(K.arc([-.1, .58, 0], [.3, -.04, .2], .08, 5), .006, 3), '#cbb98f');
    [[.2, .2, -.24, .3, 0], [-.3, .16, .3, -.4, 3], [.05, .2, .34, .2, 3]].forEach((h, i) => { const pv = pivot(mid, h[0], h[1], h[2]), o = on(h[4] ? drop.add(pv, h[4], .2, .8, h[2] * 2, 3) : pv); o.add(cyl(.008, .008, .4, 4), WOOD, 0, .16, 0, h[3], 0, .3).add(K.tube(K.arc([-.05, .32, h[3] * .14], [-.3, -.06, h[3]], .1, 5), .005, 3), '#cbb98f'); R.layer(1); o.add(box(.03, .04, .03), '#ffd9a0', -.07, .3, h[3] * .12); R.layer(2); X.lamp(o, -.07, .3, h[3] * .12, .035, .8); R.layer(0); });
    // Phase 2: a row of eyes opens along each leading edge. Phase 3: the back splits along the spine and the sky shows.
    R.layer(1); const c2 = pivot(mid), c3 = pivot(mid), o2 = on(c2), o3 = on(c3);
    for (const sd of [1, -1]) for (let i = 0; i < 5; i++) { const v = sd * (.32 + i * .15); surf(v, .1, true, tmp); o2.add(box(.045, .03, .08), '#ffffff', tmp[0], tmp[1] + .012, v, 0, sd * .5, 0); }
    for (let i = 0; i < 9; i++) o3.add(box(.16, .03, .07), '#ffffff', .42 - i * .13, .268 - Math.abs(i - 3.2) * .012, (i % 2 ? .04 : -.04), 0, i % 2 ? .5 : -.5, 0);
    R.layer(0); R.build([K.flat, glowMat, haloMat]);
    const NSTAR = 46, stars = K.motes(mid, NSTAR, new T.OctahedronGeometry(.022), starMat), SV = []; stars.mesh.renderOrder = 6;
    for (let i = 0; i < NSTAR; i++) SV.push([(hash(i, 1) * 2 - 1) * SPAN * .92, .12 + .7 * hash(i, 2), i < 34 ? 0 : 1, .6 + hash(i, 3)]);
    let spin = 0;
    return (dt, s) => {
      const f = st.frame(dt, s), { t, w, h, on: act, k, rage, up, mad, a } = f, mix = (b, wv, hv) => b + (wv - b) * w + (hv - b) * h, sgn = a.dz >= 0 ? 1 : -1;
      let amp = lerp(.08, .2 + .08 * rage, up), rate = 1.3 + 1.6 * rage, droop = 0, x = 0, y = .07 + .03 * Math.sin(t * .8), z = 0, pitch = .04 * Math.sin(t * .65), roll = .03 * Math.sin(t * .5), yaw = 0, curl = .25;
      // Pass: it stands up out of the sea, belly and stars toward you, wings held high, and falls forward over the boat.
      if (k === 'charge') { pitch = mix(pitch, 1.0, -.22); y = mix(y, .78, .2); const go = mix(0, -.35, Math.max(1.2, a.dist * .95)); x = f.cy * go; z = f.sy * go; yaw = f.face * act; amp = mix(amp, .04, .3); droop = mix(0, .3, -.32); rate = 5; curl = mix(curl, .9, -.2); }
      // Sweep: it rolls onto one wing, the other standing in the air, and carves the low tip round through the front.
      else if (k === 'sweep') { roll = sgn * mix(0, -.55, 1.0); yaw = f.face + sgn * mix(0, .95, -1.0); y = mix(y, .32, .22); droop = mix(0, .12, .2); amp = mix(amp, .05, .05); const go = mix(0, -.15, .5); x = f.cy * go; z = f.sy * go; }
      // Whirl: wings pulled down like a bell, and round and round.
      else if (k === 'whirl') { spin += dt * (2.5 * w + 12 * h); yaw = spin; droop = mix(0, -.3, -.22); y = mix(y, .24, .16); amp = mix(amp, .04, .1); roll = mix(roll, .1, .25); }
      else if (k) { pitch = mix(pitch, .5, -.15); y = mix(y, .5, .15); droop = mix(0, .2, -.2); }
      if (k !== 'whirl') spin *= Math.max(0, 1 - dt * 4);
      pose.ph += dt * rate; pose.amp = amp; pose.droop = droop; lay();
      mid.position.set(x, y, z); mid.rotation.set(roll, yaw, pitch);
      horns.forEach(m => m.p.rotation.set(0, m.sd * (curl + .12 * Math.sin(t * 1.1 + m.sd)), -.1));
      tail.forEach((p, i) => p.rotation.set(0, .22 * Math.sin(t * 1.3 - i * .8) + (k === 'whirl' ? .3 * act : 0), i ? .03 * Math.sin(t * .9 - i) : -pitch * .6));
      drop.update(dt, f.ph); c2.visible = f.ph >= 2; c3.visible = f.ph >= 3; R.update();
      const g = Math.max(.25, up * (.6 + .3 * f.beat + .6 * act + .4 * mad));
      K.tint(glowMat, g * lerp(.75, 1, mad), g * lerp(.89, .4, mad), g * lerp(1, .85, mad)); K.tint(haloMat, .7 * g * lerp(.75, 1, mad), .7 * g * lerp(.89, .4, mad), .7 * g * lerp(1, .85, mad)); K.tint(starMat, lerp(.87, 1, mad), lerp(.94, .6, mad), lerp(1, .9, mad));
      for (let i = 0; i < NSTAR; i++) { const sv = SV[i]; surf(sv[0], sv[1], sv[2] === 1, tmp); stars.set(i, tmp[0], tmp[1] + (sv[2] ? .02 : -.03), tmp[2], sv[3] * (sv[2] ? .6 + .5 * mad : 1.2) * (.7 + .3 * Math.sin(t * 2 + i * 1.9)) * (.35 + .65 * up)); }
      stars.done();
      st.fx(dt, s, f, { at: [0, 0] });
    };
  };

  // ---- The Mangrove Mother: a mangrove that walks. Ten ringed roots carry a hunched trunk; a face of knotted wood
  //      looks out from under a canopy hung with lanterns, nests and somebody's stilt hut. Asleep she is an islet ----
  info.rootmother = { name: 'The Mangrove Mother', attacks: ['slam', 'beam', 'rain'] };
  builders.rootmother = (K, group) => {
    const { T, pivot, rock, wedge, box, cyl, cone, orb, rnd, pick } = K, X = tools(K);
    const BARK = '#35261f', BARK2 = '#7d5b3f', RING = '#dccba2', LEAF = '#1c5646', LEAF2 = '#2f8058', DARK = '#120d0c', ORANGE = '#ff9a2e';
    const st = stage(K, group, { sleep: -1.62, keel: .45, fx: { color: '#ffb347', r: 1.55, rage: '#ff4a26' } }), root = st.root, body = pivot(root), head = pivot(body, .56, 1.3, 0), face = pivot(head), crown = pivot(body, -.15, 1.5, 0);
    face.rotation.z = .62;
    const glowMat = K.glow(ORANGE), haloMat = K.shine(ORANGE, .8), seedMat = K.glow('#ffd070'), spikeMat = K.solid(new T.MeshLambertMaterial({ color: BARK2 }));
    const R = K.rig(root), drop = K.shed(), on = p => X.on(R, R.bone(p)), ob = on(body), oh = on(head), of = on(face), ocr = on(crown);
    const grain = (n, m) => (Math.floor((Math.atan2(n.z, n.x) / TAU + .5) * 14) & 1) ? BARK2 : BARK, leaf = (n, m) => n.y > .35 ? LEAF2 : n.y < -.4 ? DARK : LEAF;
    // Trunk: hunched forward, striped along the grain; a hub of root-knees under it.
    ob.add(K.tube([[-.05, .42, 0], [.02, .74, 0], [.22, 1.04, 0], [.5, 1.26, 0]], u => .29 - .07 * u, 8), grain).add(rock(.3, 3, .2), grain, -.02, .5, 0, 0, 0, 0, [1.1, .7, 1.1]);
    ob.add(K.tube([[.0, .9, 0], [-.3, 1.2, 0], [-.5, 1.5, 0]], u => .2 - .06 * u, 6), grain).add(K.tube([[-.3, 1.2, 0], [-.5, 1.4, .4], [-.6, 1.6, .55]], .07, 5), BARK).add(K.tube([[-.3, 1.2, 0], [-.5, 1.4, -.4], [-.6, 1.6, -.6]], .07, 5), BARK);
    // Head and face. The left eye is under a plate of bark until the first wound.
    oh.add(rock(.3, 4, .12), grain, 0, 0, 0, 0, 0, 0, [1.1, 1, 1.12]);
    of.add(rock(.1, 5, .2), BARK2, .3, -.03, 0, 0, 0, 0, [.8, 1.3, .8]).add(box(.06, .05, .34), DARK, .27, -.17, 0).add(wedge(.3, .06, .08, .03, .03), BARK, .2, .17, .14, .5, .3, .5).add(wedge(.3, .06, .08, .03, .03), BARK, .2, .17, -.14, -.5, -.3, .5);
    for (let i = 0; i < 6; i++) of.add(cone(.028, .1 + .04 * (i % 2), 4), RING, .285, -.2 - (i % 2) * .01, (i - 2.5) * .055, 0, 0, PI + (i % 2 ? .15 : -.1));
    const eyes = [1, -1].map(sd => { of.add(orb(.085, 6, 4), DARK, .24, .05, sd * .13, 0, 0, 0, [.6, 1, 1]); const p = pivot(face, .285, .05, sd * .13); R.layer(1); on(p).add(box(.03, .09, .09), '#ffffff'); R.layer(2); X.lamp(on(p), .04, 0, 0, .05, 1); R.layer(0); return p; });
    on(drop.add(pivot(face, .3, .07, -.13), 2, .7, .5, -.6, 3)).add(rock(.11, 6, .15), BARK2, 0, 0, 0, 0, 0, 0, [.4, 1.1, 1.1]);
    for (const sd of [1, -1]) oh.add(K.tube([[0, .2, sd * .15], [-.2, .5, sd * .3], [-.25, .8, sd * .25]], u => .06 - .04 * u, 4), BARK).add(K.tube([[-.2, .5, sd * .3], [-.45, .6, sd * .5]], .025, 3), BARK);
    // Canopy: one great clump, a few middling, small ones at the edges; blossom here and there. Two are torn away.
    const lamps = [], CL = [[-.1, .2, 0, .58, 0], [-.62, .12, .46, .44, 3], [-.62, .12, -.5, .44, 2], [.3, .22, .56, .36, 2], [.3, .22, -.56, .36, 0], [-1.05, -.02, 0, .42, 3], [-.34, .56, .0, .4, 0], [.62, .3, .0, .26, 0], [-.2, .0, .95, .26, 0], [-.3, .0, -.98, .26, 0]];
    CL.forEach((c, i) => {
      const pv = pivot(crown, c[0], c[1], c[2]), o = on(c[4] ? drop.add(pv, c[4], c[0], .7, c[2] * 1.5, 1.5) : pv), r = c[3];
      o.add(rock(r, i + 2, .24), leaf, 0, 0, 0, 0, i, 0, [1.15, .62, 1.15]).add(rock(r * .6, i + 12, .25), leaf, r * .5, r * .22, -r * .3, 0, 0, 0, [1, .6, 1]).add(rock(r * .5, i + 22, .25), leaf, -r * .4, r * .2, r * .45, 0, 0, 0, [1, .6, 1]);
      for (let k = 0; k < 4; k++) { const a = hash(i, k) * TAU, q = r * (.3 + .6 * hash(k, i)); o.add(orb(.03, 5, 3), ORANGE, Math.cos(a) * q, r * .5 * (1 - (q / r) * (q / r)) + .05, Math.sin(a) * q); }
      if (i % 2 === 1 || i === 4 || i === 0) { const lx = (i === 0 ? .5 : .12), lz = (i === 0 ? .3 : 0), drp = .3 + .2 * hash(i, 9); o.add(box(.006, drp, .006), DARK, lx, -r * .4 - drp / 2, lz); R.layer(1); o.add(box(.05, .07, .05), '#ffffff', lx, -r * .4 - drp - .03, lz); R.layer(2); X.lamp(o, lx, -r * .4 - drp - .03, lz, .05, 1); R.layer(0); o.add(box(.06, .012, .06), DARK, lx, -r * .4 - drp + .01, lz); }
    });
    // Nests, and a stilt hut with a ladder and a lit window.
    for (const p of [[-.34, .82, .1], [-.6, .42, .5]]) { ocr.add(cyl(.08, .05, .04, 7), BARK2, p[0], p[1], p[2]); for (let k = 0; k < 3; k++) ocr.add(orb(.022, 5, 3), RING, p[0] + (k - 1) * .03, p[1] + .03, p[2] + (k % 2) * .03); }
    ocr.add(box(.16, .012, .14), BARK2, .34, .44, -.5).add(box(.11, .08, .1), RING, .34, .49, -.5).add(cone(.1, .07, 4), ORANGE, .34, .565, -.5, 0, PI / 4, 0).add(box(.012, .3, .04), BARK2, .43, .3, -.5, 0, 0, .12);
    R.layer(1); ocr.add(box(.02, .035, .03), '#ffffff', .397, .49, -.5); R.layer(0);
    // The last wound: the trunk splits and the heartwood burns.
    R.layer(1); const c2 = pivot(body), c3 = pivot(body), o2 = on(c2), o3 = on(c3);
    for (let i = 0; i < 4; i++) o2.add(box(.05, .15, .05), '#ffffff', .22 + i * .02, .58 + i * .12, .2 - (i % 2) * .06, i % 2 ? .5 : -.5, 0, -.3);
    for (let i = 0; i < 6; i++) o3.add(box(.06, .16, .07), '#ffffff', .25 + i * .05, .55 + i * .13, (i % 2 ? .05 : -.05), i % 2 ? .5 : -.5, 0, -.5); for (let i = 0; i < 5; i++) o3.add(box(.14, .04, .06), '#ffffff', -.3 + i * .12, 1.02 + i * .04, (i % 2 ? .06 : -.06), 0, i % 2 ? .6 : -.6, .3);
    R.layer(0); R.build([K.flat, glowMat, haloMat]);
    // Roots: ten arches from the hub out into the sea, banded like bamboo.
    const SP = K.spines(), NR = 10, NS = 8, roots = [];
    for (let i = 0; i < NR; i++) { const a = (i + .5) / NR * TAU, sp = SP.spine(NS), th = .1 + .03 * hash(i, 4); SP.tube(sp, t => th * (1.15 - .6 * t), 5, (t, ar, k) => k % 3 === 1 ? RING : k % 3 === 2 ? BARK2 : BARK); roots.push({ sp, a, R: 1.05 + .3 * hash(i, 2), knee: .78 + .2 * hash(i, 6), ph: i * 2.51, front: Math.cos(a) > .75 }); }
    SP.build(root, [K.flat]);
    const seeds = K.motes(group, 12, new T.OctahedronGeometry(.05), seedMat), spikes = K.motes(group, 12, new T.ConeGeometry(.07, .5, 5), spikeMat), from = [0, 0, 0];
    let walk = 0;
    return (dt, s) => {
      const f = st.frame(dt, s), { t, w, h, on: act, k, rage, up, mad, a } = f, mix = (b, wv, hv) => b + (wv - b) * w + (hv - b) * h, br = Math.sin(t * .8), pace = clamp((s.pace || 0) * 4), tx = a.dx, tz = a.dz;
      walk += dt * (.9 + pace * 4 + mad * 1.2);
      let lean = .03 * br - .08 * rage, sink = .02 * br + .03 * Math.sin(walk * 2), twist = .05 * Math.sin(t * .31), nod = .05 * Math.sin(t * .6), shake = 0;
      // Slam: she sits back on her hind roots and the two front ones stand up out of the sea, then fall on you.
      if (k === 'slam') { lean = mix(lean, .3, -.2); sink = mix(sink, .12, -.1); twist = mix(twist, f.face * .6, f.face * .6); nod = mix(nod, .3, -.3); }
      // Root line: she squats and drives the front roots straight down; the bed answers along a line.
      else if (k === 'beam') { sink = mix(sink, -.26, -.18); lean = mix(lean, -.2, -.26); twist = mix(twist, f.face * .6, f.face * .6); nod = mix(nod, -.3, .2); }
      // Seed rain: the whole canopy is shaken.
      else if (k) { shake = w + h * .4; lean = mix(lean, .18, -.06); sink = mix(sink, .08, 0); nod = mix(nod, .25, 0); }
      const tuck = 1 - up;
      body.position.y = sink; body.rotation.set(0, twist, lean); head.rotation.set(0, lerp(.3 * Math.sin(t * .27), 0, act), nod);
      crown.rotation.set(shake * .1 * Math.sin(t * 31) + .02 * Math.sin(t * .9), 0, shake * .08 * Math.sin(t * 27) + .02 * br); crown.position.y = 1.5 + shake * .03 * Math.sin(t * 40);
      eyes.forEach((e, i) => { e.scale.y = Math.max(.1, (i === 1 && f.ph < 2 ? 0 : .35 + .65 * Math.max(mad, act)) * (1 - f.dead)); });
      const ct = Math.cos(twist), sn = Math.sin(twist);
      for (const r of roots) {
        const q = walk + r.ph, stride = .06 + pace * .2, lift = Math.max(0, Math.sin(q)) * stride * 1.6, fwd = Math.cos(q) * stride;
        let fx = Math.cos(r.a) * r.R + fwd, fy = -.5 + lift, fz = Math.sin(r.a) * r.R * 1.1, kx = Math.cos(r.a) * r.R * .6, ky = r.knee + sink * .5 + lift * .5, kz = Math.sin(r.a) * r.R * .66;
        if (r.front && k === 'slam') { const side = Math.sin(r.a) > 0 ? 1 : -1; fx = mix(fx, .9 * f.cy, tx - f.sy * side * .14); fy = mix(fy, 2.0, .02); fz = mix(fz, .9 * f.sy + side * .3, tz + f.cy * side * .14); kx = mix(kx, .55 * f.cy, tx * .5); ky = mix(ky, 1.5, 1.0); kz = mix(kz, .55 * f.sy + side * .25, tz * .5 + side * .1); }
        else if (r.front && k === 'beam') { fx = mix(fx, .62 * f.cy, .62 * f.cy); fz = mix(fz, .62 * f.sy + Math.sin(r.a) * .5, .62 * f.sy + Math.sin(r.a) * .5); fy = mix(fy, .1, -.9); ky = mix(ky, 1.25, .5); }
        else if (k === 'rain') { ky += .08 * shake * Math.sin(t * 30 + r.ph); }
        fy = lerp(fy, -.3, tuck); ky = lerp(ky, .5, tuck);
        const hx = Math.cos(r.a) * .2, hz = Math.sin(r.a) * .2, hy = .52 + sink, P = r.sp.pts;
        const x0 = hx * ct + hz * sn, z0 = -hx * sn + hz * ct;
        for (let j = 0; j < NS; j++) { const u = j / (NS - 1), m = 1 - u, b0 = m * m, b1 = 2 * m * u, b2 = u * u; P[j * 3] = b0 * x0 + b1 * kx * 1.25 + b2 * fx; P[j * 3 + 1] = b0 * hy + b1 * (ky * 1.6 - hy * .3) + b2 * fy; P[j * 3 + 2] = b0 * z0 + b1 * kz * 1.25 + b2 * fz; }
        SP.frame(r.sp);
      }
      SP.update(); drop.update(dt, f.ph); c2.visible = f.ph >= 2; c3.visible = f.ph >= 3; R.update();
      const g = Math.max(.3, up * (.65 + .25 * f.beat + .6 * act + .35 * mad));
      K.tint(glowMat, g, g * lerp(.6, .3, mad), g * lerp(.18, .12, mad)); K.tint(haloMat, .7 * g, .7 * g * lerp(.6, .3, mad), .7 * g * lerp(.18, .12, mad));
      seeds.mesh.visible = k === 'rain' && a.after > -.3 && a.after < 1.2; if (seeds.mesh.visible) volley(seeds, 12, f, i => X.spot(crown, -.2 + (i % 3) * .3, .4, (i % 4 - 1.5) * .4, group, from), 1.2, .34);
      // The root line: spikes come up one after another from her feet to the target and a little beyond.
      const line = k === 'beam' && a.after > -.5 && a.after < 1.3; spikes.mesh.visible = line;
      if (line) { for (let i = 0; i < 12; i++) { const u = (i + 1) / 10, at = a.after + .5 - u * .5, pop = at < 0 ? 0 : at < .12 ? at / .12 : Math.max(0, 1 - (at - .5) / .6), side = (i % 2 ? 1 : -1) * .07; spikes.set(i, .5 * f.cy + (tx - .5 * f.cy) * u - f.sy * side, -.28 + .34 * pop, .5 * f.sy + (tz - .5 * f.sy) * u + f.cy * side, pop > 0 ? .7 + .6 * hash(i, 2) : 0); } spikes.done(); }
      st.fx(dt, s, f, { at: [0, 0], quiet: true });
    };
  };

  // ---- The Moon Eel: a pale ribbon eel, one indigo line down its flank and a yellow fin the whole length of its back,
  //      lying coiled on the sea with its neck stood up tall. On its brow it carries a disc like the full moon, which
  //      wanes as it is hurt and turns to blood at the end. Paper lanterns have been floated out to it ----
  info.mooneel = { name: 'The Moon Eel', attacks: ['ring', 'beam', 'charge'] };
  builders.mooneel = (K, group) => {
    const { T, pivot, rock, wedge, box, cyl, cone, orb, rnd, pick } = K, X = tools(K);
    const PALE = '#eef0e0', SHADE = '#b9c6c8', INDIGO = '#27306e', YELLOW = '#ffd22e', DARK = '#141a3a', WOOD = '#5b4330';
    const st = stage(K, group, { sleep: -2.3, keel: .3, list: .4, fx: { color: '#fff3b8', r: 1.7, beam: '#fffbe0', ring: '#fff3b8', rage: '#ff2a2a' } }), root = st.root;
    const moonMat = K.glow('#fff6cc', { vertexColors: true }), haloMat = K.shine('#fff3b8', .8);
    const R = K.rig(root), drop = K.shed(), on = p => X.on(R, R.bone(p));
    // Lanterns on the water, and a mast the coil has taken.
    const float = pivot(root), ofl = on(float), LN = [];
    for (let i = 0; i < 11; i++) { const a = i / 11 * TAU + .2, r = 1.45 + .4 * hash(i, 3), x = Math.cos(a) * r, z = Math.sin(a) * r; LN.push([x, z]); ofl.add(box(.07, .015, .07), WOOD, x, .008, z, 0, i, 0); R.layer(1); ofl.add(box(.05, .06, .05), i % 3 ? '#ffd9a0' : '#ff9a70', x, .05, z, 0, i, 0); R.layer(0); }
    R.layer(2); for (let i = 0; i < 11; i += 2) X.lamp(ofl, LN[i][0], .06, LN[i][1], .035, .7); R.layer(0);
    // Head: slim, with the two leaf nostrils of a ribbon eel, a long lower jaw, barbels.
    const hd = pivot(root), oh = on(hd), jaw = pivot(hd, .05, -.07, 0), oj = on(jaw), moon = pivot(hd, .16, .2, 0); moon.rotation.z = .5;
    oh.add(wedge(.6, .26, .2, .12, .1), (n, m) => n.y > .4 ? YELLOW : Math.abs(n.z) > .5 && m.y > -.02 && m.y < .06 ? INDIGO : PALE, .26, 0, 0).add(rock(.15, 3, .1), PALE, -.02, 0, 0, 0, 0, 0, [1.2, .95, .75]);
    for (const sd of [1, -1]) { oh.add(K.sheet([[[.54, .02, sd * .03], [.74, .16, sd * .16], [.7, -.02, sd * .1]], [[.54, .02, sd * .03], [.66, .2, sd * .04], [.74, .16, sd * .16]]]), YELLOW, 0, 0, 0).add(cone(.014, .16, 3), YELLOW, .5, -.14, sd * .04, 0, 0, PI - .3); R.layer(1); oh.add(box(.07, .05, .02), '#fff0a0', .34, .05, sd * .085, 0, sd * .15, 0); R.layer(0); for (let q = 0; q < 4; q++) oj.add(cone(.014, .06, 3), PALE, .2 + q * .1, .035, sd * (.06 - q * .008)); }
    oj.add(wedge(.62, .07, .16, .03, .06), (n, m) => n.y < -.3 ? YELLOW : PALE, .3, -.02, 0);
    // The moon: three pieces, so that it can wane. Seas marked on it in grey.
    const om = on(moon), MR = .34, sector = (o, a0, a1) => { o.add(new T.CylinderGeometry(MR, MR, .05, Math.max(3, Math.round((a1 - a0) / .37)), 1, false, a0, a1 - a0), '#ffffff', 0, MR + .04, 0, 0, 0, PI / 2, 1, .02); };
    const om2 = on(drop.add(pivot(moon), 2, .3, .5, .9, 2)), om3 = on(drop.add(pivot(moon), 3, .3, .6, -.9, 2));
    R.layer(1); sector(om, -.5, 2.6); sector(om2, 2.6, 4.3); sector(om3, 4.3, TAU - .5);
    for (const c of [[.1, .16, .13, om], [-.06, -.1, .09, om], [.22, -.06, .06, om], [-.2, .12, .07, om2], [-.12, -.24, .06, om3], [.02, .3, .05, om]]) c[3].add(cyl(c[2], c[2], .012, 7), '#8d8a78', .032, MR + .04 + c[1] * .85, c[0] * .85, 0, 0, PI / 2, 1, 0);
    R.layer(2); X.lamp(om, -.03, MR + .04, 0, .17, .55, 18, 6); R.layer(0);
    om.add(K.tube([[0, 0, 0], [.0, .06, 0]], .05, 5), YELLOW);
    R.build([K.flat, moonMat, haloMat]);
    // Body: one long ribbon. A coil lying on the sea, then the neck.
    const SP = K.spines(), N = 46, NC = 28, sp = SP.spine(N), rad = t => { const k = t < .08 ? lerp(.25, 1, t / .08) : 1; return [.17 * k, .075 * k]; };
    SP.tube(sp, rad, 6, (t, ar, i) => ar < .17 || ar > .83 ? PALE : (ar > .24 && ar < .34) || (ar > .66 && ar < .76) ? (i % 5 === 4 ? PALE : INDIGO) : ar > .42 && ar < .58 ? SHADE : PALE);
    for (let i = 1; i < N - 1; i++) SP.piece(sp, i, K.sheet([[[-.07, .15, 0], [.07, .15, 0], [.09, .15 + (i % 2 ? .15 : .11), 0]], [[-.07, .15, 0], [.09, .15 + (i % 2 ? .15 : .11), 0], [-.05, .15 + (i % 2 ? .11 : .15), 0]]]), YELLOW).piece(sp, i, K.sheet([[[-.07, .15, 0], [.07, .15, 0], [.09, .15 + (i % 2 ? .15 : .11), 0]], [[-.07, .15, 0], [.09, .15 + (i % 2 ? .15 : .11), 0], [-.05, .15 + (i % 2 ? .11 : .15), 0]]], false), YELLOW);
    SP.build(root, [K.flat]);
    const mouth = [0, 0, 0];
    let turn = 0;
    return (dt, s) => {
      const f = st.frame(dt, s), { t, w, h, on: act, k, rage, up, mad, a } = f, mix = (b, wv, hv) => b + (wv - b) * w + (hv - b) * h, tx = a.dx, tz = a.dz;
      let tight = 1 + .04 * Math.sin(t * .7), lift = 0, rate = .22 + .5 * rage, open = .08 + .05 * Math.sin(t * 1.2) + .3 * rage, sway = .2;
      let hx = .42, hy = 1.95 + .08 * Math.sin(t * .9), hz = .22 * Math.sin(t * .4), dx = .9, dy = -.5, dz = 0, bright = 1;
      // Coil: the rings are drawn in tight and stood up out of the water, then thrown out flat all at once.
      if (k === 'ring') { tight = mix(tight, .6, 1.55); lift = mix(0, .3, .02); rate = mix(rate, 2.5, 6); hy = mix(hy, 2.15, 1.5); dy = mix(dy, -.2, -.7); }
      // Moon beam: the head goes up and back until the moon stands over everything, then bows it at you.
      else if (k === 'beam') { hx = mix(hx, .0, .6); hy = mix(hy, 2.3, 1.75); hz = mix(hz, 0, 0); const l = Math.hypot(tx, tz, 2) || 1; dx = mix(dx, tx / l * .6, tx / l); dz = mix(dz, tz / l * .6, tz / l); dy = mix(dy, .1, -1.75 / l); bright = 1 + 1.2 * act; sway = mix(sway, .05, 0); }
      // Strike: the neck folds back on itself and goes out head first, flat over the water.
      else if (k) { hx = mix(hx, -.35 * f.cy, tx * .95); hz = mix(hz, -.35 * f.sy, tz * .95); hy = mix(hy, 1.55, .3); dx = mix(dx, f.cy, f.cy); dz = mix(dz, f.sy, f.sy); dy = mix(dy, -.1, -.12); open = mix(open, .3, .9); sway = mix(sway, .5, 0); }
      const tuck = 1 - up; hy = lerp(hy, .6, tuck); turn += dt * rate; const dl = Math.hypot(dx, dy, dz) || 1; dx /= dl; dy /= dl; dz /= dl;
      const P = sp.pts;
      for (let i = 0; i < NC; i++) { const q = i / (NC - 1), th = turn + q * 1.75 * TAU, r = lerp(1.2, .42, q) * tight; P[i * 3] = Math.cos(th) * r; P[i * 3 + 1] = -.03 + lift * (.4 + .6 * q) + .07 * Math.sin(th * 3 - t * 1.3) + .12 * q; P[i * 3 + 2] = Math.sin(th) * r; }
      const o = (NC - 1) * 3, o1 = (NC - 2) * 3, x0 = P[o], y0 = P[o + 1], z0 = P[o + 2], tl = Math.hypot(P[o] - P[o1], P[o + 1] - P[o1 + 1], P[o + 2] - P[o1 + 2]) || 1, rl = Math.max(.6, Math.hypot(hx - x0, hy - y0, hz - z0) * .45);
      const x1 = x0 + (P[o] - P[o1]) / tl * .35, y1 = y0 + rl * 1.1, z1 = z0 + (P[o + 2] - P[o1 + 2]) / tl * .35, x2 = hx - dx * rl, y2 = hy - dy * rl, z2 = hz - dz * rl;
      for (let i = NC; i < N; i++) { const q = (i - NC + 1) / (N - NC), m = 1 - q, b0 = m * m * m, b1 = 3 * m * m * q, b2 = 3 * m * q * q, b3 = q * q * q, sw = sway * Math.sin(q * PI) * Math.sin(q * 5 - t * 1.4); P[i * 3] = b0 * x0 + b1 * x1 + b2 * x2 + b3 * hx - dz * sw; P[i * 3 + 1] = b0 * y0 + b1 * y1 + b2 * y2 + b3 * hy; P[i * 3 + 2] = b0 * z0 + b1 * z1 + b2 * z2 + b3 * hz + dx * sw; }
      SP.frame(sp, 0, 1, 0, [-dx, -dz]); SP.update(); SP.place(hd, sp); hd.scale.setScalar(1.25); jaw.rotation.z = -open * up;
      float.position.y = -root.position.y * (1 - f.dead); float.rotation.y = t * .03;
      drop.update(dt, f.ph); R.update();
      const g = Math.max(.3, (.35 + .65 * up) * (.8 + .12 * f.beat) * bright);
      const mg = Math.min(1.05, g); K.tint(moonMat, mg, mg * lerp(.95, .22, mad * mad), mg * lerp(.74, .16, mad * mad)); K.tint(haloMat, .6 * g, .6 * g * lerp(.95, .2, mad * mad), .6 * g * lerp(.72, .14, mad * mad));
      st.fx(dt, s, f, { at: [0, 0], mouth: X.spot(moon, .06, MR + .04, 0, group, mouth), beamW: .24 });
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
