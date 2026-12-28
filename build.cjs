// PROTOTYPE - NOT FOR PRODUCTION
// Question: Can a luminous world and unreachable creatures make quiet fishing enticing?
// Date: 2026-12-07

const fs = require('node:fs');
const path = require('node:path');

const text = name => fs.readFileSync(path.join(__dirname, 'src', name), 'utf8');
const artDir = path.join(__dirname, 'assets');
// The game carries a re-encoded copy of the film (VP9, about a quarter of the size). assets/opening.mp4 is the master.
const opening = fs.readFileSync(path.join(artDir, 'opening.webm')).toString('base64');
const types = {jpg:'jpeg', png:'png', webp:'webp'};
function imageFiles(dir, prefix = '') {
  return fs.readdirSync(dir, {withFileTypes:true})
    .filter(file => file.isFile() && types[path.extname(file.name).slice(1)])
    .map(({name}) => {
      const ext = path.extname(name);
      const key = prefix + path.basename(name,ext);
      const content = fs.readFileSync(path.join(dir,name));
      return [key,`data:image/${types[ext.slice(1)]};base64,${content.toString('base64')}`];
    });
}
// Posters supply 3D palettes and journal art. Swim atlases belong to the separate field guide.
const images = Object.fromEntries([...imageFiles(artDir), ...imageFiles(path.join(artDir,'creatures'))]);
// Keep the downloadable game self-contained. The local host can serve the same portraits individually.
const portraits = path.join(artDir, 'portraits');
const gallery = Object.fromEntries(imageFiles(portraits));
const colors = JSON.parse(fs.readFileSync(path.join(portraits, 'palettes.json'), 'utf8'));
for (const id of Object.keys(colors)) if (!gallery[id]) throw new Error('Missing portrait for ' + id);
require('./src/creature-catalog.js');
const ids = Object.keys(globalThis.HushCreatureCatalog);
if(ids.length!==50 || ids.some(id=>!images[id]))throw new Error("Missing creature palette source");
const three = fs.readFileSync(path.join(__dirname,'vendor','three.min.js'),'utf8');
// Creatures edited in CreatureStudio.html and saved to lab/creatures.json replace the species of the same id.
const labFile = path.join(__dirname,'lab','creatures.json');
const labGenes = fs.existsSync(labFile) ? JSON.stringify(JSON.parse(fs.readFileSync(labFile,'utf8'))) : '{}';
const simulation = require('./tools/simulation-files.cjs');
const game = three + '\n' + [
  ...simulation,
  'strokes3d.js', 'scenery3d.js', 'creaturelab.js', 'creatures3d.js', 'lairs3d.js',
  'bosses3d.js', 'bosses3d-b.js', 'bosses3d-c.js', 'bosses3d-d.js', 'ships3d.js',
  'tackle3d.js', 'arms3d.js', 'hero3d.js', 'frogengine.js', 'folk3d.js', 'trader3d.js', 'dread3d.js', 'ambush3d.js', 'odd3d.js', 'deep3d.js', 'realms3d.js',
  'bossicons.js', 'bossicons-d.js', 'render-pools.js', 'render3d.js',
  'workshop.js', 'cartography.js', 'chart.js', 'hud.js', 'radar.js', 'stage.js', 'play.js', 'yard.js', 'music.js', 'intro.js', 'title.js', 'helm.js', 'main.js'
].map(text).join('\n');
const shell = `<!doctype html>
<!-- PROTOTYPE - NOT FOR PRODUCTION
     Question: Can a luminous world and unreachable creatures make quiet fishing enticing?
     Date: 2026-12-07 -->
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="theme-color" content="#132e43">
<title>Wicko and the Lost Lamp</title>
<style>
html,body{margin:0;inline-size:100%;block-size:100%;overflow:hidden;background:#132f46;color:#ede5c8;color-scheme:dark;overscroll-behavior:none}
#sea-surface,#sea-scene{position:fixed;inset:0;width:100%;height:100%;display:block}
#sea-scene{touch-action:none;outline:none;cursor:crosshair}
#voyage-loading{position:fixed;z-index:2;inset:0;display:grid;place-items:center;font:26px Georgia,serif;letter-spacing:.08em;pointer-events:none}
#voyage-loading[hidden]{display:none}
${text('hud.css')}
${text('chart.css')}
${text('wick.css')}
</style>
</head>
<body>
<canvas id="sea-surface" aria-hidden="true"></canvas>
<canvas id="sea-scene" tabindex="0" aria-label="Wicko. Sail with WASD or arrows. Click open water to cast, or press Space to cast ahead. Press Q for tackle or J for the journal."></canvas>
<div id="voyage-loading" role="status">Launching Wicko…</div>
${text('hud.html')}
<script>globalThis.HushAssets = ${JSON.stringify(images)};\nglobalThis.HushOpening = "data:video/webm;base64,${opening}";\nglobalThis.HushGallery = ${JSON.stringify(gallery)};\nglobalThis.HushPalette = ${JSON.stringify(colors)};\nglobalThis.HushLabGenes = ${labGenes};\n${game.replace(/<\/script/gi,'<\\/script')}\n</script>
</body>
</html>`;
const target = path.join(__dirname, 'Hushwater.html');
fs.writeFileSync(target, shell);
console.log(`${target} (${(Buffer.byteLength(shell) / 1024).toFixed(0)} kB)`);
