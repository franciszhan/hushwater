// Builds CreatureStudio.html: the editor for the creature lab (src/creaturelab.js). Run: node tools/build-studio.cjs
const fs = require('node:fs'), path = require('node:path');
const root = path.join(__dirname, '..');
const three = fs.readFileSync(path.join(root, 'vendor', 'three.min.js'), 'utf8');
const lab = fs.readFileSync(path.join(root, 'src', 'creaturelab.js'), 'utf8');
const libraryFile = path.join(root, 'lab', 'creatures.json');
const library = fs.existsSync(libraryFile) ? fs.readFileSync(libraryFile, 'utf8') : '{}';

const css = `
html,body{margin:0;height:100%;background:#0c0d10;color:#e9e4d8;font:13px/1.35 system-ui,sans-serif;overflow:hidden}
#app{display:grid;grid-template-columns:1fr 340px;height:100%}
#stage{position:relative;min-width:0}
#view{position:absolute;inset:0;width:100%;height:100%;display:block}
#ref{position:absolute;left:12px;top:12px;width:38%;max-height:70%;object-fit:contain;border:1px solid #333;border-radius:6px;background:#000;display:none;pointer-events:none}
#bar{position:absolute;left:12px;bottom:12px;display:flex;gap:6px;flex-wrap:wrap}
#side{overflow:auto;padding:12px 14px 40px;background:#15171c;border-left:1px solid #262a33}
h2{font-size:11px;letter-spacing:.12em;text-transform:uppercase;color:#9aa3b5;margin:16px 0 6px}
button,select,input[type=text]{background:#232733;color:#e9e4d8;border:1px solid #343a49;border-radius:6px;padding:5px 9px;font:inherit;cursor:pointer}
button:hover{background:#2e3443} button.on{background:#c8502a;border-color:#e0703a}
.row{display:grid;grid-template-columns:118px 1fr 34px;gap:6px;align-items:center;margin:3px 0}
.row input[type=range]{width:100%} .row span{color:#9aa3b5;text-align:right;font-variant-numeric:tabular-nums}
.cols{display:grid;grid-template-columns:repeat(4,1fr);gap:6px} .cols label{display:flex;flex-direction:column;gap:2px;font-size:11px;color:#9aa3b5}
input[type=color]{width:100%;height:28px;border:1px solid #343a49;border-radius:6px;background:none;padding:0}
.chips{display:flex;flex-wrap:wrap;gap:5px}
#thumbs{display:grid;grid-template-columns:repeat(4,1fr);gap:5px} #thumbs canvas{width:100%;aspect-ratio:1;border-radius:6px;border:1px solid #343a49;cursor:pointer;background:#0c0d10}
#thumbs canvas:hover{border-color:#e0703a}
textarea{width:100%;height:90px;box-sizing:border-box;background:#0c0d10;color:#b8c0d0;border:1px solid #343a49;border-radius:6px;font:11px ui-monospace,monospace}
small{color:#7c8496}
`;
const html = `
<div id="app">
  <div id="stage"><canvas id="view"></canvas><img id="ref" alt="">
    <div id="bar"><button data-view="top">Top</button><button data-view="three">Three-quarter</button><button data-view="front">Front</button><button data-view="side">Side</button><button id="walk" class="on">Walking</button><button id="bg">Background</button></div>
  </div>
  <div id="side">
    <h2>Kind</h2><div class="chips" id="kinds"></div>
    <h2>From life</h2><div class="chips" id="presets"></div>
    <h2>Make</h2><div class="chips"><button id="random">Random one</button><button id="mutants">12 mutants of this one</button></div>
    <div id="thumbs" style="margin-top:8px"></div>
    <h2>Reference picture</h2><input type="file" id="file" accept="image/*"> <small>or drop an image on the view. It stays on this page only.</small>
    <h2>Pattern</h2><div id="choices"></div>
    <h2>Colours</h2><div class="cols" id="colours"></div>
    <h2>Body and marks</h2><div id="numbers"></div>
    <h2>Keep</h2>
    <div class="chips"><input type="text" id="name" placeholder="species id, e.g. mudbaron" style="flex:1;min-width:0"><button id="save">Save</button></div>
    <div class="chips" id="library" style="margin-top:6px"></div>
    <div class="chips" style="margin-top:6px"><button id="download">Download creatures.json</button><button id="copy">Copy genes</button></div>
    <small>Put creatures.json in the project's <b>lab</b> folder and rebuild: a saved name that matches a species id replaces that species in the game.</small>
    <textarea id="json" spellcheck="false"></textarea><button id="load">Load genes from the box</button>
  </div>
</div>`;
const studio = `
(() => {
  const T = THREE, L = HushLab, $ = id => document.getElementById(id);
  const canvas = $('view'), renderer = new T.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(30, 1, .01, 50);
  const grounds = ['#0b0b0d', '#1f6f7a', '#d8c49a']; let ground = 0;
  scene.background = new T.Color(grounds[0]);
  scene.add(new T.HemisphereLight('#ffffff', '#40506a', 1.1));
  const sun = new T.DirectionalLight('#fff2dc', 2.2); sun.position.set(.6, 1.6, .5); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -1, right: 1, top: 1, bottom: -1, near: .1, far: 6 }); scene.add(sun);
  const floor = new T.Mesh(new T.CircleGeometry(3, 48), new T.ShadowMaterial({ opacity: .35 })); floor.rotation.x = -Math.PI / 2; floor.position.y = -.1; floor.receiveShadow = true; scene.add(floor);
  const material = (kind, p) => new T.MeshStandardMaterial({ map: p.map || null, color: p.color || '#ffffff', roughness: 1 - (p.gloss || 0) * .72, metalness: 0,
    emissive: p.glow ? new T.Color('#ffffff') : new T.Color('#000000'), emissiveMap: p.glow ? p.map : null, emissiveIntensity: (p.glow || 0) * .5 });
  let genes = { ...L.presets['Red-spotted'] }, body = null, walking = true, orbit = { yaw: .5, pitch: .95, dist: 2.3 };
  const library = Object.assign(${library}, JSON.parse(localStorage.getItem('hush-lab-crabs') || '{}'));
  function rebuild() {
    if (body) { scene.remove(body.group); body.dispose(); }
    body = L.build(T, genes, { material }); scene.add(body.group);
    $('json').value = JSON.stringify(genes);
  }
  function place() { const p = orbit.pitch, y = orbit.yaw; cam.position.set(Math.cos(y) * Math.cos(p) * orbit.dist, Math.sin(p) * orbit.dist, Math.sin(y) * Math.cos(p) * orbit.dist); cam.up.set(p > 1.5 ? 1 : 0, p > 1.5 ? 0 : 1, 0); cam.lookAt(0, .02, 0); }
  function resize() { const w = canvas.clientWidth, h = canvas.clientHeight; renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }
  addEventListener('resize', resize);
  // ---- controls ----
  let kind = null, spec = null;
  const sync = () => {
    for (const [k] of spec.numbers) { const i = $('n-' + k); i.value = genes[k]; i.nextElementSibling.textContent = (+genes[k]).toFixed(2); }
    $('n-seed').value = genes.seed; $('n-seed').nextElementSibling.textContent = genes.seed;
    for (const k in spec.choices) $('c-' + k).value = genes[k];
    for (const [k] of spec.colours) $('k-' + k).value = genes[k];
  };
  let pending = 0; const later = () => { clearTimeout(pending); pending = setTimeout(rebuild, 60); };
  // The panel is laid out afresh for each kind of animal.
  function panel(name) {
    kind = L.kinds[name]; spec = kind.spec;
    for (const b of $('kinds').children) b.classList.toggle('on', b.dataset.k === name);
    $('numbers').innerHTML = spec.numbers.map(([k, label, lo, hi]) => '<div class="row"><label for="n-' + k + '">' + label + '</label><input type="range" id="n-' + k + '" min="' + lo + '" max="' + hi + '" step="' + ((hi - lo) / 100) + '"><span></span></div>').join('')
      + '<div class="row"><label for="n-seed">Seed</label><input type="range" id="n-seed" min="1" max="999" step="1"><span></span></div>';
    $('choices').innerHTML = Object.entries(spec.choices).map(([k, list]) => '<div class="row"><label for="c-' + k + '">' + ((spec.labels || {})[k] || k) + '</label><select id="c-' + k + '">' + list.map(v => '<option>' + v + '</option>').join('') + '</select><span></span></div>').join('');
    $('colours').innerHTML = spec.colours.map(([k, label]) => '<label>' + label + '<input type="color" id="k-' + k + '"></label>').join('');
    for (const [k] of [...spec.numbers, ['seed']]) $('n-' + k).addEventListener('input', e => { genes[k] = +e.target.value; e.target.nextElementSibling.textContent = (+genes[k]).toFixed(k === 'seed' ? 0 : 2); later(); });
    for (const k in spec.choices) $('c-' + k).addEventListener('change', e => { genes[k] = e.target.value; rebuild(); });
    for (const [k] of spec.colours) $('k-' + k).addEventListener('input', e => { genes[k] = e.target.value; later(); });
    $('presets').innerHTML = Object.keys(kind.presets).map(n => '<button data-p="' + n + '">' + n + '</button>').join('');
    for (const v in views) views[v].dist = base[v] * kind.view;
    orbit.dist = views.three.dist;
  }
  const set = g => { const name = L.kinds[g.kind] ? g.kind : 'crab'; if (!kind || kind !== L.kinds[name]) panel(name); genes = { ...kind.defaults(), ...g, kind: name }; sync(); rebuild(); };
  $('kinds').innerHTML = Object.entries(L.kinds).map(([k, v]) => '<button data-k="' + k + '">' + v.name + '</button>').join('');
  $('kinds').addEventListener('click', e => { const k = L.kinds[e.target.dataset.k]; if (k) set(Object.values(k.presets)[0]); });
  $('choices').innerHTML = Object.entries(L.CRAB.choices).map(([k, list]) => '<div class="row"><label for="c-' + k + '">' + (k === 'pattern' ? 'Shell marks' : 'Leg marks') + '</label><select id="c-' + k + '">' + list.map(v => '<option>' + v + '</option>').join('') + '</select><span></span></div>').join('');
  $('colours').innerHTML = L.CRAB.colours.map(([k, label]) => '<label>' + label + '<input type="color" id="k-' + k + '"></label>').join('');
  $('presets').addEventListener('click', e => { if (e.target.dataset.p) set(kind.presets[e.target.dataset.p]); });
  $('random').addEventListener('click', () => set(kind.random(Math.floor(Math.random() * 1e6))));
  // Mutants: twelve nudged copies, each drawn once into its own little picture. Click one to carry on from it.
  function shot(g, target) {
    const b = L.build(T, g, { material }), keep = body; scene.remove(keep.group); scene.add(b.group);
    const o = { ...orbit }; orbit = { yaw: .0001, pitch: 1.5705, dist: 2.1 * kind.view }; place(); b.update(0, {}); renderer.render(scene, cam);
    const cx = target.getContext('2d'), s = Math.min(canvas.width, canvas.height); cx.drawImage(canvas, (canvas.width - s) / 2, (canvas.height - s) / 2, s, s, 0, 0, target.width, target.height);
    scene.remove(b.group); b.dispose(); scene.add(keep.group); orbit = o; place();
  }
  $('mutants').addEventListener('click', () => {
    $('thumbs').innerHTML = '';
    for (let i = 0; i < 12; i++) { const g = L.mutate(genes, .12 + i * .035, Math.floor(Math.random() * 1e6)), c = document.createElement('canvas'); c.width = c.height = 160; $('thumbs').appendChild(c); shot(g, c); c.addEventListener('click', () => set(g)); }
  });
  // ---- view ----
  const views = { top: { yaw: .0001, pitch: 1.5705, dist: 2.1 }, three: { yaw: .5, pitch: .95, dist: 2.3 }, front: { yaw: .0001, pitch: .22, dist: 2 }, side: { yaw: 1.5708, pitch: .12, dist: 2 } };
  const base = { top: 2.1, three: 2.3, front: 2, side: 2 };
  $('bar').addEventListener('click', e => { const v = views[e.target.dataset.view]; if (v) orbit = { ...v }; });
  $('walk').addEventListener('click', e => { walking = !walking; e.target.classList.toggle('on', walking); });
  $('bg').addEventListener('click', () => { ground = (ground + 1) % grounds.length; scene.background.set(grounds[ground]); });
  let drag = null;
  canvas.addEventListener('pointerdown', e => { drag = [e.clientX, e.clientY]; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', e => { if (!drag) return; orbit.yaw += (e.clientX - drag[0]) * .008; orbit.pitch = Math.min(1.5705, Math.max(.05, orbit.pitch + (e.clientY - drag[1]) * .008)); drag = [e.clientX, e.clientY]; });
  canvas.addEventListener('pointerup', () => { drag = null; });
  canvas.addEventListener('wheel', e => { e.preventDefault(); orbit.dist = Math.min(6, Math.max(.6, orbit.dist * (1 + Math.sign(e.deltaY) * .08))); }, { passive: false });
  // ---- reference picture ----
  const showRef = file => { if (!file || !file.type.startsWith('image/')) return; const img = $('ref'); img.src = URL.createObjectURL(file); img.style.display = 'block'; };
  $('file').addEventListener('change', e => showRef(e.target.files[0]));
  addEventListener('dragover', e => e.preventDefault());
  addEventListener('drop', e => { e.preventDefault(); showRef(e.dataTransfer.files[0]); });
  // ---- keeping ----
  const shelf = () => { $('library').innerHTML = Object.keys(library).map(n => '<button data-n="' + n.replace(/"/g, '') + '">' + n.replace(/</g, '') + '</button>').join(''); };
  $('library').addEventListener('click', e => { const g = library[e.target.dataset.n]; if (g) { set(g); $('name').value = e.target.dataset.n; } });
  $('save').addEventListener('click', () => { const n = $('name').value.trim(); if (!n) return; library[n] = { ...genes }; localStorage.setItem('hush-lab-crabs', JSON.stringify(library)); shelf(); });
  $('download').addEventListener('click', () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(library, null, 1)], { type: 'application/json' })); a.download = 'creatures.json'; a.click(); });
  $('copy').addEventListener('click', () => navigator.clipboard?.writeText(JSON.stringify(genes)));
  $('load').addEventListener('click', () => { try { set(JSON.parse($('json').value)); } catch (err) { alert('That is not a set of genes.'); } });
  shelf(); set(genes); resize();
  if (new URLSearchParams(location.search).get('kind')) set(Object.values(L.kinds[new URLSearchParams(location.search).get('kind')].presets)[0]);
  let last = performance.now();
  (function frame() {
    const now = performance.now(), dt = Math.min(.05, (now - last) / 1000); last = now;
    place(); if (body) body.update(dt, { walk: walking ? .35 : 0, time: now / 1000 });
    renderer.render(scene, cam); requestAnimationFrame(frame);
  })();
  globalThis.__studio = { set, get genes() { return genes; }, view: n => { orbit = { ...views[n] }; } };
})();`;
const page = '<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Hushwater Creature Studio</title><style>' + css + '</style></head><body>' + html +
  '<script>' + [three, lab, studio].join('\n;\n').replace(/<\/script/g, '<\\/script') + '</script></body></html>';
fs.writeFileSync(path.join(root, 'CreatureStudio.html'), page);
console.log('CreatureStudio.html', (page.length / 1e6).toFixed(1), 'MB');
