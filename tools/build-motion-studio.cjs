// Builds MotionStudio.html: one offline page for deciding how an animal moves. Left: one animal (a lab kind and preset,
// or a game species by id) swimming over a ground grid, seen by the game camera, from the side and from the front, with
// a post planted at every stroke so sliding shows. Right, in this order: the animal picker; one speed slider with Idle /
// Cruise / Flee / Turn; the PARTS of the kind (HushLab.motion[kind].parts: name, where it hinges, what drives it) where
// a row lights its part up on the model and its box holds just that part still; the living reference; the three gait
// numbers that matter; a one-line verdict (Planted or SLIDES). Everything else is under "Numbers".
// node tools/build-motion-studio.cjs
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
  #app{display:grid;grid-template-columns:1fr 480px;height:100%}
  #stage{position:relative;min-width:0;background:#16343a}
  #stage canvas{display:block;width:100%;height:100%}
  .tag{position:absolute;font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:#f1e9d2;text-shadow:0 1px 4px #000;pointer-events:none}
  #verdict{position:absolute;right:14px;top:10px;font-size:17px;letter-spacing:.04em;padding:4px 12px;border-radius:6px;background:#0b1315cc;border:1px solid #26383a}
  #verdict.ok{color:#8fe0a0} #verdict.bad{color:#ff8f7a} #verdict.idle{color:#9fc6e0} #verdict.warn{color:#f0c96a}
  #side{overflow-y:auto;background:#0b1315;border-left:1px solid #26383a;padding:12px 16px 40px}
  h1{font-size:18px;margin:0 0 8px;letter-spacing:.06em} h2{font-size:13px;margin:16px 0 6px;letter-spacing:.1em;text-transform:uppercase;color:#e6c77a;border-bottom:1px solid #26383a;padding-bottom:3px}
  label{display:block;font-size:12.5px;color:#cfc6ad;margin:5px 0 1px} .row{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
  select,input,button,textarea{font:13px Georgia,serif;background:#18282a;color:#f1e9d2;border:1px solid #3a5154;border-radius:5px;padding:4px 8px;box-sizing:border-box}
  select,input[type=text]{width:100%} button{cursor:pointer} button.on{background:#e6c77a;color:#10181a;border-color:#e6c77a} input[type=range]{width:100%;padding:0;accent-color:#e6c77a} input[type=checkbox]{width:auto;accent-color:#e6c77a}
  .pick{display:grid;grid-template-columns:1fr 1fr;gap:8px}
  .sl{display:grid;grid-template-columns:1fr 62px;gap:8px;align-items:center} .sl b{font-weight:normal;text-align:right;font-variant-numeric:tabular-nums}
  #modes button{flex:1}
  .part{display:grid;grid-template-columns:22px 1fr;gap:2px 6px;padding:6px 8px;margin:4px 0;border:1px solid #26383a;border-radius:6px;background:#111e20;cursor:pointer}
  .part:hover,.part.lit{border-color:#e6c77a;background:#1b2a26} .part.none{opacity:.45;cursor:default}
  .part b{font-weight:normal;font-size:14px;color:#f6edd2} .part i{font-style:normal;font-size:12px;color:#9fb0a6;margin-left:6px} .part span{grid-column:2;font-size:12.5px;color:#d7ceb4}
  .part em{font-style:normal;font-size:11px;color:#e6c77a;letter-spacing:.05em;text-transform:uppercase;margin-right:5px}
  #ref{font-size:13px} #ref b{font-weight:normal;color:#f6edd2} #ref a{color:#9fd6e0}
  details{margin-top:18px;border-top:1px solid #26383a;padding-top:8px} summary{cursor:pointer;font-size:13px;letter-spacing:.1em;text-transform:uppercase;color:#9fb0a6}
  #read{display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px;margin-top:8px} #read div{background:#132124;border:1px solid #26383a;border-radius:6px;padding:5px 8px}
  #read small{display:block;font-size:10.5px;color:#9fb0a6;letter-spacing:.05em;text-transform:uppercase} #read b{font-size:16px;font-weight:normal;font-variant-numeric:tabular-nums}
  #sheet p{margin:5px 0;font-size:13px} #sheet em{color:#9fb0a6;font-style:normal;font-size:11px;letter-spacing:.06em;text-transform:uppercase;display:block}
  textarea{width:100%;height:56px;font:11px Consolas,monospace} .note{font-size:12px;color:#9fb0a6}
</style></head><body>
<div id="app">
  <div id="stage"><canvas id="view"></canvas>
    <span class="tag" style="left:12px;top:10px">Game camera</span><span class="tag" id="tagSide" style="left:12px">Side</span><span class="tag" id="tagFront">Front</span>
    <div id="verdict" title="Posts are planted where each stroke begins. Planted: the strokes pay for the ground covered. SLIDES: the body covers more ground than its strokes can pay for.">-</div>
  </div>
  <div id="side">
    <h1>Motion studio</h1>
    <div class="pick"><div><label>Kind</label><select id="kind"></select></div><div><label>Animal</label><select id="preset"></select></div></div>
    <label>or a game species</label><input id="species" type="text" list="ids" placeholder="species id"><datalist id="ids"></datalist>
    <h2>Speed</h2>
    <div class="sl"><input id="speed" type="range" min="0" max="3" step=".01"><b id="speedOut"></b></div>
    <div class="row" id="modes" style="margin-top:6px"><button data-mode="idle">Idle</button><button data-mode="cruise">Cruise</button><button data-mode="flee">Flee</button><button data-mode="turn">Turn</button></div>
    <h2>What moves <span class="note" style="text-transform:none;letter-spacing:0">point at a row to light the part; tick it to hold that part still</span></h2>
    <div id="parts"></div>
    <h2>Look at the real animal</h2>
    <div id="ref"></div>
    <h2>Gait</h2>
    <div id="gait"></div>
    <details id="numbers"><summary>Numbers</summary>
      <div id="read"></div>
      <div class="note" id="why" style="margin-top:6px"></div>
      <div id="drive"></div>
      <div class="row" style="margin-top:6px"><label class="row"><input id="hooked" type="checkbox"> Hooked</label><label class="row"><input id="buried" type="checkbox"> Dug in</label><label class="row"><input id="pause" type="checkbox"> Pause</label><label class="row"><input id="slow" type="checkbox"> Quarter speed</label></div>
      <div id="gaitAll"></div>
      <div class="row" style="margin-top:6px"><button id="reset">Reset to the code's numbers</button><button id="random">Random of this kind</button></div>
      <label>These numbers, to paste back into the code</label><textarea id="dump" readonly></textarea>
      <div id="sheet"></div>
    </details>
  </div>
</div>
<script>globalThis.HushAssets = {}; globalThis.HushLabGenes = ${labGenes};</script>
${scripts.map(f => `<script>\n${safe(read(f))}\n</script>`).join('\n')}
<script>
(() => {
  'use strict';
  const T = THREE, L = globalThis.HushLab, q = new URLSearchParams(location.search), $ = id => document.getElementById(id);
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const species = (globalThis.HushWorld && globalThis.HushWorld.species) || {};
  const kit = { aquatic(material, opt) { if (opt && opt.extra) { material.onBeforeCompile = shader => opt.extra.apply(shader); material.customProgramCacheKey = () => opt.extra.key; } return material; } };
  const zoo = globalThis.HushCreatures.create(T, kit), GAITS = globalThis.HushCreatures.GAITS;
  const gaitHome = JSON.parse(JSON.stringify(L.gait)), oldHome = JSON.parse(JSON.stringify(GAITS));
  // Which motion sheet an old plan reads.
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
  // The light a part is shown in: the part's own triangles drawn again, bright, over the body.
  const litMat = new T.MeshBasicMaterial({ color: '#ffe35a', transparent: true, opacity: .7, side: T.DoubleSide, depthTest: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });

  // ---- state ----
  const drive = { speed: +(q.get('speed') ?? .8), size: +(q.get('size') ?? 0), turn: +(q.get('turn') ?? 0), zoom: +(q.get('zoom') ?? 1) };
  const MODES = { idle: [0, 0], cruise: [.8, 0], flee: [2.2, 0], turn: [.8, .9] };
  let animal = null, wrap = null, heading = 0, pos = new T.Vector3(), time = 0, travelled = 0, postAt = 0, pathAt = 0, pathCount = 0, lastCycle = 0;
  const marks = [], stat = { perStroke: 0, freq: 0, A: 0, strokes: 0, probe: null, min: Infinity, max: -Infinity, lo: 0, hi: 0, surgeLo: 0, surgeHi: 0 };
  let lit = null, sticky = null, overlays = [], frozen = {};

  function build() {
    if (wrap) { clearLight(); scene.remove(wrap); try { animal.dispose(); } catch (e) {} }
    const id = $('species').value.trim(), kindName = $('kind').value, K = L.kinds[kindName];
    wrap = new T.Group(); scene.add(wrap); frozen = {}; sticky = null; lit = null;
    if (id && species[id]) {
      // The body exactly as the game makes it for this species.
      const data = species[id], m = zoo.make({ species: id, phase: .3 }, data, data.palette || ['#7aa0a8', '#28404a', '#e8e6d2', '#d86a48']);
      animal = { game: true, name: data.name || id, plan: m.plan, sheet: m.labKind || SHEET[m.plan] || m.plan, motion: m.motion, parts: m.parts || null, soft: m.soft || null, size: data.size || 40, dispose: () => m.dispose(),
        update: (dt, o) => m.update(dt, { pace: o.pace, turn: o.turn, size: o.size, time: o.time, buried: o.buried, hooked: o.hooked }) };
      m.fade(1); wrap.add(m.group);
    } else {
      const pick = $('preset').value, genes = pick.startsWith('random:') ? K.random(+pick.slice(7)) : K.presets[pick] || K.presets[Object.keys(K.presets)[0]];
      const b = L.build(T, genes, { material: (k, p) => { const m = new T.MeshLambertMaterial({ map: p.map || null, color: p.color || '#ffffff', side: T.DoubleSide }); if (p.glowMap) { m.emissiveMap = p.glowMap; m.emissive = new T.Color('#ffffff'); m.emissiveIntensity = .6; } return m; } });
      const long = genes.kind === 'serpent', swims = genes.kind !== 'crab';
      b.group.scale.setScalar(long ? 1.05 / b.genes.length : swims ? 1 : 1.1); b.group.position.y = swims ? 0 : .1; wrap.add(b.group);
      // The same inputs labBody in creatures3d.js gives a lab body.
      animal = { game: false, jelly: kindName === 'jelly', name: pick, plan: kindName, sheet: kindName, motion: b.motion || null, parts: b.parts || null, soft: b.soft || null, size: /giant|colossal|whale|manta/i.test(pick) ? 220 : 40, dispose: () => b.dispose(),
        update: (dt, o) => { b.update(dt, { walk: clamp(o.pace / Math.max(8, o.size) * (long ? .8 : 1.4), 0, 1) * (1 - o.buried), time: o.time, turn: o.turn, hooked: o.hooked, buried: o.buried, pace: o.pace, size: o.size, up: 1, depth: 2 }); if (!swims) b.group.position.y += .04 * (1 - o.buried); } };
    }
    wrap.traverse(o => { if (o.isMesh) o.frustumCulled = false; });
    if (animal.sheet === 'frog' && animal.motion && animal.motion.kind === 'newt') animal.sheet = 'newt';
    if (!sizeSet) drive.size = animal.size;
    heading = 0; pos.set(0, 0, 0); travelled = 0; lastCycle = animal.motion ? Math.floor(animal.motion.cycles) : 0; pathCount = 0; pathAt = 0; marks.length = 0;
    for (const p of posts) p.visible = false;
    Object.assign(stat, { perStroke: 0, freq: 0, A: 0, strokes: 0, probe: null, min: Infinity, max: -Infinity, lo: 0, hi: 0, surgeLo: 0, surgeHi: 0 });
    tick(1 / 60, true); tick(1 / 60, true); probeSetup(); partsPanel(); refPanel(); gaitPanel(); sheetPanel(); drivePanel();
  }

  // ---- parts: light one up, hold one still ----
  const partOf = key => animal.parts && animal.parts[key] && ((animal.parts[key].ids && animal.parts[key].ids.length && animal.soft) || (animal.parts[key].nodes && animal.parts[key].nodes.length)) ? animal.parts[key] : null;
  function clearLight() { for (const o of overlays) { if (o.parent) o.parent.remove(o); if (o.userData.own) o.geometry.dispose(); } overlays = []; }
  function light(key) {
    if (lit === key) return; clearLight(); lit = key; const p = key && partOf(key); if (!p) return;
    if (p.ids) {
      const mesh = animal.soft.mesh, part = animal.soft.part, want = new Set(p.ids), index = [];
      for (let v = 0; v + 2 < part.length; v += 3) if (want.has(part[v]) || want.has(part[v + 1]) || want.has(part[v + 2])) index.push(v, v + 1, v + 2);
      const g = new T.BufferGeometry(); g.setAttribute('position', mesh.geometry.attributes.position); g.setIndex(index);
      const o = new T.Mesh(g, litMat); o.frustumCulled = false; o.userData.own = true; o.userData.src = mesh; mesh.add(o); overlays.push(o);
    } else for (const node of p.nodes) for (const child of node.children.slice()) if (child.isMesh && child.material !== litMat) { const o = new T.Mesh(child.geometry, litMat); o.frustumCulled = false; o.position.copy(child.position); o.quaternion.copy(child.quaternion); o.scale.copy(child.scale); node.add(o); overlays.push(o); }
  }
  // Holding a part still: its vertices (or its joints) are put back, every frame, where they were when the box was ticked.
  function freeze(key, on) {
    const p = partOf(key); if (!on || !p) { delete frozen[key]; return; }
    if (p.ids) { const P = animal.soft.mesh.geometry.attributes.position.array, part = animal.soft.part, want = new Set(p.ids), vs = []; for (let v = 0; v < part.length; v++) if (want.has(part[v])) vs.push(v); frozen[key] = { vs, snap: vs.map(v => [P[v * 3], P[v * 3 + 1], P[v * 3 + 2]]) }; }
    else frozen[key] = { nodes: p.nodes, snap: p.nodes.map(n => [n.rotation.x, n.rotation.y, n.rotation.z, n.scale.x, n.scale.y, n.scale.z, n.position.x]) };
  }
  function hold() {
    for (const key in frozen) { const f = frozen[key];
      if (f.vs) { const at = animal.soft.mesh.geometry.attributes.position, P = at.array; f.vs.forEach((v, j) => { const s = f.snap[j]; P[v * 3] = s[0]; P[v * 3 + 1] = s[1]; P[v * 3 + 2] = s[2]; }); at.needsUpdate = true; }
      else f.nodes.forEach((n, j) => { const s = f.snap[j]; n.rotation.set(s[0], s[1], s[2]); n.scale.set(s[3], s[4], s[5]); n.position.x = s[6]; }); }
  }
  function partsPanel() {
    const S = L.motion[animal.sheet], host = $('parts'); host.innerHTML = '';
    if (!S || !S.parts) { host.innerHTML = '<div class="note">No parts list for this plan yet.</div>'; return; }
    for (const [key, name, joint, drives] of S.parts) {
      const has = !!partOf(key), row = document.createElement('div'); row.className = 'part' + (has ? '' : ' none'); row.dataset.key = key;
      row.innerHTML = '<input type="checkbox" title="Hold this part still"' + (has ? '' : ' disabled') + '><div><b>' + esc(name) + '</b><i>hinge: ' + esc(joint) + '</i></div><span><em>driven by</em>' + esc(drives) + (has ? '' : animal.parts ? ' <i>(this animal has none)</i>' : ' <i>(this body cannot show its parts)</i>') + '</span>';
      if (has) {
        row.addEventListener('mouseenter', () => { light(key); mark(); }); row.addEventListener('mouseleave', () => { light(sticky); mark(); });
        row.addEventListener('click', e => { if (e.target.tagName === 'INPUT') return; sticky = sticky === key ? null : key; light(sticky || key); mark(); });
        row.querySelector('input').addEventListener('change', e => freeze(key, e.target.checked));
      }
      host.appendChild(row);
    }
  }
  const mark = () => { for (const r of $('parts').children) r.classList.toggle('lit', r.dataset.key === lit); };

  // The vertices whose travel is the stroke's reach (tail end, or a ray's wing tips), for the Numbers section.
  function probeSetup() {
    const sheet = L.motion[animal.sheet] || {}, axis = sheet.axis; stat.probe = null;
    if (!axis || !animal.motion || animal.motion.old) return;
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
    hold();
    if (quiet) return;
    probeRead();
    const body = wrap.children[0], off = body ? body.position.x + (body.children[0] && !animal.jelly ? body.children[0].position.x : 0) : 0;
    stat.surgeLo = Math.min(stat.surgeLo, off); stat.surgeHi = Math.max(stat.surgeHi, off);
    pathAt += dt; if (pathAt > .03) { pathAt = 0; if (pathCount >= PATH) { pathPos.copyWithin(0, PATH / 2 * 3); pathCount = PATH / 2; } const k = pathCount; pathPos[k * 3] = pos.x + Math.cos(heading) * off; pathPos[k * 3 + 1] = FLOOR + .01; pathPos[k * 3 + 2] = pos.z + Math.sin(heading) * off; pathCount++; }
    const M = animal.motion;
    if (M) {
      const whole = Math.floor(M.cycles);
      if (whole > lastCycle) {
        const p = posts[postAt++ % POSTS]; p.position.set(pos.x, FLOOR, pos.z); p.visible = true;
        // Averaged over the last six strokes, so a burst-and-coast fish is judged on the whole burst and glide.
        marks.push([travelled, time, whole]); if (marks.length > 7) marks.shift();
        if (marks.length > 1) { const old = marks[0]; stat.perStroke = (travelled - old[0]) / Math.max(1, whole - old[2]); stat.freq = (whole - old[2]) / Math.max(1e-4, time - old[1]); if (stat.max > stat.min) stat.A = stat.max - stat.min; stat.lo = stat.surgeLo; stat.hi = stat.surgeHi; }
        stat.strokes++; stat.min = Infinity; stat.max = -Infinity; stat.surgeLo = off; stat.surgeHi = off; lastCycle = whole;
      }
    }
  }

  function draw(now) {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (canvas.width !== Math.floor(w * renderer.getPixelRatio()) || canvas.height !== Math.floor(h * renderer.getPixelRatio())) renderer.setSize(w, h, false);
    grid.position.set(Math.round(pos.x / 5) * 5, FLOOR, Math.round(pos.z / 5) * 5); shadow.position.set(pos.x, FLOOR + .005, pos.z);
    pathGeo.setDrawRange(0, pathCount); pathGeo.attributes.position.needsUpdate = true;
    litMat.opacity = .5 + .3 * Math.sin((now || 0) / 160);
    for (const o of overlays) if (o.userData.src && o.geometry.attributes.position !== o.userData.src.geometry.attributes.position) o.geometry.setAttribute('position', o.userData.src.geometry.attributes.position);
    const topH = Math.round(h * .56), botH = h - topH, halfW = Math.round(w / 2), views = [[0, botH, w, topH], [0, 0, halfW, botH], [halfW, 0, w - halfW, botH]];
    $('tagSide').style.top = (topH + 8) + 'px'; $('tagFront').style.top = (topH + 8) + 'px'; $('tagFront').style.left = (halfW + 12) + 'px';
    const fwd = new T.Vector3(Math.cos(heading), 0, Math.sin(heading)), right = new T.Vector3(-Math.sin(heading), 0, Math.cos(heading));
    // Game camera: 53 degrees down, fixed to the world. Side and front turn with the animal.
    const dirs = [new T.Vector3(Math.cos(.925) * Math.sin(.6), Math.sin(.925), Math.cos(.925) * Math.cos(.6)), right, fwd], spans = [.95, .72, .62];
    renderer.setScissorTest(true);
    views.forEach(([x, y, vw, vh], i) => {
      const cam = cams[i], R = spans[i] / drive.zoom, asp = vw / vh; cam.left = -R * asp; cam.right = R * asp; cam.top = R; cam.bottom = -R; cam.updateProjectionMatrix();
      const at = new T.Vector3(pos.x, i ? -.08 : -.1, pos.z); cam.position.copy(at).addScaledVector(dirs[i], 12); cam.up.set(0, 1, 0); cam.lookAt(at);
      renderer.setViewport(x, y, vw, vh); renderer.setScissor(x, y, vw, vh); renderer.setClearColor(i ? (i === 1 ? '#173940' : '#1a3f46') : '#1b454b'); renderer.clear(); renderer.render(scene, cam);
    });
    renderer.setScissorTest(false);
  }

  // ---- panels ----
  const esc = s => String(s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  const slider = (host, label, lo, hi, step, get, set) => {
    const box = document.createElement('div'); box.innerHTML = '<label>' + label + '</label><div class="sl"><input type="range" min="' + lo + '" max="' + hi + '" step="' + step + '"><b></b></div>';
    const input = box.querySelector('input'), out = box.querySelector('b'), show = () => { out.textContent = (+get()).toFixed(step >= 1 ? 0 : 2); };
    input.value = get(); show(); input.addEventListener('input', () => { set(+input.value); show(); dump(); }); host.appendChild(box); return input;
  };
  let sizeSet = q.has('size'), gaitOf = null;
  const speedIn = $('speed'), showSpeed = () => { speedIn.value = drive.speed; $('speedOut').textContent = drive.speed.toFixed(2) + ' L/s'; let on = ''; for (const k in MODES) if (Math.abs(MODES[k][0] - drive.speed) < .005 && Math.abs(MODES[k][1] - drive.turn) < .005) on = k; for (const b of $('modes').children) b.classList.toggle('on', b.dataset.mode === on); };
  speedIn.addEventListener('input', () => { drive.speed = +speedIn.value; showSpeed(); });
  for (const b of $('modes').children) b.onclick = () => { [drive.speed, drive.turn] = MODES[b.dataset.mode]; showSpeed(); drivePanel(); };
  function drivePanel() {
    const host = $('drive'); host.innerHTML = '';
    slider(host, 'Size (world units; sets pulse rates)', 8, 600, 1, () => drive.size, v => { drive.size = v; sizeSet = true; });
    slider(host, 'Turn (radians a second)', -1.5, 1.5, .01, () => drive.turn, v => { drive.turn = v; showSpeed(); });
    slider(host, 'Zoom', .4, 2.5, .01, () => drive.zoom, v => { drive.zoom = v; });
  }
  function gaitPanel() {
    const host = $('gait'), rest = $('gaitAll'), M = animal.motion, S = L.motion[animal.sheet] || {}; host.innerHTML = ''; rest.innerHTML = '';
    if (!M) { gaitOf = null; host.innerHTML = '<div class="note">This kind keeps its own clock (the crab walk, accepted as it is).</div>'; dump(); return; }
    if (M.old) { gaitOf = GAITS[animal.plan] || GAITS.fish;
      slider(host, 'Stride (body lengths per stroke)', .1, 2.5, .01, () => gaitOf.stride, v => { gaitOf.stride = v; }); slider(host, 'Idle strokes a second', 0, 3, .01, () => gaitOf.idle, v => { gaitOf.idle = v; }); dump(); return; }
    gaitOf = L.gait[M.kind]; const first = S.sliders || ['stride', 'amp', 'idle'];
    for (const [key, label, lo, hi] of L.gaitSpec) if (gaitOf[key] !== undefined) slider(first.includes(key) ? host : rest, label, lo, hi, .01, () => gaitOf[key], v => { gaitOf[key] = v; });
    dump();
  }
  function dump() { $('dump').value = gaitOf ? (animal.motion.old ? animal.plan : animal.motion.kind) + ': ' + JSON.stringify(gaitOf).replace(/"/g, '') : ''; }
  $('reset').onclick = () => { for (const k in gaitHome) Object.assign(L.gait[k], gaitHome[k]); for (const k in oldHome) Object.assign(GAITS[k], oldHome[k]); gaitPanel(); };
  const find = text => '<a target="_blank" rel="noopener" href="https://www.youtube.com/results?search_query=' + encodeURIComponent(text.replace(/\\(.*?\\)/g, '').trim() + ' swimming underwater') + '">' + esc(text) + '</a>';
  function refPanel() {
    const S = L.motion[animal.sheet], host = $('ref');
    host.innerHTML = S ? '<b>' + S.refs.map(find).join(' &middot; ') + '</b><br>' + esc(S.footage) : '<span class="note">No reference yet.</span>';
  }
  function sheetPanel() {
    const S = L.motion[animal.sheet], host = $('sheet');
    if (!S) { host.innerHTML = ''; return; }
    host.innerHTML = '<p><em>' + esc(S.name) + '</em>' + esc(S.mode) + '</p><p><em>Stroke rate against speed</em>' + esc(S.law) + '</p><p><em>Reach along the body</em>' + esc(S.envelope) + '</p><p><em>Duty cycle</em>' + esc(S.duty) + '</p>'
      + '<p><em>Idle</em>' + esc(S.idle) + '</p><p><em>Cruise</em>' + esc(S.cruise) + '</p><p><em>Flee</em>' + esc(S.flee) + '</p><p><em>Turn</em>' + esc(S.turn) + '</p>'
      + '<p><em>Healthy range</em>' + S.stride[0] + ' to ' + S.stride[1] + ' body lengths per stroke' + (S.strouhal ? '; Strouhal ' + S.strouhal[0] + ' to ' + S.strouhal[1] : '') + '</p><p class="note">Sources are listed by number above MOTION in src/creaturelab.js' + (S.sources && S.sources.length ? ' (this sheet: ' + S.sources.join(', ') + ')' : '') + '.</p>';
  }
  function readouts() {
    const M = animal.motion, S = L.motion[animal.sheet] || {}, U = drive.speed, f = M ? (stat.freq || M.freq) : 0, per = stat.perStroke || (f > 0 ? U / f : 0), A = stat.A, St = A > 0 && U > .02 && f > 0 ? f * A / U : 0;
    let cls = 'idle', say = '', why = '';
    if (!M) { say = 'Own clock'; why = 'This body does not report its stroke.'; }
    else if (U < .03) { const fast = f > 1.2 * Math.max(.3, (gaitOf && gaitOf.idle !== undefined ? gaitOf.idle : 1) * (M.k || 1)); cls = fast ? 'bad' : 'idle'; say = fast ? 'Paddles on the spot' : 'Holding station'; why = 'Not moving: ' + f.toFixed(2) + ' strokes a second.'; }
    else if (!stat.perStroke) { say = 'Measuring'; why = 'Waiting for two strokes.'; }
    else if (S.stride && per > S.stride[1] * 1.12) { cls = 'bad'; say = 'SLIDES'; why = 'It covers ' + per.toFixed(2) + ' lengths per stroke; a stroke of this kind pays for at most about ' + S.stride[1] + '. Lower the stride or raise the top rate.'; }
    else if (S.stride && per < S.stride[0] * .88 && U >= .3) { cls = 'warn'; say = 'Treads water'; why = 'It strokes more often than the ground needs: ' + per.toFixed(2) + ' lengths per stroke, at least about ' + S.stride[0] + ' is usual.'; }
    else { cls = 'ok'; say = 'Planted'; why = 'Strokes pay for the ground covered (' + per.toFixed(2) + ' lengths per stroke).'; }
    const v = $('verdict'); v.className = cls; v.textContent = say;
    if (!$('numbers').open) return;
    const cell = (name, value) => '<div><small>' + name + '</small><b>' + value + '</b></div>';
    $('read').innerHTML = cell('Stroke rate', M ? f.toFixed(2) + ' Hz' : '-') + cell('Ground per stroke', M && per ? per.toFixed(2) + ' L' : '-') + cell('Strouhal', St ? St.toFixed(2) : '-')
      + cell('Tail reach', A ? A.toFixed(3) + ' L' : '-') + cell('Speed pulse', stat.hi - stat.lo > .002 ? '\\u00b1' + ((stat.hi - stat.lo) / 2).toFixed(3) + ' L' : 'none') + cell('Reach in use', M && M.amp !== undefined ? (M.amp * 100).toFixed(0) + ' %' : '-');
    $('why').textContent = why;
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
  if (q.get('hooked')) $('hooked').checked = true; if (q.get('buried')) $('buried').checked = true; if (q.get('numbers')) $('numbers').open = true;
  for (const [k, v] of q) if (k.startsWith('g.')) { const [, kind, key] = k.split('.'); if (L.gait[kind]) L.gait[kind][key] = +v; }
  if (q.get('mode') && MODES[q.get('mode')]) [drive.speed, drive.turn] = MODES[q.get('mode')];
  kindSel.onchange = () => { $('species').value = ''; sizeSet = false; fillPresets(); build(); };
  presetSel.onchange = () => { $('species').value = ''; sizeSet = false; build(); };
  $('species').onchange = () => { sizeSet = false; build(); };
  $('random').onclick = () => { $('species').value = ''; const seed = Math.floor(Math.random() * 99999), o = document.createElement('option'); o.value = 'random:' + seed; o.textContent = 'Random ' + seed; presetSel.appendChild(o); presetSel.value = o.value; build(); };

  build(); showSpeed();
  // For screenshots: ?t=seconds runs ahead, ?pause=1 holds that frame, ?lit=key lights a part, ?hold=key holds one still.
  if (q.get('hold')) for (const key of q.get('hold').split(',')) { freeze(key, true); const r = [...$('parts').children].find(r => r.dataset.key === key); if (r) r.querySelector('input').checked = true; }
  const ahead = +(q.get('t') || 0); for (let i = 0, n = Math.round(ahead * 60); i < n; i++) tick(1 / 60);
  if (q.get('lit')) { sticky = q.get('lit'); light(sticky); mark(); }
  if (q.get('pause')) $('pause').checked = true;
  let last = performance.now(), shown = 0;
  function frame(now) {
    const dt = Math.min(.05, (now - last) / 1000) * ($('slow').checked ? .25 : 1); last = now;
    if (!$('pause').checked && dt > 0) tick(dt);
    draw(now); if (now - shown > 120) { shown = now; readouts(); }
    requestAnimationFrame(frame);
  }
  draw(0); readouts(); globalThis.__motion = { animal: () => animal, stat, drive, tick, draw, readouts, light, freeze }; globalThis.__done = true;
  requestAnimationFrame(frame);
})();
</script>
</body></html>`;
const out = path.join(root, 'MotionStudio.html');
fs.writeFileSync(out, page);
console.log(out, (page.length / 1e6).toFixed(2), 'MB');
