// tackle3d.js : HushTackle : the rods and harpoons as real models, how each one is swung, and the small effects of a cast.
//
// AXES AND UNITS (the Lamplighter is about 25.6 units tall)
//   A model lies along +Y. The hand holds it at the ORIGIN (`grip`).
//     rod:      the handle runs a little below the hand (to about y = -4), the tip is at y = length (26 to 40).
//               +Z is the line side: reel and guides hang there, and a positive `bend` pulls the tip over toward +Z.
//               X is across. Ornaments stand mostly on -Z (the back) and +-X.
//     harpoon:  the hand is at the balance point, the butt is behind it (y = -back), the point at y = +front;
//               `length` = back + front (30 to 44). `tip` is the point, `butt` the butt, `rope` where the rope is tied.
//               Flat heads lie in the XY plane.
//   One or two draw calls: 'solid' (flat-shaded Lambert, vertex colours) and, if the piece has lit parts, 'glow' (basic).
//   Positions are moved on the CPU every update (bend + hanging parts). The position attribute is DynamicDrawUsage, which
//   also makes HushStrokes.soften leave these meshes alone (their corners would go stale).
//
// API
//   HushTackle.rods / .harpoons            tables of rows { id, name, look, tier?, reach?, pull?, text?, swing }
//   HushTackle.rod(T, id, opts)            -> { group, length, tip, grip, guides[], butt, update(dt, s), dispose(), info }
//   HushTackle.harpoon(T, id, opts)        -> the same, plus `rope`; guides is []
//        opts.material(kind, material)     called for every material (kind 'solid' | 'glow'); may return a replacement
//        update(dt, { time, bend (-1..1), strain (0..1), wind: [x, y], glow (0..1), down: [x, y, z] (optional, local) })
//        Hanging parts hang toward the WORLD's down (taken from group.matrixWorld) unless `down` is given.
//   HushTackle.swing(id)                   -> timing, style, line, trail, splash / impact (plain data, see STYLES below)
//   HushTackle.pose(style | swing, t)      -> { shoulderPitch, shoulderYaw, elbow, wrist, torsoTwist, lean, rodPitch,
//                                               rodYaw, rodRoll, bend, out, phase } for t 0..1 over windup+release+follow
//   HushTackle.poseAt(style | swing, p)    the same by phase: p 0..1 windup, 1..2 release, 2..3 follow
//   HushTackle.linePath(t, from, to, style, out)   16 points (48 floats), world space, Y up. t 0..1 flight, 1..2 settling
//   HushTackle.fx(T, kind, color)          'castTrail' | 'throwTrail' | 'impact' -> { group, start(params), update(dt, at), stop(), done, dispose() }
//
// ANGLES of pose() (radians, right-handed caster, "forward" = toward the target)
//   shoulderPitch  0 = arm hanging, PI/2 = level forward, PI = straight up
//   shoulderYaw    how far the upper arm is carried out to the hand's side (and, past ~1.5, behind)
//   elbow          0 = straight, positive = bent (the forearm turns on in the same sense as shoulderPitch)
//   wrist          positive = cocked back, negative = snapped forward
//   torsoTwist     positive = wound back toward the casting hand, negative = turned through
//   lean           positive = forward
//   rodPitch       the rod's (or harpoon's) own angle from straight up: 0 up, PI/2 level at the target, negative = behind
//   rodYaw         its heading round the vertical, 0 = forward, positive = toward the hand's side (may run past 2 PI)
//   rodRoll        turn about its own length so the bend plane lies in the plane of the swing (PI/2 for a side cast)
//   bend           what to pass to update(): negative while the tip trails the hand (loaded), positive when it springs over
//   out            0 until the line or harpoon leaves, then 0..1 to the end of the follow-through
(function () {
  'use strict';
  const PI = Math.PI, TAU = PI * 2;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t;
  const smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
  const hashStr = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
  const rng = seed => { let a = (seed >>> 0) || 1; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const norm = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const mixv = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

  // ------------------------------------------------------------------------------------------------ the builder
  function Builder(T, seed) {
    const layers = [{ pos: [], col: [], anc: [], sw: [] }, { pos: [], col: [], anc: [], sw: [] }];
    let cur = 0, anchor = NaN, swing = -1, jitter = .18;
    const rand = rng(seed), tc = new T.Color(), swingers = [], marks = [];
    const rgb = c => { if (typeof c !== 'number') return c; tc.set(c); return [tc.r, tc.g, tc.b]; };
    const mix = (a, b, t) => mixv(rgb(a), rgb(b), clamp(t, 0, 1));
    function tri(a, b, c, color, f) {
      const q = layers[cur], m = rgb(color); if (f === undefined) f = 1 + (rand() - .5) * jitter;
      for (const p of [a, b, c]) { q.pos.push(p[0], p[1], p[2]); q.col.push(m[0] * f, m[1] * f, m[2] * f); q.anc.push(anchor); q.sw.push(swing); }
    }
    // a triangle turned so it faces away from `inside`
    function face(a, b, c, color, inside, f) {
      const n = cross(sub(b, a), sub(c, a)); if (dot(n, sub(a, inside)) < 0) tri(a, c, b, color, f); else tri(a, b, c, color, f);
    }
    // a tube through `path`; radii a number or one per point (0 closes to a point); color hex | [r,g,b] | fn(i, k)
    function loft(path, radii, sides, color, o) {
      o = o || {}; const n = path.length, rings = [], rad = i => typeof radii === 'number' ? radii : radii[i];
      const colAt = (i, k) => typeof color === 'function' ? color(i, k) : o.cols ? o.cols[Math.min(i, o.cols.length - 1)] : color;
      let nx = null;
      for (let i = 0; i < n; i++) {
        const d = norm(sub(path[Math.min(n - 1, i + 1)], path[Math.max(0, i - 1)]));
        if (!nx) { const ref = o.ref || (Math.abs(d[1]) > .9 ? [1, 0, 0] : [0, 1, 0]); nx = norm(sub(ref, mul(d, dot(ref, d)))); }
        else nx = norm(sub(nx, mul(d, dot(nx, d))));
        const bz = cross(nx, d), r = rad(i), ring = [];
        for (let k = 0; k < sides; k++) {
          const an = k / sides * TAU + (o.phase || 0) + (o.twist || 0) * i, cx = Math.cos(an) * r * (o.sx || 1), cz = Math.sin(an) * r * (o.sz || 1);
          ring.push([path[i][0] + nx[0] * cx + bz[0] * cz, path[i][1] + nx[1] * cx + bz[1] * cz, path[i][2] + nx[2] * cx + bz[2] * cz]);
        }
        rings.push(ring);
      }
      for (let i = 0; i < n - 1; i++) {
        const inside = mixv(path[i], path[i + 1], .5);
        for (let k = 0; k < sides; k++) {
          const k1 = (k + 1) % sides, a = rings[i][k], b = rings[i][k1], c = rings[i + 1][k1], d = rings[i + 1][k], cc = colAt(i, k), f = o.even ? 1 : 1 + (rand() - .5) * jitter;
          if (rad(i) > 1e-4) face(a, b, c, cc, inside, f);
          if (rad(i + 1) > 1e-4) face(a, c, d, cc, inside, f);
        }
      }
      if (o.capStart && rad(0) > 1e-4) for (let k = 0; k < sides; k++) face(path[0], rings[0][k], rings[0][(k + 1) % sides], colAt(0, k), path[1]);
      if (o.capEnd && rad(n - 1) > 1e-4) for (let k = 0; k < sides; k++) face(path[n - 1], rings[n - 1][k], rings[n - 1][(k + 1) % sides], colAt(n - 2, k), path[n - 2]);
    }
    function torus(c, axis, R, r, segs, sides, color, arc, start) {
      axis = norm(axis); const ref = Math.abs(axis[1]) > .9 ? [1, 0, 0] : [0, 1, 0], u = norm(cross(ref, axis)), v = cross(axis, u), full = !arc || arc >= TAU - 1e-3, path = [];
      for (let i = 0; i <= segs; i++) { const a = (start || 0) + (arc || TAU) * i / segs; path.push(add(c, add(mul(u, Math.cos(a) * R), mul(v, Math.sin(a) * R)))); }
      loft(path, r, sides, color, { ref: axis, capStart: !full, capEnd: !full });
    }
    // an eight-faced stone; s stretches it
    function gem(c, r, color, s) {
      s = s || [1, 1, 1]; const p = [[r * s[0], 0, 0], [0, 0, r * s[2]], [-r * s[0], 0, 0], [0, 0, -r * s[2]]].map(q => add(c, q)), top = add(c, [0, r * s[1], 0]), bot = add(c, [0, -r * s[1], 0]);
      for (let k = 0; k < 4; k++) { face(top, p[k], p[(k + 1) % 4], color, c); face(bot, p[(k + 1) % 4], p[k], color, c); }
    }
    function ball(c, r, color, sides, axis) {
      axis = norm(axis || [0, 1, 0]);
      loft([add(c, mul(axis, -r)), add(c, mul(axis, -r * .5)), add(c, mul(axis, r * .5)), add(c, mul(axis, r))], [0, r * .87, r * .87, 0], sides || 5, color);
    }
    function spike(base, tip, r, color, sides) { loft([base, tip], [r, 0], sides || 3, color, { capStart: true }); }
    function box(c, hx, hy, hz, color) {
      const p = []; for (let i = 0; i < 8; i++) p.push([c[0] + (i & 1 ? hx : -hx), c[1] + (i & 2 ? hy : -hy), c[2] + (i & 4 ? hz : -hz)]);
      for (const q of [[0, 1, 3, 2], [4, 5, 7, 6], [0, 1, 5, 4], [2, 3, 7, 6], [0, 2, 6, 4], [1, 3, 7, 5]]) { const f = 1 + (rand() - .5) * jitter; face(p[q[0]], p[q[1]], p[q[2]], color, c, f); face(p[q[0]], p[q[2]], p[q[3]], color, c, f); }
    }
    // a thin faceted plate over an outline (a blade, a fin, a leaf): a low ridge front and back
    function sheet(pts, color, t, o) {
      o = o || {}; const n = pts.length; let c = o.c; if (!c) { c = [0, 0, 0]; for (const p of pts) c = add(c, mul(p, 1 / n)); }
      let nr = [0, 0, 0]; for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % n]; nr[0] += (a[1] - b[1]) * (a[2] + b[2]); nr[1] += (a[2] - b[2]) * (a[0] + b[0]); nr[2] += (a[0] - b[0]) * (a[1] + b[1]); }
      nr = norm(nr); t = t === undefined ? .16 : t; const f = add(c, mul(nr, t)), k = add(c, mul(nr, -t)), cf = typeof color === 'function' ? color : () => color;
      for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % n], j = 1 + (rand() - .5) * jitter; face(f, a, b, cf(i), k, j); face(k, b, a, o.back || cf(i), f, j); }
    }
    // a ribbon of quads seen from both sides
    function strip(pts, widths, wdir, color) {
      const w = i => typeof widths === 'number' ? widths : widths[i], cf = typeof color === 'function' ? color : () => color, wd = i => typeof wdir === 'function' ? wdir(i) : wdir;
      for (let i = 0; i < pts.length - 1; i++) {
        const a0 = add(pts[i], mul(wd(i), -w(i) / 2)), a1 = add(pts[i], mul(wd(i), w(i) / 2)), b0 = add(pts[i + 1], mul(wd(i + 1), -w(i + 1) / 2)), b1 = add(pts[i + 1], mul(wd(i + 1), w(i + 1) / 2)), f = 1 + (rand() - .5) * jitter, c = cf(i);
        tri(a0, a1, b1, c, f); tri(a0, b1, b0, c, f); tri(a0, b1, a1, c, f); tri(a0, b0, b1, c, f);
      }
    }
    return {
      rand, rgb, mix, tri, face, loft, torus, gem, ball, spike, box, sheet, strip, layers, swingers, marks,
      solid() { cur = 0; }, glow() { cur = 1; }, jit(v) { jitter = v; },
      at(y) { anchor = y; }, free() { anchor = NaN; },
      hang(p, o) { o = o || {}; swingers.push({ p, len: o.len || 3, ribbon: !!o.ribbon, stiff: o.stiff || 1, ph: rand() * TAU, f: 2.2 + rand() * 1.6, amp: o.amp === undefined ? .32 : o.amp, ax: 0, az: 0, vx: 0, vz: 0 }); swing = swingers.length - 1; anchor = p[1]; },
      unhang() { swing = -1; anchor = NaN; },
      mark(name, p) { marks.push({ name, p, a: anchor, s: swing }); },
    };
  }

  // ------------------------------------------------------------------------------------------------ shared parts
  function Kit(b) {
    const K = {};
    // the blank or shaft: a tapering tube from y0 to y1 that may wander (`crook(u)` -> [x, z]); returns where it is at y
    K.blank = o => {
      const segs = o.segs || 10, crook = o.crook || (() => [0, 0]), u = y => clamp((y - o.y0) / (o.y1 - o.y0), 0, 1);
      const P = y => { const c = crook(u(y)); return [c[0], y, c[1]]; }, R = y => lerp(o.r0, o.r1, Math.pow(u(y), o.taper || .85)) * (K.thick || 1);
      const path = [], rad = [];
      for (let i = 0; i <= segs; i++) { const y = lerp(o.y0, o.y1, i / segs); path.push(P(y)); rad.push(R(y)); }
      const col = typeof o.color === 'function' ? (i, k) => o.color((i + .5) / segs, k, i) : Array.isArray(o.color) && o.color.length === 2 ? i => b.mix(o.color[0], o.color[1], (i + .5) / segs) : o.color;
      b.loft(path, rad, o.sides || 5, col, { twist: o.twist, capStart: o.capStart !== false, capEnd: true, phase: o.phase });
      return { P, R };
    };
    K.handle = (y0, y1, r, color, pommel, sides) => b.loft([[0, y0, 0], [0, y0 + .5, 0], [0, y0 + 1.1, 0], [0, (y0 + y1) / 2, 0], [0, y1, 0]], [r * .8, r * 1.35, r * 1.02, r * 1.08, r * .82], sides || 6, null, { cols: [pommel, pommel, color, color], capStart: true, capEnd: true });
    K.bands = (S, ys, color, grow, h) => { for (const y of ys) { const p = S.P(y), r = S.R(y) * (grow || 1.6) + .05; b.loft([[p[0], y - (h || .3), p[2]], [p[0], y + (h || .3), p[2]]], r, 5, color, { capStart: true, capEnd: true }); } };
    // guides with the line strung from the reel through them to the tip
    K.strung = (S, o) => {
      const pts = [o.from], n = o.ys.length;
      o.ys.forEach((y, i) => { const p = S.P(y), off = (o.off || 1.2) * (1 - .5 * i / Math.max(1, n)), e = [p[0], y, p[2] + off]; b.loft([p, e], [.12, .08], 3, o.stem); b.gem(e, .24, o.eye || o.stem); b.mark('guide', e); pts.push(e); });
      const tip = S.P(o.tip); b.mark('guide', tip); b.mark('tip', tip); pts.push(tip);
      if (o.line !== null) b.loft(pts, o.lineR || .075, 3, o.line === undefined ? 0xeee6cc : o.line, { even: true });
    };
    // a spool reel on the line side: hex drum between two flanges, with a crank
    K.spool = (y, z, R, w, body, flange, knob, sides) => {
      b.at(y); const c = [0, y, z];
      b.loft([[-w / 2 - .22, y, z], [-w / 2, y, z], [-w / 2, y, z], [w / 2, y, z], [w / 2, y, z], [w / 2 + .22, y, z]], [R, R, R * .68, R * .68, R, R], sides || 6, null, { cols: [flange, flange, body, flange, flange], capStart: true, capEnd: true });
      b.box([0, y, z * .5], .28, .3, Math.abs(z) * .5, flange);
      if (knob !== null) { b.box([w / 2 + .5, y + R * .35, z], .1, R * .4, .12, knob || flange); b.gem([w / 2 + .9, y + R * .75, z], .3, knob || flange); }
      b.free(); return c;
    };
    K.leaf = (base, dir, len, w, color, wdir) => { dir = norm(dir); wdir = norm(wdir || cross(dir, [0, 0, 1])); b.sheet([base, add(add(base, mul(dir, len * .4)), mul(wdir, w)), add(base, mul(dir, len)), add(add(base, mul(dir, len * .4)), mul(wdir, -w))], color, .1); };
    K.tassel = (p, len, color, cord, o) => {
      b.hang(p, Object.assign({ len }, o)); b.loft([p, [p[0], p[1] - len * .4, p[2]]], .07, 3, cord || color); b.gem([p[0], p[1] - len * .4, p[2]], .3, cord || color);
      b.loft([[p[0], p[1] - len * .45, p[2]], [p[0], p[1] - len * .7, p[2]], [p[0], p[1] - len, p[2]]], [.14, .36, .46], 5, color, { capEnd: true }); b.unhang();
    };
    K.ribbon = (p, len, w, color, o) => {
      o = o || {}; const segs = o.segs || 5, pts = [], ws = [], lean = o.lean || [0, 0], wd = norm(o.wdir || [1, 0, 0]), c2 = o.color2 || color;
      b.hang(p, { len, ribbon: true, amp: o.amp });
      for (let i = 0; i <= segs; i++) { const t = i / segs; pts.push([p[0] + lean[0] * t, p[1] - len * t, p[2] + lean[1] * t]); ws.push(w * (1 - .25 * t)); }
      b.strip(pts, ws, wd, i => i % 2 ? c2 : color);
      const e = pts[segs], hw = ws[segs] / 2; b.strip([e, [e[0], e[1] - len * .12, e[2]]], [hw, .02], i => wd, color);   // a short point on the end
      b.unhang();
    };
    // points given flat as [across, up] set upright at `o`, turned `rot` round the vertical
    K.xy = (pts, o, rot) => { const c = Math.cos(rot || 0), s = Math.sin(rot || 0); return pts.map(q => [o[0] + q[0] * c, o[1] + q[1], o[2] + q[0] * s]); };
    // a rayed fin standing off the blank between y0 and y1 toward `dir`; reach(t) is how far out
    K.sail = (S, y0, y1, n, reach, dir, c1, c2, rise) => {
      dir = norm(dir); const base = [], outer = [];
      for (let i = 0; i <= n; i++) { const t = i / n, y = lerp(y0, y1, t), p = S.P(y), r = reach(t) * (i % 2 ? .82 : 1); base.push(p); outer.push([p[0] + dir[0] * r, y + (rise || 0) * r, p[2] + dir[2] * r]); }
      const side = norm(cross(dir, [0, 1, 0]));
      for (let i = 0; i < n; i++) { const mid = mixv(mixv(base[i], base[i + 1], .5), mixv(outer[i], outer[i + 1], .5), .5), c = i % 2 ? c2 : c1; b.sheet([base[i], base[i + 1], outer[i + 1], outer[i]], c, .09, { c: mid }); }
      return { base, outer, side };
    };
    // a scallop: ribbed fan from a hinge
    K.scallop = (hinge, up, across, R, n, c1, c2, t) => {
      up = norm(up); across = norm(across); const rim = [];
      for (let i = 0; i <= n; i++) { const a = lerp(-1.25, 1.25, i / n), r = R * (i % 2 ? .93 : 1); rim.push(add(hinge, add(mul(up, Math.cos(a) * r), mul(across, Math.sin(a) * r)))); }
      const nr = norm(cross(up, across));
      for (let i = 0; i < n; i++) { const m = add(mixv(mixv(rim[i], rim[i + 1], .5), hinge, .4), mul(nr, t || .3)); b.face(hinge, rim[i], m, i % 2 ? c2 : c1, add(m, mul(nr, -1))); b.face(hinge, m, rim[i + 1], i % 2 ? c2 : c1, add(m, mul(nr, -1))); b.face(rim[i], rim[i + 1], m, i % 2 ? c1 : c2, add(m, mul(nr, -1)));
        const m2 = add(m, mul(nr, -2 * (t || .3))); b.face(hinge, rim[i], rim[i + 1], c2, add(m2, mul(nr, 1))); }
    };
    // a thing that winds round the blank
    K.helix = (S, y0, y1, turns, rho, r, sides, color, n, start) => {
      const path = [], rad = [];
      for (let i = 0; i <= n; i++) { const t = i / n, y = lerp(y0, y1, t), p = S.P(y), a = (start || 0) + t * turns * TAU, q = typeof rho === 'function' ? rho(t) : rho; path.push([p[0] + Math.cos(a) * q, y, p[2] + Math.sin(a) * q]); rad.push(typeof r === 'function' ? r(t) : r); }
      b.loft(path, rad, sides, color, { capStart: true, capEnd: true }); return path;
    };
    // a curved horn, claw or tine through points, thick to a point
    K.horn = (pts, r, color, sides, r1) => b.loft(pts, pts.map((_, i) => lerp(r, r1 || 0, Math.pow(i / (pts.length - 1), 1.2))), sides || 4, color, { capStart: true });
    // branching coral
    K.coral = (p, dir, len, r, color, depth, tips) => {
      dir = norm(dir); const e = add(p, mul(dir, len)); b.loft([p, e], [r, r * .7], 3, color);
      if (depth <= 0) { b.gem(e, r * 1.1, color); if (tips) { b.glow(); b.gem(add(e, mul(dir, r * .9)), r * .7, tips); b.solid(); } return; }
      const side = norm(cross(dir, [b.rand() - .5, b.rand() - .5, b.rand() - .5]));
      for (const s of [-1, 1]) K.coral(e, add(dir, mul(side, s * (.55 + b.rand() * .3))), len * (.62 + b.rand() * .2), r * .7, color, depth - 1, tips);
    };
    // a loop of rope that hangs
    K.loop = (p, R, color, o) => { b.hang(p, Object.assign({ len: R * 2 }, o)); b.torus([p[0], p[1] - R, p[2]], [0, 0, 1], R, .16, 8, 3, color); b.gem(p, .32, color); b.unhang(); };
    // a hanging lantern: cord, lit body, caps
    K.lantern = (p, len, R, lit, dark, sides, tail) => {
      b.hang(p, { len: len + R * 2 }); b.loft([p, [p[0], p[1] - len, p[2]]], .07, 3, dark);
      const y = p[1] - len - R;
      b.loft([[p[0], y + R * 1.05, p[2]], [p[0], y + R * .85, p[2]]], R * .5, sides || 6, dark, { capStart: true, capEnd: true });
      b.loft([[p[0], y - R * .85, p[2]], [p[0], y - R * 1.1, p[2]]], R * .45, sides || 6, dark, { capStart: true, capEnd: true });
      b.glow(); b.loft([[p[0], y + R * .85, p[2]], [p[0], y + R * .35, p[2]], [p[0], y - R * .35, p[2]], [p[0], y - R * .85, p[2]]], [R * .5, R, R, R * .45], sides || 6, lit); b.solid();
      if (tail !== undefined) { const ty = y - R * 1.1; b.loft([[p[0], ty, p[2]], [p[0], ty - .8, p[2]]], .07, 3, dark); b.loft([[p[0], ty - .8, p[2]], [p[0], ty - 1.5, p[2]], [p[0], ty - 2.6, p[2]]], [.14, .36, .46], 5, tail, { capEnd: true }); }
      b.unhang(); return y - R * 1.1;
    };
    // a barbed flat head (XY plane) on a socket. flues: [[at 0..1 up the head, length, side -1|1|0 (both)]...]
    K.head = (y, len, w, color, edge, flues, rot, o) => {
      o = o || {}; const O = [o.x || 0, y, o.z || 0];
      b.sheet(K.xy([[0, len], [w, len * .36], [w * .36, 0], [-w * .36, 0], [-w, len * .36]], O, rot), i => i === 0 || i === 4 ? edge : color, o.t || .32, { c: K.xy([[0, len * .4]], O, rot)[0] });
      for (const f of flues || []) for (const s of f[2] ? [f[2]] : [-1, 1]) { const hy = len * f[0], wx = w * lerp(.36, 1, clamp(f[0] / .36, 0, 1)) * (f[0] > .36 ? 1 - (f[0] - .36) / .64 : 1); b.sheet(K.xy([[s * wx * .5, hy + f[1] * .5], [s * (wx + f[1] * .75), hy - f[1] * .7], [s * wx * .3, hy - f[1] * .1]], O, rot), edge, .2); }
    };
    K.socket = (S, y0, y1, color, grow) => { const p0 = S.P(y0), p1 = S.P(y1); b.loft([p0, p1], [S.R(y0) * (grow || 1.7) + .1, S.R(y1) * .9 + .05], 5, color, { capStart: true, capEnd: true }); };
    return K;
  }

  // ------------------------------------------------------------------------------------------------ colours
  const WOOD = 0x7a5230, DARKWOOD = 0x47301f, CORK = 0xd2b487, ROPE = 0xb99c62, DARKROPE = 0x5b4a36, IRON = 0x68757f, STEEL = 0xaab8c2, BRASS = 0xc59a3a,
    GOLD = 0xf0bd2e, BONE = 0xe8dfc6, OLDBONE = 0xc9bb99, RED = 0xb4302a, CLOTH = 0xbccb7c, COPPER = 0xc8763a, LINE = 0xeee6cc;

  // ------------------------------------------------------------------------------------------------ the eighteen rods
  // make(b, K) builds the model and returns { len, ha (top of the stiff handle), flex (radians of tip turn at bend 1) }
  const ROD_MAKERS = {
    reed(b, K) {
      const len = 27, S = K.blank({ y0: -3, y1: len, r0: .5, r1: .13, sides: 5, segs: 12, color: [0x5f3d22, 0x94703f], crook: u => { const k = clamp((u - .14) * 4, 0, 1); return [Math.sin(u * 7.5) * .65 * k, Math.cos(u * 5.5 + 1) * .45 * k]; } });
      K.bands(S, [-.9, -.2, .5, 1.2, 1.9], ROPE, 1.35, .26); K.bands(S, [24.6, 25.3], ROPE, 1.8, .2);
      const twig = (y, d, l) => { b.at(y); const p = S.P(y), e = add(p, mul(norm(d), l)); b.loft([p, e], [.22, .1], 3, 0x6b4526); K.leaf(e, add(d, [0, .6, 0]), 2.6, .8, 0x6f9a3c, [0, 0, 1]); K.leaf(mixv(p, e, .6), [d[0] * .3, 1, d[2] * .3 - .4], 2, .65, 0x89b04a, [1, 0, 0]); b.free(); };
      twig(9.5, [-1, .7, -.3], 2.2); twig(17, [.9, .8, -.5], 1.7); twig(21.5, [-.5, .9, -.6], 1.1);
      b.at(5.6); b.box([0, 5.6, .75], .5, .5, .3, 0xd8cfae); b.loft([[-.9, 5.6, .4], [.9, 5.6, .4]], .12, 3, DARKWOOD, { capStart: true, capEnd: true }); b.free();
      K.strung(S, { ys: [], from: [0, 5.6, 1.05], tip: len });
      b.hang([0, 5.4, 1.1], { len: 3 }); b.loft([[0, 5.4, 1.1], [0, 3.6, 1.1]], .06, 3, LINE); b.gem([0, 3.2, 1.1], .5, 0xd23b2f, [1, 1.3, 1]); b.gem([0, 3.75, 1.1], .36, 0xf4efe0, [1, .8, 1]); b.spike([0, 2.6, 1.1], [0, 2.0, 1.1], .08, IRON); b.unhang();
      return { len, ha: 3, flex: 1.5 };
    },
    spine(b, K) {
      const len = 30, S = K.blank({ y0: 5, y1: len, r0: .48, r1: .13, color: [0xd9cca8, 0xf2ead4], crook: u => [0, -u * u * .9] });
      K.handle(-4, 5.2, .62, 0x5a3a2a, OLDBONE); K.bands(S, [5.4], OLDBONE, 2, .3);
      for (let i = 0; i < 8; i++) { const y = 8.5 + i * 2.55, p = S.P(y), k = 1 - i / 9.5; b.at(y); b.gem(p, .78 * k + .2, i % 2 ? 0xe9dfc4 : 0xd5c7a2, [1, .7, 1]);
        for (const s of [-1, 1]) b.spike([p[0] + s * .3, y, p[2]], [p[0] + s * (2.3 * k + .6), y + 1.2 * k + .3, p[2] - .5 * k], .22 * k + .08, 0xf4eedc);
        b.spike([p[0], y, p[2] - .3], [p[0], y + 1.5 * k + .4, p[2] - 2.9 * k - .7], .24 * k + .09, 0xfaf5e6); }
      b.free();
      b.sheet(K.xy([[0, -3.6], [1.9, -6.6], [.5, -5.6], [0, -6.2], [-.5, -5.6], [-1.9, -6.6]], [0, 0, 0], PI / 2), 0xe2d7b8, .14, { c: [0, -5, 0] });
      K.spool(7, 1.5, 1.15, 1.0, 0x8a623a, OLDBONE, 0x5a3a2a);
      K.strung(S, { ys: [12.5, 19, 25], off: 1.3, stem: OLDBONE, from: [0, 7.4, 2.5], tip: len });
      return { len, ha: 5.5, flex: 1.3 };
    },
    glass(b, K) {
      const len = 31, S = K.blank({ y0: 5, y1: len, r0: .44, r1: .12, sides: 6, color: [0x86d6d6, 0xdcfcff] });
      K.handle(-3.6, 5.2, .66, CORK, STEEL); K.bands(S, [5.3], STEEL, 2.1, .3);
      b.torus([0, -4.6, -1.1], [1, 0, 0], 1.25, .26, 9, 4, 0xa9e6e6, TAU * .78, -.4);                       // blown-glass curl at the butt
      for (const y of [10.5, 15, 19.5, 24]) { b.at(y); b.gem(S.P(y), .62 - (y - 10) * .016, 0xbdf3f0, [1, .62, 1]); b.free(); }
      b.at(7.2); b.torus([0, 7.2, 1.95], [1, 0, 0], 1.65, .28, 10, 4, STEEL); b.box([0, 7.2, .5], .2, .25, .5, STEEL); b.loft([[-.6, 7.2, 1.95], [.6, 7.2, 1.95]], .2, 4, STEEL, { capStart: true, capEnd: true });
      b.glow(); b.ball([0, 7.2, 1.95], .95, 0x8ff5ff, 6, [1, 0, 0]); b.free();
      b.at(len); b.gem([0, len + 1.1, -.35], .42, 0xc9fbff, [1, 2.6, 1]); b.free(); b.solid();
      for (const s of [-1, 1]) { b.at(8.5); b.sheet(K.xy([[0, 9.6], [1.7, 11.8], [2.1, 13.9], [.9, 12.6], [.25, 12.2]].map(q => [q[0] * s, q[1]]), [0, 0, -.2], 0), 0xa9ecec, .1); b.free(); }
      K.strung(S, { ys: [13, 19, 24.5], off: 1.2, stem: STEEL, eye: 0xdcfcff, from: [0, 8.2, 3.2], tip: len, line: 0xdff8ff });
      return { len, ha: 5.5, flex: 1.45 };
    },
    wire(b, K) {
      const len = 34, S = K.blank({ y0: 5, y1: 31, r0: .5, r1: .2, sides: 4, segs: 12, twist: .5, color: [0x35414f, 0x7e90a6] });
      K.handle(-4, 5.2, .68, 0x1f2329, BRASS); K.bands(S, [5.4, 6.1], BRASS, 1.9, .22);
      K.helix(S, 10, 19.5, 5.5, u => .62, .16, 3, COPPER, 26);
      [[21.5, 1.25], [22.9, 1.0], [24.2, .78]].forEach(q => { b.at(q[0]); b.loft([S.P(q[0] - .3), S.P(q[0]), S.P(q[0] + .3)], [q[1] * .55, q[1], q[1] * .55], 6, 0xe9e6dc, { capStart: true, capEnd: true }); b.free(); });
      b.at(31); const top = S.P(31);
      b.loft([top, [0, 32.6, 0], [0, len, 0]], [.2, .16, 0], 4, STEEL);
      for (const s of [-1, 1]) { b.loft([top, [s * 1.3, 31.9, -.2], [s * .9, 33.2, -.2], [s * 2.0, 35.2, -.3]], [.18, .16, .13, 0], 3, STEEL); }
      b.loft([top, [0, 31.7, -1.3], [0, 33.0, -.9], [0, 34.6, -2.0]], [.18, .16, .13, 0], 3, STEEL);
      b.glow(); for (const p of [[2.0, 35.2, -.3], [-2.0, 35.2, -.3], [0, 34.6, -2.0], [0, len, 0]]) b.gem(p, .34, 0xfff38a); b.gem(S.P(9.6), .4, 0xfff38a); b.gem(S.P(20), .36, 0xfff38a); b.solid(); b.free();
      K.spool(7.6, 1.7, 1.5, 1.1, 0x2b3038, BRASS, COPPER); b.at(7.6); b.loft([[.8, 7.6, 1.7], [2.3, 7.6, 1.7]], .13, 3, COPPER); b.box([2.3, 8.3, 1.7], .14, .8, .14, COPPER); b.gem([2.3, 9.2, 1.7], .36, 0x1f2329); b.free();
      K.strung(S, { ys: [13.5, 20, 26.5], off: 1.35, stem: BRASS, from: [0, 8.2, 3.0], tip: 31, line: 0xd8e4f0 });
      b.marks.filter(m => m.name === 'tip').forEach(m => { m.p = [0, 31, 0]; });
      return { len, ha: 5.5, flex: 1.15 };
    },
    deep(b, K) {
      const len = 34, S = K.blank({ y0: 5, y1: len, r0: .52, r1: .14, segs: 13, color: [0x191530, 0x4a3470], crook: u => [0, 6.2 * Math.pow(u, 2.5)] });
      K.handle(-3.6, 5.2, .68, 0x1f4a52, 0x120f1f); K.bands(S, [5.4], 0x2b6a72, 2, .3);
      b.at(-3.6); K.horn([[0, -3.8, 0], [0, -5.2, -.5], [0, -6, -1.5], [0, -5.8, -2.6]], .5, 0xe9e2cf, 4); b.free();
      K.sail(S, 7.5, 25, 10, t => .5 + 3.1 * Math.sin(Math.pow(t, .7) * PI), [0, 0, -1], 0x2a6672, 0x1b3f55, .35);
      for (let i = 0; i < 5; i++) { const y = 21 + i * 2.4, p = S.P(y); b.at(y); b.spike([p[0], y, p[2] + .1], [p[0], y - .5, p[2] + 1.3 - i * .12], .2, 0xf2eedd); b.free(); }
      const tp = S.P(len - .6);
      b.at(len - .6); for (const a of [0, 2.1, 4.2]) K.horn([tp, [tp[0] + Math.cos(a) * 1.0, tp[1] - .9, tp[2] + .6 + Math.sin(a) * 1.0], [tp[0] + Math.cos(a) * .7, tp[1] - 2.6, tp[2] + .6 + Math.sin(a) * .7]], .13, 0xe9e2cf, 3); b.free();
      b.hang([tp[0], tp[1], tp[2] + .5], { len: 2.2 }); b.loft([[tp[0], tp[1], tp[2] + .5], [tp[0], tp[1] - .9, tp[2] + .5]], .07, 3, 0x4a3470); b.glow(); b.ball([tp[0], tp[1] - 1.8, tp[2] + .5], .95, 0x7dfce0, 6); b.solid(); b.unhang();
      K.spool(7.4, 1.55, 1.35, 1.0, 0x14121f, 0x2a2440, 0x2b6a72); b.at(7.4); b.glow(); for (const s of [-1, 1]) b.gem([s * .78, 7.4, 1.55], .45, 0x7dfce0); b.solid(); b.free();
      K.strung(S, { ys: [13, 20, 27], off: 1.1, stem: 0x4a3470, eye: 0x7dfce0, from: [0, 7.9, 2.7], tip: len, line: 0xbfeee6 });
      return { len, ha: 5.5, flex: 1.0 };
    },
    trade(b, K) {
      const len = 29, S = K.blank({ y0: 5, y1: len, r0: .5, r1: .14, sides: 6, color: u => u < .46 ? 0x6a4428 : b.mix(0xb88a30, 0xe2c45c, u) });
      K.handle(-3.8, 5.2, .7, 0x8a5a36, BRASS); K.bands(S, [5.4, 16, 16.7], BRASS, 2.0, .28);
      [8.6, 9.4, 10.2, 11, 11.8].forEach((y, i) => K.bands(S, [y], i % 2 ? 0xe8dcc0 : 0xa8402e, 1.75, .38));
      b.at(7); const gear = (c, R, w, teeth, col) => { b.loft([[c[0] - w, c[1], c[2]], [c[0] + w, c[1], c[2]]], R, 8, col, { capStart: true, capEnd: true }); for (let i = 0; i < teeth; i++) { const a = i / teeth * TAU; b.box([c[0], c[1] + Math.sin(a) * (R + .2), c[2] + Math.cos(a) * (R + .2)], w * .9, .26, .26, col); } b.gem([c[0] + w + .15, c[1], c[2]], .4, 0x3a3f46); };
      gear([0, 7, 2.0], 1.5, .32, 8, BRASS); gear([.75, 9.6, 1.5], .78, .22, 6, IRON); b.box([0, 7.3, .6], .26, .3, .6, BRASS);
      b.box([-.8, 6.2, 2.0], .12, .9, .12, IRON); b.gem([-1.2, 5.3, 2.0], .36, 0x8a5a36); b.free();
      b.hang([0, 13.2, -.5], { len: 3.2 }); b.loft([[0, 13.2, -.5], [0, 11.6, -.9]], .07, 3, DARKROPE); b.box([0, 10.6, -.9], .85, .7, .6, 0x7fa3ac); b.box([0, 11.4, -.9], .92, .16, .66, 0xa8402e); b.unhang();
      b.hang([0, 26.4, -.3], { len: 2 }); b.loft([[0, 26.4, -.3], [0, 25.6, -.7]], .06, 3, DARKROPE); b.loft([[0, 25.7, -.7], [0, 25.2, -.7], [0, 24.5, -.7]], [.15, .5, .72], 6, 0xe2c45c, { capStart: true }); b.gem([0, 24.3, -.7], .22, IRON); b.unhang();
      K.strung(S, { ys: [13.5, 19.5, 24.5], off: 1.25, stem: BRASS, from: [0, 7.6, 3.5], tip: len });
      return { len, ha: 5.5, flex: 1.25 };
    },
    shell(b, K) {
      const len = 30, S = K.blank({ y0: 5, y1: len, r0: .5, r1: .13, sides: 6, color: (u, k, i) => i % 3 === 1 ? 0xf2a9b4 : b.mix(0xf6e2d6, 0xfff8ee, u) });
      K.handle(-1.6, 5.2, .68, 0xf6e6da, 0xf2a9b4); K.bands(S, [5.4], 0xf2a9b4, 2, .3);
      b.loft([[0, -1.4, 0], [0, -2.6, .2], [0, -3.8, .1], [0, -5, -.2], [0, -6.2, 0], [0, -7.2, .1]], [.9, 1.75, 1.45, 1.0, .55, 0], 7, (i, k) => (k + i) % 2 ? 0xfff4e6 : 0xf08fa0, { twist: .55 });
      b.at(7.2); for (const s of [-1, 1]) K.scallop([s * .62, 5.9, 1.2], [0, 1, .28], [0, -.28, 1], 2.9, 7, 0xffd9d0, 0xf08fa0, s * .34);
      b.loft([[-.62, 7.3, 1.9], [.62, 7.3, 1.9]], .7, 6, 0xfff4e6); b.free();
      [[12.5, 1], [17.5, -1], [22.5, 1]].forEach(q => { const y = q[0], p = S.P(y); b.at(y); b.loft([[p[0] + q[1] * .3, y, p[2] - .2], [p[0] + q[1] * 1.0, y + .5, p[2] - .7], [p[0] + q[1] * 1.9, y + 1.3, p[2] - 1.2]], [.5, .36, 0], 5, (i, k) => k % 2 ? 0xfff4e6 : 0xe9a070, { twist: .7 }); b.free(); });
      b.at(len); b.glow(); b.ball([0, len + .55, -.1], .5, 0xfff0f4, 5); b.solid(); b.free();
      K.strung(S, { ys: [13.5, 19.5, 25], off: 1.2, stem: 0xf2a9b4, eye: 0xfff8ee, from: [0, 8, 2.6], tip: len, line: 0xfff4ee });
      return { len, ha: 5.5, flex: 1.3 };
    },
    'rod-flintjaw'(b, K) {
      const len = 32, S = K.blank({ y0: 5, y1: len, r0: .56, r1: .15, color: [0x3d291d, 0x644632] });
      K.handle(-2, 5.2, .7, 0x4a3324, 0x2a1c14); K.bands(S, [9.2, 12.8, 16.4, 20, 23.6, 27], 0xc9b48a, 1.6, .22);
      for (let i = 0; i < 7; i++) { const y = 9.6 + i * 2.6, p = S.P(y), k = 1 - i * .09; b.at(y + 1);
        b.sheet([[p[0], y, p[2] - .2], [p[0], y + 2.3, p[2] - .2], [p[0] + .15, y + 1.9 * k, p[2] - 3.2 * k], [p[0], y + .5, p[2] - 1.5 * k]], q => q === 1 || q === 2 ? 0x8d9aa6 : 0x4d5964, .42); b.free(); }
      b.loft([[0, 5.4, -.3], [0, 3.4, -2.1], [0, .2, -2.5], [0, -3, -1.9], [0, -4.8, -.4], [0, -5.2, .6]], [.42, .62, .7, .62, .5, .3], 5, OLDBONE, { capStart: true, capEnd: true });
      for (let i = 0; i < 5; i++) { const y = 2.6 - i * 1.4; b.spike([0, y, -2.5 - (i === 0 || i === 4 ? -.3 : .15)], [0, y + .3, -3.7 + (i === 0 || i === 4 ? .5 : 0)], .3, 0xf4eedc, 4); }
      b.at(7.4); b.loft([[-.4, 7.4, 1.9], [.4, 7.4, 1.9]], 1.55, 7, 0x77828a, { capStart: true, capEnd: true }); b.loft([[-.9, 7.4, 1.9], [1.2, 7.4, 1.9]], .22, 4, 0x4a3324, { capEnd: true, capStart: true }); b.box([0, 7.4, .6], .24, .3, .6, 0x4a3324); b.free();
      K.ribbon([0, 8.6, -.5], 4.4, .5, 0x8a5a36, { lean: [.5, -.8], segs: 4 }); K.ribbon([0, 8.6, -.5], 3.2, .45, 0x6a4428, { lean: [-.7, -.5], segs: 4 });
      K.strung(S, { ys: [14, 20.5, 26.5], off: 1.2, stem: 0xc9b48a, from: [0, 8, 3.4], tip: len });
      return { len, ha: 5.5, flex: 1.05 };
    },
    'rod-tassel'(b, K) {
      const len = 31, S = K.blank({ y0: 5, y1: len, r0: .46, r1: .13, sides: 6, color: [0xa3241f, 0xe04f33] });
      K.handle(-3.2, 5.2, .64, 0x1b1718, GOLD); K.bands(S, [5.4, 9.5, 13.5, 17.5, 21.5, 25.5, 29], GOLD, 1.9, .24);
      b.ball([0, -4, 0], .85, GOLD, 6);
      K.spool(7.3, 1.8, 1.6, .9, 0xa3241f, GOLD, 0x1b1718, 8);
      K.tassel([0, -4.7, 0], 5.2, GOLD, RED); K.tassel([0, 13.5, -.5], 4.4, RED, GOLD, { stiff: .8 }); K.tassel([0, 21.5, -.4], 3.4, GOLD, RED);
      K.ribbon([0, 26.5, -.3], 8, 1.5, 0xf6e7b0, { color2: 0xe04f33, lean: [0, -2.2], segs: 6, amp: .45 });
      b.at(17.5); for (let i = 0; i < 5; i++) { const a = -1.9 + i * .34; b.sheet([[0, 17.5, -.3], [.0, 17.5 + Math.cos(a) * 3.6, -.3 + Math.sin(a) * 3.6], [0, 17.5 + Math.cos(a + .34) * 3.6, -.3 + Math.sin(a + .34) * 3.6]], i % 2 ? 0xf6e7b0 : 0xd8452e, .12); } b.free();
      K.strung(S, { ys: [13, 19.5, 25.5], off: 1.2, stem: GOLD, from: [0, 7.9, 3.4], tip: len, line: 0xfff1c8 });
      return { len, ha: 5.5, flex: 1.4 };
    },
    'rod-sailspear'(b, K) {
      const len = 37, S = K.blank({ y0: 5, y1: len, r0: .5, r1: .07, segs: 12, taper: .7, color: [0x1c3d7c, 0xcfe0ee] });
      K.handle(-2.4, 5.2, .66, 0x9fb6cc, 0x1c3d7c); K.bands(S, [5.4, 6.2], 0xcfe0ee, 1.9, .22);
      K.sail(S, 7, 23.5, 12, t => .6 + 5.6 * Math.pow(Math.sin(Math.pow(t, .6) * PI), 1.2), [0, 0, -1], 0x2f6cc8, 0x1a3f8e, .22);
      for (const s of [-1, 1]) { b.at(6.4); b.sheet([[s * .3, 6.8, 0], [s * 3.4, 3.2, -.8], [s * 1.2, 5.4, -.2]], 0x2f6cc8, .1); b.free(); }
      b.sheet(K.xy([[0, -2.2], [3.6, -6.4], [1.3, -4.4], [0, -4], [-1.3, -4.4], [-3.6, -6.4], [-.9, -2.9]], [0, 0, 0], PI / 2), 0x1a3f8e, .2, { c: [0, -3.4, 0] });
      K.spool(7.3, 1.5, 1.25, .9, 0x1c3d7c, 0xcfe0ee, 0x9fb6cc);
      K.strung(S, { ys: [14, 21, 27.5, 32.5], off: 1.1, stem: 0xcfe0ee, from: [0, 7.8, 2.6], tip: len, line: 0xe6f2ff });
      return { len, ha: 5.5, flex: 1.5 };
    },
    'rod-narwhal'(b, K) {
      const len = 38, S = K.blank({ y0: 6.5, y1: len, r0: .82, r1: .08, sides: 4, segs: 16, twist: .42, taper: .9, color: (u, k) => k % 2 ? 0xf5eedb : 0xc4b08c });
      b.loft([[0, -3, 0], [0, -2, 0], [0, -.8, 0], [0, .4, 0], [0, 1.6, 0], [0, 2.8, 0], [0, 4, 0], [0, 5.2, 0], [0, 6.4, 0]], [.7, 1.15, .85, 1.2, .9, 1.2, .9, 1.15, .8], 6, (i, k) => (i + k) % 2 ? 0xeef1f3 : 0xc6ced4, { capStart: true, capEnd: true });
      K.bands({ P: y => [0, y, 0], R: () => .62 }, [-.8, 1.6, 4], 0x5a3a2a, 1.5, .2); K.bands(S, [6.9], 0x5a3a2a, 1.5, .3);
      b.sheet(K.xy([[0, -2.6], [3.4, -5.6], [1.6, -5.9], [0, -4.6], [-1.6, -5.9], [-3.4, -5.6]], [0, 0, 0], 0), 0x7c92a8, .26, { c: [0, -4.2, 0] });
      b.at(9); b.glow(); [[0, 9.6, -1.5, 1.6, .5], [.8, 8.6, -1.3, 1.1, .4], [-.7, 8.9, -1.2, 1.2, .36]].forEach(q => b.gem([q[0], q[1], q[2]], q[4], 0xa8e8ff, [1, q[3] / q[4], 1])); b.solid(); b.box([0, 8.4, -.9], .9, .3, .4, 0xdfe6ea); b.free();
      K.spool(9, 1.75, 1.3, .9, 0xf5eedb, 0x7c92a8, 0x5a3a2a);
      K.strung(S, { ys: [15, 21.5, 27.5, 33], off: 1.45, stem: 0xc4b08c, eye: 0xa8e8ff, from: [0, 9.6, 2.9], tip: len, line: 0xe6f6ff });
      return { len, ha: 7, flex: .85 };
    },
    'rod-drowncoil'(b, K) {
      const len = 34, S = K.blank({ y0: 5, y1: len, r0: .5, r1: .14, color: [0x2c382f, 0x55664f] });
      K.handle(-3.6, 5.2, .7, 0x4d4030, 0x2c382f); K.bands(S, [-1, .6, 2.2, 3.8], ROPE, .0, .2);
      b.jit(.3); const path = K.helix(S, 5.5, 29.5, 3.1, t => 1.15 - t * .5, t => .2 + .5 * Math.sin(clamp(t * 1.25, 0, 1) * PI) * (1 - t * .25) + t * .2, 4, (i, k) => k === 2 ? 0xbfd89a : i % 2 ? 0x2f7f5c : 0x45a074, 26, 1.2); b.jit(.18);
      const h = path[path.length - 1]; b.at(29.5);
      const hd = [h[0] * .2, 31.2, h[2] * .2 + 1.4];
      b.loft([h, [h[0] * .6, 30.5, h[2] * .6 + .5], hd], [.45, .6, .75], 5, 0x3a9068, { capEnd: true });
      b.sheet([[hd[0] - .7, hd[1] + .1, hd[2]], [hd[0], hd[1] + .9, hd[2] + 2.7], [hd[0] + .7, hd[1] + .1, hd[2]]], 0x2f7f5c, .35);                    // upper jaw
      b.sheet([[hd[0] - .6, hd[1] - .4, hd[2]], [hd[0], hd[1] - 1.5, hd[2] + 2.2], [hd[0] + .6, hd[1] - .4, hd[2]]], 0xbfd89a, .22);                   // lower jaw
      for (const s of [-1, 1]) { b.spike([hd[0] + s * .3, hd[1] + .45, hd[2] + 1.7], [hd[0] + s * .3, hd[1] - .45, hd[2] + 1.9], .14, 0xfaf5e6); b.sheet([[hd[0] + s * .5, hd[1] + .3, hd[2] - .2], [hd[0] + s * 2.6, hd[1] + 1.9, hd[2] - 1.3], [hd[0] + s * 2.2, hd[1] + .1, hd[2] - 1.5], [hd[0] + s * 1.9, hd[1] - 1.3, hd[2] - 1.1]], 0x2aa6a0, .1); }
      b.glow(); for (const s of [-1, 1]) b.gem([hd[0] + s * .62, hd[1] + .5, hd[2] + .6], .3, 0xffe35a); b.solid(); b.free();
      b.torus([0, -4.3, -.7], [1, 0, 0], 1.0, .3, 7, 4, 0x2f7f5c, TAU * .7, 1.2);
      b.at(7.2); b.torus([0, 7.2, 1.8], [1, 0, 0], 1.3, .42, 8, 4, (i, k) => i % 2 ? 0x2f7f5c : 0x45a074); b.gem([0, 7.2, 1.8], .6, GOLD, [1.6, 1, 1]); b.free();
      K.strung(S, { ys: [14, 20.5, 26], off: 1.9, stem: 0x55664f, eye: GOLD, from: [0, 8, 3.2], tip: len, line: 0xd8f0d0 });
      return { len, ha: 5.5, flex: 1.1 };
    },
    'rod-keptone'(b, K) {
      const len = 33, S = K.blank({ y0: 5, y1: len, r0: .5, r1: .14, color: [0xd6c8a8, 0xefe6cf], crook: u => [0, 2.2 * Math.pow(u, 7)] });
      K.handle(-2.6, 5.2, .66, 0xb4302a, OLDBONE); K.bands(S, [-1.2, .2, 1.6, 3, 4.4], 0x7d1f1c, .0, .16); b.spike([0, -2.6, 0], [0, -5.2, 0], .5, BONE, 5);
      for (const y of [10.5, 21.5, 27.5]) { b.at(y); b.gem(S.P(y), .85, OLDBONE, [1, .75, 1]); b.free(); }
      b.at(16);
      for (const s of [-1, 1]) {                                                                            // two pincers
        b.gem([s * 1.5, 15.2, -.2], 1.0, 0xe2d6bb, [1.25, .9, .8]);
        K.horn([[s * 1.9, 15.6, -.2], [s * 3.6, 16.8, -.2], [s * 4.6, 18.9, -.2], [s * 4.3, 21.2, -.2]], .75, 0xefe6cf, 4);
        K.horn([[s * 1.7, 16, -.2], [s * 2.3, 17.8, -.2], [s * 3.2, 19.4, -.2], [s * 3.8, 20.6, -.2]], .42, 0xd6c8a8, 4);
        for (let i = 0; i < 3; i++) b.spike([s * (3.9 + i * .28), 17.4 + i * 1.1, -.2], [s * (3.2 + i * .3), 17.9 + i * 1.1, -.2], .16, 0xfaf5e6);
        K.horn([[s * .4, 12.6, 0], [s * 2.2, 12.2, -.4], [s * 3.6, 10.9, -.6]], .26, OLDBONE, 3);
      }
      for (const a of [-.9, -.3, .3, .9]) K.horn([[0, 14.4, -.4], [Math.sin(a) * 1.6, 14.6, -1.5 - Math.cos(a) * .6], [Math.sin(a) * 1.5, 16.4, -2.6], [Math.sin(a) * .7, 17.7, -2.5]], .22, BONE, 3);
      b.glow(); b.ball([0, 16.1, -1.7], 1.05, 0x62b8ff, 6); b.solid(); b.free();
      K.ribbon([0, 9, -.4], 5.6, .42, 0xc23a30, { lean: [.9, -1.2], segs: 5 }); K.ribbon([0, 9, -.4], 4.2, .38, 0x9a2a26, { lean: [-.9, -.8], segs: 4 });
      b.at(7.2); b.loft([[-.45, 7.2, 1.7], [.45, 7.2, 1.7]], 1.3, 7, OLDBONE, { capStart: true, capEnd: true }); b.loft([[-.3, 7.2, 1.7], [.3, 7.2, 1.7]], 1.42, 7, 0xb4302a); b.box([0, 7.2, .6], .24, .3, .6, OLDBONE); b.free();
      K.strung(S, { ys: [13, 20, 26.5], off: 1.5, stem: OLDBONE, from: [0, 7.9, 2.9], tip: len, line: 0xd0403a, lineR: .1 });
      return { len, ha: 5.5, flex: 1.1 };
    },
    'relic-mirrorkoi-rod'(b, K) {
      const len = 32, blot = rng(77), pat = []; for (let i = 0; i < 80; i++) pat.push(blot());
      const S = K.blank({ y0: 5, y1: len, r0: .56, r1: .14, sides: 6, segs: 12, color: (u, k, i) => { const v = pat[(i * 6 + k) % 80], w = pat[(i * 3 + (k >> 1)) % 80]; return w > .62 ? 0xf0702a : v > .86 ? 0x1c1a1e : 0xfbf6ee; } });
      K.handle(-2.2, 5.2, .7, 0xfbf6ee, GOLD); K.bands(S, [5.4], GOLD, 1.9, .3);
      K.ribbon([0, -2.6, -.3], 7.5, 2.6, 0xf0702a, { color2: 0xfbe0c8, lean: [1.6, -1], segs: 6, amp: .5, wdir: [.4, 0, 1] }); K.ribbon([0, -2.6, .3], 6.8, 2.4, 0xfbf6ee, { color2: 0xf0702a, lean: [-1.6, 1], segs: 6, amp: .5, wdir: [.4, 0, -1] });
      for (const s of [-1, 1]) { b.at(9); b.sheet([[s * .3, 9.6, 0], [s * 2.6, 9.8, -.4], [s * 3.9, 7.6, -.9], [s * 2.2, 6.6, -.6], [s * .4, 8, 0]], q => q < 2 ? 0xf0702a : 0xfbe0c8, .12); b.free(); }
      K.sail(S, 14, 23, 7, t => .4 + 2.4 * Math.sin(Math.pow(t, .6) * PI), [0, 0, -1], 0xf0702a, 0xfbe0c8, .3);
      b.at(7.4); b.torus([0, 7.4, 2.1], [1, 0, 0], 1.8, .3, 10, 4, GOLD); b.box([0, 7.4, .5], .22, .3, .5, GOLD);
      b.glow(); b.loft([[-.14, 7.4, 2.1], [.14, 7.4, 2.1]], 1.6, 10, 0xe6f6ff, { capStart: true, capEnd: true }); b.solid(); b.free();
      b.at(len); b.gem([0, len + .5, 0], .42, GOLD); b.free();
      K.strung(S, { ys: [13.5, 20, 26], off: 1.2, stem: GOLD, from: [0, 8.2, 3.6], tip: len, line: 0xfff6e6 });
      return { len, ha: 5.5, flex: 1.35 };
    },
    'relic-stormroc-rod'(b, K) {
      const len = 37, S = K.blank({ y0: 5, y1: len, r0: .54, r1: .15, sides: 6, segs: 12, color: (u, k, i) => i % 4 === 3 ? GOLD : b.mix(0x283352, 0x4a5f8e, u), crook: u => [0, 1.9 * Math.pow(u, 8)] });
      K.handle(-2.8, 5.2, .7, 0x2f4a86, GOLD); K.bands(S, [5.4, 6.3], GOLD, 1.9, .24);
      b.at(-2.8); for (const a of [0, 2.1, 4.2]) K.horn([[Math.cos(a) * .4, -2.9, Math.sin(a) * .4], [Math.cos(a) * 1.35, -4, Math.sin(a) * 1.35], [Math.cos(a) * .5, -5.9, Math.sin(a) * .5]], .28, 0x23262e, 3);
      b.glow(); b.ball([0, -4.5, 0], .8, 0xd8f2ff, 5); b.solid(); b.free();
      b.at(10);
      const feather = (o, ang, l, w, yaw) => { const d = [Math.sin(yaw) * Math.sin(ang), Math.cos(ang), -Math.cos(yaw) * Math.sin(ang)], wd = norm(cross(d, [Math.cos(yaw), 0, Math.sin(yaw)])), q = (t, s) => add(add(o, mul(d, l * t)), mul(wd, s * w));
        b.sheet([o, q(.3, 1), q(.75, .9), q(1, .1)], 0x40557f, .1); b.sheet([o, q(1, .1), q(.8, -.75), q(.3, -.8)], 0x2c3b60, .1); b.sheet([q(.75, .9), q(1.06, .0), q(.8, -.75), q(1, .1)], GOLD, .08); };
      for (let i = 0; i < 6; i++) feather([0, 8.6 + i * .7, -.3], .28 + i * .27, 9.8 - i * .95, 1.0, 0);
      for (const s of [-1, 1]) for (let i = 0; i < 2; i++) feather([s * .3, 8 + i * .8, -.1], .7 + i * .35, 5 - i * 1, .75, s * 1.25);
      b.free();
      b.glow(); const bolt = [[0, 19.5, -.6], [0, 21.4, -1.9], [0, 22.6, -.9], [0, 24.6, -2.1], [0, 25.8, -1], [0, 28.2, -1.6]]; b.strip(bolt, [.75, .7, .6, .55, .4, .05], [1, 0, 0], 0xcdefff); b.strip(bolt, [.75, .7, .6, .55, .4, .05], norm([0, .5, .86]), 0xfff6b8); b.solid();
      const tp = S.P(len); b.at(len); K.horn([tp, [0, len + 1.4, tp[2] + .9], [0, len + 1.1, tp[2] + 2.5], [0, len - .6, tp[2] + 3.2]], .42, 0x23262e, 4); b.free();
      K.spool(7.5, 1.7, 1.45, .9, 0x283352, GOLD, 0x4a5f8e, 8);
      K.strung(S, { ys: [14.5, 21.5, 27.5, 33], off: 1.25, stem: GOLD, from: [0, 8.1, 3.1], tip: len, line: 0xe6f4ff });
      return { len, ha: 5.5, flex: 1.2 };
    },
    'relic-reefcolossus-rod'(b, K) {
      const len = 35, S = K.blank({ y0: 4.5, y1: len, r0: .9, r1: .24, sides: 6, segs: 11, color: (u, k, i) => i % 2 ? 0x7a8884 : 0x98a8a0 });
      b.loft([[0, -2, 0], [0, 4.6, 0]], [.95, .9], 6, 0x69766f, { capStart: true, capEnd: true }); K.bands(S, [4.8, 11.5, 19.5, 27], 0x5d6a66, 1.5, .5);
      b.jit(.3); b.ball([0, -3.3, 0], 1.75, 0xdb8a58, 7); b.jit(.18);
      b.at(8.5); K.coral([0, 8.6, -.5], [0, .75, -1], 3.1, .5, 0xf07a8a, 2, 0xffd0d8); b.free();
      b.at(17.5); K.coral([.4, 17.5, -.2], [1, .9, -.3], 2.5, .42, 0xf5a04a, 2, 0xffe6a8); b.free();
      b.at(24.5); K.coral([-.3, 24.5, -.2], [-1, 1, -.4], 1.9, .34, 0x9a6ad6, 1, 0xe2c8ff); b.free();
      b.at(13.5); for (const q of [[-.8, 13.4, 0, .55], [-.6, 14.6, -.5, .4], [.7, 21.6, -.3, .45], [.2, 29.5, -.35, .34], [-.5, 6.4, .5, .5]]) { b.at(q[1]); b.loft([[q[0], q[1], q[2]], [q[0] * 1.9, q[1] + .3, q[2] * 1.9]], [q[3], q[3] * .55], 5, 0xe9e2c8, { capEnd: true }); }
      b.at(15); for (const s of [-1, 1]) b.loft([[s * .5, 15.2, -.6], [s * .9, 17.4, -1.2]], [.4, .55], 5, 0xe8c84a, { capEnd: true }); b.free();
      b.at(7.6); K.scallop([0, 6.2, 1.5], [.42, 1, .2], [0, -.2, 1], 2.7, 6, 0x4a8f9a, 0x2f6f7c, .3); K.scallop([0, 6.2, 1.5], [-.42, 1, .2], [0, -.2, 1], 2.7, 6, 0x4a8f9a, 0x2f6f7c, -.3);
      b.glow(); b.gem([0, 7.6, 2.2], .6, 0x4fe0d0, [.5, 1.6, 1.2]); b.solid(); b.free();
      K.strung(S, { ys: [14, 21, 27.5], off: 1.6, stem: 0x5d6a66, eye: 0xf07a8a, from: [0, 8.4, 2.8], tip: len, line: 0xdff2ea });
      return { len, ha: 5, flex: .8 };
    },
    'relic-xuanwu-rod'(b, K) {
      const len = 34, S = K.blank({ y0: 5, y1: len, r0: .56, r1: .15, sides: 6, color: (u, k, i) => i % 3 === 2 ? 0x3f9a78 : b.mix(0x18211f, 0x2a3a36, u) });
      K.handle(-2.4, 5.2, .72, 0x18211f, 0x3f9a78, 4); b.box([0, -3.2, 0], 1.0, .8, 1.0, 0x2a3a36); b.box([0, -4.1, 0], 1.25, .22, 1.25, 0x3f9a78);
      b.at(8.2);                                                                                             // the tortoise is the reel
      b.loft([[0, 8.2, .5], [0, 8.2, 1.2], [0, 8.2, 2.3], [0, 8.2, 3.0]], [2.3, 2.45, 1.7, 0], 6, (i, k) => i === 0 ? 0x8a7a4a : i === 1 ? ((k % 2) ? 0x1f4f44 : 0x2c6a58) : 0x3f9a78, { capStart: true, ref: [0, 1, 0], sy: 1 });
      for (const q of [[1.9, 9.8], [-1.9, 9.8], [1.9, 6.6], [-1.9, 6.6]]) b.gem([q[0], q[1], .9], .6, 0x55664a, [1.2, .8, .7]);
      b.loft([[0, 10.2, .9], [0, 11.4, 1.3], [0, 12.2, 1.5]], [.5, .55, .0], 5, 0x55664a); b.spike([0, 6.2, .9], [0, 5.1, .8], .3, 0x55664a);
      b.glow(); for (const s of [-1, 1]) b.gem([s * .32, 11.5, 1.75], .17, 0xffd65a); b.solid(); b.free();
      b.jit(.26); const path = K.helix(S, 13.5, 30.5, 2.4, t => .95 - t * .35, t => .42 - t * .2, 4, (i, k) => k === 2 ? 0xd8dccf : i % 3 === 0 ? 0x3f9a78 : 0x15181c, 22, 2.6); b.jit(.18);
      const t0 = path[0]; b.at(13.5); const hd = [t0[0] * .4, 12.9, -1.9];
      b.loft([t0, [t0[0], 13.2, t0[2] - .7], hd], [.42, .5, .62], 4, 0x15181c, { capEnd: true });
      b.sheet([[hd[0] - .6, hd[1], hd[2]], [hd[0], hd[1] - .3, hd[2] - 2.2], [hd[0] + .6, hd[1], hd[2]]], 0x15181c, .32); b.strip([[hd[0], hd[1] - .3, hd[2] - 2.1], [hd[0], hd[1] - .9, hd[2] - 3.2]], [.3, .05], [1, 0, 0], 0xd0403a);
      b.glow(); for (const s of [-1, 1]) b.gem([hd[0] + s * .5, hd[1] + .28, hd[2] - .6], .24, 0xff6a3a); b.solid(); b.free();
      b.hang([0, -4.3, 0], { len: 5 }); b.loft([[0, -4.3, 0], [0, -5.6, 0]], .07, 3, 0x15181c); b.torus([0, -6.6, 0], [0, 0, 1], .95, .3, 8, 3, 0x6fd0a8); b.loft([[0, -7.6, 0], [0, -8.4, 0], [0, -9.8, 0]], [.14, .36, .46], 5, 0x15181c, { capEnd: true }); b.unhang();
      K.strung(S, { ys: [15, 21.5, 27], off: 1.7, stem: 0x3f9a78, eye: 0x6fd0a8, from: [0, 10.4, 2.4], tip: len, line: 0xdcefe4 });
      return { len, ha: 5.5, flex: 1.0 };
    },
    'relic-lanternwidow-rod'(b, K) {
      const len = 36, kn = [[0, 0], [.3, -1.9], [.56, 1.3], [.8, -1.1], [1, 2.6]];
      const crook = u => { for (let i = 1; i < kn.length; i++) if (u <= kn[i][0]) return [0, lerp(kn[i - 1][1], kn[i][1], (u - kn[i - 1][0]) / (kn[i][0] - kn[i - 1][0]))]; return [0, 2.6]; };
      const S = K.blank({ y0: 5, y1: len, r0: .5, r1: .12, segs: 20, color: [0x17121d, 0x53305e], crook });
      K.handle(-1.4, 5.2, .62, 0x241a2c, 0x17121d);
      b.jit(.3); b.loft([[0, -1.2, 0], [0, -2.4, -.3], [0, -4.4, -.6], [0, -6, -.3], [0, -6.9, .2]], [.5, 1.7, 2.05, 1.3, 0], 6, 0x120e17); b.jit(.18);
      b.sheet([[0, -3, -2.75], [.7, -3.8, -2.72], [0, -4.5, -2.7], [.7, -5.2, -2.5], [0, -5.9, -2.2], [-.7, -5.2, -2.5], [0, -4.5, -2.7], [-.7, -3.8, -2.72]].filter((_, i) => i !== 6), 0xd02a36, .12);
      for (let i = 1; i < 4; i++) { const y = 5 + kn[i][0] * (len - 5), p = S.P(y); b.at(y); b.gem(p, .78 - i * .1, 0xa0283a); b.free(); }
      for (let i = 0; i < 9; i++) { const y = 8 + i * 3, p = S.P(y); b.at(y); b.spike(p, [p[0] + (i % 2 ? .9 : -.9), y + .6, p[2] - .5], .1, 0x53305e); b.free(); }
      b.at(6); for (const q of [[1, -.4, 1], [-1, -.4, 1], [.55, -1, .9], [-.55, -1, .9]]) b.loft([[q[0] * .3, 6, q[1] * .3], [q[0] * 2.6 * q[2], 8.6, q[1] * 2.6], [q[0] * 4.4 * q[2], 5.2, q[1] * 4.6], [q[0] * 4.9 * q[2], 2.6, q[1] * 5.2]], [.3, .26, .17, 0], 3, 0x241a2c, { capStart: true });
      b.free();
      const j = S.P(5 + .8 * (len - 5));
      K.lantern([0, j[1] - .2, j[2] - .4], 1.6, 1.25, 0xffb04a, 0x17121d, 6, 0xd02a36);
      K.strung(S, { ys: [5 + .3 * (len - 5) + 3, 5 + .56 * (len - 5), 30], off: 1.0, stem: 0x53305e, eye: 0xe8e2f4, from: [0, 4.4, .7], tip: len, line: 0xe8e2f4, lineR: .06 });
      return { len, ha: 5.5, flex: 1.05 };
    },
  };

  // an unknown rod: grown from its id, so nothing is ever missing
  function genericRod(id) {
    return (b, K) => {
      const r = rng(Math.imul(hashStr(id), 2654435761)), relic = id.indexOf('relic-') === 0, pick = a => a[Math.floor(r() * a.length)];
      const pal = pick([[0x2f4a86, 0xcfe0ee, GOLD, 0x7dfce0], [0x6a2a5a, 0xf0a0c0, BONE, 0xffd65a], [0x1f5a4a, 0x9fe0b0, BRASS, 0x8ff5ff], [0x5a2a1c, 0xf0702a, 0x1c1a1e, 0xfff38a], [0x33363f, 0x9aa8b8, COPPER, 0xff6a3a]]);
      const len = 29 + Math.floor(r() * 8), S = K.blank({ y0: 5, y1: len, r0: .52, r1: .14, sides: 4 + Math.floor(r() * 3), twist: r() < .4 ? .4 : 0, color: [pal[0], pal[1]], crook: r() < .4 ? u => [0, 2 * Math.pow(u, 6)] : null });
      K.handle(-3, 5.2, .68, pal[0], pal[2]); K.bands(S, [5.4, 12, 19, 26].slice(0, 2 + Math.floor(r() * 3)), pal[2], 1.9, .26);
      if (r() < .6) K.sail(S, 8, 14 + r() * 10, 8, t => .5 + (2 + r() * 2) * Math.sin(Math.pow(t, .6) * PI), [0, 0, -1], pal[1], pal[0], .3);
      else for (let i = 0; i < 5; i++) { const y = 10 + i * 3.6, p = S.P(y); b.at(y); for (const s of [-1, 1]) b.spike(p, [p[0] + s * 2, y + 1.2, p[2] - .6], .22, pal[2]); b.free(); }
      if (r() < .6) K.tassel([0, 12 + r() * 6, -.4], 3 + r() * 2, pal[2], pal[1]); else K.ribbon([0, 20 + r() * 5, -.3], 5 + r() * 3, 1.2, pal[1], { color2: pal[2], lean: [0, -1.5] });
      if (relic || r() < .5) { b.at(len); b.glow(); b.gem([0, len + .8, -.2], .5, pal[3], [1, 1.9, 1]); b.solid(); b.free(); }
      if (r() < .5) K.spool(7.3, 1.6, 1.35, .95, pal[0], pal[2], pal[1]); else { b.at(7.3); b.torus([0, 7.3, 1.9], [1, 0, 0], 1.5, .3, 9, 4, pal[2]); b.gem([0, 7.3, 1.9], .6, pal[3]); b.box([0, 7.3, .5], .2, .25, .5, pal[2]); b.free(); }
      K.strung(S, { ys: [13.5, 20, 26].filter(y => y < len - 2), off: 1.2, stem: pal[2], from: [0, 7.9, 3], tip: len });
      return { len, ha: 5.5, flex: 1.2 };
    };
  }

  // ------------------------------------------------------------------------------------------------ the twelve harpoons
  // make(b, K) returns { back, front, flex }; the point is marked 'tip', the butt 'butt', the rope tie 'rope'
  const shaftEnds = (b, S, back, front, ropeY) => { b.mark('tip', [0, front, 0]); b.mark('butt', [0, -back, 0]); b.mark('rope', S.P(ropeY === undefined ? -back + 1 : ropeY)); };
  const HARPOON_MAKERS = {
    h1(b, K) {
      const back = 12, front = 18, S = K.blank({ y0: -back, y1: 12.6, r0: .5, r1: .4, segs: 8, color: [0x7d6d5a, 0x9c8c74], crook: u => [Math.sin(u * 6) * .45 * Math.sin(u * PI), Math.cos(u * 4.4) * .3 * Math.sin(u * PI)] });
      K.bands(S, [9.6, 10.3, 11, 11.7, 12.4], ROPE, 1.5, .26); K.bands(S, [-1, -.3, .4, 1.1], DARKROPE, 1.3, .24);
      b.at(12); b.loft([S.P(10), [0, 13.2, 0]], [.34, .3], 4, IRON); b.sheet(K.xy([[0, 6], [.95, 2.4], [.45, 0], [-.45, 0], [-.7, 2.2]], [0, 12, 0]), q => q === 0 || q === 4 ? 0x9aa8b0 : IRON, .34, { c: [0, 14.4, 0] });
      b.sheet(K.xy([[-.55, 3.4], [-2.5, .7], [-.55, 1.5]], [0, 12, 0]), 0x9aa8b0, .22); b.free();
      b.at(-8); b.spike(S.P(-7.5), [1.4, -6.4, -.3], .2, 0x7d6d5a); b.free();
      K.loop([0, -back + .6, 0], 1.6, ROPE);
      shaftEnds(b, S, back, front); return { back, front, flex: .2 };
    },
    h2(b, K) {
      const back = 13.5, front = 19.5, S = K.blank({ y0: -back, y1: 12.6, r0: .44, r1: .38, segs: 6, sides: 6, color: [0x9a7a4a, 0xb89864] });
      b.loft([[0, -3.4, 0], [0, -2.8, 0], [0, 0, 0], [0, 3.6, 0], [0, 4.2, 0]], [.5, .78, .86, .74, .5], 6, (i, k) => (k + i) % 3 ? CLOTH : 0xa4b468, { capStart: true, capEnd: true }); K.bands(S, [-3.2, 4], DARKROPE, 1.7, .26);
      K.bands(S, [-11.6, -10.9, -10.2, -9.5, -8.8, -8.1, -7.4], DARKROPE, 1.45, .28);
      K.socket(S, 10.4, 13, IRON, 1.9); K.head(12.6, 6.9, 1.25, IRON, 0xa9b6be, [[.2, 1.6, 0]]);
      b.hang([0, -back + .5, 0], { len: 4 }); for (let i = 0; i < 3; i++) b.torus([i * .14 - .14, -back - 1.3 - i * .12, i * .12], [.2 * (i - 1), 0, 1], 1.5 - i * .14, .17, 8, 3, i % 2 ? 0x9a8458 : ROPE); b.gem([0, -back + .4, 0], .34, ROPE); b.unhang();
      shaftEnds(b, S, back, front); return { back, front, flex: .2 };
    },
    h3(b, K) {
      const back = 14, front = 20, S = K.blank({ y0: -back, y1: 14.6, r0: .42, r1: .36, segs: 6, sides: 6, color: [0x463d30, 0x5d5140] });
      K.bands(S, [-12.5, -6, 7], IRON, 1.6, .34); K.bands(S, [-1.2, -.4, .4, 1.2], 0x8a7a5c, 1.4, .26);
      b.at(14.4); b.loft([S.P(12), [0, 15, 0]], [.52, .34], 5, IRON, { capStart: true });
      b.sheet(K.xy([[0, 5.6], [2.9, -.9], [1.05, .8], [.4, 0], [-.4, 0], [-1.05, .8], [-2.9, -.9]], [0, 14.4, 0]), q => q === 0 || q === 6 ? 0xb4c0c8 : 0x76838c, .34, { c: [0, 16.4, 0] });
      b.sheet(K.xy([[0, 4.6], [1.3, 1.2], [0, .2], [-1.3, 1.2]], [0, 14.4, 0], PI / 2), 0x76838c, .2); b.free();
      K.ribbon([0, 11.6, -.4], 5.4, 1.1, RED, { color2: 0x8f2420, lean: [.8, -1.6], segs: 5, amp: .45 }); K.ribbon([0, 11.6, -.4], 3.8, .9, 0xc8452c, { lean: [-.9, -1], segs: 4, amp: .45 });
      b.torus([0, -back - .9, 0], [1, 0, 0], 1.0, .2, 8, 4, IRON);
      shaftEnds(b, S, back, front); return { back, front, flex: .18 };
    },
    h4(b, K) {
      const back = 13, front = 19, S = K.blank({ y0: -back, y1: 14.2, r0: .52, r1: .46, segs: 8, color: [0xcdbf9c, 0xeee5cc], crook: u => [0, -Math.sin(u * PI) * .9] });
      for (const y of [-12.4, 14]) { b.at(y); b.gem(S.P(y), .95, OLDBONE, [1, .7, 1]); b.free(); }
      b.loft([[0, -2.6, -.8], [0, 0, -.9], [0, 2.8, -.8]], [.62, .74, .62], 6, 0x5a3a2a, { capStart: true, capEnd: true }); K.bands({ P: y => [0, y, -.85], R: () => .5 }, [-2.2, -.7, .7, 2.2], 0xc9b48a, 1.6, .16);
      b.at(14); K.horn([[0, 14, 0], [.5, 16.6, 0], [2.3, 18.6, 0], [4.3, 18.3, 0], [5.2, 16.2, 0], [4.6, 13.9, 0]], .62, 0xf4eedc, 5);
      K.horn([[0, 14.4, 0], [-.5, 16.6, 0], [-.3, front, 0]], .44, 0xeee5cc, 4);
      for (const q of [[9.6, -1], [7.2, 1]]) K.horn([[0, q[0] + .8, -.3], [q[1] * 1.3, q[0] + .2, -.4], [q[1] * 2.3, q[0] - 1.6, -.5]], .3, 0xf4eedc, 3);
      b.free();
      b.hang([0, -back + .4, 0], { len: 4 }); b.loft([[0, -back + .4, 0], [0, -back - 1.6, 0]], .07, 3, 0x5a3a2a); for (const s of [-1, 0, 1]) b.spike([s * .5, -back - 1.5, 0], [s * .8, -back - 3.4, 0], .26, 0xf4eedc, 4); b.unhang();
      b.mark('tip', [-.3, front, 0]); b.mark('butt', [0, -back, 0]); b.mark('rope', [0, -back + 1, 0]); return { back, front, flex: .16 };
    },
    h5(b, K) {
      const back = 15, front = 21, S = K.blank({ y0: -back, y1: 13.2, r0: .44, r1: .4, segs: 6, sides: 6, color: (u, k, i) => i % 2 ? 0xa87a34 : 0xc49440 });
      K.bands(S, [-13.6, -4, 4, 9.4], 0x4fa08a, 1.7, .32); b.spike([0, -back, 0], [0, -back - 2.4, 0], .5, 0x4fa08a, 5);
      b.at(13); b.loft([[-2.5, 13.2, 0], [0, 13.6, 0], [2.5, 13.2, 0]], [.36, .6, .36], 5, 0xc49440, { capStart: true, capEnd: true }); b.gem([0, 13.4, 0], .95, 0x4fa08a, [1, .8, 1]);
      K.horn([[0, 13.6, 0], [0, 17, 0], [0, front, 0]], .5, 0xd9b45a, 4);
      for (const s of [-1, 1]) { K.horn([[s * 2.5, 13.2, 0], [s * 2.9, 15.4, 0], [s * 2.5, 19.2, 0]], .42, 0xd9b45a, 4); b.sheet(K.xy([[s * 2.6, 3.4], [s * 3.9, 2.0], [s * 2.8, 2.6]], [0, 13.2, 0]), 0xc49440, .16); b.sheet(K.xy([[.25 * s, 5.6], [s * 1.25, 4.3], [s * .3, 4.8]], [0, 13.2, 0]), 0xc49440, .16); }
      K.coral([.3, 11.4, -.2], [.8, .8, -.6], 1.5, .26, 0xf07a8a, 1); K.coral([-.3, 10.6, .2], [-.9, .6, .5], 1.2, .22, 0xf5a04a, 1); b.free();
      K.ribbon([0, 9.2, -.4], 5, 1.0, 0x4fa08a, { color2: 0x2f7f72, lean: [.6, -1.5], segs: 5 });
      shaftEnds(b, S, back, front); return { back, front, flex: .15 };
    },
    h6(b, K) {
      const back = 14, front = 23, S = K.blank({ y0: -back, y1: 10.6, r0: .5, r1: .46, segs: 6, sides: 6, color: (u, k, i) => (k + i) % 2 ? 0x34465c : 0x445a74 });
      for (let i = 0; i < 6; i++) K.bands(S, [-3.6 + i * 1.5], i % 2 ? 0xe8dcc0 : 0xcfc19c, 1.35, .2);
      K.socket(S, 8.6, 11, 0xe8dcc0, 2.2);
      b.at(10.8); b.sheet(K.xy([[0, 12.2], [.75, 11.2], [1.25, 0], [-1.25, 0], [-.75, 11.2]], [0, 10.8, 0]), q => q === 2 ? 0x9a9484 : 0xbdb7a2, .36, { c: [0, 16, 0] });
      for (let i = 0; i < 7; i++) for (const s of [-1, 1]) { const y = 11.8 + i * 1.5, w = lerp(1.2, .8, i / 6); b.sheet([[s * w, y + .5, 0], [s * (w + 1.55), y - .1 + i * .04, 0], [s * w, y - .4, 0]], 0xf7f1df, .2); }
      b.free();
      b.sheet(K.xy([[0, -back + .6], [.5, -back - 1], [3.1, -back - 4.6], [.9, -back - 2.8], [0, -back - 3.4], [-.7, -back - 2.4], [-1.9, -back - 3.2], [-.5, -back - 1]], [0, 0, 0]), 0x34465c, .22, { c: [0, -back - 1.8, 0] });
      shaftEnds(b, S, back, front); return { back, front, flex: .12 };
    },
    h7(b, K) {
      const back = 16, front = 22, S = K.blank({ y0: -back, y1: 12.4, r0: .44, r1: .4, segs: 6, sides: 6, color: [0x3d2f78, 0x5a48a0] });
      K.bands(S, [-12, 2.6, 11.6], 0x3fb7a8, 1.8, .34);
      b.at(2.6); for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + .78; b.spike([0, 2.6, 0], [Math.cos(a) * 2.0, 2.9, Math.sin(a) * 2.0], .34, 0x3d2f78, 4); } b.free();
      b.at(12.4); b.gem([0, 12.6, 0], 1.05, 0x2f9a8e, [1, 1.1, .8]);
      for (const s of [-1, 1]) {
        K.horn([[s * .3, 12.8, 0], [s * 2.2, 14.6, 0], [s * 2.5, 17.6, 0], [s * 1.5, 20.4, 0], [s * .8, front, 0]], .55, 0x56d6c4, 4);
        b.sheet(K.xy([[s * 2.3, 3.6], [s * 3.5, 2.8], [s * 2.5, 2.2]], [0, 12.4, 0]), 0x3fb7a8, .18);
        b.sheet(K.xy([[s * .4, -.2], [s * 3.9, -1.1], [s * 4.9, -3.6], [s * 3.1, -2.6], [s * 2.5, -4.1], [s * 1.5, -2.8], [s * .5, -3.3]], [0, 12.4, 0]), q => q % 2 ? 0x56d6c4 : 0x2f9a8e, .12, { c: [s * 1.9, 10.6, 0] });
      }
      b.glow(); b.gem([0, 14.9, 0], .5, 0xa8fff0, [1, 1.7, 1]); b.solid(); b.free();
      K.ribbon([0, 2.3, -.4], 7, 1.1, 0x5a48a0, { color2: 0x3d2f78, lean: [1.3, -1.4], segs: 6, amp: .45 }); K.ribbon([0, 2.3, .4], 5.4, 1.0, 0x7a62c8, { lean: [-1.3, 1.2], segs: 5, amp: .45 });
      b.sheet(K.xy([[0, -back + .4], [2.3, -back - 2], [.8, -back - 1.6], [0, -back - 3.4], [-.8, -back - 1.6], [-2.3, -back - 2]], [0, 0, 0]), 0x3fb7a8, .2);
      b.mark('tip', [0, front, 0]); b.mark('butt', [0, -back, 0]); b.mark('rope', [0, -back + 1, 0]); return { back, front, flex: .14 };
    },
    h8(b, K) {
      const back = 16, front = 23, S = K.blank({ y0: -back, y1: 14, r0: .46, r1: .42, segs: 7, sides: 4, twist: .4, color: [0x2a323d, 0x4c5a6c] });
      K.helix(S, 3.6, 12.4, 5, () => .58, .16, 3, COPPER, 22);
      [[-4.6, 1.2], [-3.3, 1.0], [-2.1, .82]].forEach(q => b.loft([[0, q[0] - .3, 0], [0, q[0], 0], [0, q[0] + .3, 0]], [q[1] * .55, q[1], q[1] * .55], 6, 0xe9e6dc, { capStart: true, capEnd: true }));
      b.at(14); b.loft([[0, 13, 0], [0, 14.6, 0], [0, 16.4, 0], [0, front, 0]], [.5, 1.05, .8, 0], 4, (i, k) => k % 2 ? 0xc6d2da : 0x8e9ca8, { capStart: true });
      b.glow(); for (const s of [-1, 1]) b.sheet(K.xy([[s * .6, 1.6], [s * 2.4, 3.4], [s * 1.5, 3.6], [s * 3.1, 6.2], [s * 1.2, 4.4], [s * 2.0, 4.2], [s * .6, 2.8]], [0, 13, 0]), 0xfff38a, .12, { c: [s * 1.5, 16.6, 0] });
      b.gem([0, 13.2, 0], .7, 0xfff7b8); b.solid(); b.free();
      b.ball([0, -back - .7, 0], .95, COPPER, 6); b.hang([0, -back - 1.5, 0], { len: 3.6 }); for (let i = 0; i < 4; i++) b.gem([0, -back - 2.1 - i * .85, 0], .42, i % 2 ? IRON : 0x8e9ca8, [i % 2 ? 1 : .5, 1.1, i % 2 ? .5 : 1]); b.unhang();
      shaftEnds(b, S, back, front, -back); return { back, front, flex: .12 };
    },
    h9(b, K) {
      const back = 16, front = 24, S = K.blank({ y0: -back, y1: 13.4, r0: .56, r1: .5, segs: 9, sides: 5, color: (u, k, i) => b.mix(0x2f7f8a, 0xd9722c, u + (i % 2 ? .1 : -.04)) });
      for (let i = 0; i < 9; i++) { const y = -13 + i * 3; b.gem(S.P(y), .82, b.mix(0x2f7f8a, 0xd9722c, i / 8), [1, .5, 1]); if (i !== 4) for (const s of [-1, 1]) b.spike([s * .4, y, 0], [s * (i % 2 ? 1.9 : 1.4), y + 1.0, i % 2 ? .5 : -.5], .24, 0xf2d9a0); }
      b.at(13.4); b.gem([0, 13.8, 0], 1.6, 0xc8452c, [1.15, .95, .8]);
      K.horn([[.3, 14.4, 0], [2.7, 16.2, 0], [3.5, 19.4, 0], [2.4, 22.4, 0], [.9, front, 0]], 1.3, 0xd9532e, 5);                                     // the big finger
      K.horn([[-.5, 14.6, 0], [-1.9, 16.6, 0], [-1.6, 19.6, 0], [-.4, 21.6, 0]], .82, 0xe8743c, 5);                                               // the thumb
      for (let i = 0; i < 4; i++) { b.spike([2.3 - i * .12, 17 + i * 1.3, 0], [1.3 - i * .16, 17.3 + i * 1.3, 0], .26, 0xfaf0d8); if (i < 3) b.spike([-1.0 + i * .12, 17.4 + i * 1.3, 0], [-.2 + i * .1, 17.7 + i * 1.3, 0], .22, 0xfaf0d8); }
      for (const q of [[3.9, 17.2, 4.9, 16.4], [3.9, 19.6, 5, 19.8], [3.1, 21.8, 4, 22.8], [-2.3, 17, -3.3, 16.4], [-2.2, 19.2, -3.2, 19.6]]) b.spike([q[0] * .82, q[1], 0], [q[2], q[3], 0], .28, 0x8a2f2a);
      b.free();
      K.horn([[0, -back, 0], [.4, -back - 1.6, 0], [1.5, -back - 2.8, 0]], .5, 0x2f7f8a, 4);
      K.ribbon([0, 11.4, -.5], 6.4, .34, 0xd9532e, { lean: [1.6, -2], segs: 5, amp: .5 }); K.ribbon([0, 11.4, -.5], 5.2, .3, 0xe8743c, { lean: [-1.6, -1.6], segs: 5, amp: .5 });
      b.mark('tip', [.9, front, 0]); b.mark('butt', [0, -back, 0]); b.mark('rope', [0, -back + 1, 0]); return { back, front, flex: .1 };
    },
    h10(b, K) {
      const back = 16, front = 25, S = K.blank({ y0: -back, y1: 11, r0: .5, r1: .46, segs: 6, sides: 5, color: [0x5d2420, 0x8a352c] });
      K.bands(S, [-12.6, -11.8, -11, -2, -1.2, -.4, .4, 1.2, 2], 0xd9a06a, 1.4, .22);
      b.at(11); b.gem([0, 11.4, 0], 1.25, 0xd9722c, [1, 1.2, .9]);
      const n = 8, spineX = t => .3 + Math.sin(t * 1.5) * 1.3, edge = t => -(.5 + 5.4 * Math.pow(Math.sin(Math.pow(t, .62) * PI), .9)), sp = [], ed = [];
      for (let i = 0; i <= n; i++) { const t = i / n, y = 11.6 + t * 13.4; sp.push([spineX(t), y, 0]); ed.push([spineX(t) + edge(t), y - 2.6 * (1 - t) * Math.sin(t * PI), 0]); }
      b.jit(.06);
      for (let i = 0; i < n; i++) { const c = b.mix(0xe8762c, 0x4f9ee0, Math.pow((i + .5) / n, .8)), c2 = b.mix(c, 0x1c2f5c, .28), m = mixv(mixv(sp[i], sp[i + 1], .5), mixv(ed[i], ed[i + 1], .5), .5);
        for (const s of [-1, 1]) { const mm = [m[0], m[1], s * .16]; b.face(sp[i], sp[i + 1], mm, c, [m[0], m[1], 0]); b.face(sp[i + 1], ed[i + 1], mm, c, [m[0], m[1], 0]); b.face(ed[i + 1], ed[i], mm, c2, [m[0], m[1], 0]); b.face(ed[i], sp[i], mm, c2, [m[0], m[1], 0]); } }
      b.jit(.18);
      b.loft(sp, sp.map((_, i) => lerp(.62, .08, i / n)), 4, i => b.mix(0x7a2f2a, 0xbfe0f8, i / n), { capStart: true });
      for (const i of [1, 2, 3, 4, 5, 6]) { const o = norm(sub(ed[i], sp[i])); b.loft([mixv(sp[i], ed[i], .15), add(ed[i], mul(o, i % 2 ? 1.9 : .9))], [.2, 0], 3, 0xf4ecd8); }
      for (const q of [[1.9, .9, 0], [-1.7, 1.1, .5], [.6, -.3, 1.7], [.4, -.2, -1.7], [1.7, -1.3, 0]]) b.spike([q[0] * .3, 11.4 + q[1] * .3, q[2] * .3], [q[0] * 1.5, 11.4 + q[1] * 1.6, q[2] * 1.5], .34, 0xe6dcc0, 4);
      b.glow(); for (const s of [-1, 1]) b.gem([.1, 11.7, s * .98], .34, 0xfff0a0); b.solid(); b.free();
      b.sheet(K.xy([[0, -back + .4], [.6, -back - 1.4], [2.7, -back - 2.2], [3.2, -back - 4.4], [1.5, -back - 3.2], [.2, -back - 3.0], [-.5, -back - 1.2]], [0, 0, 0]), 0x4a86c0, .26);
      b.mark('tip', sp[n]); b.mark('butt', [0, -back, 0]); b.mark('rope', [0, -back + 1, 0]); return { back, front, flex: .1 };
    },
    h11(b, K) {
      const back = 17, front = 25, S = K.blank({ y0: -back, y1: 15, r0: .46, r1: .4, segs: 7, sides: 5, color: [0x121019, 0x2c2440] });
      K.bands(S, [-14, -1.6, 1.6, 9], 0x3a2d6a, 1.7, .3);
      b.at(15); b.loft([S.P(13), [0, 15.6, 0]], [.7, .42], 5, 0x1c1828, { capStart: true });
      for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; b.spike([Math.cos(a) * .6, 13.4, Math.sin(a) * .6], [Math.cos(a) * 1.5, 15.6, Math.sin(a) * 1.5], .26, 0xf4eedc, 3); }
      b.sheet(K.xy([[0, 10], [1.7, 4.4], [.6, 0], [-.6, 0], [-1.7, 4.4]], [0, 15, 0]), q => q === 0 || q === 4 ? 0x6a52b8 : 0x241c3c, .4, { c: [0, 19, 0] });
      b.glow();
      for (let i = 0; i < 3; i++) for (const s of [-1, 1]) { const y = 17.4 + i * 2.2, w = lerp(1.6, .8, i / 2); b.sheet([[s * w * .6, y + 1.2, 0], [s * (w + 2.5 - i * .5), y - 1.5, 0], [s * w * .5, y - .2, 0]], 0x7dfce0, .18); }
      b.gem([0, 19.6, 0], .5, 0xbffff2, [.8, 6, 1.1]); b.solid(); b.free();
      b.at(6); K.horn([[0, 6, 0], [0, 8.2, -1.7], [0, 9.4, -3.6], [0, 8.6, -5.0]], .3, 0x2c2440, 4); b.free();
      b.hang([0, 8.6, -5.0], { len: 2.4 }); b.loft([[0, 8.6, -5], [0, 7.8, -5]], .07, 3, 0x2c2440); b.glow(); b.ball([0, 6.8, -5], 1.0, 0x7dfce0, 6); b.solid(); b.unhang();
      K.ribbon([0, 1.4, -.4], 7.6, 1.5, 0x5a3a9a, { color2: 0x3a2d6a, lean: [1.4, -1.2], segs: 6, amp: .5 }); K.ribbon([0, 1.4, .4], 6, 1.3, 0x3a2d6a, { color2: 0x5a3a9a, lean: [-1.4, 1.1], segs: 5, amp: .5 });
      K.horn([[0, -back, 0], [0, -back - 1.6, .5], [0, -back - 2.8, 1.7]], .5, 0xf4eedc, 4);
      shaftEnds(b, S, back, front); return { back, front, flex: .1 };
    },
    h12(b, K) {
      const back = 17, front = 27, S = K.blank({ y0: -back, y1: 14, r0: .52, r1: .48, segs: 8, sides: 6, color: [0x2f2460, 0x4a3a8e] });
      K.helix(S, -13, 9.5, 4.5, () => .62, .17, 3, GOLD, 30);
      b.at(11); b.torus([0, 11.2, 0], [0, 1, 0], 1.75, .36, 8, 4, GOLD); for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + .78; b.spike([Math.cos(a) * 1.7, 11.3, Math.sin(a) * 1.7], [Math.cos(a) * 2.5, 13.3, Math.sin(a) * 2.5], .32, GOLD, 4); }
      b.at(14); b.gem([0, 14.2, 0], 1.25, 0x1f6f78, [1.2, 1.1, .85]);
      b.sheet(K.xy([[0, 13], [1.3, 7.2], [.7, 1.4], [-.7, 1.4], [-1.3, 7.2]], [0, 14, 0]), q => q === 0 || q === 4 ? 0xfff0c0 : 0xe2cf98, .42, { c: [0, 20.4, 0] });
      b.sheet(K.xy([[0, 10], [1.0, 5.6], [0, 1.6], [-1.0, 5.6]], [0, 14, 0], PI / 2), 0xe2cf98, .22);
      for (const s of [-1, 1]) {
        K.horn([[s * .5, 14.4, 0], [s * 2.9, 14.9, 0], [s * 4.5, 17.2, 0], [s * 4.3, 20.6, 0], [s * 3.1, 23.4, 0]], .82, i => i < 2 ? 0x1f6f78 : i < 3 ? 0x2f9a9e : GOLD, 5);
        K.horn([[s * 3.3, 15.2, 0], [s * 5.4, 14.6, 0], [s * 6.5, 12.6, 0]], .42, 0x2f9a9e, 4);
        b.sheet(K.xy([[s * .5, -.4], [s * 3.4, -1.6], [s * 5.2, -4.8], [s * 3.3, -3.6], [s * 2.6, -5.6], [s * 1.5, -3.8], [s * .5, -4.4]], [0, 11, 0]), q => q % 2 ? 0x7a62c8 : 0x3fb7a8, .14, { c: [s * 2, 8.6, 0] });
      }
      b.glow(); b.gem([0, 14.3, 1.02], .62, 0x6af0ff, [1, 1.3, .6]); b.gem([0, 14.3, -1.02], .62, 0x6af0ff, [1, 1.3, .6]); b.gem([0, 21, 0], .3, 0xcffcff, [.6, 9, 1.6]); b.solid(); b.free();
      K.ribbon([0, 10.4, -.5], 9, 1.3, 0x7a62c8, { color2: GOLD, lean: [1.6, -1.8], segs: 7, amp: .5 }); K.ribbon([0, 10.4, .5], 7.4, 1.2, GOLD, { color2: 0x4a3a8e, lean: [-1.6, 1.6], segs: 6, amp: .5 });
      for (const r of [0, PI / 2]) b.sheet(K.xy([[0, -back + .6], [2.6, -back - 1.4], [1.0, -back - 1.5], [0, -back - 4.2], [-1.0, -back - 1.5], [-2.6, -back - 1.4]], [0, 0, 0], r), r ? 0x3fb7a8 : 0x7a62c8, .18);
      shaftEnds(b, S, back, front); return { back, front, flex: .08 };
    },
  };
  function genericHarpoon(id) {
    return (b, K) => {
      const r = rng(Math.imul(hashStr(id), 2654435761)), pick = a => a[Math.floor(r() * a.length)], pal = pick([[0x463d30, IRON, RED], [0x2f2460, 0x56d6c4, GOLD], [0xcdbf9c, 0xf4eedc, 0x5a3a2a], [0x2a323d, STEEL, COPPER]]);
      const back = 13 + Math.floor(r() * 4), front = 19 + Math.floor(r() * 5), S = K.blank({ y0: -back, y1: front - 6.4, r0: .46, r1: .4, sides: 5, segs: 6, color: [pal[0], pal[0]] });
      K.bands(S, [-back + 2, -1, 1, front - 8], pal[2], 1.6, .3); K.socket(S, front - 8.6, front - 6, pal[1], 1.9);
      K.head(front - 6.6, 6.6, 1.1 + r() * .5, pal[1], pal[1], [[.15 + r() * .1, 1.4 + r(), 0], [.5, 1 + r() * .8, r() < .5 ? 0 : 1]]);
      K.ribbon([0, front - 9, -.4], 4 + r() * 3, 1, pal[2], { lean: [1, -1.4] }); K.loop([0, -back + .5, 0], 1.4, ROPE);
      shaftEnds(b, S, back, front); return { back, front, flex: .15 };
    };
  }

  // ------------------------------------------------------------------------------------------------ the living model
  function live(T, id, kind, opts) {
    opts = opts || {};
    const b = Builder(T, hashStr(id) ^ 0x51ed), K = Kit(b); K.thick = kind === 'rod' ? 1.3 : 1.12;
    const maker = kind === 'rod' ? (ROD_MAKERS[id] || genericRod(id)) : (HARPOON_MAKERS[id] || genericHarpoon(id));
    const spec = maker(b, K), rod = kind === 'rod';
    const length = rod ? spec.len : spec.back + spec.front, top = rod ? spec.len : spec.front, ha = rod ? spec.ha : 1, span = top - ha, flex = spec.flex;
    const group = new T.Group(); group.name = 'tackle:' + id;
    const meshes = [], mats = [];
    b.layers.forEach((q, li) => {
      if (!q.pos.length) return;
      const g = new T.BufferGeometry(), base = new Float32Array(q.pos), pos = new T.BufferAttribute(new Float32Array(q.pos), 3);
      pos.setUsage(T.DynamicDrawUsage); g.setAttribute('position', pos); g.setAttribute('color', new T.BufferAttribute(new Float32Array(q.col), 3));
      g.computeVertexNormals(); g.boundingSphere = new T.Sphere(new T.Vector3(0, (top - (rod ? 4 : spec.back)) / 2, 0), length * .95);
      let m = li === 0 ? new T.MeshLambertMaterial({ vertexColors: true, flatShading: true }) : new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
      m.userData.hushTackle = li === 0 ? 'solid' : 'glow';
      if (opts.material) m = opts.material(li === 0 ? 'solid' : 'glow', m) || m;
      const mesh = new T.Mesh(g, m); mesh.name = li === 0 ? 'solid' : 'glow'; mesh.castShadow = li === 0; group.add(mesh);
      meshes.push({ mesh, base, pos, anc: q.anc, sw: q.sw, glow: li === 1 }); mats.push(m);
    });
    const grip = new T.Object3D(), tip = new T.Object3D(), butt = new T.Object3D(), rope = new T.Object3D(), guides = [], marks = [];
    grip.name = 'grip'; tip.name = 'tip'; butt.name = 'butt'; rope.name = 'rope'; group.add(grip, tip, butt, rope);
    butt.position.set(0, rod ? -4 : -spec.back, 0); tip.position.set(0, top, 0);
    for (const m of b.marks) {
      let o = null;
      if (m.name === 'tip') o = tip; else if (m.name === 'butt') o = butt; else if (m.name === 'rope') o = rope; else if (m.name === 'guide') { o = new T.Object3D(); o.name = 'guide'; group.add(o); guides.push(o); }
      if (o) { o.position.set(m.p[0], m.p[1], m.p[2]); marks.push({ o, p: m.p, a: m.a, s: m.s }); }
    }
    const N = 24, tAng = new Float32Array(N + 1), tY = new Float32Array(N + 1), tZ = new Float32Array(N + 1), sw = b.swingers, out = [0, 0, 0];
    const q = new T.Quaternion(), down = new T.Vector3(), windV = new T.Vector3();
    let clock = 0, lastBend = 0, tris = 0; for (const m of meshes) tris += m.base.length / 9;
    function table(A) {
      let y = ha, z = 0; tAng[0] = 0; tY[0] = ha; tZ[0] = 0;
      for (let i = 1; i <= N; i++) { const a0 = A * Math.pow((i - 1) / N, 1.8), a1 = A * Math.pow(i / N, 1.8), am = (a0 + a1) / 2; y += Math.cos(am) * span / N; z += Math.sin(am) * span / N; tAng[i] = a1; tY[i] = y; tZ[i] = z; }
    }
    function xf(x, y, z, a, si) {
      if (si >= 0) {
        const S = sw[si], P = S.p; let dx = x - P[0], dy = y - P[1], dz = z - P[2], ax = S.ax, az = S.az;
        if (S.ribbon) { const d = clamp(-dy / S.len, 0, 1.4), k = .3 + .7 * d; ax = ax * k + Math.sin(clock * S.f - d * 2.6 + S.ph) * S.amp * d; az = az * k + Math.cos(clock * S.f * .83 - d * 2.2 + S.ph) * S.amp * .7 * d; }
        let c = Math.cos(ax), s = Math.sin(ax), t = dy * c - dz * s; dz = dy * s + dz * c; dy = t;
        c = Math.cos(az); s = Math.sin(az); t = dx * c - dy * s; dy = dx * s + dy * c; dx = t;
        x = P[0] + dx; y = P[1] + dy; z = P[2] + dz;
      }
      const ay = a === a ? a : y, ayc = ay < ha ? ha : ay > top ? top : ay, f = (ayc - ha) / span * N, i = f >= N ? N - 1 : f | 0, k = f - i;
      const ang = tAng[i] + (tAng[i + 1] - tAng[i]) * k, oy = y - ayc, c = Math.cos(ang), s = Math.sin(ang);
      out[0] = x; out[1] = tY[i] + (tY[i + 1] - tY[i]) * k + oy * c - z * s; out[2] = tZ[i] + (tZ[i + 1] - tZ[i]) * k + oy * s + z * c;
    }
    function update(dt, s) {
      s = s || {}; dt = clamp(dt || 0, 0, .05); clock = s.time === undefined ? clock + dt : s.time;
      const bend = clamp(s.bend || 0, -1.9, 1.9), strain = clamp(s.strain || 0, 0, 1), rate = dt > 0 ? (bend - lastBend) / dt : 0; lastBend = bend;
      table((bend + strain * Math.sin(clock * 37) * .03 + strain * .08 * Math.sign(bend || 1)) * flex);
      // which way is down for the hanging things, in the model's own frame
      if (s.down) down.set(s.down[0], s.down[1], s.down[2]); else { group.getWorldQuaternion(q).invert(); down.set(0, -1, 0).applyQuaternion(q); }
      if (s.wind) { windV.set(s.wind[0], 0, s.wind[1]); if (!s.down) windV.applyQuaternion(q); const g = .012 * (1 + .5 * Math.sin(clock * 1.7)); down.addScaledVector(windV, g); }
      const tx = clamp(Math.atan2(-down.z, -down.y), -2.6, 2.6), tz = clamp(Math.atan2(down.x, Math.hypot(down.y, down.z)) * (Math.cos(tx) < 0 ? -1 : 1), -1.5, 1.5);
      for (let i = 0; i < sw.length; i++) {
        const S = sw[i], k = 46 * S.stiff, c = 5.5;
        S.vx += ((tx - S.ax) * k - S.vx * c - rate * 2.2 + Math.sin(clock * 1.3 + S.ph) * 1.2) * dt; S.vz += ((tz - S.az) * k - S.vz * c + Math.cos(clock * 1.1 + S.ph) * 1.2) * dt;
        S.ax += S.vx * dt; S.az += S.vz * dt;
      }
      for (const m of meshes) {
        const B = m.base, P = m.pos.array, A = m.anc, W = m.sw;
        for (let v = 0, n = B.length / 3; v < n; v++) {
          xf(B[v * 3], B[v * 3 + 1], B[v * 3 + 2], A[v], W[v]);
          P[v * 3] = out[0]; P[v * 3 + 1] = out[1]; P[v * 3 + 2] = out[2];
        }
        m.pos.needsUpdate = true;
        if (m.glow && m.mesh.material.color) m.mesh.material.color.setScalar(.72 + (s.glow || 0) * .7 + Math.sin(clock * 3.1) * .1 + strain * .2);
      }
      for (const m of marks) { xf(m.p[0], m.p[1], m.p[2], m.a, m.s); m.o.position.set(out[0], out[1], out[2]); }
    }
    update(0, { time: 0, down: [0, -1, 0] });
    return {
      id, kind, group, length, tip, grip, butt, rope, guides, update,
      info: { triangles: tris, calls: meshes.length, swingers: sw.length, flex },
      dispose() { for (const m of meshes) m.mesh.geometry.dispose(); for (const m of mats) m.dispose(); if (group.parent) group.parent.remove(group); },
    };
  }

  // ------------------------------------------------------------------------------------------------ swings (data)
  // Seconds for each stage and the angle the tip sweeps. Per-piece rows below override these.
  const STYLES = {
    'rod:overhead': { windup: .5, release: .2, follow: .5, arc: 2.6, lift: .22, loop: .2, lag: 2.2 },
    'rod:side': { windup: .46, release: .2, follow: .5, arc: 2.8, lift: .07, loop: .16, lag: 2.0, sideLoop: true },
    'rod:roll': { windup: .75, release: .24, follow: .45, arc: 1.7, lift: .04, loop: .3, lag: 3.2 },
    'rod:flick': { windup: .22, release: .1, follow: .32, arc: 1.2, lift: .06, loop: .05, lag: 1.3 },
    'rod:two-hand': { windup: .68, release: .24, follow: .6, arc: 3.2, lift: .42, loop: .26, lag: 2.6 },
    'rod:spin': { windup: .85, release: .22, follow: .55, arc: 12.6, lift: .2, loop: .14, lag: 2.0, helix: true },
    'harpoon:javelin': { windup: .45, release: .16, follow: .42, arc: 1.6 },
    'harpoon:underhand': { windup: .42, release: .18, follow: .42, arc: 2.2 },
    'harpoon:spin': { windup: .9, release: .18, follow: .5, arc: 12.6 },
    'harpoon:two-hand': { windup: .6, release: .2, follow: .55, arc: 2.0 },
    'harpoon:hurl': { windup: .62, release: .16, follow: .6, arc: 2.2 },
  };
  // Keys: [phase, shoulderPitch, shoulderYaw, elbow, wrist, torsoTwist, lean, rodPitch, rodYaw, bend, rodRoll]
  // phase 0..1 windup (anticipation, then the back swing), 1..2 release (pause, drive, stop), 2..3 follow-through.
  const H = PI / 2;
  const KEYS = {
    'rod:overhead': [[0, .95, .1, 1.1, 0, 0, .05, .95, 0, .05, 0], [.3, 1.05, .1, .85, -.1, -.05, .14, 1.22, 0, .14, 0], [.75, 1.9, .2, 1.8, .45, .22, -.1, -.25, 0, .65, 0], [1, 2.2, .25, 2.1, .7, .3, -.2, -.8, 0, -.35, 0], [1.2, 2.25, .25, 2.05, .75, .3, -.18, -.88, 0, -.6, 0],
      [1.6, 1.85, .15, 1.2, .1, 0, .12, .15, 0, -1, 0], [1.85, 1.5, .1, .75, -.35, -.18, .22, .7, 0, .1, 0], [2.1, 1.4, .1, .65, -.4, -.22, .25, .82, 0, .7, 0], [2.4, 1.3, .1, .6, -.3, -.2, .22, .95, 0, -.3, 0], [2.7, 1.15, .1, .7, -.2, -.1, .15, 1.1, 0, .12, 0], [3, 1, .1, .9, -.1, -.05, .1, 1.2, 0, 0, 0]],
    'rod:side': [[0, .8, .3, 1.2, 0, 0, .05, 1.1, .2, .05, H], [.3, .8, .2, 1, -.1, -.15, .1, 1.2, -.2, .12, H], [.75, .9, 1.2, 1.5, .4, .55, 0, 1.36, 1.8, .6, H], [1, .95, 1.4, 1.7, .6, .75, -.05, 1.38, 2.35, -.35, H], [1.2, .95, 1.4, 1.7, .65, .78, -.05, 1.38, 2.42, -.55, H],
      [1.6, 1, .7, 1, .1, .1, .12, 1.35, 1, -1, H], [1.85, 1.05, .2, .6, -.3, -.4, .2, 1.3, .05, .15, H], [2.1, 1.05, 0, .5, -.35, -.5, .22, 1.28, -.32, .7, H], [2.5, 1, .05, .6, -.2, -.35, .15, 1.25, -.2, -.25, H], [3, .9, .2, .9, -.1, -.1, .08, 1.2, 0, 0, H]],
    'rod:roll': [[0, .9, .1, 1.1, 0, 0, .05, 1.15, 0, .05, 0], [.6, 1.5, .25, 1.5, .3, .12, -.05, .2, .25, .25, 0], [1, 1.9, .3, 1.9, .5, .2, -.12, -.4, .3, -.2, 0], [1.3, 1.9, .3, 1.9, .5, .2, -.12, -.43, .3, -.3, 0], [1.7, 1.5, .1, 1, -.1, -.05, .2, .6, .05, -.95, 0],
      [1.95, 1.1, .05, .5, -.45, -.15, .3, 1.25, 0, .25, 0], [2.3, 1, .05, .45, -.4, -.15, .3, 1.36, 0, .55, 0], [2.65, .98, .08, .6, -.25, -.1, .2, 1.3, 0, -.2, 0], [3, .95, .1, .8, -.1, -.05, .12, 1.25, 0, 0, 0]],
    'rod:flick': [[0, .9, .1, 1.2, 0, 0, .03, 1, 0, 0, 0], [.5, .95, .1, 1.35, .55, .03, 0, .35, 0, .3, 0], [1, 1, .1, 1.45, .8, .05, -.03, .05, 0, -.3, 0], [1.5, 1, .1, 1.2, -.2, 0, .05, .75, 0, -.9, 0], [1.8, 1, .1, 1.05, -.6, -.03, .08, 1.15, 0, .5, 0],
      [2.2, .98, .1, 1.05, -.5, -.03, .08, 1.25, 0, -.3, 0], [2.6, .95, .1, 1.1, -.3, -.02, .06, 1.2, 0, .15, 0], [3, .9, .1, 1.15, -.1, 0, .04, 1.15, 0, 0, 0]],
    'rod:two-hand': [[0, 1, 0, 1, 0, 0, .08, .9, 0, .05, 0], [.3, 1, 0, .8, -.1, 0, .2, 1.2, 0, .14, 0], [.8, 2.3, .1, 1.7, .4, .15, -.25, -.5, 0, .75, 0], [1, 2.7, .1, 1.9, .6, .2, -.38, -1.15, 0, -.5, 0], [1.25, 2.75, .1, 1.9, .65, .2, -.42, -1.26, 0, -.72, 0],
      [1.65, 2.1, .05, 1.1, .1, 0, .15, 0, 0, -1, 0], [1.9, 1.5, 0, .5, -.4, -.1, .42, .8, 0, .2, 0], [2.15, 1.3, 0, .4, -.45, -.12, .5, 1, 0, .85, 0], [2.5, 1.2, 0, .45, -.3, -.1, .42, 1.15, 0, -.35, 0], [3, 1, 0, .8, -.1, 0, .15, 1.2, 0, 0, 0]],
    'rod:spin': [[0, 1, .1, 1.1, 0, 0, .05, 1, 0, .05, 0], [.25, 1.6, .2, 1.3, .2, .1, 0, .7, 1.2, .4, 0], [.5, 2.2, .3, 1.5, .3, .2, -.08, .75, 3.1, .5, 0], [.75, 2.3, .3, 1.5, .3, .25, -.1, .8, 5, .6, 0], [1, 2.3, .3, 1.6, .4, .3, -.12, .85, 6.9, .7, 0],
      [1.4, 2.2, .3, 1.5, .4, .2, -.05, .8, 9.4, .85, 0], [1.7, 1.8, .1, 1, 0, -.1, .15, .5, 11.6, -1, 0], [1.9, 1.45, .1, .7, -.35, -.25, .25, .8, 12.566, .3, 0], [2.2, 1.35, .1, .6, -.4, -.25, .25, .95, 12.566, .65, 0], [2.6, 1.15, .1, .7, -.2, -.1, .15, 1.1, 12.566, -.25, 0], [3, 1, .1, .9, -.1, -.05, .1, 1.2, 12.566, 0, 0]],
    'harpoon:javelin': [[0, .6, .5, 1.6, 0, 0, .05, 1.45, 0, 0, 0], [.35, .9, .4, 1.3, 0, -.15, .15, 1.6, 0, 0, 0], [.85, 1.7, 1.5, 1.5, .2, .85, -.22, 1.25, 0, 0, 0], [1, 1.75, 1.65, 1.6, .25, .95, -.28, 1.2, 0, 0, 0], [1.25, 1.75, 1.68, 1.6, .25, .98, -.3, 1.2, 0, 0, 0],
      [1.55, 1.9, .9, 1.2, 0, .2, 0, 1.35, 0, 0, 0], [1.8, 1.7, .2, .3, -.3, -.45, .32, 1.6, 0, 0, 0], [2.2, .9, -.2, .2, -.4, -.75, .5, 1.9, 0, 0, 0], [2.6, .5, -.2, .4, -.2, -.6, .42, 1.8, 0, 0, 0], [3, .5, .1, .8, 0, -.2, .15, 1.5, 0, 0, 0]],
    'harpoon:underhand': [[0, .4, .2, .6, 0, 0, .1, 1.7, 0, 0, 0], [.35, .7, .2, .4, 0, -.1, .2, 1.75, 0, 0, 0], [.9, -.9, .3, .3, .3, .45, .38, 1.95, 0, 0, 0], [1.1, -1, .3, .3, .3, .5, .42, 1.95, 0, 0, 0], [1.5, .2, .2, .2, 0, .1, .25, 1.75, 0, 0, 0],
      [1.8, 1.2, .1, .15, -.2, -.3, .1, 1.5, 0, 0, 0], [2.2, 2, 0, .2, -.3, -.4, -.05, 1.3, 0, 0, 0], [2.6, 1.6, .05, .4, -.1, -.3, 0, 1.4, 0, 0, 0], [3, .8, .1, .7, 0, -.1, .08, 1.5, 0, 0, 0]],
    'harpoon:spin': [[0, .6, .4, 1.5, 0, 0, .05, 1.45, 0, 0, 0], [.3, 2.5, .3, .9, 0, .1, 0, 1.4, 2, 0, 0], [.6, 2.8, .2, .7, 0, .2, -.05, 1.45, 5, 0, 0], [.9, 2.8, .2, .7, 0, .3, -.1, 1.45, 8.5, 0, 0], [1.2, 2.8, .3, .8, .1, .5, -.15, 1.4, 11.5, 0, 0],
      [1.5, 2.4, .8, 1.2, .2, .7, -.2, 1.3, 12.566, 0, 0], [1.8, 1.7, .2, .3, -.3, -.4, .3, 1.6, 12.566, 0, 0], [2.3, .8, -.2, .2, -.4, -.7, .45, 1.9, 12.566, 0, 0], [3, .5, .1, .8, 0, -.2, .12, 1.5, 12.566, 0, 0]],
    'harpoon:two-hand': [[0, 1, 0, 1.2, 0, 0, .1, 1.3, 0, 0, 0], [.3, .9, 0, 1, 0, 0, .25, 1.5, 0, 0, 0], [.85, 2.6, 0, 1.6, .3, 0, -.3, .9, 0, 0, 0], [1, 2.9, 0, 1.8, .4, 0, -.42, .8, 0, 0, 0], [1.25, 2.95, 0, 1.8, .4, 0, -.46, .8, 0, 0, 0],
      [1.6, 2.2, 0, 1, 0, 0, 0, 1.3, 0, 0, 0], [1.8, 1.5, 0, .3, -.3, 0, .45, 1.75, 0, 0, 0], [2.2, .8, 0, .2, -.4, 0, .65, 2, 0, 0, 0], [2.6, .7, 0, .4, -.2, 0, .5, 1.9, 0, 0, 0], [3, .7, 0, .7, 0, 0, .2, 1.5, 0, 0, 0]],
    'harpoon:hurl': [[0, .6, .5, 1.6, 0, 0, .05, 1.45, 0, 0, 0], [.25, 1.1, .2, .9, 0, -.3, .3, 1.7, 0, 0, 0], [.8, 1.6, 1.9, 1.2, .3, 1.25, -.4, 1.1, 0, 0, 0], [1, 1.6, 2.1, 1.3, .35, 1.4, -.5, 1.05, 0, 0, 0], [1.3, 1.6, 2.12, 1.3, .35, 1.42, -.52, 1.05, 0, 0, 0],
      [1.6, 2, 1, 1.1, 0, .3, -.05, 1.3, 0, 0, 0], [1.8, 1.75, .1, .2, -.35, -.6, .4, 1.6, 0, 0, 0], [2.2, .7, -.5, .2, -.4, -1.1, .7, 2, 0, 0, 0], [2.6, .3, -.5, .5, -.2, -1, .6, 2, 0, 0, 0], [3, .5, .1, .8, 0, -.3, .18, 1.5, 0, 0, 0]],
  };
  const LET_GO = 1.8, FIELDS = ['shoulderPitch', 'shoulderYaw', 'elbow', 'wrist', 'torsoTwist', 'lean', 'rodPitch', 'rodYaw', 'bend', 'rodRoll'];
  const styleKey = s => { if (s && typeof s === 'object') return (s.kind || 'rod') + ':' + s.style; if (KEYS[s]) return s; return KEYS['rod:' + s] ? 'rod:' + s : KEYS['harpoon:' + s] ? 'harpoon:' + s : 'rod:overhead'; };
  function poseAt(style, p, into) {
    const keys = KEYS[styleKey(style)], o = into || {}; p = clamp(p, 0, 3);
    let i = 0; while (i < keys.length - 2 && keys[i + 1][0] < p) i++;
    const k0 = keys[Math.max(0, i - 1)], k1 = keys[i], k2 = keys[i + 1], k3 = keys[Math.min(keys.length - 1, i + 2)], d = k2[0] - k1[0], t = clamp((p - k1[0]) / d, 0, 1), t2 = t * t, t3 = t2 * t;
    for (let f = 0; f < FIELDS.length; f++) {
      // a Hermite curve through the keys with tangents from the neighbours (keys are unevenly spaced)
      const m1 = k1 === k0 ? (k2[f + 1] - k1[f + 1]) / d : (k2[f + 1] - k0[f + 1]) / (k2[0] - k0[0]), m2 = k3 === k2 ? (k2[f + 1] - k1[f + 1]) / d : (k3[f + 1] - k1[f + 1]) / (k3[0] - k1[0]);
      o[FIELDS[f]] = (2 * t3 - 3 * t2 + 1) * k1[f + 1] + (t3 - 2 * t2 + t) * d * m1 + (-2 * t3 + 3 * t2) * k2[f + 1] + (t3 - t2) * d * m2;
    }
    o.bend = clamp(o.bend, -1, 1); o.phase = p; o.out = clamp((p - LET_GO) / (3 - LET_GO), 0, 1);
    return o;
  }
  function phaseOf(style, t) {
    const st = style && typeof style === 'object' ? style : STYLES[styleKey(style)], w = st.windup, r = st.release, f = st.follow, x = clamp(t, 0, 1) * (w + r + f);
    return x < w ? x / w : x < w + r ? 1 + (x - w) / r : 2 + (x - w - r) / f;
  }
  const pose = (style, t, into) => poseAt(style, phaseOf(style, t), into);

  // The flying line. A loop leaves the tip and unrolls toward the target: the top leg runs out to the loop's nose, turns over,
  // and the bottom leg comes back to the fly, which lags and only catches up as the loop dies. Then it settles into a sag.
  function linePath(t, from, to, style, out) {
    out = out || new Float32Array(48);
    const key = styleKey(style), st = STYLES[key] && STYLES[key].lift !== undefined ? STYLES[key] : STYLES['rod:overhead'];
    const dx = to[0] - from[0], dy = to[1] - from[1], dz = to[2] - from[2], dist = Math.hypot(dx, dz) || 1, hx = dx / dist, hz = dz / dist, sx = hz, sz = -hx;
    const lift = st.lift * dist, traj = (x, o) => { o[0] = from[0] + dx * x; o[1] = from[1] + dy * x + lift * 4 * x * (1 - x); o[2] = from[2] + dz * x; return o; };
    const a = [0, 0, 0], set = (i, x, y, z) => { out[i * 3] = x; out[i * 3 + 1] = y; out[i * 3 + 2] = z; };
    if (t <= 1) {
      t = clamp(t, 0, 1);
      const nose = 1 - Math.pow(1 - t, 1.7), fly = Math.pow(nose, st.lag), r = st.loop * dist * Math.pow(1 - t, .8) * smooth(t * 8), ux = st.sideLoop ? sx : 0, uy = st.sideLoop ? .25 : 1, uz = st.sideLoop ? sz : 0;
      for (let i = 0; i <= 8; i++) {                       // top leg
        const s = i / 8; traj(nose * s, a); const k = r * smooth(s * 1.3);
        let ox = ux * k, oy = uy * k, oz = uz * k;
        if (st.helix) { const an = s * 9 + t * 16, q = .09 * dist * (1 - t) * Math.sin(s * PI); ox += sx * Math.cos(an) * q; oz += sz * Math.cos(an) * q; oy += Math.sin(an) * q; }
        if (key === 'rod:roll') oy -= (1 - t) * Math.sin(s * PI) * (from[1] - to[1]) * .55;                  // the roll cast keeps its line on the water
        set(i, a[0] + ox, a[1] + oy, a[2] + oz);
      }
      traj(nose, a);
      for (let i = 0; i < 3; i++) { const an = (i + 1) * PI / 4, c = Math.cos(an) * .5 + .5, f = Math.sin(an) * r * .5; set(9 + i, a[0] + ux * r * c + hx * f, a[1] + uy * r * c, a[2] + uz * r * c + hz * f); }
      for (let i = 0; i < 4; i++) { traj(lerp(nose, fly, (i + 1) / 4), a); if (key === 'rod:roll') a[1] = lerp(a[1], to[1], (1 - t) * .8); set(12 + i, a[0], a[1], a[2]); }
    } else {
      const k = smooth(t - 1), sag = .1 * dist * k * (1 + .35 * Math.sin((t - 1) * 15) * Math.exp(-(t - 1) * 5));
      for (let i = 0; i < 16; i++) { const s = lerp(Math.min(1, i / 8), i / 15, k); traj(s, a); const y = from[1] + dy * s + (a[1] - from[1] - dy * s) * (1 - k) - sag * 4 * s * (1 - s) * (1 + s); set(i, a[0], Math.max(y, to[1]), a[2]); }
    }
    return out;
  }

  // ------------------------------------------------------------------------------------------------ tables
  const tr = (color, width, life) => ({ color, width, life }), sp = (color, count, ring) => ({ color, count, ring }), im = (color, count, ring, flash) => ({ color, count, ring, flash });
  const rodRow = (id, name, look, style, lineColor, lineWidth, trail, splash, sound, over) => ({ id, name, look, kind: 'rod', swing: Object.assign({ kind: 'rod', style, lineColor, lineWidth, trail, splash, sound }, over) });
  const rods = [
    rodRow('reed', 'Reed Pole', 'crooked twig with leaf sprouts, twine grip, line wound on a peg, red bobber', 'flick', 0xeee6cc, .5, null, sp(0xdff3f0, 6, 8), 'light'),
    rodRow('spine', 'Spinetip', 'fish backbone: vertebra knobs each with three spines, tail-fin butt, wooden spool', 'overhead', 0xf2ead4, .55, tr(0xf2ead4, 1.2, .22), sp(0xe8f4f0, 9, 10), 'light'),
    rodRow('glass', 'Glassline', 'pale glass with bead swellings, ring reel round a lit float, blown curl at the butt, crystal finial', 'side', 0xdff8ff, .45, tr(0x9ff0ff, 1.6, .32), sp(0xc9fbff, 10, 12), 'bright'),
    rodRow('wire', 'Stormwire', 'twisted steel bar, copper coil, insulator discs, four-pronged lightning fork with sparks, crank reel', 'overhead', 0xd8e4f0, .5, tr(0xfff38a, 1.8, .26), sp(0xfff7b8, 14, 14), 'bright', { release: .16 }),
    rodRow('deep', 'Abyssal', 'black stalk arching forward like an angler lure, spined back sail, fangs, hanging lit orb', 'roll', 0xbfeee6, .55, tr(0x7dfce0, 2.2, .5), sp(0x7dfce0, 12, 16), 'deep'),
    rodRow('trade', 'Tinker\'s Rod', 'walnut butt, brass top, plaid patch wraps, two cog reels, hanging bait tin and bite bell', 'flick', 0xeee6cc, .5, tr(0xe2c45c, 1.0, .18), sp(0xe8f4f0, 7, 9), 'light'),
    rodRow('shell', 'Shell Rod', 'pearl pink, spiral conch butt, scallop-shell reel, turret shells up the blank, pearl tip', 'side', 0xfff4ee, .5, tr(0xffd0dc, 1.6, .34), sp(0xfff0f4, 11, 12), 'bright'),
    rodRow('rod-flintjaw', 'Flintjaw', 'dark wood with a saw of seven flint teeth down the back, jawbone guard with teeth, stone wheel reel, thongs', 'two-hand', 0xe8dcc0, .65, tr(0xc9d4dc, 1.6, .24), sp(0xe8f0f4, 14, 15), 'heavy'),
    rodRow('rod-tassel', 'Tasselfin', 'red lacquer with gold bands, drum reel, three tassels, a long cream pennant and a folding fan', 'spin', 0xfff1c8, .5, tr(0xffc24a, 2.2, .45), sp(0xffe6a8, 12, 13), 'bright'),
    rodRow('rod-sailspear', 'Sailspear', 'long blue rod drawn out to a bill, a tall sailfish sail down the back, sickle tail at the butt', 'overhead', 0xe6f2ff, .5, tr(0x6aa8ff, 2.4, .36), sp(0xcfe6ff, 13, 15), 'bright', { windup: .44, release: .16 }),
    rodRow('rod-narwhal', 'Narwhal Tusk', 'a spiral ivory tusk on a fur-wrapped grip, fluke butt, cluster of ice crystals', 'two-hand', 0xe6f6ff, .6, tr(0xa8e8ff, 2.2, .4), sp(0xdff6ff, 14, 16), 'heavy'),
    rodRow('rod-drowncoil', 'Drowncoil', 'a green serpent wound three times up the rod, frilled head with open jaws over the tip, coiled reel', 'roll', 0xd8f0d0, .6, tr(0x6fe0a0, 2.4, .5), sp(0x9ff0c0, 13, 17), 'deep'),
    rodRow('rod-keptone', 'Kept One', 'bone with two crab pincers, four claw fingers holding a blue orb, red cord line and tails, hooked finger tip', 'two-hand', 0xd0403a, .7, tr(0x62b8ff, 2.2, .42), sp(0x9fd4ff, 15, 17), 'deep'),
    rodRow('relic-mirrorkoi-rod', 'Mirror Koi', 'white with orange and black koi patches, two flowing tail ribbons, orange fins, a lit mirror disc in a gold ring', 'spin', 0xfff6e6, .5, tr(0xffb070, 2.6, .55), sp(0xfff0e0, 14, 18), 'bright'),
    rodRow('relic-stormroc-rod', 'Storm Roc', 'gold-banded, a wing of six great feathers, lit lightning bolt, talon tip, three talons gripping a pearl', 'overhead', 0xe6f4ff, .55, tr(0xcdefff, 3.0, .4), sp(0xfff6b8, 18, 20), 'bright', { windup: .58 }),
    rodRow('relic-reefcolossus-rod', 'Reef Colossus', 'thick grey stone in blocks grown with pink, orange and violet coral, barnacles, clam reel, brain-coral butt', 'two-hand', 0xdff2ea, .75, tr(0xffa0b0, 2.6, .46), sp(0xffd0d8, 20, 22), 'heavy', { windup: .8, release: .28 }),
    rodRow('relic-xuanwu-rod', 'Xuanwu', 'black and jade: a tortoise for a reel, a black snake winding down to face it, stone block butt with a jade ring', 'roll', 0xdcefe4, .6, tr(0x6fd0a8, 2.6, .55), sp(0xa8f0d0, 16, 20), 'deep'),
    rodRow('relic-lanternwidow-rod', 'Lantern Widow', 'a jointed spider leg, widow abdomen with red hourglass for a butt, four more legs, a paper lantern with tassel', 'side', 0xe8e2f4, .4, tr(0xffb04a, 2.4, .6), sp(0xffd9a0, 14, 18), 'deep'),
  ];
  const harpRow = (tier, name, look, style, reach, pull, text, spinRate, trail, impact, over) => ({ id: 'h' + tier, name, look, tier, reach, pull, text, kind: 'harpoon', swing: Object.assign({ kind: 'harpoon', style, spinRate, trail, impact }, over) });
  const harpoons = [
    harpRow(1, 'Driftwood Iron', 'crooked driftwood, one-barbed iron lashed with twine, rope loop', 'underhand', 300, 1.0, 'A bent nail of an iron on a stick the tide gave up.', 0, null, im(0xe8f4f0, 8, 10, .3)),
    harpRow(2, 'Whaler\'s Lance', 'ash shaft, leaf blade with two barbs, pale cloth grip, dark braid, coiled rope', 'javelin', 320, 1.07, 'Balanced, honest, and it comes back when you pull.', 0, tr(0xe8f0e0, 1.2, .2), im(0xe8f4f0, 10, 12, .4)),
    harpRow(3, 'Twinbarb', 'wide two-flue arrow head with a cross fin, iron bands, red rags, ring butt', 'javelin', 340, 1.14, 'Two flues open in the wound; red rags tell you where it went.', 2, tr(0xff7060, 1.6, .26), im(0xffb0a0, 12, 13, .5)),
    harpRow(4, 'Bone Gaff', 'curved rib shaft, a great hooked gaff beside a short spike, rib barbs, tooth charms', 'underhand', 360, 1.21, 'A rib for a shaft and a hook that does not let go.', 0, tr(0xf4eedc, 1.6, .24), im(0xf4eedc, 12, 13, .5)),
    harpRow(5, 'Reef Trident', 'bronze trident gone green at the bands, barbed tines, coral on the socket, teal ribbon', 'javelin', 380, 1.28, 'Three bronze tines dredged from a drowned shrine.', 0, tr(0x6fe0c0, 2.0, .3), im(0x9ff0d8, 14, 15, .6)),
    harpRow(6, 'Sawbill', 'a sawfish bill: long flat blade with seven pairs of teeth, shagreen grip, shark-tail butt', 'spin', 400, 1.35, 'The saw of a sawfish, still looking for something to cut.', 9, tr(0xdfe8f0, 2.2, .3), im(0xe8f0f4, 16, 16, .6)),
    harpRow(7, 'Tidefork', 'teal lyre-shaped bident on a violet shaft, flared fins, spiked collar, two violet ribbons', 'javelin', 420, 1.42, 'Its two tines sing when the tide turns.', 3, tr(0x56d6c4, 2.4, .36), im(0xa8fff0, 16, 17, .7)),
    harpRow(8, 'Stormpike', 'four-sided steel pike with lit lightning blades, copper coil, insulators, chain at the butt', 'hurl', 440, 1.5, 'Thrown, it finishes the journey as lightning.', 0, tr(0xfff38a, 2.8, .34), im(0xfff7b8, 22, 20, 1)),
    harpRow(9, 'Clawspear', 'a giant crab pincer with teeth and spines on a spined chitin shaft, two feelers', 'two-hand', 460, 1.58, 'Something big lost this claw. It has not forgotten how to close.', 0, tr(0xff8a50, 2.6, .34), im(0xffc0a0, 20, 19, .8)),
    harpRow(10, 'Finblade Glaive', 'a broad curved fin blade fading orange to blue with ray spines, bone spikes and lit eyes at the socket', 'spin', 480, 1.66, 'A dorsal fin the size of a sail, honed along its rays.', 11, tr(0x9fd0ff, 3.0, .4), im(0xcfe6ff, 22, 21, .9)),
    harpRow(11, 'Abyss Lantern', 'black blade with three pairs of lit barbs, ring of fangs, a lit orb on a stalk, violet ribbons', 'hurl', 500, 1.73, 'It is easiest to follow in the dark, which is where it goes.', 0, tr(0x7dfce0, 3.2, .5), im(0x7dfce0, 24, 23, 1)),
    harpRow(12, 'Leviathan Trident', 'pale bone centre blade between two great horns tipped gold, gold crown with a lit gem, fins, gold spiral, long ribbons', 'hurl', 520, 1.8, 'Cut from the thing the old charts leave blank.', 4, tr(0x6af0ff, 3.8, .55), im(0xcffcff, 30, 26, 1.2), { windup: .7 }),
  ];
  const rodById = {}, harpById = {}; for (const r of rods) rodById[r.id] = r; for (const h of harpoons) harpById[h.id] = h;
  const ROD_STYLES = ['overhead', 'side', 'roll', 'flick', 'two-hand', 'spin'], HARP_STYLES = ['javelin', 'underhand', 'spin', 'two-hand', 'hurl'];
  function swing(id) {
    let row = rodById[id] || harpById[id];
    if (!row) {                                                                 // an unknown piece: a swing grown from its id
      const h = hashStr(String(id)), harp = /^h\d|harpoon/.test(String(id));
      row = harp ? { swing: { kind: 'harpoon', style: HARP_STYLES[h % 5], spinRate: h % 3 ? 0 : 6, trail: tr(0xe8f4f0, 1.8, .3), impact: im(0xe8f4f0, 12, 14, .5) } }
        : { swing: { kind: 'rod', style: ROD_STYLES[h % 6], lineColor: LINE, lineWidth: .55, trail: tr(0xe8f4ff, 1.8, .35), splash: sp(0xe8f4f0, 11, 13), sound: ['light', 'heavy', 'bright', 'deep'][h % 4] } };
    }
    const s = row.swing, st = STYLES[s.kind + ':' + s.style];
    return Object.assign({ windup: st.windup, release: st.release, follow: st.follow, arc: st.arc }, s);
  }

  // ------------------------------------------------------------------------------------------------ effects
  // All of them are soft additive cards: a brushed ribbon, round motes, one ring lying on the water.
  let TEX = null;
  function textures(T) {
    if (TEX) return TEX;
    const make = (w, h, f) => { const d = new Uint8Array(w * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const v = Math.round(255 * clamp(f((x + .5) / w, (y + .5) / h), 0, 1)), i = (y * w + x) * 4; d[i] = d[i + 1] = d[i + 2] = d[i + 3] = v; } const t = new T.DataTexture(d, w, h, T.RGBAFormat); t.magFilter = t.minFilter = T.LinearFilter; t.needsUpdate = true; return t; };
    TEX = {
      dot: make(32, 32, (u, v) => { const r = Math.hypot(u - .5, v - .5) * 2; return Math.pow(clamp(1 - r, 0, 1), 2) * 1.1; }),
      band: make(4, 32, (u, v) => { const r = Math.abs(v - .5) * 2; return Math.pow(clamp(1 - r, 0, 1), 1.6); }),
      ring: make(64, 64, (u, v) => { const r = Math.hypot(u - .5, v - .5) * 2, d = Math.abs(r - .72) / .28; return Math.pow(clamp(1 - d, 0, 1), 1.8) + .12 * Math.pow(clamp(1 - r / .78, 0, 1), 2); }),
    };
    return TEX;
  }
  const soft = (T, map, o) => Object.assign(new T.MeshBasicMaterial({ map, vertexColors: true, transparent: true, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, toneMapped: false, fog: false }), o);
  function fx(T, kind, color) {
    const tex = textures(T), group = new T.Group(), tint = new T.Color(color === undefined ? 0xffffff : color), v = new T.Vector3(), view = new T.Vector3(.0, .8, .6);
    group.name = 'tackleFx:' + kind; group.frustumCulled = false;
    const api = { group, done: true, kind, dispose() { group.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); if (group.parent) group.parent.remove(group); } };
    if (kind === 'castTrail' || kind === 'throwTrail') {
      // start({ follow: Object3D, camera, width, life, color }); update(dt, [x, y, z]) may give the point instead; stop() lets it die out
      const N = 28, pts = new Float32Array(N * 3), age = new Float32Array(N).fill(1e9), pos = new Float32Array(N * 6), col = new Float32Array(N * 6), uv = new Float32Array(N * 4), idx = [];
      for (let i = 0; i < N; i++) { uv[i * 4] = i / (N - 1); uv[i * 4 + 1] = 0; uv[i * 4 + 2] = i / (N - 1); uv[i * 4 + 3] = 1; if (i < N - 1) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3).setUsage(T.DynamicDrawUsage)); g.setAttribute('color', new T.BufferAttribute(col, 3).setUsage(T.DynamicDrawUsage)); g.setAttribute('uv', new T.BufferAttribute(uv, 2)); g.setIndex(idx);
      const ribbon = new T.Mesh(g, soft(T, tex.band)); ribbon.frustumCulled = false; ribbon.renderOrder = 20; group.add(ribbon);
      // motes shed along a thrown harpoon's way
      const M = kind === 'throwTrail' ? 36 : 14, mp = new Float32Array(M * 3), mc = new Float32Array(M * 3), mv = new Float32Array(M * 3), ml = new Float32Array(M).fill(0), mg = new T.BufferGeometry();
      mg.setAttribute('position', new T.BufferAttribute(mp, 3).setUsage(T.DynamicDrawUsage)); mg.setAttribute('color', new T.BufferAttribute(mc, 3).setUsage(T.DynamicDrawUsage));
      const motes = new T.Points(mg, new T.PointsMaterial({ map: tex.dot, size: kind === 'throwTrail' ? 3.2 : 2, vertexColors: true, transparent: true, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false })); motes.frustumCulled = false; motes.renderOrder = 20; group.add(motes);
      let P = {}, head = 0, count = 0, running = false, shed = 0, mi = 0;
      api.start = p => { P = Object.assign({ width: kind === 'throwTrail' ? 4.5 : 3, life: kind === 'throwTrail' ? .4 : .32 }, p); if (P.color !== undefined) tint.set(P.color); age.fill(1e9); ml.fill(0); count = 0; running = true; api.done = false; group.visible = true; };
      api.stop = () => { running = false; };
      api.update = (dt, at) => {
        if (api.done) return; dt = Math.min(dt || 0, .05);
        if (running) {
          if (at) v.set(at[0], at[1], at[2]); else if (P.follow) P.follow.getWorldPosition(v); else running = false;
          const last = (head + N - 1) % N, far = count ? Math.hypot(v.x - pts[last * 3], v.y - pts[last * 3 + 1], v.z - pts[last * 3 + 2]) : 1e9;
          if (running && far > .6) { pts[head * 3] = v.x; pts[head * 3 + 1] = v.y; pts[head * 3 + 2] = v.z; age[head] = 0; head = (head + 1) % N; count = Math.min(N, count + 1);
            shed += Math.min(far, 20); while (shed > (kind === 'throwTrail' ? 5 : 9)) { shed -= kind === 'throwTrail' ? 5 : 9; mp[mi * 3] = v.x + (Math.random() - .5) * 2; mp[mi * 3 + 1] = v.y + (Math.random() - .5) * 2; mp[mi * 3 + 2] = v.z + (Math.random() - .5) * 2; mv[mi * 3] = (Math.random() - .5) * 6; mv[mi * 3 + 1] = Math.random() * 5; mv[mi * 3 + 2] = (Math.random() - .5) * 6; ml[mi] = 1; mi = (mi + 1) % M; } }
        }
        if (P.camera) { P.camera.getWorldDirection(view).negate(); }
        let alive = 0;
        for (let k = 0; k < N; k++) {
          const i = (head + N - 1 - k) % N, j = (head + N - 1 - Math.min(k + 1, N - 1)) % N, slot = k; age[i] += dt;
          const f = k < count ? clamp(1 - age[i] / P.life, 0, 1) : 0; if (f > 0) alive++;
          let tx = pts[i * 3] - pts[j * 3], ty = pts[i * 3 + 1] - pts[j * 3 + 1], tz = pts[i * 3 + 2] - pts[j * 3 + 2];
          if (k + 1 >= count) { const h = (i + 1) % N; tx = pts[h * 3] - pts[i * 3]; ty = pts[h * 3 + 1] - pts[i * 3 + 1]; tz = pts[h * 3 + 2] - pts[i * 3 + 2]; }
          let wx = ty * view.z - tz * view.y, wy = tz * view.x - tx * view.z, wz = tx * view.y - ty * view.x; const l = Math.hypot(wx, wy, wz) || 1, w = P.width * .5 * (.35 + .65 * f) * (k === 0 ? .3 : 1) / l; wx *= w; wy *= w; wz *= w;
          const px = k < count ? pts[i * 3] : pts[((head + N - count) % N) * 3], py = k < count ? pts[i * 3 + 1] : pts[((head + N - count) % N) * 3 + 1], pz = k < count ? pts[i * 3 + 2] : pts[((head + N - count) % N) * 3 + 2];
          pos[slot * 6] = px - wx; pos[slot * 6 + 1] = py - wy; pos[slot * 6 + 2] = pz - wz; pos[slot * 6 + 3] = px + wx; pos[slot * 6 + 4] = py + wy; pos[slot * 6 + 5] = pz + wz;
          const c = f * f * (k === 0 ? .4 : 1); for (let q = 0; q < 2; q++) { col[slot * 6 + q * 3] = tint.r * c; col[slot * 6 + q * 3 + 1] = tint.g * c; col[slot * 6 + q * 3 + 2] = tint.b * c; }
        }
        for (let i = 0; i < M; i++) { if (ml[i] > 0) { ml[i] -= dt / (P.life * 2.2); alive++; mp[i * 3] += mv[i * 3] * dt; mp[i * 3 + 1] += mv[i * 3 + 1] * dt; mp[i * 3 + 2] += mv[i * 3 + 2] * dt; } const c = Math.max(0, ml[i]); mc[i * 3] = tint.r * c * c; mc[i * 3 + 1] = tint.g * c * c; mc[i * 3 + 2] = tint.b * c * c; }
        g.attributes.position.needsUpdate = true; g.attributes.color.needsUpdate = true; mg.attributes.position.needsUpdate = true; mg.attributes.color.needsUpdate = true;
        if (!running && !alive) { api.done = true; group.visible = false; }
      };
      group.visible = false;
    } else {
      // impact: start({ at: [x, y, z], count, ring (radius), flash (0..1+), color, up: [x, y, z] }); update(dt)
      const M = 40, mp = new Float32Array(M * 3), mc = new Float32Array(M * 3), mv = new Float32Array(M * 3), ml = new Float32Array(M), mg = new T.BufferGeometry();
      mg.setAttribute('position', new T.BufferAttribute(mp, 3).setUsage(T.DynamicDrawUsage)); mg.setAttribute('color', new T.BufferAttribute(mc, 3).setUsage(T.DynamicDrawUsage));
      const sparks = new T.Points(mg, new T.PointsMaterial({ map: tex.dot, size: 2.6, vertexColors: true, transparent: true, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false })); sparks.frustumCulled = false; sparks.renderOrder = 21;
      const quad = new T.PlaneGeometry(2, 2); quad.rotateX(-PI / 2);
      const ring = new T.Mesh(quad, soft(T, tex.ring, { vertexColors: false })), ring2 = new T.Mesh(quad, soft(T, tex.ring, { vertexColors: false })); ring.renderOrder = ring2.renderOrder = 19;
      const flash = new T.Sprite(new T.SpriteMaterial({ map: tex.dot, blending: T.AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false, fog: false })); flash.renderOrder = 22;
      group.add(ring, ring2, sparks, flash); group.visible = false;
      let P = {}, t = 0, n = 0;
      api.start = p => {
        P = Object.assign({ at: [0, 0, 0], count: 14, ring: 14, flash: .6 }, p); if (P.color !== undefined) tint.set(P.color); t = 0; n = Math.min(M, P.count); api.done = false; group.visible = true;
        group.position.set(P.at[0], P.at[1], P.at[2]); ml.fill(0);
        for (let i = 0; i < n; i++) { const a = Math.random() * TAU, s = P.ring * (.5 + Math.random() * 1.1), up = P.ring * (.9 + Math.random() * 1.6); mp[i * 3] = mp[i * 3 + 1] = mp[i * 3 + 2] = 0; mv[i * 3] = Math.cos(a) * s; mv[i * 3 + 1] = up; mv[i * 3 + 2] = Math.sin(a) * s; ml[i] = .7 + Math.random() * .3; }
        sparks.material.size = 1.6 + P.ring * .09;
      };
      api.stop = () => { api.done = true; group.visible = false; };
      api.update = dt => {
        if (api.done) return; dt = Math.min(dt || 0, .05); t += dt;
        const life = .75, k = t / life, e = 1 - Math.pow(1 - clamp(k, 0, 1), 3);
        ring.scale.setScalar(.2 + P.ring * e); ring.material.color.copy(tint).multiplyScalar(Math.pow(clamp(1 - k, 0, 1), 1.4) * .9);
        const k2 = clamp((t - .12) / life, 0, 1), e2 = 1 - Math.pow(1 - k2, 3); ring2.scale.setScalar(.2 + P.ring * .6 * e2); ring2.material.color.copy(tint).multiplyScalar(t > .12 ? Math.pow(1 - k2, 1.4) * .6 : 0);
        const fk = clamp(t / .24, 0, 1); flash.scale.setScalar(P.ring * (.5 + fk * .9) * Math.min(1.2, P.flash + .3)); flash.material.color.copy(tint).multiplyScalar(Math.pow(1 - fk, 1.3) * P.flash * 2.2); flash.position.set(0, P.ring * .08, 0);
        for (let i = 0; i < M; i++) { const c = i < n ? clamp(ml[i] - k * .95, 0, 1) : 0; if (i < n) { mv[i * 3 + 1] -= P.ring * 5.5 * dt; mp[i * 3] += mv[i * 3] * dt; mp[i * 3 + 1] = Math.max(0, mp[i * 3 + 1] + mv[i * 3 + 1] * dt); mp[i * 3 + 2] += mv[i * 3 + 2] * dt; } mc[i * 3] = tint.r * c; mc[i * 3 + 1] = tint.g * c; mc[i * 3 + 2] = tint.b * c; }
        mg.attributes.position.needsUpdate = true; mg.attributes.color.needsUpdate = true;
        if (k >= 1.2) { api.done = true; group.visible = false; }
      };
    }
    return api;
  }

  const api = {
    rods, harpoons, styles: STYLES,
    has: id => !!(rodById[id] || harpById[id]),
    rod: (T, id, opts) => live(T, String(id), 'rod', opts),
    harpoon: (T, id, opts) => live(T, String(id), 'harpoon', opts),
    swing, pose, poseAt, phaseOf, linePath, fx,
  };
  if (typeof globalThis !== 'undefined') globalThis.HushTackle = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
