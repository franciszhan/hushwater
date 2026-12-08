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
  const throughWater = {
    shelf: '38,105,142', kelp: '37,94,86', shoal: '71,129,106',
    current: '39,76,124', trench: '26,48,87'
  };
  const hardIslands = ['cliff','cay','reef-bank','reef-chalk'];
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
      float swell = sin(p.x*.009 + p.y*.015 - time*.58);
      float crossSwell = sin(p.x*.019 - p.y*.012 + time*.74);
      float capillary = sin(p.x*.024 + p.y*.055 - time*1.25 + swell*1.4);
      vec2 flow = vec2(swell*5.9 + crossSwell*2.4, crossSwell*4.6 - swell*2.6);
      vec2 uv = mirror((p + flow + vec2(698., 562.)) / vec2(1575., 1110.));
      vec3 paint = texture2D(ground,uv).rgb;
      vec2 brushFlow = vec2(crossSwell*8. + capillary, swell*6. - capillary*1.8);
      vec3 strokes = texture2D(brush,mirror((p + brushFlow + vec2(803.,313.)) / vec2(1270.,870.))).rgb;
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
      float slope = swell*.57 + crossSwell*.43;
      float specular = smoothstep(.56,1.,capillary + crossSwell*.23) * smoothstep(.28,.71,strokes.g);
      ocean += (slope*.019 + specular*.035) * vec3(.47,1.,.83);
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
        gl.uniform1f(uniforms.time, time);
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
      const originY = view.y + 561;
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

  function surfaceLight(ctx) {
    const texture = document.createElement('canvas');
    const light = texture.getContext('2d');
    let pixels;
    let stampX;
    let stampY;
    let spacing;
    let sampledAt = -Infinity;
    let columns;
    return (view, time, flat) => {
      const cell = Math.max(flat ? 10 : 8, Math.ceil(view.width / view.scale / 200),
        Math.ceil(view.height / view.scale / 137));
      const x = Math.floor(view.x / cell) * cell;
      const y = Math.floor(view.y / cell) * cell;
      const width = Math.ceil(view.width / view.scale / cell) + 2;
      const height = Math.ceil(view.height / view.scale / cell) + 2;
      if (!pixels || texture.width !== width || texture.height !== height) {
        texture.width = width;
        texture.height = height;
        pixels = light.createImageData(width, height);
        columns = new Float32Array(width * 5);
        sampledAt = -Infinity;
      }
      if (spacing !== cell || stampX !== x || stampY !== y || time - sampledAt >= 1 / 30) {
        spacing = cell;
        stampX = x;
        stampY = y;
        sampledAt = time;
        for (let c = 0; c < width; c++) {
          const wx = x + c * cell;
          const at = c * 5;
          columns[at] = Math.sin(wx * .009);
          columns[at + 1] = Math.cos(wx * .009);
          columns[at + 2] = Math.sin(wx * .019);
          columns[at + 3] = Math.cos(wx * .019);
          columns[at + 4] = wx * .024;
        }
        const data = pixels.data;
        let at = 0;
        for (let r = 0; r < height; r++) {
          const wy = y + r * cell;
          const first = wy * .015 - time * .58;
          const second = wy * -.012 + time * .74;
          const firstSin = Math.sin(first);
          const firstCos = Math.cos(first);
          const secondSin = Math.sin(second);
          const secondCos = Math.cos(second);
          const small = wy * .055 - time * 1.25;
          for (let c = 0; c < columns.length; c += 5) {
            const swell = columns[c] * firstCos + columns[c + 1] * firstSin;
            const cross = columns[c + 2] * secondCos + columns[c + 3] * secondSin;
            const edge = Math.max(0, Math.sin(columns[c + 4] + small + swell * 1.4) + cross * .27 - .57);
            const amount = swell * .045 + cross * .030 + edge * edge * .16;
            data[at++] = amount > 0 ? 177 : 14;
            data[at++] = amount > 0 ? 230 : 36;
            data[at++] = amount > 0 ? 211 : 59;
            data[at++] = Math.abs(amount) * (flat ? 178 : 255);
          }
        }
        light.putImageData(pixels, 0, 0);
      }
      ctx.imageSmoothingEnabled = !flat;
      ctx.drawImage(texture, x - cell / 2, y - cell / 2, width * cell, height * cell);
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

  function bottomShadowStamp() {
    const stamp = document.createElement('canvas');
    stamp.width = stamp.height = 96;
    const cx = stamp.getContext('2d');
    const tint = cx.createRadialGradient(48,48,7,48,48,48);
    tint.addColorStop(0,'rgba(8,30,58,.88)');
    tint.addColorStop(.43,'rgba(8,30,58,.61)');
    tint.addColorStop(1,'rgba(8,30,58,0)');
    cx.fillStyle = tint;
    cx.fillRect(0,0,96,96);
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
    const clipSpecs = globalThis.HushMotion || {};
    const clips = {};
    const loading = new Set();
    const wetCanvas = document.createElement('canvas');
    wetCanvas.width = wetCanvas.height = 272;
    const wet = wetCanvas.getContext('2d');
    const bottomShadow = bottomShadowStamp();
    const keelSamples = [[0,0],[1,0],[-1,0],[0,1],[0,-1],[.707,.707],[-.707,.707],[.707,-.707],[-.707,-.707]];
    const waterFx = globalThis.HushWaterEffects.create(ctx);
    const paintSurface = surfaceLight(ctx);
    const pendingImpacts = [];
    const harpoons = [];
    const swimmerStirs = new WeakMap();
    const craftPositions = new WeakMap();
    const skinLayers = {};
    let shadeWater;
    let time = 0;
    let flat = false;
    let lastWorld;
    let lastVoyageTime;
    let anchorX = 0;
    let anchorY = 0;
    let hover = null;
    let shake = 0;
    let rowPhase = .74;
    let rowPower = 0;
    let previousLine;
    let previousLinePhase;
    let nextFloatStir = 0;
    let castFlight;
    let lunge;
    let bigLight = 0;

    function installImage(key, image) {
      images[key] = image;
      if (!['calm', 'water'].includes(key)) {
        const width = { cairnback: 213, drowncoil: 166, cliff: 98, cay: 83, skiff: 36 }[key] || 54;
        pixels[key] = smallSprite(image,width);
        if (hardIslands.includes(key) || key === 'skiff') {
          shadows[key] = blurredStamp(coloredSilhouette(image,'#102941'),key === 'skiff' ? 7 : 9);
        }
      }
      if (hardIslands.includes(key)) {
        const reef = coloredSilhouette(image,'#92ba99');
        reefs[key] = [blurredStamp(reef,22),blurredStamp(reef,12),blurredStamp(reef,5)];
        footprints[key] = islandFootprint(image);
      }
    }

    function installClip(id, image) {
      const spec = clipSpecs[id];
      const [width,height] = spec.cellSize;
      let endMs = 0;
      const frames = spec.durationsMs.map((ms,index) => {
        endMs += ms;
        return {left:index % spec.columns * width,top:Math.floor(index/spec.columns)*height,endMs};
      });
      clips[id] = {...spec,image,frames,totalMs:endMs};
    }

    function requestBody(id) {
      if (!images[id] && sourceArt[id] && !loading.has(id)) {
        loading.add(id);
        loadImage(sourceArt[id]).then(image => installImage(id,image)).catch(() => {});
      }
      const key = `motion-${id}`;
      if (!clips[id] && clipSpecs[id] && sourceArt[key] && !loading.has(key)) {
        loading.add(key);
        loadImage(sourceArt[key]).then(image => installClip(id,image)).catch(() => {});
      }
    }

    const immediate = ['calm','water','skiff','reeffry','lilyray','mossback','lanternnewt',
      'ribbonscale','cairnback','drowncoil','reef-kelp','reef-stone',...hardIslands];
    const ready = Promise.all(immediate.map(async id => installImage(id,await loadImage(sourceArt[id]))))
      .then(() => { shadeWater = waterLayer(water,images); });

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

    function clipFrame(clip, entity) {
      const phase = (entity.phase || 0) * 109;
      const elapsed = (time * 1000 + phase) % clip.totalMs;
      const frame = clip.frames.find(item => elapsed < item.endMs) || clip.frames[0];
      if (flat && !frame.pixel) {
        const cell = document.createElement('canvas');
        [cell.width,cell.height] = clip.cellSize;
        cell.getContext('2d').drawImage(clip.image,frame.left,frame.top,cell.width,cell.height,0,0,cell.width,cell.height);
        const detail = clamp(Math.round(entity.size * .72),32,118);
        frame.pixel = smallSprite(cell,detail);
      }
      return frame;
    }

    function islandArt(island) {
      if (island.id === 'moor-rock' || island.id === 'outer-cairn') return 'cay';
      if (island.id === 'moss-cliff') return 'reef-bank';
      const variant = randomAt(island.x,island.y);
      if (island.variant === 1) return variant > .46 ? 'reef-chalk' : 'cay';
      return variant > .50 ? 'reef-bank' : 'cliff';
    }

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
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      const washes = [[1.79,.10],[1.43,.19],[1.19,.32]];
      for (let i = 0; i < washes.length; i++) {
        const [factor,alpha] = washes[i];
        ctx.globalAlpha = alpha;
        stamp(reefs[art][i],size*factor);
      }
      ctx.restore();
    }

    function shoreWash(island) {
      const { x, y, size, angle = 0 } = island;
      const coast = footprints[islandArt(island)].edge;
      const bands = size > 240 ? 13 : 8;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (let i = 0; i < bands; i++) {
        const seed = randomAt(x * .015 + 2, y + i);
        const phase = (time * (.28 + seed * .07) + seed + i * .12) % 1;
        const wash = Math.sin(Math.PI * phase) ** 2;
        if (wash < .09) continue;
        const first = Math.floor((i + seed * .38) * coast.length / bands);
        const samples = Math.floor(3 + seed * (size > 240 ? 4 : 5));
        const offset = 2.5 + (1 - phase) ** 1.7 * Math.min(21, size * .066);
        for (let layer = 0; layer < 2; layer++) {
          ctx.beginPath();
          for (let k = 0; k < samples; k++) {
            const index = (first + k) % coast.length;
            const [u, v] = coast[index];
            const [prevU, prevV] = coast[(index + coast.length - 1) % coast.length];
            const [nextU, nextV] = coast[(index + 1) % coast.length];
            const radius = Math.max(.08, Math.hypot(u, v));
            const inset = offset + (layer ? 0 : 2.6) + Math.sin(k * .85 + seed * 8) * 1.3;
            const px = (.60 * u + .20 * (prevU + nextU)) * size + u / radius * inset;
            const py = (.60 * v + .20 * (prevV + nextV)) * size + v / radius * inset;
            if (!k || Math.hypot(u - prevU, v - prevV) > .115) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.lineWidth = layer ? (flat ? 1.9 : 1.2 + seed * 1.2) : 5.6;
          ctx.strokeStyle = layer ? `rgba(214,238,201,${wash * (.20 + seed * .28)})`
            : `rgba(25,76,85,${wash * .22})`;
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    function driftingGlints(world) {
      const span = 91;
      const firstX = Math.floor((view.x - 35) / span);
      const firstY = Math.floor((view.y - 35) / span);
      const endX = Math.ceil((view.x + view.width / view.scale + 35) / span);
      const endY = Math.ceil((view.y + view.height / view.scale + 35) / span);
      ctx.lineCap = 'round';
      for (let j = firstY; j < endY; j++) {
        for (let i = firstX; i < endX; i++) {
          const seed = randomAt(i + 87, j - 23);
          if (seed < .60) continue;
          const salt = randomAt(j - 31, i);
          const phase = (time * (.18 + salt * .14) + seed * 5.3) % 1;
          const glint = Math.sin(Math.PI * phase) ** 3;
          if (glint < .18) continue;
          const x = (i + .06 + salt * .76) * span;
          const y = (j + .1 + seed * .69) * span;
          const zone = world.biomeAt(x, y);
          const current = zone === 'current';
          const px = x + phase * (current ? 57 : 37) - 12;
          const py = y - phase * (current ? 23 : 12) + Math.sin(phase * Math.PI + salt * 7) * 5;
          const height = (salt - .58) * 11;
          const length = (7 + salt * 19 + phase * 13) * (current ? 1.32 : 1);
          const brightness = glint * (zone === 'trench' ? .28 : .45);
          ctx.beginPath();
          ctx.moveTo(px - length * .34, py + 2.8);
          ctx.quadraticCurveTo(px + length * .29, py + height + 1.2, px + length * .69, py + 1.8);
          ctx.strokeStyle = `rgba(21,63,87,${brightness * .49})`;
          ctx.lineWidth = flat ? 3.2 : 3.9;
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.quadraticCurveTo(px + length * .31, py + height, px + length * .64, py - .4);
          ctx.moveTo(px + length * .80, py - .2);
          ctx.lineTo(px + length, py - height * .19);
          ctx.strokeStyle = `rgba(169,228,210,${brightness * (.41 + salt * .33)})`;
          ctx.lineWidth = flat ? 1.6 : 1.2 + salt * 1.2;
          ctx.stroke();
        }
      }
      ctx.lineCap = 'butt';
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
          const patchChance = zone === 'kelp' || zone === 'shoal' ? .89 : .95;
          if (rng > patchChance && zone !== 'current') {
            const bed = zone === 'trench' || rng > .97 ? 'reef-stone' : 'reef-kelp';
            const alpha = zone === 'shoal' ? .27 : zone === 'trench' ? .07 : .14;
            drawSprite(bed,x,y,65 + rng*41,rng*TAU,alpha);
          }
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

    function depthFor(entity, state) {
      const nominal = entity.depth ?? globalThis.HushWorld.species[entity.species]?.depth ?? .44;
      const breath = Math.sin(time * .79 + (entity.phase || 0)) * .058;
      let lift = 0;
      if (state.line?.targetId === entity.id) {
        lift = state.line.phase === 'towing' || state.line.phase === 'bite' ? .33 : .13;
      }
      if (state.boss?.id === entity.id && state.boss.phase === 'lunge') lift = .48;
      return clamp(nominal + breath - lift,.08,.96);
    }

    function seabedShadow(entity, depth, heightRatio) {
      const {size,x,y,angle = 0} = entity;
      const scatter = size * (.035 + .12*depth);
      const wide = size * (1.12 + depth * .37);
      const tall = size * Math.max(.34,heightRatio) * (1.05 + depth * .63);
      ctx.save();
      ctx.translate(x - 7 - scatter,y + 8 + scatter*.72);
      ctx.rotate(angle + .04);
      ctx.globalAlpha = size > 220 ? .66 - depth * .26 : .41 - depth * .22;
      ctx.drawImage(bottomShadow,-wide/2,-tall/2,wide,tall);
      if (size > 220) {
        ctx.globalAlpha *= .55;
        ctx.drawImage(bottomShadow,-wide*.21,-tall*.34,wide*.61,tall*.69);
      }
      ctx.restore();
    }

    function washThroughWater(paint,width,height,entity,depth,zone) {
      const marine = throughWater[zone] || throughWater.shelf;
      paint.globalCompositeOperation = 'source-atop';
      const glaze = paint.createLinearGradient(width*.92,height*.18,width*.12,height*.79);
      glaze.addColorStop(0,`rgba(${marine},${.08 + .25*depth})`);
      glaze.addColorStop(.56,`rgba(${marine},${.14 + .41*depth})`);
      glaze.addColorStop(1,`rgba(${marine},${.24 + .48*depth})`);
      paint.fillStyle = glaze;
      paint.fillRect(0,0,width,height);
      if (!flat) {
        const tex = images.calm;
        const sourceX = 1 - Math.abs((((entity.x + 698) / 1575 % 2) + 2) % 2 - 1);
        const sourceY = 1 - Math.abs((((entity.y + 562) / 1110 % 2) + 2) % 2 - 1);
        const sampleWidth = clamp(entity.size * 1.12 / 1575,.055,.50) * tex.width;
        const sampleHeight = clamp(entity.size * .74 / 1110,.055,.42) * tex.height;
        const sx = clamp(sourceX * tex.width - sampleWidth/2,0,tex.width-sampleWidth);
        const sy = clamp(sourceY * tex.height - sampleHeight/2,0,tex.height-sampleHeight);
        const reach = Math.hypot(width,height);
        paint.save();
        paint.translate(width/2,height/2);
        paint.rotate(-(entity.angle || 0));
        paint.globalAlpha = .11 + depth*.28;
        paint.drawImage(tex,sx,sy,sampleWidth,sampleHeight,-reach/2,-reach/2,reach,reach);
        paint.restore();
        const sheen = paint.createLinearGradient(0,0,width,height*.65);
        const shift = .44 + Math.sin(time*.81 + entity.x*.011 + entity.y*.015)*.255;
        sheen.addColorStop(0,'rgba(174,231,211,0)');
        sheen.addColorStop(shift-.185,'rgba(174,231,211,0)');
        sheen.addColorStop(shift,`rgba(182,236,222,${.23 - .16*depth})`);
        sheen.addColorStop(shift+.185,'rgba(174,231,211,0)');
        sheen.addColorStop(1,'rgba(174,231,211,0)');
        paint.fillStyle = sheen;
        paint.fillRect(0,0,width,height);
      }
      paint.globalCompositeOperation = 'source-over';
    }

    function submergedBody(entity, depth, zone, active) {
      const {species,size,x,y,angle = 0} = entity;
      requestBody(species);
      const sprite = (flat ? pixels : images)[species];
      const clip = clips[species];
      if (!sprite && !clip) return;
      const frame = clip ? clipFrame(clip,entity) : null;
      const [sourceWidth,sourceHeight] = clip ? clip.cellSize : [sprite.width,sprite.height];
      const reduction = Math.min(1,263 / Math.max(sourceWidth,sourceHeight));
      const width = Math.max(1,Math.round(sourceWidth*reduction));
      const height = Math.max(1,Math.round(sourceHeight*reduction));
      const pivot = clip?.pivot || [sourceWidth / 2,sourceHeight / 2];
      const factor = size / (clip?.bodyWidth ?? sourceWidth);
      seabedShadow(entity,depth,clamp(sourceHeight/sourceWidth,.32,.95));
      wet.clearRect(0,0,width,height);
      wet.imageSmoothingEnabled = !flat;
      if (frame?.pixel) {
        wet.drawImage(frame.pixel,0,0,width,height);
      } else if (frame) {
        wet.drawImage(clip.image,frame.left,frame.top,sourceWidth,sourceHeight,0,0,width,height);
      } else {
        wet.drawImage(sprite,0,0,width,height);
      }
      washThroughWater(wet,width,height,entity,depth,zone);
      ctx.save();
      const warp = flat ? 0 : Math.sin(time*1.35 + x*.025 + y*.017)*depth*1.9;
      ctx.translate(x + warp,y + warp*.52);
      ctx.rotate(angle);
      ctx.globalAlpha = .91 - depth * .45 + (active ? .055 : 0);
      ctx.drawImage(wetCanvas,0,0,width,height,-pivot[0]*factor,-pivot[1]*factor,sourceWidth*factor,sourceHeight*factor);
      ctx.restore();
    }

    function shoal(entity, active, depth, zone) {
      const { x, y, species, size, angle = 0 } = entity;
      if (species !== 'reeffry') {
        submergedBody(entity,depth,zone,active);
      } else {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(angle + Math.sin(time * .31 + (entity.phase || 0)) * .25);
        for (let i = 0; i < 9; i++) {
          const a = i * 2.39 + time * .22 + (entity.phase || 0);
          const radius = 4 + i * 2.8 + Math.sin(time * .90 + i * 1.4) * 3.1;
          const xx = Math.cos(a) * radius + Math.sin(time * .84 + i) * 2.7;
          const yy = Math.sin(a) * radius * .67 + Math.sin(time * 1.1 + i) * 3.8;
          const s = (size || 16) * (.45 + randomAt(i, 71) * .42);
          ctx.save();
          ctx.translate(xx, yy);
          ctx.rotate(a + 1.34 + Math.sin(time * 3.1 + i) * .19);
          ctx.fillStyle = i % 3 === 0 ? '#b29976' : i % 2 === 0 ? '#8eaa9d' : '#6f9a9c';
          ctx.globalAlpha = .50 + .15 * Math.sin(time * .8 + i) - depth * .13;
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
      if ((!active && (species === 'reeffry' || depth < .23)) || (entity.id === 'tamed' && depth < .30)) {
        const seed = randomAt(entity.phase ?? 1, size);
        const interval = species === 'reeffry' ? 1.45 + seed * .74 : 2.45 + seed * 1.15;
        if (!swimmerStirs.has(entity)) swimmerStirs.set(entity, time + seed * interval * .74);
        if (time >= swimmerStirs.get(entity)) {
          const dx = Math.cos(angle) * Math.min(14,size*.31);
          const dy = Math.sin(angle) * Math.min(14,size*.31);
          waterFx.impact('swim', x - dx, y - dy, angle);
          swimmerStirs.set(entity, time + interval);
        }
      }
    }

    function leviathan(entity, boss, depth, zone) {
      const { x, y, angle, size, species } = entity;
      const active = boss && boss.active && boss.id === entity.id;
      const lunging = active && boss.phase === 'lunge';
      const sprite = (flat ? pixels : images)[species];
      const layer = skinLayers[species] ??= (() => {
        const image = document.createElement('canvas');
        return {image, cx:image.getContext('2d')};
      })();
      const {image:skin,cx:skinCtx} = layer;
      const width = flat ? sprite.width : Math.round(size * .75);
      const height = Math.round(width * sprite.height / sprite.width);
      const pad = Math.ceil(width * .076);
      if (skin.width !== width || skin.height !== height + pad * 2) { skin.width = width; skin.height = height + pad * 2; }
      skinCtx.globalCompositeOperation = 'source-over';
      skinCtx.globalAlpha = 1;
      skinCtx.clearRect(0,0,skin.width,skin.height);
      skinCtx.imageSmoothingEnabled = !flat;
      const segmentCount = flat ? 18 : 30;
      for (let i = 0; i < segmentCount; i++) {
        const t = i / segmentCount;
        const phase = time * (species === 'drowncoil' ? 1.75 : 1.16) - 7.3*t + (entity.phase || .62);
        const wiggle = (1 - t) ** 1.7 * Math.sin(phase) * width * (species === 'drowncoil' ? .049 : .034);
        const flare = 1 + Math.sin(phase - .8) * Math.sin(Math.PI*t)**2 * (lunging ? .15 : .077);
        const segmentHeight = height*flare;
        const srcA = Math.round(t * sprite.width);
        const srcB = Math.round((i + 1) / segmentCount * sprite.width);
        const a = Math.round(t * width);
        const b = Math.round((i + 1) / segmentCount * width);
        skinCtx.drawImage(sprite,srcA,0,srcB-srcA,sprite.height,a,pad+wiggle+(height-segmentHeight)/2,b-a,segmentHeight);
      }
      washThroughWater(skinCtx,width,skin.height,entity,depth,zone);
      if (!flat) {
        skinCtx.globalCompositeOperation = 'source-atop';
        const fadeToTail = skinCtx.createLinearGradient(0,0,width,0);
        fadeToTail.addColorStop(0,'rgba(0,0,0,0)');
        fadeToTail.addColorStop(.18,'rgba(0,0,0,.06)');
        fadeToTail.addColorStop(.78,'rgba(0,0,0,.01)');
        fadeToTail.addColorStop(1,'rgba(0,0,0,0)');
        skinCtx.fillStyle = fadeToTail;
        skinCtx.fillRect(0,0,width,skin.height);
        for (let i = 0; i < 27; i++) {
          const r = randomAt(i,32);
          const a = ((r + time*.021) % 1 * .80 + .16) * width;
          const wave = Math.sin(a * .031 + time * .67 + randomAt(i,23) * 2.0);
          const b = pad + (.17 + randomAt(i,67) * .68) * height + wave*height*.09;
          const length = (.018 + randomAt(i,91) * .091) * width;
          const strength = (.055 + .12 * randomAt(i,29)) * (1-depth*.73) * (.77 + wave*.23);
          skinCtx.strokeStyle = `rgba(192,238,217,${strength})`;
          skinCtx.lineWidth = .62 + randomAt(i,101) * 1.8;
          skinCtx.beginPath();
          skinCtx.moveTo(a, b);
          skinCtx.bezierCurveTo(a+length*.25,b+length*.04,a+length*.75,b-length*.34,a+length,b-length*.47);
          skinCtx.stroke();
        }
      }
      skinCtx.globalCompositeOperation = 'source-over';
      seabedShadow(entity,depth,sprite.height/sprite.width);
      ctx.save();
      ctx.translate(x + Math.sin(time*.82+x*.011)*2.2,y);
      ctx.rotate(angle);
      ctx.globalAlpha = .95 - depth * .36;
      const fullHeight = size * skin.height / skin.width;
      ctx.drawImage(skin,-size/2,-fullHeight/2,size,fullHeight);
      ctx.restore();
      if (!lunging) {
        if (lunge === entity) lunge = undefined;
      } else if (lunge !== entity) {
        lunge = entity;
        waterFx.impact('breach', x + Math.cos(angle)*size*.33, y + Math.sin(angle)*size*.33, angle);
      }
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

    function prepareBoat(state, dt, advancing) {
      const b = state.boat;
      const speed = Math.hypot(b.vx, b.vy);
      const travel = clamp(speed / 140,0,1);
      const wave = b.x * .009 + b.y * .015 - time * .58;
      const angle = b.angle + Math.sin(wave * 1.65) * (.025 - travel * .012);
      const x = b.x + Math.sin(wave) * (1.0 - travel * .65);
      const y = b.y + Math.cos(wave * 1.25) * (1.45 - travel * .88);
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      waterFx.track('skiff', x, y, angle, 77, advancing ? speed : 0);
      const effort = advancing ? clamp((speed-14) / 66, 0, 1) : 0;
      const sailing = state.gear.sail ? clamp((speed - 110) / 55, 0, 1) : 0;
      const rowing = state.line?.phase === 'towing' ? effort * .29 : effort * (1 - sailing);
      rowPower += (rowing - rowPower) * (1 - Math.exp(-8 * dt));
      const before = rowPhase;
      rowPhase += dt * (.76 + travel * .49) * Math.min(1, rowPower * 3);
      const oars = [];
      if (rowPower > .025) {
        for (const side of [-1,1]) {
          const delay = side * .052 + 1;
          const cycle = rowPhase + delay;
          const phase = cycle % 1;
          const drive = phase < .5;
          const sweep = .5 - Math.cos(phase * TAU) * .5;
          const dip = drive ? Math.sin(phase * TAU) ** .7 : 0;
          const lift = !drive ? Math.sin((phase - .5) * TAU) : 0;
          const tipX = -16 + (39 - 51 * sweep) * rowPower;
          const tipY = side * (11 + (21 + Math.sin(sweep * Math.PI) * 5 - lift * 5) * rowPower);
          const strength = (.38 + travel * .60) * rowPower;
          if (rowPower > .22) {
            const entry = Math.floor(cycle) > Math.floor(before + delay);
            const release = Math.floor(cycle + .5) > Math.floor(before + delay + .5);
            if (entry || release) {
              waterFx.stroke(x + cos * tipX - sin * tipY, y + sin * tipX + cos * tipY,
                angle, side, strength, release);
            }
          }
          oars.push({side, tipX, tipY, dip, lift});
        }
      }
      return {x, y, angle, cos, sin, speed, oars};
    }

    function boat(state, pose) {
      const {x, y, angle, cos, sin, speed, oars} = pose;
      if (state.tow) {
        const tow = state.tow;
        ctx.strokeStyle = 'rgba(218,207,158,.65)';
        ctx.lineWidth = 1.15;
        ctx.beginPath();
        ctx.moveTo(x + cos * 24, y + sin * 24);
        ctx.quadraticCurveTo((x + tow.x)/2, (y + tow.y)/2 + 7, tow.x, tow.y);
        ctx.stroke();
      }
      drawSprite('skiff', x-3, y+8, 79, angle, .50, 0, true);
      if (oars.length) {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(angle);
        ctx.lineCap = 'round';
        for (const {side, tipX, tipY, dip, lift} of oars) {
          const pivotY = side * 8;
          const dx = tipX + 5;
          const dy = tipY - pivotY;
          const length = Math.hypot(dx, dy);
          const tx = dx / length;
          const ty = dy / length;
          const edgeX = -ty * (1.75 + (1 - lift) * 1.35);
          const edgeY = tx * (1.75 + (1 - lift) * 1.35);
          const baseX = tipX - tx * 11;
          const baseY = tipY - ty * 11;
          ctx.strokeStyle = `rgba(12,44,51,${.34 - dip * .19})`;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(-4,pivotY+2);
          ctx.lineTo(tipX+1,tipY+3+lift*2);
          ctx.stroke();
          ctx.strokeStyle = '#b78754';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(-5,pivotY);
          ctx.lineTo(baseX,baseY);
          ctx.stroke();
          ctx.fillStyle = dip > .30 ? '#91a78b' : '#d6aa6d';
          ctx.beginPath();
          ctx.moveTo(baseX,baseY);
          ctx.quadraticCurveTo(tipX - tx * 7 + edgeX, tipY - ty * 7 + edgeY, tipX + edgeX*.74, tipY + edgeY*.74);
          ctx.quadraticCurveTo(tipX+tx*2,tipY+ty*2,tipX-edgeX,tipY-edgeY);
          ctx.quadraticCurveTo(tipX-tx*8-edgeX,tipY-ty*8-edgeY,baseX,baseY);
          ctx.fill();
          ctx.strokeStyle = dip > .30 ? '#b1ba98' : '#eacf8c';
          ctx.lineWidth = .85;
          ctx.beginPath();
          ctx.moveTo(tipX - tx * 8 + edgeX*.33,tipY - ty * 8 + edgeY*.33);
          ctx.lineTo(tipX - tx + edgeX*.58,tipY - ty + edgeY*.58);
          ctx.stroke();
        }
        ctx.restore();
      }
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
    }

    function stirFloat(line, angle) {
      if (!line) {
        previousLine = undefined;
        return;
      }
      const {phase, elapsed} = line;
      if (line !== previousLine || phase !== previousLinePhase) {
        previousLine = line;
        previousLinePhase = phase;
        nextFloatStir = elapsed + (phase === 'bite' ? .34 : phase === 'towing' ? .33 : .76);
      }
      if (elapsed < nextFloatStir) return;
      waterFx.impact(phase === 'towing' ? 'swim' : phase === 'bite' ? 'strike' : 'bob', line.x, line.y, angle);
      nextFloatStir = elapsed + (phase === 'bite' ? .41 : phase === 'towing' ? .52 : 1.16);
    }

    function fishingLine(line, pose) {
      if (!line) return;
      const atX = pose.x + pose.cos * 36;
      const atY = pose.y + pose.sin * 36 - 3;
      const tugging = line.phase === 'towing';
      const biting = line.phase === 'bite';
      const flight = castFlight ? (time - castFlight.at) / castFlight.duration : 1;
      const travel = 1 - (1 - clamp(flight, 0, 1)) ** 1.25;
      const bob = Math.sin(time * (biting ? 17 : tugging ? 9 : 2.6)) * (biting ? 3.2 : tugging ? 2 : .9);
      const sway = Math.sin(time * 2.08 + line.x*.02) * (biting ? 1.6 : .74);
      const surfaceX = atX + (line.x + sway - atX) * travel;
      const surfaceY = atY + (line.y + bob - atY) * travel;
      const lift = Math.sin(Math.PI * travel) * (castFlight ? 23 : 0);
      const x = surfaceX + lift * .19;
      const y = surfaceY - lift;
      const slack = (tugging ? .6 : (biting ? 2 : 8) + Math.sin(time * 2.2)*1.9) * travel;
      const lit = biting && bob < 1;
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineWidth = 1;
      ctx.strokeStyle = 'rgba(236,224,183,.69)';
      ctx.beginPath();
      ctx.moveTo(atX, atY);
      ctx.quadraticCurveTo((x + atX) / 2, (y + atY) / 2 + slack, x, y);
      ctx.stroke();
      ctx.fillStyle = `rgba(16,48,65,${.63 - lift * .017})`;
      ctx.beginPath();
      ctx.ellipse(surfaceX + 1.4, surfaceY + 2.2, 5.4, 3, .15, 0, TAU);
      ctx.fill();
      ctx.fillStyle = lit ? '#ef9664' : '#cb7457';
      ctx.beginPath();
      ctx.ellipse(x,y-1.7,3.2,3.95 - Math.max(0,bob)*.23,sway*.24,0,TAU);
      ctx.fill();
      ctx.fillStyle = lit ? '#fff2c6' : '#ead4a2';
      ctx.fillRect(x-1.7,y-4.4,2.9,2.2);
      ctx.restore();
    }

    function waterEvents(state) {
      for (const impact of pendingImpacts) {
        if (impact.type === 'cast' && state.line) {
          const distance = Math.hypot(impact.x - state.boat.x, impact.y - state.boat.y);
          castFlight = {line:state.line, at:time, duration:.14 + Math.min(.12,distance*.0005)};
          continue;
        }
        if (impact.type === 'harpoon') {
          const angle = Math.atan2(impact.y - impact.fromY, impact.x - impact.fromX);
          harpoons.push({...impact, at: time, angle});
          continue;
        }
        const angle = Math.atan2(impact.y - state.boat.y, impact.x - state.boat.x);
        waterFx.impact(impact.type, impact.x, impact.y, angle);
      }
      pendingImpacts.length = 0;
      if (castFlight && castFlight.line !== state.line) castFlight = undefined;
      if (castFlight && time - castFlight.at >= castFlight.duration) {
        const {x, y} = castFlight.line;
        waterFx.impact('cast', x, y, Math.atan2(y - state.boat.y, x - state.boat.x));
        castFlight = undefined;
      }
      for (let i = harpoons.length - 1; i >= 0; i--) {
        const shot = harpoons[i];
        const age = time - shot.at;
        if (shot.hit && !shot.splashed && age >= .20) {
          waterFx.impact('harpoon', shot.x, shot.y, shot.angle);
          shot.splashed = true;
        }
        if (age >= .64) harpoons.splice(i,1);
      }
    }

    function drawHarpoons() {
      for (const shot of harpoons) {
        const age = time - shot.at;
        const travel = Math.min(1, age / .20);
        const x = shot.fromX + (shot.x - shot.fromX) * travel;
        const y = shot.fromY + (shot.y - shot.fromY) * travel;
        const drop = Math.max(0,age - .20);
        ctx.strokeStyle = `rgba(239,211,164,${.85 * (1 - drop / .44)})`;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(shot.fromX, shot.fromY);
        ctx.quadraticCurveTo((shot.fromX+x)*.5,(shot.fromY+y)*.5 + drop*20, x, y);
        ctx.stroke();
      }
    }

    function event(e) {
      if (Number.isFinite(e.x) && Number.isFinite(e.y)) {
        if (e.type !== 'harpoon' || Number.isFinite(e.fromX)) pendingImpacts.push(e);
      }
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
        waterFx.reset();
        harpoons.length = 0;
        rowPower = 0;
        rowPhase = .74;
        previousLine = undefined;
        castFlight = undefined;
        lunge = undefined;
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
      waterFx.advance(time, flat, state.biome);
      waterEvents(state);
      const pose = prepareBoat(state,dt,state.time !== lastVoyageTime);
      lastVoyageTime = state.time;
      stirFloat(state.line, pose.angle);
      if (state.boss?.phase !== 'lunge') lunge = undefined;
      const islands = state.islands.filter(i => onScreen(i.x, i.y, i.size));
      for (const island of islands) rockWater(island);
      scatteredGrowth(world);
      const swimmers = [];
      const surfaceCraft = [];
      for (const e of [...state.creatures, ...state.schools]) {
        if (e.visible === false || e.spent) continue;
        if (!onScreen(e.x, e.y, Math.max(85, e.size * .8))) continue;
        if (e.species === 'raider') surfaceCraft.push(e);
        else swimmers.push({entity:e,depth:depthFor(e,state)});
      }
      if (state.tow) swimmers.push({entity:state.tow,depth:depthFor(state.tow,state)});
      swimmers.sort((a,b) => b.depth-a.depth);
      for (const {entity,depth} of swimmers) {
        const zone = world.biomeAt(entity.x,entity.y);
        if ((entity.species === 'cairnback' && entity !== state.tow) || entity.species === 'drowncoil') {
          leviathan(entity,state.boss,depth,zone);
        } else {
          const active = entity === state.tow || state.line?.targetId === entity.id || state.time < (entity.restUntil || 0);
          shoal(entity,active,depth,zone);
        }
      }
      paintSurface(view,time,flat);
      driftingGlints(world);
      for (const island of islands) shoreWash(island);
      for (const e of surfaceCraft) {
        const previous = craftPositions.get(e);
        const speed = previous && state.time > previous.at && state.time - previous.at < .25
          ? Math.hypot(e.x - previous.x, e.y - previous.y) / (state.time - previous.at) : 0;
        craftPositions.set(e,{x:e.x,y:e.y,at:state.time});
        waterFx.track(e.id,e.x,e.y,e.angle,e.size,speed);
      }
      waterFx.draw(view);
      for (const e of surfaceCraft) {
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
      }
      for (const island of islands) {
        const art = islandArt(island);
        const angle = island.angle || 0;
        drawSprite(art, island.x - island.size * .035, island.y + island.size * .065,
          island.size * 1.012, angle, .38, 0, true);
        drawSprite(art, island.x, island.y, island.size, angle);
      }
      if (onScreen(state.port.x, state.port.y, 80)) drawDock(state.port);
      drawHarpoons();
      boat(state, pose);
      fishingLine(state.line, pose);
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
