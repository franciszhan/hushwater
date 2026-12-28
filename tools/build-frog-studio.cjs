// Builds FrogStudio.html: every breed of the Frog Engine side by side, in any pose, from the side, the front, above or the
// game's own camera. Offline. `node tools/build-frog-studio.cjs`
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), read = f => fs.readFileSync(path.join(root, f), 'utf8');
const page = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>Frog Studio</title>
<style>body{margin:0;background:#1c2a20;color:#eef2e6;font:13px system-ui,sans-serif}header{display:flex;gap:14px;align-items:center;padding:8px 14px;flex-wrap:wrap}b{letter-spacing:.2em;text-transform:uppercase}select,input,button{font:inherit}#stage{position:relative}#names{position:absolute;inset:0;pointer-events:none}#names span{position:absolute;transform:translateX(-50%);text-align:center;text-shadow:0 1px 2px #000;white-space:nowrap}canvas{display:block}</style></head>
<body><header><b>Frog Studio</b>
<label>Doing <select id="mood"></select></label><label>Seen from <select id="view"><option value="game">the game camera</option><option value="side">the side</option><option value="front">the front</option><option value="top">above</option></select></label>
<label>Breed <select id="breed"><option value="">all of them</option></select></label>
<label>Moment <input id="t" type="range" min="0" max="1" step="0.01" value="0.4"></label><label><input id="play" type="checkbox" checked> play</label><button id="strip">frame strip of this move</button></header>
<div id="stage"><div id="names"></div></div>
<script>${read('vendor/three.min.js').replace(/<\/script/gi, '<\\/script')}</script>
<script>${read('src/frogengine.js').replace(/<\/script/gi, '<\\/script')}</script>
<script>
const T = window.THREE, $ = id => document.getElementById(id);
const MOODS = { sit: 'sitting', crouch: 'crouching', leap: 'leaping', board: 'winding up (chop)', strike: 'striking (chop)', kickboard: 'winding up (kick)', kickstrike: 'kicking', aim: 'taking aim', fire: 'letting fly', lash: 'tongue', caught: 'caught', swim: 'swimming, both legs', paddle: 'paddling, one leg then the other', float: 'floating' };
for (const [v, n] of Object.entries(MOODS)) $('mood').add(new Option(n, v));
const ids = Object.keys(HushFrogs.breeds);
for (const id of ids) $('breed').add(new Option(HushFrogs.breeds[id].name, id));
const renderer = new T.WebGLRenderer({ antialias: true }); $('stage').prepend(renderer.domElement);
let scene, frogs = [], cam, mode = '';
function make(strip) {
  if (scene) for (const f of frogs) f.model.dispose();
  scene = new T.Scene(); scene.background = new T.Color('#86a870');
  scene.add(new T.HemisphereLight('#e8f4ff', '#4a5a30', 1.35));
  const sun = new T.DirectionalLight('#ffe8c0', 1.7); sun.position.set(-1, 2, 1); scene.add(sun);
  const only = $('breed').value, list = strip ? Array(12).fill(only || ids[0]) : only ? [only] : ids;
  const cols = list.length === 1 ? 1 : list.length <= 12 ? 4 : 5, rows = Math.ceil(list.length / cols);
  const cell = list.length === 1 ? 7 : 6.4, W = innerWidth, H = innerHeight - 50;
  renderer.setSize(W, H); renderer.setPixelRatio(devicePixelRatio);
  let w = cols * cell / 2, h = w * H / W;
  if (h < rows * cell * .42) { h = rows * cell * .42; w = h * W / H; }
  cam = new T.OrthographicCamera(-w, w, h, -h, .1, 400);
  const view = $('view').value;
  const off = { game: [0, 12, 10], side: [0, .6, 20], front: [20, 1, 0], top: [0, 20, .01] }[view];
  const rowGap = view === 'side' || view === 'front' ? cell * .62 : cell * .8;
  $('names').innerHTML = ''; frogs = [];
  list.forEach((id, i) => {
    const cx = (i % cols - (cols - 1) / 2) * cell, cy = ((rows - 1) / 2 - Math.floor(i / cols)) * rowGap;
    const model = HushFrogs.build(T, { seed: 7 + i, size: 1 / .34, breed: id });
    const hold = new T.Group(); hold.add(model.group); scene.add(hold);
    frogs.push({ model, hold, cx, cy, i, id, strip });
    const tag = document.createElement('span'), B = HushFrogs.breeds[id];
    tag.innerHTML = strip ? (i / 11).toFixed(2) : '<strong>' + B.name + '</strong><br>' + B.frog + ' · ' + B.school;
    $('names').append(tag); frogs[i].tag = tag;
  });
  // the camera looks level at the middle; rows are stacked along the screen's own up
  cam.position.set(...off); cam.up.set(0, view === 'top' ? 0 : 1, view === 'top' ? -1 : 0); cam.lookAt(0, 0, 0); cam.updateMatrixWorld();
  const right = new T.Vector3().setFromMatrixColumn(cam.matrixWorld, 0), up = new T.Vector3().setFromMatrixColumn(cam.matrixWorld, 1);
  for (const f of frogs) {
    f.hold.position.copy(right).multiplyScalar(f.cx).addScaledVector(up, f.cy - .9);
    const p = right.clone().multiplyScalar(f.cx).addScaledVector(up, f.cy - 1.3).project(cam);
    f.tag.style.left = (p.x + 1) / 2 * W + 'px'; f.tag.style.top = (1 - p.y) / 2 * H + 'px';
  }
  mode = strip ? 'strip' : 'grid';
}
function state(f, k) {
  const choice = $('mood').value, kick = choice.startsWith('kick'), mood = kick ? choice.slice(4) : choice;
  const wet = /^(swim|paddle|float)$/.test(choice);
  const heading = { game: Math.PI / 2 - .6, side: 0, front: 0, top: 0 }[$('view').value];
  const arc = mood === 'leap' ? Math.sin(Math.PI * k) * 1.3 : 0;
  return { x: 0, y: 0, z: arc - 2, mood, t: 1 - k, dur: 1, heading, face: heading, from: [0, 0], hp: 3, maxHp: 3, seat: 1, move: kick ? 'kick' : 'chop', pal: 1, ...(wet ? { mood: 'swim', stroke: k % 1, haste: choice === 'swim' ? 1 : 0, still: choice === 'float' ? 1 : 0 } : null) };
}
let clock = 0, last = performance.now();
function tick(now) {
  requestAnimationFrame(tick);
  const dt = Math.min(.05, (now - last) / 1000); last = now; clock += dt;
  if (mode === 'grid') {
    const k = $('play').checked ? (clock * .6) % 1 : +$('t').value;
    for (const f of frogs) f.model.update(dt, state(f, k), clock);
    renderer.render(scene, cam);
  }
}
function strip() {
  make(true);
  for (const f of frogs) { const k = f.i / 11; let s = 0; for (let j = 0; j <= 30; j++) f.model.update(.033, state(f, k * j / 30), 2.3 + j * .001); }
  renderer.render(scene, cam);
}
for (const id of ['view', 'breed']) $(id).onchange = () => make(false);
$('mood').onchange = () => { if (mode === 'strip') make(false); };
$('strip').onclick = strip;
window.studio = { make, strip, set(o) { for (const [k, v] of Object.entries(o)) { if (k === 'play') $(k).checked = v; else $(k).value = v; } make(false); } };
make(false); requestAnimationFrame(tick);
</script></body></html>`;
fs.writeFileSync(path.join(root, 'FrogStudio.html'), page);
console.log('FrogStudio.html', Math.round(page.length / 1024) + ' kB');
