// PROTOTYPE - NOT FOR PRODUCTION
// Question: Can a luminous world and unreachable creatures make quiet fishing enticing?
// Date: 2026-12-07

(() => {
  'use strict';
  const TAU = Math.PI * 2;
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const randomAt = (x, y) => {
    const value = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
    return value - Math.floor(value);
  };
  const tints = {
    shelf: [53, 112, 124], kelp: [47, 114, 85], shoal: [109, 154, 115],
    current: [41, 74, 127], trench: [21, 34, 64]
  };
  const vertexSource = `attribute vec2 a;
    varying vec2 position;
    void main() { position = a * vec2(.5,-.5) + .5; gl_Position = vec4(a,0.,1.); }`;
  const fragmentSource = `precision highp float;
    uniform sampler2D ground, brush, zones;
    uniform vec2 size, origin, gridStart, gridSize;
    uniform float scale, time, pixelMode;
    varying vec2 position;
    vec2 mirror(vec2 p) { return 1. - abs(mod(p,2.)-1.); }
    void main() {
      vec2 screen = position * size;
      vec2 p = origin + screen / scale;
      if(pixelMode > .5) p = (floor(p / 4.) + .5) * 4.;
      float phase = time * .28;
      vec2 flow = vec2(sin(p.y*.012 + p.x*.003 + phase)*9. + sin(p.y*.028 - phase*.44)*3.,
                       cos(p.x*.009 - p.y*.004 - phase)*6.);
      vec2 uv = mirror((p + flow + vec2(698., 562.)) / vec2(1575., 1110.));
      vec3 paint = texture2D(ground,uv).rgb;
      vec3 strokes = texture2D(brush,mirror((p + flow*.40 + vec2(803.,313.)) / vec2(1270.,870.))).rgb;
      vec3 biome = texture2D(zones,(p - gridStart) / gridSize).rgb;
      vec3 base = vec3(.208,.439,.486);
      float value = dot(paint, vec3(.21,.72,.07));
      float depth = smoothstep(.11,.72,value);
      vec3 ocean = mix(paint, vec3(.078,.18,.30) + depth * vec3(.32,.48,.47), .28);
      ocean += (biome - base) * vec3(.63,.77,.76);
      ocean += (strokes.g - .37) * vec3(.075,.112,.137);
      vec2 lightPosition = (p - vec2(510., 170.)) / vec2(625., 540.);
      float light = exp(-dot(lightPosition,lightPosition)*1.5);
      float band = (p.y + p.x*.43 + 140.) / 212.;
      float topPaint = exp(-band*band);
      ocean += light * vec3(.079,.147,.138) * (.38 + paint.g*.72 + strokes.g*.44);
      ocean += smoothstep(.62,.84,strokes.g) * light * vec3(.035,.055,.044);
      ocean -= topPaint * vec3(.017,.038,.026);
      float sun = sin(p.x*.0039 + p.y*.0097 + sin(p.x*.009)*1.3 + phase*.50);
      ocean += (sun*.006 + .016) * vec3(.49,.94,1.);
      float edge = dot(position-.5,position-.5);
      ocean *= (1.04 - edge*.36);
      if(pixelMode > .5) {
        float stepped = floor(value * 8. + .25)/8.;
        vec3 shade = biome + (stepped-.48) * vec3(.63,.78,.78);
        ocean = mix(ocean, shade, .76);
        ocean = floor(clamp(ocean,0.,1.) * 31. + .5)/31.;
      }
      gl_FragColor = vec4(clamp(ocean,0.,1.), 1.);
    }`;

  function shader(gl, type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
    return shader;
  }

  function waterLayer(canvas, images) {
    const gridWidth = 52;
    const gridHeight = 42;
    const step = 76;
    const grid = new Uint8Array(gridWidth * gridHeight * 4);
    let gridX = Infinity;
    let gridY = Infinity;
    let gridWorld;
    let resolution = .87;
    let gl;
    try {
      gl = canvas.getContext('webgl', { alpha: false, antialias: false, depth: false, powerPreference: 'low-power' });
      if (!gl) return paintedWater(canvas, images);
      const adapter = gl.getExtension('WEBGL_debug_renderer_info');
      const renderer = gl.getParameter(adapter?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER);
      if (/swiftshader|llvmpipe|software|basic render/i.test(renderer)) {
        const debug = new URLSearchParams(location.search);
        if (!(debug.has('verify') && debug.has('webgl'))) throw new Error('Software WebGL adapter');
        resolution = .50;
      }
      const program = gl.createProgram();
      gl.attachShader(program, shader(gl, gl.VERTEX_SHADER, vertexSource));
      gl.attachShader(program, shader(gl, gl.FRAGMENT_SHADER, fragmentSource));
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
      gl.useProgram(program);
      const buffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      const field = gl.getAttribLocation(program, 'a');
      gl.enableVertexAttribArray(field);
      gl.vertexAttribPointer(field, 2, gl.FLOAT, false, 0, 0);
      const uniforms = Object.fromEntries(['size','origin','gridStart','gridSize','scale','time','pixelMode'].map(name => [name, gl.getUniformLocation(program, name)]));
      function texture(name, unit, image) {
        const texture = gl.createTexture();
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        if (image) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
        gl.uniform1i(gl.getUniformLocation(program, name), unit);
        return texture;
      }
      texture('ground', 0, images.calm);
      texture('brush', 1, images.water);
      const zones = texture('zones', 2);
      canvas.dataset.renderer = 'webgl';
      return (view, world, time, flat) => {
        const x = Math.floor(view.x / 456) * 456 - step * 11;
        const y = Math.floor(view.y / 456) * 456 - step * 11;
        if (gridX !== x || gridY !== y || gridWorld !== world) {
          gridX = x;
          gridY = y;
          gridWorld = world;
          let index = 0;
          for (let j = 0; j < gridHeight; j++) {
            for (let i = 0; i < gridWidth; i++) {
              const wx = x + step * (i + .5);
              const wy = y + step * (j + .5);
              const color = tints[world.biomeAt(wx, wy)] || tints.shelf;
              grid.set([...color, 255], index);
              index += 4;
            }
          }
          gl.activeTexture(gl.TEXTURE2);
          gl.bindTexture(gl.TEXTURE_2D, zones);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gridWidth, gridHeight, 0, gl.RGBA, gl.UNSIGNED_BYTE, grid);
          gl.uniform2f(uniforms.gridStart, x, y);
          gl.uniform2f(uniforms.gridSize, gridWidth * step, gridHeight * step);
        }
        const width = Math.round(view.width * view.dpr * resolution);
        const height = Math.round(view.height * view.dpr * resolution);
        if (canvas.width !== width || canvas.height !== height) {
          canvas.width = width;
          canvas.height = height;
        }
        gl.viewport(0, 0, width, height);
        gl.uniform2f(uniforms.size, view.width, view.height);
        gl.uniform2f(uniforms.origin, view.x, view.y);
        gl.uniform1f(uniforms.scale, view.scale);
        gl.uniform1f(uniforms.time, time % 300);
        gl.uniform1f(uniforms.pixelMode, flat ? 1 : 0);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      };
    } catch (error) {
      const backup = canvas.cloneNode();
      canvas.replaceWith(backup);
      return paintedWater(backup, images);
    }
  }

  function paintedWater(canvas, images) {
    canvas.dataset.renderer = 'canvas';
    const ctx = canvas.getContext('2d', { alpha: false });
    const paint = images.calm;
    const lowRes = document.createElement('canvas');
    lowRes.width = 366;
    lowRes.height = 243;
    lowRes.getContext('2d').drawImage(paint, 0, 0, lowRes.width, lowRes.height);
    const chart = document.createElement('canvas');
    chart.width = 38;
    chart.height = 32;
    const chartCtx = chart.getContext('2d');
    const area = 94;
    let chartX = Infinity;
    let chartY = Infinity;
    let chartWorld;
    return (view, world, time, flat) => {
      const targetWidth = Math.round(view.width * view.dpr);
      const targetHeight = Math.round(view.height * view.dpr);
      if (canvas.width !== targetWidth || canvas.height !== targetHeight) {
        canvas.width = targetWidth;
        canvas.height = targetHeight;
      }
      const size = 1540;
      const tall = 1020;
      const factor = view.scale * view.dpr;
      const originX = view.x + 697;
      const originY = view.y + 561 + Math.sin(time * .25) * 5;
      const x0 = Math.floor(originX / size);
      const y0 = Math.floor(originY / tall);
      ctx.setTransform(factor, 0, 0, factor, -originX * factor, -originY * factor);
      ctx.imageSmoothingEnabled = !flat;
      for (let y = y0; y * tall < originY + view.height / view.scale; y++) {
        for (let x = x0; x * size < originX + view.width / view.scale; x++) {
          ctx.save();
          ctx.translate(x * size + (x % 2 ? size : 0), y * tall + (y % 2 ? tall : 0));
          ctx.scale(x % 2 ? -1 : 1, y % 2 ? -1 : 1);
          ctx.drawImage(flat ? lowRes : paint, 0, 0, size + .6, tall + .6);
          ctx.restore();
        }
      }
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      const mapX = Math.floor(view.x / (area * 4)) * area * 4 - area * 2;
      const mapY = Math.floor(view.y / (area * 4)) * area * 4 - area * 2;
      if (chartX !== mapX || chartY !== mapY || chartWorld !== world) {
        chartX = mapX;
        chartY = mapY;
        chartWorld = world;
        for (let y = 0; y < chart.height; y++) {
          for (let x = 0; x < chart.width; x++) {
            const biome = world.biomeAt(mapX + (x + .5) * area, mapY + (y + .5) * area);
            const [r, g, b] = tints[biome] || tints.shelf;
            chartCtx.fillStyle = `rgb(${r},${g},${b})`;
            chartCtx.fillRect(x,y,1,1);
          }
        }
      }
      ctx.imageSmoothingEnabled = true;
      ctx.globalAlpha = flat ? .43 : .29;
      ctx.drawImage(chart, (chartX - view.x) * factor, (chartY - view.y) * factor,
        chart.width * area * factor, chart.height * area * factor);
      ctx.globalAlpha = 1;
      const lightX = (500 - view.x) * factor;
      const lightY = (160 - view.y) * factor;
      const light = ctx.createRadialGradient(lightX,lightY,0,lightX,lightY,715 * factor);
      light.addColorStop(0, 'rgba(155,216,190,.20)');
      light.addColorStop(1, 'rgba(155,216,190,0)');
      ctx.fillStyle = light;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    };
  }

  function loadImage(url) {
    return new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = reject;
      image.src = url;
    });
  }

  function smallSprite(image, width) {
    const sprite = document.createElement('canvas');
    sprite.width = width;
    sprite.height = Math.max(1, Math.round(image.height / image.width * width));
    const ctx = sprite.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(image, 0, 0, sprite.width, sprite.height);
    const frame = ctx.getImageData(0, 0, sprite.width, sprite.height);
    for (let i = 0; i < frame.data.length; i += 4) {
      const luma = (frame.data[i] + frame.data[i + 1] * 2 + frame.data[i + 2]) * .25;
      const light = Math.round(luma / 31) * 31 - luma;
      for (let channel = 0; channel < 3; channel++) {
        frame.data[i + channel] = Math.round((frame.data[i + channel] + light) / 10) * 10;
      }
      frame.data[i + 3] = frame.data[i + 3] > 138 ? 255 : 0;
    }
    ctx.putImageData(frame, 0, 0);
    return sprite;
  }

  function coloredSilhouette(image, color) {
    const sprite = document.createElement('canvas');
    sprite.width = image.width;
    sprite.height = image.height;
    const ctx = sprite.getContext('2d');
    ctx.drawImage(image, 0, 0);
    ctx.globalCompositeOperation = 'source-in';
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, sprite.width, sprite.height);
    return sprite;
  }

  function blurredStamp(image, blur) {
    const stamp = document.createElement('canvas');
    const padding = Math.ceil(blur*3);
    stamp.width = image.width + padding*2;
    stamp.height = image.height + padding*2;
    stamp.stampPadding = padding;
    const cx = stamp.getContext('2d');
    cx.filter = `blur(${blur}px)`;
    cx.drawImage(image,padding,padding);
    return stamp;
  }

  function islandFootprint(image) {
    const stamp = document.createElement('canvas');
    stamp.width = 128;
    stamp.height = Math.round(128 * image.height / image.width);
    const cx = stamp.getContext('2d', {willReadFrequently:true});
    cx.drawImage(image,0,0,stamp.width,stamp.height);
    const {data} = cx.getImageData(0,0,stamp.width,stamp.height);
    const [hx,hy] = [stamp.width/2,stamp.height/2];
    const edge = Array.from({length:86}, (_, i) => {
      const a = TAU * i/86;
      const sx = Math.cos(a), sy = Math.sin(a);
      for (let r = Math.hypot(hx,hy); r > 0; r -= .75) {
        const x = Math.floor(hx+r*sx), y = Math.floor(hy+r*sy);
        if (x < 0 || x >= stamp.width || y < 0 || y >= stamp.height) continue;
        if (data[(y*stamp.width+x)*4+3] > 169) return [(x-hx)/stamp.width,(y-hy)/stamp.width];
      }
      return [sx*.11,sy*.11];
    });
    function solidAt(normalX, normalY) {
      const x = Math.floor(normalX * stamp.width + hx);
      const y = Math.floor(normalY * stamp.width + hy);
      return x >= 0 && x < stamp.width && y >= 0 && y < stamp.height && data[(y*stamp.width+x)*4+3] > 169;
    }
    return {edge,solidAt};
  }

  function create(water, canvas, sourceArt) {
    const ctx = canvas.getContext('2d');
    const view = { x: 0, y: 0, width: 1, height: 1, scale: 1, dpr: 1 };
    const images = {};
    const pixels = {};
    const shadows = {};
    const reefs = {};
    const footprints = {};
    const lilyrayClip = globalThis.HushLilyraySwim;
    const lilyrayFrames = [];
    const keelSamples = [[0,0],[1,0],[-1,0],[0,1],[0,-1],[.707,.707],[-.707,.707],[.707,-.707],[-.707,-.707]];
    const effects = [];
    const skinLayers = {};
    const flecks = Array.from({length: 66}, (_, i) => [randomAt(i, 13), randomAt(i, 7), randomAt(i, 53)]);
    let shadeWater;
    let time = 0;
    let flat = false;
    let lastWorld;
    let anchorX = 0;
    let anchorY = 0;
    let hover = null;
    let shake = 0;
    let wakeTime = 0;
    let bigLight = 0;

    const ready = Promise.all(Object.entries(sourceArt).map(async ([key, url]) => {
      images[key] = await loadImage(url);
      if (key === 'lilyray-swim') {
        const [cellWidth, cellHeight] = lilyrayClip.cellSize;
        const cell = document.createElement('canvas');
        cell.width = cellWidth;
        cell.height = cellHeight;
        const cellCtx = cell.getContext('2d');
        let endMs = 0;
        lilyrayClip.durationsMs.forEach((ms, index) => {
          const left = index % lilyrayClip.columns * cellWidth;
          const top = Math.floor(index / lilyrayClip.columns) * cellHeight;
          cellCtx.clearRect(0,0,cellWidth,cellHeight);
          cellCtx.drawImage(images[key],left,top,cellWidth,cellHeight,0,0,cellWidth,cellHeight);
          endMs += ms;
          lilyrayFrames.push({left,top,endMs,pixel:smallSprite(cell,62)});
        });
        return;
      }
      if (!['calm', 'water'].includes(key)) {
        const width = { cairnback: 213, drowncoil: 166, cliff: 98, cay: 83, skiff: 36 }[key] || 54;
        pixels[key] = smallSprite(images[key], width);
        const shadow = coloredSilhouette(images[key], '#102941');
        const blur = {cairnback:12,drowncoil:13,cliff:7,cay:7,skiff:7}[key];
        shadows[key] = blur ? blurredStamp(shadow,blur) : shadow;
      }
      if (key === 'cliff' || key === 'cay') {
        const reef = coloredSilhouette(images[key], '#a5c3a0');
        reefs[key] = [blurredStamp(reef,15),blurredStamp(reef,9),blurredStamp(reef,4)];
        footprints[key] = islandFootprint(images[key]);
      }
    })).then(() => { shadeWater = waterLayer(water, images); });

    function resize() {
      const bounds = canvas.getBoundingClientRect();
      view.width = Math.max(bounds.width, 1);
      view.height = Math.max(bounds.height, 1);
      view.dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      view.scale = clamp(Math.min(view.width / 1390, view.height / 790), .37, 1.28);
      const width = Math.round(view.width * view.dpr);
      const height = Math.round(view.height * view.dpr);
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
    }

    function point(x, y) {
      const bounds = canvas.getBoundingClientRect();
      return { x: view.x + (x - bounds.left) / view.scale, y: view.y + (y - bounds.top) / view.scale };
    }

    function onScreen(x, y, margin) {
      return x >= view.x - margin && y >= view.y - margin &&
        x <= view.x + view.width / view.scale + margin && y <= view.y + view.height / view.scale + margin;
    }

    function stamp(sprite,width) {
      const padding = sprite.stampPadding || 0;
      const actual = width * sprite.width / (sprite.width - 2*padding);
      const height = actual * sprite.height / sprite.width;
      ctx.drawImage(sprite,-actual/2,-height/2,actual,height);
    }

    function drawSprite(key, x, y, width, angle = 0, alpha = 1, deform = 0, shadow = false) {
      const sprite = (shadow ? shadows[key] : flat ? pixels[key] : images[key]);
      if (!sprite) return;
      const height = width * sprite.height / sprite.width;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.globalAlpha = alpha;
      if (deform) {
        const segments = 23;
        const block = width / segments;
        for (let i = 0; i < segments; i++) {
          const t = i / segments;
          const wag = (1 - t) ** 2 * Math.sin(time * 1.26 - 8.4 * t + deform) * width * .024;
          const sweep = (1 - t) ** 2 * Math.sin(time * 1.26 - 8.4 * t + deform + .22) * -.16;
          const start = Math.floor(sprite.width * t);
          const length = Math.min(sprite.width - start, Math.ceil(sprite.width / segments) + 1);
          ctx.drawImage(sprite, start, 0, length, sprite.height, -width / 2 + i * block,
            -height / 2 + wag + sweep, block + .75, height);
        }
      } else {
        stamp(sprite,width);
      }
      ctx.restore();
    }

    function drawLilyray(entity, alpha) {
      const totalMs = lilyrayFrames.at(-1).endMs;
      const elapsed = (time * 1000 + (entity.phase || 0) * 77) % totalMs;
      const frame = lilyrayFrames.find(item => elapsed < item.endMs);
      const [cellWidth, cellHeight] = lilyrayClip.cellSize;
      const [pivotX,pivotY] = lilyrayClip.pivot;
      const factor = entity.size / lilyrayClip.bodyWidth;
      const target = [-pivotX * factor, -pivotY * factor, cellWidth * factor, cellHeight * factor];
      ctx.save();
      ctx.translate(entity.x,entity.y);
      ctx.rotate(entity.angle || 0);
      ctx.globalAlpha = alpha;
      if (flat) ctx.drawImage(frame.pixel,...target);
      else ctx.drawImage(images['lilyray-swim'],frame.left,frame.top,cellWidth,cellHeight,...target);
      ctx.restore();
    }

    function ripples(x, y, phase, radius, strength, angle = 0, color = '196,238,218') {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      for (let j = 0; j < 3; j++) {
        const r = radius * (1 + j * .26 + phase * .58);
        ctx.lineWidth = j === 0 ? 1.6 : .9;
        ctx.strokeStyle = `rgba(${color},${strength * (1 - phase) * (1 - j * .22)})`;
        ctx.beginPath();
        for (let k = 0; k < 3; k++) {
          const a = (k * TAU / 3 + j * .92 + .2) % TAU;
          const aa = a + (j === 0 ? 1.38 : .96);
          ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r * .91);
          ctx.ellipse(0, 0, r, r * .91, 0, a, aa);
        }
        ctx.stroke();
      }
      ctx.restore();
    }

    function islandArt(island) { return island.variant === 1 ? 'cay' : 'cliff'; }

    function touchesIsland(island,x,y) {
      const shape = footprints[islandArt(island)];
      if (!shape) return Math.hypot(x-island.x,y-island.y) < island.radius + 12;
      const dx = (x-island.x) / island.size;
      const dy = (y-island.y) / island.size;
      if (Math.hypot(dx,dy) > .77 + 12/island.size) return false;
      const cos = Math.cos(island.angle || 0), sin = Math.sin(island.angle || 0);
      const localX = dx*cos + dy*sin;
      const localY = -dx*sin + dy*cos;
      const padding = 12 / island.size;
      return keelSamples.some(([sx,sy]) => shape.solidAt(localX + sx*padding, localY + sy*padding));
    }

    function rockWater(island) {
      const { x, y, size, angle = 0 } = island;
      const art = islandArt(island);
      const coast = footprints[art].edge;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      const washes = [[1.48,.12],[1.29,.17],[1.13,.28]];
      for (let i = 0; i < washes.length; i++) {
        const [factor,alpha] = washes[i];
        ctx.globalAlpha = alpha;
        stamp(reefs[art][i],size*factor);
      }
      ctx.globalAlpha = 1;
      for (let i = 0; i < coast.length; i++) {
        if (randomAt(i,x) < .47) continue;
        const r = 1.07 + randomAt(i, y) * .18 + Math.sin(time*.74+i*.33)*.025;
        const [xx, yy] = coast[i].map(c => c*size*r);
        const [nextX, nextY] = coast[(i+1)%coast.length].map(c => c*size*r);
        const glimmer = Math.sin(i * 1.28 + time * .67) * .1;
        ctx.strokeStyle = `rgba(${i % 4 ? '212,227,180' : '139,184,163'},${.17 + glimmer})`;
        ctx.lineWidth = flat ? 2.1 : 1 + randomAt(i, 6) * 1.7;
        ctx.beginPath();
        ctx.moveTo(xx, yy);
        ctx.lineTo(nextX, nextY);
        ctx.stroke();
      }
      ctx.restore();
    }

    function scatteredGrowth(world) {
      const gx = Math.floor(view.x / 112);
      const gy = Math.floor(view.y / 112);
      const xe = Math.ceil((view.x + view.width / view.scale) / 112);
      const ye = Math.ceil((view.y + view.height / view.scale) / 112);
      for (let j = gy; j <= ye; j++) {
        for (let i = gx; i <= xe; i++) {
          const rng = randomAt(i, j);
          if (rng < .60) continue;
          const x = (i + rng) * 112;
          const y = (j + randomAt(j, i)) * 112;
          const zone = world.biomeAt(x, y);
          if (zone === 'trench' || zone === 'current') continue;
          const leaves = zone === 'kelp' ? 9 : zone === 'shoal' ? 7 : 3;
          ctx.save();
          ctx.translate(x, y);
          ctx.rotate(rng * TAU);
          const size = 15 + rng * 14;
          for (let k = 0; k < leaves; k++) {
            const phase = time * .7 + k * 1.64 + rng;
            const xo = (k / leaves - .5) * size * 1.7;
            const h = size * (randomAt(i+k,j+2) * .72 + .33);
            const wave = Math.sin(phase) * 3;
            ctx.strokeStyle = k % 2 === 0 ? 'rgba(25,65,64,.25)' : 'rgba(107,149,97,.23)';
            ctx.lineWidth = k % 3 ? 2.2 : 3.4;
            ctx.beginPath();
            ctx.moveTo(xo*.55, 0);
            ctx.quadraticCurveTo(xo + wave, -h*.55, xo + wave*2, -h);
            ctx.stroke();
          }
          ctx.restore();
        }
      }
    }

    function shoal(entity, active) {
      const { x, y, species, size, angle = 0 } = entity;
      const seed = randomAt(x * .01, species.length);
      if (species !== 'reeffry') {
        const alpha = active ? .95 : .79;
        if (species === 'lilyray' && lilyrayFrames.length) {
          drawSprite(species,x + 7,y + 10,size,angle,.22,0,true);
          drawLilyray(entity,alpha);
        } else {
          drawSprite(species, x + 7, y + 10, size, angle, .22, .75, true);
          drawSprite(species, x, y, size, angle, alpha, .75);
        }
      } else {
        ctx.save();
        ctx.translate(x, y);
        for (let i = 0; i < 9; i++) {
          const a = i * 2.39 + time * .16;
          const radius = 5 + i * 3.05;
          const xx = Math.cos(a) * radius;
          const yy = Math.sin(a) * radius * .57 + Math.sin(time * 1.2 + i) * 3;
          const s = (size || 16) * (.45 + randomAt(i, 71) * .42);
          ctx.save();
          ctx.translate(xx, yy);
          ctx.rotate(a + 1.2 + Math.sin(time * 4 + i) * .22);
          ctx.fillStyle = i % 3 === 0 ? '#cf9b75' : i % 2 === 0 ? '#9fb9a2' : '#74a2a0';
          ctx.globalAlpha = .58 + .2 * Math.sin(time * .8 + i);
          ctx.beginPath();
          ctx.moveTo(-s * .52, 0);
          ctx.quadraticCurveTo(s * .2, -s * .39, s * .55, 0);
          ctx.quadraticCurveTo(s * .16, s * .31, -s * .52, 0);
          ctx.lineTo(-s * .77, s * .24);
          ctx.lineTo(-s * .72, -s * .21);
          ctx.fill();
          ctx.fillStyle = 'rgba(224,213,159,.56)';
          ctx.fillRect(-s*.03, -.85, s*.44, 1.3);
          ctx.restore();
        }
        ctx.restore();
      }
      if (!active) ripples(x, y, (time * .28 + seed) % 1, 23, .43, angle);
    }

    function leviathan(entity, boss) {
      const { x, y, angle, size, species } = entity;
      const pulse = Math.sin(time * 1.39) * .5 + .5;
      const active = boss && boss.active && boss.id === entity.id;
      const sprite = (flat ? pixels : images)[species];
      const layer = skinLayers[species] ??= (() => {
        const image = document.createElement('canvas');
        return {image, cx:image.getContext('2d')};
      })();
      const {image:skin,cx:skinCtx} = layer;
      const width = flat ? sprite.width : Math.round(size * .88);
      const height = Math.round(width * sprite.height / sprite.width);
      const pad = Math.ceil(width * .049);
      if (skin.width !== width || skin.height !== height + pad * 2) { skin.width = width; skin.height = height + pad * 2; }
      skinCtx.globalCompositeOperation = 'source-over';
      skinCtx.globalAlpha = 1;
      skinCtx.clearRect(0,0,skin.width,skin.height);
      skinCtx.imageSmoothingEnabled = !flat;
      const segmentCount = flat ? 18 : 30;
      for (let i = 0; i < segmentCount; i++) {
        const t = i / segmentCount;
        const wiggle = (1 - t) ** 2 * Math.sin(time * 1.16 - 8.1 * t + (active ? 1.75 : .62)) * width * .025;
        const srcA = Math.round(t * sprite.width);
        const srcB = Math.round((i + 1) / segmentCount * sprite.width);
        const a = Math.round(t * width);
        const b = Math.round((i + 1) / segmentCount * width);
        skinCtx.drawImage(sprite, srcA, 0, srcB - srcA, sprite.height, a, pad + wiggle, b - a, height);
      }
      if (!flat) {
        skinCtx.globalCompositeOperation = 'source-atop';
        const haze = skinCtx.createLinearGradient(0,0,width,height*.4);
        haze.addColorStop(0, 'rgba(21,91,124,.59)');
        haze.addColorStop(.39, 'rgba(32,115,143,.19)');
        haze.addColorStop(.72, 'rgba(112,182,173,.20)');
        haze.addColorStop(1, 'rgba(29,106,139,.32)');
        skinCtx.fillStyle = haze;
        skinCtx.fillRect(0,0,width,skin.height);
        skinCtx.globalAlpha = .17;
        const waveX = 80 + Math.sin(time*.42) * 52;
        skinCtx.drawImage(images.water, waveX,235,images.water.width*.72,images.water.height*.34,0,0,width,skin.height);
        skinCtx.globalAlpha = 1;
        const phase = time * .73;
        for (let i = 0; i < 49; i++) {
          const r = randomAt(i, 32);
          const a = (r * .78 + .20) * width + Math.sin(phase+i*2) * width*.018;
          const b = pad + (randomAt(i,67) * .91 + .05) * height;
          const length = (randomAt(i,91) * .042 + .012) * width;
          const strength = (.08 + .18 * randomAt(i, 29)) * (.75 + Math.sin(phase + i*.88)*.20);
          skinCtx.strokeStyle = `rgba(197,240,218,${strength * (active ? .73 : 1)})`;
          skinCtx.lineWidth = .55 + randomAt(i,101) * 2.20;
          skinCtx.beginPath();
          skinCtx.moveTo(a, b);
          skinCtx.bezierCurveTo(a+length*.25,b+length*.04,a+length*.75,b-length*.34,a+length,b-length*.47);
          skinCtx.stroke();
        }
      }
      skinCtx.globalCompositeOperation = 'source-over';
      drawSprite(species, x - size * .026, y + size * .063, size * 1.045, angle + .019,
        active ? .53 : .57, 0, true);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.globalAlpha = active ? .95 : .78 + pulse * .07;
      const fullHeight = size * skin.height / skin.width;
      ctx.drawImage(skin,-size/2,-fullHeight/2,size,fullHeight);
      ctx.restore();
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      for (let i = 0; i < 24; i++) {
        const start = randomAt(i, 79);
        const mark = (start + time * .047) % 1;
        const dx = (mark - .50) * size;
        const tail = Math.abs(mark - .48);
        const dy = (randomAt(i, 88) - .5) * (1 - tail * 1.72) * size * .47;
        ctx.lineWidth = .8 + randomAt(i, 96) * 1.75;
        ctx.strokeStyle = `rgba(192,232,224,${Math.sin(mark * Math.PI) * (.06 + randomAt(i, 105) * .14)})`;
        ctx.beginPath();
        ctx.moveTo(dx, dy);
        ctx.quadraticCurveTo(dx - 10, dy + 2, dx - 20 - randomAt(i, 24) * 34, dy + 5);
        ctx.stroke();
      }
      ctx.restore();
      if (active) ripples(x, y, (time * .57) % 1, 82, .52, angle, '241,138,114');
    }

    function drawDock(port) {
      const { x, y } = port;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(-.25);
      ctx.fillStyle = 'rgba(11,50,56,.53)';
      ctx.fillRect(-38, -6, 76, 22);
      ctx.fillStyle = '#384444';
      ctx.fillRect(-38, -12, 73, 18);
      for (let i = 0; i < 14; i++) {
        ctx.fillStyle = ['#a7895b','#bc9b67','#8e7656','#c4a576'][i % 4];
        ctx.fillRect(-38 + i * 5, -14, 4.1, 19);
      }
      ctx.fillStyle = '#e1bb7e';
      ctx.fillRect(-37, -14, 69, 1.8);
      for (const post of [-27, -4, 25]) {
        ctx.fillStyle = '#634e38';
        ctx.fillRect(post, -17, 4.5, 6);
        ctx.fillRect(post, 1, 4.5, 8);
        ctx.fillStyle = '#d5b17b';
        ctx.fillRect(post, -17, 4.5, 1.6);
      }
      ctx.fillStyle = '#635144';
      ctx.fillRect(10, -37, 2, 23);
      ctx.fillStyle = '#cf7853';
      ctx.beginPath();
      ctx.moveTo(12, -36);
      ctx.quadraticCurveTo(19, -38 + Math.sin(time * 3), 30, -34);
      ctx.lineTo(13, -25);
      ctx.fill();
      ctx.restore();
      label(x - 3, y + 26, port.name || 'Reedhaven', 'rgba(228,219,178,.9)');
    }

    function label(x, y, copy, color) {
      ctx.save();
      ctx.font = '600 10px system-ui';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.letterSpacing = '1.2px';
      const w = ctx.measureText(copy).width + 18;
      ctx.fillStyle = 'rgba(12,36,43,.78)';
      ctx.beginPath();
      ctx.roundRect(x - w / 2, y - 9, w, 18, 4);
      ctx.fill();
      ctx.fillStyle = color;
      ctx.fillText(copy, x, y);
      ctx.restore();
    }

    function boat(state, dt) {
      const b = state.boat;
      const speed = Math.hypot(b.vx, b.vy);
      const side = Math.sin(time * 1.8) * 1.35;
      const angle = b.angle + Math.sin(time * 1.5) * .033;
      const x = b.x + Math.sin(time * 1.14) * .8;
      const y = b.y + side;
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      wakeTime += dt;
      if (wakeTime > .064 && speed > 10) {
        wakeTime = 0;
        effects.push({type:'wake', x:x - cos*27, y:y - sin*27, a:angle, life:.95, max:.95, strength:clamp(speed/112,.23,.78)});
      }
      ripples(x + cos * 20, y + sin * 20, (time * .44) % 1, 16, .51, angle);
      if (state.tow) {
        const tow = state.tow;
        ctx.strokeStyle = 'rgba(218,207,158,.65)';
        ctx.lineWidth = 1.15;
        ctx.beginPath();
        ctx.moveTo(x + cos * 24, y + sin * 24);
        ctx.quadraticCurveTo((x + tow.x)/2, (y + tow.y)/2 + 7, tow.x, tow.y);
        ctx.stroke();
        shoal(tow, true);
      }
      drawSprite('skiff', x-3, y+8, 79, angle, .50, 0, true);
      drawSprite('skiff', x, y, 77, angle);
      if (state.gear.sail || state.gear.harpoon || state.gear.keel) {
        ctx.save();
        ctx.translate(x,y);
        ctx.rotate(angle);
        if (state.gear.keel) {
          ctx.strokeStyle = '#94a788';
          ctx.lineWidth = 2.1;
          for (const side of [-1,1]) {
            ctx.beginPath();
            ctx.moveTo(-17, side * 13);
            ctx.lineTo(-4, side * 14.5);
            ctx.lineTo(9, side * 11);
            ctx.stroke();
          }
        }
        if (state.gear.sail) {
          const hem = 5 + Math.sin(time * 2.5) * 2 + clamp(speed/22, 0, 8);
          ctx.fillStyle = 'rgba(39,42,37,.36)';
          ctx.beginPath();
          ctx.moveTo(12, 2);
          ctx.quadraticCurveTo(-3, 19, -19, hem + 4);
          ctx.lineTo(-7, 1);
          ctx.fill();
          ctx.fillStyle = '#e0d19e';
          ctx.beginPath();
          ctx.moveTo(10,-6);
          ctx.quadraticCurveTo(-2,18,-19,hem);
          ctx.lineTo(-7,-7);
          ctx.fill();
          ctx.strokeStyle = '#b19a6b';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(-9,-8); ctx.lineTo(11,-6);
          ctx.moveTo(8,-5); ctx.quadraticCurveTo(-3,3,-16,hem-1);
          ctx.stroke();
        }
        if (state.gear.harpoon) {
          ctx.fillStyle = '#445457';
          ctx.fillRect(15,-3,16,6);
          ctx.fillStyle = '#c5bea1';
          ctx.fillRect(19,-1,16,2);
        }
        ctx.restore();
      }
      if (speed > 17) {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(angle);
        for (const direction of [-1, 1]) {
          const swing = Math.sin(time * 6.9 + direction * .75) * 12;
          ctx.strokeStyle = '#9e764b';
          ctx.lineWidth = 2.7;
          ctx.beginPath();
          ctx.moveTo(-5, direction * 6);
          ctx.lineTo(swing-6, direction * 34);
          ctx.stroke();
          ctx.strokeStyle = '#dfb472';
          ctx.lineWidth = 5.8;
          ctx.beginPath();
          ctx.moveTo(swing * .79-6, direction * 28);
          ctx.lineTo(swing-6, direction * 35);
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    function fishingLine(state) {
      const {line, boat} = state;
      if (!line) return;
      const atX = boat.x + Math.cos(boat.angle) * 36;
      const atY = boat.y + Math.sin(boat.angle) * 36 - 3;
      const tugging = line.phase === 'towing';
      const biting = line.phase === 'bite';
      const bob = Math.sin(time * (biting ? 20 : 3.8)) * (biting ? 4.4 : 1.35);
      ctx.save();
      ctx.lineWidth = 1.1;
      ctx.strokeStyle = 'rgba(239,220,171,.74)';
      ctx.beginPath();
      ctx.moveTo(atX, atY);
      ctx.quadraticCurveTo((line.x + atX) / 2, (line.y + atY) / 2 + (tugging ? 0 : 10), line.x, line.y + bob);
      ctx.stroke();
      ctx.fillStyle = 'rgba(16,44,56,.66)';
      ctx.fillRect(line.x - 3.5, line.y + bob + 1, 8, 6);
      ctx.fillStyle = '#dd825b';
      ctx.fillRect(line.x - 3, line.y + bob - 4, 6, 7);
      ctx.fillStyle = '#f5ddaa';
      ctx.fillRect(line.x - 2, line.y + bob - 4, 4, 2);
      ctx.restore();
      ripples(line.x, line.y, (time * (biting ? 2.4 : 1.13)) % 1, biting ? 17 : 7, biting ? .93 : .61);
    }

    function drawEffects(dt) {
      for (let i = effects.length - 1; i >= 0; i--) {
        const fx = effects[i];
        fx.life -= dt;
        if (fx.life <= 0) { effects.splice(i, 1); continue; }
        const p = 1 - fx.life / fx.max;
        if (fx.type === 'wake') {
          ctx.save();
          ctx.translate(fx.x, fx.y);
          ctx.rotate(fx.a);
          for (const di of [-1, 1]) {
            ctx.strokeStyle = `rgba(190,233,220,${(1-p)**1.9 * fx.strength * .58})`;
            ctx.lineWidth = 1.4 - p*.52;
            ctx.beginPath();
            ctx.moveTo(5 - p*10, di * (8 + p*16));
            ctx.quadraticCurveTo(-5 - p*18, di*(11 + p*21), -16 - p*24, di*(18 + p*27));
            ctx.stroke();
          }
          ctx.restore();
        } else if (fx.type === 'harpoon') {
          const x = fx.fromX + (fx.x - fx.fromX) * Math.min(1, p * 2.8);
          const y = fx.fromY + (fx.y - fx.fromY) * Math.min(1, p * 2.8);
          ctx.strokeStyle = `rgba(244,204,154,${1 - p})`;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(fx.fromX, fx.fromY);
          ctx.lineTo(x, y);
          ctx.stroke();
          if (fx.hit && p > .31) ripples(fx.x, fx.y, p, 27, .92, 0, '239,171,128');
        } else {
          ripples(fx.x, fx.y, p, fx.radius, 1.0, 0, fx.type === 'damage' ? '242,160,120' : '223,242,210');
          for (let k = 0; k < 16; k++) {
            const a = k / 16 * TAU + fx.y;
            const r = (9 + (24 + k * 2) * p) * fx.radius / 22;
            ctx.fillStyle = `rgba(222,241,215,${(.65 + .31 * (k % 2)) * (1 - p)**2})`;
            const x = fx.x + Math.cos(a)*r;
            const y = fx.y + Math.sin(a)*r*.64 - Math.sin(p * Math.PI)*8;
            ctx.fillRect(x, y, k % 3 ? 2 : 3, 1.8);
          }
        }
      }
    }

    function event(e) {
      const splash = {cast:[8,.54],bite:[17,.52],tug:[25,.91],catch:[32,1.1],damage:[32,.8],wreck:[57,1.3],escape:[18,.62]};
      if (splash[e.type] && Number.isFinite(e.x) && Number.isFinite(e.y)) {
        const [radius, life] = splash[e.type];
        effects.push({...e, radius, life, max:life});
      }
      if (e.type === 'harpoon' && Number.isFinite(e.fromX)) effects.push({...e, life:.65, max:.65});
      if (e.type === 'damage' || e.type === 'wreck') shake = e.type === 'wreck' ? 8 : 4;
      if (e.type === 'wreck') bigLight = .30;
    }

    function draw(world, dt) {
      if (!shadeWater) return;
      time += dt;
      const state = world.state;
      const b = state.boat;
      const tx = b.x + view.width * .067 / view.scale + b.vx * .25;
      const ty = b.y - view.height * .091 / view.scale + b.vy * .25;
      if (world !== lastWorld || Math.hypot(tx - anchorX, ty - anchorY) > 820) {
        anchorX = tx;
        anchorY = ty;
        effects.length = 0;
        lastWorld = world;
      }
      const follow = 1 - Math.exp(-4.7 * dt);
      anchorX += (tx - anchorX) * follow;
      anchorY += (ty - anchorY) * follow;
      shake *= Math.exp(-8*dt);
      view.x = anchorX - view.width / view.scale / 2 + Math.sin(time * 58) * shake;
      view.y = anchorY - view.height / view.scale / 2 + Math.cos(time * 45) * shake * .77;
      shadeWater(view, world, time, flat);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const scale = view.scale * view.dpr;
      ctx.setTransform(scale, 0, 0, scale, -view.x * scale, -view.y * scale);
      ctx.imageSmoothingEnabled = !flat;
      const islands = state.islands.filter(i => onScreen(i.x, i.y, i.size));
      for (const island of islands) rockWater(island);
      scatteredGrowth(world);
      for (const e of [...state.creatures, ...state.schools]) {
        if (e.visible === false || e.spent) continue;
        if (!onScreen(e.x, e.y, Math.max(85, e.size * .8))) continue;
        if (e.species === 'cairnback' || e.species === 'drowncoil') leviathan(e, state.boss);
        else if (e.species === 'raider') {
          ripples(e.x, e.y, (time * .66) % 1, 24, .66, e.angle, '242,147,112');
          drawSprite('skiff', e.x+8, e.y+10, e.size, e.angle, .55, 0, true);
          ctx.save();
          ctx.filter = 'saturate(.44) brightness(.64)';
          drawSprite('skiff', e.x, e.y, e.size, e.angle, .92);
          ctx.filter = 'none';
          ctx.translate(e.x,e.y);
          ctx.rotate(e.angle);
          ctx.fillStyle = '#3e454d';
          ctx.beginPath();
          ctx.moveTo(13,-7); ctx.quadraticCurveTo(-5,21,-22,10); ctx.lineTo(-8,-7); ctx.fill();
          ctx.fillStyle = '#c37e6a';
          ctx.fillRect(-7,-8,10,2);
          ctx.restore();
        } else shoal(e, state.line?.targetId === e.id || state.time < (e.restUntil || 0));
      }
      for (const island of islands) {
        const art = islandArt(island);
        const angle = island.angle || 0;
        drawSprite(art, island.x - island.size * .035, island.y + island.size * .065,
          island.size * 1.012, angle, .38, 0, true);
        drawSprite(art, island.x, island.y, island.size, angle);
      }
      if (onScreen(state.port.x, state.port.y, 80)) drawDock(state.port);
      for (const [a, c, length] of flecks) {
        const px = ((a*1640 + time * (1.65 + length) - view.x) % 1640 + 1640) % 1640 + view.x;
        const py = ((c*1030 + Math.sin(time*.31 + a*18)*12 - view.y) % 1030+1030)%1030+view.y;
        const phase = Math.sin(time * (1.1 + length) + c * 26);
        if (phase < .28) continue;
        ctx.strokeStyle = `rgba(197,236,218,${phase * .33})`;
        ctx.lineWidth = flat ? 1.7 : 1 + length;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px + 3 + length * 10, py - 1 - length * 2.4);
        ctx.stroke();
      }
      drawEffects(dt);
      boat(state, dt);
      fishingLine(state);
      if (hover && !state.line) {
        const target = [...state.creatures, ...state.schools].find(e => e.visible !== false && !e.spent && onScreen(e.x,e.y,e.size) &&
          Math.hypot(hover.x - e.x, hover.y - e.y) < Math.max(31, e.size * .40));
        if (target) {
          const known = state.known?.[target.species];
          const name = target.species === 'raider' ? 'Raider' : known ? globalThis.HushWorld.species[target.species]?.name : '?';
          if (name) label(target.x, target.y - (target.size > 200 ? target.size * .18 : 35), name, '#eae4c5');
        }
      }
      if (bigLight > .004) {
        bigLight *= Math.exp(-2.2*dt);
        ctx.setTransform(1,0,0,1,0,0);
        ctx.fillStyle = `rgba(11,27,40,${bigLight})`;
        ctx.fillRect(0,0,canvas.width,canvas.height);
      }
    }

    return {ready,resize,draw,point,event,view,touchesIsland,style: mode => { flat = mode === 'flat'; },
      hover: position => { hover = position; }};
  }

  globalThis.HushRender = {create};
})();
