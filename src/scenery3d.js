// PROTOTYPE - NOT FOR PRODUCTION
// Things the 3D renderer shows that are not water, boat or fish: ruins on the sea floor, birds overhead,
// shot and shell, the arms of whatever is under the boat, and the planks left when something sinks.
(() => {
  'use strict';
  const T = globalThis.THREE;
  const TAU = Math.PI * 2;
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

  function create({ scene, aquatic, boulderGeometry, tuftGeometry, bedAt, ripple }) {
    const lambert = color => new T.MeshLambertMaterial({ color });
    const stone = aquatic(lambert('#f0ead8'), { rock: true });
    const slate = aquatic(lambert('#c3cfd9'), { rock: true });
    const roof = aquatic(lambert('#7fa39a'));
    const bone = aquatic(lambert('#eceacf'));
    const hollow = aquatic(lambert('#1a2326'));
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
      ring(r) {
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
          if (!a || !b || r() < .55) continue;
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
          if (r() < .45) { put(round ? unit.column : unit.box, slate, x, top, z, w * .64, h * .32, w * .64, 0, turn); top += h * .32; put(round ? unit.spire : unit.pyramid, roof, x, top, z, w * .8, w * .9, w * .8, 0, turn); }
          else if (r() < .7) put(round ? unit.spire : unit.pyramid, roof, x, top, z, w * 1.15, w * (.8 + r() * .9), w * 1.15, 0, turn);
          else { put(unit.box, slate, x, top, z, w * 1.14, 3, w * 1.14, 0, turn); if (r() < .6) sprout(r, x, top + 2, z, w * .45); }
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

    const spread = { ring: 1.9, arch: 1.9, colossus: 2.3, city: 1.9, bones: 1.25, wreck: 1.7 };
    const standing = new Map();
    function keepLandmarks(state, ax, az) {
      const live = new Set();
      for (const mark of state.landmarks || []) {
        if (Math.hypot(mark.x - ax, mark.y - az) > 1250 || !builders[mark.kind]) continue;
        live.add(mark.id);
        if (standing.has(mark.id)) continue;
        const built = builders[mark.kind](seeded(mark.x, mark.y));
        const floor = bedAt(mark.x, mark.y);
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

    // ---- birds: a skein of white cranes crossing over the water ----------------------------------------------------
    const white = new T.MeshLambertMaterial({ color: '#ffffff', emissive: '#6f7772', side: T.DoubleSide });
    const ink = new T.MeshLambertMaterial({ color: '#15191c', side: T.DoubleSide });
    const wingShape = new T.BufferGeometry();
    wingShape.setAttribute('position', new T.Float32BufferAttribute([2.6, 0, 0, -3.2, 0, 0, -1.6, 0, 11, 2.6, 0, 0, -1.6, 0, 11, 1.4, 0, 12], 3));
    wingShape.computeVertexNormals();
    const tipShape = new T.BufferGeometry();
    tipShape.setAttribute('position', new T.Float32BufferAttribute([-1.6, .05, 11, 1.4, .05, 12, -1.2, .05, 17.5, -1.6, .05, 11, -4.2, .05, 13.5, -1.2, .05, 17.5], 3));
    tipShape.computeVertexNormals();
    const flock = new T.Group();
    const cranes = [];
    for (let k = 0; k < 9; k++) {
      const bird = new T.Group();
      const body = new T.Mesh(unit.ball, white);
      body.scale.set(13, 2.3, 2.7);
      const neck = new T.Mesh(unit.ball, white);
      neck.scale.set(9, 1.1, 1.1);
      neck.position.set(9, .4, 0);
      const legs = new T.Mesh(unit.ball, ink);
      legs.scale.set(9, .6, .9);
      legs.position.set(-9, -.3, 0);
      const wings = [1, -1].map(side => {
        const wing = new T.Group();
        const feather = new T.Mesh(wingShape, white), tip = new T.Mesh(tipShape, ink);
        feather.castShadow = tip.castShadow = true;
        wing.add(feather, tip);
        wing.scale.z = side;
        bird.add(wing);
        return wing;
      });
      body.castShadow = true;
      bird.add(body, neck, legs);
      const row = Math.ceil(k / 2), side = k % 2 ? 1 : -1;
      bird.position.set(-row * 26 + (k * 7.3 % 5), (k * 3.7) % 6, side * row * 21);
      bird.userData = { wings, beat: k * 1.7 };
      cranes.push(bird);
      flock.add(bird);
    }
    flock.visible = false;
    scene.add(flock);
    let flight = null, nextFlight = 9;
    function keepBirds(time, dt, ax, az) {
      if (!flight && time > nextFlight) {
        const heading = (Math.sin(time * 12.9898) * 43758.5453 % 1 + 1) % 1 * TAU;
        const aside = ((Math.sin(time * 78.233) * 12543.21 % 1 + 1) % 1 - .5) * 260;
        flight = { heading, x: ax - Math.cos(heading) * 820 - Math.sin(heading) * aside, z: az - 60 - Math.sin(heading) * 820 + Math.cos(heading) * aside, gone: 0, high: 62 + Math.abs(aside) * .1 };
        flock.visible = true;
      }
      if (!flight) return;
      flight.x += Math.cos(flight.heading) * 96 * dt;
      flight.z += Math.sin(flight.heading) * 96 * dt;
      flight.gone += dt;
      flock.position.set(flight.x, flight.high, flight.z);
      flock.rotation.y = -flight.heading;
      for (const bird of cranes) {
        const beat = Math.sin(time * 4.1 + bird.userData.beat);
        bird.userData.wings[0].rotation.x = -beat * .62 - .08;
        bird.userData.wings[1].rotation.x = beat * .62 + .08;
        bird.position.y += Math.cos(time * 4.1 + bird.userData.beat) * dt * 2.2;
      }
      if (flight.gone > 18) { flight = null; flock.visible = false; nextFlight = time + 34 + (time * 7.1 % 38); }
    }

    // ---- shot, shell and the arms from below -------------------------------------------------------------------------
    const pool = (n, make) => Array.from({ length: n }, () => { const mesh = make(); mesh.visible = false; scene.add(mesh); return mesh; });
    const iron = new T.MeshLambertMaterial({ color: '#23282c' });
    const balls = pool(14, () => { const m = new T.Mesh(unit.ball, iron); m.scale.setScalar(6); m.castShadow = true; return m; });
    const flat = geometry => geometry.rotateX(-Math.PI / 2);
    const ringShape = flat(new T.RingGeometry(.84, 1, 44)), discShape = flat(new T.CircleGeometry(1, 36));
    const basic = (color) => new T.MeshBasicMaterial({ color, transparent: true, opacity: 0, depthWrite: false });
    const warnings = pool(14, () => { const m = new T.Mesh(ringShape, basic('#ffe2a8')); m.renderOrder = 7; return m; });
    const shadows = pool(10, () => { const m = new T.Mesh(discShape, basic('#020b10')); m.renderOrder = 5; return m; });
    const spouts = pool(12, () => new T.Mesh(unit.spire, basic('#f4fffb')));
    const flashes = pool(6, () => new T.Mesh(unit.ball, basic('#ffc070')));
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
    const flesh = { knotmother: aquatic(lambert('#6a2238')), palechoir: aquatic(lambert('#e2d6d4')), drowncoil: aquatic(lambert('#a9cdbd')) };
    const limbs = pool(18, () => { const m = new T.Mesh(limbShape, flesh.knotmother); m.castShadow = true; m.frustumCulled = false; return m; });
    const strikes = [], splashes = [], bursts = [], debris = [];
    let bubbleAt = 0;

    const take = (list, busy) => list.find(mesh => !busy.some(item => item.mesh === mesh));
    function splash(x, z, radius, tall) {
      const mesh = take(spouts, splashes);
      if (mesh) splashes.push({ mesh, x, z, radius, tall, age: 0 });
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

    function event(e) {
      if (e.type === 'splash') {
        if (e.kind === 'limb') {
          const mesh = take(limbs, strikes);
          if (mesh) { mesh.material = flesh[e.species] || flesh.knotmother; strikes.push({ mesh, x: e.x, z: e.y, age: 0, turn: (e.x * .37 + e.y * .11) % TAU }); }
          splash(e.x, e.y, 20, 34);
        } else {
          splash(e.x, e.y, e.struck ? 15 : 9, e.struck ? 44 : 30);
          if (e.struck) { const mesh = take(flashes, bursts); if (mesh) bursts.push({ mesh, x: e.x, z: e.y, age: 0 }); }
        }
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
      let nBall = 0, nWarn = 0, nShadow = 0;
      for (const shot of state.shots || []) {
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
        if (t >= 1) { s.mesh.visible = false; splashes.splice(i, 1); continue; }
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
        burst.mesh.scale.setScalar((burst.small ? 9 : 22) * (.5 + t));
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
      armsUp += ((awake ? 1 : 0) - armsUp) * (1 - Math.exp(-dt * (awake ? .8 : 2.5)));
      arms.forEach((arm, k) => {
        if (!awake || armsUp < .02) { arm.visible = false; return; }
        const a = k / arms.length * TAU + time * .11, d = awake.size * (.30 + .05 * Math.sin(k * 2.1));
        arm.visible = true;
        arm.material = flesh[awake.species] || flesh.knotmother;
        arm.position.set(awake.x + Math.cos(a) * d, -112 + armsUp * (74 + Math.sin(time * .9 + k * 1.9) * 26), awake.y + Math.sin(a) * d * .8);
        arm.rotation.set(Math.sin(time * .8 + k) * .22, -a + Math.PI + Math.sin(time * .5 + k * 1.3) * .5, Math.sin(time * 1.1 + k * 2.3) * .25);
        arm.scale.setScalar(1.5 + (k % 3) * .25);
      });
    }

    function update(state, speciesInfo, time, dt, ax, az) {
      keepLandmarks(state, ax, az);
      keepBirds(time, dt, ax, az);
      keepShots(state, time, dt);
      keepSleepers(state, speciesInfo, time, dt, ax, az);
    }

    return { update, event };
  }

  globalThis.HushScenery = { create };
})();
