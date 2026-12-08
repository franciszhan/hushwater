(() => {
  'use strict';

  const TAU = Math.PI * 2;
  const trailLife = 1.44;
  const curlLife = 1.22;
  const presets = {
    bob:     { radius: 10, life: .88, energy: .41, spray: 0, spread: 1.03 },
    cast:    { radius: 23, life: 1.05, energy: .82, spray: 6, spread: .87 },
    bite:    { radius: 34, life: .90, energy: 1.39, spray: 11, spread: .86 },
    strike:  { radius: 21, life: .63, energy: .90, spray: 3, spread: .87 },
    tug:     { radius: 37, life: 1.09, energy: .94, spray: 7, spread: .59 },
    catch:   { radius: 49, life: 1.36, energy: 1.06, spray: 12, spread: .8 },
    damage:  { radius: 47, life: 1.20, energy: 1.12, spray: 10, spread: .74 },
    wreck:   { radius: 77, life: 1.54, energy: 1.27, spray: 14, spread: .76 },
    escape:  { radius: 31, life: 1.02, energy: .70, spray: 6, spread: .65 },
    harpoon: { radius: 34, life: 1.04, energy: .97, spray: 8, spread: .7 },
    breach:  { radius: 86, life: 1.48, energy: 1.12, spray: 13, spread: .60 },
    swim:    { radius: 23, life: 1.28, energy: .57, spray: 0, spread: .56 },
  };
  const waterDrift = { shelf: [4, -2], kelp: [2, -1], shoal: [3.6, -.8], current: [13, -7], trench: [3.1, -2] };
  const clamp = (n, low, high) => Math.max(low, Math.min(high, n));

  function create(ctx) {
    const impulses = [];
    const trails = new Map();
    const maxPoints = 42;
    const curveX = new Float32Array(maxPoints);
    const curveY = new Float32Array(maxPoints);
    const radius = new Float32Array(maxPoints);
    const normalX = new Float32Array(maxPoints);
    const normalY = new Float32Array(maxPoints);
    const trough = '#082e41';
    const aqua = '#96cbb8';
    const pearly = '#e3edcc';
    const flashed = '#fff0c7';
    let now = 0;
    let flat = false;
    let drift = waterDrift.shelf;
    let serial = 0;

    function reset() {
      trails.clear();
      impulses.length = 0;
      serial = 0;
    }

    function advance(time, pixelMode, zone) {
      now = time;
      flat = pixelMode;
      drift = waterDrift[zone] || waterDrift.shelf;
      for (let i = impulses.length - 1; i >= 0; i--) {
        const mark = impulses[i];
        if (now - mark.at > mark.life) impulses.splice(i, 1);
      }
      for (const [id, flow] of trails) {
        while (flow.samples.length && now - flow.samples[0].at > trailLife) flow.samples.shift();
        if (now - flow.seen > trailLife) trails.delete(id);
      }
    }

    function track(id, x, y, angle, width, speed) {
      let flow = trails.get(id);
      if (!flow) {
        flow = { x, y, angle, width, speed: 0, seen: now, samples: [], head: {}, seed: ++serial * 2.39996 };
        trails.set(id, flow);
      }
      const step = Math.hypot(x - flow.x, y - flow.y);
      if (step > width * 1.7) flow.samples.length = 0;
      const elapsed = now - flow.seen;
      const active = speed > 9 && (!elapsed || step > elapsed * 3);
      flow.x = x;
      flow.y = y;
      flow.angle = angle;
      flow.width = width;
      flow.speed = active ? speed : 0;
      flow.seen = now;
      if (!active) return;

      const last = flow.samples.at(-1);
      const ax = Math.cos(angle);
      const ay = Math.sin(angle);
      const sx = x - ax * width * .5;
      const sy = y - ay * width * .5;
      const gap = last ? Math.hypot(sx - last.x, sy - last.y) : Infinity;
      const power = clamp(speed / 144, .08, 1.18);
      if (!last || now - last.at >= .036 && gap >= 3.3) {
        if (flow.samples.length >= maxPoints - 1) flow.samples.shift();
        flow.samples.push({ x: sx, y: sy, nx: -ay, ny: ax, at: now, drift, power });
      }
      const head = flow.head;
      head.visible = !!last && now - last.at < .036 && gap > .7;
      head.x = sx;
      head.y = sy;
      head.nx = -ay;
      head.ny = ax;
      head.at = now;
      head.drift = drift;
      head.power = power;
    }

    function add(mark) {
      if (impulses.length >= 34) impulses.shift();
      mark.seed = ++serial * 2.39996;
      mark.at = now;
      mark.drift = drift;
      impulses.push(mark);
    }

    function impact(type, x, y, angle = 0) {
      const preset = presets[type];
      if (preset) add({ ...preset, type, x, y, angle });
    }

    function stroke(x, y, angle, side, strength, release = false) {
      const power = clamp(strength, 0, 1.2);
      if (power <= .04) return;
      add({ type: 'oar', x, y, angle, side, release, energy: power,
        life: release ? curlLife : .67, radius: release ? 22 : 13, spray: release ? 5 : 4 });
    }

    function normals(count) {
      for (let i = 0; i < count; i++) {
        const before = Math.max(0, i - 1);
        const after = Math.min(count - 1, i + 1);
        const dx = curveX[after] - curveX[before];
        const dy = curveY[after] - curveY[before];
        const length = Math.hypot(dx, dy) || 1;
        normalX[i] = -dy / length;
        normalY[i] = dx / length;
      }
    }

    function ribbon(count, color, alpha, breadth, offset = 0) {
      if (count < 2 || alpha < .016) return;
      ctx.fillStyle = color;
      ctx.globalAlpha = clamp(alpha, 0, 1);
      ctx.beginPath();
      for (let i = 0; i < count; i++) {
        const w = radius[i] * breadth + offset;
        const x = curveX[i] + normalX[i] * w;
        const y = curveY[i] + normalY[i] * w;
        if (i) ctx.lineTo(x, y);
        else ctx.moveTo(x, y);
      }
      for (let i = count - 1; i >= 0; i--) {
        const w = radius[i] * -breadth + offset;
        ctx.lineTo(curveX[i] + normalX[i] * w, curveY[i] + normalY[i] * w);
      }
      ctx.closePath();
      ctx.fill();
    }

    function crest(count, energy, glint = pearly) {
      normals(count);
      ribbon(count, trough, energy * .57, 2.05, 1.2);
      ribbon(count, aqua, energy * .34, 2.44, -1.05);
      ribbon(count, glint, energy * (flat ? .52 : .68), flat ? 1.16 : .86, -.65);
    }

    // Shape a wave front as paint, with soft spread under a broken crest.
    function arc(x, y, heading, extent, progress, rx, ry, wave, seed, thickness, energy, glint) {
      const count = flat ? 9 : 15;
      const cos = Math.cos(heading);
      const sin = Math.sin(heading);
      for (let i = 0; i < count; i++) {
        const u = i / (count - 1);
        const a = progress + extent * u;
        const bulge = 1 + Math.sin(3 * a + seed) * wave + Math.sin(7 * a - seed * .7) * wave * .4;
        const px = Math.cos(a) * rx * bulge;
        const py = Math.sin(a) * ry * (bulge - .04 * u);
        curveX[i] = x + cos * px - sin * py;
        curveY[i] = y + sin * px + cos * py;
        const taper = Math.sin(Math.PI * u) ** .79;
        radius[i] = .04 + thickness * taper * (.78 + Math.sin(u * 20 + seed) * .22);
      }
      crest(count, energy, glint);
    }

    function glint(x, y, angle, length, width) {
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      if (flat) {
        x = Math.round(x / 2) * 2;
        y = Math.round(y / 2) * 2;
      }
      ctx.moveTo(x - cos * length * .45, y - sin * length * .45);
      ctx.lineTo(x + sin * width, y - cos * width);
      ctx.lineTo(x + cos * length * .55, y + sin * length * .55);
      ctx.lineTo(x - sin * width * .78, y + cos * width * .78);
      ctx.closePath();
    }

    function droplets(mark, x, y, p) {
      if (!mark.spray || p >= .64) return;
      const flight = 1 - (1 - p) ** 3;
      const lifted = Math.sin(Math.min(1, p * 1.65) * Math.PI);
      ctx.fillStyle = mark.type === 'bite' || mark.type === 'strike' ? flashed : pearly;
      ctx.globalAlpha = clamp(mark.energy * .85 * (1 - p / .64) ** 1.35, 0, 1);
      ctx.beginPath();
      for (let i = 0; i < mark.spray; i++) {
        const a = mark.angle + mark.seed + i * 2.39996;
        const s = .44 + .54 * (Math.sin(mark.seed + i * 11.39) * .5 + .5);
        const range = mark.radius * (.12 + flight * s * .81);
        const dx = Math.cos(a) * range;
        const dy = Math.sin(a) * range * .78 - lifted * (2.1 + s * 6.2);
        glint(x + dx, y + dy, a + lifted * .3, (1.4 + s * 4.1) * (1 - p * .4), .5 + s * 1.03);
      }
      ctx.fill();
    }

    function drawImpulse(mark) {
      const age = Math.max(0, now - mark.at);
      const p = age / mark.life;
      const strength = mark.energy * Math.min(1, .23 + age * 16) * (1 - p) ** 1.52;
      const x = mark.x + mark.drift[0] * age;
      const y = mark.y + mark.drift[1] * age;
      const contact = mark.type === 'bite' ? .32 : .22;
      const reach = mark.radius * (contact + .97 * p - .18 * p * p);
      if (mark.type === 'oar') {
        const curl = mark.seed + mark.side * p * 1.16;
        arc(x, y, mark.angle, mark.side * 3.5, curl, reach * 1.25, reach * .72,
          .14, mark.seed, 1.55, strength);
        if (mark.release) {
          const dx = Math.cos(mark.angle) * 7 - Math.sin(mark.angle) * mark.side * 4.6;
          const dy = Math.sin(mark.angle) * 7 + Math.cos(mark.angle) * mark.side * 4.6;
          arc(x - dx, y - dy, mark.angle + .23, -mark.side * 2.42, curl + 1.27, reach * .84, reach * .65,
            .12, mark.seed, 1.43, strength * .71);
        }
      } else {
        const burst = mark.spray > 5;
        const tint = mark.type === 'bite' || mark.type === 'strike' ? flashed : pearly;
        const turn = mark.seed + p * .27;
        arc(x, y, mark.angle, burst ? 2.74 : 1.89, turn, reach, reach * mark.spread,
          .105, mark.seed, burst ? 1.86 : 1.14, strength, tint);
        arc(x - 1.9 * p, y + 1.3 * p, mark.angle, burst ? 1.49 : 1.14, turn + 3.24,
          reach * 1.11, reach * mark.spread * .94, .13, mark.seed + 1.1, 1.15, strength * .69, tint);
        if (burst && p > .12) {
          const inner = mark.radius * (.13 + .71 * p);
          arc(x + 2.6, y + 2.4, mark.angle, 1.28, turn + 4.77, inner, inner * mark.spread,
            .12, mark.seed + .58, 1.13, strength * .57 * Math.min(1, (p - .12) * 6), tint);
        }
      }
      droplets(mark, x, y, p);
    }

    function bow(flow) {
      const energy = clamp((flow.speed - 9) / 130, 0, 1);
      if (energy <= 0) return;
      const cos = Math.cos(flow.angle);
      const sin = Math.sin(flow.angle);
      for (const side of [-1, 1]) {
        const slip = Math.sin(now * 4.3 + flow.seed + side * 1.67);
        const count = 11;
        for (let i = 0; i < count; i++) {
          const k = i / (count - 1);
          const x = flow.width * (.548 - k * (.63 + slip * .034));
          const y = flow.width * side * (.027 + .27 * Math.sin(Math.PI * (k * .65)) + slip * k * .02);
          curveX[i] = flow.x + cos * x - sin * y;
          curveY[i] = flow.y + sin * x + cos * y;
          radius[i] = (.07 + 1.84 * Math.sin(k * Math.PI) ** .66) * (.76 + .24 * Math.sin(15 * k + flow.seed));
        }
        crest(count, energy * (.41 + .095 * slip));
      }
    }

    function drawWake(flow) {
      const count = flow.samples.length;
      if (count < 2) return;
      const hull = flow.width;

      for (let i = 0; i < count; i++) {
        const sample = flow.samples[i];
        const age = now - sample.at;
        const depth = age / trailLife;
        curveX[i] = sample.x + sample.drift[0] * age;
        curveY[i] = sample.y + sample.drift[1] * age;
        radius[i] = hull * (.20 + depth * .26) * (1 - depth) ** .86 * (.56 + sample.power * .38);
      }
      normals(count);
      ribbon(count, trough, .051, 2.10, 1.6);
      ribbon(count, trough, .067, 1.38, .4);
      ribbon(count, aqua, .077, .66, -1.1);

      for (const side of [-1, 1]) {
        for (let i = 0; i < count; i++) {
          const sample = flow.samples[i];
          const prior = flow.samples[Math.max(0,i - 2)];
          const next = flow.samples[Math.min(count - 1,i + 2)];
          const shear = .38 + (.5 + .5 * (prior.nx * next.nx + prior.ny * next.ny)) * .62;
          const age = now - sample.at;
          const depth = age / trailLife;
          const phase = sample.at * 18 + flow.seed + side * 2.42;
          const wave = Math.sin(phase) * .70 + Math.sin(phase * 1.91 + 1.13) * .30;
          const edge = side * hull * (.14 + shear * (.29 + side * .05) * depth + wave * (.012 + .024 * depth));
          curveX[i] = sample.x + sample.drift[0] * age + sample.nx * edge;
          curveY[i] = sample.y + sample.drift[1] * age + sample.ny * edge;
          radius[i] = sample.power * shear * (1 - depth) ** 1.68 * (1.6 + Math.max(0, wave + .20) * 3.2);
        }
        normals(count);
        ribbon(count, trough, .17, 1.54, 1.4);
        ribbon(count, aqua, .13, 1.18, -.70);
        for (let i = 0; i < count; i++) {
          const phase = flow.samples[i].at * 27 + flow.seed + side * 4.38;
          const foam = Math.sin(phase) + .59 * Math.sin(phase * .61 + 1.6);
          radius[i] *= Math.max(0, foam - .38) ** 1.4 * .78;
        }
        ribbon(count, aqua, .24, 1.18, -.5);
        ribbon(count, pearly, flat ? .35 : .40, .66, -.9);
      }

      // Brief patches of blade and keel turbulence drift off either side of the stern.
      const glintCount = Math.min(count, 28);
      for (let i = 0; i < glintCount; i++) {
        const sample = flow.samples[count - 1 - i];
        const age = now - sample.at;
        const p = age / trailLife;
        const scatter = Math.sin(sample.at * 116 + flow.seed);
        if (scatter < -.08 || p > .76) continue;
        const length = (3.2 + scatter * 8.7) * (1 - p) ** .78;
        const spread = Math.sin(sample.at * 67 + flow.seed) * hull * (.15 + .30 * p);
        const x = sample.x + sample.nx * spread + sample.drift[0] * age;
        const y = sample.y + sample.ny * spread + sample.drift[1] * age;
        const heading = Math.atan2(-sample.nx, sample.ny) + scatter * .33;
        const bright = sample.power * (1 - p) ** 1.78 * (.16 + scatter * .29);
        ctx.fillStyle = aqua;
        ctx.globalAlpha = bright * .54;
        ctx.beginPath();
        glint(x, y+1.3, heading, length*1.24, 1.35 + scatter*1.2);
        ctx.fill();
        ctx.fillStyle = pearly;
        ctx.globalAlpha = bright;
        ctx.beginPath();
        glint(x, y, heading, length, .49 + scatter*.92);
        ctx.fill();
      }
    }

    function draw(view) {
      const right = view.x + view.width / view.scale;
      const bottom = view.y + view.height / view.scale;
      function visible(x, y, spare) {
        return x > view.x - spare && x < right + spare && y > view.y - spare && y < bottom + spare;
      }

      ctx.save();
      for (const flow of trails.values()) {
        if (!visible(flow.x, flow.y, 340)) continue;
        const attached = flow.speed > 0 && flow.seen === now && flow.head.visible;
        if (attached) flow.samples.push(flow.head);
        drawWake(flow);
        if (attached) flow.samples.pop();
        if (flow.seen === now) bow(flow);
      }
      for (const mark of impulses) {
        if (visible(mark.x, mark.y, mark.radius * 1.5 + 24)) drawImpulse(mark);
      }
      ctx.restore();
    }

    return { reset, advance, track, stroke, impact, draw };
  }

  globalThis.HushWaterEffects = { create };
})();
