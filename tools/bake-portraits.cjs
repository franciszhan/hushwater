// Run with Playwright and its Chromium browser available, after building Hushwater.html.
// Use the actual offline game's modelling, lighting, camera and PNG export paths.
const fs = require('node:fs');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const sharp = require('sharp');
const {chromium} = require('playwright');

async function bake() {
  const file = path.resolve(__dirname, '../Hushwater.html');
  const output = path.resolve(__dirname, '../assets/portraits');
  const html = fs.readFileSync(file, 'utf8')
    .replace(/globalThis.HushGallery = .*;\n/, '')
    .replace(/globalThis.HushPalette = .*;\n/, '')
    .replace('return { ready, resize, draw, point, event, view, touchesIsland,',
      'return { shootAnimal, loadImage, menagerie, art, palettes, ready, resize, draw, point, event, view, touchesIsland,');
  const browser = await chromium.launch({executablePath: process.env.CHROME_BIN || undefined,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']});
  try {
    const page = await browser.newPage({viewport: {width: 640, height: 360}});
    page.on('pageerror', e => console.error(e.message));
    await page.addInitScript(() => {
      localStorage.setItem('hushwater-intro', '1');
      localStorage.setItem('hushwater-v1-progress', JSON.stringify({seed:4, version:1, rev:2}));
      window.requestAnimationFrame = () => 0;
    });
    await page.route('**/Hushwater.html*', route => route.fulfill({contentType: 'text/html', body: html}));
    await page.goto(pathToFileURL(file).href + '?verify', {timeout: 120000});
    await page.waitForSelector('html[data-ready=true]', {timeout: 120000});
    const ids = await page.evaluate(() => Object.keys(HushAssets).filter(id =>
      HushWorld.species[id] && !HushBosses.has(id) && HushAssets[id].startsWith('data:image/png')));
    if (!ids.length) throw new Error('No generated creatures in the current build');
    const colors = {};
    fs.mkdirSync(output, {recursive:true});
    for (const id of ids) {
      const {picture, palette} = await page.evaluate(async id => {
        const r = __hushwater.renderer;
        if (r.menagerie.needsArt(HushWorld.species[id])) {
          const image = r.art[id] = await r.loadImage(HushAssets[id]);
          r.palettes[id] = r.menagerie.paletteFrom(image);
        }
        return {picture:r.shootAnimal(id), palette:r.palettes[id]};
      }, id);
      if (palette) colors[id] = palette;
      if (!picture?.startsWith('data:image/png;base64,')) throw new Error('Missing portrait for ' + id);
      const png = Buffer.from(picture.split(',')[1], 'base64');
      const webp = await sharp(png).webp({lossless: true, effort: 6}).toBuffer();
      const pixels = source => sharp(source).ensureAlpha().raw().toBuffer();
      const original = await pixels(png), decoded = await pixels(webp);
      for (let i = 0; i < original.length; i++) {
        // RGB beneath entirely transparent pixels can be discarded.
        if (original[i] !== decoded[i] && (i % 4 === 3 || original[i | 3])) throw new Error('Lossy portrait ' + id);
      }
      fs.writeFileSync(path.join(output, id + '.webp'), webp);
      console.log(id);
    }
    fs.writeFileSync(path.join(output, 'palettes.json'), JSON.stringify(colors, null, 2) + '\n');
    console.log('Baked', ids.length, 'portraits and', Object.keys(colors).length, 'palettes');
  } finally { await browser.close(); }
}
bake().catch(error => {console.error(error); process.exitCode = 1;});
