// PROTOTYPE - NOT FOR PRODUCTION
// Question: Can a luminous world and unreachable creatures make quiet fishing enticing?
// Date: 2026-12-07

const fs = require('node:fs');
const path = require('node:path');

const text = name => fs.readFileSync(path.join(__dirname, 'src', name), 'utf8');
const artDir = path.join(__dirname, 'assets');
const types = {jpg:'jpeg', png:'png', webp:'webp'};
const images = Object.fromEntries(fs.readdirSync(artDir).filter(name => types[name.split('.').at(-1)]).map(name => {
  const [key, ext] = name.split('.');
  return [key, `data:image/${types[ext]};base64,${fs.readFileSync(path.join(artDir, name)).toString('base64')}`];
}));
for (const key of ['calm','water','skiff','cliff','cay','cairnback','drowncoil','mossback','lanternnewt','lilyray','lilyray-swim','ribbonscale','reeffry']) {
  if (!images[key]) throw new Error(`Missing ${key} art`);
}
const lilyraySwim = JSON.parse(fs.readFileSync(path.join(artDir, 'lilyray-swim.json'), 'utf8'));
const game = ['world.js','render.js','hud.js','main.js'].map(text).join('\n');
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
<script>globalThis.HushAssets = ${JSON.stringify(images)};\nglobalThis.HushLilyraySwim = ${JSON.stringify(lilyraySwim)};\n${game.replace(/<\/script/gi,'<\\/script')}\n</script>
</body>
</html>`;
const target = path.join(__dirname, 'Hushwater.html');
fs.writeFileSync(target, shell);
console.log(`${target} (${(Buffer.byteLength(shell) / 1024).toFixed(0)} kB)`);
