const fs = require('node:fs');
const path = require('node:path');

require('./src/creature-catalog.js');

const artDir = path.join(__dirname,'assets');
const clips = JSON.parse(fs.readFileSync(path.join(artDir,'motion','index.json'),'utf8'));
const waters = {
  shelf: {label:'Sunwash Shelf', short:'Shelf',tone:'#98b7ae'},
  kelp: {label:'Kelpwater',short:'Kelp',tone:'#b6c28a'},
  shoal: {label:'Chalk Shoals',short:'Shoals',tone:'#d9bf9f'},
  current: {label:'Ravel Current',short:'Current',tone:'#9bbbd4'},
  trench: {label:'Blackglass Trench',short:'Trench',tone:'#b1a8cc'},
};
const baitNames = {none:'Bare hook',worm:'Sea Worm',shrimp:'Reef Shrimp',glow:'Glow Slug'};

function embedded(file, type) {
  return `data:image/${type};base64,${fs.readFileSync(file).toString('base64')}`;
}

const creatures = Object.entries(globalThis.HushCreatureCatalog).map(([id,species]) => {
  const zone = species.water[0];
  const depth = species.depth < .35 ? 'Near the surface' : species.depth < .65 ? 'Midwater' : 'Deep water';
  return {id,zone,depth,name:species.name,rarity:species.rarity,description:species.description,
    bait:baitNames[species.bait],companion:species.companion,
    art:embedded(path.join(artDir,'creatures',`${id}.webp`),'webp'),
    atlas:embedded(path.join(artDir,'motion',`${id}.webp`),'webp'),motion:clips[id]};
});
if (creatures.length !== 50 || creatures.some(creature => !creature.motion)) throw new Error('The field guide requires all 50 creatures and swim clips');

const page = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="theme-color" content="#132e37">
<title>Hushwater Field Guide</title>
<style>
:root{color-scheme:dark;--paper:#eee7cc;--sub:#aebcb4;--line:#8faca044;--gold:#d6bc8b;--ink:#142b30;font-family:system-ui,sans-serif;background:#132a31;color:var(--paper)}
*{box-sizing:border-box}body{margin:0;min-height:100vh;background:linear-gradient(140deg,#1e3b40 0,#122a31 36%,#101f2b 100%)}
button,input{font:inherit;color:inherit}button{cursor:pointer}button:focus-visible,input:focus-visible{outline:2px solid #e6c998;outline-offset:3px}
.shell{width:min(1280px,calc(100% - 64px));margin:auto}.mast{display:flex;justify-content:space-between;gap:24px;align-items:center;padding:26px 0 19px;border-bottom:1px solid var(--line)}
.brand{font:600 .88rem/1.4 Georgia,serif;letter-spacing:.32em;color:var(--gold)}.mast span:last-child{font-size:.75rem;color:var(--sub)}
.heading{padding:40px 0 22px;display:flex;justify-content:space-between;align-items:end;gap:28px}h1,h2{font-family:Georgia,serif;font-weight:500;letter-spacing:-.025em;margin:0}h1{font-size:clamp(2.75rem,5vw,4.65rem);line-height:.95}
.heading p{color:var(--sub);margin:13px 0 0;line-height:1.5}.search{display:grid;gap:6px;min-width:min(100%,245px);color:var(--sub);font-size:.75rem;letter-spacing:.015em}
.search input{padding:10px 12px;border:1px solid var(--line);border-radius:4px;background:#13282c;color:var(--paper);width:100%;height:41px;font-size:.84rem}.search input::placeholder{color:#9aaca5}
nav{display:flex;flex-wrap:wrap;gap:7px;padding:0 0 16px}.region{border:1px solid var(--line);background:#183336;padding:8px 13px;border-radius:4px;color:#c4d1c7;font-size:.79rem}.region:hover{background:#27484a}.region[aria-pressed=true]{background:#455348;border-color:#c7b084;color:#fff1ce}.region::before{content:'';display:inline-block;width:6px;height:6px;margin-right:8px;background:var(--zone);transform:rotate(45deg);vertical-align:2px}
main{padding-bottom:45px}.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(177px,1fr));gap:14px}.creature{color:var(--paper);border:1px solid var(--line);border-radius:5px;background:#183538;min-width:0;padding:0;display:grid;text-align:left;overflow:hidden;transition:border-color .18s ease,background .18s ease}.creature:hover{border-color:var(--zone);background:#244448}.portrait{height:139px;width:100%;background:radial-gradient(ellipse at 53% 49%,color-mix(in srgb,var(--zone) 19%,#254451),#132a32 80%);display:grid;place-items:center;overflow:hidden;border-bottom:1px solid var(--line)}
.portrait img{display:block;object-fit:contain;width:83%;height:106px;filter:drop-shadow(0 5px 5px #0b182b7a);transition:transform .2s ease}.creature:hover img{transform:scale(1.05)}
.card-copy{padding:12px 13px;display:grid;gap:4px}.card-copy strong{font:500 1.12rem/1.1 Georgia,serif}.card-copy small{font-size:.72rem;color:var(--zone);line-height:1.4}.empty{color:var(--sub);margin:34px 0}.empty[hidden]{display:none}
dialog{width:min(835px,calc(100vw - 28px));padding:0;max-height:calc(100vh - 24px);overflow:auto;border:1px solid #b7ad786e;border-radius:7px;background:#193139;color:var(--paper);box-shadow:0 20px 60px #050d15a0}dialog::backdrop{background:#08171bbf}.detail{display:grid;grid-template-columns:1.15fr 1fr;min-height:365px}.specimen{display:grid;justify-items:center;align-items:center;background:radial-gradient(ellipse at 50% 46%,color-mix(in srgb,var(--zone) 22%,#28404b),#12272f 77%);padding:26px 22px 18px;gap:14px}.specimen canvas{width:100%;height:auto;max-width:472px;aspect-ratio:25/19}.playback,.close{border:1px solid var(--line);border-radius:4px;background:#173038;padding:8px 13px;color:var(--paper);font-size:.8rem}.playback:hover,.close:hover{background:#2e4d50}.detail-copy{position:relative;padding:40px 25px 24px}.detail-copy h2{font-size:clamp(1.75rem,4vw,2.75rem);line-height:1.05}.detail-copy p{color:#d5ddd0;line-height:1.6;margin:14px 0}.detail-copy .water{margin:0 0 9px;max-width:80%;font-size:.75rem;color:var(--zone)}.close{position:absolute;top:11px;right:11px;width:37px;height:37px;padding:0;font-size:1.2rem}.detail-copy dl{display:grid;grid-template-columns:max-content 1fr;gap:9px 16px;font-size:.8rem;border-top:1px solid var(--line);margin:18px 0 0;padding:16px 0 0}.detail-copy dt{color:var(--sub)}.detail-copy dd{margin:0}
@media(max-width:640px){.shell{width:calc(100% - 28px)}.heading{display:grid;gap:18px;padding-top:28px}.mast{padding-top:16px}.grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:9px}.portrait{height:112px}.portrait img{height:89px}.detail{grid-template-columns:1fr}.specimen{padding-top:22px}.specimen canvas{max-width:260px}.detail-copy{padding:26px 20px 20px}.close{top:8px;right:8px}.card-copy{padding:10px}.card-copy strong{font-size:1rem}}@media(prefers-reduced-motion:reduce){*{transition:none!important}}
</style>
</head>
<body>
<div class="shell">
  <header class="mast"><span class="brand">HUSHWATER</span><span>50 new creatures</span></header>
  <section class="heading" aria-label="Search the collection">
    <div><h1>Field guide</h1><p>Select a creature to see its swim cycle.</p></div>
    <label class="search">Find a creature<input id="search" type="search" placeholder="Search by name"></label>
  </section>
  <nav id="regions" aria-label="Habitats"></nav>
  <main><div class="grid" id="grid" aria-label="Creatures"></div><p class="empty" id="empty" hidden>No creatures found.</p></main>
</div>
<dialog id="record" aria-labelledby="record-name">
  <div class="detail">
    <div class="specimen"><canvas id="swim" width="500" height="380" role="img" aria-label="Swimming creature"></canvas><button class="playback" id="playback" type="button">Pause swim</button></div>
    <section class="detail-copy"><button class="close" id="dismiss" type="button" aria-label="Close creature record" autofocus>×</button><p class="water" id="record-water"></p><h2 id="record-name"></h2><p id="record-description"></p><dl id="record-facts"></dl></section>
  </div>
</dialog>
<script>
const specimens = ${JSON.stringify(creatures).replace(/<\/script/gi,'<\\/script')};
const waters = ${JSON.stringify(waters)};
const el = id => document.getElementById(id);
const regions = el('regions');
const grid = el('grid');
const dialog = el('record');
const preview = el('swim');
const painter = preview.getContext('2d');
const motionPref = matchMedia('(prefers-reduced-motion: reduce)');
let habitat = 'all';
let focusCard;
let active;
let still;
let atlas;
let elapsed = 0;
let lastTick = null;
let running = !motionPref.matches;
let drawRequest = 0;
const cards = [];

for (const [id,water] of Object.entries({all:{short:'All waters',tone:'#d8c695'},...waters})) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'region';
  button.dataset.region = id;
  button.style.setProperty('--zone',water.tone);
  button.textContent = water.short;
  button.setAttribute('aria-pressed',String(id === habitat));
  button.onclick = () => {
    habitat = id;
    for (const choice of regions.children) choice.setAttribute('aria-pressed',String(choice === button));
    filter();
  };
  regions.append(button);
}

for (const specimen of specimens) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'creature';
  button.style.setProperty('--zone',waters[specimen.zone].tone);
  const portrait = document.createElement('span');
  portrait.className = 'portrait';
  const sprite = new Image();
  sprite.src = specimen.art;
  sprite.alt = '';
  sprite.loading = 'lazy';
  portrait.append(sprite);
  const title = document.createElement('span');
  title.className = 'card-copy';
  const name = document.createElement('strong');
  name.textContent = specimen.name;
  const location = document.createElement('small');
  location.textContent = waters[specimen.zone].label;
  title.append(name,location);
  button.append(portrait,title);
  button.onclick = () => openRecord(specimen,button);
  grid.append(button);
  cards.push({specimen,button});
}

function filter() {
  const query = el('search').value.trim().toLowerCase();
  let found = 0;
  for (const {specimen,button} of cards) {
    const visible = (habitat === 'all' || habitat === specimen.zone) && specimen.name.toLowerCase().includes(query);
    button.hidden = !visible;
    button.style.display = visible ? '' : 'none';
    if (visible) found++;
  }
  el('empty').hidden = found !== 0;
}

function openRecord(specimen,button) {
  focusCard = button;
  active = specimen;
  atlas = new Image();
  still = new Image();
  atlas.src = specimen.atlas;
  still.src = specimen.art;
  elapsed = 0;
  lastTick = null;
  el('record').style.setProperty('--zone',waters[specimen.zone].tone);
  el('record-name').textContent = specimen.name;
  el('record-water').textContent = waters[specimen.zone].label + '  ·  ' + specimen.rarity;
  el('record-description').textContent = specimen.description;
  preview.setAttribute('aria-label',specimen.name + ' swimming');
  const facts = [['Depth',specimen.depth],['Bait',specimen.bait]];
  if (specimen.companion) facts.push(['Companion',specimen.companion]);
  const list = el('record-facts');
  list.replaceChildren();
  for (const [label,value] of facts) {
    const dt = document.createElement('dt');
    const dd = document.createElement('dd');
    dt.textContent = label;
    dd.textContent = value;
    list.append(dt,dd);
  }
  el('playback').textContent = running ? 'Pause swim' : 'Play swim';
  dialog.showModal();
  cancelAnimationFrame(drawRequest);
  drawRequest = requestAnimationFrame(draw);
}

function draw(now) {
  if (!dialog.open || !active) return;
  if (running && lastTick !== null) elapsed += Math.min(160,now-lastTick);
  lastTick = now;
  painter.clearRect(0,0,preview.width,preview.height);
  const data = active.motion;
  if (atlas.complete && atlas.naturalWidth) {
    const [w,h] = data.cellSize;
    const total = data.durationsMs.reduce((sum,ms) => sum+ms,0);
    let time = elapsed % total;
    const index = data.durationsMs.findIndex(duration => (time -= duration) < 0);
    const x = (index % data.columns)*w;
    const y = Math.floor(index / data.columns)*h;
    const scale = Math.min(430/w,316/h);
    painter.drawImage(atlas,x,y,w,h,preview.width/2-data.pivot[0]*scale,preview.height/2-data.pivot[1]*scale,w*scale,h*scale);
  } else if (still.complete && still.naturalWidth) {
    const scale = Math.min(400/still.width,296/still.height);
    painter.drawImage(still,(preview.width-still.width*scale)/2,(preview.height-still.height*scale)/2,still.width*scale,still.height*scale);
  }
  drawRequest = requestAnimationFrame(draw);
}

el('search').addEventListener('input',filter);
el('playback').onclick = () => {
  running = !running;
  el('playback').textContent = running ? 'Pause swim' : 'Play swim';
};
el('dismiss').onclick = () => dialog.close();
dialog.addEventListener('close',() => {
  cancelAnimationFrame(drawRequest);
  active = null;
  focusCard?.focus({preventScroll:true});
});
</script>
</body>
</html>`;

const destination = path.resolve(process.argv[2] || path.join(__dirname,'Hushwater-field-guide.html'));
fs.writeFileSync(destination,page);
console.log(`Field guide with ${creatures.length} swimming creatures at ${destination}`);
