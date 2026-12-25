// PROTOTYPE - NOT FOR PRODUCTION
// Question: Can a luminous world and unreachable creatures make quiet fishing enticing?
// Date: 2026-12-07

const fs = require('node:fs');
const path = require('node:path');

const text = name => fs.readFileSync(path.join(__dirname, 'src', name), 'utf8');
const artDir = path.join(__dirname, 'assets');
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
const motionDir = path.join(artDir,'motion');
const creatureDir = path.join(artDir,'creatures');
const reefImages = ['reef-bank','reef-chalk','reef-kelp','reef-stone'];
const images = Object.fromEntries([
  ...imageFiles(artDir),
  ...imageFiles(creatureDir),
  ...imageFiles(motionDir,'motion-'),
]);
for (const key of ['calm','water','skiff','cliff','cay','cairnback','drowncoil','mossback','lanternnewt','lilyray','ribbonscale','reeffry',...reefImages]) {
  if (!images[key]) throw new Error(`Missing ${key} art`);
}
require('./src/creature-catalog.js');
const ids = Object.keys(globalThis.HushCreatureCatalog);
const motion = JSON.parse(fs.readFileSync(path.join(motionDir,'index.json'),'utf8'));
if (ids.length !== 50) throw new Error(`Expected 50 new creature species, found ${ids.length}`);
for (const id of ids) {
  if (!images[id] || !images[`motion-${id}`] || !motion[id]) throw new Error(`Missing poster or swim atlas for ${id}`);
}
const three = fs.readFileSync(path.join(__dirname,'vendor','three.min.js'),'utf8');
// Creatures edited in CreatureStudio.html and saved to lab/creatures.json replace the species of the same id.
const labFile = path.join(__dirname,'lab','creatures.json');
const labGenes = fs.existsSync(labFile) ? JSON.stringify(JSON.parse(fs.readFileSync(labFile,'utf8'))) : '{}';
const game = three + '\n' + ['creature-catalog.js','legends.js','bestiary.js','boats.js','world.js','strokes3d.js','scenery3d.js','creaturelab.js','creatures3d.js','lairs3d.js','bosses3d.js','bosses3d-c.js','ships3d.js','hero3d.js','folk3d.js','trader3d.js','dread3d.js','bossicons.js','render3d.js','hud.js','radar.js','stage.js','music.js','main.js'].map(text).join('\n');
const shell = `<!doctype html>
<!-- PROTOTYPE - NOT FOR PRODUCTION
     Question: Can a luminous world and unreachable creatures make quiet fishing enticing?
     Date: 2026-12-07 -->
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="theme-color" content="#132e43">
<title>Hushwater</title>
<style>
html,body{margin:0;inline-size:100%;block-size:100%;overflow:hidden;background:#132f46;color:#ede5c8;color-scheme:dark;overscroll-behavior:none}
#sea-surface,#sea-scene{position:fixed;inset:0;width:100%;height:100%;display:block}
#sea-scene{touch-action:none;outline:none;cursor:crosshair}
#voyage-loading{position:fixed;z-index:2;inset:0;display:grid;place-items:center;font:26px Georgia,serif;letter-spacing:.08em;pointer-events:none}
#voyage-loading[hidden]{display:none}
${text('hud.css')}
</style>
</head>
<body>
<canvas id="sea-surface" aria-hidden="true"></canvas>
<canvas id="sea-scene" tabindex="0" aria-label="Hushwater. Sail with WASD or arrows. Click ripples to fish, or press Space to cast ahead. Press Q for tackle or J for the journal."></canvas>
<div id="voyage-loading" role="status">Launching Hushwater…</div>
${text('hud.html')}
<script>globalThis.HushAssets = ${JSON.stringify(images)};\nglobalThis.HushLabGenes = ${labGenes};\nglobalThis.HushMotion = ${JSON.stringify(motion)};\n${game.replace(/<\/script/gi,'<\\/script')}\n</script>
</body>
</html>`;
const target = path.join(__dirname, 'Hushwater.html');
fs.writeFileSync(target, shell);
console.log(`${target} (${(Buffer.byteLength(shell) / 1024).toFixed(0)} kB)`);
