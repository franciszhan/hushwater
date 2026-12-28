// Boss icons for the four bodies of bosses3d-d.js, in the manner of bossicons.js: one flat drawn emblem each, hard-edged
// colour shapes on the blue-black ground with a faint halo, one accent colour. Load after bossicons.js: it widens
// HushBossIcons in place (has, svg, url, ids, names), and stands alone if that file is missing.
(() => {
  const INK = '#0b111c';
  const P = (d, fill, more = '') => `<path d="${d}" fill="${fill}" ${more}/>`;
  const S = (d, stroke, w, more = '') => `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${w}" ${more}/>`;
  const C = (x, y, r, fill) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
  const R = (x, y, w, h, fill, more = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" ${more}/>`;
  const dots = (list, r, fill) => list.map(([x, y, q]) => C(x, y, q || r, fill)).join('');
  const zig = (x, y, step, n, amp, stroke, w) => { let d = `M${x} ${y}`; for (let i = 0; i < n; i++) d += `l${step / 2} ${-amp}l${step / 2} ${amp}`; return S(d, stroke, w, 'stroke-linejoin="miter"'); };

  const ICONS = {};
  const icon = (id, name, halo, draw) => { ICONS[id] = { name, halo, draw }; };

  // The Wreckbearer: the hat, the lit eyes, the beard of feelers, and the wreck's masts standing behind his shoulders.
  icon('wreckbearer', 'The Wreckbearer', '#12303a', () => {
    const p = '#d3dde8', s = '#8fa4bc', k = '#1a1c24', w = '#6e5238', g = '#5ff0e0';
    return P('M8 52L92 40L90 54L10 64Z', w) + R(27, 12, 3, 36, w) + R(66, 8, 3, 34, w) +
      P('M14 18L42 16L40 34L34 30L28 38L22 31L16 36Z', k) + P('M54 12L84 11L82 30L76 25L70 33L63 26L56 31Z', k) +
      dots([[20, 53], [32, 51], [72, 46], [84, 44]], 2.4, g) +
      P('M22 96Q20 62 38 58L62 58Q80 62 78 96Z', s) +
      P('M34 52Q34 40 50 40Q66 40 66 52L64 66L36 66Z', p) +
      P('M22 46L50 30L78 46L64 49L50 44L36 49Z', k) + P('M40 40Q50 24 60 40Z', k) + C(50, 37, 2.4, p) +
      P('M39 52L47 52L46 56L40 56Z', g) + P('M53 52L61 52L60 56L54 56Z', g) +
      S('M38 62Q36 76 40 88M44 64Q42 80 47 92M50 64Q50 82 50 95M56 64Q58 80 53 92M62 62Q64 76 60 88', p, 4.2, 'stroke-linecap="round"') +
      zig(6, 97, 8, 11, 3.5, k, 2.4);
  });

  // Hulkclaw: two claws held wide, feelers, and the warship's mast and gun standing up behind the head.
  icon('hulkclaw', 'Hulkclaw', '#2a1838', () => {
    const p = '#6b4488', d = '#2a1838', l = '#a488c4', st = '#66757e', g = '#ff8a3c';
    return P('M26 40L74 40L80 58L20 58Z', st) + R(48.5, 6, 3, 34, st) + R(36, 16, 28, 2.4, st) + S('M50 9L30 40M50 9L70 40', st, 1.3) + R(40, 30, 20, 10, d) +
      R(60, 33, 20, 3.4, st, 'transform="rotate(-18 60 35)"') + dots([[30, 50], [42, 50], [58, 50], [70, 50]], 2.2, g) +
      P('M30 60Q50 48 70 60L66 84Q50 92 34 84Z', p) + P('M44 58L50 46L56 58Z', l) +
      S('M44 60Q30 30 8 26M56 60Q70 30 92 26', l, 1.8, 'stroke-linecap="round"') +
      P('M30 70L14 66Q2 60 6 44Q10 30 22 30L18 42Q24 44 26 38L30 50Q28 60 30 70Z', p) + P('M22 30L30 34L26 38Q24 44 18 42Z', l) +
      P('M70 70L86 66Q98 60 94 44Q90 30 78 30L82 42Q76 44 74 38L70 50Q72 60 70 70Z', p) + P('M78 30L70 34L74 38Q76 44 82 42Z', l) +
      C(43, 64, 3, g) + C(57, 64, 3, g) + C(43, 64, 1.3, d) + C(57, 64, 1.3, d) +
      S('M36 80L24 92M42 84L36 96M58 84L64 96M64 80L76 92', p, 3, 'stroke-linecap="round"');
  });

  // The Tide Paladin: the scallop hood round a small face, two pauldrons with coral, and the crossed blade-claws.
  icon('tidepaladin', 'The Tide Paladin', '#14284a', () => {
    const w = '#eef0ea', b = '#2f6fd0', d = '#1f4a9a', gd = '#d9b25a', k = '#e8457f', st = '#b8c6d0';
    let hood = '';
    for (let i = 0; i < 7; i++) { const a = (-66 + i * 22) * Math.PI / 180, a2 = (-66 + (i + 1) * 22 - 4) * Math.PI / 180, x0 = 50 + Math.sin(a) * 30, y0 = 40 - Math.cos(a) * 30, x1 = 50 + Math.sin(a2) * 30, y1 = 40 - Math.cos(a2) * 30; if (i < 6) hood += P(`M50 44L${x0.toFixed(1)} ${y0.toFixed(1)}Q${(50 + Math.sin((a + a2) / 2) * 36).toFixed(1)} ${(40 - Math.cos((a + a2) / 2) * 36).toFixed(1)} ${x1.toFixed(1)} ${y1.toFixed(1)}Z`, i % 2 ? '#d5d0c0' : w); }
    return hood + C(50, 40, 10, INK) + P('M41 37Q50 29 59 37L57 42L43 42Z', b) + P('M43 42L57 42Q56 49 50 49Q44 49 43 42Z', w) + dots([[46.5, 44], [53.5, 44]], 1.5, INK) +
      P('M8 52Q10 38 26 40Q34 44 34 56L30 64L10 62Z', b) + P('M92 52Q90 38 74 40Q66 44 66 56L70 64L90 62Z', b) + S('M10 62L30 64M90 62L70 64', gd, 2.6) +
      S('M16 40L12 26M16 40L20 28M18 34L26 30M82 40L86 28M82 40L78 26', k, 3, 'stroke-linecap="round"') +
      P('M32 52L68 52L64 76L36 76Z', w) + R(32, 50, 36, 3.4, gd) + C(50, 63, 4.6, gd) + C(50, 63, 2, w) +
      P('M38 76L62 76L66 96L58 90L50 97L42 90L34 96Z', k) +
      P('M30 62L62 92Q74 98 80 92Q70 90 40 58Z', st) + P('M70 62L38 92Q26 98 20 92Q30 90 60 58Z', st) +
      P('M26 60L36 54L42 62L32 68Z', d) + P('M74 60L64 54L58 62L68 68Z', d);
  });

  // The Lantern Warden: the teardrop of plates seen from above, spines down the ridge, two rows of amber lanterns.
  icon('lanternwarden', 'The Lantern Warden', '#3d2c0c', () => {
    const p = '#3c4078', d = '#2b2d5a', e = '#b9b497', bn = '#ece5c8', g = '#ffb02e';
    let plates = '';
    for (let i = 0; i < 6; i++) { const y = 12 + i * 8.5, hw = 9 + i * 4.6, y1 = y + 11, hw1 = hw + 5; plates = P(`M${50 - hw} ${y}Q50 ${y - 5} ${50 + hw} ${y}L${50 + hw1} ${y1}Q50 ${y1 + 6} ${50 - hw1} ${y1}Z`, i % 2 ? p : d) + S(`M${50 - hw1} ${y1}Q50 ${y1 + 6} ${50 + hw1} ${y1}`, e, 1.6) + P(`M${50 - hw1} ${y1 - 3}l-6 -5l5 9Z`, bn) + P(`M${50 + hw1} ${y1 - 3}l6 -5l-5 9Z`, bn) + plates; }
    return P('M44 12L50 2L56 12Z', bn) + P('M40 10L34 2L46 9ZM60 10L66 2L54 9Z', e) + plates +
      [0, 1, 2, 3, 4, 5].map(i => P(`M47.6 ${20 + i * 8.5}L50 ${13 + i * 8.5}L52.4 ${20 + i * 8.5}Z`, bn)).join('') +
      P('M10 70Q10 58 50 58Q90 58 90 70Q92 88 50 94Q8 88 10 70Z', p) + S('M10 71Q10 59 50 59Q90 59 90 71', e, 2) + P('M10 70l-7 -10l2 16ZM90 70l7 -10l-2 16Z', bn) +
      dots([[22, 71], [36, 68], [50, 67], [64, 68], [78, 71]], 5, g) + dots([[30, 83, 4], [43, 86, 4], [57, 86, 4], [70, 83, 4]], 4, g) +
      dots([[20.6, 69.6], [34.6, 66.6], [48.6, 65.6], [62.6, 66.6], [76.6, 69.6]], 1.6, '#fff2c0') +
      S('M44 94L42 99M50 95L50 100M56 94L58 99', bn, 1.8, 'stroke-linecap="round"');
  });

  const had = globalThis.HushBossIcons, mine = Object.keys(ICONS), cache = {};
  function own(id, size = 96) {
    const it = ICONS[id], clip = 'hbi-' + id;
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 100 100" shape-rendering="geometricPrecision">` +
      `<clipPath id="${clip}"><rect width="100" height="100" rx="15"/></clipPath><g clip-path="url(#${clip})">` +
      `<rect width="100" height="100" fill="${INK}"/><circle cx="50" cy="51" r="43" fill="${it.halo}"/>` +
      it.draw(id) + `</g></svg>`;
  }
  const svg = (id, size = 96) => ICONS[id] ? own(id, size) : had && had.svg ? had.svg(id, size) : '';
  const url = (id, size = 96) => {
    if (!ICONS[id]) return had && had.url ? had.url(id, size) : null;
    const key = id + '|' + size;
    return cache[key] || (cache[key] = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(own(id, size)));
  };
  const has = id => Boolean(ICONS[id]) || Boolean(had && had.has && had.has(id));
  if (had) {
    // Widen in place, so anything that already holds HushBossIcons sees the four.
    const hadHas = had.has, hadSvg = had.svg, hadUrl = had.url;
    had.has = id => Boolean(ICONS[id]) || Boolean(hadHas && hadHas.call(had, id));
    had.svg = (id, size = 96) => ICONS[id] ? own(id, size) : hadSvg ? hadSvg.call(had, id, size) : '';
    had.url = (id, size = 96) => { if (!ICONS[id]) return hadUrl ? hadUrl.call(had, id, size) : null; const key = id + '|' + size; return cache[key] || (cache[key] = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(own(id, size))); };
    if (Array.isArray(had.ids)) { for (const id of mine) if (!had.ids.includes(id)) had.ids.push(id); } else had.ids = mine.slice();
    had.names = had.names || {}; for (const id of mine) had.names[id] = ICONS[id].name;
  } else {
    const names = {}; for (const id of mine) names[id] = ICONS[id].name;
    globalThis.HushBossIcons = { has, svg, url, ids: mine, names };
  }
})();
