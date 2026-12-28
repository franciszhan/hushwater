// Smoke and silt are soft ragged cards built from many faint dabs: never a solid ball. Made once, on first use.
globalThis.HushPuffMap ||= (() => {
  let map = null;
  return (T) => {
    if (map) return map;
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d');
    let seed = 23; const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
    for (let i = 0; i < 90; i++) {
      const a = rnd() * 6.2832, r = Math.pow(rnd(), .8) * 38, x = 64 + Math.cos(a) * r, y = 64 + Math.sin(a) * r, s = 8 + rnd() * 16;
      const soft = g.createRadialGradient(x, y, 0, x, y, s);
      soft.addColorStop(0, 'rgba(255,255,255,' + (.14 + rnd() * .2).toFixed(2) + ')'); soft.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = soft; g.fillRect(x - s, y - s, s * 2, s * 2);
    }
    map = new T.CanvasTexture(c); map.colorSpace = T.SRGBColorSpace;
    return map;
  };
})();
// PROTOTYPE - NOT FOR PRODUCTION
// Things the 3D renderer shows that are not water, boat or fish: ruins on the sea floor, birds overhead,
// shot and shell, the arms of whatever is under the boat, and the planks left when something sinks.
(() => {
  'use strict';
  const T = globalThis.THREE;
  const TAU = Math.PI * 2;
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

  function create({ scene, aquatic, boulderGeometry, tuftGeometry, bedAt, ripple, climesAt = null, biomeOf = null, seabed = null, coneAt = null, coneCell = 480, padSpots = [] }) {
    const lambert = color => new T.MeshLambertMaterial({ color });
    const stone = aquatic(lambert('#f0ead8'), { rock: true });
    const slate = aquatic(lambert('#c3cfd9'), { rock: true });
    const roof = aquatic(lambert('#7fa39a'));
    const bone = aquatic(lambert('#eceacf'));
    const hollow = aquatic(lambert('#1a2326'));
    const pane = aquatic(lambert('#57828a'));   // the city's windows: glassy, not holes (black floors read as a fault from above)
    const timber = aquatic(lambert('#6a5139'));
    const growth = ['#6da544', '#e0795a', '#e6c152', '#c56a98', '#f0ece0'].map(color => aquatic(lambert(color)));

    const unit = {
      box: new T.BoxGeometry(1, 1, 1).translate(0, .5, 0),
      column: new T.CylinderGeometry(.5, .56, 1, 10).translate(0, .5, 0),
      spire: new T.ConeGeometry(.5, 1, 10).translate(0, .5, 0),
      pyramid: new T.ConeGeometry(.7, 1, 4).rotateY(Math.PI / 4).translate(0, .5, 0),
      ball: new T.SphereGeometry(.5, 10, 8),
      arch: new T.TorusGeometry(1, .11, 6, 14, Math.PI),
      rib: new T.TorusGeometry(1, .06, 5, 14, Math.PI),
      rocks: [11, 12, 13].map(boulderGeometry),
      tufts: [3, 7].map(tuftGeometry),
    };

    // ---- building a landmark: pieces are collected, then fused into one mesh per material --------------------------
    const seeded = (x, y) => {
      let s = (Math.imul(Math.round(x) ^ 9781, 73856093) ^ Math.imul(Math.round(y) + 331, 19349663)) >>> 0 || 1;
      return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
    };
    const pose = new T.Object3D();
    function plan() {
      const pieces = [];
      const put = (geometry, material, x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0) => {
        pose.position.set(x, y, z);
        pose.rotation.set(rx, ry, rz);
        pose.scale.set(sx, sy, sz);
        pose.updateMatrix();
        pieces.push({ geometry, material, matrix: pose.matrix.clone() });
      };
      const sprout = (r, x, y, z, s) => put(unit.tufts[r() < .5 ? 0 : 1], growth[Math.floor(r() * growth.length)], x, y, z, s, s * (.5 + r() * .5), s, 0, r() * TAU);
      const finish = (lean = null) => {
        const group = new T.Group(), inner = new T.Group(), own = [];
        if (lean) inner.rotation.set(...lean);
        group.add(inner);
        const byMaterial = new Map();
        for (const piece of pieces) {
          if (!byMaterial.has(piece.material)) byMaterial.set(piece.material, []);
          byMaterial.get(piece.material).push(piece);
        }
        for (const [material, list] of byMaterial) {
          const positions = [], normals = [];
          for (const { geometry, matrix } of list) {
            const copy = (geometry.index ? geometry.toNonIndexed() : geometry.clone()).applyMatrix4(matrix);
            positions.push(copy.attributes.position.array);
            normals.push(copy.attributes.normal.array);
            copy.dispose();
          }
          const size = positions.reduce((sum, a) => sum + a.length, 0);
          const position = new Float32Array(size), normal = new Float32Array(size);
          let at = 0;
          positions.forEach((a, i) => { position.set(a, at); normal.set(normals[i], at); at += a.length; });
          const fused = new T.BufferGeometry();
          fused.setAttribute('position', new T.BufferAttribute(position, 3));
          fused.setAttribute('normal', new T.BufferAttribute(normal, 3));
          const mesh = new T.Mesh(fused, material);
          mesh.castShadow = mesh.receiveShadow = true;
          inner.add(mesh);
          own.push(fused);
        }
        group.userData.own = own;
        return group;
      };
      return { put, sprout, finish };
    }

    const builders = {
      // A circle of standing stones, some down, two still carrying their lintel.
      ring(r, shallow) {
        const { put, sprout, finish } = plan();
        const tops = [];
        for (let k = 0; k < 9; k++) {
          const a = k / 9 * TAU + (r() - .5) * .12, h = 48 + r() * 26, x = Math.cos(a) * 74, z = Math.sin(a) * 74;
          if (r() < .22) { put(unit.rocks[k % 3], stone, x * 1.12, 6, z * 1.12, h * .5, 7, 9, 0, a + 1.2); tops.push(null); continue; }
          put(unit.rocks[k % 3], stone, x, h * .48, z, 10, h * .52, 8, 0, -a);
          tops.push([x, h, z]);
          if (r() < .5) sprout(r, x, h * .96, z, 7);
        }
        for (let k = 0; k < 9; k++) {
          const a = tops[k], b = tops[(k + 1) % 9];
          // Over shallow water the circle is squashed to fit, and a lintel would lie there as one long pale stripe.
          if (shallow || !a || !b || r() < .55) continue;
          put(unit.box, stone, (a[0] + b[0]) / 2, Math.min(a[1], b[1]) - 3, (a[2] + b[2]) / 2, Math.hypot(b[0] - a[0], b[2] - a[2]) + 12, 7, 10, 0, -Math.atan2(b[2] - a[2], b[0] - a[0]));
        }
        put(unit.rocks[0], stone, 0, 3, 0, 20, 6, 14);
        sprout(r, 0, 8, 0, 9);
        for (let k = 0; k < 7; k++) { const a = r() * TAU, d = 20 + r() * 80; sprout(r, Math.cos(a) * d, 0, Math.sin(a) * d, 5 + r() * 6); }
        return { group: finish(), height: 78 };
      },
      // A colonnade: a row of arches, most of them still standing.
      arch(r) {
        const { put, sprout, finish } = plan();
        put(unit.box, stone, 0, 0, 0, 330, 5, 92);
        put(unit.box, stone, 0, 4, 0, 306, 4, 74);
        for (let k = 0; k < 6; k++) {
          const x = -125 + k * 50, h = 52 + r() * 6, broken = r() < .3;
          for (const side of [-1, 1]) {
            const stub = broken && r() < .6 ? h * (.25 + r() * .4) : h;
            put(unit.column, stone, x, 8, side * 27, 10, stub, 10);
            put(unit.box, stone, x, 8 + stub, side * 27, 14, 3, 14);
            if (stub < h) put(unit.column, stone, x + 14 + r() * 20, 12, side * (44 + r() * 14), 9.5, h * .5, 9.5, 0, r() * TAU, Math.PI / 2);
            else if (r() < .4) sprout(r, x, 10 + stub, side * 27, 7);
          }
          if (!broken) put(unit.arch, stone, x, 8 + h, 0, 27, 24, 27, 0, Math.PI / 2);
        }
        for (let k = 0; k < 9; k++) sprout(r, -150 + r() * 300, 7, (r() - .5) * 70, 5 + r() * 7);
        return { group: finish(), height: 92 };
      },
      // A fallen giant on its back, looking up through the water.
      colossus(r) {
        const { put, sprout, finish } = plan();
        put(unit.rocks[0], stone, 0, 26, -6, 66, 36, 38);                                     // shoulders
        put(unit.column, stone, 0, 48, -4, 34, 26, 30);                                       // neck
        put(unit.rocks[1], stone, 0, 108, 0, 31, 48, 33);                                     // head
        put(unit.box, stone, 0, 118, 24, 54, 10, 16);                                         // brow
        put(unit.box, stone, 0, 84, 28, 12, 34, 16, -.14);                                    // nose
        put(unit.box, hollow, -14, 106, 27, 13, 8, 8);
        put(unit.box, hollow, 14, 106, 27, 13, 8, 8);
        put(unit.box, hollow, 0, 71, 27, 28, 4, 8);                                           // mouth
        for (const side of [-1, 1]) put(unit.box, stone, side * 31, 86, 2, 7, 38, 14);        // ears
        put(unit.column, stone, 78, 4, 30, 20, 70, 20, .9, 0, -.2);                           // a raised forearm
        put(unit.rocks[2], stone, 92, 50, 86, 17, 15, 17);                                    // and its fist
        sprout(r, 0, 154, 0, 16); sprout(r, -40, 56, 10, 12); sprout(r, 36, 60, 14, 10); sprout(r, 92, 62, 86, 9);
        return { group: finish([-1.02, 0, .08]), height: 96 };
      },
      // The roofs of a drowned town.
      city(r) {
        const { put, sprout, finish } = plan();
        put(unit.rocks[0], slate, 0, -4, 0, 200, 24, 160);
        const towers = [];
        for (let k = 0; k < 20; k++) {
          const a = r() * TAU, d = Math.sqrt(r()) * 150, x = Math.cos(a) * d, z = Math.sin(a) * d * .78;
          if (towers.some(t => Math.hypot(t[0] - x, t[2] - z) < 30)) continue;
          const w = 15 + r() * 15, h = (60 + r() * 95) * (1.08 - d / 300), round = r() < .4, turn = r() * TAU;
          put(round ? unit.column : unit.box, slate, x, 8, z, w, h, w, 0, turn);
          let top = 8 + h;
          if (r() < .28) { put(round ? unit.column : unit.box, slate, x, top, z, w * .64, h * .32, w * .64, 0, turn); top += h * .32; put(round ? unit.spire : unit.pyramid, roof, x, top, z, w * .8, w * 1.3, w * .8, (r() - .5) * .3, turn); }
          else {
            // Fallen in: an open shell of broken walls, each its own height, with rubble and weed inside.
            const c = Math.cos(turn), s = Math.sin(turn);
            for (const [ox, oz, long] of [[0, .5, 1], [0, -.5, 1], [.5, 0, 0], [-.5, 0, 0]]) for (const half of [-.25, .25]) {
              if (r() < .25) continue;
              const lx = ox * w + (long ? half * w : 0), lz = oz * w + (long ? 0 : half * w);
              put(unit.box, slate, x + lx * c + lz * s, top - 2, z - lx * s + lz * c, long ? w * (.3 + r() * .2) : 3, 4 + r() * r() * 26, long ? 3 : w * (.3 + r() * .2), 0, turn);
            }
            put(unit.rocks[0], stone, x + (r() - .5) * w * .4, top - 3, z + (r() - .5) * w * .4, w * .4, 7, w * .34, 0, r() * TAU);
            if (r() < .6) sprout(r, x, top + 2, z, w * .45);
          }
          towers.push([x, 8 + h, z, w]);
        }
        for (let k = 1; k < towers.length; k++) {
          const a = towers[k], b = towers[k - 1], span = Math.hypot(b[0] - a[0], b[2] - a[2]);
          if (span > 90 || r() < .5) continue;
          put(unit.box, slate, (a[0] + b[0]) / 2, Math.min(a[1], b[1]) * .55, (a[2] + b[2]) / 2, span, 4, 6, 0, -Math.atan2(b[2] - a[2], b[0] - a[0]));
        }
        for (let k = 0; k < 10; k++) { const a = r() * TAU, d = 40 + r() * 140; sprout(r, Math.cos(a) * d, 6, Math.sin(a) * d * .78, 6 + r() * 8); }
        return { group: finish(), height: 172 };
      },
      // A city of the old world: a grid of streets, and towers whose roofs come up to just under the keel.
      metropolis(r) {
        const { put, sprout, finish } = plan();
        put(unit.box, slate, 0, -6, 0, 640, 6, 640);
        const skins = [slate, stone, roof];
        for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) {
          const bx = i * 84 + (r() - .5) * 6, bz = j * 84 + (r() - .5) * 6, far = Math.hypot(bx, bz);
          if (far > 300 || r() < .1) continue;
          const w = 44 + r() * 20, d = 44 + r() * 20, tallest = (i === 0 && j === 0) || r() < .1;
          const h = tallest ? 282 : r() < .25 ? 150 + r() * 60 : 215 + r() * 62, skinOf = skins[Math.floor(r() * 3)];
          if (r() < .07) {                                                              // one that came down across the street
            put(unit.box, skinOf, bx, 10, bz, w, h * .8, d, 0, r() * TAU, 1.35);
            continue;
          }
          put(unit.box, skinOf, bx, 0, bz, w, h, d);
          // Floors: dark bands of window all the way up.
          for (let y = 12; y < h - 6; y += 15) put(unit.box, pane, bx, y, bz, w + .8, 3.5, d + .8);
          // Piers between the windows.
          for (const sx of [-1, 1]) for (const sz of [-1, 1]) put(unit.box, skinOf, bx + sx * w * .5, 0, bz + sz * d * .5, 3, h, 3);
          let top = h;
          put(unit.box, skinOf, bx, top, bz, w + 3, 3, d + 3);                          // parapet
          const pick = r();
          if (pick < .3) {                                                              // a setback and a mast
            put(unit.box, skinOf, bx, top, bz, w * .6, 36, d * .6);
            for (let y = top + 8; y < top + 30; y += 12) put(unit.box, pane, bx, y, bz, w * .6 + .8, 3, d * .6 + .8);
            put(unit.column, stone, bx, top + 36, bz, 2.5, 40, 2.5);
          } else if (pick < .6) {                                                       // plant on the roof, and a water tank
            put(unit.box, skinOf, bx - w * .18, top + 3, bz + d * .1, w * .4, 9, d * .45);
            put(unit.box, hollow, bx + w * .22, top + 3, bz - d * .2, w * .22, 5, d * .3);
            put(unit.column, roof, bx + w * .25, top + 3, bz + d * .25, 9, 12, 9);
          } else if (pick < .8) {                                                       // a courtyard roof
            put(unit.box, pane, bx, top + 2.5, bz, w * .5, 1.5, d * .5);
          }
          // Two centuries of weed.
          for (let k = 0; k < 3; k++) if (r() < .7) sprout(r, bx + (r() - .5) * w * .8, top + 3, bz + (r() - .5) * d * .8, 7 + r() * 9);
          if (r() < .3) sprout(r, bx + w * .5, h * (.4 + r() * .4), bz, 8 + r() * 6);
        }
        // What is left of a bridge deck between two rows.
        put(unit.box, slate, 42, 96, -42, 40, 5, 9);
        put(unit.box, slate, -126, 70, 42, 40, 5, 9);
        return { group: finish(), height: 290 };
      },
      // What is left of something much bigger than the boat.
      bones(r) {
        const { put, sprout, finish } = plan();
        const N = 46, bend = .8 + r() * .5, wave = r() * TAU;
        const at = i => { const u = i / (N - 1); return [-290 + u * 580, Math.sin(u * 3.3 * bend + wave) * 62 * (.35 + u * .65)]; };
        for (let i = 0; i < N; i++) {
          const u = i / (N - 1), [x, z] = at(i), [nx, nz] = at(Math.min(N - 1, i + 1)), heading = Math.atan2(nz - z, nx - x);
          const girth = Math.sin(Math.PI * clamp((u - .04) / .62, 0, 1)), R = 12 + girth * 46;
          const fat = 5 + 8 * Math.sin(Math.PI * Math.min(1, u * 1.25 + .1));
          put(unit.ball, bone, x, u < .7 ? R * .86 : 9, z, fat * 1.5, fat, fat * 1.2, 0, -heading);
          if (u < .7) put(unit.box, bone, x, R * .86, z, fat * .5, fat * 1.9, fat * .5, 0, -heading);
          if (u > .06 && u < .68 && i % 2 === 0 && r() > .1) put(unit.rib, bone, x, 0, z, R, R * .9, R, 0, Math.PI / 2 - heading, r() < .15 ? .5 : 0);
        }
        const [hx, hz] = at(0), [h2x, h2z] = at(2), face = Math.atan2(hz - h2z, hx - h2x);
        const head = (dx, dy, dz) => [hx + Math.cos(face) * dx - Math.sin(face) * dz, dy, hz + Math.sin(face) * dx + Math.cos(face) * dz];
        put(unit.rocks[1], bone, ...head(26, 20, 0), 46, 20, 30, 0, -face);
        put(unit.spire, bone, ...head(52, 20, 0), 34, 76, 46, 0, -face, -Math.PI / 2);
        put(unit.spire, bone, ...head(40, 6, 0), 16, 80, 38, 0, -face, -Math.PI / 2 - .1);
        for (const side of [-1, 1]) {
          put(unit.ball, hollow, ...head(34, 28, side * 15), 15, 12, 11);
          put(unit.spire, bone, ...head(4, 26, side * 20), 10, 62, 10, 0, -face + side * .5, Math.PI / 2 + .35);
        }
        for (let k = 0; k < 5; k++) put(unit.spire, bone, ...head(52 + k * 13, 14, (k % 2 ? 1 : -1) * (15 - k * 2.4)), 4, 15, 4, Math.PI);
        for (let k = 0; k < 10; k++) { const [x, z] = at(Math.floor(r() * N)); sprout(r, x + (r() - .5) * 110, 0, z + (r() - .5) * 110, 6 + r() * 8); }
        return { group: finish(), height: 64 };
      },
      // A ship that went down a long time ago.
      wreck(r) {
        const { put, sprout, finish } = plan();
        put(unit.box, timber, 0, 0, 0, 170, 6, 7);
        for (let k = 0; k < 11; k++) {
          const u = k / 10, R = 10 + Math.sin(Math.PI * u) * 22, x = -80 + u * 160;
          if (r() < .14) continue;
          put(unit.arch, timber, x, R + 2, 0, R, R, R, 0, Math.PI / 2, Math.PI);
          if (k % 2 && r() < .7) put(unit.box, timber, x + 8, R * .6, R * .78, 34, 5, 1.6, .5);
          if (k % 2 === 0 && r() < .5) put(unit.box, timber, x + 8, R * .6, -R * .78, 34, 5, 1.6, -.5);
        }
        put(unit.column, timber, -18, 4, 0, 5, 104, 5, .5, 0, .3);
        put(unit.column, timber, 6, 54, 44, 3, 60, 3, 0, .3, Math.PI / 2);
        put(unit.column, timber, 46, 4, 0, 4, 40, 4, -.2, 0, -.4);
        put(unit.box, timber, 90, 4, 0, 30, 5, 5, 0, 0, .7);
        for (let k = 0; k < 8; k++) sprout(r, -80 + r() * 160, 4 + r() * 12, (r() - .5) * 46, 5 + r() * 6);
        return { group: finish([.32, 0, 0]), height: 70 };
      },
    };

    const spread = { metropolis: 3, ring: 1.9, arch: 1.9, colossus: 2.3, city: 1.9, bones: 1.25, wreck: 1.7 };
    const standing = new Map();
    function keepLandmarks(state, ax, az) {
      const live = new Set();
      for (const mark of state.landmarks || []) {
        if (Math.hypot(mark.x - ax, mark.y - az) > (mark.kind === 'metropolis' ? 2300 : 1250) || !builders[mark.kind]) continue;
        live.add(mark.id);
        if (standing.has(mark.id)) continue;
        const floor = mark.kind === 'metropolis' ? 300 : bedAt(mark.x, mark.y);
        const built = builders[mark.kind](seeded(mark.x, mark.y), floor < 70);
        // In the shallows it stands on the bottom and is cut to fit; over deep water its top stays just under the keel
        // and the rest of it goes down out of sight.
        // It keeps its full spread either way: these are meant to be far bigger than the boat.
        const wide = mark.scale * (spread[mark.kind] || 1.8);
        const tall = Math.min(wide, (floor - 7) / built.height);
        built.group.scale.set(wide, tall, wide);
        built.group.position.set(mark.x, -Math.min(floor, built.height * tall + 11), mark.y);
        built.group.rotation.y = -mark.angle;
        scene.add(built.group);
        standing.set(mark.id, built.group);
      }
      for (const [id, group] of standing) {
        if (live.has(id)) continue;
        scene.remove(group);
        group.userData.own.forEach(geometry => geometry.dispose());
        standing.delete(id);
      }
    }

    // ---- birds: never the same sky twice. Eight kinds, each with its own build, beat, height and way of flying together.
    const white = new T.MeshLambertMaterial({ color: '#ffffff', emissive: '#6f7772', side: T.DoubleSide });
    const ink = new T.MeshLambertMaterial({ color: '#15191c', side: T.DoubleSide });
    const billPaint = new T.MeshLambertMaterial({ color: '#d9b04a' });
    const wingShape = new T.BufferGeometry();
    wingShape.setAttribute('position', new T.Float32BufferAttribute([2.6, 0, 0, -3.2, 0, 0, -1.6, 0, 11, 2.6, 0, 0, -1.6, 0, 11, 1.4, 0, 12], 3));
    wingShape.computeVertexNormals();
    const tipShape = new T.BufferGeometry();
    tipShape.setAttribute('position', new T.Float32BufferAttribute([-1.6, .05, 11, 1.4, .05, 12, -1.2, .05, 17.5, -1.6, .05, 11, -4.2, .05, 13.5, -1.2, .05, 17.5], 3));
    tipShape.computeVertexNormals();
    const BIRDS = {
      crane: { body: '#ffffff', glow: '#6f7772', tip: '#15191c', bill: '#d9b04a', long: 13, neck: 9, legs: 9, span: 1, beat: 4.1, swing: .62, speed: 96, high: 62, n: [5, 11], forms: ['vee', 'echelon'], glide: 0 },
      goose: { body: '#9a8f7a', glow: '#3a352c', tip: '#3a342c', bill: '#e08a2a', long: 10, neck: 6.5, legs: 0, span: .8, beat: 6.2, swing: .7, speed: 118, high: 70, n: [7, 13], forms: ['vee', 'echelon', 'line'], glide: 0 },
      gull: { body: '#f4f4f0', glow: '#70777a', tip: '#8a9399', bill: '#f0c030', long: 6.5, neck: 2, legs: 0, span: .62, beat: 5.2, swing: .5, speed: 84, high: 46, n: [3, 8], forms: ['loose'], glide: .5, curl: .22 },
      cormorant: { body: '#22282c', glow: '#0c0f11', tip: '#0c0e10', bill: '#d8a020', long: 8.5, neck: 5.5, legs: 0, span: .66, beat: 7.5, swing: .75, speed: 126, high: 22, n: [2, 6], forms: ['line'], glide: 0 },
      pelican: { body: '#f3ead6', glow: '#6a6455', tip: '#2a2622', bill: '#f09a3a', long: 12, neck: 4.5, legs: 0, span: 1.15, beat: 2.6, swing: .5, speed: 78, high: 40, n: [1, 5], forms: ['line', 'echelon'], glide: .6, pouch: 1 },
      albatross: { body: '#fbfbf6', glow: '#72787c', tip: '#2b3036', bill: '#f0c8a0', long: 11, neck: 3, legs: 0, span: 1.6, beat: 1.1, swing: .16, speed: 110, high: 34, n: [1, 2], forms: ['loose'], glide: .95, curl: .16 },
      petrel: { body: '#3f454e', glow: '#15181c', tip: '#f0f0ea', bill: '#222222', long: 4.2, neck: 1.2, legs: 0, span: .5, beat: 9, swing: .8, speed: 90, high: 14, n: [8, 14], forms: ['loose'], glide: .2, curl: .1 },
      ibis: { body: '#ea4a34', glow: '#5a140c', tip: '#20120e', bill: '#3a2a22', long: 8.5, neck: 6, legs: 6, span: .72, beat: 5.4, swing: .66, speed: 100, high: 52, n: [5, 11], forms: ['vee', 'line'], glide: 0 },
    };
    const skyOf = { reef: ['gull', 'pelican', 'gull', 'ibis', 'crane'], mangrove: ['ibis', 'crane', 'cormorant', 'pelican'], marsh: ['crane', 'goose', 'ibis', 'cormorant'], ice: ['petrel', 'albatross', 'gull', 'goose'],
      trench: ['albatross', 'petrel', 'gull'], current: ['albatross', 'gull', 'cormorant'], volcano: ['cormorant', 'petrel', 'gull'], canyon: ['gull', 'cormorant', 'pelican'] };
    const anySky = ['crane', 'goose', 'gull', 'cormorant', 'pelican', 'gull', 'crane'];
    const flock = new T.Group();
    const cranes = [];
    for (let k = 0; k < 14; k++) {
      const bird = new T.Group();
      const body = new T.Mesh(unit.ball, white), neck = new T.Mesh(unit.ball, white), legs = new T.Mesh(unit.ball, ink);
      const bill = new T.Mesh(new T.ConeGeometry(1, 1, 5), billPaint); bill.rotation.z = -Math.PI / 2;
      const wings = [1, -1].map(side => {
        const wing = new T.Group();
        const feather = new T.Mesh(wingShape, white), tip = new T.Mesh(tipShape, ink);
        feather.castShadow = tip.castShadow = true;
        wing.add(feather, tip);
        wing.userData.side = side;
        bird.add(wing);
        return wing;
      });
      body.castShadow = true;
      bird.add(body, neck, legs, bill);
      bird.userData = { wings, body, neck, legs, bill, beat: k * 1.7, lift: 0 };
      cranes.push(bird);
      flock.add(bird);
    }
    // What a carrier holds in its feet: a parcel tied with red cord.
    const parcel = new T.Group();
    { const box = new T.Mesh(unit.box, new T.MeshLambertMaterial({ color: '#c9a35e' })); box.scale.set(5, 4, 5); box.castShadow = true;
      const cord = new T.Mesh(unit.box, new T.MeshLambertMaterial({ color: '#d8342a' })); cord.scale.set(5.3, 4.3, 1.1);
      const cord2 = new T.Mesh(unit.box, cord.material); cord2.scale.set(1.1, 4.3, 5.3); parcel.add(box, cord, cord2); }
    parcel.visible = false; scene.add(parcel);
    flock.visible = false;
    scene.add(flock);
    let flight = null, nextFlight = 9, gift = null;
    // ?verify&birds=pelican! sends that kind over again and again (the ! makes the lead bird a carrier).
    const FORCE_BIRD = (typeof location !== 'undefined' && new URLSearchParams(location.search).get('birds')) || '';
    const hashAt = (v) => ((Math.sin(v * 12.9898) * 43758.5453) % 1 + 1) % 1;
    function launch(time, ax, az, world) {
      let water = ''; try { water = world?.biomeAt ? world.biomeAt(ax, az) : ''; } catch (error) { water = ''; }
      const forced = FORCE_BIRD.replace('!', ''), list = skyOf[water] || anySky, kind = BIRDS[forced] ? forced : list[Math.floor(hashAt(time * 1.31) * list.length)], B = BIRDS[kind];
      const n = B.n[0] + Math.floor(hashAt(time * 2.7) * (B.n[1] - B.n[0] + 1)), form = B.forms[Math.floor(hashAt(time * 3.9) * B.forms.length)];
      const heading = hashAt(time) * TAU, aside = (hashAt(time * 6.01) - .5) * (FORCE_BIRD ? 60 : 300), gap = B.long * 2.15;
      white.color.set(B.body); white.emissive.set(B.glow); ink.color.set(B.tip); billPaint.color.set(B.bill);
      cranes.forEach((bird, k) => {
        bird.visible = k < n;
        if (k >= n) return;
        const u = bird.userData, big = .86 + hashAt(k * 7.7 + time) * .3;
        u.body.scale.set(B.long, B.long * .19, B.long * .22);
        u.neck.scale.set(Math.max(.1, B.neck), 1.05, 1.05); u.neck.position.set(B.long * .5 + B.neck * .45, .4, 0);
        u.legs.visible = B.legs > 0; u.legs.scale.set(Math.max(.1, B.legs), .6, .9); u.legs.position.set(-B.long * .7, -.3, 0);
        u.bill.scale.set(B.pouch ? 2 : .9, B.pouch ? 6.5 : 3.6, B.pouch ? 1.5 : .9); u.bill.position.set(B.long * .5 + B.neck * .9 + (B.pouch ? 3 : 1.6), B.pouch ? -.5 : .4, 0);
        u.wings.forEach(w => w.scale.set(B.span * (kind === 'albatross' ? .7 : 1), 1, w.userData.side * B.span));
        bird.scale.setScalar(big * .68);   // (they fly much nearer the eye than the sea)
        const row = Math.ceil(k / 2), side = k % 2 ? 1 : -1;
        if (form === 'vee') bird.position.set(-row * gap + (k * 7.3 % 5), (k * 3.7) % 6, side * row * gap * .82);
        else if (form === 'echelon') bird.position.set(-k * gap * .95, (k * 3.7) % 5, k * gap * .7 * (hashAt(time * 5.5) > .5 ? 1 : -1));
        else if (form === 'line') bird.position.set(-k * gap * 1.35, Math.sin(k * 2.1) * 3, Math.sin(k * 1.3) * 5);
        else bird.position.set((hashAt(k * 3.1 + time) - .5) * gap * n * .9, hashAt(k * 5.3 + time) * 16, (hashAt(k * 9.7 + time) - .5) * gap * n * .9);
        u.beat = k * 1.7 + hashAt(k + time) * 3; u.home = bird.position.y;
      });
      const pass = B.curl ? 30 : 18;
      // Well over every roof and tree. The eye looks down at a slant, so a high flock is laid south to stay in the picture.
      const high = 185 + B.high * .6;
      flight = { kind, B, n, heading, x: ax - Math.cos(heading) * 820 - Math.sin(heading) * aside, z: az - 60 + high * .7 - Math.sin(heading) * 820 + Math.cos(heading) * aside, gone: 0, pass,
        high, curl: (B.curl || 0) * (hashAt(time * 8.8) > .5 ? 1 : -1) };
      // Now and then the lead bird carries something, and lets it fall when it passes the boat.
      const carrier = FORCE_BIRD.endsWith('!') || ((kind === 'pelican' || kind === 'crane' || kind === 'albatross') && hashAt(time * 4.4) < .38);
      gift = carrier ? { held: true, x: 0, y: 0, z: 0, vy: 0, spin: 0 } : null;
      parcel.visible = Boolean(gift);
      flock.visible = true;
    }
    function keepBirds(time, dt, ax, az, state, world) {
      if (!flight && time > nextFlight) launch(time, ax, az, world);
      if (gift && !gift.held) {
        // The parcel tumbles down and lands with a slap; the sea keeps it afloat for whoever comes.
        gift.vy -= 120 * dt; gift.y += gift.vy * dt; gift.spin += dt * 5;
        parcel.position.set(gift.x, gift.y, gift.z); parcel.rotation.set(gift.spin, gift.spin * .7, 0);
        if (gift.y <= 1) {
          ripple(gift.x, gift.z, 34, 1.4, .9); ripple(gift.x, gift.z, 16, .9, .9);
          world?.interact?.('gift', Math.round(gift.x) + ',' + Math.round(gift.z));
          parcel.visible = false; gift = null;
        }
      }
      if (!flight) return;
      const B = flight.B;
      flight.heading += flight.curl * dt;
      flight.x += Math.cos(flight.heading) * B.speed * dt;
      flight.z += Math.sin(flight.heading) * B.speed * dt;
      flight.gone += dt;
      flock.position.set(flight.x, flight.high, flight.z);
      flock.rotation.set(0, -flight.heading, -flight.curl * .9);
      for (let k = 0; k < flight.n; k++) {
        const bird = cranes[k], u = bird.userData;
        // Flap, then hold the wings out and ride: how long each lasts is the kind's own habit.
        const cycle = (time * .33 + u.beat * .21) % 1, gliding = cycle < B.glide ? 1 : 0;
        u.lift += (gliding - u.lift) * Math.min(1, dt * 4);
        const beat = Math.sin(time * B.beat + u.beat) * (1 - u.lift * .92);
        u.wings[0].rotation.x = -beat * B.swing - .08 - u.lift * .1;
        u.wings[1].rotation.x = beat * B.swing + .08 + u.lift * .1;
        bird.position.y = u.home + Math.sin(time * B.beat * .5 + u.beat) * 1.4 + Math.sin(time * .7 + u.beat) * 2.2 * (B.glide || .2);
        bird.rotation.z = Math.sin(time * .8 + u.beat) * .12 * (B.glide || .2) ;
      }
      if (gift?.held) {
        const lead = cranes[0], ca = Math.cos(flight.heading), sa = Math.sin(flight.heading);
        gift.x = flight.x + ca * lead.position.x - sa * lead.position.z; gift.z = flight.z + sa * lead.position.x + ca * lead.position.z; gift.y = flight.high + lead.position.y - 4.5;
        parcel.position.set(gift.x, gift.y, gift.z); parcel.rotation.set(0, -flight.heading, Math.sin(time * 3) * .15);
        const boat = state?.boat, d = boat ? Math.hypot(gift.x - boat.x, gift.z - boat.y) : 999;
        if (d < 210 && flight.gone > 3) { gift.held = false; gift.vy = 0; }
      }
      if (flight.gone > flight.pass) { if (gift?.held) { parcel.visible = false; gift = null; } flight = null; flock.visible = false; nextFlight = time + (FORCE_BIRD ? 2 : 26 + hashAt(time * 7.1) * 44); }
    }

    // ---- shot, shell and the arms from below -------------------------------------------------------------------------
    const softCard = new T.PlaneGeometry(1.6, 1.6);
    const card = (color) => { const m = new T.Mesh(softCard, new T.MeshBasicMaterial({ color, map: globalThis.HushPuffMap(T), transparent: true, opacity: 0, depthWrite: false })); m.rotation.set(-.95, 0, Math.random() * 6.3); return m; };
    const pool = (n, make) => Array.from({ length: n }, () => { const mesh = make(); mesh.visible = false; scene.add(mesh); return mesh; });
    const iron = new T.MeshLambertMaterial({ color: '#23282c' });
    const balls = pool(14, () => { const m = new T.Mesh(unit.ball, iron); m.scale.setScalar(6); m.castShadow = true; return m; });
    const flat = geometry => geometry.rotateX(-Math.PI / 2);
    const ringShape = flat(new T.RingGeometry(.84, 1, 44)), discShape = flat(new T.CircleGeometry(1, 36));
    const basic = (color) => new T.MeshBasicMaterial({ color, transparent: true, opacity: 0, depthWrite: false });
    const warnings = pool(14, () => { const m = new T.Mesh(ringShape, basic('#ffe2a8')); m.renderOrder = 7; return m; });
    const shadows = pool(10, () => { const m = new T.Mesh(discShape, basic('#020b10')); m.renderOrder = 5; return m; });
    const spouts = pool(30, () => new T.Mesh(unit.spire, basic('#f4fffb')));
    // The ship's own shot: a bright bolt low over the water with a streak of light behind it, and powder smoke at the hull.
    const glow = (color, opacity) => new T.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, blending: T.AdditiveBlending });
    const bolt = { warm: new T.MeshBasicMaterial({ color: '#fff3c8' }), cold: new T.MeshBasicMaterial({ color: '#d6f6ff' }), warmTail: glow('#ffb860', .6), coldTail: glow('#8fdcff', .6) };
    // Eight guns, eight shots: iron, brass, hot shot, fire pot, lightning brass, jade, frost lance, star iron.
    const GUNS = [['#3d4347', '#d5dbd6', 13, 2, 60, '#ffc070'], ['#e8c060', '#ffd98a', 15, 2.2, 76, '#ffd27a'], ['#ffb050', '#ff7a2a', 17, 2.6, 92, '#ff9a3a'], ['#ff6a3a', '#d8301a', 19, 3, 104, '#ff6a2a'],
      ['#fff6c0', '#ffe14a', 22, 2.4, 124, '#fff0a0'], ['#d8ffe6', '#3ae0a0', 24, 3, 136, '#7affc8'], ['#e6fbff', '#6fc8ff', 30, 3.2, 160, '#bfeaff'], ['#ffffff', '#b47aff', 34, 3.8, 190, '#e0c0ff']]
      .map(([head, tail, long, wide, reach, flash]) => ({ head: new T.MeshBasicMaterial({ color: head }), tail: glow(tail, .62), long, wide, reach, flash }));
    let gunTier = 1;
    const tracers = Array.from({ length: 12 }, () => {
      const head = new T.Mesh(unit.ball, bolt.warm), tail = new T.Mesh(unit.box, bolt.warmTail);
      head.visible = tail.visible = false;
      tail.renderOrder = 6;
      scene.add(head, tail);
      return { head, tail };
    });
    const smokes = pool(110, () => card('#e9e3d6'));
    // Missiles: some of the shot is finned and burning, and you watch it go.
    const missiles = pool(6, () => {
      const g = new T.Group(), body = new T.Mesh(new T.CylinderGeometry(2.1, 2.1, 11, 8).rotateZ(-Math.PI / 2), lambert('#d9d2c2')),
        nose = new T.Mesh(new T.ConeGeometry(2.1, 5, 8).rotateZ(-Math.PI / 2), lambert('#c2402f')), fin = new T.Mesh(new T.BoxGeometry(3.5, 7, .6), lambert('#c2402f')),
        fire = new T.Mesh(unit.ball, basic('#ffb040'));
      nose.position.x = 8; fin.position.x = -4.5; fire.position.x = -8.5; fire.scale.set(4.5, 2, 2);
      const fin2 = fin.clone(); fin2.rotation.x = Math.PI / 2;
      g.add(body, nose, fin, fin2, fire); g.userData.fire = fire;
      return g;
    });
    const trailed = new WeakMap();
    function trail(shot, x, z, dx, dz, missile, time) {
      if (time - (trailed.get(shot) || 0) < (missile ? .028 : .05)) return;
      trailed.set(shot, time);
      const mesh = take(smokes, puffs);
      if (mesh) puffs.push({ mesh, x: x - dx * (missile ? 11 : 6), z: z - dz * (missile ? 11 : 6), vx: -dx * 12 + Math.sin(time * 91) * 5, vz: -dz * 12 + Math.cos(time * 77) * 5, age: 0, life: missile ? .95 : .5, size: missile ? 6 : 3.4 });
    }
    // A hit: a fireball, smoke thrown every way, and the water flattened round it.
    function boom(x, z, size) {
      const flash = take(flashes, bursts);
      if (flash) { flash.material.color.set('#ffb347'); bursts.push({ mesh: flash, x, z, age: 0, small: true, size }); }
      for (let k = 0; k < 8; k++) {
        const mesh = take(smokes, puffs);
        if (!mesh) break;
        const a = k * .785 + x, speed = 40 + (k * 17) % 46;
        puffs.push({ mesh, x, z, vx: Math.cos(a) * speed, vz: Math.sin(a) * speed, age: 0, life: .75 + (k % 3) * .2, size: size * (.3 + (k % 3) * .08) });
      }
      ripple(x, z, size * 3.4, 1.4, 1);
    }
    const puffs = [];
    let skipAt = 0, ringAt = 0, clock = 0;
    const flashes = pool(16, () => new T.Mesh(unit.ball, basic('#ffc070')));
    const plank = new T.MeshLambertMaterial({ color: '#8a6540' });
    const planks = pool(16, () => { const m = new T.Mesh(unit.box, plank); m.castShadow = true; return m; });

    const limbShape = (() => {
      const curve = new T.CatmullRomCurve3([[0, -40, 0], [0, 0, 0], [5, 34, 0], [12, 62, 2], [8, 86, 5], [-8, 100, 7], [-24, 96, 8], [-30, 82, 8]].map(p => new T.Vector3(...p)));
      const segments = 30, around = 8;
      const tube = new T.TubeGeometry(curve, segments, 9, around, false);
      const at = tube.attributes.position, centre = new T.Vector3();
      for (let i = 0; i <= segments; i++) {
        curve.getPointAt(i / segments, centre);
        const taper = 1 - .86 * Math.pow(i / segments, 1.3);
        for (let j = 0; j <= around; j++) {
          const n = i * (around + 1) + j;
          at.setXYZ(n, centre.x + (at.getX(n) - centre.x) * taper, centre.y + (at.getY(n) - centre.y) * taper, centre.z + (at.getZ(n) - centre.z) * taper);
        }
      }
      tube.computeVertexNormals();
      return tube;
    })();
    const flesh = { knotmother: aquatic(lambert('#6a2238')), palechoir: aquatic(lambert('#e2d6d4')), drowncoil: aquatic(lambert('#a9cdbd')), custodian: aquatic(lambert('#8a9488'), { rock: true }) };
    const limbs = pool(18, () => { const m = new T.Mesh(limbShape, flesh.knotmother); m.castShadow = true; m.frustumCulled = false; return m; });
    const strikes = [], splashes = [], bursts = [], debris = [];
    let wakeful = '';
    let bubbleAt = 0;

    const take = (list, busy) => list.find(mesh => !busy.some(item => item.mesh === mesh));
    function spout(x, z, radius, tall) {
      const mesh = take(spouts, splashes);
      if (mesh) splashes.push({ mesh, x, z, radius, tall, age: 0 });
    }
    function splash(x, z, radius, tall) {
      spout(x, z, radius, tall);
      ripple(x, z, radius * 2.6, 1.5, .95);
      ripple(x, z, radius * 1.4, 1.0, .9);
    }
    function scatter(x, z, count, spread) {
      for (let k = 0; k < count; k++) {
        const mesh = take(planks, debris);
        if (!mesh) return;
        const a = k * 2.4 + x, speed = spread * (.4 + (k * .37 % 1));
        debris.push({ mesh, x, z, vx: Math.cos(a) * speed, vz: Math.sin(a) * speed, spin: (k % 2 ? 1 : -1) * (.6 + k * .13), turn: a, length: 9 + (k * 5 % 11), age: 0, life: 5 + (k % 3) });
      }
    }

    // A ring of small jets thrown up around a point: shot bursting, a net landing.
    function spray(x, z, reach, count, tall) {
      for (let k = 0; k < count; k++) {
        const mesh = take(spouts, splashes);
        if (!mesh) return;
        const a = k / count * TAU + x * .13, d = reach * (.75 + (k * .37 % 1) * .4);
        splashes.push({ mesh, x: x + Math.cos(a) * d, z: z + Math.sin(a) * d, radius: 3 + (k % 3), tall: tall * (.6 + (k * .53 % 1) * .6), age: -(k % 3) * .03 });
      }
    }
    function smoke(x, z, angle, count) {
      for (let k = 0; k < count; k++) {
        const mesh = take(smokes, puffs);
        if (!mesh) return;
        const a = angle + (k - (count - 1) / 2) * .34, speed = 34 + k * 17;
        puffs.push({ mesh, x: x + Math.cos(a) * 6, z: z + Math.sin(a) * 6, vx: Math.cos(a) * speed, vz: Math.sin(a) * speed, age: 0, life: .7 + k * .14, size: 6 + k * 2 });
      }
    }

    function event(e) {
      if (e.type === 'splash') {
        if (e.kind === 'limb') {
          if (globalThis.HushBosses?.has(e.species || wakeful)) return;
          const mesh = take(limbs, strikes);
          if (mesh) { mesh.material = flesh[e.species] || flesh.knotmother; strikes.push({ mesh, x: e.x, z: e.y, age: 0, turn: (e.x * .37 + e.y * .11) % TAU }); }
          splash(e.x, e.y, 20, 34);
        } else if (e.blast) {
          // The ship's shot bursting: a column in the middle, a crown of spray round it, and a wide ring going out.
          // The water only has so many rings to give: a broadside landing together shares one set between its shots.
          if (!e.through) spout(e.x, e.y, e.struck ? 14 : 10, e.struck ? 46 : 36);
          spray(e.x, e.y, e.blast * .42, e.through ? 4 : e.struck ? 8 : 6, e.struck ? 26 : 18);
          if (clock >= ringAt) {
            ringAt = clock + .12;
            ripple(e.x, e.y, e.blast * 1.7, 1.1, .95);
            ripple(e.x, e.y, e.blast * .8, .8, .9);
          }
          if (e.struck) boom(e.x, e.y, 20 + Math.min(34, e.blast * .28) + gunTier * 1.5);
        } else {
          splash(e.x, e.y, e.struck ? 15 : 9, e.struck ? 44 : 30);
          if (e.struck) { const mesh = take(flashes, bursts); if (mesh) bursts.push({ mesh, x: e.x, z: e.y, age: 0 }); }
        }
      } else if (e.type === 'fire' && Number.isFinite(e.angle)) {
        // Muzzle flash, powder smoke blown forward, and the water pushed flat under the gun.
        const mesh = take(flashes, bursts);
        if (mesh) { mesh.material.color.set(GUNS[gunTier - 1].flash); bursts.push({ mesh, x: e.x, z: e.y, age: 0, small: true, size: 11 + Math.min(4, e.guns || 1) * 2 + gunTier * 1.7 }); }
        smoke(e.x, e.y, e.angle, Math.min(6, 2 + (e.guns || 1) + (gunTier > 3 ? 1 : 0)));
        ripple(e.x, e.y, 44, .7, .85);
      } else if (e.type === 'net') {
        landNet(e);
      } else if (e.type === 'dig') {
        splash(e.x, e.y, 5, 14);
      } else if (e.type === 'excavate') {
        liftFind(e);
      } else if (e.type === 'fire' || e.type === 'volley') {
        const mesh = take(flashes, bursts);
        if (mesh) bursts.push({ mesh, x: e.x, z: e.y, age: 0, small: true });
        ripple(e.x, e.y, 34, .8, .7);
      } else if (e.type === 'sunk') {
        scatter(e.x, e.y, Math.min(12, 4 + Math.round((e.size || 60) / 30)), 26);
        splash(e.x, e.y, 26, 50);
      } else if (e.type === 'wreck') {
        scatter(e.x, e.y, 9, 20);
      } else if (e.type === 'slain') {
        for (let k = 0; k < 5; k++) splash(e.x + Math.cos(k * 1.26) * 90, e.y + Math.sin(k * 1.26) * 70, 22, 46);
      }
    }

    function keepShots(state, time, dt) {
      gunTier = clamp(state.gear?.cannon || 1, 1, GUNS.length);
      let nBall = 0, nWarn = 0, nShadow = 0, nTracer = 0, nMissile = 0;
      for (const m of missiles) m.visible = false;
      for (const shot of state.shots || []) {
        if (shot.arm && globalThis.HushArms) continue;
        if (shot.flat) {
          // Straight and low. The streak behind it is as long as the ground it has covered, up to a point.
          const tracer = shot.age > 0 && tracers[nTracer++];
          if (!tracer) continue;
          const mine = !shot.enemy && !shot.hostile, G = mine ? GUNS[gunTier - 1] : null;
          const turn = -Math.atan2(shot.dy, shot.dx), tail = Math.min(shot.gone, G ? G.reach : 92) + .01;
          tracer.head.visible = tracer.tail.visible = true;
          tracer.head.material = G ? G.head : shot.pierce ? bolt.cold : bolt.warm;
          tracer.tail.material = G ? G.tail : shot.pierce ? bolt.coldTail : bolt.warmTail;
          tracer.head.position.set(shot.x, 7.5, shot.y);
          tracer.head.rotation.y = turn;
          const missile = mine && shot.id % 3 === 0 && missiles[nMissile];
          if (missile) {
            nMissile++; tracer.head.visible = false;
            missile.visible = true; missile.position.set(shot.x, 9 + Math.sin(time * 23 + shot.id) * .8, shot.y); missile.rotation.y = turn;
            missile.userData.fire.scale.x = 4 + Math.abs(Math.sin(time * 47 + shot.id)) * 3;
          }
          trail(shot, shot.x, shot.y, shot.dx, shot.dy, Boolean(missile), time);
          const throb = G && gunTier >= 5 ? 1 + Math.sin(time * 40 + shot.id) * .18 : 1;
          tracer.head.scale.set(G ? G.long : shot.pierce ? 22 : 15, (G ? 2.6 + G.wide * .4 : 3.4) * throb, (G ? 2.6 + G.wide * .4 : 3.4) * throb);
          tracer.tail.position.set(shot.x - shot.dx * tail * .5, 6.2, shot.y - shot.dy * tail * .5);
          tracer.tail.rotation.y = turn;
          tracer.tail.scale.set(tail, G ? G.wide * .8 : 2, G ? G.wide : 2.6);
          // It skips a row of small rings along the water under its path; the heavier guns tear a wider furrow.
          if (time > skipAt && shot.gone > 40) { skipAt = time + (G && gunTier >= 6 ? .07 : .12); ripple(shot.x, shot.y, G ? 10 + gunTier * 1.6 : 12, .5, .6); }
          continue;
        }
        const t = clamp(shot.age / shot.life, 0, 1);
        if (shot.kind === 'limb') {
          const mesh = shadows[nShadow++];
          if (!mesh) continue;
          mesh.visible = true;
          mesh.position.set(shot.x, .5, shot.y);
          mesh.scale.setScalar(shot.radius * (.35 + t * .75));
          mesh.material.opacity = .15 + t * .6;
          if (time > bubbleAt) ripple(shot.x + Math.sin(time * 31 + shot.id) * shot.radius * .5, shot.y + Math.cos(time * 23 + shot.id) * shot.radius * .5, 9, .7, .8);
          continue;
        }
        const ball = balls[nBall++];
        if (ball) {
          const reach = Math.hypot(shot.x - shot.fromX, shot.y - shot.fromY);
          ball.visible = true;
          ball.scale.setScalar(shot.enemy ? 7 : 5.5);
          ball.position.set(shot.fromX + (shot.x - shot.fromX) * t, 11 + Math.sin(Math.PI * t) * (26 + reach * (shot.enemy ? .2 : .07)) - t * 11, shot.fromY + (shot.y - shot.fromY) * t);
          trail(shot, ball.position.x, ball.position.z, (shot.x - shot.fromX) / (reach || 1), (shot.y - shot.fromY) / (reach || 1), false, time);
        }
        if (shot.enemy) {
          const mesh = warnings[nWarn++];
          if (!mesh) continue;
          mesh.visible = true;
          mesh.position.set(shot.x, .6, shot.y);
          mesh.scale.setScalar(shot.radius * (1.5 - t * .5));
          mesh.material.opacity = .25 + t * .65;
        }
      }
      if (time > bubbleAt) bubbleAt = time + .16;
      for (let i = nTracer; i < tracers.length; i++) tracers[i].head.visible = tracers[i].tail.visible = false;
      for (let i = puffs.length - 1; i >= 0; i--) {
        const puff = puffs[i];
        puff.age += dt;
        const t = puff.age / puff.life;
        if (t >= 1) { puff.mesh.visible = false; puffs.splice(i, 1); continue; }
        const slow = Math.exp(-puff.age * 3.2);
        puff.x += puff.vx * slow * dt;
        puff.z += puff.vz * slow * dt;
        puff.mesh.visible = true;
        puff.mesh.position.set(puff.x, 11 + t * 15, puff.z);
        puff.mesh.scale.setScalar(puff.size * (.6 + t * 1.5));
        puff.mesh.material.opacity = .62 * (1 - t) ** 1.4;
      }
      for (let i = nBall; i < balls.length; i++) balls[i].visible = false;
      for (let i = nWarn; i < warnings.length; i++) warnings[i].visible = false;
      for (let i = nShadow; i < shadows.length; i++) shadows[i].visible = false;

      // An arm comes up through the surface where the shadow was, hangs there, curls, and goes back down.
      for (let i = strikes.length - 1; i >= 0; i--) {
        const strike = strikes[i];
        strike.age += dt;
        const t = strike.age;
        if (t > 2.1) { strike.mesh.visible = false; strikes.splice(i, 1); continue; }
        const up = t < .22 ? t / .22 : t > 1.5 ? 1 - (t - 1.5) / .6 : 1;
        strike.mesh.visible = true;
        strike.mesh.position.set(strike.x, -104 + 104 * (1 - (1 - up) ** 2), strike.z);
        strike.mesh.rotation.set(Math.sin(time * 2.3 + strike.turn) * .12, strike.turn + Math.sin(time * 1.1) * .3, Math.sin(time * 1.7 + strike.turn) * .16 - (t > .3 ? Math.min(.5, (t - .3) * .9) : 0));
        strike.mesh.scale.setScalar(1.15);
      }
      for (let i = splashes.length - 1; i >= 0; i--) {
        const s = splashes[i];
        s.age += dt;
        const t = s.age / .75;
        if (t >= 1 || t < 0) { s.mesh.visible = false; if (t >= 1) splashes.splice(i, 1); continue; }
        s.mesh.visible = true;
        s.mesh.position.set(s.x, 0, s.z);
        s.mesh.scale.set(s.radius * (.6 + t * .9), s.tall * Math.sin(Math.PI * Math.min(1, t * 1.25)) + .01, s.radius * (.6 + t * .9));
        s.mesh.material.opacity = .9 * (1 - t) ** .7;
      }
      for (let i = bursts.length - 1; i >= 0; i--) {
        const burst = bursts[i];
        burst.age += dt;
        const t = burst.age / (burst.small ? .16 : .3);
        if (t >= 1) { burst.mesh.visible = false; bursts.splice(i, 1); continue; }
        burst.mesh.visible = true;
        burst.mesh.position.set(burst.x, burst.small ? 14 : 10, burst.z);
        burst.mesh.scale.setScalar((burst.size || (burst.small ? 9 : 22)) * (.5 + t));
        burst.mesh.material.opacity = (1 - t) * .95;
      }
      for (let i = debris.length - 1; i >= 0; i--) {
        const piece = debris[i];
        piece.age += dt;
        const t = piece.age / piece.life;
        if (t >= 1) { piece.mesh.visible = false; debris.splice(i, 1); continue; }
        const slow = Math.exp(-piece.age * 1.1);
        piece.x += piece.vx * slow * dt;
        piece.z += piece.vz * slow * dt;
        piece.mesh.visible = true;
        piece.mesh.position.set(piece.x, .4 + Math.sin(time * 2 + piece.turn) * .5 - Math.max(0, t - .6) * 30, piece.z);
        piece.mesh.rotation.set(Math.sin(time * 1.3 + piece.turn) * .2, piece.turn + piece.spin * (1 - slow), Math.max(0, t - .6) * 1.6);
        piece.mesh.scale.set(piece.length, 1.2, 3);
      }
    }

    // ---- the net ---------------------------------------------------------------------------------------------------------
    // A round net with lead weights on its rim. Thrown, it opens in the air, lands flat in a ring of small splashes,
    // sinks a little way and is drawn back to the boat on its cord, closing as it comes.
    const cord = new T.MeshLambertMaterial({ color: '#f1e8cc', emissive: '#4f4a38' });
    const leadGrey = new T.MeshLambertMaterial({ color: '#3a3d42' });
    const netMesh = new T.Group();
    [[.34, .16], [.67, .09], [1, 0]].forEach(([r, lift]) => {
      const ring = new T.Mesh(new T.TorusGeometry(r, .024, 5, 30).rotateX(Math.PI / 2), cord);
      ring.position.y = lift;
      netMesh.add(ring);
    });
    for (let k = 0; k < 10; k++) {
      const a = k / 10 * TAU, spoke = new T.Mesh(unit.box, cord), weight = new T.Mesh(unit.ball, leadGrey);
      spoke.scale.set(1, .034, .034);
      spoke.position.set(Math.cos(a) * .5, .06, Math.sin(a) * .5);
      spoke.rotation.set(0, -a, -.17);
      weight.scale.setScalar(.085);
      weight.position.set(Math.cos(a), 0, Math.sin(a));
      netMesh.add(spoke, weight);
    }
    netMesh.traverse(part => { part.castShadow = true; });
    netMesh.visible = false;
    scene.add(netMesh);
    const rope = () => { const m = new T.Mesh(unit.column, cord); m.visible = false; m.frustumCulled = false; scene.add(m); return m; };
    const netRope = rope(), winchRope = rope();
    const upward = new T.Vector3(0, 1, 0), along = new T.Vector3();
    function span(mesh, ax, ay, az, bx, by, bz, wide) {
      along.set(bx - ax, by - ay, bz - az);
      const length = along.length() || 1;
      mesh.position.set(ax, ay, az);
      mesh.quaternion.setFromUnitVectors(upward, along.divideScalar(length));
      mesh.scale.set(wide, length, wide);
      mesh.visible = true;
    }
    let hauling = null;
    function landNet(e) {
      hauling = { x: e.x, z: e.y, age: 0, radius: 55, full: e.count > 0 };
      spray(e.x, e.y, 50, 10, 11);
      ripple(e.x, e.y, 84, 1.3, .8);
    }
    function keepNet(state, time, dt) {
      const boat = state.boat, cast = state.net;
      if (cast) {
        const t = clamp(cast.age / cast.life, 0, 1), open = .14 + .86 * Math.sin(t * Math.PI / 2) ** 1.4;
        const x = cast.fromX + (cast.x - cast.fromX) * t, z = cast.fromY + (cast.y - cast.fromY) * t;
        const y = 15 * (1 - t) + Math.sin(Math.PI * t) * 30 + 1;
        netMesh.visible = true;
        netMesh.position.set(x, y, z);
        netMesh.scale.set(cast.radius * open, cast.radius * open * (1.5 - t), cast.radius * open);
        netMesh.rotation.set(Math.sin(t * 6) * .3 * (1 - t), time * 6 % TAU, (1 - t) * .55);
        span(netRope, boat.x, 13, boat.y, x, y, z, .7);
        hauling = null;
        return;
      }
      if (!hauling) { netMesh.visible = netRope.visible = false; return; }
      hauling.age += dt;
      const sink = clamp(hauling.age / .45, 0, 1), pull = clamp((hauling.age - .45) / .95, 0, 1), ease = pull * pull * (3 - 2 * pull);
      if (pull >= 1) { hauling = null; netMesh.visible = netRope.visible = false; ripple(boat.x, boat.y, 30, .9, .6); return; }
      const x = hauling.x + (boat.x - hauling.x) * ease, z = hauling.z + (boat.y - hauling.z) * ease;
      const y = 1 - sink * 13 + ease * 19, wide = hauling.radius * (1 - ease * .82);
      netMesh.visible = true;
      netMesh.position.set(x, y, z);
      // Closing, it stops being a disc and becomes a bag, deeper when there is something in it.
      netMesh.scale.set(wide, hauling.radius * (.6 + ease * (hauling.full ? 1.5 : .8)), wide);
      netMesh.rotation.set(Math.PI, time * 1.5 % TAU, 0);
      span(netRope, boat.x, 13, boat.y, x, y, z, .7);
      if (pull > 0 && pull < .9 && time > skipAt) { skipAt = time + .16; ripple(x, z, 14, .7, .5); }
    }

    // ---- things to raise from the sea floor ---------------------------------------------------------------------------
    const sand = aquatic(lambert('#d8ceac'), { rock: true });
    const brass = aquatic(new T.MeshLambertMaterial({ color: '#e8c04a', emissive: '#5a3c06' }));
    const clay = aquatic(lambert('#b9683f'));
    const verdigris = aquatic(lambert('#6f9c88'));
    const glintGold = aquatic(new T.MeshLambertMaterial({ color: '#fff0b0', emissive: '#f0c040' }));
    const silt = aquatic(new T.MeshLambertMaterial({ color: '#b7a680', transparent: true, opacity: .5, depthWrite: false }));
    const paintBubble = () => {
      const c = document.createElement('canvas'); c.width = c.height = 128;
      const g = c.getContext('2d');
      let seed = 7; const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
      const one = (x, y, r) => {
        const fill = g.createRadialGradient(x - r * .2, y - r * .25, r * .1, x, y, r);
        fill.addColorStop(0, 'rgba(190,236,232,0.04)'); fill.addColorStop(.72, 'rgba(150,215,215,0.14)'); fill.addColorStop(1, 'rgba(205,245,240,0.38)');
        g.fillStyle = fill; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
        g.lineCap = 'round';
        for (let i = 0; i < 16; i++) {   // the rim, in short strokes of uneven weight, heaviest underneath
          const a = i / 16 * 6.283 + rnd() * .25, low = .5 + .5 * Math.sin(a);
          g.strokeStyle = 'rgba(' + (low > .55 ? '232,252,246' : '150,210,215') + ',' + (.25 + low * .55 * (.5 + rnd() * .5)).toFixed(2) + ')';
          g.lineWidth = r * (.05 + low * .09 + rnd() * .04);
          g.beginPath(); g.arc(x + (rnd() - .5) * r * .06, y + (rnd() - .5) * r * .06, r * (.9 + rnd() * .07), a, a + .28 + rnd() * .22); g.stroke();
        }
        g.strokeStyle = 'rgba(255,253,238,0.95)'; g.lineWidth = r * .17;
        g.beginPath(); g.arc(x, y, r * .64, 3.55, 4.5); g.stroke();
        g.fillStyle = 'rgba(255,253,238,0.9)'; g.beginPath(); g.ellipse(x + r * .36, y + r * .4, r * .1, r * .06, -.7, 0, 7); g.fill();
      };
      one(56, 68, 40); one(101, 34, 15); one(96, 104, 9);
      const map = new T.CanvasTexture(c); map.colorSpace = T.SRGBColorSpace;
      return map;
    };
    const bubbleMap = paintBubble();
    const bubbleShape = new T.PlaneGeometry(3, 3).rotateX(-.95);   // turned to the camera
    const air = aquatic(new T.MeshLambertMaterial({ color: '#000000', emissive: '#ffffff', emissiveMap: bubbleMap, map: bubbleMap, transparent: true, depthWrite: false }));
    const strongbox = (p, x, y, z, s, turn, tilt = 0) => {
      p.put(unit.box, timber, x, y, z, 13 * s, 7 * s, 9 * s, tilt, turn);
      p.put(unit.box, brass, x, y + .2, z, 3 * s, 7.3 * s, 9.5 * s, tilt, turn);
      p.put(unit.box, timber, x, y + 7 * s, z, 13.5 * s, 2.6 * s, 9.5 * s, tilt, turn);
      p.put(unit.ball, brass, x, y + 7 * s, z, 2.2 * s, 2.2 * s, 10 * s, tilt, turn);
    };
    const amphora = (p, x, y, z, s, turn, lean) => {
      p.put(unit.ball, clay, x, y + 5 * s, z, 7 * s, 11 * s, 7 * s, lean, turn);
      p.put(unit.column, clay, x, y + 5 * s, z, 3 * s, 9.5 * s, 3 * s, lean, turn);
    };
    // Each returns what stays on the bottom (`base`), what the winch brings up (`prize`), and how high the prize stands.
    const finds = {
      // A small hull on its side: keel, a row of ribs, a snapped mast, sand drifted over one end. The strongbox is in the hold.
      wreck(r) {
        const base = plan(), prize = plan();
        base.put(unit.box, timber, 0, 1, 0, 76, 3, 4);
        for (let k = 0; k < 7; k++) {
          const u = k / 6, R = 6 + Math.sin(Math.PI * u) * 11, x = -33 + u * 66;
          if (r() < .16) continue;
          base.put(unit.arch, timber, x, R + 1, 0, R, R, R, 0, Math.PI / 2, Math.PI);
          if (r() < .6) base.put(unit.box, timber, x + 5, R * .55, (k % 2 ? 1 : -1) * R * .8, 19, 3, 1, k % 2 ? .5 : -.5);
        }
        base.put(unit.column, timber, -9, 1, 0, 2.8, 46, 2.8, .42, 0, .28);
        base.put(unit.column, timber, 15, 3, 13, 2, 28, 2, 0, .4, Math.PI / 2);
        base.put(unit.rocks[0], sand, 20, -3, 2, 30, 6, 20, 0, r() * TAU);
        for (let k = 0; k < 4; k++) base.sprout(r, -30 + r() * 60, 2 + r() * 8, (r() - .5) * 20, 3 + r() * 3);
        strongbox(prize, -2, 2, 1, .8, r() * TAU);
        return { base: base.finish([.24, 0, .04]), prize: prize.finish(), top: 12 };
      },
      // A chest half under the sand among jars that broke open long ago.
      cache(r) {
        const base = plan(), prize = plan();
        base.put(unit.rocks[1], sand, 0, -4, 0, 26, 7, 21, 0, r() * TAU);
        amphora(base, 13, 0, 5, 1, r() * TAU, 1.2);
        amphora(base, -12, 0, -8, .85, r() * TAU, .5);
        amphora(base, -6, -1, 12, .7, r() * TAU, 1.45);
        base.put(unit.rocks[2], stone, 14, 0, -11, 6, 4, 5, 0, r() * TAU);
        for (let k = 0; k < 5; k++) base.put(unit.ball, brass, (r() - .5) * 22, 2.4, (r() - .5) * 18, 1.5, .5, 1.5);
        for (let k = 0; k < 3; k++) base.sprout(r, (r() - .5) * 36, 0, (r() - .5) * 30, 3 + r() * 3);
        strongbox(prize, 0, -.5, 0, 1, r() * TAU, .22);
        return { base: base.finish(), prize: prize.finish(), top: 11 };
      },
      // Something made to be looked at: a statue's head, a ship's bell, an anchor grown green.
      relic(r) {
        const base = plan(), prize = plan(), sort = Math.floor(r() * 3);
        base.put(unit.rocks[0], sand, 0, -4, 0, 24, 7, 22, 0, r() * TAU);
        base.put(unit.box, stone, -10, 0, 8, 12, 5, 12, .1, r() * TAU);
        base.put(unit.column, stone, 12, 1, -9, 6, 15, 6, 0, r() * TAU, 1.35);
        for (let k = 0; k < 4; k++) base.sprout(r, (r() - .5) * 34, 0, (r() - .5) * 30, 3 + r() * 4);
        let lean = [0, 0, 0], top = 14;
        if (sort === 0) {
          prize.put(unit.rocks[1], stone, 0, 11, 0, 9, 13, 10);
          prize.put(unit.box, stone, 0, 13, 7, 15, 3, 5);
          prize.put(unit.box, stone, 0, 5, 8, 3.4, 9, 5, -.14);
          prize.put(unit.box, hollow, -4, 10.5, 8.4, 3.6, 2.2, 2.4);
          prize.put(unit.box, hollow, 4, 10.5, 8.4, 3.6, 2.2, 2.4);
          prize.put(unit.column, stone, 0, -3, 0, 9, 6, 9);
          prize.sprout(r, 0, 23, 0, 5);
          lean = [-.55, r() * TAU, .22];
          top = 20;
        } else if (sort === 1) {
          prize.put(unit.spire, verdigris, 0, 0, 0, 17, 15, 17);
          prize.put(unit.column, verdigris, 0, 0, 0, 18, 2.4, 18);
          prize.put(unit.ball, verdigris, 0, 14, 0, 6, 5, 6);
          prize.put(unit.box, timber, 0, 16, 0, 22, 3, 4);
          lean = [.5, r() * TAU, .3];
          top = 16;
        } else {
          prize.put(unit.column, verdigris, 0, 0, 0, 2.6, 30, 2.6);
          prize.put(unit.arch, verdigris, 0, 11, 0, 11, 11, 11, 0, 0, Math.PI);
          prize.put(unit.box, verdigris, 0, 26, 0, 3, 2.4, 17);
          prize.put(unit.arch, verdigris, 0, 31, 0, 2.6, 2.6, 2.6, 0, Math.PI / 2);
          lean = [1.15, r() * TAU, .1];
          top = 12;
        }
        return { base: base.finish(), prize: prize.finish(lean), top };
      },
    };

    const sites = new Map();
    const bubbles = pool(18, () => new T.Mesh(bubbleShape, air));
    const flotsam = pool(12, () => { const m = new T.Mesh(unit.box, plank); m.castShadow = true; return m; });
    const mud = pool(6, () => new T.Mesh(unit.ball, silt));
    const hook = new T.Mesh(unit.ball, leadGrey);
    hook.visible = false;
    scene.add(hook);
    let tellAt = 0, work = 0;
    function liftFind(e) {
      const site = sites.get(e.id);
      if (site) site.lift = 0;
    }
    function keepDigs(state, time, dt, ax, az) {
      const live = new Set(), boat = state.boat;
      let nBubble = 0, nPlank = 0, busy = null, pulse = false;
      if (time > tellAt) { tellAt = time + 1.2; pulse = true; }
      for (const dig of state.digs || []) {
        if (Math.hypot(dig.x - ax, dig.y - az) > 1000 || !finds[dig.kind]) continue;
        live.add(dig.id);
        let site = sites.get(dig.id);
        if (!site) {
          const built = finds[dig.kind](seeded(dig.x + 17, dig.y - 5));
          const group = new T.Group(), glint = new T.Mesh(unit.ball, glintGold);
          group.add(built.base, built.prize, glint);
          group.rotation.y = -dig.angle;
          group.scale.setScalar(.9 + dig.tier * .12);
          built.prize.visible = glint.visible = !dig.done;
          scene.add(group);
          site = { group, prize: built.prize, glint, top: built.top, own: [...built.base.userData.own, ...built.prize.userData.own], phase: (dig.x * .013 + dig.y * .007) % TAU };
          sites.set(dig.id, site);
        }
        // The bed is rebuilt as the boat moves, so the site is set down on it again every frame.
        const floor = bedAt(dig.x, dig.y), size = site.group.scale.x, tell = dig.tell || 0;
        site.group.position.set(dig.x, -floor, dig.y);
        const raising = site.lift !== undefined;
        if (dig.working) busy = { dig, site, floor };
        // Worked loose by the winch it shivers; raised, it comes up the line to the surface and is taken aboard.
        if (raising) {
          site.lift += dt;
          const u = clamp(site.lift / 1.7, 0, 1), rise = (floor - 3) * (1 - (1 - u) ** 2);
          site.prize.position.set(0, rise / size, 0);
          site.prize.rotation.y = u * 2.2;
          site.glint.visible = false;
          span(winchRope, boat.x, 12, boat.y, dig.x, Math.min(8, -floor + rise + site.top * size), dig.y, .7);
          if (u >= 1) {
            site.lift = undefined;
            site.prize.visible = false;
            winchRope.visible = false;
            splash(dig.x, dig.y, 13, 30);
            spray(dig.x, dig.y, 16, 6, 12);
          }
        } else if (!dig.done) {
          site.prize.position.set(0, dig.progress * 3 / size, 0);
          site.prize.rotation.z = dig.working ? Math.sin(time * 15) * .035 : 0;
          site.glint.visible = true;
          site.glint.position.set(0, site.top + 2, 0);
          site.glint.scale.setScalar((1.6 + 1.1 * Math.sin(time * 2.3 + site.phase) ** 2) * (.45 + .55 * tell));
        } else {
          site.prize.visible = site.glint.visible = false;
        }
        if (tell < .03 || dig.done) continue;
        // What gives it away from above: air coming up in a thin column, rings where it breaks the surface,
        // and over a wreck a few planks that never quite drift off.
        for (let k = 0; k < 6; k++) {
          const mesh = bubbles[nBubble++];
          if (!mesh) break;
          const u = (time * .3 + k / 6 + site.phase) % 1;
          mesh.visible = true;
          mesh.position.set(dig.x + Math.sin(time * 1.9 + k * 2.1) * (2 + u * 5), -floor + site.top + (floor - site.top - 1) * u, dig.y + Math.cos(time * 1.6 + k * 1.3) * (2 + u * 5));
          mesh.scale.setScalar((1 + u * 1.7) * tell);
        }
        if (pulse) ripple(dig.x + Math.sin(time * 3.1 + site.phase) * 7, dig.y + Math.cos(time * 2.7 + site.phase) * 7, 10, 1.6, .5 * tell);
        if (dig.kind === 'wreck') for (let k = 0; k < 4; k++) {
          const mesh = flotsam[nPlank++];
          if (!mesh) break;
          const a = site.phase + k * 1.7 + time * .05, d = 22 + k * 6;
          mesh.visible = true;
          mesh.position.set(dig.x + Math.cos(a) * d, .35 + Math.sin(time * 1.8 + k) * .45, dig.y + Math.sin(a) * d);
          mesh.rotation.set(Math.sin(time * 1.2 + k) * .12, a * 2 + k, 0);
          mesh.scale.set((8 + k * 3) * tell, 1.1, 2.8 * tell);
        }
      }
      for (let i = nBubble; i < bubbles.length; i++) bubbles[i].visible = false;
      for (let i = nPlank; i < flotsam.length; i++) flotsam[i].visible = false;
      for (const [id, site] of sites) {
        if (live.has(id)) continue;
        scene.remove(site.group);
        site.own.forEach(geometry => geometry.dispose());
        sites.delete(id);
      }
      // The winch: a line lowered from the boat to the find, and the bottom stirred up around it.
      work += ((busy ? 1 : 0) - work) * (1 - Math.exp(-dt * (busy ? 2.4 : 5)));
      const lifting = [...sites.values()].some(site => site.lift !== undefined);
      hook.visible = false;
      if (busy) {
        const { dig, site, floor } = busy, endY = 12 + (-floor + site.top * site.group.scale.x - 12) * Math.min(1, work * 1.25);
        span(winchRope, boat.x, 12, boat.y, dig.x, endY, dig.y, .7);
        hook.visible = true;
        hook.position.set(dig.x, endY, dig.y);
        hook.scale.setScalar(2.4);
        if (pulse) ripple(boat.x + (dig.x - boat.x) * .5, boat.y + (dig.y - boat.y) * .5, 9, .9, .5);
        mud.forEach((mesh, k) => {
          const u = (time * .45 + k / mud.length) % 1, a = k * 2.4 + site.phase;
          mesh.visible = work > .08;
          mesh.position.set(dig.x + Math.cos(a) * (5 + u * 24), -floor + 3 + u * 13, dig.y + Math.sin(a) * (5 + u * 24));
          mesh.scale.setScalar((5 + u * 15) * work * Math.sin(Math.PI * u) ** .4 + .01);
        });
      } else {
        if (!lifting) winchRope.visible = false;
        mud.forEach(mesh => { mesh.visible = false; });
      }
    }
    // ---- what is under the boat ---------------------------------------------------------------------------------------
    // Awake, it keeps a ring of arms standing in the water around itself. Asleep, all it gives away is a few bubbles.
    const arms = pool(7, () => { const m = new T.Mesh(limbShape, flesh.knotmother); m.castShadow = true; m.frustumCulled = false; return m; });
    let breathAt = 0, armsUp = 0;
    function keepSleepers(state, speciesInfo, time, dt, ax, az) {
      let awake = null;
      for (const item of state.creatures) {
        if (item.visible === false || !speciesInfo[item.species]?.boss || Math.hypot(item.x - ax, item.y - az) > 900) continue;
        if (!item.asleep) { awake = item; continue; }
        if (time > breathAt) {
          const a = time * 3.7 % TAU, d = 20 + (time * 13.3 % 1) * item.size * .2;
          ripple(item.x + Math.cos(a) * d, item.y + Math.sin(a) * d, 11, 2.4, .5);
        }
      }
      if (time > breathAt) breathAt = time + 1.9;
      wakeful = awake ? awake.species : wakeful;
      armsUp += ((awake ? 1 : 0) - armsUp) * (1 - Math.exp(-dt * (awake ? .8 : 2.5)));
      arms.forEach((arm, k) => {
        if (!awake || armsUp < .02 || globalThis.HushBosses?.has(awake.species)) { arm.visible = false; return; }
        const a = k / arms.length * TAU + time * .11, d = awake.size * (.30 + .05 * Math.sin(k * 2.1));
        arm.visible = true;
        arm.material = flesh[awake.species] || flesh.knotmother;
        arm.position.set(awake.x + Math.cos(a) * d, -112 + armsUp * (74 + Math.sin(time * .9 + k * 1.9) * 26), awake.y + Math.sin(a) * d * .8);
        arm.rotation.set(Math.sin(time * .8 + k) * .22, -a + Math.PI + Math.sin(time * .5 + k * 1.3) * .5, Math.sin(time * 1.1 + k * 2.3) * .25);
        arm.scale.setScalar(1.5 + (k % 3) * .25);
      });
    }

    // ---- what an island is worth landing at for ---------------------------------------------------------------------
    const dry = color => new T.MeshLambertMaterial({ color });
    const paints = { wood: dry('#7a5230'), band: dry('#e2b23c'), gold: new T.MeshLambertMaterial({ color: '#ffd84a', emissive: '#8a5a08' }),
      wall: dry('#b9b2a2'), dark: dry('#3a3d42'), flag: dry('#8f2a22'), cloth: [dry('#e8432a'), dry('#f0c040'), dry('#2f8fa8')],
      shell: dry('#6e8a4a'), skin: dry('#a8a070'), lamp: new T.MeshLambertMaterial({ color: '#ffd768', emissive: '#e09a18' }) };
    const found = new Map();
    function dressIsland(island, group) {
      if (!island.feature) return;
      const reach = island.size * .36, r = seeded(island.x, island.y);
      const part = (geometry, material, x, y, z, sx, sy, sz, ry = 0, rz = 0) => {
        const mesh = new T.Mesh(geometry, material);
        mesh.position.set(x, y, z);
        mesh.scale.set(sx, sy, sz);
        mesh.rotation.set(0, ry, rz);
        mesh.castShadow = true;
        group.add(mesh);
        return mesh;
      };
      const a = r() * TAU, bx = Math.cos(a) * reach * .84, bz = Math.sin(a) * reach * .84;
      const entry = { feature: island.feature, turtles: [] };
      if (island.feature === 'chest') {
        part(unit.box, paints.wood, bx, 1, bz, 13, 7, 9, -a);
        part(unit.box, paints.band, bx, 1.2, bz, 3, 7.2, 9.4, -a);
        entry.glow = part(unit.ball, paints.gold, bx, 8, bz, 9, 4, 6, -a);
        entry.lid = part(unit.box, paints.wood, bx, 8, bz, 13.4, 3, 9.4, -a);
        entry.at = [bx, bz, a];
      } else if (island.feature === 'trader') {
        // A jetty out over the water, a striped awning, a lamp, and crates.
        for (let k = 0; k < 5; k++) part(unit.box, paints.wood, Math.cos(a) * (reach * .8 + k * 11), 2.2, Math.sin(a) * (reach * .8 + k * 11), 10, 1.2, 15, -a);
        for (const side of [-1, 1]) for (const k of [1, 4]) part(unit.column, paints.wood, Math.cos(a) * (reach * .8 + k * 11) - Math.sin(a) * side * 7, -8, Math.sin(a) * (reach * .8 + k * 11) + Math.cos(a) * side * 7, 2, 13, 2);
        for (const [dx, dz] of [[-9, -9], [9, -9], [-9, 9], [9, 9]]) part(unit.column, paints.wood, bx * .8 + dx, 1, bz * .8 + dz, 1.4, 19, 1.4);
        for (let k = 0; k < 4; k++) part(unit.box, paints.cloth[k % 2], bx * .8 - 9.5 + k * 6.3, 20, bz * .8, 6.3, 1, 23, 0, .1);
        part(unit.box, paints.wood, bx * .8, 1, bz * .8, 16, 7, 6);
        part(unit.box, paints.cloth[2], bx * .8 + 12, 1, bz * .8 + 8, 6, 6, 6, .4);
        part(unit.column, paints.wood, Math.cos(a) * (reach * .8 + 50), 2, Math.sin(a) * (reach * .8 + 50), 1.4, 22, 1.4);
        part(unit.ball, paints.lamp, Math.cos(a) * (reach * .8 + 50), 26, Math.sin(a) * (reach * .8 + 50), 6, 7, 6);
      } else if (island.feature === 'fort' && globalThis.HushShips?.has('fort')) {
        // The fort stands in the shallows off the island's shore, guns to seaward, joined to the land by its own dock.
        const fort = globalThis.HushShips.build(T, 'fort', Math.floor(r() * 997), { crew: island.crew ? globalThis.HushCrewOf?.(island.crew) || null : null, material: (m) => { m.onBeforeCompile = (shader) => { shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight = max(outgoingLight * 1.3, diffuseColor.rgb * .55);\n#include <opaque_fragment>'); }; return m; } });
        fort.group.position.set(Math.cos(a) * (reach * .7 + 52), 0, Math.sin(a) * (reach * .7 + 52));
        fort.group.rotation.y = -a;
        fort.group.scale.setScalar(clamp(reach / 30, 1.45, 1.9));
        fort.group.traverse(o => { if (o.isMesh && o.material && !o.material.transparent && o.material.type !== 'MeshBasicMaterial') o.castShadow = true; });
        group.add(fort.group);
        entry.fort = fort; entry.fire = 0;
      } else if (island.feature === 'fort') {
        const tall = reach * 1.15 + 34, wide = Math.max(26, reach * .5);
        entry.keep = [
          part(unit.column, paints.wall, 0, 0, 0, wide, tall, wide),
          part(unit.column, paints.dark, 0, tall, 0, wide * 1.25, 6, wide * 1.25),
          part(unit.column, paints.wood, 0, tall + 6, 0, 1.6, 30, 1.6),
          part(unit.box, paints.flag, 9, tall + 24, 0, 18, 11, .6),
        ];
        for (let k = 0; k < 8; k++) entry.keep.push(part(unit.box, paints.wall, Math.cos(k / 8 * TAU) * wide * .56, tall + 6, Math.sin(k / 8 * TAU) * wide * .56, 6, 6, 6, -k / 8 * TAU));
        for (let k = 0; k < 3; k++) entry.keep.push(part(unit.column, paints.dark, Math.cos(k * 2.1 + a) * wide * .6, tall * .72, Math.sin(k * 2.1 + a) * wide * .6, 4, 15, 4, -(k * 2.1 + a), Math.PI / 2));
        entry.tall = tall;
      } else if (island.feature === 'turtles') {
        // Land turtles on the sand. They walk a few steps, stop, and pull their heads in when the boat is close.
        for (let k = 0; k < 2 + Math.floor(r() * 3); k++) {
          const b = a + (k - 1) * .9 + r() * .4, size = 7 + r() * 9, turtle = new T.Group();
          const add = (geometry, material, x, y, z, sx, sy, sz) => { const m = new T.Mesh(geometry, material); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.castShadow = true; turtle.add(m); return m; };
          add(unit.ball, paints.shell, 0, size * .34, 0, size * 1.5, size * .8, size * 1.2);
          const head = add(unit.ball, paints.skin, size * .86, size * .3, 0, size * .5, size * .4, size * .4);
          for (const [lx, lz] of [[.5, .5], [.5, -.5], [-.5, .5], [-.5, -.5]]) add(unit.ball, paints.skin, lx * size, size * .1, lz * size, size * .36, size * .3, size * .36);
          turtle.position.set(Math.cos(b) * reach * .82, 1.2, Math.sin(b) * reach * .82);
          group.add(turtle);
          entry.turtles.push({ turtle, head, size, around: b, phase: r() * TAU, reach: reach * .82 });
        }
      }
      found.set(island.id, entry);
    }

    function keepIslands(state, time, dt) {
      const live = new Map(state.islands.map(island => [island.id, island]));
      for (const [id, entry] of found) {
        const island = live.get(id);
        if (!island) { found.delete(id); continue; }
        if (entry.lid) {
          // The lid swings back and the gold shows once the chest has been opened.
          entry.open = (entry.open ?? (island.opened ? 1 : 0)) + ((island.opened ? 1 : 0) - (entry.open ?? 0)) * Math.min(1, dt * 5);
          const [bx, bz, a] = entry.at;
          entry.lid.rotation.set(0, -a, 0);
          entry.lid.position.set(bx - Math.sin(a) * 0, 8 + entry.open * 5, bz);
          entry.lid.rotation.x = -entry.open * 1.1;
          entry.glow.visible = entry.open > .3;
          entry.glow.position.y = 6.5 + Math.sin(time * 3) * .4;
        }
        if (entry.fort) {
          const keeper = state.creatures.find(item => item.id === id + '/fort');
          const standing = Boolean(keeper && !keeper.spent), full = keeper?.maxHp || keeper?.hp || 1;
          for (const shot of state.shots || []) if (shot.age < .12 && Math.hypot(shot.x - island.x, shot.y - island.y) < island.size * .6 && Math.hypot(shot.x - state.boat.x, shot.y - state.boat.y) > 40) entry.fire = 1;
          entry.fire = Math.max(0, entry.fire - dt * 2.2);
          entry.fort.update(dt, { time, hp: standing ? clamp(keeper.hp / full, 0, 1) : .05, firing: standing ? entry.fire : 0, sinking: 0,
            alert: standing && Math.hypot(state.boat.x - island.x, state.boat.y - island.y) < 520 });
        }
        if (entry.keep) {
          const standing = state.creatures.some(item => item.id === id + '/fort' && !item.spent);
          if (!standing && !entry.fallen) {
            entry.fallen = true;
            entry.keep.forEach((mesh, k) => { if (k) mesh.visible = false; });
            entry.keep[0].scale.y = entry.tall * .32;
          }
        }
        for (const t of entry.turtles) {
          const shy = Math.hypot(state.boat.x - island.x, state.boat.y - island.y) < island.size * .36 + 110;
          const step = Math.sin(time * .5 + t.phase) > .1 && !shy;
          if (step) t.around += dt * 2.4 / t.reach * (t.phase > Math.PI ? 1 : -1);
          t.turtle.position.set(Math.cos(t.around) * t.reach, 1.2 + (step ? Math.abs(Math.sin(time * 5 + t.phase)) * .5 : 0), Math.sin(t.around) * t.reach);
          t.turtle.rotation.y = -(t.around + (t.phase > Math.PI ? 1 : -1) * Math.PI / 2);
          t.head.position.x += ((shy ? .45 : .86) * t.size - t.head.position.x) * Math.min(1, dt * 4);
        }
      }
    }

    // A drowned tree: a leaning trunk that goes down into the mud, broken off at the top, with a few bare limbs.
    function snagGeometry() {
      const limb = new T.CylinderGeometry(.26, .5, 1, 6).translate(0, .5, 0).toNonIndexed(), positions = [], normals = [];
      const add = (x, y, z, wide, tall, ry, rz) => {
        pose.position.set(x, y, z); pose.rotation.set(0, ry, rz); pose.scale.set(wide, tall, wide); pose.updateMatrix();
        const copy = limb.clone().applyMatrix4(pose.matrix);
        positions.push(...copy.attributes.position.array); normals.push(...copy.attributes.normal.array);
      };
      add(0, -26, 0, 5.2, 62, 0, .07);
      add(-2.2, 14, 0, 2.2, 17, .4, .95);
      add(-2.6, 22, .5, 1.9, 21, 2.6, .70);
      add(-3.2, 28, 0, 1.5, 14, 4.4, 1.15);
      add(3.2, 29.6, 4, .9, 9, .9, -.5);
      add(-3.4, 33, 0, 1.3, 9, 1.4, -.35);
      pose.rotation.set(0, 0, 0);
      const geometry = new T.BufferGeometry();
      geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
      geometry.setAttribute('normal', new T.Float32BufferAttribute(normals, 3));
      return geometry;
    }

    // Coral, built the way it grows. Every piece is a handful of faceted parts merged into one shape of height about one,
    // standing on y = 0, with its own shading baked in: dark at the root, pale at the growing tips, each facet a touch off
    // its neighbour so the paint filter has planes to pick out.
    function coralKit() {
      const m4 = new T.Matrix4(), q4 = new T.Quaternion(), up = new T.Vector3(0, 1, 0), at = new T.Vector3(), size = new T.Vector3(), dir = new T.Vector3();
      const finish = (parts, seed) => {
        const positions = [];
        for (const [geometry, matrix] of parts) {
          const copy = (geometry.index ? geometry.toNonIndexed() : geometry.clone()).applyMatrix4(matrix);
          positions.push(...copy.attributes.position.array); copy.dispose();
        }
        let top = 0, wide = 0;
        for (let i = 0; i < positions.length; i += 3) { top = Math.max(top, positions[i + 1]); wide = Math.max(wide, Math.hypot(positions[i], positions[i + 2])); }
        const k = 1 / Math.max(top, wide, 1e-3), colors = new Float32Array(positions.length), r = seeded(seed * 3 + 1, seed * 7 - 2);
        for (let i = 0; i < positions.length; i += 9) {
          const y = (positions[i + 1] + positions[i + 4] + positions[i + 7]) / 3 / Math.max(top, 1e-3);
          const tone = .34 + .98 * Math.pow(clamp(y, 0, 1), 1.5) + (r() - .5) * .16;
          for (let j = 0; j < 9; j++) { positions[i + j] *= k; colors[i + j] = tone; }
        }
        const geometry = new T.BufferGeometry();
        geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
        geometry.setAttribute('color', new T.BufferAttribute(colors, 3));
        geometry.computeVertexNormals();
        return geometry;
      };
      const limb = new T.CylinderGeometry(.62, 1, 1, 5, 1, true).translate(0, .5, 0), cap = new T.ConeGeometry(.62, .9, 5).translate(0, .45, 0);
      const twig = (parts, from, way, long, thick, flat = 1) => {
        q4.setFromUnitVectors(up, way); size.set(thick, long, thick * flat);
        parts.push([limb, new T.Matrix4().compose(from, q4, size)]);
        return from.clone().addScaledVector(way, long);
      };
      const tip = (parts, from, way, thick) => { q4.setFromUnitVectors(up, way); size.set(thick, thick * 1.6, thick); parts.push([cap, new T.Matrix4().compose(from, q4, size)]); };
      // Staghorn: antlers. Each branch forks into two or three thinner ones that reach up and out.
      const stag = (seed, depth = 2) => {
        const r = seeded(seed, seed * 5 + 3), parts = [];
        const grow = (from, way, long, thick, left) => {
          const end = twig(parts, from, way, long, thick);
          if (!left) return tip(parts, end, way, thick * .62);
          const forks = 2 + (r() < .45 ? 1 : 0);
          for (let i = 0; i < forks; i++) {
            const a = r() * Math.PI * 2, lean = .42 + r() * .5;
            dir.set(Math.cos(a) * Math.sin(lean), Math.cos(lean), Math.sin(a) * Math.sin(lean)).add(way).add(up).normalize();
            grow(end, dir.clone(), long * (.66 + r() * .2), thick * .74, left - 1);
          }
        };
        for (let i = 0; i < 3 + Math.floor(r() * 2); i++) {
          const a = i * 2.2 + r(), lean = .25 + r() * .55;
          grow(new T.Vector3(Math.cos(a) * .7, 0, Math.sin(a) * .7), new T.Vector3(Math.cos(a) * Math.sin(lean), Math.cos(lean), Math.sin(a) * Math.sin(lean)), 3.0 + r() * 1.4, 1.2, depth);
        }
        return finish(parts, seed);
      };
      // Table coral: a short foot under wide ragged plates, one above another, each off-centre.
      const table = (seed) => {
        const r = seeded(seed, seed * 3 + 11), parts = [];
        parts.push([new T.CylinderGeometry(.5, 1.25, 3.2, 6), m4.clone().makeTranslation(0, 1.6, 0)]);
        const tiers = 2 + Math.floor(r() * 2);
        for (let t = 0; t < tiers; t++) {
          const plate = new T.CylinderGeometry(1, .78, .34, 13, 1), p = plate.attributes.position, wide = 5.2 - t * 1.25 + r();
          for (let i = 0; i < p.count; i++) {
            const a = Math.atan2(p.getZ(i), p.getX(i)), rag = 1 + Math.sin(a * 5 + seed + t) * .10 + Math.sin(a * 11 + t * 3) * .06;
            p.setXYZ(i, p.getX(i) * rag, p.getY(i) + Math.hypot(p.getX(i), p.getZ(i)) * .16, p.getZ(i) * rag);
          }
          at.set((r() - .5) * 1.6 * t, 3 + t * 1.5, (r() - .5) * 1.6 * t); q4.setFromEuler(new T.Euler((r() - .5) * .22, r() * 6, (r() - .5) * .22)); size.set(wide, 1.5, wide * (.8 + r() * .2));
          parts.push([plate, new T.Matrix4().compose(at.clone(), q4.clone(), size.clone())]);
        }
        return finish(parts, seed);
      };
      // Sea fan: a flat lace of ribs spreading from one foot, with the thin web between them.
      const fan = (seed) => {
        const r = seeded(seed * 2 + 5, seed + 9), parts = [];
        const grow = (from, angle, long, thick, left) => {
          const end = twig(parts, from, new T.Vector3(Math.sin(angle), Math.cos(angle), 0), long, thick, .45);
          if (!left) return;
          const forks = left > 2 ? 3 : 2;
          for (let i = 0; i < forks; i++) grow(end, angle + (i - (forks - 1) / 2) * (.34 + r() * .16) + (r() - .5) * .12, long * (.66 + r() * .16), thick * .7, left - 1);
        };
        grow(new T.Vector3(0, 0, 0), 0, 2.6, .62, 3);
        const web = new T.CircleGeometry(7.4, 9, Math.PI * .5 - .95, 1.9);
        parts.push([web, m4.clone().makeTranslation(0, .6, -.06)]);
        return finish(parts, seed);
      };
      // Pillar coral: a clump of blunt fingers of different heights.
      const fingers = (seed) => {
        const r = seeded(seed + 31, seed * 9), parts = [], count = 6 + Math.floor(r() * 4);
        for (let i = 0; i < count; i++) {
          const a = i * 2.4 + r(), d = Math.sqrt(i / count) * 2.4, tall = (1 - d / 3.4) * (3 + r() * 3.4) + 1, thick = .85 + r() * .45, lean = d * .12;
          const way = new T.Vector3(Math.cos(a) * lean, 1, Math.sin(a) * lean).normalize();
          const end = twig(parts, new T.Vector3(Math.cos(a) * d, 0, Math.sin(a) * d), way, tall, thick);
          tip(parts, end, way, thick * .62);
        }
        return finish(parts, seed);
      };
      return { stag, table, fan, fingers };
    }
    const kit = coralKit();

    // ---- what marks a water out from the next: ice floes and bergs, mangrove stands, coral heads, vents, stacks, pillars ----
    const CELL = 120, SPAN = 6;
    const sown = {
      floes: new T.InstancedMesh(unit.rocks[0], new T.MeshLambertMaterial({ color: '#f6fcff', emissive: '#5d7f8c' }), 260),
      stilts: new T.InstancedMesh(unit.column, dry('#5c4630'), 3800),
      crowns: new T.InstancedMesh(unit.tufts[0], dry('#ffffff'), 560),
      heads: new T.InstancedMesh(unit.tufts[1], aquatic(lambert('#ffffff')), 1000),
      stag: new T.InstancedMesh(kit.stag(3), aquatic(new T.MeshLambertMaterial({ color: '#ffffff', vertexColors: true, flatShading: true })), 300),
      stagB: new T.InstancedMesh(kit.stag(17, 1), aquatic(new T.MeshLambertMaterial({ color: '#ffffff', vertexColors: true, flatShading: true })), 800),
      table: new T.InstancedMesh(kit.table(5), aquatic(new T.MeshLambertMaterial({ color: '#ffffff', vertexColors: true, flatShading: true })), 600),
      fan: new T.InstancedMesh(kit.fan(8), aquatic(new T.MeshLambertMaterial({ color: '#ffffff', vertexColors: true, flatShading: true, side: T.DoubleSide })), 500),
      fingers: new T.InstancedMesh(kit.fingers(2), aquatic(new T.MeshLambertMaterial({ color: '#ffffff', vertexColors: true, flatShading: true })), 1100),
      // Icebergs: the same cut boulders, flat-shaded so every plane of the ice is a facet. The root is one more, upside down
      // and under water, pale enough to show blue through it.
      bergs: new T.InstancedMesh(boulderGeometry(12, 2), new T.MeshLambertMaterial({ color: '#f3fbff', emissive: '#5f8799', flatShading: true }), 300),
      roots: new T.InstancedMesh(unit.rocks[2], aquatic(new T.MeshLambertMaterial({ color: '#c6eef9', emissive: '#2a6d86' })), 40),
      // Standing stone: basalt stacks in Cinderwater, sandstone pillars and arches in the Sunken Stair. The stone shader
      // turns it black and cracks it with fire, or lays it in beds, by the water it stands in.
      stacks: new T.InstancedMesh(unit.rocks[0], aquatic(lambert('#ffffff'), { rock: true }), 280),
      snags: new T.InstancedMesh(snagGeometry(), aquatic(lambert('#ffffff')), 110),
    };
    // Vents: the pit of each cone is ringed with cracked basalt, and the melt under it throws its light into the water:
    // a wide dim glow and a small fierce one inside it.
    const VENTS = 14, tick = { value: 0 };
    const halos = new T.InstancedMesh(new T.CircleGeometry(1, 24).rotateX(-Math.PI / 2), new T.ShaderMaterial({
      transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { uTime: tick },
      vertexShader: `varying vec2 vUv; varying float vSeed;
        void main() { vUv = uv; vSeed = instanceMatrix[3].x*.013 + instanceMatrix[3].z*.007; gl_Position = projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.); }`,
      fragmentShader: `uniform float uTime; varying vec2 vUv; varying float vSeed;
        void main() {
          vec2 q = vUv - .5;
          float r = length(q)*2., spoke = .82 + .18*sin(atan(q.y,q.x)*7. + vSeed*9. + sin(uTime*.6+vSeed)*1.5);
          float a = pow(max(0.,1.-r/spoke),2.1) * (.80 + .20*sin(uTime*2.1+vSeed*30.)*sin(uTime*1.3+r*9.));
          gl_FragColor = vec4(mix(vec3(.85,.13,.01),vec3(1.,.60,.16),a)*a*.95,1.);
          #include <colorspace_fragment>
        }`,
    }), VENTS * 2);
    const fizz = new T.InstancedMesh(bubbleShape, new T.MeshBasicMaterial({ map: bubbleMap, transparent: true, opacity: .85, depthWrite: false }), 96);
    const steam = new T.InstancedMesh(unit.tufts[0], new T.MeshBasicMaterial({ color: '#f1eee6', transparent: true, opacity: .17, depthWrite: false }), 40);
    for (const mesh of [halos, fizz, steam]) { mesh.frustumCulled = false; mesh.count = 0; scene.add(mesh); }
    // Sparks over the cinder sea and glints over the reeds: one cloud of points that follows the boat.
    const MOTES = 140;
    const moteGeometry = new T.BufferGeometry();
    moteGeometry.setAttribute('position', new T.BufferAttribute(new Float32Array(MOTES * 3), 3));
    moteGeometry.setAttribute('color', new T.BufferAttribute(new Float32Array(MOTES * 3), 3));
    moteGeometry.setAttribute('aSize', new T.BufferAttribute(new Float32Array(MOTES), 1));
    const motes = new T.Points(moteGeometry, new T.ShaderMaterial({
      transparent: true, depthWrite: false, blending: T.AdditiveBlending, vertexColors: true,
      vertexShader: `attribute float aSize; varying vec3 vTone;
        void main() { vTone = color; vec4 mv = modelViewMatrix*vec4(position,1.); gl_PointSize = aSize*1700./max(1.,-mv.z); gl_Position = projectionMatrix*mv; }`,
      fragmentShader: `varying vec3 vTone;
        void main() { float d = length(gl_PointCoord-.5); gl_FragColor = vec4(vTone*smoothstep(.5,.12,d),1.);
          #include <colorspace_fragment>
        }`,
    }));
    motes.frustumCulled = false; motes.visible = false; scene.add(motes);
    let ventList = [], motesOn = false;
    for (const mesh of Object.values(sown)) { mesh.frustumCulled = false; mesh.count = 0; mesh.castShadow = true; scene.add(mesh); }
    const basalt = ['#4b4845', '#3d3b3a', '#565250'].map(c => new T.Color(c));
    const sandstone = ['#e2b487', '#cf9a6c', '#edc79a'].map(c => new T.Color(c));
    const sedge = ['#8a9a3c', '#a0a04a', '#6f8a36', '#b0aa58'].map(c => new T.Color(c));
    const deadwood = ['#9a927e', '#7d7868', '#b0a78f'].map(c => new T.Color(c));
    const none = [0, 0, 0, 0];
    // How high the stacking stone really stands for a height of one, so a column can be cut to end where it should.
    unit.rocks[0].computeBoundingBox();
    const rockTop = unit.rocks[0].boundingBox.max.y;
    // The share of each shaping water at a place. Without the renderer's blurred field, the water's own id decides.
    const weigh = (x, z, water) => climesAt ? climesAt(x, z)
      : [water === 'volcano' ? 1 : 0, water === 'marsh' ? 1 : 0, water === 'canyon' ? 1 : 0, water === 'ice' ? 1 : 0];
    const floorAt = (x, z) => seabed ? seabed(x, z) : bedAt(x, z);
    const vivid = ['#ff6a5a', '#ffb347', '#ff8ac0', '#c98aff', '#6ae0c8', '#fff0a0', '#ff5a8a'].map(c => new T.Color(c));
    const leafy = ['#4f8a3a', '#3c7434', '#6a9a42', '#2f6a3a'].map(c => new T.Color(c));
    const gardens = [['#e8604e', '#ff8a6a', '#ffc49a'], ['#e0922a', '#ffc04a', '#ffe9a0'], ['#9a62e6', '#c48aff', '#ecc4ff'],
      ['#2fb09c', '#62dcc0', '#c8fbe8'], ['#e84a80', '#ff7fae', '#ffd0e0'], ['#d8cfae', '#f6ecd0', '#ffffff']].map(g => g.map(c => new T.Color(c)));
    const overBoat = { value: new T.Vector2(1e9, 1e9) };
    {
      const leaves = sown.crowns.material, before = leaves.onBeforeCompile, keyed = leaves.customProgramCacheKey?.bind(leaves);
      leaves.onBeforeCompile = (shader, renderer) => {
        before?.call(leaves, shader, renderer);
        shader.uniforms.uOverBoat = overBoat;
        shader.vertexShader = 'uniform vec2 uOverBoat; varying float vThin;\n' + shader.vertexShader.replace('#include <project_vertex>',
          '#include <project_vertex>\n vThin = 1. - smoothstep(55., 115., distance((modelMatrix * instanceMatrix * vec4(0., 0., 0., 1.)).xz, uOverBoat));');
        shader.fragmentShader = 'varying float vThin;\n' + shader.fragmentShader.replace('#include <clipping_planes_fragment>',
          '#include <clipping_planes_fragment>\n if (vThin > 0.) { float cut = fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy / 2.), vec2(.06711056, .00583715)))); if (cut < vThin * .82) discard; }');
      };
      leaves.customProgramCacheKey = () => (keyed ? keyed() : '') + 'thin-crowns';
      leaves.needsUpdate = true;
    }
    let sownAt = '';
    function keepWaters(world, bx, bz) {
      overBoat.value.set(bx, bz);
      const cx = Math.round(bx / CELL), cz = Math.round(bz / CELL), key = cx + ',' + cz;
      if (key === sownAt || !world) return;
      sownAt = key;
      const n = { floes: 0, stilts: 0, crowns: 0, heads: 0, bergs: 0, roots: 0, stacks: 0, snags: 0, stag: 0, stagB: 0, table: 0, fan: 0, fingers: 0 };
      // What stands in the water here is solid: the rules are told where it is, so the hull strikes it and slides round.
      const hard = [], solid = (x, z, r) => { hard.push({ x, y: z, r }); };
      const set = (name, x, y, z, sx, sy, sz, ry = 0, rz = 0, rx = 0, color = null) => {
        const mesh = sown[name];
        if (n[name] >= mesh.instanceMatrix.count) return;
        pose.position.set(x, y, z);
        pose.rotation.set(rx, ry, rz);
        pose.scale.set(sx, sy, sz);
        pose.updateMatrix();
        mesh.setMatrixAt(n[name], pose.matrix);
        if (color) mesh.setColorAt(n[name], color);
        n[name]++;
      };
      // A length of wood from one point to another.
      const up = new T.Vector3(0, 1, 0), way = new T.Vector3(), base = new T.Vector3();
      const beam = (name, x0, y0, z0, x1, y1, z1, wide) => {
        const mesh = sown[name];
        if (n[name] >= mesh.instanceMatrix.count) return;
        way.set(x1 - x0, y1 - y0, z1 - z0);
        const long = way.length() || 1;
        pose.position.copy(base.set(x0, y0, z0));
        pose.quaternion.setFromUnitVectors(up, way.divideScalar(long));
        pose.scale.set(wide, long, wide);
        pose.updateMatrix();
        mesh.setMatrixAt(n[name]++, pose.matrix);
      };
      for (let i = -SPAN; i <= SPAN; i++) for (let j = -SPAN; j <= SPAN; j++) {
        const x0 = (cx + i) * CELL, z0 = (cz + j) * CELL, r = seeded(x0 * 3 + 1, z0 * 5 - 7);
        const x = x0 + (r() - .5) * CELL * .8, z = z0 + (r() - .5) * CELL * .8, pick = r();
        const water = biomeOf ? biomeOf(world, x, z) : world.biomeAt(x, z);
        {
          const k = weigh(x, z, water) || none, cinder = k[0], mire = k[1], stair = k[2], frost = k[3];
          const q = seeded(x0 * 7 + 13, z0 * 3 - 5), roll = q();
          if (frost > .3) {
            if (roll < frost * .11) {
              // An iceberg: a broad mass, a leaning spire, a low shoulder, and under them the root, bigger than all three.
              const S = 26 + q() * q() * 50, turn = q() * TAU, a = turn + 1 + q(), deep = Math.max(24, bedAt(x, z));
              set('bergs', x, -S * .10, z, S, S * (1.0 + q() * .8), S * (.7 + q() * .3), turn, (q() - .5) * .16);
              solid(x, z, S * .46); solid(x + Math.cos(a) * S * .30, z + Math.sin(a) * S * .30, S * .2); solid(x - Math.cos(a) * S * .52, z - Math.sin(a) * S * .52, S * .28);
              set('bergs', x + Math.cos(a) * S * .30, -S * .05, z + Math.sin(a) * S * .30, S * .42, S * (1.7 + q() * .9), S * .36, q() * TAU, (q() - .5) * .36, (q() - .5) * .30);
              set('bergs', x - Math.cos(a) * S * .52, -S * .08, z - Math.sin(a) * S * .52, S * .62, S * (.35 + q() * .3), S * .55, q() * TAU);
              const down = Math.min(S * 1.7, (deep - 4) / .9);
              set('roots', x, -down * .18 - 1, z, S * 1.35, down, S * 1.2, turn, 0, Math.PI);
            } else if (roll < frost * .24) {
              // A pressure ridge: where two floes met, the ice stood up on edge in a broken line across the slab.
              const s = 40 + q() * 36, turn = q() * TAU, shards = 5 + Math.floor(q() * 3);
              set('floes', x, -s * .12, z, s, s * .2, s * .7, turn);
              solid(x, z, s * .34);
              for (let m = 0; m < shards; m++) {
                const t = (m / (shards - 1) - .5) * s * 1.3 + (q() - .5) * 6, off = (q() - .5) * 9;
                set('bergs', x + Math.cos(turn) * t + Math.sin(turn) * off, 0, z - Math.sin(turn) * t + Math.cos(turn) * off,
                  5 + q() * 6, 12 + q() * 17, 3.5 + q() * 4, turn + (q() - .5) * .7, (q() - .5) * .8, (q() - .5) * .5);
              }
            } else if (roll < frost * .40) {
              // Growlers: lumps calved off something bigger, low in the water.
              for (let m = 0; m < 2 + Math.floor(q() * 3); m++) {
                const g = 7 + q() * 10, gx = x + (q() - .5) * 80, gz = z + (q() - .5) * 80;
                set('bergs', gx, -g * .22, gz, g, g * (.5 + q() * .6), g * (.7 + q() * .3), q() * TAU, (q() - .5) * .5, (q() - .5) * .4);
                solid(gx, gz, g * .42);
              }
            }
          }
          if (cinder > .3 && roll > 1 - cinder * .10) {
            // A basalt stack: a few splintered columns on one plinth that goes all the way down to the bed.
            const deep = Math.max(20, floorAt(x, z));
            set('stacks', x, -deep - 4, z, 30 + q() * 14, (deep - 4) / rockTop, 28 + q() * 12, q() * TAU, 0, 0, basalt[0]);
            solid(x, z, 17);
            for (let m = 0; m < 3 + Math.floor(q() * 3); m++) {
              const a = q() * TAU, d = m ? 7 + q() * 15 : 0, wide = 8 + q() * 9;
              set('stacks', x + Math.cos(a) * d, -16, z + Math.sin(a) * d, wide, (m ? 40 : 70) + q() * 60, wide * (.65 + q() * .5),
                q() * TAU, (q() - .5) * .34, (q() - .5) * .34, basalt[m % 3]);
            }
          }
          if (stair > .5 && roll < .19) {
            const deep = floorAt(x, z);
            // A pillar is three courses of stone on one footing, each narrower, so it stands in shoulders.
            const pillar = (px, pz, top, girth) => {
              const d = floorAt(px, pz) + 10, tall = d + top;
              if (top > 0) solid(px, pz, girth * .5);
              for (let m = 0; m < 3; m++) {
                set('stacks', px + (q() - .5) * girth * .3, -d + tall * m * .3, pz + (q() - .5) * girth * .3,
                  girth * (1 - m * .22), tall * (1 - m * .3) / rockTop, girth * (1 - m * .22) * (.8 + q() * .3), q() * TAU, 0, 0, sandstone[m]);
              }
            };
            if (deep > 110 && roll < .14) {
              // Most stop short of the keel; one in four stands clear of the water.
              for (let m = 0; m < 1 + Math.floor(q() * 2.4); m++) pillar(x + (q() - .5) * 90, z + (q() - .5) * 90, q() < .26 ? 22 + q() * 30 : -9 - q() * 30, 15 + q() * 12);
            } else if (deep > 110) {
              // An arch: two pillars and the slab the sea left lying across them.
              const a = q() * TAU, span = 76 + q() * 40, top = 36 + q() * 14, ux = Math.cos(a) * span / 2, uz = Math.sin(a) * span / 2;
              pillar(x + ux, z + uz, top, 15 + q() * 4);
              pillar(x - ux, z - uz, top, 15 + q() * 4);
              set('stacks', x, top - 9, z, span * .74, 22 + q() * 6, 15 + q() * 4, -a, 0, 0, sandstone[2]);
            }
          }
          if (mire > .3) {
            if (roll < mire * .16) {
              // Drowned trees, bare and grey, still standing where the water came up round them.
              for (let m = 0; m < 1 + Math.floor(q() * 2); m++) {
                const size = .75 + q() * .9, sx = x + (q() - .5) * 60, sz = z + (q() - .5) * 60;
                solid(sx, sz, 4.5 * size);
                set('snags', sx, 0, sz, size, size * (.8 + q() * .5), size, q() * TAU, (q() - .5) * .22, (q() - .5) * .22, deadwood[m % 3]);
              }
            } else if (roll < mire * .34) {
              // A tussock islet: sedge hummocks crowded on a mud bank, with a stump or two.
              for (let m = 0; m < 2 + Math.floor(q() * 4); m++) {
                const a = q() * TAU, d = m ? 8 + q() * 20 : 0, wide = 10 + q() * 13;
                set('crowns', x + Math.cos(a) * d, -1.6, z + Math.sin(a) * d, wide, 4 + q() * 5, wide * (.7 + q() * .3), q() * TAU, 0, 0, sedge[Math.floor(q() * 4)]);
              }
              if (q() < .6) set('stilts', x + (q() - .5) * 30, -14, z + (q() - .5) * 30, 4 + q() * 3, 19 + q() * 7, 4 + q() * 3, 0, (q() - .5) * .2);
            } else if (roll < mire * .40) {
              for (let m = 0; m < 1 + Math.floor(q() * 3); m++) set('stilts', x + (q() - .5) * 50, -14, z + (q() - .5) * 50, 3.5 + q() * 3, 17 + q() * 8, 3.5 + q() * 3, 0, (q() - .5) * .3);
            }
          }
        }
        if (water === 'ice' && pick < .55) {
          // Floes: flat white slabs, most of each one under the water and showing blue.
          for (let k = 0; k < 1 + Math.floor(r() * 3); k++) {
            const s = 16 + r() * r() * 60, fx = x + (r() - .5) * 90, fz = z + (r() - .5) * 90;
            if (s > 26) solid(fx, fz, s * .30);
            set('floes', fx, -s * .12, fz, s, s * (.18 + r() * .12), s * (.6 + r() * .4), r() * TAU);
          }
        } else if (water === 'mangrove' && pick < .5) {
          // A mangrove: the trunk goes straight down into the water, and its roots twist away from it under the surface,
          // so from the boat they are shapes in the shallows and not legs standing on top of it.
          const tall = 20 + r() * 12;
          solid(x, z, 8);
          const forkY = tall * .92;
          beam('stilts', x, -14, z, x, 3, z, 7.6);
          beam('stilts', x, 2, z, x + (r() - .5) * 3, forkY, z + (r() - .5) * 3, 5.2);
          const roots = 5 + Math.floor(r() * 3);
          for (let k = 0; k < roots; k++) {
            const a = k / roots * TAU + r() * .9, out = 15 + r() * 14, bend = (r() - .5) * 1.5;
            let px = x, py = 3.5, pz = z;
            [[.3, -1.2, 3.8], [.55, -4, 2.9], [.8, -7.5, 2.1], [1, -12.5, 1.3]].forEach(([reach, down, wide]) => {
              const turn = a + bend * reach * reach + (r() - .5) * .45;
              const nx = x + Math.cos(turn) * out * reach, ny = down + (r() - .5) * 1.6, nz = z + Math.sin(turn) * out * reach;
              beam('stilts', px, py, pz, nx, ny, nz, wide);
              px = nx; py = ny; pz = nz;
            });
          }
          for (let k = 0; k < 3; k++) {
            const lx = x + (r() - .5) * 24, ly = tall + 4 + k * 4, lz = z + (r() - .5) * 24;
            beam('stilts', x, forkY - 2, z, (x + lx) / 2, (forkY + ly) / 2 - 1, (z + lz) / 2, 3.2);
            beam('stilts', (x + lx) / 2, (forkY + ly) / 2 - 1, (z + lz) / 2, lx, ly, lz, 2.2);
            set('crowns', lx, ly + 2, lz, 17 + r() * 9, 9 + r() * 4, 17 + r() * 9, r() * TAU, 0, 0, leafy[Math.floor(r() * 4)]);
          }
        } else if (water === 'reef' && pick < .8) {
          if (bedAt(x, z) > 80) continue;
          // A coral garden is planted like a painting: each stretch of reef keeps to one family of colour, and each stand
          // is one big growth, a few middling ones, and a crowd of small ones round its foot.
          const zone = seeded(Math.floor((x + (r() - .5) * 150) / 430) * 3 + 2, Math.floor((z + (r() - .5) * 150) / 430) * 5 - 1)();
          const family = gardens[Math.floor(zone * gardens.length) % gardens.length], other = gardens[(Math.floor(zone * gardens.length) + 3) % gardens.length];
          const plant = (kind, px, pz, s, tint) => {
            const depth = bedAt(px, pz), tall = Math.min(s, depth - 4.5);
            if (tall < 2.5) return;
            const squat = tall / s;
            if (kind === 'heads') set('heads', px, -depth + tall * .3, pz, s * .8, tall * .55, s * .8, r() * TAU, 0, 0, tint);
            else if (kind === 'table') set('table', px, -depth - .5, pz, s * 1.25, tall * .62, s * 1.25, r() * TAU, (r() - .5) * .1, (r() - .5) * .1, tint);
            else if (kind === 'fan') set('fan', px, -depth - .5, pz, s * (.75 + squat * .25), tall, s, r() * TAU, (r() - .5) * .2, 0, tint);
            else set(kind, px, -depth - .5, pz, s * (.7 + squat * .3), tall, s * (.7 + squat * .3), r() * TAU, (r() - .5) * .12, (r() - .5) * .12, tint);
          };
          const hero = r() < .5 ? 'stag' : r() < .6 ? 'table' : 'fan', big = 24 + r() * 20;
          plant(hero, x, z, big, family[1]);
          for (let k = 0; k < 3 + Math.floor(r() * 4); k++) {
            const a = r() * TAU, d = big * (.55 + r() * 1.3), kind = ['stagB', 'table', 'fan', 'fingers', 'heads', 'table'][Math.floor(r() * 6)];
            plant(kind, x + Math.cos(a) * d, z + Math.sin(a) * d, 12 + r() * 11, family[Math.floor(r() * 3)]);
          }
          for (let k = 0; k < 8 + Math.floor(r() * 7); k++) {
            const a = r() * TAU, d = big * (.3 + r() * 1.9), kind = r() < .45 ? 'fingers' : r() < .5 ? 'stagB' : 'heads';
            plant(kind, x + Math.cos(a) * d, z + Math.sin(a) * d, 5 + r() * 6, r() < .14 ? other[1] : family[Math.floor(r() * 3)]);
          }
        }
      }
      try { world.setSolids?.('waters', hard); } catch (error) { /* older rules: nothing is solid */ }
      for (const [name, mesh] of Object.entries(sown)) {
        mesh.count = n[name];
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      }
      // The vents that are near enough to matter, nearest first.
      ventList = [];
      if (coneAt && climesAt) {
        const c0 = Math.floor((bx - 760) / coneCell), c1 = Math.floor((bx + 760) / coneCell);
        const d0 = Math.floor((bz - 760) / coneCell), d1 = Math.floor((bz + 760) / coneCell);
        for (let i = c0; i <= c1; i++) for (let j = d0; j <= d1; j++) {
          const cone = coneAt(i, j);
          if (!cone) continue;
          const heat = climesAt(cone.x, cone.z)[0];
          if (heat > .35) ventList.push({ x: cone.x, z: cone.z, y: -floorAt(cone.x, cone.z), reach: cone.reach, heat, seed: (i * 7.31 + j * 3.17) % 1, next: 0 });
        }
        ventList.sort((a, b) => Math.hypot(a.x - bx, a.z - bz) - Math.hypot(b.x - bx, b.z - bz));
        ventList.length = Math.min(ventList.length, VENTS);
      }
      ventList.forEach((vent, i) => {
        pose.rotation.set(0, vent.seed * TAU, 0);
        pose.position.set(vent.x, vent.y + 7, vent.z);
        pose.scale.setScalar(vent.reach * (.55 + vent.heat * .35));
        pose.updateMatrix();
        halos.setMatrixAt(i * 2, pose.matrix);
        pose.position.y = vent.y + 2.5;
        pose.scale.setScalar(20 + vent.heat * 8);
        pose.updateMatrix();
        halos.setMatrixAt(i * 2 + 1, pose.matrix);
        // Slabs of crust tilted up round the pit.
        for (let m = 0; m < 5; m++) {
          const a = m / 5 * TAU + vent.seed * 6, d = 21 + (m % 2) * 7, px = vent.x + Math.cos(a) * d, pz = vent.z + Math.sin(a) * d;
          set('stacks', px, -floorAt(px, pz) - 2, pz, 9 + (m % 3) * 3, 9 + (m * 5 % 7), 6 + (m % 2) * 3, -a, .35 + (m % 3) * .12, 0, basalt[m % 3]);
        }
      });
      halos.count = ventList.length * 2;
      halos.instanceMatrix.needsUpdate = true;
      sown.stacks.count = n.stacks;
      sown.stacks.instanceMatrix.needsUpdate = true;
      if (sown.stacks.instanceColor) sown.stacks.instanceColor.needsUpdate = true;
    }

    // Gas climbs from each vent in a wavering string of bubbles, breaks the surface in rings, and goes on up as steam.
    function keepVents(time, dt) {
      tick.value = time;
      let b = 0, p = 0;
      for (const vent of ventList) {
        const rise = -vent.y;
        for (let k = 0; k < 6 && b < 96; k++) {
          const u = (time * (.16 + (k % 3) * .03) + k / 6 + vent.seed * 5) % 1, a = k * 2.1 + vent.seed * 9, size = (1.1 + (k % 3) * .7) * (1 + u * 1.3);
          pose.rotation.set(0, 0, 0);
          pose.position.set(vent.x + Math.cos(a) * (5 + k) + Math.sin(time * 2.3 + k) * 2.2 * u, vent.y + 3 + u * (rise - 4), vent.z + Math.sin(a) * (5 + k) + Math.cos(time * 1.9 + k * 2) * 2.2 * u);
          pose.scale.set(size, size * .8, size);
          pose.updateMatrix();
          fizz.setMatrixAt(b++, pose.matrix);
        }
        for (let k = 0; k < 3 && p < 40; k++) {
          const u = (time * .085 + k / 3 + vent.seed * 3) % 1, a = k * 2.4 + vent.seed * 6, body = Math.sin(Math.PI * Math.min(1, u * 1.15)) ** .7;
          pose.rotation.set(0, a + u * 2, 0);
          pose.position.set(vent.x + Math.cos(a) * 7 + u * 26, 1 + u * 74, vent.z + Math.sin(a) * 7 + u * 11);
          pose.scale.set((7 + u * 20) * body, (6 + u * 15) * body, (7 + u * 18) * body);
          pose.updateMatrix();
          steam.setMatrixAt(p++, pose.matrix);
        }
        vent.next -= dt;
        if (vent.next <= 0) {
          vent.next = .9 + ((time * 7.7 + vent.seed * 13) % 1) * 1.4;
          const a = time * 3.3 + vent.seed * 20;
          ripple(vent.x + Math.cos(a) * 9, vent.z + Math.sin(a) * 9, 15, 1.3, .5);
        }
      }
      fizz.count = b; steam.count = p;
      if (b) fizz.instanceMatrix.needsUpdate = true;
      if (p) steam.instanceMatrix.needsUpdate = true;
    }

    // Embers ride the heat up off Cinderwater and go out; over Reedmere small lights blink low among the reeds.
    function keepMotes(time, ax, az) {
      if (!climesAt) return;
      const here = climesAt(ax, az);
      // Nothing to draw unless one of the two waters is within sight.
      if (here[0] < .02 && here[1] < .02 && !motesOn) { if (Math.floor(time * 2) % 4) return; }
      const at = moteGeometry.attributes.position, tone = moteGeometry.attributes.color, size = moteGeometry.attributes.aSize;
      const W = 1000, D = 820;
      let any = false;
      for (let i = 0; i < MOTES; i++) {
        const hx = (i * 617.31) % W, hz = (i * 389.77) % D;
        let x = hx + Math.round((ax - hx) / W) * W, z = hz + Math.round((az - 90 - hz) / D) * D;
        const k = climesAt(x, z), cinder = k[0], mire = k[1];
        if (cinder < .05 && mire < .05) { size.setX(i, 0); continue; }
        any = true;
        if (cinder >= mire) {
          const u = (time * (.10 + (i % 5) * .02) + i * .137) % 1;
          x += Math.sin(time * .7 + i) * 9 + u * 30; z += Math.cos(time * .5 + i * 2) * 9;
          at.setXYZ(i, x, 3 + u * 95, z);
          const glow = Math.sin(Math.PI * u) * (.7 + .3 * Math.sin(time * 9 + i * 5)) * cinder;
          tone.setXYZ(i, 1 * glow, .42 * glow, .08 * glow);
          size.setX(i, (i % 3 ? 2.2 : 3.4) * Math.min(1, cinder * 2));
        } else {
          at.setXYZ(i, x + Math.sin(time * .31 + i * 1.7) * 24, 7 + (i % 7) * 2.6 + Math.sin(time * .9 + i) * 3, z + Math.cos(time * .27 + i * 2.3) * 24);
          const blink = Math.max(0, Math.sin(time * (1.1 + (i % 4) * .23) + i * 2.9)) ** 3 * mire;
          tone.setXYZ(i, .80 * blink, 1 * blink, .36 * blink);
          size.setX(i, 2.8 * Math.min(1, mire * 2));
        }
      }
      motesOn = motes.visible = any;
      if (any) at.needsUpdate = tone.needsUpdate = size.needsUpdate = true;
    }

    // ---- small life: frogs on the pads, dragonflies over them, a duck and her brood, a fish that jumps ------------------
    // None of it is in the rules; it is there to be noticed. Everything is instanced: five draw calls in all.
    const paintGeo = (parts) => {
      const pos = [], col = [], c = new T.Color();
      for (const [made, hex] of parts) {
        const g = made.index ? made.toNonIndexed() : made, p = g.attributes.position;
        c.set(hex);
        for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); col.push(c.r, c.g, c.b); }
      }
      const out = new T.BufferGeometry();
      out.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
      out.setAttribute('color', new T.Float32BufferAttribute(col, 3));
      out.computeVertexNormals();
      return out;
    };
    const lifeSkin = () => new T.MeshLambertMaterial({ vertexColors: true, flatShading: true });
    const herd = (geometry, count, shadow = true) => {
      const mesh = new T.InstancedMesh(geometry, lifeSkin(), count);
      mesh.frustumCulled = false; mesh.castShadow = shadow; mesh.count = count;
      mesh.setColorAt(0, new T.Color(1, 1, 1));
      for (let i = 0; i < count; i++) mesh.setColorAt(i, new T.Color(1, 1, 1));
      scene.add(mesh);
      return mesh;
    };
    const ball = (r, sx, sy, sz, x, y, z, w = 6, h = 5) => new T.SphereGeometry(r, w, h).scale(sx, sy, sz).translate(x, y, z);
    const FROGS = 12, FLIES = 8, DUCKS = 8, LEAPERS = 2;
    const frogMesh = herd(paintGeo([
      [ball(1, 1.25, .7, 1, 0, .55, 0), '#5fae3c'], [ball(.62, 1, .85, 1, .95, .8, 0), '#6fc244'], [ball(.9, 1.1, .35, .95, .1, .3, 0), '#d9e8a0'],
      [ball(.2, 1, 1, 1, 1.12, 1.28, .34), '#ffd24a'], [ball(.2, 1, 1, 1, 1.12, 1.28, -.34), '#ffd24a'],
      [new T.BoxGeometry(1.1, .35, .45).rotateY(.5).translate(-.55, .3, .95), '#4a9434'], [new T.BoxGeometry(1.1, .35, .45).rotateY(-.5).translate(-.55, .3, -.95), '#4a9434'],
    ]), FROGS);
    const flyBody = herd(paintGeo([
      [new T.CylinderGeometry(.13, .07, 2.7, 5).rotateZ(Math.PI / 2).translate(-.6, 0, 0), '#ffffff'], [ball(.26, 1, 1, 1, .8, .04, 0), '#ffffff'], [ball(.2, 1.4, 1, 1, .45, .02, 0), '#ffffff'],
    ]), FLIES, false);
    const flyWings = herd(paintGeo([
      [new T.PlaneGeometry(.55, 1.9).rotateX(-Math.PI / 2).translate(.35, .12, 1.0), '#eef8ff'], [new T.PlaneGeometry(.55, 1.9).rotateX(-Math.PI / 2).translate(.35, .12, -1.0), '#eef8ff'],
      [new T.PlaneGeometry(.5, 1.6).rotateX(-Math.PI / 2).translate(-.15, .1, .85), '#d8ecf6'], [new T.PlaneGeometry(.5, 1.6).rotateX(-Math.PI / 2).translate(-.15, .1, -.85), '#d8ecf6'],
    ]), FLIES, false);
    flyWings.material.side = T.DoubleSide;
    const duckMesh = herd(paintGeo([
      [ball(1, 1.55, .78, .95, 0, .5, 0, 7, 5), '#8a6a48'], [new T.ConeGeometry(.5, 1.1, 5).rotateZ(Math.PI / 2 + .5).translate(-1.6, .85, 0), '#6f5236'],
      [new T.CylinderGeometry(.26, .32, 1.0, 5).translate(1.05, 1.15, 0), '#f1ead8'], [ball(.46, 1.1, 1, 1, 1.2, 1.75, 0), '#2f6a4a'],
      [new T.BoxGeometry(.6, .16, .36).translate(1.8, 1.68, 0), '#f0b52c'], [ball(.5, 1.3, .4, .5, -.1, .95, .62), '#b89a70'], [ball(.5, 1.3, .4, .5, -.1, .95, -.62), '#b89a70'],
    ]), DUCKS);
    const leapMesh = herd(paintGeo([
      [ball(1, 1.7, .55, .28, 0, 0, 0, 7, 5), '#cfe0e6'], [new T.ConeGeometry(.6, 1.1, 3).rotateZ(Math.PI / 2).scale(1, 1, .2).translate(-2.0, 0, 0), '#9fb8c4'], [ball(.5, 1.6, .5, .3, .2, .2, 0), '#f4fbff'],
    ]), LEAPERS, false);
    // A raft of gulls resting on the water: they lift off when the boat comes, wheel overhead and settle somewhere quieter.
    const GULLS = 9;
    const gullBody = herd(paintGeo([
      [ball(1, 1.5, .62, .62, 0, .35, 0, 7, 5), '#f6f4ee'], [ball(.42, 1, 1, 1, 1.35, .85, 0), '#f6f4ee'], [new T.ConeGeometry(.16, .7, 4).rotateZ(-Math.PI / 2).translate(2.0, .8, 0), '#f0b52c'],
      [ball(.8, 1.4, .3, .7, -.3, .72, 0), '#b9c2c8'], [new T.ConeGeometry(.42, 1.2, 4).rotateZ(Math.PI / 2).scale(1, .4, 1).translate(-1.9, .45, 0), '#2a2e33'],
    ]), GULLS);
    const wingGeo = (() => {
      const pos = [], col = [], grey = new T.Color('#b9c2c8'), dark = new T.Color('#2a2e33'), put = (x, y, z, c) => { pos.push(x, y, z); col.push(c.r, c.g, c.b); };
      for (const side of [-1, 1]) {
        // root, elbow and tip: raised toward the tip, so flipping the height makes one beat.
        put(.7, 0, side * .3, grey); put(-.7, 0, side * .3, grey); put(.35, .55, side * 2.2, grey);
        put(-.7, 0, side * .3, grey); put(-.55, .55, side * 2.2, grey); put(.35, .55, side * 2.2, grey);
        put(.35, .55, side * 2.2, grey); put(-.55, .55, side * 2.2, grey); put(-.35, 1.0, side * 4.0, dark);
      }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); return g;
    })();
    const gullWings = herd(wingGeo, GULLS, false); gullWings.material.side = T.DoubleSide;
    const raft = { on: false, wait: 9, x: 0, z: 0, mode: 'sit', t: 0, nx: 0, nz: 0, birds: Array.from({ length: GULLS }, (_, i) => ({ a: i * 2.4, r: 6 + (i * 7 % 5) * 5, yaw: i * 1.3 })) };
    function keepGulls(state, time, dt) {
      const b = state.boat;
      if (!raft.on) {
        for (let i = 0; i < GULLS; i++) { setLife(gullBody, i, 0, -60, 0, 0, 0, .001); setLife(gullWings, i, 0, -60, 0, 0, 0, .001); }
        if (time > raft.wait && (state.dread || 0) < .25 && !state.sinking) {
          raft.wait = time + 3;
          const a = rnd(time, 21) * 6.283, r = 290 + rnd(23, time) * 130, x = b.x + Math.cos(a) * r, z = b.y + Math.sin(a) * r;
          if (bedAt(x, z) < -8 && !landAt(state, x, z, 50)) Object.assign(raft, { on: true, x, z, mode: 'sit', t: 0, count: 4 + Math.floor(rnd(time, 4) * 6) });
        }
      } else {
        const d = Math.hypot(raft.x - b.x, raft.z - b.y);
        if (raft.mode === 'sit' && d < 120) {
          // Off they go: the new resting place is on the far side of them from the boat.
          const away = Math.atan2(raft.z - b.y, raft.x - b.x) + (rnd(time, 8) - .5);
          let nx = raft.x + Math.cos(away) * 260, nz = raft.z + Math.sin(away) * 260;
          if (bedAt(nx, nz) > -8 || landAt(state, nx, nz, 50)) { nx = raft.x + Math.cos(away + 1.2) * 220; nz = raft.z + Math.sin(away + 1.2) * 220; }
          Object.assign(raft, { mode: 'fly', t: 0, ox: raft.x, oz: raft.z, nx, nz });
          ripple(raft.x, raft.z, 30, 1.2, .8);
        }
        const flying = raft.mode === 'fly', T_FLY = 9;
        if (flying) {
          raft.t += dt;
          const p = Math.min(1, raft.t / T_FLY), e = p * p * (3 - 2 * p);
          raft.x = raft.ox + (raft.nx - raft.ox) * e; raft.z = raft.oz + (raft.nz - raft.oz) * e;
          if (p >= 1) { raft.mode = 'sit'; ripple(raft.x, raft.z, 24, 1.2, .6); }
        }
        for (let i = 0; i < GULLS; i++) {
          const g = raft.birds[i];
          if (i >= raft.count) { setLife(gullBody, i, 0, -60, 0, 0, 0, .001); setLife(gullWings, i, 0, -60, 0, 0, 0, .001); continue; }
          if (!flying) {
            const x = raft.x + Math.cos(g.a) * g.r, z = raft.z + Math.sin(g.a) * g.r, bob = Math.sin(time * 1.6 + i * 1.9) * .18;
            setLife(gullBody, i, x, .15 + bob, z, g.yaw + Math.sin(time * .3 + i) * .3, 0, 2.5);
            setLife(gullWings, i, x, 1.1 + bob, z, g.yaw, 0, 2.5, .01, .35);
          } else {
            // Each leaves a beat after the one before, climbs in a widening turn, glides, then drops back to the water.
            const own = Math.max(0, raft.t - i * .16), p = Math.min(1, own / (T_FLY - 1.2)), up = Math.sin(Math.min(1, p * 1.15) * Math.PI) ** .7;
            const turn = g.a + own * (1.25 - i * .03), wide = g.r + 30 * up + i * 3;
            const x = raft.x + Math.cos(turn) * wide, z = raft.z + Math.sin(turn) * wide, y = .3 + up * (30 + i * 2.5);
            const yaw = turn + Math.PI / 2, climb = p < .25 ? .5 : p > .82 ? -.35 : 0, glide = p > .3 && p < .8 ? .35 : 1;
            setLife(gullBody, i, x, y, z, yaw, climb, 2.5);
            setLife(gullWings, i, x, y + 1.6, z, yaw, climb, 2.5, 2.5 * (own <= 0 ? .01 : (.25 + .75 * glide) * Math.sin(time * (13 - 5 * (1 - glide)) + i * 1.7) + (1 - glide) * .5), 2.5);
            g.yaw = yaw;
          }
        }
        if (d > 760 || (state.dread || 0) > .5) { raft.on = false; raft.wait = time + 10 + rnd(time, 6) * 20; }
      }
      gullBody.instanceMatrix.needsUpdate = true; gullWings.instanceMatrix.needsUpdate = true;
    }
    const lifeDummy = new T.Object3D(), FLY_HUES = ['#e8443a', '#3aa6e8', '#2fd0a8', '#f2b93a', '#c86ae8'];
    lifeDummy.rotation.order = 'YZX';
    const setLife = (mesh, i, x, y, z, yaw, pitch, sx, sy = sx, sz = sx) => {
      lifeDummy.position.set(x, y, z); lifeDummy.rotation.set(0, -yaw, pitch); lifeDummy.scale.set(sx, sy, sz); lifeDummy.updateMatrix();
      mesh.setMatrixAt(i, lifeDummy.matrix);
    };
    const frogs = Array.from({ length: FROGS }, (_, i) => ({ mode: 'gone', wait: i * .4, t: 0 }));
    const flies = Array.from({ length: FLIES }, (_, i) => ({ home: null, wait: i * .3, x: 0, y: 4, z: 0, tx: 0, ty: 4, tz: 0, next: 0, yaw: 0 }));
    for (let i = 0; i < FLIES; i++) { const c = new T.Color(FLY_HUES[i % FLY_HUES.length]); flyBody.setColorAt(i, c); }
    const brood = { on: false, x: 0, z: 0, yaw: 0, wait: 6, trail: [], flee: 0, wake: 0 };
    for (let i = 0; i < DUCKS; i++) duckMesh.setColorAt(i, i === 0 ? new T.Color(1, 1, 1) : new T.Color(2.1, 1.8, .7));
    duckMesh.instanceColor.needsUpdate = true; flyBody.instanceColor.needsUpdate = true;
    const leapers = Array.from({ length: LEAPERS }, (_, i) => ({ on: false, wait: 5 + i * 4, t: 0 }));
    const rnd = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
    const landAt = (state, x, z, pad) => (state.islands || []).some(isle => Math.hypot(isle.x - x, isle.y - z) < (isle.radius || isle.size || 60) + pad);
    function keepLife(state, time, dt) {
      const b = state.boat, calm = (state.dread || 0) < .25 && !state.sinking;
      // Frogs: one to a pad, on about half the pads. A hull coming close sends it off in an arc; a ring marks where it went in.
      for (let i = 0; i < FROGS; i++) {
        const f = frogs[i];
        if (f.mode === 'gone') {
          setLife(frogMesh, i, 0, -50, 0, 0, 0, .001);
          if (time > f.wait && padSpots.length && calm) {
            const pad = padSpots[Math.floor(rnd(time * 3.7, i * 9.1) * padSpots.length) % padSpots.length], d = Math.hypot(pad[0] - b.x, pad[1] - b.y);
            if (d > 80 && d < 430 && pad[2] > 6.5 && rnd(pad[0], pad[1]) < .55 && !frogs.some(o => o !== f && o.mode !== 'gone' && o.px === pad[0] && o.pz === pad[1])) {
              Object.assign(f, { mode: 'sit', px: pad[0], pz: pad[1], yaw: rnd(pad[1], pad[0]) * 6.283, nerve: 46 + rnd(i, pad[0]) * 26 });
            } else f.wait = time + .3;
          }
          continue;
        }
        const d = Math.hypot(f.px - b.x, f.pz - b.y);
        if (f.mode === 'sit') {
          const puff = 1 + Math.max(0, Math.sin(time * 3.1 + i * 2)) * .06;
          setLife(frogMesh, i, f.px, .95, f.pz, f.yaw, 0, 2.3, 2.3 * puff, 2.3);
          if (d < f.nerve) {
            const away = Math.atan2(f.pz - b.y, f.px - b.x) + (rnd(i, time) - .5) * 1.2;
            Object.assign(f, { mode: 'leap', t: 0, yaw: away, tx: f.px + Math.cos(away) * 17, tz: f.pz + Math.sin(away) * 17 });
          } else if (d > 540) { f.mode = 'gone'; f.wait = time + 1; }
        } else {
          f.t += dt / .52;
          const p = Math.min(1, f.t), x = f.px + (f.tx - f.px) * p, z = f.pz + (f.tz - f.pz) * p;
          setLife(frogMesh, i, x, .95 + Math.sin(p * Math.PI) * 7.5, z, f.yaw, .7 - p * 1.6, 2.3 * (1 + Math.sin(p * Math.PI) * .35), 2.3 * (1 - Math.sin(p * Math.PI) * .2), 2.3);
          if (p >= 1) { ripple(f.tx, f.tz, 10, 1.1, .85); f.mode = 'gone'; f.wait = time + 9 + rnd(i, time) * 12; }
        }
      }
      frogMesh.instanceMatrix.needsUpdate = true;
      // Dragonflies: hover, dart, hover, each keeping to one pad.
      for (let i = 0; i < FLIES; i++) {
        const f = flies[i];
        if (!f.home) {
          setLife(flyBody, i, 0, -50, 0, 0, 0, .001); setLife(flyWings, i, 0, -50, 0, 0, 0, .001);
          if (time > f.wait && padSpots.length && calm && !(state.weather && state.weather.storm > .3)) {
            const pad = padSpots[Math.floor(rnd(time * 1.9, i * 5.3) * padSpots.length) % padSpots.length], d = Math.hypot(pad[0] - b.x, pad[1] - b.y);
            if (d < 400) { f.home = pad; f.x = f.tx = pad[0]; f.z = f.tz = pad[1]; f.y = f.ty = 5; f.next = 0; } else f.wait = time + .4;
          }
          continue;
        }
        if (time > f.next) {
          f.next = time + .5 + rnd(i, time) * 1.7;
          const a = rnd(time, i * 3) * 6.283, r = 3 + rnd(i * 7, time) * 16;
          f.tx = f.home[0] + Math.cos(a) * r; f.tz = f.home[1] + Math.sin(a) * r; f.ty = 3 + rnd(time * 2, i) * 4.5;
          f.yaw = Math.atan2(f.tz - f.z, f.tx - f.x);
        }
        const k = 1 - Math.exp(-dt * 9);
        f.x += (f.tx - f.x) * k; f.y += (f.ty - f.y) * k; f.z += (f.tz - f.z) * k;
        setLife(flyBody, i, f.x, f.y + Math.sin(time * 9 + i) * .15, f.z, f.yaw, 0, 1.5);
        setLife(flyWings, i, f.x, f.y + Math.sin(time * 9 + i) * .15, f.z, f.yaw, 0, 1.5, 1.5, 1.5 * (.72 + .28 * Math.sin(time * 70 + i * 2)));
        if (Math.hypot(f.home[0] - b.x, f.home[1] - b.y) > 520 || !calm) { f.home = null; f.wait = time + 1; }
      }
      flyBody.instanceMatrix.needsUpdate = true; flyWings.instanceMatrix.needsUpdate = true;
      // A duck and her brood, somewhere ahead in quiet shallows; they paddle off in a line when the boat comes.
      if (!brood.on) {
        for (let i = 0; i < DUCKS; i++) setLife(duckMesh, i, 0, -50, 0, 0, 0, .001);
        if (time > brood.wait && calm) {
          brood.wait = time + 3;
          const a = rnd(time, 5) * 6.283, r = 300 + rnd(7, time) * 120, x = b.x + Math.cos(a) * r, z = b.y + Math.sin(a) * r, floor = bedAt(x, z);
          if (floor < -5 && floor > -75 && !landAt(state, x, z, 40)) {
            Object.assign(brood, { on: true, x, z, yaw: rnd(time, 9) * 6.283, flee: 0, trail: [], count: 3 + Math.floor(rnd(time, 2) * 4) });
          }
        }
      } else {
        const d = Math.hypot(brood.x - b.x, brood.z - b.y);
        if (d < 125) brood.flee = 2.5;
        brood.flee = Math.max(0, brood.flee - dt);
        const want = brood.flee > 0 ? Math.atan2(brood.z - b.y, brood.x - b.x) : brood.yaw + Math.sin(time * .23) * .004;
        let turn = want - brood.yaw; turn = Math.atan2(Math.sin(turn), Math.cos(turn));
        brood.yaw += turn * Math.min(1, dt * 2.2);
        const pace = brood.flee > 0 ? 40 : 9, nx = brood.x + Math.cos(brood.yaw) * pace * dt, nz = brood.z + Math.sin(brood.yaw) * pace * dt;
        if (landAt(state, nx, nz, 24) || bedAt(nx, nz) > -3) brood.yaw += 1.4 * dt * 3; else { brood.x = nx; brood.z = nz; }
        brood.trail.unshift([brood.x, brood.z, brood.yaw]);
        if (brood.trail.length > 240) brood.trail.length = 240;
        const bob = Math.sin(time * 2.4) * .12;
        setLife(duckMesh, 0, brood.x, .25 + bob, brood.z, brood.yaw, 0, 3.1);
        for (let i = 1; i < DUCKS; i++) {
          if (i > brood.count) { setLife(duckMesh, i, 0, -50, 0, 0, 0, .001); continue; }
          // Each duckling swims where its mother was a moment ago, a little late and a little to one side.
          let gap = i * 5.2, at = brood.trail[brood.trail.length - 1];
          for (let k = 1; k < brood.trail.length; k++) { gap -= Math.hypot(brood.trail[k][0] - brood.trail[k - 1][0], brood.trail[k][1] - brood.trail[k - 1][1]); if (gap <= 0) { at = brood.trail[k]; break; } }
          const side = Math.sin(time * 1.7 + i * 2.1) * .9;
          setLife(duckMesh, i, at[0] - Math.sin(at[2]) * side, .15 + Math.sin(time * 3 + i) * .1, at[1] + Math.cos(at[2]) * side, at[2] + Math.sin(time * 2 + i) * .15, 0, 1.45);
        }
        if (time > brood.wake) { brood.wake = time + (brood.flee > 0 ? .22 : .7); ripple(brood.x - Math.cos(brood.yaw) * 3, brood.z - Math.sin(brood.yaw) * 3, brood.flee > 0 ? 9 : 6, 1.1, .45); }
        if (d > 640 || !calm) { brood.on = false; brood.wait = time + 8 + rnd(time, 3) * 14; }
      }
      duckMesh.instanceMatrix.needsUpdate = true;
      // Now and then a fish clears the water.
      for (let i = 0; i < LEAPERS; i++) {
        const f = leapers[i];
        if (!f.on) {
          setLife(leapMesh, i, 0, -50, 0, 0, 0, .001);
          if (time > f.wait) {
            f.wait = time + 2;
            const a = rnd(time, i + 11) * 6.283, r = 110 + rnd(i + 3, time) * 210, x = b.x + Math.cos(a) * r, z = b.y + Math.sin(a) * r;
            if (bedAt(x, z) < -16 && !landAt(state, x, z, 30)) {
              Object.assign(f, { on: true, t: 0, x, z, yaw: rnd(time, i) * 6.283, size: 2.2 + rnd(i, time * 2) * 2.4 });
              ripple(x, z, 8 + f.size * 2, 1.2, .8);
            }
          }
          continue;
        }
        f.t += dt / .8;
        const p = Math.min(1, f.t), reach = 9 + f.size * 4, x = f.x + Math.cos(f.yaw) * reach * p, z = f.z + Math.sin(f.yaw) * reach * p, y = Math.sin(p * Math.PI) * (5 + f.size * 2.2) - 1;
        setLife(leapMesh, i, x, y, z, f.yaw, Math.cos(p * Math.PI) * 1.1, f.size);
        if (p >= 1) { ripple(x, z, 10 + f.size * 2.5, 1.3, .9); f.on = false; f.wait = time + 7 + rnd(time, i) * 16; }
      }
      leapMesh.instanceMatrix.needsUpdate = true;
    }

    // ---- the trial road: three lock gates across the water, a chief behind each, and a line of buoys to the sealed lair ----
    const trials = new Map();
    const trialKit = { post: new T.CylinderGeometry(1.6, 2.4, 1, 6).translate(0, .5, 0), beam: new T.BoxGeometry(1, 2.2, 2.6), lamp: new T.OctahedronGeometry(3.2, 0), rag: new T.PlaneGeometry(3.6, 9, 1, 3).translate(0, -4.5, 0),
      buoy: new T.CylinderGeometry(2.2, 3, 5, 6).translate(0, 1.2, 0), cap: new T.ConeGeometry(1.5, 3, 5).translate(0, 5.2, 0), ring: new T.TorusGeometry(1, .006, 4, 64).rotateX(Math.PI / 2),
      wood: new T.MeshLambertMaterial({ color: '#5a3d2a' }), red: new T.MeshLambertMaterial({ color: '#c8372a', emissive: '#4a0f08' }), bone: new T.MeshLambertMaterial({ color: '#e9dfc4' }) };
    function buildTrial(mark) {
      const group = new T.Group(), gates = [];
      const points = mark.stages.map(s => [s.x, s.y]).concat(mark.lair ? [[mark.lair.x, mark.lair.y]] : []);
      mark.stages.forEach((stage, n) => {
        const gate = new T.Group(), next = points[n + 1] || points[n], back = points[n - 1] || [stage.x * 2 - next[0], stage.y * 2 - next[1]];
        const along = Math.atan2(next[1] - back[1], next[0] - back[0]), span = 74 + n * 10, tall = 46 + n * 8;
        // The gate stands across the road on the near side of the stage's water.
        const reach = (stage.radius || 220) * .8;
        gate.position.set(stage.x - Math.cos(along) * reach, 0, stage.y - Math.sin(along) * reach);
        gate.rotation.y = -along;
        gate.scale.setScalar(1.7);
        const lampSkin = new T.MeshBasicMaterial({ color: '#ff5a3a' }), cloth = new T.MeshLambertMaterial({ color: '#d8402e', emissive: '#4a120a', side: T.DoubleSide });
        for (const side of [-1, 1]) {
          const post = new T.Mesh(trialKit.post, trialKit.wood); post.scale.set(1.2, tall, 1.2); post.position.set(0, -8, side * span / 2); post.rotation.x = side * -.06; post.castShadow = true;
          const band = new T.Mesh(trialKit.post, trialKit.red); band.scale.set(1.5, 5, 1.5); band.position.set(0, tall * .62, side * span / 2);
          const lamp = new T.Mesh(trialKit.lamp, lampSkin); lamp.position.set(0, tall - 3, side * (span / 2 + 1)); lamp.scale.y = 1.4;
          gate.add(post, band, lamp);
        }
        const beam = new T.Mesh(trialKit.beam, trialKit.red); beam.scale.set(3.4, 1.3, (span + 22) / 2.6); beam.position.y = tall - 12; beam.castShadow = true;
        const lintel = new T.Mesh(trialKit.beam, trialKit.wood); lintel.scale.set(2.6, 1, (span + 6) / 2.6); lintel.position.y = tall - 20;
        gate.add(beam, lintel);
        // One knotted cord per lock, hung with as many rags as its number; they are cut down when the chief falls.
        const rags = [];
        for (let k = 0; k <= n + 2; k++) { const rag = new T.Mesh(trialKit.rag, cloth); rag.position.set(.2, tall - 21, ((k + .5) / (n + 3) - .5) * span * .8); rag.rotation.y = Math.PI / 2; gate.add(rag); rags.push(rag); }
        const ring = new T.Mesh(trialKit.ring, new T.MeshBasicMaterial({ color: '#ff6a4a', transparent: true, opacity: .5, depthWrite: false }));
        ring.position.set(stage.x, .9, stage.y); ring.scale.setScalar(stage.radius || 220); ring.renderOrder = 3;
        group.add(gate, ring); gates.push({ gate, rags, lampSkin, ring, cleared: null });
      });
      // The road: buoys a boat's length apart, red-capped, from the first gate to the lair.
      for (let n = 0; n + 1 < points.length; n++) {
        const [x0, z0] = points[n], [x1, z1] = points[n + 1], gap = Math.hypot(x1 - x0, z1 - z0), count = Math.max(2, Math.floor(gap / 120));
        for (let k = 1; k < count; k++) {
          const t = k / count, side = k % 2 ? 34 : -34, nx = -(z1 - z0) / gap, nz = (x1 - x0) / gap;
          const buoy = new T.Mesh(trialKit.buoy, trialKit.bone), cap = new T.Mesh(trialKit.cap, trialKit.red);
          buoy.position.set(x0 + (x1 - x0) * t + nx * side, 0, z0 + (z1 - z0) * t + nz * side); cap.position.copy(buoy.position);
          group.add(buoy, cap); (group.userData.bob ||= []).push(buoy, cap);
        }
      }
      group.userData.gates = gates;
      scene.add(group);
      return group;
    }
    function keepTrials(state, time, ax, az) {
      const live = new Set();
      for (const mark of state.landmarks || []) {
        if (mark.kind !== 'gauntlet' || !mark.stages) continue;
        const near = Math.min(Math.hypot(mark.x - ax, mark.y - az), ...mark.stages.map(s => Math.hypot(s.x - ax, s.y - az)));
        if (near > 1700) continue;
        live.add(mark.id);
        let group = trials.get(mark.id);
        if (!group) { group = buildTrial(mark); trials.set(mark.id, group); }
        group.userData.gates.forEach((g, n) => {
          const done = Boolean(mark.stages[n].cleared), open = n === 0 || Boolean(mark.stages[n - 1].cleared);
          if (g.cleared !== done) { g.cleared = done; g.rags.forEach(r => { r.visible = !done; }); }
          g.lampSkin.color.set(done ? '#ffd76a' : open ? '#ff5a3a' : '#7a2a22');
          g.ring.visible = !done && open;
          g.ring.material.opacity = .22 + .12 * Math.sin(time * 2.1 + n);
          g.rags.forEach((r, k) => { r.rotation.x = Math.sin(time * 2.3 + k * 1.3 + n) * .22; });
        });
        (group.userData.bob || []).forEach((m, k) => { m.position.y = Math.sin(time * 1.5 + (k >> 1) * .9) * .9; m.rotation.z = Math.sin(time * 1.1 + (k >> 1)) * .08; });
      }
      for (const [id, group] of trials) if (!live.has(id)) {
        scene.remove(group);
        group.userData.gates.forEach(g => { g.lampSkin.dispose(); g.ring.material.dispose(); g.rags[0]?.material.dispose(); });
        trials.delete(id);
      }
    }

    function update(state, speciesInfo, time, dt, ax, az, world) {
      clock = time;
      keepTrials(state, time, ax, az);
      keepLife(state, time, dt);
      keepGulls(state, time, dt);
      keepWaters(world, state.boat.x, state.boat.y);
      keepVents(time, dt);
      keepMotes(time, ax, az);
      keepIslands(state, time, dt);
      keepLandmarks(state, ax, az);
      keepBirds(time, dt, ax, az, state, world);
      keepShots(state, time, dt);
      keepNet(state, time, dt);
      keepDigs(state, time, dt, ax, az);
      keepSleepers(state, speciesInfo, time, dt, ax, az);
    }

    return { update, event, dressIsland };
  }

  globalThis.HushScenery = { create };
})();
