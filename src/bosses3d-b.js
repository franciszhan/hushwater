// Hushwater: nine more bosses, the old fears of the deep sea. Loaded after bosses3d.js; it adds its ids to HushBosses
// (kinds, has, build) and changes nothing else, so they are built, fed and disposed of exactly like the first eleven:
// HushBosses.build(T, id, seed, { material }) -> { group, radius, kind, update(dt, s), dispose() }
//   s = { time, awake 0..1, hp 0..1, phase 1|2|3, hurt 0..1, pace, turn, attack: null | { kind, t, warn, live, dx, dz } }
//   Y up, facing +X, the water is y = 0. These are bigger than one unit: most of each is under the water.
//   hp <= 0 (or s.dead) plays the death: each one sinks in its own way over about three seconds.
// HushBosses.info[id] = { name, title, attacks: [three kinds it has its own moves for] }
//   kunwhale      Kun, the Sea That Swims      slam (breach), sweep (flukes), rain (spout)
//   taotiemaw     The Hungering Face           charge (bite), beam (roar), ring
//   lanternwidow  The Lantern Widow            sweep (the lantern), spit, charge
//   bellmother    The Drowned Bell             ring (toll), rain (stingers), whirl
//   thousandeyes  The Shoal With One Mind      whirl, beam (a stream of fish), charge (an arrow)
//   stormroc      Peng of the Squall           slam (dive), sweep (wing), rain (lightning)
//   boneferry     The Bone Ferry               rain (broadside), charge (ram), beam
//   inkempress    The Ink Empress              spit (ink), ring (colour flash), slam / sweep (the two long arms)
//   mirrorkoi     The Mirror Koi               slam (leap), sweep (tail), charge (mirror dash)
// Every body: a few meshes (rig layers: painted body, lamps, halos, wounds), parts thrown off at phases 2 and 3.
(() => {
  'use strict';
  const base = globalThis.HushBosses || null;
  if (base && base.has('kunwhale')) return;

  // ---- the kit, the same one bosses3d.js builds with (copied: that file keeps it private) ----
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

  // What these nine share: a root that rises from sleep, a body pivot the moves turn, one rig of bones in four layers
  // (0 painted body, 1 lamps, 2 halos, 3 wounds), and the numbers every move is written in.
  function stage(K, group, sleepY, wakeY, fxo, lamp = '#ffffff', wound = '#ffffff') {
    const root = K.pivot(group), body = K.pivot(root), R = K.rig(body), rise = common(K, root, sleepY, wakeY), hitter = striker(), fx = effects(K, group, fxo);
    const lampMat = K.glow(lamp, { vertexColors: true }), haloMat = K.shine(lamp, .8), woundMat = K.glow(wound, { vertexColors: true });
    const part = (parent, x = 0, y = 0, z = 0) => { const p = K.pivot(parent || body, x, y, z), b = R.bone(p), o = { p, add(...g) { R.add(b, ...g); return o; }, L(n) { R.layer(n); return o; } }; return o; };
    let death = 0, p2 = 0, p3 = 0;
    const begin = (dt, s) => {
      const up = rise(s), a = hitter(dt, s.attack), ph = s.phase | 0, raw = s.pace || 0;
      death = clamp(death + (s.dead || (s.hp !== undefined && s.hp <= 0) ? dt / 2.8 : -dt * 3));
      p2 += ((ph >= 2 ? 1 : 0) - p2) * Math.min(1, dt * 2.5); p3 += ((ph >= 3 ? 1 : 0) - p3) * Math.min(1, dt * 2.5);
      return { up, a, t: s.time || 0, ph, p2, p3, mad: ph >= 3 ? 1 : ph === 2 ? .5 : 0, w: a.wind * up, h: a.hit * up, on: Math.max(a.wind, a.hit) * up, k: a.kind, dead: smooth(death), dying: death,
        pace: clamp(raw > 1 ? raw / 140 : raw), tuck: 1 - up, side: a.dz >= 0 ? 1 : -1 };
    };
    return { root, body, R, part, begin, fx, lampMat, haloMat, woundMat, mats: [K.flat, lampMat, haloMat, woundMat], layer(n) { R.layer(n); } };
  }
  // A lamp with its light round it: a lit shape in layer 1, a halo in layer 2. Leaves the rig on layer 0.
  const lampOn = (K, S, o, geometry, colour, x, y, z, r, k = 1) => { S.layer(1); o.add(geometry, colour, x, y, z, 0, 0, 0, 1, 0); S.layer(2); K.halo(o, x, y, z, r, k); S.layer(0); };
  // A run of numbers read as a curve over 0..1.
  const curve = arr => t => { const f = clamp(t) * (arr.length - 1), i = Math.min(arr.length - 2, Math.floor(f)); return lerp(arr[i], arr[i + 1], f - i); };
  // Faces coloured by where they are: stripes, rings and spots cut hard, the way a print is.
  const bands = (axis, width, list, off = 0) => (n, m) => list[((Math.floor((m[axis] + off) / width) % list.length) + list.length) % list.length];

  // ---- Kun, the Sea That Swims: a whale whose back is an island. Pines, a red gate, a stone lamp and a junk it once
  //      came up under. Asleep it IS an island. It stands on its tail to breach, whips its flukes, and spouts ----
  builders.kunwhale = (K, group) => {
    const { pivot, rock, wedge, box, cyl, cone, orb, rnd } = K;
    const INK = '#18223c', INK2 = '#24335c', BONE = '#e8dfc8', BONE2 = '#b8ad94', MOSS = '#3f6e44', MOSS2 = '#6a9a4e', RED = '#dc3626', WOOD = '#6a4a32', WOOD2 = '#8a6644', STONE = '#7f8480', OCHRE = '#d0a758';
    const S = stage(K, group, -.26, 0, { color: '#9fd8ff', r: 1.8, rage: '#ff5a30' }, '#ffd58a', '#ff6a3a'), drop = K.shed();
    const SP = K.spines(), N = 24, sp = SP.spine(N), X0 = -1.7, LEN = 3.05, CY = -.17;
    const rad = t => { const b = .05 + .47 * smooth(t / .5) * (1 - .32 * smooth((t - .7) / .3)), cap = t > .97 ? .55 : 1; return [b * .8 * cap, b * 1.1 * cap]; };
    SP.tube(sp, rad, 14, (t, ar, i) => {
      const belly = Math.abs(ar - .5), j = Math.floor(ar * 14);
      if (t < .2) return i % 2 ? BONE : INK;                                   // ringed tail stock
      if (belly < .2 && t > .5) return j % 2 ? BONE : BONE2;                    // throat pleats
      if (belly < .17 + .05 * Math.sin(t * 40)) return BONE;
      const flank = Math.min(ar, 1 - ar); if (flank > .1 && flank < .32 && i % 2 === 0 && j % 2 === 0 && t > .24 && t < .92) return BONE;   // rows of pale spots
      return (i + j * 3) % 7 === 0 ? INK2 : INK;
    });
    SP.piece(sp, N - 1, orb(.2, 8, 5), INK, -.02, 0, 0, 0, 0, 0, [.7, .82, 1.2]).piece(sp, N - 1, box(.03, .03, .34), BONE, .1, -.1, 0);
    // flukes, each with a pale notched edge
    for (const sd of [1, -1]) { const th = -sd * (PI / 2 + .5), dx = Math.cos(th), dz = -Math.sin(th);
      SP.piece(sp, 0, wedge(.72, .07, .36, .03, .05), INK, dx * .34, 0, dz * .34, 0, th, 0).piece(sp, 0, wedge(.6, .03, .1, .02, .03), BONE, dx * .36 - .16, .02, dz * .36, 0, th, 0); }
    SP.piece(sp, 0, rock(.12, 2, .1), INK2, 0, 0, 0, 0, 0, 0, [1.4, .6, 1.2]);
    // barnacle rings along the flanks
    for (let i = 0; i < 16; i++) { const st = 7 + Math.floor(rnd() * 13), r = rad(st / (N - 1)), a = (rnd() < .5 ? 1 : -1) * (.9 + rnd() * .5); SP.piece(sp, st, cyl(.035, .045, .02, 6), BONE, (rnd() - .5) * .1, Math.cos(a) * r[0], Math.sin(a) * r[1], a, 0, 0); }
    const isle = S.part(), chest = S.part(), head = S.part(), on = (p, x, y, z) => S.part(p, x, y, z), TOP = .4;
    // the island: one big mound, a few stones, moss on what looks up
    const mossy = K.grown([STONE, '#6c716e'], [MOSS, MOSS2, MOSS], .3, .4);
    isle.add(rock(.36, 3, .22), mossy, -.05, TOP - .05, 0, 0, 0, 0, [1.7, .42, 1.05]).add(rock(.2, 5, .25), mossy, .34, TOP - .04, .12, 0, 1, 0, [1.3, .5, 1]).add(rock(.16, 6, .25), mossy, -.5, TOP - .05, -.1, 0, 2, 0, [1.3, .55, 1])
      .add(rock(.1, 8, .3), STONE, .1, TOP + .06, -.26).add(rock(.07, 9, .3), STONE, -.3, TOP + .05, .26);
    const pine = (o, x, y, z, hgt, lean = 0) => { o.add(cyl(.012 * hgt * 4, .02 * hgt * 4, hgt, 5), WOOD, x + lean * hgt * .4, y + hgt / 2, z, 0, 0, -lean);
      for (let k = 0; k < 3; k++) o.add(cone(hgt * (.42 - k * .1), hgt * .16, 7), k % 2 ? '#2f5a3c' : '#234a36', x + lean * hgt * (.55 + k * .22) + (k - 1) * hgt * .08, y + hgt * (.55 + k * .22), z + (k % 2 ? .03 : -.03) * hgt * 3, 0, k, -lean * .5); };
    pine(isle, -.12, TOP + .08, -.06, .42, .25); pine(isle, -.4, TOP + .04, .08, .3, -.2); pine(isle, .12, TOP + .06, .2, .24, .3); pine(isle, -.62, TOP - .02, -.12, .2, -.3);
    const lost = on(drop.add(pivot(isle.p, -.22, TOP + .1, -.3), 3, -.2, .9, -.7, 2)); pine(lost, 0, 0, 0, .34, .1);
    // the gate: two red posts and a tie; its black lintel goes at phase 2
    for (const sd of [1, -1]) isle.add(cyl(.026, .032, .46, 6), RED, .52 + sd * .2, TOP + .23, -.04).add(box(.07, .03, .07), INK, .52 + sd * .2, TOP + .02, -.04);
    isle.add(box(.52, .04, .035), RED, .52, TOP + .36, -.04);
    const lintel = on(drop.add(pivot(isle.p, .52, TOP + .47, -.04), 2, .5, .8, .3, 3)); lintel.add(box(.7, .045, .07), INK).add(box(.6, .04, .055), RED, 0, -.042, 0).add(box(.06, .1, .04), OCHRE, 0, -.08, 0);
    // the junk, broken across the stones, and its lamp
    isle.add(wedge(.56, .13, .2, .09, .05), WOOD, -.02, TOP + .12, .34, .25, .35, .12).add(box(.4, .02, .17), WOOD2, -.03, TOP + .19, .35, .25, .35, .12).add(box(.14, .1, .14), WOOD2, -.24, TOP + .21, .43, .25, .35, .12).add(box(.16, .02, .18), RED, -.24, TOP + .27, .44, .25, .35, .12);
    isle.add(cyl(.014, .018, .22, 5), WOOD, .02, TOP + .3, .33, .25, 0, .1);
    const mast = on(drop.add(pivot(isle.p, .03, TOP + .4, .36), 2, -.2, .7, .8, 3)); mast.add(cyl(.01, .014, .44, 5), WOOD, 0, .2, 0, .25, 0, .1).add(box(.012, .3, .3), OCHRE, .0, .22, 0, .25, .35, .1);
    for (let k = 0; k < 4; k++) mast.add(box(.016, .012, .32), WOOD, 0, .1 + k * .08, .02 * k - .03, .25, .35, .1);
    // a stone lamp at the gate and a lamp on the junk's stern
    isle.add(cyl(.02, .03, .12, 6), STONE, .26, TOP + .12, -.2).add(cone(.06, .04, 6), STONE, .26, TOP + .24, -.2);
    lampOn(K, S, isle, box(.045, .045, .045), '#ffffff', .26, TOP + .2, -.2, .05); lampOn(K, S, isle, box(.035, .04, .035), '#ffffff', -.3, TOP + .33, .46, .04, .8);
    // flippers: long, pale, knuckled
    const fl = [1, -1].map(sd => { const o = on(chest.p, .05, -.18, sd * .4); o.add(wedge(.95, .05, .26, .03, .08), BONE, 0, 0, sd * .46, 0, -sd * PI / 2, 0).add(wedge(.5, .06, .22, .05, .2), INK, 0, .01, sd * .2, 0, -sd * PI / 2, 0);
      for (let k = 0; k < 5; k++) o.add(rock(.04, k, .2), BONE2, .1 - k * .01, 0, sd * (.3 + k * .13)); return o.p; });
    // eyes, small and old, far down the head
    for (const sd of [1, -1]) { head.add(orb(.06, 6, 4), '#0d1220', .0, -.02, sd * .34); lampOn(K, S, head, orb(.028, 5, 3), '#ffffff', .01, -.01, sd * .385, .03, .7); }
    // wounds: lit gashes across the back and the head
    const c2 = on(isle.p), c3 = on(head.p); S.layer(3);
    for (const g of [[.75, .3, .3, .5], [.82, .27, -.2, -.4], [-.85, .3, .22, .3]]) c2.add(box(.3, .03, .05), '#ffffff', g[0], g[1], g[2], 0, g[3], 0).add(box(.16, .03, .04), '#ffffff', g[0] + .1, g[1], g[2] + .08, 0, g[3] + 1, 0);
    for (const g of [[-.25, .26, .16, .5], [-.1, .25, -.2, -.6], [-.5, .3, -.05, 1.3]]) c3.add(box(.28, .03, .05), '#ffffff', g[0], g[1], g[2], 0, g[3], 0).add(box(.14, .03, .04), '#ffffff', g[0] + .08, g[1], g[2] - .08, 0, g[3] + 1.1, 0);
    S.layer(0);
    SP.build(S.body, [K.flat]); S.R.build(S.mats);
    const mist = K.glow('#eaf8ff', { transparent: true, opacity: .8 }), spout = K.motes(S.body, 20, new K.T.OctahedronGeometry(.075), mist), blow = [0, 0, 0]; spout.mesh.renderOrder = 6;
    let jet = 0;
    return (dt, s) => {
      const f = S.begin(dt, s), { t, w, h, a, k, on: act } = f, P = sp.pts;
      let pitch = .015 * Math.sin(t * .6), lift = .02 * Math.sin(t * .5), yaw = 0, lunge = 0, tailSide = 0, tailUp = 0, arch = 0, want = Math.max(0, Math.sin(t * .55) - .9) * 5;
      if (k === 'slam') { pitch += 1.0 * w - .1 * h; lift += .62 * w - .14 * h; lunge = -.25 * w + .4 * h; yaw = -a.yaw * .5 * act; tailUp = -.1 * w; }
      else if (k === 'sweep') { tailSide = f.side * (-1.1 * w + 1.5 * h); tailUp = .5 * act; yaw = f.side * (.35 * w - .5 * h); pitch -= .12 * act; }
      else if (k === 'rain') { arch = .3 * w - .1 * h; lift += .14 * w; want = Math.max(want, .5 * w + 1.6 * h); pitch += .1 * w; }
      else if (k) { pitch += .35 * w - .1 * h; lift += .2 * w; lunge = -.1 * w + .2 * h; }
      jet += (want - jet) * Math.min(1, dt * 6);
      S.body.position.set(Math.cos(a.yaw) * lunge, lift - f.dead * 1.0, Math.sin(a.yaw) * lunge); S.body.rotation.set(f.dead * 1.4, yaw, pitch);
      for (let i = 0; i < N; i++) {
        const u = i / (N - 1), tail = (1 - u) * (1 - u), beat = Math.sin(t * (.9 + f.pace * 2) - u * 4.2);
        P[i * 3] = X0 + LEN * u - Math.abs(tailSide) * tail * .35; P[i * 3 + 1] = CY + beat * .06 * tail * (1 + f.pace * 2 + f.mad) + tailUp * tail * 1.5 + arch * Math.sin(u * PI) - f.dead * tail * .3;
        P[i * 3 + 2] = tailSide * tail + Math.sin(t * .45 + u * 3) * .05 * tail;
      }
      SP.frame(sp, 0, 1, 0); SP.place(isle.p, sp, 12); SP.place(chest.p, sp, 16); SP.place(head.p, sp, N - 3);
      fl.forEach((p, i) => { const sd = i ? -1 : 1; p.rotation.set(sd * (.25 + .2 * Math.sin(t * .7 + i) - .9 * (k === 'slam' ? w : 0) + .5 * h + f.tuck * .5), sd * (.35 + .5 * (k === 'slam' ? w : 0)), 0); });
      drop.update(dt, f.ph); c2.p.visible = f.ph >= 2; c3.p.visible = f.ph >= 3; SP.update(); S.R.update();
      const beat = .5 + .5 * Math.sin(t * (2 + f.mad * 7)), gl = (.6 + .4 * beat) * (1 - f.dead);
      K.tint(S.lampMat, lerp(1, 1, f.p3) * gl, lerp(.84, .3, f.p3) * gl, lerp(.54, .12, f.p3) * gl); K.tint(S.haloMat, .9 * gl * f.up, lerp(.7, .25, f.p3) * gl * f.up, lerp(.4, .1, f.p3) * gl * f.up);
      K.tint(S.woundMat, 1, .35 + .3 * beat, .2); K.tint(mist, 1, lerp(.97, .5, f.p3), lerp(1, .45, f.p3));
      // the spout: a breath now and then, a tower when it means it
      SP.at(sp, N - 4, blow);
      for (let i = 0; i < 20; i++) { const life = (t * (1.1 + .5 * hash(i, 2)) + hash(i, 7)) % 1, sp2 = .05 + .1 * life, an = hash(i, 4) * TAU, hgt = (.45 + 1.3 * Math.min(1.4, jet)) * (.6 + .4 * hash(i, 5));
        spout.set(i, blow[0] + .12 + Math.cos(an) * sp2 * (1 + life * 2), blow[1] + .3 + hgt * (1 - (1 - life) * (1 - life)), blow[2] + Math.sin(an) * sp2 * (1 + life * 2), f.up * Math.min(1, jet) * (i / 20 < .35 + jet ? 1 : 0) * Math.sin(life * PI) * (.7 + hash(i, 3))); }
      spout.done(); S.fx(dt, s, a, f.up);
    };
  };

  // ---- The Hungering Face: a bronze mask as tall as a cliff and nothing behind it. Ringed eyes, scrolled horns, a
  //      nose ridge, flanged cheeks; its lower jaw is a toothed gate that falls flat on the water to open the red throat ----
  builders.taotiemaw = (K, group) => {
    const { pivot, wedge, box, cyl, cone, rnd } = K;
    const BR = '#2e8273', BR2 = '#3f9a86', DARK = '#10302e', GOLD = '#e2a83a', PALE = '#f0e4c2', REDP = '#c62f1c', WOOD = '#6a4a32';
    const S = stage(K, group, -1.0, 0, { color: '#ff8a4a', r: 1.6, beam: '#ff5a2a', ring: '#ffd0a0' }, '#ff5a2a', '#ff3a1a'), drop = K.shed();
    const face = S.part(S.body, .5, -.02, 0), jaw = S.part(S.body, .52, -.04, 0), on = (p, x, y, z) => S.part(p, x, y, z);
    // the plate, stepped like a cast vessel; bronze gone green with gold left on what stands proud
    face.add(K.stone(1.75, .2, 1.56, 3, .04), (n, m) => m.x > -.62 ? DARK : (Math.abs(m.z) > .6 && Math.floor((m.x + 9) / .16) % 2 ? BR2 : BR), -.875, 0, 0)
      .add(K.stone(.5, .16, 1.9, 5, .05), BR, -1.5, .02, 0).add(box(.07, .06, 1.6), GOLD, -.63, .11, 0).add(box(.05, .05, 1.94), GOLD, -1.27, .11, 0).add(box(.06, .06, 1.9), DARK, -1.74, .1, 0);
    // flanges down both cheeks, notched
    for (const sd of [1, -1]) for (let i = 0; i < 6; i++) face.add(box(.15, .2, .13), i % 2 ? GOLD : DARK, -.7 - i * .2, .0, sd * (.83 + (i % 2 ? .02 : .05)));
    // nose ridge and nostril coils
    face.add(wedge(.72, .12, .12, .24, .26), (n, m) => Math.floor((m.x + 9) / .11) % 2 ? GOLD : DARK, -.96, .17, 0).add(wedge(.16, .24, .3, .1, .2), GOLD, -.56, .17, 0);
    for (const sd of [1, -1]) face.add(cyl(.09, .09, .06, 8), DARK, -.72, .13, sd * .2).add(cyl(.05, .05, .08, 8), GOLD, -.72, .13, sd * .2);
    // ringed eyes under heavy brows
    for (const sd of [1, -1]) {
      face.add(cyl(.33, .33, .05, 16), DARK, -1.0, .11, sd * .46).add(cyl(.27, .27, .07, 16), GOLD, -1.0, .11, sd * .46).add(cyl(.2, .2, .09, 14), DARK, -1.0, .11, sd * .46)
        .add(wedge(.62, .13, .16, .1, .1), DARK, -1.3, .16, sd * .5, 0, sd * 1.25, 0).add(wedge(.5, .06, .06, .05, .04), GOLD, -1.37, .2, sd * .52, 0, sd * 1.25, 0);
      lampOn(K, S, face, cyl(.14, .14, .11, 10), '#ffffff', -1.0, .11, sd * .46, .1, 1.2); face.add(box(.2, .03, .05), DARK, -1.0, .17, sd * .46);
      // the square coils cast into the cheeks
      for (const q of [[-.84, .72, .1], [-1.52, .3, .11], [-1.52, .74, .1]]) for (let r = 0; r < 2; r++) { const hw = q[2] * (1 - r * .52);
        face.add(box(hw * 2, .03, .028), DARK, q[0], .115, sd * (q[1] - hw)).add(box(hw * 2, .03, .028), DARK, q[0], .115, sd * (q[1] + hw)).add(box(.028, .03, hw * 2), DARK, q[0] - hw, .115, sd * q[1]).add(box(.028, .03, hw * 2 * (r ? 1 : .6)), DARK, q[0] + hw, .115, sd * (q[1] - (r ? 0 : hw * .4))); }
    }
    // the upper teeth, hanging over the dark of the mouth
    for (let i = -4; i <= 4; i++) { const big = Math.abs(i) === 4; face.add(cone(big ? .09 : .065, big ? .46 : .26 + (i % 2 ? .05 : 0), 5), PALE, -.58 + (big ? .06 : 0), .2 + (big ? .1 : .05), i * .17, 0, 0, -.75); }
    // horns: banded scrolls. The left one is broken off at phase 2
    const horn = (o, sd, ox, oy, oz) => { const pt = u => { const th = u * 4.5, r = .5 * (1 - .62 * u); return [-1.62 - Math.sin(th) * r - ox, .08 + u * .3 - oy, sd * (.66 + (1 - Math.cos(th)) * r) - oz]; };
      for (let i = 0; i < 12; i++) o.add(K.tube([pt(i / 12), pt((i + 1) / 12)], t => .15 * (1 - (i + t) / 12 * .78), 6), i % 2 ? GOLD : DARK); return pt; };
    const tipR = horn(face, 1, 0, 0, 0), broke = on(drop.add(pivot(face.p, -1.9, .2, -1.1), 2, -.5, .7, -.8, 2)); horn(broke, -1, -1.9, .2, -1.1);
    // small things for scale: a lamp chained from the whole horn, a roofed shrine on the brow, a boat spitted on a tusk
    const tp = tipR(.55); face.add(box(.012, .34, .012), DARK, tp[0], tp[1] - .17, tp[2]); lampOn(K, S, face, box(.07, .09, .07), '#ffffff', tp[0], tp[1] - .38, tp[2], .06, 1);
    face.add(box(.16, .1, .14), WOOD, -1.72, .2, .5).add(wedge(.24, .02, .2, .02, .2), REDP, -1.72, .27, .5).add(box(.05, .05, .05), GOLD, -1.72, .3, .5).add(wedge(.36, .08, .12, .06, .03), WOOD, -.4, .5, .7, 0, .5, -.5);
    // the third eye, shut until phase 3
    const third = on(face.p, -1.5, .13, 0); third.add(cyl(.2, .2, .05, 12), GOLD, 0, 0, 0, 0, 0, 0, [1, 1, 1.5]).add(cyl(.155, .155, .07, 12), DARK, 0, 0, 0, 0, 0, 0, [1, 1, 1.5]); S.layer(3); third.add(cyl(.1, .1, .1, 8), '#ffffff', 0, 0, 0, 0, 0, 0, [.8, 1, 1.9]); S.layer(0);
    // wounds: the bronze cracks and the fire shows through
    const c2 = on(face.p), c3 = on(face.p); S.layer(3);
    const zig = (o, pts) => { for (let i = 0; i < pts.length - 1; i++) { const p = pts[i], q = pts[i + 1]; o.add(box(Math.hypot(q[0] - p[0], q[1] - p[1]) + .03, .04, .05), '#ffffff', (p[0] + q[0]) / 2, .11, (p[1] + q[1]) / 2, 0, -Math.atan2(q[1] - p[1], q[0] - p[0]), 0); } };
    zig(c2, [[-1.7, -.5], [-1.5, -.6], [-1.36, -.48], [-1.2, -.62]]); zig(c2, [[-.7, .5], [-.85, .62], [-.8, .78]]); zig(c3, [[-1.72, .3], [-1.55, .2], [-1.4, .32], [-1.3, .2]]); zig(c3, [[-.66, -.3], [-.8, -.4], [-.76, -.58], [-.9, -.66]]);
    // the throat: bars of fire on the floor of the mouth, between the face and the gate
    const throat = on(S.body, .3, .0, 0); for (let i = 0; i < 4; i++) throat.add(box(.07, .02, 1.3 - i * .12), '#ffffff', .16 - i * .11, .02, 0); throat.add(box(.5, .01, 1.36), '#7a1c10', -.02, .005, 0);
    S.layer(0);
    // the gate: red inside, banded gold and green outside, teeth along its edge
    jaw.add(K.stone(.62, .1, 1.5, 7, .04), n => n.y > .5 ? REDP : n.y < -.5 ? BR : DARK, .31, 0, 0).add(box(.05, .12, 1.54), GOLD, .6, 0, 0).add(box(.05, .03, 1.5), GOLD, .22, -.06, 0).add(box(.4, .02, .08), '#8f1c12', .3, .055, 0);
    for (const z of [-.5, 0, .5]) jaw.add(cyl(.11, .11, .04, 10), GOLD, .41, -.06, z).add(cyl(.06, .06, .06, 8), DARK, .41, -.06, z);
    const teeth = on(drop.add(pivot(jaw.p, .58, .05, -.42), 3, .6, .6, -.4, 3));
    for (let i = -4; i <= 4; i++) (i < -1 ? teeth : jaw).add(cone(.07, .26 + (i % 2 ? 0 : .06), 5), PALE, i < -1 ? 0 : .58, i < -1 ? .1 : .15, i < -1 ? (i + 2.5) * .17 : i * .17);
    for (const sd of [1, -1]) for (let i = 0; i < 3; i++) jaw.add(cone(.045, .16, 5), PALE, .12 + i * .15, .11, sd * .7);
    S.R.build(S.mats);
    const embers = K.vent(S.body, [[.3, .05, -.4], [.3, .05, .3], [.2, .05, 0], [.36, .05, .5]], K.glow('#ffb060', { transparent: true, opacity: .9 }), { n: 12, size: .035, rise: .9, spread: .2, speed: .6 });
    const mouth = [0, 0, 0], BIG = 1.2; S.body.scale.setScalar(BIG);
    return (dt, s) => {
      const f = S.begin(dt, s), { t, w, h, a, k, on: act } = f;
      let tilt = .78 + .03 * Math.sin(t * .7), gape = .95 + .13 * Math.sin(t * .8), yaw = 0, lunge = 0, lift = 0, fire = .35 + .2 * Math.sin(t * 1.6) + .3 * f.mad, shake = 0;
      if (k === 'charge') { tilt += .3 * w - .42 * h; lunge = -.28 * w + .55 * h; gape = lerp(gape, -.06, w) + 1.45 * h; fire += w; yaw = -a.yaw * .7 * act; lift = .1 * w - .05 * h; }
      else if (k === 'beam') { gape = lerp(gape, .12, act); tilt += .1 * w + .16 * h; yaw = -a.yaw * act; fire += .6 * w + 1.2 * h; shake = h; lunge = -.1 * h; }
      else if (k === 'ring') { tilt += -.5 * w + .2 * h; lift = -.26 * w + .12 * h; gape = lerp(gape, 1.3, w) - 1.36 * h; fire += h; }
      else if (k) { tilt += .2 * w - .2 * h; gape = lerp(gape, .2, act); fire += act; lunge = -.1 * w + .2 * h; }
      tilt = lerp(tilt, .12, Math.max(f.tuck, f.dead)); gape = lerp(gape, 1.32, f.tuck);
      S.body.position.set(Math.cos(a.yaw) * lunge + shake * Math.sin(t * 70) * .012, lift - f.dead * 1.1, Math.sin(a.yaw) * lunge + shake * Math.cos(t * 63) * .012); S.body.rotation.set(f.dead * .3, yaw, 0);
      face.p.rotation.z = -tilt; jaw.p.rotation.z = Math.max(-.08, gape - f.dead * .9);
      third.p.visible = f.ph >= 3; third.p.scale.set(.15 + .85 * f.p3, 1, 1); c2.p.visible = f.ph >= 2; c3.p.visible = f.ph >= 3; drop.update(dt, f.ph); S.R.update();
      const beat = .5 + .5 * Math.sin(t * (2 + f.mad * 7)), eye = (.55 + .3 * beat + .8 * act) * (1 - f.dead) * (.25 + .75 * f.up), hot = f.p3;
      K.tint(S.lampMat, eye, eye * lerp(.38, .8, hot), eye * lerp(.14, .5, hot)); K.tint(S.haloMat, .9 * eye, .3 * eye, .1 * eye);
      const fr = Math.min(1.6, fire) * (1 - f.dead) * f.up; K.tint(S.woundMat, .25 + fr, .08 + .4 * fr * fr, .03 + .1 * fr * fr);
      K.tint(K.flat, 1 + .25 * hot, 1 - .14 * hot, 1 - .22 * hot); embers(t, f.up * clamp(fire - .3) * (1 - f.dead));
      const cy = Math.cos(-yaw), sy = Math.sin(-yaw); mouth[0] = cy * .45 * BIG; mouth[1] = .22 * BIG; mouth[2] = sy * .45 * BIG;
      S.fx(dt, s, a, f.up, { mouth, beamW: .2 });
    };
  };

  // ---- The Lantern Widow: an anglerfish the size of a harbour, hanging head-up under its own light. Glass-needle teeth
  //      outside its lips, tiger rings, and for a lure the stern lantern of a ship it drowned, still on its broken yard ----
  builders.lanternwidow = (K, group) => {
    const { pivot, wedge, box, cyl, cone, orb, rnd } = K;
    const PLUM = '#1a1426', PLUM2 = '#2e2340', TEAL = '#2fa79c', BONE = '#f1ead8', GLASS = '#cfeee6', GUT = '#a0202c', WOOD = '#6a4a32', IRON = '#20242c';
    const S = stage(K, group, -1.0, .1, { color: '#ffc266', r: 1.6, rage: '#ff3a2a' }, '#ffb040', '#ff3a2a'), drop = K.shed(), on = (p, x, y, z) => S.part(p, x, y, z);
    const hull = S.part(), xs = [-1.0, -.82, -.6, -.36, -.12, .12, .34, .5], rs = curve([.1, .2, .4, .58, .68, .7, .65, .56]), ys = [-.3, -.32, -.36, -.4, -.42, -.42, -.4, -.38];
    hull.add(K.tube(xs.map((x, i) => [x, ys[i], 0]), rs, 14, .82), (n, m) => n.y < -.45 ? '#3a2c48' : Math.floor((m.x + 9) / .11) % 3 === 0 ? TEAL : (Math.floor(m.x * 31 + m.z * 17) % 5 ? PLUM : PLUM2))
      .add(orb(.5, 8, 6), GUT, .42, -.38, 0, 0, 0, 0, [.3, .8, 1.1]).add(orb(.12, 6, 4), PLUM, -1.0, -.3, 0);
    // eyes: small, milky, ringed, on top of the head
    for (const sd of [1, -1]) hull.add(cyl(.1, .1, .03, 10), TEAL, .22, .13, sd * .34, 0, 0, sd * 0, 1).add(cyl(.065, .065, .05, 8), BONE, .22, .13, sd * .34).add(cyl(.03, .03, .07, 6), PLUM, .23, .13, sd * .34);
    // dorsal spines with a ringed web, and old iron left in its back
    for (let i = 0; i < 5; i++) { const x = -.18 - i * .17, hgt = .34 - i * .04; hull.add(cone(.03, hgt, 4), BONE, x - .05, ys[3] + rs((x + 1) / 1.5) * .8 + hgt * .4, 0, 0, 0, .35); if (i < 4) hull.add(box(.15, hgt * .6, .012), i % 2 ? TEAL : PLUM2, x - .13, ys[3] + rs((x + 1) / 1.5) * .8 + hgt * .2, 0, 0, 0, .35); }
    for (const q of [[-.05, .3, .5], [-.3, -.34, -.4], [.1, -.2, .9]]) hull.add(cyl(.012, .012, .5, 4), IRON, q[0], .26, q[1], q[2], 0, .3).add(cone(.03, .08, 4), IRON, q[0] - .07, .03, q[1] - Math.sin(q[2]) * .2, q[2], 0, .3 + PI);
    // a torn net with its floats, lost at phase 2
    const net = on(drop.add(pivot(hull.p, -.5, .08, .2), 2, -.6, .6, .7, 2));
    for (let i = 0; i < 5; i++) net.add(box(.6, .012, .012), BONE, 0, .02 - Math.abs(i - 2) * .05, (i - 2) * .11, 0, .3, 0).add(box(.012, .012, .5), BONE, (i - 2) * .13, .0, 0, 0, .3, 0);
    for (let i = 0; i < 4; i++) net.add(orb(.04, 5, 4), '#e0a63a', -.3 + i * .2, .03, .28 - i * .04);
    // jaws: two lips; the lower is the bigger, so its needles stand outside the upper one
    const lip = (o, rx, rz, y, th, n, len, dir, loose) => {
      const pts = []; for (let i = 0; i <= 12; i++) { const a = -1.95 + i * 3.9 / 12; pts.push([Math.cos(a) * rx, y, Math.sin(a) * rz]); }
      o.add(K.tube(pts, th, 6), (nn, m) => Math.floor((Math.atan2(m.z, m.x) + 9) / .26) % 2 ? PLUM2 : PLUM);
      for (let i = 0; i < n; i++) { const a = -1.5 + i * 3.0 / (n - 1), l = len * (.65 + .6 * hash(i, n)), t = loose && i > n - 5 ? loose : o;
        t.add(cone(.046, l, 4), i % 3 ? GLASS : BONE, Math.cos(a) * rx * (1 - .04 * dir) - (t === o ? 0 : loose.ox), y + dir * (l / 2 + th * .5) - (t === o ? 0 : loose.oy), Math.sin(a) * rz * (1 - .04 * dir) - (t === o ? 0 : loose.oz), dir < 0 ? PI : 0, 0, 0, 1, .03); }
    };
    const upper = on(hull.p, .12, -.02, 0), lower = on(hull.p, -.02, -.5, 0);
    lip(upper, .5, .6, 0, .09, 11, .3, -1); upper.add(orb(.5, 8, 5), (n, m) => Math.floor((m.x + 9) / .11) % 3 === 0 ? TEAL : PLUM, -.02, -.03, 0, 0, 0, 0, [1, .34, 1.18]);
    const lt = on(drop.add(pivot(lower.p, .3, .3, -.6), 2, .4, .7, -.7, 3)); lt.ox = .3; lt.oy = .3; lt.oz = -.6;
    lip(lower, .72, .78, .16, .11, 15, .56, 1, lt); lower.add(orb(.66, 9, 5), (n, m) => n.y > .3 ? GUT : '#3a2c48', .06, .1, 0, 0, 0, 0, [1.05, .5, 1.15]);
    // fins: ribbed fans, ringed
    const fan = (o, n, len, spread, wid) => { for (let i = 0; i < n; i++) { const a = (i - (n - 1) / 2) * spread; o.add(wedge(len, .03, wid * .5, .015, wid), i % 2 ? TEAL : PLUM2, -Math.cos(a) * len * .5, 0, Math.sin(a) * len * .5, 0, PI + a, 0).add(box(len, .035, .016), BONE, -Math.cos(a) * len * .5, .0, Math.sin(a) * len * .5, 0, a, 0); } };
    const fins = [1, -1].map(sd => { const o = on(hull.p, -.2, -.3, sd * .6); o.p.rotation.y = -sd * .9; fan(o, 5, .55, .3, .2); return o.p; }), tail = on(hull.p, -1.0, -.3, 0); tail.p.rotation.x = PI / 2; fan(tail, 7, .6, .24, .2);
    // the lure: five lengths of stalk, a broken yard with a rag of sail, and the lantern on its chain
    const stalk = []; let par = hull.p;
    for (let i = 0; i < 5; i++) { const o = on(par, i ? .3 : .3, i ? 0 : .12, 0); o.add(wedge(.32, .075 - i * .011, .075 - i * .011, .064 - i * .011, .064 - i * .011), i % 2 ? TEAL : PLUM, .15, 0, 0).add(orb(.05 - i * .005, 5, 4), BONE, .3, 0, 0); stalk.push(o.p); par = o.p; }
    const lure = on(par, .3, 0, 0); lure.add(box(.03, .03, .56), WOOD, -.1, 0, 0, .2, 0, 0).add(box(.012, .2, .26), BONE, -.1, -.1, .12, .2, 0, 0).add(box(.01, .3, .01), IRON, 0, -.15, 0);
    const cage = on(drop.add(pivot(lure.p, 0, -.42, 0), 3, .3, .5, .5, 3));
    cage.add(cone(.13, .09, 4), IRON, 0, .16, 0, 0, PI / 4, 0).add(box(.2, .03, .2), IRON, 0, -.12, 0).add(cyl(.03, .03, .05, 5), IRON, 0, .22, 0);
    for (const q of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) cage.add(box(.022, .26, .022), IRON, q[0] * .085, 0, q[1] * .085);
    lampOn(K, S, lure, box(.13, .2, .13), '#ffffff', 0, -.42, 0, .12, 1.3);
    // phase 3: a row of small red eyes opens down each flank; phase 2: lit cuts across the head
    const c2 = on(hull.p), c3 = on(hull.p); S.layer(3);
    for (const g of [[.1, .16, .15, .5], [-.1, .15, -.2, -.5], [.3, .12, -.05, 1.2]]) c2.add(box(.26, .03, .04), '#ffffff', g[0], g[1], g[2], 0, g[3], 0);
    for (const sd of [1, -1]) for (let i = 0; i < 6; i++) c3.add(orb(.04, 5, 3), '#ffffff', .3 - i * .17, .08 - i * .012, sd * (.48 - Math.abs(i - 2) * .03 + .06));
    S.layer(0); S.R.build(S.mats); const BIG = 1.3; S.body.scale.setScalar(BIG);
    const spitMat = K.glow('#7affd0', { transparent: true, opacity: .9 }), spit = K.motes(group, 7, new K.T.OctahedronGeometry(.07), spitMat); spit.mesh.renderOrder = 6;
    return (dt, s) => {
      const f = S.begin(dt, s), { t, w, h, a, k, on: act } = f, breathe = Math.sin(t * .9);
      let pitch = .22 + .03 * Math.sin(t * .6), gape = .3 + .12 * breathe, lunge = 0, lift = 0, yaw = 0, roll = 0, swell = 1 + .02 * breathe, light = .7 + .3 * Math.sin(t * 2.2) * Math.sin(t * .7);
      let sYaw = .25 * Math.sin(t * .5), sPitch = 1.25, bend = -.36 + .04 * Math.sin(t * .8), swing = .2 * Math.sin(t * 1.1);
      if (k === 'sweep') { sYaw = f.side * (-1.5 * w + 1.5 * h) * 1; sPitch = lerp(sPitch, .5, act); bend = lerp(bend, -.08, act); roll = f.side * (.2 * w - .25 * h); yaw = f.side * (.3 * w - .4 * h); light = 1 + .5 * act; gape += .3 * act; }
      else if (k === 'spit') { gape = lerp(gape, 0, w) + 1.0 * h; swell += .13 * w - .06 * h; pitch += .22 * w - .2 * h; lunge = -.12 * w + .2 * h; yaw = -a.yaw * .6 * act; }
      else if (k === 'charge') { light *= 1 - w; sPitch = lerp(sPitch, 2.5, w); bend = lerp(bend, -.1, w); gape = lerp(gape, 1.15, w) - 1.1 * h; lift = -.16 * w + .1 * h; lunge = -.3 * w + .65 * h; yaw = -a.yaw * .7 * act; pitch += .1 * w - .25 * h; light += 1.4 * h; }
      else if (k) { gape += .5 * act; pitch += .15 * w - .1 * h; lunge = -.1 * w + .2 * h; }
      sPitch = lerp(sPitch, 1.52, f.tuck); bend = lerp(bend, -.03, f.tuck); bend = lerp(bend, -.7, f.dead); gape = lerp(gape, .05, f.tuck);
      S.body.position.set(Math.cos(a.yaw) * lunge, lift - f.dead * .9, Math.sin(a.yaw) * lunge); S.body.rotation.set(roll + f.dead * 2.8, yaw, pitch * (1 - f.tuck * .6));
      hull.p.scale.set(1, swell, swell); lower.p.rotation.z = .3 - Math.max(0, gape) * .75; upper.p.rotation.z = Math.max(0, gape) * .3;
      fins.forEach((p, i) => { const sd = i ? -1 : 1; p.rotation.set(sd * (.25 * Math.sin(t * 1.3 + i * 2) + .2), -sd * (.9 + .3 * Math.sin(t * 1.3 + i * 2 + 1) - .5 * (k === 'charge' ? h : 0)), 0); });
      tail.p.rotation.y = .35 * Math.sin(t * (1.1 + f.pace * 3)) + (k === 'charge' ? .5 * Math.sin(t * 20) * h : 0);
      stalk.forEach((p, i) => { if (i === 0) p.rotation.set(0, sYaw, sPitch); else p.rotation.set(0, sYaw * .12, bend + .03 * Math.sin(t * 1.3 + i)); });
      lure.p.rotation.set(swing * .6, 0, -(sPitch + bend * 4) + swing);
      c2.p.visible = f.ph >= 2; c3.p.visible = f.ph >= 3; drop.update(dt, f.ph); S.R.update();
      const lt2 = Math.max(0, light) * (1 - f.dead) * (.35 + .65 * f.up) * (f.ph === 2 ? .6 + .4 * Math.round(.5 + .5 * Math.sin(t * 23) * Math.sin(t * 7)) : 1);
      K.tint(S.lampMat, lt2, lt2 * lerp(.72, .25, f.p3), lt2 * lerp(.3, .12, f.p3)); K.tint(S.haloMat, lt2, lt2 * lerp(.66, .2, f.p3), lt2 * lerp(.25, .08, f.p3));
      K.tint(S.woundMat, 1, .25 + .25 * Math.sin(t * 5), .15);
      const u = a.after, flying = k === 'spit' && u >= 0 && u < .6, cy = Math.cos(a.yaw), sy = Math.sin(a.yaw);
      for (let i = 0; i < 7; i++) { const v = clamp((u - i * .02) / .45), e = v * v * (3 - 2 * v); spit.set(i, lerp(cy * .75 * BIG, a.dx, e) + (hash(i, 1) - .5) * .25 * e, .25 + Math.sin(v * PI) * .5, lerp(sy * .75 * BIG, a.dz, e) + (hash(i, 2) - .5) * .25 * e, flying ? (1.2 - i * .1) * (v < 1 ? 1 : 1 + (u - .45) * 6) : 0); }
      spit.done(); S.fx(dt, s, a, f.up);
    };
  };

  // ---- The Drowned Bell: a jellyfish grown into a temple bell, or a bell that learned to swim. Banded bronze, rows of
  //      studs, two lit lotus seats, the beam of its tower still through the loop, a clapper that glows, and for arms the
  //      sacred ropes that were tied round it. It tolls itself ----
  builders.bellmother = (K, group) => {
    const { T, pivot, wedge, box, cyl, cone, orb, rnd } = K;
    const IND = '#262a5c', IND2 = '#191c40', VERD = '#35a88e', STRAW = '#e2c98e', WHITE = '#f5f0e2', RED = '#d8342a', WOOD = '#6a4a32', TILE = '#2a3340';
    const S = stage(K, group, -1.18, 0, { color: '#ff7ab8', r: 1.6, ring: '#ffd0ea', rage: '#ff3a2a' }, '#ff4f9a', '#ff5a8a'), drop = K.shed(), on = (p, x, y, z) => S.part(p, x, y, z);
    const sway = pivot(S.body, 0, 1.0, 0), bell = on(sway, 0, -1.0, 0);
    const prof = [[.76, -.12], [.71, -.04], [.645, .04], [.605, .16], [.59, .24], [.575, .62], [.565, .7], [.5, .86], [.4, .98], [.22, 1.06], [.001, 1.08]], rAt = y => { for (let i = 0; i < prof.length - 1; i++) if (y <= prof[i + 1][1]) return lerp(prof[i][0], prof[i + 1][0], (y - prof[i][1]) / (prof[i + 1][1] - prof[i][1])); return .1; };
    bell.add(new T.LatheGeometry(prof.map(p => new T.Vector2(p[0], p[1])), 24), (n, m) => { const y = m.y, seg = Math.floor((Math.atan2(m.z, m.x) + TAU) / (TAU / 24));
      return y < -.04 ? STRAW : y < .04 ? IND2 : y < .16 ? VERD : y < .24 ? STRAW : y < .62 ? (seg % 6 === 0 ? VERD : seg % 2 ? IND : '#2d3268') : y < .7 ? STRAW : y < .86 ? VERD : y < .98 ? IND : IND2; }, 0, 0, 0, 0, 0, 0, 1, .05);
    // studs in four fields, a lotus seat fore and aft, paper charms on the sides
    for (let q = 0; q < 4; q++) for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) { const a = PI / 4 + q * PI / 2 + (c - 1.5) * .15, y = .32 + r * .11, R = rAt(y) + .005; bell.add(orb(.034, 5, 3), STRAW, Math.cos(a) * R, y, Math.sin(a) * R); }
    for (const sd of [1, -1]) { const R = rAt(.42);
      bell.add(cyl(.17, .17, .03, 12), STRAW, sd * (R + .005), .42, 0, 0, 0, PI / 2).add(box(.016, .34, .12), WHITE, 0, .42, sd * (R + .012)).add(box(.02, .05, .08), RED, 0, .5, sd * (R + .014)).add(box(.02, .12, .02), IND2, 0, .4, sd * (R + .016));
      S.layer(1); bell.add(cyl(.12, .12, .05, 10), '#ffffff', sd * (R + .01), .42, 0, 0, 0, PI / 2); for (let i = 0; i < 8; i++) bell.add(box(.02, .07, .035), '#ffffff', sd * (R + .012), .42 + Math.cos(i * PI / 4) * .2, Math.sin(i * PI / 4) * .2, i * PI / 4, 0, 0); S.layer(2); K.halo(bell, sd * (R + .05), .42, 0, .1, .9); S.layer(0); }
    // the loop, the tower beam still through it, a corner of tiled roof, a lamp
    bell.add(K.ring(.15, .055, 10), IND2, 0, 1.16, 0, 0, PI / 2, 0).add(box(1.5, .09, .09), WOOD, .1, 1.2, 0, 0, .25, .05).add(box(.1, .3, .1), WOOD, -.5, 1.05, .13, 0, .25, .3).add(box(.012, .3, .012), IND2, .78, 1.08, -.17);
    lampOn(K, S, bell, box(.08, .1, .08), '#ffffff', .78, .9, -.17, .07, 1);
    const roof = on(drop.add(pivot(bell.p, -.58, 1.3, .15), 2, -.6, .6, .5, 2)); roof.add(wedge(.5, .03, .5, .03, .34), TILE, 0, .02, 0, 0, .25, .35).add(box(.5, .05, .05), RED, 0, .05, 0, 0, .25, .35); for (let i = 0; i < 4; i++) roof.add(box(.04, .03, .4), '#3a4656', -.18 + i * .12, .05, 0, 0, .25, .35);
    // the rope tied round the shoulder
    bell.add(new T.TorusGeometry(.5, .05, 5, 20), (n, m) => Math.floor((Math.atan2(m.z, m.x) + TAU) / .2) % 2 ? STRAW : '#c4a868', 0, .8, 0, PI / 2, 0, 0);
    // lappets under the lip: they beat like a jellyfish
    const skirt = on(bell.p, 0, -.1, 0); for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; skirt.add(wedge(.3, .03, .3, .02, .1), i % 2 ? VERD : IND, Math.cos(a) * .7, -.13, Math.sin(a) * .7, 0, -a, -1.15); }
    S.layer(2); skirt.add(new T.RingGeometry(.3, 1.25, 24, 2), (n, m) => { const v = clamp(1 - (Math.hypot(m.x, m.z) - .3) / .95) * .55; return '#' + new T.Color().setRGB(v, v, v, T.SRGBColorSpace).getHexString(); }, 0, -.06, 0, -PI / 2, 0, 0, 1, 0); S.layer(0);
    // the clapper
    const clap = on(bell.p, 0, .95, 0); clap.add(cyl(.03, .03, 1.15, 5), IND2, 0, -.58, 0).add(orb(.2, 8, 6), IND2, 0, -1.2, 0); lampOn(K, S, clap, orb(.15, 7, 5), '#ffffff', 0, -1.3, 0, .16, 1.2);
    // eight ropes: down the side of the bell, then out along the water; white paper folds and a tassel on each
    const ropes = [];
    for (let j = 0; j < 8; j++) {
      const a = (j + .5) / 8 * TAU, lost = j === 2 || j === 6, base = lost ? drop.add(pivot(bell.p, Math.cos(a) * .5, .8, Math.sin(a) * .5), 2, Math.cos(a) * .8, .5, Math.sin(a) * .8, 1.5) : pivot(bell.p, Math.cos(a) * .5, .8, Math.sin(a) * .5), turn = pivot(base);
      turn.rotation.y = -a; const b0 = on(turn), b1 = on(b0.p, .82, 0, 0), b2 = on(b1.p, .52, 0, 0), stripe = len => (n, m) => Math.floor(m.x / .1) % 3 === 0 ? IND2 : STRAW;
      b0.add(cyl(.055, .055, .82, 5), stripe(), .41, 0, 0, 0, 0, PI / 2); b1.add(cyl(.05, .055, .52, 5), stripe(), .26, 0, 0, 0, 0, PI / 2).add(box(.012, .16, .08), WHITE, .12, -.09, 0, 0, 0, .2).add(box(.012, .16, .08), WHITE, .34, -.09, 0, 0, 0, -.2);
      b2.add(cyl(.04, .05, .46, 5), stripe(), .23, 0, 0, 0, 0, PI / 2).add(cone(.07, .2, 6), j % 2 ? RED : STRAW, .54, 0, 0, 0, 0, PI / 2).add(orb(.05, 5, 4), STRAW, .46, 0, 0);
      ropes.push({ b0: b0.p, b1: b1.p, b2: b2.p, ph: j * 1.7 });
    }
    // wounds: the crack every drowned bell has, then a hole in the wall and eyes where studs were
    const c2 = on(bell.p), c3 = on(bell.p); S.layer(3);
    const crack = (o, a, pts) => { for (let i = 0; i < pts.length - 1; i++) { const p = pts[i], q = pts[i + 1], ym = (p[1] + q[1]) / 2, am = a + (p[0] + q[0]) / 2, R = rAt(ym) + .012, dy = q[1] - p[1], da = (q[0] - p[0]) * R; o.add(box(.03, Math.hypot(dy, da) + .03, .05), '#ffffff', Math.cos(am) * R, ym, Math.sin(am) * R, -Math.atan2(da, dy), -am, 0); } };
    crack(c2, .75, [[0, -.1], [.08, .05], [-.04, .2], [.1, .36], [0, .5], [.12, .66], [.04, .8]]); crack(c2, 3.9, [[0, -.1], [-.07, .08], [.03, .22]]);
    crack(c3, 2.2, [[0, -.1], [.1, .1], [-.02, .3], [.12, .5], [.04, .72], [.14, .9]]); crack(c3, 5.3, [[0, .9], [-.1, .7], [0, .55]]);
    c3.add(K.rock(.16, 4, .3), '#50081e', Math.cos(.75) * .58, .32, Math.sin(.75) * .58, 0, -.75, 0, [.2, 1.2, 1]);
    for (let q = 0; q < 4; q++) for (let r = 0; r < 3; r += 2) for (let c = 0; c < 4; c += 1 + (r ? 1 : 2)) { const a = PI / 4 + q * PI / 2 + (c - 1.5) * .15, y = .32 + r * .11, R = rAt(y) + .03; c3.add(orb(.04, 5, 3), '#ffffff', Math.cos(a) * R, y, Math.sin(a) * R); }
    S.layer(0); S.R.build(S.mats);
    const stingMat = K.glow('#ff8ac0', { transparent: true, opacity: .9 }), sting = K.motes(group, 16, new T.ConeGeometry(.02, .22, 4), stingMat); sting.mesh.renderOrder = 6;
    let spin = 0; const BIG = 1.25; S.body.scale.setScalar(BIG);
    return (dt, s) => {
      const f = S.begin(dt, s), { t, w, h, a, k, on: act } = f, beat = Math.sin(t * 1.5), cy = Math.cos(a.yaw), sy = Math.sin(a.yaw);
      let tx = .06 * Math.sin(t * .5), tz = .05 * Math.sin(t * .63 + 1), lift = .03 * Math.max(0, beat), flare = 1 + .07 * beat, r0 = -1.18 + .04 * beat, r1 = 1.12, r2 = .06, cx = .12 * Math.sin(t * .8), cz = .1 * Math.sin(t * .9 + 2), glowUp = .6 + .25 * beat, whirl = 0;
      if (k === 'ring') { const d = -.5 * w + .28 * h, c = .5 * w - .55 * h; tx = -sy * d; tz = cy * d; cx = cy * c; cz = sy * c; flare += .1 * w + .3 * h; glowUp += .5 * w + 1.2 * h; lift += .12 * w - .1 * h; }
      else if (k === 'rain') { r0 = lerp(r0, .1, w) - 1.2 * h; r1 = lerp(r1, .55, w) + .5 * h; r2 = lerp(r2, .5, w) - .3 * h; lift += .1 * w; glowUp += .6 * act; flare += .12 * act; }
      else if (k === 'whirl') { whirl = act; r0 = lerp(r0, -.42, act); r1 = lerp(r1, .4, act); r2 = lerp(r2, 0, act); lift += .08 * act; flare += .15 * act; tx += .12 * Math.sin(t * 9) * act; }
      else if (k) { tx = -sy * (-.3 * w + .2 * h); tz = cy * (-.3 * w + .2 * h); glowUp += act; flare += .2 * h; }
      spin += dt * (.12 + 7 * whirl);
      S.body.position.set(0, lift - f.dead * .8, 0); sway.rotation.set(tx + f.dead * .2, 0, tz + f.dead * 1.45); bell.p.rotation.y = spin;
      skirt.p.scale.set(flare, 1 + (1 - flare) * .8, flare);
      // the clapper swings the other way from the bell, in the bell's own turning frame
      const cs = Math.cos(spin), sn = Math.sin(spin), lx = cx * cs - cz * sn, lz = cx * sn + cz * cs; clap.p.rotation.set(-lz, 0, lx);
      for (const r of ropes) { const wv = Math.sin(t * 1.1 + r.ph); r.b0.rotation.z = lerp(r0 + .05 * wv, -1.3, f.tuck); r.b1.rotation.z = lerp(r1 + .1 * wv - .25 * Math.max(0, beat), .2, f.tuck) - f.dead * .6; r.b2.rotation.z = r2 + .16 * Math.sin(t * 1.4 + r.ph + 1); r.b1.rotation.y = .2 * Math.sin(t * .7 + r.ph) - whirl * .5; r.b2.rotation.y = .25 * Math.sin(t * .9 + r.ph) - whirl * .5; }
      c2.p.visible = f.ph >= 2; c3.p.visible = f.ph >= 3; drop.update(dt, f.ph); S.R.update();
      const g = glowUp * (1 - f.dead) * (.2 + .8 * f.up);
      K.tint(S.lampMat, g, g * lerp(.31, .22, f.p3), g * lerp(.6, .12, f.p3)); K.tint(S.haloMat, .8 * g, g * lerp(.25, .15, f.p3), g * lerp(.5, .08, f.p3)); K.tint(S.woundMat, 1, .35 + .3 * Math.sin(t * 6), lerp(.54, .2, f.p3));
      const u = a.after, flying = k === 'rain' && (w > .5 || (u >= 0 && u < .7));
      for (let i = 0; i < 16; i++) { const an = i / 16 * TAU + spin, life = k === 'rain' && u >= 0 ? clamp(u / .7 + hash(i, 3) * .2) : 0, R = (1.25 + life * .5) * BIG; sting.set(i, Math.cos(an) * R, .9 + life * 1.8 + (u < 0 ? .1 * Math.sin(t * 30 + i) : 0), Math.sin(an) * R, flying ? (u < 0 ? w : 1 - life) * 1.3 * f.up : 0); }
      sting.done(); S.fx(dt, s, a, f.up);
    };
  };

  // ---- The Shoal With One Mind: no body at all. Hundreds of small fish hold the shape of one: a banded ball that turns
  //      against itself, then two, then a ring round the lit thing that thinks for them. To strike it lies down on the water as one
  //      great eye that opens, an arrow, a wheel. Every fish it loses is gone from the shape ----
  builders.thousandeyes = (K, group) => {
    const { T, box, cyl, orb, wedge, rnd } = K, N = 340, A = 30, GOLD = 2.39996;
    const S = stage(K, group, -.85, 0, { color: '#9fe0ff', r: 1.6, beam: '#cfeaff', whirl: '#cfeaff', rage: '#ff4a30' }, '#bfe8ff', '#ff5a3a'), on = (p, x, y, z) => S.part(p, x, y, z);
    const fishG = K.bag().add(new T.OctahedronGeometry(1, 0), '#ffffff', 0, 0, 0, 0, 0, 0, [.085, .034, .02], .12).add(wedge(.07, .075, .005, .012, .005), '#ffffff', -.105, 0, 0, 0, 0, 0, 1, .12).mesh(null).geometry;
    const fish = new T.InstancedMesh(fishG, K.flat, N), eyes = new T.InstancedMesh(K.keep(new T.TetrahedronGeometry(.02)), K.glow('#fff2c8'), N); fish.frustumCulled = eyes.frustumCulled = false; fish.castShadow = true; S.body.add(fish, eyes);
    const SILVER = new T.Color('#c9dde6'), NAVY = new T.Color('#1c3558'), TEALC = new T.Color('#3f8fa8'), ACC = new T.Color('#ff6a3a'), HOT = new T.Color('#d8301c'), c = new T.Color(), tone = new Float32Array(N * 3);
    // where each fish belongs in every shape
    const start = Math.floor(N / 2 - A / 2), slot = i => i < A ? start + i : (i - A < start ? i - A : i);
    const ball = new Float32Array(N * 3), dirOf = new Float32Array(N), twinOf = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) { const k = slot(i), y = 1 - 2 * (k + .5) / N, r = Math.sqrt(1 - y * y), ph = k * GOLD, inner = i >= A && hash(i, 3) < .2 ? .6 : 1, band = Math.floor((y + 1) * 3.5);
      ball[i * 3] = Math.cos(ph) * r * inner; ball[i * 3 + 1] = y * inner; ball[i * 3 + 2] = Math.sin(ph) * r * inner; dirOf[i] = (band % 2 ? 1 : -1) * (inner < 1 ? 1.7 : 1);
      c.copy(i < A ? ACC : inner < 1 ? TEALC : band % 2 ? NAVY : SILVER); tone[i * 3] = c.r; tone[i * 3 + 1] = c.g; tone[i * 3 + 2] = c.b; fish.setColorAt(i, c);
      const y2 = 1 - 2 * ((i >> 1) + .5) / (N / 2), r2 = Math.sqrt(1 - y2 * y2), p2 = (i >> 1) * GOLD; twinOf[i * 3] = Math.cos(p2) * r2; twinOf[i * 3 + 1] = y2; twinOf[i * 3 + 2] = Math.sin(p2) * r2; }
    // the eye it becomes: two lids, an iris of the bright ones; u runs across it, v from lid to lid
    const faces = new Float32Array(N * 2), inIris = i => i < A || i % 3 === 0;
    for (let i = 0; i < N; i++) { if (inIris(i)) { faces[i * 2] = i < A ? .24 + .04 * rnd() : .32 + .05 * rnd(); } else { faces[i * 2] = rnd() * 2 - 1; faces[i * 2 + 1] = (rnd() - .5) * .08; } }
    const arrow = new Float32Array(N * 2), wheel = new Float32Array(N * 2), away = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
      if (i < A) { const q = rnd(); arrow[i * 2] = 1.0 - q * .22; arrow[i * 2 + 1] = (rnd() - .5) * q * .3; } else if (rnd() < .5) { arrow[i * 2] = -1.1 + rnd() * 1.3; arrow[i * 2 + 1] = (rnd() - .5) * .3; } else { const q = Math.sqrt(rnd()); arrow[i * 2] = 1.0 - q * .8; arrow[i * 2 + 1] = (rnd() - .5) * 1.25 * q; }
      wheel[i * 2] = i < A ? .12 + rnd() * .15 : .3 + 1.05 * Math.sqrt(rnd()); wheel[i * 2 + 1] = Math.floor(rnd() * 3) * TAU / 3 + (rnd() - .5) * .5;
      const an = rnd() * TAU, r = 1.3 + 1.3 * rnd(); away[i * 3] = Math.cos(an) * r; away[i * 3 + 1] = (rnd() - .6) * .5; away[i * 3 + 2] = Math.sin(an) * r; }
    // the mind: a lit core; and what it has taken: a skiff, an oar, a cask, turning inside the ball
    const core = on(S.body, 0, .25, 0); core.add(orb(.075, 6, 4), '#0a1220', .1, 0, 0, 0, 0, 0, [.7, 1.5, .6]).add(K.ring(.15, .02, 12), '#0f1c30', 0, 0, 0, 0, PI / 2, 0); lampOn(K, S, core, orb(.14, 8, 6), '#ffffff', 0, 0, 0, .15, 1.4);
    const junk = on(S.body, 0, .25, 0); junk.add(wedge(.36, .08, .12, .06, .03), '#7a5a3c', .3, .05, .1, .4, .5, .3).add(box(.3, .012, .1), '#9a7a54', .3, .09, .1, .4, .5, .3).add(box(.4, .016, .016), '#6a4a32', -.2, -.2, .25, .2, 1, .6).add(box(.05, .016, .1), '#6a4a32', -.36, -.25, .12, .2, 1, .6)
      .add(cyl(.05, .05, .1, 7), '#8a6644', -.1, .28, -.3, .7, 0, .4).add(box(.012, .3, .012), '#20242c', .05, -.3, -.2, .3, 0, .5);
    lampOn(K, S, junk, box(.05, .06, .05), '#ffffff', .0, -.44, -.26, .04, .7);
    const c3 = on(core.p); S.layer(3); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; c3.add(wedge(.3, .03, .03, .008, .008), '#ffffff', Math.cos(a) * .3, 0, Math.sin(a) * .3, 0, -a, 0).add(wedge(.2, .025, .025, .008, .008), '#ffffff', Math.cos(a + .4) * .22, Math.sin(a * 3) * .2, Math.sin(a + .4) * .22, 0, -a - .4, Math.sin(a * 3)); }
    S.layer(0); S.R.build(S.mats);
    const SC = 1.5; S.body.scale.setScalar(SC);
    const pos = new Float32Array(N * 3), dir = new Float32Array(N * 3), tg = [0, 0, 0], M = fish.instanceMatrix.array, E = eyes.instanceMatrix.array;
    for (let i = 0; i < N; i++) { pos[i * 3] = away[i * 3]; pos[i * 3 + 1] = away[i * 3 + 1] - .3; pos[i * 3 + 2] = away[i * 3 + 2]; dir[i * 3] = 1; }
    let lastPh = 1, burst = 9, heat = -1, first = true;
    return (dt, s) => {
      const f = S.begin(dt, s), { t, w, h, a, k, on: act } = f, hp = s.hp === undefined ? 1 : clamp(s.hp), ph = f.ph;
      if (ph > lastPh) burst = 0; lastPh = ph; burst += dt;
      const mix = smooth(act * 1.5), out = Math.max(f.tuck, f.dead, burst < .9 ? Math.sin(burst / .9 * PI) : 0), form = !k ? 0 : k === 'charge' ? 2 : k === 'whirl' ? 3 : 1, open = k === 'beam' ? lerp(.1, 1, Math.max(smooth(w * 1.3), h)) : .7 * act + .1;
      const cy = Math.cos(a.yaw), sy = Math.sin(a.yaw), tdx = a.dx / SC, tdz = a.dz / SC, TL = .16, ct = Math.cos(TL), st = Math.sin(TL), shift = -.35 * w + .95 * h, alive = Math.floor(N * (.5 + .5 * hp) * (1 - f.dead * .5)), breathe = 1 + .05 * Math.sin(t * 1.3), fa = faces;
      const mx = cy * .1, my = .3, mz = sy * .1, pair = t * .4, sizeUp = .72 * breathe;
      for (let i = 0; i < N; i++) {
        const o = i * 3, hi = hash(i, 5);
        // the shape it keeps: one ball, two, or a ring round the mind
        let bx, by, bz;
        if (ph <= 1) { const an = t * .5 * dirOf[i], ca = Math.cos(an), sa = Math.sin(an); bx = (ball[o] * ca + ball[o + 2] * sa) * sizeUp; by = .25 + ball[o + 1] * sizeUp; bz = (-ball[o] * sa + ball[o + 2] * ca) * sizeUp; }
        else if (ph === 2) { const sd = i % 2 ? 1 : -1, an = t * .8 * sd, ca = Math.cos(an), sa = Math.sin(an), R = .5 * breathe; bx = Math.cos(pair) * .66 * sd + (twinOf[o] * ca + twinOf[o + 2] * sa) * R; by = .22 + twinOf[o + 1] * R; bz = Math.sin(pair) * .66 * sd + (-twinOf[o] * sa + twinOf[o + 2] * ca) * R; }
        else { const an = i * GOLD + t * (.9 + .4 * hi), mn = i * 1.7 + t * 2, R = (i % 5 ? .92 : .34) + Math.cos(mn) * .16; bx = Math.cos(an) * R; by = .25 + Math.sin(mn) * .16 + Math.sin(an + t * .3) * .14; bz = Math.sin(an) * R; }
        // the shape it strikes with
        let x = bx, y = by, z = bz;
        if (form === 1) { let u, v; if (inIris(i)) { const an = i * GOLD + t * .9 * (i < A ? 1 : -1), r = fa[i * 2]; u = Math.cos(an) * r; v = Math.sin(an) * r * Math.min(1, open * 1.5); } else { const lid = i % 2 ? 1 : -1, q = (((fa[i * 2] + t * .14 * lid + 1) % 2) + 2) % 2 - 1; u = q * 1.25; v = lid * (.5 * (1 - q * q) * open + fa[i * 2 + 1] * (1 - Math.abs(q) * .7)); }
          const lx = .1 - ct * v, lz = u; x = lerp(bx, lx * cy - lz * sy, mix); y = lerp(by, .2 + st * v + .03 * hi, mix); z = lerp(bz, lx * sy + lz * cy, mix);
          if (k === 'beam' && h > .05 && hi < .5) { const q = (hi * 2 + t * 1.7) % 1, j = .07 * (1 - q * .5); x = lerp(x, lerp(mx, tdx, q) + Math.sin(i * 7.1) * j, h); y = lerp(y, lerp(my, .1, q) + Math.cos(i * 5.3) * j, h); z = lerp(z, lerp(mz, tdz, q) + Math.sin(i * 3.7) * j, h); } }
        else if (form === 2) { const lx = arrow[i * 2] + shift, lz = arrow[i * 2 + 1]; x = lerp(bx, lx * cy - lz * sy, mix); y = lerp(by, .1 + .08 * hi, mix); z = lerp(bz, lx * sy + lz * cy, mix); }
        else if (form === 3) { const r = wheel[i * 2], an = wheel[i * 2 + 1] + r * 2.4 - t * (2.5 + 2 * h) / (.35 + r); x = lerp(bx, Math.cos(an) * r, mix); y = lerp(by, .08 + .1 * hi + (1.35 - r) * .12 * h, mix); z = lerp(bz, Math.sin(an) * r, mix); }
        if (out > .01) { const far = 1 + f.dead * 1.5; x = lerp(x, away[o] * far + Math.sin(t * .3 + i) * .1, out); y = lerp(y, away[o + 1] - f.dead * .8, out); z = lerp(z, away[o + 2] * far + Math.cos(t * .27 + i) * .1, out); }
        const rate = first ? 1 : 1 - Math.exp(-dt * (2.5 + 4 * hi) * (1 + 2.5 * h)), px = pos[o], py = pos[o + 1], pz = pos[o + 2];
        const nx = px + (x - px) * rate, ny = py + (y - py) * rate, nz = pz + (z - pz) * rate; pos[o] = nx; pos[o + 1] = ny; pos[o + 2] = nz;
        // each fish looks where it is going
        let dx = nx - px, dy = ny - py, dz = nz - pz, l = Math.hypot(dx, dy, dz);
        if (l > 1e-5) { const q = Math.min(1, .25 + l * 30); dir[o] += (dx / l - dir[o]) * q; dir[o + 1] += (dy / l - dir[o + 1]) * q; dir[o + 2] += (dz / l - dir[o + 2]) * q; }
        dx = dir[o]; dy = dir[o + 1] * .6; dz = dir[o + 2]; l = Math.hypot(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l;
        let sx = -dz, sz = dx, sl = Math.hypot(sx, sz); if (sl < 1e-4) { sx = 0; sz = 1; sl = 1; } sx /= sl; sz /= sl;
        const ux = -sz * dy, uy = sz * dx - sx * dz, uz = sx * dy, sc = i < alive ? (.75 + .9 * hash(i, 8)) * (i < A ? 1.25 : 1) : 0, m = i * 16;
        M[m] = dx * sc; M[m + 1] = dy * sc; M[m + 2] = dz * sc; M[m + 4] = ux * sc; M[m + 5] = uy * sc; M[m + 6] = uz * sc; M[m + 8] = sx * sc; M[m + 9] = 0; M[m + 10] = sz * sc; M[m + 12] = nx; M[m + 13] = ny; M[m + 14] = nz; M[m + 15] = 1;
        E[m] = sc; E[m + 5] = sc; E[m + 10] = sc; E[m + 12] = nx + dx * .05 * sc + ux * .012 * sc; E[m + 13] = ny + dy * .05 * sc + uy * .012 * sc; E[m + 14] = nz + dz * .05 * sc + uz * .012 * sc; E[m + 15] = 1;
      }
      first = false; fish.instanceMatrix.needsUpdate = true; eyes.instanceMatrix.needsUpdate = true;
      const hq = Math.round(f.p3 * 8) / 8; if (hq !== heat) { heat = hq; for (let i = 0; i < N; i++) { c.setRGB(tone[i * 3], tone[i * 3 + 1], tone[i * 3 + 2]); if (i % 3 !== 1) c.lerp(i < A ? SILVER : HOT, hq * (i < A ? .8 : .75)); fish.setColorAt(i, c); } fish.instanceColor.needsUpdate = true; }
      S.body.position.y = -f.dead * .5;
      // the mind sits in the middle; when the shoal lies down as an eye, it is the pupil
      const fm = form === 1 ? mix : 0; core.p.position.set(lerp(0, cy * .1, fm), lerp(.25, .3, fm), lerp(0, sy * .1, fm)); core.p.scale.setScalar((1 + .6 * f.p3 + .25 * act + .08 * Math.sin(t * 3)) * (1 - f.dead * .7)); core.p.rotation.y = -a.yaw * clamp(act * 2);
      junk.p.rotation.set(t * .21, t * .33, t * .17); junk.p.scale.setScalar(Math.max(.001, (ph >= 3 ? 1 - f.p3 : 1) * (1 - mix))); c3.p.visible = ph >= 3; S.R.update();
      const g = (.7 + .3 * Math.sin(t * (2.4 + f.mad * 6)) + .6 * act) * (1 - f.dead) * (.3 + .7 * f.up);
      K.tint(S.lampMat, g * lerp(.75, 1, f.p3), g * lerp(.91, .3, f.p3), g * lerp(1, .18, f.p3)); K.tint(S.haloMat, g * lerp(.6, 1, f.p3), g * lerp(.8, .25, f.p3), g * lerp(1, .12, f.p3)); K.tint(S.woundMat, 1, .3 + .2 * Math.sin(t * 7), .16);
      eyes.material.color.setRGB(1, lerp(.95, .3, f.p3), lerp(.78, .15, f.p3));
      S.fx(dt, s, a, f.up, { mouth: [mx * SC, my * SC, mz * SC], beamW: .09 });
    };
  };

  // ---- Peng of the Squall: the fish that becomes a bird. A ray's body, a hawk's head, wings edged with barred
  //      feathers, an eye-spot on each, lightning in the wing bones. It leaves the water altogether to come down on you ----
  builders.stormroc = (K, group) => {
    const { T, pivot, wedge, box, cyl, cone, orb, rock, rnd } = K;
    const SL = '#25345a', SL2 = '#40589a', WHITE = '#eef3f7', GOLD = '#e8b23a', DARK = '#141c30', WOOD = '#6a4a32';
    const S = stage(K, group, -.85, .05, { color: '#aef2ff', r: 1.8, rage: '#ff7a2a' }, '#aef2ff', '#ffe27a'), drop = K.shed(), on = (p, x, y, z) => S.part(p, x, y, z);
    const top = (a, b = WHITE) => n => n.y < -.25 ? b : a, core = S.part();
    core.add(rock(.5, 3, .1, 2), (n, m) => n.y < -.2 ? WHITE : Math.abs(m.z) < .07 + .05 * Math.sin(m.x * 14) ? WHITE : (Math.floor((m.x + 9) / .13) % 3 === 0 ? SL2 : SL), .05, 0, 0, 0, 0, 0, [1.25, .36, .62])
      .add(wedge(.5, .2, .34, .16, .2), top(SL), .72, .05, 0).add(cyl(.2, .22, .06, 9), GOLD, .5, .05, 0, 0, 0, PI / 2, [1, 1, 1.5]);
    // the head: hooked beak, brow, crest
    const head = on(core.p, .95, .09, 0); head.add(rock(.17, 5, .08), top(WHITE, WHITE), .05, 0, 0, 0, 0, 0, [1.25, .9, 1]).add(wedge(.3, .15, .15, .05, .04, -.07), GOLD, .3, -.01, 0).add(cone(.045, .13, 4), GOLD, .44, -.1, 0, 0, 0, PI + .3)
      .add(wedge(.3, .04, .3, .03, .12), SL, .04, .12, 0);
    for (let i = 0; i < 5; i++) head.add(wedge(.36 - Math.abs(i - 2) * .05, .02, .07, .012, .02), i % 2 ? SL2 : WHITE, -.22, .13 + (2 - Math.abs(i - 2)) * .03, (i - 2) * .07, 0, PI + (i - 2) * .22, -.35);
    for (const sd of [1, -1]) { head.add(orb(.05, 6, 4), DARK, .12, .05, sd * .13); lampOn(K, S, head, orb(.03, 5, 3), '#ffffff', .135, .06, sd * .16, .035, .9); }
    // wings: three lengths each, a barred feather edge, and the eye
    const feather = (o, x, sd, len, wid, ang) => { const th = -sd * PI / 2 + ang * sd, dx = Math.cos(th), dz = -Math.sin(th), put = (g, col, at) => o.add(g, col, x + dx * at, -.012, sd * 0 + dz * at + o.zoff, 0, th, 0);
      put(wedge(len * .5, .022, wid, .018, wid * .9), SL2, len * .25); put(wedge(len * .34, .018, wid * .9, .014, wid * .7), WHITE, len * .67); put(wedge(len * .18, .014, wid * .7, .008, wid * .2), DARK, len * .93); };
    const wings = [1, -1].map(sd => {
      const rootP = pivot(core.p, .12, .03, sd * .2); rootP.rotation.y = -sd * PI / 2;
      const segs = [], spec = [[.52, 1.0, .82], [.52, .82, .5], [.48, .5, .12]]; let par = rootP, eye = null;
      spec.forEach(([len, c0, c1], i) => {
        const o = on(par, i ? spec[i - 1][0] : 0, 0, 0), bk = sd; o.zoff = 0;
        o.add(wedge(len, .1 - i * .025, c0, .075 - i * .025, c1), (n, m) => n.y < -.25 ? WHITE : m.z * bk < -c1 * .22 ? DARK : (Math.floor((m.x + 9) / .13) % 2 ? SL : '#2c3e6c'), len / 2, 0, bk * (c0 - c1) * .12 * 0 + bk * .1 * (1 - i * .3));
        o.add(box(len, .05, .06), GOLD, len / 2, .04 - i * .01, bk * (.1 * (1 - i * .3) - (c0 + c1) * .25 + .04));
        S.layer(1); o.add(box(len * .5, .03, .03), '#ffffff', len * .26, .06 - i * .012, bk * (.1 * (1 - i * .3) - (c0 + c1) * .25 + .12), 0, .3 * bk, 0).add(box(len * .5, .03, .03), '#ffffff', len * .72, .06 - i * .012, bk * (.1 * (1 - i * .3) - (c0 + c1) * .25 + .12), 0, -.3 * bk, 0); S.layer(0);
        const nf = i === 2 ? 5 : 4, loose = i < 2 ? on(drop.add(pivot(o.p, len * .7, 0, 0), i === 0 ? 3 : 2, 0, .5, 0, 2)) : null;
        for (let q = 0; q < nf; q++) { const x = (q + .5) / nf * len, cz = lerp(c0, c1, (q + .5) / nf), t = loose && q >= 2 ? loose : o; t.zoff = bk * (.1 * (1 - i * .3) + cz * .5 - .04);
          feather(t, t === o ? x : x - len * .7, bk, (i === 2 ? .5 : .42) * (1 + .15 * (q % 2)), .13, i === 2 ? .25 + q * .2 : .1 * (q - 1.5)); }
        if (i === 1) { o.add(cyl(.17, .17, .03, 12), GOLD, len * .3, .05, bk * .1).add(cyl(.12, .12, .045, 10), DARK, len * .3, .05, bk * .1).add(cyl(.06, .06, .06, 8), WHITE, len * .3, .05, bk * .1); eye = on(o.p, len * .3, .09, bk * .1); S.layer(3); eye.add(orb(.085, 7, 4), '#ffffff', 0, 0, 0, 0, 0, 0, [1, .5, 1]); S.layer(0); }
        segs.push(o.p); par = o.p;
      });
      return { segs, sd, eye: eye.p };
    });
    // the tail: a whip, with a fan of feathers that goes at phase 2
    const tails = []; let tp = core.p; for (let i = 0; i < 4; i++) { const o = on(tp, i ? -.36 : -.5, 0, 0); o.add(wedge(.38, .04 - i * .007, .04 - i * .007, .06 - i * .01, .08 - i * .012), i % 2 ? SL2 : SL, -.18, 0, 0); tails.push(o.p); tp = o.p; }
    const fan = on(drop.add(pivot(tp, -.36, 0, 0), 2, -.6, .5, 0, 2)); fan.zoff = 0; for (let q = -2; q <= 2; q++) { const th = PI + q * .3, len = .5 - Math.abs(q) * .05; fan.add(wedge(len * .5, .02, .12, .016, .1), SL2, Math.cos(th) * len * .25, 0, -Math.sin(th) * len * .25, 0, th, 0).add(wedge(len * .5, .016, .1, .01, .03), WHITE, Math.cos(th) * len * .75, 0, -Math.sin(th) * len * .75, 0, th, 0); }
    // what it carries: a mast top with its lamp, harpoons with their lines
    core.add(cyl(.016, .022, .5, 5), WOOD, -.1, .34, .12, .2, 0, .15).add(box(.3, .02, .02), WOOD, -.15, .5, .14, .2, .4, .15).add(box(.012, .14, .16), WHITE, -.17, .42, .2, .2, .4, .15);
    lampOn(K, S, core, box(.05, .06, .05), '#ffffff', -.17, .62, .17, .04, .7);
    for (const q of [[.25, .12, -.2, .5], [-.3, .1, -.16, -.4], [.3, .1, .22, .9]]) core.add(cyl(.01, .01, .44, 4), DARK, q[0], q[1] + .2, q[2], q[3], 0, .3).add(K.tube(K.arc([q[0] - .06, q[1] + .4, q[2] + Math.sin(q[3]) * .2], [q[0] - .5, .08, q[2] * 2.4], .1, 4), .006, 3), WHITE);
    // wounds
    const c2 = on(core.p); S.layer(3); for (const g of [[.3, .2, .12, .5], [-.15, .2, -.14, -.6], [.05, .2, .0, 1.4], [-.4, .17, .1, .2]]) c2.add(box(.3, .03, .045), '#ffffff', g[0], g[1], g[2], 0, g[3], 0); S.layer(0);
    S.R.build(S.mats);
    const sparkMat = K.glow('#f4fbff', { transparent: true, opacity: .95 }), sparks = K.motes(S.body, 14, new T.OctahedronGeometry(.03), sparkMat); sparks.mesh.renderOrder = 6;
    let flap = 0;
    return (dt, s) => {
      const f = S.begin(dt, s), { t, w, h, a, k, on: act } = f;
      flap += dt * (1.1 + f.pace * 3 + f.mad * .8);
      let pitch = .03 * Math.sin(flap * .5), roll = 0, yaw = 0, lift = .03 * Math.sin(flap), lunge = 0, amp = .22, bias = .08, tipBias = .1, power = .7 + .3 * Math.sin(t * 3.1) * Math.sin(t * 1.3), fold = 0, charge = 0;
      if (k === 'slam') { lift += 1.0 * w - .12 * h; pitch += .55 * Math.sin(w * PI) - .75 * w * w - .2 * h; bias = lerp(bias, .75, w) - 1.1 * h; tipBias = .3 * w - .5 * h; amp *= 1 - act; yaw = -a.yaw * act; lunge = -.2 * w + .55 * h; }
      else if (k === 'sweep') { roll = f.side * (.85 * w - .5 * h); lift += .35 * w - .05 * h; yaw = f.side * (.55 * w - 1.7 * h); bias = .15 * act; amp *= 1 - act; lunge = .15 * h; }
      else if (k === 'rain') { pitch += 1.05 * w - .2 * h; lift += .55 * w + .2 * h; bias = lerp(bias, .12, w) - .7 * h; amp *= 1 - .6 * act; charge = w + 2 * h; yaw = -a.yaw * .4 * act; }
      else if (k) { pitch += .5 * w - .2 * h; lift += .3 * w; bias = .4 * w - .5 * h; lunge = -.1 * w + .25 * h; charge = act; }
      S.body.position.set(Math.cos(a.yaw) * lunge, lift - f.dead * .9, Math.sin(a.yaw) * lunge); S.body.rotation.set(roll + f.dead * 1.2, yaw, pitch);
      for (const wg of wings) { const sd = wg.sd, own = sd > 0 ? 0 : .4, dying = f.dead * (sd > 0 ? 1.6 : -.4), sl = k === 'sweep' ? sd * f.side : 0;
        wg.segs[0].rotation.z = lerp(bias + amp * Math.sin(flap + own) + sl * .35 * act, -.28, f.tuck) - dying; wg.segs[1].rotation.z = lerp(bias * .6 + amp * 1.2 * Math.sin(flap - .9 + own) + tipBias * .5, -.15, f.tuck) - dying * .5; wg.segs[2].rotation.z = lerp(tipBias + amp * 1.5 * Math.sin(flap - 1.8 + own), .1, f.tuck);
        wg.segs[0].rotation.y = -sd * (k === 'slam' ? .5 * h : 0); wg.eye.visible = f.ph >= 3; wg.eye.scale.set(1, 1, .2 + .8 * f.p3); }
      tails.forEach((p, i) => { p.rotation.set(0, .22 * Math.sin(t * 1.3 - i * .8), .12 * Math.sin(flap - 2 - i * .6) + (i ? 0 : -pitch * .5)); });
      head.p.rotation.set(0, clamp(-a.yaw - yaw, -.7, .7) * act + .12 * Math.sin(t * .7), -pitch * .55 - .12 * (k === 'slam' ? w : 0));
      c2.p.visible = f.ph >= 2; drop.update(dt, f.ph); S.R.update();
      const g = (power + charge) * (1 - f.dead) * (.25 + .75 * f.up) * (.7 + .3 * f.mad);
      K.tint(S.lampMat, g * lerp(.68, 1, f.p3), g * lerp(.95, .75, f.p3), g * lerp(1, .3, f.p3)); K.tint(S.haloMat, g * .5, g * .7, g * .8); K.tint(S.woundMat, 1, lerp(.89, .5, .5 + .5 * Math.sin(t * 9)), .3);
      const tick = Math.floor(t * 18), ch = clamp(charge + f.p3 * .35);
      for (let i = 0; i < 14; i++) { const sd = i % 2 ? 1 : -1, r = .3 + 1.3 * hash(i, tick), x = (hash(i + 5, tick) - .5) * .9, on2 = hash(i + 9, tick) < ch ? 1 : 0; sparks.set(i, x, .15 + hash(i + 3, tick) * (.3 + .5 * ch), sd * r, on2 * (.6 + 1.6 * hash(i + 2, tick))); }
      sparks.done(); S.fx(dt, s, a, f.up);
    };
  };

  // ---- The Bone Ferry: a ship that grew out of a dead whale. The backbone is its keel, the ribs are its frames and
  //      they breathe, the skull is its prow with lamps in the sockets; rib oars, black sails with a white ring, a
  //      steersman, and small still passengers on the deck. It still takes fares ----
  builders.boneferry = (K, group) => {
    const { T, pivot, wedge, box, cyl, cone, orb, rnd } = K;
    const BONE = '#ece2c8', BONE2 = '#b0a488', INK = '#182036', INK2 = '#28324e', DECK = '#5c5648';
    const S = stage(K, group, -.78, 0, { color: '#7dffb8', r: 1.8, beam: '#b8ffd8', rage: '#ff4a30' }, '#7dffb8', '#ff5a3a'), drop = K.shed(), on = (p, x, y, z) => S.part(p, x, y, z);
    const bow = S.part(), stern = S.part(), half = x => x > 0 ? bow : stern, wide = x => .56 * Math.sqrt(Math.max(.05, 1 - ((x + .05) / 1.32) ** 2)), boneCol = (n, m) => Math.floor((m.y + 9) / .085) % 3 === 0 ? BONE2 : BONE;
    // keel of vertebrae, two dark strakes a side, a deck
    for (let i = 0; i < 12; i++) { const x = -1.15 + i * .2; half(x).add(K.stone(.17, .15, .22, i, .08), i % 2 ? BONE : BONE2, x, -.04 + Math.max(0, x - .7) * .25, 0); }
    for (const sd of [1, -1]) for (const [y, r, k] of [[-.06, .1, .92], [.14, .07, 1.0]]) { const pf = [], pa = []; for (let i = 0; i <= 6; i++) { const x = i / 6 * 1.22; pf.push([x, y, sd * wide(x) * k]); pa.push([-x, y, sd * wide(-x) * k]); } bow.add(K.tube(pf, r, 4, 1.3), y < 0 ? INK : INK2); stern.add(K.tube(pa, r, 4, 1.3), y < 0 ? INK : INK2); }
    stern.add(box(1.0, .03, .62), DECK, -.5, .13, 0).add(box(.3, .03, .5), DECK, -1.05, .16, 0); bow.add(box(.95, .03, .6), DECK, .47, .13, 0);
    const hatch = on(drop.add(pivot(stern.p, -.25, .15, 0), 3, 0, 1.0, .3, 3)); hatch.add(box(.44, .04, .4), INK2).add(box(.4, .02, .04), BONE2, 0, .03, 0).add(box(.04, .02, .36), BONE2, 0, .03, 0);
    // the ribs: sixteen, hinged on the keel
    const ribs = [];
    for (let i = 0; i < 8; i++) for (const sd of [1, -1]) {
      const x = -.95 + i * .27, q = wide(x) / .56, hgt = .75 + .25 * q, lost = (i === 5 && sd > 0) || (i === 2 && sd < 0) || (i === 6 && sd < 0);
      const o = on(lost ? drop.add(pivot(half(x).p, x, -.04, 0), 2, 0, .7, sd * .9, 2) : pivot(half(x).p, x, -.04, 0));
      o.add(K.tube([[0, 0, 0], [0, -.08, sd * .3 * q], [0, .12, sd * .57 * q], [0, .5 * hgt, sd * .58 * q], [0, .84 * hgt, sd * .42 * q], [0, 1.02 * hgt, sd * .2 * q]], t => .068 - t * .036, 5), boneCol);
      ribs.push({ p: o.p, sd, i, lost });
    }
    // oars: rib bones, five a side
    const oars = []; for (let i = 0; i < 5; i++) for (const sd of [1, -1]) { const x = -.7 + i * .32, o = on(half(x).p, x, .24, sd * wide(x)); o.add(cyl(.016, .022, 1.0, 4), BONE, .5, 0, 0, 0, 0, PI / 2).add(wedge(.24, .02, .05, .02, .12), BONE2, 1.05, 0, 0); oars.push({ p: o.p, sd, i }); }
    // the skull at the prow: brain case, long beak, lamps in the sockets, a jaw of pegs
    const skull = on(bow.p, 1.02, .3, 0); skull.add(K.stone(.42, .32, .52, 9, .06), BONE, .05, .02, 0).add(wedge(.9, .2, .46, .07, .1, -.04), (n, m) => Math.abs(m.z) < .03 ? BONE2 : BONE, .68, 0, 0).add(wedge(.5, .06, .12, .04, .05), BONE2, .5, .12, 0)
      .add(box(.1, .1, .6), BONE2, -.12, .1, 0);
    for (const sd of [1, -1]) { skull.add(orb(.11, 7, 5), INK, .1, .05, sd * .24); lampOn(K, S, skull, orb(.065, 6, 4), '#ffffff', .12, .05, sd * .29, .07, 1.2); for (let i = 0; i < 5; i++) skull.add(cone(.022, .09, 4), BONE, .4 + i * .14, -.12, sd * (.17 - i * .028), PI, 0, 0); }
    const jawb = on(skull.p, -.02, -.12, 0); jawb.add(wedge(.95, .09, .4, .05, .06), BONE2, .5, -.02, 0); for (const sd of [1, -1]) for (let i = 0; i < 7; i++) jawb.add(cone(.022, .1, 4), BONE, .22 + i * .11, .06, sd * (.15 - i * .017));
    // sternpost of tail bones, the great lamp, the steersman
    stern.add(K.tube([[-1.1, .0, 0], [-1.3, .25, 0], [-1.42, .6, 0], [-1.42, .95, 0], [-1.3, 1.12, 0]], t => .08 - t * .04, 5), (n, m) => Math.floor((m.y + 9) / .1) % 2 ? BONE : BONE2).add(wedge(.5, .04, .34, .03, .1), BONE2, -1.5, -.1, 0, 0, PI, .5).add(box(.012, .22, .012), INK, -1.28, 1.0, 0);
    const lamp = on(stern.p, -1.28, .9, 0); lamp.add(cone(.09, .07, 4), INK, 0, -.04, 0).add(box(.14, .02, .14), INK, 0, -.25, 0); lampOn(K, S, lamp, box(.11, .16, .11), '#ffffff', 0, -.16, 0, .1, 1.3);
    stern.add(box(.07, .2, .07), INK, -1.12, .28, .08).add(orb(.04, 5, 4), BONE, -1.12, .41, .08).add(cone(.08, .05, 6), INK2, -1.12, .45, .08).add(cyl(.008, .008, .7, 4), BONE2, -1.2, .3, .16, .3, 0, .5);
    // passengers
    for (let i = 0; i < 12; i++) { const x = -.82 + (i >> 1) * .25 + (i > 5 ? .1 : 0); if (Math.abs(x + .25) < .25) continue; half(x).add(box(.05, .1, .05), i % 3 ? INK : INK2, x, .2, (i % 2 ? 1 : -1) * .15).add(orb(.027, 5, 4), BONE, x, .275, (i % 2 ? 1 : -1) * .15); }
    for (let i = 0; i < 6; i++) { const x = -.9 + i * .34, sd = i % 2 ? 1 : -1; lampOn(K, S, half(x), box(.035, .045, .035), '#ffffff', x, .26, sd * (wide(x) + .03), .03, .6); }
    // masts of twisted horn, black sails in rags with the white ring
    const rig = (base, x, hgt, key) => {
      const m = on(base, x, .14, 0); m.add(cyl(.022, .04, hgt, 6), (n, mm) => Math.floor((mm.y + 9) / .09) % 2 ? BONE : BONE2, 0, hgt / 2, 0);
      const sail = on(m.p, 0, hgt * .92, 0); sail.p.rotation.y = .6; sail.add(box(.03, .03, hgt * .8), BONE2);
      const n = 5, wd = hgt * .76 / n; for (let i = 0; i < n; i++) { const len = hgt * (.72 - .4 * hash(i, key)); sail.add(box(.012, len, wd * .94), i % 2 ? INK : INK2, 0, -len / 2, (i - (n - 1) / 2) * wd); }
      sail.add(K.ring(hgt * .15, hgt * .03, 12), BONE, .012, -hgt * .28, 0, 0, PI / 2, 0).add(K.ring(hgt * .15, hgt * .03, 12), BONE, -.012, -hgt * .28, 0, 0, PI / 2, 0);
      return { mast: m.p, sail: sail.p };
    };
    const main = rig(stern.p, -.55, 1.35, 3), mainSail = drop.add(main.sail, 3, -.5, .3, .8, 1.2), fore = rig(drop.add(pivot(bow.p, .5, 0, 0), 2, .3, .6, .9, 1.5), 0, 1.0, 7);
    // the heart, shown when the hatch goes; lit cracks in the skull
    const heart = on(stern.p, -.25, .36, 0); S.layer(1); heart.add(orb(.17, 7, 5), '#ffffff', 0, 0, 0, 0, 0, 0, [1.2, .8, 1]); S.layer(2); K.halo(heart, 0, .1, 0, .2, 1.2); S.layer(0);
    const c2 = on(skull.p); S.layer(3); for (const g of [[.1, .19, .1, .6], [.3, .13, -.1, -.5], [.6, .09, .04, .3], [-.05, .19, -.16, 1.2]]) c2.add(box(.24, .03, .04), '#ffffff', g[0], g[1], g[2], 0, g[3], 0); S.layer(0);
    S.R.build(S.mats);
    const shardMat = K.glow('#e8ffe8', { transparent: true, opacity: .95 }), shards = K.motes(group, 14, new T.OctahedronGeometry(.045), shardMat); shards.mesh.renderOrder = 6;
    let row = 0;
    return (dt, s) => {
      const f = S.begin(dt, s), { t, w, h, a, k, on: act } = f, breath = Math.sin(t * 1.1);
      row += dt * (.9 + f.pace * 2.5 + (k === 'charge' ? 6 * h : 0));
      let roll = .04 * Math.sin(t * .7), pitch = .03 * Math.sin(t * .55), yaw = 0, lunge = 0, lift = .02 * Math.sin(t * .9), gape = .12 + .06 * breath, nod = .12, open = [0, 0], oarUp = 0, glowUp = .7 + .2 * breath, heartUp = .5 + .5 * Math.max(0, Math.sin(t * 2.6)) ** 3;
      if (k === 'rain') { const i = f.side > 0 ? 0 : 1; roll += -f.side * (.3 * w) + f.side * .22 * h; open[i] = .75 * w - .2 * h; glowUp += .6 * w + 1.2 * h; oarUp = .5 * w; heartUp += act; }
      else if (k === 'charge') { lunge = -.3 * w + .75 * h; pitch += .16 * w - .12 * h; gape = lerp(gape, .7, w) - .6 * h; oarUp = 1.1 * w - .3 * h; yaw = -a.yaw * .6 * act; glowUp += act; nod = .12 - .2 * h; }
      else if (k === 'beam') { nod = lerp(nod, .34, w) - .1 * h; gape = lerp(gape, .85, act); yaw = -a.yaw * .8 * act; glowUp += .8 * w + 1.5 * h; lunge = -.12 * h; pitch += .08 * act; open[0] = open[1] = .2 * act; }
      else if (k) { gape = lerp(gape, .6, act); glowUp += act; lunge = -.1 * w + .2 * h; }
      roll = lerp(roll, .55, f.tuck);
      S.body.position.set(Math.cos(a.yaw) * lunge, lift, Math.sin(a.yaw) * lunge); S.body.rotation.set(roll, yaw, pitch);
      bow.p.rotation.z = f.dead * .7; bow.p.position.y = -f.dead * .75; stern.p.rotation.z = -f.dead * .6; stern.p.position.y = -f.dead * .95; stern.p.rotation.x = f.dead * .4;
      for (const r of ribs) r.p.rotation.x = r.sd * (.05 * breath * (1 + f.mad) + open[r.sd > 0 ? 0 : 1] * (.6 + .4 * Math.sin(r.i * 1.9)) - f.tuck * .1);
      for (const o of oars) { const q = row + o.i * .5, pull = Math.sin(q), up = Math.max(0, Math.cos(q)); o.p.rotation.set(0, -o.sd * (PI / 2 + .42 * pull), -.42 + up * .3 + oarUp * (1 + .15 * Math.sin(o.i * 2.2)) - f.tuck * .5 - f.dead * .4); }
      skull.p.rotation.z = nod; jawb.p.rotation.z = -Math.max(0, gape) - f.dead * .5; lamp.p.rotation.set(.2 * Math.sin(t * 1.3) - roll, 0, .2 * Math.sin(t * 1.1 + 1) - pitch);
      main.sail.rotation.z = fore.sail.rotation.z = .07 * Math.sin(t * 1.4) + .1 * (k === 'charge' ? act : 0); if (f.ph < 3) { main.sail.rotation.y = .6 + .08 * Math.sin(t * .6); } fore.sail.rotation.y = .6 + .08 * Math.sin(t * .6 + 1);
      heart.p.visible = f.ph >= 3; heart.p.scale.setScalar(.8 + .3 * heartUp); c2.p.visible = f.ph >= 2; drop.update(dt, f.ph); S.R.update();
      const g = glowUp * (1 - f.dead) * (.3 + .7 * f.up) * (f.ph >= 3 ? .75 + .5 * heartUp : 1);
      K.tint(S.lampMat, g * lerp(.49, 1, f.p3), g * lerp(1, .32, f.p3), g * lerp(.72, .2, f.p3)); K.tint(S.haloMat, g * lerp(.4, .9, f.p3), g * lerp(.9, .25, f.p3), g * lerp(.6, .15, f.p3)); K.tint(S.woundMat, 1, .4 + .3 * Math.sin(t * 6), .25);
      // the broadside: splinters of bone thrown up from the open side
      const u = a.after, firing = k === 'rain' && u >= 0 && u < .8, cs = Math.cos(yaw), sn = Math.sin(yaw);
      for (let i = 0; i < 14; i++) { const v = clamp(u / .8), x0 = -.9 + i * .14, z0 = f.side * .5, e = v * (1.2 + hash(i, 1)), lx = x0, lz = z0 + f.side * e * 1.1; shards.set(i, lx * cs + lz * sn, .4 + Math.sin(Math.min(1, v * 1.1) * PI) * (.7 + .5 * hash(i, 2)), -lx * sn + lz * cs, firing ? 1.3 - v : 0); }
      shards.done();
      const mx = 1.75, mouth = [mx * cs, .34, -mx * sn]; S.fx(dt, s, a, f.up, { mouth, beamW: .12 });
    };
  };

  // ---- The Ink Empress: a cuttlefish in court dress. A zebra-barred mantle, a robe of fin that ripples all round it
  //      with a gold hem, a train, eight arms held up as a crown, gold pins and hanging lights in it, eyes with the
  //      bent pupil. Only two arms ever reach for you; the rest is ink and a blinding change of colour ----
  builders.inkempress = (K, group) => {
    const { T, pivot, wedge, box, cyl, cone, orb, rock, rnd } = K;
    const INK = '#15121f', IVORY = '#f0e6d0', PURPLE = '#5b2a86', PURPLE2 = '#3d1c62', GOLD = '#f0b632', WOOD = '#6a4a32';
    const S = stage(K, group, -.72, 0, { color: '#ffcf6a', r: 1.8, ring: '#fff0f0', rage: '#ff3a2a' }, '#ffc04a', '#ff3a2a'), drop = K.shed(), on = (p, x, y, z) => S.part(p, x, y, z);
    const mantle = S.part(), MX = -.5, RX = .9, RZ = .52;
    mantle.add(K.dome(RX, RZ, .3, 8, 26, f => 1 - f ** 2.6, .6), (n, m) => { const r = Math.hypot((m.x - MX) / RX, m.z / RZ); return r > .9 ? PURPLE2 : Math.floor((m.x + 9 + .07 * Math.sin(m.z * 11)) / .095) % 2 ? IVORY : INK; }, MX, -.02, 0, 0, 0, 0, 1, .05)
      .add(wedge(.5, .03, .1, .02, .03), GOLD, MX - .2, .285, 0).add(cone(.09, .3, 5), PURPLE2, MX - RX - .08, .0, 0, 0, 0, PI / 2);
    // head, and the eyes: a gold iris with the dark W across it
    const head = on(mantle.p, .42, .0, 0); head.add(rock(.3, 4, .08, 2), (n, m) => Math.floor((m.x + 9) / .08) % 3 === 0 ? PURPLE : PURPLE2, .06, 0, 0, 0, 0, 0, [1.1, .72, 1.2]);
    for (const sd of [1, -1]) { const e = on(head.p, .1, .13, sd * .3); e.p.rotation.x = sd * .7; e.add(cyl(.15, .17, .07, 12), INK).add(cyl(.12, .12, .09, 12), IVORY); S.layer(1); e.add(cyl(.1, .1, .1, 12), '#ffffff'); S.layer(0);
      for (let i = 0; i < 4; i++) e.add(box(.065, .03, .03), INK, 0 + (i % 2 ? .012 : -.012), .055, (i - 1.5) * .045, 0, (i % 2 ? 1 : -1) * 1.0, 0); S.layer(2); K.halo(e, 0, .1, 0, .08, .8); S.layer(0); }
    // the crown: eight arms, banded, gold at the tips
    const arms = []; for (let j = 0; j < 8; j++) { const yw = (j - 3.5) * .42, turn = pivot(head.p, .2 + Math.cos(yw) * .22, .0, Math.sin(yw) * .26), a0 = on(turn), a1 = on(a0.p, .44, 0, 0);
      a0.add(wedge(.46, .12, .12, .085, .085), (n, m) => n.y < -.3 ? IVORY : Math.floor(m.x / .09) % 2 ? PURPLE : INK, .22, 0, 0); a1.add(wedge(.42, .08, .08, .025, .025), (n, m) => n.y < -.3 ? IVORY : Math.floor(m.x / .08) % 2 ? INK : PURPLE, .21, 0, 0).add(cone(.04, .12, 5), GOLD, .46, 0, 0, 0, 0, -PI / 2).add(cyl(.045, .045, .03, 6), GOLD, .38, 0, 0, 0, 0, PI / 2);
      arms.push({ turn, a0: a0.p, a1: a1.p, yw, j }); }
    // the headdress: a gold band, pins, hanging lights; a mast worn as a hairpin. It comes apart in two goes
    const tiara = on(drop.add(pivot(head.p, .0, .2, 0), 3, -.3, .8, .2, 2)), pins = on(drop.add(pivot(head.p, -.05, .22, 0), 2, -.5, .7, -.5, 3));
    tiara.add(cyl(.2, .22, .06, 10), GOLD, 0, 0, 0, 0, 0, 0, [1, 1, 1.25]).add(cone(.05, .2, 4), GOLD, 0, .12, 0).add(cone(.04, .14, 4), GOLD, 0, .1, .14).add(cone(.04, .14, 4), GOLD, 0, .1, -.14);
    for (const sd of [1, -1]) { pins.add(box(.02, .02, .5), GOLD, 0, .1, sd * .3, sd * .5, 0, 0).add(box(.006, .16, .006), GOLD, 0, .1, sd * .5); lampOn(K, S, pins, orb(.035, 5, 4), '#ffffff', 0, .0, sd * .5, .035, .8); pins.add(box(.006, .12, .006), GOLD, 0, .08, sd * .36); lampOn(K, S, pins, orb(.028, 5, 4), '#ffffff', 0, .0, sd * .36, .03, .6); }
    pins.add(cyl(.012, .016, .46, 5), WOOD, -.08, .2, .05, 0, 0, .5).add(box(.2, .014, .014), WOOD, -.17, .32, .05, 0, .6, .5).add(box(.01, .1, .12), IVORY, -.18, .26, .08, 0, .6, .5);
    // the robe: nine panels of fin a side, hemmed in gold, and a train of three behind
    const fins = [];
    for (const sd of [1, -1]) for (let i = 0; i < 9; i++) { const th = .32 + i * .31, px = MX + Math.cos(th) * RX * .94, pz = sd * Math.sin(th) * RZ * .94, nx = Math.cos(th) / RX, nz = sd * Math.sin(th) / RZ, lost = sd > 0 ? i === 6 : i === 2;
      const turn = lost ? drop.add(pivot(mantle.p, px, -.06, pz), 2, nx * .5, .4, nz * 1.2, 2) : pivot(mantle.p, px, -.06, pz); turn.rotation.y = -Math.atan2(nz, nx);
      const o = on(turn), len = .36 + .12 * Math.sin(th) + (i > 6 ? .12 : 0); o.add(wedge(len, .035, .3, .02, .46), i % 2 ? PURPLE : PURPLE2, len / 2, 0, 0).add(box(.05, .03, .47), GOLD, len - .03, 0, 0).add(box(.02, .03, .36), IVORY, len * .55, .005, 0);
      fins.push({ p: o.p, i, sd }); }
    const train = []; for (let q = -1; q <= 1; q++) { const o = on(mantle.p, MX - RX * .9, -.06, q * .2), o2 = on(o.p, -.5, 0, 0); o.p.rotation.y = q * .35;
      o.add(wedge(.52, .03, .24, .03, .2), q ? PURPLE2 : PURPLE, -.26, 0, 0, 0, PI, 0); o2.add(wedge(.5, .03, .2, .02, .3), q ? PURPLE : PURPLE2, -.25, 0, 0, 0, PI, 0).add(box(.05, .03, .31), GOLD, -.49, 0, 0); train.push([o.p, o2.p, q]); }
    // phase 3: the warning eyes open on the mantle; phase 2: cuts
    const c2 = on(mantle.p), spots = on(mantle.p); S.layer(3);
    for (const g of [[-.2, .27, .16, .5], [-.7, .25, -.1, -.5], [-.45, .29, -.05, 1.3]]) c2.add(box(.26, .03, .04), '#ffffff', g[0], g[1], g[2], 0, g[3], 0);
    for (const sd of [1, -1]) { S.layer(0); spots.add(cyl(.2, .2, .03, 14), INK, MX - .22, .235, sd * .22, 0, 0, 0, [1.25, 1, 1]); S.layer(3); spots.add(new T.TorusGeometry(.2, .03, 4, 16), '#ffffff', MX - .22, .25, sd * .22, PI / 2, 0, 0, [1.25, 1, 1]).add(cyl(.07, .07, .05, 8), '#ffffff', MX - .22, .25, sd * .22); }
    S.layer(0);
    // the two long arms
    const SP = K.spines(), TN = 13, tent = [1, -1].map(sd => { const sp = SP.spine(TN); SP.tube(sp, t => .055 - t * .028, 6, (t, ar, i) => ar > .35 && ar < .65 ? IVORY : i % 2 ? INK : PURPLE);
      SP.piece(sp, TN - 1, rock(.11, 6, .12), PURPLE, .1, 0, 0, 0, 0, 0, [1.7, .5, 1]).piece(sp, TN - 1, cone(.05, .16, 5), GOLD, .3, 0, 0, 0, 0, -PI / 2); for (let i = 0; i < 4; i++) SP.piece(sp, TN - 1, cyl(.03, .03, .02, 6), IVORY, .02 + i * .06, .06, (i % 2 ? .04 : -.04)); return { sp, sd }; });
    SP.build(mantle.p, [K.flat]); S.R.build(S.mats);
    const inkMat = K.glow('#0d0a16', { transparent: true, opacity: .88 }), ink = K.motes(group, 12, new T.IcosahedronGeometry(.1, 0), inkMat); ink.mesh.renderOrder = 4;
    const REST = sd => [sd * 1.0, .12, .15, sd * .1, sd * .047, -.012], pose = [0, 0, 0, 0, 0, 0];
    return (dt, s) => {
      const f = S.begin(dt, s), { t, w, h, a, k, on: act } = f, breath = Math.sin(t * 1.2);
      let crown = 1.02 + .06 * breath, curl = -.3 + .08 * Math.sin(t * .9), spread = 1, lift = .02 * breath, lunge = 0, swell = 1 + .025 * breath, wave = .32, stiff = 0, flash = 0, dark = 0, pitch = 0;
      const strike = k === 'slam' || k === 'sweep';
      if (k === 'spit') { crown = lerp(crown, .12, w) + .5 * h; spread = 1 - .85 * w + .6 * h; curl = lerp(curl, 0, act); swell += .12 * w - .08 * h; lunge = -.14 * w + .16 * h; dark = .5 * w; pitch = .1 * w - .1 * h; }
      else if (k === 'ring') { crown = lerp(crown, .45, w); spread = 1 + .5 * act; curl = lerp(curl, .3, act); stiff = act; flash = h * 1.2 + w * (Math.sin(t * 34) > 0 ? .7 : -.45); lift += .1 * act; swell += .06 * act; }
      else if (strike) { crown = lerp(crown, .25, act); spread = 1 + .35 * act; curl = lerp(curl, .1, act); pitch = .08 * w - .06 * h; lunge = -.1 * w + .14 * h; }
      else if (k) { crown = lerp(crown, .5, act); flash = .5 * h; }
      crown = lerp(crown, -.15, Math.max(f.tuck, f.dead)); wave *= 1 - .8 * Math.max(stiff, f.tuck);
      S.body.position.set(lunge, lift - f.dead * .9, 0); S.body.rotation.set(f.dead * .5, 0, pitch); mantle.p.scale.set(1, swell, swell);
      for (const m of arms) { m.turn.rotation.y = -m.yw * spread; m.a0.rotation.z = crown + .05 * Math.sin(t * 1.1 + m.j); m.a1.rotation.z = curl + .1 * Math.sin(t * 1.3 + m.j * 1.7) - f.dead * .4; }
      for (const q of fins) q.p.rotation.z = wave * Math.sin(t * 2.2 - q.i * .75 + (q.sd > 0 ? 0 : 1.2)) + .25 * stiff - .1;
      for (const tr of train) { tr[0].rotation.z = .12 * Math.sin(t * 1.5 + tr[2]); tr[1].rotation.z = .3 * Math.sin(t * 1.5 - 1 + tr[2]); tr[1].rotation.y = .2 * Math.sin(t * .8 + tr[2] * 2); }
      // the long arms: coiled like fern heads at rest, reared like snakes to warn, thrown straight to strike
      for (const tn of tent) { const sd = tn.sd, R = REST(sd), rx = .62, rz = sd * .13, aim = Math.atan2(a.dz - rz, a.dx - rx - lunge), dist = Math.min(2.7, Math.hypot(a.dz - rz, a.dx - rx - lunge));
        let W = R, H = R;
        if (k === 'slam') { W = [aim + sd * .35, 1.15, .15, sd * .03, sd * .012, -.13]; H = [aim + sd * .05, .32, dist / (TN - 1), 0, 0, -.052]; }
        else if (k === 'sweep') { W = [-f.side * 1.5 + sd * .12, .3, .2, f.side * .02, 0, -.045]; H = [f.side * 1.25 + sd * .12, .26, .2, -f.side * .05, 0, -.04]; }
        for (let i = 0; i < 6; i++) pose[i] = lerp(lerp(R[i], W[i], strike ? w : 0), H[i], strike ? h : 0);
        pose[5] -= f.dead * .05; const wob = (1 - act) * .03;
        SP.fk(tn.sp, rx, .02, rz, pose[0], pose[1], pose[2], (i) => [pose[3] + pose[4] * i + wob * Math.sin(t * 1.4 + i * .6 + sd), pose[5]]); }
      spots.p.visible = f.ph >= 3; spots.p.scale.set(1, 1, .15 + .85 * f.p3); c2.p.visible = f.ph >= 2; drop.update(dt, f.ph); S.R.update(); SP.update();
      // colour: she darkens to spit, strobes before the flash, and goes pale as she fails
      const pale = .3 * f.p3 + .5 * f.dead, v = 1 + flash - dark + pale; K.tint(K.flat, Math.max(.3, v + .25 * Math.max(0, flash)), Math.max(.3, v - .2 * Math.max(0, flash)), Math.max(.3, v - .3 * Math.max(0, flash) - .1 * f.p3));
      const g = (.75 + .25 * Math.sin(t * (2 + f.mad * 6)) + .8 * act) * (1 - f.dead) * (.3 + .7 * f.up);
      K.tint(S.lampMat, g, g * lerp(.75, .3, f.p3), g * lerp(.29, .15, f.p3)); K.tint(S.haloMat, g * .9, g * lerp(.65, .25, f.p3), g * .2); K.tint(S.woundMat, 1, .23 + .2 * Math.sin(t * 7), .16);
      const u = a.after, spitting = k === 'spit' && u >= 0 && u < 1.6;
      for (let i = 0; i < 12; i++) { const fly = clamp((u - i * .012) / .4), e = fly * fly * (3 - 2 * fly), cloud = clamp((u - .4) / 1.0), an = i * 2.1, rr = cloud * (.2 + .25 * hash(i, 4));
        ink.set(i, lerp(.9, a.dx, e) + Math.cos(an) * rr, .16 + Math.sin(fly * PI) * .35 + cloud * .12 * hash(i, 2), lerp(0, a.dz, e) + Math.sin(an) * rr, spitting ? (.7 + cloud * (2.4 + hash(i, 6))) * (1 - smooth((u - 1.2) / .4)) : 0); }
      ink.done(); S.fx(dt, s, a, f.up);
    };
  };

  // ---- The Mirror Koi: a carp as long as a street, every scale polished, ink blots along its back, a red seal
  //      stamped on its brow as if someone once owned it. A garden lamp and a red bridge still ride on it. When it
  //      dashes it leaves itself behind: for a breath there are two, and you must know which is the fish ----
  builders.mirrorkoi = (K, group) => {
    const { T, pivot, wedge, box, cyl, cone, orb, rock, rnd } = K;
    const SILVER = '#e6edf2', STEEL = '#8fa6ba', WHITE = '#ffffff', INK = '#14161c', IVORY = '#f3ecda', RED = '#d8261c', GOLD = '#e8b23a', STONE = '#8a8e8a';
    const S = stage(K, group, -.85, 0, { color: '#d8f0ff', r: 1.8, rage: '#ff3a2a' }, '#ffe9b0', '#ff4a2a'), drop = K.shed(), on = (p, x, y, z) => S.part(p, x, y, z);
    const SP = K.spines(), N = 22, sp = SP.spine(N), X0 = -1.5, LEN = 2.9, CY = -.12, SIDES = 16;
    const prof = curve([.07, .13, .21, .29, .37, .44, .48, .49, .47, .41, .32, .19]), rad = t => { const r = prof(t); return [r * .92, r]; };
    SP.tube(sp, rad, SIDES, (t, ar, i) => {
      const j = Math.floor(ar * SIDES), belly = Math.abs(ar - .5) < .16;
      if (t > .84) return belly ? IVORY : SILVER;                                             // the bare head
      if (belly) return IVORY;
      if (hash(Math.floor((i + 1) / 3), Math.floor(((j + 3) % SIDES) / 4)) < .3 && t > .12) return INK;   // sumi
      return (i * 3 + j * 5) % 7 === 0 ? WHITE : (i + j) % 2 ? SILVER : STEEL;                // mirror scales
    }, .05);
    const H = N - 3, hr = rad(H / (N - 1))[0];
    SP.piece(sp, N - 1, orb(.17, 8, 5), SILVER, -.02, 0, 0, 0, 0, 0, [.9, .9, 1]).piece(sp, N - 1, cyl(.09, .11, .05, 8), INK, .13, -.03, 0, 0, 0, -PI / 2)
      .piece(sp, H, box(.24, .03, .24), RED, .02, hr + .005, 0).piece(sp, H, box(.16, .035, .03), IVORY, .02, hr + .01, .05).piece(sp, H, box(.03, .035, .15), IVORY, .0, hr + .01, -.02).piece(sp, H, box(.1, .035, .03), IVORY, .04, hr + .01, -.07);
    for (const sd of [1, -1]) SP.piece(sp, H + 1, orb(.07, 6, 4), GOLD, .02, .08, sd * .27).piece(sp, H + 1, orb(.04, 5, 3), INK, .03, .09, sd * .31).piece(sp, N - 1, cone(.016, .3, 4), IVORY, .16, -.08, sd * .12, sd * 1.0, 0, -1.2);
    for (let i = 8; i < 16; i++) { const r = rad(i / (N - 1))[0]; SP.piece(sp, i, box(.15, .2 - Math.abs(i - 11) * .02, .014), i % 2 ? INK : IVORY, 0, r + .07, 0, 0, 0, .35); }
    const isle = S.part(), chest = S.part(), tailRoot = S.part(), TOPY = rad(10 / (N - 1))[0];
    // what the garden left on it: a stone lamp, a red bridge, a line of paper wishes
    isle.add(cyl(.03, .045, .12, 6), STONE, .12, TOPY + .05, .1).add(cone(.085, .05, 6), STONE, .12, TOPY + .2, .1).add(rock(.07, 3, .25), STONE, -.2, TOPY, -.12); lampOn(K, S, isle, box(.06, .06, .06), '#ffffff', .12, TOPY + .14, .1, .05, 1);
    isle.add(K.tube(K.arc([-.34, TOPY - .02, .05], [-.02, TOPY - .02, .05], -.12, 6), .03, 4, .5), RED, 0, 0, 0, 0, 0, 0, [1, 1, 2.6]).add(box(.016, .09, .016), RED, -.3, TOPY + .08, .12).add(box(.016, .09, .016), RED, -.06, TOPY + .08, .12).add(box(.3, .012, .012), RED, -.18, TOPY + .14, .12);
    const wishes = on(drop.add(pivot(isle.p, .3, TOPY + .1, -.1), 2, -.4, .7, -.5, 2)); wishes.add(cyl(.008, .008, .5, 4), INK, 0, .06, 0, PI / 2 - .3, 0, 0); for (let i = 0; i < 5; i++) wishes.add(box(.01, .08, .05), i % 2 ? IVORY : RED, 0, -.0 + (i - 2) * .03, (i - 2) * .1);
    // mirror plates over the scales; they are struck off one phase at a time
    for (const [x, z, phz, r] of [[.5, .12, 2, .17], [-.6, -.1, 2, .15], [.28, -.16, 3, .16], [-.38, .14, 3, .13]]) { const o = on(drop.add(pivot(isle.p, x, TOPY * (1 - Math.abs(x) * .22), z), phz, x * .5, .8, z * 6, 3)); o.add(cyl(r, r, .025, 6), WHITE, 0, 0, 0, 0, .3, 0).add(cyl(r * .7, r * .7, .035, 6), SILVER, 0, 0, 0, 0, .3, 0); S.layer(2); K.halo(o, 0, .03, 0, r * .35, .7); S.layer(0); }
    // fins: ribbed fans, ink at the edge
    const fan = (o, n, len, spread, wid, sx = 1) => { for (let i = 0; i < n; i++) { const a = (i - (n - 1) / 2) * spread, l = len * (1 - Math.abs(i - (n - 1) / 2) * .08); o.add(wedge(l, .025, wid * .4, .012, wid), i % 2 ? IVORY : SILVER, -Math.cos(a) * l * .5 * sx, 0, Math.sin(a) * l * .5, 0, sx > 0 ? PI + a : -a, 0).add(wedge(l * .22, .014, wid * .9, .008, wid), INK, -Math.cos(a) * l * .93 * sx, 0, Math.sin(a) * l * .93, 0, sx > 0 ? PI + a : -a, 0); } };
    const pecs = [1, -1].map(sd => { const o = on(chest.p, .0, -.2, sd * .36); o.p.rotation.y = -sd * 1.1; fan(o, 5, .6, .26, .2); return o.p; });
    const lobes = [1, -1].map(sd => { const o = on(tailRoot.p, -.02, 0, 0), o2 = on(o.p, -.5, 0, 0); fan(o, 4, .55, .2, .17); fan(o2, 5, .6, .22, .2); return { a: o.p, b: o2.p, sd }; });
    // wounds; and the seal, which burns at the end
    const c2 = on(isle.p), c3 = on(S.body); S.layer(3);
    for (const g of [[.75, .26, .1, .5], [-.8, .2, -.06, -.5], [.1, .3, -.2, 1.2]]) c2.add(box(.28, .03, .04), '#ffffff', g[0], TOPY * .8, g[2], 0, g[3], 0);
    c3.add(box(.25, .02, .25), '#ffffff', 0, hr + .03, 0).add(box(.34, .02, .05), '#ffffff', 0, hr + .03, .0, 0, PI / 4, 0).add(box(.34, .02, .05), '#ffffff', 0, hr + .03, 0, 0, -PI / 4, 0);
    S.layer(0);
    const meshes = SP.build(S.body, [K.flat]); S.R.build(S.mats);
    const ghostMat = K.light('#3f7fb0'), ghost = new T.Mesh(meshes[0].geometry, ghostMat); ghost.frustumCulled = false; ghost.renderOrder = 6; S.root.add(ghost);
    let swim = 0, gx = 0, gz = 0, ga = 0;
    return (dt, s) => {
      const f = S.begin(dt, s), { t, w, h, a, k, on: act } = f, P = sp.pts, cy = Math.cos(a.yaw), sy = Math.sin(a.yaw);
      swim += dt * (1.3 + f.pace * 4 + f.mad);
      let amp = .1 + .1 * f.pace, lift = .02 * Math.sin(t * .8), arch = 0, bendZ = 0, lunge = 0, yaw = 0, pitch = 0, roll = 0, tailUp = 0;
      if (k === 'slam') { lift += .62 * w - .12 * h; arch = .55 * w - .1 * h; amp *= 1 - act; yaw = -a.yaw * .6 * act; lunge = -.2 * w + .5 * h; pitch = .12 * w - .1 * h; }
      else if (k === 'sweep') { bendZ = f.side * (-1.0 * w + 1.35 * h); yaw = f.side * (.3 * w - .5 * h); amp *= 1 - act; tailUp = .3 * act; roll = -f.side * .2 * act; }
      else if (k === 'charge') { amp *= 1 - w; lunge = -.32 * w + .9 * h; yaw = -a.yaw * .85 * act; lift += .06 * w; }
      else if (k) { arch = .25 * w; lift += .2 * w; lunge = -.1 * w + .2 * h; }
      const bx = cy * lunge, bz = sy * lunge;
      S.body.position.set(bx, lift - f.dead * .7, bz); S.body.rotation.set(roll + f.dead * 2.9, yaw, pitch);
      for (let i = 0; i < N; i++) { const u = i / (N - 1), tail = (1 - u) * (1 - u), wv = Math.sin(swim - u * 5.2) * amp * (.25 + 1.4 * tail) * (1 - f.dead);
        P[i * 3] = X0 + LEN * u - Math.abs(bendZ) * tail * .3; P[i * 3 + 1] = CY + arch * (Math.sin(u * PI) - .45) + tailUp * tail; P[i * 3 + 2] = wv + bendZ * tail * .9; }
      SP.frame(sp, 0, 1, 0); SP.place(isle.p, sp, 10); SP.place(chest.p, sp, 15); SP.place(tailRoot.p, sp, 0); SP.place(c3.p, sp, H);
      pecs.forEach((p, i) => { const sd = i ? -1 : 1; p.rotation.set(sd * (.3 * Math.sin(t * 1.5 + i * 2) + .15), -sd * (1.1 + .3 * Math.sin(t * 1.5 + i * 2 + 1) + .5 * (k === 'charge' ? act : 0) - .6 * (k === 'slam' ? w : 0)), 0); });
      const flick = Math.cos(swim) * amp * 3 + bendZ * .5;
      for (const l of lobes) { l.a.rotation.set(l.sd * .35, l.sd * (.4 + .2 * act + .08 * Math.sin(t * 1.1)) + clamp(-flick * .8, -.9, .9), 0); l.b.rotation.set(l.sd * .2, clamp(-flick * 1.1 + .25 * Math.sin(swim - 1.2), -1, 1), 0); }
      c2.p.visible = f.ph >= 2; c3.p.visible = f.ph >= 3; drop.update(dt, f.ph); SP.update(); S.R.update();
      // the one left behind: it stays where the dash began and thins away; at the end one follows it everywhere
      const want = k === 'charge' ? Math.max(.75 * w, h) : 0, trail = f.p3 * .28 * (1 - f.dead);
      if (k === 'charge' && h < .05) { gx = bx - sy * .5 * w; gz = bz + cy * .5 * w; }
      else if (k !== 'charge') { const q = Math.min(1, dt * 3); gx += (bx - gx) * q; gz += (bz + .42 * Math.sin(t * .9) - gz) * q; }
      ga += (Math.max(want, trail) - ga) * Math.min(1, dt * (want > ga ? 12 : 2.2));
      ghost.visible = ga > .02; ghostMat.opacity = Math.min(.8, ga) * f.up; ghost.position.set(gx, S.body.position.y + (k === 'charge' ? .02 : .05), gz); ghost.rotation.copy(S.body.rotation);
      const hot = f.p3; K.tint(K.flat, 1 + .1 * hot, 1 - .55 * hot, 1 - .6 * hot);
      const g = (.7 + .3 * Math.sin(t * (2 + f.mad * 6)) + .6 * act) * (1 - f.dead) * (.3 + .7 * f.up);
      K.tint(S.lampMat, g, g * lerp(.91, .4, hot), g * lerp(.69, .2, hot)); K.tint(S.haloMat, g * .8, g * .85, g * .9); K.tint(S.woundMat, 1, .29 + .2 * Math.sin(t * 8), .16);
      S.fx(dt, s, a, f.up);
    };
  };

  const INFO = {
    kunwhale: { name: 'Kun', title: 'The Sea That Swims', attacks: ['slam', 'sweep', 'rain'] },
    taotiemaw: { name: 'The Hungering Face', title: 'Taotie of the Drowned Bronze', attacks: ['charge', 'beam', 'ring'] },
    lanternwidow: { name: 'The Lantern Widow', title: 'Keeper of the Last Light', attacks: ['sweep', 'spit', 'charge'] },
    bellmother: { name: 'The Drowned Bell', title: 'Mother of Tolls', attacks: ['ring', 'rain', 'whirl'] },
    thousandeyes: { name: 'The Shoal With One Mind', title: 'A Thousand Eyes', attacks: ['whirl', 'beam', 'charge'] },
    stormroc: { name: 'Peng', title: 'Of the Squall', attacks: ['slam', 'sweep', 'rain'] },
    boneferry: { name: 'The Bone Ferry', title: 'It Still Takes Passengers', attacks: ['rain', 'charge', 'beam'] },
    inkempress: { name: 'The Ink Empress', title: 'Her Court Is the Dark', attacks: ['spit', 'ring', 'slam'] },
    mirrorkoi: { name: 'The Mirror Koi', title: 'Which Is the Fish', attacks: ['slam', 'sweep', 'charge'] },
  };
  const mine = Object.keys(builders), oldBuild = base ? base.build : null;
  function build(T, id, seed = 1, opts = {}) {
    const make = builders[id]; if (!make) return oldBuild ? oldBuild(T, id, seed, opts) : null;
    const K = kit(T, seed, opts), group = new T.Group(); group.name = 'boss-' + id;
    const run = make(K, group, seed) || (() => {});
    const state = { time: 0, awake: 1, hp: 1, phase: 1, hurt: 0, attack: null, pace: 0, turn: 0 };
    const body = { group, radius: 1, kind: id, update(dt, s) { run(Math.min(.1, dt || 0), Object.assign(state, s || {})); }, dispose() { K.dispose(); } };
    body.update(0, {});
    return body;
  }
  // The same object the game already holds is widened, so anything that kept a reference sees the new ones too.
  const api = base || (globalThis.HushBosses = { kinds: [] }), had = base ? base.has : () => false;
  for (const id of mine) if (!api.kinds.includes(id)) api.kinds.push(id);
  api.has = id => !!builders[id] || !!had(id);
  api.build = build;
  api.info = Object.assign(api.info || {}, INFO);
})();
