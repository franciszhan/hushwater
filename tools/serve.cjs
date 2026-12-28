// Local playtest server. Keep the offline build intact, but load the opening and HUD portraits on demand.
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const {gzipSync} = require('node:zlib');
const file = path.resolve(__dirname, '../Hushwater.html');

const film = path.resolve(__dirname, '../assets/opening.webm');

// Browsers use byte ranges for seeking, including Space to advance one shot.
function serveFilm(req, res) {
  fs.stat(film, (err, stat) => {
    if (err) return res.writeHead(404).end();
    const size = stat.size;
    const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');
    let start = 0, end = size - 1;
    if (range) {
      if (range[1]) {
        start = Number(range[1]);
        if (range[2]) end = Math.min(end, Number(range[2]));
      } else {
        start = Math.max(0, size - Number(range[2]));
      }
      if (start > end) return res.writeHead(416, {'Content-Range': 'bytes */' + size}).end();
      res.setHeader('Content-Range', 'bytes ' + start + '-' + end + '/' + size);
    }
    res.writeHead(range ? 206 : 200, {
      'Content-Type': 'video/webm', 'Accept-Ranges': 'bytes',
      'Content-Length': end - start + 1, 'Cache-Control': 'no-cache'
    });
    if (req.method === 'HEAD') return res.end();
    const stream = fs.createReadStream(film, {start, end});
    stream.on('error', () => res.destroy());
    res.on('close', () => stream.destroy());
    stream.pipe(res);
  });
}

let cache;
function currentBuild() {
  const stamp = fs.statSync(file).mtimeMs;
  if (cache?.stamp === stamp) return cache;
  const images = new Map();
  const html = fs.readFileSync(file, 'utf8')
    .replace(/^globalThis\.HushOpening = .*;$/m, 'globalThis.HushOpening = "assets/opening.webm";')
    .replace(/^globalThis\.HushGallery = (.+);$/m, (_, raw) => {
      const gallery = JSON.parse(raw);
      for (const [id, image] of Object.entries(gallery)) {
        if (!image.startsWith('data:image/webp;base64,')) continue;
        const url = '/assets/portraits/' + encodeURIComponent(id) + '.webp';
        images.set(url, Buffer.from(image.split(',')[1], 'base64'));
        gallery[id] = url + '?v=' + stamp;
      }
      return 'globalThis.HushGallery = ' + JSON.stringify(gallery) + ';';
    });
  const page = Buffer.from(html);
  cache = {stamp, images, page, gzip: gzipSync(page, {level: 3})};
  return cache;
}

function serve(req, res) {
  const route = req.url.split('?')[0];
  if (route === '/assets/opening.webm') return serveFilm(req, res);
  const build = currentBuild();
  let data;
  if (build.images.has(route)) {
    data = build.images.get(route);
    res.setHeader('Content-Type', 'image/webp');
    res.setHeader('Cache-Control', 'private, max-age=86400');
  } else if (['/', '/index.html', '/voyage', '/Hushwater.html'].includes(route)) {
    const compressed = /\bgzip\b/.test(req.headers['accept-encoding'] || '');
    data = compressed ? build.gzip : build.page;
    if (compressed) res.setHeader('Content-Encoding', 'gzip');
    res.setHeader('Vary', 'Accept-Encoding');
    res.setHeader('Content-Type', 'text/html;charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
  } else {
    res.writeHead(404).end();
    return;
  }
  res.setHeader('Content-Length', data.length);
  res.end(req.method === 'HEAD' ? undefined : data);
}

module.exports = serve;
if (require.main === module) {
  const port = Number(process.env.PORT || 8765);
  http.createServer(serve).listen(port, '127.0.0.1', () => console.log('http://127.0.0.1:' + port + '/'));
}
