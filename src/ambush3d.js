// Hushwater: ambush places. Things on the water that turn out to be alive, or to be hiding something that is.
// HushAmbush.build(T, kind, seed, { material }) -> { group, kind, radius, update(dt, s), dispose() }
//   kind: 'tower' | 'isle' | 'coil' | 'elder' | 'ruins'
//   material: optional hook (kind, m) => m, as for HushDread. kinds 'body', 'stone', 'plant' are lit (put them through
//   aquatic); 'glow' and 'fx' are unlit lights and foam (leave them alone).
//   s: { time, awake: 0..1, attack: null | move name, hp: 0..1, downed, speed }
//   Water is y = 0, forward is +x; the caller places the group and turns it (rotation.y).
// Parts that bend are rewritten in place each frame (flat shaded, no normals to recompute); everything else is still.
(() => {
  'use strict';
  const PI = Math.PI, TAU = PI * 2;
  const rng = seed => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = t => { t = clamp(t); return t * t * (3 - 2 * t); };
  const radii = { tower: 110, isle: 170, coil: 150, elder: 62, ruins: 220 };
  const kinds = Object.keys(radii);

  // ---- what every kind is built with ----
  function kit(T, seed, hook) {
    const group = new T.Group(), made = [], rnd = rng(seed * 7919 + 17), tone = new T.Color(), cache = new Map();
    const rgb = h => { if (Array.isArray(h)) return h; let v = cache.get(h); if (!v) { tone.set(h); v = [tone.r, tone.g, tone.b]; cache.set(h, v); } return v; };
    const mixc = (a, b, t) => { a = rgb(a); b = rgb(b); return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]; };
    const wrap = (kind, m) => { if (hook) { const r = hook(kind, m); if (r && r.isMaterial) m = r; } made.push(m); return m; };
    // Still and moving meshes never share a material: the stroke engine softens still geometry and changes its material.
    const lit = (kind, o = {}) => wrap(kind, new T.MeshLambertMaterial({ color: '#ffffff', vertexColors: true, flatShading: true, side: T.DoubleSide, ...o }));
    const glow = (o = {}) => wrap('glow', new T.MeshBasicMaterial({ color: '#ffffff', vertexColors: true, side: T.DoubleSide, ...o }));
    const fx = (color, opacity) => wrap('fx', new T.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: T.DoubleSide }));

    const mesh = (geo, mat, parent = group, shadow = true) => { made.push(geo); const m = new T.Mesh(geo, mat); m.castShadow = shadow; parent.add(m); return m; };

    // Many cut pieces, each its own colour, gathered into one still mesh.
    const bag = () => {
      const pos = [], col = [], v = new T.Vector3(), m4 = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), P = new T.Vector3(), S = new T.Vector3();
      const api = {
        lo: -Infinity, hi: Infinity,
        add(geometry, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1, vary = .08) {
          const g = geometry.index ? geometry.toNonIndexed() : geometry, p = g.attributes.position, c = rgb(color);
          m4.compose(P.set(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), typeof s === 'number' ? S.set(s, s, s) : S.set(s[0], s[1], s[2]));
          let f = 1;
          for (let i = 0; i < p.count; i++) {
            if (i % 3 === 0) f = 1 + (rnd() - .5) * 2 * vary;
            v.fromBufferAttribute(p, i).applyMatrix4(m4); pos.push(v.x, clamp(v.y, api.lo, api.hi), v.z); col.push(c[0] * f, c[1] * f, c[2] * f);
          }
          if (g !== geometry) g.dispose(); geometry.dispose();
          return api;
        },
        tri(a, b, c, color) { const k = rgb(color), f = 1 + (rnd() - .5) * .14; for (const p of [a, b, c]) { pos.push(p[0], p[1], p[2]); col.push(k[0] * f, k[1] * f, k[2] * f); } return api; },
        mesh(mat, parent, shadow) {
          const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); g.computeBoundingSphere();
          return mesh(g, mat, parent, shadow);
        },
      };
      return api;
    };

    // A lump: corners pushed in or out. Corners that coincide move together, so no cracks open.
    const rock = (r, rough = .22, detail = 1) => {
      const g = new T.IcosahedronGeometry(r, detail), p = g.attributes.position, s = rnd() * 100;
      for (let i = 0; i < p.count; i++) { const h = Math.sin(Math.round(p.getX(i) / r * 500) * 12.9898 + Math.round(p.getY(i) / r * 500) * 78.233 + Math.round(p.getZ(i) / r * 500) * 37.719 + s) * 43758.5453, k = 1 + (h - Math.floor(h) - .5) * 2 * rough; p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); }
      return g;
    };
    const box = (w, h, d) => new T.BoxGeometry(w, h, d);
    const cyl = (r0, r1, h, n = 8) => new T.CylinderGeometry(r0, r1, h, n, 1);
    const cone = (r, h, n = 5) => new T.ConeGeometry(r, h, n, 1);

    // A straight limb between two points, thick at the first.
    const up = new T.Vector3(0, 1, 0), dir = new T.Vector3(), qq = new T.Quaternion(), eu = new T.Euler();
    const limb = (b, a, c, r0, r1, color, n = 5) => {
      dir.set(c[0] - a[0], c[1] - a[1], c[2] - a[2]); const len = dir.length();
      eu.setFromQuaternion(qq.setFromUnitVectors(up, dir.normalize()));
      b.add(cyl(r1, r0, len, n), color, (a[0] + c[0]) / 2, (a[1] + c[1]) / 2, (a[2] + c[2]) / 2, eu.x, eu.y, eu.z);
    };

    // Bending bodies (arms, serpent, neck): all of them in one mesh whose corners are moved in place.
    // spec: { n rings, k sides, radius(u), color(u, facing) facing 1 = the in side, sucker: every nth ring, fin(u) height }
    const ropes = (specs, mat) => {
      const pos = [], col = [], index = [], list = [];
      const push = c => { col.push(c[0], c[1], c[2]); pos.push(0, 0, 0); return pos.length / 3 - 1; };
      for (const sp of specs) {
        const n = sp.n, k = sp.k, r = { n, k, pts: new Float32Array((n + 1) * 3), inn: new Float32Array(3), rad: new Float32Array(n + 1), base: 0, cups: [], fins: [], A: new Float32Array((n + 1) * 3), B: new Float32Array((n + 1) * 3), scale: 1 };
        r.base = pos.length / 3;
        for (let i = 0; i <= n; i++) { const u = i / n; r.rad[i] = sp.radius(u); for (let j = 0; j < k; j++) { const f = 1 + (rnd() - .5) * .12, c = sp.color(u, Math.cos(j / k * TAU), i); push([c[0] * f, c[1] * f, c[2] * f]); } }
        for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) { const a = r.base + i * k + j, b = r.base + i * k + (j + 1) % k, c = a + k, d = b + k; index.push(a, c, b, b, c, d); }
        if (sp.sucker) for (let i = 2; i < n - 1; i += sp.sucker) for (const side of [-.42, .42]) {
          const u = i / n, mid = push(rgb(sp.cupDeep)), first = mid + 1;
          for (let j = 0; j < 6; j++) push(rgb(sp.cup));
          for (let j = 0; j < 6; j++) index.push(mid, first + j, first + (j + 1) % 6);
          r.cups.push({ i, at: mid, side, u });
        }
        if (sp.fin) for (let i = 1; i < n - 1; i += 2) {
          const at = push(rgb(sp.finRoot)); push(rgb(sp.finRoot)); push(rgb(sp.finTip));
          index.push(at, at + 1, at + 2); r.fins.push({ i, at, h: sp.fin(i / n) });
        }
        list.push(r);
      }
      const g = new T.BufferGeometry(), P = new T.Float32BufferAttribute(pos, 3), N = new Float32Array(pos.length);
      for (let i = 1; i < N.length; i += 3) N[i] = 1;   // unused by flat shading, but shadows want something sane
      P.setUsage(T.DynamicDrawUsage); g.setAttribute('position', P); g.setAttribute('normal', new T.BufferAttribute(N, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.setIndex(index);
      g.boundingSphere = new T.Sphere(new T.Vector3(0, 40, 0), 330);
      const m = mesh(g, mat), a = P.array;
      const put = (v, x, y, z) => { a[v * 3] = x; a[v * 3 + 1] = y; a[v * 3 + 2] = z; };
      const cos = [], sin = [];
      list.mesh = m;
      // Skin every rope from its points. inn(x, y, z) of each rope is the way its belly or suckers face.
      list.skin = () => {
        for (const r of list) {
          const { n, k, pts, inn, A, B } = r;
          for (let i = 0; i <= n; i++) {
            const i0 = i > 0 ? i - 1 : 0, i1 = i < n ? i + 1 : n;
            let tx = pts[i1 * 3] - pts[i0 * 3], ty = pts[i1 * 3 + 1] - pts[i0 * 3 + 1], tz = pts[i1 * 3 + 2] - pts[i0 * 3 + 2], l = Math.hypot(tx, ty, tz) || 1; tx /= l; ty /= l; tz /= l;
            const d = inn[0] * tx + inn[1] * ty + inn[2] * tz;
            let ax = inn[0] - tx * d, ay = inn[1] - ty * d, az = inn[2] - tz * d; l = Math.hypot(ax, ay, az);
            if (l < 1e-4) { ax = -tz; ay = 0; az = tx; l = Math.hypot(ax, az); if (l < 1e-4) { ax = 1; az = 0; l = 1; } }
            ax /= l; ay /= l; az /= l;
            const bx = ty * az - tz * ay, by = tz * ax - tx * az, bz = tx * ay - ty * ax, rad = r.rad[i] * r.scale;
            A[i * 3] = ax; A[i * 3 + 1] = ay; A[i * 3 + 2] = az; B[i * 3] = bx; B[i * 3 + 1] = by; B[i * 3 + 2] = bz;
            if (!cos[k]) { cos[k] = []; sin[k] = []; for (let j = 0; j < k; j++) { cos[k][j] = Math.cos(j / k * TAU); sin[k][j] = Math.sin(j / k * TAU); } }
            for (let j = 0; j < k; j++) { const c = cos[k][j] * rad, s = sin[k][j] * rad; put(r.base + i * k + j, pts[i * 3] + ax * c + bx * s, pts[i * 3 + 1] + ay * c + by * s, pts[i * 3 + 2] + az * c + bz * s); }
          }
          for (const cup of r.cups) {
            const o = cup.i * 3, rad = r.rad[cup.i] * r.scale, ca = Math.cos(cup.side), sa = Math.sin(cup.side);
            const ox = A[o] * ca + B[o] * sa, oy = A[o + 1] * ca + B[o + 1] * sa, oz = A[o + 2] * ca + B[o + 2] * sa;   // outward
            const vx = B[o] * ca - A[o] * sa, vy = B[o + 1] * ca - A[o + 1] * sa, vz = B[o + 2] * ca - A[o + 2] * sa;  // across
            const wx = oy * vz - oz * vy, wy = oz * vx - ox * vz, wz = ox * vy - oy * vx;                             // along
            const cx = pts[o] + ox * rad * 1.04, cy = pts[o + 1] + oy * rad * 1.04, cz = pts[o + 2] + oz * rad * 1.04, s = rad * .36;
            put(cup.at, cx, cy, cz);
            for (let j = 0; j < 6; j++) { const c = Math.cos(j / 6 * TAU) * s, q = Math.sin(j / 6 * TAU) * s; put(cup.at + 1 + j, cx + vx * c + wx * q + ox * rad * .16, cy + vy * c + wy * q + oy * rad * .16, cz + vz * c + wz * q + oz * rad * .16); }
          }
          for (const f of r.fins) {
            // A blade on the back (away from the belly), swept toward the tail of the path's start.
            const o = f.i * 3, p = o + 3, rad = r.rad[f.i] * r.scale * .9, h = f.h * r.scale;
            put(f.at, pts[o] - A[o] * rad, pts[o + 1] - A[o + 1] * rad, pts[o + 2] - A[o + 2] * rad);
            put(f.at + 1, pts[p + 3] - A[p] * rad, pts[p + 4] - A[p + 1] * rad, pts[p + 5] - A[p + 2] * rad);
            put(f.at + 2, pts[o] * 1.5 - pts[p] * .5 - A[o] * (rad + h), pts[o + 1] * 1.5 - pts[p + 1] * .5 - A[o + 1] * (rad + h), pts[o + 2] * 1.5 - pts[p + 2] * .5 - A[o + 2] * (rad + h));
          }
        }
        P.needsUpdate = true;
      };
      return list;
    };

    // Broken white water: a ring of ragged flecks, unit radius; place and scale it.
    const collar = (mat, x = 0, z = 0, r = 1, n = 30) => {
      const out = [];
      for (let i = 0; i < n; i++) {
        const a = i / n * TAU + rnd() * .15, b = a + TAU / n * (.5 + rnd() * .8), r0 = .9 + rnd() * .12, r1 = r0 + .05 + rnd() * .13, am = (a + b) / 2;
        out.push(Math.cos(a) * r0, 0, Math.sin(a) * r0, Math.cos(am) * r1, 0, Math.sin(am) * r1, Math.cos(b) * r0, 0, Math.sin(b) * r0);
      }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(out, 3));
      const m = mesh(g, mat, group, false); m.position.set(x, .7, z); m.scale.set(r, 1, r); m.renderOrder = 2; return m;
    };

    const dispose = () => { for (const m of made) m.dispose?.(); group.removeFromParent(); };
    return { T, group, rnd, rgb, mixc, lit, glow, fx, mesh, bag, rock, box, cyl, cone, limb, ropes, collar, dispose };
  }

  // ---- 1. the tower: a sea light on a rock, and what holds it ----
  function tower(K) {
    const { group, rnd, mixc, bag, rock, box, cyl, cone } = K;
    const stone = bag(), lamps = bag();
    for (let i = 0; i < 16; i++) { const a = i / 16 * TAU + rnd() * .3, d = 24 + rnd() * 24; stone.add(rock(14 + rnd() * 14, .3), i % 3 ? '#343a41' : '#464b4c', Math.cos(a) * d, -12 + rnd() * 16, Math.sin(a) * d, rnd(), rnd() * 6, 0, [1, .8, 1]); }
    stone.add(rock(46, .14), '#2e343b', 0, -20, 0, 0, 0, 0, [1.1, .8, 1.1]);
    const wall = y => lerp(31, 21, clamp((y - 12) / 156));
    for (let i = 0; i < 12; i++) { const y = 12 + i * 13; stone.add(cyl(wall(y + 13), wall(y), 13.2, 10), i % 4 === 3 ? '#565760' : mixc('#2f343e', '#454750', rnd()), 0, y + 6.5, 0, 0, (i % 2) * .31, 0, 1, .12); }
    for (let i = 0; i < 46; i++) { const y = 20 + rnd() * 138, a = rnd() * TAU, r = wall(y) + .3; stone.add(box(2.5, 4 + rnd() * 3, 7 + rnd() * 6), mixc('#3b404a', '#62626a', rnd()), Math.cos(a) * r, y, Math.sin(a) * r, 0, -a, 0); }
    // Gallery, lamp room, roof.
    stone.add(cyl(30, 23, 7, 10), '#4a4b54', 0, 170, 0);
    for (let i = 0; i < 14; i++) { const a = i / 14 * TAU; stone.add(box(2.4, 8, 2.4), '#2b2f37', Math.cos(a) * 28, 177, Math.sin(a) * 28, 0, -a, 0); stone.add(box(1.6, 1.6, 13), '#2b2f37', Math.cos(a + TAU / 28) * 27.5, 181, Math.sin(a + TAU / 28) * 27.5, 0, -a - TAU / 28, 0); }
    lamps.add(cyl(15, 15, 17, 8), '#ffb347', 0, 182.5, 0, 0, 0, 0, 1, .12);
    for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + PI / 8; stone.add(box(2.6, 19, 2.6), '#232730', Math.cos(a) * 15.4, 183, Math.sin(a) * 15.4, 0, -a, 0); }
    stone.add(cyl(20, 20, 3, 8), '#232730', 0, 192.5, 0).add(cone(23, 24, 8), '#3a2f36', 0, 206, 0).add(box(1.4, 12, 1.4), '#232730', 0, 222, 0);
    // Windows and the door.
    for (const [y, a] of [[38, .2], [62, 2.3], [88, -.7], [104, 3.6], [132, 1.1], [150, -2.2], [72, -1.9]]) {
      const r = wall(y) + .9; lamps.add(box(2, 11, 6.5), '#ffa63a', Math.cos(a) * r, y, Math.sin(a) * r, 0, -a, 0, 1, .18);
      stone.add(box(3.6, 2.4, 10), '#60606a', Math.cos(a) * r, y + 7, Math.sin(a) * r, 0, -a, 0);
    }
    stone.add(box(4, 22, 13), '#1b1612', wall(26) - .5, 26, 0);
    // The crane: a beam that snapped, its brace, and splinters.
    K.limb(stone, [-18, 126, 8], [-70, 142, 30], 4.2, 3.4, '#5a4330', 4);
    K.limb(stone, [-22, 98, 9], [-52, 135, 22], 2.8, 2.2, '#4a3727', 4);
    for (let i = 0; i < 4; i++) K.limb(stone, [-69, 141 + i, 29 + i], [-78 - rnd() * 10, 137 + rnd() * 10, 32 + rnd() * 6], 1.6, .1, '#8a6a47', 3);
    stone.mesh(K.lit('stone'));
    const lampMesh = lamps.mesh(K.glow(), group, false);
    const hook = new K.T.Group(); hook.position.set(-64, 139, 27.5); group.add(hook);
    const iron = bag(); iron.add(cyl(.6, .6, 48, 4), '#7a6a50', 0, -24, 0).add(box(5, 6, 5), '#24262b', 0, -50, 0).add(new K.T.TorusGeometry(6, 1.6, 4, 9, PI * 1.45), '#30333a', 0, -58, 0, 0, 0, PI * .95); iron.mesh(K.lit('stone'), hook);

    // Arms: three that wind round the tower, three free.
    const flesh = (u, f) => mixc(mixc('#8d6f8c', '#c3a4b6', u * .7 + .1), '#e6d2d2', clamp(f, 0, 1) * .75);
    const specs = [];
    for (let i = 0; i < 6; i++) specs.push({ n: i < 3 ? 40 : 26, k: 8, radius: u => (i < 3 ? 12 : 10.5) * Math.pow(1 - u, .75) + .7, color: flesh, sucker: 2, cup: '#efd9d6', cupDeep: '#9a6878' });
    const arms = K.ropes(specs, K.lit('body'));
    const foam = K.fx('#eefaf8', .7), ring = K.collar(foam, 0, 0, 62, 46), rings = arms.map(() => K.collar(foam, 0, 0, 14, 16));
    const phase = arms.map(() => rnd() * TAU);

    return (dt, s, a) => {
      const t = s.time, live = a.live, hit = a.strike;
      arms.forEach((r, i) => {
        const P = r.pts, n = r.n, ph = phase[i];
        let cross = false; rings[i].visible = false;
        for (let j = 0; j <= n; j++) {
          const u = j / n; let x, y, z;
          if (i < 3) {
            const w = smooth(live * 1.7 - u * .7), wind = (i * TAU / 3) + u * TAU * 1.25 + Math.sin(t * .5 + ph) * .12;
            const rr = lerp(66 + Math.sin(u * 7 + t * .8 + ph) * 5, lerp(48, 27, smooth(u * 2.4)) + Math.sin(u * 9 - t * 1.6 + ph) * 2.2, w);
            const tip = smooth((u - .82) / .18);
            const hy = -34 + tip * (i === 1 ? 26 : 42) + Math.sin(t * 1.3 + ph + u * 9) * 5 * tip;
            const cy = -16 + u * (100 + i * 22) + Math.sin(t * 1.1 + ph + u * 5) * 2.5;
            const curl = tip * (1 - w) * 2.2;
            x = Math.cos(wind + curl) * rr; z = Math.sin(wind + curl) * rr; y = lerp(hy, cy, w);
          } else {
            const w = smooth(live * 1.5 - .2), base = (i - 3) * TAU / 3 + .5;
            let ang = base + Math.sin(t * .6 + ph) * .2 * u, out = 58 + u * u * 62 + Math.sin(u * 5 - t * 1.7 + ph) * 11 * u;
            let h = -30 + Math.sin(u * PI * .72) * (96 + (i - 3) * 14) + Math.sin(u * 6 - t * 2.1 + ph) * 8 * u - smooth((u - .7) / .3) * 24;
            const e = hit * w;
            if (e !== 0) {
              if (a.move === 'slam') { out += e * u * 70; h += e < 0 ? -e * u * 70 : -e * u * u * (h + 6); }
              else if (a.move === 'sweep' || a.move === 'whirl' || a.move === 'ring') ang += e * u * (a.move === 'sweep' ? 1.8 : 2.8);
              else if (a.move === 'rain' || a.move === 'spit') { h += Math.abs(e) * u * 55 + Math.sin(t * 22 + u * 8) * 6 * u; out -= Math.abs(e) * u * 24; }
              else { ang -= Math.atan2(Math.sin(ang), Math.cos(ang)) * clamp(Math.abs(e)) * u * .85; out += e * u * 65; h -= Math.max(0, e) * u * 30; }
            }
            const tip = smooth((u - .8) / .2), hy = -38 + (i === 3 ? tip * (44 + Math.sin(t * 1.1 + u * 11) * 6) : 0);
            x = Math.cos(ang) * out; z = Math.sin(ang) * out; y = lerp(hy, h * (.72 + .28 * a.hp), w);
          }
          P[j * 3] = x; P[j * 3 + 1] = y; P[j * 3 + 2] = z;
          if (!cross && j && (P[j * 3 - 2] < 0) !== (y < 0)) { cross = true; const m = rings[i]; m.visible = true; m.position.set(x, .8, z); const sz = r.rad[j] * (1.7 + Math.sin(t * 3 + ph) * .15) + 2; m.scale.set(sz, 1, sz); m.rotation.y = t * .3 + ph; }
        }
        // Suckers show on the lower, outer flank.
        const mid = (n >> 1) * 3, l = Math.hypot(P[mid], P[mid + 2]) || 1;
        r.inn[0] = P[mid] / l * .7; r.inn[1] = -.7; r.inn[2] = P[mid + 2] / l * .7;
      });
      arms.skin();
      const pulse = 62 + Math.sin(t * 1.7) * 2 + live * 8; ring.scale.set(pulse, 1, pulse); ring.rotation.y = Math.sin(t * .4) * .2;
      foam.opacity = .3 + live * .5;
      hook.rotation.z = Math.sin(t * .9) * (.07 + live * .2) + hit * .25; hook.rotation.x = Math.sin(t * .67) * .08;
      lampMesh.material.color.setScalar(1 - a.down * .5 + Math.sin(t * 5.3) * .04);
    };
  }

  // ---- 2. the isle: a wooded islet that is the back of a whale ----
  function isle(K) {
    const { T, group, rnd, mixc, rgb, bag, rock, box, cyl, cone } = K;
    const rise = new T.Group(); group.add(rise);
    const land = bag();
    // Crescent of sand, open toward +z.
    for (let i = 0; i < 26; i++) { const a = PI * .55 + i / 25 * PI * 1.9, w = Math.sin(i / 25 * PI) * .7 + .3; land.add(rock(17 * w + 5, .15), mixc('#e2cf9a', '#c9ad78', rnd()), Math.cos(a) * 92 - 6, -1.5, Math.sin(a) * 36, 0, rnd() * 6, 0, [1.3, .3, 1]); }
    land.add(rock(50, .14), '#57684a', -10, -10, -4, 0, 0, 0, [1.7, .38, .78]);
    for (let i = 0; i < 46; i++) {
      const x = -90 + rnd() * 140, z = -34 + rnd() * 52, edge = 1 - Math.hypot((x + 18) / 95, (z + 6) / 46); if (edge < 0) continue;
      const h = 8 + edge * 20 + rnd() * 8, r = 8 + rnd() * 8 + edge * 5;
      if (i % 3 === 0) K.limb(land, [x, 3, z], [x + rnd() * 4 - 2, h, z + rnd() * 4 - 2], 2.4, 1.4, '#5d4a33', 4);
      land.add(rock(r, .24), ['#2f6b3c', '#3f8146', '#255536', '#5c9448'][(rnd() * 4) | 0], x, h, z, rnd(), rnd() * 6, 0, [1, .72, 1]);
    }
    for (let i = 0; i < 9; i++) land.add(rock(4 + rnd() * 7, .35), '#77776d', -100 + rnd() * 180, 0, (rnd() > .5 ? 26 : -34) + rnd() * 12);
    // Two chimney spouts of stacked stone.
    const spouts = [[52, -9], [68, 10]];
    for (const [x, z] of spouts) {
      for (let j = 0; j < 4; j++) land.add(cyl(8 - j * .8, 9.4 - j * .8, 7, 7), mixc('#8a867a', '#5f5d57', rnd()), x, 2 + j * 6.6, z, 0, rnd() * 6, 0, 1, .14);
      land.add(new T.TorusGeometry(5.6, 1.8, 4, 8), '#44423e', x, 26, z, PI / 2).add(cyl(4.6, 4.6, 1, 7), '#14100e', x, 25.6, z);
    }
    land.mesh(K.lit('stone'), rise);

    // The body below: rings from tail stock (-x) to snout (+x). [x, half width, top, bottom]
    const rows = [[-150, 7, -22, -36], [-122, 14, -20, -48], [-84, 34, -13, -68], [-35, 54, -8, -82], [25, 58, -7, -84], [78, 50, -8, -76], [112, 40, -9, -64], [142, 27, -10, -50], [166, 9, -18, -36]];
    const N = 12, hide = bag();
    const ringAt = ([x, w, top, bot]) => { const out = [], mid = (top + bot) / 2, h = (top - bot) / 2; for (let j = 0; j < N; j++) { const a = j / N * TAU; out.push([x, mid + Math.cos(a) * h, Math.sin(a) * w]); } return out; };
    let prev = ringAt(rows[0]);
    for (let i = 1; i < rows.length; i++) {
      const cur = ringAt(rows[i]);
      for (let j = 0; j < N; j++) {
        const k = (j + 1) % N, a = (j + .5) / N * TAU, c = Math.cos(a), tone = c < -.45 ? (j % 2 ? '#8fa0a6' : '#a9b7ba') : c > .5 ? '#1d3040' : '#2b4357';
        hide.tri(prev[j], cur[j], prev[k], tone); hide.tri(prev[k], cur[j], cur[k], tone);
      }
      if (i === rows.length - 1) for (let j = 0; j < N; j++) hide.tri([172, -27, 0], cur[(j + 1) % N], cur[j], '#2b4357');
      prev = cur;
    }
    for (let i = 0; i < 34; i++) { const x = 60 + rnd() * 100, side = rnd() > .5 ? 1 : -1; hide.add(rock(1.5 + rnd() * 2, .3, 0), '#c8c6b4', x, -16 - rnd() * 14, side * (x < 112 ? lerp(52, 39, (x - 60) / 52) : lerp(39, 14, (x - 112) / 50))); }
    hide.mesh(K.lit('body'), rise);

    const skin = K.lit('body');
    const fluke = new T.Group(); fluke.position.set(-146, -28, 0); rise.add(fluke);
    const tail = bag();
    for (const s of [1, -1]) {
      tail.tri([6, 0, 7 * s], [-26, 1, 62 * s], [-22, 0, 6 * s], '#2b4357').tri([6, 0, 7 * s], [-6, 3, 36 * s], [-26, 1, 62 * s], '#1d3040');
      tail.tri([6, 0, 0], [6, 0, 7 * s], [-22, 0, 6 * s], '#1d3040').tri([6, 0, 0], [-22, 0, 6 * s], [-16, 0, 0], '#2b4357');
    }
    tail.mesh(skin, fluke);
    const fins = [1, -1].map(s => {
      const f = new T.Group(); f.position.set(58, -46, 46 * s); rise.add(f);
      const b = bag(); b.tri([16, 0, 0], [-4, -6, 34 * s], [-16, 0, 0], '#2b4357').tri([16, 0, 0], [-34, -14, 62 * s], [-4, -6, 34 * s], '#8fa0a6').tri([-4, -6, 34 * s], [-34, -14, 62 * s], [-16, 0, 0], '#1d3040'); b.mesh(skin, f);
      return f;
    });
    // Eyes: small, dark, heavy lidded.
    const eyes = [1, -1].map(s => {
      const e = new T.Group(); e.position.set(130, -16, 33.5 * s); e.rotation.y = -s * .32; rise.add(e);
      const b = bag(); b.add(rock(5.4, .04), '#e9d9a4', 0, 0, 0, 0, 0, 0, [1.25, .75, .5]).add(rock(2.7, .02), '#0d1116', 1, 0, 2.3 * s, 0, 0, 0, [1, 1.1, .5]); b.mesh(K.glow(), e, false);
      const l = bag(); l.add(box(15, 3.6, 5), '#1d3040', 0, 5, .5 * s, 0, 0, -.1).add(box(12, 2.6, 4), '#2b4357', 0, -4.6, .3 * s); l.mesh(skin, e);
      return e;
    });
    // Blown spray: a fixed pool of droplets.
    const COUNT = 70, drop = new T.TetrahedronGeometry(1), spray = new T.InstancedMesh(drop, K.fx('#f2fbff', .72), COUNT);
    spray.frustumCulled = false; spray.instanceMatrix.setUsage(T.DynamicDrawUsage); rise.add(spray);
    const seeds = Array.from({ length: COUNT }, (_, i) => ({ o: spouts[i % 2], off: rnd(), a: rnd() * TAU, v: rnd(), s: rnd() }));
    const m4 = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), p = new T.Vector3(), sc = new T.Vector3();
    const foam = K.fx('#eefaf8', .6), wash = K.collar(foam, 0, 0, 1, 70);
    let beat = 0;

    return (dt, s, a) => {
      const t = s.time, live = a.live, hit = a.strike;
      beat += dt * (live * (1.6 + Math.abs(s.speed || 0) * .01) + Math.abs(hit) * 3);
      rise.position.y = live * 17 + Math.sin(t * .8) * .8 * (.3 + live) - a.down * 8;
      rise.rotation.z = live * .03 + (a.move === 'slam' || a.move === 'charge' ? hit * .06 : 0);
      rise.rotation.x = Math.sin(t * .6) * .012 * live + (a.move === 'whirl' || a.move === 'sweep' ? hit * .05 : 0);
      fluke.rotation.z = Math.sin(beat * 1.5) * .5 * live - hit * (a.move === 'slam' || a.move === 'sweep' ? .7 : .2);
      fluke.position.y = -28 + Math.sin(beat * 1.5 - 1) * 9 * live;
      fins.forEach((f, i) => { f.rotation.x = (i ? -1 : 1) * Math.sin(beat * 1.2) * .28 * live; });
      for (const eye of eyes) { eye.visible = live > .04; eye.scale.y = clamp(smooth((live - .25) / .5) * (1 - a.down * .85), .06, 1); }
      const blow = smooth((live - .3) / .5) * (1 - a.down), burst = a.move === 'spit' || a.move === 'rain' ? Math.abs(hit) : 0;
      spray.visible = blow > .02;
      if (spray.visible) {
        for (let i = 0; i < COUNT; i++) {
          const d = seeds[i], age = (t * .55 + d.off) % 1, puff = smooth(Math.sin((t * .9 + (d.o === spouts[1] ? 2 : 0))) * 1.5 + .5);
          const h = 26 + age * (92 + burst * 80) * (.6 + d.v * .5) - age * age * 62, w = 2 + age * (20 + d.v * 16);
          p.set(d.o[0] + Math.cos(d.a) * w, h, d.o[1] + Math.sin(d.a) * w);
          sc.setScalar(blow * (1.2 + d.s * 2.6) * Math.sin(age * PI) * Math.max(puff, burst));
          spray.setMatrixAt(i, m4.compose(p, q.setFromEuler(e.set(d.a + t, d.v * 6, 0)), sc));
        }
        spray.instanceMatrix.needsUpdate = true;
      }
      const w = 1 + Math.sin(t * 1.4) * .02; wash.scale.set(112 * w + live * 30, 1, 50 * w + live * 18); wash.position.set(-6 + live * 14, .7, 0);
      foam.opacity = .22 + live * .5;
    };
  }

  // ---- 3. the coil: a red serpent lying among black rocks ----
  function coil(K) {
    const { T, group, rnd, mixc, bag, rock, box, cone } = K;
    const reef = bag();
    for (let i = 0; i < 20; i++) {
      const a = i / 20 * TAU + rnd() * .4, d = 82 + rnd() * 62, r = 10 + rnd() * 18;
      if (Math.cos(a) * d > 65 && Math.abs(Math.sin(a) * d) < 55) continue;
      reef.add(rock(r, .35), mixc('#1c2126', '#383c3e', rnd()), Math.cos(a) * d, -10 - rnd() * 8, Math.sin(a) * d, rnd(), rnd() * 6, rnd() * .5, [1, 1.2 + rnd() * .9, 1]);
    }
    for (let i = 0; i < 6; i++) {
      const a = rnd() * TAU, d = 100 + rnd() * 40, x = Math.cos(a) * d, z = Math.sin(a) * d, top = [x + rnd() * 30 - 15, 26 + rnd() * 34, z + rnd() * 30 - 15];
      K.limb(reef, [x, -14, z], top, 4.5, 1.2, '#3c332b', 5);
      for (let j = 0; j < 3; j++) { const u = .4 + j * .2, at = [lerp(x, top[0], u), lerp(-14, top[1], u), lerp(z, top[2], u)]; K.limb(reef, at, [at[0] + rnd() * 30 - 15, at[1] + 4 + rnd() * 14, at[2] + rnd() * 30 - 15], 1.8, .2, '#4a3f34', 4); }
    }
    reef.mesh(K.lit('stone'));

    const red = (u, f, i) => f > .55 ? mixc('#c9785a', '#d99a72', i % 2) : mixc('#6e0d18', '#9c1a20', (i % 4 === 0 ? 1 : .25) + u * .2);
    const body = K.ropes([
      { n: 96, k: 8, radius: u => 3 + 13.5 * Math.pow(Math.sin(PI * (u * .86 + .02)), .6), color: red, fin: u => 4 + Math.sin(u * PI) * 9, finRoot: '#4a0a12', finTip: '#e06a3a' },
      { n: 30, k: 8, radius: u => lerp(15.5, 9.5, smooth(u)), color: red, fin: () => 11, finRoot: '#4a0a12', finTip: '#e06a3a' },
    ], K.lit('body'));
    const [loops, neck] = body;

    const head = new T.Group(); group.add(head);
    const skull = bag(), bone = K.lit('body');
    skull.add(rock(13, .12), '#8d141d', 0, 1, 0, 0, 0, 0, [1.25, .85, 1]);
    skull.add(cone(10, 30, 6), '#9c1a20', 22, 1.5, 0, 0, 0, -PI / 2, [.62, 1, 1]);
    for (const s of [1, -1]) {
      skull.add(box(18, 4, 5), '#4a0a12', 6, 8, 8.5 * s, 0, s * .2, -.14);
      for (let i = 0; i < 5; i++) skull.add(cone(1.4, 6 - i * .5, 4), '#efe6d2', 14 + i * 5, -5 + i * .5, (6.6 - i * 1.1) * s, PI);
      // Horn fronds swept back: long blades fanned from the brow and jaw hinge.
      for (let i = 0; i < 5; i++) {
        const y = 9 - i * 4.6, len = 46 - i * 5, z = (9 + i * 1.2) * s;
        const tip = [-len, y + 24 - i * 7, z + (10 + i * 3.5) * s], knee = [-len * .45, y + 13 - i * 3, z + 6 * s];
        skull.tri([2, y + 3, z], knee, [-6, y - 3, z], '#8d141d').tri([2, y + 3, z], tip, knee, i % 2 ? '#e06a3a' : '#c23a28').tri([-6, y - 3, z], knee, tip, '#5c0c16');
      }
    }
    skull.mesh(bone, head);
    const jaw = new T.Group(); jaw.position.set(2, -6, 0); head.add(jaw);
    const lower = bag();
    lower.add(cone(8, 34, 5), '#c9785a', 17, -2, 0, 0, 0, -PI / 2, [.42, 1, 1]);
    for (const s of [1, -1]) for (let i = 0; i < 4; i++) lower.add(cone(1.2, 5, 4), '#efe6d2', 13 + i * 5.5, 1.5, (5.2 - i * 1) * s);
    lower.mesh(bone, jaw);
    const gaze = bag();
    for (const s of [1, -1]) gaze.add(rock(3, .03), '#dff7ee', 10, 4.5, 10.6 * s, 0, 0, 0, [1.3, .75, .6]).add(box(1, 3.4, 1), '#17303a', 11, 4.5, 12.4 * s);
    const eyes = gaze.mesh(K.glow(), head, false);

    const foam = K.fx('#e8f6f4', .55), rings = [0, 1, 2, 3, 4, 5].map(i => { const a = i / 6 * TAU + rnd(); return K.collar(foam, Math.cos(a) * (38 + rnd() * 40), Math.sin(a) * (38 + rnd() * 40), 13 + rnd() * 9, 16); });
    const throat = K.collar(foam, 0, 0, 24, 24);
    const bez = (a, b, c, d, u) => { const v = 1 - u; return a * v * v * v + 3 * b * v * v * u + 3 * c * v * u * u + d * u * u * u; };
    let slide = 0;

    return (dt, s, a) => {
      const t = s.time, live = a.live, hit = a.strike;
      slide += dt * (.16 + live * .5 + Math.abs(hit));
      const L = loops.pts;
      for (let j = 0; j <= loops.n; j++) {
        // Two and a half loops, the far end sinking away as the tail; the humps travel along the body.
        const u = j / loops.n, ang = PI + u * TAU * 2.5 + Math.sin(slide * .4) * .08;
        const rr = 74 - 24 * Math.sin(u * PI * 1.6) + Math.sin(u * 17 + slide) * 6 + (a.move === 'ring' || a.move === 'whirl' ? Math.abs(hit) * 26 : 0);
        const hump = Math.sin(u * TAU * 7 - slide * 2.2);
        L[j * 3] = Math.cos(ang) * rr - 6; L[j * 3 + 2] = Math.sin(ang) * rr * .9;
        L[j * 3 + 1] = -13 + hump * (15 + live * 7) - smooth((u - .8) / .2) * 24 + smooth((.08 - u) / .08) * -6 - a.down * 3;
      }
      loops.inn[0] = 0; loops.inn[1] = -1; loops.inn[2] = 0;
      // The neck rises from where the loops begin (-x side) to the head.
      const reach = a.move === 'charge' || a.move === 'slam' || a.move === 'spit' || a.move === null || a.move === 'sweep' ? hit : hit * .35;
      const lunge = Math.max(0, reach), back = Math.max(0, -reach), high = a.move === 'slam' ? back * 24 : 0;
      const sway = Math.sin(t * 1.15) * 16 * live + (a.move === 'sweep' ? hit * 70 : 0);
      const up = smooth(live * 1.15 - .08);
      const ex = lerp(-20, 34 + lunge * 78 - back * 30, up), ey = lerp(-34, 156 - lunge * 118 + high + Math.sin(t * 1.7) * 4, up), ez = sway;
      const sx = L[0], sy = L[1], sz = L[2];
      const c1x = sx + 16, c1y = lerp(-30, 76 - lunge * 20, up), c1z = sz * .5 - sway * .7;
      const c2x = ex - 62 + lunge * 20, c2y = lerp(-34, ey + 24 + lunge * 46, up), c2z = sway * 1.2;
      const M = neck.pts;
      for (let j = 0; j <= neck.n; j++) { const u = j / neck.n; M[j * 3] = bez(sx, c1x, c2x, ex, u); M[j * 3 + 1] = bez(sy, c1y, c2y, ey, u); M[j * 3 + 2] = bez(sz, c1z, c2z, ez, u); }
      neck.inn[0] = 1; neck.inn[1] = -.55; neck.inn[2] = 0;
      body.skin();
      const dx = ex - c2x, dy = ey - c2y, dz = ez - c2z, flat = Math.hypot(dx, dz);
      head.position.set(ex, ey, ez);
      head.rotation.set(0, Math.atan2(-dz, dx) * .7, clamp(Math.atan2(dy, flat), -.6, .5), 'YZX');
      head.visible = ey > -30;
      jaw.rotation.z = -(.06 + live * .14 + Math.sin(t * 2.2) * .03 + Math.abs(reach) * .6);
      eyes.visible = live > .08 && a.down < .7;
      for (let i = 0; i < rings.length; i++) { const k = rings[i], z = 1 + Math.sin(t * 1.9 + i * 2) * .12; k.scale.x = k.scale.z = (13 + i * 1.5) * z; k.rotation.y = t * .25 + i; }
      // Foam where the neck leaves the water.
      throat.visible = false;
      for (let j = 1; j <= neck.n; j++) if (M[j * 3 - 2] < 0 && M[j * 3 + 1] >= 0) { throat.visible = true; throat.position.set(M[j * 3], .9, M[j * 3 + 2]); break; }
      foam.opacity = .28 + live * .42;
    };
  }

  // ---- 4. the elder: an old pale turtle with antlers, asleep on its own garden ----
  function elder(K) {
    const { T, group, rnd, mixc, bag, rock, box, cone } = K;
    const islet = bag();
    islet.add(rock(52, .16), '#5d665a', -4, -15, 0, 0, 0, 0, [1.12, .45, 1]);
    for (let i = 0; i < 26; i++) { const a = i / 26 * TAU + rnd() * .2, d = 36 + rnd() * 18; islet.add(rock(5 + rnd() * 7, .25), ['#5e8b45', '#7ea452', '#47703c', '#8a8a78'][(rnd() * 4) | 0], Math.cos(a) * d - 4, 1 + rnd() * 3, Math.sin(a) * d, 0, rnd() * 6, 0, [1.2, .55, 1]); }
    for (let i = 0; i < 14; i++) { const a = rnd() * TAU, d = 38 + rnd() * 16, x = Math.cos(a) * d - 4, z = Math.sin(a) * d; if (x > 26) continue; K.limb(islet, [x, 2, z], [x + rnd() * 3 - 1.5, 9 + rnd() * 5, z + rnd() * 3 - 1.5], .5, .3, '#5e8b45', 3); islet.add(rock(1.6, .1, 0), i % 2 ? '#f4e7c4' : '#e7b9c8', x, 12 + rnd() * 2, z); }
    islet.mesh(K.lit('plant'));

    const shell = bag(), hide = K.lit('body');
    // The dome: rings of scutes, each plate its own pale tone, seams sunk a little.
    const M = 14, rows = [[1, 0], [.95, 9], [.8, 18], [.55, 25], [.26, 29]];
    const pt = (i, j) => { const [r, h] = rows[i], a = (j + (i % 2) * .5) / M * TAU; return [-10 + Math.cos(a) * r * 34, 9 + h, Math.sin(a) * r * 28]; };
    for (let i = 0; i + 1 < rows.length; i++) for (let j = 0; j < M; j++) {
      const a = pt(i, j), b = pt(i, j + 1), c = pt(i + 1, j), d = pt(i + 1, j + 1), tone = mixc('#d9d4ba', '#a8b7a4', rnd());
      shell.tri(a, c, b, tone).tri(b, c, d, mixc(tone, '#8d9a88', .25));
    }
    for (let j = 0; j < M; j++) shell.tri(pt(4, j), [-10, 39.5, 0], pt(4, j + 1), mixc('#e4dfc8', '#bac6b2', rnd()));
    for (let j = 0; j < M; j++) { const a = (j + .5) / M * TAU; shell.add(rock(5, .14), '#c4bd9f', -10 + Math.cos(a) * 33.5, 9.5, Math.sin(a) * 27.5, 0, -a, 0, [.9, .55, 1.35]); }
    for (let i = 0; i < 11; i++) { const a = rnd() * TAU, d = rnd() * .7; shell.add(rock(3 + rnd() * 4, .25), i % 3 ? '#7ea452' : '#5e8b45', -10 + Math.cos(a) * d * 34, 38 - d * d * 17, Math.sin(a) * d * 28, 0, rnd() * 6, 0, [1.3, .45, 1.1]); }
    // Folded flippers.
    for (const s of [1, -1]) {
      shell.add(rock(10, .12), '#c9c6b0', 18, 8, 29 * s, 0, -.55 * s, -.08, [1.7, .35, .8]);
      shell.add(rock(8, .12), '#bdbba6', -36, 7, 23 * s, 0, .7 * s, 0, [1.4, .38, .8]);
    }
    shell.add(cone(5, 14, 5), '#c9c6b0', -47, 9, 0, 0, 0, PI / 2);
    const back = shell.mesh(hide);

    const pale = (u, f, i) => mixc(i % 3 ? '#d3cfb8' : '#c0bda8', '#ece5cd', clamp(f, 0, 1));
    const neck = K.ropes([{ n: 16, k: 8, radius: u => lerp(9.5, 5.6, smooth(u * 1.3)), color: pale }], K.lit('body'));

    const head = new T.Group(); group.add(head);
    const face = bag(), skin = K.lit('body');
    face.add(rock(9, .08), '#d9d5be', 2, 0, 0, 0, 0, 0, [1.3, .85, .95]);
    face.add(rock(5.5, .08), '#c9c4ab', 11.5, -2, 0, 0, 0, 0, [1.15, .75, .85]);
    face.add(box(7, .8, 6.6), '#8f8a75', 12.5, -3.6, 0, 0, 0, .06);
    for (const s of [1, -1]) {
      face.add(box(4.4, 1.2, 1.2), '#2b2a26', 7.5, 1.4, 7.6 * s, 0, .28 * s, -.12);   // a calm, small eye
      face.add(box(6, 1.6, 2), '#bcb89f', 7.2, 3, 7.3 * s, 0, .28 * s, -.12);
    }
    // Broad antlers: a beam each side, flat webbing between its tines.
    const tips = bag();
    for (const s of [1, -1]) {
      const root = [-1, 6, 4.5 * s], a = [-5, 17, 13 * s], b = [-10, 24, 25 * s], c = [-18, 27, 34 * s];
      K.limb(face, root, a, 2.6, 2.2, '#efe8d2'); K.limb(face, a, b, 2.2, 1.7, '#efe8d2'); K.limb(face, b, c, 1.7, 1, '#efe8d2');
      const ends = [[a, [6, 30, 17 * s]], [b, [-1, 39, 30 * s]], [b, [-13, 42, 33 * s]], [c, [-24, 36, 44 * s]], [c, [-31, 28, 37 * s]]];
      for (const [from, to] of ends) { K.limb(face, from, to, 1.5, .5, '#e2dcc4', 4); tips.add(rock(2.1, .06), '#8fdcff', to[0], to[1], to[2]); }
      face.tri(a, ends[0][1], b, '#dcd6bc').tri(b, ends[1][1], ends[2][1], '#dcd6bc').tri(c, ends[3][1], ends[4][1], '#dcd6bc').tri(b, ends[2][1], c, '#cfc9b0');
    }
    face.mesh(skin, head);
    const tipMat = K.glow(); tips.mesh(tipMat, head, false);
    const halo = K.glow({ transparent: true, opacity: .25, blending: T.AdditiveBlending, depthWrite: false }), haloBag = bag();
    for (const s of [1, -1]) for (const to of [[6, 30, 17], [-1, 39, 30], [-13, 42, 33], [-24, 36, 44], [-31, 28, 37]]) haloBag.add(rock(4.6, .02), '#4fb8ff', to[0], to[1], to[2] * s);
    haloBag.mesh(halo, head, false);
    const foam = K.fx('#eefaf8', .4), wash = K.collar(foam, -4, 0, 58, 44);
    let bow = 0;

    return (dt, s, a) => {
      const t = s.time;
      bow += (Math.max(a.live, a.down) - bow) * Math.min(1, dt * .7);
      const b = smooth(bow), breath = Math.sin(t * .7);
      back.position.y = breath * .5 - .5;
      const sx = 18, sy = 17 + breath * .5, sz = 0;
      const ex = lerp(46, 52, b), ey = lerp(42, 15, b) + breath * (1 - b) - a.down * 3, ez = Math.sin(t * .23) * 4 * (1 - b);
      const c1x = 34, c1y = lerp(18, 26, b), c2x = lerp(34, 46, b), c2y = lerp(41, 27, b), P = neck[0].pts, n = neck[0].n;
      for (let j = 0; j <= n; j++) {
        const u = j / n, v = 1 - u;
        P[j * 3] = sx * v * v * v + 3 * c1x * v * v * u + 3 * c2x * v * u * u + ex * u * u * u;
        P[j * 3 + 1] = sy * v * v * v + 3 * c1y * v * v * u + 3 * c2y * v * u * u + ey * u * u * u;
        P[j * 3 + 2] = sz + ez * u * u;
      }
      neck[0].inn[0] = .4; neck[0].inn[1] = -1; neck[0].inn[2] = 0;
      neck.skin();
      head.position.set(ex + 2, ey, ez); head.rotation.set(Math.sin(t * .31) * .04, -ez * .03, lerp(.06, -.34, b), 'YZX');
      tipMat.color.setScalar(.85 + Math.sin(t * 1.3) * .15 + b * .2);
      halo.opacity = (.16 + b * .2 + Math.sin(t * 1.3) * .05) * (1 - a.down * .6);
      const w = 58 + breath * 1.5; wash.scale.set(w, 1, w * .92);
    };
  }

  // ---- 5. drowned ruins, all of it under the water ----
  function ruins(K) {
    const { T, group, rnd, mixc, bag, rock, box, cyl, cone } = K;
    const stone = bag(), coral = bag(); stone.lo = coral.lo = -140; stone.hi = coral.hi = -15;
    const BED = -134, grey = () => mixc('#8c9488', '#565f5c', rnd());
    const block = (x, y, z, w, h, d, ry = 0, rz = 0, rx = 0) => stone.add(box(w, h, d), grey(), x, y, z, rx, ry, rz, 1, .12);
    const at = (a, d) => [Math.cos(a) * d, Math.sin(a) * d];
    for (let i = 0; i < 24; i++) { const [x, z] = at(rnd() * TAU, 30 + rnd() * 180); stone.add(rock(12 + rnd() * 20, .35), mixc('#46534f', '#5e665e', rnd()), x, BED - 2, z, rnd(), rnd() * 6, 0, [1.4, .5, 1.1]); }
    // Arches: two piers and a ring of wedge stones, one of them fallen out.
    for (const [a, d, w, h] of [[.5, 135, 66, 52], [2.6, 120, 50, 40], [4.4, 150, 76, 46]]) {
      const [cx, cz] = at(a + rnd() * .3, d), yaw = rnd() * PI, ux = Math.cos(yaw), uz = -Math.sin(yaw), R = w / 2;
      for (const s of [-1, 1]) for (let j = 0; j * 13 < h; j++) block(cx + ux * R * s + rnd() * 2, BED + 6 + j * 13, cz + uz * R * s, 17 - rnd() * 3, 12.4, 18, yaw + rnd() * .14 - .07);
      const gap = 2 + (rnd() * 6 | 0);
      for (let j = 0; j < 10; j++) { const q = PI * (j + .5) / 10; if (j === gap) continue; block(cx - ux * Math.cos(q) * R, BED + h + Math.sin(q) * R, cz - uz * Math.cos(q) * R, 14, w * .175, 16, yaw, PI / 2 - q); }
      block(cx + 18, BED + 4, cz + 16, 15, 11, 14, rnd() * 3, .5, .3);
    }
    // The broken tower: courses of stones, the top torn away on one side.
    {
      const [cx, cz] = at(3.5, 70);
      for (let j = 0; j < 10; j++) for (let i = 0; i < 12; i++) {
        const q = (i + (j % 2) * .5) / 12 * TAU;
        if (j > 4 && j > 6 + Math.cos(q - 1) * 3.5 + rnd() * 1.4) continue;
        if (j > 1 && j < 7 && i === 2 && j % 3 === 0) continue;
        block(cx + Math.cos(q) * (30 - j * .5), BED + 5 + j * 11, cz + Math.sin(q) * (30 - j * .5), 9, 10.6, 16.5, -q);
      }
      for (let i = 0; i < 12; i++) block(cx + 30 + rnd() * 34, BED + 2 + rnd() * 8, cz - 20 + rnd() * 44, 8 + rnd() * 8, 8, 12, rnd() * 3, rnd() * 1.4, rnd());
    }
    // The great face, leaning back in the sand, lids shut. It looks toward +x.
    {
      const face = [], tilt = new T.Matrix4().makeRotationFromEuler(new T.Euler(.14, 0, .34)), v = new T.Vector3(), O = [18, BED + 46, -34];
      const part = (g, color, x, y, z, s = 1, rx = 0, ry = 0, rz = 0) => {
        v.set(x, y, z).applyMatrix4(tilt);
        const e = new T.Euler().setFromRotationMatrix(new T.Matrix4().multiplyMatrices(tilt, new T.Matrix4().makeRotationFromEuler(new T.Euler(rx, ry, rz))));
        stone.add(g, color, O[0] + v.x, O[1] + v.y, O[2] + v.z, e.x, e.y, e.z, s, .09); face.push(g);
      };
      part(rock(40, .07, 2), '#8f968a', 0, 0, 0, [.72, 1.3, 1]);
      for (const s of [-1, 1]) {
        part(box(12, 8, 27), '#a6ac9c', 27, 15, 14 * s, 1, s * -.14);                      // brow
        part(rock(8, .05), '#7b8378', 27, 6, 13.5 * s, [.6, .7, 1.45]);                     // closed lid
        part(box(3, 1.6, 17), '#323b39', 32, 3.4, 13.5 * s, 1, s * .06);
        part(rock(12, .08), '#939a8d', 22, -9, 20 * s, [.7, .8, 1]);                        // cheek
        part(box(10, 34, 8), '#6d766c', -2, 0, 40 * s);                                     // ear
      }
      part(box(11, 30, 9), '#a6ac9c', 30, 0, 0, 1, 0, 0, .1);
      part(rock(7, .06), '#a6ac9c', 34, -13, 0, [.8, .7, 1.2]);
      part(box(7, 4.6, 25), '#858c7f', 29, -24, 0); part(box(6, 3.6, 21), '#767d72', 28, -30, 0); part(box(3, 1.2, 23), '#323b39', 32.4, -27, 0);
      part(rock(13, .08), '#8f968a', 20, -42, 0, [.8, .7, 1.2]);
      for (let i = -3; i <= 3; i++) part(box(13, 17 - Math.abs(i) * 2, 9), '#737b70', 9 + (3 - Math.abs(i)) * 3, 45 - Math.abs(i) * 4, i * 10.4, 1, i * .1);
    }
    // Columns, standing and fallen.
    for (let i = 0; i < 9; i++) {
      const [x, z] = at(i / 9 * TAU + .2, 105 + rnd() * 95), h = 24 + rnd() * 70;
      if (i % 3 === 2) { for (let j = 0; j < 4; j++) stone.add(cyl(6.5, 6.5, 15, 8), grey(), x + j * 17, BED + 5, z + j * 3 + rnd() * 4, 0, rnd() * .3 - .15, PI / 2); continue; }
      stone.add(cyl(6, 7.4, h, 8), grey(), x, BED + h / 2 - 2, z, rnd() * .12, 0, rnd() * .12 - .06).add(box(19, 6, 19), grey(), x, BED - 1, z);
      if (i % 2) stone.add(box(18, 7, 18), grey(), x, BED + h - 1, z, 0, rnd(), .08);
    }
    // Coral: heads, fans and horns in a few warm families.
    const hues = ['#d9667a', '#e28a4a', '#8a5cb0', '#48a38c', '#d9b25a'];
    for (let c = 0; c < 26; c++) {
      const [x, z] = at(rnd() * TAU, 25 + rnd() * 190), hue = hues[(rnd() * hues.length) | 0], kind = c % 3, y = BED + 4;
      if (kind === 0) for (let i = 0; i < 5; i++) coral.add(rock(4 + rnd() * 6, .2), hue, x + rnd() * 18 - 9, y + rnd() * 5, z + rnd() * 18 - 9);
      else if (kind === 1) for (let i = 0; i < 6; i++) { const top = [x + rnd() * 26 - 13, y + 12 + rnd() * 22, z + rnd() * 26 - 13]; K.limb(coral, [x, y - 4, z], top, 2.6, 1, hue, 4); K.limb(coral, top, [top[0] + rnd() * 10 - 5, top[1] + 8, top[2] + rnd() * 10 - 5], 1.1, .4, mixc(hue, '#fff0d8', .4), 3); }
      else coral.add(new T.CircleGeometry(12 + rnd() * 8, 9, 0, PI), hue, x, y - 2, z, 0, rnd() * PI, 0);
    }
    stone.mesh(K.lit('stone'));
    coral.mesh(K.lit('plant', { emissive: '#1a0f14' }), group, false);
    // Glints: pairs of small cold eyes in the dark places, gone when something wakes.
    const spots = [at(3.5, 46), [52, -30], at(.5, 150), at(2.6, 122), at(4.4, 150), at(5.6, 100), at(1.6, 165)];
    const glints = spots.map(([x, z], i) => {
      const b = bag(), y = i === 1 ? -82 : -122 + rnd() * 42;
      for (const s of [-1, 1]) b.add(new T.OctahedronGeometry(2.6), i % 3 ? '#bff7d8' : '#ffd27a', 0, 0, s * 4, 0, 0, 0, [1, .65, 1]);
      const mat = K.glow({ transparent: true, opacity: .9, depthWrite: false }), m = b.mesh(mat, group, false); m.position.set(x, y, z); m.rotation.y = rnd() * TAU;
      return { m, mat, ph: rnd() * TAU, rate: .5 + rnd() * .6 };
    });

    return (dt, s, a) => {
      const t = s.time;
      for (const g of glints) {
        const blink = Math.sin(t * g.rate + g.ph) > .96 ? .1 : 1, o = .9 * clamp(1 - a.live * 1.4) * blink * (.7 + .3 * Math.sin(t * .4 + g.ph));
        g.mat.opacity = o; g.m.visible = o > .02;
      }
    };
  }

  const MAKERS = { tower, isle, coil, elder, ruins };
  function build(T, kind, seed = 1, opts = {}) {
    const name = MAKERS[kind] ? kind : 'ruins';
    const K = kit(T, seed | 0, opts && opts.material), tick = MAKERS[name](K);
    const a = { live: 0, down: 0, hp: 1, move: null, strike: 0 };
    let since = 0, last = null;
    function update(dt, s = {}) {
      const d = clamp(dt || 0, 0, .1), awake = clamp(s.awake || 0);
      a.down += ((s.downed ? 1 : 0) - a.down) * Math.min(1, d * 1.5);
      a.live = awake * (1 - a.down * .8);
      a.hp = s.hp == null ? 1 : clamp(s.hp);
      const move = s.downed ? null : s.attack || null;
      if (move) {
        if (move !== last) { since = 0; a.move = move; } else since += d;
        // One blow every 1.8 s: draw back (below zero), strike, recover.
        const p = (since % 1.8) / 1.8;
        a.strike = p < .35 ? -.45 * smooth(p / .35) : p < .52 ? lerp(-.45, 1, smooth((p - .35) / .17)) : 1 - smooth((p - .52) / .48);
      } else a.strike += -a.strike * Math.min(1, d * 6);
      last = move;
      tick(d, s, a);
    }
    update(0, { time: 0, awake: 0 });
    return { group: K.group, kind: name, radius: radii[name], update, dispose: K.dispose };
  }

  globalThis.HushAmbush = { build, kinds };
})();
