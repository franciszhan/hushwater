// PROTOTYPE - NOT FOR PRODUCTION
// The wider bestiary: crabs, turtles, crocodiles, sharks, whales and the rest, for eight kinds of water.
// Each animal is one row of a table: a body plan, a palette and a few switches. The plan paints its poster at load
// time (seen from above, facing right), so none of these need image files.
(() => {
  'use strict';
  const { lin, rad, shape, dot, eye, strap, torso, fluke, both, over, brush, MID, TAU } = globalThis.HushLegends.paintbox;

  function pattern(c, p, o, x0, x1, half) {
    over(c, () => {
      if (o.mark === 'stripes') for (let x = x0 + 60; x < x1 - 50; x += 30) strap(c, x, MID - half, x + 10, MID + half, 5, p[1]);
      if (o.mark === 'bands') for (const x of [x0 + 70, (x0 + x1) / 2, x1 - 78]) { strap(c, x, MID - half - 4, x, MID + half + 4, 13, p[2]); }
      if (o.mark === 'spots') for (let i = 0; i < 26; i++) dot(c, x0 + 50 + (i * 53) % (x1 - x0 - 110), MID - half * .7 + (i * 37) % (half * 1.4), 4 + (i % 3) * 2, p[3]);
      if (o.mark === 'saddle') strap(c, x1 - 60, MID, x0 + 30, MID, half * .5, p[1]);
      if (o.mark === 'line') { strap(c, x1 - 20, MID - half * .45, x0 + 20, MID - half * .2, 4, p[3]); strap(c, x1 - 20, MID + half * .45, x0 + 20, MID + half * .2, 4, p[3]); }
      if (o.glow) for (let i = 0; i < 9; i++) both(c, () => dot(c, x0 + 60 + i * (x1 - x0 - 110) / 9, MID - half * .5, 4, o.glow));
    });
  }

  const plans = {
    fish(c, p, o) {
      const half = o.half || 46, x0 = o.x0 || 70, x1 = o.x1 || 420, fin = o.fin ?? 1;
      if (o.wings) both(c, () => shape(c, [[x1 - 100, MID - half * .5], [x1 - 140, MID - half - 96], [x1 - 250, MID - half - 110], [x1 - 300, MID - half - 70], [x1 - 200, MID - half * .6]], p[3]));
      both(c, () => shape(c, [[x1 - 110, MID - half * .6], [x1 - 150, MID - half - 34 * fin], [x1 - 205, MID - half - 24 * fin], [x1 - 170, MID - half * .5]], p[3]));
      if (o.spines) for (let i = 0; i < 8; i++) both(c, () => strap(c, x0 + 80 + i * 30, MID - half * .7, x0 + 50 + i * 30, MID - half - 46, 5, i % 2 ? p[2] : p[1]));
      fluke(c, x0 + 8, half * (o.tail || 1), p[3]);
      torso(c, x0, x1, half, lin(c, 0, MID - half, 0, MID + half, [p[2], p[0], p[1], p[0], p[2]]), o.belly || .6);
      pattern(c, p, o, x0, x1, half);
      if (o.sail) strap(c, x1 - 90, MID, x0 + 70, MID, 9, p[3]);
      if (o.bill) strap(c, x1 - 10, MID, 476, MID, 6, p[1]);
      if (o.barbels) both(c, () => { strap(c, x1 - 14, MID - 12, x1 + 40, MID - 54, 3, p[1], 10); strap(c, x1 - 20, MID - 16, x1 - 10, MID - 70, 2.5, p[1], -8); });
      if (o.lure) { strap(c, x1 - 50, MID, x1 + 30, MID - 20, 2.5, p[1], -14); dot(c, x1 + 34, MID - 20, 15, rad(c, x1 + 34, MID - 20, 15, ['#ffffff', o.lure, 'rgba(120,255,220,0)'])); dot(c, x1 + 34, MID - 20, 5, '#fffbe0'); }
      both(c, () => eye(c, x1 - 38, MID - half * .42, Math.max(5, half * .15), o.eye || '#f2cf5b'));
    },
    shark(c, p, o) {
      const half = o.half || 42, x0 = 60, x1 = o.hammer ? 392 : 430;
      both(c, () => shape(c, [[x1 - 120, MID - half * .6], [x1 - 170, MID - half - 74], [x1 - 236, MID - half - 84], [x1 - 196, MID - half * .5]], p[1]));
      both(c, () => shape(c, [[x0 + 90, MID - half * .3], [x0 + 60, MID - half - 22], [x0 + 30, MID - half - 18], [x0 + 56, MID - half * .2]], p[1]));
      shape(c, [[x0 + 24, MID], [x0 - 40, MID - half * 1.5], [x0 - 20, MID - half * .5], [x0 - 4, MID], [x0 - 20, MID + half * .9], [x0 - 34, MID + half * 1.1]], p[1]);
      torso(c, x0, x1, half, lin(c, 0, MID - half, 0, MID + half, [p[2], p[0], p[1], p[0], p[2]]), .66);
      pattern(c, p, o, x0, x1, half);
      strap(c, x1 - 150, MID, x1 - 230, MID, 7, p[1]);
      if (o.hammer) { shape(c, [[x1 + 34, MID], [x1 + 22, MID - 78], [x1 - 6, MID - 82], [x1 - 6, MID + 82], [x1 + 22, MID + 78]], p[0]); both(c, () => eye(c, x1 + 10, MID - 74, 6, '#e9e2c0')); }
      else both(c, () => eye(c, x1 - 34, MID - half * .5, 5, o.eye || '#e9e2c0'));
      over(c, () => { for (let i = 0; i < 4; i++) both(c, () => strap(c, x1 - 84 - i * 9, MID - half * .25, x1 - 90 - i * 9, MID - half * .7, 1.6, p[1])); });
    },
    whale(c, p, o) {
      const half = o.half || 74, x0 = 76, x1 = o.tusk ? 372 : 440;
      both(c, () => shape(c, [[x1 - 110, MID - half * .7], [x1 - 150, MID - half - 46], [x1 - 220, MID - half - 54], [x1 - 190, MID - half * .6]], p[1]));
      shape(c, [[x0 + 22, MID], [x0 - 10, MID - 26], [x0 - 60, MID - half * 1.25], [x0 - 34, MID - 8], [x0 - 34, MID + 8], [x0 - 60, MID + half * 1.25], [x0 - 10, MID + 26]], p[1]);
      torso(c, x0, x1, half, lin(c, 0, MID - half, 0, MID + half, [p[2], p[0], p[1], p[0], p[2]]), .74);
      pattern(c, p, o, x0, x1, half);
      if (o.tusk) strap(c, x1 - 8, MID - 6, 476, MID - 14, 4.5, '#f4efdc');
      dot(c, x1 - 70, MID, 6, p[1], .6);
      both(c, () => eye(c, x1 - 52, MID - half * .62, 4.5, '#dfe8ea'));
    },
    eel(c, p, o) {
      const n = 46, amp = o.amp || 44, fat = o.fat || 20;
      const at = i => [444 - i * 8.8, MID + Math.sin(i * .30 + 1) * amp * Math.min(1, i / 8)];
      if (o.frills) for (let i = 4; i < n; i += 3) { const [x, y] = at(i); both.call(null, c, () => 0); for (const s of [-1, 1]) shape(c, [[x, y], [x - 10, y + s * (fat + 22)], [x - 26, y + s * (fat + 30)], [x - 18, y + s * 6]], i % 2 ? p[3] : p[2]); }
      for (let i = n - 1; i >= 0; i--) { const [x, y] = at(i); dot(c, x, y, fat * (1 - .78 * i / n) * (i < 3 && o.mouth ? 1.9 : 1), i % 2 || !o.rings ? p[0] : p[1]); }
      over(c, () => { for (let i = 0; i < n; i++) { const [x, y] = at(i); dot(c, x, y, fat * .34 * (1 - .7 * i / n), p[2]); if (o.glow && i % 4 === 0) dot(c, x, y, 3.5, o.glow); } });
      const [hx, hy] = at(0);
      if (o.mouth) { shape(c, [[hx + 34, hy], [hx + 6, hy - 34], [hx - 20, hy - 30], [hx - 20, hy + 30], [hx + 6, hy + 34]], p[1]); shape(c, [[hx + 34, hy], [hx + 10, hy - 16], [hx - 4, hy], [hx + 10, hy + 16]], '#10090d'); }
      for (const s of [-1, 1]) eye(c, hx + 4, hy + s * fat * .55, 4.5, o.eye || '#f2e6a6');
    },
    ray(c, p, o) {
      strap(c, 180, MID, 14, MID + (o.curl ? 30 : 0), 7, p[1], 10);
      shape(c, [[450, MID], [392, MID - 40], [300, MID - 150], [208, MID - 96], [150, MID - 20], [150, MID + 20], [208, MID + 96], [300, MID + 150], [392, MID + 40]], rad(c, 300, MID, 190, [p[0], p[0], p[1]]));
      over(c, () => {
        shape(c, [[430, MID], [340, MID - 36], [200, MID - 14], [200, MID + 14], [340, MID + 36]], p[2]);
        if (o.mark === 'spots') for (let i = 0; i < 22; i++) dot(c, 190 + (i * 61) % 210, MID - 110 + (i * 43) % 220, 5 + i % 3 * 2, p[3]);
      });
      if (o.horns) both(c, () => shape(c, [[430, MID - 26], [472, MID - 40], [470, MID - 22], [440, MID - 12]], p[1]));
      both(c, () => eye(c, 398, MID - 30, 6, '#e9e2c0'));
    },
    turtle(c, p, o) {
      both(c, () => { shape(c, [[330, MID - 62], [380, MID - 134], [330, MID - 150], [266, MID - 110], [276, MID - 70]], p[1]); shape(c, [[150, MID - 56], [104, MID - 104], [78, MID - 88], [120, MID - 40]], p[1]); });
      strap(c, 130, MID, 84, MID, 8, p[1]);
      shape(c, [[430, MID], [404, MID - 26], [362, MID - 26], [350, MID], [362, MID + 26], [404, MID + 26]], p[1]);
      const shell = [[364, MID], [336, MID - 66], [250, MID - 90], [164, MID - 70], [124, MID], [164, MID + 70], [250, MID + 90], [336, MID + 66]];
      shape(c, shell.map(([x, y]) => [240 + (x - 240) * 1.07, MID + (y - MID) * 1.08]), o.spiky ? p[1] : p[2]);
      shape(c, shell, rad(c, 250, MID, 130, [p[0], p[0], p[3]]));
      over(c, () => {
        c.strokeStyle = p[1]; c.lineWidth = 4; c.lineJoin = 'round';
        if (o.leather) for (const dy of [-44, -22, 0, 22, 44]) { c.beginPath(); c.moveTo(350, MID + dy * .8); c.quadraticCurveTo(250, MID + dy * 1.3, 140, MID + dy * .7); c.stroke(); }
        else { for (const [x, r] of [[310, 30], [246, 34], [182, 28]]) { c.beginPath(); for (let k = 0; k < 7; k++) { const a = k / 6 * TAU; c.lineTo(x + Math.cos(a) * r, MID + Math.sin(a) * r * 1.05); } c.stroke(); for (const s of [-1, 1]) { c.beginPath(); c.moveTo(x, MID + s * r); c.lineTo(x, MID + s * 86); c.stroke(); } } }
        if (o.moss) for (let i = 0; i < 16; i++) dot(c, 150 + (i * 47) % 200, MID - 60 + (i * 31) % 120, 9 + i % 4 * 4, i % 2 ? '#2f6b33' : '#4c8a34');
      });
      both(c, () => eye(c, 404, MID - 15, 4.5, '#1a1a16'));
    },
    crab(c, p, o) {
      const leg = o.long ? 1.6 : 1;
      both(c, () => {
        for (let k = 0; k < 4; k++) { const x = 270 - k * 34; strap(c, x, MID - 60, x - 10 - k * 6, MID - 60 - 46 * leg, 9, p[1], 6); strap(c, x - 10 - k * 6, MID - 58 - 46 * leg, x - 34 - k * 10, MID - 60 - 84 * leg, 6, p[0], -6); }
        if (!o.helmet) { strap(c, 292, MID - 54, 356, MID - 96, 13, p[1], -10); shape(c, [[350, MID - 84], [392, MID - 126], [432, MID - 104], [404, MID - 86], [428, MID - 70], [388, MID - 56]], p[3]); }
      });
      if (o.helmet) { strap(c, 150, MID, 30, MID, 9, p[1]); shape(c, [[400, MID], [360, MID - 96], [250, MID - 118], [170, MID - 84], [150, MID], [170, MID + 84], [250, MID + 118], [360, MID + 96]], rad(c, 290, MID, 150, [p[0], p[0], p[1]])); }
      else shape(c, [[320, MID], [304, MID - 72], [240, MID - 92], [176, MID - 70], [158, MID], [176, MID + 70], [240, MID + 92], [304, MID + 72]], rad(c, 250, MID, 110, [p[2], p[0], p[1]]));
      if (o.shell) { dot(c, 196, MID, 96, rad(c, 216, MID - 20, 110, [p[3], p[3], p[1]])); over(c, () => { c.strokeStyle = p[1]; c.lineWidth = 6; c.beginPath(); for (let a = 0; a < 15; a += .2) c.lineTo(196 + Math.cos(a) * a * 6, MID + Math.sin(a) * a * 6); c.stroke(); }); }
      over(c, () => { for (let i = 0; i < 12; i++) dot(c, 190 + (i * 41) % 110, MID - 50 + (i * 29) % 100, 4 + i % 3 * 2, p[3]); });
      both(c, () => { strap(c, 312, MID - 22, 334, MID - 30, 3, p[1]); dot(c, 337, MID - 31, 6, '#161210'); });
    },
    croc(c, p, o) {
      both(c, () => { for (const [x, back] of [[300, 1], [150, -1]]) { strap(c, x, MID - 34, x + back * 26, MID - 84, 13, p[1], 8); for (let k = -1; k <= 1; k++) strap(c, x + back * 26, MID - 82, x + back * 34 + k * 12, MID - 104, 3.5, p[2]); } });
      torso(c, 20, 372, 42, lin(c, 0, MID - 42, 0, MID + 42, [p[2], p[0], p[1], p[0], p[2]]), .66);
      shape(c, [[474, MID], [462, MID - 16], [384, MID - 22], [350, MID - 34], [330, MID], [350, MID + 34], [384, MID + 22], [462, MID + 16]], p[0]);
      over(c, () => {
        for (let i = 0; i < 22; i++) both(c, () => dot(c, 60 + i * 14, MID - 12 - Math.sin(i / 22 * Math.PI) * 10, 5, p[1], .8));
        for (let i = 0; i < 9; i++) strap(c, 80 + i * 30, MID - 40, 92 + i * 30, MID + 40, 4, p[1]);
      });
      for (let i = 0; i < 8; i++) both(c, () => dot(c, 396 + i * 9, MID - 19 + i * .5, 2, '#f4efdc'));
      both(c, () => { dot(c, 362, MID - 22, 9, p[1]); eye(c, 362, MID - 22, 5.5, o.eye || '#e8c53a'); dot(c, 464, MID - 6, 3, p[1]); });
    },
    jelly(c, p, o) {
      for (let i = 0; i < 9; i++) { const y = MID + (i - 4) * 16; c.lineCap = 'round'; c.strokeStyle = i % 2 ? p[1] : p[3]; c.lineWidth = 5 - Math.abs(i - 4) * .5; c.beginPath(); c.moveTo(300, y); c.bezierCurveTo(230, y + 26, 170, y - 26, 110 - (i % 3) * 30, y + 14); c.stroke(); }
      dot(c, 340, MID, 96, rad(c, 356, MID, 100, [p[2], p[0], p[1]]), .96);
      over(c, () => {
        for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; strap(c, 340, MID, 340 + Math.cos(a) * 92, MID + Math.sin(a) * 88, 3, p[2]); }
        if (o.glow) for (let k = 0; k < 16; k++) { const a = k / 16 * TAU; dot(c, 340 + Math.cos(a) * 70, MID + Math.sin(a) * 66, 5, o.glow); }
        dot(c, 340, MID, 30, p[3]);
      });
    },
    squid(c, p, o) {
      const arms = o.round ? 8 : 8;
      for (let i = 0; i < arms; i++) { const t = (i - (arms - 1) / 2) / arms; const reach = o.round ? [60 + (i % 2) * 30, MID + t * 280] : [50 + (i % 3) * 20, MID + t * 150]; strap(c, 230, MID + t * 60, reach[0], reach[1], o.round ? 15 : 10, i % 2 ? p[1] : p[0], t * (o.round ? -50 : -30)); }
      if (!o.round) both(c, () => { strap(c, 230, MID - 12, 30, MID - 40, 5, p[1], 22); dot(c, 34, MID - 40, 11, p[1], .6); });
      if (o.round) dot(c, 320, MID, 92, rad(c, 340, MID - 20, 110, [p[2], p[0], p[1]]), .86);
      else { both(c, () => shape(c, [[440, MID - 6], [410, MID - 66], [350, MID - 60], [380, MID - 20]], p[3])); shape(c, [[462, MID], [400, MID - 38], [250, MID - 46], [206, MID], [250, MID + 46], [400, MID + 38]], lin(c, 206, 0, 462, 0, [p[1], p[0], p[2]])); }
      pattern(c, p, o, 220, 440, 40);
      both(c, () => eye(c, 236, MID - 30, 10, o.eye || '#f4e8b0'));
    },
    shrimp(c, p, o) {
      both(c, () => { strap(c, 380, MID - 10, 474, MID - 84, 2.5, p[1], -20); for (let k = 0; k < 5; k++) strap(c, 300 - k * 34, MID - 30, 290 - k * 34, MID - 70, 4, p[1], 4); });
      if (o.claws) both(c, () => { strap(c, 356, MID - 26, 404, MID - 74, 11, p[1], -8); shape(c, [[396, MID - 62], [432, MID - 110], [470, MID - 92], [444, MID - 74], [466, MID - 56], [426, MID - 42]], p[3]); });
      if (o.mantis) both(c, () => { strap(c, 372, MID - 22, 428, MID - 40, 12, p[3], -12); dot(c, 436, MID - 40, 14, p[3]); });
      shape(c, [[104, MID], [40, MID - 54], [56, MID - 14], [30, MID], [56, MID + 14], [40, MID + 54]], p[3]);
      for (let k = 6; k >= 0; k--) dot(c, 120 + k * 40, MID, 30 + k * 3.4, k % 2 ? p[0] : p[2], .92);
      shape(c, [[430, MID], [400, MID - 34], [340, MID - 40], [330, MID], [340, MID + 40], [400, MID + 34]], p[0]);
      over(c, () => { for (let k = 0; k < 7; k++) strap(c, 106 + k * 40, MID - 44, 106 + k * 40, MID + 44, 2.5, p[1]); });
      both(c, () => { strap(c, 410, MID - 16, 428, MID - 30, 3, p[1]); dot(c, 430, MID - 31, 6.5, '#12100e'); });
    },
    star(c, p, o) {
      const n = o.arms || 5, pts = [];
      for (let i = 0; i < n * 2; i++) { const a = i / (n * 2) * TAU + .3, r = i % 2 ? 46 : 150; pts.push([240 + Math.cos(a) * r, MID + Math.sin(a) * r]); }
      shape(c, pts, rad(c, 240, MID, 150, [p[2], p[0], p[1]]));
      over(c, () => { for (let i = 0; i < n; i++) { const a = i / n * TAU + .3; for (let k = 1; k < 7; k++) dot(c, 240 + Math.cos(a) * k * 20, MID + Math.sin(a) * k * 20, 6 - k * .6, p[3]); } dot(c, 240, MID, 16, p[3]); });
    },
    frog(c, p, o) {
      both(c, () => { strap(c, 190, MID - 44, 150, MID - 110, 20, p[1], 14); strap(c, 150, MID - 106, 236, MID - 126, 12, p[0], -8); shape(c, [[232, MID - 124], [270, MID - 146], [262, MID - 126], [276, MID - 112]], p[3]); strap(c, 310, MID - 44, 352, MID - 92, 11, p[1], -6); shape(c, [[346, MID - 86], [380, MID - 110], [372, MID - 88], [384, MID - 74]], p[3]); });
      shape(c, [[400, MID], [372, MID - 56], [280, MID - 70], [176, MID - 52], [150, MID], [176, MID + 52], [280, MID + 70], [372, MID + 56]], rad(c, 290, MID, 130, [p[2], p[0], p[1]]));
      over(c, () => { for (let i = 0; i < 14; i++) dot(c, 180 + (i * 43) % 170, MID - 40 + (i * 29) % 80, 6 + i % 3 * 3, p[3]); });
      if (o.glow) dot(c, 250, MID, 26, rad(c, 250, MID, 26, ['#ffffff', o.glow, 'rgba(255,220,120,0)']));
      both(c, () => { dot(c, 366, MID - 40, 17, p[0]); eye(c, 370, MID - 40, 10, '#f0d24a'); });
    },
    slug(c, p, o) {
      both(c, () => { for (let k = 0; k < 9; k++) shape(c, [[360 - k * 30, MID - 30], [374 - k * 30, MID - 76], [350 - k * 30, MID - 96], [336 - k * 30, MID - 70]], k % 2 ? p[3] : p[2]); });
      torso(c, 70, 430, 40, lin(c, 0, MID - 40, 0, MID + 40, [p[2], p[0], p[1], p[0], p[2]]), .5);
      pattern(c, p, o, 70, 430, 40);
      both(c, () => { strap(c, 400, MID - 14, 446, MID - 46, 5, p[3]); dot(c, 448, MID - 47, 6, p[3]); });
    },
    nautilus(c, p, o) {
      for (let i = 0; i < 9; i++) strap(c, 340, MID + (i - 4) * 9, 440 + (i % 2) * 24, MID + (i - 4) * 26, 5, i % 2 ? p[3] : p[2], (i - 4) * -3);
      dot(c, 230, MID, 132, rad(c, 250, MID - 30, 150, [p[2], p[0], p[1]]));
      over(c, () => { for (let k = 0; k < 11; k++) { const a = -1.9 + k * .36; strap(c, 250, MID + 10, 250 + Math.cos(a) * 170, MID + 10 + Math.sin(a) * 170, 9, p[3], 24); } dot(c, 262, MID + 6, 30, p[2]); });
      eye(c, 336, MID - 44, 10, '#f4efdc');
    },
  };

  const motions = { fish: 'fish', shark: 'fish', whale: 'whale', eel: 'coil', ray: 'ray', turtle: 'turtle', crab: 'crab', croc: 'croc', jelly: 'jelly', squid: 'jelly', shrimp: 'newt', star: 'shell', frog: 'newt', slug: 'shell', nautilus: 'shell' };
  const baits = { fish: 'worm', shark: 'shrimp', whale: 'glow', eel: 'shrimp', ray: 'worm', turtle: 'shrimp', crab: 'worm', croc: 'shrimp', jelly: 'glow', squid: 'glow', shrimp: 'worm', star: 'none', frog: 'worm', slug: 'glow', nautilus: 'glow' };
  const grades = { C: ['Common', .44, 1], U: ['Uncommon', .30, .55], R: ['Rare', .16, 1], X: ['Colossal', .10, .3] };
  const waters = { shelf: 'Sunwash Shelf', reef: 'Coral Garden', kelp: 'Kelpwater', mangrove: 'Rootwater', shoal: 'Chalk Shoals', current: 'Ravel Current', trench: 'Blackglass Trench', ice: 'Frostmere' };

  // id, name, plan, water, size, grade, material, rod needed, crowns, palette [main, dark, light, accent], switches, journal line
  const rows = [
    ['greendrifter', 'Green Drifter', 'turtle', 'shelf', 124, 'U', 'plate', 2, 26, ['#7f9a52', '#3d5a3a', '#d9d6a4', '#5c7a3c'], {}, 'It rows with its front flippers and steers with the back ones, in no hurry at all.'],
    ['sandfiddler', 'Sand Fiddler', 'crab', 'shelf', 34, 'C', 'chitin', 1, 8, ['#e0a060', '#9a5a30', '#f6dfb0', '#d0502e'], {}, 'It runs sideways in short bursts and stops to wave one claw at nothing.'],
    ['bluebell', 'Bluebell Tang', 'fish', 'shelf', 22, 'C', 'scale', 1, 7, ['#2f7fe0', '#143a8a', '#9fd0ff', '#f2d03a'], { half: 62, mark: 'saddle', shoal: ['#2f7fe0', '#f2d03a', '#143a8a', '#9fd0ff'] }, 'A whole shoal turns at once, as if one fish had the idea and the rest agreed.'],
    ['moonsaucer', 'Moon Saucer', 'jelly', 'shelf', 62, 'C', 'ink', 1, 9, ['#cfe6f4', '#8fb6d8', '#ffffff', '#f4b8d8'], {}, 'It opens and closes like a slow hand. The current decides where it goes.'],
    ['sunstar', 'Sunstar', 'star', 'shelf', 46, 'C', 'chitin', 1, 8, ['#f08a3a', '#b9401f', '#ffd28a', '#fff0c0'], { arms: 9 }, 'Nine arms and no front. It has been crossing the same rock for a week.'],
    ['hawkbill', 'Hawkbill Elder', 'turtle', 'shelf', 236, 'R', 'plate', 3, 70, ['#b9763c', '#5a3420', '#f0d9a0', '#7a4a26'], { moss: true }, 'Old enough to carry a garden on its back, and a smaller turtle in the garden.'],
    ['emberclown', 'Ember Clown', 'fish', 'reef', 20, 'C', 'scale', 1, 8, ['#f0742a', '#a8401a', '#ffffff', '#1a1a1a'], { half: 56, mark: 'bands', shoal: ['#f0742a', '#ffffff', '#f0742a', '#1a1a1a'] }, 'It never goes further from its anemone than it can get back in one dart.'],
    ['parrotbeak', 'Parrotbeak', 'fish', 'reef', 66, 'U', 'scale', 2, 18, ['#2fc0a8', '#16706a', '#b8f0d0', '#f06a9a'], { half: 60, mark: 'spots' }, 'You hear it before you see it: a crunching, as it bites the coral into sand.'],
    ['lionfin', 'Lionfin', 'fish', 'reef', 72, 'U', 'fiber', 2, 22, ['#c0503a', '#6a2018', '#f6e6d0', '#f6e6d0'], { spines: true, mark: 'stripes', fierce: 1 }, 'It hangs still with every spine spread and lets small fish come to it.'],
    ['reefprowler', 'Reef Prowler', 'shark', 'reef', 214, 'R', 'hide', 3, 64, ['#8a9aa0', '#4a565c', '#e6ece8', '#22282c'], { fierce: 2 }, 'It moves only its tail. Everything in front of the tail is perfectly still.'],
    ['laceslug', 'Lace Slug', 'slug', 'reef', 30, 'C', 'ink', 1, 9, ['#f4f0ff', '#8a5ad0', '#ffffff', '#f06a2a'], { mark: 'line' }, 'Bright enough to be seen from the boat, which is how it says it tastes bad.'],
    ['thumper', 'Thumper Shrimp', 'shrimp', 'reef', 44, 'U', 'chitin', 2, 20, ['#2fb070', '#16603a', '#f0d040', '#e03a5a'], { mantis: true, fierce: 1 }, 'It punches hard enough to crack a shell and, it turns out, to dent a hull.'],
    ['coralpipe', 'Coral Pipefish', 'eel', 'reef', 52, 'C', 'fiber', 1, 9, ['#f0b040', '#b06a1a', '#fff0b0', '#fff0b0'], { fat: 11, amp: 18, rings: true }, 'A straw with eyes. It swims upright among the sea fans and thinks it is one.'],
    ['sunflake', 'Sunflake', 'fish', 'reef', 26, 'C', 'scale', 1, 8, ['#f6d83a', '#b08a1a', '#fff8c0', '#1a1a1a'], { half: 74, x0: 110, x1: 400, mark: 'stripes', shoal: ['#f6d83a', '#fff8c0', '#f6d83a', '#1a1a1a'] }, 'Flat as a coin and turned sideways to you most of the time, for the same reason.'],
    ['kelpstalker', 'Kelp Stalker', 'crab', 'kelp', 72, 'U', 'chitin', 2, 19, ['#6a8a3a', '#34481e', '#b8c878', '#8a5a2a'], { long: true }, 'It plants weed on its own back and then stands very still in the weed.'],
    ['leafdragon', 'Leaf Dragon', 'eel', 'kelp', 84, 'R', 'fiber', 3, 58, ['#b8a83a', '#6a6a1e', '#e8e08a', '#7a9a3a'], { frills: true, fat: 14, amp: 26 }, 'You have looked at it four times already and taken it for kelp each time.'],
    ['tanglebass', 'Tangle Bass', 'fish', 'kelp', 58, 'C', 'scale', 1, 11, ['#5a7a4a', '#2a3e24', '#c8d0a0', '#8a6a3a'], { mark: 'stripes' }, 'It waits in the shade of the fronds for something smaller to make a mistake.'],
    ['gardenocto', 'Garden Octopus', 'squid', 'kelp', 92, 'U', 'ink', 2, 24, ['#c05a3a', '#6a2a1a', '#f0b08a', '#f6e0c0'], { round: true, mark: 'spots' }, 'It collects shells and arranges them outside its den. It rearranges them when you leave.'],
    ['snapjaw', 'Snapjaw', 'turtle', 'kelp', 152, 'R', 'plate', 3, 60, ['#4a5a3a', '#1e2a1a', '#8a8a5a', '#2a3a24'], { spiky: true, fierce: 2 }, 'It lies on the bottom with its mouth open and something pink wiggling inside.'],
    ['mudbaron', 'Mud Baron', 'crab', 'mangrove', 92, 'U', 'chitin', 2, 22, ['#6a4a3a', '#2e1e18', '#a88a6a', '#c05a2a'], {}, 'One claw is three times the size of the other. It uses the small one to eat.'],
    ['rootcroc', 'Rootwater Crocodile', 'croc', 'mangrove', 332, 'R', 'hide', 4, 110, ['#4a5a3a', '#1e2a1a', '#a8a878', '#3a4a2e'], { fierce: 3 }, 'A log, until the log opens one eye. It can hold its breath longer than you can wait.'],
    ['reedcaiman', 'Reed Caiman', 'croc', 'mangrove', 152, 'U', 'hide', 2, 34, ['#7a6a3a', '#3a321e', '#c8b888', '#5a4a2a'], { fierce: 1, eye: '#f08a2a' }, 'Small for a crocodile, and it knows it. It makes up for it by being quick.'],
    ['spitfish', 'Spitfish', 'fish', 'mangrove', 30, 'C', 'scale', 1, 8, ['#c8c8b0', '#3a3a34', '#ffffff', '#1a1a1a'], { half: 54, mark: 'bands' }, 'It shoots a jet of water at beetles on the roots, and once at the lantern.'],
    ['lanternfrog', 'Lantern Frog', 'frog', 'mangrove', 36, 'C', 'fiber', 1, 9, ['#4aa04a', '#1e5a2a', '#b8e08a', '#2a6a34'], { glow: '#ffd24a' }, 'Its belly lights when it calls. At night the roots are full of small lamps.'],
    ['mudskip', 'Mudskipper', 'fish', 'mangrove', 28, 'C', 'scale', 1, 7, ['#8a7a5a', '#4a3e2a', '#c8b890', '#3a8ad0'], { half: 40, mark: 'spots', fin: 1.6 }, 'A fish that would rather walk. It rows itself over the mud on its fins.'],
    ['whiskerking', 'Whisker King', 'fish', 'mangrove', 204, 'R', 'hide', 3, 62, ['#5a5248', '#2a2620', '#a89a84', '#3a342c'], { barbels: true, half: 56, belly: .7 }, 'It tastes the water with its whiskers and knew the boat was there an hour ago.'],
    ['pancake', 'Pancake Turtle', 'turtle', 'mangrove', 102, 'U', 'plate', 2, 24, ['#a89a6a', '#5a4e34', '#d8cca0', '#8a7a4a'], { leather: true }, 'A soft flat shell and a snorkel for a nose. It breathes without coming up.'],
    ['hermitchalk', 'Hermit Chalkshell', 'crab', 'shoal', 42, 'C', 'chitin', 1, 9, ['#e07a4a', '#8a3a1e', '#f6c8a0', '#f0e8d8'], { shell: true }, 'It is wearing a shell that used to be someone else\'s and is already eyeing a bigger one.'],
    ['chalkstar', 'Chalk Star', 'star', 'shoal', 38, 'C', 'chitin', 1, 7, ['#e8e0d0', '#a89a84', '#ffffff', '#c8b8a0'], { arms: 5 }, 'White on white sand. You find it by its shadow.'],
    ['needleeel', 'Needle Eel', 'eel', 'shoal', 60, 'C', 'fiber', 1, 9, ['#d8d0b8', '#8a8068', '#f6f0e0', '#3a342c'], { fat: 9, amp: 30, rings: true }, 'A lawn of them stands up out of the sand, and the lawn sinks when a shadow passes.'],
    ['helmetcrab', 'Helmet Crab', 'crab', 'shoal', 112, 'U', 'plate', 2, 24, ['#8a7a4a', '#4a3e24', '#c8b880', '#5a4e2e'], { helmet: true }, 'Older than fish. It has not needed to change anything since.'],
    ['flatwink', 'Flatwink', 'ray', 'shoal', 70, 'U', 'scale', 2, 18, ['#d8c8a0', '#a08a60', '#f0e6c8', '#8a6a3a'], { mark: 'spots' }, 'Both eyes are on the same side. It lies on the other side and is sand.'],
    ['stiltcrab', 'Stilt Crab', 'crab', 'shoal', 262, 'R', 'chitin', 3, 66, ['#e06a3a', '#8a2e16', '#f6c090', '#f6e0c0'], { long: true, fierce: 2 }, 'Its legs reach from one sandbar to the next. It walks as if on stilts over the boat\'s shadow.'],
    ['ravelrunner', 'Ravel Runner', 'fish', 'current', 132, 'U', 'scale', 2, 30, ['#2a4a7a', '#12244a', '#d8e6f0', '#f0d040'], { half: 44, tail: 1.3, mark: 'line' }, 'It has never stopped swimming in its life, and would sink if it did.'],
    ['sailspear', 'Sailspear', 'fish', 'current', 232, 'R', 'scale', 3, 72, ['#2a3a8a', '#101a4a', '#c8d8f0', '#5a3ad0'], { half: 36, bill: true, sail: true, tail: 1.5 }, 'It raises its sail to turn and folds it to run. Nothing here is faster.'],
    ['hammerhead', 'Hammerhead', 'shark', 'current', 302, 'R', 'hide', 4, 96, ['#8a8a7a', '#4a4a40', '#e0e0d0', '#2a2a24'], { hammer: true, fierce: 3 }, 'The wide head sweeps the sea floor like someone looking for a dropped coin.'],
    ['skycloak', 'Skycloak Manta', 'ray', 'current', 382, 'R', 'fiber', 3, 88, ['#1e2a3a', '#0c1420', '#e8f0f0', '#e8f0f0'], { horns: true, mark: 'spots' }, 'It flies. There is no other word for it. Sometimes it flies right out of the water.'],
    ['arrowsquid', 'Arrow Squid', 'squid', 'current', 80, 'C', 'ink', 1, 12, ['#e07a7a', '#8a3040', '#f6c8c0', '#f6e0d0'], { mark: 'spots' }, 'It travels backwards at speed and keeps its eyes on where it has been.'],
    ['glider', 'Skipjack Glider', 'fish', 'current', 36, 'C', 'scale', 1, 9, ['#3a6ab0', '#1a3a70', '#e0f0ff', '#b8d8f0'], { wings: true, half: 30, shoal: ['#3a6ab0', '#e0f0ff', '#3a6ab0', '#b8d8f0'] }, 'It leaves the water to get away from what is in the water.'],
    ['leatherback', 'Leatherback', 'turtle', 'current', 322, 'R', 'plate', 3, 84, ['#2a343a', '#12181c', '#8a9aa0', '#4a5a62'], { leather: true }, 'Seven ridges down a back like a hull. It crosses whole oceans to eat jelly.'],
    ['bowrider', 'Bowrider', 'whale', 'current', 192, 'U', 'hide', 3, 40, ['#6a8aa0', '#3a5468', '#e6f0f0', '#ffffff'], { half: 50 }, 'It finds the boat and swims at the bow for the fun of it. Its tail beats up and down, not side to side.'],
    ['luremother', 'Lure Mother', 'fish', 'trench', 162, 'R', 'ink', 3, 76, ['#2a2030', '#100a16', '#4a3a54', '#3a2a40'], { half: 70, x0: 120, lure: '#7affd8', fierce: 2, eye: '#e8f6f0' }, 'A small light in the dark. Do not think about what is holding the light.'],
    ['gulper', 'Gulper', 'eel', 'trench', 222, 'R', 'ink', 4, 90, ['#1a1420', '#08060c', '#3a2a44', '#d83a5a'], { mouth: true, fat: 22, glow: '#ff5a7a' }, 'Mostly mouth, then a long thin afterthought with a red lamp on the end.'],
    ['cloaksquid', 'Cloak Squid', 'squid', 'trench', 142, 'U', 'ink', 2, 34, ['#7a1a2a', '#3a0810', '#b83a4a', '#4a6ad0'], { round: true, eye: '#5a8af0' }, 'It turns itself inside out when alarmed and becomes a ball of spines.'],
    ['trenchlouse', 'Trench Louse', 'shrimp', 'trench', 430, 'R', 'chitin', 9, 30, ['#b8a8b0', '#6a5a64', '#e6dce0', '#8a7a84'], {}, 'A woodlouse longer than your boat, older than the lamps. It walks the trench floor on fourteen legs and never hurries.'],
    ['ribbonking', 'Ribbon King', 'eel', 'trench', 600, 'X', 'scale', 5, 190, ['#c8d0d8', '#7a8a98', '#f6f8fa', '#e03a3a'], { fat: 17, amp: 54, frills: true, glow: '#ff6a5a' }, 'Sailors who saw one at the surface went home and drew sea serpents.'],
    ['soundingwhale', 'Sounding Whale', 'whale', 'trench', 820, 'X', 'hide', 5, 240, ['#4a4e58', '#22252c', '#8a909c', '#c8ccd4'], { half: 78, mark: 'spots' }, 'It goes down for an hour to fight things you have not met yet, and comes up scarred.'],
    ['deeparm', 'Deep Arm', 'squid', 'trench', 520, 'X', 'ink', 5, 210, ['#a02a2a', '#4a0c10', '#e07a6a', '#f6d8c8'], { fierce: 4, eye: '#f6f0c0' }, 'Its eye is the size of a dinner plate, and it is looking at the lantern.'],
    ['glowshark', 'Glow Shark', 'shark', 'trench', 122, 'U', 'hide', 2, 32, ['#2a3440', '#10161c', '#5a6a78', '#7affd8'], { glow: '#7affd8', fierce: 1 }, 'Its belly is lit so that, from below, it has no shadow.'],
    ['narwhal', 'Narwhal', 'whale', 'ice', 382, 'R', 'frost', 4, 120, ['#aab4b8', '#5a666c', '#f0f4f4', '#3a444a'], { tusk: true, mark: 'spots' }, 'The tusk is a tooth that kept going. It can taste the cold with it.'],
    ['iceseal', 'Ice Seal', 'whale', 'ice', 142, 'U', 'hide', 2, 30, ['#b8b0a0', '#6a6458', '#f0ece0', '#4a443a'], { half: 60, mark: 'spots' }, 'Clumsy on the floe and a ribbon in the water. It watches the boat with wet dog eyes.'],
    ['glassfin', 'Glassfin', 'fish', 'ice', 40, 'C', 'frost', 1, 10, ['#d8f0f6', '#8ab8c8', '#ffffff', '#b8e0f0'], { half: 40, shoal: ['#d8f0f6', '#ffffff', '#b8e0f0', '#8ab8c8'] }, 'Its blood is clear. In the right light you can see through the whole fish.'],
    ['frostking', 'Frost King Crab', 'crab', 'ice', 182, 'R', 'chitin', 3, 68, ['#c03a3a', '#6a1418', '#f09a8a', '#f6e0d0'], { long: true, fierce: 2 }, 'It marches across the sea floor in armies. This one has fallen behind.'],
    ['snowwhale', 'Snow Whale', 'whale', 'ice', 422, 'R', 'frost', 4, 130, ['#f0f4f4', '#b8c4c8', '#ffffff', '#d8e0e4'], { half: 72 }, 'White as the ice it swims under, and it sings. The hull hums when it is near.'],
    ['sleepershark', 'Sleeper Shark', 'shark', 'ice', 462, 'R', 'hide', 5, 150, ['#6a6a62', '#34342e', '#a8a89c', '#2a2a24'], { half: 50, fierce: 3, eye: '#c8d8d0' }, 'Four hundred years old and half blind. It is in no hurry, because nothing gets away.'],
    ['frostkrill', 'Frost Krill', 'shrimp', 'ice', 16, 'C', 'frost', 1, 6, ['#f09a8a', '#b85a4a', '#ffd8c8', '#ffffff'], { shoal: ['#f09a8a', '#ffd8c8', '#f09a8a', '#ffffff'] }, 'Too small to matter and too many to count. Everything here eats them, or eats what does.'],
    ['lanterncomb', 'Lantern Comb', 'jelly', 'ice', 72, 'U', 'ink', 2, 26, ['#b8e0f0', '#5a9ab8', '#ffffff', '#f6f0ff'], { glow: '#ff7ad8' }, 'Rows of tiny paddles beat along its sides and break the light into colours.'],
    // The wreckers' cove: things that glow. They keep to it (no water of their own), so their last column is empty.
    ['bellmoss', 'Bellmoss Newt', 'frog', 'mangrove', 96, 'U', 'fiber', 2, 46, ['#2f4a52', '#142428', '#b8a878', '#7affc8'], { glow: '#7affc8' }, 'It grows lamps on its back and seems not to know.'],
    ['sumpmaw', 'Sumpmaw', 'frog', 'mangrove', 168, 'R', 'hide', 3, 92, ['#6a2e1e', '#2e140c', '#b07a4a', '#c8f0d0'], { glow: '#c8f0d0' }, 'Wider than it is long. It waits with its chin in the mud.'],
    ['mirehulk', 'Mirehulk', 'turtle', 'mangrove', 196, 'R', 'plate', 3, 104, ['#4a4a30', '#22221a', '#8a8458', '#6af0ff'], { glow: '#6af0ff', moss: true }, 'A hill of hanging weed with one eye, and the eye is patient.'],
    ['reedgrub', 'Reedgrub', 'slug', 'mangrove', 80, 'C', 'fiber', 1, 30, ['#c8ccb0', '#5a6a5a', '#f0f0dc', '#d8ff8a'], { glow: '#d8ff8a' }, 'Pale bristles and tall reeds. Motes follow it about.'],
    ['rootstalker', 'Rootstalker', 'croc', 'mangrove', 142, 'U', 'hide', 2, 58, ['#3a3430', '#1a1614', '#8a5a40', '#ff6a4a'], { glow: '#ff6a4a' }, 'Its tail divides like a root, and divides again.'],
    ['slateeater', 'Slate Eater', 'crab', 'mangrove', 110, 'U', 'chitin', 2, 52, ['#3a3a46', '#1c1c24', '#a89088', '#a8b8ff'], { glow: '#a8b8ff' }, 'It carries a quarry on its back and looks out from under it with too many eyes.'],
  ];
  const COVE = new Set(['bellmoss', 'sumpmaw', 'mirehulk', 'reedgrub', 'rootstalker', 'slateeater']);

  const catalog = {};
  const paint = (id, draw, seed) => {
    globalThis.HushLegends.poster(id, c => { draw(c); brush(c, seed); });
  };
  rows.forEach(([id, name, plan, biome, size, grade, material, rod, value, palette, o, description], index) => {
    const [rarity, chance, spawn] = grades[grade];
    const rare = grade === 'R' || grade === 'X';
    catalog[id] = {
      name, rarity, spawn, description, habitat: waters[biome], biome, water: [biome], bait: baits[plan], material,
      amount: 1 + rod + (rare ? 2 : 0), value, salvage: Math.round(value * .5), companion: null, requiredRod: rod,
      size, chance: chance - (rod - 1) * .02, depth: plan === 'crab' || plan === 'star' ? .7 : .5, rare,
      tug: size > 90 ? 2.2 + rod * .6 : undefined, motion: motions[plan], plan, fierce: o.fierce || 0, shoal: o.shoal,
      palette, look: o,
    };
    if (COVE.has(id)) Object.assign(catalog[id], { water: [], habitat: "Wreckers' Cove" });
    paint(id, c => plans[plan](c, palette, o), 40 + index);
  });

  // Two things to ride, for the boats that are not boats.
  paint('koimount', c => {
    plans.fish(c, ['#f6efe0', '#e8dcc4', '#ffffff', '#f6c8a0'], { half: 62, x0: 60, x1: 440, tail: 1.3, fin: 1.4 });
    over(c, () => { for (const [x, y, r] of [[330, 140, 44], [230, 178, 52], [150, 150, 30], [390, 176, 22]]) dot(c, x, y, r, '#e8432a', .8); dot(c, 280, 130, 24, '#e89a3a'); });
  }, 201);
  paint('lilyraft', c => {
    dot(c, 240, MID, 150, rad(c, 220, MID - 30, 170, ['#9fd060', '#5fa83a', '#2f7a34']));
    over(c, () => { c.strokeStyle = '#2f6a2e'; c.lineWidth = 3; for (let k = 0; k < 16; k++) { const a = k / 16 * TAU; c.beginPath(); c.moveTo(240, MID); c.lineTo(240 + Math.cos(a) * 150, MID + Math.sin(a) * 150); c.stroke(); } });
    c.globalCompositeOperation = 'destination-out';
    shape(c, [[240, MID], [70, MID - 30], [70, MID + 30]], '#000');
    c.globalCompositeOperation = 'source-over';
  }, 202);

  // Animals added elsewhere get their picture the same way.
  const portray = (id, plan, palette, o = {}, seed = 300) => { try { paint(id, c => (plans[plan] || plans.fish)(c, palette, o), seed); } catch (error) { /* no canvas (tests): the card goes without a picture */ } };
  globalThis.HushBestiary = { catalog, waters, portray };
})();
