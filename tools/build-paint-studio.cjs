// Builds PaintStudio.html: one offline page that shows what the stroke engine (src/strokes3d.js) does to a model, stage by
// stage, on the game's own generators (lab animals, ships, the Lamplighter, the castle crab, the dread bodies) and on plain
// test meshes (a boulder, a patch of ground, a tower).   node tools/build-paint-studio.cjs
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), read = f => fs.readFileSync(path.join(root, f), 'utf8');
const scripts = ['vendor/three.min.js', 'src/strokes3d.js', 'src/creaturelab.js', 'src/ships3d.js', 'src/hero3d.js', 'src/trader3d.js', 'src/bosses3d.js', 'src/dread3d.js']
  .filter(f => fs.existsSync(path.join(root, f)));
const safe = s => s.replace(/<\/script/g, '<\\/script');
const page = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Hushwater paint studio</title>
<style>
  html,body{margin:0;height:100%;background:#101a1c;color:#f1e9d2;font:14px/1.4 Georgia,serif;overflow:hidden}
  #bar{display:flex;gap:14px;align-items:center;padding:10px 16px;background:#0b1315;border-bottom:1px solid #26383a;flex-wrap:wrap}
  #bar h1{font-size:17px;margin:0 12px 0 0;letter-spacing:.06em}
  #bar label{display:flex;gap:6px;align-items:center;font-size:13px;color:#cfc6ad}
  select,input,button{font:13px Georgia,serif;background:#18282a;color:#f1e9d2;border:1px solid #3a5154;border-radius:5px;padding:4px 8px}
  button{cursor:pointer} input[type=number]{width:64px} input[type=range]{padding:0}
  #shell{height:100%;display:flex;flex-direction:column} #shell[hidden]{display:none} #row{display:grid;grid-template-columns:repeat(4,1fr);gap:1px;flex:1;min-height:0;background:#26383a}
  #row div{position:relative;background:#101a1c} #row iframe{border:0;width:100%;height:100%;display:block}
  #row b{position:absolute;left:12px;top:10px;font-size:13px;letter-spacing:.08em;text-transform:uppercase;text-shadow:0 1px 4px #000}
  #row i{position:absolute;left:12px;bottom:10px;right:12px;font-size:12px;color:#cfc6ad;text-shadow:0 1px 4px #000}
  #note{padding:6px 16px;font-size:12px;color:#9fb0a6;background:#0b1315}
  canvas{display:block;width:100%;height:100%}
</style></head><body>
<script>${'const FRAME = new URLSearchParams(location.search).has("frame");'}</script>
<div id="shell" hidden>
  <div id="bar"><h1>Paint studio</h1>
    <label>Subject <select id="subject"></select></label>
    <label>Seed <input id="seed" type="number" value="7" min="0" max="9999"></label>
    <button id="random">Random</button>
    <label>Sun <input id="sun" type="range" min="0" max="1" step=".01" value=".3"></label>
    <label><input id="spin" type="checkbox" checked> Turn</label>
    <label><input id="walk" type="checkbox" checked> Walk / swim</label><label><input id="flat" type="checkbox"> Plain grey (no colour)</label>
  </div>
  <div id="note">The same model four times. Nothing changes but the stroke engine: the mesh and the lights are identical in every pane. The frame brush (the paint filter over the finished picture) is a separate last step in the game and is not applied here.</div>
  <div id="row"></div>
</div>
${scripts.map(f => `<script>\n${safe(read(f))}\n</script>`).join('\n')}
<script>
(() => {
  const SUBJECTS = [['crab', 'Castle crab (trader)'], ['ship', 'Pirate ship or fort'], ['creature', 'Lab animal'], ['hero', 'The Lamplighter'], ['eye', 'The eye'], ['hump', 'Worm hump'], ['maw', 'Worm head'],
    ['rock', 'Plain boulder (smooth mesh)'], ['terrain', 'Ground and stones'], ['tower', 'Plain tower']];
  if (!FRAME) {
    const shell = document.getElementById('shell'); shell.hidden = false;
    const stages = [['The mesh', 'strokes=0&normals=0&edges=.001&soft=0', 'What the generator makes: hard polygon faces.'],
      ['+ soft edges', 'strokes=0&normals=0&edges=1', 'Every crease is rolled over in a ragged band, like a worn chamfer. Done in the drawing, not the model.'],
      ['+ painted normals', 'strokes=0&normals=1&edges=1', 'Each dab is one flat plane of the brush, leaning its own way, so the light breaks into painted facets.'],
      ['+ dabs and stepped light', 'strokes=1&normals=1&edges=1', 'Light is cut into bands along dab edges, shade turns cool and rich, every dab is its own tone. This is the game.'],
      ];
    const row = document.getElementById('row'), frames = [];
    for (const [name, q, text] of stages) { const cell = document.createElement('div'); cell.innerHTML = '<iframe src="' + location.pathname.split('/').pop() + '?frame=1&' + q + '"></iframe><b>' + name + '</b><i>' + text + '</i>'; row.appendChild(cell); frames.push(cell.firstChild); }
    const subject = document.getElementById('subject'), seed = document.getElementById('seed'), sun = document.getElementById('sun'), spin = document.getElementById('spin'), flat = document.getElementById('flat'), walk = document.getElementById('walk');
    subject.innerHTML = SUBJECTS.map(([id, name]) => '<option value="' + id + '">' + name + '</option>').join('');
    const want = new URLSearchParams(location.search).get('subject'); if (want) subject.value = want;
    const send = () => frames.forEach(f => f.contentWindow && f.contentWindow.postMessage({ subject: subject.value, seed: Number(seed.value) || 0, sun: Number(sun.value), spin: spin.checked, flat: flat.checked, walk: walk.checked }, '*'));
    [subject, seed, sun, spin, flat, walk].forEach(el => el.addEventListener('input', send));
    document.getElementById('random').onclick = () => { seed.value = Math.floor(Math.random() * 9999); send(); };
    addEventListener('message', e => { if (e.data === 'ready') send(); });
    return;
  }
  const T = THREE, renderer = new T.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(2, devicePixelRatio)); renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
  document.body.appendChild(renderer.domElement);
  const scene = new T.Scene(); scene.background = new T.Color('#1b3a40');
  const camera = new T.PerspectiveCamera(32, 1, 1, 5000);
  scene.add(new T.HemisphereLight('#c4e6fb', '#2a7f86', 1.18));
  const sun = new T.DirectionalLight('#ffe7b4', 4.1); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -140, right: 140, top: 140, bottom: -140, near: 1, far: 900 }); sun.shadow.bias = -.0006; scene.add(sun, sun.target);
  const floor = new T.Mesh(new T.CircleGeometry(170, 48).rotateX(-Math.PI / 2), new T.MeshLambertMaterial({ color: '#2f6a66' })); floor.receiveShadow = true; scene.add(floor);
  const rand = seed => { let s = (seed * 2654435761 >>> 0) || 1; return () => ((s = Math.imul(s ^ s >>> 15, 2246822519) ^ Math.imul(s ^ s >>> 13, 3266489917)) >>> 0) / 4294967296; };
  const lumpy = (r, detail, seed, rough) => { const g = new T.IcosahedronGeometry(r, detail), p = g.attributes.position, q = rand(seed), a = q() * 9, b = q() * 9, c = q() * 9;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i) / r, y = p.getY(i) / r, z = p.getZ(i) / r, k = 1 + rough * (Math.sin(x * 2.3 + a) * Math.cos(y * 2.9 + b) + .5 * Math.sin(z * 4.1 + c + x * 2)); p.setXYZ(i, x * r * k, Math.max(-r * .35, y * r * k * .8), z * r * k); }
    const m = T.BufferGeometryUtils ? g : g; m.deleteAttribute('normal'); m.deleteAttribute('uv'); const w = weld(m); w.computeVertexNormals(); return w; };
  // Icosahedron detail geometry is not indexed: weld it so the normals come out smooth (a plain, simple mesh).
  const weld = g => { const p = g.attributes.position, map = new Map(), pos = [], idx = [];
    for (let i = 0; i < p.count; i++) { const k = [p.getX(i), p.getY(i), p.getZ(i)].map(v => Math.round(v * 200)).join(','); let at = map.get(k); if (at === undefined) { at = pos.length / 3; map.set(k, at); pos.push(p.getX(i), p.getY(i), p.getZ(i)); } idx.push(at); }
    const out = new T.BufferGeometry(); out.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); out.setIndex(idx); return out; };
  const makers = {
    crab: seed => HushTrader.build(T, seed, {}),
    ship: seed => HushShips.build(T, ['corsair', 'raider', 'flagship', 'fort'][seed % 4], seed, {}),
    hero: () => HushHero.build(T, {}),
    creature: seed => { const kinds = Object.keys(HushLab.kinds), k = HushLab.kinds[kinds[seed % kinds.length]]; return HushLab.build(T, k.random(seed), {}); },
    eye: seed => HushDread.build(T, 'eye', seed, {}), hump: seed => HushDread.build(T, 'hump', seed, {}), maw: seed => HushDread.build(T, 'maw', seed, {}),
    rock: seed => { const g = new T.Group(), m = new T.Mesh(lumpy(40, 2, seed, .22), new T.MeshLambertMaterial({ color: '#a39a88', flatShading: true })); m.position.y = 14; g.add(m); return g; },
    tower: seed => { const g = new T.Group(), stone = new T.MeshLambertMaterial({ color: '#cdbf9c', flatShading: true }), roof = new T.MeshLambertMaterial({ color: '#b5452f', flatShading: true }), q = rand(seed);
      const add = (geo, mat, x, y, z) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); g.add(m); return m; };
      add(new T.CylinderGeometry(14, 17, 60, 9), stone, 0, 30, 0); add(new T.ConeGeometry(18, 26, 9), roof, 0, 73, 0);
      for (let i = 0; i < 5; i++) { const a = q() * 6.28, d = 26 + q() * 14, w = 12 + q() * 8, h = 10 + q() * 10; add(new T.BoxGeometry(w, h, w * .8), stone, Math.cos(a) * d, h / 2, Math.sin(a) * d).rotation.y = a; add(new T.ConeGeometry(w * .72, 9, 4), roof, Math.cos(a) * d, h + 4.5, Math.sin(a) * d).rotation.y = a + .785; }
      return g; },
    terrain: seed => { const g = new T.Group(), q = rand(seed), geo = new T.PlaneGeometry(260, 260, 60, 60).rotateX(-Math.PI / 2), p = geo.attributes.position, col = [], a = q() * 9, b = q() * 9, c1 = new T.Color('#c9b98a'), c2 = new T.Color('#5d8f45'), c = new T.Color();
      for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), h = 9 * Math.sin(x * .034 + a) * Math.cos(z * .041 + b) + 5 * Math.sin((x + z) * .07 + a) + 2 * Math.sin(x * .16) * Math.sin(z * .13); p.setY(i, h + 8); c.copy(c1).lerp(c2, Math.min(1, Math.max(0, h / 12 + .4))); col.push(c.r, c.g, c.b); }
      geo.setAttribute('color', new T.Float32BufferAttribute(col, 3)); geo.computeVertexNormals(); g.add(new T.Mesh(geo, new T.MeshLambertMaterial({ vertexColors: true })));
      for (let i = 0; i < 9; i++) { const m = new T.Mesh(lumpy(7 + q() * 12, 3, seed + i * 7, .25), new T.MeshLambertMaterial({ color: '#8f8a80' })); m.position.set((q() - .5) * 190, 10, (q() - .5) * 190); g.add(m); }
      return g; },
  };
  let subject = null, holder = null, state = { subject: 'crab', seed: 7, sun: .3, spin: true, flat: false }, key = '', turn = .6, grey = null;
  function rebuild() {
    if (holder) scene.remove(holder);
    holder = new T.Group(); subject = null;
    try { subject = makers[state.subject](state.seed); } catch (error) { console.warn(error); }
    const object = subject && (subject.group || subject.mesh || subject.object || (subject.isObject3D ? subject : null));
    if (!object) { const m = new T.Mesh(new T.BoxGeometry(20, 20, 20), new T.MeshLambertMaterial({ color: '#a44' })); m.position.y = 10; holder.add(m); scene.add(holder); return; }
    try { subject.update && subject.update(.016, { time: 0, speed: 0, open: 1, up: 1, gape: .6, look: [0, 0] }); } catch (error) { /* some need more than this */ }
    object.updateMatrixWorld(true);
    const box = new T.Box3().setFromObject(object), size = box.getSize(new T.Vector3()), mid = box.getCenter(new T.Vector3()), k = 150 / Math.max(size.x, size.z, size.y * 1.3, 1e-3);
    holder.scale.setScalar(k); object.position.x -= mid.x; object.position.z -= mid.z; if (state.subject !== 'crab' && state.subject !== 'ship' && state.subject !== 'hump' && state.subject !== 'maw') object.position.y -= box.min.y;
    object.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.frustumCulled = false; if (state.flat && o.material && o.material.isMeshLambertMaterial) { grey = grey || new T.MeshLambertMaterial({ color: '#b9b4aa' }); o.material = grey; } } });
    holder.add(object); scene.add(holder);
  }
  addEventListener('message', e => { if (e.data && e.data.subject) { state = e.data; const k = state.subject + '|' + state.seed + '|' + state.flat; if (k !== key) { key = k; rebuild(); } } });
  let last = performance.now(), time = 0;
  function frame(now) {
    const dt = Math.min(.05, (now - last) / 1000); last = now; time += dt;
    const w = innerWidth, h = innerHeight; if (renderer.domElement.width !== Math.floor(w * renderer.getPixelRatio())) { renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
    if (state.spin) turn += dt * .25;
    const reach = 330 / Math.min(1, camera.aspect * 1.25), pitch = .93;
    camera.position.set(Math.sin(turn) * Math.cos(pitch) * reach, Math.sin(pitch) * reach + 30, Math.cos(turn) * Math.cos(pitch) * reach); camera.lookAt(0, 30, 0);
    const az = state.sun * Math.PI * 2 + 1, el = .35 + .55 * Math.sin(state.sun * Math.PI);
    sun.position.set(Math.cos(az) * Math.cos(el) * 300, Math.sin(el) * 300, Math.sin(az) * Math.cos(el) * 300);
    try { subject && subject.update && subject.update(dt, { time, speed: state.walk ? 14 : 0, open: .5 + .5 * Math.sin(time * .5), up: 1, gape: .5 + .5 * Math.sin(time * .8), look: [Math.sin(time * .4), Math.cos(time * .3)], slide: time * 20, night: 0, wind: [.4, .2] }); } catch (error) { /* keep drawing */ }
    if (!/soft=0/.test(location.search)) HushStrokes.soften && HushStrokes.soften(scene, 8);
    renderer.render(scene, camera); requestAnimationFrame(frame);
  }
  rebuild(); requestAnimationFrame(frame); parent.postMessage('ready', '*');
})();
</script></body></html>`;
fs.writeFileSync(path.join(root, 'PaintStudio.html'), page);
console.log('PaintStudio.html', Math.round(page.length / 1024) + ' kB', scripts.join(' '));
