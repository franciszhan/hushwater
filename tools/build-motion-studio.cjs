// Builds MotionStudio.html: one offline page for judging how an animal moves. It swims one animal (a lab kind and preset,
// or a game species by id) along a ground grid at a chosen speed, seen by the game camera, from the side and from the
// front, and drops a mark on the ground at every stroke, so a body that slides (covers ground its strokes do not pay for)
// is plain to see. Beside it: the kind's motion sheet (HushLab.motion: the living reference, the swimming mode, what
// moves and where it hinges, the stroke law), live sliders on the real gait numbers (HushLab.gait, HushCreatures.GAITS),
// and readouts (strokes a second, Strouhal number, ground per stroke, slide).      node tools/build-motion-studio.cjs
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), read = f => fs.readFileSync(path.join(root, f), 'utf8');
// The same order as build.cjs, cut down to what the bodies need: three, the species tables, the rules (for the species
// list), the stroke engine, the lab and the body builder.
const scripts = ['vendor/three.min.js', 'src/creature-catalog.js', 'src/legends.js', 'src/bestiary.js', 'src/boats.js', 'src/world.js', 'src/strokes3d.js', 'src/creaturelab.js', 'src/creatures3d.js'];
const labFile = path.join(root, 'lab', 'creatures.json'), labGenes = fs.existsSync(labFile) ? JSON.stringify(JSON.parse(fs.readFileSync(labFile, 'utf8'))) : '{}';
const safe = s => s.replace(/<\/script/gi, '<\\/script');
const page = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Hushwater motion studio</title>
<style>
  html,body{margin:0;height:100%;background:#0e181a;color:#f1e9d2;font:14px/1.42 Georgia,serif;overflow:hidden}
  #app{display:grid;grid-template-columns:1fr 470px;height:100%}
  #stage{position:relative;min-width:0;background:#16343a}
  #stage canvas{display:block;width:100%;height:100%}
  .tag{position:absolute;font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:#f1e9d2;text-shadow:0 1px 4px #000;pointer-events:none}
  #legend{position:absolute;left:12px;bottom:10px;font-size:12px;color:#d7ceb4;text-shadow:0 1px 4px #000;max-width:60%}
  #side{overflow-y:auto;background:#0b1315;border-left:1px solid #26383a;padding:12px 16px 40px}
  h1{font-size:18px;margin:0 0 8px;letter-spacing:.06em} h2{font-size:13px;margin:18px 0 6px;letter-spacing:.1em;text-transform:uppercase;color:#e6c77a;border-bottom:1px solid #26383a;padding-bottom:3px}
  label{display:block;font-size:12.5px;color:#cfc6ad;margin:5px 0 1px} .row{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
  select,input,button,textarea{font:13px Georgia,serif;background:#18282a;color:#f1e9d2;border:1px solid #3a5154;border-radius:5px;padding:4px 8px;box-sizing:border-box}
  select,input[type=text]{width:100%} button{cursor:pointer} input[type=range]{width:100%;padding:0;accent-color:#e6c77a} input[type=checkbox]{width:auto}
  .sl{display:grid;grid-template-columns:1fr 62px;gap:8px;align-items:center} .sl b{font-weight:normal;text-align:right;color:#f1e9d2;font-variant-numeric:tabular-nums}
  #read{display:grid;grid-template-columns:1fr 1fr;gap:6px} #read div{background:#132124;border:1px solid #26383a;border-radius:6px;padding:6px 9px}
  #read small{display:block;font-size:11px;color:#9fb0a6;letter-spacing:.05em;text-transform:uppercase} #read b{font-size:19px;font-weight:normal;font-variant-numeric:tabular-nums} #read i{font-size:11px;color:#9fb0a6;font-style:normal;display:block}
  #slide{margin-top:8px;border-radius:6px;padding:8px 10px;border:1px solid #26383a;background:#132124} #slide b{display:block;font-size:15px} #slide.ok b{color:#8fe0a0} #slide.bad b{color:#ff8f7a} #slide.warn b{color:#f0c96a} #slide.idle b{color:#9fc6e0}
  #bar{position:relative;height:10px;margin:7px 0 2px;background:#0b1315;border-radius:5px;overflow:hidden} #bar u{position:absolute;top:0;bottom:0;background:#2c6a47} #bar s{position:absolute;top:-2px;bottom:-2px;width:3px;background:#fff6dc}
  #sheet p{margin:5px 0;font-size:13px} #sheet em{color:#9fb0a6;font-style:normal;font-size:11px;letter-spacing:.06em;text-transform:uppercase;display:block}
  #sheet table{border-collapse:collapse;width:100%;font-size:12.5px} #sheet td{border-top:1px solid #26383a;padding:4px 6px 4px 0;vertical-align:top} #sheet td:first-child{color:#e6c77a;width:26%}
  #sheet a{color:#9fd6e0} textarea{width:100%;height:64px;font:11px Consolas,monospace}
  .note{font-size:12px;color:#9fb0a6}
</style></head><body>
<div id="app">
  <div id="stage"><canvas id="view"></canvas>
    <span class="tag" style="left:12px;top:10px">Game camera (53 degrees down)</span><span class="tag" id="tagSide" style="left:12px">Side</span><span class="tag" id="tagFront">Front</span>
    <div id="legend">Grid squares are one body length. A post is planted where each stroke begins: evenly spaced posts about one stride apart mean the strokes pay for the ground. The pale line is the path of the body itself, pulses included.</div>
  </div>
  <div id="side">
    <h1>Motion studio</h1>
    <div class="note">Pick an animal, set a speed, and watch whether its strokes pay for the ground it covers. The sliders move the real numbers the game reads.</div>
    <h2>Animal</h2>
    <label>Lab kind</label><select id="kind"></select>
    <label>Preset</label><select id="preset"></select>
    <label>or a game species (id)</label><input id="species" type="text" list="ids" placeholder="type a species id, e.g. a squid"><datalist id="ids"></datalist>
    <div class="row" style="margin-top:6px"><button id="random">Random of this kind</button><button id="clear">Back to preset</button></div>
    <h2>Drive</h2>
    <div id="drive"></div>
    <div class="row" style="margin-top:6px"><label class="row"><input id="hooked" type="checkbox"> Hooked</label><label class="row"><input id="buried" type="checkbox"> Dug in</label><label class="row"><input id="pause" type="checkbox"> Pause</label><label class="row"><input id="slow" type="checkbox"> Quarter speed</label></div>
    <h2>Readouts</h2>
    <div id="read"></div>
    <div id="slide"><b id="slideText">-</b><div id="bar"><u id="barOk"></u><s id="barAt"></s></div><span class="note" id="slideNote"></span></div>
    <h2>Gait numbers <span class="note" id="gaitName" style="text-transform:none;letter-spacing:0"></span></h2>
    <div id="gait"></div>
    <div class="row" style="margin-top:6px"><button id="reset">Reset to the code's numbers</button></div>
    <label>These numbers, to paste back into the code (HushLab.gait)</label><textarea id="dump" readonly></textarea>
    <h2>Motion sheet</h2>
    <div id="sheet"></div>
  </div>
</div>
<script>globalThis.HushAssets = {}; globalThis.HushLabGenes = ${labGenes};</script>
${scripts.map(f => `<script>\n${safe(read(f))}\n</script>`).join('\n')}
<script>
(() => {
  'use strict';
  const T = THREE, L = globalThis.HushLab, q = new URLSearchParams(location.search), $ = id => document.getElementById(id);
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), TAU = Math.PI * 2;
  const species = (globalThis.HushWorld && globalThis.HushWorld.species) || {};
  const kit = { aquatic(material, opt) { if (opt && opt.extra) { material.onBeforeCompile = shader => opt.extra.apply(shader); material.customProgramCacheKey = () => opt.extra.key; } return material; } };
  const zoo = globalThis.HushCreatures.create(T, kit), GAITS = globalThis.HushCreatures.GAITS;
  const gaitHome = JSON.parse(JSON.stringify(L.gait)), oldHome = JSON.parse(JSON.stringify(GAITS));
  // Which motion sheet an old plan or a lab kind reads.
  const SHEET = { eel: 'serpent', squid: 'cephalopod', urchin: 'star', slug: 'star', clam: 'star', robot: 'crab', pad: 'star' };

  // ---- the picture ----
  const canvas = $('view'), renderer = new T.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(2, devicePixelRatio)); renderer.autoClear = false;
  const scene = new T.Scene();
  scene.add(new T.HemisphereLight('#d8f0ff', '#2a7f86', 1.5)); const sun = new T.DirectionalLight('#ffe7b4', 2.6); sun.position.set(.5, 1, .4); scene.add(sun);
  const FLOOR = -.42;
  // The ground: one body length a square, heavier every fifth line. It is moved in whole squares to stay under the animal.
  const grid = new T.Group(); scene.add(grid);
  { const N = 14, thin = [], thick = [];
    for (let i = -N; i <= N; i++) { const to = i % 5 === 0 ? thick : thin; to.push(i, 0, -N, i, 0, N, -N, 0, i, N, 0, i); }
    const lines = (pts, colour, opacity) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pts, 3)); return new T.LineSegments(g, new T.LineBasicMaterial({ color: colour, transparent: true, opacity })); };
    grid.add(lines(thin, '#9fd6d0', .28), lines(thick, '#e9f6ee', .5));
    const slab = new T.Mesh(new T.PlaneGeometry(N * 2, N * 2).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: '#1d4a50' })); slab.position.y = -.004; grid.add(slab); grid.position.y = FLOOR; }
  // Stroke posts and the path of the body.
  const POSTS = 90, posts = [], postGeo = new T.CylinderGeometry(.012, .012, .16, 6).translate(0, .08, 0), footGeo = new T.RingGeometry(.03, .05, 16).rotateX(-Math.PI / 2);
  const postMat = [new T.MeshBasicMaterial({ color: '#ffe08a' }), new T.MeshBasicMaterial({ color: '#ff9c7a' })];
  for (let i = 0; i < POSTS; i++) { const g = new T.Group(); g.add(new T.Mesh(postGeo, postMat[i % 2]), new T.Mesh(footGeo, postMat[i % 2])); g.visible = false; scene.add(g); posts.push(g); }
  const PATH = 900, pathPos = new Float32Array(PATH * 3), pathGeo = new T.BufferGeometry(); pathGeo.setAttribute('position', new T.BufferAttribute(pathPos, 3));
  const pathLine = new T.Line(pathGeo, new T.LineBasicMaterial({ color: '#f4f0dc', transparent: true, opacity: .75 })); pathLine.frustumCulled = false; scene.add(pathLine);
  const shadow = new T.Mesh(new T.CircleGeometry(.5, 24).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: '#0b2226', transparent: true, opacity: .35 })); scene.add(shadow);
  const cams = [0, 1, 2].map(() => new T.OrthographicCamera(-1, 1, 1, -1, -60, 60));

  // ---- state ----
  const drive = { speed: +(q.get('speed') ?? .8), size: +(q.get('size') ?? 40), turn: +(q.get('turn') ?? 0), zoom: +(q.get('zoom') ?? 1) };
  const DRIVE = [['speed', 'Speed (body lengths a second)', 0, 4, .01], ['size', 'Size (world units; sets pulse rates)', 8, 400, 1], ['turn', 'Turn (radians a second)', -1.5, 1.5, .01], ['zoom', 'Zoom', .4, 2.5, .01]];
  let animal = null, wrap = null, heading = 0, pos = new T.Vector3(), time = 0, travelled = 0, postAt = 0, pathAt = 0, pathCount = 0, lastCycle = 0, lastPostDist = 0, lastPostTime = 0;
  const marks = [];
  const stat = { perStroke: 0, freq: 0, A: 0, lo: 0, hi: 0, strokes: 0, probe: null, min: Infinity, max: -Infinity, surgeLo: 0, surgeHi: 0, surge: 0 };

  function build() {
    if (wrap) { scene.remove(wrap); try { animal.dispose(); } catch (e) {} }
    const id = $('species').value.trim(), kindName = $('kind').value, K = L.kinds[kindName];
    wrap = new T.Group(); scene.add(wrap);
    if (id && species[id]) {
      // The body exactly as the game makes it for this species.
      const data = species[id], m = zoo.make({ species: id, phase: .3 }, data, data.palette || ['#7aa0a8', '#28404a', '#e8e6d2', '#d86a48']);
      animal = { game: true, id, name: data.name || id, plan: m.plan, sheet: m.labKind || SHEET[m.plan] || m.plan, motion: m.motion, model: m, dispose: () => m.dispose(),
        update: (dt, o) => m.update(dt, { pace: o.pace, turn: o.turn, size: o.size, time: o.time, buried: o.buried, hooked: o.hooked }) };
      m.fade(1); wrap.add(m.group);
    } else {
      const pick = $('preset').value, genes = pick.startsWith('random:') ? K.random(+pick.slice(7)) : K.presets[pick] || K.presets[Object.keys(K.presets)[0]];
      const b = L.build(T, genes, { material: (k, p) => { const m = new T.MeshLambertMaterial({ map: p.map || null, color: p.color || '#ffffff', side: T.DoubleSide }); if (p.glowMap) { m.emissiveMap = p.glowMap; m.emissive = new T.Color('#ffffff'); m.emissiveIntensity = .6; } return m; } });
      const long = genes.kind === 'serpent', swims = genes.kind !== 'crab';
      b.group.scale.setScalar(long ? 1.05 / b.genes.length : swims ? 1 : 1.1); b.group.position.y = swims ? 0 : .1; wrap.add(b.group);
      // The same inputs labBody in creatures3d.js gives a lab body.
      animal = { game: false, jelly: kindName === 'jelly', name: pick, plan: kindName, sheet: kindName === 'frog' && b.motion && b.motion.kind === 'newt' ? 'newt' : kindName, motion: b.motion || null, dispose: () => b.dispose(),
        update: (dt, o) => { b.update(dt, { walk: clamp(o.pace / Math.max(8, o.size) * (long ? .8 : 1.4), 0, 1) * (1 - o.buried), time: o.time, turn: o.turn, hooked: o.hooked, buried: o.buried, pace: o.pace, size: o.size, up: 1, depth: 2 }); if (!swims) b.group.position.y += .04 * (1 - o.buried); } };
    }
    wrap.traverse(o => { if (o.isMesh) o.frustumCulled = false; });
    if (animal.sheet === 'frog' && animal.motion && animal.motion.kind === 'newt') animal.sheet = 'newt';
    heading = 0; pos.set(0, 0, 0); travelled = 0; lastCycle = animal.motion ? animal.motion.cycles : 0; lastPostDist = 0; lastPostTime = time; pathCount = 0; pathAt = 0;
    for (const p of posts) p.visible = false; marks.length = 0;
    Object.assign(stat, { perStroke: 0, freq: 0, A: 0, strokes: 0, probe: null, min: Infinity, max: -Infinity, surgeLo: 0, surgeHi: 0, surge: 0 });
    tick(1 / 60, true); tick(1 / 60, true); probeSetup(); gaitPanel(); sheetPanel();
  }
  // The vertices whose travel is the stroke's reach: the tail end (sideways for fish, up and down for whales) or the wing
  // tips of a ray. Read back from the posed mesh every frame; bodies moved in the vertex shader cannot be read.
  function probeSetup() {
    const sheet = L.motion[animal.sheet] || {}, axis = sheet.axis; stat.probe = null;
    if (!axis || (animal.motion && animal.motion.old) || !animal.motion) return;
    wrap.updateMatrixWorld(true);
    const inv = new T.Matrix4().copy(wrap.matrixWorld).invert(), v = new T.Vector3(), all = [];
    wrap.traverse(o => { if (!o.isMesh) return; const p = o.geometry.attributes.position, m = new T.Matrix4().multiplyMatrices(inv, o.matrixWorld), stepBy = Math.max(1, Math.floor(p.count / 1500));
      for (let i = 0; i < p.count; i += stepBy) { v.fromBufferAttribute(p, i).applyMatrix4(m); all.push({ o, i, x: v.x, z: Math.abs(v.z) }); } });
    if (!all.length) return;
    const wing = animal.sheet === 'ray', key = wing ? (a => -a.z) : (a => a.x);
    all.sort((a, b) => key(a) - key(b));
    stat.probe = { axis, picks: all.slice(0, Math.max(3, Math.min(24, Math.round(all.length * .012)))), side: wing };
  }
  const pv = new T.Vector3(), pm = new T.Matrix4(), pinv = new T.Matrix4();
  function probeRead() {
    const pr = stat.probe; if (!pr) return;
    wrap.updateMatrixWorld(true); pinv.copy(wrap.matrixWorld).invert();
    let sum = 0, n = 0;
    for (const k of pr.picks) { pm.multiplyMatrices(pinv, k.o.matrixWorld); pv.fromBufferAttribute(k.o.geometry.attributes.position, k.i).applyMatrix4(pm); if (pr.side && pv.z < 0) continue; sum += pr.axis === 'y' ? pv.y : pv.z; n++; }
    if (!n) return; const at = sum / n; stat.min = Math.min(stat.min, at); stat.max = Math.max(stat.max, at);
  }

  function tick(dt, quiet) {
    const U = drive.speed, pace = U * drive.size, buried = $('buried').checked ? 1 : 0;
    time += dt; heading += drive.turn * dt;
    // The rules move a body exactly speed * dt along its heading; the model only decides how that looks.
    pos.x += Math.cos(heading) * U * dt; pos.z += Math.sin(heading) * U * dt; travelled += U * dt;
    wrap.position.copy(pos); wrap.rotation.y = -heading;
    animal.update(dt, { pace, turn: drive.turn, size: drive.size, time, buried, hooked: $('hooked').checked });
    if (quiet) return;
    probeRead();
    const body = wrap.children[0], off = body ? body.position.x + (body.children[0] && !animal.jelly ? body.children[0].position.x : 0) : 0;
    stat.surge = off; stat.surgeLo = Math.min(stat.surgeLo, off); stat.surgeHi = Math.max(stat.surgeHi, off);
    // The path of the body itself (its mean place plus its own surge).
    pathAt += dt; if (pathAt > .03) { pathAt = 0; if (pathCount >= PATH) { pathPos.copyWithin(0, PATH / 2 * 3); pathCount = PATH / 2; } const k = pathCount; pathPos[k * 3] = pos.x + Math.cos(heading) * off; pathPos[k * 3 + 1] = FLOOR + .01; pathPos[k * 3 + 2] = pos.z + Math.sin(heading) * off; pathCount++; }
    const M = animal.motion;
    if (M) {
      const whole = Math.floor(M.cycles);
      if (whole > lastCycle) {
        const p = posts[postAt++ % POSTS]; p.position.set(pos.x, FLOOR, pos.z); p.visible = true;
        // Averaged over the last six strokes, so a burst-and-coast fish is judged on the whole burst and glide.
        marks.push([travelled, time, whole]); if (marks.length > 7) marks.shift();
        if (stat.strokes === 0) marks[0] = [travelled, time, whole];
        if (stat.strokes > 0) { const old = marks[0]; stat.perStroke = (travelled - old[0]) / Math.max(1, whole - old[2]); stat.freq = (whole - old[2]) / Math.max(1e-4, time - old[1]); if (stat.max > stat.min) stat.A = stat.max - stat.min; stat.lo = stat.surgeLo; stat.hi = stat.surgeHi; }
        stat.strokes++; stat.min = Infinity; stat.max = -Infinity; stat.surgeLo = off; stat.surgeHi = off; lastCycle = whole; lastPostDist = travelled; lastPostTime = time;
      }
    }
  }

  function draw() {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (canvas.width !== Math.floor(w * renderer.getPixelRatio()) || canvas.height !== Math.floor(h * renderer.getPixelRatio())) renderer.setSize(w, h, false);
    grid.position.set(Math.round(pos.x / 5) * 5, FLOOR, Math.round(pos.z / 5) * 5); shadow.position.set(pos.x, FLOOR + .005, pos.z);
    // Draw the path oldest to newest.
    pathGeo.setDrawRange(0, pathCount); pathGeo.attributes.position.needsUpdate = true;
    const topH = Math.round(h * .56), botH = h - topH, halfW = Math.round(w / 2), views = [[0, botH, w, topH], [0, 0, halfW, botH], [halfW, 0, w - halfW, botH]];
    $('tagSide').style.top = (topH + 8) + 'px'; $('tagFront').style.top = (topH + 8) + 'px'; $('tagFront').style.left = (halfW + 12) + 'px';
    const fwd = new T.Vector3(Math.cos(heading), 0, Math.sin(heading)), right = new T.Vector3(-Math.sin(heading), 0, Math.cos(heading));
    // Game camera: 53 degrees down, standing a little to one side, fixed to the world. Side and front turn with the animal.
    const dirs = [new T.Vector3(Math.cos(.925) * Math.sin(.6), Math.sin(.925), Math.cos(.925) * Math.cos(.6)), right, fwd], spans = [1.15, .8, .62];
    renderer.setScissorTest(true);
    views.forEach(([x, y, vw, vh], i) => {
      const cam = cams[i], R = spans[i] / drive.zoom, asp = vw / vh; cam.left = -R * asp; cam.right = R * asp; cam.top = R; cam.bottom = -R; cam.updateProjectionMatrix();
      const at = new T.Vector3(pos.x, i ? -.08 : -.1, pos.z); cam.position.copy(at).addScaledVector(dirs[i], 12); cam.up.set(0, 1, 0); cam.lookAt(at);
      renderer.setViewport(x, y, vw, vh); renderer.setScissor(x, y, vw, vh); renderer.setClearColor(i ? (i === 1 ? '#173940' : '#1a3f46') : '#1b454b'); renderer.clear(); renderer.render(scene, cam);
    });
    renderer.setScissorTest(false);
  }

  // ---- panels ----
  const slider = (host, key, label, lo, hi, step, get, set) => {
    const box = document.createElement('div'); box.innerHTML = '<label>' + label + '</label><div class="sl"><input type="range" min="' + lo + '" max="' + hi + '" step="' + step + '"><b></b></div>';
    const input = box.querySelector('input'), out = box.querySelector('b'), show = () => { out.textContent = (+get()).toFixed(step >= 1 ? 0 : 2); };
    input.value = get(); show(); input.addEventListener('input', () => { set(+input.value); show(); dump(); }); host.appendChild(box); return input;
  };
  DRIVE.forEach(([key, label, lo, hi, step]) => slider($('drive'), key, label, lo, hi, step, () => drive[key], v => { drive[key] = v; }));
  let gaitOf = null;
  function gaitPanel() {
    const host = $('gait'); host.innerHTML = ''; const M = animal.motion;
    if (!M) { gaitOf = null; $('gaitName').textContent = ''; host.innerHTML = '<div class="note">This kind keeps its own clock (the crab walk, accepted as it is).</div>'; dump(); return; }
    if (M.old) { gaitOf = GAITS[animal.plan] || GAITS.fish; $('gaitName').textContent = '(old plan: HushCreatures.GAITS.' + animal.plan + ')';
      slider(host, 'stride', 'Stride (body lengths per stroke)', .1, 2.5, .01, () => gaitOf.stride, v => { gaitOf.stride = v; }); slider(host, 'idle', 'Idle strokes a second', 0, 3, .01, () => gaitOf.idle, v => { gaitOf.idle = v; }); dump(); return; }
    gaitOf = L.gait[M.kind]; $('gaitName').textContent = '(HushLab.gait.' + M.kind + ')';
    for (const [key, label, lo, hi] of L.gaitSpec) if (gaitOf[key] !== undefined) slider(host, key, label, lo, hi, .01, () => gaitOf[key], v => { gaitOf[key] = v; });
    dump();
  }
  function dump() { $('dump').value = gaitOf ? (animal.motion.old ? animal.plan : animal.motion.kind) + ': ' + JSON.stringify(gaitOf).replace(/"/g, '') : ''; }
  $('reset').onclick = () => { for (const k in gaitHome) Object.assign(L.gait[k], gaitHome[k]); for (const k in oldHome) Object.assign(GAITS[k], oldHome[k]); gaitPanel(); };
  const esc = s => String(s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  function sheetPanel() {
    const S = L.motion[animal.sheet], host = $('sheet');
    if (!S) { host.innerHTML = '<div class="note">No motion sheet for this plan yet.</div>'; return; }
    const find = text => '<a target="_blank" rel="noopener" href="https://www.youtube.com/results?search_query=' + encodeURIComponent(text.replace(/\\(.*?\\)/g, '').trim() + ' swimming underwater') + '">' + esc(text) + '</a>';
    host.innerHTML = '<p><em>' + esc(S.name) + '</em><b>' + esc(S.mode) + '</b></p>'
      + '<p><em>Living reference (the links search for footage)</em>' + S.refs.map(find).join('<br>') + '</p>'
      + '<p><em>What to look for in the footage</em>' + esc(S.footage) + '</p>'
      + '<p><em>What moves, and where it hinges</em></p><table>' + S.parts.map(p => '<tr><td>' + esc(p[0]) + '</td><td><i class="note">joint: ' + esc(p[1]) + '</i><br>' + esc(p[2]) + '</td></tr>').join('') + '</table>'
      + '<p><em>Stroke rate against speed</em>' + esc(S.law) + '</p><p><em>Reach along the body</em>' + esc(S.envelope) + '</p><p><em>Duty cycle</em>' + esc(S.duty) + '</p>'
      + '<table><tr><td>Idle</td><td>' + esc(S.idle) + '</td></tr><tr><td>Cruise</td><td>' + esc(S.cruise) + '</td></tr><tr><td>Flee</td><td>' + esc(S.flee) + '</td></tr><tr><td>Turn</td><td>' + esc(S.turn) + '</td></tr>'
      + '<tr><td>Healthy range</td><td>' + S.stride[0] + ' to ' + S.stride[1] + ' body lengths per stroke' + (S.strouhal ? '; Strouhal ' + S.strouhal[0] + ' to ' + S.strouhal[1] : '; Strouhal does not apply (pulse or paddle)') + '</td></tr></table>'
      + '<p class="note">Sources are listed by number above MOTION in src/creaturelab.js' + (S.sources && S.sources.length ? ' (this sheet: ' + S.sources.join(', ') + ')' : '') + '.</p>';
  }
  function readouts() {
    const M = animal.motion, S = L.motion[animal.sheet] || {}, U = drive.speed, f = M ? (stat.freq || M.freq) : 0, per = stat.perStroke || (f > 0 ? U / f : 0), A = stat.A, St = A > 0 && U > .02 && f > 0 ? f * A / U : 0;
    const cell = (name, value, note) => '<div><small>' + name + '</small><b>' + value + '</b><i>' + (note || '&nbsp;') + '</i></div>';
    $('read').innerHTML = cell('Speed', U.toFixed(2) + ' L/s', (U * drive.size).toFixed(0) + ' world units a second')
      + cell('Stroke rate', M ? f.toFixed(2) + ' Hz' : '-', M ? (M.gliding ? 'gliding' : 'period ' + (f > 0 ? (1 / f).toFixed(2) : '-') + ' s') : 'own clock')
      + cell('Ground per stroke', M && per ? per.toFixed(2) + ' L' : '-', S.stride ? 'healthy ' + S.stride[0] + ' to ' + S.stride[1] : '')
      + cell('Strouhal f A / U', St ? St.toFixed(2) : '-', S.strouhal ? (A ? 'reach ' + A.toFixed(3) + ' L; healthy ' + S.strouhal[0] + ' to ' + S.strouhal[1] : 'healthy ' + S.strouhal[0] + ' to ' + S.strouhal[1]) : 'pulse or paddle: not used')
      + cell('Speed pulse', (stat.hi - stat.lo > .002 ? '\\u00b1' + ((stat.hi - stat.lo) / 2).toFixed(3) + ' L' : 'none'), 'surge of the body within a stroke')
      + cell('Reach in use', M ? (M.amp !== undefined ? (M.amp * 100).toFixed(0) + ' %' : '-') : '-', 'share of the full stroke');
    const box = $('slide'), text = $('slideText'), note = $('slideNote'); let cls = 'idle', say = '', why = '';
    if (!M) { say = 'Not measured'; why = 'This body does not report its stroke.'; }
    else if (U < .03) { cls = f > 1.2 * (gaitOf && gaitOf.idle !== undefined ? Math.max(.3, gaitOf.idle * (M.k || 1)) : 1) ? 'bad' : 'idle'; say = cls === 'bad' ? 'Paddles on the spot' : 'Holding station'; why = cls === 'bad' ? 'It strokes at ' + f.toFixed(2) + ' a second while going nowhere.' : 'Not moving: only the idle scull at ' + f.toFixed(2) + ' a second.'; }
    else if (!stat.perStroke) { say = 'Measuring...'; why = 'Waiting for two strokes.'; }
    else if (S.stride && per > S.stride[1] * 1.12) { cls = 'bad'; say = 'SLIDES: ' + per.toFixed(2) + ' lengths per stroke'; why = 'The body covers more ground than a stroke can pay for (at most about ' + S.stride[1] + '). Raise the stroke rate (lower the stride, raise the top rate) or it will look towed.'; }
    else if (S.stride && per < S.stride[0] * .88) { cls = U < .3 ? 'idle' : 'warn'; say = (U < .3 ? 'Slow drift: ' : 'Treads water: ') + per.toFixed(2) + ' lengths per stroke'; why = U < .3 ? 'Small quick strokes at a drift are normal.' : 'It strokes more often than the ground covered needs (at least about ' + S.stride[0] + ' per stroke is usual).'; }
    else { cls = 'ok'; say = 'Planted: ' + per.toFixed(2) + ' lengths per stroke'; why = 'Strokes pay for the ground covered' + (St && S.strouhal ? (St >= S.strouhal[0] * .85 && St <= S.strouhal[1] * 1.15 ? ', and the Strouhal number is in the healthy band.' : ', but the Strouhal number is outside ' + S.strouhal[0] + ' to ' + S.strouhal[1] + ': change the reach.') : '.'); }
    box.className = cls; text.textContent = say; note.textContent = why;
    if (S.stride) { const top = S.stride[1] * 1.8; $('barOk').style.left = (S.stride[0] / top * 100) + '%'; $('barOk').style.width = ((S.stride[1] - S.stride[0]) / top * 100) + '%'; $('barAt').style.left = clamp(per / top * 100, 0, 99) + '%'; }
  }

  // ---- choosing ----
  const kindSel = $('kind'), presetSel = $('preset');
  kindSel.innerHTML = Object.keys(L.kinds).map(k => '<option value="' + k + '">' + esc(L.kinds[k].name || k) + '</option>').join('');
  const fillPresets = () => { presetSel.innerHTML = Object.keys(L.kinds[kindSel.value].presets).map(n => '<option>' + esc(n) + '</option>').join(''); };
  $('ids').innerHTML = Object.keys(species).filter(id => !species[id].vessel).map(id => '<option value="' + id + '">' + esc(species[id].name || id) + '</option>').join('');
  kindSel.value = L.kinds[q.get('kind')] ? q.get('kind') : 'cephalopod'; fillPresets();
  if (q.get('preset')) { const names = Object.keys(L.kinds[kindSel.value].presets), want = q.get('preset'); presetSel.value = names.includes(want) ? want : names[+want || 0]; }
  else if (kindSel.value === 'cephalopod') presetSel.value = 'Giant squid';
  if (q.get('species')) $('species').value = q.get('species');
  if (q.get('hooked')) $('hooked').checked = true; if (q.get('buried')) $('buried').checked = true;
  for (const [k, v] of q) if (k.startsWith('g.')) { const [, kind, key] = k.split('.'); if (L.gait[kind]) L.gait[kind][key] = +v; }
  kindSel.onchange = () => { $('species').value = ''; fillPresets(); build(); };
  presetSel.onchange = () => { $('species').value = ''; build(); };
  $('species').onchange = build;
  $('random').onclick = () => { $('species').value = ''; const seed = Math.floor(Math.random() * 99999), o = document.createElement('option'); o.value = 'random:' + seed; o.textContent = 'Random ' + seed; presetSel.appendChild(o); presetSel.value = o.value; build(); };
  $('clear').onclick = () => { $('species').value = ''; fillPresets(); build(); };

  build();
  // ?t=seconds runs ahead before the first picture (for screenshots); ?pause=1 then holds that frame.
  const ahead = +(q.get('t') || 0); for (let i = 0, n = Math.round(ahead * 60); i < n; i++) tick(1 / 60);
  if (q.get('pause')) $('pause').checked = true;
  let last = performance.now(), shown = 0;
  function frame(now) {
    const dt = Math.min(.05, (now - last) / 1000) * ($('slow').checked ? .25 : 1); last = now;
    if (!$('pause').checked && dt > 0) tick(dt);
    draw(); if (now - shown > 120) { shown = now; readouts(); }
    requestAnimationFrame(frame);
  }
  draw(); readouts(); globalThis.__motion = { animal: () => animal, stat, drive, tick, draw, readouts }; globalThis.__done = true;
  requestAnimationFrame(frame);
})();
</script>
</body></html>`;
const out = path.join(root, 'MotionStudio.html');
fs.writeFileSync(out, page);
console.log(out, (page.length / 1e6).toFixed(2), 'MB');
