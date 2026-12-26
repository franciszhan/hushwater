// PROTOTYPE - NOT FOR PRODUCTION
// Legend creatures: one-of-a-kind animals that haunt ruins. Each takes its body plan from an old bestiary
// (docs/bestiary.md says which, and why) and has a source painting, seen from above and facing right
// like the other posters, so the 3D renderer can raise it into a body the same way.
(() => {
  'use strict';
  const TAU = Math.PI * 2;
  const MID = 160;

  const legend = (name, myth, description, water, bait, material, extra) => ({
    name, myth, description, rarity: 'Legend', habitat: 'Ruins and old bones', water, bait, material,
    amount: 4, value: 130, salvage: 60, companion: null, requiredRod: 2, chance: 0.12, depth: 0.6,
    rare: true, legend: true, tug: 4.2, motion: 'fish', size: 120, ...extra,
  });

  const catalog = {
    wenyao: legend('Wenyao', '文鳐鱼 · Shanhaijing',
      'A carp that grew wings. It crosses the whole sea in a night, and a year it is seen in is a year of good harvests.',
      ['shelf', 'kelp', 'shoal'], 'worm', 'scale', { size: 130, motion: 'ray', requiredRod: 1, value: 110 }),
    chiru: legend('Chiru', '赤鱬 · Shanhaijing',
      'A red fish with a sleeping human face. Its call sounds like a pair of ducks somewhere out of sight.',
      ['shelf', 'kelp'], 'glow', 'fiber', { size: 96, value: 120 }),
    ranyi: legend('Ranyi', '冉遗鱼 · Shanhaijing',
      'A fish with a snake\'s head, six feet and ears where eyes should be. Whoever keeps one is said to stop dreaming.',
      ['kelp', 'shoal'], 'shrimp', 'fiber', { size: 132, motion: 'newt', value: 140 }),
    xuangui: legend('Xuangui', '旋龟 · Shanhaijing',
      'A black tortoise with a bird\'s head and a viper for a tail. Its voice is the sound of wood splitting.',
      ['shelf', 'shoal', 'kelp'], 'shrimp', 'plate', { size: 150, motion: 'shell', amount: 6, value: 150, tug: 5 }),
    zhubie: legend('Zhubie', '珠蟞鱼 · Shanhaijing',
      'Shaped like a pair of lungs, with four eyes and six feet. It breathes out pearls.',
      ['kelp', 'shoal'], 'glow', 'pearl', { size: 88, motion: 'jelly', amount: 6, value: 170 }),
    xixi: legend('Xixi', '鳛鳛鱼 · Shanhaijing',
      'A fish like a magpie with ten wings, each feather tipped with scales. Fire will not come near it.',
      ['shelf', 'current'], 'worm', 'scale', { size: 112, motion: 'ray', amount: 6, value: 140 }),
    heluo: legend('Heluo', '何罗鱼 · Shanhaijing',
      'One head and ten bodies, and it barks. The ten bodies never agree on which way to flee.',
      ['current', 'trench', 'kelp'], 'shrimp', 'fiber', { size: 190, motion: 'coil', amount: 7, value: 190, tug: 5.2 }),
    kun: legend('Kun', '鲲 · Zhuangzi',
      'A fish so large nobody has measured it. The old book says one day it will leave the water as a bird.',
      ['current', 'trench'], 'glow', 'plate', { size: 880, motion: 'leviathan', requiredRod: 3, amount: 12, value: 320, tug: 6.5, chance: 0.08, depth: 0.7 }),
    dagonet: legend('Dagonet', 'Deep Ones · Lovecraft',
      'Something between a frog and a man that never blinks. It looks at the boat the way you look at a fish.',
      ['current', 'trench'], 'glow', 'pearl', { size: 140, motion: 'newt', value: 200, tug: 5 }),
    tidespawn: legend('Tidespawn', 'Star-spawn · Lovecraft',
      'A soft head, a beard of feelers and wings too small to be for flying. It is clearly the young of something.',
      ['trench', 'current'], 'glow', 'pearl', { size: 104, motion: 'jelly', value: 210 }),
    eyebloom: legend('Eyebloom', 'Shoggoth · Lovecraft',
      'It has no shape of its own. It grows eyes when it wants to look at you and loses them when it is done.',
      ['trench', 'kelp'], 'none', 'pearl', { size: 160, motion: 'jelly', amount: 7, value: 230, tug: 5.5 }),
    kettlepuff: legend('Kettlepuff', 'An object-animal, after Pokémon\'s method',
      'A puffer shaped like a teapot. When it is frightened the spout whistles and it sinks in a cloud of bubbles.',
      ['shelf', 'shoal'], 'worm', 'scale', { size: 72, value: 100, requiredRod: 1 }),
  };

  // ---- a small paintbox --------------------------------------------------------------------------------------------
  const lin = (c, x0, y0, x1, y1, stops) => {
    const g = c.createLinearGradient(x0, y0, x1, y1);
    stops.forEach((stop, i) => g.addColorStop(i / (stops.length - 1), stop));
    return g;
  };
  const rad = (c, x, y, r, stops) => {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    stops.forEach((stop, i) => g.addColorStop(i / (stops.length - 1), stop));
    return g;
  };
  // A closed curve drawn through a ring of points.
  const shape = (c, pts, fill) => {
    const n = pts.length, mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    c.beginPath();
    c.moveTo(...mid(pts[0], pts[1]));
    for (let i = 1; i <= n; i++) c.quadraticCurveTo(...pts[i % n], ...mid(pts[i % n], pts[(i + 1) % n]));
    c.closePath();
    c.fillStyle = fill;
    c.fill();
  };
  const dot = (c, x, y, r, fill, squash = 1) => { c.beginPath(); c.ellipse(x, y, r, r * squash, 0, 0, TAU); c.fillStyle = fill; c.fill(); };
  const eye = (c, x, y, r, iris = '#f2cf5b') => { dot(c, x, y, r, iris); dot(c, x + r * .15, y, r * .5, '#11161a'); dot(c, x + r * .4, y - r * .3, r * .2, '#ffffff'); };
  // A tapering strap from a thick end to a point: a limb, a feeler, a tail.
  const strap = (c, x1, y1, x0, y0, w, fill, sag = 0) => {
    const dx = x0 - x1, dy = y0 - y1, n = Math.hypot(dx, dy) || 1, nx = -dy / n, ny = dx / n;
    const mx = (x1 + x0) / 2 + nx * sag, my = (y1 + y0) / 2 + ny * sag;
    c.beginPath();
    c.moveTo(x1 + nx * w, y1 + ny * w);
    c.quadraticCurveTo(mx + nx * w * .8, my + ny * w * .8, x0, y0);
    c.quadraticCurveTo(mx - nx * w * .8, my - ny * w * .8, x1 - nx * w, y1 - ny * w);
    c.closePath();
    c.fillStyle = fill;
    c.fill();
  };
  // The body of a fish seen from above: nose at x1, tail root at x0.
  const torso = (c, x0, x1, half, fill, belly = .6) => {
    const L = x1 - x0;
    shape(c, [[x1, MID], [x1 - L * .14, MID - half * .72], [x0 + L * belly, MID - half], [x0 + L * .28, MID - half * .55], [x0, MID - half * .14],
      [x0, MID + half * .14], [x0 + L * .28, MID + half * .55], [x0 + L * belly, MID + half], [x1 - L * .14, MID + half * .72]], fill);
  };
  const fluke = (c, x, spread, fill) => shape(c, [[x + 16, MID], [x - spread * .8, MID - spread], [x - spread * .2, MID], [x - spread * .8, MID + spread]], fill);
  // Draw the same thing on both sides of the spine.
  const both = (c, draw) => { draw(); c.save(); c.translate(0, MID * 2); c.scale(1, -1); draw(); c.restore(); };
  // Anything drawn inside lands only on paint that is already there.
  const over = (c, draw) => { c.save(); c.globalCompositeOperation = 'source-atop'; draw(); c.restore(); };
  // Loose light and dark strokes over the finished body, so it reads as brushwork and not as flat vector shapes.
  const brush = (c, seed) => over(c, () => {
    let s = seed * 9301 + 49297;
    const next = () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
    c.lineCap = 'round';
    for (let i = 0; i < 170; i++) {
      const x = next() * 480, y = next() * 320, len = 10 + next() * 34, lean = (next() - .5) * .9;
      c.strokeStyle = next() > .5 ? `rgba(255,250,235,${.04 + next() * .09})` : `rgba(8,18,30,${.04 + next() * .10})`;
      c.lineWidth = 3 + next() * 9;
      c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(lean) * len, y + Math.sin(lean) * len); c.stroke();
    }
  });

  const painters = {
    wenyao(c) {
      both(c, () => shape(c, [[318, 148], [262, 58], [176, 16], [96, 22], [150, 52], [84, 62], [156, 88], [104, 104], [190, 122], [236, 142]],
        lin(c, 0, 14, 0, 150, ['#f7f1e3', '#b9cbd8', '#6f8fab'])));
      fluke(c, 62, 46, '#d8472d');
      torso(c, 56, 432, 44, lin(c, 56, 0, 432, 0, ['#27405c', '#4f7898', '#8fb0c4']));
      over(c, () => { for (let i = 0; i < 7; i++) strap(c, 120 + i * 38, MID - 50, 132 + i * 38, MID + 50, 5, '#1c2f47'); });
      shape(c, [[436, MID], [404, MID - 30], [362, MID - 34], [350, MID], [362, MID + 34], [404, MID + 30]], '#f3efe6');
      shape(c, [[452, MID], [430, MID - 9], [424, MID], [430, MID + 9]], '#d8402b');
      both(c, () => eye(c, 398, MID - 22, 7, '#e9b93a'));
      brush(c, 1);
    },
    chiru(c) {
      both(c, () => { shape(c, [[300, 132], [262, 78], [214, 70], [236, 112]], '#f08a4a'); shape(c, [[178, 138], [150, 100], [120, 104], [146, 140]], '#f08a4a'); });
      fluke(c, 78, 60, lin(c, 20, 0, 90, 0, ['#f7c08a', '#e2552d']));
      torso(c, 70, 400, 52, lin(c, 70, 0, 400, 0, ['#b9281f', '#e2472a', '#ef7a45']));
      over(c, () => { for (let i = 0; i < 46; i++) dot(c, 110 + (i % 12) * 22 + (i > 11 ? 11 : 0), MID - 36 + Math.floor(i / 12) * 24, 7, 'rgba(120,20,16,.35)'); });
      shape(c, [[322, MID], [338, MID - 46], [392, MID - 42], [424, MID], [392, MID + 42], [338, MID + 46]], '#1b1518');   // hair
      shape(c, [[348, MID], [362, MID - 34], [404, MID - 30], [436, MID], [404, MID + 30], [362, MID + 34]], lin(c, 348, 0, 436, 0, ['#e8d2be', '#f6e8d8']));
      both(c, () => { strap(c, 398, MID - 20, 384, MID - 8, 2.4, '#3a2a2a', 3); strap(c, 410, MID - 24, 394, MID - 26, 1.6, '#3a2a2a'); });
      dot(c, 422, MID, 4, '#b5483f', 1.6);
      strap(c, 408, MID, 394, MID, 2, '#d9bca6');
      brush(c, 2);
    },
    ranyi(c) {
      both(c, () => {
        for (const [x, reach] of [[300, 54], [226, 62], [150, 52]]) {
          strap(c, x, MID - 26, x + 22, MID - 26 - reach, 11, '#5f8a5c', -8);
          for (let k = -1; k <= 1; k++) strap(c, x + 22, MID - 24 - reach, x + 34 + k * 12, MID - 40 - reach, 3, '#d7e0a8');
        }
      });
      strap(c, 92, MID, 18, MID - 30, 16, '#3f6a52', 14);
      torso(c, 80, 352, 44, lin(c, 0, MID - 44, 0, MID + 44, ['#d6dea6', '#4f8060', '#2f5a4c', '#4f8060', '#d6dea6']));
      strap(c, 342, MID, 418, MID, 17, '#3f6f56');                                                    // neck
      shape(c, [[468, MID], [440, MID - 22], [404, MID - 12], [404, MID + 12], [440, MID + 22]], '#2f5a4c');
      both(c, () => { shape(c, [[430, MID - 14], [414, MID - 44], [398, MID - 40], [410, MID - 12]], '#e6c9a0'); dot(c, 448, MID - 9, 3.4, '#f2d95e'); });
      over(c, () => { for (let i = 0; i < 9; i++) dot(c, 110 + i * 28, MID, 9, 'rgba(20,48,40,.45)', 1.5); });
      brush(c, 3);
    },
    xuangui(c) {
      both(c, () => { shape(c, [[322, 118], [356, 66], [330, 54], [286, 100]], '#27323f'); shape(c, [[176, 118], [138, 62], [112, 74], [150, 124]], '#27323f'); });
      c.lineCap = 'round'; c.strokeStyle = '#3f5a3a'; c.lineWidth = 11;
      c.beginPath(); c.moveTo(134, MID); c.bezierCurveTo(84, MID - 50, 60, MID + 50, 22, MID - 8); c.stroke();
      shape(c, [[30, MID - 8], [14, MID - 20], [6, MID - 6], [16, MID + 4]], '#5c7a3c');
      dot(c, 240, MID, 118, rad(c, 240, MID, 118, ['#3a4656', '#1a212b', '#10151c']), .78);
      over(c, () => {
        c.strokeStyle = 'rgba(214,170,74,.8)'; c.lineWidth = 3.5;
        for (const r of [34, 66, 96]) { c.beginPath(); c.ellipse(240, MID, r, r * .78, 0, 0, TAU); c.stroke(); }
        for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; c.beginPath(); c.moveTo(240 + Math.cos(a) * 34, MID + Math.sin(a) * 26); c.lineTo(240 + Math.cos(a) * 118, MID + Math.sin(a) * 92); c.stroke(); }
      });
      strap(c, 342, MID, 398, MID, 17, '#2a3440');
      shape(c, [[436, MID], [412, MID - 22], [388, MID - 14], [388, MID + 14], [412, MID + 22]], '#e9e3d0');
      shape(c, [[470, MID], [438, MID - 10], [430, MID], [438, MID + 10]], '#e7a52c');
      both(c, () => eye(c, 414, MID - 12, 5, '#d8402b'));
      brush(c, 4);
    },
    zhubie(c) {
      both(c, () => {
        for (const x of [330, 250, 172]) strap(c, x, MID - 60, x + 12, MID - 104, 9, '#c98a90', 6);
        shape(c, [[392, MID - 8], [372, MID - 74], [270, MID - 96], [130, MID - 78], [88, MID - 34], [150, MID - 10], [300, MID - 6]],
          lin(c, 0, MID - 96, 0, MID, ['#e9b9b4', '#f3d6cc', '#d9938f']));
      });
      strap(c, 400, MID, 110, MID, 6, '#b96f74');
      over(c, () => {
        c.strokeStyle = 'rgba(150,70,80,.45)'; c.lineWidth = 3;
        both(c, () => { for (let i = 0; i < 6; i++) { c.beginPath(); c.moveTo(340 - i * 40, MID - 12); c.quadraticCurveTo(320 - i * 40, MID - 52, 280 - i * 40, MID - 80); c.stroke(); } });
      });
      both(c, () => { eye(c, 384, MID - 30, 8, '#f6edd0'); eye(c, 362, MID - 58, 6.5, '#f6edd0'); });
      for (const [x, y, r] of [[424, MID, 11], [448, MID - 16, 7], [454, MID + 10, 5], [300, MID - 40, 6], [226, MID + 46, 7], [180, MID - 52, 5]]) {
        dot(c, x, y, r, rad(c, x - r * .3, y - r * .3, r * 1.2, ['#ffffff', '#e8eef4', '#b9c6d8']));
      }
      brush(c, 5);
    },
    xixi(c) {
      both(c, () => {
        for (let i = 0; i < 5; i++) {
          const x = 318 - i * 52, len = 96 - Math.abs(i - 1.6) * 14;
          shape(c, [[x, MID - 16], [x - 14, MID - 30 - len * .5], [x - 40, MID - 26 - len], [x - 58, MID - 20 - len], [x - 46, MID - 30 - len * .4], [x - 30, MID - 18]], '#12161d');
          over(c, () => { for (let k = 0; k < 4; k++) dot(c, x - 34 - k * 6, MID - 20 - len + k * 5, 5, k % 2 ? '#3aa0d8' : '#69d2c4'); });
        }
      });
      fluke(c, 70, 44, '#12161d');
      torso(c, 62, 420, 34, '#161b24');
      over(c, () => { shape(c, [[330, MID], [300, MID - 30], [180, MID - 26], [150, MID], [180, MID + 26], [300, MID + 30]], '#f2efe6'); });
      shape(c, [[462, MID], [424, MID - 9], [414, MID], [424, MID + 9]], '#20242c');
      both(c, () => eye(c, 398, MID - 14, 5, '#e8e2c8'));
      brush(c, 6);
    },
    heluo(c) {
      for (let i = 0; i < 10; i++) {
        const t = (i - 4.5) / 4.5, tx = 42 + Math.abs(t) * 56, ty = MID + t * 132;
        strap(c, 346, MID + t * 26, tx, ty, 15, i % 2 ? '#d75a2f' : '#e9a23c', t * -26);
        shape(c, [[tx + 8, ty], [tx - 22, ty - 14], [tx - 10, ty], [tx - 22, ty + 14]], '#f3d8a0');
      }
      shape(c, [[452, MID], [424, MID - 44], [368, MID - 52], [326, MID - 30], [318, MID], [326, MID + 30], [368, MID + 52], [424, MID + 44]],
        rad(c, 380, MID, 70, ['#e7683a', '#b9351f']));
      shape(c, [[470, MID], [448, MID - 16], [430, MID], [448, MID + 16]], '#8f2416');
      both(c, () => { eye(c, 404, MID - 28, 9, '#f6e7a6'); strap(c, 440, MID - 12, 462, MID - 34, 2.5, '#f3d8a0', 4); });
      brush(c, 7);
    },
    kun(c) {
      both(c, () => shape(c, [[330, MID - 66], [300, MID - 150], [214, MID - 156], [150, MID - 118], [222, MID - 100], [262, MID - 62]], lin(c, 0, 4, 0, 100, ['#31506f', '#16283d'])));
      fluke(c, 60, 92, '#13243a');
      torso(c, 50, 456, 92, lin(c, 0, MID - 92, 0, MID + 92, ['#3f6585', '#16283d', '#0d1a2a', '#16283d', '#3f6585']), .66);
      over(c, () => {
        let s = 7;
        for (let i = 0; i < 150; i++) { s = (s * 9301 + 49297) % 233280; const x = 70 + s / 233280 * 370; s = (s * 9301 + 49297) % 233280; const y = MID - 84 + s / 233280 * 168; dot(c, x, y, 1.2 + (i % 5) * .5, 'rgba(232,240,236,.75)'); }
        strap(c, 430, MID, 96, MID, 5, 'rgba(120,170,200,.45)');
      });
      both(c, () => eye(c, 418, MID - 44, 6, '#cfe0e8'));
      brush(c, 8);
    },
    dagonet(c) {
      both(c, () => {
        strap(c, 312, MID - 40, 372, MID - 122, 13, '#52705e', -14);
        shape(c, [[366, MID - 110], [402, MID - 148], [388, MID - 118], [416, MID - 118], [384, MID - 100]], '#a9c09a');
        strap(c, 150, MID - 30, 60, MID - 100, 17, '#476452', 22);
        shape(c, [[64, MID - 90], [22, MID - 130], [44, MID - 96], [14, MID - 92], [50, MID - 76]], '#a9c09a');
      });
      torso(c, 96, 372, 62, lin(c, 96, 0, 372, 0, ['#3d5a4c', '#5f8068', '#7b997c']), .7);
      over(c, () => { for (let i = 0; i < 8; i++) shape(c, [[306 - i * 26, MID], [296 - i * 26, MID - 10], [280 - i * 26, MID], [296 - i * 26, MID + 10]], '#22362e'); });
      shape(c, [[444, MID], [426, MID - 62], [366, MID - 70], [338, MID - 34], [338, MID + 34], [366, MID + 70], [426, MID + 62]], '#6b8a70');
      both(c, () => { dot(c, 404, MID - 46, 19, '#e3dfb4'); dot(c, 408, MID - 46, 8, '#0c1012'); });
      strap(c, 442, MID - 26, 442, MID + 26, 2.4, '#1f2e28');
      brush(c, 9);
    },
    tidespawn(c) {
      both(c, () => {
        shape(c, [[250, MID - 40], [228, MID - 126], [150, MID - 138], [176, MID - 96], [140, MID - 84], [186, MID - 56]], '#1f4a3c');
        strap(c, 170, MID - 26, 60, MID - 62, 9, '#2c5c48', 12);
        for (let k = 0; k < 4; k++) strap(c, 360, MID - 6 - k * 9, 452 - k * 14, MID - 14 - k * 22, 7, k % 2 ? '#3f7a5a' : '#57946a', -10);
      });
      strap(c, 180, MID, 40, MID, 13, '#2c5c48');
      shape(c, [[376, MID], [352, MID - 62], [270, MID - 70], [190, MID - 44], [168, MID], [190, MID + 44], [270, MID + 70], [352, MID + 62]],
        rad(c, 290, MID, 110, ['#6faf7f', '#2f6a50', '#17382e']));
      both(c, () => { for (let k = 0; k < 3; k++) dot(c, 336 - k * 26, MID - 30 - k * 4, 6 - k, '#f0d94a'); });
      brush(c, 10);
    },
    eyebloom(c) {
      const lobes = [];
      for (let i = 0; i < 22; i++) { const a = i / 22 * TAU, r = 104 + Math.sin(a * 3 + 1) * 26 + Math.sin(a * 7) * 14 + (i % 2) * 16; lobes.push([240 + Math.cos(a) * r * 1.5, MID + Math.sin(a) * r]); }
      shape(c, lobes, rad(c, 240, MID, 200, ['#2a2f3d', '#141722', '#0a0b12']));
      over(c, () => { for (let i = 0; i < 24; i++) dot(c, 90 + (i * 53) % 300, 60 + (i * 97) % 200, 16 + (i % 4) * 7, `rgba(${60 + i * 5},${110 + (i % 3) * 30},130,.14)`); });
      [[330, 130, 22], [262, 196, 17], [196, 118, 19], [300, 220, 11], [140, 176, 14], [236, 150, 9], [370, 180, 12], [178, 220, 9], [286, 88, 10], [110, 130, 8], [350, 96, 7]].forEach(([x, y, r], i) => {
        dot(c, x, y, r * 1.25, '#05060a', .8);
        dot(c, x, y, r, i % 3 ? '#b9e06a' : '#e8e6a0', .72);
        dot(c, x + r * .2, y, r * .36, '#05060a', 1.5);
      });
      brush(c, 11);
    },
    kettlepuff(c) {
      c.lineWidth = 15; c.strokeStyle = '#2c7f86';
      c.beginPath(); c.ellipse(96, MID, 44, 34, 0, 0, TAU); c.stroke();                                      // the handle
      both(c, () => shape(c, [[280, MID - 96], [250, MID - 132], [214, MID - 122], [232, MID - 90]], '#f0e2bf'));
      dot(c, 248, MID, 124, rad(c, 220, MID - 30, 150, ['#7fd0c8', '#3fa3a6', '#216d78']), .86);
      over(c, () => {
        c.strokeStyle = '#f3ead2'; c.lineWidth = 16; c.beginPath(); c.ellipse(248, MID, 96, 82, 0, 0, TAU); c.stroke();
        c.strokeStyle = 'rgba(20,70,80,.4)'; c.lineWidth = 2;
        for (let i = 0; i < 9; i++) { const a = i * 2.4; c.beginPath(); c.moveTo(248 + Math.cos(a) * 20, MID + Math.sin(a) * 18); c.lineTo(248 + Math.cos(a + .4) * 84, MID + Math.sin(a + .4) * 72); c.stroke(); }
      });
      dot(c, 248, MID, 40, '#f3ead2'); dot(c, 248, MID, 15, '#d8a23a');                                      // the lid and its knob
      shape(c, [[430, MID], [398, MID - 20], [356, MID - 26], [356, MID + 26], [398, MID + 20]], '#2c7f86');   // the spout
      dot(c, 430, MID, 9, '#123f48', 1.5);
      both(c, () => eye(c, 338, MID - 54, 10, '#fff6d8'));
      for (const [x, y, r] of [[454, MID - 22, 6], [466, MID + 6, 4], [450, MID + 26, 5]]) dot(c, x, y, r, 'rgba(240,252,250,.9)');
      brush(c, 12);
    },
    // Journal portraits only: the renderer builds these two in 3D.
    knotmother(c) {
      for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + .2; strap(c, 240 + Math.cos(a) * 50, MID + Math.sin(a) * 40, 240 + Math.cos(a + .5) * 230, MID + Math.sin(a + .5) * 150, 20, i % 2 ? '#3a1626' : '#4a1d30', 34); }
      dot(c, 240, MID, 96, rad(c, 240, MID, 96, ['#5a2438', '#2a0f1c']), .8);
      shape(c, [[320, MID], [240, MID - 40], [160, MID], [240, MID + 40]], '#d9d08a');
      dot(c, 240, MID, 30, '#b9801c'); dot(c, 240, MID, 30, '#0a0608', .26);
      brush(c, 13);
    },
    palechoir(c) {
      const lobes = [];
      for (let i = 0; i < 18; i++) { const a = i / 18 * TAU, r = 110 + Math.sin(a * 4) * 20 + (i % 2) * 14; lobes.push([240 + Math.cos(a) * r * 1.5, MID + Math.sin(a) * r]); }
      shape(c, lobes, rad(c, 240, MID, 190, ['#e6dcd8', '#bfa9ad', '#8a6f78']));
      for (let i = 0; i < 26; i++) {
        const x = 96 + (i * 67) % 290, y = 70 + (i * 41) % 180, r = 8 + (i % 4) * 3;
        if (i % 5 === 0) { dot(c, x, y, r * 1.3, '#2a0d14'); continue; }
        dot(c, x, y, r, '#f4efe2', .6); dot(c, x, y, r * .5, '#a32a22', .9); dot(c, x, y, r * .22, '#0a0608');
      }
      brush(c, 14);
    },
  };

  const assets = globalThis.HushAssets || (globalThis.HushAssets = {});
  // The offline studio still needs the original brushwork. In the game, use the
  // saved 3D portrait and only paint missing entries (e.g. newly authored animals) on demand.
  function poster(id, draw) {
    const baked = globalThis.HushGallery?.[id];
    if (baked) { assets[id] = baked; return; }
    Object.defineProperty(assets, id, { configurable: true, enumerable: true, get() {
      const canvas = document.createElement('canvas');
      canvas.width = 480;
      canvas.height = 320;
      draw(canvas.getContext('2d'));
      const value = canvas.toDataURL('image/png');
      Object.defineProperty(assets, id, {value, enumerable: true, writable: true, configurable: true});
      return value;
    } });
  }
  for (const [id, draw] of Object.entries(painters)) poster(id, draw);

  globalThis.HushLegends = { catalog, poster, paintbox: { lin, rad, shape, dot, eye, strap, torso, fluke, both, over, brush, MID, TAU } };
})();
